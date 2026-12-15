// Find one activity or person to get in touch with: what they enjoy, when, travel, cost, alone or with someone, one idea,
// and an optional follow-up. Contacting a group or service is drafted until the worker confirms it.
import { esc, list, chips, pairs, art, field, actionBox, clean, REFUSED, wireFlow } from "./kit.js";

const ENJOY = ["Sport or exercise", "Music", "Cooking", "Faith group", "Art or making things", "Learning", "Volunteering", "Games", "Walking or nature", "Meeting people"];
const TIME = ["Mornings", "Afternoons", "Evenings", "Weekends"];
const TRAVEL = ["Walking distance", "One bus", "I'd need a lift"];
const COST = [["free", "Free only"], ["small", "A small cost is OK"]];
const WITH = [["alone", "On my own"], ["friend", "With a friend"], ["worker", "With my worker the first time"]];
const STEP = [["look", "Look it up together"], ["contact", "Get in touch with them"], ["go", "Go and try it"]];
const ORDER = ["enjoy", "time", "travel", "cost", "with", "idea"];

export const community = {
  id: "community",
  title: "Find something to do or someone to see",
  short: "Community",
  card: { art: art(`<circle cx="48" cy="48" r="30" fill="var(--c-violet-soft)"/><path d="M48 18v60M18 48h60"/><path d="M28 28c12 10 28 10 40 0M28 68c12-10 28-10 40 0"/>`),
    line: "Pick one activity, group or person to try, when you'd go and who with." },
  words: /community|lonely|isolat|friend|group|club|hobby|activit|church|mosque|gym|social|volunteer/i,
  init: () => ({ enjoy: [], own: "", time: [], travel: "", cost: "", with: "", idea: "", step: "", actions: [] }),

  view(s) {
    const has = { enjoy: s.enjoy.length || s.own, time: s.time.length, travel: s.travel, cost: s.cost, with: s.with, idea: s.idea };
    const upto = ORDER.findIndex((k) => !has[k]), show = (k) => upto === -1 || ORDER.indexOf(k) <= upto;
    return `<div tabindex="-1" class="fl fl-comm">
      <ol class="fl-trail" aria-label="Progress">${ORDER.map((k, i) => `<li class="${has[k] ? "is-done" : show(k) ? "is-now" : ""}"><span class="sr">${["What you enjoy", "When", "Travel", "Cost", "Who with", "One idea"][i]}${has[k] ? ", done" : ""}</span></li>`).join("")}</ol>
      <h2>What do you enjoy, or used to?</h2>${chips("enjoy", pairs(ENJOY), s.enjoy, "What you enjoy")}
      ${field("cm-own", "Something else (your words)", s.own, 'maxlength="60"')}
      ${show("time") ? `<h2>When suits you?</h2>${chips("time", pairs(TIME), s.time, "When suits you")}` : ""}
      ${show("travel") ? `<h2>How far can you go?</h2>${chips("travel", pairs(TRAVEL), s.travel, "Travel")}` : ""}
      ${show("cost") ? `<h2>Cost</h2>${chips("cost", COST, s.cost, "Cost")}` : ""}
      ${show("with") ? `<h2>Go on your own or with someone?</h2>${chips("with", WITH, s.with, "Who with")}` : ""}
      ${show("idea") ? `<h2>One thing to try</h2>${field("cm-idea", "An activity, group or person", s.idea, 'maxlength="80" placeholder="e.g. Tuesday walking group at the park"')}` : ""}
      ${s.idea ? `<div class="fl-summary"><b>${esc(s.idea)}</b><span>${esc([s.time.join(", "), s.travel, COST.find(([k]) => k === s.cost)?.[1], WITH.find(([k]) => k === s.with)?.[1]].filter(Boolean).join(" · "))}</span></div>
        <h2>First step</h2>${chips("step", STEP, s.step, "First step")}
        ${s.step ? actionBox("act-comm", { what: `${STEP.find(([k]) => k === s.step)[1]}: ${s.idea}`, kind: s.step === "contact" ? "contact" : "", who: s.with === "worker" ? "both" : "tenant", label: "Add this as an action (optional follow-up)" }) : ""}` : ""}
    </div>`;
  },
  on(k, v, s) {
    const toggle = (a) => (a.includes(v) ? a.filter((x) => x !== v) : [...a, v]);
    if (k === "enjoy" || k === "time") return (s[k] = toggle(s[k])), true;
    if (["travel", "cost", "with", "step"].includes(k)) return (s[k] = s[k] === v ? "" : v), true;
    if (k === "cm-own" || k === "cm-idea") {
      const t = clean(v, k === "cm-own" ? 60 : 80);
      if (t === null) return REFUSED;
      return (s[k === "cm-own" ? "own" : "idea"] = t), true;
    }
  },
  wire(root, s, ctx) { wireFlow(root, community, s, ctx); },
  lines(s) {
    const out = [], likes = [...s.enjoy.map((x) => x.toLowerCase()), ...(s.own ? [`"${s.own}"`] : [])];
    if (likes.length) out.push({ text: `Enjoys: ${list(likes)}.`, who: "tenant", ref: "community" });
    const pref = [s.time.length && `${list(s.time.map((x) => x.toLowerCase()))}`, s.travel && s.travel.toLowerCase().replace("i'd", "would"), s.cost && COST.find(([k]) => k === s.cost)[1].toLowerCase(), s.with && WITH.find(([k]) => k === s.with)[1].toLowerCase().replace("my", "their")].filter(Boolean);
    if (pref.length) out.push({ text: `What suits them: ${pref.join(", ")}.`, who: "tenant", ref: "community" });
    if (s.idea) out.push({ text: `Chose one thing to try: ${s.idea}${s.step ? `. First step: ${STEP.find(([k]) => k === s.step)[1].toLowerCase()}` : ""}.`, who: "tenant", ref: "community" });
    for (const a of s.actions ?? []) if (a.kind) out.push({ text: `${a.what}: drafted, not done until the worker confirms it.`, who: a.who, status: "drafted", ref: "community" });
    return out;
  },
  nextUp(s) {
    const k = ORDER.find((x) => !(Array.isArray(s[x]) ? s[x].length : s[x]) && !(x === "enjoy" && s.own));
    return k ? ({ enjoy: "Pick something you enjoy.", time: "Pick a time that suits you.", travel: "Say how far you can go.", cost: "Say what you can spend.", with: "Decide: on your own or with someone.", idea: "Name one thing to try." })[k]
      : s.step ? "Agree when to follow up." : "Pick the first step.";
  },
};
