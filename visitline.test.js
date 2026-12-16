// The visit's time line (visitline.js): minutes while the visit is fresh, plain words once it is hours or days old.
import { test } from "node:test";
import assert from "node:assert/strict";
import { visitLine, longAgo, LONG_MINS } from "./public/visitline.js";

const now = Date.parse("2026-12-16T10:00:00Z");
const ago = (mins) => new Date(now - mins * 6e4).toISOString();

test("a fresh visit shows minutes in, on time or behind, and minutes left", () => {
  const h = visitLine({ m: 12, start: ago(12), cur: "checkin", total: 90, now });
  assert.match(h, /12 min in/);
  assert.match(h, /78 min left of 90/);
  assert.match(h, /2 min behind/);
});

test("a visit started days ago says the day and the late-entry rule, never a huge count of minutes", () => {
  const h = visitLine({ m: 3000, start: ago(3000), cur: "checkin", total: 90, now });
  assert.doesNotMatch(h, /min in|min behind|min left/);
  assert.match(h, /Started Mon 14 Dec: over 48 hours, write a late entry/);
});

test("a visit some hours old, still inside 48 hours: sign it or it needs a late entry", () => {
  const h = visitLine({ m: LONG_MINS + 60, start: ago(LONG_MINS + 60), cur: "write", total: 90, now });
  assert.doesNotMatch(h, /min/);
  assert.match(h, /Started Wed 16 Dec: sign within 48 hours of the visit, or it needs a late entry/);
  assert.equal(longAgo(ago(49 * 60), now), "Started Mon 14 Dec: over 48 hours, write a late entry");
});
