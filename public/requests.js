// Record requests: a council or RSL asks for some tenants' records by a date. Shared by the server and the app. Pure.
// A request and every change to it are new entries (append-only); nothing is edited or removed. The state comes from the events.
import { isForm } from "./filemeta.js";

export const REQUESTERS = ["Birmingham City Council HB", "Concept", "Dawson", "Reliance", "Windrush", "Other"];
export const WANTS = { notes: "Support notes", risk: "Risk assessment", plan: "Support plan", licence: "Licence", proofs: "Proofs", full: "Full file" };
// Where each thing lives in the tenant's file, for the "Open" link on the checklist.
export const WANT_TAB = { notes: "sessions", risk: "actions", plan: "actions", licence: "files", proofs: "files", full: "sessions" };
export const HOW_SENT = ["Email", "Secure portal", "Post", "By hand"];
export const SOON_DAYS = 2;
const SHORT = { "Birmingham City Council HB": "Birmingham CC" };

const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d ?? "");
const line = (x, n) => String(x ?? "").trim().slice(0, n);
const fail = (message) => { throw Object.assign(new Error(message), { status: 400 }); };
const addDays = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const daysFrom = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);

// A new request. canSee(id): may this person raise one for that tenant (admins: all; managers: their team).
export function raiseRequest(b, { by, canSee, today, n, at = new Date().toISOString() }) {
  const from = REQUESTERS.includes(b.from) ? b.from : fail("Choose who asked for the records.");
  const fromName = line(b.fromName, 100), ids = [...new Set(Array.isArray(b.residentIds) ? b.residentIds : [])];
  if (from === "Other" && !fromName) fail("Say who asked for the records.");
  if (!ids.length) fail("Tick at least one tenant.");
  if (ids.some((id) => !canSee(id))) fail("One of the tenants is not in your team.");
  if (!isDate(b.requestDate) || b.requestDate > today) fail("Give the date they asked (today or before).");
  if (!isDate(b.due) || b.due < b.requestDate) fail("Give the due date (on or after the request date).");
  const wants = Object.keys(WANTS).filter((k) => (b.wants ?? []).includes(k));
  if (!wants.length) fail("Tick what they want.");
  const id = `RQ-${String(n).padStart(3, "0")}`;
  // Each batch has a name people can say out loud ("Birmingham CC request HB/77") as well as its ID.
  return { id, name: line(b.name, 80) || `${SHORT[from] ?? (fromName || from)} request ${line(b.ref, 60) || id}`, from, fromName, requestDate: b.requestDate, due: b.due, wants, ref: line(b.ref, 60), note: line(b.note, 500), residentIds: ids, by, at };
}

// A change on one tenant's part of a request (or the whole request, for withdraw). Checked against the current state.
// op: tick | untick | assign | submit | withdraw. Returns the event to append.
// keyWorker: the tenant's key worker (anyone else marking it ready says why); gaps: what is missing from the file, worked out by the server.
export function requestEvent(b, q, events, { by, role, staff = [], keyWorker = "", gaps = [], at = new Date().toISOString() }) {
  if (!q) fail("That request is not on file.");
  const id = b.id, s = tenantState(q, events, id);
  if (s.withdrawn) fail("This request was withdrawn. It is kept as it was.");
  if (b.op === "withdraw") {
    if (role !== "admin") fail("Only an admin can withdraw a request.");
    return { req: q.id, id: "", op: "withdraw", reason: line(b.reason, 300) || fail("Say why the request is withdrawn."), by, role, at };
  }
  const base = { req: q.id, id: q.residentIds.includes(id) ? id : fail("That tenant is not on this request."), op: b.op, by, role, at };
  if (s.submitted) fail("This was already submitted. Add anything new as a late entry on the file.");
  if (s.sent) fail("This has gone to the RSL. Add anything new as a late entry on the file.");
  if (b.op === "ready") {
    const items = q.wants.filter((k) => (b.items ?? []).includes(k)), missing = q.wants.filter((k) => !items.includes(k)), reason = line(b.reason, 300);
    if (missing.length) fail(`Tick everything they asked for first. Not ticked: ${missing.map((k) => WANTS[k]).join(", ")}.`);
    if (by !== keyWorker && !reason) fail(`You are not this tenant's key worker${keyWorker ? ` (${keyWorker} is)` : ""}. Say why you are marking it ready for them.`);
    return { ...base, items, reason, gaps: gaps.slice(0, 12) };
  }
  if (b.op === "tick" || b.op === "untick") {
    if (!q.wants.includes(b.item)) fail("That is not one of the things asked for.");
    return { ...base, item: b.item, link: b.op === "tick" ? line(b.link, 200) : "" };
  }
  if (b.op === "assign") {
    const name = line(b.name, 80);
    if (!staff.some((x) => x.name === name)) fail("Pick someone from the staff list.");
    return { ...base, name };
  }
  if (b.op === "submit") {
    if (!["manager", "auditor", "admin"].includes(role)) fail("Only a manager, auditor or admin can mark it submitted. Tick the items so they know it is ready.");
    const own = q.wants.filter((k) => s.items[k]?.by === by); // honesty: the person who gathered the records does not also sign them off
    if (own.length) fail(`You ticked ${own.map((k) => WANTS[k]).join(", ")} yourself, so someone else must mark it submitted.`);
    const how = HOW_SENT.includes(b.how) ? b.how : fail("Say how it was sent.");
    const missing = q.wants.filter((k) => !s.items[k]), note = line(b.note, 500);
    if (missing.length && !note) fail(`Not ready yet: ${missing.map((k) => WANTS[k]).join(", ")}. Tick them, or say in the note why they were not sent.`);
    const sentOn = isDate(b.sentOn) ? b.sentOn : at.slice(0, 10);
    if (sentOn < q.requestDate || sentOn > at.slice(0, 10)) fail("The date sent must be between the request date and today.");
    return { ...base, how, note, sentOn, missing, file: b.file ?? null };
  }
  fail("Unknown change.");
}

// One tenant's part of a request, from its events (the latest tick or untick of an item wins).
export function tenantState(q, events, id) {
  const mine = events.filter((e) => e.req === q.id && (e.id === id || !e.id)); // !e.id: a change to the whole batch
  const items = {};
  let assigned = "", submitted = null, withdrawn = null, readyMark = null, sent = null;
  for (const e of mine) {
    if (e.op === "tick") items[e.item] = { link: e.link, by: e.by, at: e.at };
    if (e.op === "untick") { delete items[e.item]; readyMark = null; }
    if (e.op === "ready") { for (const k of e.items) items[k] = { link: "", by: e.by, at: e.at }; readyMark = { by: e.by, at: e.at, reason: e.reason, gaps: e.gaps }; }
    if (e.op === "send") sent = { by: e.by, at: e.at };
    if (e.op === "council" && !submitted) submitted = { by: e.by, at: e.at, how: e.how, note: e.note || "Sent to the council by the RSL.", sentOn: e.sentOn, missing: [], file: e.file, council: true };
    if (e.op === "assign") assigned = e.name;
    if (e.op === "submit") submitted = { by: e.by, at: e.at, how: e.how, note: e.note, sentOn: e.sentOn, missing: e.missing, file: e.file };
    if (e.op === "withdraw") withdrawn = { by: e.by, at: e.at, reason: e.reason };
  }
  return { items, assigned, submitted, withdrawn, readyMark, sent };
}

// overdue: past the due date; soon: due within SOON_DAYS; open: otherwise. Closed ones have no tone.
export const tone = (due, today) => (due < today ? "overdue" : due <= addDays(today, SOON_DAYS) ? "soon" : "open");
export const TONE_WORD = { overdue: "Overdue", soon: "Due soon", open: "Open", ready: "Ready to send", sent: "With the RSL", submitted: "Submitted", withdrawn: "Withdrawn" };

// Every request a tenant is on, newest first, with where it stands. open: still highlighted.
export function requestsFor(id, reqs = [], events = [], today) {
  return reqs.filter((q) => q.residentIds.includes(id)).map((q) => {
    const s = tenantState(q, events, id), ready = q.wants.filter((k) => s.items[k]).length;
    const status = s.withdrawn ? "withdrawn" : s.submitted ? "submitted" : s.sent ? "sent" : tone(q.due, today);
    const took = s.submitted ? daysFrom(q.requestDate, s.submitted.sentOn) : null;
    return { ...q, residentIds: undefined, ...s, ready, status, open: !s.withdrawn && !s.submitted, took, log: events.filter((e) => e.req === q.id && (e.id === id || (!e.id && e.op !== "download"))) };
  }).reverse();
}

// The admin list: each request with only the tenants this person may see. Overdue first, then by due date; closed ones last.
const RANK = { overdue: 0, soon: 1, open: 2, ready: 3, sent: 4, submitted: 5, withdrawn: 6 };
export function requestList(reqs = [], allEvents = [], today, see = () => true) {
  const byReq = new Map(reqs.map((q) => [q.id, []]));
  for (const e of allEvents) byReq.get(e.req)?.push(e); // each request's own events, so big batches stay quick
  return reqs.map((q) => {
    const events = byReq.get(q.id), tenants = q.residentIds.filter(see).map((id) => ({ id, ...tenantState(q, events, id) }));
    const withdrawn = events.find((e) => e.req === q.id && e.op === "withdraw");
    const done = tenants.filter((t) => t.submitted).length, ready = tenants.filter((t) => t.submitted || q.wants.every((k) => t.items[k])).length;
    const b = batchState(q, events);
    const status = withdrawn ? "withdrawn" : tenants.length && done === tenants.length ? "submitted" : b.sent ? "sent" : tenants.length && ready === tenants.length ? "ready" : tone(q.due, today);
    return { ...q, residentIds: undefined, tenants, ready, done, status, sent: b.sent, granted: b.granted, total: q.residentIds.length };
  }).filter((q) => q.tenants.length).sort((a, b) => RANK[a.status] - RANK[b.status] || a.due.localeCompare(b.due));
}

// Things put on the tenant's file after the request date, so they are seen, never hidden.
// Notes about sessions before the request that were written after it (the audit's afterRequest rule), late entries,
// uploads and form assessments dated after the request.
export function addedAfter({ notes = [], proofs = [], assessments = [] }, requestDate) {
  const wrote = (n) => (n.created ?? n.createdAt ?? n.date).slice(0, 10), out = [];
  for (const n of notes) {
    if (n.date <= requestDate && wrote(n) > requestDate) out.push({ kind: "notes", what: `Note for ${n.date} written on ${wrote(n)}`, date: wrote(n) });
    for (const l of n.lateEntries ?? []) if ((l.createdAt ?? l.date).slice(0, 10) > requestDate) out.push({ kind: "notes", what: `Late entry on the ${n.date} note, added ${l.date} by ${l.author}`, date: l.date });
  }
  for (const p of proofs) if (p.uploadedAt && p.date > requestDate) out.push({ kind: ["risk", "plan", "licence"].includes(p.folder) ? p.folder : "proofs", what: `${p.name} uploaded ${p.date}`, date: p.date });
  for (const a of assessments) if (a.date > requestDate) out.push({ kind: "risk", what: a.edit ? `Risk assessment updated ${a.date}` : `Signed forms uploaded ${a.date}`, date: a.date });
  return out;
}

// CSV for the Requests page: one row per tenant on each request.
const cell = (v) => (/[",\n]/.test(String(v ?? "")) ? `"${String(v).replace(/"/g, '""')}"` : String(v ?? ""));
export function requestsCsv(list, nameOf = (id) => id) {
  const rows = [["Request", "Asked by", "Reference", "Request date", "Due", "What they want", "Tenant", "Status", "Ready", "Assigned to", "Submitted on", "How sent", "Submitted by", "Withdrawn reason"]];
  for (const q of list) for (const t of q.tenants) {
    const st = t.withdrawn ? "Withdrawn" : t.submitted ? "Submitted" : TONE_WORD[q.status];
    rows.push([q.id, q.fromName ? `${q.from}: ${q.fromName}` : q.from, q.ref, q.requestDate, q.due, q.wants.map((k) => WANTS[k]).join("; "), nameOf(t.id), st,
      `${q.wants.filter((k) => t.items[k]).length} of ${q.wants.length}`, t.assigned, t.submitted?.sentOn ?? "", t.submitted?.how ?? "", t.submitted?.by ?? "", t.withdrawn?.reason ?? ""]);
  }
  return rows.map((r) => r.map(cell).join(",")).join("\r\n");
}

// ---------- A batch (one request for many tenants): sending it to the RSL, the RSL's pack and the council ----------
const isReady = (q, t) => !!t.submitted || q.wants.every((k) => t.items[k]);
// The whole batch's own events: sent to the RSL, names allowed in the pack, downloads, sent to the council, reminders.
export function batchState(q, events) {
  const mine = events.filter((e) => e.req === q.id && !e.id);
  const one = (op) => mine.find((e) => e.op === op) ?? null;
  return { sent: one("send"), granted: one("grant"), council: one("council"), withdrawn: one("withdraw"), downloads: mine.filter((e) => e.op === "download"), reminded: mine.filter((e) => e.op === "remind").map((e) => e.kind) };
}
// op: send (admin, when every tenant is ready) | grant (admin: names allowed in the RSL's pack, with the reason) |
// download (the pack was downloaded: logged) | council (the RSL sent it to the council: closes the batch). Returns the event to append.
export function batchEvent(b, q, events, { by, role, today, at = new Date().toISOString() }) {
  if (!q) fail("That request is not on file.");
  const s = batchState(q, events), base = { req: q.id, id: "", op: b.op, by, role, at };
  if (s.withdrawn) fail("This request was withdrawn. It is kept as it was.");
  if (s.council) fail("The RSL has already sent this to the council. It is closed and kept as it was.");
  if (b.op === "send") {
    if (role !== "admin") fail("Only an admin can send a batch to the RSL.");
    if (s.sent) fail("This batch was already sent to the RSL.");
    const notReady = q.residentIds.filter((id) => !isReady(q, tenantState(q, events, id)));
    if (notReady.length) fail(`${notReady.length} of ${q.residentIds.length} tenants are not ready yet. Every tenant must be marked ready first.`);
    return base;
  }
  if (b.op === "grant") {
    if (role !== "admin") fail("Only an admin can let the RSL see names in the pack.");
    if (s.granted) fail("Names are already allowed for this batch.");
    return { ...base, reason: line(b.reason, 300) || fail("Say why the RSL needs names in the pack (for example: the council needs them to match their records).") };
  }
  if (!s.sent) fail("The managing agent has not sent this batch yet.");
  if (b.op === "download") return { ...base, named: !!s.granted, tenants: Number(b.tenants) || 0 };
  if (b.op === "council") {
    if (role !== "rsl") fail("Only the RSL marks a batch sent to the council.");
    const how = HOW_SENT.includes(b.how) ? b.how : fail("Say how it was sent.");
    const sentOn = isDate(b.sentOn) ? b.sentOn : today;
    if (sentOn < q.requestDate || sentOn > today) fail("The date sent must be between the request date and today.");
    return { ...base, how, sentOn, note: line(b.note, 500), file: b.file ?? null };
  }
  fail("Unknown change.");
}

// One batch in figures: how many tenants are ready, overdue (past the due date and not ready), and how long ready took.
// tenantIds: the tenants this person may see (the RSL: their own tenants only).
export function batchFigures(q, events, today, tenantIds = q.residentIds) {
  const b = batchState(q, events), rows = tenantIds.map((id) => ({ id, ...tenantState(q, events, id) }));
  const ready = rows.filter((t) => isReady(q, t)), days = ready.map((t) => t.readyMark ? daysFrom(q.requestDate, t.readyMark.at.slice(0, 10)) : null).filter((d) => d != null);
  const status = b.withdrawn ? "withdrawn" : b.council ? "council" : b.sent ? "sent" : rows.length && ready.length === rows.length ? "ready" : tone(q.due, today);
  return { tenants: rows.length, ready: ready.length, overdue: ["council", "withdrawn"].includes(status) || b.sent || q.due >= today ? 0 : rows.length - ready.length, status, readyDays: days, rows, ...b };
}
export const BATCH_WORD = { overdue: "Overdue", soon: "Due soon", open: "Getting ready", ready: "Ready to send", sent: "Sent to the RSL", council: "Sent to the council", withdrawn: "Withdrawn" };

// What the file is missing for what was asked: shown to whoever marks it ready, and kept with the ready mark.
// r: the tenant's whole record (notes, proofs, files, assessments, draft, tenancy).
export function fileGaps(r, wants, today) {
  const yearAgo = addDays(today, -365), all = wants.includes("full"), out = [];
  const docs = [...(r.proofs ?? []), ...(r.files ?? [])];
  const has = (folder) => docs.some((f) => isForm(f, folder) && String(f.date ?? f.uploadedAt ?? "").slice(0, 10) >= yearAgo);
  if (all || wants.includes("notes")) {
    if (!(r.notes ?? []).length) out.push("No support notes on file.");
    if (r.draft) out.push("A note is written but not signed yet.");
  }
  if ((all || wants.includes("risk")) && !has("risk") && !(r.assessments ?? []).some((a) => !a.edit && a.date >= yearAgo)) out.push("No signed risk assessment in the last year.");
  if ((all || wants.includes("plan")) && !has("plan")) out.push("No signed support plan uploaded in the last year.");
  if ((all || wants.includes("licence")) && !has("licence") && !r.tenancy?.licenceSigned) out.push("No signed licence on file.");
  if ((all || wants.includes("proofs")) && !(r.proofs ?? []).length) out.push("No proofs uploaded.");
  return out;
}
