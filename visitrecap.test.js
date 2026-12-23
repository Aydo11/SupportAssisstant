// The recap drafted at Finish from the session screen (liveRecap in live.js): only the worker's taps, typing and (when the
// organisation turned the live transcript on) the lines heard. Fictional data only.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { liveRecap, writeUpFill, RECAP_MAX } from "./public/live.js";
import { recapChecks, kindHint } from "./public/tell.js";

const steps = [{ title: "Check in" }, { title: "Sort the letters" }, { title: "Agree the next step" }];
const tasks = [{ id: "s0", kind: "step", i: 0, title: "Check in" }, { id: "q0", kind: "ask", k: 0, title: "How is the job search going?" },
  { id: "q1", kind: "ask", k: 1, title: "Any money worries?" }, { id: "s1", kind: "step", i: 1, title: "Sort the letters", focus: true }, { id: "sg", kind: "safe", title: "Safeguarding check" }];
const visit = () => ({ start: "2026-12-16T10:00:00Z", end: "2026-12-16T10:45:00Z",
  out: { 0: { s: "done", how: "together" }, 1: { s: "done", how: "alone", what: "found the council tax letter" } }, more: { sg: { s: "done" }, q1: { s: "not" } },
  caps: [{ k: "quote", text: "I feel better about it" }, { k: "note", text: "Room tidy today." }, { k: "photo", text: "letter.jpg" }],
  seemed: ["Calm"], next: [{ text: "Ring the council", who: "Jordan", due: "2026-12-18" }],
  voice: { liveOn: true, lines: [{ who: "tenant", text: "I rang them yesterday" }, { who: "", text: "the office was shut" }] } });
const draft = { q0: "Applied for two jobs", loc: "Office" };

test("live transcript OFF: the recap is the ticks, notes and answers only, and no transcript line gets in", () => {
  const r = liveRecap({ steps, tasks, live: visit(), draft, first: "Jordan", me: "Alex", transcript: false });
  assert.match(r, /^Where: Office\./);
  assert.match(r, /How long: 45 minutes, .* face to face\./);
  assert.equal(kindHint(`${r}\nKit rang the advice line.`), ""); // a visit, not a phone call
  assert.match(r, /What we did: Check in: done together with Jordan; Sort the letters: Jordan did it alone \(found the council tax letter\)\./);
  assert.match(r, /Asked: How is the job search going\? Answer: Applied for two jobs/);
  assert.match(r, /Not asked today: Any money worries\?/);
  assert.match(r, /Jordan said: “I feel better about it”/);
  assert.match(r, /Note: Room tidy today\./);
  assert.match(r, /Photo proof: letter\.jpg\./);
  assert.match(r, /Safeguarding: no worries today\./);
  assert.match(r, /Next step: Ring the council \(Jordan will do it by Fri 18 Dec 2026\)\./);
  assert.doesNotMatch(r, /rang them yesterday|office was shut|transcript/i);
  // The write-up's checklist is ticked from it, so the worker's next tap is Write my note.
  assert.deepEqual(recapChecks(r).filter((c) => !c.ok).map((c) => c.key), []);
});

test("live transcript ON and started: its lines follow, each with who said it, as said", () => {
  const r = liveRecap({ steps, tasks, live: visit(), draft, first: "Jordan", me: "Alex", transcript: true });
  assert.match(r, /From the live transcript \(check who said what\):\nJordan: “I rang them yesterday”\nSpeaker not set: “the office was shut”$/);
  // Switched on for the organisation but never started (no consent): nothing from it.
  const off = visit(); off.voice.liveOn = false;
  assert.doesNotMatch(liveRecap({ steps, tasks, live: off, draft, first: "Jordan", transcript: true }), /transcript/);
});

test("nothing is made up: a bare tap adds no scripted words, a worry is named but its words stay in the Safeguarding box, an empty visit drafts nothing", () => {
  assert.equal(liveRecap({ steps, tasks, live: {}, draft: {}, first: "Jordan" }), "");
  const r = liveRecap({ steps, tasks, live: { out: { 1: { s: "done" } }, caps: [{ k: "worry", text: "Bruise on arm, said they fell." }], more: { sg: { s: "done" } } }, first: "Jordan" });
  assert.equal(r, "What we did: Sort the letters: done.\nSafeguarding: a concern was raised today. The details are in the Safeguarding box.");
  assert.doesNotMatch(r, /no worries/); // a concern always wins over an earlier No worries tap
  assert.match(liveRecap({ live: { next: [{ text: "Book the GP", who: "Jordan" }] }, first: "Jordan" }), /Next step: Book the GP \(Jordan will do it, no date agreed yet\)\./);
});

test("a long transcript is cut to what Write my note reads, and says so", () => {
  const live = visit(); live.voice.lines = Array.from({ length: 400 }, (_, i) => ({ who: "worker", text: `line ${i} of a long conversation about the letters` }));
  const r = liveRecap({ steps, tasks, live, draft, first: "Jordan", me: "Alex", transcript: true });
  assert.ok(r.length <= RECAP_MAX);
  assert.match(r, /More of the transcript is on the session screen\.\)$/);
  assert.match(r, /^Where: Office\./); // the worker's taps always come first
});

test("the session screen drafts at Finish, gated by the organisation's live transcript switch, and never over the worker's own edit", () => {
  const src = readFileSync(new URL("./public/liveview.js", import.meta.url), "utf8");
  assert.match(src, /liveRecap\(\{ steps, tasks, live: L, draft: saved, first, me, transcript: !!ctx\.liveTranscript \}\)/);
  assert.match(src, /if \(old && !tell\.endsWith\(old\)\) return;/);
  assert.match(src, /"Finish visit"/);
  assert.match(readFileSync(new URL("./public/tellui.js", import.meta.url), "utf8"), /Drafted from the live session: check it\./);
});

test("writing the note leaves the transcript lines out: they reach the AI only through Write my note", () => {
  const src = readFileSync(new URL("./server.js", import.meta.url), "utf8");
  assert.match(src, /const ownTell = \(t\) => String\(t \?\? ""\)\.split\(TRANSCRIPT_HEAD\)\[0\]\.trim\(\);/);
  assert.match(src, /TOLD BY THE WORKER \(Tell me about the visit, their own account\): \$\{line\(ownTell\(b\.tell\)\)/);
});

test("the recap keeps what they did themselves, their room and a refused next step; the write-up fills no step they refused", () => {
  const live = { out: { 1: { s: "not", how: "tried" } }, more: { agree: { s: "no", why: "Too upset today" } }, caps: [{ k: "worry", text: "Bruise on arm" }] };
  const r = liveRecap({ steps, tasks, live, draft: { rdid: "Rang the service", home: "Clean and tidy" }, first: "Jordan" });
  assert.match(r, /What Jordan did themselves: Rang the service\./);
  assert.match(r, /Their room: clean and tidy\./);
  assert.match(r, /Jordan didn't want to agree a next step \(Too upset today\)\./);
  const p = writeUpFill({}, { steps, live, first: "Jordan", me: "Alex" });
  assert.equal(p.n0, undefined); // no step is made up for them
  assert.equal(p.sgnote, "Bruise on arm"); // the concern's words still reach the write-up
  assert.ok(p.liveSuggest.barriers.some((b) => /Too upset today/.test(b)));
});

test("the recap never says no worries when what was said reads like one, and quotes once", () => {
  const r = liveRecap({ steps: [{ title: "Mental health" }], tasks: [{ id: "sg", kind: "safe" }], first: "Alex", live: { did: { 0: { 0: "Alex said: \"Some days I don't see the point in being here.\"" } }, more: { sg: { s: "done" } }, well: "\"My sister rang on Sunday.\"" } });
  assert.doesNotMatch(r, /no worries/);
  assert.match(r, /Safeguarding: something said today may be a worry\. Say who you told, and when\./);
  assert.match(r, /“My sister rang on Sunday\.”/);
});
