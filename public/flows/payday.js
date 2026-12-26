// "Make it to payday": the game inside Sort out my money (activityview.js draws it above the money board and hands it each tap).
// The money sits in a pot. Each bill goes on a week (or a day) until payday and the pot goes down; now and then a pretend
// surprise turns up with two or three ways to deal with it. No losing, no score, and nothing is ever said about spending
// less on food or heat. Two separate goes are kept: "mine" (their own figures, copied from the board, which is never changed
// by the game) and "practice" (a made-up person). The note says which is which, and that the surprises were pretend.
// Saved with the money board: act.data.budget.game = { on, as: "mine"|"practice", mine, practice }.
import { esc, list, clean, tap, taps } from "./kit.js";
import { pence } from "./debts.js";

export const SPREAD = "all", OUT = "out"; // a bit in each week; can't fit it in
const gbp = (p) => `${p < 0 ? "-" : ""}£${Math.floor(Math.abs(p) / 100).toLocaleString("en-GB")}${p % 100 ? `.${String(Math.abs(p) % 100).padStart(2, "0")}` : ""}`;
const lc = (w) => w[0].toLowerCase() + w.slice(1);
const boxed = (p) => (Number.isInteger(p) ? (p % 100 ? (p / 100).toFixed(2) : String(p / 100)) : "");

// Pretend surprises. Each choice: what they do, what it does to the pot (pence), what is said back. All amounts are made up.
export const SURPRISES = [
  { id: "fridge", what: "The fridge is nearly empty.", art: "Food", ways: [["Do a big shop", -2500, "Food comes first."], ["Get a few bits", -1000, "That keeps you going."], ["Ask about help with food", 0, "Good to ask. Your worker can look with you."]] },
  { id: "mate", what: "A mate asks to borrow £20.", art: "Money", ways: [["Lend £20", -2000, "Kind. Agree when you'll get it back."], ["Lend £5", -500, "A smaller amount is fine too."], ["Say not this time", 0, "It's OK to say no."]] },
  { id: "bus", what: "The bus fare went up.", art: "Money", ways: [["Pay the new fare", -600, "You still get where you need to be."], ["Ask about a cheaper ticket", -300, "Worth asking."], ["Go on foot when you can", 0, "Only if it suits you."]] },
  { id: "cold", what: "It gets really cold.", art: "Gas", ways: [["Put the heating on more", -1000, "Keeping warm matters."], ["Warm one room", -500, "One warm room helps."], ["Ask about help with heating", 0, "Good to ask. Your worker can look with you."]] },
  { id: "refund", what: "A shop gives you £10 back.", art: "Money", ways: [["Put it in the pot", 1000, "That gives you a bit more room."], ["Have something nice", 0, "You're allowed a treat."]] },
  { id: "washer", what: "The washing machine breaks.", art: "Bill", ways: [["Use the launderette", -800, "Clean clothes, sorted."], ["Wash a few things by hand", 0, "That works for now."], ["Report it today", 0, "The sooner it's reported, the better."]] },
  { id: "birthday", what: "It's a friend's birthday.", art: "Money", ways: [["Buy a card and a cake", -800, "A nice thing to do."], ["Make a card", 0, "They'll like that."]] },
  { id: "data", what: "Your phone runs out of data.", art: "Phone", ways: [["Top it up", -1000, "Now people can reach you."], ["Use free wifi for now", 0, "That works for now."]] },
  { id: "shoes", what: "Your shoes let the rain in.", art: "Money", ways: [["Buy a new pair", -2000, "Dry feet matter."], ["Try a charity shop", -600, "Good places to look."], ["Wait until payday", 0, "That can work too."]] },
];
// What they'd like to do for real. [id, words on the button, the action it could become ("" = none)]
export const CHANGES = [["keep", "Keep it as it is", ""], ["first", "Pay bills first", "Pay my bills first, as soon as my money comes in"], ["back", "Keep a bit back for surprises", "Keep a bit of money back for surprises"],
  ["help", "Ask for help with a bill", "Ask for help with a bill"], ["no", "Say no to lending", "Say no when I can't lend money"]];
const COMMON = ["Food", "Rent", "Gas and electric", "Phone", "Travel"];
const WEEKS = [["1", "1 week"], ["2", "2 weeks"], ["3", "3 weeks"], ["4", "4 weeks"]];
export const PRETEND = "Ash";
const practiceGo = (n = 0) => ({ step: "play", pot: 27000, weeks: 4, n, ev: {}, change: [], own: "", items: [["rent", "Rent top-up", 4000], ["energy", "Gas and electric", 4000], ["food", "Food", 10000], ["phone", "Phone", 1500], ["bus", "Bus fares", 2400], ["nice", "Something nice", 1500]].map(([id, label, p]) => ({ id, label, p, at: "" })) });

// ---------- The rules (pence are whole numbers, so the pot always adds up) ----------
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const plusDays = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const dm = (iso, o = { day: "numeric", month: "short" }) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { ...o, timeZone: "UTC" });
// One week to go: seven days. Longer: whole weeks. Practice has no dates.
export function slots(g) {
  const days = g.weeks === 1, n = days ? 7 : g.weeks;
  return Array.from({ length: n }, (_, i) => { if (!g.start) return { name: days ? `Day ${i + 1}` : `Week ${i + 1}`, when: "", from: "", to: "" };
    const from = plusDays(g.start, days ? i : i * 7), to = days ? from : plusDays(from, 6);
    return days ? { name: i ? dm(from, { weekday: "short", day: "numeric" }) : "Today", when: "", from, to } : { name: `Week ${i + 1}`, when: `${dm(from)} to ${dm(to)}`, from, to }; });
}
export const inGame = (g) => (g.items ?? []).filter((x) => Number.isInteger(x.p) && !x.skip);
const isSlot = (g, at) => /^\d$/.test(at ?? "") && +at < slots(g).length;
export const settled = (g, x) => x.at === SPREAD || x.at === OUT || isSlot(g, x.at);
// Shared out over the weeks to the penny: the first weeks take the odd pennies.
export const share = (p, n, i) => Math.floor(p / n) + (i < p % n ? 1 : 0);
// The surprises for this go: up to three, one after every few things placed. Another go brings different ones.
export function surprises(g) {
  const n = inGame(g).length, k = Math.min(3, Math.floor(n / 2) || (n ? 1 : 0)), all = slots(g).length;
  return Array.from({ length: k }, (_, i) => { const s = SURPRISES[((g.n ?? 0) * 3 + i) % SURPRISES.length], way = s.ways[g.ev?.[s.id]];
    return { ...s, after: (i + 1) * Math.floor(n / k), at: Math.min(all - 1, Math.floor((i * all) / k)), way, p: way?.[1] ?? 0 }; });
}
// { slots: [{name, when, items: [{x, p}], evs, after}], real (left by the plan alone), left (with the pretend surprises), placed, of, now (what is asked) }
export function tally(g) {
  const items = inGame(g), evs = surprises(g).filter((e) => e.way), all = slots(g), placed = items.filter((x) => settled(g, x)).length;
  let left = g.pot;
  const weeks = all.map((w, i) => { const mine = items.filter((x) => x.at === SPREAD || x.at === String(i)).map((x) => ({ x, p: x.at === SPREAD ? share(x.p, all.length, i) : x.p })), here = evs.filter((e) => e.at === i);
    left += here.reduce((t, e) => t + e.p, 0) - mine.reduce((t, m) => t + m.p, 0);
    return { ...w, items: mine, evs: here, after: left }; });
  const due = surprises(g).find((e) => !e.way && placed >= e.after), next = items.find((x) => !settled(g, x));
  return { slots: weeks, left, real: left - evs.reduce((t, e) => t + e.p, 0), evs, placed, of: items.length, out: items.filter((x) => x.at === OUT), now: due ? { ev: due } : next ? { item: next } : { done: true } };
}
export const begun = (d) => !!(d.game?.mine || d.game?.practice);
const ready = (g) => g && g.step !== "setup" && Number.isInteger(g.pot);
export const goOf = (d) => d?.game?.[d.game.as] ?? null;
// The week their bill day falls in, if the board has one.
const usual = (g, x) => (g.start && x.day ? slots(g).findIndex((w) => { for (let d = w.from; d <= w.to; d = plusDays(d, 1)) if (+d.slice(8) === x.day) return true; return false; }) : -1);

// Their own go, from the board: the amounts are copied, so changing them here never changes the board.
export function fromBoard(d, now = today()) {
  const inP = (d.income ?? []).reduce((t, x) => t + (x.p || 0), 0), weeks = 2;
  const g = { step: "setup", weeks, start: now, potText: "", n: 1, ev: {}, change: [], own: "", items: [] };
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
  if (k === "open") { if (!["mine", "practice"].includes(v)) return; G.as = v; G.on = true; G[v] ??= v === "mine" ? fromBoard(d) : practiceGo(); if (G[v].step === "setup") topUp(G[v], d); return true; }
  if (k === "skip") return (G.on = false), "This is the money board. Your game is kept.";
  if (!G.on || !g) return;
  if (k === "again" && G.as === "practice") return (G.practice = { ...practiceGo((g.n ?? 0) + 1), change: g.change, own: g.own }), "A new go, with new surprises."; // what they said about their own money is kept
  if (g.step === "setup") {
    if (k === "weeks" && WEEKS.some(([w]) => w === v)) { if (+v === g.weeks) return; const was = g.weeks; g.weeks = +v;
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
      g.pot = pot; g.start ||= today(); for (const x of g.items) x.p = x.skip ? null : pence(x.text); g.step = "play"; const blank = g.items.filter((x) => !x.skip && x.p === null).map((x) => x.label); return `${gbp(pot)} is in the pot.${blank.length ? ` No amount yet, so not in the game: ${list(blank)}.` : ""}`; }
    return;
  }
  const t = tally(g), say = (x) => { const n = tally(g).left; return `${x} ${n < 0 ? `Short by ${gbp(-n)}.` : `${gbp(n)} left.`}`; };
  if (k === "setup" && G.as === "mine") return (g.step = "setup"), topUp(g, d), true;
  if (k === "put" && g.step === "play" && t.now.item) return put(g, t.now.item, v, say, me);
  if (k === "drop" && g.step === "play") { const [id, at] = v.split("|"), x = inGame(g).find((y) => y.id === id); return x && put(g, x, at, say, me); }
  if (k === "back") { const x = inGame(g).find((y) => y.id === v); if (!x || !settled(g, x)) return; x.at = ""; g.step = "play"; return say(`${x.label} is back with you.`); }
  if (k === "unev") { if (!(v in (g.ev ?? {}))) return; delete g.ev[v]; g.step = "play"; return "Choose again."; }
  if (k === "way" && t.now.ev) { const w = t.now.ev.ways[v]; if (!w) return; (g.ev ??= {})[t.now.ev.id] = +v; return say(w[2]); }
  if (k === "end" && t.now.done) return (g.step = "end"), t.left < 0 ? `Short by ${gbp(-t.left)}. Good to know now.` : `You made it to payday with ${gbp(t.left)} left.`;
  if (k === "play") return (g.step = "play"), true;
  if (k === "change" && CHANGES.some(([c]) => c === v)) { const had = g.change.includes(v); g.change = v === "keep" ? (had ? [] : ["keep"]) : had ? g.change.filter((c) => c !== v) : [...g.change.filter((c) => c !== "keep"), v]; return true; }
}
function put(g, x, at, say, me) {
  if (at !== SPREAD && at !== OUT && !isSlot(g, at)) return;
  x.at = at;
  if (at === OUT) return g.start ? `OK. ${x.label} is one to talk about with ${me || "your worker"}.` : `OK. ${x.label} stays out for now.`; // practice has no dates
  return say(`${x.label}: ${at === SPREAD ? (g.weeks === 1 ? "a bit each day" : "a bit each week") : slots(g)[at].name}.`);
}
// Typing is kept as typed (no redraw), and checked on Start.
export function input(d, id, value) {
  const g = goOf(d); if (!g) return false;
  if (id === "g-pot") g.potText = value; else if (id === "g-new") g.newText = value; else if (id === "g-own") g.own = value;
  else { const x = g.items.find((y) => id === `g-p-${y.id}`); if (!x) return false; x.text = value; }
  return true;
}
// Which screen this is: when it changes, the frame moves focus to the new heading.
export const at = (d) => { const g = d.game?.on && goOf(d); if (!g) return "board"; const t = g.step === "play" && tally(g); return t ? `${d.game.as}:${t.now.ev ? `ev-${t.now.ev.id}` : t.now.done ? "done" : "play"}` : `${d.game.as}:${g.step}`; };
// How the pot stood just before a tap, so the next screen can slide from there and show the difference.
export const before = (d) => { const g = d.game?.on && goOf(d); if (!ready(g)) return null; const t = tally(g); return { as: d.game.as, left: t.left, item: t.now.item?.id }; };

// ---------- The screens ----------
const level = (s) => Math.max(0, Math.min(1, s)).toFixed(3);
// A jar of money. The fill is one shape scaled up and down (transform only); it slides from the last level to this one.
const jar = (g, left, from) => `<svg class="art pd-jar${left < 0 ? " low" : ""}" viewBox="0 0 80 96" aria-hidden="true" focusable="false"><path class="p" d="M22 16h36v8c10 4 14 10 14 20v34a12 12 0 0 1-12 12H20A12 12 0 0 1 8 78V44c0-10 4-16 14-20z"/>
  <clipPath id="pd-clip"><path d="M22 24c-8 4-11.500 10-11.500 20v34a9.500 9.500 0 0 0 9.500 9.500h40a9.500 9.500 0 0 0 9.500-9.500V44c0-10-3.500-16-11.500-20z"/></clipPath>
  <g clip-path="url(#pd-clip)"><rect class="pd-fill" x="8" y="26" width="64" height="62" style="--to:${level(left / Math.max(1, g.pot))};--from:${level(from ?? left / Math.max(1, g.pot))}"/></g>
  <rect class="b" x="18" y="7" width="44" height="10" rx="4"/><path class="o" d="M46 48c-8-5-13 0-11 8s-1 10-3 12h16M31 59h12"/></svg>`;
const potBar = (g, t, fx) => `<div class="pd-pot${t.left < 0 ? " low" : ""}">${jar(g, t.left, fx.from)}<div class="pd-pot-t"><span class="pd-pot-l">${t.left < 0 ? "Short by" : "In the pot"}</span><b>${esc(gbp(Math.abs(t.left)))}</b><span>${t.placed} of ${t.of} planned</span></div>
  ${fx.diff ? `<span class="pd-diff" aria-hidden="true">${fx.diff < 0 ? "−" : "+"}${esc(gbp(Math.abs(fx.diff)))}</span>` : ""}
  <ol class="gm-dots" aria-hidden="true">${Array.from({ length: t.of }, (_, i) => `<li${i < t.placed ? ' class="on"' : ""}></li>`).join("")}<li class="end${t.now.done ? " on" : ""}"></li></ol></div>`;
export const top = (tag, title) => `<div class="gm-top"><span class="gm-tag">${tag}</span>${tap("skip", "", "Skip the game", "btn ghost sm")}</div>${title ? `<h2 tabindex="-1" data-focus>${title}</h2>` : ""}`;
export const said = (fx) => (fx.msg ? `<p class="gm-say">${esc(fx.msg)}</p>` : "");
const tagOf = (as) => (as === "practice" ? `Practice. ${PRETEND} and the money are made up.` : "Your own money");

// The way in, at the top of the money board.
export function start(d) {
  const G = d.game ?? {}, some = G.mine || G.practice, mine = G.mine, done = mine?.step === "end";
  return `<section class="gm-start" id="act-game" tabindex="-1" aria-labelledby="gm-h">${jar({ pot: 100 }, 70)}<div><h2 id="gm-h">Make it to payday</h2><p>Plan your money week by week. Watch the pot. Deal with a few surprises.</p></div>
    <div class="gm-go">${tap("open", "mine", done ? "See my plan" : mine ? "Carry on with my plan" : "Play with my money", some ? "btn ghost" : "btn")}${tap("open", "practice", G.practice ? "Back to practice" : "Practise with a made-up person")}</div></section>
    <h2 class="gm-or">Or use the money board</h2>`;
}
export function view(d, ui) {
  const G = d.game, g = goOf(d), b = ui.fx?.before?.as === G.as && ready(g) ? ui.fx.before : null;
  const fx = { msg: ui.fx?.msg, from: b ? b.left / g.pot : undefined, diff: b ? tally(g).left - b.left : 0, last: b?.item };
  const body = g.step === "setup" ? setupView(d, g, fx) : g.step === "end" ? endView(d, g, fx, ui) : playView(G, g, fx, ui);
  return `<section class="gm gm-pay" id="act-game" tabindex="-1" aria-label="Make it to payday">${body}</section>`;
}
function setupView(d, g, fx) {
  const free = COMMON.filter((w) => !g.items.some((x) => x.label.toLowerCase() === w.toLowerCase()));
  return `${top(tagOf("mine"), "How much until payday?")}
    <div class="act-f"><label class="label" for="g-pot">Money you have until payday</label><span class="gm-money"><span aria-hidden="true">£</span><input id="g-pot" inputmode="decimal" autocomplete="off" maxlength="10" value="${esc(g.potText)}" data-enter="gamego"></span></div>
    <div class="label" id="pd-when">When is payday?</div>${taps("weeks", WEEKS, String(g.weeks), "When is payday?")}
    <h3>What do you need to pay for before then?</h3><p class="muted act-small">Change any amount. This does not change your money board.</p>
    ${g.items.length ? `<ul class="pd-set">${g.items.map((x) => `<li${x.skip ? ' class="off"' : ""}><label for="g-p-${esc(x.id)}">${esc(x.label)}</label><span class="gm-money"><span aria-hidden="true">£</span><input id="g-p-${esc(x.id)}" inputmode="decimal" autocomplete="off" maxlength="10" value="${esc(x.text)}" placeholder="?"${x.skip ? " disabled" : ""} data-enter="gamego"></span>
      ${tap("leave", x.id, x.skip ? "Put back" : "Leave out", "btn ghost sm", ` aria-label="${x.skip ? "Put back" : "Leave out"} ${esc(x.label)}"`)}</li>`).join("")}</ul>` : ""}
    ${free.length ? `<div class="chips tap" role="group" aria-label="Add something to pay for">${free.map((w) => tap("add", w, `+ ${esc(w)}`, "chip")).join("")}</div>` : ""}
    <div class="act-addrow"><label class="sr" for="g-new">Something else to pay for</label><input id="g-new" maxlength="40" autocomplete="off" placeholder="Something else" value="${esc(g.newText ?? "")}" data-enter="gameadd">${tap("add", "", "Add")}</div>
    ${said(fx)}<div class="gm-end">${tap("start", "", "Fill the pot", "btn")}</div>`;
}
const weekList = (g, t, now, ui) => { const tip = now ? usual(g, now) : -1;
  return `<ol class="pd-weeks">${t.slots.map((w, i) => { const line = `<span class="pd-wn"><b>${esc(w.name)}</b>${w.when ? `<span>${esc(w.when)}</span>` : ""}${i === tip ? '<span class="pill soft">Usual day</span>' : ""}</span><span class="pd-wl${w.after < 0 ? " low" : ""}">${w.after < 0 ? "short" : "left"} <b>${esc(gbp(Math.abs(w.after)))}</b></span>`;
    return `<li>${now ? tap("put", String(i), line, "pd-week", ` data-gdrop="${i}" aria-label="Put ${esc(now.label)} in ${esc(w.name)}${w.when ? `, ${esc(w.when)}` : ""}. ${w.after < 0 ? "Short by" : "Left"} ${esc(gbp(Math.abs(w.after)))} now."`) : `<div class="pd-week">${line}</div>`}
      ${w.items.length || w.evs.length ? `<ul class="pd-in">${w.items.map(({ x, p }) => `<li>${ui.still ? `<span class="pd-chip">${esc(x.label)} ${esc(gbp(p))}</span>` : tap("back", x.id, `${esc(x.label)} ${esc(gbp(p))} <span aria-hidden="true">↺</span>`, `pd-chip${x.id === ui.last ? " new" : ""}`, ` draggable="true" data-gdrag="${esc(x.id)}" aria-label="Take back ${esc(x.label)}, ${esc(gbp(p))}, from ${esc(w.name)}"`)}</li>`).join("")}
        ${w.evs.map((e) => { const words = `Pretend: ${esc(lc(e.way[0]))}${e.p ? ` ${esc(gbp(Math.abs(e.p)))}${e.p > 0 ? " in" : ""}` : ""}`;
          return `<li>${ui.still ? `<span class="pd-chip pretend">${words}</span>` : tap("unev", e.id, `${words} <span aria-hidden="true">↺</span>`, "pd-chip pretend", ` aria-label="Choose again: ${esc(e.what)}"`)}</li>`; }).join("")}</ul>` : ""}</li>`; }).join("")}</ol>`; };
const outList = (t, still) => (t.out.length ? `<p class="pd-out"><b>To talk about:</b> ${t.out.map((x) => (still ? esc(x.label) : tap("back", x.id, `${esc(x.label)} ${esc(gbp(x.p))} <span aria-hidden="true">↺</span>`, "pd-chip", ` aria-label="Take back ${esc(x.label)}"`))).join(still ? ", " : " ")}</p>` : "");
function playView(G, g, fx, ui) {
  const t = tally(g), { ev, item } = t.now, each = g.weeks === 1 ? "each day" : "each week";
  const ask = ev ? `<div class="gm-card pretend" data-key="${esc(ev.id)}"><span class="gm-pretend">Pretend surprise</span><div class="gm-card-h"><span class="gm-pic">${ui.tileArt(ev.art)}</span><h2 tabindex="-1" data-focus>${esc(ev.what)}</h2></div>
      <div class="gm-ways">${ev.ways.map(([w, p], i) => tap("way", String(i), `<span>${esc(w)}</span><b>${p ? `${p < 0 ? "−" : "+"}${esc(gbp(Math.abs(p)))}` : "£0"}</b>`, "gm-way")).join("")}</div></div>`
    : item ? `<div class="gm-card" draggable="true" data-gdrag="${esc(item.id)}" data-key="${esc(item.id)}"><div class="gm-card-h"><span class="gm-pic">${ui.tileArt(item.label)}</span><h2 tabindex="-1" data-focus>${esc(item.label)} <span class="pd-amt">${esc(gbp(item.p))}</span></h2></div><p>${g.weeks === 1 ? "Which day?" : "Which week?"} Tap one.</p></div>`
    : `<div class="gm-card"><h2 tabindex="-1" data-focus>Everything has a place.</h2><p>${t.left < 0 ? "It comes out a bit short. You can move things, or look at it together." : "Happy with it? You can still move things."}</p>${tap("end", "", "See how it ends", "btn")}</div>`;
  return `${top(tagOf(G.as), "")}${potBar(g, t, fx)}${said(fx)}${ask}
    ${ev ? "" : `${weekList(g, t, item, { ...ui, last: fx.last })}${outList(t)}`}
    ${item && !ev ? `<div class="gm-row">${tap("put", SPREAD, `A bit ${each}`)}${tap("put", OUT, "Can't fit it in")}</div>` : ""}
    ${G.as === "mine" && !ev ? `<div class="gm-row">${tap("setup", "", "Change the amounts", "btn ghost sm")}</div>` : ""}`;
}
function endView(d, g, fx, ui) {
  const t = tally(g), mine = d.game.as === "mine", evs = t.evs.length > 0 && t.real !== t.left;
  const head = t.left < 0 ? `${mine ? "This plan" : `${PRETEND}'s plan`} is ${esc(gbp(-t.left))} short` : `${mine ? "You" : `${PRETEND}`} made it to payday`;
  const sugg = suggestions(d, ui.me).map((s) => `<li><span>${esc(s.text)}</span>${ui.suggestBtn(s.key)}</li>`).join("");
  return `${top(tagOf(d.game.as), "")}
    <div class="gm-finish${t.left < 0 ? " low" : ""}">${jar(g, t.left, fx.from)}<div><h2 tabindex="-1" data-focus>${head}</h2><p>${t.left < 0 ? "Good to see it now, while there's time to sort it." : `<b>${esc(gbp(t.left))}</b> still in the pot.`}</p>${evs ? `<p class="act-small">${mine ? "Without the pretend surprises" : "Without the surprises"}: ${t.real < 0 ? `${esc(gbp(-t.real))} short` : `${esc(gbp(t.real))} left`}.</p>` : ""}</div>${t.left < 0 ? "" : '<i class="gm-spark" aria-hidden="true"></i>'}</div>
    <h3>${mine ? "What would you change?" : "What could help with your own money?"}</h3>${taps("change", CHANGES.filter(([k]) => mine || k !== "keep").map(([k, w]) => [k, w]), g.change, mine ? "What would you change?" : "What could help with your own money?")}
    <div class="act-f"><label class="label" for="g-own">Something else (your words)</label><input id="g-own" maxlength="120" autocomplete="off" value="${esc(g.own ?? "")}"></div>
    ${sugg ? `<h3>Make it real</h3><ul class="gm-sugg">${sugg}</ul>` : ""}
    <details class="act-add"><summary>${mine ? "See my plan" : "See the plan"}</summary>${weekList(g, t, null, { ...ui, still: true })}${outList(t, true)}</details>
    <div class="gm-row">${tap("play", "", "Move things around")}${mine ? "" : tap("again", "", "Play again")}</div>
    <div class="gm-end">${mine ? tap("skip", "", "Done. Back to the money board", "btn") : tap("open", "mine", "Now try my own money", "btn")}</div>`;
}

// ---------- What goes further: agreed actions, the note, the takeaway ----------
// Offered, never added on their own: what they said they would change, what didn't fit, and the first few bills in the plan.
export function suggestions(d, me = "") {
  const out = [], G = d.game ?? {};
  const add = (key, text, owner = "tenant", due = "") => { if (!out.some((x) => x.text === text)) out.push({ key: `game-${key}`, text, owner, due, at: "act-game" }); };
  for (const as of ["mine", "practice"]) if (G[as]?.step === "end") for (const [k, , text] of CHANGES) if (text && G[as].change.includes(k)) add(k, text);
  if (G.mine?.step === "end") { const t = tally(G.mine), w = t.slots;
    for (const x of t.out) add(`talk-${x.id}`, `Talk to ${me || "my worker"} about ${x.label}`, "both");
    for (const x of inGame(G.mine).filter((y) => isSlot(G.mine, y.at)).sort((a, b) => a.at - b.at).slice(0, 3)) add(`pay-${x.id}`, `Set aside ${gbp(x.p)} for ${x.label}`, "tenant", w[x.at].to); }
  return out;
}
const planRows = (g, t) => t.slots.filter((w) => w.items.length).map((w) => [`${w.name}${w.when ? ` (${w.when})` : g.weeks === 1 && w.name === "Today" ? ` (${dm(w.from)})` : ""}`, w.items.map(({ x, p }) => `${x.label} ${gbp(p)}`).join(", ")]);
export function lines(d, { first = "They" } = {}) {
  const out = [], G = d.game ?? {}, m = G.mine, p = G.practice, leftW = (n) => (n < 0 ? `short by ${gbp(-n)}` : `${gbp(n)} left`);
  const want = (g, note, back) => { const c = CHANGES.filter(([k]) => g.change?.includes(k)).map(([, w]) => lc(w)), own = clean(g.own ?? "");
    if (c.length) out.push({ them: true, text: `${first} ${note}: ${list(c)}.`, back: `You ${back}: ${list(c)}.` });
    if (own) out.push({ them: true, text: `${first} ${note}, in their words: "${own}".`, back: `You ${back}, in your words: "${own}".` }); };
  if (ready(m)) { const t = tally(m), span = m.weeks === 1 ? "1 week" : `${m.weeks} weeks`, rows = planRows(m, t);
    if (t.placed) { const all = t.placed === t.of && m.step === "end", what = (w) => `${all ? "Made" : "Started"} a plan for ${w} own money until payday (${gbp(m.pot)} for ${span} from ${dm(m.start)})${all ? "" : `, not finished: ${t.placed} of ${t.of} things planned`}: ${rows.map(([w2, x]) => `${w2}: ${x}`).join("; ") || "nothing placed yet"}. ${leftW(t.real)[0].toUpperCase()}${leftW(t.real).slice(1)}.`;
      out.push({ text: what("their"), back: what("your") });
      if (t.out.length) out.push({ text: `Did not fit in the plan, to talk about: ${list(t.out.map((x) => `${x.label} (${gbp(x.p)})`))}.`, back: `Didn't fit in, to talk about: ${list(t.out.map((x) => x.label))}.` });
      if (t.evs.length) { const s = `Practised ${t.evs.length} pretend surprise${t.evs.length > 1 ? "s" : ""} in the plan (not real spending): with ${t.evs.length > 1 ? "them" : "it"}, ${leftW(t.left)}.`; out.push({ text: s, back: s }); }
      if (m.step === "end") want(m, "said about their own plan", "said about your plan"); } }
  if (p) { const t = tally(p);
    if (t.placed || t.evs.length) { const s = (whose) => `Practised making a made-up person's money last until payday (practice game, not ${whose} own money): ${t.placed} of ${t.of} bills planned${t.evs.length ? `, ${t.evs.length} surprise${t.evs.length > 1 ? "s" : ""} dealt with` : ""}.`;
      out.push({ text: s("their"), back: s("your") });
      if (p.step === "end") want(p, "said this could help with their own money", "said this could help with your own money"); } }
  return out;
}
export function takeaway(d) {
  const m = d.game?.mine; if (!ready(m) || !tally(m).placed) return null;
  const t = tally(m); return { title: "My plan until payday", rows: [["To start", gbp(m.pot)], ...planRows(m, t), ...(t.out.length ? [["To talk about", t.out.map((x) => x.label).join(", ")]] : []), [t.real < 0 ? "Short by" : "Left", gbp(Math.abs(t.real))]] };
}
export function nextUp(d) {
  const g = goOf(d), t = ready(g) && tally(g);
  return !t ? "Put how much you have, then fill the pot" : g.step === "end" ? "Say what you would change" : t.now.ev ? "Choose what to do about the surprise" : t.now.item ? `Pick a ${g.weeks === 1 ? "day" : "week"} for ${t.now.item.label}` : "See how it ends";
}
