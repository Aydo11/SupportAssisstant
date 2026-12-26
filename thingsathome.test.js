// Things at home (public/flows/things-at-home.js): every guide has its picture, short steps with a still, when to stop, and official sources.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, statSync } from "node:fs";
import { GUIDES, SOURCES, advance, thingsAtHome as flow } from "./public/flows/things-at-home.js";
import { SEED_CARDS, stateOf } from "./public/sessionlib.js";

const OFFICIAL = /^https:\/\/([a-z-]+\.)*(gov\.uk|electricalsafetyfirst\.org\.uk|nationalgas\.com|cadentgas\.com|thameswater\.co\.uk|southernwater\.co\.uk|anglianwater\.co\.uk)\//;

test("the pictures are there and small", () => {
  let all = 0;
  for (const g of GUIDES) { const f = `public/athome/${g.id}.webp`; assert.ok(existsSync(f), f); const n = statSync(f).size; all += n; assert.ok(n <= 250_000, `${f} is ${n}`); }
  assert.ok(all < 1_000_000, `${all} in all`);
  assert.deepEqual(readdirSync("public/athome").sort(), [...GUIDES.map((g) => `${g.id}.webp`), "door.webp"].sort());
  assert.ok(statSync("public/athome/door.webp").size <= 60_000, "the sign-in page stays light");
});

test("steps are few and short, each with a still and words for it, and nobody is told to open or repair anything", () => {
  for (const g of GUIDES) {
    assert.ok(g.steps.length >= 3 && g.steps.length <= 4, g.id);
    for (const [i, s] of g.steps.entries()) {
      for (const x of s.text.split(/(?<=[.?!])\s+/)) assert.ok(x.split(/\s+/).length <= 14, x);
      assert.ok(s.alt.length > 15 && s.from <= s.still && s.still <= s.to && s.to < 20 && s.from >= (g.steps[i - 1]?.to ?? -1), `${g.id} ${i + 1}`);
    }
    assert.ok(g.before && g.stop.length >= 2, g.id);
    assert.doesNotMatch([g.before, ...g.steps.map((s) => s.text), ...g.stop].join(" "), /\b(unscrew|dismantle|rewire|repair it|fix it yourself)\b/i);
  }
});

test("every fact has an official page behind it, and the only numbers are 999 and the gas emergency line", () => {
  const used = new Set();
  for (const g of GUIDES) { assert.ok(g.from.length >= 2, g.id); for (const [k, fact] of g.from) { assert.ok(SOURCES[k] && fact.length > 15, `${g.id} ${k}`); used.add(k); } }
  assert.deepEqual([...used].sort(), Object.keys(SOURCES).sort());
  for (const [k, s] of Object.entries(SOURCES)) { assert.equal(s.length, 4, k); assert.ok(s.every(Boolean), k); assert.match(s[2], OFFICIAL, k); }
  for (const g of GUIDES) for (const n of [g.before, ...g.steps.map((s) => s.text), ...g.stop].join(" ").match(/\d[\d ]{2,}\d/g) ?? []) assert.ok(["999", "0800 111 999"].includes(n), n);
});

test("the note only says what they looked at, and only when asked", () => {
  const s = flow.init(), on = (k, v) => flow.on(k, v, s, {}, {}, {});
  on("open", "alarm");
  assert.deepEqual(flow.lines(s), []);
  const html = flow.view(s, { cardNote: () => "Not approved by your organisation yet" });
  assert.match(html, /Not approved by your organisation yet/); assert.match(html, /Where this comes from/); assert.match(html, /Checked \d+ \w+ 20\d\d/); assert.match(html, /tel:999/);
  assert.equal(on("open", "made-up"), undefined);
  on("seen", "alarm");
  assert.deepEqual(flow.lines(s).map((l) => [l.text, l.who]), [["Looked together at picture guides for the home: test the smoke alarm.", "both"]]);
  on("fix", "alarm");
  assert.match(flow.view(s), /data-kind="contact"/);
  assert.equal(stateOf(SEED_CARDS.find((c) => c.id === "act-things")), "missing");
});

test("playing goes through every step in order and round again", () => {
  for (const g of GUIDES) {
    const p = { step: 0, f: g.steps[0].from, left: 0 }, steps = [0], frames = g.steps.reduce((n, s) => n + (s.to - s.from + 1) * (s.loop ?? 1), 0);
    for (let i = 0; i < frames; i++) { advance(p, g); assert.ok(p.f >= g.steps[p.step].from && p.f <= g.steps[p.step].to); if (steps.at(-1) !== p.step) steps.push(p.step); }
    assert.deepEqual([steps, p.f], [[...g.steps.keys(), 0], g.steps[0].from], g.id);
  }
});
