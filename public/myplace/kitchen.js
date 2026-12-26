// The kitchen in the practice week: open the cupboard, plan the shop, cook along, take it home. Everything here is made up except the
// cooking and storage facts in recipes.js. The rules (newKitchen, act, result) have no DOM, so kitchen.test.js plays the real game.
import { esc, list } from "../flows/kit.js";
import { pence } from "../flows/debts.js";
import { downloadText } from "../flows/strengths.js";
import { RECIPES, WAYS, PRICE, NAME, SAY, recipe, basePicks, choices, used, missing, total, fit, allergens, storage, fill, stepsOf, leftovers } from "./recipes.js";
import { openHands } from "./kitchen-hands.js";

const gbp = (p) => `£${(p / 100).toFixed(2)}`;
const cap = (t) => t[0].toUpperCase() + t.slice(1);
const SHELF = ["bread", "beans"]; // what the free food shelf holds, for when no meal fits the money
const ONE_USE = ["kidney", "tuna"]; // sold as one tin, so cooking uses it up. Bags and packs last.
const STAGES = ["Cupboard", "Shop", "Cook", "Take home"];
export const HELP_WORDS = ["My food money is short this week.", "Can you help me find food support near me?", "I would like to sort it by:"];

// ---------- The rules ----------
export function newKitchen({ pot = 0, have = [], out = null } = {}) {
  return { stage: "cupboard", pot: Math.max(0, Math.floor(Number(pot)) || 0), have: [...new Set(have)], out: out ?? null, sel: [], way: "any", rid: null, shelf: false, picks: {}, basket: [], open: "", at: -1, done: false, wrong: 0, plain: false, prices: {}, got: [] };
}
export const priceOf = (s, id) => (s.shelf && SHELF.includes(id) ? 0 : PRICE[id]);
export const spent = (s) => s.basket.reduce((t, id) => t + priceOf(s, id), 0);
export const toBuy = (s) => missing(s.picks, s.have);
export const planFor = (s, r) => fit(r, s.have, s.out, s.pot);
export const nothingFits = (s) => !RECIPES.some((r) => planFor(s, r));
const changesIn = (picks) => Object.entries(picks).filter(([line, id]) => line !== id).map(([line, id]) => (id ? `${SAY[id]} instead of ${SAY[line]}` : `no ${SAY[line]}`));
const steps = (s) => stepsOf(recipe(s.rid), s.picks);
const over = (n) => `That is ${gbp(n)} more than you have.`;

// One tap. Changes s and returns the words to read out (or true), or nothing if the tap does not apply.
export function act(s, k, v = "") {
  const r = recipe(s.rid);
  if (k === "sel" && s.have.includes(v)) return (s.sel = s.sel.includes(v) ? s.sel.filter((x) => x !== v) : [...s.sel, v]), `${cap(SAY[v])}: ${s.sel.includes(v) ? "out on the side" : "back in the cupboard"}.`;
  if (k === "way" && WAYS.some(([w]) => w === v)) return (s.way = v), true;
  if (k === "meal") {
    const m = recipe(v);
    if (!m || !planFor(s, m)) return;
    Object.assign(s, { stage: "shop", rid: v, shelf: false, picks: basePicks(m), basket: [], open: "" });
    if (toBuy(s).includes(s.out)) s.open = s.out;
    return true;
  }
  if (k === "shelf" && nothingFits(s)) {
    Object.assign(s, { stage: "shop", rid: "beans-toast", shelf: true, picks: basePicks(recipe("beans-toast")), basket: [], open: "" });
    return (s.basket = toBuy(s)), true;
  }
  if (k === "help") return (s.stage = "help"), true;
  if (k === "back") {
    if (s.stage === "cook" && s.at >= 0 && !s.plain) { if (s.done) s.done = false; else if (s.at > 0) Object.assign(s, { at: s.at - 1, done: true }); else s.at = -1; return (s.wrong = 0), true; }
    s.stage = { shop: "cupboard", help: "cupboard", cook: "shop", home: "cook" }[s.stage] ?? s.stage;
    return true;
  }
  if (s.stage === "shop") {
    const need = toBuy(s);
    if (k === "open") return (s.open = s.open === v ? "" : v), true;
    if (k === "swap" && !s.shelf) {
      const [line, to] = v.split(":"), id = to || null, l = r.ingredients.find((x) => x.id === line);
      if (!l || !choices(l).some(([c]) => c === id) || (id && id === s.out && !s.have.includes(id))) return;
      const was = s.picks[line], picks = { ...s.picks, [line]: id }, now = missing(picks, s.have);
      const basket = [...s.basket.filter((x) => now.includes(x)), ...(s.basket.includes(was) && id !== was && now.includes(id) ? [id] : [])];
      const cost = total(basket);
      if (cost > s.pot) return `${over(cost - s.pot)} Try a different swap.`;
      const diff = total(now) - total(need);
      Object.assign(s, { picks, basket });
      return `${id ? cap(SAY[id]) : `No ${SAY[line]}`}. ${diff ? `The shop costs ${gbp(Math.abs(diff))} ${diff > 0 ? "more" : "less"}.` : "The cost stays the same."}`;
    }
    if (k === "add" && need.includes(v) && !s.basket.includes(v) && v !== s.out) {
      const n = spent(s) + priceOf(s, v) - s.pot;
      if (n > 0) return `${over(n)} Try a swap.`;
      return s.basket.push(v), `${cap(SAY[v])} added. ${gbp(s.pot - spent(s))} left.`;
    }
    if (k === "remove" && s.basket.includes(v) && !s.shelf) return (s.basket = s.basket.filter((x) => x !== v)), `${cap(SAY[v])} put back. ${gbp(s.pot - spent(s))} left.`;
    if (k === "all") {
      if (need.includes(s.out) && !s.shelf) return `The shop has no ${SAY[s.out]} today. Pick a swap first.`;
      if (total(need) > s.pot) return `${over(total(need) - s.pot)} Try a swap.`;
      return (s.basket = [...need]), `All in the basket. ${gbp(s.pot - spent(s))} left.`;
    }
    if (k === "fit") {
      const w = planFor(s, r);
      if (!w) return;
      Object.assign(s, { picks: w.picks, open: "" });
      return (s.basket = s.basket.filter((x) => toBuy(s).includes(x))), `Changed: ${list(changesIn(w.picks))}. It comes to ${gbp(w.cost)}.`;
    }
    if (k === "cook") {
      const left = need.filter((id) => !s.basket.includes(id));
      if (left.length) return `Still to sort: ${list(left.map((id) => SAY[id]))}.`;
      return Object.assign(s, { stage: "cook", at: -1, done: false, wrong: 0, plain: false }), true;
    }
  }
  if (s.stage === "cook") {
    const n = steps(s).length;
    if (k === "plain") return (s.plain = v === "1"), true;
    if (k === "start" && s.at < 0) return Object.assign(s, { at: 0, plain: false }), true;
    if (k === "step" && s.at >= 0 && !s.done) {
      const st = steps(s)[s.at], i = Number(v);
      if (i === 0) return Object.assign(s, { done: true, wrong: 0 }), true;
      if (!st.wrong[i - 1]) return;
      return (s.wrong = i), fill(st.wrong[i - 1][1], s.picks);
    }
    if (k === "next" && s.done) return s.at + 1 < n ? Object.assign(s, { at: s.at + 1, done: false, wrong: 0 }) : (s.stage = "home"), true;
    if (k === "cooked" && s.plain) return Object.assign(s, { stage: "home", at: n - 1, done: true }), true;
  }
  if (s.stage === "home" && k === "got" && used(s.picks).includes(v)) return (s.got = s.got.includes(v) ? s.got.filter((x) => x !== v) : [...s.got, v]), true;
}
// Real prices they typed: kept only for the list they take away, never mixed with the game's money.
export const realTotal = (s) => used(s.picks).filter((id) => !s.got.includes(id)).reduce((t, id) => t + (pence(s.prices[id]) ?? 0), 0);
const amount = (r, line, id) => choices(r.ingredients.find((l) => l.id === line)).find(([c]) => c === id)[1];
const parts = (s) => Object.entries(s.picks).filter(([, id]) => id).map(([line, id]) => [id, amount(recipe(s.rid), line, id)]);
export const checkedLine = (r) => { const day = new Date(`${r.review.factsChecked}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return `Food safety facts checked against official guidance on ${day}`; };
const allergenWords = (s) => { const { has, some } = allergens(s.picks);
  return [has.length ? `Has: ${has.map(([a, ids]) => `${a} (${list(ids.map((id) => SAY[id]))})`).join("; ")}.` : "None of the 14 main allergens are in these foods.", ...(some.length ? [`${has.length ? "Some brands also have" : "But some brands have"}: ${list(some)}.`] : []), ...(recipe(s.rid).vegan ? ["Vegan does not mean free from allergens."] : []), "Always check the label. \"May contain\" means it may have touched that food."]; };
// A changed recipe says so in its name: tomato rice made with frozen veg is not plain tomato rice.
const called = (s) => `${recipe(s.rid).name}${changesIn(s.picks).length ? ", my way" : ""}`;
// What goes back to the week. spent is the basket added up, so it can never be more than the pot.
export function result(s) {
  if (s.stage === "help") return { spent: 0, meals: 0, portions: 0, minutes: 0, recipeId: null, basket: [], have: s.have, takeaway: [{ kind: "shopping", title: "Asking for help with food", lines: HELP_WORDS }] };
  const r = recipe(s.rid), ps = parts(s), list1 = ps.filter(([id]) => !s.got.includes(id)), real = realTotal(s);
  const have = s.shelf ? s.have : [...new Set([...s.have, ...s.basket])].filter((id) => !(ONE_USE.includes(id) && used(s.picks).includes(id)));
  return { spent: spent(s), meals: r.portions, portions: r.portions, minutes: r.minutes, recipeId: r.id, basket: s.basket.map((id) => ({ id, name: NAME[id], pence: priceOf(s, id) })), have, takeaway: [
    { kind: "recipe", title: called(s), lines: [`Makes ${r.portions} ${r.portions > 1 ? "portions" : "portion"}. About ${r.minutes} minutes.`, `You need: ${list(r.equipment).toLowerCase()}.`, ...ps.map(([id, a]) => `${cap(SAY[id])}: ${a}`),
      ...steps(s).map((x, i) => `${i + 1}. ${fill(x.do, s.picks)}`), `Allergens. ${allergenWords(s).join(" ")}`, ...storage(r, s.picks).map(([w]) => `Storing it: ${w}`), `${checkedLine(r)}.`] },
    { kind: "shopping", title: `Shopping list: ${called(s).toLowerCase()}`, lines: [...(list1.length ? list1.map(([id, a]) => { const p = pence(s.prices[id]); return `${NAME[id]} (you use ${a})${p === null ? "" : `: ${gbp(p)}`}`; }) : ["Nothing to buy. You have it all at home."]), ...(real ? [`Total of the prices I typed in: ${gbp(real)}`] : [])] }] };
}

// ---------- Pixel art, all drawn here ----------
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const shade = (h, f) => `rgb(${hex(h).map((v) => Math.max(0, Math.min(255, Math.round(f > 1 ? v + (255 - v) * (f - 1) : v * f)))).join(",")})`;
export const noise = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
export const FOOD = { bread: "#c98f4e", wraps: "#dfc594", beans: "#c9672f", tuna: "#c99c86", spuds: "#b58a55", cheese: "#e6b84f", rice: "#efe7d3", pasta: "#e2b75e", toms: "#b9432f", veg: "#7c9b4c", kidney: "#7b2f2d", onion: "#e4d2a4", carrots: "#d9812f" };
// The shared palette: light, middle, dark.
const OAK = ["#CDA576", "#C2966A", "#A97D50"], SAGE = ["#7F9C88", "#5D7867", "#4B6354"], BRICK = ["#C9826A", "#B8705A", "#A86350"], SLATE = ["#8FB3C4", "#6D8DA0", "#4F7083"];
const STEEL = "#B5BCBD", CREAM = "#F0EADB", BLUE = SLATE[1];
export const SKY = { day: ["#A9CFE0", "#C3DFE6", "#E8ECDA"], evening: ["#2B3557", "#3D4569", "#6B5A78"], rain: ["#A9B4BA", "#B7C0C3", "#C4CAC8"] };
export const TINT = { day: "#F5F2F5", evening: "#9994C7", rain: "#E0EBFA" };
export function pen(c) {
  const r = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const ell = (cx, cy, rx, ry, col) => { for (let y = -ry; y <= ry; y++) { const w = Math.round(rx * Math.sqrt(1 - (y * y) / ((ry + 0.35) * (ry + 0.35)))); r(cx - w, cy + y, w * 2 + 1, 1, col); } };
  // A patch of food inside an ellipse: base colour with little lighter and darker bits.
  const food = (id, cx, cy, rx, ry) => { const col = FOOD[id] ?? "#b9a98a"; ell(cx, cy, rx, ry, shade(col, 0.88));
    for (let y = -ry; y <= ry; y += 2) for (let x = -rx + 1; x < rx - 1; x += 3) { if ((x * x) / (rx * rx) + (y * y) / (ry * ry + 0.1) > 0.86) continue; const n = noise(x + cx, y * 3 + id.length); r(cx + x + (y & 2 ? 1 : 0), cy + y, n > 0.45 ? 2 : 1, 1, shade(col, n > 0.6 ? 1.35 : n > 0.3 ? 1.1 : 0.72)); } };
  const steam = (cx, y, t, n = 3) => { for (let i = 0; i < n; i++) for (let k = 0; k < 9; k++) { const up = (k + t * 1.5 + i * 3) % 14; c.globalAlpha = 0.5 * (1 - up / 14); r(cx + (i - (n - 1) / 2) * 8 + Math.sin((up + i * 2) / 2.2) * 1.6, y - up, 2, 1, "#ffffff"); } c.globalAlpha = 1; };
  return { c, r, ell, food, steam };
}
const tin = (p, col, mark) => { const { r, ell } = p; r(6, 5, 12, 15, STEEL); r(6, 7, 12, 11, col); r(7, 7, 2, 11, shade(col, 1.35)); r(15, 7, 3, 11, shade(col, 0.75)); ell(12, 5, 5, 1, "#d5dada"); r(9, 5, 6, 1, "#8b9394"); r(6, 19, 12, 1, "#7d8586"); r(9, 9, 7, 7, CREAM); mark(p); };
const bag = (p, col, id) => { const { r } = p; r(5, 5, 14, 16, col); r(5, 3, 14, 3, shade(col, 0.8)); for (let x = 6; x < 19; x += 2) r(x, 3, 1, 2, shade(col, 1.3)); r(6, 6, 2, 14, shade(col, 1.25)); r(17, 6, 2, 15, shade(col, 0.8));
  r(8, 10, 8, 8, shade(FOOD[id], 0.9)); for (let y = 10; y < 18; y++) for (let x = 8; x < 16; x++) if (noise(x * 3, y * 5) > 0.5) r(x, y, 1, 1, shade(FOOD[id], noise(y, x) > 0.5 ? 1.35 : 0.75)); };
// 24 x 24, drawn with a one-pixel gap round the edge for the outline that draw() adds.
const SPRITES = {
  bread: ({ r, ell }) => { r(3, 9, 18, 11, "#d9a663"); ell(6, 8, 3, 3, "#b87437"); ell(12, 7, 4, 3, "#b87437"); ell(18, 8, 2, 3, "#b87437"); r(3, 9, 18, 2, "#c98443"); r(4, 7, 4, 1, "#d79a5b"); r(10, 5, 4, 1, "#d79a5b"); r(4, 12, 1, 7, "#ecc78d"); for (let x = 8; x < 20; x += 4) r(x, 11, 1, 9, "#bf8a4b"); r(3, 19, 18, 1, "#a9713a"); },
  wraps: ({ r, ell }) => { for (let i = 0; i < 4; i++) { ell(12, 18 - i * 3, 9, 3, "#c9a86e"); ell(12, 17 - i * 3, 9, 3, "#ecd7a9"); } [[7, 7], [12, 9], [16, 7], [11, 6]].forEach(([x, y]) => r(x, y, 2, 1, "#c08f4f")); },
  beans: (p) => tin(p, "#3f7d78", ({ r }) => { r(10, 11, 3, 2, "#c9672f"); r(13, 13, 3, 2, "#c9672f"); r(10, 14, 2, 1, "#a94f20"); }),
  toms: (p) => tin(p, "#a8483a", ({ r, ell }) => { ell(12, 13, 2, 2, "#c4422f"); r(12, 10, 1, 1, "#5d7f3d"); r(11, 11, 3, 1, "#5d7f3d"); }),
  kidney: (p) => tin(p, "#8a6a9a", ({ r }) => { r(10, 11, 3, 2, "#7b2f2d"); r(13, 13, 3, 2, "#7b2f2d"); r(10, 14, 2, 1, "#5c2020"); }),
  tuna: ({ r, ell }) => { r(3, 11, 18, 9, STEEL); r(3, 12, 18, 6, "#44708c"); r(4, 12, 2, 6, "#6d97b0"); r(18, 12, 3, 6, "#33566d"); ell(12, 10, 8, 2, "#d5dada"); ell(12, 10, 6, 1, "#b4bcbd"); r(9, 14, 6, 2, CREAM); r(15, 13, 2, 1, CREAM); r(15, 16, 2, 1, CREAM); r(10, 14, 1, 1, "#33566d"); },
  rice: (p) => bag(p, "#cfd8d4", "rice"), pasta: (p) => bag(p, "#5f86a0", "pasta"), lentils: (p) => bag(p, "#c7b28c", "carrots"),
  veg: (p) => { bag(p, "#4f8a72", "veg"); p.r(9, 11, 2, 2, "#e0943c"); p.r(13, 14, 2, 2, "#e0c24a"); p.r(11, 7, 3, 1, "#e9f2f1"); p.r(12, 6, 1, 3, "#e9f2f1"); },
  noodles: (p) => { bag(p, "#c98a3f", "pasta"); p.r(8, 7, 8, 1, CREAM); }, mince: ({ r, ell }) => { r(2, 11, 20, 9, "#d8dcd8"); ell(12, 12, 8, 3, "#a94a45"); for (let x = 5; x < 20; x += 3) r(x, 11 + (x % 2), 2, 1, "#c9716a"); r(2, 18, 20, 2, "#b8bebb"); },
  spuds: ({ r, ell }) => { ell(8, 15, 5, 4, "#a67a46"); ell(8, 14, 5, 4, "#c69a62"); ell(16, 16, 5, 3, "#a67a46"); ell(16, 15, 5, 3, "#bd9058"); ell(12, 9, 5, 4, "#b38650"); ell(12, 8, 5, 4, "#d0a56d"); [[10, 7], [14, 9], [6, 13], [9, 16], [15, 15], [18, 14]].forEach(([x, y]) => r(x, y, 1, 1, "#8c6235")); },
  onion: ({ r, ell }) => { ell(12, 14, 7, 6, "#b9742f"); ell(11, 13, 6, 5, "#d6954a"); r(9, 9, 1, 10, "#b9742f"); r(13, 9, 1, 11, "#b9742f"); r(7, 11, 1, 5, "#ecc083"); r(11, 4, 3, 4, "#c78c4a"); r(12, 3, 1, 3, "#e0b57a"); r(11, 20, 3, 1, "#e9d9b5"); },
  carrots: ({ r }) => { [[5, 9], [10, 8], [15, 9]].forEach(([x, y], i) => { for (let k = 0; k < 12; k++) r(x + Math.floor(k / 4), y + k, 5 - Math.floor(k / 3), 1, i === 1 ? "#e08a35" : "#cf7628"); r(x + 1, y + 3, 2, 1, "#a95a1b"); r(x + 1, y + 6, 2, 1, "#a95a1b"); r(x + 1, y - 5, 1, 5, "#6d8f45"); r(x + 3, y - 4, 1, 4, "#8aa95a"); r(x, y - 3, 1, 2, "#8aa95a"); }); },
  cheese: ({ r }) => { for (let k = 0; k < 7; k++) r(4 + k * 2, 11 - k, 17 - k * 2, 1, "#f2d27c"); r(4, 12, 17, 8, "#e3b148"); r(4, 12, 17, 1, "#f7e0a0"); r(7, 14, 3, 2, "#c2902f"); r(14, 16, 3, 2, "#c2902f"); r(12, 13, 2, 1, "#c2902f"); r(18, 12, 3, 8, "#cd9a38"); },
  eggs: ({ r, ell }) => { [6, 12, 18].forEach((x) => { ell(x, 11, 2, 4, "#d9a77c"); r(x - 1, 8, 1, 3, "#efcaa6"); }); r(2, 13, 20, 6, "#9c9a90"); r(2, 13, 20, 1, "#bdbbb0"); r(8, 15, 1, 4, "#7f7d74"); r(15, 15, 1, 4, "#7f7d74"); },
  stock: ({ r }) => { r(4, 8, 16, 12, "#b2573b"); r(4, 8, 16, 3, "#c97553"); r(5, 12, 14, 5, CREAM); r(7, 13, 4, 3, "#a8742f"); r(13, 13, 4, 3, "#a8742f"); r(17, 9, 3, 11, "#8f4129"); },
  soy: ({ r, ell }) => { r(10, 2, 4, 3, "#a83c30"); r(10, 5, 4, 3, "#3a2119"); r(7, 8, 10, 13, "#4a2b20"); r(8, 9, 1, 11, "#8a5a45"); r(7, 12, 10, 6, CREAM); ell(12, 15, 3, 1, "#C0523F"); },
  // Things you use, for the step buttons.
  chop: ({ r }) => { r(2, 14, 20, 6, "#c4925c"); r(2, 14, 20, 1, "#dcb07c"); r(4, 17, 9, 1, "#A97D50"); r(9, 9, 11, 4, "#d9dfe0"); r(9, 12, 11, 1, "#f2f5f5"); r(4, 9, 6, 2, "#4a3a32"); },
  bowl: ({ r, ell }) => { ell(12, 11, 9, 2, "#e9e2d2"); ell(12, 11, 7, 1, "#b9a98a"); for (let k = 0; k < 8; k++) r(3 + k, 12 + k, 19 - k * 2, 1, k < 2 ? "#6f93a0" : "#5f7f8c"); r(5, 14, 2, 3, "#9dbac4"); },
  microwave: ({ r }) => { r(2, 6, 20, 14, "#d5d8d3"); r(2, 6, 20, 1, "#f1f3ef"); r(4, 8, 12, 10, "#3c4648"); r(5, 9, 10, 8, "#e9c878"); r(7, 14, 6, 1, "#fff3cf"); r(18, 9, 2, 2, "#5f8d72"); r(18, 13, 2, 1, "#8a918f"); r(18, 15, 2, 1, "#8a918f"); },
  toast: ({ r }) => { r(7, 4, 4, 7, "#d9a663"); r(13, 4, 4, 7, "#d9a663"); r(7, 4, 4, 1, "#b87437"); r(13, 4, 4, 1, "#b87437"); r(3, 10, 18, 10, "#b9c0bf"); r(3, 10, 18, 2, "#e1e6e4"); r(20, 13, 2, 2, "#4a4f50"); r(5, 17, 14, 1, "#949c9b"); },
  serve: ({ r, ell }) => { ell(12, 14, 10, 5, "#c9d3d4"); ell(12, 13, 10, 5, "#f4f1e8"); ell(12, 13, 7, 3, "#e3ddcc"); r(8, 11, 7, 3, "#c9672f"); r(9, 10, 5, 1, "#dd8246"); },
  tub: ({ r }) => { r(3, 8, 18, 3, "#5f8d92"); r(3, 8, 18, 1, "#8fb6ba"); r(4, 11, 16, 9, "#d7e4e3"); r(5, 14, 14, 5, "#cf8a55"); r(5, 12, 1, 7, "#f4fafa"); },
  prick: ({ r, ell }) => { ell(9, 15, 7, 5, "#a67a46"); ell(9, 14, 7, 5, "#c69a62"); [[6, 13], [10, 15], [8, 11]].forEach(([x, y]) => r(x, y, 1, 1, "#6d4a26")); for (let k = 0; k < 10; k++) r(12 + k, 11 - k, 2, 1, "#cfd6d7"); r(11, 9, 1, 3, "#cfd6d7"); r(13, 12, 3, 1, "#cfd6d7"); },
  boil: ({ r, ell }) => { r(4, 10, 14, 10, "#8d9698"); r(4, 10, 14, 1, "#dfe5e5"); r(5, 11, 2, 8, "#b8c0c1"); r(18, 12, 4, 2, "#4a3a32"); ell(11, 9, 6, 1, "#a8cbd6"); r(8, 5, 1, 2, "#cfdfe4"); r(12, 3, 1, 3, "#cfdfe4"); r(15, 6, 1, 2, "#cfdfe4"); },
  drain: ({ r }) => { r(2, 8, 20, 2, "#c3cbcc"); for (let k = 0; k < 6; k++) r(4 + k, 10 + k, 16 - k * 2, 1, "#99a3a4"); for (let k = 0; k < 5; k++) for (let x = 6 + k; x < 18 - k; x += 2) r(x, 10 + k, 1, 1, "#e7eded"); r(8, 17, 1, 3, "#7fb0c2"); r(12, 18, 1, 3, "#7fb0c2"); r(15, 17, 1, 2, "#7fb0c2"); },
  pan: ({ r, ell }) => { r(16, 12, 7, 2, "#4a3a32"); ell(9, 12, 7, 2, "#cfd6d7"); ell(9, 12, 6, 1, "#b9432f"); for (let k = 0; k < 5; k++) r(2 + k, 14 + k, 15 - k * 2, 1, "#596264"); },
  tin: (p) => { tin(p, "#8f9a8d", ({ r }) => r(10, 12, 5, 1, "#b7ad97")); p.r(13, 2, 6, 2, "#d5dada"); },
  basket: ({ r }) => { r(5, 5, 1, 6, "#5b6466"); r(18, 5, 1, 6, "#5b6466"); r(5, 4, 14, 1, "#5b6466"); r(2, 10, 20, 2, "#4f7f78"); for (let k = 0; k < 8; k++) r(3 + Math.floor(k / 3), 12 + k, 18 - Math.floor(k / 3) * 2, 1, k % 3 === 2 ? "#4f7f78" : "#8fb3ab"); for (let x = 6; x < 20; x += 4) r(x, 12, 1, 8, "#4f7f78"); },
};
// One soft dark pixel round the outside of the drawing, as in DESIGN.md.
function outline(c, w, h) {
  const img = c.getImageData(0, 0, w, h), d = img.data, src = new Uint8ClampedArray(d);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (src[i + 3]) continue;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + a, ny = y + b, j = (ny * w + nx) * 4; if (nx < 0 || ny < 0 || nx >= w || ny >= h || src[j + 3] < 200) continue; d.set([52, 36, 34, 158], i); break; } }
  c.putImageData(img, 0, 0);
}
const kept = new Map();
export function picture(key, w, h, paint) {
  if (!kept.has(key)) { const el = Object.assign(document.createElement("canvas"), { width: w, height: h }), c = el.getContext("2d", { willReadFrequently: true }); paint(pen(c)); outline(c, w, h); kept.set(key, el); }
  return kept.get(key);
}
export const sprite = (id) => picture(id, 24, 24, SPRITES[id] ?? SPRITES.tin);
// The finished meal, 60 x 36, with what the player really picked.
export function dish(rid, picks) {
  return picture(`dish-${rid}-${Object.values(picks).join()}`, 60, 36, (p) => {
    const { r, ell, food } = p, top = (id, x, y, rx, ry) => id && food(id, x, y, rx, ry);
    if (rid === "bean-rice") {
      for (let k = 0; k < 14; k++) r(8 + Math.floor((k * k) / 12), 18 + k, 45 - Math.floor((k * k) / 12) * 2, 1, k < 2 ? "#87a7b0" : k > 10 ? "#48646f" : BLUE);
      r(12, 21, 3, 6, "#9dbac4"); ell(30, 17, 23, 6, "#eae3d3"); ell(30, 17, 21, 5, "#cfc4ab"); top(picks.rice, 30, 15, 19, 5); top(picks.toms, 27, 13, 13, 4); top(picks.kidney, 30, 11, 8, 2); top(picks.onion, 36, 14, 4, 1); r(24, 9, 2, 1, "#8fae5e"); r(33, 10, 2, 1, "#8fae5e");
      return;
    }
    ell(30, 23, 28, 10, "#b9c4c4"); ell(30, 21, 28, 10, "#f6f2e8"); ell(30, 21, 21, 7, "#e6dfcd");
    if (rid === "jacket") {
      ell(30, 18, 18, 8, "#8a6034"); ell(30, 17, 18, 8, "#b0814a"); r(16, 13, 3, 1, "#c99c63"); r(42, 20, 3, 1, "#7a532b"); ell(30, 14, 13, 5, "#f3e3b4"); top(picks.beans, 30, 14, 11, 4); r(17, 16, 3, 2, "#f8ecc8"); r(41, 16, 3, 2, "#f8ecc8");
      if (picks.cheese) for (let i = 0; i < 16; i++) r(22 + Math.floor(noise(i, 3) * 15), 9 + Math.floor(noise(3, i) * 6), 3, 1, i % 3 ? "#f3d27a" : "#dba93f");
      return;
    }
    if (picks.bread === "wraps") { ell(30, 19, 20, 7, "#c9a36a"); ell(30, 18, 20, 7, "#ead3a2"); r(18, 15, 3, 1, "#c08f4f"); r(40, 20, 3, 1, "#c08f4f"); }
    else [[12, 0], [29, 2]].forEach(([x, y]) => { r(x, 13 + y, 19, 11, "#a9672f"); r(x + 1, 12 + y, 17, 11, "#c98a48"); r(x + 2, 13 + y, 15, 9, "#e8bb78"); });
    top(picks.beans, 30, 17, 16, 5); if (picks.beans) r(22, 14, 3, 1, "#f0a56a"); if (picks.beans) r(33, 16, 3, 1, "#f0a56a");
  });
}

// ---------- Scenes: W is about 150 to 210 pixels, H is 84 ----------
const H = 84;
export function wall(p, W, top, h = H) {
  const { r } = p;
  const line = Math.max(29, top - 45); r(0, 0, W, h, "#E8DCC6"); r(0, 0, W, line, "#B4BFA9"); r(0, 0, W, 2, "#C4BBA7"); r(0, 2, W, 1, "#A3AF98");
  for (let y = line + 1; y < top; y += 7) for (let x = (y % 2 ? 0 : -7); x < W; x += 14) { r(x, y, 13, 6, noise(x, y) > 0.7 ? "#E6DFCE" : "#F0EADB"); r(x, y, 13, 1, "#F8F4E9"); }
  r(0, line, W, 1, "#C4BBA7");
}
export function worktop(p, W, top, front) {
  const { r } = p;
  r(0, top, W, front - top, "#C2966A"); r(0, top, W, 1, "#8d6a44"); r(0, top + 1, W, 1, "#CDA576");
  for (let x = 4; x < W; x += 9) r(x + noise(x, 2) * 7, top + 3 + noise(x, 1) * (front - top - 5), 4 + noise(x, 9) * 8, 1, noise(x, 4) > 0.5 ? "#B4895C" : "#CDA576");
  r(0, front, W, 3, "#A97D50"); r(0, front, W, 1, "#CDA576");
}
// Light from the window, upper left, in dithered steps.
export const sun = (p, x, h, light, x0 = 0, x1 = 999) => { if (light !== "day") return; p.c.globalAlpha = 0.24; for (let y = 3; y < h; y++) for (let k = 0; k < 46; k++) { const at = Math.round(x + y * 0.9) + k; if ((k > 20 && k < 26) || at < x0 || at > x1 || (at + y) & 1) continue; if (k > 3 && k < 42 || y & 2) p.r(at, y, 1, 1, "#FFF6DA"); } p.c.globalAlpha = 1; };
const appliance = { kettle: ({ r, steam }, x, y, t) => { r(x + 2, y - 15, 13, 14, SLATE[1]); r(x + 3, y - 15, 3, 13, SLATE[0]); r(x + 13, y - 14, 2, 13, SLATE[2]); r(x + 4, y - 17, 8, 2, "#4a5a5e"); r(x + 7, y - 19, 3, 2, "#4a5a5e"); r(x, y - 13, 2, 3, SLATE[1]); r(x + 15, y - 14, 3, 1, "#4a5a5e"); r(x + 17, y - 14, 1, 9, "#4a5a5e"); r(x + 1, y - 1, 15, 1, "#3c484b"); steam(x, y - 14, t, 1); },
  toaster: ({ r }, x, y) => { r(x, y - 11, 20, 11, "#B8705A"); r(x, y - 11, 20, 2, "#C9826A"); r(x + 1, y - 9, 2, 7, "#C9826A"); r(x + 4, y - 12, 12, 1, "#5a3027"); r(x + 19, y - 8, 2, 2, "#3c3030"); r(x + 1, y - 1, 18, 1, "#A86350"); } };
export function windowView(p, light, t, dx = 0, dy = 0) {
  const { ell } = p, r = (x, y, w, h, col) => p.r(x, y, w, h, col); p.c.save(); p.c.translate(dx, dy);
  // The window: sky, the street over the road, the frame, the sill with a plant.
  r(9, 4, 56, 38, "#8f7350"); r(11, 6, 52, 34, "#f4efe2"); SKY[light].forEach((col, i) => r(13, 8 + i * 7, 48, 30 - i * 7, col)); if (light === "day") { ell(50, 14, 4, 4, "#f9eab8"); r(18, 13, 12, 2, "#e3eded"); r(21, 11, 7, 2, "#eef4f3"); } if (light === "evening") [[18, 11], [29, 14], [44, 10], [54, 15]].forEach(([x, y]) => r(x, y, 1, 1, "#F0EADB"));
  [[13, 26, 15, "#B8705A"], [28, 23, 17, "#C9826A"], [45, 27, 16, "#A86350"]].forEach(([x, y, w, col]) => { r(x, y, w, 38 - y, col); r(x, y - 3, w, 3, "#5f5a5c"); r(x + 1, y - 4, w - 2, 1, "#6f696b"); r(x + 3, y - 7, 3, 4, "#8a4f3d"); r(x + 4, y + 3, 3, 4, light === "day" ? "#e9dcae" : "#FFD98A"); r(x + 9, y + 3, 3, 4, "#6e8088"); }); r(13, 34, 48, 4, "#6d8a56"); for (let x = 13; x < 61; x += 4) r(x, 33, 2, 1, "#86a36a");
  if (light === "rain") for (let i = 0; i < 26; i++) r(14 + noise(i, 1) * 46, 8 + ((noise(1, i) * 28 + t * 3) % 27), 1, 3, "#E4EAEA");
  r(36, 8, 2, 30, "#f4efe2"); r(13, 21, 48, 2, "#f4efe2"); r(7, 41, 60, 3, "#f8f3e6"); r(7, 43, 60, 1, "#c4ae88");
  for (let x = 8; x < 66; x++) r(x, 3, 1, 7 + (x % 6 > 1 ? 1 : 0), x % 6 < 2 ? "#A86350" : x % 6 < 4 ? "#C9826A" : "#B8705A"); r(7, 2, 60, 2, "#7a5b3c"); // the same striped blind as in the flat
  r(52, 35, 8, 6, "#B8705A"); r(51, 34, 10, 2, "#C9826A"); ell(56, 30, 4, 4, "#5f8a50"); r(53, 27, 2, 3, "#84ab66"); r(58, 28, 2, 3, "#84ab66"); r(55, 24, 2, 4, "#6f9a5b"); p.c.restore();
}
function kitchenScene(p, W, t, { items }, light) {
  const { r, ell } = p;
  wall(p, W, 53); windowView(p, light, t);
  // Wall cupboard, open, with jars.
  const cx = W - 62; r(cx, 3, 52, 34, "#8a6340"); r(cx + 2, 5, 48, 30, "#5e4530"); r(cx + 2, 19, 48, 2, "#C2966A"); r(cx + 2, 33, 48, 2, "#C2966A"); r(cx - 9, 2, 9, 36, OAK[1]); r(cx - 8, 4, 7, 32, "#CDA576"); r(cx - 3, 19, 1, 4, "#4c3826"); r(cx + 52, 2, 9, 36, OAK[1]); r(cx + 53, 4, 7, 32, "#CDA576"); r(cx + 54, 19, 1, 4, "#4c3826");
  [["#d9c79c", 8], ["#a9574a", 6], ["#7f9f8f", 9], ["#d8a456", 7], ["#8d9ea8", 8]].forEach(([col, h], i) => { const x = cx + 5 + i * 9; r(x, 19 - h, 6, h, col); r(x, 19 - h, 1, h, "#f4ead2"); r(x, 18 - h, 6, 1, "#6f5336"); });
  [["#5f7f8c", 5], ["#e9e2d2", 6], ["#c98a5a", 5]].forEach(([col, h], i) => { const x = cx + 6 + i * 14; r(x, 33 - h, 7, h, col); r(x + 7, 32 - h + 1, 2, 3, col); r(x + 1, 33 - h, 1, h - 1, "#f8f3e6"); });
  // Rail of spoons between them, when there is room.
  if (cx - 82 > 12) { const x = 74, w = Math.min(cx - 90, 44); r(x, 9, w, 1, "#6f6a62"); for (let i = 0; i * 8 + 4 < w; i++) { r(x + 3 + i * 8, 10, 1, 11, i % 2 ? "#8a6a48" : "#8f9798"); ell(x + 3 + i * 8, 22, 2, i % 2 ? 3 : 2, i % 2 ? "#a9835a" : "#b9c1c1"); } }
  sun(p, 44, 53, light, 68, W - 73); worktop(p, W, 53, 68);
  for (let x = 0; x < W; x += 34) { r(x, 71, 33, 13, "#5D7867"); r(x + 2, 73, 29, 11, "#7F9C88"); r(x + 2, 73, 29, 1, "#94AE9C"); r(x + 13, 76, 7, 1, "#4B6354"); }
  r(10, 55, 30, 5, "#aab3b3"); r(12, 56, 26, 3, "#7f8a8b"); r(24, 44, 2, 11, "#c7cfcf"); r(24, 44, 7, 2, "#c7cfcf"); r(30, 46, 1, 3, "#c7cfcf"); // sink and tap
  r(42, 53, 18, 2, "#6e787a"); [44, 48, 52].forEach((x, i) => r(x, 44, 2, 9, ["#f4efe2", "#9dbac4", "#f4efe2"][i])); r(57, 47, 5, 6, "#c98a5a"); // drying rack and a mug
  appliance.kettle(p, W - 28, 57, t); appliance.toaster(p, W - 54, 57);
  const n = items.length, gap = Math.min(23, (W - 30) / Math.max(n, 1)), x0 = W / 2 - (gap * (n - 1)) / 2 - 12;
  items.forEach((id, i) => { p.c.globalAlpha = 0.25; ell(x0 + i * gap + 12, 66, 8, 1, "#4b331c"); p.c.globalAlpha = 1; p.c.drawImage(sprite(id), Math.round(x0 + i * gap), 44); });
}
function shopScene(p, W, t, { items }) {
  const { r, ell } = p; r(0, 0, W, H, "#e6ddca"); r(0, 0, W, 4, "#4f7f78"); r(0, 4, W, 1, "#3b635d");
  const cols = ["#B8705A", "#5f86a0", "#d2a24d", "#7c9b6c", "#a88bab", "#cfd8d4", "#c07a55", "#6f9a93"];
  for (let row = 0; row < 3; row++) { const y = 24 + row * 21; r(0, y - 17, W, 17, "#cbb996"); r(0, y - 17, W, 2, "#b3a07c");
    for (let x = 3, i = row * 5; x < W - 4; i++) { const w = 6 + Math.floor(noise(i, row) * 5), h = 8 + Math.floor(noise(row, i) * 6), col = cols[Math.floor(noise(i * 2, row + 3) * 8)]; if (noise(i, 77) > 0.12) { r(x, y - h, w, h, col); r(x, y - h, 1, h, shade(col, 1.3)); r(x + w - 1, y - h, 1, h, shade(col, 0.75)); r(x + 2, y - h + 3, w - 4, 3, "#f3ead8"); } x += w + 1; }
    r(0, y, W, 4, "#8a6a48"); r(0, y, W, 1, "#b48b60"); for (let x = 6; x < W; x += 17) r(x, y + 1, 8, 2, "#f3ead8"); }
  r(0, 70, W, 14, "#b9ab90"); for (let x = 0; x < W; x += 20) r(x, 70, 1, 14, "#a3957a"); r(0, 70, W, 1, "#d0c3a8");
  // The basket in front, with what is in it.
  const w = 108, x = Math.round(W / 2 - w / 2); p.c.globalAlpha = 0.25; ell(W / 2, 81, 56, 2, "#3c2f1e"); p.c.globalAlpha = 1;
  r(x + 14, 32, 2, 26, "#4a5557"); r(x + w - 16, 32, 2, 26, "#4a5557"); r(x + 14, 31, w - 28, 2, "#4a5557"); r(x + 34, 30, w - 68, 4, "#2f6a64"); r(x + 2, 56, w - 4, 6, "#2d4f4b");
  const n = items.length, gap = Math.min(24, 84 / Math.max(n, 1)), x0 = W / 2 - (gap * (n - 1)) / 2 - 12;
  items.forEach((id, i) => p.c.drawImage(sprite(id), Math.round(x0 + i * gap), 40));
  r(x, 57, w, 3, "#3f8078"); r(x, 57, w, 1, "#7db3ab"); for (let k = 0; k < 20; k++) { const inset = Math.floor(k / 4); r(x + 2 + inset, 60 + k, w - 4 - inset * 2, 1, k % 6 === 5 ? "#3f8078" : "#79a9a1"); } for (let i = 1; i < 10; i++) r(x + 2 + i * 10, 60, 2, 20, "#3f8078"); r(x + 7, 79, w - 14, 2, "#2f6a64");
}
const pan = (p, cx, y, w, h, foods, t, wet) => { const { r, ell, food, steam } = p; r(cx + w, y + 4, 26, 4, "#4a3a32"); r(cx + w, y + 4, 26, 1, "#7a6354"); ell(cx, y, w, 6, "#D7DCDC"); ell(cx, y, w - 2, 5, "#5b6567");
  if (wet) { ell(cx, y + 1, w - 3, 4, "#9cc3cf"); } foods.forEach((id, i) => food(id, Math.round(cx + (foods.length > 1 ? (i - (foods.length - 1) / 2) * (w / 2) : 0)), y + 1, Math.round(foods.length > 1 ? w / 1.8 : w - 6), wet ? 2 : 3));
  if (wet) for (let i = 0; i < 9; i++) { const a = (t + i * 3) % 8; if (a < 5) r(cx - w + 6 + noise(i, 4) * (w * 2 - 14), y - 1 + noise(i, 8) * 4, a > 2 ? 2 : 1, 1, "#eaf6f8"); }
  for (let k = 0; k < h; k++) r(cx - w + (k > h - 4 ? k - h + 4 : 0), y + 2 + k + (0), w * 2 + 1 - (k > h - 4 ? (k - h + 4) * 2 : 0), 1, k > h - 3 ? "#59666a" : "#939C9E"); for (let k = 0; k < 4; k++) { const e = Math.round(w * Math.sqrt(1 - (k / 6) ** 2)); r(cx - e, y + 2 + k, e * 2, 1, wet ? "#9cc3cf" : k < 2 ? "#5b6567" : "#939C9E"); }
  foods.forEach((id, i) => food(id, Math.round(cx + (foods.length > 1 ? (i - (foods.length - 1) / 2) * (w / 2) : 0)), y + 1, Math.round(foods.length > 1 ? w / 2.1 : w - 7), 2)); r(cx - w + 3, y + 7, 3, h - 9, "#c2cbcc"); r(cx - w, y + 5, w * 2, 1, "#dfe5e5"); steam(cx, y - 5, t, 4); };
const hob = ({ r, ell }, cx) => { r(cx - 46, 66, 92, 10, "#33393b"); r(cx - 46, 66, 92, 1, "#5b6567"); ell(cx, 70, 30, 2, "#c1502f"); ell(cx, 70, 26, 1, "#ee9152"); [-40, 38].forEach((x) => r(cx + x, 72, 3, 3, "#aab3b3")); };
const bigBowl = (p, cx, y, foods, col = BLUE) => { const { r, ell, food } = p; for (let k = 0; k < 20; k++) { const e = Math.round(30 * Math.sqrt(1 - (k / 24) ** 2)); r(cx - e, y + k, e * 2, 1, shade(col, k < 3 ? 1.2 : k > 15 ? 0.72 : 1)); } r(cx - 22, y + 6, 4, 7, shade(col, 1.45)); ell(cx, y, 30, 5, "#efe8d8"); ell(cx, y, 28, 4, "#c5b797"); foods.forEach((id) => food(id, cx, y, 25, 3)); };
const STEP = {
  chop: (p, cx, t, f) => { const { r } = p; r(cx - 44, 60, 84, 16, "#A97D50"); r(cx - 44, 57, 84, 16, "#CDA576"); r(cx - 44, 57, 84, 1, "#DDBB90"); for (let i = 0; i < 6; i++) r(cx - 38 + i * 13, 60 + (i * 5) % 9, 9, 1, "#C2966A"); r(cx - 40, 63, 4, 4, "#A97D50");
    const id = f[0] ?? "onion", col = FOOD[id]; for (let i = 0; i < 26; i++) { const x = cx - 26 + noise(i, 6) * 26, y = 60 + noise(6, i) * 10; r(x, y, 3, 2, shade(col, 0.8)); r(x, y, 3, 1, shade(col, 1.25)); } p.c.drawImage(sprite(id), cx + 8, 46);
    const up = [0, 3, 7, 3][t % 4]; r(cx - 2, 48 - up, 5, 22, "#e6ebeb"); r(cx + 2, 48 - up, 1, 22, "#aab3b3"); r(cx - 2, 48 - up, 1, 22, "#ffffff"); r(cx - 3, 30 - up, 6, 18, "#4a3a32"); r(cx - 2, 31 - up, 1, 16, "#7a6354"); r(cx - 1, 35 - up, 2, 1, "#c2cbcc"); r(cx - 1, 42 - up, 2, 1, "#c2cbcc"); },
  bowl: (p, cx, t, f) => { bigBowl(p, cx, 54, f); const { r, c } = p, tilt = Math.min(t, 6); c.drawImage(sprite(f[0] ?? "beans"), cx + 16, 14 + tilt); if (t < 24) for (let i = 0; i < 9; i++) { const y = (i * 5 + t * 5) % 24; r(cx + 13 - (24 - y) / 12 + noise(i, 2) * 4, 29 + y, 3, 2, shade(FOOD[f[0]] ?? "#c9672f", i % 2 ? 1.2 : 0.95)); } },
  microwave: (p, cx, t, f) => { const { r, ell, food, c } = p; r(cx - 56, 22, 112, 52, "#8c9290"); r(cx - 56, 20, 112, 52, "#dcdfd9"); r(cx - 56, 20, 112, 2, "#f6f7f3"); r(cx - 50, 26, 78, 40, "#39423f"); r(cx - 47, 29, 72, 34, "#d99f4c"); r(cx - 47, 29, 72, 8, "#f0c878"); r(cx - 47, 56, 72, 7, "#a9743a"); ell(cx - 11, 57, 26, 3, "#f7e9c2"); ell(cx - 11, 56, 24, 2, "#fff6dc");
    const s = [0, 1, 2, 1][Math.floor(t / 2) % 4]; if (f[0] === "spuds") { ell(cx - 11 + s, 49, 14, 6, "#8a6034"); ell(cx - 11 + s, 48, 14, 6, "#c0915a"); r(cx - 18 + s, 45, 2, 1, "#6d4a26"); r(cx - 8 + s, 47, 2, 1, "#6d4a26"); r(cx - 2 + s, 50, 2, 1, "#6d4a26"); } else { for (let k = 0; k < 10; k++) r(cx - 26 + s + k, 46 + k, 31 - k * 2, 1, k < 2 ? "#9dbac4" : BLUE); ell(cx - 11 + s, 45, 15, 2, "#efe8d8"); if (f[0]) food(f[0], cx - 11 + s, 45, 13, 1); }
    c.globalAlpha = 0.18; for (let i = 0; i < 26; i++) r(cx - 40 + i, 29 + i, 10, 1, "#ffffff"); c.globalAlpha = 1; r(cx + 33, 26, 17, 9, "#27302e"); for (let i = 0; i < 4; i++) r(cx + 35 + i * 4, 29, 2, 3, (t + i) % 4 ? "#8fd0a5" : "#4e7d60"); for (let i = 0; i < 6; i++) r(cx + 34 + (i % 3) * 6, 40 + Math.floor(i / 3) * 6, 4, 4, "#aeb4b0"); r(cx + 34, 54, 16, 8, "#6f9a7f"); r(cx + 34, 54, 16, 1, "#9dc3ab"); r(cx - 50, 72, 6, 3, "#4a5250"); r(cx + 44, 72, 6, 3, "#4a5250"); },
  toast: (p, cx, t, f) => { const { r, steam } = p, up = [0, 0, 1, 7, 14, 17, 16, 15][Math.min(t, 7)], col = FOOD[f[0]] ?? FOOD.bread; [-24, 2].forEach((x) => { r(cx + x, 38 - up, 22, 26, shade(col, 0.62)); r(cx + x + 1, 39 - up, 20, 26, shade(col, 0.85)); r(cx + x + 3, 41 - up, 16, 22, shade(col, 1.25)); for (let i = 0; i < 8; i++) r(cx + x + 5 + noise(i, x) * 11, 43 - up + noise(x, i) * 14, 2, 1, shade(col, 0.95)); });
    r(cx - 36, 46, 72, 28, "#A86350"); r(cx - 36, 44, 72, 28, "#B8705A"); r(cx - 36, 44, 72, 3, "#C9826A"); r(cx - 32, 48, 4, 20, "#C9826A"); r(cx - 27, 44, 54, 2, "#57291e"); r(cx + 36, 50 + (t < 3 ? 10 : 0), 5, 4, "#3a3432"); r(cx + 24, 60, 6, 6, "#f0dcc8"); r(cx - 30, 74, 8, 2, "#4a2a22"); r(cx + 22, 74, 8, 2, "#4a2a22"); if (t > 4) steam(cx, 20, t, 3); },
  prick: (p, cx, t) => { const { r, ell } = p; r(cx - 46, 62, 88, 14, "#A97D50"); r(cx - 46, 60, 88, 14, "#CDA576"); r(cx - 46, 60, 88, 1, "#DDBB90"); ell(cx - 6, 56, 30, 13, "#8a6034"); ell(cx - 6, 54, 30, 13, "#c0915a"); ell(cx - 12, 49, 18, 5, "#d3a872"); [[-26, 52], [-18, 60], [-14, 48], [-6, 56], [2, 48], [6, 60]].slice(0, 2 + Math.min(4, Math.floor(t / 4))).forEach(([x, y]) => { r(cx + x, y, 2, 2, "#6d4a26"); r(cx + x + 4, y, 2, 2, "#6d4a26"); });
    const up = [0, 4, 9, 4][t % 4]; r(cx + 12, 40 - up, 2, 10, "#dfe5e5"); r(cx + 16, 40 - up, 2, 10, "#dfe5e5"); r(cx + 20, 40 - up, 2, 10, "#dfe5e5"); r(cx + 12, 37 - up, 10, 4, "#c2cbcc"); r(cx + 16, 10 - up, 2, 27, "#c2cbcc"); r(cx + 15, 4 - up, 4, 18, "#aab3b3"); r(cx + 15, 4 - up, 1, 18, "#eef2f2"); },
  boil: (p, cx, t, f) => { hob(p, cx); pan(p, cx, 42, 32, 24, f, t, true); },
  pan: (p, cx, t, f) => { hob(p, cx); pan(p, cx, 50, 38, 16, f, t); const s = [0, 3, 6, 3][Math.floor(t / 2) % 4]; for (let k = 0; k < 30; k++) p.r(cx - 6 + s + k * 0.8, 51 - k, 3, 1, k % 7 ? "#b98755" : "#a57444"); p.ell(cx - 7 + s, 51, 4, 2, "#a57444"); },
  drain: (p, cx, t, f) => { const { r, ell, food, steam } = p; r(cx - 52, 68, 104, 10, "#7f8a8b"); r(cx - 52, 66, 104, 3, "#cfd6d6"); r(cx - 46, 70, 92, 8, "#5f6b6d"); for (let k = 0; k < 17; k++) { const e = Math.round(30 * Math.sqrt(1 - (k / 19) ** 2)); r(cx - 12 - e, 50 + k, e * 2, 1, "#9ba5a6"); for (let x = -e + 2 + (k % 2); x < e - 1; x += 3) if (k % 2) r(cx - 12 + x, 50 + k, 1, 1, "#dfe5e5"); } ell(cx - 12, 50, 31, 3, "#D7DCDC"); ell(cx - 12, 50, 28, 2, "#7f8a8b"); food(f[0] ?? "rice", cx - 12, 49, 24, 3); r(cx + 18, 49, 18, 3, "#4a5557");
    for (let i = 0; i < 5; i++) { const y = (t * 3 + i * 4) % 9; r(cx - 26 + i * 7, 68 + y, 1, 3, "#a8d0db"); }
    for (let k = 0; k < 20; k++) r(cx + 6 + k * 0.5, 14 + k, 34, 1, k < 2 ? "#dfe5e5" : "#939C9E"); r(cx + 40, 18, 22, 4, "#4a3a32"); for (let k = 0; k < 20; k++) r(cx + 2 - k * 0.35 + (t % 2), 28 + k, 5, 1, k % 4 === t % 4 ? "#e4f3f6" : "#a8d0db"); r(cx + 4, 26, 8, 4, "#a8d0db"); steam(cx - 14, 44, t, 4); },
  tub: (p, cx, t, f) => { const { r, c, food, ell } = p; r(cx + 10, 4, 62, 72, "#b9c4c4"); r(cx + 12, 6, 58, 68, "#eef4f3"); r(cx + 14, 8, 54, 64, "#cfe3e6"); r(cx + 14, 8, 54, 10, "#e8f5f6"); [28, 50].forEach((y) => { r(cx + 14, y, 54, 2, "#9fbcc2"); r(cx + 14, y, 54, 1, "#ffffff"); }); r(cx + 20, 12, 8, 16, "#f7f7f2"); r(cx + 20, 12, 8, 4, "#5f86a0"); r(cx + 34, 20, 12, 8, "#d9a77c"); c.drawImage(sprite("cheese"), cx + 46, 7); c.drawImage(sprite("carrots"), cx + 20, 51); r(cx + 4, 4, 6, 72, "#dfe6e5"); r(cx + 4, 4, 1, 72, "#ffffff");
    const id = f[0] ?? "beans", drop = Math.max(0, 14 - t * 2); r(cx - 54, 52, 52, 22, "#8fb0b3"); r(cx - 54, 50, 52, 22, "#d9e8e8"); r(cx - 51, 56, 46, 14, shade(FOOD[id], 0.9)); f.forEach((x, i) => { for (let k = 0; k < 40; k++) r(cx - 51 + noise(k, i) * 44, 56 + noise(i + 9, k) * 13, 2, 1, shade(FOOD[x], noise(k, 3) > 0.5 ? 1.25 : 0.85)); }); r(cx - 52, 52, 2, 18, "#ffffff"); r(cx - 57, 46 - drop, 58, 5, "#4f7f86"); r(cx - 57, 46 - drop, 58, 1, "#9cc3c8"); r(cx - 40, 44 - drop, 24, 2, "#6c9da3"); if (drop > 6) food(id, cx - 28, 52, 22, 1); void ell; },
};
function stepScene(p, W, t, { art, foods, dish: d, ready }, light) {
  const cx = Math.round(W / 2); wall(p, W, 46);
  p.r(6, 6, 26, 2, "#8a6340"); p.r(8, 8, 1, 6, "#8f9798"); p.r(7, 14, 3, 4, "#b9c1c1"); p.r(16, 8, 1, 7, "#8a6a48"); p.r(15, 15, 3, 4, "#a9835a"); p.r(24, 8, 1, 6, "#8f9798"); p.r(23, 14, 3, 5, "#b9c1c1"); // a rail of spoons
  sun(p, Math.round(W * 0.25), 46, light); worktop(p, W, 46, 81);
  p.r(cx, 0, 1, 7, "#4a3a32"); for (let k = 0; k < 7; k++) p.r(cx - 3 - k, 6 + k, 7 + k * 2, 1, k < 2 ? SAGE[0] : k < 6 ? SAGE[1] : SAGE[2]); p.r(cx - 5, 13, 11, 1, light === "evening" ? "#FFD98A" : CREAM); // the lamp
  if (ready) { // everything out, before cooking
    const n = ready.length, gap = Math.min(34, (W - 34) / n), x0 = cx - (gap * (n - 1)) / 2 - 12; p.r(x0 - 6, 66, gap * (n - 1) + 36, 9, "#A97D50"); p.r(x0 - 6, 64, gap * (n - 1) + 36, 9, "#CDA576"); p.r(x0 - 6, 64, gap * (n - 1) + 36, 1, "#DDBB90");
    ready.forEach((id, i) => { p.c.globalAlpha = 0.25; p.ell(x0 + i * gap + 12, 67, 9, 1, "#4b331c"); p.c.globalAlpha = 1; p.c.drawImage(sprite(id), Math.round(x0 + i * gap), 45); });
  } else if (art === "serve") { p.r(cx - 58, 48, 116, 29, "#6f8f93"); p.r(cx - 58, 48, 116, 1, "#9db7ba"); for (let x = -54; x < 56; x += 8) p.r(cx + x, 50, 1, 25, "#7d9ca0"); p.r(cx - 50, 52, 2, 20, "#D7DCDC"); p.r(cx - 52, 50, 6, 6, "#D7DCDC"); p.r(cx - 51, 50, 1, 4, "#6f8f93"); p.r(cx - 48, 50, 1, 4, "#6f8f93"); p.r(cx + 47, 50, 4, 14, "#e6ebeb"); p.r(cx + 48, 62, 2, 11, "#4a3a32"); p.c.drawImage(d, cx - 30, 39); p.steam(cx, 46, t, 4); }
  else STEP[art](p, cx, t, foods);
}
const PAINT = { kitchen: kitchenScene, shop: shopScene, step: stepScene };

// ---------- Screens ----------
// The parts and their look are the ones in the My Week design guide. Practice things have a dashed edge, real things a solid one.
const ICON = { back: "M15 5l-7 7 7 7", go: "M9 5l7 7-7 7", tick: "M5 12.5l4.5 4.5L19 7.5", pencil: "M4 20l1-4L16 5l3 3L8 19z", bell: "M12 11v5M12 8v.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z", clock: "M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z", lock: "M7 11V8a5 5 0 0 1 10 0v3M5 11h14v9H5z" };
export const icon = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${ICON[n]}"/></svg>`;
const px = (id, cls = "") => `<canvas class="kt-px${cls && ` ${cls}`}" data-sprite="${esc(id)}" width="24" height="24" aria-hidden="true"></canvas>`;
const dishBox = (rid, mine = "") => `<canvas class="kt-dish" data-dish="${rid}" ${mine} width="60" height="36" aria-hidden="true"></canvas>`;
const btn = (k, v, words, cls = "", extra = "") => `<button type="button" class="${cls === "quiet" ? "kt-quiet" : `kt-btn ${cls}`}" data-k="${k}" data-v="${esc(v)}" ${extra}>${words}</button>`;
const chips = (k, items, on, label) => `<fieldset class="kt-pick"><legend class="kt-sr">${esc(label)}</legend><div class="kt-chips">${items.map(([v, w]) => `<label class="kt-chip"><input type="radio" name="kt-${k}" data-k="${k}" data-v="${esc(v)}"${v === on ? " checked" : ""}>${icon("tick")}<span>${esc(w)}</span></label>`).join("")}</div></fieldset>`;
const from = (id, about) => `<details class="kt-from"><summary>Where this comes from<span class="kt-sr">: ${esc(about)}</span></summary><div data-src="${id}"></div></details>`;
const title = (t) => `<h1 tabindex="-1" data-head>${esc(t)}</h1>`;
const FICTION = '<p class="kt-small">Practice prices. They are made up for the game.</p>';
const stateLine = (ic, words) => `<span class="kt-state">${ic ? icon(ic) : ""}<span>${esc(words)}</span></span>`;

function cupboardView(s) {
  const mine = s.have.filter((id) => PRICE[id]), none = nothingFits(s);
  const rows = RECIPES.map((r) => { const base = basePicks(r), foods = r.ingredients.flatMap((l) => choices(l).map(([c]) => c)); return { r, w: planFor(s, r), base, hit: s.sel.filter((id) => foods.includes(id)), way: s.way === "any" || r.fits.includes(s.way) }; })
    .sort((a, b) => !!b.w - !!a.w || b.way - a.way || b.hit.length - a.hit.length || total(missing(a.base, s.have)) - total(missing(b.base, s.have)));
  const card = ({ r, w, base, hit, way }) => {
    const need = missing(base, s.have), changed = w && changesIn(w.picks);
    const status = !w ? (need.includes(s.out) ? `The shop has no ${SAY[s.out]} today.` : "This costs more than your food money today.") : !need.length ? "You have everything." : changed.length ? `Works with ${list(changed)}. ${gbp(w.cost)} to buy.` : `To buy: ${list(need.map((id) => SAY[id]))}. ${gbp(total(need))}.`;
    const inside = `${dishBox(r.id)}<span class="kt-meal-w"><b>${esc(r.name)}</b><small>${esc(r.kit)}. ${r.minutes} minutes. ${r.portions > 1 ? `${r.portions}\u00a0portions` : "1\u00a0portion"}.${r.vegan ? " Vegan." : ""}</small>
      ${hit.length ? stateLine("tick", `Uses your ${list(hit.map((id) => SAY[id]))}`) : ""}<span>${esc(status)}</span>${way ? "" : `<small>Not ${esc(WAYS.find(([v]) => v === s.way)[1] === "One pan" ? "a one pan meal" : s.way === "ten" ? "a 10 minute meal" : s.way === "microwave" ? "microwave only" : "the least work")}.</small>`}</span>`;
    return `<li>${w ? `<button type="button" class="kt-meal" data-k="meal" data-v="${r.id}">${inside}${icon("go")}</button>` : `<div class="kt-meal off">${inside}</div>`}</li>`;
  };
  const unused = s.sel.filter((id) => !rows.some((x) => x.hit.includes(id)));
  return `${title("What's in the cupboard?")}<p>Tap a food to take it out. Meals that use it move to the top.</p>
    ${mine.length ? `<ul class="kt-shelves">${mine.map((id) => `<li><button type="button" class="kt-item" data-k="sel" data-v="${id}" aria-pressed="${s.sel.includes(id)}">${px(id)}<span class="kt-tag">${s.sel.includes(id) ? icon("tick") : ""}<span>${esc(cap(SAY[id]))}</span></span></button></li>`).join("")}</ul>` : '<p class="kt-paper">The cupboard is empty today. You can still make something.</p>'}
    <section class="kt-group"><h2>What suits you today?</h2>${chips("way", WAYS, s.way, "What suits you today?")}</section>
    <section class="kt-group"><h2>What you could make</h2>${unused.length ? `<p class="kt-small">None of these use ${esc(list(unused.map((id) => SAY[id])))}. Keep it for another day.</p>` : ""}
    <ul class="kt-meals">${none ? `<li><button type="button" class="kt-meal" data-k="shelf" data-v="">${dishBox("beans-toast")}<span class="kt-meal-w"><b>Beans on toast from the free food shelf</b><small>Microwave and toaster. 10 minutes. 1 portion.</small><span>£0.00. In this game there is a shelf downstairs. Anyone can take food from it.</span></span>${icon("go")}</button></li>` : ""}${rows.map(card).join("")}</ul>${FICTION}</section>
    <section class="kt-group"><h2>Short of food?</h2><p>Lots of people are at some point. You can ask for help with it.</p>${btn("help", "", "Ask about help with food")}</section>`;
}
const helpView = () => `${title("Ask about help with food")}<p>You could say this to your support worker. Change it to your own words.</p><blockquote class="kt-paper">${HELP_WORDS.map((w) => `<p>${esc(w)}</p>`).join("")}</blockquote><p class="kt-small">Nothing is sent from here. These words go in what you take away.</p><div class="kt-acts">${btn("finish", "", "Keep these words and finish", "main")}</div>`;

function shopView(s) {
  const r = recipe(s.rid), need = toBuy(s), left = need.filter((id) => !s.basket.includes(id)), cost = need.reduce((t, id) => t + priceOf(s, id), 0), plan = s.shelf ? null : planFor(s, r), gone = !s.shelf && need.includes(s.out), short = !s.shelf && cost > s.pot;
  const line = (l) => {
    const id = s.picks[l.id], can = choices(l), has = id && s.have.includes(id), inB = s.basket.includes(id), noStock = id && !has && !s.shelf && id === s.out, opts = can.length > 1 && !s.shelf, name = SAY[l.id];
    const now = !id ? "Left out" : has ? "In your cupboard" : noStock ? "None in the shop today" : inB ? (s.shelf ? "From the free shelf" : `In the basket, ${gbp(priceOf(s, id))}`) : `${gbp(priceOf(s, id))} to buy`;
    return `<li class="kt-line"><div class="kt-line-top">${px(id ?? l.id, id ? "" : "faint")}<div class="kt-line-w"><b>${esc(id ? cap(SAY[id]) : `No ${name}`)}</b>${id ? `<small>${esc(can.find(([c]) => c === id)[1])}</small>` : ""}${stateLine(has || inB ? "tick" : noStock ? "bell" : "", now)}</div></div>
      <div class="kt-line-acts">${id && !has && !noStock && !s.shelf ? (inB ? btn("remove", id, `Put back<span class="kt-sr"> ${esc(SAY[id])}</span>`) : btn("add", id, `Add<span class="kt-sr"> ${esc(SAY[id])}, ${gbp(priceOf(s, id))}</span>`)) : ""}${opts ? btn("open", l.id, `Swap<span class="kt-sr"> ${esc(SAY[id ?? l.id])}</span>`, "quiet", `aria-expanded="${s.open === l.id}"`) : ""}</div>
      ${opts && s.open === l.id ? `<fieldset class="kt-pick kt-swaps"><legend class="kt-sr">Swap the ${esc(name)}</legend>${can.map(([c, a]) => { const next = missing({ ...s.picks, [l.id]: c }, s.have), diff = total(next) - total(need), off = c && c === s.out && !s.have.includes(c);
        return `<label class="kt-chip"><input type="radio" name="kt-swap" data-k="swap" data-v="${l.id}:${c ?? ""}"${c === id ? " checked" : ""}${off ? " disabled" : ""}>${px(c ?? l.id, c && !off ? "" : "faint")}<span><b>${esc(c ? cap(SAY[c]) : "Leave it out")}</b>${a ? `<small>${esc(a)}</small>` : ""}<span>${off ? "None in the shop today" : c === id ? "What you have now" : `${c && s.have.includes(c) ? "In your cupboard. " : ""}${diff ? `${gbp(Math.abs(diff))} ${diff > 0 ? "more" : "less"}` : "Same cost"}`}</span></span>${icon("tick")}</label>`; }).join("")}</fieldset>` : ""}</li>`;
  };
  const same = (missingNow) => (missingNow ? btn("all", "", "Add all of it", "main") : btn("cook", "", "Start cooking", "main"));
  return `${title(`Shop for ${r.name.toLowerCase()}`)}
    <div class="kt-purse"><span data-basket>${px("basket")}</span><p class="kt-money" data-amount>${gbp(s.pot - spent(s))}</p><p class="kt-small">left of ${gbp(s.pot)}. ${gbp(spent(s))} in the basket.</p></div>
    ${s.shelf ? '<p class="kt-paper">This is all free, from the shelf downstairs. Your support worker may know about free food near you too.</p>' : ""}
    ${gone ? `<section class="kt-notice">${icon("bell")}<div><h2>No ${esc(SAY[s.out])} in the shop today</h2><p>Pick a swap below${plan ? ", or use this one" : ""}.</p></div></section>` : short ? `<section class="kt-short"><h2>${gbp(cost - s.pot)} short</h2><p>All of this comes to ${gbp(cost)}. Pick a swap below, or use this one.</p></section>` : ""}
    ${(gone || short) && plan ? btn("fit", "", esc(`Use ${list(changesIn(plan.picks))}: ${gbp(plan.cost)} to buy`), "main") : ""}
    <section class="kt-card kt-pencil"><h2>What it needs</h2><ul>${r.ingredients.map(line).join("")}</ul><p class="kt-sum"><span>Still to buy</span><b>${gbp(left.reduce((t, id) => t + priceOf(s, id), 0))}</b></p></section>
    <div class="kt-acts">${gone || short ? "" : same(left.length)}${btn("back", "", "Pick another meal")}</div>${FICTION}`;
}
const timerBox = (mins, i) => (mins ? `<div class="kt-timer" data-timer="${mins}" data-i="${i}"><span class="kt-clock" role="timer" aria-label="Timer">${mins}:00</span><span class="kt-small" data-tw>Only if you are cooking for real. You can skip it.</span><button type="button" class="kt-btn" data-t="go">${icon("clock")}<span>Start ${mins} minute timer</span></button></div>` : "");
const viewSwitch = (s) => chips("plain", [["0", "One step at a time"], ["1", "Whole list"]], s.plain ? "1" : "0", "How to see the steps");
function cookView(s) {
  const r = recipe(s.rid), all = steps(s), w = (t) => esc(fill(t, s.picks));
  if (s.plain) return `${title(`${r.name}: all the steps`)}${viewSwitch(s)}<ol class="kt-card kt-pencil kt-plain">${all.map((x, i) => `<li><p><b>${w(x.do)}</b></p><p>${w(x.why)}</p>${x.source ? from(x.source, fill(x.pick, s.picks)) : ""}${timerBox(x.timer, i)}</li>`).join("")}</ol><div class="kt-acts">${btn("cooked", "", "Serve it", "main")}</div>`;
  if (s.at < 0) return `${title("Get everything out")}<p>${esc(leftovers(r))}</p>${viewSwitch(s)}<section class="kt-card kt-pencil"><h2>Food</h2><ul class="kt-rows">${parts(s).map(([id, a]) => `<li><b>${esc(cap(SAY[id]))}</b><span>${esc(a)}</span></li>`).join("")}</ul><h2>Things to use</h2><p>${esc(list(r.equipment.map((x, i) => (i ? x.toLowerCase() : x))))}</p></section><div class="kt-acts">${btn("start", "", "Cook along", "main")}</div>`;
  const x = all[s.at], count = `<p class="kt-small">Step ${s.at + 1} of ${all.length}</p>`;
  if (s.done) return `<div class="kt-heads">${count}${title(fill(x.pick, s.picks))}</div><section class="kt-card kt-pencil"><p class="kt-do">${w(x.do)}</p><div class="kt-paper"><p><b>Why</b>${w(x.why)}</p>${x.source ? from(x.source, fill(x.pick, s.picks)) : ""}</div>${timerBox(x.timer, s.at)}</section><div class="kt-acts">${btn("next", "", s.at + 1 < all.length ? "Next step" : "Take it home", "main")}</div>`;
  const opts = [[x.pick, "", x.art], ...x.wrong].map((o, i) => ({ i, o })), turn = (s.at * 2 + 1) % opts.length;
  return `<div class="kt-heads">${count}${title(s.at ? "What would you do next?" : "What would you do first?")}</div><ul class="kt-opts">${[...opts.slice(turn), ...opts.slice(0, turn)].map(({ i, o }) => `<li><button type="button" class="kt-row" data-k="step" data-v="${i}">${px(o[2])}<b>${w(o[0])}</b>${icon("go")}</button>${s.wrong === i && i ? `<div class="kt-notice">${icon("bell")}<p><b>Not yet.</b> ${w(o[1])}</p></div>` : ""}</li>`).join("")}</ul><div>${btn("step", "0", "Show me", "quiet", "data-show")}</div>${viewSwitch(s)}`;
}
function homeView(s) {
  const r = recipe(s.rid), cup = used(s.picks).filter((id) => s.have.includes(id)), sp = spent(s), changed = changesIn(s.picks);
  const said = [leftovers(r), sp ? `You spent ${gbp(sp)}. ${gbp(s.pot - sp)} of your food money is left.` : "You spent nothing.", ...(cup.length ? [`Using your ${list(cup.map((id) => SAY[id]))} saved ${gbp(total(cup))} at the shop.`] : []), ...(changed.length ? [`You changed the recipe: ${list(changed)}.`] : [])];
  return `${title("Your meal, and what to keep")}<section class="kt-card kt-pencil"><h2>In the practice week</h2>${said.map((x) => `<p>${esc(x)}</p>`).join("")}${FICTION}</section>
    <div class="kt-print"><article class="kt-card"><header class="kt-recipe">${dishBox(r.id, "data-mine")}<div><h2>${esc(called(s))}</h2><p class="kt-small">${r.portions} ${r.portions > 1 ? "portions" : "portion"}. About ${r.minutes} minutes.</p></div></header>
      <div><h3>Food</h3><ul class="kt-rows">${parts(s).map(([id, a]) => `<li><b>${esc(cap(SAY[id]))}</b><span>${esc(a)}</span></li>`).join("")}</ul></div><div><h3>Things to use</h3><p>${esc(list(r.equipment.map((x, i) => (i ? x.toLowerCase() : x))))}</p></div>
      <details class="kt-from kt-more"><summary>Show the steps</summary><ol>${steps(s).map((x) => `<li>${esc(fill(x.do, s.picks))}</li>`).join("")}</ol></details>
      <div><h3>Allergens</h3>${allergenWords(s).map((x) => `<p>${esc(cap(x))}</p>`).join("")}${from("food-allergens", "allergens")}</div>
      <div><h3>Storing it</h3><ul class="kt-store">${storage(r, s.picks).map(([w, src]) => `<li>${esc(w)}${from(src, w)}</li>`).join("")}</ul></div><p class="kt-small">${esc(checkedLine(r))}</p></article>
    <section class="kt-card"><h2>My real shopping list</h2><p class="kt-noprint">Tick what you have at home. Put in real prices if you know them.</p><ul class="kt-real">${parts(s).map(([id, a]) => { const got = s.got.includes(id), bad = s.prices[id] && pence(s.prices[id]) === null;
      return `<li><label class="kt-check"><input type="checkbox" data-k="got" data-v="${id}"${got ? " checked" : ""}><span><b>${esc(NAME[id])}</b><small>${got ? "At home already" : `You use ${esc(a)}`}</small></span></label>${got ? "" : `<label class="kt-field"><span>Real price<span class="kt-sr"> of ${esc(NAME[id])}, if you know it</span></span><input data-price="${id}" inputmode="decimal" maxlength="8" autocomplete="off" placeholder="£" value="${esc(s.prices[id] ?? "")}" aria-describedby="kt-e-${id}"${bad ? ' aria-invalid="true"' : ""}></label><p class="kt-err" id="kt-e-${id}">${bad ? PRICE_HINT : ""}</p>`}</li>`; }).join("")}</ul><p class="kt-sum" data-real>${realWords(s)}</p></section></div>
    <p class="kt-small">Nothing is sent from here.</p><div class="kt-acts">${btn("finish", "", "Keep these and finish", "main")}${btn("print", "", "Print")}${btn("text", "", "Save a copy on this device")}</div>`;
}
const PRICE_HINT = "Use numbers, like 1.20";
const realWords = (s) => (realTotal(s) ? `<span>Your prices add up to</span><b>${gbp(realTotal(s))}</b>` : "");
const VIEW = { cupboard: cupboardView, help: helpView, shop: shopView, cook: cookView, home: homeView };
const backWords = (s) => (s.stage === "cupboard" ? "Back to the flat" : s.stage === "home" ? "Back to the steps" : s.stage === "cook" ? (s.at < 0 || s.plain ? "Back to the shop" : "Back a step") : "Back to the cupboard");

// ---------- On the page ----------
// light: "day", "evening" or "rain", so the kitchen can match the flat. Without it, day.
// It opens as a game played by hand (kitchen-hands.js). words: true starts in the word version instead. Both share one state, so either can carry on.
export function openKitchen(root, { pot, have, out, light = "day", words = false, onDone, onBack }) {
  const s = newKitchen({ pot, have, out }), calm = matchMedia("(prefers-reduced-motion: reduce)"), sky = SKY[light] ? light : "day";
  root.innerHTML = `<section class="kt" aria-label="Kitchen"><header class="kt-top"><button type="button" class="kt-back" data-k="back" data-v="top">${icon("back")}<span></span></button><div class="kt-where"><span class="kt-label">${icon("pencil")}Practice</span><span data-where></span><button type="button" class="kt-quiet" data-hands>Play by hand</button><button type="button" class="kt-quiet" data-leave>Leave<span class="kt-sr"> the kitchen</span></button></div></header>
    <div class="kt-room"><div class="kt-scene" data-light="${sky}"><canvas aria-hidden="true"></canvas></div><div class="kt-body"></div></div><p class="kt-sr" role="status"></p><div class="kt-host"></div><dialog class="kt-more" aria-labelledby="kt-more-h"></dialog></section>`;
  const el = root.firstElementChild, $ = (q) => el.querySelector(q), body = $(".kt-body"), say = $("[role=status]"), box = $(".kt-scene"), canvas = $(".kt-scene canvas"), leave = $("[data-leave]");
  let hands = null, byHand = !words, been = false, links = null, scene = null, frame = 0, tick = 0, clock = null, ended = false;

  // The picture: whole screen pixels only. It moves in 400ms steps for under five seconds, then rests.
  const draw = () => {
    if (!box.clientWidth || !scene) return;
    const dpr = devicePixelRatio || 1, scale = Math.max(1, Math.round((box.clientWidth * dpr) / 175)) / dpr, W = Math.ceil(box.clientWidth / scale), c = canvas.getContext("2d");
    if (canvas.width !== W) { canvas.width = W; canvas.height = H; }
    canvas.style.width = `${W * scale}px`; canvas.style.height = `${H * scale}px`;
    c.globalAlpha = 1; PAINT[scene.kind](pen(c), W, calm.matches ? 40 : frame * 2, scene, sky);
    c.globalCompositeOperation = "multiply"; c.fillStyle = TINT[sky]; c.fillRect(0, 0, W, H); c.globalCompositeOperation = "source-over";
    if (sky === "evening") { const p = pen(c); c.globalCompositeOperation = "soft-light"; [[74, 0.35], [54, 0.45], [34, 0.55]].forEach(([rad, a]) => { c.globalAlpha = a; for (let y = 0; y < H; y++) for (let x = -rad; x <= rad; x++) { const d = (x * x) / (rad * rad) + ((y - 20) ** 2) / (rad * rad * 0.75); if (d < 0.8 || (d < 1 && (x + y) & 1)) p.r(Math.round(W / 2) + x, y, 1, 1, "#FFD98A"); } }); c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; }
  };
  const show = (next) => {
    if (JSON.stringify(next) === JSON.stringify(scene)) return;
    const first = !scene; scene = next; frame = 0; clearInterval(tick); draw();
    if (!calm.matches && !first) tick = setInterval(() => { if (!el.isConnected) return stop(); frame++; draw(); if (frame >= 12) clearInterval(tick); }, 400);
  };
  const watch = new ResizeObserver(draw); watch.observe(box);

  const stopClock = () => { clearInterval(clock?.id); clock = null; };
  const stop = () => { clearInterval(tick); stopClock(); watch.disconnect(); hands?.close(); hands = null; };
  const finish = (fn) => { if (ended) return; ended = true; stop(); root.replaceChildren(); fn(); };
  const mmss = (ms) => { const n = Math.ceil(ms / 1000); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`; };
  // Only for someone who is really cooking. It never stops them going on.
  const face = (t, words) => { t.querySelector("[data-t] span").textContent = words; };
  const pause = () => { const { t, end } = clock; t.dataset.left = Math.max(0, end - Date.now()); face(t, "Carry on"); stopClock(); };
  function timer(t) {
    if (clock?.t === t) { pause(); say.textContent = "Timer paused."; return; }
    if (clock) pause();
    const end = Date.now() + (Number(t.dataset.left) || t.dataset.timer * 60000);
    const run = () => { if (!el.isConnected) return stop(); const ms = Math.max(0, end - Date.now()); t.querySelector(".kt-clock").textContent = mmss(ms); if (ms) return; stopClock(); delete t.dataset.left; face(t, "Start again"); t.querySelector("[data-tw]").textContent = say.textContent = "Time is up. Check the food."; };
    face(t, "Pause"); say.textContent = "Timer started."; clock = { t, end, id: setInterval(run, 250) }; run();
  }

  const sources = () => el.querySelectorAll("[data-src]").forEach((d) => {
    if (!links) return (d.innerHTML = "<p>Getting the source…</p>");
    const rows = links.filter((l) => [d.dataset.src, `${d.dataset.src}-scotland`].includes(l.id) && /^https:\/\//.test(l.url));
    d.innerHTML = rows.map((l) => `<p>${esc(l.publisher)}: <a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.title)}<span class="kt-sr"> (opens in a new tab)</span></a></p><p>${esc(l.nations?.length ? `For ${list(l.nations)}` : "For the UK")}. Last checked ${esc(l.checked || "date not given")}.</p>`).join("") || "<p>Sources can't be shown right now.</p>";
  });
  fetch("/api/support-links").then((r) => (r.ok ? r.json() : Promise.reject())).then((j) => (links = Array.isArray(j?.links) ? j.links : []), () => (links = [])).then(() => !ended && sources());

  // Everything behind the little i: why, where the fact comes from, and the ways out. The scene itself keeps to one line.
  const more = $(".kt-more");
  function tellMore({ step }) {
    more.innerHTML = `<h2 id="kt-more-h" tabindex="-1">${esc(step ? fill(step.pick, s.picks) : "How to play")}</h2>${step ? `<p>${esc(fill(step.do, s.picks))}</p><p>${esc(fill(step.why, s.picks))}</p>${step.source ? `<div class="kt-paper"><h3>Where this comes from</h3><div data-src="${step.source}"></div></div>` : ""}` : `<p>Tap a thing, then tap where it goes. Or drag it there.</p><p>With keys: Tab or arrows to move, Enter to use.</p>${FICTION}`}<div class="kt-acts">${btn("close", "", "Carry on", "main")}${btn("leave", "", "Leave the kitchen")}</div>`;
    sources(); more.showModal(); $("#kt-more-h").focus();
  }
  more.addEventListener("click", (e) => { const k = e.target === more ? "close" : e.target.closest("button")?.dataset.k; if (k) e.stopPropagation(); if (k === "close") more.close(); if (k === "leave") finish(() => onBack?.()); });
  // focus: places to put the keyboard, best first. None there = the heading.
  function render(focus, move) {
    stopClock();
    const play = byHand && ["cupboard", "shop", "cook"].includes(s.stage);
    el.classList.toggle("is-hands", play); $("[data-hands]").hidden = !["cupboard", "shop", "cook"].includes(s.stage);
    if (!play) { hands?.close(); hands = null; }
    else { more.open && more.close(); return (hands ??= openHands($(".kt-host"), s, { been: been || !(been = true), light: sky, calm: () => calm.matches, more: tellMore, onBack: () => finish(() => onBack?.()), onWords: () => { byHand = false; render([], "key"); }, onStage: () => render([], "key") })); }
    const n = { cupboard: 0, help: 0, shop: 1, cook: 2, home: 3 }[s.stage];
    $(".kt-back span").textContent = backWords(s); leave.hidden = s.stage === "cupboard"; $("[data-where]").textContent = `${STAGES[n]}, ${n + 1} of 4`;
    body.innerHTML = VIEW[s.stage](s);
    body.querySelectorAll("[data-sprite]").forEach((c) => c.getContext("2d").drawImage(sprite(c.dataset.sprite), 0, 0));
    body.querySelectorAll("[data-dish]").forEach((c) => c.getContext("2d").drawImage(dish(c.dataset.dish, "mine" in c.dataset ? s.picks : basePicks(recipe(c.dataset.dish))), 0, 0));
    sources();
    // Three states of the meal: everything out, cooking, and on the plate. While choosing, the last picture stays.
    const x = s.stage === "cook" && s.at >= 0 && !s.plain ? steps(s)[s.at] : null, out3 = { kind: "step", ready: s.stage === "cook" ? used(s.picks) : [] };
    show(s.stage === "shop" ? { kind: "shop", items: [...s.basket] } : s.stage === "home" ? { kind: "step", art: "serve", dish: dish(s.rid, s.picks), at: "home" }
      : s.stage !== "cook" ? { kind: "kitchen", items: s.sel.slice(-6) } : !x ? out3 : s.done ? { kind: "step", art: x.art, foods: x.with.map((l) => s.picks[l]).filter(Boolean), dish: dish(s.rid, x.line === "cheese" || !s.picks.cheese ? s.picks : { ...s.picks, cheese: null }), at: s.at } : scene.kind === "step" ? scene : out3);
    const f = focus.map((q) => body.querySelector(q)).find(Boolean);
    if (f) return f.focus({ preventScroll: true });
    body.querySelector("[data-head]").focus({ preventScroll: true });
    if (!move) return;
    body.classList.remove("in"); void body.offsetWidth; if (move === "tap") body.classList.add("in");
    el.scrollIntoView({ block: "start" });
  }
  // The food goes from its row to the basket, so it is clear where it went.
  function hop(a, id) {
    const to = body.querySelector("[data-basket]")?.getBoundingClientRect();
    if (!to) return;
    const c = Object.assign(document.createElement("canvas"), { width: 24, height: 24, className: "kt-px kt-hop" }), x = to.left - a.left, y = to.top - a.top; c.getContext("2d").drawImage(sprite(id), 0, 0);
    Object.assign(c.style, { left: `${a.left}px`, top: `${a.top}px` }); el.append(c);
    c.animate([{ transform: "none", opacity: 1 }, { transform: `translate(${x}px,${y}px) scale(.7)`, opacity: 0.3 }], { duration: 220, easing: "cubic-bezier(.23,1,.32,1)" }).finished.catch(() => {}).then(() => c.remove());
  }
  // One change: work it out, draw it, say it. tapped = a finger or mouse, not a key: nothing moves from a key press.
  function run(b, tapped) {
    const { k, v } = b.dataset, place = `${s.stage}${s.at}${s.done}${s.plain}`, a = k === "add" ? b.closest(".kt-line").querySelector("canvas").getBoundingClientRect() : null, was = spent(s);
    const said = act(s, k, v);
    if (!said) return;
    const moved = place !== `${s.stage}${s.at}${s.done}${s.plain}`, same = `[data-k="${k}"][data-v="${CSS.escape(v)}"]:not([data-show])`;
    // The button may be gone after the change (Add becomes Put back): go to the one that took its place. A refused swap goes back to the one in use.
    const next = { add: `[data-k="remove"][data-v="${v}"]`, remove: `[data-k="add"][data-v="${v}"]`, all: '[data-k="cook"]', fit: '[data-k="all"], [data-k="cook"]', swap: '[data-k="swap"]:checked' }[k];
    render(moved ? (k === "plain" ? [same] : []) : [...(next ? [next] : []), same], moved && (tapped ? "tap" : "key"));
    if (a && spent(s) !== was && tapped && !calm.matches) hop(a, v);
    say.textContent = typeof said === "string" ? said : "";
    if (s.stage === "shop" && typeof said === "string") {
      const p = Object.assign(document.createElement("p"), { className: "kt-live", innerHTML: `${icon(/more than you have|Still to sort|has no/.test(said) ? "bell" : "tick")}<span>${esc(said)}</span>` }); p.setAttribute("aria-hidden", "true"); $(".kt-purse").append(p);
      if (spent(s) !== was) $("[data-amount]").classList.add("changed");
    }
  }
  el.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.closest(".kt-host, .kt-more")) return; // the hands look after their own
    if ("hands" in b.dataset) { byHand = true; return render([]); }
    if (b.dataset.t) return timer(b.closest("[data-timer]"));
    if ("leave" in b.dataset || (b.dataset.k === "back" && s.stage === "cupboard")) return finish(() => onBack?.());
    if (b.dataset.k === "finish") return finish(() => onDone?.(result(s)));
    if (b.dataset.k === "print") return print();
    if (b.dataset.k === "text") { downloadText("my-meal.txt", result(s).takeaway.map((x) => [x.title, "", ...x.lines].join("\r\n")).join("\r\n\r\n")); say.textContent = "A copy is saved on this device."; b.textContent = "Saved. Save it again"; return; }
    run(b, e.detail > 0);
  });
  el.addEventListener("change", (e) => { if (e.target.dataset.k) run(e.target, false); });
  el.addEventListener("input", (e) => {
    const id = e.target.dataset.price;
    if (!id) return;
    s.prices[id] = e.target.value.trim();
    const bad = s.prices[id] !== "" && pence(s.prices[id]) === null;
    e.target.setAttribute("aria-invalid", bad); $(`#kt-e-${id}`).textContent = bad ? PRICE_HINT : ""; $("[data-real]").innerHTML = realWords(s);
  });
  render([]);
}
