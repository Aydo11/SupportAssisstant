import test from "node:test";
import assert from "node:assert/strict";
import { hashPassword, verifyPassword, login, newSession, sessionFor, sessionCookie, gate, setAccount, changePassword, whoOf, accountOp, statusOf, endSessions, addressCheck, addressFail, callerOf, MAX_FROM, SESSION_MS, LOCK_MS } from "./auth.js";

const staff = [{ name: "Ann Admin", role: "admin", manager: "" }, { name: "Jo Bloggs", role: "worker", manager: "Ann Admin" }];
const setup = () => { const accounts = []; setAccount(accounts, staff, { name: "Jo Bloggs", username: "Jo.Bloggs", password: "temporary-123" }); return accounts; };

test("passwords are stored as salted scrypt hashes and verified", () => {
  const h = hashPassword("correct horse"), h2 = hashPassword("correct horse");
  assert.match(h, /^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
  assert.notEqual(h, h2); // random salt
  assert.ok(!h.includes("correct"));
  assert.equal(verifyPassword("correct horse", h), true);
  assert.equal(verifyPassword("wrong horse", h), false);
  assert.equal(verifyPassword("x", "scrypt$ab$cd"), false); // damaged hash: refused, never throws
});

test("five wrong passwords in a row lock the account for 15 minutes", () => {
  const accounts = setup(), t = Date.parse("2026-12-10T09:00:00Z");
  login(accounts, "jo.bloggs", "temporary-123", t); // usernames are not case-sensitive
  for (let i = 1; i <= 4; i++) assert.throws(() => login(accounts, "jo.bloggs", "nope", t), (e) => e.status === 401);
  assert.throws(() => login(accounts, "jo.bloggs", "nope", t), (e) => e.status === 423 && /locked/.test(e.message));
  assert.throws(() => login(accounts, "jo.bloggs", "temporary-123", t + LOCK_MS - 1), (e) => e.status === 423); // even the right password
  assert.equal(login(accounts, "jo.bloggs", "temporary-123", t + LOCK_MS).username, "jo.bloggs");
  assert.throws(() => login(accounts, "nobody", "x", t), /do not match/);
});

test("a username that doesn't exist counts and locks just like a real one", () => {
  const accounts = setup(), t = Date.parse("2026-12-10T09:00:00Z");
  const says = (u) => Array.from({ length: 6 }, () => { try { login(accounts, u, "nope", t); } catch (e) { return `${e.status} ${e.message}`; } });
  assert.deepEqual(says("no.such.person"), says("jo.bloggs"));
});

test("too many wrong sign-ins from one address: that address waits, others carry on", () => {
  const t = Date.now();
  for (let i = 0; i < MAX_FROM; i++) { addressCheck("203.0.113.5", t); addressFail("203.0.113.5", t); }
  assert.throws(() => addressCheck("203.0.113.5", t), (e) => e.status === 429);
  addressCheck("203.0.113.6", t);
  addressCheck("203.0.113.5", t + LOCK_MS);
  // Behind Caddy the last address in the header is the real one; a header from anywhere else is ignored.
  const req = (remoteAddress, xff) => ({ socket: { remoteAddress }, headers: { "x-forwarded-for": xff } });
  assert.equal(callerOf(req("127.0.0.1", "1.1.1.1, 203.0.113.5")), "203.0.113.5");
  assert.equal(callerOf(req("203.0.113.9", "1.1.1.1")), "203.0.113.9");
  assert.equal(callerOf(req("::1")), "::1");
});

test("ending someone's sessions can keep the one they are using", () => {
  const s = new Map(), a = newSession(s, "jo.bloggs"), b = newSession(s, "jo.bloggs"), c = newSession(s, "ann.admin");
  endSessions(s, "jo.bloggs", a);
  assert.deepEqual([s.has(a), s.has(b), s.has(c)], [true, false, true]);
});

test("a right password clears the wrong-password count", () => {
  const accounts = setup(), t = Date.now();
  for (let i = 0; i < 4; i++) assert.throws(() => login(accounts, "jo.bloggs", "nope", t));
  login(accounts, "jo.bloggs", "temporary-123", t);
  assert.throws(() => login(accounts, "jo.bloggs", "nope", t), (e) => e.status === 401);
});

test("cookie sessions expire after 12 hours", () => {
  const sessions = new Map(), t = Date.now(), token = newSession(sessions, "jo.bloggs", t), cookie = `theme=dark; sid=${token}`;
  assert.match(sessionCookie(token), /HttpOnly; SameSite=Strict; Path=\/; Max-Age=43200/);
  assert.match(sessionCookie(token, SESSION_MS, true), /Max-Age=43200; Secure$/);
  assert.equal(sessionFor(sessions, cookie, t + SESSION_MS - 1).username, "jo.bloggs");
  assert.equal(sessionFor(sessions, cookie, t + SESSION_MS), null);
  assert.equal(sessions.size, 0); // the expired session is removed
  assert.equal(sessionFor(sessions, "sid=made-up", t), null);
});

test("API routes refuse without a session; a worker is refused admin routes", () => {
  const accounts = setup(), jo = accounts[0];
  assert.deepEqual(gate("GET /api/residents", null, null), { status: 401, error: "Please sign in." });
  assert.equal(gate("POST /api/login", null, null), null);
  // A temporary password must be changed before anything else.
  assert.equal(gate("GET /api/residents", whoOf(jo, staff), jo).status, 403);
  assert.equal(gate("POST /api/password", whoOf(jo, staff), jo), null);
  changePassword(jo, "temporary-123", "my-own-password");
  assert.equal(jo.mustChange, false);
  const who = whoOf(jo, staff);
  assert.deepEqual(who, { role: "worker", name: "Jo Bloggs" }); // the role is from the staff list, not the browser
  assert.equal(gate("GET /api/residents", who, jo), null);
  assert.equal(gate("POST /api/staff", who, jo).status, 403);
  assert.equal(gate("POST /api/account", who, jo).status, 403);
  assert.equal(gate("POST /api/staff", { role: "admin", name: "Ann Admin" }, { mustChange: false }), null);
});

test("accounts: on the staff list, unique usernames, 10+ character passwords", () => {
  const accounts = setup();
  assert.throws(() => setAccount(accounts, staff, { name: "Stranger", username: "stranger", password: "long-enough-1" }), /not on the staff list/);
  assert.throws(() => setAccount(accounts, staff, { name: "Ann Admin", username: "jo.bloggs", password: "long-enough-1" }), /taken/);
  assert.throws(() => setAccount(accounts, staff, { name: "Ann Admin", username: "ann", password: "short" }), /10 characters/);
  assert.throws(() => changePassword(accounts[0], "wrong", "my-own-password"), /current password/);
  for (let i = 0; i < 3; i++) assert.throws(() => changePassword(accounts[0], "wrong", "my-own-password"), /current password/);
  assert.throws(() => changePassword(accounts[0], "wrong", "my-own-password"), /Too many wrong passwords/);
  assert.throws(() => changePassword(accounts[0], "wrong", "my-own-password"), (e) => e.status === 423); // locked, like signing in
  assert.equal(accounts[0].mustChange, true);
});

test("an admin reset makes a one-time temporary password: the old one stops working and a new one must be chosen", () => {
  const accounts = setup(), jo = accounts[0];
  changePassword(jo, "temporary-123", "my-own-password");
  const { temp } = accountOp(jo, { op: "reset" });
  assert.match(temp, /^[a-z2-9]{4}-[a-z2-9]{4}-[a-z2-9]{4}$/);
  assert.ok(!JSON.stringify(jo).includes(temp)); // only the hash is kept
  assert.throws(() => login(accounts, "jo.bloggs", "my-own-password"), /do not match/);
  assert.equal(login(accounts, "jo.bloggs", temp).mustChange, true);
  assert.equal(gate("GET /api/residents", whoOf(jo, staff), jo).status, 403); // nothing else works until they choose their own
  assert.notEqual(accountOp(jo, { op: "reset" }).temp, temp);
});

test("locked by an admin: no sign-in until unlocked; turned off (left): nobody, so open sessions stop too", () => {
  const accounts = setup(), jo = accounts[0];
  accountOp(jo, { op: "lock" });
  assert.equal(statusOf(jo, staff[1]), "locked");
  assert.throws(() => login(accounts, "jo.bloggs", "temporary-123"), (e) => e.status === 423 && /locked by an admin/.test(e.message));
  assert.throws(() => login(accounts, "jo.bloggs", "a guess"), (e) => e.status === 401); // a stranger isn't told it is a real account
  accountOp(jo, { op: "unlock" });
  assert.equal(login(accounts, "jo.bloggs", "temporary-123").name, "Jo Bloggs");
  const left = [staff[0], { ...staff[1], disabled: { by: "Ann Admin", at: "2026-12-11" } }];
  assert.equal(whoOf(jo, left), null);
  assert.equal(gate("GET /api/me", whoOf(jo, left), jo).status, 401);
  assert.equal(statusOf(jo, left[1]), "disabled");
  assert.throws(() => accountOp(undefined, { op: "reset" }), /no sign-in/);
  assert.throws(() => accountOp(jo, { op: "username", username: "jo.bloggs" }), /already/);
  assert.equal(accountOp(jo, { op: "username", username: "jo.b" }).from, "jo.bloggs");
});

test("a stranger's wrong guesses lock the account for them, not for a phone the person already signs in on", async () => {
  const { rememberDevice, deviceCookie } = await import("./auth.js");
  const a = { username: "jo", hash: hashPassword("right password") }, t = Date.now(), dev = rememberDevice(a);
  assert.ok(!JSON.stringify(a.devices).includes(dev)); // only a hash is kept
  for (let i = 0; i < 5; i++) assert.throws(() => login([a], "jo", "guess", t));
  assert.throws(() => login([a], "jo", "right password", t), /locked/); // the stranger, or a new phone
  assert.throws(() => login([a], "jo", "right password", t, "made-up-cookie"), /locked/);
  assert.equal(login([a], "jo", "right password", t, dev), a);
  rememberDevice(a, dev);
  const b = { username: "sam", hash: hashPassword("right password") }, own = rememberDevice(b); // the known phone still gets only 5 tries
  for (let i = 0; i < 5; i++) assert.throws(() => login([b], "sam", "guess", t, own));
  assert.throws(() => login([b], "sam", "right password", t, own), /locked/);
  assert.match(deviceCookie("x", true), /HttpOnly; SameSite=Strict; Path=\/api\/login;.*Secure$/);
});
