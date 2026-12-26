// The five private health tools (public/flows/): warning signs, safety plan, staying safer, triggers and swaps, body map.
// Each asks first, says exactly what goes in the note, quotes the tenant's own words, keeps drafts as drafts, never
// keeps numbers, and anything about self-harm or overdose prompts Valor's safeguarding procedure.
import test from "node:test";
import assert from "node:assert/strict";
import { MORE_FLOWS } from "./public/flows/index.js";
import { takeAction, unsafe } from "./public/flows/kit.js";
import { planDoc } from "./public/flows/safety-plan.js";

const F = Object.fromEntries(MORE_FLOWS.map((f) => [f.id, f]));
const IDS = ["warning-signs", "safety-plan", "staying-safer", "triggers", "body-map"];
const SVC = [{ id: "m1", name: "Fictional Crisis Line", topics: ["mental"], phone: "" }, { id: "d1", name: "Fictional Recovery Hub", topics: ["drugs"] }, { id: "p1", name: "Fictional Walk-in Centre", topics: ["physical"] }, { id: "x", name: "Fictional Food Bank", topics: ["food"] }];
const ctx = (extra = {}) => ({ save() {}, addAction() {}, esc: (s) => s, first: "Jordan", me: "Sam", services: SVC, ...extra });
const fakeRoot = (vals) => ({ querySelector: (sel) => { const id = sel.match(/^\[id="(.*)"\]$/)?.[1] ?? sel.slice(1); return id in vals ? { value: vals[id] } : null; } });
const tap = (f, s, k, v = "", vals = {}, c = ctx()) => f.on(k, v, s, c, { value: v }, fakeRoot(vals));
const texts = (f, s) => f.lines(s).map((l) => l.text).join("\n");
const action = (s, c, id, kind, what) => takeAction({ querySelector: (sel) => sel === `[data-action="${id}"]` ? {
  dataset: { kind }, querySelector: (q) => (q === `#${id}-what` ? { value: what } : q === `#${id}-when` ? { value: "" } : q.includes(`${id}-who`) ? { dataset: { v: "both" } } : null) } : null }, s, c, id);

test("all five are registered, private and ask first", () => {
  for (const id of IDS) {
    const f = F[id], s = f.init();
    assert.ok(f, id);
    assert.equal(f.private, true, `${id} private`);
    assert.ok(f.discreet, `${id} has a discreet name`);
    assert.match(f.view(s, ctx()), /private and optional/, `${id} gate`);
    assert.doesNotMatch(f.view(s, ctx()), /data-k="(?!ok)/, `${id} shows nothing but the gate`);
    tap(f, s, "ok", "no");
    assert.equal(f.lines(s).length, 1, `${id} records the no`);
    assert.match(f.lines(s)[0].text, /^Chose not to/);
    assert.match(f.view(s, ctx()), /Actually, let's do it/);
  }
});

test("My warning signs: traffic lights in their words, safeguarding at red", () => {
  const f = F["warning-signs"], s = f.init();
  tap(f, s, "ok", "yes");
  tap(f, s, "sign:green", "I sleep OK");
  tap(f, s, "sign:amber-add", "", { "sign:amber-own": "I stop going to the gym" });
  tap(f, s, "help:amber", "Talking to someone");
  assert.equal(f.nextUp(s), "Find a sign for red.");
  assert.doesNotMatch(f.view(s, ctx()), /safeguarding procedure/);
  tap(f, s, "sign:red", "I feel I can't go on");
  assert.match(f.view(s, ctx()), /Valor's safeguarding procedure/);
  assert.equal(f.nextUp(s), "Worker: tick the safeguarding step.");
  tap(f, s, "safeguard", "followed"); tap(f, s, "ws-tell", "My sister");
  const t = texts(f, s);
  assert.match(t, /Amber \(early signs\): signs: "I stop going to the gym"; what helps: talking to someone\./);
  assert.match(t, /Green \(when well\): signs: I sleep OK\./);
  assert.match(t, /At amber they would tell: "My sister"\./);
  assert.match(t, /Worker followed Valor's safeguarding procedure today\./);
  assert.match(String(tap(f, s, "ws-tell", "Sam 07700 900123", {}, ctx(), )), /leave out long numbers/);
});

test("My safety plan: six steps, crisis help only from the directory, content off the note unless they agree", () => {
  const f = F["safety-plan"], s = f.init();
  // Their own words go in on every step, however the box is named (a real page throws on "#plan:signs-own").
  { const own = f.init(); own.ok = "yes"; const root = { querySelector: (q) => { assert.match(q, /^\[id="plan:\w+-own"\]$/); return { value: "Third bit of toast" }; } };
    for (const k of ["signs", "do", "places", "call", "space", "reasons"]) { assert.equal(f.on(`plan:${k}-add`, "", own, {}, null, root), "Added."); assert.deepEqual(own.plan[k], ["Third bit of toast"]); }
    const doc = planDoc(own, [{ name: "Crisis line", phone: "0800 000" }]); assert.match(doc, /Third bit of toast/); assert.match(doc, /Crisis line: 0800 000/); assert.doesNotMatch(doc, /safety|suicid/i); }
  tap(f, s, "ok", "yes");
  let html = f.view(s, ctx());
  assert.match(html, /Valor's safeguarding procedure/); assert.match(html, /Don't score risk/);
  assert.match(html, /Step 1 of 6: My warning signs/);
  tap(f, s, "plan:signs", "I can't sleep"); tap(f, s, "step", "3");
  html = f.view(s, ctx());
  assert.match(html, /Fictional Crisis Line/); assert.doesNotMatch(html, /Food Bank|Recovery Hub/);
  assert.match(f.view(s, ctx({ services: [] })), /Nothing for mental health in the Services directory/);
  tap(f, s, "plan:call-add", "", { "plan:call-own": "Auntie Bee" }); tap(f, s, "step", "99"); tap(f, s, "copy", "me"); tap(f, s, "safeguard", "followed");
  let t = texts(f, s);
  assert.match(t, /Safety plan made together \(2 of 6 steps filled in\)\./);
  assert.match(t, /Who has a copy: the tenant\./);
  assert.doesNotMatch(t, /sleep|Auntie/, "content stays off the note");
  assert.match(t, /stays with the tenant/);
  tap(f, s, "note", "all");
  t = texts(f, s);
  assert.match(t, /My warning signs: I can't sleep\./); assert.match(t, /Who to call: "Auntie Bee"\./);
  assert.equal(f.nextUp(s), "Plan done. Agree when to look at it again.");
});

test("Staying safer: general facts, no doses, naloxone drafted until confirmed, safeguarding for overdose", () => {
  const f = F["staying-safer"], s = f.init(), got = [];
  tap(f, s, "ok", "yes");
  let html = f.view(s, ctx());
  assert.match(html, /overdose/); assert.match(html, /Valor's safeguarding procedure/);
  assert.doesNotMatch(html, /\bmg\b|\bml\b|\bdoses?\b/i, "no doses");
  assert.equal(f.nextUp(s), "Worker: tick the safeguarding step.");
  tap(f, s, "safeguard", "not-needed"); tap(f, s, "safer", "Not using alone"); tap(f, s, "naloxone", "want");
  html = f.view(s, ctx());
  assert.match(html, /Fictional Recovery Hub/); assert.match(html, /data-kind="contact"/);
  action(s, ctx({ addAction: (a) => got.push(a) }), "act-nal", "contact", "Get naloxone");
  assert.equal(got[0].status, "drafted");
  const l = f.lines(s);
  assert.match(l[0].text, /Harm reduction talked about/);
  assert.match(l.map((x) => x.text).join("\n"), /Naloxone: offered; they would like some\./);
  assert.equal(l.find((x) => x.status === "drafted").text, "Get naloxone: drafted, not done until the worker confirms it.");
  assert.match(l.at(-1).text, /safeguarding procedure was not needed today/);
});

test("Triggers and swaps: pairs in their words, with a realistic check", () => {
  const f = F.triggers, s = f.init();
  tap(f, s, "ok", "yes");
  tap(f, s, "trig", "Payday"); tap(f, s, "trig-add", "", { "trig-own": "Seeing my ex" });
  for (const x of ["Feeling low", "Weekends"]) tap(f, s, "trig", x);
  assert.match(String(tap(f, s, "trig", "Being bored")), /4 at most/);
  tap(f, s, "swap:0", "Pay my bills first"); tap(f, s, "real:0", "easy");
  tap(f, s, "tr-own-1", "Go to the gym"); tap(f, s, "real:1", "hard"); tap(f, s, "tr-easier-1", "If a friend came");
  assert.match(f.view(s, ctx()), /What would make it easier/);
  const t = texts(f, s);
  assert.match(t, /Triggers they chose: payday; "Seeing my ex"; feeling low; weekends\./);
  assert.match(t, /payday → pay my bills first \(they can do this\); "Seeing my ex" → "Go to the gym" \(would be hard; easier if: "If a friend came"\)/);
  assert.equal(f.nextUp(s), "Find a swap for feeling low.");
  tap(f, s, "trig", "Payday");
  assert.ok(!("Payday" in s.pairs), "a removed trigger takes its swap with it");
  assert.equal(tap(f, s, "swap:9", "Go for a walk"), undefined);
});

test("Where does it hurt: body map in their words, GP booking drafted, no advice", () => {
  const f = F["body-map"], s = f.init();
  tap(f, s, "ok", "yes");
  let html = f.view(s, ctx());
  assert.match(html, /aria-label="Left knee"|aria-label="Left leg"/); assert.match(html, /Don't give medical advice/);
  assert.equal(tap(f, s, "part", "Made up part"), undefined);
  tap(f, s, "part", "Tummy"); tap(f, s, "feel:Tummy", "Sharp"); tap(f, s, "bm-words-tummy", "Like a knife when I bend"); tap(f, s, "long:Tummy", "A few days");
  tap(f, s, "part", "Back");
  assert.equal(f.nextUp(s), "Ask how long the back has hurt.");
  html = f.view(s, ctx());
  assert.match(html, /aria-pressed="true" aria-label="Tummy"/); assert.match(html, /For the doctor/);
  tap(f, s, "next", "urgent");
  assert.match(f.view(s, ctx()), /Fictional Walk-in Centre/);
  tap(f, s, "next", "gp");
  assert.match(f.view(s, ctx()), /data-kind="booking"/);
  action(s, ctx(), "act-gp", "booking", "Book a GP appointment about tummy and back");
  const t = texts(f, s);
  assert.match(t, /tummy \(sharp, "Like a knife when I bend", a few days\); back\./);
  assert.match(t, /Book a GP appointment about tummy and back: drafted/);
  assert.match(String(tap(f, s, "bm-words-tummy", "NHS 943 476 5919")), /leave out long numbers/);
  assert.ok(!unsafe(JSON.stringify(s, (k, v) => (k === "id" ? undefined : v))));
});
