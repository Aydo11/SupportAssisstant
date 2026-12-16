// Staff layers (admin > managers > workers) and who is each tenant's key worker.
// Changes are appended to a log with who and when; the current picture is the latest entry.
const bad = (message) => { throw Object.assign(new Error(message), { status: 400 }); };
const str = (v, max = 60) => String(v ?? "").trim().slice(0, max);
// Everyone who signs in has a row here; their role decides what they can do.
export const STAFF_ROLES = ["worker", "manager", "admin", "auditor", "agent", "rsl"];

// First run: everyone named as a key worker becomes a worker with no manager yet.
export const seedStaff = (residents) => [...new Set(residents.map((r) => r.worker).filter(Boolean))].map((name) => ({ name, role: "worker", manager: "" }));

// Who can hold a caseload: a support worker or manager whose sign-in is on.
export const canHold = (s) => !!s && !s.disabled && ["worker", "manager"].includes(s.role);
const same = (a, b) => String(a ?? "").trim().replace(/\s+/g, " ").toLowerCase() === String(b ?? "").trim().replace(/\s+/g, " ").toLowerCase();
// A staff member by name or username, ignoring case and extra spaces (accounts: [{ username, name }]).
export const findStaff = (staff, name, accounts = []) => {
  if (!String(name ?? "").trim()) return null;
  const byUser = accounts.find((a) => same(a.username, name))?.name;
  return staff.find((s) => same(s.name, name)) ?? staff.find((s) => byUser && s.name === byUser) ?? null;
};
// The name the tenant's record points at: the latest assignment, else the name on their record.
export const namedWorker = (r, history) => String(history?.at(-1)?.worker ?? r.worker ?? "").trim();
// The one answer to "who is this tenant's key worker": that name, spelled as on the staff list (so "jo bloggs" shows as "Jo Bloggs").
// Someone not on the list, archived or not able to hold a caseload gives "": the tenant shows under "No key worker" instead of being hidden.
export const keyWorkerOf = (r, history, staff = []) => {
  const s = findStaff(staff, namedWorker(r, history));
  return canHold(s) ? s.name : "";
};
// The key worker picker: only people who can hold a caseload, never free text (the server checks again).
export const holders = (staff) => staff.filter(canHold).map((s) => s.name).sort();
const escH = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const workerSelect = (id, people, value = "", attrs = "") => `<select id="${id}" ${attrs} required><option value="">Pick someone</option>${people.map((n) => `<option${n === value ? " selected" : ""}>${escH(n)}</option>`).join("")}</select>`;
// Why a tenant has no key worker, in plain words ("" when there is no name at all).
export const whyNone = (was, staff = []) => {
  const s = was && findStaff(staff, was);
  return !was ? "" : !s ? `'${was}' isn't on the staff list` : s.disabled ? `${s.name} has left` : `${s.name} can't hold a caseload`;
};
// How a key worker's name is shown everywhere: no key worker says so, and why (workerWhy, from whyNone).
export const workerLabel = (r) => (r.worker ? r.worker : r.workerWhy ? `No key worker yet (${r.workerWhy})` : "No key worker yet");

// Everyone below this person, at any depth.
export function teamUnder(staff, name) {
  const out = new Set(), walk = (m) => staff.filter((s) => s.manager === m && !out.has(s.name)).forEach((s) => { out.add(s.name); walk(s.name); });
  walk(name);
  return out;
}

// Details on a staff member's profile, beside name, role and manager. Admins edit them; managers read their team's.
export const PROFILE = { jobTitle: ["Job title", 80], phone: ["Phone", 30], email: ["Work email", 120], startDate: ["Start date", 10], notes: ["Notes", 1000] };

// Add or change a staff member. Admins only (checked by the caller). Fields not sent are kept as they were.
export function staffOp(staff, log, b, by, now = new Date().toISOString()) {
  const name = str(b.name), role = STAFF_ROLES.includes(b.role) ? b.role : "", manager = str(b.manager);
  if (!name) bad("Add the staff member's name.");
  if (!role) bad("Pick a role from the list.");
  if (manager && !staff.some((s) => s.name === manager)) bad(`${manager} is not on the staff list.`);
  if (manager === name || (manager && teamUnder(staff, name).has(manager))) bad("Someone cannot report to themselves or to someone in their own team.");
  // A managing agent's organisation decides which properties (and so which tenants) they see.
  const org = role === "agent" ? str(b.org, 80) : "";
  if (role === "agent" && !org) bad("Add the managing agent's organisation, as named on the properties.");
  const i = staff.findIndex((s) => s.name === name), old = staff[i] ?? {}, extra = {};
  for (const [k, [, max]] of Object.entries(PROFILE)) { const v = k in b ? str(b[k], max) : old[k]; if (v) extra[k] = v; }
  if (extra.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(extra.email)) bad("That work email does not look right.");
  if (extra.startDate && !/^\d{4}-\d{2}-\d{2}$/.test(extra.startDate)) bad("Give the start date as a date.");
  // Their own number of tenants, if different from the team target (blank = use the team target).
  const caseload = "caseload" in b ? (String(b.caseload ?? "").trim() === "" ? null : Number(b.caseload)) : old.caseload ?? null;
  if (caseload !== null && (!Number.isInteger(caseload) || caseload < 1 || caseload > 200)) bad("Tenants for this person: give a whole number from 1 to 200, or leave it blank to use the team target.");
  const row = { name, role, manager, ...(org && { org }), ...extra, ...(caseload !== null && { caseload }), ...(old.disabled && { disabled: old.disabled }) };
  if (i < 0) staff.push(row); else staff[i] = row;
  const changed = i < 0 ? ["added"] : ["role", "manager", "org", "caseload", ...Object.keys(PROFILE)].filter((k) => (old[k] ?? "") !== (row[k] ?? ""));
  log.push({ kind: "staff", name, role, manager, ...(org && { org }), changed, by, at: now });
  return row;
}

// Someone leaves: their sign-in is turned off (whoOf, so every open session stops too). Their record and history stay.
// Their tenants show under "No key worker" straight away (keyWorkerOf). Anyone who reports to them needs a new manager first.
export function disableOp(staff, log, b, by, tenants, now = new Date().toISOString()) {
  const row = staff.find((s) => s.name === str(b.name));
  if (!row) bad("Pick someone on the staff list.");
  if (b.op === "enable") { delete row.disabled; log.push({ kind: "account", op: "enable", name: row.name, by, at: now }); return row; }
  if (row.name === by) bad("You cannot turn off your own sign-in.");
  const team = staff.filter((s) => s.manager === row.name && !s.disabled).length;
  if (team) bad(`${team} ${team === 1 ? "person reports" : "people report"} to ${row.name}. Give them a new manager first.`);
  row.disabled = { by, at: now, reason: str(b.reason, 200) };
  log.push({ kind: "account", op: "disable", name: row.name, reason: row.disabled.reason, ...(tenants > 0 && { tenants }), by, at: now });
  return row;
}

// Give a tenant a key worker (a support worker or manager). Admins and auditors can pick anyone of those; a manager only people in their own team (or themselves).
export function assignOp(staff, history, b, who, residentWorker, now = new Date().toISOString()) {
  const worker = str(b.worker);
  const row = staff.find((s) => s.name === worker);
  if (!row) bad("Pick someone on the staff list.");
  if (row.disabled) bad(`${worker}'s sign-in is turned off (they have left), so they cannot be a key worker.`);
  if (!["worker", "manager"].includes(row.role)) bad(`${worker} is not a support worker or manager, so cannot be a key worker.`);
  if (who.role === "manager") {
    const team = teamUnder(staff, who.name);
    if (worker !== who.name && !team.has(worker)) bad(`${worker} is not in your team.`);
    if (residentWorker && residentWorker !== who.name && !team.has(residentWorker)) bad("This tenant is not in your team.");
  } else if (!["admin", "auditor"].includes(who.role)) bad("Only an admin, auditor or manager can assign tenants.");
  if (worker === residentWorker) bad(`${worker} is already the key worker.`);
  const e = { worker, from: residentWorker ?? "", reason: str(b.reason, 200), by: who.name, at: now };
  history.push(e);
  return e;
}
