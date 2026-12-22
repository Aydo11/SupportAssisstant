// The wording of a provider's blank forms (public/provforms.js): added by an admin in Settings, kept in DATA_DIR, never in the code.
// This reads the .docx or .txt they choose into plain lines, one for each paragraph. Pure: server.js stores it.
import { unzip, unxml, attrs, textFrom } from "./sheetimport.js";
import { parseWording, fieldsOf, fillWording } from "./public/provforms.js";

export const MAX_BLANK = 5e6, MAX_TEXT = 1e5;
const fail = (message) => { throw Object.assign(new Error(message), { status: 400 }); };

const roman = (n) => [[10, "x"], [9, "ix"], [5, "v"], [4, "iv"], [1, "i"]].reduce((s, [k, c]) => { while (n >= k) { s += c; n -= k; } return s; }, "");
const letter = (n) => String.fromCharCode(97 + ((n - 1) % 26)).repeat(Math.ceil(n / 26));
const NUM = { lowerLetter: letter, upperLetter: (n) => letter(n).toUpperCase(), lowerRoman: roman, upperRoman: (n) => roman(n).toUpperCase(), decimalZero: (n) => String(n).padStart(2, "0") };
const one = (xml, tag) => attrs(new RegExp(`<w:${tag}\\b([^>]*)>`).exec(xml ?? "")?.[1] ?? "")["w:val"];

// Word works out clause numbers (4.1, a) as it draws the page, so they are not in the text. A licence points at them by number, so they are worked out here too.
function numbering(numXml = "", styleXml = "") {
  const abs = new Map(), nums = new Map(), styles = new Map(), counts = new Map();
  for (const [, id, body] of numXml.matchAll(/<w:abstractNum\b[^>]*w:abstractNumId="(\d+)"[^>]*>([\s\S]*?)<\/w:abstractNum>/g))
    abs.set(id, [...body.matchAll(/<w:lvl\b[^>]*w:ilvl="(\d+)"[^>]*>([\s\S]*?)<\/w:lvl>/g)].reduce((l, [, i, x]) => { l[i] = { start: Number(one(x, "start") ?? 1), fmt: one(x, "numFmt") ?? "decimal", text: one(x, "lvlText") ?? "", style: one(x, "pStyle") }; return l; }, []));
  for (const [, id, body] of numXml.matchAll(/<w:num\b[^>]*w:numId="(\d+)"[^>]*>([\s\S]*?)<\/w:num>/g)) nums.set(id, one(body, "abstractNumId"));
  for (const [, id, body] of styleXml.matchAll(/<w:style\b[^>]*w:styleId="([^"]+)"[^>]*>([\s\S]*?)<\/w:style>/g)) styles.set(id, { num: one(body, "numId"), lvl: one(body, "ilvl"), base: one(body, "basedOn") });
  return (pPr) => {
    const own = /<w:numPr>([\s\S]*?)<\/w:numPr>/.exec(pPr)?.[1], style = one(pPr, "pStyle");
    let num = one(own, "numId"), lvl = one(own, "ilvl");
    for (let s = styles.get(style), k = 0; s && k < 10 && num === undefined; s = styles.get(s.base), k++) { num = s.num; lvl ??= s.lvl; }
    const levels = abs.get(nums.get(num));
    if (!levels) return "";
    const i = Number(lvl ?? Math.max(0, levels.findIndex((l) => l?.style === style))), L = levels[i];
    if (!L) return "";
    if (L.fmt === "bullet") return "- ";
    if (L.fmt === "none") return "";
    // Lists that share an abstract list carry on counting from one to the next, as Word does.
    const c = counts.get(nums.get(num)) ?? counts.set(nums.get(num), []).get(nums.get(num));
    c[i] = (c[i] ?? L.start - 1) + 1; c.length = i + 1;
    return `${L.text.replace(/%(\d)/g, (_, d) => { const l = levels[d - 1], n = c[d - 1] ?? l?.start ?? 1; return (NUM[l?.fmt] ?? String)(n); })} `;
  };
}
function docxLines(buf, part = "document") {
  let xml, num, styles;
  try {
    const files = unzip(buf), get = (n) => files.get(n)?.().toString("utf8");
    if (files.has("word/vbaProject.bin")) fail("macros");
    [xml, num, styles] = [part, "numbering", "styles"].map((n) => get(`word/${n}.xml`));
  } catch { xml = ""; }
  if (!xml) fail("This Word file could not be opened. Open it in Word, save it again as .docx (not .docm or .doc), and choose that one.");
  const mark = numbering(num, styles), out = [], open = [];
  // A text box is written twice in the file, and changes that were deleted or moved away are kept: read the live wording once.
  xml = xml.replace(/<mc:Fallback\b[\s\S]*?<\/mc:Fallback>/g, "").replace(/<w:(del|moveFrom)\b[^>]*[^/]>[\s\S]*?<\/w:\1>/g, "");
  for (const [m, pPr, t, tag] of xml.matchAll(/<w:pPr(?:\s[^>]*)?>([\s\S]*?)<\/w:pPr>|<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:(p|tab|br|cr)(?:\s[^>]*)?\/?>|<\/w:p>/g)) {
    if (m === "</w:p>") out.push(open.pop() ?? "");
    else if (tag === "p") { if (!m.endsWith("/>")) open.push(""); }
    else if (open.length) open[open.length - 1] += pPr !== undefined ? mark(pPr) : t !== undefined ? unxml(t) : tag === "tab" ? " " : "\n";
  }
  return out.join("\n");
}

// Every word in a Word file, text boxes included, page headers first: some providers put the form's title only there.
export const docxText = (buf) => [...[...unzip(buf).keys()].map((n) => /^word\/(header\d*)\.xml$/.exec(n)?.[1]).filter(Boolean), "document"].map((p) => docxLines(buf, p)).join("\n");

// The file an admin chose → its wording. Throws a plain message when it can't be used.
export function readBlank(spec, name, buf) {
  if (!buf.length) fail("Choose the blank form first.");
  if (buf.length > MAX_BLANK) fail("That file is over 5 MB. Save the form on its own, without big pictures.");
  const docx = /\.docx$/i.test(name), txt = /\.txt$/i.test(name);
  if (!docx && !txt) fail("Choose a Word file (.docx) or a text file (.txt).");
  if (docx && buf.readUInt32LE(0) !== 0x04034b50) fail("This is not a Word file inside. Open it in Word and save it again as .docx.");
  const raw = docx ? docxLines(buf) : textFrom(buf);
  const text = raw.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").replace(/[\t\u00a0\u2000-\u200a\u202f]/g, " ").replace(/[\u0000-\u0008\u000b-\u001f\u007f\u00ad\u200b-\u200f\u2060]/g, "")
    .replace(/[\u2010\u2011]/g, "-").replace(/[\uf000-\uf0ff]/g, "-").split("\n").map((l) => l.replace(/ {2,}/g, " ").trim()).filter(Boolean).join("\n");
  if (text.length < 40) fail("There is hardly any wording in this file. If it is a scan or a picture, it can't be used: choose the Word file.");
  if (text.length > MAX_TEXT) fail("That is far too long for one form. Check it is the right file.");
  const p = parseWording(spec, text);
  if ([...p.rows, ...p.checks].some((x) => x.i < 0)) fail("Some of the lines to confirm were not found. Each one should be its own line. Check it is the right form.");
  if (p.choices.some((x) => x.i < 0)) fail("The choices were not found. Check it is the right form.");
  return text;
}
// The wording points at a clause by its number, but the numbers were lost when it was copied. The form's own Word file keeps them.
export const lostClauses = (text) => { const n = new Set([...text.matchAll(/\bclauses? (\d+)/gi)].map((m) => m[1])); return [...n].some((x) => !new RegExp(`^${x}[. )]`, "m").test(text)); };
// For the admin's check before adding it: what will be filled in on the form, and what has no place on it (it goes at the end of the PDF).
export function readBack(spec, text) {
  const shown = fieldsOf(spec).filter((x) => x.label), v = Object.fromEntries(shown.map((x) => [x.key, x.options?.[0] ?? (x.type === "money" ? "1" : "x")]));
  const { left } = fillWording(spec, text, { v, rows: [], checks: [], choice: null }), missing = left.map(([l]) => l), p = parseWording(spec, text);
  return { found: shown.map((x) => x.label).filter((l) => !missing.includes(l)), missing, rows: p.rows.length, checks: p.checks.length, choices: p.choices.length };
}
