import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { deflateRawSync, crc32 } from "node:zlib";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readFile, autoMatch, takeSuggestions, columnsForAi, checkRows, toDate, safeCell } from "./sheetimport.js";

// A tiny .xlsx built here with zlib: only the parts Pathway reads.
function zip(files) {
  const locals = [], centrals = []; let off = 0;
  for (const [name, content] of Object.entries(files)) {
    const raw = Buffer.from(content), data = deflateRawSync(raw), n = Buffer.from(name), crc = crc32(raw);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(8, 8); h.writeUInt32LE(crc, 14); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(8, 10); c.writeUInt32LE(crc, 16); c.writeUInt32LE(data.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(off, 42);
    locals.push(h, n, data); centrals.push(c, n); off += 30 + n.length + data.length;
  }
  const cd = Buffer.concat(centrals), e = Buffer.alloc(22), k = Object.keys(files).length;
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(k, 8); e.writeUInt16LE(k, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  return Buffer.concat([...locals, cd, e]);
}
const xlsx = (sheets, { date1904 = false, extra = {} } = {}) => zip({
  "xl/workbook.xml": `<workbook xmlns:r="r">${date1904 ? '<workbookPr date1904="1"/>' : ""}<sheets>${sheets.map((s, i) => `<sheet name="${s.name}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`,
  "xl/_rels/workbook.xml.rels": `<Relationships>${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}</Relationships>`,
  "xl/sharedStrings.xml": `<sst><si><t>Address line 1</t></si><si><r><t>No. of </t></r><r><t>beds</t></r></si><si><t>RSL</t></si><si><t>1 Test &amp; Co Road</t></si><si><t>Move in</t></si></sst>`,
  ...Object.fromEntries(sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, `<worksheet><sheetData>${s.xml}</sheetData></worksheet>`])),
  ...extra,
});
const SHEET1 = `<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c><c r="D1" t="s"><v>4</v></c></row>
  <row r="2"><c r="A2" t="s"><v>3</v></c><c r="B2"><f>2+3</f><v>5</v></c><c r="C2" t="inlineStr"><is><t>Concept</t></is></c><c r="D2" s="1"><v>45000</v></c></row>
  <row r="4"><c r="A4" t="str"><f>"=HYPERLINK(1)"</f><v>=cmd|calc</v></c><c r="C4" t="b"><v>1</v></c></row>`;

test("xlsx: shared and inline strings, rich text, gaps, formulas never run, sheets picked by name", () => {
  const book = xlsx([{ name: "Props", xml: SHEET1 }, { name: "Other", xml: `<row r="1"><c r="A1" t="inlineStr"><is><t>Name</t></is></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>Kim</t></is></c></row>` }]);
  const r = readFile(book, "list.xlsx");
  assert.deepEqual(r.sheets, ["Props", "Other"]);
  assert.deepEqual(r.headings, ["Address line 1", "No. of beds", "RSL", "Move in"]);
  assert.deepEqual(r.rows[0], { n: 2, cells: ["1 Test & Co Road", "5", "Concept", "45000"] }); // the formula's saved value, not the formula
  assert.deepEqual(r.rows[1], { n: 4, cells: ["cmd|calc", "", "TRUE"] }); // a cell that looks like a formula is made plain text
  assert.equal(toDate(r.rows[0].cells[3], r.date1904), "2023-03-15");
  assert.deepEqual(readFile(book, "list.xlsx", "Other").rows, [{ n: 2, cells: ["Kim"] }]);
  const b1904 = readFile(xlsx([{ name: "S", xml: SHEET1.replace("45000", "43538") }], { date1904: true }), "a.xlsx");
  assert.equal(toDate(b1904.rows[0].cells[3], b1904.date1904), "2023-03-15");
});

test("refuses old .xls, macro files, other types, empty sheets and too many rows, with a plain reason", () => {
  const ole = Buffer.concat([Buffer.from([0xd0, 0xcf, 0x11, 0xe0]), Buffer.alloc(100)]);
  assert.throws(() => readFile(ole, "old.xls"), /old Excel file \(\.xls\)/);
  assert.throws(() => readFile(ole, "renamed.xlsx"), /old Excel file/);
  assert.throws(() => readFile(xlsx([{ name: "S", xml: SHEET1 }]), "m.xlsm"), /macros/);
  assert.throws(() => readFile(xlsx([{ name: "S", xml: SHEET1 }], { extra: { "xl/vbaProject.bin": "x" } }), "sneaky.xlsx"), /macros/);
  assert.throws(() => readFile(Buffer.from("a,b"), "x.ods"), /\.xlsx or \.csv/);
  assert.throws(() => readFile(Buffer.from("a,b\n"), "x.csv"), /no rows/);
  assert.throws(() => readFile(Buffer.from(`Name\n${"Kim\n".repeat(2001)}`), "x.csv"), /2,001 rows.*up to 2,000/);
  assert.throws(() => readFile(Buffer.alloc(5 * 1024 * 1024 + 1, 65), "big.csv"), /over 5 MB/);
  assert.equal(readFile(Buffer.from(`Name\n${"Kim\n".repeat(2000)}`), "x.csv").rows.length, 2000);
});

test("csv: quotes, Windows encoding and formula-looking cells", () => {
  const r = readFile(Buffer.from('Name,Notes\r\n"Doe, Jo","=1+1"\r\n@Kim,+44\r\n', "utf8"), "s.csv");
  assert.deepEqual(r.rows.map((x) => x.cells), [["Doe, Jo", "1+1"], ["Kim", "44"]]);
  assert.deepEqual(readFile(Buffer.from("Name\nZo\xeb\n", "latin1"), "w.csv").rows[0].cells, ["Zoë"]);
  assert.equal(safeCell("  =HYPERLINK(\"x\")\u0007 "), 'HYPERLINK("x")');
});

test("dates: Excel serials, UK day first, ISO and words; impossible dates are refused", () => {
  assert.equal(toDate("46000"), "2025-12-09");
  assert.equal(toDate("14/03/2026"), "2026-03-14");
  assert.equal(toDate("4.3.26"), "2026-03-04");
  assert.equal(toDate("2026-03-14"), "2026-03-14");
  assert.equal(toDate("14 March 2026"), "2026-03-14");
  assert.equal(toDate("31/02/2026"), null);
  assert.equal(toDate("next week"), null);
});

test("columns: matched by name and common words, remembered choices first, passwords never, the assistant only for the rest", () => {
  const p = autoMatch("properties", ["Address Line 1", "Post Code", "No. of beds", "RSL", "Fire alarm"]);
  assert.deepEqual(p, { mapping: ["address", "postcode", "rooms", "provider", ""], unplaced: [4] });
  const r = autoMatch("residents", ["Tenant name", "House", "DOB", "Key worker", "Moved in", "Room no."]);
  assert.deepEqual(r.mapping, ["name", "property", "dob", "keyWorker", "moveIn", "room"]);
  const s = autoMatch("staff", ["Full name", "Job role", "E-mail", "Line manager", "Password", "Temp PIN"]);
  assert.deepEqual(s, { mapping: ["name", "role", "username", "manager", "", ""], unplaced: [] });
  assert.deepEqual(autoMatch("properties", ["Fire alarm", "Address"], { firealarm: "" }).unplaced, []); // told "Don't import" last time
  assert.deepEqual(autoMatch("properties", ["Spot", "Address"], { spot: "postcode" }).mapping, ["postcode", "address"]);
  assert.deepEqual(autoMatch("properties", ["Address", "Street"]).mapping, ["address", ""]); // one column per field
  const read = { headings: ["Spot", "Address", "Secret"], rows: [{ cells: ["ZZ1 1AA", "1 A Rd", "x"] }, { cells: ["ZZ1 1AB", "2 A Rd"] }, { cells: ["ZZ1 1AC"] }, { cells: ["ZZ9 9ZZ"] }] };
  const sent = JSON.parse(columnsForAi("properties", read, [0]));
  assert.deepEqual(sent.columns, [{ column: 0, heading: "Spot", examples: ["ZZ1 1AA", "ZZ1 1AB", "ZZ1 1AC"] }]); // headings and 3 examples, never rows
  const t = takeSuggestions("properties", ["", "address", ""], [0, 2], [{ column: 0, field: "postcode" }, { column: 2, field: "address" }, { column: 1, field: "rooms" }, { column: 2, field: "password" }]);
  assert.deepEqual(t, { mapping: ["postcode", "address", ""], suggested: [0] });
});

const PROPS = [
  { id: "small", name: "1 Small St", address: { lines: ["1 Small St", "", "Leeds"], postcode: "ZZ1 1AA" }, rooms: ["Room 1", "Room 2"], provider: "Concept", formSet: "" },
  { id: "big", name: "9 Big Rd", address: { lines: ["9 Big Rd", "", ""], postcode: "ZZ9 9AA" }, rooms: ["Room 1", "Room 2", "Room 3"], provider: "Dawson", formSet: "" },
];
const CTX = { properties: PROPS, current: [{ id: "a", name: "Ann Test", propertyId: "small", roomName: "Room 1", worker: "Jo Test" }], staff: [{ name: "Jo Test", role: "worker", manager: "" }, { name: "Lee Test", role: "agent" }],
  accounts: [{ name: "Jo Test", username: "jo.test" }], formSets: { windrush: { name: "Windrush" } }, today: "2026-12-12" };
const rows = (...cells) => ({ rows: cells.map((c, i) => ({ n: i + 2, cells: c })), date1904: false });
const byRow = (res) => res.rows.map((r) => [r.row, r.status, r.reasons.join(" ")]);

test("residents: full property, room that does not exist, bad dates, duplicates, unknown key worker and provider", () => {
  const map = ["name", "property", "room", "moveIn", "dob", "keyWorker", "provider"];
  const res = checkRows("residents", rows(
    ["Bo New", "1 small st", "", "01/10/2026", "12/04/1990", "jo test", "Concept"], // takes the last free room
    ["Cy New", "1 Small St", "", "02/10/2026", "12/04/1990", "Jo Test", ""], // now full
    ["Di New", "9 Big Rd", "Room 7", "02/10/2026", "12/04/1990", "Jo Test", ""],
    ["Ed New", "9 Big Rd", "1", "31/02/2026", "12/04/1990", "Jo Test", ""],
    ["Fi New", "9 Big Rd", "2", "02/10/2026", "next year", "Jo Test", ""],
    ["Fi New", "9 Big Rd", "3", "02/10/2026", "12/04/1990", "Pat Nobody", "Acme"],
    ["Gu New", "9 Big Rd", "3", "02/10/2027", "12/04/2015", "Lee Test", "Concept"],
    ["Ann Test", "1 Small St", "", "01/01/2026", "01/01/1990", "Jo Test", ""],
    ["", "Nowhere", "", "", "", "", ""],
  ), map, CTX);
  assert.deepEqual(byRow(res), [
    [2, "new", ""],
    [3, "problem", "1 Small St is full (2 of 2 rooms, counting earlier rows in this file)."],
    [4, "problem", 'There is no room "Room 7" at 9 Big Rd. Its rooms are Room 1, Room 2, Room 3.'],
    [5, "problem", 'The move-in date "31/02/2026" could not be read. Use a date like 14/03/2026.'],
    [6, "problem", 'The date of birth "next year" could not be read. Use a date like 14/03/1990.'],
    [7, "problem", 'Pathway does not know the provider "Acme". Use one of: Concept, Dawson, Reliance, Windrush. The same name at the same property is on row 6 of this file.'],
    [8, "problem", "The move-in date 2 Oct 2027 is in the future. Age must be from 16 to 120. This row gives a date of birth of 12 Apr 2015. 9 Big Rd is run by Dawson, not Concept."],
    [9, "existing", ""],
    [10, "problem", 'Name is missing. Move-in date is missing. Pathway has no property called "Nowhere". Add it first, then import the residents. Date of birth (or age) is missing.'],
  ]);
  assert.deepEqual(res.rows[0].data, { name: "Bo New", age: 36, propertyId: "small", room: "Room 2", moveIn: "2026-10-01", worker: "Jo Test" });
  assert.deepEqual(res.counts, { new: 1, existing: 1, problem: 7 });
  assert.match(checkRows("residents", rows(["Bo"]), ["name"], CTX).rows[0].reasons.join(" "), /No column is matched to Property/);
});

test("residents: key worker matched by name or username ignoring case and spaces; anyone else is No key worker yet with a warning", () => {
  const map = ["name", "property", "room", "moveIn", "age", "keyWorker"], ctx = { ...CTX, current: [] };
  const res = checkRows("residents", rows(
    ["Al New", "9 Big Rd", "1", "01/10/2026", "30", "  JO   test "],
    ["Bea New", "9 Big Rd", "2", "01/10/2026", "30", "Jo.Test"],
    ["Cal New", "9 Big Rd", "3", "01/10/2026", "30", "adam"],
    ["Dee New", "1 Small St", "", "01/10/2026", "30", "Lee Test"],
  ), map, ctx);
  assert.deepEqual(res.rows.map((r) => [r.status, r.data.worker, r.warnings ?? []]), [
    ["new", "Jo Test", []],
    ["new", "Jo Test", []],
    ["new", undefined, [`'adam' isn't on the staff list: pick someone. They'll show under "No key worker" until you do.`]],
    ["new", undefined, [`Lee Test can't hold a caseload: pick someone. They'll show under "No key worker" until you do.`]],
  ]);
});

test("properties and staff: duplicates, numbers, providers, matches with what is there", () => {
  const p = checkRows("properties", rows(["1 Small St", "zz11aa", "4", "Concept"], ["2 New Rd, Leeds", "ZZ2 2AA", "six", "Windrush"], ["3 New Rd", "ZZ3 3AA", "3", "Acme"],
    ["3 New Rd", "ZZ3 3AA", "3", ""], ["9 Big Rd", "ZZ8 8AA", "3", ""], ["1 Small St", "ZZ1 1AA", "1", ""], ["4 New Rd", "Q", "2", "windrush"]), ["address", "postcode", "rooms", "provider"], CTX);
  assert.deepEqual(byRow(p), [
    [2, "existing", ""], [3, "problem", 'Number of rooms must be a whole number. This row says "six".'], [4, "problem", 'Pathway does not know the provider "Acme". Use one of: Concept, Dawson, Reliance, Windrush.'],
    [5, "problem", "The same address is on row 4 of this file."], [6, "problem", "There is already a property called 9 Big Rd with a different postcode."],
    [7, "problem", "The same address is on row 2 of this file."],
    [8, "problem", 'The postcode "Q" does not look like a UK postcode.'],
  ]);
  assert.equal(p.rows[0].change, "rooms 2 → 4");
  assert.deepEqual(p.rows[3].data.formSet, "");
  assert.equal(checkRows("properties", rows(["5 Way", "ZZ5 5AA", "2", "windrush"]), ["address", "postcode", "rooms", "provider"], CTX).rows[0].data.formSet, "windrush");
  const s = checkRows("staff", rows(["Kim New", "Support worker", "kim.new@example.org", "Max New's team"], ["Max New", "Team manager", "max.new", ""], ["Jo Test", "Support worker", "JO.TEST", ""],
    ["Lou New", "Chef", "kim.new", "Nobody"], ["Kim New", "Admin", "", ""], ["Ray New", "Internal auditor", "jo.test", ""]), ["name", "role", "username", "manager"], CTX);
  assert.deepEqual(byRow(s), [[2, "new", ""], [3, "new", ""], [4, "existing", ""],
    [5, "problem", '"Chef" is not a role Pathway knows. Use Support worker, Team manager, Admin or Internal auditor. Nobody is not on the staff list or in this file, so cannot be their manager. The same username is on row 2 of this file.'],
    [6, "problem", "The same name is on row 2 of this file."], [7, "problem", "The same username is on row 4 of this file. The username jo.test already belongs to Jo Test."]]);
  assert.deepEqual(s.rows[0].data, { name: "Kim New", role: "worker", manager: "Max New", email: "kim.new@example.org", username: "kim.new" });
  assert.equal(s.rows[2].data.username, ""); // already has a sign-in: never a second one
});

// ---- The real server: imports go through the normal routes, and nothing is ever deleted.
const PORT = 33000 + Math.floor(Math.random() * 2000), dir = mkdtempSync(join(tmpdir(), "import-")), base = `http://localhost:${PORT}`;
let server, jar = {};
before(async () => {
  server = spawn(process.execPath, ["server.js", "--demo"], { cwd: new URL(".", import.meta.url), env: { ...process.env, PORT, DATA_DIR: dir, ANTHROPIC_API_KEY: "" } });
  let out = "";
  await new Promise((ok, no) => { server.stdout.on("data", (d) => { out += d; if (out.includes("Pathway on")) ok(); }); server.stderr.on("data", (d) => (out += d)); server.on("exit", () => no(new Error(out))); });
  for (const [, user, pass] of out.matchAll(/^\s+\w+\s+([\w.]+)\s+(\S+)$/gm)) {
    const res = await fetch(`${base}/api/login`, { method: "POST", body: JSON.stringify({ username: user, password: pass }) });
    jar[user] = res.headers.get("set-cookie").split(";")[0];
  }
});
after(() => { server?.kill(); rmSync(dir, { recursive: true, force: true, maxRetries: 20 }); });
const call = async (who, path, body) => { const res = await fetch(base + path, { method: body ? "POST" : "GET", headers: { cookie: jar[who] }, body: body && JSON.stringify(body) }); return { status: res.status, json: await res.json() }; };
const sample = (f) => ({ name: f, data: readFileSync(new URL(`./samples/${f}`, import.meta.url)).toString("base64") });
const run = async (who, kind, f, extra = {}) => {
  const read = await call(who, "/api/import", { op: "read", kind, ...sample(f) });
  assert.equal(read.status, 200, JSON.stringify(read.json));
  return call(who, "/api/import", { op: "run", kind, ...sample(f), sheet: read.json.sheet, mapping: read.json.mapping, ...extra });
};

test("server: only admins import properties and staff; managers residents; workers nothing", async () => {
  assert.equal((await call("sam.patel", "/api/import", { op: "read", kind: "staff", ...sample("sample-staff.csv") })).status, 403);
  assert.equal((await call("sam.patel", "/api/import", { op: "read", kind: "properties", ...sample("sample-properties.xlsx") })).status, 403);
  assert.equal((await call("jo.bloggs", "/api/import", { op: "read", kind: "residents", ...sample("sample-residents.xlsx") })).status, 403);
  const read = await call("sam.patel", "/api/import", { op: "read", kind: "residents", ...sample("sample-residents.xlsx") });
  assert.equal(read.status, 200);
  assert.deepEqual(read.json.examples[4].length, 3);
  const staff = await call("alex.reid", "/api/import", { op: "read", kind: "staff", ...sample("sample-staff.csv") });
  assert.deepEqual(staff.json.examples[4], []); // the password column: never shown, never sent anywhere
});

test("server: the sample files import in order, never delete, and a second run changes nothing", async () => {
  const before = { res: (await call("alex.reid", "/api/residents")).json.map((r) => r.id), props: (await call("alex.reid", "/api/properties")).json.map((p) => p.id), staff: (await call("alex.reid", "/api/staff")).json.staff.map((s) => s.name) };
  const p = await run("alex.reid", "properties", "sample-properties.xlsx");
  assert.deepEqual(p.json.counts, { added: 4, updated: 0, skipped: 4 });
  const s = await run("alex.reid", "staff", "sample-staff.csv");
  assert.deepEqual(s.json.counts, { added: 3, updated: 0, skipped: 4 });
  assert.deepEqual(s.json.temps.map((t) => t.username), ["morgan.fictional", "drew.example", "casey.imagined"]); // Morgan first: the others report to them
  assert.ok(s.json.temps.every((t) => /^[a-z2-9]{4}-[a-z2-9]{4}-[a-z2-9]{4}$/.test(t.temp)));
  const r = await run("alex.reid", "residents", "sample-residents.xlsx", { update: true });
  assert.deepEqual(r.json.counts, { added: 7, updated: 1, skipped: 4 });
  // A key worker not on the staff list: still added, under "No key worker" for the admin to pick someone (never hidden).
  const none = (await call("alex.reid", "/api/caseload")).json.noWorker;
  assert.ok(none.length && none.every((x) => r.json.results.some((y) => y.outcome === "added" && y.name.startsWith(x.name))), JSON.stringify(none));
  assert.match(r.json.results.find((x) => x.row === 8).why, /full/);
  const after = { res: (await call("alex.reid", "/api/residents")).json.map((r) => r.id), props: (await call("alex.reid", "/api/properties")).json, staff: (await call("alex.reid", "/api/staff")).json.staff.map((s) => s.name) };
  for (const k of ["res", "staff"]) assert.deepEqual(before[k].filter((x) => !after[k].includes(x)), [], `nothing removed from ${k}`);
  assert.deepEqual(before.props.filter((x) => !after.props.some((p) => p.id === x)), []);
  assert.equal(after.props.find((p) => p.name === "4 Storybook Lane").occupied.length, 2);
  assert.equal((await call("alex.reid", "/api/residents")).json.find((x) => x.id === "alex").worker, "Tom Hart"); // updated through the normal assign route
  const again = await run("alex.reid", "properties", "sample-properties.xlsx", { update: true });
  assert.deepEqual(again.json.counts, { added: 0, updated: 0, skipped: 8 });
  const log = (await call("alex.reid", "/api/access-log")).json;
  assert.match(log[0].what, /^Imported properties from the spreadsheet "sample-properties.xlsx" \(sheet Properties\): 0 added, 0 updated, 8 skipped$/);
  assert.equal(log.filter((l) => l.what.startsWith("Imported")).length, 4);
});
