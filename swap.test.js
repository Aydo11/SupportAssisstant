import test from "node:test";
import assert from "node:assert/strict";
import { swapWeeks, swapProblems, timesSwapped, needsReview } from "./public/swap.js";

const wk = (week, risk) => ({ week, title: risk, outcome: `${risk} outcome`, risk: `${risk} (7)`, proof: "p" });
const plan = [wk(1, "Money"), wk(2, "Health"), wk(3, "Mental health"), wk(4, "Money"), wk(5, "Health")];
const risks = [{ name: "Money and rent", score: 7 }, { name: "Health", score: 6 }, { name: "Mental health", score: 3 }];

test("picking a focus already planned later swaps the two weeks", () => {
  const { weeks, movedTo } = swapWeeks(plan, 3, { title: "Health", risk: "Health" });
  assert.equal(movedTo, 5);
  assert.deepEqual(weeks.map((w) => w.title), ["Money", "Health", "Health", "Money", "Mental health"]);
  assert.equal(weeks.length, plan.length);
});

test("the resident's own choice goes in, the skipped focus moves to the next week, nothing is lost", () => {
  const { weeks, movedTo } = swapWeeks(plan, 2, { title: "Join the Tuesday football", risk: "" });
  assert.equal(movedTo, 3);
  assert.deepEqual(weeks.map((w) => `${w.week} ${w.title}`), ["1 Money", "2 Join the Tuesday football", "3 Health", "4 Mental health", "5 Money", "6 Health"]);
  assert.match(weeks[1].outcome, /Tuesday football/);
});

test("a 5+ risk can't be left more than 2 weeks, unless kept as a check-in", () => {
  const { weeks } = swapWeeks(plan, 4, { title: "Their own choice" }); // Money: week 1, then week 5 -> 3 weeks without
  const p = swapProblems(risks, plan, weeks, 4);
  // Health moves from week 5 to 6 too. Mental health in week 3 is a different risk.
  assert.deepEqual(p.map(x => x.risk), ["Money and rent", "Health"]);
  assert.equal(p[0].risk, "Money and rent");
  assert.match(p[0].text, /^Money and rent is scored 7\. With this change it would go 3 weeks without/);
  assert.deepEqual(swapProblems(risks, plan, weeks, 4, ["Money (7)", "Health"]), []); // the skipped focus kept as a check-in
  assert.equal(swapProblems(risks, plan, weeks, 4, ["Health"]).length, 1); // a check-in on something else doesn't count
});

test("a swap that pushes a different 5+ risk back is flagged, and a check-in on that risk fixes it", () => {
  const { weeks } = swapWeeks(plan, 3, { title: "Football" }); // Money moves from week 4 to 5
  assert.deepEqual(swapProblems(risks, plan, weeks, 3).map((x) => x.risk), ["Money and rent", "Health"]);
  assert.deepEqual(swapProblems(risks, plan, weeks, 3, ["Money and rent", "Health"]), []);
});

test("a swap that doesn't make a gap worse, or touches a low risk, is fine", () => {
  assert.deepEqual(swapProblems(risks, plan, swapWeeks(plan, 3, { title: "Health", risk: "Health" }).weeks, 3), []); // Mental health is 3
  assert.deepEqual(swapProblems(risks, plan, swapWeeks(plan, 1, { title: "Health", risk: "Health" }).weeks, 1), []); // Money moves to week 2, Health still due
});

test("swapping the same focus 3 times suggests a review", () => {
  const swaps = [{ fromRisk: "Money and rent (7)" }, { fromRisk: "Health (6)" }, { fromRisk: "Money and rent (7)" }];
  assert.equal(timesSwapped(swaps, "Money and rent"), 2);
  assert.equal(needsReview(swaps, "Money and rent"), false);
  assert.equal(needsReview([...swaps, { fromRisk: "Money and rent (8)" }], "Money and rent (7)"), true);
});

import { proposeSwap, assistantSwapOk } from "./public/swap.js";

test("assistant proposal: a risk named in the words, else their own choice, with check-ins added to keep the rules", () => {
  const p = proposeSwap(risks, plan, 3, "cooking");
  assert.equal(p.title, "Cooking");
  assert.equal(p.movedTo, 4);
  assert.deepEqual(p.checkIns, ["Money and rent", "Health"]); // Money would be pushed from week 4 to 5
  assert.deepEqual(p.problems, []);
  assert.equal(proposeSwap(risks, plan, 3, "health this week").risk, "Health");
  assert.match(proposeSwap(risks, plan, 1, "more money stuff").problems[0].text, /already week 1's focus/);
  assert.match(proposeSwap(risks, plan, 9, "cooking").problems[0].text, /no week 9/);
});

test("an assistant Apply may only change one week's focus: no scores, no signing, no other fields", () => {
  const ok = { id: "robin", week: 6, title: "Cooking", risk: "", reason: "Their choice", checkIns: [], via: "assistant" };
  assert.equal(assistantSwapOk(ok), true);
  assert.equal(assistantSwapOk({ ...ok, score: 3 }), false);
  assert.equal(assistantSwapOk({ ...ok, sign: true }), false);
  assert.equal(assistantSwapOk({ ...ok, via: "hand" }), false);
  assert.equal(assistantSwapOk({ ...ok, week: "6" }), false);
  assert.equal(assistantSwapOk({ ...ok, title: " " }), false);
  assert.equal(assistantSwapOk({ ...ok, checkIns: ["a", "b", "c"] }), false);
  assert.equal(assistantSwapOk(null), false);
});
