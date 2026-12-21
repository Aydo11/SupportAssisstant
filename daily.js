// Daily audit: code checks only (no AI), so it is free and instant.
// For one day: every session, missed visit and welfare call, whether it was signed and audited on the day, its RAG,
// what is still unsigned, what was written after the day, and rule findings that are new that day.
// people: [{ r: resident with notes and proofs, session: open (unsigned) session or null, draftRag: RAG of its draft or null }]
import { checkFile, crowd } from "./audit.js";
import { sessions, onTime, signedLine } from "./public/timeline.js";
import { isMissed } from "./public/attempt.js";

const TZ = "Europe/London"; // "the day" is the UK working day, not UTC
export const ukDay = (t) => new Date(t).toLocaleDateString("en-CA", { timeZone: TZ });
export const ukTime = (t) => new Date(t).toLocaleTimeString("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
export const addDays = (d, k) => new Date(Date.parse(`${d}T00:00:00Z`) + k * 864e5).toISOString().slice(0, 10);
const gap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
// Older notes only have a written date, no time.
const signedDay = (n) => n.recordedOn ?? (n.createdAt ? ukDay(n.createdAt) : n.created ?? n.date);
export const kindOf = (n) => (/miss/i.test(n.contact ?? "") || isMissed(n) ? "Missed visit" : n.welfare || /welfare/i.test(n.title ?? "") ? "Welfare check" : "Session");
export const STATUS = { audited: "Audited ✓", waiting: "Waiting to sign", red: "RED to fix", late: "Written late", missing: "Missing" };

// Is the day over? True once the close time has passed on that day, or on any later day.
export const isClosed = (day, now, closeAt) => ukDay(now) > day || (ukDay(now) === day && ukTime(now) >= closeAt);

// The day's list, no findings. Used for the screen and the 4-week trend.
export function dayItems(people, day, rowsOf = sessions) {
  const items = [];
  for (const { r, session, draftRag } of people) {
    if (day < r.moveIn) continue;
    const rows = rowsOf(r);
    for (const n of rows.filter((x) => x.date === day)) {
      const kind = kindOf(n), onDay = signedDay(n) === day;
      items.push({ id: r.id, resident: r.name, worker: n.worker, kind, noteId: n.id, title: n.title, signed: true, signedAt: n.createdAt ?? n.created ?? "", onDay, rag: n.rag ?? null,
        ...(n.signedMins != null && !onTime(n) && { overTime: signedLine(n) }), // over the session and write-up time: listed, not a finding
        status: n.rag === "RED" ? "red" : onDay ? "audited" : "late",
        flags: [...(kind === "Session" && !n.hasProof ? ["No proof"] : []), ...(kind === "Session" && !n.nextSteps.length ? ["No next step"] : []), ...(n.lateEntry ? ["Late entry"] : []), ...(n.attempt?.kind ? [n.attempt.kind === "moved" ? "Moved to another day" : "Declined"] : n.attempt ? [`Tried ${n.attempt.tries.length} ${n.attempt.tries.length === 1 ? "thing" : "things"}`] : [])] }); // evidence of effort
    }
    if (session?.date === day)
      items.push({ id: r.id, resident: r.name, worker: session.worker, kind: "Session", startedAt: session.startedAt, signed: false, onDay: false, rag: draftRag ?? null, status: draftRag === "RED" ? "red" : "waiting", flags: [] });
    // Missing: weekly contact due or overdue (7+ days since the last contact), or an agreed next step due that day, and nothing on file for the day.
    if (!rows.some((x) => x.date === day) && session?.date !== day) {
      const last = rows.filter((x) => x.date < day && x.type !== "Missed").at(-1);
      const since = gap(last?.date ?? r.moveIn, day), stepDue = last?.nextSteps.some((x) => x.due === day);
      if (since >= 7 || stepDue)
        items.push({ id: r.id, resident: r.name, worker: r.worker, kind: "Session", signed: false, onDay: false, rag: null, status: "missing", flags: [],
          title: stepDue ? "Agreed next step due today" : last ? `Weekly contact due (last contact ${since} days before)` : "First contact due" });
    }
  }
  return items;
}

const count = (items) => Object.fromEntries(Object.keys(STATUS).map((k) => [k, items.filter((x) => x.status === k).length]));

// Results worked out from one people list are kept with that list, so pages and runs asked for again reuse them.
// The list must not be changed once made (server.js makes a new one after anything is saved).
const MEMO = new WeakMap();
export const memo = (people, key, make) => { const m = MEMO.get(people) ?? MEMO.set(people, new Map()).get(people); if (!m.has(key)) m.set(key, make()); return m.get(key); };
// Each file's rule checks for one day: its notes cut by keep(note, day), checked against everyone else's cut the same way.
// Returns (index in people) => checkFile result. Two cuts that leave exactly the same notes share one set of results
// (the day audit and the worker audit usually do).
export function fileChecks(people, day, cut, keep) {
  return memo(people, `checks|${day}|${cut}`, () => {
    const lists = people.map(({ r }) => r.notes.filter((n) => keep(n, day))), known = memo(people, `checked|${day}`, () => []);
    let m = known.find((k) => k.lists.every((l, i) => l.length === lists[i].length && l.every((n, j) => n === lists[i][j])));
    if (!m) known.push((m = { lists, all: crowd(people.map(({ r }, i) => ({ name: r.name, notes: lists[i] }))), out: new Map() }));
    return (i) => {
      if (!m.out.has(i)) { const { r } = people[i]; m.out.set(i, checkFile({ ...r, proofs: r.proofs ?? [] }, m.lists[i], { crowd: m.all, skip: i }, { today: day })); }
      return m.out.get(i);
    };
  });
}

// The full day audit: list, findings new that day, whole-file checks, per-worker counts. Saved as one dated record.
export function dayAudit(people, day, { now = new Date(), closeAt = "17:30", kind = "on demand" } = {}) {
  const { items, findings, files, carried, workers } = memo(people, `day|${day}`, () => dayParts(people, day));
  const closed = isClosed(day, now, closeAt);
  return {
    day, kind, at: new Date(now).toISOString(), closeAt, closed, items, findings, files, carried, workers, counts: count(items), overTime: items.filter((x) => x.overTime),
    dayClosed: !items.some((x) => !x.signed && x.status !== "missing") && !carried.length,
    unsignedAfterClose: closed ? items.filter((x) => !x.signed && x.status !== "missing") : [],
  };
}
// The parts of the day audit that depend only on the files and the day (not on the time it is run).
function dayParts(people, day) {
  const items = dayItems(people, day);
  const findings = [], files = [], signedBy = new Map();
  for (const x of items) if (x.signed && !signedBy.has(x.id)) signedBy.set(x.id, x.worker);
  const check = fileChecks(people, day, "signed", (n, d) => signedDay(n) <= d); // each file as it stood at the end of the day
  for (const [i, { r }] of people.entries()) {
    if (day < r.moveIn) continue;
    const c = check(i);
    const sev = (s) => c.findings.filter((f) => f.severity === s).length;
    files.push({ id: r.id, name: r.name, worker: r.worker, rating: c.rating, critical: sev("Critical"), high: sev("High"), medium: sev("Medium"), autoRed: c.autoRed });
    for (const f of c.findings.filter((f) => ["copied", "batch"].includes(f.code) && f.date === day))
      findings.push({ code: f.code, title: f.title, detail: f.detail, id: r.id, resident: r.name, worker: signedBy.get(r.id) ?? r.worker });
  }
  for (const x of items) for (const flag of x.flags.filter((f) => f !== "Late entry"))
    findings.push({ code: flag === "No proof" ? "noProof" : "noNextStep", title: flag, detail: `${x.kind} on ${day}${x.title ? `: ${x.title}` : ""}`, id: x.id, resident: x.resident, worker: x.worker, noteId: x.noteId });
  // Sessions started on an earlier day and still not signed: not done on the day.
  const carried = people.filter((p) => p.session && p.session.date < day)
    .map(({ r, session }) => ({ id: r.id, resident: r.name, worker: session.worker, date: session.date, startedAt: session.startedAt }));
  const workers = [...new Set([...items, ...carried].map((x) => x.worker))].sort().map((worker) => {
    const mine = items.filter((x) => x.worker === worker);
    const counts = count(mine), open = counts.waiting + counts.red + carried.filter((x) => x.worker === worker).length;
    return { worker, counts, total: mine.length, dayClosed: open === 0 };
  });
  return { items, findings, files, carried, workers };
}

// Saved results are append-only: a run is added, never replaced. Called on each request, so it must be cheap when there is nothing to do.
// A "start" run for today, then a "close" run for each day once it is over (late runs for days the server was off are marked as such).
// shortcut: runs on page loads and API requests; a real job queue (or scheduler) is needed in production so days close with nobody online.
export function tick(runs, people, now = new Date(), closeAt = "17:30") {
  const today = ukDay(now), has = (day, kind) => runs.some((x) => x.day === day && x.kind === kind), added = [];
  // people may be a function, so the list is only built when a run is due.
  const add = (day, kind) => { if (typeof people === "function") people = people(); const run = dayAudit(people, day, { now, closeAt, kind }); runs.push(run); added.push(run); };
  for (const d of [...new Set([...runs.map((x) => x.day), addDays(today, -1)])].filter((d) => d < today && !has(d, "close")).sort()) add(d, "close");
  if (!has(today, "start")) add(today, "start");
  if (isClosed(today, now, closeAt) && !has(today, "close")) add(today, "close");
  return added;
}

// % of sessions and welfare calls signed and audited on the day, per week for 4 weeks, per worker and overall.
export function trend(people, today, weeks = 4) {
  return memo(people, `trend|${today}|${weeks}`, () => trendOf(people, today, weeks));
}
function trendOf(people, today, weeks) {
  const out = [];
  const seen = new Map(), rowsOf = (r) => seen.get(r) ?? seen.set(r, sessions(r)).get(r); // 28 days: each file's sessions worked out once
  for (let w = weeks - 1; w >= 0; w--) {
    const from = addDays(today, -7 * w - 6), to = addDays(today, -7 * w), items = [];
    for (let d = from; d <= to; d = addDays(d, 1)) items.push(...dayItems(people, d, rowsOf).filter((x) => x.kind !== "Missed visit" && x.status !== "missing"));
    const pct = (list) => ({ done: list.filter((x) => x.status === "audited").length, total: list.length });
    out.push({ from, to, overall: pct(items), workers: Object.fromEntries([...new Set(items.map((x) => x.worker))].map((k) => [k, pct(items.filter((x) => x.worker === k))])) });
  }
  return out;
}
