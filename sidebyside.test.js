// Side by Side: whose job, what we owe them, their answer about last time, and other people's views kept apart. Fictional residents only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LEVELS, kindOf, promises, answered, halfSaid, followUpsFrom, cleanFollowUps, followLine, barrierStep, mattersFrom, cleanAgreed, agreedText, cleanOthers, otherLine, addPart, cardFor, cardPromises, lateBy } from "./public/sidebyside.js";
import { openItems, readyQuestions, nextStepProblem } from "./public/timeline.js";
import { liveTasks, taskOut, liveRecap, writeUpFill, keepTypedStep, carryAsks } from "./public/live.js";
import { taskStage, byStage } from "./public/stages.js";
import { focusOptions } from "./public/focus.js";
import { carried, nextOptions } from "./public/nextprep.js";
import { stepEvents, independence } from "./public/outcomes.js";
import { readBack, askAbout } from "./public/voice.js";
import { residentSummary } from "./public/residentsummary.js";
import { partsOf, crmFrom, inOrder } from "./public/compile.js";

const dee = (notes) => ({ id: "dee", name: "Dee Marsh", worker: "Jo Bloggs", risks: [], goals: [], proofs: [], notes });
const note = (id, date, more) => ({ id, date, createdAt: `${date}T12:00:00Z`, worker: "Jo Bloggs", signedBy: "Jo Bloggs", text: "About the visit: x", ...more });
const OPEN = [{ text: "Cook one meal", who: "Dee", from: "2026-12-01" }, { text: "Ask when the kitchen is free", who: "Jo Bloggs", due: "2026-12-04", from: "2026-12-01" }, { text: "Fix the oven", who: "Sam Lee (our service)", due: "2026-12-20", from: "2026-12-01" }];

test("whose job: from the name on it, so older notes work", () => {
  const k = (who, more) => kindOf({ who, ...more }, "Dee", "Jo Bloggs");
  assert.deepEqual([k("Dee"), k("Dee and Jo Bloggs"), k("Both"), k("Jo Bloggs"), k("Me"), k("Sam Lee"), k("Dee Hall (our service)"), k("")], ["tenant", "tenant", "tenant", "worker", "worker", "service", "service", ""]);
  assert.equal(k("Jo Bloggs", { kind: "service" }), "service");
  assert.match(nextStepProblem([{ text: "Fix the oven", who: "Our service", due: "2026-12-20" }]), /name of the person/);
  assert.equal(nextStepProblem([{ text: "Fix the oven", who: "Sam Lee (our service)", due: "2026-12-20" }]), "");
});

test("what we said we would do is asked about in the visit on its own screen, and never as if it were theirs", () => {
  const ours = promises(OPEN, "Dee", "Jo Bloggs");
  assert.deepEqual(ours.map((x) => [x.i, x.kind]), [[1, "worker"], [2, "service"]]);
  assert.deepEqual(promises([{ text: "Next session", who: "Jo Bloggs" }, { text: "Next attempt: call", who: "Jo Bloggs", attempt: true }], "Dee"), []);
  const qs = readyQuestions(OPEN, [], 3, "Dee");
  assert.ok(qs.some((q) => /cook one meal/.test(q.text)) && !qs.some((q) => /kitchen is free|oven/.test(q.text)));
  const tasks = byStage(liveTasks([{ title: "Hello" }, { title: "Cook" }, { title: "End" }], qs, ours)), p = tasks.find((t) => t.kind === "promise");
  assert.equal(tasks.indexOf(p), 1); assert.equal(taskStage(p, tasks), "checkin");
  assert.equal(taskOut(p, {}, { "fu-s1": "done" }), null, "one is still not answered");
  assert.equal(taskOut(p, {}, { "fu-s1": "done", "fu-s2": "open", "fu-d2": "2026-12-22" }), null, "a new date needs a reason");
  const draft = { "fu-s1": "done", "fu-c1": "Free on Thursdays", "fu-s2": "open", "fu-d2": "2026-12-22", "fu-r2": "Waiting for a part" };
  assert.equal(taskOut(p, {}, draft).s, "done");
  assert.match(liveRecap({ tasks, live: {}, draft, first: "Dee" }), /Ask when the kitchen is free\. Done: Free on Thursdays\.[^]*Fix the oven\. Not done yet: Waiting for a part\. New date/);
  assert.ok(!liveTasks([], [], []).some((t) => t.kind === "promise"), "nothing owed: no extra screen");
  assert.ok(halfSaid({ "fu-s1": "open", "fu-d1": "2026-12-22" }, 1) && !halfSaid({}, 1) && answered({ "fu-s1": "changed" }, 1));
  assert.equal(lateBy("2026-12-04", "2026-12-10"), 6); assert.equal(lateBy("", "2026-12-10"), 0);
});

test("their answer: four buttons, their words, and a changed mind closes it without being a failure", () => {
  const q = (x) => (x === OPEN[0] ? "How did cooking go?" : ""), row = (saved, a = [{ q: "How did cooking go?", a: "I did it once" }], steps = []) => followUpsFrom(OPEN, saved, a, q, steps)[0];
  assert.deepEqual([row({ "fu-s0": "done" }), row({ "fu-s0": "partly" }), row({ "fu-s0": "no" }), row({ "fu-s0": "changed" })].map((f) => [f.status, f.answer, f.words]),
    [["done", "worked", "I did it once"], ["partly", "partly", "I did it once"], ["no", "blocked", "I did it once"], ["dropped", "changed", "I did it once"]]);
  assert.equal(row({}).status, "open"); assert.equal(row({ "fu-s0": "changed" }, []).reason, "", "nothing more is asked of them");
  assert.deepEqual(cleanFollowUps([{ text: "x", from: "y", status: "changed", words: "Not for me" }])[0], { text: "x", from: "y", status: "dropped", cameOf: "", reason: "Not for me", answer: "changed", words: "Not for me" });
  assert.match(followLine(cleanFollowUps([{ text: "Cook", status: "changed" }])[0]), /their choice, not a failure/);
  assert.deepEqual(cleanFollowUps([{ text: "Old", from: "2026-01-01", status: "done", cameOf: "Sorted", reason: "" }])[0], { text: "Old", from: "2026-01-01", status: "done", cameOf: "Sorted", reason: "" }, "an older note reads the same");
  const signed = (f) => dee([note("a", "2026-12-01", { nextSteps: [OPEN[0]] }), note("b", "2026-12-08", { followUps: cleanFollowUps([{ text: "Cook one meal", from: "2026-12-01", ...f }]) })]);
  const changed = signed({ status: "changed", words: "I would rather bake" });
  assert.deepEqual(openItems(changed), []); assert.ok(!stepEvents(changed).some((e) => e.how === "failed"));
  assert.ok(!nextOptions(changed, "2026-12-10").some((o) => /Another way/.test(o.title)));
  assert.equal(openItems(signed({ status: "partly" })).length, 1);
  const part = signed({ status: "partly", words: "I cooked once" }), c = carried(part)[0];
  assert.equal(c.didnt, ""); assert.match(c.part, /partly worked: I cooked once/); assert.ok(!nextOptions(part, "2026-12-10").some((o) => /Another way/.test(o.title)));
});

test("our own promise given a new date stays on the list with it, and why", () => {
  const f = followUpsFrom([OPEN[1]], { "fu-s0": "open", "fu-d0": "2026-12-18", "fu-r0": "The office was shut" });
  const r = dee([note("a", "2026-12-01", { nextSteps: [OPEN[1]] }), note("b", "2026-12-08", { followUps: cleanFollowUps(f) })]);
  assert.deepEqual(openItems(r).map((x) => [x.due, x.moved, x.from]), [["2026-12-18", "The office was shut", "2026-12-01"]]);
});

test("something got in the way becomes our job, in place of the same goal again", () => {
  const text = barrierStep("Cook one meal.", "the kitchen is always full");
  assert.equal(text, "Sort out what stopped ‘Cook one meal’: the kitchen is always full");
  const live = { agree: { text, who: "Our service", owner: "Sam Lee", due: "2026-12-12", barrier: "the kitchen is always full", of: "Cook one meal" } };
  assert.ok(keepTypedStep(live)); assert.equal(live.next[0].who, "Sam Lee (our service)");
  const patch = writeUpFill({}, { steps: [{ title: "Cook" }], live: { ...live, out: { 0: { s: "not", how: "blocked", why: "Kitchen full" } } }, first: "Dee", me: "Jo Bloggs" });
  assert.deepEqual([patch.n0, patch.w0, patch.barriers[text]], [text, "Sam Lee (our service)", { why: "the kitchen is always full", of: "Cook one meal" }]);
  const [f] = followUpsFrom([OPEN[0]], { "fu-s0": "no", barriers: patch.barriers }, [], () => "q", [{ text }]);
  assert.equal(f.to, text);
  const r = dee([note("a", "2026-12-01", { nextSteps: [OPEN[0]] }), note("b", "2026-12-08", { followUps: cleanFollowUps([f]), nextSteps: [{ text, who: "Sam Lee (our service)", due: "2026-12-12" }] })]);
  assert.deepEqual(openItems(r).map((x) => x.text), [text]);
  assert.equal(followUpsFrom([OPEN[0]], { "fu-s0": "no", barriers: patch.barriers }, [], () => "q", [])[0].to, undefined, "taken off in the write-up: theirs stays on the list");
});

test("what matters: only from what they said today, blank stays blank, and their words are theirs", () => {
  assert.equal(mattersFrom([{ q: "What would help today?", a: '"I want to cook more"' }]), "I want to cook more");
  for (const [q, a] of [["What would help today?", "yes"], ["How is the rent?", "It is late again"], ["What matters to you?", ""]]) assert.equal(mattersFrom([{ q, a }]), "");
  assert.equal(cleanAgreed({ matters: " ", helped: "" }), null);
  assert.equal(agreedText({ matters: "I want to cook more", helped: "I cook twice" }, "Dee"), 'Dee said: "I want to cook more". What would tell Dee it helped: "I cook twice".');
  const newer = dee([note("a", "2026-12-01", { nextSteps: [{ text: "Fix the oven", who: "Jo Bloggs", due: "2026-12-02" }, { text: "Join the gym", who: "Dee", idea: "theirs" }] }), note("b", "2026-12-08", { followUps: [], agreed: { matters: "I want to cook more", helped: "" } })]);
  assert.equal(focusOptions(newer, "2026-12-10")[0].title, "I want to cook more", "their newest priority first, before an older step of ours");
  assert.ok(!focusOptions(newer, "2026-12-10").some((o) => /oven/.test(o.title)));
});

test("someone else's view is kept apart: named, never in quote marks, never in their words, and still checked for a worry", () => {
  const [o] = cleanOthers([{ role: "family", who: "Ann", words: 'He said "I am fine".\nHe looks thin' }, { words: "no name" }, { role: "boss", words: "x" }]);
  assert.deepEqual(cleanOthers([{ words: "no name" }]), []);
  assert.equal(otherLine(o), "Ann (family) told us: He said 'I am fine'. He looks thin.");
  const n = addPart({ sections: [{ heading: "About the visit", text: "x" }, { heading: "Next steps", text: "y" }], rmsDetails: "About the visit: x\n\nNext steps: y" }, "Someone else's view", otherLine(o), "worker");
  assert.deepEqual(n.sections.map((s) => s.heading), ["About the visit", "Someone else's view", "Next steps"]);
  assert.match(n.rmsDetails, /x\n\nSomeone else's view: Ann [^]*\n\nNext steps: y$/);
  assert.ok(partsOf(n.rmsDetails, "Dee").some((p) => p.heading === "Someone else's view")); assert.ok(inOrder(n.rmsDetails, "Dee")); assert.match(crmFrom(n.rmsDetails, "Dee"), /He looks thin/);
  const lines = readBack({ sections: [] }, [], { first: "Dee", worker: "Jo", input: { others: [o], agreed: { matters: "I want to cook more" } } });
  assert.ok(lines.some((l) => l.label === "What someone else told us") && lines.some((l) => l.label === "What matters to you"));
  const r = dee([note("a", "2026-12-08", { others: [o], agreed: { matters: "I want to cook more", helped: "" }, rms: { details: n.rmsDetails } })]);
  assert.ok(!JSON.stringify(residentSummary(r, r.notes[0])).includes("thin"), "not on the tenant's own copy");
  assert.ok(carryAsks({ date: "2026-12-08", others: [{ role: "carer", who: "Al", words: "She said she wants to kill herself" }] }, { first: "Dee", worker: "Jo" }).some((x) => x.prompt === "check"));
});

test("how they want to do it is for today only: in no note, figure or fill", () => {
  assert.deepEqual(LEVELS.map(([, w]) => w), ["Show me", "Try with me", "I'll try"]);
  const live = { act: { level: "try" }, out: { 0: { s: "done", how: "together" } } }, fill = writeUpFill({}, { steps: [{ title: "Cook" }], live, first: "Dee", me: "Jo" });
  assert.ok(!/level|I'll try/.test(JSON.stringify(fill) + liveRecap({ steps: [{ title: "Cook" }], live, first: "Dee" })));
  for (const f of ["outcomes.js", "growth.js", "growthplus.js", "timeline.js", "residentsummary.js", "councilreport.js", "activity.js", "live.js"]) assert.doesNotMatch(readFileSync(new URL(`./public/${f}`, import.meta.url), "utf8"), /act\??\.level|A\.level/, f);
  assert.equal(independence(stepEvents(dee([note("a", "2026-12-08", { level: "try" })])), "2026-12-10", 8).done, 0);
});

test("a promise on a card they shared is asked about like any other, until a signed note says it is done", () => {
  const cards = [{ id: "c-1", worker: [{ by: "Jo Bloggs", at: "2026-12-02T09:00:00Z", kind: "accept", text: "Ask when the kitchen is quiet", due: "2026-12-05" }, { by: "Jo Bloggs", at: "2026-12-03T09:00:00Z", kind: "suggest", text: "Try soup", due: "" }] }, { id: "c-2", worker: [{ by: "Jo Bloggs", at: "2026-12-03T09:00:00Z", kind: "update", text: "All sorted", due: "" }] }];
  const list = cardPromises(cards, []), ours = promises([OPEN[0], ...list], "Dee", "Jo Bloggs");
  assert.deepEqual(ours.map((x) => [x.i, x.kind, x.card, x.due]), [["cc-1", "worker", "c-1", "2026-12-05"]]);
  const say = (saved) => cleanFollowUps(followUpsFrom([OPEN[0], ...list], saved)), row = (f) => [{ followUps: f }];
  assert.deepEqual(cardPromises(cards, row(say({ "fu-scc-1": "done" }))), []);
  assert.equal(cardPromises(cards, row(say({ "fu-scc-1": "open", "fu-dcc-1": "2026-12-20", "fu-rcc-1": "House meeting moved" })))[0].due, "2026-12-20");
  assert.deepEqual(cardPromises(cards, [{ nextSteps: [{ text: "x", card: "c-1" }] }]), []);
});

test("guidance: only an approved card in date is used, and a saved note is never called a report", () => {
  const cards = [{ topic: "food", state: "missing" }, { topic: "food", state: "outofdate" }, { topic: "money", state: "ok", on: false }, { topic: "appt", state: "ok", title: "A" }];
  assert.deepEqual(["food", "money", "appt"].map((x) => cardFor({ cards }, x)?.title ?? null), [null, null, "A"]); assert.equal(cardFor(null, "food"), null);
  assert.match(readFileSync(new URL("./public/sbsview.js", import.meta.url), "utf8"), /Saving a session note does not report a concern/);
});
