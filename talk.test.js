import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { noteParts, noteHtml, missing, missHtml, ready, threadHtml, whenLine } from "./public/talk.js";

const steps = [{ title: "Look back" }, { title: "Fill in the form" }, { title: "Agree" }];
const tasks = [{ id: "s0", kind: "step", i: 0, title: "Look back" }, { id: "q0", kind: "ask", title: "How did it go?" }, { id: "s1", kind: "step", i: 1, title: "Fill in the form", focus: true },
  { id: "agree", kind: "agree", title: "What next?" }, { id: "safe", kind: "safe", title: "Any worries?" }, { id: "felt", kind: "felt", title: "How it felt" }];
const parts = (live = {}, draft = {}) => Object.fromEntries(noteParts({ steps, tasks, live, draft, first: "Robin", why: "Work", chosen: "Robin chose" }).map((p) => [p.k, p]));

test("an empty visit says nothing happened: only why you met is ready", () => {
  const p = parts();
  assert.deepEqual(Object.values(p).filter((x) => x.ok).map((x) => x.k), ["why"]);
  assert.equal(ready(Object.values(p)), "1 of 6");
});

test("each part comes from what was tapped or typed, word for word", () => {
  const p = parts({ out: { 1: { s: "done", what: "Form sent" } }, caps: [{ k: "quote", text: "I done it myself", step: 2 }], next: [{ text: "Ring the college", who: "Robin", due: "" }], more: { safe: { s: "done" } } }, { q0: "It was alright" });
  assert.deepEqual(p.words.lines, ["“I done it myself”", "It was alright"]);
  assert.match(p.came.lines[0], /Form sent/);
  assert.match(p.next.lines[0], /Ring the college \(Robin, when\?\)/);
  assert.equal(p.safe.lines[0], "No worries today");
  assert.ok(Object.values(p).every((x) => x.ok));
});

test("a step that didn't happen is never shown as done", () => {
  const p = parts({ out: { 1: { s: "no", why: "Robin was tired" } } });
  assert.doesNotMatch(p.did.lines.join(" "), /done/i);
  assert.match(p.came.lines[0], /Robin was tired/);
});

test("a concern's words never show on this screen: the resident may see it", () => {
  const live = { caps: [{ k: "worry", text: "Bruise on left arm", step: 0, sent: true }], out: {} };
  assert.equal(parts(live).safe.lines[0], "Saved");
  const html = noteHtml(Object.values(parts(live)), "robin") + threadHtml({ tasks, at: 1, live, first: "Robin", out: () => null });
  assert.doesNotMatch(html, /Bruise/);
  assert.match(html, /Saved/); assert.doesNotMatch(html, /Concern/);
  live.caps[0].sent = false; // no signal: it must never look as if the manager knows
  assert.match(parts(live).safe.lines[0], /Not sent.*Phone your manager/);
});

test("still missing: only a part the visit has gone past, and Skip is kept", () => {
  const p = Object.values(parts());
  assert.equal(missing(p, "focus"), null);
  assert.equal(missing(p, "next").k, "did");
  assert.equal(missing(p, "next", { did: true }).k, "words");
});

test("what people typed cannot add code to the page", () => {
  const html = noteHtml(Object.values(parts({}, { q0: "<img src=x onerror=alert(1)>" })), "robin") + threadHtml({ tasks, at: 2, live: {}, draft: { q0: "<b>x</b>" }, first: "Robin", out: (x) => x.kind === "ask" ? { s: "done" } : null });
  assert.doesNotMatch(html, /<img|<b>x/);
});

test("where the visit is comes first in the header line, then the time", () => assert.equal(whenLine(tasks[1], tasks, 12), "Check in · 12 min in"));

test("a retelling is not their exact words: shown, but not ready", () => {
  const p = parts({}, { q0: "He said it went ok" });
  assert.equal(p.words.ok, false);
  assert.deepEqual(p.words.lines, ["He said it went ok"]);
  assert.match(noteHtml(Object.values(p), "robin"), /exact words/);
  assert.equal(parts({}, { q0: "“It went ok”" }).words.ok, true);
});

test("tried, refused or not today: said as it was tapped, never ticked, never asked for again", () => {
  const p = parts({ out: { 1: { s: "not", how: "tried", why: "line was busy" } }, more: { agree: { s: "no", why: "too tired" } } }), all = Object.values(p);
  assert.match(p.did.lines[0], /tried, not finished/);
  assert.equal(p.came.lines[0], "Tried: line was busy");
  assert.equal(p.next.lines[0], "They said no: too tired");
  assert.deepEqual([p.did.ok, p.came.ok, p.next.ok], [false, false, false]);
  assert.equal(missing(all, "felt", { words: true }), null);
});

test("a private note for the worker is never read out in the conversation", () =>
  assert.doesNotMatch(threadHtml({ tasks, at: 1, live: { caps: [{ k: "note", text: "Smelt of drink", step: 0 }] }, first: "Robin", out: () => null }), /drink/));

test("a question gone past is listed and keeps the note from saying ready; the chat never says there is a concern", () => {
  const asks = [{ kind: "ask", id: "q0", title: "How is money?" }, { kind: "ask", id: "q1", title: "How are you sleeping?" }, { kind: "safe", id: "sg", title: "Safeguarding check" }];
  const live = { at: 2, caps: [{ k: "quote", text: "Better", step: 0 }, { k: "worry", text: "Bruise", step: 1, sent: true }] };
  const w = noteParts({ tasks: asks, live, draft: { q0: "Fine" }, first: "Robin" }).find((p) => p.k === "words");
  assert.ok(w.lines.includes("Not asked yet: How are you sleeping?")); assert.equal(w.ok, false); assert.equal(w.go, 1);
  const html = threadHtml({ tasks: asks, at: 2, live, draft: { q0: "Fine" }, first: "Robin", out: () => null });
  assert.doesNotMatch(html, /concern|safeguarding|bruise/i); assert.match(html, /Saved/);
  assert.match(threadHtml({ tasks: asks, at: 1, live: { caps: [{ ...live.caps[1], sent: false }] }, first: "Robin", out: () => null, now: true }), /Not sent yet: no signal\. Phone your manager/);
});

test("the check page keeps file names, prices and times whole when it splits a note into sentences", () => {
  const src = readFileSync(new URL("./public/app.js", import.meta.url), "utf8"), re = src.match(/String\(s\.text\)\.trim\(\)\.split\(\/(.+?)\/\)\.map/)[1];
  assert.deepEqual("Robin weekly budget.png (saved to Proofs). Paid £4.50 at 10.30. Robin said \"yes.\" Done".split(new RegExp(re)), ["Robin weekly budget.png (saved to Proofs).", "Paid £4.50 at 10.30.", "Robin said \"yes.\"", "Done"]);
});

test("the missing line keeps the resident's capital letter", () => {
  assert.match(missHtml({ k: "words", title: "What Robin said", ask: "Ask." }), /Still missing: what Robin said\./);
});
