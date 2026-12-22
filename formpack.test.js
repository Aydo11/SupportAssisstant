// The form pack (formpack.js): checking it, and knowing which provider's form an upload is. Every word and form here is made up:
// the providers' real wording is never in the code or the tests.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkPack, detector, wordsIn, readWording, setFor, marks, SURE } from "./formpack.js";
import { DOCX, missing } from "./public/filemeta.js";
import { settleRead } from "./intake.js";
import { checkSort } from "./sort.js";
import { planImport, readDocs } from "./roommatch.js";
import { textFrom } from "./sheetimport.js";
import { makePdf } from "./public/pdfwrite.js";
import { makeZip } from "./public/zipwrite.js";

const T = (id, provider, code, title, crm, phrases, over = {}) => ({ id, provider, code, title, crm_doc_type: crm, also_covers: [], kind: "form", detect: { titles: [`${title} ${code}`], filenames: [code], phrases }, fields: [{ section: "", label: "Resident name", type: "text" }], ...over });
const cat = ["the cat may sit on any chair", "ring the little bell twice", "i will not feed the cat cheese"];
const PACK = { name: "Pretend pack", version: "1", templates: [
  T("dw-9", "Dawson Housing", "SD09", "Cat Rights", "other", [...cat, "dawson cats are the best cats"], { kind: "prose" }),
  T("dw-2", "Dawson Housing", "SD02", "Cat Referral", "referral", ["who sent the cat", "how wild is the cat"], { also_covers: ["risk_assessment", "consent_form"] }),
  T("wr-8", "Windrush Alliance", "WR-8", "Wild Cat Guidance", "other", ["how to score a wild cat"], { kind: "guide", fields: [] }),
  T("wr-9", "Windrush Alliance", "WR-9", "Wild Cat Score", "risk_assessment", ["claws from one to five", "how to score a wild cat"]),
  T("wr-4", "Windrush Alliance", "WR-4", "Milk Money Form", "consent_form", ["i let the milkman ask the dairy"]),
  T("co-9", "Concept Housing", "SD-9", "Wild Cat Score", "risk_assessment", ["claws from one to ten", "how to score a wild cat"]),
  T("co-19", "Concept Housing", "SD-19", "Cat Rights", "other", [...cat, "concept cats are the best cats"], { kind: "prose" }),
] };
const MD = "# Dawson blank forms\n\n## SD09 Cat Rights\n\nCRM type: other\n\n**CAT RIGHTS**\n\n| Resident name |  | Date |  |\n|---|---|---|---|\n\nI know the cat may sit on any chair, even the good one.\n\n## SD02 Cat Referral\n\nCRM type: referral\n\nWho sent the cat, and how wild is the cat today?\nPlease say.\n";
const file = (name, x) => ({ name, buf: Buffer.from(typeof x === "string" ? x : JSON.stringify(x)) }), files = [file("form-templates.json", PACK), file("Dawson.md", MD)];
const pack = checkPack(files), find = detector(pack.templates), pdf = (...lines) => Buffer.from(makePdf(lines.map((p) => ({ p })))).toString("base64");

test("a pack: checked, its wording split by form, and what has no wording is said", () => {
  assert.equal(pack.templates.length, 7);
  assert.equal(pack.words["dw-9"], "CAT RIGHTS\nResident name\nDate\nI know the cat may sit on any chair, even the good one.");
  assert.ok(pack.missing.includes("Windrush Alliance WR-9") && !pack.missing.includes("Dawson Housing SD02") && !pack.missing.includes("Windrush Alliance WR-8")); // guidance has nothing to fill in
  assert.deepEqual(["Dawson Housing", "Windrush Alliance", "Concept Housing", "Acme Homes"].map(setFor), ["dawson", "windrush", "sd", "acme-homes"]);
  assert.deepEqual(readWording("no forms here"), {});
  const bad = (f, re) => assert.throws(() => checkPack(f), re), one = (o) => [file("a.json", { templates: [{ ...PACK.templates[0], ...o }] })];
  bad([], /Choose the form pack/); bad([file("a.md", MD)], /Choose one form-templates/); bad([file("a.json", "{")], /could not be read/); bad([file("a.json", {})], /no list of forms/);
  bad([...files, file("a.exe", "x")], /one zip, or .json and .md/); bad([file("a.json", "x".repeat(2e6 + 1))], /over 2 MB/);
  bad(one({ id: "../x" }), /no proper id/); bad(one({ kind: "script" }), /does not know/); bad(one({ fields: [{ label: "A", type: "evil" }] }), /can't read/); bad(one({ detect: null }), /no proper list/);
  bad([file("a.json", { templates: [PACK.templates[0], PACK.templates[0]] })], /twice/); bad([files[0], file("b.md", "# Nobody forms\n")], /does not name a provider/);
});

test("the same code at two providers is two forms, told apart by what they say", () => {
  const dw = find(["Cat Rights SD09\nDawson cats are the best cats"]), co = find(["Wild Cat Score (SD-9)\nClaws from one to ten"]);
  assert.deepEqual([dw.id, dw.type, dw.set], ["dw-9", "proof", "dawson"]);
  assert.deepEqual([co.id, co.type, co.set], ["co-9", "risk", "sd"]);
  // No title: the wording says it when it is nearly all there. Wording two providers share is not enough to be sure.
  assert.equal(find([...cat, "Concept Housing. Concept cats are the best cats"].join(". "), "scan SD-19.pdf").id, "co-19");
  assert.ok((find(cat.join(". "))?.confidence ?? 0) < SURE);
});

test("WR-9 is not WR-8, WR-4 is not a risk assessment, and an ordinary letter is not a form", () => {
  assert.deepEqual([find("Wild Cat Score (WR-9)\nHow to score a wild cat").id, find("Wild Cat Guidance WR-8\nHow to score a wild cat").id], ["wr-9", "wr-8"]);
  const four = find("Milk Money Form (WR-4)");
  assert.deepEqual([four.type, four.extra], ["hb", true]);
  assert.equal(find("Dear Kit, your GP visit is on Monday at ten. Please bring your letter."), null);
  assert.equal(find([]), null);
});

test("a title that lost its number in the PDF is still known, but only when one form fits it", () => {
  // The wording alone would point at the other provider's form.
  assert.equal(find("Wild Cat Score (WR-\nClaws from one to ten. How to score a wild cat").id, "wr-9");
  assert.equal(find("Wild Cat Score (WR-7)\nMade up"), null); // a different number is not a lost one
  const two = detector(checkPack([file("a.json", { templates: [PACK.templates[3], { ...PACK.templates[3], id: "wr-99", code: "WR-99", detect: { titles: ["Wild Cat Score WR-99"], filenames: [], phrases: [] } }] })]).templates);
  assert.equal(two("Wild Cat Score (WR-\nMade up"), null);
});

test("a title that is only in a Word text box is found; Word stores each box twice", async () => {
  const box = (t) => `<w:txbxContent><w:p><w:r><w:t>${t}</w:t></w:r></w:p></w:txbxContent>`;
  const docx = async (body, head) => ({ name: "scan.docx", type: DOCX, data: Buffer.from(await makeZip([{ name: "word/document.xml", data: new TextEncoder().encode(`<w:document><w:body>${body}</w:body></w:document>`) }, ...(head ? [{ name: "word/header1.xml", data: new TextEncoder().encode(`<w:hdr><w:p><w:r><w:t>${head}</w:t></w:r></w:p></w:hdr>`) }] : [])]).arrayBuffer()).toString("base64") });
  const f = await docx(`<w:p><w:r><mc:AlternateContent><mc:Choice>${box("Wild Cat Score (WR-9)")}</mc:Choice><mc:Fallback>${box("Wild Cat Score (WR-9)")}</mc:Fallback></mc:AlternateContent></w:r></w:p><w:p><w:r><w:t>Name:</w:t></w:r></w:p>`), words = await wordsIn(f);
  assert.equal(words[0].match(/Wild Cat Score/g).length, 1);
  assert.equal(find(words).id, "wr-9");
  assert.equal(find(await wordsIn(await docx("<w:p><w:r><w:t>Name:</w:t></w:r></w:p>", "Wild Cat Score (WR-9)"))).id, "wr-9");
  assert.deepEqual(await wordsIn({ type: DOCX, data: "bm90IGEgemlw" }), []); // damaged: the usual checks carry on
});

test("a PDF is read page by page; more forms further on are named, not split", async () => {
  const pages = await wordsIn({ type: "application/pdf", data: pdf("Wild Cat Score (SD-9)", "Claws from one to ten") });
  assert.equal(find(pages).id, "co-9");
  assert.deepEqual(find([pages[0], "Cat Rights SD-19\nRing the little bell twice"]).also, ["SD-19 Cat Rights"]);
  assert.deepEqual(await wordsIn({ type: "image/png", data: "eA==" }), []);
});

test("sure of the form decides what it is, before the code; whose it is stays with the name check", async () => {
  const people = [{ id: "a", name: "Ann Made-Up", formSet: "dawson" }], hit = find("Wild Cat Score (SD-9)"), ai = { residentName: "Ann Made-Up", folder: "licence", code: "SD9", docType: "Licence" };
  const s = checkSort(ai, { name: "x.pdf" }, people, "2026-12-10", hit);
  assert.deepEqual([s.folder, s.residentId, s.code], ["risk", "a", "SD-9"]);
  assert.match(s.reason, /Concept Housing SD-9, Wild Cat Score/);
  assert.equal(checkSort({ ...ai, residentName: "" }, { name: "x.pdf" }, people, "2026-12-10", hit).residentId, "");
  const f = [{ name: "a.pdf", hit: find("Cat Referral SD02") }], read = { documents: [{ file: "a.pdf", type: "note", code: "SD-1" }], risks: [] };
  settleRead(f, read, "sd");
  assert.deepEqual([f[0].kind, f[0].code, read.documents[0].covers], ["needs", "SD02", ["risk"]]);
  const [d] = readDocs([{ name: "WR-9 thing.pdf", data: pdf("x") }]), person = { key: "r:a", name: "Ann", formSet: "windrush", status: "existing" };
  const row = (h) => planImport({ people: [person], logs: [], docs: [{ ...d, hit: h }], assign: { [d.key]: "r:a" } }).rows[0].items[0].folder;
  assert.deepEqual([row(find("Milk Money Form (WR-4)")), row(null)], ["hb", "risk"]);
});

test("one paper can count for more than one kind; a person's own choice of folder wins", () => {
  const hit = find("Cat Referral SD02"), ok = (f) => missing({ formSet: "dawson", tenancy: {} }, [{ name: "a", ...f }]).filter((x) => x.ok).map((x) => x.label);
  assert.deepEqual(ok({ folder: "needs", ...marks(hit, "needs") }), ["Needs assessment (SD2)", "Risk assessment"]);
  assert.deepEqual(ok({ folder: "plan", ...marks(hit, "plan") }), ["Support plan"]);
  assert.deepEqual(marks(null, "plan"), {});
});

test("an older Windows text file keeps its pound signs and quotes", () => {
  assert.equal(textFrom(Buffer.from([0xa3, 0x35, 0x20, 0x93, 0x6f, 0x6b, 0x94, 0x20, 0x96, 0x80])), "£5 “ok” –€");
  assert.equal(textFrom(Buffer.from("£5 “ok”")), "£5 “ok”");
});

// ---------- The real server ----------
const PORT = 38000 + Math.floor(Math.random() * 900), dir = mkdtempSync(join(tmpdir(), "formpack-")), base = `http://localhost:${PORT}`, jar = {};
let server;
const call = async (u, path, body) => { const res = await fetch(base + path, { method: body ? "POST" : "GET", headers: { cookie: jar[u] }, body: body && JSON.stringify(body) }); return { status: res.status, json: await res.json() }; };
const worker = "jo.bloggs", admin = "alex.reid", b64 = (l) => l.map((f) => ({ name: f.name, data: f.buf.toString("base64") }));
before(async () => {
  server = spawn(process.execPath, ["server.js", "--demo"], { cwd: new URL(".", import.meta.url), env: { ...process.env, PORT, DATA_DIR: dir, ANTHROPIC_API_KEY: "", MOCK_AI: "1" } });
  let out = "";
  await new Promise((ok, no) => { server.stderr.on("data", (d) => (out += d)); server.stdout.on("data", (d) => { out += d; if (out.includes("Pathway on")) ok(); }); server.on("exit", () => no(new Error(out))); });
  for (const [, u, p] of out.matchAll(/^\s+\w+\s+([\w.]+)\s+(\S+)$/gm)) jar[u] = (await fetch(`${base}/api/login`, { method: "POST", body: JSON.stringify({ username: u, password: p }) })).headers.get("set-cookie").split(";")[0];
});
after(() => { server?.kill(); rmSync(dir, { recursive: true, force: true, maxRetries: 20 }); });

test("only an admin adds a pack; uploads are then recognised, and nothing needs it", async () => {
  const up = (name, type, data, over = {}) => call(worker, "/api/proofs", { id: "alex", by: "x", name, type, data, folder: "proof", ...over }), score = pdf("Wild Cat Score (SD-9)", "Claws from one to ten");
  const plain = await up("before.pdf", "application/pdf", score);
  assert.deepEqual([plain.status, plain.json.folder, plain.json.known], [200, "proof", undefined]); // no pack: as before
  assert.equal((await call(worker, "/api/form-pack", { files: b64(files), add: true })).status, 403);
  assert.equal((await call(worker, "/api/form-pack")).status, 403);
  const look = (await call(admin, "/api/form-pack", { files: b64(files) })).json;
  assert.deepEqual([look.changed, look.kept, (await call(admin, "/api/form-pack")).json.pack], [2, [], null]); // only a look
  assert.equal((await call(admin, "/api/form-pack", { files: b64([file("a.json", "{")]), add: true })).status, 400);
  const added = (await call(admin, "/api/form-pack", { files: b64(files), add: true })).json.pack;
  assert.deepEqual([added.no, added.by, added.files.length, added.templates], [1, "Alex Reid", 2, undefined]);
  const words = (await call(admin, "/api/form-words")).json.forms.find((f) => f.code === "SD9");
  assert.deepEqual([words.versions.length, words.versions[0].name], [1, "Form pack 1"]);

  const p = (await up("after.pdf", "application/pdf", score)).json;
  assert.deepEqual([p.folder, p.known], ["risk", { id: "co-9", provider: "Concept Housing", code: "SD-9", title: "Wild Cat Score" }]);
  assert.equal((await up("mine.pdf", "application/pdf", score, { folder: "proof", checked: true })).json.folder, "proof"); // the worker looked and chose
  const res = (await call(worker, "/api/residents")).json.find((x) => x.id === "alex");
  assert.equal(res.proofs.find((x) => x.name === "before.pdf").folder, "proof"); // already filed: it stays as it was
  assert.equal(res.proofs.find((x) => x.name === "after.pdf").known.code, "SD-9");
  const s = (await call(worker, "/api/sort", { file: { name: "scan.pdf", type: "application/pdf", data: score } })).json;
  assert.deepEqual([s.folder, s.code, s.residentId], ["risk", "SD-9", ""]); // sure of the form is not sure of the person
});

test("a new pack adds new wording; a form with its own Word or text file keeps that", async () => {
  await call(admin, "/api/form-words", { set: "dawson", code: "SD9", name: "own.txt", data: Buffer.from("MY OWN CAT RIGHTS\nI know the cat has a chair of its own to sit on.\nI know when the cat is fed.").toString("base64"), add: true });
  const next = [files[0], file("Dawson.md", MD.replaceAll("Please say.", "Please say it now.").replace("the good one", "the best one"))], look = (await call(admin, "/api/form-pack", { files: b64(next), add: true })).json;
  assert.equal(look.pack.no, 2);
  const forms = (await call(admin, "/api/form-words")).json.forms, v = (c) => forms.find((f) => f.code === c).versions.map((x) => x.name);
  assert.deepEqual([v("SD2"), v("SD9")], [["Form pack 1", "Form pack 2"], ["Form pack 1", "own.txt"]]);
});
