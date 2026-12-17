// Many tenants: the real server with 2,000 made-up residents must stay quick (the audits once compared every file with every other).
// Fictional data only, built here in memory and written to a temporary data folder.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

const COUNT = 2000, PORT = 33000 + Math.floor(Math.random() * 2000), base = `http://localhost:${PORT}`, dir = mkdtempSync(join(tmpdir(), "scale-"));
const day = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
const FIRST = ["Sam", "Alex", "Jamie", "Robin", "Casey", "Morgan", "Taylor", "Jordan"], LAST = ["Example", "Sample", "Test", "Demo"];
const WORKERS = ["Jo Bloggs", "Tom Hart", "Priya Example", "Lee Sample"];
const OLD_RUN = { day: day(30), kind: "close", at: `${day(30)}T18:00:00.000Z`, closeAt: "17:30", closed: true, items: [], findings: [], files: [], carried: [], workers: [], counts: {}, overTime: [], dayClosed: true, unsignedAfterClose: [] };
let server, startMs = 0;
const pw = {}, jar = {};

before(async () => {
  const shape = JSON.parse(readFileSync(new URL("./data/residents.json", import.meta.url), "utf8"))[0];
  const props = Array.from({ length: 100 }, (_, i) => ({ id: `sp${i}`, name: `${i + 1} Example Street`, address: { lines: [`${i + 1} Example Street`, "Example Town", ""], postcode: "" }, rooms: Array.from({ length: 30 }, (_, k) => `Room ${k + 1}`), formSet: "", managingAgent: "Northgate Support Partners", provider: "Dawson" }));
  const residents = [], links = {}, store = { _staff: [{ name: "Sam Patel", role: "manager", manager: "" }, ...WORKERS.map((name) => ({ name, role: "worker", manager: "Sam Patel" }))], dayAudits: [OLD_RUN] };
  for (let i = 0; i < COUNT; i++) {
    const id = `sc${i}`, name = `${FIRST[i % 8]} ${LAST[i % 4]} ${i}`, worker = WORKERS[i % 4], p = props[i % 100];
    // Some notes name another tenant, some repeat the same words: the checks that used to look at every other file.
    const notes = [0, 1].map((k) => ({ date: day(2 + k * 5 + (i % 4)), created: day(2 + k * 5 + (i % 4)), worker,
      text: k ? "Need: settling in. Talked about the week, money and meals. Next step: keep in touch." : `Need: money. Checked the rent account today${i % 100 ? "" : `, ${FIRST[(i + 3) % 8]} ${LAST[(i + 1) % 4]} ${i + 1} came too`}. Next step: call the council.` }));
    residents.push({ ...shape, id, name, worker, property: p.name, room: `Room ${Math.floor(i / 100) + 1}, ${p.name}`, moveIn: day(60 + (i % 300)), hbClaim: { name, room: "", from: "" }, proofs: [], notes });
    links[id] = p.id;
    store[id] = { roadmap: null, prep: null, draft: null, notes: [], ...(i % 3 === 0 && { audit: { rag: "AMBER", total: 13, today: day(20) }, auditHistory: [{ date: day(20), score: 13, rag: "AMBER" }] }) };
  }
  writeFileSync(join(dir, "added-residents.json"), JSON.stringify(residents));
  writeFileSync(join(dir, "properties.json"), JSON.stringify({ properties: props, links }));
  writeFileSync(join(dir, "store.json"), JSON.stringify(store)); // an older store, with a day-audit run kept inline
  const t = Date.now();
  server = spawn(process.execPath, ["server.js", "--demo"], { cwd: new URL(".", import.meta.url), env: { ...process.env, PORT, DATA_DIR: dir, ANTHROPIC_API_KEY: "" } });
  let out = "";
  await new Promise((ok, no) => {
    server.stderr.on("data", (d) => (out += d));
    server.stdout.on("data", (d) => { out += d; if (out.includes("Pathway on")) ok(); });
    server.on("exit", () => no(new Error(out)));
  });
  startMs = Date.now() - t;
  for (const [, user, pass] of out.matchAll(/^\s+\w+\s+([\w.]+)\s+(\S+)$/gm)) pw[user] = pass;
});
after(() => { server?.kill(); rmSync(dir, { recursive: true, force: true, maxRetries: 20 }); });

const timed = async (path, opts) => { const t = performance.now(), res = await fetch(base + path, opts), text = await res.text(); return { ms: performance.now() - t, status: res.status, text, res }; };
const signIn = async (user) => {
  const r = await timed("/api/login", { method: "POST", body: JSON.stringify({ username: user, password: pw[user] }) });
  assert.equal(r.status, 200, r.text);
  jar[user] = r.res.headers.get("set-cookie").split(";")[0];
  return r.ms;
};
const get = (user, path) => timed(path, { headers: { cookie: jar[user] } });

// Generous limits: on this data the old code took minutes for the first sign-in and the audit pages.
test("2,000 tenants: start, sign-in and the main pages stay quick", async () => {
  assert.ok(startMs < 10e3, `start took ${startMs} ms`);
  const first = await signIn("alex.reid"); // the first request also makes the day's audit runs
  assert.ok(first < 8e3, `first sign-in took ${first} ms`);
  for (const user of ["jo.bloggs", "sam.patel", "lee.turner", "rhona.price"]) await signIn(user);
  const pages = [["alex.reid", "/api/day"], ["alex.reid", "/api/workers"], ["alex.reid", "/api/caseload?page=1"], ["alex.reid", "/api/residents"], ["alex.reid", "/api/dashboard"],
    ["sam.patel", "/api/day"], ["sam.patel", "/api/workers"], ["jo.bloggs", "/api/day"], ["lee.turner", "/api/day"], ["rhona.price", "/api/rsl"], ["alex.reid", "/api/day"]];
  for (const [user, path] of pages) {
    const r = await get(user, path);
    assert.equal(r.status, 200, `${user} ${path}: ${r.text.slice(0, 200)}`);
    assert.ok(r.ms < 5e3, `${user} ${path} took ${Math.round(r.ms)} ms`);
  }
});

test("the admin's residents list comes a page at a time: small, with the total beside it", async () => {
  const r = await get("alex.reid", "/api/residents"), all = COUNT + JSON.parse(readFileSync(new URL("./data/residents.json", import.meta.url), "utf8")).length;
  assert.equal(r.status, 200);
  assert.equal(JSON.parse(r.text).length, 100);
  assert.equal(Number(r.res.headers.get("x-total-count")), all);
  assert.ok(r.text.length < 1e6, `${r.text.length} bytes`);
});

test("day-audit runs are kept in the database, and an older store's runs move there", async () => {
  const d = JSON.parse((await get("alex.reid", `/api/day?date=${OLD_RUN.day}`)).text);
  assert.deepEqual(d.saved.map((x) => x.at), [OLD_RUN.at]); // the run from store.json is still there
  assert.equal(d.shown.at, OLD_RUN.at); // a past day: the saved run is sent in full, the others only as links
  const db = new DatabaseSync(join(dir, "pathway.db"), { readOnly: true }), runs = db.prepare("SELECT json FROM day_audits ORDER BY seq").all().map((x) => JSON.parse(x.json));
  db.close();
  assert.equal(runs[0].at, OLD_RUN.at);
  assert.ok(runs.some((x) => x.kind === "start" && x.files.length === COUNT + JSON.parse(readFileSync(new URL("./data/residents.json", import.meta.url), "utf8")).length)); // today's start run, every file
  for (const f of ["store.json", "properties.json", "added-residents.json"]) assert.ok(!existsSync(join(dir, f)) && existsSync(join(dir, `${f}.migrated`)), f); // imported once, kept beside the database
});
