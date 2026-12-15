// "Tell me and fill the gaps": one numbered path, one main button that says what happens next, a status in words on every part,
// Needed and Check this parts open in place, and each still-needed question goes to its exact box.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PARTS, writeUpGaps, partStatus, partInPlace, partHints, gapBoxes, goLabel, pathSteps, nextMove } from "./public/writeup.js";

const app = readFileSync(new URL("./public/app.js", import.meta.url), "utf8");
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
  // The Tell me box has no button of its own (Write my note reads it), and the review hides the main button while it shows.
  assert.doesNotMatch(app, /elBtn\("tell"/);
  assert.match(app, /\$\("#go"\)\.hidden = true; \/\/ one main button at a time/);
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
  // The page: path first, the in-place parts above the one button, See everything after it.
  const at = (s) => app.indexOf(s);
  assert.ok(at('id="wr-path"') > 0 && at('id="wr-path"') < at("tellCard({ first })"));
  const go = at('id="go">Write my note');
  assert.ok(at('id="wu-todo"') < go && go < at('id="see-all"'));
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
