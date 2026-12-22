// Help after a hard session (public/debrief.js, POST /api/assistant intent "debrief"): facts from signed notes, a safe plan, never a dead end.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { debriefFacts, codePlan, cleanDebrief, debriefText, SAFE_FIRST, hardVisit, planWords, offerHtml } from "./public/debrief.js";
import { MODELS, schemas } from "./ai.js";

const PORT = 37000 + Math.floor(Math.random() * 2000), dir = mkdtempSync(join(tmpdir(), "debrief-")), base = `http://localhost:${PORT}`;
let server; const jar = {};
before(async () => {
  server = spawn(process.execPath, ["server.js", "--demo"], { cwd: new URL(".", import.meta.url), env: { ...process.env, PORT, DATA_DIR: dir, ANTHROPIC_API_KEY: "" } });
  let out = "";
  await new Promise((ok, no) => { server.stderr.on("data", (d) => (out += d)); server.stdout.on("data", (d) => { out += d; if (out.includes("Pathway on")) ok(); }); server.on("exit", () => no(new Error(out))); });
  for (const [, u, p] of out.matchAll(/^\s+\w+\s+([\w.]+)\s+(\S+)$/gm)) jar[u] = (await fetch(`${base}/api/login`, { method: "POST", body: JSON.stringify({ username: u, password: p }) })).headers.get("set-cookie").split(";")[0];
});
after(() => { server?.kill(); rmSync(dir, { recursive: true, force: true, maxRetries: 20 }); });
const say = async (who, message, id) => { const r = await fetch(`${base}/api/assistant`, { method: "POST", headers: { cookie: jar[who] }, body: JSON.stringify({ message, id }) }); return { status: r.status, json: await r.json() }; };

test("asked after a bad session, it says what the notes show, gives a plan and opens Get ready; a plain recap still works", async () => {
  const { json } = await say("jo.bloggs", "The last session went badly. Help me with the next one", "alex");
  assert.equal(json.intent, "debrief");
  for (const x of ["What the notes show", "Your next session with Alex", "1. ", "For you", "your manager"]) assert.ok(json.reply.includes(x), x);
  assert.ok(json.actions.some((a) => a.href === "#/prep/alex")); assert.match(json.check, /Nothing here is saved to a note/);
  assert.equal((await say("jo.bloggs", "How did the last session go?", "alex")).json.intent, "last");
});
test("a safeguarding word in what the worker says puts tell your manager first", async () => {
  const { json } = await say("jo.bloggs", "The session went badly. They said someone is hurting me", "alex");
  assert.ok(json.reply.startsWith(SAFE_FIRST));
});
test("another worker's tenant is refused, and the RSL gets page help only", async () => {
  assert.equal((await say("jo.bloggs", "The last session went badly", "sam")).status, 403);
  assert.doesNotMatch((await say("rhona.price", "The last session went badly")).json.reply ?? "", /next session with/);
});
test("a line with a number, a link, a service or made-up quoted words is dropped; too little left means the plan made in code", () => {
  const good = [{ do: "Start with a chat", say: "How are you?" }, { do: "Do one small part", say: "" }];
  const c = cleanDebrief({ seen: 'Robin said "I hate this"', next: [...good, { do: "Ring 0121 496 0000", say: "" }, { do: "Go to Made Up Drop-in", say: "" }], ifHard: "See www.example.com", forYou: "You stayed calm.", safeguarding: false }, { source: "It went badly", names: ["Made Up Drop-in"] });
  assert.deepEqual(c, { seen: "", next: good, ifHard: "", forYou: "You stayed calm.", safeguarding: false });
  assert.equal(cleanDebrief(null), null); assert.equal(cleanDebrief({ next: [good[0]] }), null);
  const f = debriefFacts({ name: "Robin P", moveIn: "2026-01-01", risks: [], notes: [] }); assert.equal(f.last, null);
  const text = debriefText({ lines: ["The last signed session was on Mon 1 Dec."], didnt: [] }, codePlan({ didnt: [] }, "Robin"), { first: "Robin" });
  assert.match(text, /Your next session with Robin\n1\. /); assert.doesNotMatch(text, /undefined|safeguarding/);
});
test("the mode has a model, a schema and its rules in the prompt", () => {
  assert.equal(MODELS.DEBRIEF[0], "claude-sonnet-5-5"); assert.ok(schemas.DEBRIEF);
  const sys = readFileSync(new URL("./prompts/system.md", import.meta.url), "utf8"); assert.match(sys, /^- DEBRIEF:/m); assert.match(sys, /debrief \(a session went badly/);
});

test("the plan can become the next session: short enough for Write your own, and offered as a button", async () => {
  const { json } = await say("jo.bloggs", "The last session went badly. Help me with the next one", "alex"), a = json.actions.find((x) => x.kind === "plan");
  assert.equal(a.residentId, "alex"); assert.match(a.text, /^[^.]+ with Alex, at an easy pace\. 1\. /);
  const long = planWords({ next: Array.from({ length: 5 }, () => ({ do: "x".repeat(200), say: "" })) }, null, "Robin"); assert.ok(long.length <= 600); assert.doesNotMatch(long, /3\. /);
});
test("help is offered after a hard visit only, and the offer says nothing about why", () => {
  const r = (n) => ({ name: "Robin P", moveIn: "2026-01-01", risks: [], proofs: [], notes: [{ id: "n1", date: "2026-12-01", text: "Met Robin.", worker: "Jo", supportType: "Key Work", ...n }] });
  assert.equal(hardVisit(r({ barriers: "None" })), false);
  assert.equal(hardVisit(r({ stepResults: ["Rent day: done together with Robin"] })), false);
  assert.equal(hardVisit(r({ barriers: "The phone line was down" })), true);
  assert.equal(hardVisit(r({ stepResults: ["Rent day: Robin said no"] })), true);
  assert.equal(hardVisit(r({ felt: { pick: "bad" } })), true);
  assert.equal(hardVisit({ name: "Robin P", notes: [], risks: [] }), false);
  assert.match(offerHtml("Hard.", "Help me"), /data-ask-ai="The last session went badly/);
});
test("asked in a visit: a fuller answer, with what to do if it doesn't help, that knows the visit so far and the last questions", async () => {
  const r = await fetch(`${base}/api/advise`, { method: "POST", headers: { cookie: jar["jo.bloggs"] }, body: JSON.stringify({ id: "alex", ask: true, text: 'Alex said no to "Ring the council". What can I do now?', sofar: "Find the letter: Done together", earlier: "Q: a\nA: b" }) });
  const { advice } = await r.json(); assert.match(advice.why, /too much, too soon/); assert.ok(advice.ifNot && advice.askNow.length && advice.doNow.length);
  const src = readFileSync(new URL("./airoutes.js", import.meta.url), "utf8"); assert.match(src, /THIS VISIT SO FAR:/); assert.match(src, /EARLIER QUESTIONS:/);
  assert.equal(MODELS.STUCK[0], "claude-sonnet-5-5"); assert.match(readFileSync(new URL("./prompts/system.md", import.meta.url), "utf8"), /^- STUCK:/m);
});
