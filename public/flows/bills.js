// Bills and letters on one list with due dates and where each one is (paid / to pay / disputed / ask for help), and
// what to gather for an adviser. Never an account or reference number: long numbers are refused and not kept.
import { esc, list, chips, pairs, art, field, area, actionBox, clean, REFUSED, isoDay, ukDay, overdue, wireFlow } from "./kit.js";

export const STATE = [["paid", "Paid"], ["topay", "To pay"], ["disputed", "Disputed"], ["help", "Ask for help"]];
const GATHER = ["The letter or bill", "The last bill before it", "Bank statements", "Benefit letters", "Tenancy agreement", "Payment receipts"];
const byDue = (a, b) => (a.due || "9").localeCompare(b.due || "9");

export const bills = {
  id: "bills",
  title: "Sort out bills and letters",
  short: "Bills and letters",
  card: { art: art(`<rect x="14" y="30" width="56" height="40" rx="4" fill="var(--c-indigo-soft)"/><path d="m14 34 28 20 28-20"/><circle cx="72" cy="66" r="14" fill="var(--card)"/><path d="M72 58v8l6 4"/>`),
    line: "Put your bills and letters in date order and mark each one paid, to pay or needs help." },
  words: /bill|letter|arrear|debt|council tax|energy|gas|electric|water|overdue|bailiff|fine/i,
  init: () => ({ items: [], gather: [], questions: "", actions: [] }),

  view(s) {
    const items = [...s.items].sort(byDue), helpOnes = items.filter((x) => x.state === "help" || x.state === "disputed");
    return `<div tabindex="-1" class="fl fl-bills">
      <p class="fl-lead">Add each bill or letter. Leave out account and reference numbers: we don't keep those.</p>
      ${items.length ? `<ol class="fl-timeline" aria-label="Bills and letters by due date">${items.map((x) => { const late = x.state !== "paid" && overdue(x.due);
        return `<li class="fl-bill is-${esc(x.state || "new")}${late ? " is-late" : ""}"><div class="fl-bill-h"><b>${esc(x.what)}</b>${x.from ? `<span class="muted">${esc(x.from)}</span>` : ""}
          <span class="fl-due">${x.due ? `${late ? "Overdue: " : "Due "}${esc(ukDay(x.due))}` : "No date"}</span>${x.amount ? `<span class="pill soft">${esc(x.amount)}</span>` : ""}</div>
          ${chips(`state:${x.id}`, STATE, x.state ?? "", `${x.what}: where is it now?`)}
          <button type="button" class="btn ghost sm" data-k="del" data-v="${esc(x.id)}" aria-label="Remove ${esc(x.what)}">Remove</button></li>`; }).join("")}</ol>` : ""}
      <details class="fl-add"${items.length ? "" : " open"}><summary>Add a bill or letter</summary><div class="act-grid2">
        ${field("b-what", "What is it?", "", 'maxlength="50" placeholder="e.g. Gas bill, council tax letter"')}${field("b-from", "Who from?", "", 'maxlength="40" placeholder="e.g. The energy company"')}
        ${field("b-due", "Due date", "", 'type="date"')}${field("b-amount", "Amount (optional)", "", 'maxlength="12" placeholder="e.g. £42.10"')}</div>
        <button type="button" class="btn" data-k="add" data-v="">Add to the list</button></details>
      ${helpOnes.length ? `<section class="fl-next" aria-labelledby="b-help-h"><h2 id="b-help-h">Get ready for an adviser</h2><p class="muted">For: ${esc(list(helpOnes.map((x) => x.what)))}.</p>
        <div class="label">What to gather</div>${chips("gather", pairs(GATHER), s.gather, "What to gather")}
        ${area("b-qs", "Questions for the adviser (your words)", s.questions, 'maxlength="300"')}
        ${actionBox("act-adv", { what: `Get advice about ${helpOnes[0].what.toLowerCase()}`, kind: "referral", who: "both" })}
        ${actionBox("act-call", { what: `Phone ${helpOnes[0].from || "them"} about ${helpOnes[0].what.toLowerCase()}`, who: "tenant", label: "Add a phone call as an action" })}</section>` : ""}
    </div>`;
  },
  on(k, v, s, ctx, el, root) {
    if (k === "add") {
      const val = (id, n) => clean(root.querySelector(`#${id}`)?.value, n), what = val("b-what", 50), from = val("b-from", 40), amount = val("b-amount", 12);
      if ([what, from, amount].includes(null)) return REFUSED;
      if (amount && !/^£?\s?\d{1,4}(,\d{3})?(\.\d{1,2})?$/.test(amount)) return "Type the amount like £42.10, or leave it blank.";
      if (!what) return "Say what the bill or letter is first.";
      s.items.push({ id: `b${Date.now().toString(36)}${s.items.length}`, what, from, amount: amount && !amount.startsWith("£") ? `£${amount}` : amount, due: isoDay(root.querySelector("#b-due")?.value), state: "", by: ctx?.by?.() ?? "tenant" });
      return `Added ${what}.`;
    }
    if (k === "del") return (s.items = s.items.filter((x) => x.id !== v)), "Removed.";
    if (k === "gather") return (s.gather = s.gather.includes(v) ? s.gather.filter((x) => x !== v) : [...s.gather, v]), true;
    if (k === "b-qs") { const t = clean(v, 300); if (t === null) { el.value = s.questions; return REFUSED; } return (s.questions = t), true; }
    const [what, id] = k.split(":"), x = s.items.find((i) => i.id === id);
    if (what === "state" && x) return (x.state = x.state === v ? "" : v), true;
  },
  wire(root, s, ctx) { wireFlow(root, bills, s, ctx); },
  lines(s) {
    const out = [], items = [...s.items].sort(byDue), w = (st) => STATE.find(([k]) => k === st)?.[1].toLowerCase() ?? "not decided";
    for (const who of ["tenant", "worker", "both"]) {
      const mine = items.filter((x) => (x.by ?? "tenant") === who);
      if (mine.length) out.push({ text: `Bills and letters listed: ${list(mine.map((x) => `${x.what}${x.due ? ` (due ${ukDay(x.due)})` : ""}: ${w(x.state)}${x.state !== "paid" && overdue(x.due) ? ", overdue" : ""}`))}.`, who, ref: "bills" });
    }
    if (s.gather.length) out.push({ text: `To gather for an adviser: ${list(s.gather.map((g) => g.toLowerCase()))}.`, who: "tenant", ref: "bills" });
    if (s.questions) out.push({ text: `Their questions for the adviser: "${s.questions}".`, who: "tenant", ref: "bills" });
    for (const a of s.actions ?? []) if (a.kind) out.push({ text: `${a.what}: drafted, not done until the worker confirms it.`, who: a.who, status: "drafted", ref: "bills" });
    return out;
  },
  nextUp(s) {
    if (!s.items.length) return "Add the first bill or letter.";
    const open = [...s.items].sort(byDue).find((x) => !x.state);
    if (open) return `Mark where ${open.what.toLowerCase()} is up to.`;
    const late = s.items.find((x) => x.state === "topay" && overdue(x.due));
    if (late) return `${late.what} is overdue. Agree what to do today.`;
    return s.items.some((x) => ["help", "disputed"].includes(x.state)) && !s.gather.length ? "Pick what to gather for the adviser." : "Agree who does each next step.";
  },
};
