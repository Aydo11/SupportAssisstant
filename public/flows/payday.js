// "Make it to payday": the game inside Sort out my money. It fills the screen (activityview.js draws it and hands it each tap).
// Played a week at a time. The money is in a jar. Pick up a bill, place it on this week, and the coins go. Then the week ends
// with a pretend surprise and two or three ways to deal with it; some choices bring something back the week after. At payday:
// what is left, the story of the weeks, and what they want to do for real. No losing, no score, and nothing is ever said
// about spending less on food or heat. Two separate goes are kept: "mine" (their own figures, copied from the board, which the
// game never changes) and "practice" (a made-up person). The note says which is which, and that the surprises were pretend.
// Saved with the money board: act.data.budget.game = { on, as: "mine"|"practice", mine, practice }.
import { esc, list, clean, tap, taps } from "./kit.js";
import { pence } from "./debts.js";

export const OUT = "out"; // can't fit it in
const gbp = (p) => `${p < 0 ? "-" : ""}£${Math.floor(Math.abs(p) / 100).toLocaleString("en-GB")}${p % 100 ? `.${String(Math.abs(p) % 100).padStart(2, "0")}` : ""}`;
const lc = (w) => w[0].toLowerCase() + w.slice(1);
const boxed = (p) => (Number.isInteger(p) ? (p % 100 ? (p / 100).toFixed(2) : String(p / 100)) : "");

// Pretend surprises, one at the end of each week. Each choice: what they do, what it does to the pot (pence), what is said
// back, and (sometimes) what it brings next week. All amounts are made up.
export const SURPRISES = [
  { id: "mate", what: "A mate asks to borrow £20.", art: "Money", ways: [["Lend £20", -2000, "Kind. You agree when you'll get it back.", "mateback"], ["Lend £5", -500, "A smaller amount is fine too.", "matefive"], ["Say not this time", 0, "It's OK to say no.", "matetea"]] },
  { id: "fridge", what: "The fridge is nearly empty.", art: "Food", ways: [["Do a big shop", -2500, "Food comes first.", "leftovers"], ["Get a few bits", -1000, "That keeps you going.", "morefood"], ["Ask about help with food", 0, "Good to ask. Your worker can look with you."]] },
  { id: "washer", what: "The washing machine breaks.", art: "Bill", ways: [["Report it today", 0, "The sooner it's reported, the better.", "mended"], ["Use the launderette", -800, "Clean clothes, sorted.", "stillbroken"], ["Wash a few things by hand", 0, "That works for now.", "stillbroken"]] },
  { id: "cold", what: "It gets really cold.", art: "Gas", ways: [["Put the heating on more", -1000, "Keeping warm matters.", "meter"], ["Warm one room", -500, "One warm room helps."], ["Ask about help with heating", 0, "Good to ask. Your worker can look with you."]] },
  { id: "refund", what: "A shop gives you £10 back.", art: "Money", ways: [["Put it in the pot", 1000, "That gives you a bit more room."], ["Have something nice", 0, "You're allowed a treat."]] },
  { id: "birthday", what: "It's a friend's birthday.", art: "Money", ways: [["Buy a card and a cake", -800, "A nice thing to do.", "cake"], ["Make a card", 0, "They'll like that.", "cake"]] },
  { id: "shoes", what: "Your shoes let the rain in.", art: "Money", ways: [["Buy a new pair", -2000, "Dry feet matter."], ["Try a charity shop", -600, "Good places to look."], ["Wait until payday", 0, "That can work too.", "wetfeet"]] },
  { id: "data", what: "Your phone runs out of data.", art: "Phone", ways: [["Top it up", -1000, "Now people can reach you."], ["Use free wifi for now", 0, "That works for now.", "missed"]] },
  { id: "bus", what: "The bus fare went up.", art: "Money", ways: [["Pay the new fare", -600, "You still get where you need to be."], ["Ask about a cheaper ticket", -300, "Worth asking."], ["Go on foot when you can", 0, "Only if it suits you.", "wetfeet"]] },
];
// What a choice brings the week after.
export const NEXT_UP = [
  { id: "mateback", what: "Your mate can pay £10 back now.", art: "Money", ways: [["Put it in the pot", 1000, "The rest can come later."], ["Tell them to keep it for now", 0, "Kind. Agree a day for it."]] },
  { id: "matefive", what: "Your mate gives you the £5 back.", art: "Money", ways: [["Put it in the pot", 500, "Back where it started."], ["Get a coffee together", 0, "Time with a mate counts."]] },
  { id: "matetea", what: "Your mate is fine. They ask you over for tea.", art: "Food", ways: [["Go along", 0, "Saying no didn't spoil it."], ["Take some biscuits", -200, "They'll like that."]] },
  { id: "leftovers", what: "There's food left from the big shop.", art: "Food", ways: [["Cook it for this week", 0, "That's a few meals sorted."], ["Share it with a neighbour", 0, "A kind thing to do."]] },
  { id: "morefood", what: "The food is running low again.", art: "Food", ways: [["Do a proper shop", -2000, "Food comes first."], ["Get what you need for now", -1000, "That keeps you going."], ["Ask about help with food", 0, "Good to ask. Your worker can look with you."]] },
  { id: "mended", what: "Someone is coming to look at the washing machine.", art: "Bill", ways: [["Be in when they come", 0, "It works again."], ["Ask for another day", 0, "That's fine. It gets done."]] },
  { id: "stillbroken", what: "The washing machine is still broken.", art: "Bill", ways: [["Report it now", 0, "Good. It's on their list."], ["Use the launderette", -800, "Clean clothes. You can still report it."]] },
  { id: "meter", what: "The heating used more than you thought.", art: "Gas", ways: [["Put £10 on it", -1000, "You stay warm."], ["Ask about help with heating", 0, "Good to ask. Your worker can look with you."]] },
  { id: "cake", what: "Your friend says thank you, with cake.", art: "Food", ways: [["Enjoy it", 0, "Lovely."], ["Save some for later", 0, "Future you says thanks."]] },
  { id: "wetfeet", what: "It rains all week. Your feet get wet.", art: "Money", ways: [["Get some shoes from a charity shop", -600, "Dry feet matter."], ["Buy a new pair", -2000, "Dry feet matter."], ["Borrow some boots", 0, "Good idea."]] },
  { id: "missed", what: "You missed a call. It might matter.", art: "Phone", ways: [["Top up and ring back", -1000, "Sorted. It was worth a call."], ["Ask your worker to help you ring", 0, "Good to ask."]] },
];
const eventOf = (id) => SURPRISES.find((e) => e.id === id) ?? NEXT_UP.find((e) => e.id === id);
// What they'd like to do for real. [id, words on the button, the action it could become ("" = none)]
export const CHANGES = [["keep", "Keep it as it is", ""], ["first", "Pay bills first", "Pay my bills first, as soon as my money comes in"], ["back", "Keep a bit back for surprises", "Keep a bit of money back for surprises"],
  ["help", "Ask for help with a bill", "Ask for help with a bill"], ["no", "Say no to lending", "Say no when I can't lend money"]];
const COMMON = ["Food", "Rent", "Gas and electric", "Phone", "Travel"];
const WEEKS = [["1", "1 week"], ["2", "2 weeks"], ["3", "3 weeks"], ["4", "4 weeks"]];
export const PRETEND = "Ash";
const practiceGo = (n = 0) => ({ step: "play", pot: 28000, weeks: 3, n, round: 0, ev: [], change: [], own: "", items: [["rent", "Rent top-up", 4000], ["energy", "Gas and electric", 4000], ["food", "Food", 9000], ["phone", "Phone", 1500], ["bus", "Bus fares", 2400], ["nice", "Something nice", 1500]].map(([id, label, p]) => ({ id, label, p, at: "" })) });

// ---------- The rules (pence are whole numbers, so the pot always adds up) ----------
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const plusDays = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const dm = (iso, o = { day: "numeric", month: "short" }) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { ...o, timeZone: "UTC" });
// The rounds: whole weeks, or with one week to go, the first, middle and last days of it. Practice has no dates.
export function slots(g) {
  const parts = g.weeks === 1 ? [["First days", 0, 1], ["Middle days", 2, 4], ["Last days", 5, 6]] : Array.from({ length: g.weeks }, (_, i) => [`Week ${i + 1}`, i * 7, i * 7 + 6]);
  return parts.map(([name, a, b]) => { const from = g.start ? plusDays(g.start, a) : "", to = g.start ? plusDays(g.start, b) : ""; return { name, when: from && `${dm(from)} to ${dm(to)}`, from, to }; });
}
export const inGame = (g) => (g.items ?? []).filter((x) => Number.isInteger(x.p) && !x.skip);
// Where a bill is: "0" = all of it in the first week, "s1" = a bit each week from the second on, "out", or "" = still in hand.
const slotOf = (g, x) => { const at = x.at === "all" ? "s0" : x.at ?? "", m = /^(s?)(\d)$/.exec(at); return m && +m[2] < slots(g).length ? { i: +m[2], bit: !!m[1] } : null; };
export const settled = (g, x) => x.at === OUT || !!slotOf(g, x);
// Shared out over the weeks to the penny: the first weeks take the odd pennies.
export const share = (p, n, i) => Math.floor(p / n) + (i < p % n ? 1 : 0);
// The surprise at the end of each week so far: what last week's choice brings, or else a new one. Another go brings different ones.
export function surprises(g) {
  const out = []; let fresh = (g.n ?? 0) * 3;
  for (let i = 0; i < slots(g).length; i++) { const then = out[i - 1]?.way?.[3], e = then ? eventOf(then) : SURPRISES[fresh++ % SURPRISES.length], way = e.ways[g.ev?.[i]];
    out.push({ ...e, at: i, follow: !!then, way, p: way?.[1] ?? 0 }); if (!way) break; }
  return out;
}
// slots: [{name, when, items: [{x, p}], evs, after}]; left (with the pretend surprises); real (the plan alone); now (in the pot
// at this point of the game); due (bills still to come out); hand (not placed yet); phase (what is asked).
export function tally(g) {
  const items = inGame(g), all = slots(g), n = all.length, round = Math.max(0, Math.min(g.round ?? 0, n - 1)), evs = surprises(g).filter((e) => e.way);
  let left = g.pot;
  const weeks = all.map((w, i) => { const mine = items.flatMap((x) => { const s = slotOf(g, x); return !s || (s.bit ? i < s.i : i !== s.i) ? [] : [{ x, p: s.bit ? share(x.p, n - s.i, i - s.i) : x.p }]; }), here = evs.filter((e) => e.at === i);
    left += here.reduce((t, e) => t + e.p, 0) - mine.reduce((t, m) => t + m.p, 0);
    return { ...w, items: mine, evs: here, after: left }; });
  const hand = items.filter((x) => !settled(g, x)), sum = (a) => a.reduce((t, m) => t + m.p, 0);
  return { slots: weeks, left, real: left - sum(evs), evs, round, hand, now: weeks[round].after, due: sum(hand) + weeks.slice(round + 1).reduce((t, w) => t + sum(w.items), 0),
    placed: items.length - hand.length, of: items.length, out: items.filter((x) => x.at === OUT), last: round === n - 1,
    phase: evs.some((e) => e.at === round) ? "after" : g.closing ? "ev" : "place", ev: surprises(g).find((e) => e.at === round) };
}
export const begun = (d) => !!(d.game?.mine || d.game?.practice);
const ready = (g) => g && g.step !== "setup" && Number.isInteger(g.pot);
export const goOf = (d) => d?.game?.[d.game.as] ?? null;
// The round their bill day falls in, if the board has one.
const usual = (g, x) => (g.start && x.day ? slots(g).findIndex((w) => { for (let d = w.from; d <= w.to; d = plusDays(d, 1)) if (+d.slice(8) === x.day) return true; return false; }) : -1);

// Their own go, from the board: the amounts are copied, so changing them here never changes the board.
export function fromBoard(d, now = today()) {
  const inP = (d.income ?? []).reduce((t, x) => t + (x.p || 0), 0), weeks = 2;
  const g = { step: "setup", weeks, start: now, potText: "", n: 1, round: 0, ev: [], change: [], own: "", items: [] };
  g.potText = boxed(inP * (d.per === "week" ? weeks : 1) || null);
  return topUp(g, d);
}
// Lines added to the board since: they join the game too. Only while setting up. A weekly board is counted for each week.
function topUp(g, d) {
  for (const x of d.spend ?? []) if (!g.items.some((y) => y.id === x.id)) g.items.push({ id: x.id, label: x.label, day: x.day || 0, week: d.per === "week" ? x.p : null, text: boxed(Number.isInteger(x.p) ? x.p * (d.per === "week" ? g.weeks : 1) : null), at: "" });
  return g;
}

// ---------- Taps ----------
// Returns what to say (shown in the game and read out), true to redraw, or nothing when the tap means nothing here.
export function on(k, v, d, { me = "" } = {}) {
  const G = d.game ??= { on: false, as: "" }, g = goOf(d);
  if (k === "open") { if (!["mine", "practice"].includes(v)) return; G.as = v; G.on = true; G[v] ??= v === "mine" ? fromBoard(d) : practiceGo(); if (G[v].step === "setup") topUp(G[v], d); G[v].pick = ""; return true; }
  if (k === "skip") return (G.on = false), "This is the money board. Your game is kept.";
  if (!G.on || !g) return;
  if (k === "again") { if (g.step === "setup") return; if (G.as === "practice") G.practice = { ...practiceGo((g.n ?? 0) + 1), change: g.change, own: g.own }; // what they said about their own money is kept
    else { for (const x of g.items) x.at = ""; Object.assign(g, { step: "play", round: 0, ev: [], closing: false, pick: "", n: (g.n ?? 0) + 1 }); }
    return "Back to the start, with new surprises."; }
  if (g.step === "setup") {
    if (k === "weeks" && WEEKS.some(([w]) => w === v)) { if (+v === g.weeks) return; const was = g.weeks; g.weeks = +v; g.round = 0; g.ev = []; g.closing = false;
      for (const x of g.items) { x.at = ""; if (Number.isInteger(x.week) && x.text === boxed(x.week * was)) x.text = boxed(x.week * g.weeks); }
      const inP = (d.income ?? []).reduce((t, x) => t + (x.p || 0), 0); if (d.per === "week" && inP && g.potText === boxed(inP * was)) g.potText = boxed(inP * g.weeks);
      return true; }
    if (k === "add") { const w = clean(v || g.newText, 40); if (!w) return w === null ? "Please leave out long numbers." : "Type what it is first."; if (g.items.some((x) => x.label.toLowerCase() === w.toLowerCase())) return `${w} is there already.`;
      let i = 1; while (g.items.some((x) => x.id === `g${i}`)) i++; // an id no line has yet
      g.items.push({ id: `g${i}`, label: w, day: 0, text: "", at: "" }); g.newText = ""; return `${w} added. Put how much.`; }
    if (k === "leave") { const x = g.items.find((y) => y.id === v); if (!x) return; x.skip = !x.skip; return x.skip ? `${x.label}: left out.` : `${x.label}: back in.`; }
    if (k === "start") { const pot = pence(g.potText); if (!pot) return "Put how much money you have until payday, like 120.";
      const use = g.items.filter((x) => !x.skip && String(x.text).trim()), bad = use.find((x) => !pence(x.text));
      if (bad) return `Put an amount for ${bad.label}, like 12.50.`; if (!use.length) return "Put an amount for at least one thing.";
      g.pot = pot; g.start ||= today(); g.pick = ""; for (const x of g.items) x.p = x.skip ? null : pence(x.text); g.step = "play"; const blank = g.items.filter((x) => !x.skip && x.p === null).map((x) => x.label); return `${gbp(pot)} is in the pot.${blank.length ? ` No amount yet, so not in the game: ${list(blank)}.` : ""}`; }
    return;
  }
  const t = tally(g), w = t.slots[t.round], find = (id) => inGame(g).find((y) => y.id === id), pot = () => { const n = tally(g).now; return n < 0 ? `Short by ${gbp(-n)}.` : `${gbp(n)} in the pot.`; };
  if (k === "setup" && G.as === "mine") return (g.step = "setup"), (g.pick = ""), topUp(g, d), true;
  if (g.step === "play" && t.phase === "place") {
    if (k === "pick") { const x = t.hand.find((y) => y.id === v); if (!x) return; g.pick = g.pick === v ? "" : v; return g.pick ? `${x.label}, ${gbp(x.p)}. Where does it go?` : `${x.label} is back in your hand.`; }
    if (k === "put" || k === "drop") { const [id, to] = k === "drop" ? v.split("|") : [g.pick, v], x = t.hand.find((y) => y.id === id); if (!x || !["now", "bit", OUT].includes(to) || (to === "bit" && t.last)) return;
      g.pick = ""; x.at = to === OUT ? OUT : `${to === "bit" ? "s" : ""}${t.round}`;
      return to === OUT ? (g.start ? `OK. ${x.label} is one to talk about with ${me || "your worker"}.` : `OK. ${x.label} stays out for now.`) : `${x.label}: ${to === "bit" ? `a bit each ${g.weeks === 1 ? "time" : "week"} from now` : "paid"}. ${pot()}`; }
    if (k === "back") { const x = find(v), s = x && slotOf(g, x); if (!x || !(x.at === OUT || s?.i === t.round)) return; x.at = ""; return `${x.label} is back in your hand. ${pot()}`; }
    if (k === "close") { if (t.last && t.hand.length) return "Find a place for each card first."; g.closing = true; g.pick = ""; return "Something turns up."; }
  }
  if (k === "way" && g.step === "play" && t.phase === "ev") { const c = t.ev.ways[v]; if (!c) return; (g.ev = [...(g.ev ?? [])].slice(0, t.round))[t.round] = +v; g.closing = false; return `${c[2]} ${pot()}`; }
  if (k === "next" && g.step === "play" && t.phase === "after") { if (t.last) return (g.step = "end"), t.left < 0 ? `Payday. Short by ${gbp(-t.left)}. Good to know now.` : `Payday. You made it, with ${gbp(t.left)} left.`;
    g.round = t.round + 1; const n = tally(g).slots[g.round]; return `${n.name}.${n.items.length ? ` ${list(n.items.map((m) => `${m.x.label} ${gbp(m.p)}`))} comes out.` : ""} ${pot()}`; }
  // Back a week (or back from a surprise): that week's surprise is asked again; bills already placed stay unless they came after it.
  if (k === "prev" && ready(g)) { if (g.step !== "play") g.step = "play"; else if (t.phase === "place") { if (!t.round) return; g.round = t.round - 1; }
    g.ev = (g.ev ?? []).slice(0, g.round ?? 0); g.closing = false; g.pick = ""; for (const x of inGame(g)) if (slotOf(g, x)?.i > (g.round ?? 0)) x.at = ""; return `Back to ${lc(slots(g)[g.round ?? 0].name)}. ${pot()}`; }
  if (k === "real" && g.step === "end") return (g.step = "real"), true;
  if (k === "story" && g.step === "real") return (g.step = "end"), true;
  if (k === "change" && CHANGES.some(([c]) => c === v)) { const had = g.change.includes(v); g.change = v === "keep" ? (had ? [] : ["keep"]) : had ? g.change.filter((c) => c !== v) : [...g.change.filter((c) => c !== "keep"), v]; return true; }
}
// Typing is kept as typed (no redraw), and checked on Start.
export function input(d, id, value) {
  const g = goOf(d); if (!g) return false;
  if (id === "g-pot") g.potText = value; else if (id === "g-new") g.newText = value; else if (id === "g-own") g.own = value;
  else { const x = g.items.find((y) => id === `g-p-${y.id}`); if (!x) return false; x.text = value; }
  return true;
}
// While they type the amounts, the jar moves with them: how full it would be after the bills, and in words.
export function live(d) {
  const g = d.game?.on && goOf(d); if (g?.step !== "setup") return null;
  const pot = pence(g.potText) || 0, out = g.items.reduce((t, x) => t + (x.skip ? 0 : pence(x.text) || 0), 0), left = pot - out;
  return { to: level(pot ? left / pot : 0), low: pot > 0 && left < 0, words: !pot ? "Put your money in the pot" : left < 0 ? `These come to ${gbp(-left)} more than the pot` : `${gbp(left)} left after these` };
}
// Which screen this is: when it changes, the frame moves focus on. Picking a card up counts (focus goes to the places for it).
const screenOf = (d) => { const g = d.game?.on && goOf(d); if (!g) return "board"; if (g.step !== "play") return `${d.game.as}:${g.step}`; const t = tally(g); return `${d.game.as}:${t.round}${t.phase}`; };
export const at = (d) => { const g = d.game?.on && goOf(d); return `${screenOf(d)}${g && g.step === "play" ? `:${g.pick ?? ""}:${tally(g).hand.length}` : ""}`; };
export const screen = screenOf;
// How the pot stood just before a tap, so the jar can move from there.
export const before = (d) => { const g = d.game?.on && goOf(d); return ready(g) ? { as: d.game.as, now: tally(g).now } : null; };

// ---------- The picture: a jar of coins that fills and empties, and the weeks on the way to payday ----------
const level = (s) => Math.max(0, Math.min(1, s)).toFixed(3);
const COINS = [[70, 176], [100, 180], [130, 176], [84, 160], [116, 161], [66, 146], [100, 145], [134, 147], [83, 130], [117, 131], [68, 116], [100, 115], [132, 117], [85, 101], [116, 100]];
// Each coin is there while the pot is above its place in the pile. The coins a tap took fly out; the ones it brought drop in.
const jar = (g, now, from = now, due = 0) => { const to = +level(now / Math.max(1, g.pot)), was = +level(from / Math.max(1, g.pot)), need = +level(due / Math.max(1, g.pot)), has = (l, i) => l > i / COINS.length;
  return `<svg class="art pd-jar${now < due ? " low" : ""}" viewBox="0 0 200 204" aria-hidden="true" focusable="false"><path class="p" d="M58 34h84v14c22 8 32 22 32 42v78a28 28 0 0 1-28 28H54a28 28 0 0 1-28-28V90c0-20 10-34 32-42z"/>
  <clipPath id="pd-clip"><path d="M62 50c-20 8-31 20-31 40v78a23 23 0 0 0 23 23h92a23 23 0 0 0 23-23V90c0-20-11-32-31-40z"/></clipPath>
  <g clip-path="url(#pd-clip)"><rect class="pd-fill" x="26" y="88" width="148" height="106" style="--to:${to};--from:${was}"/></g>
  ${COINS.map(([x, y], i) => (has(to, i) || has(was, i) ? `<g class="pd-coin${has(to, i) ? (has(was, i) ? "" : " in") : " out"}" style="--d:${(i % 5) * 20}ms"><circle class="b" cx="${x}" cy="${y}" r="13"/><path class="o" d="M${x + 4} ${y - 5}c-4-3-8 0-7 4s-1 5-2 6h9M${x - 6} ${y + 1}h7"/></g>` : "")).join("")}
  ${need > 0 ? `<path class="pd-need" d="M30 ${(194 - 106 * need).toFixed(1)}h140"/>` : ""}
  <rect class="b" x="50" y="14" width="100" height="22" rx="8"/></svg>`; };
const smallJar = (l) => jar({ pot: 100 }, l);
const road = (g, t, done) => `<ol class="gm-road" aria-label="The way to payday">${t.slots.map((w, i) => { const past = done || i < t.round || (i === t.round && t.phase === "after"), here = !done && i === t.round;
  return `<li class="${past ? "on" : ""}${here ? " here" : ""}"${here ? ' aria-current="step"' : ""}><i aria-hidden="true">${past ? "✓" : i + 1}</i><span>${esc(w.name)}</span></li>`; }).join("")}<li class="flag${done ? " on here" : ""}"><i aria-hidden="true">£</i><span>Payday</span></li></ol>`;
const tagOf = (as) => (as === "practice" ? `Practice. ${PRETEND} and the money are made up.` : "Your own money");
export const tagLine = (words) => `<p class="gm-tag">${words}</p>`;
export const said = (fx) => (fx.msg ? `<p class="gm-say">${esc(fx.msg)}</p>` : '<p class="gm-say none"></p>');

// The way in, at the top of the money board.
export function start(d) {
  const G = d.game ?? {}, some = G.mine || G.practice, mine = G.mine, done = ["end", "real"].includes(mine?.step);
  return `<section class="gm-start" id="act-game" tabindex="-1" aria-labelledby="gm-h">${smallJar(80)}<div><h2 id="gm-h">Make it to payday</h2><p>A game, one week at a time. Pay the bills, deal with surprises, keep the pot going.</p></div>
    <div class="gm-go">${tap("open", "mine", done ? "See my plan" : mine ? "Carry on with my game" : "Play with my money", some ? "btn ghost" : "btn")}${tap("open", "practice", G.practice ? "Back to practice" : "Practise with a made-up person")}</div></section>
    <h2 class="gm-or">Or use the money board</h2>`;
}
export function view(d, ui) {
  const G = d.game, g = goOf(d), b = ui.fx?.before?.as === G.as && ready(g) ? ui.fx.before : null, t = ready(g) ? tally(g) : null;
  const fx = { msg: ui.fx?.msg, from: b ? b.now : t?.now, diff: b && t ? t.now - b.now : 0 };
  const body = g.step === "setup" ? setupView(d, g, fx) : g.step === "end" ? endView(G, g, t, fx) : g.step === "real" ? realView(d, g, t, fx, ui) : playView(G, g, t, fx, ui);
  return `<section class="gm gm-pay" id="act-game" tabindex="-1" aria-label="Make it to payday">${body}</section>`;
}
function setupView(d, g, fx) {
  const free = COMMON.filter((w) => !g.items.some((x) => x.label.toLowerCase() === w.toLowerCase())), l = live(d);
  return `${tagLine(tagOf("mine"))}<div class="pd-scene small${l.low ? " low" : ""}">${jar({ pot: 100 }, l.to * 100)}<div class="pd-now"><h2 tabindex="-1" data-focus>Fill the pot</h2><b class="pd-live" id="pd-live">${esc(l.words)}</b></div></div>
    <div class="act-f"><label class="label" for="g-pot">Money you have until payday</label><span class="gm-money"><span aria-hidden="true">£</span><input id="g-pot" inputmode="decimal" autocomplete="off" maxlength="10" value="${esc(g.potText)}" data-enter="gamego"></span></div>
    <div class="label" id="pd-when">When is payday?</div>${taps("weeks", WEEKS, String(g.weeks), "When is payday?")}
    <h3>What do you need to pay for before then?</h3><p class="muted act-small">Change any amount. This does not change your money board.</p>
    ${g.items.length ? `<ul class="pd-set">${g.items.map((x) => `<li${x.skip ? ' class="off"' : ""}><label for="g-p-${esc(x.id)}">${esc(x.label)}</label><span class="gm-money"><span aria-hidden="true">£</span><input id="g-p-${esc(x.id)}" inputmode="decimal" autocomplete="off" maxlength="10" value="${esc(x.text)}" placeholder="?"${x.skip ? " disabled" : ""} data-enter="gamego"></span>
      ${tap("leave", x.id, x.skip ? "Put back" : "Leave out", "btn ghost sm", ` aria-label="${x.skip ? "Put back" : "Leave out"} ${esc(x.label)}"`)}</li>`).join("")}</ul>` : ""}
    ${free.length ? `<div class="chips tap" role="group" aria-label="Add something to pay for">${free.map((w) => tap("add", w, `+ ${esc(w)}`, "chip")).join("")}</div>` : ""}
    <div class="act-addrow"><label class="sr" for="g-new">Something else to pay for</label><input id="g-new" maxlength="40" autocomplete="off" placeholder="Something else" value="${esc(g.newText ?? "")}" data-enter="gameadd">${tap("add", "", "Add")}</div>
    ${said(fx)}<div class="gm-end">${tap("start", "", "Start the game", "btn")}</div>`;
}
const scene = (g, t, fx) => `<div class="pd-scene${t.now < t.due ? " low" : ""}">${jar(g, t.now, fx.from, t.due)}<div class="pd-now"><span>${t.now < 0 ? "Short by" : "In the pot"}</span><b class="pd-big">${esc(gbp(Math.abs(t.now)))}</b>
    <span class="pd-due">${t.due ? `<i aria-hidden="true"></i>${esc(gbp(t.due))} still to pay` : t.of ? "Nothing else to pay" : ""}</span>${fx.diff ? `<span class="pd-diff ${fx.diff < 0 ? "out" : "in"}" aria-hidden="true">${fx.diff < 0 ? "−" : "+"}${esc(gbp(Math.abs(fx.diff)))}</span>` : ""}</div></div>`;
const chip = (x, words, from) => tap("back", x.id, `${words} <span aria-hidden="true">↺</span>`, "pd-chip", ` aria-label="Take back ${esc(x.label)} from ${from}"`);
function playView(G, g, t, fx, ui) {
  const w = t.slots[t.round], pick = t.hand.find((x) => x.id === g.pick), name = lc(w.name), each = g.weeks === 1 ? "A bit each time" : "A bit each week", next = t.slots[t.round + 1];
  const place = (to, icon, words, sub, focus) => (pick ? tap("put", to, `<i aria-hidden="true">${icon}</i><b>${words}</b><span>${sub}</span>`, "gm-place", ` data-gdrop="${to}"${focus ? " data-focus" : ""}`) : `<div class="gm-place" data-gdrop="${to}"><i aria-hidden="true">${icon}</i><b>${words}</b><span>${sub}</span></div>`);
  const step = t.phase === "place" ? `<div class="gm-places n${t.last ? 2 : 3}${pick ? " on" : ""}" role="group" aria-label="${pick ? `Where does ${esc(pick.label)} go?` : "Places for your cards"}">${place("now", "£", "Pay it now", esc(w.name), true)}${t.last ? "" : place("bit", "½", each, "Share it out")}${place(OUT, "?", "Can't pay it", "Talk about it")}</div>
      ${w.items.length || t.out.length ? `<div class="pd-in" role="group" aria-label="Paid in ${esc(name)}">${w.items.map(({ x, p }) => (slotOf(g, x).i === t.round ? chip(x, `✓ ${esc(x.label)} ${esc(gbp(p))}`, esc(name)) : `<span class="pd-chip">✓ ${esc(x.label)} ${esc(gbp(p))}</span>`)).join("")}${t.out.map((x) => chip(x, `? ${esc(x.label)}`, "to talk about")).join("")}</div>` : ""}
      <h2 class="pd-ask" tabindex="-1"${pick ? "" : " data-focus"}>${t.hand.length ? t.last ? "Last cards. Find a place for each one." : "Pick up a card" : "Your hand is empty"}</h2>
      ${t.hand.length ? `<ul class="gm-hand">${t.hand.map((x) => { const due = usual(g, x) === t.round; return `<li>${tap("pick", x.id, `<span class="gm-pic">${ui.tileArt(x.label)}</span><b>${esc(x.label)}</b><span class="pd-amt">${esc(gbp(x.p))}</span>${due ? '<span class="pill soft">Usual time</span>' : ""}`, "gm-hold", ` aria-pressed="${x === pick}" data-gdrag="${esc(x.id)}"`)}</li>`; }).join("")}</ul>` : ""}
      <div class="gm-end">${t.last && t.hand.length ? "" : tap("close", "", t.hand.length && next ? `${esc(w.name)} done. Keep the rest` : `${esc(w.name)} done`, pick ? "btn ghost" : "btn")}</div>`
    : t.phase === "ev" ? `<div class="gm-card gm-turn" data-key="${esc(t.ev.id)}"><span class="gm-pretend">${t.ev.follow ? "Because of last time" : "Pretend surprise"}</span><div class="gm-card-h"><span class="gm-pic">${ui.tileArt(t.ev.art)}</span><h2 tabindex="-1" data-focus>${esc(t.ev.what)}</h2></div>
      <div class="gm-ways">${t.ev.ways.map(([c, p], i) => tap("way", String(i), `<span>${esc(c)}</span><b>${p ? `${p < 0 ? "−" : "+"}${esc(gbp(Math.abs(p)))}` : "£0"}</b>`, "gm-way")).join("")}</div></div>`
    : `<div class="gm-card gm-after"><p class="muted">You chose: ${esc(lc(t.ev.way[0]))}</p><h2 tabindex="-1" data-focus>${esc(t.ev.way[2])}</h2>${t.ev.way[3] && next ? '<p class="gm-hint">This may come back next time.</p>' : ""}${tap("next", "", next ? `On to ${esc(lc(next.name))}` : "On to payday", "btn")}</div>`;
  return `${tagLine(tagOf(G.as))}${road(g, t)}${scene(g, t, fx)}${t.phase === "after" ? "" : said(fx)}<div class="gm-table">${step}</div>
    <div class="gm-row gm-less">${t.round || t.phase !== "place" ? tap("prev", "", t.phase === "place" ? "Go back a step" : `Change ${esc(name)}`, "btn ghost sm") : ""}${G.as === "mine" && t.phase === "place" && !t.round ? tap("setup", "", "Change the amounts", "btn ghost sm") : ""}</div>`;
}
const weekList = (t) => `<ol class="pd-weeks">${t.slots.map((w) => `<li><div class="pd-wn"><b>${esc(w.name)}</b><span>${esc(w.when)}</span><span class="pd-wl${w.after < 0 ? " low" : ""}">${w.after < 0 ? "short" : "left"} <b>${esc(gbp(Math.abs(w.after)))}</b></span></div>
  ${w.items.length ? `<p>Paid: ${esc(list(w.items.map(({ x, p }) => `${x.label} ${gbp(p)}`)))}</p>` : ""}${w.evs.map((e) => `<p class="pd-ev"><span>Pretend</span> ${esc(e.what)} <b>${esc(e.way[0])}${e.p ? `, <i>${e.p < 0 ? "−" : "+"}${esc(gbp(Math.abs(e.p)))}</i>` : ""}</b></p>`).join("")}</li>`).join("")}</ol>${t.out.length ? `<p class="pd-out"><b>To talk about:</b> ${esc(list(t.out.map((x) => x.label)))}</p>` : ""}`;
function endView(G, g, t, fx) {
  const mine = G.as === "mine", short = t.left < 0;
  return `${tagLine(tagOf(G.as))}${road(g, t, true)}
    <div class="gm-finish${short ? " low" : ""}">${jar(g, t.left, 0)}<h2 tabindex="-1" data-focus>${short ? `${mine ? "This plan" : `${PRETEND}'s plan`} is ${esc(gbp(-t.left))} short` : `${mine ? "You" : PRETEND} made it to payday`}</h2><p>${short ? "Good to see it now, while there's time to sort it." : `<b>${esc(gbp(t.left))}</b> still in the pot.`}</p>${t.real !== t.left ? `<p class="act-small">Without the pretend surprises: ${t.real < 0 ? `${esc(gbp(-t.real))} short` : `${esc(gbp(t.real))} left`}.</p>` : ""}${short ? "" : '<i class="gm-spark" aria-hidden="true"></i><i class="gm-spark b" aria-hidden="true"></i>'}</div>
    <h3>How it went</h3>${weekList(t)}
    <div class="gm-end">${tap("real", "", mine ? "Now make it real" : "What could help me?", "btn")}</div><div class="gm-row">${tap("prev", "", "Go back a step")}${tap("again", "", "Play again")}</div>`;
}
function realView(d, g, t, fx, ui) {
  const mine = d.game.as === "mine", sugg = suggestions(d, ui.me).map((s) => `<li><span>${esc(s.text)}</span>${ui.suggestBtn(s.key)}</li>`).join(""), q = mine ? "What would you change?" : "What could help with your own money?";
  return `${tagLine(mine ? tagOf("mine") : "From the practice game to your own money")}<div class="pd-scene small${t.left < 0 ? " low" : ""}">${jar(g, t.left)}<div class="pd-now"><h2 tabindex="-1" data-focus>${q}</h2></div></div>
    ${taps("change", CHANGES.filter(([k]) => mine || k !== "keep").map(([k, w]) => [k, w]), g.change, q)}
    <div class="act-f"><label class="label" for="g-own">Something else (your words)</label><input id="g-own" maxlength="120" autocomplete="off" value="${esc(g.own ?? "")}"></div>
    ${sugg ? `<h3>Steps you could agree</h3><ul class="gm-sugg">${sugg}</ul>` : ""}
    <div class="gm-end">${mine ? tap("skip", "", "Finish", "btn") : tap("open", "mine", "Now play with my own money", "btn")}</div><div class="gm-row">${tap("story", "", "Back to how it went")}</div>`;
}

// ---------- What goes further: agreed actions, the note, the takeaway ----------
// Offered, never added on their own: what they said they would change, what didn't fit, and the first few bills in the plan.
const done = (g) => ["end", "real"].includes(g?.step);
export function suggestions(d, me = "") {
  const out = [], G = d.game ?? {};
  const add = (key, text, owner = "tenant", due = "") => { if (!out.some((x) => x.text === text)) out.push({ key: `game-${key}`, text, owner, due, at: "act-game" }); };
  for (const as of ["mine", "practice"]) if (done(G[as])) for (const [k, , text] of CHANGES) if (text && G[as].change.includes(k)) add(k, text);
  if (done(G.mine)) { const t = tally(G.mine), w = t.slots;
    for (const x of t.out) add(`talk-${x.id}`, `Talk to ${me || "my worker"} about ${x.label}`, "both");
    for (const x of inGame(G.mine).map((y) => [y, slotOf(G.mine, y)]).filter(([, s]) => s).sort((a, b) => a[1].i - b[1].i).slice(0, 3).map(([y, s]) => ({ ...y, s }))) add(`pay-${x.id}`, x.s.bit ? `Set aside a bit ${G.mine.weeks === 1 ? "at a time" : "each week"} for ${x.label}` : `Set aside ${gbp(x.p)} for ${x.label}`, "tenant", w[x.s.i].to); }
  return out;
}
const planRows = (g, t) => t.slots.filter((w) => w.items.length).map((w) => [`${w.name}${w.when ? ` (${w.when})` : ""}`, w.items.map(({ x, p }) => `${x.label} ${gbp(p)}`).join(", ")]);
export function lines(d, { first = "They" } = {}) {
  const out = [], G = d.game ?? {}, m = G.mine, p = G.practice, leftW = (n) => (n < 0 ? `short by ${gbp(-n)}` : `${gbp(n)} left`);
  const want = (g, note, back) => { const c = CHANGES.filter(([k]) => g.change?.includes(k)).map(([, w]) => lc(w)), own = clean(g.own ?? "");
    if (c.length) out.push({ them: true, text: `${first} ${note}: ${list(c)}.`, back: `You ${back}: ${list(c)}.` });
    if (own) out.push({ them: true, text: `${first} ${note}, in their words: "${own}".`, back: `You ${back}, in your words: "${own}".` }); };
  if (ready(m)) { const t = tally(m), span = m.weeks === 1 ? "1 week" : `${m.weeks} weeks`, rows = planRows(m, t);
    if (t.placed) { const all = t.placed === t.of && done(m), what = (w) => `${all ? "Made" : "Started"} a plan for ${w} own money until payday (${gbp(m.pot)} for ${span} from ${dm(m.start)})${all ? "" : `, not finished: ${t.placed} of ${t.of} things planned`}: ${rows.map(([w2, x]) => `${w2}: ${x}`).join("; ") || "nothing placed yet"}. ${leftW(t.real)[0].toUpperCase()}${leftW(t.real).slice(1)}.`;
      out.push({ text: what("their"), back: what("your") });
      if (t.out.length) out.push({ text: `Did not fit in the plan, to talk about: ${list(t.out.map((x) => `${x.label} (${gbp(x.p)})`))}.`, back: `Didn't fit in, to talk about: ${list(t.out.map((x) => x.label))}.` });
      if (t.evs.length) { const s = `Practised ${t.evs.length} pretend surprise${t.evs.length > 1 ? "s" : ""} in the plan (not real spending): with ${t.evs.length > 1 ? "them" : "it"}, ${leftW(t.left)}.`; out.push({ text: s, back: s }); }
      if (done(m)) want(m, "said about their own plan", "said about your plan"); } }
  if (p) { const t = tally(p);
    if (t.placed || t.evs.length) { const s = (whose) => `Practised making a made-up person's money last until payday (practice game, not ${whose} own money): ${t.placed} of ${t.of} bills planned${t.evs.length ? `, ${t.evs.length} surprise${t.evs.length > 1 ? "s" : ""} dealt with` : ""}.`;
      out.push({ text: s("their"), back: s("your") });
      if (done(p)) want(p, "said this could help with their own money", "said this could help with your own money"); } }
  return out;
}
export function takeaway(d) {
  const m = d.game?.mine; if (!ready(m) || !tally(m).placed) return null;
  const t = tally(m); return { title: "My plan until payday", rows: [["To start", gbp(m.pot)], ...planRows(m, t), ...(t.out.length ? [["To talk about", t.out.map((x) => x.label).join(", ")]] : []), [t.real < 0 ? "Short by" : "Left", gbp(Math.abs(t.real))]] };
}
export function nextUp(d) {
  const g = goOf(d), t = ready(g) && tally(g);
  return !t ? "Put how much you have, then start the game" : g.step === "end" ? "See how it went" : g.step === "real" ? "Say what you would change" : t.phase === "ev" ? "Choose what to do about the surprise" : t.phase === "after" ? "Go on to the next part"
    : g.pick ? "Tap a place for the card" : t.hand.length ? "Pick up a card, then tap where it goes" : `Tap ${t.slots[t.round].name} done`;
}
