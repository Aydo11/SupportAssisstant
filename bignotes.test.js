// Many notes: 1,000 made-up tenants with 10 notes and 10 proofs each. The Workers page and the day page must stay quick and small
// (the Workers page once took about 19 s here). Fictional data only, written to a temporary data folder.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";

const COUNT = 1000, NOTES = 10, PORT = 35000 + Math.floor(Math.random() * 2000), base = `http://localhost:${PORT}`, dir = mkdtempSync(join(tmpdir(), "bignotes-"));
const day = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
const WORKERS = ["Jo Bloggs", "Tom Hart", "Priya Example", "Lee Sample", "Casey Test", "Morgan Demo", "Taylor Sample", "Jordan Example"];
const FIRST = ["Sam", "Alex", "Jamie", "Robin", "Casey", "Morgan", "Taylor", "Jordan", "Riley", "Avery", "Quinn", "Drew", "Rowan", "Ellis", "Frankie", "Harper", "Kit", "Lee", "Max", "Nico"];
const TOPICS = ["money and the rent account", "the GP and medication", "food shopping and meals", "college and courses", "keeping the room tidy", "family contact", "the job centre", "sleep and routine"];
let server;
const pw = {}, jar = {};

before(async () => {
  const shape = JSON.parse(readFileSync(new URL("./data/residents.json", import.meta.url), "utf8"))[0];
  const props = Array.from({ length: 50 }, (_, i) => ({ id: `bp${i}`, name: `${i + 1} Sample Road`, address: { lines: [`${i + 1} Sample Road`, "Example Town", ""], postcode: "" }, rooms: Array.from({ length: 30 }, (_, k) => `Room ${k + 1}`), formSet: "" }));
  const residents = [], links = {}, store = { _staff: [{ name: "Sam Patel", role: "manager", manager: "" }, ...WORKERS.map((name) => ({ name, role: "worker", manager: "Sam Patel" }))] };
  for (let i = 0; i < COUNT; i++) {
    const id = `bn${i}`, name = `${FIRST[i % 20]} Example ${i}`, worker = WORKERS[i % WORKERS.length], p = props[i % 50];
    const notes = Array.from({ length: NOTES }, (_, k) => ({ date: day(1 + k * 4 + (i % 3)), created: day(1 + k * 4 + (i % 3)), worker,
      text: `Need: ${TOPICS[(i + k) % 8]}. ${name.split(" ")[0]} and I talked about ${TOPICS[(i + k) % 8]} for visit ${k} of file ${i}, and what to do this week. Next step: check in on ${TOPICS[(i + k + 1) % 8]}.` }));
    residents.push({ ...shape, id, name, worker, property: p.name, room: `Room ${(i % 30) + 1}, ${p.name}`, moveIn: day(60 + (i % 200)), hbClaim: { name, room: "", from: "" }, proofs: [], notes });
    links[id] = p.id;
    // A proof photo for each note (small here): each list request used to read and fingerprint every one of them again.
    const folder = join(dir, "uploads", id, "proofs"), proofs = notes.map((n, k) => {
      const file = `proof-${k}.png`, bytes = Buffer.from(`${id} proof ${k} `.repeat(40));
      return { name: `Proof ${k}.png`, file, type: "image/png", date: n.date, uploadedAt: `${n.date}T12:00:00.000Z`, by: worker, noteId: `${id}-s${k}`, sha256: createHash("sha256").update(bytes).digest("hex"), bytes };
    });
    mkdirSync(folder, { recursive: true });
    for (const { file, bytes } of proofs) writeFileSync(join(folder, file), bytes);
    store[id] = { roadmap: null, prep: null, draft: null, notes: [], proofs: proofs.map(({ bytes, ...p }) => p) };
  }
  writeFileSync(join(dir, "added-residents.json"), JSON.stringify(residents));
  writeFileSync(join(dir, "properties.json"), JSON.stringify({ properties: props, links }));
  writeFileSync(join(dir, "store.json"), JSON.stringify(store));
  server = spawn(process.execPath, ["server.js", "--demo"], { cwd: new URL(".", import.meta.url), env: { ...process.env, PORT, DATA_DIR: dir, ANTHROPIC_API_KEY: "" } });
  let out = "";
  await new Promise((ok, no) => {
    server.stderr.on("data", (d) => (out += d));
    server.stdout.on("data", (d) => { out += d; if (out.includes("Pathway on")) ok(); });
    server.on("exit", () => no(new Error(out)));
  });
  for (const [, user, pass] of out.matchAll(/^\s+\w+\s+([\w.]+)\s+(\S+)$/gm)) pw[user] = pass;
  for (const user of ["alex.reid", "sam.patel"]) {
    const res = await fetch(`${base}/api/login`, { method: "POST", body: JSON.stringify({ username: user, password: pw[user] }) });
    assert.equal(res.status, 200);
    jar[user] = res.headers.get("set-cookie").split(";")[0];
  }
});
after(() => { server?.kill(); rmSync(dir, { recursive: true, force: true, maxRetries: 20 }); });

const get = async (user, path) => { const t = performance.now(), res = await fetch(base + path, { headers: { cookie: jar[user] } }), text = await res.text(); return { ms: performance.now() - t, status: res.status, text }; };

const post = (user, path, body) => fetch(base + path, { method: "POST", headers: { cookie: jar[user] }, body: JSON.stringify(body) });

test("1,000 tenants x 10 notes and proofs: the Workers page comes back in under 2 seconds, also straight after a save", async () => {
  for (const user of ["alex.reid", "sam.patel"]) for (const when of ["first", "after a save"]) {
    if (when !== "first") assert.equal((await post(user, "/api/views", { op: "save", name: "Test view", q: "filter=attention" })).status, 200); // any save drops the worked-out lists
    const r = await get(user, "/api/workers");
    assert.equal(r.status, 200, r.text.slice(0, 200));
    const rows = JSON.parse(r.text).rows;
    assert.equal(rows.length, WORKERS.length);
    assert.equal(rows.reduce((n, x) => n + x.residents, 0), COUNT + 5, "every tenant counted once (with the 5 demo files)");
    console.log(`${user} /api/workers, ${when}: ${Math.round(r.ms)} ms`);
    assert.ok(r.ms < 2e3, `${user} /api/workers (${when}) took ${Math.round(r.ms)} ms`);
  }
});

test("the day page sends only what it shows: today's live run in full, the saved runs as links", async () => {
  const r = await get("alex.reid", "/api/day"), d = JSON.parse(r.text);
  console.log(`/api/day: ${r.text.length} bytes, ${Math.round(r.ms)} ms`);
  assert.equal(r.status, 200);
  assert.equal(d.live.files.length, COUNT + 5);
  assert.ok(d.saved.length >= 1, "the start-of-day run is saved");
  for (const x of d.saved) assert.deepEqual(Object.keys(x).sort(), ["at", "kind"]);
  assert.equal(d.shown, null, "today shows the live run");
  assert.ok(r.text.length < 500e3, `${r.text.length} bytes`); // was over 740 KB: the start run came again in full
});

test("a proof changed after upload still shows at once: its fingerprint is checked again when the file changes", async () => {
  const proof = async () => JSON.parse((await get("alex.reid", "/api/residents?open=bn0")).text).find((r) => r.id === "bn0").proofs.find((p) => p.file === "proof-0.png");
  assert.equal((await proof()).verified, true);
  writeFileSync(join(dir, "uploads", "bn0", "proofs", "proof-0.png"), "changed after upload");
  assert.equal((await proof()).verified, false);
});

test("a proof changed after upload still shows at once in the worker's audit, though unchanged files reuse their results", async () => {
  const score = async () => { const r = await get("alex.reid", `/api/worker?w=${encodeURIComponent(WORKERS[1 % WORKERS.length])}`); assert.equal(r.status, 200, r.text.slice(0, 200)); return JSON.parse(r.text).residents.find((x) => x.rid === "bn1"); };
  const before = await score();
  writeFileSync(join(dir, "uploads", "bn1", "proofs", "proof-0.png"), "changed after upload");
  const now = await score();
  assert.equal(now.rag, "RED");
  assert.ok(now.total < before.total, `${before.total} to ${now.total}`);
  await post("alex.reid", "/api/views", { op: "save", name: "Test view", q: "filter=attention" });
  assert.deepEqual(await score(), now, "the same after an unrelated save");
});
