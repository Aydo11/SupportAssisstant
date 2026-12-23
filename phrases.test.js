// Words to tap in a session (public/phrases.js): they fit the step, claim nothing by themselves, and a gap never reaches a note.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { phrasesFor, resultPhrases, nextPhrases, tapPhrase, withoutGaps, chipsHtml, GAP } from "./public/phrases.js";
import { stepWords, keepTypedStep, STEP_RESULTS } from "./public/live.js";

test("the first words fit the step on screen, in the past tense", () => {
  const top = (x) => phrasesFor(x, "Robin")[0];
  assert.equal(top("Look at the file for the rent amount"), "We looked at the file for the rent amount");
  assert.equal(top("Ask Robin how rent is paid now"), "I asked Robin how rent is paid now");
  assert.equal(top("Robin chooses the day"), "Robin chose the day: ___");
  assert.equal(top("Show them the service card below."), "I showed Robin the service card");
  assert.equal(top("Open the letter and read it"), "We opened the letter and read it");
  for (const x of ["Listen before you move to the plan", "Write the day on paper or in the phone", "Proof is due by Mon 28 Dec", "Mark anything unknown as “not known yet”", ""]) assert.doesNotMatch(phrasesFor(x, "Robin").join("|"), /before you|on paper|due by|unknown|undefined/, x);
});
test("there are never ready-made quotes, and every list has a way to say it didn't go to plan", () => {
  const all = [...["Ask how it went", "Ring them", "Choose a day", "Anything"].flatMap((x) => phrasesFor(x, "Robin")), ...Object.entries(STEP_RESULTS).flatMap(([h, [k]]) => resultPhrases(k, h, "Robin")), ...nextPhrases("Robin")];
  for (const p of all) { assert.doesNotMatch(p, /["“”]/); assert.ok(p.length < 80, p); }
  assert.ok(phrasesFor("Ring them", "Robin").includes("Robin didn't want to do this part"));
});
test("a tap adds the words, a second tap takes them off, and the gap is picked out to fill", () => {
  const a = tapPhrase("We looked at it", "Robin chose ___"); assert.equal(a.text, "We looked at it. Robin chose ___."); assert.equal(a.text.slice(...a.sel), GAP);
  assert.deepEqual(tapPhrase(a.text, "Robin chose ___"), { text: "We looked at it.", on: false, sel: null });
  assert.equal(tapPhrase("old words", "Find out ___", { only: true }).text, "Find out ___");
});
test("an empty gap never goes in the note or a next step; the rest of the words do", () => {
  assert.equal(withoutGaps("We looked at it. Robin chose ___. Robin was happy."), "We looked at it. Robin was happy.");
  assert.deepEqual(stepWords([{ title: "Rent day" }], { did: { 0: { 1: "Robin chose ___.", 2: "We wrote it down" } } }), ["Rent day: We wrote it down."]);
  const L = { next: [], agree: { text: "Robin rings ___ about ___", who: "Robin" } }; assert.equal(keepTypedStep(L), false); assert.equal(L.next.length, 0); assert.equal(L.agree.text, "Robin rings ___ about ___");
});
test("nothing is chosen for the worker, and the screen stops at an empty gap", () => {
  assert.doesNotMatch(chipsHtml(phrasesFor("Ring them", "Robin"), "sn-did"), /aria-pressed="true"/);
  assert.match(chipsHtml(["A <b>"], "x"), /A &lt;b&gt;/);
  assert.match(readFileSync(new URL("./public/liveview.js", import.meta.url), "utf8"), /if \(gapIn\("#sn-did"\)\) return/);
});

test("listening and waiting read as things that happened, not as orders", () => {
  assert.equal(phrasesFor("Ask the question, then wait.", "Robin")[0], "I asked the question, then waited");
  assert.equal(phrasesFor("Listen, and let them lead.", "Robin")[0], "I listened, and let them lead");
  assert.equal(phrasesFor("Listen, and let them lead.", "Robin")[1], `Robin told me that ${GAP}`);
});
