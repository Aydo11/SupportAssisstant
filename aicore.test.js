import test from "node:test";
import assert from "node:assert/strict";
import { patternFlags, boxFlags, checkChange, quotesIn, forRole, cleanWho, keywordSearch, runFilter, digest } from "./public/aicore.js";

const rules = (text, ctx) => patternFlags(text, { today: "2026-12-10", ...ctx }).map((f) => f.rule);

test("everyday warning signs ask one question each, as a tip (no manager alert), and plain notes get none", () => {
  const signs = (t) => patternFlags(t, { today: "2026-12-10", hasProof: true }).filter((f) => f.rule === "warning-sign");
  const note = `Two men came and went; he said "they crash here sometimes". He "lent most of it out" after the back payment. He declined debt advice. ` +
    `This is a lifestyle choice. Room untidy, out-of-date food in the fridge. He missed the last two visits. He went to A&E on Saturday. His eviction notice was served.`;
  const found = signs(note);
  for (const w of ["came and went", "crash here", "lent", "back payment", "declined", "lifestyle choice", "out-of-date food", "missed the last two visits", "A&E", "eviction"])
    assert.ok(found.some((f) => f.match.toLowerCase() === w.toLowerCase()), w);
  assert.ok(found.every((f) => f.type === "tip" && f.reason.startsWith("Worth asking:")));
  assert.match(found.find((f) => f.match === "crash here").reason, /cuckooing/);
  assert.deepEqual(signs("We filled in the housing form together and he posted it."), []);
});

test("pattern flags: safeguarding, talk only, missing proof", () => {
  const f = patternFlags("Alex said he felt unsafe. We discussed money. We booked a GP appointment.", { today: "2026-12-10" });
  assert.deepEqual(f.map((x) => [x.type, x.match]), [["safeguarding", "unsafe"], ["tip", "discussed"], ["compliance", "booked"]]);
  assert.equal(f[0].start, "Alex said he felt ".length);
  assert.ok(!rules("We booked a GP appointment.", { hasProof: true }).includes("missing-proof"));
});

test("pattern flags: other residents, future dates, copied text, 5+ risks", () => {
  assert.ok(rules("Sam Example came by.", { others: ["Sam Example"] }).includes("other-resident"));
  assert.equal(rules("Sam came by.", { others: ["Sam Example"] }).length, 1);
  assert.ok(rules("We met on 2026-12-20.").includes("future-date"));
  assert.ok(rules("We met on 20 Dec.").includes("future-date"));
  assert.ok(!rules("Next step: Thu 17 Dec, check the budget.").includes("future-date"));
  assert.ok(!rules("We met on 3 Dec 2026.").includes("future-date"));
  const previous = [{ date: "2026-12-03", text: "We wrote a weekly budget together and saved a copy. Next step: check it." }];
  assert.ok(rules("Intro. We wrote a weekly budget together and saved a copy.", { previous }).includes("copied"));
  const risks = [{ name: "Money and rent", score: 7 }, { name: "Isolation", score: 4 }];
  const whole = patternFlags("We talked about football.", { today: "2026-12-10", risks, whole: true }).filter((x) => x.start === -1);
  assert.deepEqual(whole.map((x) => x.reason.split(" is")[0]), ["Money and rent"]);
});

test("quote protection: reject a change that alters or invents a resident's quote", () => {
  const sectionText = 'Alex said "it\'s the first time I\'ve seen it all written down". We wrote a budget.';
  const sources = `${sectionText} Typed: rent goes out on Monday.`;
  assert.deepEqual(quotesIn(sectionText), ["it's the first time I've seen it all written down"]);
  assert.equal(checkChange({ sectionText, before: "We wrote a budget.", after: "Alex now has a weekly budget he understands." }, sources).ok, true);
  assert.equal(checkChange({ sectionText, before: '"it\'s the first time I\'ve seen it all written down"', after: '"I finally see it written down"' }, sources).ok, false);
  assert.equal(checkChange({ sectionText, before: 'Alex said "it\'s the first time I\'ve seen it all written down".', after: "Alex was pleased." }, sources).ok, false);
  assert.match(checkChange({ sectionText, before: "We wrote a budget.", after: 'Alex said "thank you".' }, sources).reason, /not in what you typed/);
  assert.match(checkChange({ sectionText, before: "We wrote a budget.", after: "We wrote a budget of £120." }, sources).reason, /number or date \(120\)/);
  assert.equal(checkChange({ sectionText, before: "not there", after: "x" }, sources).ok, false);
});

const data = [
  { id: "alex", name: "Alex Sample", property: "10 Example Street", room: "Room 2", worker: "Jo Bloggs", moveIn: "2026-11-02", risks: [{ name: "Money and rent", score: 7, plan: null }],
    notes: [{ id: "alex-s0", date: "2026-11-12", created: "2026-11-12", worker: "Jo Bloggs", text: "We registered Alex with the GP." }, { id: "alex-s1", date: "2026-11-26", created: "2026-12-01", worker: "Jo Bloggs", text: "Need: money. We listed income." }, { id: "alex-s2", date: "2026-12-03", created: "2026-12-03", worker: "Jo Bloggs", text: "Need: money. Budget written." }],
    proofs: [{ name: "GP registration letter.pdf", date: "2026-11-12" }], flags: [{ id: "f1", noteId: "alex-s2", type: "safeguarding", status: "open", at: "2026-12-09T10:00:00Z", reason: "Felt unsafe", text: "unsafe" }] },
  { id: "sam", name: "Sam Example", property: "10 Example Street", room: "Room 3", worker: "Tom Hart", moveIn: "2026-10-01", risks: [{ name: "Mental health", score: 6, plan: "2026-10-09" }],
    notes: [{ id: "sam-s0", date: "2026-10-09", created: "2026-10-09", worker: "Tom Hart", text: "Need: mental health. Sam said \"short chats help\"." }], proofs: [], flags: [] },
];

test("RSL sees counts and initials only (who sees which tenant: access.test.js)", () => {
  assert.equal(cleanWho({ role: "superuser" }).role, "worker");
  const rsl = forRole(keywordSearch("money", data), cleanWho({ role: "rsl", name: "R" }));
  assert.equal(rsl.anonymised, true);
  assert.deepEqual(rsl.initials, ["AS"]);
  assert.ok(!JSON.stringify(rsl).includes("Alex"));
});

test("search: keyword hits and AI filters run in code", () => {
  assert.equal(keywordSearch("budget", data)[0].noteId, "alex-s2");
  assert.deepEqual(runFilter({ kind: "resident", without: ["GP"] }, data).map((x) => x.residentId), ["sam"]);
  assert.deepEqual(runFilter({ kind: "note", resident: "Alex", words: ["money"], latest: true }, data).map((x) => x.noteId), ["alex-s2"]);
  assert.deepEqual(runFilter({ kind: "note", late: true, from: "2026-12-01", to: "2026-12-31" }, data).map((x) => x.noteId), ["alex-s1"]);
  assert.deepEqual(runFilter({ kind: "flag", flagType: "safeguarding", property: "10 Example Street" }, data).map((x) => x.flagId), ["f1"]);
});

test("digest: risks without plans, gaps, overdue reviews, notes at risk", () => {
  const d = digest(data, "2026-12-10");
  assert.ok(d.risks.some((x) => /Money and rent is 7\/10 with no risk management plan/.test(x.text)));
  assert.ok(d.risks.some((x) => /safeguarding/.test(x.text)));
  assert.ok(d.gaps.some((x) => x.residentId === "sam" && /No contact/.test(x.text)));
  assert.ok(d.audit.some((x) => x.residentId === "alex" && /written late/.test(x.text)));
  assert.ok(!d.reviews.some((x) => x.residentId === "alex"));
});

test("a box never hides a safeguarding word behind everyday warning signs", () => {
  const text = "New friends staying over. He lent them money. He refused help. No food in. He said there was abuse.";
  const shown = boxFlags(patternFlags(text, { today: "2026-12-10" }).filter((f) => ["safeguarding-word", "warning-sign"].includes(f.rule)));
  assert.equal(shown.length, 4);
  assert.equal(shown[0].rule, "safeguarding-word");
  assert.equal(shown[0].match, "abuse");
  // Several safeguarding words all show, even past the cap.
  const many = boxFlags(patternFlags("abuse, assault, threats, knife and scared", {}).filter((f) => f.rule === "safeguarding-word"));
  assert.equal(many.length, 5);
});
