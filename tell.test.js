// "Tell me about the visit" (fill the write-up from what the worker says), the kind-of-contact hint, and the warnings while writing.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { freeSteps, gapQuestions, readTell, checkTell, kindHint, tellBoxes, dueFrom, suggestionRows, recapChecks, proofMention, lowMood, moodLine, splitTime } from "./public/tell.js";
import { readyQuestions, rmsOnly } from "./public/timeline.js";
import { readFileSync } from "node:fs";
import { draftWarnings, patternFlags } from "./public/aicore.js";
import { liveSteps, liveRecap, writeUpFill } from "./public/live.js";

const SAID = `Met Alex in his room at 2pm for 45 minutes. We rang the council together about the rent letter. Alex filled in the form himself. The arrears plan was booked for £5 a week. He said "I feel calmer about money now". He seemed tired. No safeguarding worries. Next step: Alex to post the form by Friday.`;

test("Tell me fills the boxes from what was said and leaves the rest empty", () => {
  const x = checkTell(SAID, readTell(SAID, { first: "Alex", worker: "Jo Bloggs", today: "2026-12-14" }), { today: "2026-12-14" });
  assert.equal(x.contactKind, "session");
  assert.equal(x.mode, "In Person");
  assert.equal(x.where, "Resident's room");
  assert.equal(x.minutes, 45);
  assert.equal(x.start, "14:00");
  assert.match(x.did, /We rang the council together/);
  assert.equal(x.residentDid, "Alex filled in the form himself.");
  assert.match(x.outcome, /arrears plan was booked/);
  assert.deepEqual(x.presented, ["Tired"]);
  assert.equal(x.safeguarding, "none");
  assert.deepEqual(x.nextSteps, [{ text: "Alex to post the form by Friday.", who: "Alex", due: "2026-12-18" }]);
  // Unsaid: nothing filled in, so it stays in What's still needed.
  const thin = checkTell("We looked at the budget together.", readTell("We looked at the budget together.", { first: "Alex" }));
  assert.deepEqual([thin.where, thin.minutes, thin.start, thin.outcome, thin.residentDid, thin.safeguarding, thin.quotes, thin.nextSteps, thin.presented], ["", null, "", "", "", "", [], [], []]);
  const { box, picks } = tellBoxes(thin);
  assert.deepEqual(Object.keys(box), ["sum"]);
  assert.deepEqual(picks, {});
});

test("quotes are kept exactly; reworded quotes and invented numbers or names are dropped", () => {
  const x = checkTell(SAID, readTell(SAID, { first: "Alex", worker: "Jo Bloggs" }));
  assert.deepEqual(x.quotes, ["I feel calmer about money now"]);
  assert.equal(tellBoxes(x).box.words, "I feel calmer about money now");
  const ai = { contactKind: "session", mode: "In Person", where: "Brighton library", minutes: 60, start: "09:30", did: "We rang the council.", residentDid: "", outcome: "Rent paid £40.",
    quotes: ["I feel calm about money now", "I feel calmer about money now"], presented: ["Tired", "Grumpy"], safeguarding: "none", safeguardingNote: "",
    nextSteps: [{ text: "Alex to post the form", who: "Sam Fox", due: "2026-12-30" }] };
  const c = checkTell(SAID, ai, { today: "2026-12-14" });
  assert.deepEqual(c.quotes, ["I feel calmer about money now"]); // the reworded one is gone
  assert.equal(c.where, "Resident's room"); // the library was never said: the place said ("in his room") is used instead
  assert.equal(c.minutes, null);
  assert.equal(c.start, "");
  assert.equal(c.outcome, ""); // £40 was never said
  assert.deepEqual(c.presented, ["Tired"]);
  assert.deepEqual(c.nextSteps, [{ text: "Alex to post the form", who: "", due: "2026-12-18" }]); // Sam Fox and the 30th were made up; "by Friday" was said
  assert.equal(dueFrom("by Friday", "2026-12-14"), "2026-12-18");
});

test("the kind of contact: a welfare check, a phone call, a missed visit and no access are spotted; a session is not", () => {
  assert.equal(kindHint("Quick welfare check at the door. Alex said he was fine and had eaten."), "welfare");
  assert.equal(kindHint("Rang Alex about the letter, he said he would bring it in."), "phone");
  assert.equal(kindHint("Alex didn't turn up, I waited 20 minutes."), "missed");
  assert.equal(kindHint("Knocked twice, no answer. Left a card."), "noaccess");
  assert.equal(kindHint(SAID), "");
  assert.equal(readTell("Quick welfare check at the door, all fine.").contactKind, "welfare");
});

test("warnings while writing: each one fires", () => {
  const rules = (w) => w.map((f) => f.rule);
  assert.deepEqual(rules(draftWarnings({ outcome: "", steps: [] })), ["no-outcome", "no-next-step"]);
  assert.deepEqual(rules(draftWarnings({ outcome: "Booked", steps: [{ text: "Post the form", who: "Alex", due: "" }] })), ["next-step-gap"]);
  assert.match(draftWarnings({ outcome: "Booked", steps: [{ text: "Post it" }] })[0].reason, /no who does it and no by when/);
  assert.deepEqual(rules(draftWarnings({ texts: ["Alex rang [agency name]"], outcome: "x", steps: [{ text: "a", who: "b", due: "c" }] })), ["placeholder"]);
  const ctx = { today: "2026-12-14", hasProof: true, others: ["Sam Taylor"], staff: ["Jo Bloggs", "Sam Patel"] };
  assert.ok(patternFlags("He said he feels unsafe at night", ctx).some((f) => f.rule === "safeguarding-word"));
  assert.ok(patternFlags("We discussed his budget", ctx).some((f) => f.rule === "talk-only"));
  assert.ok(patternFlags("Sam Taylor was in the kitchen", ctx).some((f) => f.rule === "other-resident"));
  assert.ok(!patternFlags("Sam came with me", ctx).some((f) => f.rule === "other-resident")); // Sam Patel is staff
});

test("the session screen still records Done, Not today and They said no, and feeds the write-up (with Tell me kept)", () => {
  const steps = liveSteps({ guide: { steps: [{ title: "Ring the council" }, { title: "Fill in the form" }, { title: "Post it" }] } });
  const live = { out: { 0: { s: "done", at: "2026-12-14T10:05:00Z" }, 1: { s: "not", why: "No stamp" }, 2: { s: "no", why: "Wants to post it himself" } }, caps: [], tell: SAID };
  const fill = writeUpFill({}, { steps, live, first: "Alex", me: "Jo Bloggs", risk: "" });
  assert.ok(Object.keys(fill).length);
  assert.match(JSON.stringify(fill), /No stamp|Wants to post it himself/);
});

// ---- The Dee test (fictional): a recap that answers today's questions, says the place, the room and who does what by when.
const DEE = `Visited Dee in their room at 2pm, about an hour, with a phone interpreter (Polish) on speaker. The room was tidy but a few empty cans by the bin. Drink and drugs: we talked about the drug and alcohol service. Dee said "I am ready to talk to them now" and we did the self-referral online together. Benefits: Dee has no photo ID and no bank account so cannot finish the Universal Credit claim yet. Mental health: Dee said "some days I just stay in bed" but no thoughts of harming themselves. Next: I will chase the referral if no call by 23 Dec. Dee will get the birth certificate by Friday 18 Dec. I will book a visit to the bank with Dee next week.`;
const QS = ["Last time we agreed to look at the local drug and alcohol service together next week. How did that go?", "Quick check-in: how are things with benefits?", "Quick check-in: how are things with mental health?", "What is one small step on housing you could do this week?"];
const OPTS = { first: "Dee", worker: "Jo Bloggs", today: "2026-12-16", questions: QS, topics: ["Drugs and alcohol", "Benefits", "Mental health"] };

test("the same question about last time's step is asked once, and the carried step's version is kept", () => {
  const open = [{ text: "look at the local drug and alcohol service together next week", from: "2026-12-01" }];
  const prep = [{ text: "Last time you were going to look at the drink and drug service with me. Have you thought more about it?" }, { text: "How are things with benefits?" }];
  const asks = readyQuestions(open, prep, 3, "Dee").map((q) => q.text);
  assert.equal(asks.filter((t) => /drug/i.test(t)).length, 1);
  assert.doesNotMatch(asks.join(" "), /drink and drug service with me/); // the prepared repeat is dropped
  assert.ok(asks.includes("How are things with benefits?")); // a different question stays
});

test("dates are worked out from the session date: 23 Dec, Friday 18 Dec, next week; unsure stays empty", () => {
  assert.equal(dueFrom("I will chase the referral if no call by 23 Dec.", "2026-12-16"), "2026-12-23");
  assert.equal(dueFrom("Dee will get the birth certificate by Friday 18 Dec.", "2026-12-16"), "2026-12-18");
  assert.equal(dueFrom("I will book a visit to the bank with Dee next week.", "2026-12-16"), "2026-12-23");
  assert.equal(dueFrom("by 3 January", "2026-12-16"), "2027-01-03"); // the next one, not last January
  assert.equal(dueFrom("Saturday 18 Dec", "2026-12-16"), ""); // the 18th is a Friday: unsure, so the worker says
  assert.equal(dueFrom("31 Feb", "2026-12-16"), "");
  assert.equal(dueFrom("I will chase it", "2026-12-16"), "");
});

test("the Dee recap fills place, room, answers, who and when, and a time split, each to its own box", () => {
  const x = checkTell(DEE, readTell(DEE, OPTS), OPTS);
  const { box } = tellBoxes(x);
  assert.equal(box.loc, "Resident's room");
  assert.equal(box.home, "The room was tidy but a few empty cans by the bin.");
  assert.deepEqual([box.n0, box.w0, box.d0], ["I will chase the referral if no call by 23 Dec.", "Jo Bloggs", "2026-12-23"]);
  assert.deepEqual([box.w1, box.d1, box.w2, box.d2], ["Dee", "2026-12-18", "Jo Bloggs", "2026-12-23"]);
  assert.match(box.q0, /"I am ready to talk to them now"/); // their words, word for word
  assert.match(box.q2, /"some days I just stay in bed"/); // the mood quote goes with the mental health question
  assert.equal(box.q3, undefined); // not answered: stays empty
  assert.equal(x.safeguardingNote, ""); // and not under safeguarding
  assert.deepEqual([box.ta0, box.tm0, box.ta1, box.tm1, box.ta2, box.tm2], ["Drugs and alcohol", "40", "Benefits", "10", "Mental health", "10"]);
  const rows = suggestionRows(x, DEE).map((r) => r.key);
  for (const k of ["loc", "home", "q0", "q1", "q2", "ta0", "n0"]) assert.ok(rows.includes(k), k);
  assert.match(suggestionRows(x, DEE).find((r) => r.key === "len").text, /14:00 to 15:00/); // the end time, worked out
});

test("clock times give the start and length, 'in his room' says they met in person, and dates read as dates", () => {
  const T = "I saw Robin in his room from 10 to 11.05, just us. We checked the rent. Next, Robin will ring the bank by 23 Dec.", none = { quotes: [], presented: [], nextSteps: [], answers: [], timeOn: [], mode: "", minutes: 65, start: "10:00" };
  for (const ai of [none, { ...none, minutes: null, start: "" }, readTell(T, OPTS)]) { const x = checkTell(T, ai, OPTS); assert.deepEqual([x.start, x.minutes, x.mode], ["10:00", 65, "In Person"]); }
  const len = (t) => { const x = checkTell(t, { ...none, minutes: null, start: "" }, OPTS); return [x.start, x.minutes]; };
  assert.deepEqual(len("We met between 2 and 3.15pm."), ["14:00", 75]);
  assert.equal(readTell("We met for an hour and a half.", OPTS).minutes, 90);
  assert.deepEqual(len("I was there from 11:30 to 12:15."), ["11:30", 45]);
  for (const t of ["His mood went from 4 to 7 out of 10.", "We cut smoking from 10 to 5 a day.", "Rent went from £5 to £7.", "We talked about sleep."]) assert.deepEqual(len(t), ["", null], t);
  assert.equal(checkTell("Robin was in his room and I spoke to him on the phone.", { ...none, mode: "By Phone" }, OPTS).mode, "By Phone");
  assert.match(suggestionRows(checkTell(T, readTell(T, OPTS), OPTS), T).find((r) => r.key === "n0").text, /By: Wed 23 Dec 20\d\d/);
});

test("the real AI's reply is checked: made-up answers, reworded quotes, wrong dates and odd time splits are dropped", () => {
  const ai = { ...readTell(DEE, OPTS), where: "Dee's room", home: "Room was filthy",
    answers: [{ q: 0, text: 'Dee said "I am ready to talk now"' }, { q: 3, text: "Dee wants to move to a flat." }, { q: 9, text: "x" }],
    nextSteps: [{ text: "Chase the referral if no call by 23 Dec", who: "Jo Bloggs", due: "2026-12-30" }, { text: "Dee will get the birth certificate", who: "Dee", due: "2026-12-20" }],
    timeOn: [{ what: "Drugs and alcohol", mins: 50 }, { what: "Housing", mins: 10 }] };
  const c = checkTell(DEE, ai, OPTS);
  assert.equal(c.where, "Resident's room");
  assert.equal(c.home, "The room was tidy but a few empty cans by the bin."); // "filthy" was never said
  assert.deepEqual(c.answers, []); // a reworded quote, an answer not in the recap and a question that does not exist
  assert.deepEqual(c.nextSteps.map((s) => s.due), ["2026-12-23", "2026-12-18"]); // from the words, not the AI's dates
  assert.deepEqual(c.nextSteps.map((s) => s.who), ["Jo Bloggs", "Dee"]);
  assert.deepEqual(c.timeOn, []); // Housing is not a topic covered, so no split
  assert.deepEqual(splitTime(45, ["A", "B", "C"]), [{ what: "A", mins: 25 }, { what: "B", mins: 10 }, { what: "C", mins: 10 }]);
  assert.deepEqual(splitTime(60, ["A"]), []);
});

test("a real risk phrase still flags; low mood asks two questions and never replaces the safeguarding check", () => {
  assert.equal(readTell("We met in their room. Dee said they want to hurt herself.", { first: "Dee" }).safeguarding, "concern");
  assert.ok(patternFlags(`${DEE} Dee said they feel unsafe at night.`, { today: "2026-12-16" }).some((f) => f.rule === "safeguarding-word")); // the instant word check is unchanged
  assert.equal(checkTell(`${DEE} Dee said they feel unsafe at night.`, readTell(`${DEE} Dee said they feel unsafe at night.`, OPTS), OPTS).safeguarding, "concern");
  assert.ok(lowMood(DEE) && lowMood("feeling low this week") && lowMood("I can't be bothered") && !lowMood("We booked the bank."));
  assert.equal(moodLine({ asked: "yes", crisis: "no" }), "Asked about mood today: yes. Crisis numbers checked: no.");
});

test("the recap checklist ticks what is said and offers the rest; proof words show Add it now", () => {
  const c = Object.fromEntries(recapChecks(DEE).map((x) => [x.key, x.ok]));
  assert.deepEqual(c, { where: true, long: true, did: true, came: true, words: true, seemed: false, safe: true, next: true, proof: false });
  assert.ok(recapChecks("").every((x) => !x.ok && x.add));
  assert.equal(proofMention("I took a screenshot of the claim"), "screenshot");
  assert.equal(proofMention("We talked about the bank."), "");
});

test("the full note keeps the same facts as the main note: extra lines are shown to check", () => {
  const sections = [{ heading: "What we did", text: "We did the self-referral to the drug and alcohol service online together." }, { heading: "Safeguarding", text: "No concerns." }];
  const rms = "What we did together: We did the self-referral to the drug and alcohol service online together.\n\nSafeguarding: No concerns. No thoughts of harming themselves were reported by Dee today.\n\nWhat's going well: Dee named drinking less as what has gone well.";
  assert.deepEqual(rmsOnly(rms, sections), ["No thoughts of harming themselves were reported by Dee today.", "Dee named drinking less as what has gone well."]);
  assert.deepEqual(rmsOnly("What we did together: We did the self-referral to the drug and alcohol service online together.", sections), []);
});

test("Before you use the AI shows when the write-up opens, never in the middle of it", () => {
  const app = readFileSync("./public/app.js", "utf8");
  assert.match(app, /app\.dataset\.view = `session\/\$\{id\}`;\r?\n\s+aiIntroNow\(\);/);
  assert.match(readFileSync("./public/aiui.js", "utf8"), /export function aiIntroNow/);
});

// ---- The real server in demo mode.
const PORT = 39000 + Math.floor(Math.random() * 2000), dir = mkdtempSync(join(tmpdir(), "tell-")), url = `http://localhost:${PORT}`;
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
const call = async (path, body, who = "jo.bloggs") => {
  const res = await fetch(url + path, { method: "POST", headers: { cookie: jar[who] }, body: JSON.stringify(body) });
  return { status: res.status, json: await res.json().catch(() => null) };
};

test("server: POST /api/tell fills from the words in mock mode, keeps the quote exactly and saves nothing", async () => {
  const before = (await (await fetch(`${url}/api/residents`, { headers: { cookie: jar["jo.bloggs"] } })).json()).find((r) => r.id === "robin");
  const t = await call("/api/tell", { id: "robin", text: SAID.replaceAll("Alex", "Robin").replace(/\bhis\b/g, "their").replace("himself", "themselves") });
  assert.equal(t.status, 200);
  assert.deepEqual(t.json.quotes, ["I feel calmer about money now"]);
  assert.equal(t.json.residentDid, "Robin filled in the form themselves.");
  assert.equal(t.json.minutes, 45);
  const after = (await (await fetch(`${url}/api/residents`, { headers: { cookie: jar["jo.bloggs"] } })).json()).find((r) => r.id === "robin");
  assert.equal(after.notes.length, before.notes.length);
  assert.equal((await call("/api/tell", { id: "robin", text: "" })).status, 400);
});

test("No proof saved: the note says the screenshot is still to be saved, not saved", async () => {
  const { notSavedYet } = await import("./ai.js");
  assert.equal(notSavedYet("We got an email and saved a screenshot to proofs."), "We got an email and a screenshot is still to be saved to Proofs (not saved yet).");
  assert.equal(notSavedYet("A screenshot is saved to proofs."), "A screenshot is still to be saved to Proofs (not saved yet).");
  assert.match(notSavedYet("Registered (email screenshot saved to Proofs)."), /still to be saved to Proofs, not saved yet/);
  assert.equal(notSavedYet("Dee agreed to a screenshot being saved to proofs."), "Dee agreed to a screenshot being saved to proofs.");
});

test("one agreed step stays one step: read back from the recap it is not added again, and a new one goes in a free place", () => {
  const recap = liveRecap({ live: { next: [{ text: "Ring the council. Take the letter", who: "Dee", due: "2026-12-25" }] }, first: "Dee" });
  const read = readTell(recap, { first: "Dee", worker: "Jo Bloggs", today: "2026-12-22" });
  assert.equal(read.nextSteps.length, 1, recap);
  const taken = ["Ring the council. Take the letter Dee 2026-12-25", "", ""];
  assert.deepEqual(freeSteps(read, taken).nextSteps, []);
  const more = freeSteps({ nextSteps: [{ text: "Ring the council", who: "Dee", due: "" }, { text: "Jo to print the bus times", who: "Jo Bloggs", due: "" }] }, taken);
  assert.deepEqual(Object.keys(tellBoxes({ ...read, nextSteps: more.nextSteps }).box).filter((k) => k[0] === "n"), ["n1"]);
  assert.match(gapQuestions("", more).join(" "), /bus times/); // a gap in the places never breaks it
});

test("an agency that did not pick up is not a resident who did not answer", () => {
  assert.equal(kindHint("How long: 45 minutes, face to face. We rang the rent team together but no answer. Dee will try again."), "");
  assert.equal(kindHint("Knocked twice, no answer."), "noaccess");
});
