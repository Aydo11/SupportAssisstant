// Listeners a page adds to the shared #app element go when the page changes (an AbortController per route),
// so the write-up's handlers do not run, and throw, on the next page. Fictional data only.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = (f) => readFileSync(new URL(`./public/${f}`, import.meta.url), "utf8");

test("every app.addEventListener carries the page's abort signal", () => {
  for (const f of ["app.js", "flags.js", "tellui.js"]) {
    const calls = src(f).split("\n").filter((l) => /\bapp\.addEventListener\(/.test(l));
    for (const l of calls) assert.match(l, /signal: app\.pageOff\?\.signal/, `${f}: ${l.trim().slice(0, 80)}`);
  }
});

test("route() aborts the last page's listeners before drawing the next", () => {
  const route = src("app.js").split("async function route()")[1];
  assert.match(route.slice(0, 2500), /app\.pageOff\?\.abort\(\); app\.pageOff = new AbortController\(\)/);
});

test("an aborted signal really removes the listener", () => {
  const t = new EventTarget(), off = new AbortController();
  let n = 0;
  t.addEventListener("change", () => n++, { signal: off.signal });
  t.dispatchEvent(new Event("change"));
  off.abort();
  t.dispatchEvent(new Event("change"));
  assert.equal(n, 1);
});
