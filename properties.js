// Properties as records, the room cap, and archiving tenants who move out. Pure: server.js saves, tests call these directly.
const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };
const line = (v, max, label, required) => {
  const s = String(v ?? "").trim();
  if (required && !s) fail(`${label} is required.`);
  if (s.length > max) fail(`${label} is too long (max ${max} characters).`);
  return s;
};
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "property";
const defaultRooms = (n) => Array.from({ length: n }, (_, i) => `Room ${i + 1}`);
export const roomOf = (r) => r.roomName ?? String(r.room ?? "").split(",")[0].trim();
export const MANAGERS = ["manager", "auditor", "admin"];
export const REASONS = { "moved-on": "Moved on", evicted: "Evicted", abandoned: "Abandoned", other: "Other" };

// One-off migration: residents who only have a property name get a property record and a link. Returns true if anything changed.
export function migrate(db, residents) {
  let changed = false;
  for (const r of residents) {
    if (db.links[r.id] && db.properties.some((p) => p.id === db.links[r.id])) continue;
    let p = db.properties.find((x) => x.name === r.property);
    if (!p) {
      const used = residents.filter((x) => x.property === r.property).map(roomOf);
      const n = Math.max(6, ...used.map((x) => +x.match(/^Room (\d+)$/)?.[1] || 0));
      const rooms = defaultRooms(n);
      for (const u of used) if (!rooms.includes(u)) rooms.push(u);
      p = { id: uniqueId(slug(r.property || "property"), db.properties), name: r.property || "No property", address: { lines: [r.property || "", "", ""], postcode: "" }, rooms, formSet: r.formSet ?? "" }; // formSet: whose form codes this property uses ("" = the organisation's default)
      db.properties.push(p);
    }
    db.links[r.id] = p.id;
    changed = true;
  }
  return changed;
}
const uniqueId = (base, list) => { let id = base; for (let i = 2; list.some((p) => p.id === id); i++) id = `${base}-${i}`; return id; };

// current: residents not archived. Occupancy only counts them.
export function occupancy(p, current) {
  const occupied = current.filter((r) => r.propertyId === p.id).map((r) => ({ room: roomOf(r), id: r.id, name: r.name }));
  return { occupied, free: p.rooms.filter((x) => !occupied.some((o) => o.room === x)) };
}
export const occupancyText = (p, current) => `${occupancy(p, current).occupied.length} of ${p.rooms.length} rooms`;

// The cap: never more current residents than rooms, never two in one room.
export function checkRoom(p, room, current) {
  const { occupied } = occupancy(p, current);
  if (occupied.length >= p.rooms.length) fail(`${p.name} is full (${occupied.length} of ${p.rooms.length} rooms).`);
  if (!p.rooms.includes(room)) fail(`Pick a room at ${p.name}.`);
  const who = occupied.find((o) => o.room === room);
  if (who) fail(`${room} at ${p.name} is taken by ${who.name}.`);
}

// Add (no existing) or edit a property. Room names: one per line, or blank for Room 1…N (keeping names already in use).
export function propertyFrom(b, list, current, existing = null) {
  const name = line(b.name, 80, "Name", true);
  if (list.some((p) => p !== existing && p.name.toLowerCase() === name.toLowerCase())) fail(`There is already a property called ${name}.`);
  const lines = [line(b.line1, 80, "Address line 1", true), line(b.line2, 80, "Address line 2"), line(b.town, 60, "Town or city")]; // line 1, line 2, town
  const postcode = line(b.postcode, 10, "Postcode").toUpperCase();
  const n = Number(b.rooms);
  if (!Number.isInteger(n) || n < 1 || n > 200) fail("Number of rooms must be a whole number from 1 to 200.");
  const named = String(b.roomNames ?? "").split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  let rooms;
  if (named.length) {
    if (named.length !== n) fail(`You named ${named.length} rooms but the number of rooms is ${n}. Make them match, or leave the names blank.`);
    if (new Set(named.map((x) => x.toLowerCase())).size !== named.length) fail("Two rooms have the same name.");
    if (named.some((x) => x.length > 40 || x.includes(","))) fail("Room names must be under 40 characters, without commas.");
    rooms = named;
  } else {
    rooms = (existing?.rooms ?? []).slice(0, n);
    for (let i = 1; rooms.length < n; i++) if (!rooms.includes(`Room ${i}`)) rooms.push(`Room ${i}`);
  }
  if (existing) {
    const { occupied } = occupancy(existing, current);
    if (n < occupied.length) fail(`${existing.name} has ${occupied.length} rooms occupied, so it needs at least ${occupied.length} rooms.`);
    const lost = occupied.find((o) => !rooms.includes(o.room));
    if (lost) fail(`${lost.room} is occupied by ${lost.name}, so it can't be removed or renamed.`);
  }
  // Who runs it: the RSL's figures roll up through the managing agent. Blank means "No managing agent set" (flagged to the RSL).
  const managingAgent = line(b.managingAgent, 80, "Managing agent"), provider = line(b.provider, 80, "Provider or scheme");
  const formSet = String(b.formSet ?? existing?.formSet ?? "").slice(0, 30);
  return { id: existing?.id ?? uniqueId(slug(name), list), name, address: { lines, postcode }, rooms, managingAgent, provider, formSet };
}

// Demo only: fictional managing agents for properties that have none yet. Returns true if anything changed.
export const DEMO_AGENTS = [["Northgate Support Partners", "Northgate Move-On Scheme"], ["Riverside Housing Services", "Riverside Supported Living"]];
export function seedAgents(properties) {
  const todo = properties.filter((p) => p.managingAgent === undefined);
  todo.forEach((p, i) => Object.assign(p, { managingAgent: DEMO_AGENTS[i % 2][0], provider: DEMO_AGENTS[i % 2][1] }));
  return todo.length > 0;
}

const checkRole = (role, what) => { if (!MANAGERS.includes(role)) fail(`Only managers, auditors and admins can ${what}.`, 403); };

// s: the resident's saved state. Nothing in their file changes: only s.archived is set, and the log grows.
export function archive(s, r, b, today) {
  checkRole(b.role, "archive a tenant");
  if (s.archived) fail(`${r.name} is already archived.`);
  const date = String(b.date ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) fail("Give the move-out date.");
  if (date > today) fail("The move-out date cannot be in the future.");
  if (date < r.moveIn) fail("The move-out date is before they moved in.");
  if (!REASONS[b.reason]) fail("Pick a reason: moved on, evicted, abandoned or other.");
  if (b.reason === "other" && !String(b.note ?? "").trim()) fail("Add a line saying why: it's needed when the reason is Other.");
  const note = line(b.note, 200, "Note"), by = line(b.by, 80, "Your name", true);
  const at = new Date().toISOString();
  s.archived = { date, reason: b.reason, note, by, at };
  (s.archiveLog ??= []).push({ action: "archived", date, reason: b.reason, note, by, role: b.role, at });
}

export function unarchive(s, r, p, current, b) {
  checkRole(b.role, "unarchive a tenant");
  if (!s.archived) fail(`${r.name} is not archived.`);
  const reason = line(b.reason, 200, "Reason", true), by = line(b.by, 80, "Your name", true);
  const room = roomOf(r);
  if (!p || !p.rooms.includes(room)) fail(`${room} no longer exists at ${p?.name ?? "their property"}. They can't be unarchived into it.`);
  const who = occupancy(p, current).occupied.find((o) => o.room === room);
  if (who) fail(`${room} at ${p.name} is taken by ${who.name}. Free the room first.`);
  delete s.archived;
  s.archiveLog.push({ action: "unarchived", reason, by, role: b.role, at: new Date().toISOString() });
}
