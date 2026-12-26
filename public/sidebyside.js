// Side by Side: the small rules that join up a visit with the next one, shared by the pages, the server and the tests.
// Whose job each next step is, what we said we would do, their answer about last time, the organisation's guidance,
// how they want to do an activity today, and someone else's view kept apart from theirs. Pure: no page, no fetch.
const t = (x) => String(x ?? "").trim();
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const cut = (x, n) => t(x).slice(0, n);
const isDay = (x) => /^\d{4}-\d{2}-\d{2}$/.test(x ?? "");

// ---- How they want to do an activity today ----
// One choice, kept in L.act.level for the step and the shared screen both. For today only: it is never put in the note,
// the outcomes, the independence figures or the growth tree. What really happened is still the result they tap.
export const LEVELS = [["show", "Show me"], ["together", "Try with me"], ["try", "I'll try"]];
export const levelLine = (level, first) => ({ show: `You do it first. Say what you are doing. ${first} watches and can stop you to ask.`,
  together: `Do a bit each. Let ${first} go first where they can.`,
  try: `${first} does it. Stay close, wait, and help only if ${first} asks.` })[level] ?? "";

// ---- Whose job a next step is ----
// Worked out from the name on it, so older notes work too. Anyone who is not the tenant (or the tenant and someone) owes it to them.
const BOTH = /\b(?:both|them|us|we|resident|tenant)\b/i;
export function kindOf(step, first, worker = "") {
  const who = t(step?.who); if (!who) return "";
  if (step.kind === "service" || /\bour service\b/i.test(who)) return "service"; // "Sam Lee (our service)": a colleague can share the tenant's first name
  if ((t(first) && new RegExp(`(?:^|[^\\p{L}])${reEsc(t(first))}(?!\\p{L})`, "iu").test(who)) || BOTH.test(who)) return "tenant";
  return /^me$/i.test(who) || (worker && who.toLowerCase() === t(worker).toLowerCase()) ? "worker" : "service";
}
// What we said we would do for them and have not done yet, with its place in the open list (the fu-… answers use it).
// Left out: "Next session", a booked next try after a missed visit and "Check with them how this went". The visit itself answers those.
export const promises = (open = [], first = "", worker = "") => open.map((x, i) => ({ ...x, i: x.key ?? i, kind: kindOf(x, first, worker) }))
  .filter((x) => ["worker", "service"].includes(x.kind) && !x.attempt && !x.ask && !/^(?:(?:the )?next (?:session|visit|contact)|check with .* how this went)\b/i.test(t(x.text)));
// A promise made by saying yes to a card they shared (GET /api/cards): asked about in the visit like any other, until a signed note says
// it is done. key: its own name in the draft, because it is not from a note and the list can change while the visit is open.
export const cardPromises = (cards = [], notes = []) => cards.flatMap((c) => { const p = (c.worker ?? []).filter((x) => x.kind !== "suggest").at(-1); if (!p?.due) return [];
  let x = { text: p.text, who: p.by, due: p.due, from: p.at.slice(0, 10), card: c.id, key: `c${c.id}` };
  for (const n of notes) { if (n.nextSteps?.some((y) => y.card === c.id)) return []; // on the list already, as a step from a visit
    for (const f of n.followUps ?? []) if (f.card === c.id && f.text === p.text) { if (["done", "dropped"].includes(f.status)) return []; if (f.due) x = { ...x, due: f.due, moved: f.reason ?? "" }; } }
  return [x]; });
export const lateBy = (due, today) => (isDay(due) && due < today ? Math.round((Date.parse(today) - Date.parse(due)) / 864e5) : 0);
// Answered: done, or a new date and why, or not needed and why.
export const answered = (saved, i) => { const s = saved?.[`fu-s${i}`], why = !!t(saved?.[`fu-r${i}`]); return ["done", "partly", "no", "changed"].includes(s) || (s === "dropped" && why) || (s === "open" && why && isDay(saved?.[`fu-d${i}`])); };
// Started but not finished: a new date with no reason, a reason with no date, or not needed with no reason.
export const halfSaid = (saved, i) => !answered(saved, i) && (saved?.[`fu-s${i}`] === "dropped" || (saved?.[`fu-s${i}`] === "open" && (isDay(saved?.[`fu-d${i}`]) || !!t(saved?.[`fu-r${i}`]))));

// ---- What they say about last time's steps ----
// The stored status stays one older notes use: done, partly, no, or dropped for a changed mind. answer keeps which button it was, so
// a changed mind is told as their choice and never as something that failed. words: what they said about it.
export const FOLLOW = [["done", "Worked for me"], ["partly", "Partly worked"], ["no", "Something got in the way"], ["changed", "I've changed my mind"]];
const ANSWER = { done: "worked", partly: "partly", no: "blocked", changed: "changed" }, FROM = { worked: "done", partly: "partly", blocked: "no", changed: "dropped" };
const STATUS = ["done", "partly", "no", "open", "dropped"];
export const answerOf = (f) => (FROM[f?.answer] ? f.answer : FROM[f?.status] ? f.status : ""); // "changed" or "worked" sent as the status is read the same
// Every open step with its answer, for the note. asked(x): the question that was asked about it, so their own words go with it.
// steps: what was agreed today. A step that something got in the way of, turned into our job (saved.stopped), is replaced by it (to), so they are not set the same goal again.
export function followUpsFrom(open = [], saved = {}, answers = [], asked = () => "", steps = []) {
  return open.map((x, n) => { const i = x.key ?? n, to = saved[`fu-s${i}`] === "no" && steps.find((y) => saved.stopped?.[y.text]?.of === x.text)?.text; const s = saved[`fu-s${i}`] || "open", due = s === "open" && isDay(saved[`fu-d${i}`]) ? saved[`fu-d${i}`] : "", q = asked(x), words = q && t(answers.find((a) => a.q === q)?.a);
    const answer = asked(x) ? ANSWER[s] : ""; // theirs to answer; our own promises are only ticked done
    return { text: x.text, from: x.from, status: s === "changed" ? "dropped" : STATUS.includes(s) ? s : "open", cameOf: t(saved[`fu-c${i}`]), reason: s === "changed" ? words || "" : s === "dropped" || due ? t(saved[`fu-r${i}`]) : "", ...(answer && { answer }), ...(due && { due }), ...(words && { words }), ...(to && { to }), ...(x.card && { card: x.card }) }; });
}
export const cleanFollowUps = (list) => (Array.isArray(list) ? list : []).map((f) => { const answer = answerOf(f), status = answer ? FROM[answer] : STATUS.includes(f?.status) ? f.status : "open", due = status === "open" && isDay(f?.due) ? f.due : "";
  return { text: cut(f?.text, 5000), from: cut(f?.from, 300), status, cameOf: cut(f?.cameOf, 300), reason: status === "dropped" || due ? cut(f?.reason || (answer === "changed" ? f?.words : ""), 1000) : "", ...(answer && { answer }), ...(due && { due }), ...(t(f?.words) && { words: cut(f.words, 1000) }), ...(status === "no" && t(f?.to) && { to: cut(f.to, 5000) }), ...(t(f?.card) && { card: cut(f.card, 80) }) }; });
// One line for the note writer. A changed mind is told as their choice, never as something that failed.
export const followLine = (f) => `${f.text}: ${f.answer === "changed" ? "they changed their mind, so this is closed. It is their choice, not a failure" : f.status === "partly" ? "partly worked" : f.status}${f.due ? `, new date ${f.due}` : ""}${f.cameOf ? `, ${f.cameOf}` : ""}${f.reason && f.reason !== f.words ? ` (${f.status === "dropped" ? "dropped" : "why"}: ${f.reason})` : ""}${f.words ? `. They said: ${quote(f.words)}` : ""}`;

// ---- What got in the way, turned into our job ----
export const barrierStep = (title, what = "") => `Sort out what stopped ‘${t(title).replace(/[.\s]+$/, "")}’${t(what) ? `: ${t(what).replace(/[.\s]+$/, "")}` : ""}`;

// ---- What matters to them, in their words ----
// Offered only from an answer to a question that asked what they want, today. Never guessed from anything else.
const WANTS = /\bmatters? (?:most )?to you\b|\bimportant to you\b|\bwhat (?:matters|do you want|would you like|would (?:make|help|you want))\b|\bhelp(?:ful)? (?:you )?today\b/i;
export const mattersFrom = (asks = []) => t(asks.find((a) => WANTS.test(a?.q ?? "") && t(a?.a).split(/\s+/).length > 1 && !/^(?:yes|no|not sure|nothing)\b/i.test(t(a.a).replace(/^["“]/, "")))?.a).replace(/^["“]([^"“”]*)["”]$/, "$1");
export const cleanAgreed = (a) => { const x = { matters: cut(a?.matters, 500), helped: cut(a?.helped, 500), ...(isDay(a?.checkIn) && { checkIn: a.checkIn }) }; return x.matters || x.helped ? x : null; };
const quote = (x) => `"${t(x).replace(/["“”]/g, "'")}"`;
export const agreedText = (a, first) => [a?.matters && `${first} said: ${quote(a.matters)}`, a?.helped && `What would tell ${first} it helped: ${quote(a.helped)}`].filter(Boolean).map((x) => (/[.!?]"$/.test(x) ? x : `${x}.`)).join(" ");

// ---- Someone else's view ----
// A carer, family, an advocate or another professional. Always with who said it, never in quote marks: only the tenant's
// own words are quoted in a note, so these can never be taken for theirs.
export const OTHERS = { family: "Family", carer: "Carer", advocate: "Advocate", professional: "Other professional" };
export const cleanOthers = (list) => (Array.isArray(list) ? list : []).map((o) => ({ role: OTHERS[o?.role] ? o.role : "", who: cut(o?.who, 80), words: cut(o?.words, 1000).replace(/["“”]/g, "'").replace(/\s*\n\s*/g, " ") })).filter((o) => o.words && (o.role || o.who)).slice(0, 4);
// Everything typed in these new places, so a worry in any of them is found like one typed anywhere else.
export const sideWords = (b) => [b?.agreed?.matters, b?.agreed?.helped, ...cleanOthers(b?.others).map((o) => o.words), ...cleanFollowUps(b?.followUps).flatMap((f) => [f.words, f.reason, f.cameOf])].filter(Boolean);
export const otherLine = (o) => `${[o.who, OTHERS[o.role] && (o.who ? `(${OTHERS[o.role].toLowerCase()})` : OTHERS[o.role])].filter(Boolean).join(" ")} told us: ${o.words.replace(/[.\s]+$/, "")}.`;
export const OTHERS_HEAD = "Someone else's view";
// Put in by code after the note is written, word for word, in its own part before the next steps: in the sections and the full note.
export function addPart(note, heading, text, source) {
  if (!text) return note;
  const at = note.sections.findIndex((x) => /^next step/i.test(x.heading));
  note.sections.splice(at < 0 ? note.sections.length : at, 0, { heading, text, source });
  const para = `${heading}: ${text}`, next = String(note.rmsDetails ?? "").search(/^next steps?:/im);
  note.rmsDetails = next < 0 ? `${String(note.rmsDetails ?? "").trim()}\n\n${para}` : `${note.rmsDetails.slice(0, next)}${para}\n\n${note.rmsDetails.slice(next)}`;
  return note;
}
export const mattersHead = (first) => `What matters to ${first}`;

// The organisation's own activity card for today's topic (sessionlib.js). Only one a manager has approved and that is still in date.
export const cardFor = (help, topic) => (help?.cards ?? []).find((c) => c.on !== false && c.state === "ok" && c.topic === topic) ?? null;
