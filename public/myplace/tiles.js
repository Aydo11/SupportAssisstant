// Pictures to tap and days to tap, shared by My real plan and support cards. Original 24 x 24 pixel art in the flat's colours,
// with no words in it. openDays() is the calendar: plain, or with a jar on each day showing what is left.
import { picture, pieceEl, carry, still, clink, change, useCss } from "./coins.js";
import { addDays, daysBetween, isDay } from "./moneyplan.js";

const ENVELOPE = (r) => { r(2, 6, 20, 13, "#f0eadb"); r(2, 6, 20, 1, "#fffaf0"); r(2, 18, 20, 1, "#c4bba7"); for (let i = 0; i < 9; i++) { r(3 + i, 7 + Math.floor(i * 0.8), 1, 1, "#a89f8b"); r(20 - i, 7 + Math.floor(i * 0.8), 1, 1, "#a89f8b"); } };
const COIN = (r, x, y, c = ["#f0d79c", "#d9b36a", "#a57f3d"]) => { r(x + 2, y, 5, 9, c[1]); r(x, y + 2, 9, 5, c[1]); r(x + 1, y + 1, 7, 7, c[1]); r(x + 2, y, 4, 1, c[0]); r(x, y + 2, 1, 4, c[0]); r(x + 1, y + 1, 1, 1, c[0]); r(x + 3, y + 8, 4, 1, c[2]); r(x + 8, y + 3, 1, 4, c[2]); r(x + 7, y + 7, 1, 1, c[2]); r(x + 3, y + 3, 3, 3, c[0]); };
const HEAD = (r, x, y, skin, hair, top, dark) => { r(x + 1, y, 6, 2, hair); r(x, y + 1, 8, 2, hair); r(x + 1, y + 3, 6, 5, skin); r(x + 2, y + 5, 1, 1, "#2a1d18"); r(x + 5, y + 5, 1, 1, "#2a1d18"); r(x + 3, y + 8, 2, 1, skin); r(x - 1, y + 9, 10, 7, top); r(x + 7, y + 10, 2, 6, dark); };
const SHEET = (r) => { r(4, 2, 16, 20, "#fffaf0"); r(18, 3, 2, 19, "#ddd5c3"); r(4, 21, 16, 1, "#c4bba7"); };
const TICKS = (r) => { SHEET(r); for (const [y, c] of [[5, "#5d7867"], [10, "#5d7867"], [15, "#c4bba7"]]) { r(6, y, 3, 3, c); r(11, y + 1, 7, 1, "#8c7f70"); } };
const SUN = (r, x, y) => { r(x + 1, y, 6, 8, "#f2c14e"); r(x, y + 1, 8, 6, "#f2c14e"); r(x + 1, y + 1, 3, 2, "#ffe6a8"); };
const ART = {
  // What money goes on, and what people want to do
  food: (r) => { r(15, 2, 3, 9, "#cda576"); r(16, 3, 1, 7, "#e3c884"); r(5, 4, 4, 7, "#6f9b57"); r(4, 3, 3, 3, "#7bab69"); r(9, 5, 5, 5, "#c0523f"); r(10, 5, 2, 1, "#e08a76"); r(3, 9, 18, 13, "#c79a68"); r(3, 9, 18, 2, "#dcb584"); r(18, 11, 3, 11, "#a97d50"); r(3, 21, 18, 1, "#8e6642"); r(8, 13, 7, 4, "#f0eadb"); },
  cook: (r) => { r(4, 3, 2, 3, "#d7dcdc"); r(10, 1, 2, 4, "#d7dcdc"); r(15, 3, 2, 3, "#d7dcdc"); r(2, 8, 20, 2, "#8b979b"); r(10, 6, 4, 2, "#3d4246"); r(4, 10, 16, 10, "#7b868b"); r(4, 10, 3, 10, "#a9b4b7"); r(17, 10, 3, 10, "#5c666b"); r(1, 11, 3, 3, "#3d4246"); r(20, 11, 3, 3, "#3d4246"); r(5, 20, 14, 1, "#f08a4b"); r(7, 21, 10, 1, "#f2c14e"); },
  bus: (r) => { r(2, 4, 20, 14, "#a5483b"); r(2, 4, 20, 2, "#ddd3bf"); r(2, 16, 20, 2, "#6f3027"); r(4, 7, 4, 5, "#a9c6cd"); r(9, 7, 4, 5, "#a9c6cd"); r(14, 7, 6, 9, "#3b3432"); r(15, 8, 2, 7, "#a9c6cd"); r(18, 8, 1, 7, "#a9c6cd"); r(2, 13, 2, 1, "#fff3c8"); r(5, 17, 5, 5, "#2a2d30"); r(7, 19, 1, 1, "#b5bcbd"); r(15, 17, 5, 5, "#2a2d30"); r(17, 19, 1, 1, "#b5bcbd"); },
  phone: (r) => { r(7, 2, 10, 20, "#33383c"); r(7, 2, 1, 20, "#565d61"); r(8, 4, 8, 15, "#cfe4e6"); r(8, 4, 8, 4, "#8fb3c4"); r(9, 10, 5, 2, "#f0eadb"); r(10, 13, 5, 2, "#5d7867"); r(11, 20, 2, 1, "#939c9e"); },
  soap: (r) => { r(8, 2, 7, 2, "#4f7083"); r(8, 4, 2, 1, "#4f7083"); r(11, 4, 3, 3, "#6d8da0"); r(6, 7, 12, 15, "#8fb3c4"); r(6, 7, 3, 15, "#b9d3dd"); r(16, 7, 2, 15, "#6d8da0"); r(8, 12, 8, 5, "#fffaf0"); r(9, 14, 5, 1, "#8fb3c4"); r(19, 5, 2, 2, "#cfe4e6"); r(20, 9, 1, 1, "#cfe4e6"); },
  family: (r) => { for (let i = 0; i < 10; i++) r(12 - i, 2 + i, 2 * i + 1, 1, i % 3 ? "#b8705a" : "#c9826a"); r(4, 12, 17, 10, "#f0eadb"); r(18, 12, 3, 10, "#ddd5c3"); r(6, 14, 4, 4, "#8fb3c4"); r(8, 14, 1, 4, "#fffaf0"); r(13, 14, 5, 8, "#4f7083"); r(16, 18, 1, 1, "#d9b36a"); r(17, 2, 3, 6, "#a86350"); },
  friends: (r) => { HEAD(r, 13, 4, "#d8a57f", "#7a4a34", "#6d8da0", "#4f7083"); HEAD(r, 3, 6, "#a8714f", "#33251f", "#5d7867", "#4b6354"); },
  hobby: (r) => { r(3, 8, 14, 12, "#cda576"); r(5, 6, 11, 2, "#cda576"); r(5, 20, 9, 1, "#a97d50"); r(16, 10, 2, 8, "#a97d50"); r(5, 10, 3, 3, "#c0523f"); r(10, 8, 3, 3, "#f2c14e"); r(5, 15, 3, 3, "#4f7083"); r(12, 14, 3, 3, "#6f8b78"); for (let i = 0; i < 9; i++) r(20 - i, 3 + i, 2, 2, i > 6 ? "#33251f" : "#8e6642"); },
  music: (r) => { r(3, 7, 18, 13, "#4b6354"); r(3, 7, 18, 2, "#6f8b78"); r(3, 18, 18, 2, "#33443a"); r(5, 11, 6, 6, "#23272b"); r(7, 13, 2, 2, "#8c9698"); r(13, 11, 6, 3, "#f0eadb"); r(15, 11, 1, 3, "#c0523f"); r(13, 16, 2, 2, "#d9b36a"); r(17, 16, 2, 2, "#d9b36a"); for (let i = 0; i < 6; i++) r(15 + i, 6 - i, 1, 2, "#b5bcbd"); },
  gym: (r) => { r(2, 7, 3, 10, "#565d61"); r(5, 5, 3, 14, "#33383c"); r(5, 5, 1, 14, "#7b868b"); r(8, 11, 8, 2, "#b5bcbd"); r(16, 5, 3, 14, "#33383c"); r(16, 5, 1, 14, "#7b868b"); r(19, 7, 3, 10, "#565d61"); },
  book: (r) => { r(2, 5, 20, 15, "#8a5a3c"); r(3, 4, 9, 14, "#fffaf0"); r(12, 4, 9, 14, "#f0eadb"); r(11, 4, 1, 15, "#c4bba7"); for (const y of [7, 10, 13]) { r(5, y, 5, 1, "#c4bba7"); r(14, y, 5, 1, "#c4bba7"); } r(17, 4, 2, 8, "#c0523f"); },
  own: (r) => { SHEET(r); r(6, 6, 9, 1, "#c4bba7"); r(6, 9, 10, 1, "#c4bba7"); for (let i = 0; i < 9; i++) r(19 - i, 8 + i, 3, 2, i > 7 ? "#33251f" : i > 6 ? "#e8d3ae" : i < 2 ? "#c0523f" : "#f2c14e"); },
  thing: (r) => { r(4, 6, 12, 14, "#f0eadb"); r(16, 9, 2, 8, "#f0eadb"); r(18, 11, 2, 4, "#ddd5c3"); r(4, 19, 12, 1, "#c4bba7"); r(15, 12, 2, 2, "#8c7f70"); r(6, 9, 6, 1, "#c4bba7"); r(6, 12, 7, 1, "#c4bba7"); r(6, 15, 5, 1, "#c4bba7"); }, // a plain label: something with their own name
  outside: (r) => { SUN(r, 14, 2); r(10, 14, 3, 7, "#8e6642"); r(4, 6, 13, 9, "#5d8a52"); r(6, 4, 9, 2, "#6f9d5f"); r(5, 7, 5, 3, "#7bab69"); r(12, 12, 5, 3, "#4a6b40"); r(2, 20, 20, 2, "#8fae7a"); },
  tidy: (r) => { r(15, 1, 2, 12, "#c79a68"); r(13, 12, 6, 2, "#8e6642"); r(12, 14, 8, 7, "#e3c884"); r(14, 14, 1, 7, "#c49a4e"); r(17, 14, 1, 7, "#c49a4e"); r(3, 15, 7, 6, "#6d8da0"); r(3, 15, 7, 1, "#8fb3c4"); r(4, 12, 1, 3, "#939c9e"); r(8, 12, 1, 3, "#939c9e"); r(4, 11, 5, 1, "#939c9e"); },
  money: (r) => { r(2, 8, 18, 13, "#a97d50"); r(2, 8, 18, 2, "#cda576"); r(2, 19, 18, 2, "#8e6642"); r(14, 12, 7, 5, "#8e6642"); r(16, 14, 2, 2, "#d9b36a"); r(4, 4, 12, 4, "#86709f"); r(5, 5, 5, 2, "#f6efdf"); },
  date: (r) => { r(4, 4, 16, 17, "#f0eadb"); r(4, 4, 16, 5, "#c0523f"); r(4, 4, 16, 1, "#d9765f"); r(7, 2, 2, 4, "#939c9e"); r(15, 2, 2, 4, "#939c9e"); r(18, 9, 2, 12, "#ddd5c3"); for (let y = 11; y < 20; y += 3) for (let x = 6; x < 18; x += 3) r(x, y, 2, 2, "#c4bba7"); r(12, 14, 2, 2, "#4f7083"); },
  rest: (r) => { r(8, 2, 1, 4, "#d7dcdc"); r(12, 1, 1, 5, "#d7dcdc"); r(4, 8, 13, 11, "#c9826a"); r(4, 8, 3, 11, "#dd9f8a"); r(15, 8, 2, 11, "#a86350"); r(5, 8, 11, 2, "#6f452c"); r(17, 10, 4, 2, "#b8705a"); r(19, 12, 2, 4, "#b8705a"); r(17, 15, 3, 2, "#b8705a"); r(2, 20, 18, 2, "#f0eadb"); },
  sleep: (r) => { r(2, 6, 2, 15, "#8e6642"); r(4, 14, 18, 5, "#6d8da0"); r(4, 14, 18, 1, "#8fb3c4"); r(4, 11, 7, 3, "#fffaf0"); r(20, 13, 2, 8, "#8e6642"); r(4, 19, 18, 1, "#4f7083"); r(14, 3, 6, 6, "#f2dfa4"); r(16, 2, 5, 5, "#3d4569"); },
  form: (r) => { SHEET(r); r(6, 5, 7, 2, "#4f7083"); for (const y of [9, 13, 17]) { r(6, y, 11, 3, "#ddd5c3"); r(7, y + 1, y === 17 ? 3 : 8, 1, "#8c7f70"); } },
  talk: (r) => { r(2, 3, 14, 9, "#8fb3c4"); r(3, 2, 12, 11, "#8fb3c4"); r(4, 13, 3, 3, "#8fb3c4"); r(5, 6, 8, 1, "#fffaf0"); r(5, 9, 5, 1, "#fffaf0"); r(11, 12, 11, 7, "#f4d08a"); r(12, 11, 9, 9, "#f4d08a"); r(17, 20, 3, 2, "#f4d08a"); r(14, 15, 5, 1, "#8e6642"); },
  // What someone can try, or have help with
  list: TICKS,
  alarm: (r) => { r(4, 3, 5, 3, "#a8644f"); r(15, 3, 5, 3, "#a8644f"); r(5, 6, 14, 14, "#c0523f"); r(4, 8, 16, 10, "#c0523f"); r(7, 8, 10, 10, "#fffaf0"); r(11, 9, 2, 5, "#33383c"); r(12, 13, 4, 1, "#33383c"); r(5, 20, 3, 2, "#8a3b30"); r(16, 20, 3, 2, "#8a3b30"); },
  small: (r) => { r(5, 15, 14, 6, "#b8705a"); r(4, 13, 16, 3, "#c9826a"); r(17, 16, 2, 5, "#9c5b40"); r(11, 6, 2, 7, "#4a6b40"); r(6, 6, 5, 3, "#6f9d5f"); r(13, 4, 5, 3, "#7bab69"); },
  together: (r) => { HEAD(r, 3, 4, "#a8714f", "#33251f", "#4f7a68", "#3e6253"); HEAD(r, 13, 4, "#e0b08c", "#8c7f70", "#c9826a", "#a86350"); r(10, 15, 4, 2, "#a8714f"); r(4, 20, 7, 2, "#48566e"); r(14, 20, 7, 2, "#48566e"); },
  jar: (r) => { r(6, 2, 12, 3, "#dfeaea"); r(5, 6, 14, 15, "#cfe0e2"); r(6, 13, 12, 7, "#d9b36a"); r(6, 13, 12, 1, "#f0d79c"); r(7, 16, 4, 1, "#a57f3d"); r(13, 18, 4, 1, "#a57f3d"); r(7, 7, 1, 11, "#fffaf0"); r(5, 21, 14, 1, "#93a8ab"); },
  show: (r) => { r(2, 3, 20, 13, "#4b6354"); r(2, 3, 20, 1, "#6f8b78"); r(4, 5, 16, 9, "#5d7867"); r(6, 7, 6, 1, "#f0eadb"); r(6, 10, 9, 1, "#f0eadb"); r(15, 6, 3, 3, "#f4d08a"); r(6, 16, 2, 6, "#8e6642"); r(16, 16, 2, 6, "#8e6642"); },
  look: (r) => { r(4, 3, 10, 12, "#939c9e"); r(3, 5, 12, 8, "#939c9e"); r(5, 5, 8, 8, "#cfe4e6"); r(6, 6, 3, 2, "#fffaf0"); for (let i = 0; i < 7; i++) r(13 + i, 13 + i, 3, 3, i ? "#8e6642" : "#565d61"); },
  remind: (r) => { r(11, 2, 2, 2, "#d9b36a"); r(8, 4, 8, 3, "#e2bd6d"); r(6, 7, 12, 9, "#d9b36a"); r(7, 7, 2, 9, "#f0d79c"); r(16, 7, 2, 9, "#a57f3d"); r(4, 16, 16, 3, "#c49a4e"); r(10, 19, 4, 2, "#8e6642"); },
  // When, and who with
  once: (r) => COIN(r, 8, 8), morning: (r) => { r(2, 15, 20, 7, "#8fae7a"); SUN(r, 8, 6); r(8, 13, 8, 2, "#f2c14e"); r(11, 2, 2, 2, "#f2c14e"); r(4, 6, 2, 2, "#f2c14e"); r(18, 6, 2, 2, "#f2c14e"); },
  afternoon: (r) => { SUN(r, 8, 5); for (const [x, y] of [[11, 1], [4, 8], [18, 8], [5, 3], [17, 3]]) r(x, y, 2, 2, "#f2c14e"); r(2, 18, 20, 4, "#8fae7a"); },
  evening: (r) => { r(2, 2, 20, 20, "#3d4569"); r(2, 2, 20, 1, "#5a6390"); r(12, 5, 6, 7, "#f2dfa4"); r(14, 4, 5, 6, "#3d4569"); r(6, 6, 1, 1, "#fffaf0"); r(9, 11, 1, 1, "#fffaf0"); r(2, 17, 20, 5, "#27403c"); r(5, 13, 6, 6, "#23253c"); r(7, 15, 2, 2, "#ffd98a"); },
  alone: (r) => { HEAD(r, 8, 4, "#a8714f", "#33251f", "#4f7a68", "#3e6253"); r(8, 20, 9, 2, "#48566e"); },
  // Money coming in
  pay: (r) => { r(3, 5, 14, 16, "#f0eadb"); r(3, 5, 14, 4, "#4f7083"); r(6, 3, 2, 4, "#939c9e"); r(12, 3, 2, 4, "#939c9e"); for (let y = 11; y < 19; y += 3) for (let x = 5; x < 14; x += 3) r(x, y, 2, 2, "#c4bba7"); COIN(r, 13, 12); },
  wages: (r) => { r(3, 2, 14, 19, "#fffaf0"); r(3, 2, 14, 3, "#5d7867"); for (const y of [8, 11, 14]) { r(5, y, 6, 1, "#c4bba7"); r(13, y, 2, 1, "#8c7f70"); } r(3, 20, 14, 1, "#c4bba7"); COIN(r, 13, 12); },
  gift: (r) => { ENVELOPE(r); r(9, 11, 2, 2, "#c0523f"); r(13, 11, 2, 2, "#c0523f"); r(9, 12, 6, 2, "#c0523f"); r(10, 14, 4, 1, "#c0523f"); r(11, 15, 2, 1, "#c0523f"); r(6, 2, 11, 4, "#86709f"); r(8, 3, 4, 2, "#f6efdf"); },
  owed: (r) => { COIN(r, 12, 3); r(2, 15, 13, 5, "#d8a57f"); r(12, 13, 7, 3, "#d8a57f"); r(2, 15, 3, 7, "#6d8da0"); r(5, 19, 10, 1, "#a8714f"); },
  charge: (r) => { r(3, 8, 15, 13, "#b8705a"); r(2, 6, 17, 2, "#8a5a46"); r(4, 4, 13, 2, "#a86350"); for (const x of [5, 10, 15]) { r(x, 10, 2, 3, "#f0eadb"); r(x, 15, 2, 3, "#f0eadb"); } r(14, 9, 9, 12, "#fffaf0"); r(15, 11, 6, 1, "#8c7f70"); r(15, 14, 5, 1, "#c4bba7"); r(15, 17, 6, 1, "#8c7f70"); },
  // Yes or no answers
  sure: (r) => { COIN(r, 4, 11); COIN(r, 11, 11); COIN(r, 7, 4); },
  unsure: (r) => { r(5, 8, 14, 8, "#dfe6ea"); r(8, 5, 8, 4, "#dfe6ea"); r(3, 10, 18, 5, "#dfe6ea"); r(8, 5, 4, 1, "#fffaf0"); for (const [x, y] of [[10, 8], [13, 8], [8, 10], [15, 10], [8, 13], [15, 13], [10, 15], [13, 15]]) r(x, y, 2, 1, "#8c7f70"); },
  moves: (r) => { r(8, 8, 8, 8, "#d9b36a"); r(9, 9, 6, 6, "#f0d79c"); r(1, 11, 6, 2, "#205b61"); r(2, 9, 2, 6, "#205b61"); r(17, 11, 6, 2, "#205b61"); r(20, 9, 2, 6, "#205b61"); },
  fixed: (r) => { r(5, 10, 14, 11, "#f4d08a"); r(5, 10, 14, 1, "#fbe6b8"); r(17, 11, 2, 10, "#d9b36a"); r(9, 2, 6, 6, "#c0523f"); r(10, 2, 3, 2, "#e08a76"); r(8, 8, 8, 2, "#a8432f"); r(11, 10, 2, 6, "#939c9e"); },
  paid: (r) => { ENVELOPE(r); r(12, 11, 11, 11, "#5d7867"); r(14, 16, 2, 3, "#fffaf0"); r(16, 17, 2, 3, "#fffaf0"); r(18, 14, 2, 4, "#fffaf0"); },
  topay: ENVELOPE,
};
// How often, as five weeks with a coin on each day it falls.
const OFTEN = { once: [[1, 2]], week: [[0, 2], [1, 2], [2, 2], [3, 2], [4, 2]], fortnight: [[0, 2], [2, 2], [4, 2]], "4weeks": [[0, 2], [4, 2]], month: [], twice: [[1, 1], [1, 4]], daily: [0, 1, 2, 3, 4, 5, 6].map((x) => [1, x]) };
const often = (k) => (r) => {
  if (k === "month") { for (const x of [1, 17]) { r(x, 3, 14, 17, "#fffaf0"); r(x, 3, 14, 4, "#4f7083"); r(x, 19, 14, 1, "#c4bba7"); for (let y = 9; y < 18; y += 3) for (let c = 0; c < 4; c++) r(x + 1 + c * 3, y, 2, 2, "#ddd5c3"); r(x + 4, 11, 4, 4, "#d9b36a"); r(x + 4, 11, 3, 1, "#f0d79c"); } return; }
  r(2, 1, 28, 22, "#fffaf0"); r(2, 22, 28, 1, "#c4bba7");
  for (let y = 0; y < 5; y++) for (let x = 0; x < 7; x++) r(4 + x * 4 - (x > 5 ? 1 : 0), 3 + y * 4, 2, 2, "#ddd5c3");
  for (const [y, x] of OFTEN[k]) { r(3 + x * 4, 2 + y * 4, 4, 4, "#d9b36a"); r(3 + x * 4, 2 + y * 4, 3, 1, "#f0d79c"); r(6 + x * 4, 3 + y * 4, 1, 3, "#a57f3d"); }
};
const made = new Map();
const urlOf = (k) => { if (!made.has(k)) made.set(k, picture(k.startsWith("every-") ? 32 : 24, 24, k.startsWith("every-") ? often(k.slice(6)) : ART[k] ?? ART.thing).toDataURL()); return made.get(k); };
// One picture as html. size: 1 or 2 screen pixels to an art pixel.
export const pic = (k, size = 2) => `<img class="ti-pic" src="${urlOf(k)}" width="${(k.startsWith("every-") ? 32 : 24) * size}" height="${24 * size}" alt="">`;
export const hasPic = (k) => k in ART;

// ---------- Days to tap ----------
const fmt = (o) => { const f = new Intl.DateTimeFormat("en-GB", { ...o, timeZone: "UTC" }); return (d) => f.format(new Date(`${d}T12:00:00Z`)).replace(",", ""); };
const long = fmt({ weekday: "long", day: "numeric", month: "long" }), short = fmt({ day: "numeric", month: "short" });
const monday = (d) => addDays(d, -((new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7));
// The jar on one day: solid coins are sure, a dashed outline is money that might come, a dark line is where it was before.
const ROOM = 15;
function dayJar(c, { v, hoped = v, was = null }, top) {
  const g = c.getContext("2d"), r = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); }, up = (n) => (n <= 0 ? 0 : Math.max(1, Math.min(ROOM, Math.round((n / top) * ROOM)))), a = up(v), b = up(hoped);
  g.clearRect(0, 0, 20, 23);
  r(3, 5, 14, 16, "#e6eeed"); r(4, 4, 12, 18, "#e6eeed"); if (v < 0) r(4, 18, 12, 3, "#f4d08a");
  for (let y = 0; y < a; y++) for (let x = 0; x < 12; x++) r(4 + x, 20 - y, 1, 1, y === a - 1 ? "#f0d79c" : y % 3 === 2 && (x + y) % 6 < 5 ? "#a57f3d" : "#d9b36a");
  if (b > a) { for (let x = 0; x < 12; x += 3) r(4 + x, 21 - b, 2, 1, "#8e6642"); for (let y = a + 1; y < b; y += 2) for (let x = (y >> 1) % 2 ? 1 : 3; x < 12; x += 4) r(4 + x, 20 - y, 1, 1, "#a57f3d"); }
  r(2, 6, 1, 14, "#7f9498"); r(17, 6, 1, 14, "#7f9498"); r(3, 4, 1, 2, "#7f9498"); r(16, 4, 1, 2, "#7f9498"); r(3, 20, 1, 1, "#7f9498"); r(16, 20, 1, 1, "#7f9498"); r(4, 21, 12, 1, "#7f9498"); r(4, 1, 12, 2, "#c5d3d4"); r(4, 3, 12, 1, "#7f9498"); r(5, 6, 1, 11, "rgba(255,255,255,.8)");
  if (was != null && up(was) !== a) for (let x = 0; x < 20; x += 4) r(x, 20 - up(was), 3, 1, "#18242d");
}
// value: the chosen day. from: the first week shown. until: the last day there is (none: keep going). weeks: how many at a time.
// jars: Map of day → { v, hoped, was } in pence. marks(day): { in: [picture], out: [picture] }. words(day): what else to read out.
// check(day): "" or why it can't be picked. hand: { pence, pic } to carry onto a day. typed: words by the "Type it instead" box.
export function openDays(root, { value = "", from, until = "", today = "", weeks = 2, jars = null, start = null, marks = () => ({}), words = () => "", check = () => "", hand = null, typed = "", label = "Pick a day", onPick = () => {} }) {
  useCss();
  const ctl = new AbortController(), box = document.createElement("div"), first = monday(from), uid = `ti${Math.random().toString(36).slice(2, 8)}`;
  if (!until && daysBetween(first, from) > 3) weeks++; // late in the week, two rows would be only a few days
  const span = (p) => (until ? [addDays(first, p * weeks * 7), weeks] : p === 0 ? [first, weeks] : p > 0 ? [addDays(first, weeks * 7 + (p - 1) * 28), 4] : [addDays(first, p * 28), 4]);
  const has = (p) => { const [a, n] = span(p); return Array.from({ length: n * 7 }, (_, i) => addDays(a, i)).some((d) => (until ? d >= from && d <= until : !check(d))); };
  const pageOf = (d) => { const n = daysBetween(first, d) / 7; return until ? Math.floor(n / weeks) : n < 0 ? Math.floor(n / 4) : n < weeks ? 0 : 1 + Math.floor((n - weeks) / 4); };
  let page = value ? pageOf(value) : 0, all = jars, frame = 0;
  box.className = "ti-days cn"; box.setAttribute("role", "group"); box.setAttribute("aria-label", label); box.classList.toggle("ti-jars", !!jars);
  root.replaceChildren(box);
  const $ = (s) => box.querySelector(s), cell = (d) => box.querySelector(`[data-day="${d}"]`);
  const top = () => Math.max(100, ...[...(all?.values() ?? [])].flatMap((j) => [j.v, j.hoped ?? 0, j.was ?? 0]));
  // The levels run from where they were to where they are now, one day after another.
  function levels(before) {
    cancelAnimationFrame(frame);
    const t0 = performance.now(), high = top(), list = [...box.querySelectorAll("[data-day] canvas")].map((c) => [c, all.get(c.parentElement.dataset.day), before?.get(c.parentElement.dataset.day)]);
    if (!before || still()) return list.forEach(([c, j]) => dayJar(c, j, high));
    const step = (t) => { let more = false; list.forEach(([c, j, b], i) => { const f = Math.min(1, Math.max(0, (t - t0 - Math.min(i, 27) * 28) / 260)), mix = (x, y) => Math.round(x + (y - x) * f); if (f < 1) more = true; dayJar(c, b ? { v: mix(b.v, j.v), hoped: mix(b.hoped ?? b.v, j.hoped ?? j.v), was: j.was } : j, high); }); if (more && box.isConnected) frame = requestAnimationFrame(step); };
    step(t0);
  }
  function draw(before) {
    const [a, n] = span(page), list = Array.from({ length: n * 7 }, (_, i) => addDays(a, i)), shown = list.filter((d) => !until || (d >= from && d <= until));
    const one = (d) => {
      if (until && (d < from || d > until)) return '<span class="ti-gap"></span>';
      const why = check(d), j = all?.get(d), m = marks(d), p = (l, c) => (l?.length ? `<span class="${c}">${pic(l[0], 1)}${l.length > 1 ? `<i>${l.length}</i>` : ""}</span>` : ""), num = d.slice(8) === "01" ? short(d) : String(+d.slice(8));
      return `<button type="button" class="ti-day${d === today ? " ti-today" : ""}${j && j.v < 0 ? " ti-short" : ""}" data-day="${d}" aria-pressed="${d === value}"${why ? ' aria-disabled="true"' : ""} aria-label="${[long(d), d === today && "today", words(d), why].filter(Boolean).join(", ").replace(/"/g, "&quot;")}">
        <b>${num}</b>${p(m.in, "ti-in")}${j ? `<canvas width="20" height="23" aria-hidden="true"></canvas><em>${j.v < 0 ? "short" : ""}</em>` : ""}${p(m.out, "ti-out")}${d === today && !j ? "<em>today</em>" : ""}</button>`;
    };
    box.innerHTML = `${hand ? `<div class="ti-hand" aria-hidden="true"><span class="cn-p ti-held"></span><span>${hand.say ?? "Put it on a day"}</span></div>` : ""}
      <div class="ti-top"><p id="${uid}t">${shown.length ? `${short(shown[0])} to ${short(shown.at(-1))}` : ""}</p>${has(page - 1) ? '<button type="button" class="cn-btn" data-page="-1">Sooner</button>' : ""}${has(page + 1) ? '<button type="button" class="cn-btn" data-page="1">Later</button>' : ""}</div>
      <div class="ti-week" aria-hidden="true">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((w) => `<span>${w}</span>`).join("")}</div><div class="ti-grid">${list.map(one).join("")}</div>
      ${typed ? `<details class="ti-type"><summary>Type it instead</summary><div><label for="${uid}">${typed}</label><input type="date" id="${uid}" value="${value}"><button type="button" class="cn-btn" data-use>Use this day</button><p class="cn-say" role="alert"></p></div></details>` : ""}`;
    if (hand) { const h = $(".ti-held"); h.innerHTML = pic(hand.pic); for (const p of change(hand.pence).slice(0, 3)) h.append(pieceEl(p, "span")); }
    if (all) levels(before);
    rove(cell(value) ?? cell(today) ?? $(".ti-day:not([aria-disabled])") ?? $(".ti-day"));
  }
  const rove = (el) => { for (const b of box.querySelectorAll(".ti-day")) b.tabIndex = b === el ? 0 : -1; };
  const set = (d) => { value = d; for (const b of box.querySelectorAll(".ti-day")) b.setAttribute("aria-pressed", b.dataset.day === d); };
  function choose(d) {
    const why = check(d), el = cell(d);
    if (why) { if (el) clink(el, "cn-nudge"); return why; }
    set(d); if (el) { rove(el); clink(el, "cn-drop"); }
    onPick(d); return "";
  }
  const at = (e) => e && document.elementsFromPoint(e.clientX, e.clientY).map((x) => x.closest(".ti-day")).find((x) => x && box.contains(x));
  box.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.day) return choose(b.dataset.day);
    if (b.dataset.page) { page += Number(b.dataset.page); draw(); return (box.querySelector(`[data-page="${b.dataset.page}"]`) ?? $(".ti-day[tabindex='0']")).focus({ preventScroll: true }); }
    if ("use" in b.dataset) { const d = $("input").value, why = isDay(d) ? choose(d) : "Pick a real day."; if (why && $(".cn-say")) $(".cn-say").textContent = `${why.replace(/\.?$/, ".")}`; }
  }, { signal: ctl.signal });
  box.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.matches("input")) { e.preventDefault(); return $("[data-use]").click(); }
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key], d = e.target.dataset?.day; if (!step || !d) return;
    e.preventDefault(); const to = addDays(d, step), p = pageOf(to);
    if (until ? to < from || to > until : p !== page && !has(p)) return;
    if (p !== page) { page = p; draw(); }
    const el = cell(to); if (el) { rove(el); el.focus(); }
  }, { signal: ctl.signal });
  if (hand) carry(box, ctl.signal, { pick: ".ti-held", start: (el) => { el.dataset.dx = 0; el.dataset.dy = -46; return [el]; }, over: (e) => { const on = at(e); for (const b of box.querySelectorAll(".ti-day")) b.classList.toggle("ti-over", b === on && !b.ariaDisabled); }, drop: (e) => { const on = at(e); if (on) choose(on.dataset.day); } });
  draw(start);
  return { set, show(next, day = value) { const before = all; all = next; value = day; if (day && pageOf(day) !== page) page = pageOf(day); draw(before); }, focus: () => $(".ti-day[tabindex='0']")?.focus(), close() { ctl.abort(); cancelAnimationFrame(frame); box.remove(); } };
}
