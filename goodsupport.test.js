import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { goodSupportHtml, SOURCES, VISIT } from "./public/goodsupport.js";
import { STAGES } from "./public/stages.js";

const read = (f) => readFileSync(new URL(f, import.meta.url), "utf8");

test("every rule links to an official page and says when it was checked", () => {
  const official = /^https:\/\/www\.(legislation\.gov\.uk|gov\.uk|scie\.org\.uk|bvsc\.org)\/|^https:\/\/ico\.org\.uk\//;
  for (const s of SOURCES) {
    assert.match(s.url, official, s.name);
    assert.match(s.lastChecked, /^\d{4}-\d\d-\d\d$/, s.name);
    assert.ok(["law", "guidance", "planned"].includes(s.kind), s.name);
  }
});

test("a rule nobody has checked for months says so on the page", () => {
  assert.doesNotMatch(goodSupportHtml("2026-12-23"), /Check this is still right/);
  assert.equal(goodSupportHtml("2027-12-23").match(/Check this is still right/g).length, SOURCES.length);
});

test("the visit follows Pathway's own stages, and the page opens from Help and Get ready", () => {
  assert.deepEqual(Object.keys(VISIT), STAGES.map((s) => s.key));
  assert.doesNotMatch(goodSupportHtml("2026-12-23"), /undefined/);
  assert.match(read("public/helpview.js"), /href="#\/goodsupport"/);
  assert.match(read("public/app.js"), /href="#\/goodsupport"[\s\S]*page === "goodsupport"/);
  assert.match(read("public/shell.js"), /page === "goodsupport"/);
});
