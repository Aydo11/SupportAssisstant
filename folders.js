// "Our folders" on the Residents page: named groups of properties and residents, shared by the whole organisation.
// Managers and admins make, rename and delete them and choose what goes in; everyone else who sees residents just uses them.
// A folder only holds ids: deleting one, or taking something out, never touches a resident or a property. Pure: server.js stores the list.
const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };
export const FOLDER_EDITORS = ["manager", "admin"];
export const MAX_FOLDERS = 100, MAX_IN_FOLDER = 2000;

// Is this row (a caseload row: id, propertyId) in the folder? A property in the folder brings in everyone living there.
export const inFolder = (f, x) => !!f && (f.props.includes(x.propertyId) || f.people.includes(x.id));

const ids = (v) => (Array.isArray(v) ? [...new Set(v.map(String).filter(Boolean))] : []);
const nameOf = (b) => {
  const name = String(b.name ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
  if (!name) fail("Give the folder a name, e.g. Ladywood houses.");
  return name;
};

// list: the organisation's folders. b.op: create | rename | delete | add | remove. me: { name, role }.
// add/remove: props (property ids) and people (resident ids). Returns the new list; the old one is never changed.
export function folderOp(list, b, me, { now = new Date().toISOString(), newId = () => `f${Date.now().toString(36)}` } = {}) {
  if (!FOLDER_EDITORS.includes(me?.role)) fail("Only a manager or an admin can change folders.", 403);
  const clash = (name, id) => list.some((f) => f.id !== id && f.name.toLowerCase() === name.toLowerCase()) && fail(`There is already a folder called ${name}.`);
  if (b.op === "create") {
    if (list.length >= MAX_FOLDERS) fail(`There are ${MAX_FOLDERS} folders already. Delete one first.`);
    const name = nameOf(b);
    clash(name);
    return [...list, { id: newId(), name, props: ids(b.props), people: ids(b.people), by: me.name, at: now }];
  }
  const f = list.find((x) => x.id === b.id) ?? fail("That folder is not there any more.", 404);
  if (b.op === "delete") return list.filter((x) => x !== f);
  let next;
  if (b.op === "rename") { const name = nameOf(b); clash(name, f.id); next = { ...f, name }; }
  else if (b.op === "add") next = { ...f, props: [...new Set([...f.props, ...ids(b.props)])], people: [...new Set([...f.people, ...ids(b.people)])] };
  else if (b.op === "remove") { const p = new Set(ids(b.props)), q = new Set(ids(b.people)); next = { ...f, props: f.props.filter((x) => !p.has(x)), people: f.people.filter((x) => !q.has(x)) }; }
  else fail("Make, rename, fill or delete a folder.");
  if (next.props.length + next.people.length > MAX_IN_FOLDER) fail(`A folder holds up to ${MAX_IN_FOLDER} properties and residents.`);
  return list.map((x) => (x === f ? { ...next, changedBy: me.name, at: now } : x));
}

// What the page shows: each folder with how many of this person's current residents are in it.
// Only those who can change folders get what is in them (ids of people they may not see); the rest get the name and count.
export const folderList = (list, rows, me) => list.map((f) => {
  const count = rows.filter((x) => !x.archived && inFolder(f, x)).length;
  return FOLDER_EDITORS.includes(me?.role) ? { ...f, count } : { id: f.id, name: f.name, by: f.by, count };
});
