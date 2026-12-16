// The voice and people tools (public/flows/rights, feedback, decide, share, people): what goes in the note is the tenant's
// own words, drafts stay drafts, nothing is kept that they did not choose, and numbers are refused.
import test from "node:test";
import assert from "node:assert/strict";
import { MORE_FLOWS } from "./public/flows/index.js";
import { takeAction } from "./public/flows/kit.js";

const F = Object.fromEntries(MORE_FLOWS.map((f) => [f.id, f]));
const ctx = (extra = {}) => ({ save() {}, addAction() {}, esc: (s) => s, first: "Jordan", me: "Sam", services: [], ...extra });
const fakeRoot = (vals) => ({ querySelector: (sel) => (sel.startsWith("#") && sel.slice(1) in vals ? { value: vals[sel.slice(1)] } : null) });
const tap = (f, s, k, v = "", vals = {}) => f.on(k, v, s, ctx(), { value: v }, fakeRoot(vals));
const texts = (f, s) => f.lines(s).map((l) => l.text);

test("my rights here: each card opened and marked, questions in their words", () => {
  const f = F.rights, s = f.init();
  assert.match(f.view(s, ctx()), /Open this card/);
  tap(f, s, "open", "privacy");
  assert.match(f.view(s, ctx()), /knock and wait/);
  tap(f, s, "mark:privacy", "got"); tap(f, s, "mark:complain", "ask"); tap(f, s, "rt-ask-complain", "Who do I tell?");
  assert.deepEqual(texts(f, s), ["Rights explained: your privacy and saying what's wrong.", "Said they understood: your privacy.",
    'Wants to ask more about saying what\'s wrong, in their words: "Who do I tell?".']);
  assert.match(String(tap(f, s, "rt-ask-complain", "ring 0121 496 0000")), /leave out long numbers/);
  assert.equal(tap(f, s, "open", "made-up"), false);
  assert.match(f.view(s, ctx()), /data-action="act-rights"/);
  assert.equal(f.nextUp(s), "Look at: a safe home.");
});

test("tell us what's wrong: their words exactly, who sees it, passing it on is a draft", () => {
  const f = F.feedback, s = f.init(), got = [];
  assert.deepEqual(f.lines(s), []);
  tap(f, s, "kind", "wrong"); tap(f, s, "about", "Repairs");
  tap(f, s, "fb-words", "The shower has been broken for two weeks and nobody came.");
  tap(f, s, "fb-fix", "Fix it this week.");
  assert.doesNotMatch(f.view(s, ctx()), /data-action/, "nothing to pass on until they choose who sees it");
  tap(f, s, "to", "manager");
  assert.match(f.view(s, ctx()), /data-action="act-fb" data-kind="contact"/);
  assert.match(f.view(s, ctx()), /has to pass it on to keep people safe/);
  takeAction({ querySelector: (q) => q === '[data-action="act-fb"]' ? { dataset: { kind: "contact" }, querySelector: (x) => (x === "#act-fb-what" ? { value: "Pass on complaint to the manager" } : x.includes("who") ? { dataset: { v: "worker" } } : null) } : null },
    s, ctx({ addAction: (a) => got.push(a) }), "act-fb");
  assert.equal(got[0].status, "drafted");
  assert.deepEqual(texts(f, s), ['Gave a complaint about repairs, in their words: "The shower has been broken for two weeks and nobody came."',
    'What would put it right, in their words: "Fix it this week."', "Wants it seen by: the manager.",
    "Pass on complaint to the manager: drafted, not done until the worker confirms it."]);
  tap(f, s, "kind", "wrong"); // took it back: nothing goes in the note
  assert.deepEqual(f.lines(s).filter((l) => !l.status), []);
});

test("help me decide: options with good and not so good, never decided for them", () => {
  const f = F.decide, s = f.init();
  tap(f, s, "dc-choice", "Whether to move nearer my sister");
  tap(f, s, "addopt", "", { "dc-opt": "Move" }); tap(f, s, "addopt", "", { "dc-opt": "Stay" });
  const [a, b] = s.options;
  tap(f, s, `add:${a.id}:good`, "", { [`dc-good-${a.id}`]: "See her more" });
  tap(f, s, `add:${a.id}:bad`, "", { [`dc-bad-${a.id}`]: "Further from work" });
  assert.equal(f.nextUp(s), "Talk through Stay.");
  tap(f, s, "ask", "An advocate"); tap(f, s, "when", "asked"); tap(f, s, "lean", "none");
  assert.match(f.view(s, ctx()), /Services directory/);
  assert.deepEqual(texts(f, s), ['Thinking about a choice, in their words: "Whether to move nearer my sister"', 'Options they named: "Move" and "Stay".',
    '"Move": good: "See her more"; not so good: "Further from work".', "Support given: options laid out on screen with the good and not so good of each, in their words.",
    "Would like to ask: an advocate.", "Wants to decide: after they've asked someone.", "Has not decided yet."]);
  assert.ok(!/capacity|score|risk/i.test(JSON.stringify(f.lines(s))), "never assesses");
  tap(f, s, "lean", b.id);
  assert.equal(texts(f, s).at(-1), 'Said "Stay" feels right for now.');
  tap(f, s, "addopt", "", { "dc-opt": "Third" });
  assert.match(String(tap(f, s, "addopt", "", { "dc-opt": "Fourth" })), /Three options at most/);
});

test("what I agree to share: yes, no or ask each time; the safety limit only when talked about", () => {
  const f = F.share, s = f.init();
  assert.ok(f.private);
  tap(f, s, "say:gp", "yes"); tap(f, s, "say:family", "yes"); tap(f, s, "say:probation", "no"); tap(f, s, "say:services", "ask");
  assert.equal(tap(f, s, "say:gp", "maybe"), undefined);
  tap(f, s, "sh-never", "Anything about my son");
  assert.deepEqual(texts(f, s), ["Agrees we can share with: their doctor (GP) and their family.", "Does not agree to share with: probation.",
    "Wants to be asked each time before we share with: services they are referred to.", 'Asked us never to share, in their words: "Anything about my son"']);
  assert.ok(!texts(f, s).some((t) => /keep people safe/.test(t)));
  tap(f, s, "told", "yes");
  assert.match(texts(f, s).at(-1), /keep people safe/);
  assert.equal(f.lines(s).at(-1).who, "worker");
});

test("my people: rings, one to see more and one less, first names only", () => {
  const f = F.people, s = f.init();
  tap(f, s, "add", "", { "pp-name": "My sister" }); tap(f, s, "add", "", { "pp-name": "Dee" }); tap(f, s, "add", "", { "pp-name": "Sam from the group" });
  const [sis, dee, sam] = s.people;
  tap(f, s, `ring:${sis.id}`, "close"); tap(f, s, `ring:${dee.id}`, "not"); tap(f, s, `ring:${sam.id}`, "ok");
  tap(f, s, `want:${sam.id}`, "more"); tap(f, s, `want:${dee.id}`, "less");
  assert.deepEqual(texts(f, s), ["People map, close to them: My sister.", "People map, OK: Sam from the group.", "People map, not good for them right now: Dee.",
    "Would like to see more of: Sam from the group.", "Would like to see less of: Dee."]);
  tap(f, s, `want:${sam.id}`, "less"); // one each: moving "less" to Sam clears it from Dee and "more" from Sam
  assert.equal(s.less, sam.id); assert.equal(s.more, "");
  assert.equal((f.view(s, ctx()).match(/<circle/g) ?? []).length, 4 + 3, "a dot per person on the rings");
  tap(f, s, "del", sam.id); assert.equal(s.less, "");
  assert.match(String(tap(f, s, "add", "", { "pp-name": "Jo 07700 900123" })), /leave out long numbers/);
});
