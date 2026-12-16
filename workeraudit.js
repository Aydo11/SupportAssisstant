// Worker audit: one worker across all their residents. Code only (no AI): reuses the file-audit rules (audit.js),
// the session view (timeline.js) and the day logic (daily.js). Scores are never changed by anything but these rules.
// people: [{ r: resident with notes and proofs, audit: latest saved file audit or null }]
import { checkFile, finalScores, ragFor } from "./audit.js";
import { sessions, openItems } from "./public/timeline.js";
import { addDays, ukDay, kindOf, memo, fileChecks } from "./daily.js";

const RANK = { RED: 0, AMBER: 1, GREEN: 2 };
const gap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const written = (n) => n.recordedOn ?? (n.createdAt ? ukDay(n.createdAt) : n.created ?? n.date);
const pct = (a, b) => (b ? Math.round((a / b) * 100) : null);
const round1 = (x) => Math.round(x * 10) / 10;
const SEV = { Critical: 0, High: 1, Medium: 2 };

// ---- Who may see what. shortcut: the role comes from the browser until sign-in exists; there are no teams yet, so a manager's team is everyone.
export const VIEW = { admin: "all", manager: "all", auditor: "all", worker: "own", rsl: "counts", agent: "counts" };
export const canOpen = (user, worker) => VIEW[user?.role] === "all" || (VIEW[user?.role] === "own" && user.name === worker);
export function listFor(user, rows) {
  const v = VIEW[user?.role];
  if (v === "all") return { rows };
  if (v === "own") return { rows: rows.filter((x) => x.worker === user.name) };
  const n = (rag) => rows.filter((x) => x.rag === rag).length, on = rows.map((x) => x.onDay).filter((x) => x != null);
  return { counts: { workers: rows.length, RED: n("RED"), AMBER: n("AMBER"), GREEN: n("GREEN"), onDay: on.length ? Math.round(on.reduce((a, b) => a + b, 0) / on.length) : null } };
}

// ---- The worker's residents: latest file audit if there is one, otherwise the rule-only estimate (same rules, no AI).
// The rule checks on one file against everyone else, worked out once per people list and day (the summary needs each file twice).
// people must not be changed once made (see memo in daily.js).
const check = (people, r, today) => {
  const i = memo(people, "at", () => new Map(people.map((p, k) => [p.r, k]))).get(r);
  if (i !== undefined) return fileChecks(people, today, "dated", (n, d) => n.date <= d)(i);
  return checkFile({ ...r, proofs: r.proofs ?? [] }, r.notes.filter((n) => n.date <= today), people.map((p) => ({ name: p.r.name, notes: p.r.notes.filter((n) => n.date <= today) })), { today }); // not in the list: checked against all of it
};
export function fileScore({ r, audit }, people, today) {
  if (audit?.version === 2) return { total: audit.total, rag: audit.rag, date: audit.today, from: "File audit" };
  const c = check(people, r, today);
  const { total } = finalScores(null, c.findings);
  return { total, rag: ragFor(total, c.autoRed), date: today, from: "Rule checks (no file audit yet)" };
}
// The RoomsNow rule: the worker's score is the average of their residents' scores; their RAG is the worst resident RAG.
export function rollup(scores) {
  if (!scores.length) return { avg: null, rag: null };
  return { avg: round1(scores.reduce((t, x) => t + x.total, 0) / scores.length), rag: scores.map((x) => x.rag).sort((a, b) => RANK[a] - RANK[b])[0] };
}

// ---- Record-keeping for notes the worker wrote between from and today.
// Each file's sessions, worked out once per people list (every worker's records walk every file).
const rowsOf = (people, r) => { const m = memo(people, "sessions", () => new Map()); if (!m.has(r)) m.set(r, sessions(r)); return m.get(r); };
export function records(worker, people, from, today) {
  const notes = people.flatMap(({ r }) => rowsOf(people, r).filter((n) => n.worker === worker && n.date >= from && n.date <= today).map((n) => ({ ...n, rid: r.id, rname: r.name, kind: kindOf(n) })));
  const late = notes.map((n) => ({ ...n, days: gap(n.date, written(n)) })).filter((n) => n.days > 0);
  const byDay = Object.groupBy(notes, written);
  const batches = Object.entries(byDay).filter(([, l]) => l.length >= 4).map(([day, l]) => ({ day, notes: l })).sort((a, b) => a.day.localeCompare(b.day));
  const copied = [], rids = new Set(notes.map((n) => n.rid));
  for (const { r } of people) {
    if (!rids.has(r.id)) continue;
    const c = check(people, r, today);
    for (const f of c.findings.filter((f) => f.code === "copied" && f.date >= from)) {
      const n = notes.find((x) => x.rid === r.id && x.date === f.date);
      if (n) copied.push({ ...n, detail: f.detail, quote: f.quote });
    }
  }
  const sess = notes.filter((n) => n.kind === "Session");
  return {
    notes, total: notes.length, onDay: notes.length - late.length, onDayPct: pct(notes.length - late.length, notes.length),
    late, avgLate: late.length ? round1(late.reduce((t, n) => t + n.days, 0) / late.length) : 0, batches, copied,
    theirIdea: sess.filter((n) => n.nextSteps.some((x) => x.idea === "theirs")), // a positive sign only: never a finding
    sessions: sess.length, talkOnly: sess.filter((n) => n.outcome === "Talk only"), noNextStep: sess.filter((n) => !n.nextSteps.length || n.nextSteps.some((x) => !x.due)),
    overdue: people.filter(({ r }) => r.worker === worker).flatMap(({ r }) => openItems(r).filter((x) => x.due && x.due < today).map((x) => ({ ...x, rid: r.id, rname: r.name }))),
  };
}

// ---- 5+ risks with no session on them for 14+ days, across the worker's residents.
export function riskGaps(worker, people, today) {
  return people.filter(({ r }) => r.worker === worker).flatMap(({ r }) => {
    const list = rowsOf(people, r).filter((s) => s.type !== "Missed" && s.date <= today);
    return r.risks.filter((k) => k.score >= 5).map((k) => {
      const last = list.filter((s) => s.risk === k.name).at(-1)?.date ?? null;
      return { rid: r.id, rname: r.name, risk: k.name, score: k.score, last, days: last ? gap(last, today) : null };
    }).filter((x) => x.days === null || x.days >= 14);
  });
}

// ---- Weekly trend: % written on the day, and the average rule-checked file score at the end of each week.
export function workerTrend(worker, people, today, weeks = 8) {
  const out = [];
  for (let w = weeks - 1; w >= 0; w--) {
    const to = addDays(today, -7 * w), from = addDays(to, -6), rec = records(worker, people, from, to);
    const mine = people.filter(({ r }) => r.worker === worker && r.moveIn <= to);
    const scores = mine.map(({ r }) => fileScore({ r, audit: null }, people, to));
    out.push({ from, to, onDayPct: rec.onDayPct, notes: rec.total, avgScore: rollup(scores).avg });
  }
  return out;
}

// ---- Findings by severity, each with evidence and its source. Keys let a later run say what was fixed and what is new.
const src = (n) => ({ text: `${n.rname}, session ${n.date}`, link: `#/visit/${n.rid}/${n.id}`, key: n.id });
export function findingsFrom(rec, risks, scores) {
  const out = [], add = (code, severity, title, detail, evidence) => evidence.length && out.push({ code, severity, title, detail, evidence: evidence.map((e) => ({ ...e, key: `${code}|${e.key}` })) });
  add("copied", "Critical", "Copied or near-identical text", "A note repeats most of the wording of an earlier note. Each note must describe that session.", rec.copied.map((n) => ({ ...src(n), quote: n.quote, detail: n.detail })));
  add("redFile", "High", "Resident files rated RED", "These files scored RED in their latest audit.", scores.filter((x) => x.rag === "RED").map((x) => ({ text: `${x.rname}: ${x.total}/20 (${x.from})`, link: `#/residents/${x.rid}/audit`, key: x.rid })));
  add("overdue", "High", "Overdue actions", "Agreed actions past their due date.", rec.overdue.map((x) => ({ text: `${x.rname}: ${x.text} (due ${x.due})`, link: `#/residents/${x.rid}/sessions`, key: `${x.rid}|${x.text}` })));
  add("riskGap", "High", "High risks with no session for 14+ days", "Risks scored 5 or more on the risk assessment need regular sessions.", risks.map((x) => ({ text: `${x.rname}: ${x.risk} (${x.score}/10), ${x.last ? `last session ${x.last}, ${x.days} days ago` : "no session on it yet"}`, link: `#/residents/${x.rid}/sessions`, key: `${x.rid}|${x.risk}` })));
  add("batch", "High", "Notes written in batches", "4 or more notes written on one day. Write each note on the day of the session.", rec.batches.map((b) => ({ text: `${b.day}: ${b.notes.length} notes (${b.notes.map((n) => `${n.rname} ${n.date}`).join(", ")})`, link: `#/visit/${b.notes[0].rid}/${b.notes[0].id}`, key: b.day })));
  add("late", rec.avgLate >= 2 ? "High" : "Medium", "Notes written late", `Average ${rec.avgLate} days late.`, rec.late.map((n) => ({ ...src(n), text: `${n.rname}, session ${n.date}, written ${n.days} day${n.days > 1 ? "s" : ""} later` })));
  add("talkOnly", "Medium", "Sessions with no proof (talk only)", "Keep proof of what changed, or record the session as talk only.", rec.talkOnly.map(src));
  add("noNextStep", "Medium", "Notes with no next step or no date", "Each session ends with a next step, who does it and by when.", rec.noNextStep.map(src));
  return out.sort((a, b) => SEV[a.severity] - SEV[b.severity] || b.evidence.length - a.evidence.length);
}

// "What you're doing well" (2-3) and "Your top 3 to fix", from the rules, each linked to where it came from.
export function feedback(rec, risks, scores, findings) {
  const last = rec.notes.at(-1), any = last ? [src(last)] : [];
  const good = [
    rec.total && rec.onDayPct >= 80 && { text: `${rec.onDayPct}% of your notes were written on the day.`, evidence: any },
    rec.total && !rec.copied.length && { text: "Each note is in its own words: no copied text found.", evidence: any },
    rec.sessions && rec.talkOnly.length / rec.sessions <= 0.2 && { text: `Proof kept for ${rec.sessions - rec.talkOnly.length} of ${rec.sessions} sessions.`, evidence: rec.notes.filter((n) => n.hasProof).slice(-2).map(src) },
    rec.theirIdea?.length && { text: `${rec.theirIdea.length} session${rec.theirIdea.length > 1 ? "s" : ""} had a next step that was the resident's own idea.`, evidence: rec.theirIdea.slice(-2).map(src) },
    rec.sessions && !rec.noNextStep.length && { text: "Every session ends with a dated next step.", evidence: any },
    scores.length && !risks.length && { text: "Every high risk had a session in the last 14 days.", evidence: scores.map((x) => ({ text: x.rname, link: `#/residents/${x.rid}/sessions`, key: x.rid })) },
    scores.length && !rec.overdue.length && { text: "No overdue actions.", evidence: [] },
    scores.some((x) => x.rag === "GREEN") && { text: `${scores.filter((x) => x.rag === "GREEN").length} of your residents' files are GREEN.`, evidence: scores.filter((x) => x.rag === "GREEN").map((x) => ({ text: x.rname, link: `#/residents/${x.rid}/audit`, key: x.rid })) },
  ].filter(Boolean).slice(0, 3);
  if (!good.length && rec.total) good.push({ text: `${rec.total} contacts recorded in this period.`, evidence: any });
  const top3 = findings.slice(0, 3).map((f) => ({ text: f.title, why: f.detail, severity: f.severity, evidence: f.evidence.slice(0, 4) }));
  return { good, top3, wording: "rules" }; // wording: who wrote the feedback text (always the rules here; the AI is not used)
}

// What changed since the last signed-off audit: evidence keys that are gone (fixed) and new ones.
export function since(findings, signed) {
  if (!signed) return null;
  const now = new Map(findings.flatMap((f) => f.evidence.map((e) => [e.key, { ...e, title: f.title }])));
  const then = new Map(signed.findings.flatMap((f) => f.evidence.map((e) => [e.key, { ...e, title: f.title }])));
  return { signedBy: signed.by, signedAt: signed.at, fixed: [...then].filter(([k]) => !now.has(k)).map(([, e]) => e), new: [...now].filter(([k]) => !then.has(k)).map(([, e]) => e) };
}

// The whole worker audit. signoffs: append-only list of { worker, by, at, findings, avg, rag }.
export function workerAudit(worker, people, { today, weeks = 8, signoffs = [] } = {}) {
  weeks = Math.min(12, Math.max(4, Math.round(weeks) || 8));
  const from = addDays(today, -7 * weeks + 1);
  const scores = people.filter(({ r }) => r.worker === worker).map((p) => ({ rid: p.r.id, rname: p.r.name, ...fileScore(p, people, today) }));
  const rec = records(worker, people, from, today), risks = riskGaps(worker, people, today), findings = findingsFrom(rec, risks, scores);
  const { avg, rag } = rollup(scores), fb = feedback(rec, risks, scores, findings);
  const due = (f) => addDays(today, f.severity === "Medium" ? 14 : 7);
  const last = signoffs.filter((s) => s.worker === worker).at(-1) ?? null;
  return {
    worker, today, from, weeks, residents: scores, avg, rag,
    records: { total: rec.total, onDay: rec.onDay, onDayPct: rec.onDayPct, late: rec.late.length, avgLate: rec.avgLate, batchDays: rec.batches.length, copied: rec.copied.length,
      sessions: rec.sessions, talkOnly: rec.talkOnly.length, talkOnlyPct: pct(rec.talkOnly.length, rec.sessions), noNextStep: rec.noNextStep.length, overdue: rec.overdue.length },
    risks, trend: workerTrend(worker, people, today, weeks), findings, ...fb,
    actions: fb.top3.map((t) => ({ text: t.text, due: due(t), who: worker })),
    since: since(findings, last), signoffs: signoffs.filter((s) => s.worker === worker),
  };
}

// Everyone who has residents, or wrote a note in the period (a shared login shows up here too).
export function workers(people, from, today) {
  return [...new Set([...people.map(({ r }) => r.worker), ...people.flatMap(({ r }) => r.notes.filter((n) => n.date >= from && n.date <= today).map((n) => n.worker))].filter(Boolean))].sort();
}
// All-workers summary, riskiest first: worst RAG, then lowest average score, then lowest on-the-day %.
export function summary(people, today, weeks = 8) {
  return memo(people, `summary|${today}|${weeks}`, () => summaryOf(people, today, weeks));
}
function summaryOf(people, today, weeks) {
  const from = addDays(today, -7 * weeks + 1);
  return workers(people, from, today).map((w) => {
    const scores = people.filter(({ r }) => r.worker === w).map((p) => fileScore(p, people, today)), rec = records(w, people, from, today), { avg, rag } = rollup(scores);
    return { worker: w, residents: scores.length, avg, rag, onDay: rec.onDayPct, talkOnly: pct(rec.talkOnly.length, rec.sessions), overdue: rec.overdue.length, notes: rec.total };
  }).sort((a, b) => (RANK[a.rag] ?? 3) - (RANK[b.rag] ?? 3) || (a.avg ?? 99) - (b.avg ?? 99) || (a.onDay ?? 101) - (b.onDay ?? 101));
}
