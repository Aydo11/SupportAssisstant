// The tenant agrees their plan or a sheet (public/agree.js): the rules, the PDF picture, then the real server.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkAgree, agreeLine, latestAgree, SIG_MAX } from "./public/agree.js";
import { makePdf } from "./public/pdfwrite.js";

const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

test("checkAgree: a name and a real PNG to sign; a reason to not sign; nothing else", () => {
  const ok = checkAgree({ what: "plan", name: " Alex  Example ", image: `data:image/png;base64,${PNG}` });
  assert.equal(ok.name, "Alex Example"); assert.equal(ok.label, "Support plan"); assert.ok(ok.png.length > 8);
  assert.equal(checkAgree({ what: "material", label: "My budget", declined: true, reason: "Wants to read it first" }).png, null);
  assert.throws(() => checkAgree({ what: "note", name: "A", image: PNG }), /support plan or a material sheet/);
  assert.throws(() => checkAgree({ what: "plan", declined: true, reason: " " }), /why they chose not to sign/);
  assert.throws(() => checkAgree({ what: "plan", name: "", image: PNG }), /name of the person signing/);
  assert.throws(() => checkAgree({ what: "plan", name: "A", image: Buffer.from("<svg/>").toString("base64") }), /did not come through/);
  assert.throws(() => checkAgree({ what: "plan", name: "A", image: Buffer.concat([Buffer.from(PNG, "base64"), Buffer.alloc(SIG_MAX)]).toString("base64") }), /too big/);
});
test("agreeLine and latestAgree: plain words; the newest for that plan or sheet", () => {
  const list = [{ what: "plan", label: "Support plan", name: "Alex Example", at: "2026-12-15T10:00:00Z" }, { what: "material", label: "My budget", name: "Alex Example", at: "2026-12-15T11:00:00Z" },
    { what: "plan", label: "Support plan", name: "Alex Example", at: "2026-12-16T10:00:00Z", declined: true, reason: "Wants to read it again" }];
  assert.equal(agreeLine(list[0]), "Signed by Alex Example on 15 December 2026");
  assert.equal(agreeLine(latestAgree(list, "plan")), "Alex Example chose not to sign on 16 December 2026: Wants to read it again");
  assert.equal(latestAgree(list, "material", "My budget"), list[1]);
  assert.equal(latestAgree([], "plan"), null);
});
test("makePdf: a picture block goes in as a JPEG image the page draws", () => {
  const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 0xff, 0xd9]);
  const pdf = Buffer.from(makePdf([{ h1: "Plan" }, { p: "Signed by Alex Example" }, { img: jpeg, w: 300, h: 90, width: 180 }])).toString("latin1");
  assert.match(pdf, /\/Subtype \/Image \/Width 300 \/Height 90 .*\/Filter \/DCTDecode \/Length 9 >>/);
  assert.ok(pdf.includes(`stream\n${Buffer.from(jpeg).toString("latin1")}\nendstream`)); // the bytes, unchanged
  assert.match(pdf, /\/XObject << \/Im0 5 0 R >>/);
  assert.match(pdf, /q 180 0 0 54 48 [\d.]+ cm \/Im0 Do Q/);
  const xref = Number(/startxref\n(\d+)/.exec(pdf)[1]);
  assert.equal(pdf.slice(xref, xref + 4), "xref"); // offsets still right
  assert.equal(pdf.slice(Number(/0000000000 65535 f \n(\d{10})/.exec(pdf)[1]), Number(/0000000000 65535 f \n(\d{10})/.exec(pdf)[1]) + 7), "1 0 obj");
});

const PORT = 35000 + Math.floor(Math.random() * 2000), dir = mkdtempSync(join(tmpdir(), "agree-")), base = `http://localhost:${PORT}`;
let server; const jar = {};
before(async () => {
  server = spawn(process.execPath, ["server.js", "--demo"], { cwd: new URL(".", import.meta.url), env: { ...process.env, PORT, DATA_DIR: dir, ANTHROPIC_API_KEY: "" } });
  let out = "";
  await new Promise((ok, no) => { server.stderr.on("data", (d) => (out += d)); server.stdout.on("data", (d) => { out += d; if (out.includes("Pathway on")) ok(); }); server.on("exit", () => no(new Error(out))); });
  for (const [, u, p] of out.matchAll(/^\s+\w+\s+([\w.]+)\s+(\S+)$/gm)) jar[u] = (await fetch(`${base}/api/login`, { method: "POST", body: JSON.stringify({ username: u, password: p }) })).headers.get("set-cookie").split(";")[0];
});
after(() => { server?.kill(); rmSync(dir, { recursive: true, force: true, maxRetries: 20 }); });
const call = async (u, path, body) => { const res = await fetch(base + path, { method: body ? "POST" : "GET", headers: { cookie: jar[u] }, body: body && JSON.stringify(body) }); const t = await res.text(); return { status: res.status, json: (() => { try { return JSON.parse(t); } catch { return t; } })() }; };

test("server: the signature is kept as a fingerprinted proof with the worker's name; not signing is kept with the reason", async () => {
  const id = (await call("jo.bloggs", "/api/residents")).json[0].id;
  const s = await call("jo.bloggs", "/api/agree", { id, what: "plan", name: "Alex Example", image: PNG, by: "Someone else" });
  assert.equal(s.status, 200); assert.equal(s.json.by, "Jo Bloggs"); assert.ok(s.json.file);
  const d = await call("jo.bloggs", "/api/agree", { id, what: "material", label: "My budget", declined: true, reason: "Wants to read it first" });
  assert.equal(d.json.declined, true);
  const r = (await call("jo.bloggs", "/api/residents")).json.find((x) => x.id === id);
  assert.deepEqual(r.agreements.map((a) => a.what), ["plan", "material"]);
  const proof = r.proofs.find((p) => p.file === s.json.file);
  assert.equal(proof.type, "image/png"); assert.match(proof.sha256, /^[0-9a-f]{64}$/); assert.equal(proof.by, "Jo Bloggs");
  assert.equal((await fetch(`${base}/api/proof-file?id=${id}&file=${encodeURIComponent(s.json.file)}`, { headers: { cookie: jar["jo.bloggs"] } })).status, 200);
  assert.equal((await call("jo.bloggs", "/api/agree", { id, what: "plan", name: "Alex Example" })).status, 400); // no signature, no reason
  assert.equal((await call("lee.turner", "/api/agree", { id, what: "plan", declined: true, reason: "x" })).status, 403); // the managing agent cannot
  assert.equal((await call("lee.turner", "/api/residents")).json.find((x) => x.id === id)?.agreements, undefined); // nor see it
});
