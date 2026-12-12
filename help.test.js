import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { GUIDES, fill, pageOf, guidesFor } from "./public/help.js";

const app = readFileSync(new URL("public/app.js", import.meta.url), "utf8");
const routed = new Set([...app.slice(app.indexOf("async function route()")).matchAll(/page === "(\w+)"/g)].map((m) => m[1]));

test("every guide's Show me link opens a real page", () => {
  for (const g of GUIDES) {
    for (const go of [g.go, g.tryIt?.go].filter(Boolean)) {
      const { page } = pageOf(fill(go, "alex"));
      assert.ok(routed.has(page) || page === "dashboard", `${g.title}: ${go}`); // dashboard is the router's last "else"
    }
  }
});

test("guides are short, and practice examples are only on the three main ones", () => {
  for (const g of GUIDES) assert.ok(g.steps.length >= 3 && g.steps.length <= 7, g.title);
  assert.deepEqual(GUIDES.filter((g) => g.tryIt).map((g) => g.title), ["Get ready and do a session", "Deal with a RED audit", "Do the guided risk assessment"]);
});

test("a role only gets guides whose link it may open", () => {
  const rslPages = ["governance", "digest", "weekly"];
  const rsl = guidesFor("rsl", (page) => rslPages.includes(page));
  assert.ok(rsl.length && rsl.every((g) => rslPages.includes(pageOf(g.go).page)));
  assert.equal(guidesFor("agent", () => true).some((g) => g.go.includes("{r}")), false); // agents never open a tenant's file
  assert.equal(fill("#/guided/{r}", ""), "#/residents");
});

// Walkthroughs (walk.js): every step has a page and a target, and the target's ids, attributes and classes are in the app's markup.
const src = readdirSync(new URL("public/", import.meta.url)).filter((f) => f.endsWith(".js")).map((f) => readFileSync(new URL(`public/${f}`, import.meta.url), "utf8")).join("\n");
const inMarkup = (tok) => {
  if (tok.startsWith("#")) { const id = tok.slice(1); return src.includes(`id="${id}"`) || [...src.matchAll(/id="([\w-]*)\$\{/g)].some((m) => m[1] && id.startsWith(m[1])); }
  if (tok.startsWith(".")) return new RegExp(`class(Name)?[=:] ?["'\`][^"'\`]*\\b${tok.slice(1)}\\b`).test(src);
  const [, attr, val] = tok.match(/^\[([\w-]+)(?:[\^$*]?="([^"]*)")?\]$/);
  return val == null ? new RegExp(`[\\s"]${attr}[\\s>="]`).test(src) : src.includes(`${attr}=`) && src.includes(val.split("{")[0]);
};
test("every walkthrough step has a page and a target that is in the app's markup", () => {
  const walks = GUIDES.filter((g) => g.walk);
  assert.ok(walks.length >= 8);
  for (const g of walks) {
    assert.equal(g.walk.steps.length, g.steps.length, `${g.title}: one walkthrough step per written step`);
    assert.ok(g.walk.steps[0].go, `${g.title}: the first step names its page`);
    for (const [i, s] of g.walk.steps.entries()) {
      assert.ok(s.at, `${g.title} step ${i + 1}: no target`);
      if (s.go) assert.ok(routed.has(pageOf(fill(s.go.replace("{n}", "n1"), "alex")).page), `${g.title} step ${i + 1}: ${s.go}`);
      for (const sel of [s.at, s.click, s.press, s.type?.[0]].filter(Boolean))
        for (const tok of sel.replaceAll(/:not\([^)]*\)/g, "").match(/#[\w-]+|\.[\w-]+|\[[^\]]+\]/g) ?? []) assert.ok(inMarkup(tok), `${g.title} step ${i + 1}: ${tok} not found in public/*.js`);
      assert.ok(!/save|sign|send|delete/i.test(`${s.click ?? ""} ${s.press ?? ""}`), `${g.title} step ${i + 1}: never presses Save, Sign, Send or Delete`);
    }
  }
});
