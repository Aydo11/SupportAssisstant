// Triggers and swaps: what sets off cravings, and something to do instead, in the tenant's words. Each swap gets an
// honest "can I really do this?" so it stays realistic. Private, like the alcohol plan. Support, not treatment.
import { esc, chips, art, field, clean, REFUSED, wireFlow } from "./kit.js";
import { gate, stopBtn, pickView, pickOn, said } from "./health-kit.js";

export const TRIGGERS = ["Payday", "A certain person", "A certain place", "Feeling low", "Feeling stressed", "Being bored", "Being on my own", "Weekends", "Not sleeping"];
export const SWAPS = ["Ring someone", "Go for a walk", "Eat something", "Go to a group", "Do something with my hands", "Pay my bills first", "Stay away from that place", "Have a shower", "Watch something"];
const REAL = [["easy", "I can do this"], ["hard", "This would be hard"], ["unsure", "Not sure"]];
const lc = (t, a) => said([t], a)[0];

export const triggers = {
  id: "triggers",
  title: "Triggers and swaps",
  short: "Triggers and swaps",
  private: true,
  discreet: "A private plan",
  card: { art: art(`<path d="M18 36h52M58 24l12 12-12 12" fill="none"/><path d="M78 62H26M38 50L26 62l12 12" fill="none"/><circle cx="18" cy="36" r="6" fill="var(--amber-soft)"/><circle cx="78" cy="62" r="6" fill="var(--green-soft)"/>`),
    line: "Find what sets off cravings, and something you could do instead." },
  words: /trigger|craving|relapse|alcohol|drink|drug|substance|recovery/i,
  init: () => ({ ok: "", picked: [], pairs: {} }),

  view(s) {
    if (s.ok !== "yes") return gate(s, "fl-trig", "This is private and optional. We'll look at what sets off cravings, and what you could do instead.");
    return `<div tabindex="-1" class="fl fl-trig">
      <h2>What sets off cravings for you?</h2><p class="muted">Pick up to four.</p>${pickView("trig", "Triggers", TRIGGERS, s.picked)}
      ${s.picked.length ? `<h2>What could you do instead?</h2><ol class="fl-tiles">${s.picked.map((t, i) => { const p = s.pairs[t] ?? {};
        return `<li class="fl-tile"><h3><span class="fl-num" aria-hidden="true">${i + 1}</span>${esc(t)}</h3>
          <div class="label">A swap</div>${chips(`swap:${i}`, [...SWAPS, ...(p.swap && !SWAPS.includes(p.swap) ? [p.swap] : [])].map((x) => [x, x]), p.swap ?? "", `${t}: a swap`)}
          ${field(`tr-own-${i}`, "Or your own swap", "", 'maxlength="80"')}
          ${p.swap ? `<div class="label">Can you really do this?</div>${chips(`real:${i}`, REAL, p.real ?? "", `${t}: can you really do it?`)}` : ""}
          ${p.real === "hard" || p.real === "unsure" ? field(`tr-easier-${i}`, "What would make it easier? (your words)", p.easier ?? "", 'maxlength="80"') : ""}</li>`; }).join("")}</ol>` : ""}
      <p class="muted fl-small">This is not medical advice. Your worker can find a drug and alcohol service or a group in the Services directory.</p>
      ${stopBtn}
    </div>`;
  },
  on(k, v, s, ctx, el, root) {
    if (k === "ok") return (s.ok = v), true;
    const m = /^(swap:|real:|tr-own-|tr-easier-)(\d+)$/.exec(k), t = m && s.picked[Number(m[2])];
    if (m && !t) return;
    if (m) {
      const p = (s.pairs[t] ??= {});
      if (m[1] === "swap:") return (p.swap = p.swap === v ? "" : v), true;
      if (m[1] === "real:") return (p.real = p.real === v ? "" : v), true;
      const x = clean(v, 80);
      if (x === null) { el.value = ""; return REFUSED; }
      return m[1] === "tr-own-" ? (x && (p.swap = x), true) : ((p.easier = x), true);
    }
    const a = pickOn(k, v, "trig", s.picked, root, 4);
    for (const x of Object.keys(s.pairs)) if (!s.picked.includes(x)) delete s.pairs[x];
    return a;
  },
  wire(root, s, ctx) { wireFlow(root, triggers, s, ctx); },
  lines(s) {
    if (s.ok === "no") return [{ text: "Chose not to look at triggers and swaps today.", who: "tenant", ref: "triggers" }];
    if (s.ok !== "yes") return [];
    const got = s.picked.map((t) => [t, s.pairs[t] ?? {}]).filter(([, p]) => p.swap);
    const out = [];
    if (s.picked.length) out.push({ text: `Triggers they chose: ${s.picked.map((t) => lc(t, TRIGGERS)).join("; ")}.`, who: "tenant", ref: "triggers" });
    if (got.length) out.push({ text: `Swaps: ${got.map(([t, p]) => `${lc(t, TRIGGERS)} → ${lc(p.swap, SWAPS)}${p.real ? ` (${({ easy: "they can do this", hard: "would be hard", unsure: "not sure yet" })[p.real]}${p.easier ? `; easier if: "${p.easier}"` : ""})` : ""}`).join("; ")}.`, who: "tenant", ref: "triggers" });
    return out;
  },
  nextUp(s) {
    if (s.ok !== "yes") return s.ok === "no" ? "Nothing today. Ask again another time." : "Ask if they'd like to look at triggers and swaps.";
    if (!s.picked.length) return "Pick a trigger.";
    const gap = s.picked.find((t) => !s.pairs[t]?.swap);
    if (gap) return `Find a swap for ${gap.toLowerCase()}.`;
    const hard = s.picked.find((t) => s.pairs[t].real !== "easy");
    return hard ? `Check the swap for ${hard.toLowerCase()} is realistic.` : "Done. Agree where they'll keep the card.";
  },
};
