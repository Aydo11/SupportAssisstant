// Today's focus one instruction at a time (public/satnav.js): the turns, where a step is up to, and help for next time.
import test from "node:test";
import assert from "node:assert/strict";
import { navTurns, navOf, navDone, navPlace, nextHelp } from "./public/satnav.js";

const x = { title: "Ask for a reference", say: "Who knows you well?", do: "Open the message.", together: ["Read it out", " ", "Press send"] };

test("the turns are what to say, each real part, then how it went; ticks keep the guide's own numbers", () => {
  const n = navTurns(x);
  assert.deepEqual(n.map((y) => [y.k, y.now]), [["say", "Ask for a reference"], ["do", "Read it out"], ["do", "Press send"], ["went", "How did it go?"]]);
  assert.equal(navTurns({ say: 'Say: "Shall we look?"' })[0].say, "“Shall we look?”");
  assert.equal(navTurns({ say: 'Say: "Hi." Then wait.' })[0].say, 'Say: "Hi." Then wait.'); // more than a quote: left alone
  assert.equal(n[2].i, 2); // the blank part is left out, and its number is not reused
  assert.deepEqual(navTurns({ title: "Talk" }).map((y) => y.k), ["say", "went"]); // a step with no parts still gets asked how it went
  assert.equal(navDone(n[2], { tog: { 0: [false, false, true] } }, 0), true);
  assert.equal(navDone(n[1], { tog: { 0: [false, false, true] } }, 0), false);
});

test("a step opens where it was left, at its result if it has one, and never past the end", () => {
  assert.equal(navOf(x, {}, 0).at, 0);
  assert.equal(navOf(x, { nav: { 0: 2 } }, 0).then.k, "went");
  assert.equal(navOf(x, { out: { 0: { s: "done" } } }, 0).last, true); // tapped in the older look
  assert.equal(navOf(x, { nav: { 0: 9 } }, 0).at, 3); // the guide was made again with fewer parts
});

test("help for next time is less after it went well, smaller after it didn't, and never pushed after a no", () => {
  assert.match(nextHelp("together", "Robin", x.title)[0][2], /^Robin leads on ‘Ask for a reference’/);
  assert.equal(nextHelp("together", "Robin", x.title)[0][3], "Robin"); // the words already say who
  assert.equal(nextHelp("tried", "Robin", x.title)[0][3], undefined);
  assert.match(nextHelp("tried", "Robin", x.title)[0][2], /^Try a smaller part/);
  for (const how of ["declined", "skipped", undefined]) assert.deepEqual(nextHelp(how, "Robin", x.title), []);
});

test("each part shows its own help from the guide: why, then a tip each, then what to expect, and gaps in plain words", () => {
  const y = navTurns({ title: "Rent", say: "Hi", why: "It keeps the home.", tips: ["Go slowly", ""], expect: "A few minutes.", together: ["Look", "Mark it as [NOT GIVEN]", "Agree"] });
  assert.deepEqual(y.map((z) => z.help ?? null), [["Why this matters", "It keeps the home."], ["Tip", "Go slowly"], ["What to expect", "A few minutes."], null, null]);
  assert.equal(y[2].now, "Mark it as ‘not known yet’");
  assert.equal(navTurns({ title: "Rent" })[0].help, null);
});

test("where they are is said in words, and one task is not counted", () => {
  const n = navOf({ title: "Ring them", say: "Shall we ring?", together: ["Find the number", "Ring"] }, { nav: { 0: 2 } }, 0);
  assert.equal(navPlace(n, 1, 2), "Task 1 of 2 · Step 3 of 4");
  assert.equal(navPlace(n, 1, 1), "Step 3 of 4");
});

test("a suggested next step never turns the note RED: only the resident's exact words go in double quote marks", async () => {
  const { rmsProblems } = await import("./public/timeline.js"), { STEP_RESULTS = {} } = await import("./public/live.js");
  for (const how of ["alone", "together", "tried", "blocked", "declined", ...Object.keys(STEP_RESULTS)]) for (const [, , text] of nextHelp(how, "Robin", "Say what happens on that day"))
    assert.deepEqual(rmsProblems(`Next step: ${text}.`, { answers: ["It was fine"], sources: text }), [], text);
});
