import test from "node:test";
import assert from "node:assert/strict";
import { checkHandout } from "./handout.js";

test("numbers and web addresses not in the file are blanked; ones in the file stay", () => {
  const h = checkHandout({ title: "Register with a GP", sections: [{ heading: "Steps", lines: ["Call the surgery on 0121 496 0000", "Or the council on 0121 303 1111", "See www.madeup-help.org"] }] }, "Surgery phone: 0121 496 0000");
  assert.equal(h.sections[0].lines[0], "Call the surgery on 0121 496 0000");
  assert.match(h.sections[0].lines[1], /\[add the number\]/);
  assert.match(h.sections[0].lines[2], /\[add the address\]/);
  assert.equal(h.blanked, 2);
});

test("risk scores never reach the resident copy, and English is not a translation", () => {
  const h = checkHandout({ title: "Money", sections: [{ heading: "Where you are", lines: ["Money risk 6/10: let's keep going"] }], translation: { language: "English", title: "x", sections: [] } }, "");
  assert.doesNotMatch(h.sections[0].lines[0], /6\/10/);
  assert.equal(h.translation, null);
});
