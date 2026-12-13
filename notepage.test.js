import test from "node:test";
import assert from "node:assert/strict";
import { cleanTaps, welfareAnswers, readAnswers, welfareWriteUp } from "./public/welfare.js";
import { noteFacts, noteKind, textSections, neighbours } from "./public/notepage.js";
import { mostlyRepeated } from "./public/timeline.js";

const words = (t) => t.split(/\s+/).filter(Boolean).length;

test("welfare taps: only known taps and trimmed lines are kept", () => {
  const t = cleanTaps({ mood: ["Calm", "Calm", "Angry"], look: "Scruffy", home: "Messy", words: "  I'm fine.  ", agreed: 7 });
  assert.deepEqual(t.mood, ["Calm"]);
  assert.equal(t.look, "");
  assert.equal(t.home, "Messy");
  assert.equal(t.words, "I'm fine.");
  assert.equal(t.agreed, "7");
});

test("welfare write-up: only what was tapped or typed, their words quoted exactly, the demo AI reads the same answers", () => {
  const w = { date: "2026-12-11", mode: "By Phone", mins: 10, how: "OK", news: true, newsLine: "Started the cooking class", ...cleanTaps({ mood: ["Calm", "Chatty"], eating: "Eating well", today: ["Group or activity"], words: "I'm getting there, slowly.", agreed: "Jordan will bring the gas letter on Monday" }) };
  const text = welfareWriteUp(readAnswers(welfareAnswers(w, "Jordan")), "Jordan");
  assert.match(text, /^On Friday 11 December, I rang Jordan/);
  assert.ok(text.includes('"I\'m getting there, slowly."'));
  assert.match(text, /calm and chatty/);
  assert.match(text, /eating well/);
  assert.doesNotMatch(text, /sleep|medication|room|looked/i, "nothing that was not tapped");
  assert.ok(words(text) >= 60 && words(text) <= 120, `${words(text)} words`);
  const bare = welfareWriteUp({ mode: "Text Message", how: "Doing well" }, "Jordan");
  assert.ok(words(bare) < 20, "few answers make a short write-up, never padding");
});

test("welfare checks are refused only when copied the way the audit counts it", () => {
  const earlier = [{ text: "Welfare check. On Monday 7 December, I rang Jordan for a welfare check. Jordan seemed OK and came across as calm. Jordan told me they were eating well and sleeping well. Today Jordan planned to stay in." }];
  assert.equal(mostlyRepeated("On Wednesday 9 December, I rang Jordan for a welfare check. Jordan seemed OK and came across as calm. Jordan told me they were eating well and sleeping well. Jordan said: \"New bike!\"", earlier), "");
  assert.notEqual(mostlyRepeated(earlier[0].text.replace("Welfare check. ", ""), earlier), "");
});

test("note page: the facts of a session note, from its fields or its labelled sentences", () => {
  const text = 'About the visit: 07/12/2026, 10:30, 45 minutes. Who was there: Jordan and Jo Bloggs. Goal / risk: Money (5). What we did: We checked the budget. What came out of it: Gas moved to Mondays. What changed: Jordan said: "Thursday was always cold." Proof: Talk only.';
  const s = { text, title: "Budget", start: "10:30", end: "11:15", outcomeText: "", rms: { duration: "45", details: "How Jordan presented: settled. Room or home: tidy. Safeguarding check: no concerns today. What Jordan did themselves: Jordan wrote the list. Barriers: None today. Time was spent as follows: 30 minutes on money." } };
  assert.equal(textSections(text)["What we did"], "We checked the budget.");
  const f = noteFacts(s);
  assert.equal(f.kind, "support");
  assert.equal(f.who, "Jordan and Jo Bloggs");
  assert.equal(f.duration, "45 minutes");
  assert.equal(f.did, "We checked the budget.");
  assert.equal(f.outcome, "Gas moved to Mondays.");
  assert.equal(f.self, "Jordan wrote the list");
  assert.equal(f.home, "tidy");
  assert.equal(f.presented, "settled");
  assert.equal(f.safeguarding, "none");
  assert.deepEqual(f.time, [["30 minutes on money", ""]]);
  const stored = noteFacts({ ...s, present: "Jordan, Jo and an interpreter", residentDid: "Jordan rang the council", timeOn: [{ what: "Money and rent", mins: 30 }] });
  assert.equal(stored.who, "Jordan, Jo and an interpreter");
  assert.equal(stored.self, "Jordan rang the council");
  assert.deepEqual(stored.time, [["Money and rent", "30 minutes"]]);
});

test("note page: welfare checks, missed visits, paper sheets, late entries and short entries", () => {
  const wf = noteFacts({ supportType: "Welfare Check", text: "Welfare check. I rang Jordan. Presented: OK. Safeguarding check: concern raised: visitor. Next step: next session 2026-12-14, Jo.", welfare: { how: "OK", mins: 10, safeguarding: "concern", safeguardingNote: "visitor", home: "Messy" } });
  assert.deepEqual([wf.kind, wf.writeUp, wf.presented, wf.safeguarding, wf.safeguardingNote, wf.home, wf.duration], ["welfare", "I rang Jordan.", "OK", "concern", "visitor", "Messy", "10 minutes"]);
  assert.equal(noteKind({ title: "Missed visit", text: "Missed visit (No Access): no answer." }), "missed");
  assert.equal(noteKind({ title: "Late entry (paper sheet)", lateEntry: true, paper: true }), "paper");
  assert.equal(noteKind({ title: "Late entry", lateEntry: true }), "late");
  const room = noteFacts({ title: "Room Check", text: "Room Check. Room condition: Tidy.", entry: { condition: "Tidy", repairs: "Shower drips" } });
  assert.deepEqual([room.kind, room.home, room.repairs], ["entry", "Tidy", "Shower drips"]);
});

test("note page: older and newer notes by date, then by when written", () => {
  const list = [{ id: "c", date: "2026-12-09" }, { id: "a", date: "2026-12-07", createdAt: "2026-12-07T10:00" }, { id: "b", date: "2026-12-07", createdAt: "2026-12-07T15:00" }];
  assert.deepEqual(Object.values(neighbours(list, "b")).map((x) => x?.id), ["a", "c"]);
  assert.deepEqual(Object.values(neighbours(list, "a")).map((x) => x?.id ?? null), [null, "b"]);
});
