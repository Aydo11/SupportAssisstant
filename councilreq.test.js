// Council lists and batches: matching a pasted list, telling the workers, marking ready, sending to the RSL, the RSL's pack.
// The rules first, then the real server signed in as each role.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Writable } from "node:stream";
import { matchLines, linesOf } from "./councillist.js";
import { raiseRequest, requestEvent, batchEvent, batchFigures, fileGaps, requestsFor } from "./public/requests.js";
import { zipStream } from "./packzip.js";
import { unzip } from "./sheetimport.js";

const people = [
  { id: "a1", name: "Alex Sample", dob: "1992-05-14", property: "10 Example Street", roomName: "Room 2", room: "Room 2, 10 Example Street" },
  { id: "b1", name: "Sam Example", dob: "1999-02-03", property: "10 Example Street", roomName: "Room 5", room: "Room 5, 10 Example Street" },
  { id: "c1", name: "Robin Placeholder", dob: "1985-08-21", property: "22 Sample Road", roomName: "Room 7", room: "Room 7, 22 Sample Road" },
  { id: "d1", name: "Kit Demo", dob: "1997-11-30", property: "4 Harbour Row", roomName: "Room 3", room: "Room 3, 4 Harbour Row" },
  { id: "d2", name: "Kit Demo", dob: "2001-01-01", property: "22 Sample Road", roomName: "Room 9", room: "Room 9, 22 Sample Road" },
];
const refsOf = (r) => [r.id, `T-${r.id.toUpperCase()}`];

test("matching: ID or reference first, then name + date of birth, then name + address; ambiguous is 'possible'; the rest not found", async () => {
  const text = "Name, DOB, Ref\nSomeone Else, 01/01/1980, T-A1\nEXAMPLE, Sam, 03/02/1999\nRobin Placeholder, Room 7, 22 Sample Road, B1 1AA\nKit Demo\nJordan Nobody, 01/01/1990";
  const { lines, counts } = await matchLines(linesOf({ text }), people, { refsOf });
  assert.equal(lines.length, 5); // the heading line is left out
  assert.deepEqual(lines.map((l) => [l.status, l.match?.id ?? null, l.how ?? null]), [
    ["matched", "a1", "ID or reference"], ["matched", "b1", "Name and date of birth"], ["matched", "c1", "Name and address"], ["possible", null, null], ["none", null, null]]);
  assert.deepEqual(lines[3].options.map((o) => o.id), ["d1", "d2"]);
  assert.match(lines[3].why, /2 tenants have this name/);
  assert.deepEqual(counts, { matched: 3, possible: 1, none: 1 });
  // Name + DOB picks the right one of two people with the same name.
  assert.equal((await matchLines([["Kit Demo", "30/11/1997"]], people, { refsOf })).lines[0].match.id, "d1");
  // A wrong date of birth is never a match: a person checks it.
  assert.equal((await matchLines([["Alex Sample", "01/01/2000"]], people, { refsOf })).lines[0].status, "possible");
});

test("matching: the AI only reads lines no rule matched, and what it reads is only ever 'possible'", async () => {
  let sent = null;
  const aiRead = async (lines) => { sent = lines; return [{ n: 2, name: "Robin Placeholder", dob: "21/08/1985", ref: "", address: "" }]; };
  const { lines } = await matchLines([["T-A1"], ["Mx R. Placeholder (Robin) born 21st Aug 85"]], people, { refsOf, aiRead });
  assert.deepEqual(sent, [{ n: 2, text: "Mx R. Placeholder (Robin) born 21st Aug 85" }]); // only the lost line, never the tenant list
  assert.equal(lines[1].status, "possible");
  assert.equal(lines[1].options[0].id, "c1");
  assert.throws(() => linesOf({ text: "  \n " }), /Paste the council's list/);
});

const at = "2026-12-01T09:00:00Z", today = "2026-12-11";
const raise = () => raiseRequest({ from: "Birmingham City Council HB", requestDate: "2026-12-01", due: "2026-12-18", wants: ["notes", "risk"], residentIds: ["a1", "b1"], ref: "HB/9" }, { by: "Alex", canSee: () => true, today, n: 7, at });

test("a batch has a name and an ID; mark ready needs every item ticked, and a reason from anyone but the key worker", () => {
  const q = raise(), ev = [];
  assert.equal(q.id, "RQ-007");
  assert.equal(q.name, "Birmingham CC request HB/9");
  const go = (b, by = "Jo", role = "worker", keyWorker = "Jo") => { const e = requestEvent({ req: q.id, ...b }, q, ev, { by, role, keyWorker, gaps: ["No proofs uploaded."], at: "2026-12-05T10:00:00Z" }); ev.push(e); return e; };
  assert.throws(() => go({ id: "a1", op: "ready", items: ["notes"] }), /Not ticked: Risk assessment/);
  go({ id: "a1", op: "ready", items: ["notes", "risk"] });
  assert.throws(() => go({ id: "b1", op: "ready", items: ["notes", "risk"] }, "Alex", "admin", "Tom"), /not this tenant's key worker \(Tom is\)/);
  const e = go({ id: "b1", op: "ready", items: ["notes", "risk"], reason: "Tom is on leave" }, "Alex", "admin", "Tom");
  assert.equal(e.reason, "Tom is on leave"); // logged with the ready mark
  const mine = requestsFor("a1", [q], ev, today)[0];
  assert.equal(mine.readyMark.by, "Jo");
  assert.deepEqual(mine.readyMark.gaps, ["No proofs uploaded."]);
});

test("the batch can be sent to the RSL only when every tenant is ready, only by an admin; the RSL closes it", () => {
  const q = raise(), ev = [], ctx = (role, by = "Alex") => ({ by, role, today, at: "2026-12-06T10:00:00Z" });
  ev.push(requestEvent({ req: q.id, id: "a1", op: "ready", items: ["notes", "risk"] }, q, ev, { by: "Jo", role: "worker", keyWorker: "Jo" }));
  assert.equal(batchFigures(q, ev, today).ready, 1);
  assert.throws(() => batchEvent({ op: "send" }, q, ev, ctx("admin")), /1 of 2 tenants are not ready/);
  ev.push(requestEvent({ req: q.id, id: "b1", op: "ready", items: ["notes", "risk"] }, q, ev, { by: "Tom", role: "worker", keyWorker: "Tom" }));
  assert.equal(batchFigures(q, ev, today).status, "ready");
  assert.throws(() => batchEvent({ op: "send" }, q, ev, ctx("manager", "Sam")), /Only an admin/);
  assert.throws(() => batchEvent({ op: "download" }, q, ev, ctx("rsl", "Rhona")), /not sent this batch yet/);
  ev.push(batchEvent({ op: "send" }, q, ev, ctx("admin")));
  assert.throws(() => requestEvent({ req: q.id, id: "a1", op: "untick", item: "notes" }, q, ev, { by: "Jo", role: "worker" }), /gone to the RSL/);
  assert.equal(requestsFor("a1", [q], ev, today)[0].status, "sent");
  assert.throws(() => batchEvent({ op: "grant" }, q, ev, ctx("admin")), /Say why/);
  assert.throws(() => batchEvent({ op: "council", how: "Email" }, q, ev, ctx("admin")), /Only the RSL/);
  ev.push(batchEvent({ op: "council", how: "Secure portal", sentOn: "2026-12-10" }, q, ev, ctx("rsl", "Rhona")));
  const h = requestsFor("a1", [q], ev, today)[0];
  assert.equal(h.status, "submitted"); // highlight cleared
  assert.equal(h.submitted.council, true);
  assert.equal(h.log.length, 3); // ready, send, council: kept on the file for good
  assert.equal(batchFigures(q, ev, today).status, "council");
  assert.throws(() => batchEvent({ op: "council", how: "Email" }, q, ev, ctx("rsl", "Rhona")), /already sent this to the council/);
});

test("what's missing from the file is listed for what was asked", () => {
  const r = { notes: [], draft: { note: {} }, proofs: [], files: [{ folder: "risk", date: "2025-01-01" }], tenancy: {} };
  assert.deepEqual(fileGaps(r, ["notes", "risk", "licence", "proofs"], today), ["No support notes on file.", "A note is written but not signed yet.", "No signed risk assessment in the last year.", "No signed licence on file.", "No proofs uploaded."]);
  assert.deepEqual(fileGaps({ notes: [{}], proofs: [{ folder: "licence", date: "2026-06-01" }], files: [{ folder: "risk", date: "2026-03-01" }] }, ["notes", "risk", "licence", "proofs"], today), []);
});

test("the pack zip is written one file at a time and opens", async () => {
  const chunks = [], out = new Writable({ write(c, _, done) { chunks.push(c); done(); } }), z = zipStream(out);
  await z.add("001 Alex (T-1)/Alex - Whole file.pdf", Buffer.from("%PDF-1.4"));
  await z.add("001 Alex (T-1)/Proofs/receipt.png", Buffer.from("png"));
  await z.add("000 Cover sheet.csv", Buffer.from("No.,Tenant"));
  await z.end();
  const files = unzip(Buffer.concat(chunks));
  assert.deepEqual([...files.keys()], ["001 Alex (T-1)/Alex - Whole file.pdf", "001 Alex (T-1)/Proofs/receipt.png", "000 Cover sheet.csv"]);
  assert.equal(files.get("001 Alex (T-1)/Proofs/receipt.png")().toString(), "png");
});

// ---- The real server, on its own data folder.
const PORT = 35000 + Math.floor(Math.random() * 2000), dir = mkdtempSync(join(tmpdir(), "council-")), base = `http://127.0.0.1:${PORT}`;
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
  const buf = Buffer.from(await res.arrayBuffer()), text = buf.toString();
  return { status: res.status, json: (() => { try { return JSON.parse(text); } catch { return null; } })(), text, buf };
};
const LIST = "Alex Sample, 14/05/1992, alex\nExample, Sam, 03/02/1999\nRobin Placeholder, Room 7, 22 Sample Road\nKit Demo\nJordan Nobody, 01/01/1990";

test("server: paste a list, one batch, one message and to-do per worker, mark ready, send, the RSL's pack and the council", async () => {
  // Matching: only leads; the worker cannot.
  assert.equal((await call("jo.bloggs", "/api/requests/match", { text: LIST })).status, 403);
  const m = await call("alex.reid", "/api/requests/match", { text: LIST });
  assert.equal(m.status, 200, m.text);
  assert.deepEqual(m.json.lines.map((l) => l.status), ["matched", "matched", "matched", "possible", "none"]);
  assert.equal(m.json.ai, false); // the DPIA is not signed off: nothing went to the AI
  const ids = [...m.json.lines.filter((l) => l.match).map((l) => l.match.id), m.json.lines[3].options[0].id];
  assert.deepEqual(ids, ["alex", "sam", "robin", "kit"]);
  const q = await call("alex.reid", "/api/requests/raise", { from: "Birmingham City Council HB", requestDate: "2026-12-01", due: "2099-01-02", wants: ["notes", "licence"], ref: "HB/21", note: "Fictional", residentIds: ids });
  assert.equal(q.status, 200, q.text);
  assert.equal(q.json.name, "Birmingham CC request HB/21");
  assert.deepEqual(q.json.told.sort(), ["Jo Bloggs", "Tom Hart"]); // one per key worker
  // Jo: one chat message listing only Jo's 3 tenants, and one to-do with the due date.
  const chats = (await call("jo.bloggs", "/api/chats")).json, chat = (chats.chats ?? chats).find((c) => c.kind === "direct" && (c.with === "Alex Reid" || c.name === "Alex Reid" || c.pair?.includes("Alex Reid")));
  assert.ok(chat, JSON.stringify(chats).slice(0, 400));
  const msgs = (await call("jo.bloggs", `/api/chats/messages?chat=${chat.id}`)).json.messages;
  assert.equal(msgs.length, 1);
  assert.match(msgs[0].text, /3 of your residents are in Birmingham CC request HB\/21 \(RQ-\d+\), due .*Alex Sample, Robin Placeholder, Kit Demo/);
  assert.ok(!msgs[0].text.includes("Sam Example"));
  const todos = (await call("jo.bloggs", "/api/mytodos")).json.filter((t) => t.text.includes(q.json.id));
  assert.deepEqual(todos.map((t) => [t.text, t.due]), [[`Get 3 files ready for Birmingham CC request HB/21 (${q.json.id})`, "2099-01-02"]]);
  // Mark ready: Jo on her own; the admin for Tom's tenant with a reason; the worker can't send.
  for (const id of ["alex", "robin", "kit"]) assert.equal((await call("jo.bloggs", "/api/requests/update", { id, req: q.json.id, op: "ready", items: ["notes", "licence"] })).status, 200);
  assert.match((await call("jo.bloggs", "/api/requests/send", { req: q.json.id })).json.error, /don't have access/);
  assert.match((await call("alex.reid", "/api/requests/send", { req: q.json.id })).json.error, /1 of 4 tenants are not ready/);
  assert.match((await call("alex.reid", "/api/requests/update", { id: "sam", req: q.json.id, op: "ready", items: ["notes", "licence"] })).json.error, /Say why/);
  const done = await call("alex.reid", "/api/requests/update", { id: "sam", req: q.json.id, op: "ready", items: ["notes", "licence"], reason: "Tom is on leave" });
  assert.equal(done.json.readyMark.reason, "Tom is on leave");
  assert.ok(Array.isArray(done.json.readyMark.gaps));
  // The RSL (Dawson) sees the batch before it is sent, with figures only and only its own tenants (Robin's property is Concept's).
  const before = (await call("rhona.price", "/api/rsl/batches")).json, row = before.rows.find((r) => r.id === q.json.id);
  assert.equal(row.tenants, 3);
  assert.equal(row.status, "ready");
  assert.ok(!JSON.stringify(before).includes("Robin") && !JSON.stringify(before).includes("Alex Sample"));
  assert.equal((await call("rhona.price", `/api/rsl/pack?id=${q.json.id}`)).status, 409); // not sent yet
  // Sent without names: the RSL is told and can't download names; the explanation says what is needed.
  const sent = await call("alex.reid", "/api/requests/send", { req: q.json.id });
  assert.deepEqual(sent.json.told, ["Rhona Price"]);
  const detail = (await call("rhona.price", `/api/rsl/batch?id=${q.json.id}`)).json;
  assert.equal(detail.canDownload, false);
  assert.ok(detail.tenantList.every((t) => /^T-/.test(t.ref) && !/Alex Sample|Sam Example|Kit Demo/.test(JSON.stringify(t))));
  const refused = await call("rhona.price", `/api/rsl/pack?id=${q.json.id}`);
  assert.equal(refused.status, 403);
  assert.match(refused.text, /Ask the managing agent's admin to allow names/);
  // The admin allows names, with the reason; the RSL downloads the pack: a folder per tenant (her 3) and a cover sheet.
  assert.equal((await call("rhona.price", "/api/requests/grant", { req: q.json.id, reason: "x" })).status, 403);
  assert.equal((await call("alex.reid", "/api/requests/grant", { req: q.json.id, reason: "The council needs names to match their claims" })).status, 200);
  const pack = await call("rhona.price", `/api/rsl/pack?id=${q.json.id}`);
  assert.equal(pack.status, 200, pack.text.slice(0, 200));
  const names = [...unzip(pack.buf).keys()], folders = [...new Set(names.filter((n) => n.includes("/")).map((n) => n.split("/")[0]))];
  assert.equal(folders.length, 3);
  assert.ok(folders.every((f) => /^\d{3} (Alex Sample|Sam Example|Kit Demo) \(T-[0-9A-F]+\)$/.test(f)), folders.join());
  assert.ok(names.includes("000 Cover sheet.csv") && names.includes("000 Cover sheet.pdf"));
  assert.ok(folders.every((f) => names.some((n) => n.startsWith(`${f}/`) && n.endsWith(".pdf")) && names.some((n) => n.startsWith(`${f}/`) && n.endsWith(".csv"))));
  assert.match(unzip(pack.buf).get("000 Cover sheet.csv")().toString(), /Sam Example,T-[0-9A-F]+,Northgate Support Partners/);
  // Another RSL's tenant (Robin) is never in it; a worker can't download it.
  assert.ok(!names.some((n) => n.includes("Robin")));
  assert.equal((await call("jo.bloggs", `/api/rsl/pack?id=${q.json.id}`)).status, 403);
  // Marked sent to the council with a receipt: the batch is closed and the history stays on each file.
  assert.equal((await call("alex.reid", "/api/rsl/council", { req: q.json.id, how: "Email" })).status, 403);
  const closed = await call("rhona.price", "/api/rsl/council", { req: q.json.id, how: "Secure portal", sentOn: new Date().toISOString().slice(0, 10), file: { name: "receipt.png", type: "image/png", data: Buffer.from("ok").toString("base64") } });
  assert.equal(closed.status, 200, closed.text);
  const log = (await call("rhona.price", `/api/rsl/batch?id=${q.json.id}`)).json;
  assert.equal(log.status, "council");
  assert.deepEqual(log.log.map((e) => e.op), ["send", "grant", "download", "council"]); // refused downloads hand over nothing, so only the real one is a download
  const alex = (await call("jo.bloggs", "/api/residents")).json.find((r) => r.id === "alex").requests.find((x) => x.id === q.json.id);
  assert.equal(alex.open, false);
  assert.equal(alex.submitted.council, true);
  assert.deepEqual(alex.log.map((e) => e.op), ["ready", "send", "grant", "council"]);
  // Every pack download is in the access log, per tenant.
  assert.ok((await call("alex.reid", "/api/access-log")).text.includes(`In the records pack for ${q.json.id}`));
});
