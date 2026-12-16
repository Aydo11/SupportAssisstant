import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { VENDOR, vendorFile } from "./vendor.js";

const pkgOf = (path) => (path.startsWith("@") ? path.split("/").slice(0, 2).join("/") : path.split("/")[0]);
const doc = readFileSync(new URL("./docs/third-party.md", import.meta.url), "utf8");

test("vendor: every served file is there, from an MIT, Apache or BSD package listed in docs/third-party.md", () => {
  for (const [url, path] of Object.entries(VENDOR)) {
    assert.ok(url.startsWith("/vendor/"), url);
    assert.ok(existsSync(vendorFile(url)), `${url}: run npm install`);
    const pkg = pkgOf(path), { license } = JSON.parse(readFileSync(new URL(`./node_modules/${pkg}/package.json`, import.meta.url), "utf8"));
    assert.match(license, /^(MIT|Apache-2\.0|BSD-[23]-Clause)$/, `${pkg}: ${license}`);
    assert.ok(doc.includes(`- ${pkg} (${license})`), `${pkg} is not in docs/third-party.md`);
  }
});
test("vendor: only listed files are served, so no path tricks reach node_modules", () => {
  for (const p of ["/vendor/../package.json", "/vendor/tesseract/", "/vendor/tesseract/../../server.js", "/vendor/constructor", "/vendor/__proto__"]) assert.equal(vendorFile(p), null, p);
});
