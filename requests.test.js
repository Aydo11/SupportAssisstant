// Record requests (public/requests.js): the rules, then the real server signed in as each role.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { todoItems } from "./public/planner.js";
import { itemsFor } from "./public/oversight.js";
import { raiseRequest, requestEvent, requestsFor, requestList, addedAfter, tone, requestsCsv } from "./public/requests.js";

const today = "2026-12-11", see = (id) => ["a", "b", "c"].includes(id);
const raise = (b = {}) => raiseRequest({ from: "Birmingham City Council HB", requestDate: "2026-12-01", due: "2026-12-20", wants: ["notes", "risk"], residentIds: ["a", "b"], ref: "HB-1", ...b }, { by: "Alex", canSee: see, today, n: 1, at: "2026-12-01T09:00:00Z" });

test("one request covers several tenants; bad input is refused in plain words", () => {
  const q = raise();
  assert.equal(q.id, "RQ-001");
  assert.deepEqual(q.residentIds, ["a", "b"]);
  assert.throws(() => raise({ residentIds: [] }), /Tick at least one tenant/);
  assert.throws(() => raise({ residentIds: ["a", "z"] }), /not in your team/);
  assert.throws(() => raise({ from: "Other" }), /Say who asked/);
  assert.throws(() => raise({ due: "2026-11-01" }), /due date/);
  assert.throws(() => raise({ requestDate: "2026-12-12" }), /today or before/);
  assert.throws(() => raise({ wants: [] }), /what they want/);
});

test("highlight: open, due soon (2 days), overdue, cleared only by submitting", () => {
  assert.equal(tone("2026-12-20", today), "open");
  assert.equal(tone("2026-12-13", today), "soon");
  assert.equal(tone("2026-12-11", today), "soon");
  assert.equal(tone("2026-12-10", today), "overdue");
  const q = raise({ due: "2026-12-10" }), ev = [];
  const go = (b, role = "worker", by = "Jo") => ev.push(requestEvent({ req: q.id, ...b }, q, ev, { by, role, staff: [{ name: "Jo" }], at: "2026-12-11T10:00:00Z" }));
  assert.equal(requestsFor("a", [q], ev, today)[0].status, "overdue");
  go({ id: "a", op: "tick", item: "notes" });
  go({ id: "a", op: "tick", item: "risk" });
  assert.equal(requestsFor("a", [q], ev, today)[0].ready, 2);
  assert.equal(requestsFor("a", [q], ev, today)[0].open, true); // ready is not submitted
  assert.throws(() => go({ id: "a", op: "submit", how: "Email" }), /Only a manager, auditor or admin/);
  go({ id: "a", op: "submit", how: "Email", sentOn: "2026-12-11" }, "admin", "Alex");
  const a = requestsFor("a", [q], ev, today)[0];
  assert.equal(a.open, false);
  assert.equal(a.status, "submitted");
  assert.equal(a.took, 10);
  assert.equal(requestsFor("b", [q], ev, today)[0].status, "overdue"); // the other tenant is still waiting
  assert.throws(() => go({ id: "a", op: "tick", item: "notes" }), /already submitted/);
  assert.throws(() => go({ id: "b", op: "submit", how: "Email" }, "admin"), /Not ready yet: Support notes, Risk assessment/);
});

test("history is kept: submitted and withdrawn requests stay on the tenant, with their log", () => {
  const q1 = raise(), q2 = { ...raise({ from: "Concept" }), id: "RQ-002" }, ev = [];
  const opts = { by: "Alex", role: "admin", at: "2026-12-05T10:00:00Z" };
  ev.push(requestEvent({ req: q1.id, id: "a", op: "submit", how: "Post", note: "Sent what we had" }, q1, ev, opts));
  assert.throws(() => requestEvent({ req: q2.id, op: "withdraw", reason: "x" }, q2, ev, { ...opts, role: "manager" }), /Only an admin/);
  ev.push(requestEvent({ req: q2.id, op: "withdraw", reason: "Council sent it in error" }, q2, ev, opts));
  const hist = requestsFor("a", [q1, q2], ev, today);
  assert.deepEqual(hist.map((q) => [q.id, q.status]), [["RQ-002", "withdrawn"], ["RQ-001", "submitted"]]);
  assert.deepEqual(hist[1].submitted.missing, ["notes", "risk"]);
  assert.equal(hist[1].log.length, 1);
  assert.equal(requestsFor("b", [q1, q2], ev, today)[1].status, "open"); // b was not submitted on q1
  const list = requestList([q1, q2], ev, today, (id) => id === "a");
  assert.deepEqual(list.map((q) => [q.id, q.status, q.tenants.length]), [["RQ-001", "submitted", 1], ["RQ-002", "withdrawn", 1]]);
  assert.match(requestsCsv(list, (id) => `Tenant ${id}`), /RQ-002,Concept,HB-1,.*Tenant a,Withdrawn/);
});

test("anything added to the file after the request date is marked, never hidden", () => {
  const notes = [
    { date: "2026-11-20", created: "2026-11-20", lateEntries: [] },
    { date: "2026-11-25", created: "2026-12-03", lateEntries: [] }, // written after the request
    { date: "2026-11-28", created: "2026-11-28", lateEntries: [{ date: "2026-12-04", createdAt: "2026-12-04T09:00:00Z", author: "Jo" }] },
    { date: "2026-12-05", created: "2026-12-05", lateEntries: [] }, // a new session after the request: real work, not marked
  ];
  const proofs = [{ name: "old.pdf", date: "2026-11-01", uploadedAt: "x" }, { name: "licence.pdf", date: "2026-12-02", uploadedAt: "x", folder: "licence" }];
  const out = addedAfter({ notes, proofs, assessments: [{ date: "2026-12-06" }] }, "2026-12-01");
  assert.deepEqual(out.map((x) => x.kind), ["notes", "notes", "licence", "risk"]);
  assert.match(out[0].what, /Note for 2026-11-25 written on 2026-12-03/);
});

test("an open request is on the key worker's and the manager's to-do list and the dashboard until submitted", () => {
  const q = requestsFor("a", [raise({ due: "2026-12-10" })], [], today)[0], r = { id: "a", name: "Tenant A", worker: "Jo", property: "P", moveIn: "2026-10-01", notes: [], risks: [], proofs: [], requests: [q] };
  assert.match(todoItems([r], { name: "Jo", role: "worker" }, today).find((x) => x.kind === "request").text, /Birmingham City Council HB \(ref HB-1\): 0 of 2 ready/);
  assert.ok(todoItems([r], { name: "Ann", role: "manager" }, today).some((x) => x.kind === "request"));
  assert.ok(!todoItems([r], { name: "Kay", role: "worker" }, today).some((x) => x.kind === "request"));
  assert.equal(itemsFor(r, today).find((x) => x.kind === "Records request overdue").level, 0);
  assert.ok(!itemsFor({ ...r, requests: [{ ...q, open: false, status: "submitted" }] }, today).some((x) => /request/i.test(x.kind)));
});

// ---- The real server, on its own data folder.
const PORT = 33000 + Math.floor(Math.random() * 2000), dir = mkdtempSync(join(tmpdir(), "requests-")), base = `http://localhost:${PORT}`;
let server, jar = {};
before(async () => {
  server = spawn(process.execPath, ["server.js", "--demo"], { cwd: new URL(".", import.meta.url), env: { ...process.env, PORT, DATA_DIR: dir, ANTHROPIC_API_KEY: "" } });
  let out = "";
  await new Promise((ok, no) => {
    server.stderr.on("data", (d) => (out += d));
    server.stdout.on("data", (d) => { out += d; if (out.includes("Pathway on")) ok(); });
    server.on("exit", () => no(new Error(out)));
  });
  for (const [, user, pass] of out.matchAll(/^\s+\w+\s+([\w.]+)\s+(\S+)$/gm)) {
    const res = await fetch(`${base}/api/login`, { method: "POST", body: JSON.stringify({ username: user, password: pass }) });
    jar[user] = res.headers.get("set-cookie").split(";")[0];
  }
});
after(() => { server?.kill(); rmSync(dir, { recursive: true, force: true, maxRetries: 20 }); });
const call = async (who, path, body) => {
  const res = await fetch(base + path, { method: body ? "POST" : "GET", headers: { cookie: jar[who] }, body: body && JSON.stringify(body) });
  const text = await res.text();
  return { status: res.status, json: (() => { try { return JSON.parse(text); } catch { return null; } })(), text };
};
const body = { from: "Birmingham City Council HB", requestDate: "2026-12-01", due: "2099-01-01", wants: ["notes", "licence"], ref: "HB/77", residentIds: ["alex", "sam"] };

test("server: admin raises for several tenants; the worker sees and ticks their own; only managers, auditors and admins submit", async () => {
  const q = await call("alex.reid", "/api/requests/raise", body);
  assert.equal(q.status, 200, q.text);
  // The manager cannot raise for a tenant outside their team (sam's key worker is in another team); workers cannot raise at all.
  assert.match((await call("sam.patel", "/api/requests/raise", body)).json.error, /not in your team/);
  assert.equal((await call("sam.patel", "/api/requests/raise", { ...body, residentIds: ["alex"] })).status, 200);
  assert.equal((await call("jo.bloggs", "/api/requests/raise", { ...body, residentIds: ["alex"] })).status, 403);
  // Jo sees the highlight on Alex, never Sam.
  const jo = (await call("jo.bloggs", "/api/residents")).json, alex = jo.find((r) => r.id === "alex");
  assert.equal(alex.requests.filter((x) => x.open).length, 2);
  assert.ok(!jo.some((r) => r.id === "sam"));
  assert.deepEqual((await call("jo.bloggs", "/api/requests")).json.list.map((x) => x.tenants.map((t) => t.id)), [["alex"], ["alex"]]);
  assert.equal((await call("jo.bloggs", "/api/requests/update", { id: "sam", req: q.json.id, op: "tick", item: "notes" })).status, 403);
  for (const item of ["notes", "licence"]) assert.equal((await call("jo.bloggs", "/api/requests/update", { id: "alex", req: q.json.id, op: "tick", item })).status, 200);
  assert.match((await call("jo.bloggs", "/api/requests/update", { id: "alex", req: q.json.id, op: "submit", how: "Email" })).json.error, /Only a manager, auditor or admin/);
  // The auditor has a manager's rights for every tenant; agent and RSL get nothing.
  assert.equal((await call("priya.shah", "/api/requests")).json.list.length, 2);
  assert.equal((await call("priya.shah", "/api/requests/update", { id: "alex", req: q.json.id, op: "tick", item: "notes" })).status, 200);
  for (const u of ["lee.turner", "rhona.price"]) assert.equal((await call(u, "/api/requests")).status, 403, u);
  assert.ok(!(await call("lee.turner", "/api/residents")).text.includes("HB/77"));
  assert.equal((await call("sam.patel", "/api/requests/withdraw", { req: q.json.id, reason: "x" })).status, 403);
  // The admin submits with the receipt; Alex's highlight clears, the history stays.
  const sent = await call("alex.reid", "/api/requests/update", { id: "alex", req: q.json.id, op: "submit", how: "Secure portal", file: { name: "receipt.png", type: "image/png", data: Buffer.from("receipt").toString("base64") } });
  assert.equal(sent.status, 200, sent.text);
  assert.equal(sent.json.status, "submitted");
  const file = await call("jo.bloggs", `/api/request-file?req=${q.json.id}&file=${encodeURIComponent(sent.json.submitted.file.file)}`);
  assert.equal(file.text, "receipt");
  const after = (await call("alex.reid", "/api/residents")).json;
  assert.equal(after.find((r) => r.id === "alex").requests.find((x) => x.id === q.json.id).status, "submitted");
  assert.equal(after.find((r) => r.id === "sam").requests[0].open, true); // still highlighted until submitted
  // The file audit takes the request date from the request, so its "written after the records were requested" rule runs.
  const audit = await call("alex.reid", "/api/audit", { id: "alex" });
  assert.equal(audit.json.requestDate, "2026-12-01", audit.text);
});
