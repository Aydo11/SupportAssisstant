// Settings > Design (public/designs.js): the look and the profile layout are saved choices on this device.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DESIGNS, PROFILES, PREVIEW, skinFor, pick, preview } from "./public/designs.js";

const src = (f) => readFileSync(new URL(`./public/${f}`, import.meta.url), "utf8");
const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };

test("the look fits the screen by default and can be picked on any device", () => {
  assert.equal(skinFor("", true), "paper", "phones open in Your day");
  assert.equal(skinFor("", false), "allot", "tablets and laptops open in Allotment");
  assert.equal(skinFor("paper", false), "paper");
  assert.equal(skinFor("allot", true), "allot");
  assert.equal(skinFor("nonsense", true), "paper", "an unknown value fits the screen");
  assert.equal(pick(DESIGNS, "paper"), "paper");
  assert.equal(pick(PROFILES, "top"), "top");
  assert.equal(pick(PROFILES, "three"), "", "the old Side panel choice falls back to Fit the screen");
  assert.equal(pick(PROFILES, "<script>"), "", "only a listed value is saved");
});

test("every choice has a name, a line saying what it is, and a drawing", () => {
  for (const [g, list] of [["design", DESIGNS], ["profile", PROFILES]]) {
    for (const [k, name, what] of list) {
      assert.ok(name && what, `${g} ${k}: name and words`);
      assert.ok(PREVIEW[g][k], `${g} ${k}: a drawing`);
      assert.match(preview(g, k), /^<svg class="dz-mini"[^>]*aria-hidden="true"/, "the drawing is decoration: the words say it");
    }
  }
});

test("Settings offers the three choices, saved straight away, and the page reads them before it paints", () => {
  const app = src("app.js"), html = src("index.html"), css = src("styles.css"), shell = src("shell.js");
  assert.match(app, /<h2>Design<\/h2>/);
  assert.ok(app.includes('"Profile layout"'));
  assert.ok(!app.includes('"design", "Look"'), "the Look picker is now the Allotment and Your day themes");
  // Talk and Note is on trial beside the old session screen (the owner's choice, December 2026). Two choices only, and one goes when the trial ends.
  assert.deepEqual([...app.matchAll(/\["(\w*)", "(?:Step by step|Talk and Note[^"]*)"\]/g)].map((m) => m[1]), ["talk", ""], "the new screen first, the older one, and nothing else");
  assert.match(app, /setLook\(\{ \[g\]: pick\(PROFILES, v\) \}\)/);
  assert.match(shell, /theme: l\.design === "allot" \? "allotment" : "paper", design: ""/); // an old Look choice carries over
  assert.match(html, /setAttribute\("data-skin"/, "index.html sets the look before the page paints");
  assert.match(shell, /d\.dataset\.skin = skinFor\(l\.design, PHONE\.matches\)/);
  assert.match(shell, /"profile"\]\) l\[k\]/, "the profile layout is set on the page");
  // Your day's colours apply by choice, as weak as Allotment's, so a colour scheme from Settings still wins.
  assert.match(css, /:root:where\(\[data-skin=paper\]\)\{/);
  assert.match(css, /:where\(\[data-skin=paper\]\)\[data-theme=dark\]\{/);
  assert.doesNotMatch(css, /@media \(max-width:599px\)\{\s*:root\{\s*--rail/, "the phone-only look block is gone");
});
