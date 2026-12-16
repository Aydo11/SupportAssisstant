// My medicines (PH-03). Private. The tenant lists what they take in their own words, when, and what it's for, plus any
// missed this week and why. No doses, no judging and no medical advice. Safeguarding reviews: missing a medicine they say
// is important can be a safeguarding concern, so the worker is prompted to follow Valor's procedure and contact the GP or
// pharmacy (a contact, drafted until the worker confirms it).
import { esc, list, chips, pairs, art, field, actionBox, clean, REFUSED, wireFlow } from "./kit.js";
import { gate, stopBtn, pickView, pickOn, said, SAFEGUARD, safeguardLine } from "./health-kit.js";
import { noteBox, draftLines, lc, toggle } from "./safety-kit.js";

export const WHEN = ["Morning", "Lunchtime", "Evening", "Bedtime", "Only when I need it"];
const IMPORTANT = [["yes", "Yes"], ["no", "No"], ["unsure", "Not sure"]];
const MISSED = [["none", "None"], ["some", "Some"], ["lots", "A lot"], ["unsure", "Not sure"]];
export const WHY = ["I forgot", "I ran out", "Couldn't get to the pharmacy", "It made me feel bad", "I felt better", "I didn't want to"];
const HELP = ["A reminder on my phone", "Help to collect it", "A pill box from the pharmacy", "Check my list with the pharmacist", "Nothing for now"];
const MAX = 10;
// The safeguarding prompt: they missed one they said a doctor or pharmacist told them not to miss.
export const worry = (s) => s.meds.filter((m) => m.important === "yes" && (m.missed === "some" || m.missed === "lots"));
const missedAny = (s) => s.meds.some((m) => m.missed === "some" || m.missed === "lots");
const name = (m) => `"${m.name}"`;

export const myMedicines = {
  id: "my-medicines",
  title: "My medicines",
  short: "My medicines",
  private: true,
  discreet: "A private check-in",
  card: { art: art(`<rect x="10" y="30" width="76" height="40" rx="8" fill="var(--c-sky-soft)"/><path d="M29 30v40M48 30v40M67 30v40"/><circle cx="19.5" cy="50" r="5" fill="var(--c-teal-soft)"/><circle cx="57.5" cy="50" r="5" fill="var(--c-teal-soft)"/>`),
    line: "List your medicines in your words, and get help if you're missing any." },
  words: /medic|tablet|pill|prescri|pharmac|dose|inhaler|insulin/i,
  init: () => ({ ok: "", meds: [], why: [], help: [], safeguard: "", actions: [] }),

  view(s) {
    if (s.ok !== "yes") return gate(s, "fl-meds", "This is private and optional. We'll make a list of your medicines, in your words.");
    const w = worry(s);
    return `<div tabindex="-1" class="fl fl-meds">
      <p class="fl-lead">Write each medicine the way you say it. You don't need to say how much you take.</p>
      ${s.meds.length ? `<ol class="fl-tiles">${s.meds.map((m) => `<li class="fl-tile"><h3>${esc(m.name)}</h3>${m.for ? `<p class="muted">For: ${esc(m.for)}</p>` : ""}
        <div class="label">When do you take it?</div>${chips(`when:${m.id}`, pairs(WHEN), m.when, `${m.name}: when`)}
        <div class="label">Did a doctor or pharmacist say it's really important not to miss it?</div>${chips(`imp:${m.id}`, IMPORTANT, m.important, `${m.name}: important not to miss?`)}
        <div class="label">Have you missed any this week?</div>${chips(`miss:${m.id}`, MISSED, m.missed, `${m.name}: missed this week?`)}
        <button type="button" class="btn ghost sm" data-k="del" data-v="${esc(m.id)}" aria-label="Take ${esc(m.name)} off the list">Take it off</button></li>`).join("")}</ol>` : ""}
      ${s.meds.length < MAX ? `<section aria-labelledby="pm-h"><h2 id="pm-h">${s.meds.length ? "Add another medicine" : "Add a medicine"}</h2>
        ${field("pm-name", "Its name, as you say it", "", 'maxlength="60" data-enter="add" placeholder="e.g. my blue inhaler"')}${field("pm-for", "What is it for? (optional)", "", 'maxlength="80" data-enter="add"')}
        <button type="button" class="btn" data-k="add" data-v="">Add to my list</button></section>` : ""}
      ${missedAny(s) ? `<h2>Why were some missed?</h2><p class="muted fl-small">No one is judging. This helps us find the right help.</p>${pickView("why", "Why some were missed", WHY, s.why)}` : ""}
      ${w.length ? `<section class="fl-next" aria-labelledby="pm-sg"><h3 id="pm-sg">For the worker</h3>
        <p class="fl-small">${esc(list(w.map(name)))}: they said it's important not to miss, and they have missed some. This can be a safeguarding concern. Follow Valor's procedure today and contact the GP or pharmacy. Don't give medical advice.</p>
        ${chips("safeguard", SAFEGUARD, s.safeguard, "Safeguarding procedure")}
        ${actionBox("act-gp", { what: `Contact the GP or pharmacy about missed ${list(w.map(name))}`, kind: "contact", who: "worker" })}</section>` : ""}
      ${s.meds.length ? `<h2>What help would you like?</h2>${chips("help", pairs(HELP), s.help, "What help would you like?")}` : ""}
      <p class="muted fl-small">This is not medical advice. Questions about your medicines go to your GP or pharmacist.</p>
      ${noteBox(myMedicines.lines(s))}
      ${stopBtn}
    </div>`;
  },
  on(k, v, s, ctx, el, root) {
    if (k === "ok") return (s.ok = v), true;
    if (k === "add") {
      if (s.meds.length >= MAX) return `${MAX} at most.`;
      const n = clean(root.querySelector("#pm-name")?.value, 60), f = clean(root.querySelector("#pm-for")?.value, 80);
      if (n === null || f === null) return REFUSED;
      if (!n) return "Type its name first.";
      s.meds.push({ id: `m${Date.now().toString(36)}${s.meds.length}`, name: n, for: f, when: [], important: "", missed: "" });
      return `Added ${n}.`;
    }
    if (k === "del") { s.meds = s.meds.filter((m) => m.id !== v); if (!worry(s).length) s.safeguard = ""; return "Taken off the list."; }
    if (k === "help" && HELP.includes(v)) return (s.help = toggle(s.help, v)), true;
    if (k === "safeguard" && SAFEGUARD.some(([x]) => x === v)) return (s.safeguard = s.safeguard === v ? "" : v), true;
    if (k === "why" || k === "why-add") return pickOn(k, v, "why", s.why, root);
    const [p, id] = k.split(":"), m = s.meds.find((x) => x.id === id);
    if (!m) return;
    if (p === "when" && WHEN.includes(v)) return (m.when = toggle(m.when, v)), true;
    if (p === "imp" && IMPORTANT.some(([x]) => x === v)) return (m.important = m.important === v ? "" : v), true;
    if (p === "miss" && MISSED.some(([x]) => x === v)) return (m.missed = m.missed === v ? "" : v), true;
  },
  wire(root, s, ctx) { wireFlow(root, myMedicines, s, ctx); },
  lines(s) {
    if (s.ok === "no") return [{ text: "Chose not to go through their medicines today.", who: "tenant", ref: "my-medicines" }];
    if (s.ok !== "yes" || !s.meds.length) return [];
    const ref = "my-medicines", out = [];
    const bits = (m) => [m.when.length && list(m.when.map(lc)), m.for && `for "${m.for}"`, m.important === "yes" && "they were told not to miss it",
      m.missed && m.missed !== "none" && ({ some: "missed some this week", lots: "missed a lot this week", unsure: "not sure if they missed any" })[m.missed]].filter(Boolean).join(", ");
    out.push({ text: `Medicines, as they told us: ${s.meds.map((m) => `${name(m)}${bits(m) ? ` (${bits(m)})` : ""}`).join("; ")}.`, who: "tenant", ref });
    if (missedAny(s) && s.why.length) out.push({ text: `Why some were missed, in their words: ${said(s.why, WHY).join("; ")}.`, who: "tenant", ref });
    if (s.help.length) out.push({ text: `Help they would like: ${list(s.help.map(lc))}.`, who: "both", ref });
    if (worry(s).length) out.push(...safeguardLine(s, ref));
    return [...out, ...draftLines(s, ref)];
  },
  nextUp(s) {
    if (s.ok !== "yes") return s.ok === "no" ? "Nothing today. Ask again another time." : "Ask if they'd like to list their medicines.";
    if (!s.meds.length) return "Add their first medicine, in their words.";
    const m = s.meds.find((x) => !x.missed);
    if (m) return `Ask if they've missed any ${m.name} this week.`;
    if (worry(s).length && !s.safeguard) return "Worker: follow Valor's procedure and tick the safeguarding step.";
    if (worry(s).length && !(s.actions ?? []).some((a) => a.kind)) return "Worker: draft the contact with the GP or pharmacy.";
    return s.help.length ? "Done. Read back what goes in the note." : "Agree what help they'd like.";
  },
};
