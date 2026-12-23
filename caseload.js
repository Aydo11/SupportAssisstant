// The Residents page at scale (1,000+ tenants): one small row per tenant, then filter, sort and page on the server,
// the same way as the RSL lists (governance.js sortRows/pageOf). Pure: server.js builds the rows, caseload.test.js checks them.
import { sortRows, pageOf } from "./governance.js";
import { groupFor, lastContact, nextVisitDate } from "./public/timeline.js";
import { reviewQuarters } from "./public/review.js";
import { actionState } from "./public/todo.js";
import { inFolder } from "./folders.js";
import { AUDIT_DAYS } from "./public/auditlist.js";

const DAY = 864e5;
const daysFrom = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
const addDays = (d, k) => new Date(Date.parse(`${d}T00:00:00Z`) + k * DAY).toISOString().slice(0, 10);
const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };
export const NO_CONTACT = 7;
export { AUDIT_DAYS };

// r: the tenant with their saved state merged in (notes, proofs, risks with plans, reviews, requests), as GET /api/residents gives it.
// p: their property. No note text goes in a row.
export function rowOf(r, p, today) {
  const last = lastContact(r), next = reviewQuarters(r, today).find((q) => ["overdue", "due", "not yet"].includes(q.status));
  return {
    id: r.id, name: r.name, room: r.roomName ?? String(r.room ?? "").split(",")[0], property: p?.name ?? r.property ?? "", propertyId: p?.id ?? "", provider: p?.provider ?? "",
    worker: r.worker ?? "", archived: !!r.archived, moveOut: r.archived?.date ?? null,
    score: r.audit?.total ?? null, rag: r.audit?.rag ?? null, auditDate: r.audit?.today ?? null,
    lastContact: last, contact: last ? daysFrom(last, today) : null, group: r.archived ? "" : groupFor(r, today),
    nextVisit: r.archived ? null : nextVisitDate(r, today) ?? null,
    review: next?.due ?? null, reviewStatus: next && next.status !== "not yet" ? next.status : "",
    actions: actionState(r).filter((a) => a.status === "open").length,
    riskNoPlan: (r.risks ?? []).filter((k) => k.score >= 5 && !k.plan).length,
    safeguarding: (r.flags ?? []).filter((f) => f.type === "safeguarding" && f.status === "open" && (f.noteId !== "draft" || f.source === "ai")).length,
    requestOpen: (r.requests ?? []).some((q) => q.open),
  };
}

export const RAGS = ["GREEN", "AMBER", "RED", "none"];
export const SORTS = ["name", "property", "room", "worker", "provider", "score", "contact", "review", "actions"];
// p: the query string as an object. team: the names in the team asked for, folder: the folder asked for (both worked out by the caller). Unknown filters are ignored.
export function matches(rows, p = {}, { today, team = null, folder = null } = {}) {
  const q = String(p.q ?? "").trim().toLowerCase(), month = addDays(today, 30), old = addDays(today, -AUDIT_DAYS);
  return rows.filter((x) => (p.archived === "1" ? x.archived : !x.archived)
    && (!q || [x.name, x.room, x.property, x.provider].some((v) => v.toLowerCase().includes(q)))
    && (!p.property || x.propertyId === p.property) && (!p.prop || x.property === p.prop) // prop: a property's name, from older links
    && (!p.provider || x.provider === p.provider) && (!p.worker || x.worker === p.worker) && (!team || team.has(x.worker)) && (!folder || inFolder(folder, x))
    && (!RAGS.includes(p.rag) || (x.rag ?? "none") === p.rag)
    && (p.audit !== "old" || !x.auditDate || x.auditDate < old)
    && (p.contact !== "7" || x.contact == null || x.contact >= NO_CONTACT)
    && (p.review !== "overdue" || x.reviewStatus === "overdue") && (p.review !== "due" || x.reviewStatus === "due") && (p.review !== "month" || (x.review >= today && x.review <= month))
    && (p.risk !== "1" || x.riskNoPlan > 0) && (p.request !== "1" || x.requestOpen)
    && (!["attention", "today"].includes(p.filter) || x.group === p.filter));
}

// Figures for whatever matches: the summary on a property's or a worker's page, and above any filtered list.
export function summaryOf(rows) {
  const audited = rows.filter((x) => x.score != null), rag = { GREEN: 0, AMBER: 0, RED: 0, none: 0 };
  for (const x of rows) rag[x.rag ?? "none"]++;
  return { tenants: rows.length, avg: audited.length ? Math.round((audited.reduce((a, x) => a + x.score, 0) / audited.length) * 10) / 10 : null, rag,
    noContact: rows.filter((x) => x.contact == null || x.contact >= NO_CONTACT).length, reviewsOverdue: rows.filter((x) => x.reviewStatus === "overdue").length,
    reviewsDue: rows.filter((x) => x.reviewStatus === "due").length, actions: rows.reduce((a, x) => a + x.actions, 0), riskNoPlan: rows.filter((x) => x.riskNoPlan > 0).length,
    requests: rows.filter((x) => x.requestOpen).length };
}

// The list: matches, sorted (by name within any tie), one page. Rows come in sorted by name.
export function listOf(rows, p = {}, ctx) {
  const found = matches(rows, p, ctx), key = SORTS.includes(p.sort) ? p.sort : "name";
  // Grouped by property or key worker: that first, then the chosen sort within it.
  const g = { property: "property", worker: "worker", status: "group" }[p.group] ?? null; // status: needs you now, due today, then the rest
  const sorted = g ? sortRows(key === g ? found : sortRows(found, key, p.dir), g) : sortRows(found, key, p.dir);
  return { ...pageOf(sorted, p), summary: summaryOf(found) };
}

// What the filter menus offer: only what is in this person's own tenants.
export function choicesOf(rows) {
  const uniq = (k) => [...new Set(rows.map((x) => x[k]).filter(Boolean))].sort();
  const props = new Map(rows.filter((x) => x.propertyId).map((x) => [x.propertyId, x.property]));
  const n = {}; for (const x of rows) n[x.propertyId] = (n[x.propertyId] ?? 0) + 1;
  return { properties: [...props].map(([id, name]) => ({ id, name, n: n[id] })).sort((a, b) => a.name.localeCompare(b.name)), providers: uniq("provider"), workers: uniq("worker") };
}

// ---------- Saved views: a name and the filters, per person ----------
export const MAX_VIEWS = 30;
// Ready-made views everyone starts with. A manager's "My team" is their own team.
export const readyViews = (me) => [
  ...(me.role === "manager" ? [{ name: "My team", q: `team=${encodeURIComponent(me.name)}` }] : []),
  { name: "Overdue", q: "filter=attention" }, { name: "Reviews due this month", q: "review=month&sort=review" }, { name: "Reviews overdue", q: "review=overdue&sort=review" }, { name: `Not audited in ${AUDIT_DAYS} days`, q: "audit=old" },
];
// op: save (a name already used is replaced) | delete. Returns the new list.
export function viewOp(list, b) {
  const name = String(b.name ?? "").trim().slice(0, 60);
  if (!name) fail("Give the view a name, e.g. Harbour Row RED.");
  const rest = list.filter((v) => v.name.toLowerCase() !== name.toLowerCase());
  if (b.op === "delete") return rest;
  if (b.op !== "save") fail("Save or delete a view.");
  const q = String(b.q ?? "").replace(/^\?/, "");
  if (q.length > 600) fail("Too many filters to save.");
  const keep = new URLSearchParams(q);
  for (const k of ["page", "select"]) keep.delete(k); // a view is the filters, not where you were
  if (rest.length >= MAX_VIEWS) fail(`You have ${MAX_VIEWS} saved views. Delete one first.`);
  return [...rest, { name, q: keep.toString() }];
}

// ---------- Bulk actions on ticked tenants ----------
export const BULK = { reassign: "Change key worker", archive: "Archive (moved out)" };
// Apply one op to each tenant; one that cannot be changed is skipped with the reason, never a half-done error.
// each(r): does the change for one tenant (or checks it, on a dry run), throwing a plain reason if it cannot.
export function bulkRun(targets, see, each) {
  const changed = [], skipped = [];
  for (const r of targets) {
    if (!see(r)) { skipped.push({ id: r.id, name: r.name, why: "Not in your team." }); continue; }
    try { changed.push({ id: r.id, name: r.name, ...each(r) }); } catch (e) { if (!e.status) throw e; skipped.push({ id: r.id, name: r.name, why: e.message }); }
  }
  return { changed, skipped };
}
