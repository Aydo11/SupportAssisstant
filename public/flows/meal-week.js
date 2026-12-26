// DLS-01 "Cheap meal week": a simple meal for each day, and a shopping list that builds itself. Prices are made-up
// examples, labelled as such: real prices change, so check in the shop. Food support only from the Services directory,
// drafted until the worker confirms it.
import { esc, list, chips, art, field, actionBox, clean, REFUSED, wireFlow } from "./kit.js";
import { noteBox, fitting, kindOf, draftLines, lc } from "./safety-kit.js";
import { pence, gbp } from "./debts.js";
import { printOut, printRow } from "./strengths.js";

// [id, name, example price in pence]. Made up.
export const ITEMS = [["bread", "Loaf of bread", 75], ["beans", "Tins of beans", 120], ["pasta", "Bag of pasta", 70], ["toms", "Tins of chopped tomatoes", 90],
  ["rice", "Bag of rice", 90], ["eggs", "Box of eggs", 150], ["spuds", "Bag of potatoes", 120], ["onion", "Onions", 70], ["veg", "Bag of frozen veg", 110],
  ["cheese", "Block of cheese", 220], ["lentils", "Bag of lentils", 110], ["carrots", "Carrots", 60], ["stock", "Stock cubes", 60], ["kidney", "Tin of kidney beans", 60],
  ["mince", "Pack of mince", 320], ["tuna", "Tin of tuna", 100], ["wraps", "Pack of wraps", 100], ["noodles", "Packs of noodles", 80], ["soy", "Soy sauce", 90]];
export const MEALS = [["beans-toast", "Beans on toast", ["bread", "beans"]], ["pasta", "Pasta with tomato sauce", ["pasta", "toms", "onion", "cheese"]],
  ["egg-rice", "Egg fried rice", ["rice", "eggs", "veg", "soy"]], ["jacket", "Jacket potato with beans", ["spuds", "beans", "cheese"]],
  ["soup", "Lentil soup and bread", ["lentils", "carrots", "onion", "stock", "bread"]], ["omelette", "Omelette and potatoes", ["eggs", "spuds", "cheese"]],
  ["chilli", "Chilli with rice", ["mince", "kidney", "toms", "onion", "rice"]], ["tuna-pasta", "Tuna pasta", ["pasta", "tuna", "veg"]],
  ["wraps", "Cheese and bean wraps", ["wraps", "beans", "cheese"]], ["noodles", "Veg noodles", ["noodles", "veg", "soy"]], ["leftovers", "Leftovers", []]];
export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const meal = (id, s) => MEALS.find(([m]) => m === id) ?? s.own.map((w, i) => [`own${i}`, w, []]).find(([m]) => m === id);
// The shopping list: each thing once, less what they have at home. Their own extras have no price ("check in the shop").
export function shopping(s) {
  const need = new Set(s.days.flatMap((d) => meal(d, s)?.[2] ?? []));
  const items = ITEMS.filter(([id]) => need.has(id));
  const buy = items.filter(([id]) => !s.have.includes(id));
  return { items, buy, extra: s.extra, total: buy.reduce((t, [, , p]) => t + p, 0) };
}
// Over budget: the one change of a planned meal (to another meal on the list, not leftovers) that saves the most. Or null.
export function cheapSwap(s) {
  const now = shopping(s).total;
  let best = null;
  s.days.forEach((id, i) => { if (!MEALS.some(([m]) => m === id) || id === "leftovers") return;
    for (const [m, w] of MEALS) { if (m === id || m === "leftovers") continue;
      const save = now - shopping({ ...s, days: s.days.map((d, j) => (j === i ? m : d)) }).total;
      if (save > 0 && (!best || save > best.save)) best = { i, day: DAYS[i], from: meal(id, s)[1], to: m, toName: w, save }; } });
  return best;
}
export const BUDGETS = [["2000", "£20"], ["2500", "£25"], ["3000", "£30"], ["3500", "£35"]];

export const mealWeek = {
  id: "meal-week",
  title: "Cheap meal week",
  short: "Meal week",
  card: { art: art(`<circle cx="44" cy="50" r="28" fill="var(--c-teal-soft)"/><circle cx="44" cy="50" r="16" fill="var(--card)"/><path d="M80 22v52M74 22v14a6 6 0 0 0 12 0V22"/>`),
    line: "Plan cheap, simple meals for the week." },
  words: /food|meal|cook|shopping|hungry|diet|eat/i,
  init: () => ({ days: ["", "", "", "", "", "", ""], own: [], have: [], extra: [], budget: "", when: "", busy: "", svc: "", printed: false, actions: [] }),

  view(s, ctx = {}) {
    const sh = shopping(s), bud = pence(s.budget), swap = bud && sh.total > bud ? cheapSwap(s) : null, svcs = fitting(ctx.services, "food"), svc = svcs.find((x) => x.id === s.svc);
    const opts = [...MEALS.map(([id, w]) => [id, w]), ...s.own.map((w, i) => [`own${i}`, w])];
    return `<div tabindex="-1" class="fl fl-meals">
      <p class="fl-lead">Pick as many days as you like. One is fine. The shopping list makes itself. Leftovers count as a meal.</p>
      <section class="fl-next" aria-labelledby="ml-money"><h2 id="ml-money">Your food money this week</h2>
        ${chips("bud", BUDGETS, bud === null ? "" : String(bud), "Food money this week")}
        ${field("ml-budget", "Or type your own amount", s.budget, 'maxlength="10" inputmode="decimal" placeholder="e.g. £25"')}
        <p aria-live="polite"><b>Example total so far: ${esc(gbp(sh.total))}</b>${bud ? ` of ${esc(gbp(bud))}` : ""}.</p>
        ${bud ? `<div class="fl-progress" aria-hidden="true"><i style="width:${Math.min(100, Math.round((100 * sh.total) / bud))}%"></i></div>` : ""}
        ${bud && sh.total > bud ? `<p class="fl-fb">That's about ${esc(gbp(sh.total - bud))} over.${swap ? ` Cheap swap: ${esc(swap.day)}'s ${esc(lc(swap.from))} for ${esc(lc(swap.toName))} saves about ${esc(gbp(swap.save))}.` : " Try leftovers on one day."}</p>
          ${swap ? `<button type="button" class="btn ghost" data-k="swap" data-v="${swap.i}">Make this swap</button>` : ""}` : bud && sh.total ? '<p class="fl-small">It fits. Well done.</p>' : ""}
        <p class="muted fl-small">Prices are examples: made up, not real. Check in the shop.</p></section>
      <ul class="fl-days">${DAYS.map((d, i) => `<li class="fl-day"><label class="label" for="ml-${i}">${d}</label>
        <select id="ml-${i}"><option value="">Choose a meal</option>${opts.map(([id, w]) => `<option value="${esc(id)}"${s.days[i] === id ? " selected" : ""}>${esc(w)}</option>`).join("")}</select></li>`).join("")}</ul>
      ${s.days.some(Boolean) ? `${field("ml-when", "A good time to use the kitchen (if you want)", s.when ?? "", 'maxlength="60" placeholder="e.g. Before 5pm, when it is quiet"')}
        ${field("ml-busy", "If the kitchen is busy, I will… (if you want)", s.busy ?? "", 'maxlength="80" placeholder="e.g. Have beans on toast and cook tomorrow"')}` : ""}
      <details class="fl-add"><summary>Add a meal you like</summary>
        ${field("ml-own", "Meal name", "", 'maxlength="40" data-enter="addown" placeholder="e.g. Sausage and mash"')}<button type="button" class="btn ghost" data-k="addown" data-v="">Add the meal</button>
        ${field("ml-extra", "Something to buy for it", "", 'maxlength="40" data-enter="addextra" placeholder="e.g. Sausages"')}<button type="button" class="btn ghost" data-k="addextra" data-v="">Add to the list</button></details>
      ${sh.items.length || sh.extra.length ? `<section class="fl-apptcard" aria-labelledby="ml-list"><h2 id="ml-list">Shopping list</h2>
        <p class="muted fl-small">Example prices: made up, not real. Prices change, so check in the shop. Tap anything you have at home already.</p>
        <ul class="fl-list">${sh.items.map(([id, w, p]) => { const got = s.have.includes(id);
          return `<li>${got ? `<s>${esc(w)}</s>` : esc(w)} <span class="muted">${got ? "got it" : `about ${esc(gbp(p))} (example)`}</span> <button type="button" class="chip" data-k="have" data-v="${esc(id)}" aria-pressed="${got}" aria-label="I have ${esc(w)} at home">I have this</button></li>`; }).join("")}
          ${sh.extra.map((w, i) => `<li>${esc(w)} <span class="muted">price to check</span> <button type="button" class="btn ghost sm" data-k="delextra" data-v="${i}" aria-label="Remove ${esc(w)}">Remove</button></li>`).join("")}</ul>
        <p><b>Example total: about ${esc(gbp(sh.total))}</b>${sh.extra.length ? " plus your own things" : ""}.</p>
        <div class="row fl-row"><button type="button" class="btn ghost" data-k="print" data-v="">Print or save the plan and list</button></div>${printRow}</section>` : ""}
      <section class="fl-next" aria-labelledby="ml-help"><h2 id="ml-help">Food support (if you want it)</h2>
        ${svcs.length ? `<p class="muted fl-small">From the Services directory.</p>${chips("svc", svcs.map((x) => [x.id, x.name]), s.svc, "Food support")}`
          : '<p class="muted">Nothing for this in the Services directory yet. Your worker can ask a manager to add the local one.</p>'}
        ${svc ? actionBox("act-ml", { what: `Get food support from ${svc.name}`, kind: kindOf(svc), who: "both" }) : ""}</section>
      ${noteBox(mealWeek.lines(s))}
    </div>`;
  },
  on(k, v, s, ctx = {}, el, root) {
    const i = /^ml-(\d)$/.exec(k)?.[1];
    if (i !== undefined) { if (v && !meal(v, s)) return; return (s.days[Number(i)] = v), true; }
    if (k === "addown" || k === "addextra") {
      const t = clean(root?.querySelector(k === "addown" ? "#ml-own" : "#ml-extra")?.value, 40);
      if (t === null) return REFUSED;
      if (!t) return "Type it in first.";
      (k === "addown" ? s.own : s.extra).push(t);
      return k === "addown" ? `Added ${t}. Pick it for a day.` : `Added ${t} to the list.`;
    }
    if (k === "delextra") return s.extra.splice(Number(v), 1), "Removed.";
    if (k === "have") return (s.have = s.have.includes(v) ? s.have.filter((x) => x !== v) : [...s.have, v]), true;
    if (k === "bud") { if (!BUDGETS.some(([b]) => b === v)) return; return (s.budget = s.budget === gbp(Number(v)) ? "" : gbp(Number(v))), true; }
    if (k === "swap") { const w = cheapSwap(s); if (!w || String(w.i) !== v) return; s.days[w.i] = w.to; (s.swaps ??= []).push(`${w.from} to ${w.toName}`); return `Swapped. Saves about ${gbp(w.save)}.`; }
    if (k === "ml-budget") { if (v && pence(v) === null) return "Type the amount like £25, or leave it blank."; return (s.budget = v ? gbp(pence(v)) : ""), true; }
    if (k === "ml-when" || k === "ml-busy") { const t = clean(v, k === "ml-when" ? 60 : 80); if (t === null) return REFUSED; return (s[k.slice(3)] = t), true; }
    if (k === "svc") { if (!fitting(ctx.services, "food").some((x) => x.id === v)) return; return (s.svc = s.svc === v ? "" : v), true; }
    if (k === "print") {
      const sh = shopping(s);
      printOut("My meal week", `<h1>My meal week</h1><ul>${DAYS.map((d, n) => `<li><b>${d}:</b> ${esc(meal(s.days[n], s)?.[1] ?? "–")}</li>`).join("")}</ul>${s.when ? `<p><b>Kitchen time:</b> ${esc(s.when)}</p>` : ""}${s.busy ? `<p><b>If the kitchen is busy, I will:</b> ${esc(s.busy)}</p>` : ""}
        <h2>Shopping list</h2><ul>${[...sh.buy.map(([, w]) => w), ...sh.extra].map((w) => `<li>☐ ${esc(w)}</li>`).join("")}</ul><p>Example prices only. Check in the shop.</p>`);
      return (s.printed = true), "Printing. Choose Save as PDF to keep it on your phone.";
    }
  },
  wire(root, s, ctx) { wireFlow(root, mealWeek, s, ctx); },
  lines(s) {
    const out = [], ref = "meal-week", planned = DAYS.map((d, i) => [d, meal(s.days[i], s)?.[1]]).filter(([, m]) => m), sh = shopping(s);
    if (planned.length) out.push({ text: `Meal plan: ${planned.map(([d, m]) => `${d} ${lc(m)}`).join("; ")}.`, who: "tenant", ref });
    if (s.when) out.push({ text: `Kitchen time that suits them, their words: "${s.when}".`, who: "tenant", ref });
    if (s.busy) out.push({ text: `Backup if the kitchen is busy, their words: "${s.busy}".`, who: "tenant", ref });
    const buy = [...sh.buy.map(([, w]) => lc(w)), ...sh.extra];
    if (buy.length) out.push({ text: `Shopping list (example prices only, not checked in a shop): ${list(buy)}.`, who: "both", ref });
    if (s.budget) out.push({ text: `Food money for the week, their figure: ${s.budget}. Example list about ${gbp(sh.total)}: ${sh.total > (pence(s.budget) ?? 0) ? "over" : "within"} it.`, who: "tenant", ref });
    if (s.swaps?.length) out.push({ text: `Made cheap swaps to fit the money: ${list(s.swaps.map(lc))}.`, who: "tenant", ref });
    if (s.printed) out.push({ text: "Chose to print or save the meal plan and list.", who: "tenant", ref });
    return [...out, ...draftLines(s, ref)];
  },
  nextUp(s) {
    const n = s.days.filter(Boolean).length, bud = pence(s.budget);
    if (n && bud && shopping(s).total > bud) return "Over the food money: try the cheap swap.";
    if (!n) return "Pick a meal for any day you like.";
    return s.printed ? "Agree when to go shopping." : "Print or save the shopping list.";
  },
};
