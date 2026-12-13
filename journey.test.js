import test from "node:test";
import assert from "node:assert/strict";
import { stopActions, EDIT_LABEL } from "./public/journey.js";

const r = { id: "alex" };
const stop = (state, notes = []) => ({ state, notes });
const labels = (res, s) => stopActions(res, s).map((a) => a.label);

test("a done stop gives View and Edit, never Get ready or Start session", () => {
  const done = stop("done", [{ id: "alex-s3" }]), talk = stop("talk", [{ id: "alex-s4" }]);
  for (const res of [r, { ...r, prep: {} }]) {
    assert.deepEqual(labels(res, done), ["View session", EDIT_LABEL]);
    assert.deepEqual(labels(res, talk), ["View session", EDIT_LABEL, "Add proof"]);
  }
  assert.equal(stopActions(r, done)[0].href, "#/visit/alex/alex-s3");
  assert.equal(stopActions(r, done)[1].href, "#/visit/alex/alex-s3#amend");
});

test("current and upcoming stops get ready, overdue ones catch up, a draft is continued", () => {
  assert.equal(labels(r, stop("current"))[0], "Get ready");
  assert.equal(labels(r, stop("upcoming"))[0], "Get ready");
  assert.equal(labels({ ...r, prep: {} }, stop("current"))[0], "Get ready"); // Get ready always comes first
  assert.equal(labels(r, stop("overdue"))[0], "Catch up");
  assert.equal(labels({ ...r, draft: {} }, stop("current"))[0], "Continue draft (not signed yet)");
});

import { scoreHistory, scoreAt, monthsOf, folded, GOAL, journeyOf, areaOf, stopsFor, STYLES, roadmapStyle, setRoadmapStyle, achievements } from "./public/journey.js";

test("a trail's battery along the path uses only recorded scores", () => {
  const r = {
    moveIn: "2026-01-05", baseline: [{ name: "Money", score: 8 }],
    plans: [{ start: "2026-04-01", risks: [{ name: "Money", score: 6 }] }],
    roadmap: { start: "2026-07-01", risks: [{ name: "Money", score: 5 }] },
    risks: [{ name: "Money", score: 3 }],
  };
  const h = scoreHistory(r, "2026-12-10");
  assert.equal(scoreAt(h, "Money", "2026-01-04"), null); // before move-in: nothing is guessed
  assert.equal(scoreAt(h, "Money", "2026-02-01"), 8);
  assert.equal(scoreAt(h, "Money", "2026-04-01"), 6);
  assert.equal(scoreAt(h, "Money", "2026-11-30"), 5);
  assert.equal(scoreAt(h, "Money", "2026-12-10"), 3);
  assert.equal(scoreAt(h, "Housing", "2026-12-10"), null);
});


test("weeks group into months of 4 that fold once they are past", () => {
  const w = (from, to) => ({ from, to });
  const ms = monthsOf([w("2026-11-01", "2026-11-07"), w("2026-11-08", "2026-11-14"), w("2026-11-15", "2026-11-21"), w("2026-11-22", "2026-11-28"),
    w("2026-11-29", "2026-12-05"), w("2026-12-06", "2026-12-12"), w("2026-12-13", "2026-12-19"), w("2026-12-20", "2026-12-26"), w("2026-12-27", "2027-01-02")], "2026-12-13");
  assert.deepEqual(ms.map((m) => [m.m, m.weeks.length, m.when]), [[1, 4, "past"], [2, 4, "now"], [3, 1, "ahead"]]);
  assert.equal(folded(ms[0]), true);
  assert.equal(folded(ms[0], { showAll: true }), false);
  assert.equal(folded(ms[0], { opened: true }), false);
  assert.equal(folded(ms[1]), false);
});

test("a need is reached at 8 out of 10, and areas get their icon", () => {
  assert.equal(GOAL, 8);
  assert.equal(journeyOf(3) >= GOAL, true);
  assert.equal(journeyOf(4) >= GOAL, false);
  assert.equal(areaOf("Money").icon, "coin");
  assert.deepEqual(areaOf("Something new"), { icon: "half", accent: "teal" });
});

test("every roadmap style gets the same weeks: dates, state, area, check-ins and the swap", () => {
  const swap = { from: "GP review booked", by: "Jo Bloggs", version: 2 };
  const res = { moveIn: "2026-11-30", notes: [{ date: "2026-12-01", text: "Paid rent. Next step: set up a standing order", proof: "Receipt" }], proofs: [],
    roadmap: { weeks: [{ week: 1, title: "Rent paid on a set day", risk: "Money" }, { week: 2, title: "Joins the walking group", risk: "Isolation", checkIns: ["Money"], swap }, { week: 3, title: "GP review booked", risk: "Health" }] } };
  const [w1, w2, w3] = stopsFor(res, "2026-12-08");
  assert.deepEqual([w1.from, w1.to, w1.state, w1.next, w1.area.icon], ["2026-11-30", "2026-12-06", "done", "set up a standing order", "coin"]);
  assert.deepEqual([w2.state, w2.checkIns, w2.swap], ["current", ["Money"], swap]);
  assert.equal(w3.state, "upcoming");
});

test("the roadmap style is remembered on this device, Path by default, and keeps the rest of the look", () => {
  const box = new Map(), store = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, String(v)) };
  assert.deepEqual(STYLES, ["path", "timeline", "board"]);
  assert.equal(roadmapStyle(store), "path");
  store.setItem("look", JSON.stringify({ scheme: "ocean" }));
  setRoadmapStyle(store, "timeline");
  assert.equal(roadmapStyle(store), "timeline");
  assert.equal(JSON.parse(box.get("look")).scheme, "ocean");
  setRoadmapStyle(store, "board");
  assert.equal(roadmapStyle(store), "board");
  setRoadmapStyle(store, "path");
  assert.equal(JSON.parse(box.get("look")).roadmap, ""); // same as Settings > Appearance, where "" is Path
  setRoadmapStyle(store, "nonsense");
  assert.equal(roadmapStyle(store), "path");
  store.setItem("look", "{broken");
  assert.equal(roadmapStyle(store), "path");
});

test("what a resident has achieved lists only what went well, with no scores", () => {
  const res = { name: "Robin Placeholder", moveIn: "2026-11-30", risks: [{ name: "Isolation", score: 3 }, { name: "Money", score: 6 }], proofs: [],
    notes: [{ date: "2026-12-01", text: 'Paid rent. "one step at a time"', proof: "Receipt", outcomeText: "Rent paid on time" }],
    roadmap: { start: "2026-11-30", length: 4, weeks: [{ week: 1, title: "Rent paid on a set day (3)", risk: "Money" }, { week: 2, title: "Joins the walking group", risk: "Isolation" }, { week: 3, title: "GP review booked", risk: "Health" }, { week: 4, title: "CV written", risk: "Work" }] } };
  const x = achievements(res, "2026-12-15");
  assert.equal(x.first, "Robin");
  assert.deepEqual(x.done.map((d) => [d.title, d.date]), [["Rent paid on a set day", "2026-12-01"]]); // week 2 was missed: not listed
  assert.deepEqual(x.reached, ["Isolation"]);
  assert.deepEqual(x.outcomes, [{ date: "2026-12-01", text: "Rent paid on time" }]);
  assert.deepEqual(x.words, ['"one step at a time"']);
  assert.deepEqual(x.next, ["GP review booked", "CV written"]);
  assert.doesNotMatch(JSON.stringify(x), /score|\/10|overdue|catch/i);
});
