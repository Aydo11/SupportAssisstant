import test from "node:test";
import assert from "node:assert/strict";
import { groupsFor, placeFor, groupHref, SECTION_LABEL, nextLine, mainAction } from "./public/profiletabs.js";

const OLD_TABS = ["sessions", "assistant", "actions", "notes", "wording", "files", "audit", "requests"];
const ROLES = ["worker", "manager", "auditor", "admin", "agent", "rsl"];

test("every old tab link still opens its own section, for every role", () => {
  for (const role of ROLES) for (const tab of OLD_TABS) assert.equal(placeFor(tab, role).section, tab, `${role} ${tab}`);
});

test("old links land in the right group", () => {
  assert.deepEqual(placeFor("notes", "worker"), { group: "sessions", section: "notes" });
  assert.deepEqual(placeFor("actions", "worker"), { group: "overview", section: "actions" });
  assert.deepEqual(placeFor("wording", "worker"), { group: "more", section: "wording" });
  assert.deepEqual(placeFor("audit", "worker"), { group: "more", section: "audit" });
  assert.deepEqual(placeFor("audit", "manager"), { group: "audit", section: "audit" });
});

test("no tab, an unknown tab or a group name opens a real section", () => {
  assert.deepEqual(placeFor(undefined, "worker"), { group: "overview", section: "overview" });
  assert.deepEqual(placeFor("", "worker"), { group: "overview", section: "overview" });
  assert.deepEqual(placeFor("nonsense", "manager"), { group: "overview", section: "overview" });
  assert.deepEqual(placeFor("more", "worker"), { group: "more", section: "wording" });
});

test("workers see 7 tabs with audit under More; managers, auditors and admins see Audit as its own tab", () => {
  assert.deepEqual(groupsFor("worker").map((g) => g.key), ["overview", "sessions", "plan", "files", "materials", "assistant", "more"]);
  for (const role of ["manager", "auditor", "admin"]) {
    const g = groupsFor(role);
    assert.equal(g.length, 8);
    assert.ok(g.some((x) => x.key === "audit"));
    assert.ok(!g.find((x) => x.key === "more").sections.includes("audit"));
  }
});

test("every section appears exactly once and has a label", () => {
  for (const role of ROLES) {
    const all = groupsFor(role).flatMap((g) => g.sections);
    assert.equal(new Set(all).size, all.length, role);
    for (const s of [...OLD_TABS, "overview", "plan"]) assert.ok(all.includes(s), `${role} missing ${s}`);
    for (const s of all) assert.ok(SECTION_LABEL[s], s);
  }
});

test("a group's tab links to its first section", () => {
  const more = groupsFor("worker").find((g) => g.key === "more");
  assert.equal(groupHref("alex", more), "#/residents/alex/wording");
});

const base = { id: "alex", name: "Alex Sample", roadmap: { stops: [] } };
test("one main button: carry on, build plan or get ready", () => {
  const opts = { canAdd: true, draftHref: "#/check/alex" };
  assert.equal(mainAction({ ...base, session: {} }, opts).label, "Carry on with session");
  assert.equal(mainAction({ ...base, roadmap: null }, opts).label, "Make a plan first");
  assert.equal(mainAction({ ...base, prep: {} }, opts).label, "Get ready"); // Get ready always comes first, even when it was made earlier
  assert.equal(mainAction(base, opts).href, "#/prep/alex");
  assert.equal(mainAction(base, { canAdd: false }), null);
  assert.equal(mainAction({ ...base, archived: { date: "2026-01-01" } }, opts), null);
});

test("what to do next is one plain line", () => {
  const o = { canAdd: true, today: "2026-12-12" };
  assert.match(nextLine(base, o), /^Get ready for the next session with Alex\.$/);
  assert.match(nextLine({ ...base, prep: {} }, o), /Start the session with Alex/);
  assert.match(nextLine({ ...base, roadmap: null }, o), /Build Alex's weekly plan/);
  assert.match(nextLine({ ...base, deadline: "2026-12-01" }, o), /council deadline \(BCC\) has passed/);
  assert.match(nextLine({ ...base, archived: {} }, o), /moved out/);
  assert.equal(nextLine(base, { canAdd: false, today: "2026-12-12" }), "");
});
