// A small PDF writer: headings, wrapped text and simple tables on A4 pages, in Helvetica. No library, no print window:
// the result downloads as a real .pdf file. shortcut: plain Latin text only (other characters become "?"); fine for figures and initials.
const W = 595, H = 842, M = 50, BOTTOM = 60;
const ASCII = { "–": "-", "—": "-", "·": "-", "’": "'", "‘": "'", "“": '"', "”": '"', "…": "...", "→": "->", "▲": "^", "▼": "v", "£": "£" };
const clean = (s) => String(s ?? "").replace(/[–—·’‘“”…→▲▼]/g, (c) => ASCII[c]).replace(/[^\x20-\x7e -ÿ]/g, "?");
const esc = (s) => clean(s).replace(/[\\()]/g, (c) => `\\${c}`);
// Width in points: Helvetica averages about half the font size per character.
const fits = (size, width) => Math.floor(width / (size * 0.52));
function wrap(text, size, width) {
  const out = [], max = fits(size, width);
  for (const para of clean(text).split("\n")) {
    let line = "";
    for (const word of para.split(/\s+/)) {
      if (!word) continue;
      if ((line ? `${line} ${word}` : word).length > max && line) { out.push(line); line = word; } else line = line ? `${line} ${word}` : word;
      while (line.length > max) { out.push(line.slice(0, max)); line = line.slice(max); }
    }
    out.push(line);
  }
  return out;
}

// blocks: { h1 }, { h2 }, { p, muted? }, { table: [[...head], ...rows], widths? }, { gap }.
export function makePdf(blocks, footer = "") {
  const pages = [];
  let ops = [], y = H - M;
  const page = () => { if (ops.length) pages.push(ops); ops = []; y = H - M; };
  const text = (s, x, size, bold = false, grey = false) => ops.push(`BT ${grey ? "0.4 0.4 0.4 rg" : "0 0 0 rg"} /F${bold ? 2 : 1} ${size} Tf ${x} ${y} Td (${esc(s)}) Tj ET`);
  const need = (h) => { if (y - h < BOTTOM) page(); };
  for (const b of blocks) {
    if (b.gap) { y -= b.gap; continue; }
    if (b.h1 != null) { need(30); text(b.h1, M, 18, true); y -= 26; continue; }
    if (b.h2 != null) { need(40); y -= 6; text(b.h2, M, 13, true); y -= 6; ops.push(`0.8 0.8 0.8 RG ${M} ${y} m ${W - M} ${y} l S`); y -= 14; continue; }
    if (b.p != null) { for (const l of wrap(b.p, 10, W - 2 * M)) { need(14); text(l, M, 10, false, b.muted); y -= 14; } y -= 4; continue; }
    if (b.table) {
      const [head, ...rows] = b.table, n = head.length, widths = b.widths ?? head.map(() => (W - 2 * M) / n);
      const row = (cells, bold) => {
        const lines = cells.map((c, i) => wrap(c, 9, widths[i] - 6)), h = Math.max(...lines.map((l) => l.length)) * 12 + 4;
        need(h);
        let x = M;
        lines.forEach((ls, i) => { ls.forEach((l, k) => { const yy = y; y -= k * 12; text(l, x, 9, bold); y = yy; }); x += widths[i]; });
        y -= h;
        ops.push(`0.9 0.9 0.9 RG ${M} ${y + 8} m ${W - M} ${y + 8} l S`);
      };
      row(head, true);
      for (const r of rows) { if (y - 16 < BOTTOM) { page(); row(head, true); } row(r, false); }
      y -= 6;
    }
  }
  page();
  // Objects: 1 catalog, 2 pages, 3 and 4 fonts, then a page and its content for each page.
  const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"];
  const kids = [];
  pages.forEach((p, i) => {
    const foot = `BT 0.4 0.4 0.4 rg /F1 8 Tf ${M} 30 Td (${esc(`${footer}${footer ? "  -  " : ""}Page ${i + 1} of ${pages.length}`)}) Tj ET`;
    const stream = [...p, foot].join("\n");
    objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Contents ${objs.length + 2} 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> >>`);
    kids.push(`${objs.length} 0 R`);
    objs.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  });
  objs[1] = `<< /Type /Pages /Kids [${kids.join(" ")}] /Count ${pages.length} >>`;
  let out = "%PDF-1.4\n";
  const at = objs.map((o, i) => { const pos = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return pos; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${at.map((p) => `${String(p).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Uint8Array.from(out, (c) => c.charCodeAt(0) & 0xff);
}

export function downloadPdf(name, blocks, footer) {
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([makePdf(blocks, footer)], { type: "application/pdf" })), download: `${clean(name).replace(/[\\/:*?"<>|]/g, "-")}.pdf` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// Any page or piece of HTML into PDF blocks: headings, tables, list items and paragraphs, skipping buttons and forms.
const SKIP = "button,input,select,textarea,script,style,svg,img,canvas,form,nav,.no-print,.reminder,.cta,.flow-bar,.flow-prog,.skip,.sum-slot,[hidden],[aria-hidden=true]";
const BLOCK = /^(DIV|P|H[1-6]|TABLE|UL|OL|LI|SECTION|ARTICLE|HEADER|FOOTER|DETAILS|SUMMARY|BLOCKQUOTE|DL|DT|DD|FIGURE|MAIN|ASIDE|PRE)$/;
const words = (el) => el.textContent.replace(/\s+/g, " ").trim();
export function htmlToBlocks(root) {
  const out = [];
  const walk = (el) => {
    if (el.matches?.(SKIP)) return;
    const tag = el.tagName, muted = el.classList?.contains("muted");
    if (tag === "H1") return out.push({ h1: words(el) });
    if (/^H[2-6]$/.test(tag)) return out.push({ h2: words(el) });
    if (tag === "TABLE") {
      const rows = [...el.querySelectorAll("tr")].map((tr) => [...tr.children].map(words)).filter((r) => r.length);
      if (rows.length) out.push({ table: rows.map((r) => [...r, ...Array(Math.max(0, rows[0].length - r.length)).fill("")].slice(0, rows[0].length)) });
      return;
    }
    if (tag === "LI") return words(el) && out.push({ p: `- ${words(el)}`, muted });
    if (![...el.children].some((c) => BLOCK.test(c.tagName) && !c.matches(SKIP))) {
      const clone = el.cloneNode(true); clone.querySelectorAll(SKIP).forEach((x) => x.remove());
      const t = words(clone);
      return t && out.push({ p: t, muted });
    }
    for (const c of el.children) walk(c);
  };
  walk(root);
  return out;
}
export const downloadHtmlPdf = (name, html, footer) => { const d = document.createElement("div"); d.innerHTML = html; downloadPdf(name, htmlToBlocks(d), footer); };
