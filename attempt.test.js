// Attempted visit ("No answer", public/attempt.js): the note built from the taps, the red card, missed visits in a row,
// the manager's Urgent item at 3 in a row or any worry, the next attempt as a next step, and the old /api/missed call.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cleanAttempt, attemptNote, concernReasons, missedInRow, suggestNext, tellsManager, attemptSteps, missedLine } from "./public/attempt.js";
import { openItems, alerts } from "./public/timeline.js";
import { itemsFor } from "./public/oversight.js";
import { dayItems } from "./daily.js";

const day = "2026-12-16";
const taps = { arrived: "10:05", place: "Their room", worried: false, tries: [{ key: "knock", at: "10:05" }, { key: "call", at: "10:07" }, { key: "wait", at: "10:08", mins: 10 }, { key: "card", at: "10:20" }], next: { date: "2026-12-23", how: "Visit" } };

test("the note is built from the taps only, with each time, and the worker's own line", () => {
  const a = cleanAttempt(taps, day), text = attemptNote(a, "Alex", { line: "Curtains closed" });
  assert.match(text, /^Attempted visit\. I arrived at their room at 10:05 to see Alex\. There was no answer\./);
  assert.match(text, /10:05 knocked or rang the bell; 10:07 called their phone; 10:08 waited for 10 minutes; 10:20 left a card or note\./);
  assert.match(text, /Nothing worrying was seen or heard\. Curtains closed\. Next attempt: visit on Wednesday 23 December\.$/);
  const worried = cleanAttempt({ ...taps, worried: true, worries: ["post", "noContact"], noContactDays: 9, actions: [{ key: "manager", at: "10:25" }] }, day);
  const w = attemptNote(worried, "Alex", { inRow: 2 });
  assert.match(w, /Worries: post is piling up and no contact for 9 days\./);
  assert.match(w, /This is Alex's second missed visit in a row\./);
  assert.match(w, /What I did about it: 10:25 told my manager\./);
  assert.deepEqual(attemptSteps(worried).map(([t]) => t), ["10:05", "10:05", "10:07", "10:08", "10:20", "10:25"], "steps in time order");
});

test("only known taps and real times survive; what must be fixed is said plainly", () => {
  const a = cleanAttempt({ ...taps, tries: [...taps.tries, { key: "knock", at: "11:00" }, { key: "break-in", at: "10:00" }, { key: "text", at: "99:99" }] }, day);
  assert.deepEqual(a.tries.map((t) => t.key), ["knock", "call", "wait", "card", "text"]);
  assert.equal(a.tries.at(-1).at, "10:05", "a bad time falls back to the arrival time");
  assert.throws(() => cleanAttempt({ ...taps, tries: [] }, day), /at least one thing you tried/);
  assert.throws(() => cleanAttempt({ ...taps, worried: undefined }, day), /Yes or No/);
  assert.throws(() => cleanAttempt({ ...taps, worried: true, worries: [] }, day), /what worried you/);
  assert.throws(() => cleanAttempt({ ...taps, worried: true, worries: ["noContact"] }, day), /how many days/);
  assert.throws(() => cleanAttempt({ ...taps, next: { date: "2026-12-01", how: "Visit" } }, day), /today or later/);
});

test("declined or moved: only the reason and a date are asked, and the note says no support was given", () => {
  const short = { ...taps, place: undefined, tries: undefined };
  const d = cleanAttempt({ ...short, kind: "declined", reason: "unwell", tries: taps.tries }, day), m = cleanAttempt({ ...short, kind: "moved", reason: "worker" }, day);
  assert.deepEqual([d.tries, d.place, m.reason], [[], "", "worker"], "nothing tried is saved for these two");
  assert.equal(attemptNote(d, "Alex"), "Alex declined the visit. I was told at 10:05. Reason: did not feel well. The visit did not happen, so no support was given. Nothing worrying was seen or heard. Next attempt: visit on Wednesday 23 December.");
  assert.match(attemptNote(m, "Alex"), /^The visit was moved to another day\. The new date was agreed at 10:05\. Reason: I could not come\..* New date: visit on Wednesday 23 December\.$/);
  assert.equal(missedLine(d), "Declined the visit: did not feel well");
  assert.deepEqual(attemptSteps(d), [["10:05", "Declined the visit: did not feel well"]]);
  assert.throws(() => cleanAttempt({ ...short, kind: "declined", reason: "worker" }, day), /Tap the reason/);
  assert.throws(() => cleanAttempt({ ...short, kind: "moved", reason: "asked", next: {} }, day), /new date/);
  assert.throws(() => cleanAttempt({ ...short, kind: "moved", reason: "asked", worried: undefined }, day), /Yes or No/, "the worry question is still asked");
  assert.throws(() => cleanAttempt({ ...short, kind: "constructor" }, day), /Say where you went/);
});

test("the red card shows for a red sign, 2 or more in a row, or 14+ days with no contact; a high risk is added, not a reason alone", () => {
  const low = [{ name: "Money", score: 3 }], high = [...low, { name: "Mental health", score: 5 }];
  assert.deepEqual(concernReasons({ worries: [], inRow: 1, risks: low }), [], "a first no-answer with low risks: no card");
  assert.deepEqual(concernReasons({ worries: ["smell"], inRow: 1, risks: low }), ["A smell or noise from the room"]);
  assert.deepEqual(concernReasons({ worries: [], inRow: 2, risks: low }), ["Missed 2 visits in a row"]);
  // Every demo tenant has a risk of 5 or more, so this alone put the red card on every first no-answer.
  assert.deepEqual(concernReasons({ worries: [], inRow: 1, risks: high, since: 6 }), [], "a first no-answer, seen 6 days ago: no card");
  assert.deepEqual(concernReasons({ worries: [], inRow: 1, risks: low, since: 13 }), []);
  assert.deepEqual(concernReasons({ worries: [], inRow: 1, risks: low, since: 14 }), ["No contact for 14 days"], "Valor's rule: 14 days with no contact");
  assert.deepEqual(concernReasons({ worries: [], inRow: 2, risks: high }), ["Missed 2 visits in a row", "A risk scored 5 or more: Mental health, 5/10"], "the risk is still listed on the card");
  assert.equal(tellsManager({ worries: [] }, 2), false);
  assert.equal(tellsManager({ worries: [] }, 3), true, "3 in a row goes to the manager");
  assert.equal(tellsManager({ worries: ["post"] }, 1), true, "any worry goes to the manager");
  assert.equal(suggestNext(day, true, "2026-12-22"), "2026-12-17", "a worry: within a day");
  assert.equal(suggestNext(day, false, "2026-12-22"), "2026-12-22", "otherwise their usual day");
});

test("missed visits in a row count back from the latest note; any other note ends the run", () => {
  const n = (date, title, createdAt = `${date}T10:00:00Z`) => ({ date, title, text: title, createdAt });
  assert.equal(missedInRow([n("2026-12-01", "Session"), n("2026-12-08", "Missed visit"), n("2026-12-10", "Missed visit")]), 2);
  assert.equal(missedInRow([n("2026-12-08", "Missed visit"), n("2026-12-10", "Session")]), 0);
  assert.equal(missedInRow([{ date: "2026-12-09", contact: "No Access", text: "old style" }]), 1, "older missed notes count too");
  const r = { id: "x", name: "Alex Doe", moveIn: "2026-01-01", risks: [], proofs: [], notes: [n("2026-12-01", "Session"), n("2026-12-08", "Missed visit"), n("2026-12-10", "Missed visit")].map((x, i) => ({ ...x, id: `x${i}`, contact: x.title === "Missed visit" ? "No Access" : "In Person" })) };
  assert.ok(alerts(r, day).some((a) => a.text === "Missed 2 visits in a row"));
  assert.ok(itemsFor(r, day).some((i) => i.kind === "Missed visits in a row" && i.text === "Missed 2 visits in a row"), "on Team oversight");
});

test("the next attempt is a next step until any later visit or attempt is on file; the day audit counts the effort", () => {
  const miss = { id: "m1", date: "2026-12-16", title: "Missed visit", contact: "No Access", text: "Missed visit (No Access): Attempted visit.", createdAt: "2026-12-16T10:30:00Z",
    attempt: cleanAttempt(taps, day), nextSteps: [{ text: "Next attempt: visit", due: "2026-12-23", who: "Jo Bloggs" }] };
  const r = { id: "x", name: "Alex Doe", moveIn: "2026-01-01", risks: [], proofs: [], notes: [miss] };
  assert.deepEqual(openItems(r).map((x) => [x.text, x.due]), [["Next attempt: visit", "2026-12-23"]]);
  const later = { ...r, notes: [miss, { id: "s1", date: "2026-12-18", contact: "In Person", text: "Session.", followUps: [] }] };
  assert.ok(!openItems(later).some((x) => x.attempt), "done once they are seen");
  const [item] = dayItems([{ r, session: null }], day);
  assert.equal(item.kind, "Missed visit");
  assert.deepEqual(item.flags, ["Tried 4 things"]);
});

// ---------- The server: POST /api/missed with and without the attempt ----------
const PORT = 37000 + Math.floor(Math.random() * 2000), dir = mkdtempSync(join(tmpdir(), "attempt-")), base = `http://localhost:${PORT}`;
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
const today = new Date().toISOString().slice(0, 10), alex = async (who = "jo.bloggs") => (await call(who, "/api/residents")).json.find((r) => r.id === "alex");

test("server: the old /api/missed call still works; the attempt is saved with its RMS row and next step; 3 in a row reaches the manager", async () => {
  const old = await call("jo.bloggs", "/api/missed", { id: "alex", date: today, reason: "Not in; card left.", mode: "Absent" });
  assert.equal(old.status, 200, old.text);
  assert.equal(old.json.managerTold, null);
  let r = await alex();
  const o = r.notes.find((n) => n.id === old.json.noteId);
  assert.equal(o.text, "Missed visit (Absent): Not in; card left.");
  assert.deepEqual([o.rms.mode, o.rms.supportType, o.worker], ["Absent", "Support", "Jo Bloggs"]);

  const bad = await call("jo.bloggs", "/api/missed", { id: "alex", date: today, attempt: { ...taps, tries: [] } });
  assert.equal(bad.status, 400);
  assert.match(bad.json.error, /at least one thing you tried/);

  const next = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
  const two = await call("jo.bloggs", "/api/missed", { id: "alex", date: today, mode: "No Access", reason: "Lights off", attempt: { ...taps, next: { date: next, how: "Call" } } });
  assert.equal(two.status, 200, two.text);
  assert.equal(two.json.inRow, 2);
  assert.equal(two.json.managerTold, null, "2 in a row with no worry: the card shows, but the manager is not told by itself");
  r = await alex();
  const n = r.notes.find((x) => x.id === two.json.noteId);
  assert.match(n.text, /^Missed visit \(No Access\): Attempted visit\. .*10:07 called their phone.*Lights off\. Next attempt: call on /);
  assert.equal(n.signedBy ?? n.worker, "Jo Bloggs", "signed with the worker's name");
  assert.deepEqual([n.rms.mode, n.rms.followUp], ["No Access", next.split("-").reverse().join("/")]);
  assert.deepEqual(openItems(r).filter((x) => x.attempt).map((x) => [x.text, x.due, x.who]), [["Next attempt: call", next, "Jo Bloggs"]], "the next attempt is a next step");

  const three = await call("jo.bloggs", "/api/missed", { id: "alex", date: today, attempt: { ...taps, next: { date: next, how: "Visit" } } });
  assert.equal(three.json.inRow, 3);
  assert.equal(three.json.managerTold?.name, "Sam Patel");
  const urgent = itemsFor(await alex("sam.patel"), today).find((i) => i.href.endsWith(three.json.noteId));
  assert.equal(urgent?.level, 0, "Urgent on the manager's list");
  assert.match(urgent.text, /missed 3 visits in a row/);
  assert.equal(openItems(await alex()).filter((x) => x.attempt).length, 1, "only the latest booked attempt is open");
});

test("server: any worry reaches the manager, even on a first missed visit", async () => {
  await call("jo.bloggs", "/api/welfare", { id: "alex", how: "OK", next: today, mode: "By Phone", safeguarding: "none", line: "Rang Alex: all fine, new bus pass works.", signedBy: "Jo Bloggs" }); // ends the run
  const w = await call("jo.bloggs", "/api/missed", { id: "alex", date: today, attempt: { ...taps, worried: true, worries: ["smell"], next: { date: today, how: "Visit" } } });
  assert.equal(w.status, 200, w.text);
  assert.equal(w.json.inRow, 1);
  assert.equal(w.json.managerTold?.name, "Sam Patel");
  assert.match(itemsFor(await alex("sam.patel"), today).find((i) => i.href.endsWith(w.json.noteId)).text, /a smell or noise from the room/);
});

test("server: declined and moved are saved as missed visits under an RMS mode that exists, and a new date is a next step", async () => {
  const next = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10), kit = async () => (await call("jo.bloggs", "/api/residents")).json.find((r) => r.id === "kit");
  const send = (attempt, more) => call("jo.bloggs", "/api/missed", { id: "kit", date: today, attempt: { arrived: "10:05", worried: false, next: { date: next, how: "Visit" }, ...attempt }, ...more });
  assert.equal((await send({ kind: "moved" })).status, 400, "a reason is needed");
  const d = await send({ kind: "declined", reason: "busy" }, { mode: "In Person" });
  assert.equal(d.status, 200, d.text);
  const m = await send({ kind: "moved", reason: "asked" });
  assert.equal(m.status, 200, m.text);
  const r = await kit(), note = (x) => r.notes.find((n) => n.id === x.json.noteId);
  assert.deepEqual([d, m].map((x) => [note(x).title, note(x).rms.mode]), [["Missed visit", "No Access"], ["Missed visit", "Absent"]]);
  assert.match(note(d).text, /no support was given/);
  assert.deepEqual(openItems(r).filter((x) => x.attempt).map((x) => [x.text, x.due]), [["New date: visit", next]]);
});
