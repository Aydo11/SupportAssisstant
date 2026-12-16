// Watch and try (public/videolib.js, watchview.js) and the practice flows it opens (letter sort, call plan, routine in activity.js).
// Every clip entry is checked, and watching or finishing a clip never changes an outcome, risk, growth tree or progress count.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { VIDEOS, ALL_VIDEOS, checkVideo, videosFor, videoById, judge, captionAt } from "./public/videolib.js";
import { MORE_VIDEOS } from "./public/videolib-more.js";
import { KINDS } from "./public/material.js";
import { recordWatch, readBack, activityFill, notConfirmed, goalsFor, FLOWS, PRACTICE } from "./public/activity.js";
import { PRACTICE_LETTERS } from "./public/flows/post.js";
import { moveStep } from "./public/flows/steps.js";

test("clip files: every video in public/videos belongs to an entry and comes as a setup and reveal pair", () => {
  const files = readdirSync("public/videos").filter((f) => f.endsWith(".mp4")), ids = new Set(ALL_VIDEOS.map((v) => v.id));
  const made = [...new Set(files.map((f) => f.replace(/-(setup|reveal)\.mp4$/, "")))];
  for (const id of made) { assert.ok(ids.has(id), `${id}: no entry for these files`); for (const k of ["setup", "reveal"]) assert.ok(files.includes(`${id}-${k}.mp4`), `${id}-${k}.mp4 missing`); }
  assert.equal(made.length, 31, "6 seeds and 25 from the wider library have clips");
});

test("every clip entry (seeds and the full catalogue) passes the validator", () => {
  assert.equal(VIDEOS.length, 6);
  assert.deepEqual(ALL_VIDEOS, [...VIDEOS, ...MORE_VIDEOS]);
  for (const v of ALL_VIDEOS) {
    assert.deepEqual(checkVideo(v), [], v.id);
    if (v.then.material) assert.ok(KINDS[v.then.material], `${v.id}: material kind ${v.then.material}`);
  }
  assert.equal(new Set(ALL_VIDEOS.map((v) => v.id)).size, ALL_VIDEOS.length, "ids are unique");
  assert.deepEqual(VIDEOS.map((v) => v.then.flow), ["post", "budget", "job", "call", "drugs", "routine"]);
  assert.equal(videoById("recovery-appointment").private, true);
  assert.deepEqual([...new Set(VIDEOS.map((v) => v.decision.kind))].sort(), ["choose", "order", "predict", "tap"]);
});

test("the validator catches what would break the player or date the video", () => {
  const v = structuredClone(videoById("post-sort"));
  v.prompts.setup = "A letter dated 9 June"; v.decision.answer = ["nope"]; v.decision.items[0].x = 140; v.topic = "letters"; v.clips.setup = "/videos/x.mp4"; v.captions.reveal = [[4, 2, "Backwards"]]; v.captions.setup = [[0, 13, "Too long for a 10 second clip"]];
  const p = checkVideo(v).join("\n");
  for (const bit of ["captions.setup: clips are about 10 seconds", "prompts.setup", "decision.answer", "tap items need x and y", "topic", "clips.setup", "captions.reveal[0]"]) assert.match(p, new RegExp(bit.replace(/[.[\]]/g, "\\$&")));
  const w = structuredClone(videoById("home-routine")); w.decision.feedback.any = "";
  assert.match(checkVideo(w).join(), /any needed/);
  assert.deepEqual(checkVideo({}).length > 5, true);
});

test("clips are picked by today's topic or flow", () => {
  assert.deepEqual(videosFor("id")[0].id, "post-sort"); // the seed clip comes first, then the wider library
  assert.deepEqual(videosFor(["money", "budget"])[0].id, "budget-week"); // the seed clip comes first, then the wider library
  assert.deepEqual(videosFor(["drugs"])[0].id, "recovery-appointment"); // the seed clip comes first, then the wider library
  assert.deepEqual(videosFor(["", null]), []);
});

test("judging an answer: right, not quite, or no right answer", () => {
  const post = videoById("post-sort"), call = videoById("appointment-call"), routine = videoById("home-routine");
  assert.equal(judge(post, ["date"]), "right");
  assert.equal(judge(post, ["ref"]), "notQuite");
  assert.equal(judge(call, ["name", "why", "write", "check"]), "right");
  assert.equal(judge(call, ["why", "name", "write", "check"]), "notQuite");
  assert.equal(judge(routine, ["tidy", "eat", "up", "wash"]), "any");
  assert.equal(captionAt(post.captions.setup, 5), "This one is about a repair in the flat.");
  assert.equal(captionAt(post.captions.setup, 99), "");
  assert.match(post.decision.feedback.right, /reply date is here.*Want to try another letter or look at yours\?/);
});

test("letter sort: practice letters are labelled, reply dates only stated once checked on the letter", () => {
  const A = { flows: ["post"], data: { post: { letters: [...PRACTICE_LETTERS.map((x) => ({ ...x })),
    { id: "l1", what: "Universal Credit appointment", from: "DWP", reply: "2026-06-09", checked: false },
    { id: "l2", what: "Gas bill", from: "", reply: "", checked: false }] } }, cards: [] };
  const L = A.data.post.letters;
  L[0].bin = "action"; L[1].bin = "keep"; L[3].bin = "action"; L[4].bin = "help";
  let back = readBack(A, "Sam").map((x) => x.text).join("\n");
  assert.match(back, /You practised with 2 practice letters\./);
  assert.match(back, /Needs action: Universal Credit appointment \(reply date not checked yet\)\./);
  assert.match(back, /Ask for help: Gas bill\./);
  L[3].checked = true;
  back = readBack(A, "Sam").map((x) => x.text).join("\n");
  assert.match(back, /Needs action: Universal Credit appointment \(reply by Tuesday 9 June\)\./);
  assert.deepEqual(activityFill(A, {}, { first: "Sam" }), {}, "nothing in the note until the worker checks it");
  A.checked = { post: true };
  const sum = activityFill(A, {}, { first: "Sam" }).sum;
  assert.match(sum, /Practised sorting 2 practice letters \(not real post\)\./);
  assert.match(sum, /Needs action: Universal Credit appointment from DWP \(reply by Tuesday 9 June, date checked on the letter\)\./);
  assert.deepEqual(Object.keys(PRACTICE), ["post", "call", "routine"]);
  assert.ok(Object.keys(PRACTICE).every((k) => FLOWS[k]?.extra), "each practice flow file is registered as an extra flow");
  assert.ok(!goalsFor("sort my post").some((g) => g.key === "post"), "extra flows stay off the main choose list");
  assert.equal(goalsFor("", []).length, Object.values(FLOWS).filter((f) => !f.extra).length);
});

test("call plan and routine: steps in their order, a plan is never a booking", () => {
  const s = [{ text: "a" }, { text: "b" }, { text: "c" }];
  assert.deepEqual(moveStep(s, 2, 0).map((x) => x.text), ["c", "a", "b"]);
  assert.deepEqual(moveStep(s, 0, 9).map((x) => x.text), ["c", "a", "b"], "out of range: unchanged");
  const A = { flows: ["call", "routine"], checked: { call: true, routine: true }, cards: [], data: {
    call: { who: "The GP surgery", say: "Hello, I'd like an appointment", steps: [{ text: "Say your name and date of birth" }, { text: "Say why you are calling" }] },
    routine: { when: "Morning", steps: [{ text: "Eat something" }, { text: "Wash and get dressed" }] } } };
  const p = activityFill(A, {}, { first: "Lee" });
  assert.match(p.sum, /Call plan for The GP surgery, in Lee's order: 1\. Say your name and date of birth; 2\. Say why you are calling\. No call made from the screen\./);
  assert.match(p.sum, /Routine \(morning\), in Lee's order: 1\. Eat something; 2\. Wash and get dressed\./);
  assert.equal(p.rdid, "Lee wrote what to say first: \"Hello, I'd like an appointment\".");
  assert.equal(p.outcome, undefined);
});

test("what was practised: a worker-confirmed line only, private clips hidden from the read-back unless OK'd", () => {
  const A = {};
  recordWatch(A, videoById("post-sort"), "together");
  recordWatch(A, videoById("recovery-appointment"), "show");
  recordWatch(A, videoById("post-sort"), "mine"); // the same clip again: updated, not doubled
  assert.deepEqual(A.watched.map((w) => [w.id, w.did]), [["post-sort", "alone"], ["recovery-appointment", "watched"]]);
  const back = readBack(A, "Sam").map((x) => x.text);
  assert.deepEqual(back, ["You tried the practice on your own: Opening and sorting post."]);
  assert.deepEqual(activityFill(A, {}, { first: "Sam" }), {});
  assert.deepEqual(notConfirmed(A), ["Watch and try: Opening and sorting post", "Watch and try: Preparing for a drug or alcohol support appointment"]);
  A.checked = { "watch:post-sort": true };
  assert.deepEqual(activityFill(A, {}, { first: "Sam" }), { sum: "- Watch and try: Sam tried the \"Opening and sorting post\" practice on their own." });
  A.shareOk = { "watch:recovery-appointment": true };
  assert.equal(readBack(A, "Sam").length, 2);
  recordWatch(A, videoById("post-sort"), "skip");
  assert.equal(A.checked["watch:post-sort"], undefined, "redone after confirming: the worker confirms again");
  recordWatch(A, videoById("budget-week"), "skip");
  assert.match(readBack(A, "Sam").at(-1).text, /You went straight to the real task: Budgeting for the week\./);
});

test("watching or finishing a clip never changes an outcome, risk, growth tree or progress count", () => {
  const saved = { live: { at: 3, out: { 0: { s: "done" }, 1: { s: "not", why: "Ran out of time" } }, more: { safe: { s: "done" } }, next: [{ text: "Ring the GP", who: "Sam" }], caps: [] },
    sum: "", outcome: "Booked the GP.", risks: [{ name: "Money", rating: "Medium" }], growth: { leaves: 3 }, progress: { done: 2, of: 5 } };
  const before = structuredClone(saved);
  for (const v of ALL_VIDEOS) for (const mode of ["show", "together", "mine", "skip"]) recordWatch((saved.live.act ??= {}), v, mode);
  const { act, ...rest } = saved.live;
  assert.deepEqual({ ...saved, live: rest }, before, "only live.act.watched was added");
  assert.deepEqual(Object.keys(act), ["watched"]);
  act.checked = Object.fromEntries(act.watched.map((w) => [`watch:${w.id}`, true]));
  const patch = activityFill(act, saved, { first: "Sam" });
  assert.deepEqual(Object.keys(patch), ["sum"], "a confirmed practice line goes in the summary only, never the outcome");
  // The player and the library hold no code that touches outcomes, risks, the growth tree or progress.
  for (const f of ["public/watchview.js", "public/videolib.js"]) {
    const code = readFileSync(f, "utf8").replace(/\/\/.*$/gm, "");
    assert.doesNotMatch(code, /\bL\.(out|more|next)\b|\brisks?\b|growth|outcome|progress|\/api\//i, f);
  }
  assert.ok(Object.values(FLOWS).every((f) => !f.outcome));
});
