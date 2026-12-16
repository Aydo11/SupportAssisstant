// The file viewer (public/viewer.js): pdf.js is served by our own server, kept for offline use, and every file link opens in the viewer.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const PORT = 37000 + Math.floor(Math.random() * 2000), dir = mkdtempSync(join(tmpdir(), "viewer-")), base = `http://localhost:${PORT}`;
let srv;
before(async () => {
  srv = spawn(process.execPath, ["server.js", "--demo"], { cwd: new URL(".", import.meta.url), env: { ...process.env, PORT, DATA_DIR: dir, ANTHROPIC_API_KEY: "" } });
  let out = "";
  await new Promise((ok, no) => {
    srv.stderr.on("data", (d) => (out += d));
    srv.stdout.on("data", (d) => { out += d; if (out.includes("Pathway on")) ok(); });
    srv.on("exit", () => no(new Error(out)));
  });
});
after(() => { srv?.kill(); rmSync(dir, { recursive: true, force: true, maxRetries: 20 }); });

test("pdf.js comes from our own server as JavaScript, and nothing else in node_modules does", async () => {
  for (const f of ["pdf.min.mjs", "pdf.worker.min.mjs"]) {
    const res = await fetch(`${base}/pdfjs/${f}`);
    assert.equal(res.status, 200, f);
    assert.match(res.headers.get("content-type"), /text\/javascript/);
    assert.match((await res.text()).slice(0, 400), /Apache License/);
  }
  for (const p of ["/pdfjs/pdf.mjs", "/pdfjs/pdf.mjs.map", "/pdfjs/../package.json", "/node_modules/pdfjs-dist/build/pdf.min.mjs"]) assert.equal((await fetch(base + p)).status, 404, p);
});

test("the offline list keeps pdf.js and the viewer", async () => {
  const list = await (await fetch(`${base}/sw-files.json`)).json();
  for (const f of ["/pdfjs/pdf.min.mjs", "/pdfjs/pdf.worker.min.mjs", "/viewer.js", "/redesign/viewer.css"]) assert.ok(list.includes(f), f);
});

test("no file link opens a new tab any more: they open in the viewer", () => {
  const pub = new URL("./public/", import.meta.url);
  for (const f of readdirSync(pub).filter((x) => x.endsWith(".js") && x !== "viewer.js")) {
    const src = readFileSync(new URL(f, pub), "utf8");
    assert.doesNotMatch(src, /api\/(proof|form|chat|request)-file[^\n]*target="_blank"/, f);
    assert.doesNotMatch(src, /window\.open\(/, f);
  }
  assert.match(readFileSync(new URL("index.html", pub), "utf8"), /redesign\/viewer\.css/);
});
