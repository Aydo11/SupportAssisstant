// Settings > Design (public/designs.js): the look, the session screen and the profile layout are saved choices on this device.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DESIGNS, PROFILES, PREVIEW, skinFor, pick, preview } from "./public/designs.js";
import { LAYOUTS, layoutIn, setLayout } from "./public/livegame.js";

const src = (f) => readFileSync(new URL(`./public/${f}`, import.meta.url), "utf8");
const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };

test("the look fits the screen by default and can be picked on any device", () => {
  assert.equal(skinFor("", true), "paper", "phones open in Your day");
  assert.equal(skinFor("", false), "allot", "tablets and laptops open in Allotment");
  assert.equal(skinFor("paper", false), "paper");
  assert.equal(skinFor("allot", true), "allot");
  assert.equal(skinFor("nonsense", true), "paper", "an unknown value fits the screen");
  assert.equal(pick(DESIGNS, "paper"), "paper");
  assert.equal(pick(PROFILES, "three"), "three");
  assert.equal(pick(PROFILES, "<script>"), "", "only a listed value is saved");
});

test("the session screen is saved per worker on this device", () => {
  const s = store();
  setLayout(s, "jo", "list"); setLayout(s, "sam", "cards");
  assert.equal(layoutIn(s, "jo"), "list");
  assert.equal(layoutIn(s, "sam"), "cards");
  assert.equal(layoutIn(s, "kim"), "rail", "someone who never chose gets the default");
  assert.deepEqual(JSON.parse(s.getItem("sessionLayout")), { jo: "list", sam: "cards" });
});

test("every choice has a name, a line saying what it is, and a drawing", () => {
  for (const [g, list] of [["design", DESIGNS], ["session", LAYOUTS], ["profile", PROFILES]]) {
    for (const [k, name, what] of list) {
      assert.ok(name && what, `${g} ${k}: name and words`);
      assert.ok(PREVIEW[g][k], `${g} ${k}: a drawing`);
      assert.match(preview(g, k), /^<svg class="dz-mini"[^>]*aria-hidden="true"/, "the drawing is decoration: the words say it");
    }
  }
  assert.deepEqual(LAYOUTS.map(([k]) => k), ["rail", "list", "classic", "route", "cards", "climb"]);
});

test("Settings offers the three choices, saved straight away, and the page reads them before it paints", () => {
  const app = src("app.js"), html = src("index.html"), css = src("styles.css"), shell = src("shell.js");
  assert.match(app, /<h2>Design<\/h2>/);
  for (const h of ["Look", "Session screen", "Profile layout"]) assert.ok(app.includes(`"${h}"`), h);
  assert.match(app, /setLayout\(localStorage, u\.username, v\)/);
  assert.match(app, /setLook\(\{ \[g\]: pick\(/);
  assert.match(html, /setAttribute\("data-skin"/, "index.html sets the look before the page paints");
  assert.match(shell, /d\.dataset\.skin = skinFor\(l\.design, PHONE\.matches\)/);
  assert.match(shell, /"profile"\]\) l\[k\]/, "the profile layout is set on the page");
  // Your day's colours apply by choice, as weak as Allotment's, so a colour scheme from Settings still wins.
  assert.match(css, /:root:where\(\[data-skin=paper\]\)\{/);
  assert.match(css, /:where\(\[data-skin=paper\]\)\[data-theme=dark\]\{/);
  assert.doesNotMatch(css, /@media \(max-width:599px\)\{\s*:root\{\s*--rail/, "the phone-only look block is gone");
});
