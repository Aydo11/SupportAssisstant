// Session drafts (public/drafts.js and POST /api/typing): typed answers are never lost, and a draft is never a note.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pickDraft, ago, lateText, hasTyping } from "./public/drafts.js";

test("the copy typed last wins, this device's or the server's", () => {
  const t = Date.parse("2026-12-10T10:00:00Z");
  assert.deepEqual(pickDraft({ q0: "old", _at: t }, { at: "2026-12-10T10:05:00.000Z", data: { q0: "new" } }), { use: "server", data: { q0: "new", _at: t + 3e5 } });
  assert.deepEqual(pickDraft({ q0: "typed offline", _at: t + 6e5 }, { at: "2026-12-10T10:05:00.000Z", data: { q0: "x" } }), { use: "local", data: { q0: "typed offline", _at: t + 6e5 }, push: true });
  assert.equal(pickDraft({}, null).push, false); // nothing either side: nothing to send
  assert.equal(pickDraft({ q0: "a", _at: t }, null).push, true); // the server has none yet
});
test("draft helpers: time ago, the LATE ENTRY text, anything typed", () => {
  const now = Date.parse("2026-12-10T10:00:00Z");
  assert.equal(ago(now - 20e3, now), "just now");
  assert.equal(ago("2026-12-10T09:58:00Z", now), "2 min ago");
  assert.equal(ago(now - 3 * 36e5, now), "3 hours ago");
  assert.equal(ago(now - 50 * 36e5, now), "2 days ago");
  assert.equal(lateText({ q0: "Rang the council", q1: "", sum: "Read the letter", words: "I feel better" }, [{ text: "How did the call go?" }, { text: "Unused" }]),
    'How did the call go?: Rang the council\nWhat we did: Read the letter\nIn their words: "I feel better"');
  assert.equal(hasTyping({ _at: 1, _where: "#/x", how: "" }), false);
  assert.equal(hasTyping({ _at: 1, risk: ["Money"] }), true);
});

// ---- The real server, with demo sign-ins, on its own data folder (as access.test.js).
const PORT = 33000 + Math.floor(Math.random() * 2000), dir = mkdtempSync(join(tmpdir(), "drafts-")), base = `http://localhost:${PORT}`;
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
const typing = (who, id, data, at = Date.now()) => call(who, "/api/typing", { id, at, where: `#/session/${id}/write`, data });
const loadDraft = async (who, id) => (await call(who, "/api/typing/load", { id })).json?.draft;
const SECRET = "Zebracorn budget letter";

test("server: no draft before the session starts; then saved, loaded back, newest wins, last 5 versions kept", async () => {
  assert.equal((await typing("jo.bloggs", "alex", { q0: "x" })).status, 409); // Get ready, before the session starts: kept on the device only
  assert.equal((await call("jo.bloggs", "/api/start", { id: "alex" })).status, 200);
  const t = Date.now() - 60e3;
  assert.equal((await typing("jo.bloggs", "alex", { q0: SECRET, risk: ["Money"] }, t)).status, 200);
  const d = await loadDraft("jo.bloggs", "alex");
  assert.deepEqual(d.data, { q0: SECRET, risk: ["Money"] });
  assert.equal(d.by, "Jo Bloggs");
  assert.equal(d.where, "#/session/alex/write");
  await typing("jo.bloggs", "alex", { q0: "older, sent late from another tab" }, t - 30e3);
  assert.equal((await loadDraft("jo.bloggs", "alex")).data.q0, SECRET);
  for (let i = 1; i <= 6; i++) await typing("jo.bloggs", "alex", { q0: `${SECRET} ${i}` }, t + i * 1e3);
  assert.equal((await loadDraft("jo.bloggs", "alex")).data.q0, `${SECRET} 6`);
  assert.equal((await call("jo.bloggs", "/api/typing", { id: "alex", at: "soon", data: "x" })).status, 400);
});

test("server: the draft is only for those who may write the tenant's note; others see neither it nor that it exists", async () => {
  const mine = (await call("jo.bloggs", "/api/residents")).json.find((r) => r.id === "alex");
  assert.equal(mine.typing, undefined); // the list carries when and who, never what was typed
  assert.equal(mine.typingSaved.by, "Jo Bloggs");
  assert.ok(!(await call("jo.bloggs", "/api/residents")).text.includes(SECRET));
  assert.equal((await loadDraft("sam.patel", "alex")).data.q0, `${SECRET} 6`); // Jo's manager
  assert.equal((await loadDraft("priya.shah", "alex")).data.q0, `${SECRET} 6`); // the auditor has a manager's rights
  for (const who of ["lee.turner", "rhona.price"]) {
    assert.equal((await call(who, "/api/typing/load", { id: "alex" })).status, 403, who);
    assert.equal((await typing(who, "alex", { q0: "x" })).status, 403, who);
    const list = await call(who, "/api/residents");
    assert.ok(!list.text.includes(SECRET) && !list.text.includes("typingSaved\":{"), who);
  }
  assert.equal((await call("jo.bloggs", "/api/typing/load", { id: "sam" })).status, 403); // another team's tenant
});

test("server: a draft never counts as a note anywhere", async () => {
  const notes = (await call("sam.patel", "/api/residents")).json.find((r) => r.id === "alex").notes.length;
  const dash = (await call("sam.patel", "/api/dashboard")).json;
  assert.equal(dash.people.find((p) => p.id === "alex").notes, notes);
  for (const [who, path, body] of [["sam.patel", "/api/dashboard"], ["sam.patel", "/api/search", { q: "Zebracorn" }], ["priya.shah", "/api/day"], ["priya.shah", "/api/workers"], ["sam.patel", "/api/digest", {}], ["alex.reid", "/api/residents"]])
    assert.ok(!(await call(who, path, body)).text.includes(SECRET), path);
});

test("server: cancelling the session clears the draft, and it cannot be saved again", async () => {
  assert.equal((await call("jo.bloggs", "/api/cancel-session", { id: "alex", by: "x", reason: "Started by mistake" })).status, 200);
  assert.equal(await loadDraft("jo.bloggs", "alex"), null);
  assert.equal((await typing("jo.bloggs", "alex", { q0: SECRET })).status, 409);
  assert.equal((await call("jo.bloggs", "/api/residents")).json.find((r) => r.id === "alex").typingSaved, null);
});

test("server: signing the note clears the draft", async () => {
  await call("jo.bloggs", "/api/start", { id: "robin" });
  await typing("jo.bloggs", "robin", { q0: SECRET });
  const ideas = await call("jo.bloggs", "/api/suggest-steps", { id: "robin", summary: "Read the council letter together. Rang the council.", outcome: "Payment plan agreed", words: "I sorted the letter", answers: [] });
  assert.equal(ideas.json.steps.length, 3, ideas.text); // the session's next-step chips: each with what, who and a date
  assert.ok(ideas.json.steps.every((x) => x.text && x.who && /^\d{4}-\d{2}-\d{2}$/.test(x.due)));
  const sparse = { id: "robin", words: "I sorted the letter", summary: "Rang the council about the letter.", outcome: "Plan agreed", answers: [], nextSteps: [{ text: "Ring the council back", due: new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10), who: "Jo Bloggs" }] };
  const short = await call("jo.bloggs", "/api/write", sparse);
  assert.equal(short.status, 200, short.text); // too few facts for 200 words: a short true note and questions, never padding
  assert.ok(short.json.gaps.length >= 1 && short.json.gaps.length <= 3, short.text);
  assert.ok(short.json.note.rmsDetails.split(/\s+/).length < 200);
  const visit = { safeguarding: "none", presented: ["Calm"], home: "Clean and tidy", residentDid: "Read the letter out and found the reference number", barriers: "The council line was busy at first",
    start: "10:00", duration: "45 minutes", how: "In Person", location: "Resident's room", present: "Robin and Jo Bloggs", risks: ["Money and rent"], timeOn: [{ what: "Money and rent", mins: 45 }],
    gapAnswers: [{ q: "What did Robin do themselves?", a: "Robin read the letter out and found the reference number" }] };
  const w = await call("jo.bloggs", "/api/write", { ...visit, id: "robin", words: "I sorted the letter", summary: "Read the council letter about the rent arrears together, line by line, so Robin knew what it was asking for. Rang the council housing team on speaker, gave the reference number and asked for a payment plan. They agreed four pounds a week from next Monday and will post a letter to confirm it. Wrote the amounts in the budget sheet together.", outcome: "Payment plan agreed, letter in Proofs", answers: [],
    nextSteps: [{ text: "Ring the council back", due: new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10), who: "Jo Bloggs" }] });
  assert.equal(w.status, 200, w.text);
  const n = w.json.note.rmsDetails.split(/\s+/).filter(Boolean).length;
  assert.ok(n >= 200 && n <= 350, `${n} words`); // the demo full note from a whole session
  assert.deepEqual(w.json.gaps, []); // Fact checks (the default): a note with its facts is not asked for more just to make it longer
  assert.ok(w.json.gaps.length <= 3);
  assert.deepEqual(w.json.suggested, []); // the worker picked a next step, so no extra AI ones wait to be accepted before signing
  // A detail added from the fix list joins what they did, and the note is written again from everything.
  const x = await call("jo.bloggs", "/api/draft/extra", { id: "robin", text: "Reference number 4471 given by the council" });
  assert.equal(x.status, 200, x.text);
  assert.match(x.json.input.summary, /Reference number 4471 given by the council$/);
  assert.ok(x.json.note && x.json.audit);
  // A run of fixes saves each Accept without the slow full re-check; the note can't be signed until it is checked once.
  const sec = x.json.note.sections.find((y) => / /.test(y.text)), word = sec.text.split(" ")[0];
  // A next step is agreed with the resident: an AI rewording is refused, never accepted and then missing from the signed note.
  const step = await call("jo.bloggs", "/api/edit/apply", { id: "robin", instruction: "test", accepted: [{ section: "Next step", before: "", after: "Jo to ring." }], rejected: 0, recheck: false });
  assert.equal(step.status, 400); assert.match(step.text, /agreed with the resident/);
  const fix = await call("jo.bloggs", "/api/edit/apply", { id: "robin", instruction: "test", accepted: [{ section: sec.heading, before: word, after: word }], rejected: 0, recheck: false });
  assert.equal(fix.status, 200, fix.text);
  assert.equal(fix.json.auditStale, true);
  assert.equal((await call("jo.bloggs", "/api/approve", { id: "robin", signedBy: "x" })).status, 400); // not checked again yet
  const rc = await call("jo.bloggs", "/api/edit/recheck", { id: "robin" });
  assert.equal(rc.status, 200, rc.text);
  assert.equal(rc.json.auditStale, false);
  assert.ok(rc.json.audit);
  // Two changes, the second refused: the first is in the note, so the old score can't be used to sign it.
  const long = rc.json.note.sections.find((y) => y.text.split(" ").length > 6).text.split(" ").slice(0, 5).join(" "), at = rc.json.note.sections.find((y) => y.text.startsWith(long)).heading;
  const twice = await call("jo.bloggs", "/api/edit/apply", { id: "robin", instruction: "test", accepted: [{ section: at, before: long, after: long }, { section: at, before: "words that are not there", after: "x" }], rejected: 0 });
  assert.equal(twice.status, 400, twice.text);
  assert.match((await call("jo.bloggs", "/api/approve", { id: "robin", signedBy: "x" })).json.error, /not been checked again/);
  // The page signs the note it is showing. Changed on another screen since: read it again first.
  const now = (await call("jo.bloggs", "/api/edit/recheck", { id: "robin" })).json, seen = JSON.stringify([now.note, now.suggested]);
  const old = await call("jo.bloggs", "/api/approve", { id: "robin", signedBy: "x", seen: seen.replace(long, "Something else"), tenantSig: { reason: "Did not want to sign today" } });
  assert.equal(old.status, 409, old.text); assert.match(old.json.error, /changed after you opened it/);
  const a = await call("jo.bloggs", "/api/approve", { id: "robin", signedBy: "x", seen, tenantSig: { reason: "Did not want to sign today" } });
  assert.equal(a.status, 200, a.text);
  assert.equal(await loadDraft("jo.bloggs", "robin"), null);
  assert.ok(!(await call("jo.bloggs", "/api/residents")).text.includes(SECRET)); // the signed note is what they wrote up, not the draft
});

test("server: a concern sent in the app is in the note as recorded, and a safeguarding must-fix is cleared by the worker's answer", async () => {
  await call("jo.bloggs", "/api/start", { id: "robin" });
  assert.equal((await call("jo.bloggs", "/api/concern", { id: "robin", text: "Bruise on his arm, seemed scared of his mate" })).status, 200);
  const w = await call("jo.bloggs", "/api/write", { id: "robin", safeguarding: "concern", safeguardingNote: "Bruise on his arm, seemed scared of his mate", presented: ["Anxious"], home: "Clean and tidy", residentDid: "Showed me the letter", barriers: "None",
    start: "10:00", duration: "45 minutes", how: "In Person", location: "Resident's room", present: "Robin and Jo Bloggs", risks: ["Money and rent"], words: "I'm ok", summary: "Read the council letter together and rang the council about the arrears.", outcome: "Payment plan agreed", answers: [],
    nextSteps: [{ text: "Ring the council back", due: new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10), who: "Jo Bloggs" }] });
  assert.equal(w.status, 200, w.text);
  const all = JSON.stringify(w.json.note);
  assert.match(all, /Bruise on his arm, seemed scared of his mate/);
  assert.match(all, /Sent to the manager in the app by Jo Bloggs/);
  assert.doesNotMatch(all, /followed the safeguarding procedure|No safeguarding concerns/);
  const r = (await call("jo.bloggs", "/api/residents")).json.find((x) => x.id === "robin");
  const { gatherProblems } = await import("./public/fixlist.js");
  const item = gatherProblems({ input: { date: new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" }) }, note: {}, suggested: [] }, r.flags, "Robin").find((x) => x.answer === "safeguarding");
  assert.ok(item?.sent, "the concern sent in the app is offered as the answer");
  assert.ok((item.members ?? [item]).length >= 1);
  for (const m of item.members ?? [item]) assert.equal((await call("jo.bloggs", "/api/flags/resolve", { id: "robin", flagId: m.flagId, note: "Told Sam Patel at 15:10" })).status, 200);
  const ans = await call("jo.bloggs", "/api/draft/answer", { id: "robin", key: "safeguarding", text: "Told Sam Patel at 15:10. Robin is at his sister's tonight." });
  assert.equal(ans.status, 200, ans.text);
  assert.equal(ans.json.input.safeguarding, "concern"); // the check result is never overwritten by the answer
  assert.match(ans.json.input.safeguardingNote, /seemed scared of his mate Told Sam Patel at 15:10/);
  const after = (await call("jo.bloggs", "/api/residents")).json.find((x) => x.id === "robin").flags;
  assert.ok(!after.some((f) => f.noteId === "draft" && f.type === "safeguarding" && f.status === "open"), "answered: no safeguarding must-fix comes back");
  // Written again from the page, which does not hold that answer: it stays in the note and on the record.
  const again = await call("jo.bloggs", "/api/write", { id: "robin", safeguarding: "concern", safeguardingNote: "Bruise on his arm, seemed scared of his mate", presented: ["Anxious"], home: "Clean and tidy", residentDid: "Showed me the letter", barriers: "None",
    start: "10:00", duration: "45 minutes", how: "In Person", location: "Resident's room", present: "Robin and Jo Bloggs", risks: ["Money and rent"], words: "I'm ok", summary: "Read the council letter together and rang the council about the arrears.", outcome: "Payment plan agreed", answers: [],
    nextSteps: [{ text: "Ring the council back", due: new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10), who: "Jo Bloggs" }] });
  assert.equal(again.status, 200, again.text);
  assert.match(JSON.stringify(again.json.note), /Told Sam Patel at 15:10/);
  assert.match(again.json.input.safeguardingNote, /scared of his mate Told Sam Patel at 15:10/);
});

test("server: No worries tapped over danger words: the note is held, and once answered it no longer says there was none", async () => {
  await call("jo.bloggs", "/api/start", { id: "robin" });
  const w = await call("jo.bloggs", "/api/write", { id: "robin", safeguarding: "none", presented: ["Anxious"], home: "Clean and tidy", residentDid: "Showed me the letter", barriers: "None",
    start: "10:00", duration: "45 minutes", how: "In Person", location: "Office", present: "Robin and Jo Bloggs", risks: ["Money and rent"], words: "It was ok", summary: "Read the council letter together.", outcome: "Payment plan agreed", answers: [{ q: "How are things?", a: "Someone is taking my money" }],
    nextSteps: [{ text: "Ring the council back", due: new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10), who: "Jo Bloggs" }] });
  assert.equal(w.status, 200, w.text);
  const held = await call("jo.bloggs", "/api/approve", { id: "robin", signedBy: "Jo Bloggs" });
  assert.equal(held.status, 400, held.text);
  const flags = (await call("jo.bloggs", "/api/residents")).json.find((x) => x.id === "robin").flags.filter((f) => f.noteId === "draft" && f.type === "safeguarding" && f.status === "open");
  assert.ok(flags.some((f) => /taking my money/i.test(f.text)));
  for (const f of flags) await call("jo.bloggs", "/api/flags/resolve", { id: "robin", flagId: f.id, note: "Told Sam Patel" });
  const ans = (await call("jo.bloggs", "/api/draft/answer", { id: "robin", key: "safeguarding", text: "Told Sam Patel by phone at 11:05. Robin is safe at home." })).json;
  assert.equal(ans.input.safeguarding, "concern");
  assert.doesNotMatch(JSON.stringify(ans.note), /no (safeguarding )?concerns/i);
});

test("server: answering a worry never changes the resident's words, and 'not a concern' is not saved as a concern", async () => {
  const body = { id: "robin", safeguarding: "none", presented: ["Anxious"], home: "Clean and tidy", residentDid: "Showed me the letter", barriers: "None", start: "10:00", duration: "45 minutes", how: "In Person", location: "Office", present: "Robin and Jo Bloggs", risks: ["Money and rent"],
    words: "No worries, I will sort it", summary: "Read the council letter together. There are no concerns about rent.", outcome: "Payment plan agreed", answers: [{ q: "How are things?", a: "I am scared of the dentist" }] };
  for (const [worry, sg] of [["none", "none"], ["concern", "concern"]]) {
    await call("jo.bloggs", "/api/write", body);
    const flags = (await call("jo.bloggs", "/api/residents")).json.find((x) => x.id === "robin").flags.filter((f) => f.noteId === "draft" && f.type === "safeguarding" && f.status === "open");
    assert.ok(flags.length);
    for (const f of flags) await call("jo.bloggs", "/api/flags/resolve", { id: "robin", flagId: f.id, note: "Looked at it" });
    const d = (await call("jo.bloggs", "/api/draft/answer", { id: "robin", key: "safeguarding", worry, text: "This was about the dentist. Nobody is hurting Robin." })).json, all = JSON.stringify(d.note);
    assert.equal(d.input.safeguarding, sg); assert.match(all, /No worries, I will sort it/); assert.match(all, /no concerns about rent/);
    assert.equal(/no safeguarding concerns/i.test(all), worry === "none", worry);
    // Writing the note again (a missing detail added) keeps the reason they gave.
    if (worry === "none") { const x = await call("jo.bloggs", "/api/draft/extra", { id: "robin", text: "We also read the rent letter." }); assert.equal(x.status, 200, x.text); assert.match(JSON.stringify(x.json.note.sections), /This was about the dentist/); assert.match(x.json.note.rmsDetails, /This was about the dentist/); }
  }
  const did = (await call("jo.bloggs", "/api/draft/answer", { id: "robin", key: "did", text: "We also filled in the housing payment form." })).json;
  for (const k of ["rmsDetails", "crmSummary"]) assert.match(did.note[k], /housing payment form/, k);
  // Written again from the page, which holds neither answer: both stay. A newer result typed on the page wins.
  await call("jo.bloggs", "/api/draft/answer", { id: "robin", key: "outcome", text: "The council agreed four pounds a week." });
  const again = (await call("jo.bloggs", "/api/write", { ...body })).json;
  assert.match(again.input.summary, /housing payment form/); assert.equal(again.input.outcome, "The council agreed four pounds a week.");
  assert.equal((await call("jo.bloggs", "/api/write", { ...body, outcome: "Plan refused" })).json.input.outcome, "Plan refused");
});

test("server: \"Yes, I'm worried\" in the write-up tells the manager once, like the Worried? button", async () => {
  await call("jo.bloggs", "/api/start", { id: "dee" });
  const body = { id: "dee", safeguarding: "concern", safeguardingNote: "Said a visitor took their bank card", presented: ["Anxious"], home: "Clean and tidy", residentDid: "Rang the bank", barriers: "None",
    start: "10:00", duration: "45 minutes", how: "In Person", location: "Resident's room", present: "Dee and Jo Bloggs", risks: [], words: "I want my card back", summary: "Rang the bank together to stop the card.", outcome: "Card stopped", answers: [],
    nextSteps: [{ text: "Ring the bank back", due: new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10), who: "Jo Bloggs" }] };
  const concerns = async () => (await call("jo.bloggs", "/api/residents")).json.find((x) => x.id === "dee").flags.filter((f) => f.source === "concern" && f.status === "open");
  assert.equal((await call("jo.bloggs", "/api/write", body)).status, 200);
  const sent = await concerns();
  assert.equal(sent.length, 1);
  assert.match(sent[0].text, /visitor took their bank card/);
  assert.equal((await call("jo.bloggs", "/api/write", body)).status, 200); // written again: no second alert
  assert.equal((await concerns()).length, 1);
});
