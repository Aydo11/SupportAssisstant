import test from "node:test";
import assert from "node:assert/strict";
import { checkFile, ragFor } from "./audit.js";

const r = {
  name: "Test Person", room: "Room 1", moveIn: "2026-11-02",
  tenancy: { licenceSigned: "2026-11-02" },
  hbClaim: { name: "Test Persn", room: "Room 1", from: "2026-11-02" },
  risks: [{ name: "Money", score: 7, plan: null }, { name: "Safeguarding", score: 5, plan: null }, { name: "Isolation", score: 2, plan: null }],
  proofs: [{ name: "passport.jpg", risk: "" }, { name: "budget.pdf", risk: "Money" }],
};
const note = (date, text, created = date) => ({ date, created, text });

test("finds gaps, late and batch notes, copies, plans, HB and data protection", () => {
  const notes = [note("2026-11-03", "Money: budget written."), note("2026-12-01", "Copied text", "2026-12-08"), note("2026-12-02", "a", "2026-12-08"), note("2026-12-08", "b")];
  const c = checkFile(r, notes, [{ name: "Other One", notes: [{ text: "copied  TEXT!" }] }], "2026-12-10");
  assert.deepEqual(c.gaps, [{ from: "2026-11-09", to: "2026-11-29", weeks: 3 }]);
  const text = c.flags.map((f) => f.text).join("\n");
  for (const bit of ["7 days late", "3 notes were written on one day", "identical to a note on Other One", "Money is scored 7", "Safeguarding is scored 5", "HB claim name", "passport.jpg"]) assert.match(text, new RegExp(bit));
  assert.doesNotMatch(text, /HB claim room|Isolation is scored/);
  assert.deepEqual(c.risks.map((k) => k.status), ["Linked", "GAP", "GAP"]);
  assert.equal(c.autoRed.length, 3); // 3-week gap, copied, safeguarding with no plan
  assert.equal(c.flags[0].level, "critical");
});

test("RAG bands and automatic RED", () => {
  assert.equal(ragFor(15, []), "GREEN");
  assert.equal(ragFor(14, []), "AMBER");
  assert.equal(ragFor(9, []), "RED");
  assert.equal(ragFor(20, ["x"]), "RED");
});
