// Session and write-up within SESSION_RULES.signWithinMins (Settings): the chip, the line on the note, the reminder, the managers' figure.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SESSION_RULES, TIMING, minsSince, hoursMins, signClock, signedLine, onTime, signedOnTime, signReminders, canWriteNote, SIGN_AMBER_MINS } from "./public/timeline.js";
import { RULES } from "./audit.js";
import { dayItems } from "./daily.js";

const start = "2026-12-14T10:00:00Z", at = (mins) => new Date(Date.parse(start) + mins * 6e4);

test("one setting, 90 minutes by default", () => {
  assert.equal(SESSION_RULES.signWithinMins, 90);
  assert.equal(SIGN_AMBER_MINS, 15);
});

test("minutes from start to sign, and how they read", () => {
  assert.equal(minsSince(start, at(80).toISOString()), 80);
  assert.equal(minsSince(start, at(-5).toISOString()), 0); // never negative
  assert.deepEqual([hoursMins(65), hoursMins(90), hoursMins(160), hoursMins(45), hoursMins(120)], ["1 h 05", "1 h 30", "2 h 40", "45 min", "2 h"]);
});

test("on time and over labels at the setting's value", () => {
  assert.equal(signedLine({ signedMins: 80, signTarget: 90 }), "Signed 1 h 20 after the start (on time)");
  assert.equal(signedLine({ signedMins: 90, signTarget: 90 }), "Signed 1 h 30 after the start (on time)");
  assert.equal(signedLine({ signedMins: 160, signTarget: 90 }), "Signed 2 h 40 after the start (over 1 h 30)");
  assert.equal(signedLine({ signedMins: 80, signTarget: 60 }), "Signed 1 h 20 after the start (over 1 h)"); // the target the session started with
  assert.equal(signedLine({ signedMins: 80 }), "Signed 1 h 20 after the start (on time)"); // no target kept: the setting
});

test("old notes with no start time show nothing rather than a guess", () => {
  assert.equal(signedLine({ date: "2026-01-01", text: "Old note" }), "");
  assert.equal(onTime({}), false);
  assert.deepEqual(signedOnTime([{ date: "2026-12-14", worker: "Jo" }], "2026-12-14"), []);
  assert.equal(signClock(undefined), null);
  const r = { id: "a", name: "Alex", moveIn: "2026-01-01", risks: [], proofs: [], notes: [{ id: "n1", date: "2026-12-14", created: "2026-12-14", worker: "Jo", text: "Old note. Saved in proofs." }] };
  assert.equal(dayItems([{ r }], "2026-12-14")[0].overTime, undefined);
});

test("the chip: time left, amber at 15 minutes left, then over in words", () => {
  assert.deepEqual(signClock(start, at(25)), { left: 65, state: "ok", text: "Session and write-up: 1 h 05 left" });
  assert.equal(signClock(start, at(74)).state, "ok");
  assert.deepEqual(signClock(start, at(75)), { left: 15, state: "amber", text: "Session and write-up: 15 min left" });
  assert.equal(signClock(start, at(89)).state, "amber");
  assert.deepEqual(signClock(start, at(90)), { left: 0, state: "over", text: "Over 1 h 30, finish and sign now" });
  assert.equal(signClock(start, at(80), 60).state, "over"); // a session that started with a 60-minute setting
});

test("one reminder when the note isn't signed by the target", () => {
  const open = [{ id: "robin", name: "Robin Placeholder", session: { startedAt: start, worker: "Jo Bloggs", signWithinMins: 90 } }];
  assert.deepEqual(signReminders(open, at(89)), []);
  assert.deepEqual(signReminders(open, at(91)), [{ id: "robin", worker: "Jo Bloggs", text: "Robin's session from 10:00 isn't written up yet" }]);
  open[0].session.signReminded = { at: at(91).toISOString(), todoId: "p1" };
  assert.deepEqual(signReminders(open, at(200)), [], "sent once only");
  const server = readFileSync(new URL("server.js", import.meta.url), "utf8");
  assert.match(server, /signReminded = \{ at: .*todoId: t\.id \}/, "the server marks it sent");
});

test("per worker: % signed in time over 4 weeks, and who is often over", () => {
  const n = (worker, date, signedMins) => ({ worker, date, signedMins, signTarget: 90 });
  const notes = [n("Jo", "2026-12-14", 60), n("Jo", "2026-12-10", 80), n("Jo", "2026-12-01", 70), n("Jo", "2026-12-02", 100),
    n("Sam", "2026-12-14", 120), n("Sam", "2026-12-13", 95), n("Sam", "2026-12-12", 85), n("Sam", "2026-11-01", 10)]; // the last is too old
  assert.deepEqual(signedOnTime(notes, "2026-12-14"), [
    { worker: "Sam", total: 3, onTime: 1, over: 2, pct: 33, often: true },
    { worker: "Jo", total: 4, onTime: 3, over: 1, pct: 75, often: false },
  ]);
});

test("the audit counts it under Honest records but it can never make a note RED on its own", () => {
  assert.deepEqual(RULES.signedLate, ["Medium", "honestRecords"]);
});

test("the 48-hour LATE ENTRY rule is unchanged", () => {
  assert.equal(TIMING.lateEntryHours, 48);
  assert.equal(canWriteNote(start, Date.parse(start) + 47 * 36e5), true);
  assert.equal(canWriteNote(start, Date.parse(start) + 49 * 36e5), false);
});
