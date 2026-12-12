import test from "node:test";
import assert from "node:assert/strict";
import { cell, toCsv, sessionsCsv, sessionsSheet, SHEET_COLUMNS, sessionsText, summary, pick, CSV_COLUMNS } from "./public/exportlog.js";
import { sessions } from "./public/timeline.js";
import { parseCsv } from "./supportlog.js";

const r = {
  id: "t", name: "Test Person", worker: "Jo Bloggs", moveIn: "2026-10-01", risks: [{ name: "Money and rent", score: 7 }],
  proofs: [{ name: "rent, receipt.pdf", sha256: "abc123", noteId: "t-1" }],
  notes: [
    { id: "t-0", date: "2026-10-05", worker: "Jo Bloggs", contact: "Phone", goal: "Money and rent", text: `Called about rent. She said "I can't cope, honestly".`, lateEntries: [] },
    { id: "t-1", date: "2026-11-02", worker: "Sam Lee", goal: "Money and rent", start: "10:00", end: "11:00", createdAt: "2026-11-02T12:30:00Z", text: "Rent plan agreed,\nline two", outcomeText: "Paid £20",
      nextSteps: [{ text: "Check payment", due: "2026-11-09" }], lateEntries: [{ createdAt: "2026-11-04T09:00:00Z", author: "Sam Lee", text: "Ref 123 added", reason: "Missing ref" }] },
  ],
};

test("cell: commas, quotes and line breaks are quoted; formulas are made inert", () => {
  assert.equal(cell("plain"), "plain");
  assert.equal(cell("a, b"), '"a, b"');
  assert.equal(cell('she said "no"'), '"she said ""no"""');
  assert.equal(cell("one\ntwo"), '"one\ntwo"');
  assert.equal(cell("=SUM(A1)"), "'=SUM(A1)");
  assert.equal(cell(undefined), "");
  assert.ok(toCsv([["a"]]).startsWith("\uFEFF"));
});

test("sessionsCsv: RMS column order, round-trips through the support-log reader", () => {
  const csv = sessionsCsv(r);
  assert.ok(csv.startsWith("\uFEFF"));
  const rows = parseCsv(csv.slice(1));
  assert.deepEqual(rows[0], CSV_COLUMNS);
  assert.equal(rows.length, 3);
  const row = rows[2];
  assert.equal(row[0], "02/11/2026 10:00");
  assert.deepEqual(row.slice(1, 4), ["Support", "In Person", "60"]); // RMS words and whole minutes, as Copy for RMS
  assert.deepEqual(rows[1].slice(1, 3), ["Support", "By Phone"]); // an old "Phone" contact, mapped on read
  assert.equal(row[4], "09/11/2026");
  assert.equal(row[5], "rent, receipt.pdf (SHA-256 abc123)");
  assert.match(row[9], /Rent plan agreed,\nline two/);
  assert.match(row[9], /LATE ENTRY 04\/11\/2026 by Sam Lee: Ref 123 added \(Reason: Missing ref\)/);
  assert.match(rows[1][9], /"I can't cope, honestly"/);
});

test("filters are applied to every format", () => {
  const f = { from: "2026-11-01", worker: "Sam Lee" };
  assert.equal(pick(r, f).list.length, 1);
  assert.equal(parseCsv(sessionsCsv(r, f).slice(1)).length, 2);
  assert.equal(parseCsv(sessionsCsv(r, { worker: "Nobody" }).slice(1)).length, 1); // header only
  const text = sessionsText(r, f);
  assert.match(text, /02\/11\/2026/);
  assert.doesNotMatch(text, /Called about rent/);
  assert.equal(pick(r, { outcome: "Talk only" }).list[0].id, "t-0");
});

test("RSL export: initials only, no free-text quotes", () => {
  const s = sessions(r)[0];
  const out = summary(r, s, true) + sessionsCsv(r, {}, true) + sessionsText(r, {}, true);
  assert.doesNotMatch(out, /Test Person|I can't cope/);
  assert.match(out, /T\.P\./);
  assert.match(out, /\[quote removed\]/);
  assert.match(summary(r, s), /I can't cope/);
});

test("sessionsSheet: one column per part, one row per session, quotes removed for the RSL", () => {
  const rows = parseCsv(sessionsSheet(r).slice(1));
  assert.deepEqual(rows[0], SHEET_COLUMNS);
  assert.equal(rows.length, 1 + pick(r).list.length);
  rows.slice(1).forEach((row) => assert.equal(row.length, SHEET_COLUMNS.length));
  assert.ok(!sessionsSheet(r, {}, true).includes(r.name.split(" ")[0] + "'s"));
});

test("risk assessment export: highest first, a 5+ risk with no plan says so, and cells are spreadsheet-safe", async () => {
  const { riskRows, risksSheet } = await import("./public/exportlog.js");
  const r = { name: "Test Person", risks: [{ name: "Isolation", score: 3, plan: null }, { name: "Money", score: 7, plan: "2026-01-05", planText: "=Budget weekly" }, { name: "Mood", score: 5, plan: null }], notes: [], proofs: [] };
  const rows = riskRows(r, "2026-12-12");
  assert.deepEqual(rows.map((x) => x[0]), ["Money", "Mood", "Isolation"]);
  assert.equal(rows[0][5], "05/01/2027");
  assert.equal(riskRows({ ...r, risks: [{ name: "Old", score: 6, plan: "2025-01-05" }] }, "2026-12-12")[0][5], "05/01/2026 (overdue)");
  assert.match(rows[1][3], /NO PLAN/);
  assert.ok(risksSheet(r).includes("'=Budget weekly"));
});
