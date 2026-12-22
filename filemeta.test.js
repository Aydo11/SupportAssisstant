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
  assert.equal(out.folder, "proof"); // old folder names ("Proofs", "SD-9") still read as their type
  assert.equal(out.noteId, "x-s1");
  assert.equal(out.history.length, 3);
  assert.equal(f.folder, "Proofs"); // original record not changed
  assert.equal(withEvents({ key: "c", name: "c" }).folder, "proof");
  assert.equal(withEvents({ key: "d", folder: "WR-4" }).folder, "risk");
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
  assert.deepEqual(m.map((x) => [x.label, x.ok]), [["Licence / tenancy (SD-2)", true], ["HB claim", false], ["Needs assessment (SD-1)", false], ["Risk assessment (SD-9)", true], ["Support plan (SD-11)", false]]);
  // A Windrush resident: same checks, their own codes, and a licence filed in its folder counts.
  const w = missing({ formSet: "windrush", tenancy: {}, hbClaim: null }, [{ name: "a.pdf", folder: "risk" }, { name: "l.pdf", folder: "licence" }]);
  assert.deepEqual(w.map((x) => [x.label, x.ok]), [["Licence / tenancy (WR-2)", true], ["HB claim", false], ["Needs assessment (WR-1)", false], ["Risk assessment (WR-9)", true], ["Support plan (WR-11)", false]]);
  // A referral with a risk section counts for both, unless a person has moved it.
  const both = { key: "f", name: "ref.pdf", folder: "needs", known: { id: "x" }, covers: ["risk"] }, ok = (f) => missing({ formSet: "dawson", tenancy: {} }, [f]).filter((x) => x.ok).length;
  assert.equal(ok(withEvents(both)), 2);
  assert.equal(ok(withEvents(both, [{ key: "f", folder: "plan" }])), 1);
});
