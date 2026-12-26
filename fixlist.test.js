import test from "node:test";
import assert from "node:assert/strict";
import { gatherProblems, vagueOutcome } from "./public/fixlist.js";
import { checkChange, quotesIn } from "./public/aicore.js";

process.env.MOCK_AI = "1"; // no API key, no real Claude calls
const { ask } = await import("./ai.js");

// A draft with every kind of gap the worker test left: no proof, vague outcome, a suggested step with no who, flags, audit fixes.
const input = { safeguarding: "none", start: "10:00", duration: "45 minutes", location: "His flat", present: "Robin and Jo", presented: ["Settled"], risks: ["Money and rent"],
  summary: `We discussed his budget. ${"We went through each bill on his phone together. ".repeat(6)}`, timeOn: [{ what: "Budget", mins: 10 }], residentDid: "Logged in to his bank app himself and read the balance.", words: "I'll try", outcome: "Discussed money, could help.", barriers: "None", nextSteps: [] };
const note = { sections: [], rmsDetails: "Full details of the session. ".repeat(40) };
const draft = (over = {}) => ({ input, note,
  suggested: [{ text: "Check the rent account", due: "2026-12-16", who: "", status: "suggested", basis: "Discussed money" }],
  audit: { total: 13, rag: "AMBER", fixBeforeApproval: ["Add proof (a photo of the receipt or letter) so this is more than talk.", "Say what came out of it as a result you can check.", "Link it to the support plan goal."] }, ...over });
const flag = (id, type, text, reason = "Because.") => ({ id, noteId: "draft", status: "open", type, text, reason });
const FLAGS = [flag("t1", "tip", "discussed"), flag("c1", "compliance", "", "Mental health is scored 5/10 but this note does not mention it."), flag("s1", "safeguarding", "scared to go home"), { ...flag("x", "tip", "old"), status: "resolved" }, { ...flag("y", "tip", "signed"), noteId: "n1" }];

test("fix list: one list, most important first, each with one kind of fix", () => {
  const list = gatherProblems(draft(), FLAGS, "Robin");
  assert.deepEqual(list.map((x) => [x.key, x.act]), [["s1", "ask"], ["sug0", "suggest"], ["outcome", "ask"], ["proof", "ask"], ["c1", "ask"], ["audit:Link it to the support plan goal.", "ai"], ["t1", "ai"]]);
  assert.deepEqual(list.filter((x) => x.must).map((x) => x.key), ["s1", "sug0"]);
  assert.match(list.find((x) => x.key === "outcome").ask, /What changed for Robin/);
  assert.match(list.find((x) => x.key === "sug0").fix, /who does it/);
  assert.equal(list.find((x) => x.key === "t1").fixText, "discussed"); // the flagged words go to the AI so it fixes only those
});

test("fix list: a safeguarding must-fix is cleared by answering what it asks, never by AI rewording", () => {
  const sg = gatherProblems(draft(), FLAGS, "Robin")[0];
  assert.deepEqual([sg.key, sg.act, sg.answer, sg.flagId, sg.must], ["s1", "ask", "safeguarding", "s1", true]);
  assert.match(sg.ask, /Who did you tell, and when\? Is Robin safe now\?/);
  assert.match(sg.ask, /What happens next, and who checks on them\? Does Robin know you told someone\?/);
  assert.equal(sg.sent, undefined);
  // A concern sent in the app on the session day can be counted with one tap.
  const concern = { id: "c9", noteId: "concern", source: "concern", type: "safeguarding", status: "open", by: "Jo Bloggs", at: "2026-12-13T15:10:00.000Z", text: "bruise" };
  const withSent = gatherProblems(draft({ input: { ...input, date: "2026-12-13" } }), [...FLAGS, concern], "Robin");
  assert.equal(withSent[0].sent, concern);
  assert.ok(!withSent.some((x) => x.key === "c9")); // the concern itself is not a must-fix on the draft
});

test("fix list: audit fixes already said in plain words are not listed twice", () => {
  const list = gatherProblems(draft(), [], "Robin");
  assert.equal(list.filter((x) => /proof/i.test(x.what)).length, 1);
  assert.equal(list.filter((x) => /came out of it/i.test(x.what)).length, 1);
});

test("fix list: a RED audit fix must be done before signing", () => {
  const list = gatherProblems(draft({ suggested: [], audit: { total: 8, rag: "RED", fixBeforeApproval: ["Remove the sentence copied from an earlier note."] }, input: { ...input, proof: "Screenshot", outcome: "Registered for the course by 31 Dec", nextSteps: [{ text: "Call", due: "2026-12-16", who: "Jo" }] } }));
  assert.deepEqual(list.map((x) => [x.key, x.must]), [["audit:Remove the sentence copied from an earlier note.", true]]);
});

test("fix list: a RED copied sentence that mentions proof still shows, even with no proof saved", () => {
  const copied = 'This sentence is the same as an earlier note: "No proof was saved for this session". Add what was different about today, then write the note again.';
  const list = gatherProblems(draft({ suggested: [], audit: { total: 8, rag: "RED", fixBeforeApproval: [copied, "Add proof (a photo of the receipt or letter) so this is more than talk."] }, input: { ...input, outcome: "Registered for the course by 31 Dec", nextSteps: [{ text: "Call", due: "2026-12-16", who: "Jo" }] } }));
  assert.ok(list.some((x) => x.key === `audit:${copied}` && x.must));
  assert.equal(list.filter((x) => /proof/i.test(x.what) && !x.must).length, 1); // the plain "No proof saved" row, once
});

test("fix list: no next step left after removing suggestions sends the worker to add one", () => {
  const list = gatherProblems(draft({ suggested: [{ text: "x", status: "removed" }] }));
  assert.deepEqual(list[0], { ...list[0], key: "sign", act: "add", step: "next", must: true });
});

test("fix list: too few words about what you did is asked for right there, not sent back", () => {
  const list = gatherProblems(draft({ suggested: [], input: { ...input, summary: "Rent.", proof: "x", outcome: "Paid £20", nextSteps: [{ text: "Call", due: "2026-12-16", who: "Jo" }] } }));
  assert.deepEqual([list[0].key, list[0].act, list[0].answer, list[0].must], ["sign", "ask", "did", true]);
});

test("fix list: nothing left means ready to sign", () => {
  const good = { ...input, proof: "Screenshot of the rent account", outcome: "Paid £20 off the arrears by 12 Dec", nextSteps: [{ text: "Check the account", due: "2026-12-16", who: "Robin" }] };
  assert.deepEqual(gatherProblems({ input: good, note, suggested: [], audit: { total: 17, rag: "GREEN", fixBeforeApproval: [] } }, FLAGS.slice(3)), []);
  assert.equal(vagueOutcome("Paid £20 off the arrears"), false);
  assert.equal(vagueOutcome("Talked about money"), true);
});

test("Fix with AI never adds facts and keeps the resident's words exactly", async () => {
  const sections = [{ heading: "What we did", text: "We discussed his budget and talked about the arrears letter." }, { heading: "What changed", text: 'Robin said: "I\'ll try to keep on top of it"' }];
  const sources = `${JSON.stringify(input)}\n${sections.map((s) => s.text).join("\n")}`;
  const ctx = (instruction, fix = "") => `LOCKED: no\nINSTRUCTION: ${instruction}\n${fix ? `FIX TEXT: ${fix}\n` : ""}SECTIONS: ${JSON.stringify(sections)}`;
  const runs = await Promise.all([ask("EDIT", ctx("Fix this flag: Reads as talk only", "We discussed his budget")), ask("EDIT", ctx("Link it to the support plan goal."))]);
  const changes = runs.flatMap((x) => x.changes).map((c) => ({ ...c, ...checkChange({ sectionText: sections.find((s) => s.heading === c.section).text, before: c.before, after: c.after }, sources) }));
  assert.ok(changes.some((c) => c.ok), "at least one fix is offered");
  assert.ok(changes.some((c) => !c.ok && /resident's own words/.test(c.reason)), "the mock's tidied quote is blocked");
  for (const c of changes.filter((x) => x.ok)) {
    const sec = sections.find((s) => s.heading === c.section).text, next = sec.replace(c.before, c.after);
    for (const q of quotesIn(sec)) assert.ok(quotesIn(next).includes(q), `quote kept: ${q}`);
    assert.doesNotMatch(c.after.replace(c.before, ""), /\d/, "no new numbers or dates");
  }
  // The worker's own edit is held to the same checks.
  assert.match(checkChange({ sectionText: sections[0].text, before: "We discussed his budget", after: "We set a budget of £120" }, sources).reason, /number or date/);
  assert.match(checkChange({ sectionText: sections[1].text, before: '"I\'ll try to keep on top of it"', after: '"I will keep on top of it"' }, sources).reason, /own words/);
});

test("a pattern flag the worker said is not needed stays gone after the next fix", async () => {
  const { aiRoutes } = await import("./airoutes.js");
  const st = {}, r = { id: "robin", name: "Robin Placeholder", risks: [{ name: "Mental health", score: 5 }] };
  const { refreshPattern } = aiRoutes({ routes: {}, residents: [r], store: {}, state: (id) => (st[id] ??= {}), save() {}, allNotes: () => [], allProofs: () => [], context: () => "", bad: (m) => { throw new Error(m); }, ask, todayIso: () => "2026-12-10" });
  const d = { input: { proof: "x" }, note: { sections: [{ heading: "What we did", text: "We discussed rent." }], nextStep: "", crmSummary: "" } };
  refreshPattern(r, d);
  const risk = st.robin.flags.find((f) => f.rule === "risk-not-addressed");
  assert.ok(risk);
  risk.status = "resolved"; // what POST /api/flags/resolve does
  d.note.sections[0].text = "We went through the rent account.";
  refreshPattern(r, d);
  assert.deepEqual(st.robin.flags.filter((f) => f.rule === "risk-not-addressed").map((f) => f.status), ["resolved"]);
});

// The three cards from Alex's session: each asks what fits its problem, and progress is not a worry.
const ALEX = [flag("w1", "wellbeing", "nothing much still same as bast", "Alex sounds low and mental health is scored 6."),
  flag("a1", "accuracy", "Alex seemed settled.", "This sits oddly with Alex being tired.")];
test("fix list: low mood asks what was done and about crisis numbers, not who was told", () => {
  const x = gatherProblems(draft(), ALEX, "Alex").find((x) => x.key === "w1");
  assert.deepEqual([x.act, x.answer, x.must], ["ask", "safeguarding", true]);
  assert.match(x.ask, /What did you do about how Alex is feeling\? Do they know the crisis numbers\?/);
  assert.doesNotMatch(x.why, /who was told/);
  // the same words also caught as a real worry: the worry question wins
  const both = gatherProblems(draft(), [...ALEX, flag("s2", "safeguarding", "nothing much still same as bast")], "Alex").find((x) => x.key === "w1");
  assert.match(both.ask, /Who did you tell, and when\? Is Alex safe now\?/);
  assert.equal(both.members.length, 2);
});
test("fix list: a mismatch is fixed in the note, not asked as a worry", () => {
  const x = gatherProblems(draft(), ALEX, "Alex").find((x) => x.key === "a1");
  assert.deepEqual([x.act, x.must, x.fixText], ["ai", true, "Alex seemed settled."]);
  assert.match(x.why, /How did Alex really seem\?/);
  assert.ok(!x.ask);
});
test("fix list and AI flags: progress the resident made is not flagged", async () => {
  const progress = "i am learning to buy food from the store and have less takeaways";
  const { flags } = await ask("FLAGS", `CODE FLAGS:\nnone\nDRAFT NOTE:\nAlex was tired. Alex said "nothing much still same as bast". Alex seemed settled. Alex said "${progress}".`);
  assert.ok(!flags.some((f) => progress.includes(f.quote) || f.quote.includes("takeaways")));
  assert.deepEqual(flags.map((f) => [f.type, f.quote]), [["wellbeing", "nothing much"], ["accuracy", "Alex seemed settled."]]);
  assert.ok(!gatherProblems(draft(), flags.map((f, n) => flag(`m${n}`, f.type, f.quote, f.reason)), "Alex").some((x) => /takeaways/.test(x.what)));
});

test("a worry already sent: the resident's 'no' answers join it and one answer covers them; another danger stays its own; a missing risk plan links to where it is written", () => {
  const f = (id, text) => ({ id, noteId: "draft", status: "open", type: "safeguarding", reason: "Safeguarding word", text, line: text });
  const sent = { id: "c", noteId: "concern", source: "concern", type: "safeguarding", status: "open", at: "2026-12-13T14:07:00.000Z", text: "go home" };
  const d = { input: { date: "2026-12-13", safeguarding: "concern" }, note: { sections: [], rmsDetails: "" }, suggested: [], audit: { rag: "AMBER", total: 14, fixBeforeApproval: [], noPlan: ["Isolation"] } };
  const flags = [f("a", "I do not think of hurting myself."), f("b", "He told me to go home and shoved me."), f("e", "No threats to harm."), f("g", "My cousin takes my bank card.")];
  const worries = gatherProblems(d, [...flags, sent], "Yusuf").filter((x) => x.worry);
  assert.equal(worries.length, 2);
  assert.match(worries[0].what, /shoved me.*hurting myself.*No threats/s); // nothing hidden: every line is still shown
  assert.equal(gatherProblems(d, flags, "Yusuf").filter((x) => x.worry).length, 4); // not sent yet: each one is asked
  const plan = gatherProblems(d, [], "Yusuf").find((x) => x.key === "plan:Isolation");
  assert.deepEqual([plan.act, plan.must], ["link", false]);
});
