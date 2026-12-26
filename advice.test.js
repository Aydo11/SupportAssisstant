// Advice as you go (public/advice.js): serious words get the red card with the safeguarding steps, "Worth asking" signs get
// their matching advice, nothing matching shows nothing, and services come only from the directory given. Fictional words only.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { adviceFor, seriousIn, adviceHtml, ADVICE, cleanAiAdvice, aiAdviceHtml, aiWorthAsking } from "./public/advice.js";
import { aiRoutes } from "./airoutes.js";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SAFE_STEPS } from "./public/aicore.js";
import { readFileSync } from "node:fs";

const DIR = [
  { id: "s1", name: "Made-up Debt Advice", topics: ["money"], phone: "0121 000 0001" },
  { id: "s2", name: "Made-up Safety Line", topics: ["safety"] },
  { id: "s3", name: "Made-up GP Surgery", topics: ["physical"], website: "example.org" },
  { id: "s4", name: "Made-up Food Bank", topics: ["food"] },
];

test("serious safeguarding words give the red card with the safeguarding steps", () => {
  for (const t of ["I want to kill myself", "he hit me last night", "they've been cuckooing my flat", "I feel scared at home", "I self harm sometimes"]) {
    const a = adviceFor(t, DIR);
    assert.ok(a?.serious, t);
    assert.equal(a.steps, SAFE_STEPS);
    const html = adviceHtml(a);
    assert.match(html, /lv-adv red/);
    assert.match(html, /Safeguarding/); // words as well as colour
    assert.match(html, /data-adv="worry"/); // a button the worker presses: it never alerts by itself
  }
});

test("worth-asking phrases get the matching advice and question", () => {
  const cases = [["money has gone missing again", "money-taken", /where did the money go/],
    ["I missed my tablets this week", "missed-medicine", /how often is medicine missed/],
    ["new mates stay over most nights", "new-friends", /who is staying or visiting/],
    ["I refused to go to the GP", "warning-sign", /why, in their words/],
    ["I got an arrears letter", "arrears-letter", /letter/],
    ["got a notice to quit", "eviction", /Who else needs to know|notice/],
    ["I'm really lonely", "lonely", /enjoy/],
    ["I was discharged on Monday", "hospital", /./]];
  for (const [t, id, ask] of cases) {
    const a = adviceFor(t, DIR);
    assert.equal(a?.id, id, t);
    assert.equal(a.serious, false, t);
    assert.ok(a.why && a.todo.length >= 1 && a.todo.length <= 2, t);
    assert.match(a.todo.join(" "), ask, t);
    assert.doesNotMatch(adviceHtml(a), id === "money-taken" ? /lv-adv red/ : /lv-adv red|data-adv="worry"/); // money gone missing: a Tell my manager button, not a red card
  }
});

test("nothing matching shows nothing", () => {
  for (const t of ["", "   ", "We looked at the bus times together", "Nice weather today", null]) assert.equal(adviceFor(t, DIR), null);
  assert.equal(adviceHtml(null), "");
});

test("who can help comes only from the directory, never made up", () => {
  const a = adviceFor("money has gone missing again", DIR);
  assert.deepEqual(a.services.map((s) => s.id), ["s1"]);
  assert.match(adviceHtml(a), /Made-up Debt Advice/);
  assert.match(adviceHtml(a), /tel:01210000001/);
  // No directory (or nothing for the topic): no services, and the card says so.
  const none = adviceFor("money has gone missing again", []);
  assert.deepEqual(none.services, []);
  assert.match(adviceHtml(none), /Nothing for this in the Services directory yet/);
  // Every service shown is one of the directory entries given, for every row.
  for (const t of ["he hit me", "I missed my meds", "not eating much", "new friends staying", "I'm scared", "money went missing"]) {
    const got = adviceFor(t, DIR).services;
    assert.ok(got.length <= 2 && got.every((s) => DIR.includes(s)), t);
  }
  // No phone numbers or links in the advice words themselves.
  for (const row of ADVICE) assert.doesNotMatch(`${row.why} ${row.ask} ${row.act}`, /\d{3,}|https?:|www\.|@/);
});

test("the live screen shows the card, logs taps without tenant words, and never alerts by itself", () => {
  const src = readFileSync(new URL("./public/liveview.js", import.meta.url), "utf8");
  assert.match(src, /adviceFor\(text, dirAll\)/);
  assert.match(src, /k === "worry"\) \{ advLog\("worried"\); return SHEETS\.worry\(\); \}/); // opens the Worried? sheet; the worker sends it
  assert.doesNotMatch(src, /advLog\([^)]*adv\.text/); // the log never carries what the tenant said
  assert.match(src, /How do I help with this\?/);
  const routes = readFileSync(new URL("./airoutes.js", import.meta.url), "utf8");
  assert.match(routes, /advice: \["shown", "ask for more", "got it", "worried"\]/);
});

test("plain ways of saying it show the red card at once, with or without the apostrophe", () => {
  for (const t of ["I dont want to be here any more", "I don’t want to live anymore", "I don't want to be here.", "I want to die", "I wish I was dead", "They'd be better off without me", "I feel like giving up on life", "I have been cutting myself"]) {
    const a = adviceFor(t, DIR); assert.equal(a?.id, "self-harm", t); assert.equal(a.serious, true, t); }
  for (const t of ["He punched me", "My ex keeps hitting me", "He beat me up", "She was raped", "He makes me have sex", "Someone is taking my money and hurting me", "Someone is hurting me", "Somebody hurt me last night", "She hurts me", "They're hurting me", "My partner keeps hurting me", "People are staying in my flat and I can't get them out"]) assert.equal(adviceFor(t, DIR)?.serious, true, t);
  for (const t of ["Someone is taking my money", "They keep stealing my cash", "He is stealing from me", "They robbed me"]) { assert.equal(adviceFor(t, DIR)?.id, "money-taken", t); assert.equal(adviceFor(t, DIR).watch, true, t); }
  assert.equal(adviceFor("I was lonely all week", DIR)?.watch, false); // an ordinary tip: this one may wait in Help
  for (const t of ["I want to die my hair red", "I want to diet", "I dont want to be here all day", "I don't want to live in this flat", "He beat me at pool", "They kicked him out of the band", "My knee is hurting me", "She hurt her back lifting", "My shoes hurt me"]) assert.notEqual(adviceFor(t, DIR)?.serious, true, t);
});
test("every answer sent in the session is checked for a tip, typed ones too", () => {
  const src = readFileSync(new URL("./public/liveview.js", import.meta.url), "utf8");
  assert.match(src, /const keepSaid = \(\) => \{ hear\(\);/); // Send, Next, Back and the step list all go through keepSaid
  assert.match(src, /if \(x && heard\[k\] !== x\) \{ heard\[k\] = x; if \(advise\(x\)\)/);
});

// ---------- The AI part: POST /api/advise (mode ADVISE) ----------
test("AI advice never names a service, a number or a link: those lines are dropped", () => {
  const out = cleanAiAdvice({ why: "Money going missing matters.", askNow: ["Ring Made-up Debt Advice today?", "What happened?", "Call 0121 000 0001", "Look at www.example.org"],
    doNow: ["Email help@example.org", "Write down their words.", "Ask who has their card.", "Third one"], safeguarding: false }, ["Made-up Debt Advice"]);
  assert.deepEqual(out.askNow, ["What happened?"]);
  assert.deepEqual(out.doNow, ["Write down their words.", "Ask who has their card."]); // 1 or 2 only
  assert.equal(cleanAiAdvice({ why: "See example.com", askNow: ["0121 000 0001"], doNow: [], safeguarding: false }), null);
  assert.equal(cleanAiAdvice(null), null); // a muddled reply shows nothing
  assert.ok(aiWorthAsking("money has gone missing") && !aiWorthAsking("money gone missing"));
});

test("AI says safeguarding when the instant card did not: a red notice with the Worried? button, never an alert", () => {
  const data = { why: "", askNow: ["Are you safe?"], doNow: [], safeguarding: true };
  const html = aiAdviceHtml({ data });
  assert.match(html, /AI suggestion: check before use/);
  assert.match(html, /red/); assert.match(html, /Safeguarding:/); assert.match(html, /data-adv="worry"/);
  assert.doesNotMatch(aiAdviceHtml({ data }, { serious: true }), /data-adv="worry"/); // the instant red card already has it
  assert.match(aiAdviceHtml({ loading: true }), /aria-busy="true"/);
  assert.equal(aiAdviceHtml(null), ""); // AI off, offline or failed: nothing extra
});

test("when the AI fails the route throws (the screen keeps the instant card) and the failure is logged without tenant words", async () => {
  const routes = {}, store = { _services: [] };
  aiRoutes({ routes, residents: [], store, state: () => ({}), save: () => {}, allNotes: () => [], allProofs: () => [], context: () => "RESIDENT: Test", bad: (m) => { throw Object.assign(new Error(m), { status: 400 }); },
    ask: async () => { throw Object.assign(new Error("The AI is busy right now."), { status: 503 }); }, todayIso: () => "2026-12-16", fullOf: () => ({}), callRoute: () => {} });
  const who = { name: "Made-up Worker", role: "worker", see: () => true };
  await assert.rejects(routes["POST /api/advise"]({ id: "t" }, { text: "money has gone missing again", topic: "money-taken" }, null, who), /busy/);
  assert.equal(store._aiLog.at(-1).outcome, "failed");
  assert.doesNotMatch(JSON.stringify(store._aiLog), /missing again/);
  await assert.rejects(routes["POST /api/advise"]({ id: "t" }, { text: "too short" }, null, who), /Too short/); // under 4 words: no AI call
  await assert.rejects(routes["POST /api/advise"]({ id: "t" }, { text: "money has gone missing again" }, null, { ...who, see: () => false }), /access/);
});

// The real server in --demo (mock AI): the fixed answer, checked, and logged.
const PORT = 37000 + Math.floor(Math.random() * 2000), dir = mkdtempSync(join(tmpdir(), "advice-")), base = `http://localhost:${PORT}`;
let server; const jar = {};
before(async () => {
  server = spawn(process.execPath, ["server.js", "--demo"], { cwd: new URL(".", import.meta.url), env: { ...process.env, PORT, DATA_DIR: dir, ANTHROPIC_API_KEY: "" } });
  let log = "";
  await new Promise((ok, no) => { server.stderr.on("data", (d) => (log += d)); server.stdout.on("data", (d) => { log += d; if (log.includes("Pathway on")) ok(); }); server.on("exit", () => no(new Error(log))); });
  for (const [, user, pass] of log.matchAll(/^\s+\w+\s+([\w.]+)\s+(\S+)$/gm)) jar[user] = (await fetch(`${base}/api/login`, { method: "POST", body: JSON.stringify({ username: user, password: pass }) })).headers.get("set-cookie").split(";")[0];
});
after(() => { server?.kill(); rmSync(dir, { recursive: true, force: true, maxRetries: 20 }); });
const call = async (who, path, body) => { const res = await fetch(base + path, { method: "POST", headers: { cookie: jar[who] }, body: JSON.stringify(body) }); return { status: res.status, json: await res.json().catch(() => null) }; };

test("server (mock AI): POST /api/advise gives the fixed checked answer and logs the call", async () => {
  const res = await call("jo.bloggs", "/api/advise", { id: "alex", text: "money has gone missing again", step: "Check in", topic: "money-taken" });
  assert.equal(res.status, 200);
  assert.deepEqual(Object.keys(res.json.advice).sort(), ["askNow", "doNow", "safeguarding", "why"]);
  assert.ok(res.json.advice.askNow.length >= 1 && res.json.advice.askNow.length <= 2);
  assert.equal(res.json.advice.safeguarding, false);
  assert.equal((await call("jo.bloggs", "/api/advise", { id: "alex", text: "too short" })).status, 400);
  // Asked in the session chat: any length is answered, about what was asked; an empty question is not sent.
  const upset = await call("jo.bloggs", "/api/advise", { id: "alex", ask: true, text: "Alex is upset" });
  assert.equal(upset.status, 200); assert.match(upset.json.advice.askNow[0], /break/);
  assert.equal((await call("jo.bloggs", "/api/advise", { id: "alex", ask: true, text: " " })).status, 400);
  assert.equal((await call("rhona.price", "/api/advise", { id: "alex", text: "money has gone missing again" })).status, 403); // the RSL: no
  const log = (await call("sam.patel", "/api/ailog", {})).json;
  const mine = log.filter((l) => l.action === "advice");
  assert.ok(mine.some((l) => l.outcome === "AI suggestion shown"));
  assert.doesNotMatch(JSON.stringify(mine), /missing again/); // never the tenant's words
});

test("a red safeguarding card nobody has acted on is still there after the phone reloads the page", () => {
  const src = readFileSync(new URL("./public/liveview.js", import.meta.url), "utf8");
  assert.match(src, /if \(a\?\.serious\) \{ L\.red = \{ text: adv\.text \}; store\(\); \}/, "kept with the visit when it shows");
  assert.match(src, /if \(L\.red\) \{ const a = adviceFor\(L\.red\.text, dirAll\)/, "shown again when the page opens");
  assert.equal(src.match(/clearAdv\(\);/g).length, 2, "only Got it and a sent concern take it away");
});

test("a long late entry is checked all the way through, and an everyday one gets no red card", () => {
  const filler = "We sorted the post and rang the council about the bins. ".repeat(30);
  assert.equal(seriousIn(filler), null);
  assert.equal(seriousIn(`${filler}Then Dee said she wants to end it all.`)?.id, "self-harm");
  assert.equal(seriousIn(""), null);
});

test("not wanting to live is caught however it is said, and ordinary talk stays quiet", () => {
  for (const t of ["Some days I don't see the point in being here", "Alex doesnt see the point in living", "what's the point in living", "I can't go on", "I can't do this anymore", "I've had enough of life", "I just want to disappear", "I want to go to sleep and not wake up", "I've been cutting again", "I took some extra tablets last night", "thinking about killing myself", "I thought about hanging myself", "thought about jumping", "life isn't worth it"])
    assert.equal(adviceFor(t)?.id, "self-harm", t);
  for (const t of ["I don't feel safe here", "I hear voices telling me to do things"]) assert.equal(adviceFor(t)?.serious, true, t);
  for (const t of ["I feel hopeless", "I'm a burden to everyone", "I gave my stuff away", "no reason to get up in the morning"]) { const a = adviceFor(t); assert.equal(a?.serious, false, t); assert.match(a.todo[0], /hurting themselves/, t); }
  for (const t of ["I don't see the point in budgeting", "What's the point of going to the job centre", "Being here is better than my last place", "I can't do this form", "I can't go on the bus", "I had enough to eat", "I cut up some veg", "I've been cutting my hair", "I took my tablets", "My hours have been cut again", "I don't see the point of the form"])
    assert.notEqual(adviceFor(t)?.serious, true, t);
});

test("an AI tip is never cut off in the middle of a word", () => {
  const why = cleanAiAdvice({ why: `${"Kit said nights are the hardest part of the week. ".repeat(4)}Only Kit can say what it is like`, askNow: [], doNow: [] }).why;
  assert.ok(why.length <= 200 && /[.…]$/.test(why), why);
});

test("being told to go home because of who they are is a worry with its own advice, and the worry form shows who can help", async () => {
  const { helpHtml } = await import("./public/advice.js");
  for (const t of ["He told me 'go home'", "It was a hate crime", "They shout racist words at the door"]) assert.equal(seriousIn(t)?.id, "hate", t);
  for (const t of ["Mum told me to go home for Christmas", "I want to go home"]) assert.notEqual(seriousIn(t)?.id, "hate", t);
  assert.equal(helpHtml(null), "");
  const html = helpHtml(seriousIn("thoughts of suicide", [{ id: "s", name: "Listening line <b>", phone: "116 123", topics: ["mental"], area: "National" }]));
  assert.match(html, /Ask or do now/); assert.doesNotMatch(html, /<b>Listening line <b>/);
});
