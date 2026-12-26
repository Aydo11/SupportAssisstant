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

test("full note over the word cap: one more try to cut it; never a longer one, never more than two calls", async () => {
  const { writeNote } = await import("./ai.js");
  const words = (n) => Array(n).fill("w").join(" ");
  const run = async (first, second) => { const asked = []; const note = await writeNote("IN", 350, async (_, ctx) => (asked.push(ctx), { rmsDetails: words(asked.length === 1 ? first : second) })); return { n: note.rmsDetails.split(" ").length, asked }; };
  assert.deepEqual((await run(340, 0)).asked, ["IN"]); // within the cap: one call
  const cut = await run(378, 330);
  assert.equal(cut.n, 330);
  assert.match(cut.asked[1], /TOO LONG: your rmsDetails had 378 words[\s\S]*at most 350 words/);
  assert.equal((await run(378, 400)).n, 378); // the retry came back longer: keep the first
});

test("file audit JSON read from text is checked against the schema", async () => {
  const { readJson } = await import("./ai.js");
  const z = await import("zod/v4");
  const s = z.object({ headline: z.string(), rag: z.enum(["GREEN", "RED"]) });
  assert.deepEqual(readJson('```json\n{"headline":"ok","rag":"RED"}\n```', s), { headline: "ok", rag: "RED" });
  assert.deepEqual(readJson('Here it is: {"headline":"ok","rag":"GREEN"}', s), { headline: "ok", rag: "GREEN" });
  assert.throws(() => readJson('{"headline":"ok","rag":"PINK"}', s), /came back muddled/);
  assert.throws(() => readJson("no json here", s), /came back muddled/);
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
  const input = `RESIDENT: Alex Sample, 34.\nLAST NOTES:\n2026-12-03 (Jo): Alex said: "old words"; Next step: Check it, by 2026-12-08, Jo.\nSESSION: 45 minutes (10:00 to 10:45), In person. Worker: Jo Bloggs.\nQ1: Did it last?\nRESIDENT ANSWER (as typed): yes\nWORKER SUMMARY:\nChecked the budget against the bank app together\nSESSION DATE: 2026-12-10\nRISKS WORKED ON (risk assessment): Money and rent (risk score 7)\nSUPPORT PLAN GOALS WORKED ON: Maintain tenancy\nRESIDENT'S OWN WORDS (quote exactly): "I had twelve quid left on Friday"\nFOLLOW-UP FROM LAST TIME: Check the budget: done, lasted the week\nPROOF SAVED: rent-payment.jpg\nWHAT CAME OUT OF IT (worker): Rent paid on time on Mon 7 Dec\nAGREED NEXT STEPS: Set up a standing order by 2026-12-17, Alex and Jo`;
  const note = await ask("WRITE", input);
  assert.deepEqual(rmsProblems(note.rmsDetails, { answers: ["I had twelve quid left on Friday", "yes"], sources: input }), []);
  for (const bit of ["Money and rent (risk score 7)", "maintain tenancy", "Rent paid on time", '"I had twelve quid left on Friday"', "rent-payment.jpg", "Set up a standing order", "17 December 2026", "Alex and Jo"])
    assert.ok(note.rmsDetails.includes(bit), bit);
  assert.ok(note.rmsDetails.split("\n\n").length >= 4);
});

test("no lower risk score or 'better' is suggested for a visit where a worry was raised", async () => {
  const { holdLower } = await import("./ai.js");
  const a = { by: "AI", result: { worked: [{ area: "Mental health", moved: "better" }], journey: [{ risk: "Mental health", now: 8, suggested: 7, why: "x" }, { risk: "Money", now: 5, suggested: 6, why: "y" }] } };
  assert.equal(holdLower(a, { safeguarding: "none" }), a);
  const h = holdLower(a, { safeguarding: "concern" }).result;
  assert.deepEqual([h.worked[0].moved, h.journey[0].suggested, h.journey[1].suggested], ["unclear", 8, 6]);
  assert.match(h.concerns[0].text, /worry was raised/);
  assert.equal(holdLower({ failed: true }, { safeguarding: "concern" }).failed, true);
});

test("demo WRITE suggests next steps only from this session's words, with dates marked to confirm", async () => {
  const { checkSuggestions } = await import("./public/timeline.js");
  const ctx = `RESIDENT: Alex Sample\nSESSION: 30 minutes, In person. Worker: Priya Shah.\nRESIDENT'S OWN WORDS (quote exactly): "I feel calmer about rent"\nWHAT CAME OUT OF IT (worker): Budget sheet agreed\nPROOF SAVED: none`;
  const note = await ask("WRITE", ctx);
  const sug = checkSuggestions(note.suggestedSteps, { sources: "Budget sheet agreed\nI feel calmer about rent", nextSession: "2026-12-17" });
  assert.equal(sug.length, 2);
  assert.ok(sug.every((x) => x.dateSuggested && x.due === "2026-12-17" && x.status === "suggested"));
  assert.equal(sug[0].who, "Priya Shah");
});

test("Elaborate: quotes stay word for word, no new dates or numbers; the demo rewrite passes and asks for gaps", async () => {
  const { checkElaborate } = await import("./public/aicore.js");
  const typed = 'paid rent w/ Alex; said "I did it myself"';
  assert.equal(checkElaborate(typed, 'Paid the rent with Alex. He said "I did it myself."').ok, false); // quote changed (full stop moved inside)
  assert.equal(checkElaborate(typed, 'Paid the rent with Alex. He said "I did it myself".').ok, true);
  assert.match(checkElaborate(typed, 'Paid the rent with Alex on 14 Dec. He said "I did it myself".').reason, /number or date \(14\)/);
  assert.match(checkElaborate(typed, 'Paid the rent with Alex on Friday. He said "I did it myself".').reason, /"Friday"/);
  assert.match(checkElaborate(typed, 'Paid the rent. He said "I did it myself" and "thanks".').reason, /Adds a quote/);
  const mock = await ask("ELABORATE", `RESIDENT: Alex Sample\nKIND: answer\nLABEL: Did the budget last?\nNOTES:\n${typed}`);
  assert.equal(mock.text, 'Paid rent with Alex. Said "I did it myself".'); // a full stop after the quote, never inside it
  assert.equal(checkElaborate(typed, mock.text).ok, true);
  const vague = await ask("ELABORATE", "RESIDENT: Alex Sample\nKIND: outcome\nLABEL: What came out of it\nNOTES:\ncould help his CV");
  assert.equal(vague.questions.length, 2); // asks what changed and when, instead of guessing
});

test("Elaborate never pads: stock filler and repeated sentences are rejected; short notes get questions", async () => {
  const { checkElaborate } = await import("./public/aicore.js");
  const typed = "went through budget; rent paid";
  assert.match(checkElaborate(typed, "We went through the budget. Rent was paid. It was a productive session.").reason, /stock wording \("productive session"\)/);
  assert.match(checkElaborate(typed, "We went through the budget. There was positive engagement.").reason, /stock wording/);
  assert.equal(checkElaborate("positive engagement, rent paid", "There was positive engagement and the rent was paid.").ok, true); // the worker's own words are allowed
  assert.match(checkElaborate(typed, "We went through the budget together. We went through the budget together.").reason, /same sentence twice/);
  const asks = checkElaborate("stays in room, doesnt eat, stops answering phone", "• Did Alex say any of this in their own words?\n• How long has this been going on?");
  assert.equal(asks.ok, false); // only questions came back: never offered as the answer
  assert.deepEqual(asks.asks, ["Did Alex say any of this in their own words?", "How long has this been going on?"]);
  assert.match(checkElaborate(typed, "We went through the budget together carefully.", ["Rent first. We went through the budget together carefully."]).reason, /earlier note/);
  const short = await ask("ELABORATE", `RESIDENT: Alex Sample\nKIND: did\nLABEL: What you did\nTARGET WORDS: 80 to 150 (typed so far: 5). Never pad.\nNOTES:\n${typed}`);
  assert.deepEqual(short.questions, ["What did you do first, and what came next?", "What did Alex say about it, in their words?"]); // 1 or 2, facts only
  assert.ok(short.text.split(/\s+/).length < 10); // no padding towards 80
});

test("Elaborate may use SESSION FACTS: their dates, numbers and quotes count, anything else is still rejected", async () => {
  const { checkElaborate } = await import("./public/aicore.js");
  const typed = "went through budget, rang council", facts = '- Linked risk: Money and debt (8/10)\n- Last time\'s agreed step (Tue 8 Dec): ring the council\n- Their words (exact): "I want it sorted"';
  assert.equal(checkElaborate(typed, 'We went through the budget and rang the council, following the step agreed on Tue 8 Dec. This links to the Money and debt risk (8/10). Alex said "I want it sorted".', [], facts).ok, true);
  assert.match(checkElaborate(typed, "We rang the council on 9 Dec.", [], facts).reason, /number or date \(9\)/); // in no fact
  assert.match(checkElaborate(typed, "We rang the council on Friday.", [], facts).reason, /"Friday"/);
  assert.match(checkElaborate(typed, 'Alex said "sort it out".', [], facts).reason, /Adds a quote/);
  assert.match(checkElaborate(typed, "We rang the council (8/10).").reason, /number or date/); // without the facts, 8 is new
  assert.match(checkElaborate(typed, "What did Alex say? We rang the council.", [], facts).reason, /question/); // questions never go in the text
});

test("Elaborate length targets per box", async () => {
  const { elabWords, elabInput } = await import("./public/aicore.js");
  assert.deepEqual(elabWords("did"), [80, 150]);
  for (const k of ["outcome", "answer", "resident", "seemed", "home", "barriers", "followup", "risk"]) assert.deepEqual(elabWords(k), [40, 80]);
  assert.match(elabInput({ kind: "did", text: "rang council" }).input, /^TARGET WORDS: 80 to 150 \(typed so far: 2\)/m);
  assert.match(elabInput({ kind: "risk", text: "x" }).input, /^TARGET WORDS: 40 to 80/m);
});

test("Elaborate writes out only the box's own words: a sentence from the plan or last time is taken out by code (worker test)", async () => {
  const { stripAdded, checkElaborate } = await import("./public/aicore.js");
  const typed = "saw robin in his room about 40 min, we did his bank stuff and rang the job centre", known = `Robin Placeholder\n${typed}`;
  const ai = "We saw Robin in his room for about 40 minutes. We did his bank tasks together and rang the Job Centre. Today's focus was Rent paid on a set day. This followed on from the step agreed last time: keep going with work and training. This links to the Money and rent risk (4/10) on the plan. Picked from the plan: This week on the plan (this week on the plan).";
  const s = stripAdded(ai, known);
  assert.equal(s.text, "We saw Robin in his room for about 40 minutes. We did his bank tasks together and rang the Job Centre.");
  assert.equal(s.removed.length, 4);
  for (const bad of ["focus", "followed on", "4/10", "Picked from the plan"]) assert.ok(!s.text.includes(bad), bad);
  assert.deepEqual(s.added, ["tasks"]); // shown to the worker to check before they tap Use this
  assert.equal(checkElaborate(typed, s.text, [], known).ok, true);
  // Quotes and the worker's own words pass untouched; a new service name is never kept.
  assert.deepEqual(stripAdded('Paid rent with Alex. Said "I did it myself".', 'Alex\npaid rent w/ Alex; said "I did it myself"').removed, []);
  assert.deepEqual(stripAdded("We rang the council. We looked at Citizens Advice.", "rang the council").removed, ["We looked at Citizens Advice."]);
});

test("Elaborate: the demo links session facts into a longer paragraph (guided risk only now), and an answered question is a fact next time", async () => {
  const { checkElaborate, elabInput, sessionFacts } = await import("./public/aicore.js");
  const r = { name: "Robin Example", risks: [{ name: "Money and debt", score: 8 }], goals: [{ text: "Pay rent on time", risk: "Money and debt" }],
    notes: [{ id: "n1", date: "2026-12-08", worker: "Jo", text: "Budget", nextSteps: [{ text: "Robin to ring the council about council tax", due: "2026-12-11" }], followUps: [], actions: [], risks: [] }], proofs: [] };
  const facts = sessionFacts({ r, prep: { mainFocus: "Money and debt (8)", whyThisFocus: "Robin chose.", questions: [] }, session: { date: "2026-12-13" },
    draft: { sum: "went through budget, rang council", outcome: "Payment plan set up", how: "In Person", "fu-s0": "done" }, week: { n: 3, title: "Budget check" }, kind: "did", text: "went through budget, rang council" });
  assert.match(facts, /^- Today's focus: Money and debt \(8\)$/m);
  assert.match(facts, /^- Linked risk: Money and debt \(8\/10\)$/m);
  assert.match(facts, /^- Plan goal: Pay rent on time$/m);
  assert.match(facts, /^- Plan week 3: Budget check$/m);
  assert.match(facts, /Last time's agreed step \(Tue 8 Dec\): Robin to ring the council about council tax\. Now: done/);
  assert.match(facts, /^- What came out of it: Payment plan set up$/m);
  assert.doesNotMatch(facts, /What you did together/); // the box being written is left out
  const typed = "went through budget, rang council", first = elabInput({ name: r.name, kind: "did", text: typed, facts });
  const one = await ask("ELABORATE", first.input);
  assert.ok(one.text.split(/\s+/).length > typed.split(/\s+/).length * 4, one.text); // fuller, from the facts
  assert.match(one.text, /Money and debt risk \(8\/10\)/);
  assert.equal(checkElaborate(typed, one.text, [], first.facts).ok, true);
  assert.ok(one.questions.length >= 1 && one.questions.length <= 2);
  const answers = [{ q: one.questions[0], a: "we rang the council together and set up 12 payments" }], next = elabInput({ name: r.name, kind: "did", text: typed, facts, answers });
  assert.match(next.facts, /Worker's answers to your questions:\n- What did you do first.* we rang the council together and set up 12 payments/);
  const two = await ask("ELABORATE", next.input);
  assert.match(two.text, /We rang the council together and set up 12 payments\./);
  assert.equal(checkElaborate(typed, two.text, [], next.facts).ok, true); // 12 is allowed: it came from the answer
  assert.ok(!two.questions.includes(answers[0].q)); // not asked again
});

test("demo reader types forms by their content, keeps the provider's code and the form's own score", async () => {
  const { pdf, FORMS } = await import("./scripts/fake-forms.js");
  const files = Object.entries(FORMS).filter(([n]) => n.startsWith("kit")).map(([name, lines]) => ({ name, type: "application/pdf", data: pdf(lines).toString("base64") }));
  const read = await ask("READDOCS", "NEW RESIDENT\nUploads, in order: kit-scan-1.pdf, kit-scan-2.pdf, kit-scan-3.pdf.", files);
  assert.deepEqual(read.documents.map((d) => [d.type, d.code]), [["risk", "WR-9"], ["plan", "WR-11"], ["needs", "WR-1"]]);
  assert.deepEqual(read.risks.map((k) => k.original), ["4/5", "3/5", "Low"]);
  assert.equal(read.personName, "Kit Demo");
  const sorted = await ask("SORT", "RESIDENTS: Kit Demo; Sam Example\nFILE NAME: kit-scan-2.pdf", [files[1]]);
  assert.deepEqual([sorted.folder, sorted.code, sorted.residentName], ["plan", "WR-11", "Kit Demo"]);
});

test("Elaborate never invents a feeling, a reaction or what someone said", async () => {
  const { checkElaborate } = await import("./public/aicore.js");
  const typed = "We rang the GP together. The GP told us that John has been accepted.";
  // The real AI's answer to this box: "John said he was happy with this" was never typed.
  const real = "We rang the GP together, and the GP told us that John has been accepted. John said he was happy with this. We then looked at his support plan to focus on money management.";
  assert.match(checkElaborate(typed, real).reason, /feeling or reaction \("happy"\)/);
  assert.match(checkElaborate("rang the GP, John accepted", "We rang the GP. John was accepted. He said it was a big step.").reason, /Reports what someone said/);
  assert.match(checkElaborate(typed, "We rang the GP together. John seemed relieved.").reason, /"seemed"|"relieved"/);
  assert.equal(checkElaborate(typed, "We rang the GP together, and the GP told us that John has been accepted. John was happy with this.", [], "Worker's answers to your questions:\n- How did John react? he was happy").ok, true); // the worker's answer
  assert.equal(checkElaborate('rang GP; John said "brilliant"', 'We rang the GP. John said "brilliant".').ok, true); // their quoted words
});

test("AI errors reach workers as plain sentences", async () => {
  const { plainAiError } = await import("./ai.js");
  assert.match(plainAiError({ status: 400, message: "400 Your credit balance is too low to access the Anthropic API." }), /needs more credit/);
  assert.match(plainAiError({ status: 529, message: "Overloaded" }), /busy/);
  assert.match(plainAiError({ status: 401, message: "invalid x-api-key" }), /not set up/);
  assert.doesNotMatch(plainAiError({ status: 400, message: "req_011 invalid_request_error" }), /req_|invalid_request/);
});

test("demo note turns task lists and focus labels into plain sentences", async () => {
  const { didWords, focusWords } = await import("./ai.js");
  assert.equal(didWords("- Checked last time's step: ring the GP. - Started on getting ID. - Agreed the next step."), "We checked last time's step: ring the GP, started on getting ID and agreed the next step.");
  assert.equal(didWords("We read the letter together."), "We read the letter together.");
  assert.equal(focusWords("Ring the GP together next week.. Picked from the plan and risks (Agreed last time); Jo kept it", "Dee"), "Today's focus was ring the GP together next week; it came from the support plan.");
  assert.equal(focusWords("Money. Dee chose it (the resident's choice)", "Dee"), "Today's focus was money; Dee chose it.");
});

test("a safeguarding concern is written as the worker recorded it: never 'followed the safeguarding procedure'", async () => {
  const { concernSent } = await import("./ai.js");
  const flags = [{ source: "concern", by: "Jo Bloggs", at: "2026-12-13T23:48:00.000Z", text: "bruise on his arm" }, { source: "ai", at: "2026-12-13T10:00:00.000Z" }];
  assert.equal(concernSent(flags, "2026-12-13"), " Sent to the manager in the app by Jo Bloggs at 23:48.");
  assert.equal(concernSent([{ ...flags.find((f) => f.source === "concern"), text: "Bruise on his arm" }], "2026-12-13", undefined, undefined, "Bruise on his arm."), " Sent to the manager in the app by Jo Bloggs at 23:48.");
  assert.match(concernSent([{ ...flags.find((f) => f.source === "concern"), text: "Bruise on his arm" }], "2026-12-13", undefined, undefined, "Bruise on his arm. He is not eating."), /First sent .* at 23:48\. Some of what is written here was added after that\.$/);
  assert.equal(concernSent(flags, "2026-12-12"), ""); // another day's concern says nothing about this session
  const ctx = `RESIDENT: Robin Placeholder\nSESSION: 30 minutes, In person. Worker: Jo Bloggs.\nABOUT THE VISIT: started 10:00, 30 minutes, in person, at his room. Who was there: Robin.\nSAFEGUARDING CHECK: CONCERN RAISED: bruise on his arm, seemed scared of his mate.${concernSent(flags, "2026-12-13")}\nRESIDENT'S OWN WORDS (quote exactly): "ok"\nPROOF SAVED: none`;
  const note = await ask("WRITE", ctx);
  assert.match(note.rmsDetails, /bruise on his arm, seemed scared of his mate/);
  assert.match(note.rmsDetails, /Sent to the manager in the app by Jo Bloggs/);
  assert.doesNotMatch(JSON.stringify(note), /followed the safeguarding procedure|No safeguarding concerns/);
});
