import test from "node:test";
import assert from "node:assert/strict";
import { AREAS, FOLLOW_UPS, deeperOf, depthOf, concern, flagged, unrated, answerList, answersText, checkDraft, signProblems, toAssessment, cleanForms, NOT_ASKED, highRisks, unquote } from "./public/riskq.js";

process.env.MOCK_AI = "1";
const { ask } = await import("./ai.js");

// Fictional answers: money flagged with their words, mental health flagged, everything else rated 1.
const answers = () => {
  const screen = Object.fromEntries(AREAS.map((a) => [a.id, { rating: 1 }]));
  screen.money = { q: { debt: 2, short: 2, bank: 0 }, rating: 7, words: "I owe the gas people about 300 quid. I want to sort it out before Christmas." };
  screen.mental = { q: { low: 1 }, rating: 3, words: "I get down in winter." };
  return { screen, deep: { money: { a: { helps: "Writing a list of bills with someone", what: "Bills pile up" }, extra: [{ q: "When did the debt start?", a: "In the summer" }] } } };
};

test("the question data: every area the task names, 2 to 4 questions each, ids unique, the first answer means no concern", () => {
  assert.deepEqual(AREAS.map((a) => a.id), ["mental", "physical", "drugs", "money", "benefits", "housing", "offending", "safeguarding", "selfharm", "isolation", "work", "living", "immigration"]);
  assert.equal(new Set(AREAS.map((a) => a.id)).size, AREAS.length);
  for (const a of AREAS) {
    assert.ok(a.questions.length >= 2 && a.questions.length <= 4, a.id);
    assert.equal(new Set(a.questions.map((q) => q.id)).size, a.questions.length, a.id);
    for (const q of a.questions) { assert.ok(q.options.length >= 2, q.id); assert.ok(!["words", "rating", "more"].includes(q.id) && !/^(x|d)\d/.test(q.id), `${q.id} clashes with an answer id`); }
    assert.ok(a.deeper.length >= 1);
    // three set follow-ups for every flagged area: what and how often, triggers and what helps, who else and past support
    assert.deepEqual(deeperOf(a).map(([k]) => k), ["d0", "d1", "what", "triggers", "who"].slice(2 - a.deeper.length));
  }
  // Safety questions are always asked.
  assert.ok(AREAS.find((a) => a.id === "selfharm").questions.some((q) => /ending their life/.test(q.text)));
  assert.ok(AREAS.find((a) => a.id === "safeguarding").questions.some((q) => /unsafe/.test(q.text)));
});

test("yes or a rating above 1 flags an area; every area must be rated", () => {
  const money = AREAS.find((a) => a.id === "money");
  assert.equal(concern(money, {}), false);
  assert.equal(concern(money, { q: { debt: 0 }, rating: 1 }), false);
  assert.equal(concern(money, { q: { debt: 1 } }), true);
  assert.equal(concern(money, { rating: 2 }), true);
  assert.deepEqual(flagged(answers()).map((a) => a.id), ["mental", "money"]);
  assert.equal(unrated({}).length, AREAS.length);
  assert.deepEqual(unrated(answers()), []);
  assert.equal(unrated({ screen: { ...answers().screen, drugs: { rating: 11 } } })[0].id, "drugs");
});

test("phase 2 scales by risk: full for 5+, 'Yes, now' or safety areas, short for the rest, more when asked", () => {
  const [money, selfharm] = ["money", "selfharm"].map((id) => AREAS.find((a) => a.id === id));
  assert.equal(depthOf(money, { rating: 1 }), "none");
  assert.equal(depthOf(money, { rating: 3, q: { debt: 1 } }), "light");
  assert.equal(depthOf(money, { rating: 3 }, true), "full");
  assert.equal(depthOf(money, { rating: 5 }), "full");
  assert.equal(depthOf(money, { rating: 2, q: { debt: 2 } }), "full");
  assert.equal(depthOf(selfharm, { rating: 2 }), "full");
  // Boxes for 5 flagged areas (4 rated 3, 1 rated 7): was 10 each (2 area + 6 follow-ups + up to 2 suggested... + words), now 2 or 7.
  const areas = AREAS.slice(0, 5), boxes = (depth) => (depth === "full" ? 2 + FOLLOW_UPS.length + 1 + 1 : 2);
  assert.equal(areas.map((a, i) => boxes(depthOf(a, { rating: i ? 3 : 7 }))).reduce((x, y) => x + y), 15);
});

test("old drafts with the six follow-up answers still load and still count", () => {
  const ans = answers(); // money has the old "helps" answer
  ans.deep.money.a = { what: "Bills pile up", often: "Every month", helps: "A list of bills", past: "Citizens Advice once" };
  const list = answerList(ans);
  assert.equal(list.find((x) => x.id === "money.helps").question, "What helps?");
  assert.equal(list.find((x) => x.id === "money.often").answer, "Every month");
  assert.deepEqual(checkDraft({}, ans).risks.find((k) => k.area === "money").missing, [], "old answers cover what a plan needs");
});

test("a 5+ risk lists what its plan still needs as Not asked yet", () => {
  const ans = answers();
  ans.deep.money.a = { what: "Bills pile up" };
  assert.deepEqual(checkDraft({}, ans).risks.find((k) => k.area === "money").missing, ["what sets it off and what helps", "who is involved"]);
  assert.deepEqual(checkDraft({}, ans).risks.find((k) => k.area === "mental").missing, [], "only for 5+");
});

test("every answer gets an id; the resident's words are marked; the name is never sent", () => {
  const ans = { ...answers(), about: { name: "Zed Fictional" } }, list = answerList(ans);
  assert.ok(list.find((x) => x.id === "money.debt").answer === "Yes, now");
  assert.ok(list.find((x) => x.id === "money.words").words);
  assert.equal(list.find((x) => x.id === "money.x0").question, "When did the debt start?");
  assert.ok(!list.some((x) => x.id.startsWith("housing.helps")), "deeper answers only for flagged areas");
  assert.ok(!answersText(ans).includes("Zed"));
});

test("the draft: scores are the worker's ratings, lines without a real source become Not asked yet, quotes must be word for word", () => {
  const ai = {
    risks: [{ area: "money", why: "Owes gas money and runs short.", from: ["money.debt", "money.made-up"], plan: "Weekly bills list.", planFrom: ["money.helps"] },
      { area: "mental", why: "Has depression.", from: ["mental.nothing"], plan: "", planFrom: [] }],
    needs: [{ area: "money", text: "Help with the gas debt", from: ["money.debt"] }, { area: "money", text: "Invented need", from: [] }],
    goals: [{ area: "mental", text: "Feel better in winter", words: "I get down in winter.", from: ["mental.words"] },
      { area: "money", text: "Clear the gas debt", words: "I want to sort it out before Christmas.", from: ["money.words"] },
      { area: "money", text: "Get a job", words: "I want a job", from: ["money.words"] }],
  };
  ai.risks[0].score = 2; // the AI cannot set a score
  const f = checkDraft(ai, answers());
  const money = f.risks.find((k) => k.area === "money"), mental = f.risks.find((k) => k.area === "mental");
  assert.equal(f.risks.length, AREAS.length);
  assert.equal(money.score, 7);
  assert.deepEqual(money.from, ["money.debt"]);
  assert.equal(money.plan, "Weekly bills list.");
  assert.equal(mental.why, NOT_ASKED, "no real source: not made up");
  assert.equal(f.risks.find((k) => k.area === "drugs").why, "No concerns at screening.");
  assert.deepEqual(f.needs.map((n) => `${n.area}:${n.text}`), ["mental:Not asked yet", "money:Help with the gas debt"]);
  assert.equal(f.goals[0].area, "money", "highest risk first");
  assert.equal(f.goals[0].words, "I want to sort it out before Christmas.");
  const job = f.goals.find((g) => g.text === "Get a job");
  assert.equal(job.words, "");
  assert.match(job.warn, /word for word/);
  assert.match(checkDraft({ risks: [{ area: "money", why: 'They said "I am fine".', from: ["money.debt"] }] }, answers()).risks.find((k) => k.area === "money").warn, /did not say/);
});

test("signing needs a 1-10 score everywhere, a plan for every 5+ and a goal", () => {
  const f = checkDraft({}, answers());
  const p = signProblems(f);
  assert.ok(p.some((x) => /Money and debt is scored 7/.test(x)));
  assert.ok(p.some((x) => /at least one goal/.test(x)));
  f.risks.find((k) => k.area === "money").plan = "Bills list each Monday with the worker.";
  f.goals.push({ area: "money", name: "Money and debt", text: "Clear the gas debt", from: [] });
  assert.deepEqual(signProblems(f), []);
  f.risks[0].score = 0;
  assert.match(signProblems(f)[0], /from 1 to 10/);
});

test("signed forms become the same shape the uploaded-forms path saves", () => {
  const f = checkDraft({ needs: [{ area: "money", text: "Help with the gas debt", from: ["money.debt"] }] }, answers());
  f.risks.find((k) => k.area === "money").plan = "Bills list each Monday.";
  f.goals.push({ area: "money", name: "Money and debt", text: "Clear the gas debt", words: "I want to sort it out before Christmas.", from: ["money.words"] });
  const a = toAssessment(f, { date: "2026-12-12", by: "Sam Worker" });
  assert.equal(a.riskForm, true);
  assert.deepEqual(a.files, []);
  assert.deepEqual(a.risks.find((k) => k.name === "Money and debt"), { name: "Money and debt", score: 7, plan: "2026-12-12", planText: "Bills list each Monday." });
  assert.deepEqual(a.risks.find((k) => k.name === "Drugs and alcohol"), { name: "Drugs and alcohol", score: 1, plan: null, planText: "" });
  assert.deepEqual(a.goals, [{ text: "Clear the gas debt", risk: "Money and debt", words: "I want to sort it out before Christmas." }]);
  assert.equal(a.needs, "Money and debt: Help with the gas debt");
  assert.equal(a.guided.by, "Sam Worker");
});

test("what the browser sends to sign is rebuilt from the fixed areas; quotes they never said are dropped", () => {
  const f = cleanForms({ risks: [{ area: "money", score: "7", plan: "x" }, { area: "hacked", score: 9 }], goals: [{ area: "money", text: "Clear it", words: "I never said this" }, { area: "nope", text: "x" }] }, answers());
  assert.equal(f.risks.length, AREAS.length);
  assert.equal(f.risks.find((k) => k.area === "money").score, 7);
  assert.ok(!f.risks.some((k) => k.area === "hacked"));
  assert.deepEqual(f.goals.map((g) => [g.text, g.words]), [["Clear it", ""]]);
});

test("demo mode: extra questions and a draft that passes the code checks", async () => {
  const ans = answers(), list = flagged(ans), ctx = `FLAGGED: ${list.map((a) => `${a.id} = ${a.name}`).join(", ")}\nANSWERS:\n${answersText(ans)}`;
  const q = await ask("RISKQ", ctx);
  assert.ok(q.questions.length && q.questions.every((x) => ["mental", "money"].includes(x.area)));
  const f = checkDraft(await ask("RISKDRAFT", ctx), ans);
  const money = f.risks.find((k) => k.area === "money");
  assert.notEqual(money.why, NOT_ASKED);
  assert.match(money.plan, /Writing a list of bills/);
  assert.equal(f.goals[0].words, "I owe the gas people about 300 quid.");
  assert.ok(f.goals.every((g) => !g.warn));
});

test("every 5+ risk, highest first, is named for the AI and gets a goal row, and signing needs a goal for each", () => {
  const ans = answers();
  ans.screen.isolation = { q: { alone: 2 }, rating: 9 };
  assert.deepEqual(highRisks(ans).map((a) => [a.id, a.score]), [["isolation", 9], ["money", 7]]);
  const f = checkDraft({ goals: [{ area: "money", text: "Clear the gas debt", words: "", from: ["money.words"] }] }, ans);
  assert.deepEqual(f.goals.map((g) => [g.area, g.text]), [["isolation", ""], ["money", "Clear the gas debt"]]); // empty row for the highest, marked
  assert.match(f.goals[0].warn, /Scored 9: add a goal/);
  assert.ok(signProblems(f).some((x) => /Social isolation is scored 9: add at least one goal/.test(x)));
  f.goals[0].text = "Go out once a week";
  assert.ok(!signProblems(f).some((x) => /add at least one goal/.test(x)));
});

test("quotes the worker typed round the resident's words are not doubled", () => {
  assert.equal(unquote('"Talking to my sister helps."'), "Talking to my sister helps.");
  assert.equal(unquote("“I'm fine”"), "I'm fine");
  assert.equal(unquote("I said 'no'"), "I said 'no'"); // only quotes round the whole answer come off
  assert.equal(unquote('"Yes" she said, "fine"'), '"Yes" she said, "fine"');
  const ans = answers();
  ans.screen.money.words = '"I want to sort it out"';
  assert.ok(answersText(ans).includes('"I want to sort it out" (RESIDENT\'S OWN WORDS'));
});
