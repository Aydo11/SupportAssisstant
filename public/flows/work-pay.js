// WRK-07 "Will work pay?": "now" and "with this job" side by side, with made-up example figures only (never real wages,
// benefits, rates or fares). It shows the idea that benefit can go down bit by bit as pay goes up. The worker gets a proper
// better-off calculation from the Services directory, drafted until confirmed. No financial advice; no figures in the note.
import { esc, list, chips, art, actionBox, wireFlow } from "./kit.js";
import { noteBox, fitting, kindOf, draftLines, lc } from "./safety-kit.js";
import { gbp } from "./debts.js";

// Made-up numbers, in pence a month (pay is per hour). Not the real minimum wage, benefit, allowance, taper or fares.
export const EX = { pay: 1000, benefit: 40000, allowance: 30000, keep: 0.5, travel: 6000 };
export function example(hours) {
  const h = Math.max(0, Math.min(40, Math.round(Number(hours) || 0)));
  const work = Math.round((h * EX.pay * 52) / 12), benefit = Math.max(0, EX.benefit - Math.round(EX.keep * Math.max(0, work - EX.allowance))), travel = h ? EX.travel : 0;
  return { h, now: EX.benefit, work, benefit, travel, left: work + benefit - travel };
}
export const WORRIES = [["benefits", "Losing my benefits", "How much benefit would I keep at these hours?"], ["rent", "Paying my rent here", "What happens to help with my rent?"],
  ["hours", "Not getting enough hours", "What if my hours change week to week?"], ["monthly", "Waiting for my first pay", "How do I manage until the first pay day?"],
  ["travel", "Travel and lunch costs", "Is there help with travel or work clothes at the start?"], ["ends", "If the job ends", "What happens if the job ends? How fast can I claim again?"]];

export const workPay = {
  id: "work-pay",
  title: "Will work pay?",
  short: "Will work pay?",
  card: { art: art(`<path d="M48 18v58M24 76h48"/><path d="M18 34h60" /><path d="M18 34l-8 20h16zM78 34l-8 20h16z" fill="var(--c-sky-soft)"/><circle cx="48" cy="14" r="5" fill="var(--amber-soft)"/>`),
    line: "See what could happen to your money if you start work." },
  words: /better.?off|start(ing)? work|job offer|lose (my )?benefit|work pay|hours of work|back to work/i,
  init: () => ({ hours: 16, looked: false, worries: [], svc: "", actions: [] }),

  view(s, ctx = {}) {
    const e = example(s.hours), svcs = [...fitting(ctx.services, "benefits"), ...fitting(ctx.services, "work")].filter((x, i, a) => a.indexOf(x) === i), svc = svcs.find((x) => x.id === s.svc);
    const row = (w, a, b) => `<tr><th scope="row">${esc(w)}</th><td>${a}</td><td>${b}</td></tr>`;
    const qs = WORRIES.filter(([k]) => s.worries.includes(k));
    return `<div tabindex="-1" class="fl fl-workpay">
      <p class="fl-lead">This is a made-up example, not your money. It shows the idea: as you earn more, some benefit can go down bit by bit, but you can still end up with more.</p>
      <div class="act-f fl-f"><label class="label" for="wp-hours">Hours of work a week (example)</label>
        <input type="range" id="wp-hours" min="0" max="40" step="1" value="${e.h}" aria-valuetext="${e.h} hours a week">
        <output for="wp-hours" class="fl-lead"><b>${e.h} hours a week</b></output></div>
      <div class="fl-compare"><table style="min-width:0"><caption class="muted fl-small">Example figures for a month. Made up: not real pay, benefits or fares.</caption>
        <thead><tr><th scope="col"><span class="sr">Money</span></th><th scope="col">Now (example)</th><th scope="col">With this job (example)</th></tr></thead><tbody>
        ${row("Pay from work", "£0", esc(gbp(e.work)))}${row("Benefit", esc(gbp(e.now)), esc(gbp(e.benefit)))}
        ${row("Travel to work", "£0", e.travel ? `– ${esc(gbp(e.travel))}` : "£0")}
        <tr class="fl-hot"><th scope="row">Money left</th><td><b>${esc(gbp(e.now))}</b></td><td><b>${esc(gbp(e.left))}</b></td></tr></tbody></table></div>
      <p class="muted fl-small">In this example: pay is ${esc(gbp(EX.pay))} an hour, and benefit goes down ${Math.round(EX.keep * 100)}p for each £1 earned over ${esc(gbp(EX.allowance))}. Real rules and amounts are different for everyone.</p>
      <section class="fl-next" aria-labelledby="wp-w"><h2 id="wp-w">What worries you about starting work?</h2><p class="muted fl-small">Tap any. These become questions for an adviser.</p>
        ${chips("worry", WORRIES.map(([k, w]) => [k, w]), s.worries, "What worries you about starting work?")}
        ${qs.length ? `<h3>Questions to ask</h3><ul class="fl-list">${qs.map(([, , q]) => `<li>${esc(q)}</li>`).join("")}</ul>` : ""}</section>
      <section class="fl-next" aria-labelledby="wp-calc"><h2 id="wp-calc">Get your real figures</h2>
        <p><b>For ${esc(ctx.me || "the worker")}:</b> these figures are made up. Before any decision, get a proper better-off calculation from a benefits adviser and check current figures. This tool gives no financial advice.</p>
        ${svcs.length ? `<p class="muted fl-small">From the Services directory.</p>${chips("svc", svcs.map((x) => [x.id, x.name]), s.svc, "Who can do a better-off calculation?")}`
          : '<p class="muted">Nothing for this in the Services directory yet. Your worker can ask a manager to add the local one.</p>'}
        ${svc ? actionBox("act-wp", { what: `Get a better-off calculation from ${svc.name}`, kind: kindOf(svc), who: "both" }) : ""}</section>
      ${noteBox(workPay.lines(s))}
    </div>`;
  },
  on(k, v, s, ctx = {}) {
    if (k === "wp-hours") return (s.hours = example(v).h), (s.looked = true), true;
    if (k === "worry" && WORRIES.some(([w]) => w === v)) return (s.worries = s.worries.includes(v) ? s.worries.filter((x) => x !== v) : [...s.worries, v]), true;
    if (k === "svc") { if (![...fitting(ctx.services, "benefits"), ...fitting(ctx.services, "work")].some((x) => x.id === v)) return; return (s.svc = s.svc === v ? "" : v), true; }
  },
  wire(root, s, ctx) { wireFlow(root, workPay, s, ctx); },
  lines(s) {
    const out = [], ref = "work-pay", ws = WORRIES.filter(([k]) => s.worries.includes(k));
    if (s.looked) out.push({ text: "Looked at a made-up example of how pay and benefit can change with work (example figures only, not their real money).", who: "both", ref });
    if (ws.length) out.push({ text: `Worries about starting work: ${list(ws.map(([, w]) => lc(w)))}.`, who: "tenant", ref });
    return [...out, ...draftLines(s, ref)];
  },
  nextUp(s) {
    if (!s.looked) return "Move the hours to see the example change.";
    if (!s.worries.length) return "Ask what worries them about starting work.";
    return (s.actions ?? []).some((a) => a.kind) ? "Read back what goes in the note." : "Draft a proper better-off calculation.";
  },
};
