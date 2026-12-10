import test from "node:test";
import assert from "node:assert/strict";
import { facts, pick } from "./public/directory.js";

const TODAY = "2026-12-10";
const person = (id, name, property, worker, lastSeen, extra = {}) => ({
  id, name, property, worker, room: `Room 1, ${property}`, moveIn: "2026-10-01", risks: [{ name: "Money", score: extra.top ?? 3 }], proofs: [], roadmap: {},
  notes: lastSeen ? [{ id: `${id}-0`, date: lastSeen, worker, text: "Visit." }] : [], ...extra,
});
const all = [
  person("a", "Alex Sample", "10 Example Street", "Jo Bloggs", "2026-12-08", { top: 7 }),
  person("b", "Bea Test", "10 Example Street", "Tom Hart", "2026-12-03"), // 7 days: due today
  person("c", "Cal Demo", "22 Sample Road", "Tom Hart", null, { audit: { rag: "RED", total: 9 } }), // never seen
  person("d", "Dee Mock", "22 Sample Road", "Jo Bloggs", "2026-11-20", { audit: { rag: "AMBER", total: 13 } }), // 20 days
].map((r) => facts(r, TODAY));

test("filter chips count what tapping them would show", () => {
  const { counts } = pick(all, { filter: "all" }, "Jo Bloggs");
  assert.deepEqual(counts, { all: 4, mine: 2, attention: 2, today: 1, stale: 2, red: 1 });
});

test("search covers name, room, key worker and property; property chips follow the filter", () => {
  assert.deepEqual(pick(all, { q: "tom hart" }).list.map((f) => f.r.id), ["b", "c"]);
  assert.deepEqual(pick(all, { q: "sample road" }).list.map((f) => f.r.id), ["c", "d"]);
  const { list, props, counts } = pick(all, { filter: "attention", prop: "22 Sample Road" });
  assert.deepEqual(list.map((f) => f.r.id), ["c", "d"]);
  assert.deepEqual(props, { "22 Sample Road": 2 }); // the other property has nobody needing attention
  assert.equal(counts.all, 2); // counts respect the chosen property
});

test("sorts: last contact (never seen first), risk, audit", () => {
  assert.deepEqual(pick(all, { sort: "contact" }).list.map((f) => f.r.id), ["c", "d", "b", "a"]);
  assert.equal(pick(all, { sort: "risk" }).list[0].r.id, "a");
  assert.deepEqual(pick(all, { sort: "audit" }).list.map((f) => f.r.id), ["c", "d", "a", "b"]);
});

test("next action: most urgent first", () => {
  assert.equal(all[2].next.text, "First visit");
  assert.equal(all[3].next.text, "Visit overdue");
  assert.equal(all[1].next.text, "Visit due today");
  assert.deepEqual(all[0].next, { text: "Next visit", due: "2026-12-15" });
});
