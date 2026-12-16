// Pay back rent I owe (TEN-05): check benefits first, the amount owed (checked on a rent statement or not), a slider for what
// they can pay each week, and the date it would be cleared. Like the budget board, money is whole pence. Agreeing the plan
// with the landlord is a contact, drafted until the worker confirms it. No financial advice: the worker checks the figure.
import { esc, chips, art, field, actionBox, clean, REFUSED, isoDay, ukDay, wireFlow } from "./kit.js";
import { tick, pence, gbp, servicesFor, svcChips, noteBox, draftLines } from "./debts.js";

export const MIN = 100, MAX = 5000, STEP = 50; // £1 to £50 a week, in 50p steps
const BEN = [["yes", "Yes, they're right"], ["notyet", "Not checked yet"], ["unsure", "Not sure"]];
const today = () => new Date().toISOString().slice(0, 10);
const addDays = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
export const longDay = (iso) => (isoDay(iso) ? `${ukDay(iso)} ${iso.slice(0, 4)}` : ""); // a plan can run past this year
// How many weekly payments, and the date of the last one. owed and weekly in pence; start = first payment (ISO day).
export function payPlan(owed, weekly, start) {
  if (!(owed > 0) || !(weekly > 0)) return null;
  const n = Math.ceil(owed / weekly);
  return { n, last: isoDay(start) ? addDays(start, (n - 1) * 7) : "", lastP: owed - weekly * (n - 1) };
}
const per = (p) => `${gbp(p)} a week`;

export const arrears = {
  id: "arrears",
  title: "Pay back rent I owe",
  short: "Rent owed plan",
  card: { art: art(`<path d="M10 50 36 28l26 22v30H10z" fill="var(--c-teal-soft)"/><path d="M28 80V62h16v18"/><circle cx="68" cy="58" r="20" fill="var(--card)"/><path d="M68 46v12l8 6"/>`),
    line: "Make a plan to clear rent you owe that you can keep to." },
  words: /arrear|rent owed|owe(?:s)? rent|behind (?:on|with) (?:the )?rent|rent account/i,
  init: () => ({ benefits: "", owed: "", statement: false, left: "", weekly: 500, start: "", svc: "", actions: [] }),

  view(s, ctx) {
    const owedP = pence(s.owed), leftP = pence(s.left), plan = payPlan(owedP, s.weekly, s.start || today()), svcs = servicesFor(ctx?.services, ["money", "housing"]), svc = svcs.find((x) => x.id === s.svc);
    return `<div tabindex="-1" class="fl fl-arrears">
      <section class="fl-next" aria-labelledby="ar-ben-h"><h2 id="ar-ben-h">First: are your benefits right?</h2>
        <p class="muted fl-small">If you're missing money you should get, the plan can be smaller. Not sure? Try "Am I getting what I'm owed?" first.</p>
        ${chips("ben", BEN, s.benefits, "Are your benefits right?")}</section>
      <div class="act-grid2">${field("ar-owed", "How much rent do you owe?", s.owed, 'maxlength="12" inputmode="decimal" placeholder="e.g. £300"')}
        ${field("ar-left", "Money left each week after bills (optional)", s.left, 'maxlength="12" inputmode="decimal" placeholder="From your budget board, e.g. £20"')}</div>
      ${s.owed ? tick("stmt", "", s.statement, "I checked this on a rent statement") : ""}
      <div class="act-f fl-f"><label class="label" for="ar-weekly">What can you pay each week?</label>
        <input type="range" id="ar-weekly" min="${MIN}" max="${MAX}" step="${STEP}" value="${s.weekly}" aria-valuetext="${esc(per(s.weekly))}">
        <output for="ar-weekly" id="ar-out" class="fl-lead"><b>${esc(per(s.weekly))}</b></output></div>
      ${field("ar-start", "First payment date", s.start || today(), 'type="date"')}
      ${plan ? `<section class="fl-summary" aria-labelledby="ar-plan-h"><b id="ar-plan-h">Cleared by ${esc(longDay(plan.last))}</b>
          <span>${plan.n} weekly payment${plan.n > 1 ? "s" : ""} of ${esc(gbp(s.weekly))}${plan.lastP !== s.weekly ? `, the last one ${esc(gbp(plan.lastP))}` : ""}.</span>
          ${leftP !== null && s.weekly > leftP ? `<span class="pill AMBER">This is more than the ${esc(gbp(leftP))} you said is left each week.</span>` : ""}</section>`
        : '<p class="muted fl-small">Example only, not your figures: owing £300 and paying £5 a week takes 60 weeks.</p>'}
      ${plan ? `<section class="fl-next" aria-labelledby="ar-agree-h"><h2 id="ar-agree-h">Agree the plan</h2>
        ${actionBox("act-agree", { what: `Agree the plan with the rent team: ${per(s.weekly)} towards ${gbp(owedP)} owed`, kind: "contact", who: "both" })}
        <h3>Free debt advice (if you want it)</h3>${svcChips("svc", svcs, s.svc, "Which advice service?")}
        ${svc ? actionBox("act-adv", { what: `Get free debt advice from ${svc.name}`, kind: "referral", who: "both" }) : ""}
        <p class="muted fl-small">Worker: check the amount against the rent account before agreeing anything. This tool gives no financial advice.</p></section>` : ""}
      ${noteBox(arrears.lines(s))}
    </div>`;
  },
  on(k, v, s, ctx, el) {
    if (k === "ben") return (s.benefits = s.benefits === v ? "" : v), true;
    if (k === "ar-owed" || k === "ar-left") {
      const t = clean(v, 12), key = k === "ar-owed" ? "owed" : "left";
      if (t === null) { el.value = s[key]; return REFUSED; }
      if (t && pence(t) === null) { el.value = s[key]; return "Type the amount like £300, or leave it blank."; }
      s[key] = t ? gbp(pence(t)) : "";
      if (key === "owed") { s.statement = false; if (!s.start) s.start = today(); }
      return true;
    }
    if (k === "stmt") return (s.statement = !s.statement), true;
    if (k === "ar-weekly") { const p = Math.round(Number(v) / STEP) * STEP; return (s.weekly = Math.min(MAX, Math.max(MIN, p || MIN))), true; }
    if (k === "ar-start") return (s.start = isoDay(v)), true;
    if (k === "svc") return (s.svc = s.svc === v ? "" : v), true;
  },
  wire(root, s, ctx) {
    wireFlow(root, arrears, s, ctx);
    if (root._arIn) return;
    root._arIn = true; // the amount follows the slider while it moves; the plan redraws when it's let go
    root.addEventListener("input", (e) => { if (e.target.id !== "ar-weekly") return; const t = per(Number(e.target.value)); e.target.setAttribute("aria-valuetext", t); root.querySelector("#ar-out b").textContent = t; });
  },
  lines(s) {
    const out = [], owedP = pence(s.owed), leftP = pence(s.left), b = BEN.find(([k]) => k === s.benefits);
    if (b) out.push({ text: `Benefits checked first: ${b[1].toLowerCase().replace("they're", "they are")}.`, who: "tenant", ref: "arrears" });
    if (owedP === null) return [...out, ...draftLines(s, "arrears")];
    out.push({ text: `Rent owed: ${s.owed} (${s.statement ? "checked on a rent statement" : "not checked on a rent statement yet"}).`, who: "both", ref: "arrears" });
    const plan = payPlan(owedP, s.weekly, s.start);
    out.push({ text: `Plan they chose: ${per(s.weekly)}${s.start ? ` from ${longDay(s.start)}` : ""}; ${plan.n} payment${plan.n > 1 ? "s" : ""}${plan.last ? `, cleared by ${longDay(plan.last)}` : ""}.`, who: "tenant", ref: "arrears" });
    if (leftP !== null) out.push({ text: `Money left each week after bills (their figure): ${s.left}. The plan is ${s.weekly > leftP ? "more than" : "within"} that.`, who: "tenant", ref: "arrears" });
    return [...out, ...draftLines(s, "arrears")];
  },
  nextUp(s) {
    if (!s.benefits) return "Check your benefits are right first.";
    if (!s.owed) return "Put in how much rent you owe.";
    if (!s.statement) return "Check the amount on a rent statement.";
    return (s.actions ?? []).some((a) => a.kind === "contact") ? "Agree a date to look at the plan again." : "Agree the plan with the rent team.";
  },
};
