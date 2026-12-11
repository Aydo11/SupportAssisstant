import test from "node:test";
import assert from "node:assert/strict";
import { seedStaff, staffOp, assignOp, teamUnder, keyWorkerOf, workerLabel } from "./public/staff.js";

const setup = () => {
  const staff = seedStaff([{ worker: "Jo Bloggs" }, { worker: "Tom Hart" }, { worker: "Jo Bloggs" }]), log = [];
  staffOp(staff, log, { name: "Mo Manager", role: "manager" }, "Ann Admin");
  staffOp(staff, log, { name: "Jo Bloggs", role: "worker", manager: "Mo Manager" }, "Ann Admin");
  return { staff, log };
};

test("staff layers: workers sit under managers, with no loops", () => {
  const { staff, log } = setup();
  assert.deepEqual([...teamUnder(staff, "Mo Manager")], ["Jo Bloggs"]);
  assert.throws(() => staffOp(staff, log, { name: "Mo Manager", role: "manager", manager: "Jo Bloggs" }, "Ann Admin"), /own team/);
  assert.throws(() => staffOp(staff, log, { name: "X", role: "boss" }, "Ann Admin"), /Pick a role/);
  assert.equal(log.length, 2);
});

test("a manager assigns tenants only within their team; an admin can assign anyone", () => {
  const { staff } = setup(), h = [];
  const mo = { role: "manager", name: "Mo Manager" };
  assert.throws(() => assignOp(staff, h, { worker: "Tom Hart" }, mo, "Jo Bloggs"), /not in your team/);
  assert.throws(() => assignOp(staff, h, { worker: "Jo Bloggs" }, mo, "Tom Hart"), /not in your team/);
  assignOp(staff, h, { worker: "Mo Manager" }, mo, "Jo Bloggs");
  assignOp(staff, h, { worker: "Tom Hart", reason: "Cover" }, { role: "admin", name: "Ann Admin" }, "Mo Manager");
  assert.throws(() => assignOp(staff, h, { worker: "Tom Hart" }, { role: "worker", name: "Jo Bloggs" }, "Mo Manager"), /admin, auditor or manager/);
  assert.deepEqual(h.map((e) => `${e.from}>${e.worker}`), ["Jo Bloggs>Mo Manager", "Mo Manager>Tom Hart"]);
});

test("one key worker: latest assignment wins, names spelled as on the staff list, unknown names say so", () => {
  const { staff } = setup(), sam = { worker: "Tom Hart" };
  assert.equal(keyWorkerOf(sam, [], staff), "Tom Hart");
  assert.equal(keyWorkerOf(sam, [{ worker: "Tom Hart" }, { worker: "Jo Bloggs" }], staff), "Jo Bloggs");
  assert.equal(keyWorkerOf({ worker: " jo bloggs " }, null, staff), "Jo Bloggs");
  assert.equal(keyWorkerOf({ worker: "adam" }, null, staff), "adam");
  assert.equal(workerLabel({ worker: "adam", workerOffList: true }), "adam (not on staff list)");
  assert.equal(workerLabel({ worker: "Jo Bloggs", workerOffList: false }), "Jo Bloggs");
});

test("only a support worker or a manager can be a tenant's key worker", () => {
  const { staff, log } = setup(), admin = { role: "admin", name: "Ann Admin" };
  staffOp(staff, log, { name: "Rhona RSL", role: "rsl" }, "Ann Admin");
  assert.throws(() => assignOp(staff, [], { worker: "Rhona RSL" }, admin, "Jo Bloggs"), /cannot be a key worker/);
  assignOp(staff, [], { worker: "Mo Manager" }, admin, "Jo Bloggs");
});
