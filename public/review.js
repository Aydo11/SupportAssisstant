// Quarterly review (SD-12 for Concept and Dawson; the provider's own review code otherwise): every 3 months from move-in.
// Shared by the server and the page. Pure: no files, no network. A saved review is never changed: only a sign-off
// and late entries are added to it.
import { quarters, addMonths } from "./plan.js";
import { sessions, goalsOf } from "./timeline.js";

const DAY = 864e5;
export const DUE_SOON = 14; // days before the due date that the review shows on to-do lists and dashboards
export const QUESTIONS = ["How do you feel the last 3 months have gone?", "What has helped you most?", "What has been hard?", "What do you want to work on next?"];
export const GOAL_STATUS = { reached: "Reached", carry: "Carry on", stop: "Stop" };

// Each quarter so far, with its review: due the day the quarter ends + 1 (move-in + 3, 6, 9... months).
export function reviewQuarters(r, today) {
  return quarters(r.moveIn, today).map((q) => {
    const due = addMonths(r.moveIn, 3 * q.q), review = (r.reviews ?? []).find((x) => x.q === q.q) ?? null;
    const status = review ? (review.managerSignedAt ? "signed off" : "waiting for sign-off") : due < today ? "overdue" : Date.parse(due) - Date.parse(today) <= DUE_SOON * DAY ? "due" : "not yet";
    return { ...q, due, review, status };
  });
}
// Reviews to do now: overdue, or due within 14 days.
export const reviewsDue = (r, today) => reviewQuarters(r, today).filter((q) => q.status === "overdue" || q.status === "due");
// Goals on file; older files keep them only in the support plan text.
export const goalList = (r) => (r.goals?.length ? r.goals : goalsOf(r).map((text) => ({ text, risk: "" })));
export const canStart = (r, q, today) => reviewsDue(r, today).some((x) => x.q === q);

// Each risk's score at the start of the quarter: the latest forms (or review) dated on or before it; else the move-in scores.
export function risksAt(r, day) {
  const a = (r.assessments ?? []).filter((x) => x.date <= day && x.riskForm !== false).at(-1);
  return a?.risks.filter((k) => k.status !== "closed") ?? r.baseline ?? r.risks; // "No longer current" risks are kept in the version only
}

// The quarter's contacts, worked out from the notes (links back to each one).
export function quarterSessions(r, q) {
  const list = sessions(r).filter((s) => s.date >= q.start && s.date <= q.end);
  return { done: list.filter((s) => s.type !== "Missed").length, faceToFace: list.filter((s) => s.type === "Face to face").length, missed: list.filter((s) => s.type === "Missed").length,
    outcomes: list.filter((s) => s.outcome === "Outcome achieved").length, list: list.map((s) => ({ id: s.id, date: s.date, title: s.title, outcome: s.outcome, outcomeText: s.outcomeText ?? "", type: s.type })) };
}

const str = (x, n = 300) => String(x ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const fail = (m) => { throw Object.assign(new Error(m), { status: 400 }); };

// The worker's review, checked. Throws a plain message for anything missing.
export function checkReview(b, r, qn, today) {
  const q = reviewQuarters(r, today).find((x) => x.q === qn);
  if (!q) fail("Pick a quarter of this stay.");
  if (q.review) fail(`The Quarter ${qn} review is already signed. To change it, add a late entry.`);
  if (!canStart(r, qn, today)) fail(`The Quarter ${qn} review can start 14 days before it is due (${q.due}).`);
  const was = risksAt(r, q.start), given = Array.isArray(b.risks) ? b.risks : [];
  const risks = r.risks.map((k) => {
    const x = given.find((g) => g.name === k.name) ?? {}, now = Number(x.now), start = was.find((w) => w.name === k.name)?.score ?? null;
    if (!Number.isInteger(now) || now < 1 || now > 10) fail(`Give ${k.name} a new score from 1 to 10.`);
    const reason = str(x.reason, 500);
    if (now !== k.score && !reason) fail(`Say why ${k.name} changed from ${k.score} to ${now}.`);
    return { name: k.name, start, before: k.score, now, reason };
  });
  const gl = Array.isArray(b.goals) ? b.goals : [];
  const goals = goalList(r).map((g) => {
    const x = gl.find((y) => y.text === g.text) ?? {}, status = x.status;
    if (!GOAL_STATUS[status]) fail(`Say if the goal "${g.text}" was reached, carries on or stops.`);
    const proof = str(x.proof), reason = str(x.reason, 500);
    if (status === "reached" && !proof) fail(`Say what shows the goal "${g.text}" was reached (the proof).`);
    if (status === "stop" && !reason) fail(`Say why the goal "${g.text}" stops.`);
    return { text: g.text, risk: g.risk ?? "", status, proof: status === "reached" ? proof : "", reason: status === "stop" ? reason : "" };
  });
  // The resident's own words: copied exactly as typed (only spaces at the ends are trimmed).
  const words = QUESTIONS.map((question, i) => ({ question, answer: String(b.words?.[i] ?? "").trim().slice(0, 1000) })).filter((w) => w.answer);
  if (!words.length && !str(b.noWords)) fail("Write at least one answer in the resident's own words, or say why they did not answer.");
  const newGoals = (Array.isArray(b.newGoals) ? b.newGoals : []).map((g) => ({ text: str(g.text), risk: str(g.risk, 100) })).filter((g) => g.text).slice(0, 10);
  const focus = str(b.focus, 500);
  if (!focus) fail("Say what the next quarter will focus on.");
  return { q: q.q, start: q.start, end: q.end, due: q.due, risks, goals, words, noWords: words.length ? "" : str(b.noWords), newGoals, focus };
}

// Saves the checked review into reviews (append-only). Returns the saved record.
export function saveReview(reviews, review, r, { by, at, code }) {
  if (reviews.some((x) => x.q === review.q)) fail(`The Quarter ${review.q} review is already signed. To change it, add a late entry.`);
  const q = reviewQuarters(r, at.slice(0, 10)).find((x) => x.q === review.q);
  const rec = { ...review, code, sessions: quarterSessions(r, q), signedBy: by, signedAt: at, managerSignedBy: "", managerSignedAt: "", lateEntries: [] };
  reviews.push(rec);
  return rec;
}
// The manager's sign-off: once, and never by the worker who wrote it.
export function signOffReview(rec, { by, at }) {
  if (!rec) fail("There is no signed review for that quarter.");
  if (rec.managerSignedAt) fail(`Already signed off by ${rec.managerSignedBy}.`);
  if (rec.signedBy === by) fail("Someone other than the worker who wrote the review signs it off.");
  Object.assign(rec, { managerSignedBy: by, managerSignedAt: at });
  return rec;
}
// A change after signing: a LATE ENTRY added underneath, never an edit.
export function lateEntry(rec, b, { by, at }) {
  if (!rec) fail("There is no signed review for that quarter.");
  const text = str(b.text, 1000), reason = str(b.reason, 300);
  if (!text || !reason) fail("A late entry needs what to add and why it is late.");
  rec.lateEntries.push({ text, reason, by, at });
  return rec;
}
// What the review changes on file: new risk scores, and the goals carried on plus the new ones.
export const afterReview = (rec, r) => ({
  risks: r.risks.map((k) => ({ ...k, score: rec.risks.find((x) => x.name === k.name)?.now ?? k.score })),
  goals: [...rec.goals.filter((g) => g.status === "carry").map(({ text, risk }) => ({ text, risk })), ...rec.newGoals],
});
