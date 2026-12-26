// The shared activity screen (activityview.js): the tenant and worker do real support work together on one screen in the
// session. Pure rules here, shared by the page and the tests. Everything comes from what was tapped or typed: nothing is
// made up, no phone number or service that is not in the Services directory, no clinical advice or risk scoring.
// Saved in the session draft (saved.live.act), so it survives a refresh, a layout switch or no signal, per resident.
//
// To add another topic: a file in public/flows (the Flow shape is documented in flows/index.js) listed in MORE_FLOWS.
// The four built-in topics below have the same shape; their workspaces are drawn in activityview.js WORK.
// Cards, read-back, worker review, write-up and next week's carry-over all come for free.
import { MORE_FLOWS } from "./flows/index.js";
import { artFor } from "./art.js";
import { MAX_NEXT } from "./timeline.js";
import * as payday from "./flows/payday.js";
import * as jobMatch from "./flows/job-match.js";
// The game inside a built-in topic: Make it to payday (money) and Find my match (jobs). activityview.js draws them.
export const GAMES = { budget: payday, job: jobMatch };

// ---------- The flows ----------
import { PRACTICE } from "./flows/practice.js";
export { PRACTICE };
export const FLOWS = {
  budget: { title: "Sort out my money", short: "Budget", card: { art: artFor("budget"), line: "Play Make it to payday, or put your money on a board" }, words: /money|debt|budget|bill|rent|arrear|benefit|universal credit/i },
  job: { title: "Look for a job", short: "Job search", card: { art: artFor("job"), line: "Play Find my match, then get ready to apply" }, words: /\bjobs?\b|work|employ|cv|interview|training|volunteer/i },
  drugs: { title: "Drug use and recovery", short: "Recovery check-in", card: { art: artFor("drugs"), line: "Get ready for an appointment or a call, and take your plan away" }, words: /drug|substance|recovery|cannabis|heroin|crack|cocaine|spice|cgl/i, private: true, discreet: "A private check-in" },
  alcohol: { title: "Alcohol", short: "Alcohol plan", card: { art: artFor("alcohol"), line: "Plan the days that are harder" }, words: /alcohol|drink/i, private: true, discreet: "A private plan" },
  // Practice flows opened after a Watch and try clip (public/flows/), not on the Choose list.
  ...Object.fromEntries(Object.entries(PRACTICE).map(([k, f]) => [k, { title: f.title, short: f.short, words: f.words, card: { art: artFor(k), line: f.short }, extra: true }])),
};
for (const f of MORE_FLOWS) if (f?.id && !FLOWS[f.id]) FLOWS[f.id] = f;
// A topic's saved work: act.data[k], started from its init() the first time.
export const stateOf = (act, k) => ((act.data ??= {})[k] ??= FLOWS[k]?.init?.() ?? {});
// Choose a topic (or "talk" / "own"): what was entered on any other topic stays exactly as it was.
export function chooseFlow(act, k) {
  act.flow = k; act.passed = false;
  if (FLOWS[k]) { (act.flows ??= []).includes(k) || act.flows.push(k); stateOf(act, k); }
  return act;
}
// Opened just to look: nothing entered, so it is not something they did today.
export function dropUntouched(act = {}) {
  const same = (k) => JSON.stringify(act.data?.[k] ?? {}) === JSON.stringify(FLOWS[k]?.init?.() ?? {});
  const gone = (act.flows ?? []).filter((k) => FLOWS[k] && !act.checked?.[k] && same(k));
  if (!gone.length) return;
  act.flows = act.flows.filter((k) => !gone.includes(k));
  if (gone.includes(act.flow)) { act.flow = ""; act.view = "choose"; }
}
// Goals for "What would make today useful?": the ones that fit today's focus or their risks first (the first is the featured card). Always all of them.
// picked: activity ids chosen for today's focus (Write your own): first, practice games too.
export function goalsFor(focus = "", risks = [], picked = []) {
  const text = [focus, ...risks.map((k) => k?.name ?? k)].join(" ");
  const fits = (k) => (picked.includes(k) ? 10 : 0) + FLOWS[k].words.test(focus) * 2 + FLOWS[k].words.test(text);
  const worst = (k) => Math.max(0, ...risks.filter((x) => FLOWS[k].words.test(x?.name ?? x)).map((x) => Number(x?.score) || 0)); // a tie: the higher-scored risk first
  return Object.keys(FLOWS).filter((k) => !FLOWS[k].extra || picked.includes(k)).sort((a, b) => fits(b) - fits(a) || worst(b) - worst(a)).map((k) => ({ key: k, title: FLOWS[k].title, fits: fits(k) > 0 }));
}

// A private topic's name on the shared screen: a plain, discreet one unless the worker chose to show it by name (act.named).
export const shownTitle = (act = {}, k) => (FLOWS[k]?.private && !act.named ? FLOWS[k].discreet ?? FLOWS[k].title : FLOWS[k]?.title ?? "");

// ---------- Action cards: record as you go ----------
export const STATUS = { discussed: "Discussed", drafted: "Drafted", done: "Done", waiting: "Waiting", later: "Left for later" };
export const HELP = { alone: "On their own", prompt: "With a prompt", together: "Together", worker: "Worker did it" };
// Things that only count once the worker separately confirms they really happened (a tick is never a referral).
export const FORMAL = { referral: "Referral", booking: "Booking", application: "Application", contact: "Contact with a service" };
const SENT = { referral: "sent", booking: "booked", application: "submitted", contact: "made" };
export const OWNERS = (first, me) => [["tenant", first], ["worker", me || "Worker"], ["both", "Both"]];

let seq = 0;
export const newId = (p = "c") => `${p}${Date.now().toString(36)}${(seq++).toString(36)}`;
// A card: { id, flow, text, owner, due, status, help, kind, sent, confirmed, private, shareOk }.
// The same words on the same topic are one action: adding it again gives back the card already there (never a double).
export const sameCard = (act, flow, text) => (act.cards ?? []).find((c) => c.flow === (flow || "") && c.text.trim().toLowerCase() === String(text ?? "").trim().toLowerCase().slice(0, 200)) ?? null;
export function addCard(act, c) {
  const text = String(c.text ?? "").trim().slice(0, 200);
  if (!text) return null;
  const flow = c.flow ?? act.flow ?? "", had = sameCard(act, flow, text) ?? (c.from ? (act.cards ?? []).find((x) => x.flow === flow && x.from === c.from) : null);
  if (had) return had;
  const card = { id: newId(), flow: act.flow || "", owner: "tenant", due: "", status: "discussed", help: "", kind: "", sent: false, confirmed: false,
    private: !!FLOWS[act.flow]?.private, shareOk: false, ...c, text };
  (act.cards ??= []).push(card);
  return card;
}
// What a card really is: a formal one marked Done is only Drafted until the worker confirms it was sent, booked or submitted.
export const realStatus = (c) => (c.kind && c.status === "done" && !c.sent ? "drafted" : c.status);
export const statusWords = (c) => (c.kind && realStatus(c) === "done" ? `${FORMAL[c.kind]} ${SENT[c.kind]} (worker confirmed)`
  : c.kind && c.status === "done" ? `${STATUS.drafted}, not ${SENT[c.kind]} yet` : STATUS[realStatus(c)] ?? "");
export const isOpen = (c) => realStatus(c) !== "done";

// ---------- Money: pence integers only ----------
// "£12.50", "12.5", "1,200" → 1250, 1250, 120000. Anything else (blank, minus, letters, 3 decimals) → null.
export function pence(text) {
  const m = String(text ?? "").trim().replace(/^£\s*/, "").replace(/,(?=\d{3}\b)/g, "").match(/^(\d{1,7})(?:\.(\d{1,2}))?$/);
  return m ? Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0")) : null;
}
export const money = (p) => { const n = Math.abs(p), s = `£${Math.floor(n / 100).toLocaleString("en-GB")}.${String(n % 100).padStart(2, "0")}`; return p < 0 ? `-${s}` : s; };
const sum = (rows) => rows.reduce((t, x) => t + (Number.isInteger(x.p) ? x.p : 0), 0);
// b: { per, income: [{id,label,p,check,by}], spend: [...same, day] }. p null = not known yet (counts as 0, flagged).
export function budgetTotals(b = {}) {
  const inP = sum(b.income ?? []), outP = sum(b.spend ?? []);
  return { inP, outP, left: inP - outP, toCheck: [...(b.income ?? []), ...(b.spend ?? [])].filter((x) => x.check || !Number.isInteger(x.p)).map((x) => x.label) };
}
// Move p pence from one spending line to another. Never more than is there; returns { ok, msg }.
export function moveMoney(b, fromId, toId, p) {
  const from = b.spend?.find((x) => x.id === fromId), to = b.spend?.find((x) => x.id === toId);
  if (!from || !to || from === to) return { ok: false, msg: "Pick two different lines." };
  if (!Number.isInteger(p) || p <= 0) return { ok: false, msg: "Type an amount, like 10 or 10.50." };
  if (!Number.isInteger(from.p) || p > from.p) return { ok: false, msg: `${from.label} only has ${money(from.p ?? 0)}.` };
  from.p -= p; to.p = (Number.isInteger(to.p) ? to.p : 0) + p;
  (b.moves ??= []).push({ from: from.label, to: to.label, p });
  return { ok: true, msg: `Moved ${money(p)} from ${from.label} to ${to.label}.` };
}
const nth = (d) => `${d}${d % 10 === 1 && d !== 11 ? "st" : d % 10 === 2 && d !== 12 ? "nd" : d % 10 === 3 && d !== 13 ? "rd" : "th"}`;
export const billsByDay = (b = {}) => (b.spend ?? []).filter((x) => x.day >= 1 && x.day <= 31).sort((a, c) => a.day - c.day);
// Change one line's amount from what was typed (blank = not known yet, to check). Returns { ok, msg, left } and never
// keeps a bad amount: the board shows the edited line and the new balance together.
export function setAmount(b, id, text) {
  const x = [...(b.income ?? []), ...(b.spend ?? [])].find((y) => y.id === id), raw = String(text ?? "").trim(), p = raw ? pence(raw) : null;
  if (!x) return { ok: false, msg: "That line is not on the board." };
  if (raw && p === null) return { ok: false, msg: "Type an amount like 12.50, or leave it blank to check later." };
  x.p = p; if (p === null) x.check = true;
  const t = budgetTotals(b);
  return { ok: true, left: t.left, msg: `${x.label}: ${p === null ? "to check" : money(p)}. ${t.left < 0 ? "Short by" : "Left"} ${money(Math.abs(t.left))} now.` };
}
// The spending board: each money-out line as a share (whole %) of the money coming in, for its bar. Nothing in: 0.
export const boardShares = (b = {}) => { const inP = budgetTotals(b).inP;
  return (b.spend ?? []).map((x) => ({ id: x.id, label: x.label, p: x.p, share: inP > 0 && Number.isInteger(x.p) ? Math.min(100, Math.round((x.p / inP) * 100)) : 0 })); };

// ---------- Get ready for my appointment (recovery and alcohol: "Getting to an appointment") ----------
// Three cards the tenant builds: When and where, Who could come with me?, Questions I want to ask. Anything not known
// reads "To confirm"; "Decide later" is a real answer. ap: { date, time, where, who, byWorker, q: [questions], qBy: {question: "tenant"|"worker"|"voice"} }.
export const LATER = "later";
export function apptPlan(ap = {}, me = "") {
  const when = ap.date ? `${ukDay(ap.date)}${ap.time ? ` at ${ap.time}` : ""}` : "To confirm";
  const who = !ap.who ? "" : ap.who === LATER ? "Decide later" : ap.who === "on my own" ? "Going on my own" : ap.byWorker ? `${me || ap.who} (my worker)` : ap.who[0].toUpperCase() + ap.who.slice(1);
  const q = (ap.q ?? []).filter((x) => String(x).trim());
  return { when, where: ap.where || "To confirm", who, q, known: !!ap.date, done: [!!(ap.date && ap.where), !!ap.who, q.length > 0].filter(Boolean).length };
}
// Add a question to the plan: trimmed, never twice. Returns the question, or "" if there was nothing to add.
export function addQuestion(ap, text, by = "tenant") {
  const t = String(text ?? "").replace(/\s+/g, " ").trim().slice(0, 160);
  if (!t || (ap.q ??= []).some((x) => x.toLowerCase() === t.toLowerCase())) return "";
  ap.q.push(t); (ap.qBy ??= {})[t] = by;
  return t;
}

// ---------- Words ----------
const list = (a) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`);
const q = (t) => `"${String(t).trim()}"`;
const lc = (s) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
const name = (who, first, me) => ({ tenant: first, worker: me || "the worker", both: `${first} and ${me || "the worker"}` })[who] ?? first;
const ukDay = (iso) => (/^\d{4}-\d{2}-\d{2}$/.test(iso ?? "") ? new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }) : "");
const helpWords = (h, first, me) => ({ alone: `${first} did it on their own`, prompt: `${first} did it after one prompt from ${me || "the worker"}`, together: "done together", worker: `${me || "the worker"} did it` })[h] ?? "";

// Each flow's facts, for the note (third person, staff record) and for the read-back (said to the tenant).
// A line: { text, back (the tenant-facing words, or "" = staff only), card, sens (sensitive: shared only if the worker OKs it) }.
function flowLines(act, k, first, me) {
  const d = act.data?.[k] ?? {}, out = [], f = FLOWS[k];
  if (f?.lines) return (f.lines(act.data?.[k] ?? f.init?.() ?? {}, { first, me }) ?? []).filter((l) => String(l?.text ?? "").trim())
    .map((l) => ({ text: l.text, back: l.text, them: l.who === "tenant", sec: k, sens: !!f.private, ref: l.ref, status: l.status }));
  if (GAMES[k]) out.push(...GAMES[k].lines(d, { first }).map((l) => ({ sec: k, ref: "act-game", ...l })));
  if (k === "budget") {
    const t = budgetTotals(d), per = d.per === "week" ? "a week" : "a month";
    if (!(d.income ?? []).length && !(d.spend ?? []).length) return out;
    out.push({ text: `Budget reviewed together (${per}): money in ${money(t.inP)}, money out ${money(t.outP)}, ${t.left < 0 ? `short by ${money(-t.left)}` : `${money(t.left)} left`}.`,
      back: `We looked at your money (${per}). In: ${money(t.inP)}. Out: ${money(t.outP)}. ${t.left < 0 ? `Short by ${money(-t.left)}.` : `Left: ${money(t.left)}.`}`, sec: "budget", ref: "act-bal" });
    for (const who of ["tenant", "worker"]) {
      const rows = [...(d.income ?? []), ...(d.spend ?? [])].filter((x) => x.by === who).map((x) => x.label);
      if (rows.length) out.push({ text: `Entered by ${name(who, first, me)}: ${list(rows)}.`, back: `${who === "tenant" ? "You" : name(who, first, me)} put in: ${list(rows)}.`, sec: "budget", ref: "act-spend" });
    }
    if (t.toCheck.length) out.push({ text: `Amounts to confirm: ${list(t.toCheck)}.`, back: `Still to check: ${list(t.toCheck)}.`, sec: "budget", ref: "act-spend" });
    for (const m of d.moves ?? []) out.push({ text: `${m.by ? `${name(m.by, first, me)} moved` : "Moved"} ${money(m.p)} from ${m.from} to ${m.to}.`, back: `${m.by === "worker" ? name("worker", first, me) : "You"} moved ${money(m.p)} from ${m.from} to ${m.to}.`, sec: "budget", ref: "mv-from" });
    const bills = billsByDay(d);
    if (bills.length) out.push({ text: `Bills by date: ${list(bills.map((x) => `${x.label} on the ${nth(x.day)}`))}.`, back: `Bill days: ${list(bills.map((x) => `${x.label} on the ${nth(x.day)}`))}.`, sec: "budget", ref: "act-spend" });
  }
  if (k === "job") {
    const vs = (d.vacancies ?? []).filter((v) => v.title);
    if (!vs.length) return out;
    const vn = (v) => `${v.title}${v.employer ? ` (${v.employer})` : ""}`;
    out.push({ text: `Roles considered: ${list(vs.map(vn))}.`, back: `You looked at: ${list(vs.map(vn))}.`, sec: "job", ref: "jv-list" });
    for (const v of vs.filter((x) => x.state === "out")) out.push({ them: true, text: `${first} ruled out ${v.title}${v.why ? `: ${q(v.why)}` : ""}.`, back: `You ruled out ${v.title}${v.why ? ` because: ${q(v.why)}` : ""}.`, sec: "job", ref: `vac-${v.id}` });
    for (const v of vs.filter((x) => x.state === "short")) out.push({ them: true, text: `${first} chose ${v.title}${v.why ? `: ${q(v.why)}` : ""}.`, back: `You chose ${v.title}${v.why ? ` because: ${q(v.why)}` : ""}.`, sec: "job", ref: `vac-${v.id}` });
    for (const v of vs.filter((x) => x.next && x.state !== "out")) out.push({ them: true, text: `${first} chose a next step for ${v.title}: ${lc(v.next)}.`, back: `Next step for ${v.title}: ${lc(v.next)}.`, sec: "job", ref: `vac-${v.id}` });
    const ex = (d.examples ?? []).filter((x) => x.text);
    if (ex.length) {
      const prompted = ex.filter((x) => x.help === "prompt").length;
      out.push({ them: true, text: `${first} gave ${ex.length} of their own example${ex.length > 1 ? "s" : ""}${prompted ? `, after a prompt from ${me || "the worker"}` : ", on their own"}: ${ex.map((x) => `${q(x.text)}${x.need ? ` (for "${x.need}")` : ""}`).join("; ")}.`,
        back: `Your examples: ${ex.map((x) => q(x.text)).join("; ")}.`, sec: "job", ref: "ex-need" });
    }
    const a = d.app, v = vs.find((x) => x.id === a?.vac);
    if (a?.status && v) {
      const s = a.status === "submitted" && a.sent ? "submitted (worker confirmed)" : a.status === "submitted" ? "drafted, not confirmed as sent" : a.status === "drafted" ? "drafted, not sent" : "not started";
      out.push({ text: `Application for ${v.title}: ${s}.`, back: `Your application for ${v.title}: ${s.replace(" (worker confirmed)", "").replace(", not confirmed as sent", "")}.`, sec: "job", ref: "app-vac" });
    }
    const ticked = Object.entries(d.check ?? {}).filter(([, on]) => on).map(([x]) => x);
    if (ticked.length) out.push({ text: `Application checklist done: ${list(ticked.map(lc))}.`, back: `Done on the checklist: ${list(ticked.map(lc))}.`, sec: "job", ref: "app-vac" });
    if (d.deadline) out.push({ text: `Next deadline: ${ukDay(d.deadline)}.`, back: `Next deadline: ${ukDay(d.deadline)}.`, sec: "job", ref: "app-deadline" });
  }
  if (k === "drugs" || k === "alcohol") {
    const what = k === "drugs" ? "drug use and recovery" : "alcohol";
    if (d.optOut) return [{ text: `${first} chose not to do the ${what} check-in today.`, back: "You chose not to do this today. That's fine.", sec: k }];
    if (d.goal) out.push({ them: true, text: `${first} chose this goal: ${lc(d.goal)}.`, back: `Your goal: ${lc(d.goal)}.`, sec: k, sens: true, ref: "rc-goal" });
    if (d.help?.length) out.push({ text: `${first} wanted help with: ${list(d.help.map(lc))}.`, back: `You want help with: ${list(d.help.map(lc))}.`, sec: k, sens: true, them: true, ref: "rc-help" });
    const ap = d.appt ?? {};
    const whoW = (them) => ap.who === LATER ? "who comes to be decided later" : ap.who === "on my own" ? `going on ${them} own` : `help from ${ap.who}`;
    if (ap.date || ap.time || ap.where || ap.who) out.push({ text: `Appointment card: ${[ap.date ? `${ukDay(ap.date)}${ap.time ? ` at ${ap.time}` : ""}` : "date to confirm", !ap.date && ap.time && `at ${ap.time}`, ap.where && `at ${ap.where}`, ap.who && whoW("their")].filter(Boolean).join(", ")}.`,
      back: `Your appointment: ${[ap.date ? `${ukDay(ap.date)}${ap.time ? ` at ${ap.time}` : ""}` : "date to confirm", !ap.date && ap.time && `at ${ap.time}`, ap.where && `at ${ap.where}`, ap.who && whoW("your")].filter(Boolean).join(", ")}.`, sec: k, sens: true, ref: "ap-date" });
    if (ap.q?.length) out.push({ them: true, text: `Questions ${first} wants to ask: ${ap.q.map(q).join("; ")}.`, back: `Your questions to ask: ${ap.q.map(q).join("; ")}.`, sec: k, sens: true, ref: "ap-q" });
    const tp = d.talk ?? {};
    if (tp.to || tp.say || tp.ask || tp.ifnot) out.push({ them: true, text: `Got ready to talk to ${tp.to || "a service"}${tp.say ? `: will say ${q(tp.say)}` : ""}${tp.ask ? `; will ask ${q(tp.ask)}` : ""}${tp.ifnot ? `; if they can't help today: ${lc(tp.ifnot)}` : ""}.`,
      back: `Talking to ${tp.to || "a service"}${tp.say ? `: you'll say ${q(tp.say)}` : ""}${tp.ask ? `; you'll ask ${q(tp.ask)}` : ""}${tp.ifnot ? `; if they can't help today: ${lc(tp.ifnot)}` : ""}.`, sec: k, sens: true, ref: "tp-to" });
    if (String(d.priority ?? "").trim()) out.push({ them: true, text: `${first} said their priority is: ${q(d.priority)}.`, back: `In your words: ${q(d.priority)}.`, sec: k, sens: true, ref: "rc-priority" });
    if (d.situations?.length) out.push({ text: `Situations where ${first} wants support: ${list(d.situations.map(lc))}.`, back: `When you want support: ${list(d.situations.map(lc))}.`, sec: k, sens: true, ref: "rc-sit" });
    const p = d.plan ?? {};
    if (p.what || p.date || p.person) out.push({ text: `Plan: ${[p.what && lc(p.what), p.date && `on ${ukDay(p.date)}`, p.person && `support person ${p.person}${p.how ? ` by ${p.how}` : ""}`].filter(Boolean).join(", ")}.`,
      back: `Your plan: ${[p.what && lc(p.what), p.date && `on ${ukDay(p.date)}`, p.person && `with ${p.person}${p.how ? ` (${p.how})` : ""}`].filter(Boolean).join(", ")}.`, sec: k, sens: true, ref: "pl-what" });
    for (const c of d.contacts ?? []) out.push({ text: `${c.name}: ${contactWords(c)}.`, back: `${c.name}: ${contactWords(c).replace(" (worker confirmed)", "")}.`, sec: k, sens: true, ref: `svc-${c.id}` });
    if (d.offer) out.push({ text: `Support offered: ${d.offer === "yes" ? `${first} accepted it` : `${first} said no for now`}.`, back: d.offer === "yes" ? "You said yes to support." : "You said no to support for now.", sec: k, sens: true, ref: "rc-offer" });
    if (String(d.message ?? "").trim()) out.push({ text: `${first} wrote a message to send later (not sent).`, back: "You wrote a message. It has not been sent.", sec: k, sens: true, ref: "rc-msg" });
    const ticked = Object.entries(d.check ?? {}).filter(([, on]) => on).map(([x]) => x);
    if (ticked.length) out.push({ text: `Appointment checklist: ${list(ticked.map(lc))}.`, back: `Ready for the appointment: ${list(ticked.map(lc))}.`, sec: k, sens: true, ref: "rc-check" });
  }
  if (PRACTICE[k]) out.push(...PRACTICE[k].lines(d, { first, list, q, ukDay }).map((l) => ({ sec: k, ...l })));
  return out;
}
// ---------- Watch and try: what was practised (watchview.js) ----------
// A record only. It never changes an outcome, risk rating, referral, booking, application, growth tree or progress count,
// and it goes in the note only once the worker confirms it (A.checked["watch:<id>"]).
export const WATCHED = { watched: "Watched it", help: "Tried it with help", alone: "Tried it on their own", skipped: "Skipped to the real task" };
const MODE_DID = { show: "watched", together: "help", mine: "alone", skip: "skipped" };
export function recordWatch(A, v, mode) {
  const w = (A.watched ??= []), had = w.find((x) => x.id === v.id), did = MODE_DID[mode] ?? "watched";
  if (had && had.did !== did && A.checked) delete A.checked[`watch:${v.id}`]; // changed after the worker confirmed it: confirm again
  if (had) had.did = did; else w.push({ id: v.id, title: v.title, flow: v.then?.flow ?? "", private: !!v.private, did });
  return had ?? w.at(-1);
}
const watchWords = (x, first) => ({ watched: `${first} watched the "${x.title}" clip`, help: `${first} tried the "${x.title}" practice with help`, alone: `${first} tried the "${x.title}" practice on their own`, skipped: `${first} skipped the "${x.title}" clip and went to the real task` })[x.did];
// A contact with a service: pending (talked about) → requested (they asked for it) → confirmed (the worker confirms it was made).
export const CONTACT = { pending: "Talked about", requested: "Asked for", confirmed: "Made" };
export const contactWords = (c) => (c.status === "confirmed" && c.sent ? "contact made (worker confirmed)" : c.status === "pending" || !c.status ? "talked about, not asked for yet" : "asked for, not made yet");

// ---------- Read it back ----------
const yours = (t) => lc(String(t)).replace(/\bmy\b/gi, "your").replace(/\bI\b/g, "you"); // "Check my availability" → "check your availability"
// Statements for the tenant, each pointing to its card or workspace part (ref: the entry's id, for Change). Sensitive ones
// only when the worker said OK. grp: "did" (What we did), "chose" (What changed: their choices) or "next" (What happens next).
export const GROUPS = [["did", "What we did"], ["chose", "What changed"], ["next", "What happens next"]];
export function readBack(act = {}, first = "you", me = "") {
  const flows = (act.flows ?? []).filter((k) => FLOWS[k]);
  const out = [];
  if (act.passed) out.push({ id: "pass", grp: "chose", text: "You chose not to do an activity today. That's fine." });
  if (act.own) out.push({ id: "own", grp: "chose", text: `You wanted to work on: ${q(act.own)}.`, ref: "act-own" });
  const said = { watched: "You watched the clip", help: "You tried the practice with help", alone: "You tried the practice on your own", skipped: "You went straight to the real task" };
  for (const w of act.watched ?? []) if (!w.private || act.shareOk?.[`watch:${w.id}`]) out.push({ id: `w-${w.id}`, grp: "did", text: `${said[w.did]}: ${w.title}.`, sec: w.flow });
  for (const k of flows) {
    out.push({ id: `f-${k}`, grp: "chose", text: `You chose: ${shownTitle(act, k).toLowerCase()}.`, sec: k, ref: `goal-${k}`, view: "choose" });
    flowLines(act, k, first, me).forEach((l, i) => { if (l.back && (!l.sens || act.shareOk?.[k])) out.push({ id: `${k}${i}`, grp: l.them ? "chose" : "did", text: l.back, sec: l.sec, ref: l.ref, status: l.status }); });
  }
  for (const c of act.cards ?? []) {
    if (c.private && !c.shareOk) continue;
    const who = c.owner === "tenant" ? "You" : c.owner === "both" ? `You and ${me || "your worker"}` : me || "Your worker";
    out.push({ id: c.id, card: c.id, grp: "next", sec: c.flow, short: `${c.owner === "worker" ? c.text : yours(c.text)[0].toUpperCase() + yours(c.text).slice(1)}.`, ref: `card-${c.id}`, who, due: c.due ? ukDay(c.due) : "", pending: isOpen(c), status: realStatus(c), state: isOpen(c) ? (c.kind ? statusWords(c) : STATUS[realStatus(c)]) : c.kind ? statusWords(c).replace(" (worker confirmed)", "") : "Done",
      text: `${who}: ${c.owner === "worker" ? lc(c.text) : yours(c.text)}${c.due ? ` by ${ukDay(c.due)}` : ""}. ${isOpen(c) ? `Still to do${c.kind ? ` (${statusWords(c).toLowerCase()})` : ""}.` : c.kind ? `${statusWords(c).replace(" (worker confirmed)", "")}.` : "Done."}` });
  }
  return out;
}

// Something was entered on this topic (its Choose card says the work is kept).
export const hasWork = (act = {}, k) => flowLines(act, k, "", "").length > 0 || (act.cards ?? []).some((c) => c.flow === k);

// ---------- Actions the tenant already wrote in the activity, to review and add to What we agreed ----------
// { key, text, owner, due, kind, at (the entry's id), added (the card already made from it, by key or words: never added twice) }
export const NEXT_STEPS = { apply: "Apply", hours: "Ask about the hours", journey: "Check the journey", cv: "Get my CV ready" };
const { NEXT_TEXT } = jobMatch;
export function suggested(act = {}, k = act.flow, me = "") {
  const d = act.data?.[k] ?? {}, out = [];
  if (k === "budget") for (const x of [...(d.income ?? []), ...(d.spend ?? [])].filter((y) => y.check || !Number.isInteger(y.p))) out.push({ key: `check-${x.id}`, text: `Check the amount for ${x.label}`, owner: "tenant", at: `amt-${x.id}` });
  if (k === "job") for (const v of (d.vacancies ?? []).filter((y) => y.title && y.state === "short" && NEXT_TEXT[y.next]))
    out.push({ key: `vac-${v.id}`, text: NEXT_TEXT[v.next](v), owner: "tenant", due: v.next === "apply" ? d.deadline ?? "" : "", kind: v.next === "apply" ? "application" : "", at: `vac-${v.id}` });
  if ((k === "drugs" || k === "alcohol") && d.ok && !d.optOut) {
    const ap = d.appt ?? {}, tp = d.talk ?? {}, p = d.plan ?? {};
    if (ap.date || ap.where) out.push({ key: "appt", text: `Go to the appointment${ap.where ? ` at ${ap.where}` : ""}${ap.time ? ` at ${ap.time}` : ""}`, owner: ap.byWorker ? "both" : "tenant", due: ap.date ?? "", at: "ap-date" });
    if (tp.to) out.push({ key: "talk", text: `Talk to ${tp.to}`, owner: "tenant", kind: "contact", at: "tp-to" });
    if (String(p.what ?? "").trim()) out.push({ key: "plan", text: String(p.what).trim(), owner: "tenant", due: p.date ?? "", at: "pl-what" });
  }
  if (GAMES[k]) out.push(...GAMES[k].suggestions(d, me).filter((x) => !out.some((y) => y.text === x.text))); // the same step picked in the tool and in the game is offered once
  return out.map((x) => ({ ...x, added: (act.cards ?? []).find((c) => c.flow === k && c.from === x.key) ?? sameCard(act, k, x.text) }));
}

// ---------- The next useful action, shown beside the goal ----------
export function nextUp(act = {}, k = act.flow) {
  const f = FLOWS[k], d = act.data?.[k] ?? {}, mine = (act.cards ?? []).filter((c) => c.flow === k);
  if (f?.nextUp) return f.nextUp(act.data?.[k] ?? f.init?.() ?? {}) || "";
  if (GAMES[k] && GAMES[k].at(d) !== "board") return GAMES[k].nextUp(d);
  if (k === "budget") { const t = budgetTotals(d);
    return !(d.income ?? []).length ? "Add the money that comes in" : !(d.spend ?? []).length ? "Add the bills and spending"
      : t.toCheck.length ? `Check the amount for ${t.toCheck[0]}` : t.left < 0 ? `Find ${money(-t.left)} to move or cut` : !billsByDay(d).length ? "Add the days the bills go out" : mine.length ? "Read it back together" : "Agree one thing to do this week"; }
  if (k === "job") { const vs = (d.vacancies ?? []).filter((v) => v.title), sh = vs.filter((v) => v.state === "short"), noNext = sh.find((v) => !v.next && !v.steps?.length && !v.later?.length);
    return !vs.length ? "Add a job advert you like" : !vs.some((v) => v.state) ? "Shortlist or rule out each job" : !sh.length ? "Add another job advert"
      : noNext ? `Choose a next step for ${noNext.title}` : !mine.length ? "Add the next step to What we agreed" : "Read it back together"; }
  if (k === "drugs" || k === "alcohol") { const ap = d.appt ?? {}, tp = d.talk ?? {}, help = d.help ?? [];
    if (!d.ok) return "Choose if you want to do this today";
    if (d.optOut) return "Nothing more today. That's fine.";
    if (!help.length && !d.goal) return "Choose what would help";
    if (help.includes("Getting to an appointment") && !ap.date && !ap.where) return "Add what you know about when and where";
    if (help.includes("Getting to an appointment") && !ap.who) return "Choose who can help you get there";
    if (help.includes("Getting to an appointment") && !(ap.q ?? []).length) return "Pick a question to ask";
    if (help.some((h) => /^Talking to/.test(h)) && !(tp.to && tp.say && tp.ask && tp.ifnot)) return "Plan the next part of the conversation";
    if (help.some((h) => /hard situation|Cutting down|Telling someone/.test(h)) && !String(d.plan?.what ?? "").trim()) return "Write what you'll do, and when";
    return mine.length ? "Read it back together" : "Add your plan to What we agreed"; }
  return mine.length ? "Read it back together" : "Write down what you agree";
}

// ---------- The tenant's takeaway: what they made, to print or keep on screen ----------
// [{ k, title, rows: [[label, value]] }]: the appointment plan and its questions, the agreed budget, the job shortlist, and
// what happens next. A private topic only once the worker said it may show (act.shareOk), like the read-back.
export function takeaway(act = {}, first = "", me = "") {
  const out = [], show = (k) => !FLOWS[k]?.private || act.shareOk?.[k];
  for (const k of (act.flows ?? []).filter((x) => FLOWS[x] && show(x))) {
    const d = act.data?.[k] ?? {};
    if ((k === "drugs" || k === "alcohol") && (d.help ?? []).includes("Getting to an appointment")) {
      const p = apptPlan(d.appt, me);
      out.push({ k, title: "Get ready for my appointment", rows: [["When", p.when], ["Where", p.where], ["Who could come with me", p.who || "Decide later"], ...p.q.map((x, i) => [i ? "" : "Questions I want to ask", x])] });
    }
    if (k === "budget" && ((d.income ?? []).length || (d.spend ?? []).length)) {
      const t = budgetTotals(d), per = d.per === "week" ? "week" : "month";
      out.push({ k, title: `My budget (per ${per})`, rows: [...(d.income ?? []).map((x) => [`In: ${x.label}`, Number.isInteger(x.p) ? money(x.p) : "To check"]),
        ...(d.spend ?? []).map((x) => [`Out: ${x.label}${x.day ? ` (day ${x.day})` : ""}`, Number.isInteger(x.p) ? money(x.p) : "To check"]), [t.left < 0 ? "Short by" : "Left", money(Math.abs(t.left))]] });
    }
    const plan = k === "budget" && payday.takeaway(d);
    if (plan) out.push({ k, ...plan });
    if (k === "job") { const sh = (d.vacancies ?? []).filter((v) => v.title && v.state === "short");
      if (sh.length) out.push({ k, title: "My job shortlist", rows: sh.map((v) => [v.title, [v.employer, v.hours, v.travel, v.next && `Next: ${NEXT_STEPS[v.next].toLowerCase()}`, v.steps?.length && `Ready: ${jobMatch.STEPS.filter(([s]) => v.steps.includes(s)).map(([, w]) => w).join(", ")}`].filter(Boolean).join(" · ")]) }); }
  }
  const next = (act.cards ?? []).filter((c) => isOpen(c) && (!c.private || c.shareOk) && show(c.flow));
  if (next.length) out.push({ k: "next", title: "What I'll do next", rows: next.map((c) => [name(c.owner, "Me", me), `${c.text}${c.due ? `, by ${ukDay(c.due)}` : ""}`]) });
  return out;
}
// Some of today's work is private and not cleared for the shared screen (the takeaway says so, without saying what).
export const hiddenPrivate = (act = {}) => (act.flows ?? []).some((k) => FLOWS[k]?.private && !act.shareOk?.[k]);

// ---------- Into the write-up (the existing boxes; never a second note) ----------
// Only facts the worker confirmed: a flow's facts once the worker ticked "I've checked this", a card once confirmed.
// The tenant's changes from the read-back are kept as their words ("they asked to change: …").
const addLines = (have, lines) => [String(have ?? "").trim(), ...lines.filter((l) => !String(have ?? "").includes(l))].filter(Boolean).join("\n");
export function activityFill(act = {}, draft = {}, { first = "They", me = "" } = {}) {
  const patch = {}, ok = (act.flows ?? []).filter((k) => FLOWS[k] && act.checked?.[k]);
  const did = [], them = [], came = [], acts = [];
  if (act.passed) did.push(`- ${first} chose not to do a shared activity today.`);
  if (act.own && act.checked?.own) did.push(`- ${first} chose to work on: ${q(act.own)}.`);
  for (const w of act.watched ?? []) if (act.checked?.[`watch:${w.id}`]) did.push(`- Watch and try: ${watchWords(w, first)}.`);
  for (const k of ok) for (const l of flowLines(act, k, first, me)) (l.them ? them : did).push(`- ${l.text}`);
  for (const c of (act.cards ?? []).filter((x) => x.confirmed)) {
    const h = helpWords(c.help, first, me);
    if (!isOpen(c)) { acts.push(`${c.text}${h ? ` (${h})` : ""}`); came.push(`${c.text}: ${statusWords(c).toLowerCase()}.`); }
    else did.push(`- ${c.text}: ${statusWords(c).toLowerCase()}${c.help ? `, agreed ${HELP[c.help].toLowerCase()}` : ""}.`); // not done yet: never "did it"
  }
  for (const [id, ch] of Object.entries(act.changes ?? {})) if (String(ch).trim()) them.push(`- ${first} asked to change${act.said?.[id] ? ` ${q(act.said[id])}` : " what was read back"} to: ${q(ch)}`);
  if (did.length) patch.sum = addLines(draft.sum, did);
  if (them.length) patch.rdid = addLines(draft.rdid, them.map((l) => l.slice(2)));
  if (came.length) patch.outcome = addLines(draft.outcome, came);
  if (acts.length) patch.acts = addLines(draft.acts, acts);
  // Their own words from the activity (reasons, examples, priority), quoted exactly, for the "In their words" box if it is empty.
  const words = ok.flatMap((k) => { const d = act.data?.[k] ?? {}; return [...(d.vacancies ?? []).map((v) => v.why), ...(d.examples ?? []).map((x) => x.text), d.priority]; }).map((x) => String(x ?? "").trim()).filter(Boolean);
  if (words.length && !String(draft.words ?? "").trim()) patch.words = words.length > 1 ? words.map((w) => `“${w}”`).join(" ") : words[0];
  return patch;
}

// The worker's review: exactly the lines activityFill adds to the write-up boxes that make the note, box by box.
export const NOTE_BOXES = { sum: "What you did together", rdid: "What they did themselves", outcome: "What came out of it", words: "Their words (exact)" };
export const noteLines = (act = {}, draft = {}, who = {}) => Object.entries(activityFill(act, draft, who)).filter(([box]) => NOTE_BOXES[box])
  .map(([box, text]) => ({ box, label: NOTE_BOXES[box], lines: String(text).split("\n").filter((l) => l.trim() && !String(draft[box] ?? "").includes(l)) })).filter((b) => b.lines.length);

// ---------- Next week: agreed and pending cards carry over, never marked done ----------
// One brief follow-up question for next time, about what they agreed: "Did you check availability, and do you still want to apply…?"
export function followUpAsk(act = {}, first = "") {
  const open = (act.cards ?? []).filter((c) => c.confirmed && isOpen(c)), mine = open.find((c) => c.owner !== "worker");
  const job = act.data?.job, v = job?.vacancies?.find((x) => x.id === job?.app?.vac && x.title);
  const apply = (act.flows ?? []).includes("job") && v && !(job.app.status === "submitted" && job.app.sent) ? `do you still want to apply for the ${v.title} job` : "";
  const did = mine && `Did you ${yours(String(mine.text).trim().replace(/[.!?]+$/, ""))}`;
  if (did || apply) return `${[did, apply && (did ? `and ${apply}` : apply[0].toUpperCase() + apply.slice(1))].filter(Boolean).join(", ")}?`;
  return open.length ? `Last time we agreed next steps on ${(FLOWS[open[0].flow]?.title ?? "this").toLowerCase()}. How have they gone?` : "";
}
// Open, confirmed cards as next steps (who, when, whose idea), for the session's "Agree what's next" list.
export function carryNext(act = {}, { first = "They", me = "" } = {}) {
  const ask = followUpAsk(act, first);
  return (act.cards ?? []).filter((c) => c.confirmed && isOpen(c))
    .sort((a, b) => (a.due || "9").localeCompare(b.due || "9"))
    .map((c) => ({ text: c.text, who: name(c.owner, first, me), due: c.due || "", idea: "together", ...(ask && { ask }) }));
}
// Put them on the session's next steps (L.next, the same list Agree what's next fills), no doubles, MAX_NEXT at most.
// saved.actAsk keeps the follow-up question per step text, so the write-up can send it with the step (app.js gather).
export function intoNext(L, saved, act, who) {
  const add = carryNext(act, who), have = new Set((L.next ??= []).map((x) => String(x.text).trim().toLowerCase()));
  let left = 0;
  for (const x of add) {
    if (have.has(x.text.toLowerCase())) continue;
    if (L.next.length >= MAX_NEXT) { left++; continue; }
    L.next.push({ text: x.text, who: x.who, due: x.due, idea: x.idea });
    have.add(x.text.toLowerCase());
  }
  saved.actAsk = Object.fromEntries(add.filter((x) => x.ask).map((x) => [x.text, x.ask]));
  return { added: add.length - left, left };
}

// What the worker sees before leaving: what is still not confirmed (and so will not go in the note).
export const notConfirmed = (act = {}) => [...(act.flows ?? []).filter((k) => FLOWS[k] && !act.checked?.[k]).map((k) => FLOWS[k].short),
  ...(act.own && !act.checked?.own ? ["Their own goal"] : []), ...(act.watched ?? []).filter((w) => !act.checked?.[`watch:${w.id}`]).map((w) => `Watch and try: ${w.title}`), ...(act.cards ?? []).filter((c) => !c.confirmed).map((c) => c.text)];
