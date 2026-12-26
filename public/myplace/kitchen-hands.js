// The kitchen played by hand: a picture that fills the screen, where the food is picked up, chopped, tipped and stirred.
// The rules, prices and recipes are the ones the word version uses (act() in kitchen.js, recipes.js). Here are only the small
// movements inside each step, what each one looks like, and the short line that goes with it.
import { esc, list } from "../flows/kit.js";
import { RECIPES, PRICE, SAY, recipe, choices, used, missing, fill, stepsOf } from "./recipes.js";
import { act, spent, toBuy, planFor, nothingFits, priceOf, pen, picture, sprite, dish, shade, noise, wall, worktop, sun, windowView, FOOD, SKY, TINT, icon } from "./kitchen.js";

const gbp = (p) => `£${(p / 100).toFixed(2)}`;
const cap = (t) => t[0].toUpperCase() + t.slice(1);

// ---------- What the hands do ----------
// One movement. set: which picture. do: carry (item, to), hit (on, n times), round (stir), wait. say: 12 words or fewer.
// end: what is different afterwards; numbers move there bit by bit, the rest changes at the start. no: what a wrong thing answers.
const carry = (item, to, say, end = {}, o = {}) => ({ do: "carry", item, to, say, end, ...o });
const hit = (on, n, say, end = {}, o = {}) => ({ do: "hit", on, n, say, end, ...o });
const round = (on, say, end = {}, o = {}) => ({ do: "round", on, n: 4, say, end: { spin: 2, ...end }, ...o });
const wait = (say, end = {}, o = {}) => ({ do: "wait", say, end, ...o });
const NO_TIN = "Metal can spark in a microwave. Use the bowl.";
const zap = (n, item, inside, o = {}) => [
  hit("mw", 1, "Open the microwave.", { door: 1, inside: null }, { set: "mw", tray: [item, ...(o.tray ?? [])], no: o.no }),
  carry(item, "mw", "In it goes.", { door: 0, inside }, { tray: [item, ...(o.tray ?? [])], no: o.no }),
  hit("plus", n, n > 1 ? `Set ${n} minutes. One tap is one minute.` : "Set 1 minute.", { mins: n }, { no: { go: "Set the time first." } }),
  hit("go", 1, "Press start.", {}, { no: { plus: "That is long enough. Press start." } }),
  wait("Round it goes.", { mins: 0, hot: 1 }, { run: true })];
const openTin = (id, set = "open") => hit(`tin:${id}`, 3, "Open the tin. Pull the ring back.", { lid: 1 }, { set, start: { tin: id, lid: 0, left: 1 } });
const heatBowl = (id) => { const b = `bowl:${id}`; return [...zap(1, b, "bowl", { tray: [`tin:${id}`], no: { [`tin:${id}`]: NO_TIN } }),
  round("bowl", "Stir it. Microwaves leave cold spots.", {}, { set: "bowl", src: true, start: { spoon: 1 } }), ...zap(1, b, "bowl"),
  hit("bowl", 1, "Look in the middle. Is it steaming?", { look: 1 }, { set: "bowl", src: true, start: { spoon: 0 } })]; };
const put = (foods, say, more = {}) => [
  carry("lid", "tub", "Lid on.", { lidOn: 1 }, { set: "fridge", tray: ["lid", ...(more.tray ?? [])], start: { tub: foods, two: 1, lidOn: 0, fridge: 0, stored: 0 }, no: more.no }),
  hit("fridge", 1, "Open the fridge.", { fridge: 1 }),
  carry("tub", "fridge", say, { stored: 1 }, { src: true })];
const spare = ({ beans: id }) => [carry(`tin:${id}`, "tub", `Tip the spare {beans} in a tub.`, { two: 1 }, { set: "fridge", tray: [`tin:${id}`, "lid"], start: { tub: [id], two: 0, lidOn: 0, fridge: 0, stored: 0 }, pour: id, no: { lid: "Food first, then the lid." }, off: { fridge: "An open tin does not go in the fridge." } }),
  ...put([id], "Follow the label. If it's blank, eat within 2 days.")];
const portion = (P, say, cool) => { const all = [P.rice, P.toms, P.kidney, P.onion].filter(Boolean), pan = `pan:${P.toms}`; return [
  carry(pan, "dish", "Dish up one portion for tonight.", { one: 1 }, { set: "dishup", tray: [pan, "clock"], start: { all, one: 0, two: 0 }, pour: P.toms, no: { clock: "Don't leave it out until morning. Cool it fast." } }),
  carry(pan, "tub", "Tip the rest in a flat tub.", { two: 1 }, { tray: [pan, "clock"], pour: P.toms, no: { clock: "Don't leave it out until morning. Cool it fast." } }),
  hit("clock", 1, cool, { cool: 1 }, { src: true, tray: ["clock"] }),
  ...put(all, say, { tray: [pan], no: { [pan]: "A hot pan warms up the whole fridge." } })]; };

// Lines up with the steps in recipes.js: SCRIPT[recipe][n] is step n.
const SCRIPT = {
  "beans-toast": [
    ({ beans: b, bread }) => [{ ...openTin(b), tray: ["plate", bread, "microwave"], no: { [bread]: "The {bread} would go cold. {beans} first.", microwave: "Food in the bowl first.", plate: "The plate goes on top, after." } },
      carry(`tin:${b}`, "bowl", b === "tuna" ? "Tip it in the bowl." : "Tip half of it in the bowl.", { bowl: [b], full: 1, left: b === "tuna" ? 0 : 0.5 }, { tray: ["plate", bread, "microwave"], pour: b, no: { microwave: NO_TIN, [bread]: "The {bread} would go cold. {beans} first.", plate: "The plate goes on top, after." } }),
      carry("plate", "bowl", "Plate on top, a bit loose. Steam gets out.", { cover: 1 }, { tray: ["plate", bread] })],
    ({ beans: b }) => heatBowl(b).slice(0, -1),
    ({ bread, beans: b }) => [carry(bread, "toaster", "Pop the {bread} in the toaster.", { slot: 1 }, { set: "toaster", tray: [bread, `bowl:${b}`], start: { bread, slot: 0, down: 0, brown: 0 }, no: { [`bowl:${b}`]: "Hot already. Let it stand." } }),
      hit("lever", 1, "Push the lever down.", { down: 1 }), wait("Toasting…", { brown: 1 }, { run: true })],
    ({ bread, beans: b }) => [hit("bowl", 1, "Look in the middle. Is it steaming?", { look: 1 }, { set: "bowl", src: true, start: { spoon: 0, bowl: [b], full: 1 } }),
      carry(`toast:${bread}`, "plate", "{bread} on the plate.", { laid: 1 }, { set: "plate", tray: [`toast:${bread}`, `bowl:${b}`], no: { [`bowl:${b}`]: "{bread} first, then the {beans}." } }),
      carry(`bowl:${b}`, "plate", "Now the {beans} on top.", { filled: 1 }, { tray: [`bowl:${b}`], pour: b })],
    spare],
  jacket: [
    () => [carry("spud", "tap", "Wash the potato.", { washed: 1 }, { set: "sink", tray: ["spud", "foil", "fork"], slow: 1500, no: { fork: "Wash it first, then prick it.", foil: "Foil is metal. It can spark in a microwave." } }),
      carry("fork", "spud", "Now pick up the fork.", { fork: 1 }, { set: "spud", tray: ["fork", "foil", "microwave"], no: { foil: "Foil is metal. It can spark in a microwave.", microwave: "Prick it first, or it can burst." } }),
      hit("spud", 5, "Prick it all over. Steam needs a way out.", { prick: 1 })],
    ({ beans: b }) => zap(5, "spud", "spud", { tray: [`tin:${b}`], no: { [`tin:${b}`]: "The potato takes longest. It goes first." } }),
    () => [carry("cloth", "mw", "It's hot. Turn it over with a cloth.", { turned: 1 }, { set: "mw", tray: ["cloth", "fork"], start: { door: 1, inside: "spud" }, no: { fork: "Too hot to hold. Use the cloth." } }),
      hit("plus", 4, "Set 4 more minutes.", { mins: 4, door: 0 }, { no: { go: "Set the time first." } }), hit("go", 1, "Press start.", {}, { no: { plus: "That is long enough. Press start." } }), wait("Round it goes.", { mins: 0, hot: 1 }, { run: true }),
      carry("knife", "spud", "Push a knife in. Soft right through?", { poke: 1 }, { set: "spud", tray: ["knife", "fork"], start: { fork: 0 } })],
    ({ beans: b }) => [openTin(b), carry(`tin:${b}`, "bowl", b === "tuna" ? "Tip it in the bowl." : "Tip half of it in the bowl.", { bowl: [b], full: 1, cover: 0, left: b === "tuna" ? 0 : 0.5 }, { pour: b, tray: ["microwave"], no: { microwave: NO_TIN } }), ...heatBowl(b)],
    ({ beans: b }) => [carry("knife", "plate", "Cut a cross in the top.", { cut: 1 }, { set: "plate", tray: ["knife", `bowl:${b}`], start: { cut: 0, split: 0, filled: 0 }, no: { [`bowl:${b}`]: "Cut it open first." } }),
      hit("plate", 2, "Squeeze it open. Out comes the steam.", { split: 1 }), carry(`bowl:${b}`, "plate", "Spoon in the {beans}.", { filled: 1 }, { tray: [`bowl:${b}`], pour: b })],
    () => [carry("cheese", "plate", "Hold the {cheese} over it.", { grate: 1 }, { set: "plate", tray: ["cheese", "microwave"], no: { microwave: "No need. It is hot enough to melt." } }), hit("plate", 4, "Grate it on. The heat melts it.", { cheese: 1 })],
    spare],
  "bean-rice": [
    ({ onion: o }) => [hit("food", 3, "Peel the {onion}.", { peel: 1 }, { set: "board", tray: ["knife", "spoon", "pan"], start: { food: o, peel: 0, chop: 0, knife: 0 }, no: { knife: "Take the skin off first.", spoon: "A spoon can't cut it.", pan: "Chop first. Then nothing burns." } }),
      carry("knife", "food", "Now pick up the knife.", { knife: 1 }, { tray: ["knife", "spoon", "pan"], no: { spoon: "A spoon can't cut it.", pan: "Chop first. Then nothing burns." } }),
      hit("food", 5, "Chop it small. Tuck your fingertips in.", { chop: 1 })],
    ({ rice: a, toms }) => [carry("kettle", "pan", "Fill the big pan with hot water.", { water: 1 }, { set: "hob", tray: ["kettle", a, toms], start: { pan: [], full: 0, hob: 0, spoon: 0 }, pour: "water", no: { [a]: "Water goes in first.", [toms]: "Cook the {rice} in water first." }, off: { dial: "Water first, then the heat." } }),
      hit("dial", 3, "Turn the hob up high.", { hob: 3 }, { tray: [a, toms], no: { [a]: "Get the water hot first.", [toms]: "Cook the {rice} in water first." } }),
      carry(a, "pan", "Tip in the {rice}.", { pan: [a], full: 0.6 }, { tray: [a, toms], pour: a, no: { [toms]: "Cook the {rice} in water first." } }),
      round("pan", "Stir it round so it won't stick.", {}, { start: { spoon: 1 } }), wait("Cook it for the time on the pack.", { full: 1 }, { run: true, start: { spoon: 0 } })],
    ({ rice: a }) => [hit("dial", 1, "Turn the hob off first.", { hob: 0 }, { set: "hob", tray: ["sieve"], no: { sieve: "Hob off first. One less hot thing." }, off: { pan: "Hob off first. One less hot thing." } }),
      carry(`pan:${a}`, "sieve", "Pour it in the sieve, away from you.", { sieve: [a], water: 0 }, { set: "sink", tray: [`pan:${a}`], start: { sieve: [] }, pour: "water" })],
    ({ onion: o }) => [hit("dial", 2, "Turn the hob to medium.", { hob: 2 }, { set: "hob", tray: [`board:${o}`], start: { pan: [], full: 0, water: 0, spoon: 0 }, no: { [`board:${o}`]: "Heat first. Medium will do." } }),
      carry(`board:${o}`, "pan", "In goes the {onion}, and a splash of water.", { pan: [o], full: 0.6, wet: 1 }, { tray: [`board:${o}`], pour: o }), round("pan", "Stir until the {onion} goes soft.", { soft: 1 }, { start: { spoon: 1 } })],
    ({ rice: a, toms, kidney: k, onion: o }) => { const base = o ? [o] : [], inTin = (id) => id !== "veg"; let now = base;
      const add = (id) => { now = [...now, id]; const it = inTin(id) ? `tin:${id}` : id; return [...(inTin(id) ? [{ ...openTin(id), tray: [] }] : []), carry(it, "pan", `Tip in the {${id === k ? "kidney" : "toms"}}.`, { pan: now, full: 0.7 + now.length * 0.06 }, { set: "hob", tray: [it, `sieve:${a}`], start: { hob: 2, spoon: 0, mix: 0, spin: 0 }, pour: id, no: { [`sieve:${a}`]: "Get this hot first, then the {rice}." } })]; };
      return [...add(toms), ...(k ? add(k) : []), round("pan", "Stir until it bubbles.", { mix: 1 }, { start: { spoon: 1 } }),
        carry(`sieve:${a}`, "pan", "Now the {rice} goes back in.", { pan: [...now, a], full: 1 }, { tray: [`sieve:${a}`], pour: a, start: { spoon: 0, mix: 0, spin: 0 } }), round("pan", "Stir until it's steaming hot in the middle.", { mix: 1 }, { src: true, start: { spoon: 1 } })]; },
    (P) => portion(P, "Eat it within 24 hours. Lunch tomorrow.", "Let it cool. Rice: in the fridge within 1 hour."),
    (P) => portion(P, "Eat it within 2 days. Lunch tomorrow.", "Let it cool. In the fridge within 1 to 2 hours.")],
};
// The movements for the step the player is on. The last step ends with the meal on the table.
export function beatsFor(s, at = s.at) {
  const r = recipe(s.rid), all = stepsOf(r, s.picks), st = all[at], beats = SCRIPT[r.id][r.steps.indexOf(st)](s.picks);
  if (at === all.length - 1) beats.push(hit("card", 1, r.portions > 1 ? "Tea is ready. Take the recipe card." : "Tea is ready. Take the recipe card.", {}, { set: "served" }));
  let set = "", tray = []; // a beat keeps the picture and the things out from the one before, until it says otherwise
  return beats.map((b) => { if (b.set && b.set !== set) { set = b.set; tray = []; } tray = b.tray ?? tray; const now = { ...b, no: b.no ?? {}, off: b.off ?? {}, set, tray, say: words(b.say, s.picks), src: b.src ? st.source : "" }; if (b.do === "carry") tray = tray.filter((id) => id !== b.item); return now; });
}
const words = (t, picks) => cap(fill(t, picks));
// How the kitchen looks at a movement: every change before it, in order. So going back is just looking earlier.
export function worldAt(s, at, n) {
  const w = {};
  for (let i = 0; i <= at; i++) beatsFor(s, i).forEach((b, k) => { if (i < at || k <= n) Object.assign(w, b.start); if (i < at || k < n) Object.assign(w, b.end); });
  return w;
}
const KIND = { tin: "tin of", bowl: "bowl of", pan: "pan of", sieve: "drained", board: "chopped", toast: "warm" };
const THING = { spud: "potato", tap: "tap", mw: "microwave", plus: "add 1 minute", go: "start", lever: "toaster lever", dial: "hob dial", food: "food on the board", dish: "bowl for tonight", card: "recipe card", foil: "kitchen foil", tub: "tub", clock: "clock", cloth: "oven cloth", lid: "tub lid" };
export const nameOf = (id) => { const [k, f] = id.split(":"); return f ? `${KIND[k]} ${SAY[f] ?? f}` : THING[id] ?? SAY[id] ?? id; };

// ---------- Things to hold, 24 x 24 ----------
const HOLD = {
  kettle: ({ r }) => { r(6, 6, 12, 14, "#6D8DA0"); r(7, 6, 3, 13, "#8FB3C4"); r(16, 7, 2, 13, "#4F7083"); r(8, 4, 8, 2, "#4a5a5e"); r(11, 2, 2, 2, "#4a5a5e"); r(3, 8, 3, 3, "#6D8DA0"); r(18, 7, 3, 1, "#4a5a5e"); r(20, 7, 1, 9, "#4a5a5e"); r(5, 20, 14, 1, "#3c484b"); },
  knife: ({ r }) => { for (let k = 0; k < 12; k++) r(2 + k, 15 - k, 4, 2, k % 5 ? "#e6ebeb" : "#ffffff"); for (let k = 0; k < 7; k++) r(14 + k, 5 - k + 2 * 0, 4, 3, "#4a3a32"); r(3, 16, 2, 1, "#aab3b3"); },
  fork: ({ r }) => { r(7, 2, 2, 7, "#dfe5e5"); r(11, 2, 2, 7, "#dfe5e5"); r(15, 2, 2, 7, "#dfe5e5"); r(7, 8, 10, 3, "#c2cbcc"); r(11, 11, 2, 11, "#c2cbcc"); r(11, 14, 1, 8, "#eef2f2"); },
  spoon: ({ r, ell }) => { ell(7, 6, 4, 4, "#a57444"); ell(7, 6, 2, 2, "#8a5e35"); for (let k = 0; k < 12; k++) r(10 + k, 9 + k, 2, 2, k % 4 ? "#b98755" : "#a57444"); },
  plate: ({ ell }) => { ell(12, 14, 10, 5, "#c9d3d4"); ell(12, 12, 10, 5, "#f6f2e8"); ell(12, 12, 7, 3, "#e3ddcc"); },
  lid: ({ r }) => { r(2, 11, 20, 5, "#4f7f86"); r(2, 11, 20, 2, "#9cc3c8"); r(7, 9, 10, 2, "#6c9da3"); },
  cloth: ({ r }) => { r(4, 4, 16, 16, "#c9826a"); for (let k = 5; k < 20; k += 5) { r(4, k, 16, 1, "#f0dcc8"); r(k, 4, 1, 16, "#f0dcc8"); } r(4, 18, 16, 2, "#a86350"); },
  foil: ({ r, ell }) => { r(4, 9, 15, 7, "#c9d0d1"); r(4, 9, 15, 2, "#f1f5f5"); ell(19, 12, 2, 3, "#8b9496"); r(6, 13, 3, 1, "#aab3b4"); r(12, 12, 4, 1, "#aab3b4"); r(4, 16, 8, 4, "#dfe5e5"); },
  spud: ({ r, ell }) => { ell(12, 13, 9, 6, "#a67a46"); ell(12, 12, 9, 6, "#c69a62"); ell(9, 9, 4, 2, "#dcb581"); [[6, 13], [12, 15], [16, 10]].forEach(([x, y]) => r(x, y, 2, 1, "#8c6235")); },
  sieve: ({ r, ell }) => { ell(9, 11, 8, 2, "#c3cbcc"); for (let k = 0; k < 6; k++) r(2 + k, 12 + k, 15 - k * 2, 1, k % 2 ? "#99a3a4" : "#dfe5e5"); r(17, 11, 6, 2, "#4a5557"); },
  clock: ({ r, ell }) => { ell(12, 12, 10, 10, "#5D7867"); ell(12, 12, 8, 8, "#F0EADB"); r(12, 6, 1, 6, "#4a3a32"); r(12, 12, 5, 1, "#4a3a32"); [[12, 4], [12, 19], [4, 12], [19, 12]].forEach(([x, y]) => r(x, y, 1, 1, "#8a6340")); },
  tub: ({ r }) => { r(3, 9, 18, 11, "#d7e4e3"); r(5, 12, 14, 7, "#cf8a55"); r(3, 9, 18, 1, "#f4fafa"); r(5, 11, 1, 8, "#f4fafa"); },
  bag: ({ r }) => { r(8, 2, 2, 6, "#8a6340"); r(14, 2, 2, 6, "#8a6340"); r(8, 2, 8, 1, "#8a6340"); r(4, 8, 16, 13, "#7F9C88"); r(4, 8, 16, 2, "#5D7867"); r(5, 10, 2, 10, "#9db7a5"); r(18, 10, 2, 11, "#5D7867"); },
  leaflet: ({ r, ell }) => { r(4, 3, 16, 18, "#F0EADB"); r(4, 3, 16, 4, "#C9826A"); ell(9, 12, 2, 2, "#C0523F"); ell(14, 12, 2, 2, "#C0523F"); for (let k = 0; k < 5; k++) r(7 + k, 13 + k, 10 - k * 2, 1, "#C0523F"); },
  till: ({ r }) => { r(3, 10, 18, 11, "#6D8DA0"); r(3, 10, 18, 2, "#8FB3C4"); r(5, 3, 14, 7, "#33393b"); r(7, 5, 10, 3, "#8fd0a5"); for (let i = 0; i < 6; i++) r(6 + (i % 3) * 4, 13 + (i > 2 ? 3 : 0), 3, 2, "#F0EADB"); r(3, 19, 18, 2, "#4F7083"); },
  purse: ({ r, ell }) => { ell(12, 14, 9, 7, "#A86350"); ell(12, 13, 9, 6, "#B8705A"); r(4, 8, 17, 2, "#D9B36A"); r(10, 6, 4, 2, "#D9B36A"); },
};
const mound = (p, f, x, y, rx, ry) => p.food(f, x, y, rx, ry);
const FULL = { // a thing with food in it
  tin: (p, f) => { p.r(6, 6, 12, 14, "#B5BCBD"); p.r(6, 8, 12, 10, { beans: "#3f7d78", toms: "#a8483a", kidney: "#8a6a9a", tuna: "#44708c" }[f] ?? "#8f9a8d"); p.r(8, 10, 7, 6, "#F0EADB"); p.r(10, 12, 3, 2, FOOD[f]); p.ell(12, 6, 5, 1, shade(FOOD[f], 0.9)); for (let k = 0; k < 4; k++) p.r(16 + k, 4 - k, 3, 1, "#d5dada"); },
  bowl: (p, f) => { p.ell(12, 11, 9, 2, "#e9e2d2"); mound(p, f, 12, 10, 7, 2); for (let k = 0; k < 8; k++) p.r(3 + k, 12 + k, 19 - k * 2, 1, k < 2 ? "#6f93a0" : "#5f7f8c"); p.r(5, 14, 2, 3, "#9dbac4"); },
  pan: (p, f) => { p.r(16, 12, 7, 2, "#4a3a32"); p.ell(9, 11, 8, 3, "#cfd6d7"); mound(p, f, 9, 11, 6, 2); for (let k = 0; k < 6; k++) p.r(1 + (k > 3 ? 1 : 0), 13 + k, 17 - (k > 3 ? 2 : 0), 1, "#7b8688"); },
  sieve: (p, f) => { HOLD.sieve(p); mound(p, f, 9, 9, 7, 2); },
  board: (p, f) => { p.r(1, 13, 22, 6, "#A97D50"); p.r(1, 12, 22, 5, "#CDA576"); mound(p, f, 11, 10, 8, 3); },
  toast: (p, f) => (f === "wraps" ? (p.ell(12, 13, 9, 5, "#c9a36a"), p.ell(12, 12, 9, 5, "#ead3a2"), p.r(9, 10, 3, 1, "#b87f45"), p.r(14, 13, 2, 1, "#b87f45")) : (p.r(4, 5, 16, 15, "#a9672f"), p.r(5, 4, 14, 15, "#c98a48"), p.r(6, 6, 12, 11, "#e0ac66"))),
  meal: (p, f) => ({ "beans-toast": () => { HOLD.plate(p); p.r(6, 8, 11, 6, "#c98a48"); mound(p, "beans", 12, 10, 5, 2); }, jacket: () => { HOLD.plate(p); p.ell(12, 11, 8, 4, "#a67a46"); p.ell(12, 10, 5, 2, "#f3e3b4"); mound(p, "beans", 12, 9, 4, 1); p.r(9, 8, 2, 1, "#f3d27a"); p.r(14, 8, 2, 1, "#f3d27a"); }, "bean-rice": () => { FULL.bowl(p, "rice"); mound(p, "toms", 11, 8, 5, 2); mound(p, "kidney", 14, 8, 2, 1); } })[f]() };
const held = (id) => { const [k, f] = id.split(":"); return f ? picture(`h-${id}`, 24, 24, (p) => FULL[k](p, f)) : HOLD[id] ? picture(`h-${id}`, 24, 24, HOLD[id]) : sprite(id); };

// ---------- Close-ups. cx is the middle, 0 is where things stand, up is minus. ----------
const between = (a, b, k) => { const n = (h, i) => parseInt(h.slice(i, i + 2), 16); return `#${[1, 3, 5].map((i) => Math.round(n(a, i) + (n(b, i) - n(a, i)) * k).toString(16).padStart(2, "0")).join("")}`; };
// Food in a round thing, seen from above: side by side until it is stirred (mix), and it goes round with the spoon (turn).
function medley({ r }, ids, cx, cy, rx, ry, { mix = 1, turn = 0, soft = 0 } = {}) {
  rx = Math.round(rx); if (!ids?.length || rx < 2) return;
  const n = ids.length, cos = Math.cos(turn), sin = Math.sin(turn), col = ids.map((id) => { const c = id === "onion" ? between(FOOD.onion, "#c98f45", soft) : FOOD[id] ?? "#b9a98a"; return [0.72, 0.9, 1.08, 1.3].map((f) => shade(c, f)); });
  for (let y = -ry; y <= ry; y++) { const half = Math.floor(rx * Math.sqrt(1 - (y * y) / ((ry + 0.4) ** 2))); for (let x = -half; x <= half; x += 2) { const yy = (y * rx) / ry, u = Math.round((x * cos + yy * sin) / 2), v = Math.round((yy * cos - x * sin) / 4), side = Math.min(n - 1, Math.max(0, Math.floor(((u * 2 + rx) / (2 * rx + 1)) * n)));
    const i = noise(u + 3, v * 2 + 7) < mix ? Math.floor(noise(u * 5, v * 3) * n) : side; r(cx + x, cy + y, 2, 1, col[i][Math.floor(noise(u * 2 + 1, v * 7 + 2) * 4)]); } }
}
const slab = ({ r }) => { r(-54, -12, 108, 12, "#A97D50"); r(-54, -16, 108, 12, "#CDA576"); r(-54, -16, 108, 1, "#DDBB90"); for (let i = 0; i < 8; i++) r(-48 + i * 13, -13 + (i * 5) % 8, 9, 1, "#C2966A"); };
const spoonIn = ({ r, ell }, x, y, a) => { const px = x + Math.cos(a) * 17, py = y + Math.sin(a) * 4; ell(Math.round(px), Math.round(py), 4, 2, "#a57444"); for (let k = 0; k < 30; k++) r(px + k * 0.55, py - k, 3, 1, k % 7 ? "#b98755" : "#a57444"); };
const roundBowl = (p, x, y, rx, col = "#6D8DA0") => { const { r, ell } = p, h = Math.round(rx * 0.72); for (let k = 0; k < h; k++) { const e = Math.round(rx * Math.sqrt(1 - (k / (h + 3)) ** 2)); r(x - e, y + k, e * 2 + 1, 1, shade(col, k < 3 ? 1.2 : k > h - 5 ? 0.74 : 1)); } r(x - rx + 7, y + 7, 3, Math.round(h / 3), shade(col, 1.45)); ell(x, y, rx, Math.round(rx / 4), "#efe8d8"); ell(x, y, rx - 2, Math.round(rx / 4) - 1, "#bfb191"); };
const bigTin = (p, w, x) => { const { r, ell } = p, id = w.tin, lid = w.lid ?? 0, col = { beans: "#3f7d78", toms: "#a8483a", kidney: "#8a6a9a", tuna: "#44708c" }[id] ?? "#8f9a8d", h = id === "tuna" ? 20 : 34;
  r(x - 15, -h - 2, 31, h, "#B5BCBD"); r(x - 15, -h + 3, 31, h - 9, col); r(x - 13, -h + 3, 4, h - 9, shade(col, 1.3)); r(x + 10, -h + 3, 6, h - 9, shade(col, 0.75)); ell(x, -h + 9 + Math.round(h / 4), 8, Math.round(h / 5), "#F0EADB"); medley(p, [id], x, -h + 9 + Math.round(h / 4), 6, Math.max(2, Math.round(h / 8))); ell(x, -3, 15, 2, "#8b9394"); r(x - 15, -6, 31, 2, "#d5dada");
  ell(x, -h - 2, 15, 4, "#e4e9e9"); ell(x, -h - 2, 13, 3, "#6c7577"); if ((w.left ?? 1) > 0.2) medley(p, [id], x, -h - 2, 12, 2);
  if (lid < 0.98) { const up = Math.round(lid * 9); ell(x + Math.round(lid * 9), -h - 3 - up, 14 - Math.round(lid * 3), 3 + Math.round(lid * 4), "#aab3b3"); ell(x + Math.round(lid * 9), -h - 3 - up, 11 - Math.round(lid * 3), 2 + Math.round(lid * 3), "#d5dada"); r(x - 4 + Math.round(lid * 9), -h - 5 - up, 9, 2, "#7d8586"); r(x - 2 + Math.round(lid * 9), -h - 5 - up, 5, 1, "#eef2f2"); }
  return h; };
const tubBox = (p, x, w, foods, amount, lidOn = 0) => { const { r } = p, h = 22; r(x, -h + 2, w, h - 2, "#8fb0b3"); r(x, -h, w, h - 2, "#d9e8e8"); const f = Math.round((h - 8) * amount); if (f > 0) for (let y = 0; y < f; y++) for (let k = 0; k < w - 6; k += 2) { const id = foods[Math.floor(noise(k * 3, y * 5 + 1) * foods.length)]; r(x + 3 + k, -5 - y, 2, 1, shade(FOOD[id] ?? "#c9672f", [0.75, 0.92, 1.1, 1.3][Math.floor(noise(k + 2, y * 3) * 4)])); } r(x + 2, -h + 3, 2, h - 8, "#ffffff"); if (lidOn > 0) { const y = -h - 4 - Math.round((1 - lidOn) * 16); r(x - 3, y, w + 6, 5, "#4f7f86"); r(x - 3, y, w + 6, 1, "#9cc3c8"); r(x + 8, y - 2, w - 16, 2, "#6c9da3"); } };
const potato = (p, w, x, y, rx = 30, ry = 14) => { const { r, ell } = p, skin = between("#c0915a", "#a8743c", w.hot ?? 0); ell(x, y + 2, rx, ry, shade(skin, 0.72)); ell(x, y, rx, ry, skin); ell(x - 6, y - 5, Math.round(rx * 0.6), Math.round(ry * 0.35), shade(skin, 1.18));
  if ((w.washed ?? 1) < 0.95) for (let i = 0; i < 22 * (1 - (w.washed ?? 1)); i++) r(x - rx * 0.7 + noise(i, 5) * rx * 1.4, y - ry * 0.6 + noise(5, i) * ry * 1.2, 4, 2, "#6b4a2c");
  [[-20, -4], [-10, 5], [-6, -7], [4, 0], [12, -6], [15, 5]].slice(0, Math.round((w.prick ?? 0) * 6)).forEach(([a, b]) => [0, 3, 6].forEach((d) => r(x + a + d, y + b, 1, 2, "#5c3d20"))); };
const SETS = {
  board: (g, w) => { const { r, ell, c } = g; slab(g); const id = w.food, peel = w.peel ?? 0, chop = w.chop ?? 0, carrot = id === "carrots", x0 = carrot ? -14 : -4, x1 = carrot ? 46 : 32, cut = Math.round(x0 + (x1 - x0) * chop), jig = g.shake("food");
    for (let i = 0; i < Math.round(34 * chop); i++) { const x = -48 + noise(i, 6) * 40, y = -15 + noise(6, i) * 9 - noise(i, i) * 5, col = shade(carrot ? "#ee9a48" : "#efe3c4", 0.8 + noise(i, 3) * 0.45); r(x, y + 1, 5, 2, shade(carrot ? "#cf7628" : "#cdb98a", 0.9)); r(x, y, 5, 2, col); }
    if (peel > 0) for (let i = 0; i < Math.round(9 * peel); i++) { const x = 34 + noise(i, 8) * 16; r(x, -12 + noise(8, i) * 8, 6, 1, carrot ? "#b5651f" : "#b9742f"); r(x + 1, -13 + noise(8, i) * 8, 3, 1, carrot ? "#d98a43" : "#d6954a"); }
    const whole = (raw) => { if (carrot) { for (let k = 0; k < 60; k++) { const h = Math.min(6, 2 + Math.floor(k / 9)); r(x0 + k, -24 - h, 1, h * 2, raw ? (k % 13 === 5 ? "#a95a1b" : "#cf7628") : k % 17 === 8 ? "#e08a35" : "#f0a052"); r(x0 + k, -24 - h, 1, 2, raw ? "#e08a35" : "#ffc27e"); } r(46, -31, 7, 3, "#6d8f45"); r(46, -27, 9, 3, "#8aa95a"); r(46, -22, 6, 2, "#6d8f45"); }
      else { ell(14, -29, 18, 14, raw ? "#a9672a" : "#cbb98d"); ell(13, -30, 17, 13, raw ? "#d08e42" : "#efe6cc"); [-9, -3, 4, 10].forEach((x, i) => { for (let y = -11; y < 11; y++) r(13 + x + (Math.abs(y) > 7 ? -Math.sign(x) * 2 : 0), -30 + y, 1, 1, raw ? "#a9672a" : i % 2 ? "#d9c9a0" : "#dccfae"); }); r(4, -38, 4, 9, raw ? "#ecc083" : "#fffaf0"); r(11, -47, 5, 6, raw ? "#c78c4a" : "#e4d9b8"); } };
    c.save(); c.beginPath(); c.rect(cut + jig, -60, 80, 60); c.clip(); c.translate(jig, 0); whole(true); c.beginPath(); c.rect(-60, -60, 160, 13 + Math.round(34 * peel)); c.clip(); whole(false); c.restore();
    if (w.knife) { const dip = g.hit > 0 ? 6 : 0, x = Math.min(cut, x1 - 2); r(x - 3, -46 + dip, 6, 34, "#e6ebeb"); r(x + 2, -46 + dip, 1, 34, "#aab3b3"); r(x - 3, -46 + dip, 1, 34, "#ffffff"); r(x - 4, -64 + dip, 8, 19, "#4a3a32"); r(x - 3, -63 + dip, 1, 17, "#7a6354"); r(x - 1, -58 + dip, 2, 2, "#c2cbcc"); r(x - 1, -51 + dip, 2, 2, "#c2cbcc"); }
    g.spot("food", -10, -52, 60, 46); },
  hob: (g, w) => { const { r, ell } = g, on = Math.round(w.hob ?? 0), full = w.full ?? 0, wet = w.water ?? 0;
    r(-54, -20, 108, 20, "#33393b"); r(-54, -22, 108, 2, "#5b6567"); r(-54, -1, 108, 1, "#20262a"); r(-34, -23, 68, 2, ["#4a5255", "#8a4326", "#cf5c2f", "#ff8a45"][on]); if (on) { g.c.globalAlpha = 0.25; r(-36, -25, 72, 2, "#ff8a45"); g.c.globalAlpha = 1; }
    for (let i = 0; i < 3; i++) r(12 + i * 6, -12, 4, 4, i < on ? "#ff9a55" : "#59666a"); ell(42, -10, 8, 8, "#20262a"); ell(42, -10, 7, 7, "#D7DCDC"); ell(42, -10, 4, 4, "#B5BCBD"); const a = -Math.PI / 2 + (w.hob ?? 0) * 0.95; for (let k = 2; k < 7; k++) r(42 + Math.cos(a) * k, -10 + Math.sin(a) * k, 2, 2, "#A63B35");
    const jig = g.shake("pan"); r(36 + jig, -44, 20, 4, "#4a3a32"); r(36 + jig, -44, 20, 1, "#7a6354"); for (let k = 0; k < 26; k++) { const e = k > 21 ? 37 - (k - 21) * 2 : 37; r(-e + jig, -49 + k, e * 2 + 1, 1, k > 22 ? "#59666a" : "#939C9E"); } r(-31 + jig, -38, 4, 12, "#c2cbcc"); r(26 + jig, -38, 6, 13, "#7b8688");
    ell(jig, -49, 38, 11, "#D7DCDC"); ell(jig, -49, 35, 9, "#59666a"); if (wet > 0.05) { ell(jig, -48, Math.round(34 * Math.min(1, 0.4 + wet)), 8, "#9cc3cf"); ell(-8 + jig, -51, 12, 2, "#c5dee6"); } if (w.wet) ell(jig, -47, 32, 7, "#6b7678");
    if (full) { const turn = (w.spin ?? 0) * Math.PI * 2; if (wet > 0.4) g.c.globalAlpha = 0.55 + full * 0.4; medley(g, w.pan, jig, -48, 33 * Math.min(1, 0.35 + full * 0.62), Math.round(3 + 5 * full), { mix: w.mix ?? 1, turn, soft: w.soft ?? 0 }); g.c.globalAlpha = 1; }
    if (on && (wet || full)) for (let i = 0; i < 4 + on * 4; i++) { const k = (g.t + i * 3) % 9; if (k < 5) ell(-26 + Math.round(noise(i, Math.floor((g.t + i * 3) / 9)) * 52), -53 + Math.round(noise(i, 8) * 9), k > 2 ? 2 : 1, 1, wet ? "#eaf6f8" : shade(FOOD[w.pan?.[0]] ?? "#c9672f", 1.4)); }
    if (w.spoon) spoonIn(g, jig, -48, (w.spin ?? 0) * Math.PI * 2 + 0.6); if (on && (wet || full)) g.steam(0, -58, g.t, 4);
    g.spot("pan", -40, -64, 78, 44); g.spot("dial", 30, -22, 24, 22); },
  sink: (g, w) => { const { r, ell } = g; r(-56, -12, 112, 12, "#7f8a8b"); r(-56, -15, 112, 4, "#cfd6d6"); r(-48, -10, 96, 10, "#5f6b6d"); r(-52, -62, 5, 48, "#c7cfcf"); r(-52, -62, 1, 48, "#f0f4f4"); r(-52, -64, 34, 5, "#c7cfcf"); r(-52, -64, 34, 1, "#f0f4f4"); r(-22, -60, 6, 7, "#aab3b3");
    if (w.sieve) { for (let k = 0; k < 20; k++) { const e = Math.round(34 * Math.sqrt(1 - (k / 22) ** 2)); r(4 - e, -34 + k, e * 2, 1, "#9ba5a6"); if (k % 2) for (let x = -e + 2; x < e - 1; x += 3) r(4 + x, -34 + k, 1, 1, "#e7eded"); } r(36, -36, 20, 4, "#4a5557"); ell(4, -34, 35, 7, "#D7DCDC"); ell(4, -34, 32, 6, "#7f8a8b"); medley(g, w.sieve, 4, -35, 29 * g.q(1), 5); if (w.sieve.length && g.busy) for (let i = 0; i < 7; i++) r(-18 + i * 7, -14 + ((g.t * 2 + i * 4) % 12), 1, 4, "#a8d0db"); if (w.sieve.length) g.steam(4, -42, g.t, 4); g.spot("sieve", -32, -56, 76, 42); }
    else { if (g.busy || w.washed) { potato(g, w, -4, -26, 26, 11); if (g.busy) { for (let k = 0; k < 24; k++) r(-21 + (k % 3 === g.t % 3 ? 1 : 0), -53 + k, 5, 1, k % 4 === g.t % 4 ? "#e4f3f6" : "#a8d0db"); } } g.spot("tap", -54, -66, 90, 56); } },
  open: (g, w, s) => { const solo = s.rid === "bean-rice", tx = solo ? 0 : -32, h = g.away?.startsWith("tin") ? 34 : bigTin(g, w, tx); g.spot(`tin:${w.tin}`, tx - 22, -h - 14, 44, h + 12); if (solo) return; roundBowl(g, 24, -30, 30); medley(g, w.bowl, 24, -30, 27 * (w.full ?? 0), 6); if (w.cover) { const y = -36 - Math.round((1 - w.cover) * 18); g.ell(26, y, 28, 5, "#c9d3d4"); g.ell(26, y - 2, 28, 5, "#f6f2e8"); g.ell(26, y - 2, 18, 3, "#e3ddcc"); } g.spot("bowl", -8, -46, 62, 44); },
  bowl: (g, w) => { roundBowl(g, 0, -44, 46); medley(g, w.bowl, 0, -45, 42, 9, { turn: (w.spin ?? 0) * Math.PI * 2 }); if (w.spoon) spoonIn(g, 0, -45, (w.spin ?? 0) * Math.PI * 2 + 0.6); g.steam(0, -56, g.t, w.look ? 6 : 3); g.spot("bowl", -48, -66, 96, 62); },
  mw: (g, w) => { const { r, ell } = g, open = w.door > 0.5, run = g.run; r(-58, -4, 116, 4, "#8c9290"); r(-58, -70, 116, 66, "#dcdfd9"); r(-58, -70, 116, 2, "#f6f7f3"); r(-58, -6, 116, 2, "#a9b0ac"); r(-53, -64, 78, 54, "#39423f"); r(-50, -61, 72, 48, open || run ? "#d99f4c" : "#6d5a3f"); r(-50, -61, 72, 10, open || run ? "#f0c878" : "#80694a"); r(-50, -22, 72, 9, open || run ? "#a9743a" : "#57462f"); ell(-14, -19, 28, 3, "#f7e9c2");
    const sway = run ? [0, 1, 2, 1][g.t % 4] : 0; if (w.inside === "spud") potato(g, { ...w, washed: 1 }, -14 + sway, -31, 19, 9); if (w.inside === "bowl") { roundBowl(g, -14 + sway, -36, 20); medley(g, w.bowl, -14 + sway, -36, 17, 3); }
    if (w.turned && open) for (let i = 0; i < 3; i++) r(-26 + i * 9, -44, 5, 1, "#fff6dc");
    if (open) { r(-61, -68, 7, 62, "#c3c8c2"); r(-61, -68, 2, 62, "#f1f3ef"); r(-59, -40, 2, 14, "#8c9290"); } else { g.c.globalAlpha = 0.16; for (let i = 0; i < 40; i++) r(-46 + i, -58 + i, 12, 1, "#ffffff"); g.c.globalAlpha = 1; r(20, -52, 3, 30, "#c3c8c2"); }
    r(29, -65, 26, 13, "#27302e"); r(29, -48, 26, 18, "#8c9290"); r(29, -49, 26, 17, "#f1f3ef"); r(29, -26, 26, 18, "#4B6354"); r(29, -27, 26, 17, "#6f9a7f"); for (let k = 0; k < 9; k++) r(39 + Math.floor(k < 5 ? 0 : 0), -23 + k, 1 + (k < 5 ? k : 8 - k) * 2, 1, "#ffffff"); const m = w.mins ?? 0, sec = Math.round((m * 60) / 5) * 5; g.tag(`${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`, 42, -58, "lcd"); g.tag("+1", 42, -40, "key");
    if (w.hot && !run && open) g.steam(-14, -46, g.t, 3); g.spot("mw", -58, -70, 84, 64); g.spot("plus", 27, -51, 30, 21); g.spot("go", 27, -29, 30, 22); },
  toaster: (g, w) => { const { r } = g, col = between(w.bread === "wraps" ? "#efdcae" : "#f0d3a0", w.bread === "wraps" ? "#d2a55f" : "#c98a48", w.brown ?? 0), done = (w.brown ?? 0) > 0.97, y = w.slot ? (w.down && !done ? 20 : done ? -4 : 6) - Math.round((1 - w.slot) * 26) : null;
    if (y !== null) [-26, 4].forEach((x) => { r(x, -72 + y, 24, 34, shade(col, 0.68)); r(x + 1, -73 + y, 22, 34, shade(col, 0.85)); r(x + 3, -70 + y, 18, 30, col); for (let i = 0; i < 9; i++) r(x + 5 + noise(i, x) * 13, -68 + y + noise(x, i) * 14, 2, 1, shade(col, 0.88)); });
    r(-40, -40, 80, 38, "#A86350"); r(-40, -44, 80, 38, "#B8705A"); r(-40, -44, 80, 3, "#C9826A"); r(-36, -38, 5, 26, "#C9826A"); r(-30, -44, 60, 3, "#57291e"); if (w.down && !done) r(-28, -44, 56, 1, "#ff8a45"); const ly = w.down && !done ? -18 : -34; r(40, -36, 2, 24, "#57291e"); r(39, ly, 11, 6, "#3a3432"); r(39, ly, 11, 1, "#7a6a60"); r(24, -20, 8, 8, "#f0dcc8"); r(-34, -2, 9, 2, "#4a2a22"); r(25, -2, 9, 2, "#4a2a22"); if (done) g.steam(0, -78, g.t, 3);
    g.spot("toaster", -42, -74, 74, 70); g.spot("lever", 34, -44, 22, 38); },
  plate: (g, w, s) => { const { r, ell, c } = g, jacket = s.rid === "jacket"; mat(g); if (!jacket) { if (!w.laid) { ell(0, -13, 28, 10, "#b9c4c4"); ell(0, -15, 28, 10, "#f6f2e8"); ell(0, -15, 21, 7, "#e6dfcd"); } else c.drawImage(dish(s.rid, w.filled > 0.3 ? s.picks : { ...s.picks, beans: null }), -30, -36); }
    else if ((w.split ?? 0) < 0.9) { ell(0, -13, 28, 10, "#b9c4c4"); ell(0, -15, 28, 10, "#f6f2e8"); potato(g, { hot: 1, prick: 1 }, 0, -20, 19, 9); const k = Math.round((w.cut ?? 0) * 12); r(-k, -23, k * 2, 1, "#5c3d20"); for (let i = -Math.round(k / 3); i <= k / 3; i++) r(i, -23 + i, 1, 1, "#5c3d20"); if (w.split) { ell(0, -23, Math.round(12 * w.split), Math.round(4 * w.split), "#f3e3b4"); } }
    else { c.drawImage(dish(s.rid, w.cheese > 0.95 ? s.picks : { ...s.picks, beans: w.filled > 0.3 ? s.picks.beans : null, cheese: null }), -30, -36); if (w.cheese > 0 && w.cheese <= 0.95) for (let i = 0; i < 16 * w.cheese; i++) r(-8 + noise(i, 3) * 15, -27 + noise(3, i) * 6, 3, 1, i % 3 ? "#f3d27a" : "#dba93f"); if (w.grate && !(w.cheese > 0.95)) { r(14, -62 + g.hit * 3, 10, 26, "#c2cbcc"); for (let k = 0; k < 11; k++) r(15 + (k % 2) * 4, -60 + k * 2 + g.hit * 3, 3, 1, "#8b9394"); c.drawImage(sprite("cheese"), 20, -62 + g.hit * 5); } }
    if (w.filled || w.split) g.steam(0, -36, g.t, 3); g.spot("plate", -36, -46, 72, 42); },
  spud: (g, w) => { slab(g); const jig = g.shake("spud"); potato(g, w, jig, -26, 34, 15); if (w.fork) fork(g, 4, -58 - (g.hit > 0 ? 0 : 7)); if (w.poke) { g.r(8, -70, 6, 40, "#e6ebeb"); g.r(8, -70, 1, 40, "#ffffff"); g.r(7, -86, 8, 18, "#4a3a32"); g.steam(-8, -44, g.t, 3); } g.spot("spud", -36, -46, 72, 38); },
  dishup: (g, w) => { roundBowl(g, -28, -26, 27); medley(g, w.all, -28, -27, 24 * (w.one ?? 0), 6); if (w.one > 0.9) g.steam(-28, -36, g.t, 3); tubBox(g, 8, 48, w.all, w.two ?? 0); if (w.two > 0.5 && !(w.cool > 0.6)) g.steam(32, -26, g.t, 3); g.spot("dish", -56, -42, 56, 40); g.spot("tub", 4, -38, 54, 38); },
  fridge: (g, w) => { const { r } = g, open = w.fridge > 0.5; r(4, -92, 54, 92, "#9fb0ae"); r(5, -91, 52, 88, open ? "#eef4f3" : "#7F9C88"); if (open) { r(8, -88, 46, 82, "#cfe3e6"); r(8, -88, 46, 12, "#e8f5f6"); [-62, -36].forEach((y) => { r(8, y, 46, 2, "#9fbcc2"); r(8, y, 46, 1, "#ffffff"); }); r(13, -80, 8, 18, "#f7f7f2"); r(13, -80, 8, 5, "#5f86a0"); r(26, -70, 12, 8, "#d9a77c"); g.c.drawImage(sprite("carrots"), 12, -30); r(0, -92, 5, 92, "#4B6354"); r(-1, -92, 1, 92, "#94AE9C"); } else { r(5, -91, 52, 2, "#94AE9C"); r(5, -58, 52, 1, "#4B6354"); r(10, -80, 3, 16, "#D7DCDC"); r(10, -52, 3, 20, "#D7DCDC"); r(5, -4, 52, 2, "#4B6354"); }
    if (w.stored) { g.c.save(); g.c.translate(0, -37); tubBox(g, 26, 26, w.tub, 1, 1); g.c.restore(); } else if (g.away !== "tub") tubBox(g, -54, 46, w.tub ?? [], w.two ?? 0, w.lidOn ?? 0); g.spot("tub", -58, -40, 54, 40); g.spot("fridge", 4, -92, 54, 92); },
  served: (g, w, s) => { mat(g); g.c.drawImage(dish(s.rid, s.picks), -40, -38); g.steam(-10, -42, g.t, 4); const { r } = g; r(28, -44 + g.shake("card"), 26, 34, "#A97D50"); r(29, -45, 24, 33, "#F0EADB"); r(29, -45, 24, 4, "#C0523F"); g.c.drawImage(held(`meal:${s.rid}`), 29, -40); for (let k = 0; k < 3; k++) r(33, -18 + k * 2, 16, 1, "#c4bba7"); g.spot("card", 26, -48, 30, 40); },
};
const mat = ({ r }) => { r(-58, -30, 116, 29, "#6f8f93"); r(-58, -30, 116, 1, "#9db7ba"); for (let x = -54; x < 56; x += 8) r(x, -28, 1, 25, "#7d9ca0"); r(-50, -26, 2, 20, "#D7DCDC"); r(-52, -28, 6, 6, "#D7DCDC"); r(-51, -28, 1, 4, "#6f8f93"); r(-48, -28, 1, 4, "#6f8f93"); };
const fork = ({ r }, x, y) => { [0, 4, 8].forEach((k) => r(x + k, y + 28, 2, 12, "#dfe5e5")); r(x, y + 25, 10, 4, "#c2cbcc"); r(x + 4, y - 4, 2, 30, "#c2cbcc"); r(x + 3, y - 10, 4, 20, "#aab3b3"); r(x + 3, y - 10, 1, 20, "#eef2f2"); };

// ---------- The cupboard and the shop ----------
const SHORT = { "beans-toast": "Beans on toast", jacket: "Jacket potato", "bean-rice": "Tomato rice" };
const WAY = [["microwave", "microwave", "Microwave only"], ["pan", "onepan", "One pan"], ["clock", "ten", "Ready in 10 minutes"], ["kettle", "easy", "Not up to much cooking"]];
// The shop's shelves: every food in the price list, with the ones that swap for each other side by side.
export const SHELVES = ["bread", "wraps", "beans", "tuna", "rice", "pasta", "toms", "veg", "kidney", "lentils", "onion", "carrots", "spuds", "cheese", "eggs", "mince", "noodles", "soy", "stock"];
const swapsNow = (s, id) => recipe(s.rid).ingredients.find((l) => choices(l).some(([c]) => c === id));
// Take a food off the shelf. If it swaps for something on the list, it takes its place first. Returns [line to show, did it go in].
export function take(s, id) {
  const l = swapsNow(s, id), name = SAY[id];
  if (id === s.out && !s.have.includes(id)) { const other = l && choices(l).map(([c]) => c).find((c) => c && c !== id); return [other ? `No ${name} today. Try the ${SAY[other]}.` : `No ${name} today.`, false]; }
  if (!l) return ["Not in this recipe. Leave it for now.", false];
  if (s.basket.includes(id)) return [`You've got the ${name}.`, false];
  const before = structuredClone({ picks: s.picks, basket: s.basket });
  if (s.picks[l.id] !== id) act(s, "swap", `${l.id}:${id}`);
  if (s.have.includes(id)) return [`You have ${name} at home.`, s.picks[l.id] === id];
  if (s.picks[l.id] === id && (s.basket.includes(id) || (act(s, "add", id), s.basket.includes(id)))) return [`${cap(name)}, ${gbp(priceOf(s, id))}. ${gbp(s.pot - spent(s))} left.`, true];
  Object.assign(s, before);
  return [`${gbp(spent(s) - (s.basket.includes(s.picks[l.id]) ? PRICE[s.picks[l.id]] : 0) + PRICE[id] - s.pot)} too much. ${cheaper(s, l, id)}`, false];
}
const cheaper = (s, l, id) => { const c = choices(l).map(([x]) => x).filter((x) => x && x !== id && x !== s.out && PRICE[x] < PRICE[id])[0]; return c ? `Try the ${SAY[c]}.` : choices(l).some(([x]) => !x) ? "You can leave it out." : "Put something back."; };

function cupboardScene(g, s, u) {
  const { r, c } = g, { W, H, top } = g, wide = W > H * 1.25, foods = u.foods, y0 = top + 2, front = H - 16, back = front - 50;
  const cw = wide ? Math.min(150, Math.round(W * 0.46)) : W - 10, cx = wide ? 12 : 5, rows = Math.max(1, Math.min(wide ? 3 : 4, Math.floor((back - y0 - (wide ? 8 : 48)) / 29))), ch = rows * 29 + 6, cy = y0;
  // Food closes up when there is a lot of it, never nearer than a finger's width.
  // shortcut: what still does not fit is only counted on a sign (over 6 foods on a 360px phone; the word version lists all). Add shelf arrows if cupboards grow.
  const cols = Math.max(Math.floor((cw - 10) / 26), Math.min(Math.ceil(foods.length / rows), Math.floor((cw - 34) / g.finger) + 1)), gapX = Math.min(26, (cw - 34) / Math.max(1, cols - 1)), over = foods.length - cols * rows;
  g.front(back, front);
  r(cx - 2, cy - 2, cw + 4, ch + 4, "#8a6340"); r(cx, cy, cw, ch, "#5e4530"); for (let k = 0; k < rows; k++) { r(cx, cy + 26 + k * 29, cw, 4, "#C2966A"); r(cx, cy + 26 + k * 29, cw, 1, "#DDBB90"); }
  const d = u.doors; foods.slice(0, cols * rows).forEach((id, i) => { if (s.sel.includes(id) || d < 0.5) return; const x = Math.round(cx + 6 + (i % cols) * gapX), y = cy + 2 + Math.floor(i / cols) * 29; g.item(id, x, y); g.spot(id, x + (25 - Math.min(25, gapX)) / 2, y, Math.min(25, gapX), 26); });
  if (over > 0 && d > 0.5) g.tag(`and ${over} more`, cx + cw - 22, cy + ch - 5, "sign");
  if (!foods.length && d > 0.5) g.tag("Empty today", cx + cw / 2, cy + 14, "sign");
  const dw = Math.round((cw / 2) * (1 - d * 0.88)); [[cx, 1], [cx + cw - dw, 0]].forEach(([x, left]) => { r(x, cy - 1, dw, ch + 2, "#C2966A"); r(x + 1, cy, Math.max(1, dw - 2), 1, "#DDBB90"); if (dw > 14) { r(x + 4, cy + 4, dw - 8, ch - 8, "#A97D50"); r(x + 5, cy + 5, dw - 10, ch - 10, "#CDA576"); r(left ? x + dw - 5 : x + 3, cy + ch / 2 - 5, 2, 10, "#4c3826"); } else r(x + (left ? dw - 1 : 0), cy, 1, ch, "#8a6340"); });
  if (d < 0.5) return g.spot("doors", cx, cy, cw, ch);
  // The meal cards, on a line of string.
  const n = u.cards.length, mx = wide ? cx + cw + 12 : 5, mw = wide ? W - mx - 8 : W - 10, gap = Math.min(Math.max(46, g.finger * 2.5), mw / n), my = wide ? y0 + 8 : cy + ch + 5; r(mx, my, mw, 1, "#8a6340");
  u.cards.forEach((id, i) => { const x = Math.round(mx + (mw - gap * n) / 2 + gap * i + (gap - 34) / 2), lift = u.card === id ? -3 : 0, dim = !u.fits(id), y = my + 2 + lift; r(x + 15, y - 2, 4, 5, "#D9B36A"); r(x, y + 1, 34, 32, "#8a7a5f"); r(x, y, 34, 32, dim ? "#cfc8b8" : "#F7F3E8"); r(x, y, 34, 2, u.lit(id) ? "#C0523F" : dim ? "#b9b1a0" : "#C9B98F"); if (dim) c.globalAlpha = 0.45; g.item(`meal:${id}`, x + 5, y + 1); c.globalAlpha = 1; g.tag(SHORT[id] ?? "Free food", x + 17, y + 28, "card"); g.spot(`meal:${id}`, x - 2, y - 2, 38, 36); });
  WAY.forEach(([id, way], i) => { const step = Math.min(34, (W - 12) / 4), x = Math.round((wide ? W - step * 4 - 8 : (W - step * 4) / 2) + step * i + (step - 24) / 2), y = back - 14; if (s.way === way) { r(x - 1, y + 25, 26, 2, "#D9B36A"); } g.item(id, x, y); g.spot(id, x - 1, y - 1, 26, 26); });
  const y = front - 26; g.item("leaflet", 6, y); g.spot("leaflet", 4, y, 26, 26); g.item("bag", W - 30, y); g.spot("bag", W - 32, y, 28, 26);
  const m = s.sel.length, step = Math.min(24, (W - 92) / Math.max(m, 1)); s.sel.forEach((id, i) => { const x = Math.round(W / 2 - (step * m) / 2 + step * i + (step - 24) / 2); g.item(id, x, y); g.spot(id, x, y, Math.max(16, Math.min(24, step)), 25); });
}
const shopFit = (g) => { const cols = Math.floor((g.W - 6) / 31), rows = Math.max(1, Math.min(3, Math.floor((g.H - g.top - 76) / 41))); return { cols, rows, per: cols * rows, pages: Math.ceil(SHELVES.length / (cols * rows)) }; };
function shopScene(g, s, u) {
  const { r, ell, c, W, H, top } = g, { cols, rows, per, pages } = shopFit(g), need = toBuy(s), y0 = top, gap = (W - 6) / cols; u.page = Math.min(u.page, pages - 1);
  r(0, 0, W, H, "#e6ddca"); r(0, 0, W, 5, "#4f7f78"); r(0, 5, W, 1, "#3b635d");
  for (let k = 0; k < rows; k++) { const y = y0 + k * 41; r(0, y, W, 28, "#cbb996"); r(0, y, W, 3, "#b3a07c"); r(0, y + 27, W, 13, "#8a6a48"); r(0, y + 27, W, 1, "#b48b60"); r(0, y + 39, W, 2, "#6e5136"); }
  SHELVES.slice(u.page * per, (u.page + 1) * per).forEach((id, i) => { const x = Math.round(3 + (i % cols) * gap + (gap - 24) / 2), y = y0 + 3 + Math.floor(i / cols) * 41, gone = id === s.out && !s.have.includes(id), mine = s.basket.includes(id);
    if (!gone) { c.globalAlpha = 0.45; c.drawImage(sprite(id), x + 5, y - 2); c.globalAlpha = 1; } if (!gone && !mine) g.item(id, x, y); if (mine) { c.globalAlpha = 0.3; ell(x + 12, y + 22, 9, 1, "#4b331c"); c.globalAlpha = 1; } g.tag(gone ? "Sold out" : gbp(PRICE[id]), x + 12, y + 30, gone ? "gone" : need.includes(id) && !mine ? "want" : "price"); g.spot(id, 3 + (i % cols) * gap, y - 2, gap, 40); });
  // The list: what this meal needs. A tick means it is at home or in the basket.
  const ly = y0 + rows * 41 + 1, lines = recipe(s.rid).ingredients, lw = Math.min(W - 40, lines.length * 24 + 6), lx = Math.round((W - lw) / 2); r(lx, ly + 1, lw, 24, "#c4bba7"); r(lx, ly, lw, 24, "#F7F3E8"); r(lx, ly, lw, 1, "#ffffff");
  lines.forEach((l, i) => { const id = s.picks[l.id], x = lx + 4 + i * ((lw - 6) / lines.length), ok = id && (s.have.includes(id) || s.basket.includes(id)); if (!id) c.globalAlpha = 0.3; c.drawImage(sprite(id ?? l.id), Math.round(x), ly); c.globalAlpha = 1; if (!id) r(x + 2, ly + 12, 20, 2, "#A63B35"); if (ok) { [[14, 17], [15, 18], [16, 19], [17, 18], [18, 17], [19, 16], [20, 15]].forEach(([a, b]) => { r(x + a, ly + b, 2, 3, "#205B61"); }); } g.spot(`list:${l.id}`, x, ly, (lw - 6) / lines.length, 25); });
  [["left", 2, u.page > 0], ["right", W - 18, u.page < pages - 1]].forEach(([id, x, on]) => { if (!on) return; r(x, ly + 3, 16, 18, "#4f7f78"); r(x, ly + 3, 16, 1, "#7db3ab"); for (let k = 0; k < 5; k++) r(id === "right" ? x + 5 + k : x + 10 - k, ly + 7 + k, 2, 10 - k * 2, "#ffffff"); g.spot(id, x - 1, ly, 18, 24); });
  // The counter: basket on the left, till on the right.
  const by = H - 6; r(0, ly + 27, W, H - ly - 27, "#C2966A"); r(0, ly + 27, W, 2, "#DDBB90"); r(0, H - 6, W, 6, "#A97D50"); const bw = Math.min(66, W - 58), bx = 6 + g.shake("basket"), items = u.rung ? s.basket.slice(u.rung) : s.basket, bs = Math.min(20, (bw - 10) / Math.max(1, items.length));
  r(bx + 6, by - 46, 2, 20, "#4a5557"); r(bx + bw - 8, by - 46, 2, 20, "#4a5557"); r(bx + 6, by - 46, bw - 12, 2, "#4a5557"); r(bx + bw / 2 - 12, by - 47, 24, 4, "#2f6a64"); r(bx + 1, by - 25, bw - 2, 5, "#2d4f4b");
  items.forEach((id, i) => { const x = Math.round(bx + bw / 2 - (bs * items.length) / 2 + bs * i + (bs - 24) / 2); g.item(id, x, by - 40, `in:${id}`); }); r(bx, by - 24, bw, 3, "#3f8078"); r(bx, by - 24, bw, 1, "#7db3ab"); for (let k = 0; k < 20; k++) { const q = Math.floor(k / 5); r(bx + 1 + q, by - 21 + k, bw - 2 - q * 2, 1, k % 6 === 5 ? "#3f8078" : "#79a9a1"); } for (let x = 8; x < bw - 4; x += 10) r(bx + x, by - 21, 2, 20, "#3f8078");
  g.spot("basket", bx, by - 24, bw, 26); items.forEach((id, i) => { const x = bx + bw / 2 - (bs * items.length) / 2 + bs * i; g.spot(`in:${id}`, x, by - 42, Math.max(15, bs), 19); });
  const tx = W - 46; r(tx, by - 24, 40, 24, "#6D8DA0"); r(tx, by - 24, 40, 2, "#8FB3C4"); r(tx + 34, by - 22, 6, 22, "#4F7083"); r(tx + 4, by - 38, 32, 15, "#33393b"); for (let i = 0; i < 8; i++) r(tx + 5 + (i % 4) * 7, by - 18 + (i > 3 ? 6 : 0), 5, 4, "#F0EADB"); g.tag(gbp(s.pot - (u.rung ? s.basket.slice(0, u.rung).reduce((t, id) => t + priceOf(s, id), 0) : spent(s))), tx + 20, by - 31, "lcd");
  if (u.rung) { const h = 6 + u.rung * 6; r(tx + 12, by - 40 - h, 16, h, "#ffffff"); for (let k = 0; k < u.rung * 2; k++) r(tx + 14, by - 42 - k * 3, 8 + (k % 2) * 4, 1, "#9aa3a5"); } g.spot("till", tx - 2, by - 40, 44, 40);
}

// ---------- The hands ----------
// Fills host. s is the same state the word version uses, so either can carry on from the other.
export function openHands(host, s, { light, calm, more, onWords, onBack, onStage, been = false }) {
  host.innerHTML = `<div class="kt-play" data-light="${light}"><canvas aria-hidden="true"></canvas><div class="kt-things"></div><div class="kt-hud"><button type="button" class="kt-key" data-h="back">${icon("back")}</button><span class="kt-label">${icon("pencil")}Practice</span><button type="button" class="kt-key" data-h="words" aria-label="Play with words instead">Words</button><button type="button" class="kt-key kt-i" data-h="more" aria-label="More about this">i</button></div><p class="kt-say" aria-hidden="true"><span></span></p><p class="kt-sr" role="status"></p><button type="button" class="kt-offer" hidden></button></div>`;
  const el = host.firstElementChild, $ = (q) => el.querySelector(q), canvas = $("canvas"), ctx = canvas.getContext("2d"), layer = $(".kt-things"), line = $(".kt-say span"), status = $("[role=status]"), offer = $(".kt-offer");
  let W = 0, H = 0, S = 1, top = 0, spots = new Map(), tags = [], back = null, view = null, warm = null, raf = 0, until = 0, idle = 0, dead = false, timers = new Set();
  let beats = [], bi = 0, w = {}, from = {}, q = 0, goal = 0, speed = 0, hits = 0, busy = false, hold = "", drag = null, press = null, point = "", shake = { id: "", at: 0 }, hitAt = 0, bits = [], flying = null;
  const u = { doors: been ? 1 : 0, foods: [], cards: [], card: "", page: 0, rung: 0, fits: () => true, lit: () => false };
  const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); if (!dead) fn(); }, calm() ? Math.min(ms, 60) : ms); timers.add(id); };
  const beat = () => (s.stage === "cook" ? beats[bi] : null);

  // ----- Drawing. Only while something moves; then it rests. -----
  const p = pen(ctx), g = Object.assign(p, {
    spot(id, x, y, a, b) { spots.set(id, { x: x + g.ox, y: y + g.oy, w: a, h: b }); }, tag(text, x, y, cls) { tags.push({ text, x: x + g.ox, y: y + g.oy, cls }); }, shake: (id) => (shake.id === id && performance.now() - shake.at < 320 && !calm() ? [0, 2, -2, 2, -1, 1, 0][Math.floor((performance.now() - shake.at) / 50)] ?? 0 : 0),
    item(id, x, y, key = id) { if (flying?.id === key || (hold === key && drag) || (busy && beat()?.item === key)) return; ctx.globalAlpha *= 0.25; p.ell(x + 12, y + 22, 9, 1, "#3c2a1e"); ctx.globalAlpha = ctx.globalAlpha > 0.2 ? 1 : ctx.globalAlpha * 4; ctx.drawImage(held(id), Math.round(x + g.shake(key)), Math.round(y - (hold === key ? 5 : press?.id === key ? 2 : 0))); }, q: (d) => (beat()?.do === "carry" && busy ? Math.min(1, q) : d),
    front(a, b) { worktop(p, W, a, b); for (let x = 0; x < W; x += 34) { p.r(x, b + 3, 33, H - b, "#5D7867"); p.r(x + 2, b + 5, 29, H - b, "#7F9C88"); p.r(x + 2, b + 5, 29, 1, "#94AE9C"); p.r(x + 13, b + 8, 7, 1, "#4B6354"); } }, ox: 0, oy: 0 });
  function paint(now) {
    if (!W) return;
    spots = new Map(); tags = []; Object.assign(g, { W, H, top, finger: 45 / S, t: calm() ? 6 : Math.floor(now / 110), hit: now - hitAt < 110 && !calm() ? 1 : 0, busy, run: busy && !!beat()?.run, away: busy ? beat()?.item : "" }); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
    if (s.stage === "shop") shopScene(g, s, u);
    else { ctx.drawImage(s.stage === "cook" ? view : back, 0, 0); if (s.stage === "cupboard") cupboardScene(g, s, u); else cookScene(); }
    const things = s.stage === "cook" ? beat().tray : [];
    if (things.length) { const n = things.length, gap = Math.min(38, (W - 8) / n), y = tray(); things.forEach((id, i) => { const x = Math.round(W / 2 - (gap * n) / 2 + gap * i + (gap - 24) / 2); if (!spots.has(id)) { g.item(id, x, y); g.spot(id, x - 4, y - 3, 32, 30); } }); }
    bits.forEach((b) => p.r(b.x, b.y, b.s, b.s > 2 ? 2 : b.s, b.col));
    const b0 = beat(), over0 = busy && !flying && b0?.pour && over(b0.to); if (over0) { ctx.save(); ctx.imageSmoothingEnabled = false; ctx.translate(Math.round(over0.x + 20), Math.round(over0.y - 8)); ctx.rotate(-1.9); ctx.drawImage(held(b0.item), -12, -12); ctx.restore(); } // tipped up over the pan
    if (flying) ctx.drawImage(held(flying.id.replace(/^in:/, "")), Math.round(flying.x), Math.round(flying.y)); else if (hold && drag) ctx.drawImage(held(hold.replace(/^in:/, "")), Math.round(drag.x - 12), Math.round(drag.y - 16));
    ctx.globalCompositeOperation = "multiply"; ctx.fillStyle = TINT[light]; ctx.fillRect(0, 0, W, H); if (warm) { ctx.globalCompositeOperation = "soft-light"; ctx.drawImage(warm, 0, 0); } ctx.globalCompositeOperation = "source-over";
    const at = point && spots.get(point); if (at && !busy) { const x = Math.round(at.x + at.w / 2), y = Math.round(Math.max(6, at.y - (s.stage === "shop" ? 1 : 9) + (calm() ? 0 : Math.abs((Math.floor(now / 120) % 6) - 3)))); for (let k = 0; k < 7; k++) p.r(x - 7 + k, y + k, 15 - k * 2, 1, "#4a3a32"); for (let k = 0; k < 5; k++) p.r(x - 5 + k, y + 1 + k, 11 - k * 2, 1, "#FFD98A"); }
  }
  const tray = () => H - 32 - Math.round(Math.max(0, H - top - 146) * 0.42), stand = () => tray() - 9;
  function cookScene() { const b = beat(), y = stand(); g.front(y - 24, Math.min(H - 6, tray() + 28)); ctx.save(); g.ox = Math.round(W / 2); g.oy = y; ctx.translate(g.ox, g.oy); ctx.globalAlpha = 0.22; p.ell(0, 0, 56, 2, "#3c2a1e"); ctx.globalAlpha = 1; SETS[b.set](g, w, s); ctx.restore(); g.ox = g.oy = 0; }
  function loop(now) {
    raf = 0; if (dead) return;
    const dt = Math.min(50, now - (loop.was || now)); loop.was = now;
    if (q !== goal) { const b = beat(); q = speed && !calm() ? Math.min(goal, q + dt / speed) : goal; if (b) blend(b); if (q === goal && busy && goal === 1) ended(); }
    bits = bits.filter((b) => { b.x += (b.vx * dt) / 100; b.y += (b.vy * dt) / 100; b.vy += (b.g * dt) / 100; return (b.life -= dt) > 0; });
    if (flying) { flying.k = calm() ? 1 : Math.min(1, flying.k + dt / flying.ms); const e = 1 - (1 - flying.k) ** 3; flying.x = flying.x0 + (flying.x1 - flying.x0) * e; flying.y = flying.y0 + (flying.y1 - flying.y0) * e - Math.sin(flying.k * Math.PI) * 10; if (flying.k === 1) { const f = flying; flying = null; f.then(); } }
    if (u.want !== undefined && u.doors !== u.want) u.doors = calm() ? u.want : Math.min(1, u.doors + dt / 300);
    if (dead) return; // the last movement may have handed over to the recipe card
    paint(now); place(); wake();
  }
  const wake = () => { if (!raf && !dead && (q !== goal || bits.length || flying || drag || (u.want !== undefined && u.doors !== u.want) || (!calm() && performance.now() < until))) raf = requestAnimationFrame(loop); if (!raf) loop.was = 0; };
  const go = (ms = 400) => { until = Math.max(until, performance.now() + ms); if (!raf) raf = requestAnimationFrame(loop); };
  const blend = (b) => { for (const [k, v] of Object.entries(b.end)) if (typeof v === "number") w[k] = (Number(from[k]) || 0) + (v - (Number(from[k]) || 0)) * q; };
  // The real buttons sit over the things in the picture, so touch, keys and screen readers all use the same ones.
  const label = (id) => { const [k, f] = id.split(":"), gone = f === undefined && s.stage === "shop" && id === s.out && !s.have.includes(id);
    if (k === "meal") return `${recipe(f).name}: meal card`; if (k === "list") return `On the list: ${s.picks[f] ? SAY[s.picks[f]] : `no ${SAY[f]}`}`; if (k === "in") return `Put back ${SAY[f]}`;
    const fixed = { doors: "Open the cupboard doors", bag: "Shopping bag: go to the shop", leaflet: "Leaflet: help with food", basket: "Basket", till: "Pay at the till", left: "Walk left", right: "Walk right" }[id]; if (fixed) return fixed;
    if (s.stage === "cupboard") { const way = WAY.find(([x]) => x === id); return way ? way[2] : `${cap(SAY[id])}${s.sel.includes(id) ? ", on the side" : ""}`; } if (s.stage === "shop") return `${cap(SAY[id])}, ${gone ? "sold out" : gbp(PRICE[id])}`; return cap(nameOf(id)); };
  function place() { // where things are, without making new buttons
    for (const b of layer.querySelectorAll("button")) { const at = spots.get(b.dataset.s); if (!at) continue; const a = Math.max(44, at.w * S), h = Math.max(44, at.h * S), x = Math.max(0, Math.min(W * S - a, (at.x + at.w / 2) * S - a / 2)), y = Math.max(0, Math.min(H * S - h, (at.y + at.h / 2) * S - h / 2)), css = `left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;width:${a.toFixed(1)}px;height:${h.toFixed(1)}px`; if (b.style.cssText !== css && b.was !== css) { b.was = css; b.style.cssText = css; } }
    const now = layer.querySelectorAll("span"); tags.forEach((t, i) => { const e = now[i]; if (e) { if (e.textContent !== t.text) e.textContent = t.text; if (e.className !== `kt-t ${t.cls}`) e.className = `kt-t ${t.cls}`; const css = `left:${(t.x * S).toFixed(1)}px;top:${(t.y * S).toFixed(1)}px`; if (e.was !== css) { e.was = css; e.style.cssText = css; } } });
  }
  function sync(focus) {
    const on = document.activeElement, had = layer.contains(on) ? on.dataset.s : ""; paint(performance.now());
    const old = new Map([...layer.querySelectorAll("button")].map((b) => [b.dataset.s, b])); for (const [id, b] of old) if (!spots.has(id)) b.remove();
    let prev = null; for (const id of spots.keys()) { let b = old.get(id); if (!b) { b = Object.assign(document.createElement("button"), { type: "button" }); b.dataset.s = id; } b.setAttribute("aria-label", label(id)); if (hold === id) b.setAttribute("aria-pressed", "true"); else b.removeAttribute("aria-pressed"); if (prev ? prev.nextSibling !== b : layer.firstChild !== b) layer.insertBefore(b, prev ? prev.nextSibling : layer.firstChild); prev = b; }
    const spans = [...layer.querySelectorAll("span")]; while (spans.length > tags.length) spans.pop().remove(); while (spans.length < tags.length) { const e = document.createElement("span"); e.setAttribute("aria-hidden", "true"); layer.append(e); spans.push(e); }
    place(); $('[data-h="back"]').setAttribute("aria-label", { cupboard: "Back to the flat", shop: "Back to the cupboard" }[s.stage] ?? "Back one step");
    const want = [focus, had].find((id) => id && spots.has(id)); if (want) layer.querySelector(`[data-s="${CSS.escape(want)}"]`).focus({ preventScroll: true }); else if (had || focus) layer.querySelector("button")?.focus({ preventScroll: true });
  }
  function tell(t, heard = "") { line.textContent = t; status.textContent = ""; status.textContent = `${heard} ${t}`.trim(); clearTimeout(idle); point = ""; idle = setTimeout(() => { if (!dead) { point = help(); go(3000); } }, 5000); }
  // What to do next, shown by an arrow after a wrong try or a wait.
  const help = () => { const b = beat(); if (b) return b.do === "carry" ? (hold ? b.to : b.item) : b.on ?? ""; if (s.stage === "cupboard") return u.want ? (u.card ? "bag" : "") : "doors"; const left = toBuy(s).filter((id) => !s.basket.includes(id)); if (!left.length) return "till"; const id = spots.has(left[0]) ? left[0] : "right"; return spots.has(id) ? id : "left"; };
  const no = (id, t) => { shake = { id, at: performance.now() }; tell(t); point = help(); hold = ""; drag = null; go(3000); sync(id); };
  const sprinkle = (kind, id, n = 14) => { if (calm()) return; const at = spots.get(id); if (!at) return; const col = kind === "water" ? "#a8d0db" : FOOD[kind] ?? "#efe3c4", x = at.x + at.w / 2, y = at.y; for (let i = 0; i < n; i++) bits.push({ x: x - 8 + Math.random() * 16, y: y - 14 + Math.random() * 10, vx: (Math.random() - 0.5) * 3, vy: 1 + Math.random() * 2, g: 2.4, life: 260 + Math.random() * 260, s: Math.random() > 0.5 ? 3 : 2, col: shade(col, 0.8 + Math.random() * 0.5) }); };
  const burst = (id, col, n = 7) => { if (calm()) return; const at = spots.get(id); if (!at) return; for (let i = 0; i < n; i++) bits.push({ x: at.x + at.w / 2, y: at.y + at.h / 2, vx: (Math.random() - 0.5) * 12, vy: -4 - Math.random() * 4, g: 2.6, life: 380, s: 2, col: shade(col, 0.85 + Math.random() * 0.4) }); };
  const fly = (id, a, b, then, ms = 240) => { if (!a || !b) return then(); flying = { id, x0: a.x, y0: a.y, x: a.x, y: a.y, x1: b.x, y1: b.y, k: 0, ms, then }; go(ms); };
  const over = (id) => { const b = spots.get(id); return b && { x: b.x + b.w / 2 - 12, y: b.y - 6 }; }, box = (id) => { const b = spots.get(id); return drag ? { x: drag.x - 12, y: drag.y - 16 } : b && { x: b.x + b.w / 2 - 12, y: b.y }; };

  // ----- Cooking -----
  function step(n = 0, heard = "") { // start at movement n of the step we are on
    beats = beatsFor(s); bi = Math.min(n, beats.length - 1); w = worldAt(s, s.at, bi); ready(heard);
  }
  function ready(heard = "") {
    const b = beat(); from = { ...w }; q = goal = hits = 0; busy = false; hold = ""; drag = null; tell(b.say, heard); $('[data-h="more"]').classList.toggle("fact", !!b.src); sync(b.do === "carry" ? b.item : b.on); go(4500);
    if (b.do === "wait") later(() => { if (beat() !== b || busy) return; busy = true; goal = 1; speed = b.src ? 3200 : 2200; instant(b); go(speed + 200); }, 250);
  }
  const instant = (b) => { for (const [k, v] of Object.entries(b.end)) if (typeof v !== "number") w[k] = v; };
  function ended() {
    const b = beat(); busy = false; Object.assign(w, b.end);
    if (bi + 1 < beats.length) { bi++; Object.assign(w, beats[bi].start); return ready(b.do === "wait" ? "Done." : ""); }
    act(s, "step", "0"); act(s, "next"); if (s.stage !== "cook") return onStage(); step();
  }
  function swing(k = 1) { const b = beat(); if (busy || !b.on) return; hits += k; hitAt = performance.now(); instant(b); goal = Math.min(1, hits / b.n); speed = b.do === "round" ? 900 : 500; if (b.do === "hit" && FOOD[w.food] && b.set === "board") burst("food", w.chop || w.knife ? "#efe3c4" : w.food === "carrots" ? "#cf7628" : "#b9742f"); if (b.on === "plate" && w.grate) sprinkle("cheese", "plate", 8); if (goal === 1) busy = true; go(4500); }
  function drop(id) { const b = beat(), a = box(id); hold = ""; drag = null; busy = true; q = goal = 0; fly(id, a, over(b.to), () => { if (b.pour) sprinkle(b.pour, b.to, 26); instant(b); goal = 1; speed = b.slow ?? (b.pour ? 650 : 380); go(4500); }); sync(); }
  function cook(id) {
    const b = beat(); if (busy) return; if (b.do === "wait") return;
    if (b.do !== "carry") return id === b.on ? swing() : no(id, words(b.no[id] ?? b.off[id] ?? "Not that one yet.", s.picks));
    if (hold && id === b.to) return drop(hold);
    if (hold === id) { hold = ""; sync(id); return go(); }
    if (id === b.item) { hold = id; point = b.to; status.textContent = `Holding the ${nameOf(id)}. Put it on the ${nameOf(b.to)}.`; sync(b.to); return go(3000); }
    no(id, words(b.no[id] ?? (id === b.to || hold ? `Pick up the ${nameOf(b.item)} first.` : b.off[id] ?? "Not that one yet."), s.picks));
  }
  function letGo(id, on) { const b = beat(); if (!b || busy) return; if (b.do === "carry" && id === b.item) { if (on === b.to) return drop(id); hold = ""; drag = null; if (on) no(on, words(b.off[on] ?? `That goes on the ${nameOf(b.to)}.`, s.picks)); else sync(id); return go(); }
    if (on) no(id, words(b.no[id] ?? "Not that one yet.", s.picks)); else { hold = ""; drag = null; sync(id); go(); } }

  // ----- The cupboard -----
  function cupboard(first) {
    const inRecipes = new Set(RECIPES.flatMap((r) => r.ingredients.flatMap((l) => choices(l).map(([c]) => c)))); u.foods = s.have.filter((id) => PRICE[id]).sort((a, b) => inRecipes.has(b) - inRecipes.has(a)); u.cards = RECIPES.map((r) => r.id); u.card = "";
    u.fits = (id) => (planFor(s, recipe(id)) || (id === "beans-toast" && nothingFits(s))) && (s.way === "any" || recipe(id).fits.includes(s.way)); u.lit = (id) => s.sel.some((f) => recipe(id).ingredients.some((l) => choices(l).some(([c]) => c === f)));
    if (first) { u.doors = 0; u.want = undefined; tell("Open the cupboard. See what you've got."); } else { u.doors = u.want = 1; tell("Take out some food, or pick a meal card."); } sync("doors"); go();
  }
  const costs = (id) => { const r = recipe(id), w1 = planFor(s, r); if (!w1) return nothingFits(s) && id === "beans-toast" ? "Free food, from the shelf downstairs." : "This costs more than you have today."; return `${SHORT[id]}. ${r.minutes} minutes. ${w1.cost ? `${gbp(w1.cost)} to buy.` : "You have it all."}`; };
  function pick(id) { u.card = u.card === id ? "" : id; hold = u.card && `meal:${id}`; if (u.card) { tell(costs(id)); if (planFor(s, recipe(id)) || nothingFits(s)) point = "bag"; } sync(u.card ? "bag" : `meal:${id}`); go(3000); }
  function leaveWith(id) { const r = recipe(id), free = nothingFits(s) && id === "beans-toast"; if (!free && !planFor(s, r)) { u.card = ""; return no(`meal:${id}`, "This costs more than you have today."); }
    const all = free || !missing(Object.fromEntries(r.ingredients.map((l) => [l.id, l.id])), s.have).length; fly(`meal:${id}`, box(`meal:${id}`), over("bag"), () => { hold = ""; drag = null; act(s, free ? "shelf" : "meal", free ? "" : id); if (all) act(s, "cook"); enter(all ? "You have it all. Let's cook." : ""); }); }
  function cupboardUse(id) {
    if (id === "doors") { u.want = 1; tell("Take out some food, or pick a meal card."); until = performance.now() + 500; go(500); return later(() => { u.doors = 1; sync(u.foods[0] ?? "meal:beans-toast"); }, 330); }
    if (id === "leaflet") { act(s, "help"); return onStage(); }
    if (id === "bag") return u.card ? leaveWith(u.card) : no("bag", "Pick a meal card first.");
    if (id.startsWith("meal:")) return pick(id.slice(5));
    const way = WAY.find(([x]) => x === id); if (way) { act(s, "way", s.way === way[1] ? "any" : way[1]); const fits = RECIPES.filter((r) => u.fits(r.id)).map((r) => SHORT[r.id].toLowerCase()); hold = u.card = ""; shake = { id, at: performance.now() }; tell(s.way === "any" ? "All the meals again." : `${way[2]}: ${fits.length ? list(fits) : "none you can buy today"}.`); sync(id); return go(); }
    const a = box(id); act(s, "sel", id); const out1 = s.sel.includes(id), can = RECIPES.filter((r) => u.lit(r.id) && r.ingredients.some((l) => choices(l).some(([c]) => c === id))).map((r) => SHORT[r.id].toLowerCase()); hold = u.card = ""; drag = null; tell(!out1 ? `${cap(SAY[id])} back in the cupboard.` : can.length ? `${cap(SAY[id])}. Good for ${list(can)}.` : `${cap(SAY[id])}. Keep it for another day.`); sync(id); fly(id, a, spots.get(id) && { x: spots.get(id).x, y: spots.get(id).y }, () => go());
  }

  // ----- The shop -----
  const nextUp = () => toBuy(s).filter((id) => !s.basket.includes(id));
  function shop(heard = "") { u.page = u.rung = 0; const left = nextUp(), out1 = left.find((id) => id === s.out); u.page = Math.max(0, Math.floor(SHELVES.indexOf(left[0] ?? "bread") / shopFit({ W, H, top }).per)); tell(!left.length ? "You have it all. Pay at the till." : out1 ? `No ${SAY[out1]} today. Look beside the gap.` : `Take the ${list(left.map((id) => SAY[id]).slice(0, 3))}.`, heard); sync(left[0] ?? "till"); go(); }
  const walk = (by) => { const { pages } = shopFit(g), n = Math.max(0, Math.min(pages - 1, u.page + by)); if (n === u.page) return; u.page = n; tell(nextUp().length ? `Still to get: ${list(nextUp().map((id) => SAY[id]))}.` : "All in. Now the till."); sync(by > 0 ? (spots.has("right") ? "right" : "left") : "left"); go(); };
  function grab(id) { const a = box(id), [t, went] = take(s, id); hold = ""; drag = null; if (!went) { offerOut(id); return no(id, t); } offer.hidden = true; tell(nextUp().length ? t : `${t.replace(/ £[\d.]+ left\.$/, "")} That's all. Now the till.`, t); const home = s.have.includes(id); if (home) { shake = { id, at: performance.now() }; sync(id); return go(); } fly(id, a, over("basket"), () => { shake = { id: "basket", at: performance.now() }; sync(id); go(); }); sync(id); }
  function offerOut(id) { const l = swapsNow(s, id); offer.hidden = !(l?.optional && s.picks[l.id]); if (!offer.hidden) { offer.textContent = `Leave out the ${SAY[l.id]}`; offer.dataset.v = `${l.id}:`; } }
  function shopUse(id) {
    offer.hidden = true;
    if (id === "left" || id === "right") return walk(id === "left" ? -1 : 1);
    if (id === "till") { const left = nextUp(); if (left.length) return no("till", `Still to get: ${list(left.map((x) => SAY[x]))}.`); return ring(); }
    if (id === "basket") return tell(s.basket.length ? "Tap a food to put it back." : "The basket is empty.");
    if (id.startsWith("in:")) { const f = id.slice(3), a = box(id); act(s, "remove", f); hold = ""; drag = null; u.page = Math.floor(SHELVES.indexOf(f) / shopFit(g).per); tell(`${cap(SAY[f])} back on the shelf. ${gbp(s.pot - spent(s))} left.`); sync(f); return fly(f, a, over(f), () => go()); }
    if (id.startsWith("list:")) { const l = recipe(s.rid).ingredients.find((x) => x.id === id.slice(5)), f = s.picks[l.id]; if (!f) { act(s, "swap", `${l.id}:${l.id}`); tell(`${cap(SAY[l.id])} back on the list.`); return sync(id), go(); } u.page = Math.floor(SHELVES.indexOf(f) / shopFit(g).per); tell(s.have.includes(f) ? `You have ${SAY[f]} at home.` : s.basket.includes(f) ? `The ${SAY[f]}: in the basket.` : `${cap(SAY[f])}, ${gbp(PRICE[f])}. Here it is.`); point = s.have.includes(f) || s.basket.includes(f) ? "" : f; offerOut(l.id); sync(spots.has(f) && point ? f : id); return go(3000); }
    grab(id);
  }
  // The till counts the pot down, one thing at a time.
  function ring() { busy = true; const n = s.basket.length, one = () => { if (u.rung < n && s.stage === "shop") { u.rung++; const id = s.basket[u.rung - 1]; shake = { id: "till", at: performance.now() }; tell(`${cap(SAY[id])}, ${gbp(priceOf(s, id))}.`); sync(); go(); return later(one, 480); } busy = false; act(s, "cook"); enter(n ? `Paid ${gbp(spent(s))}. ${gbp(s.pot - spent(s))} left.` : ""); }; one(); }

  // ----- Any touch, any key -----
  const use = (id) => (busy && s.stage !== "cook" ? undefined : s.stage === "cook" ? cook(id) : s.stage === "shop" ? shopUse(id) : cupboardUse(id));
  function enter(heard = "") { u.want = s.stage === "cupboard" ? u.want : undefined; offer.hidden = true; hold = ""; drag = null; if (s.stage === "cook") { if (s.plain) act(s, "plain", "0"); if (s.at < 0) act(s, "start"); if (s.done) act(s, "back"); step(0, heard); } else if (s.stage === "shop") shop(heard); else cupboard(!heard && !u.doors); }
  function goBack() { offer.hidden = true; if (busy && s.stage === "shop") return; flying = null; busy = false;
    if (s.stage === "cook") { if (bi > 0) return (bi--, (w = worldAt(s, s.at, bi)), ready("Back one step.")); if (s.at > 0) { act(s, "back"); act(s, "back"); return step(99, "Back one step."); } act(s, "back"); act(s, "back"); if (s.shelf || !toBuy(s).length) { act(s, "back"); u.doors = 1; } return enter(); }
    if (s.stage === "shop") { act(s, "back"); u.doors = 1; return cupboard(false); } onBack(); }
  const under = (x, y, skipId) => [...spots].reverse().find(([id, b]) => id !== skipId && x >= b.x - 3 && x <= b.x + b.w + 3 && y >= b.y - 3 && y <= b.y + b.h + 3)?.[0] ?? "";
  const where = (e) => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / S, y: (e.clientY - r.top) / S }; };
  const canLift = (id) => id && !busy && (s.stage === "cook" ? beat().tray.includes(id) || id === beat().item : s.stage === "shop" ? !/^(left|right|till|list:)/.test(id) && (id !== "basket") && !(id === s.out && !s.have.includes(id)) && !s.basket.includes(id) : id.startsWith("meal:") || s.have.includes(id));
  layer.addEventListener("pointerdown", (e) => { if (e.button) return; const at = where(e), id = e.target.closest("[data-s]")?.dataset.s ?? ""; press = { ...at, id, sx: at.x, last: at, run: 0, moved: false }; go(150); });
  layer.addEventListener("pointermove", (e) => {
    if (!press) return; const at = where(e), b = beat();
    if (!press.moved && Math.hypot(at.x - press.x, at.y - press.y) * S < 8) return;
    if (!press.moved) { press.moved = true; layer.setPointerCapture(e.pointerId); if (canLift(press.id)) { hold = press.id; drag = at; if (hold.startsWith("meal:")) { u.card = hold.slice(5); tell(costs(u.card)); } sync(); } }
    if (drag) { drag = at; return go(100); }
    if (!b || busy) return;
    const o = spots.get(b.on), inside = o && at.x > o.x - 4 && at.x < o.x + o.w + 4 && at.y > o.y - 8 && at.y < o.y + o.h + 8;
    if (b.do === "round" && o) { const cx = o.x + o.w / 2, cy = o.y + o.h / 2, a = Math.atan2((at.y - cy) * 1.6, at.x - cx), was = Math.atan2((press.last.y - cy) * 1.6, press.last.x - cx); let d = Math.abs(a - was); if (d > Math.PI) d = Math.PI * 2 - d; if (inside || d < 1) { press.did = true; swing(d / Math.PI); } }
    if (b.do === "hit" && inside) { press.run += Math.hypot(at.x - press.last.x, at.y - press.last.y); if (press.run > Math.max(14, o.w * 0.5)) { press.run = 0; press.did = true; swing(); } }
    press.last = at;
  });
  // The click that follows a press must not count twice, or land on the next screen.
  const eat = (e) => { if (e.detail) { e.stopPropagation(); e.preventDefault(); } }, letClicks = () => { removeEventListener("click", eat, true); removeEventListener("pointerdown", letClicks, true); };
  const eatClick = () => { addEventListener("click", eat, true); addEventListener("pointerdown", letClicks, true); setTimeout(letClicks, 500); };
  // A press is used when it is let go, so a slow or shaky one still counts: browsers send no click after a long press.
  const lift = (e) => { const was = press; press = null; if (!was) return; eatClick();
    const near = e.type === "pointerup" && Math.hypot(where(e).x - was.x, where(e).y - was.y) * S < 24;
    if (was.id && near && !was.did) { if (drag) { hold = ""; drag = null; if (s.stage === "cupboard") u.card = ""; } return use(was.id); }
    if (!was.moved) return;
    if (!drag) { if (s.stage === "shop" && Math.abs(where(e).x - was.sx) * S > 50) walk(where(e).x < was.sx ? 1 : -1); return go(); }
    const at = where(e), id = hold, on = e.type === "pointercancel" ? "" : under(at.x, at.y, id);
    if (s.stage === "cook") letGo(id, on); else if (s.stage === "shop") { if (id.startsWith("in:") ? on !== "basket" && !on.startsWith("in:") : on === "basket" || on.startsWith("in:") || at.y > spots.get("basket").y - 14) id.startsWith("in:") ? shopUse(id) : grab(id); else { hold = ""; drag = null; sync(id); } }
    else if (id.startsWith("meal:")) { if (on === "bag") leaveWith(id.slice(5)); else { drag = null; sync("bag"); } } else { const out1 = s.sel.includes(id), low = at.y > spots.get("bag").y - 20; if (low !== out1) cupboardUse(id); else { hold = ""; drag = null; sync(id); } } go(); };
  layer.addEventListener("pointerup", lift); layer.addEventListener("pointercancel", lift);
  layer.addEventListener("contextmenu", (e) => e.preventDefault());
  layer.addEventListener("click", (e) => { const id = e.target.closest("[data-s]")?.dataset.s; if (id) use(id); });
  offer.addEventListener("click", () => { const [l] = offer.dataset.v.split(":"); act(s, "swap", offer.dataset.v); offer.hidden = true; const left = nextUp(); tell(`No ${SAY[l]} this time. ${left.length ? `${cap(list(left.map((id) => SAY[id])))} to get.` : "Now the till."}`); sync(left[0] ?? "till"); go(); });
  el.addEventListener("click", (e) => { const h = e.target.closest("[data-h]")?.dataset.h; if (h === "back") goBack(); if (h === "words") onWords(); if (h === "more") more(s.stage === "cook" ? { step: stepsOf(recipe(s.rid), s.picks)[s.at] } : {}, el); });
  // Arrow keys go to the nearest thing that way. Escape puts down what is held.
  el.addEventListener("pointerdown", () => el.classList.add("touched"), true); // the ring is for keys
  el.addEventListener("keydown", (e) => { el.classList.remove("touched"); if (e.key === "Escape" && hold) { const id = hold; hold = u.card = ""; sync(id); return go(); } const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], at = spots.get(document.activeElement?.dataset?.s); if (!d || !at) return; e.preventDefault();
    const c1 = (b) => [b.x + b.w / 2, b.y + b.h / 2], [x, y] = c1(at), best = [...spots].map(([id, b]) => { const [a, c] = c1(b), along = (a - x) * d[0] + (c - y) * d[1], side = Math.abs((a - x) * d[1]) + Math.abs((c - y) * d[0]); return [id, along > 2 ? along + side * 2 : Infinity]; }).sort((a, b) => a[1] - b[1])[0]; if (best && best[1] < Infinity) layer.querySelector(`[data-s="${CSS.escape(best[0])}"]`)?.focus({ preventScroll: true }); });

  // ----- Fit the screen, in whole screen pixels -----
  function fitScreen() {
    const y = host.parentElement.getBoundingClientRect().top + scrollY; el.style.top = `${Math.max(0, Math.min(y, innerHeight * 0.45))}px`;
    const bw = el.clientWidth, bh = el.clientHeight, dpr = devicePixelRatio || 1; if (!bw || !bh || dead) return;
    S = Math.max(1, Math.floor(Math.min(bw / 119, bh / (bw > bh ? 158 : 178)) * dpr)) / dpr; W = Math.ceil(bw / S); H = Math.ceil(bh / S); canvas.width = W; canvas.height = H; canvas.style.width = `${W * S}px`; canvas.style.height = `${H * S}px`;
    el.style.setProperty("--hud", `${$(".kt-hud").offsetHeight}px`); const sayBox = $(".kt-say"), wideBar = bw > 700; top = Math.min(Math.round(H * 0.4), Math.ceil((wideBar ? 64 : sayBox.offsetTop + parseFloat(getComputedStyle(sayBox).minHeight) + 6) / S));
    back = Object.assign(document.createElement("canvas"), { width: W, height: H }); const b = pen(back.getContext("2d")), line1 = H - 60; wall(b, W, line1, H); view = Object.assign(document.createElement("canvas"), { width: W, height: H }); const v = pen(view.getContext("2d")); v.c.drawImage(back, 0, 0);
    if (W > 190) windowView(v, light, 0, 2, top - 4); else if (stand() - 92 - top > 40) windowView(v, light, 0, 3, top + 2); if (stand() - 92 - top > 40 || W > 260) { const x = W > 260 ? W - 60 : 74, y = W > 260 ? top + 4 : top + 12, n = Math.min(4, Math.floor((W - x - 6) / 11)); v.r(x, y, n * 11 + 2, 2, "#8a6340"); for (let i = 0; i < n; i++) { v.r(x + 5 + i * 11, y + 2, 1, 12, i % 2 ? "#8a6a48" : "#8f9798"); v.ell(x + 5 + i * 11, y + 16, 3, i % 2 ? 4 : 3, i % 2 ? "#a9835a" : "#b9c1c1"); } v.r(x, y + 40, n * 11 + 2, 3, "#A97D50"); v.r(x, y + 40, n * 11 + 2, 1, "#DDBB90"); [["#d9c79c", 9], ["#a9574a", 7], ["#7f9f8f", 11], ["#d8a456", 8]].slice(0, n).forEach(([col, h], i) => { v.r(x + 2 + i * 11, y + 40 - h, 8, h, col); v.r(x + 2 + i * 11, y + 40 - h, 1, h, "#f4ead2"); v.r(x + 2 + i * 11, y + 39 - h, 8, 1, "#6f5336"); }); } // spoons and jars on the wall, when there is room
    [b, v].forEach((x) => sun(x, Math.round(W * 0.35), line1, light));
    warm = null; if (light === "evening") { warm = Object.assign(document.createElement("canvas"), { width: W, height: H }); const c = warm.getContext("2d"); c.fillStyle = "#FFD98A"; [[1.0, 0.3], [0.72, 0.3], [0.46, 0.35]].forEach(([k, a]) => { c.globalAlpha = a; const rx = 92 * k, ry = 96 * k; for (let yy = 0; yy < H; yy++) for (let x = Math.max(0, Math.round(W / 2 - rx)); x < W / 2 + rx; x++) { const d = ((x - W / 2) / rx) ** 2 + ((yy - H * 0.45) / ry) ** 2; if (d < 0.8 || (d < 1 && (x + yy) & 1)) c.fillRect(x, yy, 1, 1); } }); }
    if (beats.length || s.stage !== "cook") { sync(); go(); }
  }
  const watch = new ResizeObserver(fitScreen); watch.observe(el); addEventListener("resize", fitScreen); fitScreen(); enter();
  return { close() { dead = true; cancelAnimationFrame(raf); clearTimeout(idle); timers.forEach(clearTimeout); watch.disconnect(); removeEventListener("resize", fitScreen); host.replaceChildren(); } };
}
