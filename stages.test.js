// The staged session journey (stages.js), its guided help, the "Show me how" demos (demo.js) and tap-first chips.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkInName, knowLines, STAGES, GROUPS, stageAt, stageHref, taskStage, byStage, stageForTab, resumeStage, stageChecks, stageDone, signBlockers, stageBarHtml, stageGuide, CHIPS, whenChip } from "./public/stages.js";
import { writeUpFill, taskOut, liveSteps } from "./public/live.js";

const KEYS = ["ready", "checkin", "focus", "next", "felt", "tell", "check", "sign"];
const css = readFileSync(new URL("./public/styles.css", import.meta.url), "utf8");
const src = (f) => readFileSync(new URL(`./public/${f}`, import.meta.url), "utf8");

test("the 8 stages, in order, grouped Before / During / After, with their routes", () => {
  assert.deepEqual(STAGES.map((s) => s.key), KEYS);
  assert.deepEqual(STAGES.map((s) => s.title), ["Get ready", "Check in", "Today's focus", "Agree what's next", "How it felt", "Tell me and fill the gaps", "Check the note", "Read it back and sign"]);
  assert.deepEqual([...new Set(STAGES.map((s) => s.group))], GROUPS);
  assert.equal(stageHref("ready", "alex"), "#/prep/alex");
  assert.equal(stageHref("focus", "alex"), "#/live/alex/focus");
  assert.equal(stageHref("check", "alex"), "#/session/alex/check");
  // Session-screen tasks sort into stage order: check-in questions first, then focus, agree, how it felt.
  const tasks = [{ kind: "step", i: 0 }, { kind: "ask", id: "q1" }, { kind: "step", i: 1 }, { kind: "step", i: 2 }, { kind: "safe", id: "sg" }, { kind: "agree", id: "agree" }, { kind: "felt", id: "felt" }];
  const sorted = byStage(tasks).map((t) => taskStage(t, tasks));
  assert.deepEqual(sorted, [...sorted].sort((a, b) => stageAt(a) - stageAt(b)));
  assert.equal(taskStage(tasks[1], tasks), "checkin");
  assert.equal(taskStage(tasks[5], tasks), "next");
  assert.equal(taskStage(tasks[4], tasks), "felt");
});

test("each stage's checklist decides its tick", () => {
  assert.equal(stageDone("next", { next: [] }), false);
  assert.equal(stageDone("next", { next: [{ text: "Post the form", who: "Alex", due: "2026-12-20" }] }), false, "whose idea missing");
  assert.equal(stageDone("next", { next: [{ text: "Post the form", who: "Alex", due: "2026-12-20", idea: "theirs" }] }), true);
  assert.equal(stageChecks("felt", { safe: true, seemed: ["Settled"] }).filter((x) => x.ok).length, 2);
  assert.equal(stageDone("felt", { safe: true, seemed: ["Settled"], felt: "good" }), true);
  const bar = stageBarHtml({ id: "alex", current: "felt", state: { safe: true, seemed: ["Settled"], felt: "good" } });
  assert.match(bar, /aria-current="step"/);
  assert.match(bar, /data-stage="felt"[^>]*>.*?✓/s);
  assert.match(bar, /3 of 3 done/);
});

test("Sign is blocked until the required items are done, and only Sign", () => {
  const none = signBlockers({});
  assert.deepEqual(new Set(none.map((x) => x.stage)), new Set(["focus", "next", "felt", "tell", "check"]));
  assert.ok(none.every((x) => x.text.length > 10));
  const all = { tasks: [{ stage: "focus", focus: true, s: "done" }], next: [{ text: "Post the form", who: "Alex", due: "2026-12-20" }], safe: true, words: "\"I feel better\"", noteWritten: true, mustFix: false };
  assert.deepEqual(signBlockers(all), []);
  assert.equal(signBlockers({ ...all, mustFix: true }).length, 1);
  assert.equal(signBlockers({ ...all, tasks: [], outcome: "Payment plan agreed" }).length, 0, "an outcome written in the write-up counts");
  // Skipping a stage never stops moving on: only the Sign list reads these.
  assert.equal(signBlockers({ ...all, safe: false })[0].stage, "felt");
});

test("old links land on the right stage", () => {
  assert.equal(stageForTab("session", ""), "tell");
  assert.equal(stageForTab("session", "rdid"), "tell"); // a write-up part
  assert.equal(stageForTab("session", "visit"), "tell");
  assert.equal(stageForTab("session", "note"), "sign");
  assert.equal(stageForTab("check", ""), "sign");
  assert.equal(stageForTab("live", ""), "checkin");
  assert.equal(stageForTab("live", "focus"), "focus");
  // The fix list's About the visit link no longer collides with the Check the note stage.
  assert.match(src("fixlist.js"), /x\.step === "check" \? "visit"/);
});

test("a draft carries on at the stage it was left on", () => {
  assert.equal(resumeStage({ stage: "felt" }), "felt");
  assert.equal(stageForTab("live", "", "felt"), "felt");
  assert.equal(stageForTab("session", "", "check"), "check");
  assert.equal(resumeStage({ live: { end: 1 } }), "tell");
  assert.equal(resumeStage({}), "ready");
});

test("the 1.5-hour timer chip has a place on every stage's bar", () => {
  for (const k of KEYS) assert.match(stageBarHtml({ id: "alex", current: k }), /data-clock/, k);
});

test("every stage is guided: what to do, why, numbered prompts, a tip, a done line; the bubble uses their first name", () => {
  for (const k of KEYS) {
    const g = stageGuide(k, { first: "Casey", focus: "Money and rent" });
    assert.ok(g.todo.length > 10 && g.why.length > 10, k);
    assert.ok(g.prompts.length >= 1, k);
    assert.ok(g.tips.length >= 1, k);
    assert.match(g.done, /^Done: next, /, k);
    if (g.say) assert.match(g.say, /Casey/, `${k}: ${g.say}`);
  }
  assert.ok(KEYS.filter((k) => stageGuide(k, { first: "Casey" }).say).length >= 6);
});

test("every answer box on the stage cards has an example placeholder", () => {
  const live = src("liveview.js"), agree = live.slice(live.indexOf('if (t.kind === "agree")'), live.indexOf('if (t.kind === "felt") return'));
  const felt = live.slice(live.indexOf('if (t.kind === "felt") return'), live.indexOf('if (t.kind === "ask") {'));
  for (const part of [agree, felt]) for (const box of part.match(/<textarea[^>]*>/g)) assert.match(box, /placeholder="e\.g\. /);
});

test("chip taps feed the write-up exactly as typing does", () => {
  const typed = { n0: "Post the form", w0: "Alex", d0: "2026-12-20", i0: "theirs", presented: ["Settled"] };
  const tapped = writeUpFill({}, { steps: [], live: { out: [], caps: [], next: [{ text: "Post the form", who: "Alex", due: "2026-12-20", idea: "theirs" }], seemed: ["Settled"] }, first: "Alex", me: "Jo Bloggs" });
  for (const [k, v] of Object.entries(typed)) assert.deepEqual(tapped[k], v, k);
  // Who and when chips give the same words a worker would type.
  assert.deepEqual(CHIPS.who("Alex", "Jo Bloggs").map(([, v]) => v), ["Alex", "Jo Bloggs", "Alex and Jo Bloggs", "Our service"]);
  assert.equal(whenChip(1, "2026-12-13"), "2026-12-14");
  assert.equal(whenChip(7, "2026-12-13"), "2026-12-20");
  assert.equal(whenChip(0, "2026-12-13", "2026-12-17"), "2026-12-17");
  // Something typed first is never replaced by a tap.
  assert.equal(writeUpFill({ n0: "Typed step" }, { steps: [], live: { out: [], caps: [], next: [{ text: "Tapped" }] }, first: "Alex", me: "Jo" }).n0, undefined);
  // The write-up opened before a step was agreed: the app's suggestion filled the box. The step agreed after replaces it.
  const steps = liveSteps({ mainFocus: "Money" }), L = { out: { 0: { s: "not" } }, caps: [], next: [] }, saved = {};
  Object.assign(saved, writeUpFill(saved, { steps, live: L, first: "Alex", me: "Jo" }));
  assert.ok(saved.n0 && saved.nSuggested.includes(saved.n0));
  L.next.push({ text: "Alex to ring the bank", who: "Alex", due: "2026-12-17", idea: "theirs" });
  Object.assign(saved, writeUpFill(saved, { steps, live: L, first: "Alex", me: "Jo" }));
  assert.deepEqual([saved.n0, saved.w0, saved.d0, saved.n1], ["Alex to ring the bank", "Alex", "2026-12-17", ""]);
  // A suggestion the worker changed is theirs: kept.
  const own = { n0: "Alex to ring the bank today", nSuggested: ["Try again: Check in"] };
  assert.equal(writeUpFill(own, { steps, live: { ...L, next: [{ text: "Other" }] }, first: "Alex", me: "Jo" }).n0, undefined);
});

test("tap targets are at least 44px; chips are buttons with aria-pressed", () => {
  for (const rule of [/\.chips\.tap \.chip \{ min-height: 44px/, /\.stage-bar a\{[^}]*min-height:44px/, /\.demo-ctl \.btn\{min-height:44px/, /\.lv-more-menu>\*\{[^}]*min-height:44px/, /\.lv-count\{[^}]*min-height:44px/])
    assert.match(css, rule);
  const live = src("liveview.js");
  for (const attr of ["data-ag", "data-seem", "data-felt"]) assert.match(live, new RegExp(`<button type="button" class="[^"]*" ${attr}=[^>]*aria-pressed`));
  // Pressed chips show a tick too, so colour is never the only signal.
  assert.match(css, /\.chips\.tap \.chip\[aria-pressed="true"\]::before\{content:"✓ "\}/);
});

test("Show me how: every stage has a demo script, made-up data only, a still version for reduced motion", async () => {
  globalThis.matchMedia ??= () => ({ matches: false });
  const { DEMOS, DEMO_PERSON, demoScreen, demoStill, practiceNext } = await import("./public/demo.js");
  for (const k of KEYS) {
    assert.ok(DEMOS[k]?.length >= 3, k);
    const html = demoScreen(k);
    for (const x of DEMOS[k]) { const want = x.at.startsWith(".") ? x.at.slice(1).split(".")[0] : x.at.match(/"(.+)"/)[1]; assert.ok(html.includes(want), `${k}: ${x.at}`); }
    // reduced motion: a numbered still list of the same steps
    const still = demoStill(k);
    assert.equal((still.match(/<li>/g) ?? []).length, DEMOS[k].length);
    assert.match(still, /class="demo-n">1</);
    assert.ok(!/Alex|Robin|Kit|Dee|Sam/.test(html), `${k} uses only the made-up person`);
  }
  assert.equal(DEMO_PERSON.first, "Casey");
  // practice moves on only for the highlighted thing
  assert.equal(practiceNext("next", 0, DEMOS.next[0].at), 1);
  assert.equal(practiceNext("next", 0, ".nope"), 0);
  // a demo never touches real data: no store, network or session imports
  const demo = src("demo.js");
  assert.doesNotMatch(demo, /localStorage|sessionStorage|indexedDB|fetch\(|\/api\/|from "\/app\.js"|from "\/store/);
  assert.match(demo, /Demo: made-up data/);
  assert.match(demo, /Practice: nothing is saved/);
  assert.match(demo, /prefers-reduced-motion: reduce/);
});

test("motion respects reduced motion: no buzz, no shake, still demos", () => {
  const live = src("liveview.js"), app = src("app.js");
  assert.match(live, /const buzz = \(\) => !reduced\(\) && navigator\.vibrate/);
  assert.match(app, /if \(!calm\.matches\) \{ box\.animate\(/);
});

test("Get ready in plain words: check-ins are just the area; What to know has 3 lines, no score twice, codes in brackets", () => {
  assert.equal(checkInName("Isolation 2/10: one question on how the week was"), "Isolation");
  assert.equal(checkInName("Mental health (6)"), "Mental health");
  const lines = knowLines(["Money and rent scored 8/10 on the risk assessment.", "Money and rent: 8 (form: 4/5)", "WR-11 Support plan: 1) Pay rent on time.", "Money and rent: 7 (past arrears, no budget).", "Prefers mornings."]);
  assert.deepEqual(lines, ["Money and rent scored 8/10 on the risk assessment.", "Support plan (WR-11): Pay rent on time.", "Money and rent: past arrears, no budget."]);
});

test("the session counts tasks within each stage, and asks at most 3 questions", () => {
  const live = src("liveview.js"), app = src("app.js");
  assert.match(live, /const inStage = \(t\) => `\$\{STAGES\[stageAt\(stageOf\(t\)\)\]\.title\} · \$\{ofStage\(t\)\.indexOf\(t\) \+ 1\} of \$\{ofStage\(t\)\.length\}`/);
  assert.doesNotMatch(live, /Task \$\{tasks\.indexOf/);
  assert.match(src("timeline.js"), /export const ASK_MAX = 3;/);
  assert.doesNotMatch(app, /readyQuestions\([^)]*, 5,/); // the write-up asks the same 3, not 5
  assert.doesNotMatch(app, /readyQuestions\(openItems\(r\), (r\.prep|p)\.questions, 5,/);
  // A 6-step guide with 3 questions: no stage has more than 4 tasks.
  const tasks = [{ kind: "step", i: 0 }, ...[1, 2, 3].map((n) => ({ kind: "ask", id: `q${n}` })), ...[1, 2, 3, 4, 5].map((i) => ({ kind: "step", i })), { kind: "safe", id: "sg" }, { kind: "agree", id: "agree" }, { kind: "felt", id: "felt" }];
  const per = {}; for (const t of tasks) per[taskStage(t, tasks)] = (per[taskStage(t, tasks)] ?? 0) + 1;
  assert.ok(Object.values(per).every((n) => n <= 4), JSON.stringify(per));
});

test("the tap-first cards count as done once their taps are in", () => {
  assert.ok(!taskOut({ kind: "agree", id: "agree" }, { next: [] }));
  assert.equal(taskOut({ kind: "agree", id: "agree" }, { next: [{ text: "Post the form" }] }).s, "done");
  assert.equal(taskOut({ kind: "felt", id: "felt" }, { felt: { pick: "good" } }).s, "done");
  assert.ok(!taskOut({ kind: "felt", id: "felt" }, { seemed: ["Settled"] })); // the worker's view is not their answer
  assert.match(src("styles.css"), /\.lv-tog-b\{/); // its own class: .lv-tick is the task list's
});

test("the stage bar says what is still to do in each stage", () => {
  const html = stageBarHtml({ id: "dee", current: "felt", state: { tasks: [{ stage: "checkin", s: "done" }] } });
  assert.match(html, /data-stage="checkin" title="Still to do: [^"]*Asked what&#39;s gone well/);
});

test("a time guide adds up to about an hour, and a short visit gets a gentle word", async () => {
  const { VISIT_MINS, timeGuide, shortVisit } = await import("./public/stages.js");
  assert.equal(VISIT_MINS, 55);
  assert.match(timeGuide(), /^Check in about 10 min · Today's focus about 30 min/);
  assert.match(shortVisit(8, "Dee"), /8 minutes.*Dee had to go/);
  assert.equal(shortVisit(45), "");
});

test("the visit's main job is under Today's focus, even when it is the guide's last step", () => {
  const tasks = [{ kind: "step", i: 0 }, { kind: "step", i: 1 }, { kind: "step", i: 2, focus: true }];
  assert.equal(taskStage(tasks[2], tasks), "focus");
});
