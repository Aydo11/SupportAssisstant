import "./testclock.js"; // the demo data has fixed dates: start the clock on 10 Dec 2026
// The next visit's Get ready, made after signing (public/nextprep.js, nextjob.js, server.js makeNext), and material
// made to fit the person from facts on their file only (public/personal.js). The AI is the demo mock throughout.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { prepSig, staleWhy, nextState, madeLine, afterLine, carried, refusedTopics, nextOptions, checksFor } from "./public/nextprep.js";
import { focusOptions, forcedCheckIns, withPairs } from "./public/focus.js";
import { sameAsLast, sameLine, CALL_QUESTIONS } from "./public/welfare.js";
import { openItems, readyQuestions } from "./public/timeline.js";
import { runOnce, nextRunning } from "./nextjob.js";
import { sheetFacts, interpreterLine, personalise, pickActivity } from "./public/personal.js";
import { template, checkMaterial, makeMaterial, sheetHtml, sheetBlocks, kindsFor, KINDS } from "./public/material.js";

test("an interpreter on file is spotted however it was written", () => {
  for (const needs of ["First language Arabic. Wants an interpreter.", "Needs an interpreter: Arabic.", "Needs an interpreter (Arabic).", "Asked for an Arabic interpreter for calls."]) assert.equal(interpreterLine({ documents: { needs } }), "Arabic interpreter", needs);
  for (const needs of ["First language Arabic. Does not want an interpreter.", "Needs an interpreter: not decided.", "Good reader."]) assert.equal(interpreterLine({ documents: { needs } }), "", needs);
});

// ---- Out of date: each change on the list makes it so, and says why.
const base = { risks: [{ name: "Money and rent", score: 6 }], actionEvents: [], roadmap: { start: "2026-12-01", versions: [] }, notes: [{ createdAt: "2026-12-10T10:00:00Z", supportType: "Support" }] };
const made = { auto: { at: "2026-12-10T11:00:00Z", noteId: "x-a0", noteDate: "2026-12-10", sig: prepSig(base) } };
test("a made prep is out of date after each change, with the reason in plain words", () => {
  assert.deepEqual(staleWhy(made, base), []);
  assert.equal(nextState({ ...base, nextPrep: made }), "ready");
  const cases = [
    [{ notes: [...base.notes, { createdAt: "2026-12-11T09:00:00Z", supportType: "Support" }] }, "a new note"],
    [{ notes: [...base.notes, { createdAt: "2026-12-11T09:00:00Z", supportType: "Welfare Check" }] }, "a welfare check"],
    [{ risks: [{ name: "Money and rent", score: 7 }] }, "a risk score changed"],
    [{ actionEvents: [{ id: "a1", status: "done" }] }, "a next step was marked done"],
    [{ roadmap: { start: "2026-12-01", versions: [{ version: 1 }] } }, "the plan week was changed"],
  ];
  for (const [change, why] of cases) {
    const r = { ...base, ...change };
    assert.deepEqual(staleWhy(made, r), [why]);
    assert.equal(nextState({ ...r, nextPrep: made }), "stale");
  }
  assert.deepEqual(staleWhy(made, { ...base, actionEvents: [{ id: "a1", status: "dropped" }] }), []); // dropped is not done
  assert.equal(nextState({ ...base, nextBusy: true }), "busy");
  assert.equal(nextState(base), "");
  assert.match(madeLine(made.auto), /^Preparation draft, made by itself on 10 Dec from the note of 10 Dec\. Change anything before you use it\.$/);
  assert.equal(madeLine({ ...made.auto, updatedSince: "2026-12-10T11:00:00Z", why: ["a welfare check"] }), "Preparation draft, updated since 10 Dec: a welfare check. Change anything before you use it.");
});

test("what happened is copied from the signed note for the next PREPARE", () => {
  const l = afterLine({ date: "2026-12-10", outcomeText: "Plan agreed", outcomeStatus: "In progress", residentDid: "Rang the office", nextSteps: [{ text: "Ring them back", who: "Robin", due: "2026-12-12" }] }, "Robin");
  assert.match(l, /What came out of it: Plan agreed \(in progress\)\. What Robin did themselves: Rang the office\. Agreed next steps: Ring them back, Robin, by 2026-12-12\./);
});

test("one job per resident: asking again while it runs gets the same one; a failure never reaches the caller", async () => {
  let n = 0, release;
  const job = () => new Promise((ok) => { n++; release = ok; });
  const a = runOnce("r1", job), b = runOnce("r1", job);
  assert.equal(a, b);
  assert.equal(nextRunning("r1"), a);
  await new Promise((ok) => setImmediate(ok));
  release();
  await a;
  assert.equal(n, 1);
  assert.equal(nextRunning("r1"), undefined);
  const err = console.error; console.error = () => {};
  try { await runOnce("r2", () => { throw new Error("AI down"); }); } finally { console.error = err; } // resolves: logged only
});

// ---- Material made to fit, from the file only.
const dee = { name: "Dee Sample", preferences: "Afternoons. Likes things written down. Phone often has no credit.",
  documents: { needs: "Dee, 34. Drinks more than they want to. First language Polish; reads English a little and wants an interpreter for appointments.", plan: "Support plan: 1) Register with a GP." } };
const alex = { name: "Alex Sample", preferences: "Prefers paper and face-to-face sessions.", documents: { needs: 'Goals in his words: "I just want my own place again, ring me on 07700 900123"; play football again.', plan: "" } };
test("the facts come from the file, each with where it came from", () => {
  const f = sheetFacts(dee, { text: "Ring the GP surgery", due: "2026-12-20", from: "2026-12-10" });
  assert.equal(f.language, "Polish");
  assert.equal(f.interpreter, true);
  assert.equal(f.easyRead, true);
  assert.equal(f.bigPrint, true);
  assert.deepEqual(f.step, { text: "Ring the GP surgery", due: "2026-12-20" });
  assert.match(f.used.join("; "), /first language Polish, wants an interpreter \(needs assessment\).*so short sentences.*"Likes things written down", so big print \(preferences\).*next step and date \(note of 10 December 2026\)/);
  const a = sheetFacts(alex);
  assert.equal(a.goal, "I just want my own place again, ring me on"); // their words, but no phone number that is not in the directory
  assert.deepEqual(a.interests, ["football"]);
  assert.equal(a.language, "");
  assert.equal(a.bigPrint, false); // "Prefers paper" is not "likes things written down"
  // Polish first language, no interpreter wanted: plain English only.
  assert.equal(sheetFacts({ documents: { needs: "First language Polish. Does not want an interpreter." } }).interpreter, false);
  assert.deepEqual(sheetFacts({ documents: {} }).used, []);
});

test("the sheet uses only file facts: one machine-translated line only if they want an interpreter, no made-up contacts", async () => {
  const svc = [{ id: "s1", name: "Aquarius", phone: "0121 414 0444", website: "aquarius.org.uk", refer: [] }];
  const ai = (lang) => async (kind, tpl) => ({ title: tpl.title, intro: "Call 0800 123 4567 or see www.fakehelp.co.uk today. It is a long sentence that goes on and on and on for far too many words to read.",
    blocks: tpl.blocks.map((b) => ({ ...b, cols: b.cols ?? [], text: b.text ? `${b.text} Ring 0121 414 0444.` : "" })),
    translation: { language: lang, title: "T", intro: "Kluczowa sprawa", blocks: tpl.blocks.map(() => ({})) } });
  const f = sheetFacts(dee, { text: "Ring the GP surgery", due: "2026-12-20", from: "2026-12-10" });
  const [m] = await makeMaterial({ area: "drugs", steps: ["a", "b", "c"].map((t) => ({ title: t })), services: svc, first: "Dee", file: "", language: "Polish", person: f }, ai("Polish"));
  const html = sheetHtml(m, { services: svc }), text = JSON.stringify(m);
  assert.doesNotMatch(text, /0800 123 4567|fakehelp/); // invented contacts are taken out
  assert.match(html, /0121 414 0444/); // the directory's stay
  assert.deepEqual(m.translation, { language: "Polish", title: "", intro: "Kluczowa sprawa", blocks: [], machine: true });
  assert.match(html, /The key point in Polish, machine-translated: check it with the interpreter\./);
  assert.ok(m.bigPrint && html.includes("mt-sheet mt-large"));
  assert.ok(m.intro.split(/(?<=[.!?])\s+/).every((s) => s.split(/\s+/).length <= 15), m.intro); // short sentences
  assert.deepEqual(m.blocks.at(-1), { type: "lines", heading: "My next step", items: ["What:", "By when:"], values: ["Ring the GP surgery", "20 December 2026"] });
  assert.match(m.about, /^About this sheet: made for this person from their file: first language Polish, wants an interpreter/);
  assert.ok(sheetBlocks(m).some((b) => b.p === m.about)); // in the PDF too
  // Alex: no interpreter wish on file, so no other language even if the AI sends one; their goal in their words; football.
  const fa = sheetFacts(alex);
  const [x] = await makeMaterial({ area: "isolation", steps: [{ title: "a" }], services: [], first: "Alex", file: "", language: "", person: fa }, ai("Polish"));
  assert.equal(x.translation, null);
  assert.ok(x.blocks.some((b) => b.heading === "My goal, in my words" && b.values[0] === '"I just want my own place again, ring me on"'));
  assert.ok(x.blocks.some((b) => b.heading === "Things I enjoy" && b.values[0] === "football"));
  assert.doesNotMatch(JSON.stringify(x), /07700|0800|fakehelp/);
  // Nothing on file: the standard sheet, and the About line says so.
  assert.match(personalise(template("general"), sheetFacts({})).about, /the standard sheet\. Nothing on their file changed it/);
  assert.equal(checkMaterial(null, template("general")).about, undefined); // checkMaterial alone adds nothing
});

// ---- Carried forward, refusals and another way: from a fictional file.
const note = (id, date, extra = {}) => ({ id, date, contact: "In Person", supportType: "Support", title: `Session ${date}`, text: "Support session.", followUps: [], actions: [], nextSteps: [], risks: [], ...extra });
const casey = (notes, more = {}) => ({ id: "casey", name: "Casey Test", moveIn: "2026-01-05", proofs: [], documents: { plan: "" }, reviews: [], notes,
  risks: [{ name: "Family and relationships", score: 6, plan: "2026-01-06" }, { name: "Money and rent", score: 4, plan: "2026-01-06" }], ...more });

test("refusal to revisit: a topic they said no to is not offered as a focus, until a later note works on it; a 5+ check-in still stays", () => {
  const today = "2026-12-15", r = casey([note("c-a0", "2026-12-08", { barriers: "Casey did not want to talk about family again (too upsetting)." })]);
  assert.ok(focusOptions(r, today).some((o) => /family/i.test(o.title)), "without the refusal it would be offered");
  assert.deepEqual(refusedTopics(r).map((t) => [t.text, t.date]), [["family", "2026-12-08"]]);
  assert.ok(!nextOptions(r, today).some((o) => /family/i.test(`${o.title} ${o.risk}`)));
  assert.ok(nextOptions(r, today).length >= 1, "something else is still offered");
  assert.deepEqual(forcedCheckIns(r, today, nextOptions(r, today)[0]), ["Family and relationships (6)"]); // safety: the quick check-in is never dropped
  const later = casey([...r.notes, note("c-a1", "2026-12-12", { risks: ["Family and relationships"], text: "Casey brought up family themselves." })]);
  assert.deepEqual(refusedTopics(later), []);
  // Declining a wellbeing rating is not refusing a topic.
  assert.deepEqual(refusedTopics(casey([note("c-a0", "2026-12-08", { barriers: "Casey did not want to give a wellbeing rating today." })])), []);
});

test("a step that did not work comes back as another way, with who, when, what got in the way and whose idea it was", () => {
  const r = casey([
    note("c-a0", "2026-12-01", { barriers: "Phone had no credit", nextSteps: [{ text: "Ring the GP", who: "Casey", due: "2026-12-05", idea: "theirs" }] }),
    note("c-a1", "2026-12-08", { followUps: [{ text: "Ring the GP", from: "2026-12-01", status: "no", cameOf: "no credit again" }], nextSteps: [{ text: "Ask again about: the money diary", who: "Casey and Jo", due: "" }] }),
  ]);
  const [gp, diary] = carried(r);
  assert.deepEqual(gp, { text: "Ring the GP", step: "Ring the GP", who: "Casey", due: "2026-12-05", from: "2026-12-01", noteId: "c-a0", blockers: "Phone had no credit", preference: "Casey's own idea",
    didnt: "not done: no credit again", instead: 'Try a smaller way: do the first part of "Ring the GP" together in the visit, with Casey leading.' });
  assert.equal(diary.step, "the money diary");
  assert.match(diary.instead, /^Don't ask the same way again\. Ask Casey what would make "the money diary" easier/);
  const opts = nextOptions(r, "2026-12-15");
  assert.ok(opts.some((o) => o.title === "Another way: Ring the GP" && /not done: no credit again/.test(o.why)));
  assert.ok(!opts.some((o) => o.title === "Ring the GP"), "never the same step again");
  // What to check on opening Get ready, each with its dated source.
  const c = checksFor({ ...r, risks: [...r.risks, { name: "Mental health", score: 7, plan: null }] }, "2026-12-15");
  assert.ok(c.some((x) => /^Quarter \d review overdue$/.test(x.text) && x.date && x.href === "#/residents/casey/plan"));
  assert.ok(c.some((x) => /Risk assessment not updated for over 3 months/.test(x.text) && x.date === "2026-01-05"));
  assert.ok(c.some((x) => x.text === "No risk plan for Mental health (7/10)"));
  assert.ok(c.some((x) => x.text === "Overdue: Ring the GP" && x.date === "2026-12-01" && x.href === "#/visit/casey/c-a0"));
  assert.ok(c.some((x) => x.text === "No goals in their own words on file"));
});

test("every sheet has a worker script, something to try, an easier way and a sign it helped; only a saved copy counts as used", () => {
  for (const kind of Object.keys(KINDS)) {
    const m = template(kind, { first: "Casey" });
    assert.ok(m.howTo.say && m.howTo.try && m.howTo.easier && m.howTo.sign, kind);
    assert.match(sheetHtml(m), /For the worker.*Say:.*Try:.*If it's too much:.*It helped if:/s);
    assert.ok(sheetBlocks(m).some((b) => b.h2 === "For the worker"), kind); // printable (PDF) too
  }
  assert.deepEqual(kindsFor("Try sorting one letter on my own"), ["oneLetter", "letterMeans"]);
  const mats = ["oneLetter", "letterMeans"].map((k, i) => ({ ...template(k), id: `${k}-${i}` }));
  const a = pickActivity(mats, []);
  assert.deepEqual(a, { id: "oneLetter-0", name: "One-letter practice sheet", fresh: true, easier: "You open it and read the first line out; they say which pile it goes in" });
  // Opened, shown or printed: nothing is saved, so it is still new. Only a filled-in copy in Proofs counts as used.
  const used = pickActivity(mats, [{ name: "Casey - One-letter practice sheet filled in - 2026-12-08.pdf" }]);
  assert.equal(used.name, "What this letter means");
  assert.equal(used.fresh, true);
});

// ---- The real server in demo mode: sign a note, and the next visit is ready.
const PORT = 39000 + Math.floor(Math.random() * 500), dir = mkdtempSync(join(tmpdir(), "nextprep-")), url = `http://localhost:${PORT}`;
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
const robin = async () => (await call("/api/residents")).json.find((r) => r.id === "robin");
const later = (d) => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);
// Each note in its own words: a sentence already in an earlier note makes the draft RED.
const VISITS = [
  ["Read the letter together line by line and rang the office to ask for a plan.", "They agreed a small weekly amount and will post a letter to confirm it.", "Wrote the amounts in the budget sheet together, then Robin read the plan back in their own words and put the letter in the folder by the door."],
  ["Opened the new letter from the office together at the kitchen table.", "The weekly amount was confirmed in writing and Robin ticked it off on the sheet.", "Robin set a phone reminder for each Friday payment and showed me it working before I left the flat."],
  ["Walked to the library and used a computer there to look at the rent account online.", "The first two payments showed on the account and the balance had gone down.", "Robin wrote the new balance on the budget sheet in pen and said they would check it again next month."],
];
const count = {};
const sign = async (id = "robin") => {
  const r = (await call("/api/residents")).json.find((x) => x.id === id), n = (count[id] = (count[id] ?? 0) + 1), i = n - 1, first = r.name.split(" ")[0];
  const pick = r.risks[n % r.risks.length], [a1, a2, a3] = VISITS[i].map((t) => t.replaceAll("Robin", first)); // a new risk each time: the same "We worked on" line twice is RED
  assert.equal((await call("/api/prepare", { id, worker: "Jo Bloggs", open: [], choice: { title: pick.name, risk: pick.name, why: "Highest risk", by: "resident" } })).status, 200);
  await call("/api/start", { id });
  const w = await call("/api/write", { id, safeguarding: "none", presented: [["Calm"], ["Tired"], ["Cheerful"]][i], home: ["Tidy", "Washing drying on the radiator", "Kitchen clean and bins taken out"][i], residentDid: `${a1.split(" ").slice(0, 6).join(" ")} with me there`, barriers: ["None", `${first} was tired after a late night`, "The phone line kept cutting out"][i], start: ["10:00", "11:00", "14:00"][i], duration: "45 minutes", how: ["In Person", "Video", "By Phone"][i], location: "Room", present: [`${first} and Jo Bloggs`, `${first}, Jo Bloggs and a student social worker`, `${first}, Jo Bloggs and ${first}'s brother`][i], gapAnswers: [{ q: `What did ${first} do themselves?`, a: `${a3} ${first} did this part on their own (visit ${n}).` }],
    risks: [pick.name], timeOn: [{ what: pick.name, mins: 45 }], words: `Visit ${n}: I did that bit myself`, summary: `${a1} ${a2} ${a3} ${[`We went through each line slowly so ${first} could follow every part.`, `${first} asked lots of questions and wrote the answers on a sticky note.`, `${first} led most of it and only needed help with the password.`][i]}`,
    outcome: `${a2.split(" ").slice(0, 8).join(" ")}`, proof: n > 1 ? `Photo of the rent letter, visit ${n}` : "", answers: [], nextSteps: [{ text: `Ring the office back about the plan (visit ${n})`, due: later(3), who: first }] });
  assert.equal(w.status, 200, w.text);
  const a = await call("/api/approve", { id, signedBy: "Jo Bloggs", tenantSig: { reason: "Did not want to sign today" } });
  assert.equal(a.status, 200, `${a.text} ${JSON.stringify([w.json.audit, w.json.rmsProblems])}`);
  return a.json;
};

test("server: signing makes the next visit's Get ready in the background; opening Get ready uses it, never a second one", async () => {
  const a = await sign();
  // Get ready opened straight away (as the page does: no prep yet, so it asks with the picked focus). It waits for the one being made.
  const p = await call("/api/prepare", { id: "robin", worker: "Jo Bloggs", open: [], choice: { title: "Something else the page picked", by: "picked" } });
  assert.equal(p.status, 200, p.text);
  assert.equal(p.json.auto.noteId, a.noteId); // the one made after signing, from that note
  assert.ok(!p.json.auto.updatedSince);
  assert.equal(p.json.choice.by, "picked");
  assert.ok(p.json.guide?.steps?.length >= 3, "the steps are ready");
  assert.ok(p.json.guide.material.length >= 1 && p.json.guide.material.every((m) => /^About this sheet:/.test(m.about)), "the material is ready, each with its About line");
  assert.ok(p.json.questions.length >= 1);
  const r = await robin();
  assert.equal(r.nextPrep, null); // moved into Get ready
  assert.equal(r.prep.auto.at, p.json.auto.at);
  assert.equal((await call("/api/guide", { id: "robin" })).json.at, p.json.guide.at); // the guide is not made again either
});

test("server: a welfare check before the visit makes it out of date; Get ready makes it again, with Updated since", async () => {
  await sign();
  let r;
  for (let i = 0; i < 100 && !(r = await robin()).nextPrep; i++) await new Promise((ok) => setTimeout(ok, 50));
  assert.ok(r.nextPrep?.auto, "the next prep was made");
  assert.equal(r.nextBusy, false);
  assert.equal(nextState(r), "ready");
  const w = await call("/api/welfare", { id: "robin", how: "OK", safeguarding: "none", next: later(5), mode: "By Phone", line: "Robin said the week had been quiet and the letter had come.", signedBy: "Jo Bloggs" });
  assert.equal(w.status, 200, w.text);
  r = await robin();
  assert.deepEqual(staleWhy(r.nextPrep, r), ["a welfare check"]);
  assert.equal(nextState(r), "stale");
  const p = await call("/api/prepare", { id: "robin", worker: "Jo Bloggs", open: [], choice: { title: r.risks[0].name, risk: r.risks[0].name, by: "picked" } });
  assert.equal(p.status, 200, p.text);
  assert.equal(p.json.auto.updatedSince, r.nextPrep.auto.at);
  assert.deepEqual(p.json.auto.why, ["a welfare check"]);
  assert.match(madeLine(p.json.auto), /^Preparation draft, updated since \d+ \w+: a welfare check\./);
  assert.equal((await robin()).nextPrep, null);
});

test("server: a focus chosen by hand always makes a new Get ready", async () => {
  await sign();
  const r = await robin(), k = r.risks.at(-1);
  const p = await call("/api/prepare", { id: "robin", worker: "Jo Bloggs", open: [], choice: { title: k.name, risk: k.name, by: "resident" } });
  assert.equal(p.status, 200, p.text);
  assert.equal(p.json.auto, undefined);
  assert.equal(p.json.choice.by, "resident");
  assert.equal((await robin()).nextPrep, null);
});

const residentOf = async (id) => (await call("/api/residents")).json.find((r) => r.id === id);
const madeFor = async (id) => { let r; for (let i = 0; i < 100 && ((r = await residentOf(id)).nextBusy || !r.nextPrep); i++) await new Promise((ok) => setTimeout(ok, 50)); return r; };

test("server: one draft per resident per planned week, never a session or a note; retries and a missed visit make no second one", async () => {
  const before = (await residentOf("kit")).notes.length;
  await sign("kit");
  const r1 = await madeFor("kit"), d1 = r1.nextPrep.auto;
  assert.equal(r1.notes.length, before + 1); // only the signed note: the draft is not a note
  assert.equal(r1.session, null);
  assert.equal(r1.draft, null);
  assert.equal(d1.draft, true);
  assert.match(d1.id, /^kit-\d{4}-\d{2}-\d{2}$/);
  // Approve sent again (a retry, or a sync after no signal): refused, and the draft is untouched.
  assert.equal((await call("/api/approve", { id: "kit", signedBy: "Jo Bloggs", tenantSig: { reason: "Did not want to sign today" } })).status, 400);
  assert.deepEqual((await residentOf("kit")).nextPrep.auto, d1);
  // A second note the same week: the same draft (same id, same created), made again from the new note.
  const a2 = await sign("kit");
  const r2 = await madeFor("kit");
  assert.equal(r2.nextPrep.auto.id, d1.id);
  assert.equal(r2.nextPrep.auto.created, d1.created);
  assert.equal(r2.nextPrep.auto.noteId, a2.noteId);
  // A missed visit follows the missed-contact route: no new draft, the existing one is marked to refresh.
  assert.equal((await call("/api/missed", { id: "kit", date: new Date().toISOString().slice(0, 10), reason: "No answer at the door" })).status, 200);
  const r3 = await residentOf("kit");
  assert.equal(r3.nextPrep.auto.id, d1.id);
  assert.deepEqual(staleWhy(r3.nextPrep, r3), ["a missed visit"]);
  const p = await call("/api/prepare", { id: "kit", worker: "Jo Bloggs", open: [], choice: { title: "x", by: "picked" } });
  assert.equal(p.json.auto.id, d1.id); // refreshed: the same draft
  assert.deepEqual(p.json.auto.why, ["a missed visit"]);
  // Get ready asked again (a retry): the same prep back, not a new one.
  const again = await call("/api/prepare", { id: "kit", worker: "Jo Bloggs", open: [], choice: { title: "x", by: "picked" } });
  assert.equal(again.json.auto.at, p.json.auto.at);
  assert.equal((await residentOf("kit")).nextPrep, null);
});

// The acceptance scenario, with a fictional resident (Alex in the demo).
test("scenario: letters without feeling overwhelmed; next week starts with the letter, offers a one-letter sheet, and still lets them pick", async () => {
  const today = new Date().toISOString().slice(0, 10), tue = new Date(Date.now() + (((2 - new Date().getUTCDay() + 7) % 7) || 7) * 864e5).toISOString().slice(0, 10);
  const alex = await residentOf("alex"), money = (alex.risks.find((k) => /money|financ|debt|rent|benefit/i.test(k.name)) ?? alex.risks[0]).name;
  assert.equal((await call("/api/prepare", { id: "alex", worker: "Jo Bloggs", open: [], choice: { other: "Opening letters without feeling overwhelmed", by: "resident" } })).status, 200);
  await call("/api/start", { id: "alex" });
  const w = await call("/api/write", { id: "alex", safeguarding: "none", presented: ["Calm"], home: "A pile of post on the table by the window", start: "10:30", duration: "45 minutes", how: "In Person", location: "Alex's room", present: "Alex and Jo Bloggs",
    residentDid: "Sorted 3 letters with one prompt and found one deadline alone", barriers: "Alex did not want to give a wellbeing rating today",
    followUps: openItems(alex).map((x) => ({ text: x.text, from: x.from, status: "done" })), // last week's steps, checked
    risks: [money], timeOn: [{ what: "Sorting letters with the sorting sheet", mins: 45 }], words: "I want to open them without it getting on top of me",
    summary: "Brought the letter sorting sheet we agreed last week. Alex sorted three letters into do now, do later and keep, with one prompt from me. Alex found the deadline on the council letter without help. We drafted a reply to the council together but did not send it yet because Alex wanted to read it again.",
    outcome: "Three letters sorted and one deadline found by Alex", proof: "Photo of the sorted letters", answers: [],
    actions: [{ text: "Send the reply to the council letter", status: "pending" }],
    nextSteps: [{ text: "Try sorting one letter on my own", due: tue, who: "Alex", idea: "theirs" }, { text: "Check the reply draft with Alex", due: tue, who: "Jo Bloggs", idea: "together" }] });
  assert.equal(w.status, 200, w.text);
  const a = await call("/api/approve", { id: "alex", signedBy: "Jo Bloggs", tenantSig: { reason: "Did not want to sign today" } });
  assert.equal(a.status, 200, `${a.text} ${JSON.stringify(w.json.audit?.fixBeforeApproval)}`);
  const r = await madeFor("alex"), n = r.nextPrep;
  assert.equal(n.auto.noteId, a.json.noteId);
  assert.equal(r.notes.length, alex.notes.length + 1); // a preparation draft, not a note
  // Starts by asking what happened with the letter.
  assert.match(readyQuestions(openItems(r), n.questions, 3, "Alex")[0].text, /letter/i);
  assert.equal(n.choice.title, "Try sorting one letter on my own");
  const c = carried(r).find((x) => x.step === "Try sorting one letter on my own");
  assert.deepEqual([c.who, c.due, c.preference], ["Alex", tue, "Alex's own idea"]);
  assert.ok(carried(r).some((x) => x.step === "Send the reply to the council letter"), "the reply drafted but not sent is carried forward");
  // Offers a one-letter practice sheet, as today's new activity with an easier way.
  const sheet = n.guide.material.find((m) => m.kind === "oneLetter");
  assert.ok(sheet, JSON.stringify(n.guide.material.map((m) => m.kind)));
  assert.ok(sheet.howTo.say && sheet.howTo.sign);
  assert.equal(sheet.blocks.find((b) => b.heading === "My next step")?.values[0], "Try sorting one letter on my own"); // their step, not the worker's
  assert.deepEqual([n.guide.activity.name, n.guide.activity.fresh], ["One-letter practice sheet", true]);
  assert.ok(n.guide.activity.easier);
  // Declining the wellbeing rating does not take a topic away, and they can still pick something else.
  assert.deepEqual(refusedTopics(r), []);
  assert.ok(nextOptions(r, today).length >= 2);
  const other = await call("/api/prepare", { id: "alex", worker: "Jo Bloggs", open: [], choice: { other: "Finding a cheap gym", by: "resident" } });
  assert.equal(other.status, 200, other.text);
  assert.equal(other.json.choice.title, "Finding a cheap gym");
  assert.equal((await residentOf("alex")).nextPrep, null);
});

// ---- Paired topics in the 3 focus choices, and the welfare call.
test("a focus card names a related topic only when the file supports it, never one they said no to, and never another card's topic", () => {
  const today = "2026-12-15", r = casey([note("c-p0", "2026-12-01", { text: "Talked about council tax letters." })], { risks: [{ name: "Mental health", score: 6, plan: "x" }, { name: "Money and rent", score: 5, plan: "x" }], documents: { plan: "", needs: "Misses their family. Used to go to the gym." } });
  const o = focusOptions(r, today);
  assert.ok(o.length <= 3);
  assert.equal(o.find((x) => x.risk === "Money and rent").also, "Bills and council tax"); // money + rent + bills: the last note names council tax
  assert.equal(o.find((x) => x.risk === "Mental health").also, "Family and relationships"); // mental health + family: the needs assessment names family
  // Nothing on file: no pair is made up.
  assert.equal(withPairs({ risks: [], notes: [] }, [{ title: "Mental health", risk: "" }])[0].also, undefined);
  // No repeats: a pair is never the main topic of another card.
  assert.deepEqual(withPairs(r, [{ title: "Mental health", risk: "" }, { title: "Family and relationships", risk: "" }]).map((x) => x.also), ["Community and hobbies", "Community and hobbies"]);
  // A related topic they said no to is dropped from the card; the card itself stays.
  const no = casey([note("c-p1", "2026-12-10", { barriers: "Casey did not want to talk about family (too upsetting)." })], { risks: [{ name: "Mental health", score: 6, plan: "x" }], documents: { plan: "", needs: "Misses their family." } });
  const card = nextOptions(no, today).find((x) => x.risk === "Mental health");
  assert.ok(card && !card.also);
});

test("welfare call: 3 short questions, and a gentle word when the answers are the same as the last checks", () => {
  const qs = CALL_QUESTIONS("Sam", "Fri 18 Dec");
  assert.equal(qs.length, 3);
  assert.match(qs[0], /own words/);
  assert.match(qs[2], /Fri 18 Dec/);
  const w = { how: "OK", mood: ["Calm"], look: "", home: "", eating: "", sleep: "", meds: "", today: ["Staying in"], words: "", worry: "", agreed: "", newsLine: "" };
  const log = (d, x = {}) => ({ id: d, date: d, createdAt: `${d}T10:00:00Z`, supportType: "Welfare Check", welfare: { ...w, ...x } });
  assert.equal(sameAsLast(w, []), 0);
  assert.equal(sameAsLast(w, [log("2026-12-10"), log("2026-12-12"), log("2026-12-14")]), 3);
  assert.equal(sameAsLast(w, [log("2026-12-10"), log("2026-12-12", { how: "Struggling" }), log("2026-12-14")]), 1);
  assert.equal(sameAsLast({ ...w, words: "Slept better" }, [log("2026-12-14")]), 0, "their own words make it different");
  assert.match(sameLine(2), /same as the last 2 welfare checks.*own words/);
  assert.equal(sameLine(0), "");
});
