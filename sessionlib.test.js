// Session activities and safeguarding guidance: the rules (public/sessionlib.js), then the real server signed in as each role.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { careProblem, SEED_CARDS, CARD_FIELDS, CARD_TOPICS, ADAPT_MAX, CONTACT_MAX, NO_GUIDANCE, DEMO_ON_CALL, demoGuidance, cleanCard, cleanGuidance, stateOf, stillNeeded, cardNote, guidanceHtml } from "./public/sessionlib.js";

const today = "2026-12-26", card = SEED_CARDS[1], opts = { by: "Sam Patel", at: "2026-12-26T10:00:00Z", today };
const full = { ...demoGuidance("2027-06-01"), outOfHours: { name: "On-call", phone: DEMO_ON_CALL } };

test("the eight starting cards are complete, say when to pause, and are not approved", () => {
  assert.deepEqual(SEED_CARDS.map((c) => c.topic), ["money", "food", "travel", "home", "home", "id", "mental", "open"]);
  assert.equal(new Set(SEED_CARDS.map((c) => c.id)).size, 8);
  for (const c of SEED_CARDS) {
    const again = cleanCard(c, opts); // passes the same checks as a card a manager types
    for (const [k] of CARD_FIELDS) { assert.ok(c[k].length, `${c.id} ${k}`); assert.deepEqual(again[k], c[k]); }
    assert.ok(CARD_TOPICS.some(([id]) => id === c.topic));
    assert.match(c.pause, /^Pause if .*safeguarding guidance/s);
    assert.ok(c.adapt.length >= 3);
    assert.deepEqual([c.owner, c.reviewBy, stateOf(c, today), cardNote(c, today)], ["", "", "missing", "Not approved by your organisation yet"]);
    // Reading age: short sentences, and no number or link that did not come from the organisation (999 only).
    for (const s of CARD_FIELDS.flatMap(([k]) => c[k]).join(" ").split(/[.?!:]\s+/)) assert.ok(s.split(/\s+/).length <= 25, s);
    assert.doesNotMatch(JSON.stringify(c).replace(/\b999\b/g, ""), /\d{3}|https?:|www\./);
  }
  assert.match(SEED_CARDS[0].doTogether, /service charge.*electricity is not a separate bill/s);
});

test("state: missing without an owner or date, in date on the day itself, out of date the day after", () => {
  const c = { ...card, owner: "Sam Patel", reviewBy: today };
  assert.equal(stateOf(c, "2026-12-25"), "ok");
  assert.equal(stateOf(c, today), "ok");
  assert.equal(stateOf(c, "2026-12-27"), "outofdate");
  assert.equal(stateOf({ ...c, owner: "" }, today), "missing");
  assert.equal(stateOf({ ...c, reviewBy: "" }, today), "missing");
  assert.equal(stateOf(null, today), "missing");
  assert.equal(stateOf(full, "2027-06-01"), "ok");
  assert.equal(stateOf(full, "2027-06-02"), "outofdate");
  // Guidance also needs words or a link, and someone to try second.
  assert.equal(stateOf({ ...full, contacts: full.contacts.slice(0, 1) }, today), "missing");
  assert.deepEqual(stillNeeded({ ...full, contacts: full.contacts.slice(0, 1) }), ["who to contact if they are not available"]);
  assert.equal(stateOf({ ...full, text: "", link: "" }, today), "missing");
  assert.equal(stillNeeded(NO_GUIDANCE).length, 5);
});

test("a card: every part filled in, a real topic, a review date that is real and in the future, nothing cut short", () => {
  const bad = (change, why, old) => assert.throws(() => cleanCard({ ...card, ...change }, { ...opts, old }), why);
  for (const [k, label] of CARD_FIELDS) bad({ [k]: k === "adapt" ? [" "] : "  " }, new RegExp(`Fill in "${label}"`));
  bad({ topic: "nope" }, /topic/);
  bad({ ask: "x".repeat(201) }, /too long/);
  bad({ adapt: Array(ADAPT_MAX + 1).fill("x") }, /up to 6/);
  for (const d of ["2027-02-30", "soon", "2027-2-3"]) bad({ reviewBy: d }, /not a real date/);
  for (const d of [today, "2026-01-01"]) bad({ reviewBy: d }, /in the future/);
  assert.equal(cleanCard({ ...card, reviewBy: "2026-01-01" }, { ...opts, old: { id: "a", on: true, reviewBy: "2026-01-01" } }).reviewBy, "2026-01-01"); // unchanged: a spelling fix does not need a new review
  const c = cleanCard({ ...card, adapt: "One\n\n Two ", id: "act-other", on: false, state: "ok", changedBy: "Someone", owner: "Sam\u0000Patel", reviewBy: "2027-01-01" }, opts);
  assert.deepEqual([c.adapt, c.on, c.state, c.changedBy, c.changedAt, c.owner], [["One", "Two"], true, undefined, "Sam Patel", opts.at, "Sam Patel"]);
  assert.notEqual(c.id, "act-other"); // the id and who changed it never come from the page
});

test("guidance: contacts keep their order, need a name and a phone, and too much text is refused, not cut", () => {
  const g = cleanGuidance({ ...full, text: "Step one\r\n\r\nStep two", contacts: [full.contacts[1], {}, full.contacts[0]] }, opts);
  assert.equal(g.text, "Step one\n\nStep two");
  assert.deepEqual(g.contacts.map((c) => c.name), ["Example Person Two", "Example Person One"]);
  const bad = (change, why) => assert.throws(() => cleanGuidance({ ...full, ...change }, opts), why);
  bad({ contacts: [{ role: "Lead", name: "A", phone: "" }] }, /Contact 1: give a phone number/);
  bad({ contacts: [{ role: "Lead", phone: "<b>1</b>" }] }, /phone number/);
  bad({ contacts: [{ phone: "01632 960101" }] }, /say who this is/);
  bad({ contacts: Array(CONTACT_MAX + 1).fill(full.contacts[0]) }, /up to 5/);
  bad({ text: "x".repeat(6001) }, /too long/);
  bad({ reviewBy: today }, /in the future/);
  assert.deepEqual(cleanGuidance({}, opts).contacts, []); // it can be emptied, or saved half done
});

test("what a worker sees: 999 first, then who and who else, then the words; honest when empty, late or not opened", () => {
  const h = guidanceHtml(full, today), order = ["tel:999", "Contact now", "tel:01632960101", "If they are not available", "tel:07700900102", "Out of hours", "tel:01632960103", "not a real procedure", "Full procedure:", "Version Example 1", "Review by 1 June 2027"].map((x) => h.indexOf(x));
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  assert.ok(order.every((i) => i >= 0));
  const back = /Ring your supervisor or manager and use your organisation&#39;s own procedure|Ring your supervisor or manager and use your organisation's own procedure/;
  assert.doesNotMatch(h, back);
  const empty = guidanceHtml(NO_GUIDANCE, today);
  assert.match(empty, /has not added its safeguarding guidance yet/); assert.match(empty, back); assert.match(empty, /tel:999/);
  assert.equal(empty.match(/tel:/g).length, 1); // no made-up number
  const late = guidanceHtml({ ...full, state: "ok" }, "2027-06-02"); // a copy kept on the phone: worked out again, not trusted
  assert.match(late, /due a review on 1 June 2027/); assert.match(late, back); assert.match(late, /tel:01632960101/);
  assert.match(guidanceHtml(null, today), /could not be opened/); assert.match(guidanceHtml(null, today), back);
  assert.match(guidanceHtml({ ...NO_GUIDANCE, link: "Office, red folder" }, today), /has not finished/);
});

test("nothing typed in Settings can run as code", () => {
  const x = `"><img src=x onerror=alert(1)>`;
  const h = guidanceHtml({ ...full, text: x, version: x, owner: x, link: `https://example.org/${x}`, contacts: [{ role: x, name: x, phone: x, when: x }], outOfHours: { name: x, phone: x } }, today);
  assert.doesNotMatch(h, /<img/);
  assert.doesNotMatch(guidanceHtml({ ...full, link: "javascript:alert(1)" }, today), /href="javascript/);
  assert.match(guidanceHtml({ ...full, link: "https://example.org/p?a=1&b=2" }, today), /href="https:\/\/example\.org\/p\?a=1&amp;b=2" target="_blank" rel="noopener/);
});

test("the demo uses only made-up people and Ofcom's drama numbers", () => {
  for (const p of [DEMO_ON_CALL, ...full.contacts.map((c) => c.phone)]) assert.match(p, /^(01632 960\d{3}|07700 900\d{3})$/);
  assert.match(full.text, /not a real procedure/);
});

test("a worker's phone keeps the guidance for a visit with no signal", () => {
  const app = readFileSync(new URL("public/app.js", import.meta.url), "utf8");
  assert.match(app, /const COPY = \[[^\]]*"\/api\/session-help"/);
  assert.match(app, /if \(keepsCopy\(\)\) api\("\/api\/session-help"\)/);
});

// ---- The real server, on its own data folder.
const dirs = [], servers = [];
after(() => { servers.forEach((s) => s.kill()); dirs.forEach((d) => rmSync(d, { recursive: true, force: true, maxRetries: 20 })); });
async function boot(...args) {
  const PORT = 37000 + Math.floor(Math.random() * 2000), dir = mkdtempSync(join(tmpdir(), "sessionlib-")), base = `http://localhost:${PORT}`, jar = {};
  const s = spawn(process.execPath, ["server.js", ...args], { cwd: new URL(".", import.meta.url), env: { ...process.env, PORT, DATA_DIR: dir, ANTHROPIC_API_KEY: "" } });
  dirs.push(dir); servers.push(s);
  let out = "";
  await new Promise((ok, no) => { s.stderr.on("data", (d) => (out += d)); s.stdout.on("data", (d) => { out += d; if (out.includes("Pathway on")) ok(); }); s.on("exit", () => no(new Error(out))); });
  const call = async (who, path, body) => {
    const res = await fetch(base + path, { method: body ? "POST" : "GET", headers: { cookie: jar[who] ?? "" }, body: body && JSON.stringify(body) }), cookie = res.headers.get("set-cookie");
    if (cookie) jar[who] = cookie.split(";")[0];
    return { status: res.status, json: await res.json().catch(() => null) };
  };
  return { call, out };
}

test("server: who can read and change; honest states; two managers never save over each other", async () => {
  const { call, out } = await boot("--demo"), path = "/api/session-help";
  for (const [, username, password] of out.matchAll(/^\s+\w+\s+([\w.]+)\s+(\S+)$/gm)) await call(username, "/api/login", { username, password });
  const start = (await call("jo.bloggs", path)).json, late = "2099-01-01";
  assert.equal(start.guidance.state, "ok");
  assert.deepEqual(start.guidance.outOfHours, { name: "Example on-call manager", phone: DEMO_ON_CALL }); // the on-call number in Settings, not a second one
  assert.equal(start.cards.length, 8);
  assert.ok(start.cards.every((c) => c.on && c.state === "missing" && !c.owner));
  // Workers and the auditor read; the RSL, the agent and anyone signed out get nothing. None of them can change anything.
  for (const [who, get, post] of [["jo.bloggs", 200, 403], ["priya.shah", 200, 403], ["rhona.price", 403, 403], ["lee.turner", 403, 403], ["nobody", 401, 401]]) {
    assert.equal((await call(who, path)).status, get, who);
    for (const b of [{ op: "switch", id: "act-cook", on: false }, { op: "guidance", guidance: {} }, { op: "add", card }]) assert.equal((await call(who, path, b)).status, post, who);
  }
  const cook = (j) => j.cards.find((c) => c.id === "act-cook");
  const saved = await call("sam.patel", path, { op: "save", id: "act-cook", card: { ...card, title: "Cook together", owner: "Sam Patel", reviewBy: late } });
  assert.equal(saved.status, 200, JSON.stringify(saved.json));
  assert.deepEqual([cook(saved.json).title, cook(saved.json).state, cook(saved.json).changedBy], ["Cook together", "ok", "Sam Patel"]);
  assert.ok(cook(saved.json).changedAt);
  // Alex still has the old copy on screen.
  const clash = await call("alex.reid", path, { op: "switch", id: "act-cook", on: false });
  assert.equal(clash.status, 409); assert.match(clash.json.error, /Sam Patel changed this/);
  const off = (await call("alex.reid", path, { op: "switch", id: "act-cook", on: false, seen: cook(saved.json).changedAt })).json;
  assert.deepEqual([cook(off).on, cook(off).state], [false, "ok"]);
  const back = (await call("alex.reid", path, { op: "restore", id: "act-cook", seen: cook(off).changedAt })).json;
  assert.deepEqual([cook(back).title, cook(back).owner, cook(back).state, cook(back).on], [card.title, "", "missing", false]); // the approval was for the other words
  const added = (await call("sam.patel", path, { op: "add", card: { ...card, title: "Laundry", topic: "home" } })).json.cards.at(-1);
  assert.deepEqual([added.title, added.state], ["Laundry", "missing"]);
  assert.equal((await call("sam.patel", path, { op: "restore", id: added.id, seen: added.changedAt })).status, 400);
  assert.equal((await call("sam.patel", path, { op: "save", id: "nope", card })).status, 400);
  assert.equal((await call("sam.patel", path, { op: "save", id: "act-cook", seen: cook(back).changedAt, card: { ...card, reviewBy: "2020-01-01" } })).status, 400);
  const g = (await call("sam.patel", path, { op: "guidance", guidance: { ...full, contacts: full.contacts.slice(0, 1) } })).json.guidance;
  assert.deepEqual([g.state, g.changedBy, g.contacts.length], ["missing", "Sam Patel", 1]);
  const log = JSON.stringify((await call("alex.reid", "/api/access-log")).json);
  assert.match(log, /Changed the session activity Cook together \(owner Sam Patel, review by 2099-01-01\) in Settings/);
  assert.match(log, /Changed the safeguarding guidance and contacts \(not approved\)/);
});

test("server: a real install starts with no guidance, no numbers and nothing approved", async () => {
  const { call, out } = await boot(), code = /setup code: (\S+)/.exec(out)[1];
  assert.equal((await call("admin", "/api/setup", { code, org: "Example Housing", name: "Morgan Vale", username: "morgan.vale", password: "a long enough one" })).status, 200);
  if ((await call("admin", "/api/session-help")).status === 401) await call("admin", "/api/login", { username: "morgan.vale", password: "a long enough one" });
  const d = (await call("admin", "/api/session-help")).json;
  assert.deepEqual([d.guidance.state, d.guidance.text, d.guidance.link, d.guidance.owner, d.guidance.contacts, d.guidance.outOfHours], ["missing", "", "", "", [], { name: "", phone: "" }]);
  assert.ok(d.cards.length === 8 && d.cards.every((c) => c.state === "missing"));
});

test("care setting: only supported housing runs; the others are refused and say why", () => {
  assert.equal(careProblem("housing"), "");
  for (const id of ["adult", "children"]) assert.match(careProblem(id), /is locked\. It needs its own rules, built and approved locally/);
  assert.match(careProblem("anything"), /Pick a care setting/);
});
