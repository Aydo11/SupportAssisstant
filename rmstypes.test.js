// RMS support types and modes (public/rmstypes.js): the config, old records read as the new words, what counts as support,
// each type's form (POST /api/entry), the manager alert, the audit rules and the exact Copy for RMS / CSV words.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SUPPORT_TYPES, TYPE_NAMES, MODES, modeOf, supportTypeOf, kindOf, countsAsSupport, classify, rmsDuration } from "./public/rmstypes.js";
import { sessions, contactCounts } from "./public/timeline.js";
import { checkFile } from "./audit.js";
import { sessionsCsv } from "./public/exportlog.js";
import { parseCsv } from "./supportlog.js";
import { itemsFor } from "./public/oversight.js";

test("the lists are exactly RMS's, with Video as our extra", () => {
  assert.deepEqual(TYPE_NAMES.toSorted(), ["Appointment", "Complaint", "Correspondence", "Eviction", "Finance", "General", "Housing Benefit", "Incident", "Relocate", "Resident Charge", "Room Check", "Safeguarding", "Support", "Warning", "Welfare Check"]);
  assert.deepEqual(MODES, ["In Person", "By Phone", "Text Message", "Email", "By Post", "Indirect", "Administration", "No Access", "Absent", "Video"]);
  assert.ok(SUPPORT_TYPES.every((t) => t.what && ["support", "logged", "housing"].includes(t.kind)), "each type says what it is for");
});

test("old records are read as the new words; nothing stored changes", () => {
  assert.equal(modeOf("In person"), "In Person");
  assert.equal(modeOf("Phone call"), "By Phone");
  assert.equal(modeOf("Video call"), "Video");
  assert.equal(modeOf("Missed"), "No Access");
  assert.equal(modeOf(""), "In Person");
  assert.equal(modeOf("Face to Face"), "In Person"); // older RMS words
  assert.equal(modeOf("Telephone"), "By Phone");
  assert.equal(supportTypeOf({ contact: "Phone call", title: "Welfare call", welfare: { how: "OK" } }), "Welfare Check");
  assert.equal(supportTypeOf({ supportType: "Key Work Session" }), "Support");
  assert.equal(supportTypeOf({ supportType: "welfare call" }), "Welfare Check");
  assert.equal(supportTypeOf({}), "Support");
  const note = { date: "2026-12-01", contact: "Missed", text: "Missed visit: not in" }, copy = structuredClone(note);
  const [s] = sessions({ notes: [note], proofs: [], risks: [] });
  assert.deepEqual([s.supportType, s.mode, s.kind, s.type, s.outcome], ["Support", "No Access", "missed", "Missed", "Missed"]);
  assert.deepEqual(note, copy);
});

test("what counts: support types, logged ones, housing management, and the modes that never count", () => {
  for (const t of ["Support", "Appointment", "Finance", "Housing Benefit", "Safeguarding"]) assert.ok(countsAsSupport(t, "In Person"), t);
  for (const t of ["Welfare Check", "Room Check", "Correspondence", "Resident Charge", "General"]) assert.equal(kindOf(t, "In Person"), "logged", t);
  for (const t of ["Warning", "Complaint", "Incident", "Eviction", "Relocate"]) assert.equal(kindOf(t, "In Person"), "housing", t);
  for (const m of ["Administration", "Email", "By Post"]) assert.equal(kindOf("Support", m), "logged", m);
  for (const m of ["No Access", "Absent"]) assert.equal(kindOf("Support", m), "missed", m);
  for (const m of ["By Phone", "Text Message", "Indirect", "Video"]) assert.ok(countsAsSupport("Finance", m), m);
  // Logged entries need no outcome or proof: never "Talk only", never "Proof missing".
  const r = { notes: [{ date: "2026-12-01", supportType: "Room Check", contact: "In Person", text: "Room check." }], proofs: [], risks: [] };
  assert.equal(sessions(r)[0].outcome, "Logged");
  assert.deepEqual(contactCounts({ ...r, notes: [...r.notes, { date: "2026-12-02", contact: "Absent", text: "x" }] }, "2026-12-01", "2026-12-31"), { meet: 1, calls: 0, missed: 1 });
  assert.equal(rmsDuration(45), "45");
  assert.equal(rmsDuration(47), "45");
  assert.equal(rmsDuration(0), "");
});

test("file audit: welfare-only weeks, mostly welfare checks, safeguarding with no follow-up in 7 days", () => {
  const n = (date, supportType, contact, text) => ({ date, created: date, worker: "Jo Bloggs", supportType, contact, text });
  const long = "We went through the rent statement line by line, rang the housing officer and agreed a payment plan of ten pounds a week together today.";
  const notes = [n("2026-11-02", "Support", "In Person", long), n("2026-11-03", "Safeguarding", "In Person", `${long} A visitor took money; told Sam Patel, reference SG-1.`),
    n("2026-11-09", "Welfare Check", "By Phone", "Safe and well."), n("2026-11-11", "Welfare Check", "In Person", "Seen at the door, well."),
    n("2026-11-16", "Welfare Check", "By Phone", "Answered and fine."), n("2026-11-18", "Welfare Check", "Text Message", "Replied, all OK.")];
  const c = checkFile({ name: "Alex Sample", worker: "Jo Bloggs", moveIn: "2026-11-02", risks: [], proofs: [] }, notes, [], { today: "2026-11-30" });
  const by = (code) => c.findings.filter((f) => f.code === code);
  assert.match(by("noSupport")[0].title, /^2 weeks with no support delivered/); // 9 and 16 Nov: entries, but none of them support
  assert.equal(by("mostlyWelfare").length, 1);
  assert.equal(by("noFollowUp7").length, 1);
  assert.equal(by("noFollowUp7")[0].date, "2026-11-03");
  assert.ok(!by("short").length, "logged entries are not held to the support note length");
  assert.deepEqual(c.gaps.map((g) => [g.from, g.weeks]), [["2026-11-09", 3]]); // weeks with only welfare/room checks are gaps in support
  // A support or housing entry within 7 days is a follow-up.
  const followed = checkFile({ name: "Alex Sample", worker: "Jo Bloggs", moveIn: "2026-11-02", risks: [], proofs: [] }, [...notes, n("2026-11-07", "Support", "By Phone", long)], [], { today: "2026-11-30" });
  assert.ok(!followed.findings.some((f) => f.code === "noFollowUp7"));
});

test("CSV export: the same Support Type and Mode words as Copy for RMS", () => {
  const r = { id: "t", name: "T P", worker: "Jo Bloggs", proofs: [], risks: [], notes: [
    { id: "t-0", date: "2026-12-01", worker: "Jo Bloggs", contact: "Phone call", title: "Welfare call", welfare: {}, text: "Fine.", lateEntries: [] },
    { id: "t-1", date: "2026-12-02", worker: "Jo Bloggs", contact: "Absent", supportType: "Support", text: "Not there.", lateEntries: [] },
    { id: "t-2", date: "2026-12-03", worker: "Jo Bloggs", contact: "By Post", supportType: "Warning", text: "Warning.", rms: { duration: "15" }, lateEntries: [] }] };
  const rows = parseCsv(sessionsCsv(r).slice(1)).slice(1).map((x) => x.slice(1, 4));
  assert.deepEqual(rows, [["Welfare Check", "By Phone", ""], ["Support", "Absent", ""], ["Warning", "By Post", "15"]]);
});

// ---- The real server, with demo sign-ins, on its own data folder (as drafts.test.js).
const PORT = 35000 + Math.floor(Math.random() * 2000), dir = mkdtempSync(join(tmpdir(), "rmstypes-")), base = `http://localhost:${PORT}`;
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
const today = new Date().toISOString().slice(0, 10), uk = today.split("-").reverse().join("/");
const entry = (body) => call("jo.bloggs", "/api/entry", { id: "alex", date: today, mode: "In Person", ...body });
const alex = async (who = "jo.bloggs") => (await call(who, "/api/residents")).json.find((r) => r.id === "alex");
const PDF = { name: "warning-letter.pdf", type: "application/pdf", data: Buffer.from("%PDF-1.4 made-up letter").toString("base64") };

test("server: each type asks for what it needs", async () => {
  const no = async (body, re) => { const x = await entry(body); assert.equal(x.status, 400, x.text); assert.match(x.json.error, re); };
  await no({ type: "Support", text: "x" }, /Pick a support type/); // sessions use the full write-up
  await no({ type: "Welfare Check", text: "x" }, /Pick a support type/); // and welfare checks their own form
  await no({ type: "General", text: "x", mode: "Absent" }, /Pick the mode/); // a missed visit is recorded as one
  await no({ type: "General", text: "x", mins: 7 }, /5-minute steps/);
  await no({ type: "Incident", text: "Window smashed in the kitchen." }, /who you told/);
  await no({ type: "Incident", text: "Window smashed in the kitchen.", toldWho: "Sam Patel" }, /date you told/);
  await no({ type: "Incident", text: "Window smashed in the kitchen.", toldWho: "Sam Patel", toldWhen: today }, /reference/);
  await no({ type: "Safeguarding", text: "A visitor took his bank card.", toldWho: "Sam Patel", toldWhen: today, reference: "SG-9" }, /risk/);
  await no({ type: "Safeguarding", text: "A visitor took his bank card.", toldWho: "Sam Patel", toldWhen: today, reference: "SG-9", risks: ["Money and rent"] }, /came out of it/);
  await no({ type: "Warning", text: "Smoking in the room." }, /reason/);
  await no({ type: "Warning", text: "Smoking in the room.", reason: "Breach of the licence: smoking" }, /Attach the letter/);
  await no({ type: "Eviction", text: "Notice given.", reason: "Rent arrears", letter: { ...PDF, type: "text/plain" } }, /PDF/);
  await no({ type: "Room Check", text: "" }, /condition/);
  await no({ type: "Room Check", condition: "Clean and tidy" }, /repairs/);
  assert.equal((await entry({ type: "Room Check", condition: "Clean and tidy", repairs: "Window latch broken, reported" })).status, 200);
  assert.equal((await entry({ type: "Correspondence", mode: "By Post", text: "Council tax letter forwarded to the resident." })).status, 200);
  const w = await entry({ type: "Warning", text: "Smoking in the room again on Tuesday.", reason: "Breach of the licence: smoking", letter: PDF });
  assert.equal(w.status, 200, w.text);
  const r = await alex(), note = r.notes.find((n) => n.id === w.json.noteId);
  assert.match(note.text, /Licence signed|No signed licence on file/);
  assert.ok(r.proofs.some((p) => p.noteId === w.json.noteId && p.name === "warning-letter.pdf"), "the letter is filed with the entry");
});

test("server: Safeguarding and Incident tell the manager at once; the worker sees who was told", async () => {
  const x = await entry({ type: "Safeguarding", mode: "In Person", mins: 30, followUp: today, text: "A visitor took his bank card and PIN.", toldWho: "Sam Patel and police", toldWhen: today,
    reference: "SG-2026-114", risks: ["Money and rent"], outcome: "Card cancelled with the bank; police reference given." });
  assert.equal(x.status, 200, x.text);
  assert.equal(x.json.managerTold.name, "Sam Patel");
  const mine = (await alex()).notes.find((n) => n.id === x.json.noteId);
  assert.equal(mine.managerTold.name, "Sam Patel");
  const r = await alex("sam.patel"), urgent = itemsFor(r, today).find((i) => i.kind === "Safeguarding flag" && i.href.endsWith(x.json.noteId));
  assert.equal(urgent?.level, 0, "Urgent on the manager's oversight list");
  const inc = await entry({ type: "Incident", text: "Fire alarm set off by cooking.", toldWho: "Sam Patel", toldWhen: today, reference: "FIRE-22" });
  assert.equal(itemsFor(await alex("sam.patel"), today).find((i) => i.href.endsWith(inc.json.noteId))?.kind, "Incident flag");
  // Copy for RMS: RMS's own words, whole minutes, UK dates.
  assert.deepEqual({ ...mine.rms, createdOn: undefined, details: undefined }, { supportDate: uk, supportType: "Safeguarding", mode: "In Person", duration: "30", followUp: uk, attachments: "None", assignTo: "Jo Bloggs", createdBy: "Jo Bloggs", createdOn: undefined, details: undefined });
  assert.equal(classify(mine).kind, "support");
});

test("server: welfare check needs how they presented and the safeguarding check; missed visits use No Access or Absent", async () => {
  const w = { id: "alex", how: "OK", next: today, mode: "By Phone", mins: 10, line: "Said the new bus pass has arrived and works.", signedBy: "Jo Bloggs" };
  assert.match((await call("jo.bloggs", "/api/welfare", { ...w })).json.error, /safeguarding check/);
  assert.match((await call("jo.bloggs", "/api/welfare", { ...w, safeguarding: "concern" })).json.error, /what the safeguarding concern is/);
  const ok = await call("jo.bloggs", "/api/welfare", { ...w, safeguarding: "none" });
  assert.equal(ok.status, 200, ok.text);
  assert.equal(ok.json.managerTold, null);
  const m = await call("jo.bloggs", "/api/missed", { id: "alex", date: today, reason: "Not in; card left.", mode: "Absent" });
  assert.equal(m.status, 200, m.text);
  const notes = (await alex()).notes, wel = notes.findLast((n) => n.supportType === "Welfare Check"), miss = notes.findLast((n) => n.title === "Missed visit");
  assert.deepEqual([wel.rms.supportType, wel.rms.mode, wel.rms.duration], ["Welfare Check", "By Phone", "10"]);
  assert.deepEqual([miss.rms.supportType, miss.rms.mode, classify(miss).kind], ["Support", "Absent", "missed"]);
});
