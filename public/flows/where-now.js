// HOPE-02 "Where am I now?": ten parts of life, each put on a pile (going OK / I'd like this to change) or skipped, with
// their own words, then one to work on first. No numbers, steps or totals: the app's progress over time is the growth tree
// and outcomes from signed notes (outcomes.js), so this adds no second scoring system. Skipped parts are never noted.
import { esc, list, chips, art, field, actionBox, clean, REFUSED, wireFlow } from "./kit.js";
import { noteBox, lc } from "./safety-kit.js";

export const AREAS = [["home", "Where I live"], ["care", "Looking after me and my space"], ["money", "My money"], ["people", "Friends and family"], ["health", "My health"],
  ["feel", "How I feel"], ["time", "How I spend my time"], ["drink", "Drink and drugs"], ["safe", "Feeling safe"], ["hope", "Hope for the future"]];
const PILE = [["ok", "Going OK"], ["change", "I'd like this to change"], ["skip", "Skip"]];
const TILE = { ok: "have", change: "need", skip: "unsure" };
const name = (k) => AREAS.find(([a]) => a === k)?.[1] ?? "";

export const whereNow = {
  id: "where-now",
  title: "Where am I now?",
  short: "Where am I now?",
  card: { art: art(`<circle cx="48" cy="48" r="32" fill="var(--c-violet-soft)"/><path d="M48 24l8 24-8 24-8-24z" fill="var(--c-pink-soft)"/><circle cx="48" cy="48" r="3"/>`),
    line: "Look at each part of your life: what's going OK, and what you'd like to change." },
  words: /progress|review|goals?|outcome|hope|strength|where am i|how things are/i,
  init: () => ({ pile: {}, said: {}, first: "", actions: [] }),

  view(s) {
    const on = (p) => AREAS.filter(([k]) => s.pile[k] === p), change = on("change");
    return `<div tabindex="-1" class="fl">
      <p class="fl-lead">Go through each part of your life. Is it going OK, or would you like it to change? You can skip any of them. There are no scores.</p>
      <ul class="fl-tiles">${AREAS.map(([k, w]) => { const p = s.pile[k] ?? "";
        return `<li class="fl-tile${p ? ` is-${TILE[p]}` : ""}"><h3>${esc(w)}</h3>${chips(`pile:${k}`, PILE, p, w)}
          ${p && p !== "skip" ? field(`wn-${k}`, "In your words (if you like)", s.said[k] ?? "", 'maxlength="120"') : ""}</li>`; }).join("")}</ul>
      ${on("ok").length || change.length ? `<section class="fl-summary" aria-label="Where you are now"><b>Where I am now</b>
        ${on("ok").length ? `<span>Going OK: ${esc(list(on("ok").map(([, w]) => lc(w))))}.</span>` : ""}
        ${change.length ? `<span>I'd like to change: ${esc(list(change.map(([, w]) => lc(w))))}.</span>` : ""}</section>` : ""}
      ${change.length ? `<h2>Which one first?</h2>${chips("first", change, s.first, "Which one to work on first")}
        ${s.first ? actionBox("act-wn", { what: `Work on: ${lc(name(s.first))}`, who: "both" }) : ""}` : ""}
      <p class="muted fl-small">Next time, you can do this again and talk about what has changed.</p>
      ${noteBox(whereNow.lines(s))}
    </div>`;
  },
  on(k, v, s, ctx, el) {
    if (k.startsWith("pile:")) { const a = k.slice(5); if (!name(a)) return;
      s.pile[a] = s.pile[a] === v ? "" : v; if (s.pile[a] !== "change" && s.first === a) s.first = ""; if (!s.pile[a] || s.pile[a] === "skip") delete s.said[a]; return true; }
    if (k.startsWith("wn-")) { const a = k.slice(3); if (!name(a)) return; const t = clean(v, 120); if (t === null) { el.value = ""; return REFUSED; } return (s.said[a] = t), true; }
    if (k === "first" && s.pile[v] === "change") return (s.first = s.first === v ? "" : v), true;
  },
  wire(root, s, ctx) { wireFlow(root, whereNow, s, ctx); },
  lines(s) {
    const out = [], ref = "where-now", on = (p) => AREAS.filter(([k]) => s.pile[k] === p);
    if (on("ok").length) out.push({ text: `Going OK for them: ${list(on("ok").map(([, w]) => lc(w)))}.`, who: "tenant", ref });
    if (on("change").length) out.push({ text: `Would like to change: ${list(on("change").map(([, w]) => lc(w)))}.`, who: "tenant", ref });
    for (const [k, w] of AREAS) if (s.said[k] && ["ok", "change"].includes(s.pile[k])) out.push({ text: `${w}, in their words: "${s.said[k]}"`, who: "tenant", ref: `${ref}:${k}` });
    if (s.first) out.push({ text: `Chose to work on first: ${lc(name(s.first))}.`, who: "tenant", ref });
    return out;
  },
  nextUp(s) {
    const left = AREAS.find(([k]) => !s.pile[k]);
    if (!AREAS.some(([k]) => s.pile[k])) return "Pick a part of life to start with.";
    if (left) return `Next: ${lc(left[1])}. Or skip it.`;
    if (AREAS.some(([k]) => s.pile[k] === "change") && !s.first) return "Choose one to work on first.";
    return "Read back what goes in the note.";
  },
};
