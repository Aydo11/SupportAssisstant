import test from "node:test";
import assert from "node:assert/strict";
import { sessions, timeline, filterRows, alerts, workerStats, groupFor, lastContact, sinceContact, notSeenForAWeek, contactCounts, shortDate } from "./public/timeline.js";

test("groupFor: attention, due today, this week", () => {
  assert.equal(groupFor(r, "2026-12-10"), "attention"); // 20 days since contact
  assert.equal(groupFor(r, "2026-11-27"), "today"); // 7 days after the 20 Nov contact, and a step due today
  assert.equal(groupFor(r, "2026-11-23"), "week");
  assert.equal(groupFor({ ...r, audit: { rag: "RED" } }, "2026-11-23"), "attention");
  assert.equal(groupFor({ ...r, notes: [] }, "2026-11-03"), "attention"); // never contacted
});

const r = {
  id: "t", name: "Test Person", worker: "Jo", moveIn: "2026-11-02",
  risks: [{ name: "Money and rent", score: 7 }, { name: "Isolation", score: 3 }],
  proofs: [{ name: "receipt.jpg", date: "2026-11-20", noteId: "t-2" }],
  notes: [
    { id: "t-0", date: "2026-11-05", created: "2026-11-05", worker: "Jo", text: 'Money: budget. Alex said "ok". Next step: bank.' },
    { id: "t-1", date: "2026-11-12", worker: "Jo", contact: "Missed", text: "Missed visit: not in." },
    { id: "t-2", date: "2026-11-20", created: "2026-11-24", worker: "Jo", contact: "Phone call", outcomeStatus: "Outcome achieved", text: "Rent paid.", goal: "Money and rent",
      actions: [{ text: "Call bank", status: "done" }], nextSteps: [{ text: "Bring statement", due: "2026-11-27" }] },
  ],
};

test("sessions: type, outcome badge, risk link, late and quotes", () => {
  const [a, b, c] = sessions(r);
  assert.equal(a.type, "Face to face");
  assert.equal(a.outcome, "Talk only"); // no proof
  assert.equal(a.risk, "Money and rent"); // linked by first word
  assert.deepEqual(a.words, ['"ok"']);
  assert.equal(a.nextSteps[0].text, "bank.");
  assert.equal(b.outcome, "Missed");
  assert.equal(c.type, "Phone");
  assert.equal(c.outcome, "Outcome achieved");
  assert.equal(c.late, true);
  assert.equal(c.proofMissing, false);
  assert.equal(sessions({ ...r, proofs: [] })[2].outcome, "Talk only"); // claimed outcome without proof
  assert.equal(sessions({ ...r, proofs: [] })[2].proofMissing, true);
});

test("timeline: gaps over 7 days, missed visits do not count as contact", () => {
  const { rows } = timeline(r, "2026-12-10");
  assert.deepEqual(rows.filter((x) => x.gap).map((x) => [x.from, x.to, x.gap]), [["2026-11-20", "2026-12-10", 20], ["2026-11-05", "2026-11-20", 15]]);
  assert.equal(rows[1].id, "t-2"); // newest first after the open gap
  assert.equal(filterRows(rows, { noProof: true }).map((x) => x.id).join(), "t-0");
  assert.equal(filterRows(rows, { outcome: "Missed" }).length, 1);
});

test("alerts and worker stats", () => {
  const kinds = alerts(r, "2026-12-10").map((a) => a.kind);
  assert.ok(kinds.includes("Action overdue"));
  assert.ok(!kinds.includes("Risk not worked on")); // money 7/10 was worked on 20 Nov, within 30 days
  assert.ok(alerts(r, "2027-01-05").some((a) => a.kind === "Risk not worked on"));
  assert.ok(!kinds.includes("Proof missing")); // the only note without proof is over 30 days old
  const [w] = workerStats([r], "2026-12-10");
  assert.deepEqual([w.expected, w.done, w.withProof, w.overdue, w.noContact[0].days], [5, 2, 1, 1, 20]);
});

test("lastContact ignores missed visits and the order notes were saved in", () => {
  const later = { ...r, notes: [r.notes[2], r.notes[0], { id: "t-3", date: "2026-12-01", worker: "Jo", contact: "Missed", text: "Missed visit." }] };
  assert.equal(lastContact(later), "2026-11-20");
  assert.equal(sinceContact(later, "2026-12-10"), 20);
  assert.equal(groupFor(later, "2026-12-10"), "attention"); // a recent missed visit is not contact
  assert.equal(sinceContact({ ...r, notes: [] }, "2026-12-10"), null);
  assert.equal(notSeenForAWeek({ ...r, notes: [] }, "2026-12-10"), true); // never seen
  assert.equal(notSeenForAWeek(r, "2026-11-27"), false); // exactly 7 days: due today, not over a week
});

test("contactCounts: missed visits are not meetings, video counts as a meeting", () => {
  const v = { ...r, notes: [...r.notes, { id: "t-4", date: "2026-11-21", worker: "Jo", contact: "Video call", text: "Check-in." }] };
  assert.deepEqual(contactCounts(v, "2026-11-01", "2026-11-30"), { meet: 2, calls: 1, missed: 1 });
});

test("workerStats: expected is one per full week since move-in, per resident", () => {
  const fresh = { ...r, id: "n", name: "New Person", moveIn: "2026-12-04", notes: [] }; // 6 days in: none expected yet
  const [w] = workerStats([r, fresh], "2026-12-10");
  assert.deepEqual(w.each, [{ name: "Test Person", expected: 5, done: 2 }, { name: "New Person", expected: 0, done: 0 }]);
  assert.equal(w.expected, 5); // 2 Nov to 10 Dec = 38 days = 5 full weeks
  assert.equal(w.done, 2); // the missed visit does not count
});

test("shortDate reads like Thu 26 Nov", () => assert.equal(shortDate("2026-11-26"), "Thu 26 Nov"));
