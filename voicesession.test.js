import "./testclock.js"; // the demo data has fixed dates: start the clock on 10 Dec 2026
// Voice-assisted sessions (Part 2): commands only when asked for, a topic picked from speech, a spoken action checked
// before it is added, transcript suggestions with their source, and one whole visit on the demo server.
// Fictional resident (Robin) and worker (Jo Bloggs) only.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { matchCommand, pickFlow, spokenAction, flagsIn, transcriptReview, openSuggestions, spokenLines } from "./public/voiceflow.js";
import { FLOWS, chooseFlow, stateOf, addCard, readBack, activityFill, intoNext } from "./public/activity.js";
import { openItems } from "./public/timeline.js";

const TODAY = "2026-12-15"; // a Tuesday

test("only the four commands count, and only when said as a command", () => {
  assert.equal(matchCommand("Next question"), "next");
  assert.equal(matchCommand("Add an action"), "action");
  assert.equal(matchCommand("Read back what we agreed"), "readback");
  assert.equal(matchCommand("Pause recording"), "pause");
  // Ordinary talk is not a command (and the bar only listens for one after the worker taps Command).
  for (const said of ["I'll read the letter next week", "We talked about the next appointment", "Can we stop for a minute"]) assert.equal(matchCommand(said), "");
});

test("a topic is picked from speech only when one clearly fits", () => {
  assert.equal(pickFlow("Appointment preparation", FLOWS), "health-appt");
  assert.equal(pickFlow("um, hello", FLOWS), "");
});

test("a spoken action is a proposal with who and when; unclear dates and amounts are flagged, never guessed", () => {
  assert.deepEqual(spokenAction("I'll check the appointment time on Tuesday", { first: "Robin", today: TODAY }), { text: "Check the appointment time", owner: "worker", due: "2026-12-22", asks: [] });
  assert.deepEqual(spokenAction("We'll send it Tuesday", { first: "Robin", today: TODAY }), { text: "Send it", owner: "both", due: "2026-12-22", asks: [] });
  // Said by the tenant, "I'll" is the tenant.
  assert.equal(spokenAction("I'll bring my letter", { speaker: "tenant", today: TODAY }).owner, "tenant");
  const vague = spokenAction("Robin to pay £20 soon", { first: "Robin", today: TODAY });
  assert.deepEqual(vague.asks, ["By when?", "The date is unclear: which day?", "Check the amount."]);
  assert.deepEqual(flagsIn("We looked at the timetable"), []);
});

test("transcript suggestions point at their line; unclear speakers are flagged; unchecked ones go when the line changes", () => {
  const lines = [{ id: "a", who: "", text: "We filled in the form" }, { id: "b", who: "worker", text: "We'll send it Tuesday" }];
  const s = transcriptReview(lines, { first: "Robin", today: TODAY });
  assert.deepEqual(s.map((x) => [x.id, x.kind]), [["a:who", "flag"], ["a:ask", "ask"], ["b:act", "action"]]);
  assert.equal(s.find((x) => x.kind === "ask").text, "Was it sent today, or is it still a draft?");
  assert.equal(s.find((x) => x.kind === "action").from, "We'll send it Tuesday");
  assert.equal(s.find((x) => x.kind === "action").due, "2026-12-22"); // a proposed future action, not something done
  const decided = { "b:act": "kept" };
  lines[0].text = "We read the letter"; // its source changed: its unchecked suggestions are withdrawn
  assert.deepEqual(openSuggestions(lines, decided, { first: "Robin", today: TODAY }).map((x) => x.id), ["a:who"]);
});

test("read-back aloud leaves out staff-only words", () => {
  assert.deepEqual(spokenLines([{ text: "You chose: get ready for an appointment." }, { text: "Risk score 4 on the risk assessment" }, { short: "Check the appointment time." }]),
    ["You chose: get ready for an appointment.", "Check the appointment time."]);
});

// ---------- One whole visit on the demo server ----------
const PORT = 41900 + Math.floor(Math.random() * 400), dir = mkdtempSync(join(tmpdir(), "voicesession-")), url = `http://localhost:${PORT}`;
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

test("server: live transcript is off by default", async () => {
  assert.equal((await call("/api/settings")).json.liveTranscript, false);
});

test("server: appointment preparation by voice, two questions, a name corrected, a pause, a Tuesday check; booked never recorded", async () => {
  const id = "robin", first = "Robin", me = "Jo Bloggs", r0 = (await call("/api/residents")).json.find((x) => x.id === id), risk = r0.risks[0].name;
  assert.equal((await call("/api/prepare", { id, worker: me, open: [], choice: { title: "Get ready for an appointment", risk, why: "Their choice", by: "resident" } })).status, 200);
  await call("/api/start", { id });
  const L = { next: [] }, saved = { store() {} }, act = (L.act = { flows: [], data: {}, cards: [] });
  // 1. Robin says what they want to work on; the worker taps the topic Pathway heard.
  chooseFlow(act, pickFlow("Appointment preparation", FLOWS));
  const s = stateOf(act, "health-appt"), f = FLOWS["health-appt"];
  f.on("kind", "gp", s); f.on("booked", "no", s); // not booked yet: the card says so
  // 2. Two questions, dictated as Robin's answer into the question box and added with the button.
  for (const q of ["Do I need to fast before the blood test?", "How long will the results take?"]) assert.equal(f.on("addq", "", s, {}, null, { querySelector: () => ({ value: q }) }), "Question added to the card.");
  f.on("helper", "Family or a friend", s); f.on("ap-helper", "Jon", s);
  // 3. Halfway: "Pause recording". Nothing else moves.
  assert.equal(matchCommand("pause recording"), "pause");
  // 4. Read-back: Robin corrects the name. Change takes them to the card, where it is fixed.
  assert.match(readBack(act, first, me).map((x) => x.text).join(" "), /Family or a friend: Jon\b/);
  f.on("ap-helper", "John", s);
  const said = readBack(act, first, me).map((x) => x.text).join(" ");
  assert.match(said, /Family or a friend: John\b/);
  assert.doesNotMatch(said, /\bJon\b/);
  // 5. The worker: "Add an action", then "I'll check the appointment time on Tuesday". Checked, added (twice by mistake), confirmed.
  assert.equal(matchCommand("Add an action"), "action");
  const x = spokenAction("I'll check the appointment time on Tuesday", { first, speaker: "worker", today: TODAY });
  const c1 = addCard(act, { text: x.text, owner: x.owner, due: x.due }), c2 = addCard(act, { text: x.text, owner: x.owner, due: x.due });
  assert.equal(c1, c2); // the same action is one card
  c1.confirmed = true; act.checked = { "health-appt": true };
  L.next.push({ text: x.text, who: me, due: x.due, idea: "together" }); // also added from the session screen's voice bar
  intoNext(L, saved, act, { first, me });
  assert.equal(L.next.filter((y) => y.text === "Check the appointment time").length, 1);
  // 6. The write-up from the confirmed parts, then signing (the worker's own buttons).
  const fill = activityFill(act, {}, { first, me });
  const w = await call("/api/write", { id, safeguarding: "none", presented: ["Calm"], home: "Tidy", residentDid: fill.rdid || "Robin chose the two questions to ask", barriers: "None", start: "10:00", duration: "45 minutes", how: "In Person", location: "Their room", present: "Robin and Jo Bloggs",
    risks: [risk], timeOn: [{ what: risk, mins: 45 }], words: "Do I need to fast before the blood test? How long will the results take?", // Robin's exact words, confirmed by the worker
    summary: `${fill.sum} We went through each part of the GP appointment card together on the shared screen: when it is, where the surgery is, how Robin will get there and who can help. Robin said each question in their own words and I typed them onto the card. We read the card back and Robin corrected their brother's name.`,
    outcome: "GP appointment card made with Robin's two questions. The appointment is not booked yet.", answers: [], gapAnswers: [{ q: "What did Robin do themselves?", a: "Robin chose and worded both questions." }],
    nextSteps: L.next.map((y) => ({ text: y.text, who: y.who, due: y.due, idea: y.idea })) });
  assert.equal(w.status, 200, w.text);
  const a = await call("/api/approve", { id, signedBy: me, tenantSig: { reason: "Did not want to sign today" } });
  assert.equal(a.status, 200, a.text);
  const r = (await call("/api/residents")).json.find((y) => y.id === id), note = r.notes.at(-1), text = JSON.stringify(note);
  assert.match(text, /appointment card made/i); // what was done
  assert.match(text, /Do I need to fast before the blood test\?/);
  assert.match(text, /How long will the results take\?/);
  assert.doesNotMatch(text, /(?<!not |not yet |isn't |wasn't )\bbooked\b(?! yet)/i); // never recorded as booked
  // 7. Next week's prep: the Tuesday check, exactly once.
  assert.equal(openItems(r).filter((y) => y.text === "Check the appointment time").length, 1);
});
