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
