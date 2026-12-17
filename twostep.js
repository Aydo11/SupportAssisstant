// Two-step sign-in: a 6-digit code from an authenticator app (TOTP, RFC 6238: HMAC-SHA1, 30 seconds, 6 digits) after the password.
// Node built-ins only. The app's secret is kept encrypted (AES-256-GCM); backup codes are kept hashed.
import { createHmac, createHash, createCipheriv, createDecipheriv, randomBytes, timingSafeEqual } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { MAX_FAILS, LOCK_MS } from "./auth.js";
import { qrSvg } from "./qr.js";

const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };
const ukTime = (ms) => new Date(ms).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" });
export const STEP_MS = 30e3;

// The code for one 30-second step. digits: 8 only for the RFC's test vectors.
export function totp(key, step, digits = 6) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const h = createHmac("sha1", key).update(msg).digest(), o = h[19] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 10 ** digits).padStart(digits, "0");
}

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export const base32 = (buf) => { let bits = "", out = ""; for (const b of buf) bits += b.toString(2).padStart(8, "0"); for (let i = 0; i < bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5).padEnd(5, "0"), 2)]; return out; };
export const unbase32 = (s) => { const bits = [...String(s).toUpperCase().replace(/[^A-Z2-7]/g, "")].map((c) => B32.indexOf(c).toString(2).padStart(5, "0")).join(""); return Buffer.from((bits.match(/.{8}/g) ?? []).map((x) => parseInt(x, 2))); };

// The encryption key: PATHWAY_KEY from the environment (deploy/setup.sh makes one in pathway.env).
// Without it, a random key is made once in the data folder, so a laptop or demo still works.
export function secretKey(dir, env = process.env.PATHWAY_KEY) {
  if (env) return createHash("sha256").update(String(env)).digest();
  const file = join(dir, "twostep.key");
  if (!existsSync(file)) writeFileSync(file, randomBytes(32).toString("hex"), { mode: 0o600 });
  return createHash("sha256").update(readFileSync(file, "utf8").trim()).digest();
}
export const seal = (key, buf) => { const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key, iv), ct = Buffer.concat([c.update(buf), c.final()]); return `v1:${iv.toString("base64")}:${c.getAuthTag().toString("base64")}:${ct.toString("base64")}`; };
export function unseal(key, sealed) {
  const [v, iv, tag, ct] = String(sealed ?? "").split(":");
  try { if (v !== "v1") throw 0; const d = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64")); d.setAuthTag(Buffer.from(tag, "base64")); return Buffer.concat([d.update(Buffer.from(ct, "base64")), d.final()]); }
  catch { fail("Pathway can't check two-step codes for this account: its key has changed. Ask an admin to reset your two-step sign-in.", 500); }
}

// Backup codes: 10 letters and numbers, easy to read (no 0/o, 1/l/i), about 49 bits each. Stored as SHA-256 hashes only.
const EASY = "abcdefghjkmnpqrstuvwxyz23456789";
const plain = (c) => String(c ?? "").toLowerCase().replace(/[\s-]/g, "");
const hashCode = (c) => createHash("sha256").update(plain(c)).digest("hex");
export const newBackupCodes = () => Array.from({ length: 10 }, () => [...randomBytes(10)].map((b) => EASY[b % EASY.length]).join("").replace(/^(.{5})/, "$1-"));

// Who must use it. policy: "optional", "managers" (managers and admins) or "everyone".
export const POLICIES = [["optional", "Optional: each person chooses"], ["managers", "Required for managers and admins"], ["everyone", "Required for everyone"]];
// Off (optional) by default, demo or real: nobody is made to set it up until an admin chooses a rule in Settings.
export const policyOf = (settings) => (POLICIES.some(([k]) => k === settings?.twoStep) ? settings.twoStep : "optional");
export const required = (role, policy) => policy === "everyone" || (policy === "managers" && ["manager", "admin"].includes(role));

// Starts setting up (or setting up again on a new phone): a new secret, kept aside until a code from it is typed.
export function startSetup(account, key, issuer = "Pathway") {
  const secret = randomBytes(20), text = base32(secret);
  account.totpNew = seal(key, secret);
  const uri = `otpauth://totp/${encodeURIComponent(`${issuer}:${account.username}`)}?secret=${text}&issuer=${encodeURIComponent(issuer)}`;
  return { key: text.replace(/(.{4})(?=.)/g, "$1 "), uri, qr: qrSvg(uri, "QR code for your authenticator app") };
}

// Which time step a 6-digit code belongs to: this one or one either side (a phone clock can be a little out). Never one already used.
function stepOf(secret, code, after, now) {
  const at = Math.floor(now / STEP_MS);
  for (const s of [at - 1, at, at + 1]) if (s > after && timingSafeEqual(Buffer.from(totp(secret, s)), Buffer.from(code))) return s;
  return null;
}

// Checks a code for an account, counting wrong ones towards the sign-in lockout (auth.js: 5 wrong tries lock it for 15 minutes).
// setup: the code is for the new secret being set up. Returns "app" or "backup"; the account is changed (step used, backup code gone).
export function useCode(account, code, key, now = Date.now(), setup = false) {
  const a = account;
  if (a.locked) fail("This account is locked by an admin. Ask an admin to unlock it.", 423);
  const locked = () => fail(`This account is locked after ${MAX_FAILS} wrong tries. Try again after ${ukTime(a.lockedUntil)}, or ask an admin.`, 423);
  if (a.lockedUntil > now) locked();
  const c = plain(code);
  let how = null;
  if (/^\d{6}$/.test(c)) {
    const s = stepOf(unseal(key, setup ? a.totpNew : a.totp), c, setup ? -1 : a.totpStep ?? -1, now);
    if (s !== null) { a.totpStep = s; how = "app"; }
  } else if (!setup && c.length === 10) {
    const i = (a.backups ?? []).indexOf(hashCode(c));
    if (i >= 0) { a.backups.splice(i, 1); how = "backup"; }
  }
  if (how) { a.fails = 0; a.lockedUntil = 0; return how; }
  a.fails = (a.fails || 0) + 1;
  if (a.fails >= MAX_FAILS) { a.fails = 0; a.lockedUntil = now + LOCK_MS; locked(); }
  const left = MAX_FAILS - a.fails;
  fail(`That code is not right. Type the newest code from your app.${left <= 2 ? ` After ${left} more wrong ${left === 1 ? "try" : "tries"}, the account locks for 15 minutes.` : ""}`, 401);
}

// A right code for the new secret turns two-step on. Returns the backup codes: shown once, then kept only as hashes.
export function confirmSetup(account, code, key, now = Date.now()) {
  if (!account.totpNew) fail("Start setting up two-step sign-in first.");
  useCode(account, code, key, now, true);
  const codes = newBackupCodes();
  Object.assign(account, { totp: account.totpNew, backups: codes.map(hashCode), twoStepRedo: false });
  delete account.totpNew;
  return codes;
}

// Turned off by the person, or reset by an admin (redo: they must set it up again at their next sign-in).
export function clearTwoStep(account, redo = false) {
  for (const k of ["totp", "totpNew", "totpStep", "backups"]) delete account[k];
  account.twoStepRedo = redo;
}
