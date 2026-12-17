// Lone working (lonework.js, /api/lone/*): start and end, the overdue prompt, the 15-minute red alert, Help, team scope,
// and the log that is only ever added to. Fictional staff and residents only.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { tick, visitsOf, board, statusOf, logRows, addressOf, DEFAULT_MINS, GRACE_MINS } from "./lonework.js";
import { openDb } from "./storedb.js";

const T0 = Date.parse("2026-12-17T10:00:00.000Z"), iso = (mins) => new Date(T0 + mins * 6e4).toISOString();
const started = () => [{ at: iso(0), kind: "start", visit: "v1", worker: "Jo Bloggs", residentId: "alex", resident: "Alex Sample", address: "Room 1, 2 Test Street", dueAt: iso(DEFAULT_MINS) }];
const run = (log, mins) => { const add = tick(log, new Date(T0 + mins * 6e4)); log.push(...add); return add; };

test("start and end: the visit is open until it ends; ended visits leave Out on visits now", () => {
  const log = started();
  assert.equal(board(log, () => true, new Date(T0)).out.length, 1);
  assert.equal(board(log, () => true, new Date(T0)).out[0].resident, "Alex"); // first name only on the card
  log.push({ at: iso(40), kind: "end", visit: "v1", worker: "Jo Bloggs", how: "left" });
  assert.equal(visitsOf(log).get("v1").endHow, "left");
  assert.equal(board(log, () => true, new Date(T0)).out.length, 0);
  assert.deepEqual(run(log, 500), []); // an ended visit is never overdue
});

test("overdue: the prompt comes once the expected end passes, once per end time", () => {
  const log = started();
  assert.deepEqual(run(log, DEFAULT_MINS - 1), []);
  assert.deepEqual(run(log, DEFAULT_MINS).map((e) => e.kind), ["overdue"]);
  assert.deepEqual(run(log, DEFAULT_MINS + 5), []); // not again
  assert.equal(board(log, () => true, new Date(T0 + (DEFAULT_MINS + 5) * 6e4)).out[0].late, true);
  // "I'm safe, add 30 min": a new end time, so a new prompt only when that one passes.
  log.push({ at: iso(DEFAULT_MINS + 5), kind: "extend", visit: "v1", worker: "Jo Bloggs", mins: 30, dueAt: iso(DEFAULT_MINS + 35) });
  assert.deepEqual(run(log, DEFAULT_MINS + GRACE_MINS + 1), []); // answered: no red alert
  assert.deepEqual(run(log, DEFAULT_MINS + 35).map((e) => e.kind), ["overdue"]);
});

test("escalation: no answer 15 minutes after the end time raises one red alert; a manager closes it", () => {
  const log = started();
  run(log, DEFAULT_MINS);
  assert.deepEqual(run(log, DEFAULT_MINS + GRACE_MINS - 1), []);
  const [a] = run(log, DEFAULT_MINS + GRACE_MINS);
  assert.equal(a.kind, "alert"); assert.equal(a.reason, "overdue");
  assert.deepEqual(run(log, DEFAULT_MINS + 60), []); // one alert, not one a minute
  const open = board(log, () => true).alerts;
  assert.equal(open.length, 1); assert.equal(open[0].visit.address, "Room 1, 2 Test Street"); assert.equal(open[0].visit.lastCheckIn, iso(0));
  log.push({ at: iso(120), kind: "response", visit: "v1", worker: "Jo Bloggs", alert: a.alert, outcome: "escalated", by: "Sam Patel" });
  assert.equal(board(log, () => true).alerts[0].status, "escalated"); // still on screen, with the out-of-hours steps
  log.push({ at: iso(130), kind: "response", visit: "v1", worker: "Jo Bloggs", alert: a.alert, outcome: "safe", by: "Sam Patel" });
  assert.equal(statusOf(visitsOf(log).get("v1").alerts[0]), "safe");
  assert.equal(board(log, () => true).alerts.length, 0);
  // A server that was off: both steps come at once when it starts again.
  assert.deepEqual(run(started(), 300).map((e) => e.kind), ["overdue", "alert"]);
});

test("the address comes from the property record, else the resident's room line; the log filters by worker and day", () => {
  assert.equal(addressOf({ roomName: "Room 2", room: "Room 2, Elm House" }, { address: { lines: ["Elm House", "4 Elm Road", "Birmingham"], postcode: "B1 1AA" } }), "Room 2, Elm House, 4 Elm Road, Birmingham, B1 1AA");
  assert.equal(addressOf({ room: "Room 2, Elm House" }, null), "Room 2, Elm House");
  const log = [...started(), { at: "2026-12-18T09:00:00.000Z", kind: "start", visit: "v2", worker: "Tom Hart", residentId: "sam", resident: "Sam Example", address: "x", dueAt: "2026-12-18T10:30:00.000Z" }];
  assert.deepEqual(logRows(log, () => true, { worker: "Tom Hart" }).map((e) => e.visit), ["v2"]);
  assert.deepEqual(logRows(log, () => true, { from: "2026-12-18" }).map((e) => e.visit), ["v2"]);
  assert.deepEqual(logRows(log, () => true, { to: "2026-12-17" }).map((e) => e.visit), ["v1"]);
  assert.deepEqual(logRows(log, (w) => w === "Jo Bloggs").map((e) => e.visit), ["v1"]); // only the team
});

test("the log is append-only: rows can't be changed or deleted, and a shorter list is refused", () => {
  const dir = mkdtempSync(join(tmpdir(), "lone-db-")), db = openDb(dir);
  try {
    db.store._loneLog = started();
    db.write(db.store, ["_loneLog"]);
    assert.throws(() => db.db.exec("UPDATE logs SET json = '{}' WHERE key = '_loneLog'"), /never edited or deleted/);
    assert.throws(() => db.db.exec("DELETE FROM logs WHERE key = '_loneLog'"), /never edited or deleted/);
    db.store._loneLog = [];
    assert.throws(() => db.write(db.store, ["_loneLog"]), /append-only/);
  } finally { db.close(); rmSync(dir, { recursive: true, force: true, maxRetries: 20 }); }
});

// ---- The real server, in demo mode.
const PORT = 37000 + Math.floor(Math.random() * 2000), dir = mkdtempSync(join(tmpdir(), "lone-")), base = `http://localhost:${PORT}`;
let server, jar = {};
const call = async (who, path, body) => {
  const res = await fetch(base + path, { method: body ? "POST" : "GET", headers: { cookie: jar[who] }, body: body && JSON.stringify(body) });
  const text = await res.text();
  return { status: res.status, json: (() => { try { return JSON.parse(text); } catch { return null; } })() };
};
const login = async (username, password) => (await fetch(`${base}/api/login`, { method: "POST", body: JSON.stringify({ username, password }) })).headers.get("set-cookie").split(";")[0];
before(async () => {
  server = spawn(process.execPath, ["server.js", "--demo"], { cwd: new URL(".", import.meta.url), env: { ...process.env, PORT, DATA_DIR: dir, ANTHROPIC_API_KEY: "" } });
  let log = "";
  await new Promise((ok, no) => {
    server.stderr.on("data", (d) => (log += d));
    server.stdout.on("data", (d) => { log += d; if (log.includes("Pathway on")) ok(); });
    server.on("exit", () => no(new Error(log)));
  });
  for (const [, user, pass] of log.matchAll(/^\s+\w+\s+([\w.]+)\s+(\S+)$/gm)) jar[user] = await login(user, pass);
  // A second manager with no team: Jo's visits are not theirs to see.
  await call("alex.reid", "/api/staff", { name: "Mo Khan", role: "manager", manager: "" });
  const temp = (await call("alex.reid", "/api/account", { name: "Mo Khan", username: "mo.khan" })).json.temp;
  jar["mo.khan"] = await login("mo.khan", temp);
  await call("mo.khan", "/api/password", { current: temp, next: "mos-own-password" });
});
after(() => { server?.kill(); rmSync(dir, { recursive: true, force: true, maxRetries: 20 }); });

test("server: start, extend and end a visit; starting again gives the same visit", async () => {
  const v = (await call("jo.bloggs", "/api/lone/start", { id: "alex" })).json;
  assert.equal(v.worker, "Jo Bloggs"); assert.equal(v.resident, "Alex Sample"); assert.ok(v.address);
  assert.ok(Math.abs(Date.parse(v.dueAt) - Date.parse(v.startedAt) - DEFAULT_MINS * 6e4) < 5000);
  assert.equal((await call("jo.bloggs", "/api/lone/start", { id: "alex" })).json.id, v.id);
  assert.equal((await call("jo.bloggs", "/api/lone/extend", { visit: v.id, mins: 7 })).status, 400); // only +30 or +1 hour
  const x = (await call("jo.bloggs", "/api/lone/extend", { visit: v.id, mins: 30 })).json;
  assert.equal(Date.parse(x.dueAt) - Date.parse(v.dueAt), 30 * 6e4);
  assert.equal((await call("sam.patel", "/api/lone/end", { visit: v.id })).status, 400); // not their visit
  assert.equal((await call("jo.bloggs", "/api/lone/mine")).json.length, 1);
  assert.ok((await call("jo.bloggs", "/api/lone/end", { visit: v.id, how: "left" })).json.endedAt);
  assert.equal((await call("jo.bloggs", "/api/lone/mine")).json.length, 0);
  assert.equal((await call("jo.bloggs", "/api/lone/now")).status, 403); // workers don't see the team board
});

test("server: Help sends a red alert with the location once; a manager answers it and it is logged", async () => {
  const v = (await call("jo.bloggs", "/api/lone/start", { id: "robin" })).json;
  const { alert } = (await call("jo.bloggs", "/api/lone/help", { visit: v.id })).json;
  const now = (await call("sam.patel", "/api/lone/now")).json;
  const a = now.alerts.find((x) => x.id === alert);
  assert.equal(a.reason, "sos"); assert.equal(a.visit.worker, "Jo Bloggs"); assert.equal(a.visit.resident, "Robin"); assert.ok(a.visit.address);
  assert.equal((await call("jo.bloggs", "/api/lone/location", { visit: v.id, alert, lat: 52.48, lng: -1.89, accuracy: 20 })).status, 200);
  await call("jo.bloggs", "/api/lone/location", { visit: v.id, alert, lat: 1, lng: 1, accuracy: 1 }); // once only
  assert.equal((await call("sam.patel", "/api/lone/now")).json.alerts.find((x) => x.id === alert).location.lat, 52.48);
  const esc = (await call("sam.patel", "/api/lone/respond", { alert, outcome: "escalated" })).json;
  assert.equal(esc.outOfHours, ""); // none set: the page shows a plain placeholder, never a made-up number
  assert.equal((await call("sam.patel", "/api/lone/respond", { alert, outcome: "safe" })).status, 200);
  assert.equal((await call("sam.patel", "/api/lone/respond", { alert, outcome: "safe" })).status, 400); // already closed
  assert.ok(!(await call("sam.patel", "/api/lone/now")).json.out.some((x) => x.id === v.id)); // safe ends the visit
  const kinds = (await call("sam.patel", "/api/lone/log?worker=Jo%20Bloggs")).json.rows.filter((e) => e.visit === v.id).map((e) => e.kind).reverse();
  assert.deepEqual(kinds, ["start", "alert", "location", "response", "response", "end"]);
});

test("server: a manager sees only their team's visits and alerts; the admin sees everyone", async () => {
  const v = (await call("jo.bloggs", "/api/lone/start", { id: "kit" })).json;
  const { alert } = (await call("jo.bloggs", "/api/lone/help", { visit: v.id })).json;
  assert.ok((await call("sam.patel", "/api/lone/now")).json.out.some((x) => x.id === v.id));
  const mo = (await call("mo.khan", "/api/lone/now")).json;
  assert.equal(mo.out.length, 0); assert.equal(mo.alerts.length, 0);
  assert.equal((await call("mo.khan", "/api/lone/log")).json.rows.length, 0);
  assert.equal((await call("mo.khan", "/api/lone/respond", { alert, outcome: "safe" })).status, 400);
  assert.ok((await call("alex.reid", "/api/lone/now")).json.alerts.some((x) => x.id === alert));
  // The out-of-hours steps are the admin's words.
  await call("alex.reid", "/api/settings", { outOfHours: "Ring the duty manager. If no answer, follow the lone working policy." });
  assert.match((await call("sam.patel", "/api/lone/respond", { alert, outcome: "escalated" })).json.outOfHours, /duty manager/);
});

test("alerts on screen: managers' alarm with Stop sound, a pop-up permission button, and a buzz for the worker's prompt", async () => {
  const src = (await import("node:fs")).readFileSync(new URL("./public/lonework.js", import.meta.url), "utf8");
  assert.match(src, /new AudioContext\(\)/); // no sound file, no new package
  assert.match(src, /data-lw-hush>Stop sound</);
  assert.match(src, /Get pop-up alerts on this device/);
  assert.match(src, /Notification\.requestPermission\(\)/);
  assert.match(src, /navigator\.vibrate\?\.\(/);
  assert.doesNotMatch(src.split("function helpSheet")[1].split("export function visitStrip")[0], /beep|vibrate|Audio/); // Help stays silent
});
