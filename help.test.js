import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
