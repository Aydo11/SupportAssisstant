import test from "node:test";
import assert from "node:assert/strict";
import { todoItems, teamOverdue, calendarItems, icsFile, personalOp } from "./public/planner.js";
import { seer } from "./access.js";

const today = "2026-12-10";
const tenant = (id, worker, extra = {}) => ({ id, name: `Tenant ${id.toUpperCase()}`, worker, room: "Room 1", moveIn: "2026-09-10", risks: [], proofs: [],
  notes: [{ id: `${id}-1`, date: "2026-12-03", worker, text: "Visit.", proof: "x", followUps: [], nextSteps: [] }], ...extra });
const ev = (id, status, by = "Ann", reason = "") => ({ id, status, by, reason, at: "2026-12-01T10:00:00Z" });

test("todoItems: gathers actions, audit tasks, next steps, notes to sign, reviews and own to-dos, overdue first", () => {
  const a = tenant("a", "Jo", {
    actions: [{ id: "a1", text: "Call the GP", due: "2026-12-05", owner: "Jo", by: "Jo" }, { id: "a2", text: "Later thing", due: "2026-12-30", owner: "Jo", by: "Jo" },
      { id: "a3", text: "Fix the risk plan", due: "2026-12-12", owner: "Jo", by: "Ann", source: "audit" }, { id: "a4", text: "Kay's job", due: "2026-12-01", owner: "Kay", by: "Kay" }],
    draft: { input: {} }, session: { worker: "Jo", date: "2026-12-09" },
  });
  a.notes[0].nextSteps = [{ text: "Bring the bus pass form", due: "2026-12-11" }];
  const list = todoItems([a], { name: "Jo", role: "worker" }, today, [{ id: "p1", text: "Order leaflets", due: today, done: false }, { id: "p2", text: "Old", done: true }]);
  assert.deepEqual(list.map((x) => [x.kind, x.due]), [["action", "2026-12-05"], ["sign", "2026-12-09"], ["review", today], ["mine", today], ["step", "2026-12-11"], ["task", "2026-12-12"]]);
  assert.ok(list[0].overdue && list[0].href === "#/residents/a/actions");
  assert.equal(list[1].href, "#/check/a"); // the draft is signed on the check page
  assert.ok(!list.some((x) => /Later thing|Kay's job|Old/.test(x.text)), "not due yet, someone else's, and ticked-off items are left out");
});

test("todoItems: a manager gets tasks to sign off; the RSL and the agent get nothing", () => {
  const a = tenant("a", "Jo", { actions: [{ id: "a1", text: "Fix the plan", owner: "Jo", by: "Ann", source: "audit" }], actionEvents: [ev("a1", "done", "Jo", "Done it")] });
  assert.deepEqual(todoItems([a], { name: "Ann", role: "manager" }, today).map((x) => x.kind), ["review", "signoff"]); // the team's quarterly review due today, too
  assert.deepEqual(todoItems([a], { name: "Jo", role: "worker" }, today).map((x) => x.kind), ["review"]); // done: no longer the worker's job
  assert.deepEqual(todoItems([a], { name: "R", role: "rsl" }, today), []);
  assert.deepEqual(todoItems([a], { name: "Lee", role: "agent" }, today), []);
});

test("teamOverdue: each worker's overdue items only", () => {
  const a = tenant("a", "Jo", { actions: [{ id: "a1", text: "Late", due: "2026-12-01", owner: "Jo", by: "Jo" }] }), b = tenant("b", "Kay", { moveIn: "2026-01-01" });
  // Kay's tenant moved in in January and has no quarterly review on file: each missed review is overdue.
  assert.deepEqual(teamOverdue([a, b], today).map((g) => [g.worker, g.items.map((x) => x.text)]), [["Jo", ["Late"]], ["Kay", ["Quarter 1 review", "Quarter 2 review", "Quarter 3 review"]]]);
  b.reviews = [1, 2, 3].map((q) => ({ q, managerSignedAt: "x" }));
  assert.deepEqual(teamOverdue([a, b], today).map((g) => g.worker), ["Jo"], "signed reviews drop off");
});

const staff = [{ name: "Ann", role: "manager", manager: "" }, { name: "Jo", role: "worker", manager: "Ann" }, { name: "Bo", role: "manager", manager: "" }, { name: "Tom", role: "worker", manager: "Bo" }];
test("calendarItems: scoped by role; a worker never sees another team's dates, the RSL sees none", () => {
  const a = tenant("a", "Jo", { deadline: "2026-12-20" }), c = tenant("c", "Tom", { deadline: "2026-12-21" });
  const forMe = (me) => calendarItems([a, c], me, "2026-12-01", "2026-12-31", [], seer(me, { staff }));
  const jo = forMe({ name: "Jo", role: "worker" });
  assert.ok(jo.length && jo.every((x) => x.residentId === "a"));
  assert.deepEqual([...new Set(jo.map((x) => x.kind))].sort(), ["deadline", "review", "session"]);
  assert.deepEqual(jo.filter((x) => x.kind === "session").map((x) => x.date), ["2026-12-10", "2026-12-17", "2026-12-24", "2026-12-31"]); // usual day: Thursday
  assert.ok(forMe({ name: "Ann", role: "manager" }).every((x) => x.residentId === "a"));
  assert.ok(forMe({ name: "Bo", role: "manager" }).every((x) => x.residentId === "c"));
  assert.deepEqual(forMe({ name: "R", role: "rsl" }), []);
  assert.deepEqual(calendarItems([a, c], { name: "R", role: "rsl" }, "2026-12-01", "2026-12-31"), []);
});

test("personal to-dos: add, tick, untick and delete; bad input refused", () => {
  const list = [];
  const t = personalOp(list, { op: "add", text: "  Ring the council ", due: "2026-12-11" }, "2026-12-10T09:00:00Z");
  assert.equal(t.text, "Ring the council");
  personalOp(list, { op: "tick", todoId: t.id, done: true });
  assert.equal(list[0].done, true);
  personalOp(list, { op: "tick", todoId: t.id, done: false });
  assert.equal(list[0].done, false);
  personalOp(list, { op: "delete", todoId: t.id });
  assert.equal(list.length, 0);
  assert.throws(() => personalOp(list, { op: "add", text: " " }), /Write what/);
  assert.throws(() => personalOp(list, { op: "add", text: "x", due: "soon" }), /must be a date/);
  assert.throws(() => personalOp(list, { op: "delete", todoId: "nope" }), /not on your list/);
});

test("icsFile: own items only, all-day or timed, initials not names, escaped", () => {
  const out = icsFile([
    { kind: "session", date: "2026-12-17", time: "10:00", text: "Planned visit", resident: "Alex Sample", residentId: "a", mine: true },
    { kind: "mine", date: "2026-12-11", text: "Buy stamps; envelopes, too", mine: true, id: "p1" },
    { kind: "deadline", date: "2026-12-20", text: "BCC deadline", resident: "Tom Other", residentId: "c", mine: false },
  ], new Date("2026-12-10T09:00:00Z"));
  assert.match(out, /^BEGIN:VCALENDAR\r\n/);
  assert.equal(out.match(/BEGIN:VEVENT/g).length, 2);
  assert.match(out, /DTSTART:20261217T100000\r\nDURATION:PT1H/);
  assert.match(out, /DTSTART;VALUE=DATE:20261211\r\nDTEND;VALUE=DATE:20261212/);
  assert.match(out, /SUMMARY:Visit – AS: Planned visit/);
  assert.match(out, /Buy stamps\\; envelopes\\, too/);
  assert.ok(!/Alex|Sample|Tom/.test(out));
  assert.match(out, /END:VCALENDAR\r\n$/);
});
