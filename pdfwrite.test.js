import test from "node:test";
import assert from "node:assert/strict";
import { makePdf } from "./public/pdfwrite.js";

test("PDF: a real file with every page counted, long tables split over pages", () => {
  const rows = Array.from({ length: 200 }, (_, i) => [`AB T-${i}`, "1 Example Street", `${i % 20}/20`]);
  const text = String.fromCharCode(...makePdf([{ h1: "Audit pack" }, { p: "Figures – initials only · “quoted”" }, { table: [["Tenant", "Property", "Score"], ...rows] }], "Footer"));
  assert.match(text, /^%PDF-1\.4/);
  assert.match(text, /%%EOF\n$/);
  const pages = Number(text.match(/\/Count (\d+)/)[1]);
  assert.ok(pages >= 3, `200 rows need several pages, got ${pages}`);
  assert.equal((text.match(/\/Type \/Page /g) ?? []).length, pages);
  assert.match(text, new RegExp(`Page ${pages} of ${pages}`));
  assert.match(text, /\(T-199\)|AB T-199/);
  assert.ok(!/[–·“”]/.test(text), "fancy punctuation is turned into plain characters");
  // Every object the cross-reference table points at really starts there.
  const xref = Number(text.match(/startxref\n(\d+)/)[1]), offsets = text.slice(xref).match(/\d{10} 00000 n/g).map((x) => Number(x.slice(0, 10)));
  offsets.forEach((o, i) => assert.ok(text.startsWith(`${i + 1} 0 obj`, o), `object ${i + 1}`));
});
