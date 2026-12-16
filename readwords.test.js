import test from "node:test";
import assert from "node:assert/strict";
import { canRead, tidy } from "./public/readwords.js";

test("readwords: offered on stored photos only, never a PDF or a file listed with nothing stored", () => {
  assert.equal(canRead({ file: "a.jpg", type: "image/jpeg" }), true);
  assert.equal(canRead({ file: "a.png", type: "image/png" }), true);
  assert.equal(canRead({ file: "a.webp", type: "image/webp" }), true);
  assert.equal(canRead({ file: "a.pdf", type: "application/pdf" }), false);
  assert.equal(canRead({ name: "Rent letter", type: "image/jpeg" }), false); // listed on file, no stored photo
  assert.equal(canRead(null), false);
});
test("readwords: tidies spaces and blank lines, keeps the words and line breaks", () => {
  assert.equal(tidy("  Dear  Alex \n\n\n\nYou owe  £120.50 \n by 3 Jan  "), "Dear Alex\n\nYou owe £120.50\nby 3 Jan");
  assert.equal(tidy(undefined), "");
});
