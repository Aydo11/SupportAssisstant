import test from "node:test";
import assert from "node:assert/strict";
import { migrate, occupancy, checkRoom, propertyFrom, archive, unarchive } from "./properties.js";
import { groupFor, workerStats } from "./public/timeline.js";
import { split } from "./public/directory.js";

const TODAY = "2026-12-10";
const tenant = (id, room, extra = {}) => ({ id, name: `Tenant ${id}`, property: "10 Example Street", propertyId: "10-example-street", room: `${room}, 10 Example Street`, moveIn: "2026-10-01", risks: [], notes: [], proofs: [], ...extra });
const house = () => ({ id: "10-example-street", name: "10 Example Street", address: { lines: ["10 Example Street"], postcode: "" }, rooms: ["Room 1", "Room 2", "Room 3", "Room 4", "Room 5", "Room 6"] });
const six = () => [1, 2, 3, 4, 5, 6].map((n) => tenant(`t${n}`, `Room ${n}`));

test("migration turns property names into records with links, and runs once", () => {
  const db = { properties: [], links: {} };
  const rs = [{ id: "a", property: "10 Example Street", room: "Room 2, 10 Example Street" }, { id: "b", property: "22 Sample Road", room: "Room 7, 22 Sample Road" }];
  assert.equal(migrate(db, rs), true);
  assert.deepEqual(db.properties.map((p) => [p.name, p.rooms.length]), [["10 Example Street", 6], ["22 Sample Road", 7]]);
  assert.deepEqual(db.links, { a: "10-example-street", b: "22-sample-road" });
  assert.equal(migrate(db, rs), false);
});

test("the server rejects a 7th resident in a 6-room house, and a shared room", () => {
  assert.throws(() => checkRoom(house(), "Room 1", six()), /10 Example Street is full \(6 of 6 rooms\)/);
  const five = six().slice(1); // Room 1 is free
  assert.throws(() => checkRoom(house(), "Room 2", five), /Room 2 at 10 Example Street is taken by Tenant t2/);
  assert.doesNotThrow(() => checkRoom(house(), "Room 1", five));
});

test("rooms can't drop below the number occupied, or lose an occupied room", () => {
  const p = house(), cur = [tenant("a", "Room 1"), tenant("b", "Room 6")];
  assert.throws(() => propertyFrom({ name: p.name, line1: "x", rooms: 1 }, [p], cur, p), /needs at least 2 rooms/);
  assert.throws(() => propertyFrom({ name: p.name, line1: "x", rooms: 5 }, [p], cur, p), /Room 6 is occupied by Tenant b/);
  assert.deepEqual(propertyFrom({ name: p.name, line1: "x", rooms: 8 }, [p], cur, p).rooms.slice(-2), ["Room 7", "Room 8"]);
});

test("archiving frees the room and changes nothing in the file", () => {
  const p = house(), rs = six(), s = {}, before = JSON.stringify(rs[1]);
  assert.throws(() => archive(s, rs[1], { role: "worker", date: TODAY, reason: "moved-on", by: "Sam" }, TODAY), /Only managers, auditors and admins/);
  archive(s, rs[1], { role: "manager", date: "2026-12-01", reason: "moved-on", by: "Jo Bloggs" }, TODAY);
  assert.equal(s.archived.date, "2026-12-01");
  assert.equal(s.archiveLog[0].by, "Jo Bloggs");
  assert.equal(JSON.stringify(rs[1]), before);
  const cur = rs.filter((r) => r !== rs[1]);
  assert.deepEqual(occupancy(p, cur).free, ["Room 2"]);
  assert.doesNotThrow(() => checkRoom(p, "Room 2", cur));
});

test("archived tenants are left out of current counts", () => {
  const rs = [tenant("a", "Room 1", { worker: "Jo" }), tenant("b", "Room 2", { worker: "Jo", archived: { date: "2026-12-01" } })];
  const { current: cur, archived } = split(rs); // the app's load(): badges, Today, alerts and workers all use the current list
  assert.deepEqual(archived.map((r) => r.id), ["b"]);
  assert.equal(cur.filter((r) => groupFor(r, TODAY) === "attention").length, 1);
  assert.equal(workerStats(cur, TODAY)[0].residents, 1);
});

test("unarchive needs a manager, a reason, and the room still free", () => {
  const p = house(), [a, b] = [tenant("a", "Room 2"), tenant("b", "Room 2")], s = {};
  archive(s, a, { role: "admin", date: "2026-12-01", reason: "other", note: "Went to family", by: "Ann" }, TODAY);
  assert.throws(() => unarchive(s, a, p, [b], { role: "manager", reason: "Came back", by: "Jo" }), /Room 2 at 10 Example Street is taken by Tenant b/);
  assert.throws(() => unarchive(s, a, p, [], { role: "worker", reason: "Came back", by: "Jo" }), /Only managers, auditors and admins/);
  unarchive(s, a, p, [], { role: "manager", reason: "Came back", by: "Jo" });
  assert.equal(s.archived, undefined);
  assert.deepEqual(s.archiveLog.map((x) => x.action), ["archived", "unarchived"]);
});
