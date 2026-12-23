// Bulk import from a spreadsheet (.xlsx or .csv): read the file, match its columns to Pathway's fields, check every row.
// Pure: no files, no network. server.js saves the OK rows through the same routes as adding one at a time.
import { inflateRawSync } from "node:zlib";
import { parseCsv } from "./supportlog.js";
import { propertyFrom, occupancy } from "./properties.js";
import { findStaff, canHold } from "./public/staff.js";

export const MAX_BYTES = 5 * 1024 * 1024, MAX_ROWS = 2000;
const fail = (message) => { throw Object.assign(new Error(message), { status: 400 }); };
const AGAIN = "Open it in Excel and save it again as .xlsx (Excel Workbook) or .csv.";

// ---------- Reading the file ----------
// The zip's central directory, read with Node's own zlib: no extra package. Each entry is unpacked only when asked for.
export function unzip(buf) {
  let end = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { end = i; break; }
  if (end < 0) fail(`This file could not be opened. ${AGAIN}`);
  const files = new Map();
  for (let k = 0, p = buf.readUInt32LE(end + 16), n = buf.readUInt16LE(end + 10); k < n; k++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) fail(`This file could not be opened. ${AGAIN}`);
    const method = buf.readUInt16LE(p + 10), size = buf.readUInt32LE(p + 20), len = buf.readUInt16LE(p + 28), local = buf.readUInt32LE(p + 42);
    const name = buf.toString("utf8", p + 46, p + 46 + len);
    files.set(name, () => {
      const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28), data = buf.subarray(start, start + size);
      if (method === 0) return data;
      if (method !== 8) fail(`This file could not be opened. ${AGAIN}`);
      try { return inflateRawSync(data, { maxOutputLength: 60e6 }); } catch { fail(`This file is too big once opened, or damaged. ${AGAIN}`); } // a zip bomb stops here
    });
    p += 46 + len + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32);
  }
  return files;
}
// A text file's words. Not UTF-8: an older Windows file (Windows-1252), with its own quotes, dashes and pound sign.
const CP1252 = "€\x81‚ƒ„…†‡ˆ‰Š‹Œ\x8dŽ\x8f\x90‘’“”•–—˜™š›œ\x9džŸ"; // 0x80 to 0x9F: Node reads these as control characters
export const textFrom = (buf) => { const utf = buf.toString("utf8"); return utf.includes("\uFFFD") ? buf.toString("latin1").replace(/[\x80-\x9f]/g, (c) => CP1252[c.charCodeAt(0) - 0x80]) : utf; };
export const unxml = (s) => s.replace(/&(lt|gt|amp|quot|apos|#\d+|#x[\da-f]+);/gi, (m, e) => ({ lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" })[e.toLowerCase()] ?? String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : +e.slice(1)));
export const attrs = (s) => Object.fromEntries([...s.matchAll(/([\w:]+)="([^"]*)"/g)].map(([, k, v]) => [k, unxml(v)]));
const texts = (s) => [...s.replace(/<rPh\b[\s\S]*?<\/rPh>/g, "").matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((m) => unxml(m[1])).join(""); // rich text runs, without phonetic hints
const colNo = (ref) => [...ref.replace(/\d+$/, "")].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

function readXlsx(buf, pick) {
  const files = unzip(buf), get = (n) => files.get(n)?.().toString("utf8");
  if (files.has("xl/vbaProject.bin")) fail(MACROS);
  const book = get("xl/workbook.xml"), rels = get("xl/_rels/workbook.xml.rels");
  if (!book || !rels) fail(`This does not look like an Excel workbook. ${AGAIN}`);
  const targets = Object.fromEntries([...rels.matchAll(/<Relationship\b([^>]*)\/?>/g)].map((m) => attrs(m[1])).map((a) => [a.Id, a.Target]));
  const sheets = [...book.matchAll(/<sheet\b([^>]*)\/?>/g)].map((m) => attrs(m[1])).map((a) => ({ name: a.name, path: targets[a["r:id"]] }))
    .filter((s) => s.path).map((s) => ({ ...s, path: s.path.startsWith("/") ? s.path.slice(1) : `xl/${s.path}` }));
  if (!sheets.length) fail("This workbook has no sheets.");
  const i = Math.max(0, sheets.findIndex((s) => s.name === pick)), xml = get(sheets[i].path);
  if (!xml) fail(`The sheet ${sheets[i].name} could not be read. ${AGAIN}`);
  const shared = [...(get("xl/sharedStrings.xml") ?? "").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => texts(m[1]));
  const rows = [];
  for (const [, ra, body] of xml.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const n = +attrs(ra).r || rows.length + 1, row = [];
    for (const [, ca, inner = ""] of (body ?? "").matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const a = attrs(ca), v = unxml(inner.match(/<v>([\s\S]*?)<\/v>/)?.[1] ?? "");
      // Formulas are never run: only the value Excel saved with the file is read (<v>), the formula itself (<f>) is ignored.
      row[a.r ? colNo(a.r) : row.length] = a.t === "s" ? shared[+v] ?? "" : a.t === "inlineStr" ? texts(inner) : a.t === "b" ? (v === "1" ? "TRUE" : "FALSE") : a.t === "e" ? "" : v;
    }
    rows[n - 1] = Array.from(row, (x) => x ?? "");
  }
  return { sheets: sheets.map((s) => s.name), sheet: sheets[i].name, rows: Array.from(rows, (r) => r ?? []), date1904: /date1904="(1|true)"/.test(book) };
}

const MACROS = "This file has macros (.xlsm). Pathway does not take files with macros, because they can run code. Save it as .xlsx (Excel removes the macros) or as .csv.";
// Every cell as plain, safe text: no control characters, and nothing that a spreadsheet would run as a formula if exported again.
export const safeCell = (v) => String(v ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().replace(/^[=+@\t\r]+/, "").trim().slice(0, 500);

// name: the file name as uploaded. Returns the sheet as a heading row and data rows, each with its row number in the file.
export function readFile(buf, name, pick) {
  const ext = String(name).toLowerCase().match(/\.(\w+)$/)?.[1] ?? "";
  if (buf.length > MAX_BYTES) fail("This file is over 5 MB. Split it into smaller files.");
  if (buf.length >= 4 && buf.readUInt32BE(0) === 0xd0cf11e0) fail(`This is an old Excel file (.xls). ${AGAIN}`);
  if (["xlsm", "xltm", "xlam"].includes(ext)) fail(MACROS);
  if (ext === "xls") fail(`This is an old Excel file (.xls). ${AGAIN}`);
  if (!["xlsx", "csv"].includes(ext)) fail("Pathway takes .xlsx or .csv files. Save your spreadsheet as one of those.");
  const zip = buf.length >= 4 && buf.readUInt32LE(0) === 0x04034b50;
  if (ext === "csv" && zip) fail(`This file is called .csv but is really a workbook. ${AGAIN}`);
  let book;
  if (zip) book = readXlsx(buf, pick);
  else if (ext === "xlsx") fail(`This file could not be opened. ${AGAIN}`);
  else {
    try { book = { sheets: [], sheet: "", rows: parseCsv(textFrom(buf)), date1904: false }; } // Excel on Windows often saves .csv in the old Windows encoding
    catch (e) { fail(e.message); }
  }
  const rows = book.rows.map((r, i) => ({ n: i + 1, cells: r.map(safeCell) })).filter((r) => r.cells.some(Boolean));
  if (!rows.length) fail("This sheet is empty.");
  const [head, ...data] = rows;
  if (!data.length) fail("This sheet has headings but no rows under them.");
  if (data.length > MAX_ROWS) fail(`This sheet has ${data.length.toLocaleString("en-GB")} rows. Pathway takes up to 2,000 at a time. Split it into smaller files.`);
  const width = Math.max(...rows.map((r) => r.cells.length));
  const headings = Array.from({ length: width }, (_, i) => head.cells[i] || `Column ${String.fromCharCode(65 + (i % 26))}${i >= 26 ? i : ""}`);
  return { sheets: book.sheets, sheet: book.sheet, headings, rows: data, date1904: book.date1904 };
}

// ---------- Matching columns ----------
// key, label, required, other names people use for it. Staff never have a password field: one is never read.
export const FIELDS = {
  properties: [
    ["address", "Address (first line)", true, ["address", "address line 1", "address 1", "addr 1", "line 1", "first line of address", "street", "street address", "property address", "property", "property name", "house", "building", "scheme address"]],
    ["line2", "Address line 2", false, ["address line 2", "address 2", "addr 2", "line 2", "area", "district", "locality"]],
    ["town", "Town or city", false, ["town", "city", "town or city", "town city", "address line 3", "line 3", "county"]],
    ["postcode", "Postcode", true, ["postcode", "post code", "postal code", "zip", "zip code", "pc"]],
    ["rooms", "Number of rooms", true, ["rooms", "no of rooms", "number of rooms", "no of beds", "number of beds", "beds", "bedrooms", "bed spaces", "bedspaces", "units", "capacity", "room count", "total rooms"]],
    ["provider", "Provider (RSL)", false, ["provider", "rsl", "landlord", "housing provider", "registered provider", "housing association", "owner", "form set", "forms"]],
  ],
  residents: [
    ["name", "Name", true, ["name", "full name", "resident", "resident name", "tenant", "tenant name", "client", "client name", "service user", "customer", "customer name"]],
    ["property", "Property", true, ["property", "property name", "address", "address line 1", "house", "building", "scheme", "accommodation", "property address"]],
    ["room", "Room", false, ["room", "room number", "room no", "room name", "bedroom", "unit", "flat", "bed space", "bedspace"]],
    ["moveIn", "Move-in date", true, ["move in date", "move in", "moved in", "date moved in", "start date", "tenancy start", "tenancy start date", "licence start", "licence start date", "occupation date", "check in date", "entry date"]],
    ["dob", "Date of birth", false, ["dob", "date of birth", "birth date", "birthday", "born"]],
    ["age", "Age", false, ["age", "age years"]],
    ["keyWorker", "Key worker", false, ["key worker", "keyworker", "support worker", "worker", "assigned worker", "case worker", "caseworker", "allocated worker", "staff"]],
    ["provider", "Provider or form set", false, ["provider", "rsl", "landlord", "housing provider", "form set", "forms", "registered provider"]],
  ],
  staff: [
    ["name", "Name", true, ["name", "full name", "staff name", "employee", "employee name", "staff member", "colleague"]],
    ["role", "Role", true, ["role", "job role", "position", "job title", "title", "access level", "type"]],
    ["username", "Username or work email", false, ["username", "user name", "login", "user id", "userid", "email", "e mail", "email address", "work email", "sign in"]],
    ["manager", "Team or manager", false, ["manager", "team", "line manager", "reports to", "supervisor", "team manager", "team leader", "manager name"]],
  ],
};
// Settings → Services (public/guide.js checks each row). Not one of the import page's kinds.
FIELDS.services = [
  ["name", "Service name", true, ["name", "service", "service name", "organisation", "organization", "provider", "agency"]],
  ["topics", "Topics", true, ["topics", "topic", "category", "categories", "type", "support type", "area of support", "what it helps with"]],
  ["area", "Area", true, ["area", "region", "coverage", "location", "where"]],
  ["phone", "Phone", false, ["phone", "telephone", "tel", "phone number", "contact number", "helpline"]],
  ["website", "Website", false, ["website", "web", "url", "web address", "site", "link"]],
  ["address", "Address", false, ["address", "street address", "postcode"]],
  ["hours", "Opening hours", false, ["opening hours", "hours", "open", "opening times", "times"]],
  ["refer", "How to refer", false, ["how to refer", "referral", "refer", "referral route", "access"]],
  ["bring", "What to bring", false, ["what to bring", "bring", "documents needed"]],
  ["expect", "What to expect", false, ["what to expect", "expect", "waiting time", "wait"]],
  ["languages", "Languages", false, ["languages", "language", "languages spoken"]],
  ["lastChecked", "Last checked", false, ["last checked", "checked", "date checked", "verified", "last verified"]],
  ["checkedBy", "Checked by", false, ["checked by", "verified by"]],
  ["notes", "Notes", false, ["notes", "note", "comments"]],
];
export const KINDS = ["properties", "residents", "staff"];
export const norm = (s) => String(s ?? "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]/g, "");
export const isPassword = (h) => /pass(word|code)?|pwd|pin$/.test(norm(h));

// remembered: { normalised heading: field or "" } from earlier imports of this kind. Returns one field (or "") per column,
// and the columns still unplaced (the only ones the assistant may be asked about).
export function autoMatch(kind, headings, remembered = {}) {
  const fields = FIELDS[kind], keys = new Set(fields.map((f) => f[0])), used = new Set(), mapping = [], unplaced = [];
  const names = fields.flatMap(([k, , , syn]) => syn.map((s) => [norm(s), k])).sort((a, b) => b[0].length - a[0].length);
  headings.forEach((h, i) => {
    const n = norm(h);
    let f = isPassword(h) ? "" : n in remembered && (remembered[n] === "" || keys.has(remembered[n])) ? remembered[n] : names.find(([s]) => s === n)?.[1] ?? names.find(([s]) => s.length >= 4 && n.includes(s))?.[1];
    if (f && used.has(f)) f = "";
    if (f) used.add(f);
    if (f === undefined && !isPassword(h)) unplaced.push(i);
    mapping.push(f ?? "");
  });
  return { mapping, unplaced };
}
// The assistant's guesses, kept only for unplaced columns and fields of this kind that are still free.
export function takeSuggestions(kind, mapping, unplaced, matches) {
  const keys = new Set(FIELDS[kind].map((f) => f[0])), out = [...mapping], suggested = [];
  for (const m of matches ?? []) if (unplaced.includes(m.column) && keys.has(m.field) && !out.includes(m.field)) { out[m.column] = m.field; suggested.push(m.column); }
  return { mapping: out, suggested };
}
// What the assistant is sent: the headings it could not place and at most 3 example values each. Never whole rows.
export const columnsForAi = (kind, read, unplaced) => JSON.stringify({ kind, fields: FIELDS[kind].map(([key, label]) => ({ key, label })),
  columns: unplaced.map((i) => ({ column: i, heading: read.headings[i], examples: examples(read, i) })) });
export const examples = (read, i) => (isPassword(read.headings[i]) ? [] : [...new Set(read.rows.map((r) => r.cells[i]).filter(Boolean))].slice(0, 3));

// ---------- Checking rows ----------
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const iso = (y, m, d) => { const s = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`; return !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s ? s : null; };
// A date as typed or as Excel stores it: a serial number of days (1900 or 1904 system), 2026-03-14, 14/03/2026 (UK day first) or 14 March 2026.
export function toDate(v, date1904 = false) {
  const s = String(v ?? "").trim();
  if (/^\d{4,5}(\.\d+)?$/.test(s)) return new Date(Date.UTC(date1904 ? 1904 : 1899, date1904 ? 0 : 11, date1904 ? 1 : 30) + Math.floor(+s) * 864e5).toISOString().slice(0, 10);
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ].*)?$/);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2}|\d{4})(?: .*)?$/);
  if (m) return iso(m[3].length === 2 ? 2000 + +m[3] - (+m[3] > 50 ? 100 : 0) : +m[3], +m[2], +m[1]);
  m = s.match(/^(\d{1,2})(?:st|nd|rd|th)?[ \-]([a-z]{3})[a-z]*[ \-,]+(\d{4})$/i);
  if (m && MONTHS.includes(m[2].toLowerCase())) return iso(+m[3], MONTHS.indexOf(m[2].toLowerCase()) + 1, +m[1]);
  return null;
}
const nice = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const yearsOn = (dob, today) => { const [y, m, d] = dob.split("-").map(Number), [ty, tm, td] = today.split("-").map(Number); return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0); };
const pcode = (s) => String(s ?? "").toUpperCase().replace(/\s+/g, "").replace(/^(.+)(\d[A-Z]{2})$/, "$1 $2");
const UK_POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]? \d[A-Z]{2}$/;
export const PROVIDERS = ["Concept", "Dawson", "Reliance", "Windrush"]; // Valor Housing's RSLs; providers already on properties and form sets count too
export const STAFF_ROLE_WORDS = { worker: ["support worker", "worker", "key worker", "keyworker", "housing support worker", "support officer", "sw"], manager: ["manager", "team manager", "team leader", "service manager", "line manager", "senior support worker", "senior"],
  admin: ["admin", "administrator", "system admin"], auditor: ["auditor", "internal auditor", "quality", "compliance", "quality auditor"] };
const roleOf = (v) => Object.entries(STAFF_ROLE_WORDS).find(([, w]) => w.some((x) => norm(x) === norm(v)))?.[0] ?? "";
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

// ctx: { properties, current (residents not archived), staff, accounts, formSets: { id: { name } }, today }.
// Every row comes back New, Already there or Problem, with the reasons in plain words and what to save (data).
export function checkRows(kind, read, mapping, ctx) {
  const missing = FIELDS[kind].filter(([k, , req]) => req && !mapping.includes(k));
  const seen = new Map(), out = [];
  const providers = [...new Set([...PROVIDERS, ...Object.values(ctx.formSets ?? {}).map((s) => s.name), ...ctx.properties.map((p) => p.provider).filter(Boolean)])];
  const providerOf = (v) => providers.find((p) => norm(p) === norm(v));
  const setOf = (name) => Object.entries(ctx.formSets ?? {}).find(([, s]) => norm(s.name) === norm(name))?.[0];
  const taken = new Map(); // property id -> rooms already given to earlier new rows in this file
  const fileNames = new Set(read.rows.map((r) => norm(r.cells[mapping.indexOf("name")])).filter(Boolean)); // staff: managers can be added in the same file
  for (const r of read.rows) {
    const v = Object.fromEntries(FIELDS[kind].map(([k]) => [k, mapping.includes(k) ? r.cells[mapping.indexOf(k)] ?? "" : ""]));
    const why = [], row = { row: r.n, values: v, status: "new", reasons: why };
    out.push(row);
    for (const [k, label, req] of FIELDS[kind]) if (req && !v[k] && !missing.some((m) => m[0] === k)) why.push(`${label} is missing.`);
    for (const [, label] of missing) why.push(`No column is matched to ${label}.`);
    const dup = (key, what) => { if (!key) return; if (seen.has(key)) why.push(`The same ${what} is on row ${seen.get(key)} of this file.`); else seen.set(key, r.n); };
    if (kind === "properties") {
      let [line1, line2, town] = [v.address, v.line2, v.town];
      if (line1.includes(",") && !line2 && !town) { const parts = line1.split(",").map((x) => x.trim()).filter(Boolean); [line1, town, line2] = [parts[0], parts.length > 1 ? parts.at(-1) : "", parts.slice(1, -1).join(", ")]; }
      const postcode = pcode(v.postcode), rooms = v.rooms.trim();
      row.label = [line1, postcode].filter(Boolean).join(", ");
      if (v.postcode && !UK_POSTCODE.test(postcode)) why.push(`The postcode "${v.postcode}" does not look like a UK postcode.`);
      if (rooms && !/^\d+$/.test(rooms)) why.push(`Number of rooms must be a whole number. This row says "${rooms}".`);
      const provider = v.provider && providerOf(v.provider);
      if (v.provider && !provider) why.push(`Pathway does not know the provider "${v.provider}". Use one of: ${providers.join(", ")}.`);
      dup(line1 && `${norm(line1)}|${postcode}`, "address");
      const old = ctx.properties.find((p) => norm(p.address?.lines?.[0]) === norm(line1) && pcode(p.address?.postcode) === postcode);
      if (!old && ctx.properties.some((p) => norm(p.name) === norm(line1))) why.push(`There is already a property called ${line1} with a different postcode.`);
      const data = { name: old?.name ?? line1, line1, line2: line2 || (old ? old.address.lines[1] : ""), town: town || (old ? old.address.lines[2] : ""), postcode, rooms,
        managingAgent: old?.managingAgent ?? "", provider: provider || old?.provider || "", formSet: setOf(provider) ?? old?.formSet ?? "", propertyId: old?.id };
      let built = null;
      if (!why.length) try { built = propertyFrom(data, ctx.properties, ctx.current, old ?? null); } catch (e) { why.push(e.message); } // the same checks as adding one
      if (old) Object.assign(row, { status: "existing", match: old.name, change: built ? [built.rooms.length !== old.rooms.length && `rooms ${old.rooms.length} → ${built.rooms.length}`,
        built.address.lines.join("|") !== old.address.lines.join("|") && "address", (built.provider ?? "") !== (old.provider ?? "") && `provider → ${built.provider}`].filter(Boolean).join(", ") : "" });
      row.data = data;
    }
    if (kind === "residents") {
      row.label = v.name;
      const p = v.property && ctx.properties.find((x) => norm(x.name) === norm(v.property) || norm(x.address?.lines?.[0]) === norm(v.property));
      if (v.property && !p) why.push(`Pathway has no property called "${v.property}". Add it first, then import the residents.`);
      const moveIn = v.moveIn && toDate(v.moveIn, read.date1904);
      if (v.moveIn && !moveIn) why.push(`The move-in date "${v.moveIn}" could not be read. Use a date like 14/03/2026.`);
      else if (moveIn > ctx.today) why.push(`The move-in date ${nice(moveIn)} is in the future.`);
      const dob = v.dob && toDate(v.dob, read.date1904);
      if (v.dob && !dob) why.push(`The date of birth "${v.dob}" could not be read. Use a date like 14/03/1990.`);
      const age = dob ? yearsOn(dob, ctx.today) : v.age && /^\d+$/.test(v.age.trim()) ? +v.age : null;
      if (!v.dob && !v.age) why.push("Date of birth (or age) is missing.");
      else if ((dob || !v.dob) && (age == null || age < 16 || age > 120)) why.push(`Age must be from 16 to 120. This row gives ${dob ? `a date of birth of ${nice(dob)}` : `"${v.age}"`}.`);
      // Matched by name or username, ignoring case and spaces. Anyone else: imported with "No key worker yet" and a warning, never hidden.
      const found = v.keyWorker && findStaff(ctx.staff, v.keyWorker, ctx.accounts), kw = canHold(found) ? found : null;
      if (!v.keyWorker) row.warnings = ["No key worker given: pick someone. They'll show under \"No key worker\" until you do."];
      if (v.keyWorker && !kw) row.warnings = [found ? `${found.name} can't hold a caseload: pick someone. They'll show under "No key worker" until you do.` : `'${v.keyWorker.trim()}' isn't on the staff list: pick someone. They'll show under "No key worker" until you do.`];
      const provider = v.provider && providerOf(v.provider);
      if (v.provider && !provider) why.push(`Pathway does not know the provider "${v.provider}". Use one of: ${providers.join(", ")}.`);
      else if (provider && p && ![p.provider, ctx.formSets?.[p.formSet]?.name].filter(Boolean).some((x) => norm(x) === norm(provider)) && (p.provider || p.formSet)) why.push(`${p.name} is run by ${p.provider || ctx.formSets[p.formSet]?.name}, not ${provider}.`);
      dup(v.name && p && `${norm(v.name)}|${p.id}`, "name at the same property");
      const old = p && ctx.current.find((x) => norm(x.name) === norm(v.name) && x.propertyId === p.id);
      if (old) {
        Object.assign(row, { status: "existing", match: `${old.name}, ${p.name}`, change: kw && kw.name !== old.worker ? `Key worker ${old.worker || "none"} → ${kw.name}` : "" });
        row.data = { id: old.id, worker: kw?.name };
        delete row.warnings; // they keep the key worker they have
      } else if (p) {
        const busy = new Set([...occupancy(p, ctx.current).occupied.map((o) => o.room), ...(taken.get(p.id) ?? [])]);
        const room = v.room ? p.rooms.find((x) => norm(x) === norm(v.room) || norm(x) === norm(`Room ${v.room}`)) : p.rooms.find((x) => !busy.has(x));
        if (busy.size >= p.rooms.length) why.push(`${p.name} is full (${busy.size} of ${plural(p.rooms.length, "room")}${taken.get(p.id)?.length ? `, counting earlier rows in this file` : ""}).`);
        else if (v.room && !room) why.push(`There is no room "${v.room}" at ${p.name}. Its rooms are ${p.rooms.slice(0, 8).join(", ")}${p.rooms.length > 8 ? " and more" : ""}.`);
        else if (busy.has(room)) why.push(`${room} at ${p.name} is already taken.`);
        if (!why.length) taken.set(p.id, [...(taken.get(p.id) ?? []), room]);
        row.data = { name: v.name, age, propertyId: p.id, room, moveIn, worker: kw?.name };
        if (room) row.label = `${v.name}, ${room}, ${p.name}`;
      }
    }
    if (kind === "staff") {
      row.label = v.name;
      const role = v.role && roleOf(v.role);
      if (v.role && !role) why.push(["agent", "managing agent", "rsl"].some((x) => norm(x) === norm(v.role)) ? "Add managing agents and RSL staff one at a time on the Staff page, as they need an organisation." : `"${v.role}" is not a role Pathway knows. Use Support worker, Team manager, Admin or Internal auditor.`);
      const email = v.username.includes("@") ? v.username.trim() : "";
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) why.push(`The email "${email}" does not look right.`);
      const username = (email ? email.split("@")[0] : v.username).trim().toLowerCase().replace(/\s+/g, ".");
      if (username && !/^[a-z0-9._-]{3,40}$/.test(username)) why.push(`The username "${username}" can only use 3 to 40 letters, numbers, dots, dashes or underscores.`);
      const manager = v.manager.replace(/['’]s team$|\s+team$/i, "").trim(), boss = manager && ctx.staff.find((s) => norm(s.name) === norm(manager));
      if (manager && !boss && !fileNames.has(norm(manager))) why.push(`${manager} is not on the staff list or in this file, so cannot be their manager.`);
      if (manager && norm(manager) === norm(v.name)) why.push("Someone cannot be their own manager.");
      dup(norm(v.name), "name");
      dup(username && `u:${username}`, "username");
      const old = ctx.staff.find((s) => norm(s.name) === norm(v.name)), acct = username && ctx.accounts.find((a) => a.username === username);
      if (acct && norm(acct.name) !== norm(v.name)) why.push(`The username ${username} already belongs to ${acct.name}.`);
      const own = old && ctx.accounts.find((a) => a.name === old.name);
      if (old || acct) Object.assign(row, { status: "existing", match: old?.name ?? acct.name, change: "" });
      const boss2 = boss?.name ?? (manager || old?.manager || ""); // no manager in the file: keep the one they have
      row.data = { name: old?.name ?? v.name, role, manager: boss2, ...(email && { email }), username: own ? "" : username };
      if (row.status === "existing") row.change = [old && role !== old.role && `role → ${role}`, old && boss2 !== (old.manager ?? "") && `manager → ${boss2 || "none"}`,
        old && email && email !== old.email && "email", !own && username && "gets a sign-in"].filter(Boolean).join(", ");
    }
    if (why.length) row.status = "problem";
  }
  const counts = { new: 0, existing: 0, problem: 0 };
  for (const r of out) counts[r.status]++;
  return { rows: out, counts };
}
