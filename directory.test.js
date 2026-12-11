import test from "node:test";
import assert from "node:assert/strict";
import { facts, pick, sideGroups, SIDE_CAP } from "./public/directory.js";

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

test("sidebar: a short list is the three groups in full, with no property groups", () => {
  const s = sideGroups(all.map((f) => f.r), TODAY);
  assert.equal(s.big, false);
  assert.deepEqual(s.groups.map((g) => [g.key, g.rows.map((r) => r.id)]), [["attention", ["c", "d"]], ["today", ["b"]], ["week", ["a"]]]);
});

test("sidebar: a big list caps each group, groups the rest by property and searches name, room or property", () => {
  const many = Array.from({ length: 60 }, (_, i) => person(`p${i}`, `Person ${String(i).padStart(2, "0")}`, i % 3 ? "4 Harbour Row" : "10 Example Street", "Tom Hart",
    i < 12 ? null : "2026-12-08", i === 20 ? { audit: { rag: "AMBER", total: 13 } } : i === 0 ? { audit: { rag: "RED", total: 8 } } : {}));
  const s = sideGroups(many, TODAY);
  assert.equal(s.big, true);
  assert.deepEqual(s.groups.map((g) => [g.label, g.total, g.rows.length]), [["Needs attention", 12, SIDE_CAP], ["Due today", 0, 0], ["10 Example Street", 16, SIDE_CAP], ["4 Harbour Row", 32, SIDE_CAP]]);
  assert.equal(s.groups[0].more, "#/residents?filter=attention");
  const ex = s.groups[2];
  assert.equal(ex.more, "#/residents?prop=10+Example+Street");
  assert.deepEqual([ex.red, ex.amber], [1, 0]); // the property's RED tenant counts though they are listed under Needs attention
  const q = sideGroups(many, TODAY, "harbour");
  assert.equal(q.matches, 40);
  assert.deepEqual(q.groups.map((g) => g.label), ["Needs attention", "Due today", "4 Harbour Row"]);
  assert.equal(q.groups[2].more, "#/residents?prop=4+Harbour+Row&q=harbour");
  assert.equal(sideGroups(many, TODAY, "person 05").matches, 1);
});
