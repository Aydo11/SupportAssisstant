import test from "node:test";
import assert from "node:assert/strict";
import { checkFile, ragFor, finalScores, auditPrompt, quote, SETTINGS, scoreNote } from "./audit.js";

const base = {
  name: "Test Person", room: "Room 1", moveIn: "2026-11-02", worker: "Jo Bloggs",
  documents: { risk: "SD-9 Risk assessment (4 Nov 2026), scored 1-10." },
  tenancy: { licenceSigned: "2026-11-02" },
  hbClaim: { name: "Test Persn", room: "Room 1", from: "2026-11-02" },
  risks: [{ name: "Money", score: 7, plan: null }, { name: "Safeguarding", score: 5, plan: null }, { name: "Isolation", score: 2, plan: null }],
  proofs: [{ name: "passport.jpg", risk: "" }, { name: "budget.pdf", risk: "Money" }],
};
const long = (topic) => `We met in the office and talked about ${topic} for a long time and agreed what to do next week with a clear plan and a date set.`;
const note = (date, text, created = date, extra = {}) => ({ date, created, worker: "Jo Bloggs", contact: "In person", text, ...extra });
const codes = (c) => c.findings.map((f) => f.code);

test("critical: before session, after request, AI link, password, other resident, copied, no records", () => {
  const notes = [
    note("2026-11-03", "Money: we wrote a budget. " + long("money")),
    note("2026-11-05", long("money"), "2026-11-04"), // written before the session
    note("2026-11-10", "Looked at https://chatgpt.com/share/abc for ideas. " + long("rent"), "2026-11-10"),
    note("2026-11-12", "Set up email; password: hunter2. " + long("email")),
    note("2026-11-14", "Sam Example came to the door. " + long("visitors")),
    note("2026-12-01", long("isolation and groups"), "2026-12-09"), // after request on 12-08
  ];
  const others = [{ name: "Sam Example", notes: [{ date: "2026-10-01", created: "2026-10-01", text: long("isolation and groups") }] }];
  const c = checkFile(base, notes, others, { today: "2026-12-10", requestDate: "2026-12-08" });
  for (const code of ["beforeSession", "afterRequest", "aiLink", "password", "otherResident", "copied", "noRecords"]) assert.ok(codes(c).includes(code), code);
  assert.equal(c.rating, "MAJOR");
  assert.ok(c.autoRed.length >= 5);
  assert.equal(c.findings[0].severity, "Critical");
  const copy = c.findings.find((f) => f.code === "copied" && /1 Dec/.test(f.detail));
  assert.match(copy.detail, /Sam Example's file/);
  assert.ok(copy.quote.split(" ").length < 15);
  assert.match(c.findings.find((f) => f.code === "noRecords").detail, /14 Nov 2026|15 Nov 2026/);
});

test("critical: assessment after request and changed proof", () => {
  const r = { ...base, assessments: [{ date: "2026-12-09", risks: [] }], proofs: [{ name: "letter.pdf", date: "2026-11-05", by: "Jo", sha256: "x", verified: false }] };
  const c = checkFile(r, [], [], { today: "2026-12-10", requestDate: "2026-12-08" });
  assert.ok(codes(c).includes("assessmentAfterRequest"));
  assert.ok(codes(c).includes("proofChanged"));
});

test("high: late RA, review overdue, blank scores, late notes, batch, no in-person, disclosure, future, no plan", () => {
  const r = { ...base, moveIn: "2026-01-05", documents: { risk: "SD-9 Risk assessment (1 Mar 2026)" }, risks: [...base.risks, { name: "Health", score: null, plan: null }], hbClaim: { name: "Test Person", room: "Room 1", from: "2026-01-05" }, tenancy: { licenceSigned: "2026-01-05" } };
  const notes = [
    note("2026-11-01", "He said he has no food in and feels low. " + long("food")),
    note("2026-11-20", long("money one"), "2026-12-08"),
    note("2026-11-21", long("money two"), "2026-12-08", { contact: "Phone call" }),
    note("2026-11-24", long("money three"), "2026-12-08", { contact: "Phone call" }),
    note("2026-11-27", long("money four"), "2026-12-08", { contact: "Phone call" }),
    note("2026-12-20", long("future"), "2026-12-08"),
  ];
  const c = checkFile(r, notes, [], { today: "2026-12-10", claimFrom: "2026-11-01" });
  for (const code of ["lateRA", "reviewOverdue", "blankScores", "late", "batch", "noInPerson", "disclosure", "future", "noPlan"]) assert.ok(codes(c).includes(code), code);
  assert.equal(c.findings.find((f) => f.code === "noPlan" && /Safeguarding/.test(f.title)).severity, "Critical"); // safeguarding with no plan
  assert.ok(!codes(c).includes("notRedone"));
  assert.ok(checkFile({ ...r, documents: { risk: "SD-9 (1 Dec 2025)" } }, [], [], { today: "2026-12-10" }).findings.some((f) => f.code === "notRedone"));
  // A disclosure answered with a referral within 7 days is not flagged.
  const answered = [note("2026-11-01", "Said he has no food. " + long("food")), note("2026-11-03", "Food bank referral made. " + long("food bank"))];
  assert.ok(!codes(checkFile(r, answered, [], { today: "2026-12-10" })).includes("disclosure"));
  // "Safeguarding check: no concerns today" is in every signed note: it is not a response.
  for (const line of ["Safeguarding check: No concerns today.", "No safeguarding concerns today."])
    assert.ok(codes(checkFile(r, [note("2026-11-01", `Said he has no food. ${line} ` + long("food"))], [], { today: "2026-12-10" })).includes("disclosure"), line);
  // A concern raised in that check, or a referral after it, still counts.
  assert.ok(!codes(checkFile(r, [note("2026-11-01", "Said he has no food. Safeguarding check: concern raised: no food for 3 days. " + long("food"))], [], { today: "2026-12-10" })).includes("disclosure"));
  assert.ok(!codes(checkFile(r, [note("2026-11-01", "Said he has no food. No safeguarding concerns today. Food bank referral made. " + long("food"))], [], { today: "2026-12-10" })).includes("disclosure"));
});

test("medium: shared login, writers, no worker, order, no author, one-liner, short, tenancy, jump, ID", () => {
  const r = { ...base, worker: "", baseline: [{ name: "Money", score: 4 }], assessments: [{ date: "2026-11-20", risks: [{ name: "Money", score: 8 }] }] };
  const notes = [
    note("2026-11-10", "Checked in, all fine.", "2026-11-10", { worker: "office" }),
    note("2026-11-05", "Checked in, all fine.", "2026-11-10", { worker: "Ann" }),
    note("2026-11-12", "Checked in, all fine.", "2026-11-12", { worker: "" }),
    note("2026-11-14", "Checked in, all fine."),
    note("2026-11-16", "Checked in, all fine."),
  ];
  const c = checkFile(r, notes, [], { today: "2026-11-20" });
  for (const code of ["sharedLogin", "manyWriters", "noWorker", "outOfOrder", "noAuthor", "oneLiner", "short", "tenancy", "riskJump", "idInProofs"]) assert.ok(codes(c).includes(code), code);
  assert.match(c.findings.find((f) => f.code === "tenancy").detail, /HB claim name/);
  assert.doesNotMatch(c.findings.find((f) => f.code === "tenancy").detail, /HB claim room/);
});

test("rating, gaps, risk table and contact record", () => {
  const ok = { ...base, hbClaim: { name: "Test Person", room: "Room 1", from: "2026-11-02" }, risks: [{ name: "Money", score: 3, plan: null }], proofs: [{ name: "budget.pdf", risk: "Money", date: "2026-11-03" }] };
  const notes = ["2026-11-03", "2026-11-10", "2026-11-17", "2026-11-24", "2026-12-01", "2026-12-08"].map((d, i) => note(d, `Money ${i}: ` + long(`budget step ${i} and bills ${i}`), d, i === 2 ? { contact: "Phone call" } : {}));
  const c = checkFile(ok, notes, [], { today: "2026-12-10" });
  assert.deepEqual(c.findings, []);
  assert.equal(c.rating, "OK");
  assert.deepEqual(c.gaps, []);
  assert.equal(c.risks[0].status, "Linked");
  assert.equal(c.contact.total, 6);
  assert.equal(c.contact.faceToFace, 5);
  assert.equal(c.contact.sameDay, 6);
  assert.equal(c.contact.weeks.at(-1).to, "2026-12-10");
  assert.equal(c.contact.quarters[0].notes, 6);
  assert.equal(c.contact.longestGap.days, 6);
  const gappy = checkFile(ok, [notes[0]], [], { today: "2026-12-10" });
  assert.deepEqual(gappy.gaps[0], { from: "2026-11-09", to: "2026-12-06", weeks: 4 });
});

test("scores: AI scores used, rule facts cap them, fallback estimates", () => {
  const ai = Object.fromEntries(["riskAssessed", "personCentred", "supportDelivered", "outcomeBased", "honestRecords"].map((k) => [k, { score: 4, why: "AI" }]));
  const f = (code, severity, area) => ({ code, severity, area, title: code });
  assert.equal(finalScores(ai, []).total, 20);
  assert.equal(finalScores(ai, [f("copied", "Critical", "honestRecords")]).scores.honestRecords.score, 0);
  assert.equal(finalScores(ai, [f("afterRequest", "Critical", "honestRecords")]).scores.honestRecords.score, 0);
  assert.equal(finalScores(ai, [f("late", "High", "honestRecords")]).scores.honestRecords.score, 2);
  assert.equal(finalScores(ai, [f("batch", "High", "honestRecords")]).total, 18);
  assert.equal(finalScores(ai, [f("noRA", "High", "riskAssessed")]).scores.riskAssessed.score, 0);
  assert.equal(finalScores({ ...ai, outcomeBased: { score: 9, why: "" } }, []).scores.outcomeBased.score, 4);
  // Fallback: 4/3/4/2/4 = 17, minus per finding.
  assert.equal(finalScores(null, []).total, 17);
  const est = finalScores(null, [f("noRecords", "Critical", "supportDelivered"), f("short", "Medium", "outcomeBased"), f("late", "High", "honestRecords")]);
  assert.equal(est.scores.supportDelivered.score, 2);
  assert.equal(est.scores.outcomeBased.score, 1);
  assert.equal(est.scores.honestRecords.score, 2);
  assert.match(est.scores.honestRecords.why, /Estimated/);
});

test("RAG bands and automatic RED", () => {
  assert.equal(ragFor(15, []), "GREEN");
  assert.equal(ragFor(14, []), "AMBER");
  assert.equal(ragFor(10, []), "AMBER");
  assert.equal(ragFor(9, []), "RED");
  assert.equal(ragFor(20, ["x"]), "RED");
});

test("prompt keeps the newest whole notes when too long", () => {
  const notes = Array.from({ length: 40 }, (_, i) => note(`2026-11-${String(i % 28 + 1).padStart(2, "0")}`, `n${i} ` + "x".repeat(10000)));
  const c = checkFile(base, notes, [], { today: "2026-12-10" });
  const p = auditPrompt(base, notes, c, {});
  assert.ok(p.text.length <= SETTINGS.promptChars);
  assert.ok(p.leftOut > 0);
  const body = p.text.split("ALL NOTES")[1];
  assert.match(body, /n39 /);
  assert.doesNotMatch(body, /\bn0 /);
  assert.match(p.text, new RegExp(`${p.leftOut} oldest notes were left out`));
  assert.equal(auditPrompt(base, notes.slice(0, 2), c, {}).leftOut, 0);
});

test("quote stays under 15 words", () => {
  const t = Array.from({ length: 40 }, (_, i) => `w${i}`).join(" ");
  assert.ok(quote(t, /w20/).split(" ").length <= 12);
  assert.match(quote(t, /w20/), /w20/);
});

test("every finding names its evidence; note findings carry the note id", () => {
  const notes = [note("2026-11-03", long("money")), note("2026-11-20", "Short note.")].map((n, i) => ({ ...n, id: `t-s${i}` }));
  const c = checkFile(base, notes, [], { today: "2026-12-10" });
  for (const f of c.findings) assert.ok(f.source, `${f.code} has no source`);
  assert.equal(c.findings.find((f) => f.code === "noPlan").source, "Risk assessment (SD-9)");
  assert.equal(c.findings.find((f) => f.code === "short").noteId, "t-s1");
});

test("undated risk assessment is a finding, not a silent pass", () => {
  const undated = { ...base, documents: { risk: "SD-9 Risk assessment, reviewed quarterly." } };
  assert.ok(codes(checkFile(undated, [], [], { today: "2026-12-10" })).includes("undatedRA"));
  assert.ok(!codes(checkFile(base, [], [], { today: "2026-12-10" })).includes("undatedRA"));
  assert.ok(!codes(checkFile({ ...undated, risks: [] }, [], [], { today: "2026-12-10" })).includes("undatedRA"));
});

test("a repeated note already reported as copied is not reported again as a one-liner", () => {
  const same = "Need: money. We worked on: rent paid on a set day. Robin said it is easier now. Next step: keep going.";
  const notes = ["2026-11-03", "2026-11-10", "2026-11-17", "2026-11-24", "2026-12-01"].map((d) => note(d, same));
  const c = checkFile(base, notes, [], { today: "2026-12-10" });
  assert.equal(codes(c).filter((x) => x === "copied").length, 4);
  assert.ok(!codes(c).includes("oneLiner"));
  const short = ["2026-11-03", "2026-11-10", "2026-11-17", "2026-11-24", "2026-12-01"].map((d) => note(d, "Saw him, all fine."));
  assert.ok(codes(checkFile(base, short, [], { today: "2026-12-10" })).includes("oneLiner")); // too short to count as copied, so still a one-liner
});

test("the same rules work for a Windrush resident: types, not codes, with WR codes in the wording", () => {
  const wr = { ...base, formSet: "windrush", documents: { risk: "WR-9 Risk assessment (1 Dec 2026), scored 1 to 5 on the form." }, assessments: [{ date: "2026-12-01", risks: [] }] };
  const c = checkFile(wr, [note("2026-11-03", long("money"))], [], { today: "2026-12-10" });
  assert.equal(c.findings.find((f) => f.code === "noPlan").source, "Risk assessment (WR-9)");
  assert.ok(!codes(c).includes("undatedRA")); // the WR-9 date is read like any other
  const late = checkFile({ ...wr, moveIn: "2026-09-01", documents: { risk: "WR-9 (1 Dec 2026)" } }, [], [], { today: "2026-12-10" });
  assert.ok(codes(late).includes("lateRA"));
  const undated = checkFile({ ...wr, documents: { risk: "WR-9 Risk assessment" }, assessments: [] }, [], [], { today: "2026-12-10" });
  assert.match(undated.findings.find((f) => f.code === "undatedRA").detail, /risk assessment \(WR-9\) on file has no date/);
});

// Example notes for the note score. ai: what the AI might give; the rules must still take points off.
const ai14 = { scores: { riskAssessed: 3, personCentred: 3, supportDelivered: 3, outcomeBased: 2, honestRecords: 3 }, fixBeforeApproval: [] };
const ai19 = { scores: { riskAssessed: 4, personCentred: 4, supportDelivered: 4, outcomeBased: 3, honestRecords: 4 }, fixBeforeApproval: [] };
const goodNote = `Goal / risk: Money (SD-9 score 7).
What we did: We sat down with Alex and went through the council tax letter line by line.
We rang the council together and set up a payment plan of £10 a month.
What came out of it: Payment plan agreed, reference CT-1234, first payment 1 Dec.
What changed: Alex said: "I feel better now it is sorted."
Proof: council-letter.jpg (saved to Proofs).
Next step: Alex to pay the first £10 by 1 Dec; Jo to check the receipt next session.`;

test("note score: a full good note stays GREEN", () => {
  const a = scoreNote(ai19, goodNote, { words: "I feel better now it is sorted.", proof: "council-letter.jpg", steps: [{ text: "Pay first £10" }] });
  assert.equal(a.rag, "GREEN");
  assert.equal(a.total, 19);
  assert.deepEqual(a.capped, []);
});

test("note score: a thin talk-only note loses points in the right areas, not 14/20", () => {
  const a = scoreNote(ai14, "Talked about money. Proof: Talk only: no proof yet. Went OK.", {});
  assert.notEqual(a.total, 14);
  assert.equal(a.scores.outcomeBased, 1); // no proof
  assert.equal(a.scores.personCentred, 1); // no quote
  assert.equal(a.scores.supportDelivered, 1); // no next step, 3 lines
  assert.equal(a.rag, "RED");
  assert.ok(a.fixBeforeApproval.some((f) => /proof/i.test(f)));
});

test("note score: [NOT GIVEN] fields cost Honest records; any critical problem makes it RED", () => {
  const withBlanks = goodNote.replace("Payment plan agreed, reference CT-1234, first payment 1 Dec.", "[NOT GIVEN]").replace("council-letter.jpg (saved to Proofs)", "[NOT GIVEN]");
  const a = scoreNote(ai19, withBlanks, { words: "I feel better now it is sorted.", proof: "council-letter.jpg", steps: [{ text: "Pay first £10" }] });
  assert.equal(a.scores.honestRecords, 2);
  assert.match(a.capped.join(), /2 fields left as \[NOT GIVEN\]/);
  const b = scoreNote(ai19, goodNote, { words: "x", proof: "council-letter.jpg", steps: [{ text: "Pay" }] }, ["The note quotes words the resident did not say."]);
  assert.equal(b.total, 19);
  assert.equal(b.rag, "RED");
});

test("Audits list: says why an audit is RED, and the top reason for AMBER", async () => {
  const { auditReason } = await import("./public/auditview.js");
  const scores = { riskAssessed: { score: 2 }, personCentred: { score: 3 }, supportDelivered: { score: 1 }, outcomeBased: { score: 3 }, honestRecords: { score: 3 } };
  assert.equal(auditReason({ rag: "RED", total: 12, autoRed: ["No records for 59 days"], scores }), "Auto RED: no records for 59 days");
  assert.equal(auditReason({ rag: "AMBER", total: 12, autoRed: [], scores, findings: [{ severity: "Medium", title: "Late" }, { severity: "High", title: "Money scored 7 with no plan" }] }), "Top reason: High: money scored 7 with no plan");
  assert.equal(auditReason({ rag: "AMBER", total: 12, autoRed: [], scores }), "Top reason: lowest area Support delivered 1/4");
  assert.match(auditReason({ rag: "RED", total: 8, autoRed: [], scores }), /^Score under 10/);
  assert.equal(auditReason({ rag: "GREEN", total: 17, autoRed: [] }), "");
});

test("a note can't be GREEN while a risk scored 5 or more has no plan, and it says which", () => {
  const ai = { scores: { riskAssessed: 4, personCentred: 4, supportDelivered: 4, outcomeBased: 4, honestRecords: 4 }, fixBeforeApproval: [] }, say = 'Rang the GP. Booked a visit. Sorted the letter. "Better now."', facts = { words: "Better now.", proof: "letter.jpg", steps: [{ text: "x" }] };
  const none = scoreNote(ai, say, { ...facts, risks: [{ name: "Mental health", score: 8, plan: null }, { name: "Money", score: 4 }] });
  assert.deepEqual([none.scores.riskAssessed, none.total, none.rag, none.noPlan], [2, 18, "AMBER", ["Mental health"]]);
  assert.equal(scoreNote(ai, say, { ...facts, risks: [{ name: "Mental health", score: 8, plan: "2026-12-01" }] }).rag, "GREEN");
});
