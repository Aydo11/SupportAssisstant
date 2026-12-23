// Changing the focus part way through a visit (public/refocus.js): nothing typed is lost, and nothing shows under the wrong question.
import { test } from "node:test";
import assert from "node:assert/strict";
import { refocus, stepsBegun } from "./public/refocus.js";
import { focusKey, focusMoved } from "./public/focus.js";

const A = { focus: "Money and rent", kind: "", qs: ["How is the budget?", "Any letters?", "Slept well?"], steps: ["Check in", "Look at the budget", "Agree"] };
const B = { focus: "Finding a cheap gym", kind: "", qs: ["Slept well?", "Which gym?"], steps: ["Check in", "Compare gyms", "Agree"] };
const draft = () => ({ madeFor: A, q0: "Behind by £40", q2: "Yes", outcome: "Rang the bank", sum: "Called the bank", words: "I feel better", wkind: "own", wtrans: "x", refs: [{ kind: "Call", agency: "GP", status: "sent" }], sg: "none", risk: ["Money and rent"], goal: ["Pay rent"], gdtick: ["1"], n0: "Try again: Look at the budget", w0: "Kit", n1: "Bring the letter", nSuggested: ["Try again: Look at the budget"], tell: "My own words\nRecap", tellDraft: "Recap",
  live: { at: 6, out: { 1: { s: "done", how: "together", what: "Made a list" } }, more: { q1: { s: "no" }, q2: { s: "done" }, sg: { s: "done" } }, caps: [{ k: "quote", text: "I feel better" }], next: [{ text: "Bring the letter" }], tog: { 1: [true] } } });

test("a new focus moves the old answers into notes and starts its own questions and steps clean", () => {
  const d = draft(), moved = refocus(d, B, { first: "Kit" }), notes = d.live.caps.filter((c) => c.k === "note").map((c) => c.text).join("\n");
  assert.equal(d.q0, "Yes", "the same question keeps its answer, at its new place");
  assert.equal(d.live.more.q0.s, "done");
  assert.equal(d.q1, undefined);
  assert.deepEqual(d.live.out, {});
  for (const x of ["Behind by £40", "Rang the bank", "Made a list", "didn't want to answer: Any letters?"]) assert.ok(notes.includes(x), x);
  assert.ok(notes.split("\n").every((l) => l.startsWith("Earlier, on Money and rent. ")));
  assert.equal(moved.length, 4);
  for (const k of ["risk", "goal", "gdtick", "outcome", "tellDraft", "n0"]) assert.equal(d[k], undefined, k);
  assert.equal(d.tell, "My own words");
  assert.deepEqual([d.wkind, d.wtrans, d.refs.length], ["own", "x", 1], "how their words were kept, and referrals, are about the visit: they stay");
  assert.deepEqual([d.sum, d.words, d.sg, d.n1, d.live.next.length, d.live.more.sg.s], ["Called the bank", "I feel better", "none", "Bring the letter", 1, "done"]);
});
test("a photo's step and what was told or seen never move to a step of the new focus; they become notes", () => {
  const d = { ...draft(), proofFiles: [{ name: "letter.jpg", file: "f1", shows: "Letter or document", step: "Look at the budget" }, { name: "b.jpg", file: "f2", step: "Check in" }], proofQueued: [{ name: "c.jpg", key: "k", step: "Look at the budget" }],
    evid: [{ kind: "told", step: "Look at the budget", what: "He paid it" }, { kind: "saw", step: "", what: "Food in the fridge" }], evstep: "Look at the budget" };
  const moved = refocus(d, B, { first: "Kit" }).join("\n");
  assert.deepEqual(d.proofFiles, [{ name: "letter.jpg", file: "f1", shows: "Letter or document" }, { name: "b.jpg", file: "f2", step: "Check in" }], "the file and what it shows stay");
  assert.deepEqual([d.proofQueued[0].step, d.evstep, d.evid.length], [undefined, undefined, 1]);
  assert.match(moved, /Proof letter\.jpg was for the step: Look at the budget/);
  assert.match(moved, /Kit told me: He paid it \(their own report, no file; step: Look at the budget\)/);
});
test("no change, or a first visit to the draft, touches nothing", () => {
  const d = draft(), was = JSON.stringify(d);
  assert.deepEqual(refocus(d, structuredClone(A)), []);
  assert.equal(JSON.stringify(d), was);
  const fresh = { q0: "typed" };
  assert.deepEqual(refocus(fresh, B), []);
  assert.equal(fresh.q0, "typed");
});
test("the same focus with a new guide keeps each result by its step", () => {
  const d = draft();
  refocus(d, { ...A, steps: ["Check in", "Open the post", "Look at the budget", "Agree"] }, { first: "Kit" });
  assert.equal(d.live.out[2].what, "Made a list");
  assert.equal(d.outcome, "Rang the bank");
});
test("the shared activity goes back to its own focus, and a new one starts empty", () => {
  const d = draft();
  d.live.act = { view: "work", flows: [], data: { money: 1 }, cards: [] };
  refocus(d, B, { first: "Kit" });
  assert.equal(d.live.act, undefined);
  refocus(d, A, { first: "Kit" });
  assert.equal(d.live.act.data.money, 1);
});
test("a note written for another focus can't be signed; an older draft with no focus kept still can", () => {
  const a = { mainFocus: "Money (6)", choice: { title: "Money" } }, b = { mainFocus: "Gym", choice: { title: "Gym" } };
  assert.equal(focusMoved({ focusKey: focusKey(a) }, a), "");
  assert.match(focusMoved({ focusKey: focusKey(a) }, b), /focus was changed/);
  assert.equal(focusMoved({}, b), "");
});
test("steps count as begun once something is typed, ticked or given a result, not just opened", () => {
  for (const L of [undefined, {}, { nav: { 0: 1 }, out: {}, did: { 0: { 1: " " } }, tog: { 0: [false] } }]) assert.equal(stepsBegun(L), false);
  for (const L of [{ did: { 0: { 1: "Rang them" } } }, { tog: { 0: [false, true] } }, { out: { 1: { s: "done" } } }]) assert.equal(stepsBegun(L), true);
});
