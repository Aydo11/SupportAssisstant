// A small PDF writer: headings, wrapped text and simple tables on A4 pages, in Helvetica. No library, no print window:
// the result downloads as a real .pdf file. shortcut: plain Latin text only (other characters become "?"); fine for figures and initials.
const W = 595, H = 842, M = 50, BOTTOM = 60;
const ASCII = { "–": "-", "—": "-", "·": "-", "’": "'", "‘": "'", "“": '"', "”": '"', "…": "...", "→": "->", "▲": "^", "▼": "v", "£": "£" };
const clean = (s) => String(s ?? "").replace(/[–—·’‘“”…→▲▼]/g, (c) => ASCII[c]).replace(/[^\n\x20-\x7e -ÿ]/g, "?");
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

// blocks: { page } starts a new page; { mark: key } on any block records its page number in marks[key].
// blocks: { h1 }, { h2, band? }, { p, muted?, bold?, color?: [r,g,b], size? }, { table: [[...head], ...rows], widths? }, { gap }.
// A table cell is text, or { s, bold?, strike?, color?, size? } (strike draws a line through the words), or { box: true } (a tick box).
const rgb = (c) => (c ? `${c.join(" ")} rg` : null);
export function makePdf(blocks, footer = "", marks = {}) {
  const pages = [];
  let ops = [], y = H - M;
  const page = () => { if (ops.length) pages.push(ops); ops = []; y = H - M; };
  const text = (s, x, size, bold = false, grey = false, color = null) => ops.push(`BT ${rgb(color) ?? (grey ? "0.4 0.4 0.4 rg" : "0 0 0 rg")} /F${bold ? 2 : 1} ${size} Tf ${x} ${y} Td (${esc(s)}) Tj ET`);
  const need = (h) => { if (y - h < BOTTOM) page(); };
  for (const b of blocks) {
    if (b.page) { page(); continue; }
    if (b.mark) { need(60); marks[b.mark] = pages.length + 1; }
    if (b.gap) { y -= b.gap; continue; }
    if (b.h1 != null) { need(30); text(b.h1, M, 18, true); y -= 26; continue; }
    if (b.h2 != null && b.band) { need(46); y -= 6; ops.push(`0.12 0.23 0.37 rg ${M} ${y - 6} ${W - 2 * M} 20 re f`); text(b.h2, M + 6, 12, true, false, [1, 1, 1]); y -= 22; continue; }
    if (b.h2 != null) { need(40); y -= 6; text(b.h2, M, 13, true); y -= 6; ops.push(`0.8 0.8 0.8 RG ${M} ${y} m ${W - M} ${y} l S`); y -= 14; continue; }
    if (b.p != null) { const size = b.size ?? 10, lh = size * 1.4; for (const l of wrap(b.p, size, W - 2 * M)) { need(lh); text(l, M, size, !!b.bold, b.muted, b.color); y -= lh; } y -= 4; continue; }
    if (b.table) {
      const [head, ...rows] = b.table, n = head.length, widths = b.widths ?? head.map(() => (W - 2 * M) / n);
      const row = (cells, bold) => {
        const cs = cells.map((c) => (c && typeof c === "object" ? c : { s: c })), lines = cs.map((c, i) => (c.box ? [""] : wrap(c.s, c.size ?? 9, widths[i] - 6)));
        const h = Math.max(...lines.map((l, i) => l.length * ((cs[i].size ?? 9) + 3))) + 4;
        need(h);
        let x = M;
        lines.forEach((ls, i) => {
          const c = cs[i], size = c.size ?? 9, yy = y;
          if (c.box) ops.push(`0.3 0.3 0.3 RG ${x + 4} ${y - 1} 8 8 re S`);
          ls.forEach((l, k) => {
            y = yy - k * (size + 3);
            text(l, x, size, bold || c.bold, false, c.color);
            if (c.strike && l) ops.push(`${c.color ? `${c.color.join(" ")} RG` : "0 0 0 RG"} 0.8 w ${x} ${y + size * 0.3} m ${x + l.length * size * 0.45} ${y + size * 0.3} l S 1 w`);
          });
          y = yy; x += widths[i];
        });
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
