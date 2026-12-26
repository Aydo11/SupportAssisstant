// The simple write-up: one "Write my note" button, known facts never asked again, six step results, the check-mode setting
// (Word counts / Fact checks), and signing blocked on the server by any must-fix item. Fictional residents only.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { writeUpGaps, nextMove, nextQuestions, timeOnFrom, tellConflicts, sentenceSource, noteSources } from "./public/writeup.js";
import { writeUpFill, stepResults, resultLabel, STEP_RESULTS } from "./public/live.js";
import { signProblem, sessionLeft, factProblems, complianceChecklist, notSaid, localIso, addDays } from "./public/timeline.js";
import { aiTrouble, AI_BUSY } from "./public/working.js";
import { readBack, feltLine } from "./public/voice.js";
import { offlineCopy } from "./public/offline.js";

const steps = [{ title: "Check in" }, { title: "Sort the letters" }, { title: "Agree the next step" }];
// The session was yesterday (the 48-hour rule) and the next step is a week on, whatever today is.
const DAY = localIso(new Date(Date.now() - 864e5)), DUE = addDays(DAY, 7);
const live = (extra = {}) => ({ out: {}, caps: [], seemed: ["Settled"], start: `${DAY}T10:00:00`, end: `${DAY}T10:45:00`, ...extra });
const words = (n) => Array.from({ length: n }, (_, i) => `word${i}`).join(" ");
// What gather() sends, from the session screen's fill and the page's defaults (last place, who was there).
const inputFrom = (fill, more = {}) => ({ date: DAY, start: fill.start, duration: fill.len ? `${fill.len} minutes` : "", location: "Robin's room", present: "Robin and Jo Bloggs",
  risks: fill.risk ?? [], timeOn: timeOnFrom([], +fill.len || 0, fill.risk?.[0]), presented: fill.presented ?? [], words: fill.words ?? "", home: "Clean and tidy", safeguarding: "none",
  summary: words(60), residentDid: "Robin opened each envelope himself and read out the sender", proofFiles: ["sheet.jpg"], stepResults: fill.stepResults, ...more });

test("known facts are not asked again: time, place and length from the clock, today's risk from the focus, proof from photos", () => {
  const fill = writeUpFill({}, { steps, live: live({ caps: [{ k: "quote", text: "Letters scare me" }] }), first: "Robin", me: "Jo Bloggs", risk: "Money and rent" });
  assert.equal(fill.start, roundStart(`${DAY}T10:00:00`));
  assert.equal(fill.len, "45");
  assert.deepEqual(fill.risk, ["Money and rent"]);
  const gaps = writeUpGaps(inputFrom(fill), [{ text: "Robin to sort one letter", due: DUE, who: "Robin" }]);
  assert.deepEqual(gaps, [], JSON.stringify(gaps));
  assert.equal(nextMove({ left: gaps }).do, "write"); // nothing missing: Write my note goes straight to writing
});
const roundStart = (iso) => { const d = new Date(iso), t = Math.round((d.getHours() * 60 + d.getMinutes()) / 5) * 5; return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`; };

test("each step's result is one of six, and a tap means only that", () => {
  assert.deepEqual(Object.values(STEP_RESULTS).map(([, l]) => l), ["Done together", "Did it alone", "Tried", "Something stopped us", "Said no", "Not discussed"]);
  const out = { 0: { s: "done", how: "together" }, 1: { s: "done", how: "alone", what: "found one deadline" }, 2: { s: "not", how: "tried", why: "reply drafted, not sent" },
    3: { s: "not", how: "blocked", why: "phone line closed" }, 4: { s: "no", how: "declined" }, 5: { s: "not", how: "skipped" }, 6: { s: "done" } };
  const lines = stepResults([...steps, { title: "Ring the council" }, { title: "Wellbeing check" }, { title: "Budget" }, { title: "Old tap" }], out, "Robin");
  assert.deepEqual(lines, ["Check in: done together with Robin", "Sort the letters: Robin did it alone (found one deadline)", "Agree the next step: tried, not finished (reply drafted, not sent)",
    "Ring the council: blocked (phone line closed)", "Wellbeing check: Robin declined", "Budget: not discussed", "Old tap: done"]);
  assert.ok(!/alone/.test(lines[0]) && !/together/.test(lines[1]) && !/done/.test(lines[2].replace("not finished", "")));
  assert.equal(resultLabel({ s: "done", how: "alone" }), "Did it alone");
  assert.equal(resultLabel({ s: "done" }), "Done"); // an older tap with no result reads as it was
});

test("never silently overwrite what the worker already confirmed", () => {
  const draft = { sum: "My own words about the letters", risk: ["Benefits"], words: "Typed by me", n0: "Typed step", presented: ["Tired"] };
  const fill = writeUpFill(draft, { steps, live: live({ out: { 0: { s: "done", what: "Sorted the pile" } }, caps: [{ k: "quote", text: "Something else" }], next: [{ text: "Other step" }] }), first: "Robin", me: "Jo", risk: "Money and rent" });
  assert.match(fill.sum, /^My own words about the letters\n- Sorted the pile$/); // added under, never replacing
  assert.equal(fill.risk, undefined);
  assert.equal(fill.words, undefined);
  assert.equal(fill.n0, undefined);
  assert.equal(fill.presented, undefined);
});

test("conflicting dictation: the box keeps its answer and the difference is said, with one tap to use what was said", () => {
  const c = tellConflicts({ len: "45", loc: "Office", home: "Clean and tidy" }, { len: "30", loc: "office", home: "Clean and tidy, some post on the floor" }, { len: "the length (minutes)" });
  assert.equal(c.length, 1); // same place in other case, and a longer answer that already says it, are not conflicts
  assert.deepEqual([c[0].key, c[0].said, c[0].kept], ["len", "45", "30"]);
  assert.match(c[0].text, /You said "45" for the length \(minutes\), but it already says "30"\. Kept "30"/);
});

test("no microphone: no mic button, and typing works the same", async () => {
  globalThis.window ??= {}; // a browser with no speech recognition
  const { micBtn, SR } = await import("./public/mic.js");
  assert.equal(SR, undefined);
  assert.equal(micBtn("tell", "Say it"), "");
  assert.equal(nextMove({ recap: "Typed recap: met Robin in his room", told: "" }).do, "tell"); // a typed recap is read the same way
});

test("an urgent safeguarding concern is asked first, and in both check modes", () => {
  const base = inputFrom(writeUpFill({}, { steps, live: live(), first: "Robin", me: "Jo", risk: "Money and rent" }), { words: "", safeguarding: "concern", safeguardingNote: "", home: "" });
  const gaps = writeUpGaps(base, []);
  assert.deepEqual(nextQuestions(gaps).map((g) => g.key), ["safeguarding", "words"]);
  assert.equal(nextMove({ left: gaps }).more, gaps.filter((g) => !g.soft).length - 2); // at most two at a time; the rest after
  const step = [{ text: "Robin to sort one letter", due: DUE, who: "Robin" }];
  for (const checkMode of ["words", "facts"]) assert.match(signProblem({ checkMode, input: { ...base, words: "x", home: "x", nextSteps: step }, note: {}, suggested: [] }), /safeguarding concern/i);
  assert.equal(sessionLeft(base, [], { mode: "facts" }).find((x) => x.key === "safeguarding")?.key, "safeguarding");
});

test("a short and an overrun session: the real length is used, and over 2 hours it is asked", () => {
  const short = writeUpFill({}, { steps, live: live({ end: `${DAY}T10:04:00` }), first: "Robin", me: "Jo", risk: "Money and rent" });
  assert.equal(short.len, "4");
  assert.equal(short.longVisit, undefined);
  const i = inputFrom(short);
  assert.deepEqual(i.timeOn, [{ what: "Money and rent", mins: 4 }]); // time on each part from the length: never a 15-minute guess
  assert.ok(complianceChecklist(i, []).find((x) => x.key === "time").ok);
  const long = writeUpFill({}, { steps, live: live({ end: `${DAY}T12:30:00` }), first: "Robin", me: "Jo", risk: "Money and rent" });
  assert.equal(long.longVisit, 150); // the screen was left open: asked, never written as 2 h 30
  assert.equal(long.len, "");
  assert.ok(writeUpGaps(inputFrom(long), []).some((g) => g.key === "visit"));
});

test("a failed AI call: nothing typed is lost, the message says so, and the button carries on without looping", () => {
  assert.equal(aiTrouble(Object.assign(new Error("overloaded"), { status: 503, ai: true })), AI_BUSY);
  assert.match(AI_BUSY, /saved/);
  // The fill-in failed: the recap is marked read (it still goes with the note), so the next press asks the gaps or writes.
  const gaps = [{ key: "words", ask: "Add what they said" }];
  assert.equal(nextMove({ recap: "Met Robin", told: "Met Robin", left: gaps }).do, "ask");
  assert.equal(nextMove({ recap: "Met Robin", told: "Met Robin", left: [] }).do, "write");
  assert.equal(nextMove({ recap: "Met Robin", told: "", left: [], offline: true }).do, "wait"); // no signal: kept on the phone
});

test("both check modes: word counts block in Word counts only; Fact checks block a missing fact, a contradiction or an unsupported claim", () => {
  const input = inputFrom(writeUpFill({}, { steps, live: live(), first: "Robin", me: "Jo", risk: "Money and rent" }), { summary: "Sorted letters.", words: "not asked", outcome: "3 letters sorted", nextSteps: [{ text: "Robin to sort one letter", due: DUE, who: "Robin" }] });
  const draft = { input, note: { rmsDetails: "What we did together: we sorted 3 letters.", sections: [] }, suggested: [] };
  assert.match(signProblem({ ...draft, checkMode: "words" }), /more about what you did/);
  assert.equal(signProblem({ ...draft, checkMode: "facts" }), "");
  assert.deepEqual(sessionLeft(input, input.nextSteps, { mode: "facts" }), []);
  assert.ok(sessionLeft(input, input.nextSteps).some((x) => x.key === "didWords"));
  const claims = { ...draft, checkMode: "facts", note: { rmsDetails: "Robin felt less anxious and rated today 8/10. Drugs scored 7/10 on the risk assessment." } };
  assert.deepEqual(factProblems(input, [], claims.note).map((x) => x.split(":")[0]), ["Not supported", "Not supported"]); // the risk score is not a rating they gave
  assert.match(signProblem(claims), /less anxious/);
  assert.match(factProblems({ ...input, present: "" }, [], {})[0], /who was there/);
  assert.match(factProblems({ ...input, felt: { pick: "good", words: "declined" } }, [], {})[0], /Contradiction/);
  assert.match(factProblems({ ...input, outcome: "", outcomeStatus: "Outcome achieved", stepResults: ["Sort: tried, not finished"] }, [], {})[0], /Contradiction/);
  // Declined, not asked and unable to answer: plain words, never a quote or rating.
  assert.deepEqual(["Declined", "not asked.", "Unable to answer", "fine"].map(notSaid), ["declined", "not asked", "unable to answer", ""]);
  assert.equal(feltLine("Robin", { words: "declined" }), "Robin declined to say how today felt");
  // Offline: the copy on the phone carries the organisation's mode, so the page checks the same way with no signal.
  assert.equal(offlineCopy([{ id: "robin", worker: "Jo", checkMode: "facts", notes: [] }], { name: "Jo" })[0].checkMode, "facts");
});

test("tap a sentence: where it came from, or that nothing given says it", () => {
  const i = { words: "Letters scare me", summary: "Sorted three letters with the sorting sheet", stepResults: ["Find any deadline: Robin did it alone (found one deadline)"], start: "10:00", location: "Robin's room" };
  const src = noteSources(i, "Robin");
  assert.equal(sentenceSource("We sorted three letters using the sorting sheet.", src).label, "What you did (your words)");
  assert.equal(sentenceSource("Robin found one deadline alone.", src).label, "Your taps on the session screen");
  assert.equal(sentenceSource("Robin feels much calmer about money now.", src), null);
});

test("the read-back for the resident has no staff-only content", () => {
  const note = { sections: [{ heading: "What we did", text: "Drugs and alcohol scored 7/10 on the risk assessment. We sorted the letters." }, { heading: "What came out of it", text: "Three letters sorted." }] };
  const lines = readBack(note, [{ text: "Robin to sort one letter", who: "Robin", due: "2026-12-22" }], { first: "Robin", input: { residentDid: "Found the deadline" } });
  assert.ok(lines.length >= 3);
  assert.ok(!lines.some((l) => /score|risk|\/10|safeguarding/i.test(l.text)), JSON.stringify(lines));
});

// ---- The real server, demo sign-ins, its own data folder.
const PORT = 35000 + Math.floor(Math.random() * 2000), dir = mkdtempSync(join(tmpdir(), "simplewrite-")), base = `http://localhost:${PORT}`;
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
  return { status: res.status, text, json: (() => { try { return JSON.parse(text); } catch { return null; } })() };
};
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" });
const nextTuesday = () => { const d = new Date(`${today()}T12:00:00Z`); do d.setUTCDate(d.getUTCDate() + 1); while (d.getUTCDay() !== 2); return d.toISOString().slice(0, 10); };
const hm = () => new Date(Date.now() - 50 * 6e4).toLocaleTimeString("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit" });

test("fact checks: the name of the focus or a goal is not a claim, but the same words elsewhere still are", () => {
  const input = { present: "Alex and Jo", summary: "Opened one letter", date: "2026-12-21", start: "10:00", outcome: "One letter filed", focusTitle: "Opening letters without feeling overwhelmed" };
  assert.deepEqual(factProblems(input, [], { rmsDetails: "Focus: opening letters without feeling overwhelmed." }), []);
  assert.match(factProblems(input, [], { rmsDetails: "Focus: Opening letters without feeling overwhelmed. Alex was feeling overwhelmed." })[0], /Not supported/);
});

test("server: the setting is admin only, per organisation, and every resident file carries it", async () => {
  assert.equal((await call("jo.bloggs", "/api/settings", { checkMode: "facts" })).status, 403);
  assert.equal((await call("jo.bloggs", "/api/settings")).json.checkMode, "facts"); // the default
  assert.equal((await call("alex.reid", "/api/settings", { checkMode: "sometimes" })).status, 400);
  for (const checkMode of ["words", "facts"]) {
    assert.equal((await call("alex.reid", "/api/settings", { checkMode })).status, 200);
    assert.equal((await call("jo.bloggs", "/api/settings")).json.checkMode, checkMode);
  }
  assert.ok((await call("jo.bloggs", "/api/residents")).json.every((r) => r.checkMode === "facts"));
});

// Acceptance: Robin wants to open letters without feeling overwhelmed. Last week Jo agreed to bring a sorting sheet. Today they
// sorted 3 letters with one prompt and Robin found one deadline alone; a reply was drafted, not sent; Robin declined a wellbeing
// rating; Robin will try sorting one letter next Tuesday and Jo will check the draft then.
const scenario = (id = "robin") => ({ id, date: today(), start: hm(), duration: "50 minutes", how: "In Person", location: "Robin's room", present: "Robin and Jo Bloggs", worker: "Jo Bloggs",
  safeguarding: "none", presented: ["Settled"], home: "Clean and tidy", risks: ["Money and rent"], timeOn: [{ what: "Money and rent", mins: 50 }], words: "not asked",
  felt: { pick: "", words: "declined" }, summary: "Used the sorting sheet Jo brought, as agreed last week. Robin sorted 3 letters with one prompt from Jo. We drafted a reply to the council together.",
  residentDid: "Robin found one deadline on his own", outcome: "3 letters sorted; one deadline found; reply drafted, not sent", outcomeStatus: "In progress", barriers: "None", proof: "Photo of the sorted letters in Proofs",
  stepResults: ["Sort the letters: done together with Robin (sorted 3 letters with one prompt)", "Find any deadline: Robin did it alone (found one deadline)", "Draft a reply: tried, not finished (drafted, not sent)"],
  followUps: [{ text: "Jo to bring a sorting sheet", from: "last week", status: "done", cameOf: "Jo brought the sorting sheet" }], answers: [],
  nextSteps: [{ text: "Robin to try sorting one letter", due: nextTuesday(), who: "Robin" }, { text: "Jo to check the draft reply with Robin", due: nextTuesday(), who: "Jo Bloggs" }] });

test("server: the letters scenario in Fact checks mode keeps the prompt, the step done alone and the unsent reply, and makes nothing up", async () => {
  assert.equal((await call("alex.reid", "/api/settings", { checkMode: "facts" })).status, 200);
  assert.equal((await call("jo.bloggs", "/api/start", { id: "robin" })).status, 200);
  const w = await call("jo.bloggs", "/api/write", scenario());
  assert.equal(w.status, 200, w.text);
  const rms = w.json.note.rmsDetails, all = `${rms}\n${JSON.stringify(w.json.note.sections)}\n${w.json.note.crmSummary}`;
  assert.match(rms, /one prompt/);
  assert.match(rms, /did it alone|on his own/);
  assert.match(rms, /not sent/);
  assert.doesNotMatch(all, /Robin said: "|said today felt/); // no invented quote and no rating
  assert.doesNotMatch(all, /\b\d+\s*\/\s*(5|10)\b(?![^.]*risk)/);
  assert.doesNotMatch(all, /less anxious|less overwhelmed|more confident|feels? better/i);
  assert.match(all, /declined to say how today felt/);
  assert.match(all, /Robin was not asked for their own words/);
  assert.deepEqual(factProblems(w.json.input, w.json.input.nextSteps, w.json.note), []);
  const a = await call("jo.bloggs", "/api/approve", { id: "robin", signedBy: "Jo Bloggs", tenantSig: { reason: "Did not want to sign today" }, readBack: { ok: true } });
  assert.equal(a.status, 200, a.text);
});

test("server: signing is blocked while a must-fix item is open, and works once it is answered", async () => {
  await call("alex.reid", "/api/settings", { checkMode: "facts" });
  assert.equal((await call("jo.bloggs", "/api/start", { id: "kit" })).status, 200);
  assert.equal((await call("jo.bloggs", "/api/concern", { id: "kit", text: "Bruise on his arm, seemed scared of his mate" })).status, 200);
  const later = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10); // never within 3 days, whatever day the tests run
  const w = await call("jo.bloggs", "/api/write", { ...scenario("kit"), nextSteps: scenario("kit").nextSteps.map((x) => ({ ...x, due: later })), safeguarding: "concern", safeguardingNote: "Bruise on his arm, seemed scared of his mate" });
  assert.equal(w.status, 200, w.text);
  assert.notEqual(w.json.audit.rag, "RED", w.text); // not RED: before, this note could be signed with the safeguarding item still open
  const sign = { id: "kit", signedBy: "Jo Bloggs", tenantSig: { reason: "Did not want to sign today" }, readBack: { ok: true } };
  // A worry, and nobody due to be in touch soon: who checks on them is asked before signing too.
  const n = w.json.suggested.findIndex((x) => x.prompt === "check"), sug = w.json.suggested[n];
  assert.equal(sug?.who, "Jo Bloggs");
  assert.equal((await call("jo.bloggs", "/api/approve", sign)).status, 400);
  for (const [i, x] of w.json.suggested.entries()) assert.equal((await call("jo.bloggs", "/api/suggested", { id: "kit", i, action: i === n ? "accept" : "remove", text: x.text, due: x.due, who: x.who, dateConfirmed: true })).status, 200);
  const blocked = await call("jo.bloggs", "/api/approve", sign);
  assert.equal(blocked.status, 400, blocked.text);
  assert.match(blocked.json.error, /must-fix/i);
  const flags = (await call("jo.bloggs", "/api/residents")).json.find((x) => x.id === "kit").flags.filter((f) => f.noteId === "draft" && f.type === "safeguarding" && f.status === "open");
  assert.ok(flags.length >= 1);
  for (const f of flags) assert.equal((await call("jo.bloggs", "/api/flags/resolve", { id: "kit", flagId: f.id, note: "Told Sam Patel at 15:10" })).status, 200);
  const ok = await call("jo.bloggs", "/api/approve", sign);
  assert.equal(ok.status, 200, ok.text);
  assert.ok(JSON.stringify((await call("jo.bloggs", "/api/residents")).json.find((x) => x.id === "kit").notes.at(-1)).includes(sug.text)); // on the signed note
});

test("server: in Word counts mode the word minimums still block signing", async () => {
  await call("alex.reid", "/api/settings", { checkMode: "words" });
  assert.equal((await call("jo.bloggs", "/api/start", { id: "dee" })).status, 200);
  const w = await call("jo.bloggs", "/api/write", { ...scenario("dee"), words: "I want to open my letters" });
  assert.equal(w.status, 200, w.text);
  const a = await call("jo.bloggs", "/api/approve", { id: "dee", signedBy: "Jo Bloggs", tenantSig: { reason: "Did not want to sign today" }, readBack: { ok: true } });
  assert.equal(a.status, 400, a.text);
  assert.match(a.json.error, /more about what you did|more word/);
});

test("a possible worry the worker says is nothing goes to a manager, and only a manager can close it, with a reason", async () => {
  await call("alex.reid", "/api/settings", { checkMode: "facts" });
  const who = "robin", body = { ...scenario("kit"), id: who, summary: "We rang the bank together about a card. Robin said his cousin takes his bank card and hits him.", residentDid: "Robin read the bank's number out and answered their questions", outcome: "The bank is sending a new card by Friday", stepResults: [], followUps: [], answers: [{ q: "Sleep?", a: "Some nights I dont sleep much" }], safeguarding: "none" };
  await call("jo.bloggs", "/api/start", { id: who });
  body.words = `${"I want to get the bank sorted. ".repeat(15)}And I want to play football again.`; // over 300 letters
  const w = await call("jo.bloggs", "/api/write", body);
  assert.equal(w.status, 200, w.text);
  assert.doesNotMatch(w.text, /Say nothing about whether/); // our note to the AI never reaches the record
  const flags = async () => (await call("jo.bloggs", "/api/residents")).json.find((x) => x.id === who).flags, open = (await flags()).filter((f) => f.noteId === "draft" && f.type === "safeguarding" && f.status === "open");
  assert.ok(open.length);
  assert.equal((await call("jo.bloggs", "/api/flags/resolve", { id: who, flagId: open[0].id, note: "no" })).status, 400);
  const why = "Robin was joking about his cousin";
  for (const f of open) await call("jo.bloggs", "/api/flags/resolve", { id: who, flagId: f.id, note: why });
  assert.equal((await call("jo.bloggs", "/api/draft/answer", { id: who, key: "safeguarding", worry: "none", text: "no" })).status, 400);
  let d = (await call("jo.bloggs", "/api/draft/answer", { id: who, key: "safeguarding", worry: "none", text: why })).json;
  for (let i = 0; i < (d.suggested ?? []).length; i++) d = (await call("jo.bloggs", "/api/suggested", { id: who, i, op: "remove" })).json;
  const sign = { id: who, readBack: { ok: true }, tenantSig: { reason: "Did not want to sign today" } };
  const other = await call("sam.patel", "/api/approve", { ...sign, signedBy: "Sam Patel" });
  assert.equal(other.status, 403, other.text); // nobody signs for the person who did the visit
  const a = await call("jo.bloggs", "/api/approve", { ...sign, signedBy: "Somebody Else" });
  assert.equal(a.status, 200, a.text);
  assert.deepEqual((await call("jo.bloggs", "/api/residents")).json.find((x) => x.id === who).notes.find((n) => n.id === a.json.noteId).checkIn, [{ q: "Sleep?", a: "Some nights I dont sleep much" }]); // every answer stays on the record as typed
  assert.equal((await call("jo.bloggs", "/api/residents")).json.find((x) => x.id === who).notes.find((n) => n.id === a.json.noteId).words, body.words); // never cut short
  const look = (await flags()).find((f) => f.source === "second-look");
  assert.equal(look.status, "open"); assert.match(look.reason, /hits him/); assert.match(look.reason, /was joking/); assert.equal(look.noteId, a.json.noteId); assert.equal(look.by, "Jo Bloggs");
  assert.equal((await call("jo.bloggs", "/api/flags/resolve", { id: who, flagId: look.id, note: "It is all fine now" })).status, 400);
  assert.equal((await call("sam.patel", "/api/flags/resolve", { id: who, flagId: look.id })).status, 400);
  assert.equal((await call("sam.patel", "/api/flags/resolve", { id: who, flagId: look.id, note: "Rang Robin, they are safe" })).status, 200);
  await call("alex.reid", "/api/flags/resolve", { id: who, flagId: look.id, note: "Written over by someone else" });
  const shut = (await flags()).find((f) => f.id === look.id);
  assert.deepEqual([shut.resolvedBy, shut.note], ["Sam Patel", "Rang Robin, they are safe"]);
});

test("a log written days later says LATE ENTRY, with who, when and why", async () => {
  const late = addDays(localIso(), -20), e = await call("jo.bloggs", "/api/entry", { id: "robin", type: "General", date: late, mode: "In Person", text: "Dropped off a food parcel from the hub.", lateReason: "Two weeks off sick" });
  assert.equal(e.status, 200, e.text);
  const n = (await call("jo.bloggs", "/api/residents")).json.find((x) => x.id === "robin").notes.find((x) => x.id === e.json.noteId);
  assert.match(n.text, new RegExp(`LATE ENTRY – written ${localIso()} by Jo Bloggs\\. Reason it is late: Two weeks off sick`));
});
