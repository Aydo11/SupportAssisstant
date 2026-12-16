// No signal (public/offline.js, drafts.js clash, timeline.js offlineStamp/writtenDay, paper.js, server /api/start, /api/typing, /api/paper-entry).
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { clash, mergeDraft } from "./public/drafts.js";
import { offlineStamp, writtenDay, sessions } from "./public/timeline.js";
import { offlineCopy, LAST_NOTES } from "./public/offline.js";
import { paperBlocks } from "./public/paper.js";
import { makePdf } from "./public/pdfwrite.js";

const T = Date.parse("2026-12-10T10:00:00Z");
const server = (data, at, device = "phone-B") => ({ at: new Date(at).toISOString(), by: "Sam Patel", device, data });

test("sync merge: changed on two devices since the last sync, with different answers: keep both and ask", () => {
  const mine = { q0: "typed offline", _at: T + 6e5, _base: T };
  assert.equal(clash(mine, server({ q0: "typed on the laptop" }, T + 3e5), "phone-A"), true);
  assert.deepEqual(mergeDraft(mine, server({ q0: "typed on the laptop" }, T + 3e5), "phone-A").use, "both");
  // Not a clash: the server copy is this phone's own, or unchanged since the last sync, or the same answers, or nothing typed here.
  assert.equal(clash(mine, server({ q0: "x" }, T + 3e5, "phone-A"), "phone-A"), false);
  assert.equal(clash(mine, server({ q0: "x" }, T), "phone-A"), false);
  assert.equal(clash(mine, server({ q0: "typed offline", _at: 1 }, T + 3e5), "phone-A"), false);
  assert.equal(clash({ _at: T + 6e5, _base: T }, server({ q0: "x" }, T + 3e5), "phone-A"), false);
  assert.equal(clash(mine, null, "phone-A"), false);
  // Nothing typed here since the last sync: the other device's copy is simply newer.
  assert.equal(mergeDraft({ q0: "old", _at: T, _base: T }, server({ q0: "new" }, T + 3e5), "phone-A").use, "server");
  // Never synced (a session started with no signal) and the server has someone else's typing: ask.
  assert.equal(mergeDraft({ q0: "mine", _at: T + 6e5 }, server({ q0: "theirs" }, T + 3e5), "phone-A").use, "both");
});

test("recorded on the day: the phone's typing time counts, within the session and not after the server got it", () => {
  const start = "2026-12-10T09:00:00.000Z", got = Date.parse("2026-12-11T08:00:00Z");
  assert.equal(offlineStamp(Date.parse("2026-12-10T16:30:00Z"), start, got), "2026-12-10T16:30:00.000Z");
  assert.equal(offlineStamp(Date.parse("2026-12-10T08:00:00Z"), start, got), null); // before the session started
  assert.equal(offlineStamp(got + 36e5, start, got), null); // a phone clock ahead of the server
  assert.equal(offlineStamp(got + 6e4, start, got), new Date(got).toISOString()); // a little out: never later than the server
  assert.equal(offlineStamp("soon", start, got), null);
  // Recorded offline on the day, sent and signed the next day: written on the day. Without it: a day late.
  const r = { proofs: [], risks: [], notes: [{ id: "n1", date: "2026-12-10", created: "2026-12-11", recordedOn: "2026-12-10", recordedOffline: true, text: "Session." }, { id: "n2", date: "2026-12-10", created: "2026-12-11", text: "Session." }] };
  const [off, on] = sessions(r);
  assert.equal(writtenDay(r.notes[0]), "2026-12-10");
  assert.deepEqual([off.onTheDay, off.late, off.writtenAfter], [true, false, 0]);
  assert.deepEqual([on.onTheDay, on.late, on.writtenAfter], [false, true, 1]);
});

test("offline copy: only this worker's own residents, the last few sessions, no files", () => {
  const notes = Array.from({ length: 8 }, (_, i) => ({ id: `n${i}`, date: "2026-12-01", text: "x" }));
  const list = [{ id: "a", worker: "Jo Bloggs", notes, analyses: { n0: {}, n7: {} }, proofs: [{ name: "p.jpg", noteId: "n7", sha256: "abc", file: "f" }], files: [{ name: "form" }], requests: [{}] },
    { id: "b", worker: "Kim Lee", notes: [], session: { worker: "Jo Bloggs" } }, { id: "c", worker: "Kim Lee", notes: [] }];
  const copy = offlineCopy(list, { name: "Jo Bloggs" });
  assert.deepEqual(copy.map((r) => r.id), ["a", "b"]);
  assert.equal(copy[0].notes.length, LAST_NOTES);
  assert.deepEqual(Object.keys(copy[0].analyses), ["n7"]);
  assert.deepEqual(copy[0].proofs, [{ name: "p.jpg", date: undefined, noteId: "n7", folder: undefined }]);
  assert.deepEqual([copy[0].files, copy[0].requests], [[], []]);
});

test("paper sheet: one or two pages, for a resident or blank", () => {
  const r = { name: "Alex Test", room: "Room 2", worker: "Jo Bloggs", risks: [{ name: "Money", score: 6 }, { name: "Health", score: 4 }] };
  for (const blocks of [paperBlocks(r, [{ text: "Did the bank letter come?" }, { text: "How is sleep?" }], ["Bank letter"]), paperBlocks(null)]) {
    const pdf = new TextDecoder("latin1").decode(makePdf(blocks)), pages = Number(pdf.match(/\/Count (\d+)/)[1]);
    assert.ok(pages >= 1 && pages <= 2, `${pages} pages`);
  }
  const text = JSON.stringify(paperBlocks(r, [{ text: "Did the bank letter come?" }], ["Bank letter"]));
  for (const want of ["Did the bank letter come?", "Money", "Bank letter", "Their words", "Next steps", "Signatures", "Start time"]) assert.ok(text.includes(want), want);
});

// ---- The real server, with demo sign-ins, on its own data folder (as drafts.test.js).
const PORT = 35000 + Math.floor(Math.random() * 2000), dir = mkdtempSync(join(tmpdir(), "offline-")), base = `http://localhost:${PORT}`;
let srv, jar = {};
before(async () => {
  srv = spawn(process.execPath, ["server.js", "--demo"], { cwd: new URL(".", import.meta.url), env: { ...process.env, PORT, DATA_DIR: dir, ANTHROPIC_API_KEY: "" } });
  let out = "";
  await new Promise((ok, no) => {
    srv.stderr.on("data", (d) => (out += d));
    srv.stdout.on("data", (d) => { out += d; if (out.includes("Pathway on")) ok(); });
    srv.on("exit", () => no(new Error(out)));
  });
  for (const [, user, pass] of out.matchAll(/^\s+\w+\s+([\w.]+)\s+(\S+)$/gm)) {
    const res = await fetch(`${base}/api/login`, { method: "POST", body: JSON.stringify({ username: user, password: pass }) });
    jar[user] = res.headers.get("set-cookie").split(";")[0];
  }
});
after(() => { srv?.kill(); rmSync(dir, { recursive: true, force: true, maxRetries: 20 }); });
const call = async (who, path, body) => {
  const res = await fetch(base + path, { method: body ? "POST" : "GET", headers: { cookie: jar[who] }, body: body && JSON.stringify(body) });
  const text = await res.text();
  return { status: res.status, json: (() => { try { return JSON.parse(text); } catch { return null; } })() };
};
const sessionOf = async (id) => (await call("jo.bloggs", "/api/residents")).json.find((r) => r.id === id).session;

test("server: a session started with no signal keeps the phone's start time; typing offline is stamped; a clash keeps both", async () => {
  const startedAt = new Date(Date.now() - 2 * 36e5).toISOString();
  assert.equal((await call("jo.bloggs", "/api/start", { id: "alex", startedAt })).json.startedAt, startedAt);
  assert.equal((await sessionOf("alex")).offline, true);
  const off = Date.now() - 36e5;
  const first = await call("jo.bloggs", "/api/typing", { id: "alex", at: off, data: { q0: "phone", _off: off }, base: 0, device: "phone-A" });
  assert.equal(first.status, 200);
  assert.equal((await sessionOf("alex")).offlineAt, new Date(off).toISOString());
  // The laptop saves later; then the phone, with no signal meanwhile, sends its older base: refused, and the laptop's copy is sent back.
  const laptop = await call("jo.bloggs", "/api/typing", { id: "alex", at: Date.now() - 6e4, data: { q0: "laptop" }, base: Date.parse(first.json.at), device: "laptop" });
  assert.equal(laptop.status, 200);
  const phone = await call("jo.bloggs", "/api/typing", { id: "alex", at: Date.now(), data: { q0: "phone again" }, base: Date.parse(first.json.at), device: "phone-A" });
  assert.equal(phone.status, 409);
  assert.equal(phone.json.conflict.data.q0, "laptop");
  assert.equal((await call("jo.bloggs", "/api/typing/load", { id: "alex" })).json.draft.data.q0, "laptop"); // nothing overwritten
  // The worker keeps the phone's copy: sent again with the laptop's time as its base.
  assert.equal((await call("jo.bloggs", "/api/typing", { id: "alex", at: Date.now(), data: { q0: "phone again" }, base: Date.parse(laptop.json.at), device: "phone-A" })).status, 200);
  // A start time in the future or over 48 hours ago is not trusted: the server's own time is used.
  await call("jo.bloggs", "/api/cancel-session", { id: "alex", reason: "Test", by: "x" });
  const s = (await call("jo.bloggs", "/api/start", { id: "alex", startedAt: new Date(Date.now() + 864e5).toISOString() })).json;
  assert.ok(Math.abs(Date.parse(s.startedAt) - Date.now()) < 6e4);
  assert.equal(s.offline, undefined);
});

test("server: a typed-up paper sheet is a LATE ENTRY for the visit's date, written today", async () => {
  const today = new Date().toISOString().slice(0, 10), visit = new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 10);
  assert.equal((await call("jo.bloggs", "/api/paper-entry", { id: "alex", date: "2999-01-01", text: "x" })).status, 400);
  assert.equal((await call("jo.bloggs", "/api/paper-entry", { id: "alex", date: visit, text: "" })).status, 400);
  assert.equal((await call("jo.bloggs", "/api/paper-entry", { id: "alex", date: visit, text: "Went through the bank letter." })).status, 200);
  const n = (await call("jo.bloggs", "/api/residents")).json.find((r) => r.id === "alex").notes.at(-1);
  assert.deepEqual([n.date, n.created, n.lateEntry, n.lateReason, n.worker], [visit, today, true, "Paper sheet: no signal", "Jo Bloggs"]);
  assert.match(n.text, /^LATE ENTRY – written .* Relates to the session on .*Went through the bank letter\. Reason it is late: Paper sheet: no signal\.$/);
  assert.equal((await call("lee.turner", "/api/paper-entry", { id: "alex", date: visit, text: "x" })).status, 403);
});
