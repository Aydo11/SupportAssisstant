// The muse (public/muse.js, POST /api/muse): at most 3 sparks, the Ideas setting, no call while typing until the pause, never
// on the signing or safeguarding step, every spark has its "because" line from the record or screen, and Use writes into the
// right box through the assistant's own write (pageBox.write). Fictional data only.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MUSE_MAX, MUSE_PAUSE_MS, museMode, museBlocked, museAuto, museOnDemand, showSparks, pauser, cleanSparks, cleanCoach, useSpark, withInsert, stripHtml, sparkHtml } from "./public/muse.js";
import { aiRoutes } from "./airoutes.js";
import { MODELS, schemas } from "./ai.js";

const SRC = "LIKES: Loves football and cooking\nPLAN: Register with a GP and get back into football\nLAST NOTE: Talked about the GP form. Felt nervous.";
const spark = (kind, text, because, box = "", insert = "") => ({ kind, text, because, box, insert });
const many = [spark("angle", "Open with football", "the record says they love football"), spark("question", "What would make this week a win?", "the plan says register with a GP"),
  spark("activity", "Fill in the GP form together", "last note: talked about the GP form"), spark("idea", "Try a cooking group", "the record says they love cooking"), spark("step", "Book the GP visit", "the plan says register with a GP")];

test("never more than 3 sparks: from the AI, on screen, and after Not now", () => {
  assert.equal(MUSE_MAX, 3);
  assert.equal(cleanSparks({ sparks: many }, { source: SRC }).length, 3);
  assert.equal(showSparks(many).length, 3);
  const left = showSparks(many, ["angle", "question"]);
  assert.equal(left.length, 3);
  assert.ok(left.every((s) => !["angle", "question"].includes(s.kind))); // Not now hides that kind for the session
  assert.equal((stripHtml({ sparks: showSparks(many) }).match(/class="muse-spark"/g) ?? []).length, 3);
});

test("the Ideas setting: on, only when I ask, or off; on for a laptop and only when I ask on a phone by default", () => {
  assert.equal(museMode(null, false), "on");
  assert.equal(museMode(null, true), "ask");
  assert.equal(museMode("off", false), "off");
  assert.equal(museMode("on", true), "on"); // the worker's own choice wins on a phone too
  assert.equal(museMode("nonsense", false), "on");
  assert.ok(museAuto({ mode: "on", page: "prep" }));
  assert.ok(!museAuto({ mode: "ask", page: "prep" })); // only when I ask: no call by itself
  assert.ok(!museAuto({ mode: "off", page: "prep" }));
  assert.ok(museOnDemand({ mode: "ask" }) && museOnDemand({ mode: "on" }) && !museOnDemand({ mode: "off" })); // Spark me
  assert.equal(stripHtml({ mode: "off", sparks: many }), ""); // off: nothing at all
  assert.ok(!museAuto({ mode: "on", page: "live" })); // the live session rides on the advice call, never its own
  assert.ok(!museAuto({ mode: "on", page: "residents", resident: false })); // the People list: no
  assert.ok(!museAuto({ mode: "on", page: "today" }));
});

test("no call while typing: one call about 4 seconds after the last key", () => {
  let now = 0, calls = 0;
  const timers = new Map(), t = { setTimeout: (f, ms) => { const id = timers.size + 1; timers.set(id, { f, at: now + ms }); return id; }, clearTimeout: (id) => timers.delete(id) };
  const tick = (ms) => { now += ms; for (const [id, x] of [...timers]) if (x.at <= now) { timers.delete(id); x.f(); } };
  const p = pauser(() => calls++, MUSE_PAUSE_MS, t);
  assert.equal(MUSE_PAUSE_MS, 4000);
  for (let i = 0; i < 20; i++) { p.typed(); tick(300); } // typing for 6 seconds
  assert.equal(calls, 0);
  tick(3500);
  assert.equal(calls, 0); // still within the pause
  tick(500);
  assert.equal(calls, 1);
  tick(10000);
  assert.equal(calls, 1); // once per pause, not again
  p.typed(); p.cancel(); tick(5000);
  assert.equal(calls, 1); // a new page cancels a waiting call
});

test("never on the signing step or the safeguarding prompt", () => {
  for (const x of [{ page: "check" }, { page: "session", step: "sign" }, { page: "session", step: "safe" }, { page: "session", step: "did", sgOpen: true },
    { page: "live", kind: "safe" }, { page: "live", red: true }]) {
    assert.ok(museBlocked(x), JSON.stringify(x));
    assert.ok(!museAuto({ mode: "on", page: x.page, blocked: museBlocked(x) }));
    assert.ok(!museOnDemand({ mode: "on", blocked: museBlocked(x) })); // not even Spark me
  }
  assert.ok(!museBlocked({ page: "session", step: "check" })); // the write-up's About the visit part, not signing
  assert.ok(!museBlocked({ page: "session", step: "did" }) && !museBlocked({ page: "prep" }) && !museBlocked({ page: "live", kind: "ask" }));
  // The assistant checks the page before every draw and every call.
  const src = readFileSync(new URL("./public/assistant.js", import.meta.url), "utf8");
  assert.match(src, /const off = wasOff = pageOnly\(\) \|\| mode\(\) === "off" \|\| blocked\(\)/);
  assert.match(src, /if \(pageOnly\(\) \|\| blocked\(\)\) return draw\(\)/);
});

test("every spark has a 'because' line from the record or the screen; no number, link or made-up service", () => {
  const out = cleanSparks({ sparks: [
    spark("angle", "Open with football", "the record says they love football"),
    spark("question", "Ask about their sister", ""), // no because: dropped
    spark("idea", "Try the allotment", "they mentioned gardening"), // gardening is nowhere in the record or screen: dropped
    spark("step", "Ring 0121 000 0000 to book", "the plan says register with a GP"), // a number: dropped
    spark("step", "Look at www.example.org", "the plan says register with a GP"), // a link: dropped
    spark("step", "Call Made-up Advice Hub today", "the plan says register with a GP"), // a service not in the directory: dropped
    spark("step", "Call Made-up Surgery together", "the plan says register with a GP"), // in the directory: kept
  ] }, { source: SRC, services: [{ name: "Made-up Surgery" }] });
  assert.deepEqual(out.map((s) => s.text), ["Open with football", "Call Made-up Surgery together"]);
  for (const s of out) assert.ok(s.because);
  assert.match(sparkHtml(out[0], 0), /class="muse-why">Because the record says they love football/);
  assert.equal(cleanSparks({ sparks: [spark("angle", "x", "because the record says football")] }, { source: SRC })[0].because, "the record says football"); // no "Because because"
  assert.deepEqual(cleanSparks(null), []); // a muddled reply shows nothing
  assert.deepEqual(cleanCoach({ questions: ["What does Sam want most?", "Ring 0121 000 0000?", "What worked before?", "A third?"] }), ["What does Sam want most?", "What worked before?"]);
});

test("Use writes into the right box through the assistant's own write, after what is there", () => {
  const box = { id: "pnote", value: "Went to the GP together." }, writes = [], todos = [], pins = [];
  const write = (el, text) => { writes.push([el, text]); el.value = text; };
  const s = spark("add", "You could add how they felt", "your note says GP", "pnote", "How they felt about it: ");
  assert.equal(useSpark(s, { box, write, addTodo: (t) => todos.push(t) }), "box");
  assert.equal(writes[0][0], box);
  assert.equal(box.value, "Went to the GP together.\nHow they felt about it: "); // a starter the worker finishes: never a finished fact
  assert.equal(withInsert("", "Q?"), "Q?");
  assert.equal(withInsert("", "How Sam felt:"), "How Sam felt: ");
  assert.equal(useSpark(spark("question", "What would make it a win?", "the plan"), { box: null, write, addTodo: (t) => todos.push(t), pin: (x) => pins.push(x) }), "pin"); // no box: kept in mind, nothing saved
  assert.equal(useSpark(spark("step", "Book the GP", "the plan"), { box: null, write, addTodo: (t) => todos.push(t) }), "todo");
  assert.deepEqual(todos, ["Book the GP"]);
  assert.equal(writes.length, 1);
  // In the page, Use goes through pageBox.write (the same write as the AI box button and Apply), and only into a box the assistant may write in.
  const src = readFileSync(new URL("./public/assistant.js", import.meta.url), "utf8");
  assert.match(src, /useSpark\(s, \{ box: box && ok\(box\) && box\.offsetParent \? box : null, write: pageBox\.write/);
});

test("the server: cheap model, short context, boxes only from those offered, logged without the screen's words", async () => {
  assert.equal(MODELS.MUSE[0], "claude-haiku-5-5");
  assert.ok(schemas.MUSE && schemas.ADVISE.shape.deeper); // the live session's idea rides on the advice call
  const routes = {}, store = { _services: [] }, asked = [];
  const r = { id: "t", name: "Sam Test", preferences: "Loves football", documents: { plan: "Register with a GP" }, risks: [] };
  aiRoutes({ routes, residents: [r], store, state: () => ({}), save: () => {}, allNotes: () => [{ text: "Talked about the GP form." }], allProofs: () => [], context: () => { throw new Error("the long context is not used"); },
    bad: (m) => { throw Object.assign(new Error(m), { status: 400 }); }, todayIso: () => "2026-12-17", fullOf: () => ({}), callRoute: () => {},
    ask: async (mode, ctx) => { asked.push([mode, ctx]); return { sparks: [spark("add", "Add how they felt", "your note says secret words", "pnote", "How they felt: "), spark("link", "Link to the GP goal", "the plan says register with a GP", "made-up-box", "")], questions: [] }; } });
  const who = { name: "W", role: "worker", see: () => true };
  const res = await routes["POST /api/muse"](r, { page: { page: "session", step: "did" }, screen: "secret words typed", boxes: [{ id: "pnote", label: "One line" }], visit: "v1" }, null, who);
  assert.equal(res.sparks.length, 2);
  assert.equal(res.sparks[0].box, "pnote");
  assert.equal(res.sparks[1].box, ""); // a box that was not offered is dropped
  assert.equal(asked[0][0], "MUSE");
  assert.ok(asked[0][1].length < 1500, `context is ${asked[0][1].length} characters`);
  assert.doesNotMatch(JSON.stringify(store._aiLog), /secret/);
  await assert.rejects(routes["POST /api/muse"](r, { page: {} }, null, { ...who, see: () => false }), /access/);
  await assert.rejects(routes["POST /api/muse"](null, { page: {} }, null, { ...who, role: "rsl" }), /support staff/);
  await assert.rejects(routes["POST /api/muse"](r, { want: "coach", page: {} }, null, who), /think through/);
});

test("the rules for the muse are in the system prompt", () => {
  const sys = readFileSync(new URL("./prompts/system.md", import.meta.url), "utf8");
  assert.match(sys, /- MUSE:/);
  assert.match(sys, /because: one short line saying what the idea is based on/);
  assert.match(sys, /Never a new fact about the resident/);
  assert.match(sys, /services come only from the Services directory/);
});

test("the Because line never shows the AI's fact labels", async () => {
  const { plainLabels } = await import("./public/muse.js");
  assert.equal(plainLabels('LIKES says "Mornings work best."'), 'their file says "Mornings work best."');
  assert.equal(plainLabels("the LAST NOTE: felt nervous"), "the last note felt nervous");
});

test("the Because line reads as plain words, even when the AI names a 'line'", async () => {
  const { cleanSparks } = await import("./public/muse.js");
  const [s] = cleanSparks({ sparks: [{ kind: "activity", text: "Plan a morning sit-down", because: 'The likes line says "Mornings work best"' }] }, { source: SRC + "\nMornings work best" });
  assert.equal(s.because, 'their file says "Mornings work best"');
});
