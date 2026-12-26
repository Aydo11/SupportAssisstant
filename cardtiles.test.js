// Support card sentences: only what was tapped or typed, in the order it reads.
import test from "node:test";
import assert from "node:assert/strict";
import { BUILD, sentence, toggle } from "./public/myplace/cards.js";
import { hasPic } from "./public/myplace/tiles.js";

const say = (k, picks, typed) => sentence(k, picks, typed).map((b) => b.t).join("");
test("a sentence is the first words, what they tapped, and nothing else", () => {
  assert.equal(say("want", []), "");
  assert.equal(say("want", ["cook tea at home"]), "I want to cook tea at home.");
  assert.equal(say("want", ["see my family", "cook tea at home", "in the evening", "twice this week"]), "I want to see my family and cook tea at home twice this week in the evening.");
  assert.equal(say("tryIt", ["write a list", "set an alarm", "start small"]), "I'll write a list, set an alarm and start small.");
  assert.equal(say("help", ["every week"]), "", "how often on its own says nothing");
  assert.equal(say("help", ["remind me"], "  Ring me, not text. "), "Ring me, not text. I'd like someone to remind me.");
  assert.equal(say("help", [], "Ring me"), "Ring me", "their own words are left as they are");
});
test("tapping again takes it off, and each small question has one answer", () => {
  let p = toggle("want", [], "cook tea at home"); p = toggle("want", p, "every day"); p = toggle("want", p, "once this week");
  assert.deepEqual(p, ["cook tea at home", "once this week"]);
  assert.deepEqual(toggle("want", p, "cook tea at home"), ["once this week"]);
});
test("tiles: every one fits, has a picture, is said once, and none is about rent, benefits or bills", () => {
  for (const [k, { what, more }] of Object.entries(BUILD)) {
    const all = [...what, ...more.flatMap(([, x]) => x)];
    assert.equal(new Set(all.map(([w]) => w)).size, all.length);
    for (const [w, p] of all) { assert.ok(p.startsWith("every-") || hasPic(p), `${w}: ${p}`); assert.doesNotMatch(w, /rent|benefit|bill|—/i); }
    assert.ok(say(k, [...what.map(([w]) => w), ...more.map(([, x]) => x[0][0])]).length <= 400);
  }
});
