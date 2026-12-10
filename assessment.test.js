import test from "node:test";
import assert from "node:assert/strict";
import { checkForms } from "./assessment.js";
import { battery, quarters } from "./public/plan.js";

const r = { name: "Alex Sample", moveIn: "2026-11-02" };
const ok = {
  personName: "Alex James Sample", moveIn: "2026-11-02",
  documents: ["SD-1", "SD-9", "SD-11"].map((kind) => ({ kind, date: "2026-11-04", signed: true, concerns: [] })),
  risks: [{ name: "Money", score: 7, plan: "Budget weekly" }, { name: "Isolation", score: 3, plan: "" }],
  goals: [{ text: "Pay rent on time", risk: "Money" }],
};

test("clean forms pass", () => assert.deepEqual(checkForms(ok, r, "2026-12-10"), { problems: [], blocked: false }));

test("finds each problem and blocks the wrong person", () => {
  const bad = { ...ok, personName: "Sam Example", moveIn: "2026-11-03",
    documents: [{ kind: "SD-9", date: "", signed: false, concerns: ["Text copied from another file"] }, { kind: "SD-1", date: "2027-01-01", signed: true, concerns: [] }],
    risks: [{ name: "Money", score: 7, plan: " " }, { name: "Health", score: null, plan: "" }], goals: [] };
  const c = checkForms(bad, r, "2026-12-10");
  assert.equal(c.blocked, true);
  const text = c.problems.map((p) => p.text).join("\n");
  for (const bit of ["not Alex Sample", "move-in as 2026-11-03", "No support plan \\(SD-11\\)", "Risk assessment \\(SD-9\\) is not signed", "Risk assessment \\(SD-9\\) is not dated", "future", "copied", "Money is scored 7 but has no management plan", "Health has no score", "No goals"]) assert.match(text, new RegExp(bit));
});

test("batteries and quarters", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(battery), [5, 5, 4, 4, 3, 3, 2, 2, 1, 1]);
  assert.deepEqual(quarters("2026-11-30", "2027-03-01"), [{ q: 1, start: "2026-11-30", end: "2027-02-27" }, { q: 2, start: "2027-02-28", end: "2027-05-29" }]);
  assert.equal(quarters("2026-11-02", "2026-12-10").at(-1).end, "2027-02-01");
});
