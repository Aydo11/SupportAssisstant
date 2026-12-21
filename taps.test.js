// Fewer words, more taps: how their words were kept (exact quote, my words, none), and that the note says which.
// Fictional residents only.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { wordsLine, unquote, typedWords, handoverLines, openItems, sessions } from "./public/timeline.js";
import { lateText } from "./public/drafts.js";
import { writeUpFill, liveRecap } from "./public/live.js";

test("their words: a quote is exact, my words are labelled and never quoted, a reason is said plainly", () => {
  assert.equal(wordsLine("Robin", "I feel ok"), 'Robin said: "I feel ok"');
  assert.equal(wordsLine("Robin", 'Robin wants "a job" soon', { kind: "own" }), "In the worker's words, not a quote: Robin wants a job soon");
  assert.equal(wordsLine("Robin", "not asked", { kind: "own" }), "Robin was not asked for their own words.");
  assert.equal(wordsLine("Robin", "Nie mam pieniędzy", { translation: '"I have no money"' }), 'Robin said: "Nie mam pieniędzy" Translation: I have no money');
  assert.deepEqual(typedWords({ words: "He wants a job", wordsKind: "own", outcome: "Rang" }), ["Rang"], "a paraphrase is not a source for a quote");
  assert.equal(unquote('He said "he wants a job" and "yes".', ["He wants a job soon"], ["yes"]), 'He said he wants a job and "yes".');
  assert.equal(unquote('"I am ok"', ["I am ok"], ["I am ok"]), '"I am ok"', "also typed as their exact words: the quote stays");
});

test("a reason or a paraphrase never comes back later as a quote", () => {
  assert.equal(handoverLines({ words: "declined", text: "", title: "x" }).said, "");
  assert.equal(lateText({ words: "He wants a job", wkind: "own" }), "In my words, not a quote: He wants a job");
  assert.equal(lateText({ words: "I want a job" }), 'In their words: "I want a job"');
  assert.equal(lateText({ words: "I want a job", wkind: "none" }), "");
});

test("a translation kept in the visit goes beside the quote, not in it", () => {
  const live = { out: {}, caps: [{ k: "quote", text: "Nie mam pieniędzy", tr: "I have no money" }] };
  const p = writeUpFill({}, { steps: [], live, first: "Robin", me: "Jo" });
  assert.deepEqual([p.words, p.wtrans], ["Nie mam pieniędzy", "I have no money"]);
  assert.match(liveRecap({ live, first: "Robin" }), /Robin said: “Nie mam pieniędzy” \(Translation: I have no money\)/);
});

// ---------- The real server in demo mode ----------
const PORT = 37000 + Math.floor(Math.random() * 2000), dir = mkdtempSync(join(tmpdir(), "taps-")), base = `http://localhost:${PORT}`;
let server, jar = {};
before(async () => {
  server = spawn(process.execPath, ["server.js", "--demo"], { cwd: new URL(".", import.meta.url), env: { ...process.env, PORT, DATA_DIR: dir, ANTHROPIC_API_KEY: "" } });
  let out = "";
  await new Promise((ok, no) => {
    server.stderr.on("data", (d) => (out += d));
    server.stdout.on("data", (d) => { out += d; if (out.includes("Pathway on")) ok(); });
    server.on("exit", () => no(new Error(out)));
  });
  for (const [, user, pass] of out.matchAll(/^\s+\w+\s+([\w.]+)\s+(\S+)$/gm)) jar[user] = (await fetch(`${base}/api/login`, { method: "POST", body: JSON.stringify({ username: user, password: pass }) })).headers.get("set-cookie").split(";")[0];
});
after(() => { server?.kill(); rmSync(dir, { recursive: true, force: true, maxRetries: 20 }); });
const call = async (path, body) => {
  const res = await fetch(base + path, { method: body ? "POST" : "GET", headers: { cookie: jar["jo.bloggs"] }, body: body && JSON.stringify(body) });
  const text = await res.text();
  return { status: res.status, text, json: (() => { try { return JSON.parse(text); } catch { return null; } })() };
};
const resident = async () => (await call("/api/residents")).json.find((r) => r.id === "robin");
const due = new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10);
const visit = (risk, more = {}) => ({ id: "robin", worker: "Jo Bloggs", safeguarding: "none", presented: ["Calm"], home: "Tidy", residentDid: "Read the letter out and found the reference number", barriers: "None", start: "10:00", duration: "45 minutes", how: "In Person", location: "Room", present: "Robin and Jo Bloggs",
  gapAnswers: [{ q: "What did Robin do themselves?", a: "Robin read the letter out and found the reference number, then rang the office on speaker with Jo there" }],
  risks: [risk], timeOn: [{ what: risk, mins: 45 }], words: "I picked this one", answers: [], outcome: "Plan agreed",
  summary: "Read the letter together line by line and rang the office to ask for a plan. They agreed a small weekly amount and will post a letter to confirm it. Wrote the amounts in the budget sheet together, then Robin read the plan back in their own words and put the letter in the folder by the door.",
  nextSteps: [{ text: "Ring them back", due, who: "Robin" }], ...more });
const open = async () => {
  const risk = (await resident()).risks[0].name;
  assert.equal((await call("/api/prepare", { id: "robin", worker: "Jo Bloggs", open: [], choice: { title: risk, risk, by: "resident" } })).status, 200);
  assert.equal((await call("/api/start", { id: "robin" })).status, 200);
  return risk;
};
const sign = () => call("/api/approve", { id: "robin", signedBy: "Jo Bloggs", tenantSig: { reason: "Did not want to sign today" } });

test("server: my words are labelled in every copy of the note and never quoted; a translation is labelled; an old draft is unchanged", async () => {
  const risk = await open(), said = "Robin wants to pay a bit each week", label = `In the worker's words, not a quote: ${said}`;
  const old = await call("/api/write", visit(risk));
  assert.equal(old.status, 200, old.text);
  assert.match(old.json.note.sections.find((x) => /^what changed/i.test(x.heading)).text, /Robin said: "I picked this one"/);
  const tr = await call("/api/write", visit(risk, { words: "Nie mam pieniędzy", wordsTranslation: "I have no money" }));
  for (const t of [tr.json.note.sections.find((x) => /^what changed/i.test(x.heading)).text, tr.json.note.rmsDetails, tr.json.note.crmSummary]) assert.ok(t.includes('"Nie mam pieniędzy"') && t.includes("Translation: I have no money") && !t.includes('"I have no money'), t);
  const w = await call("/api/write", visit(risk, { words: said, wordsKind: "own" }));
  for (const t of [w.json.note.sections.find((x) => /^what changed/i.test(x.heading)).text, w.json.note.rmsDetails, w.json.note.crmSummary]) assert.ok(t.includes(label) && !new RegExp(`["“]${said}`).test(t), t);
  assert.deepEqual(w.json.rmsProblems, []);
  const ok = await sign();
  assert.equal(ok.status, 200, ok.text);
  const r = await resident(), n = r.notes.find((x) => x.id === ok.json.noteId);
  assert.deepEqual([n.words, n.ownWords], ["", said]);
  assert.deepEqual(sessions(r).find((x) => x.id === n.id).words, [], "not listed as their words anywhere");
});
