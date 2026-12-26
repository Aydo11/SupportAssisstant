// The flat and the street outside: isometric pixel art drawn in code (nothing downloaded, no words in the pictures).
// Every object is its own layer with a soft dark edge, then one light pass in dithered bands: sun through the kitchen window
// by day, lamps in the evening, grey when it rains. x runs down to the right, y down to the left, z is up.
export const FLOOR = { w: 120, d: 108 };
export const FLAT = { w: 244, h: 212, ox: 116, oy: 84 }, STREET = { w: 244, h: 178, ox: 82, oy: 60 };
const X = 120, Y = 108, WALL = 74;
export const LAMPS = [["amber", "Amber"], ["rose", "Rose"], ["green", "Green"]], PRINTS = [["hills", "Hills"], ["sea", "Sea"], ["leaf", "Leaf"]];
// at: where the marker sits (% of the picture). stand: where the person goes. eye: the middle of the close-up, in art pixels.
export const SPOTS = {
  kitchen: { at: [21, 47], stand: [32, 62], back: true, eye: [62, 100] },
  noticeboard: { at: [64, 14], stand: [44, 31], back: true, eye: [158, 70] },
  calendar: { at: [86, 29], stand: [84, 22], back: true, eye: [186, 88] },
  phone: { at: [62, 43], stand: [62, 31], back: true, eye: [150, 104] },
  wallet: { at: [50, 61], stand: [84, 46], back: false, eye: [130, 128] },
  door: { at: [87, 63], stand: [106, 24], back: true, eye: [190, 118] },
};
const HOME = [100, 54];
export const canvas = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });
export const noise = (a, b) => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); };

// A small front-on picture of each thing for the list: 24 x 24 art pixels (drawings from the design board), shown at two pixels each.
const SMALL = {
  kitchen: (r) => { r(3, 3, 18, 18, "#5d7867"); r(3, 3, 18, 2, "#7f9c88"); r(19, 5, 2, 16, "#4b6354"); r(4, 6, 7, 13, "#3c4b41"); r(4, 12, 7, 1, "#c2966a"); r(5, 8, 2, 4, "#c0523f"); r(8, 7, 2, 5, "#d9b36a"); r(5, 15, 3, 4, "#8fb3c4"); r(8, 14, 2, 5, "#f0eadb"); r(12, 6, 7, 13, "#6a8674"); r(12, 6, 7, 1, "#7f9c88"); r(13, 12, 1, 3, "#d9b36a"); },
  wallet: (r) => { r(5, 4, 12, 5, "#c4bba7"); r(6, 3, 12, 5, "#ddd5c3"); r(3, 7, 18, 13, "#a97d50"); r(3, 7, 18, 2, "#cda576"); r(3, 18, 18, 2, "#8e6642"); r(4, 10, 16, 1, "#c2966a"); r(15, 11, 6, 5, "#8e6642"); r(15, 11, 6, 1, "#c2966a"); r(17, 13, 2, 2, "#d9b36a"); },
  calendar: (r) => { r(4, 4, 16, 17, "#f0eadb"); r(4, 4, 16, 5, "#c0523f"); r(4, 4, 16, 1, "#d9765f"); r(7, 2, 2, 4, "#939c9e"); r(15, 2, 2, 4, "#939c9e"); r(18, 9, 2, 12, "#ddd5c3"); for (let y = 11; y < 20; y += 3) for (let x = 6; x < 18; x += 3) r(x, y, 2, 2, "#c4bba7"); r(12, 14, 2, 2, "#4f7083"); r(4, 20, 16, 1, "#c4bba7"); },
  door: (r) => { r(5, 2, 14, 20, "#f0eadb"); r(7, 4, 10, 18, "#4f7083"); r(7, 4, 1, 18, "#6d8da0"); r(16, 4, 1, 18, "#3e5b6c"); r(9, 6, 2, 4, "#cfe4e6"); r(13, 6, 2, 4, "#cfe4e6"); r(9, 13, 2, 6, "#3e5b6c"); r(13, 13, 2, 6, "#3e5b6c"); r(15, 11, 1, 2, "#d9b36a"); r(3, 21, 18, 1, "#a97d50"); },
  phone: (r) => { r(7, 2, 10, 20, "#33383c"); r(7, 2, 1, 20, "#565d61"); r(8, 4, 8, 15, "#cfe4e6"); r(8, 4, 8, 4, "#8fb3c4"); r(9, 10, 5, 2, "#f0eadb"); r(10, 13, 5, 2, "#5d7867"); r(11, 20, 2, 1, "#939c9e"); },
  noticeboard: (r) => { r(2, 4, 20, 16, "#a97d50"); r(2, 4, 20, 1, "#cda576"); r(4, 6, 16, 12, "#cda576"); r(5, 7, 6, 9, "#f0eadb"); r(6, 10, 4, 1, "#c4bba7"); r(6, 12, 4, 1, "#c4bba7"); r(13, 7, 6, 5, "#f4d08a"); r(13, 13, 6, 4, "#c9d8c2"); r(7, 7, 2, 2, "#c0523f"); r(15, 7, 2, 1, "#4f7083"); },
};
export const small = (name) => { const c = layer({ w: 24, h: 24, ox: 0, oy: 0 }, ({ r }) => SMALL[name](r)); c.setAttribute("aria-hidden", "true"); return c; };

// ---------- Drawing one layer ----------
export function pen(g, { ox, oy }) {
  const at = (x, y) => [Math.round(ox + x - y), Math.round(oy + (x + y) / 2)];
  const r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const fy = (x, y, z, w, h, c) => { for (let i = 0; i < w; i++) r(ox + x + i - y, oy + Math.floor((x + i + y) / 2) - z - h, 1, h, c); }; // a face looking left-down (or the back wall, y 0)
  const fx = (x, y, z, d, h, c) => { for (let j = 0; j < d; j++) r(ox + x - y - j - 1, oy + Math.floor((x + y + j) / 2) - z - h, 1, h, c); }; // a face looking right-down (or the kitchen wall, x 0)
  const top = (x, y, z, w, d, c) => { for (let k = x - y - d; k < x + w - y; k++) { const lo = Math.max(x, y + k), hi = Math.min(x + w, y + d + k), a = Math.floor(lo - k / 2), b = Math.ceil(hi - k / 2); r(ox + k, oy + a - z, 1, Math.max(1, b - a), c); } };
  const box = (x, y, z, w, d, h, [t, l, s]) => { fy(x, y + d, z, w, h, l); fx(x + w, y, z, d, h, s); top(x, y, z + h, w, d, t); };
  const px = (x, y, z, w, h, c, dx = 0, dy = 0) => { const [a, b] = at(x, y); r(a + dx, b - z + dy, w, h, c); }; // flat pixels at a spot
  return { at, r, fy, fx, top, box, px };
}
export function layer(size, draw, edge = "rgba(52,36,34,.62)") {
  const c = canvas(size.w, size.h), g = c.getContext("2d", { willReadFrequently: true });
  draw(pen(g, size));
  if (!edge) return c;
  const d = g.getImageData(0, 0, size.w, size.h).data, on = (x, y) => x >= 0 && y >= 0 && x < size.w && y < size.h && d[(y * size.w + x) * 4 + 3] > 200;
  g.fillStyle = edge;
  for (let y = 0; y < size.h; y++) for (let x = 0; x < size.w; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) g.fillRect(x, y, 1, 1);
  return c;
}
const flat = (x, y, w, d, a = 0.22) => ({ top }) => top(x, y, 0, w, d, `rgba(60,36,24,${a})`);

// ---------- The things in the flat ----------
const OAK = ["#c89d6d", "#c2966a", "#cda576", "#bd9063"], GREEN = ["#6f8b78", "#5d7867", "#4b6354"], WOOD = ["#c79a68", "#a97d50", "#8e6642"], CREAM = ["#f0eadb", "#ddd5c3", "#c4bba7"];
const SHADE = { amber: ["#f3e3c0", "#e2c88f", "#ffe6a8", "#ffd27a", [0.62, 0.42, 0.06]], rose: ["#ecccc4", "#d9a79d", "#ffd3c4", "#f7ab98", [0.62, 0.34, 0.2]], green: ["#d3e0c6", "#aec49d", "#e4f3c0", "#c5dd92", [0.46, 0.48, 0.12]] };

function room(p, s) {
  const { fy, fx, top, at, r } = p;
  // The slab the flat stands on, then oak boards with staggered ends
  fy(0, Y, -9, X, 9, "#8a6e55"); fx(X, 0, -9, Y, 9, "#6f5745"); fy(0, Y, -2, X, 2, "#a98a6b"); fx(X, 0, -2, Y, 2, "#8b7058");
  for (let i = 0; i < Y; i += 9) for (let j = -(i * 7) % 40; j < X; j += 40) {
    const a = Math.max(0, j), b = Math.min(X, j + 40); if (b <= a) continue;
    top(a, i, 0, b - a, 9, OAK[Math.floor(noise(i, j) * 4)]);
    for (let n = 0; n < 3; n++) { const u = a + 3 + Math.floor(noise(i + n, j) * Math.max(1, b - a - 6)); fy(u, i + 3 + n * 2, 0, Math.max(0, Math.min(6 + Math.floor(noise(j, n) * 9), b - u)), 1, "rgba(120,78,44,.2)"); }
    if (b < X) fx(b, i, 0, 9, 1, "rgba(94,60,36,.4)");
  }
  for (let i = 9; i < Y; i += 9) fy(0, i, 0, X, 1, "rgba(94,60,36,.3)");
  // Walls: sage in the kitchen, warm plaster on the other side, skirting, and a cut edge along the top
  fx(0, 0, 0, Y, WALL, "#b4bfa9"); fy(0, 0, 0, X, WALL, "#e8dcc6");
  for (let n = 0; n < 60; n++) { fx(0, Math.floor(noise(n, 1) * (Y - 4)), Math.floor(noise(n, 2) * 70), 3, 1, "rgba(255,255,255,.12)"); fy(Math.floor(noise(n, 5) * (X - 5)), 0, Math.floor(noise(n, 6) * 70), 4, 1, "rgba(150,112,70,.10)"); }
  fx(0, 0, 0, Y, 5, "#dfe0d0"); fy(0, 0, 0, X, 5, "#f3ecde"); fx(0, 0, 5, Y, 1, "rgba(80,60,40,.25)"); fy(0, 0, 5, X, 1, "rgba(80,60,40,.25)");
  top(-4, -4, WALL, 4, Y + 4, "#8f7a68"); top(0, -4, WALL, X, 4, "#a08a76"); fy(-4, Y, 0, 4, WALL, "#7b6858"); fx(X, -4, 0, 4, WALL, "#6d5b4d");
  const [cx, cy] = at(0, 0); r(cx - 1, cy - WALL, 2, WALL, "rgba(80,60,50,.2)");
  // Tiles behind the worktop
  fx(0, 24, 23, 80, 11, "#e6e3d3"); for (let u = 24; u < 104; u += 6) fx(0, u, 23, 1, 11, "#cfcdbb"); fx(0, 24, 28, 80, 1, "#cfcdbb");
  windowPane(p, s);
}
function windowPane({ fx }, s) {
  const y = 34, z = 38, w = 38, h = 28, sky = s.evening ? ["#2b3557", "#3d4569", "#6b5a78"] : s.rain ? ["#a9b4ba", "#b7c0c3", "#c4cac8"] : ["#a9cfe0", "#c3dfe6", "#e8ecda"];
  fx(0, y - 3, z - 3, w + 6, h + 6, "#f4eee0");
  fx(0, y, z, w, h, sky[0]); fx(0, y, z, w, 18, sky[1]); fx(0, y, z, w, 11, sky[2]);
  const roofs = s.evening ? ["#2a2c45", "#23253c"] : s.rain ? ["#8d8f93", "#7d8085"] : ["#b98d74", "#a37a66"], leaf = s.evening ? "#27403c" : s.rain ? "#6e8571" : "#7fa06f";
  fx(0, y, z, 13, 9, roofs[0]); fx(0, y + 2, z + 9, 9, 2, roofs[1]); fx(0, y + 13, z, 11, 6, roofs[1]); fx(0, y + 30, z, 8, 11, roofs[0]);
  if (s.evening) for (const [a, b] of [[3, 4], [8, 4], [16, 2], [33, 6]]) fx(0, y + a, z + b, 2, 2, "#ffd98a");
  fx(0, y + 23, z, 8, 12, leaf); fx(0, y + 24, z + 12, 5, 2, leaf); fx(0, y + 21, z + 3, 2, 6, leaf);
  if (s.rain) for (let n = 0; n < 16; n++) fx(0, y + 1 + Math.floor(noise(n, 9) * (w - 2)), z + 2 + Math.floor(noise(n, 8) * (h - 7)), 1, 4, `rgba(240,248,250,${s.evening ? 0.35 : 0.7})`);
  fx(0, y + 18, z, 2, h, "#f4eee0"); fx(0, y, z + 15, w, 1, "#f4eee0"); fx(0, y - 4, z - 5, w + 8, 2, "#fffaf0"); fx(0, y - 4, z - 6, w + 8, 1, "rgba(60,60,40,.3)");
  fx(0, y - 4, z + h, w + 8, 5, "#c9826a"); fx(0, y - 4, z + h - 3, w + 8, 3, "#b8705a"); for (let u = 0; u < w + 8; u += 5) fx(0, y - 4 + u, z + h - 4, 1, 8, "#a86350"); // a short curtain
}
// The kitchen cupboard, one door ajar, with mismatched mugs hanging under it
function cupboard({ box, fx, px }) {
  box(0, 79, 46, 10, 26, 22, ["#7f9c88", "#5d7867", "#66826f"]);
  fx(10, 80, 48, 11, 18, "#71907c"); fx(10, 81, 49, 9, 16, "#66826f"); fx(10, 89, 55, 1, 4, "#d9b36a");
  fx(10, 93, 48, 11, 18, "#3c4b41"); fx(10, 94, 48, 9, 2, "#c79a68"); fx(10, 94, 57, 9, 1, "#c79a68");
  for (const [y, z, c, h] of [[94, 50, "#c0523f", 5], [97, 50, "#e3c884", 6], [101, 50, "#d8dfe0", 4], [95, 58, "#d9a94e", 6], [99, 58, "#8fae9b", 5]]) fx(10, y, z, 3, h, c);
  for (const [y, c] of [[80, "#c9826a"], [86, "#f0eadb"], [92, "#6d8da0"], [98, "#d9a94e"]]) { px(5, y, 42, 4, 4, c, -2, 0); px(5, y, 41, 1, 2, c, 2, 0); }
}
function fridge({ box, fx }, s) {
  box(0, 2, 0, 20, 20, 50, CREAM);
  if (s.fridge) { // open: a lit inside, shelves, and the door swung right back
    fx(20, 4, 3, 16, 29, "#fdf6dc"); fx(20, 4, 3, 16, 2, "#cfc7ae"); for (const z of [12, 21]) fx(20, 4, z, 16, 1, "#b9c4c4");
    for (const [y, z, h, c] of [[6, 13, 5, "#6f9b57"], [10, 13, 4, "#c0523f"], [14, 13, 6, "#fffaf0"], [6, 22, 6, "#8fb3c4"], [11, 22, 3, "#d9a94e"], [15, 22, 5, "#c9826a"], [7, 5, 5, "#8bbb78"], [13, 5, 4, "#e3b878"]]) fx(20, y, z, 3, h, c);
    fx(20, 2, 33, 20, 1, "#a89f8b"); fx(20, 4, 36, 2, 8, "#9a917d"); fx(20, 12, 38, 5, 6, s.ticket ? "#f2c14e" : "#8fb3c4"); box(4, 5, 50, 12, 13, 5, ["#cfa673", "#b88c58", "#9c7347"]);
    box(20, 22, 3, 18, 2, 30, ["#f0eadb", "#ddd5c3", "#c4bba7"]); return;
  }
  fx(20, 2, 33, 20, 1, "#a89f8b"); fx(20, 4, 36, 2, 8, "#9a917d"); fx(20, 4, 20, 2, 10, "#9a917d");
  fx(20, 12, 38, 5, 6, s.ticket ? "#f2c14e" : "#8fb3c4"); fx(20, 13, 21, 6, 7, "#fffaf0"); fx(20, 14, 25, 4, 1, "#a88"); fx(20, 14, 23, 4, 1, "#a88"); fx(20, 15, 28, 2, 1, "#c0523f");
  box(4, 5, 50, 12, 13, 5, ["#cfa673", "#b88c58", "#9c7347"]);
}
function units({ box, fx, top, px }, s) {
  box(0, 24, 0, 20, 80, 20, GREEN); fx(20, 24, 0, 80, 3, "#33443a");
  for (let y = 25; y < 104; y += 16) { fx(20, y, 4, 14, 15, "#567060"); fx(20, y, 18, 14, 1, "#7b9784"); fx(20, y + 5, 15, 4, 1, "#d9b36a"); }
  fx(20, 73, 3, 14, 16, "#3d4246"); fx(20, 74, 5, 12, 8, s.cooking ? "#e79a4a" : "#23272b"); fx(20, 74, 15, 12, 1, "#aab0b3"); // the oven
  box(0, 24, 20, 22, 80, 3, ["#e0bd8c", "#c79d69", "#b18654"]);
  for (let y = 30; y < 104; y += 11) top(0, y, 23, 22, 1, "rgba(150,104,60,.35)");
  top(5, 42, 23, 12, 14, "#8f9a9c"); top(6, 43, 23, 10, 12, "#c9d1d1"); top(7, 45, 23, 8, 8, "#a7b1b2"); px(2, 49, 23, 1, 9, "#8c9698", 0, -9); px(2, 49, 32, 4, 1, "#8c9698"); // sink and tap
  top(3, 72, 23, 16, 17, "#33383c"); for (const [x, y] of [[5, 74], [12, 74], [5, 82], [12, 82]]) top(x, y, 23, 5, 5, s.cooking && x === 12 && y === 74 ? "#f08a4b" : "#565d61"); // the hob
}
function worktop({ box, px, top }, s) {
  box(4, 27, 23, 7, 7, 7, ["#d7dcdc", "#b5bcbd", "#939c9e"]); px(7, 30, 31, 3, 2, "#3d4246", -1); px(11, 34, 28, 2, 1, "#b5bcbd"); // kettle
  // Drying rack by the sink: two plates and a bowl
  top(4, 58, 23, 13, 11, "#9aa5a6"); for (let y = 58; y < 69; y += 2) top(4, y, 24, 13, 1, "#dfe5e4");
  for (const [y, c] of [[59, "#fffaf0"], [62, "#8fb3c4"], [65, "#e8b7a4"]]) { px(9, y, 24, 6, 7, c, -2, -7); px(9, y, 25, 4, 5, "rgba(90,90,90,.16)", -1, -5); }
  top(7, 92, 23, 11, 9, "#b88450"); top(8, 93, 24, 9, 7, "#cf9c66"); // chopping board, tomato, onion
  px(10, 96, 25, 4, 3, "#c0523f", -2, -1); px(10, 96, 28, 1, 1, "#6f9150"); px(14, 97, 25, 3, 2, "#d8b56b", 0, -1);
}
function bag({ box, px }) { box(12, 30, 23, 8, 9, 11, ["#a87c50", "#cfa270", "#b5895a"]); px(14, 32, 37, 2, 6, "#e3b878", 0, -4); px(17, 36, 36, 4, 3, "#6f9b57", -1, -1); px(19, 33, 36, 3, 2, "#c0523f", 1); }
function pan({ box, px }) { box(11, 73, 23, 8, 8, 5, ["#5c666b", "#7b868b", "#5f6a6f"]); px(15, 77, 28, 6, 2, "#d0633f", -3, -1); px(15, 77, 28, 2, 1, "#f1c37a", -1, -1); px(19, 81, 27, 6, 1, "#3d4246", 2, 2); }
export const handset = ({ top }, s) => { top(53, 11, 12, 5, 9, "#2a2f36"); top(54, 12, 13, 3, 7, s.phone ? "#bfe6ff" : "#5d6875"); };
export const letter = ({ top }, s) => { top(102, 6, 1, 9, 7, "#fffaf0"); if (s.paid) top(103, 7, 1, 7, 5, "#dfe9e6"); else { top(108, 7, 1, 2, 2, "#c0523f"); top(103, 11, 1, 5, 1, "#c4bba7"); } };
function sofa({ box, fy, fx, top }, s) {
  const C = ["#c97f63", "#b56a50", "#985441"];
  box(26, 0, 0, 46, 6, 24, C); box(26, 6, 3, 46, 17, 8, C); fy(29, 23, 0, 2, 3, "#5b4030"); fy(67, 23, 0, 2, 3, "#5b4030");
  box(26, 2, 3, 6, 21, 15, C); top(32, 6, 11, 17, 16, "#d18a6d"); top(49, 6, 11, 17, 16, "#cd8468"); fy(48, 22, 5, 1, 6, "#8f4e3c");
  fy(34, 9, 11, 10, 10, "#dfb35d"); fy(35, 9, 12, 8, 1, "#c4973f"); fy(34, 9, 20, 10, 1, "#efcb80");
  top(26, 14, 18, 6, 9, "#7e93a3"); fy(26, 23, 8, 6, 10, "#8fa3b2"); fy(26, 23, 12, 6, 1, "#e9e2d2"); fy(26, 23, 9, 6, 1, "#e9e2d2"); // a throw over the arm
  if (!s.away) handset({ top }, s); // the phone
  box(66, 2, 3, 6, 21, 15, C); fx(72, 4, 6, 17, 1, "#874736");
}
function print({ fy }, s) {
  fy(9, 0, 53, 16, 15, "rgba(80,56,36,.28)"); fy(8, 0, 54, 16, 15, "#8e6642"); fy(9, 0, 55, 14, 13, "#f3ecde");
  if (s.print === "sea") { fy(10, 0, 56, 12, 11, "#cfe0e2"); fy(10, 0, 56, 12, 4, "#5f87a0"); fy(10, 0, 58, 5, 1, "#a9c4cf"); fy(15, 0, 60, 2, 4, "#fffaf0"); fy(14, 0, 59, 4, 1, "#a65a44"); }
  else if (s.print === "leaf") { fy(10, 0, 56, 12, 11, "#ecdcc0"); fy(15, 0, 57, 1, 9, "#4a6b40"); fy(12, 0, 59, 3, 3, "#6f9d5f"); fy(16, 0, 60, 4, 3, "#5d8a52"); fy(13, 0, 63, 2, 2, "#7bab69"); }
  else { fy(10, 0, 56, 12, 11, "#f0d9b0"); fy(10, 0, 56, 12, 4, "#6f8b78"); fy(14, 0, 60, 7, 2, "#6f8b78"); fy(10, 0, 56, 6, 2, "#4b6354"); fy(18, 0, 63, 3, 3, "#e59a5a"); }
}
function boards({ fy }, s) {
  // The noticeboard: cork, a few pinned papers
  fy(39, 0, 37, 28, 24, "rgba(80,56,36,.28)"); fy(38, 0, 38, 28, 24, "#9c7148"); fy(40, 0, 40, 24, 20, "#cfa673");
  for (let n = 0; n < 26; n++) fy(40 + Math.floor(noise(n, 3) * 23), 0, 40 + Math.floor(noise(n, 4) * 19), 1, 1, "#b88c58");
  fy(42, 0, 47, 9, 11, "#fffaf0"); fy(43, 0, 54, 6, 1, "#8fa3b2"); fy(43, 0, 52, 7, 1, "#c4bba7"); fy(43, 0, 50, 5, 1, "#c4bba7"); fy(46, 0, 57, 1, 1, "#b9594a");
  fy(53, 0, 50, 8, 8, "#f4d08a"); fy(54, 0, 55, 6, 1, "#b88c3e"); fy(54, 0, 53, 4, 1, "#b88c3e"); fy(56, 0, 57, 1, 1, "#205b61"); fy(54, 0, 41, 9, 7, "#c9d8c2"); fy(55, 0, 45, 6, 1, "#6f8b78"); fy(43, 0, 41, 8, 4, "#dfe6ea");
  if (s.pinned) { fy(48, 0, 44, 9, 11, "rgba(80,56,36,.3)"); fy(47, 0, 45, 9, 11, "#fffaf0"); fy(48, 0, 52, 7, 1, "#205b61"); for (const z of [50, 48, 46]) fy(48, 0, z, 6, 1, "#c4bba7"); fy(51, 0, 55, 1, 1, "#c0523f"); }
  // The calendar beside the door: a red band, days crossed off up to today
  fy(79, 0, 36, 15, 22, "rgba(80,56,36,.28)"); fy(78, 0, 37, 15, 22, "#fffaf0"); fy(78, 0, 53, 15, 6, "#b9594a"); fy(81, 0, 55, 9, 2, "#f2d9cd"); fy(85, 0, 59, 1, 2, "#6b5a4d");
  for (let d = 0; d < 4; d++) for (let k = 0; k < 3; k++) fy(79 + d * 3 + (d > 1 ? 1 : 0), 0, 48 - k * 5, 2, 3, k !== 1 ? "#eee6d6" : d < s.day ? "#8fae9b" : d === s.day ? "#e0a63f" : d === 3 ? "#e8b7a4" : "#ddd3bf");
}
function door({ fy, fx, top, box, px }, s) {
  fy(95, 0, 0, 24, 62, "#f6efe0");
  if (s.door) { // open: daylight (or dusk) and the houses across the road, with the door swung in
    const [sky, wall, road] = s.evening ? ["#3d4569", "#4a3f55", "#33364a"] : s.rain ? ["#b7c0c3", "#8d8f93", "#7d8085"] : ["#cfe6ec", "#c4a184", "#b3ada3"];
    fy(97, 0, 0, 20, 59, sky); fy(97, 0, 0, 20, 34, wall); fy(97, 0, 34, 20, 3, "#6b5a58"); fy(97, 0, 0, 20, 12, road); for (const x of [100, 109]) fy(x, 0, 19, 5, 9, s.evening ? "#ffd98a" : "#e8ecda");
    top(97, 0, 0, 20, 26, s.evening ? "rgba(120,130,190,.25)" : "rgba(255,244,205,.38)");
  } else fy(97, 0, 0, 20, 59, "#4f7083");
  if (!s.door) { fy(97, 0, 0, 1, 59, "#3d5a6b"); fy(97, 0, 58, 20, 1, "#6d8da0");
  for (const z of [6, 24]) for (const x of [100, 108]) { fy(x, 0, z, 6, 14, "#44626f"); fy(x, 0, z, 6, 1, "#6d8da0"); }
  fy(101, 0, 43, 12, 11, s.evening ? "#3d4569" : s.rain ? "#b7c0c3" : "#cfe4e6"); fy(106, 0, 43, 1, 11, "#4f7083"); fy(101, 0, 48, 12, 1, "#4f7083"); fy(114, 0, 26, 2, 4, "#e2bd6d"); fy(104, 0, 21, 6, 2, "#e2bd6d"); }
  top(97, 4, 0, 20, 12, "#8b7a5f"); top(98, 5, 0, 18, 10, "#a39070"); for (let i = 0; i < 4; i++) top(100 + i * 4, 6, 0, 1, 8, "#8b7a5f");
  box(84, 1, 0, 7, 7, 13, ["#4a5a66", "#7e93a3", "#66798a"]); px(86, 4, 13, 1, 12, "#3b2f2a", 0, -12); px(86, 4, 15, 3, 7, "#b9594a", -1, -9); px(88, 5, 13, 1, 11, "#3b2f2a", 2, -10); px(88, 5, 15, 3, 6, "#205b61", 1, -8); // umbrellas
  if (s.door) { box(97, 0, 0, 2, 19, 59, ["#6d8da0", "#3d5a6b", "#4f7083"]); for (const z of [6, 24]) for (const y of [3, 11]) fx(99, y, z, 5, 14, "#44626f"); fx(99, 4, 43, 11, 10, "#9fb6bf"); fx(99, 15, 26, 2, 4, "#e2bd6d"); }
}
function rug({ top }) {
  top(34, 30, 0, 58, 42, "#d9cbb2"); top(36, 32, 0, 54, 38, "#66788c"); top(39, 35, 0, 48, 32, "#d9cbb2"); top(41, 37, 0, 44, 28, "#7b8da0");
  for (let i = 0; i < 5; i++) { top(45 + i * 8, 40, 0, 4, 4, "#d9b36a"); top(45 + i * 8, 58, 0, 4, 4, "#d9b36a"); top(45 + i * 8, 49, 0, 4, 4, "#c2705a"); }
}
function table({ box, top }) {
  for (const [x, y] of [[50, 42], [70, 42], [50, 58], [70, 58]]) box(x, y, 0, 2, 2, 9, WOOD);
  box(48, 40, 9, 26, 22, 2, ["#d3a874", "#b08355", "#936a44"]);
  box(51, 49, 11, 10, 8, 1, ["#5f7f9a", "#4a657c", "#3d5468"]); top(52, 50, 12, 8, 6, "#f3ecde"); for (const y of [51, 53]) top(53, y, 12, 6, 1, "#a9b6bd"); top(60, 48, 12, 1, 8, "#c0523f"); // the notebook and a pen
  box(64, 51, 11, 7, 6, 2, ["#8a5a3c", "#6f452c", "#5c3823"]); top(65, 53, 13, 5, 1, "#c79a68"); // the wallet
  box(63, 43, 11, 4, 4, 4, ["#7a4f35", "#c9826a", "#a8644f"]); // tea
}
const lampOn = (s) => s.lampOn ?? !!s.evening;
function lamp({ r, at }, s) {
  const [x, y] = at(77, 10), c = SHADE[s.lamp] ?? SHADE.amber, k = lampOn(s) ? 2 : 0; r(x - 3, y - 1, 7, 2, "#5a4a3c"); r(x, y - 40, 1, 40, "#6f5a46");
  for (let i = 0; i < 9; i++) r(x - 3 - Math.floor(i / 2), y - 49 + i, 7 + Math.floor(i / 2) * 2, 1, c[k + (i > 5 ? 1 : 0)]);
}
function dining({ box, top, px, at, r }, s) {
  for (const [x, y] of [[54, 78], [76, 78], [54, 98], [76, 98]]) box(x, y, 0, 2, 2, 17, WOOD);
  box(52, 76, 17, 28, 26, 2, ["#dcb584", "#b98c5c", "#9c7148"]);
  if (!s.jars) {
  top(56, 82, 19, 9, 12, "#8fae9b"); px(61, 88, 20, 9, 3, "#fffaf0", -4, -1); px(61, 88, 20, 5, 1, "#e4dac7", -2);
  box(71, 85, 19, 4, 4, 5, ["#9fc0c4", "#7ba3a9", "#5f868d"]); px(73, 87, 25, 1, 5, "#5d8a52", 0, -5); px(73, 87, 30, 3, 3, "#d98a8a", -1, -2); px(73, 87, 28, 2, 2, "#e8c069", 2, -2);
  }
  if (s.money) { // notes and coins, not in a jar yet
    for (const [x, y, c, d] of [[62, 90, "#8b7fb0", "#a99fce"], [66, 93, "#b8705a", "#d99a7e"], [60, 95, "#5f8f8a", "#8fbdb6"]]) { top(x, y, 19, 8, 5, c); top(x + 1, y + 1, 19, 6, 3, d); top(x + 3, y + 2, 19, 2, 1, "#f0eadb"); }
    for (const [x, y, c] of [[72, 95, "#d9b36a"], [75, 93, "#d7dcdc"], [74, 97, "#d7dcdc"], [70, 98, "#b8705a"]]) { px(x, y, 19, 4, 2, c, -2, -1); px(x, y, 20, 4, 1, "#fff3d0", -2, -1); }
  }
  if (s.jars) for (const [k, x, y] of JARS) if (k in s.jars) { const [a, b] = at(x, y); jar(r, a - 4, b - 19 - 12, s.jars[k], JAR[k]); }
}
// Where each pot stands on the big table, and its colour. A jar is 9 x 13; fill: 0 to 1.
export const JARS = [["left", 56, 80], ["charge", 63, 80], ["food", 70, 80], ["travel", 77, 80]], JAR = { left: "#d9b36a", charge: "#8fb3c4", food: "#6f9b57", travel: "#c0523f" };
export function jar(r, x, y, fill, c) {
  r(x + 1, y, 7, 2, c); r(x + 1, y, 7, 1, "rgba(255,255,255,.35)"); r(x, y + 2, 9, 11, "#cfdfe0"); r(x + 7, y + 2, 2, 11, "#a9bfc2");
  const h = Math.min(9, Math.ceil(fill * 9)); for (let i = 0; i < h; i++) { r(x + 1, y + 11 - i, 7, 1, i % 2 ? "#c79a4c" : "#e6c376"); r(x + 1 + ((i * 3) % 5), y + 11 - i, 2, 1, i % 3 ? "#f3dfa4" : "#d7dcdc"); }
  r(x + 1, y + 3, 1, 8, "rgba(255,255,255,.8)"); r(x + 2, y + 6, 5, 3, "#fffaf0"); r(x + 2, y + 6, 5, 1, c);
}
const LEAVES = [[-1, -22, 2, 22, "#4a6b40"], [-9, -14, 8, 4, "#5d8a52"], [-11, -17, 6, 4, "#6f9d5f"], [2, -18, 8, 4, "#5d8a52"], [6, -22, 5, 5, "#6f9d5f"], [-6, -24, 5, 6, "#7bab69"], [1, -29, 4, 8, "#7bab69"], [-3, -31, 3, 6, "#8bbb78"], [-7, -8, 6, 3, "#4f7846"], [2, -9, 7, 3, "#4f7846"]];
const NEW_LEAF = [[1, -35, 2, 8, "#6f9d5f"], [2, -39, 6, 5, "#a6d488"], [6, -42, 4, 4, "#c0e6a0"]]; // grows a piece at a time
function plant({ box, at, r }, s) { box(104, 90, 0, 11, 11, 10, ["#5a4030", "#bd7453", "#9c5b40"]); const [x, y] = at(110, 96); for (const [dx, dy, w, h, c] of [...LEAVES, ...NEW_LEAF.slice(0, s.leaf ?? 0)]) r(x + dx, y - 10 + dy, w, h, c); }

// The person: an adult in a green jumper and jeans. stride: which foot is forward while walking. coat: dressed for outside.
function person({ r, at }, [wx, wy], back, stride, face, coat) {
  const [cx, cy] = at(wx, wy), x = cx - 6, y = cy - 41, k = face < 0 ? 1 : 0;
  const skin = "#a8714f", skin2 = "#8c5b3e", hair = "#33251f", top = coat ? "#4d6278" : "#4f7a68", top2 = coat ? "#3c4e60" : "#3e6253", jean = "#48566e", jean2 = "#3a465b", low = coat ? 5 : 0;
  r(x + 2, y + 25, 4, 13 - (stride === 1 ? 2 : 0), jean); r(x + 7, y + 25, 4, 13 - (stride === 2 ? 2 : 0), jean2); r(x + 1, y + 38 - (stride === 1 ? 2 : 0), 5, 3, "#e8e0d0"); r(x + 7, y + 38 - (stride === 2 ? 2 : 0), 5, 3, "#d3c9b6");
  r(x + 1, y + 11, 11, 15 + low, top); r(x + 9, y + 12, 3, 14 + low, top2); r(x - 1, y + 12, 2, 11, top); r(x + 12, y + 12, 2, 11, top2); r(x - 1, y + 23, 2, 3, skin); r(x + 12, y + 23, 2, 3, skin2); r(x + 1, y + 24 + low, 11, 1, top2);
  r(x + 5, y + 9, 3, 3, skin2); r(x + 2, y + 1, 9, 9, skin); r(x + 9, y + 2, 2, 7, skin2); r(x + 1, y - 1, 11, 4, hair); r(x + 2, y - 2, 8, 1, hair); r(x + 1, y + 2, 1, 4, hair); r(x + 11, y + 2, 1, 4, hair);
  if (back) { r(x + 2, y + 1, 9, 7, hair); r(x + 3, y, 5, 1, "#4a372e"); r(x + 4, y + 11, 5, 1, coat ? "#d9a94e" : "#6b9582"); }
  else { r(x + 4 - k, y + 5, 1, 2, "#2a1d18"); r(x + 8 - k, y + 5, 1, 2, "#2a1d18"); r(x + 5 - k, y + 8, 3, 1, "#7a4a34"); r(x + 2, y + 2, 6, 1, hair); r(x + 4, y + 11, 5, 1, coat ? "#d9a94e" : "#e8e0d0"); if (coat) r(x + 5, y + 12, 1, 18, top2); }
}

// ---------- The street: a corner shop, two houses, a bus stop ----------
function ground({ fy, fx, top }, s) {
  const wet = s.rain; fy(0, 74, -8, 156, 8, "#6d6a68"); fx(156, 0, -8, 74, 8, "#585553");
  top(0, 0, 0, 156, 34, wet ? "#b3ada3" : "#cfc5b4"); for (let x = 0; x < 156; x += 12) fx(x, 16, 0, 18, 1, "rgba(90,80,70,.25)"); fy(0, 25, 0, 156, 1, "rgba(90,80,70,.25)");
  top(0, 34, -2, 156, 40, wet ? "#5c6168" : "#7a7b7d"); fy(0, 34, -2, 156, 2, "#a59c8e"); for (let n = 0; n < 150; n++) top(Math.floor(noise(n, 1) * 154), 36 + Math.floor(noise(n, 2) * 36), -2, 2, 1, n % 2 ? "rgba(255,255,255,.07)" : "rgba(0,0,0,.09)");
  for (let x = 4; x < 150; x += 22) top(x, 53, -2, 12, 2, "#e9e2d2"); top(60, 37, -2, 58, 1, "#e6c15f"); top(60, 40, -2, 58, 1, "#e6c15f");
  if (wet) for (const [x, y, w, d] of [[14, 60, 26, 7], [96, 63, 34, 6], [120, 24, 16, 5], [40, 42, 14, 4]]) { top(x, y, y > 34 ? -2 : 0, w, d, "#8795a1"); top(x + 3, y + 1, y > 34 ? -2 : 0, w - 9, 1, "#b9c6cd"); }
}
function house(x, w, wall, dark, doorC) { return ({ box, fy, top }, s) => {
  box(x, 0, 0, w, 15, 48, [dark, wall, dark]); for (let z = 3; z < 48; z += 4) fy(x, 15, z, w, 1, "rgba(60,30,20,.13)");
  for (let i = 0; i < 9; i++) top(x - 1 + 0, i, 48 + i * 1.4 | 0, w + 2, 15 - i, i % 2 ? "#6b5a58" : "#5f4f4e"); box(x + w - 11, 3, 58, 6, 5, 9, ["#8a4a3a", "#a85d48", "#8a4a3a"]);
  const lit = s.evening ? "#ffd98a" : s.rain ? "#9fb0b8" : "#b9d3da";
  for (const [a, z] of [[5, 28], [w - 15, 28], [w - 16, 8]]) { fy(x + a - 1, 15, z - 1, 12, 14, "#f0eadb"); fy(x + a, 15, z, 10, 12, a === 5 && s.evening ? "#46506e" : lit); fy(x + a + 5, 15, z, 1, 12, "#f0eadb"); fy(x + a, 15, z + 6, 10, 1, "#f0eadb"); }
  fy(x + 5, 15, 0, 11, 21, "#f0eadb"); fy(x + 6, 15, 0, 9, 19, doorC); fy(x + 8, 15, 12, 5, 4, lit); fy(x + 13, 15, 8, 1, 2, "#e2bd6d");
}; }
function shop({ box, fy, top }, s) {
  box(2, 0, 0, 56, 15, 46, ["#7e7468", "#cbb894", "#a8956f"]); fy(2, 15, 43, 56, 3, "#8e7c5c"); fy(2, 15, 33, 56, 9, "#205b61"); fy(12, 15, 37, 26, 2, "#f0eadb"); fy(41, 15, 36, 5, 4, "#f4d08a");
  const glass = s.evening ? "#ffdf9c" : "#bcd4d6"; fy(5, 15, 7, 32, 18, "#f0eadb"); fy(6, 15, 8, 30, 16, glass); fy(21, 15, 8, 1, 16, "#f0eadb");
  for (const [x, c, h] of s.noEggs ? [[31, "#c0523f", 6]] : [[7, "#c0523f", 4], [11, "#d9a94e", 5], [15, "#6f9b57", 4], [23, "#e3b878", 6], [27, "#8fb3c4", 5], [31, "#c0523f", 6]]) fy(x, 15, 9, 3, h, c); fy(6, 15, 8, 30, 1, "#8e6642");
  if (s.noEggs) { fy(6, 15, 15, 30, 1, "#8e6642"); fy(7, 15, 16, 4, 5, "#d9a94e"); fy(12, 15, 16, 4, 6, "#6f9b57"); fy(28, 15, 16, 6, 4, "#8fb3c4"); fy(9, 15, 9, 9, 2, "#d8d2c4"); fy(23, 15, 9, 6, 2, "#d8d2c4"); fy(12, 15, 10, 6, 4, "#fffaf0"); fy(13, 15, 12, 4, 1, "#c0523f"); } // two empty egg trays and a small card
  fy(41, 15, 0, 14, 27, "#f0eadb"); fy(42, 15, 0, 12, 25, "#2f6a70"); fy(44, 15, 9, 8, 14, glass); fy(52, 15, 11, 1, 3, "#e2bd6d");
  for (let i = 0; i < 9; i++) for (let x = 3; x < 57; x += 6) top(x, 15 + i, 32 - i, 6, 1, (x / 6 | 0) % 2 ? "#f0eadb" : "#6f8b78"); for (let x = 3; x < 57; x += 6) fy(x, 24, 21, 6, 3, (x / 6 | 0) % 2 ? "#dcd4c2" : "#5d7867"); // the awning
  for (const [x, c, d] of [[6, "#c0523f", "#d9765f"], [15, "#fff6e2", "#e8d3ad"], [24, "#6f9b57", "#8bbb78"]]) { box(x, 17, 0, 8, 7, 6, ["#8e6642", "#b98c5c", "#9c7148"]); if (x === 15 && s.noEggs) { top(16, 18, 6, 6, 5, "#4a3022"); fy(15, 24, 5, 9, 7, "#5e3b26"); fy(16, 24, 6, 7, 5, "#fffaf0"); for (let i = 0; i < 4; i++) { fy(17 + i, 24, 6 + i, 1, 1, "#c0523f"); fy(20 - i, 24, 6 + i, 1, 1, "#c0523f"); } continue; } for (let n = 0; n < 6; n++) top(x + 1 + (n % 3) * 2, 18 + Math.floor(n / 3) * 3, 7, 2, 2, n % 2 ? c : d); }
}
const tree = ({ box, at, r }) => { box(146, 20, 0, 3, 3, 38, ["#7b5a40", "#7b5a40", "#634732"]); const [x, y] = at(147, 21); for (const [dx, dy, w, h, c] of [[-13, -50, 26, 20, "#5d8a52"], [-9, -56, 18, 8, "#6f9d5f"], [-15, -44, 30, 10, "#557f4b"], [-7, -53, 9, 6, "#8bbb78"], [2, -46, 8, 5, "#6f9d5f"], [-11, -40, 8, 4, "#4a6b40"]]) r(x + dx, y + dy, w, h, c); };
function shelter({ fy, fx, box, top, px }, s) {
  for (const x of [70, 106]) box(x, 20, 0, 2, 2, 31, ["#3f4d52", "#56666c", "#3f4d52"]);
  fy(72, 20, 5, 34, 24, s.rain ? "rgba(178,196,204,.6)" : "rgba(196,221,224,.6)"); fy(88, 20, 5, 1, 24, "#56666c"); fy(74, 20, 12, 3, 15, "rgba(255,255,255,.35)"); fy(92, 20, 9, 11, 16, "#fffaf0"); fy(93, 20, 14, 9, 10, "#c9d8c2"); fy(93, 20, 11, 7, 1, "#8fa3b2");
  box(75, 22, 7, 24, 5, 2, ["#c79a68", "#a97d50", "#8e6642"]); box(77, 23, 0, 2, 2, 7, WOOD); box(94, 23, 0, 2, 2, 7, WOOD);
  box(68, 17, 31, 42, 15, 3, ["#4a7f84", "#205b61", "#1a4a4f"]); top(70, 18, 34, 38, 3, "rgba(255,255,255,.16)");
  if (s.board) { fy(73, 20, 19, 14, 9, "#22282c"); for (const [z, w] of [[25, 9], [22, 11], [20, 7]]) fy(75, 20, z, w, 1, z === 25 && s.busOff ? "#e2725c" : "#f0b24a"); if (s.busOff) { fy(73, 20, 24, 14, 3, "#c0523f"); fy(75, 20, 25, 10, 1, "#fffaf0"); } }
  if (s.game) return;
  box(116, 29, 0, 2, 2, 38, ["#d8d2c4", "#a7a396", "#8b877b"]); fy(112, 31, 29, 12, 10, "#fffaf0"); fy(113, 31, 34, 10, 4, "#205b61"); fy(114, 31, 31, 7, 1, "#8fa3b2"); // the stop
}
function bus({ box, fy, fx, top }, s) {
  const x = 30, y = 42, [body, side, sill] = s.livery === "blue" ? ["#4f7083", "#3d5a6b", "#2f4857"] : ["#a5483b", "#8a3b30", "#6f3027"]; for (const w of [x + 8, x + 48]) { fy(w, y + 17, -2, 9, 6, "#2a2d30"); if (s.game) fy(w + (s.wheel ? 2 : 5), y + 17, s.wheel ? 0 : 1, 2, 2, "#939c9e"); }
  box(x, y, 1, 66, 17, 25, ["#ddd3bf", body, side]); fy(x, y + 17, 22, 66, 4, "#e9dfc9"); fx(x + 66, y, 22, 17, 4, "#d3c8b0");
  const g = s.evening ? "#ffe3a3" : "#a9c6cd"; fy(x + 3, y + 17, 11, 60, 10, "#3b3432"); for (let i = 0; i < 5; i++) fy(x + 4 + i * 12, y + 17, 12, 10, 8, g); fy(x + 53, y + 17, 3, 9, 18, "#3b3432"); fy(x + 54, y + 17, 4, 3, 16, g); fy(x + 58, y + 17, 4, 3, 16, g);
  fx(x + 66, y + 1, 9, 15, 12, "#3b3432"); fx(x + 66, y + 2, 10, 13, 10, g); fx(x + 66, y + 3, 22, 11, 3, "#2a2d30"); fx(x + 66, y + 5, 23, 7, 1, "#f4d08a"); fx(x + 66, y + 1, 4, 3, 2, "#fff3c8"); fx(x + 66, y + 13, 4, 3, 2, "#fff3c8"); fy(x, y + 17, 1, 66, 2, sill);
  if (s.rider) { fy(x + 29, y + 17, 12, 7, 5, s.coatC ?? "#4d6278"); fy(x + 30, y + 17, 15, 5, 5, "#a8714f"); fy(x + 30, y + 17, 18, 5, 2, "#33251f"); }
}
const lampPost = ({ box, at, r }, s) => { box(4, 28, 0, 2, 2, 46, ["#4a5257", "#4a5257", "#3a4146"]); const [x, y] = at(5, 29); r(x, y - 48, 9, 1, "#3a4146"); r(x + 6, y - 47, 5, 2, s.evening ? "#ffe6a8" : "#d8d2c4"); };

// ---------- Light ----------
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export function light(g, size, base, glows, dx = 0, dy = 0) { // dx, dy: where this piece sits in the scene
  const img = g.getImageData(0, 0, size.w, size.h), d = img.data, near = glows.map((n) => n[2] ** 2);
  for (let y = 0, i = 0; y < size.h; y++) for (let x = 0; x < size.w; x++, i += 4) {
    if (!d[i + 3]) continue;
    const X1 = x + dx, Y1 = y + dy, dither = (BAYER[((Y1 % 4) + 4) % 4 * 4 + ((X1 % 4) + 4) % 4] / 16 - 0.5) * 0.9;
    let r = base[0], v = base[1], b = base[2];
    for (let n = 0; n < glows.length; n++) { const o = glows[n], a = X1 - o[0], c = (Y1 - o[1]) * 1.15, far = a * a + c * c; if (far >= near[n]) continue; const q = Math.max(0, Math.round((1 - Math.sqrt(far) / o[2]) * 6 + dither)) / 6; r += o[3] * q; v += o[4] * q; b += o[5] * q; }
    d[i] = d[i] * r; d[i + 1] = d[i + 1] * v; d[i + 2] = d[i + 2] * b;
  }
  g.putImageData(img, 0, 0);
}
// Sun on the floor in the shape of the window.
const sun = ({ top }) => { for (const [x, y] of [[26, 40], [26, 60], [48, 40], [48, 60]]) for (let i = 0; i < 20; i++) top(x + i, y + Math.floor(i / 3), 0, 1, 17, "rgba(255,236,176,.32)"); };
const BASE = (s) => (s.evening ? [0.6, 0.58, 0.78] : s.rain ? [0.88, 0.92, 0.98] : [0.96, 0.95, 0.96]);

// ---------- The scene ----------
// box: the element that holds the picture. show(s, place, close) draws it. s: { day 0-3, evening, rain, food, cooking, phone,
// ticket, bus, lamp, print }. place: where the person goes. close: { w, h } for a close-up of that place, null for all of it.
// box holds the picture and shrinks to it. Its parent is the stage: the picture is the biggest whole number of screen pixels
// per art pixel that fits there, so every pixel stays square and sharp.
export function mountFlat(box) {
  const out = canvas(1, 1), stage = box.parentElement; out.setAttribute("aria-hidden", "true"); box.prepend(out);
  const fit = () => { const dpr = devicePixelRatio || 1, k = Math.max(1, Math.floor((stage.clientWidth * dpr) / out.width)) / dpr; out.style.width = `${out.width * k}px`; out.style.height = `${out.height * k}px`; };
  new ResizeObserver(fit).observe(stage);
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let s = {}, size = FLAT, who = { at: HOME, back: false, face: 1 }, under = [], over = [], glows = [], frame = 0, eye = null, tick = 0, timer = 0;
  const L = (draw, edge) => layer(size, (p) => draw(p, s), edge), O = (depth, draw, edge) => ({ depth, c: L(draw, edge) });
  const inside = () => {
    const p = pen(canvas(1, 1).getContext("2d"), FLAT), up = (x, y, z) => { const [a, b] = p.at(x, y); return [a, b - z]; };
    under = [L(room, ""), L(flat(0, 24, 25, 84), ""), L(flat(26, 0, 49, 28), ""), ...(s.evening || s.rain ? [] : [L(sun, "")]), L(print), L(boards), L(door), L(rug), L(fridge), L(cupboard), L(units), L(worktop), ...(s.food ? [L(bag)] : []), ...(s.cooking ? [L(pan)] : []), L(sofa), L(lamp)];
    over = [O(108, flat(49, 41, 28, 24), ""), O(109, table), O(150, flat(52, 77, 30, 28), ""), O(158, dining), O(205, flat(104, 90, 13, 13), ""), O(206, plant)];
    glows = s.evening ? [[...up(77, 10, 42), 80, ...(SHADE[s.lamp] ?? SHADE.amber)[4]], [...up(12, 84, 34), 62, 0.55, 0.38, 0.08], [...up(66, 88, 30), 58, 0.42, 0.28, 0.02]] : [[...up(0, 53, 50), 130, ...(s.rain ? [0.1, 0.1, 0.1] : [0.2, 0.15, 0.04])]];
  };
  const outside = () => {
    const p = pen(canvas(1, 1).getContext("2d"), STREET), up = (x, y, z) => { const [a, b] = p.at(x, y); return [a, b - z]; };
    under = [L(ground, ""), L(house(104, 50, "#b9806a", "#95604d", "#4f7083")), L(house(59, 45, "#c4a184", "#9d7c62", "#6f8b78")), L(shop), L(flat(70, 20, 40, 9), ""), L(tree), L(shelter), L(lampPost)];
    over = s.bus ? [O(999, flat(29, 44, 70, 20, 0.3), ""), O(999, bus)] : [];
    glows = s.evening ? [[...up(12, 29, 34), 60, 0.6, 0.42, 0.1], [...up(28, 20, 16), 56, 0.55, 0.4, 0.1]] : [[...up(20, 0, 60), 190, ...(s.rain ? [0.06, 0.07, 0.08] : [0.14, 0.1, 0.02])]];
  };
  const paint = (stride = 0) => {
    const c = canvas(size.w, size.h), g = c.getContext("2d", { willReadFrequently: true }), p = pen(g, size);
    for (const l of under) g.drawImage(l, 0, 0);
    const me = who.at[0] + who.at[1], street = size === STREET;
    for (const o of over) if (o.depth <= me) g.drawImage(o.c, 0, 0);
    p.top(Math.round(who.at[0]) - 6, Math.round(who.at[1]) - 5, 0, 12, 11, "rgba(60,36,24,.28)"); g.drawImage(layer(size, (q) => person(q, who.at, who.back, stride, who.face, street)), 0, 0);
    for (const o of over) if (o.depth > me) g.drawImage(o.c, 0, 0);
    light(g, size, BASE(s), glows);
    if (s.phone && !street) { const [x, y] = p.at(56, 16); g.fillStyle = "rgba(191,230,255,.95)"; for (const [a, b, w, h] of [[-8, -20, 1, 4], [8, -20, 1, 4], [-6, -23, 2, 1], [5, -23, 2, 1], [0, -26, 1, 4]]) g.fillRect(x + a, y + b, w, h); }
    if (s.cooking && !street) { const [x, y] = p.at(15, 77); g.fillStyle = "rgba(255,255,255,.62)"; for (let n = 0; n < 5; n++) g.fillRect(x - 2 + ((n + tick) % 3) * 2, y - 34 - n * 4, 2, 3); }
    if (s.rain && street) { g.globalCompositeOperation = "source-atop"; g.fillStyle = "rgba(225,236,242,.55)"; for (let n = 0; n < 90; n++) g.fillRect(Math.floor(noise(n, 21) * size.w), Math.floor(noise(n, 22) * size.h + tick * 7) % size.h, 1, 4); g.globalCompositeOperation = "source-over"; }
    const v = eye ?? { x: 2, y: 0, w: size.w - 4, h: size.h }, turned = out.width !== v.w;
    out.width = v.w; out.height = v.h; out.getContext("2d").drawImage(c, -v.x, -v.y);
    if (turned) fit();
  };
  const walk = (to, done) => {
    cancelAnimationFrame(frame);
    const from = who.at, far = Math.hypot(to[0] - from[0], to[1] - from[1]), t0 = performance.now(), ms = Math.min(700, far * 11);
    if (still.matches || far < 1) { who.at = to; return done(); }
    who.back = to[0] + to[1] < from[0] + from[1]; who.face = to[0] - to[1] < from[0] - from[1] ? -1 : 1;
    const step = (t) => { const f = Math.min(1, Math.max(0, (t - t0) / ms)); who.at = [from[0] + (to[0] - from[0]) * f, from[1] + (to[1] - from[1]) * f]; if (f >= 1) return done(); paint(1 + (Math.floor((t - t0) / 110) % 2)); frame = requestAnimationFrame(step); };
    frame = requestAnimationFrame(step);
  };
  // The close-up is at least close.w wide, and as much wider as it takes to fill the stage in whole pixels.
  const zoom = (close, spot) => { if (!close || !spot) return null; const px = stage.clientWidth * (devicePixelRatio || 1), w = Math.min(size.w, Math.floor(px / Math.max(1, Math.floor(px / close.w)))); return { w, h: close.h, x: Math.round(Math.min(size.w - w, Math.max(0, spot[0] - w / 2))), y: Math.round(Math.min(size.h - close.h, Math.max(0, spot[1] - close.h / 2))) }; };
  return {
    show(next, place = "", close = null) {
      const street = place === "street", was = size; s = next; size = street ? STREET : FLAT;
      if (street) { outside(); eye = zoom(close, [128, 88]); } else { inside(); eye = zoom(close, SPOTS[place]?.eye); }
      if (was !== size) who.at = street ? [120, 40] : SPOTS.door.stand; // through the door
      clearInterval(timer); tick = 0;
      if ((s.cooking || (s.rain && street)) && !still.matches) timer = setInterval(() => { tick++; paint(); if (tick >= 12 || !out.isConnected) clearInterval(timer); }, 400); // still again inside five seconds
      const spot = SPOTS[place];
      walk(street ? [100, 33] : spot?.stand ?? HOME, () => { who.back = spot?.back ?? false; paint(); });
    },
  };
}

// ================ For the game (world.js): the same flat with things that open and light up, a person who really walks, ================
// and a street that goes on for as long as you like. world.js decides what is shown; everything here only draws.
export { BASE };
const KEEP = new Map(); // drawn pieces, so a change redraws one thing and not the whole flat
export function piece(name, size, draw, s, needs = "", edge) {
  const key = `${name}|${needs && needs.split(" ").map((k) => JSON.stringify(s[k])).join()}`;
  if (!KEEP.has(key)) { if (KEEP.size > 160) KEEP.clear(); KEEP.set(key, layer(size, (p) => draw(p, s), edge)); }
  return KEEP.get(key);
}
const spot = (size) => (x, y, z = 0) => [size.ox + x - y, size.oy + (x + y) / 2 - z];
export const upFlat = spot(FLAT);
const flatGlows = (s) => [...(lampOn(s) ? [[...upFlat(77, 10, 42), 80, ...(SHADE[s.lamp] ?? SHADE.amber)[4]]] : []), ...(s.fridge ? [[...upFlat(24, 12, 18), 44, 0.34, 0.32, 0.2]] : []), ...(s.evening ? [[...upFlat(12, 84, 34), 62, 0.55, 0.38, 0.08], [...upFlat(66, 88, 30), 58, 0.42, 0.28, 0.02]] : [[...upFlat(0, 53, 50), 130, ...(s.rain ? [0.1, 0.1, 0.1] : [0.2, 0.15, 0.04])]])];
// back: everything the person walks in front of. front: things they can go behind, each with the floor it covers.
export function flatArt(s) {
  const F = FLAT, wx = "evening rain", glows = flatGlows(s), base = BASE(s), lit = (list) => { const c = canvas(F.w, F.h), g = c.getContext("2d", { willReadFrequently: true }); for (const l of list) g.drawImage(l, 0, 0); light(g, F, base, glows); return c; };
  const P = (name, draw, needs, edge) => piece(name, F, draw, s, needs, edge);
  return { size: F, base, glows, back: lit([P("room", room, wx, ""), P("sh1", flat(0, 24, 25, 84), "", ""), P("sh2", flat(26, 0, 49, 28), "", ""), ...(s.evening || s.rain ? [] : [P("sun", sun, "", "")]), P("print", print, "print"), P("boards", boards, "day pinned"), P("door", door, `${wx} door`), P("rug", rug), P("fridge", fridge, "ticket fridge"), P("cupboard", cupboard), P("units", units, "cooking"), P("worktop", worktop), ...(s.food ? [P("bag", bag)] : []), ...(s.cooking ? [P("pan", pan)] : []), P("sofa", sofa, "away"), P("lamp", lamp, "lamp lampOn evening")]),
    front: [[48, 40, 74, 62, [P("sh3", flat(49, 41, 28, 24), "", ""), P("table", table)]], [52, 76, 80, 102, [P("sh4", flat(52, 77, 30, 28), "", ""), P("dining", dining, "jars money")]], [104, 90, 115, 101, [P("sh5", flat(104, 90, 13, 13), "", ""), P("plant", plant, "leaf")]]].map(([x0, y0, x1, y1, l]) => ({ x0, y0, x1, y1, c: lit(l) })) };
}

// ---------- The person, as a sprite: 48 x 72, feet at (24, 64) ----------
// p: { back, face -1|1, step: 0 standing, 1 to 4 walking, coat, hold, sit, blink, reach, brolly }
export const WHO = { w: 48, h: 72, ox: 24, oy: 64 };
function figure({ r }, p) {
  const f = p.face, skin = "#a8714f", skin2 = "#8c5b3e", hair = "#33251f", top = p.coat ? "#4d6278" : "#4f7a68", top2 = p.coat ? "#3c4e60" : "#3e6253", jean = "#48566e", jean2 = "#3a465b", shoe = "#e8e0d0", shoe2 = "#d3c9b6", trim = p.coat ? "#d9a94e" : p.back ? "#6b9582" : "#e8e0d0";
  const a = [0, 1, 0, -1, 0][p.step] * (p.back ? -1 : 1), up = p.step === 2 || p.step === 4 ? 1 : 0, low = p.coat ? 5 : 0, x = 18;
  let y = 23 - up;
  if (p.sit) { // on the sofa, knees towards us
    y += 7; r(x + 1, y + 22, 5, 6, jean); r(x + 7, y + 22, 5, 6, jean2); r(x, y + 26, 5, 9, jean); r(x + 6, y + 26, 5, 9, jean2); r(x - 1, y + 34, 5, 3, shoe); r(x + 5, y + 34, 5, 3, shoe2);
  } else { // one leg reaches ahead while the other lifts behind
    const leg = (dx, k, c, sc) => { const long = 13 + up + (k > 0 ? 1 : k < 0 ? -2 : 0), at = x + dx + k * f * (p.back ? -1 : 1); r(at, y + 25, 4, long, c); r(at - (f < 0 ? 1 : 0), y + 25 + long, 5, 3, sc); };
    leg(7, -a, jean2, shoe2); leg(2, a, jean, shoe);
  }
  const arm = (dx, k, c, sk) => { const n = Math.abs(k); r(x + dx + (k > 0 ? f : 0), y + 12, 2, 11 - n, c); r(x + dx + (k > 0 ? f : 0), y + 23 - n, 2, 3, sk); };
  const held = p.hold || p.reach;
  if (!held) { arm(-1, -a, top, skin); arm(12, a, top2, skin2); }
  r(x + 1, y + 11, 11, 15 + low, top); r(x + 9, y + 12, 3, 14 + low, top2); r(x + 1, y + 24 + low, 11, 1, top2);
  r(x + 5, y + 9, 3, 3, skin2); r(x + 2, y + 1, 9, 9, skin); r(x + 9, y + 2, 2, 7, skin2); r(x + 1, y - 1, 11, 4, hair); r(x + 2, y - 2, 8, 1, hair); r(x + 1, y + 2, 1, 4, hair); r(x + 11, y + 2, 1, 4, hair);
  if (p.back) { r(x + 2, y + 1, 9, 7, hair); r(x + 3, y, 5, 1, "#4a372e"); r(x + 4, y + 11, 5, 1, trim); }
  else {
    const k = f < 0 ? 1 : -1, eye = p.blink ? 1 : 2; r(x + 4 - k, y + 5 + (2 - eye), 1, eye, "#2a1d18"); r(x + 8 - k, y + 5 + (2 - eye), 1, eye, "#2a1d18"); r(x + 5 - k, y + 8, 3, 1, "#7a4a34"); r(x + 2, y + 2, 6, 1, hair);
    r(x + 4, y + 11, 5, 1, trim); if (p.coat) r(x + 5, y + 12, 1, 18, top2);
  }
  if (p.reach) { const s = f < 0 ? -4 : 12; r(x + s, y + 14, 5, 3, f < 0 ? top : top2); r(x + s + (f < 0 ? -2 : 5), y + 13, 3, 3, f < 0 ? skin : skin2); r(x + (f < 0 ? 12 : -1), y + 12, 2, 11, f < 0 ? top2 : top); r(x + (f < 0 ? 12 : -1), y + 23, 2, 3, skin2); }
  if (p.hold) {
    if (!p.back) { if (p.hold === "jar") jar(r, x + 2, y + 11, 1, JAR.charge); else HELD[p.hold]?.(r, x, y); }
    r(x - 1, y + 13, 2, 6, top); r(x + 12, y + 13, 2, 6, top2); if (!p.back) { r(x - 1, y + 18, 4, 3, skin); r(x + 10, y + 18, 4, 3, skin2); }
  }
  if (p.brolly) { r(x + 6, y - 14, 1, 26, "#3b2f2a"); for (let i = 0; i < 9; i++) { const w = [6, 14, 20, 24, 28, 30, 32, 32, 34][i]; r(x + 6 - w / 2, y - 21 + i, w, 1, i < 3 ? "#d9765f" : "#c0523f"); } r(x + 6, y - 20, 9, 8, "rgba(80,20,16,.16)"); for (const d of [-14, -4, 6]) r(x + 6 + d, y - 12, 8, 1, "#a64333"); r(x + 6, y - 23, 1, 2, "#3b2f2a"); }
}
const HELD = {
  letter: (r, x, y) => { r(x, y + 12, 13, 9, "#fffaf0"); r(x, y + 12, 13, 1, "#ddd5c3"); r(x + 9, y + 14, 3, 3, "#c0523f"); r(x + 2, y + 17, 5, 1, "#c4bba7"); },
  plate: (r, x, y) => { r(x, y + 17, 13, 2, "#fffaf0"); r(x + 1, y + 19, 11, 1, "#c4bba7"); r(x + 2, y + 14, 9, 3, "#d0633f"); r(x + 4, y + 13, 5, 1, "#e58a5c"); r(x + 6, y + 13, 2, 1, "#6f9b57"); },
  phone: (r, x, y) => { r(x + 4, y + 11, 6, 9, "#2a2f36"); r(x + 5, y + 12, 4, 6, "#bfe6ff"); },
};
export const person2 = (p) => piece(`who${JSON.stringify(p)}`, WHO, (q) => figure(q, p), p);

// ---------- The long street ----------
// Built from blocks 150 long, so a ride can go on and on. Houses at y 0 to 15, the pavement to 34, the road to 74, a park after it.
export const BLOCK = { w: 510, h: 350, ox: 250, oy: 140, long: 150 };
export const upStreet = (x, y, z = 0) => [BLOCK.ox + x - y, BLOCK.oy + (x + y) / 2 - z];
const HAZE = (s) => (s.evening ? "#2B3047" : s.rain ? "#CBD1CF" : "#E9DFC9");
const mix = (a, b, t) => { const h = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), [p, q] = [h(a), h(b)]; return `rgb(${p.map((v, i) => Math.round(v + (q[i] - v) * t)).join()})`; };
const moved = (p, dx, dy = 0) => { const by = (f) => (x, y, ...r) => f(x + dx, y + dy, ...r); return { ...p, at: by(p.at), fy: by(p.fy), fx: by(p.fx), top: by(p.top), box: by(p.box), px: by(p.px) }; };
function longGround({ fy, top }, s) {
  const L = BLOCK.long, wet = s.rain, sky = HAZE(s), green = wet ? "#7d9069" : "#8fae6f";
  for (let y = -140; y < 0; y += 6) { const t = Math.min(1, Math.max(0, (-24 - y) / 100)); top(0, y, 0, L, 6, mix(y % 12 ? green : wet ? "#768963" : "#88a769", sky, t)); }
  top(0, 0, 0, L, 34, wet ? "#b3ada3" : "#cfc5b4"); for (let x = 0; x < L; x += 15) for (let y = 16; y < 34; y++) top(x, y, 0, 1, 1, "rgba(90,80,70,.22)"); fy(0, 25, 0, L, 1, "rgba(90,80,70,.25)");
  top(0, 34, -2, L, 40, wet ? "#5c6168" : "#7a7b7d"); fy(0, 34, -2, L, 2, "#a59c8e"); for (let n = 0; n < 150; n++) top(Math.floor(noise(n, 1) * 146), 36 + Math.floor(noise(n, 2) * 36), -2, 2, 1, n % 2 ? "rgba(255,255,255,.07)" : "rgba(0,0,0,.09)");
  for (let x = 6; x < L; x += 25) top(x, 53, -2, 13, 2, "#e9e2d2");
  top(0, 74, 0, L, 16, wet ? "#b3ada3" : "#cfc5b4"); fy(0, 82, 0, L, 1, "rgba(90,80,70,.2)");
  for (let y = 90; y < 262; y += 6) top(0, y, 0, L, 6, y % 12 ? green : wet ? "#768963" : "#88a769");
  for (let n = 0; n < 130; n++) top(Math.floor(noise(n, 31) * 146), 96 + Math.floor(noise(n, 32) * 160), 0, 3, 1, n % 3 ? "rgba(60,90,40,.25)" : "rgba(255,255,220,.25)");
  top(0, 128, 0, L, 13, wet ? "#a39a8a" : "#d6c7a5"); for (let n = 0; n < 40; n++) top(Math.floor(noise(n, 41) * 146), 129 + Math.floor(noise(n, 42) * 11), 0, 2, 1, "rgba(110,90,60,.2)");
  if (wet) for (const [x, y, w, d] of [[14, 60, 26, 7], [96, 63, 34, 6], [66, 24, 16, 5], [40, 42, 14, 4], [90, 132, 20, 5]]) { top(x, y, y > 34 && y < 74 ? -2 : 0, w, d, "#8795a1"); top(x + 3, y + 1, y > 34 && y < 74 ? -2 : 0, w - 9, 1, "#b9c6cd"); }
}
const LEAFY = [["#5d8a52", "#6f9d5f", "#4a6b40", "#8bbb78"], ["#6b8a48", "#86a65a", "#4f6b36", "#a3bf70"], ["#4f7d5c", "#63946f", "#3c6148", "#7fae88"]];
function bigTree({ box, at, r, top }, x, y, k = 0, big = 1) {
  const [a, b, c, d] = LEAFY[k]; top(x - 9, y - 4, 0, 24, 14, "rgba(40,50,30,.2)"); box(x, y, 0, 3, 3, big ? 26 : 16, ["#7b5a40", "#7b5a40", "#634732"]); const [X, Y] = at(x + 1, y + 1), o = big ? 0 : 12;
  for (const [dx, dy, w, h, q] of [[-14, -46, 28, 22, a], [-9, -53, 19, 9, b], [-17, -39, 34, 12, a], [-12, -27, 24, 5, c], [-8, -50, 10, 7, d], [3, -43, 9, 6, b], [-14, -36, 9, 5, b], [2, -31, 13, 5, c]]) r(X + (big ? dx : Math.round(dx * 0.7)), Y + (big ? dy : Math.round(dy * 0.7)) + (big ? 0 : o - 9), big ? w : Math.round(w * 0.7), big ? h : Math.round(h * 0.7), q);
}
const bush = ({ at, r }, x, y, k = 0) => { const [a, b, c] = LEAFY[k], [X, Y] = at(x, y); r(X - 8, Y - 8, 17, 8, a); r(X - 5, Y - 11, 11, 4, b); r(X - 8, Y - 2, 17, 2, c); };
const bench = ({ box }, x, y) => { box(x, y, 0, 2, 4, 5, WOOD); box(x + 18, y, 0, 2, 4, 5, WOOD); box(x - 1, y - 1, 5, 22, 6, 2, WOOD); box(x - 1, y - 2, 8, 22, 1, 6, WOOD); };
const post = ({ box, at, r }, x, y, s) => { box(x, y, 0, 2, 2, 46, ["#4a5257", "#4a5257", "#3a4146"]); const [X, Y] = at(x + 1, y + 1); r(X, Y - 48, 9, 1, "#3a4146"); r(X + 6, Y - 47, 5, 2, s.evening ? "#ffe6a8" : "#d8d2c4"); };
// The rows behind fade into the sky, so the street never just stops
function rows(p, s) {
  const sky = HAZE(s);
  for (const [y, t, list] of [[-128, 0.78, [[6, 50], [64, 40], [108, 38]]], [-68, 0.45, [[-2, 44], [50, 52], [106, 42]]]])
    for (const [x, w] of list) house(x, w, mix("#b98d74", sky, t), mix("#95705d", sky, t), mix("#4f7083", sky, t))({ ...moved(p, 0, y), fy: (a, b, z, W, h, c) => p.fy(a, b + y, z, W, h, /^#/.test(c) ? mix(c, sky, t) : c), top: (a, b, z, W, h, c) => p.top(a, b + y, z, W, h, /^#/.test(c) ? mix(c, sky, t) : c), box: (a, b, z, W, d, h, cs) => p.box(a, b + y, z, W, d, h, cs.map((c) => (/^#/.test(c) ? mix(c, sky, t) : c))) }, s);
}
function wall({ box, fy }, x, w) { box(x, 8, 0, w, 4, 13, ["#a08a76", "#b8806a", "#8f5f4d"]); for (let z = 3; z < 13; z += 4) fy(x, 12, z, w, 1, "rgba(60,30,20,.16)"); }
function health({ box, fy, fx, top }, s) { // wide, low, a lot of glass, a ramp and a canopy over the door
  const g = s.evening ? "#ffe3a3" : s.rain ? "#a9bcc4" : "#bfe0e4";
  box(18, -18, 0, 114, 33, 40, ["#c9d3d0", "#f0eadb", "#d3c8b0"]); fy(18, 15, 36, 114, 4, "#205b61"); fx(132, -18, 36, 33, 4, "#184a4f"); top(22, -14, 40, 106, 25, "#b7c4c1"); box(94, -10, 40, 20, 12, 8, ["#dfe5e4", "#c4cdcc", "#aab5b4"]);
  for (const x of [23, 36, 92, 105, 118]) { fy(x, 15, 10, 11, 20, "#5f7f84"); fy(x + 1, 15, 11, 9, 18, g); fy(x + 1, 15, 20, 9, 1, "#5f7f84"); fy(x + 2, 15, 22, 2, 6, "rgba(255,255,255,.4)"); }
  fy(56, 15, 0, 30, 28, "#5f7f84"); fy(57, 15, 0, 28, 26, g); fy(70, 15, 0, 2, 26, "#5f7f84"); fy(67, 15, 9, 1, 6, "#f0eadb"); fy(74, 15, 9, 1, 6, "#f0eadb"); if (s.arrive) fy(63, 15, 0, 16, 26, s.evening ? "#ffd98a" : "#f7f1df");
  fy(22, 15, 0, 34, 7, "#8fae9b"); fy(86, 15, 0, 44, 7, "#8fae9b");
  box(50, 15, 28, 42, 11, 3, ["#4a7f84", "#205b61", "#1a4a4f"]); for (const x of [51, 89]) box(x, 23, 0, 2, 2, 28, ["#d8d2c4", "#a7a396", "#8b877b"]);
  fy(58, 26, 31, 12, 12, "#fffaf0"); fy(62, 26, 33, 4, 8, "#205b61"); fy(60, 26, 35, 8, 4, "#205b61"); // the sign over the canopy
}
const taxiRank = ({ box, fy, top }) => { box(46, 30, 0, 2, 2, 34, ["#d8d2c4", "#a7a396", "#8b877b"]); fy(41, 32, 27, 13, 8, "#2a2f36"); fy(42, 32, 28, 11, 6, "#f4d08a"); fy(44, 32, 29, 7, 2, "#2a2f36"); fy(45, 32, 31, 5, 2, "#2a2f36"); top(-6, 36, -2, 56, 1, "#f4d08a"); };
const stopPole = ({ box, fy }) => { box(148, 29, 0, 2, 2, 38, ["#d8d2c4", "#a7a396", "#8b877b"]); fy(143, 31, 28, 13, 11, "#fffaf0"); fy(144, 31, 33, 11, 5, "#a5483b"); fy(144, 31, 30, 7, 1, "#8fa3b2"); box(140, 28, 0, 6, 5, 17, ["#4a7f84", "#205b61", "#1a4a4f"]); fy(141, 33, 10, 4, 4, "#cfe4e6"); fy(141, 33, 5, 4, 2, "#22282c"); }; // the stop, and its ticket machine
const signpost = ({ box, fy }) => { box(196, 28, 0, 2, 2, 36, WOOD); fy(196, 30, 27, 17, 6, "#205b61"); fy(213, 30, 28, 2, 4, "#205b61"); fy(198, 30, 29, 10, 1, "#f0eadb"); fy(196, 30, 19, 13, 5, "#8fae9b"); fy(198, 30, 21, 7, 1, "#f0eadb"); };
function taxi({ box, fy, fx, top }, s) {
  const x = 10, y = 42, g = s.evening ? "#ffe3a3" : "#a9c6cd"; for (const w of [x + 6, x + 31]) { fy(w, y + 16, -2, 8, 6, "#1c1f22"); fy(w + (s.wheel ? 2 : 4), y + 16, s.wheel ? 0 : 1, 2, 2, "#939c9e"); }
  box(x, y, 1, 46, 16, 8, ["#3f474e", "#2a2f36", "#22262b"]); box(x + 6, y + 1, 9, 27, 14, 8, ["#4a525a", "#2a2f36", "#22262b"]);
  fy(x + 8, y + 15, 10, 11, 6, g); fy(x + 21, y + 15, 10, 10, 6, g); fx(x + 33, y + 2, 10, 12, 6, g); if (s.rider) { fy(x + 11, y + 15, 10, 4, 4, "#a8714f"); fy(x + 11, y + 15, 13, 4, 2, "#33251f"); }
  fy(x, y + 16, 4, 46, 1, "#565d61"); fx(x + 46, y + 2, 4, 3, 2, "#fff3c8"); fx(x + 46, y + 11, 4, 3, 2, "#fff3c8"); box(x + 16, y + 5, 17, 6, 6, 3, ["#ffe6a8", s.lampLit ? "#ffd27a" : "#f4d08a", "#d9a94e"]);
}
// What stands in each kind of block. back: behind the pavement. front: over the road and in the park.
const KINDS = {
  home: { back: (p, s) => { house(59, 45, "#c4a184", "#9d7c62", "#4f7083")(p, s); house(104, 46, "#b9806a", "#95604d", "#6f8b78")(p, s); shop(p, s); shelter(moved(p, 32), s); }, front: (p) => { bigTree(p, 18, 104, 0); bigTree(p, 118, 158, 1); bush(p, 74, 98); bush(p, 92, 100, 2); bench(p, 52, 122); bigTree(p, 40, 196, 2); } },
  a: { back: (p, s) => { house(0, 46, "#a9b0a2", "#858d80", "#a5483b")(p, s); wall(p, 46, 34); bigTree(p, 62, 2, 1, 0); house(80, 48, "#cbb089", "#a28a68", "#4f7083")(p, s); wall(p, 128, 22); }, front: (p, s) => { post(p, 24, 28, s); bigTree(p, 88, 106, 2); bush(p, 30, 100, 1); bush(p, 126, 99); bigTree(p, 30, 168, 0); bush(p, 100, 190, 2); } },
  b: { back: (p, s) => { house(4, 44, "#b9806a", "#95604d", "#6f8b78")(p, s); house(48, 42, "#d3c2a4", "#a89878", "#205b61")(p, s); wall(p, 90, 20); house(110, 40, "#a99078", "#86705c", "#c9826a")(p, s); }, front: (p, s) => { post(p, 72, 28, s); bigTree(p, 46, 104, 1); bush(p, 104, 98, 2); bench(p, 92, 122); bigTree(p, 126, 176, 0); } },
  health: { back: (p, s) => { health(p, s); bush(p, 38, 24, 2); bush(p, 112, 24, 0); }, front: (p, s) => { post(p, 8, 28, s); bigTree(p, 30, 108, 0); bush(p, 90, 98, 1); bigTree(p, 122, 164, 2); } },
};
export const SKY = HAZE;
export function streetArt(s, kinds = ["home", "a", "b"]) {
  const base = BASE(s), needs = "evening rain noEggs board busOff game arrive", glowsAt = (kind) => (s.evening ? [...(kind === "home" ? [[...upStreet(20, 20, 16), 60, 0.55, 0.4, 0.1]] : []), [...upStreet(kind === "b" ? 80 : 32, 28, 40), 60, 0.5, 0.36, 0.1]] : [[...upStreet(40, 0, 60), 210, ...(s.rain ? [0.05, 0.06, 0.07] : [0.12, 0.09, 0.02])]]);
  const lit = (name, draw, edge, kind) => { const k = `lit ${name}`, key = `${k}|${needs.split(" ").map((x) => s[x]).join()}`; if (!KEEP.has(key)) { const c = canvas(BLOCK.w, BLOCK.h), g = c.getContext("2d", { willReadFrequently: true }); if (KEEP.size > 160) KEEP.clear(); g.drawImage(layer(BLOCK, (p) => draw(p, s), edge), 0, 0); light(g, BLOCK, base, kind ? glowsAt(kind) : []); KEEP.set(key, c); } return KEEP.get(key); };
  return { size: BLOCK, base, glows: glowsAt("home"), ground: lit("ground", longGround, ""), rows: lit("rows", rows), blocks: Object.fromEntries(kinds.map((k) => [k, { back: lit(`${k} back`, KINDS[k].back, undefined, k), front: lit(`${k} front`, KINDS[k].front) }])),
    posts: { taxiRank: lit("taxiRank", taxiRank), stopPole: lit("stopPole", stopPole), signpost: lit("signpost", signpost) } };
}
// A bus or a taxi as a sprite of its own, lit. It sits at x 0 of the road; world.js slides it along.
export const VAN = { w: 130, h: 100, ox: 70, oy: 34 };
export function van(kind, s) { const key = `van ${kind}|${JSON.stringify(s)}`; if (!KEEP.has(key)) { const c = canvas(VAN.w, VAN.h), g = c.getContext("2d", { willReadFrequently: true }), from = kind === "taxi" ? 10 : 30; g.drawImage(layer(VAN, (p) => { const q = moved(p, -from); flat(from - 1, 44, kind === "taxi" ? 48 : 70, 20, 0.3)(q); (kind === "taxi" ? taxi : bus)(q, { ...s, game: true, livery: kind }); }), 0, 0); light(g, VAN, BASE(s), []); KEEP.set(key, c); } return KEEP.get(key); }
