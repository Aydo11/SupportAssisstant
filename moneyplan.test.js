// My real plan: the sums. Made-up figures only.
import test from "node:test";
import assert from "node:assert/strict";
import { workOut, whatIf, datesFor, readAmount, problem, addDays, daysBetween, isDay, chargeGone } from "./public/myplace/moneyplan.js";

const plan = (o = {}) => ({ v: 1, now: 4000, from: "2026-12-26", until: "2027-01-08", income: [], charge: null, spend: [], aside: null, ...o });
const inc = (pence, date, o = {}) => ({ id: `i${date}${pence}`, label: "Wages", pence, date, every: "once", sure: true, ...o });
const out = (pence, date, o = {}) => ({ id: `s${date}${pence}`, label: "Food", pence, date, every: "once", flexible: true, ...o });
const charge = (o = {}) => ({ pence: 1500, every: "week", next: "2026-12-28", paid: false, from: "me", ...o });
const day = (b, d) => b.rows.find((r) => r.date === d);

test("one row for every day, first and last included", () => {
  const b = workOut(plan());
  assert.equal(b.rows.length, 14);
  assert.deepEqual([b.rows[0].date, b.rows.at(-1).date, b.end.sure], ["2026-12-26", "2027-01-08", 4000]);
  assert.equal(b.short, null);
  assert.equal(workOut(plan({ until: "2026-12-26" })).rows.length, 1, "a plan can be one day");
});

test("service charge: a paid one is not taken again, the next one is", () => {
  assert.deepEqual(workOut(plan({ charge: charge() })).rows.filter((r) => r.out.length).map((r) => r.date), ["2026-12-28", "2027-01-04"]);
  const paid = workOut(plan({ charge: charge({ paid: true }) }));
  assert.deepEqual(paid.rows.filter((r) => r.out.length).map((r) => r.date), ["2027-01-04"]);
  assert.equal(paid.end.sure, 2500);
});

test("service charge from before the plan starts: unpaid is still owed once, paid is not", () => {
  const c = charge({ next: "2026-12-10" }), b = workOut(plan({ charge: c }));
  assert.deepEqual(b.rows[0].out.map((x) => [x.pence, x.was]), [[1500, "2026-12-24"]]);
  assert.equal(b.end.sure, 4000 - 1500 * 3, "the one owed, then 31 December and 7 January");
  assert.equal(workOut(plan({ charge: { ...c, paid: true } })).rows[0].out.length, 0);
  assert.equal(chargeGone(c, "2026-12-26"), "2026-12-24");
  assert.equal(chargeGone(charge(), "2026-12-26"), "");
});

test("service charge due before payday: short on that day, back on payday, and only that stretch is marked short", () => {
  const b = workOut(plan({ now: 1000, income: [inc(5000, "2026-12-31")], charge: charge({ every: "month" }), spend: [out(300, "2026-12-29"), out(400, "2027-01-02", { label: "Bus" })] }));
  assert.equal(b.short.date, "2026-12-28");
  assert.deepEqual([b.short.pence, b.short.most, b.short.mostDate, b.short.back], [500, 800, "2026-12-29", "2026-12-31"]);
  assert.deepEqual(b.short.affects.map((x) => [x.label, x.date, x.short]), [["Service charge", "2026-12-28", true], ["Food", "2026-12-29", true], ["Bus", "2027-01-02", false]]);
  assert.deepEqual([b.next.date, b.available.pence, b.available.date], ["2026-12-31", -800, "2026-12-30"]);
  assert.deepEqual(b.lowest, { pence: -800, date: "2026-12-29" });
});

test("sure and unsure money stay apart", () => {
  const b = workOut(plan({ now: 500, income: [inc(2000, "2026-12-28", { sure: false, label: "Sam" }), inc(3000, "2027-01-02")], spend: [out(1000, "2026-12-30")] }));
  assert.deepEqual([day(b, "2026-12-28").sure, day(b, "2026-12-28").hoped], [500, 2500]);
  assert.equal(b.next.date, "2027-01-02", "unsure money is never the next payment");
  assert.deepEqual([b.available.pence, b.available.hoped], [-500, 1500]);
  assert.equal(b.short.date, "2026-12-30");
  assert.equal(b.shortHoped, null);
  assert.deepEqual(b.end, { sure: 2500, hoped: 4500 });
});

test("irregular money in, and money in counts before money out on the same day", () => {
  const b = workOut(plan({ now: 0, income: [inc(700, "2026-12-27"), inc(1250, "2026-12-30"), inc(333, "2027-01-08")], spend: [out(700, "2026-12-27"), out(1250, "2026-12-30")] }));
  assert.equal(b.short, null);
  assert.equal(b.end.sure, 333);
  assert.equal(workOut(plan({ income: [inc(100, "2026-12-26")] })).next, null, "money on the first day is already counted");
});

test("money set aside is not there to spend", () => {
  const b = workOut(plan({ aside: 1000 }));
  assert.deepEqual([b.start, b.available.pence], [3000, 3000]);
  assert.equal(workOut(plan({ aside: 4001 })).short.date, "2026-12-26");
});

test("months: the 31st, leap days and the end of the year", () => {
  assert.deepEqual(datesFor("month", "2026-12-31", "2026-12-01", "2027-05-31"), ["2026-12-31", "2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30", "2027-05-31"]);
  assert.deepEqual(datesFor("month", "2028-01-30", "2028-02-01", "2028-03-31"), ["2028-02-29", "2028-03-30"]);
  assert.deepEqual(datesFor("month", "2028-02-29", "2029-02-01", "2029-03-31"), ["2029-02-28", "2029-03-29"]);
  assert.deepEqual(datesFor("month", "2026-01-31", "2026-02-28", "2026-02-28"), ["2026-02-28"], "starts late, still the last day");
  assert.deepEqual(datesFor("week", "2026-12-28", "2026-12-30", "2027-01-12"), ["2027-01-04", "2027-01-11"]);
  assert.deepEqual(datesFor("once", "2026-12-28", "2026-12-29", "2027-01-12"), []);
  assert.deepEqual([isDay("2027-02-29"), isDay("2028-02-29"), isDay("0002-01-01"), isDay("2026-13-01"), isDay(null)], [false, true, false, false, false]);
});

test("clock-change weeks never lose or repeat a day", () => {
  for (const [from, until] of [["2027-03-22", "2027-04-04"], ["2026-10-19", "2026-11-01"]]) {
    const days = workOut(plan({ from, until })).rows.map((r) => r.date);
    assert.equal(new Set(days).size, 14);
    assert.equal(days.at(-1), until);
  }
  assert.deepEqual(datesFor("week", "2027-03-21", "2027-03-21", "2027-04-04"), ["2027-03-21", "2027-03-28", "2027-04-04"]);
});

// The second, simple way: walk one calendar day at a time and ask "is it today?".
function slow(every, first, from, until) {
  const hits = [], step = { week: 7, fortnight: 14, "4weeks": 28 }[every];
  let [y, m, d] = first.split("-").map(Number), n = 0;
  const day0 = d, len = (yy, mm) => [31, (yy % 4 === 0 && yy % 100 !== 0) || yy % 400 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mm - 1];
  for (;;) {
    const t = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    if (t > until) return hits;
    if (t >= from && (every === "month" ? d === Math.min(day0, len(y, m)) : n % step === 0)) hits.push(t);
    n++; d++;
    if (d > len(y, m)) { d = 1; m++; }
    if (m > 12) { m = 1; y++; }
  }
}
test("weekly, 2-weekly, 4-weekly and monthly dates over ten years match a second, simpler count", () => {
  for (const every of ["week", "fortnight", "4weeks", "month"]) for (const first of ["2023-12-31", "2024-02-29", "2024-01-30", "2024-03-15"])
    for (const from of ["2023-01-01", "2024-03-01", "2025-06-17"]) assert.deepEqual(datesFor(every, first, from, "2034-01-02"), slow(every, first, from, "2034-01-02"), `${every} ${first} ${from}`);
  assert.equal(datesFor("week", "2024-01-01", "2024-01-01", "2024-12-31").length, 53);
  assert.equal(datesFor("4weeks", "2024-01-01", "2024-01-01", "2024-12-31").length, 14);
});

// Same numbers every run, so a failure can be repeated.
function dice(seed) { return (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); }; }
const KINDS = ["once", "week", "fortnight", "4weeks", "month"];
function random(r) {
  const from = addDays("2027-01-01", r(900)), until = addDays(from, r(120)), when = () => addDays(from, r(160) - 30);
  return plan({ now: r(50000), from, until, aside: r(3) ? null : r(4000),
    income: Array.from({ length: r(5) }, (_, i) => inc(1 + r(30000), when(), { id: `i${i}`, every: KINDS[r(5)], sure: !!r(2) })),
    spend: Array.from({ length: r(8) }, (_, i) => out(1 + r(9000), when(), { id: `s${i}`, every: KINDS[r(5)] })),
    charge: r(4) ? { pence: 1 + r(9000), every: KINDS[1 + r(4)], next: when(), paid: !!r(2), from: "me" } : null });
}
test("500 random plans: start, plus everything in, minus everything out and set aside, is the end balance to the penny", () => {
  const r = dice(7);
  for (let n = 0; n < 500; n++) {
    const p = random(r), was = structuredClone(p), b = workOut(p), { from, until, charge: c } = p;
    const all = (list) => list.reduce((t, x) => t + x.pence * (x.every === "once" ? +(x.date >= from && x.date <= until) : slow(x.every, x.date, from, until).length), 0);
    let owed = 0;
    if (c) {
      const hits = slow(c.every, c.next, from, until).length, inside = c.next >= from && c.next <= until;
      owed = c.pence * (hits - (c.paid && inside ? 1 : 0) + (!c.paid && c.next < from ? 1 : 0));
    }
    const base = p.now - (p.aside ?? 0) - all(p.spend) - owed;
    assert.equal(b.end.sure, base + all(p.income.filter((x) => x.sure)), `plan ${n}`);
    assert.equal(b.end.hoped, base + all(p.income), `plan ${n}, if everything comes`);
    assert.equal(b.rows.length, daysBetween(from, until) + 1);
    assert.equal(b.lowest.pence, Math.min(...b.rows.map((x) => x.sure)));
    assert.equal(!!b.short, b.lowest.pence < 0);
    assert.ok(b.rows.every((x) => Number.isInteger(x.sure) && Number.isInteger(x.hoped) && x.hoped >= x.sure));
    assert.deepEqual(p, was, "the plan is only read");
  }
});

test("what if: shows before and after, and never changes the plan", () => {
  const p = plan({ income: [inc(5000, "2027-01-02")], spend: [out(1000, "2026-12-29")], charge: charge() }), was = structuredClone(p);
  Object.freeze(p); Object.freeze(p.spend); Object.freeze(p.spend[0]); Object.freeze(p.income);
  const add = whatIf(p, { list: "spend", item: out(800, "2026-12-30", { id: "new", label: "Travel" }) });
  assert.deepEqual([add.before.available.pence, add.after.available.pence, add.plan.spend.length], [1500, 700, 2]);
  const move = whatIf(p, { item: { ...p.spend[0], date: "2027-01-03" } });
  assert.deepEqual([move.after.available.pence, move.after.end.sure - move.before.end.sure, move.plan.spend.length], [2500, 0, 1]);
  assert.equal(whatIf(p, { remove: p.spend[0].id }).after.end.sure - 1000, add.before.end.sure);
  assert.equal(whatIf(p, { aside: 500 }).after.available.pence, 1000);
  assert.equal(whatIf(p, { charge: null }).plan.charge, null);
  move.plan.income[0].pence = 1;
  assert.deepEqual(p, was);
});

test("bad input gets one plain sentence, not a wrong answer", () => {
  const bad = [null, plan({ now: 10.5 }), plan({ now: -1 }), plan({ now: "40" }), plan({ now: NaN }), plan({ until: "2026-12-25" }), plan({ until: "2027-02-30" }), plan({ until: "2029-01-01" }), plan({ aside: -5 }),
    plan({ income: null }), plan({ income: [inc(100, "2027-01-01", { sure: undefined })] }), plan({ spend: [out(0, "2027-01-01")] }), plan({ spend: [out(5, "soon")] }), plan({ spend: [out(5, "2027-01-01", { every: "daily" })] }),
    plan({ spend: [out(5, "2027-01-01", { label: " " })] }), plan({ charge: charge({ paid: undefined }) }), plan({ charge: charge({ next: "" }) }), plan({ charge: charge({ pence: 1.5 }) }), plan({ charge: charge({ every: "" }) })];
  for (const p of bad) {
    assert.match(problem(p), /^[A-Z].+\.$/);
    assert.throws(() => workOut(p), { message: problem(p) });
  }
  assert.throws(() => whatIf(plan(), { item: out(-5, "2027-01-01") }));
  assert.equal(problem(plan({ income: [inc(1, "2027-01-01")], charge: charge() })), "");
});

test("typed amounts: read, asked about, or refused, never guessed", () => {
  for (const [t, p] of [["£8", 800], ["8.50", 850], ["8.5", 850], [" £ 1,200 ", 120000], ["1,200.05", 120005], ["0", 0], ["0.07", 7]]) assert.deepEqual(readAmount(t), { pence: p }, t);
  for (const [t, p] of [["8,50", 850], ["8,5", 850], ["£12,00", 1200], ["8 50", 850], ["50p", 50]]) assert.deepEqual(readAmount(t), { maybe: p }, t);
  for (const t of ["", "-5", "8.505", "about 8", "1.200", "1,2,3", "0,500", "8.", "1e3", "12345678", null]) assert.deepEqual(readAmount(t), {}, String(t));
});
