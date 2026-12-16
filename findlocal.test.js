import test from "node:test";
import assert from "node:assert/strict";
import MiniSearch from "minisearch";
import { buildIndex, findLocal } from "./public/findlocal.js";

const data = {
  residents: [{ id: "alex", name: "Alex Example", room: "Room 2, 10 Example Street", worker: "Jo Bloggs" }, { id: "sam", name: "Sam Sample", room: "Room 1, 4 Harbour Row", worker: "Tom Hart", archived: { date: "2026-01-01" } }],
  properties: [{ id: "p1", name: "10 Example Street", address: { lines: ["10 Example Street", "Example Town"], postcode: "EX1 1AA" }, managingAgent: "Northgate Support Partners" }],
  staff: [{ name: "Jo Bloggs", role: "worker", manager: "Sam Patel" }],
  services: [{ id: "citizens-advice", name: "Citizens Advice", area: "National", topics: ["money", "benefits"] }],
  guides: [{ title: "Upload a proof", steps: ["Open the resident's Files.", { at: ".x" }] }],
};

test("findLocal: typos, the start of a word and every kind", () => {
  const ix = buildIndex(MiniSearch, data), titles = (q) => findLocal(ix, q).map((h) => `${h.kind}:${h.title}`);
  assert.deepEqual(titles("Alexx"), ["resident:Alex Example"]); // a typo
  assert.deepEqual(titles("opn"), []); // no typos in short words, so "opn" is not "open" all over the help guides
  assert.equal(titles("samp")[0], "resident:Sam Sample"); // the start of a word
  assert.ok(titles("example street").includes("property:10 Example Street"));
  assert.ok(titles("jo blogs").includes("staff:Jo Bloggs"));
  assert.deepEqual(titles("citizen advise"), ["service:Citizens Advice"]);
  assert.deepEqual(titles("proof"), ["guide:Upload a proof"]);
  assert.equal(findLocal(ix, "Alex")[0].href, "#/residents/alex");
  assert.deepEqual(findLocal(ix, "  "), []);
});
test("findLocal: only what it was given, so nobody the person cannot already see", () => {
  const ix = buildIndex(MiniSearch, { residents: [data.residents[0]] });
  assert.deepEqual(findLocal(ix, "Sam Sample"), []);
});
test("findLocal: quick with 15,000 tenants (like scripts/many-residents.js --count 15000)", () => {
  const FIRST = ["Sam", "Alex", "Jamie", "Robin", "Casey", "Morgan"], LAST = ["Example", "Sample", "Test", "Demo", "Mock", "Specimen"];
  const residents = Array.from({ length: 15000 }, (_, i) => ({ id: `big${i}`, name: `${FIRST[i % 6]} ${LAST[(i * 7) % 6]} ${i}`, room: `Room ${i % 30}, ${i % 790} Example Street`, worker: `Worker ${i % 24}` }));
  const properties = Array.from({ length: 790 }, (_, i) => ({ id: `p${i}`, name: `${i} Example Street`, address: { lines: [`${i} Example Street`], postcode: "" }, managingAgent: `Agency ${i % 50}` }));
  let t = performance.now();
  const ix = buildIndex(MiniSearch, { residents, properties });
  const build = performance.now() - t;
  t = performance.now();
  for (const q of ["Robin", "robn demo", "casey mockk 1234", "Example Street 12", "Morgan"]) assert.ok(findLocal(ix, q).length, q);
  const each = (performance.now() - t) / 5;
  assert.equal(findLocal(ix, "casey mockk 1234")[0].title, "Casey Mock 1234");
  assert.ok(build < 4000, `built in ${Math.round(build)} ms`);
  assert.ok(each < 150, `${Math.round(each)} ms a search`);
  console.log(`15,000 tenants: index built in ${Math.round(build)} ms, ${Math.round(each)} ms a search`);
});
