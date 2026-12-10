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

test("demo long RMS note passes the code checks and keeps the outcome structure", async () => {
  const { rmsProblems } = await import("./public/timeline.js");
  const input = `RESIDENT: Alex Sample, 34.\nLAST NOTES:\n2026-12-03 (Jo): Alex said: "old words"; Next step: Check it, by 2026-12-08, Jo.\nSESSION: 45 minutes (10:00 to 10:45), In person. Worker: Jo Bloggs.\nQ1: Did it last?\nRESIDENT ANSWER (as typed): yes\nWORKER SUMMARY:\nChecked the budget against the bank app together\nSESSION DATE: 2026-12-10\nRISKS WORKED ON (SD-9): Money and rent (SD-9 score 7)\nSUPPORT PLAN GOALS WORKED ON: Maintain tenancy\nRESIDENT'S OWN WORDS (quote exactly): "I had twelve quid left on Friday"\nFOLLOW-UP FROM LAST TIME: Check the budget: done, lasted the week\nPROOF SAVED: rent-payment.jpg\nWHAT CHANGED (worker): Rent paid on time on Mon 7 Dec\nAGREED NEXT STEPS: Set up a standing order by 2026-12-17, Alex and Jo`;
  const note = await ask("WRITE", input);
  assert.deepEqual(rmsProblems(note.rmsDetails, { answers: ["I had twelve quid left on Friday", "yes"], sources: input }), []);
  for (const bit of ["Money and rent (SD-9 score 7)", "maintain tenancy", "Rent paid on time", '"I had twelve quid left on Friday"', "rent-payment.jpg", "Set up a standing order", "17 December 2026", "Alex and Jo"])
    assert.ok(note.rmsDetails.includes(bit), bit);
  assert.ok(note.rmsDetails.split("\n\n").length >= 4);
});

test("demo WRITE suggests next steps only from this session's words, with dates marked to confirm", async () => {
  const { checkSuggestions } = await import("./public/timeline.js");
  const ctx = `RESIDENT: Alex Sample\nSESSION: 30 minutes, In person. Worker: Priya Shah.\nRESIDENT'S OWN WORDS (quote exactly): "I feel calmer about rent"\nWHAT CHANGED (worker): Budget sheet agreed\nPROOF SAVED: none`;
  const note = await ask("WRITE", ctx);
  const sug = checkSuggestions(note.suggestedSteps, { sources: "Budget sheet agreed\nI feel calmer about rent", nextSession: "2026-12-17" });
  assert.equal(sug.length, 2);
  assert.ok(sug.every((x) => x.dateSuggested && x.due === "2026-12-17" && x.status === "suggested"));
  assert.equal(sug[0].who, "Priya Shah");
});
