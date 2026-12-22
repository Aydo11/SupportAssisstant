// Phone tab bar (public/phonetabs.js): the tabs each role gets, and where the Session tab goes.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TABS, moreItems, sessionTab } from "./public/phonetabs.js";
const src = (f) => readFileSync(new URL(`./public/${f}`, import.meta.url), "utf8");

// Each role's menu, read from shell.js (it needs a browser to import), so the test checks the real role rules.
const rails = Object.fromEntries([...src("shell.js").matchAll(/^  (\w+): \{[^\n]*?rail: \[([^\]]*)\]/gm)].map(([, role, list]) => [role, list.match(/"(\w+)"/g).map((x) => x.slice(1, -1))]));

test("every role gets 5 tabs: its places, then Assistant and More", () => {
  assert.deepEqual(Object.keys(rails).sort(), Object.keys(TABS).sort());
  for (const [role, tabs] of Object.entries(TABS)) {
    assert.equal(tabs.length, 5, role);
    assert.deepEqual(tabs.slice(-2), ["ask", "more"], role);
    for (const k of tabs.filter((k) => !["session", "ask", "more"].includes(k))) assert.ok(rails[role].includes(k), `${role}: ${k} is not in their menu`);
  }
  assert.deepEqual(TABS.worker, ["home", "residents", "session", "ask", "more"]);
  assert.deepEqual(TABS.manager.slice(0, 3), ["dashboard", "residents", "audits"]);
  assert.ok(!Object.entries(TABS).some(([role, t]) => role !== "worker" && t.includes("session")), "only support workers run sessions from the bar");
});

test("More lists the rest of the menu, nothing twice and nothing lost", () => {
  for (const [role, rail] of Object.entries(rails)) {
    const more = moreItems(role, rail);
    assert.ok(more.every((k) => !TABS[role].includes(k)), role);
    assert.deepEqual([...more, ...TABS[role].filter((k) => rail.includes(k))].sort(), [...rail].sort(), role);
  }
  assert.deepEqual(moreItems("worker", rails.worker), ["files", "weekly", "digest", "chats"]);
});

test("Session: carry on first, then the next visit due, else pick who", () => {
  const today = "2026-12-17", base = { notes: [], risks: [], actions: [], roadmap: { weeks: [] } };
  const due = { ...base, id: "r1", name: "Sam Lee", worker: "Jo" }; // never seen, so due now
  assert.deepEqual(sessionTab([due], "Jo", today), { href: "#/prep/r1", label: "Get ready for Sam Lee" });
  const going = { ...base, id: "r2", name: "Ali Khan", worker: "Jo", session: { date: today, startedAt: `${today}T09:00`, worker: "Jo" } };
  assert.deepEqual(sessionTab([due, going], "Jo", today), { href: "#/session/r2", label: "Carry on with Ali Khan's visit" });
  assert.equal(sessionTab([{ ...going, draft: {} }], "Jo", today).href, "#/session/r2/sign");
  assert.equal(sessionTab([{ ...going, typingSaved: { where: "#/live/r2/focus" } }], "Jo", today).href, "#/live/r2/focus", "mid-visit: back to the visit, not the write-up");
  assert.equal(sessionTab([{ ...going, typingSaved: { where: "#/live/r9/focus" } }], "Jo", today).href, "#/session/r2", "never another resident's page");
  assert.equal(sessionTab([due], "Someone else", today), null, "another worker's residents are not yours to start");
  assert.equal(sessionTab([], "Jo", today), null);
});
