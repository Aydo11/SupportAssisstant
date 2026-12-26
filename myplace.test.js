// My Place: the practice week's money rules, played every way there is, and what the page may send.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { replay, options, compare, pounds } from "./public/myplace/engine.js";
import { week, withFigures, draftFor } from "./public/myplace/week.js";
import { ITEMS } from "./public/flows/meal-week.js";

const read = (f) => readFileSync(new URL(`./public/${f}`, import.meta.url), "utf8");
const made = (spent, meals, portions) => ({ spent, meals, portions, have: ["rice"], takeaway: [{ kind: "recipe", title: "Tomato rice", lines: ["Serves 2"] }] });
// Everything someone can do at this point. Money is shared out a few very different ways, and the kitchen can cost nothing, a bit, or the whole pot.
const moves = (sc, s) => options(sc, s).filter((c) => !c.short).flatMap((c) => {
  if (c.kind === "split") { const keys = Object.keys(sc.pots).filter((k) => k !== "left" && (k !== "charge" || s.due)), all = s.purse.left;
    return [{}, Object.fromEntries(keys.map((k) => [k, Math.floor(all / keys.length)])), { [keys[0]]: all }, { [keys.at(-1)]: Math.min(all, 501), food: Math.min(Math.max(0, all - 501), 1000) }].map((split) => ({ choice: c.id, split })); }
  if (c.kind === "kitchen") return [made(0, 1, 1), made(Math.min(355, s.purse.food), 2, 2), made(s.purse.food, 2, 3)].map((m) => ({ choice: c.id, made: m }));
  return [{ choice: c.id }];
});
function walk(sc, surprise, picks, see) {
  const s = replay(sc, surprise, picks); see(s, picks);
  if (s.step === "end") return 1;
  const next = moves(sc, s); assert.ok(next.length, `nothing to do at ${s.step} after ${JSON.stringify(picks)}`);
  return next.reduce((n, p) => n + walk(sc, surprise, [...picks, p], see), 0);
}
const adds = (s) => {
  const all = [...Object.values(s.purse), ...s.spent.map((x) => x.p)];
  assert.ok(all.every((p) => Number.isInteger(p) && p >= 0), "whole pence, never below nothing");
  assert.equal(all.reduce((a, b) => a + b, 0), s.start, `pots and spending add up to the start (${s.log.map((e) => e.label).join(" > ")})`);
};

test("every way through the week: the money always adds up and there is always something to do", () => {
  for (const surprise of Object.keys(week.surprises)) {
    const ways = walk(week, surprise, [], (s) => { adds(s); assert.ok(s.mins - s.trip >= 0, "never late"); });
    assert.ok(ways > 100, `${surprise}: ${ways} ways`);
  }
  // With someone's own figures: nothing left, an odd amount, and no service charge copied.
  for (const f of [{ now: 0, charge: { pence: 3000, paid: false } }, { now: 12345, charge: { pence: 1999, paid: false } }, { now: 4001, charge: null }, { now: 900, charge: { pence: 1000, paid: true } }]) walk(withFigures(week, f), "bus", [], adds);
});

test("rewind to any decision puts money, time and food back, and a different choice is the same as playing it that way from the start", () => {
  const picks = [{ choice: "set", split: { charge: 1850, food: 1000, travel: 500 } }, { choice: "bus" }, { choice: "pay" }, { choice: "clear" }, { choice: "later" }, { choice: "kitchen", made: made(355, 2, 2) }, { choice: "ticket" }];
  const full = replay(week, "bus", picks); assert.equal(full.step, "end");
  for (let i = 0; i < picks.length; i++) {
    const back = replay(week, "bus", picks.slice(0, i)), then = full.log[i].before;
    assert.deepEqual([back.purse, back.mins - back.trip, back.have], [then.purse, then.spare, then.have]);
    for (const p of moves(week, back)) assert.deepEqual(replay(week, "bus", [...picks.slice(0, i), p]), replay(structuredClone(week), "bus", structuredClone([...picks.slice(0, i), p])));
  }
  assert.deepEqual(replay(week, "bus", []).purse, { left: 7000, charge: 0, food: 0, travel: 0 }); // a new week starts whole again
});

test("money moves between pots, and never more than is there", () => {
  const start = [{ choice: "set", split: { food: 300 } }], s = replay(week, "bus", [...start, { move: 250, from: "food", to: "travel" }]);
  assert.deepEqual([s.purse.food, s.purse.travel, s.step], [50, 250, "travel"]); adds(s);
  for (const bad of [{ move: 301, from: "food", to: "travel" }, { move: -5, from: "food", to: "travel" }, { move: 1.5, from: "food", to: "travel" }, { move: 5, from: "food", to: "nowhere" }]) assert.throws(() => replay(week, "bus", [...start, bad]));
  assert.throws(() => replay(week, "bus", [{ choice: "set", split: { food: 7001 } }]));
  assert.throws(() => replay(week, "bus", [{ choice: "taxi" }]));
});

test("a choice that costs too much says how much is missing", () => {
  const s = replay(week, "bus", [{ choice: "set", split: { charge: 1850, food: 5000 } }]), bus = options(week, s).find((c) => c.id === "bus");
  assert.equal(bus.short, 250); // 1.50 spare, a 4.00 ticket
  assert.throws(() => replay(week, "bus", [{ choice: "set", split: { charge: 1850, food: 5000 } }, { choice: "bus" }]));
});

test("two ways side by side, in one short line", () => {
  const at = (id) => replay(week, "bus", [{ choice: "set", split: {} }, { choice: id }]).log.at(-1);
  assert.equal(compare(at("bus"), at("taxi")), "This route costs £5 more and gets you there 15 minutes earlier.");
  assert.equal(compare(at("bus"), at("walk")), "This route costs £4 less and gets you there 20 minutes later.");
  assert.equal(compare(at("bus"), at("bus")), "");
  assert.equal(pounds(123456), "£1,234.56");
});

test("the week is well formed: every step leads somewhere real, and guidance is only ever a source id", () => {
  const ids = ["moneyhelper-budget", "energy-help", "benefits-help", "talk-to-us", "food-leftovers", "food-chilling", "food-cooking", "food-allergens", "gp-appointment", "travel-help"], days = week.days.map((d) => d.day);
  assert.ok(week.steps[week.first] && week.surprises && week.takeaways.length && week.end.covered.length);
  assert.ok(week.cupboard.every((id) => ITEMS.some(([item]) => item === id)), "cupboard things are real kitchen things");
  for (const [k, st] of Object.entries(week.steps)) {
    assert.ok(days.includes(st.day) && ["calendar", "door", "wallet", "phone", "kitchen", "noticeboard"].includes(st.place) && st.title && st.ask, k);
    if (st.twist) assert.ok(week.steps[st.twist.rewindTo] && st.twist.clue.length && st.twist.affects.length, k);
    for (const c of st.choices) {
      for (const n of [c.next].flat()) assert.ok((n.to ?? n) === "end" || week.steps[n.to ?? n], `${k}.${c.id}`);
      assert.ok(c.label && c.say.length, `${k}.${c.id}`);
      for (const id of [...(st.sources ?? []), ...(c.sources ?? []), c.official].filter(Boolean)) assert.ok(ids.includes(id), id);
    }
  }
  assert.doesNotMatch(read("myplace/week.js").replace(/^\s*\/\/.*$/gm, ""), /https?:|\b0\d{3,}|\b111\b/, "no links or phone numbers of its own");
  assert.doesNotMatch(JSON.stringify(week), /top.?up|electricity meter|!"/i);
});

test("a card draft holds a goal and one thing to try, never how someone played", () => {
  const takes = [...week.takeaways, { kind: "recipe", title: "Tomato rice", lines: ["Spent £3.55"] }, { kind: "shopping", title: "My shopping list", lines: ["Beans"] }];
  for (const t of takes) {
    const d = draftFor(t); assert.deepEqual(Object.keys(d), ["want", "tryIt", "help", "when", "from"]); assert.ok(d.want && d.tryIt && d.from === "week" && !d.help && !d.when);
    assert.doesNotMatch(JSON.stringify(d), /£|chose|spent|practice|game|score|felt/i);
  }
  assert.equal(draftFor(week.takeaways[0], "See my sister").want, "See my sister");
});

test("the practice sends nothing: no server call in the engine, the week or the picture, and only the agreed ones in the page", () => {
  for (const f of readdirSync(new URL("./public/myplace/", import.meta.url)).filter((x) => ["engine.js", "week.js", "flat.js", "world.js"].includes(x))) assert.doesNotMatch(read(`myplace/${f}`), /\/api\/|fetch\(|XMLHttpRequest|sendBeacon|WebSocket/, f);
  const shell = read("myplace/shell.js"), calls = [...shell.matchAll(/["'`](\/api\/[^"'`]*)/g)].map((m) => m[1]);
  assert.deepEqual(calls.sort(), ["/api/logout", "/api/my/home", "/api/my/plan", "/api/my/prefs", "/api/support-links"]);
  assert.doesNotMatch(shell, /post\([^;]*(run|state|tried|picks)\b/, "nothing about the practice in anything posted");
  const page = read("my-place.html"); assert.doesNotMatch(page, /<script(?![^>]*src=)|\son\w+=|style=/i); assert.match(page, /href="\/support\.html"/);
});
