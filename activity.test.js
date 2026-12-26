// The shared activity screen's rules (public/activity.js): exact money, the job-finding acceptance scenario end to end
// (screen → write-up boxes → signed note → next week's first question), formal actions, private flows and opting out.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pence, money, budgetTotals, moveMoney, billsByDay, addCard, realStatus, readBack, activityFill, carryNext, intoNext, followUpAsk, notConfirmed, goalsFor, chooseFlow, dropUntouched, suggested, noteLines, nextUp, FLOWS, apptPlan, addQuestion, LATER, setAmount, boardShares, takeaway, hiddenPrivate, shownTitle, GROUPS } from "./public/activity.js";
import { MORE_FLOWS } from "./public/flows/index.js";
import { ART } from "./public/art.js";
import { openItems, readyQuestions } from "./public/timeline.js";
import { askAbout } from "./public/voice.js";

test("an activity opened just to look is not something they did today; one with an answer is", () => {
  const act = {};
  for (const k of Object.keys(FLOWS)) chooseFlow(act, k);
  const [kept] = Object.keys(FLOWS);
  act.data[kept].reason = "I want this";
  dropUntouched(act);
  assert.deepEqual(act.flows, [kept]);
  assert.equal(act.view, "choose");
});

test("money is read and shown exactly, in pence", () => {
  assert.equal(pence("£12.50"), 1250);
  assert.equal(pence("12.5"), 1250);
  assert.equal(pence("0.10"), 10);
  assert.equal(pence("1,200"), 120000);
  assert.equal(pence("  £ 7 "), 700);
  for (const bad of ["", "abc", "-5", "1.234", "12.", "£"]) assert.equal(pence(bad), null, bad);
  assert.equal(money(1250), "£12.50");
  assert.equal(money(5), "£0.05");
  assert.equal(money(-1999), "-£19.99");
  assert.equal(money(123456789), "£1,234,567.89");
  // Floats would give 0.30000000000000004: pence never do.
  const b = { income: [{ label: "Wages", p: pence("0.10") }, { label: "Gift", p: pence("0.20") }], spend: [] };
  assert.equal(budgetTotals(b).inP, 30);
});

test("the live balance, amounts to check and bills by day", () => {
  const b = { income: [{ id: "i1", label: "Universal Credit", p: pence("400.00"), by: "tenant" }], spend: [
    { id: "s1", label: "Food", p: pence("120.00"), by: "tenant" }, { id: "s2", label: "Takeaways", p: pence("60.00"), by: "tenant" },
    { id: "s3", label: "Gas and electric", p: null, check: true, by: "worker", day: 15 }, { id: "s4", label: "Phone", p: pence("12.99"), day: 3 }] };
  const t = budgetTotals(b);
  assert.deepEqual([t.inP, t.outP, t.left], [40000, 19299, 20701]);
  assert.deepEqual(t.toCheck, ["Gas and electric"]);
  assert.deepEqual(billsByDay(b).map((x) => x.label), ["Phone", "Gas and electric"]);
  // Moving money keeps the total the same and never goes below nothing.
  assert.equal(moveMoney(b, "s2", "s1", pence("20")).ok, true);
  assert.deepEqual([b.spend[0].p, b.spend[1].p, budgetTotals(b).outP], [14000, 4000, 19299]);
  assert.equal(moveMoney(b, "s2", "s1", pence("40.01")).ok, false);
  assert.equal(moveMoney(b, "s2", "s2", 100).ok, false);
  assert.equal(moveMoney(b, "s2", "s3", 0).ok, false);
  assert.equal(moveMoney(b, "s2", "s3", 1000).ok, true);
  assert.equal(b.spend[2].p, 1000); // an unknown amount becomes a real one
  assert.equal(b.moves.length, 2);
});

test("goals that fit today's focus come first", () => {
  assert.equal(goalsFor("Find work", []).at(0).key, "job");
  assert.equal(goalsFor("", [{ name: "Alcohol use" }]).at(0).key, "alcohol");
  assert.equal(goalsFor("", []).length, 4 + MORE_FLOWS.length); // the practice flows stay off the list
});

// The acceptance scenario, with a fictional resident (Jordan Testperson) and worker (Sam).
test("job finding: two adverts, one ruled out for travel, examples after a prompt, drafted not sent, carried to next week", () => {
  const first = "Jordan", me = "Sam";
  const act = { flow: "job", flows: ["job"], data: { job: {
    vacancies: [
      { id: "v1", title: "Kitchen porter", employer: "Bella Cafe", hours: "16 a week", where: "Digbeth", travel: "15 min bus", pay: "£11.44 an hour", state: "short", why: "Close to home" },
      { id: "v2", title: "Warehouse operative", employer: "Fast Freight", hours: "Nights", where: "Tamworth", travel: "2 buses, 1 hr 20", pay: "£12.00 an hour", state: "out", why: "Too far to travel" }],
    examples: [{ text: "I kept the hostel kitchen clean every week", need: "Keep the kitchen clean", help: "prompt" }, { text: "I turned up on time for my volunteering", need: "Reliable", help: "prompt" }],
    app: { vac: "v1", status: "drafted" } } }, cards: [], checked: { job: true } };
  const check = addCard(act, { text: "Check my availability for the shifts", owner: "tenant", due: "2026-12-22", help: "prompt" });
  const review = addCard(act, { text: "Review the application draft", owner: "worker", due: "2026-12-21" });
  check.confirmed = review.confirmed = true;

  // Read it back: what they chose, why, and what is still open, each pointing to its card.
  const rb = readBack(act, first, me);
  assert.ok(rb.some((s) => /ruled out Warehouse operative because: "Too far to travel"/.test(s.text)));
  assert.ok(rb.some((s) => /You chose Kitchen porter/.test(s.text)));
  assert.ok(rb.some((s) => /application for Kitchen porter: drafted, not sent/.test(s.text)));
  assert.equal(rb.find((s) => /availability/.test(s.text)).card, check.id);

  // Into the existing write-up boxes: drafted is never "submitted", the reason and examples are their words, who did what is kept.
  const fill = activityFill(act, {}, { first, me });
  assert.match(fill.sum, /Application for Kitchen porter: drafted, not sent\./);
  assert.doesNotMatch(`${fill.sum}${fill.outcome ?? ""}${fill.acts ?? ""}`, /submitted|sent \(/i);
  assert.match(fill.rdid, /Jordan ruled out Warehouse operative: "Too far to travel"/);
  assert.match(fill.rdid, /Jordan gave 2 of their own examples, after a prompt from Sam/);
  assert.match(fill.sum, /Check my availability for the shifts: discussed, agreed with a prompt\./);
  assert.match(fill.sum, /Review the application draft: discussed/);
  assert.match(fill.words, /“Too far to travel”/);
  assert.equal(fill.acts, undefined); // nothing done yet, so nothing in "Actions done today"
  // Run twice: no doubled lines.
  assert.deepEqual(activityFill(act, { ...fill }, { first, me }).sum, fill.sum);

  // Agreed next steps: both open cards, with who and when, never marked done.
  const L = { next: [] }, saved = {};
  intoNext(L, saved, act, { first, me });
  assert.deepEqual(L.next.map((x) => [x.text, x.who, x.due]), [["Review the application draft", "Sam", "2026-12-21"], ["Check my availability for the shifts", "Jordan", "2026-12-22"]]);
  intoNext(L, saved, act, { first, me });
  assert.equal(L.next.length, 2); // no doubles
  const ask = followUpAsk(act, first);
  assert.equal(ask, "Did you check your availability for the shifts, and do you still want to apply for the Kitchen porter job?");
  assert.equal(saved.actAsk["Check my availability for the shifts"], ask);

  // Signed: the steps are on the note (with the question, as app.js gather + server approve keep it). Next week's prep opens with it.
  const note = { id: "j-a0", date: "2026-12-15", text: "Need and goal: work.", nextSteps: L.next.map((x) => ({ ...x, ask: saved.actAsk[x.text] })), actions: [], followUps: [] };
  const r = { name: "Jordan Testperson", notes: [note], proofs: [], risks: [] };
  const open = openItems(r);
  assert.equal(open.length, 2); // carried, not done
  assert.equal(readyQuestions(open, [{ text: "How is the job search going?" }], 3, first)[0].text, ask);
  assert.equal(readyQuestions(open, [], 3, first).filter((x) => x.text === ask).length, 1); // one brief question, not two
});

test("formal actions only count once the worker confirms they really happened", () => {
  const act = { flow: "drugs", flows: ["drugs"], cards: [], data: {} };
  const c = addCard(act, { text: "Self-referral to the drug and alcohol service", kind: "referral", status: "done" });
  assert.equal(realStatus(c), "drafted");
  c.confirmed = true;
  assert.match(activityFill(act, {}, { first: "Jo" }).sum, /drafted, not sent yet/);
  assert.equal(carryNext(act).length, 1); // still open: it goes to next week
  c.sent = true;
  assert.equal(realStatus(c), "done");
  assert.match(activityFill(act, {}, { first: "Jo" }).acts, /Self-referral/);
  assert.equal(carryNext(act).length, 0);
});

test("private flows stay out of the shared read-back unless the worker says it's OK; unconfirmed facts stay out of the note", () => {
  const act = { flow: "alcohol", flows: ["alcohol"], cards: [], data: { alcohol: { goal: "Cut down", priority: "Not drink before 6", plan: { what: "Ring my sister when it gets hard", date: "2026-12-19", person: "Sister", how: "phone" }, offer: "yes" } } };
  addCard(act, { text: "Ring my sister on Saturday", owner: "tenant" });
  const shown = readBack(act, "Jo").map((s) => s.text).join(" ");
  assert.doesNotMatch(shown, /drink before 6|sister/i);
  act.shareOk = { alcohol: true }; act.cards[0].shareOk = true;
  const now = readBack(act, "Jo").map((s) => s.text).join(" ");
  assert.match(now, /"Not drink before 6"/);
  assert.match(now, /You: ring your sister on Saturday/);
  assert.deepEqual(activityFill(act, {}, { first: "Jo" }), {}); // nothing confirmed yet
  assert.deepEqual(notConfirmed(act), ["Alcohol plan", "Ring my sister on Saturday"]);
  act.checked = { alcohol: true };
  const f = activityFill(act, {}, { first: "Jo" });
  assert.match(f.rdid, /Jo said their priority is: "Not drink before 6"/);
  assert.match(f.sum, /Support offered: Jo accepted it/);
  assert.match(f.sum, /on Saturday 19 December/);
});

test("opting out is recorded as a choice, and nothing else", () => {
  const f = activityFill({ passed: true }, {}, { first: "Jo" });
  assert.equal(f.sum, "- Jo chose not to do a shared activity today.");
  assert.equal(readBack({ passed: true }).length, 1);
  const g = activityFill({ flows: ["drugs"], checked: { drugs: true }, data: { drugs: { optOut: true } } }, {}, { first: "Jo" });
  assert.match(g.sum, /Jo chose not to do the drug use and recovery check-in today/);
  assert.equal(followUpAsk({ passed: true }), "");
  assert.equal(askAbout({ text: "Check my availability", ask: "Did you check?" }), "Did you check?");
});

// ---- The real server in demo mode: the follow-up question is kept on the signed note and opens next week's questions.
const PORT = 39500 + Math.floor(Math.random() * 400), dir = mkdtempSync(join(tmpdir(), "activity-")), url = `http://localhost:${PORT}`;
let server, cookie = "";
before(async () => {
  server = spawn(process.execPath, ["server.js", "--demo"], { cwd: new URL(".", import.meta.url), env: { ...process.env, PORT, DATA_DIR: dir, ANTHROPIC_API_KEY: "" } });
  let out = "";
  await new Promise((ok, no) => { server.stdout.on("data", (d) => { out += d; if (out.includes("Pathway on")) ok(); }); server.stderr.on("data", (d) => (out += d)); server.on("exit", () => no(new Error(out))); });
  const [, user, pass] = out.match(/^\s+worker\s+([\w.]+)\s+(\S+)$/m);
  cookie = (await fetch(`${url}/api/login`, { method: "POST", body: JSON.stringify({ username: user, password: pass }) })).headers.get("set-cookie").split(";")[0];
});
after(() => { server?.kill(); rmSync(dir, { recursive: true, force: true, maxRetries: 20 }); });
const call = async (path, body) => { const res = await fetch(url + path, { method: body ? "POST" : "GET", headers: { cookie }, body: body && JSON.stringify(body) }); const text = await res.text(); return { status: res.status, text, json: (() => { try { return JSON.parse(text); } catch { return null; } })() }; };

test("server: a signed note keeps the activity's follow-up question, and next week's prep opens with it, steps not done", async () => {
  const id = "kit", r0 = (await call("/api/residents")).json.find((x) => x.id === id), risk = r0.risks[0].name;
  assert.equal((await call("/api/prepare", { id, worker: "Jo Bloggs", open: [], choice: { title: "Look for a job", risk, why: "Their choice", by: "resident" } })).status, 200);
  await call("/api/start", { id });
  const ask = "Did you check your availability for the shifts, and do you still want to apply for the Kitchen porter job?", due = new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10);
  const w = await call("/api/write", { id, safeguarding: "none", presented: ["Calm"], home: "Tidy", residentDid: "Kit ruled out the warehouse job because it was too far", barriers: "None", start: "10:00", duration: "45 minutes", how: "In Person", location: "Room", present: "Kit and Jo Bloggs",
    risks: [risk], timeOn: [{ what: risk, mins: 45 }], words: "Too far to travel", summary: "Compared two job adverts side by side on the shared screen, looking at the hours, where each job is, the travel and the pay. Kit ruled out the warehouse job because of the travel and shortlisted the kitchen porter job. We started the application together and it was drafted, not sent. Kit wrote two of their own examples for what the advert asks for.",
    outcome: "Application drafted, not sent", answers: [], gapAnswers: [{ q: "What did Kit do themselves?", a: "Kit gave two of their own examples after a prompt." }],
    nextSteps: [{ text: "Check my availability for the shifts", due, who: "Kit", ask }, { text: "Review the application draft", due, who: "Jo Bloggs", ask }] });
  assert.equal(w.status, 200, w.text);
  const a = await call("/api/approve", { id, signedBy: "Jo Bloggs", tenantSig: { reason: "Did not want to sign today" } });
  assert.equal(a.status, 200, a.text);
  const r = (await call("/api/residents")).json.find((x) => x.id === id), note = r.notes.at(-1);
  assert.deepEqual(note.nextSteps.map((x) => x.ask), [ask, ask]);
  const open = openItems(r).filter((x) => x.noteId === note.id);
  assert.equal(open.length, 2); // carried forward, not done
  assert.equal(readyQuestions(openItems(r), [], 3, "Kit")[0].text, ask);
});

// ---------- The redesigned screens (Choose → Do it → Read back) ----------
// Dee's recovery appointment: the card, the conversation plan and the action made from it.
const deeAct = () => {
  const act = { flows: [], data: {}, cards: [] };
  chooseFlow(act, "drugs");
  Object.assign(act.data.drugs, { ok: true, goal: "Cut down", help: ["Getting to an appointment", "Talking to a service"],
    appt: { date: "2026-12-18", time: "10:30", where: "the drop-in", who: "Jo", byWorker: true, q: ["Can someone come with me?"] },
    talk: { to: "Change Grow Live", say: "I'd like some support with my drug use." } });
  return act;
};

test("changing topic preserves entered work", () => {
  const act = deeAct();
  addCard(act, { text: "Go to the drop-in on Thursday" });
  chooseFlow(act, "budget");
  act.data.budget.income = [{ id: "i1", label: "Universal Credit", p: pence("400"), by: "tenant" }];
  chooseFlow(act, "job");
  chooseFlow(act, "drugs");
  assert.deepEqual(act.flows, ["drugs", "budget", "job"]); // each topic once, in the order chosen
  assert.equal(act.data.drugs.appt.date, "2026-12-18");
  assert.deepEqual(act.data.drugs.appt.q, ["Can someone come with me?"]);
  assert.equal(act.data.budget.income[0].p, 40000);
  assert.equal(act.cards.length, 1);
  act.shareOk = { drugs: true }; act.cards[0].shareOk = true;
  const said = readBack(act, "Dee", "Jo").map((s) => s.text).join(" ");
  assert.match(said, /Your appointment: Friday 18 December at 10:30, at the drop-in, help from Jo\./);
  assert.match(said, /In: £400\.00/);
  assert.equal(nextUp(act, "drugs"), "Plan the next part of the conversation"); // the talk plan is half done
});

test("actions appear only once", () => {
  const act = deeAct();
  const tip = suggested(act).find((s) => s.key === "appt");
  assert.equal(tip.text, "Go to the appointment at the drop-in at 10:30");
  assert.equal(tip.owner, "both"); // the worker is helping
  assert.equal(tip.due, "2026-12-18");
  const c = addCard(act, { text: tip.text, owner: tip.owner, due: tip.due, from: tip.key });
  assert.equal(addCard(act, { text: "  go to the appointment at the drop-in at 10:30 " }), c); // same words: the same card
  act.data.drugs.appt.time = "11:00"; // the suggestion's words change, but it was already added from it
  const again = suggested(act).find((s) => s.key === "appt");
  assert.equal(again.added, c);
  assert.equal(addCard(act, { text: again.text, from: again.key }), c);
  assert.equal(act.cards.length, 1);
  c.confirmed = true; act.checked = { drugs: true }; act.shareOk = { drugs: true }; c.shareOk = true;
  assert.equal(readBack(act, "Dee", "Jo").filter((s) => s.grp === "next").length, 1);
  const f = activityFill(act, {}, { first: "Dee", me: "Jo" });
  assert.equal(f.sum.split("Go to the appointment").length - 1, 1);
  assert.equal(carryNext(act, { first: "Dee", me: "Jo" }).length, 1);
  const talk = suggested(act).find((s) => s.key === "talk");
  assert.equal(talk.kind, "contact"); // talking to a service is a formal contact: the worker confirms it was made
});

test("worker review shows exactly the lines that go into the note", () => {
  const act = deeAct(), who = { first: "Dee", me: "Jo" };
  const done = addCard(act, { text: "Write my questions down", status: "done" });
  addCard(act, { text: "Not confirmed yet" });
  assert.deepEqual(noteLines(act, {}, who), []); // nothing checked: nothing goes in
  act.checked = { drugs: true }; done.confirmed = true;
  const review = noteLines(act, {}, who), fill = activityFill(act, {}, who);
  assert.deepEqual(review.map((b) => b.box), ["sum", "rdid", "outcome"]);
  for (const b of review) assert.deepEqual(b.lines, fill[b.box].split("\n"), b.box); // the same lines, nothing more, nothing less
  const all = review.flatMap((b) => b.lines).join("\n");
  assert.match(all, /Appointment card: Friday 18 December at 10:30, at the drop-in, help from Jo\./);
  assert.match(all, /Questions Dee wants to ask: "Can someone come with me\?"\./);
  assert.match(all, /Got ready to talk to Change Grow Live: will say "I'd like some support with my drug use\."/);
  assert.doesNotMatch(all, /Not confirmed yet/);
  // Once the write-up has them, the review has nothing new to add (the note never gets a line twice).
  const draft = { sum: "Met at home.", ...fill };
  assert.deepEqual(noteLines(act, draft, who), []);
});

test("a topic in the shared flow shape gets a card, read-back, note lines and a next step", () => {
  assert.ok(Array.isArray(MORE_FLOWS));
  for (const [k, f] of Object.entries(FLOWS)) { assert.match(f.card.art, /^<svg class="(fl-)?art"[^>]*aria-hidden="true"/, k); assert.ok(f.card.line, k); }
  for (const [k, a] of Object.entries(ART)) assert.doesNotMatch(a, /<text|fill="#|stroke="#/, k); // theme colours only, no words in the art
  FLOWS.docs = { id: "docs", title: "Get my documents together", short: "Documents", card: { art: ART.docs, line: "Tick off what you have" }, words: /document|passport|id\b/i,
    init: () => ({ have: [] }), view: () => "", wire: () => {}, nextUp: (s) => (s.have.length ? "Add the next one" : "Tick what you already have"),
    lines: (s, ctx) => (s.have.length ? [{ text: `${ctx.first} has: ${s.have.join(", ")}.`, who: "tenant", ref: "docs-have" }] : []) };
  try {
    const act = { flows: [], data: {}, cards: [] };
    assert.ok(goalsFor("passport").slice(0, 2).some((g) => g.key === "docs")); // ties with the real documents topic
    chooseFlow(act, "docs");
    assert.equal(nextUp(act), "Tick what you already have");
    act.data.docs.have.push("Birth certificate");
    const line = readBack(act, "Dee").find((s) => s.id === "docs0");
    assert.deepEqual([line.grp, line.text, line.ref], ["chose", "Dee has: Birth certificate.", "docs-have"]);
    act.checked = { docs: true };
    assert.match(activityFill(act, {}, { first: "Dee" }).rdid, /Dee has: Birth certificate\./);
  } finally { delete FLOWS.docs; }
});

// ---------- The shared-activity redesign: the appointment plan, the budget board and the ending ----------
test("Dee's appointment plan: three cards, To confirm for what isn't known, questions at once, Decide later", () => {
  const act = { flows: [], data: {}, cards: [] };
  chooseFlow(act, "drugs");
  const d = Object.assign(act.data.drugs, { ok: true, help: ["Getting to an appointment"], appt: {} });
  let p = apptPlan(d.appt, "Jo");
  assert.deepEqual([p.when, p.where, p.who, p.q, p.done], ["To confirm", "To confirm", "", [], 0]);
  assert.equal(nextUp(act, "drugs"), "Add what you know about when and where");
  d.appt.where = "the drop-in";
  assert.equal(nextUp(act, "drugs"), "Choose who can help you get there"); // a known place is enough: the day can be to confirm
  assert.equal(addQuestion(d.appt, "  Can someone come with me? "), "Can someone come with me?");
  assert.equal(addQuestion(d.appt, "can someone come with me?"), ""); // never twice
  assert.equal(addQuestion(d.appt, "   "), "");
  addQuestion(d.appt, "How long will it take?", "voice");
  p = apptPlan(d.appt, "Jo");
  assert.deepEqual(p.q, ["Can someone come with me?", "How long will it take?"]); // both show on the card at once
  assert.equal(d.appt.qBy["How long will it take?"], "voice");
  assert.equal(p.when, "To confirm");
  d.appt.date = "2026-12-18"; d.appt.time = "10:30";
  assert.equal(apptPlan(d.appt).when, "Friday 18 December at 10:30"); // a changed date changes the plan
  d.appt.who = LATER;
  assert.equal(apptPlan(d.appt).who, "Decide later");
  assert.equal(apptPlan(d.appt).done, 3);
  d.appt.date = "";
  act.checked = { drugs: true };
  const f = activityFill(act, {}, { first: "Dee", me: "Jo" });
  assert.match(f.sum, /Appointment card: date to confirm, at 10:30, at the drop-in, who comes to be decided later\./);
  assert.match(f.rdid, /Questions Dee wants to ask: "Can someone come with me\?"; "How long will it take\?"\./);
});

test("the budget board: an edited amount and the balance change together; bad amounts are never kept", () => {
  const b = { income: [{ id: "i1", label: "Universal Credit", p: pence("400") }], spend: [{ id: "s1", label: "Food", p: pence("100") }, { id: "s2", label: "Gas and electric", p: pence("60") }] };
  assert.deepEqual(boardShares(b).map((x) => x.share), [25, 15]);
  const r = setAmount(b, "s1", "£120");
  assert.equal(r.ok, true);
  assert.equal(r.left, 22000);
  assert.equal(r.msg, "Food: £120.00. Left £220.00 now.");
  assert.deepEqual(boardShares(b).map((x) => x.share), [30, 15]);
  assert.equal(setAmount(b, "s1", "lots").ok, false);
  assert.equal(b.spend[0].p, 12000); // unchanged
  assert.equal(setAmount(b, "s2", "").msg, "Gas and electric: to check. Left £280.00 now.");
  assert.equal(b.spend[1].check, true);
  assert.equal(setAmount(b, "s1", "450").msg, "Food: £450.00. Short by £50.00 now.");
  assert.equal(setAmount(b, "nope", "1").ok, false);
  assert.deepEqual(boardShares({ spend: [{ id: "x", label: "Food", p: 500 }] }).map((x) => x.share), [0]); // nothing in yet
});

test("the ending: three groups, the takeaway (private only when the worker allows), discreet names on the shared screen", () => {
  assert.deepEqual(GROUPS.map(([, w]) => w), ["What we did", "What changed", "What happens next"]);
  const act = { flows: [], data: {}, cards: [] };
  chooseFlow(act, "drugs");
  Object.assign(act.data.drugs, { ok: true, help: ["Getting to an appointment"], appt: { where: "the drop-in", who: "on my own", q: ["Can I get help to cut down?"] } });
  chooseFlow(act, "budget");
  act.data.budget.income = [{ id: "i1", label: "Universal Credit", p: pence("400") }];
  act.data.budget.spend = [{ id: "s1", label: "Food", p: pence("120"), day: 3 }];
  assert.equal(shownTitle(act, "drugs"), "A private check-in");
  assert.match(readBack(act, "Dee").map((s) => s.text).join(" "), /You chose: a private check-in\./);
  assert.doesNotMatch(readBack(act, "Dee").map((s) => s.text).join(" "), /drug/i);
  act.named = true;
  assert.equal(shownTitle(act, "drugs"), "Drug use and recovery");
  assert.equal(shownTitle(act, "budget"), "Sort out my money");
  let t = takeaway(act, "Dee", "Jo");
  assert.deepEqual(t.map((x) => x.title), ["My budget (per month)"]); // the private plan waits for the worker's OK
  assert.equal(hiddenPrivate(act), true);
  assert.deepEqual(t[0].rows.at(-1), ["Left", "£280.00"]);
  assert.deepEqual(t[0].rows[1], ["Out: Food (day 3)", "£120.00"]);
  act.shareOk = { drugs: true };
  addCard(act, { flow: "drugs", text: "Ring the drop-in to book", owner: "tenant", due: "2026-12-17", shareOk: true });
  t = takeaway(act, "Dee", "Jo");
  assert.deepEqual(t.map((x) => x.title), ["Get ready for my appointment", "My budget (per month)", "What I'll do next"]);
  assert.deepEqual(t[0].rows, [["When", "To confirm"], ["Where", "the drop-in"], ["Who could come with me", "Going on my own"], ["Questions I want to ask", "Can I get help to cut down?"]]);
  assert.deepEqual(t[2].rows, [["Me", "Ring the drop-in to book, by Thursday 17 December"]]);
  assert.equal(hiddenPrivate(act), false);
});

test("Dee's plan puts the recovery activity first, as the featured card", () => {
  const goals = goalsFor("", [{ name: "Drugs and alcohol", score: 7 }, { name: "Benefits", score: 5 }, { name: "Mental health", score: 4 }]);
  assert.equal(goals.find((g) => g.fits).key, "drugs");
  assert.equal(FLOWS.drugs.discreet, "A private check-in");
});
