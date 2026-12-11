import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { decodeCsv } from "./public/logview.js";
import { parseCsv, parseDate, readLog, analyseLog } from "./supportlog.js";

test("CSV parser: quoted commas, line breaks, doubled quotes, CRLF and BOM", () => {
  const csv = '﻿a,b,c\r\n1,"two, with comma","three\r\nlines"\r\n"say ""hi""",,x\n\n';
  assert.deepEqual(parseCsv(csv), [["a", "b", "c"], ["1", "two, with comma", "three\r\nlines"], ['say "hi"', "", "x"]]);
  assert.deepEqual(parseCsv("a,b\n1,2"), [["a", "b"], ["1", "2"]]); // no final newline
  assert.throws(() => parseCsv('a\n"open'), /never closed/);
});

test("dates: UK day-first, with or without time, and ISO", () => {
  assert.deepEqual(parseDate("05/11/2026 15:10"), { date: "2026-11-05", at: "2026-11-05T15:10" });
  assert.equal(parseDate("5/11/26").date, "2026-11-05");
  assert.equal(parseDate("2026-11-05").date, "2026-11-05");
  assert.equal(parseDate(""), null);
  assert.equal(parseDate("31/02/2026"), null); // not a real day: skipped, not rolled into March
  assert.equal(parseDate("2026-02-30"), null);
});

test("readLog: needs the RMS columns and skips rows with no date", () => {
  assert.throws(() => readLog("Date,Notes\n1,2"), /Missing columns/);
  const head = "Support Date,Support Type,Mode,Duration,Follow-Up Date,Attachments,Created By,Created On,Full Details\n";
  const { rows, skipped } = readLog(head + "01/12/2026,Welfare Call,Telephone,5,,,Jo,01/12/2026,Fine\nnot a date,x,x,x,,,Jo,,x\n");
  assert.equal(rows.length, 1);
  assert.deepEqual(skipped, [3]);
});

const r = {
  name: "Alex Sample", worker: "Jo Bloggs",
  risks: [{ name: "Money and rent", score: 7 }, { name: "Mental health", score: 6 }, { name: "Isolation", score: 4 }, { name: "Physical health", score: 3 }],
  documents: { plan: "SD-11 Support plan: 1) Maintain tenancy. 2) Keep well. 3) Get back into work." },
};

test("analyseLog on the made-up fixture", () => {
  const a = analyseLog(readFileSync(new URL("./fixtures/support-log-sample.csv", import.meta.url), "utf8"), r);
  assert.equal(a.rows, 10);
  assert.equal(a.from, "2026-11-05");
  assert.equal(a.to, "2026-12-18");
  // Late and batch writing.
  assert.deepEqual(a.late.map((n) => [n.date, n.daysLate]), [["2026-11-19", 12], ["2026-11-20", 11], ["2026-11-24", 7], ["2026-11-26", 5]]);
  assert.deepEqual(a.batches, [{ day: "2026-12-01", count: 4, sessions: ["2026-11-19", "2026-11-20", "2026-11-24", "2026-11-26"] }]);
  assert.equal(a.bare, 4);
  // Type mix.
  assert.deepEqual(a.mix.map((m) => [m.kind, m.count]), [["Support", 5], ["Logged, not support", 5], ["Housing management", 0], ["Missed visit", 0]]);
  assert.deepEqual(a.mix[1].types, ["Welfare Check", "Room Check"]); // old RMS words read as the new ones
  // Keyword coverage.
  assert.deepEqual(a.risks.map((k) => [k.name, k.covered]), [["Money and rent", true], ["Mental health", false], ["Isolation", false], ["Physical health", true]]);
  assert.deepEqual(a.goals.map((g) => [g.name, g.covered]), [["Maintain tenancy", false], ["Keep well", false], ["Get back into work", false]]);
  // Findings from the shared rule engine and the log checks, in date order.
  const codes = a.findings.map((f) => f.code);
  for (const c of ["copied", "noRecords", "batch", "sharedLogin", "lateEntry", "noFollowUp", "riskMissing"]) assert.ok(codes.includes(c), c);
  assert.match(a.findings.find((f) => f.code === "noRecords").title, /20 days/);
  assert.equal(a.findings.filter((f) => f.code === "copied").length, 2);
  const dated = a.findings.map((f) => f.date).filter(Boolean);
  assert.deepEqual(dated, [...dated].sort());
  assert.equal(a.counts.Critical, 3);
});

test("analyseLog: the RMS type rules on a made-up CSV (only welfare weeks, mostly welfare, safeguarding with no follow-up)", () => {
  const head = "Support Date,Support Type,Mode,Duration,Follow-Up Date,Attachments,Created By,Created On,Full Details\n";
  const row = (d, type, mode, text) => `${d}/12/2026,${type},${mode},15,,,Jo Bloggs,${d}/12/2026,"${text}"\n`;
  const csv = head + row("01", "Support", "In Person", "We went through the rent statement line by line and set up a payment plan with the housing officer today.")
    + row("02", "Safeguarding", "In Person", "Resident said a visitor took money from him. Told the manager Sam Patel at 2pm the same day, reference SG-104, and the police were called.")
    + row("08", "Welfare Check", "By Phone", "Safe and well on the phone.") + row("09", "Welfare Check", "By Phone", "Answered the door, said he was fine today.")
    + row("10", "Room Check", "In Person", "Room clean. No repairs needed.") + row("15", "Welfare Check", "By Phone", "Spoke briefly, sounded well and settled.")
    + row("16", "Welfare Check", "Text Message", "Replied to say he was OK this week.");
  const a = analyseLog(csv, { name: "Alex Sample", worker: "Jo Bloggs", risks: [] });
  const by = (c) => a.findings.filter((f) => f.code === c);
  assert.match(by("noSupport")[0].title, /^1 week with no support delivered/); // 8 to 14 Dec: only welfare and room checks
  assert.equal(by("mostlyWelfare").length, 1);
  assert.equal(by("noFollowUp7").length, 1);
  assert.match(by("noFollowUp7")[0].detail, /safeguarding entry for 2 Dec 2026/);
  assert.ok(!by("short").length, "welfare checks are not held to the support note length");
  assert.deepEqual(a.weeks.map((w) => w.support), [2, 0, 0]);
});

test("decodeCsv reads UTF-8, and Windows-1252 when the bytes are not valid UTF-8", () => {
  assert.equal(decodeCsv(new TextEncoder().encode("Rent £95 – paid")), "Rent £95 – paid");
  assert.equal(decodeCsv(Uint8Array.from([0x52, 0x65, 0x6e, 0x74, 0x20, 0xa3, 0x39, 0x35, 0x20, 0x96, 0x20, 0x41, 0x6c, 0x65, 0x78, 0x92, 0x73])), "Rent £95 – Alex’s");
});
