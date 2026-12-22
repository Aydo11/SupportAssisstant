// The five tools from the catalogue's Top 20 (DA-01, SAF-01, HOPE-02, BEN-04, MOV-01): private ones ask first and can be
// hidden, the worker is prompted to follow Valor's safeguarding procedure, the tenant's words are quoted exactly, nothing
// is scored, services come only from the directory and stay drafted, and "What goes in the note" is exactly the lines.
import test from "node:test";
import assert from "node:assert/strict";
import { MORE_FLOWS } from "./public/flows/index.js";
import { esc, takeAction, unsafe } from "./public/flows/kit.js";

const F = Object.fromEntries(MORE_FLOWS.map((f) => [f.id, f]));
const services = [{ id: "s1", name: "Safe Steps Service", topics: ["safety"], refer: ["worker"] }, { id: "s2", name: "Oak Benefits Advice", topics: ["benefits"], refer: ["self"] },
  { id: "s3", name: "Elm Housing Options", topics: ["housing"], refer: ["self"] }, { id: "s4", name: "Food Pantry", topics: ["food"] }];
const ctx = (extra = {}) => ({ save() {}, addAction() {}, esc, first: "Jordan", me: "Sam", services, ...extra });
const fakeRoot = (vals) => ({ querySelector: (sel) => (sel.startsWith("#") && sel.slice(1) in vals ? { value: vals[sel.slice(1)] } : null) });
const tap = (f, s, k, v = "", vals = {}, c = ctx()) => f.on(k, v, s, c, { value: v }, fakeRoot(vals));
const action = (s, c, id, kind, what) => takeAction({ querySelector: (sel) => sel === `[data-action="${id}"]` ? {
  dataset: { kind }, querySelector: (q) => (q === `#${id}-what` ? { value: what } : q === `#${id}-when` ? { value: "" } : q.includes(`${id}-who`) ? { dataset: { v: "both" } } : null) } : null }, s, c, id);
// The "What goes in the note" box lists exactly the flow's lines (which are also the read-back).
const noteShows = (f, s) => { const html = f.view(s, ctx()), box = html.slice(html.indexOf("What goes in the note"));
  for (const l of f.lines(s)) assert.ok(box.includes(esc(l.text)), `${f.id} note box shows: ${l.text}`); };

test("the five tools are registered with the right privacy", () => {
  for (const id of ["is-this-ok", "whos-home", "where-now", "hard-days", "move-on"]) assert.ok(F[id], id);
  for (const id of ["is-this-ok", "whos-home", "hard-days"]) assert.ok(F[id].private && F[id].discreet, `${id} is private with a discreet name`);
  assert.ok(!F["where-now"].private && !F["move-on"].private);
  assert.ok(F["is-this-ok"].words.test("Worried about her partner"));
  assert.ok(F["whos-home"].words.test("Possible cuckooing"));
  assert.ok(F["hard-days"].words.test("PIP assessment next month"));
  assert.ok(F["move-on"].words.test("Ready to move on soon"));
});

for (const id of ["is-this-ok", "whos-home"]) test(`${id}: asks first, can hide, prompts safeguarding, quotes only with consent`, () => {
  const f = F[id], s = f.init();
  assert.match(f.view(s, ctx()), /private and you choose/);
  assert.match(f.view(s, ctx()), /Hide screen/);
  tap(f, s, "ok", "no");
  assert.deepEqual(f.lines(s).map((l) => l.text), [`Chose not to do "${f.title}" today.`]);
  tap(f, s, "ok", "yes");
  const [a, b, c] = f.view(s, ctx()).match(/data-k="pile:(\w+)"/g).map((x) => x.slice(13, -1)).filter((x, i, all) => all.indexOf(x) === i);
  tap(f, s, `pile:${a}`, "ok"); tap(f, s, `pile:${b}`, "notok"); tap(f, s, `pile:${c}`, "unsure");
  assert.equal(tap(f, s, "pile:made-up", "ok"), undefined);
  let html = f.view(s, ctx());
  assert.match(html, /Made-up example/);
  assert.match(html, /follow Valor's safeguarding procedure today/);
  assert.match(html, /Safe Steps Service/); assert.doesNotMatch(html, /Food Pantry|Oak Benefits/);

  // Hide: nothing on screen says what this was.
  tap(f, s, "hide", "1");
  html = f.view(s, ctx());
  assert.doesNotMatch(html, new RegExp(`${f.title.replace("?", "\\?")}|Made-up|safeguard|partner|home`, "i"));
  assert.match(html, /Show again/);
  tap(f, s, "hide", "");

  tap(f, s, "happening", "talk"); tap(f, s, "consent", "no");
  assert.doesNotMatch(f.view(s, ctx()), /sk-said/);
  assert.equal(tap(f, s, "sk-said", "they hit me"), undefined); // a stale box without consent: never kept
  assert.equal(s.said, "");
  tap(f, s, "consent", "yes"); tap(f, s, "sk-said", "  He takes my   card  ");
  tap(f, s, "sg", "follow");
  const got = [], c2 = ctx({ addAction: (x) => got.push(x) });
  tap(f, s, "svc", "s1", {}, c2);
  assert.match(f.view(s, c2), /data-kind="referral"/);
  action(s, c2, "act-sk", "referral", "Contact Safe Steps Service");
  assert.equal(got[0].status, "drafted");
  const lines = f.lines(s), text = lines.map((l) => l.text).join("\n");
  assert.match(text, /Sorted 3 made-up examples .*: 1 OK, 1 not OK, 1 not sure\./);
  assert.match(text, /In their words, with their OK to write it down: "He takes my card"/);
  assert.match(text, /Contact Safe Steps Service: drafted, not done until the worker confirms it\./);
  assert.equal(lines.find((l) => /safeguarding/.test(l.text)).who, "worker");
  assert.ok(lines.every((l) => l.ref.startsWith(id)));
  noteShows(f, s);
  assert.match(String(tap(f, s, "sk-said", "my pin: 4321")), /leave out long numbers/);
});

test("whos-home has the tenant's own plan", () => {
  const f = F["whos-home"], s = f.init();
  tap(f, s, "ok", "yes"); tap(f, s, "pile:h3", "notok");
  tap(f, s, "plan", "Keep my door locked"); tap(f, s, "plan", "Call the police if I'm in danger"); tap(f, s, "plan", "Not on the list");
  tap(f, s, "addplan", "", { "sk-plan": "Stay at my sister's" });
  assert.match(f.lines(s).map((l) => l.text).join("\n"), /Their plan if they feel unsafe at home: keep my door locked, call the police if I'm in danger and "Stay at my sister's"\./);
});

test("where-now: piles, not scores, and skipped parts are never noted", () => {
  const f = F["where-now"], s = f.init();
  tap(f, s, "pile:money", "change"); tap(f, s, "pile:people", "ok"); tap(f, s, "pile:drink", "skip"); tap(f, s, "pile:feel", "change"); tap(f, s, "pile:nope", "ok");
  tap(f, s, "wn-money", "I run out by   Thursday"); tap(f, s, "first", "people"); tap(f, s, "first", "money");
  assert.equal(s.first, "money");
  const text = f.lines(s).map((l) => l.text).join("\n");
  assert.equal(text, 'Going OK for them: friends and family.\nWould like to change: my money and how I feel.\nMy money, in their words: "I run out by Thursday"\nChose to work on first: my money.');
  assert.doesNotMatch(text, /drink/i);
  const html = f.view(s, ctx());
  assert.doesNotMatch(html, /score[^s]|\d+ ?(\/|out of) ?\d|%/i, "no numbers or scores");
  noteShows(f, s);
  tap(f, s, "pile:money", "ok");
  assert.equal(s.first, "");
});

test("hard-days: their day in their words, evidence, a drafted helper", () => {
  const f = F["hard-days"], s = f.init(), got = [], c = ctx({ addAction: (x) => got.push(x) });
  tap(f, s, "hard", "Washing"); tap(f, s, "hard", "Using the bus"); tap(f, s, "hard", "Flying");
  tap(f, s, "often:Washing", "most"); tap(f, s, "often:Using the bus", "bad");
  tap(f, s, "hd-morning", "I can't stand in the shower long"); tap(f, s, "hd-bad", "I stay in bed all day");
  tap(f, s, "evidence", "My list of medicines"); tap(f, s, "evidence", "Letters from my GP");
  assert.equal(f.nextUp(s), "Read back what goes in the note.");
  tap(f, s, "svc", "s2", {}, c);
  const html = f.view(s, c);
  assert.match(html, /My day/); assert.match(html, /not medical advice/); assert.match(html, /data-kind="contact"/);
  action(s, c, "act-hd", "contact", "Ask Oak Benefits Advice for help with the assessment");
  assert.deepEqual(f.lines(s).map((l) => l.text), [
    'Morning: finds washing (most days) hard. In their words: "I can\'t stand in the shower long"',
    "Going out: finds using the bus (on bad days) hard.",
    'What a bad day is like, in their words: "I stay in bed all day"',
    "Evidence to gather for the assessment: my list of medicines and letters from my GP.",
    "Ask Oak Benefits Advice for help with the assessment: drafted, not done until the worker confirms it."]);
  noteShows(f, s);
  assert.match(String(tap(f, s, "hd-bad", "NI QQ 12 34 56 C")), /leave out long numbers/);
  assert.equal(s.bad, "I stay in bed all day");
});

test("move-on: sorted and still to sort, no verdict", () => {
  const f = F["move-on"], s = f.init();
  tap(f, s, "area:money", "sorted"); tap(f, s, "area:id", "notyet"); tap(f, s, "mo-id", "Need a new bank card"); tap(f, s, "area:health", "unsure");
  const html = f.view(s, ctx());
  assert.match(html, /My move-on card/); assert.match(html, /Elm Housing Options/); assert.doesNotMatch(html, /Safe Steps/);
  assert.doesNotMatch(html, /\d+ ?%|you are ready|not ready/i);
  assert.deepEqual(f.lines(s).map((l) => l.text), ["Sorted for moving on: money.", 'ID and documents: not sorted yet. What\'s left, in their words: "Need a new bank card"', "Health: not sure."]);
  assert.equal(f.nextUp(s), "Check: skills.");
  noteShows(f, s);
  tap(f, s, "area:id", "sorted");
  assert.equal(s.left.id, undefined);
});

test("nothing typed with a long number or code is kept", () => {
  const tries = [["where-now", "wn-money", "acct 12345678", (s, f) => tap(f, s, "pile:money", "ok")], ["move-on", "mo-id", "Call 0121 496 0000", (s, f) => tap(f, s, "area:id", "notyet")],
    ["hard-days", "hd-night", "password is Summer2026", (s, f) => tap(f, s, "hard", "Sleeping")]];
  for (const [id, k, v, pre] of tries) {
    const f = F[id], s = f.init(); pre(s, f);
    assert.match(String(tap(f, s, k, v)), /leave out long numbers/, id);
    assert.ok(!unsafe(JSON.stringify(s, (k, v) => (k === "id" ? undefined : v))), `${id} kept nothing`);
  }
});
