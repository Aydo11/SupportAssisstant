// The hope and mood tools (goal-steps, what-matters, week-weather, sort-worries, back-in-touch).
import test from "node:test";
import assert from "node:assert/strict";
import { MORE_FLOWS } from "./public/flows/index.js";

const F = Object.fromEntries(MORE_FLOWS.map((f) => [f.id, f]));
const ctx = { esc: (s) => s, first: "Jordan", me: "Sam", services: [], goals: ["Feel less lonely"] };
const root = (vals) => ({ querySelector: (sel) => (sel.slice(1) in vals ? { value: vals[sel.slice(1)] } : null) });
const tap = (f, s, k, v = "", vals = {}) => f.on(k, v, s, ctx, { value: v }, root(vals));
const texts = (f, s) => f.lines(s).map((l) => l.text);

test("goal steps: their words, a real plan goal only, no score", () => {
  const f = F["goal-steps"], s = f.init();
  tap(f, s, "gs-goal", "Get back into cooking");
  assert.equal(tap(f, s, "link", "Made-up goal"), undefined, "only goals on file");
  tap(f, s, "link", "Feel less lonely");
  tap(f, s, "add", "", { "gs-step": "Look up one recipe" });
  tap(f, s, "done", s.steps[0].id);
  assert.deepEqual(texts(f, s), ['Their goal, in their words: "Get back into cooking".', "Links to the support plan goal: Feel less lonely.",
    'Small steps agreed: 1. "Look up one recipe" (them).', 'Ticked off as done: "Look up one recipe".']);
  assert.match(f.view(s, ctx), /What goes in the note/);
});

test("what matters: up to 3 most, their words kept as priority", () => {
  const f = F["what-matters"], s = f.init();
  for (const v of ["Family", "My home", "Pets"]) tap(f, s, `pile:${v}`, "most");
  assert.match(tap(f, s, "pile:Money", "most"), /up to 3/);
  tap(f, s, "wm-priority", "Seeing my kids");
  assert.equal(s.priority, "Seeing my kids");
  assert.deepEqual(texts(f, s), ["What matters most to them right now: my home, family and pets.", 'What matters most, in their words: "Seeing my kids"']);
});

test("week weather: private, no score, storm prompts the worker", () => {
  const f = F["week-weather"], s = f.init();
  assert.ok(f.private);
  tap(f, s, "ok", "yes"); tap(f, s, "wx:mon", "sun"); tap(f, s, "ww-say-mon", "Went to the park"); tap(f, s, "wx:tue", "storm"); tap(f, s, "wx:wed", "cloud");
  assert.match(f.view(s, ctx), /safeguarding procedure/);
  assert.match(f.nextUp(s), /safeguarding/);
  assert.equal(texts(f, s)[0], 'Their week\'s weather, in their words: Monday sunny ("Went to the park"); Tuesday stormy; Wednesday cloudy.');
  assert.ok(!/\d+\/|score/i.test(texts(f, s).join(" ")));
});

test("sort worries: boxes, one step, refuses numbers", () => {
  const f = F["sort-worries"], s = f.init();
  tap(f, s, "ok", "yes");
  tap(f, s, "add", "", { "mw-worry": "The rent letter" });
  assert.match(tap(f, s, "add", "", { "mw-worry": "Ring 07700 900123" }), /leave out long numbers/);
  tap(f, s, `box:${s.worries[0].id}`, "help"); tap(f, s, "pick", s.worries[0].id); tap(f, s, "mw-step", "Show it to Sam");
  assert.deepEqual(texts(f, s), ['Sorted their worries, in their words: someone can help: "The rent letter".', 'Chose to work on: "The rent letter". One small step, in their words: "Show it to Sam".']);
});

test("back in touch: never sends, stops when not safe or contact is barred", () => {
  const f = F["back-in-touch"], s = f.init();
  assert.match(f.view(s, ctx), /private and optional/); tap(f, s, "ok", "yes");
  tap(f, s, "bt-who", "My brother"); tap(f, s, "safe", "no"); tap(f, s, "wanted", "yes");
  assert.doesNotMatch(f.view(s, ctx), /first message/);
  tap(f, s, "safe", "yes"); tap(f, s, "check", "clear"); tap(f, s, "how", "text"); tap(f, s, "bt-msg", "Hi, it has been a while");
  const v = f.view(s, ctx);
  assert.match(v, /Nothing is sent from here/);
  assert.match(v, /data-kind="contact"/, "sending is a drafted contact");
  assert.ok(texts(f, s).includes("How: a text."));
  assert.ok(texts(f, s).includes('Drafted a first message in their words (not sent): "Hi, it has been a while"'));
  tap(f, s, "check", "stop");
  assert.doesNotMatch(f.view(s, ctx), /Your first message/);
});
