import test from "node:test";
import assert from "node:assert/strict";
import { rollup, records, canOpen, listFor, summary, workerAudit, since } from "./workeraudit.js";

// Made-up residents and notes only.
const note = (id, date, created, o = {}) => ({ id, date, created, worker: "Jo Bloggs", contact: "In person", proof: "receipt.pdf", text: `Money and rent. Session ${id}. Next step: check rent account.`, nextSteps: [{ text: "Check rent account", due: "2026-12-20" }], ...o });
const res = (id, worker, notes, audit = null) => ({ r: { id, name: `Resident ${id}`, worker, moveIn: "2026-10-01", risks: [{ name: "Money and rent", score: 6 }], proofs: [], notes }, audit });

test("worker roll-up: the average of the residents' scores and the worst RAG", () => {
  assert.deepEqual(rollup([{ total: 16, rag: "GREEN" }, { total: 12, rag: "AMBER" }, { total: 9, rag: "RED" }]), { avg: 12.3, rag: "RED" });
  assert.deepEqual(rollup([{ total: 16, rag: "GREEN" }, { total: 13, rag: "AMBER" }]), { avg: 14.5, rag: "AMBER" });
  assert.deepEqual(rollup([]), { avg: null, rag: null });
  // Saved file audits are used as they are, never rescored.
  const people = [res("a", "Jo Bloggs", [], { version: 2, total: 17, rag: "GREEN", today: "2026-12-01" }), res("b", "Jo Bloggs", [], { version: 2, total: 8, rag: "RED", today: "2026-12-02" })];
  const a = workerAudit("Jo Bloggs", people, { today: "2026-12-10" });
  assert.equal(a.avg, 12.5);
  assert.equal(a.rag, "RED");
});

test("on-the-day % and batch days", () => {
  const notes = [
    note("1", "2026-12-01", "2026-12-01"), // on the day
    note("2", "2026-12-02", "2026-12-02"), // on the day
    note("3", "2026-12-03", "2026-12-08"), // 5 days late, batch day 8 Dec
    note("4", "2026-12-04", "2026-12-08"),
    note("5", "2026-12-05", "2026-12-08"),
    note("6", "2026-12-08", "2026-12-08"), // on the day, but the 4th note written on 8 Dec
    note("7", "2026-12-09", "2026-12-09", { worker: "Tom Hart" }), // someone else's note: not counted
  ];
  const r = records("Jo Bloggs", [res("a", "Jo Bloggs", notes)], "2026-11-20", "2026-12-10");
  assert.equal(r.total, 6);
  assert.equal(r.onDay, 3);
  assert.equal(r.onDayPct, 50);
  assert.equal(r.late.length, 3);
  assert.equal(r.avgLate, 4); // (5 + 4 + 3) / 3
  assert.deepEqual(r.batches.map((b) => [b.day, b.notes.length]), [["2026-12-08", 4]]);
});

test("role access: a worker can only open their own, the RSL gets no names", () => {
  assert.equal(canOpen({ role: "worker", name: "Jo Bloggs" }, "Jo Bloggs"), true);
  assert.equal(canOpen({ role: "worker", name: "Jo Bloggs" }, "Tom Hart"), false);
  assert.equal(canOpen({ role: "manager", name: "Sue Lead" }, "Tom Hart"), true);
  assert.equal(canOpen({ role: "auditor", name: "Ann Audit" }, "Tom Hart"), true);
  assert.equal(canOpen({ role: "admin", name: "Ad Min" }, "Tom Hart"), true);
  assert.equal(canOpen({ role: "rsl", name: "RSL" }, "Tom Hart"), false);
  assert.equal(canOpen({ role: "", name: "" }, "Tom Hart"), false);

  const people = [res("a", "Jo Bloggs", [note("1", "2026-12-01", "2026-12-01")]), res("b", "Tom Hart", [note("2", "2026-12-02", "2026-12-04", { worker: "Tom Hart" })])];
  const rows = summary(people, "2026-12-10");
  const rsl = listFor({ role: "rsl", name: "RSL" }, rows);
  assert.equal(rsl.rows, undefined);
  assert.equal(rsl.counts.workers, 2);
  assert.ok(!/Jo Bloggs|Tom Hart|Resident/.test(JSON.stringify(rsl)), "no names in what the RSL gets");
  assert.deepEqual(listFor({ role: "worker", name: "Tom Hart" }, rows).rows.map((x) => x.worker), ["Tom Hart"]);
  assert.equal(listFor({ role: "manager", name: "Sue Lead" }, rows).rows.length, 2);
});

test("since the last sign-off: what was fixed and what is new", () => {
  const signed = { by: "Sue Lead", at: "2026-12-01T10:00:00Z", findings: [{ title: "Notes written late", evidence: [{ key: "late|a-1", text: "old" }, { key: "late|a-2", text: "kept" }] }] };
  const now = [{ title: "Notes written late", evidence: [{ key: "late|a-2", text: "kept" }, { key: "late|a-3", text: "new" }] }];
  const s = since(now, signed);
  assert.deepEqual(s.fixed.map((e) => e.text), ["old"]);
  assert.deepEqual(s.new.map((e) => e.text), ["new"]);
  assert.equal(since(now, null), null);
});
