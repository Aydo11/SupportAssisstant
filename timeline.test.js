import test from "node:test";
import assert from "node:assert/strict";
import { sessions, timeline, filterRows, alerts, workerStats, groupFor, openItems, canWriteNote, nextStepProblem, repeatedSentence, goalsOf, stayFacts, rmsProblems, typedWords, keepTold, datesIn, checkSuggestions, signProblem, agreedSteps, writtenLabel, TIMING, pastReminder, wordCount, wordsLeft, SESSION_RULES, nextSessionDate, endTime, sessionDateProblem, whenWords, roundTo5, prefTimes, calendarFlags, lastContact, sinceContact, notSeenForAWeek, contactCounts, shortDate } from "./public/timeline.js";

test("groupFor: attention, due today, this week", () => {
  assert.equal(groupFor(r, "2026-12-10"), "attention"); // 20 days since contact
  assert.equal(groupFor(r, "2026-11-27"), "today"); // 7 days after the 20 Nov contact, and a step due today
  assert.equal(groupFor(r, "2026-11-23"), "week");
  assert.equal(groupFor({ ...r, audit: { rag: "RED" } }, "2026-11-23"), "attention");
  assert.equal(groupFor({ ...r, notes: [] }, "2026-11-03"), "attention"); // never contacted
});

const r = {
  id: "t", name: "Test Person", worker: "Jo", moveIn: "2026-11-02",
  risks: [{ name: "Money and rent", score: 7 }, { name: "Isolation", score: 3 }],
  proofs: [{ name: "receipt.jpg", date: "2026-11-20", noteId: "t-2" }],
  notes: [
    { id: "t-0", date: "2026-11-05", created: "2026-11-05", worker: "Jo", text: 'Money: budget. Alex said "ok". Next step: bank.' },
    { id: "t-1", date: "2026-11-12", worker: "Jo", contact: "Missed", text: "Missed visit: not in." },
    { id: "t-2", date: "2026-11-20", created: "2026-11-24", worker: "Jo", contact: "Phone call", outcomeStatus: "Outcome achieved", text: "Rent paid.", goal: "Money and rent",
      actions: [{ text: "Call bank", status: "done" }], nextSteps: [{ text: "Bring statement", due: "2026-11-27" }] },
  ],
};

test("sessions: type, outcome badge, risk link, late and quotes", () => {
  const [a, b, c] = sessions(r);
  assert.equal(a.type, "Face to face");
  assert.equal(a.outcome, "Talk only"); // no proof
  assert.equal(a.risk, "Money and rent"); // linked by first word
  assert.deepEqual(a.words, ['"ok"']);
  assert.equal(a.nextSteps[0].text, "bank.");
  assert.equal(b.outcome, "Missed");
  assert.equal(c.type, "Phone");
  assert.equal(c.outcome, "Outcome achieved");
  assert.equal(c.late, true);
  assert.equal(c.proofMissing, false);
  assert.equal(sessions({ ...r, proofs: [] })[2].outcome, "Talk only"); // claimed outcome without proof
  assert.equal(sessions({ ...r, proofs: [] })[2].proofMissing, true);
});

test("timeline: gaps over 7 days, missed visits do not count as contact", () => {
  const { rows } = timeline(r, "2026-12-10");
  assert.deepEqual(rows.filter((x) => x.gap).map((x) => [x.from, x.to, x.gap]), [["2026-11-20", "2026-12-10", 20], ["2026-11-05", "2026-11-20", 15]]);
  assert.equal(rows[1].id, "t-2"); // newest first after the open gap
  assert.equal(filterRows(rows, { noProof: true }).map((x) => x.id).join(), "t-0");
  assert.equal(filterRows(rows, { outcome: "Missed" }).length, 1);
});

test("alerts and worker stats", () => {
  const kinds = alerts(r, "2026-12-10").map((a) => a.kind);
  assert.ok(kinds.includes("Action overdue"));
  assert.ok(kinds.includes("Risk not worked on")); // money 7/10 last worked on 20 Nov: 20 days ago
  assert.ok(!kinds.includes("Proof missing")); // the only note without proof is over 30 days old
  const [w] = workerStats([r], "2026-12-10");
  assert.deepEqual([w.expected, w.done, w.withProof, w.overdue, w.noContact[0].days], [5, 2, 1, 1, 20]);
});

test("14-day alert: a 5+ risk with no session for 2 weeks", () => {
  const stale = (today) => alerts(r, today).filter((a) => a.kind === "Risk not worked on").map((a) => a.risk);
  assert.deepEqual(stale("2026-12-03"), []); // 13 days after 20 Nov
  assert.deepEqual(stale("2026-12-04"), ["Money and rent"]); // 14 days
  assert.deepEqual(stale("2026-11-10"), []); // moved in under 2 weeks ago
  const tagged = { ...r, notes: [...r.notes, { id: "t-3", date: "2026-12-01", created: "2026-12-01", worker: "Jo", text: "Budget.", risks: ["Isolation", "Money and rent"] }] };
  assert.deepEqual(alerts(tagged, "2026-12-10").filter((a) => a.kind === "Risk not worked on"), []); // any tagged risk counts
});

test("48-hour rule: normal note only within 48 hours of the session start", () => {
  const start = "2026-12-08T10:00:00Z";
  assert.equal(canWriteNote(start, Date.parse("2026-12-08T18:00:00Z")), true);
  assert.equal(canWriteNote(start, Date.parse("2026-12-10T10:00:00Z")), true); // exactly 48 hours
  assert.equal(canWriteNote(start, Date.parse("2026-12-10T10:01:00Z")), false);
});

test("signing needs a next step with a date and who does it", () => {
  assert.match(nextStepProblem([]), /Add a next step/);
  assert.match(nextStepProblem([{ text: "Attend course", due: "", who: "Alex" }]), /a date/);
  assert.equal(nextStepProblem([{ text: "Attend course", due: "2026-12-17", who: "Alex" }, { text: "", due: "2026-12-17", who: "" }]), ""); // a row with only the suggested date is ignored
  assert.match(nextStepProblem([{ text: "Attend course", due: "2026-12-14", who: " " }]), /who does it/);
  assert.match(nextStepProblem([{ text: "", due: "2026-12-14", who: "Jo" }]), /what/);
  assert.equal(nextStepProblem([{ text: "Attend course", due: "2026-12-14", who: "Jo" }, { text: "", due: "", who: "" }]), "");
});

test("identical sentence check ignores case and punctuation, not short phrases", () => {
  const notes = [{ text: "Welfare call. How Alex is: OK, nothing new since last time. Next session booked." }];
  assert.equal(repeatedSentence("how alex is ok nothing new since last time!", notes), "how alex is ok nothing new since last time!");
  assert.equal(repeatedSentence("Alex said the course went well. Next session booked.", notes), ""); // "Next session booked." is under 4 words
});

test("carry-forward: open until done or dropped; goals from the plan text", () => {
  const n = (id, date, extra) => ({ id, date, worker: "Jo", text: "x", ...extra });
  const c = { ...r, notes: [n("a", "2026-12-01", { nextSteps: [{ text: "Call bank", due: "2026-12-05" }, { text: "Join gym", due: "2026-12-06" }] }),
    n("b", "2026-12-08", { followUps: [{ text: "Call bank", from: "2026-12-01", status: "done" }, { text: "Join gym", from: "2026-12-01", status: "open" }], nextSteps: [{ text: "Bring statement", due: "2026-12-15" }] })] };
  assert.deepEqual(openItems(c).map((x) => x.text), ["Join gym", "Bring statement"]);
  c.notes.push(n("c", "2026-12-09", { followUps: [{ text: "Join gym", from: "2026-12-01", status: "dropped", reason: "Too expensive" }], nextSteps: [] }));
  assert.deepEqual(openItems(c).map((x) => x.text), ["Bring statement"]);
  assert.deepEqual(goalsOf({ documents: { plan: "SD-11 Support plan: 1) Maintain tenancy. 2) Keep well. 3) Get back into work." } }), ["Maintain tenancy", "Keep well", "Get back into work"]);
});

test("an action agreed 5 sessions ago still reaches Get ready", () => {
  const n = (i, extra) => ({ id: `o-${i}`, date: `2026-11-${String(5 + i * 3).padStart(2, "0")}`, worker: "Jo", text: "x", risks: ["Money and rent"], followUps: [], nextSteps: [], ...extra });
  const old = { ...r, proofs: [], notes: [n(0, { nextSteps: [{ text: "Apply for the bus pass", due: "2026-11-20", who: "Jo" }] }),
    n(1, { followUps: [{ text: "Apply for the bus pass", from: "2026-11-05", status: "partly" }] }), n(2), n(3, { followUps: [{ text: "Apply for the bus pass", from: "2026-11-05", status: "no" }] }), n(4), n(5)] };
  assert.deepEqual(openItems(old).map((x) => x.text), ["Apply for the bus pass"]);
  const facts = stayFacts(old, "2026-12-10");
  assert.match(facts, /ALL OPEN ACTIONS \(however old\): Apply for the bus pass \(due 2026-11-20\), Jo, agreed 2026-11-05/);
  assert.match(facts, /Money and rent 7\/10: 6 sessions, last 2026-11-20/);
  assert.match(facts, /Q1 \(2026-11-02 to 2027-02-01\): 6 contacts/);
});

test("long RMS note: quotes word for word, dates only from the session or file, no copied sentences", () => {
  assert.deepEqual([...datesIn("2026-12-14, 14/12/2026, Mon 14 Dec, December 14th... 14 December 2026, a separate 3 items")].map(([k]) => k), ["14 12"]);
  const facts = { answers: ['I want more certificates for my CV'], sources: "SESSION DATE: 2026-11-24\nAGREED NEXT STEPS: Attend the course by 2026-11-30, worker" };
  assert.deepEqual(rmsProblems('On Tuesday 24 November Resident A registered. Resident A said: "I want more certificates for my CV" Next step: attend on Monday 30 November.', facts), []);
  assert.deepEqual(rmsProblems('Resident A said: "I want more certificates"', facts), []); // part of the answer, word for word
  assert.match(rmsProblems('Resident A said: "I really want certificates"', facts)[0], /not in what the resident said/);
  assert.match(rmsProblems("We will review on 4 December.", facts)[0], /mentions 4 December, but that date is not in the session/);
  // For a real visit: a set sentence the app writes, or a tap that is the same each week, is not copying. The worker's own words said again are, and so is a line brought from an old note.
  const old = [{ text: "No proof was saved, so this is recorded as talk only. We rang the water company about the bill. Resident A joined the snooker club in Selly Oak." }], visit = { sources: "", answers: ["We rang the water company about the bill."], earlier: old, today: "We rang the water company about the bill." };
  assert.deepEqual(rmsProblems("No proof was saved, so this is recorded as talk only.", visit), []);
  assert.match(rmsProblems("We rang the water company about the bill.", visit)[0], /same as an earlier note/);
  assert.match(rmsProblems("Resident A joined the snooker club in Selly Oak.", visit)[0], /same as an earlier note/);
  assert.match(rmsProblems("We looked at the free one-day course together.", { ...facts, earlier: [{ text: "We looked at the free one-day course together." }] })[0], /same as an earlier note/);
  // A quote the worker typed in What we did is typed, not made up; one nobody typed is still caught.
  const typed = typedWords({ words: "I'm ok", summary: 'Rang the council. He said "they never ring back" so we waited on hold.' });
  assert.deepEqual(rmsProblems('Resident A said: "they never ring back"', { ...facts, answers: typed }), []);
  assert.match(rmsProblems('Resident A said: "I hate the council"', { ...facts, answers: typed })[0], /not in what the resident said/);
  // A short weekday from the agreed next-step date (2026-12-17 is a Thursday) is not a new fact; a wrong one is.
  const steps = { answers: [], sources: "SESSION DATE: 2026-12-15\nAGREED NEXT STEPS: Ring the bank by 2026-12-17, Jo" };
  assert.deepEqual(rmsProblems("Next step: ring the bank on Thu 17 Dec.", steps), []);
  assert.match(rmsProblems("Next step: ring the bank on Fri 17 Dec.", steps)[0], /The note says "Fri"/);
});

test("suggested next steps: an unconfirmed suggestion blocks signing; accepted ones count as agreed", () => {
  const sources = "Helped Alex fill in the PIP form. Outcome: form posted on 14 Dec.";
  const sug = checkSuggestions([
    { text: "Chase the PIP form", due: "2026-12-14", who: "Jo", whoKind: "worker", basis: "form posted on 14 Dec" },
    { text: "Book a food bank slot", due: "2026-12-20", who: "Jo", whoKind: "agency", basis: "food bank" }, // not said this session: dropped
    { text: "Call the PIP line", due: "2026-12-21", who: "Alex", whoKind: "resident", basis: "PIP form" }, // date not given: replaced
  ], { sources, nextSession: "2026-12-17" });
  assert.equal(sug.length, 2);
  assert.deepEqual([sug[0].due, sug[0].dateSuggested], ["2026-12-14", false]);
  assert.deepEqual([sug[1].due, sug[1].dateSuggested], ["2026-12-17", true]);
  const draft = { input: { nextSteps: [], summary: "word ".repeat(50) }, note: { rmsDetails: "word ".repeat(350) }, suggested: sug };
  assert.match(signProblem(draft), /Answer each suggested next step first \(2 waiting\)/);
  sug[0].status = "accepted"; sug[1].status = "removed";
  assert.equal(signProblem(draft), "");
  assert.deepEqual(agreedSteps(draft), [{ text: "Chase the PIP form", due: "2026-12-14", who: "Jo" }]);
  sug[0].status = "removed";
  assert.match(signProblem(draft), /Add a next step/);
});

test("timing: same day on time, next day within 48h labelled, then late entry only", () => {
  const start = Date.parse("2026-12-09T16:00:00Z");
  assert.equal(canWriteNote("2026-12-09T16:00:00Z", start + 47 * 36e5), true);
  assert.equal(canWriteNote("2026-12-09T16:00:00Z", start + 49 * 36e5), false);
  assert.equal(writtenLabel(0), "Written on the day");
  assert.equal(writtenLabel(1), "Written 1 day after the session");
  assert.equal(TIMING.reminderAt, "17:30");
  assert.equal(pastReminder(new Date(2026, 11, 10, 17, 29)), false);
  assert.equal(pastReminder(new Date(2026, 11, 10, 17, 30)), true);
  const r = { risks: [], proofs: [], notes: [{ id: "a", date: "2026-12-09", created: "2026-12-10", text: "x" }, { id: "b", date: "2026-12-10", created: "2026-12-10", text: "y" }] };
  assert.deepEqual(sessions(r).map((s) => [s.onTheDay, s.late]), [[false, true], [true, false]]);
});

test("minimum words: counter maths and signing blocked until met", () => {
  assert.equal(wordCount('Paid £12 - rent; GP  don\'t "ok"'), 6); // a lone dash is not a word
  assert.equal(wordCount(""), 0);
  assert.equal(wordsLeft("one two three", 5), 2);
  assert.equal(wordsLeft("word ".repeat(60), 50), 0);
  assert.deepEqual([SESSION_RULES.minWordsDid, SESSION_RULES.minWordsDetails, SESSION_RULES.aimWordsDetails, SESSION_RULES.maxWordsDetails], [50, 200, 350, 400]);
  const step = [{ text: "Check rent", due: "2026-12-17", who: "Jo" }];
  const draft = { input: { nextSteps: step, summary: "word ".repeat(32) }, note: { rmsDetails: "word ".repeat(350) } };
  assert.equal(signProblem(draft), "Add a bit more about what you did (18 more words).");
  draft.input.summary += "word ".repeat(18);
  assert.equal(signProblem(draft), "");
  draft.note.rmsDetails = "word ".repeat(199);
  assert.match(signProblem(draft), /full note needs 1 more word\./);
});

test("minimum words: Elaborate's words never count towards the worker's own 50", () => {
  const i = { summary: "word ".repeat(60), aiAddedWords: 25 }; // 35 typed, 25 added by Elaborate
  assert.equal(ownWords(i), 35);
  assert.equal(sessionLeft(i).find((x) => x.key === "didWords").ask, "Add 15 more words of your own to What you did.");
  const draft = { input: { ...i, nextSteps: [{ text: "Check rent", due: "2026-12-17", who: "Jo" }] }, note: { rmsDetails: "word ".repeat(400) } };
  assert.equal(signProblem(draft), "Add a bit more about what you did (15 more words).");
  draft.input.aiAddedWords = 0;
  assert.equal(signProblem(draft), "");
});

test("full note short of facts: questions back to the worker, none already answered", () => {
  const i = { summary: "Rang the council.", outcome: "", residentDid: "", barriers: "" };
  assert.deepEqual(gapQuestions(i, "Robin"), ["What did Robin do themselves?", "What came out of it? Say it so it can be checked: a date, a reference or what was sent.", "Did anything get in the way, or make it easier?"]);
  const answered = gapQuestions({ ...i, gapAnswers: [{ q: "What did Robin do themselves?", a: "Read the letter out" }] }, "Robin");
  assert.ok(!answered.includes("What did Robin do themselves?") && answered.length === 3);
});

test("pickers: next session on the usual day, end time from length, 48-hour cut-off", () => {
  // Thursdays: 2026-11-26, 12-03, 12-10 are Thursdays. From Thu 10 Dec the next session is Thu 17 Dec.
  assert.equal(nextSessionDate(["2026-11-26", "2026-12-03", "2026-12-10"], "2026-12-10"), "2026-12-17");
  assert.equal(nextSessionDate(["2026-12-01", "2026-12-08"], "2026-12-10"), "2026-12-15"); // Tuesdays → next Tuesday
  assert.equal(nextSessionDate([], "2026-12-10"), "2026-12-17"); // no history: a week on
  assert.equal(nextSessionDate(["2026-11-27", "2026-12-04"], "2026-12-10"), "2026-12-18"); // Fridays, seen Thu → Fri next week, not tomorrow
  assert.equal(endTime("10:00", 45), "10:45");
  assert.equal(endTime("23:30", 60), "00:30");
  assert.equal(whenWords("2026-12-10", "10:00", 45), "Thu 10 Dec 2026, 10:00–10:45 (45 min)");
  const now = new Date(2026, 11, 10, 18, 0);
  assert.equal(sessionDateProblem("2026-12-11", "", now), "future");
  assert.equal(sessionDateProblem("2026-12-10", "", now), "");
  assert.equal(sessionDateProblem("2026-12-08", "", now), ""); // 8 Dec late evening is within 48 hours of 10 Dec 18:00
  assert.equal(sessionDateProblem("2026-12-08", "17:00", now), "late"); // 49 hours ago
  assert.equal(sessionDateProblem("2026-12-07", "", now), "late");
  assert.equal(roundTo5(new Date(2026, 11, 10, 10, 2)), "10:00");
  assert.equal(roundTo5(new Date(2026, 11, 10, 10, 58)), "11:00");
  assert.deepEqual(prefTimes("Mornings work best."), [{ label: "Morning 10:00", time: "10:00" }]);
  assert.equal(calendarFlags({ moveIn: "2026-11-02", deadline: "2027-01-15" }).get("2027-02-02"), "3-month review");
});
test("lastContact ignores missed visits and the order notes were saved in", () => {
  const later = { ...r, notes: [r.notes[2], r.notes[0], { id: "t-3", date: "2026-12-01", worker: "Jo", contact: "Missed", text: "Missed visit." }] };
  assert.equal(lastContact(later), "2026-11-20");
  assert.equal(sinceContact(later, "2026-12-10"), 20);
  assert.equal(groupFor(later, "2026-12-10"), "attention"); // a recent missed visit is not contact
  assert.equal(sinceContact({ ...r, notes: [] }, "2026-12-10"), null);
  assert.equal(notSeenForAWeek({ ...r, notes: [] }, "2026-12-10"), true); // never seen
  assert.equal(notSeenForAWeek(r, "2026-11-27"), false); // exactly 7 days: due today, not over a week
});

test("contactCounts: missed visits are not meetings, video counts as a meeting", () => {
  const v = { ...r, notes: [...r.notes, { id: "t-4", date: "2026-11-21", worker: "Jo", contact: "Video call", text: "Check-in." }] };
  assert.deepEqual(contactCounts(v, "2026-11-01", "2026-11-30"), { meet: 2, calls: 1, missed: 1 });
});

test("workerStats: expected is one per full week since move-in, per resident", () => {
  const fresh = { ...r, id: "n", name: "New Person", moveIn: "2026-12-04", notes: [] }; // 6 days in: none expected yet
  const [w] = workerStats([r, fresh], "2026-12-10");
  assert.deepEqual(w.each, [{ name: "Test Person", expected: 5, done: 2 }, { name: "New Person", expected: 0, done: 0 }]);
  assert.equal(w.expected, 5); // 2 Nov to 10 Dec = 38 days = 5 full weeks
  assert.equal(w.done, 2); // the missed visit does not count
});

test("shortDate reads like Thu 26 Nov", () => assert.equal(shortDate("2026-11-26"), "Thu 26 Nov"));

import { complianceChecklist, complianceGap, ownWords, gapQuestions, sessionLeft } from "./public/timeline.js";
test("compliance checklist: required items, then the safeguarding line, then all clear", () => {
  const full = { start: "10:00", duration: "45 minutes", location: "Resident's room", present: "Alex and Jo", presented: ["Settled"], safeguarding: "none", risks: ["Money"], summary: "Budget", timeOn: [{ what: "Budget", mins: 30 }], residentDid: "Wrote the list", words: "Good", outcome: "Budget done", proof: "photo", barriers: "None" };
  assert.equal(complianceGap(full), undefined);
  assert.equal(complianceGap({ ...full, safeguarding: "" }).key, "safeguarding");
  assert.match(complianceGap({ ...full, safeguarding: "concern" }).ask, /what the safeguarding concern is/);
  assert.equal(complianceGap({ ...full, timeOn: [{ what: "Budget", mins: 0 }] }).key, "time");
  const list = complianceChecklist({ ...full, proof: "" }, [{ text: "Call GP", due: "2026-12-17", who: "Jo" }]);
  assert.equal(list.find((x) => x.key === "proof").ok, false); // a gap, but not one that blocks
  assert.equal(list.find((x) => x.key === "next").ok, true);
});

test("sessionLeft: everything still needed to sign, in page order, while writing", async () => {

  const steps = [{ text: "Call GP", due: "2026-12-17", who: "Jo" }];
  const full = { date: "2026-12-12", start: "10:00", duration: "45 minutes", location: "Room", present: "Alex and Jo", presented: ["Settled"], home: "Clean and tidy", safeguarding: "none", risks: ["Money"], goals: ["Maintain tenancy"],
    summary: "word ".repeat(SESSION_RULES.minWordsDid), timeOn: [{ what: "Money", mins: 45 }], residentDid: "Rang the council themselves and gave their reference number", words: "Good" };
  const now = new Date(2026, 11, 12, 12);
  assert.deepEqual(sessionLeft(full, steps, { goalsNeeded: true, now }), []);
  assert.deepEqual(sessionLeft({ ...full, duration: "" }, steps, { now }).map((x) => x.ask), ["Add the length."]);
  assert.deepEqual(sessionLeft({ ...full, goals: [], home: "", summary: "Budget sheet" }, [], { goalsNeeded: true, now }).map((x) => x.key), ["home", "goal", "didWords", "next"]);
  assert.deepEqual(sessionLeft({ ...full, goals: [] }, steps, { now }), []); // no goals on file: nothing to tick
  assert.equal(sessionLeft(full, [{ text: "Call GP", due: "", who: "Jo" }], { now })[0].ask, 'Next step "Call GP" needs a date.');
  assert.equal(sessionLeft({ ...full, date: "2026-12-09" }, steps, { now })[0].key, "date"); // over 48 hours: late entry
});

test("short labelled visit facts are not counted as copied", async () => {
  const { repeatedSentence } = await import("./public/timeline.js");
  assert.equal(repeatedSentence("Alex presented as: settled. Time was spent as follows: Money and rent (30 minutes).", [{ text: "Alex presented as: settled. Time was spent as follows: Money and rent (30 minutes)." }]), "");
  assert.equal(repeatedSentence("Who was there: Robin and Jo Bloggs. Something new today.", [{ text: "Who was there: Robin and Jo Bloggs." }]), "");
  assert.match(repeatedSentence("We looked at the free one-day course together.", [{ text: "We looked at the free one-day course together." }]), /course/);
});

test("a risk plan more than 12 months old is flagged on the file, for the manager (High) and in the audit", async () => {
  const { checkFile } = await import("./audit.js");
  const { itemsFor } = await import("./public/oversight.js");
  const r = { id: "p1", name: "Pat Test", moveIn: "2025-06-01", worker: "Jo", property: "1 Road", notes: [], proofs: [],
    risks: [{ name: "Money", score: 6, plan: "2025-11-01" }, { name: "Health", score: 6, plan: "2026-03-01" }] };
  const a = alerts(r, "2026-12-10").filter((x) => x.kind === "Risk plan out of date");
  assert.deepEqual(a.map((x) => x.risk), ["Money"]);
  assert.equal(itemsFor(r, "2026-12-10").find((x) => x.kind === "Risk plan out of date").level, 1);
  const f = checkFile(r, [], [], { today: "2026-12-10" }).findings.filter((x) => x.code === "oldPlan");
  assert.equal(f.length, 1);
  assert.equal(f[0].severity, "High");
});

test("the same outcome marked achieved 3+ times is flagged as likely recycled, with the dates", async () => {
  const { recycledOutcomes } = await import("./public/timeline.js");
  const n = (date, outcomeText, outcomeStatus = "Outcome achieved") => ({ id: date, date, outcomeText, outcomeStatus, text: "x" });
  const notes = [n("2026-11-02", "Budget sheet completed for the month."), n("2026-11-09", "budget sheet completed for the month"), n("2026-11-16", "Budget sheet completed for this month!"),
    n("2026-11-23", "Budget sheet completed for the month.", "In progress"), n("2026-11-30", "Registered with the GP")];
  const g = recycledOutcomes(notes);
  assert.equal(g.length, 1);
  assert.deepEqual(g[0].dates, ["2026-11-02", "2026-11-09", "2026-11-16"]);
  assert.equal(recycledOutcomes(notes.slice(0, 2)).length, 0);
  const a = alerts({ moveIn: "2026-11-01", notes, risks: [], proofs: [] }, "2026-12-01").find((x) => x.kind === "Likely copied or recycled outcome");
  assert.match(a.text, /3 times/);
});

test("Get ready: a short handover from the last note, old or new", async () => {
  const { handoverLines } = await import("./public/timeline.js");
  const fresh = { summary: "Went through the budget together. Then rang the council.", outcomeText: "Payment plan agreed", words: "I feel calmer", presented: ["Settled", "Tired"], safeguarding: "concern", safeguardingNote: "Unpaid debt to a neighbour", text: "" };
  assert.deepEqual(handoverLines(fresh, { concerns: [{ text: "Mood low at weekends" }] }), { did: "Went through the budget together.", came: "Payment plan agreed", said: "I feel calmer", seemed: "settled, tired",
    worries: ["Safeguarding: Unpaid debt to a neighbour", "Mood low at weekends"] });
  const old = handoverLines({ title: "", text: 'Checked the rent account. Alex presented as: settled. Alex said: "it is all written down".' });
  assert.deepEqual([old.did, old.said, old.seemed, old.came, old.worries], ["Checked the rent account.", "it is all written down", "settled", "", []]);
  assert.equal(handoverLines({ text: "", words: ['"From a sessions row"'] }).said, "From a sessions row");
  const mock = handoverLines({ title: "Form sent", outcomeText: "Form sent", text: "On 12 Dec, Robin and Jo met. During the session we looked at the course together. As a result: Form sent." });
  assert.deepEqual([mock.did, mock.came], ["We looked at the course together.", "Form sent"]);
  assert.equal(handoverLines({ title: "Form sent", outcomeText: "Form sent", text: "Form sent." }).did, ""); // never the same line twice
  assert.equal(handoverLines({ text: "Goal / risk: Money (risk score 4); Keep the tenancy What we did: [Mock] Looked at the certificate together. Next part." }).did, "Looked at the certificate together.");
  assert.equal(handoverLines(undefined), null);
});

test("Get ready: last time's next steps are asked first, five questions at most", async () => {
  const { readyQuestions } = await import("./public/timeline.js");
  const qs = [{ text: "Last time you were going to ring the GP. How did that go?" }, { text: "How is money?" }, { text: "How is your mood?" }, { text: "Q4" }, { text: "Q5" }];
  const out = readyQuestions([{ text: "Ring the GP", who: "Sam" }, { text: "Bring the letter" }], qs, 5, "Sam").map((q) => q.text);
  assert.deepEqual(out, ["Last time you were going to ring the GP. How did that go?", "Last time we agreed to bring the letter. How did that go?", "How is money?", "How is your mood?", "Q4"]);
  assert.deepEqual(readyQuestions([], qs.slice(1, 3)).map((q) => q.text), ["How is money?", "How is your mood?"]); // first visit: the prepared questions
});

test("quarterScores: averages this quarter's scored sessions only", async () => {
  const { quarterScores } = await import("./public/timeline.js");
  const note = (date, score, rag) => ({ date, created: date, text: "Session.", worker: "Jo", how: "In Person", score, rag });
  const r = { name: "T", moveIn: "2026-06-01", risks: [], proofs: [], notes: [note("2026-08-20", 20, "GREEN"), note("2026-09-05", 16, "GREEN"), note("2026-10-01", 9, "RED"), note("2026-10-02", null, null)] };
  const q = quarterScores(r, "2026-10-10");
  assert.equal(q.q, 2);
  assert.equal(q.n, 2);
  assert.equal(q.avg, 12.5);
  assert.equal(q.red, 1);
});

test("wellbeing checks: flagged when fewer than 3 in the last 7 days", async () => {
  const { alerts } = await import("./public/timeline.js");
  const wb = (date) => ({ date, created: date, text: "Welfare check.", worker: "Jo", supportType: "Welfare Check" });
  const r = (dates) => ({ name: "T", moveIn: "2026-10-01", risks: [], proofs: [], notes: dates.map(wb) });
  assert.match(alerts(r(["2026-12-10"]), "2026-12-12").find((a) => a.kind === "Welfare checks due").text, /1 of 3/);
  assert.ok(!alerts(r(["2026-12-07", "2026-12-09", "2026-12-11"]), "2026-12-12").some((a) => a.kind === "Welfare checks due"));
});

test("minutes on activities can't add up to more than the session", () => {
  const i = { duration: "20 minutes", timeOn: [{ mins: 45 }] };
  assert.ok(sessionLeft(i).some((x) => x.key === "timeTotal" && /45.*20 minutes/.test(x.ask)));
  assert.ok(!sessionLeft({ duration: "50", timeOn: [{ mins: 30 }, { mins: 20 }] }).some((x) => x.key === "timeTotal"));
});

test("the worker's \"told [manager] at [time]\" line is kept in the note when the writer drops it", () => {
  const sgNote = "Bruise on his arm. Told Sam Patel (team manager) by phone at 15:10. He is at his sister's tonight.";
  const dropped = keepTold({ sections: [{ heading: "About the visit", text: "A concern was raised about a bruise." }], rmsDetails: "A concern was raised." }, sgNote);
  assert.match(dropped.sections[0].text, /Told Sam Patel \(team manager\) by phone at 15:10\./);
  assert.match(dropped.rmsDetails, /Safeguarding: Told Sam Patel/);
  const kept = { sections: [{ heading: "Safeguarding", text: "Told Sam Patel (team manager) by phone at 15:10." }], rmsDetails: "x told sam patel (team manager) by phone at 15:10 y" };
  assert.deepEqual(keepTold(structuredClone(kept), sgNote), kept); // already there: nothing added twice
  const none = { sections: [{ heading: "About the visit", text: "a" }], rmsDetails: "a" };
  assert.deepEqual(keepTold(structuredClone(none), "Bruise on his arm."), none); // nobody told yet: nothing made up
});

test("the full note counts real words only: no headings, dates or times", async () => {
  const { noteWordCount } = await import("./public/timeline.js");
  assert.equal(noteWordCount("About the visit: We met at 15:20 on Wed 16 Dec 2026 at the office."), 7, "counts: We met at on at the office");
  assert.equal(noteWordCount("Need and goal: Money, score 7.\nWhat came out of it: She may call on 16/12/2026."), 7, "Money, score 7. She may call on");
  assert.equal(noteWordCount("We did 2 forms and she will march to the bank."), 11, "plain numbers and words that look like months still count");
});

test("bank holidays in England, with the days off for ones that fall on a weekend", async () => {
  const { bankHoliday } = await import("./public/timeline.js");
  for (const d of ["2026-04-03", "2026-04-06", "2026-05-04", "2026-05-25", "2026-08-31", "2026-12-25", "2026-12-28", "2027-03-29", "2027-12-27", "2027-12-28", "2028-01-03"]) assert.ok(bankHoliday(d), d);
  for (const d of ["2026-12-24", "2026-12-29", "2026-05-11", "2027-01-04", "2026-08-24", ""]) assert.equal(bankHoliday(d), "", d);
});
