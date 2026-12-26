// The week as a game (public/myplace/world.js): you can always walk to what matters, everything the engine offers has its own thing in
// the world, lines stay short, and carrying money about never makes or loses any.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { replay, options } from "./public/myplace/engine.js";
import { week, withFigures } from "./public/myplace/week.js";
import { MAPS, THINGS, WORDS, free, nearest, findPath, thingFor, oneAtATime, told, movesFor } from "./public/myplace/world.js";

const read = (f) => readFileSync(new URL(`./public/${f}`, import.meta.url), "utf8"), count = (t) => t.split(/\s+/).length;
const splits = [{ charge: 1850, food: 1000, travel: 500 }, { charge: 1850, food: 5000 }, {}, { food: 7000 }];
// Every way through, with one kitchen shop. see: each state on the way.
function walk(sc, surprise, picks, see) {
  const s = replay(sc, surprise, picks); see(s, picks); if (s.step === "end") return;
  for (const c of options(sc, s).filter((x) => !x.short)) for (const p of c.kind === "split" ? splits.map((split) => ({ choice: c.id, split })) : [c.kind === "kitchen" ? { choice: c.id, made: { spent: Math.min(355, s.purse.food), meals: 2, portions: 2, have: ["rice"], takeaway: [] } } : { choice: c.id }]) walk(sc, surprise, [...picks, p], see);
}
const everywhere = (see) => { for (const surprise of Object.keys(week.surprises)) walk(week, surprise, [], see); };

test("you can walk to everything from anywhere, round the furniture and never through it", () => {
  for (const [at, m] of Object.entries(MAPS)) for (const [id, t] of Object.entries(THINGS[at])) {
    assert.ok(free(m, t.stand), `${at} ${id}: there is room to stand`);
    for (const [from, other] of Object.entries(THINGS[at])) {
      const way = [other.stand, ...findPath(m, other.stand, t.stand)], last = way.at(-1);
      assert.ok(way.length > 1 && Math.hypot(last[0] - t.stand[0], last[1] - t.stand[1]) < 0.01, `${at}: ${from} to ${id}`);
      for (let i = 1; i < way.length; i++) for (let f = 0; f <= 1; f += 0.02) assert.ok(free({ ...m, near: m.near - 1 }, [way[i - 1][0] + (way[i][0] - way[i - 1][0]) * f, way[i - 1][1] + (way[i][1] - way[i - 1][1]) * f]), `${at}: ${from} to ${id} goes through something`);
    }
  }
  assert.ok(free(MAPS.flat, nearest(MAPS.flat, [60, 50])), "a tap on the coffee table sends you beside it");
  assert.ok(free(MAPS.street, nearest(MAPS.street, [9999, -9999])));
});

test("everything the engine offers has a thing of its own to touch, whatever has happened", () => {
  const seen = new Set();
  everywhere((s) => {
    if (s.step === "end") return; const step = week.steps[s.step], open = options(week, s), things = open.map((c) => thingFor(week, s.step, c.id)), street = s.step === "travel" || s.step === "go";
    things.forEach((t, i) => { assert.ok((street ? THINGS.street : THINGS.flat)[t], `${s.step}.${open[i].id}`); seen.add(`${s.step}.${open[i].id}`); });
    if (step.place !== "phone") assert.equal(new Set(things).size, things.length, `${s.step}: two choices on one thing`); // on the phone they are things to say
  });
  for (const [k, st] of Object.entries(week.steps)) for (const c of st.choices) assert.ok(seen.has(`${k}.${c.id}`), `${k}.${c.id} can be reached`);
});

test("lines come one at a time, 12 words at most", () => {
  assert.deepEqual(oneAtATime(["One two. Three four.", "Five."]), ["One two. Three four.", "Five."]);
  assert.equal(oneAtATime(["One two three four five six seven. Eight nine ten eleven twelve thirteen."]).length, 2);
  const long = new Set(), look = (list, s) => { for (const t of told(list, s)) if (count(t) > WORDS) long.add(t); };
  everywhere((s) => {
    const last = s.log.at(-1); if (last && !last.moved) look(week.steps[last.step].choices.find((c) => c.label === last.label)?.say, s);
    if (s.step === "end") return look([...week.end.game.start, ...week.end.learned], s);
    const step = week.steps[s.step]; look([...Object.values(step.game ?? {}).flat(), ...(step.message ?? []), ...(step.twist ? [...step.twist.affects, ...step.twist.clue] : [])], s);
  });
  assert.deepEqual([...long], []);
});

test("moving money between jars ends with what they wanted, and the total never changes", () => {
  const start = [{ choice: "set", split: { charge: 1850, food: 1000, travel: 500 } }], s = replay(week, "bus", start), total = (p) => Object.values(p).reduce((a, b) => a + b, 0);
  for (const want of [{ left: 0, charge: 1850, food: 2650, travel: 2500 }, { left: 7000, charge: 0, food: 0, travel: 0 }, { ...s.purse }, { left: 1, charge: 6999, food: 0, travel: 0 }]) {
    const moves = movesFor(s.purse, want), end = replay(week, "bus", [...start, ...moves]); assert.deepEqual(end.purse, want); assert.equal(total(end.purse), 7000); assert.ok(moves.every((m) => Number.isInteger(m.move) && m.move > 0));
  }
  assert.deepEqual(movesFor(s.purse, { ...s.purse }), []);
  const own = withFigures(week, { now: 4001, charge: null }); assert.ok(!("charge" in own.pots) || !replay(own, "bus", []).due);
});

test("the game keeps no rules or prices of its own, and has real buttons, a live region and a still version", () => {
  const src = read("myplace/world.js"), css = read("myplace/world.css"), page = read("my-place.html");
  assert.doesNotMatch(src.replace(/^\s*\/\/.*$/gm, ""), /£\d/, "no price written into the game");
  assert.doesNotMatch(src, /\beval\(|new Function|innerHTML = `[^`]*<script/);
  assert.match(src, /createElement\("button"\)/); assert.match(src, /host\.say\(/); assert.match(src, /prefers-reduced-motion/); assert.match(css, /prefers-reduced-motion:reduce/);
  assert.match(src, /href="\/support\.html">Get support/); assert.match(page, /id="mp-world"/); assert.match(page, /world\.css/);
  assert.doesNotMatch(src + css, /\bpoints\b|badge|well done|streak/i);
});
