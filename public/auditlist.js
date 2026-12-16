// The Audits page list: search, filters, sort and grouping by property. Pure: app.js auditsPage draws it, auditlist.test.js checks it.
export const AUDIT_DAYS = 90; // not audited for this long, or never: the audit is due (also the Residents "Not audited in 90 days" view)
const RANK = { none: 0, RED: 1, AMBER: 2, GREEN: 3 }; // worst first: not audited yet, then RED, AMBER, GREEN
const ragOf = (r) => r.audit?.rag ?? "none";
const daysAgo = (today, n) => new Date(Date.parse(`${today}T00:00:00Z`) - n * 864e5).toISOString().slice(0, 10);
export const auditDue = (r, today) => !r.audit?.today || r.audit.today < daysAgo(today, AUDIT_DAYS);

export const AUDIT_SORTS = { worst: "Worst first", name: "Name, A to Z", property: "Property", date: "Last audit, oldest first" };
const byName = (a, b) => a.name.localeCompare(b.name);
const byDate = (a, b) => (a.audit?.today ?? "").localeCompare(b.audit?.today ?? ""); // never audited sorts first
const CMP = {
  worst: (a, b) => RANK[ragOf(a)] - RANK[ragOf(b)] || byDate(a, b) || byName(a, b),
  name: byName,
  property: (a, b) => (!a.property) - (!b.property) || (a.property || "").localeCompare(b.property || "") || byName(a, b), // no property last
  date: (a, b) => byDate(a, b) || byName(a, b),
};

// p: q, property (its name), rag (RED|AMBER|GREEN|none), worker, due ("1"), sort. Unknown values are ignored.
export function auditList(residents, p = {}, today) {
  const q = String(p.q ?? "").trim().toLowerCase();
  return residents.filter((r) => (!q || [r.name, r.room, r.property, r.worker].some((v) => String(v ?? "").toLowerCase().includes(q)))
    && (!p.property || (r.property || "") === p.property) && (!Object.hasOwn(RANK, p.rag ?? "") || ragOf(r) === p.rag)
    && (!p.worker || (r.worker || "") === p.worker) && (p.due !== "1" || auditDue(r, today)))
    .sort(CMP[p.sort] ?? CMP.worst);
}

// [[property name, residents]] by name, "" (no property) last. Keeps the order inside each group.
export function byProperty(list) {
  const m = new Map();
  for (const r of list) { const k = r.property || ""; if (!m.has(k)) m.set(k, []); m.get(k).push(r); }
  return [...m].sort(([a], [b]) => (!a) - (!b) || a.localeCompare(b));
}
