// Page-aware help (public/pagectx.js): the page context, guide matching, the answer lines and the "Need a hand?" rule.
import test from "node:test";
import assert from "node:assert/strict";
import { pageContext, cleanPage, helpLines, nudgeDue, NUDGE_MS, coachHint, missingBox, pageLabel, canTarget, planApply, asstAuto, asstBig, aiButtonFor, promptFacts } from "./public/pagectx.js";
import { matchGuide } from "./public/help.js";

test("pageContext: a session step gives its name, Why / What to do, boxes and what is left, with no resident's name", () => {
  const p = pageContext({ hash: "#/session/alex/say", state: { step: "say", filled: [], empty: ["The resident's own words"], left: [{ ask: "Add what they said, in their words.", step: "say", box: "words" }] } });
  assert.equal(p.page, "session");
  assert.equal(p.stepName, "What did they say?");
  assert.match(p.why, /own words/);
  assert.match(p.todo, /word for word in quotes/);
  assert.deepEqual(p.empty, ["The resident's own words"]);
  assert.deepEqual(missingBox(p), { ask: "Add what they said, in their words.", step: "say", box: "words" });
  assert.ok(!JSON.stringify(p).includes("alex") && !JSON.stringify(p).includes("{name}"));
});

test("pageContext: this step's missing items come first, so a long list never hides them", () => {
  const left = [...Array(8)].map((_, i) => ({ ask: `Other ${i}`, step: "check" })).concat({ ask: "Add what they said, in their words.", step: "say", box: "words" });
  const p = pageContext({ hash: "#/session/alex/say", state: { step: "say", left } });
  assert.equal(p.left.length, 6);
  assert.equal(p.left[0].box, "words");
  assert.match(helpLines({ page: p }).join(" "), /Still missing: Add what they said/);
});

test("'Why can't I sign?' in a session: two things to do and how many more, never a list that looks complete", () => {
  const left = [...Array(10)].map((_, i) => ({ ask: `Thing ${i}.`, step: "check" }));
  const p = cleanPage(pageContext({ hash: "#/session/alex/check", state: { step: "check", left } }));
  assert.equal(p.leftCount, 10);
  assert.deepEqual(helpLines({ topic: "sign", page: p }), ["You can't sign yet. Still to do:", "Thing 0.", "Thing 1.", '…and 8 more in "Left before you can sign".']);
});

test("pageContext: Check and sign says Approve is blocked and why; the RAG and fix count go too", () => {
  const p = pageContext({ hash: "#/check/alex", state: { step: "sign", rag: "RED", fixes: 2, blocked: [{ button: "Approve and sign", why: ["Fix the RED items in the list at the top.", "Tick to say you have read the note and it is accurate."] }] } });
  assert.equal(p.name, "Check and sign");
  assert.equal(p.rag, "RED");
  assert.equal(p.fixes, 2);
  assert.equal(p.blocked[0].why.length, 2);
  const lines = helpLines({ topic: "sign", page: p, draft: { rag: "RED", score: 8, must: ["No proof saved"], signProblem: "" } });
  assert.ok(lines.length >= 2 && lines.length <= 4, lines.join("\n"));
  assert.match(lines.join(" "), /RED \(8\/20\)/);
});

test("pageContext: a page with no session step gets its name and one line on what it is for", () => {
  const p = pageContext({ hash: "#/today" });
  assert.deepEqual(p, { page: "today", name: "Today", about: "Who to see today, drafts you have started, and what needs your attention." });
  assert.equal(pageLabel(p), "Today");
  assert.match(helpLines({ page: p })[0], /^This page: Who to see today/);
});

test("cleanPage: unknown pages and steps are dropped, strings are cut, box ids must be safe", () => {
  const p = cleanPage({ page: "nope", step: "evil", left: [{ ask: "x".repeat(500), step: "say", box: "a\"]; alert(1)" }], rag: "PURPLE", blocked: "no" });
  assert.equal(p.page, "");
  assert.equal(p.step, undefined);
  assert.equal(p.left[0].ask.length, 140);
  assert.equal(p.left[0].box, undefined);
  assert.equal(p.rag, undefined);
  assert.deepEqual(cleanPage(null), { page: "", name: "" });
});

test("matchGuide: picks the Help guide by its words, only for the reader's role, and none rather than a guess", () => {
  assert.equal(matchGuide("How do I write a late entry?", "worker").title, "Write a late entry");
  assert.equal(matchGuide("how do I record a missed visit", "worker").title, "Record a missed visit");
  assert.equal(matchGuide("How do I add proof with the camera?", "worker").title, "Add proof with the camera");
  assert.equal(matchGuide("How do I see the flags?", "rsl").title, "See the flags");
  assert.equal(matchGuide("How do I see the flags?", "worker"), null); // an RSL guide is not shown to a worker
  assert.equal(matchGuide("how do I bake a cake", "worker"), null);
});

test("nudge: about 2 minutes idle or a button refused twice; never while typing, once per step, off when Help tips are off", () => {
  const base = { key: "#/session/alex/say|say", shown: [] };
  assert.equal(nudgeDue({ ...base, idleMs: NUDGE_MS }), true);
  assert.equal(nudgeDue({ ...base, idleMs: NUDGE_MS - 1000 }), false);
  assert.equal(nudgeDue({ ...base, refused: 1 }), false);
  assert.equal(nudgeDue({ ...base, refused: 2 }), true);
  assert.equal(nudgeDue({ ...base, idleMs: NUDGE_MS, typing: true }), false); // never while typing
  assert.equal(nudgeDue({ ...base, refused: 2, typing: true }), false);
  assert.equal(nudgeDue({ ...base, idleMs: NUDGE_MS, shown: [base.key] }), false); // once per step per visit
  assert.equal(nudgeDue({ ...base, key: "#/session/alex/how|how", idleMs: NUDGE_MS, shown: [base.key] }), true); // the next step may get one
  assert.equal(nudgeDue({ ...base, idleMs: NUDGE_MS, on: false }), false); // Help tips off in Settings
});

test("coach: suggests a question for the risk worked on, or last time's agreed step; never anything to fill in", () => {
  const questions = [{ text: "How is the money going?", forRisk: "Finance" }, { text: "Any news on the flat?", forRisk: "Housing" }];
  assert.equal(coachHint({ step: "say", risk: "Housing", questions }), 'You could ask: "Any news on the flat?"');
  assert.equal(coachHint({ step: "say", risk: "Health", questions }), 'You could ask: "How is the money going?"');
  assert.equal(coachHint({ step: "did", carried: [{ text: "Ring the council" }] }), 'Last time you agreed: "Ring the council". Did it happen?');
  assert.match(coachHint({ step: "check", left: [{ ask: "Tick the risk." }] }), /Still missing before you can sign: Tick the risk\./);
  assert.equal(coachHint({ step: "seem" }), "");
});

test("canTarget: the AI may write in a textarea or a plain text box; never read-only, off, a score, or the assistant's own box", () => {
  assert.equal(canTarget({ tag: "TEXTAREA", type: "textarea", id: "sum" }), true);
  assert.equal(canTarget({ tag: "TEXTAREA", type: "textarea", id: "words" }), false); // their words: the worker types them, never the AI
  for (const id of ["evwhat", "lv-ew", "refag"]) assert.equal(canTarget({ tag: "INPUT", type: "text", id }), false); // told or seen, and who a referral went to: only the worker knows
  assert.equal(canTarget({ tag: "INPUT", type: "text", id: "proof" }), true);
  assert.equal(canTarget({ tag: "TEXTAREA", readOnly: true }), false); // a signed note shown in a box
  assert.equal(canTarget({ tag: "TEXTAREA", disabled: true }), false);
  assert.equal(canTarget({ tag: "INPUT", type: "text", name: "riskScore" }), false);
  assert.equal(canTarget({ tag: "INPUT", type: "text", id: "rating-2" }), false);
  for (const type of ["password", "search", "checkbox", "date", "number"]) assert.equal(canTarget({ tag: "INPUT", type }), false, type);
  assert.equal(canTarget({ tag: "TEXTAREA", inAssistant: true }), false);
  assert.equal(canTarget({ tag: "SELECT" }), false);
  assert.equal(canTarget(null), false);
});

test("Apply all on 2 boxes where 1 changed since asking: that one is skipped with a plain reason, the other still applies", () => {
  const edits = [{ j: 0, box: 0, before: "rang HB" }, { j: 1, box: 1, before: "appt booked" }];
  const now = [{ connected: true, value: "rang HB " }, { connected: true, value: "appt booked for Tue" }];
  const plan = planApply(edits, now);
  assert.equal(plan[0].problem, "");
  assert.equal(plan[1].problem, "The box has changed since you asked. Ask again.");
  assert.match(planApply(edits, [now[0], { connected: false, value: "appt booked" }])[1].problem, /no longer on screen/);
  assert.match(planApply(edits, [now[0]])[1].problem, /choose it and ask again/);
});

test("the assistant window: opens by itself on the working pages unless minimised there today, expanded is about half the screen, over the page", () => {
  const day = "2026-12-16";
  for (const page of ["today", "prep", "live", "session", "check"]) assert.equal(asstAuto({ page, today: day }), true, page); // the working pages
  assert.equal(asstAuto({ page: "residents", resident: { id: "robin" }, today: day }), true); // a profile
  assert.equal(asstAuto({ page: "residents", today: day }), false); // the People list
  assert.equal(asstAuto({ page: "settings", today: day }), false);
  assert.equal(asstAuto({ page: "prep", minDay: day, today: day }), false); // minimised there today: stays minimised
  assert.equal(asstAuto({ page: "prep", minDay: "2026-12-15", today: day }), true); // the next day it opens again
  // A phone (under 768px): closed until the person opens it themselves; then their last choice on this device stands.
  assert.equal(asstAuto({ page: "today", today: day, phone: true }), false);
  assert.equal(asstAuto({ page: "today", today: day, phone: true, pref: "open" }), true);
  assert.equal(asstAuto({ page: "today", today: day, phone: true, pref: "closed" }), false);
  assert.equal(asstAuto({ page: "today", today: day, phone: false, pref: "closed" }), true); // a laptop: as before
  // Expanded: about half the screen, 380 to 720px, over the page (it never makes the page narrower)
  assert.equal(asstBig(1280), 640);
  assert.equal(asstBig(2000), 720);
  assert.equal(asstBig(600), 380);
  assert.equal(asstBig(360), 360);
});

test("AI button: on writable boxes of session pages only; the prompt's facts without the instruction words", () => {
  const box = (x) => ({ tag: "TEXTAREA", ...x });
  assert.equal(aiButtonFor({ page: "session", box: box() }), true);
  assert.equal(aiButtonFor({ page: "prep", box: { tag: "INPUT", type: "text" } }), true);
  assert.equal(aiButtonFor({ page: "visit", box: box({ readOnly: true }) }), false); // a signed note
  assert.equal(aiButtonFor({ page: "check", box: box({ disabled: true }) }), false);
  assert.equal(aiButtonFor({ page: "guided", box: { tag: "INPUT", type: "text", name: "score" } }), false);
  assert.equal(aiButtonFor({ page: "session", box: { tag: "INPUT", type: "date" } }), false);
  assert.equal(aiButtonFor({ page: "dashboard", box: box() }), false);
  // In the session: their words, a note, the "said no" reason and Ask answers all get it; a read-only box still doesn't.
  for (const id of ["lv-q", "q0", "q12", "words", "lv-well", "well", "lv-feltw", "rb-change"]) assert.equal(aiButtonFor({ page: id === "q0" ? "prep" : "live", box: box({ id }) }), false, id); // the resident's answers: only what the worker types from what they said
  assert.equal(aiButtonFor({ page: "live", box: { tag: "INPUT", type: "text", id: "lv-why" } }), false); // what happened: the worker's own few words
  assert.equal(aiButtonFor({ page: "live", box: box({ readOnly: true }) }), false);
  assert.equal(cleanPage({ page: "live", guide: { next: "Ring the benefit office", say: "Ask: shall we ring?", n: 2, done: 1, total: 5 } }).guide.next, "Ring the benefit office");
  assert.equal(promptFacts("say we rang the GP and booked for Monday"), "we rang the GP and booked for Monday");
  assert.equal(promptFacts("Please add that he chose the date"), "he chose the date");
  assert.equal(promptFacts("make it shorter"), "");
  assert.equal(promptFacts("Tidy this"), "");
  assert.equal(promptFacts("booked the dentist"), "booked the dentist");
});
