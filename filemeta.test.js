import test from "node:test";
import assert from "node:assert/strict";
import { withEvents, kindOf, missing } from "./public/filemeta.js";

test("withEvents: latest move and link win, history kept, file untouched", () => {
  const f = { key: "a.pdf", name: "a.pdf", folder: "Proofs", noteId: null };
  const ev = [
    { key: "a.pdf", folder: "SD-9", by: "Jo", at: "1" },
    { key: "b.pdf", folder: "SD-1", by: "Jo", at: "2" },
    { key: "a.pdf", noteId: "x-s1", by: "Sam", at: "3" },
    { key: "a.pdf", folder: "Proofs", by: "Sam", at: "4" },
  ];
  const out = withEvents(f, ev);
  assert.equal(out.folder, "Proofs");
  assert.equal(out.noteId, "x-s1");
  assert.equal(out.history.length, 3);
  assert.equal(f.folder, "Proofs"); // original record not changed
  assert.equal(withEvents({ key: "c", name: "c" }).folder, "Proofs");
});

test("kindOf: form folders, letters, images, PDFs", () => {
  assert.equal(kindOf({ name: "x.pdf", folder: "SD-1" }), "form");
  assert.equal(kindOf({ name: "GP registration letter.pdf", folder: "Proofs" }), "letter");
  assert.equal(kindOf({ name: "receipt.jpg", folder: "Proofs" }), "image");
  assert.equal(kindOf({ name: "budget.pdf", folder: "Proofs", type: "application/pdf" }), "pdf");
});

test("missing: ticks what is on file, asks for the rest", () => {
  const r = { tenancy: { licenceSigned: "2026-11-02" }, hbClaim: null };
  const m = missing(r, [{ name: "risk.pdf", folder: "SD-9" }]);
  assert.deepEqual(m.map((x) => [x.label, x.ok]), [["Licence", true], ["HB claim", false], ["SD-1", false], ["SD-9", true], ["SD-11", false]]);
});
