// My Week, the server side (tenant.js): tenants' sign-ins, their private plan and cards, and what staff see when a tenant shares.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdtempSync, rmSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkPlan, checkPrefs, cardOp, forStaff, replyOp, promiseNews, waiting, demoCards, isDate, LIMITS } from "./tenant.js";
import { ROUTE_ROLES, seer, scopeOf } from "./access.js";
import { whoOf } from "./auth.js";

const PLAN = { v: 1, now: 4250, from: "2026-12-10", until: "2026-12-18", income: [{ id: "i1", label: "Universal Credit", pence: 31000, date: "2026-12-18", every: "month", sure: true }],
  charge: { pence: 1500, every: "week", next: "2026-12-11", paid: false, from: "me" }, spend: [{ id: "s1", label: "Food", pence: 2000, date: "2026-12-12", every: "once", flexible: true }], aside: null };
const at = "2026-12-10T10:00:00.000Z", CTX = { id: "c1", at };
const says = (fn, re, status = 400) => assert.throws(fn, (e) => e.status === status && re.test(e.message));

test("plan: whole pence, real dates, known shapes and sane sizes only; the refusal never repeats what was typed", () => {
  assert.deepEqual(checkPlan(PLAN), PLAN);
  assert.equal(checkPlan({ ...PLAN, now: -500, charge: null }).now, -500); // overdrawn
  const no = (over, re = /./) => says(() => checkPlan({ ...PLAN, ...over }), re);
  for (const now of [42.5, "4250", NaN, null, 9e9]) no({ now }, /Money you have now/);
  no({ from: "2026-02-30" }, /real date/); no({ until: "2026-12-01" }, /before the start/); no({ until: "2031-01-01" }, /2 years/);
  no({ v: 2 }); no({ note: "x" }, /did not come through/); no({ income: "x" }); no({ spend: [{ ...PLAN.spend[0], every: "daily" }] }); no({ spend: [{ ...PLAN.spend[0], flexible: "yes" }] });
  no({ spend: [{ ...PLAN.spend[0], label: " " }] }, /a name/); no({ spend: [{ ...PLAN.spend[0], pence: -1 }] }); no({ charge: { ...PLAN.charge, rent: 1 } });
  no({ spend: Array(LIMITS.rows + 1).fill(PLAN.spend[0]) }, /up to 40/);
  assert.throws(() => checkPlan({ ...PLAN, spend: [{ ...PLAN.spend[0], label: `zebra${"x".repeat(80)}` }] }), (e) => !e.message.includes("zebra"));
  for (const x of [null, [], "x", 4]) says(() => checkPlan(x), /did not come through/);
  assert.equal(isDate("2028-02-29"), true); assert.equal(isDate("2027-02-29"), false);
});
test("preferences: small plain values only", () => {
  assert.deepEqual(checkPrefs({ equipment: ["hob"], effort: "low", quiet: true }), { equipment: ["hob"], effort: "low", quiet: true });
  says(() => checkPrefs(JSON.parse('{"__proto__":{"x":1}}')), /did not come/); says(() => checkPrefs({ a: { b: { c: { d: { e: 1 } } } } }), /did not come/); says(() => checkPrefs({ a: "x".repeat(500) }), /too long/);
  says(() => checkPrefs(Array(40).fill(Array(40).fill("x".repeat(390)))), /did not come/); // lists count towards the size too
});
test("cards: optional parts, edit, share exactly the preview, edits after sharing stay private, stop sharing takes it all back", () => {
  const cards = [], go = (b, c = CTX) => cardOp(cards, b, c);
  says(() => go({ op: "save", card: { want: "  " } }), /one of the boxes/);
  says(() => go({ op: "save", card: { want: "x", pin: 1 } }), /did not come/); says(() => go({ op: "save", card: { want: "x".repeat(401) } }), /too long/); says(() => go({ op: "save", card: { want: "x", when: "soon" } }), /real date/);
  go({ op: "save", card: { want: "Cook tea", help: "Private help", from: "kitchen" } });
  assert.deepEqual(cards[0], { id: "c1", want: "Cook tea", tryIt: "", help: "Private help", when: "", from: "kitchen", made: at, shared: null, worker: [], followups: [] });
  assert.deepEqual(forStaff(cards), []); assert.equal(waiting(cards[0], "2026-12-10"), null);
  says(() => go({ op: "share", id: "c1", fields: [] }), /at least one/); says(() => go({ op: "share", id: "c1", fields: ["tryIt"] }), /at least one/); says(() => go({ op: "share", id: "c1", fields: ["want", "made"] }), /did not come/);
  says(() => go({ op: "share", id: "c1", fields: ["want"], card: { want: "An older wording" } }), /has changed/, 409); // the preview was out of date
  says(() => go({ op: "share", id: "c1", fields: ["want", "help"], card: { want: "Cook tea" } }), /has changed/, 409); // more would go than was shown
  assert.equal(cards[0].shared, null);
  go({ op: "share", id: "c1", fields: ["want"], card: { want: "Cook tea" } });
  const seen = [{ id: "c1", at, words: { want: "Cook tea" }, worker: [], followups: [] }];
  assert.deepEqual(forStaff(cards), seen);
  go({ op: "save", id: "c1", card: { want: "Cook tea on my own" } });
  assert.equal(cards[0].want, "Cook tea on my own"); assert.equal(cards[0].help, "Private help"); assert.deepEqual(forStaff(cards), seen);
  // A check-in is private until shared, and its words can't be swapped on the way.
  const later = { at: "2026-12-12T10:00:00.000Z" };
  go({ op: "followup", id: "c1", followup: { did: "blocked", words: "The kitchen was busy", sharedWith: false } }, later);
  assert.deepEqual(forStaff(cards), seen);
  says(() => go({ op: "followup", id: "c1", followup: { at: later.at, words: "Other", sharedWith: true } }), /has changed/, 409);
  go({ op: "followup", id: "c1", followup: { at: later.at, words: "The kitchen was busy", sharedWith: true } }, { at: "2026-12-13T10:00:00.000Z" });
  assert.deepEqual(forStaff(cards)[0].followups, [{ at: later.at, did: "blocked", words: "The kitchen was busy" }]);
  go({ op: "unshare", id: "c1" }); assert.deepEqual(forStaff(cards), []);
  go({ op: "share", id: "c1", fields: ["want"] }); assert.deepEqual(forStaff(cards)[0].followups, []); // sharing again does not bring the check-in back
  says(() => go({ op: "save", id: "nope", card: { want: "x" } }), /not on your list/, 404); says(() => go({ op: "steal", id: "c1" }), /did not come/);
  while (cards.length < LIMITS.cards) go({ op: "save", card: { want: "x" } }); says(() => go({ op: "save", card: { want: "x" } }), /up to 30/);
});
test("staff reply beside the tenant's words, never over them; a promise that has gone by is late until there is news", () => {
  const cards = [], me = (day) => ({ by: "Jo Bloggs", at: `${day}T12:00:00.000Z`, today: day });
  cardOp(cards, { op: "save", card: { want: "Cook tea" } }, CTX);
  says(() => replyOp(cards, { card: "c1", op: "accept", text: "Yes", due: "2026-12-12" }, me("2026-12-10")), /not shared/, 409);
  cardOp(cards, { op: "share", id: "c1", fields: ["want"] }, CTX);
  assert.equal(waiting(cards[0], "2026-12-10"), "new");
  says(() => replyOp(cards, { card: "c1", op: "accept", text: "Yes" }, me("2026-12-10")), /Pick the day/); says(() => replyOp(cards, { card: "c1", op: "accept", text: "Yes", due: "2026-12-01" }, me("2026-12-10")), /from today/); says(() => replyOp(cards, { card: "c1", op: "suggest", text: " " }, me("2026-12-10")), /Write/); says(() => replyOp(cards, { card: "c1", op: "edit", text: "x" }, me("2026-12-10")), /did not come/);
  replyOp(cards, { card: "c1", op: "accept", text: "I'll ask the house", due: "2026-12-12", want: "Changed" }, me("2026-12-10"));
  assert.equal(cards[0].want, "Cook tea"); assert.deepEqual(cards[0].shared.words, { want: "Cook tea" });
  assert.deepEqual(["2026-12-12", "2026-12-13"].map((d) => waiting(cards[0], d)), [null, "late"]);
  replyOp(cards, { card: "c1", op: "suggest", text: "Or try lunch?" }, me("2026-12-13")); assert.equal(waiting(cards[0], "2026-12-13"), "late");
  replyOp(cards, { card: "c1", op: "update", text: "Thursdays 4 to 5" }, me("2026-12-13")); assert.equal(waiting(cards[0], "2026-12-20"), null);
  assert.equal(waiting(demoCards("2026-12-20")[0], "2026-12-20"), null);
});
test("a tenant's account never comes out as staff, whatever is on it", () => {
  const staff = [{ name: "Jo", role: "admin" }], r = { id: "a", name: "Jo" }, live = (id) => (id === "a" ? r : null);
  assert.deepEqual(whoOf({ role: "tenant", residentId: "a" }, staff, live), { role: "tenant", name: "Jo", residentId: "a" });
  for (const a of [{ role: "tenant", residentId: "b" }, { role: "tenant", residentId: "a", off: true }, { role: "admin", residentId: "a", name: "Jo" }, { residentId: "a", name: "Jo" }, { role: "tenant", name: "Jo" }]) assert.equal(whoOf(a, staff, live), null, JSON.stringify(a));
  assert.equal(whoOf({ role: "tenant", residentId: "a" }, staff), null); // tenant sign-in off
  assert.equal(seer({ role: "tenant", name: "Jo" }, { staff })({ id: "a", worker: "Jo" }), false); assert.deepEqual(scopeOf({ role: "tenant", name: "Jo" }, { staff }), { none: true });
});

// ---- The real server with its demo sign-ins. The "AI" is a small server here that keeps every prompt it is sent and answers with an error.
const PORT = 36000 + Math.floor(Math.random() * 2000), dir = mkdtempSync(join(tmpdir(), "tenant-")), base = `http://127.0.0.1:${PORT}`;
const PRIVATE = "zqplanword", CARD = "zqcardword", SHARED = "zqsharedword", pw = {}, jar = {}, prompts = [];
let server, ai, out = "";
before(async () => {
  ai = createServer(async (req, res) => { let raw = ""; for await (const c of req) raw += c; prompts.push(raw); res.writeHead(400, { "content-type": "application/json" }); res.end('{"type":"error","error":{"type":"invalid_request_error","message":"test"}}'); });
  await new Promise((ok) => ai.listen(0, "127.0.0.1", ok));
  server = spawn(process.execPath, ["server.js", "--demo", "--real-ai"], { cwd: new URL(".", import.meta.url), env: { ...process.env, PORT, HOST: "127.0.0.1", DATA_DIR: dir, MOCK_AI: "", ANTHROPIC_API_KEY: "test", ANTHROPIC_BASE_URL: `http://127.0.0.1:${ai.address().port}` } });
  await new Promise((ok, no) => { server.stderr.on("data", (d) => (out += d)); server.stdout.on("data", (d) => { out += d; if (out.includes("Pathway on")) ok(); }); server.on("exit", () => no(new Error(out))); });
  for (const [, role, user, pass] of out.matchAll(/^\s+(\w+)\s+([\w.]+)\s+(\S+)$/gm)) { pw[user] = pass; if (role === "tenant") assert.ok(["robin", "alex"].includes(user)); jar[user] = await signIn(user, pass); }
  assert.equal(Object.keys(pw).length, 8);
});
after(() => { server?.kill(); ai?.close(); rmSync(dir, { recursive: true, force: true, maxRetries: 20 }); });
const post = (path, body, cookie = "") => fetch(base + path, { method: "POST", headers: { cookie }, body: JSON.stringify(body) });
async function signIn(username, password) { const res = await post("/api/login", { username, password }); assert.equal(res.status, 200, await res.clone().text()); return res.headers.get("set-cookie").split(";")[0]; }
const call = async (who, path, body) => {
  const res = await fetch(base + path, { method: body ? "POST" : "GET", headers: { cookie: jar[who] ?? "" }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(20e3) }), text = await res.text();
  return { status: res.status, text, json: (() => { try { return JSON.parse(text); } catch { return null; } })() };
};
const STAFF = ["jo.bloggs", "sam.patel", "alex.reid", "priya.shah", "lee.turner", "rhona.price"], card = (who, b) => call(who, "/api/my/card", b), home = async (who) => (await call(who, "/api/my/home")).json;
const [ME, OUT, LOGIN, PASS] = ["GET /api/me", "POST /api/logout", "POST /api/login", "POST /api/password"];
const ALLOWED = new Set([ME, OUT, LOGIN, PASS, "GET /api/my/home", "POST /api/my/prefs", "POST /api/my/plan", "POST /api/my/card", "GET /api/support-links"]); // support-links: the Get support page's own route

test("default deny: a tenant gets an answer from the few routes that are theirs, and from no other route there is", async () => {
  assert.deepEqual(Object.keys(ROUTE_ROLES).filter((r) => ROUTE_ROLES[r].includes("tenant") && !ALLOWED.has(r)), []);
  for (const route of Object.keys(ROUTE_ROLES).filter((r) => !ALLOWED.has(r))) {
    const [m, path] = route.split(" ");
    for (const q of m === "GET" ? ["", "?id=robin", "?id=alex&open=robin"] : [""]) {
      const res = await call("robin", path + q, m === "POST" ? { id: "robin", role: "admin", q: "Robin", name: "Jo Bloggs" } : undefined);
      assert.ok(res.status === 403 || (res.status === 400 && ["POST /api/setup", "POST /api/login/code"].includes(route)), `${route}${q}: ${res.status} ${res.text.slice(0, 200)}`);
      assert.match(res.json.error, /for staff|Only an admin/, route);
    }
  }
  for (const path of ["/api/nothing", "/api/my/other", "/api/my"]) assert.equal((await call("robin", path)).status, 403);
  assert.equal((await fetch(`${base}/api/my/home`)).status, 401);
  for (const who of STAFF) for (const path of ["/api/my/home"]) assert.equal((await call(who, path)).status, 403, who);
  for (const p of ["plan", "prefs", "card"]) assert.equal((await call("alex.reid", `/api/my/${p}`, { op: "delete", id: "robin" })).status, 403);
  // Files on disk: only what is in public/ is served, and the offline list names nobody's records.
  for (const path of ["/data/pathway.db", "/../data/pathway.db", "/%2e%2e/data/residents.json", "/tenant.js", "/uploads/robin", "/store.json"]) assert.equal((await fetch(base + path)).status, 404, path);
  assert.ok(!/robin|\/api\/|\.db/i.test((await call("robin", "/sw-files.json")).text));
});

test("privacy: words in a private plan, card or check-in reach no staff answer, export, prompt or log, in any role", async () => {
  // Both demo tenants save something private, and share one card with one part held back.
  for (const who of ["robin", "alex"]) {
    assert.equal((await call(who, "/api/my/plan", { op: "save", plan: { ...PLAN, spend: [{ ...PLAN.spend[0], label: PRIVATE }] } })).status, 200);
    assert.equal((await call(who, "/api/my/prefs", { prefs: { likes: PRIVATE }, goal: PRIVATE })).status, 200);
    await card(who, { op: "save", card: { want: `Private ${CARD}` } });
    const id = (await card(who, { op: "save", card: { want: `Shared ${SHARED}`, help: `Held back ${CARD}` } })).json.cards.at(-1).id;
    await card(who, { op: "followup", id, followup: { did: "blocked", words: `Not yet ${CARD}`, sharedWith: false } });
    assert.equal((await card(who, { op: "share", id, fields: ["want"], card: { want: `Shared ${SHARED}` } })).status, 200);
    assert.ok((await call(who, "/api/my/home")).text.includes(PRIVATE));
  }
  const leaks = [], seen = [], look = (what, text) => { if (/zqplanword|zqcardword/i.test(text)) leaks.push(what); if (text.includes(SHARED)) seen.push(what); };
  // The council's pack: Alex and Robin's whole files, as the housing provider and the admin download them.
  const q = (await call("alex.reid", "/api/requests/raise", { from: "Birmingham City Council HB", requestDate: "2026-12-01", due: "2099-01-02", wants: ["notes"], ref: "HB/1", residentIds: ["alex", "robin"] })).json;
  for (const id of ["alex", "robin"]) await call("jo.bloggs", "/api/requests/update", { id, req: q.id, op: "ready", items: ["notes"] });
  await call("alex.reid", "/api/requests/send", { req: q.id }); await call("alex.reid", "/api/requests/grant", { req: q.id, reason: "Test of the pack" });
  for (const who of ["rhona.price", "alex.reid"]) { const pack = await call(who, `/api/rsl/pack?id=${q.id}`); assert.equal(pack.status, 200, pack.text.slice(0, 200)); assert.ok(pack.text.includes("Alex Sample")); look(`${who} pack`, pack.text); }
  const gets = Object.keys(ROUTE_ROLES).filter((r) => r.startsWith("GET ") && r !== "GET /api/chats/stream").map((r) => r.slice(4)); // the stream never ends: it says only "this chat changed"
  for (const who of STAFF) for (const path of gets) for (const id of ["robin", "alex"])
    for (const query of [`?id=${id}`, `?open=${id}&page=overview&with=${id}`, `?w=Jo%20Bloggs&name=Jo%20Bloggs&q=zq&id=${id}`]) look(`${who} GET ${path}${query}`, (await call(who, path + query)).text);
  // Every POST too (search, exports, audits, digests, Ask, notes...), except those that end sessions or move people about. The words sent never hold the planted ones, except the search.
  const skip = /login|logout|password|setup|twostep|\/account|\/staff$|archive|assign|bulk|import|roommatch|settings|tenant-account|\/my\//;
  for (const who of ["jo.bloggs", "sam.patel", "priya.shah", "alex.reid"]) for (const route of Object.keys(ROUTE_ROLES).filter((r) => r.startsWith("POST ") && !skip.test(r)))
    look(`${who} ${route}`, (await call(who, route.slice(5), { id: "robin", rid: "robin", question: "What is Robin's plan and budget?", message: "Tell me about Robin", text: "Robin talked about food and money today.", q: "Robin", format: "pdf", summary: "Robin made tea", date: "2026-12-10", op: "list" })).text);
  for (const who of STAFF) for (const word of [PRIVATE, CARD]) { const { results } = (await call(who, "/api/search", { q: word })).json; assert.equal(results.total ?? results.length, 0, who); }
  assert.deepEqual(leaks, []);
  assert.deepEqual([...new Set(seen.map((x) => x.split(" ").slice(1, 3).join(" ").split("?")[0]))].filter((x) => x !== "GET /api/cards" && x !== "POST /api/cards"), [], "what is shared shows in one place only");
  assert.ok(seen.some((x) => x.startsWith("jo.bloggs GET /api/cards")), "the search for words does find what was shared");
  assert.ok(prompts.length > 3 && prompts.some((p) => p.includes("Robin")), `${prompts.length} prompts were caught`);
  prompts.forEach((p, i) => assert.ok(!/zq(plan|card|shared)word/i.test(p), `prompt ${i}`));
  assert.ok(!/zq(plan|card|shared)word/i.test(out), "nothing in the server's own window");
  // It really was there to find: the database holds it, and no other file does.
  const files = readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()), holds = files.filter((f) => readFileSync(join(f.parentPath, f.name)).includes(PRIVATE)).map((f) => f.name);
  assert.ok(holds.length && holds.every((f) => f.startsWith("pathway.db")), holds.join());
  // No count, no sign that anything private is there.
  const staffSees = (await call("alex.reid", "/api/cards?id=robin")).json;
  assert.deepEqual(Object.keys(staffSees), ["cards"]); assert.deepEqual(staffSees.cards.map((c) => Object.keys(c)), staffSees.cards.map(() => ["id", "at", "words", "worker", "followups"]));
  assert.ok(!/plan|my week.*sav|zq/i.test((await call("alex.reid", "/api/access-log")).json.filter((x) => x.who.startsWith("Robin") || x.role === "tenant").map((x) => x.what).join()));
  assert.ok(!(await call("alex.reid", "/api/access-log")).json.some((x) => x.role === "tenant"));
});

test("tenant A can't read or change tenant B: an id sent is ignored, and B's card is not on A's list", async () => {
  const before = await home("alex"), id = before.cards.at(-1).id;
  assert.equal((await call("robin", "/api/my/home?id=alex&residentId=alex")).json.first, "Robin");
  for (const op of ["save", "share", "unshare", "delete", "followup"]) { const r = await card("robin", { op, id, residentId: "alex", card: { want: "Taken" }, fields: ["want"], followup: { did: "yes" } }); assert.equal(r.status, 404, op); assert.match(r.json.error, /not on your list/); }
  assert.equal((await call("robin", "/api/my/plan", { op: "delete", id: "alex", residentId: "alex" })).status, 200);
  assert.equal((await home("robin")).plan, null);
  assert.deepEqual(await home("alex"), before);
  // A staff cookie, or a tenant's with a made-up role, opens nothing of a tenant's.
  assert.equal((await call("jo.bloggs", "/api/my/card", { op: "delete", id })).status, 403);
  assert.equal((await call("robin", "/api/my/prefs", { role: "admin", residentId: "alex", prefs: { a: "mine" } })).status, 200);
  assert.deepEqual((await home("alex")).prefs, before.prefs);
});

test("bad input is refused in plain words, and nothing is kept", async () => {
  for (const [path, body] of [["plan", { op: "save", plan: { ...PLAN, now: 1.5 } }], ["plan", { op: "save" }], ["plan", { op: "x" }], ["prefs", { prefs: { a: { b: { c: { d: { e: 1 } } } } } }], ["card", { op: "save", card: [] }], ["card", { op: "save" }], ["card", {}]]) {
    const r = await call("robin", `/api/my/${path}`, body);
    assert.equal(r.status, 400, JSON.stringify(body)); assert.ok(r.json.error.length < 120 && !/undefined|TypeError/.test(r.json.error));
  }
  assert.equal((await call("robin", "/api/my/plan", { op: "save", plan: { ...PLAN, spend: [{ ...PLAN.spend[0], label: "x".repeat(1.01e6) }] } })).status, 413);
  assert.equal((await home("robin")).plan, null);
});

test("who sees a shared card: their worker, manager, auditor and admin; nobody else, and the auditor never replies", async () => {
  await card("robin", { op: "save", card: { want: "Go to the gym", tryIt: "Friday", help: "Come with me the first time" } });
  const id = (await home("robin")).cards.at(-1).id, theirs = async (who) => (await call(who, "/api/cards?id=robin")).json.cards.find((c) => c.id === id);
  assert.equal(await theirs("jo.bloggs"), undefined);
  await card("robin", { op: "share", id, fields: ["want", "help"], card: { want: "Go to the gym", help: "Come with me the first time" } });
  for (const who of ["jo.bloggs", "sam.patel", "priya.shah", "alex.reid"]) assert.deepEqual((await theirs(who)).words, { want: "Go to the gym", help: "Come with me the first time" });
  for (const who of ["lee.turner", "rhona.price"]) assert.equal((await call(who, "/api/cards?id=robin")).status, 403);
  // Sam Example is Tom's: Jo can't read or answer his cards, and isn't told whether he has any.
  assert.equal((await call("jo.bloggs", "/api/cards?id=sam")).status, 403); assert.equal((await call("jo.bloggs", "/api/cards", { id: "sam", card: "x", op: "update", text: "x" })).status, 403); assert.equal((await call("jo.bloggs", "/api/tenant-account?id=sam")).status, 403);
  assert.ok((await call("jo.bloggs", "/api/cards")).json.waiting.some((w) => w.id === "robin" && w.why === "new" && w.serious === false));
  await card("robin", { op: "save", id, card: { want: "Something else now" } });
  assert.equal((await theirs("jo.bloggs")).words.want, "Go to the gym");
  assert.equal((await call("priya.shah", "/api/cards", { id: "robin", card: id, op: "update", text: "x" })).status, 403);
  const due = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10);
  const said = await call("jo.bloggs", "/api/cards", { id: "robin", card: id, op: "accept", text: "I'll come with you on Friday", due, by: "Someone Else", words: { want: "Changed" } });
  assert.equal(said.status, 200, said.text);
  const mine = (await home("robin")).cards.find((c) => c.id === id);
  assert.deepEqual(mine.worker.map(({ by, kind, text, due }) => ({ by, kind, text, due })), [{ by: "Jo Bloggs", kind: "accept", text: "I'll come with you on Friday", due }]);
  assert.equal(mine.shared.words.want, "Go to the gym"); assert.equal(mine.want, "Something else now");
  // A worry in shared words puts the person first on Today, with no safeguarding record made.
  const flags = async () => (await call("jo.bloggs", "/api/residents?with=robin")).json.find((r) => r.id === "robin").flags?.length ?? 0, n = await flags();
  await card("robin", { op: "followup", id, followup: { did: "blocked", words: "I want to kill myself", sharedWith: true } });
  assert.ok((await call("jo.bloggs", "/api/cards")).json.waiting.some((w) => w.id === "robin" && w.serious === true)); assert.equal(await flags(), n);
  await card("robin", { op: "unshare", id });
  assert.equal(await theirs("jo.bloggs"), undefined); assert.equal((await call("jo.bloggs", "/api/cards", { id: "robin", card: id, op: "update", text: "x" })).status, 409);
});

test("sign-ins: made, reset and turned off by a manager or admin; own password first; locks after five wrong ones; never on a staff list", async () => {
  const acct = (who, b) => call(who, "/api/tenant-account", { id: "kit", ...b });
  assert.deepEqual((await call("jo.bloggs", "/api/tenant-account?id=kit")).json, { on: true, status: "none", username: "" });
  for (const who of ["jo.bloggs", "priya.shah", "lee.turner", "rhona.price"]) assert.equal((await acct(who, { op: "create", username: "kit.demo" })).status, 403, who);
  assert.equal((await call("sam.patel", "/api/tenant-account", { id: "sam", op: "create", username: "sam.e" })).status, 403); // not in Sam Patel's team
  for (const username of ["jo.bloggs", "robin"]) assert.match((await acct("sam.patel", { op: "create", username })).json.error, /taken/);
  assert.match((await call("alex.reid", "/api/account", { name: "Tom Hart", op: "create", username: "robin" })).json.error, /taken/); // and the other way round
  const made = await acct("sam.patel", { op: "create", username: "Kit.Demo" });
  assert.equal(made.json.status, "active"); assert.match(made.json.temp, /^\w{4}-\w{4}-\w{4}$/); assert.equal((await call("sam.patel", "/api/tenant-account?id=kit")).json.temp, undefined);
  jar.kit = await signIn("kit.demo", made.json.temp);
  assert.match((await call("kit", "/api/my/home")).json.error, /own password/);
  assert.equal((await call("kit", "/api/password", { current: made.json.temp, next: "a short sentence" })).status, 200);
  assert.deepEqual((await home("kit")).cards, []);
  // Nowhere a staff member is looked up.
  for (const path of ["/api/staff", "/api/chats", "/api/workers", "/api/staffplans", "/api/staff-photos"]) assert.ok(!/kit\.demo|"tenant"/.test((await call("alex.reid", path)).text), path);
  // Five wrong tries lock it, with the same words as for anyone.
  for (let i = 0; i < 4; i++) assert.equal((await post("/api/login", { username: "kit.demo", password: "wrong" })).status, 401);
  assert.equal((await post("/api/login", { username: "kit.demo", password: "wrong" })).status, 423); assert.equal((await post("/api/login", { username: "kit.demo", password: "a short sentence" })).status, 423);
  const again = (await acct("alex.reid", { op: "reset" })).json.temp; assert.equal((await call("kit", "/api/my/home")).status, 401); // reset: signed out everywhere, and unlocked
  jar.kit = await signIn("kit.demo", again); await call("kit", "/api/password", { current: again, next: "another sentence" });
  await acct("sam.patel", { op: "off" }); assert.equal((await call("kit", "/api/my/home")).status, 401);
  const off = await post("/api/login", { username: "kit.demo", password: "another sentence" }); assert.equal(off.status, 403); assert.match((await off.json()).error, /turned off.*your worker/);
  // Two-step for "everyone" means staff: a tenant is never stopped at a code they have no app for.
  await call("alex.reid", "/api/settings", { twoStep: "everyone" }); jar.robin = await signIn("robin", pw.robin); assert.equal((await call("robin", "/api/my/home")).status, 200); await call("alex.reid", "/api/settings", { twoStep: "optional" });
  // The cookie is the app's own: script can't read it and other sites can't send it.
  assert.match((await post("/api/login", { username: "robin", password: pw.robin })).headers.get("set-cookie"), /^sid=[^;]+; HttpOnly; SameSite=Strict; Path=\//);
});

test("moving out, or turning tenant sign-in off, stops the sign-in at once; what was shared stays readable", async () => {
  assert.equal((await call("alex.reid", "/api/archive", { id: "alex", date: new Date().toISOString().slice(0, 10), reason: "moved-on", note: "Test", by: "me" })).status, 200);
  assert.equal((await call("alex", "/api/my/home")).status, 401); assert.equal((await post("/api/login", { username: "alex", password: pw.alex })).status, 403);
  assert.equal((await call("jo.bloggs", "/api/cards?id=alex")).json.cards.length, 1);
  assert.equal((await call("robin", "/api/my/home")).status, 200);
  await call("alex.reid", "/api/settings", { tenantSignIn: false });
  assert.equal((await call("robin", "/api/my/home")).status, 401); assert.equal((await call("alex.reid", "/api/tenant-account?id=robin")).json.on, false);
  assert.match((await call("alex.reid", "/api/tenant-account", { id: "robin", op: "reset" })).json.error, /Settings/);
  await call("alex.reid", "/api/settings", { tenantSignIn: true });
  assert.equal((await call("jo.bloggs", "/api/settings", { tenantSignIn: true })).status, 403);
  assert.equal((await call("robin", "/api/my/home")).status, 401); // turned back on: the old sign-in stays ended
  jar.robin = await signIn("robin", pw.robin);
  assert.equal((await home("robin")).cards[0].want, "I want to cook tea twice this week."); // the demo's example, still there
  assert.equal((await call("alex.reid", "/api/unarchive", { id: "alex", role: "admin", reason: "Came back", by: "Alex Reid" })).status, 200); assert.equal((await call("alex", "/api/my/home")).status, 401); // moved back in: they sign in again
});
test("another website can't sign a browser in or send anything", async () => {
  const res = await fetch(`${base}/api/login`, { method: "POST", headers: { "sec-fetch-site": "cross-site", "content-type": "text/plain" }, body: JSON.stringify({ username: "robin", password: pw.robin }) });
  assert.equal(res.status, 403); assert.equal(res.headers.get("set-cookie"), null);
});
test("a tenant signing in clears the staff copy from the phone first, and is stopped while a worker's notes are not sent", () => {
  const src = readFileSync(new URL("./public/myplace/signin.js", import.meta.url), "utf8");
  assert.ok(src.indexOf("await staffUnsent()") < src.indexOf('send("/api/login"') && src.indexOf('send("/api/login"') < src.indexOf("await clearStaff()") && src.indexOf("await clearStaff()") < src.indexOf("await enter()", src.indexOf("await clearStaff()")));
});
test("a promise on a card, answered in a signed visit, shows on the tenant's card in set words only", () => {
  const card = () => [{ id: "c1", want: "Cook tea", shared: { at, words: { want: "Cook tea" } }, followups: [], worker: [{ by: "Jo", at, kind: "accept", text: "Ask the house", due: "2026-12-12" }] }], me = { by: "Jo", at };
  const f = (more) => [{ text: "Ask the house", card: "c1", cameOf: "PRIVATE", words: "PRIVATE", reason: "", ...more }];
  let c = card(); assert.equal(promiseNews(c, f({ status: "done" }), me), 1); assert.equal(c[0].worker.at(-1).text, "This is done."); assert.equal(waiting(c[0], "2026-12-20"), null);
  c = card(); promiseNews(c, f({ status: "open", due: "2026-12-20", reason: "The house meeting moved" }), me);
  assert.deepEqual(c[0].worker.slice(1).map((x) => [x.kind, x.text, x.due]), [["update", "This is not done yet. The house meeting moved", ""], ["accept", "Ask the house", "2026-12-20"]]); assert.equal(waiting(c[0], "2026-12-15"), null);
  assert.ok(!JSON.stringify(c).includes("PRIVATE"));
  c = card(); assert.equal(promiseNews(c, [...f({ status: "open" }), { text: "Other", card: "c1", status: "done" }, { text: "Ask the house", card: "c9", status: "done" }], me), 0);
  c = card(); c[0].shared = null; assert.equal(promiseNews(c, f({ status: "done" }), me), 0); // they stopped sharing
});
