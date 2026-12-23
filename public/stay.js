// A stay is a series of plans, like chapters. Earlier plans are kept in r.plans; r.roadmap is the current one.
// Pure, shared by the server (to close a plan), the browser and the tests.
import { stopsFor } from "./journey.js";

const DAY = 864e5;
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
export const addDays = (d, n) => iso(Date.parse(d) + n * DAY);

// Whole calendar months from a to b (14 Oct to 13 Nov is 0, to 14 Nov is 1).
export function monthsBetween(a, b) {
  const x = new Date(`${a}T00:00:00Z`), y = new Date(`${b}T00:00:00Z`);
  const m = (y.getUTCFullYear() - x.getUTCFullYear()) * 12 + y.getUTCMonth() - x.getUTCMonth() - (y.getUTCDate() < x.getUTCDate() ? 1 : 0);
  return Math.max(0, m);
}
// "3 days in", "6 weeks in", "9 months in".
export function stayLength(moveIn, today) {
  const d = Math.max(0, days(moveIn, today)), m = monthsBetween(moveIn, today);
  if (d < 7) return `${d} day${d === 1 ? "" : "s"} in`;
  if (m < 2) return `${Math.floor(d / 7)} week${d < 14 ? "" : "s"} in`;
  return `${m} months in`;
}
// Week 1 is the plan's first seven days.
export const planWeek = (start, today) => Math.floor(days(start, today) / 7) + 1;

// How a plan went, from its stops: done with proof, talk only, missed (passed with no note), not reached.
export function planOutcome(r, plan, today) {
  const stops = stopsFor({ ...r, roadmap: plan }, today), n = (s) => stops.filter((x) => x.state === s).length;
  return { total: stops.length, done: n("done"), talk: n("talk"), missed: n("overdue"), notReached: n("upcoming") + n("current") + n("tried") };
}
// Close the current plan when a new one starts (rebuilt, or a new risk assessment or support plan at a review). Nothing is overwritten.
export const closePlan = (r, plan, today) => ({ ...plan, start: plan.start ?? r.moveIn, end: today, length: plan.weeks.length, outcome: planOutcome(r, plan, today) });

// Every plan in order, numbered from 1. The current one's end is when its weeks run out.
export function plans(r) {
  const past = (r.plans ?? []).map((p, i) => ({ ...p, n: i + 1, length: p.length ?? p.weeks.length }));
  if (!r.roadmap) return past;
  const start = r.roadmap.start ?? r.moveIn, length = r.roadmap.weeks.length;
  return [...past, { ...r.roadmap, n: past.length + 1, start, end: addDays(start, length * 7 - 1), length, current: true }];
}

// "Plan 2 of 3 · week 6 of 12 · 9 months in"
export function stayLine(r, today) {
  const list = plans(r), cur = list.find((p) => p.current), total = cur ? list.length : list.length + 1;
  const where = !cur ? "weekly plan not built yet"
    : today < cur.start ? `starts ${cur.start}`
      : planWeek(cur.start, today) > cur.length ? `all ${cur.length} weeks passed: time for a review`
        : `week ${planWeek(cur.start, today)} of ${cur.length}`;
  return `Plan ${total} of ${total} · ${where} · ${stayLength(r.moveIn, today)}`;
}
