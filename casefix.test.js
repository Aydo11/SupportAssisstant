// The 7 problems from the full test run on a demo resident (Casey), one test each.
import test from "node:test";
import assert from "node:assert/strict";
import { gatherProblems, foldProblems } from "./public/fixlist.js";
import { liveSuggest, pickIdeas, writeUpFill, liveStarter, placeText } from "./public/live.js";
import { starterText, placeholders } from "./public/guide.js";
import { signProblem, draftBlanks } from "./public/timeline.js";
import { patternFlags } from "./public/aicore.js";

const steps = [{ title: "Check in", done: "Checked in" }, { title: "Choose a GP", done: "Casey chose [yes or no]" }, { title: "Ring the GP" }, { title: "Agree the next step" }];
const flag = (id, rule, text, reason = "Reads as talk only: say what was done or decided.") => ({ id, noteId: "draft", status: "open", type: "tip", rule, text, reason });

test("1. What needs fixing: every must-do, then 3 others, the rest folded; the same kind is one row; nothing dropped", () => {
  const input = { safeguarding: "none", summary: "x", proof: "Screenshot", outcome: "Registered with the GP on 13 Dec", barriers: "None", nextSteps: [] };
  const d = { input, note: { sections: [], rmsDetails: "word ".repeat(320) }, suggested: [{ text: "Ring the GP", due: "2026-12-16", who: "", status: "suggested", basis: "x" }],
    audit: { total: 14, rag: "AMBER", fixBeforeApproval: ["Link it to the support plan goal."] } };
  const flags = [...Array.from({ length: 10 }, (_, i) => flag(`t${i}`, "talk-only", `discussed ${i}`)), ...Array.from({ length: 19 }, (_, i) => flag(`w${i}`, `wording-${i}`, `word ${i}`, `Rule ${i}`))];
  const all = gatherProblems(d, flags, "Casey");
  assert.equal(all.length, 31); // the checks are unchanged: 1 must, 30 others
  const f = foldProblems(all);
  assert.deepEqual(f.must.map((x) => x.key), ["sug0"]);
  assert.equal(f.top.length, 3);
  const talk = [...f.top, ...f.rest].find((x) => x.members);
  assert.equal(talk.members.length, 10); // 10 talk-only words are one row
  assert.match(talk.what, /^10 places: "discussed 0", "discussed 1", "discussed 2", …$/);
  assert.equal(f.top.length + f.rest.length, 30 - 9);
  assert.equal([...f.must, ...f.top, ...f.rest].flatMap((x) => x.members ?? [x]).length, 31); // every item is still there, folded
  assert.equal(all.filter((x) => x.act === "ai").length, 30); // Fix all I can with AI still works on all of them
});

test("2. Next-step ideas: today's typing first, at most 3, at most 1 Try again, no Ask again from Get ready; fold with 2 steps", () => {
  const out = { 1: { s: "not" }, 2: { s: "not" } }, asks = [{ title: "How have things been?", s: "not" }, { title: "Any letters?", s: "no" }];
  const live = liveSuggest(steps, out, { first: "Casey", me: "Jo", asks }).next;
  assert.ok(!live.some((x) => /^Ask again: /.test(x.text)));
  const typed = [{ text: "Casey to bring the GP letter" }, { text: "Jo to ring the surgery" }];
  const p = pickIdeas(typed, live, [], 0);
  assert.deepEqual(p.list.map((x) => x.text), ["Casey to bring the GP letter", "Jo to ring the surgery", "Try again: Ring the GP"]);
  assert.equal(p.fold, false);
  const many = pickIdeas([...typed, { text: "a" }, { text: "b" }], live, ["Jo to ring the surgery"], 2);
  assert.ok(many.list.length <= 3 && many.fold);
  assert.ok(!many.list.some((x) => x.text === "Jo to ring the surgery")); // never one already written
  assert.equal(pickIdeas([], [...live, { text: "Ask again: Any letters?" }], [], 0).list.length, 1); // one Try again, old "Ask again" dropped
});

test("3. What we did is only what was done; not-done steps are one separate line for the note", () => {
  const live = { out: { 0: { s: "done" }, 1: { s: "not", why: "No time" }, 2: { s: "no" }, 3: { s: "not" } }, caps: [] };
  const fill = writeUpFill({}, { steps, live, first: "Casey", me: "Jo" });
  assert.equal(fill.sum, undefined); // a bare tap on Done is not proof it happened: What we did stays the worker's to write
  assert.equal(fill.notDone, "Not done today: Choose a GP (No time), Agree the next step; Casey said no to: Ring the GP");
  assert.ok(fill.n0); // still a next step, so it carries to next time's Get ready
});

test("4. Template blanks never get into the write-up, and any left over must be fixed before signing", () => {
  assert.deepEqual(placeholders("Casey chose [yes or no] on [date] with [name]. [NOT GIVEN] [Mock] [R] [SE]"), ["[yes or no]", "[date]", "[name]"]);
  assert.equal(starterText(steps, [1]), "- Choose a GP"); // the done line had a blank: the title instead
  assert.equal(liveStarter([{ title: "Ask [name]" }], { 0: { s: "done" } }), ""); // nothing safe to say: left out
  const d = { input: { summary: `We rang the surgery. Casey chose [yes or no]. ${"We went through the form together step by step. ".repeat(8)}`, nextSteps: [{ text: "Ring the GP", due: "2026-12-16", who: "Casey" }] }, note: { sections: [{ heading: "What we did", text: "[NOT GIVEN]" }], rmsDetails: "word ".repeat(320) }, suggested: [] };
  assert.equal(signProblem(d), "Fill in or remove: [yes or no]");
  assert.deepEqual(draftBlanks({ ...d, input: { ...d.input, summary: "Done", typed: { sum: "[yes or no]" } } }), []); // only what is there now
  const row = gatherProblems(d, [], "Casey").find((x) => x.key === "blank:[yes or no]");
  assert.equal(row.what, "Fill in or remove: [yes or no]");
  assert.ok(row.must);
  assert.deepEqual([row.act, row.step], ["add", "did"]); // in What we did: changed there
  assert.equal(gatherProblems({ ...d, input: { ...d.input, summary: "x" }, note: { ...d.note, crmSummary: "Casey chose [yes or no]." } }, [], "Casey").find((x) => x.key === "blank:[yes or no]").act, "ai"); // only in the note: Fix with AI
  assert.ok(!gatherProblems(d, [], "Casey").some((x) => x.key === "sign")); // listed once
});

test("5. The worker and staff are never read as another resident; real other residents still are", () => {
  const rules = (t, ctx) => patternFlags(t, { today: "2026-12-13", hasProof: true, ...ctx }).filter((f) => f.rule === "other-resident").map((f) => f.match);
  const ctx = { others: ["Alex Sample", "Sam Example"], staff: ["Alex Reid", "Jo Bloggs", "Casey"] };
  assert.deepEqual(rules("Alex rang the GP with Casey. Alex Reid saved the letter.", ctx), []);
  assert.deepEqual(rules("Alex Sample knocked on the door.", ctx), ["Alex Sample"]); // full name always counts
  assert.deepEqual(rules("Sam came round.", ctx), ["Sam"]); // no staff called Sam here: still flagged
  assert.deepEqual(rules("Sam came round.", { ...ctx, staff: [...ctx.staff, "Sam Patel"] }), []);
  assert.deepEqual(rules("Alexander called.", ctx), []); // whole words only
});

test("6. Where is one place, with a second only when the visit moved", () => {
  assert.equal(placeText("Resident's room", "", "Casey"), "Casey's room");
  assert.equal(placeText("Resident's room", "the GP surgery", "Casey"), "Casey's room, then the GP surgery");
  assert.equal(placeText("Office", " ", "Casey"), "Office");
});

test("7. Start to Finish over 2 hours is not the visit length: the time-on minutes are, and the worker confirms", () => {
  const live = { out: {}, caps: [], start: "2026-12-13T11:05:00Z", end: "2026-12-13T15:39:00Z" };
  const fill = writeUpFill({ tm0: "45", tm1: "15" }, { steps, live, first: "Casey" });
  assert.equal(fill.longVisit, 274);
  assert.equal(fill.len, "60"); // the time-on total; the end time is start + this
  assert.equal(writeUpFill({}, { steps, live, first: "Casey" }).len, ""); // nothing to go on: the worker sets it
  assert.equal(writeUpFill({ len: "50", lenOk: true }, { steps, live, first: "Casey" }).len, undefined); // already confirmed: kept
  const short = writeUpFill({}, { steps, live: { ...live, end: "2026-12-13T11:50:00Z" }, first: "Casey" });
  assert.deepEqual([short.len, short.longVisit], ["45", undefined]);
});

test("the same worry about not wanting to live is one thing to answer, and another danger stays its own", () => {
  const f = (id, line) => ({ id, noteId: "draft", status: "open", type: "safeguarding", rule: "safeguarding-word", reason: "May be a safeguarding concern.", text: line, line });
  const d = { input: { date: "2026-12-23", safeguarding: "none" }, note: { sections: [] }, audit: { rag: "AMBER", total: 12 } };
  const w = gatherProblems(d, [f("a", "Alex said they don't see the point in being here."), f("b", "Asked Alex straight about ending their life."), f("c", "He hits me when he is drunk.")], "Alex").filter((x) => x.worry);
  assert.equal(w.length, 2);
  assert.deepEqual(w[0].members.map((m) => m.flagId), ["a", "b"]);
  assert.match(w[0].what, /being here.*Also in the note: "Asked Alex straight about ending their life\."/s);
  assert.match(w[1].what, /hits me/);
});
