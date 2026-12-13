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
    { kind: "deadline", date: "2026-12-20", text: "Council deadline (BCC)", resident: "Tom Other", residentId: "c", mine: false },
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

test("calendarItems: reviews, risk plans, anniversaries, missed visits and catch-up; scoped like the files", () => {
  const a = tenant("a", "Jo", { moveIn: "2025-12-20", reviews: [{ q: 1 }], risks: [{ name: "Money", score: 6, plan: "2025-12-15" }],
    actions: [{ id: "a1", text: "Call the GP", due: "2026-12-05", owner: "Jo", by: "Jo" }] });
  a.notes.push({ id: "a-2", date: "2026-12-08", worker: "Jo", text: "Missed visit. Not in.", mode: "Missed", followUps: [], nextSteps: [] });
  const c = tenant("c", "Tom", { deadline: "2026-12-21" });
  const range = (me, see) => calendarItems([a, c], me, "2026-12-01", "2026-12-31", [{ id: "p1", text: "Ring council", due: "2026-12-02", done: false }], see, today);
  const jo = range({ name: "Jo", role: "worker" }, seer({ name: "Jo", role: "worker" }, { staff }));
  const of = (k) => jo.filter((x) => x.kind === k).map((x) => [x.date, x.text, x.late]);
  assert.deepEqual(of("movein"), [["2026-12-20", "1 year since moving in", false]]);
  assert.deepEqual(of("plan"), [["2026-12-15", "Risk plan review: Money", false]]);
  assert.deepEqual(of("review"), [["2026-12-20", "Quarter 4 review", false]], "quarter 1 is done; 2 and 3 fall before this month");
  assert.deepEqual(of("action"), [["2026-12-05", "Call the GP", true]], "open and past its date: catch up");
  assert.deepEqual(of("mine"), [["2026-12-02", "Ring council", true]]);
  assert.ok(jo.every((x) => x.residentId !== "c" && x.worker === "Jo"), "never another worker's tenant");
  assert.ok(jo.filter((x) => x.kind === "session" && !x.late).every((x) => x.date >= today), "planned visits from today on");
  assert.deepEqual(of("session").filter((x) => x[2]), [], "a visit on the 8th is a missed one, so the usual day is not yet due");
  const b = tenant("b", "Jo"); // last visit Thu 3 Dec: Thu 10 Dec (today) planned; on the 12th it is a visit to catch up
  assert.deepEqual(calendarItems([b], { name: "Jo", role: "worker" }, "2026-12-07", "2026-12-13", [], undefined, "2026-12-12").filter((x) => x.kind === "session").map((x) => [x.kind, x.date, x.late]), [["session", "2026-12-10", true]]);
  // The missed visit shows until there is a visit after it.
  const missed = (r) => calendarItems([r], { name: "Jo", role: "worker" }, "2026-12-01", "2026-12-31", [], undefined, today).filter((x) => x.kind === "missed");
  assert.deepEqual(missed(a).map((x) => [x.date, x.late]), [["2026-12-08", true]]);
  assert.deepEqual(missed({ ...a, notes: [...a.notes, { id: "a-3", date: "2026-12-09", worker: "Jo", text: "Visit.", proof: "x", followUps: [], nextSteps: [] }] }), [], "a visit since: caught up");
  // Manager Ann: only her team (Jo); admin: everyone, with each item saying whose it is (for the worker filter).
  const ann = range({ name: "Ann", role: "manager" }, seer({ name: "Ann", role: "manager" }, { staff }));
  assert.ok(ann.some((x) => x.residentId === "a") && !ann.some((x) => x.residentId === "c"));
  assert.ok(ann.filter((x) => x.residentId === "a").every((x) => x.worker === "Jo" && !x.mine));
  const admin = range({ name: "Alex", role: "admin" }, seer({ name: "Alex", role: "admin" }, { staff }));
  assert.deepEqual([...new Set(admin.filter((x) => x.residentId).map((x) => x.worker))].sort(), ["Jo", "Tom"]);
  assert.deepEqual(range({ name: "R", role: "rsl" }), []);
});
