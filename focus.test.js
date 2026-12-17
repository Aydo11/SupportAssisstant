import "./testclock.js"; // the demo data has fixed dates: start the clock on 10 Dec 2026
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { focusOptions, forcedCheckIns, otherFocus, planAfterSession, chosenLine, thisWeekOf, MAX_OPTIONS } from "./public/focus.js";

// Plan started Mon 30 Nov 2026, so 14 Dec is week 3.
const wk = (week, title, risk) => ({ week, title, outcome: `${title} outcome`, risk, proof: "p" });
const weeks = [wk(1, "Money: where it goes", "Money and rent (7)"), wk(2, "Feeling steadier", "Mental health (6)"), wk(3, "Job search", "Work and training (5)"), wk(4, "Money: budget", "Money and rent (7)"), wk(5, "Getting out", "Isolation (3)")];
const note = (date, risks, extra) => ({ id: date, date, created: date, worker: "Jo", text: "Worked on it. Saved in proofs.", risks, ...extra });
const base = {
  id: "t", name: "Robin Test", worker: "Jo", moveIn: "2026-11-02", proofs: [],
  risks: [{ name: "Money and rent", score: 7 }, { name: "Mental health", score: 6 }, { name: "Work and training", score: 5 }, { name: "Isolation", score: 3 }],
  goals: [{ text: "Join a football group", risk: "Isolation" }],
  roadmap: { start: "2026-11-30", weeks },
};
const today = "2026-12-14";

test("this week's plan focus is always an option, and there are never more than 3", () => {
  const r = { ...base, notes: [note("2026-12-08", ["Work and training"]), note("2026-12-11", ["Work and training"]), note("2026-12-12", ["Money and rent"]), note("2026-12-12", ["Mental health"])] };
  const o = focusOptions(r, today);
  const plan = o.find((x) => x.title === "Job search"); // forced even though the last 2 sessions were not about it
  assert.match(plan.why, /This week on the plan/);
  assert.ok(o.length <= MAX_OPTIONS);
});

test("a 5+ risk not worked on for 14+ days must be offered, with how long it has been", () => {
  const r = { ...base, notes: [note("2026-11-20", ["Mental health"]), note("2026-12-07", ["Money and rent"]), note("2026-12-10", ["Money and rent"])] };
  const o = focusOptions(r, today);
  const mh = o.find((x) => x.risk === "Mental health");
  assert.ok(mh, "Mental health is overdue and must be there");
  assert.equal(mh.why, "Not worked on for 24 days");
  assert.equal(mh.score, 6);
  // Work and training is overdue too (never worked on) but it is this week's focus, so both reasons show on one card.
  assert.equal(o.find((x) => x.title === "Job search").why, "This week on the plan · Not worked on for 42 days");
});

test("more overdue risks than fit: the highest are shown", () => {
  const r = { ...base, roadmap: { start: "2026-11-30", weeks: weeks.map((w) => (w.week === 3 ? wk(3, "Getting out", "Isolation (3)") : w)) },
    risks: [...base.risks, { name: "Drugs and alcohol", score: 9 }], notes: [] };
  const o = focusOptions(r, today);
  assert.deepEqual(o.map((x) => x.title), ["Getting out", "Drugs and alcohol", "Money and rent"]);
});

test("their wishes come first: their idea and what was agreed last time, then their goals, before risk-only cards", () => {
  const steps = [{ text: "Look at the football group times", due: "", who: "Robin", idea: "theirs" }];
  const r = { ...base, roadmap: null, notes: [note("2026-12-07", ["Money and rent", "Mental health", "Work and training"], { nextSteps: steps })] };
  const o = focusOptions(r, today);
  assert.deepEqual(o.map((x) => x.why), ["They asked for this last time", "Their goal", "On their risk plan"]);
  assert.equal(o[0].title, "Look at the football group times");
  assert.ok(!o.some((x) => /Highest risk/.test(x.why)), "risk is a small note (score), never the lead label");
  assert.equal(o[2].score, 6); // shown as "Risk 6/10" on the card
  // With an overdue 5+ risk, it is still offered (after their wish) and still becomes a check-in if they pick something else.
  const late = { ...r, notes: [note("2026-11-20", ["Mental health"], { nextSteps: steps }), note("2026-12-07", ["Money and rent"])] };
  const o2 = focusOptions(late, today);
  assert.ok(o2.findIndex((x) => /Agreed last time|Their goal|asked for/.test(x.why)) < o2.findIndex((x) => /Not worked on/.test(x.why)));
  assert.ok(o2.some((x) => x.risk === "Mental health"));
  assert.ok(forcedCheckIns(late, today, { title: o2[0].title, risk: o2[0].risk }).includes("Mental health (6)")); // the 2-week rule still holds
});

test("avoids the focus of the last 2 sessions unless a rule forces it", () => {
  const r = { ...base, notes: [note("2026-12-07", ["Money and rent"]), note("2026-12-08", ["Mental health"]), note("2026-12-10", ["Work and training"], { focus: { title: "Money and rent", risk: "Money and rent" } }), note("2026-12-11", ["Mental health"])] };
  const o = focusOptions(r, today).map((x) => x.risk || x.title);
  assert.ok(!o.includes("Money and rent"), "highest risk, but it was a focus in the last 2 sessions");
  assert.ok(!o.includes("Mental health"));
  assert.ok(o.includes("Isolation")); // their goal comes up instead
});

test("the choice can't hide an overdue risk: it becomes a check-in", () => {
  const r = { ...base, notes: [note("2026-12-07", ["Money and rent", "Work and training"])] };
  assert.deepEqual(forcedCheckIns(r, today, { title: "Football", risk: "" }), ["Mental health (6)"]);
  assert.deepEqual(forcedCheckIns(r, today, { title: "Mental health", risk: "Mental health" }), []);
  assert.deepEqual(otherFocus(r, "my money worries"), { title: "My money worries", risk: "Money and rent" });
  assert.equal(chosenLine({ by: "resident" }, "Robin"), "Robin chose");
  assert.equal(chosenLine({ by: "worker", worker: "Jo Bloggs" }, "Robin"), "Jo Bloggs chose: Robin didn't mind");
});

test("after the session: the planned topic moves later and nothing is lost", () => {
  const u = planAfterSession(base.risks, weeks, 3, { title: "Money and rent", risk: "Money and rent" }, ["Money and rent"]);
  assert.equal(u.from, "Job search");
  assert.equal(u.movedTo, 4); // swapped with the money week already planned
  assert.deepEqual(u.weeks.map((w) => w.title), ["Money: where it goes", "Feeling steadier", "Money: budget", "Job search", "Getting out"]);
  assert.equal(planAfterSession(base.risks, weeks, 3, { title: "Job search", risk: "Work and training" }), null); // they did the planned one
  // A goal linked to a risk goes in by name (not swapped for another week about that risk), tagged with the risk.
  const g = planAfterSession(base.risks, weeks, 3, { title: "Join a football group", risk: "Isolation" }, ["Isolation"]);
  assert.deepEqual(g.weeks.slice(2, 4).map((w) => `${w.week} ${w.title} | ${w.risk}`), ["3 Join a football group | Isolation (3)", "4 Job search | Work and training (5)"]);
  assert.equal(planAfterSession(base.risks, weeks, 3, { title: "Football", risk: "" }, ["Work and training"]), null); // planned risk worked on too
});

test("after the session: a high risk left too long gets a quick check-in next week", () => {
  const long = [wk(1, "Feeling steadier", "Mental health (6)"), wk(2, "Money", "Money and rent (7)"), wk(3, "Money", "Money and rent (7)"), wk(4, "Feeling steadier", "Mental health (6)"), wk(5, "Getting out", "Isolation (3)")];
  const u = planAfterSession(base.risks, long, 4, { title: "Football group", risk: "" }, []);
  assert.equal(u.movedTo, 5);
  assert.deepEqual(u.checkIns, ["Mental health"]);
  assert.deepEqual(u.weeks.find((w) => w.week === 5), { ...long[3], week: 5, checkIns: ["Mental health"] });
  assert.equal(u.weeks[3].title, "Football group");
});

// ---- The real server in demo mode (as drafts.test.js): choose, prepare, write, sign, and the plan changes.
const PORT = 35000 + Math.floor(Math.random() * 2000), dir = mkdtempSync(join(tmpdir(), "focus-")), url = `http://localhost:${PORT}`;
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

test("server: the resident's choice drives Get ready and the note; signing moves the planned topic and keeps a version", async () => {
  const today = new Date().toISOString().slice(0, 10), robin = (await call("/api/residents")).json.find((r) => r.id === "robin");
  const wk = thisWeekOf(robin, today), pick = robin.risks.find((k) => k.name.split(" ")[0] !== (wk.risk || wk.title).split(" ")[0]);
  assert.ok(wk && pick, "the demo's Robin has a plan week this week");
  const p = await call("/api/prepare", { id: "robin", worker: "Jo Bloggs", open: [], choice: { title: pick.name, risk: pick.name, why: "Highest risk", by: "resident" } });
  assert.equal(p.status, 200, p.text);
  assert.equal(p.json.mainFocus, `${pick.name} (${pick.score})`);
  assert.equal(p.json.choice.by, "resident");
  assert.match(p.json.whyThisFocus, /^Robin chose/);
  assert.ok(p.json.questions.some((q) => q.text.includes(pick.name)), "the demo questions follow the choice");
  assert.equal((await call("/api/prepare", { id: "robin", choice: { title: " ", by: "resident" } })).status, 400);
  await call("/api/prepare", { id: "robin", worker: "Jo Bloggs", open: [], choice: { title: pick.name, risk: pick.name, why: "Highest risk", by: "resident" } });
  await call("/api/start", { id: "robin" });
  const w = await call("/api/write", { id: "robin", safeguarding: "none", presented: ["Calm"], home: "Tidy", residentDid: "Read the letter out and found the reference number", barriers: "None", start: "10:00", duration: "45 minutes", how: "In Person", location: "Room", present: "Robin and Jo Bloggs", gapAnswers: [{ q: "What did Robin do themselves?", a: "Robin read the letter out and found the reference number, then rang the office on speaker with Jo there" }],
    risks: [pick.name], timeOn: [{ what: pick.name, mins: 45 }], words: "I picked this one", summary: "Read the letter together line by line and rang the office to ask for a plan. They agreed a small weekly amount and will post a letter to confirm it. Wrote the amounts in the budget sheet together, then Robin read the plan back in their own words and put the letter in the folder by the door.",
    outcome: "Plan agreed", answers: [], nextSteps: [{ text: "Ring them back", due: new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10), who: "Jo Bloggs" }] });
  assert.equal(w.status, 200, w.text);
  assert.match(w.json.note.sections.find((x) => x.heading === "What we did").text, /Robin chose it \(the resident.s choice\)/);
  assert.match(w.json.note.rmsDetails, /Today.s focus was [^;]+; Robin chose it\./);
  const a = await call("/api/approve", { id: "robin", signedBy: "Jo Bloggs", tenantSig: { reason: "Did not want to sign today" } });
  assert.equal(a.status, 200, a.text);
  assert.match(a.json.planUpdate, new RegExp(`^Plan updated: week ${wk.week} done \\(talk only\\), on ${pick.name}\\. ${wk.title.replace(/[()]/g, "\\$&")} moved to week \\d+\\.`));
  const after = (await call("/api/residents")).json.find((r) => r.id === "robin");
  const moved = after.roadmap.weeks.find((w2) => w2.week === wk.week);
  assert.notEqual(moved.title, wk.title);
  assert.match(moved.swap.reason, /^Changed after the session on \d\d\/\d\d\/\d{4}: Robin chose /);
  assert.equal(after.roadmap.versions.at(-1).weeks.find((w2) => w2.week === wk.week).title, wk.title); // the plan before is kept
  assert.equal(after.notes.at(-1).focus.by, "resident");
  // The minutes from the server-stamped start to signing are on the note, with the target that applied.
  assert.ok(Number.isInteger(after.notes.at(-1).signedMins) && after.notes.at(-1).signedMins >= 0 && after.notes.at(-1).signedMins < 5);
  assert.equal(after.notes.at(-1).signTarget, 90);
});
