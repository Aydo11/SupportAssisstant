// First setup outside demo mode: a one-time code from the console makes the first admin, once. Demo mode is unchanged.
// The servers here start with mock AI (MOCK_AI=1) and an empty data folder. Fictional names only.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dirs = [], running = new Set();
// Starts a server and waits until it listens. out: everything it printed so far.
async function boot(args = [], dir = mkdtempSync(join(tmpdir(), "setup-"))) {
  if (!dirs.includes(dir)) dirs.push(dir);
  const port = 39000 + Math.floor(Math.random() * 2000), url = `http://localhost:${port}`;
  const proc = spawn(process.execPath, ["server.js", ...args], { cwd: new URL(".", import.meta.url), env: { ...process.env, PORT: port, DATA_DIR: dir, ANTHROPIC_API_KEY: "", MOCK_AI: "1" } });
  const s = { proc, url, dir, out: "", stop: () => new Promise((ok) => { if (proc.exitCode !== null) return ok(); proc.once("exit", ok); proc.kill(); }) };
  running.add(s);
  await new Promise((ok, no) => {
    proc.stderr.on("data", (d) => (s.out += d));
    proc.stdout.on("data", (d) => { s.out += d; if (s.out.includes("Pathway on")) ok(); });
    proc.on("exit", () => no(new Error(s.out)));
  });
  return s;
}
after(async () => { for (const s of running) await s.stop(); for (const d of dirs) rmSync(d, { recursive: true, force: true, maxRetries: 20 }); });
const call = async (s, path, body, cookie = "") => {
  const res = await fetch(s.url + path, { method: body ? "POST" : "GET", headers: { cookie }, body: body && JSON.stringify(body) });
  const text = await res.text();
  return { status: res.status, text, json: (() => { try { return JSON.parse(text); } catch { return null; } })(), cookie: res.headers.get("set-cookie")?.split(";")[0] ?? "" };
};
const codeOf = (s) => /One-time setup code: (\S+)/.exec(s.out)?.[1];
const ADMIN = { org: "Brookside Housing", name: "Morgan Vale", username: "morgan.vale", password: "a long test password" };

test("first setup: works once with the right code, then is closed for good, even after a restart", async () => {
  const s = await boot(), code = codeOf(s);
  assert.ok(code, s.out);
  assert.equal((await call(s, "/api/setup")).json.open, true);
  // A wrong code fails, and makes nothing.
  const wrong = await call(s, "/api/setup", { ...ADMIN, code: "aaaa-bbbb-cccc" });
  assert.equal(wrong.status, 401, wrong.text);
  assert.match(wrong.json.error, /setup code is not right/);
  // The right code with a short password: refused by the usual password rule, and the code still works after.
  assert.match((await call(s, "/api/setup", { ...ADMIN, code, password: "short" })).json.error, /at least 10 characters/);
  assert.equal((await call(s, "/api/setup", { ...ADMIN, code, username: "x" })).status, 400);
  const ok = await call(s, "/api/setup", { ...ADMIN, code: code.toUpperCase() }); // typed in capitals: still the code
  assert.equal(ok.status, 200, ok.text);
  // Closed: the same code (or any) now gets 404, and the page no longer offers setup.
  assert.equal((await call(s, "/api/setup", { ...ADMIN, code, name: "Someone Else", username: "someone" })).status, 404);
  assert.equal((await call(s, "/api/setup")).json.open, false);
  // The new admin signs in with their own password (no temporary password step) and is an admin.
  const li = await call(s, "/api/login", { username: ADMIN.username, password: ADMIN.password });
  assert.equal(li.status, 200, li.text);
  assert.equal(li.json.mustChange, false);
  const me = (await call(s, "/api/me", null, li.cookie)).json;
  assert.deepEqual([me.name, me.role, me.demo], [ADMIN.name, "admin", false]);
  assert.equal((await call(s, "/api/settings", null, li.cookie)).json.orgName, ADMIN.org);
  assert.ok((await call(s, "/api/access-log", null, li.cookie)).json.some((x) => x.who === ADMIN.name && /Set up Pathway for Brookside Housing/.test(x.what)), "the setup is in the access log");
  // The admin adds a worker and a manager with the usual screens' calls; each signs in with a temporary password and must change it.
  for (const [name, role, username] of [["Casey Ford", "worker", "casey.ford"], ["Robin Lake", "manager", "robin.lake"]]) {
    assert.equal((await call(s, "/api/staff", { name, role }, li.cookie)).status, 200);
    const acc = await call(s, "/api/account", { name, username }, li.cookie);
    assert.equal(acc.status, 200, acc.text);
    const them = await call(s, "/api/login", { username, password: acc.json.temp });
    assert.equal(them.status, 200, them.text);
    assert.equal(them.json.mustChange, true);
    assert.equal((await call(s, "/api/me", null, them.cookie)).json.role, role);
  }
  // After a restart there is no code at all.
  await s.stop();
  const again = await boot([], s.dir);
  assert.equal(codeOf(again), undefined, again.out);
  assert.equal((await call(again, "/api/setup")).json.open, false);
  assert.equal((await call(again, "/api/setup", { ...ADMIN, code })).status, 404);
  assert.equal((await call(again, "/api/login", { username: ADMIN.username, password: ADMIN.password })).status, 200);
  await again.stop();
});

test("first setup: 5 wrong codes lock it for 15 minutes, like sign-in", async () => {
  const s = await boot(), code = codeOf(s);
  for (let i = 0; i < 5; i++) assert.equal((await call(s, "/api/setup", { ...ADMIN, code: `wrong-${i}` })).status, 401);
  const locked = await call(s, "/api/setup", { ...ADMIN, code });
  assert.equal(locked.status, 423, locked.text);
  assert.equal((await call(s, "/api/setup")).json.open, true); // still open later, just not now
  await s.stop();
});

test("demo mode is unchanged: demo sign-ins are printed and there is no setup", async () => {
  const s = await boot(["--demo"]);
  assert.match(s.out, /Demo sign-ins \(new passwords each start\):/);
  assert.match(s.out, /admin\s+alex\.reid\s+\S+/);
  assert.equal(codeOf(s), undefined);
  assert.equal((await call(s, "/api/setup")).json.open, false);
  assert.equal((await call(s, "/api/setup", { ...ADMIN, code: "anything" })).status, 404);
  const [, pass] = /admin\s+alex\.reid\s+(\S+)/.exec(s.out);
  assert.equal((await call(s, "/api/login", { username: "alex.reid", password: pass })).status, 200);
  await s.stop();
});

// Starts a server that should refuse to start, and gives back what it printed.
const refused = (args, dir) => new Promise((ok) => {
  const proc = spawn(process.execPath, ["server.js", ...args], { cwd: new URL(".", import.meta.url), env: { ...process.env, PORT: 39000 + Math.floor(Math.random() * 2000), DATA_DIR: dir, ANTHROPIC_API_KEY: "", MOCK_AI: "1" } });
  let out = ""; proc.stdout.on("data", (d) => (out += d)); proc.stderr.on("data", (d) => (out += d));
  proc.on("exit", (code) => ok({ code, out }));
});
const setUp = async (s) => {
  const ok = await call(s, "/api/setup", { ...ADMIN, code: codeOf(s) });
  assert.equal(ok.status, 200, ok.text);
  return (await call(s, "/api/login", { username: ADMIN.username, password: ADMIN.password })).cookie;
};

test("a real install starts empty: no demo residents, properties or staff, only the first admin", async () => {
  const s = await boot(), cookie = await setUp(s);
  const res = await fetch(`${s.url}/api/residents`, { headers: { cookie } });
  assert.equal(res.headers.get("x-total-count"), "0");
  assert.deepEqual(await res.json(), []);
  assert.deepEqual((await call(s, "/api/properties", null, cookie)).json, []);
  const staff = (await call(s, "/api/staff", null, cookie)).json.staff;
  // The only admin can't take their own admin role away: nobody could get back in to Staff or Settings.
  const down = await call(s, "/api/staff", { name: staff[0].name, role: "worker" }, cookie);
  assert.equal(down.status, 400); assert.match(down.json.error, /is the only admin/);
  // The same name is asked about once, so nobody ends up with two files by accident.
  await call(s, "/api/staff", { name: "Wren Worker", role: "worker" }, cookie);
  const home = await call(s, "/api/properties", { name: "Test House", line1: "1 Test Street", town: "Birmingham", postcode: "B1 1AA", rooms: 3 }, cookie);
  assert.equal(home.status, 200, home.text);
  const who = { propertyId: home.json.id, name: "Morgan Trialperson", age: 30, moveIn: "2026-01-05", worker: "Wren Worker" };
  assert.equal((await call(s, "/api/residents", { ...who, room: "Room 1" }, cookie)).status, 200);
  assert.equal((await call(s, "/api/residents", { ...who, name: "morgan  trialperson", room: "Room 2" }, cookie)).status, 409);
  assert.equal((await call(s, "/api/residents", { ...who, room: "Room 2", sameName: true }, cookie)).status, 200);
  assert.deepEqual(staff.map((x) => [x.name, x.role]), [[ADMIN.name, "admin"]], "no one but the admin");
  await s.stop();
});

test("--demo still has the demo residents", async () => {
  const s = await boot(["--demo"]), [, pass] = /admin\s+alex\.reid\s+(\S+)/.exec(s.out);
  const { cookie } = await call(s, "/api/login", { username: "alex.reid", password: pass });
  const res = await fetch(`${s.url}/api/residents`, { headers: { cookie } }), list = await res.json();
  assert.ok(Number(res.headers.get("x-total-count")) >= 5, "the demo residents");
  assert.ok(list.some((r) => r.name.startsWith("Robin")), "Robin is there");
  await s.stop();
});

test("a data folder is demo or real for good: the wrong mode refuses to start and changes nothing", async () => {
  // Real, then --demo by mistake: refused, and the real records stay as they were (no demo people mixed in).
  const real = await boot();
  await setUp(real);
  await real.stop();
  const wrongDemo = await refused(["--demo"], real.dir);
  assert.equal(wrongDemo.code, 1);
  assert.match(wrongDemo.out, /holds real records, so Pathway will not start the demo here/);
  const back = await boot([], real.dir), cookie = (await call(back, "/api/login", { username: ADMIN.username, password: ADMIN.password })).cookie;
  assert.equal((await fetch(`${back.url}/api/residents`, { headers: { cookie } })).headers.get("x-total-count"), "0");
  assert.equal((await call(back, "/api/staff", null, cookie)).json.staff.length, 1);
  await back.stop();
  // Demo, then started for real: refused too, so the demo's made-up people never become "real" records.
  const demo = await boot(["--demo"]);
  await demo.stop();
  const wrongReal = await refused([], demo.dir);
  assert.equal(wrongReal.code, 1);
  assert.match(wrongReal.out, /holds the demo's made-up records, so Pathway will not start for real here/);
  assert.doesNotMatch(wrongReal.out, /setup code/);
});
