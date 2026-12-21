// Missed visits and short contacts flow into the next visit's Get ready (public/nextprep.js sinceLast, sinceCard;
// timeline.js openItems missedOn; attempt.js missedConcern), and the server's PREPARE input and first question.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sinceLast, sinceBlock, sinceSummary, sinceQuestion, sinceCard, carried, sharedThemes } from "./public/nextprep.js";
import { openItems, readyQuestions, SINCE_Q } from "./public/timeline.js";
import { missedConcern, cleanAttempt } from "./public/attempt.js";

const taps = (date, how = "Call", extra = {}) => cleanAttempt({ arrived: "10:05", place: "Their room", worried: false, tries: [{ key: "knock", at: "10:05" }, { key: "card", at: "10:20" }], next: { date, how }, ...extra }, "2026-12-01");
const session = { id: "s1", date: "2026-12-07", createdAt: "2026-12-07T10:00:00Z", contact: "In Person", supportType: "Support", title: "Session", text: "Session on money.", followUps: [],
  nextSteps: [{ text: "Ring the GP", due: "2026-12-09", who: "Alex" }, { text: "Bring the bank letter", due: "2026-12-20", who: "Alex" }] };
const missed = (id, date, a) => ({ id, date, createdAt: `${date}T10:30:00Z`, contact: "No Access", title: "Missed visit", text: "Missed visit (No Access): Attempted visit.", attempt: a, inRow: 1,
  nextSteps: [{ text: `Next attempt: ${a.next.how.toLowerCase()}`, due: a.next.date, who: "Jo Bloggs" }] });
const welfare = { id: "w1", date: "2026-12-11", createdAt: "2026-12-11T15:00:00Z", contact: "By Phone", supportType: "Welfare Check", title: "Welfare check",
  welfare: { how: "Struggling", safeguarding: "none", next: "2026-12-14" }, followUps: [], nextSteps: [{ text: "Next session", due: "2026-12-14", who: "Jo Bloggs" }],
  text: "Welfare check. I rang Alex. Alex said they felt low this week. Presented: Struggling. Safeguarding check: no concerns today. Next step: next session 2026-12-14, Jo Bloggs." };
const email = { id: "e1", date: "2026-12-10", createdAt: "2026-12-10T09:00:00Z", contact: "Email", supportType: "Correspondence", title: "Correspondence", text: "Correspondence. Letter sent to the council.", followUps: [], nextSteps: [] };
const alex = (notes) => ({ id: "alex", name: "Alex Doe", moveIn: "2026-10-01", risks: [{ name: "Money", score: 4 }], proofs: [], notes });
const file = alex([session, missed("m1", "2026-12-08", taps("2026-12-10", "Visit")), missed("m2", "2026-12-10", taps("2026-12-17", "Call")), email, welfare]);

test("everything since the last full session is collected, one line each, from the records only", () => {
  const list = sinceLast(file);
  assert.deepEqual(list.map((x) => [x.date, x.type]), [["2026-12-08", "Missed visit"], ["2026-12-10", "Missed visit"], ["2026-12-11", "Welfare check"]], "the email is paperwork, not a contact");
  assert.equal(list[0].what, "No answer. Tried: knocked or rang and left a card or note");
  assert.equal(list[1].next, "call on 2026-12-17");
  assert.equal(list[2].what, "I rang Alex. Alex said they felt low this week. Presented: Struggling");
  assert.equal(list[2].next, "next session on 2026-12-14");
  assert.match(sinceBlock(list), /^- 2026-12-08, Missed visit: No answer\. .*Worries: none\. Agreed next contact: visit on 2026-12-10\.$/m);
  assert.equal(sinceSummary(list), "2 missed visits (Tue, Thu), 1 welfare check (Fri)");
  assert.equal(sinceQuestion(list), "We missed each other twice: how have things been?");
  assert.equal(sinceQuestion(list.slice(2)), "How have things been since we spoke on Fri?");
  assert.deepEqual(sinceLast(alex([...file.notes, { ...session, id: "s2", date: "2026-12-14", createdAt: "2026-12-14T10:00:00Z" }])), [], "a new full session starts again");
  const worried = sinceLast(alex([session, missed("m3", "2026-12-08", taps("2026-12-09", "Visit", { worried: true, worries: ["post"] }))]))[0];
  assert.equal(worried.worries, "post is piling up");
});

test("steps due during a missed visit are carried forward as not done, never marked done; the missed visit's promise is open", () => {
  const open = openItems(file);
  const gp = open.find((x) => x.text === "Ring the GP"), bank = open.find((x) => x.text === "Bring the bank letter");
  assert.equal(gp.missedOn, "2026-12-10", "due 9 Dec, the visit on 10 Dec was missed");
  assert.equal(gp.status, undefined);
  assert.equal(bank.missedOn, undefined, "not due yet");
  assert.equal(carried(file).find((x) => x.text === "Ring the GP").missed, "not done: missed visit");
  // The welfare check after the missed visit ends the booked attempt (they were spoken to); a missed visit's promise stays when it is the last contact.
  const onlyMissed = alex([session, missed("m1", "2026-12-08", taps("2026-12-10", "Visit")), missed("m2", "2026-12-10", taps("2026-12-17", "Call"))]);
  assert.deepEqual(openItems(onlyMissed).filter((x) => x.attempt).map((x) => [x.text, x.due]), [["Next attempt: call", "2026-12-17"]]);
  const html = sinceCard(onlyMissed, { esc: String, nice: String, safeSteps: "Safeguarding steps." });
  assert.match(html, /Still open: close these at the visit/);
  assert.match(html, /Next attempt: call/);
  assert.match(html, /Ring the GP.*not done: missed visit/);
});

test("missed in a row at the concern level shows the red card's wording and steps before the next visit", () => {
  assert.equal(missedConcern(alex([session, missed("m1", "2026-12-08", taps("2026-12-10"))])), null, "one missed visit: no card");
  assert.equal(missedConcern(file), null, "the welfare check ended the run");
  const two = alex([session, missed("m1", "2026-12-08", taps("2026-12-10", "Visit", { worried: true, worries: ["post"], actions: [{ key: "roomCheck", at: "10:30" }] })), { ...missed("m2", "2026-12-10", taps("2026-12-17")), managerTold: { name: "Sam Patel" } }]);
  const c = missedConcern(two);
  assert.deepEqual(c.reasons, ["Post piling up", "Missed 2 visits in a row"]);
  assert.deepEqual(c.steps, [["Manager told", true], ["Welfare check of the room asked for", true]]);
  const html = sinceCard(two, { esc: String, nice: String, safeSteps: "Safeguarding steps: tell your manager." });
  assert.match(html, /This may be a welfare concern/);
  assert.match(html, /Missed 2 visits in a row/);
  assert.match(html, /Manager told: <b>yes<\/b>/);
});

test("the since-last-time question is always asked first; the general one is not asked twice", () => {
  const qs = readyQuestions([{ text: "Next attempt: call", due: "2026-12-17", attempt: true }, { text: "Ring the GP", who: "Alex" }],
    [{ text: "How is money this week?", forRisk: "Money 4" }, { text: "We missed each other twice: how have things been?", forRisk: SINCE_Q }], 3, "Alex");
  assert.equal(qs[0].text, "We missed each other twice: how have things been?");
  assert.ok(!qs.some((q) => /^How have things been for you since last time/.test(q.text)));
});

// ---------- The same thing written more than once lately (no AI) ----------
const says = (...texts) => alex(texts.map((text, i) => ({ id: `t${i}`, date: `2026-12-0${i + 1}`, createdAt: `2026-12-0${i + 1}T10:00:00Z`, contact: "In Person", supportType: "Support", title: "Session", text, nextSteps: [] })));
const keys = (text) => sharedThemes(says(text, text), "2026-12-10").map((x) => x.key);

test("a theme in 2 or more recent notes shows with its exact words, its notes and one open question", () => {
  const r = says('We looked at the budget. Alex said "I can\'t sleep, it\'s the noise".', "Welfare check. Alex looked tired and has not been sleeping well.", "Alex cooked a meal.");
  const [t, ...rest] = sharedThemes(r, "2026-12-10");
  assert.equal(rest.length, 0);
  assert.equal(t.key, "sleep");
  assert.deepEqual(t.seen, [{ date: "2026-12-02", noteId: "t1", words: "Alex looked tired and has not been sleeping well." }, { date: "2026-12-01", noteId: "t0", words: 'Alex said "I can\'t sleep, it\'s the noise".' }]);
  const html = sinceCard(r, { esc: String, nice: String, today: "2026-12-10" });
  assert.match(html, /<a href="#\/visit\/alex\/t0">2026-12-01<\/a>: “Alex said "I can't sleep, it's the noise"\.”/);
  assert.match(html, /You could ask: “How have you been sleeping lately\?”/);
  assert.match(html, /not a diagnosis/);
  assert.deepEqual(sharedThemes(says("Alex has not been sleeping."), "2026-12-10"), [], "one note is not a pattern");
  assert.deepEqual(sharedThemes(r, "2027-02-10"), [], "too long ago");
});

test("a note in sections: the words alone, without the heading, the goal's name, the proof or the next step", () => {
  const text = 'About the visit: 50 minutes. Alex declined to say how today felt Goal / risk: Rent arrears; budget What we did: We sorted letters. What changed: Alex said: "I can\'t sleep" Proof: arrears.png (saved to Proofs). Next step: Ring about the arrears.';
  assert.deepEqual(sharedThemes(says(text, text), "2026-12-10").map((t) => [t.key, t.seen[0].words]), [["sleep", 'Alex said: "I can\'t sleep"']]);
});

test("each theme is found in plain words", () => {
  for (const [key, text] of [["sleep", "Alex has trouble sleeping."], ["sleep", "Alex was up all night."], ["eating", "Alex is not eating."], ["eating", "Alex skipped meals again."], ["mood", "Alex said they felt low this week."], ["mood", "Presented as: Low mood."],
    ["money", "Alex is worried about the rent."], ["money", "Alex ran out of electric."], ["pain", "Alex was in a lot of pain."], ["alone", "Alex said they feel really lonely."], ["alone", "Alex has not left the flat."], ["conflict", "Alex had an argument with a neighbour."],
    ["substance", "Alex has been drinking again."], ["substance", "Alex can't stop drinking."], ["substance", "Alex seemed under the influence."], ["room", "Room or home: untidy."], ["room", "The kitchen was very dirty."], ["sleep", "Alex is not sleeping any better."]])
    assert.deepEqual(keys(text), [key], text);
  assert.deepEqual(keys("Alex is not sleeping, feeling low and not eating.").sort(), ["eating", "mood", "sleep"]);
});

test("a negated, past, asked, planned or someone else's mention never counts", () => {
  for (const text of ["Alex is sleeping well.", "Alex is no longer drinking.", "Alex has stopped drinking.", "Alex isn't drinking any more.", "Alex is not drinking, arguing or feeling low.", "No low mood, poor sleep or pain.", "Alex denied feeling low.", "Alex has no trouble sleeping.",
    "Alex has no money worries.", "The arrears are cleared now.", "Alex is not in arrears.", "Alex is not in pain.", "Alex is in no pain.", "The headaches have gone.", "Alex is drinking less.", "Alex isn't lonely.", "The room is not untidy.", "The room is no longer cluttered.", "Alex is eating well.",
    "I asked if Alex was drinking.", "Are you in pain?", "Alex used to be in debt.", "Alex's mum is in pain.", "Alex is drinking more water.", "Alex enjoyed painting.", "Alex has been free from drinking for 3 weeks.", "Nothing about drinking came up.", "Alex is not worried about rent, bills or in debt.", "Goal / risk: rent arrears.", "Alex rang the bank. Next step: ring about the arrears.", "We set this up to avoid arrears."])
    assert.deepEqual(keys(text), [], text);
  assert.deepEqual(sharedThemes({ ...says("Rent arrears: we rang the bank.", "Rent arrears: we rang the bank."), risks: [{ name: "Rent arrears", score: 6 }] }, "2026-12-10"), [], "a risk's own name is not a mention");
});

test("a safeguarding phrase, a missed visit and a safeguarding note stay out of the list", () => {
  assert.deepEqual(keys("Alex is not sleeping and is scared of a visitor."), []);
  assert.deepEqual(keys("Alex felt low and talked about suicide."), []);
  const r = says("Safeguarding check: concern raised: a man shouted at Alex. Alex was in pain.", "Safeguarding check: concern raised: a man shouted at Alex. Alex was in pain.");
  for (const n of r.notes) n.safeguardingNote = "a man shouted at Alex. Alex was in pain.";
  assert.deepEqual(sharedThemes(r, "2026-12-10"), []);
  const m = says("Alex is not sleeping.", "Alex is not sleeping."); m.notes[0].contact = "No Access"; m.notes[0].title = "Missed visit";
  assert.deepEqual(sharedThemes(m, "2026-12-10"), []);
});

// ---------- The server: PREPARE gets the block; Get ready's first question picks it up ----------
const PORT = 39000 + Math.floor(Math.random() * 2000), dir = mkdtempSync(join(tmpdir(), "since-")), base = `http://localhost:${PORT}`;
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
  const res = await fetch(base + path, { method: body ? "POST" : "GET", headers: { cookie: jar["jo.bloggs"] }, body: body && JSON.stringify(body) });
  const text = await res.text();
  return { status: res.status, text, json: (() => { try { return JSON.parse(text); } catch { return null; } })() };
};

test("server: 2 missed visits and a welfare check reach Get ready's first question", async () => {
  const today = new Date().toISOString().slice(0, 10), next = new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10);
  const a = { arrived: "10:05", place: "Their room", worried: false, tries: [{ key: "knock", at: "10:05" }], next: { date: next, how: "Call" } };
  for (let i = 0; i < 2; i++) assert.equal((await call("/api/missed", { id: "alex", date: today, attempt: a })).status, 200);
  const w = await call("/api/welfare", { id: "alex", how: "Struggling", next, mode: "By Phone", safeguarding: "none", line: "Rang Alex after the missed visits: they said they felt low.", signedBy: "Jo Bloggs" });
  assert.equal(w.status, 200, w.text);
  const p = await call("/api/prepare", { id: "alex", worker: "Jo Bloggs", open: [] });
  assert.equal(p.status, 200, p.text);
  assert.deepEqual(p.json.questions[0], { text: "We missed each other twice: how have things been?", forRisk: SINCE_Q });
  assert.equal(p.json.questions.filter((q) => q.forRisk === SINCE_Q).length, 1, "asked once (the mock asks it, the server does not add it again)");
});
