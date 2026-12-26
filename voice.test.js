// Person-centred sessions: questions like talk, what's going well, how they felt it went, the read-back, whose idea.
// (Focus choices with their wishes first are tested in focus.test.js.)
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { askAbout, strengthsQ, STRENGTHS, feltLine, toYou, readBack, readBackLine, readBackProblem, ideaOf, ideaLabel } from "./public/voice.js";
import { readyQuestions } from "./public/timeline.js";
import { liveSteps, writeUpFill } from "./public/live.js";
import { scoreNote } from "./audit.js";

test("questions from last time's steps sound like talk: second person, short, one thing, never the note's own text", () => {
  assert.equal(askAbout({ text: "Ring the GP", who: "Casey" }, "Casey"), "Last time you were going to ring the GP. How did that go?");
  assert.equal(askAbout({ text: "Casey to bring the gas letter" }, "Casey"), "Last time you were going to bring the gas letter. How did that go?");
  assert.equal(askAbout({ text: "Casey and Jo to look at bus times", who: "Casey and Jo Bloggs" }, "Casey"), "Last time we were going to look at bus times. How did that go?");
  assert.equal(askAbout({ text: "Chase the GP referral", who: "Jo Bloggs" }, "Casey"), "Last time we agreed to chase the GP referral. How did that go?");
  assert.equal(askAbout({ text: "Thu 10 Dec, check the budget lasted the week." }, "Alex"), "Last time we agreed to check the budget lasted the week. How did that go?");
  // Internal wording is never read out: the before was `Did "Check with Casey how this went: …" happen? What came of it?`
  const before = { text: "Check with Casey how this went: Plan agreed with the council for £5 a week", who: "Jo Bloggs" };
  const q = askAbout(before, "Casey");
  assert.equal(q, "How have things been for you since last time?");
  for (const x of [q, ...readyQuestions([before, { text: "Ring the GP", who: "Casey" }, { text: "Next session" }], [], 5, "Casey").map((y) => y.text)]) {
    assert.ok(!/Did "|What came of it|Check with|Plan agreed|:/.test(x), x);
    assert.match(x, /\byou\b|\bwe\b/i, "said to them");
    assert.ok(x.split(/\s+/).length <= 16, "short");
  }
});

test("the check-in has one strengths question, and their answer is carried word for word", () => {
  assert.equal(strengthsQ(true), "What's gone well since last time?");
  assert.equal(strengthsQ(false), "What are you pleased about this week?");
  assert.match(liveSteps({ mainFocus: "Money" })[0].say, /What's gone well since last time\?/);
  const said = "  i paid the gas  bill myself!! ";
  const fill = writeUpFill({}, { steps: liveSteps({ mainFocus: "Money" }), live: { out: {}, caps: [], well: said, felt: { pick: "ok", words: "bit tired but good" } }, first: "Casey", me: "Jo" });
  assert.equal(fill.well, said.trim()); // inner spaces and punctuation kept
  assert.equal(fill.felt, "ok");
  assert.equal(fill.feltw, "bit tired but good");
  assert.equal(writeUpFill({ well: "typed already" }, { steps: [], live: { out: {}, caps: [], well: "x" }, first: "Casey" }).well, undefined);
  assert.ok(STRENGTHS.every((s) => s.endsWith("?")));
});

test("how they felt it went is their words, beside the worker's view", () => {
  assert.equal(feltLine("Casey", { pick: "good", words: "I liked doing it myself" }), 'Casey said today felt: Good, "I liked doing it myself"');
  assert.equal(feltLine("Casey", { pick: "bad" }), "Casey said today felt: Not great");
  assert.equal(feltLine("Casey", { words: "long" }), 'Casey said today felt: "long"');
  assert.equal(feltLine("Casey", {}), "");
});

test("read-back is made from the note's sections, in plain lines; a change asked for blocks signing until made", () => {
  const note = { sections: [{ heading: "What we did", text: "Focus: Money. Casey chose it (the resident's choice). We read the gas letter together and rang the supplier. They agreed a plan." }, { heading: "What came out of it", text: "A payment plan of £5 a week." }, { heading: "What changed", text: 'Casey said: "I feel better"' }] };
  const lines = readBack(note, [{ text: "Casey to post the form.", who: "Casey", due: "2026-12-18" }, { text: "Send Casey's letter to the council", who: "Jo Bloggs" }], { first: "Casey", worker: "Jo Bloggs", input: { residentDid: "Casey dialled the number and gave their reference." } });
  assert.deepEqual(lines.map((l) => l.label), ["What we did", "What you did", "What came of it", "What's next", "What's next"]);
  assert.equal(lines[0].text, "We read the gas letter together and rang the supplier.");
  assert.equal(lines[3].text, "Post the form. Who: you. By: Friday 18 December");
  assert.equal(lines[4].text, "Send your letter to the council. Who: me");
  assert.equal(toYou("Casey to ask the bank his question", "Casey"), "Casey to ask the bank his question"); // never "you" and "his" together
  assert.equal(readBackLine("Casey", { ok: true }), "Read back to Casey: agreed");
  assert.equal(readBackLine("Casey", { change: "It was £6 not £5", fixed: true }), "Read back to Casey: asked to change: It was £6 not £5 (changed before signing)");
  assert.match(readBackProblem("Casey", { change: "It was £6" }), /Casey asked to change/);
  assert.equal(readBackProblem("Casey", { change: "It was £6", fixed: true }), "");
  assert.equal(readBackProblem("Casey", { ok: true }), "");
});

test("whose idea: nothing recorded unless tapped; their own idea is a positive sign in the audit, never a fail", () => {
  assert.equal(ideaOf(undefined), "");
  assert.equal(ideaLabel("", "Casey", "Jo Bloggs"), "");
  assert.equal(ideaOf("theirs"), "theirs");
  assert.equal(ideaLabel("theirs", "Casey", "Jo Bloggs"), "Casey's idea");
  assert.equal(ideaLabel("mine", "Casey", "Jo Bloggs"), "Jo's idea");
  const text = 'What we did: We rang the GP. Then we booked it.\nWhat changed: Casey said: "good"\nProof: letter\nNext step: post it.\nMore.\nMore again.';
  const base = scoreNote({ scores: { riskAssessed: 3, personCentred: 3, supportDelivered: 3, outcomeBased: 3, honestRecords: 3 } }, text, { words: "good", proof: "letter", steps: [{ text: "Post it", idea: "mine" }] });
  const theirs = scoreNote({ scores: { riskAssessed: 3, personCentred: 3, supportDelivered: 3, outcomeBased: 3, honestRecords: 3 } }, text, { words: "good", proof: "letter", steps: [{ text: "Post it", idea: "theirs" }] });
  assert.equal(theirs.total, base.total);
  assert.deepEqual(theirs.fixBeforeApproval, base.fixBeforeApproval);
  assert.deepEqual(base.positives, []);
  assert.deepEqual(theirs.positives, ["Person-centred: a next step was the resident's own idea"]);
});

// ---- The real server in demo mode: the note gets their words; a read-back change blocks signing; whose idea is kept.
const PORT = 37000 + Math.floor(Math.random() * 2000), dir = mkdtempSync(join(tmpdir(), "voice-")), url = `http://localhost:${PORT}`;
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
const call = async (path, body) => {
  const res = await fetch(url + path, { method: body ? "POST" : "GET", headers: { cookie: jar["jo.bloggs"] }, body: body && JSON.stringify(body) });
  const text = await res.text();
  return { status: res.status, text, json: (() => { try { return JSON.parse(text); } catch { return null; } })() };
};

test("server: what's going well and how they felt go in the note in their words; a read-back change blocks signing; whose idea is kept", async () => {
  const robin = (await call("/api/residents")).json.find((r) => r.id === "robin"), pick = robin.risks[0];
  assert.equal((await call("/api/prepare", { id: "robin", worker: "Jo Bloggs", open: [], choice: { title: pick.name, risk: pick.name, by: "resident" } })).status, 200);
  await call("/api/start", { id: "robin" });
  const due = new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10), well = "I went to the shop on my own, first time in ages";
  const w = await call("/api/write", { id: "robin", safeguarding: "none", presented: ["Calm"], home: "Tidy", residentDid: "Read the letter out and found the reference number", barriers: "None", start: "10:00", duration: "45 minutes", how: "In Person", location: "Room", present: "Robin and Jo Bloggs",
    gapAnswers: [{ q: "What did Robin do themselves?", a: "Robin read the letter out and found the reference number, then rang the office on speaker with Jo there" }],
    risks: [pick.name], timeOn: [{ what: pick.name, mins: 45 }], words: "I picked this one", wentWell: well, felt: { pick: "good", words: "Better than last week" },
    summary: "Read the letter together line by line and rang the office to ask for a plan. They agreed a small weekly amount and will post a letter to confirm it. Wrote the amounts in the budget sheet together, then Robin read the plan back in their own words and put the letter in the folder by the door.",
    outcome: "Plan agreed", answers: [], nextSteps: [{ text: "Ring them back", due, who: "Robin", idea: "theirs" }, { text: "Post the letter", due, who: "Jo Bloggs" }] });
  assert.equal(w.status, 200, w.text);
  const secs = w.json.note.sections, changed = secs.find((x) => x.heading === "What changed").text;
  assert.ok(changed.includes(`What's going well: "${well}"`), changed);
  assert.ok(secs.some((x) => x.text.includes('Robin said today felt: Good, "Better than last week"')));
  const sign = (readBack) => call("/api/approve", { id: "robin", signedBy: "Jo Bloggs", tenantSig: { reason: "Did not want to sign today" }, readBack });
  const blocked = await sign({ change: "It was the Tuesday, not Monday" });
  assert.equal(blocked.status, 400);
  assert.match(blocked.json.error, /Robin asked to change: "It was the Tuesday, not Monday"/);
  assert.equal((await sign({ change: "It was the Tuesday, not Monday", fixed: true })).status, 200);
  const n = (await call("/api/residents")).json.find((r) => r.id === "robin").notes.at(-1);
  assert.deepEqual(n.nextSteps.map((x) => x.idea), ["theirs", ""]); // the second was not tapped: nothing is recorded for it
  assert.equal(n.wentWell, well);
  assert.deepEqual(n.felt, { pick: "good", words: "Better than last week" });
  assert.equal(n.readBack.change, "It was the Tuesday, not Monday");
  assert.match(n.text, /Read back to Robin: asked to change: It was the Tuesday, not Monday \(changed before signing\)/);
  // Next time's Get ready: their idea comes first in the focus choices, asked like talk.
  const asks = readyQuestions([{ text: "Ring them back", who: "Robin" }], [], 5, "Robin").map((q) => q.text);
  assert.deepEqual(asks, ["Last time you were going to ring them back. How did that go?"]);
});

test("reading back never starts with who picked the focus", () => {
  const note = { sections: [{ heading: "What we did", text: "Focus: Money. Picked from the plan and risks (their goal); Jo kept it. We rang the council together." }] };
  assert.equal(readBack(note, [], { first: "Kim" })[0].text, "We rang the council together.");
});

test("words typed with their own quote marks get one pair, not two", () => {
  assert.equal(feltLine("Kit", { words: '"Lighter than when you came in"' }), 'Kit said today felt: "Lighter than when you came in"');
});
