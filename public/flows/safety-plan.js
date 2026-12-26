// My safety plan: six steps for when the tenant feels unsafe, in their words, for them to keep. Private and optional.
// Follows Valor's safeguarding procedure (the worker's box); never scores risk. Help to call comes only from the Services
// directory. The plan's content goes in the note only if the tenant says so; otherwise just that a plan was made.
import { esc, list, chips, art, wireFlow } from "./kit.js";
import { gate, stopBtn, pickView, pickOn, said, servicesFor, servicesView, safeguardView, safeguardLine } from "./health-kit.js";

export const STEPS = [
  ["signs", "My warning signs", "What tells you things are getting bad?", ["I stop eating", "I can't sleep", "I stay in my room", "I stop answering my phone", "The thoughts get loud", "I drink or use more"]],
  ["do", "Things I can do", "What can you do on your own to feel a bit better?", ["Go for a walk", "Have a shower", "Listen to music", "Breathe slowly", "Write it down", "Watch something I like"]],
  ["places", "People and places that help", "Who or where takes your mind off things?", ["A friend", "Family", "A café or library", "My faith group", "A group I go to", "My key worker"]],
  ["call", "Who to call", "Who can you ask for help? First names or who they are.", ["My key worker", "Family", "A friend", "My GP"]],
  ["space", "Making my space safer", "What could make where you are safer?", ["Move things that could hurt me out of the way", "Give some things to someone to keep", "Not be on my own", "Keep this plan where I can see it"]],
  ["reasons", "My reasons to keep going", "What matters to you?", ["My family", "My children", "My pet", "My friends", "My faith", "Things I want to do"]],
];
const COPY = [["me", "Me"], ["worker", "My worker"], ["someone", "Someone I chose"]];
const NOTE = [["made", "Only that we made a plan"], ["all", "The plan as well"]];

// The copy they keep: their own words, and help to ring as the admin entered it in the Services directory.
export const planDoc = (s, svcs = []) => `<h1>My plan</h1>${STEPS.filter(([k]) => s.plan[k].length || (k === "call" && svcs.length)).map(([k, w]) => `<h2>${esc(w)}</h2><ul>${[...s.plan[k], ...(k === "call" ? svcs.map((x) => [x.name, x.phone].filter(Boolean).join(": ")) : [])].map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`).join("")}<p>In danger right now? Ring 999.</p>`;

export const safetyPlan = {
  id: "safety-plan",
  title: "My safety plan",
  short: "Safety plan",
  private: true,
  discreet: "A private plan",
  card: { art: art(`<path d="M38 84l4-50h12l4 50z" fill="var(--c-sky-soft)"/><path d="M36 34h24l-4-12H40z" fill="var(--amber-soft)"/><path d="M48 22v-8M30 20l-10-4M66 20l10-4M28 28H16M68 28h12"/><path d="M14 84h68"/>`),
    line: "Make a plan with steps for when you feel unsafe, to keep with you." },
  words: /safety plan|suicid|self.?harm|unsafe|crisis|hopeless|mental/i,
  init: () => ({ ok: "", kind: "", step: 0, plan: Object.fromEntries(STEPS.map(([k]) => [k, []])), copy: [], note: "", safeguard: "" }),

  view(s, ctx) {
    if (s.ok !== "yes") return gate(s, "fl-safe", "This is private and optional. We'll make a plan with six short steps for when you feel unsafe.");
    const all = s.step >= STEPS.length, [k, h, ask, ideas] = STEPS[Math.min(s.step, STEPS.length - 1)];
    return `<div tabindex="-1" class="fl fl-safe">
      ${safeguardView(s, "suicidal thoughts or self-harm")}
      <div class="label">Is this a new plan?</div>${chips("kind", [["new", "Making a new plan"], ["review", "Looking at my plan again"]], s.kind, "New or looking again")}
      <ol class="fl-trail" aria-hidden="true">${STEPS.map((_, i) => `<li class="${i < s.step ? "is-done" : i === s.step ? "is-now" : ""}"></li>`).join("")}</ol>
      ${all ? `<h2 tabindex="-1" data-focus>Your plan is ready</h2>
        <div class="fl-apptcard"><h2>My safety plan</h2><dl>${STEPS.map(([x, w], i) => `<div><dt><button type="button" class="fl-link" data-k="step" data-v="${i}">${esc(w)}</button></dt><dd>${esc(s.plan[x].join(" · ") || "–")}</dd></div>`).join("")}</dl></div>
        <div class="label">Who has a copy?</div>${chips("copy", COPY, s.copy, "Who has a copy")}
        <button type="button" class="btn" data-k="print" data-v="">Print or save my copy</button>
        <div class="label">What can go in your notes?</div>${chips("note", NOTE, s.note, "What goes in the notes")}
        <p class="muted fl-small">${s.note === "all" ? "Your notes will list the plan in your words." : "Your notes will only say a plan was made and who has a copy. The plan stays yours."}</p>`
      : `<h2 tabindex="-1" data-focus>Step ${s.step + 1} of ${STEPS.length}: ${esc(h)}</h2><p>${esc(ask)}</p>
        ${k === "call" ? `<div class="label">Help from the Services directory</div>${servicesView(servicesFor(ctx, "mental"), "Nothing for mental health in the Services directory yet. Your worker can ask a manager to add the local crisis service.")}` : ""}
        ${pickView(`plan:${k}`, h, ideas, s.plan[k])}
        <div class="row fl-row">${s.step ? `<button type="button" class="btn ghost" data-k="step" data-v="${s.step - 1}">Back</button>` : ""}<button type="button" class="btn" data-k="step" data-v="${s.step + 1}">${s.step === STEPS.length - 1 ? "Finish the plan" : "Next step"}</button></div>`}
      <p class="muted fl-small">This is not medical advice. If you feel unsafe right now, tell your worker.</p>
      ${stopBtn}
    </div>`;
  },
  on(k, v, s, ctx, el, root) {
    if (k === "ok") return (s.ok = v), true;
    if (k === "kind" || k === "note" || k === "safeguard") return (s[k] = s[k] === v ? "" : v), true;
    if (k === "copy") return (s.copy = s.copy.includes(v) ? s.copy.filter((x) => x !== v) : [...s.copy, v]), true;
    if (k === "print") { // their only copy to keep: a plan that is not in the notes is gone once the note is signed. The title says nothing about what it is.
      import("/actions.js").then((m) => m.printDoc("My plan", planDoc(s, servicesFor(ctx, "mental")))).catch(() => {});
      return "Opening your copy."; }
    if (k === "step") return (s.step = Math.max(0, Math.min(STEPS.length, Number(v) || 0))), true;
    for (const [x] of STEPS) { const a = pickOn(k, v, `plan:${x}`, s.plan[x], root, 8); if (a !== undefined) return a; }
  },
  wire(root, s, ctx) { wireFlow(root, safetyPlan, s, ctx); },
  lines(s) {
    if (s.ok === "no") return [{ text: "Chose not to make a safety plan today.", who: "tenant", ref: "safety-plan" }];
    if (s.ok !== "yes") return [];
    const done = STEPS.filter(([k]) => s.plan[k].length), out = [];
    if (done.length) out.push({ text: `Safety plan ${s.kind === "review" ? "looked at again" : "made"} together (${done.length} of ${STEPS.length} steps filled in).`, who: "both", ref: "safety-plan" });
    if (s.copy.length) out.push({ text: `Who has a copy: ${list(s.copy.map((c) => ({ me: "the tenant", worker: "the worker", someone: "someone they chose" })[c]))}.`, who: "both", ref: "safety-plan" });
    if (s.note === "all") for (const [k, w, , ideas] of done) out.push({ text: `${w}: ${list(said(s.plan[k], ideas))}.`, who: "tenant", ref: `safety-plan:${k}` });
    else if (done.length) out.push({ text: "The plan's content stays with the tenant (they chose not to put it in the notes).", who: "tenant", ref: "safety-plan" });
    return [...out, ...safeguardLine(s, "safety-plan")];
  },
  nextUp(s) {
    if (s.ok !== "yes") return s.ok === "no" ? "Nothing today. Ask again another time." : "Ask if they'd like to make a safety plan.";
    if (!s.safeguard) return "Worker: tick the safeguarding step.";
    if (s.step < STEPS.length) return `Step ${s.step + 1}: ${STEPS[s.step][1].toLowerCase()}.`;
    if (!s.copy.length) return "Agree who has a copy.";
    return s.note ? "Plan done. Agree when to look at it again." : "Ask what can go in the notes.";
  },
};
