import "./testclock.js"; // the demo data has fixed dates: start the clock on 10 Dec 2026
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkEdit, resuggestWeeks, riskSuggestions, riskChanges } from "./public/riskedit.js";
import { patternFlags } from "./public/aicore.js";

const before0 = [{ name: "Money and rent", score: 7, plan: "2026-10-01" }, { name: "Mental health", score: 6 }, { name: "Isolation", score: 4 }];
const weeks = [1, 2, 3, 4, 5, 6].map((n) => ({ week: n, title: ["Money: budget", "Feeling steadier", "Getting out", "Money: bills", "Mood diary", "Isolation: groups"][n - 1], risk: ["Money and rent (7)", "Mental health (6)", "Isolation (4)", "Money and rent (7)", "Mental health (6)", "Isolation (4)"][n - 1] }));

test("an edit needs a reason, keeps old risks and other fields, and says what changed", () => {
  const list = before0.map((k) => ({ ...k }));
  assert.match(checkEdit(before0, list, "").problems[0], /why/);
  assert.match(checkEdit(before0, list, "Review").problems[0], /Nothing has changed/);
  assert.match(checkEdit(before0, list.slice(1), "x").problems[0], /can't be taken off/);
  assert.match(checkEdit(before0, [...list, { name: "Offending", score: 11 }], "x").problems[0], /1 to 10/);
  const e = checkEdit(before0, [{ ...list[0], score: 5, status: "reduced" }, list[1], { ...list[2], status: "closed" }, { name: "Offending", score: 3, triggers: "Old friends" }], "New job");
  assert.deepEqual(e.problems, []);
  assert.equal(e.risks[0].plan, "2026-10-01", "the plan date is kept");
  assert.deepEqual(e.changes, ["Money and rent: score 7 to 5.", "Money and rent: marked reduced.", "Isolation: marked no longer current.", "New risk: Offending, scored 3."]);
  assert.deepEqual(e.alerts, []);
});

test("raising a risk to 5 or more, or adding a safeguarding risk, asks for Valor's procedure", () => {
  const e = checkEdit(before0, [before0[0], before0[1], { ...before0[2], score: 5 }, { name: "Safeguarding, abuse and exploitation", score: 4 }], "Visitors");
  assert.equal(e.alerts.length, 2);
  assert.match(e.alerts.join(" "), /Isolation has gone up to 5 \(5 or more\)/);
  assert.match(e.alerts.join(" "), /safeguarding risk/);
  assert.deepEqual(checkEdit(before0, [{ ...before0[0], score: 8 }, before0[1], before0[2]], "x").alerts, [], "already high: no new alert");
});

test("the roadmap: past weeks and this week never change; future weeks follow the new risks", () => {
  const after = [{ ...before0[0], score: 7 }, { ...before0[1], score: 6 }, { ...before0[2], status: "closed" }, { name: "Drugs and alcohol", score: 8 }];
  const now = 3, { weeks: out, changed } = resuggestWeeks(weeks, before0, after, now, "Alex");
  assert.deepEqual(out.slice(0, now), weeks.slice(0, now), "weeks 1 to 3 are exactly as they were");
  assert.ok(changed.every((c) => c.week > now));
  assert.equal(out[5].title, "Drugs and alcohol", "the closed Isolation week goes to the new risk");
  assert.match(changed.find((c) => c.week === 6).why, /Isolation is no longer current|new risk/);
  assert.ok(!out.slice(now).some((w) => /Isolation/.test(w.risk)), "no future week on a risk that is no longer current");
  assert.deepEqual(resuggestWeeks(weeks, before0, before0, now).changed, [], "no change, no roadmap change");
  assert.deepEqual(resuggestWeeks(weeks, before0, after, 6).changed, [], "the last week is this week: nothing can change");
});

test("a score change updates the later weeks' label only", () => {
  const { weeks: out, changed } = resuggestWeeks(weeks, before0, [{ ...before0[0], score: 5 }, before0[1], before0[2]], 2);
  assert.equal(out[3].risk, "Money and rent (5)");
  assert.equal(out[0].risk, "Money and rent (7)", "week 1 is past");
  assert.deepEqual(changed.map((c) => c.week), [4]);
});

test("sessions suggest risks from the word check; suggestions never change the assessment", () => {
  assert.equal(patternFlags("He missed his tablets twice.").find((f) => f.rule === "warning-sign").area, "Physical health");
  const notes = [{ id: "n1", date: "2026-12-01", text: "Two new friends have been staying over most nights." }, { id: "n2", date: "2026-12-08", text: "Her money went missing from her room. She missed her meds on Monday." }, { id: "n0", date: "2026-01-01", text: "People staying over." }];
  const risks = before0.map((k) => ({ ...k })), copy = JSON.stringify(risks);
  const s = riskSuggestions({ notes, risks, since: "2026-10-01" });
  assert.equal(JSON.stringify(risks), copy, "the risks are untouched");
  assert.deepEqual(s.map((x) => [x.kind, x.name, x.date]), [["change", "Money and rent", "2026-12-08"], ["new", "Physical health", "2026-12-08"], ["new", "Safeguarding, abuse and exploitation", "2026-12-01"]]);
  assert.equal(s.find((x) => x.area === "Money and debt").words, "money went missing");
  // "Not now" (or accepted) hides that area up to that session; a later session can raise it again.
  const self = riskSuggestions({ notes: [{ id: "n9", date: "2026-12-08", text: "He talked about hurting himself." }], risks: [{ name: "Self-neglect", score: 6 }], since: "2026-10-01" });
  assert.deepEqual(self.map((x) => [x.kind, x.name]), [["new", "Self-harm and suicide"]]); // never "change Self-neglect"
  const after = riskSuggestions({ notes, risks, since: "2026-10-01", handled: [{ area: "Safeguarding, abuse and exploitation", date: "2026-12-01" }] });
  assert.ok(!after.some((x) => x.area === "Safeguarding, abuse and exploitation"));
  // A safeguarding flag on a signed note counts too.
  const f = riskSuggestions({ notes: [{ id: "n3", date: "2026-12-09", text: "Seemed fine." }], flags: [{ noteId: "n3", type: "safeguarding", status: "open", text: "Seemed fine", reason: "Bruises" }], risks, since: "2026-10-01" });
  assert.equal(f[0].area, "Safeguarding, abuse and exploitation");
});

// ---------- The server, with --demo (no AI) ----------
let server;
const jar = {}, PORT = 37000 + Math.floor(Math.random() * 2000), dir = mkdtempSync(join(tmpdir(), "riskedit-")), url = `http://localhost:${PORT}`;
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
  const res = await fetch(url + path, { method: body ? "POST" : "GET", headers: { cookie: jar[who] }, body: body && JSON.stringify(body) });
  const text = await res.text();
  return { status: res.status, text, json: (() => { try { return JSON.parse(text); } catch { return null; } })() };
};
const robin = async () => (await call("/api/residents")).json.find((r) => r.id === "robin");

test("server: versions are added, never overwritten; reason needed; past weeks kept; roadmap can be kept as it was", async () => {
  const r0 = await robin(), list = (r0.assessments?.at(-1)?.risks ?? r0.risks).map((k) => ({ ...k })), n0 = (r0.assessments ?? []).length, weeks0 = r0.roadmap.weeks;
  assert.match((await call("/api/risks/save", { id: "robin", risks: list.map((k, i) => (i ? k : { ...k, score: k.score === 1 ? 2 : k.score - 1 })), reason: " " })).text, /why/);
  // Close the lowest risk and add a new high one: the manager tick is needed.
  const low = [...list].sort((a, b) => a.score - b.score)[0], edited = [...list.map((k) => (k === low ? { ...k, status: "closed" } : k)), { name: "Drugs and alcohol", score: 8, triggers: "Payday" }];
  const check = await call("/api/risks/check", { id: "robin", risks: edited, reason: "Told us at the session" });
  assert.equal(check.status, 200, check.text);
  assert.ok(check.json.alerts.length);
  assert.match((await call("/api/risks/save", { id: "robin", risks: edited, reason: "Told us at the session", roadmap: "accept" })).text, /manager/);
  const saved = await call("/api/risks/save", { id: "robin", risks: edited, reason: "Told us at the session", managerTold: true, roadmap: "accept" });
  assert.equal(saved.status, 200, saved.text);
  const r1 = await robin(), v = r1.assessments.at(-1);
  assert.equal(r1.assessments.length, n0 + 1);
  assert.deepEqual(r1.assessments.slice(0, n0), r0.assessments ?? [], "older versions are exactly as they were");
  assert.equal(v.by, "Jo Bloggs");
  assert.equal(v.reason, "Told us at the session");
  assert.ok((r1.flags ?? []).some((f) => f.noteId === "risk" && f.status === "open" && /Drugs and alcohol/.test(f.reason)), "the manager gets it on their list");
  assert.ok(!r1.risks.some((k) => k.name === low.name), "a risk no longer current leaves the live list");
  assert.ok(v.risks.some((k) => k.name === low.name && k.status === "closed"), "but stays in the version");
  // This week (planWeek) and every week before it are exactly as they were.
  const thisWeek = Math.floor((Date.parse(new Date().toISOString().slice(0, 10)) - Date.parse(r0.roadmap.start ?? r0.moveIn)) / 6048e5) + 1;
  assert.ok(check.json.roadmap.length, "the demo plan has later weeks that change");
  assert.ok(check.json.roadmap.every((c) => c.week > thisWeek));
  for (const w of weeks0.filter((x) => x.week <= thisWeek)) assert.deepEqual(r1.roadmap.weeks.find((y) => y.week === w.week), w, `week ${w.week} unchanged`);
  assert.deepEqual(r1.roadmap.versions.at(-1).weeks, weeks0, "the plan before the change is kept as a version");
  assert.equal(r1.roadmap.riskUpdates.at(-1).by, "Jo Bloggs");
  // Undo: keep the roadmap as it was.
  const r1weeks = r1.roadmap.weeks, more = v.risks.map((k) => (k.name === "Drugs and alcohol" ? { ...k, status: "closed" } : k));
  assert.equal((await call("/api/risks/save", { id: "robin", risks: more, reason: "Stopped", roadmap: "keep" })).status, 200);
  assert.deepEqual((await robin()).roadmap.weeks, r1weeks, "kept as it was");
});

test("server: a signed session suggests a risk; Not now needs a reason; nothing changes until accepted", async () => {
  // Sign a session (mock AI) whose notes say people are staying over and money went missing.
  await call("/api/start", { id: "robin" });
  const w = await call("/api/write", { id: "robin", safeguarding: "none", presented: ["Calm"], home: "Tidy", residentDid: "Robin opened the bank app and read out each payment to me", barriers: "None", start: "10:00", duration: "45 minutes", how: "In Person", location: "Room", present: "Robin and Jo Bloggs",
    risks: ["Money and rent"], timeOn: [{ what: "Money and rent", mins: 45 }], words: "They just turn up", summary: "Robin said two new friends have been staying over most nights. Robin said money went missing from the room last week. We looked at the bank app together and wrote down what came in and went out. Robin read each line out, found the payments that were not theirs, and put the list in the folder by the door so we can ring the bank.",
    outcome: "Talked it through", answers: [], nextSteps: [{ text: "Ring the bank", due: new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10), who: "Jo Bloggs" }] });
  assert.equal(w.status, 200, w.text);
  const ap = await call("/api/approve", { id: "robin", signedBy: "Jo Bloggs", tenantSig: { reason: "Did not want to sign today" } });
  assert.equal(ap.status, 200, ap.text);
  const r0 = await robin(), risks0 = JSON.stringify(r0.risks), n0 = r0.assessments.length, sg = r0.riskSuggestions.find((x) => x.area === "Safeguarding, abuse and exploitation");
  assert.ok(sg, JSON.stringify(r0.riskSuggestions));
  assert.equal(sg.kind, "new");
  assert.equal(JSON.stringify(r0.risks), risks0);
  assert.equal(r0.assessments.length, n0, "a suggestion never changes the assessment by itself");
  // Not now: a reason is needed, then it is gone and the assessment is the same.
  assert.match((await call("/api/risks/dismiss", { id: "robin", key: sg.key, reason: "" })).text, /why/i);
  const money = r0.riskSuggestions.find((x) => x.key !== sg.key);
  assert.equal((await call("/api/risks/dismiss", { id: "robin", key: sg.key, reason: "Checked: family visiting for a week" })).status, 200);
  const r1 = await robin();
  assert.ok(!r1.riskSuggestions.some((x) => x.key === sg.key));
  assert.equal(JSON.stringify(r1.risks), risks0);
  assert.equal(r1.assessments.length, n0);
  // Accept: the edit carries where it came from, and the suggestion is gone.
  if (money) {
    const list = r1.assessments.at(-1).risks.map((k) => ({ ...k })), add = money.kind === "new" ? [...list, { name: money.area, score: 5 }] : list.map((k) => (k.name === money.risk ? { ...k, score: Math.min(10, k.score + 1) } : k));
    const s = await call("/api/risks/save", { id: "robin", risks: add, reason: "From the session", from: money.key, managerTold: true, roadmap: "keep" });
    assert.equal(s.status, 200, s.text);
    const r2 = await robin();
    assert.equal(r2.assessments.at(-1).from.noteId, money.noteId);
    assert.ok(!r2.riskSuggestions.some((x) => x.key === money.key));
  }
  const log = (await call("/api/ailog", {}, "sam.patel")).json;
  for (const a of ["risk-suggested", "risk-not-now", "risk-edit", ...(money ? ["risk-accepted"] : [])]) assert.ok(log.some((x) => x.action === a && x.residentId === "robin"), `${a} is logged`);
  assert.equal((await call("/api/risks/save", { id: "robin", risks: [], reason: "x" }, "rhona.price")).status, 403, "the RSL can't edit");
});
