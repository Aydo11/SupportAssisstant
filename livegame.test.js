// Session layouts (public/livegame.js): Route, Cards, Climb and Classic share one session screen. Every check runs on each layout.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LAYOUTS, layoutIn, setLayout, designFor, sceneHtml, dockHtml, layoutC } from "./public/livegame.js";

const src = (f) => readFileSync(new URL(`./public/${f}`, import.meta.url), "utf8");
const DESIGNS = ["route", "cards", "climb"];
const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
const stages = [["checkin", "Check in"], ["focus", "Today's focus"], ["next", "Agree what's next"], ["felt", "How it felt"]];
const tasks = [0, 0, 0, 1, 2, 2, 3].map((n, i) => ({ i, stage: stages[n][0], s: i < 2 ? "done" : "", title: i === 0 ? "Ask: How did the budget go?" : `Task ${i}` }));
const x = (o = {}) => ({ first: "Alex", at: 2, total: tasks.length, marked: 2, cur: "checkin", mins: 20, visit: 60, signLeft: 70, pace: { title: "Talk", hint: "" },
  task: { s: "" }, last: false, guide: false, about: false, tasks,
  outs: [["done", "Done"], ["not", "Not today"], ["no", "They said no"]],
  stages: stages.map(([key, title], n) => ({ key, title, first: tasks.findIndex((t) => t.stage === key), end: tasks.findLastIndex((t) => t.stage === key) + 1, n: tasks.filter((t) => t.stage === key).length, marked: tasks.filter((t) => t.stage === key && t.s).length })), ...o });

test("the layout is each worker's own, Progress rail by default; Classic stays a choice", () => {
  const s = store();
  assert.equal(layoutIn(s, "jo"), "rail");
  assert.equal(designFor(layoutIn(s, "jo")), "", "Progress rail is the plain screen, no game scene");
  setLayout(s, "jo", "climb"); setLayout(s, "sam", "classic");
  assert.equal(layoutIn(s, "jo"), "climb");
  assert.equal(layoutIn(s, "sam"), "classic");
  assert.equal(designFor("classic"), "", "Classic draws no game scene");
  assert.equal(designFor("list"), "", "Visit list draws no game scene");
  setLayout(s, "jo", "nonsense");
  assert.equal(layoutIn(s, "jo"), "rail", "an unknown value falls back to Progress rail");
  assert.deepEqual(LAYOUTS.map(([, w]) => w), ["Progress rail", "Visit list", "Classic", "Route", "Cards", "Climb"]);
});

for (const d of DESIGNS) {
  test(`${d}: Worried? and the write-up time are always on screen, in words`, () => {
    const h = sceneHtml(d, x());
    assert.match(h, /data-gm-click="\.lv-worry"[^>]*>[^]*Worried\?/);
    assert.match(h, /Write-up and sign: 1 h 10 min left/);
    assert.match(h, /20 min/);
  });
  test(`${d}: every task can be reached from the scene by keyboard, with a label`, () => {
    const h = sceneHtml(d, x()), go = [...h.matchAll(/<[^>]*data-gm-go="(\d+)"[^>]*>/g)].map((m) => m[0]);
    if (d !== "cards") for (const t of tasks) assert.ok(go.some((g) => g.includes(`data-gm-go="${t.i}"`)), `${d}: task ${t.i} not reachable`);
    for (const g of go) { assert.match(g, /tabindex="0"/); assert.match(g, /aria-label="[^"]+"/); }
  });
  test(`${d}: the dock has every tool and outcome, with words, and safeguarding is never a "no"`, () => {
    const h = dockHtml(d, x());
    for (const w of ["Guide", "About Alex", "Their words", "Photo", "Note", "All tasks", "Done", "Not today", "They said no"]) assert.match(h, new RegExp(w), `${d}: ${w} missing`);
    const safe = dockHtml(d, x({ outs: [["done", "No worries"], ["not", "Not today"]] }));
    assert.match(safe, /No worries/);
    assert.doesNotMatch(safe, /data-gm-out="no"/);
  });
}

test("climb: one block per task, one flag per stage, rising each step", () => {
  const it = layoutC(x());
  assert.equal(it.filter((i) => i.k === "cube").length, tasks.length);
  assert.equal(it.filter((i) => i.k === "plat").length, stages.length);
  for (let i = 1; i < it.length; i++) assert.ok(it[i].y < it[i - 1].y && it[i].x > it[i - 1].x, "the stair always goes up and to the right");
});

test("no points or scores about the resident, and every animation respects reduced motion", () => {
  const g = src("livegame.js");
  assert.doesNotMatch(g, /\b(points|score|badge|XP|streak)\b/i);
  for (const m of g.matchAll(/\.animate\(/g)) {
    const before = g.slice(Math.max(0, m.index - 1200), m.index), fn = g.slice(g.lastIndexOf("\nexport function", m.index), m.index);
    if (/\bif \([^)]*\breduced\) return/.test(fn)) continue; // the whole function stops early with reduced motion
    assert.match(before, /reduced/, "an animation without a reduced-motion check");
  }
  assert.match(src("styles.css"), /prefers-reduced-motion:reduce\)\{\.gm-me \.gm-halo/);
});

test("the session screen and Settings both offer the layout, and switching keeps the visit", () => {
  const lv = src("liveview.js"), app = src("app.js");
  assert.match(lv, /role="group" aria-label="Session layout"/);
  assert.match(lv, /setLayout\(localStorage, who, layout\)/);
  assert.match(lv, /Nothing is lost/);
  assert.doesNotMatch(lv, /designOf|\?design=/, "the try-out ?design= switch is gone");
  assert.match(app, /Session screen/);
  assert.match(app, /data-dz="\$\{g\}"/);
  // The game layouts hide the classic bars but keep the stage counter and Skip for now.
  assert.match(src("styles.css"), /\.st-head>:not\(\.st-check\)\{display:none\}/);
  // A finished session shows the plain summary (centred, with its buttons on to the write-up) in every layout.
  assert.match(lv, /const showDesign = \(\) => \{ if \(design && !L\.end\) root\.dataset\.design = design; else delete root\.dataset\.design; \};/);
  assert.match(lv, /const drawGame = \(cur\) => \{[^\n]*\n    showDesign\(\);/);
});
