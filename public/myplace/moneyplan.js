// My real plan, the sums only: no page, no saving. Money is whole pence. Days are "YYYY-MM-DD" and always worked out in UTC,
// so a clock change can never lose or repeat a day.
import { pence } from "../flows/debts.js";

const DAY = 864e5, MOST = 99_999_999, STEP = { week: 7, fortnight: 14, "4weeks": 28 };
export const EVERY = [["once", "Just once"], ["week", "Every week"], ["fortnight", "Every 2 weeks"], ["4weeks", "Every 4 weeks"], ["month", "Every month"]];
export const SAME_DAY = "If money comes in and goes out on the same day, the money in is counted first.";

const ms = (d) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8));
const iso = (n) => new Date(n).toISOString().slice(0, 10);
export const addDays = (d, n) => iso(ms(d) + n * DAY);
export const daysBetween = (a, b) => (ms(b) - ms(a)) / DAY;
export const isDay = (d) => typeof d === "string" && /^20\d\d-\d\d-\d\d$/.test(d) && !Number.isNaN(ms(d)) && iso(ms(d)) === d;

// What was typed → { pence }, { maybe } (ask them), or {} (cannot read it). "8,50" could be £8.50 or a slip, so it is never guessed.
export function readAmount(text) {
  const t = String(text ?? "").trim().replace(/^£\s*/, ""), p = /^0\d*,/.test(t) ? null : pence(t);
  if (p !== null) return { pence: p };
  const m = t.match(/^(\d{1,6})[, ](\d{1,2})$/), only = t.match(/^(\d{1,3})\s*p$/i);
  return m ? { maybe: pence(`${m[1]}.${m[2]}`) } : only ? { maybe: +only[1] } : {};
}

// Every date something falls on, from..until. Monthly always counts from the first date, so the 31st comes back after a short month.
export function datesFor(every, first, from, until) {
  if (every === "once") return first >= from && first <= until ? [first] : [];
  const out = [];
  if (every === "month") {
    const y = +first.slice(0, 4), m = +first.slice(5, 7) - 1, day = +first.slice(8);
    for (let k = Math.max(0, (+from.slice(0, 4) - y) * 12 + +from.slice(5, 7) - 1 - m); ; k++) {
      const last = new Date(Date.UTC(y, m + k + 1, 0)).getUTCDate(), d = iso(Date.UTC(y, m + k, Math.min(day, last)));
      if (d > until) return out;
      if (d >= from) out.push(d);
    }
  }
  const step = STEP[every];
  for (let d = addDays(first, Math.max(0, Math.ceil(daysBetween(first, from) / step)) * step); d <= until; d = addDays(d, step)) out.push(d);
  return out;
}

// The last service charge date that has already gone by, or "".
export const chargeGone = (c, today) => (c && c.next < today ? datesFor(c.every, c.next, c.next, addDays(today, -1)).at(-1) : "");

// "" when the plan can be worked out, or one plain sentence saying what to check.
export function problem(plan) {
  const money = (p, min) => Number.isInteger(p) && p >= min && p <= MOST;
  if (!plan || typeof plan !== "object") return "There is no plan to work out yet.";
  if (!money(plan.now, 0)) return "Check how much you have now. Type it like 8 or 8.50.";
  if (!isDay(plan.from) || !isDay(plan.until)) return "Check the dates your plan starts and ends.";
  if (plan.until < plan.from) return "The end date is before the start. Pick a later day.";
  if (daysBetween(plan.from, plan.until) > 366) return "Pick an end date in the next 12 months.";
  if (plan.aside != null && !money(plan.aside, 0)) return "Check how much you want to set aside.";
  for (const list of ["income", "spend"]) {
    if (!Array.isArray(plan[list])) return "Part of this plan is missing.";
    for (const x of plan[list]) {
      const name = typeof x?.label === "string" && x.label.trim();
      if (!name) return "One thing in your plan has no name.";
      if (!money(x.pence, 1)) return `Check the amount for ${name}.`;
      if (!isDay(x.date)) return `Check the date for ${name}.`;
      if (!EVERY.some(([k]) => k === x.every)) return `Check how often ${name} happens.`;
      if (list === "income" && typeof x.sure !== "boolean") return `Say if you are sure ${name} will come.`;
    }
  }
  const c = plan.charge;
  if (c != null && !money(c.pence, 1)) return "Check the amount for your service charge.";
  if (c != null && !isDay(c.next)) return "Check the date for your service charge.";
  if (c != null && !EVERY.some(([k]) => k === c.every)) return "Check how often your service charge is due.";
  if (c != null && typeof c.paid !== "boolean") return "Say if your service charge is already paid.";
  return "";
}

// Everything going out, with its date. A paid charge is left out once, the next one is not. An unpaid one from before the
// plan starts is still owed, so it counts on the first day.
function moneyOut({ spend, charge: c, from, until }) {
  const out = spend.flatMap((x) => datesFor(x.every, x.date, from, until).map((date) => ({ id: x.id, label: x.label, pence: x.pence, date, kind: "spend" })));
  if (!c) return out;
  const line = { id: "charge", label: "Service charge", pence: c.pence, kind: "charge" };
  const due = datesFor(c.every, c.next, from, until).filter((d) => !(c.paid && d === c.next)).map((date) => ({ ...line, date }));
  if (!c.paid && c.next < from) due.unshift({ ...line, date: from, was: chargeGone(c, from) });
  return [...due, ...out];
}

// First day it goes below zero: how much then, the most it is short by, the day it is back, and what falls on or after it.
function shortfall(rows, key) {
  const i = rows.findIndex((r) => r[key] < 0);
  if (i < 0) return null;
  const rest = rows.slice(i), low = rest.reduce((a, r) => (r[key] < a[key] ? r : a));
  return { date: rows[i].date, pence: -rows[i][key], most: -low[key], mostDate: low.date, back: rest.find((r) => r[key] >= 0)?.date ?? null,
    affects: rest.flatMap((r) => r.out.map((x) => ({ ...x, short: r[key] < 0 }))) };
}

// Plan → one row a day. sure = only money they are sure of; hoped = the same if the unsure money comes too.
export function workOut(plan) {
  const bad = problem(plan);
  if (bad) throw new Error(bad);
  const { from, until } = plan, start = plan.now - (plan.aside ?? 0);
  const rows = Array.from({ length: daysBetween(from, until) + 1 }, (_, i) => ({ date: addDays(from, i), in: [], out: [] }));
  const on = (d) => rows[daysBetween(from, d)];
  for (const x of plan.income) for (const date of datesFor(x.every, x.date, from, until)) on(date).in.push({ id: x.id, label: x.label, pence: x.pence, date, sure: x.sure });
  for (const x of moneyOut(plan)) on(x.date).out.push(x);
  const sum = (a) => a.reduce((t, x) => t + x.pence, 0);
  let sure = start, hoped = start;
  for (const r of rows) {
    const out = sum(r.out);
    r.sure = sure += sum(r.in.filter((x) => x.sure)) - out;
    r.hoped = hoped += sum(r.in) - out;
  }
  const low = rows.reduce((a, r) => (r.sure < a.sure ? r : a));
  // Money dated the first day is already in that day's balance, so "next" starts the day after.
  const pay = rows.slice(1).find((r) => r.in.some((x) => x.sure)), last = pay ? rows[daysBetween(from, pay.date) - 1] : rows.at(-1);
  return { rows, start, end: { sure, hoped }, lowest: { pence: low.sure, date: low.date }, next: pay ? { date: pay.date, labels: pay.in.filter((x) => x.sure).map((x) => x.label) } : null,
    available: { pence: last.sure, hoped: last.hoped, date: last.date }, short: shortfall(rows, "sure"), shortHoped: shortfall(rows, "hoped") };
}

// Try a change without touching the plan. change: { list: "spend"|"income", item } adds it, or swaps the one with the same id;
// { list, remove: id }; or any of { now, from, until, charge, aside }.
export function whatIf(plan, change = {}) {
  const { list = "spend", item, remove, ...rest } = change, after = structuredClone({ ...plan, ...rest });
  if (item) {
    const i = after[list].findIndex((x) => x.id === item.id);
    i < 0 ? after[list].push(structuredClone(item)) : (after[list][i] = structuredClone(item));
  }
  if (remove) after[list] = after[list].filter((x) => x.id !== remove);
  return { plan: after, before: workOut(plan), after: workOut(after) };
}
