import test from "node:test"; import assert from "node:assert/strict";
import { rmsProblems } from "./public/timeline.js"; import { gatherProblems } from "./public/fixlist.js"; import { crmFrom } from "./public/compile.js";
test("a note that says 'still to be saved to Proofs' is not an invented fact, but a made-up name still is", () => {
  const src = "RESIDENT: Kit. The email photo was taken.";
  assert.deepEqual(rmsProblems("The photo is still to be saved to Proofs.", { sources: src }), []);
  assert.deepEqual(rmsProblems("The photo is saved in Pathway.", { sources: src }), []);
  assert.match(rmsProblems("Kit went with Marlowe.", { sources: src })[0], /Marlowe/);
});
test("the CRM summary never cuts safeguarding, the outcome or the next steps short", () => {
  const crm = crmFrom("Need and goal: Money. Other.\n\nWhat came out of it: Kit was £42.50 behind. The office agreed £7 a week.\n\nSafeguarding: Jo asked. No concerns today.\n\nNext steps: Kit to check Friday. Jo to ring Monday.", "Kit");
  for (const x of ["£42.50 behind.", "The office agreed £7 a week.", "No concerns today.", "Jo to ring Monday."]) assert.ok(crm.includes(x), x);
  assert.ok(!crm.includes("Other."));
});
test("RED for one code check: only that must be fixed before signing; RED for a low score: all of it", () => {
  const d = (total) => ({ input: {}, rmsProblems: ["The note mentions 3 May"], audit: { rag: "RED", total, fixBeforeApproval: ["The note mentions 3 May", "Add why the rent fell behind"] } });
  const must = (t) => gatherProblems(d(t)).filter((x) => x.key.startsWith("audit:") && x.must).map((x) => x.what);
  assert.deepEqual(must(13), ["The note mentions 3 May"]);
  assert.deepEqual(must(8), ["The note mentions 3 May", "Add why the rent fell behind"]);
});

test("the short summary keeps everything that was done and by whom, and a file name in one piece", () => {
  const crm = crmFrom("About the visit: Kit seemed calm. The room was tidy.\n\nWhat we did together: We read the letter. We filled in the budget sheet.\n\nWhat Kit did themselves: Kit opened the post. Kit rang the housing office.\n\nWhat came out of it: Saved as Housing office email.png. Paid £4.50.", "Kit");
  for (const x of ["budget sheet", "rang the housing office", "email.png", "£4.50"]) assert.ok(crm.includes(x), x);
  assert.match(crmFrom("What got in the way: Dr. Smith was away. Robin refused.", "Robin"), /Dr\. Smith was away\./);
  assert.doesNotMatch(crm, /room was tidy/); // still shorter than the full note
});
