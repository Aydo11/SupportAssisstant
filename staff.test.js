import test from "node:test";
import assert from "node:assert/strict";
import { seedStaff, staffOp, assignOp, teamUnder, keyWorkerOf, workerLabel, whyNone, disableOp } from "./public/staff.js";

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
  assert.equal(keyWorkerOf({ worker: "adam" }, null, staff), ""); // not on the staff list: no key worker, never a hidden name
  assert.equal(keyWorkerOf({ worker: "  JO   bloggs" }, null, staff), "Jo Bloggs"); // case and extra spaces ignored
  assert.equal(workerLabel({ worker: "", workerWhy: whyNone("adam", staff) }), "No key worker yet ('adam' isn't on the staff list)");
  assert.equal(workerLabel({ worker: "" }), "No key worker yet");
  assert.equal(workerLabel({ worker: "Jo Bloggs", workerOffList: false }), "Jo Bloggs");
});

test("only a support worker or a manager can be a tenant's key worker", () => {
  const { staff, log } = setup(), admin = { role: "admin", name: "Ann Admin" };
  staffOp(staff, log, { name: "Rhona RSL", role: "rsl" }, "Ann Admin");
  assert.throws(() => assignOp(staff, [], { worker: "Rhona RSL" }, admin, "Jo Bloggs"), /cannot be a key worker/);
  assignOp(staff, [], { worker: "Mo Manager" }, admin, "Jo Bloggs");
});

test("profile details are kept when the role changes; a bad email is refused", () => {
  const { staff, log } = setup();
  staffOp(staff, log, { name: "Jo Bloggs", role: "worker", manager: "Mo Manager", jobTitle: "Support worker", phone: "07700 900123", email: "jo@example.org", startDate: "2025-03-01" }, "Ann Admin");
  const row = staffOp(staff, log, { name: "Jo Bloggs", role: "manager", manager: "" }, "Ann Admin");
  assert.equal(row.email, "jo@example.org");
  assert.deepEqual(log.at(-1).changed, ["role", "manager"]);
  assert.throws(() => staffOp(staff, log, { name: "Jo Bloggs", role: "worker", email: "not an email" }, "Ann Admin"), /email/);
});

test("turning off a leaver's sign-in: their tenants go to No key worker, team given a new manager first, never yourself", () => {
  const { staff, log } = setup();
  assert.throws(() => disableOp(staff, log, { name: "Mo Manager" }, "Ann Admin", 0), /1 person reports to Mo Manager/);
  assert.throws(() => disableOp(staff, log, { name: "Tom Hart" }, "Tom Hart", 0), /your own/);
  disableOp(staff, log, { name: "Jo Bloggs", reason: "Left" }, "Ann Admin", 3);
  assert.equal(staff.find((s) => s.name === "Jo Bloggs").disabled.by, "Ann Admin");
  assert.equal(log.at(-1).tenants, 3);
  assert.equal(keyWorkerOf({ worker: "Jo Bloggs" }, null, staff), ""); // archived: their tenants show under No key worker
  assert.equal(whyNone("Jo Bloggs", staff), "Jo Bloggs has left");
  assert.throws(() => assignOp(staff, [], { worker: "Jo Bloggs" }, { role: "admin", name: "Ann Admin" }, "Tom Hart"), /turned off/);
  staffOp(staff, log, { name: "Jo Bloggs", role: "worker", manager: "Mo Manager" }, "Ann Admin");
  assert.ok(staff.find((s) => s.name === "Jo Bloggs").disabled, "editing details does not turn sign-in back on");
  disableOp(staff, log, { name: "Jo Bloggs", op: "enable" }, "Ann Admin", 0);
  assert.equal(staff.find((s) => s.name === "Jo Bloggs").disabled, undefined);
  assert.deepEqual(log.slice(-2).map((e) => e.op), [undefined, "enable"]);
});

test("a person can have their own tenant target; blank goes back to the team target", () => {
  const staff = [], log = [];
  staffOp(staff, log, { name: "Kay Worker", role: "worker", caseload: "35" }, "Ann Admin");
  assert.equal(staff[0].caseload, 35);
  assert.deepEqual(log.at(-1).changed, ["added"]);
  staffOp(staff, log, { name: "Kay Worker", role: "worker", jobTitle: "Senior" }, "Ann Admin");
  assert.equal(staff[0].caseload, 35, "kept when not sent");
  staffOp(staff, log, { name: "Kay Worker", role: "worker", caseload: "" }, "Ann Admin");
  assert.equal(staff[0].caseload, undefined, "blank uses the team target");
  assert.ok(log.at(-1).changed.includes("caseload"));
  assert.throws(() => staffOp(staff, log, { name: "Kay Worker", role: "worker", caseload: "0" }, "Ann Admin"), /1 to 200/);
});
