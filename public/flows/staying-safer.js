// Staying safer: the tenant ticks the safer-use steps they take or want to take. Harm reduction, no judging.
// Facts are general (no doses, no medical advice). Naloxone and specialist help come only from the Services directory.
// Anything about overdose prompts the worker to follow Valor's safeguarding procedure. Private, like the recovery check-in.
import { esc, list, chips, art, actionBox, wireFlow } from "./kit.js";
import { gate, stopBtn, pickView, pickOn, said, servicesFor, servicesView, safeguardView, safeguardLine } from "./health-kit.js";

export const SAFER = ["Not using alone", "Carrying naloxone", "Using new kit every time", "Using less after a break", "Not mixing drugs, or drugs and drink", "Trying a small amount first", "Telling someone where I am"];
const NALOXONE = [["have", "I have some"], ["want", "I'd like some"], ["not-now", "Not now"]];
// Plain facts, the same for everyone.
export const FACTS = [
  "Naloxone is a medicine that can undo an opioid overdose (like heroin) for a short time. It comes as a nose spray or an injection.",
  "Naloxone wears off. Always get an ambulance too, even if the person wakes up.",
  "After a break, like time in prison, hospital or rehab, your body can take less. The amount you used before can be too much.",
  "Mixing drugs, or drugs and drink, makes an overdose more likely.",
];

export const stayingSafer = {
  id: "staying-safer",
  title: "Staying safer",
  short: "Staying safer",
  private: true,
  discreet: "A private check-in",
  card: { art: art(`<path d="M48 12l30 10v24c0 18-13 30-30 38-17-8-30-20-30-38V22z" fill="var(--c-teal-soft)"/><path d="M48 36c-6 9-9 14-9 18a9 9 0 0 0 18 0c0-4-3-9-9-18z" fill="var(--c-sky-soft)"/>`),
    line: "Pick the steps you take to use more safely. No judging." },
  words: /drug|overdose|naloxone|inject|needle|heroin|opioid|harm reduction|substance/i,
  init: () => ({ ok: "", steps: [], naloxone: "", safeguard: "", actions: [] }),

  view(s, ctx) {
    if (s.ok !== "yes") return gate(s, "fl-safer", "This is private and optional. No judging: we'll look at ways to use more safely, if you use.");
    return `<div tabindex="-1" class="fl fl-safer">
      ${safeguardView(s, "overdose")}
      <h2>Which of these do you do, or want to do?</h2>${pickView("safer", "Safer steps", SAFER, s.steps, "Another way you stay safer (your words)")}
      <h2>Good to know</h2><ul class="fl-list">${FACTS.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>
      <h2>Naloxone</h2>${chips("naloxone", NALOXONE, s.naloxone, "Naloxone")}
      ${s.naloxone === "want" ? `<p>You can get naloxone free. Here is where, from the Services directory:</p>${servicesView(servicesFor(ctx, "drugs"), "Nothing for drugs and alcohol in the Services directory yet. Your worker can ask a manager to add the local service.")}
        ${actionBox("act-nal", { what: "Get naloxone", kind: "contact", who: "both" })}` : ""}
      <p class="muted fl-small">This is general information, not medical advice. For more help, your worker can find a drug and alcohol service in the Services directory.</p>
      ${stopBtn}
    </div>`;
  },
  on(k, v, s, ctx, el, root) {
    if (k === "ok") return (s.ok = v), true;
    if (k === "naloxone" || k === "safeguard") return (s[k] = s[k] === v ? "" : v), true;
    return pickOn(k, v, "safer", s.steps, root, 10);
  },
  wire(root, s, ctx) { wireFlow(root, stayingSafer, s, ctx); },
  lines(s) {
    if (s.ok === "no") return [{ text: "Chose not to talk about staying safer today.", who: "tenant", ref: "staying-safer" }];
    if (s.ok !== "yes") return [];
    const out = [{ text: "Harm reduction talked about (general facts on naloxone, tolerance after a break and mixing).", who: "both", ref: "staying-safer" }];
    if (s.steps.length) out.push({ text: `Safer steps they chose: ${list(said(s.steps, SAFER))}.`, who: "tenant", ref: "staying-safer" });
    if (s.naloxone) out.push({ text: `Naloxone: ${({ have: "they already have some", want: "offered; they would like some", "not-now": "offered; they said not now" })[s.naloxone]}.`, who: "tenant", ref: "staying-safer:naloxone" });
    for (const a of s.actions ?? []) if (a.kind) out.push({ text: `${a.what}: drafted, not done until the worker confirms it.`, who: a.who, status: "drafted", ref: "staying-safer:naloxone" });
    return [...out, ...safeguardLine(s, "staying-safer")];
  },
  nextUp(s) {
    if (s.ok !== "yes") return s.ok === "no" ? "Nothing today. Ask again another time." : "Ask if they'd like to talk about staying safer.";
    if (!s.safeguard) return "Worker: tick the safeguarding step.";
    if (!s.steps.length) return "Pick a safer step.";
    if (!s.naloxone) return "Ask about naloxone.";
    return s.naloxone === "want" && !(s.actions ?? []).length ? "Agree how they'll get naloxone." : "Done. Agree how they'll keep the card handy.";
  },
};
