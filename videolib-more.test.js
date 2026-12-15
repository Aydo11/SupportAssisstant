import { test } from "node:test";
import assert from "node:assert/strict";
import { MORE_VIDEOS, VIDEO_STYLE, VIDEO_STYLES } from "./public/videolib-more.js";
import { TOPICS } from "./public/guide.js";
import { FLOWS } from "./public/activity.js";
import { KINDS } from "./public/material.js";

const SEED = ["sorting-post", "weekly-budget", "job-search", "appointment-call", "support-appointment", "home-routine"];
const KINDS_OK = ["tap", "order", "choose", "predict"];
const PRIVATE_TOPICS = ["drugs", "safety"];
const textOf = (v) => JSON.stringify({ ...v, prompts: undefined, clips: undefined });

test("about 50 entries with unique, URL-safe ids", () => {
  assert.ok(MORE_VIDEOS.length >= 45 && MORE_VIDEOS.length <= 55, `${MORE_VIDEOS.length} entries`);
  const ids = MORE_VIDEOS.map((v) => v.id);
  assert.equal(new Set(ids).size, ids.length, "duplicate id");
  for (const id of ids) assert.match(id, /^[a-z0-9]+(-[a-z0-9]+)*$/, id);
  for (const id of SEED) assert.ok(!ids.includes(id), `repeats a seed video: ${id}`);
});

test("every entry has the shared schema", () => {
  for (const v of MORE_VIDEOS) {
    for (const k of ["title", "transcript", "worker", "safety"]) assert.ok(typeof v[k] === "string" && v[k].trim(), `${v.id}.${k}`);
    assert.ok(v.minutes > 0 && typeof v.private === "boolean", v.id);
    assert.ok(v.then?.label && (v.then.flow || v.then.material), `${v.id}.then`);
    if (v.then.flow) assert.ok(FLOWS[v.then.flow], `${v.id} flow ${v.then.flow}`);
    if (v.then.material) assert.ok(KINDS[v.then.material], `${v.id} material ${v.then.material}`);
    assert.deepEqual(v.clips, { setup: `/videos/${v.id}-setup.mp4`, reveal: `/videos/${v.id}-reveal.mp4`, poster: `/videos/${v.id}.jpg` });
    const d = v.decision;
    assert.ok(KINDS_OK.includes(d.kind) && d.prompt && d.hint && d.items.length >= 2, `${v.id}.decision`);
    const itemIds = d.items.map((i) => i.id);
    assert.equal(new Set(itemIds).size, itemIds.length, `${v.id} item ids`);
    for (const i of d.items) {
      assert.ok(i.id && i.label, `${v.id} item`);
      if (d.kind === "tap") assert.ok(i.x >= 0 && i.x <= 100 && i.y >= 0 && i.y <= 100, `${v.id} tap spot ${i.id}`);
    }
    for (const a of d.answer) assert.ok(itemIds.includes(a), `${v.id} answer ${a}`);
    if (d.kind === "order") assert.equal(d.answer.length, d.items.length, `${v.id} order answer`);
    assert.ok(d.feedback.any, `${v.id} feedback.any`);
    if (d.answer.length) assert.ok(d.feedback.right && d.feedback.notQuite, `${v.id} feedback`);
    for (const p of ["setup", "reveal"]) assert.ok(v.prompts[p].startsWith(VIDEO_STYLE) && v.prompts[p].length > VIDEO_STYLE.length + 40, `${v.id} prompt ${p}`);
  }
});

test("every topic is covered 2-4 times", () => {
  const ids = TOPICS.map((t) => t.id);
  for (const v of MORE_VIDEOS) assert.ok(ids.includes(v.topic), `${v.id} topic ${v.topic}`);
  for (const t of ids) {
    const n = MORE_VIDEOS.filter((v) => v.topic === t).length;
    assert.ok(n >= 2 && n <= 4, `${t}: ${n}`);
  }
});

test("sensitive topics are private", () => {
  for (const v of MORE_VIDEOS) if (PRIVATE_TOPICS.includes(v.topic) || v.then.flow === "drugs" || v.then.flow === "alcohol") assert.equal(v.private, true, v.id);
  assert.equal(MORE_VIDEOS.find((v) => v.id === "asking-for-help").private, true);
});

test("captions are in order and fit a 10-12 second clip", () => {
  for (const v of MORE_VIDEOS) for (const seg of ["setup", "reveal"]) {
    const c = v.captions[seg];
    assert.ok(c.length >= 2, `${v.id} ${seg}`);
    let last = 0;
    for (const [s, e, text] of c) {
      assert.ok(s >= last && e > s && text, `${v.id} ${seg} at ${s}`);
      last = e;
    }
    assert.ok(last >= 7 && last <= 12, `${v.id} ${seg} ends at ${last}`);
  }
});

test("no phone numbers, links or dosage words; only 999", () => {
  for (const v of MORE_VIDEOS) {
    const t = textOf(v);
    assert.doesNotMatch(t, /https?:|www\.|\.(com|co\.uk|org|net|gov|uk)\b|@\w/i, `${v.id} has a link`);
    assert.doesNotMatch(t, /(\+44|\b0\d{2,})[\d\s-]{6,}/, `${v.id} has a phone number`);
    assert.doesNotMatch(t, /\b(101|111|112|116\s?\d{3}|119|0800|0300|0808)\b/, `${v.id} has a service number`);
    assert.doesNotMatch(t, /\b(mg|ml|milligrams?|dosage|doses?|detox|withdrawal|tablets? a day)\b/i, `${v.id} has dosage words`);
  }
});

test("every style keeps the cheap silent rules, and flat 2D animation is the chosen one", () => {
  assert.equal(VIDEO_STYLE, VIDEO_STYLES.flat2d);
  for (const s of Object.values(VIDEO_STYLES)) {
    for (const re of [/silent/i, /10-second/, /no text/i, /static camera/i, /no faces in close-up/i, /16:9/]) assert.match(s, re);
  }
});
