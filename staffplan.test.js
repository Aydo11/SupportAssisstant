import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { draftPlan, planOp, planView, planLine, activePlan, cleanActions, planTodos } from "./public/staffplan.js";
import { wordingReport, habitExamples } from "./public/wording.js";
import { ROUTE_ROLES, routeProblem } from "./access.js";
import { planItems, oversight } from "./public/oversight.js";

const today = "2026-12-12", lead = { name: "Sam Patel", role: "manager" }, jo = { name: "Jo Bloggs", role: "worker" };
const act = (text, due = "2026-12-20") => ({ text, why: "Because", due, check: "Checked at the next audit" });

// ---- Made-up notes for the wording examples.
const notes = [
  { id: "n1", date: "2026-12-01", worker: "Jo Bloggs", resident: "Kit Moss", text: "We discussed his budget, explored saving and I encouraged Kit to save. We rang the council and booked a housing appointment for 9 Dec." },
  { id: "n2", date: "2026-12-05", worker: "Jo Bloggs", resident: "Kit Moss", text: "We discussed his week and explored his worries. Kit was rude on the phone. I encouraged him and we talked about food." },
];
const rep = wordingReport(notes, { name: "Kit Moss" });

test("wording examples come from the worker's own notes and never add facts", () => {
  const ex = habitExamples(rep, "vague");
  assert.ok(ex.length >= 1 && ex.length <= 2);
  assert.match(ex[0].before, /discussed/);
  // The first example uses a fact already in that note; nothing new is made up.
  assert.equal(ex[0].fill, false);
  assert.ok(notes[0].text.includes(ex[0].after), "the better version is a sentence from the same note");
  // A note with no fact to use gets [brackets] to fill in, marked as such.
  const judging = habitExamples(rep, "judging");
  assert.ok(judging.every((x) => x.fill && /\[/.test(x.after)));
});

test("the draft plan: audit findings first, then wording habits named after the habit, each with a due date and a check", () => {
  const audit = { findings: [{ code: "copied", severity: "Critical", title: "Copied or near-identical text", detail: "A note repeats.", evidence: [{ text: "Kit Moss, session 2026-12-01" }] },
    { code: "late", severity: "Medium", title: "Notes written late", detail: "Average 3 days late.", evidence: [] }] };
  const d = draftPlan(audit, rep, today);
  assert.equal(d[0].text, "Write each note fresh for that session");
  assert.equal(d[0].due, "2026-12-19"); // Critical: 7 days
  assert.equal(d[1].due, "2027-01-02"); // Medium: 21 days
  const vague = d.find((x) => x.from === "Wording" && /Write what changed, not '/.test(x.text));
  assert.ok(vague, d.map((x) => x.text).join(" | "));
  assert.ok(vague.examples.length >= 1 && vague.check && vague.due);
  for (const a of d) assert.ok(a.text && a.why && a.due && a.check);
});

test("plan lifecycle: send, mark done with a note, overdue, ready to sign off, sign off; only one active plan", () => {
  const plans = [];
  assert.throws(() => planOp(plans, { op: "send", worker: "Jo Bloggs", actions: [] }, lead, today), /at least one action/);
  assert.throws(() => planOp(plans, { op: "send", worker: "Jo Bloggs", actions: [act("Old", "2026-12-01")] }, lead, today), /in the past/);
  assert.throws(() => planOp(plans, { op: "send", worker: "Jo Bloggs", actions: [act("A")] }, jo, today), /Only a manager/);
  const p = planOp(plans, { op: "send", worker: "Jo Bloggs", actions: [act("A"), act("B", "2026-12-13"), act("C")] }, lead, today);
  assert.equal(planView(p, today).status, "on track");
  assert.throws(() => planOp(plans, { op: "done", action: "a1", note: "x" }, lead, today), /Only the person/);
  assert.throws(() => planOp(plans, { op: "done", action: "a1", note: "" }, jo, today), /what you did/);
  planOp(plans, { op: "done", action: "a1", note: "Wrote 3 notes on the day" }, jo, today);
  assert.throws(() => planOp(plans, { op: "done", action: "a1", note: "again" }, jo, today), /already/);
  assert.deepEqual(planTodos(p, today).map((x) => x.text), ["B", "C"]);
  // A day after B's due date: overdue.
  const later = "2026-12-14", v = planView(p, later);
  assert.equal(v.status, "overdue");
  assert.equal(v.actions.find((a) => a.id === "a2").status, "overdue");
  assert.deepEqual(planLine(plans, later).overdueActions.map((a) => a.text), ["B"]);
  assert.throws(() => planOp(plans, { op: "signoff" }, lead, later), /Every action must be done/);
  planOp(plans, { op: "done", action: "a2", note: "Done" }, jo, later);
  planOp(plans, { op: "done", action: "a3", note: "Done" }, jo, later);
  assert.equal(planView(p, later).status, "ready to sign off");
  assert.equal(planView(p, later).done, 3);
  assert.throws(() => planOp(plans, { op: "signoff" }, { name: "Jo Bloggs", role: "manager" }, later), /your own plan/);
  planOp(plans, { op: "signoff" }, lead, later);
  assert.equal(planLine(plans, later).status, "signed off");
  assert.equal(activePlan(plans), null);
  // A new plan; sending another replaces it, and the replaced one is kept as finished.
  planOp(plans, { op: "send", worker: "Jo Bloggs", actions: [act("D")] }, lead, later);
  planOp(plans, { op: "send", worker: "Jo Bloggs", actions: [act("E")] }, lead, later);
  assert.equal(plans.length, 3);
  assert.equal(planView(plans[1], later).status, "finished");
  assert.equal(activePlan(plans).actions[0].text, "E");
  assert.equal(cleanActions([act("x")], today)[0].id, "a1");
});

test("overdue plan actions go on the manager's oversight list, opening the worker audit", () => {
  const plans = { "Jo Bloggs": { status: "overdue", done: 1, total: 3, overdue: 1, overdueActions: [{ text: "Quote the resident", due: "2026-12-10" }] }, "Tom Hart": { status: "on track", done: 0, total: 2, overdue: 0, overdueActions: [] } };
  const items = planItems(plans);
  assert.equal(items.length, 1);
  assert.equal(items[0].href, "#/worker/Jo%20Bloggs");
  assert.match(items[0].text, /Quote the resident \(due 2026-12-10\)/);
  assert.match(oversight([], today, "manager", plans), /Action plan overdue/);
  assert.equal(oversight([], today, "agent", plans), "");
});

test("routes: plans are refused to the RSL and the managing agent", () => {
  for (const r of ["GET /api/staffplan", "POST /api/staffplan", "GET /api/staffplans"]) {
    assert.ok(ROUTE_ROLES[r]);
    for (const role of ["rsl", "agent"]) assert.ok(routeProblem({ role }, r));
    for (const role of ["worker", "manager", "auditor", "admin"]) assert.equal(routeProblem({ role }, r), null);
  }
});

// ---- The real server, with demo sign-ins, on its own data folder.
const PORT = 35000 + Math.floor(Math.random() * 2000), dir = mkdtempSync(join(tmpdir(), "plan-")), base = `http://localhost:${PORT}`;
let server, jar = {};
before(async () => {
  server = spawn(process.execPath, ["server.js", "--demo"], { cwd: new URL(".", import.meta.url), env: { ...process.env, PORT, DATA_DIR: dir, ANTHROPIC_API_KEY: "" } });
  let out = "";
  await new Promise((ok, no) => {
    server.stderr.on("data", (d) => (out += d));
    server.stdout.on("data", (d) => { out += d; if (out.includes("Pathway on")) ok(); });
    server.on("exit", () => no(new Error(out)));
  });
  for (const [, u, p] of out.matchAll(/^\s+\w+\s+([\w.]+)\s+(\S+)$/gm)) {
    const res = await fetch(`${base}/api/login`, { method: "POST", body: JSON.stringify({ username: u, password: p }) });
    jar[u] = res.headers.get("set-cookie").split(";")[0];
  }
});
after(() => { server?.kill(); rmSync(dir, { recursive: true, force: true, maxRetries: 20 }); });
const call = async (u, path, body) => {
  const res = await fetch(base + path, { method: body ? "POST" : "GET", headers: { cookie: jar[u] }, body: body && JSON.stringify(body) });
  const text = await res.text();
  return { status: res.status, json: (() => { try { return JSON.parse(text); } catch { return null; } })() };
};
const PDF = Buffer.from("%PDF-1.4\n%%EOF").toString("base64");

test("server: send to the worker in chat with a PDF, the worker marks done, sign-off, the audit log, and who sees what", async () => {
  const soon = new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10); // due dates must not be in the past
  const send = await call("alex.reid", "/api/staffplan", { op: "send", worker: "Jo Bloggs", actions: [act("Write notes on the day", soon), act("Quote the resident", soon)], pdf: { name: "Plan.pdf", type: "application/pdf", data: PDF } });
  assert.equal(send.status, 200, JSON.stringify(send.json));
  assert.equal(send.json.status, "on track");
  // The worker: sees it, and gets it in a one-to-one chat with the PDF.
  const mine = await call("jo.bloggs", "/api/staffplan");
  assert.equal(mine.json.active.total, 2);
  const chats = (await call("jo.bloggs", "/api/chats")).json.chats, msgs = (await call("jo.bloggs", `/api/chats/messages?chat=${chats[0].id}`)).json.messages;
  const m = msgs.find((x) => x.share?.kind === "staffplan");
  assert.ok(m && m.attach?.name === "Plan.pdf" && m.share.total === 2);
  // Workers see only their own plan; the RSL and the agent nothing.
  assert.equal((await call("jo.bloggs", "/api/staffplan?w=Tom%20Hart")).status, 403);
  assert.deepEqual(Object.keys((await call("jo.bloggs", "/api/staffplans")).json), ["Jo Bloggs"]);
  for (const u of ["rhona.price", "lee.turner"]) assert.equal((await call(u, "/api/staffplans")).status, 403);
  // The manager sees their team (Jo), not Tom Hart, who is not in Sam Patel's team. Admins and auditors see everyone.
  const sam = (await call("sam.patel", "/api/staffplans")).json;
  assert.ok(sam["Jo Bloggs"] && !sam["Tom Hart"]);
  assert.equal((await call("sam.patel", "/api/staffplan?w=Tom%20Hart")).status, 403);
  assert.ok((await call("priya.shah", "/api/staffplans")).json["Tom Hart"]);
  // Only Jo marks Jo's actions done; nobody signs off early.
  assert.equal((await call("sam.patel", "/api/staffplan", { op: "done", worker: "Jo Bloggs", action: "a1", note: "x" })).status, 403);
  assert.equal((await call("jo.bloggs", "/api/staffplan", { op: "done", worker: "Jo Bloggs", action: "a1", note: "Wrote all 4 notes on the day this week" })).json.done, 1);
  assert.equal((await call("sam.patel", "/api/staffplan", { op: "signoff", worker: "Jo Bloggs" })).status, 400);
  assert.equal((await call("jo.bloggs", "/api/staffplan", { op: "done", worker: "Jo Bloggs", action: "a2", note: "Quoted Kit in each note" })).json.status, "ready to sign off");
  assert.equal((await call("jo.bloggs", "/api/staffplan", { op: "signoff", worker: "Jo Bloggs" })).status, 403);
  assert.equal((await call("sam.patel", "/api/staffplan", { op: "signoff", worker: "Jo Bloggs" })).json.status, "signed off");
  // Both the send and the sign-off are in Jo's History (the staff audit log).
  const hist = (await call("alex.reid", "/api/staff/profile?name=Jo%20Bloggs")).json.history.filter((e) => e.kind === "plan");
  assert.deepEqual(hist.map((e) => `${e.op} by ${e.by}`).sort(), ["sent by Alex Reid", "signed off by Sam Patel"]);
});
