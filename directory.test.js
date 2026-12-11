import test from "node:test";
import assert from "node:assert/strict";
import { sideGroups, SIDE_CAP } from "./public/directory.js";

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
].map((r) => ({ r }));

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
