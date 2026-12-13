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

test("PDF house style: Pathway header and the title on every page, RAG words coloured, footer kept", async () => {
  const { makePdf } = await import("./public/pdfwrite.js");
  const rows = Array.from({ length: 80 }, (_, i) => [`T-${i}`, ["Red 8/20", "Amber 13/20", "Green 17/20", "Not audited"][i % 4]]);
  const text = String.fromCharCode(...makePdf([{ h1: "Audit pack" }, { table: [["Tenant", "Audit"], ...rows] }], "Fictional"));
  const pages = Number(text.match(/\/Count (\d+)/)[1]);
  assert.ok(pages >= 2);
  assert.equal((text.match(/\(Pathway\) Tj/g) ?? []).length, pages, "the header is on every page");
  assert.equal((text.match(/\(Audit pack\) Tj/g) ?? []).length, pages, "the title: big on page 1, small in the header after");
  assert.match(text, /0\.64 0\.15 0\.16 rg \/F2 9 Tf [\d.]+ [\d.]+ Td \(Red 8\/20\)/, "Red in red, bold, with its word");
  assert.match(text, /\(Fictional\) Tj/);
});

test("CSV from the same blocks: tables keep columns, headings get rows, nothing runs as a formula", async () => {
  const { blocksToCsv } = await import("./public/pdfwrite.js");
  const csv = blocksToCsv([{ h1: "Review" }, { p: "- A goal" }, { h2: "Risks" }, { table: [["Risk", "Score"], ["Money", { s: "=1+1", bold: true }], ["Say \"hi\"", { box: true }]] }, { gap: 8 }, { page: true }]);
  assert.deepEqual(csv.split("\r\n"), ['"Review"', '"A goal"', "", '"Risks"', "", '"Risk","Score"', `"Money","'=1+1"`, '"Say ""hi""",""']);
});
