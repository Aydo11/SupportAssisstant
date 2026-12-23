// Danger words typed on a visit: caught in plain words, shown at the safeguarding question, and they hold the note even if the AI left them out of it.
import { test } from "node:test"; import assert from "node:assert/strict";
import { worryLines } from "./public/aicore.js"; import { adviceFor, adviceHtml } from "./public/advice.js";
import { gatherProblems } from "./public/fixlist.js"; import { aiRoutes } from "./airoutes.js";
import { askAbout, toYou, readBack } from "./public/voice.js"; import { writeUpFill } from "./public/live.js"; import { refocus } from "./public/refocus.js";

test("plain words for harm, theft and a home taken over are safeguarding words; everyday money talk is not", () => {
  for (const x of ["I want to end it all", "Someone is taking my money", "they are stealing from me", "My ex took my bank card", "They won't leave my flat", "He hits me"]) { assert.equal(worryLines([x]).length, 1, x); assert.equal(adviceFor(x).serious, true, x); }
  for (const x of ["He took his card to the shop", "I lent my mate a tenner", "I took my money out", "I forgot to take my tablets", "", null]) assert.equal(worryLines([x]).length, 0, String(x));
  assert.deepEqual(worryLines(["Fine. I want to end it all. Rent is paid.", "Fine. I want to end it all. Rent is paid."]), ["I want to end it all."]);
  assert.match(adviceHtml(adviceFor("Someone is taking my money")), /Tell my manager/);
});
test("very plain disclosures are caught; ordinary sentences with the same words are not", () => {
  for (const x of ["my son takes my money", "my carer takes my money", "he took all of my money", "they took money off me", "I was robbed", "My money was stolen", "my ex beats me", "he beat me", "he slaps me", "he pushed me down the stairs", "he said he'd kill me",
    "he won't let me out", "they took over my flat", "I can't get him to leave", "I cut myself", "I took too many tablets", "he forced himself on me", "I'm frightened of him", "I am afraid of my brother", "they won't leave my flat", "I can't get them out of my flat"]) assert.equal(worryLines([x]).length, 1, x);
  for (const x of ["He is anxious and won't leave his room", "I can't get them out of the packet", "They took my card details over the phone", "Partner took my card back to the shop", "He is ending his life story book", "I am taking my time", "The course ends on Friday", "He beat me at pool",
    "I cut myself shaving", "She won't let me down", "I took over the cooking", "My dad beat me to the bus stop", "He hurt his knee", "Paid my rent from my card"]) assert.equal(worryLines([x]).length, 0, x);
});
const gate = (input, note = {}) => { const st = { flags: [] }, r = { id: "x", name: "Robin P", worker: "Jo B", risks: [], notes: [] };
  const { refreshPattern } = aiRoutes({ routes: {}, residents: [r], store: {}, state: () => st, save() {}, allNotes: () => [], allProofs: () => [], context: () => "", bad(m) { throw new Error(m); }, ask: async () => ({}), todayIso: () => "2026-12-23", fullOf: (x) => x, callRoute() {}, makeSheet() {} });
  const d = { input: { date: "2026-12-23", safeguarding: "none", answers: [], nextSteps: [], ...input }, note: { sections: [{ heading: "What we did", text: "We rang the council." }], crmSummary: "", rmsDetails: "", ...note }, suggested: [] };
  const must = () => { refreshPattern(r, d); return gatherProblems(d, st.flags, "Robin").filter((x) => x.answer === "safeguarding"); };
  return { st, d, must }; };
test("two worries with the same word are two items, each shown whole, and one answer clears only its own", () => {
  const { st, must } = gate({ answers: [{ q: "Well?", a: "I am scared of the dentist. I am scared of my ex, he waits outside." }] }), two = must();
  assert.equal(two.length, 2); assert.match(two[0].what, /scared of the dentist/); assert.match(two[1].what, /scared of my ex, he waits outside/);
  st.flags.find((f) => /dentist/.test(f.line)).status = "resolved";
  const left = must(); assert.equal(left.length, 1); assert.match(left[0].what, /my ex/);
});
test("every box that is typed in is read, and the long version for RMS; the app's own questions are not", () => {
  const bad = "She said her ex hits her";
  for (const x of [{ followUps: [{ cameOf: bad }] }, { gapAnswers: [{ q: "x", a: bad }] }, { nextSteps: [{ text: bad }] }, { stepResults: [bad] }, { tell: `Where: office.\n${bad}` }, { actions: [{ text: bad }] }, { linked: bad }, { prompts: { a: bad } }, { referrals: [{ note: bad }] }]) assert.equal(gate(x).must().length, 1, JSON.stringify(x));
  assert.equal(gate({}, { rmsDetails: `What we did together: ${bad}.` }).must().length, 1);
  assert.equal(gate({ tell: "Asked: Are you thinking of suicide or self-harm? Answer: No, I am fine", answers: [{ q: "Are you thinking of suicide or self-harm?", a: "No, I am fine" }] }).must().length, 0);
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
test("going back and changing a result: the write-up follows the visit, and keeps what the worker typed", () => {
  const steps = [{ title: "Hello" }, { title: "Set up the direct debit" }, { title: "Next" }], o = (x) => ({ steps, first: "Alex", me: "Jo", live: { out: { 1: x }, next: [{ text: "Ring the bank", who: "Jo", due: "2027-01-04" }], felt: { pick: "good" } } });
  const one = writeUpFill({}, o({ s: "done", how: "alone", what: "Alex set the direct debit up" })), two = { ...one, ...writeUpFill(one, { ...o({ s: "no", how: "blocked", why: "The bank app was down" }) }) };
  assert.match(one.outcome, /set the direct debit up/); assert.match(one.rdid, /on their own/);
  assert.match(two.outcome, /not finished.*bank app was down/i); assert.doesNotMatch(`${two.outcome} ${two.rdid} ${two.sum}`, /set the direct debit up|on their own/);
  const back = { ...two, ...writeUpFill(two, o({ s: "done", how: "together", what: "We set it up" })) }; assert.equal(back.outcome, "We set it up");
  const moved = o({ s: "done", how: "alone", what: "Done" }); moved.live.next = [{ text: "Ring the GP", who: "Alex", due: "2027-01-05" }]; moved.live.felt = { pick: "bad" };
  const three = { ...one, ...writeUpFill(one, moved) }; assert.deepEqual([three.n0, three.w0, three.d0, three.felt], ["Ring the GP", "Alex", "2027-01-05", "bad"]);
  const mine = { ...one, outcome: "My own words", n0: "My own step" }, kept = { ...mine, ...writeUpFill(mine, moved) }; assert.match(kept.outcome, /My own words/); assert.deepEqual([kept.n0, kept.w0, kept.d0], ["My own step", "Jo", "2027-01-04"]);
});
test("a new focus never puts typed words under another step, and a step that starts with a verb is not a person", () => {
  const d = { madeFor: { focus: "Rent", kind: "", qs: [], steps: ["Hello", "Agree a rent plan"] }, live: { at: 1, out: {}, caps: [], did: { 1: { 0: "We rang the council and set up £20 a week" } } } };
  const moved = refocus(d, { focus: "GP", kind: "", qs: [], steps: ["Hello", "Book a GP appointment"] }, { first: "Robin", me: "Jo" });
  assert.deepEqual(d.live.did, {}); assert.match(moved.join(" "), /Agree a rent plan: We rang the council/);
  for (const v of ["Speak", "Go", "Write", "Talk", "Try"]) assert.match(askAbout({ text: `${v} to the council`, who: "Jo Bloggs" }, "Robin"), /^Last time we agreed to /, v);
});
