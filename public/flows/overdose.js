// SUB-04 "If someone overdoses": general first-aid steps. The tenant picks which step comes next until the card is
// built (or just shows the card). No doses and no medical advice. Naloxone training comes only from the Services
// directory and stays drafted until the worker confirms it. The worker's safeguarding step is the health tools' one.
import { esc, chips, art, actionBox, wireFlow } from "./kit.js";
import { servicesFor, servicesView, safeguardView, safeguardLine } from "./health-kit.js";
import { noteBox, draftLines } from "./safety-kit.js";

// In order. short = the words for the note.
export const STEPS = [
  { id: "call", short: "call 999", text: "Call 999 if they won't wake up, or their breathing is slow, noisy or has stopped. Say it may be an overdose.", hint: "Getting help on the way comes first." },
  { id: "breath", short: "check breathing", text: "Check their breathing. Look, listen and feel. If they are not breathing, the 999 call handler will tell you what to do.", hint: "Before you move them, see if they are breathing." },
  { id: "side", short: "recovery position", text: "If they are breathing, put them on their side in the recovery position, so they don't choke.", hint: "Once you know they're breathing, keep their airway clear." },
  { id: "nal", short: "naloxone if trained", text: "If you have naloxone and have been shown how to use it, give it. Follow the pack.", hint: "Naloxone comes after help is called and they are safe on their side." },
  { id: "stay", short: "stay with them", text: "Stay with them until the ambulance comes. Naloxone wears off, so they still need the ambulance.", hint: "This is the last step." },
];
const KNOW = [["yes", "Yes"], ["no", "No"], ["unsure", "Not sure"]];
// A fixed mixed-up order, so the screen is the same for everyone.
const MIXED = ["side", "stay", "call", "nal", "breath"];

export const overdose = {
  id: "overdose",
  title: "If someone overdoses",
  short: "Overdose steps",
  card: { art: art(`<rect x="22" y="26" width="52" height="46" rx="8" fill="var(--c-teal-soft)"/><path d="M36 26v-8h24v8"/><path d="M48 38v22M37 49h22" stroke="var(--c-pink)" stroke-width="6"/>`),
    line: "Learn the steps to help if someone overdoses." },
  words: /overdose|naloxone|opioid|heroin|first aid/i,
  init: () => ({ done: [], shown: false, know: "", safeguard: "", actions: [] }),

  view(s, ctx) {
    const all = s.shown || s.done.length === STEPS.length, left = MIXED.filter((id) => !s.done.includes(id));
    const step = (id) => STEPS.find((x) => x.id === id);
    return `<div tabindex="-1" class="fl fl-od">
      <p class="fl-lead">${all ? "Here are the steps, in order." : "What would you do next? Tap the step that comes next."} In an emergency, always call 999.</p>
      <section class="fl-apptcard" aria-labelledby="od-card"><h2 id="od-card">If someone overdoses</h2>
        ${(all ? STEPS.map((x) => x.id) : s.done).length ? `<ol class="fl-list">${(all ? STEPS.map((x) => x.id) : s.done).map((id) => `<li>${esc(step(id).text)}</li>`).join("")}</ol>` : '<p class="muted">Your steps go here.</p>'}</section>
      ${all ? "" : `<h2 tabindex="-1" data-focus>Step ${s.done.length + 1}</h2><ul class="fl-tiles">${left.map((id) => `<li class="fl-tile"><p>${esc(step(id).text)}</p>
        <button type="button" class="btn ghost" data-k="pick" data-v="${id}">This comes next</button></li>`).join("")}</ul>
        <button type="button" class="btn ghost" data-k="show" data-v="">Just show me the steps</button>`}
      <p class="muted fl-small">This is general first aid, not medical advice. No doses are given here.</p>
      ${all ? `<h2>Do you know where naloxone is kept here?</h2>${chips("know", KNOW, s.know, "Do you know where naloxone is kept?")}
        ${s.know && s.know !== "yes" ? '<p>Ask your worker to show you where it is.</p>' : ""}
        <h2>Learn to use naloxone</h2><p>Training is free. Here is where, from the Services directory:</p>
        ${servicesView(servicesFor(ctx, "drugs"), "Nothing for drugs and alcohol in the Services directory yet. Your worker can ask a manager to add the local service.")}
        ${actionBox("act-od", { what: "Ask about naloxone training", kind: "contact", who: "both" })}
        ${safeguardView(s, "overdose")}` : ""}
      ${noteBox(overdose.lines(s))}
    </div>`;
  },
  on(k, v, s) {
    if (k === "show") return (s.shown = true), true;
    if (k === "know" || k === "safeguard") return (s[k] = s[k] === v ? "" : v), true;
    if (k !== "pick" || s.done.includes(v)) return;
    const next = STEPS[s.done.length];
    if (v === next.id) return s.done.push(v), s.done.length === STEPS.length ? "That's all five steps. Well done." : "Yes. That goes on the card.";
    return `Not quite. ${next.hint} Try another.`;
  },
  wire(root, s, ctx) { wireFlow(root, overdose, s, ctx); },
  lines(s) {
    const ref = "overdose", out = [];
    if (s.shown || s.done.length === STEPS.length) out.push({ text: `Went through the overdose steps (general first aid, no doses): ${STEPS.map((x) => x.short).join(", ")}.`, who: "both", ref });
    if (s.know) out.push({ text: `Knows where naloxone is kept here: ${({ yes: "yes", no: "no", unsure: "not sure" })[s.know]}.`, who: "tenant", ref });
    return [...out, ...draftLines(s, ref), ...safeguardLine(s, ref)];
  },
  nextUp(s) {
    if (!s.shown && s.done.length < STEPS.length) return s.done.length ? `Pick step ${s.done.length + 1}.` : "Pick the first step.";
    if (!s.know) return "Check they know where naloxone is kept.";
    if (!s.safeguard) return "Worker: tick the safeguarding step.";
    return "Read back what goes in the note.";
  },
};
