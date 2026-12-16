// Motion and the AI processing card (working.js), and the Get ready layout.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { workingHtml, elapsedText } from "./public/working.js";

const src = (f) => readFileSync(new URL(`./public/${f}`, import.meta.url), "utf8");

test("reduced motion turns the animations off", () => {
  const css = src("styles.css");
  assert.match(css, /@media \(prefers-reduced-motion:reduce\)\{\*\{animation-duration:\.01ms!important;transition:none!important\}\}/);
  const working = src("working.js");
  assert.match(working, /export function landed\(el\) \{\r?\n  if \(calm\(\) \|\| !el\) return;/);
  assert.match(working, /if \(!calm\(\)\) step\.animate/);
  // Every Web Animations call on the session screen and its demos sits behind a reduced-motion check.
  for (const f of ["liveview.js", "demo.js", "fixlist.js"]) {
    const s = src(f);
    const still = s.indexOf("if (calm()) return dlg;"); // demo.js: the moving demo is never started with reduced motion
    for (const m of s.matchAll(/\.animate\(/g)) {
      if (still > 0 && m.index > still) continue;
      const before = s.slice(Math.max(0, m.index - 1000), m.index);
      assert.match(before, /reduced\(\)|calm\(\)|calm\.matches|prefers-reduced-motion/, `${f}: an animation without a reduced-motion check`);
    }
  }
});

test("the processing card: steps, time so far, a bar, shimmering lines", () => {
  const h = workingHtml(["Reading…", "Writing…", "Checking…"]);
  assert.match(h, /data-ai-wait/);
  assert.match(h, /role="status"/);
  assert.equal((h.match(/<li/g) ?? []).length, 3);
  assert.match(h, /class="ai-time/);
  assert.match(h, /class="skel shimmer"/);
  assert.doesNotMatch(workingHtml(["Reading…"], true), /skel/);
  assert.equal(elapsedText(7.4), "7s");
  assert.equal(elapsedText(75), "1m 15s");
});

test("every AI wait uses the processing card", () => {
  // Each call to an AI route has aiWorking, busy, spinner or workingHtml shortly before it.
  const AI = /(api|post)\("\/api\/(write|tell|elaborate|edit|prepare|guide|handout|assistant|search|digest|weekly\/summary|guided\/questions|guided\/draft)"/g;
  const files = ["app.js", "assistant.js", "fixlist.js", "flags.js", "guideview.js", "search.js", "digest.js", "weekly.js", "guided.js"];
  let calls = 0;
  for (const f of files) {
    const s = src(f);
    for (const m of s.matchAll(AI)) {
      calls++;
      if (m[2] === "search" && !/ai: true/.test(s.slice(m.index, m.index + 60))) continue; // the plain search is not AI
      if (m[2] === "digest" && !/ai: true/.test(s.slice(m.index, m.index + 40))) continue;
      const before = s.slice(Math.max(0, m.index - 1500), m.index);
      const drawnBy = f === "assistant.js" || (f === "guided.js" && /draw\(true\)/.test(before)); // these redraw with the card from their busy state
      assert.ok(drawnBy || /aiWorking\(|busy\(|spinner\(|workingHtml\(|show\("working"\)/.test(before), `${f}: ${m[0]} has no processing card`);
    }
  }
  assert.ok(calls >= 15);
  assert.match(src("assistant.js"), /aiWorking\(wait,/);
  assert.match(src("guided.js"), /workingHtml\(\["Finding extra questions/);
  assert.match(src("guided.js"), /workingHtml\(\["Reading your answers/);
  assert.match(src("aiui.js"), /export const spinner = \(text\) => workingHtml\(\[text\], true\);/);
  assert.match(src("boxai.js"), /if \(s === "working"\) aiWorking\(work,/);
});

test("Get ready: one Start, in the bottom bar; Before you go short, questions folded, the rest under More", () => {
  const app = src("app.js"), page = app.slice(app.indexOf("async function prep("), app.indexOf('app.querySelector("#paper-print").onclick'));
  const more = page.indexOf('id="more-prep"'), paper = page.indexOf("No signal where you are going?");
  assert.equal(page.split("vs-go").length, 2, "one Start button (mockups/session, direction A)");
  assert.ok(page.indexOf("vs-go") > more && /class="vs-bar"[^`]*Start the visit/.test(page), "in the bar at the bottom, the one main action");
  assert.ok(paper > more, "the paper sheet is under More");
  assert.match(page, /moreQuestions\(openItems\(r\), p\.questions, first\(r\)\)/, "3 questions show; any more are listed as only if there's time");
  assert.match(page, /More from the guide, only if there's time/);
  assert.match(app, /<summary>More questions \(optional\)<\/summary>/);
  assert.match(page, /class="gr-ans"[^>]*hidden><\/textarea>/, "no answer boxes until asked");
  assert.match(page, /Answer now \(optional\)/);
  assert.match(page, /Also check in on: /);
  assert.match(app, /<h2 class="gr-bg">Before you go<\/h2>\$\{personCard\(r, first\(r\)\)\}\$\{g\.know\?\.length \? `[^`]*\$\{knowLines\(g\.know\.map/);
  assert.match(page, /Also check in on: \$\{p\.checkIns\.map\(\(c\) => esc\(checkInName\(c\)\)\)/);
});
