// The four practice games: Bills sort, Which letter is urgent?, Interview quick-fire and Cheap meal week (budget, running
// total, cheap swap). Scoring and the read-back summary, and that nothing reaches the note until the worker confirms it.
import test from "node:test";
import assert from "node:assert/strict";
import { MORE_FLOWS } from "./public/flows/index.js";
import { FLOWS, chooseFlow, stateOf, readBack, activityFill, goalsFor } from "./public/activity.js";
import { score, BILLS, LETTERS } from "./public/flows/sort-game.js";
import { QUESTIONS, tipsFor } from "./public/flows/interview.js";
import { cheapSwap, shopping } from "./public/flows/meal-week.js";

const F = Object.fromEntries(MORE_FLOWS.map((f) => [f.id, f]));
const ctx = { save() {}, addAction() {}, esc: (s) => s, first: "Jordan", me: "Sam", services: [] };
const tap = (f, s, k, v = "") => f.on(k, v, s, ctx, { value: v }, { querySelector: () => null });
const texts = (f, s) => f.lines(s).map((l) => l.text);

test("the games are on the activity picker, in the right topic, and none is private", () => {
  for (const id of ["bills-sort", "letter-urgent", "interview", "meal-week"]) {
    assert.ok(FLOWS[id] && !FLOWS[id].extra && !FLOWS[id].private, id);
    assert.ok(goalsFor("", []).some((g) => g.key === id), `${id} on the picker`);
  }
  assert.ok(goalsFor("Council tax and money worries").find((g) => g.key === "bills-sort").fits);
  assert.ok(goalsFor("Eviction notice letter").find((g) => g.key === "letter-urgent").fits);
  assert.ok(goalsFor("Job interview next week").find((g) => g.key === "interview").fits);
  assert.ok(goalsFor("Food shopping on a budget").find((g) => g.key === "meal-week").fits);
});

test("Bills sort scores each bill, gives kind feedback and says it was practice", () => {
  const f = F["bills-sort"], s = f.init();
  assert.deepEqual(f.lines(s), []);
  assert.match(String(tap(f, s, "pile:rent", "first")), /Good thinking/);
  assert.match(String(tap(f, s, "pile:shark", "first")), /have another look/);
  assert.equal(tap(f, s, "pile:rent", "nope"), undefined, "only real piles");
  assert.deepEqual(score(BILLS, s.got), { total: 7, sorted: 2, right: 1, again: ["Cash loan offer"] });
  assert.match(f.view(s), /Most people put this in “Get advice”.*loan shark/);
  assert.deepEqual(texts(f, s), ["Practised sorting made-up bills (not their own): 2 of 7 sorted, 1 in the usual pile. Talked through: cash loan offer."]);
  for (const [id, p] of [["shark", "advice"], ["ctax", "first"], ["energy", "first"], ["phone", "soon"], ["tv", "first"], ["catalogue", "advice"]]) tap(f, s, `pile:${id}`, p);
  assert.equal(score(BILLS, s.got).right, 7, "a second fitting pile counts too");
  assert.match(f.view(s), /All sorted: 7 of 7.*priority bills/s);
  assert.deepEqual(texts(f, s), ["Practised sorting made-up bills (not their own): all 7 sorted, 7 in the usual pile."]);
  assert.equal(f.nextUp(s), "Read back what goes in the note.");
  tap(f, s, "pile:rent", "first"); assert.equal(s.got.rent, undefined, "tapping the same pile again takes it off");
  tap(f, s, "again"); assert.deepEqual(f.lines(s), []);
});

test("Which letter is urgent? has 6 to 8 letters, a next step each, and legal ones go to the support worker", () => {
  const f = F["letter-urgent"], s = f.init();
  assert.ok(LETTERS.length >= 6 && LETTERS.length <= 8);
  assert.ok(LETTERS.every((x) => x.next && x.why));
  assert.match(LETTERS.find((x) => x.id === "evict").next, /support worker/);
  tap(f, s, "pile:evict", "later"); tap(f, s, "pile:junk", "junk");
  const html = f.view(s);
  assert.match(html, /Most people put this in “Today”/); assert.match(html, /What to do next:<\/b> Show it to your support worker today/);
  assert.deepEqual(texts(f, s), ["Practised sorting made-up letters (not their own): 2 of 7 sorted, 1 in the usual pile. Talked through: notice seeking possession."]);
  assert.doesNotMatch(html + LETTERS.map((x) => x.next).join(), /\b0\d{3}|www\.|https?:/, "no phone numbers or links");
});

test("Interview quick-fire: fixed tips offline, answers only in the note when kept", () => {
  const f = F.interview, s = f.init();
  assert.equal(f.nextUp(s), "Read the first question out loud and answer it.");
  assert.match(String(tap(f, s, "keep", "about")), /answer first/);
  tap(f, s, "iv-about", "I like people");
  assert.deepEqual(tipsFor("about", "I like people").at(-1), "Try adding a short example.");
  tap(f, s, "tips", "about"); assert.match(f.view(s), /Keep it short/);
  assert.match(String(tap(f, s, "iv-why", "ring me on 07700 900123")), /leave out long numbers/);
  assert.equal(s.answers.why, undefined, "a refused answer is not kept");
  tap(f, s, "go", "1"); assert.equal(s.at, 1); tap(f, s, "go", "-1"); tap(f, s, "go", "-1"); assert.equal(s.at, 0);
  tap(f, s, "iv-gap", "I was caring for my mum and did a first aid course");
  assert.deepEqual(texts(f, s), ["Practised 2 interview questions (practice, not a real interview): Tell me about yourself; There's a gap on your CV. What were you doing?."]);
  tap(f, s, "keep", "gap");
  assert.equal(texts(f, s)[1], 'Their practice answer to "There\'s a gap on your CV. What were you doing?": "I was caring for my mum and did a first aid course"');
  assert.equal(QUESTIONS.length, 6);
  assert.match(f.nextUp(s), /^Answer: Why do you want this job\?/);
});

test("Cheap meal week: budget chips, running total and a cheap swap when over", () => {
  const f = F["meal-week"], s = f.init();
  tap(f, s, "ml-0", "chilli"); tap(f, s, "ml-1", "pasta"); tap(f, s, "ml-2", "beans-toast");
  tap(f, s, "bud", "2500"); assert.equal(s.budget, "£25");
  assert.match(f.view(s, ctx), /Example total so far: £[\d.]+<\/b> of £25/);
  tap(f, s, "bud", "nope"); assert.equal(s.budget, "£25");
  s.budget = "£5"; // over: the best single swap
  const w = cheapSwap(s), before = shopping(s).total;
  assert.ok(w && w.save > 0); assert.equal(w.day, "Monday", "the dear chilli goes first");
  assert.match(f.view(s, ctx), /Cheap swap: Monday's chilli with rice for/);
  assert.equal(f.nextUp(s), "Over the food money: try the cheap swap.");
  assert.match(String(tap(f, s, "swap", String(w.i))), /Saves about/);
  assert.equal(shopping(s).total, before - w.save);
  const t = texts(f, s);
  assert.match(t.find((x) => x.startsWith("Food money")), /their figure: £5\. Example list about £[\d.]+: over it\./);
  assert.match(t.at(-1), /^Made cheap swaps to fit the money: chilli with rice to /);
});

test("nothing from a game reaches the note until the worker confirms it", () => {
  const act = {};
  for (const k of ["bills-sort", "letter-urgent", "interview", "meal-week"]) chooseFlow(act, k);
  stateOf(act, "bills-sort").got.rent = "first";
  stateOf(act, "letter-urgent").got.junk = "junk";
  Object.assign(stateOf(act, "interview"), { answers: { about: "I am reliable" }, keep: ["about"] });
  stateOf(act, "meal-week").days[0] = "soup";
  // The read-back shows it to them, the note gets nothing yet.
  const back = readBack(act, "Jordan", "Sam").map((x) => x.text).join("\n");
  assert.match(back, /made-up bills/); assert.match(back, /I am reliable/);
  const none = activityFill(act, {}, { first: "Jordan", me: "Sam" });
  assert.doesNotMatch(JSON.stringify(none), /made-up|interview|Meal plan|reliable/);
  // The worker confirms one game: only that one goes in, and nothing is marked done.
  act.checked = { interview: true };
  const one = JSON.stringify(activityFill(act, {}, { first: "Jordan", me: "Sam" }));
  assert.match(one, /interview question/); assert.match(one, /I am reliable/);
  assert.doesNotMatch(one, /made-up bills|made-up letters|Meal plan/);
  assert.ok(!(act.cards ?? []).length, "no action card, so nothing is ever 'done'");
});
