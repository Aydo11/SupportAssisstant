// Play money you move by hand: change() picks the pieces, openJars() shares them out, openAmount() builds one amount from a wallet.
// Money is whole pence. The pictures are our own pixel art with only a number on them, so nothing here copies a real note or coin.
// Tap then tap, drag, or Tab, arrows and Enter all do the same. Nothing is kept or sent from here.
import { gbp } from "../flows/debts.js";
import { readAmount } from "./moneyplan.js";

const UNITS = [2000, 1000, 500, 200, 100, 50, 20, 10, 5, 2, 1], BUNDLE = 10000, MOST = 5_000_000; // the same top amount as tenant.js
const desc = (a, b) => b - a, sum = (a) => a.reduce((t, p) => t + p, 0);
const money = (p) => gbp(p) + (p % 100 ? "" : ".00");
const words = (p) => (p < 100 ? `${p}p` : gbp(p)); // short, for a sentence and on the money
const nameOf = (p) => (p >= BUNDLE ? `${gbp(p)} bundle` : p >= 500 ? `${gbp(p)} note` : `${words(p)} coin`);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// ---------- The sums (no page needed) ----------
// The fewest pieces for an amount. Whole hundreds are one labelled bundle.
function few(p) {
  const out = p >= BUNDLE ? [p - (p % BUNDLE)] : [];
  for (let left = p - sum(out); left;) { const u = UNITS.find((x) => x <= left); out.push(u); left -= u; }
  return out;
}
// Splits a pile into exactly `need` and the rest. A piece passed over is always bigger than what is still needed, so the
// smallest of them can be broken. Breaking never stops the pile making an amount it could make before.
function take(pile, need) {
  const got = [], rest = [];
  for (const p of [...pile].sort(desc)) p <= need ? (got.push(p), (need -= p)) : rest.push(p);
  if (!need) return [got, rest];
  const p = rest.pop();
  return [[...got, ...few(need)], [...rest, ...few(p - need)]];
}
// Pieces (each its value in pence, biggest first; 10000 or more is a bundle) that add up to `pence`. Every amount in `exact`
// can be made from them, and all of them at once when there is enough for that.
export function change(pence, exact = []) {
  let left = pence, pile = few(pence), kept = [];
  const want = exact.filter((e) => Number.isInteger(e) && e > 0 && e <= pence).sort(desc), after = [];
  for (const e of want) { if (e > left) { after.push(e); continue; } const [got, rest] = take(pile, e); kept.push(...got); pile = rest; left -= e; }
  kept.push(...pile);
  for (const e of after) kept = take(kept, e).flat();
  return kept.sort(desc);
}
// One piece swapped for smaller money: £20 → two £10. A bundle gives one hundred at a time.
export const smaller = (p) => (p > BUNDLE ? [p - BUNDLE, BUNDLE] : p === BUNDLE ? Array(5).fill(2000) : p === 1 ? [1] : ((u) => [u, ...few(p - u)])(UNITS.find((u) => u < p)));
// What is on the table and in each jar. A piece is { v }, so two £10 notes stay two things.
export function deal(pence, jars, value = {}) {
  const piece = (v) => ({ v }), start = Object.fromEntries(jars.map((j) => [j.id, Math.max(0, Math.round(value?.[j.id] ?? 0))])), used = sum(Object.values(start));
  if (used > pence) return deal(pence, jars);
  return { table: change(pence - used, jars.filter((j) => j.need > start[j.id]).map((j) => j.need - start[j.id])).map(piece), jars: Object.fromEntries(jars.map((j) => [j.id, change(start[j.id]).map(piece)])) };
}
export function move(state, pieces, to = null) {
  const out = (list) => list.filter((p) => !pieces.includes(p)), jars = Object.fromEntries(Object.entries(state.jars).map(([k, l]) => [k, out(l)]));
  if (to) jars[to].push(...pieces);
  return { table: to ? out(state.table) : [...out(state.table), ...pieces], jars };
}
const worth = (list) => list.reduce((t, p) => t + p.v, 0);
export const inJars = (state) => Object.fromEntries(Object.entries(state.jars).map(([k, l]) => [k, worth(l)]));

// ---------- The pictures ----------
const STEEL = ["#eef1f0", "#c9d0d1", "#8c9698"], BRASS = ["#f0d79c", "#d9b36a", "#a57f3d"], COPPER = ["#e2a883", "#c98560", "#94573a"];
const NOTE = { 2000: ["#a996c4", "#86709f", "#5f4d78"], 1000: ["#e3a876", "#c98146", "#96592b"], 500: ["#93c2c2", "#649b9e", "#437276"] };
// How wide (a coin's real millimetres, a note's thirds), how many sides (0 is round), the ring, and the middle if it is another metal.
const COIN = { 200: [28, 0, BRASS, STEEL], 100: [23, 12, BRASS, STEEL], 50: [27, 7, STEEL], 20: [21, 7, STEEL], 10: [25, 0, STEEL], 5: [18, 0, STEEL], 2: [26, 0, COPPER], 1: [20, 0, COPPER] };
// One picture, drawn once and then copied. Anything drawn gets the soft one-pixel edge the flat has.
export function picture(w, h, draw, edge = "rgba(52,36,34,.62)") {
  const c = Object.assign(document.createElement("canvas"), { width: w, height: h }), g = c.getContext("2d", { willReadFrequently: true });
  c.setAttribute("aria-hidden", "true"); c.style.setProperty("--w", w); c.style.setProperty("--h", h);
  draw((x, y, a, b, colour) => { g.fillStyle = colour; g.fillRect(x, y, a, b); }, g);
  if (!edge) return c;
  const d = g.getImageData(0, 0, w, h).data, on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 200;
  g.fillStyle = edge;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) g.fillRect(x, y, 1, 1);
  return c;
}
const noise = (a, b) => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); };
// A round or many-sided face, one pixel at a time.
function disc(r, cx, cy, R, sides, colour) {
  const part = (2 * Math.PI) / sides, inner = R * Math.cos(Math.PI / sides);
  for (let y = Math.floor(cy - R); y <= cy + R; y++) for (let x = Math.floor(cx - R); x <= cx + R; x++) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy, far = Math.hypot(dx, dy), turn = sides && (((Math.atan2(dx, dy) + Math.PI) % part) + part) % part;
    if (far <= (sides ? Math.min(R, (inner / Math.cos(turn - part / 2)) * 1.02) : R)) r(x, y, 1, 1, colour);
  }
}
function drawPiece(p) {
  if (COIN[p]) {
    const [w, sides, [hi, mid, low], middle] = COIN[p], n = w + 2, c = n / 2, R = w / 2;
    return picture(n, n, (r) => { disc(r, c, c, R, sides, low); disc(r, c - 0.5, c - 0.5, R - 0.8, sides, hi); disc(r, c, c, R - 1.6, sides, mid); if (middle) { disc(r, c, c, R - 4, 0, middle[2]); disc(r, c, c, R - 4.6, 0, middle[1]); r(c - 4, c - R + 6, 5, 1, middle[0]); } else { r(c - 4, c - R + 3, 6, 1, hi); r(c - R + 3, c - 3, 1, 4, hi); } });
  }
  const big = p >= BUNDLE, [hi, mid, low] = NOTE[p] ?? NOTE[2000], w = p === 500 ? 40 : p === 1000 ? 43 : 46, h = p === 500 ? 23 : p === 1000 ? 24 : 25;
  return picture(w + 2, h + 2 + (big ? 4 : 0), (r) => {
    if (big) for (let i = 4; i > 0; i--) r(1, 1 + i, w, h, i % 2 ? low : "#efe9da");
    r(1, 1, w, h, mid); r(1, 1, w, 1, hi); r(1, 1, 1, h, hi); r(1, h, w, 1, low); r(w, 1, 1, h, low);
    r(4, 4, w - 6, h - 6, hi); r(5, 5, w - 8, h - 8, mid); for (let i = 0; i < 5; i++) r(w - 15 + i * 2, 7, 1, h - 12, i % 2 ? hi : low);
    const n = big ? 28 : 22; r(6, 6, n, h - 10, "#f6efdf"); r(6, 6, n, 1, "#fffaf0"); // the plain space the number sits on
    if (big) { r(37, 1, 6, h + 4, "#efe4c8"); r(37, 1, 1, h + 4, "#fffaf0"); r(42, 1, 1, h + 4, "#c4b48e"); } // the paper band
  });
}
const drawn = new Map();
const copy = (c) => { const n = c.cloneNode(); n.getContext("2d").drawImage(c, 0, 0); return n; };
function pieceArt(p) { const k = p >= BUNDLE ? BUNDLE : p; if (!drawn.has(k)) drawn.set(k, drawPiece(k)); return copy(drawn.get(k)); }
// A picture of one piece with its number on it. A button when it can be picked up.
export function pieceEl(p, tag = "button") {
  const el = document.createElement(tag), n = document.createElement("b");
  if (tag === "button") { el.type = "button"; el.setAttribute("aria-label", nameOf(p)); }
  el.className = `cn-p ${p >= 500 ? "cn-note" : "cn-coin"}${p >= BUNDLE ? " cn-bundle" : ""}${p >= 1e6 ? " cn-long" : ""}`; el.dataset.p = p; n.textContent = words(p); n.setAttribute("aria-hidden", "true");
  el.append(pieceArt(p), n);
  return el;
}
// Money lying in a jar, seen from the side: each piece is as tall as it is worth.
function heap(r, x, bottom, w, tall, pieces) {
  const all = sum(pieces); let y = bottom, done = 0;
  if (!all || tall <= 0) return;
  for (const [i, p] of [...pieces].sort(desc).entries()) {
    done += p;
    const h = y - Math.max(bottom - tall, Math.min(y - 1, bottom - Math.round((done / all) * tall))), [hi, mid, low] = NOTE[p] ?? (p >= BUNDLE ? NOTE[2000] : COIN[p][2]);
    if (y <= bottom - tall) return;
    if (p >= 500) { const s = Math.floor(noise(i, 1) * 2); r(x + s, y - h, w - 1 - s, h, mid); r(x + s, y - h, w - 1 - s, 1, hi); if (h > 2) r(x + s, y - 1, w - 1 - s, 1, low); if (h > 5) r(x + 6, y - h + 2, 9, h - 4, "#f6efdf"); }
    else for (let k = 0; k < h; k += 2) for (let j = -Math.floor(noise(i, k) * 4); j < w; j += 7) { const a = Math.max(0, j), b = Math.min(w, j + 6); if (b > a) { r(x + a, y - k - 1, b - a, 1, low); if (k + 1 < h || h === 1) r(x + a, y - k - (h === 1 ? 1 : 2), b - a, 1, (j + k) % 3 ? mid : hi); } }
    y -= h;
  }
}
const INSIDE = 38; // how many pixels of jar can be filled
export function jarArt({ pieces = [], full = 1, need = 0 }) {
  const all = sum(pieces), tall = all ? Math.max(3, Math.min(INSIDE, Math.round((all / full) * INSIDE))) : 0, line = need ? 51 - Math.round((need / full) * INSIDE) : 0;
  return picture(42, 56, (r) => {
    r(4, 11, 34, 41, "rgba(226,240,240,.5)"); r(5, 10, 32, 43, "rgba(226,240,240,.35)");
    heap(r, 6, 51, 30, tall, pieces);
    r(3, 12, 1, 39, "#a9bcbf"); r(38, 12, 1, 39, "#8ba0a4"); r(4, 10, 2, 2, "#a9bcbf"); r(36, 10, 2, 2, "#8ba0a4"); r(4, 51, 34, 2, "#93a8ab"); r(6, 53, 30, 1, "#7f9498");
    r(6, 6, 30, 4, "rgba(226,240,240,.6)"); r(5, 3, 32, 3, "#dfeaea"); r(5, 5, 32, 1, "#93a8ab"); r(5, 3, 1, 3, "#f5fafa");
    r(6, 14, 2, 30, "rgba(255,255,255,.75)"); r(9, 14, 1, 18, "rgba(255,255,255,.55)"); r(35, 16, 1, 32, "rgba(70,96,102,.3)");
    if (line) { for (let x = 1; x < 41; x += 4) { r(x, line, 3, 1, "#fffaf0"); r(x, line + 1, 3, 1, "#18242d"); } r(0, line - 1, 2, 4, "#18242d"); r(40, line - 1, 2, 4, "#18242d"); } // where it needs to reach
  }, "");
}
// Oak boards to lie money on, in whole art pixels, cut to fit.
export function boards(c, w, h) {
  c.width = Math.max(1, w); c.height = Math.max(1, h); const g = c.getContext("2d"), r = (x, y, a, b, f) => { g.fillStyle = f; g.fillRect(x, y, a, b); }, OAK = ["#c89d6d", "#c2966a", "#cda576", "#bd9063"];
  for (let y = 0, i = 0; y < h; y += 22, i++) for (let x = -Math.floor(noise(i, 7) * 60); x < w; x += 92) {
    r(x, y, 92, 22, OAK[Math.floor(noise(i, x) * 4)]); r(x, y, 92, 1, "rgba(255,240,214,.35)"); r(x, y + 21, 92, 1, "rgba(94,60,36,.4)"); r(x + 91, y, 1, 22, "rgba(94,60,36,.35)");
    for (let n = 0; n < 5; n++) r(x + 4 + Math.floor(noise(i + n, x) * 60), y + 4 + n * 3, 8 + Math.floor(noise(n, x + i) * 18), 1, "rgba(120,78,44,.18)");
  }
  r(0, 0, w, 2, "#e3bf90"); r(0, 2, w, 1, "rgba(94,60,36,.25)");
}
function leather(c, w, h) {
  c.width = Math.max(1, w); c.height = Math.max(1, h); const g = c.getContext("2d"), r = (x, y, a, b, f) => { g.fillStyle = f; g.fillRect(x, y, a, b); };
  r(2, 0, w - 4, h, "#8a5a3c"); r(0, 2, w, h - 4, "#8a5a3c"); r(1, 1, w - 2, h - 2, "#8a5a3c"); r(2, 0, w - 4, 1, "#b98a5e"); r(2, h - 2, w - 4, 2, "#5c3823"); r(w - 2, 2, 2, h - 4, "#6f452c");
  for (let x = 5; x < w - 6; x += 5) { r(x, 3, 3, 1, "#c79a68"); r(x, h - 5, 3, 1, "#c79a68"); } for (let y = 6; y < h - 6; y += 5) { r(3, y, 1, 3, "#c79a68"); r(w - 5, y, 1, 3, "#c79a68"); }
  for (let n = 0; n < w * 0.6; n++) r(6 + Math.floor(noise(n, 1) * (w - 14)), 6 + Math.floor(noise(n, 2) * (h - 14)), 2, 1, "rgba(60,34,20,.18)");
}

// ---------- Moving things ----------
export function useCss() {
  if (document.querySelector('link[href="/myplace/coins.css"]')) return;
  document.head.append(Object.assign(document.createElement("link"), { rel: "stylesheet", href: "/myplace/coins.css" }));
}
export const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
// Everything slides to its new place instead of jumping there.
function slide(els, change) {
  const from = still() ? [] : els.map((e) => [e, e.getBoundingClientRect()]);
  change();
  for (const [e, a] of from) { if (!e.isConnected) continue; const b = e.getBoundingClientRect(), x = a.left - b.left, y = a.top - b.top; if (Math.abs(x) + Math.abs(y) > 1) e.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: "none" }], { duration: 180, easing: "cubic-bezier(.23,1,.32,1)" }); }
}
// A copy flies from one spot to another in an arc and lands with a small bounce. Then `land` runs.
function fly(box, p, from, to, land, wait = 0) {
  if (still() || !from || !from.width) return land();
  const el = pieceEl(p, "span"), at = box.getBoundingClientRect(), x0 = from.left - at.left, y0 = from.top - at.top, x = to.left + to.width / 2 - at.left - from.width / 2, y = to.top - at.top - from.height / 2;
  el.classList.add("cn-fly"); el.style.width = `${from.width}px`; el.style.height = `${from.height}px`; box.append(el);
  const T = (a, b, s = 1) => ({ transform: `translate(${a}px,${b}px) scale(${s})` }), top = Math.min(y0, y) - 34;
  el.animate([{ ...T(x0, y0), easing: "cubic-bezier(.3,0,.6,1)" }, { ...T((x0 + x) / 2, top, 0.95), easing: "cubic-bezier(.5,0,.9,.6)", offset: 0.55 }, T(x, y, 0.72)], { duration: 300, delay: wait, fill: "both" }).finished.catch(() => {}).then(() => { el.remove(); land(); });
}
export const clink = (el, cls = "cn-hit") => { el.classList.remove(cls); if (still()) return; void el.offsetWidth; el.classList.add(cls); };
// The number runs up or down to its new amount.
function count(el, to) {
  const from = Number(el.dataset.at ?? to), t0 = performance.now(); el.dataset.at = to;
  if (still() || from === to) { el.textContent = money(to); return; }
  const step = (t) => { if (Number(el.dataset.at) !== to) return; const f = Math.min(1, Math.max(0, (t - t0) / 280)); el.textContent = money(Math.round(from + (to - from) * f)); if (f < 1 && el.isConnected) requestAnimationFrame(step); else el.textContent = money(to); };
  requestAnimationFrame(step);
}
// Picks a piece up and carries it. A press that does not move stays an ordinary tap.
export function carry(box, sig, { start, over, drop, pick = "button.cn-p" }) {
  let el = null, x0 = 0, y0 = 0, on = null, block = false;
  const go = (e, end) => {
    if (!el) return;
    const dx = e.clientX - x0, dy = e.clientY - y0;
    if (!on) { if (end || Math.hypot(dx, dy) < 7) { if (end) el = null; return; } on = start(el); el.setPointerCapture?.(e.pointerId); }
    on.forEach((o, i) => { o.style.translate = end ? "" : `${dx + (o.dataset.dx ?? 0) * 1}px ${dy + (o.dataset.dy ?? 0) * 1 - i * 5}px`; o.classList.toggle("cn-drag", !end); });
    over?.(end ? null : e);
    if (end) { const list = on; el = on = null; block = true; setTimeout(() => (block = false), 0); drop(e.type === "pointerup" ? e : null, list); }
  };
  const add = (t, f, o = {}) => box.addEventListener(t, f, { signal: sig, ...o });
  add("pointerdown", (e) => { const b = e.target.closest(pick); if (!b || e.button) return; el = b; x0 = e.clientX; y0 = e.clientY; on = null; });
  add("pointermove", (e) => go(e)); add("pointerup", (e) => go(e, true)); add("pointercancel", (e) => go(e, true));
  add("click", (e) => { if (block) { e.stopPropagation(); e.preventDefault(); } }, { capture: true });
  add("dragstart", (e) => e.preventDefault());
}
// The wood or leather is redrawn only when its box changes size, in whole art pixels.
function backdrop(box, layers, first) {
  const fit = () => { first?.(); const s = Number(getComputedStyle(box).getPropertyValue("--s")) || 2; for (const [c, paint] of layers) { const b = c.parentElement, w = Math.ceil(b.clientWidth / s), h = Math.ceil((b.clientHeight - c.offsetTop) / s); if (c.width !== w || c.height !== h) { paint(c, w, h); c.style.width = `${w * s}px`; c.style.height = `${h * s}px`; } } };
  const ro = new ResizeObserver(fit); ro.observe(box); fit();
  return ro;
}
const arrows = { ArrowLeft: -1, ArrowRight: 1 };

// ---------- Sharing money out into jars ----------
// jars: [{ id, label, tip, need }]. value: what is in each jar already. onChange and onDone get { id: pence }; onDone's always adds up to `pence`.
export function openJars(root, { pence, jars, value, light = "", onChange = () => {}, onDone = () => {} }) {
  useCss();
  const ctl = new AbortController(), box = document.createElement("div"), held = new Set(), els = new Map();
  let state = deal(pence, jars, value);
  box.className = "cn cn-jars"; box.dataset.light = light;
  box.innerHTML = `<p class="cn-line" role="status"></p><div class="cn-scene"><canvas class="cn-wood" aria-hidden="true"></canvas>
    <div class="cn-shelf" role="group" aria-label="Jars">${jars.map((j) => `<button type="button" class="cn-jar" data-jar="${esc(j.id)}"><span class="cn-glass" aria-hidden="true"></span><span class="cn-tag" aria-hidden="true"><span>${esc(j.label)}</span><b></b><small></small></span></button>`).join("")}</div>
    <div class="cn-table" role="group" aria-label="Money on the table"></div></div>
    <div class="cn-foot"><p class="cn-left"><b></b> <span>on the table</span></p><button type="button" class="cn-btn" data-act="swap" hidden>Swap for change</button><button type="button" class="cn-btn" data-act="all">Pick up all</button><button type="button" class="cn-btn cn-main" data-act="done">Done</button></div>`;
  root.replaceChildren(box);
  const $ = (s) => box.querySelector(s), table = $(".cn-table"), shelf = $(".cn-shelf"), line = (t) => { $(".cn-line").textContent = t; };
  const jarEl = (id) => shelf.querySelector(`[data-jar="${CSS.escape(id)}"]`), values = () => inJars(state), left = () => worth(state.table), jar = (id) => jars.find((j) => j.id === id);
  const size = () => box.style.setProperty("--s", box.clientWidth >= 640 && box.clientHeight >= 520 ? 3 : 2);
  // Where the line sits: a jar with an amount to reach is full a bit past it.
  const full = (j) => (j.need ? j.need / 0.68 : Math.max(1, pence * 0.6));
  size(); const ro = backdrop(box, [[$(".cn-wood"), boards]], size);
  const elOf = (p) => { let e = els.get(p); if (!e) { e = pieceEl(p.v); e.piece = p; e.style.setProperty("--y", `${(els.size * 5) % 4 * 2 - 3}px`); els.set(p, e); } return e; };
  const paintJar = (id, hit) => {
    const j = jar(id), e = jarEl(id), v = worth(state.jars[id]), short = j.need && v < j.need;
    e.querySelector(".cn-glass").replaceChildren(jarArt({ pieces: state.jars[id].map((p) => p.v), full: full(j), need: j.need }));
    count(e.querySelector("b"), v); e.classList.toggle("cn-ok", !!j.need && !short);
    e.querySelector("small").textContent = !j.need ? "" : short ? `of ${words(j.need)}` : "✓ enough";
    if (hit) clink(e);
  };
  const names = () => { for (const j of jars) { const v = values()[j.id]; jarEl(j.id).setAttribute("aria-label", `${j.label} jar, ${money(v)} in it${j.need ? v < j.need ? `, ${money(j.need - v)} more to reach ${money(j.need)}` : ", that is enough" : ""}. ${held.size ? `Put ${money(worth([...held]))} in` : v ? "Tip it back out" : j.tip ?? "Empty"}`); } };
  function paint() {
    slide([...table.children], () => { for (const e of [...table.children]) if (!state.table.includes(e.piece)) e.remove(); for (const p of state.table) if (elOf(p).parentElement !== table) table.append(elOf(p)); });
    for (const e of table.children) { const up = held.has(e.piece); e.classList.toggle("cn-up", up); e.setAttribute("aria-pressed", up); }
    count($(".cn-left b"), left()); box.classList.toggle("cn-holding", held.size > 0);
    $("[data-act=swap]").hidden = ![...held].some((p) => p.v > 1); $("[data-act=all]").hidden = held.size > 0 || state.table.length < 2;
    $("[data-act=done]").classList.toggle("cn-ready", !left());
    names(); rove(table); rove(shelf);
    table.classList.remove("cn-tight"); table.classList.toggle("cn-tight", table.scrollHeight > table.clientHeight + 4); // lots of pieces on a short screen lie closer
  }
  // One Tab stop for the money and one for the jars. Arrows move inside.
  const rove = (group, to) => { const all = [...group.children], at = to ?? all.find((e) => e.tabIndex === 0 && e === group.at) ?? all[0]; for (const e of all) e.tabIndex = e === at ? 0 : -1; group.at = at; };
  const hint = () => (held.size ? `You're holding ${words(worth([...held]))}. Tap a jar.` : left() ? "Tap some money. Then tap a jar." : `All ${words(pence)} is in the jars.`);
  const changed = () => { paint(); onChange(values()); };
  function put(id, keys) {
    const list = [...held], from = list.map((p) => elOf(p).getBoundingClientRect()), glass = jarEl(id).querySelector(".cn-glass").getBoundingClientRect(), j = jar(id);
    held.clear(); state = move(state, list, id);
    list.forEach((p, i) => { els.get(p)?.remove(); els.delete(p); fly(box, p.v, from[i], glass, () => box.isConnected && paintJar(id, true), i * 45); });
    changed();
    const v = values()[id], more = j.need - v;
    line(!left() ? `All ${words(pence)} is in the jars.` : more > 0 ? `${j.label}: ${words(more)} more to the line.` : j.need ? `${j.label} has enough.` : `${j.label} has ${words(v)}.`);
    if (keys) (table.firstElementChild ?? $("[data-act=done]")).focus();
  }
  function tip(id) {
    const list = state.jars[id], j = jar(id), glass = jarEl(id).querySelector(".cn-glass").getBoundingClientRect();
    if (!list.length) { clink(jarEl(id), "cn-nudge"); return line(j.tip || `${j.label} is empty. Pick up some money first.`); }
    state = move(state, list); clink(jarEl(id), "cn-pour"); paintJar(id); changed();
    if (!still()) list.forEach((p, i) => { const e = elOf(p), b = e.getBoundingClientRect(); e.animate([{ transform: `translate(${glass.left + glass.width / 2 - b.left - b.width / 2}px,${glass.top - b.top}px) scale(.7)` }, { transform: "translate(0,-10px)", offset: 0.75 }, { transform: "none" }], { duration: 320, delay: Math.min(i, 8) * 25, fill: "backwards", easing: "cubic-bezier(.23,1,.32,1)" }); });
    line(`${j.label} is empty again.`);
  }
  const hold = (p, on = !held.has(p)) => { on ? held.add(p) : held.delete(p); paint(); line(hint()); };
  const ACT = {
    swap: () => { const list = [...held].filter((p) => p.v > 1), made = list.flatMap((p) => smaller(p.v)).map((v) => ({ v })), focused = box.contains(document.activeElement); held.clear(); state = { ...state, table: state.table.flatMap((p) => (p === list[0] ? made : list.includes(p) ? [] : [p])) }; for (const p of list) { els.get(p)?.remove(); els.delete(p); }
      table.replaceChildren(...state.table.map(elOf)); paint(); for (const p of made) clink(elOf(p), "cn-drop"); line(`Now ${made.length} pieces. Same money.`); if (focused) elOf(made[0]).focus({ preventScroll: true }); },
    all: () => { for (const p of state.table) held.add(p); paint(); line(hint()); (shelf.at ?? shelf.firstElementChild).focus({ preventScroll: true }); },
    done: () => { if (left()) { for (const e of table.children) clink(e, "cn-nudge"); return line(`Put the last ${words(left())} in a jar.`); } onDone(values()); },
  };
  box.addEventListener("click", (e) => {
    const b = e.target.closest("button"), keys = e.detail === 0;
    if (b?.dataset.act) return ACT[b.dataset.act]();
    if (b?.dataset.jar) { rove(shelf, b); return held.size ? put(b.dataset.jar, keys) : tip(b.dataset.jar); }
    if (b?.piece) { rove(table, b); hold(b.piece); }
  }, { signal: ctl.signal });
  box.addEventListener("keydown", (e) => {
    const g = e.target.closest(".cn-table, .cn-shelf"), all = g && [...g.children], i = all?.indexOf(e.target);
    if (e.key === "Escape" && held.size) { held.clear(); paint(); line(hint()); return e.stopPropagation(); }
    const to = !g ? null : e.key in arrows ? all[i + arrows[e.key]] : e.key === "ArrowUp" && g === table ? shelf.at : e.key === "ArrowDown" && g === shelf ? table.at : null;
    if (!to || !to.isConnected) return;
    e.preventDefault(); rove(to.parentElement, to); to.focus();
  }, { signal: ctl.signal });
  // Near enough counts: let go anywhere over the jars and it goes in the closest one.
  const under = (e) => { const s = shelf.getBoundingClientRect(); if (!e || e.clientY > s.bottom + 8 || e.clientY < s.top - 60) return null; return [...shelf.children].map((c) => { const b = c.getBoundingClientRect(); return [Math.hypot(Math.max(b.left - e.clientX, 0, e.clientX - b.right), Math.max(b.top - e.clientY, 0, e.clientY - b.bottom)), c]; }).sort((a, b) => a[0] - b[0])[0]?.[1]; };
  const light1 = (c) => { for (const j of shelf.children) j.classList.toggle("cn-over", j === c); };
  carry(box, ctl.signal, {
    start: (el) => { if (!held.has(el.piece)) hold(el.piece, true); const at = el.getBoundingClientRect(), list = [el, ...[...held].map(elOf).filter((x) => x !== el)]; for (const x of list) { const b = x.getBoundingClientRect(); x.dataset.dx = at.left - b.left; x.dataset.dy = at.top - b.top; } return list; },
    over: (e) => light1(under(e)),
    drop: (e) => { const c = under(e); if (c) return put(c.dataset.jar); held.clear(); paint(); line(hint()); },
  });
  for (const j of jars) paintJar(j.id);
  paint(); line(hint());
  return { close() { ctl.abort(); ro.disconnect(); box.remove(); } };
}

// ---------- One amount, from an open wallet ----------
// get() is whole pence, or null when something typed can't be read (it says so beside the box). say() puts words under the wallet.
export function openAmount(root, { value = 0, label = "Amount", max = MOST, onChange = () => {} } = {}) {
  useCss();
  const ctl = new AbortController(), box = document.createElement("div"), uid = `cn${Math.random().toString(36).slice(2, 8)}`;
  let pieces = change(Math.max(0, value ?? 0)), typing = false;
  box.className = "cn cn-amount"; box.setAttribute("role", "group"); box.setAttribute("aria-label", label);
  box.innerHTML = `<div class="cn-put"><canvas class="cn-wood" aria-hidden="true"></canvas><output class="cn-total"></output><div class="cn-out" role="group" aria-label="Money you put down"></div><p class="cn-empty">Tap your money to put it here</p></div>
    <div class="cn-wallet" role="group" aria-label="Your wallet"><canvas class="cn-wood" aria-hidden="true"></canvas><div class="cn-notes"></div><div class="cn-purse"></div></div>
    <div class="cn-type" hidden><label for="${uid}">${esc(label)}</label><div class="cn-pound"><span aria-hidden="true">£</span><input id="${uid}" inputmode="decimal" autocomplete="off" maxlength="12" aria-describedby="${uid}e"></div></div>
    <div class="cn-say" id="${uid}e" role="alert"></div><p class="cn-sr" role="status"></p>
    <div class="cn-foot"><button type="button" class="cn-quiet" data-act="type">Type it instead</button><button type="button" class="cn-quiet" data-act="clear">Put it all back</button></div>`;
  root.replaceChildren(box);
  const $ = (s) => box.querySelector(s), out = $(".cn-out"), input = $("input"), wallet = $(".cn-wallet"), total = () => sum(pieces);
  for (const p of [BUNDLE, ...UNITS]) { const e = pieceEl(p); e.setAttribute("aria-label", `Put down a ${nameOf(p)}`); $(p >= 500 ? ".cn-notes" : ".cn-purse").append(e); }
  const ro = backdrop(box, [[$(".cn-put .cn-wood"), boards], [$(".cn-wallet .cn-wood"), leather]]);
  // The same piece twice is a small pile with a count, so a big amount never fills the screen.
  const pile = (p) => out.querySelector(`[data-p="${p}"]`);
  function paint() {
    const kinds = [...new Set(pieces)].sort(desc);
    slide([...out.children], () => {
      for (const e of [...out.children]) if (!pieces.includes(Number(e.dataset.p))) e.remove();
      kinds.forEach((p, i) => { const n = pieces.filter((x) => x === p).length; let e = pile(p); if (!e) { e = pieceEl(p); e.append(document.createElement("i")); } if (out.children[i] !== e) out.insertBefore(e, out.children[i] ?? null); e.setAttribute("aria-label", `${n > 1 ? `${n} of ${nameOf(p)}` : nameOf(p)}. Put one back`); e.lastChild.textContent = n > 1 ? `×${n}` : ""; e.dataset.n = Math.min(n, 4); });
    });
    count($(".cn-total"), total()); $(".cn-empty").hidden = pieces.length > 0; $("[data-act=clear]").hidden = typing || !pieces.length;
  }
  const told = () => { $(".cn-sr").textContent = money(total()); onChange(total()); };
  const say = (html) => { $(".cn-say").innerHTML = html; input.toggleAttribute("aria-invalid", !!html && typing); if (html && typing) input.setAttribute("aria-invalid", "true"); };
  function add(p, from) {
    if (total() + p > max) { clink($(".cn-put"), "cn-nudge"); return say(`<p>${words(max)} is the most you can put here.</p>`); }
    say(""); pieces.push(p); paint(); told(); const e = pile(p); fly(box, p, from, e.getBoundingClientRect(), () => clink(e, "cn-drop"));
  }
  function back(p) {
    const e = pile(p), from = e.getBoundingClientRect(), home = wallet.querySelector(`[data-p="${p >= BUNDLE ? BUNDLE : p}"]`), i = [...out.children].indexOf(e), had = e === document.activeElement;
    say(""); pieces.splice(pieces.indexOf(p), 1); paint(); told(); fly(box, p, from, home.getBoundingClientRect(), () => clink(home, "cn-drop"));
    if (had && !e.isConnected) (out.children[i] ?? out.lastElementChild ?? home).focus({ preventScroll: true });
  }
  // What the typed words mean: { pence }, or { text } saying what to do.
  const read = () => { const a = readAmount(input.value); if (a.maybe != null) return { text: `Did you mean ${money(a.maybe)}?`, maybe: a.maybe }; if (a.pence == null) return { text: input.value.trim() ? "I can't read that. Type it like 8 or 8.50." : "Type an amount, like 8 or 8.50." }; return a.pence > max ? { text: `${words(max)} is the most you can put here.` } : a; };
  const wrong = (r) => { say(`<p>${r.text}</p>${r.maybe != null ? `<button type="button" class="cn-btn" data-act="maybe" data-v="${r.maybe}">Yes, ${money(r.maybe)}</button>` : ""}`); input.focus(); };
  const typed = (p) => (p ? (p % 100 ? money(p) : gbp(p)).slice(1) : "");
  const mode = (on) => { typing = on; $(".cn-type").hidden = !on; wallet.hidden = $(".cn-put").hidden = on; $("[data-act=type]").textContent = on ? "Use money instead" : "Type it instead"; say(""); if (on) { input.value = typed(total()); input.focus(); } else { paint(); wallet.querySelector(".cn-p").focus({ preventScroll: true }); } $("[data-act=clear]").hidden = on || !pieces.length; };
  const set = (p) => { pieces = change(p); if (typing) input.value = typed(p); say(""); paint(); told(); };
  const ACT = { clear: () => { pieces = []; paint(); told(); wallet.querySelector(".cn-p").focus({ preventScroll: true }); }, type: () => { if (!typing) return mode(true); const r = read(); if (r.text && input.value.trim()) return wrong(r); pieces = change(r.pence ?? 0); mode(false); told(); }, maybe: (v) => { set(Number(v)); input.focus(); } };
  box.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.act) return ACT[b.dataset.act](b.dataset.v);
    if (b.dataset.p) wallet.contains(b) ? add(Number(b.dataset.p), b.getBoundingClientRect()) : back(Number(b.dataset.p));
  }, { signal: ctl.signal });
  input.addEventListener("input", () => { say(""); const r = read(); if (r.text) return; pieces = change(r.pence); onChange(r.pence); }, { signal: ctl.signal });
  box.addEventListener("keydown", (e) => { const g = e.target.closest(".cn-p") && e.target.closest(".cn-out, .cn-wallet"), all = g && [...g.querySelectorAll(".cn-p")], to = g && e.key in arrows && all[all.indexOf(e.target) + arrows[e.key]]; if (to) { e.preventDefault(); to.focus(); } }, { signal: ctl.signal });
  const inPut = (e) => { const b = $(".cn-put").getBoundingClientRect(); return e && e.clientX > b.left && e.clientX < b.right && e.clientY > b.top - 40 && e.clientY < b.bottom + 6; };
  carry(box, ctl.signal, { start: (el) => { el.dataset.dx = el.dataset.dy = 0; return [el]; }, over: (e) => $(".cn-put").classList.toggle("cn-over", !!inPut(e)),
    drop: (e, [el]) => { const p = Number(el.dataset.p), at = e && { left: e.clientX - el.offsetWidth / 2, top: e.clientY - el.offsetHeight / 2, width: el.offsetWidth, height: el.offsetHeight }; if (!e) return; if (wallet.contains(el)) { if (inPut(e)) add(p, at); } else if (!inPut(e)) back(p); } });
  $(".cn-total").dataset.at = total(); paint();
  return { get: () => { if (!typing) return total(); const r = read(); if (r.text) { wrong(r); return null; } return r.pence; }, set, say: (t) => say(`<p>${esc(t)}</p>`), close() { ctl.abort(); ro.disconnect(); box.remove(); } };
}
