import test from "node:test";
import assert from "node:assert/strict";
import { tourSteps, firstName, greeting, welcomeSummary } from "./public/firstrun.js";

test("the first sign-in tour has three cards worded for the role", () => {
  for (const role of ["worker", "manager", "auditor", "agent", "rsl", "admin", "unknown"]) assert.equal(tourSteps(role).length, 3);
  assert.match(tourSteps("worker")[0].title, /^Today/); // support workers: the approved design's three steps (Today, People, Start)
  assert.deepEqual(tourSteps("worker").map((s) => s.tab), [0, 1, 2]);
  assert.match(tourSteps("rsl")[0].text, /^Governance/);
  assert.equal(tourSteps("manager")[1].title, "Writing a note"); // only people who write notes hear about writing them
  assert.equal(tourSteps("rsl")[1].title, "Finding things");
});

test("the welcome uses the first name", () => {
  assert.equal(firstName("  Jo  Bloggs "), "Jo");
  assert.equal(firstName(""), "");
});

test("the welcome greeting follows the clock", () => {
  assert.equal(greeting(new Date(2026, 0, 1, 9)), "Good morning");
  assert.equal(greeting(new Date(2026, 0, 1, 14)), "Good afternoon");
  assert.equal(greeting(new Date(2026, 0, 1, 20)), "Good evening");
});

test("the welcome card counts what matters to each role", () => {
  const today = "2026-12-13", base = { worker: "Jo Bloggs", property: "1 Test Road", moveIn: "2026-11-01", risks: [], proofs: [], notes: [{ date: "2026-12-12", text: "Met", proof: "x" }] };
  const residents = [
    { ...base, id: "a", name: "Amy Red", audit: { rag: "RED", total: 7 }, draft: {} },
    { ...base, id: "b", name: "Ben Fine" },
    { ...base, id: "c", name: "Cal Other", worker: "Sam Lee", requests: [{ open: true, status: "open", from: "Concept", due: "2026-12-20", ready: 0, wants: ["notes"] }] },
  ];
  const n = (s) => Object.fromEntries(s.tiles.map((t) => [t.label, t.n]));
  const w = welcomeSummary("worker", { residents, me: "Jo Bloggs", today });
  assert.equal(w.tiles.length, 4);
  assert.equal(n(w)["Notes to write or sign"], 1); // only Jo's own residents
  assert.equal(n(w)["Welfare checks due"], 2);
  assert.deepEqual(w.top, { text: "RED audit: no tasks set for Amy Red.", href: "#/residents/a/actions" }); // the most urgent item comes first
  const m = welcomeSummary("manager", { residents, today, plans: { "Jo Bloggs": { overdue: 2, total: 3, overdueActions: [] }, "Sam Lee": { overdue: 0 } } });
  assert.deepEqual(n(m), { "Files audited RED": 1, "Overdue actions": 0, "Waiting for sign-off": 1, "Staff with overdue plans": 1 });
  assert.equal(welcomeSummary("admin", { residents, today }).tiles.at(-1).n, 1); // open record requests
  assert.equal(welcomeSummary("agent", { residents, today }).tiles[0].n, 3);
  assert.deepEqual(n(welcomeSummary("rsl", { rsl: { overall: { tenants: 40, rag: { RED: 3 } }, flagCount: 5, requests: [{ status: "done" }, { status: "open" }] } })), { Tenants: 40, "Tenants audited RED": 3, "Flags to look at": 5, "Requests still open": 1 });
  assert.deepEqual(welcomeSummary("rsl", {}), { tiles: [], top: null }); // no figures, no tiles
});
