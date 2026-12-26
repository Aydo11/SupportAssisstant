// The extra shared-activity workspaces (public/flows/*.js): the interface, who did what, drafts until the worker confirms,
// no numbers or passwords kept, private flags.
import test from "node:test";
import assert from "node:assert/strict";
import { MORE_FLOWS } from "./public/flows/index.js";
import { clean, takeAction, unsafe } from "./public/flows/kit.js";

const F = Object.fromEntries(MORE_FLOWS.map((f) => [f.id, f]));
const ctx = (extra = {}) => ({ save() {}, addAction() {}, esc: (s) => s, first: "Jordan", me: "Sam", services: [], ...extra });
// A stand-in for the workspace root: inputs by id, for the handlers that read typed boxes.
const fakeRoot = (vals) => ({ querySelector: (sel) => (sel.startsWith("#") && sel.slice(1) in vals ? { value: vals[sel.slice(1)] } : null) });
const tap = (f, s, k, v = "", vals = {}, c = ctx()) => f.on(k, v, s, c, { value: v }, fakeRoot(vals));
// "Add this as an action" for the box with this id, as if the person filled it in.
const action = (s, c, id, kind, what = "Do the thing", who = "both") => takeAction({ querySelector: (sel) => sel === `[data-action="${id}"]` ? {
  dataset: { kind }, querySelector: (q) => (q === `#${id}-what` ? { value: what } : q === `#${id}-when` ? { value: "2026-12-20" } : q.includes(`${id}-who`) ? { dataset: { v: who } } : null) } : null }, s, c, id);

test("every flow has the shared interface", () => {
  const ids = MORE_FLOWS.map((f) => f.id);
  assert.equal(new Set(ids).size, ids.length, "ids are unique");
  for (const id of ["documents", "housing", "health-appt", "essentials", "community", "bills", "wellbeing", "digital", "rights", "feedback", "decide", "share", "people", "debts", "benefit-check", "money-stopped", "arrears", "warning", "warning-signs", "safety-plan", "staying-safer", "triggers", "body-map", "is-this-ok", "whos-home", "where-now", "hard-days", "move-on", "licence", "appointments", "court", "money-taken", "overdose", "gp-dentist", "my-medicines", "from-hospital", "repair", "home-safe", "things-at-home", "strengths", "cv", "work-pay", "meal-week", "get-there", "goal-steps", "what-matters", "week-weather", "sort-worries", "back-in-touch"]) assert.ok(ids.includes(id), id);
  for (const f of MORE_FLOWS) {
    for (const k of ["id", "title", "short"]) assert.ok(typeof f[k] === "string" && f[k], `${f.id}.${k}`);
    assert.ok(f.card.art.startsWith("<svg") && f.card.art.includes("var(--") && f.card.art.includes('aria-hidden="true"'), `${f.id} art`);
    assert.ok(!/<text/.test(f.card.art), `${f.id} art has no text`);
    assert.ok(f.card.line.length > 20 && f.card.line.length < 110, `${f.id} card line`);
    assert.ok(f.words instanceof RegExp);
    for (const k of ["init", "view", "wire", "lines", "nextUp"]) assert.equal(typeof f[k], "function", `${f.id}.${k}`);
    const s = JSON.parse(JSON.stringify(f.init())); // kept in the session draft as JSON
    assert.equal(typeof f.view(s, ctx()), "string");
    assert.deepEqual(f.lines(s), []);
    assert.ok(f.nextUp(s).length > 5);
  }
});

test("the right flow fits the focus", () => {
  assert.ok(F.documents.words.test("Get a copy of my birth certificate"));
  assert.ok(F.housing.words.test("Wants to move to a flat near family"));
  assert.ok(F["health-appt"].words.test("Dentist appointment next week"));
  assert.ok(F.bills.words.test("Council tax letter"));
  assert.ok(!F.digital.words.test("Dentist appointment next week"), "'appointment' is not 'app'");
  assert.ok(F.digital.words.test("Set up an email"));
});

test("lines say who did what", () => {
  const b = F.bills.init();
  tap(F.bills, b, "add", "", { "b-what": "Gas bill", "b-from": "Energy company", "b-due": "2026-12-01", "b-amount": "42.10" }, ctx({ by: () => "worker" }));
  tap(F.bills, b, "add", "", { "b-what": "Council tax letter", "b-due": "2027-01-10" });
  tap(F.bills, b, `state:${b.items[0].id}`, "topay");
  assert.equal(b.items[0].amount, "£42.10");
  const bl = F.bills.lines(b);
  assert.match(bl.find((l) => l.who === "worker").text, /Gas bill .*to pay, overdue/);
  assert.match(bl.find((l) => l.who === "tenant").text, /Council tax letter/);

  const d = F.digital.init();
  tap(F.digital, d, "task", "email");
  tap(F.digital, d, "step:0", "self"); tap(F.digital, d, "step:1", "help"); tap(F.digital, d, "step:2", "worker");
  const dl = F.digital.lines(d);
  assert.deepEqual(dl.map((l) => l.who), ["both", "tenant", "both", "worker"]);
  assert.match(dl[1].text, /^Did on their own: open the email website or app\.$/);

  const doc = F.documents.init();
  tap(F.documents, doc, "have:passport", "have"); tap(F.documents, doc, "kept:passport", "At home, safe"); tap(F.documents, doc, "have:birth", "need"); tap(F.documents, doc, "next:birth", "Ask family or a friend");
  assert.deepEqual(F.documents.lines(doc).map((l) => l.text), ["Has: passport (at home, safe).", "Birth certificate: needs it. Next: ask family or a friend."]);

  for (const f of MORE_FLOWS) for (const l of f.lines(f === F.bills ? b : f === F.digital ? d : f === F.documents ? doc : f.init()))
    assert.ok(["tenant", "worker", "both"].includes(l.who) && l.ref.startsWith(f.id), `${f.id}: ${l.text}`);
});

test("referrals, bookings, applications and contacts start as drafts", () => {
  const got = [], c = ctx({ addAction: (a) => got.push(a) });
  const h = F.housing.init();
  tap(F.housing, h, "add", "", { "h-name": "Flat on Oak Road", "h-rent": "£450 a month" });
  tap(F.housing, h, "add", "", { "h-name": "Room on Elm Street" });
  const id = h.options[0].id;
  tap(F.housing, h, `state:${id}`, "short"); tap(F.housing, h, `next:${id}`, "viewing");
  assert.match(F.housing.view(h, c), new RegExp(`data-action="act-${id}" data-kind="booking"`));
  action(h, c, `act-${id}`, "booking", "Book a viewing: Flat on Oak Road");
  assert.deepEqual(got[0], { what: "Book a viewing: Flat on Oak Road", who: "both", when: "2026-12-20", status: "drafted", kind: "booking" });
  assert.ok(F.housing.lines(h).some((l) => l.status === "drafted" && /not done until the worker confirms/.test(l.text)));

  // Not formal: just discussed.
  action(h, c, `act-${id}`, "", "Look at the area together");
  assert.equal(got[1].status, "discussed"); assert.equal(got[1].kind, undefined);

  // Each flow's formal next step is drafted in the view.
  const a = F["health-appt"].init(); tap(F["health-appt"], a, "kind", "dentist"); tap(F["health-appt"], a, "booked", "no");
  assert.match(F["health-appt"].view(a, c), /data-kind="booking"/);
  const g = F.digital.init(); tap(F.digital, g, "task", "form");
  assert.match(F.digital.view(g, c), /data-kind="application"/);
  const doc = F.documents.init(); tap(F.documents, doc, "have:passport", "need"); tap(F.documents, doc, "next:passport", "Apply for a new one");
  assert.match(F.documents.view(doc, c), /data-kind="application"/);
});

test("essentials only offers services from the directory", () => {
  const e = F.essentials.init();
  tap(F.essentials, e, "need", "Food"); tap(F.essentials, e, "when:Food", "today"); tap(F.essentials, e, "from:Food", "service");
  assert.match(F.essentials.view(e, ctx()), /Nothing for this in the Services directory/);
  const services = [{ id: "p1", name: "Oakfield Pantry", topics: ["food"], refer: ["worker"] }, { id: "s1", name: "Shelter", topics: ["housing"] }];
  const c = ctx({ services }), html = F.essentials.view(e, c);
  assert.match(html, /Oakfield Pantry/); assert.doesNotMatch(html, /Shelter/);
  assert.equal(tap(F.essentials, e, "svc:Food", "made-up", {}, c), undefined);
  tap(F.essentials, e, "svc:Food", "p1", {}, c);
  assert.match(F.essentials.view(e, c), /data-kind="referral"/);
  assert.match(F.essentials.lines(e)[1].text, /Food: today, from Oakfield Pantry/);
  for (const n of ["Toiletries", "Clothes"]) tap(F.essentials, e, "need", n);
  assert.match(tap(F.essentials, e, "need", "Bedding"), /Three at most/);
});

test("numbers, codes and passwords are refused and never kept", () => {
  const bad = ["Account 12345678", "Sort code 12-34-56", "Card 4111 1111 1111 1111", "NI QQ 12 34 56 C", "Share code W12 3AB C4D", "password is Summer2026", "My pin: 4321", "Call 0121 496 0000"];
  const fine = ["£450 a month", "10 min bus", "Flat 2, 14 Oak Road", "Gas bill", "Ask about 2 bills"];
  for (const t of bad) assert.equal(clean(t), null, t);
  for (const t of fine) assert.equal(clean(t), t, t);

  const tries = [
    [F.housing, "add", { "h-name": "Flat", "h-rent": "acct 12345678" }],
    [F.bills, "add", { "b-what": "Ref 1234 5678 9012" }],
    [F.bills, "add", { "b-what": "Gas", "b-from": "sort code 12-34-56" }],
    [F["health-appt"], "ap-where", {}, "Call 0121 496 0000"],
    [F.wellbeing, "addp", { "wb-person": "Sam 07700 900123" }],
    [F.digital, "dg-note", {}, "password: Summer2026"],
    [F.community, "cm-idea", {}, "Club, membership 99887766"],
    [F["health-appt"], "addq", { "ap-q": "My NHS number is 943 476 5919" }],
  ];
  for (const [f, k, vals, v = ""] of tries) {
    const s = f.init();
    if (f === F["health-appt"]) tap(f, s, "kind", "gp");
    if (f === F.wellbeing) tap(f, s, "ok", "yes");
    if (f === F.digital) tap(f, s, "task", "email");
    assert.match(String(tap(f, s, k, v, vals)), /leave out long numbers/, `${f.id} ${k}`);
    const kept = JSON.stringify(s);
    assert.ok(!unsafe(kept.replace(/"\d{4}-\d{2}-\d{2}"/g, '""')), `${f.id} kept nothing: ${kept}`);
  }
  // An action's words go through the same check.
  const got = [], s = F.bills.init();
  assert.match(action(s, ctx({ addAction: (a) => got.push(a) }), "act-adv", "referral", "Pay account 12345678"), /leave out long numbers/);
  assert.equal(got.length, 0);
  assert.ok(!MORE_FLOWS.some((f) => /type="password"/.test(f.view(f.init(), ctx()))), "no password boxes");
});

test("wellbeing is private and asks first", () => {
  for (const id of ["wellbeing", "share", "warning-signs", "safety-plan", "staying-safer", "triggers", "body-map", "is-this-ok", "whos-home", "hard-days", "licence", "court", "money-taken", "my-medicines", "from-hospital", "week-weather", "sort-worries", "back-in-touch"]) assert.ok(F[id].private, `${id} is private`);
  for (const id of ["documents", "housing", "bills", "rights", "feedback", "decide", "people", "where-now", "move-on", "appointments", "overdose", "gp-dentist", "repair", "home-safe", "things-at-home", "strengths", "cv", "work-pay", "meal-week", "get-there", "goal-steps", "what-matters"]) assert.ok(!F[id].private, `${id} is not private`);
  const w = F.wellbeing.init();
  assert.match(F.wellbeing.view(w, ctx()), /private and optional/);
  tap(F.wellbeing, w, "ok", "no");
  assert.deepEqual(F.wellbeing.lines(w).map((l) => l.text), ["Chose not to make a few-days plan today."]);
  tap(F.wellbeing, w, "ok", "yes"); tap(F.wellbeing, w, "help", "Music"); tap(F.wellbeing, w, "do:d1", "Music"); tap(F.wellbeing, w, "wb-easy-d1", "Just one song");
  assert.match(F.wellbeing.lines(w)[1].text, /today: music \(easier option: "Just one song"\)/);
  assert.equal(F.wellbeing.nextUp(w), "Pick one thing for tomorrow.");
});

test("the appointment card fills in one detail at a time", () => {
  const f = F["health-appt"], s = f.init();
  tap(f, s, "kind", "gp"); tap(f, s, "ap-date", "2026-12-18"); tap(f, s, "step", "1");
  let html = f.view(s, ctx());
  assert.match(html, /Fri 18 Dec/); assert.match(html, /<h2 id="ap-ask-h"[^>]*>Where<\/h2>/); assert.doesNotMatch(html, /Questions to ask<\/button>/);
  tap(f, s, "ap-where", "Oak Tree Surgery"); tap(f, s, "step", "99");
  html = f.view(s, ctx());
  assert.match(html, /Your card is ready/);
  assert.match(f.lines(s)[1].text, /when: Fri 18 Dec; where: Oak Tree Surgery/);
  assert.equal(f.nextUp(s), "Add to the card: how I'll get there.");
});
