// Tell us what's wrong (or right): a complaint, a compliment or an idea, built in the tenant's own words, and who they want
// to see it. Their words go in the note exactly. Passing it on is a contact that stays drafted until the worker confirms it.
import { esc, list, chips, pairs, art, area, actionBox, clean, REFUSED, wireFlow } from "./kit.js";

const KIND = [["wrong", "Something's wrong"], ["right", "Something's good"], ["idea", "An idea"]];
const ABOUT = ["My room or the building", "Repairs", "Staff or my support", "Other people living here", "Rules or charges", "Something else"];
const TO = [["worker", "Just my worker"], ["manager", "The manager"], ["complaints", "The complaints process"]];
const MAX = 400;
const kindWord = (k) => ({ wrong: "complaint", right: "compliment", idea: "idea" })[k];

export const feedback = {
  id: "feedback",
  title: "Tell us what's wrong (or right)",
  short: "Feedback",
  card: { art: art(`<path d="M16 22h64v40H44L28 76V62H16z" fill="var(--c-green-soft)"/><path d="M30 36h36M30 48h22"/>`),
    line: "Tell us what's not right, or what's good, in your own words." },
  words: /complain|complaint|compliment|feedback|unhappy|not happy|not right|unfair|staff|repair|idea/i,
  init: () => ({ kind: "", about: [], words: "", fix: "", to: "", actions: [] }),

  view(s) {
    const back = s.kind === "wrong";
    return `<div tabindex="-1" class="fl fl-feedback">
      <p class="fl-lead">Saying what you think will not get you into trouble. You choose who sees it, and you can stop at any time.</p>
      <h2>What would you like to tell us?</h2>${chips("kind", KIND, s.kind, "What would you like to tell us?")}
      ${s.kind ? `<h2>What is it about?</h2>${chips("about", pairs(ABOUT), s.about, "What is it about?")}
        <h2>In your own words</h2>${area("fb-words", "What happened, or what you'd like to say", s.words, `maxlength="${MAX}"`)}` : ""}
      ${back ? area("fb-fix", "What would put it right? (optional)", s.fix, `maxlength="${MAX}"`) : ""}
      ${s.kind ? `<h2>Who should see it?</h2>${chips("to", TO, s.to, "Who should see it?")}
        <p class="muted fl-small">If it is about your safety or someone else's, your worker has to pass it on to keep people safe. They will tell you first if they can.</p>` : ""}
      ${s.words && s.to && s.to !== "worker" ? actionBox("act-fb", { what: `Pass on ${kindWord(s.kind)} to ${TO.find(([k]) => k === s.to)[1].toLowerCase()}`, kind: "contact", who: "worker", label: "Add: pass it on" }) : ""}
      ${s.words ? `<div class="fl-summary"><b>Your ${esc(kindWord(s.kind))}</b><span>"${esc(s.words)}"</span></div>` : ""}
    </div>`;
  },
  on(k, v, s, ctx, el) {
    if (k === "kind" || k === "to") return (s[k] = s[k] === v ? "" : v), true;
    if (k === "about") return (s.about = s.about.includes(v) ? s.about.filter((x) => x !== v) : [...s.about, v]), true;
    if (k === "fb-words" || k === "fb-fix") {
      const t = clean(v, MAX);
      if (t === null) { el.value = ""; return REFUSED; }
      return (s[k === "fb-words" ? "words" : "fix"] = t), true;
    }
  },
  wire(root, s, ctx) { wireFlow(root, feedback, s, ctx); },
  lines(s) {
    if (!s.kind || !s.words) return [];
    const out = [{ text: `Gave a ${kindWord(s.kind)}${s.about.length ? ` about ${list(s.about.map((a) => a.toLowerCase()))}` : ""}, in their words: "${s.words}"`, who: "tenant", ref: "feedback" }];
    if (s.fix && s.kind === "wrong") out.push({ text: `What would put it right, in their words: "${s.fix}"`, who: "tenant", ref: "feedback" });
    if (s.to) out.push({ text: `Wants it seen by: ${TO.find(([k]) => k === s.to)[1].toLowerCase().replace("my ", "their ")}.`, who: "tenant", ref: "feedback" });
    for (const a of s.actions ?? []) if (a.kind) out.push({ text: `${a.what}: drafted, not done until the worker confirms it.`, who: a.who, status: "drafted", ref: "feedback" });
    return out;
  },
  nextUp(s) {
    if (!s.kind) return "Choose: something wrong, something good, or an idea.";
    if (!s.words) return "Put it in their own words.";
    if (!s.to) return "Ask who should see it.";
    return s.to === "worker" ? "Agree what you'll do with it." : "Pass it on, then tell them when they'll hear back.";
  },
};
