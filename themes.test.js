import test from "node:test";
import assert from "node:assert/strict";
import { SCHEMES, LOOKS, schemeVars, schemeCss, contrast, customNote } from "./public/themes.js";

// Every colour scheme, in light and dark mode, on the laptop (Allotment) and phone (Your day) surfaces, against WCAG AA (High contrast against 7:1).
// Writing needs 4.5:1, focus rings and fills behind icons 3:1.
const custom = ["#1f8a70", "#ffff00", "#a0e0ff", "#000000", "#ffffff", "#777777", "#ff0000"];
const cases = [...SCHEMES.filter((s) => s.key).map((s) => [s.key, undefined, s.name, s.aa ?? 4.5]), ...custom.map((c) => ["custom", c, `Custom ${c}`, 4.5])];

function failures(key, hex, aa) {
  const bad = [];
  for (const [lookName, look] of Object.entries(LOOKS)) for (const mode of ["light", "dark"]) {
    const v = schemeVars(key, mode, hex), m = look[mode];
    const muted = v["--muted"] ?? m.muted, places = [m.card, m.bg, m.soft, m.raised, m.rail, m.side];
    const need = (what, a, b, min) => contrast(a, b) >= min || bad.push(`${lookName} ${mode} ${what}: ${a} on ${b} is ${contrast(a, b).toFixed(2)}, needs ${min}`);
    for (const k of ["--btn", "--btn-hover", "--brand-hover"]) need(`white words on ${k}`, "#ffffff", v[k], aa);
    for (const s of ["#ffffff", look.light.card, look.dark.card, look.dark.bg]) need("--brand ring/fill", v["--brand"], s, 3);
    for (const s of [...places, v["--brand-soft"]]) need("--brand-text", v["--brand-text"], s, aa);
    const softs = [v["--brand-soft"]];
    for (const c of ["teal", "sky", "indigo", "violet", "pink"]) {
      if (!v[`--c-${c}`]) continue;
      softs.push(v[`--c-${c}-soft`]);
      need(`white icons on --c-${c}`, "#ffffff", v[`--c-${c}`], aa);
      for (const s of [...places, v[`--c-${c}-soft`]]) need(`--c-${c}-ink`, v[`--c-${c}-ink`], s, aa);
    }
    for (const s of [...places, ...softs]) need("grey writing", muted, s, 4.5); // the backgrounds are drawn from the soft tints
  }
  return bad;
}

for (const [key, hex, name, aa] of cases)
  test(`${name} passes contrast in light and dark mode`, () => assert.deepEqual(failures(key, hex, aa), []));

test("no scheme touches RAG, safeguarding or warning colours", () => {
  for (const [key, hex] of cases) assert.doesNotMatch(schemeCss(key, hex), /--(green|amber|red|good|bad|warn)\b|--(green|amber|red)-/);
});

test("the default scheme changes nothing, and a light custom colour gets a plain-words note", () => {
  assert.equal(schemeCss(""), "");
  assert.equal(schemeCss("nope"), "");
  assert.match(customNote("#ffff00"), /darker shade/);
  assert.equal(customNote("#0b3d91"), "");
  assert.equal(schemeCss("custom", "not a colour"), schemeCss("custom", "#1f8a70")); // bad input falls back to Pathway teal
});
