import test from "node:test";
import assert from "node:assert/strict";
import { tourSteps, firstName } from "./public/firstrun.js";

test("the first sign-in tour has three cards worded for the role", () => {
  for (const role of ["worker", "manager", "auditor", "agent", "rsl", "admin", "unknown"]) assert.equal(tourSteps(role).length, 3);
  assert.match(tourSteps("worker")[0].text, /^Today/);
  assert.match(tourSteps("rsl")[0].text, /^Governance/);
  assert.equal(tourSteps("worker")[1].title, "Writing a note"); // only people who write notes hear about writing them
  assert.equal(tourSteps("rsl")[1].title, "Finding things");
});

test("the welcome uses the first name", () => {
  assert.equal(firstName("  Jo  Bloggs "), "Jo");
  assert.equal(firstName(""), "");
});
