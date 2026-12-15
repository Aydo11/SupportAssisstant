// Person-centred session: 3 questions before the focus, one line on the focus step, step sizes, the "Me" nudge, Things they now do alone.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readyQuestions, moreQuestions, ASK_MAX, doneAlone } from "./public/timeline.js";
import { liveSteps, liveTasks, outcomeOk, focusStep, focusLine, writeUpFill, workerLed } from "./public/live.js";
import { SIZES, sizeOf } from "./public/voice.js";
import { stepSentence } from "./public/compile.js";
const src = (f) => readFileSync(new URL(f, import.meta.url), "utf8");

// Sam's test: 3 of last time's steps (one in internal wording) and 3 prepared questions came out as 5 in a row.
const open = [{ text: "Look at college courses", who: "Jo Bloggs" }, { text: "Check with Sam how this went: plan agreed", who: "Jo Bloggs" }, { text: "Sam to bring any letters", who: "Sam" }];
const prepared = [{ text: "Last time we agreed to look at college courses. Did you find any?" }, { text: 'Last time you said "I just stay in my room". How has that been?' }, { text: "The walking group was on Saturdays. Would you like to try it?" }];

test("before the focus: 3 questions at most, last time's step first, near-identical ones once, the rest optional", () => {
  assert.equal(ASK_MAX, 3);
  const qs = readyQuestions(open, prepared, undefined, "Sam").map((q) => q.text);
  assert.deepEqual(qs, ["Last time we agreed to look at college courses. How did that go?", "Last time you were going to bring any letters. How did that go?", 'Last time you said "I just stay in my room". How has that been?']);
  const more = moreQuestions(open, prepared, "Sam").map((q) => q.text);
  assert.deepEqual(more, ["The walking group was on Saturdays. Would you like to try it?", "How have things been for you since last time?"]);
  assert.ok(!more.some((q) => /college/.test(q)), "the second college question is the same as the first: asked once");
  // The session screen gets the same 3 as tasks, and nothing from More.
  const asks = liveTasks(liveSteps({ mainFocus: "Money" }), readyQuestions(open, prepared, undefined, "Sam")).filter((t) => t.kind === "ask");
  assert.deepEqual(asks.map((t) => t.title), qs);
  // No clear step to ask about: the general question is the follow-up, first.
  assert.equal(readyQuestions([open[1]], prepared.slice(2), undefined, "Sam")[0].text, "How have things been for you since last time?");
  // Every page builds the list the same way: no 5 anywhere.
  for (const f of ["./public/app.js", "./public/aicore.js"]) assert.doesNotMatch(src(f), /readyQuestions\([^)]*,\s*5,/);
  assert.match(src("./public/liveview.js"), /fold\("More questions \(optional\)"/);
});

test("Done on today's focus needs one line of what happened, which goes into the write-up in the worker's words", () => {
  const steps = liveSteps({ mainFocus: "Money" }), tasks = liveTasks(steps, []), focus = tasks.find((t) => t.focus), other = tasks.find((t) => t.kind === "step" && !t.focus);
  assert.equal(outcomeOk(focus, "done", ""), false);
  assert.equal(outcomeOk(focus, "done", "Rang the drop-in"), true);
  assert.equal(outcomeOk(other, "done"), true, "other steps stay one tap");
  assert.equal(outcomeOk(focus, "not", ""), false, "Not today still needs a reason");
  const out = { [focusStep(steps)]: { s: "done", what: "Rang the drop-in, booked Thursday 11am" } };
  assert.equal(focusLine(steps, out), "Rang the drop-in, booked Thursday 11am");
  const patch = writeUpFill({}, { steps, live: { out, caps: [] }, first: "Sam", me: "Jo" });
  assert.equal(patch.outcome, "Rang the drop-in, booked Thursday 11am");
  assert.equal(writeUpFill({ outcome: "Form sent." }, { steps, live: { out, caps: [] }, first: "Sam", me: "Jo" }).outcome, "Form sent.\nRang the drop-in, booked Thursday 11am", "added to what was typed, never replacing it");
  assert.equal(writeUpFill({ outcome: "Rang the drop-in, booked Thursday 11am" }, { steps, live: { out, caps: [] }, first: "Sam", me: "Jo" }).outcome, undefined, "not twice");
  assert.match(src("./public/liveview.js"), /k === "done" \? FOCUS_ASK/);
});

test("each next step can be a Small step or a Stretch step, kept with the step and shown in plain words", () => {
  assert.deepEqual(SIZES, { small: "Small step", stretch: "Stretch step" });
  assert.equal(sizeOf("stretch"), "stretch");
  assert.equal(sizeOf("huge"), "");
  const steps = liveSteps({ mainFocus: "Money" });
  const patch = writeUpFill({}, { steps, live: { out: {}, caps: [], next: [{ text: "Sam to ring the GP", who: "Sam", due: "", idea: "theirs", size: "stretch" }, { text: "Jo to send the form", who: "Jo" }] }, first: "Sam", me: "Jo" });
  assert.equal(patch.z0, "stretch");
  assert.equal(patch.z1, "");
  assert.match(src("./server.js"), /idea: ideaOf\(x\.idea\), \.\.\.\(sizeOf\(x\.size\) && \{ size: sizeOf\(x\.size\) \}\)/, "stored with the signed step");
  assert.match(src("./server.js"), /\$\{sizeOf\(x\.size\) \? `; \$\{SIZES\[x\.size\]\.toLowerCase\(\)\}` : ""\}\]/, "the note writer is told the size");
  assert.equal(stepSentence({ text: "Ring the GP", who: "Sam", when: "Friday 18 December", idea: "Sam's idea; stretch step" }), "Ring the GP: Sam by Friday 18 December (Sam's idea; stretch step).");
  assert.match(src("./public/app.js"), /\$\{SIZES\[x\.size\] \? ` · \$\{SIZES\[x\.size\]\}` : ""\}/, "the note page shows it");
});

test("a gentle nudge when the last 3 sessions' next steps were all the worker's or the worker's idea", () => {
  const note = (date, steps) => ({ date, worker: "Jo Bloggs", nextSteps: steps });
  const mine = [note("2026-11-01", [{ text: "Ring the council", who: "Jo Bloggs" }]), note("2026-11-08", [{ text: "Find a course", who: "Sam", idea: "mine" }]), note("2026-11-15", [{ text: "Book the GP", who: "Me" }])];
  assert.equal(workerLed(mine), true);
  assert.equal(workerLed(mine.slice(1)), false, "fewer than 3 sessions: no nudge");
  assert.equal(workerLed([...mine.slice(0, 2), note("2026-11-15", [{ text: "Ring the bank", who: "Sam", idea: "theirs" }])]), false);
  assert.equal(workerLed([...mine.slice(0, 2), note("2026-11-15", [{ text: "Book the GP", who: "Me" }, { text: "Bring the letter", who: "Sam" }])]), false, "every step must be the worker's");
  assert.equal(workerLed([note("2026-10-01", [{ text: "x", who: "Sam" }]), ...mine]), true, "only the last 3 count");
  assert.match(src("./public/liveview.js"), /workerLed\(r\.notes\) \? `<div class="lv-nudge" role="note">.*Could \$\{esc\(first\)\} take this one\? It builds their confidence\./);
  assert.match(src("./public/liveview.js"), /Who does what today\?<\/b> What will \$\{esc\(first\)\} do, and what will you do\?/);
});

test("Things they now do alone: word for word from signed notes, theirs alone, each with a date and its note", () => {
  const r = {
    name: "Sam Example",
    notes: [
      { id: "n1", date: "2026-11-01", nextSteps: [{ text: "Sam to ring the GP", who: "Sam" }, { text: "Ring the council together", who: "Sam and Jo Bloggs" }, { text: "Jo to send the form", who: "Jo Bloggs" }] },
      { id: "n2", date: "2026-11-08", residentDid: "Made the call and gave their reference number.", followUps: [{ text: "Sam to ring the GP", from: "2026-11-01", status: "done" }, { text: "Ring the council together", from: "2026-11-01", status: "done" }, { text: "Jo to send the form", from: "2026-11-01", status: "done" }] },
      { id: "n3", date: "2026-11-15", followUps: [{ text: "Sam to ring the GP", from: "2026-11-01", status: "partly" }] },
    ],
    draft: { input: { residentDid: "Not signed yet" } },
  };
  assert.deepEqual(doneAlone(r), [
    { text: "Made the call and gave their reference number.", date: "2026-11-08", noteId: "n2", kind: "did" },
    { text: "Sam to ring the GP", date: "2026-11-08", noteId: "n2", kind: "step" },
  ]);
  assert.deepEqual(doneAlone({ name: "Kit Demo", notes: [] }), []);
  assert.match(src("./public/app.js"), /Things \$\{esc\(f\)\} now does alone<\/h2>.*Nothing yet\./);
  assert.match(src("./public/app.js"), /href="#\/visit\/\$\{esc\(r\.id\)\}\/\$\{esc\(x\.noteId\)\}"/);
});
