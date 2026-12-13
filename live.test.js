// In the session (public/live.js, liveview.js, POST /api/session-end): built only from taps, quotes kept exactly, times stamped,
// everything resumes from the draft, and the 48-hour rule still holds.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { liveSteps, askOn, liveStarter, liveSuggest, quotesText, writeUpFill, minutes, canGoLive, splitQuote } from "./public/live.js";
import { fallbackGuide } from "./public/guide.js";

const guide = fallbackGuide({ topic: "money", focus: "Money and debt" });
const steps = guide.steps; // 4 steps: start, ask, look at who can help, do one thing, agree the next step (from code, no AI)
const out = { 0: { s: "done", at: "2026-12-13T10:05:00.000Z" }, 1: { s: "not", at: "2026-12-13T10:10:00.000Z" }, 2: { s: "no", why: "Not ready to ring them", at: "2026-12-13T10:15:00.000Z" } };

test("the starter is built only from the ticks and outcomes: nothing added", () => {
  const t = liveStarter(steps, out, "Sam");
  assert.deepEqual(t.split("\n"), [`- ${steps[0].done}`, `- Not done today: ${steps[1].title}`, `- Sam said no to: ${steps[2].title} (reason given: Not ready to ring them)`]);
  assert.equal(liveStarter(steps, {}, "Sam"), ""); // nothing tapped: nothing written
  assert.ok(!t.includes(steps[3].title)); // an untouched step is never in it
});

test("quotes are carried over exactly, as typed or said", () => {
  const q = 'I don\'t want to go to the  "bank" today, it\'s too much';
  assert.equal(quotesText([{ k: "note", text: "x" }, { k: "quote", text: q }]), q);
  const two = quotesText([{ k: "quote", text: q }, { k: "quote", text: "Maybe next week." }]);
  assert.ok(two.includes(q) && two.includes("Maybe next week."));
  const fill = writeUpFill({}, { steps, live: { out, caps: [{ k: "quote", text: q }] }, first: "Sam", me: "Jo Bloggs" });
  assert.equal(fill.words, q);
  assert.equal(writeUpFill({ words: "typed already" }, { steps, live: { out, caps: [{ k: "quote", text: q }] }, first: "Sam" }).words, undefined); // never over the worker's own
});

test("not-today and refused steps become suggested barriers and next steps, to accept", () => {
  const s = liveSuggest(steps, out, { first: "Sam", me: "Jo Bloggs" });
  assert.deepEqual(s.barriers, [`Not done today: ${steps[1].title}`, `Sam said no to ${steps[2].title}: Not ready to ring them`]);
  assert.deepEqual(s.next.map((x) => x.text), [`Try again: ${steps[1].title}`, `Ask again about: ${steps[2].title}`]);
  assert.ok(s.next.every((x) => x.who === "Sam and Jo Bloggs" && x.due === "")); // the worker picks the date
  const fill = writeUpFill({}, { steps, live: { out, caps: [] }, first: "Sam", me: "Jo Bloggs" });
  assert.deepEqual(fill.liveSuggest, s);
  assert.equal(fill.barriers, undefined); // offered, never written in for them
});

test("times, length and mode go into the write-up; what was typed in What you did stays", () => {
  const live = { out, caps: [], start: "2026-12-13T10:02:00.000Z", end: "2026-12-13T10:41:30.000Z" };
  const fill = writeUpFill({ sum: "Read the letter together" }, { steps, live, first: "Sam" });
  assert.equal(fill.len, "40");
  assert.match(fill.start, /^\d\d:\d[05]$/);
  assert.equal(fill.how, "In Person");
  assert.deepEqual(writeUpFill({}, { steps, live, first: "Sam", risk: "Money and rent" }).risk, ["Money and rent"]); // today's focus
  assert.equal(writeUpFill({ risk: ["Isolation"] }, { steps, live, first: "Sam", risk: "Money and rent" }).risk, undefined); // the worker's own ticks stay
  assert.ok(fill.sum.startsWith("Read the letter together\n- "));
  assert.equal(writeUpFill({ sum: fill.sum }, { steps, live, first: "Sam" }).sum, fill.sum); // twice: nothing doubled
  assert.equal(minutes("2026-12-13T10:00:00Z", "2026-12-13T10:00:10Z"), 1);
  const worried = writeUpFill({}, { steps, live: { out: {}, caps: [{ k: "worry", text: "Bruise on arm" }] }, first: "Sam" });
  assert.deepEqual([worried.sg, worried.sgnote], ["concern", "Bruise on arm"]);
});

test("no guide yet: the steps come from Get ready's focus, and each question lands on one step", () => {
  const s = liveSteps({ mainFocus: "Benefits: Universal Credit journal", plannedOutcome: "Journal message sent", checkIns: ["Mood"] });
  assert.equal(s.length, 3);
  assert.equal(s[1].title, "Benefits: Universal Credit journal");
  assert.ok(s[0].say.includes("Mood") && s[1].say.includes("Journal message sent"));
  assert.equal(liveSteps({ guide }), steps);
  const on = askOn(s, [{ text: "Have you got your Universal Credit journal?" }, { text: "Anything else?" }, { text: "Quick check-in: how is your mood?" }]);
  assert.deepEqual(on, [1, 1, 0]); // no shared word: the main step
});

test("the 48-hour rule still holds: an open session past it cannot come back to this screen", () => {
  const now = Date.parse("2026-12-13T12:00:00Z");
  assert.equal(canGoLive(null, now), true);
  assert.equal(canGoLive({ startedAt: "2026-12-12T12:00:00Z" }, now), true);
  assert.equal(canGoLive({ startedAt: "2026-12-11T11:00:00Z" }, now), false); // 49 hours: LATE ENTRY only
});

// ---- The real server: start and end stamped by the server, and a reload resumes everything from the draft.
const PORT = 35000 + Math.floor(Math.random() * 2000), dir = mkdtempSync(join(tmpdir(), "live-")), base = `http://localhost:${PORT}`;
let server, jar = {};
before(async () => {
  server = spawn(process.execPath, ["server.js", "--demo"], { cwd: new URL(".", import.meta.url), env: { ...process.env, PORT, DATA_DIR: dir, ANTHROPIC_API_KEY: "" } });
  let log = "";
  await new Promise((ok, no) => {
    server.stderr.on("data", (d) => (log += d));
    server.stdout.on("data", (d) => { log += d; if (log.includes("Pathway on")) ok(); });
    server.on("exit", () => no(new Error(log)));
  });
  for (const [, user, pass] of log.matchAll(/^\s+\w+\s+([\w.]+)\s+(\S+)$/gm)) {
    const res = await fetch(`${base}/api/login`, { method: "POST", body: JSON.stringify({ username: user, password: pass }) });
    jar[user] = res.headers.get("set-cookie").split(";")[0];
  }
});
after(() => { server?.kill(); rmSync(dir, { recursive: true, force: true }); });
const call = async (who, path, body) => {
  const res = await fetch(base + path, { method: body ? "POST" : "GET", headers: { cookie: jar[who] }, body: body && JSON.stringify(body) });
  const text = await res.text();
  return { status: res.status, json: (() => { try { return JSON.parse(text); } catch { return null; } })() };
};

test("server: start and end times are stamped by the server; a reload gets every tap back", async () => {
  assert.equal((await call("jo.bloggs", "/api/session-end", { id: "alex" })).status, 400); // nothing open yet
  const t0 = Date.now(), start = (await call("jo.bloggs", "/api/start", { id: "alex" })).json;
  assert.ok(Date.parse(start.startedAt) >= t0 - 1000);
  const end = (await call("jo.bloggs", "/api/session-end", { id: "alex", endedAt: Date.parse("2020-01-01") })).json; // a phone time before the start is not trusted
  assert.ok(Date.parse(end.endedAt) >= Date.parse(start.startedAt) && Date.parse(end.endedAt) <= Date.now() + 1000);
  const live = { at: 2, start: start.startedAt, out, caps: [{ k: "quote", text: "I'll ring them myself", at: start.startedAt }, { k: "photo", text: "letter.jpg", file: "p1.jpg", at: start.startedAt }] };
  assert.equal((await call("jo.bloggs", "/api/typing", { id: "alex", at: Date.now(), where: "#/live/alex", data: { live, q0: '"Yes"', gdtick: ["0"] } })).status, 200);
  const back = (await call("jo.bloggs", "/api/typing/load", { id: "alex" })).json.draft;
  assert.deepEqual(back.data.live, live);
  assert.equal(back.data.q0, '"Yes"');
  const r = (await call("jo.bloggs", "/api/residents")).json.find((x) => x.id === "alex");
  assert.equal(r.typingSaved.where, "#/live/alex"); // Continue on Today goes back to this screen
  assert.equal(r.session.endedAt, end.endedAt);
});

test("their words stay exact: an AI change is kept apart as a note, never as the quote", () => {
  assert.deepEqual(splitQuote("i aint got no money for the gas", "i aint got no money for the gas"), { quote: "i aint got no money for the gas", note: "" });
  assert.deepEqual(splitQuote("nie mam pieniędzy", "I have no money"), { quote: "nie mam pieniędzy", note: "I have no money" }); // translated
  assert.deepEqual(splitQuote("", "AI wrote all of this"), { quote: "", note: "AI wrote all of this" }); // nobody typed or said it
  assert.deepEqual(splitQuote(" ok ", "ok"), { quote: "ok", note: "" });
});

test("with no guide, every step still has the sections, from Get ready and the topic's own text", () => {
  const s = liveSteps({ mainFocus: "Money and debt", plannedOutcome: "Ring the debt advice line", checkIns: ["sleep"] });
  for (const x of s) assert.ok(x.together.length && x.expect && x.ifNo && x.tips.length && x.show, x.title);
  assert.match(s[0].together.join(" "), /sleep/);
  assert.match(s[1].together[0], /debt advice/); // the money topic's "do together"
  assert.equal(s[1].show, "Today we want to: Ring the debt advice line");
  assert.doesNotMatch(JSON.stringify(s), /\b0\d{3,}/); // no phone numbers made up
});
