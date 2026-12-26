import test from "node:test";
import assert from "node:assert/strict";
import { stepEvents, independence, independenceLine, progress, progressFlags, goalStory, readResult, whoDid, treeParts, treeOn, growthOp, teamRow, teamPage, MIN_STEPS, PAGE } from "./public/outcomes.js";
import { stepResults, STEP_RESULTS } from "./public/live.js";
import { treeSvg, treeHtml, shareTreeHtml, readBackTreeHtml, pageTreeHtml, countsOf } from "./public/growth.js";
import { factsOf, rollup, ALONE_MIN } from "./governance.js";
import { ROUTE_ROLES, routeProblem, shapeFor } from "./access.js";
import { groupsFor } from "./public/profiletabs.js";
import { wholeFile } from "./public/wholefile.js";

// Fictional resident. Notes are signed (r.notes never holds a draft). Today is a Tuesday.
const today = "2026-12-15";
const note = (id, date, extra = {}) => ({ id, date, worker: "Jo Bloggs", contact: "In person", text: "Session.", risks: ["Money and rent"], lateEntries: [], ...extra });
const person = (notes, extra = {}) => ({ id: "t", name: "Kim Test", worker: "Jo Bloggs", moveIn: "2026-06-01", risks: [{ name: "Money and rent", score: 7 }, { name: "Isolation", score: 3 }], proofs: [], notes, ...extra });
const said = (how, title = "Sort the letters") => stepResults([{ title }], { 0: { s: STEP_RESULTS[how][0], how } }, "Kim")[0];

// Agreed steps that were then done between visits: the only thing counted as "alone". who: one name per step.
const lived = (whos, texts = whos.map((_, i) => `Step ${i}`)) => [note("n0", "2026-11-24", { nextSteps: whos.map((who, i) => ({ text: texts[i], who })) }), note("n1", "2026-12-01", { followUps: texts.map((text) => ({ text, from: "2026-11-24", status: "done" })) })];

test("real life counts, taps in a visit do not; partly is its own result and a changed mind is not one", () => {
  const taps = person([note("n1", "2026-12-01", { stepResults: [said("alone", "Make a meal plan"), said("alone", "Play the budget game")] })]);
  assert.deepEqual([independence(stepEvents(taps), today, 4).done, goalStory(taps, "Money and rent").alone.length], [0, 0]);
  const f = (status) => stepEvents(person([note("n0", "2026-11-24", { nextSteps: [{ text: "Cook twice", who: "Kim" }] }), note("n1", "2026-12-01", { followUps: [{ text: "Cook twice", from: "2026-11-24", status }] })])).map((e) => e.how);
  assert.deepEqual([f("done"), f("partly"), f("blocked"), f("changed"), f("dropped")], [["alone"], ["partly"], ["failed"], [], []]);
  const m = progress(person([note("n0", "2026-11-24", { nextSteps: [{ text: "Cook twice", who: "Kim" }] }), note("n1", "2026-12-01", { followUps: [{ text: "Cook twice", from: "2026-11-24", status: "partly" }] })]), today)[0];
  assert.deepEqual([m.done, m.failed, m.partly], [0, 0, 1]);
});

test("readResult reads every step result live.js writes, and who did it", () => {
  assert.deepEqual(readResult(said("alone")), { text: "Sort the letters", how: "alone" });
  assert.equal(readResult(said("together")).how, "together");
  assert.equal(readResult(said("tried")).how, "failed");
  assert.equal(readResult(said("blocked")).how, "failed");
  assert.equal(readResult(said("declined")).how, "declined");
  assert.equal(readResult(said("skipped")), null); // not discussed: not a step done or tried
  assert.deepEqual(readResult("Try again: Ring the GP: Kim did it alone (rang at 9)"), { text: "Try again: Ring the GP", how: "alone" });
  assert.equal(readResult("Ring: done together with Kim (she said she did it alone)").how, "together"); // their words in brackets never change the tap
  assert.equal(whoDid("Kim", "Kim Test"), "alone");
  assert.equal(whoDid("Kim Test", "Kim Test"), "alone");
  assert.equal(whoDid("Kim and Jo", "Kim Test"), "together");
  assert.equal(whoDid("Jo Bloggs", "Kim Test"), "worker");
  assert.equal(whoDid("Kimberley", "Kim Test"), "worker"); // a name that starts the same is someone else
  assert.equal(whoDid("", "Kim Test"), "");
});

test("steps come from signed notes: session taps and last time's next steps marked done, with who as agreed", () => {
  const r = person([
    note("n1", "2026-12-01", { nextSteps: [{ text: "Open the post", who: "Kim" }, { text: "Ring the council", who: "Jo Bloggs" }, { text: "Fill the form", who: "Kim and Jo" }] }),
    note("n2", "2026-12-08", { followUps: [{ text: "Open the post", from: "2026-12-01", status: "done" }, { text: "Ring the council", from: "2026-12-01", status: "done" }, { text: "Fill the form", from: "2026-12-01", status: "no" }],
      stepResults: [said("alone", "Read a bill"), said("skipped", "Budget")] }),
  ]);
  assert.deepEqual(stepEvents(r).map((e) => [e.text, e.how, e.noteId]), [["Read a bill", "alone", "n2"], ["Open the post", "alone", "n2"], ["Ring the council", "worker", "n2"], ["Fill the form", "failed", "n2"]]);
  const money = progress(r, today).find((x) => x.name === "Money and rent");
  assert.equal(money.sessions, 2);
  assert.equal(money.agreed, 4); // 3 next steps + 1 session step worked on ("not discussed" is not counted)
  assert.equal(money.done, 3);
  assert.deepEqual(money.by, { alone: 2, together: 0, worker: 1, unknown: 0 });
  assert.equal(money.failed, 1);
});

test("independence: share done alone in 4, 8 and 12 weeks against the same length before, and not enough yet", () => {
  // Last 4 weeks (after 17 Nov): 3 of 5 alone. The 4 weeks before (20 Oct to 17 Nov): 1 of 4 alone.
  const ev = [
    ...["2026-11-20", "2026-11-27", "2026-12-04"].map((date) => ({ date, how: "alone" })), { date: "2026-12-10", how: "together" }, { date: "2026-12-14", how: "worker" },
    { date: "2026-10-25", how: "alone" }, { date: "2026-10-30", how: "worker" }, { date: "2026-11-05", how: "worker" }, { date: "2026-11-12", how: "together" },
    { date: "2026-12-14", how: "failed" }, { date: "2026-12-14", how: "declined" }, // tried or declined: not a step done
  ];
  const x4 = independence(ev, today, 4);
  assert.deepEqual([x4.alone, x4.done, x4.before.alone, x4.before.done, x4.trend], [3, 5, 1, 4, "up"]);
  assert.equal(independenceLine("Kim", x4), "Kim did 3 of 5 agreed steps alone in the last 4 weeks, up from 1 of 4.");
  const x8 = independence(ev, today, 8);
  assert.deepEqual([x8.alone, x8.done, x8.before.done, x8.trend], [4, 9, 0, null]);
  assert.match(independenceLine("Kim", x8), /Not enough before that to compare/);
  assert.equal(independence(ev, today, 12).done, 9);
  // Fewer than MIN_STEPS done: no share, said plainly.
  const thin = independence([{ date: "2026-12-10", how: "alone" }], today, 4);
  assert.equal(MIN_STEPS, 2);
  assert.equal(thin.enough, false);
  assert.equal(thin.share, null);
  assert.match(independenceLine("Kim", thin), /^Not enough yet for the last 4 weeks: only 1 agreed step done/);
  assert.match(independenceLine("Kim", independence([], today, 12)), /no agreed steps done/);
  assert.equal(independence([{ date: "2026-12-01", how: "worker" }, { date: "2026-12-02", how: "alone" }, { date: "2026-11-01", how: "alone" }, { date: "2026-11-02", how: "worker" }], today, 4).trend, "same");
  assert.equal(independence([{ date: "2026-12-01", how: "worker" }, { date: "2026-12-02", how: "worker" }, { date: "2026-11-01", how: "alone" }, { date: "2026-11-02", how: "alone" }], today, 4).trend, "down");
});

test("flags: quiet goal, staff always taking the step, a step failing 3+ times, a 5+ risk with no outcome in 8 weeks", () => {
  const steps = (d) => ({ nextSteps: [{ text: `Pay rent ${d}`, who: "Jo Bloggs" }] });
  const r = person([
    note("n1", "2026-11-01", steps(1)), note("n2", "2026-11-08", { ...steps(2), followUps: [{ text: "Pay rent 1", from: "2026-11-01", status: "done" }, { text: "Open a bank account", from: "2026-10-01", status: "no" }] }),
    note("n3", "2026-11-15", { ...steps(3), followUps: [{ text: "Pay rent 2", from: "2026-11-08", status: "done" }, { text: "Open a bank account", from: "2026-10-01", status: "no" }] }),
    note("n4", "2026-11-22", { followUps: [{ text: "Pay rent 3", from: "2026-11-15", status: "done" }, { text: "Open a bank account", from: "2026-10-01", status: "no" }] }),
  ]);
  const kinds = progressFlags(r, today).map((f) => `${f.kind}:${f.on}`);
  assert.ok(kinds.includes("quiet:Isolation")); // no session on it since move-in (over 4 weeks ago)
  assert.ok(!kinds.includes("quiet:Money and rent")); // last session 22 Nov, 3 weeks ago
  assert.ok(kinds.includes("worker:Money and rent"));
  assert.ok(kinds.includes("stuck:"));
  assert.match(progressFlags(r, today).find((f) => f.kind === "stuck").text, /"Open a bank account" has not worked 3 times/);
  assert.ok(kinds.includes("noOutcome:Money and rent")); // 7/10, no outcome reached (no proof on any note)
  assert.ok(!kinds.includes("noOutcome:Isolation")); // 3/10
  // An outcome reached (signed, with proof) in the last 8 weeks clears it; one step by Kim clears "staff took every step".
  const r2 = person([...r.notes, note("n5", "2026-12-01", { proof: "Receipt in Proofs", outcomeStatus: "Outcome achieved", outcomeText: "Rent paid", followUps: [{ text: "Pay rent 3", from: "2026-11-15", status: "done" }], stepResults: [said("alone", "Pay rent online")] })]);
  const k2 = progressFlags(r2, today).map((f) => `${f.kind}:${f.on}`);
  assert.ok(!k2.includes("noOutcome:Money and rent"));
  assert.ok(!k2.includes("worker:Money and rent"));
  // Moved in under 4 / 8 weeks ago: too soon for "quiet" and "no outcome".
  assert.deepEqual(progressFlags(person([], { moveIn: "2026-12-01" }), today), []);
});

test("progress per goal: outcomes reached link to their signed notes, risk score over time from reviews", () => {
  const r = person([note("n1", "2026-10-01", { proof: "Letter in Proofs", outcomeText: "Rent account set up" }), note("n2", "2026-11-01", { outcomeStatus: "In progress" })],
    { baseline: [{ name: "Money and rent", score: 9 }], assessments: [{ date: "2026-09-01", risks: [{ name: "Money and rent", score: 8 }] }, { date: "2026-10-01", risks: [{ name: "Money and rent", score: 8 }] }] });
  const m = progress(r, today).find((x) => x.name === "Money and rent");
  assert.deepEqual(m.outcomes, [{ date: "2026-10-01", noteId: "n1", text: "Rent account set up" }]);
  assert.deepEqual(m.scores.map((s) => [s.date, s.score]), [["2026-06-01", 9], ["2026-09-01", 8], ["2026-12-15", 7]]); // the unchanged October score is not repeated
});

test("each goal from start to now: first session, support given, what they now do alone, what is left", () => {
  const r = person([
    note("n1", "2026-11-01", { title: "Opened the letters", stepResults: [said("together", "Read a bill"), said("alone", "Ring the bank")], nextSteps: [{ text: "Fill the form", who: "Kim", due: "2026-11-10" }, { text: "Post the form", who: "Kim" }] }),
    note("n2", "2026-11-08", { stepResults: [said("alone", "Read a bill"), said("tried", "Ring the bank")], followUps: [{ text: "Fill the form", from: "2026-11-01", status: "done" }, { text: "Post the form", from: "2026-11-01", status: "no" }] }),
    note("n3", "2026-11-15", { risks: ["Isolation"], followUps: [], nextSteps: [{ text: "Go to the cafe", who: "Kim" }] }),
  ]);
  const m = goalStory(r, "Money and rent");
  assert.deepEqual(m.start, { date: "2026-11-01", noteId: "n1", text: "Opened the letters" });
  assert.deepEqual(m.support.map((x) => [x.text, x.how, x.noteId]), [["Read a bill", "together", "n1"]]);
  assert.deepEqual(m.alone.map((x) => x.text), ["Fill the form"]); // done between visits; Read a bill was only done in the visit
  assert.deepEqual(m.left.map((x) => x.text), ["Post the form"]); // another goal's step is not here
  assert.deepEqual(goalStory(r, "Isolation").support.map((x) => x.noteId), ["n3"]); // no steps recorded: the session itself
  const closed = { ...r, actions: [{ id: "a1", ref: "step:2026-11-01:Post the form", text: "Post the form" }], actionEvents: [{ id: "a1", status: "done" }] };
  assert.deepEqual(goalStory(closed, "Money and rent").left, []);
  assert.deepEqual(goalStory(person([]), "Isolation"), { start: null, support: [], alone: [], left: [] });
});

test("the tree grows only from signed achievements, never from the number of sessions, and never shrinks", () => {
  const plain = person(Array.from({ length: 20 }, (_, i) => note(`p${i}`, `2026-0${7 + Math.floor(i / 5)}-${String(1 + (i % 5) * 5).padStart(2, "0")}`)));
  assert.deepEqual(countsOf(treeParts(plain)), { leaves: 0, branches: 0, flowers: 0 }); // 20 sessions, nothing done alone, no outcome: no growth
  const notes = [note("n1", "2026-11-01", { stepResults: [said("alone", "Read a bill"), said("together", "Budget")] }), note("n2", "2026-11-08", { proof: "Receipt in Proofs", outcomeText: "Rent paid" })];
  const before = treeParts(person(notes));
  assert.deepEqual(countsOf(before), { leaves: 1, branches: 1, flowers: 0 });
  // A bad week (tried, blocked, declined, missed visit) grows nothing and takes nothing away.
  const after = treeParts(person([...notes, note("n3", "2026-11-15", { stepResults: [said("tried"), said("blocked"), said("declined")] }), note("n4", "2026-11-22", { contact: "Missed" })]));
  assert.deepEqual(countsOf(after), countsOf(before));
  // More achievements: every old part stays exactly where it was (positions are fixed by number).
  const more = treeParts(person([...notes, note("n5", "2026-12-01", { stepResults: [said("alone", "Ring the GP")] })]));
  assert.equal(more.leaves.length, 2);
  const leaves = (svg) => [...svg.matchAll(/<g transform="(translate[^"]+)"><path class="gt-leaf"/g)].map((m) => m[1]);
  assert.deepEqual(leaves(treeSvg(more)).slice(0, 1), leaves(treeSvg(before)));
  // New since last seen grows in; already seen does not.
  assert.equal((treeSvg(more, { seen: { leaves: 1, branches: 1 } }).match(/data-new/g) ?? []).length, 1);
  assert.equal((treeSvg(more).match(/data-new/g) ?? []).length, 0);
  assert.match(treeHtml(more, { who: "Your" }), /2 leaves<\/b>: steps you did on your own/);
});

test("awards: chosen milestones, given only from a signed note, shown with its date, never taken back", () => {
  const notes = [note("n1", "2026-12-08", { text: "Kim opened her own post every week this month." })], me = "Jo Bloggs", at = "2026-12-15T10:00:00Z";
  let g = growthOp(undefined, { op: "add", text: "Opened my own post for a month" }, notes, me, at);
  assert.equal(g.on, undefined); // adding a milestone is not a choice about the tree
  assert.throws(() => growthOp(g, { op: "add", text: "ok" }, notes, me, at), /in their words/);
  assert.throws(() => growthOp(g, { op: "give", award: "a1", note: "draft" }, notes, me, at), /signed note/);
  assert.throws(() => growthOp(g, { op: "give", award: "a1", note: "m1" }, [{ id: "m1", date: "2026-12-01", contact: "Missed" }], me, at), /signed note/);
  // Not given yet: no flower.
  assert.equal(treeParts(person(notes, { growth: g })).flowers.length, 0);
  g = growthOp(g, { op: "give", award: "a1", note: "n1" }, notes, me, at);
  assert.deepEqual(treeParts(person(notes, { growth: g })).flowers, [{ date: "2026-12-08", noteId: "n1", text: "Opened my own post for a month" }]);
  assert.match(treeHtml(treeParts(person(notes, { growth: g })), { noteHref: (id) => `#/visit/t/${id}` }), /Opened my own post for a month <span class="muted"><a href="#\/visit\/t\/n1">8 Dec 2026<\/a>/);
  assert.throws(() => growthOp(g, { op: "give", award: "a1", note: "n1" }, notes, me, at), /already given/);
  assert.throws(() => growthOp(g, { op: "remove", award: "a1" }, notes, me, at), /never loses anything/);
  // An award pointing at a note that is not a signed note on this file is no flower.
  assert.equal(treeParts(person([], { growth: g })).flowers.length, 0);
  // Seen counts only go up.
  g = growthOp(g, { op: "seen", leaves: 5, branches: 2, flowers: 1 }, notes, me, at);
  assert.equal(growthOp(g, { op: "seen", leaves: 1, branches: 0, flowers: 0 }, notes, me, at).seen.leaves, 5);
});

test("the off switch: everyone has a tree until they turn it off, then nothing shows on any screen", () => {
  const r = person([note("n1", "2026-11-01", { stepResults: [said("alone")] })]);
  assert.equal(treeOn(r), true);
  assert.equal(treeOn({ ...r, growth: { on: false, awards: [], log: [{ what: "Resident's own view shown to them" }] } }), true); // an older record where nobody chose
  assert.match(pageTreeHtml(r), /growth tree/);
  const on = growthOp(undefined, { op: "on", on: true }, [], "Jo Bloggs", "2026-12-15T10:00:00Z");
  assert.equal(treeOn({ ...r, growth: on }), true);
  assert.match(shareTreeHtml({ ...r, growth: on }), /class="gt-share"/);
  assert.match(readBackTreeHtml({ ...r, growth: on }), /Your tree/);
  const off = growthOp(on, { op: "on", on: false }, [], "Jo Bloggs", "2026-12-15T11:00:00Z");
  assert.equal(treeOn({ ...r, growth: off }), false);
  for (const html of [shareTreeHtml, readBackTreeHtml, pageTreeHtml]) assert.equal(html({ ...r, growth: off }), "");
  assert.deepEqual(off.log.map((x) => x.what), ["Tree turned on", "Tree turned off"]); // who and when, kept
  assert.equal(treeParts({ ...r, growth: off }).leaves.length, 1); // off hides it; nothing is lost
});

test("team view: one row per tenant with figures and flags, sorted and paged", () => {
  const rows = Array.from({ length: 120 }, (_, i) => ({ id: `r${i}`, name: `Person ${String(i).padStart(3, "0")}`, worker: i % 2 ? "Jo Bloggs" : "Tom Hart", share: i % 3 ? i / 200 : null, trend: ["up", "down", null][i % 3], flags: Array(i % 4).fill("x") }));
  const p = teamPage(rows, { sort: "worker", page: 2 });
  assert.deepEqual([p.total, p.pages, p.page, p.rows.length], [120, Math.ceil(120 / PAGE), 2, PAGE]);
  assert.equal(teamPage(rows, {}).rows[0].worker, "Jo Bloggs");
  assert.equal(teamPage(rows, { sort: "flags" }).rows[0].flags.length, 3);
  assert.ok(teamPage(rows, { sort: "share" }).rows[0].share < 0.02); // lowest share first
  assert.equal(teamPage(rows, { sort: "share", page: 3 }).rows.at(-1).share, null); // not enough yet goes last
  assert.equal(teamPage(rows, { worker: "Tom Hart" }).total, 60);
  assert.equal(teamPage(rows, { page: 99 }).page, 3);
  const row = teamRow(person(lived(["Kim", "Kim and Jo"])), today, 4);
  assert.deepEqual([row.alone, row.done, row.enough, row.worker], [1, 2, true, "Jo Bloggs"]);
});

test("role access: the team view for managers, auditors and admins; the tree's settings for staff who write files; no Progress tab for the agent", () => {
  for (const role of ["manager", "auditor", "admin"]) assert.equal(routeProblem({ role }, "GET /api/progress"), null);
  for (const role of ["worker", "agent", "rsl"]) assert.ok(routeProblem({ role }, "GET /api/progress"));
  assert.deepEqual(ROUTE_ROLES["POST /api/growth"], ["worker", "manager", "auditor", "admin"]);
  assert.ok(routeProblem({ role: "rsl" }, "POST /api/growth"));
  assert.ok(groupsFor("worker")[0].sections.includes("progress"));
  assert.ok(!groupsFor("agent")[0].sections.includes("progress"));
});

test("RSL and managing agent: anonymised counts only, a share per place only with enough steps", () => {
  const r = person(lived(["Kim", "Kim and Jo"], ["Pay rent for Kim Test", "Budget"]).map((n) => ({ ...n, text: 'Kim said "I did it". Kim Test paid rent.' })));
  const f = factsOf(r, {}, { id: "p1", name: "1 Test Road", managingAgent: "Agent A" }, today, "T-ABC");
  assert.deepEqual([f.alone, f.stepsDone], [1, 2]);
  assert.ok(!JSON.stringify(f).includes("Kim"), "no name, no step text"); // initials only
  assert.ok(!JSON.stringify(f).includes("Pay rent"));
  const g = rollup([f], today);
  assert.equal(g.agents[0].alonePct, null); // fewer than ALONE_MIN steps in the place: "not enough yet"
  const many = rollup(Array.from({ length: 3 }, (_, i) => ({ ...f, ref: `T-${i}` })), today);
  assert.equal(ALONE_MIN, 5);
  assert.equal(many.agents[0].alonePct, 50);
  assert.equal(many.agents[0].properties[0].alonePct, 50);
  assert.equal(many.overall.alonePct, 50);
  // The managing agent's copy of a file: counts, no step text.
  const a = shapeFor({ role: "agent" }, { ...r, documents: {}, risks: r.risks }, today);
  assert.deepEqual(a.indep, { alone: 1, done: 2 });
  assert.ok(!JSON.stringify(a.notes).includes("Pay rent"));
});

test("whole-file export includes Progress and the tree's facts", () => {
  const r = { ...person(lived(["Kim", "Kim and Jo"])), room: "Room 1", property: "1 Test Road", requests: [] };
  const sec = wholeFile(r, { today }).find((s) => s.key === "progress");
  assert.ok(sec);
  assert.match(sec.rows[0][2], /Kim did 1 of 2 agreed steps alone in the last 4 weeks/);
  assert.ok(sec.rows.some((x) => x[0] === "Growth tree" && x[1] === "On" && /1 step done alone, 0 outcomes reached/.test(x[2])));
});
