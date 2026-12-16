// "Tell me about the visit" (fill the write-up from what the worker says), the kind-of-contact hint, and the warnings while writing.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readTell, checkTell, kindHint, tellBoxes, dueFrom } from "./public/tell.js";
import { draftWarnings, patternFlags } from "./public/aicore.js";
import { liveSteps, writeUpFill } from "./public/live.js";

const SAID = `Met Alex in his room at 2pm for 45 minutes. We rang the council together about the rent letter. Alex filled in the form himself. The arrears plan was booked for £5 a week. He said "I feel calmer about money now". He seemed tired. No safeguarding worries. Next step: Alex to post the form by Friday.`;

test("Tell me fills the boxes from what was said and leaves the rest empty", () => {
  const x = checkTell(SAID, readTell(SAID, { first: "Alex", worker: "Jo Bloggs", today: "2026-12-14" }), { today: "2026-12-14" });
  assert.equal(x.contactKind, "session");
  assert.equal(x.mode, "In Person");
  assert.equal(x.where, "Resident's room");
  assert.equal(x.minutes, 45);
  assert.equal(x.start, "14:00");
  assert.match(x.did, /We rang the council together/);
  assert.equal(x.residentDid, "Alex filled in the form himself.");
  assert.match(x.outcome, /arrears plan was booked/);
  assert.deepEqual(x.presented, ["Tired"]);
  assert.equal(x.safeguarding, "none");
  assert.deepEqual(x.nextSteps, [{ text: "Alex to post the form by Friday.", who: "Alex", due: "2026-12-18" }]);
  // Unsaid: nothing filled in, so it stays in What's still needed.
  const thin = checkTell("We looked at the budget together.", readTell("We looked at the budget together.", { first: "Alex" }));
  assert.deepEqual([thin.where, thin.minutes, thin.start, thin.outcome, thin.residentDid, thin.safeguarding, thin.quotes, thin.nextSteps, thin.presented], ["", null, "", "", "", "", [], [], []]);
  const { box, picks } = tellBoxes(thin);
  assert.deepEqual(Object.keys(box), ["sum"]);
  assert.deepEqual(picks, {});
});

test("quotes are kept exactly; reworded quotes and invented numbers or names are dropped", () => {
  const x = checkTell(SAID, readTell(SAID, { first: "Alex", worker: "Jo Bloggs" }));
  assert.deepEqual(x.quotes, ["I feel calmer about money now"]);
  assert.equal(tellBoxes(x).box.words, "I feel calmer about money now");
  const ai = { contactKind: "session", mode: "In Person", where: "Brighton library", minutes: 60, start: "09:30", did: "We rang the council.", residentDid: "", outcome: "Rent paid £40.",
    quotes: ["I feel calm about money now", "I feel calmer about money now"], presented: ["Tired", "Grumpy"], safeguarding: "none", safeguardingNote: "",
    nextSteps: [{ text: "Alex to post the form", who: "Sam Fox", due: "2026-12-30" }] };
  const c = checkTell(SAID, ai, { today: "2026-12-14" });
  assert.deepEqual(c.quotes, ["I feel calmer about money now"]); // the reworded one is gone
  assert.equal(c.where, ""); // never said
  assert.equal(c.minutes, null);
  assert.equal(c.start, "");
  assert.equal(c.outcome, ""); // £40 was never said
  assert.deepEqual(c.presented, ["Tired"]);
  assert.deepEqual(c.nextSteps, [{ text: "Alex to post the form", who: "", due: "" }]);
  assert.equal(dueFrom("by Friday", "2026-12-14"), "2026-12-18");
});

test("the kind of contact: a welfare check, a phone call, a missed visit and no access are spotted; a session is not", () => {
  assert.equal(kindHint("Quick welfare check at the door. Alex said he was fine and had eaten."), "welfare");
  assert.equal(kindHint("Rang Alex about the letter, he said he would bring it in."), "phone");
  assert.equal(kindHint("Alex didn't turn up, I waited 20 minutes."), "missed");
  assert.equal(kindHint("Knocked twice, no answer. Left a card."), "noaccess");
  assert.equal(kindHint(SAID), "");
  assert.equal(readTell("Quick welfare check at the door, all fine.").contactKind, "welfare");
});

test("warnings while writing: each one fires", () => {
  const rules = (w) => w.map((f) => f.rule);
  assert.deepEqual(rules(draftWarnings({ outcome: "", steps: [] })), ["no-outcome", "no-next-step"]);
  assert.deepEqual(rules(draftWarnings({ outcome: "Booked", steps: [{ text: "Post the form", who: "Alex", due: "" }] })), ["next-step-gap"]);
  assert.match(draftWarnings({ outcome: "Booked", steps: [{ text: "Post it" }] })[0].reason, /no who does it and no by when/);
  assert.deepEqual(rules(draftWarnings({ texts: ["Alex rang [agency name]"], outcome: "x", steps: [{ text: "a", who: "b", due: "c" }] })), ["placeholder"]);
  const ctx = { today: "2026-12-14", hasProof: true, others: ["Sam Taylor"], staff: ["Jo Bloggs", "Sam Patel"] };
  assert.ok(patternFlags("He said he feels unsafe at night", ctx).some((f) => f.rule === "safeguarding-word"));
  assert.ok(patternFlags("We discussed his budget", ctx).some((f) => f.rule === "talk-only"));
  assert.ok(patternFlags("Sam Taylor was in the kitchen", ctx).some((f) => f.rule === "other-resident"));
  assert.ok(!patternFlags("Sam came with me", ctx).some((f) => f.rule === "other-resident")); // Sam Patel is staff
});

test("the session screen still records Done, Not today and They said no, and feeds the write-up (with Tell me kept)", () => {
  const steps = liveSteps({ guide: { steps: [{ title: "Ring the council" }, { title: "Fill in the form" }, { title: "Post it" }] } });
  const live = { out: { 0: { s: "done", at: "2026-12-14T10:05:00Z" }, 1: { s: "not", why: "No stamp" }, 2: { s: "no", why: "Wants to post it himself" } }, caps: [], tell: SAID };
  const fill = writeUpFill({}, { steps, live, first: "Alex", me: "Jo Bloggs", risk: "" });
  assert.ok(Object.keys(fill).length);
  assert.match(JSON.stringify(fill), /No stamp|Wants to post it himself/);
});

// ---- The real server in demo mode.
const PORT = 39000 + Math.floor(Math.random() * 2000), dir = mkdtempSync(join(tmpdir(), "tell-")), url = `http://localhost:${PORT}`;
let server, jar = {};
before(async () => {
  server = spawn(process.execPath, ["server.js", "--demo"], { cwd: new URL(".", import.meta.url), env: { ...process.env, PORT, DATA_DIR: dir, ANTHROPIC_API_KEY: "" } });
  let out = "";
  await new Promise((ok, no) => {
    server.stderr.on("data", (d) => (out += d));
    server.stdout.on("data", (d) => { out += d; if (out.includes("Pathway on")) ok(); });
    server.on("exit", () => no(new Error(out)));
  });
  for (const [, user, pass] of out.matchAll(/^\s+\w+\s+([\w.]+)\s+(\S+)$/gm)) jar[user] = (await fetch(`${url}/api/login`, { method: "POST", body: JSON.stringify({ username: user, password: pass }) })).headers.get("set-cookie").split(";")[0];
});
after(() => { server?.kill(); rmSync(dir, { recursive: true, force: true, maxRetries: 20 }); });
const call = async (path, body, who = "jo.bloggs") => {
  const res = await fetch(url + path, { method: "POST", headers: { cookie: jar[who] }, body: JSON.stringify(body) });
  return { status: res.status, json: await res.json().catch(() => null) };
};

test("server: POST /api/tell fills from the words in mock mode, keeps the quote exactly and saves nothing", async () => {
  const before = (await (await fetch(`${url}/api/residents`, { headers: { cookie: jar["jo.bloggs"] } })).json()).find((r) => r.id === "robin");
  const t = await call("/api/tell", { id: "robin", text: SAID.replaceAll("Alex", "Robin").replace(/\bhis\b/g, "their").replace("himself", "themselves") });
  assert.equal(t.status, 200);
  assert.deepEqual(t.json.quotes, ["I feel calmer about money now"]);
  assert.equal(t.json.residentDid, "Robin filled in the form themselves.");
  assert.equal(t.json.minutes, 45);
  const after = (await (await fetch(`${url}/api/residents`, { headers: { cookie: jar["jo.bloggs"] } })).json()).find((r) => r.id === "robin");
  assert.equal(after.notes.length, before.notes.length);
  assert.equal((await call("/api/tell", { id: "robin", text: "" })).status, 400);
});
