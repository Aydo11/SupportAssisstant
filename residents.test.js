import test from "node:test";
import assert from "node:assert/strict";
import { newResident, parseRisks } from "./residents.js";

const form = { name: " Pat Test ", age: "40", property: "22 Sample Road", room: "Room 1", moveIn: "2026-12-01", worker: "Jo Bloggs", risks: "Money and rent: 7\n\nMental health - 5" };

test("builds a resident with a unique id, room and parsed risks", () => {
  const r = newResident(form, ["pat-test"], "2026-12-10");
  assert.equal(r.id, "pat-test-2");
  assert.equal(r.name, "Pat Test");
  assert.equal(r.room, "Room 1, 22 Sample Road");
  assert.deepEqual(r.risks, [{ name: "Money and rent", score: 7, plan: null }, { name: "Mental health", score: 5, plan: null }]);
  assert.equal(r.tenancy.licenceSigned, null);
});

test("rejects bad input", () => {
  const no = (patch, msg) => assert.throws(() => newResident({ ...form, ...patch }, [], "2026-12-10"), msg);
  no({ name: "" }, /Name is required/);
  no({ age: "12" }, /Age/);
  no({ moveIn: "2027-01-01" }, /future/);
  no({ moveIn: "soon" }, /must be a date/);
  assert.throws(() => parseRisks("Money: 11"), /scored 1 to 10/);
});
