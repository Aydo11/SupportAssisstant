import test from "node:test";
import assert from "node:assert/strict";
import { itemsFor, oversight } from "./public/oversight.js";

const base = { id: "t1", name: "Test Person", worker: "Jo", property: "1 Test Road", moveIn: "2026-11-01", risks: [], proofs: [], notes: [{ date: "2026-12-08", text: "Met", proof: "letter.pdf" }] };

test("itemsFor: urgent safeguarding and RED audit link into the file; tips are left out", () => {
  const r = { ...base, audit: { rag: "RED", total: 7, autoRed: ["No records for 20 days"] },
    flags: [{ status: "open", type: "safeguarding", noteId: "t1-a0", reason: "Disclosure" }, { status: "open", type: "tip", noteId: "t1-a0" }, { status: "open", type: "compliance", noteId: "draft" }] };
  const items = itemsFor(r, "2026-12-10");
  const sg = items.find((x) => x.kind === "Safeguarding flag");
  assert.equal(sg.level, 0); assert.equal(sg.href, "#/visit/t1/t1-a0");
  const red = items.find((x) => x.kind === "File audit RED");
  assert.equal(red.level, 0); assert.equal(red.href, "#/residents/t1/audit"); assert.match(red.text, /No records for 20 days/);
  assert.ok(!items.some((x) => /Tip|Compliance/.test(x.kind)), "tips and draft flags are not manager items");
});

test("itemsFor: contact gaps by length, unsigned note", () => {
  assert.ok(!itemsFor(base, "2026-12-10").some((x) => x.kind === "No contact")); // seen 2 days ago
  assert.equal(itemsFor(base, "2026-12-18").find((x) => x.kind === "No contact").level, 1); // 10 days
  assert.equal(itemsFor(base, "2026-12-30").find((x) => x.kind === "No contact").level, 0); // 22 days
  assert.equal(itemsFor({ ...base, draft: {} }, "2026-12-10").find((x) => x.kind === "Note not signed").href, "#/check/t1");
  const started = itemsFor({ ...base, draft: null, session: { date: "2026-12-10", worker: "Sam Cover" } }, "2026-12-10").find((x) => x.kind === "Note not signed");
  assert.equal(started.href, "#/session/t1"); assert.match(started.text, /by Sam Cover/);
});

test("oversight: managers see it, workers and the RSL do not; names are escaped", () => {
  const r = { ...base, name: "<b>X</b>", draft: {} };
  assert.equal(oversight([r], "2026-12-10", "worker"), "");
  assert.equal(oversight([r], "2026-12-10", "rsl"), "");
  const html = oversight([r], "2026-12-10", "manager");
  assert.match(html, /Needs your attention/); assert.match(html, /&lt;b&gt;X&lt;\/b&gt;/); assert.match(html, /Worker audit/);
});
