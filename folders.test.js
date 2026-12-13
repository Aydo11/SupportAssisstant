import test from "node:test";
import assert from "node:assert/strict";
import { folderOp, folderList, inFolder, FOLDER_EDITORS, MAX_FOLDERS } from "./folders.js";
import { matches } from "./caseload.js";
import { ROUTE_ROLES } from "./access.js";

const SAM = { name: "Sam Patel", role: "manager" }, ALEX = { name: "Alex Reid", role: "admin" };
let n = 0;
const opts = () => ({ now: "2026-12-13T10:00:00Z", newId: () => `f${++n}` });
const rows = [
  { id: "a", propertyId: "p1", archived: false }, { id: "b", propertyId: "p1", archived: false }, { id: "c", propertyId: "p2", archived: false },
  { id: "d", propertyId: "p3", archived: false }, { id: "e", propertyId: "p1", archived: true },
];

test("only managers and admins change folders; workers, auditors, agents and the RSL cannot", () => {
  assert.deepEqual(FOLDER_EDITORS, ["manager", "admin"]);
  for (const role of ["worker", "auditor", "agent", "rsl", undefined]) assert.throws(() => folderOp([], { op: "create", name: "X" }, { name: "Someone", role }, opts()), { status: 403 });
  assert.deepEqual(ROUTE_ROLES["POST /api/folders"], ["manager", "admin"]);
  assert.ok(ROUTE_ROLES["GET /api/folders"].includes("worker"), "workers see the folders");
  assert.ok(!ROUTE_ROLES["GET /api/folders"].includes("rsl") && !ROUTE_ROLES["GET /api/folders"].includes("agent"));
});

test("make, rename, fill, empty and delete a folder", () => {
  let list = folderOp([], { op: "create", name: "  Ladywood   houses ", props: ["p1", "p1"] }, SAM, opts());
  assert.equal(list[0].name, "Ladywood houses");
  assert.deepEqual(list[0].props, ["p1"]);
  assert.equal(list[0].by, "Sam Patel");
  const id = list[0].id;
  assert.throws(() => folderOp(list, { op: "create", name: "ladywood HOUSES" }, ALEX, opts()), /already a folder/);
  assert.throws(() => folderOp(list, { op: "create", name: "  " }, ALEX, opts()), /name/);
  list = folderOp(list, { op: "rename", id, name: "Ladywood" }, ALEX, opts());
  assert.equal(list[0].name, "Ladywood");
  assert.equal(list[0].by, "Sam Patel", "who made it stays");
  list = folderOp(list, { op: "add", id, props: ["p2"], people: ["d"] }, SAM, opts());
  assert.deepEqual([list[0].props, list[0].people], [["p1", "p2"], ["d"]]);
  list = folderOp(list, { op: "remove", id, props: ["p1"] }, SAM, opts());
  assert.deepEqual(list[0].props, ["p2"]);
  assert.throws(() => folderOp(list, { op: "rename", id: "nope", name: "X" }, SAM, opts()), { status: 404 });
  assert.throws(() => folderOp(list, { op: "explode", id }, SAM, opts()), /Make, rename/);
  assert.deepEqual(folderOp(list, { op: "delete", id }, SAM, opts()), []);
});

test("deleting a folder or taking something out never touches residents", () => {
  const before = structuredClone(rows);
  let list = folderOp([], { op: "create", name: "New move-ins", props: ["p1"], people: ["c"] }, SAM, opts());
  list = folderOp(list, { op: "remove", id: list[0].id, people: ["c"] }, SAM, opts());
  folderOp(list, { op: "delete", id: list[0].id }, SAM, opts());
  assert.deepEqual(rows, before);
});

test("the old list is never changed, and there is a cap", () => {
  const list = folderOp([], { op: "create", name: "A" }, SAM, opts()), copy = structuredClone(list);
  folderOp(list, { op: "rename", id: list[0].id, name: "B" }, SAM, opts());
  assert.deepEqual(list, copy);
  const full = Array.from({ length: MAX_FOLDERS }, (_, i) => ({ id: `x${i}`, name: `F${i}`, props: [], people: [] }));
  assert.throws(() => folderOp(full, { op: "create", name: "One more" }, SAM, opts()), /Delete one first/);
});

test("a property brings in everyone living there; the list filters by folder", () => {
  const f = { id: "f", name: "F", props: ["p1"], people: ["d"] };
  assert.deepEqual(rows.filter((x) => inFolder(f, x)).map((x) => x.id), ["a", "b", "d", "e"]);
  assert.equal(inFolder(null, rows[0]), false);
  const lite = rows.map((x) => ({ ...x, name: x.id, room: "", property: "", provider: "", worker: "" }));
  assert.deepEqual(matches(lite, {}, { today: "2026-12-13", folder: f }).map((x) => x.id), ["a", "b", "d"], "archived stay out");
  assert.deepEqual(matches(lite, {}, { today: "2026-12-13", folder: { props: [], people: [] } }), [], "a deleted folder matches no one");
});

test("counts are this person's current residents; only editors get what is inside", () => {
  const list = [{ id: "f", name: "F", props: ["p1"], people: ["d"], by: "Sam Patel" }];
  assert.equal(folderList(list, rows, SAM)[0].count, 3);
  assert.equal(folderList(list, rows.slice(0, 1), SAM)[0].count, 1, "a manager counts only who they can see");
  const w = folderList(list, rows, { name: "Jo Bloggs", role: "worker" })[0];
  assert.deepEqual(Object.keys(w).sort(), ["by", "count", "id", "name"]);
});
