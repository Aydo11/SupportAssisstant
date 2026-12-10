import test from "node:test";
import assert from "node:assert/strict";
import { dayItems, dayAudit, tick, trend, isClosed } from "./daily.js";

// Made-up resident. Notes follow the stored shape: session date, written date/time, worker, RAG from the note audit.
const note = (o) => ({ worker: "Jo Bloggs", contact: "In person", text: "Money and rent. We wrote a budget together. Next step: pay rent Monday.", proof: "budget.pdf", rag: "GREEN", ...o });
const resident = (notes) => ({ id: "alex", name: "Alex Sample", worker: "Jo Bloggs", moveIn: "2026-01-05", risks: [{ name: "Money and rent", score: 6 }], proofs: [], notes });
const one = (notes, session = null, draftRag = null) => [{ r: resident(notes), session, draftRag }];

test("a session signed the same day counts as on the day", () => {
  const [x] = dayItems(one([note({ id: "a1", date: "2026-12-10", created: "2026-12-10", createdAt: "2026-12-10T15:00:00Z" })]), "2026-12-10");
  assert.equal(x.status, "audited");
  assert.equal(x.onDay, true);
  assert.equal(x.rag, "GREEN");
});

test("a session signed the next day is written late", () => {
  const [x] = dayItems(one([note({ id: "a1", date: "2026-12-10", created: "2026-12-11", createdAt: "2026-12-11T09:00:00Z" })]), "2026-12-10");
  assert.equal(x.status, "late");
  assert.equal(x.onDay, false);
  // UK time, not UTC: 23:30 UTC in June is 00:30 the next day in London.
  const [y] = dayItems(one([note({ id: "a1", date: "2026-06-10", createdAt: "2026-06-10T23:30:00Z" })]), "2026-06-10");
  assert.equal(y.status, "late");
});

test("an unsigned session after the close time is flagged, and the next morning it is not done on the day", () => {
  const people = one([], { date: "2026-12-10", startedAt: "2026-12-10T10:00:00Z", worker: "Jo Bloggs" }, "AMBER");
  const before = dayAudit(people, "2026-12-10", { now: new Date("2026-12-10T17:00:00Z") });
  assert.equal(before.items[0].status, "waiting");
  assert.equal(before.unsignedAfterClose.length, 0);
  assert.equal(before.dayClosed, false);
  const after = dayAudit(people, "2026-12-10", { now: new Date("2026-12-10T17:31:00Z") });
  assert.equal(after.closed, true);
  assert.equal(after.unsignedAfterClose.length, 1);
  const next = dayAudit(people, "2026-12-11", { now: new Date("2026-12-11T08:00:00Z") });
  assert.deepEqual(next.carried.map((x) => x.date), ["2026-12-10"]);
  assert.equal(next.workers[0].dayClosed, false);
  // A RED draft shows as RED to fix.
  assert.equal(dayItems(one([], { date: "2026-12-10", worker: "Jo Bloggs" }, "RED"), "2026-12-10")[0].status, "red");
});

test("close time is configurable", () => {
  assert.equal(isClosed("2026-12-10", new Date("2026-12-10T16:05:00Z"), "16:00"), true);
  assert.equal(isClosed("2026-12-10", new Date("2026-12-10T16:05:00Z"), "17:30"), false);
});

test("daily results are never overwritten", () => {
  const runs = [], people = one([note({ id: "a1", date: "2026-12-10", created: "2026-12-10", createdAt: "2026-12-10T15:00:00Z" })]);
  tick(runs, people, new Date("2026-12-10T09:00:00Z"));
  const first = structuredClone(runs);
  assert.deepEqual(runs.map((x) => `${x.day} ${x.kind}`), ["2026-12-09 close", "2026-12-10 start"]);
  assert.equal(tick(runs, people, new Date("2026-12-10T12:00:00Z")).length, 0, "nothing new to do");
  // The file changes (a late note), the day closes, the next morning comes: runs are added, earlier ones stay as they were.
  people[0].r.notes.push(note({ id: "a2", date: "2026-12-08", created: "2026-12-10", createdAt: "2026-12-10T16:00:00Z" }));
  tick(runs, people, new Date("2026-12-10T18:00:00Z"));
  tick(runs, people, new Date("2026-12-11T08:00:00Z"));
  assert.deepEqual(runs.slice(0, first.length), first);
  assert.deepEqual(runs.map((x) => `${x.day} ${x.kind}`), ["2026-12-09 close", "2026-12-10 start", "2026-12-10 close", "2026-12-11 start"]);
});

test("missing visits, findings new that day and the 4-week trend", () => {
  const notes = [note({ id: "a1", date: "2026-12-01", created: "2026-12-01" }),
    note({ id: "a2", date: "2026-12-03", created: "2026-12-04", proof: "", rag: "AMBER", text: "Talked about the budget." })];
  const a = dayAudit(one(notes), "2026-12-03", { now: new Date("2026-12-05T10:00:00Z") });
  assert.deepEqual(a.findings.map((f) => f.code).sort(), ["noNextStep", "noProof"]);
  assert.equal(a.files[0].name, "Alex Sample");
  assert.equal(dayItems(one(notes), "2026-12-10")[0].status, "missing", "7 days since the last contact");
  assert.equal(dayItems(one(notes), "2026-12-09").length, 0);
  const t = trend(one(notes), "2026-12-07"); // last week: 1 to 7 Dec
  assert.equal(t.length, 4);
  assert.deepEqual(t.at(-1).overall, { done: 1, total: 2 });
  assert.deepEqual(t.at(-1).workers["Jo Bloggs"], { done: 1, total: 2 });
});
