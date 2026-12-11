// Residents directory: what each row shows, the filter chips and the sort. Pure, shared by the page and the tests.
import { groupFor, sinceContact, openItems, lastContact, contactEvery } from "./timeline.js";

export const FILTERS = { all: "All", mine: "My residents", attention: "Needs attention", today: "Due today", stale: "Contact overdue", red: "RED audit" };
export const SORTS = { name: "Name", contact: "Last contact", risk: "Highest risk", audit: "Audit" };
const RAG_ORDER = { RED: 0, AMBER: 1, GREEN: 2 };
const plusDays = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);

// The one thing to do next for this resident, most urgent first. `due` is an ISO date for the page to format.
function nextAction(r, since, today) {
  const open = openItems(r), overdue = open.find((x) => x.due && x.due < today);
  if (overdue) return { text: `Overdue: ${overdue.text}`, due: overdue.due, warn: true };
  if (since === null) return { text: "First visit", warn: true };
  if (since > contactEvery(r)) return { text: "Visit overdue", warn: true };
  if (!r.roadmap) return { text: "Build the weekly plan" };
  const step = open.filter((x) => x.due).sort((a, b) => a.due.localeCompare(b.due))[0];
  if (step) return { text: step.text, due: step.due };
  return { text: since === contactEvery(r) ? "Visit due today" : "Next visit", due: since === contactEvery(r) ? "" : plusDays(lastContact(r), contactEvery(r)) };
}

// Work out each resident's facts once per page load; filtering and sorting then only compare these.
export const facts = (r, today) => {
  const since = sinceContact(r, today);
  return { r, since, group: groupFor(r, today), top: Math.max(0, ...r.risks.map((k) => k.score)), next: nextAction(r, since, today), text: `${r.name} ${r.room} ${r.worker} ${r.property}`.toLowerCase() };
};

const TESTS = {
  all: () => true,
  mine: (f, me) => f.r.worker === me,
  attention: (f) => f.group === "attention",
  today: (f) => f.group === "today",
  stale: (f) => (f.since ?? Infinity) > contactEvery(f.r),
  red: (f) => f.r.audit?.rag === "RED",
};
const byName = (a, b) => a.r.name.localeCompare(b.r.name);
const SORT_FN = {
  name: byName,
  contact: (a, b) => (b.since ?? 1e9) - (a.since ?? 1e9) || byName(a, b), // longest without contact first; never seen at the top
  risk: (a, b) => b.top - a.top || byName(a, b),
  audit: (a, b) => (RAG_ORDER[a.r.audit?.rag] ?? 3) - (RAG_ORDER[b.r.audit?.rag] ?? 3) || (a.r.audit?.total ?? 99) - (b.r.audit?.total ?? 99) || byName(a, b),
};

// view: { q, filter, prop, sort }. Chip counts ignore their own row's choice, so each count says what tapping it would show.
export function pick(all, view, me) {
  const q = (view.q ?? "").trim().toLowerCase(), test = TESTS[view.filter] ?? TESTS.all;
  const searched = all.filter((f) => !q || f.text.includes(q));
  const inProp = searched.filter((f) => !view.prop || f.r.property === view.prop);
  const counts = Object.fromEntries(Object.entries(TESTS).map(([k, t]) => [k, inProp.filter((f) => t(f, me)).length]));
  const props = {};
  for (const f of searched) if (test(f, me)) props[f.r.property] = (props[f.r.property] ?? 0) + 1;
  const list = inProp.filter((f) => test(f, me)).sort(SORT_FN[view.sort] ?? byName);
  return { list, counts, props };
}

// Tenants who moved out are archived: kept apart so no count, badge, Today list, alert or worker figure includes them.
export const split = (list) => ({ current: list.filter((r) => !r.archived), archived: list.filter((r) => r.archived) });

// Sidebar resident list. Up to SIDE_BIG residents it is the three groups in full, as a worker's short list always was.
// More than that: Needs attention and Due today first, then everyone else by property; each group draws at most
// SIDE_CAP rows and links to the Residents page for the rest, so 300 tenants never means 300 rows.
export const SIDE_BIG = 40, SIDE_CAP = 8;
const SIDE_LABEL = { attention: "Needs attention", today: "Due today", week: "This week" };
export function sideGroups(residents, today, query = "") {
  const q = query.trim().toLowerCase(), big = residents.length > SIDE_BIG;
  const list = residents.filter((r) => !q || `${r.name} ${r.room} ${r.property ?? ""}`.toLowerCase().includes(q)).sort((a, b) => a.name.localeCompare(b.name));
  const by = { attention: [], today: [], week: [] };
  for (const r of list) by[groupFor(r, today)].push(r);
  const link = (o) => `#/residents?${new URLSearchParams({ ...o, ...(q ? { q: query.trim() } : {}) })}`;
  const groups = ["attention", "today", ...(big ? [] : ["week"])].map((k) => ({ key: k, label: SIDE_LABEL[k], all: by[k], more: link(k === "week" ? {} : { filter: k }) }));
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
