// Outcome tracking and the growth tree's facts, counted in code from SIGNED notes only (r.notes never holds a draft).
// No AI, nothing guessed: a step counts once a signed note says it happened, and who did it is what the note says.
// Pure, so the browser, the server (team view, RSL figures) and the tests share it.
import { sessions, goalsOf, openItems } from "./timeline.js";
import { actionState, stepRef } from "./todo.js";
import { scoreHistory } from "./journey.js";

const DAY = 864e5;
export const WINDOWS = [4, 8, 12]; // weeks
export const MIN_STEPS = 2; // fewer steps done than this in a window: "not enough yet", never a share
const back = (d, days) => new Date(Date.parse(`${d}T00:00:00Z`) - days * DAY).toISOString().slice(0, 10);
const low = (x) => String(x ?? "").trim().toLowerCase();
const firstOf = (r) => String(r.name ?? "").split(" ")[0];
const ukDay = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
export const DONE = new Set(["alone", "together", "worker", "done"]); // "done": the note gives no who

// Who did a step, from the step's own "who": the resident alone, together with them, or staff (the worker).
export function whoDid(who, name) {
  const w = low(who), full = low(name), first = full.split(" ")[0];
  if (!w || !first) return "";
  if (w === full || w === first) return "alone";
  return new RegExp(`(^|[^a-z])${first.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z]|$)`).test(w) ? "together" : "worker";
}

// A session step's result, read back from the line live.js stepResults() writes: "<step>: <result>( (<what they typed>))".
// shortcut: read by its fixed wording; if live.js changes those words, change SAYS too (a test covers each one).
const SAYS = [[/^\S+ did it alone$/, "alone"], [/^done together with \S+$/, "together"], [/^(tried, not finished|blocked|not done today)$/, "failed"], [/^\S+ (declined|said no)$/, "declined"], [/^done$/, "done"]]; // \S+: their first name
export function readResult(line) {
  const t = String(line ?? "");
  for (let i = t.indexOf(": "); i > 0; i = t.indexOf(": ", i + 1)) {
    const rest = t.slice(i + 2), say = rest.includes(" (") ? rest.slice(0, rest.indexOf(" (")) : rest;
    const hit = SAYS.find(([rx]) => rx.test(say));
    if (hit) return { text: t.slice(0, i).trim(), how: hit[1] };
  }
  return null; // "not discussed", or not a result line
}

// Every step result in the signed notes, oldest first: { date, noteId, on: [risks and goals], text, how }.
// how: alone | together | worker | done | partly | failed | declined. Two sources, both signed: the session's step taps (stepResults,
// tap: true) and last time's next steps marked done or not done (followUps), with who from the step as agreed. Only the second is
// real life between visits, so only those count towards "done alone". "Partly" is its own result: never a success, never a failure.
export function stepEvents(r) {
  const list = sessions(r).filter((s) => s.type !== "Missed").sort((a, b) => a.date.localeCompare(b.date)), out = [];
  for (const s of list) {
    const on = [...s.risks, ...s.goals];
    for (const line of s.stepResults ?? []) { const x = readResult(line); if (x) out.push({ date: s.date, noteId: s.id, on, text: x.text, how: x.how, tap: true }); }
    for (const f of s.followUps ?? []) {
      const from = list.find((m) => m.date === f.from && m.nextSteps.some((x) => x.text === f.text)), step = from?.nextSteps.find((x) => x.text === f.text);
      const how = f.status === "done" ? whoDid(step?.who, r.name) || "done" : f.status === "partly" ? "partly" : ["no", "blocked"].includes(f.status) ? "failed" : ""; // "changed": they changed their mind, which is not a result
      if (how) out.push({ date: s.date, noteId: s.id, on: from ? [...from.risks, ...from.goals] : on, text: String(f.text ?? "").trim(), how });
    }
  }
  return out;
}

// Agreed next steps done in the last `weeks` weeks (to today), and in the same length of time before that.
export function independence(events, today, weeks) {
  const from = back(today, weeks * 7), before = back(today, weeks * 14);
  const tally = (a, b) => { const d = events.filter((e) => !e.tap && e.date > a && e.date <= b && DONE.has(e.how)); return { alone: d.filter((e) => e.how === "alone").length, done: d.length }; };
  const now = tally(from, today), prev = tally(before, from), share = (x) => (x.done >= MIN_STEPS ? x.alone / x.done : null);
  const a = share(now), b = share(prev);
  return { weeks, ...now, before: prev, enough: a != null, share: a, trend: a == null || b == null ? null : a > b ? "up" : a < b ? "down" : "same" };
}
// One plain sentence. Says so plainly when there is not enough yet.
export function independenceLine(first, x) {
  if (!x.enough) return `Not enough yet for the last ${x.weeks} weeks: ${x.done ? `only ${x.done} agreed step${x.done === 1 ? "" : "s"} done` : "no agreed steps done"} in signed notes. It needs ${MIN_STEPS} or more.`;
  const was = `${x.before.alone} of ${x.before.done}`;
  const then = x.trend === "up" ? `, up from ${was}` : x.trend === "down" ? `, down from ${was}` : x.trend === "same" ? `, the same share as before (${was})` : ". Not enough before that to compare";
  return `${first} did ${x.alone} of ${x.done} agreed steps alone in the last ${x.weeks} weeks${then}.`;
}

// Each risk (with its score) and support plan goal: sessions on it, steps agreed and done and by whom, outcomes with their notes,
// and for a risk its score over time (move-in, plans, reviews, now; a change only when the score changed).
export function progress(r, today, events = stepEvents(r)) {
  const list = sessions(r).filter((s) => s.type !== "Missed").sort((a, b) => a.date.localeCompare(b.date)), hist = scoreHistory(r, today);
  const items = [...(r.risks ?? []).map((k) => ({ name: k.name, kind: "risk", score: k.score })), ...goalsOf(r).filter((g) => !(r.risks ?? []).some((k) => k.name === g)).map((g) => ({ name: g, kind: "goal" }))];
  return items.map((it) => {
    const on = list.filter((s) => s.risks.includes(it.name) || s.goals.includes(it.name)), ev = events.filter((e) => e.on.includes(it.name));
    const count = (how) => ev.filter((e) => e.how === how).length, done = ev.filter((e) => DONE.has(e.how)).length;
    const scores = it.kind === "risk" ? hist.map((h) => ({ date: h.date, score: h.risks.find((x) => x.name === it.name)?.score })).filter((h) => h.score != null)
      .filter((h, i, a) => i === 0 || h.score !== a[i - 1].score || i === a.length - 1) : [];
    return { ...it, sessions: on.length, last: on.at(-1)?.date ?? null,
      // agreed: next steps agreed in its sessions, plus session steps worked on there (any result but "not discussed")
      agreed: on.reduce((n, s) => n + s.nextSteps.length + (s.stepResults ?? []).filter(readResult).length, 0),
      done, by: { alone: count("alone"), together: count("together"), worker: count("worker"), unknown: count("done") }, failed: count("failed"), partly: count("partly"), declined: count("declined"),
      outcomes: on.filter((s) => s.outcome === "Outcome achieved").map((s) => ({ date: s.date, noteId: s.id, text: s.outcomeText || s.title })), scores };
  });
}

// One goal or risk from its start to now, from signed notes only: the first session on it, the support given (steps done with
// or for them; the sessions themselves when none is recorded), what they now do alone, and the open steps still to do.
export function goalStory(r, name, events = stepEvents(r)) {
  const on = sessions(r).filter((s) => s.type !== "Missed" && (s.risks.includes(name) || s.goals.includes(name))).sort((a, b) => a.date.localeCompare(b.date)), ev = events.filter((e) => e.on.includes(name));
  const visit = (s) => ({ date: s.date, noteId: s.id, text: s.title }), helped = ev.filter((e) => ["together", "worker"].includes(e.how));
  const last = new Map(ev.map((e) => [low(e.text), e])); // a step done alone once and not since is not something they now do alone
  const closed = new Set(actionState(r).filter((a) => a.status !== "open").map((a) => a.ref)); // done or dropped on the Actions tab
  return { start: on[0] ? visit(on[0]) : null, support: (helped.length ? helped : on.map(visit)).toReversed(), alone: [...last.values()].filter((e) => e.how === "alone" && !e.tap).toReversed(), // a tap in a visit is not something they now do
    left: openItems(r).filter((x) => !x.attempt && !closed.has(stepRef(x)) && on.some((s) => (x.noteId ? s.id === x.noteId : s.date === x.from))) };
}

// Things to look at, in words. kind: quiet | worker | stuck | noOutcome.
export function progressFlags(r, today, items = progress(r, today), events = stepEvents(r)) {
  const f = firstOf(r), out = [], w4 = back(today, 28), w8 = back(today, 56);
  for (const it of items) {
    if ((it.kind === "risk" || it.sessions) && (it.last ? it.last <= w4 : r.moveIn <= w4))
      out.push({ kind: "quiet", on: it.name, text: it.last ? `No session on ${it.name} for ${Math.floor((Date.parse(today) - Date.parse(it.last)) / (7 * DAY))} weeks (last ${ukDay(it.last)}).` : `No session on ${it.name} since ${f} moved in.` });
    const recent = events.filter((e) => e.on.includes(it.name) && e.date > w8 && DONE.has(e.how));
    if (recent.length >= 3 && recent.every((e) => e.how === "worker")) out.push({ kind: "worker", on: it.name, text: `Staff took every step on ${it.name} in the last 8 weeks (${recent.length} of ${recent.length}). Could ${f} try the next one, with you there?` });
    if (it.kind === "risk" && it.score >= 5 && r.moveIn <= w8 && !it.outcomes.some((o) => o.date > w8)) out.push({ kind: "noOutcome", on: it.name, text: `${it.name} is scored ${it.score}/10 and has no outcome reached in 8 weeks.` });
  }
  const fails = new Map();
  for (const e of events) if (e.how === "failed" && e.text) { const k = low(e.text), x = fails.get(k) ?? { text: e.text, n: 0, last: e.date }; x.n++; x.last = e.date; fails.set(k, x); }
  for (const x of fails.values()) if (x.n >= 3) out.push({ kind: "stuck", on: "", text: `"${x.text}" has not worked ${x.n} times (last ${ukDay(x.last)}). Try a smaller step or another way.` });
  return out;
}

// One row of the team view. Figures and flag words only; the name is for staff who may see this tenant.
export function teamRow(r, today, weeks = 8) {
  const ev = stepEvents(r), x = independence(ev, today, weeks), flags = progressFlags(r, today, progress(r, today, ev), ev);
  return { id: r.id, name: r.name, worker: r.worker || "No key worker", alone: x.alone, done: x.done, before: x.before, enough: x.enough, share: x.share, trend: x.trend, flags: flags.map((f) => f.text) };
}
const TREND = { up: 2, same: 1, down: 0 };
export const TEAM_SORTS = { worker: "Key worker", share: "Steps done alone", trend: "Trend", flags: "Flags", name: "Name" };
export const PAGE = 50;
// Sort and page the team rows. sort: a TEAM_SORTS key. Figures with "not enough yet" go last when sorting by share or trend.
export function teamPage(rows, { sort = "worker", worker = "", page = 1 } = {}) {
  const by = {
    worker: (a, b) => a.worker.localeCompare(b.worker) || a.name.localeCompare(b.name),
    name: (a, b) => a.name.localeCompare(b.name),
    share: (a, b) => (a.share ?? 2) - (b.share ?? 2) || a.name.localeCompare(b.name), // lowest share first: who may need more support to do it alone
    trend: (a, b) => (TREND[a.trend] ?? 3) - (TREND[b.trend] ?? 3) || a.name.localeCompare(b.name),
    flags: (a, b) => b.flags.length - a.flags.length || a.name.localeCompare(b.name),
  }[sort] ?? null;
  const list = rows.filter((x) => !worker || x.worker === worker).sort(by ?? ((a, b) => a.worker.localeCompare(b.worker))), pages = Math.max(1, Math.ceil(list.length / PAGE)), p = Math.min(Math.max(1, Number(page) || 1), pages);
  return { rows: list.slice((p - 1) * PAGE, p * PAGE), total: list.length, page: p, pages, sort: by ? sort : "worker", workers: [...new Set(rows.map((x) => x.worker))].sort() };
}

// For the Whole file export (wholefile.js): one row per goal or risk, the share done alone per window, and the tree's facts.
export const PROGRESS_COLUMNS = ["Goal or risk", "Kind", "Figures", "Outcomes reached", "Risk score over time"];
export const progressRows = (r, today) => {
  const ev = stepEvents(r), f = firstOf(r), p = treeParts(r, ev), n = (k, w) => `${k} ${w}${k === 1 ? "" : "s"}`;
  return [...WINDOWS.map((w) => ["Doing it alone", `Last ${w} weeks`, independenceLine(f, independence(ev, today, w)), "", ""]),
    ...progress(r, today, ev).map((it) => [it.name, it.kind === "risk" ? `Risk ${it.score}/10` : "Goal", `${it.sessions} sessions; steps ${it.agreed} agreed, ${it.done} done (${it.by.alone} alone, ${it.by.together} together, ${it.by.worker} by staff)`,
      it.outcomes.map((o) => `${o.date}: ${o.text}`).join("; "), it.scores.map((s) => `${s.date} ${s.score}/10`).join(" → ")]),
    ...progressFlags(r, today, undefined, ev).map((x) => ["Flag", "", x.text, "", ""]),
    ["Growth tree", treeOn(r) ? "On" : "Off", `${n(p.leaves.length, "step")} done alone, ${n(p.branches.length, "outcome")} reached, ${n(p.flowers.length, "milestone")} given`, p.flowers.map((x) => `${x.date}: ${x.text}`).join("; "), ""]];
};

// ---------- The growth tree ----------
// Its parts, oldest first, from signed notes and given awards only: never from the number of sessions, and never fewer later
// (signed notes are never edited and a given award can't be taken back).
// leaves: steps the resident did alone. branches: outcomes reached (signed, with proof). flowers: milestone awards given.
export function treeParts(r, events = stepEvents(r)) {
  const signed = new Map((r.notes ?? []).map((n) => [n.id, n]));
  return {
    leaves: events.filter((e) => e.how === "alone").map((e) => ({ date: e.date, noteId: e.noteId, text: e.text })),
    branches: sessions(r).filter((s) => s.outcome === "Outcome achieved").sort((a, b) => a.date.localeCompare(b.date)).map((s) => ({ date: s.date, noteId: s.id, text: s.outcomeText || s.title })),
    flowers: (r.growth?.awards ?? []).filter((a) => a.given && signed.has(a.given.noteId)).map((a) => ({ date: signed.get(a.given.noteId).date, noteId: a.given.noteId, text: a.text }))
      .sort((a, b) => a.date.localeCompare(b.date)),
  };
}
// Everyone has a tree until they turn it off: some adults find it patronising. Older records say on: false when nobody chose, so only a logged "off" counts.
export const treeOn = (r) => r.growth?.on === true || !r.growth?.log?.some((x) => x.what === "Tree turned off");

// A change to the tree settings (POST /api/growth), checked here so the server and the tests agree. Returns the new growth
// record; throws a plain-English message. g: the current record; notes: the tenant's signed notes; me: who; now: ISO time.
// choices: what a certificate may be made for (growthplus.js certChoices), worked out from their records.
export function growthOp(g0, b, notes, me, now, choices = []) {
  const g = structuredClone(g0 ?? { awards: [], log: [] }), bad = (m) => { throw Object.assign(new Error(m), { status: 400 }); };
  g.awards ??= []; g.log ??= [];
  const award = () => g.awards.find((a) => a.id === b.award) ?? bad("That award is not on file.");
  if (b.op === "on") { g.on = b.on === true; g.log.push({ what: g.on ? "Tree turned on" : "Tree turned off", by: me, at: now }); }
  else if (b.op === "set") {
    const name = { streaks: "Streaks", certs: "Certificates" }[b.key] ?? bad("Pick what to turn on or off.");
    g[b.key] = b.on === true; g.log.push({ what: `${name} turned ${g[b.key] ? "on" : "off"}`, by: me, at: now });
  } else if (b.op === "view") g.log.push({ what: "Resident's own view shown to them", by: me, at: now });
  else if (b.op === "cert") {
    if (g.certs === false) bad("Certificates are turned off for this person.");
    const c = choices.find((x) => x.key === b.key) ?? bad("There is nothing on file to make that certificate for.");
    g.made ??= [];
    if (g.made.some((x) => x.key === c.key)) bad("That certificate was already made. Print it again from the list.");
    g.made.push({ id: `c${g.made.length + 1}`, key: c.key, text: c.what, date: c.date, by: me, at: now });
    g.log.push({ what: `Certificate made: ${c.what}`, by: me, at: now });
  }
  else if (b.op === "add") {
    const text = String(b.text ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
    if (text.length < 3) bad("Write the milestone in their words, e.g. Opened my own post for a month.");
    if (g.awards.filter((a) => !a.given).length >= 6) bad("There are 6 milestones waiting already. Give or remove one first.");
    g.awards.push({ id: `a${g.awards.length + 1}`, text, by: me, at: now });
  } else if (b.op === "give") {
    const a = award(), n = notes.find((x) => x.id === b.note);
    if (a.given) bad("This award was already given.");
    if (!n || n.contact === "Missed") bad("Pick the signed note that shows it happened.");
    a.given = { noteId: n.id, date: n.date, by: me, at: now };
  } else if (b.op === "remove") {
    const a = award();
    if (a.given) bad("A given award stays on the tree. The tree never loses anything.");
    g.awards = g.awards.filter((x) => x !== a);
    g.log.push({ what: `Milestone removed: ${a.text}`, by: me, at: now });
  } else if (b.op === "seen") {
    const n = (k) => Math.max(Number(g.seen?.[k]) || 0, Math.min(10000, Number(b[k]) || 0)); // only ever goes up
    g.seen = { leaves: n("leaves"), branches: n("branches"), flowers: n("flowers"), blossoms: n("blossoms"), at: now };
  } else bad("Pick what to change.");
  return g;
}
