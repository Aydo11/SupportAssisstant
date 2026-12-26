// Who can see and do what. One place, checked by the server on every request (server.js), so hiding a menu is never the only lock.
// The same rules in plain words: docs/access-levels.md. Pure: no files, no network.
import { teamUnder } from "./public/staff.js";
import { stepEvents, independence } from "./public/outcomes.js";

const ALL = ["worker", "manager", "auditor", "agent", "rsl", "admin"];
const SHEET_MAKERS = ["worker", "manager", "admin"]; // a sheet is made with the resident by the people who support them, never by an auditor
const FILE_WRITERS = ["worker", "manager", "auditor", "admin"]; // change a tenant's file (notes, proofs, plans, sessions)
const LEADS = ["manager", "auditor", "admin"]; // the auditor is in-house: a manager's rights, with every tenant in scope
const AUDIT = ["manager", "auditor", "admin"];
const READERS = ["worker", "manager", "auditor", "admin"]; // read whole files, notes included
const PEOPLE = ["worker", "manager", "auditor", "agent", "admin"]; // see tenants' names
const ANYONE = [...ALL, "tenant"], TENANT = ["tenant"]; // a tenant signed in to My Week: their own things only (tenant.js). ALL means all staff, never them

// Every API route and the roles that may call it. A route missing here is refused (a test checks none is missing).
// Which tenants they reach is decided separately by canSee.
export const ROUTE_ROLES = {
  "POST /api/login": ANYONE, "GET /api/setup": ALL, "POST /api/setup": ALL, "POST /api/logout": ANYONE, "GET /api/me": ANYONE, "POST /api/password": ANYONE,
  // My Week: whose it is always comes from the session, never the request. Staff can't call these, and see only what was shared (GET /api/cards).
  "GET /api/my/home": TENANT, "POST /api/my/prefs": TENANT, "POST /api/my/plan": TENANT, "POST /api/my/card": TENANT,
  "GET /api/cards": READERS, "POST /api/cards": ["worker", "manager", "admin"], // support cards a tenant shared: the auditor reads, never replies
  "GET /api/tenant-account": READERS, "POST /api/tenant-account": ["manager", "admin"], // a tenant's own sign-in
  "POST /api/login/code": ALL, "POST /api/twostep/start": ALL, "POST /api/twostep/confirm": ALL, "POST /api/twostep/off": ALL,
  "POST /api/staff-photo": ALL, "GET /api/staff-photos": ALL, "GET /api/staff-photo": ALL,
  "POST /api/account": ["admin"], "POST /api/staff": ["admin"], "GET /api/settings": ALL, "POST /api/settings": ["admin"], "GET /api/ai-costs": ["admin"],
  "GET /api/services": READERS, "POST /api/services": LEADS, // Settings → Services: managers (and the auditor, who has their rights) and admins; imports admins only (server.js)
  "GET /api/support-links": [...ALL, "tenant"], "POST /api/support-links": LEADS, // the tenants' "Get support" page: anyone reads it, signed in or not (auth.js OPEN); changed by the people who change Services
  "GET /api/session-help": READERS, "POST /api/session-help": ["manager", "admin"], // activity cards and safeguarding guidance (public/sessionlib.js): workers and the auditor read, managers and admins change
  "GET /api/staff": LEADS, "POST /api/assign": LEADS,
  "GET /api/staff/profile": ALL, // their own profile; managers their team; admins and auditors anyone (checked in server.js)
  "GET /api/residents": ALL, "GET /api/pickup": ["worker"], // filtered: the RSL gets an empty list
  "GET /api/properties": PEOPLE, "POST /api/properties": LEADS,
  "POST /api/roommatch": LEADS, // Import from RoomMatch (the auditor has a manager's rights): residents, past notes and documents (server.js)
  "POST /api/import": LEADS, // bulk import: properties and staff admins only, residents leads too (server.js)
  "POST /api/residents": FILE_WRITERS, "POST /api/intake/read": FILE_WRITERS, "POST /api/intake/save": FILE_WRITERS, "POST /api/sort": FILE_WRITERS,
  ...Object.fromEntries(["list", "save", "discard", "questions", "draft", "sign"].map((p) => [`POST /api/guided/${p}`, FILE_WRITERS])), // guided risk assessment (public/riskq.js)
  "GET /api/form-sets": ALL, "POST /api/form-sets": ["admin"], // form codes per provider: no tenant data
  "GET /api/form-words": ["admin"], "POST /api/form-words": ["admin"], // the private wording of a provider's blank forms: no tenant data
  "GET /api/form-pack": ["admin"], "POST /api/form-pack": ["admin"], // the same, for every form at once (formpack.js)
  "POST /api/provform/open": READERS, "GET /api/provform/blank": READERS, "POST /api/provform/draft": ["worker", "manager", "admin"], "POST /api/provform/sign": ["worker", "manager", "admin"], "POST /api/provform/pack": ["worker", "manager", "admin"], "POST /api/provform/keep": ["worker", "manager", "admin"], // a provider's own forms: the auditor reads, never signs
  "POST /api/archive": LEADS, "POST /api/unarchive": LEADS,
  // The tenant's file: sessions, notes, proofs, plans, forms, photo, flags and AI help while writing.
  ...Object.fromEntries(["missed", "photo", "late-entry", "proofs", "agree", "files", "forms", "forms/confirm", "start", "session-end", "late-session", "paper-entry", "cancel-session", "typing", "typing/load", "welfare/draft", "welfare", "entry",
    "plan", "swap", "handout", "guide", "prepare", "prep/edit", "build-focus", "build-focus/deepen", "write", "draft/answer", "draft/extra", "elaborate", "tell", "suggest-steps", "suggested", "rms-steps", "rms-steps/suggest", "approve", "flags", "flags/resolve", "edit", "edit/apply", "edit/recheck", "risks/check", "risks/save", "risks/dismiss", "materials", "materials/make"].map((p) => [`POST /api/${p}`, FILE_WRITERS])),
  "POST /api/book": ["worker", "manager", "admin"], // book the next visit: the key worker, cover while their session is open, and the team's manager or an admin
  "POST /api/actions": READERS, // who may set, sign off or send back audit tasks: actionProblem
  "GET /api/proof-file": READERS, "GET /api/form-file": READERS, "GET /api/photo": READERS,
  "POST /api/export-log": READERS, "POST /api/ask": READERS, "POST /api/advise": READERS, "POST /api/muse": READERS, "POST /api/assistant": ALL, // the RSL and the agent: page help only, no residents (airoutes.js)
   "GET /api/assistant/chats": READERS, "GET /api/assistant/chat": READERS, "POST /api/assistant/chats": READERS, "POST /api/assistant/apply": READERS, // Apply re-checks the real route's own rule (server.js callRoute) // assistant chat: no RSL or agent (no names, no note text)
  "POST /api/search": ALL, "POST /api/digest": ALL, "POST /api/ai/outcome": ALL, // the RSL gets counts and initials, the agent no note text
  "GET /api/dashboard": PEOPLE,
  // Lone working (lonework.js): anyone who visits tenants starts, extends, ends and asks for help on their own visits;
  // managers see their team's visits and alerts and answer them, admins (and the auditor, who has a manager's rights) everyone's.
  ...Object.fromEntries(["POST /api/lone/start", "POST /api/lone/extend", "POST /api/lone/end", "POST /api/lone/help", "POST /api/lone/location", "GET /api/lone/mine"].map((r) => [r, FILE_WRITERS])),
  "GET /api/lone/now": LEADS, "POST /api/lone/respond": LEADS, "GET /api/lone/log": LEADS,
  // Residents list at scale (caseload.js): names, rooms and figures, never note text. Bulk changes: leads only, each tenant checked by canSee.
  "GET /api/progress": LEADS, "POST /api/growth": FILE_WRITERS, // Progress team view (figures and flags, names for staff); the growth tree settings
  "GET /api/caseload": PEOPLE, "GET /api/views": PEOPLE, "POST /api/views": PEOPLE, "POST /api/bulk": LEADS,
  "GET /api/folders": READERS, "POST /api/folders": ["manager", "admin"], // "Our folders" (folders.js): staff see them, managers and admins change them
  "GET /api/weekly": ALL, "POST /api/weekly/summary": ALL, // weekly report: the RSL and the agent get figures only (weekly.js)
  "POST /api/sheet": SHEET_MAKERS, "POST /api/sheet/lang": SHEET_MAKERS, "POST /api/sheet/save": SHEET_MAKERS, // the two sheets for a resident to keep (sheets.js)
  "POST /api/review": ["worker", "manager", "admin"], "POST /api/review/late": ["worker", "manager", "admin"], "POST /api/review/signoff": ["manager", "admin"], // quarterly review (public/review.js)
  "GET /api/mytodos": READERS, "POST /api/mytodos": READERS, "POST /api/concern": FILE_WRITERS, // own to-do list; a safeguarding concern on a tenant they can see
  "POST /api/audit": AUDIT, "POST /api/supportlog": AUDIT, "POST /api/day/run": AUDIT, "POST /api/worker/signoff": LEADS,
  "GET /api/day": ALL, "GET /api/workers": ALL, "GET /api/worker": READERS, // workers: their own; agent and RSL: counts only
  "GET /api/staffplan": READERS, "POST /api/staffplan": READERS, "GET /api/staffplans": READERS, // staff action plans: own, team or everyone (server.js); never the RSL or agent
  "POST /api/ailog": AUDIT, "GET /api/access-log": ["auditor", "admin"],
  "GET /api/rsl": ["rsl", "admin"], "GET /api/rsl/agent": ["rsl", "admin"], "GET /api/rsl/property": ["rsl", "admin"], "GET /api/rsl/list": ["rsl", "admin"], "GET /api/rsl/tenant": ["rsl", "admin"], "GET /api/rsl/flags": ["rsl", "admin"],
  // Staff chats: open to every role; who is in which chat, and what a shared tenant item shows, is checked in chat.js.
  ...Object.fromEntries(["GET /api/chats", "GET /api/chats/messages", "GET /api/chats/stream", "GET /api/chat-file", "POST /api/chats/create", "POST /api/chats/members",
    "POST /api/chats/leave", "POST /api/chats/send", "POST /api/chats/edit", "POST /api/chats/delete"].map((r) => [r, ALL])),
  "GET /api/chats/audit": LEADS, "POST /api/chats/plan": LEADS, // audit tasks from a chat card: who and which tenant, server.js
  // Record requests from councils and RSLs: admins raise for anyone, managers for their team; workers tick items on their own tenants;
  // a manager or admin marks it submitted (requests.js); only an admin withdraws. Which tenants: canSee.
  "GET /api/requests": READERS, "GET /api/request-file": READERS, "POST /api/requests/raise": LEADS, "POST /api/requests/update": FILE_WRITERS, "POST /api/requests/withdraw": ["admin"],
  "GET /api/rsl/requests": ["rsl", "agent", "admin"], "POST /api/rsl/settings": ["rsl"], "POST /api/rsl/request": ["rsl"], "POST /api/rsl/reply": ["agent"],
  // Council lists and batches: leads match a pasted list and raise one batch; only an admin sends it to the RSL or lets names into the pack;
  // the RSL sees batches for its own tenants (references and figures), downloads the pack and marks it sent to the council (server.js).
  "POST /api/requests/match": LEADS, "POST /api/requests/send": ["admin"], "POST /api/requests/grant": ["admin"],
  "GET /api/rsl/batches": ["rsl", "admin"], "GET /api/rsl/batch": ["rsl", "admin"], "GET /api/rsl/pack": ["rsl", "admin"], "POST /api/rsl/council": ["rsl"],
};

const ROLE_WORDS = { worker: "a support worker", manager: "a team manager", auditor: "an internal auditor", agent: "a managing agent", rsl: "the RSL", admin: "an admin" };
// null when allowed, otherwise the plain reason.
export const routeProblem = (me, route) => (ROUTE_ROLES[route]?.includes(me?.role) ? null : me?.role === "tenant" ? "This part of Pathway is for staff." : `You don't have access to this. It is not part of the job of ${ROLE_WORDS[me?.role] ?? "your role"}.`);

// The agent's organisation is on their staff row (org); properties name their managing agent.
export const orgOf = (staff, name) => staff.find((s) => s.name === name)?.org ?? "";

// A test for "may this person open this tenant's file?", built once per request.
// session: the tenant's open session, if any. A worker who picks up an open session can see that tenant while it is open.
export function seer(me, { staff = [], properties = [] } = {}) {
  const role = me?.role;
  if (role === "admin" || role === "auditor") return () => true;
  if (role === "worker") return (r, session) => r.worker === me.name || session?.worker === me.name;
  if (role === "manager") {
    const team = teamUnder(staff, me.name).add(me.name);
    // A tenant with no key worker (r.id: a real tenant, not a { worker } probe) is in every manager's "No key worker" list.
    return (r, session) => team.has(r.worker) || team.has(session?.worker) || (!!r.id && !r.worker);
  }
  if (role === "agent") {
    const org = orgOf(staff, me.name), mine = new Set(properties.filter((p) => org && p.managingAgent === org).map((p) => p.id));
    return (r) => mine.has(r.propertyId);
  }
  return () => false; // the RSL and anyone unknown: no tenant files
}
// The same rule as seer, as the database's list query reads it (storedb.js page). Keep the two in step: storedb.test.js checks they agree.
export function scopeOf(me, { staff = [], properties = [] } = {}) {
  const role = me?.role;
  if (role === "admin" || role === "auditor") return {};
  if (role === "worker") return { worker: me.name };
  if (role === "manager") return { team: [...teamUnder(staff, me.name).add(me.name)] };
  if (role === "agent") { const org = orgOf(staff, me.name); return { properties: properties.filter((p) => org && p.managingAgent === org).map((p) => p.id) }; }
  return { none: true };
}
// Cover: tenants of the other workers under the same manager. A worker sees only their names and rooms (GET /api/pickup)
// until they start a session with one; then the file is open to them while that session is open.
// No key worker: still covered by the team (their last key worker was in it) or by a worker with tenants at the same property (myProps).
export function canPickUp(me, r, staff = [], myProps = []) {
  const manager = me?.role === "worker" && staff.find((s) => s.name === me.name)?.manager;
  if (!manager || r.worker === me.name) return false;
  const team = teamUnder(staff, manager);
  return team.has(r.worker) || (!r.worker && (team.has(r.workerWas) || myProps.includes(r.propertyId)));
}
export const canSee = (me, r, ctx = {}) => seer(me, ctx)(r, ctx.session);
export const NOT_YOURS = "You don't have access to this tenant's file. It is not in your caseload.";

// The managing agent sees names, rooms, dates, scores and audit results, never what was written (see docs/access-levels.md).
const NOTE_KEEP = ["id", "date", "created", "createdAt", "worker", "contact", "rag", "score", "lateEntry", "startedAt", "signedAt", "signedBy"];
const RES_KEEP = ["id", "name", "age", "room", "roomName", "property", "propertyId", "moveIn", "deadline", "worker", "workerOffList", "workerWas", "workerWhy", "contactDays", "weeksIn", "archived", "auditHistory"];
const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o?.[k] !== undefined).map((k) => [k, o[k]]));
export function shapeFor(me, r, today = new Date().toISOString().slice(0, 10)) {
  if (me?.role !== "agent") return r;
  const ind = independence(stepEvents(r), today, 12); // counts only, for the "done alone" figure per property
  return { ...pick(r, RES_KEEP), agentView: true, risks: (r.risks ?? []).map(({ name, score, plan }) => ({ name, score, plan })), documents: {}, goals: [],
    notes: (r.notes ?? []).map((n) => ({ ...pick(n, NOTE_KEEP), title: n.contact === "Missed" ? "Missed visit" : "Session", text: "", lateEntries: [] })),
    proofs: [], files: [], flags: [], assessments: [], actions: [], actionEvents: [], photo: null, roadmap: null, prep: null, draft: null, session: null,
    audit: r.audit ? pick(r.audit, ["rag", "total", "today", "scores"]) : null, indep: { alone: ind.alone, done: ind.done } };
}

// A digest line for the managing agent: the figure, never the written words (a flag's reason, an action's text, a note's title).
export const agentLine = (x) => ({ ...x, href: "#/residents", text: x.text
  .replace(/^Open safeguarding flag:.*/s, "Open safeguarding flag.").replace(/^Overdue: .*/s, "An agreed action is overdue.").replace(/^(\d{4}-\d{2}-\d{2}) .*?: (.*)$/s, "$1 session: $2") });

// Audit tasks are set, signed off or sent back by a manager, auditor or admin; other actions by anyone who writes files.
export function actionProblem(me, b) {
  if (["signoff", "sendback"].includes(b.op) || b.source === "audit") return AUDIT.includes(me.role) ? null : "Only a manager, admin or auditor can set, sign off or send back audit tasks.";
  return FILE_WRITERS.includes(me.role) ? null : "You can read this file but not change it. Only staff who write in files can change actions.";
}

// Opening a tenant's file is logged unless it is their key worker. Append-only. The same person, file and page within
// 30 minutes is one entry, so moving between tabs does not flood the log. Returns true if an entry was added.
export function logOpen(log, me, r, what, now = new Date()) {
  if (!me || !r || r.worker === me.name) return false;
  const last = log.findLast((x) => x.who === me.name && x.residentId === r.id && x.what === what);
  if (last && now - new Date(last.at) < 30 * 6e4) return false;
  log.push({ at: now.toISOString(), who: me.name, role: me.role, residentId: r.id, resident: r.name, keyWorker: r.worker, what });
  return true;
}
