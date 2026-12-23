// Danger words typed on a visit: caught in plain words, shown at the safeguarding question, and they hold the note even if the AI left them out of it.
import { test } from "node:test"; import assert from "node:assert/strict";
import { worryLines } from "./public/aicore.js"; import { adviceFor, adviceHtml } from "./public/advice.js";
import { gatherProblems } from "./public/fixlist.js"; import { aiRoutes } from "./airoutes.js";
import { askAbout, toYou, readBack } from "./public/voice.js"; import { writeUpFill } from "./public/live.js";

test("plain words for harm, theft and a home taken over are safeguarding words; everyday money talk is not", () => {
  for (const x of ["I want to end it all", "Someone is taking my money", "they are stealing from me", "My ex took my bank card", "They won't leave my flat", "He hits me"]) { assert.equal(worryLines([x]).length, 1, x); assert.equal(adviceFor(x).serious, true, x); }
  for (const x of ["He took his card to the shop", "I lent my mate a tenner", "I took my money out", "I forgot to take my tablets", "", null]) assert.equal(worryLines([x]).length, 0, String(x));
  assert.deepEqual(worryLines(["Fine. I want to end it all. Rent is paid.", "Fine. I want to end it all. Rent is paid."]), ["I want to end it all."]);
  assert.match(adviceHtml(adviceFor("Someone is taking my money")), /Tell my manager/);
});
test("a typed answer with danger words is a must-fix item before signing, even when the note leaves it out", () => {
  const st = { flags: [] }, r = { id: "x", name: "Robin P", worker: "Jo B", risks: [], notes: [] };
  const { refreshPattern } = aiRoutes({ routes: {}, residents: [r], store: {}, state: () => st, save() {}, allNotes: () => [], allProofs: () => [], context: () => "", bad(m) { throw new Error(m); }, ask: async () => ({}), todayIso: () => "2026-12-23", fullOf: (x) => x, callRoute() {}, makeSheet() {} });
  const d = { input: { date: "2026-12-23", safeguarding: "none", answers: [{ q: "How are things?", a: "Someone is taking my money. I want to end it all" }], nextSteps: [] }, note: { sections: [{ heading: "What we did", text: "We rang the council." }], crmSummary: "", rmsDetails: "" }, suggested: [] };
  refreshPattern(r, d);
  const must = gatherProblems(d, st.flags, "Robin").filter((x) => x.answer === "safeguarding");
  assert.equal(must.length, 2); assert.ok(must.every((x) => x.must && /told/.test(x.ask)));
  for (const f of st.flags) f.status = "resolved"; refreshPattern(r, d); // answered once, it is not asked again
  assert.equal(gatherProblems(d, st.flags, "Robin").filter((x) => x.answer === "safeguarding").length, 0);
});
test("words read to the resident make sense: a step about them stays as written, the worker's own step is not asked as theirs, a gap is not read out", () => {
  assert.equal(toYou("Robin pays the rent on Friday", "Robin"), "Robin pays the rent on Friday"); assert.equal(toYou("Robin to ring the GP", "Robin"), "Ring the GP");
  assert.equal(askAbout({ text: "Jo to phone Robin tomorrow", who: "Jo Bloggs" }, "Robin"), "Last time Jo was going to phone you tomorrow. Did that happen?");
  assert.equal(readBack({ sections: [{ heading: "What came out of it", text: "[NOT GIVEN]" }] }, [], { first: "Robin" }).length, 0);
});
test("today's focus not done: what came of it says so from the tap and the reason, never a blank", () => {
  const steps = [{ title: "Hello" }, { title: "Choose a rent day" }, { title: "Next" }];
  assert.equal(writeUpFill({}, { steps, live: { out: { 1: { s: "no", how: "declined", why: "Not ready yet" } } }, first: "Robin", me: "Jo" }).outcome, "Today's focus was not finished: said no. Not ready yet");
  assert.equal(writeUpFill({ outcome: "Booked" }, { steps, live: { out: { 1: { s: "no", how: "declined" } } }, first: "Robin", me: "Jo" }).outcome, undefined);
});
