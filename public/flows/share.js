// What I agree to share: for each kind of person or service, the tenant chooses yes, no, or ask me each time. Private.
// The limits of consent (sharing to keep people safe) are only recorded as explained when the worker marks that they did.
import { esc, list, chips, art, area, clean, REFUSED, wireFlow } from "./kit.js";

export const WHO_TO = [
  ["gp", "My doctor (GP)"], ["mental", "Mental health team"], ["drugs", "Drug and alcohol service"], ["council", "The council and housing benefit"],
  ["jobs", "Job centre"], ["probation", "Probation"], ["family", "My family"], ["services", "Services I'm referred to"],
];
// The name in the note: their words, not "my".
const inNote = (n) => (n[0].toLowerCase() + n.slice(1)).replace(/^my /, "their ").replace(" I'm ", " they are ");
const SAY = [["yes", "Yes"], ["no", "No"], ["ask", "Ask me each time"]];

export const share = {
  id: "share",
  title: "What I agree to share",
  short: "Sharing choices",
  private: true,
  card: { art: art(`<path d="M14 28h24l6 8h38v42H14z" fill="var(--c-violet-soft)"/><circle cx="48" cy="56" r="7"/><path d="M53 61l14 14M62 70l5-5"/>`),
    line: "Choose what you're happy for us to share, and who with." },
  words: /consent|share|sharing|information|privacy|confidential|who knows|gdpr/i,
  init: () => ({ say: {}, never: "", told: false }),

  view(s) {
    return `<div tabindex="-1" class="fl fl-share">
      <p class="fl-lead">You choose who we can share information with. You can change your mind at any time, and we will update this.</p>
      <ul class="fl-tiles">${WHO_TO.map(([k, name]) => `<li class="fl-tile${s.say[k] === "yes" ? " is-have" : s.say[k] === "no" ? " is-need" : s.say[k] ? " is-unsure" : ""}"><h3>${esc(name)}</h3>
        ${chips(`say:${k}`, SAY, s.say[k] ?? "", `Share with ${name}?`)}</li>`).join("")}</ul>
      ${area("sh-never", "Anything we must never share? (optional, your words)", s.never, 'maxlength="200"')}
      <div class="fl-gate"><p>Sometimes we have to share to keep you or someone else safe, even if you said no. If we can, we will tell you first.</p>
        ${chips("told", [["yes", "We talked about this"]], s.told ? "yes" : "", "Sharing to keep people safe")}</div>
    </div>`;
  },
  on(k, v, s, ctx, el) {
    if (k === "told") return (s.told = !s.told), true;
    if (k.startsWith("say:") && WHO_TO.some(([x]) => x === k.slice(4)) && SAY.some(([x]) => x === v)) { const w = k.slice(4); s.say[w] = s.say[w] === v ? "" : v; return true; }
    if (k === "sh-never") { const t = clean(v, 200); if (t === null) { el.value = ""; return REFUSED; } return (s.never = t), true; }
  },
  wire(root, s, ctx) { wireFlow(root, share, s, ctx); },
  lines(s) {
    const out = [], who = (v) => WHO_TO.filter(([k]) => s.say[k] === v).map(([, n]) => inNote(n));
    for (const [v, w] of [["yes", "Agrees we can share with"], ["no", "Does not agree to share with"], ["ask", "Wants to be asked each time before we share with"]])
      if (who(v).length) out.push({ text: `${w}: ${list(who(v))}.`, who: "tenant", ref: "share" });
    if (s.never) out.push({ text: `Asked us never to share, in their words: "${s.never}"`, who: "tenant", ref: "share" });
    if (s.told) out.push({ text: "Talked about when we may have to share to keep people safe, and that they can change their mind at any time.", who: "worker", ref: "share" });
    return out;
  },
  nextUp(s) {
    const left = WHO_TO.find(([k]) => !s.say[k]);
    if (left) return `Ask about: ${inNote(left[1])}.`;
    return s.told ? "Agree when to check these choices again." : "Talk about when we may have to share to keep people safe.";
  },
};
