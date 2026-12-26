// A provider's own forms (public/provforms.js, formwords.js): the wording an admin adds, filling in, signing and filing.
// Every word of the forms here is made up: a provider's real wording is never in the code or the tests.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, readdirSync, readFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildSpec, useSpecs, specsFor, specOf, fieldsOf, cleanData, formProblem, parseWording, fillWording, statusLine, packSpecs, packFields, packValues } from "./public/provforms.js";
import { DEFAULT_SETS } from "./public/formtypes.js";
import { checkPack, setFor } from "./formpack.js";
import { missing } from "./public/filemeta.js";
import { sessions } from "./public/timeline.js";
import { fileGaps } from "./public/requests.js";
import { readBlank, readBack, lostClauses } from "./formwords.js";
import { makeZip } from "./public/zipwrite.js";
import { makePdf, canPrint } from "./public/pdfwrite.js";

const enc = (s) => new TextEncoder().encode(s), zip = async (files) => Buffer.from(await makeZip(files).arrayBuffer()), flat = (f) => f.lines.map((l) => l.map((b) => b.t).join(""));
// Made-up wording, in the shape of a paper form.
const W = {
  SD1: "MADE-UP LICENCE\nThis pretend licence starts on Click or tap to enter a date.\n[NAME OF PERSON] may stay at [ADDRESS] in the house [INSERT BUILDING ADDRESS].\nBasic rent is £per week.\nEligible service pretend cost £ per week\nIneligible service pretend cost£per week\nTotal charge£per week\n4 Be kind to the cat.\nSigned by the guest:\nName:\nDate:\nSigned for the house:\nName:\nDate:\nKeys issued ______",
  SD5: "MADE-UP COUNCIL LETTER\nI______of______Date of Birth: ______ National Insurance No : ______let the cat ask, and my support provider ______\nSignature",
  SD3: "MADE-UP LOST PERSON SHEET\nResident Name:\nNI Number:\nHeight:\nDetails of any marks:\nSupport Worker Name:\nThis sheet is only pretend and is here for a test.",
  SD7: "MADE-UP FIRE LIST\nResident Name\nI have seen the blue door\nI have seen the red bell\nIt has been shown where to stand\nI the Support Worker asked about the door and the bell",
  SD10: "MADE-UP PHOTO SHEET\nTenant Name:________\nPick one of these\n1\nHere is my photo card\n2\nTake my picture today\n3\nNo picture for me, thank you",
  SF2: "MADE-UP INCIDENT SHEET\nName of person completing form\nIncident details\nPolice\nAmbulance\nFire\nDid anything break?\nYes\nNo\nIf yes, say what\nAny other comments:\nSignature",
  SF3: "MADE-UP LETTER\nDear ………………\nTea was due to meet you……………, and it went cold.\nA new day, another appointment (tea): ……………\nat: ……………\nSay no thanks by calling\n………………\nYours sincerely,\n………………\nWorker",
  SF4: "MADE-UP SECOND LETTER\nDear ………………\nTea was due to meet you on ……… and ………, and it went cold.\nSay no thanks by calling\n………………\nYours sincerely,\n………………",
};

// A made-up form pack: what each form asks. Fields: [label, type, more].
const F = (list) => list.map(([label, type, o]) => ({ section: "", label, type, ...o })), sig = (l) => [l, "signature"], line = (l) => [l, "signature_per_statement"];
const T = (code, title, crm, fields, over) => ({ id: `dw-${code.toLowerCase()}`, provider: "Dawson Housing", code, title, crm_doc_type: crm, also_covers: [], kind: "form", detect: { titles: [`${title} ${code}`], filenames: [], phrases: [] }, fields: F(fields), ...over });
const PACK = [
  T("SD01", "Pretend licence", "licence", [["Licence date", "date"], ["Address of room", "address"], ["Name of Licensee", "text"], ["Basic rent", "money"], ["Eligible service pretend cost", "money"], ["Ineligible service pretend cost", "money"], ["Total charge", "money"], ["Building address", "address"],
    sig("Signature"), ["Name", "text", { section: "Signed by the guest" }], ["Date", "date"], ["Name", "text", { section: "Signed on behalf of the house" }], ["Date", "date", { section: "Signed on behalf of the house" }], ["Keys Issued", "text"]], { kind: "prose" }),
  T("SD02", "Pretend referral", "referral", [["Applicant name", "text"]]),
  T("SD03", "Pretend lost person", "other", [["Resident Name", "text"], ["NI Number", "ni_number"], ["Height", "text"], ["Details of any marks", "long_text"], ["Build", "choice", { options: ["Small", "Large"] }], ["Support Worker Name", "text"]]),
  T("SD05", "Pretend letter to the council", "consent_form", [["Name", "text"], ["Address", "address"], ["Date of Birth", "date"], ["National Insurance No", "ni_number"], sig("Signature")], { kind: "prose" }),
  T("SD07", "Pretend fire list", "other", [["Resident Name", "text"], line("I have seen the blue door"), line("I have seen the red bell"), line("It has been shown where to stand"), line("I the Support Worker asked about the door and the bell")]),
  T("SD08", "Pretend charge", "other", [["Total charge for the cat", "money"], ["Personal heat for the cat", "money"], ["Housing and personal support for the cat", "money"], ["Tenant Name", "text"]]),
  T("SD10", "Pretend photo sheet", "consent_form", [["Tenant Name", "text"], ["Tick ONLY ONE", "choice", { options: ["Here is my photo card", "Take my picture today", "No picture for me, thank you"] }]]),
  T("SF02", "Pretend incident", "other", [["Name of person completing form", "text"], ["Incident details", "long_text"], ["Who came?", "multi_choice", { options: ["Police", "Ambulance", "Fire"] }], ["Did anything break?", "choice", { options: ["Yes", "No"] }], ["If yes, say what", "long_text", { follows: "Did anything break?" }], ["Address of incident", "address"], ["Any other comments", "long_text"], sig("Signature")]),
  ...[["SF03", "Pretend letter one"], ["SF04", "Pretend letter two"]].map(([c, n]) => T(c, n, "other", [["Name of Resident", "text"], ["Date", "date"], ["Missed session date and time", "datetime"], ["New appointment date and time", "datetime"], ["New appointment venue", "text"], ["Contact number", "phone"], ["Support Worker name", "text"]], { kind: "prose" })),
  T("SF06", "Pretend guide", "other", [], { kind: "guide" }),
  T("SD99", "Not one we know", "other", [["Resident Name", "text"]]),
];
const packFiles = [{ name: "form-templates.json", buf: Buffer.from(JSON.stringify({ name: "Pretend pack", version: "1", templates: PACK })) }, { name: "Dawson.md", buf: Buffer.from(`# Dawson blank forms\n\n${Object.entries(W).filter(([c]) => c !== "SD3").map(([c, w]) => `## ${c.replace(/(\d+)/, (n) => n.padStart(2, "0"))} x\n\n${w.split("\n").join("\n\n")}\n`).join("\n")}`) }];
const checked = checkPack(packFiles).templates;
useSpecs({ dawson: checked.map((t) => buildSpec(t, setFor(t.provider), W[t.code.replace("0", "")])).filter(Boolean) });
const spec = (c) => specOf("dawson", c), keys = (s) => fieldsOf(s).map((x) => x.key);

test("the boxes come from the pack: shared details keep one plain name, signatures are not boxes, and only known forms are used", () => {
  assert.deepEqual(specsFor({ formSet: "dawson" }).map((s) => s.code), ["SD1", "SD2", "SD3", "SD5", "SD7", "SD8", "SD10", "SF2", "SF3", "SF4", "SF6"]);
  assert.deepEqual([specsFor({ formSet: "windrush" }), specsFor({ formSet: "" }), specsFor({}), specsFor({ formSet: "constructor" })], [[], [], [], []]); // never by the organisation's usual provider
  assert.deepEqual(keys(spec("SD1")), ["moveIn", "address", "name", "rent", "eligible", "ineligible", "total", "building", "today", "keys_issued"]);
  assert.deepEqual(fieldsOf(spec("SD3")).map((x) => x.label), ["Resident's name", "National Insurance number", "Height", "Details of any marks", "Build", ""]);
  assert.ok(keys(spec("SD5")).includes("agent")); // not in the pack's list, but the wording has a line for it
  assert.equal(fieldsOf(spec("SF2")).find((x) => x.key === "if_yes_say_what").after, "did_anything_break");
  assert.deepEqual([spec("SF3").missed, spec("SF4").missed, spec("SD1").counts, spec("SF6").kind], [1, 2, true, "read"]);
  assert.ok(DEFAULT_SETS.dawson.forms.every((f) => f.job));
});

test("only the blanks are filled in, and a blank nobody knows stays a blank", () => {
  const f = flat(fillWording(spec("SD1"), W.SD1, { v: { name: "Ann Made-Up", address: "Room 1, 1 Pretend Row", building: "1 Pretend Row", moveIn: "2026-12-01", rent: "100", eligible: "50.5", ineligible: "10", total: "160.50", today: "2026-12-22" } }));
  assert.equal(f[1], "This pretend licence starts on 1 December 2026");
  assert.equal(f[2], "Ann Made-Up may stay at Room 1, 1 Pretend Row in the house 1 Pretend Row.");
  assert.deepEqual(f.slice(3, 7), ["Basic rent is £100.00 per week.", "Eligible service pretend cost £50.50 per week", "Ineligible service pretend cost£10.00 per week", "Total charge£160.50 per week"]);
  assert.equal(f[7], "4 Be kind to the cat.");
  assert.deepEqual(f.slice(8), ["Signed by the guest:", "Name: Ann Made-Up", "Date: 22 December 2026", "Signed for the house:", "Name:", "Date:", "Keys issued ______"]); // the provider signs its own part by hand
  const l = flat(fillWording(spec("SD5"), W.SD5, { v: { name: "Ann", address: "Room 1", dob: "2001-02-03", ni: "qq123456c", agent: "The Agent" } }));
  assert.equal(l[1], "I Ann of Room 1 Date of Birth: 3 February 2001 National Insurance No : QQ123456C let the cat ask, and my support provider The Agent");
});

test("printed choices are ticked where they stand; what has no place on the form goes at the end, never lost", () => {
  const s = fillWording(spec("SF2"), W.SF2, { v: { worker: "Jo", what: "A pretend spill", who_came: "Police; Fire", did_anything_break: "Yes", if_yes_say_what: "A cup", address_of_incident: "The hall" } });
  assert.deepEqual(flat(s).slice(1), ["Name of person completing form: Jo", "Incident details: A pretend spill", "[X] Police", "[  ] Ambulance", "[X] Fire", "Did anything break?", "[X] Yes", "[  ] No", "If yes, say what: A cup", "Any other comments:", "Signature"]);
  assert.deepEqual(s.left, [["Address of incident", "The hall", "address_of_incident"]]);
  const v = cleanData(spec("SF2"), { v: { who_came: "Police; Aliens", did_anything_break: "No", if_yes_say_what: "A cup" } }).v;
  assert.deepEqual(v, { who_came: "Police", did_anything_break: "No" }); // nothing to list after a No
});

test("amounts are typed by staff and must add up; nothing is worked out for them", () => {
  const p = parseWording(spec("SD8"), "x"), v = { name: "Ann", utilities: "10", support: "15.50", total: "25.50" };
  assert.equal(formProblem(spec("SD8"), p, { v, rows: [], checks: [] }), "");
  assert.match(formProblem(spec("SD8"), p, { v: { ...v, total: "26" }, rows: [], checks: [] }), /add up to £25\.50, but the total says £26\.00/);
  assert.match(formProblem(spec("SD8"), p, { v: { ...v, total: "" }, rows: [], checks: [] }), /Find out the amount for "Total a week"/);
  assert.match(formProblem(spec("SD8"), p, { v: { ...v, support: "lots" }, rows: [], checks: [] }), /type an amount/);
});

test("each line is confirmed on its own, and the photo form allows exactly one choice, saying no included", () => {
  const p = parseWording(spec("SD7"), W.SD7);
  assert.deepEqual([p.rows.length, p.checks.length], [3, 1]);
  const d = (rows, checks) => ({ v: { name: "Ann" }, rows, checks });
  assert.match(formProblem(spec("SD7"), p, d(["Yes", "Yes"], ["Yes"])), /Answer every line/);
  assert.match(formProblem(spec("SD7"), p, d(["Yes", "Not yet", "Yes"], [])), /your own check/);
  assert.equal(formProblem(spec("SD7"), p, d(["Yes", "Not yet", "Yes"], ["Yes"])), "");
  assert.ok(flat(fillWording(spec("SD7"), W.SD7, d(["Yes", "Not yet", "Yes"], ["Yes"]))).includes("I have seen the red bell: Not yet"));
  const c = parseWording(spec("SD10"), W.SD10), pick = (choice) => cleanData(spec("SD10"), { v: { name: "Ann" }, choice });
  assert.equal(c.choices.length, 3);
  for (const none of [undefined, null, "1", [0, 1], 3, -1]) assert.match(formProblem(spec("SD10"), c, pick(none)), /Pick one/, String(none));
  for (const i of [0, 1, 2]) assert.equal(formProblem(spec("SD10"), c, pick(i)), "");
  assert.equal(flat(fillWording(spec("SD10"), W.SD10, pick(2))).filter((l) => l.startsWith("[X]")).join(), "[X] No picture for me, thank you");
});

test("the National Insurance number is never in what a draft keeps, wherever it was typed; unknown fields are dropped", () => {
  const data = { v: { name: "Ann", ni: "QQ123456C", details_of_any_marks: "Small scar. NI is qq 12 34 56 c.", build: "Huge", nonsense: "x" } };
  assert.doesNotMatch(JSON.stringify(cleanData(spec("SD3"), data, { draft: true })), /QQ|12 ?34 ?56/i);
  assert.equal(cleanData(spec("SD3"), data).v.ni, "QQ123456C"); // for the PDF only
  assert.deepEqual(Object.keys(cleanData(spec("SD3"), data).v).sort(), ["details_of_any_marks", "name", "ni"]);
  assert.match(formProblem(spec("SD3"), parseWording(spec("SD3"), W.SD3), { v: { name: "Ann", ni: "12" } }), /Check the National Insurance number/);
});

test("the blank form an admin adds: Word or text only, a sensible size, with the parts the form needs", async () => {
  const bad = (name, buf, re, c = "SD3") => assert.throws(() => readBlank(spec(c), name, Buffer.from(buf)), re);
  bad("a.pdf", W.SD3, /Word file \(\.docx\) or a text file/); bad("a.docm", W.SD3, /Word file/);
  bad("a.docx", W.SD3, /not a Word file inside/); bad("a.docx", await zip([{ name: "x.txt", data: enc("hello") }]), /could not be opened/);
  bad("a.txt", "", /Choose the blank form/); bad("a.txt", "Too short", /hardly any wording/); bad("a.txt", Buffer.alloc(5e6 + 1, 65), /over 5 MB/); bad("a.txt", "word ".repeat(30000), /far too long/);
  bad("a.txt", W.SD3, /lines to confirm were not found/, "SD7"); bad("a.txt", W.SD3, /choices were not found/, "SD10");
  assert.equal(readBlank(spec("SD3"), "a.txt", Buffer.from(W.SD3.replaceAll("\n", "\r\n\r\n"))), W.SD3);
  assert.match(readBlank(spec("SD3"), "old.txt", Buffer.from([...Buffer.from(W.SD3), 10, 0x93, 72, 105, 0x94])), /“Hi”/); // an old Windows text file
  assert.deepEqual(readBack(spec("SD3"), W.SD3).found, ["Resident's name", "National Insurance number", "Height", "Details of any marks"]);
  assert.deepEqual([lostClauses("See clause 4.\nBe kind"), lostClauses("See clause 4.\n4. Be kind"), lostClauses("Be kind")], [true, false, false]);
});

test("a Word file: a line for each paragraph, its clause numbers worked out, and no wording twice or from deleted changes", async () => {
  const p = (t, ppr = "") => `<w:p>${ppr && `<w:pPr>${ppr}</w:pPr>`}<w:r><w:t xml:space="preserve">${t}</w:t></w:r></w:p>`, num = (l, id = 1) => `<w:numPr><w:ilvl w:val="${l}"/><w:numId w:val="${id}"/></w:numPr>`;
  const lvl = (i, fmt, text, st = "") => `<w:lvl w:ilvl="${i}"><w:start w:val="1"/><w:numFmt w:val="${fmt}"/>${st}<w:lvlText w:val="${text}"/></w:lvl>`;
  const doc = `<w:document><w:body>${p("PRETEND RULES &amp; THINGS")}${p("Being kind", num(0))}${p("To the cat", num(1))}${p("To the dog", num(1))}${p("On sundays", num(2))}${p("Being tidy", '<w:pStyle w:val="Clause"/>')}${p("Your cup", num(1))}${p("A dot", num(0, 2))}<w:p/><w:p w:rsidR="1"><w:r><w:t>One</w:t><w:tab/><w:t>two</w:t></w:r><w:del w:id="1"><w:r><w:t>gone</w:t></w:r></w:del></w:p><w:tbl><w:tr><w:tc>${p("Cell A")}</w:tc><w:tc>${p("Cell B")}</w:tc></w:tr></w:tbl><w:p><w:r><mc:AlternateContent><mc:Choice><w:txbxContent>${p("In a box")}</w:txbxContent></mc:Choice><mc:Fallback><w:txbxContent>${p("In a box")}</w:txbxContent></mc:Fallback></mc:AlternateContent><w:t>After</w:t></w:r></w:p></w:body></w:document>`;
  const files = { "word/document.xml": doc, "word/styles.xml": `<w:styles><w:style w:type="paragraph" w:styleId="Clause"><w:pPr><w:numPr><w:numId w:val="1"/></w:numPr></w:pPr></w:style></w:styles>`,
    "word/numbering.xml": `<w:numbering><w:abstractNum w:abstractNumId="7">${lvl(0, "decimal", "%1.")}${lvl(1, "decimal", "%1.%2")}${lvl(2, "lowerLetter", "(%3)")}</w:abstractNum><w:abstractNum w:abstractNumId="8">${lvl(0, "bullet", "x")}</w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="7"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="8"/></w:num></w:numbering>` };
  const read = async (f) => readBlank(spec("SD3"), "a.docx", await zip(Object.entries(f).map(([name, d]) => ({ name, data: enc(d) }))));
  assert.deepEqual((await read(files)).split("\n"), ["PRETEND RULES & THINGS", "1. Being kind", "1.1 To the cat", "1.2 To the dog", "(a) On sundays", "2. Being tidy", "2.1 Your cup", "- A dot", "One two", "Cell A", "Cell B", "In a box", "After"]);
  await assert.rejects(read({ ...files, "word/vbaProject.bin": "x" }), /could not be opened/);
});

test("the PDF: names with other letters still print, and long lines in capitals wrap", () => {
  assert.ok(canPrint("Łucja Šimić, £5 “ok” …") && !canPrint("Анна"));
  const pdf = Buffer.from(makePdf([{ p: "Łucja" }, { p: "LOUD WORDS ".repeat(20) }])).toString("latin1"), lines = [...pdf.matchAll(/\((.*?)\) Tj/g)].map((m) => m[1]);
  assert.ok(lines.includes("Lucja"));
  assert.ok(Math.max(...lines.filter((l) => /^LOUD/.test(l)).map((l) => l.length)) * 10 * 0.7 <= 505);
});

test("a form they chose not to sign, or one that only goes with a claim, does not count as the signed paper", () => {
  const r = { formSet: "dawson", tenancy: {}, hbClaim: null }, ok = (files) => Object.fromEntries(missing(r, files).map((x) => [x.label, x.ok]));
  assert.equal(ok([{ name: "a.pdf", folder: "licence", extra: true }])["Licence / tenancy (SD1)"], false);
  assert.equal(ok([{ name: "a.pdf", folder: "licence" }])["Licence / tenancy (SD1)"], true);
  assert.equal(ok([{ name: "a.pdf", folder: "hb", extra: true }])["HB claim"], false);
  const gaps = (extra) => fileGaps({ proofs: [{ folder: "licence", date: "2026-12-01", extra }] }, ["licence"], "2026-12-20");
  assert.equal(gaps(true).length, 1); assert.equal(gaps(undefined).length, 0);
});

test("the status line", () => {
  assert.equal(statusLine(null, null), "Not started"); assert.equal(statusLine(null, "2026-12-01T10:00:00Z"), "Started");
  assert.equal(statusLine({ status: "signed", at: "2026-12-03T10:00:00Z" }, null), "Signed 3 December 2026");
  assert.equal(statusLine({ status: "declined", at: "2026-12-03T10:00:00Z" }, "2026-12-04T10:00:00Z"), "Chose not to sign, 3 December 2026. A new one is started");
});

test("the form filler: each detail asked once, but two forms' different totals and phones are never mixed up", () => {
  assert.ok(!packSpecs("dawson").some((s) => ["SF2", "SF3", "SF4", "SF6"].includes(s.code))); // one event each, with checks of their own; or only for reading
  assert.deepEqual([packSpecs("constructor"), packSpecs("windrush"), packFields([])], [[], [], []]);
  const all = packSpecs("dawson"), F = packFields(all), by = (k) => F.filter((f) => f.x.key === k);
  assert.equal(new Set(F.map((f) => f.id)).size, F.length);
  assert.equal(by("name").length, 1); assert.equal(by("ni").length, 1); assert.equal(by("total").length, 2);
  const typed = Object.fromEntries([[by("name")[0].id, "Ann Made-Up"], ...by("total").map((f, i) => [f.id, `${i + 1}0`])]);
  assert.equal(packValues(all, "SD1", typed).total, "10"); assert.equal(packValues(all, "SD8", typed).total, "20");
  for (const c of ["SD1", "SD3", "SD10"]) assert.equal(packValues(all, c, typed).name, "Ann Made-Up");
});

// ---------- The real server ----------
const PORT = 39000 + Math.floor(Math.random() * 900), dir = mkdtempSync(join(tmpdir(), "provforms-")), base = `http://localhost:${PORT}`;
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0, 11, 8, 0, 90, 1, 44, 1, 1, 0x11, 0, 0xff, 0xd9]).toString("base64");
let server; const jar = {};
const call = async (u, path, body) => { const res = await fetch(base + path, { method: body ? "POST" : "GET", headers: { cookie: jar[u] }, body: body && JSON.stringify(body) }); const t = await res.text(); let json; try { json = JSON.parse(t); } catch { /* a file */ } return { status: res.status, json, text: t }; };
// Jo Bloggs is Alex's key worker. Sam lives in the same house, with a different key worker.
let r; const worker = "jo.bloggs", admin = "alex.reid", auditor = "priya.shah", agent = "lee.turner";
before(async () => {
  server = spawn(process.execPath, ["server.js", "--demo"], { cwd: new URL(".", import.meta.url), env: { ...process.env, PORT, DATA_DIR: dir, ANTHROPIC_API_KEY: "", MOCK_AI: "1" } });
  let out = "";
  await new Promise((ok, no) => { server.stderr.on("data", (d) => (out += d)); server.stdout.on("data", (d) => { out += d; if (out.includes("Pathway on")) ok(); }); server.on("exit", () => no(new Error(out))); });
  for (const [, u, p] of out.matchAll(/^\s+\w+\s+([\w.]+)\s+(\S+)$/gm)) jar[u] = (await fetch(`${base}/api/login`, { method: "POST", body: JSON.stringify({ username: u, password: p }) })).headers.get("set-cookie").split(";")[0];
  const home = (await call(admin, "/api/properties")).json.find((x) => x.id === "10-example-street");
  const saved = await call(admin, "/api/properties", { propertyId: home.id, name: home.name, line1: "1 Pretend Row", line2: "Testville", town: "Birmingham", postcode: "ZZ1 1ZZ", rooms: home.rooms.length, provider: "Concept", managingAgent: home.managingAgent, formSet: "dawson" });
  assert.equal(saved.status, 200, saved.text);
  r = (await call(worker, "/api/residents")).json.find((x) => x.id === "alex");
});
after(() => { server?.kill(); rmSync(dir, { recursive: true, force: true, maxRetries: 20 }); });
const words = (code, text, add = true) => call(admin, "/api/form-words", { set: "dawson", code, name: `${code}.txt`, data: Buffer.from(text).toString("base64"), add });
const open = async (code, u = worker) => (await call(u, "/api/provform/open", { id: r.id, code })).json;
const sign = (code, more, u = worker) => call(u, "/api/provform/sign", { id: r.id, code, version: 1, ...more });
const allBytes = (d) => readdirSync(d).map((f) => join(d, f)).flatMap((f) => (statSync(f).isDirectory() ? allBytes(f) : [[f, readFileSync(f).toString("latin1")]]));

test("server: only an admin adds the wording; it is looked at first, then kept as a version; without it nothing can be signed", async () => {
  assert.deepEqual([(await call(worker, "/api/provform/open", { id: r.id })).json.noPack, (await call(worker, "/api/provform/open", { id: r.id })).json.rows], [true, []]); // no pack yet: said plainly
  assert.match((await words("SD3", W.SD3)).json.error, /Add the form pack first/);
  assert.equal((await call(admin, "/api/form-pack", { files: packFiles.map((f) => ({ name: f.name, data: f.buf.toString("base64") })), add: true })).status, 200);
  assert.deepEqual((await call(worker, "/api/form-sets")).json.fill.dawson.find((x) => x.code === "SD1"), { code: "SD1", title: "Licence agreement", when: "movein", kind: "sign" });
  assert.match((await sign("SD3", { data: { v: { name: r.name } } })).json.error, /Ask an admin to add the Dawson wording/);
  assert.match((await call(worker, "/api/provform/draft", { id: r.id, code: "SD3", data: {} })).json.error, /Ask an admin/);
  for (const u of [worker, auditor]) { assert.equal((await call(u, "/api/form-words", { set: "dawson", code: "SD3", name: "a.txt", data: "" })).status, 403); assert.equal((await call(u, "/api/form-words")).status, 403); }
  assert.equal((await words("SD3", W.SD3, false)).json.text, W.SD3);
  assert.equal((await open("SD3")).words, null); // only looked at
  assert.deepEqual((await words("SD3", W.SD3)).json, { version: 1 });
  assert.match((await words("SD3", W.SD3)).json.error, /same wording as version 1/);
  assert.equal((await call(admin, "/api/form-words", { set: "dawson", code: "XX9", name: "a.txt", data: "eA==" })).status, 400);
});

test("server: filled in from the record only; what it does not know is left out", async () => {
  const o = await open("SD3");
  assert.equal(o.fill.name, r.name);
  const one = (await open("SD1")).fill; assert.equal(one.moveIn, r.moveIn);
  assert.equal(one.address, `${r.roomName}, 1 Pretend Row, Testville, Birmingham, ZZ1 1ZZ`);
  assert.equal((await open("SD5")).fill.dob, r.dob);
  for (const k of ["phone", "gender", "ni", "rent", "height"]) assert.equal(o.fill[k], undefined);
  assert.equal(o.draft, null);
});

test("server: who may do what: another worker, the agent and the auditor", async () => {
  const d = { data: { v: { name: r.name } }, read: true, name: "Ann Made-Up", image: JPG };
  for (const p of ["open", "draft", "sign"]) assert.equal((await call(worker, `/api/provform/${p}`, { ...d, id: "sam", code: "SD3", version: 1 })).status, 403, "not in this worker's caseload");
  for (const p of ["open", "draft", "sign"]) assert.equal((await call(agent, `/api/provform/${p}`, { id: r.id, code: "SD3" })).status, 403);
  assert.equal((await open("SD3", auditor)).write, false); // reads
  assert.equal((await sign("SD3", d, auditor)).status, 403);
  assert.equal((await call(auditor, "/api/provform/draft", { id: r.id, code: "SD3", data: {} })).status, 403);
  assert.equal((await call(worker, "/api/provform/open", { id: "nobody", code: "SD3" })).status, 404);
});

test("server: a draft, then signed as a proof with the worker's name; the National Insurance number is only in the PDF; a correction is a new version", async () => {
  const data = { v: { name: r.name, ni: "QQ123456C", height: "Tall as a pretend door" } };
  await call(worker, "/api/provform/draft", { id: r.id, code: "SD3", data });
  assert.equal((await open("SD3")).draft.data.v.height, "Tall as a pretend door");
  assert.equal((await open("SD3", admin)).draft, null); // a draft is its own worker's; the team only sees that it is started
  assert.equal((await call(auditor, "/api/provform/open", { id: r.id })).json.rows.find((x) => x.code === "SD3").status, "Started");
  assert.equal((await call(worker, "/api/provform/open", { id: r.id })).json.rows.find((x) => x.code === "SD3").status, "Started");
  const ok = { data, name: "Ann Made-Up", image: `data:image/jpeg;base64,${JPG}`, read: true, by: "Someone Else" };
  assert.match((await sign("SD3", { ...ok, read: false })).json.error, /read all of it/);
  assert.match((await sign("SD3", { ...ok, image: "" })).json.error, /signature did not come through/);
  assert.match((await sign("SD3", { ...ok, name: "Анна" })).json.error, /letters the PDF can't print/);
  assert.equal((await sign("SD3", { ...ok, version: 2 })).status, 409);
  const s = await sign("SD3", ok);
  assert.equal(s.status, 200); assert.deepEqual([s.json.status, s.json.by, s.json.name, s.json.n, s.json.words], ["signed", "Jo Bloggs", "Ann Made-Up", 1, 1]);
  const pdf = (await call(worker, `/api/proof-file?id=${r.id}&file=${encodeURIComponent(s.json.file)}`)).text;
  for (const w of ["%PDF", "MADE-UP LOST PERSON SHEET", "QQ123456C", "Tall as a pretend door", "Signed on screen by Ann Made-Up", "Jo Bloggs", "/Width 300 /Height 90"]) assert.ok(pdf.includes(w), w);
  // Nowhere else: not in lists, not on the resident, not in any file but the PDF.
  await new Promise((k) => setTimeout(k, 500));
  const res = await call(worker, "/api/residents");
  assert.doesNotMatch(res.text + JSON.stringify(await open("SD3")), /QQ123456C/);
  assert.doesNotMatch(res.text, /pretend door/); // no answers in the residents list
  assert.ok(pdf.includes("Provider: Dawson") && !pdf.includes("Provider: Concept")); // named after the form's own landlord, not the home's
  assert.deepEqual(allBytes(dir).filter(([, t]) => t.includes("QQ123456C")).map(([f]) => f.endsWith(s.json.file)), [true]);
  const proof = res.json.find((x) => x.id === r.id).proofs.find((p) => p.file === s.json.file);
  assert.match(proof.sha256, /^[0-9a-f]{64}$/); assert.equal(proof.folder, "proof"); assert.equal(proof.form, "SD3");
  // New wording: the signed one keeps its own; the next is version 2 and the first PDF is untouched.
  assert.deepEqual((await words("SD3", `${W.SD3}\nA new pretend line`)).json, { version: 2 });
  assert.equal((await sign("SD3", ok)).status, 409);
  const s2 = await sign("SD3", { ...ok, version: 2 });
  assert.equal(s2.json.n, 2); assert.equal(s2.json.words, 2);
  assert.equal((await call(worker, `/api/proof-file?id=${r.id}&file=${encodeURIComponent(s.json.file)}`)).text, pdf);
  assert.deepEqual((await open("SD3")).records.map((x) => x.words), [1, 2]);
});

test("server: choosing not to sign needs a reason, is filed, and never counts as signed; the licence goes in the licence folder", async () => {
  const v = { name: r.name, rent: "100", eligible: "50", ineligible: "10", total: "160" };
  assert.match((await sign("SD1", { declined: true })).json.error, /why they chose not to sign/);
  const no = await sign("SD1", { declined: true, reason: "Wants to ask a friend first QQ 12 34 56 C", data: {} });
  assert.deepEqual([no.json.status, no.json.reason], ["declined", "Wants to ask a friend first"]);
  const proof = async (f) => (await call(worker, "/api/residents")).json.find((x) => x.id === r.id).proofs.find((p) => p.file === f);
  assert.deepEqual([(await proof(no.json.file)).folder, (await proof(no.json.file)).extra], ["licence", true]);
  assert.match((await sign("SD1", { data: { v: { ...v, total: "161" } }, name: "Ann", read: true, image: JPG })).json.error, /add up to £160\.00/);
  const yes = await sign("SD1", { data: { v }, name: "Ann", read: true, image: JPG });
  assert.deepEqual([(await proof(yes.json.file)).folder, (await proof(yes.json.file)).extra], ["licence", undefined]);
  // Both are in the evidence pack's list and the whole-file export, because they are proofs with a file.
  assert.ok((await call(worker, `/api/proof-file?id=${r.id}&file=${encodeURIComponent(no.json.file)}`)).text.includes("chose not to sign"));
});

test("server: letters come only from missed visits on record: one for the first, two different days for the second", async () => {
  const before = await open("SF3"), mk = (code, missed, more) => sign(code, { data: { v: { name: r.name, phone: "0000 pretend" }, missed }, checked: true, ...more });
  assert.match((await mk("SF3", ["made-up-id"])).json.error, /Pick the missed visit/);
  const support = (await call(worker, "/api/residents")).json.find((x) => x.id === r.id).notes.find((n) => n.title !== "Missed visit" && !before.missed.some((m) => m.id === n.id));
  if (support) assert.equal((await mk("SF3", [support.id])).status, 400); // a visit that happened is not a missed one
  const day = (k) => new Date(Date.now() - k * 864e5).toISOString().slice(0, 10), miss = async (date) => (await call(worker, "/api/missed", { id: r.id, date, reason: "Pretend: no answer" })).json.noteId;
  const a = await miss(day(3)), a2 = await miss(day(3)), b = await miss(day(1));
  assert.match((await mk("SF3", [a], { checked: false })).json.error, /checked if something is wrong/);
  const one = await mk("SF3", [a]);
  assert.equal(one.json.status, "made"); assert.deepEqual(one.json.missed, [a]);
  const long = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const text = (await call(worker, `/api/proof-file?id=${r.id}&file=${encodeURIComponent(one.json.file)}`)).text;
  assert.ok(text.includes(`Tea was due to meet you ${long(day(3))}, and it went cold.`)); assert.ok(text.includes("0000 pretend") && text.includes("Jo Bloggs"));
  for (const bad of [[a], [a, a], [a, a2]]) assert.match((await mk("SF4", bad)).json.error, /two missed visits on different days/);
  const two = await mk("SF4", [b, a]);
  assert.ok((await call(worker, `/api/proof-file?id=${r.id}&file=${encodeURIComponent(two.json.file)}`)).text.includes(`due to meet you on ${long(day(3))} and ${long(day(1))},`));
  assert.equal((await open("SF3")).draft, null); // the next letter starts fresh
});

test("server: the form filler saves the picked forms as one zip: filled in, not signed, not filed; the National Insurance number is only in the zip", async () => {
  const ask = async (u, set) => (await call(u, "/api/provform/open", { id: r.id, all: true, set })).json, P = await ask(worker), id = (k) => packFields(packSpecs("dawson")).find((f) => f.x.key === k).id;
  assert.deepEqual([P.set, P.own, P.sets.map((s) => s.name)], ["dawson", true, ["Dawson"]]);
  assert.equal(P.typed[id("name")], r.name);
  const typed = { ...P.typed, [id("ni")]: "QQ654321A", [id("height")]: "Zip tall", [id("rent")]: "100" }, pack = (codes, u = worker, more) => call(u, "/api/provform/pack", { id: r.id, set: "dawson", codes, typed, ...more });
  const filed = async () => (await call(worker, "/api/residents")).json.find((x) => x.id === r.id).proofs.length, had = await filed();
  const z = await pack(["SD3", "SD7", "SD10"]);
  assert.equal(z.status, 200, z.text); assert.match(z.json.name, /Dawson forms - \d{4}-\d\d-\d\d\.zip$/);
  const names = z.json.files.map((f) => f.name), text = z.json.files.map((f) => Buffer.from(f.data, "base64").toString("latin1")).join("\n");
  assert.equal(names.length, 3); assert.ok(names.every((n) => /^SD(3|7|10) .*\.pdf$/.test(n)));
  for (const w of ["QQ654321A", "Zip tall", "NOT SIGNED YET", "I have seen the blue door: ____", "[ ] No picture for me, thank you"]) assert.ok(text.includes(w), w);
  assert.doesNotMatch(text, /Signed on screen|\[X\]/);
  assert.equal(await filed(), had); // nothing filed, nothing marked signed
  // Saving it to the file as well: there to open, never counted as signed or as proof of a visit that day.
  const keep = (more, u = worker) => call(u, "/api/provform/keep", { id: r.id, set: "dawson", code: "SD7", data: z.json.files[1].data, ...more }), k = await keep();
  assert.equal(k.status, 200, k.text); assert.match(k.json.name, /^SD7 .* - not signed - /);
  const now = (await call(worker, "/api/residents")).json.find((x) => x.id === r.id), kept = now.proofs.find((p) => p.file === k.json.file);
  assert.deepEqual([now.proofs.length, kept.unsigned, kept.extra], [had + 1, true, true]);
  assert.equal(sessions({ ...now, notes: [{ id: "v", date: kept.date, text: "x" }], proofs: [kept] })[0].proofs.length, 0);
  for (const bad of [{ set: "windrush" }, { code: "SF3" }, { data: "aGVsbG8=" }]) assert.equal((await keep(bad)).status, 400);
  assert.equal((await keep({}, auditor)).status, 403);
  assert.equal((await keep({ data: z.json.files[1].data.padEnd(4e6, "A") })).status, 200); // a licence is about 3 MB
  const list = (await call(worker, "/api/provform/open", { id: r.id })).json.rows;
  assert.equal(list.find((x) => x.code === "SD7").status, "Started"); // a draft, ready to sign on screen
  assert.equal((await ask(worker)).typed[id("name")], r.name);
  await new Promise((k) => setTimeout(k, 500));
  assert.deepEqual(allBytes(dir).filter(([, t]) => t.includes("QQ654321A")), []);
  // Only what was typed is checked; the rest is left for the pen.
  assert.match((await pack(["SD1"], worker, { typed: { ...typed, [id("eligible")]: "1", [id("ineligible")]: "1", [id("total")]: "5" } })).json.error, /SD1 Licence agreement\. The parts add up to £102\.00/);
  assert.equal((await pack(["SD1"])).status, 200);
  assert.match((await pack([])).json.error, /at least one form/); assert.match((await pack(["SF3"])).json.error, /at least one form/); assert.match((await pack(["SD2"])).json.error, /Ask an admin to add the Dawson wording/);
  assert.equal((await pack(["SD3"], worker, { set: "constructor" })).status, 400);
  assert.equal((await pack(["SD3"], auditor)).status, 403); assert.equal((await pack(["SD3"], agent)).status, 403); assert.equal((await pack(["SD3"], worker, { id: "sam" })).status, 403);
});

test("server: guidance is only read; after move-out the forms can be read and not changed, and drafts are gone", async () => {
  assert.match((await sign("SF6", {})).json.error, /for staff to read/);
  await call(worker, "/api/provform/draft", { id: r.id, code: "SD10", data: { v: { name: r.name } } });
  assert.equal((await call(admin, "/api/archive", { id: r.id, date: new Date().toISOString().slice(0, 10), reason: "moved-on", by: "x" })).status, 200);
  assert.equal((await sign("SD10", { data: { v: { name: r.name }, choice: 2 }, name: "Ann", read: true, image: JPG })).status, 409);
  const o = await open("SD10");
  assert.deepEqual([o.write, o.draft], [false, null]);
  assert.equal((await call(worker, "/api/provform/open", { id: r.id })).json.rows.find((x) => x.code === "SD1").status.startsWith("Signed"), true);
});

test("a form printed with another company's name is noticed; the right one, a longer name or a name used once is not", async () => {
  const { otherAgent } = await import("./public/provforms.js");
  const text = "Your landlord is Sample Homes LTD.\nPay Sample Homes LTD each week. Repairs by Fixit Ltd.";
  assert.equal(otherAgent(text, "Example Support"), "Sample Homes LTD");
  for (const a of ["Sample Homes", "My Sample Homes Limited", ""]) assert.equal(otherAgent(text, a), "", a);
  assert.equal(otherAgent("Repairs by Fixit Ltd.", "Example Support"), "");
});
