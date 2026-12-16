// Minimum words of the worker's own in each free-text box of a session (SESSION_RULES.boxes): the count under each box,
// what blocks signing (required boxes) and what only hints (the rest), and Elaborate asking instead of padding when too short.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SESSION_RULES, ownIn, ownWords, boxRule, wordsNote, shortBoxes, sessionLeft, signProblem } from "./public/timeline.js";
import { shortAsks, elabWords } from "./public/aicore.js";
import { partOf } from "./public/writeup.js";

const w = (n) => "word ".repeat(n).trim();

test("one list of minimums; What you did keeps its 50", () => {
  const min = Object.fromEntries(SESSION_RULES.boxes.map((b) => [b.key, b.min]));
  assert.deepEqual(min, { summary: 50, residentDid: 8, safeguardingNote: 15, outcome: 15, barriers: 8, presentedNote: 6, tell: 40, step: 6, followup: 5 });
  assert.deepEqual(SESSION_RULES.boxes.filter((b) => b.required).map((b) => b.key), ["summary", "residentDid", "safeguardingNote"]);
  assert.equal(SESSION_RULES.minWordsDid, 50);
  for (const el of ["words", "well", "feltw", "q0", "home"]) assert.equal(boxRule(el), undefined, `${el}: their exact words (or a tap) have no minimum`);
  assert.equal(boxRule("n2").key, "step");
  assert.equal(boxRule("fu-c0").key, "followup");
  assert.equal(boxRule("sum").key, "summary");
});

test("own words: what is in the box less what Elaborate added, per box (older drafts: aiAddedWords)", () => {
  const i = { summary: w(60), outcome: w(20), aiAdded: { summary: 25, outcome: 12 } };
  assert.equal(ownIn(i, "summary"), 35);
  assert.equal(ownIn(i, "outcome"), 8);
  assert.equal(ownIn({ summary: w(60), aiAddedWords: 10 }), 50);
  assert.equal(ownWords({ summary: w(60), aiAddedWords: 10 }), 50);
  assert.equal(ownIn({ residentDid: w(3), aiAdded: { residentDid: 9 } }, "residentDid"), 0); // never below nothing
});

test("the line under a box: a tick when met, Add for required, a gentle hint for the rest", () => {
  assert.deepEqual(wordsNote(w(12), 0, "outcome"), { text: "12 of 15 words. 3 more would help, or tap Write it out fully.", met: false });
  assert.deepEqual(wordsNote(w(15), 0, "outcome"), { text: "✓ 15 words (15 needed)", met: true });
  assert.deepEqual(wordsNote(w(40), 0, "sum"), { text: "40 of 50 words. Add 10 more, or tap Write it out fully.", met: false });
  assert.deepEqual(wordsNote(w(70), 30, "sum"), { text: "40 of 50 words. Add 10 more, or tap Write it out fully.", met: false }); // Elaborate's 30 don't count
  assert.equal(wordsNote("Rang the GP", 0, "n1").text, "3 of 6 words. 3 more would help, or tap Write it out fully.");
  assert.deepEqual(wordsNote("None", 0, "barriers"), { text: "✓", met: true }); // "None" is a full answer
  assert.deepEqual(wordsNote("anything", 0, "words"), { text: "", met: true });
  assert.deepEqual(wordsNote("", 0, "rdid"), { text: "At least 8 words of your own.", met: false });
  assert.deepEqual(wordsNote("", 0, "barriers"), { text: "Aim for 8 words or more.", met: false });
});

test("required boxes under their minimum are in What's still needed and stop signing; optional ones never do", () => {
  const base = { start: "10:00", duration: "45 minutes", location: "Room", present: "Alex and Jo", presented: ["Settled"], home: "Clean and tidy", safeguarding: "none", risks: ["Money"],
    summary: w(50), timeOn: [{ what: "Money", mins: 45 }], residentDid: w(8), words: "Good", outcome: "Paid", barriers: "Busy" };
  const steps = [{ text: "Call GP", due: "2026-12-17", who: "Jo" }];
  assert.deepEqual(sessionLeft(base, steps), []); // short outcome and barriers: hints only
  const short = { ...base, residentDid: "Rang the office" };
  assert.deepEqual(sessionLeft(short, steps).find((x) => x.key === "residentWords"), { key: "residentWords", step: "did", ask: "Add 5 more words of your own to What they did themselves." });
  assert.equal(partOf("residentWords"), "rdid");
  const draft = { input: { ...short, nextSteps: steps }, note: { rmsDetails: w(250) } };
  assert.equal(signProblem(draft), "Add 5 more words of your own to What they did themselves.");
  draft.input = { ...draft.input, residentDid: w(12), aiAdded: { residentDid: 6 } }; // elaborated to 12, only 6 typed
  assert.equal(signProblem(draft), "Add 2 more words of your own to What they did themselves.");
  draft.input.aiAdded.residentDid = 4;
  assert.equal(signProblem(draft), "");
});

test("a safeguarding worry needs 15 of the worker's own words, only when one was raised", () => {
  const i = { safeguarding: "concern", safeguardingNote: "Bruise on arm" };
  assert.deepEqual(shortBoxes(i).map((b) => [b.key, b.left]), [["safeguardingNote", 12]]);
  assert.equal(sessionLeft(i).find((x) => x.key === "sgWords").ask, "Add 12 more words of your own to The safeguarding worry.");
  assert.equal(partOf("sgWords"), "safe");
  assert.deepEqual(shortBoxes({ safeguarding: "none", safeguardingNote: "Bruise on arm" }), []);
  assert.deepEqual(shortBoxes({ residentDid: "", summary: "" }), []); // empty boxes are asked for by the checklist instead
});

test("Elaborate's questions when too few words, and its length per box", () => {
  assert.deepEqual(shortAsks("resident", "Alex"), ["What did Alex do themselves?", "Did Alex make a call, fill in a form or bring something?"]);
  assert.equal(shortAsks("step")[0], "Who will do it, and by when?");
  assert.ok(shortAsks("unknown").length >= 1);
  for (const k of ["did", "resident", "outcome", "barriers", "safeguarding", "seemed", "home", "tell", "step", "followup"]) assert.ok(shortAsks(k).length <= 2 && shortAsks(k).every((q) => q.endsWith("?")));
  assert.deepEqual(elabWords("step"), [8, 25]);
  assert.deepEqual(elabWords("tell"), [120, 250]);
});

// ---- The real server, demo AI, on its own data folder (as drafts.test.js).
const PORT = 35000 + Math.floor(Math.random() * 2000), dir = mkdtempSync(join(tmpdir(), "minwords-")), base = `http://localhost:${PORT}`;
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
const call = async (path, body) => {
  const res = await fetch(base + path, { method: "POST", headers: { cookie: jar["jo.bloggs"] }, body: JSON.stringify(body) });
  return { status: res.status, json: await res.json() };
};

test("server: under 5 words Elaborate asks instead of writing; the answers then count as typed", async () => {
  const short = await call("/api/elaborate", { id: "alex", kind: "resident", label: "What they did themselves", text: "rang council" });
  assert.equal(short.status, 200);
  assert.deepEqual([short.json.ok, short.json.after], [false, ""]);
  assert.match(short.json.reason, /^Not enough/);
  assert.deepEqual(short.json.questions, ["What did Alex do themselves?", "Did Alex make a call, fill in a form or bring something?"]);
  const answered = await call("/api/elaborate", { id: "alex", kind: "resident", label: "What they did themselves", text: "rang council", answers: [{ q: "What did Alex do themselves?", a: "gave his reference number" }] });
  assert.ok(answered.json.ok, answered.json.reason);
  assert.match(answered.json.after, /reference number/);
  for (const t of [answered.json.after, ...(answered.json.removed ?? [])]) assert.doesNotMatch(t, /focus|followed on|\/10|plan/i); // nothing from the plan or last time is sent, so none comes back
  const did = await call("/api/elaborate", { id: "alex", kind: "did", label: "What you did together", text: "went through the bank app with alex and rang the job centre about his claim" });
  assert.ok(did.json.ok, did.json.reason);
  assert.doesNotMatch(did.json.after, /focus|followed on|\/10|risk|plan goal/i);
  assert.ok(Array.isArray(did.json.removed) && Array.isArray(did.json.added));
  const asked = await call("/api/elaborate", { id: "alex", kind: "outcome", label: "What came out of it", text: "appt booked tues", ask: "Tidy this box" }); // the assistant's tidy rewrites, never asks
  assert.notEqual(asked.json.reason, short.json.reason);
});
