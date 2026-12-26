// My real plan: the tenant's own private budget. The sums are in moneyplan.js, this file only asks and shows.
// Leaving (back, rehearse, ask) closes this part. The shell opens it again with an up-to-date home.plan.
import { esc, list as join, clean, REFUSED } from "../flows/kit.js";
import { gbp } from "../flows/debts.js";
import { EVERY, SAME_DAY, addDays, daysBetween, isDay, datesFor, chargeGone, workOut, whatIf } from "./moneyplan.js";
import { openAmount, jarArt, change as pieces, still } from "./coins.js";
import { openDays, pic } from "./tiles.js";

const ICON = {
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  back: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  pen: '<path d="m5 19 1-4L16 5l3 3L9 18z"/>',
  tick: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  down: '<path d="m6 9.5 6 6 6-6"/>',
  look: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 7.8v.2"/>',
  print: '<path d="M7 9V4h10v5M7 17H4V9h16v8h-3"/><path d="M7 14h10v6H7z"/>',
  swap: '<path d="M4 9h14l-3.5-3.5M20 15H6l3.5 3.5"/>',
  jar: '<path d="M8 4h8M9 4v3M15 4v3"/><rect x="6" y="7" width="12" height="13" rx="3"/><path d="M6 13h12"/>',
  bin: '<path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13"/>',
  play: '<path d="M4 12a8 8 0 1 0 2.5-5.8M4 4.5V8h3.5"/>',
  in: '<path d="M12 5v13M6.5 12.5 12 18l5.5-5.5"/>',
  out: '<path d="M12 19V6M6.5 11.5 12 6l5.5 5.5"/>',
  friends: '<circle cx="9" cy="8.5" r="3"/><path d="M3.5 19c.5-3.500 2.500-5 5.500-5s5 1.500 5.500 5M15 6a3 3 0 0 1 0 5.500M17 14.500c2 .6 3 2 3.500 4.500"/>',
  book: '<path d="M12 7c-2-1.500-5-2-8-1.500V18c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500V5.500C17 5 14 5.500 12 7zM12 7v12.500"/>',
};
const icon = (n) => `<svg class="pl-i" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICON[n]}</svg>`;
const SPEND = [["Food shop", "food"], ["Getting about", "bus"], ["Phone", "phone"], ["Toiletries", "soap"], ["Seeing family", "family"], ["Seeing friends", "friends"], ["A hobby", "hobby"], ["Music or film", "music"], ["Sport or gym", "gym"], ["Faith or culture", "book"]];
const INCOME = [["My next payment", "pay"], ["Wages", "wages"], ["From family or friends", "gift"], ["Money I'm owed", "owed"]];
const PICS = new Map([...SPEND, ...INCOME]), picOf = (x) => (x.kind === "charge" || !x.label ? "charge" : PICS.get(x.label) ?? "thing"); // their own words get a plain label
const PRIVATE = "Private. Your worker can't see this.";
const SETUP = ["now", "until", "income", "charge", "spend"], QUICK = ["label", "amount", "date"];

// ---------- Words ----------
const fmt = (o) => { const f = new Intl.DateTimeFormat("en-GB", { ...o, timeZone: "UTC" }); return (d) => f.format(new Date(`${d}T12:00:00Z`)).replace(",", ""); };
const longDay = fmt({ weekday: "long", day: "numeric", month: "long" }), shortDay = fmt({ weekday: "short", day: "numeric", month: "short" });
const cap = (s) => s && s[0].toUpperCase() + s.slice(1);
const money = (p) => gbp(Math.abs(p)) + (p % 100 ? "" : ".00");
const left = (p) => `${money(p)} ${p < 0 ? "short" : "left"}`;
const often = (k) => EVERY.find(([e]) => e === k)?.[1].toLowerCase() ?? "";
const beforeNext = (b) => (b.next ? `before your next money on ${longDay(b.next.date)}` : `to last until ${longDay(b.rows.at(-1).date)}`);
const headline = (b) => `${money(b.available.pence)} ${b.available.pence < 0 ? "short" : "available"} ${beforeNext(b)}.`;
// The tenant's own day, not the UTC one: just after midnight in summer they differ.
const localDay = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
let made = 0;
const newId = () => `m${Date.now().toString(36)}${(made++).toString(36)}`;

// ---------- The days: what the calendar in tiles.js needs to know ----------
// was: the plan before a change, so the old level can be marked on each jar.
const jarsOf = (b, was = null) => new Map(b.rows.map((r, i) => [r.date, { v: r.sure, hoped: r.hoped, was: was ? was.rows[i]?.sure ?? null : null }]));
const rowOf = (b, d) => b.rows[daysBetween(b.rows[0].date, d)];
const marksOf = (b) => (d) => { const r = rowOf(b, d); return r ? { in: r.in.map(picOf), out: r.out.map(picOf) } : {}; };
const weeksFor = (from, until) => { const n = Math.ceil((daysBetween(from, until) + 1 + ((new Date(`${from}T12:00:00Z`).getUTCDay() + 6) % 7)) / 7); return n > 5 ? 4 : n; };

export function openPlan(root, { home = null, onSave, onDelete, onBack, onRehearse, onAsk } = {}) {
  const today = localDay(), provider = home?.provider?.charge ?? {}, record = home?.provider?.onRecord ?? null, ctl = new AbortController();
  const chargeName = provider.label ?? "Service charge", includes = provider.includes ?? ["electricity"], included = includes.length ? `${cap(join(includes))} is included` : "";
  const fresh = () => ({ v: 1, now: 0, from: today, until: addDays(today, 7), income: [], charge: null, spend: [], aside: null });
  let plan = home?.plan ? structuredClone(home.plan) : fresh(), stored = !!home?.plan, kept = JSON.stringify(plan);
  // step + queue: questions asked in a row (first time, or bringing an old plan up to date). No step: one thing opened from the plan.
  let setup = !stored, queue = setup ? SETUP.slice(1) : [], step = setup ? SETUP[0] : null, screen = "", item = null, change = null;
  let err = null, typed = {}, saving = false, saveErr = "", pick = 0, shown = null, first = true, opener = "", flexOnly = false;
  const open = new Set(); // the parts of the plan they have opened out
  // The wallet and the days on this screen, and the jars as they last stood, so the next picture can move on from there.
  let parts = [], amt = null, days = null, touched = false, own = false, stood = null;

  root.innerHTML = `<div class="pl"><header class="pl-top"><div class="pl-nav"><button type="button" class="pl-back" data-do="back">${icon("back")}<span>Back</span></button></div>
    <div class="pl-name"><h1 tabindex="-1"><span class="pl-book">${icon("book")}</span>My real plan</h1><p class="pl-label-tag">${icon("lock")}<span>${home ? PRIVATE : "Only on this screen. Nothing is kept or sent."}</span></p></div></header>
    <p class="pl-live" role="status"></p><div class="pl-view"></div><dialog class="pl-dialog" aria-labelledby="pl-dt"></dialog></div>`;
  const shell = root.firstElementChild, view = shell.querySelector(".pl-view"), live = shell.querySelector("[role=status]"), dialog = shell.querySelector("dialog");
  // seen: shown and read out. heard: only read out, because the screen already shows it.
  const say = (seen, heard = "") => { live.innerHTML = ""; setTimeout(() => (live.innerHTML = `${seen ? `${icon("tick")}<span>${esc(seen)}</span>` : ""}${heard ? `<span class="pl-sr"> ${esc(heard)}</span>` : ""}`), 60); };
  const changed = () => JSON.stringify(plan) !== kept;
  const typing = () => touched || [...view.querySelectorAll("form input:not([type=checkbox]), form textarea")].some((x) => x.value !== x.defaultValue);
  const close = () => { ctl.abort(); drop(); if (dialog.open) dialog.close(); };

  // ---------- Fields ----------
  // Each has its question, how it is answered, and how it is read. Adding asks them one by one. Changing shows them as a list to pick from.
  const name = () => item.v.label || chargeName;
  // A wallet or a calendar is put on the page as a gap here, then opened in it once the page is drawn.
  const put = (open, o) => `<div class="pl-w" data-w="${parts.push({ open, o }) - 1}"></div>`;
  const wallet = (label, value, hint = "") => `${hintP(hint)}${put(openAmount, { value: value ?? 0, label, onChange: () => { touched = true; } })}`;
  const tile = (k, v, w, p, on = null, note = "") => `<button type="button" class="ti-tile" data-do="pick" data-k="${k}" data-v="${esc(v)}"${on == null ? "" : ` aria-pressed="${on}"`}>${pic(p)}<span>${esc(w)}${note ? `<small>${note}</small>` : ""}</span></button>`;
  const choice = (key, options) => `<div class="ti-tiles ti-two">${options.map(([v, w, p]) => tile(key, v, w, p, item.edit ? String(item.v[key]) === v : null)).join("")}</div>`;
  const wrong = (key) => (err?.key === key ? `<div class="pl-err" id="pl-err-${key}" role="alert">${icon("look")}<p>${esc(err.text)}</p></div>` : "");
  const about = (key) => (err?.key === key ? ` aria-describedby="pl-err-${key}" aria-invalid="true"` : "");
  const hintP = (t) => (t ? `<p class="pl-hint">${esc(t)}</p>` : "");
  const small = (key, w) => `<label class="pl-label" for="pl-${key}">${esc(w)}</label>`;
  const wordsBox = (label, value, button = "") => `<div class="pl-field pl-own">${small("label", label)}<div><input class="pl-in" id="pl-label" name="label" maxlength="40" autocomplete="off" enterkeyhint="next" value="${esc(value ?? "")}"${about("label")}>${button}</div>${wrong("label")}</div>`;
  const things = (list, on = null) => `<div class="ti-tiles">${(list === "spend" ? SPEND : INCOME).map(([w, p]) => tile("label", w, w, p, on == null ? null : w === on)).join("")}<button type="button" class="ti-tile" data-do="own" aria-expanded="${own}">${pic("own")}<span>My own words</span></button></div>`;
  // The days with a jar on each, showing the money there is now. hand: what they are carrying.
  const board = (b, o = {}) => put(openDays, { from: plan.from, today, jars: b && jarsOf(b, o.was), marks: b ? marksOf(b) : undefined, words: b ? wordsFor(b) : undefined, ...o });
  const wordsFor = (b) => (d) => { const x = rowOf(b, d); return x ? [left(x.sure), x.hoped !== x.sure && `${left(x.hoped)} if all the money comes`, ...x.in.map((i) => `${i.label} ${money(i.pence)} in${i.sure ? "" : ", not sure yet"}`), ...x.out.map((i) => `${i.kind === "charge" ? chargeName : i.label} ${money(i.pence)} out`)].filter(Boolean).join(", ") : ""; };
  const filled = () => plan.now > 0 || plan.income.length || plan.spend.length || plan.charge;
  // Money lands on the day it is dropped on, then the next question comes.
  const landed = (then) => { const mine = days; setTimeout(() => { if (days === mine) then(); }, still() ? 0 : 340); };
  const pickOne = (v) => (v == null ? { text: "Pick one." } : { v: String(v) === "true" });
  const FIELD = {
    label: { ask: () => (item.list === "income" ? "What money is it?" : "What is it for?"), short: "What it is", pic: () => picOf(item.v), say: () => item.v.label,
      draw: () => { if (item.v.label && !PICS.has(item.v.label)) own = true; return things(item.list, item.v.label ?? null) + (own ? wordsBox("My own words", typed.label ?? (PICS.has(item.v.label) ? "" : item.v.label)) : ""); },
      read: (v) => { const t = clean(v, 40); return t === null ? { text: REFUSED } : t ? { v: t } : { text: "Type a name for it, like Food." }; } },
    amount: { ask: () => `How much is ${item.list === "charge" ? "your service charge" : `“${name()}”`}?`, short: "How much", pic: () => "money", say: () => money(item.v.amount),
      draw: () => wallet("Amount", item.v.amount ?? item.last, item.list === "charge" && included ? `${included}, so you don't need to add it.` : ""), read: (p) => (p < 1 ? { text: "That is £0. Put some money down first." } : { v: p }) },
    date: { ask: () => (item.list === "charge" ? "When is it next due?" : item.list === "income" ? "When does it come?" : `When is “${name()}”?`), short: "When", pic: () => "date", say: () => longDay(item.v.date),
      draw: () => { const b = filled() && !item.was ? workOut(plan) : null; return board(b, { value: item.v.date ?? "", check: dateWrong, hand: { pence: item.v.amount, pic: picOf(item.v) }, typed: "The day", label: FIELD.date.ask(), onPick: (d) => landed(() => answer("date", d)) }); },
      read: (v) => { const t = isDay(v) ? dateWrong(v) : "Pick a day."; return t ? { text: t } : { v }; } },
    every: { ask: () => "How often?", short: "How often", pic: () => `every-${item.v.every}`, say: () => cap(often(item.v.every)), draw: () => choice("every", (item.list === "charge" ? EVERY.slice(1) : EVERY).map(([k, w]) => [k, w, `every-${k}`])), read: (v) => (EVERY.some(([k]) => k === v) ? { v } : { text: "Pick how often." }) },
    sure: { ask: () => "Are you sure it will come?", short: "Will it come?", pic: () => (item.v.sure ? "sure" : "unsure"), say: () => (item.v.sure ? "Sure" : "Not sure yet"), draw: () => choice("sure", [["true", "Yes, I'm sure", "sure"], ["false", "I'm not sure this will come", "unsure"]]), read: pickOne },
    flexible: { ask: () => `Could “${name()}” move or change if it had to?`, short: "Could it move?", pic: () => (item.v.flexible ? "moves" : "fixed"), say: () => (item.v.flexible ? "Yes, it could" : "No, it's fixed"), draw: () => choice("flexible", [["true", "Yes, it could", "moves"], ["false", "No, it's fixed", "fixed"]]), read: pickOne },
    paid: { ask: () => `Have you already paid the one due on ${longDay(item.v.date)}?`, short: "Already paid?", pic: () => (item.v.paid ? "paid" : "topay"), say: () => (item.v.paid ? "Yes, it's paid" : "Not yet"), draw: () => choice("paid", [["true", "Yes, it's paid", "paid"], ["false", "Not yet", "topay"]]), read: pickOne },
  };
  const FIELDS = { income: ["label", "amount", "date", "every", "sure"], spend: ["label", "amount", "date", "every", "flexible"], charge: ["amount", "every", "date", "paid"] };
  // A repeating payment may have started before today, so its old first date is fine. A service charge can be one that has already gone by.
  const dateWrong = (d) => (d === item.was?.date || d === item.was?.next ? "" : d < plan.from && item.list !== "charge" ? "That day has gone. Pick today or a later day." : Math.abs(daysBetween(plan.from, d)) > 366 ? "Pick a day in the next 12 months." : "");
  // preview: show what it changes before anything changes. back: the screen to return to.
  function startItem(list, { from = null, back = list, preview = false, preset = {} } = {}) {
    const quick = preview && !from && list === "spend";
    item = { list, back, preview, edit: !!from, one: null, was: from, i: 0, last: 0, fields: quick ? QUICK : FIELDS[list],
      v: from ? { ...from, amount: from.pence, date: from.date ?? from.next } : { ...(quick && { every: "once", flexible: true }), ...preset } };
    unasked();
    go("item");
  }
  // One answer: say what is wrong with it, or go on to the next question (or back to the list, when changing one).
  function answer(k, v) {
    const a = FIELD[k].read(v);
    if (a.text) return fail(k, a);
    item.v[k] = a.v;
    if (k === "amount") item.last = a.v;
    if (item.edit) { item.one = null; return go("item", `.pl-row[data-k="${k}"]`); }
    item.i++;
    unasked();
    item.i >= item.fields.length ? finishItem() : go("item");
  }
  const unasked = () => { while (!item.edit && item.i < item.fields.length && item.v[item.fields[item.i]] != null) item.i++; };
  const leaveItem = () => (item.list === "charge" ? next() : go(item.back));
  function finishItem() {
    const { list, v, was } = item, p = v.amount;
    const c = list === "charge" ? { charge: { pence: p, every: v.every, next: v.date, paid: v.paid, from: v.from === "record" && p === record?.pence && v.every === record.every ? "record" : "me" } }
      : { list, item: { id: was?.id ?? newId(), label: v.label, pence: p, date: v.date, every: v.every, ...(list === "income" ? { sure: v.sure } : { flexible: v.flexible }) } };
    if (item.preview) { change = { ...c, back: item.back }; stood = null; return go("preview"); }
    apply(c, `${v.label ?? chargeName} ${was ? "changed" : "added"}.`);
    leaveItem();
  }
  function apply({ back: _, ...c }, msg) {
    const r = whatIf(plan, c);
    plan = r.plan;
    say(msg, headline(r.after));
  }
  function next() {
    step = queue.shift() ?? null;
    if (!step) setup = false;
    go(step ?? "result");
  }

  // ---------- Screens ----------
  const heading = (t) => `<h2 tabindex="-1">${esc(t)}</h2>`;
  const steps = () => (setup ? `<p class="pl-step"><span>Step ${SETUP.indexOf(step) + 1} of ${SETUP.length}</span><span class="pl-bar" aria-hidden="true">${SETUP.map((_, i) => `<i${i <= SETUP.indexOf(step) ? ' class="on"' : ""}></i>`).join("")}</span></p>` : "");
  const card = (body) => `<div class="pl-ask">${steps()}<form class="pl-card" novalidate>${body}</form>${setup ? soFar() : ""}</div>`;
  const link = ([d, w]) => `<button type="button" class="pl-quiet" data-do="${d}">${esc(w)}</button>`;
  const actions = (main, ...rest) => `<div class="pl-actions"><button type="submit" class="pl-btn pl-main">${esc(main)}</button>${rest.map(link).join("")}</div>`;
  const stepActions = () => actions(step ? "Next" : "Done", setup ? ["skip", "Skip for now"] : ["result", "Leave it as it was"]);
  const row = (act, label, note, value, i = "pen", k = "", v = "", p = "") => `<li><button type="button" class="pl-row" data-do="${act}" data-k="${k}" data-v="${esc(v)}">${p ? pic(p) : ""}<span class="pl-row-w"><b>${esc(label)}</b>${note ? `<small>${esc(note)}</small>` : ""}</span><span class="pl-num">${value}</span>${i === "pen" ? '<span class="pl-sr">, change</span>' : ""}${icon(i)}</button></li>`;
  const when = (x, first = cap) => `${x.every === "once" ? "" : `${first(often(x.every))}, from `}${shortDay(x.date)}`;
  const rows = (list) => plan[list].map((x) => row("edit", x.label, [when(x), list === "income" && !x.sure && "not sure it will come", list === "spend" && x.flexible && "could move", !datesFor(x.every, x.date, plan.from, plan.until).length && "not in these dates"].filter(Boolean).join(" · "), money(x.pence), "pen", list, x.id, picOf(x))).join("");
  function soFar() {
    const done = SETUP.slice(0, SETUP.indexOf(step)), out = [];
    if (done.includes("now")) out.push(["Money now", money(plan.now), "money"]);
    if (done.includes("until")) out.push(["Lasting until", shortDay(plan.until), "date"]);
    for (const x of plan.income) out.push([x.label, `+${money(x.pence)}`, picOf(x)]);
    if (plan.charge) out.push([chargeName, `−${money(plan.charge.pence)}`, "charge"]);
    for (const x of plan.spend) out.push([x.label, `−${money(x.pence)}`, picOf(x)]);
    return out.length ? `<aside class="pl-sofar" aria-label="Your plan so far"><h3>So far</h3><dl>${out.map(([a, v, p]) => `<div>${pic(p)}<dt>${esc(a)}</dt><dd class="pl-num">${v}</dd></div>`).join("")}</dl></aside>` : "";
  }
  const group = (list, title, hint) => card(`${heading(title)}<p class="pl-hint">${hint}</p>${plan[list].length ? `<ul class="pl-rows">${rows(list)}</ul>` : ""}${things(list)}${own ? wordsBox("My own words", typed.label, `<button type="submit" class="pl-btn">${icon("plus")}Add</button>`) : ""}
    <div class="pl-actions"><button type="button" class="pl-btn pl-main" data-do="done">${!step ? "Done" : plan[list].length ? "That's everything" : list === "income" ? "No, carry on" : "Nothing else"}</button></div>`);
  // Only what the practice week uses (withFigures in week.js): the money and the service charge. Nothing else leaves the plan.
  const copyList = () => [["now", "Money now", money(plan.now)],
    ...(plan.charge ? [["charge", `${chargeName}, ${often(plan.charge.every)}, ${plan.charge.paid ? "paid for" : "due"} ${shortDay(plan.charge.next)}`, `−${money(plan.charge.pence)}`]] : [])];

  const copyWords = (n) => (n ? `Copy ${n === 1 ? "this 1 thing" : `these ${n} things`} and start practice` : "Copy nothing and start practice");

  const SCREEN = {
    stale: () => card(`${heading("Is this still right?")}<p class="pl-lead">On ${longDay(plan.from)} you had <b>${money(plan.now)}</b>.</p><p>Things change, so it helps to check.</p>${actions("Put in what I have now", ["result", "Look at my old plan"])}`),
    now: () => card(`${heading("How much do you have now?")}${wallet("Money I can spend", plan.now, "Cash and bank together. None? Leave it at £0.")}${stepActions()}`),
    until: () => { const v = typed.until ?? (step ? "" : plan.until); return card(`${heading("How long does it need to last?")}<p class="pl-lead pl-span" role="status">${spanWords(v)}</p>${put(openDays, { value: v, from: plan.from, today, jars: spanJars(v), label: "The last day", check: (d) => readUntil(d).text ?? "", typed: "The last day",
      onPick: (d) => { typed.until = d; touched = true; days.show(spanJars(d), d); days.focus(); view.querySelector(".pl-span").textContent = spanWords(d); } })}${wrong("until")}${stepActions()}`); },
    income: () => group("income", plan.income.length ? "Is any more money coming in?" : "Is any money coming in?", "Only what you want to put in."),
    spend: () => group("spend", "What else matters to you?", plan.spend.length ? "Add as many as you like." : "Things you need, and things you enjoy."),
    charge: () => card(`${heading("Is this your service charge?")}<p class="pl-big"><b class="pl-num">${money(record.pence)}</b> ${often(record.every)}</p>
      <p class="pl-source">${icon("look")}<span>This came from ${esc(record.source ?? "our records")}${isDay(record.asOf) ? `, ${longDay(record.asOf)} ${record.asOf.slice(0, 4)}` : ""}.${included ? ` ${esc(included)}.` : ""}</span></p>
      <div class="pl-actions"><button type="submit" class="pl-btn pl-main">Yes, use this</button><button type="button" class="pl-btn" data-do="charge-own">No, it's different</button>${link(["skip", "Skip for now"])}</div>`),
    paid: () => card(`${heading("Is your service charge paid?")}<p class="pl-lead"><b>${money(plan.charge.pence)}</b> was due on ${longDay(chargeGone(plan.charge, today))}.</p><div class="ti-tiles ti-two">${[["true", "Yes, it's paid", "paid"], ["false", "Not yet", "topay"]].map(([v, w, p]) => tile("paid", v, w, p)).join("")}</div>`),
    item: () => {
      const f = item.one ?? item.fields[item.i], kick = item.preview ? '<p class="pl-kick">What if…?</p>' : "";
      if (!item.edit || item.one) return card(`${kick}${heading(FIELD[f].ask())}${FIELD[f].draw()}${wrong(f === "label" ? "" : f)}${f === "amount" || (f === "label" && own) ? actions(item.edit ? "Done" : "Next", ...(step === "charge" ? [["skip", "Skip for now"]] : [])) : ""}`);
      return card(`${kick}<div class="pl-thing">${pic(picOf(item.v), 3)}${heading(name())}</div><ul class="pl-rows">${item.fields.map((k) => row("part", FIELD[k].short, "", esc(FIELD[k].say()), "pen", k, "", FIELD[k].pic())).join("")}</ul>
        ${actions(item.preview ? "See what that changes" : "Done", ["remove", item.preview ? "Try it without this" : "Take it out of my plan"], ["cancel", "Leave it as it was"])}`);
    },
    whatif: () => {
      const all = [...plan.spend.map((x) => ["spend", x]), ...(flexOnly ? [] : plan.income.map((x) => ["income", x]))], could = all.filter(([, x]) => x.flexible), show = flexOnly && could.length ? could : all;
      return `<div class="pl-ask"><div class="pl-card">${heading(flexOnly ? "What could move or change?" : "What if…?")}<p>Try it here first. Your plan stays the same until you say so.</p>
        ${flexOnly ? "" : `<div class="ti-tiles ti-two">${[["spend", "money", "I spend some money"], ["income", "pay", "I get some money"]].map(([l, p, w]) => `<button type="button" class="ti-tile" data-do="try" data-v="${l}">${pic(p)}<span>${w}</span></button>`).join("")}</div>`}
        ${show.length || (flexOnly && plan.aside) ? `<h3>${!flexOnly ? "Or change something in my plan" : could.length ? "You said these could move" : "Things in your plan"}</h3><div class="ti-tiles">${show.map(([l, x]) => `<button type="button" class="ti-tile" data-do="try-edit" data-k="${l}" data-v="${esc(x.id)}">${pic(picOf(x))}<span>${esc(x.label)}<small>${money(x.pence)}<br>${when(x)}</small></span></button>`).join("")}
        ${flexOnly && plan.aside ? `<button type="button" class="ti-tile" data-do="aside">${pic("jar")}<span>Money set aside<small>${money(plan.aside)}</small></span></button>` : ""}</div>` : flexOnly ? "<p>There is nothing here to move yet.</p>" : ""}<div class="pl-actions">${link(["result", "Back to my plan"])}</div></div></div>`;
    },
    preview,
    aside: () => card(`${heading("Set some aside?")}${wallet("Amount to set aside", plan.aside, "It stays yours. Your plan just stops counting it as money to spend.")}${actions("See what that changes", plan.aside ? ["no-aside", "Stop setting it aside"] : ["result", "Carry on without"])}`),
    question: () => {
      const s = workOut(plan).short, all = [...(s ? [`I may be ${money(s.pence)} short on ${longDay(s.date)}. Can we look at it together?`] : []), "Can we look at my plan together?", "Can you help me sort out a payment?", "Can you come with me to ask about money?"];
      typed.question ??= s ? all[0] : "";
      return card(`${heading("What do you want to ask?")}<p>Only these words go on your support card. Your worker sees them only if you share the card.</p>
        <div class="pl-choices">${all.map((q) => `<button type="button" class="pl-btn pl-pick" data-do="ask" data-v="${esc(q)}" aria-pressed="${q === typed.question}">${pic("talk", 1)}<span>${esc(q)}</span></button>`).join("")}</div>
        ${own ? `<div class="pl-field">${small("question", "My question")}<textarea class="pl-in" id="pl-question" name="question" rows="4" maxlength="300"${about("question")}>${esc(typed.question)}</textarea></div>` : `<div class="pl-actions">${link(["own", typed.question ? "Change the words" : "Use my own words"])}</div>`}${wrong("question")}${actions("Put it on a support card", ["result", "Not now"])}`);
    },
    rehearse: () => card(`${heading("Copy these into practice?")}<p>This is everything that would be copied. Untick anything you want to leave out.</p>
      <ul class="pl-ticks">${copyList().map(([k, w, v]) => `<li><label><input type="checkbox" name="copy" value="${esc(k)}" checked><span class="pl-row-w">${esc(w)}</span><span class="pl-num">${v}</span></label></li>`).join("")}</ul>
      <p class="pl-source">${icon("lock")}<span>The rest of your plan stays here. Practice can't change your real plan. Your worker isn't told.</span></p>${actions(copyWords(copyList().length), ["result", "Not now"])}`),
    result,
  };

  function preview() {
    const { back: _, ...c } = change, { before: a, after: b } = whatIf(plan, c), gone = c.remove && find(c.list, c.remove), x = c.item, last = longDay(plan.until);
    const title = gone ? `If you take out “${gone.label}”` : "aside" in c ? (c.aside ? `If you set aside ${money(c.aside)}` : "If you set nothing aside")
      : `If ${c.list === "income" ? `“${x.label}” is ${money(x.pence)}` : `you spend ${money(x.pence)} on “${x.label}”`} ${x.every === "once" ? `on ${shortDay(x.date)}` : `${often(x.every)}, from ${shortDay(x.date)}`}`;
    const same = JSON.stringify(a) === JSON.stringify(b), onlyHoped = !same && a.rows.every((r, i) => r.sure === b.rows[i].sure), moved = a.next?.date !== b.next?.date;
    const cell = (p, d) => `<b>${money(p)}${p < 0 ? " short" : ""}</b>${d ? `<small>${d}</small>` : ""}`;
    const tr = (w, p, q, pd = "", qd = "") => `<tr><th scope="row">${w}</th><td>${cell(p, pd)}</td><td>${cell(q, qd)}</td></tr>`;
    const d = moved ? b.end.sure - a.end.sure : b.available.pence - a.available.pence, differs = d ? `You'd have ${money(d)} ${d < 0 ? "less" : "more"} ${moved || !b.next ? `on ${last}` : "before your next money"}. ` : "";
    const upTo = (r) => (moved ? `up to ${shortDay(r.available.date)}` : "");
    const verdict = `${differs}${same ? "This changes nothing in the dates of your plan." : b.short ? `You would be ${money(b.short.pence)} short on ${longDay(b.short.date)}.` : `Your plan would ${a.short ? "" : "still "}have enough every day.`}`, start = stood ?? jarsOf(a);
    stood = jarsOf(b);
    return `<div class="pl-ask pl-try-it"><div class="pl-card"><p class="pl-kick">Not in your plan yet</p>${heading(title)}
      ${board(b, { was: a, start, until: plan.until, weeks: weeksFor(plan.from, plan.until), label: x ? "Pick another day to move it there" : "Your days with this change", ...(x && { value: x.date, hand: { pence: x.pence, pic: picOf(x), say: "Try another day" }, check: (d) => (d < plan.from && d !== x.date ? "That day has gone" : ""), onPick: moveTo }) })}
      <p class="pl-verdict${b.short ? " pl-note" : ""}" role="status">${icon(b.short ? "look" : "tick")}<span>${verdict}</span></p>
      ${onlyHoped ? `<p>You're not sure this money will come, so the money you're sure of stays the same. If it all comes, you'd have ${left(b.end.hoped)} on ${last}.</p>` : ""}
      ${same ? "" : `<p class="pl-hint">The dark line is where each jar was.</p>`}
      <div class="pl-actions"><button type="button" class="pl-btn pl-main" data-do="use">Use this change</button><button type="button" class="pl-btn" data-do="leave-it">Leave it as it was</button></div>
      ${same || onlyHoped ? "" : `<details class="pl-more"><summary>See the numbers</summary><table class="pl-compare"><thead><tr><td></td><th scope="col">Now</th><th scope="col">With this</th></tr></thead><tbody>${b.next || a.next ? tr("Before your next money", a.available.pence, b.available.pence, upTo(a), upTo(b)) : ""}
        ${tr("Lowest point", a.lowest.pence, b.lowest.pence, shortDay(a.lowest.date), shortDay(b.lowest.date))}${tr(`On ${shortDay(plan.until)}`, a.end.sure, b.end.sure)}</tbody></table></details>`}</div></div>`;
  }
  // In a "what if", the money can be put down on one day after another.
  function moveTo(d) { change = { ...change, item: { ...change.item, date: d } }; landed(() => go("preview", `[data-day="${d}"]`)); }

  function result() {
    const b = workOut(plan), s = b.short, empty = !plan.now && !plan.income.length && !plan.spend.length && !plan.charge, busy = b.rows.filter((r) => r.in.length || r.out.length), c = plan.charge;
    const label = (x) => esc(x.kind === "charge" ? chargeName : x.label), hit = s ? s.affects.filter((x) => x.short) : [];
    const line = (x, isIn) => `<li>${icon(isIn ? "in" : "out")}<span class="pl-row-w">${label(x)}${x.was ? `<small>was due ${shortDay(x.was)}</small>` : ""}${isIn && !x.sure ? "<small>not sure it will come</small>" : ""}</span><span class="pl-num"><span class="pl-sr">${isIn ? "in" : "out"} </span>${isIn ? "+" : "−"}${money(x.pence)}</span></li>`;
    const end = (words, p) => `<p class="pl-dayend${p < 0 ? " pl-note" : ""}"><span>${p < 0 ? `${icon("look")}Short by` : words}</span><b class="pl-num">${money(p)}</b></p>`;
    const add = (w, act, k = "") => `<li><button type="button" class="pl-row pl-add" data-do="${act}" data-k="${k}">${icon("plus")}<span class="pl-row-w">${esc(w)}</span></button></li>`;
    const offer = (act, i, w) => `<button type="button" class="pl-btn pl-pick" data-do="${act}">${icon(i)}<span>${w}</span></button>`;
    const fold = (k, w) => `<button type="button" class="pl-quiet pl-more" data-do="fold" data-k="${k}" aria-expanded="${open.has(k)}">${icon("down")}${w}</button><div class="pl-in-fold${open.has(k) ? "" : " pl-shut"}">`;
    return `<div class="pl-result"><div class="pl-col">
      <section class="pl-hero${b.available.pence < 0 ? " pl-note" : ""}">${empty ? "" : `<img class="ti-pic pl-jar" alt="" src="${jarArt({ pieces: pieces(Math.max(0, b.available.pence)), full: Math.max(1, b.start, ...b.rows.map((r) => r.sure)) }).toDataURL()}">`}<div>${empty ? `${heading("Your plan is ready to fill in")}<p>Start with what you have now. Add the rest when you like.</p><button type="button" class="pl-btn pl-main" data-do="edit-now">Put in what I have now</button>`
        : `<h2 tabindex="-1"><span class="pl-money">${money(b.available.pence)}</span> <span class="pl-after">${b.available.pence < 0 ? "short" : "available"} ${beforeNext(b)}</span></h2>
        ${b.available.hoped !== b.available.pence ? `<p>${left(b.available.hoped)} if the money you're not sure about comes.</p>` : ""}${plan.aside ? `<p class="pl-asideline">${icon("jar")}<span>${money(plan.aside)} set aside, not counted here.</span></p>` : ""}`}</div></section>
      ${empty ? "" : `<section class="pl-card pl-picture"><h3>My days</h3><p class="pl-hint">Each jar is the money left that day. Tap a day to look.${b.end.hoped !== b.end.sure ? " Dots are money you're not sure of." : ""}</p>${board(b, { start: stood, until: plan.until, weeks: weeksFor(plan.from, plan.until), value: b.rows[pick].date, label: "My days", onPick: (d) => showDay(daysBetween(plan.from, d)) })}
        <div class="pl-readout"></div><button type="button" class="pl-btn pl-pick" data-do="try" data-v="spend">${pic("money")}<span>What if I spend some money?<small>Pick it up and drop it on a day</small></span></button>
        ${s ? "" : `<p class="pl-lowest">${icon("tick")}<span>Enough every day. The lowest is ${money(b.lowest.pence)}, on ${longDay(b.lowest.date)}.</span></p>`}</section>`}
      ${s ? `<section class="pl-card pl-short"><h3>${icon("look")}<span>${money(s.pence)} short on ${longDay(s.date)}</span></h3><p class="pl-lead">${s.most > s.pence ? `The most you would be short is <b>${money(s.most)}</b>, on ${longDay(s.mostDate)}.` : "There isn't enough for everything in your plan that day."}</p>
        ${hit.length ? `<p>This affects:</p><ul class="pl-affects">${hit.slice(0, 6).map((x) => `<li><span>${label(x)}, ${shortDay(x.date)}</span><span class="pl-num">${money(x.pence)}</span></li>`).join("")}${hit.length > 6 ? `<li>and ${hit.length - 6} more, in the list</li>` : ""}</ul>` : ""}
        ${s.back ? `<p>There is enough again on ${longDay(s.back)}.</p>` : ""}${b.shortHoped ? "" : "<p>If the money you're not sure about comes, there is enough every day.</p>"}
        <div class="pl-offers">${offer("check", "pen", "Check my figures")}${offer("flex", "swap", "Look at things that could move or change")}${onAsk ? offer("question", "plus", "Save a question for my support worker") : ""}<a class="pl-quiet" href="/support.html" target="_blank" rel="noopener">${icon("friends")}<span>Get support (opens a new page)</span></a></div></section>` : ""}
      ${empty ? "" : `<section class="pl-card pl-fold">${fold("list", "See it as a list")}<h3>What happens when</h3><p class="pl-hint">${SAME_DAY}</p><ol class="pl-days">${busy[0]?.date === plan.from ? "" : `<li><h4>${shortDay(plan.from)}</h4><div>${end("Start with", b.start)}</div></li>`}
        ${busy.map((r) => `<li><h4>${shortDay(r.date)}</h4><div>${r.date === plan.from ? end("Start with", b.start) : ""}<ul>${r.in.map((x) => line(x, true)).join("")}${r.out.map((x) => line(x)).join("")}</ul>${end("Left", r.sure)}${r.hoped !== r.sure ? `<p class="pl-ifall">${money(r.hoped)}${r.hoped < 0 ? " short" : ""} if all the money comes</p>` : ""}</div></li>`).join("")}</ol></div></section>`}
    </div><div class="pl-side">
      ${empty ? "" : `<div class="pl-try">${offer("whatif", "swap", "Move or change something<small>Try it first</small>")}${offer("aside", "jar", `Set some aside<small>${plan.aside ? `${money(plan.aside)} now` : "Only if you want to"}</small>`)}</div>`}
      <section class="pl-card pl-figures pl-fold">${empty ? "<div>" : fold("figs", "Look at my figures")}<h3 tabindex="-1" id="pl-figs">My figures</h3><ul class="pl-rows">${row("edit-now", "Money now", "", money(plan.now), "pen", "", "", "money")}${row("edit-until", "Lasting until", "", shortDay(plan.until), "pen", "", "", "date")}</ul>
        <h4>Money in</h4><ul class="pl-rows">${rows("income")}${add("Add money coming in", "add", "income")}</ul>
        <h4>${esc(chargeName)}</h4><ul class="pl-rows">${c ? row("edit-charge", chargeName, [`${cap(often(c.every))}, ${c.paid ? "paid for" : "due"} ${shortDay(c.next)}`, c.from === "record" && record?.source && `from ${record.source}`, included && included.replace(/ is included$/, " included").toLowerCase()].filter(Boolean).join(" · "), money(c.pence), "pen", "", "", "charge") : add("Add my service charge", "edit-charge")}</ul>
        <h4>What matters to me</h4><ul class="pl-rows">${rows("spend")}${add("Add something", "add", "spend")}</ul></div></section>
      <section class="pl-card pl-keep">${keepBar()}</section></div></div>`;
  }
  function keepBar() {
    const done = stored && !changed(), print = `<button type="button" class="pl-btn" data-do="print">${icon("print")}Print</button>`;
    const rehearse = onRehearse && copyList().length + plan.now > 1 ? `<button type="button" class="pl-btn pl-pick" data-do="rehearse">${icon("play")}<span>Rehearse with these figures<small>You choose what is copied</small></span></button>` : "";
    if (!home) return `<h3>Nothing is kept</h3><p>This plan goes when you leave this page. Print it if you want a copy.</p><div class="pl-actions">${print}</div>${rehearse}`;
    return `<h3>${done ? "Your plan is saved" : "Keep this plan?"}</h3><p class="pl-state">${saving ? "Saving…" : done ? `${icon("lock")}<span>Only you can see this.</span>` : stored ? "You have changes that aren't saved." : "It isn't saved. That's up to you."}</p>
      ${saveErr ? `<div class="pl-err" role="alert">${icon("look")}<p>${saveErr}</p></div>` : ""}
      <div class="pl-actions"><button type="button" class="pl-btn pl-main" data-do="save"${saving || done ? ' aria-disabled="true"' : ""}>${saving ? "Saving…" : done ? `${icon("tick")}Saved` : saveErr ? "Try again" : "Save my plan"}</button>${print}</div>${rehearse}
      ${stored ? `<button type="button" class="pl-quiet" data-do="delete">${icon("bin")}Delete my plan</button>` : ""}`;
  }

  // ---------- Drawing ----------
  function paintKeep() {
    const box = view.querySelector(".pl-keep"), had = box?.contains(document.activeElement) && document.activeElement.dataset.do;
    if (!box) return;
    box.innerHTML = keepBar();
    if (had) (box.querySelector(`[data-do="${had}"]`) ?? box.querySelector("button")).focus();
  }
  const chip = (x, list) => `<button type="button" class="pl-chip" data-do="${x.kind === "charge" ? "edit-charge" : "try-edit"}" data-k="${list}" data-v="${esc(x.id)}">${pic(picOf(x), 1)}<span>${esc(x.kind === "charge" ? chargeName : x.label)}${x.sure === false ? "<small>not sure it will come</small>" : ""}</span><b class="pl-num">${list === "income" ? "+" : "−"}${money(x.pence)}</b><span class="pl-sr">, change or move</span></button>`;
  function showDay(i) {
    const r = workOut(plan).rows[(pick = i)], box = view.querySelector(".pl-readout");
    if (box) box.innerHTML = `<p><span>${longDay(r.date)}</span><b class="pl-num">${left(r.sure)}</b></p>${r.hoped === r.sure ? "" : `<small>${left(r.hoped)} if all the money comes</small>`}${r.in.map((x) => chip(x, "income")).join("")}${r.out.map((x) => chip(x, "spend")).join("")}${r.in.length + r.out.length ? "" : "<small>Nothing in or out</small>"}`;
  }
  const drop = () => { for (const p of parts) p.at?.close(); parts = []; amt = days = null; };
  function draw({ focus = "h2" } = {}) {
    if (screen === "result") pick = Math.min(pick, daysBetween(plan.from, plan.until));
    drop();
    view.innerHTML = SCREEN[screen]();
    for (const el of view.querySelectorAll("[data-w]")) { const p = parts[el.dataset.w]; p.at = p.open(el, p.o); if (p.open === openAmount) amt = p.at; else days = p.at; }
    view.classList.toggle("pl-open", !first);
    first = false;
    const at = SETUP.indexOf(step), inside = screen === "item" && (item.i > 0 || item.one), out = screen === "result" || screen === "stale" || (step && !(setup && at > 0) && !inside);
    shell.querySelector(".pl-back span").textContent = out ? "Back to the flat" : step || inside || (screen === "item" && item.back !== "result") || screen === "preview" ? "Back" : "Back to my plan";
    if (screen === "result") {
      showDay(pick);
      const b = workOut(plan), now = b.available.pence;
      stood = jarsOf(b);
      if (shown != null && shown !== now) view.querySelector(".pl-money")?.classList.add("pl-changed");
      shown = now;
    }
    if (!focus) return;
    const el = view.querySelector(focus) ?? view.querySelector("h2");
    el.focus({ preventScroll: true });
    if (el.matches(".ti-day")) return;
    el.matches("h2") ? shell.scrollIntoView({ block: "start" }) : el.scrollIntoView({ block: "center" });
  }
  function go(s, focus) {
    err = null; typed = {}; touched = own = false; live.innerHTML = "";
    // Nothing on record to confirm, or a charge already in the plan: straight to the questions.
    if (s === "charge" && (!record || plan.charge)) return startItem("charge", { from: plan.charge });
    screen = s;
    draw({ focus: focus || "h2" });
  }
  function fail(key, r) {
    if (key === "amount" && amt) return amt.say(r.text);
    err = { key, ...r };
    draw({ focus: "" });
    view.querySelector(`#pl-${key}`)?.focus();
  }

  // ---------- Doing ----------
  const find = (l, id) => plan[l].find((x) => x.id === id);
  // Read one typed box on a screen: keep what was typed, then either say what is wrong or carry on.
  const take = (key, data, read, then) => { typed[key] = data.get(key); const r = read(typed[key]); r.text ? fail(key, r) : then(r.v); };
  const counted = (then) => { const p = amt.get(); if (p != null) then(p); }; // the wallet says so itself when it can't read what was typed
  const showChange = (c, back) => { change = { ...c, back }; stood = null; go("preview"); };
  const spanJars = (d) => new Map(d ? Array.from({ length: daysBetween(plan.from, d) + 1 }, (_, i) => [addDays(plan.from, i), { v: plan.now || 100 }]) : []);
  const spanWords = (d) => { const n = d && daysBetween(plan.from, d); return d ? `${n === 0 ? "Just today" : n === 1 ? "1 day" : `${n} days`}, until ${longDay(d)}.` : "Tap the last day. It could be your next pay day."; };
  const SUBMIT = {
    stale: () => {
      const gone = chargeGone(plan.charge, today), ask = gone && (!plan.charge.paid || (gone >= plan.from && gone !== plan.charge.next));
      queue = ["now", ...(plan.until <= today ? ["until"] : []), ...(ask ? ["paid"] : [])];
      next();
    },
    now: () => counted((p) => { apply({ now: p, ...(step && !setup && { from: today, until: plan.until <= today ? addDays(today, 7) : plan.until }) }, `You have ${money(p)} now.`); next(); }),
    aside: () => counted((p) => showChange({ aside: p || null }, "aside")),
    until: () => { const d = typed.until ?? (step ? "" : plan.until), a = d ? readUntil(d) : { text: "Tap a day first." }; a.text ? fail("until", a) : setUntil(d); },
    income: (data) => take("label", data, FIELD.label.read, (label) => startItem("income", { preset: { label } })),
    spend: (data) => take("label", data, FIELD.label.read, (label) => startItem("spend", { preset: { label } })),
    charge: () => startItem("charge", { preset: { amount: record.pence, every: record.every, from: "record" } }),
    question: (data) => { if (!data.has("question")) data.set("question", typed.question ?? ""); return take("question", data, (v) => { const t = clean(v, 300); return t === null ? { text: REFUSED } : t ? { v: t } : { text: "Pick a question first, or use your own words." }; }, (t) => leave(() => onAsk(t))); },
    rehearse: (data) => {
      const on = new Set(data.getAll("copy"));
      const figures = structuredClone({ now: on.has("now") ? plan.now : null, charge: on.has("charge") ? plan.charge : null });
      leave(() => onRehearse(figures));
    },
    item: (data) => {
      const k = item.edit ? item.one : item.fields[item.i];
      if (k === "amount") return counted((p) => answer(k, p));
      if (k) { typed[k] = data.get(k); return answer(k, typed[k]); }
      const bad = item.fields.find((f) => FIELD[f].read(item.v[f]).text); // an old plan could hold something that needs another look
      if (bad) { item.one = bad; go("item"); return fail(bad, FIELD[bad].read(item.v[bad])); }
      finishItem();
    },
  };
  const readUntil = (d) => (!isDay(d) ? { text: "Pick a day." } : d < plan.from ? { text: "That day has gone. Pick today or a later day." } : daysBetween(plan.from, d) > 366 ? { text: "Pick a day in the next 12 months." } : { v: d });
  function setUntil(d) { apply({ until: d }, `To last until ${longDay(d)}.`); next(); }
  async function save() {
    if (saving) return false;
    saving = true; saveErr = ""; paintKeep(); say("", "Saving.");
    const sent = JSON.stringify(plan);
    let timer;
    try {
      // The whole plan is sent each time, so trying again after a slow save is safe.
      await Promise.race([onSave(JSON.parse(sent)), new Promise((_, no) => { timer = setTimeout(() => no(new Error("slow")), 20_000); })]);
      kept = sent; stored = true;
      say("", "Saved. Only you can see this.");
      return true;
    } catch {
      saveErr = "It didn't save. Everything is still here. Try again, or print a copy.";
      return false;
    } finally { clearTimeout(timer); saving = false; paintKeep(); }
  }
  async function remove() {
    if ((await ask("Delete your plan?", "It will be gone for good. You can make a new one any time.", [["yes", "Delete it"], ["", "Keep it"]])) !== "yes") return;
    try { await onDelete(); } catch {
      saveErr = "It didn't delete. Your plan is still saved. Try again in a moment.";
      return paintKeep();
    }
    plan = fresh(); kept = JSON.stringify(plan); stored = false; saveErr = ""; shown = null; pick = 0;
    go("result");
    say("Your plan is deleted.");
  }
  function ask(title, text, buttons) {
    dialog.innerHTML = `<h2 id="pl-dt">${esc(title)}</h2><p>${esc(text)}</p><div class="pl-actions">${buttons.map(([v, w], i) => `<button type="button" class="pl-btn${i ? "" : " pl-main"}" value="${v}">${esc(w)}</button>`).join("")}</div>`;
    dialog.returnValue = "";
    dialog.showModal();
    return new Promise((done) => dialog.addEventListener("close", () => done(dialog.returnValue), { once: true, signal: ctl.signal }));
  }
  // One question before anything unsaved is lost, then get out of the way.
  async function leave(then, half = false) {
    if (changed() || half) {
      const a = home ? await ask("Save your plan first?", "You have changes that aren't saved.", [["save", "Save it and go"], ["go", "Go without saving"], ["", "Stay here"]])
        : await ask("Leave your plan?", "Nothing here is kept. Print it first if you want a copy.", [["go", "Leave it"], ["print", "Print it"], ["", "Stay here"]]);
      if (a === "print") { go("result"); return window.print(); }
      if (!a) return;
      if (a === "save" && !(await save())) { go("result"); view.querySelector(".pl-keep [data-do=save]").focus(); return; }
    }
    close();
    then?.();
  }
  function back() {
    if (screen === "item" && item.one) { const k = item.one; item.one = null; return go("item", `.pl-row[data-k="${k}"]`); }
    if (screen === "item" && !item.edit && item.i > 0) {
      const f = item.fields[item.i - 1];
      // The name was picked on the list screen, so going back past it goes there.
      if (f !== "label" || item.preview) { item.i--; for (const k of item.fields.slice(item.i)) item.v[k] = null; return go("item"); }
    }
    if (screen === "item" && item.list !== "charge") return go(item.back, opener);
    if (screen === "preview") return go(change.back);
    const i = SETUP.indexOf(step);
    if (setup && i > 0) { queue = SETUP.slice(i - 1); return next(); }
    if (step || screen === "result" || screen === "stale") return leave(onBack, typing());
    go("result", opener);
  }
  const DO = {
    back, next, skip: next, save, delete: remove,
    // Words typed but not added yet are added, not dropped.
    done: () => { const f = view.querySelector("form"); f.elements.label?.value.trim() ? SUBMIT[screen](new FormData(f)) : next(); },
    result: () => { step = null; queue = []; go("result", opener); },
    cancel: () => (item.list === "charge" ? next() : go(item.back, opener)),
    pick: (k, v) => (screen === "item" ? answer(k, v) : k === "paid" ? DO.paid(v) : startItem(screen, { preset: { label: v } })),
    own: () => { const q = screen === "question"; own = q || !own; draw({ focus: own ? q ? "#pl-question" : "#pl-label" : "[data-do=own]" }); },
    ask: (_, v) => { typed.question = v; own = false; draw({ focus: `[data-do=ask][data-v="${CSS.escape(v)}"]` }); },
    part: (k) => { item.one = k; go("item"); },
    fold: (k) => { open.has(k) ? open.delete(k) : open.add(k); const b = view.querySelector(`[data-do=fold][data-k=${k}]`), on = open.has(k); b.setAttribute("aria-expanded", on); b.nextElementSibling.classList.toggle("pl-shut", !on); },
    paid: (v) => { apply({ charge: { ...plan.charge, paid: v === "true" } }, v === "true" ? "Marked as paid." : "Still to pay."); next(); },
    edit: (l, id) => startItem(l, { from: find(l, id), back: screen }),
    try: (_, l) => startItem(l, { back: screen, preview: true }),
    "try-edit": (l, id) => startItem(l, { from: find(l, id), back: screen, preview: true }),
    add: (l) => go(l),
    "edit-now": () => go("now"),
    "edit-until": () => go("until"),
    "edit-charge": () => go("charge"),
    "charge-own": () => startItem("charge"),
    remove: () => {
      const { list, was, back: to, preview: tryIt } = item, c = list === "charge" ? { charge: null } : { list, remove: was.id };
      if (tryIt) return showChange(c, to);
      apply(c, `${was.label ?? chargeName} taken out.`);
      leaveItem();
    },
    whatif: () => { flexOnly = false; go("whatif"); },
    flex: () => { flexOnly = true; go("whatif"); },
    aside: () => go("aside"),
    "no-aside": () => showChange({ aside: null }, "aside"),
    use: () => { apply(change, "Your plan is changed."); go("result"); },
    "leave-it": () => { go("result"); say("Nothing changed."); },
    check: () => { if (!open.has("figs")) DO.fold("figs"); const h = view.querySelector("#pl-figs"); h.focus({ preventScroll: true }); h.scrollIntoView({ block: "start" }); },
    question: () => go("question"),
    rehearse: () => go("rehearse"),
    print: () => window.print(),
  };
  const on = (el, ev, f) => el.addEventListener(ev, f, { signal: ctl.signal });
  on(shell, "click", (e) => {
    const b = e.target.closest("button");
    if (b && dialog.contains(b)) return dialog.close(b.value);
    if (b && screen === "result" && view.contains(b)) opener = `[data-do="${b.dataset.do}"][data-k="${b.dataset.k ?? ""}"][data-v="${CSS.escape(b.dataset.v ?? "")}"], [data-do="${b.dataset.do}"]:not([data-v])`;
    if (b?.dataset.do && b.getAttribute("aria-disabled") !== "true") return DO[b.dataset.do](b.dataset.k, b.dataset.v);
  });
  on(shell, "input", (e) => { if (e.target.name === "copy") view.querySelector("[type=submit]").textContent = copyWords(view.querySelectorAll("[name=copy]:checked").length); });
  on(shell, "submit", (e) => { e.preventDefault(); SUBMIT[screen](new FormData(e.target)); });
  on(window, "beforeunload", (e) => { if (root.contains(shell) && (changed() || typing())) e.preventDefault(); });

  screen = step ?? (plan.from < today ? "stale" : "result");
  draw({ focus: "" });
  shell.querySelector("h1").focus({ preventScroll: true });
  return close;
}
