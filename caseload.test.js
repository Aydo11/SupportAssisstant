import test from "node:test";
import assert from "node:assert/strict";
import { rowOf, listOf, matches, summaryOf, choicesOf, viewOp, readyViews, bulkRun, MAX_VIEWS } from "./caseload.js";
import { seer, ROUTE_ROLES } from "./access.js";
import { assignOp } from "./public/staff.js";

const TODAY = "2026-12-10";
const STAFF = [{ name: "Sam Patel", role: "manager", manager: "" }, { name: "Dana Example", role: "manager", manager: "" },
  { name: "Jo Bloggs", role: "worker", manager: "Sam Patel" }, { name: "Tom Hart", role: "worker", manager: "Sam Patel" }, { name: "Mo Test", role: "worker", manager: "Dana Example" }];
const PROPS = [{ id: "p1", name: "4 Harbour Row", provider: "Concept" }, { id: "p2", name: "10 Example Street", provider: "Dawson" }];
// 120 made-up tenants: worker, property, audit and contact cycle so every filter has something to find.
const tenant = (i) => ({
  id: `t${i}`, name: `Person ${String(i).padStart(3, "0")}`, roomName: `Room ${i % 30 + 1}`, worker: ["Jo Bloggs", "Tom Hart", "Mo Test"][i % 3], moveIn: i % 4 ? "2026-01-01" : "2026-11-01",
  notes: i % 5 ? [{ id: `n${i}`, date: i % 2 ? "2026-12-08" : "2026-11-20", text: "Visit." }] : [], proofs: [], reviews: [],
  risks: [{ name: "Money", score: i % 7 === 0 ? 6 : 2, plan: null }], audit: i % 4 === 0 ? null : { total: [8, 13, 17][i % 3], rag: ["RED", "AMBER", "GREEN"][i % 3], today: i % 2 ? "2026-11-30" : "2026-06-01" },
  requests: i === 7 ? [{ open: true }] : [], archived: i === 119 ? { date: "2026-12-01" } : null, contactDays: 7,
});
const rows = Array.from({ length: 120 }, (_, i) => tenant(i)).map((r) => rowOf(r, PROPS[r.id.slice(1) % 2], TODAY)).sort((a, b) => a.name.localeCompare(b.name));
const ctx = { today: TODAY };

test("a row holds figures and names only, no note text", () => {
  const r = rows.find((x) => x.id === "t1");
  assert.deepEqual(Object.keys(r).sort(), ["actions", "archived", "auditDate", "contact", "group", "id", "lastContact", "moveOut", "name", "nextVisit", "property", "propertyId", "provider", "rag", "requestOpen", "review", "reviewStatus", "riskNoPlan", "room", "safeguarding", "score", "worker"]);
  assert.equal(JSON.stringify(rows).includes("Visit."), false);
  assert.deepEqual([r.contact, r.provider, r.score, r.reviewStatus], [2, "Dawson", 13, "overdue"]);
});

test("paging: 50 a page by default, 100 or 200 on request, and the total", () => {
  const d = listOf(rows, {}, ctx);
  assert.deepEqual([d.total, d.page, d.pages, d.size, d.rows.length], [119, 1, 3, 50, 50]); // the archived tenant is left out
  assert.equal(listOf(rows, { page: "3" }, ctx).rows.length, 19);
  assert.equal(listOf(rows, { size: "100" }, ctx).rows.length, 100);
  assert.equal(listOf(rows, { size: "9999" }, ctx).size, 200);
  assert.equal(listOf(rows, { all: 1 }, ctx).rows.length, 119);
});

test("filters: property, provider, worker, team, RAG, not audited 90 days, contact, review, risk, request, archived, search", () => {
  const n = (p, c = ctx) => matches(rows, p, c).length;
  assert.equal(n({ property: "p1" }), 60);
  assert.equal(n({ provider: "Concept" }), 60);
  assert.equal(n({ worker: "Mo Test" }), 39);
  assert.equal(n({ team: "Sam Patel" }, { ...ctx, team: new Set(["Sam Patel", "Jo Bloggs", "Tom Hart"]) }), 80);
  assert.equal(n({ rag: "none" }), 30);
  assert.ok(matches(rows, { rag: "RED" }, ctx).every((x) => x.rag === "RED"));
  assert.ok(matches(rows, { audit: "old" }, ctx).every((x) => !x.auditDate || x.auditDate < "2026-09-11"));
  assert.ok(matches(rows, { contact: "7" }, ctx).every((x) => x.contact == null || x.contact >= 7));
  assert.ok(n({ review: "overdue" }) > 0 && matches(rows, { review: "overdue" }, ctx).every((x) => x.reviewStatus === "overdue"));
  assert.ok(matches(rows, { risk: "1" }, ctx).every((x) => x.riskNoPlan > 0));
  assert.deepEqual(matches(rows, { request: "1" }, ctx).map((x) => x.id), ["t7"]);
  assert.deepEqual(matches(rows, { archived: "1" }, ctx).map((x) => x.id), ["t119"]);
  assert.equal(n({ q: "harbour" }), 60); // property name
  assert.equal(n({ q: "dawson" }), 59); // provider
  assert.equal(n({ q: "person 012" }), 1); // name
  assert.equal(n({ prop: "4 Harbour Row" }), 60); // older links by property name
  assert.equal(n({ property: "p1", rag: "RED", contact: "7" }), matches(rows, { property: "p1" }, ctx).filter((x) => x.rag === "RED" && (x.contact == null || x.contact >= 7)).length);
  assert.equal(n({ nonsense: "x" }), 119); // unknown filters are ignored
});

test("sort by any column, both ways; not audited sorts as the worst; ties stay by name; grouped by property", () => {
  const ids = (p) => listOf(rows, { all: 1, ...p }, ctx).rows;
  const s = ids({ sort: "score" });
  assert.equal(s[0].score, null);
  assert.ok(s.at(-1).score === 17);
  assert.equal(ids({ sort: "score", dir: "desc" })[0].score, 17);
  const w = ids({ sort: "worker" }).filter((x) => x.worker === "Jo Bloggs");
  assert.deepEqual(w.map((x) => x.name), [...w.map((x) => x.name)].sort());
  for (const k of ["name", "property", "room", "provider", "contact", "review", "actions"]) assert.equal(ids({ sort: k }).length, 119, k);
  const g = ids({ group: "property", sort: "score", dir: "desc" });
  assert.deepEqual([...new Set(g.map((x) => x.property))], ["10 Example Street", "4 Harbour Row"]);
  assert.equal(g[0].score, 17); // within a property, the chosen sort
  const kw = ids({ group: "worker" }).map((x) => x.worker);
  assert.deepEqual(kw, [...kw].sort()); // grouped by key worker: each worker's tenants together
  const st = ids({ group: "status" }).map((x) => x.group);
  assert.deepEqual(st, [...st].sort()); // grouped by status: needs you now (attention) first
});

test("summary: what a property's or a worker's page shows", () => {
  const s = summaryOf(matches(rows, { property: "p2" }, ctx));
  assert.equal(s.tenants, 59);
  assert.equal(s.rag.GREEN + s.rag.AMBER + s.rag.RED + s.rag.none, 59);
  assert.ok(s.avg > 8 && s.avg < 17);
  assert.equal(listOf(rows, { property: "p2" }, ctx).summary.tenants, 59);
  assert.deepEqual(choicesOf(rows).providers, ["Concept", "Dawson"]);
});

test("saved views: per person, named, replaced by name, capped; page and ticks are not saved", () => {
  let mine = viewOp([], { op: "save", name: "Harbour Row RED", q: "property=p1&rag=RED&page=3&select=1" });
  assert.deepEqual(mine, [{ name: "Harbour Row RED", q: "property=p1&rag=RED" }]);
  mine = viewOp(mine, { op: "save", name: "harbour row red", q: "property=p1" });
  assert.equal(mine.length, 1);
  assert.throws(() => viewOp(mine, { op: "save", name: " ", q: "" }), /name/);
  assert.deepEqual(viewOp(mine, { op: "delete", name: "Harbour Row RED" }), []);
  const full = Array.from({ length: MAX_VIEWS }, (_, i) => ({ name: `v${i}`, q: "" }));
  assert.throws(() => viewOp(full, { op: "save", name: "one more", q: "" }), /Delete one/);
  // Each person's own list: the server keeps store._views[name]; a manager's ready-made "My team" is their own team.
  const store = {};
  for (const [who, name] of [["Sam Patel", "Mine"], ["Dana Example", "Hers"]]) store[who] = viewOp(store[who] ?? [], { op: "save", name, q: "rag=RED" });
  assert.deepEqual(Object.fromEntries(Object.entries(store).map(([k, v]) => [k, v.map((x) => x.name)])), { "Sam Patel": ["Mine"], "Dana Example": ["Hers"] });
  assert.equal(readyViews({ role: "manager", name: "Sam Patel" })[0].q, "team=Sam%20Patel");
  assert.equal(readyViews({ role: "admin", name: "Alex" }).some((v) => v.name === "My team"), false);
});

test("bulk reassign: a manager changes only their own team's tenants, to their own team, with a reason", () => {
  const sam = { role: "manager", name: "Sam Patel" }, see = seer(sam, { staff: STAFF }), history = {};
  const people = rows.slice(0, 6).map((x) => ({ id: x.id, name: x.name, worker: x.worker }));
  const each = (to) => (r) => { const e = assignOp(STAFF, (history[r.id] ??= []), { worker: to, reason: "Caseloads shared out" }, sam, r.worker); return { from: e.from, to: e.worker }; };
  const out = bulkRun(people, see, each("Tom Hart"));
  assert.ok(out.skipped.some((x) => x.why === "Not in your team.")); // Mo Test's tenants
  assert.ok(out.skipped.some((x) => /already the key worker/.test(x.why)));
  assert.ok(out.changed.length > 0 && out.changed.every((x) => x.to === "Tom Hart" && x.from === "Jo Bloggs"));
  assert.equal(Object.values(history).flat()[0].reason, "Caseloads shared out");
  const out2 = bulkRun(people.filter(see), see, each("Mo Test")); // a worker in someone else's team
  assert.equal(out2.changed.length, 0);
  assert.ok(out2.skipped.every((x) => /not in your team/.test(x.why)));
  // Workers and the agent get no bulk actions at all; anyone who sees names may list and save views.
  assert.deepEqual(ROUTE_ROLES["POST /api/bulk"], ["manager", "auditor", "admin"]);
  assert.equal(ROUTE_ROLES["GET /api/caseload"].includes("rsl"), false);
});

test("speed: 1,200 tenants filter, sort and page in well under half a second", () => {
  const big = Array.from({ length: 10 }, (_, k) => rows.map((x) => ({ ...x, id: `${x.id}-${k}`, propertyId: `p${k}` }))).flat();
  const t0 = performance.now();
  for (const p of [{}, { sort: "contact", dir: "desc" }, { rag: "RED", q: "person" }, { group: "property", size: "200" }]) listOf(big, p, ctx);
  assert.ok(performance.now() - t0 < 500, `${performance.now() - t0} ms`);
});
