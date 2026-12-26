// Writing the answers on a provider's own page (public/pagefill.js), the pack's zip with its blank PDFs, and filing the finished pages.
// Every form, word and position here is made up: the providers' real forms are private and never in this repository.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync, readdirSync, readFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { layout, morePages, fitText, wrapTo, answerFor, MIN } from "./public/pagefill.js";
import { buildSpec } from "./public/provforms.js";
import { checkPack, cleanMap } from "./formpack.js";
import { makePdf } from "./public/pdfwrite.js";
import { makeZip } from "./public/zipwrite.js";

const field = ([label, type, o]) => ({ section: "", label, type, ...o });
const T = (provider, code, title, fields, over) => ({ id: `${provider}-${code}`.toLowerCase().replace(/[^a-z0-9]+/g, "-"), provider, code, title, crm_doc_type: "other", also_covers: [], kind: "form", detect: { titles: [`${title} ${code}`], filenames: [], phrases: [] }, fields: fields.map(field), ...over });
const W = "Windrush Alliance", wide = (s, z) => s.length * z * 0.5; // a pretend ruler: every letter is half as wide as it is tall
const lost = T(W, "WR-5", "Pretend lost person", [["Resident Name", "text"], ["NI Number", "ni_number"], ["Height", "text"], ["Details of any marks", "long_text"], ["Resident Signature", "signature"], ["Date", "date"], ["Support Worker Name", "text"]]);
const spec = buildSpec(lost, "windrush"), at = (label) => lost.fields.findIndex((f) => f.label === label), box = (f, y, h = 20, w = 200) => ({ f, b: [[1, 100, y, w, h]] });
const map = { pages: 1, items: [box(at("Resident Name"), 50), box(at("NI Number"), 80), box(at("Height"), 110, 14, 70), box(at("Details of any marks"), 140, 30), { ...box(at("Resident Signature"), 180), s: "r" }, box(at("Date"), 210), box(at("Support Worker Name"), 240)] };
const key = (label) => spec.at[at(label)], data = (v) => ({ v: Object.fromEntries(Object.entries(v).map(([k, x]) => [key(k), x])), rows: [], checks: [], choice: null }), m = { worker: "Jo Bloggs" };

test("an answer is made smaller, then wrapped, then moved whole to an added page that names the question: never cut, never outside its box", () => {
  const long = "The left boot has a red star on it and the right boot does not. ".repeat(12).trim();
  const { ops, more } = layout(spec, map, data({ "Resident Name": "Ann Made-Up", Height: "Quite tall indeed", "Details of any marks": long }), m, wide);
  for (const o of ops.filter((x) => x.t)) { const [, x, y, w, h] = map.items.map((i) => i.b[0]).find((b) => o.y > b[2] && o.y <= b[2] + b[4] + 1); assert.ok(o.x >= x && o.x + wide(o.t, o.z) <= x + w && o.y <= y + h && o.z >= MIN, o.t); }
  assert.deepEqual(more.map((q) => q.text), [long]); assert.match(more[0].label, /marks/);
  const pages = morePages(spec, more, 2, "Ann Made-Up", wide), said = pages.flat().map((l) => l.t).join(" ");
  assert.equal(more[0].page, 2); assert.ok(said.includes(long) && said.includes("Continued from WR-5"));
  const see = ops.find((o) => o.see).make(2); assert.ok(see.every((o) => o.y <= 170) && /page 2/i.test(see.map((o) => o.t).join(" ")));
  // Typed, but the form has no place for it: the added page has it.
  assert.deepEqual(layout(spec, { pages: 1, items: [] }, data({ Height: "Tall" }), m, wide).more.map((q) => q.text), ["Tall"]);
  assert.ok(morePages(spec, [{ label: "Long", text: long.repeat(12) }], 2, "Ann", wide).length > 1);
});

test("a box too narrow for one letter never hangs, and one very long word is split, not lost", () => {
  assert.equal(wrapTo("Ann", [1], (s) => wide(s, 10), true), null);
  assert.equal(fitText("Ann", { b: [[1, 0, 0, 0.5, 14]] }, wide).fits, false);
  assert.equal(wrapTo("x".repeat(95), [100], (s) => wide(s, 10), true).join(""), "x".repeat(95));
});

test("signatures: the resident's only when they signed, the worker's typed name, and nothing on paper copies", () => {
  const sign = map.items[4], d = { v: {}, rows: ["Yes", "Not yet"], checks: [], choice: 1 }, by = (more, it = sign, s = spec) => answerFor(s, it, d, { ...m, ...more });
  assert.deepEqual([by({ signed: true }), by({ declined: true }), by({}), by({ paper: true, signed: true })], [{ sig: true }, { t: "Chose not to sign" }, null, null]);
  assert.deepEqual([by({}, { ...sign, s: "w" }), by({ paper: true }, { ...sign, s: "w" })], [{ t: "Jo Bloggs" }, null]);
  const lines = { at: [{ row: 0 }, { row: 1 }, { choice: true }], sections: [] };
  assert.deepEqual([0, 1].map((f) => by({ signed: true }, { f, s: "r", b: [] }, lines)), [{ sig: true }, { t: "Not yet" }]); // each line is confirmed on its own
  const day = { v: { today: "2026-12-22" }, rows: ["Yes", "Not yet"], checks: [] }, dated = { at: lines.at, sections: [["", [{ key: "today", label: "", type: "text", auto: true }]]] };
  assert.deepEqual([0, 1].map((i) => answerFor(dated, { k: "today", i, b: [] }, day, m)?.t), ["22 December 2026", undefined]); // a date only beside a line they agreed to
  assert.deepEqual([by({}, { f: 2, o: 1, b: [] }, lines), by({}, { f: 2, o: 0, b: [] }, lines), by({ paper: true }, { f: 2, o: 1, b: [] }, lines)], [{ tick: true }, null, null]);
});

// ---------- The pack as one zip ----------
const WORDS = "PRETEND LOST PERSON\n\nResident Name:\n\nNI Number:\n\nHeight:\n\nDetails of any marks:\n\nThis sheet is only pretend and is here for a test.", quiet = T(W, "WR-10", "Pretend private sheet", [["Resident Name", "text"]]), bye = T(W, "WR-TERM", "Pretend termination letter", [["Name", "text"]], { kind: "prose" }), plain = T(W, "WR-21", "Pretend list", [["Resident Name", "text"]]);
const LIST = "PRETEND LIST\n\nResident Name:\n\nThis list is only pretend and is here for a test.";
const pdf = Buffer.from(makePdf([{ p: "PRETEND LOST PERSON" }])), sha = (b) => createHash("sha256").update(b).digest("hex"), good = { ...map, checked: true, sha256: sha(pdf) };
const enc = (s) => new TextEncoder().encode(s), P = "pdf/Windrush/";
const base = () => ({ "form-templates.json": enc(JSON.stringify({ name: "Pretend", version: "1", templates: [lost, quiet, bye, plain] })), "Windrush.md": enc(`# ${W} blank forms\n\n## WR-5 x\n\n${WORDS}\n\n## WR-21 x\n\n${LIST}\n`), "form-maps.json": enc(JSON.stringify({ [lost.id]: good })),
  [`${P}WR-5 Lost.pdf`]: pdf, [`${P}WR-10 Private.pdf`]: pdf, [`${P}WR-TERM Bye.pdf`]: pdf });
const zipOf = async (files) => [{ name: "pack.zip", buf: Buffer.from(await makeZip(Object.entries(files).map(([name, data]) => ({ name, data }))).arrayBuffer()) }];

test("a zip pack: PDFs go with their form, a map only counts for the exact PDF it was checked on, and unsafe or odd files are refused", async () => {
  const p = checkPack(await zipOf(base()));
  assert.deepEqual([Object.keys(p.pdfs).sort(), Object.keys(p.maps)], [[lost.id, quiet.id, bye.id].sort(), [lost.id]]);
  assert.deepEqual(Object.keys(checkPack(await zipOf({ ...base(), [`${P}WR-5 Lost.pdf`]: Buffer.concat([pdf, Buffer.from(" ")]) })).maps), []); // another print of the form: not checked
  assert.deepEqual([cleanMap({ ...good, checked: false }, lost, good.sha256), cleanMap({ ...good, items: [{ f: 99, b: [[1, 1, 1, 1, 1]] }] }, lost, good.sha256), cleanMap({ ...good, items: [{ f: 0, b: [[7, 1, 1, 1, 1]] }] }, lost, good.sha256)], [null, null, null]);
  const bad = async (more, re) => { const z = await zipOf({ ...base(), ...more }); assert.throws(() => checkPack(z), re); };
  for (const n of ["../x.pdf", "pdf/../../x.pdf", "/x.pdf", "C:/x.pdf", "pdf\\..\\x.pdf"]) await bad({ [n]: pdf }, /unsafe path/);
  await bad({ "run.exe": pdf }, /does not belong/); await bad({ [`${P}ZZ-1 x.pdf`]: pdf }, /does not match a form/); await bad({ [`${P}WR-5 again.pdf`]: pdf }, /two PDFs/); await bad({ [`${P}WR-21 x.pdf`]: enc("hello") }, /is not a PDF/); await bad({ "form-maps.json": enc("{") }, /form-maps/);
  assert.throws(() => checkPack([{ name: "a.zip", buf: Buffer.from("no") }]), /could not be opened/);
});

test("a full-page picture is a page of its own, in its own shape, with nothing of Pathway's on it", () => {
  const out = Buffer.from(makePdf([{ img: Buffer.from([0xff, 0xd8]), w: 200, h: 100, full: true }, { h1: "Signing record" }], "foot")).toString("latin1");
  assert.match(out, /MediaBox \[0 0 842 421\]/); assert.match(out, /MediaBox \[0 0 595 842\]/); assert.equal(out.split("(Pathway) Tj").length, 2);
});

// ---------- The real server ----------
const PORT = 37000 + Math.floor(Math.random() * 900), dir = mkdtempSync(join(tmpdir(), "pagefill-")), url = `http://localhost:${PORT}`, jar = {};
let server;
const call = async (u, path, body) => { const res = await fetch(url + path, { method: body ? "POST" : "GET", headers: { cookie: jar[u] ?? "" }, body: body && JSON.stringify(body) }), buf = Buffer.from(await res.arrayBuffer()), text = buf.toString("latin1"); let json = null; try { json = JSON.parse(buf.toString("utf8")); } catch { /* a file */ } return { status: res.status, json, text, buf, type: res.headers.get("content-type") }; };
const worker = "jo.bloggs", manager = "sam.patel", admin = "alex.reid", auditor = "priya.shah", id = "alex";
const shot = Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, 0, 90, 0, 60, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1, 0xff, 0xd9]).toString("base64"); // a JPEG's header: 60 by 90
before(async () => {
  server = spawn(process.execPath, ["server.js", "--demo"], { cwd: new URL(".", import.meta.url), env: { ...process.env, PORT, DATA_DIR: dir, ANTHROPIC_API_KEY: "", MOCK_AI: "1" } });
  let out = "";
  await new Promise((ok, no) => { server.stderr.on("data", (d) => (out += d)); server.stdout.on("data", (d) => { out += d; if (out.includes("Pathway on")) ok(); }); server.on("exit", () => no(new Error(out))); });
  for (const [, u, p] of out.matchAll(/^\s+\w+\s+([\w.]+)\s+(\S+)$/gm)) jar[u] = (await fetch(`${url}/api/login`, { method: "POST", body: JSON.stringify({ username: u, password: p }) })).headers.get("set-cookie").split(";")[0];
  const h = (await call(admin, "/api/properties")).json.find((x) => x.id === "10-example-street");
  assert.equal((await call(admin, "/api/properties", { propertyId: h.id, name: h.name, line1: "1 Pretend Row", town: "Birmingham", postcode: "ZZ1 1ZZ", rooms: h.rooms.length, provider: W, managingAgent: h.managingAgent, formSet: "windrush" })).status, 200);
});
after(() => { server?.kill(); rmSync(dir, { recursive: true, force: true, maxRetries: 20 }); });
const files = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? files(p) : [p]; });

test("server: blank forms for staff, the finished pages filed with what was typed, and the National Insurance number kept nowhere else", async () => {
  const send = async (files) => (await zipOf(files)).map((f) => ({ name: f.name, data: f.buf.toString("base64") })), look = await call(admin, "/api/form-pack", { files: await send(base()) });
  assert.deepEqual(look.json.pages, { pdfs: 3, checked: 1, plain: [`${W} WR-21`] });
  const { pack } = (await call(admin, "/api/form-pack", { files: await send(base()), add: true })).json;
  assert.deepEqual([pack.no, pack.pages.checked, "maps" in pack, "templates" in pack], [1, 1, false, false]);

  // Blank forms: any of the support team; ending a licence is not for a worker; a name that is not a form opens nothing.
  const blank = (u, code, set = "windrush") => call(u, `/api/provform/blank?set=${encodeURIComponent(set)}&code=${encodeURIComponent(code)}`);
  const one = await blank(worker, "WR-5"); assert.deepEqual([one.status, one.type, one.buf.equals(pdf)], [200, "application/pdf", true]);
  assert.deepEqual([(await blank(auditor, "WR-10")).status, (await blank(worker, "WR-TERM")).status, (await blank(manager, "WR-TERM")).status, (await blank(worker, "../x")).status, (await blank(worker, "WR-5", "../..")).status, (await blank("nobody", "WR-5")).status], [200, 404, 200, 404, 404, 401]);
  const agent = Object.keys(jar).find((u) => ![worker, manager, admin, auditor].includes(u)); if (agent) assert.equal((await blank(agent, "WR-5")).status, 403);
  const list = (await call(worker, "/api/provform/open", { id })).json;
  assert.deepEqual([list.rows.find((x) => x.code === "WR-5").blank, list.blanks.map((x) => [x.code, x.staff])], [true, [["WR-10", true]]]); // the staff-only one is marked

  const F = (await call(worker, "/api/provform/open", { id, code: "WR-5" })).json; assert.deepEqual([F.real.no, F.real.map.items.length], [1, 7]);
  assert.equal((await call(worker, "/api/provform/open", { id, code: "WR-21" })).json.real, null); // no checked positions: Pathway's own layout
  const v = { [key("Resident Name")]: "Alex", [key("NI Number")]: "QQ123456C", [key("Height")]: "Łong and tall" }, sign = (page, more) => call(worker, "/api/provform/sign", { id, code: "WR-5", version: F.words.version, data: { v }, name: "Alex", read: true, image: `data:image/jpeg;base64,${shot}`, ...(page && { page }), ...more });
  assert.equal((await sign(null)).status, 409); assert.equal((await sign({ no: 9, shots: [shot] })).status, 409); // the pack must be the one on the screen
  assert.match((await sign({ no: 1, shots: [] })).json.error, /pages did not come through/); assert.match((await sign({ no: 1, shots: ["aGVsbG8="] })).json.error, /pages did not come through/);
  assert.equal((await sign({ no: 1, shots: [shot] }, { data: { v: { ...v, today: "2001-01-01" } } })).status, 409);
  const done = await sign({ no: 1, shots: [shot] }); assert.equal(done.status, 200, done.text);
  assert.deepEqual([done.json.status, done.json.pack, done.json.answers.find(([l]) => l === "Height")?.[1]], ["signed", 1, "Łong and tall"]); // letters the PDF writer can't print are fine on a picture
  assert.ok(done.json.answers.every(([l]) => l)); // every answer has a name to read aloud
  assert.doesNotMatch(done.text, /QQ ?12|National Insurance/i);
  const filed = (await call(worker, `/api/proof-file?id=${id}&file=${encodeURIComponent(done.json.file)}`)).text;
  assert.match(filed, /MediaBox \[0 0 595 893\]/); assert.match(filed, /Signing record: WR-5/); assert.match(filed, /Signed on screen by Alex/); assert.doesNotMatch(filed, /QQ ?12/);

  assert.doesNotMatch((await call(worker, "/api/residents")).text, /ong and tall/); // no answers in the residents list
  assert.deepEqual((await call(auditor, "/api/provform/open", { id, code: "WR-5" })).json.records[0].answers, done.json.answers);

  // The form filler: a checked form comes back as answers for the browser to write on the real page, the other as a finished PDF.
  const P = (await call(worker, "/api/provform/open", { id, all: true })).json; assert.deepEqual(Object.keys(P.real), ["WR-5"]);
  const z = (await call(worker, "/api/provform/pack", { id, set: "windrush", codes: ["WR-5", "WR-21"], typed: P.typed })).json.files;
  assert.deepEqual(z.map((f) => [f.code, !!f.v, !!f.data]), [["WR-5", true, false], ["WR-21", false, true]]);
  await new Promise((k) => setTimeout(k, 500));
  assert.deepEqual(files(dir).filter((f) => /QQ ?123456C|QQ 12 34 56 C/.test(readFileSync(f, "latin1"))), []);
});

test("a long name goes small on the form, never onto an added page", () => {
  const sp = { code: "X-1", title: "Made up", at: ["name"], sections: [["", [{ key: "name", label: "Name" }]]] }, who = "Bartholomew Featherstonehaugh-Smythe";
  const out = layout(sp, { pages: 1, items: [{ f: 0, b: [[1, 0, 0, 115, 11]] }] }, { v: { name: who }, rows: [], checks: [], missed: [] }, { worker: "Jo" }, (s, z) => s.length * z * 0.5);
  assert.equal(out.more.length, 0); assert.equal(out.ops.map((o) => o.t).join(" "), who);
});
