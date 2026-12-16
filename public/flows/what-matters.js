// HOPE-04 What matters to me: sort value cards into "matters most", "matters a bit" and "not right now", add their own,
// and say in their words what matters most. That sentence is kept as `priority`, which the frame (activity.js
// activityFill) puts in the note's "Their words (exact)" box, the "what matters" part of the note.
import { esc, list, chips, art, field, area, clean, REFUSED, wireFlow } from "./kit.js";
import { noteBox, lc } from "./safety-kit.js";

export const VALUES = ["My home", "My health", "Family", "Friends", "Money", "Feeling safe", "Doing things for myself", "Work or volunteering",
  "Learning something new", "Faith or beliefs", "My culture", "A daily routine", "Hobbies and fun", "Being treated with respect", "Pets", "Being outdoors"];
export const PILES = [["most", "Matters most"], ["some", "Matters a bit"], ["less", "Not right now"]];
const MOST = 3, OWN = 4;
const said = (s, v) => (VALUES.includes(v) ? lc(v) : `"${v}"`);

export const whatMatters = {
  id: "what-matters",
  title: "What matters to me",
  short: "What matters",
  card: { art: art(`<path d="M14 70c10-2 18 2 26 8h26c6 0 6-8 0-8H50" fill="var(--c-teal-soft)"/><path d="M14 62v22M66 70l14-8c5-3 9 3 5 7L66 84H40" /><path d="M48 52c-14-9-20-16-16-24 3-6 12-6 16 1 4-7 13-7 16-1 4 8-2 15-16 24z" fill="var(--c-pink-soft)"/>`),
    line: "Sort cards to find what matters most to you right now." },
  words: /what matters|values?|priorit|person.centred|support plan|goal|hope|all/i,
  init: () => ({ sort: {}, own: [], priority: "" }),

  view(s) {
    const cards = [...VALUES, ...s.own], most = cards.filter((v) => s.sort[v] === "most");
    return `<div tabindex="-1" class="fl">
      <p class="fl-lead">Here are some things that matter to people. For each one, tap how much it matters to you right now. Skip any you like.</p>
      <ul class="fl-tiles">${cards.map((v) => { const p = s.sort[v] ?? "";
        return `<li class="fl-tile${p === "most" ? " is-have" : p === "less" ? " is-unsure" : ""}"><h3>${esc(v)}</h3>${chips(`pile:${v}`, PILES, p, `${v}: how much does it matter?`)}
          ${s.own.includes(v) ? `<button type="button" class="btn ghost sm" data-k="del" data-v="${esc(v)}" aria-label="Remove ${esc(v)}">Remove</button>` : ""}</li>`; }).join("")}</ul>
      ${s.own.length < OWN ? `${field("wm-own", "Something else that matters to you (your words)", "", 'maxlength="60" data-enter="add"')}<button type="button" class="btn ghost" data-k="add" data-v="">Add card</button>` : ""}
      ${most.length ? `${area("wm-priority", "In your words, what matters most to you right now?", s.priority, 'maxlength="300"')}
        <section class="fl-apptcard" aria-labelledby="wm-card"><h2 id="wm-card">What matters to me</h2><dl>
          <div><dt>Matters most</dt><dd>${esc(list(most))}</dd></div>
          ${PILES.slice(1).map(([p, w]) => { const on = cards.filter((v) => s.sort[v] === p); return on.length ? `<div><dt>${w}</dt><dd>${esc(list(on))}</dd></div>` : ""; }).join("")}
          ${s.priority ? `<div><dt>In my words</dt><dd>"${esc(s.priority)}"</dd></div>` : ""}</dl></section>` : ""}
      ${noteBox(whatMatters.lines(s))}
    </div>`;
  },
  on(k, v, s, ctx, el, root) {
    if (k.startsWith("pile:")) {
      const c = k.slice(5);
      if (![...VALUES, ...s.own].includes(c) || !PILES.some(([p]) => p === v)) return;
      if (s.sort[c] === v) return delete s.sort[c], true;
      if (v === "most" && Object.values(s.sort).filter((p) => p === "most").length >= MOST) return `Pick up to ${MOST} for "matters most". Move one first.`;
      return (s.sort[c] = v), true;
    }
    if (k === "add") {
      if (s.own.length >= OWN) return `${OWN} of your own at most.`;
      const t = clean(root.querySelector("#wm-own")?.value, 60);
      if (t === null) return REFUSED;
      if (!t) return "Type it in first.";
      if (VALUES.includes(t) || s.own.includes(t)) return "That card is already there.";
      return s.own.push(t), `Added: ${t}. Now say how much it matters.`;
    }
    if (k === "del" && s.own.includes(v)) return (s.own = s.own.filter((x) => x !== v)), delete s.sort[v], "Removed.";
    if (k === "wm-priority") { const t = clean(v, 300); if (t === null) { el.value = ""; return REFUSED; } return (s.priority = t), true; }
  },
  wire(root, s, ctx) { wireFlow(root, whatMatters, s, ctx); },
  lines(s) {
    const ref = "what-matters", out = [], on = (p) => [...VALUES, ...s.own].filter((v) => s.sort[v] === p);
    for (const [p, w] of [["most", "What matters most to them right now"], ["some", "Matters a bit"], ["less", "Not right now"]])
      if (on(p).length) out.push({ text: `${w}: ${list(on(p).map((v) => said(s, v)))}.`, who: "tenant", ref });
    if (s.priority) out.push({ text: `What matters most, in their words: "${s.priority}"`, who: "tenant", ref });
    return out;
  },
  nextUp(s) {
    const n = Object.values(s.sort).filter((p) => p === "most").length;
    if (!n) return "Sort the cards: what matters most right now?";
    if (!s.priority) return "Ask them to say what matters most, in their own words.";
    return "Use what matters most to shape the support plan.";
  },
};
