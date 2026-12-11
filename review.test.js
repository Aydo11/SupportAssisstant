import test from "node:test";
import assert from "node:assert/strict";
import { reviewQuarters, reviewsDue, checkReview, saveReview, signOffReview, lateEntry, afterReview, risksAt, QUESTIONS } from "./public/review.js";

// Fictional tenant, moved in 30 Aug 2026.
const tenant = () => ({
  id: "t", name: "Tia Test", moveIn: "2026-08-30", proofs: [], reviews: [],
  risks: [{ name: "Money and rent", score: 7, plan: "2026-08-30" }, { name: "Isolation", score: 4 }],
  goals: [{ text: "Pay rent on time", risk: "Money and rent" }, { text: "Join a group", risk: "Isolation" }],
  baseline: [{ name: "Money and rent", score: 8 }, { name: "Isolation", score: 4 }],
  assessments: [{ date: "2026-09-20", riskForm: true, risks: [{ name: "Money and rent", score: 7 }, { name: "Isolation", score: 4 }] }],
  notes: [{ id: "t-0", date: "2026-10-02", worker: "Jo", contact: "In person", text: "Money: rent paid.", risks: ["Money and rent"], proof: "rent receipt" },
    { id: "t-1", date: "2026-11-20", worker: "Jo", contact: "Missed visit", text: "No answer." }],
});
const answers = () => ({
  risks: [{ name: "Money and rent", now: 5, reason: "Rent paid three months running." }, { name: "Isolation", now: 4 }],
  goals: [{ text: "Pay rent on time", status: "reached", proof: "Rent statement, Nov" }, { text: "Join a group", status: "carry" }],
  words: ["Better than I thought.  ", "", "", "Get a job."], newGoals: [{ text: "Apply for a cooking course", risk: "Isolation" }], focus: "Work and training",
});

test("quarter dates: every 3 months from move-in (Q1 = months 1-3), due 14 days before, overdue after", () => {
  const r = tenant();
  assert.deepEqual(reviewQuarters(r, "2026-11-10").map((q) => [q.q, q.start, q.end, q.due, q.status]), [[1, "2026-08-30", "2026-11-29", "2026-11-30", "not yet"]]);
  assert.equal(reviewQuarters(r, "2026-11-16").at(-1).status, "due"); // 14 days before
  assert.deepEqual(reviewsDue(r, "2026-12-10").map((q) => [q.q, q.status]), [[1, "overdue"]]);
  assert.equal(reviewQuarters({ ...r, moveIn: "2026-11-30" }, "2027-01-01")[0].due, "2027-02-28"); // a short month clamps
});

test("risk scores at the start of the quarter come from the forms on file then", () => {
  const r = tenant();
  assert.equal(risksAt(r, "2026-08-30")[0].score, 8); // move-in
  assert.equal(risksAt(r, "2026-11-30")[0].score, 7); // the September forms
});

test("checkReview: scores, reasons, proof and the resident's exact words", () => {
  const r = tenant(), today = "2026-12-10";
  const v = checkReview(answers(), r, 1, today);
  assert.deepEqual(v.risks.map((k) => [k.name, k.start, k.before, k.now]), [["Money and rent", 8, 7, 5], ["Isolation", 4, 4, 4]]);
  assert.deepEqual(v.words, [{ question: QUESTIONS[0], answer: "Better than I thought." }, { question: QUESTIONS[3], answer: "Get a job." }]);
  const no = (change, re) => { const b = answers(); change(b); assert.throws(() => checkReview(b, r, 1, today), re); };
  no((b) => (b.risks[0].reason = ""), /Say why Money and rent changed/);
  no((b) => (b.risks[1].now = 11), /1 to 10/);
  no((b) => (b.goals[0].proof = ""), /proof/);
  no((b) => (b.goals[1] = { text: "Join a group", status: "stop" }), /why the goal/);
  no((b) => (b.words = []), /own words/);
  no((b) => (b.focus = " "), /focus/);
  assert.throws(() => checkReview(answers(), r, 5, today), /Pick a quarter/);
  assert.throws(() => checkReview(answers(), r, 2, today), /14 days before it is due \(2027-02-28\)/);
  assert.throws(() => checkReview(answers(), r, 1, "2026-11-10"), /14 days before/);
});

test("saving: once per quarter, never overwritten; sign-off by someone else; changes are late entries", () => {
  const r = tenant(), at = "2026-12-10T10:00:00Z";
  const rec = saveReview(r.reviews, checkReview(answers(), r, 1, "2026-12-10"), r, { by: "Jo", at, code: "Review (SD-12)" });
  assert.deepEqual([rec.code, rec.signedBy, rec.sessions.done, rec.sessions.missed, rec.sessions.outcomes], ["Review (SD-12)", "Jo", 1, 1, 1]);
  assert.equal(rec.sessions.list[0].id, "t-0");
  assert.throws(() => checkReview(answers(), r, 1, "2026-12-10"), /already signed.*late entry/);
  assert.throws(() => saveReview(r.reviews, { q: 1 }, r, { by: "Jo", at }), /already signed/);
  assert.equal(reviewsDue(r, "2026-12-10").length, 0);
  assert.equal(reviewQuarters(r, "2026-12-10")[0].status, "waiting for sign-off");
  assert.throws(() => signOffReview(rec, { by: "Jo", at }), /Someone other/);
  signOffReview(rec, { by: "Sam", at });
  assert.throws(() => signOffReview(rec, { by: "Ann", at }), /Already signed off by Sam/);
  assert.throws(() => lateEntry(rec, { text: "x" }, { by: "Jo", at }), /why it is late/);
  lateEntry(rec, { text: "Rent was paid by the DWP, not the resident.", reason: "Found out later" }, { by: "Jo", at });
  assert.equal(rec.lateEntries.length, 1);
  assert.equal(rec.risks[0].now, 5, "the signed scores are unchanged");
  // What goes on file: new scores (plans kept), goals carried on plus new ones.
  const after = afterReview(rec, r);
  assert.deepEqual(after.risks.map((k) => [k.name, k.score, k.plan]), [["Money and rent", 5, "2026-08-30"], ["Isolation", 4, undefined]]);
  assert.deepEqual(after.goals.map((g) => g.text), ["Join a group", "Apply for a cooking course"]);
});
