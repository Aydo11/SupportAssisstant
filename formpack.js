// The providers' blank forms, as one private "form pack" an admin adds in Settings: form-templates.json and a wording file (.md) for each
// provider. The pack is kept in DATA_DIR, never in the code. Here: check a pack, read an upload's words, and work out which form it is.
// Pure apart from reading a PDF with pdf.js; server.js keeps the pack. Nothing here uses the AI.
import { TYPES, DEFAULT_SETS, builtIn } from "./public/formtypes.js";
import { DOCX } from "./public/filemeta.js";
import { docxText } from "./formwords.js";

const MAX = { file: 2e6, templates: 300, phrases: 60, fields: 300 };
const FIELD = ["text", "long_text", "choice", "date", "signature", "signature_per_statement", "address", "table", "phone", "money", "ni_number", "multi_choice", "risk_level_with_details", "datetime", "email", "yes_no_with_details", "number", "postcode", "choice_list", "time"];
const KINDS = ["form", "prose", "guide", "csv"];
const fail = (message) => { throw Object.assign(new Error(message), { status: 400 }); };
// A provider's name in the pack → its form set here. A provider Pathway does not know yet is kept for recognising only.
export const setFor = (provider) => { const p = norm(provider); return Object.keys(DEFAULT_SETS).find((id) => p.startsWith(norm(DEFAULT_SETS[id].name).split(" ")[0])) ?? p.replace(/ /g, "-"); };

// ---------- Checking a pack ----------
const str = (v, max) => (typeof v === "string" ? v.replace(/[\u0000-\u0009\u000b-\u001f]/g, " ").trim().slice(0, max) : "");
const strs = (v, n, max) => (Array.isArray(v) ? v.slice(0, n).map((x) => str(x, max)).filter(Boolean) : []);
function template(t, i) {
  const id = str(t?.id, 60), at = `Form ${i + 1} in the pack`;
  if (!/^[a-z0-9-]+$/.test(id)) fail(`${at} has no proper id.`);
  const out = { id, provider: str(t.provider, 60), code: str(t.code, 20), title: str(t.title, 160), crm_doc_type: str(t.crm_doc_type, 40), also_covers: strs(t.also_covers, 9, 40), kind: t.kind };
  if (!out.provider || !out.code || !out.title) fail(`${at} (${id}) needs a provider, a code and a title.`);
  if (!KINDS.includes(t.kind)) fail(`${at} (${id}) is a kind Pathway does not know.`);
  if (!t.detect || !Array.isArray(t.fields) || t.fields.length > MAX.fields) fail(`${at} (${id}) has no proper list of fields.`);
  out.detect = Object.fromEntries(["titles", "filenames", "phrases"].map((k) => [k, strs(t.detect[k], MAX.phrases, 200).map(norm).filter(Boolean)]));
  out.fields = t.fields.map((f) => {
    if (!FIELD.includes(f?.type) || !str(f.label, 400)) fail(`${at} (${id}) has a field Pathway can't read.`);
    return { section: str(f.section, 200), label: str(f.label, 400), type: f.type, ...(f.options && { options: strs(f.options, 60, 300) }), ...(f.rows && { rows: strs(f.rows, 60, 200) }),
      ...(f.follows && { follows: str(f.follows, 400) }), ...(f.repeats > 1 && { repeats: Math.min(20, Math.floor(f.repeats)) }) };
  });
  return out;
}
// One provider's wording file → { code: wording }, one line for each paragraph or filled table box.
export function readWording(md) {
  const out = {};
  for (const part of String(md).replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split(/^## /m).slice(1)) {
    const [head, ...lines] = part.split("\n"), text = lines.filter((l) => !/^CRM type:/.test(l) && !/^\|[-| :]+\|$/.test(l.trim()))
      .flatMap((l) => (/^\|.*\|$/.test(l.trim()) ? l.trim().slice(1, -1).split("|") : [l])).map((l) => l.replace(/\*\*/g, "").replace(/\s+/g, " ").trim()).filter(Boolean).join("\n");
    out[head.split(" ")[0]] = text;
  }
  return out;
}
// files: [{ name, buf }]. Throws a plain message when the pack can't be used. missing: forms to fill in that came with no wording.
export function checkPack(files) {
  if (!files.length || files.length > 10) fail("Choose the form pack: form-templates.json and the wording files (.md).");
  for (const f of files) if (f.buf.length > MAX.file) fail(`${f.name} is over 2 MB. Check it is the right file.`);
  const jsons = files.filter((f) => /\.json$/i.test(f.name)), mds = files.filter((f) => /\.md$/i.test(f.name));
  if (jsons.length + mds.length !== files.length) fail("A form pack has only .json and .md files.");
  if (jsons.length !== 1) fail("Choose one form-templates.json, together with the wording files (.md).");
  let raw;
  try { raw = JSON.parse(jsons[0].buf.toString("utf8").replace(/^\uFEFF/, "")); } catch { fail(`${jsons[0].name} could not be read. Check it is the right file, and not cut short.`); }
  if (!Array.isArray(raw?.templates) || !raw.templates.length || raw.templates.length > MAX.templates) fail(`${jsons[0].name} has no list of forms in it.`);
  const templates = raw.templates.map(template), ids = new Set(templates.map((t) => t.id)), words = {};
  if (ids.size !== templates.length) fail("The same form is in this pack twice.");
  for (const f of mds) {
    const text = f.buf.toString("utf8"), first = norm(text.split("\n")[0]).split(" ")[0], mine = templates.filter((t) => norm(t.provider).split(" ")[0] === first);
    if (!mine.length) fail(`${f.name}: its first line does not name a provider in this pack.`);
    const by = readWording(text);
    for (const t of mine) if (["form", "prose"].includes(t.kind) && by[t.code]?.length >= 40) words[t.id] = by[t.code];
  }
  return { name: str(raw.name, 80), version: str(String(raw.version ?? ""), 40), templates, words, missing: templates.filter((t) => ["form", "prose"].includes(t.kind) && !words[t.id]).map((t) => `${t.provider} ${t.code}`) };
}

// ---------- The words in an upload ----------
// One text for each page (a Word file is one page). Nothing readable (a photo, a scan, a damaged file) gives an empty list: the usual checks carry on.
export async function wordsIn(f, maxPages = 40) {
  try {
    const buf = Buffer.from(String(f.data ?? ""), "base64");
    if (f.type === DOCX) return [docxText(buf)];
    if (f.type !== "application/pdf") return [];
    const lib = await import("pdfjs-dist/legacy/build/pdf.mjs"), task = lib.getDocument({ data: new Uint8Array(buf), isEvalSupported: false, verbosity: 0 }), doc = await task.promise, out = [];
    try {
      for (let i = 1; i <= Math.min(doc.numPages, maxPages); i++) out.push((await (await doc.getPage(i)).getTextContent()).items.map((x) => (x.str ?? "") + (x.hasEOL ? "\n" : "")).join("").slice(0, 20000));
    } finally { await task.destroy(); }
    return out;
  } catch { return []; }
}

// ---------- Which form is it? ----------
// 'Your Risk Assessment (WR-9)' → 'your risk assessment wr 9'.
export function norm(text) { return String(text ?? "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^0-9a-z]+/g, " ").trim(); }
const CRM = { needs_assessment: "needs", referral: "needs", risk_assessment: "risk", support_plan: "plan", review: "review", support_logs: "note", licence: "licence" };
// What the paper is here: the built-in row for this provider's code, else the pack's own type.
const kindOf = (t) => { const b = builtIn(setFor(t.provider), t.code); return { type: b?.type ?? CRM[t.crm_doc_type] ?? "proof", ...(b?.extra && { extra: true }), ...(b?.staff && { staff: true }) }; };

// The pack's templates → detect(pages, file name) → null, or { id, set, provider, code, title, type, extra?, staff?, covers, confidence, why, also }.
// covers: other kinds of form this paper also is (a referral with a risk section). also: other forms found further on in the same file.
export function detector(templates) {
  const count = new Map(), names = new Map(templates.map((t) => [t.provider, norm(t.provider)]));
  for (const t of templates) for (const p of t.detect.phrases) count.set(p, (count.get(p) ?? 0) + 1); // a phrase on one form only says more
  const has = (hay, p) => hay.includes(` ${p} `), sum = (l) => l.reduce((a, p) => a + 1 / count.get(p), 0);
  // A PDF can lose the number off the end of a title ("Your Risk Assessment (SD-"). It still counts when only one form's title starts that way.
  const cut = new Map();
  for (const t of templates) for (const x of new Set(t.detect.titles.filter((x) => / [a-z]+ \d+$/.test(x)).map((x) => x.replace(/ \d+$/, "")))) cut.set(x, cut.has(x) ? null : t);
  const cutTitle = (top) => { for (const [x, t] of cut) if (t && has(top, x) && !/^ ?\d/.test(top.slice(top.indexOf(` ${x} `) + x.length + 1))) return t; return null; };
  function best(text, filename = "") {
    const body = ` ${norm(text)} `, top = body.slice(0, 1500), name = ` ${norm(filename)} `, named = [...names].filter(([, w]) => has(body, w)).map(([p]) => p), short = cutTitle(top);
    const ranked = templates.map((t) => {
      const d = t.detect, title = Math.max(short === t ? 1 : 0, ...d.titles.filter((x) => has(top, x)).map((x) => x.length)), seen = d.phrases.filter((p) => has(body, p)), found = d.phrases.length ? sum(seen) / sum(d.phrases) : 0;
      const inName = d.filenames.some((x) => has(name, x));
      return { t, title, found, inName, seen: seen.length, score: found + (inName ? 0.3 : 0) + (named.length === 1 && named[0] === t.provider ? 0.2 : 0) };
    }).filter((x) => x.title || (x.found >= 0.3 && x.seen >= 2)).sort((a, b) => b.title - a.title || b.score - a.score);
    if (!ranked.length) return null;
    const [x, y] = ranked, clear = !y || x.score - y.score >= 0.1;
    const [confidence, why] = x.title ? [0.95, "its title"] : clear && x.found >= 0.6 && (x.inName || x.seen >= 5) ? [0.9, "its wording"] : [0.6, "part of its wording"];
    return { t: x.t, confidence, why };
  }
  return (pages, filename = "") => {
    const list = [pages].flat(), hit = best(list.join("\n"), filename);
    if (!hit) return null;
    const also = list.length > 1 ? [...new Set(list.map((p) => best(p.trim().slice(0, 250))).filter((x) => x?.confidence >= 0.95 && x.t !== hit.t).map((x) => `${x.t.code} ${x.t.title}`))] : [];
    const { t, confidence, why } = hit, k = kindOf(t);
    return { id: t.id, set: setFor(t.provider), provider: t.provider, code: t.code, title: t.title, ...k, covers: t.also_covers.map((c) => CRM[c]).filter((c) => TYPES[c] && c !== k.type), confidence, why, also };
  };
}
export const SURE = 0.9;
// What is kept on a file that was recognised. type: what it was filed as; when a person said it is something else, only the name is kept.
export const marks = (hit, type) => (hit ? { known: { id: hit.id, provider: hit.provider, code: hit.code, title: hit.title }, ...(hit.staff && { staff: true }), ...(hit.type === type && { ...(hit.extra && { extra: true }), ...(hit.covers.length && { covers: hit.covers }) }) } : {});
