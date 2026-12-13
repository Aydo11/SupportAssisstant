// Residents: who moved out, and the sidebar list. Pure, shared by the page and the tests. (The Residents page itself is server-paged: caseload.js.)
import { groupFor } from "./timeline.js";
import { hasSafeguarding } from "./oversight.js";

// Tenants who moved out are archived: kept apart so no count, badge, Today list, alert or worker figure includes them.
export const split = (list) => ({ current: list.filter((r) => !r.archived), archived: list.filter((r) => r.archived) });

// Sidebar resident list. Up to SIDE_BIG residents it is the three groups in full, as a worker's short list always was.
// More than that: Needs attention and Due today first, then everyone else by property; each group draws at most
// SIDE_CAP rows and links to the Residents page for the rest, so 300 tenants never means 300 rows.
export const SIDE_BIG = 40, SIDE_CAP = 8;
const SIDE_LABEL = { safeguarding: "Safeguarding", attention: "Overdue", today: "Due today", week: "This week" };
export function sideGroups(residents, today, query = "", role = "") {
  const q = query.trim().toLowerCase(), big = residents.length > SIDE_BIG;
  const list = residents.filter((r) => !q || `${r.name} ${r.room} ${r.property ?? ""}`.toLowerCase().includes(q)).sort((a, b) => a.name.localeCompare(b.name));
  const by = { safeguarding: [], attention: [], today: [], week: [] }, sg = ["manager", "auditor", "admin"].includes(role);
  for (const r of list) by[sg && hasSafeguarding(r) ? "safeguarding" : groupFor(r, today)].push(r); // managers see open safeguarding concerns first
  const link = (o) => `#/residents?${new URLSearchParams({ ...o, ...(q ? { q: query.trim() } : {}) })}`;
  const groups = [...(by.safeguarding.length ? ["safeguarding"] : []), "attention", "today", ...(big ? [] : ["week"])].map((k) => ({ key: k, label: SIDE_LABEL[k], all: by[k], more: link(k === "week" || k === "safeguarding" ? {} : { filter: k }) }));
  if (big) {
    const props = {};
    for (const r of by.week) (props[r.property || ""] ??= []).push(r);
    for (const p of Object.keys(props).sort((a, b) => !a - !b || a.localeCompare(b))) { // "No property" last
      const audits = residents.filter((r) => (r.property || "") === p).map((r) => r.audit?.rag); // the whole property, RED tenants included
      groups.push({ key: `p:${p}`, label: p || "No property", prop: p, all: props[p], more: link(p ? { prop: p } : {}), red: audits.filter((x) => x === "RED").length, amber: audits.filter((x) => x === "AMBER").length });
    }
  }
  return { big, matches: list.length, groups: groups.map(({ all, ...g }) => ({ ...g, total: all.length, rows: big ? all.slice(0, SIDE_CAP) : all })) };
}
