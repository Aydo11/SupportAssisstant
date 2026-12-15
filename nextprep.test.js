// The next visit's Get ready, made after signing (public/nextprep.js, nextjob.js, server.js makeNext), and material
// made to fit the person from facts on their file only (public/personal.js). The AI is the demo mock throughout.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { prepSig, staleWhy, nextState, madeLine, afterLine } from "./public/nextprep.js";
import { runOnce, nextRunning } from "./nextjob.js";
import { sheetFacts, personalise } from "./public/personal.js";
import { template, checkMaterial, makeMaterial, sheetHtml, sheetBlocks } from "./public/material.js";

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
  assert.match(madeLine(made.auto), /^Made by itself on 10 Dec from the note of 10 Dec\.$/);
  assert.equal(madeLine({ ...made.auto, updatedSince: "2026-12-10T11:00:00Z", why: ["a welfare check"] }), "Updated since 10 Dec: a welfare check.");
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
after(() => { server?.kill(); rmSync(dir, { recursive: true, force: true }); });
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
let visit = 0;
const sign = async () => {
  const r = await robin(), pick = r.risks[visit % r.risks.length], [a1, a2, a3] = VISITS[visit++]; // a new risk each time: the same "We worked on" line twice is RED
  assert.equal((await call("/api/prepare", { id: "robin", worker: "Jo Bloggs", open: [], choice: { title: pick.name, risk: pick.name, why: "Highest risk", by: "resident" } })).status, 200);
  await call("/api/start", { id: "robin" });
  const w = await call("/api/write", { id: "robin", safeguarding: "none", presented: [["Calm"], ["Tired"], ["Cheerful"]][visit - 1], home: ["Tidy", "Washing drying on the radiator", "Kitchen clean and bins taken out"][visit - 1], residentDid: `${a1.split(" ").slice(0, 6).join(" ")} with me there`, barriers: ["None", "Robin was tired after a late night", "The phone line kept cutting out"][visit - 1], start: ["10:00", "11:00", "14:00"][visit - 1], duration: "45 minutes", how: ["In Person", "Video", "By Phone"][visit - 1], location: "Room", present: ["Robin and Jo Bloggs", "Robin, Jo Bloggs and a student social worker", "Robin, Jo Bloggs and Robin's brother"][visit - 1], gapAnswers: [{ q: "What did Robin do themselves?", a: `${a3} Robin did this part on their own (visit ${visit}).` }],
    risks: [pick.name], timeOn: [{ what: pick.name, mins: 45 }], words: `Visit ${visit}: I did that bit myself`, summary: `${a1} ${a2} ${a3} ${["We went through each line slowly so Robin could follow every part.", "Robin asked lots of questions and wrote the answers on a sticky note.", "Robin led most of it and only needed help with the password."][visit - 1]}`,
    outcome: `${a2.split(" ").slice(0, 8).join(" ")}`, proof: visit > 1 ? `Photo of the rent letter, visit ${visit}` : "", answers: [], nextSteps: [{ text: `Ring the office back about the plan (visit ${visit})`, due: later(3), who: "Robin" }] });
  assert.equal(w.status, 200, w.text);
  const a = await call("/api/approve", { id: "robin", signedBy: "Jo Bloggs", tenantSig: { reason: "Did not want to sign today" } });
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
  assert.match(madeLine(p.json.auto), /^Updated since \d+ \w+: a welfare check\.$/);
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
