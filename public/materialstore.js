// A tenant's Materials tab: the copies of material sheets kept on their file (state(id).materials on the server).
// Three lists: All materials (the library of every kind), Drafts (started, not finished) and Completed (filled in and done).
// Never edited or deleted: every change adds a version, the old ones are kept; archiving only hides a copy, with who, when and why.
// Pure: used by the server, the page and the tests.
import { KINDS, BLOCK_TYPES, sourceLabel } from "./material.js";

export const current = (m) => m.versions.at(-1);
export const statusOf = (m) => (current(m).done ? "completed" : "draft");
export const hasFill = (fill) => Object.values(fill ?? {}).some((v) => v === true || (typeof v === "string" && v.trim() !== ""));
export const library = () => Object.entries(KINDS).map(([kind, k]) => ({ kind, name: k.name }));
// The proof name materialview.js gives a filled-in copy, made safe the way POST /api/proofs makes every name safe.
export const proofSafe = (s) => String(s ?? "").replace(/[^\w. -]+/g, "_");
const filledOf = (name) => (p) => / filled in - \d{4}-\d{2}-\d{2}\.pdf$/.test(p.name ?? "") && p.name.includes(proofSafe(` - ${name} filled in`));

// A sheet sent by the browser (after the worker edited it), cut to the shape a sheet has. null if it isn't one.
const s = (x, n) => String(x ?? "").slice(0, n);
const list = (a, max, n) => (Array.isArray(a) ? a.slice(0, max).map((x) => s(x, n)) : undefined);
export function checkSheet(x) {
  if (!x || typeof x !== "object" || !KINDS[x.kind] || !Array.isArray(x.blocks) || !x.blocks.length || x.blocks.length > 30) return null;
  const blocks = x.blocks.map((b) => {
    if (!BLOCK_TYPES.includes(b?.type)) return null;
    const o = { type: b.type, heading: s(b.heading, 120) };
    for (const [k, max, n] of [["items", 20, 200], ["values", 20, 200], ["cols", 12, 60]]) { const v = list(b[k], max, n); if (v) o[k] = v; }
    if (Array.isArray(b.rows)) o.rows = b.rows.slice(0, 30).map((r) => list(Array.isArray(r) ? r : [], 12, 200));
    if (b.type === "means") o.text = s(b.text, 600);
    if (b.type === "service") o.serviceId = s(b.serviceId, 40);
    if (b.type === "table" && (!o.cols || !o.rows)) return null;
    if (["checklist", "bring", "questions", "lines"].includes(b.type) && !o.items) return null;
    return o;
  });
  if (blocks.includes(null)) return null;
  const h = x.howTo && typeof x.howTo === "object" ? { howTo: Object.fromEntries(["say", "try", "easier", "sign"].map((k) => [k, s(x.howTo[k], 300)])) } : {};
  return { kind: x.kind, name: KINDS[x.kind].name, title: s(x.title, 120) || KINDS[x.kind].name, intro: s(x.intro, 400), blocks, source: x.source === "ai" ? "ai" : "template",
    translation: null, edited: !!x.edited, ...h, ...(x.about && { about: s(x.about, 400) }), ...(x.bigPrint && { bigPrint: true }) };
}
// What was typed into a sheet: "b.r.c" or "b.i" keys only, as typed.
export const checkFill = (f) => Object.fromEntries(Object.entries(f && typeof f === "object" ? f : {}).filter(([k]) => /^\d{1,2}(\.\d{1,2}){1,2}$/.test(k)).slice(0, 400)
  .map(([k, v]) => [k, typeof v === "boolean" ? v : s(v, 500)]));

const newId = (list) => `m${list.length + 1}-${Date.now().toString(36)}`;
// A new copy on the file. origin: library (Use this), ai (the Materials tab's AI box), assistant, session (made on Get ready).
export function addMaterial(list, sheet, { by, at, origin, asked = "", fill = {}, done = false, proof = "", noteId = "" }) {
  const m = { id: newId(list), kind: sheet.kind, name: sheet.name, origin, asked: s(asked, 300), createdBy: by, createdAt: at, source: sheet.source,
    versions: [{ v: 1, at, by, sheet, fill, done, why: origin === "session" ? "Made for a session" : "Made", ...(proof && { proof }) }], used: noteId ? [{ at, by, noteId }] : [], archived: null,
    log: [{ at, by, what: `Made (${origin})` }] };
  list.push(m);
  return m;
}
// A new version: the last one stays as it was. Completed copies are never changed: reopen makes a new draft version first.
export function addVersion(m, { by, at, why, sheet, fill, done, proof }) {
  const was = current(m);
  if (was.done && why !== "Reopened") throw new Error("This copy is completed. Reopen it as a new draft to change it.");
  m.versions.push({ v: was.v + 1, at, by, sheet: sheet ?? was.sheet, fill: fill ?? was.fill, done: !!done, why, ...(proof && { proof }) });
  m.log.push({ at, by, what: why });
  return m;
}

// The sheets of a signed session, kept on the file. A filled-in copy saved to Proofs during it makes that copy Completed (linked, not copied).
export function keepSessionSheets(list, sheets, proofs, { by, at, noteId }) {
  for (const sh of sheets ?? []) {
    const p = (proofs ?? []).filter((x) => x.noteId === noteId).findLast(filledOf(sh.name));
    const { id, step, ...sheet } = sh;
    addMaterial(list, sheet, { by, at, origin: "session", noteId, done: !!p, proof: p?.file ?? "" });
  }
  return list;
}

// The three lists for the tab. r: the file as the page has it (materials, prep, proofs, notes).
// Drafts also show today's sheets from Get ready (not stored yet: kept when the session is signed).
// Completed also shows filled-in copies in Proofs from before (linked to the PDF, not copied).
export function materialRows(r) {
  const all = (r.materials ?? []), live = all.filter((m) => !m.archived), linked = new Set(all.flatMap((m) => m.versions.map((v) => v.proof)).filter(Boolean));
  const row = (m) => { const v = current(m), last = m.used.at(-1);
    return { id: m.id, kind: m.kind, name: v.sheet.title || m.name, kindName: m.name, by: m.createdBy, at: m.createdAt, changedAt: v.at, changedBy: v.by, label: sourceLabel(v.sheet), source: v.sheet.source,
      used: last ? (r.notes ?? []).find((n) => n.id === last.noteId)?.date ?? last.at.slice(0, 10) : "", filled: hasFill(v.fill) || !!v.proof, proof: v.proof ?? "", version: v.v, status: statusOf(m), stored: true }; };
  const newest = (a, b) => (b.changedAt ?? b.at).localeCompare(a.changedAt ?? a.at);
  const prep = (r.prep?.guide?.material ?? []).map((x) => ({ id: `prep:${x.id}`, kind: x.kind, name: x.title || x.name, kindName: x.name, by: r.prep?.choice?.worker || "Get ready", at: r.prep?.guide?.at ?? "",
    label: sourceLabel(x), source: x.source, used: "", filled: false, status: "draft", stored: false, from: "Made on Get ready for the next session. Kept here when the session is signed." }));
  const old = (r.proofs ?? []).filter((p) => p.file && !linked.has(p.file) && / filled in - \d{4}-\d{2}-\d{2}\.pdf$/.test(p.name ?? "")).map((p) => {
    const k = Object.entries(KINDS).find(([, x]) => p.name.includes(proofSafe(` - ${x.name} filled in`)));
    return { id: `proof:${p.file}`, kind: k?.[0] ?? "general", name: p.name.replace(/\.pdf$/, ""), kindName: k?.[1].name ?? "Sheet", by: p.by, at: p.uploadedAt ?? p.date, label: "Filled-in copy in Proofs", used: p.noteId ? (r.notes ?? []).find((n) => n.id === p.noteId)?.date ?? "yes" : "",
      filled: true, proof: p.file, status: "completed", stored: false, from: "Saved to Proofs during a session." };
  });
  return {
    library: library(),
    drafts: [...live.filter((m) => statusOf(m) === "draft").map(row), ...prep].sort(newest),
    completed: [...live.filter((m) => statusOf(m) === "completed").map(row), ...old].sort(newest),
    archived: all.filter((m) => m.archived).map((m) => ({ ...row(m), archived: m.archived })),
  };
}

// For the whole-file export: one row per copy, archived ones included and marked.
export const MATERIAL_COLUMNS = ["Name", "Kind", "Status", "Made by", "Made on", "Label", "Used in a session", "Filled in", "Versions"];
export const materialExportRows = (r) => (r.materials ?? []).map((m) => { const v = current(m), last = m.used.at(-1);
  return [v.sheet.title || m.name, m.name, m.archived ? `Archived by ${m.archived.by}: ${m.archived.reason}` : statusOf(m) === "completed" ? "Completed" : "Draft", m.createdBy, m.createdAt.slice(0, 10),
    sourceLabel(v.sheet), last ? (r.notes ?? []).find((n) => n.id === last.noteId)?.date ?? last.at.slice(0, 10) : "No", hasFill(v.fill) || v.proof ? "Yes" : "No", String(m.versions.length)]; })
  .concat((r.sheets ?? []).map((s) => [s.name.replace(/\.pdf$/, ""), "Sheet for the resident to keep", "Saved", s.by, s.at.slice(0, 10), s.language ? `With ${s.language} (translated by AI, not checked)` : "Checked by the worker", "No", "No", String(s.v)]));
