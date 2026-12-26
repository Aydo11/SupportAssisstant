import "./testclock.js"; // the demo data has fixed dates: start the clock on 10 Dec 2026
// Booking the next visit, and its Get ready being there on the day: made once, refreshed when the file changes, never over a
// focus chosen by hand or an open session, and made in code when the AI is down. Fictional residents, the demo mock AI.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { bookedVisit, nextVisitDate, groupFor, overdueText, addDays } from "./public/timeline.js";
import { staleWhy, prepSig, codePrep, usedPrep, madeLine } from "./public/nextprep.js";
import { calendarItems } from "./public/planner.js";
import { ROUTE_ROLES } from "./access.js";

// ---- The rules
const T = "2026-12-16";
const note = (date, x = {}) => ({ id: `n-${date}`, date, createdAt: `${date}T12:00:00Z`, worker: "Jo Bloggs", contact: "In person", text: "Met", proof: "x", ...x });
const res = (x = {}) => ({ id: "amy", name: "Amy Test", worker: "Jo Bloggs", moveIn: "2026-10-01", risks: [], goals: [], proofs: [], flags: [], documents: {}, notes: [note("2026-12-14")], ...x });
const booked = (date, time = "10:00") => ({ date, time, by: "Jo Bloggs", at: "2026-12-15T09:00:00Z" });

test("a booked visit is the next visit until it happens, is missed, or its session is open", () => {
  assert.equal(bookedVisit(res()), null); // old records have no booking
  const r = res({ booked: booked("2026-12-18") });
  assert.equal(nextVisitDate(r, T), "2026-12-18");
  assert.equal(nextVisitDate(res(), T), "2026-12-21"); // nothing booked: the usual weekday
  assert.equal(nextVisitDate(r, "2026-12-19"), "2026-12-28"); // after it: the usual day again
  assert.equal(bookedVisit({ ...r, notes: [...r.notes, note("2026-12-18")] }), null);
  assert.equal(bookedVisit({ ...r, notes: [...r.notes, note("2026-12-18", { title: "Missed visit", contact: "No Access", text: "Missed visit (No Access): no answer" })] }), null);
  assert.ok(bookedVisit({ ...r, notes: [...r.notes, note("2026-12-18", { supportType: "Welfare Check", title: "Welfare check" })] }), "a welfare check does not use it up");
  assert.equal(bookedVisit({ ...r, session: { date: "2026-12-18" } }), null);
  assert.ok(bookedVisit({ ...r, session: { date: T } }), "a session today leaves a later booking alone");
});
test("Today: a booked visit is due on its day, and needs attention when the day passes without it", () => {
  assert.equal(groupFor(res({ booked: booked("2026-12-18") }), T), "week");
  assert.equal(groupFor(res({ booked: booked(T) }), T), "today");
  assert.equal(groupFor(res({ booked: booked("2026-12-15") }), T), "attention");
  assert.equal(overdueText(res({ booked: booked("2026-12-15") }), T), "Overdue · booked visit not done");
  assert.equal(groupFor(res({ notes: [note("2026-12-09")], booked: booked("2026-12-17") }), T), "week"); // due by the week, but booked for tomorrow
  assert.equal(groupFor(res({ notes: [note("2026-11-20")], booked: booked("2026-12-17") }), T), "attention"); // booking never hides late contact
});
test("the calendar shows the booked day and time once, then the usual weekly visits", () => {
  const list = (r) => calendarItems([r], { name: "Jo Bloggs", role: "worker" }, T, "2026-12-31").filter((x) => x.kind === "session").map((x) => [x.date, x.time, x.text]);
  assert.deepEqual(list(res({ booked: booked("2026-12-18", "14:30") })), [["2026-12-18", "14:30", "Booked visit"], ["2026-12-25", "", "Planned visit"]]);
});
test("a prep goes out of date for a new plan, new forms and a visit moved to another week", () => {
  const r = res({ roadmap: { start: "2026-12-01", versions: [], weeks: [1, 2, 3, 4].map((week) => ({ week, title: "Money", outcome: "x", risk: "Money" })) }, plans: [], assessments: [{}] });
  const p = { made: { at: "2026-12-15T10:00:00Z", how: "ai", sig: prepSig(r), forDate: "2026-12-18" } };
  assert.deepEqual(staleWhy(p, r), []);
  assert.deepEqual(staleWhy(p, { ...r, plans: [{}] }), ["a new plan was started"]);
  assert.deepEqual(staleWhy(p, { ...r, assessments: [{}, {}] }), ["the risk assessment or support plan was updated"]);
  assert.deepEqual(staleWhy(p, { ...r, plans: undefined, assessments: undefined }), [], "the phone's offline copy leaves these out");
  assert.deepEqual(staleWhy(p, { ...r, booked: { ...booked("2026-12-25"), at: "2026-12-15T11:00:00Z" } }), ["the visit was moved to another week"]);
  assert.deepEqual(staleWhy({ mainFocus: "x" }, r), []); // an older prep that can't tell
});
test("Get ready without the AI: only what is on the file, the 5+ check-in kept, nothing guessed for an empty file", () => {
  const r = res({ risks: [{ name: "Money and rent", score: 6 }, { name: "Mental health", score: 7 }], roadmap: { start: "2026-12-14", weeks: [{ week: 1, title: "Money and rent (6)", outcome: "Rent paid by Friday.", risk: "Money and rent (6)", proof: "Bank screenshot" }] } });
  const p = codePrep(r, { today: T, choice: { title: "Money and rent", risk: "Money and rent", why: "This week on the plan" } });
  assert.equal(p.plannedOutcome, "Rent paid by Friday.");
  assert.equal(p.proofToCollect[0], "Bank screenshot");
  assert.deepEqual(p.checkIns, ["Mental health (7)"]);
  assert.ok(p.questions.some((q) => /mental health/.test(q.text)));
  const e = codePrep(res({ notes: [] }), { today: T });
  assert.equal(e.mainFocus, "Getting to know each other");
  assert.match(e.whereNow, /No weekly plan yet\. This is the first visit\./);
  assert.doesNotMatch(JSON.stringify(e), /last week's note|undefined|null|\d{5}/);
  assert.equal(usedPrep(null), null);
});

// ---- The real server in demo mode
const PORT = 38000 + Math.floor(Math.random() * 500), dir = mkdtempSync(join(tmpdir(), "booking-")), down = join(dir, "ai-down"), url = `http://localhost:${PORT}`;
let server, jar = {};
before(async () => {
  server = spawn(process.execPath, ["server.js", "--demo"], { cwd: new URL(".", import.meta.url), env: { ...process.env, PORT, DATA_DIR: dir, ANTHROPIC_API_KEY: "", MOCK_AI_DOWN: down } });
  let out = "";
  await new Promise((ok, no) => {
    server.stderr.on("data", (d) => { out += d; });
    server.stdout.on("data", (d) => { out += d; if (out.includes("Pathway on")) ok(); });
    server.on("exit", () => no(new Error(out)));
  });
  for (const [, user, pass] of out.matchAll(/^\s+\w+\s+([\w.]+)\s+(\S+)$/gm)) jar[user] = (await fetch(`${url}/api/login`, { method: "POST", body: JSON.stringify({ username: user, password: pass }) })).headers.get("set-cookie").split(";")[0];
});
after(() => { server?.kill(); rmSync(dir, { recursive: true, force: true, maxRetries: 20 }); });
const call = async (path, body, who = "jo.bloggs") => {
  const r = await fetch(url + path, { method: body ? "POST" : "GET", headers: { cookie: jar[who] }, body: body && JSON.stringify(body) }), text = await r.text();
  return { status: r.status, text, json: (() => { try { return JSON.parse(text); } catch { return null; } })() };
};
const one = async (id, who = "alex.reid") => (await call("/api/residents", undefined, who)).json.find((r) => r.id === id);
const settled = async (id) => { let r; for (let i = 0; i < 200 && (r = await one(id)).nextBusy; i++) await new Promise((ok) => setTimeout(ok, 30)); return r; };
const today = new Date().toISOString().slice(0, 10), later = (n) => addDays(today, n);
const pickedReady = (id, x = {}) => call("/api/prepare", { id, worker: "Jo Bloggs", open: [], choice: { title: "Money", by: "picked" }, ...x });

test("server: who can book, and what is refused", async () => {
  assert.deepEqual(ROUTE_ROLES["POST /api/book"], ["worker", "manager", "admin"]);
  const b = { id: "kit", date: later(3), time: "10:30" };
  for (const who of ["priya.shah", "lee.turner", "rhona.price"]) assert.equal((await call("/api/book", b, who)).status, 403, who);
  assert.equal((await call("/api/book", { ...b, id: "sam" })).status, 403); // not Jo's tenant
  for (const x of [{ date: later(-1) }, { date: "2027-02-30" }, { date: "soon" }, { date: later(800) }, { time: "" }, { time: "25:00" }]) assert.equal((await call("/api/book", { ...b, ...x })).status, 400, JSON.stringify(x));
  assert.equal((await one("kit")).booked, undefined);
});
test("server: booking twice and two quick requests make one booking and one Get ready, no session, note or to-do", async () => {
  const before = await one("kit"), todos = async () => JSON.stringify((await call("/api/mytodos")).json ?? null), t0 = await todos();
  const [a, b] = await Promise.all([call("/api/book", { id: "kit", date: later(5), time: "10:30" }), call("/api/book", { id: "kit", date: later(5), time: "10:30" })]);
  assert.deepEqual([a.status, b.status], [200, 200], a.text);
  assert.deepEqual(a.json, b.json);
  const r = await settled("kit"), made = r.nextPrep.auto;
  assert.deepEqual([r.booked.date, r.booked.time, r.booked.by], [later(5), "10:30", "Jo Bloggs"]);
  assert.equal(made.forDate, later(5));
  assert.equal(r.nextPrep.made.how, "ai");
  assert.ok(r.nextPrep.guide.steps.length);
  assert.equal((await call("/api/book", { id: "kit", date: later(5), time: "10:30" })).json.booked.at, a.json.booked.at); // a retry
  const again = await settled("kit");
  assert.equal(again.nextPrep.auto.at, made.at, "the same Get ready, not a second one");
  assert.equal(again.session, before.session);
  assert.equal(again.notes.length, before.notes.length);
  assert.equal(await todos(), t0);
  // A manager who can see the resident moves it: still one booking.
  assert.equal((await call("/api/book", { id: "kit", date: later(6), time: "15:00" }, "alex.reid")).json.booked.by, "Alex Reid");
  assert.deepEqual([(await settled("kit")).booked.date, (await one("kit")).booked.time], [later(6), "15:00"]);
});
test("server: changing the booking while its Get ready is being made ends with one made for the last date", async () => {
  await Promise.all([call("/api/book", { id: "robin", date: later(2), time: "09:00" }), call("/api/book", { id: "robin", date: later(16), time: "11:00" })]);
  const r = await settled("robin");
  assert.equal(r.nextPrep.auto.forDate, r.booked.date);
  assert.deepEqual(staleWhy(r.nextPrep, r), []);
});
test("server: a new resident with no notes is prepared for the first visit", async () => {
  const prop = (await call("/api/properties", undefined, "alex.reid")).json.find((p) => p.free?.length);
  const { id } = (await call("/api/residents", { name: "Nia Example", age: 30, propertyId: prop.id, room: prop.free[0], moveIn: later(-2), worker: "Jo Bloggs" }, "alex.reid")).json;
  assert.equal((await call("/api/book", { id, date: later(1), time: "10:00" })).status, 200);
  const r = await settled(id);
  assert.equal(r.notes.length, 0);
  assert.ok(r.nextPrep, "made with no notes and no plan");
  assert.match(madeLine(r.nextPrep.auto), /from their file \(no visits yet\)/);
  const p = await pickedReady(id);
  assert.equal(p.json.made.at, r.nextPrep.made.at, "Get ready opens the one already made");
});
test("server: refreshed when something changes before the visit, never over a focus chosen by hand, never once started", async () => {
  await call("/api/book", { id: "dee", date: later(1), time: "10:00" });
  await settled("dee");
  const p1 = (await pickedReady("dee")).json;
  assert.equal((await pickedReady("dee")).json.made.at, p1.made.at); // asked again: the same one
  const missed = () => call("/api/missed", { id: "dee", date: today, reason: `No answer at the door at ${Math.random()}` });
  assert.equal((await missed()).status, 200);
  let r = await one("dee");
  assert.equal(r.prep.made.at, p1.made.at, "still there, so a phone keeps it");
  assert.deepEqual(staleWhy(r.prep, r), ["a missed visit"]);
  const [p2, twin] = (await Promise.all([pickedReady("dee"), pickedReady("dee")])).map((x) => x.json);
  assert.equal(p2.auto.updatedSince, p1.auto.at);
  assert.match(madeLine(p2.auto), /updated since .*: a missed visit/);
  assert.equal(twin.made.at, p2.made.at, "two quick requests end with one");
  // Changed again: refreshed again (it is not a one-off).
  await missed();
  const p3 = (await pickedReady("dee")).json;
  assert.notEqual(p3.made.at, p2.made.at);
  // Chosen by hand: kept, whatever changes, and booking does not replace it.
  const hand = (await call("/api/prepare", { id: "dee", worker: "Jo Bloggs", open: [], choice: { other: "Finding a cheap gym", by: "resident" } })).json;
  await missed();
  assert.equal((await pickedReady("dee")).json.choice.title, hand.choice.title);
  await call("/api/book", { id: "dee", date: later(9), time: "10:00" });
  r = await settled("dee");
  assert.equal(r.prep.choice.title, "Finding a cheap gym");
  assert.equal(r.prep.questions[0].forRisk, "Since last time", "the missed visits are still asked about first");
  // Once the session has started nothing is refreshed.
  await call("/api/prepare", { id: "alex", worker: "Jo Bloggs", open: [] });
  const a = await one("alex");
  await call("/api/start", { id: "alex" });
  const odd = { id: "alex", how: "Struggling", safeguarding: "none", next: later(5), mode: "By Phone", line: "Alex said her ex hits her.", signedBy: "Jo Bloggs" }, held = await call("/api/welfare", odd);
  assert.equal(held.status, 400); assert.match(JSON.stringify(held.json), /her ex hits her/); // danger words are never saved beside "no concerns" without a reason
  assert.equal((await call("/api/welfare", { id: "alex", how: "OK", safeguarding: "none", next: later(5), mode: "By Phone", line: "Alex said the week had been quiet and the post had come.", signedBy: "Jo Bloggs" })).status, 200);
  assert.equal((await pickedReady("alex")).json.made.at, a.prep.made.at);
  assert.equal((await call("/api/cancel-session", { id: "alex", reason: "Test", by: "Jo Bloggs" })).status, 200);
});
test("server: the AI is down: Get ready is made from the file and says so; Try the AI again keeps the focus", async () => {
  await call("/api/plan", { id: "alex", weeks: 4 });
  writeFileSync(down, "");
  try {
    const p = await call("/api/prepare", { id: "alex", worker: "Jo Bloggs", open: [], choice: { title: "Mental health", risk: "Mental health", why: "On their risk plan", by: "resident" } });
    assert.equal(p.status, 200, p.text);
    assert.equal(p.json.made.how, "code");
    assert.equal(p.json.choice.title, "Mental health");
    assert.ok(p.json.questions.length >= 2 && p.json.plannedOutcome && p.json.bring.length);
    assert.doesNotMatch(p.text, /\[Mock\]/);
    assert.ok((await call("/api/guide", { id: "alex" })).json.steps.length >= 3);
    const no = await call("/api/prepare", { id: "alex", worker: "Jo Bloggs", open: [], again: true });
    assert.equal(no.status, 503);
    assert.match(no.text, /busy|not available|could not answer/);
    assert.equal((await one("alex")).prep.made.at, p.json.made.at, "nothing lost when it fails again");
  } finally { rmSync(down, { force: true }); }
  const yes = (await call("/api/prepare", { id: "alex", worker: "Jo Bloggs", open: [], again: true })).json;
  assert.equal(yes.made.how, "ai");
  assert.deepEqual([yes.choice.title, yes.choice.by], ["Mental health", "resident"]);
  assert.equal((await call("/api/prepare", { id: "alex", worker: "Jo Bloggs", open: [], again: true })).json.made.at, yes.made.at); // made by the AI already
  assert.ok(yes.sources.some((x) => x.what === "Visit note" && x.noteId) && yes.sources.some((x) => x.what === "Risk assessment"), "says which records it came from");
  // Change this plan: reword it, set the AI's plan aside, ask for the AI again. The focus stays the same.
  const ed = (await call("/api/prep/edit", { id: "alex", plannedOutcome: "Alex picks one walk", questions: ["How was the park?", ""] })).json;
  assert.deepEqual([ed.plannedOutcome, ed.questions[0].text, ed.questions[1].text, ed.questions.length], ["Alex picks one walk", "How was the park?", yes.questions[1].text, yes.questions.length]); // an empty box keeps its question
  assert.equal(ed.edited.by, "Jo Bloggs");
  const aside = (await call("/api/prepare", { id: "alex", worker: "Jo Bloggs", open: [], plainPlan: true })).json;
  assert.deepEqual([aside.made.how, aside.choice.title], ["plain", "Mental health"]); assert.doesNotMatch(JSON.stringify(aside), /\[Mock\]/);
  const back = (await call("/api/prepare", { id: "alex", worker: "Jo Bloggs", open: [], remake: true })).json;
  assert.deepEqual([back.made.how, back.choice.title, back.edited], ["ai", "Mental health", undefined]);
  for (const who of ["lee.turner", "rhona.price"]) assert.equal((await call("/api/prep/edit", { id: "alex", plannedOutcome: "x" }, who)).status, 403, who);
});
test("server: signing books the next visit and keeps a short copy of the Get ready used; a bad date saves nothing", async () => {
  await call("/api/start", { id: "alex" });
  const w = await call("/api/write", { id: "alex", safeguarding: "none", presented: ["Calm"], home: "Tidy", start: "10:30", duration: "45 minutes", how: "In Person", location: "Alex's room", present: "Alex and Jo Bloggs", residentDid: "Chose two walks and wrote them on the calendar alone", barriers: "None",
    risks: ["Mental health"], timeOn: [{ what: "Planning walks", mins: 45 }], words: "I feel lighter after a walk", summary: "Alex and I looked at the week together and picked two short walks near the park. Alex wrote both on the wall calendar and set a phone alarm for each. We talked about what makes the mornings hard and Alex said getting outside before ten helps most. I showed Alex how to change the alarm sound and Alex did the second one without help. We looked at the route on the map and Alex chose the way past the pond.",
    outcome: "Two walks planned and written on the calendar", proof: "Photo of the calendar", answers: [], followUps: [], nextSteps: [{ text: "Go on the first walk", due: later(4), who: "Alex" }], gapAnswers: [{ q: "What did Alex do themselves?", a: "Alex wrote the walks on the calendar and set the alarm with no help from me." }] });
  assert.equal(w.status, 200, w.text);
  const used = (await one("alex")).prep, sign = (book) => call("/api/approve", { id: "alex", signedBy: "Jo Bloggs", tenantSig: { reason: "Did not want to sign today" }, ...(book && { book }) });
  const n0 = (await one("alex")).notes.length;
  assert.equal((await sign({ date: later(-3), time: "10:00" })).status, 400);
  assert.equal((await one("alex")).notes.length, n0);
  const ok = await sign({ date: later(6), time: "13:00" });
  assert.equal(ok.status, 200, `${ok.text} ${JSON.stringify(w.json.audit?.fixBeforeApproval)}`);
  const r = await settled("alex"), n = r.notes.find((x) => x.id === ok.json.noteId);
  assert.deepEqual([r.booked.date, r.booked.time, r.nextPrep.auto.forDate], [later(6), "13:00", later(6)]);
  assert.equal(n.prepUsed.focus, used.mainFocus);
  assert.equal(n.prepUsed.outcome, used.plannedOutcome);
  assert.deepEqual([n.prepUsed.at, n.prepUsed.how], [used.made.at, "ai"]);
  assert.ok(n.prepUsed.questions.length >= 1);
  assert.equal(r.notes.find((x) => x.id !== n.id).prepUsed, undefined); // older notes are left as they are
});
test("server: a form the AI could not read is named on the resident until it is read; nothing else is saved", async () => {
  writeFileSync(down, "");
  const files = [{ name: "scan.png", type: "image/png", kind: "risk", data: "iVBORw0KGgo=" }];
  try { assert.notEqual((await call("/api/forms", { id: "kit", files })).status, 200); } finally { rmSync(down, { force: true }); }
  assert.deepEqual((await one("kit")).needsInfo, ["a document could not be read: scan.png"]);
  assert.deepEqual((await one("dee")).needsInfo, []);
});

test("server: moving a booked visit moves its booking too, at the same time of day", async () => {
  const moved = (id, date, who) => call("/api/missed", { id, date: today, type: "Support Session", attempt: { kind: "moved", reason: "asked", arrived: "10:00", worried: false, next: { date, how: "Visit" } } }, who);
  assert.equal((await call("/api/book", { id: "alex", date: later(3), time: "14:30" })).status, 200);
  const m = await moved("alex", later(9));
  assert.equal(m.status, 200, m.text);
  const { date, time } = (await one("alex")).booked;
  assert.deepEqual([date, time], [later(9), "14:30"]);
  // Nothing booked: no time is made up, the new date is only the next step.
  const free = (await call("/api/residents", undefined, "alex.reid")).json.find((r) => !r.booked && !r.archived && !r.session);
  assert.ok(free, "a tenant with nothing booked");
  assert.equal((await moved(free.id, later(5), "alex.reid")).status, 200);
  assert.equal((await one(free.id)).booked, undefined);
});
