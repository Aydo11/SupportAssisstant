import test from "node:test";
import assert from "node:assert/strict";
import { noteParts, noteHtml, missing, ready, threadHtml, whenLine } from "./public/talk.js";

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
  assert.equal(parts(live).safe.lines[0], "Concern sent to your manager");
  const html = noteHtml(Object.values(parts(live)), "robin") + threadHtml({ tasks, at: 1, live, first: "Robin", out: () => null });
  assert.doesNotMatch(html, /Bruise/);
  assert.match(html, /Concern sent/);
  live.caps[0].sent = false; // no signal: it must never look as if the manager knows
  assert.match(parts(live).safe.lines[0], /not sent.*Phone your manager/);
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

test("the time comes first in the header line", () => assert.equal(whenLine(tasks[1], tasks, 12, 78), "12 min in, 78 left · Check in, 1 of 1"));
