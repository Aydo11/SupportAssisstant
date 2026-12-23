// Windrush and Concept forms through the same engine as Dawson's, and staff-only forms kept from the resident.
// Every form and every word here is made up: the providers' real wording is private and never in this repository.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { staffOnly, noStaffFiles } from "./public/filemeta.js";
import { wholeFile, wholePdfBlocks, STAFF_COPY } from "./public/wholefile.js";
import { sessions } from "./public/timeline.js";
import { stopsFor } from "./public/journey.js";
import { makePdf } from "./public/pdfwrite.js";
import { DEFAULT_SETS } from "./public/formtypes.js";
import { JOBS } from "./public/provforms.js";

const field = ([label, type, o]) => ({ section: "", label, type, ...o });
const T = (provider, code, title, crm, fields, over) => ({ id: `${provider}-${code}`.toLowerCase().replace(/[^a-z0-9]+/g, "-"), provider, code, title, crm_doc_type: crm, also_covers: [], kind: "form",
  detect: { titles: [`${title} (${code})`], filenames: [], phrases: [] }, fields: fields.map(field), ...over });
const letter = (p, code, title) => T(p, code, title, "other", [["Name of Resident", "text"], ["Date", "date"], ["Missed session date and time", "datetime"], ["New appointment date and time", "datetime"], ["Support Worker name", "text"]], { kind: "prose" });
const W = "Windrush Alliance", C = "Concept Housing", R = "Reliance Social Housing";
const PACK = [
  T(W, "WR-1", "Pretend needs", "needs_assessment", [["Resident Name", "text"]]), T(W, "WR-9", "Pretend risk", "risk_assessment", [["Resident Name", "text"]]),
  T(W, "WR-10", "Pretend private risk sheet", "risk_assessment", [["Resident Name", "text"]]), T(W, "WR-5", "Pretend lost person", "other", [["Resident Name", "text"], ["Height", "text"]]),
  letter(W, "WR-16", "Pretend letter one"), letter(W, "WR-17", "Pretend letter two"), letter(W, "WR-18", "Pretend letter three"), T(W, "WR-23", "Pretend guide", "other", [], { kind: "guide" }),
  T(C, "SD-5", "Pretend lost cat owner", "other", [["Resident Name", "text"], ["Shoe size", "text"]]),
  T(R, "RL-2", "Pretend first chat", "referral", [["Surname", "text"], ["Previous address", "long_text"], ["Managing agent", "text"], ["Favourite ghost", "text"]]),
  T(R, "RL-4", "Pretend details", "other", [["Name", "text"], ["Address", "address"], ["Date moved in", "date"], ["Mobile number", "phone"], ["Support Worker Name", "text"]]),
  T(R, "RL-9", "Pretend cat facts and cat licence", "licence", [["The cat facts are true and I have read them", "signature_per_statement"], ["Name", "text"], ["The cat licence is fair and I agree to it", "signature_per_statement"], ["Date signed", "date"]], { kind: "prose" }), T(R, "RL-12", "Pretend worry sheet", "risk_assessment", [["Name", "text"]]),
  T(C, "CH-TERM", "Pretend goodbye letter", "other", [["Tenant Name", "text"], ["NI", "ni_number"], ["Licence end date", "date"], ["Reason for the goodbye", "long_text"], ["Name and job title", "text"]], { kind: "prose" }),
];
const MISS = "Dear ………………\nThe cat was due to meet you on ……………, and it went cold.\nThe cat will try again on: ……………\nYours,\n………………\nJust pretend, for a test.";
const WORDS = { "WR-1": "PRETEND NEEDS\nResident Name:\nThis sheet is only pretend and is here for a test.", "WR-9": "PRETEND RISK\nResident Name:\nThis sheet is only pretend and is here for a test.", "WR-10": "PRETEND PRIVATE RISK SHEET\nResident Name:\nThis sheet is only pretend and is here for a test.",
  "WR-5": "PRETEND LOST PERSON\nResident Name:\nHeight:\nThis sheet is only pretend and is here for a test.", "WR-16": MISS, "WR-17": MISS, "WR-18": MISS,
  "SD-5": "PRETEND LOST CAT OWNER\nResident Name:\nShoe size:\nThis sheet is only pretend and is here for a test.",
  "CH-TERM": "PRETEND GOODBYE\nTenant Name:\nNI:\nThe cat says goodbye. Your stay will end on ______ at noon.\nREASON FOR THE GOODBYE:\nYours,\n(Name)\n(Job title)\nJust pretend, for a test." };
Object.assign(WORDS, { "RL-2": "PRETEND FIRST CHAT\nSurname:\nPrevious address:\nManaging agent:\nFavourite ghost:\nJust pretend, for a test.", "RL-4": "PRETEND DETAILS\nName:\nAddress:\nDate moved in:\nMobile number:\nSupport Worker Name:\nJust pretend, for a test.",
  "RL-9": "PRETEND CAT FACTS\nThe cat facts are true and I have read them\nPRETEND CAT LICENCE\nName:\nThe cat licence is fair and I agree to it\nDate signed:\nJust pretend, for a test.", "RL-12": "PRETEND WORRY SHEET\nName:\nThis sheet is only pretend and is here for a test." });
const md = (p) => `# ${p} blank forms\n\n${PACK.filter((t) => t.provider === p && WORDS[t.code]).map((t) => `## ${t.code} ${t.title}\n\n${WORDS[t.code].split("\n").join("\n\n")}\n`).join("\n")}`;
const b64 = (t) => Buffer.from(t).toString("base64");
const FILES = [{ name: "form-templates.json", data: b64(JSON.stringify({ name: "Pretend pack", version: "1", templates: PACK })) }, { name: "Windrush.md", data: b64(md(W)) }, { name: "Concept.md", data: b64(md(C)) }, { name: "Reliance.md", data: b64(md(R)) }];

// ---------- Staff-only forms, without a server ----------
test("a staff-only form is known by its mark, its code in this provider's set, or its name", () => {
  for (const [f, set, want] of [[{ name: "scan.pdf", staff: true }, "dawson", true], [{ name: "WR-10_Ann.pdf" }, "windrush", true], [{ name: "wr10 ann.pdf" }, "", true], [{ name: "SD-10.pdf" }, "sd", true], [{ name: "Risk_for_staff_eyes_only.pdf" }, "", true],
    [{ name: "SD10 Photo ID consent.pdf" }, "dawson", false], [{ name: "SD10.pdf" }, "", true], [{ name: "SD10.pdf", known: { code: "SD10" } }, "", false], [{ name: "WR-9.pdf" }, "windrush", false], [{ name: "WR-100.pdf" }, "windrush", false], [{ name: "letter.pdf" }, "", false]]) assert.equal(staffOnly(f, set), want, f.name);
});

const today = "2026-12-20", ann = { id: "ann", name: "Ann Made-Up", moveIn: "2026-12-01", actions: [], actionEvents: [], formSet: "windrush", risks: [], goals: [], documents: {},
  notes: [{ id: "n1", date: "2026-12-08", worker: "Jo Bloggs", title: "Budget", text: "We did a budget.", createdAt: "2026-12-08T10:00:00Z", nextSteps: [], lateEntries: [] }],
  proofs: [{ key: "a", name: "budget.pdf", file: "a", date: "2026-12-08", uploadedAt: "2026-12-08T10:00:00Z", noteId: "n1", by: "Jo Bloggs" }, { key: "b", name: "hush-sheet.pdf", file: "b", date: "2026-12-08", uploadedAt: "2026-12-08T10:00:00Z", noteId: "n1", by: "Jo Bloggs", staff: true }],
  files: [{ key: "c", name: "hush-form.pdf", file: "c", date: "2026-12-08", status: "Read", staff: true }], roadmap: { start: "2026-12-07", weeks: [{ week: 1, title: "Budget", outcome: "A budget", risk: "", proof: "budget" }], gaps: [] } };

test("staff-only forms: never proof of a session, never on the journey the resident sees, never in a copy unless it is the labelled staff copy", () => {
  assert.deepEqual(sessions(ann)[0].proofs.map((p) => p.name), ["budget.pdf"]);
  assert.doesNotMatch(JSON.stringify(stopsFor(ann, today).map((s) => s.proofs)), /hush/);
  const flat = (secs, o) => makePdf(wholePdfBlocks(secs, { name: ann.name, from: ann.moveIn, to: today, by: "Jo", when: "now", ...o }, makePdf), "x"), text = async (b) => Buffer.from(b instanceof Uint8Array ? b : await new Blob([b]).arrayBuffer()).toString("latin1");
  const usual = wholeFile(ann, { today }), staff = wholeFile(ann, { today, staff: true });
  assert.doesNotMatch(JSON.stringify(usual), /hush/); assert.match(JSON.stringify(usual), /budget\.pdf/);
  assert.match(JSON.stringify(staff), /STAFF ONLY: hush-sheet\.pdf/); assert.match(JSON.stringify(staff), /STAFF ONLY: hush-form\.pdf/);
  assert.deepEqual([noStaffFiles(ann).proofs.length, noStaffFiles(ann).files.length], [1, 0]);
  return Promise.all([text(flat(usual)), text(flat(staff, { staff: true }))]).then(([a, b]) => { assert.doesNotMatch(a, /hush|STAFF COPY/); assert.ok(b.includes(STAFF_COPY.slice(0, 11)) && b.includes("hush-sheet.pdf")); });
});

test("every form that is filled in here has a job; assessments, plans, reviews and session records are only recognised and filed", () => {
  for (const [set, { forms }] of Object.entries(DEFAULT_SETS)) for (const f of forms) {
    if (f.job) assert.ok(JOBS[f.job], `${set} ${f.code}`);
    if (f.staff || ["risk", "plan", "review", "note"].includes(f.type) || (f.type === "needs" && !["referral", "stage2"].includes(f.job))) assert.equal(f.job, undefined, `${set} ${f.code}`);
  }
  assert.deepEqual(Object.values(DEFAULT_SETS).flatMap((s) => s.forms).filter((f) => JOBS[f.job]?.managers).map((f) => f.code), ["CH-TERM"]);
});

// ---------- The real server ----------
const PORT = 38000 + Math.floor(Math.random() * 900), dir = mkdtempSync(join(tmpdir(), "provsets-")), base = `http://localhost:${PORT}`, jar = {};
let server;
const call = async (u, path, body) => { const res = await fetch(base + path, { method: body ? "POST" : "GET", headers: { cookie: jar[u] }, body: body && JSON.stringify(body) }), text = await res.text(); let json = null; try { json = JSON.parse(text); } catch { /* a file */ } return { status: res.status, text, json }; };
const worker = "jo.bloggs", manager = "sam.patel", admin = "alex.reid", id = "alex";
const provider = async (formSet, name) => { const h = (await call(admin, "/api/properties")).json.find((x) => x.id === "10-example-street");
  assert.equal((await call(admin, "/api/properties", { propertyId: h.id, name: h.name, line1: "1 Pretend Row", town: "Birmingham", postcode: "ZZ1 1ZZ", rooms: h.rooms.length, provider: name, managingAgent: h.managingAgent, formSet })).status, 200); };
before(async () => {
  server = spawn(process.execPath, ["server.js", "--demo"], { cwd: new URL(".", import.meta.url), env: { ...process.env, PORT, DATA_DIR: dir, ANTHROPIC_API_KEY: "", MOCK_AI: "1" } });
  let out = "";
  await new Promise((ok, no) => { server.stderr.on("data", (d) => (out += d)); server.stdout.on("data", (d) => { out += d; if (out.includes("Pathway on")) ok(); }); server.on("exit", () => no(new Error(out))); });
  for (const [, u, p] of out.matchAll(/^\s+\w+\s+([\w.]+)\s+(\S+)$/gm)) jar[u] = (await fetch(`${base}/api/login`, { method: "POST", body: JSON.stringify({ username: u, password: p }) })).headers.get("set-cookie").split(";")[0];
  const add = await call(admin, "/api/form-pack", { files: FILES, add: true }); assert.equal(add.status, 200, add.text);
});
after(() => { server?.kill(); rmSync(dir, { recursive: true, force: true, maxRetries: 20 }); });
const open = (u, more) => call(u, "/api/provform/open", { id, ...more });
const sign = (u, code, more) => call(u, "/api/provform/sign", { id, code, version: 1, ...more });
const pdf = async (f) => (await call(worker, `/api/proof-file?id=${id}&file=${encodeURIComponent(f)}`)).text;

test("server: a resident is only offered their own provider's forms, and none when the provider is not set", async () => {
  await provider("windrush", "Windrush Alliance");
  assert.deepEqual((await open(worker)).json.rows.map((x) => x.code), ["WR-5", "WR-16", "WR-17", "WR-18", "WR-23"]); // not the needs assessment or either risk assessment
  for (const code of ["SD-5", "CH-TERM", "WR-1", "WR-10"]) assert.equal((await open(admin, { code })).status, 400, code);
  assert.match((await sign(worker, "WR-23", {})).json.error, /for staff to read/);
  await provider("", "Somebody Else");
  assert.deepEqual((await open(worker)).json.rows, []);
  await provider("windrush", "Windrush Alliance");
});

test("server: the final warning letter needs three missed visits on three different days", async () => {
  const day = (k) => new Date(Date.now() - k * 864e5).toISOString().slice(0, 10), long = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const miss = async (date) => (await call(worker, "/api/missed", { id, date, reason: "Pretend: no answer" })).json.noteId, [a, a2, b, c] = [await miss(day(4)), await miss(day(4)), await miss(day(2)), await miss(day(1))];
  const mk = (missed, more) => sign(worker, "WR-18", { data: { v: { name: "Ann" }, missed }, checked: true, ...more });
  for (const bad of [[a, b], [a, a2, b], [a, b, "made-up"]]) assert.match((await mk(bad)).json.error, /three missed visits on different days/);
  assert.match((await mk([a, b, c], { checked: false })).json.error, /checked if something is wrong/);
  const ok = await mk([c, a, b]); assert.equal(ok.status, 200, ok.text);
  assert.ok((await pdf(ok.json.file)).includes(`due to meet you on ${long(day(4))}, ${long(day(2))} and ${long(day(1))},`));
});

test("server: the letter that ends a licence is for managers and admins only, and is never in the form filler", async () => {
  const set = "sd"; await provider(set, "Concept Housing"); // Concept's set
  assert.deepEqual((await open(worker)).json.rows.map((x) => x.code), ["SD-5"]);
  assert.deepEqual((await open(admin)).json.rows.map((x) => x.code), ["SD-5", "CH-TERM"]);
  assert.equal((await open(worker, { code: "CH-TERM" })).status, 403);
  const data = { v: { name: "Ann Made-Up", ni: "QQ123456C", endDate: "2027-01-31", reason_for_the_goodbye: "Pretend reason", jobTitle: "Pretend manager" } };
  assert.equal((await sign(worker, "CH-TERM", { data, checked: true })).status, 403);
  assert.equal((await call(worker, "/api/provform/draft", { id, code: "CH-TERM", data })).status, 403);
  assert.match((await sign(admin, "CH-TERM", { data })).json.error, /checked if something is wrong/);
  const ok = await sign(admin, "CH-TERM", { data, checked: true }); assert.equal(ok.status, 200, ok.text);
  const text = await pdf(ok.json.file); for (const w of ["will end on 31 January 2027 at noon", "Pretend reason", "Pretend manager", "QQ123456C"]) assert.ok(text.includes(w), w);
  assert.doesNotMatch((await call(admin, "/api/residents")).text, /QQ123456C/);
  const all = (await open(admin, { all: true })).json; assert.equal(all.sets.length, 3); assert.ok(!all.forms.some((f) => f.code === "CH-TERM"));
  assert.equal((await call(admin, "/api/provform/pack", { id, set, codes: ["CH-TERM"], typed: {} })).status, 400);
  assert.equal((await open(manager, { code: "CH-TERM" })).status, 200);
});

test("server: a staff-only risk form is marked when it is added, and is never read into the plan the resident sees", async () => {
  await provider("windrush", "Windrush Alliance");
  const data = Buffer.from(await new Blob([makePdf([{ p: "Pretend private risk sheet (WR-10)" }, { p: "Resident Name: Ann" }], "x")]).arrayBuffer()).toString("base64");
  const up = await call(worker, "/api/proofs", { id, by: "Jo Bloggs", name: "scan.pdf", type: "application/pdf", data }); assert.equal(up.status, 200, up.text);
  const f = (await call(worker, "/api/residents")).json.find((x) => x.id === id).proofs.find((p) => p.name === "scan.pdf");
  assert.deepEqual([f.staff, f.known?.code, f.extra], [true, "WR-10", true]); // known by what it says; it does not stand in for the shared risk assessment
  for (const [path, body] of [["/api/forms", { id }], ["/api/intake/read", {}]]) {
    const res = await call(worker, path, { ...body, files: [{ kind: "risk", name: "scan.pdf", type: "application/pdf", data }] });
    assert.equal(res.status, 400, path); assert.match(res.json.error, /staff eyes only/);
  }
});

test("server: Reliance's forms: only what the record holds is filled in, and a licence is not signed until every part of it is agreed", async () => {
  await provider("reliance", R);
  assert.deepEqual((await open(worker)).json.rows.map((x) => x.code), ["RL-2", "RL-4", "RL-9"]); // the risk assessment is done in Pathway
  const first = (await open(worker, { code: "RL-2" })).json, second = (await open(worker, { code: "RL-4" })).json, home = (await call(admin, "/api/properties")).json.find((x) => x.id === "10-example-street");
  assert.ok(home.managingAgent); assert.deepEqual(first.fill, { agent: home.managingAgent }); // never this home as their last address, and no name split in two
  assert.deepEqual(Object.keys(second.fill).sort(), ["address", "moveIn", "name"]);
  const image = `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, 0, 90, 0, 60, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1, 0xff, 0xd9]).toString("base64")}`;
  const mk = (code, data) => sign(worker, code, { data, name: "Alex", read: true, image, checked: true });
  assert.match((await mk("RL-9", { v: { name: "Alex" }, rows: ["Yes", "Not yet"] })).json.error, /Every part/);
  assert.match((await mk("RL-9", { v: { name: "Alex" }, rows: ["Yes"] })).json.error, /every line/);
  const ok = await mk("RL-9", { v: { name: "Alex" }, rows: ["Yes", "Yes"] }); assert.equal(ok.status, 200, ok.text);
  const chat = await mk("RL-2", { v: { favourite_ghost: "Spooky Pretend Bob" } }); assert.equal(chat.status, 200, chat.text);
  assert.doesNotMatch((await call(worker, "/api/residents")).text, /Spooky/); assert.doesNotMatch((await call(admin, "/api/access-log")).text, /Spooky/);
});
