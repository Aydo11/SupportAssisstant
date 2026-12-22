import test from "node:test";
import assert from "node:assert/strict";
import { checkSort, matchResident } from "./sort.js";

const people = [{ id: "alex", name: "Alex Sample" }, { id: "sam", name: "Sam Example" }, { id: "sam2", name: "Sam Other" }];

test("matches a resident by full name, or a unique first name only", () => {
  assert.equal(matchResident("alex sample", people).id, "alex");
  assert.equal(matchResident("Alex", people).id, "alex");
  assert.equal(matchResident("Sam", people), null); // two Sams: the worker picks
  assert.equal(matchResident("Jordan Nobody", people), null);
});

test("cleans the AI's suggestion and builds the standard name", () => {
  const s = checkSort({ residentName: "Alex Sample", folder: "SD-9", docType: "Risk/assessment", docDate: "2026-11-02", reason: "SD-9 form", warnings: [] }, { name: "scan.PDF" }, people, "2026-12-10");
  assert.equal(s.residentId, "alex");
  assert.equal(s.folder, "risk"); // an old-style code still maps to its type
  assert.equal(s.name, "Alex Sample - Risk assessment - 2026-11-02.pdf");
});

test("a code alone decides only when the type is missing; unknown folders go to Proofs", () => {
  assert.equal(checkSort({ folder: "", code: "WR-11" }, { name: "x.pdf" }, people, "2026-12-10").folder, "plan");
  assert.equal(checkSort({ folder: "risk", code: "ZZ-99" }, { name: "x.pdf" }, people, "2026-12-10").code, "ZZ-99");
});

test("unknown folders go to Proofs, future dates are dropped, strangers are flagged", () => {
  const s = checkSort({ residentName: "Jordan Nobody", folder: "Bank", docType: "Letter", docDate: "2027-01-01" }, { name: "a.png" }, people, "2026-12-10");
  assert.equal(s.folder, "proof");
  assert.equal(s.date, "");
  assert.equal(s.residentId, "");
  assert.match(s.warnings[0], /not a resident on file/);
});
