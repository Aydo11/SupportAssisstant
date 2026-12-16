// BEN-04 "My hard days, for an assessment": go through a day, tap what's hard and how often, say what a bad day is like,
// agree the evidence to gather. Makes a one-page "My day" summary in their words. Not medical advice and not the
// assessment. Benefits advice or an advocate only from the Services directory, drafted until the worker confirms it.
import { esc, list, chips, pairs, art, area, actionBox, clean, REFUSED, wireFlow } from "./kit.js";
import { noteBox, fitting, kindOf, draftLines, toggle, lc } from "./safety-kit.js";

export const PARTS = [["morning", "Morning", ["Getting out of bed", "Washing", "Getting dressed", "Taking medicine on time"]], ["food", "Food", ["Making a meal", "Eating", "Shopping"]],
  ["out", "Going out", ["Leaving the house", "Using the bus", "Finding my way", "Being in crowds"]], ["people", "People and letters", ["Talking to people", "Understanding letters", "Remembering things"]],
  ["night", "Night", ["Sleeping", "Feeling safe at night"]]];
const OFTEN = [["most", "Most days"], ["bad", "On bad days"]];
const EVIDENCE = ["Letters from my GP", "Hospital or clinic letters", "My list of medicines", "A diary of my hard days", "A letter from someone who knows me"];
const things = PARTS.flatMap(([, , t]) => t);
const hardIn = (s, t) => t.filter((x) => s.hard.includes(x));
const often = (s, x) => (s.often[x] ? ` (${OFTEN.find(([k]) => k === s.often[x])[1].toLowerCase()})` : "");

export const hardDays = {
  id: "hard-days",
  title: "My hard days, for an assessment",
  short: "My hard days",
  private: true,
  discreet: "A private plan",
  card: { art: art(`<circle cx="48" cy="56" r="26" fill="var(--c-sky-soft)"/><path d="M48 42v14l10 6"/><circle cx="24" cy="24" r="8" fill="var(--c-amber-soft)"/><path d="M58 26c0-6 5-10 11-10 5 0 9 3 10 8 5 0 8 3 8 7s-3 7-8 7H62c-4 0-6-3-6-6z" fill="var(--card)"/>`),
    line: "Show how your health affects a normal day, ready for a benefit assessment." },
  words: /pip|assessment|capability|lcwra|esa|disab|appeal|refused|benefit cut|work capability/i,
  init: () => ({ hard: [], often: {}, said: {}, bad: "", evidence: [], svc: "", actions: [] }),

  view(s, ctx = {}) {
    const svcs = fitting(ctx.services, "benefits"), svc = svcs.find((x) => x.id === s.svc), rows = PARTS.filter(([, , t]) => hardIn(s, t).length);
    return `<div tabindex="-1" class="fl">
      <p class="fl-lead">Let's go through a normal day. Tap what's hard for you. Only put in what you want to.</p>
      <ol class="fl-timeline">${PARTS.map(([k, w, t]) => { const h = hardIn(s, t);
        return `<li class="fl-bill${h.length ? " is-help" : ""}"><h3>${esc(w)}</h3>${chips("hard", pairs(t), s.hard, `${w}: what's hard?`)}
          ${h.map((x) => `<div class="label">${esc(x)}: how often?</div>${chips(`often:${x}`, OFTEN, s.often[x] ?? "", `${x}: how often?`)}`).join("")}
          ${h.length ? area(`hd-${k}`, "What happens? (your words)", s.said[k] ?? "", 'maxlength="300"') : ""}</li>`; }).join("")}</ol>
      ${s.hard.length ? `${area("hd-bad", "What is a bad day like? (your words)", s.bad, 'maxlength="400"')}
        <h2>Evidence to gather</h2>${chips("evidence", pairs(EVIDENCE), s.evidence, "Evidence to gather")}
        <h2>Who could help</h2>${svcs.length ? `<p class="muted fl-small">From the Services directory: benefits advice or an advocate.</p>${chips("svc", svcs.map((x) => [x.id, x.name]), s.svc, "Who could help")}`
          : '<p class="muted">Nothing for this in the Services directory yet. Your worker can ask a manager to add the local one.</p>'}
        ${svc ? actionBox("act-hd", { what: `Ask ${svc.name} for help with the assessment`, kind: kindOf(svc), who: "both" }) : ""}
        <section class="fl-apptcard" aria-labelledby="hd-card"><h2 id="hd-card">My day</h2><dl>
          ${rows.map(([k, w, t]) => `<div><dt>${esc(w)}</dt><dd>${esc(list(hardIn(s, t).map((x) => `${x}${often(s, x)}`)))}${s.said[k] ? `. "${esc(s.said[k])}"` : ""}</dd></div>`).join("")}
          ${s.bad ? `<div><dt>A bad day</dt><dd>"${esc(s.bad)}"</dd></div>` : ""}
          ${s.evidence.length ? `<div><dt>Evidence to bring</dt><dd>${esc(list(s.evidence))}</dd></div>` : ""}</dl></section>` : ""}
      <p class="muted fl-small">This is not medical advice, and it is not the assessment. It helps you explain your day in your own words.</p>
      ${noteBox(hardDays.lines(s))}
    </div>`;
  },
  on(k, v, s, ctx = {}, el) {
    if (k === "hard" && things.includes(v)) { s.hard = toggle(s.hard, v); if (!s.hard.includes(v)) delete s.often[v]; return true; }
    if (k.startsWith("often:") && s.hard.includes(k.slice(6)) && OFTEN.some(([o]) => o === v)) { const x = k.slice(6); return (s.often[x] = s.often[x] === v ? "" : v), true; }
    if (k === "evidence" && EVIDENCE.includes(v)) return (s.evidence = toggle(s.evidence, v)), true;
    if (k === "svc") { if (!fitting(ctx.services, "benefits").some((x) => x.id === v)) return; return (s.svc = s.svc === v ? "" : v), true; }
    if (k === "hd-bad" || (k.startsWith("hd-") && PARTS.some(([p]) => p === k.slice(3)))) {
      const t = clean(v, k === "hd-bad" ? 400 : 300); if (t === null) { el.value = ""; return REFUSED; }
      if (k === "hd-bad") s.bad = t; else s.said[k.slice(3)] = t;
      return true;
    }
  },
  wire(root, s, ctx) { wireFlow(root, hardDays, s, ctx); },
  lines(s) {
    const out = [], ref = "hard-days";
    for (const [k, w, t] of PARTS) { const h = hardIn(s, t);
      if (h.length) out.push({ text: `${w}: finds ${list(h.map((x) => `${lc(x)}${often(s, x)}`))} hard.${s.said[k] ? ` In their words: "${s.said[k]}"` : ""}`, who: "tenant", ref: `${ref}:${k}` }); }
    if (s.bad) out.push({ text: `What a bad day is like, in their words: "${s.bad}"`, who: "tenant", ref });
    if (s.evidence.length) out.push({ text: `Evidence to gather for the assessment: ${list(s.evidence.map(lc))}.`, who: "both", ref });
    out.push(...draftLines(s, ref));
    return out;
  },
  nextUp(s) {
    if (!s.hard.length) return "Go through the day: tap what's hard.";
    const x = s.hard.find((h) => !s.often[h]);
    if (x) return `Say how often: ${lc(x)}.`;
    if (!s.bad) return "Ask what a bad day is like.";
    if (!s.evidence.length) return "Agree what evidence to gather.";
    return "Read back what goes in the note.";
  },
};
