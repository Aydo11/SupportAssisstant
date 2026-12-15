// The shared activity screen (activityview.js): the tenant and worker do real support work together on one screen in the
// session. Pure rules here, shared by the page and the tests. Everything comes from what was tapped or typed: nothing is
// made up, no phone number or service that is not in the Services directory, no clinical advice or risk scoring.
// Saved in the session draft (saved.live.act), so it survives a refresh, a layout switch or no signal, per resident.
//
// To add another catalogue row: add it to FLOWS (title, plain words, a words regex, private if sensitive), draw its
// workspace in activityview.js WORK, and add its lines to flowNote / flowBack below. Cards, read-back, write-up and
// next week's carry-over all come for free.

// ---------- The flows ----------
export const FLOWS = {
  budget: { title: "Sort out my money", short: "Budget", words: /money|debt|budget|bill|rent|arrear|benefit|universal credit/i },
  job: { title: "Look for a job", short: "Job search", words: /\bjobs?\b|work|employ|cv|interview|training|volunteer/i },
  drugs: { title: "Drug use and recovery", short: "Recovery check-in", words: /drug|substance|recovery|cannabis|heroin|crack|cocaine|spice|cgl/i, private: true },
  alcohol: { title: "Alcohol", short: "Alcohol plan", words: /alcohol|drink/i, private: true },
  // Opened after a Watch and try clip (watchview.js); not on the "What would make today useful?" list.
  post: { title: "Sort my post", short: "Letter sort", words: /\bpost\b|letters?|paperwork/i, extra: true },
  call: { title: "Plan a phone call", short: "Call plan", words: /\bcall|phone|appointment/i, extra: true },
  routine: { title: "Build a routine", short: "Routine", words: /routine|daily living|morning|evening/i, extra: true },
};
// Letter sort piles, practice letters (clearly practice, fictional) and the step lists for a call plan and a routine.
export const BINS = { action: "Needs action", keep: "Keep", help: "Ask for help" };
export const PRACTICE_LETTERS = [
  { id: "p1", from: "Repairs team", what: "Repair visit: please reply", reply: "Tuesday 9 June", practice: true },
  { id: "p2", from: "Your bank", what: "Monthly statement", practice: true },
  { id: "p3", from: "Council Tax", what: "A bill you don't understand", practice: true },
];
export const STEP_IDEAS = {
  call: ["Have the letter and a pen ready", "Say your name and date of birth", "Say why you are calling", "Ask for a time that suits you", "Write down the date and time", "Say it back to check"],
  routine: ["Get up at the same time", "Open the curtains", "Wash and get dressed", "Eat something", "Tidy one small thing", "Check post and phone", "Get ready for bed"],
};
// Move a step from one place to another in the list (tap-tap, buttons or drag all use this).
export function moveStep(steps, from, to) {
  if (from < 0 || from >= steps.length || to < 0 || to >= steps.length || from === to) return steps;
  const [x] = steps.splice(from, 1); steps.splice(to, 0, x); return steps;
}
// Goals for "What would make today useful?": the ones that fit today's focus or their risks first. Always the main four.
export function goalsFor(focus = "", risks = []) {
  const text = [focus, ...risks.map((k) => k?.name ?? k)].join(" ");
  const fits = (k) => FLOWS[k].words.test(focus) * 2 + FLOWS[k].words.test(text);
  return Object.keys(FLOWS).filter((k) => !FLOWS[k].extra).sort((a, b) => fits(b) - fits(a)).map((k) => ({ key: k, title: FLOWS[k].title, fits: fits(k) > 0 }));
}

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
export function addCard(act, c) {
  const text = String(c.text ?? "").trim().slice(0, 200);
  if (!text) return null;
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
  const d = act.data?.[k] ?? {}, out = [];
  if (k === "budget") {
    const t = budgetTotals(d), per = d.per === "week" ? "a week" : "a month";
    if (!(d.income ?? []).length && !(d.spend ?? []).length) return out;
    out.push({ text: `Budget reviewed together (${per}): money in ${money(t.inP)}, money out ${money(t.outP)}, ${t.left < 0 ? `short by ${money(-t.left)}` : `${money(t.left)} left`}.`,
      back: `We looked at your money (${per}). In: ${money(t.inP)}. Out: ${money(t.outP)}. ${t.left < 0 ? `Short by ${money(-t.left)}.` : `Left: ${money(t.left)}.`}`, sec: "budget" });
    for (const who of ["tenant", "worker"]) {
      const rows = [...(d.income ?? []), ...(d.spend ?? [])].filter((x) => x.by === who).map((x) => x.label);
      if (rows.length) out.push({ text: `Entered by ${name(who, first, me)}: ${list(rows)}.`, back: `${who === "tenant" ? "You" : name(who, first, me)} put in: ${list(rows)}.`, sec: "budget" });
    }
    if (t.toCheck.length) out.push({ text: `Amounts to confirm: ${list(t.toCheck)}.`, back: `Still to check: ${list(t.toCheck)}.`, sec: "budget" });
    for (const m of d.moves ?? []) out.push({ text: `${m.by ? `${name(m.by, first, me)} moved` : "Moved"} ${money(m.p)} from ${m.from} to ${m.to}.`, back: `${m.by === "worker" ? name("worker", first, me) : "You"} moved ${money(m.p)} from ${m.from} to ${m.to}.`, sec: "budget" });
    const bills = billsByDay(d);
    if (bills.length) out.push({ text: `Bills by date: ${list(bills.map((x) => `${x.label} on the ${nth(x.day)}`))}.`, back: `Bill days: ${list(bills.map((x) => `${x.label} on the ${nth(x.day)}`))}.`, sec: "budget" });
  }
  if (k === "job") {
    const vs = (d.vacancies ?? []).filter((v) => v.title);
    if (!vs.length) return out;
    const vn = (v) => `${v.title}${v.employer ? ` (${v.employer})` : ""}`;
    out.push({ text: `Roles considered: ${list(vs.map(vn))}.`, back: `You looked at: ${list(vs.map(vn))}.`, sec: "job" });
    for (const v of vs.filter((x) => x.state === "out")) out.push({ them: true, text: `${first} ruled out ${v.title}${v.why ? `: ${q(v.why)}` : ""}.`, back: `You ruled out ${v.title}${v.why ? ` because: ${q(v.why)}` : ""}.`, sec: "job" });
    for (const v of vs.filter((x) => x.state === "short")) out.push({ them: true, text: `${first} chose ${v.title}${v.why ? `: ${q(v.why)}` : ""}.`, back: `You chose ${v.title}${v.why ? ` because: ${q(v.why)}` : ""}.`, sec: "job" });
    const ex = (d.examples ?? []).filter((x) => x.text);
    if (ex.length) {
      const prompted = ex.filter((x) => x.help === "prompt").length;
      out.push({ them: true, text: `${first} gave ${ex.length} of their own example${ex.length > 1 ? "s" : ""}${prompted ? `, after a prompt from ${me || "the worker"}` : ", on their own"}: ${ex.map((x) => `${q(x.text)}${x.need ? ` (for "${x.need}")` : ""}`).join("; ")}.`,
        back: `Your examples: ${ex.map((x) => q(x.text)).join("; ")}.`, sec: "job" });
    }
    const a = d.app, v = vs.find((x) => x.id === a?.vac);
    if (a?.status && v) {
      const s = a.status === "submitted" && a.sent ? "submitted (worker confirmed)" : a.status === "submitted" ? "drafted, not confirmed as sent" : a.status === "drafted" ? "drafted, not sent" : "not started";
      out.push({ text: `Application for ${v.title}: ${s}.`, back: `Your application for ${v.title}: ${s.replace(" (worker confirmed)", "").replace(", not confirmed as sent", "")}.`, sec: "job" });
    }
    const ticked = Object.entries(d.check ?? {}).filter(([, on]) => on).map(([x]) => x);
    if (ticked.length) out.push({ text: `Application checklist done: ${list(ticked.map(lc))}.`, back: `Done on the checklist: ${list(ticked.map(lc))}.`, sec: "job" });
    if (d.deadline) out.push({ text: `Next deadline: ${ukDay(d.deadline)}.`, back: `Next deadline: ${ukDay(d.deadline)}.`, sec: "job" });
  }
  if (k === "drugs" || k === "alcohol") {
    const what = k === "drugs" ? "drug use and recovery" : "alcohol";
    if (d.optOut) return [{ text: `${first} chose not to do the ${what} check-in today.`, back: "You chose not to do this today. That's fine.", sec: k }];
    if (d.goal) out.push({ them: true, text: `${first} chose this goal: ${lc(d.goal)}.`, back: `Your goal: ${lc(d.goal)}.`, sec: k, sens: true });
    if (d.help?.length) out.push({ text: `${first} wanted help with: ${list(d.help.map(lc))}.`, back: `You want help with: ${list(d.help.map(lc))}.`, sec: k, sens: true });
    if (String(d.priority ?? "").trim()) out.push({ them: true, text: `${first} said their priority is: ${q(d.priority)}.`, back: `In your words: ${q(d.priority)}.`, sec: k, sens: true });
    if (d.situations?.length) out.push({ text: `Situations where ${first} wants support: ${list(d.situations.map(lc))}.`, back: `When you want support: ${list(d.situations.map(lc))}.`, sec: k, sens: true });
    const p = d.plan ?? {};
    if (p.what || p.date || p.person) out.push({ text: `Plan: ${[p.what && lc(p.what), p.date && `on ${ukDay(p.date)}`, p.person && `support person ${p.person}${p.how ? ` by ${p.how}` : ""}`].filter(Boolean).join(", ")}.`,
      back: `Your plan: ${[p.what && lc(p.what), p.date && `on ${ukDay(p.date)}`, p.person && `with ${p.person}${p.how ? ` (${p.how})` : ""}`].filter(Boolean).join(", ")}.`, sec: k, sens: true });
    for (const c of d.contacts ?? []) out.push({ text: `${c.name}: ${contactWords(c)}.`, back: `${c.name}: ${contactWords(c).replace(" (worker confirmed)", "")}.`, sec: k, sens: true });
    if (d.offer) out.push({ text: `Support offered: ${d.offer === "yes" ? `${first} accepted it` : `${first} said no for now`}.`, back: d.offer === "yes" ? "You said yes to support." : "You said no to support for now.", sec: k, sens: true });
    if (String(d.message ?? "").trim()) out.push({ text: `${first} wrote a message to send later (not sent).`, back: "You wrote a message. It has not been sent.", sec: k, sens: true });
    const ticked = Object.entries(d.check ?? {}).filter(([, on]) => on).map(([x]) => x);
    if (ticked.length) out.push({ text: `Appointment checklist: ${list(ticked.map(lc))}.`, back: `Ready for the appointment: ${list(ticked.map(lc))}.`, sec: k, sens: true });
  }
  if (k === "post") {
    const ls = (d.letters ?? []).filter((x) => x.bin), real = ls.filter((x) => !x.practice), prac = ls.filter((x) => x.practice);
    // A reply date is only stated when it was checked on the letter itself (practice letters: the date on the practice letter).
    const when = (x) => (x.reply && (x.checked || x.practice) ? ` (reply by ${x.practice ? x.reply : ukDay(x.reply)}${x.practice ? "" : ", date checked on the letter"})` : x.reply ? " (reply date not checked yet)" : "");
    if (prac.length) out.push({ text: `Practised sorting ${prac.length} practice letter${prac.length > 1 ? "s" : ""} (not real post).`, back: `You practised with ${prac.length} practice letter${prac.length > 1 ? "s" : ""}.`, sec: k });
    for (const [b, w] of Object.entries(BINS)) { const r = real.filter((x) => x.bin === b);
      if (r.length) out.push({ text: `${w}: ${list(r.map((x) => `${x.what}${x.from ? ` from ${x.from}` : ""}${when(x)}`))}.`, back: `${w}: ${list(r.map((x) => `${x.what}${when(x).replace(", date checked on the letter", "")}`))}.`, sec: k }); }
  }
  if (k === "call" || k === "routine") {
    const st = (d.steps ?? []).map((x) => x.text).filter(Boolean);
    const head = k === "call" ? `Call plan${d.who ? ` for ${d.who}` : ""}` : `Routine${d.when ? ` (${d.when.toLowerCase()})` : ""}`;
    if (st.length) out.push({ text: `${head}, in ${first}'s order: ${st.map((x, i) => `${i + 1}. ${x}`).join("; ")}.${k === "call" ? " No call made from the screen." : ""}`,
      back: `${k === "call" ? "Your call plan" : "Your routine"}: ${st.map((x, i) => `${i + 1}. ${x}`).join("; ")}.`, sec: k });
    if (String(d.say ?? "").trim()) out.push({ them: true, text: `${first} wrote what to say first: ${q(d.say)}.`, back: `What you'll say first: ${q(d.say)}.`, sec: k });
  }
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
// Statements for the tenant, each pointing to its card or workspace part. Sensitive ones only when the worker said OK.
export function readBack(act = {}, first = "you", me = "") {
  const flows = (act.flows ?? []).filter((k) => FLOWS[k]);
  const out = [];
  if (act.passed) out.push({ id: "pass", text: "You chose not to do an activity today. That's fine." });
  if (act.own) out.push({ id: "own", text: `You wanted to work on: ${q(act.own)}.` });
  const said = { watched: "You watched the clip", help: "You tried the practice with help", alone: "You tried the practice on your own", skipped: "You went straight to the real task" };
  for (const w of act.watched ?? []) if (!w.private || act.shareOk?.[`watch:${w.id}`]) out.push({ id: `w-${w.id}`, text: `${said[w.did]}: ${w.title}.`, sec: w.flow });
  for (const k of flows) {
    out.push({ id: `f-${k}`, text: `You chose: ${FLOWS[k].title.toLowerCase()}.`, sec: k });
    flowLines(act, k, first, me).forEach((l, i) => { if (l.back && (!l.sens || act.shareOk?.[k])) out.push({ id: `${k}${i}`, text: l.back, sec: l.sec }); });
  }
  for (const c of act.cards ?? []) {
    if (c.private && !c.shareOk) continue;
    const who = c.owner === "tenant" ? "You" : c.owner === "both" ? `You and ${me || "your worker"}` : me || "Your worker";
    out.push({ id: c.id, card: c.id, text: `${who}: ${c.owner === "worker" ? lc(c.text) : yours(c.text)}${c.due ? ` by ${ukDay(c.due)}` : ""}. ${isOpen(c) ? `Still to do${c.kind ? ` (${statusWords(c).toLowerCase()})` : ""}.` : c.kind ? `${statusWords(c).replace(" (worker confirmed)", "")}.` : "Done."}` });
  }
  return out;
}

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
// Open, confirmed cards as next steps (who, when, whose idea), for the session's "Agree what's next" list. Max 3 there.
export function carryNext(act = {}, { first = "They", me = "" } = {}) {
  const ask = followUpAsk(act, first);
  return (act.cards ?? []).filter((c) => c.confirmed && isOpen(c))
    .sort((a, b) => (a.due || "9").localeCompare(b.due || "9"))
    .map((c) => ({ text: c.text, who: name(c.owner, first, me), due: c.due || "", idea: "together", ...(ask && { ask }) }));
}
// Put them on the session's next steps (L.next, the same list Agree what's next fills), no doubles, 3 at most.
// saved.actAsk keeps the follow-up question per step text, so the write-up can send it with the step (app.js gather).
export function intoNext(L, saved, act, who) {
  const add = carryNext(act, who), have = new Set((L.next ??= []).map((x) => String(x.text).trim().toLowerCase()));
  let left = 0;
  for (const x of add) {
    if (have.has(x.text.toLowerCase())) continue;
    if (L.next.length >= 3) { left++; continue; }
    L.next.push({ text: x.text, who: x.who, due: x.due, idea: x.idea });
    have.add(x.text.toLowerCase());
  }
  saved.actAsk = Object.fromEntries(add.filter((x) => x.ask).map((x) => [x.text, x.ask]));
  return { added: add.length - left, left };
}

// What the worker sees before leaving: what is still not confirmed (and so will not go in the note).
export const notConfirmed = (act = {}) => [...(act.flows ?? []).filter((k) => FLOWS[k] && !act.checked?.[k]).map((k) => FLOWS[k].short),
  ...(act.own && !act.checked?.own ? ["Their own goal"] : []), ...(act.watched ?? []).filter((w) => !act.checked?.[`watch:${w.id}`]).map((w) => `Watch and try: ${w.title}`), ...(act.cards ?? []).filter((c) => !c.confirmed).map((c) => c.text)];
