// Access levels (docs/access-levels.md): the rules in access.js, then the real server signed in as each role.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { seer, canPickUp, shapeFor, agentLine, logOpen, ROUTE_ROLES, routeProblem, actionProblem } from "./access.js";
import { actionOp } from "./public/todo.js";
import { requestEvent } from "./public/requests.js";

const staff = [{ name: "Ann", role: "manager", manager: "" }, { name: "Jo", role: "worker", manager: "Ann" }, { name: "Kay", role: "worker", manager: "Ann" },
  { name: "Bo", role: "manager", manager: "" }, { name: "Tom", role: "worker", manager: "Bo" }, { name: "Lee", role: "agent", manager: "", org: "North" }];
const properties = [{ id: "p1", managingAgent: "North" }, { id: "p2", managingAgent: "South" }];
const t = (id, worker, propertyId) => ({ id, name: `Tenant ${id}`, worker, propertyId });
const [a, b, c] = [t("a", "Jo", "p1"), t("b", "Kay", "p2"), t("c", "Tom", "p1")];
const sees = (role, name) => [a, b, c].filter((r) => seer({ role, name }, { staff, properties })(r)).map((r) => r.id);

test("worker: own tenants only, plus a tenant whose open session they picked up", () => {
  assert.deepEqual(sees("worker", "Jo"), ["a"]);
  assert.equal(seer({ role: "worker", name: "Jo" }, { staff })(b, { worker: "Jo" }), true);
  assert.equal(canPickUp({ role: "worker", name: "Jo" }, b, staff), true); // Kay is in Jo's team
  assert.equal(canPickUp({ role: "worker", name: "Jo" }, c, staff), false); // Tom is in another team
});
test("manager: their team's tenants, no other team; agent: their properties; auditor and admin: all; RSL: none", () => {
  assert.deepEqual(sees("manager", "Ann"), ["a", "b"]);
  assert.deepEqual(sees("manager", "Bo"), ["c"]);
  assert.deepEqual(sees("agent", "Lee"), ["a", "c"]);
  assert.deepEqual(sees("auditor", "X"), ["a", "b", "c"]);
  assert.deepEqual(sees("admin", "X"), ["a", "b", "c"]);
  assert.deepEqual(sees("rsl", "X"), []);
  assert.deepEqual(sees("agent", "Nobody"), []); // an agent with no organisation sees nothing
});
test("the managing agent sees names, dates and scores, never what was written", () => {
  const r = { ...a, documents: { needs: "secret" }, preferences: "secret", risks: [{ name: "Money", score: 7, planText: "secret" }],
    notes: [{ id: "n1", date: "2026-12-01", contact: "In person", rag: "GREEN", text: "secret", title: "secret", rms: { details: "secret" } }], proofs: [{ name: "secret.pdf" }], audit: { rag: "AMBER", total: 70, summary: "secret" } };
  const s = shapeFor({ role: "agent" }, r);
  assert.ok(!JSON.stringify(s).includes("secret"));
  assert.equal(s.name, "Tenant a");
  assert.equal(s.notes[0].date, "2026-12-01");
  assert.equal(s.audit.total, 70);
  assert.equal(shapeFor({ role: "manager" }, r), r);
});
test("the agent's digest keeps the figure, not the words", () => {
  assert.equal(agentLine({ text: "Open safeguarding flag: said she felt unsafe at home" }).text, "Open safeguarding flag.");
  assert.equal(agentLine({ text: "Overdue: ring the GP about tablets" }).text, "An agreed action is overdue.");
  assert.equal(agentLine({ text: "2026-12-03 Budget with Alex: no proof (talk only)." }).text, "2026-12-03 session: no proof (talk only).");
  assert.equal(agentLine({ text: "No contact for 9 days.", href: "#/residents/a" }).href, "#/residents");
});
test("the auditor has every right a manager has; only managers, auditors and admins sign off audit tasks", () => {
  // Exceptions: a tenant's shared cards are read, never replied to, and their sign-in is made by a manager or admin (tenant.js); quarterly reviews are read, never written (docs/access-levels.md). Asked for: a provider's own forms are read by the auditor, never filled in or signed (provforms.js); "Our folders" on the Residents page are changed by managers and admins only (folders.js), and
  // the next visit is booked by the people who run it: the key worker, cover, a manager or an admin. The sheets a resident keeps are made by the same people (sheets.js).
  for (const [route, roles] of Object.entries(ROUTE_ROLES)) if (roles.includes("manager") && !["POST /api/cards", "POST /api/tenant-account", "POST /api/review", "POST /api/review/late", "POST /api/review/signoff", "POST /api/folders", "POST /api/book", "POST /api/provform/draft", "POST /api/provform/sign", "POST /api/provform/pack", "POST /api/provform/keep", "POST /api/session-help"].includes(route) && !route.startsWith("POST /api/sheet")) assert.ok(roles.includes("auditor"), route);
  assert.equal(actionProblem({ role: "auditor" }, { op: "add" }), null);
  assert.equal(actionProblem({ role: "auditor" }, { op: "signoff" }), null);
  assert.match(actionProblem({ role: "worker" }, { op: "signoff" }), /Only a manager/);
});
test("nobody signs off their own work: an audit task about their note or one they marked done, or a request they gathered", () => {
  const s = {}, at = "2026-12-11T10:00:00Z";
  actionOp(s, { op: "add", source: "audit", text: "Add the letter", owner: "Priya", by: "Sam" }, at);
  actionOp(s, { op: "done", actionId: "a1", reason: "Letter in Proofs", by: "Priya" }, at);
  assert.throws(() => actionOp(s, { op: "signoff", actionId: "a1", by: "Priya" }, at), /your own work/);
  actionOp(s, { op: "add", source: "audit", text: "Add proof", owner: "Jo", by: "Sam" }, at);
  actionOp(s, { op: "done", actionId: "a2", reason: "Done for Jo", by: "Sam" }, at);
  assert.throws(() => actionOp(s, { op: "signoff", actionId: "a2", by: "Sam" }, at), /your own work/); // Sam marked it done
  assert.equal(actionOp(s, { op: "signoff", actionId: "a2", by: "Priya" }, at).status, "signed off");
  assert.equal(actionOp(s, { op: "signoff", actionId: "a1", by: "Sam" }, at).status, "signed off");
  const q = { id: "RQ-001", residentIds: ["a"], wants: ["notes"], requestDate: "2026-12-01" }, ev = [];
  const go = (b, by, role) => ev.push(requestEvent({ req: q.id, id: "a", ...b }, q, ev, { by, role, at }));
  go({ op: "tick", item: "notes" }, "Priya", "auditor");
  assert.throws(() => go({ op: "submit", how: "Email" }, "Priya", "auditor"), /ticked Support notes yourself/);
  go({ op: "submit", how: "Email" }, "Sam", "manager");
});
test("the access log: not the key worker, one entry per person, file and page in 30 minutes, append-only", () => {
  const log = [], now = new Date("2026-12-10T10:00:00Z");
  assert.equal(logOpen(log, { name: "Jo", role: "worker" }, a, "Opened", now), false);
  assert.equal(logOpen(log, { name: "Ann", role: "manager" }, a, "Opened", now), true);
  assert.equal(logOpen(log, { name: "Ann", role: "manager" }, a, "Opened", new Date("2026-12-10T10:10:00Z")), false);
  assert.equal(logOpen(log, { name: "Ann", role: "manager" }, a, "Opened", new Date("2026-12-10T10:31:00Z")), true);
  assert.deepEqual(Object.keys(log[0]), ["at", "who", "role", "residentId", "resident", "keyWorker", "what"]);
});
test("every API route has a rule (a new route without one is refused), and unknown roles get nothing", () => {
  const src = ["server.js", "airoutes.js", "sheets.js"].map((f) => readFileSync(new URL(f, import.meta.url), "utf8")).join("\n");
  const routes = new Set(src.match(/"(GET|POST) \/api\/[a-z/-]+"/g).map((x) => x.slice(1, -1)));
  for (const r of ["GET /api/proof-file", "GET /api/form-file", "GET /api/photo", "GET /api/chat-file"]) routes.add(r);
  assert.deepEqual([...routes].filter((r) => !ROUTE_ROLES[r]), []);
  assert.match(routeProblem({ role: "superuser" }, "GET /api/residents"), /don't have access/);
});

// ---- The real server, with demo sign-ins, on its own data folder.
const PORT = 31000 + Math.floor(Math.random() * 2000), dir = mkdtempSync(join(tmpdir(), "access-")), base = `http://localhost:${PORT}`;
let server, pw = {}, jar = {};
before(async () => {
  server = spawn(process.execPath, ["server.js", "--demo"], { cwd: new URL(".", import.meta.url), env: { ...process.env, PORT, DATA_DIR: dir, ANTHROPIC_API_KEY: "" } });
  let out = "";
  await new Promise((ok, no) => {
    server.stderr.on("data", (d) => (out += d));
    server.stdout.on("data", (d) => { out += d; if (out.includes("Pathway on")) ok(); });
    server.on("exit", () => no(new Error(out)));
  });
  for (const [, user, pass] of out.matchAll(/^\s+\w+\s+([\w.]+)\s+(\S+)$/gm)) pw[user] = pass;
  for (const u of Object.keys(pw)) jar[u] = await login(u, pw[u]);
});
after(() => { server?.kill(); rmSync(dir, { recursive: true, force: true, maxRetries: 20 }); });
async function login(username, password) {
  const res = await fetch(`${base}/api/login`, { method: "POST", body: JSON.stringify({ username, password }) });
  assert.equal(res.status, 200, await res.clone().text());
  return res.headers.get("set-cookie").split(";")[0];
}
const call = async (who, path, body) => {
  const res = await fetch(base + path, { method: body ? "POST" : "GET", headers: { cookie: jar[who] }, body: body && JSON.stringify(body) });
  const text = await res.text();
  return { status: res.status, text, json: (() => { try { return JSON.parse(text); } catch { return null; } })() };
};
const ids = async (who) => (await call(who, "/api/residents")).json.map((r) => r.id).sort();
const NAMES = ["Alex Sample", "Sam Example", "Robin Placeholder"];

test("server: /healthz says ok when the database answers; behind HTTPS (Caddy) the sign-in cookie is Secure, on plain http it is not", async () => {
  const health = await fetch(`${base}/healthz`);
  assert.equal(health.status, 200);
  assert.equal(await health.text(), "ok");
  const signIn = (headers) => fetch(`${base}/api/login`, { method: "POST", headers, body: JSON.stringify({ username: "jo.bloggs", password: pw["jo.bloggs"] }) }).then((r) => r.headers.get("set-cookie"));
  assert.match(await signIn({ "x-forwarded-proto": "https" }), /; Secure$/);
  assert.doesNotMatch(await signIn({}), /Secure/);
});

test("server: a worker gets only their own tenants and cannot fetch another worker's tenant", async () => {
  assert.deepEqual(await ids("jo.bloggs"), ["alex", "dee", "kit", "robin"]);
  assert.equal((await call("jo.bloggs", "/api/residents?open=sam")).status, 403);
  const ask = await call("jo.bloggs", "/api/ask", { id: "sam", question: "How is Sam?" });
  assert.equal(ask.status, 403);
  assert.match(ask.json.error, /not in your caseload/);
  assert.equal((await call("jo.bloggs", "/api/missed", { id: "sam", date: "2026-12-01", reason: "x" })).status, 403);
  assert.equal((await call("jo.bloggs", "/api/staff")).status, 403);
});

test("server: a manager sees their team, not another team", async () => {
  assert.deepEqual(await ids("sam.patel"), ["alex", "dee", "kit", "robin"]); // Jo Bloggs (Alex, Dee, Kit, Robin) reports to Sam Patel; Tom Hart (sam's key worker) does not
  assert.equal((await call("sam.patel", "/api/residents?open=sam")).status, 403);
  assert.deepEqual((await call("sam.patel", "/api/staff")).json.staff.map((s) => s.name).sort(), ["Jo Bloggs", "Sam Patel"]);
  assert.equal((await call("sam.patel", "/api/worker?w=Tom%20Hart")).status, 403);
  assert.ok(!(await call("sam.patel", "/api/dashboard")).text.includes("Sam Example"));
});

test("server: a managing agent sees only tenants in their properties, with no note text, and cannot open another agent's", async () => {
  const props = (await call("lee.turner", "/api/properties")).json;
  assert.ok(props.length > 0 && props.every((p) => p.managingAgent === "Northgate Support Partners"));
  const list = (await call("lee.turner", "/api/residents")).json;
  assert.ok(list.every((r) => props.some((p) => p.id === r.propertyId)));
  assert.ok(list.length > 0 && list.every((r) => r.notes.every((n) => n.text === "") && !r.proofs.length && !r.documents.needs));
  const other = ["alex", "sam", "robin"].find((id) => !list.some((r) => r.id === id));
  assert.equal((await call("lee.turner", `/api/residents?open=${other}`)).status, 403);
  assert.equal((await call("lee.turner", "/api/ask", { id: list[0].id, question: "x" })).status, 403);
  assert.equal((await call("lee.turner", "/api/export-log", { id: list[0].id, format: "pdf" })).status, 403);
  // The dashboard once gave the agent a 500: their figures and recent notes, dates and scores only, never what was written.
  const dash = await call("lee.turner", "/api/dashboard");
  assert.equal(dash.status, 200, dash.text);
  assert.equal(dash.json.residents, list.length);
  assert.ok(dash.json.recent.length > 0 && dash.json.recent.every((n) => n.text === "" && list.some((r) => r.id === n.id)));
});

test("server: the auditor does what a manager does, for every tenant, but never signs off her own work", async () => {
  assert.deepEqual(await ids("priya.shah"), ["alex", "dee", "kit", "robin", "sam"]);
  assert.ok((await call("priya.shah", "/api/staff")).json.staff.some((s) => s.name === "Tom Hart")); // another team's worker: everyone is in scope
  assert.equal((await call("priya.shah", "/api/start", { id: "sam" })).status, 200);
  assert.equal((await call("priya.shah", "/api/cancel-session", { id: "sam", reason: "Test only", by: "x" })).status, 200);
  assert.equal((await call("priya.shah", "/api/actions", { id: "alex", op: "add", text: "Do a thing", by: "x" })).status, 200);
  const task = (await call("priya.shah", "/api/actions", { id: "alex", op: "add", source: "audit", text: "Add proof", owner: "Priya Shah", by: "x" })).json;
  assert.equal((await call("priya.shah", "/api/actions", { id: "alex", op: "done", actionId: task.id, reason: "Added it", by: "x" })).status, 200);
  const own = await call("priya.shah", "/api/actions", { id: "alex", op: "signoff", actionId: task.id, by: "x" });
  assert.match(own.json.error, /your own work/);
  assert.equal((await call("sam.patel", "/api/actions", { id: "alex", op: "signoff", actionId: task.id, by: "x" })).status, 200);
  assert.match((await call("priya.shah", "/api/worker/signoff", { worker: "Priya Shah" })).json.error, /your own worker audit/);
});

test("server: the RSL gets no names anywhere, search, digest and exports included", async () => {
  assert.deepEqual((await call("rhona.price", "/api/residents")).json, []);
  for (const [path, body] of [["/api/search", { q: "money" }], ["/api/search", { q: "Alex" }], ["/api/digest", {}], ["/api/workers"], ["/api/day"], ["/api/rsl"]]) {
    const r = await call("rhona.price", path, body);
    assert.equal(r.status, 200, path);
    for (const n of NAMES) assert.ok(!r.text.includes(n), `${path} shows ${n}`);
  }
  for (const path of ["/api/dashboard", "/api/properties", "/api/access-log", "/api/staff"]) assert.equal((await call("rhona.price", path)).status, 403, path);
  assert.equal((await call("rhona.price", "/api/export-log", { id: "alex", format: "pdf" })).status, 403);
  assert.equal((await call("rhona.price", "/api/proof-file?id=alex&file=x")).status, 403);
});

test("server: file downloads are scoped, and opening someone else's file is logged", async () => {
  assert.equal((await call("priya.shah", "/api/review", { id: "alex", q: 1 })).status, 403, "an auditor reads reviews, never writes them");
  for (const odd of ["x", 5]) assert.equal((await call("jo.bloggs", "/api/mytodos", odd)).status, 400, "a broken request is refused, not a crash");
  const d0 = new Date().toISOString().slice(0, 10), risk = (await call("alex.reid", "/api/residents")).json.find((r) => r.id === "alex").risks[0].name;
  const entry = await call("alex.reid", "/api/entry", { id: "alex", type: "Safeguarding", date: d0, mode: "In Person", text: "Made up", toldWho: "Team", toldWhen: d0, reference: "R1", condition: "ok", repairs: "None", reason: "because", outcome: "done", risks: [risk], followUp: "" });
  assert.equal(entry.status, 200, entry.text);
  const day = await call("lee.turner", "/api/day"); // the agent gets counts: no session titles or findings
  assert.ok(day.json.live.items.length); assert.ok(!/Safeguarding|Alex/.test(JSON.stringify(day.json.live)), "no titles or names");
  const fake = await call("jo.bloggs", "/api/proofs", { id: "alex", by: "x", name: "letter.pdf", type: "application/pdf", data: Buffer.from("MZ a renamed program").toString("base64") });
  assert.equal(fake.status, 400, "a file must be what its name says");
  const proof = await call("jo.bloggs", "/api/proofs", { id: "alex", by: "x", name: "letter.png", type: "image/png", data: Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from("made up")]).toString("base64") });
  assert.equal(proof.status, 200, proof.text);
  const twice = await call("jo.bloggs", "/api/proofs", { id: "alex", by: "x", name: "letter.png", type: "image/png", data: Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from("made up")]).toString("base64") });
  assert.equal(twice.json.file, proof.json.file, "the same photo sent twice is one proof");
  const url = `/api/proof-file?id=alex&file=${encodeURIComponent(proof.json.file)}`;
  assert.equal((await call("jo.bloggs", url)).status, 200);
  assert.equal((await call("sam.patel", url)).status, 200);
  assert.equal((await call("lee.turner", url)).status, 403); // the agent manages alex's property but never sees files
  // A worker in another team: an admin gives Tom Hart a sign-in.
  const made = await call("alex.reid", "/api/account", { name: "Tom Hart", username: "tom.hart", password: "typed-by-admin-1" });
  assert.equal(made.status, 200);
  assert.match(made.json.temp, /^[a-z2-9]{4}-[a-z2-9]{4}-[a-z2-9]{4}$/); // made by the server, not typed by the admin
  assert.equal((await fetch(`${base}/api/login`, { method: "POST", body: JSON.stringify({ username: "tom.hart", password: "typed-by-admin-1" }) })).status, 401);
  jar["tom.hart"] = await login("tom.hart", made.json.temp);
  assert.equal((await call("tom.hart", "/api/password", { current: made.json.temp, next: "second-password-2" })).status, 200);
  assert.equal((await call("tom.hart", url)).status, 403);
  assert.equal((await call("tom.hart", "/api/photo?id=alex&file=x")).status, 403);
  assert.equal((await call("tom.hart", "/api/form-file?id=alex&file=x")).status, 403);
  // The key worker opening their own tenant is not logged; the admin and the manager are.
  await call("jo.bloggs", "/api/residents?open=alex&page=residents");
  await call("alex.reid", "/api/residents?open=alex&page=residents");
  const log = (await call("priya.shah", "/api/access-log")).json;
  assert.ok(log.some((e) => e.who === "Alex Reid" && e.role === "admin" && e.residentId === "alex" && /Opened/.test(e.what)));
  assert.ok(log.some((e) => e.who === "Sam Patel" && /Downloaded proof letter.png/.test(e.what)));
  assert.ok(!log.some((e) => e.who === "Jo Bloggs"));
  assert.equal((await call("jo.bloggs", "/api/access-log")).status, 403);
  assert.equal((await call("sam.patel", "/api/access-log")).status, 403);
});

test("server: a worker picks up a teammate's tenant by starting a session, and loses the file when it is cancelled", async () => {
  // Put Tom Hart in Sam Patel's team: now Sam Patel sees sam, and Jo can pick sam up.
  assert.equal((await call("alex.reid", "/api/staff", { name: "Tom Hart", role: "worker", manager: "Sam Patel" })).status, 200);
  assert.deepEqual(await ids("sam.patel"), ["alex", "dee", "kit", "robin", "sam"]);
  const pick = (await call("jo.bloggs", "/api/pickup")).json;
  assert.deepEqual(pick.map((x) => x.id), ["sam"]);
  assert.deepEqual(Object.keys(pick[0]).sort(), ["id", "name", "room", "worker"]); // names and rooms only until picked up
  assert.equal((await call("jo.bloggs", "/api/start", { id: "sam", worker: "Someone Else" })).json.worker, "Jo Bloggs");
  assert.deepEqual(await ids("jo.bloggs"), ["alex", "dee", "kit", "robin", "sam"]);
  assert.equal((await call("jo.bloggs", "/api/cancel-session", { id: "sam", by: "x", reason: "Picked up by mistake" })).status, 200);
  assert.deepEqual(await ids("jo.bloggs"), ["alex", "dee", "kit", "robin"]);
  assert.ok((await call("priya.shah", "/api/access-log")).json.some((e) => e.who === "Jo Bloggs" && e.residentId === "sam" && /start/.test(e.what)));
});

test("server: a role sent by the browser is ignored", async () => {
  const r = await call("jo.bloggs", "/api/archive", { id: "alex", role: "admin", reason: "moved-on", date: "2026-12-01" });
  assert.equal(r.status, 403);
});

test("server: staff profiles: own for everyone, team for managers; only admins reset, lock or turn off sign-ins", async () => {
  assert.equal((await call("jo.bloggs", "/api/staff/profile?name=Jo%20Bloggs")).status, 200);
  assert.equal((await call("jo.bloggs", "/api/staff/profile?name=Sam%20Patel")).status, 403);
  const own = (await call("jo.bloggs", "/api/staff/profile?name=Jo%20Bloggs")).json;
  assert.equal(own.account.username, "jo.bloggs");
  assert.ok(!JSON.stringify(own).includes("scrypt")); // never a password or hash
  const team = (await call("sam.patel", "/api/staff/profile?name=Jo%20Bloggs")).json;
  assert.equal(team.account.username, undefined); // managers see status and last sign-in, not the username
  assert.deepEqual(team.can, { edit: false, assign: true, self: false });
  assert.equal((await call("sam.patel", "/api/staff/profile?name=Priya%20Shah")).status, 403);
  for (const op of ["reset", "lock", "disable"]) assert.equal((await call("sam.patel", "/api/account", { name: "Jo Bloggs", op })).status, 403);
  assert.equal((await call("sam.patel", "/api/staff", { name: "Jo Bloggs", role: "manager" })).status, 403);
  assert.equal((await call("priya.shah", "/api/account", { name: "Jo Bloggs", op: "reset" })).status, 403);

  // A new worker in Sam's team, given one tenant.
  assert.equal((await call("alex.reid", "/api/staff", { name: "Casey Leaver", role: "worker", manager: "Sam Patel" })).status, 200);
  const temp = (await call("alex.reid", "/api/account", { name: "Casey Leaver", username: "casey.leaver" })).json.temp;
  jar["casey.leaver"] = await login("casey.leaver", temp);
  assert.equal((await call("casey.leaver", "/api/residents")).status, 403); // must choose own password first
  assert.equal((await call("casey.leaver", "/api/password", { current: temp, next: "caseys-own-pass" })).status, 200);
  assert.equal((await call("sam.patel", "/api/bulk", { op: "reassign", ids: ["kit"], worker: "Casey Leaver", reason: "Sharing out" })).json.changed.length, 1);
  // Managers assign only within their team: Tom Hart's tenant sam is outside it... (Tom joined Sam's team above), Priya is not a key worker role.
  const out = await call("sam.patel", "/api/bulk", { op: "reassign", ids: ["kit"], worker: "Priya Shah", reason: "x" });
  assert.equal(out.json.changed.length, 0);

  // Reset: a fresh one-time password; the old one and open sessions stop working.
  const reset = await call("alex.reid", "/api/account", { name: "Casey Leaver", op: "reset" });
  assert.match(reset.json.temp, /^[a-z2-9]{4}-[a-z2-9]{4}-[a-z2-9]{4}$/);
  assert.equal((await call("casey.leaver", "/api/me")).status, 401);
  assert.equal((await fetch(`${base}/api/login`, { method: "POST", body: JSON.stringify({ username: "casey.leaver", password: "caseys-own-pass" }) })).status, 401);
  jar["casey.leaver"] = await login("casey.leaver", reset.json.temp);
  assert.equal((await call("casey.leaver", "/api/me")).json.mustChange, true);
  assert.ok(!JSON.stringify((await call("alex.reid", "/api/staff/profile?name=Casey%20Leaver")).json.history).includes(reset.json.temp)); // logged, password never

  // Add resident: the key worker must come from the staff list. Free text is refused with a plain message; nothing is added.
  const prop = (await call("alex.reid", "/api/properties")).json.find((p) => p.free?.length);
  const add = (worker) => call("alex.reid", "/api/residents", { name: "Free Text", age: 30, propertyId: prop.id, room: prop.free[0], moveIn: "2026-10-01", worker });
  for (const [w, msg] of [["adam", /"adam" isn't on the staff list. Pick a key worker from the list/], ["", /Pick a key worker from the list/], ["Priya Shah", /can't be a key worker/]]) {
    const res = await add(w);
    assert.equal(res.status, 400, w);
    assert.match(res.json.error, msg);
  }
  assert.ok(!(await call("alex.reid", "/api/residents")).json.some((r) => r.name === "Free Text"));

  // Turning off: Casey's tenant shows under "No key worker" straight away (never hidden), for the admin and the manager, and is counted.
  const off = await call("alex.reid", "/api/account", { name: "Casey Leaver", op: "disable", reason: "Left" });
  assert.equal(off.json.status, "disabled");
  assert.equal(off.json.unassigned, 1);
  for (const who of ["alex.reid", "sam.patel"]) {
    const cl = (await call(who, "/api/caseload")).json;
    assert.deepEqual(cl.noWorker.map((x) => [x.id, x.was]), [["kit", "Casey Leaver"]], who);
    assert.equal(cl.counts.noWorker, 1);
    assert.ok((await call(who, "/api/residents")).json.some((r) => r.id === "kit" && r.worker === "" && r.workerWhy === "Casey Leaver has left"));
  }
  assert.equal((await call("jo.bloggs", "/api/caseload")).json.noWorker.length, 0); // workers: not in their caseload
  assert.ok((await call("jo.bloggs", "/api/pickup")).json.some((x) => x.id === "kit")); // but their team can cover
  // Assigning from the list fixes it.
  assert.equal((await call("alex.reid", "/api/assign", { id: "kit", worker: "Jo Bloggs", reason: "Casey left" })).status, 200);
  assert.equal((await call("alex.reid", "/api/caseload")).json.noWorker.length, 0);
  assert.ok((await call("jo.bloggs", "/api/residents")).json.some((r) => r.id === "kit"));
  assert.equal((await call("casey.leaver", "/api/me")).status, 401);
  const tryIn = await fetch(`${base}/api/login`, { method: "POST", body: JSON.stringify({ username: "casey.leaver", password: reset.json.temp }) });
  assert.equal(tryIn.status, 403);
  assert.match((await tryIn.json()).error, /turned off/);
  const hist = (await call("alex.reid", "/api/staff/profile?name=Casey%20Leaver")).json.history.map((e) => e.op ?? e.kind);
  assert.deepEqual(hist.slice(0, 4), ["assign", "disable", "reset", "assign"]); // moved from Casey after they left
});

test("server: a housing provider sees figures for its own homes only, and a page can only run Pathway's own scripts", async () => {
  const all = (await call("alex.reid", "/api/rsl")).json, own = (await call("rhona.price", "/api/rsl")).json;
  assert.ok(all.providers.length > 1 && own.propertyCount < all.propertyCount, `${own.propertyCount} of ${all.propertyCount}`);
  assert.deepEqual(own.providers, ["Dawson"]);
  assert.equal((await call("alex.reid", "/api/rsl")).json.propertyCount, all.propertyCount); // one person's figures are never served to the other
  const rules = (await fetch(`${base}/`)).headers.get("content-security-policy");
  assert.match(rules, /script-src 'self' 'wasm-unsafe-eval' blob: 'sha256-/); assert.doesNotMatch(rules.match(/script-src[^;]*/)[0], /unsafe-inline/);
});
