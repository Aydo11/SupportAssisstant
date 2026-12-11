import test from "node:test";
import assert from "node:assert/strict";
import { weekFigures, weekReport, mondayOf, lastWeek } from "./weekly.js";

// Fictional: week Mon 30 Nov to Sun 6 Dec 2026, looked at on Thu 10 Dec.
const today = "2026-12-10", from = "2026-11-30";
const amy = {
  id: "a", name: "Amy Test", worker: "Jo", moveIn: "2026-09-01", contactDays: 7, proofs: [],
  risks: [{ name: "Money and rent", score: 7 }, { name: "Isolation", score: 5 }, { name: "Health", score: 2 }],
  notes: [
    { id: "a-0", date: "2026-11-24", worker: "Jo", contact: "In person", text: "Money: rent plan.", risks: ["Money and rent"], proof: "rent letter", rag: "GREEN", score: 17 },
    { id: "a-1", date: "2026-12-01", created: "2026-12-01", worker: "Jo", contact: "In person", text: "Money: budget done.", risks: ["Money and rent"], proof: "receipt", rag: "GREEN", score: 18, outcomeText: "Budget written",
      nextSteps: [{ text: "Bring bank letter", due: "2026-12-04" }] },
    { id: "a-2", date: "2026-12-03", created: "2026-12-05", worker: "Jo", contact: "By phone", text: "Isolation: talked about groups.", risks: ["Isolation"], rag: "AMBER", score: 12, followUps: [] },
  ],
  flags: [{ type: "safeguarding", at: "2026-12-02T10:00:00Z", reason: "Concern raised by Jo: unpaid debt threats" }, { type: "safeguarding", at: "2026-11-20T10:00:00Z", reason: "Old" }],
  requests: [{ open: true, requestDate: "2026-12-01", from: "Council", due: "2026-12-15" }],
};
const ben = {
  id: "b", name: "Ben Test", worker: "Jo", moveIn: "2026-10-01", contactDays: 7, proofs: [], risks: [{ name: "Drugs", score: 8 }],
  notes: [{ id: "b-0", date: "2026-11-20", worker: "Jo", contact: "In person", text: "Drugs: met.", risks: ["Drugs"] }, { id: "b-1", date: "2026-12-02", worker: "Jo", contact: "Missed visit", text: "No answer at the door." }],
};
const fig = (w, k) => w.figures.find((f) => f.key === k);

test("week dates: last week runs Monday to Sunday", () => {
  assert.equal(lastWeek(today), from);
  assert.equal(mondayOf("2026-12-06"), from);
  assert.equal(mondayOf(from), from);
});

test("weekly figures from fixture records, each with the tenants behind it", () => {
  const w = weekFigures([amy, ben], from, today);
  assert.equal(w.to, "2026-12-06");
  assert.deepEqual([fig(w, "done").value, fig(w, "done").of], [2, 2]);
  assert.deepEqual(fig(w, "done").tenants.map((t) => t.text), ["2 of 1 expected", "0 of 1 expected"]);
  assert.equal(fig(w, "f2f").value, 1);
  assert.equal(fig(w, "other").value, 1);
  assert.equal(fig(w, "onDay").value, 2); // Amy's 1 Dec note, and the missed visit
  assert.equal(fig(w, "late").value, 1);
  assert.match(fig(w, "late").tenants[0].text, /written 2 days later/);
  assert.deepEqual([fig(w, "proof").value, fig(w, "proof").sub], [50, "1 of 2 support sessions"]);
  assert.equal(fig(w, "outcomes").value, 1);
  assert.deepEqual(fig(w, "riskWorked").tenants.map((t) => t.text), ["Money and rent (7/10)", "Isolation (5/10)"]);
  assert.deepEqual(fig(w, "riskNot").tenants.map((t) => `${t.name}: ${t.text}`), ["Ben Test: Drugs (8/10)"]); // Health (2) is under 5
  assert.equal(fig(w, "missed").value, 1);
  assert.deepEqual(fig(w, "noContact").tenants.map((t) => t.name), ["Ben Test"]); // last contact 20 Nov
  assert.deepEqual(fig(w, "overdue").tenants.map((t) => t.text), ["Bring bank letter (due 2026-12-04)"]);
  assert.deepEqual([fig(w, "green").value, fig(w, "amber").value, fig(w, "red").value], [1, 1, 0]);
  assert.equal(fig(w, "safeguarding").value, 1); // the November one is another week
  assert.equal(fig(w, "requests").value, 1);
  assert.equal(fig(w, "done").tenants[0].href, "#/residents/a");
  assert.equal(fig(w, "f2f").tenants[0].href, "#/visit/a/a-1");
});

test("compare with last week; the RSL and agent get figures with no tenants", () => {
  const w = weekReport([amy, ben], from, today);
  assert.equal(fig(w, "done").before, 1); // 24 Nov (20 Nov is the week before)
  assert.equal(fig(w, "missed").before, 0);
  const rsl = weekReport([amy, ben], from, today, true);
  assert.ok(rsl.figures.every((f) => f.tenants === undefined));
  assert.equal(JSON.stringify(rsl).includes("Amy"), false);
});

test("a past week ignores later notes; tenants who moved in after the week are left out", () => {
  const w = weekFigures([{ ...ben, moveIn: "2026-12-08" }, amy], "2026-11-23", today);
  assert.deepEqual(fig(w, "done").tenants.map((t) => t.name), ["Amy Test"]);
  assert.equal(fig(w, "noContact").value, 0); // Amy was seen on 24 Nov
});
