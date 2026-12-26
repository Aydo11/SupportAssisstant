// My real plan: the tenant's own private budget. The sums are in moneyplan.js, this file only asks and shows.
// Leaving (back, rehearse, ask) closes this part. The shell opens it again with an up-to-date home.plan.
import { esc, list as join, clean, REFUSED } from "../flows/kit.js";
import { gbp } from "../flows/debts.js";
import { EVERY, SAME_DAY, addDays, daysBetween, isDay, readAmount, datesFor, chargeGone, workOut, whatIf } from "./moneyplan.js";

const ICON = {
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  back: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  pen: '<path d="m5 19 1-4L16 5l3 3L9 18z"/>',
  tick: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  look: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 7.8v.2"/>',
  print: '<path d="M7 9V4h10v5M7 17H4V9h16v8h-3"/><path d="M7 14h10v6H7z"/>',
  swap: '<path d="M4 9h14l-3.5-3.5M20 15H6l3.5 3.5"/>',
  jar: '<path d="M8 4h8M9 4v3M15 4v3"/><rect x="6" y="7" width="12" height="13" rx="3"/><path d="M6 13h12"/>',
  bin: '<path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13"/>',
  play: '<path d="M4 12a8 8 0 1 0 2.5-5.8M4 4.5V8h3.5"/>',
  in: '<path d="M12 5v13M6.5 12.5 12 18l5.5-5.5"/>',
  out: '<path d="M12 19V6M6.5 11.5 12 6l5.5 5.5"/>',
  food: '<path d="M4 9h16l-1.5 10h-13zM8 9l3-5M16 9l-3-5"/>',
  phone: '<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>',
  bus: '<rect x="5" y="4" width="14" height="13" rx="2.5"/><path d="M5 11h14M8 17v2.5M16 17v2.5M8.5 14h.1M15.5 14h.1"/>',
  soap: '<path d="M8 9h8v11H8zM11 9V5h4"/><path d="M8 14h8"/>',
  home: '<path d="M4 11.5 12 5l8 6.5V20H4z"/><path d="M10 20v-5h4v5"/>',
  friends: '<circle cx="9" cy="8.5" r="3"/><path d="M3.5 19c.5-3.500 2.500-5 5.500-5s5 1.500 5.500 5M15 6a3 3 0 0 1 0 5.500M17 14.500c2 .6 3 2 3.500 4.500"/>',
  hobby: '<path d="m4 20 1-4L16 5l3 3L8 19z"/><path d="m13.500 7.500 3 3"/>',
  music: '<path d="M9 17V6l10-2v11"/><circle cx="6.500" cy="17" r="2.500"/><circle cx="16.500" cy="15" r="2.500"/>',
  gym: '<path d="M7 12h10M7 8v8M4 10v4M17 8v8M20 10v4"/>',
  book: '<path d="M12 7c-2-1.500-5-2-8-1.500V18c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500V5.500C17 5 14 5.500 12 7zM12 7v12.500"/>',
};
const icon = (n) => `<svg class="pl-i" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICON[n]}</svg>`;
const SPEND = [["Food shop", "food"], ["Seeing family", "home"], ["Seeing friends", "friends"], ["Getting about", "bus"], ["Phone", "phone"], ["A hobby", "hobby"], ["Music or film", "music"], ["Sport or gym", "gym"], ["Faith or culture", "book"], ["Toiletries", "soap"]];
const INCOME = ["My next payment", "Wages", "From family or friends", "Money I'm owed"];
const PRIVATE = "Private. Your worker can't see this.";
const SETUP = ["now", "until", "income", "charge", "spend"], TYPED = ["label", "amount", "date"];

// ---------- Words ----------
const fmt = (o) => { const f = new Intl.DateTimeFormat("en-GB", { ...o, timeZone: "UTC" }); return (d) => f.format(new Date(`${d}T12:00:00Z`)).replace(",", ""); };
const longDay = fmt({ weekday: "long", day: "numeric", month: "long" }), shortDay = fmt({ weekday: "short", day: "numeric", month: "short" });
const cap = (s) => s && s[0].toUpperCase() + s.slice(1);
const money = (p) => gbp(Math.abs(p)) + (p % 100 ? "" : ".00");
const typedMoney = (p) => (p ? (p % 100 ? money(p) : gbp(p)).slice(1) : "");
const left = (p) => `${money(p)} ${p < 0 ? "short" : "left"}`;
const often = (k) => EVERY.find(([e]) => e === k)?.[1].toLowerCase() ?? "";
const beforeNext = (b) => (b.next ? `before your next money on ${longDay(b.next.date)}` : `to last until ${longDay(b.rows.at(-1).date)}`);
const headline = (b) => `${money(b.available.pence)} ${b.available.pence < 0 ? "short" : "available"} ${beforeNext(b)}.`;
// The tenant's own day, not the UTC one: just after midnight in summer they differ.
const localDay = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
let made = 0;
const newId = () => `m${Date.now().toString(36)}${(made++).toString(36)}`;

// ---------- The picture: one step a day ----------
function chart(b, was = null) {
  const n = b.rows.length, main = b.rows.map((r) => r.sure), other = was ? was.rows.map((r) => r.sure) : b.rows.map((r) => r.hoped), both = other.some((v, i) => v !== main[i]);
  const all = both ? [...main, ...other] : main, best = Math.max(...all), worst = Math.min(...all), top = Math.max(100, best) * 1.12, low = Math.min(0, worst) * 1.25, y = (v) => ((top - v) / (top - low)) * 100;
  const path = (a) => a.map((v, i) => `${i ? "L" : "M"}${i} ${y(v).toFixed(2)}L${i + 1} ${y(v).toFixed(2)}`).join(""), zero = y(0), line = path(main), area = `${line}L${n} ${zero}L0 ${zero}Z`;
  // The biggest round step (1, 2 or 5, then noughts) that still gives a line or two.
  let step = 100;
  for (let k = 0; (top - low) / step > 3; k++) step *= k % 3 === 1 ? 2.5 : 2;
  const ticks = [], dots = n > 31 ? "" : main.map((v, i) => (i && v !== main[i - 1] ? `M${i} ${y(v).toFixed(2)}h0` : "")).join(""), short = (p) => (p < 1e6 ? gbp(p) : `£${p / 1e5}k`);
  for (let t = Math.ceil(low / step) * step; t <= top * 0.95; t += step) ticks.push(t);
  return `<figure class="pl-chart">${both ? `<figcaption class="pl-key"><span><i></i>${was ? "With this change" : "Money you're sure of"}</span><span><i class="${was ? "pl-was" : "pl-dash"}"></i>${was ? "Your plan now" : "If all the money comes"}</span></figcaption>` : ""}
    <div class="pl-plot" aria-hidden="true"><svg viewBox="0 0 ${n} 100" preserveAspectRatio="none">
      <defs><clipPath id="pl-up"><rect width="${n}" height="${zero}"/></clipPath><clipPath id="pl-down"><rect y="${zero}" width="${n}" height="${100 - zero}"/></clipPath></defs>
      <path class="pl-grid" d="${ticks.map((t) => `M0 ${y(t)}H${n}`).join("")}"/><path class="pl-area" d="${area}" clip-path="url(#pl-up)"/><path class="pl-area pl-under" d="${area}" clip-path="url(#pl-down)"/><path class="pl-base" d="M0 ${zero}H${n}"/>
      ${both ? `<path class="pl-line ${was ? "pl-was" : "pl-dash"}" d="${path(other)}"/>` : ""}<path class="pl-line" d="${line}"/><path class="pl-dots" d="${dots}"/></svg>
      ${ticks.map((t) => `<span class="pl-y" style="top:${y(t).toFixed(2)}%">${t < 0 ? "−" : ""}${short(Math.abs(t))}</span>`).join("")}<span class="pl-cursor"></span></div>
    <div class="pl-x" aria-hidden="true"><span>${shortDay(b.rows[0].date)}</span><span>${n > 1 ? shortDay(b.rows.at(-1).date) : ""}</span></div></figure>`;
}

export function openPlan(root, { home = null, onSave, onDelete, onBack, onRehearse, onAsk } = {}) {
  const today = localDay(), provider = home?.provider?.charge ?? {}, record = home?.provider?.onRecord ?? null, ctl = new AbortController();
  const chargeName = provider.label ?? "Service charge", includes = provider.includes ?? ["electricity"], included = includes.length ? `${cap(join(includes))} is included` : "";
  const fresh = () => ({ v: 1, now: 0, from: today, until: addDays(today, 7), income: [], charge: null, spend: [], aside: null });
  let plan = home?.plan ? structuredClone(home.plan) : fresh(), stored = !!home?.plan, kept = JSON.stringify(plan);
  // step + queue: questions asked in a row (first time, or bringing an old plan up to date). No step: one thing opened from the plan.
  let setup = !stored, queue = setup ? SETUP.slice(1) : [], step = setup ? SETUP[0] : null, screen = "", item = null, change = null;
  let err = null, typed = {}, saving = false, saveErr = "", pick = 0, shown = null, first = true, opener = "", flexOnly = false, whole = false;

  root.innerHTML = `<div class="pl"><header class="pl-top"><div class="pl-nav"><button type="button" class="pl-back" data-do="back">${icon("back")}<span>Back</span></button><a class="pl-quiet" href="/support.html" target="_blank" rel="noopener">Get support<span class="pl-sr"> (opens a new page)</span></a></div>
    <div class="pl-name"><h1 tabindex="-1"><span class="pl-book">${icon("book")}</span>My real plan</h1><p class="pl-label-tag">${icon("lock")}<span>${home ? PRIVATE : "Only on this screen. Nothing is kept or sent."}</span></p></div></header>
    <p class="pl-live" role="status"></p><div class="pl-view"></div><dialog class="pl-dialog" aria-labelledby="pl-dt"></dialog></div>`;
  const shell = root.firstElementChild, view = shell.querySelector(".pl-view"), live = shell.querySelector("[role=status]"), dialog = shell.querySelector("dialog");
  // seen: shown and read out. heard: only read out, because the screen already shows it.
  const say = (seen, heard = "") => { live.innerHTML = ""; setTimeout(() => (live.innerHTML = `${seen ? `${icon("tick")}<span>${esc(seen)}</span>` : ""}${heard ? `<span class="pl-sr"> ${esc(heard)}</span>` : ""}`), 60); };
  const changed = () => JSON.stringify(plan) !== kept;
  const typing = () => [...view.querySelectorAll("form input:not([type=checkbox],[type=radio]), form textarea")].some((x) => x.value !== x.defaultValue);
  const close = () => { ctl.abort(); if (dialog.open) dialog.close(); };

  // ---------- Fields ----------
  // Each has its question, how it is drawn, and how it is read. Adding asks them one by one, changing shows them together.
  const name = () => item.v.label || chargeName;
  const choice = (key, options) => `<div class="pl-choices">${options.map(([v, w]) => (item.edit
    ? `<label class="pl-radio"><input type="radio" name="${key}" value="${v}"${String(item.v[key]) === v ? " checked" : ""}>${icon("tick")}<span>${esc(w)}</span></label>`
    : `<button type="button" class="pl-btn pl-pick" data-do="pick" data-k="${key}" data-v="${v}">${esc(w)}</button>`)).join("")}</div>`;
  const wrong = (key) => (err?.key === key ? `<div class="pl-err" id="pl-err-${key}">${icon("look")}<p>${esc(err.text)}</p>${err.maybe != null ? `<button type="button" class="pl-btn" data-do="maybe" data-k="${key}">Yes, ${money(err.maybe)}</button>` : ""}</div>` : "");
  const about = (key, hint) => { const ids = [hint && `pl-hint-${key}`, err?.key === key && `pl-err-${key}`].filter(Boolean).join(" "); return `${ids ? ` aria-describedby="${ids}"` : ""}${err?.key === key ? ' aria-invalid="true"' : ""}`; };
  const hintP = (key, t) => (t ? `<p class="pl-hint" id="pl-hint-${key}">${esc(t)}</p>` : "");
  const small = (key, w) => `<label class="pl-label" for="pl-${key}">${esc(w)}</label>`;
  const moneyBox = (key, label, value, hint = "") => `<div class="pl-field">${small(key, label)}${hintP(key, hint)}
    <div class="pl-pound"><span aria-hidden="true">£</span><input id="pl-${key}" name="${key}" inputmode="decimal" autocomplete="off" enterkeyhint="next" maxlength="12" value="${esc(value ?? "")}"${about(key, hint)}></div>${wrong(key)}</div>`;
  const dayBox = (key, label, value, min = "") => `<div class="pl-field">${small(key, label)}<input class="pl-in" type="date" id="pl-${key}" name="${key}" value="${esc(value ?? "")}"${min ? ` min="${min}"` : ""}${about(key)}>${wrong(key)}</div>`;
  const wordsBox = (label, value) => `<div class="pl-field">${small("label", label)}<input class="pl-in" id="pl-label" name="label" maxlength="40" autocomplete="off" enterkeyhint="next" value="${esc(value ?? "")}"${about("label")}>${wrong("label")}</div>`;
  const nearDays = () => `<div class="pl-daychips">${Array.from({ length: 7 }, (_, i) => addDays(plan.from, i)).map((d, i) => `<button type="button" class="pl-btn pl-pick" data-do="pick" data-k="date" data-v="${d}">${plan.from === today && i < 2 ? ["Today", "Tomorrow"][i] : shortDay(d)}</button>`).join("")}</div>`;
  const suggest = (list) => `<div class="${list === "spend" ? "pl-suggest" : "pl-choices"}">${(list === "spend" ? SPEND : INCOME.map((w) => [w])).map(([w, i]) => `<button type="button" class="pl-btn pl-pick" data-do="pick" data-k="label" data-v="${esc(w)}">${i ? icon(i) : ""}<span>${esc(w)}</span></button>`).join("")}</div>`;
  const pickOne = (v) => (v == null ? { text: "Pick one." } : { v: String(v) === "true" });
  const FIELD = {
    label: { ask: () => (item.list === "income" ? "What money is it?" : "What is it for?"),
      draw: () => (item.edit ? wordsBox("What is it?", item.v.label) : suggest(item.list) + wordsBox("Or use your own words", item.v.label)),
      read: (v) => { const t = clean(v, 40); return t === null ? { text: REFUSED } : t ? { v: t } : { text: "Type a name for it, like Food." }; } },
    amount: { ask: () => `How much is ${item.list === "charge" ? "your service charge" : `“${name()}”`}?`,
      draw: () => moneyBox("amount", item.edit ? "How much?" : "Amount", item.v.amount, item.list === "charge" && included ? `${included}, so you don't need to add it.` : ""), read: (v) => readMoney(v, 1) },
    date: { ask: () => (item.list === "charge" ? "When is it next due?" : item.list === "income" ? "When does it come?" : `When is “${name()}”?`),
      draw: () => (item.edit ? "" : nearDays()) + dayBox("date", !item.edit ? "Or pick another day" : item.list === "charge" ? "Next due" : "When?", item.v.date, item.list === "charge" || item.v.date < plan.from ? "" : plan.from),
      // A repeating payment may have started before today, so its old first date is fine as long as it was not just typed.
      read: (v) => (!isDay(v) ? { text: "Pick a day." } : v < plan.from && item.list !== "charge" && v !== item.was?.date ? { text: "That day has gone. Pick today or a later day." } : { v }) },
    every: { ask: () => "How often?", draw: () => choice("every", item.list === "charge" ? EVERY.slice(1) : EVERY), read: (v) => (EVERY.some(([k]) => k === v) ? { v } : { text: "Pick how often." }) },
    sure: { ask: () => "Are you sure it will come?", draw: () => choice("sure", [["true", "Yes, I'm sure"], ["false", "I'm not sure this will come"]]), read: pickOne },
    flexible: { ask: () => `Could “${name()}” move or change if it had to?`, draw: () => choice("flexible", [["true", "Yes, it could"], ["false", "No, it's fixed"]]), read: pickOne },
    paid: { ask: () => `Have you already paid the one due on ${item.edit ? "that day" : longDay(item.v.date)}?`, draw: () => choice("paid", [["true", "Yes, it's paid"], ["false", "Not yet"]]), read: pickOne },
  };
  const FIELDS = { income: ["label", "amount", "date", "every", "sure"], spend: ["label", "amount", "date", "every", "flexible"], charge: ["amount", "every", "date", "paid"] };
  function readMoney(v, min) {
    const a = readAmount(v);
    if (a.maybe != null) return { text: `Did you mean ${money(a.maybe)}?`, maybe: a.maybe };
    if (a.pence == null) return { text: String(v ?? "").trim() ? "I can't read that. Type it like 8 or 8.50." : "Type an amount, like 8 or 8.50." };
    return a.pence < min ? { text: "That is £0. Type a bigger amount." } : { v: a.pence };
  }
  // preview: show what it changes before anything changes. back: the screen to return to.
  function startItem(list, { from = null, back = list, preview = false, preset = {} } = {}) {
    const quick = preview && !from && list === "spend";
    item = { list, back, preview, edit: !!from, was: from, i: 0, fields: quick ? TYPED : FIELDS[list],
      v: from ? { ...from, amount: typedMoney(from.pence), date: from.date ?? from.next } : { ...(quick && { every: "once", flexible: true }), ...preset } };
    unasked();
    go("item");
  }
  const unasked = () => { while (!item.edit && item.i < item.fields.length && item.v[item.fields[item.i]] != null) item.i++; };
  const leaveItem = () => (item.list === "charge" ? next() : go(item.back));
  function finishItem() {
    const { list, v, was } = item, p = readAmount(v.amount).pence;
    const c = list === "charge" ? { charge: { pence: p, every: v.every, next: v.date, paid: v.paid, from: v.from === "record" && p === record?.pence && v.every === record.every ? "record" : "me" } }
      : { list, item: { id: was?.id ?? newId(), label: v.label, pence: p, date: v.date, every: v.every, ...(list === "income" ? { sure: v.sure } : { flexible: v.flexible }) } };
    if (item.preview) { change = { ...c, back: item.back }; return go("preview"); }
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
  const row = (act, label, note, value, i = "pen", k = "", v = "") => `<li><button type="button" class="pl-row" data-do="${act}" data-k="${k}" data-v="${esc(v)}"><span class="pl-row-w"><b>${esc(label)}</b>${note ? `<small>${esc(note)}</small>` : ""}</span><span class="pl-num">${value}</span>${i === "pen" ? '<span class="pl-sr">, change</span>' : ""}${icon(i)}</button></li>`;
  const when = (x, first = cap) => `${x.every === "once" ? "" : `${first(often(x.every))}, from `}${shortDay(x.date)}`;
  const rows = (list) => plan[list].map((x) => row("edit", x.label, [when(x), list === "income" && !x.sure && "not sure it will come", list === "spend" && x.flexible && "could move", !datesFor(x.every, x.date, plan.from, plan.until).length && "not in these dates"].filter(Boolean).join(" · "), money(x.pence), "pen", list, x.id)).join("");
  function soFar() {
    const done = SETUP.slice(0, SETUP.indexOf(step)), out = [];
    if (done.includes("now")) out.push(["Money now", money(plan.now)]);
    if (done.includes("until")) out.push(["Lasting until", shortDay(plan.until)]);
    for (const x of plan.income) out.push([x.label, `+${money(x.pence)}`]);
    if (plan.charge) out.push([chargeName, `−${money(plan.charge.pence)}`]);
    for (const x of plan.spend) out.push([x.label, `−${money(x.pence)}`]);
    return out.length ? `<aside class="pl-sofar" aria-label="Your plan so far"><h3>So far</h3><dl>${out.map(([a, v]) => `<div><dt>${esc(a)}</dt><dd class="pl-num">${v}</dd></div>`).join("")}</dl></aside>` : "";
  }
  const group = (list, title, hint) => card(`${heading(title)}<p class="pl-hint">${hint}</p>${plan[list].length ? `<ul class="pl-rows">${rows(list)}</ul>` : ""}${suggest(list)}${wordsBox("Or use your own words", typed.label)}
    <div class="pl-actions"><button type="submit" class="pl-btn">${icon("plus")}Add my own</button><button type="button" class="pl-btn pl-main" data-do="done">${!step ? "Done" : plan[list].length ? "That's everything" : list === "income" ? "No, carry on" : "Nothing else"}</button></div>`);
  const copyList = () => [["now", "Money now", money(plan.now)], ...plan.income.map((x) => [`income:${x.id}`, `${x.label}, ${when(x, String)}${x.sure ? "" : " (not sure)"}`, `+${money(x.pence)}`]),
    ...(plan.charge ? [["charge", `${chargeName}, ${often(plan.charge.every)}, ${plan.charge.paid ? "paid for" : "due"} ${shortDay(plan.charge.next)}`, `−${money(plan.charge.pence)}`]] : []),
    ...plan.spend.map((x) => [`spend:${x.id}`, `${x.label}, ${when(x, String)}`, `−${money(x.pence)}`]), ...(plan.aside ? [["aside", "Set aside", money(plan.aside)]] : [])];

  const copyWords = (n) => (n ? `Copy ${n === 1 ? "this 1 thing" : `these ${n} things`} and start practice` : "Copy only my dates and start practice");

  const SCREEN = {
    stale: () => card(`${heading("Is this still right?")}<p class="pl-lead">On ${longDay(plan.from)} you had <b>${money(plan.now)}</b>.</p><p>Things change, so it helps to check.</p>${actions("Put in what I have now", ["result", "Look at my old plan"])}`),
    now: () => card(`${heading("How much do you have now?")}${moneyBox("now", "Money I can spend", typed.now ?? typedMoney(plan.now), "Cash and bank together. If you have none, type 0.")}${stepActions()}`),
    until: () => card(`${heading("How long does it need to last?")}<div class="pl-choices">${[[7, "1 week"], [14, "2 weeks"], [28, "4 weeks"]].map(([n, w]) => `<button type="button" class="pl-btn pl-pick" data-do="until" data-v="${addDays(plan.from, n)}"><span>${w}<small>to ${longDay(addDays(plan.from, n))}</small></span></button>`).join("")}</div>
      ${dayBox("until", "Or pick a day, like your next pay day", typed.until ?? (step ? "" : plan.until), plan.from)}${stepActions()}`),
    income: () => group("income", plan.income.length ? "Is any more money coming in?" : "Is any money coming in?", "Only what you want to put in."),
    spend: () => group("spend", "What else matters to you?", plan.spend.length ? "Add as many as you like." : "Things you need, and things you enjoy."),
    charge: () => card(`${heading("Is this your service charge?")}<p class="pl-big"><b class="pl-num">${money(record.pence)}</b> ${often(record.every)}</p>
      <p class="pl-source">${icon("look")}<span>This came from ${esc(record.source ?? "our records")}${isDay(record.asOf) ? `, ${longDay(record.asOf)} ${record.asOf.slice(0, 4)}` : ""}.${included ? ` ${esc(included)}.` : ""}</span></p>
      <div class="pl-actions"><button type="submit" class="pl-btn pl-main">Yes, use this</button><button type="button" class="pl-btn" data-do="charge-own">No, I'll type it</button>${link(["skip", "Skip for now"])}</div>`),
    paid: () => card(`${heading("Is your service charge paid?")}<p class="pl-lead"><b>${money(plan.charge.pence)}</b> was due on ${longDay(chargeGone(plan.charge, today))}.</p><div class="pl-choices">${[["true", "Yes, it's paid"], ["false", "Not yet"]].map(([v, w]) => `<button type="button" class="pl-btn pl-pick" data-do="paid" data-v="${v}">${w}</button>`).join("")}</div>`),
    item: () => {
      const f = item.fields[item.i], kick = item.preview ? '<p class="pl-kick">What if…?</p>' : "";
      if (!item.edit) return card(`${kick}${heading(FIELD[f].ask())}${FIELD[f].draw()}${TYPED.includes(f) ? actions("Next", ...(step === "charge" ? [["skip", "Skip for now"]] : [])) : ""}`);
      return card(`${kick}${heading(`Change “${name()}”`)}${item.fields.map((k) => (TYPED.includes(k) ? FIELD[k].draw() : `<fieldset class="pl-field"><legend class="pl-label">${esc(FIELD[k].ask())}</legend>${FIELD[k].draw()}${wrong(k)}</fieldset>`)).join("")}
        ${actions(item.preview ? "See what that changes" : "Done", ["remove", item.preview ? "Try it without this" : "Take it out of my plan"], ["cancel", "Leave it as it was"])}`);
    },
    whatif: () => {
      const all = [...plan.spend.map((x) => ["spend", x]), ...(flexOnly ? [] : plan.income.map((x) => ["income", x]))], could = all.filter(([, x]) => x.flexible), show = flexOnly && could.length ? could : all;
      return `<div class="pl-ask"><div class="pl-card">${heading(flexOnly ? "What could move or change?" : "What if…?")}<p>Try it here first. Your plan stays the same until you say so.</p>
        ${flexOnly ? "" : `<div class="pl-choices">${[["spend", "out", "I spend some money"], ["income", "in", "I get some money"]].map(([l, i, w]) => `<button type="button" class="pl-btn pl-pick" data-do="try" data-v="${l}">${icon(i)}<span>${w}</span></button>`).join("")}</div>`}
        ${show.length ? `<h3>${!flexOnly ? "Or change something in my plan" : could.length ? "You said these could move" : "Things in your plan"}</h3><ul class="pl-rows">${show.map(([l, x]) => row("try-edit", x.label, when(x), money(x.pence), "swap", l, x.id)).join("")}</ul>` : flexOnly ? "<p>There is nothing here to move yet.</p>" : ""}
        ${flexOnly && plan.aside ? `<ul class="pl-rows">${row("aside", "Money set aside", "", money(plan.aside), "swap")}</ul>` : ""}<div class="pl-actions">${link(["result", "Back to my plan"])}</div></div></div>`;
    },
    preview,
    aside: () => card(`${heading("Set some aside?")}${moneyBox("aside", "Amount to set aside", typed.aside ?? typedMoney(plan.aside), "It stays yours. Your plan just stops counting it as money to spend.")}${actions("See what that changes", plan.aside ? ["no-aside", "Stop setting it aside"] : ["result", "Carry on without"])}`),
    question: () => {
      const s = workOut(plan).short, start = typed.question ?? (s ? `I may be ${money(s.pence)} short on ${longDay(s.date)}. Can we look at it together?` : "");
      return card(`${heading("What do you want to ask?")}<p>Only these words go on your support card. Your worker sees them only if you share the card.</p>
        <div class="pl-field">${small("question", "My question")}<textarea class="pl-in" id="pl-question" name="question" rows="4" maxlength="300"${about("question")}>${esc(start)}</textarea>${wrong("question")}</div>${actions("Put it on a support card", ["result", "Not now"])}`);
    },
    rehearse: () => card(`${heading("Copy these into practice?")}<p>This is everything that would be copied. Untick anything you want to leave out.</p>
      <ul class="pl-ticks">${copyList().map(([k, w, v]) => `<li><label><input type="checkbox" name="copy" value="${esc(k)}" checked><span class="pl-row-w">${esc(w)}</span><span class="pl-num">${v}</span></label></li>`).join("")}</ul>
      <p class="pl-source">${icon("lock")}<span>Your dates go too: ${shortDay(plan.from)} to ${shortDay(plan.until)}. Practice can't change your real plan. Your worker isn't told.</span></p>${actions(copyWords(copyList().length), ["result", "Not now"])}`),
    result,
  };

  function preview() {
    const { back: _, ...c } = change, { before: a, after: b } = whatIf(plan, c), gone = c.remove && find(c.list, c.remove), x = c.item, last = longDay(plan.until);
    const title = gone ? `If you take out “${gone.label}”` : "aside" in c ? (c.aside ? `If you set aside ${money(c.aside)}` : "If you set nothing aside")
      : `If ${c.list === "income" ? `“${x.label}” is ${money(x.pence)}` : `you spend ${money(x.pence)} on “${x.label}”`} ${x.every === "once" ? `on ${longDay(x.date)}` : `${often(x.every)}, from ${longDay(x.date)}`}`;
    const same = JSON.stringify(a) === JSON.stringify(b), onlyHoped = !same && a.rows.every((r, i) => r.sure === b.rows[i].sure), moved = a.next?.date !== b.next?.date;
    const cell = (p, d) => `<b>${money(p)}${p < 0 ? " short" : ""}</b>${d ? `<small>${d}</small>` : ""}`;
    const tr = (w, p, q, pd = "", qd = "") => `<tr><th scope="row">${w}</th><td>${cell(p, pd)}</td><td>${cell(q, qd)}</td></tr>`;
    const d = moved ? b.end.sure - a.end.sure : b.available.pence - a.available.pence, differs = d ? `You'd have ${money(d)} ${d < 0 ? "less" : "more"} ${moved || !b.next ? `on ${last}` : "before your next money"}. ` : "";
    const upTo = (r) => (moved ? `up to ${shortDay(r.available.date)}` : "");
    return `<div class="pl-ask"><div class="pl-card">${heading(title)}<p class="pl-verdict${b.short ? " pl-note" : ""}">${icon(b.short ? "look" : "tick")}<span>${differs}${same ? "This changes nothing in the dates of your plan." : b.short ? `You would be ${money(b.short.pence)} short on ${longDay(b.short.date)}.` : `Your plan would ${a.short ? "" : "still "}have enough every day.`}</span></p>
      ${onlyHoped ? `<p>You're not sure this money will come, so the money you're sure of stays the same. If it all comes, you'd have ${left(b.end.hoped)} on ${last}.</p>` : ""}
      ${same || onlyHoped ? "" : `<table class="pl-compare"><thead><tr><td></td><th scope="col">Now</th><th scope="col">With this</th></tr></thead><tbody>${b.next || a.next ? tr("Before your next money", a.available.pence, b.available.pence, upTo(a), upTo(b)) : ""}
        ${tr("Lowest point", a.lowest.pence, b.lowest.pence, shortDay(a.lowest.date), shortDay(b.lowest.date))}${tr(`On ${shortDay(plan.until)}`, a.end.sure, b.end.sure)}</tbody></table>${chart(b, a)}`}
      <div class="pl-actions"><button type="button" class="pl-btn pl-main" data-do="use">Use this change</button><button type="button" class="pl-btn" data-do="leave-it">Leave it as it was</button></div></div></div>`;
  }

  function result() {
    const b = workOut(plan), s = b.short, empty = !plan.now && !plan.income.length && !plan.spend.length && !plan.charge, days = b.rows.filter((r) => r.in.length || r.out.length), c = plan.charge;
    const label = (x) => esc(x.kind === "charge" ? chargeName : x.label), hit = s ? s.affects.filter((x) => x.short) : [];
    const line = (x, isIn) => `<li>${icon(isIn ? "in" : "out")}<span class="pl-row-w">${label(x)}${x.was ? `<small>was due ${shortDay(x.was)}</small>` : ""}${isIn && !x.sure ? "<small>not sure it will come</small>" : ""}</span><span class="pl-num"><span class="pl-sr">${isIn ? "in" : "out"} </span>${isIn ? "+" : "−"}${money(x.pence)}</span></li>`;
    const end = (words, p) => `<p class="pl-dayend${p < 0 ? " pl-note" : ""}"><span>${p < 0 ? `${icon("look")}Short by` : words}</span><b class="pl-num">${money(p)}</b></p>`;
    const add = (w, act, k = "") => `<li><button type="button" class="pl-row pl-add" data-do="${act}" data-k="${k}">${icon("plus")}<span class="pl-row-w">${esc(w)}</span></button></li>`;
    const offer = (act, i, w) => `<button type="button" class="pl-btn pl-pick" data-do="${act}">${icon(i)}<span>${w}</span></button>`;
    return `<div class="pl-result"><div class="pl-col">
      <section class="pl-hero${b.available.pence < 0 ? " pl-note" : ""}">${empty ? `${heading("Your plan is ready to fill in")}<p>Start with what you have now. Add the rest when you like.</p><button type="button" class="pl-btn pl-main" data-do="edit-now">Put in what I have now</button>`
        : `<h2 tabindex="-1"><span class="pl-money">${money(b.available.pence)}</span> <span class="pl-after">${b.available.pence < 0 ? "short" : "available"} ${beforeNext(b)}</span></h2>
        ${b.available.hoped !== b.available.pence ? `<p>${left(b.available.hoped)} if the money you're not sure about comes.</p>` : ""}${plan.aside ? `<p class="pl-asideline">${icon("jar")}<span>${money(plan.aside)} set aside, not counted here.</span></p>` : ""}`}</section>
      ${s ? `<section class="pl-card pl-short"><h3>${icon("look")}<span>${money(s.pence)} short on ${longDay(s.date)}</span></h3><p class="pl-lead">${s.most > s.pence ? `The most you would be short is <b>${money(s.most)}</b>, on ${longDay(s.mostDate)}.` : "There isn't enough for everything in your plan that day."}</p>
        ${hit.length ? `<p>This affects:</p><ul class="pl-affects">${hit.slice(0, 6).map((x) => `<li><span>${label(x)}, ${shortDay(x.date)}</span><span class="pl-num">${money(x.pence)}</span></li>`).join("")}${hit.length > 6 ? `<li>and ${hit.length - 6} more, in the list below</li>` : ""}</ul>` : ""}
        ${s.back ? `<p>There is enough again on ${longDay(s.back)}.</p>` : ""}${b.shortHoped ? "" : "<p>If the money you're not sure about comes, there is enough every day.</p>"}
        <div class="pl-offers">${offer("check", "pen", "Check my figures")}${offer("flex", "swap", "Look at things that could move or change")}${onAsk ? offer("question", "plus", "Save a question for my support worker") : ""}<a class="pl-quiet" href="/support.html" target="_blank" rel="noopener">${icon("friends")}<span>Get support (opens a new page)</span></a></div></section>` : ""}
      ${empty ? "" : `<section class="pl-card pl-picture"><h3>Day by day</h3><p class="pl-readout" aria-hidden="true"></p>${chart(b)}${b.rows.length > 1 ? `<input class="pl-range" type="range" min="0" max="${b.rows.length - 1}" value="${pick}" aria-label="Look at one day" style="--n:${b.rows.length}">` : ""}
        ${s ? "" : `<p class="pl-lowest">${icon("tick")}<span>Enough every day. The lowest is ${money(b.lowest.pence)}, on ${longDay(b.lowest.date)}.</span></p>`}</section>
      <section class="pl-card"><h3>What happens when</h3><p class="pl-hint">${SAME_DAY}</p><ol class="pl-days${whole ? "" : " pl-cut"}">${days[0]?.date === plan.from ? "" : `<li><h4>${shortDay(plan.from)}</h4><div>${end("Start with", b.start)}</div></li>`}
        ${days.map((r) => `<li><h4>${shortDay(r.date)}</h4><div>${r.date === plan.from ? end("Start with", b.start) : ""}<ul>${r.in.map((x) => line(x, true)).join("")}${r.out.map((x) => line(x)).join("")}</ul>${end("Left", r.sure)}${r.hoped !== r.sure ? `<p class="pl-ifall">${money(r.hoped)}${r.hoped < 0 ? " short" : ""} if all the money comes</p>` : ""}</div></li>`).join("")}</ol>
        ${days.length > 9 ? `<button type="button" class="pl-quiet pl-more" data-do="whole" aria-expanded="${whole}">${whole ? "Show fewer days" : `Show all ${days.length} days`}</button>` : ""}</section>`}
    </div><div class="pl-side">
      ${empty ? "" : `<div class="pl-try">${offer("whatif", "swap", "What if…?<small>Try a change first</small>")}${offer("aside", "jar", `Set some aside<small>${plan.aside ? `${money(plan.aside)} now` : "Only if you want to"}</small>`)}</div>`}
      <section class="pl-card pl-figures"><h3 tabindex="-1" id="pl-figs">My figures</h3><ul class="pl-rows">${row("edit-now", "Money now", "", money(plan.now))}${row("edit-until", "Lasting until", "", shortDay(plan.until))}</ul>
        <h4>Money in</h4><ul class="pl-rows">${rows("income")}${add("Add money coming in", "add", "income")}</ul>
        <h4>${esc(chargeName)}</h4><ul class="pl-rows">${c ? row("edit-charge", chargeName, [`${cap(often(c.every))}, ${c.paid ? "paid for" : "due"} ${shortDay(c.next)}`, c.from === "record" && record?.source && `from ${record.source}`, included && included.replace(/ is included$/, " included").toLowerCase()].filter(Boolean).join(" · "), money(c.pence)) : add("Add my service charge", "edit-charge")}</ul>
        <h4>What matters to me</h4><ul class="pl-rows">${rows("spend")}${add("Add something", "add", "spend")}</ul></section>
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
  function showDay(i) {
    const b = workOut(plan), r = b.rows[(pick = i)], box = view.querySelector(".pl-readout"), range = view.querySelector(".pl-range");
    if (!box) return;
    const what = join([...r.in, ...r.out].map((x) => (x.kind === "charge" ? chargeName : x.label))), hoped = r.hoped === r.sure ? "" : `${left(r.hoped)} if all the money comes`;
    box.innerHTML = `<b class="pl-num">${left(r.sure)}</b><span>${longDay(r.date)}</span><small>${esc([what, hoped].filter(Boolean).join(" · ")) || "Nothing in or out"}</small>`;
    range?.setAttribute("aria-valuetext", [longDay(r.date), left(r.sure), hoped, what].filter(Boolean).join(", "));
    if (range) range.value = i;
    view.querySelector(".pl-cursor").style.left = `${((i + 0.5) / b.rows.length) * 100}%`;
  }
  function draw({ focus = "h2" } = {}) {
    if (screen === "result") pick = Math.min(pick, daysBetween(plan.from, plan.until));
    view.innerHTML = SCREEN[screen]();
    view.classList.toggle("pl-open", !first);
    first = false;
    const at = SETUP.indexOf(step), out = screen === "result" || screen === "stale" || (step && !(setup && at > 0) && !(screen === "item" && item.i > 0));
    shell.querySelector(".pl-back span").textContent = out ? "Back to the flat" : step || (screen === "item" && item.back !== "result") || screen === "preview" ? "Back" : "Back to my plan";
    if (screen === "result") {
      showDay(pick);
      const now = workOut(plan).available.pence;
      if (shown != null && shown !== now) view.querySelector(".pl-money")?.classList.add("pl-changed");
      shown = now;
    }
    if (!focus) return;
    const el = view.querySelector(focus) ?? view.querySelector("h2");
    el.focus({ preventScroll: true });
    el.matches("h2") ? shell.scrollIntoView({ block: "start" }) : el.scrollIntoView({ block: "center" });
  }
  function go(s, focus) {
    err = null; typed = {}; live.innerHTML = "";
    // Nothing on record to confirm, or a charge already in the plan: straight to the questions.
    if (s === "charge" && (!record || plan.charge)) return startItem("charge", { from: plan.charge });
    screen = s;
    draw({ focus: focus || "h2" });
  }
  function fail(key, r) {
    err = { key, ...r };
    draw({ focus: "" });
    (view.querySelector(`#pl-${key}`) ?? view.querySelector(`[name="${key}"]`))?.focus();
  }

  // ---------- Doing ----------
  const find = (l, id) => plan[l].find((x) => x.id === id);
  // Read one typed box on a screen: keep what was typed, then either say what is wrong or carry on.
  const take = (key, data, read, then) => { typed[key] = data.get(key); const r = read(typed[key]); r.text ? fail(key, r) : then(r.v); };
  const showChange = (c, back) => { change = { ...c, back }; go("preview"); };
  const SUBMIT = {
    stale: () => {
      const gone = chargeGone(plan.charge, today), ask = gone && (!plan.charge.paid || (gone >= plan.from && gone !== plan.charge.next));
      queue = ["now", ...(plan.until <= today ? ["until"] : []), ...(ask ? ["paid"] : [])];
      next();
    },
    now: (data) => take("now", data, (v) => readMoney(v, 0), (p) => { apply({ now: p, ...(step && !setup && { from: today, until: plan.until <= today ? addDays(today, 7) : plan.until }) }, `You have ${money(p)} now.`); next(); }),
    aside: (data) => take("aside", data, (v) => readMoney(v, 0), (p) => showChange({ aside: p || null }, "aside")),
    until: (data) => take("until", data, readUntil, setUntil),
    income: (data) => take("label", data, FIELD.label.read, (label) => startItem("income", { preset: { label } })),
    spend: (data) => take("label", data, FIELD.label.read, (label) => startItem("spend", { preset: { label } })),
    charge: () => startItem("charge", { preset: { amount: typedMoney(record.pence), every: record.every, from: "record" } }),
    question: (data) => take("question", data, (v) => { const t = clean(v, 300); return t === null ? { text: REFUSED } : t ? { v: t } : { text: "Type your question first." }; }, (t) => leave(() => onAsk(t))),
    rehearse: (data) => {
      const on = new Set(data.getAll("copy")), some = (l) => plan[l].filter((x) => on.has(`${l}:${x.id}`));
      const figures = structuredClone({ from: plan.from, until: plan.until, now: on.has("now") ? plan.now : null, income: some("income"), charge: on.has("charge") ? plan.charge : null, spend: some("spend"), aside: on.has("aside") ? plan.aside : null });
      leave(() => onRehearse(figures));
    },
    item: (data) => {
      const keys = item.edit ? item.fields : [item.fields[item.i]];
      for (const k of keys) if (data.has(k)) item.v[k] = data.get(k);
      for (const k of keys) {
        const r = FIELD[k].read(item.v[k]);
        if (r.text) return fail(k, r);
        if (k !== "amount") item.v[k] = r.v;
      }
      item.i++;
      unasked();
      item.edit || item.i >= item.fields.length ? finishItem() : go("item");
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
      saveErr = "It didn't save. Everything you typed is still here. Try again, or print a copy.";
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
    if (screen === "item" && !item.edit && item.i > 0) {
      const f = item.fields[item.i - 1];
      // The name was picked on the list screen, so going back past it goes there.
      if (f !== "label" || item.preview) { item.i--; if (!TYPED.includes(f) || f === "date") item.v[f] = null; return go("item"); }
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
    done: () => { const f = view.querySelector("form"); f.elements.label.value.trim() ? SUBMIT[screen](new FormData(f)) : next(); },
    result: () => { step = null; queue = []; go("result", opener); },
    cancel: () => (item.list === "charge" ? next() : go(item.back, opener)),
    pick: (k, v) => { if (screen !== "item") return startItem(screen, { preset: { label: v } }); const d = new FormData(); d.set(k, v); SUBMIT.item(d); },
    maybe: (k) => { view.querySelector(`#pl-${k}`).value = typedMoney(err.maybe); SUBMIT[screen](new FormData(view.querySelector("form"))); },
    until: (_, v) => setUntil(v),
    paid: (_, v) => { apply({ charge: { ...plan.charge, paid: v === "true" } }, v === "true" ? "Marked as paid." : "Still to pay."); next(); },
    edit: (l, id) => startItem(l, { from: find(l, id), back: screen }),
    try: (_, l) => startItem(l, { back: "whatif", preview: true }),
    "try-edit": (l, id) => startItem(l, { from: find(l, id), back: "whatif", preview: true }),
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
    check: () => { const h = view.querySelector("#pl-figs"); h.focus({ preventScroll: true }); h.scrollIntoView({ block: "start" }); },
    question: () => go("question"),
    rehearse: () => go("rehearse"),
    whole: () => { whole = !whole; draw({ focus: "" }); const b = view.querySelector("[data-do=whole]"); b.focus({ preventScroll: true }); b.scrollIntoView({ block: "center" }); },
    print: () => window.print(),
  };
  const on = (el, ev, f) => el.addEventListener(ev, f, { signal: ctl.signal });
  on(shell, "click", (e) => {
    const b = e.target.closest("button"), plot = screen === "result" && e.target.closest(".pl-plot");
    if (b && dialog.contains(b)) return dialog.close(b.value);
    if (b && screen === "result" && view.contains(b)) opener = `[data-do="${b.dataset.do}"][data-k="${b.dataset.k ?? ""}"][data-v="${CSS.escape(b.dataset.v ?? "")}"], [data-do="${b.dataset.do}"]:not([data-v])`;
    if (b?.dataset.do && b.getAttribute("aria-disabled") !== "true") return DO[b.dataset.do](b.dataset.k, b.dataset.v);
    if (plot) { const r = plot.getBoundingClientRect(), n = daysBetween(plan.from, plan.until) + 1; showDay(Math.min(n - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * n)))); }
  });
  on(shell, "input", (e) => { if (e.target.matches(".pl-range")) showDay(+e.target.value); if (e.target.name === "copy") view.querySelector("[type=submit]").textContent = copyWords(view.querySelectorAll("[name=copy]:checked").length); });
  on(shell, "submit", (e) => { e.preventDefault(); SUBMIT[screen](new FormData(e.target)); });
  on(window, "beforeunload", (e) => { if (root.contains(shell) && (changed() || typing())) e.preventDefault(); });

  screen = step ?? (plan.from < today ? "stale" : "result");
  draw({ focus: "" });
  shell.querySelector("h1").focus({ preventScroll: true });
  return close;
}
