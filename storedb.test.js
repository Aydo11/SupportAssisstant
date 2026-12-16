// The database (storedb.js): the one-time import from the old JSON files, saving only what changed, records that can't be
// edited, and the list query agreeing with the access rule. Fictional data only, in a temporary folder.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDb } from "./storedb.js";
import { seer, scopeOf } from "./access.js";

const copy = (x) => JSON.parse(JSON.stringify(x));
const run = (day, kind) => ({ day, kind, at: `${day}T18:00:00.000Z`, files: [{ id: "a1" }], findings: [] });
const base = [{ id: "b1", name: "Base Example", notes: [], proofs: [] }];
const added = [{ id: "a1", name: "Sam Example", property: "1 Example Street", room: "Room 1, 1 Example Street", worker: "Jo Bloggs", notes: [], proofs: [] },
  { id: "a2", name: "Alex Sample", property: "2 Sample Road", room: "Room 2, 2 Sample Road", worker: "Tom Hart", notes: [], proofs: [] }];
const props = { properties: [{ id: "p1", name: "1 Example Street", rooms: ["Room 1"], managingAgent: "Northgate Support Partners" }, { id: "p2", name: "2 Sample Road", rooms: ["Room 2"] }],
  links: { b1: "p1", a1: "p1", a2: "p2", moved: "p2" } };
const store = {
  _staff: [{ name: "Sam Patel", role: "manager", manager: "" }, { name: "Jo Bloggs", role: "worker", manager: "Sam Patel" }],
  _accounts: [{ username: "jo.bloggs", name: "Jo Bloggs", hash: "x", demo: true }], _settings: { contactDays: 7 }, workerSignoffs: [{ by: "Sam Patel", at: "2026-12-01" }],
  _accessLog: [{ at: "2026-12-01T10:00:00Z", who: "Sam Patel", residentId: "a1", what: "Opened the file" }, { at: "2026-12-02T10:00:00Z", who: "Sam Patel", residentId: "a2", what: "Opened the file" }],
  _chatLog: [], _chats: [{ id: "c1", members: ["Jo Bloggs", "Sam Patel"] }],
  _chatMsgs: [{ id: "m1", chat: "c1", by: "Jo Bloggs", text: "Fictional message", edits: [] }, { id: "m2", chat: "c1", by: "Sam Patel", text: "", removedAt: "2026-12-02", edits: [] }],
  a1: { roadmap: null, draft: null, session: { worker: "Jo Bloggs", date: "2026-12-15" }, typing: [{ at: "x", data: { did: "Talked" } }],
    notes: [{ date: "2026-12-01", text: "Need: money. Fictional note." }, { date: "2026-12-08", text: "Need: food. Fictional note." }],
    auditHistory: [{ date: "2026-11-01", score: 13, rag: "AMBER" }], lateEntries: [{ noteId: "a1-a0", date: "2026-12-02", author: "Jo Bloggs", reason: "Missed a detail", text: "Also rang the council." }] },
  a2: { roadmap: { weeks: [] }, notes: [] },
  stray: { notes: [{ text: "not a resident: kept as it was" }] },
  dayAudits: [run("2026-12-01", "close")],
};

const fixture = () => {
  const dir = mkdtempSync(join(tmpdir(), "storedb-"));
  writeFileSync(join(dir, "store.json"), JSON.stringify(store, null, 2));
  writeFileSync(join(dir, "properties.json"), JSON.stringify(props));
  writeFileSync(join(dir, "added-residents.json"), JSON.stringify(added));
  writeFileSync(join(dir, "day-audits.jsonl"), `${JSON.stringify(run("2026-12-02", "start"))}\n${JSON.stringify(run("2026-12-02", "close"))}\n`);
  return dir;
};
const same = (d) => {
  const { dayAudits, ...rest } = store;
  assert.deepEqual(d.store, rest);
  assert.deepEqual(d.runs, [...dayAudits, run("2026-12-02", "start"), run("2026-12-02", "close")]);
  assert.deepEqual(d.added, added);
  assert.deepEqual(d.props, props);
};

test("migration: the old files come back exactly the same, and are kept as *.migrated", () => {
  const dir = fixture();
  const d = openDb(dir, base);
  same(d);
  for (const f of ["store.json", "properties.json", "added-residents.json", "day-audits.jsonl"]) {
    assert.ok(!existsSync(join(dir, f)), `${f} is not read again`);
    assert.ok(existsSync(join(dir, `${f}.migrated`)), `${f} is kept`);
  }
  assert.deepEqual(JSON.parse(readFileSync(join(dir, "store.json.migrated"), "utf8")), store);
  d.close();
  const again = openDb(dir, base); // from the database this time
  same(again);
  again.close();
});

test("a fresh database with no old files starts empty", () => {
  const d = openDb(mkdtempSync(join(tmpdir(), "storedb-")), base);
  assert.deepEqual([d.store, d.runs, d.added, d.props], [{}, [], [], { properties: [], links: {} }]);
  d.close();
});

test("a save writes only the rows that changed, and all or nothing", () => {
  const dir = fixture(), d = openDb(dir, base), s = d.store, people = [...base, ...d.added], all = () => Object.keys(s);
  d.write(s, all(), people, d.props); // settles the list columns
  assert.equal(d.write(s, all(), people, d.props), 0, "nothing changed, nothing written");
  s.a1.notes.push({ date: "2026-12-15", text: "Need: work. Fictional note." });
  assert.equal(d.write(s, all(), people), 1, "one new note row; the resident's other data is untouched");
  s._accessLog.push({ at: "2026-12-15T10:00:00Z", who: "Sam Patel", residentId: "a1", what: "Opened the file" });
  s._chatMsgs[0].text = "Fictional message, edited";
  assert.equal(d.write(s, ["_accessLog", "_chatMsgs"], people), 2);
  // A list that lost an entry is refused, and nothing else in that save is kept.
  s.a2.roadmap = { weeks: [{ week: 1 }] };
  s.a1.auditHistory.pop();
  assert.throws(() => d.write(s, ["a2", "a1"], people), /append-only/);
  d.close();
  const back = openDb(dir, base);
  assert.deepEqual(back.store.a2.roadmap, { weeks: [] });
  assert.equal(back.store.a1.notes.length, 3);
  assert.equal(back.store._chatMsgs[0].text, "Fictional message, edited");
  assert.equal(back.store._accessLog.length, 3);
  back.close();
});

test("notes, audit history, logs and day audits can't be edited or deleted in the database either", () => {
  const d = openDb(fixture(), base);
  for (const sql of ["UPDATE history SET json = '{}'", "DELETE FROM history", "UPDATE logs SET json = '{}'", "DELETE FROM logs", "UPDATE day_audits SET json = '{}'", "DELETE FROM day_audits"])
    assert.throws(() => d.db.exec(sql), /LATE ENTRY/, sql);
  d.close();
});

test("the residents list query lets through exactly who access.js lets see a file", () => {
  const staff = [{ name: "Sam Patel", role: "manager", manager: "" }, { name: "Dana Example", role: "manager", manager: "" },
    { name: "Jo Bloggs", role: "worker", manager: "Sam Patel" }, { name: "Tom Hart", role: "worker", manager: "Sam Patel" }, { name: "Mo Test", role: "worker", manager: "Dana Example" },
    { name: "Lee Turner", role: "agent", org: "Northgate Support Partners" }, { name: "Rhona Price", role: "rsl", org: "Dawson" }];
  const properties = [{ id: "p1", managingAgent: "Northgate Support Partners" }, { id: "p2", managingAgent: "Riverside Housing Services" }, { id: "p3" }];
  const workers = ["Jo Bloggs", "Tom Hart", "Mo Test", "", "Sam Patel"];
  const people = Array.from({ length: 40 }, (_, i) => ({ id: `r${i}`, name: `Resident Example ${i}`, worker: workers[i % 5], propertyId: properties[i % 3].id, room: `Room ${i}`, property: `${i} Example Street` }));
  const state = Object.fromEntries(people.filter((_, i) => i % 7 === 0).map((r, k) => [r.id, { session: { worker: workers[(k + 2) % 5] } }]));
  const d = openDb(mkdtempSync(join(tmpdir(), "storedb-")), []);
  d.syncIndex(people, state);
  for (const me of [...staff, { name: "Alex Reid", role: "admin" }, { name: "Priya Shah", role: "auditor" }]) {
    const see = seer(me, { staff, properties }), want = people.filter((r) => see(r, state[r.id]?.session)).map((r) => r.id);
    const got = d.page(scopeOf(me, { staff, properties }), {}, 1000);
    assert.deepEqual(got.ids, want, `${me.role} ${me.name}`);
    assert.equal(got.total, want.length);
  }
  // The filters and paging, for an admin.
  const admin = scopeOf({ role: "admin" });
  assert.deepEqual(d.page(admin, { worker: "Tom Hart" }, 1000).ids, people.filter((r) => r.worker === "Tom Hart").map((r) => r.id));
  assert.deepEqual(d.page(admin, { property: "p2" }, 1000).ids, people.filter((r) => r.propertyId === "p2").map((r) => r.id));
  assert.deepEqual(d.page(admin, { q: "  EXAMPLE 1" }, 1000).ids, people.filter((r) => r.name.toLowerCase().includes("example 1")).map((r) => r.id));
  assert.deepEqual(d.page(admin, {}, 10, 30), { ids: people.slice(30, 40).map((r) => r.id), total: 40 });
  d.close();
});
