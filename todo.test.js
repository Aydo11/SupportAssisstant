import test from "node:test";
import assert from "node:assert/strict";
import { actionOp, actionState, missingAreas, todoList, withPlans } from "./public/todo.js";

const base = () => ({
  id: "t", name: "Test Person", moveIn: "2026-11-02",
  risks: [{ name: "Money and rent", score: 7, plan: null }, { name: "Isolation", score: 3, plan: "2026-11-02" }],
  goals: [{ text: "Join a group", risk: "Isolation" }, { text: "Find a GP", risk: "Physical health" }],
  proofs: [],
  notes: [{ id: "t-0", date: "2026-11-30", worker: "Jo", text: "Money: budget done.", goal: "Money and rent", proof: "receipt" }],
});

test("missingAreas: no action planned, no session in 2+ weeks, goals not tied to a risk", () => {
  const r = base();
  const m = missingAreas(r, "2026-12-10");
  assert.deepEqual(m.map((x) => x.text), [
    "Money and rent (7): no risk management plan, no action planned",
    "Isolation (3): no action planned, no session yet",
    "Find a GP: no action planned, no session yet",
  ]);
  r.risks[0].plan = "2026-11-01"; // a 5+ risk with no plan stays on the list until it has one (contradictions.test.js)
  // An open action for the area, and a recent session, clear it; three weeks later the gap shows again.
  actionOp(r, { op: "add", ref: "area:Money and rent", text: "Set up rent payments", by: "Jo" }, "2026-12-10T10:00:00Z");
  assert.ok(!missingAreas(r, "2026-12-10").some((x) => x.name === "Money and rent"));
  assert.equal(missingAreas(r, "2026-12-21").find((x) => x.name === "Money and rent").text, "Money and rent (7): no session in 3 weeks");
});

test("missingAreas: a session counts for every risk ticked in it, not only the first", () => {
  const r = base();
  r.notes.push({ id: "t-1", date: "2026-12-09", worker: "Jo", text: "Budget and checked in on mood.", risks: ["Money and rent", "Isolation"], proof: "receipt" });
  assert.ok(!missingAreas(r, "2026-12-10").find((x) => x.name === "Isolation").why.some((w) => /session/.test(w)));
});

test("actionOp: drop needs a reason; nothing is deleted, status comes from events", () => {
  const r = base();
  const a = actionOp(r, { op: "add", text: "Call the council", by: "Jo", due: "2026-12-12" }, "2026-12-10T10:00:00Z");
  assert.throws(() => actionOp(r, { op: "drop", actionId: a.id, by: "Jo" }), /why/);
  assert.throws(() => actionOp(r, { op: "drop", actionId: a.id, reason: "   ", by: "Jo" }), /why/);
  actionOp(r, { op: "drop", actionId: a.id, reason: "Resident sorted it", by: "Sam" }, "2026-12-11T09:00:00Z");
  const s = actionState(r)[0];
  assert.equal(s.status, "dropped");
  assert.equal(s.closedBy, "Sam");
  assert.equal(r.actions.length, 1); // the record stays
  assert.throws(() => actionOp(r, { op: "done", actionId: a.id, by: "Jo" }), /already closed/);
  assert.throws(() => actionOp(r, { op: "add", text: "x" }), /name/);
});

test("todoList: carried steps, audit items and talk-only notes; done hides them", () => {
  const r = { ...base(), notes: [{ id: "t-0", date: "2026-12-01", worker: "Jo", text: "Rent. Next step: bank visit", goal: "Money and rent" }],
    audit: { version: 2, today: "2026-12-05", findings: [{ severity: "High", title: "Gap in contact", detail: "3 weeks" }], ai: { fixes: [], actions: [{ who: "worker", due: "2026-12-01", text: "Add proof" }] } } };
  const t = todoList(r, "2026-12-10");
  assert.equal(t.groups.actions[0].text, "bank visit");
  assert.equal(t.groups.audit.length, 2);
  assert.equal(t.groups.talk.length, 1);
  actionOp(r, { op: "done", ref: t.groups.actions[0].ref, text: "bank visit", by: "Jo" });
  actionOp(r, { op: "drop", ref: t.groups.audit[0].ref, text: "Gap in contact", reason: "Recorded as a gap", by: "Jo" });
  const after = todoList(r, "2026-12-10");
  assert.equal(after.groups.actions.length, 0);
  assert.equal(after.groups.audit.length, 1);
  assert.ok(after.groups.areas.some((x) => x.name === "Money and rent")); // the carried step is done, so the area needs an action again
});

test("withPlans: latest plan added in the app is used", () => {
  const out = withPlans([{ name: "Money and rent", score: 7, plan: null }], [{ risk: "Money and rent", text: "Weekly budget check", by: "Jo", at: "2026-12-10T10:00:00Z" }]);
  assert.equal(out[0].plan, "2026-12-10");
  assert.equal(out[0].planText, "Weekly budget check");
});

test("audit task: set for a worker, done with what they did, sent back, then signed off", () => {
  const s = {};
  assert.throws(() => actionOp(s, { op: "add", source: "audit", text: "Add the GP letter", by: "Mo Manager" }), /Pick the worker/);
  const a = actionOp(s, { op: "add", source: "audit", severity: "High", text: "Add the GP letter", owner: "Jo Bloggs", due: "2026-12-13", message: "Proof missing", by: "Mo Manager" });
  assert.equal(a.owner, "Jo Bloggs");
  assert.throws(() => actionOp(s, { op: "signoff", actionId: a.id, by: "Mo Manager" }), /Only a task marked done/);
  assert.throws(() => actionOp(s, { op: "done", actionId: a.id, by: "Jo Bloggs" }), /what you did/);
  actionOp(s, { op: "done", actionId: a.id, reason: "Uploaded it", by: "Jo Bloggs" });
  assert.throws(() => actionOp(s, { op: "sendback", actionId: a.id, by: "Mo Manager" }), /still needs doing/);
  actionOp(s, { op: "sendback", actionId: a.id, reason: "Wrong letter", by: "Mo Manager" });
  assert.equal(actionState(s)[0].status, "open");
  actionOp(s, { op: "done", actionId: a.id, reason: "Right letter now", by: "Jo Bloggs" });
  actionOp(s, { op: "signoff", actionId: a.id, by: "Mo Manager" });
  assert.equal(actionState(s)[0].status, "signed off");
  assert.equal(actionState(s)[0].history.length, 4); // nothing overwritten
});

test("todoList: the same rule finding on many notes is one audit item that keeps its note; tasks keep the note", () => {
  const f = (d, id) => ({ code: "copied", severity: "Critical", title: "Note copied from an earlier note", detail: `Note for ${d} copied.`, source: `Note for ${d}`, noteId: id });
  const r = { ...base(), notes: [], audit: { version: 2, today: "2026-12-05", findings: [f("1 Dec", "x-s1"), f("8 Dec", "x-s2"), { code: "noPlan", severity: "High", title: "Money scored 7 with no plan", detail: "No plan.", source: "SD-9 Risk assessment" }] } };
  const items = todoList(r, "2026-12-10").groups.audit;
  assert.equal(items.length, 2);
  assert.equal(items[0].text, "Note copied from an earlier note (2 times)");
  assert.equal(items[0].noteId, "x-s1");
  assert.match(items[1].detail, /Source: SD-9 Risk assessment/);
  const s = {};
  assert.equal(actionOp(s, { op: "add", source: "audit", text: "Fix it", owner: "Jo", noteId: "x-s1", by: "Mo" }).noteId, "x-s1");
});
