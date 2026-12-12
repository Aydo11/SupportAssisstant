// The assistant chat (POST /api/assistant): the real server in demo mode, signed in as each role.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const PORT = 35000 + Math.floor(Math.random() * 2000), dir = mkdtempSync(join(tmpdir(), "assistant-")), base = `http://localhost:${PORT}`;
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
after(() => { server?.kill(); rmSync(dir, { recursive: true, force: true }); });
const call = async (who, path, body) => {
  const res = await fetch(base + path, { method: body ? "POST" : "GET", headers: { cookie: jar[who] }, body: body && JSON.stringify(body) });
  const text = await res.text();
  return { status: res.status, json: (() => { try { return JSON.parse(text); } catch { return null; } })(), text };
};
const say = (who, message, id) => call(who, "/api/assistant", { message, ...(id && { id }) });

test("voice-style 'Prepare today's session for Alex' from the dashboard prepares it and offers Get ready as a button", async () => {
  const { status, json } = await say("jo.bloggs", "Prepare today's session for Alex");
  assert.equal(status, 200);
  assert.equal(json.intent, "prepare");
  assert.match(json.reply, /Alex's session is ready/);
  assert.ok(json.actions.some((a) => a.href === "#/prep/alex"));
  assert.ok(json.check);
});

test("on a resident's file: last session, overdue and changes answer from that file with links into it", async () => {
  for (const q of ["How did the last session go?", "What's overdue?", "What changed since move-in?"]) {
    const { status, json } = await say("jo.bloggs", q, "alex");
    assert.equal(status, 200, q);
    assert.ok(json.reply, q);
    assert.ok(json.links.every((l) => l.href.includes("/alex")), q);
  }
});

test("a worker can't reach another worker's tenant through the assistant", async () => {
  assert.equal((await say("jo.bloggs", "How did the last session go?", "sam")).status, 403);
  const asked = await say("jo.bloggs", "How is Sam Example getting on with money?");
  assert.equal(asked.status, 200);
  assert.ok(!asked.text.includes("Sam Example") && !asked.text.includes("#/residents/sam"), asked.text);
  assert.ok(!(await say("jo.bloggs", "Prepare today's session for Sam")).text.includes("#/prep/sam"));
});

test("the RSL and the managing agent can't use the assistant (no names, no note text)", async () => {
  assert.equal((await say("rhona.price", "who hasn't been seen this week")).status, 403);
  assert.equal((await say("lee.turner", "who hasn't been seen this week")).status, 403);
});

test("dashboard questions for a manager; a to-do is only offered, never saved until pressed; every question is logged", async () => {
  for (const q of ["who hasn't been seen this week", "which risks of 5+ have no plan", "summarise Jo's caseload", "find notes about rent"]) {
    const { status, json } = await say("sam.patel", q);
    assert.equal(status, 200, q);
    assert.ok(json.reply, q);
  }
  const todo = await say("jo.bloggs", "Remind me to call the GP surgery on Monday");
  assert.deepEqual(todo.json.actions.map((a) => [a.kind, a.text]), [["todo", "call the GP surgery on Monday"]]);
  assert.deepEqual((await call("jo.bloggs", "/api/mytodos")).json, []);
  const log = (await call("alex.reid", "/api/ailog", {})).json;
  assert.ok(log.some((e) => e.action === "assistant" && e.who === "Jo Bloggs" && /Prepare today's session/.test(e.what)));
});
