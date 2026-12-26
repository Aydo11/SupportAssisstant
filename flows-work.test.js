// Work tools (strengths, cv): the note is exactly what was tapped or typed, nothing made up, no numbers kept.
import test from "node:test";
import assert from "node:assert/strict";
import { MORE_FLOWS } from "./public/flows/index.js";
import { cvText } from "./public/flows/cv.js";

const F = Object.fromEntries(MORE_FLOWS.map((f) => [f.id, f]));
const ctx = { first: "Jordan", me: "Sam", services: [] };
const root = (vals) => ({ querySelector: (sel) => (sel.slice(1) in vals ? { value: vals[sel.slice(1)] } : null) });
const tap = (f, s, k, v = "", vals = {}) => f.on(k, v, s, ctx, { value: v }, root(vals));

test("What am I good at? keeps only skills the tenant picks, in their words", () => {
  const f = F.strengths, s = f.init();
  tap(f, s, "done", "cooked"); tap(f, s, "skill", "Organised"); tap(f, s, "st-eg-cooked", "Sunday dinners for my nan");
  assert.match(String(tap(f, s, "st-noticed", "call 07700900123")), /leave out long numbers/);
  assert.deepEqual(f.lines(s).map((l) => l.text), ["Things they have done: cooked for other people.",
    'Example of "cooked for other people", in their words: "Sunday dinners for my nan"', "Skills they recognised in themselves: organised."]);
  tap(f, s, "done", "cooked"); assert.deepEqual(s.skills, []);
  assert.match(f.view(s, ctx), /What goes in the note/);
});

test("Build my CV uses only what was typed and keeps gap reasons off the note", () => {
  const f = F.cv, s = f.init();
  assert.match(String(tap(f, s, "add-job", "", { "cv-job-what": "" })), /Write what the job was/);
  tap(f, s, "add-job", "", { "cv-job-what": "Kitchen helper", "cv-job-when": "2019 to 2021" });
  tap(f, s, "gapwhy", "Looking after my health"); tap(f, s, "add-gap", "", { "cv-gap-when": "2021 to 2024" });
  for (const k of ["Kind", "Reliable", "Patient", "Caring"]) tap(f, s, "skill", k);
  assert.match(String(tap(f, s, "skill", "Teamwork")), /4 at most/);
  const t = cvText(s, "Jordan");
  assert.match(t, /^Jordan\nPhone: _+/); assert.match(t, /Kitchen helper \(2019 to 2021\)/); assert.match(t, /2021 to 2024: Looking after my health/);
  const note = f.lines(s).map((l) => l.text).join("\n");
  assert.doesNotMatch(note, /health/); assert.match(note, /kept on their copy only/);
});

import { example, EX } from "./public/flows/work-pay.js";
import { shopping } from "./public/flows/meal-week.js";
const svcs = [{ id: "ad", name: "Oakfield Advice", topics: ["benefits"], refer: ["worker"] }, { id: "fp", name: "Elm Pantry", topics: ["food"] }];
const sctx = { ...ctx, services: svcs };

test("Will work pay? uses labelled made-up figures, keeps them out of the note, and only drafts the calculation", () => {
  const f = F["work-pay"], s = f.init();
  const e = example(16);
  assert.equal(e.work, Math.round((16 * EX.pay * 52) / 12)); assert.ok(e.benefit < EX.benefit && e.left > EX.benefit);
  assert.equal(example(0).left, EX.benefit); assert.equal(example(99).h, 40);
  tap(f, s, "wp-hours", "20"); tap(f, s, "worry", "benefits");
  const html = f.view(s, sctx);
  assert.match(html, /made-up example, not your money/); assert.match(html, /better-off calculation/); assert.match(html, /Oakfield Advice/); assert.doesNotMatch(html, /Elm Pantry/);
  assert.match(html, /How much benefit would I keep/);
  const note = f.lines(s).map((l) => l.text).join("\n");
  assert.doesNotMatch(note, /£/); assert.match(note, /example figures only/); assert.match(note, /losing my benefits/);
});

test("Cheap meal week builds one shopping list, less what they have, with example prices", () => {
  const f = F["meal-week"], s = f.init();
  tap(f, s, "ml-0", "beans-toast"); tap(f, s, "ml-1", "jacket"); tap(f, s, "ml-2", "nope");
  assert.deepEqual(shopping(s).items.map(([id]) => id), ["bread", "beans", "spuds", "cheese"]);
  tap(f, s, "have", "cheese"); assert.equal(shopping(s).buy.length, 3);
  assert.match(String(tap(f, s, "ml-budget", "lots")), /Type the amount/); tap(f, s, "ml-budget", "1");
  const html = f.view(s, sctx);
  assert.match(html, /Example prices: made up/); assert.match(html, /about £2\.15 over\. Cheap swap: Tuesday's jacket potato with beans for beans on toast/); assert.match(html, /Elm Pantry/);
  assert.deepEqual(f.lines(s).map((l) => l.text), ["Meal plan: Monday beans on toast; Tuesday jacket potato with beans.",
    "Shopping list (example prices only, not checked in a shop): loaf of bread, tins of beans and bag of potatoes.", "Food money for the week, their figure: £1. Example list about £3.15: over it."]);
  assert.equal(f.nextUp(s), "Over the food money: try the cheap swap."); // two days is enough: never pushed for more
  tap(f, s, "ml-busy", "Beans on toast, and cook tomorrow"); assert.ok(f.lines(s).some((l) => l.text === `Backup if the kitchen is busy, their words: "Beans on toast, and cook tomorrow".`));
  assert.equal(f.nextUp(f.init()), "Pick a meal for any day you like.");
});

test("Get there on my own: steps in their words, a plan if it goes wrong, practice runs ticked off", () => {
  const f = F["get-there"], s = f.init();
  tap(f, s, "gt-to", "The college"); tap(f, s, "how", "Bus");
  tap(f, s, "idea", "Walk to the stop"); tap(f, s, "addstep", "", { "gt-step": "Get the 8 from the chip shop" }); tap(f, s, "up", "1");
  assert.deepEqual(s.steps, ["Get the 8 from the chip shop", "Walk to the stop"]);
  tap(f, s, "wrong", "late"); tap(f, s, "gt-w-late", "Text my worker");
  assert.match(String(tap(f, s, "gt-w-late", "ring 0121 496 0000")), /leave out long numbers/);
  tap(f, s, "run", "with"); tap(f, s, "went", "good");
  const t = f.lines(s).map((l) => l.text);
  assert.equal(t[0], 'Trip planned to "The college", by bus.');
  assert.match(t[2], /the bus or train is late or doesn't come: "Text my worker"/, "a refused number keeps the earlier answer");
  assert.match(t.at(-1), /^Practice run on .+: with my worker, went well\.$/);
  assert.match(f.view(s, sctx), /We don't show real fares/);
});
