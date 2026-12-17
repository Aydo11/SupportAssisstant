// Text size (public/shell.js): Smaller / Normal / Large / Extra large, each worker's own, one zoom for the whole app.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TEXT_SIZES, textSize, setTextSize } from "./public/textsize.js";
const src = (f) => readFileSync(new URL(`./public/${f}`, import.meta.url), "utf8");
const store = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };

test("each worker keeps their own text size, Normal by default", () => {
  assert.deepEqual(TEXT_SIZES.map(([, w]) => w), ["Smaller", "Normal", "Large", "Extra large"]);
  const s = store();
  assert.equal(textSize(s, "jo"), "");
  setTextSize(s, "jo", "s"); setTextSize(s, "sam", "l");
  assert.equal(textSize(s, "jo"), "s");
  assert.equal(textSize(s, "sam"), "l");
  setTextSize(s, "ali", "xl");
  assert.equal(textSize(s, "ali"), "xl", "Extra large is saved");
  assert.equal(JSON.parse(s.getItem("textSize")).ali, "xl", "kept in the device's store, under the worker's own name");
  assert.equal(textSize(s, "jo"), "s", "one worker's choice does not change another's");
  setTextSize(s, "jo", "huge");
  assert.equal(textSize(s, "jo"), "", "an unknown size falls back to Normal");
  // The old device-wide Large / Extra large carries over until the worker picks.
  assert.equal(textSize(store({ look: JSON.stringify({ text: "xl" }) }), "new"), "xl");
  assert.equal(textSize(store({ look: JSON.stringify({ text: "l" }) }), "new"), "l");
});

test("one zoom for the whole app; Smaller keeps tap targets full size; set before the page paints", () => {
  const css = src("styles.css");
  assert.match(css, /html\[data-text=s\] :is\(main#app,\.side-top,\.side-list,\.panel\)\{zoom:\.9\}/);
  assert.match(css, /html\[data-text=s\] :is\(main#app,\.side-top,\.side-list,\.panel\) :is\(button,\.btn,summary,select\)\{zoom:1\.112\}/); // .9 x 1.112 ≈ 1: a 44px button stays 44px
  assert.match(css, /html\[data-text=l\] :is\(main#app,\.side-top,\.side-list,\.panel,\.toasts,dialog>\*\)\{zoom:1\.12\}/);
  assert.match(css, /html\[data-text=xl\] :is\(main#app,\.side-top,\.side-list,\.panel,\.toasts,dialog>\*\)\{zoom:1\.25\}/);
  assert.match(css, /html\[data-text=xl\] :is\(main#app,\.side-top,\.side-list,\.panel\) dialog\{zoom:\.8\}/, "a pop-up opened from the page is not zoomed twice"); // 1.25 x .8 = 1
  assert.doesNotMatch(css, /data-look-text/);
  assert.match(src("index.html"), /getItem\("textNow"\)/);
  const app = src("app.js");
  assert.match(app, /<h3 id="look-tz">Text size<\/h3>[^]*role="group" aria-labelledby="look-tz"[^]*<h2>Design<\/h2>/);
  assert.doesNotMatch(app, /Session layout/); // one standard session screen, no layout picker
});
