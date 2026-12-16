// The assistant chat (POST /api/assistant): the real server in demo mode, signed in as each role.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { recentTurns, idsIn, CHAT_CHARS } from "./airoutes.js";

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
after(() => { server?.kill(); rmSync(dir, { recursive: true, force: true, maxRetries: 20 }); });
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

test("'Check the risk assessment' goes through every risk on that file: 5+ with no plan, and risks not worked on", async () => {
  const { status, json } = await say("jo.bloggs", "Check the risk assessment: anything missing, out of date or not followed up?", "alex");
  assert.equal(status, 200);
  assert.equal(json.intent, "riskcheck");
  assert.match(json.reply, /risk assessment has \d+ risks/);
  assert.ok(json.links.every((l) => l.href.includes("/alex")));
});

test("a worker can't reach another worker's tenant through the assistant", async () => {
  assert.equal((await say("jo.bloggs", "How did the last session go?", "sam")).status, 403);
  const asked = await say("jo.bloggs", "How is Sam Example getting on with money?");
  assert.equal(asked.status, 200);
  const answer = JSON.stringify({ reply: asked.json.reply, links: asked.json.links, actions: asked.json.actions }); // the title is the worker's own words
  assert.ok(!answer.includes("Sam Example") && !answer.includes("/sam"), answer);
  assert.ok(!(await say("jo.bloggs", "Prepare today's session for Sam")).text.includes("#/prep/sam"));
});

test("the RSL and the managing agent get page help only: no names, no note text, no saved chat", async () => {
  for (const who of ["rhona.price", "lee.turner"]) {
    const file = await call(who, "/api/assistant", { message: "How did the last session go?", id: "alex" }); // never a resident's file: refused, or page help only
    assert.ok(file.status === 403 || (/can't answer questions about residents/.test(file.json.reply) && !file.json.links.length), file.text);
    const asked = await call(who, "/api/assistant", { message: "who hasn't been seen this week", page: { page: "governance" } });
    assert.equal(asked.status, 200, who);
    assert.match(asked.json.reply, /can't answer questions about residents/);
    assert.ok(!/Alex|Sam|Kit|#\/residents\//.test(JSON.stringify(asked.json)), asked.text);
    const help = (await call(who, "/api/assistant", { message: "What do I do here?", page: { page: "governance" } })).json;
    assert.equal(help.intent, "here");
    assert.match(help.reply, /Governance|homes you oversee/);
    assert.equal(help.chatId, "");
  }
  assert.equal((await call("rhona.price", "/api/assistant/chats")).status, 403);
});

// ---------- Page help: "What do I do here?", "Why can't I sign?", "How do I…?" ----------
const SAY_PAGE = { page: "session", step: "say", filled: [], empty: ["The resident's own words"], left: [{ ask: "Add what they said, in their words.", step: "say", box: "words" }, { ask: "Pick or write a next step, with a date and who does it.", step: "next" }] };
test("'What do I do here?' on a session step answers for that step in 2 to 4 lines, with a jump to the missing box", async () => {
  const { status, json } = await call("jo.bloggs", "/api/assistant", { message: "I'm stuck. What do I do here?", id: "alex", page: SAY_PAGE });
  assert.equal(status, 200);
  assert.equal(json.intent, "here");
  const lines = json.reply.split("\n");
  assert.ok(lines.length >= 2 && lines.length <= 4, json.reply);
  assert.match(json.reply, /own words/);
  assert.match(json.reply, /Add what they said/);
  assert.deepEqual(json.actions.find((a) => a.kind === "jump"), { kind: "jump", label: "Go to the missing box", href: "#/session/alex/say", focus: "words" });
});

test("'Why can't I sign?' lists what blocks Approve; 'What's a late entry?' explains the rule", async () => {
  const sign = (await call("jo.bloggs", "/api/assistant", { message: "Why can't I sign?", id: "alex", page: { page: "check", step: "sign", blocked: [{ button: "Approve and sign", why: ["Tick to say you have read the note and it is accurate."] }] } })).json;
  assert.equal(sign.intent, "rule");
  assert.match(sign.reply, /Tick to say you have read the note/);
  const late = (await call("jo.bloggs", "/api/assistant", { message: "What's a late entry?", id: "alex", page: { page: "visit" } })).json;
  assert.match(late.reply, /never changed/);
  assert.ok(late.actions.some((a) => a.kind === "walk" && a.guide === "Write a late entry"));
});

test("'How do I write a late entry?' answers from the Help guide, with Show me and Take me there; an unknown task is not made up", async () => {
  const how = (await call("jo.bloggs", "/api/assistant", { message: "How do I write a late entry?", id: "alex", page: { page: "residents" } })).json;
  assert.equal(how.intent, "howto");
  assert.match(how.reply, /Guide: Write a late entry/);
  assert.match(how.reply, /Tap Add late entry/);
  assert.deepEqual(how.actions.map((a) => a.label), ["Show me", "Take me there"]);
  assert.equal(how.actions[1].href, "#/residents/alex/sessions");
  const none = (await call("jo.bloggs", "/api/assistant", { message: "How do I bake a cake?", page: { page: "today" } })).json;
  assert.match(none.reply, /don't have a guide/);
  assert.deepEqual(none.actions.map((a) => a.href), ["#/help"]);
});

test("chosen boxes: one request gives one change per box, each applied on its own; at most 6 boxes; empty ones are skipped", async () => {
  const boxes = [{ label: "What you did together", text: "rang housing benefit. gave ref", kind: "did" }, { label: "What came out of it", text: "appt booked tues", kind: "outcome" }, { label: "Their room", text: "", kind: "home" }];
  const a = (await call("jo.bloggs", "/api/assistant", { message: "Tidy these boxes", id: "robin", boxes, page: { page: "session", step: "did" } })).json;
  assert.equal(a.intent, "change");
  const edits = a.actions.filter((x) => x.kind === "edit");
  assert.deepEqual(edits.map((x) => [x.box, x.before]), [[0, boxes[0].text], [1, boxes[1].text]]);
  assert.match(a.reply, /2 of 3 boxes/);
  assert.match(a.reply, /"Their room" is empty/);
  for (const k of [0, 1]) {
    const res = (await call("jo.bloggs", "/api/assistant/apply", { chatId: a.chatId, turn: a.turn, action: a.actions.indexOf(edits[k]), decision: "yes", fields: {} })).json;
    assert.deepEqual([res.box, res.after], [true, edits[k].after]);
  }
  const many = (await call("jo.bloggs", "/api/assistant", { message: "Tidy these boxes", id: "robin", boxes: [...Array(9)].map((_, i) => ({ label: `Box ${i}`, text: `words ${i}` })) })).json;
  assert.ok(many.actions.filter((x) => x.kind === "edit").length <= 6);
});

test("a stuck question is logged by its page only, never its words", async () => {
  await call("jo.bloggs", "/api/assistant", { message: "I'm stuck on the purple elephant", id: "alex", page: SAY_PAGE });
  const log = (await call("alex.reid", "/api/ailog", {})).json;
  assert.ok(log.some((e) => e.what === "Page help on Write up and sign / What did they say?" && e.who === "Jo Bloggs"));
  assert.ok(!JSON.stringify(log).includes("purple elephant"));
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

// ---------- Saved chats ----------
const chats = (who, resident = "") => call(who, `/api/assistant/chats${resident ? `?resident=${resident}` : ""}`).then((x) => x.json);
const open = (who, chat) => call(who, `/api/assistant/chat?chat=${chat}`);

test("every question is saved in the asker's chat; reopening gives every turn back; the list has no messages", async () => {
  const a = (await say("jo.bloggs", "How did the last session go?", "kit")).json;
  const b = (await call("jo.bloggs", "/api/assistant", { message: "What's overdue?", id: "kit", chatId: a.chatId })).json;
  assert.equal(b.chatId, a.chatId);
  assert.equal(a.title, "How did the last session go?");
  const list = await chats("jo.bloggs", "kit");
  assert.deepEqual(list.map((c) => [c.id, c.count]), [[a.chatId, 2]]);
  assert.equal(list[0].turns, undefined);
  assert.ok(!(await chats("jo.bloggs")).some((c) => c.id === a.chatId)); // the dashboard list is a different place
  const c = (await open("jo.bloggs", a.chatId)).json;
  assert.deepEqual(c.turns.map((t) => t.q), ["How did the last session go?", "What's overdue?"]);
  assert.deepEqual(c.turns[1].out.links, b.links);
});

test("follow-ons: 'and what about Robin?' keeps the question; 'make that shorter' reworks the last answer; a pressed button stays pressed", async () => {
  const a = (await say("jo.bloggs", "How did the last session go?", "alex")).json;
  const next = (m, id = "alex") => call("jo.bloggs", "/api/assistant", { message: m, id, chatId: a.chatId }).then((x) => x.json);
  const b = await next("And what about Robin?");
  assert.equal(b.intent, "last");
  assert.ok(b.links.every((l) => l.href.includes("/robin")));
  const s = await next("Make that shorter");
  assert.equal(s.intent, "rephrase");
  assert.ok(s.reply.length <= b.reply.length);
  const p = (await say("jo.bloggs", "Prepare today's session for Alex")).json;
  assert.equal((await call("jo.bloggs", "/api/assistant/chats", { op: "acted", chatId: p.chatId, turn: 0, action: 0, done: "Opened" })).status, 200);
  assert.equal((await open("jo.bloggs", p.chatId)).json.turns[0].out.actions[0].done, "Opened");
});

test("chats are the owner's only; rename and delete by the owner; deleted chats are hidden but kept", async () => {
  const a = (await say("jo.bloggs", "who hasn't been seen this week")).json;
  assert.equal((await open("sam.patel", a.chatId)).status, 404);
  assert.equal((await open("alex.reid", a.chatId)).status, 404);
  assert.ok(!(await chats("sam.patel")).some((c) => c.id === a.chatId));
  assert.equal((await call("sam.patel", "/api/assistant/chats", { op: "rename", chatId: a.chatId, title: "x" })).status, 400);
  assert.equal((await call("sam.patel", "/api/assistant", { message: "and Kit?", chatId: a.chatId })).status, 400);
  assert.equal((await call("jo.bloggs", "/api/assistant/chats", { op: "rename", chatId: a.chatId, title: "Weekly check" })).status, 200);
  assert.equal((await chats("jo.bloggs")).find((c) => c.id === a.chatId).title, "Weekly check");
  await call("jo.bloggs", "/api/assistant/chats", { op: "delete", chatId: a.chatId });
  assert.ok(!(await chats("jo.bloggs")).some((c) => c.id === a.chatId));
  assert.equal((await open("jo.bloggs", a.chatId)).status, 404);
  assert.equal((await call("rhona.price", "/api/assistant/chats")).status, 403);
  assert.ok((await call("alex.reid", "/api/ailog", {})).json.some((e) => e.what === "Deleted chat: Weekly check")); // still in the audit trail
});

test("a worker loses a resident's chats when the tenant is reassigned", async () => {
  const a = (await say("jo.bloggs", "What's overdue?", "robin")).json;
  const d = (await say("jo.bloggs", "which risks of 5+ have no plan")).json; // a dashboard answer that mentions Robin
  assert.equal((await call("alex.reid", "/api/assign", { ids: ["robin"], worker: "Tom Hart", id: "robin", residentId: "robin" })).status, 200);
  assert.ok(!(await chats("jo.bloggs", "robin")).some((c) => c.id === a.chatId));
  assert.equal((await open("jo.bloggs", a.chatId)).status, 404);
  const turns = (await open("jo.bloggs", d.chatId)).json.turns;
  assert.equal(turns[0].hidden, true);
  assert.ok(!JSON.stringify(turns).includes("Robin"));
});

test("the context sent with a follow-on is capped", () => {
  const turns = Array.from({ length: 50 }, (_, i) => ({ q: `question ${i} ${"x".repeat(900)}`, out: { reply: "y".repeat(900) } }));
  const h = recentTurns(turns);
  assert.ok(h.length <= CHAT_CHARS);
  assert.ok(h.includes("question 49") && !h.includes("question 43"));
  assert.deepEqual(idsIn({ residentId: "kit", out: { links: [{ href: "#/visit/alex/a1" }, { href: "#/residents/kit" }], actions: [{ href: "#/prep/robin" }] } }), ["kit", "alex", "robin"]);
});

// ---------- Edits: proposed by the assistant, applied only by the worker ----------
const alex = async (who = "jo.bloggs") => (await call(who, "/api/residents")).json.find((r) => r.id === "alex");
const apply = (who, a, extra = {}) => call(who, "/api/assistant/apply", { chatId: a.chatId, turn: a.turn, action: a.actions.findIndex((x) => x.kind === "edit"), ...extra });

test("nothing changes until Apply; Apply goes in the record's history and the AI log; it can't be applied twice; Not now changes nothing", async () => {
  const a = (await say("jo.bloggs", "Add a task: ring the council about the bins by 2099-01-01", "alex")).json;
  const p = a.actions.find((x) => x.kind === "edit");
  assert.equal(p.after, "ring the council about the bins (due Thu 1 Jan)");
  assert.ok(!(await alex()).actions?.some((x) => /council about the bins/.test(x.text)));
  assert.equal((await apply("jo.bloggs", a)).status, 200);
  const r = await alex();
  assert.ok(r.actions.some((x) => x.text === "ring the council about the bins" && x.due === "2099-01-01" && x.by === "Jo Bloggs"));
  assert.deepEqual(r.assistantEdits.map((e) => [e.by, e.what]), [["Jo Bloggs", "Add a task for Alex"]]);
  assert.match((await apply("jo.bloggs", a)).text, /already dealt with/);
  const log = (await call("alex.reid", "/api/ailog", {})).json;
  assert.ok(log.some((e) => e.what === "Suggested by the assistant, applied by Jo Bloggs: Add a task for Alex" && /After: ring the council/.test(e.outcome)));
  const b = (await say("jo.bloggs", "Move the weekly budget to the needs folder", "alex")).json;
  assert.equal((await apply("jo.bloggs", b, { decision: "no" })).json.done, "Not applied");
  assert.ok(!(await alex()).fileEvents?.length);
});

test("files and tasks go through the same routes: move a file, link it to a session, mark a next step done", async () => {
  for (const q of ["Move the GP registration letter to the needs folder", "Link weekly budget to the 2026-11-26 session", "Mark check the budget done because we checked it together"]) {
    const a = (await say("jo.bloggs", q, "alex")).json;
    assert.ok(a.actions.some((x) => x.kind === "edit"), `${q}: ${a.reply}`);
    assert.equal((await apply("jo.bloggs", a)).status, 200, q);
  }
  const r = await alex();
  assert.equal(r.fileEvents.length, 2);
  assert.ok(r.actionEvents.some((e) => e.status === "done" && e.reason === "we checked it together"));
});

test("a signed note is never changed: the assistant drafts a late entry, dated today in the worker's name", async () => {
  const notes = (await alex()).notes, n = notes.at(-1);
  const a = (await call("jo.bloggs", "/api/assistant", { message: "Fix the note", id: "alex", noteId: n.id })).json;
  const p = a.actions.find((x) => x.kind === "edit");
  assert.match(a.reply, /Signed notes never change/);
  assert.equal(p.route, "POST /api/late-entry");
  assert.equal((await apply("jo.bloggs", a, { fields: { text: "Rent was paid on Friday, not Thursday.", reason: "Wrong day written" } })).status, 200);
  const after = (await alex()).notes.find((x) => x.id === n.id);
  assert.equal(after.text, n.text);
  assert.deepEqual(after.lateEntries.map((l) => [l.author, l.text, l.reason]), [["Jo Bloggs", "Rent was paid on Friday, not Thursday.", "Wrong day written"]]);
});

test("never: signing, a risk score, profile details; only allowed routes can be applied", async () => {
  const before = (await alex()).risks;
  for (const q of ["Change Alex's money score to 5", "Sign the note", "Update Alex's phone number"]) {
    const a = (await say("jo.bloggs", q, "alex")).json;
    assert.ok(!a.actions.some((x) => x.kind === "edit"), q);
  }
  assert.deepEqual((await alex()).risks, before);
  const { EDIT_ROUTES } = await import("./airoutes.js");
  assert.ok(!EDIT_ROUTES["POST /api/approve"] && !EDIT_ROUTES["POST /api/guided/sign"] && !EDIT_ROUTES["POST /api/actions"]({ op: "plan" }));
});

test("tidying a box: a proposal from the worker's own words, nothing saved by the server", async () => {
  const a = (await call("jo.bloggs", "/api/assistant", { message: "Tidy this box", id: "alex", box: { label: "What you did", kind: "did", text: "went to job centre. alex said \"I want work\"" } })).json;
  const p = a.actions.find((x) => x.kind === "edit");
  assert.equal(p?.box, 0, a.reply); // the first (here the only) box
  assert.ok(p.after.includes('"I want work"'));
  assert.equal((await apply("jo.bloggs", a)).json.box, true);
});

test("the RSL and agent can't apply; a worker can't apply a change on a tenant they lost", async () => {
  const a = (await say("jo.bloggs", "Add a task: call Kit's landlord")).json;
  assert.equal((await apply("rhona.price", a)).status, 403);
  assert.equal((await apply("lee.turner", a)).status, 403);
  assert.equal((await call("alex.reid", "/api/assign", { id: "kit", worker: "Tom Hart" })).status, 200);
  assert.equal((await apply("jo.bloggs", a)).status, 403);
  assert.equal((await say("jo.bloggs", "Add a task: call the landlord", "kit")).status, 403);
});

test("wellbeing check: asks for what's missing, drafts from the worker's words, saves time-stamped only on Apply", async () => {
  const ask1 = (await say("jo.bloggs", "Log a wellbeing check for Alex", "alex")).json;
  assert.ok(!ask1.actions.some((x) => x.kind === "edit"));
  assert.match(ask1.reply, /how Alex seemed.*safeguarding/);
  const a = (await say("jo.bloggs", "Wellbeing check for Alex: doing well, no concerns, said 'I'm sleeping better'", "alex")).json;
  const p = a.actions.find((x) => x.kind === "edit");
  assert.match(p.after, /Presented: Doing well\. Safeguarding: no concerns today/);
  const before = (await alex()).notes.length;
  assert.equal((await apply("jo.bloggs", a, { fields: { line: "Alex said \"I'm sleeping better\"." } })).status, 200);
  const n = (await alex()).notes.at(-1);
  assert.equal((await alex()).notes.length, before + 1);
  assert.equal(n.supportType, "Welfare Check");
  assert.match(n.text, /sleeping better.*Presented: Doing well/);
  assert.ok(n.createdAt && n.worker === "Jo Bloggs");
});

test("the weekly plan: the assistant proposes a one-week swap by the same rules, nothing changes until Apply, the old version is kept", async () => {
  assert.equal((await call("jo.bloggs", "/api/plan", { id: "alex", weeks: 4 })).status, 200);
  const before = (await alex()).roadmap.weeks.map((w) => w.title);
  const a = (await say("jo.bloggs", "Alex is fed up with budgeting, can we do cooking this week?", "alex")).json;
  const p = a.actions.find((x) => x.kind === "edit");
  const n = Number(p.after.match(/^Week (\d+): Cooking \(Alex's choice\)\. .+ moves to week (\d+)\./)?.[1]); // this week, or next if this week had a session
  assert.ok(n === 1 || n === 2);
  assert.deepEqual((await alex()).roadmap.weeks.map((w) => w.title), before); // only a proposal
  assert.equal((await apply("jo.bloggs", a, { fields: { reason: "Alex is fed up with budgeting" } })).status, 200);
  const r = await alex(), swap = r.roadmap.swaps.at(-1);
  assert.equal(r.roadmap.weeks[n - 1].title, "Cooking");
  assert.deepEqual(r.roadmap.weeks.filter((w) => w.week !== n).map((w) => w.title), before); // nothing lost: everything moved back one week
  assert.deepEqual([swap.by, swap.via, swap.reason, swap.version], ["Jo Bloggs", "assistant", "Alex is fed up with budgeting", 2]);
  assert.deepEqual(r.roadmap.versions[0].weeks.map((w) => w.title), before);
  // A bigger change is a new plan, offered as a link; a risk score is still never changed.
  const big = (await say("jo.bloggs", "She wants to work on getting a job now, can we change the whole plan?", "alex")).json;
  assert.ok(big.actions.some((x) => x.href === "#/roadmap/alex?new=1") && !big.actions.some((x) => x.kind === "edit"));
  assert.match((await say("jo.bloggs", "Change Alex's money risk score to 3", "alex")).json.reply, /can't change a risk score/);
});

test("AI button on a box: the prompt is written in with what was there; Undo leaves the exact text; Keep is recorded", async () => {
  const had = "  rang housing  benefit\n", page = { page: "session", step: "did" };
  const ask = (message, text, chatId) => call("jo.bloggs", "/api/assistant", { message, id: "alex", prompt: true, boxes: [{ label: "What you did together", text, kind: "did" }], page, ...(chatId && { chatId }) });
  const r0 = await ask("say we rang the GP and booked for Monday", had), a = r0.json;
  assert.equal(r0.status, 200, r0.text);
  const edit = a.actions.find((x) => x.kind === "edit");
  assert.equal(edit.before, had); // exactly as typed, spaces and all: what Undo leaves in the box
  assert.match(edit.after, /rang the GP and booked for Monday/);
  assert.match(edit.after, /housing\s+benefit/i); // what was already there is kept
  const undo = (await call("jo.bloggs", "/api/assistant/apply", { chatId: a.chatId, turn: a.turn, action: a.actions.indexOf(edit), decision: "no" })).json;
  assert.equal(undo.done, "Not applied");
  // Logged in the same chat as the next prompt; Keep returns the words to write in.
  const b = (await ask("make it shorter", "", a.chatId)).json;
  assert.equal(b.chatId, a.chatId);
  assert.match(b.reply, /Tell me what to write/); // only an instruction, and an empty box: nothing to write from
  const c = (await ask("add that Alex chose the date", "We rang the GP.", a.chatId)).json, e2 = c.actions.find((x) => x.kind === "edit");
  const kept = (await call("jo.bloggs", "/api/assistant/apply", { chatId: c.chatId, turn: c.turn, action: c.actions.indexOf(e2), decision: "yes" })).json;
  assert.equal(kept.after, e2.after);
  assert.equal(kept.box, true);
});
