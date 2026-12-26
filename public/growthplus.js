// More for the growth tree: streaks, milestones, goals ticked, the next step and certificates. Counted in code from what is
// already on file (signed notes, signed quarterly reviews, given awards). Nothing is guessed or made up. Pure: the browser,
// the server and the tests share it.
// Not here on purpose: a rent-paid streak. The records hold no rent payments week by week (only notes about money),
// so it would be a guess. First payslip, a course finished or moving on are not recorded as facts either:
// they show only when the worker gives them as an award (a milestone they chose) from a signed note.
import { sessions, openItems } from "./timeline.js";
import { stepEvents, treeParts } from "./outcomes.js";

const DAY = 864e5;
const mondayOf = (d) => { const t = Date.parse(`${d}T00:00:00Z`); return new Date(t - ((new Date(t).getUTCDay() + 6) % 7) * DAY).toISOString().slice(0, 10); };
const weekBefore = (m) => new Date(Date.parse(`${m}T00:00:00Z`) - 7 * DAY).toISOString().slice(0, 10);
const day = (iso) => String(iso ?? "").slice(0, 10);

// The resident's own switches. The tree shows until they turn it off (outcomes.js treeOn); streaks and certificates
// come with it unless turned off for them.
export const streaksOn = (r) => r.growth?.streaks !== false;
export const certsOn = (r) => r.growth?.certs !== false;

// Runs of true in a list, oldest first: { now: the run at the end, best: the longest ever }.
const runs = (list) => { let now = 0, best = 0; for (const ok of list) { now = ok ? now + 1 : 0; best = Math.max(best, now); } return { now, best }; };

// Visits attended in a row: support visits on file, a missed visit ends the run. Other logged entries (a charge, a call
// about a repair) neither add nor break it.
export function visitStreak(r) {
  const list = sessions(r).filter((s) => s.type === "Missed" || s.kind === "support").sort((a, b) => a.date.localeCompare(b.date) || String(a.createdAt ?? "").localeCompare(String(b.createdAt ?? "")));
  return runs(list.map((s) => s.type !== "Missed"));
}
// Weeks in a row with an agreed step done by them (alone, together, or done with no "who" on the note).
// This week still counts as going: it only ends the run once the week is over with nothing done.
export function weekStreak(r, today, events = stepEvents(r)) {
  const weeks = new Set(events.filter((e) => ["alone", "together", "done"].includes(e.how)).map((e) => mondayOf(e.date)));
  if (!weeks.size) return { now: 0, best: 0 };
  const first = [...weeks].sort()[0], list = [];
  let w = mondayOf(today);
  if (!weeks.has(w)) w = weekBefore(w); // this week is not over yet
  for (let m = w; m >= first; m = weekBefore(m)) list.unshift(weeks.has(m));
  return runs(list);
}

// Streaks in words: only ever kind. A broken run is never mentioned: they see their best so far instead.
export function streakLines(r, today) {
  const out = [], v = visitStreak(r), w = weekStreak(r, today);
  const say = (x, words) => (x.now >= 2 ? `${words(x.now)}${x.best > x.now ? ` (best so far: ${x.best})` : ""}` : x.best >= 2 ? `Best so far: ${words(x.best)}` : "");
  for (const [x, words, kind] of [[v, (n) => `${n} visits in a row`, "visits"], [w, (n) => `${n} weeks in a row with a step done`, "weeks"]]) { const t = say(x, words); if (t) out.push({ kind, text: t, now: x.now, best: x.best }); }
  return out;
}

// Goals reached in signed quarterly reviews (a reached goal needs proof, review.js), oldest first.
export const goalsReached = (r) => (r.reviews ?? []).filter((v) => v.signedAt).flatMap((v) => (v.goals ?? []).filter((g) => g.status === "reached").map((g) => ({ text: g.text, date: day(v.signedAt), q: v.q })))
  .sort((a, b) => a.date.localeCompare(b.date));

// Their goals now, and the ones reached (ticked). Words only: no risk, score or staff note.
export function goalsTicked(r) {
  const done = goalsReached(r), now = (r.goals ?? []).map((g) => String(g.text ?? g)).filter(Boolean);
  return [...done.map((g) => ({ text: g.text, done: true, date: g.date })), ...now.filter((t) => !done.some((g) => g.text === t)).map((text) => ({ text, done: false }))];
}

// Their next agreed step: an open next step from a signed note (not a staff action), soonest due first.
export function nextStep(r) {
  const open = openItems(r).filter((x) => x.noteId && !x.attempt && String(x.text ?? "").trim());
  return open.sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999"))[0] ?? null;
}

// Big real events on file, oldest first. kind: first (first step done alone), goal (support plan goal reached in a review),
// award (a milestone they chose, given from a signed note). Nothing comes from a count of sessions or from guessing.
export function milestones(r, parts = treeParts(r)) {
  const out = [];
  if (parts.leaves[0]) out.push({ kind: "first", key: "first", text: "First step done alone", date: parts.leaves[0].date, noteId: parts.leaves[0].noteId });
  for (const g of goalsReached(r)) out.push({ kind: "goal", key: `goal:${g.q}:${g.text}`, text: `Goal reached: ${g.text}`, what: g.text, date: g.date });
  for (const a of (r.growth?.awards ?? []).filter((x) => x.given)) { const f = parts.flowers.find((x) => x.noteId === a.given.noteId && x.text === a.text); if (f) out.push({ kind: "award", key: `award:${a.id}`, text: a.text, what: a.text, date: f.date, noteId: f.noteId }); }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

// What a certificate can be made for: a goal reached or a milestone award given. Each once.
export const certChoices = (r) => milestones(r).filter((m) => m.kind !== "first");

export const ORG = "Valor Housing";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const ukDay = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
// The printable certificate: first name only, what they achieved, the date, the organisation.
export const certHtml = (r, c) => `<div class="gt-cert"><p class="gt-cert-org">${esc(ORG)}</p><h1>Certificate of achievement</h1><p>This is to say that</p>
  <p class="gt-cert-name">${esc(String(r.name ?? "").split(" ")[0])}</p><p>has achieved</p><p class="gt-cert-what">${esc(c.text)}</p>
  <p>on ${esc(ukDay(c.date))}</p><p class="gt-cert-by">Signed for ${esc(ORG)} by ${esc(c.by)}</p></div>`;
