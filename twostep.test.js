// Two-step sign-in (twostep.js, qr.js and the sign-in routes in server.js). Servers start with mock AI and an empty data folder.
// Fictional names only. Codes are worked out here from the key the server shows, as an authenticator app would.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { connect } from "node:net";
import { totp, base32, unbase32, seal, unseal, useCode, confirmSetup, startSetup, clearTwoStep, policyOf, required, STEP_MS } from "./twostep.js";
import { qrMatrix, formatBits, versionBits } from "./qr.js";
import { MAX_FAILS, LOCK_MS } from "./auth.js";

const KEY = Buffer.alloc(32, 7);
const codeAt = (key, ms = Date.now()) => totp(unbase32(key), Math.floor(ms / STEP_MS));

test("TOTP matches the RFC 6238 test vectors (SHA-1)", () => {
  const secret = Buffer.from("12345678901234567890");
  for (const [t, want] of [[59, "94287082"], [1111111109, "07081804"], [1111111111, "14050471"], [1234567890, "89005924"], [2000000000, "69279037"], [20000000000, "65353130"]])
    assert.equal(totp(secret, Math.floor(t / 30), 8), want, `T=${t}`);
  assert.equal(totp(secret, 1), "287082"); // 6 digits: the last 6 of the 8
  const b = Buffer.from("fictional secret 20b");
  assert.equal(unbase32(base32(b)).toString(), b.toString());
  assert.equal(base32(Buffer.from("12345678901234567890")), "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"); // the RFC secret as apps show it
});

test("the secret is sealed: unreadable without the key, and a changed key is a plain refusal", () => {
  const s = seal(KEY, Buffer.from("secret-bytes"));
  assert.ok(!s.includes("secret") && !s.includes(Buffer.from("secret-bytes").toString("base64")));
  assert.equal(unseal(KEY, s).toString(), "secret-bytes");
  assert.throws(() => unseal(Buffer.alloc(32, 8), s), /key has changed/);
});

// Reads a QR code back: format bits, unmask, codewords in placement order, de-interleave, error correction check, then the text.
// Written apart from qr.js so a mistake there shows up here.
function readQr(m) {
  const n = m.length, v = (n - 17) / 4, fmt = [0, 1, 2, 3, 4, 5, 7, 8].map((y) => m[y][8]).concat([7, 5, 4, 3, 2, 1, 0].map((x) => m[8][x]));
  const bits = fmt.reduce((a, b, i) => a | (b << i), 0), mask = [...Array(8).keys()].find((k) => formatBits(k) === bits);
  assert.notEqual(mask, undefined, "format bits name a level-M mask");
  const isFn = (x, y) => {
    if (x === 6 || y === 6) return true;
    if ((x < 9 && y < 9) || (x > n - 9 && y < 9) || (x < 9 && y > n - 9)) return true;
    if (v >= 7 && ((x > n - 12 && y < 6) || (y > n - 12 && x < 6))) return true;
    if (v > 1) { const c = Math.floor(v / 7) + 2, step = Math.ceil((v * 4 + 4) / (c * 2 - 2)) * 2, pos = [6]; for (let p = n - 7; pos.length < c; p -= step) pos.splice(1, 0, p);
      for (const a of pos) for (const b of pos) if (!((a === 6 && b === 6) || (a === 6 && b === pos.at(-1)) || (a === pos.at(-1) && b === 6)) && Math.abs(x - a) <= 2 && Math.abs(y - b) <= 2) return true; }
    return false;
  };
  const f = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
    (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0, (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0][mask];
  const out = [];
  for (let right = n - 1; right >= 1; right -= 2) { if (right === 6) right = 5; for (let i = 0; i < n; i++) for (const x of [right, right - 1]) { const y = ((right + 1) & 2) === 0 ? n - 1 - i : i; if (!isFn(x, y)) out.push(m[y][x] ^ (f(x, y) ? 1 : 0)); } }
  const bytes = []; for (let i = 0; i + 8 <= out.length; i += 8) bytes.push(out.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
  const ECC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26][v], NB = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5][v], short = NB - (bytes.length % NB), sl = Math.floor(bytes.length / NB);
  const blocks = Array.from({ length: NB }, (_, j) => []); let k = 0;
  for (let i = 0; i < sl + 1; i++) for (let j = 0; j < NB; j++) if (i !== sl - ECC || j >= short) blocks[j].push(bytes[k++]);
  // Every block's data and error correction together are a codeword of the RS code: its syndromes are all zero.
  const exp = [1]; for (let i = 1; i < 255; i++) { let x = exp[i - 1] << 1; if (x & 256) x ^= 0x11d; exp.push(x); }
  const gmul = (a, b) => (a && b ? exp[(exp.indexOf(a) + exp.indexOf(b)) % 255] : 0);
  const data = [];
  blocks.forEach((b) => { for (let r = 0; r < ECC; r++) assert.equal(b.reduce((s, c) => gmul(s, exp[r]) ^ c, 0), 0, "error correction checks out"); data.push(...b.slice(0, b.length - ECC)); });
  const bits2 = data.flatMap((b) => [7, 6, 5, 4, 3, 2, 1, 0].map((i) => (b >> i) & 1)), num = (at, len) => bits2.slice(at, at + len).reduce((a, b) => (a << 1) | b, 0);
  assert.equal(num(0, 4), 4, "byte mode");
  const len = num(4, v < 10 ? 8 : 16), start = 4 + (v < 10 ? 8 : 16);
  return Buffer.from(Array.from({ length: len }, (_, i) => num(start + i * 8, 8))).toString("utf8");
}

test("the QR code reads back to the exact otpauth key, with good error correction, at several sizes", () => {
  assert.equal(formatBits(0), 0x5412); // the standard's table: level M, masks 0 and 1
  assert.equal(formatBits(1), 0x5125);
  assert.equal(versionBits(7), 0x07c94);
  const a = { username: "jo.bloggs" }, setup = startSetup(a, KEY);
  assert.match(setup.uri, /^otpauth:\/\/totp\/Pathway%3Ajo\.bloggs\?secret=[A-Z2-7]{32}&issuer=Pathway$/);
  assert.match(setup.qr, /^<svg[^>]+role="img" aria-label="QR code for your authenticator app"/);
  for (const text of [setup.uri, "A", "x".repeat(150), "otpauth://totp/Pathway%3A" + "a".repeat(60) + "?secret=ABCD&issuer=Pathway"]) assert.equal(readQr(qrMatrix(text)), text);
  assert.throws(() => qrMatrix("x".repeat(300)), /Too long/);
});

test("set-up needs a right code from the new key; then codes are single use, ±1 step, and backup codes work once", () => {
  const a = { username: "jo.bloggs", name: "Jo Bloggs" }, t = Date.parse("2026-12-10T10:00:10Z"), { key } = startSetup(a, KEY);
  assert.ok(a.totpNew && !a.totp, "not on until confirmed");
  assert.throws(() => confirmSetup(a, "000000", KEY, t), (e) => e.status === 401);
  assert.ok(!a.totp);
  const codes = confirmSetup(a, codeAt(key, t), KEY, t);
  assert.equal(codes.length, 10);
  assert.equal(new Set(codes).size, 10);
  assert.ok(a.totp && !a.totpNew && a.backups.length === 10 && !a.backups.includes(codes[0]), "backup codes kept hashed");
  assert.throws(() => useCode(a, codeAt(key, t), KEY, t), (e) => e.status === 401, "the code used to set up can't be used again");
  assert.equal(useCode(a, codeAt(key, t + STEP_MS), KEY, t), "app", "the next step is fine (a phone clock a little fast)");
  assert.throws(() => useCode(a, codeAt(key, t + STEP_MS), KEY, t), /not right/, "the same code twice is refused");
  assert.throws(() => useCode(a, codeAt(key, t + 3 * STEP_MS), KEY, t), /not right/, "too far ahead");
  assert.equal(useCode(a, codes[3].toUpperCase().replace("-", " "), KEY, t), "backup", "spaces and capitals are fine");
  assert.equal(a.backups.length, 9);
  assert.throws(() => useCode(a, codes[3], KEY, t), /not right/, "a backup code works once");
  clearTwoStep(a, true);
  assert.deepEqual([a.totp, a.backups, a.twoStepRedo], [undefined, undefined, true]);
});

test("wrong codes count towards the lockout, and a right password does not clear them", async () => {
  const { login, setAccount } = await import("./auth.js");
  const staff = [{ name: "Jo Bloggs", role: "worker" }], accounts = [], t = Date.now();
  const a = setAccount(accounts, staff, { name: "Jo Bloggs", username: "jo.bloggs", password: "a fictional password" });
  const { key } = startSetup(a, KEY);
  confirmSetup(a, codeAt(key, t), KEY, t);
  for (let i = 1; i < MAX_FAILS; i++) { assert.throws(() => useCode(a, "123456", KEY, t), (e) => e.status === 401); login(accounts, "jo.bloggs", "a fictional password", t); }
  assert.throws(() => useCode(a, "123456", KEY, t), (e) => e.status === 423 && /locked/.test(e.message));
  assert.throws(() => useCode(a, codeAt(key, t + STEP_MS), KEY, t + 1), (e) => e.status === 423, "even the right code while locked");
  assert.throws(() => login(accounts, "jo.bloggs", "a fictional password", t + 1), (e) => e.status === 423, "and the password");
  assert.equal(useCode(a, codeAt(key, t + LOCK_MS), KEY, t + LOCK_MS), "app");
});

test("the policy: off (optional) by default, managers and admins or everyone when an admin chooses", () => {
  assert.equal(policyOf({}), "optional");
  assert.equal(policyOf(undefined), "optional");
  assert.equal(policyOf({ twoStep: "everyone" }), "everyone");
  assert.equal(policyOf({ twoStep: "managers" }), "managers");
  assert.equal(policyOf({ twoStep: "nonsense" }), "optional");
  assert.deepEqual(["worker", "manager", "admin", "auditor"].map((r) => required(r, "managers")), [false, true, true, false]);
  assert.deepEqual(["worker", "admin"].map((r) => required(r, "optional")), [false, false]);
  assert.deepEqual(["worker", "rsl"].map((r) => required(r, "everyone")), [true, true]);
});

// ---- Through the real server ----
const dirs = [], running = new Set();
async function boot(args = []) {
  const dir = mkdtempSync(join(tmpdir(), "twostep-")); dirs.push(dir);
  const port = 41000 + Math.floor(Math.random() * 2000), url = `http://localhost:${port}`;
  const proc = spawn(process.execPath, ["server.js", ...args], { cwd: new URL(".", import.meta.url), env: { ...process.env, PORT: port, DATA_DIR: dir, ANTHROPIC_API_KEY: "", MOCK_AI: "1", PATHWAY_KEY: "" } });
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
const demoPw = (s, user) => new RegExp(`${user.replace(".", "\\.")}\\s+(\\S+)`).exec(s.out)[1];

test("demo: optional by default; turn on, sign in with the code, reuse refused, backup once, admin reset and the own-reset rule", async () => {
  const s = await boot(["--demo"]), jo = { username: "jo.bloggs", password: demoPw(s, "jo.bloggs") }, alex = { username: "alex.reid", password: demoPw(s, "alex.reid") };
  const admin = await call(s, "/api/login", alex);
  assert.equal(admin.status, 200, admin.text);
  assert.ok(admin.cookie && !admin.json.twoStep, "demo: optional, so an admin signs in with just the password");
  assert.equal((await call(s, "/api/settings", null, admin.cookie)).json.twoStep, "optional");

  // Jo turns it on in Settings: a key and QR code, then a right code before it is on.
  const li = await call(s, "/api/login", jo), ck = li.cookie;
  const st = (await call(s, "/api/twostep/start", {}, ck)).json;
  assert.match(st.qr, /^<svg/);
  assert.equal((await call(s, "/api/me", null, ck)).json.twoStep.on, false);
  assert.equal((await call(s, "/api/twostep/confirm", { code: "000000" }, ck)).status, 401);
  const used = codeAt(st.key), on = await call(s, "/api/twostep/confirm", { code: used }, ck);
  assert.equal(on.status, 200, on.text);
  assert.equal(on.json.backups.length, 10);
  assert.deepEqual((await call(s, "/api/me", null, ck)).json.twoStep, { on: true, needed: false, backupsLeft: 10 });
  // The key is kept encrypted: not in any file in the data folder.
  const secretHex = unbase32(st.key).toString("hex"), plainKey = st.key.replace(/ /g, "");
  for (const f of readdirSync(s.dir, { withFileTypes: true }).filter((x) => x.isFile()).map((x) => x.name)) { const t = readFileSync(join(s.dir, f)).toString("latin1"); assert.ok(!t.includes(plainKey) && !t.includes(secretHex), `${f} holds no plain key`); }

  // Signing in: the password gives a ticket, not a session.
  await call(s, "/api/logout", {}, ck);
  const pw = await call(s, "/api/login", jo);
  assert.equal(pw.status, 200, pw.text);
  assert.equal(pw.json.twoStep, "code");
  assert.equal(pw.cookie, "", "no session until the code is right");
  assert.equal((await call(s, "/api/login/code", { ticket: "made-up", code: codeAt(st.key) })).status, 401);
  assert.equal((await call(s, "/api/login/code", { ticket: pw.json.ticket, code: used })).status, 401, "the code used to turn it on can't be used again");
  const in1 = await call(s, "/api/login/code", { ticket: pw.json.ticket, code: codeAt(st.key, Date.now() + STEP_MS) });
  assert.equal(in1.status, 200, in1.text);
  assert.ok(in1.cookie);
  assert.equal((await call(s, "/api/me", null, in1.cookie)).json.name, "Jo Bloggs");
  assert.equal((await call(s, "/api/login/code", { ticket: pw.json.ticket, code: codeAt(st.key, Date.now() + STEP_MS) })).status, 401, "a ticket works once");

  // A backup code works once.
  const t2 = (await call(s, "/api/login", jo)).json.ticket;
  const in2 = await call(s, "/api/login/code", { ticket: t2, code: on.json.backups[0] });
  assert.equal(in2.status, 200, in2.text);
  assert.deepEqual([in2.json.usedBackup, in2.json.backupsLeft], [true, 9]);
  const t3 = (await call(s, "/api/login", jo)).json.ticket;
  assert.equal((await call(s, "/api/login/code", { ticket: t3, code: on.json.backups[0] })).status, 401);

  // An admin can't reset their own; they can reset Jo's. Jo then has to set it up again.
  assert.match((await call(s, "/api/account", { name: "Alex Reid", op: "twostep" }, admin.cookie)).json.error, /can't reset your own.*backup codes/);
  const reset = await call(s, "/api/account", { name: "Jo Bloggs", op: "twostep" }, admin.cookie);
  assert.equal(reset.status, 200, reset.text);
  assert.equal((await call(s, "/api/me", null, in2.cookie)).status, 401, "Jo is signed out everywhere");
  const again = await call(s, "/api/login", jo);
  assert.equal(again.json.twoStep, "setup");
  const st2 = (await call(s, "/api/twostep/start", { ticket: again.json.ticket })).json, done = await call(s, "/api/twostep/confirm", { ticket: again.json.ticket, code: codeAt(st2.key) });
  assert.equal(done.status, 200, done.text);
  assert.ok(done.cookie && done.json.backups.length === 10);

  // Everything is in Jo's history (the staff log); no codes or keys in it.
  const hist = (await call(s, "/api/staff/profile?name=Jo%20Bloggs", null, admin.cookie)).json.history.map((e) => e.op);
  for (const op of ["twostep-on", "twostep-fail", "twostep-backup", "twostep"]) assert.ok(hist.includes(op), op);
  const raw = JSON.stringify((await call(s, "/api/staff", null, admin.cookie)).json.log);
  assert.ok(!raw.includes(on.json.backups[1]) && !raw.includes(plainKey));
  // Jo can turn it off (optional here), with a code.
  assert.equal((await call(s, "/api/twostep/off", { code: "111111" }, done.cookie)).status, 401);
  assert.equal((await call(s, "/api/twostep/off", { code: done.json.backups[0] }, done.cookie)).status, 200);
  assert.equal((await call(s, "/api/login", jo)).json.ok, true, "back to just the password");
});

test("demo: five wrong codes lock the account, and a right password does not reset the count", async () => {
  const s = await boot(["--demo"]), sam = { username: "sam.patel", password: demoPw(s, "sam.patel") };
  const ck = (await call(s, "/api/login", sam)).cookie, st = (await call(s, "/api/twostep/start", {}, ck)).json;
  assert.equal((await call(s, "/api/twostep/confirm", { code: codeAt(st.key) }, ck)).status, 200);
  for (let i = 1; i < MAX_FAILS; i++) assert.equal((await call(s, "/api/login/code", { ticket: (await call(s, "/api/login", sam)).json.ticket, code: "123456" })).status, 401);
  const last = await call(s, "/api/login/code", { ticket: (await call(s, "/api/login", sam)).json.ticket, code: "123456" });
  assert.equal(last.status, 423, last.text);
  assert.equal((await call(s, "/api/login", sam)).status, 423, "locked: the password is refused too");
});

test("real install: off by default; the policy forces set-up once an admin turns it on; a lone admin uses a backup code", async () => {
  const s = await boot(), code = /One-time setup code: (\S+)/.exec(s.out)[1], me = { username: "morgan.vale", password: "a long test password" };
  assert.equal((await call(s, "/api/setup", { code, org: "Brookside Housing", name: "Morgan Vale", ...me })).status, 200);
  const first = await call(s, "/api/login", me);
  assert.ok(first.cookie && !first.json.twoStep, "off by default: nobody is made to set it up");
  assert.equal((await call(s, "/api/settings", null, first.cookie)).json.twoStep, "optional");
  assert.equal((await call(s, "/api/settings", { twoStep: "managers" }, first.cookie)).json.twoStep, "managers");
  const pw = await call(s, "/api/login", me);
  assert.deepEqual([pw.json.twoStep, pw.cookie], ["setup", ""], "the admin goes straight to set-up, before anything else");
  const st = (await call(s, "/api/twostep/start", { ticket: pw.json.ticket })).json, on = await call(s, "/api/twostep/confirm", { ticket: pw.json.ticket, code: codeAt(st.key) });
  assert.equal(on.status, 200, on.text);
  const ck = on.cookie;
  assert.equal((await call(s, "/api/settings", null, ck)).json.twoStep, "managers");
  assert.match((await call(s, "/api/twostep/off", { code: on.json.backups[0] }, ck)).json.error, /can't be turned off/);
  // A worker: not needed under "managers".
  await call(s, "/api/staff", { name: "Casey Ford", role: "worker" }, ck);
  const temp = (await call(s, "/api/account", { name: "Casey Ford", username: "casey.ford" }, ck)).json.temp;
  assert.equal((await call(s, "/api/login", { username: "casey.ford", password: temp })).json.ok, true);
  // Required for everyone: Casey must set it up straight after the password.
  assert.equal((await call(s, "/api/settings", { twoStep: "nobody" }, ck)).status, 400);
  assert.equal((await call(s, "/api/settings", { twoStep: "everyone" }, ck)).json.twoStep, "everyone");
  const c = await call(s, "/api/login", { username: "casey.ford", password: temp });
  assert.equal(c.json.twoStep, "setup");
  const cs = (await call(s, "/api/twostep/start", { ticket: c.json.ticket })).json, cin = await call(s, "/api/twostep/confirm", { ticket: c.json.ticket, code: codeAt(cs.key) });
  assert.equal(cin.status, 200, cin.text);
  assert.equal(cin.json.mustChange, true, "then the temporary password step, as before");
  // The only admin lost their phone: no one else can reset it, so a backup code gets them in and they set up a new phone.
  assert.match((await call(s, "/api/account", { name: "Morgan Vale", op: "twostep" }, ck)).json.error, /only admin.*backup codes/);
  const t = (await call(s, "/api/login", me)).json.ticket, bk = await call(s, "/api/login/code", { ticket: t, code: on.json.backups[0] });
  assert.equal(bk.status, 200, bk.text);
  const st2 = (await call(s, "/api/twostep/start", {}, bk.cookie)).json, re = await call(s, "/api/twostep/confirm", { code: codeAt(st2.key) }, bk.cookie);
  assert.equal(re.status, 200, re.text);
  assert.notEqual(st2.key, st.key);
  assert.ok(re.json.backups.length === 10 && !re.json.backups.includes(on.json.backups[1]), "new backup codes; the old ones stop working");
});

test("a password alone never moves two-step to another phone, and changing a password signs out everywhere else", async () => {
  const s = await boot(["--demo"]), jo = { username: "jo.bloggs", password: demoPw(s, "jo.bloggs") };
  const ck = (await call(s, "/api/login", jo)).cookie, st = (await call(s, "/api/twostep/start", {}, ck)).json;
  assert.equal((await call(s, "/api/twostep/confirm", { code: codeAt(st.key) }, ck)).status, 200);
  // Someone who only knows the password.
  const { ticket } = (await call(s, "/api/login", jo)).json;
  assert.equal((await call(s, "/api/twostep/start", { ticket })).status, 400);
  assert.equal((await call(s, "/api/twostep/confirm", { ticket, code: "123456" })).status, 400);
  // Someone at a laptop left signed in.
  assert.equal((await call(s, "/api/twostep/start", {}, ck)).status, 401);
  // Jo, with a code from the old phone.
  const st2 = await call(s, "/api/twostep/start", { code: codeAt(st.key, Date.now() + STEP_MS) }, ck);
  assert.equal(st2.status, 200, st2.text);
  assert.notEqual(st2.json.key, st.key);
  const sam = { username: "sam.patel", password: demoPw(s, "sam.patel") }, here = (await call(s, "/api/login", sam)).cookie, there = (await call(s, "/api/login", sam)).cookie;
  assert.equal((await call(s, "/api/password", { current: sam.password, next: "a new long password" }, here)).status, 200);
  assert.deepEqual([(await call(s, "/api/me", null, here)).status, (await call(s, "/api/me", null, there)).status], [200, 401]);
});

test("a broken web address is refused and the server stays up; records are never kept by the browser", async () => {
  const s = await boot(["--demo"]), port = +new URL(s.url).port;
  const said = await new Promise((ok, no) => { let t = ""; const c = connect(port, "localhost", () => c.write("GET // HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n")); c.on("data", (d) => (t += d)); c.on("close", () => ok(t)); c.on("error", no); });
  assert.match(said, /^HTTP\/1\.1 400/);
  const res = await fetch(`${s.url}/api/me`);
  assert.deepEqual([res.status, res.headers.get("cache-control")], [401, "no-store"]);
});
