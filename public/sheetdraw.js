// Draws the two sheets a resident keeps (supportsheet.js) as A4 pages, and puts the pages in a PDF.
// They are drawn as pictures, with the device's own fonts, so any language prints right and the page on screen is the page on paper.
// Every shape takes a box (x, width), so a right-to-left language mirrors the whole page in one place (at).
// Nothing is told by colour alone: full bars are dark and empty ones white, and states are written in words, so it prints in black and white.
import { JOURNEY, MARKS } from "./supportsheet.js";

export const PAGE = { w: 794, h: 1123 }; // A4 at 96 dots an inch
const M = 32, IN = PAGE.w - 2 * M, FONT = `system-ui, "Segoe UI", Roboto, "Noto Sans", Arial, sans-serif`;
const C = { ink: "#15202b", soft: "#4a5663", line: "#8a96a3", pale: "#eef3f6", band: "#123c4a", bandSoft: "#cfe3ea", white: "#fff", brand: "#0f6b57", brandSoft: "#e2f3ee" };
const CARD = { well: ["#5b3f98", "#f0ebfa"], money: ["#17693f", "#e6f5ec"], skills: ["#9a4a06", "#fdeedd"], health: ["#a02945", "#fdeaee"], work: ["#1b5596", "#e6f0fb"], habits: ["#705500", "#fbf3d6"] };
export const ON_PAGE = 5, MAX_PAGES = 2; // goals on a page, and pages. A page with fewer than 3 goals has blank ones to write in together

// The languages this can write dates in, by the name on the file. Any other language keeps the English dates.
const LOCALE = { albanian: "sq", amharic: "am", arabic: "ar", bengali: "bn", bulgarian: "bg", burmese: "my", cantonese: "zh-HK", chinese: "zh", croatian: "hr", czech: "cs", dari: "fa-AF", dutch: "nl", farsi: "fa", french: "fr", german: "de", greek: "el", gujarati: "gu", hebrew: "he", hindi: "hi", hungarian: "hu", italian: "it", kurdish: "ckb", latvian: "lv", lithuanian: "lt", malayalam: "ml", mandarin: "zh", nepali: "ne", pashto: "ps", persian: "fa", polish: "pl", portuguese: "pt", punjabi: "pa", romanian: "ro", russian: "ru", serbian: "sr", sinhala: "si", slovak: "sk", somali: "so", sorani: "ckb", spanish: "es", swahili: "sw", tamil: "ta", thai: "th", tigrinya: "ti", turkish: "tr", ukrainian: "uk", urdu: "ur", vietnamese: "vi" };
export const localeOf = (language) => /kurmanji|badini/i.test(language ?? "") ? "ku" : String(language ?? "").toLowerCase().split(/[^a-z]+/).toReversed().map((w) => LOCALE[w]).find(Boolean) ?? "en-GB";
export const isRtl = (language) => /^(?:ar|ckb|fa|he|ps|ur)\b/.test(localeOf(language));
const RTL_LETTER = /[\u0590-\u08ff\ufb1d-\ufefc]/;
const dateIn = (iso, loc) => (iso ? new Date(`${iso}T12:00:00Z`).toLocaleDateString(loc, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC", calendar: "gregory" }) : "");

// opts: { canvas(w, h), icon(name) → svg text, scale, language (the page's language, "" for English), tr: Map(English line → translated) }.
// Returns { pages: [canvas], areas: [{ page, path, x, y, w, h }], words: [every line to translate], cut: [lines that did not fit] }.
export function drawSheet(x, { canvas, icon, scale = 2.5, language = "", tr = null }) {
  const out = { pages: [], areas: [], words: [], cut: [] }, rtl = !!tr && isRtl(language), loc = tr ? localeOf(language) : "en-GB";
  let g = null;
  const T = (s) => { const t = String(s ?? ""); if (!/\p{L}/u.test(t)) return t; if (!out.words.includes(t)) out.words.push(t); return tr?.get(t) ?? t; };
  const at = (x0, w) => (rtl ? PAGE.w - x0 - w : x0), date = (iso) => dateIn(iso, loc);
  const page = () => { const c = canvas(PAGE.w * scale, PAGE.h * scale); g = c.getContext("2d"); g.scale(scale, scale); g.fillStyle = C.white; g.fillRect(0, 0, PAGE.w, PAGE.h); g.textBaseline = "alphabetic"; g.lineCap = g.lineJoin = "round"; g.direction = rtl ? "rtl" : "ltr"; out.pages.push(c); };
  const mark = (path, x0, y, w, h) => out.areas.push({ page: out.pages.length - 1, path, x: at(x0, w), y, w, h });

  // ---- Shapes
  const box = (x0, y, w, h, { fill = "", stroke = "", r = 10, lw = 1.2, dash = [] } = {}) => { g.beginPath(); g.roundRect(at(x0, w), y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.setLineDash(dash); g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); g.setLineDash([]); } };
  const rule = (x0, y, w, { dash = [], color = C.line, lw = 1.2 } = {}) => { g.beginPath(); g.setLineDash(dash); g.strokeStyle = color; g.lineWidth = lw; g.moveTo(at(x0, w), y); g.lineTo(at(x0, w) + w, y); g.stroke(); g.setLineDash([]); };
  const blank = (x0, y, w) => rule(x0, y, w, { dash: [1.5, 4], lw: 1.5 }); // a line to write on
  const disc = (cx, cy, r, { fill = "", stroke = "", lw = 2 } = {}) => { g.beginPath(); g.arc(rtl ? PAGE.w - cx : cx, cy, r, 0, 7); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); } };
  const shape = (cx, cy, pts, { fill = "", stroke = "", lw = 2, close = false } = {}) => { const mx = rtl ? PAGE.w - cx : cx; g.beginPath(); pts.forEach(([a, b], i) => g[i ? "lineTo" : "moveTo"](mx + a, cy + b)); if (close) g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); } };
  const tick = (cx, cy, s, color) => shape(cx, cy, [[-s * 0.45, 0], [-s * 0.1, s * 0.38], [s * 0.5, -s * 0.38]], { stroke: color, lw: Math.max(1.8, s / 5) });
  const star = (cx, cy, r, on) => shape(cx, cy, Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.45 : r; return [q * Math.cos(a), q * Math.sin(a)]; }), { fill: on ? "#8a5a00" : C.white, stroke: on ? "#8a5a00" : C.line, lw: 1.5, close: true });
  // The app's own line icons (shell.js), drawn from their SVG.
  const pic = (name, x0, y, size, color) => {
    const svg = icon(name), n = (s, k) => Number(s.match(new RegExp(`\\b${k}="([\\d.]+)"`))?.[1] ?? 0);
    g.save(); g.translate(at(x0, size), y); g.scale(size / 24, size / 24); g.strokeStyle = color; g.lineWidth = 2;
    for (const [el, tag] of svg.matchAll(/<(path|circle|rect)\b[^>]*>/g)) {
      if (tag === "path") { g.stroke(new Path2D(el.match(/\bd="([^"]+)"/)[1])); continue; }
      g.beginPath();
      if (tag === "circle") g.arc(n(el, "cx"), n(el, "cy"), n(el, "r"), 0, 7); else g.roundRect(n(el, "x"), n(el, "y"), n(el, "width"), n(el, "height"), n(el, "rx"));
      g.stroke();
    }
    g.restore();
  };

  // ---- Words: wrapped to the box, made smaller until they fit. A line that still does not fit ends in "…" and is reported (cut).
  const font = (size, bold, italic) => { g.font = `${italic ? "italic " : ""}${bold ? 700 : 400} ${size}px ${FONT}`; };
  const wrap = (t, w) => {
    const rows = []; let row = "";
    for (let word of t.split(/\s+/).filter(Boolean)) {
      if (g.measureText(row ? `${row} ${word}` : word).width <= w) { row = row ? `${row} ${word}` : word; continue; }
      if (row) rows.push(row);
      while (g.measureText(word).width > w && [...word].length > 1) { let n = [...word].length; while (n > 1 && g.measureText([...word].slice(0, n).join("")).width > w) n--; rows.push([...word].slice(0, n).join("")); word = [...word].slice(n).join(""); }
      row = word;
    }
    return row ? [...rows, row] : rows;
  };
  // y is the top of the box. Returns the height used. raw: already in its language (a name, a date, their own words).
  const text = (s, x0, y, w, { size = 13, min = 9.5, lines = 1, bold = false, italic = false, color = C.ink, align = "start", raw = false, lead = 1.25 } = {}) => {
    const t = raw ? String(s ?? "") : T(s); let z = size, rows;
    if (!t) return 0;
    for (;; z -= 0.5) { font(z, bold, italic); rows = wrap(t, w); const broken = t.split(/\s+/).some((k) => g.measureText(k).width > w); if ((rows.length <= lines && !broken) || z <= min) break; }
    if (rows.length > lines) { rows = rows.slice(0, lines); let last = rows[lines - 1]; while (last && g.measureText(`${last}…`).width > w) last = last.slice(0, -1); rows[lines - 1] = `${last.trimEnd()}…`; out.cut.push(t); }
    g.fillStyle = color; g.textAlign = align === "center" ? "center" : rtl ? "right" : "left";
    const left = at(x0, w), tx = align === "center" ? left + w / 2 : rtl ? left + w : left;
    // On a right-to-left page, a line in Latin letters and any phone number still read left to right, or "0121 496" prints as "496 0121".
    rows.forEach((l, i) => { if (rtl) g.direction = RTL_LETTER.test(l) ? "rtl" : "ltr"; g.fillText(rtl ? l.replace(/\+?\d[\d ]{6,}\d/g, "\u2066$&\u2069") : l, tx, y + z * (0.95 + i * lead)); });
    return rows.length * z * lead;
  };
  const wide = (s, size, bold, raw = false) => { font(size, bold); return g.measureText(raw ? s : T(s)).width; };
  const heading = (s, x0, y, w, o = {}) => text(s, x0, y, w, { size: 17, min: 12, bold: true, color: C.band, ...o });
  // A pill with words in it, x0 at its start (or its middle). Returns its width.
  const pill = (s, x0, y, { fill, color = C.white, stroke = "", size = 11.5, done = false, mid = false, max = 150 } = {}) => { const w = Math.min(max, wide(s, size, true) + 18 + (done ? 14 : 0)), sx = mid ? Math.min(Math.max(M, x0 - w / 2), M + IN - w) : x0; box(sx, y, w, size + 7, { fill, stroke, r: 9 }); if (done) tick(sx + 13, y + (size + 7) / 2, 10, color); text(s, sx + 9 + (done ? 14 : 0), y + 3, w - 18 - (done ? 14 : 0), { size, min: 7, bold: true, color }); return w; };
  // A battery of 5 bars: full bars are dark, empty ones are white with a thin edge.
  const cell = (x0, y, w, h, n, color) => { box(x0, y, w, h, { fill: C.white, stroke: C.ink, r: 4, lw: 1.6 }); box(x0 + w + 1, y + h * 0.3, Math.max(3, h * 0.14), h * 0.4, { fill: C.ink, r: 1 }); const b = (w - 5) / 5; for (let i = 0; i < 5; i++) box(x0 + 3 + i * b, y + 3, b - 1.5, h - 6, i < n ? { fill: color, r: 1.5 } : { stroke: "#b5bec7", r: 1.5, lw: 0.8 }); };

  // ---- Parts on both sheets
  const top = (title) => {
    g.fillStyle = C.band; g.fillRect(0, 0, PAGE.w, 108);
    text(title, M, 12, 430, { size: 30, min: 16, bold: true, color: C.white });
    text(x.provider, M + 440, 22, IN - 440, { size: 17, min: 10, lines: 1, bold: true, color: C.bandSoft, raw: true });
    const cols = [["Name", x.name, 0.27], ["Date", date(x.date), 0.16], ["Language", x.language || "English", 0.16], ["Support worker", x.worker, 0.23], ["Next review", date(x.review), 0.18]];
    let px = M;
    for (const [label, value, share] of cols) { const w = IN * share - 12; text(label, px, 57, w, { size: 11.5, min: 7.5, color: C.bandSoft }); if (value) text(value, px, 72, w, { size: 15, min: 9, lines: 2, bold: true, color: C.white, raw: label !== "Language", lead: 1.12 }); else rule(px, 92, w, { color: C.bandSoft }); px += IN * share; }
  };
  const foot = (y, n = 0, of = 1) => {
    text("You can ask to see your full support plan and risk assessment. You can ask for this sheet in another language, or for someone to read it with you.", M, y, IN, { size: 12, min: 9, lines: 2, color: C.soft });
    const w = (IN - 24) / 2;
    [["My signature and the date", M], ["Support worker's signature and the date", M + w + 24]].forEach(([s, px]) => { rule(px, 1092, w, { color: C.ink }); text(s, px, 1095, w, { size: 11, min: 8, color: C.soft }); });
    text("Prototype: fictional residents only.", M, 1109, 400, { size: 8.5, min: 7, color: C.soft, raw: true });
    if (tr) text("Translated by AI, not checked. The English page is the checked copy.", M + 250, 1109, 400, { size: 8.5, min: 7, color: C.soft, raw: true });
    if (of > 1) text(`${n + 1} / ${of}`, M + IN - 40, 1109, 40, { size: 8.5, color: C.soft, raw: true });
  };
  const help = (y) => {
    box(M, y, IN, 46, { fill: C.brandSoft, stroke: C.brand }); pic("phone", M + 10, y + 12, 22, C.brand); text("Need help?", M + 40, y + 14, 92, { size: 16, min: 9, bold: true, color: C.brand });
    [["Support worker", x.phone, "phone", 200, x.worker], ["Office", x.office, "office", 180, ""], ["Emergency", "999", "", 130, ""]].reduce((px, [label, tel, path, w, name]) => {
      text(label, px, y + 6, w - 12, { size: 11.5, min: 8, color: C.soft });
      if (tel) text(tel, px, y + 21, w - 12, { size: 16, min: 9, bold: true, raw: true }); else blank(px, y + 38, w - 24);
      if (path) mark(path, px - 4, y + 2, w - 4, 42);
      return px + w + 10;
    }, M + 142);
  };

  // ---- Sheet 1
  const summary = () => {
    page(); top("My Support Summary");
    heading("My journey", M, 109, 300);
    const sw = IN / 5, mid = (i) => M + sw * (i + 0.5);
    rule(mid(0), 169, sw * 4, { dash: [6, 6], color: C.brand, lw: 2.5 });
    JOURNEY.forEach((name, i) => {
      const here = i === x.step, done = i < x.step;
      disc(mid(i), 169, here ? 17 : 14, { fill: here ? C.band : done ? C.brand : C.white, stroke: here ? C.band : done ? C.brand : C.line });
      if (done) tick(mid(i), 169, 14, C.white); else text(String(i + 1), mid(i) - 14, 161, 28, { size: 15, bold: true, align: "center", color: here ? C.white : C.soft, raw: true });
      if (here) pill("You are here", mid(i), 130, { fill: C.band, mid: true });
      text(name, mid(i) - sw / 2 + 4, 189, sw - 8, { size: 13, min: 8.5, lines: 2, bold: here, align: "center", color: here ? C.band : C.ink, lead: 1.1 });
    });
    mark("step", M, 128, IN, 88);

    const hw = heading("How I am doing", M, 221, 220) && Math.min(220, wide("How I am doing", 17, true));
    text("Full battery = you can do this well on your own.", M + hw + 16, 224, IN - hw - 16, { size: 13, min: 9, color: C.soft });
    x.cards.map((c, i) => [c, i]).filter(([c]) => !c.hide).forEach(([c, i], n) => {
      const w = (IN - 10) / 2, px = M + (n % 2) * (w + 10), y = 245 + Math.floor(n / 2) * 77, [ink, tint] = CARD[c.key];
      box(px, y, w, 71, { fill: tint, stroke: ink }); disc(px + 26, y + 26, 17, { fill: ink }); pic(c.icon, px + 15, y + 15, 22, C.white);
      const tw = w - 52 - (c.now ? 116 : 12);
      text(c.label, px + 52, y + 7, tw, { size: 15.5, min: 9, bold: true, color: ink });
      text(c.line, px + 52, y + 27, tw, { size: 12.5, min: 9, lines: 3, lead: 1.12 }); mark(`cards.${i}.line`, px, y, w - (c.now ? 112 : 0), 71);
      if (!c.now) return;
      text("Now", px + w - 106, y + 5, 96, { size: 11, min: 7, bold: true }); cell(px + w - 106, y + 19, 90, 20, c.now, ink); mark(`cards.${i}.now`, px + w - 110, y, 110, 71);
      if (c.then) { text("When you moved in", px + w - 106, y + 42, 100, { size: 9.5, min: 6.5 }); cell(px + w - 106, y + 56, 44, 11, c.then, C.soft); }
    });

    heading("My support, every 3 months", M, 479, IN);
    x.quarters.forEach((q, i) => {
      const w = (IN - 24) / 4, px = M + i * (w + 8), y = 502, now = q.state === "Now", tw = w - 16;
      box(px, y, w, 158, { fill: now ? C.brandSoft : C.white, stroke: now ? C.brand : C.line, lw: now ? 2.5 : 1.2, dash: q.state === "Coming up" ? [5, 4] : [] });
      pill(q.state, px + 8, y + 7, now ? { fill: C.band, max: tw } : q.state === "Done" ? { fill: C.brand, done: true, max: tw } : { fill: C.white, stroke: C.soft, color: C.soft, max: tw });
      text(`${date(q.start)} – ${date(q.end)}`, px + 8, y + 30, tw, { size: 11.5, min: 8, raw: true, color: C.soft });
      if (q.state === "Coming up") return;
      const m = `${T("Meetings")}: ${q.meet}`, c = `${T("Calls")}: ${q.calls}`;
      let ry = y + 50 + text(`${m} · ${c}`, px + 8, y + 46, tw, { size: 13, min: 9, lines: 2, bold: true, raw: true, lead: 1.1 });
      q.results.forEach((t, k) => { tick(px + 14, ry + 7, 10, C.brand); const h = text(t, px + 24, ry, tw - 16, { size: 12, min: 9, lines: 2, lead: 1.12 }); mark(`quarters.${i}.results.${k}`, px + 4, ry - 2, w - 8, 29); ry += Math.max(18, h + 4); });
    });

    const bw = (IN - 10) / 2, by = 668, bx = M + bw + 10;
    box(M, by, bw, 148, { stroke: C.line }); heading("Goals with a real result", M + 12, by + 8, bw - 100, { size: 15 });
    if (x.goals.total) text(`${x.goals.done} of ${x.goals.total}`, M + bw - 82, by + 7, 70, { size: 17, min: 9, bold: true });
    else text("No goals yet.", M + 12, by + 34, bw - 24, { size: 13, color: C.soft });
    if (x.goals.total <= 12) for (let i = 0; i < x.goals.total; i++) star(M + 24 + i * 27, by + 44, 11, i < x.goals.done);
    rule(M + 12, by + 64, bw - 24, { color: "#c9d1d8", lw: 1 });
    heading("How do you feel about your support?", M + 12, by + 70, bw - 24, { size: 14, min: 9 });
    text("Circle a face.", M + 12, by + 98, 62, { size: 11, min: 8, lines: 2, color: C.soft });
    [["Great", -7, 1], ["Good", -3, 0], ["Not sure", 0, 0], ["Not good", 6, 0]].forEach(([s, bend, open], i) => {
      const cx = M + 104 + i * 66, cy = by + 103;
      disc(cx, cy, 13, { stroke: C.ink, lw: 1.6, fill: C.white }); disc(cx - 4.5, cy - 3.5, 1.6, { fill: C.ink }); disc(cx + 4.5, cy - 3.5, 1.6, { fill: C.ink });
      shape(cx, cy + 5, Array.from({ length: 9 }, (_, k) => { const u = (k - 4) / 4; return [u * 6, (u * u - 0.5) * bend * 0.8]; }), { stroke: C.ink, lw: 1.6, close: !!open });
      text(s, cx - 32, cy + 15, 64, { size: 10, min: 7, align: "center" });
    });
    blank(M + 12, by + 141, bw - 24);
    box(bx, by, bw, 148, { fill: C.pale, stroke: C.line }); pic("shield", bx + 10, by + 8, 20, C.brand); heading("Staying safe and well", bx + 36, by + 9, bw - 46, { size: 15 });
    x.safe.forEach((t, i) => { disc(bx + 19, by + 46 + i * 37, 3.5, { fill: C.brand }); text(t, bx + 32, by + 37 + i * 37, bw - 42, { size: 13, min: 9, lines: 2, lead: 1.15 }); mark(`safe.${i}`, bx + 4, by + 34 + i * 37, bw - 8, 35); });

    heading("My next steps", M, 822, IN);
    const cols = [["What", 400], ["Who", 146], ["By when", 116], ["Done", 68]], ty = 845;
    box(M, ty, IN, 18, { fill: C.band, r: 4 }); cols.reduce((px, [s, w]) => { text(s, px + 8, ty + 2, w - 12, { size: 12, min: 8, bold: true, color: C.white }); return px + w; }, M);
    for (let i = 0; i < 4; i++) {
      const s = x.steps[i], y = ty + 18 + i * 28.5; rule(M, y + 28.5, IN, { color: "#b5bec7", lw: 1 });
      if (s) { text(s.what, M + 8, y + (wide(s.what, 13, false) > 385 ? 1 : 7), 385, { size: 13, min: 9.5, lines: 2, lead: 1.08 }); if (s.who) text(s.who, M + 408, y + 7, 134, { size: 13, min: 8, raw: true }); if (s.due) text(date(s.due), M + 554, y + 7, 106, { size: 13, min: 8, raw: true }); mark(`steps.${i}.what`, M, y, 400, 28); mark(`steps.${i}.who`, M + 402, y, 140, 28); mark(`steps.${i}.due`, M + 548, y, 112, 28); }
      box(M + 686, y + 5, 18, 18, { fill: C.white, stroke: C.ink, r: 4, lw: 1.6 });
    }
    help(984); foot(1036);
  };

  // ---- Sheet 2
  const goals = () => {
    const show = x.goals.slice(0, ON_PAGE * MAX_PAGES), of = Math.max(1, Math.ceil(show.length / ON_PAGE)), more = x.goals.length - show.length;
    for (let p = 0; p < of; p++) {
      page(); top("My Goals");
      const list = show.slice(p * ON_PAGE, (p + 1) * ON_PAGE), rows = [...list, ...Array(p ? 0 : Math.max(0, 3 - list.length)).fill(null)]; let y = 118;
      if (!p && x.said) { box(M, y, IN, 50, { fill: C.brandSoft, stroke: C.brand }); text("In my own words", M + 12, y + 5, 200, { size: 11.5, color: C.soft }); text(`“${x.said}”`, M + 12, y + 20, IN - 24, { size: 17, min: 10, lines: 2, italic: true, bold: true, raw: true, lead: 1.1 }); mark("said", M, y, IN, 50); y += 58; }
      const end = more && p === of - 1 ? 960 : 976, h = Math.min(214, (end - y - 8 * (rows.length - 1)) / rows.length);
      rows.forEach((it, k) => { card(it, p * ON_PAGE + k, y, h); y += h + 8; });
      if (more && p === of - 1) text(`More goals: ${more}. Ask your support worker to show you.`, M, 961, IN, { size: 13, color: C.soft });
      help(984); foot(1036, p, of);
    }
  };
  const card = (it, i, y, h) => {
    const P = `goals.${i}`, ink = Object.values(CARD)[i % 6][0], tint = Object.values(CARD)[i % 6][1], done = !!it?.done;
    box(M, y, IN, h, { fill: C.white, stroke: ink, lw: 1.8 }); box(M, y, IN, 38, { fill: tint, stroke: ink, lw: 1.8 });
    disc(M + 20, y + 19, 12, { fill: ink }); text(String(i + 1), M + 8, y + 11, 24, { size: 14, bold: true, align: "center", color: C.white, raw: true });
    const pw = done ? 170 : 0, tw = IN - 52 - pw, main = it?.own ? `“${it.own}”` : it?.text;
    if (!main) blank(M + 40, y + 29, tw);
    else { const two = it.own && it.text; text(main, M + 40, y + (two ? 3 : 9), tw, { size: two ? 15 : 17, min: 9.5, lines: two ? 1 : 2, bold: true, raw: !!it.own, lead: 1.05 }); if (two) text(it.text, M + 40, y + 22, tw, { size: 11.5, color: C.soft }); }
    if (it) mark(it.own ? `${P}.own` : `${P}.text`, M, y, IN - pw, 38);
    if (done) pill(`${T("Done")} ${date(it.done)}`, M + IN - pw + 4, y + 9, { fill: C.brand, done: true, size: 13, max: 158 });
    const cw = (IN - 36) / 2, ch = (h - 38 - 34) / 2, top_ = y + 42;
    const part = (s, value, path, px, py, w = cw) => { text(s, px, py, w, { size: 11.5, min: 8, bold: true, color: ink }); const room = Math.max(1, Math.floor((ch - 15) / 14.5)); const v = [value].flat().filter(Boolean); if (!v.length) blank(px, py + ch - 8, w); else v.forEach((t, k) => text(t, px, py + 14 + k * ((ch - 15) / v.length), w, { size: v.length > 1 ? 12 : 14, min: 9, lines: Math.max(1, Math.floor(room / v.length)), lead: 1.1 })); if (it && path) mark(path, px - 4, py - 2, w + 8, ch); };
    part("Why it matters to me", it?.why, `${P}.why`, M + 12, top_); part("Where I started", it?.start, `${P}.start`, M + 24 + cw, top_);
    part("What I can do on my own now", it?.alone, it?.alone.length ? `${P}.alone.0` : "", M + 12, top_ + ch);
    const nx = M + 24 + cw, ny = top_ + ch;
    if (done) part("My next small step", "This goal is done. Well done!", "", nx, ny);
    else {
      part("My next small step", it?.next.what, `${P}.next.what`, nx, ny, cw - 118);
      [["Who", it?.next.who, "who"], ["By when", date(it?.next.due), "due"]].forEach(([s, v, key], k) => { const qx = nx + cw - 106, qy = ny + (k * ch) / 2; const lw = Math.min(54, wide(s, 11, true) + 8); text(s, qx, qy + 1, lw, { size: 11, min: 7, bold: true, color: ink }); if (v) text(v, qx + lw, qy, 104 - lw, { size: 12, min: 7, raw: true }); else blank(qx + lw, qy + 13, 104 - lw); if (it) mark(`${P}.next.${key}`, qx - 2, qy - 2, 110, ch / 2); });
    }
    const my = y + h - 17, mw = (IN - 20) / 5;
    MARKS.forEach((s, k) => { const mx = M + 12 + k * mw, on = !!it?.marks[k]; box(mx, my - 9, 18, 18, { fill: on ? ink : C.white, stroke: on ? ink : C.line, r: 9, lw: 1.6 }); if (on) tick(mx + 9, my, 11, C.white); text(s, mx + 23, my - 7, mw - 30, { size: 11.5, min: 7, bold: on, color: on ? C.ink : C.soft }); });
  };
  (x.kind === "goals" ? goals : summary)();
  return out;
}

// A PDF of full-page A4 pictures. pages: [{ jpg: Uint8Array, w, h }] (w and h in the picture's own dots). title may be in any language.
export function picturePdf(pages, title = "") {
  const enc = new TextEncoder(), parts = [], at = []; let size = 0;
  const add = (b) => { const u = typeof b === "string" ? enc.encode(b) : b; parts.push(u); size += u.length; };
  const obj = (n, head, data) => { at[n] = size; add(`${n} 0 obj\n${head}\n`); if (data) { add("stream\n"); add(data); add("\nendstream\n"); } add("endobj\n"); };
  add("%PDF-1.4\n"); add(new Uint8Array([37, 200, 200, 200, 200, 10])); // the second line tells programs the file is not plain text
  obj(1, "<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /DisplayDocTitle true >> >>");
  obj(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${4 + i * 3} 0 R`).join(" ")}] >>`);
  obj(3, `<< /Title <FEFF${[...Array(title.length).keys()].map((i) => title.charCodeAt(i).toString(16).padStart(4, "0")).join("")}> >>`);
  pages.forEach((p, i) => {
    const n = 4 + i * 3, draw = enc.encode("q 595.28 0 0 841.89 0 0 cm /P Do Q");
    obj(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Contents ${n + 1} 0 R /Resources << /XObject << /P ${n + 2} 0 R >> >> >>`);
    obj(n + 1, `<< /Length ${draw.length} >>`, draw);
    obj(n + 2, `<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpg.length} >>`, p.jpg);
  });
  const xref = size, n = 4 + pages.length * 3;
  add(`xref\n0 ${n}\n0000000000 65535 f \n${Array.from({ length: n - 1 }, (_, i) => `${String(at[i + 1]).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${n} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const all = new Uint8Array(size); let o = 0;
  for (const p of parts) { all.set(p, o); o += p.length; }
  return all;
}
