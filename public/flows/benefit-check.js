// Am I getting what I'm owed? (BEN-01): easy yes / no picture questions, then a list of benefits to ASK an adviser about.
// Never a decision and never an amount: only an adviser or the benefit office can say what someone gets. The worker runs a
// full benefits calculator and checks current rates. Advice is a referral, drafted until the worker confirms it.
import { esc, list, chips, art, actionBox, wireFlow } from "./kit.js";
import { servicesFor, svcChips, noteBox, draftLines, toggle } from "./debts.js";

const icon = (body) => art(body).replace('width="96" height="96"', 'width="56" height="56"');
export const QS = [
  ["work", "Do you do paid work?", "Work", icon(`<rect x="16" y="34" width="64" height="42" rx="5" fill="var(--c-sky-soft)"/><path d="M38 34v-8h20v8M16 52h64"/>`)],
  ["health", "Does a health problem or disability make daily life or work harder?", "Health", icon(`<path d="M48 78C20 58 14 44 22 32c7-10 20-8 26 2 6-10 19-12 26-2 8 12 2 26-26 46z" fill="var(--c-pink-soft)"/>`)],
  ["rent", "Do you pay rent or a service charge?", "Rent", icon(`<path d="M16 46 48 20l32 26v32H16z" fill="var(--c-teal-soft)"/><path d="M40 78V58h16v20"/>`)],
  ["ctax", "Do you pay council tax?", "Council tax", icon(`<rect x="20" y="30" width="56" height="48" fill="var(--c-indigo-soft)"/><path d="M14 30h68L48 14zM32 42v24M48 42v24M64 42v24"/>`)],
  ["care", "Do you look after someone who is ill or disabled?", "Caring", icon(`<circle cx="36" cy="30" r="10" fill="var(--c-violet-soft)"/><circle cx="62" cy="38" r="8" fill="var(--c-violet-soft)"/><path d="M18 78c0-16 8-26 18-26s18 10 18 26M48 78c0-12 6-20 14-20s14 8 14 20"/>`)],
  ["kids", "Do children live with you?", "Children", icon(`<circle cx="48" cy="28" r="10" fill="var(--c-green-soft)"/><path d="M34 80V56c0-8 6-14 14-14s14 6 14 14v24"/>`)],
];
const ANS = [["yes", "Yes"], ["no", "No"], ["unsure", "Not sure"]];
export const GETS = ["Universal Credit", "Housing Benefit", "PIP", "ESA", "Council Tax Support", "Carer's Allowance", "Child Benefit", "Nothing yet", "Not sure"];
// [name, plain words, which answer makes it worth asking about]. A list to check, never a decision.
export const ASK = [
  ["Universal Credit", "money to live on if you have no work or low pay", (a) => !!a.work],
  ["Housing Benefit", "help to pay rent in supported housing", (a) => a.rent === "yes" || a.rent === "unsure"],
  ["Council Tax Support", "help to pay council tax", (a) => a.ctax === "yes" || a.ctax === "unsure"],
  ["PIP", "help with the extra costs of a health problem or disability", (a) => a.health === "yes" || a.health === "unsure"],
  ["Extra Universal Credit for health", "if your health makes it hard to work", (a) => a.health === "yes" || a.health === "unsure"],
  ["Carer's Allowance", "if you look after someone a lot each week", (a) => a.care === "yes" || a.care === "unsure"],
  ["Child Benefit", "if you look after a child", (a) => a.kids === "yes" || a.kids === "unsure"],
];
export const toAsk = (s) => ASK.filter(([n, , fits]) => fits(s.ans ?? {}) && !(s.gets ?? []).includes(n));
const HELP = [["calc", "Check now with my worker"], ["adviser", "An advice service"], ["later", "Not today"]];

export const benefitCheck = {
  id: "benefit-check",
  title: "Am I getting what I'm owed?",
  short: "Benefit check",
  card: { art: art(`<path d="M20 40h56l-4 38H24z" fill="var(--c-violet-soft)"/><path d="M34 40c0-10 6-16 14-16s14 6 14 16"/><path d="M42 54c0-4 3-6 6-6s6 2 6 6c0 4-6 5-6 10M48 70v1"/>`),
    line: "Answer easy questions to see which benefits to ask about." },
  words: /benefit|entitle|universal credit|\buc\b|\bpip\b|low income|not enough money/i,
  init: () => ({ ans: {}, gets: [], help: "", svc: "", actions: [] }),

  view(s, ctx) {
    const asks = toAsk(s), answered = Object.keys(s.ans).length, svcs = servicesFor(ctx?.services, ["benefits"]), svc = svcs.find((x) => x.id === s.svc);
    return `<div tabindex="-1" class="fl fl-bencheck">
      <p class="fl-lead">Answer what you're happy to. Skip any question you like.</p>
      <ol class="fl-tiles">${QS.map(([k, q, , pic]) => `<li class="fl-tile${s.ans[k] === "yes" ? " is-have" : ""}"><div class="fl-tile-h">${pic}<h3>${esc(q)}</h3></div>
        ${chips(`ans:${k}`, ANS, s.ans[k] ?? "", q)}</li>`).join("")}</ol>
      <h2>What do you get now?</h2>${chips("gets", GETS.map((g) => [g, g]), s.gets, "What do you get now?")}
      ${answered ? `<section class="fl-summary" aria-labelledby="bc-ask-h"><b id="bc-ask-h">${asks.length ? "Benefits to ask an adviser about" : "Nothing new to ask about from these answers"}</b>
        ${asks.length ? `<ul class="fl-list">${asks.map(([n, w]) => `<li><b>${esc(n)}</b>: ${esc(w)}</li>`).join("")}</ul>` : ""}
        <span>This list is not a decision. Only an adviser or the benefit office can say what you can get.</span></section>
      <p class="muted fl-small">Worker: run a full benefits calculator together and check current rates and rules. This tool shows no amounts.</p>
      <h2>Who will help you check?</h2>${chips("help", HELP, s.help, "Who will help you check?")}
      ${s.help === "adviser" ? `${svcChips("svc", svcs, s.svc, "Which advice service?")}${actionBox("act-ben", { what: `Benefits check with ${svc ? svc.name : "an advice service"}${asks.length ? `: ask about ${list(asks.map(([n]) => n))}` : ""}`, kind: "referral", who: "both" })}` : ""}
      ${s.help === "calc" ? actionBox("act-calc", { what: "Do a full benefits check together", who: "both" }) : ""}` : ""}
      ${noteBox(benefitCheck.lines(s))}
    </div>`;
  },
  on(k, v, s) {
    if (k.startsWith("ans:")) { const q = k.slice(4); if (s.ans[q] === v) delete s.ans[q]; else s.ans[q] = v; return true; }
    if (k === "gets") {
      if (v === "Nothing yet" || v === "Not sure") return (s.gets = s.gets.includes(v) ? [] : [v]), true;
      s.gets = s.gets.filter((g) => g !== "Nothing yet" && g !== "Not sure");
      return toggle(s.gets, v);
    }
    if (k === "help") return (s.help = s.help === v ? "" : v), true;
    if (k === "svc") return (s.svc = s.svc === v ? "" : v), true;
  },
  wire(root, s, ctx) { wireFlow(root, benefitCheck, s, ctx); },
  lines(s) {
    const out = [], said = QS.filter(([k]) => s.ans?.[k]).map(([k, , short]) => `${short.toLowerCase()}: ${ANS.find(([a]) => a === s.ans[k])[1].toLowerCase()}`);
    if (said.length) out.push({ text: `Benefit check answers: ${said.join("; ")}.`, who: "tenant", ref: "benefit-check" });
    if (s.gets?.length) out.push({ text: `Gets now: ${list(s.gets.map((g) => (g === "Nothing yet" ? "nothing yet" : g === "Not sure" ? "not sure" : g)))}.`, who: "tenant", ref: "benefit-check" });
    if (said.length) { const a = toAsk(s); out.push({ text: a.length ? `To ask an adviser about (a list to check, not a decision): ${list(a.map(([n]) => n))}.` : "No new benefits to ask about from these answers.", who: "both", ref: "benefit-check" }); }
    const h = HELP.find(([k]) => k === s.help);
    if (h) out.push({ text: `Help to check: ${h[1].toLowerCase().replace("my worker", "the worker")}.`, who: "tenant", ref: "benefit-check" });
    return [...out, ...draftLines(s, "benefit-check")];
  },
  nextUp(s) {
    const left = QS.find(([k]) => !s.ans[k]);
    if (left) return `Answer: ${left[1].toLowerCase()}`;
    if (!s.gets.length) return "Say what you get now.";
    return s.help ? "Agree when the check will happen." : "Pick who will help you check.";
  },
};
