// Play money: the pieces always add up, and jars never lose or make a penny. The pictures and the moving are looked at in a browser.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { change, smaller, deal, move, inJars } from "./public/myplace/coins.js";

const UNITS = [2000, 1000, 500, 200, 100, 50, 20, 10, 5, 2, 1], sum = (a) => a.reduce((t, x) => t + x, 0);
// Every amount a pile can make, as one long row of yes or no.
const makes = (pile, want) => { let can = 1n; for (const p of pile) can |= can << BigInt(p); return ((can >> BigInt(want)) & 1n) === 1n; };
function dice(seed) { return (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); }; }
const whole = (pile, pence, why) => { assert.equal(sum(pile), pence, why); assert.ok(pile.every((p) => UNITS.includes(p) || (p >= 10000 && p % 10000 === 0)), `${why}: ${pile}`); assert.deepEqual(pile, [...pile].sort((a, b) => b - a), why); };

test("change: adds up to the penny, uses real notes and coins, and few of them", () => {
  for (let p = 0; p <= 20000; p++) { const pile = change(p); whole(pile, p, `${p}`); assert.ok(pile.length <= 16, `${p}: ${pile.length} pieces`); }
  assert.deepEqual(change(0), []); assert.deepEqual(change(7000), [2000, 2000, 2000, 1000]); assert.deepEqual(change(123456), [120000, 2000, 1000, 200, 200, 50, 5, 1], "whole hundreds are one bundle");
});
test("change: every exact amount can be paid, and all of them together when there is enough", () => {
  const week = change(7000, [1850, 1000, 400]);
  assert.ok(week.length <= 16, String(week)); for (const e of [1850, 1000, 400, 3250]) assert.ok(makes(week, e), `${e} from ${week}`);
  const r = dice(11);
  for (let n = 0; n < 3000; n++) {
    const p = 1 + r(r(2) ? 12000 : 60000), exact = Array.from({ length: r(5) }, () => 1 + r(Math.min(p, 9000))), pile = change(p, exact);
    whole(pile, p, `${p} ${exact}`);
    for (const e of exact) assert.ok(e > p || makes(pile, e), `${e} from ${pile} (${p}, ${exact})`);
    if (sum(exact) <= p) assert.ok(makes(pile, sum(exact)), `all of ${exact} from ${pile}`);
  }
  assert.deepEqual(change(500, [900, -1, 2.5, NaN]), [500], "an amount it can't make is left out");
});
test("smaller money is the same money", () => { for (const p of [...UNITS, 10000, 20000, 430000]) { const s = smaller(p); assert.equal(sum(s), p); assert.ok(p === 1 || s.length > 1 && s.every((x) => x < p), `${p}: ${s}`); } });
test("jars: whatever is moved, tipped out or put back, the money is always all there", () => {
  const jars = [{ id: "charge", label: "Service charge", need: 1850 }, { id: "food", label: "Food" }, { id: "travel", label: "Travel", need: 400 }, { id: "left", label: "Spare" }], r = dice(5);
  for (let n = 0; n < 200; n++) {
    const pence = 100 + r(20000); let s = deal(pence, jars, r(2) ? { food: r(100), left: r(1) } : undefined); const total = () => sum(s.table.map((p) => p.v)) + sum(Object.values(inJars(s)));
    for (let k = 0; k < 30; k++) { const from = r(3) ? s.table : s.jars[jars[r(4)].id], some = from.filter(() => r(2)); s = move(s, some, r(4) ? jars[r(4)].id : null); assert.equal(total(), pence); assert.equal(new Set([...s.table, ...Object.values(s.jars).flat()]).size, s.table.length + Object.values(s.jars).flat().length, "no piece is in two places"); }
    s = move(s, s.table, "left"); assert.equal(sum(Object.values(inJars(s))), pence);
  }
  assert.deepEqual(inJars(deal(7000, jars, { charge: 1850, food: 1000 })), { charge: 1850, food: 1000, travel: 0, left: 0 });
  assert.equal(sum(deal(7000, jars, { charge: 9000 }).table.map((p) => p.v)), 7000, "more than there is starts again");
  const s = deal(7000, jars); assert.ok(makes(s.table.map((p) => p.v), 1850) && makes(s.table.map((p) => p.v), 2250), "both lines can be reached exactly");
});
test("nothing about the money leaves the page, and nothing praises or scores", () => {
  for (const f of ["coins", "tiles", "plan"]) {
    const src = readFileSync(new URL(`./public/myplace/${f}.js`, import.meta.url), "utf8");
    assert.doesNotMatch(src, /fetch\(|XMLHttpRequest|sendBeacon|WebSocket|localStorage|sessionStorage|\/api\/|\beval\(/, f);
    assert.doesNotMatch(src, /well done|great job|good job|perfect|score/i, f);
  }
});
