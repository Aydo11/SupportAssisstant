import test from "node:test";
import assert from "node:assert/strict";

process.env.MOCK_AI = "1"; // no API key, no real Claude calls
const { analyse, ask } = await import("./ai.js");

test("a failed analysis does not block signing: it resolves as 'not available'", async () => {
  const a = await analyse("ctx", async () => { throw new Error("model down"); });
  assert.equal(a.failed, true);
  assert.equal(a.result, undefined);
  assert.match(a.error, /model down/);
});

test("demo analysis cites sources, quotes the resident exactly and only suggests scores", async () => {
  const ctx = 'SIGNED NOTE x:\nRISKS: Money and rent\nRISK SCORES: Money and rent 7; Isolation 4\nGOALS: Maintain tenancy\nWORDS: I had twelve quid left\nOUTCOME: Rent paid\nPROOF: receipt.jpg\nNEXT STEPS: [{"text":"Set up standing order","due":"2026-12-17","who":"Jo"}]';
  const { result } = await analyse(ctx, ask);
  assert.equal(result.worked[0].evidence, '"I had twelve quid left"');
  assert.ok(result.worked.every((w) => w.source));
  assert.deepEqual(result.journey.map((j) => [j.risk, j.now, j.suggested]), [["Money and rent", 7, 6]]);
  assert.equal(result.openActions[0].due, "2026-12-17");
});
