// Voice recap (Part 1): a failed AI read keeps the recap and can be tried again; a reply for an edited recap is ignored;
// kept facts stay; suggestions sit beside the words they came from; at most 2 questions. Fictional resident (Robin), demo AI.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runRecap } from "./public/recap.js";
import { statusAsk, gapQuestions, suggestionRows, sourceOf, tellBoxes, readTell, checkTell } from "./public/tell.js";

const RECAP = "Met Robin in their room at 10am for 40 minutes. We drafted the housing benefit application together but it has not been sent yet. Next step: Robin to check the payslips by Friday.";

test("a failed read keeps the recap, the same text is tried again, and only the version read is marked as read", async () => {
  const saved = { tell: RECAP };
  let now = RECAP;
  const still = (t) => now === t;
  const fail = await runRecap(saved.tell, async () => { throw new Error("The AI is busy"); }, still);
  assert.equal(fail.failed, true);
  assert.equal(saved.tell, RECAP); // nothing lost
  assert.equal(saved.told, undefined); // not marked as read
  const ok = await runRecap(saved.tell, async (t) => ({ said: t }), still);
  assert.equal(ok.ok, true);
  assert.equal(ok.read, RECAP);
  // Edited while the read was out: the reply is ignored, whatever it says.
  let release;
  const pending = runRecap(RECAP, () => new Promise((r) => (release = r)), still);
  now = `${RECAP} Robin seemed calm.`;
  release({ outcome: "Application sent" });
  assert.deepEqual(await pending, { stale: true });
  // Moved to another session or resident while it was out: ignored too, even a failure.
  assert.deepEqual(await runRecap(now, async () => { throw new Error("x"); }, () => false), { stale: true });
});

test("only an open status is asked about, and never more than 2 questions", () => {
  assert.equal(statusAsk("We filled in the application form together."), "Was the application sent today, or is it still a draft?");
  assert.equal(statusAsk(RECAP), ""); // "not been sent yet" settles it
  assert.equal(statusAsk("We drafted the letter. We'll send it Tuesday."), ""); // a plan to send: still a draft, said
  const asks = gapQuestions("We drafted the referral together. We will check it.", { nextSteps: [{ text: "We will check it.", who: "", due: "" }, { text: "Ring the GP", who: "", due: "" }] });
  assert.deepEqual(asks, ["Was the referral sent today, or is it still a draft?", "Who agreed to check it, and when?"]);
});

test("each suggestion sits beside the words of the recap it came from, in its own section", () => {
  const x = checkTell(RECAP, readTell(RECAP, { first: "Robin", worker: "Jo Bloggs", today: "2026-12-14" }), { today: "2026-12-14" });
  const rows = suggestionRows(x, RECAP);
  const out = rows.find((r) => r.key === "outcome");
  assert.equal(out.sec, "changed");
  assert.equal(out.from, "We drafted the housing benefit application together but it has not been sent yet.");
  assert.equal(rows.find((r) => r.key === "n0").sec, "next");
  assert.equal(sourceOf(RECAP, "Something nobody said at all"), "");
  // "We'll send it Tuesday" is a proposed future action, never an outcome.
  const plan = readTell("We drafted the letter together. We'll send it Tuesday.", { first: "Robin", worker: "Jo Bloggs", today: "2026-12-14" });
  assert.equal(plan.nextSteps[0].text, "We'll send it Tuesday.");
  assert.equal(plan.nextSteps[0].due, "2026-12-15");
  assert.doesNotMatch(plan.outcome, /send/i);
});

// ---------- The whole recap on the demo server ----------
const PORT = 41500 + Math.floor(Math.random() * 400), dir = mkdtempSync(join(tmpdir(), "voicerecap-")), url = `http://localhost:${PORT}`;
let server, cookie = "";
before(async () => {
  server = spawn(process.execPath, ["server.js", "--demo"], { cwd: new URL(".", import.meta.url), env: { ...process.env, PORT, DATA_DIR: dir, ANTHROPIC_API_KEY: "" } });
  let out = "";
  await new Promise((ok, no) => { server.stdout.on("data", (d) => { out += d; if (out.includes("Pathway on")) ok(); }); server.stderr.on("data", (d) => (out += d)); server.on("exit", () => no(new Error(out))); });
  const [, user, pass] = out.match(/^\s+worker\s+([\w.]+)\s+(\S+)$/m);
  cookie = (await fetch(`${url}/api/login`, { method: "POST", body: JSON.stringify({ username: user, password: pass }) })).headers.get("set-cookie").split(";")[0];
});
after(() => { server?.kill(); rmSync(dir, { recursive: true, force: true, maxRetries: 20 }); });
const call = async (path, body) => { const res = await fetch(url + path, { method: body ? "POST" : "GET", headers: { cookie }, body: body && JSON.stringify(body) }); const text = await res.text(); return { status: res.status, text, json: (() => { try { return JSON.parse(text); } catch { return null; } })() }; };

test("server: dictated draft, AI failure, retry, an edit in flight; the note says drafted and not sent exactly once", async () => {
  const id = "robin", r0 = (await call("/api/residents")).json.find((x) => x.id === id), risk = r0.risks[0].name;
  assert.equal((await call("/api/prepare", { id, worker: "Jo Bloggs", open: [], choice: { title: "Sort out my money", risk, why: "Their choice", by: "resident" } })).status, 200);
  await call("/api/start", { id });
  const boxes = {}; // the write-up boxes: a kept suggestion is the worker's own
  let recap = RECAP;
  const still = (t) => recap === t, tell = (text) => call("/api/tell", { id, text }).then((x) => (x.status === 200 ? x.json : Promise.reject(new Error(x.text))));
  // 1. The AI fails (a mock): the recap is kept and nothing is filled.
  assert.equal((await runRecap(recap, async () => { throw new Error("busy"); }, still)).failed, true);
  // 2. Try again with the same words: the server reads them; the worker keeps What came out of it.
  const got = await runRecap(recap, tell, still);
  assert.equal(got.ok, true);
  const { box } = tellBoxes(got.x);
  assert.match(box.outcome, /drafted the housing benefit application together but it has not been sent yet/);
  boxes.outcome = box.outcome; // Keep
  assert.deepEqual(gapQuestions(recap, got.x), []); // the status is settled and the step has who and when: nothing to ask
  // 3. The worker edits the recap while the next read is out: that reply is ignored; the kept fact stays.
  const pending = runRecap(recap, tell, still);
  recap = `${RECAP} Robin seemed calm.`;
  assert.deepEqual(await pending, { stale: true });
  assert.equal(boxes.outcome, box.outcome);
  // 4. Read the new version: a box already kept is never filled again.
  const again = await runRecap(recap, tell, still);
  for (const [k, v] of Object.entries(tellBoxes(again.x).box)) boxes[k] ||= v;
  assert.equal(boxes.outcome, box.outcome);
  // 5. Write and sign the note from the kept boxes.
  const w = await call("/api/write", { id, safeguarding: "none", presented: ["Calm"], home: "Tidy", residentDid: "Robin found their payslips and read out the figures", barriers: "None", start: "10:00", duration: "40 minutes", how: "In Person", location: "Their room", present: "Robin and Jo Bloggs",
    risks: [risk], timeOn: [{ what: risk, mins: 40 }], words: "I want this sorted before Christmas", summary: "Read the council letter about housing benefit together and went through each question on the form, with Robin giving the answers and finding their payslips.",
    outcome: boxes.outcome, answers: [], gapAnswers: [{ q: "What did Robin do themselves?", a: "Robin found the payslips and read out the figures." }],
    nextSteps: [{ text: "Check the payslips", due: new Date(Date.now() + 4 * 864e5).toISOString().slice(0, 10), who: "Robin" }] });
  assert.equal(w.status, 200, w.text);
  // The full note (for RMS) and the sections shown on screen each say it once.
  for (const note of [w.json.note.rmsDetails, w.json.note.sections.map((x) => x.text).join("\n")]) {
    assert.equal(note.match(/draft/gi)?.length, 1, note);
    assert.equal(note.match(/not been sent/gi)?.length, 1, note);
    assert.doesNotMatch(note, /\bsubmitted\b|\bwas sent\b|\bhas been sent\b/i);
  }
});
