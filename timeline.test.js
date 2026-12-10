import test from "node:test";
import assert from "node:assert/strict";
import { sessions, timeline, filterRows, alerts, workerStats, groupFor } from "./public/timeline.js";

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
