import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

// Every walkthrough step points at a picture that is really in public/guide, and the video is there.
test("walkthrough pictures and video exist", () => {
  const src = readFileSync(new URL("./public/walkthrough.js", import.meta.url), "utf8");
  const imgs = [...src.matchAll(/img: "([a-z-]+)"/g)].map((m) => m[1]);
  assert.ok(imgs.length >= 10);
  for (const f of [...imgs.map((i) => `${i}.webp`), "demo.mp4", "demo-poster.jpg"]) assert.ok(existsSync(new URL(`./public/guide/${f}`, import.meta.url)), f);
});
