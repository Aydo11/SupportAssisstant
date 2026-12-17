import test from "node:test";
import assert from "node:assert/strict";
import { visitStreak, weekStreak, streakLines, milestones, goalsTicked, nextStep, certChoices, certHtml, streaksOn, certsOn } from "./public/growthplus.js";
import { growthOp, treeParts } from "./public/outcomes.js";
import { residentViewHtml, shareTreeHtml, readBackTreeHtml, treeHtml, growthPlus } from "./public/growth.js";
import { stepResults, STEP_RESULTS } from "./public/live.js";

// Fictional resident. Today is Thursday 17 Dec 2026.
const today = "2026-12-17";
const note = (id, date, extra = {}) => ({ id, date, worker: "Jo Bloggs", contact: "In person", text: "Session.", risks: ["Money and rent"], ...extra });
const missed = (id, date) => note(id, date, { contact: "No Access", title: "Missed visit", text: "Missed visit (No Access): no answer" });
const person = (notes, extra = {}) => ({ id: "t", name: "Kim Test", worker: "Jo Bloggs", moveIn: "2026-06-01", risks: [{ name: "Money and rent", score: 7 }], proofs: [], notes, ...extra });
const alone = (title) => stepResults([{ title }], { 0: { s: STEP_RESULTS.alone[0], how: "alone" } }, "Kim")[0];

test("visits in a row: a missed visit ends the run, best so far is kept, logged entries don't count", () => {
  const r = person([note("a", "2026-10-01"), note("b", "2026-10-08"), note("c", "2026-10-15"), missed("d", "2026-10-22"), note("e", "2026-10-29"),
    note("f", "2026-11-05", { contact: "Phone", supportType: "Resident Charge" })]);
  assert.deepEqual(visitStreak(r), { now: 1, best: 3 });
  const lines = streakLines(r, today);
  assert.deepEqual(lines.map((x) => x.text), ["Best so far: 3 visits in a row"]); // never "streak broken"
  assert.ok(!lines.some((x) => /broke|lost|missed|0 /i.test(x.text)));
  const r2 = person([...r.notes, note("g", "2026-11-12"), note("h", "2026-11-19")]);
  assert.equal(streakLines(r2, today)[0].text, "3 visits in a row");
  assert.deepEqual(streakLines(person([]), today), []);
});

test("weeks in a row with a step done: this week is still going, a gap ends it", () => {
  const steps = (id, date) => note(id, date, { stepResults: [alone("Open the post")] });
  const r = person([steps("a", "2026-11-02"), steps("b", "2026-11-10"), steps("c", "2026-11-17"), steps("d", "2026-12-01"), steps("e", "2026-12-08")]);
  assert.deepEqual(weekStreak(r, today), { now: 2, best: 3 }); // weeks of 1 and 8 Dec; this week (14 Dec) not over yet
  assert.deepEqual(weekStreak(r, "2026-12-22"), { now: 0, best: 3 }); // the week of 14 Dec ended with nothing
  assert.equal(streakLines(r, today).find((x) => x.kind === "weeks").text, "2 weeks in a row with a step done (best so far: 3)");
  // a step staff did, or one not done, is not theirs
  const w = person([note("a", "2026-12-01", { stepResults: [stepResults([{ title: "Ring" }], { 0: { s: STEP_RESULTS.tried[0], how: "tried" } }, "Kim")[0]] })]);
  assert.deepEqual(weekStreak(w, today), { now: 0, best: 0 });
});

test("milestones come only from records: first step alone, goals reached in signed reviews, awards given", () => {
  const empty = person([note("a", "2026-12-01", { outcomeStatus: "Outcome achieved", text: "Lots of sessions. Saved in proofs." })]);
  assert.deepEqual(milestones(empty), []); // sessions and outcomes alone invent nothing
  assert.deepEqual(certChoices(empty), []);
  const r = person([note("a", "2026-11-03", { stepResults: [alone("Read a bill")] }), note("b", "2026-12-01")], {
    goals: [{ text: "Get into work" }],
    reviews: [{ q: 1, signedAt: "2026-09-02T10:00:00Z", goals: [{ text: "Budget each week", status: "reached", proof: "Budget sheet" }, { text: "Get into work", status: "carry" }] },
      { q: 2, goals: [{ text: "Not signed", status: "reached", proof: "x" }] }], // not signed: not on file
    growth: { on: true, awards: [{ id: "a1", text: "First payslip", given: { noteId: "b" } }, { id: "a2", text: "Finished the course" }, { id: "a3", text: "Note gone", given: { noteId: "zz" } }] } });
  assert.deepEqual(milestones(r).map((m) => [m.kind, m.text, m.date]), [["goal", "Goal reached: Budget each week", "2026-09-02"], ["first", "First step done alone", "2026-11-03"], ["award", "First payslip", "2026-12-01"]]);
  assert.deepEqual(certChoices(r).map((c) => c.what), ["Budget each week", "First payslip"]);
  assert.deepEqual(goalsTicked(r), [{ text: "Budget each week", done: true, date: "2026-09-02" }, { text: "Get into work", done: false }]);
  assert.equal(growthPlus(r, today).blossoms, 1);
  assert.match(treeHtml(treeParts(r), { extra: growthPlus(r, today) }), /gt-blossom[\s\S]*gt-mark[\s\S]*In blossom/);
});

test("certificates: only for what is on file, once, after the worker confirms; first name only", () => {
  const r = person([note("b", "2026-12-01")], { growth: { on: true, awards: [{ id: "a1", text: "First payslip", given: { noteId: "b" } }] } });
  const choices = certChoices(r), now = "2026-12-17T10:00:00Z";
  assert.throws(() => growthOp(r.growth, { op: "cert", key: "award:a9" }, r.notes, "Jo Bloggs", now, choices), /nothing on file/);
  const g = growthOp(r.growth, { op: "cert", key: "award:a1" }, r.notes, "Jo Bloggs", now, choices);
  assert.deepEqual(g.made, [{ id: "c1", key: "award:a1", text: "First payslip", date: "2026-12-01", by: "Jo Bloggs", at: now }]);
  assert.throws(() => growthOp(g, { op: "cert", key: "award:a1" }, r.notes, "Jo Bloggs", now, choices), /already made/);
  const html = certHtml(r, g.made[0]);
  assert.match(html, /Kim/); assert.doesNotMatch(html, /Test/); assert.match(html, /First payslip/); assert.match(html, /1 December 2026/); assert.match(html, /Valor Housing/);
  assert.equal(r.growth.made, undefined); // the old record is never changed
});

test("their own view shows their tree, goals and next step, and never risks, staff notes or safeguarding", () => {
  const r = person([note("a", "2026-12-01", { text: "STAFF ONLY: worried about self-harm. Safeguarding raised.", title: "Private title", safeguarding: true, stepResults: [alone("Read a bill")],
    nextSteps: [{ text: "Ring the job centre", due: "2026-12-20", who: "Kim" }], actions: [{ text: "Staff chase the housing officer", status: "pending" }] })], {
    risks: [{ name: "Self-neglect", score: 9 }], summary: "Secret summary", goals: [{ text: "Keep the tenancy", risk: "Self-neglect" }], growth: { on: true }, safeguarding: [{ text: "Concern raised" }] });
  const html = residentViewHtml(r, today);
  assert.match(html, /Kim's progress/); assert.match(html, /Keep the tenancy/); assert.match(html, /Ring the job centre/); assert.match(html, /gt-svg/); assert.match(html, /data-exit/);
  for (const hidden of ["STAFF ONLY", "self-harm", "Safeguarding", "Private title", "Self-neglect", "9/10", "Secret summary", "Concern raised", "housing officer", "Test"]) assert.ok(!html.includes(hidden), hidden);
  assert.equal(nextStep(r).text, "Ring the job centre"); // a next step agreed with them, not a staff action
});

test("opening their view is logged; switches are per person and off hides the tree everywhere", () => {
  const now = "2026-12-17T10:00:00Z", notes = [note("a", "2026-12-01", { stepResults: [alone("Read a bill")] }), note("b", "2026-12-08", { stepResults: [alone("Open post")] })];
  let g = growthOp(null, { op: "view" }, notes, "Jo Bloggs", now);
  assert.deepEqual(g.log.at(-1), { what: "Resident's own view shown to them", by: "Jo Bloggs", at: now });
  // defaults stay as they were: the tree off until they say yes; streaks and certificates come with it
  const r = person(notes, { growth: g });
  assert.equal(shareTreeHtml(r), ""); assert.equal(readBackTreeHtml(r), ""); assert.doesNotMatch(residentViewHtml(r, today), /gt-svg/);
  assert.ok(streaksOn(r) && certsOn(r));
  g = growthOp(g, { op: "on", on: true }, notes, "Jo Bloggs", now);
  assert.match(shareTreeHtml({ ...r, growth: g }), /gt-svg/);
  assert.match(shareTreeHtml({ ...r, growth: g }), /2 weeks in a row/);
  g = growthOp(g, { op: "set", key: "streaks", on: false }, notes, "Sam Patel", now);
  assert.doesNotMatch(shareTreeHtml({ ...r, growth: g }), /in a row/);
  assert.doesNotMatch(residentViewHtml({ ...r, growth: g }, today), /in a row/);
  g = growthOp(g, { op: "set", key: "certs", on: false }, notes, "Sam Patel", now);
  assert.throws(() => growthOp(g, { op: "cert", key: "x" }, notes, "Jo Bloggs", now, [{ key: "x", what: "x", date: "2026-12-01" }]), /turned off/);
  assert.throws(() => growthOp(g, { op: "set", key: "risks", on: true }, notes, "Jo Bloggs", now), /Pick/);
  g = growthOp(g, { op: "on", on: false }, notes, "Jo Bloggs", now);
  assert.equal(shareTreeHtml({ ...r, growth: g }), "");
  assert.deepEqual(g.log.map((x) => x.what), ["Resident's own view shown to them", "Tree turned on", "Streaks turned off", "Certificates turned off", "Tree turned off"]);
});
