import test from "node:test";
import assert from "node:assert/strict";
import { visitState, dayVisits, planGroups, flatOrder, moveVisit, movePlace, bringList, toPrepare, toWriteUp, stepFor, readPlan, savePlan, dayPlanCard, LONE_WORKING } from "./public/dayplan.js";

// Fictional residents. Seen 7 days ago, so a weekly visit is due today (2026-12-16).
const today = "2026-12-16";
const base = { worker: "Jo Bloggs", moveIn: "2026-10-01", risks: [], proofs: [], flags: [], roadmap: { weeks: [] }, notes: [{ id: "n1", date: "2026-12-09", text: "Met at home", proof: "x" }] };
const res = (id, property, extra = {}) => ({ ...base, id, name: `${id[0].toUpperCase()}${id.slice(1)} Test`, property, propertyId: property, room: `Room 1, ${property}`, ...extra });

test("visit state: to do, started, written, signed, or tried today", () => {
  assert.equal(visitState(res("amy", "1 Test Road"), today), "todo");
  assert.equal(visitState(res("amy", "1 Test Road", { session: { date: today, startedAt: `${today}T10:00:00Z` } }), today), "started");
  assert.equal(visitState(res("amy", "1 Test Road", { session: { date: today }, draft: {} }), today), "written");
  assert.equal(visitState(res("amy", "1 Test Road", { notes: [...base.notes, { id: "n2", date: today, text: "Met", proof: "x" }] }), today), "signed");
  assert.equal(visitState(res("amy", "1 Test Road", { notes: [...base.notes, { id: "n2", date: today, text: "Not in", mode: "No Access" }] }), today), "missed");
});

test("today's visits keep those already seen today, and leave out those not due", () => {
  const due = res("amy", "1 Test Road"), notDue = res("ben", "1 Test Road", { notes: [{ id: "n1", date: "2026-12-14", text: "Met", proof: "x" }] });
  const seen = res("cal", "2 Test Road", { notes: [{ id: "n1", date: today, text: "Met", proof: "x" }] });
  assert.deepEqual(dayVisits([due, notDue, seen], today).map((r) => r.id), ["amy", "cal"]);
});

test("visits in one building stay together, in the worker's order", () => {
  const a = res("amy", "1 Test Road"), b = res("ben", "2 Test Road"), c = res("cal", "1 Test Road");
  let g = planGroups([a, b, c], ["amy", "ben", "cal"], today);
  assert.deepEqual(g.map((x) => x.name), ["1 Test Road", "2 Test Road"]); // cal joins amy's building, though the order put ben between
  assert.deepEqual(flatOrder(g), ["amy", "cal", "ben"]);
  // A visit moves inside its building; a building moves with all its visits.
  assert.deepEqual(moveVisit(g, "cal", -1), ["cal", "amy", "ben"]);
  assert.deepEqual(moveVisit(g, "amy", -1), ["amy", "cal", "ben"]); // already first: no change
  assert.deepEqual(movePlace(g, "2 Test Road", -1), ["ben", "amy", "cal"]);
  g = planGroups([a, b, c], movePlace(g, "2 Test Road", -1), today);
  assert.deepEqual(g.map((x) => x.name), ["2 Test Road", "1 Test Road"]);
  // With no order yet: booked time first (morning before afternoon), no time last.
  const am = res("dee", "3 Test Road", { preferences: "Afternoons" }), pm = res("eve", "4 Test Road", { preferences: "Mornings" }), none = res("fay", "5 Test Road");
  assert.deepEqual(flatOrder(planGroups([am, none, pm], [], today)), ["eve", "dee", "fay"]);
});

test("the plan is kept for the day and starts again the next day", () => {
  const mem = new Map(), store = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  savePlan(store, "jo.bloggs", { day: today, order: ["b", "a"], ticks: ["lone"] });
  assert.deepEqual(readPlan(store, "jo.bloggs", today).order, ["b", "a"]);
  assert.deepEqual(readPlan(store, "jo.bloggs", "2026-12-17"), { day: "2026-12-17", order: [], ticks: [] });
  assert.deepEqual(readPlan(store, "someone.else", today).order, []);
});

test("one bring list for the day, each thing once", () => {
  const a = res("amy", "1 Test Road", { prep: { bring: [{ title: "Work phone charged", why: "" }, { title: "Printed budget", why: "" }] } });
  const b = res("ben", "1 Test Road", { prep: { bring: [{ title: "work phone charged.", why: "" }, "Bus pass"] } });
  assert.deepEqual(bringList([a, b, res("cal", "2 Test Road")]), ["Work phone charged", "Printed budget", "Bus pass"]);
});

test("Get ready for all only makes what is missing", () => {
  const ready = res("amy", "1 Test Road", { prep: { mainFocus: "Money" } }), noPlan = res("ben", "1 Test Road", { roadmap: null });
  const started = res("cal", "1 Test Road", { session: { date: today, startedAt: `${today}T09:00:00Z` } }), todo = res("dee", "1 Test Road");
  assert.deepEqual(toPrepare([ready, noPlan, started, todo], today).map((r) => r.id), ["dee"]);
});

test("a tap opens the right step for the visit's state", () => {
  const r = res("amy", "1 Test Road");
  assert.equal(stepFor(r, "todo", "#d").href, "#/prep/amy");
  assert.equal(stepFor({ ...r, roadmap: null }, "todo", "#d").href, "#/roadmap/amy");
  assert.equal(stepFor(r, "started", "#/session/amy").href, "#/session/amy");
  assert.equal(stepFor(r, "written", "#/session/amy/sign").label, "Read and sign");
  assert.equal(stepFor(r, "signed", "#d").href, "#/residents/amy/sessions");
});

test("still to write up: hours left under the 48-hour rule, late entry after", () => {
  const now = Date.parse("2026-12-16T18:00:00Z");
  const fresh = res("amy", "1 Test Road", { session: { startedAt: "2026-12-16T10:00:00Z" } }), old = res("ben", "1 Test Road", { session: { startedAt: "2026-12-13T10:00:00Z" } });
  const out = toWriteUp([fresh, old, res("cal", "1 Test Road")], now);
  assert.deepEqual(out.map((x) => [x.r.id, x.hoursLeft, x.late]), [["ben", 0, true], ["amy", 40, false]]);
});

test("the card: buildings, visit details, the lone-working line, and a missed visit one tap away", () => {
  const a = res("amy", "1 Test Road", { prep: { mainFocus: "Rent arrears", bring: [{ title: "Rent statement", why: "" }], proofToCollect: ["Photo of the payment plan"] }, flags: [{ status: "open", type: "safeguarding" }] });
  const b = res("ben", "1 Test Road"), c = res("cal", "2 Test Road", { notes: [{ id: "n1", date: "2026-11-01", text: "Met", proof: "x" }] });
  const html = dayPlanCard({ mine: [a, b, c], notes: [], today, plan: { day: today, order: [], ticks: [] }, draftHref: (r) => `#/session/${r.id}` });
  assert.match(html, /3 visits · 2 places/);
  assert.match(html, /Rent arrears/);
  assert.match(html, /Proof to get:<\/span> Photo of the payment plan/);
  assert.match(html, /Safeguarding: 1 open/);
  assert.match(html, /Overdue 38 days/); // seen 45 days ago, a weekly visit
  assert.ok(html.includes(LONE_WORKING.replace(/'/g, "&#39;")));
  assert.match(html, /href="#\/attempt\/ben"/);
  assert.match(html, /Get ready for all \(2\)/); // amy has Get ready already
  assert.equal(dayPlanCard({ mine: [], notes: [], today, plan: { day: today, order: [], ticks: [] }, draftHref: () => "" }), "");
});

// "Overdue" once only (timeline.js): My day, Today's cards and the welcome card's count all use the same rule and words.
import { isOverdue, overdueText } from "./public/timeline.js";
import { dayCounts, welcomeSummary } from "./public/firstrun.js";
import { visitInfo, visitStatus } from "./public/dayplan.js";
import { visitNeeds } from "./public/filemeta.js";
import { offlineCopy } from "./public/offline.js";
test("one plain status in words, and Needs information names what is missing", () => {
  const word = (x) => { const s = visitStatus(res("amy", "1 Test Road", x), today); return [s.word, s.note]; };
  assert.deepEqual(word({ needsInfo: ["no risk assessment", "no support plan"], nextPrep: {} }), ["Needs information", "No risk assessment; no support plan"]);
  assert.deepEqual(word({}), ["Needs information", "Get ready not made yet"]);
  assert.deepEqual(word({ roadmap: null }), ["Needs information", "No weekly plan yet"]);
  assert.deepEqual(word({ nextPrep: { mainFocus: "Money" } }), ["Ready", ""]); // made by itself, not opened yet
  assert.deepEqual(word({ prep: { made: { how: "code" } } }), ["Ready", "Made without the AI: check it"]);
  assert.deepEqual(word({ session: { date: today } }), ["In progress", ""]);
  assert.deepEqual(word({ session: { date: today }, draft: {} }), ["Ready to sign", ""]);
  assert.deepEqual(word({ notes: [{ id: "n2", date: today, text: "Met", proof: "x" }] }), ["Done", ""]);
  assert.deepEqual(word({ notes: [{ id: "n2", date: today, text: "Not in", mode: "No Access" }] }), ["Done", "Not in: missed visit recorded"]);
});
test("what a file is missing: the risk assessment, the support plan, and a document that could not be read", () => {
  assert.deepEqual(visitNeeds({ risks: [], documents: { risk: "No risk assessment on file yet.", plan: "No support plan on file yet." } }), ["no risk assessment", "no support plan"]);
  assert.deepEqual(visitNeeds({ documents: { risk: "SD-9 Risk assessment", plan: "SD-11 Support plan" } }), []);
  assert.deepEqual(visitNeeds({ documents: { risk: "x", plan: "x" } }, [], { unread: { names: ["scan.pdf"] }, pending: { blocked: false } }), ["a document could not be read: scan.pdf", "uploaded forms waiting for you to check"]);
});
test("a booked time comes first, shows the worker, and a phone call today does not make the booked visit done", () => {
  const b = { date: today, time: "09:15", by: "Jo Bloggs", at: "2026-12-14T09:00:00Z" }, call = { id: "n2", date: today, createdAt: `${today}T08:00:00Z`, title: "Welfare check", supportType: "Welfare Check", contact: "By Phone", text: "Rang" };
  const r = res("amy", "1 Test Road", { booked: b, preferences: "Afternoons", notes: [...base.notes, call], session: null });
  assert.equal(visitState(r, today), "todo");
  assert.deepEqual([visitInfo(r, today).time, visitInfo(r, today).worker], ["09:15", "Jo Bloggs"]);
  const html = dayPlanCard({ mine: [r, res("ben", "1 Test Road", { session: { date: today, worker: "Cover Test" } })], notes: [], today, team: true });
  assert.match(html, /Your team's visits today/);
  assert.match(html, /1 needs information · 1 in progress/);
  assert.match(html, /Cover Test/);
  assert.doesNotMatch(html, /dp-tick|Get ready for all|data-dir/); // to look at, nothing to sort
});
test("with no signal, the Get ready made by itself opens from the phone's copy", () => {
  assert.equal(offlineCopy([res("amy", "1 Test Road", { nextPrep: { mainFocus: "Money" } })], { name: "Jo Bloggs" })[0].prep.mainFocus, "Money");
});
test("one rule for overdue: My day, Today and the welcome card agree", () => {
  const late = res("amy", "1 Test Road", { notes: [{ id: "n1", date: "2026-11-25", text: "Met", proof: "x" }] }); // 21 days: 14 over a weekly visit
  const step = res("ben", "1 Test Road", { notes: [{ id: "n1", date: "2026-12-14", text: "Met", proof: "x", nextSteps: [{ text: "Ring the GP", due: "2026-12-15" }] }] });
  const red = res("cal", "2 Test Road", { notes: [{ id: "n1", date: "2026-12-15", text: "Met", proof: "x" }], audit: { rag: "RED" } });
  const never = res("dee", "2 Test Road", { notes: [] }), due = res("eve", "2 Test Road"), seenToday = res("fay", "2 Test Road", { notes: [{ id: "n1", date: today, text: "Met", proof: "x" }] });
  const all = [late, step, red, never, due, seenToday];
  assert.deepEqual(all.map((r) => overdueText(r, today)), ["Overdue 14 days", "Overdue · 1 agreed step late", "Overdue · file audited RED", "Overdue · never seen", "", ""]);
  for (const r of all) assert.equal(visitInfo(r, today).overdue, overdueText(r, today), `My day: ${r.id}`);
  const day = dayCounts(all, today, "worker", "Jo Bloggs"), tiles = Object.fromEntries(welcomeSummary("worker", { residents: all, me: "Jo Bloggs", today }).tiles.map((t) => [t.label, t.n]));
  assert.deepEqual(day.late.map((r) => r.id), all.filter((r) => isOverdue(r, today)).map((r) => r.id));
  assert.equal(tiles.Overdue, 4);
  // A visit already done today keeps the same words on My day (it was hidden there but shown on Today).
  const doneLate = res("gus", "1 Test Road", { audit: { rag: "RED" }, notes: [{ id: "n1", date: today, text: "Met", proof: "x" }] });
  assert.equal(visitInfo(doneLate, today).overdue, "Overdue · file audited RED");
});
