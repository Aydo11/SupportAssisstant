// Home from hospital (PH-07). Private. The first days back: medicines, check-ups, food, who knows they're home. Each thing
// is "sorted" or "need help"; help with medicines or check-ups is a contact with the GP or pharmacy, drafted until the worker
// confirms it. Safeguarding reviews: check GP registration after hospital. No medical advice.
import { esc, list, chips, art, field, actionBox, clean, REFUSED, wireFlow } from "./kit.js";
import { gate, stopBtn } from "./health-kit.js";
import { noteBox, draftLines, lc } from "./safety-kit.js";

// [id, heading, things to check, kind of the help action ("" = just agreed)]
export const AREAS = [
  ["meds", "Medicines", ["I have my medicines from the hospital", "I know when to take them", "I have enough until I see my GP"], "contact"],
  ["checks", "Check-ups", ["I have a GP", "My GP knows I was in hospital", "I know about any check-ups or appointments", "I have my hospital letter"], "contact"],
  ["food", "Food", ["There's food in for the next few days", "I can make meals or get them"], ""],
  ["people", "People", ["Someone knows I'm home", "Someone can check on me this week", "I know who to tell if I feel worse"], ""]];
const ANS = [["ok", "Sorted"], ["help", "Need help"]];
const ALL = AREAS.flatMap(([, , t]) => t);
const helpIn = (s, t) => t.filter((x) => s.ans[x] === "help");
const okIn = (s, t) => t.filter((x) => s.ans[x] === "ok");

export const fromHospital = {
  id: "from-hospital",
  title: "Home from hospital",
  short: "Home from hospital",
  private: true,
  discreet: "A private plan",
  card: { art: art(`<path d="M8 60h40v14M8 48v26" /><rect x="12" y="50" width="34" height="10" rx="3" fill="var(--c-sky-soft)"/><path d="M54 78V42l18-14 18 14v36z" fill="var(--c-amber-soft)"/><rect x="66" y="56" width="12" height="22" fill="var(--card)"/>`),
    line: "Plan your first days back home: medicines, check-ups, food and people." },
  words: /hospital|discharg|ward|a&e|operation|admitted|home from/i,
  init: () => ({ ok: "", ans: {}, who: "", actions: [] }),

  view(s) {
    if (s.ok !== "yes") return gate(s, "fl-hosp", "This is private and optional. We'll go through your first days back home.");
    const noGp = s.ans["I have a GP"] === "help";
    return `<div tabindex="-1" class="fl fl-hosp">
      <section class="fl-next" aria-labelledby="fh-w"><h3 id="fh-w">For the worker</h3><p class="fl-small">If they seem much worse than when they left hospital, get urgent help now. Don't give medical advice. Check they have a GP.</p></section>
      <p class="fl-lead">Let's check the first few days. Tap "Sorted" or "Need help" for each one.</p>
      <ol class="fl-timeline">${AREAS.map(([id, w, t, kind]) => { const h = helpIn(s, t);
        return `<li class="fl-bill${h.length ? " is-help" : ""}"><h3>${esc(w)}</h3>${t.map((x) => `<div class="label">${esc(x)}</div>${chips(`ans:${x}`, ANS, s.ans[x] ?? "", x)}`).join("")}
          ${id === "people" ? field("fh-who", "Who knows you're home? (optional, your words)", s.who, 'maxlength="80" placeholder="e.g. my sister"') : ""}
          ${id === "meds" ? '<p class="muted fl-small">You can also use "My medicines" to list them.</p>' : ""}
          ${id === "checks" && noGp ? '<p class="fl-small"><b>No GP?</b> Use "Sign up with a GP or dentist" today.</p>' : ""}
          ${h.length ? actionBox(`act-${id}`, { what: kind ? `Contact the ${id === "meds" ? "pharmacy or GP" : "GP"} about: ${list(h.map(lc))}` : `Help with: ${list(h.map(lc))}`, kind, who: "both" }) : ""}</li>`; }).join("")}</ol>
      <p class="muted fl-small">This is not medical advice. Questions about your treatment go to your GP, pharmacist or the hospital.</p>
      ${noteBox(fromHospital.lines(s))}
      ${stopBtn}
    </div>`;
  },
  on(k, v, s, ctx, el) {
    if (k === "ok") return (s.ok = v), true;
    if (k.startsWith("ans:") && ALL.includes(k.slice(4)) && ANS.some(([x]) => x === v)) { const x = k.slice(4); s.ans[x] = s.ans[x] === v ? "" : v; return true; }
    if (k === "fh-who") { const t = clean(v, 80); if (t === null) { el.value = ""; return REFUSED; } return (s.who = t), true; }
  },
  wire(root, s, ctx) { wireFlow(root, fromHospital, s, ctx); },
  lines(s) {
    const ref = "from-hospital";
    if (s.ok === "no") return [{ text: "Chose not to go through coming home from hospital today.", who: "tenant", ref }];
    if (s.ok !== "yes") return [];
    const out = [];
    for (const [id, w, t] of AREAS) { const ok = okIn(s, t), h = helpIn(s, t);
      if (ok.length || h.length) out.push({ text: `${w}: ${[ok.length && `sorted: ${list(ok.map(lc))}`, h.length && `needs help: ${list(h.map(lc))}`].filter(Boolean).join("; ")}.`, who: "tenant", ref: `${ref}:${id}` }); }
    if (s.who) out.push({ text: `Who knows they're home, in their words: "${s.who}".`, who: "tenant", ref: `${ref}:people` });
    for (const a of s.actions ?? []) if (!a.kind) out.push({ text: `Agreed: ${a.what}.`, who: a.who, ref });
    return [...out, ...draftLines(s, ref)];
  },
  nextUp(s) {
    if (s.ok !== "yes") return s.ok === "no" ? "Nothing today. Ask again another time." : "Ask if they'd like to plan their first days home.";
    if (s.ans["I have a GP"] === "help") return "No GP: help them sign up with one today.";
    const gap = AREAS.find(([, , t]) => t.some((x) => !s.ans[x]));
    if (gap) return `Go through ${gap[1].toLowerCase()}.`;
    // An area is covered once an action names its first "need help" thing (the box starts with all of them).
    const h = AREAS.find(([, , t]) => helpIn(s, t).length && !(s.actions ?? []).some((a) => a.what.includes(lc(helpIn(s, t)[0]))));
    return h ? `Agree who helps with ${h[1].toLowerCase()}.` : "Done. Agree when to check in again this week.";
  },
};
