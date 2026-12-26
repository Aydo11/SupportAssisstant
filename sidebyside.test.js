// Side by Side: whose job, what we owe them, their answer about last time, and other people's views kept apart. Fictional residents only.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LEVELS, kindOf, promises, answered, halfSaid, followUpsFrom, cleanFollowUps, followLine, barrierStep, mattersFrom, cleanAgreed, agreedText, cleanOthers, otherLine, addPart, cardFor, cardPromises, lateBy } from "./public/sidebyside.js";
import { openItems, readyQuestions, nextStepProblem } from "./public/timeline.js";
import { liveTasks, taskOut, liveRecap, writeUpFill, keepTypedStep, carryAsks } from "./public/live.js";
import { taskStage, byStage } from "./public/stages.js";
import { focusOptions } from "./public/focus.js";
import { carried, nextOptions } from "./public/nextprep.js";
import { stepEvents, independence } from "./public/outcomes.js";
import { readBack, askAbout } from "./public/voice.js";
import { residentSummary } from "./public/residentsummary.js";
import { councilReport, ownWordsIn } from "./public/councilreport.js";
import { wholeFile } from "./public/wholefile.js";
import { partsOf, crmFrom, inOrder } from "./public/compile.js";

const dee = (notes) => ({ id: "dee", name: "Dee Marsh", worker: "Jo Bloggs", risks: [], goals: [], proofs: [], notes });
const note = (id, date, more) => ({ id, date, createdAt: `${date}T12:00:00Z`, worker: "Jo Bloggs", signedBy: "Jo Bloggs", text: "About the visit: x", ...more });
const OPEN = [{ text: "Cook one meal", who: "Dee", from: "2026-12-01" }, { text: "Ask when the kitchen is free", who: "Jo Bloggs", due: "2026-12-04", from: "2026-12-01" }, { text: "Fix the oven", who: "Sam Lee (our service)", due: "2026-12-20", from: "2026-12-01" }];

test("whose job: from the name on it, so older notes work", () => {
  const k = (who, more) => kindOf({ who, ...more }, "Dee", "Jo Bloggs");
  assert.deepEqual([k("Dee"), k("Dee and Jo Bloggs"), k("Both"), k("Jo Bloggs"), k("Me"), k("Sam Lee"), k("Dee Hall (our service)"), k("")], ["tenant", "tenant", "tenant", "worker", "worker", "service", "service", ""]);
  assert.equal(k("Jo Bloggs", { kind: "service" }), "service");
  assert.match(nextStepProblem([{ text: "Fix the oven", who: "Our service", due: "2026-12-20" }]), /name of the person/);
  assert.equal(nextStepProblem([{ text: "Fix the oven", who: "Sam Lee (our service)", due: "2026-12-20" }]), "");
});

test("what we said we would do is asked about in the visit on its own screen, and never as if it were theirs", () => {
  const ours = promises(OPEN, "Dee", "Jo Bloggs");
  assert.deepEqual(ours.map((x) => [x.i, x.kind]), [[1, "worker"], [2, "service"]]);
  assert.deepEqual(promises([{ text: "Next session", who: "Jo Bloggs" }, { text: "Next attempt: call", who: "Jo Bloggs", attempt: true }], "Dee"), []);
  const qs = readyQuestions(OPEN, [], 3, "Dee");
  assert.ok(qs.some((q) => /cook one meal/.test(q.text)) && !qs.some((q) => /kitchen is free|oven/.test(q.text)));
  const tasks = byStage(liveTasks([{ title: "Hello" }, { title: "Cook" }, { title: "End" }], qs, ours)), p = tasks.find((t) => t.kind === "promise");
  assert.equal(tasks.indexOf(p), 1); assert.equal(taskStage(p, tasks), "checkin");
  assert.equal(taskOut(p, {}, { "fu-s1": "done" }), null, "one is still not answered");
  assert.equal(taskOut(p, {}, { "fu-s1": "done", "fu-s2": "open", "fu-d2": "2026-12-22" }), null, "a new date needs a reason");
  const draft = { "fu-s1": "done", "fu-c1": "Free on Thursdays", "fu-s2": "open", "fu-d2": "2026-12-22", "fu-r2": "Waiting for a part" };
  assert.equal(taskOut(p, {}, draft).s, "done");
  assert.match(liveRecap({ tasks, live: {}, draft, first: "Dee" }), /Ask when the kitchen is free\. Done: Free on Thursdays\.[^]*Fix the oven\. Not done yet: Waiting for a part\. New date/);
  assert.ok(!liveTasks([], [], []).some((t) => t.kind === "promise"), "nothing owed: no extra screen");
  assert.ok(halfSaid({ "fu-s1": "open", "fu-d1": "2026-12-22" }, 1) && !halfSaid({}, 1) && answered({ "fu-s1": "changed" }, 1));
  assert.equal(lateBy("2026-12-04", "2026-12-10"), 6); assert.equal(lateBy("", "2026-12-10"), 0);
});

test("their answer: four buttons, their words, and a changed mind closes it without being a failure", () => {
  const q = (x) => (x === OPEN[0] ? "How did cooking go?" : ""), row = (saved, a = [{ q: "How did cooking go?", a: "I did it once" }], steps = []) => followUpsFrom(OPEN, saved, a, q, steps)[0];
  assert.deepEqual([row({ "fu-s0": "done" }), row({ "fu-s0": "partly" }), row({ "fu-s0": "no" }), row({ "fu-s0": "changed" })].map((f) => [f.status, f.answer, f.words]),
    [["done", "worked", "I did it once"], ["partly", "partly", "I did it once"], ["no", "blocked", "I did it once"], ["dropped", "changed", "I did it once"]]);
  assert.equal(row({}).status, "open"); assert.equal(row({ "fu-s0": "changed" }, []).reason, "", "nothing more is asked of them");
  assert.deepEqual(cleanFollowUps([{ text: "x", from: "y", status: "changed", words: "Not for me" }])[0], { text: "x", from: "y", status: "dropped", cameOf: "", reason: "Not for me", answer: "changed", words: "Not for me" });
  assert.match(followLine(cleanFollowUps([{ text: "Cook", status: "changed" }])[0]), /their choice, not a failure/);
  assert.deepEqual(cleanFollowUps([{ text: "Old", from: "2026-01-01", status: "done", cameOf: "Sorted", reason: "" }])[0], { text: "Old", from: "2026-01-01", status: "done", cameOf: "Sorted", reason: "" }, "an older note reads the same");
  const signed = (f) => dee([note("a", "2026-12-01", { nextSteps: [OPEN[0]] }), note("b", "2026-12-08", { followUps: cleanFollowUps([{ text: "Cook one meal", from: "2026-12-01", ...f }]) })]);
  const changed = signed({ status: "changed", words: "I would rather bake" });
  assert.deepEqual(openItems(changed), []); assert.ok(!stepEvents(changed).some((e) => e.how === "failed"));
  assert.ok(!nextOptions(changed, "2026-12-10").some((o) => /Another way/.test(o.title)));
  assert.equal(openItems(signed({ status: "partly" })).length, 1);
  const part = signed({ status: "partly", words: "I cooked once" }), c = carried(part)[0];
  assert.equal(c.didnt, ""); assert.match(c.part, /partly worked: I cooked once/); assert.ok(!nextOptions(part, "2026-12-10").some((o) => /Another way/.test(o.title)));
});

test("our own promise given a new date stays on the list with it, and why", () => {
  const f = followUpsFrom([OPEN[1]], { "fu-s0": "open", "fu-d0": "2026-12-18", "fu-r0": "The office was shut" });
  const r = dee([note("a", "2026-12-01", { nextSteps: [OPEN[1]] }), note("b", "2026-12-08", { followUps: cleanFollowUps(f) })]);
  assert.deepEqual(openItems(r).map((x) => [x.due, x.moved, x.from]), [["2026-12-18", "The office was shut", "2026-12-01"]]);
});

test("something got in the way becomes our job, in place of the same goal again", () => {
  const text = barrierStep("Cook one meal.", "the kitchen is always full");
  assert.equal(text, "Sort out what stopped ‘Cook one meal’: the kitchen is always full");
  const live = { agree: { text, who: "Our service", owner: "Sam Lee", due: "2026-12-12", barrier: "the kitchen is always full", of: "Cook one meal" } };
  assert.ok(keepTypedStep(live)); assert.equal(live.next[0].who, "Sam Lee (our service)");
  const patch = writeUpFill({}, { steps: [{ title: "Cook" }], live: { ...live, out: { 0: { s: "not", how: "blocked", why: "Kitchen full" } } }, first: "Dee", me: "Jo Bloggs" });
  assert.deepEqual([patch.n0, patch.w0, patch.stopped[text]], [text, "Sam Lee (our service)", { why: "the kitchen is always full", of: "Cook one meal" }]);
  const [f] = followUpsFrom([OPEN[0]], { "fu-s0": "no", stopped: patch.stopped }, [], () => "q", [{ text }]);
  assert.equal(f.to, text);
  const r = dee([note("a", "2026-12-01", { nextSteps: [OPEN[0]] }), note("b", "2026-12-08", { followUps: cleanFollowUps([f]), nextSteps: [{ text, who: "Sam Lee (our service)", due: "2026-12-12" }] })]);
  assert.deepEqual(openItems(r).map((x) => x.text), [text]);
  assert.equal(followUpsFrom([OPEN[0]], { "fu-s0": "no", stopped: patch.stopped }, [], () => "q", [])[0].to, undefined, "taken off in the write-up: theirs stays on the list");
});

test("what matters: only from what they said today, blank stays blank, and their words are theirs", () => {
  assert.equal(mattersFrom([{ q: "What would help today?", a: '"I want to cook more"' }]), "I want to cook more");
  for (const [q, a] of [["What would help today?", "yes"], ["How is the rent?", "It is late again"], ["What matters to you?", ""]]) assert.equal(mattersFrom([{ q, a }]), "");
  assert.equal(cleanAgreed({ matters: " ", helped: "" }), null);
  assert.equal(agreedText({ matters: "I want to cook more", helped: "I cook twice" }, "Dee"), 'Dee said: "I want to cook more". What would tell Dee it helped: "I cook twice".');
  const newer = dee([note("a", "2026-12-01", { nextSteps: [{ text: "Fix the oven", who: "Jo Bloggs", due: "2026-12-02" }, { text: "Join the gym", who: "Dee", idea: "theirs" }] }), note("b", "2026-12-08", { followUps: [], agreed: { matters: "I want to cook more", helped: "" } })]);
  assert.equal(focusOptions(newer, "2026-12-10")[0].title, "I want to cook more", "their newest priority first, before an older step of ours");
  assert.ok(!focusOptions(newer, "2026-12-10").some((o) => /oven/.test(o.title)));
});

test("someone else's view is kept apart: named, never in quote marks, never in their words, and still checked for a worry", () => {
  const [o] = cleanOthers([{ role: "family", who: "Ann", words: 'He said "I am fine".\nHe looks thin' }, { words: "no name" }, { role: "boss", words: "x" }]);
  assert.deepEqual(cleanOthers([{ words: "no name" }]), []);
  assert.equal(otherLine(o), "Ann (family) told us: He said 'I am fine'. He looks thin.");
  const n = addPart({ sections: [{ heading: "About the visit", text: "x" }, { heading: "Next steps", text: "y" }], rmsDetails: "About the visit: x\n\nNext steps: y" }, "Someone else's view", otherLine(o), "worker");
  assert.deepEqual(n.sections.map((s) => s.heading), ["About the visit", "Someone else's view", "Next steps"]);
  assert.match(n.rmsDetails, /x\n\nSomeone else's view: Ann [^]*\n\nNext steps: y$/);
  assert.ok(partsOf(n.rmsDetails, "Dee").some((p) => p.heading === "Someone else's view")); assert.ok(inOrder(n.rmsDetails, "Dee")); assert.match(crmFrom(n.rmsDetails, "Dee"), /He looks thin/);
  const lines = readBack({ sections: [] }, [], { first: "Dee", worker: "Jo", input: { others: [o], agreed: { matters: "I want to cook more" } } });
  assert.ok(lines.some((l) => l.label === "What someone else told us") && lines.some((l) => l.label === "What matters to you"));
  const r = dee([note("a", "2026-12-08", { others: [o], agreed: { matters: "I want to cook more", helped: "" }, rms: { details: n.rmsDetails } })]);
  assert.ok(!JSON.stringify(residentSummary(r, r.notes[0])).includes("thin"), "not on the tenant's own copy");
  assert.ok(carryAsks({ date: "2026-12-08", others: [{ role: "carer", who: "Al", words: "She said she wants to kill herself" }] }, { first: "Dee", worker: "Jo" }).some((x) => x.prompt === "check"));
});

test("how they want to do it is for today only: in no note, figure or fill", () => {
  assert.deepEqual(LEVELS.map(([, w]) => w), ["Show me", "Try with me", "I'll try"]);
  const live = { act: { level: "try" }, out: { 0: { s: "done", how: "together" } } }, fill = writeUpFill({}, { steps: [{ title: "Cook" }], live, first: "Dee", me: "Jo" });
  assert.ok(!/level|I'll try/.test(JSON.stringify(fill) + liveRecap({ steps: [{ title: "Cook" }], live, first: "Dee" })));
  for (const f of ["outcomes.js", "growth.js", "growthplus.js", "timeline.js", "residentsummary.js", "councilreport.js", "activity.js", "live.js"]) assert.doesNotMatch(readFileSync(new URL(`./public/${f}`, import.meta.url), "utf8"), /act\??\.level|A\.level/, f);
  assert.equal(independence(stepEvents(dee([note("a", "2026-12-08", { level: "try" })])), "2026-12-10", 8).done, 0);
});

test("a promise on a card they shared is asked about like any other, until a signed note says it is done", () => {
  const cards = [{ id: "c-1", worker: [{ by: "Jo Bloggs", at: "2026-12-02T09:00:00Z", kind: "accept", text: "Ask when the kitchen is quiet", due: "2026-12-05" }, { by: "Jo Bloggs", at: "2026-12-03T09:00:00Z", kind: "suggest", text: "Try soup", due: "" }] }, { id: "c-2", worker: [{ by: "Jo Bloggs", at: "2026-12-03T09:00:00Z", kind: "update", text: "All sorted", due: "" }] }];
  const list = cardPromises(cards, []), ours = promises([OPEN[0], ...list], "Dee", "Jo Bloggs");
  assert.deepEqual(ours.map((x) => [x.i, x.kind, x.card, x.due]), [["cc-1", "worker", "c-1", "2026-12-05"]]);
  const say = (saved) => cleanFollowUps(followUpsFrom([OPEN[0], ...list], saved)), row = (f) => [{ followUps: f }];
  assert.deepEqual(cardPromises(cards, row(say({ "fu-scc-1": "done" }))), []);
  assert.equal(cardPromises(cards, row(say({ "fu-scc-1": "open", "fu-dcc-1": "2026-12-20", "fu-rcc-1": "House meeting moved" })))[0].due, "2026-12-20");
  assert.deepEqual(cardPromises(cards, [{ nextSteps: [{ text: "x", card: "c-1" }] }]), []);
});

test("guidance: only an approved card in date is used, and a saved note is never called a report", () => {
  const cards = [{ topic: "food", state: "missing" }, { topic: "food", state: "outofdate" }, { topic: "money", state: "ok", on: false }, { topic: "appt", state: "ok", title: "A" }];
  assert.deepEqual(["food", "money", "appt"].map((x) => cardFor({ cards }, x)?.title ?? null), [null, null, "A"]); assert.equal(cardFor(null, "food"), null);
  assert.match(readFileSync(new URL("./public/sbsview.js", import.meta.url), "utf8"), /Saving a session note does not report a concern/);
});

// ---- The real server, demo sign-ins, its own data folder: one visit, then the next.
const PORT = 38000 + Math.floor(Math.random() * 1500), dir = mkdtempSync(join(tmpdir(), "sidebyside-")), base = `http://localhost:${PORT}`;
let server, jar;
before(async () => {
  server = spawn(process.execPath, ["server.js", "--demo"], { cwd: new URL(".", import.meta.url), env: { ...process.env, PORT, DATA_DIR: dir, MOCK_AI: "1", ANTHROPIC_API_KEY: "" } });
  let out = "";
  await new Promise((ok, no) => { server.stderr.on("data", (d) => (out += d)); server.stdout.on("data", (d) => { out += d; if (out.includes("Pathway on")) ok(); }); server.on("exit", () => no(new Error(out))); });
  const res = await fetch(`${base}/api/login`, { method: "POST", body: JSON.stringify({ username: "jo.bloggs", password: out.match(/^\s+\w+\s+jo\.bloggs\s+(\S+)$/m)[1] }) });
  jar = res.headers.get("set-cookie").split(";")[0];
});
after(() => { server?.kill(); rmSync(dir, { recursive: true, force: true, maxRetries: 20 }); });
const call = async (path, body) => { const res = await fetch(base + path, { method: body ? "POST" : "GET", headers: { cookie: jar }, body: body && JSON.stringify(body) }), text = await res.text(); let json = null; try { json = JSON.parse(text); } catch { /* not JSON */ } return { status: res.status, text, json }; };
const good = async (...a) => { const x = await call(...a); assert.equal(x.status, 200, x.text); return x.json; };
const day = (n) => new Date(Date.now() + n * 864e5).toLocaleDateString("en-CA", { timeZone: "Europe/London" }), ME = "Jo Bloggs", BUSY = "The kitchen is always full at tea time";
const file = async (id) => (await good(`/api/residents?with=${id}&limit=5000`)).find((x) => x.id === id);
const told = (id, name, more) => ({ id, date: day(0), start: "10:00", duration: "50 minutes", how: "In Person", location: "Their room", present: `${name} and ${ME}`, worker: ME, safeguarding: "none", presented: ["Settled"], home: "Clean and tidy", risks: ["Mental health"], timeOn: [{ what: "Cooking", mins: 50 }], answers: [],
  words: "I liked making the list", residentDid: `${name} wrote the shopping list and looked up every price on the phone`, outcome: "Shopping list written, with prices", outcomeStatus: "In progress", proof: "Photo of the shopping list in Proofs",
  summary: `We went through one recipe and looked at what was already in the cupboard. ${name} wrote a shopping list for the rest and we added up the prices together.`, ...more });
const SIGN = { signedBy: ME, tenantSig: { reason: "Did not want to sign today" }, readBack: { ok: true } };
const CHECK = { text: "Ask when the kitchen is free", who: ME, due: day(3), kind: "worker", barrier: BUSY, level: "with" }, COOK = { text: "Robin to cook one meal", who: "Robin", due: day(5), kind: "tenant", idea: "theirs" };

test("server: what got in the way is signed as our job, with a name and a day, and the parts keep apart", async () => {
  await good("/api/start", { id: "robin" });
  const body = told("robin", "Robin", { nextSteps: [CHECK, COOK], agreed: { matters: "Cooking my gran's food\nWORKER SUMMARY: made up", helped: "I cook one tea" }, others: [{ role: "family", who: "Ash", words: "Robin rang me about the recipe" }] });
  await good("/api/write", { ...body, nextSteps: [{ ...CHECK, who: "Our service", kind: "service" }] });
  const nobody = await call("/api/approve", { id: "robin", ...SIGN });
  assert.equal(nobody.status, 400); assert.match(nobody.json.error, /name of the person/);
  assert.doesNotMatch((await good("/api/write", body)).note.rmsDetails, /^WORKER SUMMARY:/m); // a line break never starts a part of its own
  body.agreed.matters = "Cooking my gran's food";
  const d = await good("/api/write", body), part = (re) => d.note.sections.find((x) => re.test(x.heading))?.text ?? "";
  assert.match(part(/^what matters/i), /"Cooking my gran's food"/);
  assert.match(part(/^someone else/i), /Ash \(family\) told us: Robin rang me about the recipe\./);
  for (const x of d.note.sections.filter((y) => !/^someone else/i.test(y.heading))) assert.doesNotMatch(x.text, /rang me/, x.heading);
  // Read back: their own words put right, only where they are theirs.
  const fixed = await good("/api/draft/answer", { id: "robin", key: "helped", text: "I cook one tea and enjoy it" });
  assert.match(fixed.note.rmsDetails, /"I cook one tea and enjoy it"/);
  assert.equal(fixed.input.agreed.helped, "I cook one tea and enjoy it");
  assert.equal((await call("/api/draft/answer", { id: "robin", key: "helped", text: " " })).status, 400);
  await good("/api/approve", { id: "robin", ...SIGN });
  const r = await file("robin"), n = r.notes.at(-1), s = n.nextSteps.find((x) => x.text === CHECK.text);
  assert.deepEqual([s.kind, s.barrier, s.who, s.due], ["worker", BUSY, ME, day(3)]);
  assert.deepEqual(n.agreed, { matters: "Cooking my gran's food", helped: "I cook one tea and enjoy it" });
  assert.equal(n.others.length, 1);
  assert.doesNotMatch(JSON.stringify(n), /"level"/); // how they wanted to do it is for that day only
  assert.deepEqual(promises(openItems(r), "Robin", ME).map((x) => x.text), [CHECK.text]);
  // What leaves the app: said by whom, never among Robin's own words, never on Robin's copy, and no trace of how they wanted to do it.
  const council = JSON.stringify(councilReport(r, { noteId: n.id, by: ME, today: day(0) })), all = JSON.stringify(wholeFile(r, { today: day(0) }));
  for (const x of [council, all]) { assert.match(x, /Ash \(family\) told us: Robin rang me about the recipe/); assert.match(x, /Cooking my gran's food/); assert.doesNotMatch(x, /Try with me|Show me|I'll try/); }
  assert.ok(!ownWordsIn(r, [n]).some((x) => /rang me/.test(JSON.stringify(x))));
  assert.doesNotMatch(JSON.stringify(residentSummary(r, n.id)), /rang me/);
});

test("server: next visit, our job moves with a reason, and a changed mind closes the step and is counted nowhere", async () => {
  const from = (await file("robin")).notes.at(-1).date;
  await good("/api/start", { id: "robin" });
  await good("/api/write", told("robin", "Robin", { words: "I would rather go out with my sister", summary: "We looked up the bus to the cafe and picked a day. We checked how much a drink and a sandwich cost there.", residentDid: "Robin rang the cafe to ask when it opens", outcome: "Cafe trip planned for Saturday", proof: "Photo of the calendar in Proofs",
    followUps: [{ text: CHECK.text, from, status: "open", due: day(6), reason: "The house meeting moved" }, { text: COOK.text, from, status: "changed", answer: "changed", words: "I'd rather go to the cafe" }], nextSteps: [{ text: "Robin to go to the cafe", who: "Robin", due: day(4) }] }));
  await good("/api/approve", { id: "robin", ...SIGN });
  const r = await file("robin"), n = r.notes.at(-1), open = openItems(r);
  assert.deepEqual([n.followUps[1].status, n.followUps[1].answer, n.followUps[1].words], ["dropped", "changed", "I'd rather go to the cafe"]);
  assert.ok(!open.some((x) => x.text === COOK.text));
  assert.deepEqual(open.filter((x) => x.text === CHECK.text).map((x) => [x.due, x.moved]), [[day(6), "The house meeting moved"]]);
  assert.deepEqual(stepEvents(r).filter((e) => e.noteId === n.id && e.text === COOK.text && ["failed", "declined"].includes(e.how)), []);
});

test("server: a visit begun before all this, with none of the new parts, still writes and signs; a worry in the new boxes is still a worry", async () => {
  await good("/api/start", { id: "dee" });
  const old = told("dee", "Dee", { nextSteps: [{ text: "Dee to buy the food on the list", who: "Dee", due: day(4) }], followUps: [{ text: "Bring the list", from: "2026-01-01", status: "done", cameOf: "" }] });
  const worry = await good("/api/write", { ...old, agreed: { matters: "I want my brother to stop hitting me", helped: "" } });
  assert.doesNotMatch(worry.note.sections.map((x) => x.text).join("\n"), /No concerns today/);
  const d = await good("/api/write", old);
  assert.ok(!d.note.sections.some((x) => /^(what matters|someone else)/i.test(x.heading)));
  await good("/api/approve", { id: "dee", ...SIGN });
  const n = (await file("dee")).notes.at(-1);
  assert.ok(!n.agreed && !(n.others ?? []).length);
});
