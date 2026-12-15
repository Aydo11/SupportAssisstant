// "Tell me and fill the gaps": one numbered path, one main button that says what happens next, a status in words on every part,
// Needed and Check this parts open in place, and each still-needed question goes to its exact box.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PARTS, GROUPS, writeUpGaps, partStatus, partInPlace, partHints, gapBoxes, goLabel, pathSteps, nextMove } from "./public/writeup.js";

const app = readFileSync(new URL("./public/app.js", import.meta.url), "utf8"), css = readFileSync(new URL("./public/styles.css", import.meta.url), "utf8");
const gap = (key, part = "did") => ({ key, part, ask: key });

test("the numbered path: tell, then answer what's still needed (n left), then write; one step is 'now'", () => {
  const states = (x) => pathSteps(x).map((s) => s.state);
  assert.deepEqual(states({ recap: "Met Dee at 2pm", told: "", left: 3 }), ["now", "later", "later"]);
  const after = pathSteps({ recap: "Met Dee at 2pm", told: "Met Dee at 2pm", left: 3 });
  assert.deepEqual(after.map((s) => s.state), ["done", "now", "later"]);
  assert.equal(after[1].text, "Answer what's still needed (3 left)");
  assert.deepEqual(states({ recap: "Met Dee at 2pm", told: "Met Dee at 2pm", toCheck: 2, left: 0 }), ["now", "later", "later"]); // filled parts to check first
  assert.deepEqual(states({ recap: "Met Dee at 2pm", told: "Met Dee at 2pm", left: 0 }), ["done", "done", "now"]);
  assert.deepEqual(states({ recap: "x", told: "x", left: 0, written: true }), ["done", "done", "done"]);
  assert.deepEqual(states({ recap: "", told: "", left: 0 }), ["done", "done", "now"]); // filled by hand: nothing to tell
  for (const x of [{ recap: "a" }, { recap: "a", told: "a", left: 2 }, { recap: "a", told: "a" }]) assert.equal(pathSteps(x).filter((s) => s.state === "now").length, 1);
});

test("one main button, and it says what happens next", () => {
  const left = [gap("safeguarding", "safe"), gap("words", "say"), gap("home", "seem")];
  assert.equal(goLabel(nextMove({ recap: "Met Dee", told: "" })), "Next: fill the boxes from what you said");
  assert.equal(goLabel(nextMove({ recap: "Met Dee", told: "Met Dee", toCheck: 2 })), "Next: check what I filled in");
  assert.equal(goLabel(nextMove({ recap: "Met Dee", told: "Met Dee", left })), "Next: answer what's still needed (3 left)");
  assert.equal(goLabel(nextMove({ recap: "Met Dee", told: "Met Dee", left: [] })), "Write my note");
  assert.equal(goLabel(nextMove({ left: [] }), true), "Write my note again");
  assert.equal(goLabel(nextMove({ left: [], offline: true })), "Keep it on this phone until there's signal");
  // The Tell me box has no button of its own (Write my note reads it); while filled-in sections wait, their confirm is the only main button.
  assert.doesNotMatch(app, /elBtn\("tell"/);
  assert.match(app, /\$\("#go"\)\.hidden = toCheck > 0; \/\/ one main button at a time/);
});

test("every part shows its status in words, and only Needed and Check this open in place", () => {
  const gaps = writeUpGaps({}, []);
  assert.deepEqual(partStatus("did", { gaps }).label, "Needed");
  assert.deepEqual(partStatus("rdid", { toCheck: true, filled: true }).label, "Check this");
  assert.deepEqual(partStatus("rdid", { filled: true }).label, "Done");
  assert.deepEqual(partStatus("proof", {}).label, "Optional");
  assert.deepEqual(["needed", "check", "done", "optional"].map(partInPlace), [true, true, false, false]);
  // A one-line hint of what to write, on every part.
  const hints = partHints("Dee");
  for (const k of PARTS) assert.ok(hints[k]?.length > 10, k);
  assert.match(hints.did, /What you did together today, e\.g\. 'Rang the drop-in together and booked Thursday 11am'/);
  assert.match(hints.rdid, /Dee/);
  // The page: path first, then the 3 sections, then the one button.
  const at = (s) => app.indexOf(s);
  assert.ok(at('id="wr-path"') > 0 && at('id="wr-path"') < at("tellCard({ first })"));
  assert.ok(at('id="wu-secs"') > 0 && at('id="wu-secs"') < at('id="go">Write my note'));
});

test("each still-needed question goes to its exact box", () => {
  const keys = new Set([...writeUpGaps({}, [], { goalsNeeded: true }).map((g) => g.key), "didWords", "residentWords", "sgWords", "present", "presented", "home", "risk", "goal", "time", "timeTotal", "longVisit", "visit", "date", "safeguarding"]);
  for (const k of keys) {
    const boxes = gapBoxes(k);
    assert.ok(boxes.length, `no box for ${k}`);
    for (const s of boxes) {
      const id = s.match(/^#(\w+)$/)?.[1], name = s.match(/^\[name="(\w+)"\]$/)?.[1];
      if (id) assert.ok(new RegExp(`id(="|: ")${id}"`).test(app) || /^(tm|n)0$/.test(id), `#${id} is not on the page`);
      else assert.ok(name && app.includes(`"${name}"`), `${s} is not on the page`);
    }
  }
  assert.match(app, /data-gap-key="\$\{x\.key\}"/); // the question itself is the button
  assert.match(app, /classList\.add\("flash"\)/);
});

test("3 sections, one confirm each, answers as chips, optional questions folded", () => {
  assert.deepEqual(GROUPS.map(([name]) => name), ["About the visit", "What happened", "What's next"]);
  // One "This section is right" per section, which confirms every box in it filled from the recap; the per-box Looks right is hidden.
  assert.equal((app.match(/data-sec-ok=/g) ?? []).length, 1); // in the section template, so one per section
  assert.match(app, /querySelectorAll\("\.tell-mark \[data-tell-ok\]"\)\.forEach\(\(t\) => t\.click\(\)\)/);
  assert.match(css, /\.wu-group \.tell-mark \[data-tell-ok\]\{display:none\}/);
  // Done parts under "See what's done", empty optional ones under "Add more (optional)"; optional questions inside parts fold too.
  assert.match(app, /See what's done/);
  assert.match(app, /Add more \(optional\) \(<span data-n>/);
  for (const q of ["how ${esc(first)} felt it went", "whose idea, how big a step"]) assert.ok(app.includes(`Add more (optional): ${q}`), q);
  // Tap answers look like chips: the native tick box is hidden but still there for keyboards and screen readers.
  assert.match(css, /\.wu-group \.choices \.check input\{position:absolute;opacity:0/);
  assert.match(css, /\.wu-group \.choices \.check:has\(input:focus-visible\)\{outline/);
  // The still-needed questions sit in their own section.
  assert.match(app, /secEl\(g\)\.querySelector\("\.wg-asks"\)\.innerHTML = rows\.filter\(\(x\) => ks\.includes\(x\.part\)\)/);
});
