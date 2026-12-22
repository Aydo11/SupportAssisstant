// A small PDF writer: headings, wrapped text and simple tables on A4 pages, in Helvetica. No library, no print window:
// the result downloads as a real .pdf file. shortcut: plain Latin text only (other characters become "?"); fine for figures and initials.
// One house style for every export: a Pathway header with the title on each page, teal headings, shaded table heads,
// striped rows, Red/Amber/Green shown as coloured words, and a footer with page numbers. The same blocks also make a CSV.
const W = 595, H = 842, M = 48, TOP = H - 56, BOTTOM = 60;
// Colours (0-1 RGB). Print is always light, so these are fixed rather than the screen's colour scheme.
const C = { ink: [0.07, 0.08, 0.1], muted: [0.38, 0.41, 0.45], brand: [0.09, 0.44, 0.35], brandSoft: [0.89, 0.95, 0.93], deep: [0.04, 0.27, 0.2], old: [0.72, 0.77, 0.78], line: [0.85, 0.88, 0.9], stripe: [0.965, 0.975, 0.98],
  RED: [[0.64, 0.15, 0.16], [0.99, 0.92, 0.92]], AMBER: [[0.48, 0.3, 0], [0.99, 0.95, 0.87]], GREEN: [[0.08, 0.42, 0.22], [0.91, 0.96, 0.93]] };
const WHITE = [1, 1, 1];
const fill = (c) => `${c.join(" ")} rg`, stroke = (c) => `${c.join(" ")} RG`;
// A cell that starts with a RAG word ("RED", "Amber 13/20") gets that colour, so the meaning stays in the words too.
const ragOf = (s) => /^(red|amber|green)\b/i.exec(String(s ?? "").trim())?.[1].toUpperCase();
const ASCII = { "–": "-", "—": "-", "·": "-", "’": "'", "‘": "'", "“": '"', "”": '"', "…": "...", "→": "->", "▲": "^", "▼": "v", "£": "£" };
// A letter Helvetica here has no picture for: its plain form (Ł → L, š → s), else "?".
const PLAIN = { Ł: "L", ł: "l", Đ: "D", đ: "d", ı: "i", Œ: "OE", œ: "oe", "•": "-", "●": "-", "☐": "[ ]", "☑": "[X]", "☒": "[X]", "€": "EUR " };
const plain = (c) => PLAIN[c] ?? c.normalize("NFD").match(/^[\x20-\x7e]/)?.[0] ?? "?";
const clean = (s) => String(s ?? "").replace(/[–—·’‘“”…→▲▼]/g, (c) => ASCII[c]).normalize("NFC").replace(/[^\n\x20-\x7e -ÿ]/gu, plain);
// False when some letters would print as "?": a signed form must not lose what was typed.
export const canPrint = (s) => clean(s).split("?").length === String(s ?? "").split("?").length;
const esc = (s) => clean(s).replace(/[\\()]/g, (c) => `\\${c}`);
// Width in points: Helvetica averages about half the font size per character.
const fits = (size, width) => Math.floor(width / (size * 0.52));
function wrap(text, size, width) {
  // Capitals are about a third wider than small letters: counted so, or a line in capitals runs off the page.
  const out = [], max = fits(size, width), long = (s) => s.length + (s.match(/[A-Z]/g)?.length ?? 0) / 3;
  for (const para of clean(text).split("\n")) {
    let line = "";
    for (const word of para.split(/\s+/)) {
      if (!word) continue;
      if (long(line ? `${line} ${word}` : word) > max && line) { out.push(line); line = word; } else line = line ? `${line} ${word}` : word;
      while (long(line) > max) { const k = line.length > max ? max : Math.floor(max * 0.75); out.push(line.slice(0, k)); line = line.slice(k); }
    }
    out.push(line);
  }
  return out;
}

// keep: true on a label starts a new page when there is no room for the words after it.
// blocks: { page } starts a new page; { mark: key } on any block records its page number in marks[key].
// blocks: { h1 }, { h2, band? (true: brand fill; "soft": pale band with a brand edge) }, { p, muted?, bold?, color?: [r,g,b], size? }, { table: [[...head], ...rows], widths? }, { gap }.
// For a report someone outside reads (the council pack): { h1, cover: [line, ...] } a title panel across the first page; { tiles: [[figure, words], ...] } figures in boxes;
// { bars: [[name, before, now], ...], of } before and now side by side; { quote, from } someone's own words with where they come from;
// { fact: label, text } a label on the left and its words beside it; { visit: title, date, tag, good? } the top of one visit; { toc: [[words, mark key], ...] } contents with page numbers from marks (make it twice: the first run finds the pages).
// { img: JPEG bytes (Uint8Array), w, h (its pixels), width? (points, default 200) }: a picture, such as a signature. full: true makes it a page
// of its own, edge to edge, with no Pathway header or footer (a provider's own form).
// A table cell is text, or { s, bold?, strike?, color?, size? } (strike draws a line through the words), or { box: true } (a tick box).
const bytes = (u) => { let s = ""; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return s; };
const rgb = (c) => (c ? `${c.join(" ")} rg` : null);
export function makePdf(blocks, footer = "", marks = {}) {
  if (blocks.some((b) => b.toc) && !marks.found) makePdf(blocks, footer, Object.assign(marks, { found: true })); // a first run finds the pages for the contents
  const pages = [], title = blocks.find((b) => b.h1 != null)?.h1 ?? "";
  let ops = [], y = TOP;
  const page = () => { if (ops.length) pages.push(ops); ops = []; y = TOP; };
  const text = (s, x, size, bold = false, grey = false, color = null) => ops.push(`BT ${rgb(color) ?? fill(grey ? C.muted : C.ink)} /F${bold ? 2 : 1} ${size} Tf ${x} ${y} Td (${esc(s)}) Tj ET`);
  const need = (h) => { if (y - h < BOTTOM) page(); };
  const imgs = [];
  for (const b of blocks) {
    if (b.page) { page(); continue; }
    if (b.full) { page(); const pw = b.w > b.h ? H : W, ph = Math.round(pw * b.h / b.w); pages.push(Object.assign([`q ${pw} 0 0 ${ph} 0 0 cm /Im${imgs.length} Do Q`], { size: [pw, ph] })); imgs.push(b); continue; }
    if (b.img) { const dw = Math.min(b.width ?? 200, W - 2 * M), dh = dw * b.h / b.w; need(dh + 8); ops.push(`q ${dw} 0 0 ${dh} ${M} ${y - dh} cm /Im${imgs.length} Do Q`); imgs.push(b); y -= dh + 8; continue; }
    if (b.mark) { need(b.band ? 84 + (b.gap ?? 0) : 60); marks[b.mark] = pages.length + 1; }
    if (b.gap && b.h2 == null) { y -= b.gap; continue; }
    if (b.keep) need(56); // a label stays on the same page as the words under it
    if (b.cover) {
      const ls = wrap(b.h1.replace(": ", "\n"), 25, W - 2 * M), h = 74 + ls.length * 30 + b.cover.length * 17;
      ops.push(`${fill(C.deep)} 0 ${H - h} ${W} ${h} re f`, `${fill(C.brand)} 0 ${H - h - 5} ${W} 5 re f`); y = H - 58;
      for (const l of ls) { text(l, M, 25, true, false, WHITE); y -= 30; }
      y -= 2; for (const [k, l] of b.cover.entries()) { text(l, M, k ? 10 : 13, !k, false, k ? C.brandSoft : WHITE); y -= k ? 16 : 20; }
      y = H - h - 32; ops.cover = true; continue;
    }
    if (b.tiles) {
      const n = b.tiles.length, g = 10, w = (W - 2 * M - g * (n - 1)) / n, ws = b.tiles.map(([, t]) => wrap(t, 8.5, w - 18)), h = 40 + Math.max(...ws.map((l) => l.length)) * 11;
      need(h + 8); const top = y + 10;
      b.tiles.forEach(([v], i) => { const x = M + i * (w + g); ops.push(`${fill(C.brandSoft)} ${x} ${top - h} ${w} ${h} re f`, `${fill(C.brand)} ${x} ${top - 3} ${w} 3 re f`); y = top - 25; text(String(v), x + 9, String(v).length > 8 ? 13 : 19, true, false, C.brand); y = top - 39; for (const l of ws[i]) { text(l, x + 9, 8.5, false, true); y -= 11; } });
      y = top - h - 16; continue;
    }
    if (b.bars) {
      const of = b.of ?? 10, x = M + 150, w = W - M - x - 74;
      for (const [name, was, now] of b.bars) {
        need(34); const top = y; wrap(name, 10, 142).slice(0, 2).forEach((l, i) => { y = top - 2 - i * 12; text(l, M, 10, true); });
        for (const [i, [v, c, word]] of [[was, C.old, "At the start"], [now, C.brand, "Now"]].entries()) { const yy = top - i * 14; ops.push(`${fill(C.stripe)} ${x} ${yy - 2} ${w} 10 re f`, ...(v == null ? [] : [`${fill(c)} ${x} ${yy - 2} ${Math.round(w * Math.min(v, of) / of)} 10 re f`])); y = yy; text(v == null ? "Not recorded" : `${v}  ${word}`, x + w + 8, 8.5, !!i, !i); }
        y = top - 36;
      }
      continue;
    }
    if (b.quote != null) {
      const ls = wrap(`"${String(b.quote).replace(/^["“]|["”]$/g, "")}"`, 11, W - 2 * M - 26); let first = true;
      need(Math.min(ls.length, 8) * 15 + 20);
      for (const l of ls) { need(24); ops.push(`${fill(C.brandSoft)} ${M} ${y - 6} ${W - 2 * M} ${first ? 21 : 15.5} re f`, `${fill(C.brand)} ${M} ${y - 6} 3 ${first ? 21 : 15.5} re f`); text(l, M + 14, 11); y -= 15; first = false; }
      ops.push(`${fill(C.brandSoft)} ${M} ${y - 6} ${W - 2 * M} 15.5 re f`, `${fill(C.brand)} ${M} ${y - 6} 3 15.5 re f`); text(b.from, M + 14, 8.5, false, true); y -= 24; continue;
    }
    if (b.visit != null) {
      const ls = wrap(b.visit, 12.5, W - 2 * M - 24), h = 26 + ls.length * 16; need(h + 60); y -= 8; const top = y + 12, tag = clean(b.tag ?? ""), tw = tag.length * 4.6 + 16;
      ops.push(`${fill(C.brandSoft)} ${M} ${top - h} ${W - 2 * M} ${h} re f`, `${fill(C.brand)} ${M} ${top - h} 4 ${h} re f`);
      y = top - 15; text(b.date, M + 14, 9, true, false, C.brand);
      if (tag) { const [ink, bg] = b.good ? C.GREEN : C.AMBER; ops.push(`${fill(b.good ? WHITE : bg)} ${W - M - tw - 8} ${y - 4} ${tw} 14 re f`); text(tag, W - M - tw, 8, true, false, ink); }
      y -= 17; for (const l of ls) { text(l, M + 14, 12.5, true); y -= 16; } y = top - h - 14; continue;
    }
    if (b.fact) {
      const ls = wrap(b.text, 9.5, W - 2 * M - 146); need(Math.min(ls.length, 3) * 13 + 4); let lab = wrap(b.fact, 9, 118);
      if (lab.length > ls.length) ls.push(...Array(lab.length - ls.length).fill(""));
      ls.forEach((l, i) => { if (y - 13 < BOTTOM) { page(); lab = []; } if (lab[i]) text(lab[i], M + 14, 9, true, false, C.brand); text(l, M + 140, 9.5); y -= 13; });
      y -= 5; continue;
    }
    if (b.toc) { b.toc.forEach(([t, key], i) => { need(20); text(String(i + 1), M, 10, true, false, C.brand); text(t, M + 20, 10); text(String(marks[key] ?? ""), W - M - 16, 10, true); y -= 7; ops.push(`${stroke(C.line)} 0.5 w ${M} ${y} m ${W - M} ${y} l S 1 w`); y -= 14; }); y -= 4; continue; }
    if (b.h1 != null) { for (const l of wrap(b.h1, 19, W - 2 * M)) { need(30); text(l, M, 19, true); y -= 23; } ops.push(`${fill(C.brand)} ${M} ${y + 11} 44 2.5 re f`); y -= 5; continue; }
    if (b.h2 != null && b.band) { const soft = b.band === "soft"; need(soft ? 70 : 84 + (b.gap ?? 0)); y -= 6 + (b.gap ?? 0); ops.push(`${fill(soft ? C.brandSoft : C.brand)} ${M} ${y - 6} ${W - 2 * M} 21 re f`, ...(soft ? [`${fill(C.brand)} ${M} ${y - 6} 3 21 re f`] : [])); text(b.h2, M + 8, 12, true, false, soft ? C.brand : [1, 1, 1]); y -= soft ? 24 : 22; continue; }
    if (b.h2 != null) { need(40); y -= 6; text(b.h2, M, 12.5, true, false, C.brand); y -= 6; ops.push(`${stroke(C.line)} 0.8 w ${M} ${y} m ${W - M} ${y} l S 1 w`); y -= 14; continue; }
    if (b.p != null) { const size = b.size ?? 10, lh = size * 1.4; for (const l of wrap(b.p, size, W - 2 * M)) { need(lh); text(l, M, size, !!b.bold, b.muted, b.color); y -= lh; } y -= 4; continue; }
    if (b.table) {
      const [head, ...rows] = b.table, n = head.length, widths = b.widths ?? head.map(() => (W - 2 * M) / n);
      let stripe = 0;
      const row = (cells, bold) => {
        const cs = cells.map((c) => (c && typeof c === "object" ? c : { s: c })), lines = cs.map((c, i) => (c.box ? [""] : wrap(c.s, c.size ?? 9, widths[i] - 10)));
        const h = Math.max(...lines.map((l, i) => l.length * ((cs[i].size ?? 9) + 3))) + 4;
        need(h + 4);
        // The row's background first: the head shaded in brand, every other row striped.
        if (bold) { stripe = 0; ops.push(`${fill(C.brandSoft)} ${M} ${y - h + 8} ${W - 2 * M} ${h + 4} re f`); }
        else if (stripe++ % 2) ops.push(`${fill(C.stripe)} ${M} ${y - h + 8} ${W - 2 * M} ${h + 4} re f`);
        let x = M;
        lines.forEach((ls, i) => {
          const c = cs[i], size = c.size ?? 9, yy = y, rag = !bold && !c.color && ragOf(c.s);
          if (c.box) ops.push(`0.3 0.3 0.3 RG ${x + 4} ${y - 1} 8 8 re S`);
          if (rag && ls[0]) ops.push(`${fill(C[rag][1])} ${x + 2} ${y - 3} ${Math.min(widths[i] - 6, ls[0].length * size * 0.55 + 8)} ${size + 5} re f`);
          ls.forEach((l, k) => {
            y = yy - k * (size + 3);
            text(l, x + 5, size, bold || c.bold || !!rag, false, c.color ?? (rag ? C[rag][0] : bold ? C.brand : null));
            if (c.strike && l) ops.push(`${c.color ? `${c.color.join(" ")} RG` : "0 0 0 RG"} 0.8 w ${x} ${y + size * 0.3} m ${x + l.length * size * 0.45} ${y + size * 0.3} l S 1 w`);
          });
          y = yy; x += widths[i];
        });
        y -= h;
        ops.push(`${stroke(C.line)} 0.5 w ${M} ${y + 8} m ${W - M} ${y + 8} l S 1 w`);
      };
      need(46); // the head goes with its first row
      row(head, true);
      for (const r of rows) { if (y - 16 < BOTTOM) { page(); row(head, true); } row(r, false); }
      y -= 6;
    }
  }
  page();
  // Objects: 1 catalog, 2 pages, 3 and 4 fonts, then a page and its content for each page.
  const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"];
  // Pictures next (objects 5 on), as JPEG (DCTDecode). The PDF is built as one byte per character.
  for (const b of imgs) objs.push(`<< /Type /XObject /Subtype /Image /Width ${b.w} /Height ${b.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${b.img.length} >>\nstream\n${bytes(b.img)}\nendstream`);
  const xobj = imgs.length ? ` /XObject << ${imgs.map((_, k) => `/Im${k} ${k + 5} 0 R`).join(" ")} >>` : "";
  const kids = [];
  pages.forEach((p, i) => {
    // Header: a brand strip, "Pathway" and the title on every page. Footer: a rule, the footer words, page x of y on the right.
    const right = (s, size, yy, c) => `BT ${fill(c)} /F1 ${size} Tf ${W - M - clean(s).length * size * 0.5} ${yy} Td (${esc(s)}) Tj ET`;
    const t = clean(title).length > 70 ? `${clean(title).slice(0, 69)}...` : title, pg = `Page ${i + 1} of ${pages.length}`;
    const head = [`${fill(C.brand)} 0 ${H - 6} ${W} 6 re f`, `BT ${fill(C.brand)} /F2 10 Tf ${M} ${H - 24} Td (Pathway) Tj ET`, ...(i && t ? [right(t, 8, H - 24, C.muted)] : []),
      `${stroke(C.line)} 0.5 w ${M} ${H - 32} m ${W - M} ${H - 32} l S 1 w`];
    const foot = [`${stroke(C.line)} 0.5 w ${M} 46 m ${W - M} 46 l S 1 w`, `BT ${fill(C.muted)} /F1 8 Tf ${M} 32 Td (${esc(footer)}) Tj ET`, right(pg, 8, 32, C.muted)];
    const [pw, ph] = p.size ?? [W, H], stream = [...(p.size || p.cover ? [] : head), ...p, ...(p.size ? [] : foot)].join("\n");
    objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Contents ${objs.length + 2} 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >>${xobj} >> >>`);
    kids.push(`${objs.length} 0 R`);
    objs.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  });
  objs[1] = `<< /Type /Pages /Kids [${kids.join(" ")}] /Count ${pages.length} >>`;
  let out = "%PDF-1.4\n";
  const at = objs.map((o, i) => { const pos = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return pos; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${at.map((p) => `${String(p).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  const done = new Uint8Array(out.length);
  for (let i = 0; i < out.length; i++) done[i] = out.charCodeAt(i) & 0xff;
  return done;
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

// ---------- The same blocks as a CSV, for Excel: tables keep their columns; titles, headings and lines get a row each ----------
const csvCell = (v) => {
  const s = String(v && typeof v === "object" ? (v.box ? "" : v.s ?? "") : v ?? "").replace(/\s+/g, " ").trim();
  return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; // a leading = + - @ would run as a formula in Excel
};
export function blocksToCsv(blocks) {
  const rows = [];
  for (const b of blocks) {
    if (b.h1 != null) rows.push([b.h1]);
    else if (b.h2 != null) rows.push([], [b.h2]);
    else if (b.p != null) rows.push([String(b.p).replace(/^- /, "")]);
    else if (b.table) rows.push([], ...b.table);
  }
  return rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
}
export function downloadCsv(name, blocks) {
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob(["\ufeff" + blocksToCsv(blocks)], { type: "text/csv;charset=utf-8" })), download: `${String(name).replace(/[\\/:*?"<>|]/g, "-")}.csv` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
// Either download from one set of blocks: format "csv" or "pdf".
export const exportBlocks = (format, name, blocks, footer) => (format === "csv" ? downloadCsv(name, blocks) : downloadPdf(name, blocks, footer));
export const downloadHtmlCsv = (name, html) => { const d = document.createElement("div"); d.innerHTML = html; downloadCsv(name, htmlToBlocks(d)); };
