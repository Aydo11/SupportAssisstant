// The second batch of health and home tools: GP or dentist, my medicines, home from hospital, repair, home safety.
// Drafts stay drafts, safeguarding prompts appear when they should, long numbers are refused, note lines are exact.
import test from "node:test";
import assert from "node:assert/strict";
import { MORE_FLOWS } from "./public/flows/index.js";
import { takeAction, unsafe } from "./public/flows/kit.js";

const F = Object.fromEntries(MORE_FLOWS.map((f) => [f.id, f]));
const SVC = [{ id: "p1", name: "Fictional Oak Surgery", topics: ["physical"] }, { id: "x", name: "Fictional Food Bank", topics: ["food"] }];
const ctx = (extra = {}) => ({ save() {}, addAction() {}, esc: (s) => s, first: "Jordan", me: "Sam", services: SVC, ...extra });
const fakeRoot = (vals) => ({ querySelector: (sel) => { const id = sel.match(/^\[id="(.*)"\]$/)?.[1] ?? sel.slice(1); return id in vals ? { value: vals[id] } : null; } });
const tap = (f, s, k, v = "", vals = {}, c = ctx()) => f.on(k, v, s, c, { value: v }, fakeRoot(vals));
const texts = (f, s) => f.lines(s).map((l) => l.text);
const action = (s, c, id, kind, what) => takeAction({ querySelector: (sel) => sel === `[data-action="${id}"]` ? {
  dataset: { kind }, querySelector: (q) => (q === `#${id}-what` ? { value: what } : q === `#${id}-when` ? { value: "" } : q.includes(`${id}-who`) ? { dataset: { v: "worker" } } : null) } : null }, s, c, id);

test("registered; the two private ones ask first", () => {
  for (const id of ["gp-dentist", "my-medicines", "from-hospital", "repair", "home-safe"]) assert.ok(F[id], id);
  for (const id of ["my-medicines", "from-hospital"]) {
    const f = F[id], s = f.init();
    assert.ok(f.private && f.discreet, id);
    assert.match(f.view(s, ctx()), /private and optional/);
    tap(f, s, "ok", "no");
    assert.match(f.lines(s)[0].text, /^Chose not to/);
  }
  for (const id of ["gp-dentist", "repair", "home-safe"]) assert.ok(!F[id].private, id);
});

test("GP or dentist: why checked, directory practices only, registration drafted", () => {
  const f = F["gp-dentist"], s = f.init(), got = [];
  assert.equal(f.nextUp(s), "Worker: say why you're checking today.");
  tap(f, s, "why", "Back from hospital"); tap(f, s, "have:gp", "no"); tap(f, s, "have:dentist", "yes"); tap(f, s, "gd-where-dentist", "Smile Dental");
  const html = f.view(s, ctx());
  assert.match(html, /don&#39;t need ID or proof of address/); assert.match(html, /Do you have a dentist\?/); assert.match(html, /Register with a GP/); assert.match(html, /Fictional Oak Surgery/); assert.doesNotMatch(html, /Food Bank/);
  assert.match(html, /data-kind="application"/);
  assert.equal(tap(f, s, "svc:gp", "made-up"), undefined);
  assert.equal(f.nextUp(s), "Draft the GP registration.");
  action(s, ctx({ addAction: (a) => got.push(a) }), "act-gp", "application", "Register with Fictional Oak Surgery");
  assert.equal(got[0].status, "drafted");
  assert.deepEqual(texts(f, s), ["GP and dentist checked today. Why: back from hospital.", "GP: does not have one. Talked about what they need to join.",
    'Dentist: has one, "Smile Dental".', "Register with Fictional Oak Surgery: drafted, not done until the worker confirms it."]);
  assert.match(String(tap(f, s, "gd-where-dentist", "Ring 0121 496 0000")), /leave out long numbers/);
});

test("My medicines: their words, no doses, safeguarding when an important one is missed", () => {
  const f = F["my-medicines"], s = f.init(), got = [];
  tap(f, s, "ok", "yes");
  assert.doesNotMatch(f.view(s, ctx()), /\bdoses?\b|\bmg\b/i);
  assert.match(String(tap(f, s, "add", "", { "pm-name": "Card 4111 1111 1111 1111", "pm-for": "" })), /leave out long numbers/);
  tap(f, s, "add", "", { "pm-name": "my blue inhaler", "pm-for": "my chest" });
  const id = s.meds[0].id;
  tap(f, s, `when:${id}`, "Morning"); tap(f, s, `imp:${id}`, "no"); tap(f, s, `miss:${id}`, "some");
  assert.doesNotMatch(f.view(s, ctx()), /safeguarding concern/, "not told it's important: no prompt");
  tap(f, s, `imp:${id}`, "yes");
  const html = f.view(s, ctx());
  assert.match(html, /This can be a safeguarding concern/); assert.match(html, /data-kind="contact"/);
  assert.equal(f.nextUp(s), "Worker: follow Valor's procedure and tick the safeguarding step.");
  tap(f, s, "safeguard", "followed"); tap(f, s, "why", "I ran out"); tap(f, s, "why-add", "", { "why-own": "The pharmacy was shut" }); tap(f, s, "help", "Help to collect it");
  action(s, ctx({ addAction: (a) => got.push(a) }), "act-gp", "contact", 'Contact the GP or pharmacy about missed "my blue inhaler"');
  assert.equal(got[0].status, "drafted");
  assert.deepEqual(texts(f, s), ['Medicines, as they told us: "my blue inhaler" (morning, for "my chest", they were told not to miss it, missed some this week).',
    'Why some were missed, in their words: I ran out; "The pharmacy was shut".', "Help they would like: help to collect it.",
    "Worker followed Valor's safeguarding procedure today.", 'Contact the GP or pharmacy about missed "my blue inhaler": drafted, not done until the worker confirms it.']);
  assert.ok(!unsafe(JSON.stringify(s, (k, v) => (k === "id" ? undefined : v))));
});

test("Home from hospital: sorted or need help, no GP flagged, contacts drafted", () => {
  const f = F["from-hospital"], s = f.init();
  tap(f, s, "ok", "yes");
  assert.match(f.view(s, ctx()), /get urgent help now/);
  tap(f, s, "ans:I have my medicines from the hospital", "ok"); tap(f, s, "ans:I know when to take them", "help");
  tap(f, s, "ans:I have a GP", "help");
  assert.equal(f.nextUp(s), "No GP: help them sign up with one today.");
  assert.match(f.view(s, ctx()), /Sign up with a GP or dentist/);
  assert.match(f.view(s, ctx()), /data-kind="contact"/);
  tap(f, s, "fh-who", "my sister");
  assert.match(String(tap(f, s, "fh-who", "Sam 07700 900123")), /leave out long numbers/);
  assert.equal(tap(f, s, "ans:Made up", "ok"), undefined);
  action(s, ctx(), "act-meds", "contact", "Contact the pharmacy or GP about: I know when to take them");
  assert.deepEqual(texts(f, s), ["Medicines: sorted: I have my medicines from the hospital; needs help: I know when to take them.", "Check-ups: needs help: I have a GP.",
    'Who knows they\'re home, in their words: "my sister".', "Contact the pharmacy or GP about: I know when to take them: drafted, not done until the worker confirms it."]);
});

test("Something's broken: report drafted until logged, photo noted not kept", () => {
  const f = F.repair, s = f.init(), got = [];
  tap(f, s, "item", "Tap or sink"); tap(f, s, "room", "Kitchen"); tap(f, s, "bad", "now");
  const html = f.view(s, ctx());
  assert.match(html, /Report this today/); assert.match(html, /data-kind="contact"/); assert.match(html, /type="file"/);
  tap(f, s, "rp-words", "It drips all night"); tap(f, s, "rp-photo", "C:\\fakepath\\tap.jpg"); tap(f, s, "rp-check", "2026-12-22");
  assert.equal(f.nextUp(s), "Add the repair report and log it today.");
  action(s, ctx({ addAction: (a) => got.push(a) }), "act-rep", "contact", "Report the repair: tap or sink in the kitchen");
  assert.equal(got[0].status, "drafted");
  assert.deepEqual(texts(f, s), ['Repair: tap or sink in the kitchen. In their words: "It drips all night"', "How bad they said it is: dangerous, or no water, heat or power. To report today.",
    "Photo taken, to add when the repair is logged.", "Check it's fixed by Tue 22 Dec.", "Report the repair: tap or sink in the kitchen: drafted, not done until the worker confirms it."]);
  assert.equal(JSON.stringify(s).includes("fakepath"), false, "no photo kept in the draft");
  assert.match(String(tap(f, s, "rp-words", "Ref 1234 5678 9012")), /leave out long numbers/);
});

test("Is my home safe: not OK or not sure flagged for same-day report, drafted", () => {
  const f = F["home-safe"], s = f.init();
  for (const id of ["exits", "locks", "heaters", "damp"]) tap(f, s, `ans:${id}`, "ok");
  tap(f, s, "ans:alarm", "notok"); tap(f, s, "hs-where-alarm", "No beep in the hall"); tap(f, s, "ans:electrics", "unsure");
  const html = f.view(s, ctx());
  assert.match(html, /Report these today/); assert.match(html, /data-kind="contact"/);
  assert.equal(f.nextUp(s), "Worker: add the report and send it today.");
  tap(f, s, "feel", "unsafe");
  assert.match(f.view(s, ctx()), /safeguarding procedure today/);
  action(s, ctx(), "act-hs", "contact", "Report today: smoke alarm and plugs and wires");
  assert.deepEqual(texts(f, s), ["Home safety check done together. OK: ways out, doors and windows, heaters and damp or mould.",
    'Flagged to report the same day: smoke alarm ("No beep in the hall") and plugs and wires (not sure).', "How safe home feels to them: not safe.",
    "Report today: smoke alarm and plugs and wires: drafted, not done until the worker confirms it."]);
  assert.match(String(tap(f, s, "hs-where-alarm", "password is Summer2026")), /leave out long numbers/);
  tap(f, s, "ans:alarm", "ok");
  assert.ok(!("alarm" in s.where), "fixed: its words go too");
});
