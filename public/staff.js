// Staff layers (admin > managers > workers) and who is each tenant's key worker.
// Changes are appended to a log with who and when; the current picture is the latest entry.
const bad = (message) => { throw Object.assign(new Error(message), { status: 400 }); };
const str = (v, max = 60) => String(v ?? "").trim().slice(0, max);
// Everyone who signs in has a row here; their role decides what they can do.
export const STAFF_ROLES = ["worker", "manager", "admin", "auditor", "agent", "rsl"];

// First run: everyone named as a key worker becomes a worker with no manager yet.
export const seedStaff = (residents) => [...new Set(residents.map((r) => r.worker).filter(Boolean))].map((name) => ({ name, role: "worker", manager: "" }));

// The one answer to "who is this tenant's key worker": the latest assignment, else the name on their record,
// spelled as on the staff list (so "jo bloggs" shows as "Jo Bloggs"). A name not on the list is returned as typed.
export const keyWorkerOf = (r, history, staff = []) => {
  const name = String(history?.at(-1)?.worker ?? r.worker ?? "").trim();
  return staff.find((s) => s.name.toLowerCase() === name.toLowerCase())?.name ?? name;
};
// How a key worker's name is shown everywhere: a name missing from the staff list says so.
export const workerLabel = (r) => (r.worker ? `${r.worker}${r.workerOffList ? " (not on staff list)" : ""}` : "none assigned");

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
  const row = { name, role, manager, ...(org && { org }), ...extra, ...(old.disabled && { disabled: old.disabled }) };
  if (i < 0) staff.push(row); else staff[i] = row;
  const changed = i < 0 ? ["added"] : ["role", "manager", "org", ...Object.keys(PROFILE)].filter((k) => (old[k] ?? "") !== (row[k] ?? ""));
  log.push({ kind: "staff", name, role, manager, ...(org && { org }), changed, by, at: now });
  return row;
}

// Someone leaves: their sign-in is turned off (whoOf, so every open session stops too). Their record and history stay.
// Their tenants must go to someone else first, and anyone who reports to them needs a new manager.
export function disableOp(staff, log, b, by, tenants, now = new Date().toISOString()) {
  const row = staff.find((s) => s.name === str(b.name));
  if (!row) bad("Pick someone on the staff list.");
  if (b.op === "enable") { delete row.disabled; log.push({ kind: "account", op: "enable", name: row.name, by, at: now }); return row; }
  if (row.name === by) bad("You cannot turn off your own sign-in.");
  if (tenants > 0) bad(`${row.name} is still key worker for ${tenants} tenant${tenants === 1 ? "" : "s"}. Move them to someone else first.`);
  const team = staff.filter((s) => s.manager === row.name && !s.disabled).length;
  if (team) bad(`${team} ${team === 1 ? "person reports" : "people report"} to ${row.name}. Give them a new manager first.`);
  row.disabled = { by, at: now, reason: str(b.reason, 200) };
  log.push({ kind: "account", op: "disable", name: row.name, reason: row.disabled.reason, by, at: now });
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
