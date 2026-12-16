// RSL governance (docs/rsl-governance.md): every tenant becomes one small row of facts with no name or text in it,
// then one pass rolls the rows up tenant → property → managing agent → RSL. Pure: server.js feeds it,
// scripts/rsl-scale.js times it, governance.test.js checks the maths.
import { sessions } from "./public/timeline.js";
import { actionState } from "./public/todo.js";
import { ragFor, AREAS } from "./audit.js";
import { stepEvents, independence } from "./public/outcomes.js";

export const DEFAULTS = { minScore: 15, auditDays: 90, noContactDays: 14, dropPoints: 2 };
export const NO_AGENT = "No managing agent set";
export const WINDOW = 90;
export const ALONE_MIN = 5; // steps done in a place before its "done alone" share is shown: fewer is "not enough yet"
 // sessions counted for "% on the day" and "% with proof": the last 3 months
const DAY = 864e5;
export const addDays = (d, k) => new Date(Date.parse(`${d}T00:00:00Z`) + k * DAY).toISOString().slice(0, 10);
const daysFrom = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };
export const initialsOf = (name) => String(name ?? "").split(/\s+/).filter(Boolean).map((p) => p[0].toUpperCase()).join("").slice(0, 3);

// r: the resident with all notes and proofs; s: their saved state; p: their property; ref: their anonymous reference.
// Text from an audit, made safe for the RSL: quotes removed, every resident's name turned into initials.
const RX = (w) => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "gi");
// Each name's parts are indexed once per names list, so only names with a part among the text's words are tried (not every resident's).
const PARTS = new WeakMap();
const partsOf = (names) => {
  if (PARTS.has(names)) return PARTS.get(names);
  const byWord = new Map(), odd = [], parts = names.map((name) => [String(name ?? "").trim(), ...String(name ?? "").split(/\s+/)].filter((w) => w.length > 1));
  parts.forEach((list, i) => {
    // A part of plain letters/digits matches only a whole word of the same letters (any case); the full name only where its
    // first word is a whole word. Anything else is always tried.
    const keys = list.map((w) => (/^\w+$/.test(w) ? w : /\s/.test(w) && /^\w+$/.test(w.split(/\s/)[0]) ? w.split(/\s/)[0] : null));
    if (keys.includes(null)) odd.push(i);
    else for (const w of keys) { const k = w.toLowerCase(), l = byWord.get(k); l ? l.push(i) : byWord.set(k, [i]); }
  });
  const ix = { parts, byWord, odd };
  PARTS.set(names, ix);
  return ix;
};
export function scrub(text, names = []) {
  let out = String(text ?? "").replace(/["“][^"”]{0,400}["”]/g, "[quote]");
  const { parts, byWord, odd } = partsOf(names);
  const due = (from) => { const s = new Set(odd); for (const w of out.match(/\w+/g) ?? []) for (const i of byWord.get(w.toLowerCase()) ?? []) s.add(i); return [...s].filter((i) => i > from).sort((a, b) => a - b); };
  // In list order, as before; a replacement can bring new words (initials), so the list is looked at again after each change.
  for (let todo = due(-1); todo.length;) {
    const i = todo.shift(), was = out;
    for (const part of parts[i]) out = out.replace(RX(part), initialsOf(names[i]));
    if (out !== was) todo = due(i);
  }
  return out.slice(0, 200);
}
// Longest stretch with no contact, in days, from move-in (or the first contact) to today.
const longestGap = (dates, from, today) => { let best = 0, prev = from; for (const d of [...dates].sort()) { best = Math.max(best, daysFrom(prev, d)); prev = d; } return Math.max(best, daysFrom(prev, today)); };

// names: every resident's name, so another resident named in a finding is also cut to initials.
export function factsOf(r, s, p, today, ref, names = [r.name]) {
  const from = addDays(today, -WINDOW), rows = sessions(r).filter((x) => x.type !== "Missed" && x.date <= today);
  const recent = rows.filter((x) => x.date >= from);
  const a = s.audit, hist = s.auditHistory?.length ? s.auditHistory : a ? [{ date: a.today, score: a.total }] : [];
  const acts = actionState(s), open = acts.filter((x) => x.status === "open");
  const ind = independence(stepEvents(r), today, 12); // steps done in signed notes, last 12 weeks: counts only
  const sg = (s.flags ?? []).filter((f) => f.status === "open" && f.type === "safeguarding" && f.noteId !== "draft");
  return {
    ref, initials: initialsOf(r.name), agent: p?.managingAgent || NO_AGENT, provider: p?.provider || "", propertyId: p?.id ?? "", property: p?.name ?? "No property",
    moveIn: r.moveIn, archived: !!s.archived,
    auditDate: a ? a.today : null, score: a ? a.total ?? null : null, rag: a ? a.rag : null, autoRed: !!a && [a.autoRed].flat().filter(Boolean).length > 0,
    prevScore: hist.filter((h) => h.date <= addDays(today, -30)).at(-1)?.score ?? null,
    alone: ind.alone, stepsDone: ind.done,
    sessions: recent.length, onDay: recent.filter((x) => x.onTheDay).length, withProof: recent.filter((x) => x.hasProof).length,
    lastContact: rows.map((x) => x.date).sort().at(-1) ?? null,
    safeguarding: sg.length, safeguardingSince: sg.map((f) => f.at?.slice(0, 10)).filter(Boolean).sort()[0] ?? null,
    redTasks: a?.rag === "RED" ? open.filter((x) => x.source === "audit").length : 0,
    redNoTasks: a?.rag === "RED" && !acts.some((x) => x.source === "audit"),
    overdueTasks: open.filter((x) => x.due && x.due < today).length,
    // For the RSL's tenant summary: scores and reasons, finding titles, risk names and scores. No note text, no names.
    hist: hist.map((h) => [h.date, h.score]), openActions: open.length, nextDue: open.map((x) => x.due).filter(Boolean).sort()[0] ?? null,
    weekly: Array.from({ length: 12 }, (_, i) => rows.filter((x) => x.date > addDays(today, -7 * (12 - i)) && x.date <= addDays(today, -7 * (11 - i))).length),
    longestGap: longestGap(rows.map((x) => x.date), r.moveIn > today ? today : r.moveIn, today),
    d: { areas: a ? Object.keys(AREAS).map((k) => [k, a.scores?.[k]?.score ?? a.scores?.[k] ?? null, scrub(a.scores?.[k]?.why, names)]) : [],
      findings: a ? (a.flags ?? []).slice(0, 8).map((f) => [f.level, scrub(f.text, names)]) : [],
      risks: (a?.risks ?? r.risks ?? []).map((x) => [x.name, x.score, x.status ?? null]), gaps: a?.gaps?.length ?? 0 },
  };
}

// Flag kinds, most urgent first. Counts and dates only: the RSL never sees what a flag is about.
export const FLAGS = {
  autoRed: { level: 0, label: "Auto-RED files" },
  safeguarding: { level: 0, label: "Open safeguarding flags" },
  drop: { level: 0, label: "Score dropped sharply" },
  noAgent: { level: 0, label: "Properties with no managing agent" },
  noContact: { level: 1, label: "No contact" },
  redNoTasks: { level: 1, label: "RED with no tasks set" },
  auditOverdue: { level: 2, label: "Audits overdue" },
  belowMin: { level: 2, label: "Average below your minimum" },
};
const TENANT_FLAGS = ["autoRed", "safeguarding", "noContact", "redNoTasks", "auditOverdue"];

const blank = () => ({ tenants: 0, current: 0, audited: 0, scoreSum: 0, prevSum: 0, prevN: 0, rag: { GREEN: 0, AMBER: 0, RED: 0, none: 0 },
  sessions: 0, onDay: 0, withProof: 0, alone: 0, stepsDone: 0, redTasks: 0, overdueTasks: 0, belowMin: 0, n: { autoRed: 0, safeguarding: 0, noContact: 0, redNoTasks: 0, auditOverdue: 0 }, since: {} });
const early = (t, k, d) => { if (d && !(t.since[k] <= d)) t.since[k] = d; };
function merge(t, x) {
  for (const k of ["tenants", "current", "audited", "scoreSum", "prevSum", "prevN", "sessions", "onDay", "withProof", "alone", "stepsDone", "redTasks", "overdueTasks", "belowMin"]) t[k] += x[k];
  for (const k in t.rag) t.rag[k] += x.rag[k];
  for (const k in t.n) t.n[k] += x.n[k];
  for (const k in x.since) early(t, k, x.since[k]);
  return t;
}
const pct = (a, b) => (b ? Math.round((a / b) * 100) : null);
const one = (x) => Math.round(x * 10) / 10;
// Derived figures. null means "nothing to measure" (no audits, no sessions), never zero.
function finish(t) {
  const avg = t.audited ? one(t.scoreSum / t.audited) : null, prev = t.prevN ? one(t.prevSum / t.prevN) : null;
  return Object.assign(t, { avg, prevAvg: prev, trend: avg != null && prev != null ? one(avg - prev) : null, rag: { ...t.rag }, avgRag: avg == null ? null : ragFor(avg, []),
    coverage: pct(t.current, t.tenants), alonePct: t.stepsDone >= ALONE_MIN ? pct(t.alone, t.stepsDone) : null, onDayPct: pct(t.onDay, t.sessions), proofPct: pct(t.withProof, t.sessions) });
}

// The cut-off dates one settings set gives on one day; worked out once, not per tenant.
const cutsFor = (today, set) => ({ audit: addDays(today, -set.auditDays), contact: addDays(today, -set.noContactDays) });
// Which tenant-level flags one row raises, with the date each started.
function tenantFlags(f, cut, set) {
  const out = {};
  if (f.autoRed) out.autoRed = f.auditDate;
  if (f.safeguarding) out.safeguarding = f.safeguardingSince ?? f.auditDate ?? f.moveIn;
  const seen = f.lastContact ?? f.moveIn;
  if (seen <= cut.contact) out.noContact = seen;
  if (f.redNoTasks) out.redNoTasks = f.auditDate;
  const base = f.auditDate ?? f.moveIn;
  if (base < cut.audit) out.auditOverdue = addDays(base, set.auditDays);
  return out;
}

// One pass: each current tenant is added to their property only; agents are the sum of their properties and the RSL the sum
// of the agents, so the three levels always agree and nobody is counted twice. Archived tenants are left out.
export function rollup(facts, today, settings = DEFAULTS) {
  const set = { ...DEFAULTS, ...settings }, cut = cutsFor(today, set), agents = new Map();
  for (const f of facts) {
    if (f.archived) continue;
    let a = agents.get(f.agent);
    if (!a) agents.set(f.agent, (a = { name: f.agent, props: new Map() }));
    let p = a.props.get(f.propertyId);
    if (!p) a.props.set(f.propertyId, (p = { id: f.propertyId, name: f.property, provider: f.provider, t: blank(), tenants: [] }));
    const t = p.t;
    p.tenants.push(f);
    t.tenants++;
    if (f.score != null) { t.audited++; t.scoreSum += f.score; t.rag[f.rag ?? ragFor(f.score, [])]++; if (f.score < set.minScore) t.belowMin++; } else t.rag.none++;
    if (f.auditDate && f.auditDate >= cut.audit) t.current++;
    if (f.prevScore != null) { t.prevN++; t.prevSum += f.prevScore; }
    t.alone += f.alone ?? 0; t.stepsDone += f.stepsDone ?? 0; t.sessions += f.sessions; t.onDay += f.onDay; t.withProof += f.withProof; t.redTasks += f.redTasks; t.overdueTasks += f.overdueTasks;
    // Same rules as tenantFlags, inlined: this loop runs once per tenant (150,000 at full scale).
    if (f.autoRed) { t.n.autoRed++; early(t, "autoRed", f.auditDate); }
    if (f.safeguarding) { t.n.safeguarding += f.safeguarding; early(t, "safeguarding", f.safeguardingSince ?? f.auditDate ?? f.moveIn); }
    const seen = f.lastContact ?? f.moveIn, base = f.auditDate ?? f.moveIn;
    if (seen <= cut.contact) { t.n.noContact++; early(t, "noContact", seen); }
    if (f.redNoTasks) { t.n.redNoTasks++; early(t, "redNoTasks", f.auditDate); }
    if (base < cut.audit) { t.n.auditOverdue++; early(t, "auditOverdue", base); } // the base date; turned into the due date once, below
  }
  const overall = blank(), list = [];
  for (const a of agents.values()) {
    const props = [...a.props.values()].map((p) => ({ id: p.id, name: p.name, provider: p.provider, rows: p.tenants, ...finish(p.t) })); // rows: the tenants' facts
    for (const p of props) if (p.since.auditOverdue) p.since.auditOverdue = addDays(p.since.auditOverdue, set.auditDays);
    const t = finish(props.reduce((x, p) => merge(x, p), blank()));
    merge(overall, t);
    list.push({ name: a.name, providers: [...new Set(props.map((p) => p.provider).filter(Boolean))].sort(), properties: props.sort(worstFirst), ...t });
  }
  list.sort(worstFirst);
  return { today, settings: set, overall: finish(overall), agents: list, flags: flagsOf(list, set) };
}
// Worst first: nothing audited, then the lowest average, then the lowest coverage.
const worstFirst = (a, b) => (a.avg ?? -1) - (b.avg ?? -1) || (a.coverage ?? 0) - (b.coverage ?? 0) || String(a.name).localeCompare(b.name);

// Each flag: what, how many, where (the agent and its worst properties) and since when.
const TOP = 3; // properties named in a flag; the rest are counted in "more"
function flagsOf(agents, set) {
  const out = [], top = (list) => ({ where: list.slice(0, TOP), more: Math.max(0, list.length - TOP) });
  for (const a of agents) {
    const c = (p, k) => p.n[k] ?? p[k], where = (k) => a.properties.filter((p) => c(p, k)).sort((x, y) => c(y, k) - c(x, k)).map((p) => ({ id: p.id, name: p.name, count: c(p, k) }));
    for (const k of TENANT_FLAGS) if (a.n[k]) out.push({ kind: k, level: FLAGS[k].level, label: k === "noContact" ? `No contact for ${set.noContactDays}+ days` : FLAGS[k].label, count: a.n[k], agent: a.name, ...top(where(k)), since: a.since[k] });
    if (a.name === NO_AGENT) out.push({ kind: "noAgent", level: 0, label: FLAGS.noAgent.label, count: a.properties.length, agent: a.name, ...top(a.properties.map((p) => ({ id: p.id, name: p.name, count: p.tenants }))), since: null });
    if (a.trend != null && a.trend <= -set.dropPoints) out.push({ kind: "drop", level: 0, label: FLAGS.drop.label, count: -a.trend, agent: a.name, where: [], more: 0, since: "last month", detail: `${a.prevAvg} → ${a.avg} out of 20` });
    if (a.avg != null && a.avg < set.minScore) out.push({ kind: "belowMin", level: 2, label: FLAGS.belowMin.label, count: a.belowMin, agent: a.name, ...top(where("belowMin")), since: null, detail: `Average ${a.avg}/20, minimum ${set.minScore}` });
  }
  return out.sort((x, y) => x.level - y.level || y.count - x.count);
}

// What the RSL sees of one tenant: initials, reference and figures. No name, no text, no link.
export function tenantRow(f, today, settings = DEFAULTS) {
  const set = { ...DEFAULTS, ...settings }, fl = tenantFlags(f, cutsFor(today, set), set);
  return { ref: f.ref, kinds: Object.keys(fl), agent: f.agent, property: f.property, propertyId: f.propertyId, provider: f.provider, proofPct: pct(f.withProof, f.sessions), initials: f.initials, score: f.score, rag: f.rag, auditDate: f.auditDate, daysSinceContact: f.lastContact ? daysFrom(f.lastContact, today) : null,
    sessions: f.sessions, onDay: f.onDay, withProof: f.withProof, safeguarding: f.safeguarding, redTasks: f.redTasks, overdueTasks: f.overdueTasks,
    flags: Object.keys(fl).map((k) => (k === "noContact" ? `No contact for ${set.noContactDays}+ days` : FLAGS[k].label)) };
}

// Thresholds the RSL sets. Whole numbers in a sensible range, or a plain-English 400.
export function checkSettings(b) {
  const n = (k, min, max, label) => { const v = Number(b[k]); if (!Number.isInteger(v) || v < min || v > max) fail(`${label} must be a whole number from ${min} to ${max}.`); return v; };
  return { minScore: n("minScore", 0, 20, "Minimum score"), auditDays: n("auditDays", 7, 365, "Audit frequency"), noContactDays: n("noContactDays", 1, 90, "No-contact days"), dropPoints: n("dropPoints", 1, 20, "Sharp drop") };
}

// Requests from the RSL to a managing agent. A request and each reply are new entries; nothing is changed or removed.
export const REQUEST_KINDS = { audit: "File audit", plan: "Action plan" };
const str = (v, max) => String(v ?? "").trim().slice(0, max);
export function requestFrom(b, agents, today, n, at = new Date().toISOString()) {
  if (!agents.includes(b.agent)) fail("Pick a managing agent.");
  if (!REQUEST_KINDS[b.kind]) fail("Pick what you are asking for: a file audit or an action plan.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.due ?? "") || b.due < today) fail("Give a due date (today or later).");
  const by = str(b.by, 80), note = str(b.note, 500);
  if (!by) fail("Add your name.");
  if (!note) fail("Say what you need and why.");
  return { id: `q${n + 1}`, agent: b.agent, kind: b.kind, due: b.due, note, property: str(b.property, 80), by, at };
}
export function replyFrom(req, b, at = new Date().toISOString()) {
  if (!req) fail("That request is not on file.");
  const by = str(b.by, 80), text = str(b.text, 500);
  if (!by) fail("Add your name.");
  if (!text) fail("Say what was done.");
  return { id: req.id, status: "done", text, by, at };
}
// Each request with its state from its replies (the last one wins): open, overdue or done.
export const requestState = (reqs = [], events = [], today) => reqs.map((q) => {
  const last = events.filter((e) => e.id === q.id).at(-1);
  return { ...q, status: last ? "done" : q.due < today ? "overdue" : "open", reply: last ?? null };
});

// ---------- Paged lists for the RSL: 500+ agents, agents with 1,000 tenants. Built once per roll-up, then filtered and sliced. ----------
export function flatOf(g) {
  if (g._flat) return g._flat;
  const props = [], tenants = [], byRef = new Map(), risks = new Map();
  let dropped = 0, rose = 0, auditedThisMonth = 0;
  const month = g.today.slice(0, 7);
  for (const a of g.agents) for (const p of a.properties) {
    props.push({ agent: a.name, ...p, rows: undefined });
    for (const f of p.rows) {
      const row = tenantRow(f, g.today, g.settings);
      tenants.push(row);
      byRef.set(f.ref, f);
      for (const [name, score] of f.d?.risks ?? []) if (score >= 5) risks.set(name, (risks.get(name) ?? 0) + 1);
      if (f.score != null && f.prevScore != null) { if (f.prevScore - f.score >= g.settings.dropPoints) dropped++; else if (f.score - f.prevScore >= g.settings.dropPoints) rose++; }
      if (f.auditDate?.startsWith(month)) auditedThisMonth++;
    }
  }
  const topRisks = [...risks].sort((x, y) => y[1] - x[1]).slice(0, 8).map(([name, count]) => ({ name, count }));
  return (g._flat = { props, tenants, byRef, topRisks, changed: { dropped, rose, auditedThisMonth } });
}
export const PAGE = 50;
const RAGS = ["GREEN", "AMBER", "RED", "none"];
// p: the query string as an object. kind: agents | properties | tenants. Unknown filters are ignored, never an error.
export function listOf(g, kind, p = {}) {
  const f = flatOf(g), q = String(p.q ?? "").trim().toLowerCase();
  let rows = kind === "agents" ? g.agents.map(({ properties, rows: _, ...a }) => ({ ...a, properties: properties.length })) : kind === "properties" ? f.props : f.tenants;
  const ragOf = (x) => (kind === "tenants" ? x.rag ?? (x.score == null ? "none" : null) : x.avgRag ?? "none");
  rows = rows.filter((x) => (!q || [x.name, x.agent, x.property, x.ref, x.initials, x.provider, ...(x.providers ?? [])].some((v) => String(v ?? "").toLowerCase().includes(q)))
    && (!p.agent || (kind === "agents" ? x.name : x.agent) === p.agent)
    && (!p.property || (kind === "tenants" ? x.propertyId : x.id) === p.property)
    && (!p.provider || (kind === "agents" ? x.providers?.includes(p.provider) : x.provider === p.provider))
    && (!RAGS.includes(p.rag) || ragOf(x) === p.rag)
    && (!p.flag || (kind === "tenants" ? x.kinds.includes(p.flag) : (x.n?.[p.flag] ?? 0) > 0))
    && (p.audited !== "no" || (kind === "tenants" ? x.score == null : x.rag.none > 0)));
  const key = p.sort || (kind === "tenants" ? "score" : "avg");
  if (p.sort || kind === "tenants") rows = sortRows(rows, key, p.dir);
  return { kind, ...pageOf(rows, p) };
}
// Sorted by one field. Not audited (null) sorts as the worst; ties keep the order given (worst first, or by name).
export function sortRows(rows, key, dir) {
  const d = dir === "desc" ? -1 : 1;
  return rows.map((x, i) => [x, i]).sort(([x, i], [y, j]) => {
    const a = x[key] ?? null, b = y[key] ?? null;
    const c = a === b ? 0 : a == null ? -1 : b == null ? 1 : typeof a === "string" ? a.localeCompare(b) : a - b;
    return c * d || i - j;
  }).map(([x]) => x);
}
// One page: ?page= and ?size= (10 to 200, 50 by default); ?all=1 for everything (CSV export, bulk actions).
export function pageOf(rows, p = {}) {
  const size = p.all ? 50000 : Math.min(200, Math.max(10, Number(p.size) || PAGE)), pages = Math.max(1, Math.ceil(rows.length / size)), page = Math.min(pages, Math.max(1, Number(p.page) || 1));
  return { total: rows.length, page, pages, size, rows: rows.slice((page - 1) * size, page * size) };
}
// Average score each month for a set of tenants: each tenant's latest audit at the end of that month.
export function monthsOf(facts, today, n = 6) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(`${today.slice(0, 7)}-01T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() - i);
    const m = d.toISOString().slice(0, 7), end = `${m}-31`;
    let sum = 0, k = 0, audits = 0;
    for (const f of facts) {
      const h = (f.hist ?? []).filter(([date]) => date <= end).at(-1);
      if (h && h[1] != null) { sum += h[1]; k++; }
      audits += (f.hist ?? []).filter(([date]) => date.startsWith(m)).length;
    }
    out.push({ month: m, avg: k ? one(sum / k) : null, audited: k, audits });
  }
  return out;
}
// The RSL's view of one tenant: the audited summary, anonymised.
export function tenantSummary(g, ref) {
  const f = flatOf(g).byRef.get(ref);
  if (!f) return null;
  const row = flatOf(g).tenants.find((x) => x.ref === ref);
  return { ...row, moveIn: f.moveIn, hist: f.hist ?? [], openActions: f.openActions ?? 0, nextDue: f.nextDue ?? null, weekly: f.weekly ?? [], longestGap: f.longestGap ?? null,
    areas: (f.d?.areas ?? []).map(([k, score, why]) => ({ key: k, label: AREAS[k], score, why })), findings: (f.d?.findings ?? []).map(([level, text]) => ({ level, text })),
    risks: (f.d?.risks ?? []).map(([name, score, status]) => ({ name, score, status })), gaps: f.d?.gaps ?? 0, autoRed: f.autoRed };
}
