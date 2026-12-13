// Services directory and Session guide (public/guide.js): the rules, then the real server signed in as each role.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cleanPage, helpLines } from "./public/pagectx.js";
import { SEED, cleanService, checkWarning, pickServices, topicOf, checkGuide, fallbackGuide, makeGuide, starterText, cleanText } from "./public/guide.js";

const local = cleanService({ name: "Example Recovery Service (fictional)", topics: ["drugs"], area: "Birmingham", phone: "0121 496 0000", website: "example.org/recovery", refer: ["self", "worker"], lastChecked: "2026-12-01" }, { id: "erk", by: "Alex" });
const wm = cleanService({ name: "West Mids Example (fictional)", topics: "Drugs and alcohol", area: "West Midlands" }, { id: "wm" });
const money = cleanService({ name: "Money Example (fictional)", topics: ["money"], area: "Birmingham" }, { id: "mon" });
const list = [...SEED, local, wm, money];

test("seeded services are national, have no 'last checked' date and say Check before use; old ones say Check this is still right", () => {
  assert.ok(SEED.every((s) => s.area === "National" && !s.lastChecked && !s.hours && checkWarning(s, "2026-12-13") === "Check before use"));
  assert.equal(SEED.find((s) => s.id === "samaritans").phone, "116 123");
  assert.equal(checkWarning(local, "2026-12-13"), "");
  assert.equal(checkWarning({ ...local, lastChecked: "2026-06-01" }, "2026-12-13"), "Check this is still right"); // over 6 months
  assert.equal(checkWarning({ ...local, lastChecked: "2026-07-01" }, "2026-12-13"), "");
});

test("a service is checked before it is saved: name, topic, area, phone and website", () => {
  assert.equal(local.website, "https://example.org/recovery");
  assert.deepEqual(local.refer, ["self", "worker"]);
  assert.deepEqual(wm.topics, ["drugs"]); // topics can be names, split by commas, as in a spreadsheet
  assert.throws(() => cleanService({ topics: ["drugs"], area: "National" }), /Give the service a name/);
  assert.throws(() => cleanService({ name: "X", area: "National" }), /at least one topic/);
  assert.throws(() => cleanService({ name: "X", topics: ["drugs"], area: "Leeds" }), /Birmingham, West Midlands or National/);
  assert.throws(() => cleanService({ name: "X", topics: ["drugs"], area: "National", phone: "ring me" }), /phone number/);
  assert.throws(() => cleanService({ name: "X", topics: ["drugs"], area: "National", website: "javascript:alert(1)" }), /website/);
});

test("services are picked by topic, nearest area first, at most 3; risks map to topics", () => {
  assert.equal(topicOf("Drugs and alcohol"), "drugs");
  assert.equal(topicOf("Money and rent"), "money");
  assert.equal(topicOf("Isolation"), "");
  assert.deepEqual(pickServices(list, "drugs").map((s) => s.id), ["erk", "wm", "frank"]);
  assert.deepEqual(pickServices(list, "money").map((s) => s.id), ["mon", "citizens-advice", "stepchange"]);
  assert.deepEqual(pickServices(list, ""), []);
});

test("GUIDE output: only directory services by id; any phone number or link not from the directory is taken out", () => {
  const svc = pickServices(list, "drugs"), fallback = fallbackGuide({ topic: "drugs" }, svc);
  const ai = {
    before: ["Read the note. Ring 07700 900123 first."], bring: ["Letters"], questions: ["How are things?"], capture: "Their words", expect: ["See www.made-up-help.org"], problems: ["No credit"], proof: ["Referral email"],
    steps: [
      { title: "Check in", say: "Ask: \"How was the week?\"", do: "Listen.", ifNo: "That's OK.", done: "Checked in.", serviceId: "" },
      { title: "Ring them", say: "Say: \"Shall we call?\"", do: "Do together: ring 0121 496 0000 or visit https://example.org/recovery, or ring 0800 000 0000, or call 999 if in danger.", ifNo: "Leave the number.", done: "Rang the service.", serviceId: "erk" },
      { title: "Made-up service", say: "Ask: \"Shall we try Fake Clinic?\"", do: "Ring them.", ifNo: "", done: "", serviceId: "fake-clinic" },
    ],
    services: [{ id: "erk", why: "Local" }, { id: "fake-clinic", why: "Invented" }, { id: "erk", why: "twice" }],
  };
  const g = checkGuide(ai, { services: svc, fallback });
  assert.equal(g.source, "ai");
  assert.deepEqual(g.services.map((s) => s.id), ["erk"]); // the invented service and the repeat are dropped
  assert.equal(g.steps[2].serviceId, "");
  assert.doesNotMatch(JSON.stringify(g), /07700|0800 000|made-up-help|fake-clinic/i);
  assert.match(g.steps[1].do, /0121 496 0000/);
  assert.match(g.steps[1].do, /https:\/\/example\.org\/recovery/);
  assert.match(g.steps[1].do, /999/); // the emergency number always stays
  assert.equal(g.dropped, 3);
  // A number of a directory service the AI did not pick is taken out too.
  assert.doesNotMatch(cleanText("Ring 116 123", [local]).text, /116/);
  // Too few steps: the standard steps are used instead.
  assert.equal(checkGuide({ ...ai, steps: ai.steps.slice(0, 1) }, { services: svc, fallback }).source, "template");
});

test("with the AI off or failing, the standard guide is used and always works", async () => {
  const svc = pickServices(list, "drugs"), input = { topic: "drugs", focus: "Drugs and alcohol", score: 7, last: { text: "Look at the drug service", status: "partly" } };
  const g = await makeGuide(input, svc, async () => { throw new Error("AI off"); });
  assert.equal(g.source, "template");
  assert.ok(g.steps.length >= 3 && g.steps.length <= 6);
  assert.match(g.steps[0].say, /Look at the drug service/); // last time's agreed step comes first
  assert.deepEqual(g.services.map((s) => s.id), ["erk", "wm", "frank"]);
  assert.match(g.steps[2].say, /Example Recovery Service/);
  // A reply that is not a guide at all also falls back.
  assert.equal((await makeGuide(input, svc, async () => ({ nonsense: true }))).source, "template");
  // No service for the topic: still a guide, with none listed.
  const none = await makeGuide({ topic: "", focus: "Isolation" }, [], async () => { throw new Error("off"); });
  assert.deepEqual(none.services, []);
  assert.match(none.steps[2].do, /Settings → Services/);
});

test("the What we did starter comes from the ticked steps only", () => {
  const steps = fallbackGuide({ topic: "drugs" }, []).steps;
  assert.equal(starterText(steps, []), "");
  const t = starterText(steps, ["0", 3]);
  assert.equal(t.split("\n").length, 2);
  assert.equal(t, `- ${steps[0].done}\n- ${steps[3].done}`);
  assert.doesNotMatch(t, new RegExp(steps[1].done));
});

test("the assistant answers 'what do I do next?' from the guide on the page", () => {
  const page = cleanPage({ page: "prep", guide: { next: "Ask what they want", say: "Ask: \"What would you like to be different?\"", n: 2, done: 1, total: 5 } });
  assert.match(helpLines({ page }).join("\n"), /Session guide, step 2 of 5: Ask what they want\. Ask: "What would you like to be different\?"/);
  assert.match(helpLines({ page: cleanPage({ page: "session", step: "did", guide: { n: 0, done: 5, total: 5 } }) }).join("\n"), /ticked every step/);
  assert.doesNotMatch(helpLines({ page: cleanPage({ page: "prep" }) }).join(" "), /Session guide/);
});

// ---- The real server, on its own data folder.
const PORT = 35000 + Math.floor(Math.random() * 2000), dir = mkdtempSync(join(tmpdir(), "guide-")), base = `http://localhost:${PORT}`;
let server, jar = {};
before(async () => {
  server = spawn(process.execPath, ["server.js", "--demo"], { cwd: new URL(".", import.meta.url), env: { ...process.env, PORT, DATA_DIR: dir, ANTHROPIC_API_KEY: "" } });
  let out = "";
  await new Promise((ok, no) => {
    server.stderr.on("data", (d) => (out += d));
    server.stdout.on("data", (d) => { out += d; if (out.includes("Pathway on")) ok(); });
    server.on("exit", () => no(new Error(out)));
  });
  for (const [, user, pass] of out.matchAll(/^\s+\w+\s+([\w.]+)\s+(\S+)$/gm)) {
    const res = await fetch(`${base}/api/login`, { method: "POST", body: JSON.stringify({ username: user, password: pass }) });
    jar[user] = res.headers.get("set-cookie").split(";")[0];
  }
});
after(() => { server?.kill(); rmSync(dir, { recursive: true, force: true }); });
const call = async (who, path, body) => {
  const res = await fetch(base + path, { method: body ? "POST" : "GET", headers: { cookie: jar[who] }, body: body && JSON.stringify(body) });
  const text = await res.text();
  return { status: res.status, json: (() => { try { return JSON.parse(text); } catch { return null; } })(), text };
};
const service = { name: "Example Recovery Service (fictional)", topics: ["drugs"], area: "Birmingham", phone: "0121 496 0000", website: "https://example.org/recovery", refer: ["self"], bring: "Any letters from the GP" };

test("server: everyone reads the directory; only managers and admins change it; only admins import", async () => {
  const start = (await call("jo.bloggs", "/api/services")).json;
  assert.ok(start.services.length >= 8 && start.services.every((s) => s.area === "National" && !s.lastChecked));
  assert.equal((await call("jo.bloggs", "/api/services", { op: "save", service })).status, 403);
  const saved = await call("alex.reid", "/api/services", { op: "save", service: { ...service, lastChecked: start.today } });
  assert.equal(saved.status, 200, saved.text);
  assert.equal(saved.json.checkedBy, "Alex Reid");
  assert.equal((await call("sam.patel", "/api/services", { op: "checked", id: "frank" })).json.lastChecked, start.today);
  const csv = "Service name,Topics,Area,Phone,Website,How to refer,Last checked\nExample Debt Help (fictional),Money and debt,Birmingham,0121 496 0001,example.org/debt,Self-referral,2026-01-05\nNo topic here,,Birmingham,,,,\n";
  const file = { name: "services.csv", data: Buffer.from(csv).toString("base64") };
  assert.equal((await call("sam.patel", "/api/services", { op: "import-check", ...file })).status, 403);
  const check = (await call("alex.reid", "/api/services", { op: "import-check", ...file })).json;
  assert.deepEqual(check.rows.map((r) => r.status), ["new", "problem"]);
  assert.match(check.rows[1].why, /topic/);
  const run = (await call("alex.reid", "/api/services", { op: "import-run", ...file })).json;
  assert.deepEqual([run.added, run.skipped], [1, 1]);
  const debt = (await call("jo.bloggs", "/api/services")).json.services.find((s) => s.name === "Example Debt Help (fictional)");
  assert.equal(debt.lastChecked, "2026-01-05"); // older than 6 months: the page shows "Check this is still right"
  assert.equal(checkWarning(debt, "2026-12-13"), "Check this is still right");
});

test("server: the guide for a drugs and alcohol focus uses the local service first; the handout carries its real details", async () => {
  await call("alex.reid", "/api/services", { op: "save", service });
  assert.equal((await call("jo.bloggs", "/api/guide", { id: "dee" })).status, 400); // Get ready first
  const p = await call("jo.bloggs", "/api/prepare", { id: "dee", worker: "Jo Bloggs", open: [], choice: { title: "Drugs and alcohol", risk: "Drugs and alcohol", why: "Highest risk", by: "resident" } });
  assert.equal(p.status, 200, p.text);
  const g = (await call("jo.bloggs", "/api/guide", { id: "dee", last: { text: "Look at the local drug and alcohol service", status: "partly" } })).json;
  assert.equal(g.topic, "drugs");
  assert.equal(g.services[0].name, "Example Recovery Service (fictional)");
  assert.ok(g.steps.length >= 3 && g.steps.length <= 6);
  assert.equal((await call("jo.bloggs", "/api/guide", { id: "dee" })).json.at, g.at); // kept, not made again
  const h = (await call("jo.bloggs", "/api/handout", { id: "dee", guide: true, language: "Polish" })).json;
  assert.match(JSON.stringify(h), /0121 496 0000/);
  assert.equal(h.blanked, 0);
  assert.equal((await call("jo.bloggs", "/api/guide", { id: "sam" })).status, 403); // not Jo's tenant
});
