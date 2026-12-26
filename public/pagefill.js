// Fills in a provider's own PDF: draws its real pages (pdf.js) and writes the answers, ticks and signatures in their places.
// Where each answer goes comes from the form pack's map: positions and field numbers only, never wording. Used by the page and the tests.
// map: { pages, items: [{ f: field number in the pack (or k: one of our own keys), b: [[page, x, y, w, h], …] in points from the top left,
//   o: option number (a tick), d: 1 (the details that go with a choice), n: part ("date", "time", or which missed visit), r: table row,
//   t: columns (a table: its boxes row by row),
//   s: "r" the resident signs here / "w" the worker, l: 1 (a line to write on, not a box), w: 1 (white out a printed "insert here" first),
//   g: 1 (no £ printed, so write one), i: field number (only when that one is answered, or that line agreed), z: size,
//   m: points (no room is printed, so the rest of that line moves along by this much; b is the box after the move) }] }. An answer in several boxes runs on from one to the next.
import { fieldsOf, showValue, wantsMore } from "./provforms.js";

export const INK = "#10307a", FONT = "Arial, Helvetica, sans-serif", MIN = 7;
const MONTHS = Object.fromEntries(["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"].map((m, i) => [m, String(i + 1).padStart(2, "0")]));
const date = (iso) => showValue({ type: "date", key: "" }, { "": iso });

// What goes in one place: { t: words }, { tick }, { sig }, or null for nothing. m: { worker, signer, declined, signed, paper }.
export function answerFor(spec, it, data, m) {
  const { v } = data, at = it.k ?? spec.at?.[it.f], key = typeof at === "string" ? at : at?.keys?.[it.r];
  const on = spec.at?.[it.i];
  if (it.i !== undefined && !(on?.row !== undefined ? data.rows[on.row] === "Yes" : v[on])) return null;
  if (it.s) {
    if (m.paper) return null; // signed by hand
    const row = at?.row !== undefined ? data.rows[at.row] : at?.check !== undefined ? data.checks[at.check] : "Yes";
    if (row === "Not yet") return { t: "Not yet" };
    if (row !== "Yes") return null;
    return it.s === "w" ? { t: m.worker } : m.declined ? { t: "Chose not to sign" } : m.signed ? { sig: true } : null;
  }
  if (at?.choice) return !m.paper && data.choice === it.o ? { tick: true } : null;
  const x = fieldsOf(spec).find((q) => q.key === key);
  if (!x) return null;
  if (it.d) return wantsMore(x, v[key]) && v[`${key}_d`] ? { t: v[`${key}_d`], key: `${key}_d` } : null;
  if (it.o !== undefined) return x.options?.[it.o] && (v[key] ?? "").split("; ").includes(x.options[it.o]) ? { tick: true, key } : null;
  if (it.r !== undefined && x.options && v[key] === "Yes") return { tick: true, key };
  if (key === "missed" && it.n !== undefined) { const d = (v.missed ?? "").split(",").filter(Boolean)[it.n]; return d ? { t: date(d), key } : null; }
  if (key === "next" && it.n && v.next) return { t: it.n === "date" ? date(v.next.slice(0, 10)) : showValue(x, v).split(" at ")[1], key };
  let t = showValue({ ...x, more: false }, v);
  // A warning letter with one box for its reasons: the missed visits go in it too.
  if (key === "reasons" && it.n === "missed" && v.missed) t = [t.replace(/[\s.]*$/, t ? "." : ""), `Missed support visits on ${showValue({ key: "missed" }, v)}.`].filter(Boolean).join(" ");
  if (t && it.g) t = `£${t}`;
  if (it.n === "room") t = t.replace(/^room /i, "");
  return t ? { t, key } : null;
}

// Words → lines for a list of box widths (the last one repeats). null when a word is wider than its box.
export function wrapTo(text, widths, width, split = false) {
  const out = []; let w = 0;
  const room = () => widths[Math.min(out.length, widths.length - 1)];
  for (const para of String(text).split("\n")) {
    let line = "";
    for (let word of para.split(/\s+/).filter(Boolean)) {
      if (line && width(`${line} ${word}`) <= room()) { line += ` ${word}`; continue; }
      if (line) { out.push(line); line = ""; }
      while (width(word) > room()) {
        if (!split || word.length < 2) return null; // not even one letter fits
        let n = word.length - 1; while (n > 1 && width(word.slice(0, n)) > room()) n--;
        out.push(word.slice(0, n)); word = word.slice(n);
      }
      line = word;
    }
    out.push(line);
  }
  return out;
}
const GAP = 1.18; // line height
// One answer in its boxes: the biggest size that fits, down to a size people can still read. fits: false when it does not.
export function fitText(text, it, measure, size = it.z ?? 10, min = MIN) {
  for (let z = size; z >= min; z -= 0.5) {
    const rows = it.b.flatMap((b, i) => Array.from({ length: it.l ? 1 : Math.max(1, Math.floor((b[4] - 3) / (z * GAP))) }, () => i)), all = wrapTo(text, rows.map((i) => it.b[i][3] - 4), (s) => measure(s, z), z === min);
    if (all && all.length <= rows.length && all.every((s, i) => measure(s, z) <= it.b[rows[i]][3] - 3.5)) return { z, lines: all.map((s, i) => [s, rows[i]]), rows, fits: true };
    if (z - 0.5 < min) return { z, lines: (all ?? []).slice(0, rows.length).map((s, i) => [s, rows[i]]), rows, fits: false };
  }
}
// Where every line goes: { ops: [{ p, x, y, z, t } | { p, tick } | { p, sig } | { p, wipe }], more: [{ label, text, page }] }.
// more: answers with no place on the form, or too long for it. They go on an added page that names the question: nothing is ever cut off.
export function layout(spec, map, data, m, measure) {
  const ops = [], more = [], on = new Set(), fields = fieldsOf(spec), say = (key) => { const x = fields.find((q) => q.key === key.replace(/_d$/, "")); return `${x?.label || { worker: "Support worker", today: "Date" }[key] || "Missed visits"}${key.endsWith("_d") ? " (details)" : ""}`; };
  const put = (it, lines, z, rows) => {
    for (const i of new Set(lines.map(([, b]) => b))) {
      const [p, x, y, , h] = it.b[i], mine = lines.filter(([, b]) => b === i), tall = mine.length * z * GAP, cap = rows.filter((b) => b === i).length;
      const top = it.l ? y + h - tall - 2.6 : cap > 1 && mine.length > 1 ? y + 2 : y + Math.max(1, Math.min((h - tall) / 2, 8));
      mine.forEach(([t], n) => ops.push({ p, x: x + 2, y: top + n * z * GAP + z * 0.95, z, t }));
    }
  };
  const pageOf = (key, text) => { let q = more.find((x) => x.key === key); if (!q) more.push((q = { key, label: say(key), text })); return q; };
  for (const it of map.items) {
    const a = answerFor(spec, it, data, m);
    if (!a) continue;
    if (it.t) { // a table with empty rows: one typed line for each row, when every line has something for every column
      const cells = String(a.t).split("\n").filter((l) => l.trim()).map((l) => [";", ","].map((c) => l.split(c)).find((p) => p.length === it.t)), at = cells.every(Boolean) && cells.length * it.t <= it.b.length ? cells.flat().map((t, i) => [{ b: [it.b[i]] }, fitText(t.trim(), { b: [it.b[i]] }, measure)]) : null;
      if (at?.every(([, f]) => f.fits)) { on.add(a.key); for (const [i, f] of at) put(i, f.lines, f.z, f.rows); continue; }
      a.t = String(a.t); a.far = true;
    }
    if (it.m) { const [p, x, y, w, h] = it.b[0]; ops.push({ p, push: [x + w - it.m, y, h, it.m] }); }
    if (it.w) for (const b of it.b) ops.push({ p: b[0], wipe: b.slice(1) });
    if (a.key) on.add(a.key);
    if (it.n === "missed") on.add("missed");
    if (a.tick) { ops.push({ p: it.b[0][0], tick: it.b[0].slice(1) }); continue; }
    if (a.sig) { ops.push({ p: it.b[0][0], sig: it.b[0].slice(1) }); continue; }
    // A date that only fits small in words goes in figures: 23/02/2001.
    const long = !a.far && fitText(a.t, it, measure);
    if (long && (!long.fits || long.z < 8)) { const s = a.t.replace(/\b(\d{1,2}) (January|February|March|April|May|June|July|August|September|October|November|December) (\d{4})\b/g, (_, d, mo, y) => `${d.padStart(2, "0")}/${MONTHS[mo]}/${y}`); const f = fitText(s, it, measure); if (s !== a.t && f.fits && !(long.fits && long.z >= f.z)) a.t = s; }
    const f = fitText(a.t, a.far ? { b: [it.b[0]] } : it, measure, undefined, a.key === "name" ? 5 : MIN); // a long name goes small: a form must show who it is for
    if (f.fits && !a.far) { put(it, f.lines, f.z, f.rows); continue; }
    // Too long: the whole answer goes on the added page, and the form says which page.
    const q = a.key ? pageOf(a.key, a.t) : pageOf("", a.t), box = a.far ? { b: [it.b[0]] } : it, note = (t) => fitText(t, box, measure, 8, 5);
    ops.push({ p: it.b[0][0], see: q, make: (n) => { const from = ops.length, one = [`See page ${n}`, `See p${n}`, `p${n}`].map(note).find((x) => x.fits && x.lines.length === 1) ?? note(`p${n}`); if (a.far || f.rows.length < 4) put(box, one.lines, one.z, one.rows); else put(it, [...f.lines.slice(0, f.rows.length - 1), [`(The whole answer is on page ${n})`, f.rows.at(-1)]], f.z, f.rows); return ops.splice(from); } });
  }
  // Typed, but the form has no place for it.
  if (spec.missed && !on.has("missed") && data.v.missed) pageOf("missed", showValue(fields.find((x) => x.key === "missed") ?? { key: "missed" }, data.v));
  for (const x of fields) if (!["worker", "today", "missed"].includes(x.key)) {
    if (!on.has(x.key) && data.v[x.key]) pageOf(x.key, showValue({ ...x, more: false }, data.v));
    if (x.more && wantsMore(x, data.v[x.key]) && data.v[`${x.key}_d`] && !on.has(`${x.key}_d`)) pageOf(`${x.key}_d`, data.v[`${x.key}_d`]);
  }
  return { ops, more };
}
// The added pages: every line with its page and place.
const A4 = [595, 842], EDGE = 50;
export function morePages(spec, more, first, name, measure) {
  const pages = []; let y = 1e9;
  const line = (t, z, bold = false) => { if (y + z * 1.4 > A4[1] - EDGE) { pages.push([]); y = EDGE; if (z !== 12) head(); } pages.at(-1).push({ x: EDGE, y: y + z, z, t, bold }); y += z * 1.4; };
  const head = () => { for (const t of wrapTo(`Continued from ${spec.code} ${spec.title}. ${name}`, [A4[0] - 2 * EDGE], (s) => measure(s, 12) * 1.08, true)) line(t, 12, true); };
  if (more.length) head();
  for (const q of more) {
    y += 10;
    for (const t of wrapTo(q.label, [A4[0] - 2 * EDGE], (s) => measure(s, 11) * 1.08, true)) line(t, 11, true);
    q.page = first + pages.length - 1;
    for (const t of wrapTo(q.text, [A4[0] - 2 * EDGE], (s) => measure(s, 10.5), true)) line(t, 10.5);
  }
  return pages;
}

// ---------- Drawing (canvas) ----------
export const measurer = (ctx) => (s, z) => { ctx.font = `${z}px ${FONT}`; return ctx.measureText(s).width; };
function paint(ctx, scale, o, sig) {
  if (o.wipe) { const [x, y, w, h] = o.wipe.map((n) => n * scale); ctx.fillStyle = "#fff"; return ctx.fillRect(x, y, w, h); }
  if (o.push) { const [x, y, h, by] = o.push.map((n) => Math.round(n * scale)), c = ctx.canvas, w = c.width - x - by; ctx.drawImage(c, x, y, w, h, x + by, y, w, h); ctx.fillStyle = "#fff"; return ctx.fillRect(x, y, by, h); }
  ctx.fillStyle = ctx.strokeStyle = INK;
  if (o.tick) { const [x, y, w, h] = o.tick, s = Math.min(w, h, 15) * 0.8 * scale, cx = (x + w / 2) * scale - s / 2, cy = (y + h / 2) * scale - s / 2; ctx.lineWidth = Math.max(1.6 * scale, s * 0.13); ctx.lineCap = ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(cx + s * 0.08, cy + s * 0.55); ctx.lineTo(cx + s * 0.38, cy + s * 0.85); ctx.lineTo(cx + s * 0.92, cy + s * 0.12); return ctx.stroke(); }
  if (o.sig) { if (!sig) return; const [x, y, w, h] = o.sig, k = Math.min((w - 4) / sig.width, (h - 2) / sig.height) * scale; ctx.globalCompositeOperation = "multiply"; ctx.drawImage(sig, (x + 2) * scale, (y + h - 1) * scale - sig.height * k, sig.width * k, sig.height * k); ctx.globalCompositeOperation = "source-over"; return; } // multiply: its white paper never hides the form's lines
  if (o.bold) ctx.fillStyle = "#111";
  ctx.font = `${o.bold ? "bold " : ""}${o.z * scale}px ${FONT}`;
  ctx.fillText(o.t, o.x * scale, o.y * scale);
}
// doc: an open pdf.js document. make(w, h): a new canvas. same(n, key): true when that page is already drawn with these answers. each(canvas, n, key): called with every finished page in turn, so only one is held at a time.
export async function drawForm({ doc, spec, map, data, m, sig = null, name = "", scale = 2, make, each, same = () => false }) {
  const measure = measurer(make(10, 10).getContext("2d"));
  const { ops, more } = layout(spec, map, data, m, measure), extra = morePages(spec, more, doc.numPages + 1, name, measure);
  const all = ops.flatMap((o) => (o.see ? o.make(o.see.page) : [o]));
  for (let n = 1; n <= doc.numPages; n++) {
    const mine = all.filter((o) => o.p === n), key = JSON.stringify(mine);
    if (same(n, key)) continue;
    const page = await doc.getPage(n), vp = page.getViewport({ scale }), c = make(Math.round(vp.width), Math.round(vp.height)), ctx = c.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
    await page.render({ canvas: c, canvasContext: ctx, viewport: vp, intent: "print" }).promise;
    for (const o of mine) paint(ctx, scale, o, sig);
    await each(c, n, key);
  }
  for (const [i, lines] of extra.entries()) {
    const key = JSON.stringify(lines);
    if (same(doc.numPages + 1 + i, key)) continue;
    const c = make(Math.round(A4[0] * scale), Math.round(A4[1] * scale)), ctx = c.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
    for (const o of lines) paint(ctx, scale, o, null);
    await each(c, doc.numPages + 1 + i, key);
  }
  return { pages: doc.numPages + extra.length, more };
}
