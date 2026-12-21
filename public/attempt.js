// Attempted visit: the worker went to see a tenant and got no answer. Taps with times, any worries, the next attempt.
// Shared by the form (app.js), the server (POST /api/missed), the timeline and the tests. No imports: tests load it as is.

export const PLACES = ["Their room", "A shared house", "The office"];
// [key, label, words for the note]
export const TRIES = [
  ["knock", "Knocked or rang", "knocked or rang the bell"],
  ["call", "Called their phone", "called their phone"],
  ["text", "Texted", "sent a text"],
  ["asked", "Asked staff, residents or neighbours", "asked staff, other residents or neighbours if they had seen them"],
  ["landlord", "Checked with the landlord or a colleague", "checked with the landlord or a colleague"],
  ["card", "Left a card or note", "left a card or note"],
  ["wait", "Waited", "waited"],
];
export const WAITS = [5, 10, 15, 20, 30];
// Red signs: any one of them means this may be a welfare concern.
export const WORRIES = [
  ["highRisk", "Their risk is high", "their risk is high"],
  ["noContact", "No contact for some days", "no contact for some days"],
  ["post", "Post piling up", "post is piling up"],
  ["smell", "A smell or noise from the room", "there was a smell or noise from the room"],
  ["health", "Known health, overdose or self-harm risk", "they have a known health, overdose or self-harm risk"],
  ["safeguarding", "A safeguarding history", "they have a safeguarding history"],
];
// What the worker did about a worry (the red card's buttons).
export const ACTIONS = [
  ["manager", "Told my manager", "told my manager"],
  ["roomCheck", "Asked for a welfare check of the room (with a second person)", "asked the landlord or staff for a welfare check of the room, with a second person"],
  ["999", "Called 999", "called 999"],
];
export const NEXT_HOW = ["Visit", "Call", "Text"];
// Two short paths beside No answer: they declined, or the visit was moved. mode: the RMS missed mode it is saved under.
export const SHORT = {
  declined: { label: "They declined the visit", mode: "No Access", say: "declined the visit", when: "Time they told you", reasons: [["unwell", "Did not feel well"], ["notToday", "Did not want support today"], ["busy", "Was busy or going out"], ["noReason", "Did not say why"], ["other", "Another reason"]] },
  moved: { label: "Moved to another day", mode: "Absent", say: "visit moved to another day", when: "Time the new date was agreed", reasons: [["asked", "They asked to move it"], ["clash", "They had another appointment"], ["unwell", "They were not well"], ["worker", "I could not come"], ["other", "Another reason"]] },
};
export const reasonOf = (a) => label(SHORT[a?.kind]?.reasons ?? [], a?.reason)?.[1] ?? "";

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/, DATE = /^\d{4}-\d{2}-\d{2}$/;
const label = (list, k) => list.find((x) => x[0] === k);
const time = (t) => (TIME.test(t ?? "") ? t : "");
const and = (l) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`);
export const addDays = (d, k) => new Date(Date.parse(`${d}T00:00:00Z`) + k * 864e5).toISOString().slice(0, 10);

// A missed visit note, old or new.
export const isMissed = (n) => n.title === "Missed visit" || ["No Access", "Absent", "Missed"].includes(n.contact);
// Missed visits in a row: the latest notes that are all missed visits, since the last note of any other kind.
export const byTime = (notes = []) => [...notes].sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.createdAt ?? "").localeCompare(String(b.createdAt ?? "")));
export function missedInRow(notes = []) {
  const list = byTime(notes);
  let n = 0;
  for (let i = list.length - 1; i >= 0 && isMissed(list[i]); i--) n++;
  return n;
}

// Valor's rule: 14 days with no contact is a welfare concern, and a manager arranges a welfare check that day.
export const NO_CONTACT_CONCERN_DAYS = 14;
// Why the red "This may be a welfare concern" card shows: red signs ticked, 2 or more missed in a row (this one included),
// or no contact for 14 days or more (since: days since the last contact, or since moving in if never seen).
// A risk scored 5+ is listed as well when the card shows, but is not a reason on its own: most tenants have one,
// so it put the card on every first no-answer.
export function concernReasons({ worries = [], inRow = 0, risks = [], since = null }) {
  const out = worries.map((k) => label(WORRIES, k)?.[1]).filter(Boolean);
  if (inRow >= 2) out.push(`Missed ${inRow} visits in a row`);
  if (since >= NO_CONTACT_CONCERN_DAYS) out.push(`No contact for ${since} days`);
  const high = risks.filter((k) => k.score >= 5).sort((a, b) => b.score - a.score)[0];
  if (high && out.length) out.push(`A risk scored 5 or more: ${high.name}, ${high.score}/10`);
  return out;
}
// Before the next visit (Get ready, Today): the same red card once missed visits in a row reach the concern level (2),
// with what was already done about it on those missed visits. null below the concern level.
export function missedConcern(r) {
  const inRow = missedInRow(r?.notes);
  if (inRow < 2) return null;
  const run = byTime(r.notes).slice(-inRow), did = new Set(run.flatMap((n) => (n.attempt?.actions ?? []).map((x) => x.key)));
  const worries = [...new Set(run.flatMap((n) => n.attempt?.worries ?? []))];
  return { inRow, reasons: concernReasons({ worries, inRow, risks: r.risks ?? [] }),
    steps: [["Manager told", did.has("manager") || run.some((n) => n.managerTold)], ["Welfare check of the room asked for", did.has("roomCheck")]] };
}
// Goes on the manager's list as Urgent when saved: any worry, or 3 in a row.
export const tellsManager = (a, inRow) => !!a.worries?.length || inRow >= 3;

// Next attempt: within a day when there is a worry, otherwise their usual day.
export const suggestNext = (today, worried, usual) => (worried ? addDays(today, 1) : usual && usual > today ? usual : addDays(today, 7));

// Only known taps, real times and a real date survive. Throws a plain-English message for anything that must be fixed.
export function cleanAttempt(b = {}, today) {
  const no = (m) => { throw Object.assign(new Error(m), { status: 400 }); };
  const arrived = time(b.arrived);
  if (!arrived) no("Give the time you arrived.");
  const kind = Object.hasOwn(SHORT, b.kind ?? "") ? b.kind : "", why = { kind, reason: b.reason };
  if (kind && !reasonOf(why)) no("Tap the reason.");
  const place = kind ? "" : PLACES.includes(b.place) ? b.place : no("Say where you went: their room, a shared house or the office.");
  const seen = new Set(), tries = [];
  for (const t of kind ? [] : [].concat(b.tries ?? [])) {
    if (!label(TRIES, t?.key) || seen.has(t.key)) continue;
    seen.add(t.key);
    tries.push({ key: t.key, at: time(t.at) || arrived, ...(t.key === "wait" && { mins: WAITS.includes(Number(t.mins)) ? Number(t.mins) : 5 }) });
  }
  if (!kind && !tries.length) no("Tick at least one thing you tried.");
  if (![true, false].includes(b.worried)) no("Answer Any worries? Yes or No.");
  const worries = b.worried ? [...new Set([].concat(b.worries ?? []))].filter((k) => label(WORRIES, k)) : [];
  if (b.worried && !worries.length) no("Tick what worried you, or choose No.");
  const days = worries.includes("noContact") ? Math.min(365, Math.max(1, parseInt(b.noContactDays, 10) || 0)) : 0;
  if (worries.includes("noContact") && !parseInt(b.noContactDays, 10)) no("Say how many days with no contact.");
  const done = new Set(), actions = [];
  for (const x of [].concat(b.actions ?? [])) if (label(ACTIONS, x?.key) && !done.has(x.key)) { done.add(x.key); actions.push({ key: x.key, at: time(x.at) || arrived }); }
  const next = { date: String(b.next?.date ?? ""), how: NEXT_HOW.includes(b.next?.how) ? b.next.how : "Visit" };
  if (!DATE.test(next.date) || (today && next.date < today)) no(kind === "moved" ? "Pick the new date: today or later." : "Book the next attempt: today or later.");
  return { ...(kind && why), arrived, place, tries, worried: !!b.worried, worries, ...(days && { noContactDays: days }), actions, next };
}

const ukDay = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const WHERE = { "Their room": "their room", "A shared house": "the shared house", "The office": "the office" };
// The note, in plain English, from only the taps (no AI). Steps with their times, worries, what was done, the next attempt.
export function attemptNote(a, name, { inRow = 0, line = "" } = {}) {
  const out = a.kind ? [`${a.kind === "moved" ? "The visit was moved to another day" : `${name} declined the visit`}. ${a.kind === "moved" ? "The new date was agreed" : "I was told"} at ${a.arrived}. Reason: ${reasonOf(a).toLowerCase().replace(/^i /, "I ")}. The visit did not happen, so no support was given.`] : [`Attempted visit. I arrived at ${WHERE[a.place] ?? "their room"} at ${a.arrived} to see ${name}. There was no answer.`];
  if (!a.kind) out.push(`What I tried: ${a.tries.map((t) => `${t.at} ${label(TRIES, t.key)[2]}${t.mins ? ` for ${t.mins} minutes` : ""}`).join("; ")}.`);
  if (a.worried) out.push(`Worries: ${and(a.worries.map((k) => (k === "noContact" && a.noContactDays ? `no contact for ${a.noContactDays} days` : label(WORRIES, k)[2])))}.`);
  else out.push("Nothing worrying was seen or heard.");
  if (inRow >= 2) out.push(`This is ${name}'s ${inRow === 2 ? "second" : inRow === 3 ? "third" : `${inRow}th`} missed visit in a row.`);
  if (a.actions.length) out.push(`What I did about it: ${a.actions.map((x) => `${x.at} ${label(ACTIONS, x.key)[2]}`).join("; ")}.`);
  if (String(line).trim()) out.push(/[.!?]$/.test(line.trim()) ? line.trim() : `${line.trim()}.`);
  out.push(`${nextLabel(a)}: ${a.next.how.toLowerCase()} on ${ukDay(a.next.date)}.`);
  return out.join(" ");
}
export const nextLabel = (a) => (a?.kind === "moved" ? "New date" : "Next attempt");
// What happened, in one line, for lists: "No answer. Tried: …" or "Declined the visit: did not feel well".
export const missedLine = (a) => (a.kind ? `${SHORT[a.kind].say.replace(/^./, (c) => c.toUpperCase())}: ${reasonOf(a).toLowerCase().replace(/^i /, "I ")}` : `No answer. Tried: ${triedWords(a)}`);
// One line per step for the visit page: [time, what].
export const attemptSteps = (a) => [
  [a.arrived, a.kind ? missedLine(a) : `Arrived at ${WHERE[a.place] ?? a.place}. No answer.`],
  ...a.tries.map((t) => [t.at, `${label(TRIES, t.key)?.[1] ?? t.key}${t.mins ? ` (${t.mins} minutes)` : ""}`]),
  ...a.actions.map((x) => [x.at, label(ACTIONS, x.key)?.[1] ?? x.key]),
].sort((x, y) => x[0].localeCompare(y[0]));
export const triedWords = (a) => and((a?.tries ?? []).map((t) => label(TRIES, t.key)?.[1].toLowerCase()).filter(Boolean));
