import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SCHEMES, LOOKS, SEE_THROUGH, schemeVars, contrast, over } from "./public/themes.js";

// See-through cards (Soft and Glass) over every background, in every colour scheme, light and dark: writing must still pass WCAG AA.
// What can sit under a card: the page colour, the soft tints the Sunrise, Hills, Dots and Waves designs are drawn from,
// and an own picture faded into the page colour (at least 92%, shell.js FADE), at its darkest or lightest.
const css = readFileSync(new URL("./public/styles.css", import.meta.url), "utf8");
const varsOf = (block) => Object.fromEntries([...block.matchAll(/(--[\w-]+):(#[0-9a-f]{6})\b/gi)].map((m) => [m[1], m[2]]));
const block = (from, sel) => { const i = css.indexOf(sel, from); return varsOf(css.slice(i, css.indexOf("}", i))); };
// Allotment: :root and [data-theme=dark]. Your day (phones, or anyone who picks it in Settings > Design): html[data-skin=paper], over Allotment.
const PHONE_AT = css.indexOf(":root:where([data-skin=paper]){");
const LAPTOP = { light: block(0, ":root{"), dark: { ...block(0, ":root{"), ...block(0, "[data-theme=dark]{") } };
const BASES = { laptop: LAPTOP, phone: { light: { ...LAPTOP.light, ...block(PHONE_AT, ":root:where([data-skin=paper]){") }, dark: { ...LAPTOP.dark, ...block(PHONE_AT, ":root:where([data-skin=paper]){"), ...block(PHONE_AT, ":where([data-skin=paper])[data-theme=dark]{") } } };
const SLOTS = ["teal", "sky", "indigo", "violet", "pink"];
const cases = [["", undefined, "Pathway (default)", 4.5], ...SCHEMES.filter((s) => s.key).map((s) => [s.key, undefined, s.name, s.aa ?? 4.5]), ...["#ffff00", "#000000", "#777777"].map((c) => ["custom", c, `Custom ${c}`, 4.5])];

function failures(key, hex, aa) {
  const bad = [];
  for (const [lookName, BASE] of Object.entries(BASES)) for (const mode of ["light", "dark"]) {
    const v = { ...BASE[mode], ...schemeVars(key, mode, hex) }, m = LOOKS[lookName][mode], card = v["--card"] ?? m.card;
    const unders = [v["--bg"], ...SLOTS.map((c) => v[`--c-${c}-soft`]), over(v["--bg"], "#000000", 92), over(v["--bg"], "#ffffff", 92)];
    const inks = [["grey writing", v["--muted"] ?? m.muted, 4.5], ["writing", v["--ink"], aa], ["--brand-text", v["--brand-text"], aa], ...SLOTS.map((c) => [`--c-${c}-ink`, v[`--c-${c}-ink`], aa]),
      ["green words", v["--green-ink"], 4.5], ["amber words", v["--amber-ink"], 4.5], ["red words", v["--red-ink"], 4.5]].filter(([, c]) => c);
    for (const [look, pct] of Object.entries(SEE_THROUGH)) for (const u of unders) {
      const bg = over(card, u, pct);
      for (const [what, c, min] of inks) if (contrast(c, bg) < min) bad.push(`${lookName} ${mode} ${look}: ${what} ${c} on ${bg} (card over ${u}) is ${contrast(c, bg).toFixed(2)}, needs ${min}`);
    }
  }
  return bad;
}

test("styles.css gives the test its page colours", () => {
  for (const [lookName, BASE] of Object.entries(BASES)) for (const mode of ["light", "dark"]) for (const k of ["--card", "--bg", "--ink", "--muted", "--c-teal-soft", "--red-ink"]) assert.ok(BASE[mode][k], `${lookName} ${mode} ${k}`);
  assert.ok(PHONE_AT > 0, "styles.css has the Your day block");
  assert.equal(BASES.phone.light["--bg"], LOOKS.phone.light.bg); assert.equal(BASES.laptop.dark["--card"], LOOKS.laptop.dark.card); // themes.js matches styles.css
});
for (const [key, hex, name, aa] of cases)
  test(`see-through cards: ${name} writing passes contrast on every background`, () => assert.deepEqual(failures(key, hex, aa), []));
test("solid is the card colour itself, and glass lets more through than soft", () => {
  assert.equal(over("#232830", "#ff0000", SEE_THROUGH.solid), "#232830");
  assert.ok(SEE_THROUGH.glass < SEE_THROUGH.soft && SEE_THROUGH.soft < 100);
});

test("a folded write-up card's preview is cut at 2 lines, never painted over the line under it", () => {
  const rec = readFileSync(new URL("./public/redesign/records.css", import.meta.url), "utf8");
  const rule = rec.match(/#wu-form \.wu-prev\{[^}]*line-clamp:2[^}]*\}/)?.[0] ?? "";
  assert.ok(rule, "the preview is clamped to 2 lines");
  assert.match(rule, /overflow:hidden/); // with overflow visible, line 3 is drawn over "Needed: …"
});
