// Sign-in: accounts with scrypt password hashes, cookie sessions and lockout. Node built-ins only; pure apart from crypto.
import { scryptSync, randomBytes, timingSafeEqual } from "node:crypto";
import { cleanWho } from "./public/aicore.js";

export const SESSION_MS = 12 * 36e5, LOCK_MS = 15 * 6e4, MAX_FAILS = 5;
const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };
const ukTime = (ms) => new Date(ms).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" });

// Stored as scrypt$salt$hash (hex). The plain password is never kept.
export const hashPassword = (pw, salt = randomBytes(16)) => `scrypt$${salt.toString("hex")}$${scryptSync(String(pw), salt, 64).toString("hex")}`;
export function verifyPassword(pw, stored) {
  const [kind, salt, hash] = String(stored ?? "").split("$"), want = Buffer.from(hash ?? "", "hex");
  if (kind !== "scrypt" || !salt || want.length !== 64) return false;
  return timingSafeEqual(want, scryptSync(String(pw), Buffer.from(salt, "hex"), 64));
}
export const passwordProblem = (pw) => (String(pw ?? "").length < 10 ? "Use at least 10 characters for the password." : "");

const WRONG = "That username and password do not match.";
// Five wrong passwords in a row lock the account for 15 minutes. A right password clears the count.
export function login(accounts, username, password, now = Date.now()) {
  const a = accounts.find((x) => x.username === String(username ?? "").trim().toLowerCase());
  if (!a) { hashPassword(password); fail(WRONG, 401); } // same work as a real check, so timing does not reveal which usernames exist
  if (a.locked) { hashPassword(password); fail("This account is locked by an admin. Ask an admin to unlock it.", 423); }
  const locked = () => fail(`This account is locked after ${MAX_FAILS} wrong passwords. Try again after ${ukTime(a.lockedUntil)}, or ask an admin to reset it.`, 423);
  if (a.lockedUntil > now) locked();
  if (!verifyPassword(password, a.hash)) {
    a.fails = (a.fails || 0) + 1;
    if (a.fails >= MAX_FAILS) { a.fails = 0; a.lockedUntil = now + LOCK_MS; locked(); }
    const left = MAX_FAILS - a.fails;
    fail(left <= 2 ? `${WRONG} After ${left} more wrong ${left === 1 ? "try" : "tries"}, the account locks for 15 minutes.` : WRONG, 401);
  }
  if (!a.totp) a.fails = 0; // with two-step on, only a right code clears the count (twostep.js), so a known password can't reset code guesses
  a.lockedUntil = 0;
  return a;
}

// shortcut: sessions live in memory, so restarting the server signs everyone out; store them (hashed) once there is a database.
export const newSession = (sessions, username, now = Date.now()) => { const token = randomBytes(32).toString("base64url"); sessions.set(token, { username, exp: now + SESSION_MS }); return token; };
export const tokenFrom = (cookieHeader) => /(?:^|;\s*)sid=([\w-]+)/.exec(cookieHeader ?? "")?.[1] ?? "";
export function sessionFor(sessions, cookieHeader, now = Date.now()) {
  const token = tokenFrom(cookieHeader), s = token && sessions.get(token);
  if (!s) return null;
  if (s.exp <= now) { sessions.delete(token); return null; }
  return { token, ...s };
}
export const endSessions = (sessions, username) => { for (const [t, s] of sessions) if (s.username === username) sessions.delete(t); };
// shortcut: no Secure flag, so it works on http://localhost; add "; Secure" when served over HTTPS.
// secure: the page came over HTTPS (through Caddy on the server), so the browser must never send the cookie over plain http. Local dev stays http.
export const sessionCookie = (token, ms = SESSION_MS, secure = false) => `sid=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${Math.floor(ms / 1000)}${secure ? "; Secure" : ""}`;

// Who someone is comes from their account; what they can do comes from their row on the staff list.
// Someone whose sign-in is turned off (they left) is nobody, so every session of theirs stops working at once.
export const whoOf = (account, staff) => { const row = account && staff.find((s) => s.name === account.name); return row && !row.disabled ? cleanWho({ role: row.role, name: row.name }) : null; };

const OPEN = new Set(["POST /api/login", "GET /api/setup", "POST /api/setup", "POST /api/login/code", "POST /api/twostep/start", "POST /api/twostep/confirm"]); // setup: only until the first admin exists (server.js). twostep: with a sign-in ticket or a session
const BEFORE_NEW_PASSWORD = new Set(["GET /api/me", "POST /api/password", "POST /api/logout"]);
const ADMIN_ONLY = new Set(["POST /api/staff", "POST /api/account"]);
// Checked before every API request. Returns null to let it through, or the refusal.
export function gate(route, who, account) {
  if (OPEN.has(route)) return null;
  if (!who) return { status: 401, error: "Please sign in." };
  if (account.mustChange && !BEFORE_NEW_PASSWORD.has(route)) return { status: 403, error: "Choose your own password first." };
  if (ADMIN_ONLY.has(route) && who.role !== "admin") return { status: 403, error: "Only an admin can do this." };
  return null;
}

// A one-time temporary password, easy to read out: no 0/o, 1/l/i. 12 characters in groups of 4 (about 59 bits).
const EASY = "abcdefghjkmnpqrstuvwxyz23456789";
export const tempPassword = () => [...randomBytes(12)].map((b) => EASY[b % EASY.length]).join("").replace(/(.{4})(?=.)/g, "$1-");
export const usernameProblem = (accounts, username, name) => {
  if (!/^[a-z0-9._-]{3,40}$/.test(username)) fail("Usernames are 3 to 40 letters, numbers, dots, dashes or underscores.");
  if (accounts.some((a) => a.username === username && a.name !== name)) fail(`The username ${username} is taken.`);
};

// An admin gives a staff member a username and a temporary password; they must change it when they first sign in.
export function setAccount(accounts, staff, b) {
  const name = String(b.name ?? "").trim(), username = String(b.username ?? "").trim().toLowerCase();
  if (!staff.some((s) => s.name === name)) fail(`${name || "That person"} is not on the staff list.`);
  usernameProblem(accounts, username, name);
  const problem = passwordProblem(b.password);
  if (problem) fail(problem);
  const row = { username, name, hash: hashPassword(b.password), mustChange: true, fails: 0, lockedUntil: 0 }, i = accounts.findIndex((a) => a.name === name);
  if (i < 0) accounts.push(row); else accounts[i] = row;
  return row;
}

// Admin changes to someone's sign-in. reset returns the new temporary password: shown once to the admin, never stored.
// The old password stops working, and they must choose their own when they next sign in.
export function accountOp(account, b, accounts = []) {
  if (!account) fail("This person has no sign-in yet. Create one first.");
  if (b.op === "reset") { const temp = tempPassword(); Object.assign(account, { hash: hashPassword(temp), mustChange: true, fails: 0, lockedUntil: 0, demo: false }); return { temp }; }
  if (b.op === "lock") { account.locked = true; return {}; }
  if (b.op === "unlock") { Object.assign(account, { locked: false, fails: 0, lockedUntil: 0 }); return {}; }
  if (b.op === "username") {
    const username = String(b.username ?? "").trim().toLowerCase();
    if (username === account.username) fail(`${username} is already their username.`);
    usernameProblem(accounts, username, account.name);
    const from = account.username;
    account.username = username;
    return { from };
  }
  fail("Pick what to change.");
}
// Active, locked (by an admin, or after wrong passwords), turned off, or no sign-in. For lists and profiles.
export const statusOf = (account, row, now = Date.now()) => (row?.disabled ? "disabled" : !account ? "none" : account.locked || account.lockedUntil > now ? "locked" : "active");

export function changePassword(account, current, next) {
  if (!verifyPassword(current, account.hash)) fail("Your current password is not right.");
  const problem = passwordProblem(next);
  if (problem) fail(problem);
  if (next === current) fail("Pick a new password, not the one you have now.");
  Object.assign(account, { hash: hashPassword(next), mustChange: false, demo: false });
}
