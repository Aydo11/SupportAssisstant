// The next visit's Get ready, made by itself after a note is signed (server.js makeNext), kept as nextPrep and
// moved into Get ready when it is opened. Here: what it was made from, and what has changed on the file since.
// It is an editable preparation draft only: never a session, never a note. One per resident per planned week (auto.id).
// Pure: shared by the server, the page and the tests.
import { openItems, goalsOf, SINCE_Q, ASK_MAX, readyQuestions, bookedVisit, sessions } from "./timeline.js";
import { isMissed, byTime, missedLine, WORRIES, missedConcern } from "./attempt.js";
import { supportTypeOf, typeInfo, modeOf } from "./rmstypes.js";
import { focusOptions, forcedCheckIns, thisWeekOf } from "./focus.js";
import { fallbackGuide, personFacts, topicOf } from "./guide.js";
import { reviewsDue } from "./review.js";
import { patternFlags } from "./aicore.js";
import { textSections } from "./notepage.js";

// The parts of the file a prep depends on. A new note or welfare check is found by its time (createdAt after the prep).
export const prepSig = (r) => ({
  risks: (r.risks ?? []).map((k) => `${k.name}:${k.score}`).join("|"),
  done: (r.actionEvents ?? []).filter((e) => e.status === "done").length,
  plan: r.roadmap ? `${r.roadmap.start ?? ""}:${r.roadmap.versions?.length ?? 0}` : "",
  plans: (r.plans ?? []).length, // closed plans: a new plan started the same day
  forms: (r.assessments ?? []).length, // risk assessment and support plan versions
});
// How a prep was made: p.made = { at, how: "ai" or "code", sig, forDate }. Older ones have only p.auto (or nothing).
const madeOf = (p) => (p?.made?.sig ? p.made : p?.auto);
// The worker or the resident chose this focus themselves: Pathway never changes it.
export const byHand = (p) => ["resident", "worker"].includes(p?.choice?.by);
const monday = (iso) => { const d = new Date(`${iso}T00:00:00Z`); return new Date(d - ((d.getUTCDay() + 6) % 7) * 864e5).toISOString().slice(0, 10); };

// Why a made prep is out of date, in plain words. [] when it is still right.
export function staleWhy(p, r) {
  const a = madeOf(p), b = bookedVisit(r);
  if (!a?.sig) return [];
  const now = prepSig(r), out = [], fresh = (r.notes ?? []).filter((n) => (n.createdAt ?? "") > a.at);
  const missed = (n) => n.title === "Missed visit", welfare = (n) => n.supportType === "Welfare Check";
  if (fresh.some(missed)) out.push("a missed visit");
  if (fresh.some(welfare)) out.push("a welfare check");
  if (fresh.some((n) => !missed(n) && !welfare(n))) out.push("a new note");
  if (now.risks !== a.sig.risks) out.push("a risk score changed");
  if (now.done > a.sig.done) out.push("a next step was marked done");
  if (now.plans > a.sig.plans) out.push("a new plan was started");
  else if (now.plan !== a.sig.plan) out.push("the plan week was changed");
  if (now.forms > a.sig.forms && now.risks === a.sig.risks) out.push("the risk assessment or support plan was updated");
  const wk = (d) => thisWeekOf(r, d)?.week ?? monday(d);
  if (b && a.forDate && b.at > a.at && wk(b.date) !== wk(a.forDate)) out.push("the visit was moved to another week");
  return out;
}

// "ready", "stale" or "busy" (being made now) for the Today and profile pills; "" when there is none.
export const nextState = (r) => (r.nextBusy ? "busy" : r.nextPrep ? (staleWhy(r.nextPrep, r).length ? "stale" : "ready") : "");
export const NEXT_PILL = { ready: "Next visit ready", stale: "Next visit: out of date", busy: "Preparing next visit…" };

const day = (iso) => (iso ? new Date(`${String(iso).slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) : "");
// The small line on Get ready: when it was made and from which note, or what it was updated for.
export const madeLine = (a) => (!a ? "" : a.updatedSince
  ? `Preparation draft, updated since ${day(a.updatedSince)}: ${a.why.join(", ")}. Change anything before you use it.`
  : `Preparation draft, made by itself on ${day(a.at)} from ${a.noteDate ? `the note of ${day(a.noteDate)}` : "their file (no visits yet)"}. Change anything before you use it.`);

// ---------- Made without the AI ----------
// Get ready built in code when the AI can't be reached, in the shape PREPARE gives: this week's plan or the top option (or the
// focus chosen), the standard questions for that topic, and the check-ins that can't be left out. Only what is on the file or
// in the standard guide: nothing is guessed. server.js then adds the choice, the swap and "since last time" as it always does.
export function codePrep(r, { today, choice = null, swap = null }) {
  const wk = thisWeekOf(r, today), top = choice ?? (swap ? { title: swap.to, risk: "" } : nextOptions(r, today)[0]) ?? { title: "Getting to know each other", risk: "" };
  const k = (r.risks ?? []).find((x) => x.name === top.risk), topic = topicOf(`${top.risk} ${top.title}`), last = sessions(r).filter((s) => s.kind === "support" && s.type !== "Missed").map((s) => s.date).sort().at(-1);
  const planned = wk && [top.risk, top.title].some((x) => x && String(wk.risk || wk.title).toLowerCase().split(" ")[0] === x.toLowerCase().split(" ")[0]);
  const g = fallbackGuide({ topic, focus: top.title, type: top.type, score: k?.score ?? null, goal: planned ? wk.outcome : "", firstVisit: !last }, [], personFacts(r, { topic, risk: k }));
  const checkIns = forcedCheckIns(r, today, top), q = (text) => ({ text, forRisk: top.risk || "Today's focus" });
  return {
    mainFocus: k ? `${top.title} (${k.score})` : top.title, checkIns,
    plannedOutcome: planned ? wk.outcome : `One small step done on "${top.title}", and the next step agreed: what, who and by when.`,
    whereNow: `${wk ? `Week ${wk.week} of the plan: ${wk.title}.` : "No weekly plan yet."} ${last ? `Last visit: ${day(last)}.` : "This is the first visit."}`,
    whyThisFocus: top.why ? `${top.why}.` : "Nothing on the file points to one focus yet: ask what they want.",
    questions: [q(g.questions[0]), ...checkIns.map((c) => { const name = c.replace(/\s*\(\d+\)$/, ""); return { text: `How are things with ${name.toLowerCase()} this week?`, forRisk: name }; }), ...g.questions.slice(1).map(q)],
    proofToCollect: [...new Set([planned && wk.proof, ...g.proof].filter(Boolean))],
    before: [...g.before.filter((t) => !/service details/.test(t)).map((title) => ({ title, why: "From their file." })), { title: "Tell a colleague your visit times", why: "Lone working." }],
    bring: g.bring.map((title) => ({ title, why: "Usual for this topic." })),
    after: [{ title: "Save proof the same day", why: "A note without proof counts as talk only." }],
  };
}

// The prep that was used, in short, kept on the signed note. open: the next steps open at the visit. null when there was none.
const cut = (t) => String(t ?? "").slice(0, 300);
export const usedPrep = (p, { open = [], first = "" } = {}) => (!p ? null : { focus: cut(p.mainFocus), outcome: cut(p.plannedOutcome), questions: readyQuestions(open, p.questions ?? [], ASK_MAX, first).map((q) => cut(q.text)),
  sheets: (p.guide?.material ?? []).map((m) => cut(m.name)), at: p.made?.at ?? p.auto?.at ?? "", how: p.made?.how ?? "" });
export const HOW_MADE = { ai: "Made with AI help", code: "Made without the AI, from the file", plain: "Made from the file: the worker set the AI's plan aside" };

// What happened at the visit, for the next PREPARE: copied from the signed note, never worded by the AI.
export function afterLine(n, first) {
  if (!n) return "";
  const steps = (n.nextSteps ?? []).map((x) => `${x.text}${x.who ? `, ${x.who}` : ""}${x.due ? `, by ${x.due}` : ""}`).join("; ");
  return `LAST VISIT (signed ${n.date}; prepare the next visit from it): What came out of it: ${n.outcomeText || "[NOT GIVEN]"}${n.outcomeStatus ? ` (${n.outcomeStatus.toLowerCase()})` : ""}. What ${first} did themselves: ${n.residentDid || "[NOT GIVEN]"}. Agreed next steps: ${steps || "none"}.`;
}

// ---------- Carried forward, refusals and another way (from signed notes only) ----------
const byDate = (r) => [...(r.notes ?? [])].sort((a, b) => String(a.date).localeCompare(String(b.date)));
const RETRY = /^(?:Try again|Ask again about|Ask again):\s*/i;
const firstOf = (r) => String(r.name ?? "").split(" ")[0] || "they";
const none = (t) => !String(t ?? "").trim() || /^none\.?$/i.test(String(t).trim());
// A step that did not work is not offered the same way again: a smaller way, or (said no) ask what would help instead.
const anotherWay = (step, declined, first) => (declined
  ? `Don't ask the same way again. Ask ${first} what would make "${step}" easier, or what they would like to do instead.`
  : `Try a smaller way: do the first part of "${step}" together in the visit, with ${first} leading.`);

// Each open agreed step with who, when, what got in the way, whose idea it was, and (if it did not work) another way to try.
export function carried(r) {
  const notes = byDate(r), first = firstOf(r), checks = notes.flatMap((n) => n.followUps ?? []);
  return openItems(r).map((x) => {
    const step = String(x.text).replace(RETRY, ""), fu = checks.filter((f) => f.text === x.text || f.text === step).at(-1), n = notes.find((m) => m.id === x.noteId);
    const failed = notes.some((m) => (m.actions ?? []).some((a) => a.text === step && a.status === "failed"));
    const declined = /^Ask again/i.test(x.text);
    const said = String(fu?.cameOf || fu?.words || "").trim(), part = fu?.status === "partly" ? `partly worked${said ? `: ${said}` : ""}` : ""; // partly is its own result: progress, never "it did not work"
    const didnt = fu?.status === "no" ? `not done${said ? `: ${said}` : ""}` : part ? ""
      : declined ? `${first} said no last time` : RETRY.test(x.text) ? "not done last time" : failed ? "it did not work" : "";
    return { text: x.text, step, who: x.who ?? "", due: x.due ?? "", from: x.from, noteId: x.noteId ?? "", blockers: none(n?.barriers) ? "" : n.barriers,
      preference: x.idea === "theirs" ? `${first}'s own idea` : "", ...(part && { part }), ...(x.missedOn && { missed: "not done: missed visit" }), didnt, instead: didnt ? anotherWay(step, declined || /said no|declin|refus/i.test(didnt), first) : "" };
  });
}

// Topics the resident said they did not want to go back to, in the worker's words in a signed note, until a later note works on it.
const REFUSE = [/(?:did ?n.?t|did not|does ?n.?t|does not|do ?n.?t|do not) want to (?:talk about|revisit|go back to|discuss|look at|work on) ([^.;,]+)/gi, /asked not to (?:talk about|revisit|discuss|go back to) ([^.;,]+)/gi];
const STOP = new Set(["about", "again", "their", "there", "these", "this", "that", "with", "today", "anymore", "right", "more", "week", "next", "time"]);
const words = (t) => (String(t ?? "").toLowerCase().match(/[a-z]{4,}/g) ?? []).filter((w) => !STOP.has(w));
const overlaps = (a, b) => { const w = new Set(words(b)); return words(a).some((x) => w.has(x)); };
export function refusedTopics(r) {
  let out = [];
  for (const n of byDate(r)) {
    const worked = [...(n.risks ?? []), n.focus?.title, n.focus?.risk].filter(Boolean);
    out = out.filter((t) => !worked.some((w) => overlaps(t.text, w)));
    const text = `${n.text ?? ""} ${n.barriers ?? ""}`;
    for (const re of REFUSE) for (const m of text.matchAll(re)) out.push({ text: m[1].replace(/\s*\([^)]*\)/g, "").replace(/\s+again$/i, "").trim(), date: n.date, noteId: n.id });
  }
  return out;
}

// The focus options for Get ready: never a topic they said no to (a 5+ check-in still stays: focus.js forcedCheckIns),
// and a step that did not work comes back as another way, not the same step.
export function nextOptions(r, today) {
  const no = refusedTopics(r), tried = carried(r).filter((c) => c.didnt);
  return focusOptions(r, today).filter((o) => !no.some((t) => overlaps(t.text, `${o.title} ${o.risk}`)))
    .map((o) => (o.also && no.some((t) => overlaps(t.text, o.also)) ? (({ also, ...x }) => x)(o) : o)) // a related topic they said no to is dropped too
    .map((o) => { const c = tried.find((x) => x.text === o.title || x.step === o.title); return c ? { ...o, title: `Another way: ${c.step.replace(/[.\s]+$/, "")}`, why: `${o.why} · ${c.didnt}` } : o; });
}

// What to check on opening Get ready, each with its dated source: reviews due, an old assessment, risks with no plan,
// overdue steps, no goals in their words, and anything changed since the draft was made.
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
export function checksFor(r, today) {
  const out = [], plan = `#/residents/${r.id}/plan`, a = (r.assessments ?? []).at(-1)?.date ?? r.moveIn;
  for (const q of reviewsDue(r, today)) out.push({ text: `Quarter ${q.q} review ${q.status === "overdue" ? "overdue" : "due"}`, date: q.due, href: plan });
  if (a && daysBetween(a, today) > 90) out.push({ text: "Risk assessment not updated for over 3 months: check it is still right", date: a, href: plan });
  for (const k of r.risks ?? []) if (k.score >= 5 && !k.plan) out.push({ text: `No risk plan for ${k.name} (${k.score}/10)`, date: a, href: plan });
  for (const c of carried(r)) if (c.due && c.due < today) out.push({ text: `Overdue: ${c.step}`, date: c.from, href: c.noteId ? `#/visit/${r.id}/${c.noteId}` : "" });
  if (!goalsOf(r).length) out.push({ text: "No goals in their own words on file", date: "", href: plan });
  return out;
}

// The Get ready card: what to check, the steps carried forward (with another way where one did not work), today's activity.
// h: { esc, nice } from the page.
export function checkCard(r, p, today, { esc, nice }) {
  const src = (date, href) => (href ? ` <a class="muted" href="${esc(href)}">${date ? esc(nice(date)) : "see"}</a>` : date ? ` <span class="muted">${esc(nice(date))}</span>` : "");
  const checks = checksFor(r, today), steps = carried(r).slice(0, 5), act = p?.guide?.activity, first = firstOf(r);
  if (!checks.length && !steps.length && !act) return "";
  return `<div class="card gr-checks"><h2>Check before you go</h2>
    ${checks.length ? `<ul class="brief">${checks.map((c) => `<li class="warn-text">${esc(c.text)}${src(c.date, c.href)}</li>`).join("")}</ul>` : ""}
    ${steps.length ? `<div class="label">Carried forward</div><ul class="brief">${steps.map((c) => `<li><b>${esc(c.step)}</b> <span class="muted">· ${esc(c.who || "who?")}${c.due ? `, by ${esc(nice(c.due))}` : ""}${c.preference ? ` · ${esc(c.preference)}` : ""}</span>${c.missed ? ` <span class="warn-text">· ${esc(c.missed)}</span>` : ""}${src(c.from, c.noteId && `#/visit/${r.id}/${c.noteId}`)}${c.part ? `<div class="muted">${esc(c.part.replace(/^./, (l) => l.toUpperCase()))}</div>` : ""}${c.didnt && c.blockers ? `<div class="muted">Got in the way: ${esc(c.blockers)}</div>` : ""}${c.instead ? `<div><span class="warn-text">${esc(c.didnt)}.</span> ${esc(c.instead)}</div>` : ""}</li>`).join("")}</ul>` : ""}
    ${act ? `<div class="label">Today's activity</div><div><b>${esc(act.name)}</b>${act.fresh ? ` <span class="pill soft">New for ${esc(first)}</span>` : ""}</div>${act.easier ? `<div class="muted">If it's too much: ${esc(act.easier)}</div>` : ""}` : ""}</div>`;
}

// ---------- Since the last full session: missed visits and short contacts (welfare checks, calls, texts) ----------
// Copied from the signed records only, never worded by the AI. Get ready shows them first, and PREPARE gets them as "SINCE LAST SESSION".
const CONTACT_MODES = ["In Person", "By Phone", "Text Message", "Video"]; // paperwork (email, post, admin) is not a contact
const fullSession = (n) => !isMissed(n) && typeInfo(supportTypeOf(n))?.form === "session";
const welfareOf = (n) => supportTypeOf(n) === "Welfare Check";
const dot = (t) => String(t ?? "").trim().replace(/[.\s]+$/, "");
const wday = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" });
export function sinceLast(r) {
  const notes = byTime(r?.notes ?? []), at = notes.findLastIndex(fullSession);
  return notes.slice(at + 1).filter((n) => isMissed(n) || welfareOf(n) || CONTACT_MODES.includes(modeOf(n.contact))).map((n) => {
    const a = n.attempt, mode = modeOf(n.contact), step = n.nextSteps?.[0];
    const type = isMissed(n) ? "Missed visit" : welfareOf(n) ? "Welfare check" : mode === "By Phone" ? "Phone call" : mode === "Text Message" ? "Text" : supportTypeOf(n);
    const what = isMissed(n) ? (a ? missedLine(a) : dot(String(n.text).replace(/^Missed visit \([^)]*\):\s*/, "")))
      : welfareOf(n) ? `${dot(String(n.text).replace(/^Welfare check\.\s*/, "").replace(/\s*Presented:[\s\S]*$/, ""))}${n.welfare?.how ? `. Presented: ${n.welfare.how}` : ""}`
      : dot(n.entry?.text || n.text);
    const worries = [...(a?.worries ?? []).map((k) => WORRIES.find((w) => w[0] === k)?.[2]).filter(Boolean),
      n.welfare?.safeguarding === "concern" && `safeguarding concern: ${n.welfare.safeguardingNote}`, n.managerTold && "manager told"].filter(Boolean).join("; ");
    const next = a ? `${a.next.how.toLowerCase()} on ${a.next.date}` : step ? `${dot(step.text).toLowerCase()}${step.due ? ` on ${step.due}` : ""}` : "";
    return { date: n.date, type, what: what.slice(0, 300), worries, next, noteId: n.id ?? "", ...(a?.kind && { kind: a.kind }) };
  });
}
// One line each, for the PREPARE input.
export const sinceBlock = (list) => list.map((x) => `- ${x.date}, ${x.type}: ${x.what}. Worries: ${x.worries || "none"}. Agreed next contact: ${x.next || "none"}.`).join("\n");
// "2 missed visits (Mon, Wed), 1 welfare check (Thu)"
export function sinceSummary(list) {
  const types = [...new Set(list.map((x) => x.type))];
  return types.map((t) => { const xs = list.filter((x) => x.type === t); return `${xs.length} ${t.toLowerCase()}${xs.length > 1 ? "s" : ""} (${xs.map((x) => wday(x.date)).join(", ")})`; }).join(", ");
}
// The first question of the visit picks it up. Plain words, nothing assumed about what happened.
export function sinceQuestion(list) {
  const m = list.filter((x) => x.type === "Missed visit").length;
  return m && list.some((x) => x.kind) ? "We did not get to meet last time: how have things been?" : m ? `We missed each other ${m === 1 ? "last time" : m === 2 ? "twice" : `${m} times`}: how have things been?` : `How have things been since we spoke on ${wday(list.at(-1).date)}?`;
}
export const sinceQ = (list) => ({ text: sinceQuestion(list), forRisk: SINCE_Q });

// ---------- The same thing written more than once lately (poor sleep, money worries...) ----------
// Plain word patterns over the signed notes and contacts of the last 4 weeks, no AI: a theme shows once 2 or more of them say it.
// It is what was said or seen, with the exact words and the note it came from: never a diagnosis, never a score.
// shortcut: set phrases only, and an unclear one is left out rather than guessed; add a phrase (and a test) when a real one is missed.
const NOT = "(?:\\w+n['’]t|not|never|cannot|hardly|barely)", HER = "(?:his|her|their|my)", FEEL = "(?:feel(?:s|ing)?|felt|gets?|getting|seem(?:s|ed)?)", VERY = "(?:(?:very|really|quite|so|a bit|still|pretty|more) )*";
const AREA = "(?:room|flat|kitchen|bathroom|home)", MESSY = "(?:untidy|messy|a mess|dirty|filthy|cluttered|damp|mouldy|in a (?:bad|poor) (?:state|condition))";
// [key, label, one open question, the phrases]
export const THEMES = [
  ["sleep", "Poor sleep", "How have you been sleeping lately?", `${NOT}(?: been| really| even)* (?:sleep(?:ing)?|slept)(?! (?:rough|in|there|here|over|at (?!all)))(?: (?:well|much|properly|at all))?|(?:trouble|difficulty|problems?|struggl\\w+|hard)(?: with| to| getting to)? sleep(?:ing)?|(?:poor|bad|broken|disturbed|lack of) sleep|sleep(?:ing)? (?:(?:is|was|has been|been) )?(?:very )?(?:badly|poorly|little|bad|poor|terrible|broken)|insomnia|(?:awake|up) (?:all|most of the) night|nightmares?`],
  ["eating", "Not eating well", "How has eating been going?", `${NOT}(?: been| really)* (?:eating|eaten)(?! (?:meat|fish|nuts|pork|dairy|gluten))(?: (?:well|much|properly|enough|at all))?|${NOT}(?: really)? eat (?:well|much|properly|enough|anything|at all|all day)|(?:skipp|miss)(?:ed|ing) meals?|(?:no|lost(?: ${HER})?|poor|little) appetite|no food|stopped eating|eating (?:very little|less|badly|poorly)|gone without (?:food|meals)`],
  ["mood", "Low mood", "How have you been feeling in yourself?", `low (?:in )?mood|mood (?:is|was|seem(?:s|ed)|has been) ${VERY}low|(?:${FEEL}|been feeling) ${VERY}(?:low|down|depressed|hopeless|tearful|fed up|sad|miserable)|(?:is|was|are|were|i['’]m) ${VERY}(?:depressed|tearful|fed up|miserable)|crying|cried`],
  ["money", "Money worries", "How are things with money at the moment?", `money worr(?:y|ies)|worr(?:y|ied|ying) about (?:\\w+ ){0,2}(?:money|rent|bills?|debts?)|(?:ran|run|running) out of (?:money|gas|electric(?:ity)?)|(?:no|short of|low on|not enough|hardly any) money(?! (?:worr|problem|issue|concern))|(?:can['’]?t|cannot|couldn['’]?t|could not) afford|arrears|in debt|behind (?:with|on) (?:\\w+ )?(?:rent|bills?|payments?)|bailiffs?|skint|sanctioned`],
  ["pain", "Pain", "How has your body been feeling?", `in (?!(?:\\w+ ){0,2}(?:no|any|less|pain-free)\\b)(?:\\w+ ){0,3}pain|(?:back|knee|leg|hip|chest|tooth|stomach|tummy|joint|neck|shoulder|foot|hand) pains?|pain in ${HER}|tooth ?ache|(?:head|back|stomach|ear) ?aches?|aches and pains|(?:back|knee|leg|hip|tooth|stomach|neck|shoulder|foot|hand) (?:hurts|is hurting|is sore)`],
  ["alone", "Feeling alone", "Who have you seen or talked to this week?", `${FEEL} ${VERY}(?:isolated|lonely|alone)|(?:is|was|been|i['’]m) ${VERY}(?:isolated|lonely)|loneliness|isolating (?:him|her|them|my)sel(?:f|ves)|${NOT}(?: been| really)* (?:left|leaving) (?:${HER}|the) (?:room|flat|house)|stay(?:s|ed|ing) in (?:his|her|their|my) room|no (?:friends|visitors)|no one to talk to|${NOT} (?:seen|spoken to) anyone`],
  ["conflict", "Arguments", "How are things with the people around you?", `argu(?:ed|ing|ments?)|fell out(?! of)|fall(?:en|ing) out with|(?:had|having) a row|rows? with|shouting match|shouted at`],
  ["substance", "Alcohol or drugs", "How have things been with drinking or drug use lately?", `(?:can['’]t stop )?drinking(?! (?:\\w+ )?(?:water|tea|coffee|juice|squash|fluids|plenty))|(?:is|was|were|got|been|getting) ${VERY}drunk|hung ?over|sme(?:lt|lled) of (?:alcohol|drink|cannabis|weed)|(?:using|took|taking|smok(?:ing|ed)) (?:drugs|cannabis|weed|spice|heroin|crack|cocaine)|relaps(?:ed?|ing)|under the influence`],
  ["room", "Room condition", "How is your room to live in at the moment?", `${AREA}\\b(?:(?!\\b(?:no|not|never|less|\\w+n['’]t)\\b)[^.!?;,]){0,30}?\\b${MESSY}|(?:untidy|messy|dirty|filthy|cluttered|damp|mouldy) ${AREA}|mould (?:on|in)|rubbish (?:piling|piled|on the floor|everywhere)|hoarding`],
].map(([key, label, ask, re]) => ({ key, label, ask, re: new RegExp(`\\b(?:${re})\\b`, "gi") }));

const NEG = /\b(?:no|not|never|nor|neither|without|den(?:y|ies|ied|ying)|stopped|quit|gave up|given up|cut down|less|nothing|none|rarely|seldom|sober|off|free (?:from|of)|away from|avoid\w*|\w+n['’]t|didnt|doesnt|isnt|wasnt|hasnt|dont)\b/i;
// Not a fact about them now: a question asked, a maybe, or long ago.
const MAYBE = /\b(?:asked (?:\w+ ){0,2}(?:about|if|whether)|if|whether|in case|risk of|avoid|prevent|history of|used to|in the past|years? ago|last year|as a child)\b/i;
const BETTER = /\b(?:no longer|gone|stopped|cleared|paid off|sorted|better|improv\w+|lifted|resolved|eased|less|not (?:a problem|an issue))\b/i;
const OTHERS = /\b(?:mum|dad|mother|father|parents?|brother|sister|son|daughter|kids?|child(?:ren)?|baby|wife|husband|partner|boyfriend|girlfriend|ex|cousin|uncle|aunt|nan|gran(?:dad)?|friends?|mates?|neighbours?|housemates?|flatmates?|visitors?|other (?:residents?|tenants?)|man|woman)(?:['’]s)?\b/i;
const HARD = /[:;()"“”]|\b(?:but|because|so|although|though)\b|\band (?=(?:he|she|they|i|is|was|has|had|said|now)\b)/gi;
// Is this phrase really said of them? "Not drinking, arguing or low", "no trouble sleeping" and "arrears cleared" are not.
function holds(sentence, m, key) {
  // What came before in the same clause, without other themes that say "not" themselves ("not sleeping, feeling low" is both).
  let before = sentence.slice(0, m.index);
  for (const t of THEMES) before = before.replace(t.re, (x) => (NEG.test(x) ? " " : x));
  before = before.split(HARD).at(-1);
  const parts = before.split(/,|\bn?or\b/i), near = /^\s*(?:(?:or|and|nor|any|is|are|was|signs? of)\s*)*$/i.test(parts.at(-1)) ? before : parts.at(-1); // a list: the "no" at its start counts for each thing
  if (NEG.test(near) || MAYBE.test(near) || (key !== "conflict" && OTHERS.test(near))) return false;
  const after = sentence.slice(m.index + m[0].length).split(/[;,()"“”]|\b(?:and|because|so)\b/i)[0], well = BETTER.exec(after);
  if (MAYBE.test(after)) return false;
  return !well || (/\b(?:any|to|wants?|not|never)\b|n['’]t\b/i.test(after.slice(0, well.index)) && !/^no/i.test(well[0]));
}
const RECENT_DAYS = 28;
export function sharedThemes(r, today = new Date().toISOString().slice(0, 10)) {
  const notes = byTime(r?.notes ?? []).filter((n) => n.date <= today && daysBetween(n.date, today) <= RECENT_DAYS && !isMissed(n) && (fullSession(n) || welfareOf(n) || CONTACT_MODES.includes(modeOf(n.contact)))).reverse();
  const names = [...(r?.risks ?? []).map((k) => k.name), ...goalsOf(r ?? {})].map((x) => x.toLowerCase());
  return THEMES.map(({ key, label, ask, re }) => ({ key, label, ask, seen: notes.flatMap((n) => {
    const sg = `${n.safeguardingNote ?? ""} ${n.welfare?.safeguardingNote ?? ""}`;
    const { "Goal / risk": _g, Proof: _p, "Next step": _n, ...told } = textSections(n.text ?? ""), parts = Object.values(told); // the goal's name, file names and plans are not things said or seen
    for (const s of (parts.length ? parts.join("\n") : String(n.text ?? "").split(/\bNext steps?:/)[0]).split(/(?<=[.!?]["”]?)\s+|\n+/).map((x) => x.trim())) {
      if (!s || s.endsWith("?") || /^(?:Goal \/ risk|Safeguarding|Proof)\b/i.test(s) || sg.includes(s)) continue;
      const low = s.toLowerCase(), m = [...s.matchAll(re)].find((x) => holds(s, x, key) && !names.some((k) => k.includes(x[0].toLowerCase()) && low.includes(k)));
      if (m && !patternFlags(s, { hasProof: true }).some((f) => f.type === "safeguarding")) return [{ date: n.date, noteId: n.id ?? "", words: s }]; // a safeguarding word: the safeguarding steps deal with it, not this list
    }
    return [];
  }) })).filter((t) => t.seen.length > 1).sort((a, b) => b.seen.length - a.seen.length);
}
function themesHtml(r, today, { esc, nice }) {
  const list = sharedThemes(r, today).map((t) => `<li><b>${esc(t.label)}</b> <span class="muted">in ${t.seen.length} notes</span><ul>${t.seen.slice(0, 3).map((x) => `<li>${x.noteId ? `<a href="#/visit/${esc(r.id)}/${esc(x.noteId)}">${esc(nice(x.date))}</a>` : esc(nice(x.date))}: “${esc(x.words)}”</li>`).join("")}</ul><div>You could ask: “${esc(t.ask)}”</div></li>`);
  if (!list.length) return "";
  return `<div class="label">Written more than once in the last 4 weeks</div><p class="muted">What was said or seen, word for word from signed notes. It is not a diagnosis.</p><ul class="brief gr-themes">${list.slice(0, 3).join("")}</ul>${list.length > 3 ? `<details><summary>${list.length - 3} more</summary><ul class="brief gr-themes">${list.slice(3).join("")}</ul></details>` : ""}`;
}

// The attempt page's red card, before the next visit (Get ready and Today): why, the safeguarding steps, and what was done.
export const concernHtml = (c, { esc, safeSteps = "" }) => (!c ? "" : `<div class="av-red" role="region" aria-label="This may be a welfare concern"><h3>This may be a welfare concern</h3><ul>${c.reasons.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
    <p>${esc(safeSteps)}</p><ul>${c.steps.map(([t, ok]) => `<li>${esc(t)}: <b>${ok ? "yes" : "not yet"}</b></li>`).join("")}</ul></div>`);
// The Get ready card at the top: what happened since the last full session, the steps still open from it, and the
// red card when missed visits in a row reach the concern level, and anything written more than once lately. h: { esc, nice, safeSteps, today } from the page.
export function sinceCard(r, { esc, nice, safeSteps = "", today }) {
  const list = sinceLast(r), c = missedConcern(r), open = openItems(r).filter((x) => x.attempt || x.missedOn), themes = themesHtml(r, today, { esc, nice });
  if (!list.length && !c && !themes) return "";
  const red = concernHtml(c, { esc, safeSteps });
  return `<section class="card gr-since" aria-labelledby="gr-since-h"><h2 id="gr-since-h">Since last time</h2>${list.length ? `<p><b>${esc(sinceSummary(list))}</b></p>
    <ul class="brief">${list.map((x) => `<li>${esc(nice(x.date))}, ${esc(x.type.toLowerCase())}: ${esc(x.what)}.${x.worries ? ` <span class="warn-text">Worries: ${esc(x.worries)}.</span>` : ""}${x.next ? ` <span class="muted">Next: ${esc(x.next.replace(/\d{4}-\d{2}-\d{2}/, (d) => nice(d)))}.</span>` : ""}</li>`).join("")}</ul>` : ""}
    ${open.length ? `<div class="label">Still open: close these at the visit</div><ul class="brief">${open.map((x) => `<li><b>${esc(x.text)}</b>${x.due ? ` <span class="muted">· by ${esc(nice(x.due))}</span>` : ""}${x.missedOn ? ` <span class="warn-text">· not done: missed visit</span>` : ""}</li>`).join("")}</ul>` : ""}${red}${themes}</section>`;
}
