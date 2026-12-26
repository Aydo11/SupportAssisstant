// Summary for the resident (public/residentsummary.js): made only from the signed note, and what it must never hold.
import test from "node:test";
import assert from "node:assert/strict";
import { residentSummary, summaryDoc, summaryCard, keepOff, pdfCanShow } from "./public/residentsummary.js";

const did = `Alex and I opened three letters. We rang the council about the bill of £4.50. Alex scored 7/10 on the risk assessment. Alex seemed low and tired. Alex's mum came in. Dee Sample was in the kitchen. We talked and Dave said he would pay. Alex talked about self-harm. I told my manager. Alex said "I felt proud. I did it". We put the letters in a folder.`;
const note = (extra = {}) => ({ id: "n1", date: "2026-12-10", worker: "Jo Bloggs", contact: "In Person", supportType: "Support", title: "Letters", proof: "x", signedAt: "2026-12-10T12:00:00Z", signedBy: "Jo Bloggs",
  text: `About the visit: Alex's room. Goal / risk: Money and rent (7). What we did: ${did} What came out of it: Letters sorted. Next step: Ring the bank, by 2026-12-14, Alex.`,
  words: "I felt proud. I did it", wentWell: "My mum rang me", safeguarding: "none", presentedNote: "Smelt of drink", home: "Untidy",
  nextSteps: [{ text: "Alex to ring the bank", due: "2026-12-14", who: "Alex" }, { text: "Bring the form", due: "2026-12-17", who: "Jo Bloggs" }, { text: "Update the SD-9 risk score", due: "2026-12-15", who: "Jo Bloggs" }, { text: "Ring your sister", due: "2026-12-16", who: "Alex" }], ...extra });
const alex = (n = note(), extra = {}) => ({ id: "alex", name: "Alex Doe", worker: "Jo Bloggs", moveIn: "2026-10-01", risks: [{ name: "Money and rent", score: 7 }], proofs: [], flags: [], notes: [n], ...extra });
const opts = { today: "2026-12-10", others: ["Dee Sample", "Alex Sample"] };
const lines = (x, key) => x.groups.find((g) => g.key === key).lines;

test("what we did, what they said, the agreed steps with who and when, and the next visit, from the signed note", () => {
  const x = residentSummary(alex(), "n1", opts);
  assert.deepEqual(lines(x, "did"), ["Alex and I opened three letters.", "We rang the council about the bill of £4.50.", "We put the letters in a folder."]);
  assert.deepEqual(lines(x, "said"), ["“I felt proud. I did it”"]); // word for word
  assert.deepEqual(lines(x, "steps"), ["Ring the bank. Who: you. By: Monday 14 December", "Bring the form. Who: Jo Bloggs. By: Thursday 17 December"]);
  assert.equal(x.next, "2026-12-17"); // their usual weekday, a week on
  const html = summaryDoc(x);
  assert.match(html, /<h1>Summary for Alex<\/h1><p>Visit on Thursday 10 December 2026, with Jo Bloggs<\/p>/);
  assert.match(html, /<h2>Next visit<\/h2><p>Planned for Thursday 17 December 2026\.<\/p>/);
  assert.match(summaryDoc(x, [], ""), /Not set yet\./);
});

test("it never holds risk scores, staff-only words, safeguarding or anyone else, and says how many lines were left off", () => {
  const x = residentSummary(alex(), "n1", opts), all = summaryDoc(x) + summaryCard(x);
  for (const no of ["7/10", "risk score", "SD-9", "seemed", "mum", "sister", "Dee", "Dave", "self-harm", "manager", "Smelt", "Untidy", "Money and rent"]) assert.ok(!all.includes(no), no);
  assert.equal(x.leftOut, 10);
  assert.match(summaryCard(x), /10 lines were left off/);
  for (const t of ["Risk is now 6/10.", "Safeguarding check done.", "Told the on-call manager.", "Alex appeared upset.", "His neighbour was loud.", "Sam Example joined us.", "He was hit by someone.", "Police were called.", "[NOT GIVEN]"])
    assert.ok(keepOff(t, { first: "Alex", others: ["Sam Example"] }), t);
  for (const t of ["We rang Universal Credit.", "Jo said the form is in.", "We set up child benefit.", "We cooked pasta."]) assert.equal(keepOff(t, { first: "Alex", staff: ["Jo Bloggs"], others: ["Dee Sample"] }), "", t);
});

test("a note with a safeguarding concern: nothing done or said is offered, only the steps, with a warning", () => {
  const plain = `What we did: We talked for an hour. Next step: Ring the bank.`;
  for (const [n, extra] of [[note({ text: plain, safeguarding: "concern", safeguardingNote: "Bank card taken" }), {}], [note({ text: plain, managerTold: { name: "Sam Patel" } }), {}], [note({ text: plain }), { flags: [{ type: "safeguarding", noteId: "n1", status: "resolved" }] }]]) {
    const x = residentSummary(alex(n, extra), "n1", opts);
    assert.equal(x.concern, true);
    assert.deepEqual([lines(x, "did"), lines(x, "said")], [[], []]);
    assert.ok(!summaryDoc(x).includes("Bank card") && !summaryDoc(x).includes("safeguarding"));
    assert.match(summaryCard(x), /This note has a safeguarding concern/);
  }
});

test("only signed support sessions: no missed visit, welfare check, import or managing agent's copy", () => {
  for (const extra of [{ title: "Missed visit", contact: "No Access" }, { supportType: "Welfare Check" }, { source: "RoomMatch" }]) assert.equal(residentSummary(alex(note(extra)), "n1", opts), null);
  assert.equal(residentSummary(alex(), "draft", opts), null);
  assert.deepEqual(lines(residentSummary(alex(note({ words: "Declined", wentWell: "" })), "n1", opts), "said"), []); // never a made-up quote
  assert.equal(residentSummary({ ...alex(), booked: { date: "2026-12-15", time: "11:00" } }, "n1", opts).next, "2026-12-15"); // the visit that is booked, not a guess
  assert.equal(residentSummary(alex(), "n1", { ...opts, today: "2027-02-01" }).next, ""); // an old note does not promise a day gone by
  assert.equal(residentSummary(alex(note({ nextSteps: [{ text: "Next session", due: "2026-12-18", who: "Jo Bloggs" }] })), "n1", opts).next, "2026-12-18");
});

test("an older note: its quotes come from its text, and a PDF that would change their letters is refused", () => {
  const x = residentSummary(alex({ id: "n1", date: "2026-12-10", worker: "Jo Bloggs", text: `Need: money (SD-9 score 7). We listed Alex's bills. Alex said "I never knew where it all went". Next step: write a budget.` }), "n1", opts);
  assert.deepEqual([lines(x, "did"), lines(x, "said"), lines(x, "steps")], [["We listed Alex's bills."], ["“I never knew where it all went”"], ["Write a budget."]]);
  assert.equal(pdfCanShow(summaryDoc(x)), true);
  assert.equal(pdfCanShow("“Dziękuję”"), false);
});

test("the worker can add a kind line of their own; one about staff matters or someone else is refused", async () => {
  const { wireSummary } = await import("./public/residentsummary.js");
  const status = {}, go = { dataset: { rsGo: "print" } }, own = { value: "" }, out = [];
  const root = { querySelectorAll: (s) => (s === "[data-rs-go]" ? [go] : []), querySelector: (s) => (s === "[data-rs-own]" ? own : s === "[data-rs-next]" ? { value: "" } : status) };
  const x = { first: "Danny", date: "2026-12-26", worker: "Jo Bloggs", groups: [], off: (l) => keepOff(l, { first: "Danny" }) };
  wireSummary(root, x, { print: (n, html) => out.push(html), log() {} });
  own.value = "You told your manager about the risk."; go.onclick();
  assert.equal(out.length, 0); assert.match(status.textContent, /Take this line out/);
  own.value = "You did really well with that phone call."; go.onclick();
  assert.match(out[0], /A note from Jo<\/h2><ul><li>You did really well/);
});
