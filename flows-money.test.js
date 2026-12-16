// The money tools (public/flows/debts, benefit-check, money-stopped, arrears, warning): what goes in the note is exactly
// what was tapped or typed, referrals stay drafted, only Services directory names, no real amounts or rates as fact.
import test from "node:test";
import assert from "node:assert/strict";
import { MORE_FLOWS } from "./public/flows/index.js";
import { takeAction } from "./public/flows/kit.js";
import { pence, gbp } from "./public/flows/debts.js";
import { toAsk } from "./public/flows/benefit-check.js";
import { payPlan } from "./public/flows/arrears.js";
import { daysTo } from "./public/flows/warning.js";

const F = Object.fromEntries(MORE_FLOWS.map((f) => [f.id, f]));
const services = [{ id: "ca", name: "Oakfield Advice", topics: ["money", "benefits", "housing"], refer: ["worker"] }, { id: "fp", name: "Elm Pantry", topics: ["food"] }, { id: "mh", name: "Calm Line", topics: ["mental"] }];
const ctx = (extra = {}) => ({ save() {}, addAction() {}, esc: (s) => s, first: "Jordan", me: "Sam", services, ...extra });
const fakeRoot = (vals) => ({ querySelector: (sel) => (sel.startsWith("#") && sel.slice(1) in vals ? { value: vals[sel.slice(1)] } : null) });
const tap = (f, s, k, v = "", vals = {}, c = ctx()) => f.on(k, v, s, c, { value: v }, fakeRoot(vals));
const action = (s, c, id, kind, what) => takeAction({ querySelector: (sel) => sel === `[data-action="${id}"]` ? {
  dataset: { kind }, querySelector: (q) => (q === `#${id}-what` ? { value: what } : q === `#${id}-when` ? { value: "2026-12-20" } : q.includes(`${id}-who`) ? { dataset: { v: "both" } } : null) } : null }, s, c, id);
const texts = (f, s) => f.lines(s).map((l) => l.text);

test("the five money tools are registered and none is private", () => {
  for (const id of ["debts", "benefit-check", "money-stopped", "arrears", "warning"]) { assert.ok(F[id], id); assert.ok(!F[id].private, id); }
  assert.ok(F.debts.words.test("Rent arrears and a catalogue debt"));
  assert.ok(F.warning.words.test("Got a notice to leave"));
  assert.ok(F["money-stopped"].words.test("UC sanction, no money"));
  assert.equal(pence("£1,200.5"), 120050); assert.equal(pence("-3"), null); assert.equal(gbp(120050), "£1,200.50"); assert.equal(gbp(30000), "£300");
});

test("What do I owe? sorts debts into piles and picks three first", () => {
  const f = F.debts, s = f.init();
  assert.match(String(tap(f, s, "add", "", { "dt-to": "Valor", "dt-amount": "300" })), /Tap what the debt is for/);
  tap(f, s, "newtype", "rent"); tap(f, s, "add", "", { "dt-to": "Valor", "dt-amount": "300" });
  tap(f, s, "newtype", "credit"); tap(f, s, "add", "", { "dt-to": "", "dt-amount": "" });
  tap(f, s, "newtype", "loan"); assert.match(String(tap(f, s, "add", "", { "dt-amount": "lots" })), /Type the amount/);
  assert.match(String(tap(f, s, "add", "", { "dt-to": "acct 12345678" })), /leave out long numbers/);
  const [rent, card] = s.debts;
  tap(f, s, "chk", rent.id); tap(f, s, `pile:${rent.id}`, "first"); tap(f, s, "top", rent.id);
  assert.equal(f.nextUp(s), "Put credit card or catalogue on a pile.");
  assert.deepEqual(texts(f, s), ["Must pay first: rent to Valor (about £300, checked on a letter).", "Not on a pile yet: credit card or catalogue (amount not known).", "To sort first, in this order: 1. rent to Valor."]);
  tap(f, s, `pile:${card.id}`, "wait");
  assert.match(texts(f, s)[1], /^Can wait: credit card or catalogue/);
  for (const id of ["a", "b", "c"]) s.top.push(id);
  assert.match(String(tap(f, s, "top", card.id)), /Three at most/);
  // Debt advice only from the directory, and only drafted.
  const html = f.view(s, ctx());
  assert.match(html, /Oakfield Advice/); assert.doesNotMatch(html, /Elm Pantry|Calm Line/); assert.match(html, /data-kind="referral"/);
  assert.match(html, /What goes in the note/);
});

test("Am I getting what I'm owed? lists benefits to ask about, never a decision or an amount", () => {
  const f = F["benefit-check"], s = f.init();
  tap(f, s, "ans:work", "no"); tap(f, s, "ans:health", "yes"); tap(f, s, "ans:rent", "yes"); tap(f, s, "ans:kids", "no");
  tap(f, s, "gets", "Housing Benefit");
  assert.deepEqual(toAsk(s).map(([n]) => n), ["Universal Credit", "PIP", "Extra Universal Credit for health"]);
  tap(f, s, "gets", "Nothing yet"); assert.deepEqual(s.gets, ["Nothing yet"]);
  tap(f, s, "gets", "Housing Benefit"); assert.deepEqual(s.gets, ["Housing Benefit"]);
  tap(f, s, "help", "adviser");
  const html = f.view(s, ctx());
  assert.match(html, /not a decision/); assert.match(html, /check current rates/); assert.doesNotMatch(html, /£\d/, "no amounts or rates");
  assert.match(html, /data-kind="referral"/); assert.match(html, /Oakfield Advice/);
  assert.deepEqual(texts(f, s), ["Benefit check answers: work: no; health: yes; rent: yes; children: no.", "Gets now: Housing Benefit.",
    "To ask an adviser about (a list to check, not a decision): Universal Credit, PIP and Extra Universal Credit for health.", "Help to check: an advice service."]);
  const got = [], c = ctx({ addAction: (a) => got.push(a) });
  action(s, c, "act-ben", "referral", "Benefits check with Oakfield Advice");
  assert.equal(got[0].status, "drafted");
  assert.match(texts(f, s).at(-1), /drafted, not done until the worker confirms it/);
});

test("My money stopped puts food first, keeps the order, and only states a checked date", () => {
  const f = F["money-stopped"], s = f.init();
  assert.equal(f.nextUp(s), "Check there is food and gas or electric for today.");
  tap(f, s, "food", "no");
  assert.deepEqual(s.steps, ["food"]);
  assert.match(f.view(s, ctx()), /Elm Pantry/);
  tap(f, s, "which", "Universal Credit"); tap(f, s, "ms-since", "2026-12-07");
  tap(f, s, "ev", "The money just didn't come"); tap(f, s, "ev", "I got a letter"); tap(f, s, "up", "1");
  assert.deepEqual(s.events, ["I got a letter", "The money just didn't come"]);
  tap(f, s, "ms-words", "They said I missed a call but my phone was off");
  tap(f, s, "letter", "yes"); tap(f, s, "ms-reply", "2027-01-07");
  assert.match(texts(f, s).find((t) => t.startsWith("Letter")), /date not checked on the letter yet/);
  tap(f, s, "checked");
  tap(f, s, "step", "again");
  assert.deepEqual(texts(f, s), [
    "Food and gas or electric for today: has none.",
    "Money that stopped: Universal Credit (from Mon 7 Dec).",
    "What happened, in their order: got a letter, then the money just didn't come.",
    "In their words: \"They said I missed a call but my phone was off\".",
    "Letter about it: yes; reply by Thu 7 Jan (checked on the letter).",
    "Next steps chosen: get food for today and ask for the decision to be looked at again."]);
  assert.match(f.view(s, ctx()), /data-action="act-food" data-kind="referral"/, "no place picked yet: a referral to draft");
  tap(f, s, "svc:food", "fp");
  const html = f.view(s, ctx());
  assert.match(html, /data-action="act-again" data-kind="application"/); assert.match(html, /data-action="act-food" data-kind="contact"/);
});

test("Pay back rent I owe works out the clear-by date from the slider", () => {
  assert.deepEqual(payPlan(30000, 500, "2026-12-21"), { n: 60, last: "2028-02-07", lastP: 500 });
  assert.deepEqual(payPlan(1000, 300, "2026-12-21"), { n: 4, last: "2027-01-11", lastP: 100 });
  assert.equal(payPlan(0, 500, "2026-12-21"), null);
  const f = F.arrears, s = f.init();
  assert.match(f.view(s, ctx()), /Example only, not your figures/);
  tap(f, s, "ben", "notyet");
  tap(f, s, "ar-owed", "300"); tap(f, s, "ar-start", "2026-12-21"); tap(f, s, "ar-weekly", "1000"); tap(f, s, "ar-left", "£8");
  assert.equal(s.owed, "£300");
  tap(f, s, "ar-weekly", "999999"); assert.equal(s.weekly, 5000); tap(f, s, "ar-weekly", "1000");
  const html = f.view(s, ctx());
  assert.match(html, /type="range"/); assert.match(html, /aria-valuetext="£10 a week"/); assert.match(html, /more than the £8/); assert.match(html, /data-kind="contact"/);
  assert.deepEqual(texts(f, s), ["Benefits checked first: not checked yet.", "Rent owed: £300 (not checked on a rent statement yet).",
    "Plan they chose: £10 a week from Mon 21 Dec 2026; 30 payments, cleared by Mon 12 Jul 2027.", "Money left each week after bills (their figure): £8. The plan is more than that."]);
  assert.match(String(tap(f, s, "ar-owed", "lots", {}, ctx())), /Type the amount/);
  assert.equal(s.owed, "£300", "a bad amount is never kept");
});

test("What does this warning mean? lights the kind of letter and keeps their words exactly", () => {
  const f = F.warning, s = f.init();
  tap(f, s, "kind", "notice");
  assert.match(f.view(s, ctx()), /pill RED/); assert.match(f.view(s, ctx()), /not about you/);
  tap(f, s, "wn-got", "2026-12-14"); tap(f, s, "wn-by", "2027-01-08");
  tap(f, s, "step", "housing"); tap(f, s, "step", "side"); tap(f, s, "step", "show");
  assert.deepEqual(s.steps, ["show", "housing", "side"]);
  tap(f, s, "wn-side", "The noise was from next door, not me");
  assert.deepEqual(texts(f, s), ["Kind of letter: notice to leave (red: urgent).", "Received Mon 14 Dec; act by Fri 8 Jan (date not checked on the letter yet).",
    "Next steps chosen: show the letter to the worker today, get housing advice and write down their side of what happened.",
    "Their side, in their words: \"The noise was from next door, not me\"."]);
  tap(f, s, "kind", "breach");
  assert.match(texts(f, s)[0], /says they broke a rule in their licence or tenancy \(amber: act soon\)/);
  assert.equal(daysTo("2027-01-08", "2026-12-16"), 23);
  assert.match(f.view(s, ctx()), /data-kind="referral"/);
  assert.match(String(tap(f, s, "wn-side", "My ref is 12345678")), /leave out long numbers/);
  assert.equal(s.side, "The noise was from next door, not me");
});
