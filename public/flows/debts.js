// What do I owe? (MON-01): each debt on a card, put on a pile (must pay first / can wait), then the three to sort first.
// Same card board as bills.js. Amounts are "about" unless checked on a letter. Never an account or reference number.
// Also holds the small money helpers the other money tools share (benefit-check, money-stopped, arrears, warning).
import { esc, list, chips, art, field, actionBox, clean, REFUSED, wireFlow } from "./kit.js";

// ---------- Shared by the money tools ----------
// Pounds typed → pence, or null. "£42.10", "1,200", "300". No minus, no letters, at most 2 decimals.
export function pence(t) {
  const m = String(t ?? "").trim().replace(/^£\s*/, "").replace(/,(?=\d{3}\b)/g, "").match(/^(\d{1,6})(?:\.(\d{1,2}))?$/);
  return m ? Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0")) : null;
}
export const gbp = (p) => `£${Math.floor(p / 100).toLocaleString("en-GB")}${p % 100 ? `.${String(p % 100).padStart(2, "0")}` : ""}`;
// Services from the admin Services directory only, by topic. Nothing is ever made up.
export const servicesFor = (services = [], topics = []) => services.filter((x) => x?.name && (x.topics ?? []).some((t) => topics.includes(t)));
export const svcChips = (k, svcs, on, label) => svcs.length ? `<p class="muted fl-small">From the Services directory.</p>${chips(k, svcs.map((y) => [y.id, y.name]), on ?? "", label)}`
  : '<p class="muted fl-small">Nothing for this in the Services directory yet. Your worker can ask a manager to add the local one.</p>';
// The exact words that go in the note (the read-back uses the same words).
export const noteBox = (lines) => lines.length ? `<details class="fl-add"><summary>What goes in the note</summary><ul class="fl-list">${lines.map((l) => `<li>${esc(l.text)}</li>`).join("")}</ul>
  <p class="muted fl-small">The read-back shows these same words. Change anything above and this changes too.</p></details>` : "";
// An on/off button that shows a tick when on (same look as the chips).
export const tick = (k, v, on, words) => `<div class="chips fl-chips"><button type="button" class="chip" data-k="${esc(k)}" data-v="${esc(v)}" aria-pressed="${!!on}">${esc(words)}</button></div>`;
// A drafted action's line, the same in every money tool.
export const draftLines = (s, ref) => (s.actions ?? []).filter((a) => a.kind).map((a) => ({ text: `${a.what}: drafted, not done until the worker confirms it.`, who: a.who, status: "drafted", ref }));
// Toggle v in a list, at most max (returns a message when full).
export const toggle = (arr, v, max = 99) => (arr.includes(v) ? (arr.splice(arr.indexOf(v), 1), true) : arr.length >= max ? `${max === 3 ? "Three" : max} at most. Take one off first.` : (arr.push(v), true));

// ---------- What do I owe? ----------
export const TYPES = [["rent", "Rent"], ["ctax", "Council tax"], ["energy", "Gas or electric"], ["water", "Water"], ["fine", "Court fine"],
  ["phone", "Phone or internet"], ["credit", "Credit card or catalogue"], ["loan", "Loan"], ["overpay", "Benefit overpayment"], ["people", "Friends or family"], ["other", "Something else"]];
export const PILES = [["first", "Must pay first"], ["wait", "Can wait"]];
const typeOf = (k) => TYPES.find(([t]) => t === k)?.[1] ?? "Something else";
export const debtName = (d) => `${typeOf(d.type)}${d.to ? ` to ${d.to}` : ""}`;
const lower = (t) => t[0].toLowerCase() + t.slice(1);
const about = (d) => (d.amount ? `about ${d.amount}${d.checked ? ", checked on a letter" : ", not checked on a letter yet"}` : "amount not known");

export const debts = {
  id: "debts",
  title: "What do I owe?",
  short: "What I owe",
  card: { art: art(`<rect x="18" y="40" width="58" height="36" rx="4" fill="var(--c-sky-soft)"/><rect x="14" y="30" width="58" height="36" rx="4" fill="var(--c-indigo-soft)"/><rect x="10" y="20" width="58" height="36" rx="4" fill="var(--red-soft)"/><path d="m10 24 29 18 29-18"/>`),
    line: "Put each debt on a card and see which ones to sort first." },
  words: /debt|\bowe\b|owing|arrear|loan|catalogue|credit card|bailiff|enforcement|court fine/i,
  init: () => ({ debts: [], top: [], newType: "", svc: "", actions: [] }),

  view(s, ctx) {
    const card = (d) => `<li class="fl-bill is-${d.pile === "first" ? "help" : d.pile === "wait" ? "paid" : "new"}"><div class="fl-bill-h"><b>${esc(debtName(d))}</b>
        ${d.amount ? `<span class="pill soft">About ${esc(d.amount)}</span>` : '<span class="muted">Amount not known</span>'}</div>
      ${d.amount ? tick("chk", d.id, d.checked, "I checked the amount on a letter") : ""}
      ${chips(`pile:${d.id}`, PILES, d.pile ?? "", `${debtName(d)}: which pile?`)}
      <button type="button" class="btn ghost sm" data-k="del" data-v="${esc(d.id)}" aria-label="Remove ${esc(debtName(d))}">Remove</button></li>`;
    const pile = (k, w) => { const on = s.debts.filter((d) => (d.pile ?? "") === k);
      return on.length ? `<section aria-labelledby="dt-${k || "new"}"><h2 id="dt-${k || "new"}">${w} (${on.length})</h2><ul class="fl-timeline">${on.map(card).join("")}</ul></section>` : ""; };
    const svcs = servicesFor(ctx?.services, ["money"]), svc = svcs.find((x) => x.id === s.svc);
    return `<div tabindex="-1" class="fl fl-debts">
      <p class="fl-lead">Put each debt on a card. Then put each card on a pile. Leave out account and reference numbers: we don't keep those.</p>
      <p class="muted fl-small">Debt advisers usually put rent, council tax, gas or electric and court fines first, because they can lead to losing your home, your heating or going to court. You choose the pile.</p>
      ${pile("", "Not on a pile yet")}${pile("first", "Must pay first")}${pile("wait", "Can wait")}
      <details class="fl-add"${s.debts.length ? "" : " open"}><summary>Add a debt</summary>
        <div class="label">What is it for?</div>${chips("newtype", TYPES, s.newType, "What is the debt for?")}<div class="act-grid2">
        ${field("dt-to", "Who is it to? (optional)", "", 'maxlength="40" placeholder="e.g. The energy company"')}${field("dt-amount", "About how much? (optional)", "", 'maxlength="12" placeholder="e.g. £300"')}</div>
        <button type="button" class="btn" data-k="add" data-v="">Add the card</button></details>
      ${s.debts.length ? `<section class="fl-next" aria-labelledby="dt-top-h"><h2 id="dt-top-h">Which three to sort first?</h2><p class="muted fl-small">Tap them in order. Most urgent first.</p>
        ${chips("top", s.debts.map((d) => [d.id, `${s.top.includes(d.id) ? `${s.top.indexOf(d.id) + 1}. ` : ""}${debtName(d)}`]), s.top, "Which three to sort first?")}</section>
      <section class="fl-next" aria-labelledby="dt-adv-h"><h2 id="dt-adv-h">Free debt advice (if you want it)</h2>
        ${svcChips("svc", svcs, s.svc, "Which debt advice service?")}
        ${actionBox("act-debt", { what: `Get free debt advice${svc ? ` from ${svc.name}` : ""}`, kind: "referral", who: "both" })}
        <p class="muted fl-small">Worker: check each amount against the letters. This tool gives no financial advice.</p></section>` : ""}
      ${noteBox(debts.lines(s))}
    </div>`;
  },
  on(k, v, s, ctx, el, root) {
    if (k === "newtype") return (s.newType = s.newType === v ? "" : v), true;
    if (k === "add") {
      const to = clean(root.querySelector("#dt-to")?.value, 40), amount = clean(root.querySelector("#dt-amount")?.value, 12);
      if (to === null || amount === null) return REFUSED;
      if (!s.newType) return "Tap what the debt is for first.";
      if (amount && pence(amount) === null) return "Type the amount like £300, or leave it blank.";
      const d = { id: `d${Date.now().toString(36)}${s.debts.length}`, type: s.newType, to, amount: amount ? gbp(pence(amount)) : "", checked: false, pile: "", by: ctx?.by?.() ?? "tenant" };
      s.debts.push(d); s.newType = "";
      return `Added ${debtName(d)}. Now put it on a pile.`;
    }
    if (k === "del") return (s.debts = s.debts.filter((d) => d.id !== v)), (s.top = s.top.filter((x) => x !== v)), "Removed.";
    if (k === "chk") { const d = s.debts.find((x) => x.id === v); return d && ((d.checked = !d.checked), true); }
    if (k === "top") return toggle(s.top, v, 3);
    if (k === "svc") return (s.svc = s.svc === v ? "" : v), true;
    const [what, id] = k.split(":"), d = s.debts.find((x) => x.id === id);
    if (what === "pile" && d) return (d.pile = d.pile === v ? "" : v), `${debtName(d)}: ${d.pile ? PILES.find(([p]) => p === v)[1].toLowerCase() : "back off the pile"}.`;
  },
  wire(root, s, ctx) { wireFlow(root, debts, s, ctx); },
  lines(s) {
    const out = [], ds = s.debts ?? [];
    for (const [k, w] of [...PILES, ["", "Not on a pile yet"]]) {
      const on = ds.filter((d) => (d.pile ?? "") === k);
      if (on.length) out.push({ text: `${w}: ${list(on.map((d) => `${lower(debtName(d))} (${about(d)})`))}.`, who: k ? "tenant" : "both", ref: "debts" });
    }
    const top = (s.top ?? []).map((id) => ds.find((d) => d.id === id)).filter(Boolean);
    if (top.length) out.push({ text: `To sort first, in this order: ${top.map((d, i) => `${i + 1}. ${lower(debtName(d))}`).join("; ")}.`, who: "tenant", ref: "debts" });
    return [...out, ...draftLines(s, "debts")];
  },
  nextUp(s) {
    if (!s.debts.length) return "Add the first debt.";
    const loose = s.debts.find((d) => !d.pile);
    if (loose) return `Put ${lower(debtName(loose))} on a pile.`;
    return s.top.length ? "Decide if you want free debt advice." : "Pick up to three to sort first.";
  },
};
