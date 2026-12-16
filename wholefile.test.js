import test from "node:test";
import assert from "node:assert/strict";
import { wholeFile, wholeCsv, wholePdfBlocks, SECTIONS, sectionsFor } from "./public/wholefile.js";
import { makePdf } from "./public/pdfwrite.js";
import { parseCsv } from "./supportlog.js";

// Fictional resident.
const r = {
  id: "t", name: "Test Person", worker: "Jo Bloggs", moveIn: "2026-06-01", room: "Room 2, 10 Example Street", property: "10 Example Street", provider: "Example Trust", formSet: "",
  risks: [{ name: "Money and rent", score: 7, plan: "2026-06-10", planText: `Pay rent weekly. She said "fine"` }, { name: "Physical health", score: 3 }],
  goals: [{ text: "Pay rent on time" }],
  proofs: [{ name: "=rent receipt.pdf", noteId: "t-1", by: "Jo Bloggs", uploadedAt: "2026-11-02T12:00:00Z", folder: "proof" }],
  notes: [
    { id: "t-1", date: "2026-11-02", worker: "Jo Bloggs", goal: "Money and rent", text: `Rent plan agreed. She said "I can't cope".`, outcomeText: "Paid £20",
      nextSteps: [{ text: "Check payment", due: "2026-11-09" }], lateEntries: [{ createdAt: "2026-11-04T09:00:00Z", author: "Jo Bloggs", text: "Ref 123 added", reason: "Missing ref" }] },
    { id: "t-0", date: "2026-10-05", worker: "Jo Bloggs", contact: "Missed", title: "Missed visit", text: "No answer at the door.", lateEntries: [] },
    { id: "t-2", date: "2026-11-05", worker: "Jo Bloggs", contact: "By Phone", supportType: "Welfare Check", text: "Welfare check. Doing fine.", lateEntries: [], followUps: [],
      welfare: { how: "OK", safeguarding: "none", newsLine: "", next: "2026-11-12" } },
  ],
  reviews: [{ q: 1, code: "SD-12", signedBy: "Jo Bloggs", signedAt: "2026-09-01T10:00:00Z", risks: [{ name: "Money and rent", before: 8, now: 7, reason: "Paying" }], goals: [], words: [{ question: "How has it gone?", answer: "Better" }], focus: "Rent", lateEntries: [] }],
  actions: [{ id: "a1", text: "Call the council", owner: "Jo Bloggs", by: "Jo Bloggs", at: "2026-11-03T10:00:00Z", due: "2026-11-20" }],
  actionEvents: [],
  audit: { today: "2026-11-10", total: 15, rag: "AMBER", summary: "Mostly good.", autoRed: [] },
  auditHistory: [{ date: "2026-10-10", score: 12, rag: "AMBER" }, { date: "2026-11-10", score: 15, rag: "AMBER" }],
  requests: [],
};
const today = "2026-12-12";

test("sections: fixed order, record requests only when there are some, and only the ticked ones", () => {
  assert.deepEqual(wholeFile(r, { today }).map((s) => s.key), SECTIONS.map(([k]) => k).filter((k) => k !== "requests" && k !== "materials"));
  assert.equal(sectionsFor({ ...r, requests: [{ id: "RQ-001", from: "Council", wants: ["notes"], requestDate: "2026-11-01", due: "2026-11-30", status: "open" }] }).at(-1)[0], "requests");
  assert.deepEqual(wholeFile(r, { today, keys: ["audits", "profile"] }).map((s) => s.key), ["profile", "audits"]);
});

test("section contents: sessions oldest first with missed visits and late entries, welfare apart, actions, audits, files", () => {
  const s = Object.fromEntries(wholeFile(r, { today }).map((x) => [x.key, x]));
  assert.deepEqual(s.sessions.rows.map((x) => x[0]), ["05/10/2026", "02/11/2026"]);
  assert.match(s.sessions.notes[1], /LATE ENTRY 04\/11\/2026 by Jo Bloggs: Ref 123 added/);
  assert.match(s.sessions.notes[1], /Rent plan agreed\. She said "I can't cope"\./); // as signed
  assert.equal(s.welfare.rows.length, 1);
  assert.equal(s.welfare.rows[0][4], "No concerns");
  assert.ok(s.actions.rows.some((x) => x[0] === "Call the council" && x[2] === "Open"));
  assert.ok(s.actions.rows.some((x) => x[0] === "Check payment" && /session on 02\/11\/2026/.test(x[1])));
  assert.deepEqual(s.audits.rows.map((x) => x[0]), ["Latest", "Earlier", "Earlier"]);
  assert.deepEqual(s.files.rows[0], ["=rent receipt.pdf", "Proofs", "Jo Bloggs", "02/11/2026", "02/11/2026"]);
  assert.equal(s.reviews.rows[0][8], "How has it gone? Better");
  assert.ok(s.profile.rows.some(([k, v]) => k === "Provider" && v === "Example Trust"));
});

test("anon (RSL): initials only, no quotes and no 'their words'", () => {
  const secs = wholeFile(r, { today, anon: true }), all = JSON.stringify(secs);
  assert.ok(!all.includes("Test Person"));
  assert.ok(!all.includes("I can't cope"));
  assert.ok(!all.includes(`"fine"`));
  assert.ok(all.includes("[quote removed]"));
  assert.equal(secs.find((x) => x.key === "profile").rows[0][1], "T.P.");
  assert.equal(secs.find((x) => x.key === "reviews").rows[0][8], "");
});

test("spreadsheet: one CSV with a Section column, safe cells, readable back", () => {
  const csv = wholeCsv(wholeFile(r, { today }));
  assert.ok(csv.startsWith("﻿"));
  const rows = parseCsv(csv.slice(1));
  assert.deepEqual(rows[0].slice(0, 2), ["Section", "Detail"]);
  assert.ok(rows.some((x) => x[0] === "Files and proofs" && x[1] === "'=rent receipt.pdf")); // a leading = is made inert
  assert.ok(rows.some((x) => x[0] === "Section" && x[1] === "Date" && x.includes("Late entries")));
});

test("PDF: cover, contents with page numbers, and every section heading", () => {
  const secs = wholeFile(r, { today });
  const blocks = wholePdfBlocks(secs, { name: "Test Person", from: r.moveIn, to: today, by: "Jo Bloggs", when: "Sat 12 Dec 2026" }, makePdf);
  const contents = blocks.find((b) => b.table?.[0][0] === "Section").table.slice(1);
  assert.deepEqual(contents.map((x) => x[0]), secs.map((s) => s.title));
  assert.ok(contents.every((x) => Number(x[1]) >= 3)); // cover is page 1, contents page 2
  const text = Buffer.from(makePdf(blocks, "Prototype: fictional residents only")).toString("latin1");
  assert.match(text, /Prototype: fictional residents only\./);
  assert.match(text, /Dates covered: 01\/06\/2026 to 12\/12\/2026/);
  for (const s of secs) assert.ok(text.includes(`(${s.title})`), s.title);
  assert.match(text, /LATE ENTRY 04\/11\/2026/);
});
