// A GP, dentist or hospital appointment card, built one detail at a time: each answer lands on the card.
// Support, not treatment: no clinical advice; the questions are the tenant's own.
import { esc, list, chips, pairs, art, field, actionBox, clean, REFUSED, isoDay, ukDay, wireFlow } from "./kit.js";

const KIND = [["gp", "GP"], ["dentist", "Dentist"], ["hospital", "Hospital"], ["other", "Other"]];
const TRAVEL = ["Walk", "Bus", "Train", "Lift from someone", "Taxi"];
const HELPER = ["Going on my own", "My worker", "Family or a friend"];
const BRING = ["The letter or text", "List of my medicines", "Photo ID", "Glasses", "My questions"];
const ACCESS = ["Interpreter", "Step-free access", "Extra time", "Quiet place to wait", "Someone with me"];
// The card's parts in the order they are revealed.
export const PARTS = [["when", "When"], ["where", "Where"], ["travel", "How I'll get there"], ["helper", "Who can help"], ["questions", "Questions to ask"], ["bring", "What to bring"], ["access", "Access needs"]];

const filled = (s, k) => ({ when: s.date || s.time, where: s.where, travel: s.travel, helper: s.helper, questions: s.questions.length, bring: s.bring.length, access: s.access.length })[k];
const shownOnCard = (s, k) => ({ when: [ukDay(s.date), s.time].filter(Boolean).join(", "), where: s.where, travel: s.travel, helper: [s.helper, s.helperName].filter(Boolean).join(": "),
  questions: s.questions.join(" · "), bring: list(s.bring), access: list(s.access) })[k];

export const healthAppt = {
  id: "health-appt",
  title: "Get ready for an appointment",
  short: "Appointment card",
  card: { art: art(`<rect x="16" y="20" width="64" height="60" rx="6" fill="var(--c-teal-soft)"/><path d="M16 36h64M32 14v12M64 14v12"/><path d="M48 46v20M38 56h20" stroke="var(--c-teal)" stroke-width="5"/>`),
    line: "Make a card for a GP, dentist or hospital visit: when, where, how you'll get there and what to ask." },
  words: /\bgp\b|doctor|dentist|hospital|appointment|clinic|health|nurse|physio/i,
  init: () => ({ kind: "", booked: "", step: 0, date: "", time: "", where: "", travel: "", helper: "", helperName: "", questions: [], bring: [], access: [], actions: [] }),

  view(s) {
    const kindW = KIND.find(([k]) => k === s.kind)?.[1] ?? "";
    const part = PARTS[Math.min(s.step, PARTS.length - 1)][0], all = s.step >= PARTS.length;
    const ask = {
      when: `<div class="act-grid2">${field("ap-date", "Date", s.date, 'type="date"')}${field("ap-time", "Time", s.time, 'type="time"')}</div>`,
      where: field("ap-where", "Where is it?", s.where, 'maxlength="80" placeholder="e.g. Oak Tree Surgery, High Street"'),
      travel: chips("travel", pairs(TRAVEL), s.travel, "How I'll get there"),
      helper: `${chips("helper", pairs(HELPER), s.helper, "Who can help")}${s.helper && s.helper !== "Going on my own" ? field("ap-helper", "Their first name (optional)", s.helperName, 'maxlength="30"') : ""}`,
      questions: `${s.questions.length ? `<ul class="fl-list">${s.questions.map((q, i) => `<li>${esc(q)} <button type="button" class="btn ghost sm" data-k="delq" data-v="${i}" aria-label="Remove question ${i + 1}">Remove</button></li>`).join("")}</ul>` : ""}
        ${field("ap-q", "A question in your words", "", 'maxlength="120" data-enter="addq" placeholder="e.g. How long will the treatment take?"')}<button type="button" class="btn ghost" data-k="addq" data-v="">Add question</button>`,
      bring: chips("bring", pairs(BRING), s.bring, "What to bring"),
      access: chips("access", pairs(ACCESS), s.access, "Access needs"),
    };
    return `<div tabindex="-1" class="fl fl-appt">
      <h2>What kind of appointment?</h2>${chips("kind", KIND, s.kind, "Kind of appointment")}
      ${s.kind ? `<div class="label">Is it booked yet?</div>${chips("booked", [["yes", "Yes, it's booked"], ["no", "Not yet"]], s.booked, "Is it booked?")}
        ${s.booked === "no" ? actionBox("act-book", { what: `Book the ${kindW.toLowerCase()} appointment`, kind: "booking", who: "tenant" }) : ""}` : ""}
      ${s.kind ? `<div class="fl-appt-grid">
        <section class="fl-appt-ask" aria-labelledby="ap-ask-h">${all ? `<h2 id="ap-ask-h" tabindex="-1" data-focus>Your card is ready</h2><p class="muted">Tap any part of the card to change it.</p>`
          : `<h2 id="ap-ask-h" tabindex="-1" data-focus>${esc(PARTS[s.step][1])}</h2>${ask[part]}<div class="row fl-row"><button type="button" class="btn" data-k="step" data-v="${s.step + 1}">${s.step === PARTS.length - 1 ? "Finish the card" : "Next detail"}</button></div>`}
          <p class="muted fl-small">This is not medical advice. Your questions are for the ${esc(kindW.toLowerCase() || "appointment")}.</p></section>
        <section class="fl-apptcard" aria-labelledby="ap-card-h"><h2 id="ap-card-h">${esc(kindW)} appointment</h2>
          <dl>${PARTS.map(([k, w], i) => i > s.step && !filled(s, k) ? "" : `<div class="${part === k && !all ? "is-now" : ""}"${s.landed === k ? " data-landed" : ""}><dt><button type="button" class="fl-link" data-k="goto" data-v="${i}">${esc(w)}</button></dt><dd>${esc(shownOnCard(s, k) || "–")}</dd></div>`).join("")}</dl>
        </section></div>
        ${all ? actionBox("act-go", { what: `Go to the ${kindW.toLowerCase()} appointment${s.date ? ` on ${ukDay(s.date)}` : ""}` }) : ""}` : ""}
    </div>`;
  },
  on(k, v, s, ctx, el, root) {
    const toggle = (a) => (a.includes(v) ? a.filter((x) => x !== v) : [...a, v]);
    s.landed = "";
    if (k === "kind") return (s.kind = v), true;
    if (k === "booked") return (s.booked = v), true;
    if (k === "step" || k === "goto") return (s.step = Math.max(0, Math.min(PARTS.length, Number(v) || 0))), true;
    if (k === "travel" || k === "helper") return (s[k] = s[k] === v ? "" : v), (s.landed = k), true;
    if (k === "bring" || k === "access") return (s[k] = toggle(s[k])), (s.landed = k), true;
    if (k === "ap-date") return (s.date = isoDay(v)), (s.landed = "when"), true;
    if (k === "ap-time") return (s.time = /^\d{2}:\d{2}$/.test(v) ? v : ""), (s.landed = "when"), true;
    if (k === "ap-where" || k === "ap-helper") {
      const t = clean(v, k === "ap-where" ? 80 : 30);
      if (t === null) { el.value = ""; return REFUSED; }
      return k === "ap-where" ? ((s.where = t), (s.landed = "where")) : ((s.helperName = t), (s.landed = "helper")), true;
    }
    if (k === "addq") {
      const t = clean(root.querySelector("#ap-q")?.value, 120);
      if (t === null) return REFUSED;
      if (!t) return "Type a question first.";
      return s.questions.push(t), (s.landed = "questions"), "Question added to the card.";
    }
    if (k === "delq") return s.questions.splice(Number(v), 1), "Question removed.";
  },
  wire(root, s, ctx) { wireFlow(root, healthAppt, s, ctx); },
  lines(s) {
    if (!s.kind) return [];
    const kindW = KIND.find(([k]) => k === s.kind)[1], out = [];
    out.push({ text: `${kindW} appointment card made${s.booked === "yes" ? " (already booked)" : s.booked === "no" ? " (not booked yet)" : ""}.`, who: "both", ref: "health-appt" });
    const got = PARTS.filter(([k]) => k !== "questions" && filled(s, k)).map(([k, w]) => `${w[0].toLowerCase()}${w.slice(1)}: ${shownOnCard(s, k)}`);
    if (got.length) out.push({ text: `Card details: ${got.join("; ")}.`, who: "tenant", ref: "health-appt" });
    if (s.questions.length) out.push({ text: `Their questions to ask: ${s.questions.map((q) => `"${q}"`).join("; ")}.`, who: "tenant", ref: "health-appt:questions" });
    for (const a of s.actions ?? []) if (a.kind) out.push({ text: `${a.what}: drafted, not done until the worker confirms it.`, who: a.who, status: "drafted", ref: "health-appt" });
    return out;
  },
  nextUp(s) {
    if (!s.kind) return "Pick the kind of appointment.";
    if (s.booked === "no" && !(s.actions ?? []).some((a) => a.kind === "booking")) return "Agree who books the appointment.";
    const gap = PARTS.find(([k]) => !filled(s, k));
    return gap ? `Add to the card: ${gap[1][0].toLowerCase()}${gap[1].slice(1)}.` : "Card done. Agree how to keep it handy.";
  },
};
