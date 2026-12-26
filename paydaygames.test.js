// The games inside the money and job topics: Make it to payday and Find my match. The pot always adds up, practice is
// written as practice, real choices stay on the real shortlist, and work saved before the games existed still opens.
import test from "node:test";
import assert from "node:assert/strict";
import * as pay from "./public/flows/payday.js";
import * as match from "./public/flows/job-match.js";
import { FLOWS, readBack, activityFill, suggested, takeaway, nextUp, hasWork, budgetTotals, addCard } from "./public/activity.js";

const ui = { tileArt: () => "", suggestBtn: (k) => `[${k}]`, addJob: () => "[add form]", first: "Jordan", me: "Sam" };
const money = (d, ...taps) => { let m; for (const t of taps) { const i = t.indexOf(":"); m = pay.on(t.slice(0, i), t.slice(i + 1), d, { me: "Sam" }); } return m; };
const jobs = (d, ...taps) => { let m; for (const t of taps) { const i = t.indexOf(":"); m = match.on(t.slice(0, i), t.slice(i + 1), d, { by: "tenant", first: "Jordan" }); } return m; };
const board = () => ({ income: [{ id: "i1", label: "Universal Credit", p: 20000 }], spend: [{ id: "s1", label: "Food", p: 6001 }, { id: "s2", label: "Phone", p: 1500, day: 5 }, { id: "s3", label: "Gas", p: null, check: true }] });
const words = (act) => { const f = activityFill(act, {}, { first: "Jordan", me: "Sam" }); return `${f.sum ?? ""}\n${f.rdid ?? ""}`; };
const act = (flow, d) => ({ flow, flows: [flow], data: { [flow]: d }, cards: [], checked: { [flow]: true } });

test("the pot never goes wrong: whatever is tapped, it is the start less what is placed, to the penny", () => {
  let seed = 7; const rnd = (n) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
  for (let go = 0; go < 60; go++) {
    const d = {}; money(d, "open:mine"); const g = d.game.mine;
    money(d, `weeks:${1 + rnd(4)}`); g.potText = `${1 + rnd(300)}.${10 + rnd(89)}`;
    for (let i = 0, n = 1 + rnd(8); i < n; i++) { money(d, `add:Thing ${i}`); pay.input(d, `g-p-g${i + 1}`, `${1 + rnd(90)}.${10 + rnd(89)}`); }
    assert.match(String(money(d, "start:")), /in the pot/);
    for (let i = 0; i < 60; i++) {
      const t = pay.tally(g), item = g.items[rnd(g.items.length)].id;
      money(d, [`put:${rnd(9)}`, `put:${pay.SPREAD}`, `put:${pay.OUT}`, `back:${item}`, `way:${rnd(4)}`, `drop:${item}|${rnd(8)}`, `unev:${t.evs[0]?.id ?? "none"}`][rnd(7)]);
      const now = pay.tally(g), spent = g.items.filter((x) => pay.settled(g, x) && x.at !== pay.OUT).reduce((s, x) => s + x.p, 0), pretend = now.evs.reduce((s, e) => s + e.p, 0);
      assert.ok(Number.isInteger(now.left)); assert.equal(now.left, g.pot - spent + pretend); assert.equal(now.real, g.pot - spent);
      assert.equal(now.slots.at(-1).after, now.left, "the last week ends on what is in the pot");
      assert.equal(now.slots.flatMap((w) => w.items).reduce((s, m) => s + m.p, 0), spent, "a bit each week adds back up to the whole bill");
    }
  }
});

test("their own money: copied from the board, which the game never changes; bad amounts are asked for again", () => {
  const d = board(), was = JSON.stringify([d.income, d.spend]); money(d, "open:mine"); const g = d.game.mine;
  assert.deepEqual([g.potText, ...g.items.map((x) => x.text)], ["200", "60.01", "15", ""]);
  pay.input(d, "g-pot", "lots"); assert.match(money(d, "start:"), /how much money/); assert.equal(g.step, "setup");
  pay.input(d, "g-pot", "£150"); pay.input(d, "g-p-s1", "sixty"); assert.match(money(d, "start:"), /amount for Food/);
  pay.input(d, "g-p-s1", "50"); assert.match(money(d, "start:"), /£150 is in the pot\. No amount yet, so not in the game: Gas\./);
  assert.equal(money(d, "put:7"), undefined, "only a real week");
  assert.equal(money(d, "put:1"), "Food: Week 2. £100 left."); assert.equal(JSON.stringify([d.income, d.spend]), was);
  assert.match(money(d, "put:out"), /talk about with Sam/);
  money(d, "way:0", "end:"); assert.equal(g.step, "end"); assert.ok(pay.view(d, ui).includes("You made it to payday"));
  assert.equal(money(d, "skip:"), "This is the money board. Your game is kept."); assert.equal(d.game.mine.step, "end");
  // A weekly board is counted for each week until payday, and follows the weeks chosen.
  const w = { ...board(), per: "week" }; money(w, "open:mine"); assert.equal(w.game.mine.potText, "400"); money(w, "weeks:4"); assert.deepEqual([w.game.mine.potText, w.game.mine.items[1].text], ["800", "60"]);
  // Coming up short is not losing.
  const s = {}; money(s, "open:mine", "add:Rent"); pay.input(s, "g-pot", "20"); pay.input(s, "g-p-g1", "50"); money(s, "start:", "put:0"); assert.equal(pay.tally(s.game.mine).left, -3000);
  while (!pay.tally(s.game.mine).now.done) money(s, "way:1"); money(s, "end:"); assert.match(pay.view(s, ui), /This plan is £\d+ short/); assert.doesNotMatch(pay.view(s, ui), /lost|fail|game over/i);
});

test("the usual bill day and real dates show on the weeks", () => {
  const d = board(); d.game = { on: true, as: "mine", mine: pay.fromBoard(d, "2026-12-26") }; pay.input(d, "g-p-s1", "0.01"); money(d, "start:", "put:0");
  assert.deepEqual(pay.slots(d.game.mine).map((w) => w.when), ["26 Dec to 1 Jan", "2 Jan to 8 Jan"]);
  assert.match(pay.view(d, ui), /Week 2<\/b><span>2 Jan to 8 Jan<\/span><span class="pill soft">Usual day/);
  money(d, "setup:", "weeks:1", "start:"); assert.deepEqual([pay.slots(d.game.mine).length, pay.slots(d.game.mine)[1].name], [7, "Sun 27"]);
});

test("money in the note: practice says practice, their plan says it is theirs, surprises say pretend", () => {
  const d = {}; money(d, "open:practice", "put:0", "put:1", "way:0");
  const w = words(act("budget", d));
  assert.match(w, /Practised making a made-up person's money last until payday \(practice game, not their own money\): 2 of 6 bills planned, 1 surprise dealt with\./);
  assert.doesNotMatch(w, /own money until payday \(£|Rent|£/, "no made-up figures in the note"); assert.deepEqual(takeaway(act("budget", d)), []);
  const m = board(); m.game = { on: true, as: "mine", mine: pay.fromBoard(m, "2026-12-26") }; money(m, "start:", "put:0");
  assert.match(words(act("budget", m)), /Started a plan for their own money until payday \(£200 for 2 weeks from 26 Dec\), not finished: 1 of 2 things planned: Week 1 \(26 Dec to 1 Jan\): Food £60\.01\. £139\.99 left\./);
  money(m, "put:out", "way:0", "end:", "change:back"); pay.input(m, "g-own", "Shop on Mondays");
  const a = act("budget", m), all = words(a);
  assert.match(all, /Made a plan for their own money/); assert.match(all, /Did not fit in the plan, to talk about: Phone \(£15\)/);
  assert.match(all, /Practised 1 pretend surprise in the plan \(not real spending\)/); assert.match(all, /Jordan said about their own plan, in their words: "Shop on Mondays"/);
  assert.match(all, /Budget reviewed together/, "the board's own lines are still there");
  // Real decisions are offered as agreed actions, never added on their own.
  assert.equal(a.cards.length, 0); assert.deepEqual(suggested(a, "budget", "Sam").map((x) => x.text), ["Check the amount for Gas", "Keep a bit of money back for surprises", "Talk to Sam about Phone", "Set aside £60.01 for Food"]);
  const s = suggested(a, "budget", "Sam").at(-1); assert.equal(s.due, "2027-01-01"); addCard(a, { text: s.text, from: s.key }); assert.ok(suggested(a, "budget", "Sam").at(-1).added);
  assert.equal(takeaway(a)[1].title, "My plan until payday");
  money(m, "open:practice", "put:0"); assert.match(words(a), /Made a plan for their own money/, "a practice go never replaces their plan");
});

test("jobs: practice never touches the shortlist and says nothing was sent", () => {
  const d = {}; jobs(d, "open:practice", "matter:Near home", "matter:Part time", "matter:Quiet work"); assert.match(jobs(d, "matter:Full time"), /Three is plenty/); assert.equal(d.prefs.length, 3);
  jobs(d, "go:sort"); assert.match(match.view(d, ui), /Job 1 of 6 · made up/); assert.match(match.view(d, ui), /2 of your 3/);
  jobs(d, "pile:yes", "pile:no", "pile:maybe", "pile:yes", "pile:no"); assert.equal(d.match.practice.step, "sort"); jobs(d, "pile:no"); assert.equal(d.match.practice.step, "piles");
  jobs(d, "route:p1", "done:cv", "done:hours", "done:msg", "done:sent"); assert.match(match.view(d, ui), /It was practice, so nothing was sent/);
  assert.equal(d.vacancies, undefined); assert.equal(d.app, undefined);
  const w = words(act("job", d));
  assert.match(w, /Practised choosing between made-up jobs \(practice, not real adverts\): 2 yes, 1 maybe, 3 no\. Practised the steps to apply too\. Nothing was sent\./);
  assert.match(w, /What matters most to Jordan in a job: near home, part time and quiet work\./); assert.doesNotMatch(w, /Kitchen helper|Application/);
  assert.deepEqual(suggested(act("job", d), "job"), []);
});

test("jobs: with real adverts, Yes is the shortlist, sent stays drafted until the worker confirms, and not yet can be agreed", () => {
  const d = { prefs: ["Near home"], vacancies: [{ id: "v1", title: "Porter" }, { id: "v2", title: "Cleaner" }, { id: "v3", title: "Driver" }] };
  jobs(d, "open:mine", "go:sort", "has:v1|Near home", "pile:yes", "pile:maybe", "pile:no");
  assert.deepEqual(d.vacancies.map((v) => v.state), ["short", "", "out"]); assert.equal(d.vacancies[0].fits["Near home"], true); assert.equal(d.app.vac, "v1");
  assert.equal(jobs(d, "route:v2"), undefined, "only a Yes has a route"); jobs(d, "route:v1", "later:cv", "done:hours", "done:msg", "done:sent");
  assert.deepEqual([d.app.status, d.app.sent], ["submitted", false]);
  const a = act("job", d), w = words(a);
  assert.match(w, /Application for Porter: drafted, not confirmed as sent\./); assert.match(w, /Steps to apply for Porter: hours checked and message ready; still to get the CV ready\./); assert.match(w, /maybe for now: Cleaner/);
  assert.deepEqual(suggested(a, "job").map((x) => x.text), ["Get my CV ready for Porter"]);
  d.app.sent = true; assert.match(words(a), /Application for Porter: submitted \(worker confirmed\)/); jobs(d, "ask:cv", "done:cv"); assert.equal(d.app.sent, true, "another step does not undo the worker's confirmation");
  // A second Yes: the tracked application stays with the first job, and nothing claims the second was sent.
  jobs(d, "undo:v2", "pile:yes", "route:v2", "done:sent"); assert.equal(d.app.vac, "v1"); assert.match(words(a), /Steps to apply for Cleaner: they say it is sent \(not confirmed by the worker\)/);
  jobs(d, "undo:v1"); assert.equal(d.vacancies[0].state, ""); assert.deepEqual(d.app, {}); assert.equal(match.sorted(d, "mine").left.length, 1);
});

test("work saved before the games still opens, reads the same and starts on the plain tool", () => {
  const b = { per: "month", ...board(), moves: [{ from: "Food", to: "Phone", p: 500 }] }, j = { prefs: ["Weekends off"], vacancies: [{ id: "v1", title: "Porter", state: "short", next: "apply", why: "Close" }], examples: [], app: { vac: "v1", status: "drafted" }, check: { "CV ready": true } };
  assert.equal(pay.at(b), "board"); assert.equal(match.at(j), "board"); assert.match(pay.start(b), /Play with my money/); assert.match(match.start(j), /Play with my jobs/);
  const wb = words(act("budget", b)), wj = words(act("job", j)); assert.doesNotMatch(wb + wj, /game|Practised|What matters/); assert.match(wb, /Budget reviewed together/); assert.match(wj, /chose Porter: "Close"/);
  assert.equal(nextUp(act("budget", b)), "Check the amount for Gas"); assert.equal(nextUp(act("job", j)), "Add the next step to What we agreed");
  assert.ok(!hasWork(act("budget", {}), "budget")); assert.equal(budgetTotals(b).left, 12499);
  jobs(j, "open:mine", "go:sort"); assert.equal(j.match.mine.step, "piles", "a job already on the shortlist is not asked about again"); assert.equal(j.vacancies[0].why, "Close");
});

test("the games' words: plain, no phone numbers or links, never praise for spending less on food or heat", () => {
  const all = JSON.stringify([pay.SURPRISES, pay.CHANGES, match.MADE_UP, match.STEPS]);
  assert.doesNotMatch(all, /\b0\d{3}|www\.|https?:|well done for (saving|spending less)/i);
  for (const s of pay.SURPRISES) { assert.ok(s.ways.length >= 2 && s.ways.length <= 3, s.id); assert.ok(s.ways.every(([w, p, say]) => w && Number.isInteger(p) && say)); }
  assert.ok(!FLOWS.budget.private && !FLOWS.job.private); assert.ok(readBack(act("budget", {}), "Jordan", "Sam").length);
  const x = { game: null }; money(x, "open:mine", "add:<img src=x>"); assert.doesNotMatch(pay.view(x, ui), /<img src=x>/);
});
