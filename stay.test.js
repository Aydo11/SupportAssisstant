import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { monthsBetween, stayLength, planWeek, plans, stayLine, closePlan } from "./public/stay.js";

const weeks = (n) => Array.from({ length: n }, (_, i) => ({ week: i + 1, title: `Week ${i + 1}`, outcome: "", risk: "", proof: "" }));
const base = { id: "t", name: "Test Person", moveIn: "2026-01-10", notes: [], proofs: [], risks: [] };

test("months and weeks in", () => {
  assert.equal(monthsBetween("2025-10-06", "2026-12-10"), 14);
  assert.equal(monthsBetween("2026-01-31", "2026-02-28"), 0); // not a whole month yet
  assert.equal(monthsBetween("2026-01-10", "2026-03-10"), 2);
  assert.equal(stayLength("2026-12-08", "2026-12-10"), "2 days in");
  assert.equal(stayLength("2026-12-01", "2026-12-10"), "1 week in");
  assert.equal(stayLength("2026-10-20", "2026-12-10"), "7 weeks in");
  assert.equal(stayLength("2026-03-01", "2026-12-10"), "9 months in");
  assert.equal(planWeek("2026-10-01", "2026-10-01"), 1);
  assert.equal(planWeek("2026-10-01", "2026-10-07"), 1);
  assert.equal(planWeek("2026-10-01", "2026-10-08"), 2);
});

test("plans are numbered in order, the current one last", () => {
  const r = { ...base, plans: [{ start: "2026-01-12", end: "2026-04-05", weeks: weeks(12) }, { start: "2026-04-06", end: "2026-06-01", weeks: weeks(8) }], roadmap: { start: "2026-06-02", weeks: weeks(4) } };
  const list = plans(r);
  assert.deepEqual(list.map((p) => [p.n, p.length, !!p.current]), [[1, 12, false], [2, 8, false], [3, 4, true]]);
  assert.equal(list[2].end, "2026-06-29"); // 4 weeks from 2 June
  assert.equal(stayLine(r, "2026-06-20"), "Plan 3 of 3 · week 3 of 4 · 5 months in");
  assert.equal(stayLine(r, "2026-07-20"), "Plan 3 of 3 · all 4 weeks passed: time for a review · 6 months in");
});

test("existing residents count as plan 1; a closed plan with no new one waits for plan 2", () => {
  const old = { ...base, roadmap: { weeks: weeks(12) } }; // older plans have no start: they began at move-in
  assert.equal(stayLine(old, "2026-02-20"), "Plan 1 of 1 · week 6 of 12 · 5 weeks in");
  const closed = { ...base, plans: [closePlan(old, old.roadmap, "2026-03-01")], roadmap: null };
  assert.deepEqual([closed.plans[0].start, closed.plans[0].end, closed.plans[0].length], ["2026-01-10", "2026-03-01", 12]);
  assert.equal(closed.plans[0].outcome.missed, 7); // 7 weeks passed with no note
  assert.equal(stayLine(closed, "2026-03-02"), "Plan 2 of 2 · weekly plan not built yet · 7 weeks in");
});

test("the demo long-stay resident is about 14 months in with 3 plans", () => {
  const robin = JSON.parse(readFileSync(new URL("./data/residents.json", import.meta.url))).find((r) => r.id === "robin");
  assert.equal(stayLine(robin, "2026-12-10"), "Plan 3 of 3 · week 11 of 12 · 14 months in");
});
