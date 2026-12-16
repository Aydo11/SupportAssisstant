import { test } from "node:test";
import assert from "node:assert/strict";
import { auditList, byProperty, auditDue, AUDIT_DAYS } from "./public/auditlist.js";
import { AUDIT_DAYS as CASELOAD_DAYS } from "./caseload.js";

const today = "2026-12-16";
const rs = [
  { id: "a", name: "Ada Test", room: "Room 1, Harbour Row", property: "Harbour Row", worker: "Sam Patel", audit: { rag: "GREEN", today: "2026-12-01" } },
  { id: "b", name: "Ben Test", room: "Room 2, Harbour Row", property: "Harbour Row", worker: "Jo Lee", audit: { rag: "RED", today: "2026-11-01" } },
  { id: "c", name: "Cal Test", room: "Room 1, Mill House", property: "Mill House", worker: "Sam Patel" },
  { id: "d", name: "Dee Test", room: "Room 3, Mill House", property: "Mill House", worker: "Jo Lee", audit: { rag: "RED", today: "2026-06-01" } },
  { id: "e", name: "Eve Test", room: "Room 9", property: "", worker: "", audit: { rag: "AMBER", today: "2026-10-01" } },
];
const ids = (p) => auditList(rs, p, today).map((r) => r.id).join("");

test("worst first by default: not audited, then RED (oldest audit first), AMBER, GREEN", () => assert.equal(ids({}), "cdbea"));
test("other sorts", () => {
  assert.equal(ids({ sort: "name" }), "abcde");
  assert.equal(ids({ sort: "property" }), "abcde"); // no property last
  assert.equal(ids({ sort: "date" }), "cdeba"); // never audited first, then oldest
  assert.equal(ids({ sort: "nonsense" }), "cdbea");
});
test("search finds name, room, property or key worker, any case", () => {
  assert.equal(ids({ q: "ben" }), "b");
  assert.equal(ids({ q: "room 3" }), "d");
  assert.equal(ids({ q: "MILL" }), "cd");
  assert.equal(ids({ q: "jo lee" }), "db");
  assert.equal(ids({ q: "nobody" }), "");
});
test("filters: property, result, key worker, audit due", () => {
  assert.equal(ids({ property: "Harbour Row" }), "ba");
  assert.equal(ids({ rag: "RED" }), "db");
  assert.equal(ids({ rag: "none" }), "c");
  assert.equal(ids({ rag: "PURPLE" }), "cdbea"); // unknown: ignored
  assert.equal(ids({ worker: "Sam Patel", rag: "GREEN" }), "a");
  assert.equal(ids({ due: "1" }), "cd"); // never, or more than 90 days ago
});
test("audit due is the same 90 days as the Residents page", () => {
  assert.equal(AUDIT_DAYS, CASELOAD_DAYS);
  assert.equal(auditDue({ audit: { today: "2026-09-17" } }, today), false);
  assert.equal(auditDue({ audit: { today: "2026-09-16" } }, today), true);
});
test("grouped by property, by name, no property last, order kept inside", () => {
  assert.deepEqual(byProperty(auditList(rs, {}, today)).map(([k, xs]) => [k, xs.map((r) => r.id).join("")]), [["Harbour Row", "ba"], ["Mill House", "cd"], ["", "e"]]);
});
