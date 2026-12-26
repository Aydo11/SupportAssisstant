// Import from RoomMatch (RMS): residents, their documents and their past support notes, matched and checked before anything is saved.
// Pure: no files, no network, no AI. server.js saves through the same routes as adding one at a time (POST /api/residents, /api/proofs).
import { parseCsv, parseDate } from "./supportlog.js";
import { unzip, norm, safeCell } from "./sheetimport.js";
import { typeOf } from "./public/formtypes.js";
import { DOCX } from "./public/filemeta.js";

export const SOURCE = "RoomMatch import";
export const MAX_LOGS = 10, MAX_LOG_ROWS = 5000, MAX_DOCS = 300;
const fail = (message) => { throw Object.assign(new Error(message), { status: 400 }); };

// ---------- Support logs ----------
// The RMS support-log columns (as in supportlog.js), plus who the row is about when the export has it.
const LOG_COLS = { "support date": "date", "support type": "type", mode: "mode", duration: "duration", "follow-up date": "followUp", "follow up date": "followUp", attachments: "attachments",
  "created by": "createdBy", "created on": "createdOn", "full details": "details" };
const WHO_COLS = { name: ["tenant", "tenant name", "resident", "resident name", "client", "client name", "service user", "customer", "name", "full name"],
  id: ["tenant id", "resident id", "client id", "customer id", "id", "ref", "reference", "tenant ref", "tenant reference", "roommatch id", "rm id"], room: ["room", "room number", "room no", "unit"] };
const NEEDED = ["date", "type", "mode", "createdBy", "createdOn", "details"];
const whoKey = (h) => Object.entries(WHO_COLS).find(([, l]) => l.some((x) => norm(x) === norm(h)))?.[0];

// files: [{ name, text, for }]. for: who a one-resident log is about (a person key), picked on the screen.
// Every row comes back, even one that cannot be read, so the screen can say why.
export function readLogs(files) {
  if (files.length > MAX_LOGS) fail(`Pick up to ${MAX_LOGS} support logs at a time.`);
  const rows = [], errors = [];
  files.forEach((f, fi) => {
    let head, body;
    try { [head, ...body] = parseCsv(String(f.text ?? "")); } catch (e) { return errors.push(`${f.name}: ${e.message}`); }
    if (!head) return errors.push(`${f.name}: the file is empty.`);
    const keys = head.map((h) => LOG_COLS[h.trim().toLowerCase()] ?? (whoKey(h) && `who.${whoKey(h)}`));
    const missing = NEEDED.filter((k) => !keys.includes(k));
    if (missing.length) return errors.push(`${f.name}: this does not look like an RMS support log. Missing columns: ${Object.entries(LOG_COLS).filter(([, k]) => missing.includes(k)).map(([h]) => h).filter((h, i, a) => a.findIndex((x) => LOG_COLS[x] === LOG_COLS[h]) === i).join(", ")}.`);
    body.forEach((cells, i) => {
      const v = {}, who = {};
      keys.forEach((k, j) => { if (!k) return; const c = String(cells[j] ?? "").trim(); if (k.startsWith("who.")) who[k.slice(4)] ||= safeCell(c); else v[k] = c; });
      const d = parseDate(v.date), c = parseDate(v.createdOn), line = i + 2, problems = [];
      if (!d) problems.push(`The support date "${v.date || "(blank)"}" could not be read.`);
      if (v.createdOn && !c) problems.push(`The created-on date "${v.createdOn}" could not be read, so the support date is used.`);
      if (!v.details) problems.push("Empty note: Full Details is blank.");
      rows.push({ key: `log:${fi}:${line}`, file: f.name, line, who, for: f.for || "", problems, ok: !!d,
        date: d?.date ?? "", created: (c ?? d)?.date ?? "", createdAt: (c ?? d)?.at ?? "", daysLate: d && c ? Math.round((Date.parse(c.date) - Date.parse(d.date)) / 864e5) : 0,
        // Kept word for word: the RMS row exactly as exported.
        rms: { supportDate: v.date ?? "", supportType: v.type ?? "", mode: v.mode ?? "", duration: v.duration ?? "", followUp: v.followUp ?? "", attachments: v.attachments ?? "", details: v.details ?? "", createdBy: v.createdBy ?? "", createdOn: v.createdOn ?? "" } });
    });
  });
  if (rows.length > MAX_LOG_ROWS) fail(`These logs have ${rows.length.toLocaleString("en-GB")} rows. Pathway takes up to ${MAX_LOG_ROWS.toLocaleString("en-GB")} at a time. Import them in smaller batches.`);
  return { rows, errors };
}

// ---------- Documents ----------
const MIME = { pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", docx: DOCX };
// Which folder: a form code in the name (SD-9, WR-4...) through the provider's form codes, else the usual words.
const WORDS = [["licence", /licen[cs]e|tenancy|agreement|house rules|induction/i], ["hb", /housing benefit|\bhb\b|benefit claim/i], ["risk", /risk/i], ["plan", /support plan|\bplan\b/i],
  ["needs", /needs|referral/i], ["review", /review/i], ["note", /session (note|record)|key ?work/i]];
// set: the matched resident's provider, as the same code can be another provider's different form; null while nobody is matched.
export function folderFor(name, set = null) {
  for (const code of String(name).match(/\b[A-Z]{1,4}[- ]?\d{1,2}\b/gi) ?? []) { const t = typeOf(code.replace(" ", "-"), set); if (t) return t; }
  return WORDS.find(([, re]) => re.test(name))?.[0] ?? "proof";
}
// files: [{ name, data (base64) }]. A .zip is opened (Node's zlib, as for spreadsheets); its top folder says whose file each one is.
export function readDocs(files) {
  const out = [];
  files.forEach((f, fi) => {
    const buf = Buffer.from(String(f.data ?? ""), "base64"), name = String(f.name ?? "file").slice(-160);
    if (/\.zip$/i.test(name)) {
      let entries;
      try { entries = unzip(buf); } catch { return out.push({ key: `doc:${fi}`, name, problems: ["This .zip could not be opened. Make it again with Windows (right-click the folder, Send to, Compressed folder)."] }); }
      [...entries].filter(([p]) => !p.endsWith("/") && !/(^|\/)(__MACOSX|\.DS_Store|Thumbs\.db)/i.test(p)).forEach(([p, get], n) => {
        const parts = p.split("/").filter(Boolean);
        out.push(doc(`doc:${fi}:${n}`, parts.at(-1), parts.length > 1 ? parts[parts.length - 2] : "", () => get()));
      });
    } else out.push(doc(`doc:${fi}`, name, "", () => buf));
  });
  if (out.length > MAX_DOCS) fail(`That is ${out.length} documents. Pathway takes up to ${MAX_DOCS} at a time. Import them in smaller batches.`);
  return out;
}
function doc(key, name, folder, bytes) {
  const type = MIME[String(name).toLowerCase().match(/\.(\w+)$/)?.[1]], d = { key, name: String(name).replace(/[^\w. -]+/g, "_").slice(-80), hint: folder, folder: folderFor(name), type, problems: [] };
  if (!type) d.problems.push("Pathway keeps PDFs, Word files (.docx) and pictures (PNG, JPEG or WebP). Save this one as a PDF first.");
  else try { const b = bytes(); if (b.length > 10e6) d.problems.push("This file is over 10 MB."); else d.data = b.toString("base64"); } catch { d.problems.push("This file could not be opened from the .zip."); }
  return d;
}

// ---------- Matching ----------
// people: [{ key, name, rmId, room, roomName }]. By RoomMatch ID, then full name (also "Surname, First"), then room. Only a single match counts.
const one = (list) => (list.length === 1 ? list[0] : null);
const swapName = (s) => (String(s).includes(",") ? String(s).split(",").map((x) => x.trim()).reverse().join(" ") : s);
export function matchWho(who, people) {
  if (who.id) { const p = one(people.filter((x) => x.rmId && norm(x.rmId) === norm(who.id))); if (p) return p; }
  if (who.name) { const p = one(people.filter((x) => norm(x.name) === norm(who.name) || norm(x.name) === norm(swapName(who.name)))); if (p) return p; }
  if (who.room) return one(people.filter((x) => [x.room, x.roomName].some((y) => y && (norm(y) === norm(who.room) || norm(y) === norm(`Room ${who.room}`)))));
  return null;
}
// A document: its folder name in the .zip, else a person's name or ID written in the file name.
export function matchDoc(d, people) {
  const hint = d.hint || d.name.replace(/\.\w+$/, "");
  const exact = matchWho({ name: hint, id: hint }, people);
  if (exact) return exact;
  const h = norm(hint);
  return one(people.filter((p) => (norm(p.name).length >= 5 && h.includes(norm(p.name))) || (p.rmId && norm(p.rmId).length >= 3 && h.includes(norm(p.rmId)))));
}

// Same day, same type, same words: the same note (spaces and case ignored).
export const noteKey = (n) => `${n.date}|${norm(n.supportType ?? n.rms?.supportType)}|${norm(n.text ?? n.rms?.details)}`;

// The whole preview. people: everyone this import may file into. onFile: { person key: [notes already on file] }. docsOnFile: { person key: [sha256] }.
// assign: { item key: person key } picked by hand. Nothing is saved here.
export function planImport({ people, logs, docs, assign = {}, onFile = {}, docsOnFile = {}, sha = () => "" }) {
  const byKey = new Map(people.map((p) => [p.key, p])), seen = new Map(), out = new Map(people.map((p) => [p.key, { ...p, notes: [], docs: [], problems: [...(p.problems ?? [])] }]));
  const unplaced = [], placeOf = (item, found) => byKey.get(assign[item.key]) ?? found;
  for (const r of logs) {
    const p = placeOf(r, byKey.get(r.for) ?? matchWho(r.who, people));
    const row = { ...r, action: "import", why: "" };
    if (!r.ok) Object.assign(row, { action: "skip", why: r.problems[0] });
    if (!p) { unplaced.push({ ...row, kind: "note", label: `${r.file}, row ${r.line}`, whoText: [r.who.name, r.who.id && `ID ${r.who.id}`, r.who.room && `room ${r.who.room}`].filter(Boolean).join(", ") || "No resident given" }); continue; }
    const k = noteKey({ date: r.date, rms: r.rms }), mine = (seen.get(p.key) ?? seen.set(p.key, new Map()).get(p.key));
    if (row.action === "import" && (onFile[p.key] ?? []).some((n) => noteKey(n) === k)) Object.assign(row, { action: "skip", why: "Already on file (imported before)." });
    else if (row.action === "import" && mine.has(k)) Object.assign(row, { action: "skip", why: `Duplicate: the same date, type and text as ${mine.get(k)}.` });
    else if (row.action === "import") mine.set(k, `${r.file} row ${r.line}`);
    if (row.action === "import" && p.status === "problem") Object.assign(row, { action: "skip", why: "Their account cannot be made yet: see the problem with their row." });
    out.get(p.key).notes.push(row);
  }
  const shas = new Map();
  for (const d of docs) {
    const p = placeOf(d, matchDoc(d, people)), row = { ...d, folder: d.hit?.type ?? folderFor(d.name, p?.formSet ?? null), // hit: recognised from its own words (formpack.js)
      action: d.problems.length ? "skip" : "import", why: d.problems[0] ?? "" };
    if (!p) { unplaced.push({ ...row, kind: "doc", label: d.hint ? `${d.hint}/${d.name}` : d.name, whoText: d.hint || "No folder name" }); continue; }
    const mine = shas.get(p.key) ?? shas.set(p.key, new Set(docsOnFile[p.key] ?? [])).get(p.key), h = row.action === "import" && sha(d);
    if (h && mine.has(h)) Object.assign(row, { action: "skip", why: "Already on file: the same file is there already." });
    else if (h) mine.add(h);
    if (row.action === "import" && p.status === "problem") Object.assign(row, { action: "skip", why: "Their account cannot be made yet: see the problem with their row." });
    out.get(p.key).docs.push(row);
  }
  const rows = [...out.values()].filter((p) => p.fromExport || p.notes.length || p.docs.length).map((p) => {
    const take = p.notes.filter((n) => n.action === "import"), dates = take.map((n) => n.date).sort();
    const problems = [...p.problems, ...p.notes.flatMap((n) => n.problems.length || n.action === "skip" ? [`${n.file} row ${n.line}: ${n.action === "skip" ? n.why : n.problems.join(" ")}`] : []),
      ...p.docs.filter((d) => d.action === "skip").map((d) => `${d.name}: ${d.why}`)];
    return { key: p.key, name: p.name, status: p.status, label: p.label ?? p.name, problems, already: problems.filter((x) => /: Already on file/.test(x)).length, notes: take.length, from: dates[0] ?? "", to: dates.at(-1) ?? "",
      late: take.filter((n) => n.daysLate >= 2).length, skipped: p.notes.length - take.length + p.docs.filter((d) => d.action === "skip").length, docs: p.docs.filter((d) => d.action === "import").length,
      folders: Object.entries(Object.groupBy(p.docs.filter((d) => d.action === "import"), (d) => d.folder)).map(([f, l]) => [f, l.length]), items: [...p.notes, ...p.docs] };
  });
  const counts = { residents: rows.length, newAccounts: rows.filter((r) => r.status === "new").length, existing: rows.filter((r) => r.status === "existing").length,
    notes: rows.reduce((a, r) => a + r.notes, 0), docs: rows.reduce((a, r) => a + r.docs, 0), skipped: rows.reduce((a, r) => a + r.skipped, 0),
    unplaced: unplaced.length, already: rows.reduce((a, r) => a + r.already, 0), problems: rows.reduce((a, r) => a + r.problems.length - r.already, 0) };
  return { rows, unplaced, counts };
}

// What is stored for one imported RMS row: the original values word for word, marked imported and read-only, never signed in Pathway.
export const importedNote = (r, by, at) => ({
  date: r.date, created: r.created, createdAt: r.createdAt, worker: r.rms.createdBy, contact: r.rms.mode, supportType: r.rms.supportType, title: r.rms.supportType || "Support",
  text: r.rms.details, nextSteps: [], source: SOURCE, readOnly: true, imported: { by, at, file: r.file, row: r.line }, rms: { ...r.rms },
});

// Until the DPIA is signed off, nothing imported may reach the AI. A prompt is refused when it holds a run of an imported note's words.
// The run has no capitals, so it survives the name redaction. shortcut: a text match; tag data at its source before real data is used.
export const flat = (s) => String(s ?? "").toLowerCase().replace(/\s+/g, " ");
export function aiBit(text) {
  const w = String(text ?? "").split(/\s+/).filter(Boolean);
  for (let i = 0; i + 6 <= w.length; i++) if (w.slice(i, i + 6).every((x) => /^[a-z0-9,.;:'’!?()-]+$/.test(x))) return w.slice(i, i + 6).join(" ");
  return flat(text).length >= 12 ? flat(text) : "";
}
