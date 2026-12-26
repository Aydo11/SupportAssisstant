// The practice week as a place you play in: walk about, pick things up, carry them, go out, get on the bus. The rules, prices and
// minutes all come from engine.js and week.js through `host` (shell.js); this file only decides which thing in the world stands
// for which choice, and shows what happened. A choice is made first and shown after, so leaving half way never loses it.
import { options, lines, fill, facts, fits, pounds, replay } from "./engine.js";
import { FLAT, FLOOR, BLOCK, VAN, WHO, PRINTS, BASE, SKY, upFlat, upStreet, flatArt, streetArt, van, person2, piece, light, canvas, noise, handset, letter, jar, JAR, JARS } from "./flat.js";

// ================ The sums (no page needed, world.test.js plays them) ================
// Floor maps. A box is [x0, y0, x1, y1], in floor units. near: how close the person can get to one.
export const MAPS = {
  flat: { x0: 5, y0: 5, x1: FLOOR.w - 5, y1: FLOOR.d - 4, near: 4, solid: [[0, 0, 20, 22], [0, 24, 22, 104], [26, 0, 72, 23], [75, 8, 79, 12], [84, 1, 91, 8], [48, 40, 74, 62], [52, 76, 80, 102], [104, 90, 115, 101]] },
  street: { x0: -60, y0: 18, x1: 585, y1: 33, near: 2, solid: [[4, 16, 34, 25], [46, 30, 48, 32], [100, 15, 133, 27], [133, 15, 142, 22], [140, 28, 150, 34], [196, 28, 198, 30]] },
};
const blocked = (m, x, y) => x < m.x0 || y < m.y0 || x > m.x1 || y > m.y1 || m.solid.some(([a, b, c, d]) => x > a - m.near && x < c + m.near && y > b - m.near && y < d + m.near);
export const free = (m, [x, y]) => !blocked(m, x, y);
const seen = (m, a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 3); for (let i = 0; i <= n; i++) if (blocked(m, a[0] + ((b[0] - a[0]) * i) / (n || 1), a[1] + ((b[1] - a[1]) * i) / (n || 1))) return false; return true; };
const CELL = 2;
// The nearest place to stand, looking outwards in rings.
export function nearest(m, [x, y]) {
  const p = [Math.min(m.x1, Math.max(m.x0, x)), Math.min(m.y1, Math.max(m.y0, y))]; if (free(m, p)) return p;
  for (let r = 1; r < 60; r++) for (let i = 0; i < 16; i++) { const q = [p[0] + r * Math.cos((i * Math.PI) / 8), p[1] + r * Math.sin((i * Math.PI) / 8)]; if (free(m, q)) return q; }
  return p;
}
// The way there round the furniture: a list of corners to walk to. Searches a grid, then pulls it tight.
export function findPath(m, from, to) {
  const a = nearest(m, from), b = nearest(m, to); if (seen(m, a, b)) return [b];
  const W = Math.floor((m.x1 - m.x0) / CELL) + 1, H = Math.floor((m.y1 - m.y0) / CELL) + 1, cell = ([x, y]) => Math.round((x - m.x0) / CELL) + W * Math.round((y - m.y0) / CELL), at = (c) => [m.x0 + (c % W) * CELL, m.y0 + Math.floor(c / W) * CELL];
  const ok = (c) => free(m, at(c)), close = (p) => { let best = -1, far = Infinity; for (let c = 0; c < W * H; c++) { const [x, y] = at(c), d = Math.hypot(x - p[0], y - p[1]); if (d < far && ok(c)) { far = d; best = c; } } return best; };
  const start = ok(cell(a)) ? cell(a) : close(a), end = ok(cell(b)) ? cell(b) : close(b), cost = new Map([[start, 0]]), back = new Map(), open = [start], [ex, ey] = at(end), guess = (c) => { const [x, y] = at(c); return Math.hypot(ex - x, ey - y); };
  while (open.length) {
    let i = 0; for (let k = 1; k < open.length; k++) if (cost.get(open[k]) + guess(open[k]) < cost.get(open[i]) + guess(open[i])) i = k;
    const c = open.splice(i, 1)[0]; if (c === end) break;
    const cx = c % W, cy = Math.floor(c / W);
    for (let dx = -1; dx < 2; dx++) for (let dy = -1; dy < 2; dy++) {
      const x = cx + dx, y = cy + dy, n = x + W * y; if ((!dx && !dy) || x < 0 || y < 0 || x >= W || y >= H || !ok(n) || (dx && dy && (!ok(cx + dx + W * cy) || !ok(cx + W * y)))) continue;
      const g = cost.get(c) + Math.hypot(dx, dy) * CELL; if (g < (cost.get(n) ?? Infinity)) { if (!cost.has(n)) open.push(n); cost.set(n, g); back.set(n, c); }
    }
  }
  if (!cost.has(end)) return [];
  const way = [b]; for (let c = end; c !== undefined && c !== start; c = back.get(c)) way.unshift(at(c)); way.unshift(a);
  const out = []; for (let i = 0; i < way.length - 1;) { let j = way.length - 1; while (j > i + 1 && !seen(m, way[i], way[j])) j--; out.push(way[j]); i = j; }
  return out;
}
// Which thing in the world stands for a choice. Everything the engine offers must have one (world.test.js checks).
const THING = { set: "table", bus: "stop", ticket: "stop", two: "stop", "two-ticket": "stop", walk: "road", taxi: "rank", pay: "table", talk: "phone", kitchen: "cooker", cupboard: "cupboard" };
export const thingFor = (sc, step, id) => (sc.steps[step].place === "phone" ? "phone" : THING[id] ?? "");
// One line at a time: whole sentences, 12 words at most where the sentences allow it.
export const WORDS = 12;
const count = (t) => t.split(/\s+/).length;
export function oneAtATime(list) {
  const out = [];
  for (const text of list) { let now = ""; for (const s of text.split(/(?<=[.?!])\s+/)) { if (now && count(now) + count(s) > WORDS) { out.push(now); now = s; } else now = now ? `${now} ${s}` : s; } if (now) out.push(now); }
  return out;
}
// The lines that fit now, in their short form.
export const told = (list, s) => oneAtATime(lines((list ?? []).map((x) => (x.short ? { ...x, text: x.short } : x)), s));
// The moves that turn what is in the jars into what they want in them. Both add up to the same.
export function movesFor(purse, want) {
  const more = Object.keys(purse).map((k) => ({ k, d: want[k] - purse[k] })).filter((x) => x.d > 0), out = [];
  for (const from of Object.keys(purse)) { let give = purse[from] - want[from]; for (const m of more) { const p = Math.min(give, m.d); if (p > 0) { out.push({ move: p, from, to: m.k }); give -= p; m.d -= p; } } }
  return out;
}

// ================ The things you can touch ================
// mark: the shape that glows. stand: where the person goes. look: which way they face there [back, face].
const FLAT_THINGS = {
  table: { name: "Money jars", mark: ({ box }) => { box(52, 76, 17, 28, 26, 2, ["#fff", "#fff", "#fff"]); box(54, 78, 19, 26, 3, 12, ["#fff", "#fff", "#fff"]); }, stand: [66, 69], look: [false, 1] },
  letter: { name: "Letter", mark: (p) => letter(p, {}), stand: [101, 17], look: [true, 1] },
  phone: { name: "Phone", mark: (p) => handset(p, {}), stand: [57, 28], look: [true, 1] },
  cooker: { name: "Cooker", mark: ({ box }) => box(3, 72, 4, 17, 17, 20, ["#fff", "#fff", "#fff"]), stand: [28, 80], look: [true, -1] },
  cupboard: { name: "Cupboard", mark: ({ box }) => box(0, 79, 46, 10, 26, 22, ["#fff", "#fff", "#fff"]), stand: [28, 96], look: [true, -1] },
  door: { name: "Front door", mark: ({ fy }) => fy(95, 0, 0, 24, 62, "#fff"), stand: [107, 11], look: [true, 1] },
  calendar: { name: "Calendar", mark: ({ fy }) => fy(78, 0, 37, 15, 22, "#fff"), stand: [83, 18], look: [true, 1] },
  notebook: { name: "My real plan", mark: ({ box }) => box(51, 49, 11, 20, 8, 2, ["#fff", "#fff", "#fff"]), stand: [43, 54], look: [true, 1] },
  noticeboard: { name: "Noticeboard", mark: ({ fy }) => fy(38, 0, 38, 28, 24, "#fff"), stand: [46, 28], look: [true, 1] },
  fridge: { name: "Fridge", mark: ({ box }) => box(0, 2, 0, 20, 20, 55, ["#fff", "#fff", "#fff"]), stand: [29, 30], look: [true, -1] },
  kettle: { name: "Kettle", mark: ({ box }) => box(4, 27, 23, 7, 7, 9, ["#fff", "#fff", "#fff"]), stand: [28, 36], look: [true, -1] },
  lamp: { name: "Lamp", mark: ({ r, at }) => { const [x, y] = at(77, 10); r(x - 7, y - 50, 15, 10, "#fff"); r(x - 1, y - 40, 3, 40, "#fff"); }, stand: [78, 18], look: [true, -1] },
  sofa: { name: "Sofa", mark: ({ box }) => box(26, 0, 0, 46, 23, 20, ["#fff", "#fff", "#fff"]), stand: [42, 28], look: [false, -1] },
  picture: { name: "Picture", mark: ({ fy }) => fy(8, 0, 54, 16, 15, "#fff"), stand: [32, 28], look: [true, 1] },
  plant: { name: "Plant", mark: ({ box, at, r }) => { box(104, 90, 0, 11, 11, 10, ["#fff", "#fff", "#fff"]); const [x, y] = at(110, 96); r(x - 10, y - 44, 20, 36, "#fff"); }, stand: [98, 90], look: [false, 1] },
};
const STREET_THINGS = {
  home: { name: "Home", mark: ({ fy }) => fy(64, 15, 0, 11, 21, "#fff"), stand: [70, 20], look: [true, 1] },
  stop: { name: "Bus stop", mark: ({ box, fy }) => { box(148, 29, 0, 2, 2, 38, ["#fff", "#fff", "#fff"]); fy(143, 31, 28, 13, 11, "#fff"); box(140, 28, 0, 6, 5, 17, ["#fff", "#fff", "#fff"]); }, stand: [134, 31], look: [true, 1] },
  rank: { name: "Taxi rank", mark: ({ box }) => { box(0, 42, 0, 46, 16, 9, ["#fff", "#fff", "#fff"]); box(6, 43, 9, 27, 14, 8, ["#fff", "#fff", "#fff"]); }, stand: [40, 30], look: [false, -1] },
  road: { name: "Walk", mark: ({ box, fy }) => { box(196, 28, 0, 2, 2, 36, ["#fff", "#fff", "#fff"]); fy(196, 30, 27, 19, 6, "#fff"); }, stand: [189, 27], look: [true, 1] },
  shop: { name: "Shop", mark: ({ box }) => box(2, 0, 0, 56, 15, 42, ["#fff", "#fff", "#fff"]), stand: [42, 21], look: [true, -1] },
  centre: { name: "Health centre", mark: ({ fy }) => fy(506, 15, 0, 30, 28, "#fff"), stand: [521, 20], look: [true, 1], long: true },
};
export const THINGS = { flat: FLAT_THINGS, street: STREET_THINGS };
const DAYS = ["Tuesday", "Wednesday", "Thursday", "Friday"], CENTRE = 3; // the health centre is the third block along
const ease = { out: (t) => 1 - (1 - t) ** 4, both: (t) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2), line: (t) => t, soft: (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2), back: (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2 };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// ---------- Sound: made here, off until someone turns it on ----------
function sounds(on) {
  let ac = null;
  const go = () => { if (!on()) return null; try { ac ??= new AudioContext(); if (ac.state === "suspended") ac.resume(); return ac; } catch { return null; } };
  const tone = (f, ms, { type = "sine", gain = 0.08, to = f, at = 0 } = {}) => { const a = go(); if (!a) return; const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + at / 1000; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + ms / 1000); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000); o.connect(g).connect(a.destination); o.start(t); o.stop(t + ms / 1000); };
  const hiss = (ms, { f = 800, type = "lowpass", gain = 0.12, at = 0 } = {}) => { const a = go(); if (!a) return; const n = Math.ceil((a.sampleRate * ms) / 1000), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n); const s = a.createBufferSource(), q = a.createBiquadFilter(), g = a.createGain(); s.buffer = b; q.type = type; q.frequency.value = f; g.gain.value = gain; s.connect(q).connect(g).connect(a.destination); s.start(a.currentTime + at / 1000); };
  return { step: () => hiss(45, { f: 420, gain: 0.16 }), clink: () => { tone(2100 + Math.random() * 300, 160, { gain: 0.05 }); tone(3300, 110, { gain: 0.03, at: 12 }); }, pop: () => tone(420, 70, { to: 720, gain: 0.05 }), tap: () => tone(520, 45, { gain: 0.035, type: "triangle" }), buzz: () => { for (const at of [0, 130, 420, 550]) tone(155, 95, { type: "square", gain: 0.022, at }); }, paper: () => hiss(130, { f: 2600, type: "highpass", gain: 0.05 }),
    door: () => { hiss(90, { f: 260, gain: 0.3 }); tone(110, 120, { gain: 0.09, to: 70 }); }, print: () => { for (let i = 0; i < 6; i++) hiss(28, { f: 1900, type: "bandpass", gain: 0.09, at: i * 70 }); }, engine: (ms) => { tone(62, ms, { type: "sawtooth", gain: 0.03, to: 88 }); hiss(ms, { f: 180, gain: 0.12 }); }, steam: () => hiss(700, { f: 3200, type: "highpass", gain: 0.02 }) };
}

const SHUT = Symbol("shut"); // they closed the phone before choosing

// ================ The game ================
export function openWorld(root, host) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)"), ctl = new AbortController(), on = (el, ev, fn, o = {}) => el.addEventListener(ev, fn, { signal: ctl.signal, ...o });
  root.innerHTML = `<section class="wd" aria-label="My Week, the practice game"><header class="wd-top"><b class="wd-day"></b><span class="wd-prac">Practice</span><a class="wd-help" href="/support.html">Get support</a><button type="button" class="wd-menu-b" aria-expanded="false" aria-controls="wd-menu" data-w="menu">Menu</button></header>
    <div class="wd-play"><canvas class="wd-pic" aria-hidden="true"></canvas><div class="wd-things" role="group" aria-label="Things you can use. Arrow keys walk."></div><p class="wd-me" hidden></p><p class="wd-mins" hidden></p><div class="wd-sign" hidden><p></p><button type="button" class="wd-i" data-w="about" aria-label="More about this">i</button><button type="button" class="wd-next" data-w="next"><span class="mp-sr">Next line</span></button></div></div>
    <div class="wd-over"></div><div class="wd-card" hidden aria-hidden="true"><b></b></div><nav class="wd-menu" id="wd-menu" aria-label="Menu" hidden></nav></section>`;
  const $ = (q) => root.querySelector(q), el = $(".wd"), play = $(".wd-play"), pic = $(".wd-pic"), g = pic.getContext("2d"), box = $(".wd-things"), over = $(".wd-over"), sign = $(".wd-sign"), me = $(".wd-me"), menu = $(".wd-menu"), mins = $(".wd-mins"), card = $(".wd-card");
  const noise1 = sounds(() => host.me.sound);

  // ---------- What is going on ----------
  let at = "flat", day = 0, dusk = false, after = "", carry = "", leaving = "", token = 0, busy = false, rush = false, gone = false;
  let show = {}; // small things that are only for looking at: { door, fridge, lampOn, cooking, cupboard, leaf, letter, buzz }
  const who = { x: 74, y: 34, back: false, face: 1, step: 0, hold: "", sit: false, hide: false, reach: false, brolly: false }, cam = { x: 0, y: 0, k: 1, look: null, set: false };
  let art = null, stale = true, cars = [], items = [], bits = [], path = [], arrive = null, keys = new Set(), steps = 0, tweens = [], awake = 0, last = 0, frame = 0, hot = {}, near = "", W = 1, H = 1, dpr = 1;
  const sc = () => host.sc, st = () => host.state, step = () => sc().steps[st().step], done = (id) => st().log.some((e) => e.step === id && !e.moved);
  const up = (x, y, z = 0) => (at === "flat" ? upFlat(x, y, z) : upStreet(x, y, z)), map = () => MAPS[at], things = () => (at === "flat" ? FLAT_THINGS : STREET_THINGS);
  const rain = () => host.run.surprise === "bus" && day >= 1, sky = () => ({ evening: dusk, rain: rain() });
  const flags = () => { const s = st(), f = s.flags, total = Math.max(1, s.start), jars = {};
    for (const [k] of JARS) if (k in s.purse && (k !== "charge" || s.due) && !(k === "charge" && carry === "jar")) jars[k] = !done("plan") ? 0 : s.purse[k] ? Math.max(0.14, Math.min(1, s.purse[k] / (total * 0.42))) : 0;
    return { day, ...sky(), food: done("plan") && day === 1, ticket: !!f.ticket, lamp: host.me.lamp, print: host.me.print, away: true, phone: !!show.buzz, jars, money: !done("plan"), pinned: !!host.me.saved, game: true, board: true, busOff: !!f.busOff && day >= 1 && !show.wasOn, noEggs: host.run.surprise === "shop" && day >= 2, arrive: !!show.arrive, door: !!show.door, fridge: !!show.fridge, lampOn: show.lampOn ?? dusk, cooking: !!show.cooking, leaf: show.leaf ?? 0 }; };
  const redo = () => { stale = true; wake(300); };

  // ---------- Time: everything that moves is a tween, and it can all be hurried along or skipped ----------
  const wake = (ms = 0) => { awake = Math.max(awake, performance.now() + ms); if (!frame && !gone) { last = performance.now(); frame = requestAnimationFrame(loop); } };
  const tween = (ms, fn, e = ease.out) => new Promise((ok) => { if (gone) return; if (calm.matches || ms <= 0) { fn(1); redo(); return ok(); } tweens.push({ t: 0, ms, fn, e, ok }); wake(); });
  const wait = (ms) => tween(ms, () => {});
  function loop(now) {
    const dt = Math.min(50, now - last); last = now; frame = 0; if (gone) return;
    const moving = walkOn(dt);
    for (const w of [...tweens]) { w.t += dt * (rush ? 6 : 1); const f = Math.min(1, w.t / w.ms); w.fn(w.e(f)); if (f >= 1) { tweens = tweens.filter((x) => x !== w); w.ok(); } }
    for (const b of bits) { b.t += dt; b.x += (b.vx * dt) / 1000; b.y += (b.vy * dt) / 1000; b.vy += ((b.g ?? 0) * dt) / 1000; } bits = bits.filter((b) => b.t < b.ms);
    const look = camera(dt); paint(now);
    if (moving || tweens.length || bits.length || look || now < awake) frame = requestAnimationFrame(loop);
  }

  // ---------- Walking ----------
  const SPEED = 82; // floor units a second
  let pace = 0;
  function walkOn(dt) {
    if (keys.size && !busy && !full()) { // held arrows: straight up the screen is up the screen
      const [sx, sy] = [["ArrowLeft", -1, 0], ["ArrowRight", 1, 0], ["ArrowUp", 0, -1], ["ArrowDown", 0, 1]].reduce((a, [k, x, y]) => (keys.has(k) ? [a[0] + x, a[1] + y] : a), [0, 0]);
      if (sx || sy) { stand(); token++; arrive?.(false); arrive = null; path = []; const along = at === "street" ? [sx || sy, sx ? sy * 0.6 : 0] : [sx + 2 * sy, 2 * sy - sx], n = Math.hypot(...along), v = (SPEED * dt) / 1000, d = [(along[0] / n) * v, (along[1] / n) * v];
        if (at === "street" && !sx) { d[0] = 0; d[1] = sy * v; }
        turn(d); for (const go of [[d[0], d[1]], [d[0], 0], [0, d[1]]]) if ((go[0] || go[1]) && free(map(), [who.x + go[0], who.y + go[1]])) { who.x += go[0]; who.y += go[1]; break; }
        tread(v); return true; }
    }
    if (!path.length) { if (who.step && !leaving) { who.step = 0; puff(3); } pace = 0; return false; }
    pace = Math.min(1, pace + dt / 130); // a short push off, and easing down over the last few steps
    let left = path.reduce((t, p, i) => t + Math.hypot(p[0] - (i ? path[i - 1][0] : who.x), p[1] - (i ? path[i - 1][1] : who.y)), 0), go = (SPEED * pace * (rush ? 3 : 1) * Math.min(1, 0.45 + left / 16) * dt) / 1000;
    tread(go);
    while (go > 0 && path.length) { const [x, y] = path[0], far = Math.hypot(x - who.x, y - who.y); if (far <= go) { who.x = x; who.y = y; go -= far; path.shift(); if (path.length) turn([path[0][0] - x, path[0][1] - y]); } else { turn([x - who.x, y - who.y]); who.x += ((x - who.x) * go) / far; who.y += ((y - who.y) * go) / far; go = 0; } }
    if (!path.length) { who.step = 0; puff(3); const ok = arrive; arrive = null; ok?.(true); }
    return true;
  }
  const turn = ([dx, dy]) => { if (Math.abs(dx - dy) > 0.02) who.face = dx - dy < 0 ? -1 : 1; if (Math.abs(dx + dy) > 0.02) who.back = dx + dy < 0; };
  const tread = (d) => { const was = Math.floor(steps / 5.5); steps += d; const n = Math.floor(steps / 5.5); who.step = 1 + (n % 4); if (n !== was && n % 2 === 0) { puff(2); noise1.step(); } };
  const puff = (n) => { if (calm.matches) return; const [x, y] = up(who.x, who.y); for (let i = 0; i < n; i++) bits.push({ x: x - 3 + Math.random() * 6, y: y - 1, vx: (Math.random() - 0.5) * 16, vy: -5 - Math.random() * 6, t: 0, ms: 320, w: 2, c: at === "street" && rain() ? "#dfe8ee" : "#efe2c8" }); };
  const stand = () => { if (who.sit) { who.sit = false; redo(); } };
  function walkTo(p) { // true when they get there, false if they were sent somewhere else on the way
    token++; arrive?.(false); arrive = null; stand(); path = findPath(map(), [who.x, who.y], p); rush = false;
    if (calm.matches || !path.length) { if (path.length) { [who.x, who.y] = path.at(-1); turn([1, 1]); } path = []; redo(); return Promise.resolve(true); }
    wake(); return new Promise((ok) => { arrive = ok; });
  }

  // ---------- The camera: whole screen pixels for every art pixel, following a little behind ----------
  function fitIt() {
    dpr = devicePixelRatio || 1; const r = play.getBoundingClientRect(); W = Math.max(1, Math.round(r.width * dpr)); H = Math.max(1, Math.round(r.height * dpr)); pic.width = W; pic.height = H; pic.style.width = `${W / dpr}px`; pic.style.height = `${H / dpr}px`;
    cam.k = Math.max(1, Math.floor(at === "flat" ? Math.max(H / 232, W / 300) : Math.max(H / 245, W / 330))); cam.base = cam.k; cam.set = false; g.imageSmoothingEnabled = false; placeThings(); wake(100);
  }
  const strip = () => (over.querySelector(".is-end")?.offsetHeight ?? 0) * dpr; // the film strip lies over the bottom of the picture
  function aim() {
    const v = [W / cam.k, (H - strip()) / cam.k], c = cam.look ?? (() => { const [x, y] = up(who.x, who.y); return at === "flat" ? [x, y - 26] : [x + 8, y - 38]; })();
    if (at !== "flat") return c;
    const fitTo = (c0, view, size, pad) => (view >= size + pad * 2 ? size / 2 : Math.min(size + pad - view / 2, Math.max(view / 2 - pad, c0)));
    return [fitTo(c[0], v[0], FLAT.w, 8), fitTo(c[1], v[1], FLAT.h, 14) + (v[1] >= FLAT.h + 28 ? -7 : 0) + strip() / 2 / cam.k];
  }
  function camera(dt) {
    const [x, y] = aim(); if (!cam.set || calm.matches) { cam.x = x; cam.y = y; cam.set = true; return false; }
    const f = 1 - Math.exp((-dt * (cam.look ? 4.2 : 5.5)) / 1000), dx = x - cam.x, dy = y - cam.y; if (Math.hypot(dx, dy) < 0.15) return false;
    cam.x += dx * f; cam.y += dy * f; return true;
  }
  // Closer for the moment that matters, then back. The art is only ever drawn at whole sizes once it stops.
  const zoom = (by, ms = 420) => { const from = cam.k, to = by === 1 ? cam.base : Math.round(cam.base * by); return tween(ms, (f) => { cam.k = f >= 1 ? to : from + (to - from) * f; }, ease.both); };
  const lookAt = async (p, ms = 900) => { if (calm.matches) return; cam.look = p; await wait(ms); cam.look = null; wake(700); };

  // ---------- Painting ----------
  const lit = canvas(WHO.w, WHO.h), lg = lit.getContext("2d", { willReadFrequently: true });
  let litKey = "";
  const seq = (n) => (n === CENTRE ? "health" : n === 0 ? "home" : n % 2 ? "a" : "b"); // the blocks along the street
  function paint(now) {
    if (stale) { stale = false; art = at === "flat" ? flatArt(flags()) : streetArt(flags(), ["home", "a", "b", "health"]); litKey = ""; }
    const k = cam.k, ox = Math.round(W / 2 - cam.x * k), oy = Math.round(H / 2 - cam.y * k), s = sky();
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = SKY(s); g.fillRect(0, 0, W, H); g.setTransform(k, 0, 0, k, ox, oy);
    const beat = now < awake && !calm.matches ? 0.5 + 0.5 * Math.sin(now / 260) : 0.6, thing = things();
    const glow = (front) => { if (busy) return; for (const id of Object.keys(hot)) { const t = thing[id]; if (!t || !marks[id] || marks[id].b.hidden) continue; const h = halo(id); g.globalAlpha = 0.45 + 0.55 * beat; g.drawImage(h.c, h.x, h.y); g.globalAlpha = 1; } };
    if (at === "flat") {
      g.drawImage(art.back, 0, 0); glow(false);
      if (!show.held) small("phone", handset, show.buzz && !calm.matches ? Math.round(Math.sin(now / 28)) : 0, 0, { phone: !!show.buzz });
      if (show.letter) small("letter", letter, show.letter.dx ?? 0, -(show.letter.z ?? 0), { paid: !!show.letter.paid });
      const front = art.front, behind = (o) => !(who.x >= o.x1 || who.y >= o.y1);
      for (const o of front) if (!behind(o)) g.drawImage(o.c, 0, 0);
      person(); for (const o of front) if (behind(o)) g.drawImage(o.c, 0, 0);
      if (show.buzz) { const [x, y] = upFlat(57, 15, 13), n = calm.matches ? 1 : Math.floor(now / 170) % 3; g.fillStyle = "#eaf6ff"; for (let i = 0; i <= n; i++) for (const d of [-1, 1]) g.fillRect(x + d * (8 + i * 3) - (d < 0 ? 1 : 0), y - 5 - i, 1, 5 + i * 2); }
    } else {
      const L = BLOCK.long, half = W / k / 2 + 30, first = Math.floor((cam.x - half - BLOCK.w) / L), stop = Math.ceil((cam.x + half) / L), each = (fn) => { for (let n = first; n <= stop; n++) fn(n, n * L, (n * L) / 2); };
      each((n, x, y) => g.drawImage(art.ground, x, y)); each((n, x, y) => g.drawImage(art.rows, x, y)); each((n, x, y) => g.drawImage(art.blocks[seq(n)].back, x, y)); glow(false);
      const posts = [["taxiRank", 46, 30, 48, 32], ["stopPole", 140, 28, 150, 33], ["signpost", 196, 28, 198, 30]], behind = ([, , , x1, y1]) => !(who.x >= x1 || who.y >= y1);
      for (const p of posts) if (!behind(p)) g.drawImage(art.posts[p[0]], 0, 0);
      person(); for (const p of posts) if (behind(p)) g.drawImage(art.posts[p[0]], 0, 0);
      for (const c of cars) { const [x, y] = upStreet(c.x, 0); g.drawImage(van(c.kind, { ...s, wheel: Math.floor(c.x / 7) % 2 ? 1 : 0, rider: !!c.rider, lampLit: !!c.lampLit }), x - VAN.ox, y - VAN.oy + (c.bob ?? 0)); }
      each((n, x, y) => g.drawImage(art.blocks[seq(n)].front, x, y));
    }
    for (const i of items) { g.save(); g.translate(i.x, i.y); if (i.turn) g.rotate(i.turn); if (i.scale) g.scale(i.scale, i.scale); g.globalAlpha = i.alpha ?? 1; i.draw((x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); }); g.restore(); }
    for (const b of bits) { const f = 1 - b.t / b.ms; g.globalAlpha = Math.min(1, f * 1.6) * (b.a ?? 0.85); g.fillStyle = b.c; g.fillRect(Math.round(b.x), Math.round(b.y), b.w, b.h ?? b.w); } g.globalAlpha = 1;
    if (at === "street" && s.rain) { const t = calm.matches ? 0 : now / 1000, vw = W / k, vh = H / k, x0 = -ox / k, y0 = -oy / k; g.fillStyle = s.evening ? "rgba(225,236,242,.4)" : "rgba(240,247,250,.7)"; for (let n = 0; n < 110; n++) { const u = (noise(n, 21) * vw + ((t * 26) % vw)) % vw, v = (noise(n, 22) * vh + ((t * (190 + (n % 5) * 22)) % vh)) % vh; g.fillRect(Math.round(x0 + vw - u), Math.round(y0 + v), 1, 4 + (n % 3)); } }
    placeAll(k, ox, oy);
  }
  const small = (name, draw, dx, dy, s) => { const c = piece(name, FLAT, draw, s, Object.keys(s).join(" ")); g.drawImage(c, dx, dy); };
  function person() {
    if (who.hide) return; const [x, y] = up(who.x, who.y), pose = { back: !!who.back, face: who.face, step: who.step, coat: at === "street", hold: who.hold, sit: who.sit, reach: who.reach, brolly: who.brolly, blink: !calm.matches && performance.now() % 3100 < 120 }, key = `${JSON.stringify(pose)}${Math.round(x / 3)},${Math.round(y / 3)}`;
    if (key !== litKey) { litKey = key; lg.clearRect(0, 0, WHO.w, WHO.h); lg.drawImage(person2(pose), 0, 0); light(lg, WHO, art.base, art.glows, Math.round(x) - WHO.ox, Math.round(y) - WHO.oy); } // lit by the lamp they are walking past
    const lift = who.sit ? 7 : 0, q = (v) => Math.round(v * cam.k) / cam.k;
    g.fillStyle = "rgba(50,30,24,.26)"; if (!who.sit) { g.fillRect(q(x - 7), q(y - 2), 14, 4); g.fillRect(q(x - 5), q(y - 3), 10, 6); }
    g.drawImage(lit, q(x - WHO.ox), q(y - WHO.oy - lift));
  }
  // A glowing edge round a thing, made once from its shape
  const halos = new Map();
  function shape(id) {
    const key = `${at} ${id}`; if (halos.has(key)) return halos.get(key);
    const t = things()[id], size = at === "flat" ? FLAT : t.long ? { w: 160, h: 110, ox: -430, oy: -200 } : { w: 330, h: 230, ox: 130, oy: 80 }, c = piece(`mark ${key}`, size, t.mark, {}, "", ""), d = c.getContext("2d").getImageData(0, 0, size.w, size.h).data, b = [1e4, 1e4, 0, 0], base = at === "flat" ? FLAT : BLOCK;
    for (let y = 0; y < size.h; y++) for (let x = 0; x < size.w; x++) if (d[(y * size.w + x) * 4 + 3]) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x + 1); b[3] = Math.max(b[3], y + 1); }
    const w = b[2] - b[0] + 6, h = b[3] - b[1] + 6, o = canvas(w, h), q = o.getContext("2d"), tint = canvas(w, h), tg = tint.getContext("2d"), ring = (r, col, a) => { tg.globalCompositeOperation = "source-over"; tg.clearRect(0, 0, w, h); tg.drawImage(c, 3 - b[0], 3 - b[1]); tg.globalCompositeOperation = "source-in"; tg.fillStyle = col; tg.fillRect(0, 0, w, h); q.globalAlpha = a; for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) if (Math.hypot(dx, dy) <= r + 0.5) q.drawImage(tint, dx, dy); };
    ring(2, "#ffd98a", 0.35); q.globalAlpha = 1; ring(1, "#fff1c2", 1); q.globalCompositeOperation = "destination-out"; q.globalAlpha = 1; q.drawImage(c, 3 - b[0], 3 - b[1]);
    const ex = base.ox - size.ox, ey = base.oy - size.oy, out = { c: o, x: b[0] - 3 + ex, y: b[1] - 3 + ey, box: [b[0] + ex, b[1] + ey, b[2] + ex, b[3] + ey] }; halos.set(key, out); return out;
  }
  const halo = shape;

  // ---------- Buttons over the things, so a finger, the Tab key and a screen reader all reach them ----------
  let made = "", marks = {};
  function placeThings() {
    if (made !== at) { made = at; marks = {}; box.replaceChildren(...Object.entries(things()).map(([id, t]) => { const b = document.createElement("button"); b.type = "button"; b.className = "wd-thing"; b.dataset.id = id; b.innerHTML = '<span class="wd-tag"><b></b><small></small></span>'; marks[id] = { b, tag: b.firstChild, t, w: 0 }; return b; })); }
    for (const [id, m] of Object.entries(marks)) { const [x0, y0, x1, y1] = shape(id).box, k = cam.k / dpr, w = Math.max(44, (x1 - x0) * k), h = Math.max(44, (y1 - y0) * k); Object.assign(m, { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w, h, seenAt: "" }); m.b.style.width = `${w}px`; m.b.style.height = `${h}px`; m.b.style.setProperty("--z", Math.round(1e4 - Math.sqrt(w * h))); }
    names();
  }
  // What matters next, and on which thing: { thing: { tag, cost, choice, short } }
  function whatNext() {
    const s = st(), id = s.step, out = {}; if (leaving) return out;
    if (after === "home") return at === "street" ? (show.arrive ? { centre: { tag: "Head home" } } : { home: { tag: "Go home" } }) : out;
    if (after === "night") return at === "flat" ? { calendar: { tag: "Next day" } } : { home: { tag: "Go home" } };
    if (show.nurse) return { phone: { tag: "Answer" } };
    if (id === "end") return at === "flat" && dusk && show.kept === undefined ? { noticeboard: { tag: "Keep one thing" } } : out;
    const open = options(sc(), s), outside = id === "travel" || id === "go";
    if (outside && at === "flat") return { door: { tag: "Go out" } }; if (!outside && at === "street") return { home: { tag: "Go home" } };
    if (id === "charge" && !carry) return { letter: { tag: "Letter" } };
    for (const c of open) { const t = thingFor(sc(), id, c.id), x = { tag: c.tap ?? c.label, cost: c.short ? `${pounds(c.short)} short` : c.cost ?? "", choice: c.id, short: c.short };
      if (t === "phone" && id !== "charge") out.phone = { tag: "Phone" }; else if (id === "charge" && c.id === "pay" && carry === "jar") out.letter = x; else out[t] = x; }
    if (id === "plan") out.table = { tag: fill(step().title, s) };
    return out;
  }
  function names() {
    hot = whatNext(); wake(5000); // the glow is alive for five seconds, then it rests
    for (const [id, m] of Object.entries(marks)) {
      const h = hot[id], name = h?.tag ?? m.t.name; m.b.querySelector("b").textContent = name; m.b.querySelector("small").textContent = h?.cost ?? ""; m.b.classList.toggle("is-hot", !!h); m.b.classList.toggle("is-short", !!h?.short);
      m.b.setAttribute("aria-label", [h && h.tag !== m.t.name ? `${m.t.name}: ${h.tag}` : name, h?.cost].filter(Boolean).join(". ") + (h ? ". Next in your week" : "")); m.tw = 0;
      m.b.hidden = (id === "letter" && !show.letter) || (id === "table" && !done("plan") && !h) || (id === "phone" && !!show.held) || (id === "centre" && !h);
    }
    $(".wd-day").textContent = dusk ? `${DAYS[day].slice(0, 3)} evening` : DAYS[day]; el.dataset.light = dusk ? "evening" : rain() ? "rain" : "day"; el.dataset.at = at;
  }
  const rank = (m) => (m.b.classList.contains("is-hot") ? (m.away ? 1 : 0) : 2); // what matters gets its place first
  function placeAll(k, ox, oy) { // follows the camera. A thing that matters and is off the screen waits at the edge of it
    const c = k / dpr, vw = W / dpr, vh = H / dpr, low = strip() / dpr + 12, roof = sign.hidden ? 0 : sign.offsetHeight + 12;
    const taken = []; // signs waiting at the edge step down out of the way of the others
    for (const m of Object.values(marks).sort((a, b) => rank(a) - rank(b))) {
      if (m.b.hidden) continue; const isHot = m.b.classList.contains("is-hot"); let x = m.cx * c + ox / dpr, y = m.cy * c + oy / dpr;
      if (isHot || m.b.classList.contains("is-near") || m.b === document.activeElement) m.tw ||= m.tag.offsetWidth;
      const away = isHot && (x < 8 || x > vw - 8 || y < 30 + roof || y > vh - low); m.b.classList.toggle("is-edge", away); m.away = away;
      if (away) { const tx = x, ty = y; x = Math.max(30, Math.min(vw - 30, x)); y = Math.max(roof + 40, Math.min(vh - low - 24, y)); m.b.dataset.way = Math.abs(tx - x) >= Math.abs(ty - y) ? (tx < x ? "left" : "right") : ty < y ? "up" : "down"; }
      if (m.tw) { const w = m.tw / 2 + 4, mid = Math.max(w, Math.min(vw - w, x)), top = away ? y - 24 : y - m.h / 2 - 58; let t = top; if (!isHot) m.b.classList.toggle("is-under", taken.some(([a, b, c1]) => Math.abs(a - mid) < w + b && Math.abs(c1 - t) < 46)); if (away) for (const [a, b, c1] of taken) if (Math.abs(a - mid) < w + b && Math.abs(c1 - t) < 52) t = t < c1 - 16 && c1 > 116 ? c1 - 52 : c1 + 52; y += t - top; if (isHot) { m.b.classList.remove("is-under"); taken.push([mid, w, t]); } }
      const key = `${Math.round(x * dpr)},${Math.round(y * dpr)},${m.tw}`; if (key === m.seenAt) continue; m.seenAt = key;
      m.b.style.transform = `translate(${Math.round((x - (away ? 22 : m.w / 2)) * dpr) / dpr}px,${Math.round((y - (away ? 22 : m.h / 2)) * dpr) / dpr}px)`;
      const hw = (m.tw || 0) / 2 + 6, dx = Math.max(hw - x, Math.min(0, vw - hw - x)), high = y - m.h / 2 - 54 < (Math.abs(x - vw / 2) < sign.offsetWidth / 2 + hw ? roof : 0); m.tag.style.left = `calc(50% + ${Math.round(x < hw ? hw - x : dx)}px)`; m.b.classList.toggle("is-low", high);
    }
    if (!me.hidden) { const [x, y] = who.hide && me.car ? [upStreet(me.car.x + 30, 42)[0], upStreet(me.car.x + 30, 42)[1] - 34] : up(who.x, who.y), h = me.offsetWidth / 2 + 8; me.style.transform = `translate(${Math.round(Math.max(h, Math.min(vw - h, x * c + ox / dpr)))}px,${Math.round(Math.max(me.offsetHeight + 8 + (sign.hidden ? 0 : sign.offsetHeight + 12), (y - (who.sit ? 40 : 48)) * c + oy / dpr))}px)`; }
  }

  // ---------- Words: one line at a time ----------
  let queue = [], src = [];
  function tell(list, ids = []) { queue = [...list]; src = ids.filter(Boolean); nextLine(); }
  function nextLine() {
    const t = queue.shift(); sign.hidden = !t; if (!t) return wake(200);
    sign.querySelector("p").textContent = t; sign.classList.toggle("has-more", queue.length > 0); $(".wd-next").hidden = !queue.length; $(".wd-i").hidden = !src.length; host.say(t);
    if (!calm.matches) { sign.classList.remove("is-new"); void sign.offsetWidth; sign.classList.add("is-new"); } wake(200);
  }
  const hush = () => { queue = []; sign.hidden = true; me.hidden = true; };
  const talk = async (t, ms = 1500, car = null) => { me.textContent = t; me.hidden = false; me.car = car; host.say(t); noise1.pop(); wake(200); await wait(ms); me.hidden = true; };
  const float = (t, [x, y]) => { const f = document.createElement("span"); f.className = "wd-float"; f.textContent = t; f.style.left = `${(x * cam.k + W / 2 - cam.x * cam.k) / dpr}px`; f.style.top = `${(y * cam.k + H / 2 - cam.y * cam.k) / dpr}px`; play.append(f); setTimeout(() => f.remove(), 1500); };

  // ---------- Small things that fly about ----------
  const coin = (c = "#e6c376") => (r) => { r(-2, -2, 4, 4, "#8a6a34"); r(-1, -2, 3, 3, c); r(-1, -2, 1, 1, "#fff3d0"); };
  const ticketArt = (r) => { r(-12, -7, 24, 14, "rgba(52,36,34,.62)"); r(-11, -6, 22, 12, "#fffaf0"); r(-11, -6, 5, 12, "#a5483b"); for (const [y, w] of [[-3, 11], [0, 13], [3, 8]]) r(-4, y, w, 1, "#8fa3b2"); r(6, -4, 3, 3, "#205b61"); for (let y = -5; y < 6; y += 2) r(-6, y, 1, 1, "#d8d2c4"); };
  const hop = async (i, from, to, ms, high = 20) => { items.push(i); await tween(ms, (f) => { i.x = from[0] + (to[0] - from[0]) * f; i.y = from[1] + (to[1] - from[1]) * f - Math.sin(Math.PI * f) * high; }, ease.soft); items = items.filter((x) => x !== i); };
  const spark = ([x, y], n = 6, c = "#fff1c2") => { if (calm.matches) return; for (let i = 0; i < n; i++) { const a = (i / n) * 6.28; bits.push({ x, y, vx: Math.cos(a) * 30, vy: Math.sin(a) * 22 - 10, g: 60, t: 0, ms: 380, w: 1, c }); } wake(400); };
  const hand = () => { const [x, y] = up(who.x, who.y); return [x + who.face * 8, y - 26]; };

  // ---------- Making a choice ----------
  // The engine first, then the picture. Gives back the entry, and what it changed next to the way they did it before.
  function pick(p) { const got = host.choose(p); queue = []; sign.hidden = true; carry = ""; who.hold = ""; redo(); return got; }
  const wordsFor = ({ e, line }, extra = []) => { const c = sc().steps[e.step].choices.find((x) => x.id === e.id); return { list: [...(line ? [line] : []), ...told(c.say, st()), ...extra], ids: [...(c.sources ?? []), c.official] }; };
  const tellChoice = (got) => { const w = wordsFor(got); tell(w.list, w.ids); };
  function settle() { // what has to happen before the next step can start
    const id = st().step, next = id === "end" ? 3 : DAYS.indexOf(step().day);
    after = at === "street" ? (id === "end" || next !== day ? "home" : "") : id === "end" && day === 3 ? "" : next !== day ? "night" : ""; names();
  }
  async function busyWith(fn) { busy = true; rush = false; el.classList.add("is-busy"); try { await fn(); } catch (e) { if (e !== SHUT) { console.error(e); host.words(); } } finally { busy = false; rush = false; el.classList.remove("is-busy"); if (!gone) names(); } }

  // Paper money and jars, by coins.js. pots: what is in each jar now, or nothing for the first share out
  async function jars(pots, finish) {
    const mod = await import("./coins.js").catch(() => null); if (!mod?.openJars) return host.words();
    const s = st(), t = sc().steps.plan.tips, all = Object.entries(sc().pots).filter(([k]) => k !== "charge" || s.due), order = [...all.filter(([k]) => k !== "left"), ...all.filter(([k]) => k === "left")];
    let was = JSON.stringify(pots ?? {}); const room = openRoom("Money jars", "wd-jars", { shut: () => { part?.close?.(); closeRoom(); names(); } });
    const part = mod.openJars(room, { pence: Object.values(s.purse).reduce((a, b) => a + b, 0), value: pots ?? {}, light: el.dataset.light, jars: order.map(([id, label]) => ({ id, label, tip: t[id] ? fill(t[id], s) : "For when something changes", need: id === "charge" ? s.due : 0 })),
      onChange: (v) => { const now = JSON.stringify(v); if (now !== was) noise1.clink(); was = now; }, onDone: (v) => { part?.close?.(); closeRoom(); finish(v); } });
  }
  const moveMoney = () => jars(st().purse, (v) => { const all = movesFor(st().purse, { ...st().purse, ...v }); try { for (const m of all) host.choose(m); } catch { return host.words(); } redo(); names(); tell([all.length ? "You moved your money." : "The jars stay as they were."]); });

  // ---------- Rooms: anything that fills the screen (jars, phone, kitchen, the film strip) ----------
  let from = null;
  const full = () => over.firstElementChild && !over.firstElementChild.soft; // soft: a room that leaves the flat free to walk in
  function openRoom(label, cls, { shut = null, soft = false } = {}) {
    from = document.activeElement; hush(); keys.clear(); menuOpen(false); const r = document.createElement("div"); r.className = `wd-room ${cls}`; r.setAttribute("role", "region"); r.setAttribute("aria-label", label); r.tabIndex = -1; r.shut = shut; r.soft = soft; over.replaceChildren(r); play.inert = !soft; r.focus({ preventScroll: true }); return r;
  }
  function closeRoom() { over.replaceChildren(); play.inert = false; if (from?.isConnected && !from.hidden && from !== document.body) from.focus({ preventScroll: true }); else play.focus({ preventScroll: true }); from = null; redo(); }

  // ---------- The phone ----------
  let byKeys = false;
  const pause = (ms) => (calm.matches ? Promise.resolve() : new Promise((ok) => setTimeout(ok, rush ? 60 : ms)));
  function phone(name, sub) {
    let drop = null; const r = openRoom("Phone", "wd-phone", { shut: () => { if (!drop) return; putDown(); drop(SHUT); } });
    r.innerHTML = `<div class="wd-hand"><div class="wd-screen"><header><b>${esc(name)}</b><small>${esc(sub)}</small><button type="button" class="wd-clue" hidden>Clue</button><button type="button" class="wd-x" data-w="shut" aria-label="Put the phone down" hidden>✕</button></header><ol class="wd-chat" aria-live="polite"></ol><div class="wd-says"></div></div></div>`;
    const chat = r.querySelector(".wd-chat"), says = r.querySelector(".wd-says"), add = (cls, html) => { const li = document.createElement("li"); li.className = cls; li.innerHTML = html; chat.append(li); chat.scrollTop = chat.scrollHeight; return li; };
    const p = { r, says, sub: (t) => { r.querySelector("small").textContent = t; }, title: (t) => { r.querySelector("header b").textContent = t; },
      note: async (list) => { for (const t of list) { add("is-note", esc(t)); await pause(700); } },
      me: async (list) => { for (const t of list) { add("is-me", `<span class="mp-sr">You: </span>${esc(t)}`); noise1.pop(); await pause(620); } },
      them: async (list) => { for (const t of list) { const li = add("is-them is-typing", '<i></i><i></i><i></i><span class="mp-sr">Typing</span>'); await pause(850); li.className = "is-them"; li.innerHTML = `<span class="mp-sr">${esc(name)}: </span>${esc(t)}`; noise1.pop(); chat.scrollTop = chat.scrollHeight; await pause(420); } },
      // What you could say or do. Gives back the one they tapped.
      ask: (list) => new Promise((ok, no) => { drop = no; rush = false; r.querySelector(".wd-x").hidden = false; says.innerHTML = list.map((x) => `<button type="button" class="${x.kind ?? "wd-say"}" data-say="${esc(x.id)}">${esc(x.text)}</button>`).join(""); chat.scrollTop = chat.scrollHeight; says.onclick = (e) => { const b = e.target.closest("[data-say]"); if (!b) return; noise1.tap(); drop = null; r.querySelector(".wd-x").hidden = true; says.innerHTML = ""; r.focus({ preventScroll: true }); ok(b.dataset.say); }; if (byKeys) says.firstElementChild?.focus(); }) };
    chat.onclick = () => { rush = true; }; // tap the talk to hurry it along
    return p;
  }
  const pickUp = async () => { show.held = true; show.buzz = false; who.hold = "phone"; who.reach = false; redo(); await wait(260); };
  function putDown() { if (!over.querySelector(".wd-phone")) return; closeRoom(); show.held = false; who.hold = ""; redo(); names(); }
  const short = (c) => c.tap ?? c.label;
  async function phoneStep() {
    const s0 = st(), id = s0.step, stp = step(), G = stp.game;
    await pickUp();
    if (id === "text") {
      const [who1, ...rest] = lines(stp.message, s0)[0].split(": "), text = rest.join(": "), p = phone(who1, "Text message"), tw = stp.twist && fits(stp.twist.if, facts(s0)) ? stp.twist : null;
      await p.them(oneAtATime([text[0].toUpperCase() + text.slice(1)])); if (tw) await p.note(told(tw.affects, s0));
      if (tw) { const b = p.r.querySelector(".wd-clue"); b.hidden = false; b.onclick = () => { b.hidden = true; p.note(told(tw.clue, s0)); }; }
      const open = options(sc(), s0), no = open.find((c) => !c.speech), what = await p.ask([{ id: "ring", text: `Ring the ${G.from.toLowerCase()}`, kind: "wd-ring" }, { id: no.id, text: short(no), kind: "wd-down" }]);
      p.r.querySelector(".wd-clue").hidden = true;
      if (what !== "ring") { const got = pick({ choice: no.id }); putDown(); tellChoice(got); return settle(); }
      p.title(G.from); p.sub("Calling"); p.r.querySelector(".wd-chat").replaceChildren(); p.r.classList.add("is-call"); noise1.buzz(); await pause(1100); p.sub("On the phone"); await p.them(["Hello, health centre."]);
      const say1 = await p.ask(open.filter((c) => c.speech).map((c) => ({ id: c.id, text: short(c) }))), c1 = open.find((c) => c.id === say1), got = pick({ choice: say1 });
      await p.me(oneAtATime([c1.label])); await p.note(wordsFor(got).list.slice(0, 2)); return offer(p);
    }
    const p = phone(G.from, "On the phone"); p.r.classList.add("is-call"); return offer(p);
  }
  async function offer(p) {
    const s = st(), open = options(sc(), s), old = [...p.r.querySelectorAll(".wd-chat li")]; old.slice(0, Math.max(0, old.length - 1 - p.r.querySelectorAll(".is-note").length)).forEach((li) => li.remove()); await p.them(told(step().message, s)); // only the last thing said stays up
    const c = open.find((x) => x.id === "keep") && (await p.ask(open.map((x) => ({ id: x.id, text: short(x) })))), got = pick({ choice: c }); await p.me([short(open.find((x) => x.id === c))]); await p.them(["That's fine. Goodbye."]); await pause(500);
    putDown(); tellChoice(got); settle();
  }
  async function askWorker() {
    const G = step().game, c = options(sc(), st()).find((x) => x.id === "talk"); await pickUp(); const p = phone("Your support worker", "Calling"); p.r.classList.add("is-call"); noise1.buzz(); await pause(900); p.sub("On the phone"); await p.them(["Hello. How can I help?"]);
    const what = await p.ask([{ id: "talk", text: G.ask }, { id: "no", text: "Never mind. I'll pay it.", kind: "wd-down" }]);
    if (what === "no") { putDown(); return names(); }
    const got = pick({ choice: c.id }); show.letter = null; await p.me([G.ask]); await p.them(G.heard); await pause(500); putDown(); tellChoice(got); settle(); later();
  }
  // The nurse's call on Friday, when they asked for a phone appointment
  async function nurse() { const [hi, yes, end] = sc().end.game.call; show.nurse = false; await pickUp(); const p = phone("Health centre", "On the phone"); p.r.classList.add("is-call"); await p.them([hi]); await p.ask([{ id: "yes", text: yes }]); await p.me([yes]); await pause(500); putDown(); tell([end]); await wait(1800); return evening(); }

  // ---------- The letter ----------
  async function letterDrops() { if (show.letter && !show.letter.z) return; show.letter = { z: 34, dx: 0 }; noise1.door(); lookAt(upFlat(100, 14, 14), 1300); await tween(620, (f) => { show.letter = { z: 34 * (1 - f), dx: Math.sin(f * 9) * 4 * (1 - f) }; }, (t) => t * t); show.letter = { z: 0 }; noise1.paper(); names(); }
  // Money out of the jar and into the envelope, a coin at a time
  async function payHere(spotAt) {
    const need = options(sc(), st()).find((c) => c.id === "pay"); if (need.short) return tooShort(need.short);
    const due = need.cost, got = pick({ choice: "pay" }), [ex, ey] = spotAt; carry = "jar"; redo(); // the jar is in the air, so not on the table
    const held = { draw: (r) => jar(r, -4, -6, held.fill, JAR.charge), fill: 1, x: ex - 8, y: ey - 24 }, env = { x: ex, y: ey, scale: 1, draw: (r) => { r(-9, -6, 18, 12, "rgba(52,36,34,.62)"); r(-8, -5, 16, 10, "#fffaf0"); if (env.shut) { r(-8, -5, 16, 1, "#ddd5c3"); for (let i = 0; i < 5; i++) { r(-8 + i, -4 + i, 1, 1, "#c4bba7"); r(7 - i, -4 + i, 1, 1, "#c4bba7"); } r(-3, -1, 6, 4, "#205b61"); r(-2, 1, 1, 1, "#fff"); r(-1, 2, 1, 1, "#fff"); r(0, 1, 1, 1, "#fff"); r(1, 0, 1, 1, "#fff"); } else { r(-8, -5, 16, 3, "#8a7a66"); r(5, 1, 2, 2, "#c0523f"); } } };
    show.letter = null; items.push(env, held); who.reach = true; await tween(260, (f) => { held.turn = 1.75 * f; }, ease.out);
    for (let i = 0; i < 7; i++) { held.fill = 1 - (i + 1) / 7; hop({ draw: coin(i % 3 ? "#e6c376" : "#d7dcdc") }, [held.x + 6, held.y + 3], [ex, ey - 3], 260, 5).then(() => { noise1.clink(); env.y = ey + 1; wait(60).then(() => { env.y = ey; }); spark([ex, ey - 4], 4); }); await wait(120); }
    await wait(240); await tween(200, (f) => { held.turn = 1.75 * (1 - f); }); float(`−${due}`, [ex, ey - 14]); env.shut = true; noise1.paper(); await wait(420); who.reach = false;
    items = items.filter((x) => x !== held); carry = ""; redo(); await tween(420, (f) => { env.x = ex + 26 * f; env.y = ey - 30 * f; env.alpha = 1 - f; }, ease.soft); items = items.filter((x) => x !== env);
    tellChoice(got); settle(); later();
  }
  async function tooShort(p) { noise1.tap(); tell([`You need ${pounds(p)} more. Move money between your jars.`]); await wait(2000); return moveMoney(); }
  // The phone goes a little while after the letter is dealt with
  const later = async () => { if (st().step !== "text" || day !== 1) return; const my = ++laterId; await wait(1700); if (my === laterId && !gone && st().step === "text") buzz(); };
  let laterId = 0, used = ""; // used: what they have just used needs no name tag on top of it
  async function buzz() { if (show.held || busy) return; show.buzz = true; noise1.buzz(); redo(); names(); if (!queue.length) tell(told(step().game.start, st())); lookAt(upFlat(57, 20, 20), 1100); if (navigator.vibrate && host.me.sound) navigator.vibrate([90, 60, 90]); }

  // ---------- Going out and coming in ----------
  async function out() {
    show.door = true; noise1.door(); redo(); await wait(200); leaving = "out"; const y0 = who.y; who.back = true; turn([0, -1]); await tween(420, (f) => { who.y = y0 - (y0 - 1) * f; who.step = 1 + (Math.floor(f * 6) % 4); }, ease.line);
    await wipe(() => { show.door = false; place("street", [70, 18]); who.back = false; who.face = -1; }); leaving = ""; names(); await whenOut();
  }
  function whenOut() { const s = st(), G = step()?.game; if (after) return; if (s.step === "travel" || s.step === "go") tell([...told(G.out, s), ...(s.step === "go" ? ["How do you get there?"] : [])], step().sources); if (s.step === "go") { if (s.flags.busOff) return boardTurns(); else lookAt(upStreet(120, 24, 20), 1500); } }
  // What changed is seen: close up on the board at the stop as the number 14 goes red
  async function boardTurns() { await busyWith(async () => { show.wasOn = true; redo(); await wait(260); cam.look = upStreet(110, 20, 16); await zoom(2, 620); await wait(420); show.wasOn = false; noise1.buzz(); redo(); spark(upStreet(112, 20, 26), 8, "#e2725c"); await wait(1300); cam.look = null; await zoom(1, 480); placeThings(); }); }
  async function home() { noise1.door(); await wipe(() => place("flat", [107, 9])); who.back = false; who.face = -1; settle(); if (after === "night") tell(["That's today done. Turn the calendar for the next day."]); else begin(); }
  function place(to, [x, y]) { at = to; Object.assign(who, { x, y, step: 0, sit: false, hide: false, brolly: false, reach: false }); path = []; items = []; bits = []; show.arrive = false; cars = to === "street" ? [{ kind: "taxi", x: 0 }] : []; cam.look = null; fitIt(); redo(); }
  // A quick curtain between places, centred on the person
  async function wipe(fn) { el.classList.add("is-wiping"); await pause(200); fn(); if (!calm.matches) await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))); el.classList.remove("is-wiping"); }
  async function dayCard(text, fn) { card.querySelector("b").textContent = text; card.hidden = false; host.say(text); await pause(260); fn(); await pause(850); card.classList.add("is-going"); await pause(300); card.hidden = true; card.classList.remove("is-going"); }

  // Tear the page off the calendar: the next day
  async function nextDay() {
    const [x, y] = upFlat(85, 0, 48); who.reach = true; noise1.paper(); const page = { draw: (r) => { r(-7, -8, 15, 17, "#fffaf0"); r(-7, -8, 15, 5, "#b9594a"); r(-4, 0, 9, 1, "#c4bba7"); r(-4, 3, 7, 1, "#c4bba7"); }, x, y }; items.push(page);
    await tween(620, (f) => { page.x = x + Math.sin(f * 7) * 9 - 12 * f; page.y = y + 52 * f * f; page.turn = Math.sin(f * 6) * 0.5; page.alpha = f > 0.8 ? (1 - f) * 5 : 1; }, ease.line); items = []; who.reach = false;
    const end = st().step === "end"; await dayCard(end ? "Friday" : `${step().day}${step().evening ? " evening" : ""}`, () => { day = end ? 3 : DAYS.indexOf(step().day); dusk = !end && !!step().evening; after = ""; used = "calendar"; show.lampOn = undefined; show.buzz = show.fridge = show.cooking = false; who.x = 86; who.y = 34; who.back = false; redo(); names(); }); begin();
  }
  const evening = () => dayCard("Friday evening", () => { place("flat", [50, 21]); day = 3; dusk = true; after = ""; who.sit = true; who.back = false; who.face = 1; used = "sofa"; names(); }).then(finish);

  // How each step starts, wherever they are
  async function begin() {
    const s = st(), id = s.step; names();
    if (id === "end") { if (s.flags.appt === "phone" && !dusk && day === 3) { show.nurse = true; tell(["10:30 on Friday. The phone rings."]); show.buzz = true; noise1.buzz(); redo(); return names(); } return finish(); }
    const G = step().game;
    if (id === "charge") { if (carry) return; letterDrops(); return tell(told(G.start, s)); } if (id === "text") return buzz(); if (id === "offer") { show.buzz = true; redo(); return tell(told(G.start, s)); }
    if (id === "cook" && host.run.surprise === "shop" && !show.seen) await glimpse();
    tell(told(G.start, s), step().sources);
  }
  // A look at the shop, so what changed is seen and not only told
  async function glimpse() { const back = [who.x, who.y]; el.classList.add("is-busy"); show.seen = true; leaving = "look"; await wipe(() => { place("street", [70, 20]); who.hide = true; cam.look = upStreet(24, 20, 14); cars = []; cam.set = false; placeThings(); }); tell(told(step().game.out, st())); names(); await wait(350); cam.look = upStreet(20, 22, 10); await zoom(2, 700); await wait(calm.matches ? 0 : 1700); await wipe(() => { leaving = ""; place("flat", back); }); used = "calendar"; if (!busy) el.classList.remove("is-busy"); }

  // ---------- The journey ----------
  async function payDriver(got, to, dx = 0) { const paid = got.e.after.spent - got.e.before.spent; if (!paid) return; for (let i = 0; i < 3; i++) hop({ draw: coin() }, hand(), to, 300, 12).then(noise1.clink); await wait(380); float(`−${pounds(paid)}`, [to[0] + dx, to[1] - 8]); }
  async function plan(id) { // Tuesday: sort out Friday's way there
    const got = pick({ choice: id }), G = sc().steps.travel.game; noise1.tap();
    if (id === "bus") {
      const m = upStreet(143, 33, 13); who.reach = true; cam.look = [m[0] - 6, m[1] - 18]; zoom(2, 520); await wait(260); await payDriver(got, m, -26); noise1.print(); const t = { draw: (r) => ticketArt(r), x: m[0], y: m[1] - 2, scale: 0.1 }; items.push(t);
      await tween(420, (f) => { const n = Math.ceil(f * 6) / 6; t.y = m[1] - 2 - 20 * n; t.scale = 0.25 + 0.75 * n; }, ease.line); noise1.pop(); spark([t.x, t.y], 8); await wait(760); // it prints in little jerks, then waits to be looked at
      const h = hand(), a = [t.x, t.y]; await tween(420, (f) => { t.x = a[0] + (h[0] - 6 - a[0]) * f; t.y = a[1] + (h[1] + 10 - a[1]) * f - Math.sin(f * Math.PI) * 14; t.scale = 1 - 0.75 * f; }, ease.soft); items = []; who.reach = false; noise1.paper(); cam.look = null; await zoom(1, 460); placeThings();
    } else if (id === "taxi") { const c = cars[0]; who.reach = true; c.lampLit = true; noise1.pop(); await tween(300, (f) => { c.bob = -Math.sin(f * Math.PI) * 2; }); who.reach = false; redo(); await talk(G.taxi[0], 1700, c); c.lampLit = false; }
    else { who.back = false; who.face = 1; for (let i = 0; i < 9; i++) { const [x, y] = upStreet(204 + i * 10, 24 + (i % 2) * 5); bits.push({ x, y, vx: 0, vy: 0, t: 0, ms: 2200, w: 3, h: 2, c: "#fffaf0", a: 1 }); noise1.step(); wake(400); await wait(85); } }
    redo(); tellChoice(got); settle();
  }
  async function ride(id) { // Friday: go
    const got = pick({ choice: id }), kind = got.e.id, trip = got.e.after.trip, wet = rain(), done1 = (x) => { mins.textContent = `${Math.round(trip * x)} min`; }, SX = 78, EX = 463; after = "home"; leaving = "ride"; names(); hush(); laterId++;
    const drive = async (c, to, ms, a, b) => { const x0 = c.x; noise1.engine(ms); await tween(ms, (f) => { c.x = x0 + (to - x0) * f; c.bob = Math.floor(c.x / 9) % 2 ? 0 : -0.5; cam.look = upStreet(c.x + 44, 34, 8); done1(a + (b - a) * f); }, ease.soft); c.bob = 0; };
    const board = async (c) => { await wait(120); who.back = false; who.reach = false; who.hide = true; c.rider = true; noise1.door(); await tween(220, (f) => { c.bob = Math.sin(f * Math.PI) * 1.5; }); };
    const comes = async (c, to) => { cars.push(c); noise1.engine(900); const x0 = c.x; await tween(950, (f) => { c.x = x0 + (to - x0) * f; }, ease.out); };
    mins.hidden = false; done1(0);
    if (kind === "walk") {
      who.brolly = wet; const x0 = who.x; await tween(5200, (f) => { const x = x0 + (521 - x0) * f, d = x - who.x; who.x = x; who.y = 27; who.back = false; who.face = 1; if (d > 0) tread(d * 0.62); done1(f); }, (t) => (t < 0.1 ? 5 * t * t : 0.05 + ((t - 0.1) / 0.9) * 0.95)); who.brolly = false; who.step = 0;
    } else if (kind === "taxi") { const c = cars[0]; who.reach = true; await wait(260); await board(c); await payDriver(got, upStreet(c.x + 20, 42, 12)); await drive(c, EX + 14, 3600, 0, 1); c.rider = false; Object.assign(who, { hide: false, x: 516, y: 31, back: true, face: 1 }); }
    else {
      const first = { kind: "red", x: -120 }; who.brolly = wet; await comes(first, SX); who.brolly = false; await payDriver(got, upStreet(134, 42, 14)); await board(first);
      if (kind === "bus" || kind === "ticket") { await drive(first, EX, 4000, 0, 1); first.rider = false; }
      else { // two buses: off one, on to the next
        await drive(first, 235, 2100, 0, 0.45); first.rider = false; Object.assign(who, { hide: false, x: 291, y: 31, back: false, face: 1, brolly: wet }); cam.look = null; const go = first; tween(1500, (f) => { go.x = 235 + 260 * f * f; }, ease.line).then(() => { cars = cars.filter((x) => x !== go); }); await wait(700);
        const second = { kind: "blue", x: 60 }; await comes(second, 235); who.brolly = false; await board(second); await drive(second, EX, 2500, 0.45, 1); second.rider = false;
      }
      Object.assign(who, { hide: false, x: 519, y: 31, back: true, face: 1 });
    }
    noise1.door(); cam.look = null; const y0 = who.y; await tween(480, (f) => { who.x += (521 - who.x) * f; who.y = y0 + (19 - y0) * f; who.back = true; who.step = 1 + (Math.floor(f * 6) % 4); }, ease.line); who.step = 0; show.arrive = true; redo(); spark(upStreet(521, 15, 26), 8);
    leaving = ""; mins.hidden = true; tellChoice(got); names();
  }

  // ---------- Thursday's tea ----------
  async function cupboardTea() {
    const got = pick({ choice: "cupboard" }); who.reach = true; await wait(250); who.reach = false; await tween(420, (f) => { who.y = 96 - 16 * f; who.step = 1 + (Math.floor(f * 5) % 4); }, ease.line); who.step = 0; show.cooking = true; noise1.steam(); redo(); who.reach = true;
    for (let i = 0; i < 12; i++) { steam(15, 77, 34); await wait(130); } who.reach = false; await eat(got);
  }
  const steam = (x, y, z) => { if (calm.matches) return; const [a, b] = upFlat(x, y, z); bits.push({ x: a - 2 + Math.random() * 5, y: b, vx: (Math.random() - 0.5) * 5, vy: -16, t: 0, ms: 900, w: 2, h: 3, c: "#ffffff", a: 0.55 }); };
  async function eat(got) { show.cooking = false; who.hold = "plate"; who.back = false; who.face = 1; noise1.pop(); redo(); spark(hand(), 5); await wait(900); who.hold = ""; tellChoice(got); settle(); }
  async function kitchen() {
    const mod = await import("./kitchen.js").catch(() => null); if (!mod?.openKitchen) return host.words();
    const s = st(), room = openRoom("Kitchen", "wd-kitchen");
    mod.openKitchen(room, { light: el.dataset.light, pot: s.purse.food, have: [...s.have], out: s.flags.out ?? null, onBack: () => { closeRoom(); names(); },
      onDone: ({ spent, meals, portions, have, takeaway }) => { closeRoom(); let got; try { got = pick({ choice: "kitchen", made: { spent, meals, portions, have, takeaway } }); } catch { return tell(["That didn't add up, so nothing was spent. Try again."]); } busyWith(() => eat(got)); } });
  }

  // ---------- The end: a film strip of their own week ----------
  function finish() {
    const s = st(); day = 3; dusk = true; show.leaf = calm.matches ? 3 : 0; redo(); names(); if (!calm.matches) (async () => { await wait(900); for (let n = 1; n < 4; n++) { show.leaf = n; redo(); spark(upFlat(110, 96, 50), 3, "#c0e6a0"); await wait(260); } })();
    film(true); const t = told(sc().end.learned, s)[0]; if (t) wait(1300).then(() => { if (over.querySelector(".is-end") && who.sit) talk(t, 4200); });
  }
  function film(last) {
    const s = st(), all = s.log.map((e, i) => ({ e: { ...e, id: host.run.picks[i].choice }, i })).filter((x) => !x.e.moved), r = openRoom(last ? "Your week" : "Go back to a decision", `wd-film${last ? " is-end" : ""}`, { soft: last, shut: last ? null : () => { closeRoom(); names(); } });
    r.innerHTML = `<div class="wd-head"><p class="wd-line">${esc(last ? told(sc().end.game.start, s).join(" ") : "Tap a picture to go back to it.")}</p><button type="button" class="wd-btn" data-w="${last ? "again" : "shut"}">${last ? "New week" : "Carry on"}</button></div><ol class="wd-strip">${all.map(({ e, i }) => { const c = sc().steps[e.step].choices.find((x) => x.id === e.id); return `<li><button type="button" data-back="${i}"><canvas aria-hidden="true"></canvas><span><b>${esc(e.day.slice(0, 3))}</b> ${esc(short(c) === "Pay it" ? "Paid the charge" : c.kind === "split" ? e.label : short(c))}</span><span class="mp-sr">. Go back to this</span></button></li>`; }).join("")}</ol>`;
    r.querySelectorAll("canvas").forEach((c, n) => thumb(c, all[n])); const strip = r.querySelector(".wd-strip"); if (!last) strip.scrollLeft = strip.scrollWidth;
    r.onclick = (e) => { const b = e.target.closest("[data-back]"); if (b) { noise1.tap(); goBack(Number(b.dataset.back)); } }; wake(1200);
  }
  // At the noticeboard on Friday evening: one note goes up, for real life
  function pinUp() {
    const takes = [...st().takeaway, ...sc().takeaways], back = () => { closeRoom(); film(true); names(); }, r = openRoom("The noticeboard", "wd-pin", { shut: back });
    r.innerHTML = `<p class="wd-line">Pick one to keep for real life.</p><div class="wd-keep">${takes.map((t, i) => `<button type="button" class="wd-note" data-keep="${i}" aria-pressed="${i === show.kept}">${esc(t.title)}</button>`).join("")}</div><div class="wd-ends">${show.kept === undefined ? "" : '<button type="button" class="wd-btn" data-w="share">Share it with my worker</button>'}<button type="button" class="wd-btn" data-w="shut">Done</button></div>`;
    r.onclick = async (e) => { const k = e.target.closest("[data-keep]"); if (!k) return; const n = Number(k.dataset.keep), ok = host.keepTake(takes[n]); noise1.paper(); for (const x of r.querySelectorAll("[data-keep]")) x.setAttribute("aria-pressed", x === k); show.kept = n; await pause(420); if (!r.isConnected) return; back(); spark(upFlat(51, 0, 50), 10); host.say(ok ? sc().end.game.kept[0] : "This phone won't let us keep it."); talk(ok ? sc().end.game.kept[0] : "This phone won't let us keep it.", 2600); };
  }
  async function goBack(i) { over.replaceChildren(); play.inert = false; from = null; hush(); laterId++; await wipe(() => { host.back(i); enter(); }); host.say("Back at the decision. Your money, time and food are as they were."); }
  // A small picture of one decision: the place it was made, as it looked
  function thumb(c, { e, i }) {
    const s = replay(sc(), host.run.surprise, host.run.picks.slice(0, i + 1)), d = DAYS.indexOf(e.day), wet = host.run.surprise === "bus" && d >= 1, eve = !!sc().steps[e.step].evening, t = thingFor(sc(), e.step, e.id), street = sc().steps[e.step].route, w = 76, h = 56; c.width = w; c.height = h; const q = c.getContext("2d");
    const f = { ...flags(), day: d, evening: eve, rain: wet, lampOn: eve, jars: Object.fromEntries(Object.entries(s.purse).filter(([k]) => k !== "charge" || s.due).map(([k, p]) => [k, p ? 0.6 : 0])), money: false, ticket: !!s.flags.ticket, busOff: !!s.flags.busOff && d > 0, leaf: 0, pinned: false, door: false, fridge: false, cooking: false, away: false, arrive: false, phone: t === "phone" };
    const T = (street ? STREET_THINGS : FLAT_THINGS)[t], who1 = person2({ back: !street && T.look[0], face: T.look[1], step: 0, coat: !!street, hold: e.step === "charge" && e.id === "pay" ? "jar" : "", sit: false, reach: false, brolly: false, blink: false }), [x, y] = (street ? upStreet : upFlat)(...T.stand), ox = Math.round(x - w / 2 + (T.look[1] > 0 ? 8 : -8)), oy = Math.round(y - h / 2 - 16), put = (a) => q.drawImage(a, -ox, -oy);
    q.fillStyle = SKY(f); q.fillRect(0, 0, w, h);
    if (!street) { const a = flatArt(f), b = (o) => !(T.stand[0] >= o.x1 || T.stand[1] >= o.y1); put(a.back); a.front.filter((o) => !b(o)).forEach((o) => put(o.c)); q.drawImage(who1, x - ox - WHO.ox, y - oy - WHO.oy); a.front.filter(b).forEach((o) => put(o.c)); }
    else { const a = streetArt(f, ["home", "a"]), L = BLOCK.long; for (const k of ["ground", "rows"]) for (const n of [-1, 0, 1]) q.drawImage(a[k], n * L - ox, (n * L) / 2 - oy); q.drawImage(a.blocks.a.back, -L - ox, -L / 2 - oy); put(a.blocks.home.back); q.drawImage(a.blocks.a.back, L - ox, L / 2 - oy); Object.values(a.posts).forEach(put); q.drawImage(who1, x - ox - WHO.ox, y - oy - WHO.oy); const kind = t === "rank" ? "taxi" : t === "stop" && e.step === "go" ? (e.id.startsWith("two") ? "blue" : "red") : ""; if (kind) { const [vx, vy] = upStreet(kind === "taxi" ? 0 : 78, 0); q.drawImage(van(kind, { evening: eve, rain: wet }), vx - VAN.ox - ox, vy - VAN.oy - oy); } }
  }

  // ---------- What each thing does when you get there ----------
  const DO = {
    table: async () => { const s = st(), h = hot.table;
      if (s.step === "plan") return jars(null, (v) => { const { left, ...split } = v; let got; try { got = pick({ choice: hot.table?.choice ?? options(sc(), st())[0].id, split }); } catch { return host.words(); } spark(upFlat(66, 80, 30), 10); tellChoice(got); settle(); });
      if (h?.choice === "pay") { if (h.short) return tooShort(h.short); return busyWith(() => payHere(upFlat(66, 96, 20))); }
      return moveMoney(); },
    letter: async () => { if (!hot.letter) return; if (carry === "jar") return busyWith(() => payHere(upFlat(107, 10, 2)));
      return busyWith(async () => { who.reach = true; await wait(160); who.reach = false; show.letter = null; carry = "letter"; who.hold = "letter"; who.back = false; noise1.paper(); redo(); tell(told(step().game.held, st())); await wait(200); }); },
    phone: async () => { if (show.nurse) return busyWith(nurse); const id = st().step; if (hot.phone && !after) return busyWith(id === "charge" ? askWorker : phoneStep); tell(told(sc().places.phone, st())); },
    cooker: async () => { if (hot.cooker) return kitchen(); show.cooking = true; noise1.steam(); redo(); await wait(1300); show.cooking = false; redo(); },
    cupboard: async () => { if (hot.cupboard) return busyWith(cupboardTea); who.reach = true; noise1.tap(); wake(200); tell(told(sc().places.kitchen, st())); await wait(400); who.reach = false; wake(100); },
    door: () => busyWith(out), home: () => busyWith(home),
    calendar: async () => { if (hot.calendar) return busyWith(nextDay); tell(told(sc().days[day].lines, st())); },
    notebook: () => host.plan(), noticeboard: () => (st().step === "end" && dusk ? pinUp() : host.board()),
    fridge: async () => { show.fridge = !show.fridge; noise1.door(); redo(); if (show.fridge) { await wait(2600); if (show.fridge && !gone) { show.fridge = false; redo(); } } },
    kettle: async () => { noise1.steam(); for (let i = 0; i < 14; i++) { steam(8, 30, 34); await wait(110); } },
    lamp: () => { show.lampOn = !(show.lampOn ?? dusk); noise1.tap(); redo(); },
    sofa: () => { who.x = 50; who.y = 21; who.sit = true; who.back = false; puff(4); noise1.step(); redo(); },
    picture: () => { const at1 = PRINTS.findIndex(([k]) => k === (host.me.print ?? "hills")); host.me.print = PRINTS[(at1 + 1) % PRINTS.length][0]; host.keep(); noise1.tap(); redo(); },
    plant: () => { noise1.paper(); const [x, y] = upFlat(110, 96, 34); for (let i = 0; i < 6; i++) bits.push({ x: x - 8 + Math.random() * 16, y, vx: (Math.random() - 0.5) * 20, vy: 4, g: 30, t: 0, ms: 700, w: 2, c: "#7bab69" }); wake(700); },
    stop: () => choose("stop"), rank: () => choose("rank"), road: () => choose("road"),
    shop: () => { tell(host.run.surprise === "shop" && day >= 2 ? told(sc().steps.cook.game.out, st()) : ["The shop is open."]); },
    centre: () => { if (hot.centre) return busyWith(evening); tell(["The health centre. Friday's appointment is here."]); },
  };
  function choose(thing) { const h = hot[thing]; if (!h?.choice) return thing === "stop" ? tell(told(sc().steps.go.game.out, st())) : null; if (h.short) return tooShort(h.short); return busyWith(() => (st().step === "go" ? ride : plan)(h.choice)); }
  async function use(id) {
    if (busy) { rush = true; return; } const t = things()[id]; if (!t) return;
    noise1.tap(); wake(300); const m = marks[id]; m.b.classList.remove("is-hit"); void m.b.offsetWidth; m.b.classList.add("is-hit"); // the thing answers at once, before anyone has walked anywhere
    if (path.length && going === id) return void (rush = true); // tapped again: hurry up
    cam.look = null; going = id; const ok = await walkTo(t.stand); if (!ok || gone) return;
    going = ""; if (busy) return; used = id; who.back = t.look[0]; who.face = t.look[1]; await DO[id]?.();
  }
  let going = "";
  async function lift() { // pick the jar up first, then carry it to the letter: the other way round works too
    if (st().step !== "charge" || carry || after) return use("table"); const h = options(sc(), st()).find((c) => c.id === "pay"); if (!(await walkTo(FLAT_THINGS.table.stand))) return; if (h.short) return tooShort(h.short);
    carry = "jar"; who.hold = "jar"; who.back = false; noise1.clink(); redo(); names(); tell(told(step().game.jar, st()));
  }

  // ---------- Hands: tap, drag, arrows, Enter ----------
  on(play, "click", (e) => {
    const b = e.target.closest(".wd-thing"); if (b) return void (b.dataset.id === "table" && st().step === "charge" && !carry && !after ? lift() : use(b.dataset.id));
    if (e.target !== pic) return; if (busy) { rush = true; return; }
    const r = pic.getBoundingClientRect(), X = ((e.clientX - r.left) * dpr - W / 2) / cam.k + cam.x, Y = ((e.clientY - r.top) * dpr - H / 2) / cam.k + cam.y, base = at === "flat" ? FLAT : BLOCK, a = X - base.ox, c = 2 * (Y - base.oy), to = nearest(map(), [(a + c) / 2, (c - a) / 2]);
    going = ""; noise1.tap(); const [tx, ty] = up(...to); for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) bits.push({ x: tx + dx * 3, y: ty + dy * 2, vx: dx * 26, vy: dy * 13, t: 0, ms: 260, w: 2, h: 1, c: "#fff7df", a: 1 }); wake(300); walkTo(to);
  });
  let dragged = null; // from one thing to another is the same as tapping both
  on(play, "pointerdown", (e) => { const b = e.target.closest(".wd-thing"); dragged = b ? { id: b.dataset.id, x: e.clientX, y: e.clientY } : null; });
  on(play, "pointerup", async (e) => { const d = dragged; dragged = null; if (!d || busy || Math.hypot(e.clientX - d.x, e.clientY - d.y) < 24) return; const to = document.elementFromPoint(e.clientX, e.clientY)?.closest?.(".wd-thing")?.dataset.id; if (!to || to === d.id || st().step !== "charge" || after) return; if (d.id === "table" && to === "letter") { await lift(); if (carry === "jar") use("letter"); } else if (d.id === "letter" && to === "table") { await use("letter"); use("table"); } });
  const WASD = { w: "ArrowUp", a: "ArrowLeft", s: "ArrowDown", d: "ArrowRight" };
  on(root, "pointerdown", () => { byKeys = false; });
  on(document, "keydown", (e) => {
    byKeys = true; if (gone || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "Escape") { if (!menu.hidden) return menuOpen(false, true); const r = over.firstElementChild; if (r?.shut) return r.shut(); return; }
    const k = WASD[e.key.toLowerCase()] ?? e.key; if (full() || !menu.hidden || e.target.closest?.(".wd-room input, .wd-room textarea")) return;
    if (k.startsWith("Arrow")) { e.preventDefault(); if (busy) { rush = true; return; } keys.add(k); going = ""; wake(200); }
    else if ((e.key === "Enter" || e.key === " ") && !e.target.closest?.("button, a") && near) { e.preventDefault(); marks[near]?.b.click(); }
  });
  on(document, "keyup", (e) => { keys.delete(WASD[e.key.toLowerCase()] ?? e.key); wake(300); }); on(window, "blur", () => keys.clear());
  // A thing the Tab key reaches comes into view
  on(box, "focusin", (e) => { const id = e.target.closest(".wd-thing")?.dataset.id; if (!id || !e.target.matches(":focus-visible")) return; const [x0, y0, x1, y1] = shape(id).box; cam.look = [(x0 + x1) / 2, (y0 + y1) / 2]; marks[id].tw = 0; wake(900); }); on(box, "focusout", () => { if (!leaving) cam.look = null; wake(700); });
  // The nearest thing gets its name tag
  const closest = () => { let best = "", far = at === "flat" ? 17 : 14; for (const [id, m] of Object.entries(marks)) { if (m.b.hidden) continue; const d = Math.hypot(m.t.stand[0] - who.x, m.t.stand[1] - who.y); if (d < far) { far = d; best = id; } } if (best === used) best = ""; else if (best) used = ""; if (best === near) return; marks[near]?.b.classList.remove("is-near"); near = best; if (best) { marks[best].tw = 0; marks[best].b.classList.add("is-near"); if (keys.size) host.say(marks[best].b.getAttribute("aria-label")); } };
  const watch = setInterval(() => { if (!gone && !document.hidden) closest(); }, 160);

  // ---------- The menu ----------
  function menuOpen(open, focus) {
    menu.hidden = !open; const b = $(".wd-menu-b"); b.setAttribute("aria-expanded", open); if (!open) { if (focus) b.focus(); return; }
    menu.innerHTML = [["words", "Play with words instead"], ...(st().log.some((e) => !e.moved) ? [["film", "Go back to an earlier decision"]] : []), ["sound", `Sound: ${host.me.sound ? "on" : "off"}`], ["again", "Start a new week"], ["plan", "My real plan"], ["leave", "Leave"]].map(([k, t]) => `<button type="button" data-w="${k}">${t}</button>`).join(""); menu.firstElementChild.focus();
  }
  const W1 = {
    menu: () => menuOpen(menu.hidden, true), words: () => host.words(), film: () => { menuOpen(false); if (busy) return; film(st().step === "end"); }, sound: () => { host.me.sound = !host.me.sound; host.keep(); menuOpen(true); noise1.clink(); host.say(`Sound ${host.me.sound ? "on" : "off"}`); menu.querySelector("[data-w=sound]").focus(); },
    again: () => { menuOpen(false); over.replaceChildren(); play.inert = false; from = null; laterId++; host.again(); enter(); }, plan: () => host.plan(), leave: () => host.leave(), share: () => host.share(show.kept), shut: () => over.firstElementChild?.shut?.(), next: () => { nextLine(); if (sign.hidden || $(".wd-next").hidden) play.focus({ preventScroll: true }); },
    about: () => { const ids = src, r = openRoom("More about this", "wd-about", { shut: () => { closeRoom(); names(); } }), s = st().step === "end" ? null : step(); r.innerHTML = `<div class="wd-page">${s ? `<p>${esc(fill(s.ask, st()))}</p>` : ""}<div class="mp"></div><button type="button" class="wd-btn" data-w="shut">Close</button></div>`; host.sources(r.querySelector(".mp"), ids); },
  };
  on(el, "click", (e) => { const b = e.target.closest("[data-w]"); if (b) { noise1.tap(); return W1[b.dataset.w]?.(); } if (!menu.hidden && !e.target.closest(".wd-menu")) menuOpen(false); });

  // ---------- In ----------
  function enter() { // set the picture up for wherever the week is
    const s = st(), id = s.step; after = carry = leaving = ""; show = {}; busy = false; keys.clear(); tweens = []; hush(); mins.hidden = true; who.hold = ""; who.hide = false;
    if (id === "end") { place("flat", [50, 21]); day = 3; dusk = true; who.sit = true; who.back = false; used = "sofa"; return finish(); }
    day = DAYS.indexOf(step().day); dusk = !!step().evening; const outside = (id === "travel" && s.log.length && host.wasBack) || id === "go" && host.wasBack; host.wasBack = false;
    if (outside) { place("street", [84, 24]); names(); return whenOut(); }
    place("flat", id === "plan" ? [86, 40] : [84, 32]); names(); begin();
  }
  play.tabIndex = -1; const ro = new ResizeObserver(() => { if (!gone) { fitIt(); paint(performance.now()); } }); ro.observe(play); on(calm, "change", redo);
  enter(); play.focus({ preventScroll: true });
  return { close() { gone = true; ctl.abort(); ro.disconnect(); clearInterval(watch); cancelAnimationFrame(frame); root.replaceChildren(); }, get at() { return { at, who: { ...who }, day, hot: { ...hot }, busy, after, step: st().step }; } };
}
