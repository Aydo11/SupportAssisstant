// Roadmap: the weekly plan as a board of months, each week a tile, needs shown as rings (1-10, start vs now).
// Long stays zoom out: Month (weeks), Quarter (months folded), Year (one tile per quarter). Past months fold up.
// Resident view ("My journey"): plain words, large text, no risk scores, no rings, no staff notes.

import { plans } from "./stay.js";
import { sessions, openItems } from "./timeline.js";
import { quarters, addMonths } from "./plan.js";
import { codeFor } from "./formtypes.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const DAY = 864e5;
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const nice = (d) => new Date(d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
const short = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const monYr = (d) => new Date(d).toLocaleDateString("en-GB", { month: "short", year: "numeric" });
const longDate = (d) => new Date(d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// Area icons and accent colours, the same as the guided risk assessment (guided.js LOOK, shell.js icons).
// shortcut: paths copied from shell.js because this file also runs on the server (stay.js imports it); move them to a shared file if they change.
const PATHS = {
  coin: '<circle cx="12" cy="12" r="9"/><path d="M14.8 8.6A2.6 2.6 0 0 0 10 10v6M8.5 16h7M8.5 12.5H13"/>',
  mind: '<path d="M12 2v2M4.9 4.9l1.4 1.4M20 12h2M19.1 4.9l-1.4 1.4M15.9 12.6A4 4 0 0 0 10 8.5"/><path d="M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6z"/>',
  heart: '<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z"/>',
  glass: '<path d="M8 22h8M7 10h10M12 15v7M12 15a5 5 0 0 0 5-5c0-2-.5-4-2-8H9c-1.5 4-2 6-2 8a5 5 0 0 0 5 5z"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  key: '<path d="M2.6 17.4A2 2 0 0 0 2 18.8V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.2a2 2 0 0 0 1.4-.6l.8-.8a6.5 6.5 0 1 0-4-4z"/><circle cx="16.5" cy="7.5" r="1.5"/>',
  briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  staff: '<circle cx="9" cy="7" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 4a3 3 0 0 1 0 6M21 20c0-2.6-1.6-4.8-4-5.6"/>',
  half: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  flag: '<path d="M4 22V4M4 4h13l-2 4 2 4H4"/>',
  clip: '<path d="M21 11.5 12.6 20a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4L15.5 7"/>',
  swap: '<path d="M4 9h15l-4-4M20 15H5l4 4"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
};
export const svg = (name, size = 18) => `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name]}</svg>`;
const AREAS = [ // [words, icon, accent]
  [/safeguard|safety|risk to|harm|exploit/, "shield", "indigo"], [/drug|alcohol|drink|substance/, "glass", "violet"],
  [/money|rent|budget|debt|benefit|bill|£|grant|saving/, "coin", "teal"], [/mental|mood|anxiety|steadier|calm|wellbeing|sleep|therap/, "mind", "sky"],
  [/health|gp|doctor|dentist|medic|physical/, "heart", "pink"], [/work|job|college|course|education|training|cv|volunteer/, "briefcase", "indigo"],
  [/social|isolation|group|friend|football|active|community/, "staff", "teal"], [/hous|tenan|licence|flat|home|move|bidding/, "key", "sky"],
];
const match = (t) => AREAS.find(([re]) => re.test(String(t ?? "").toLowerCase()));
export const areaOf = (risk, title = "") => { const a = match(risk) ?? match(title); return a ? { icon: a[1], accent: a[2] } : { icon: "half", accent: "teal" }; };
const planSub = (p) => `${p.length} weeks${p.outcome ? ` · ${p.outcome.done + p.outcome.talk} of ${p.outcome.total} done` : ""}`;

// Works out each stop's dates and state from the plan, notes and proofs.
// tried: visited, but the signed note says today's focus was not finished (live.js writes that line).
export const UNFINISHED = /^Today's focus was not finished\b/;
export function stopsFor(r, today = iso(Date.now())) {
  const start = r.roadmap.start ?? r.moveIn;
  return r.roadmap.weeks.map((w, i) => {
    const from = iso(Date.parse(start) + (w.week - 1) * 7 * DAY), to = iso(Date.parse(from) + 6 * DAY);
    const notes = r.notes.filter((n) => n.date >= from && n.date <= to);
    const proofs = r.proofs.filter((p) => !p.staff && p.date >= from && p.date <= to).map((p) => p.name)
      .concat(notes.filter((n) => n.proof).map((n) => n.proof), notes.some((n) => !n.proof && /saved in proofs/i.test(n.text)) ? ["Saved in Proofs (see note)"] : []);
    const state = notes.length ? (notes.every((n) => UNFINISHED.test(n.outcomeText ?? "")) ? "tried" : proofs.length ? "done" : "talk") : from <= today && today <= to ? "current" : to < today ? "overdue" : "upcoming";
    const words = notes.flatMap((n) => n.text.match(/"[^"]+"|“[^”]+”/g) ?? []);
    const next = notes.at(-1)?.text.match(/Next step:?\s*(.*)$/i)?.[1] ?? "";
    return { ...w, i, from, to, notes, proofs, state, words, next, area: areaOf(w.risk, w.title) };
  });
}

// What a stop's card offers. A done stop is never redone: View it, or Edit, which adds a dated amendment (LATE ENTRY) and keeps the original.
export const EDIT_LABEL = "Edit (adds a dated amendment — the original is kept)";
export function stopActions(r, s) {
  const note = s.notes.at(-1), visit = note && `#/visit/${r.id}/${note.id}`;
  if (["done", "talk", "tried"].includes(s.state)) return [
    { label: "View session", href: visit, primary: true },
    { label: EDIT_LABEL, href: `${visit}#amend` },
    ...(s.state === "talk" ? [{ label: "Add proof", href: `${visit}#proof` }] : []),
  ];
  if (r.draft) return [{ label: "Continue draft (not signed yet)", href: `#/check/${r.id}`, primary: true }]; // the unsigned session for this week
  const go = { label: s.state === "overdue" ? "Catch up" : "Get ready", href: `#/prep/${r.id}`, primary: true }; // Get ready always first; it has Start session
  return [go, { label: "Add proof", href: `#/residents/${r.id}/files#upload` }, { label: s.state === "current" ? "Work on something else this week" : `Work on something else in week ${s.week}`, href: `#/swap/${r.id}/${s.week}` }];
}

// Each risk's score over time, from the records only: the move-in baseline, each plan's start, form reviews, and now.
export function scoreHistory(r, today) {
  const out = [];
  if (r.baseline) out.push({ date: r.moveIn, risks: r.baseline });
  for (const p of r.plans ?? []) if (p.risks) out.push({ date: p.start, risks: p.risks });
  if (r.roadmap?.risks) out.push({ date: r.roadmap.start ?? r.moveIn, risks: r.roadmap.risks });
  for (const a of r.assessments ?? []) out.push({ date: a.date, risks: a.risks });
  out.push({ date: today, risks: r.risks });
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
// The score in force on a date: the latest record on or before it. null before the first record: nothing is guessed.
export function scoreAt(history, name, date) {
  let v = null;
  for (const h of history) { if (h.date > date) break; const k = h.risks.find((x) => x.name === name); if (k) v = k.score; }
  return v;
}

// A need's goal is reached at 8 of 10 on the journey scale ("learning to do it"), that is risk 3 or lower.
export const GOAL = 8;
// Roadmap style (Settings > Appearance, or the switch on the roadmap): saved with the rest of the look, in this browser only. "" means Path.
export const STYLES = ["path", "timeline", "board"];
const lookIn = (store) => { try { return JSON.parse(store.getItem("look") || "{}"); } catch { return {}; } };
export const roadmapStyle = (store) => (STYLES.includes(lookIn(store).roadmap) ? lookIn(store).roadmap : "path");
export const setRoadmapStyle = (store, v) => store.setItem("look", JSON.stringify({ ...lookIn(store), roadmap: v === "path" || !STYLES.includes(v) ? "" : v }));
const PHASE = ["Settling in", "Building habits", "Keeping it going"];
const plainTitle = (t) => t.replace(/\s*\(\d+\)$/, ""); // "CV written (3)" → "CV written"
// What a resident has achieved, for a copy they keep: steps done, needs reached, outcomes, their own words, what's next.
// Only what went well: no scores, no missed weeks.
export function achievements(r, today = r.archived?.date ?? iso(Date.now())) {
  const list = plans(r), cur = list.find((p) => p.current);
  const done = list.flatMap((p) => stopsFor({ ...r, roadmap: p }, today).filter((s) => (p.current || s.from <= p.end) && (s.state === "done" || s.state === "talk"))
    .map((s) => ({ plan: p.n, title: plainTitle(s.title), date: s.notes.at(-1)?.date ?? s.from, words: s.words })));
  return {
    first: r.name.split(" ")[0], since: r.moveIn, done,
    plansDone: list.filter((p) => !p.current || today > p.end).length,
    reached: r.risks.filter((k) => journeyOf(k.score) >= GOAL).map((k) => k.name),
    outcomes: r.notes.filter((x) => x.date <= today && x.outcomeText).map((x) => ({ date: x.date, text: x.outcomeText })),
    words: [...new Set(done.flatMap((d) => d.words))].slice(-6),
    next: cur && !r.archived ? stopsFor({ ...r, roadmap: cur }, today).filter((s) => s.state === "current" || s.state === "upcoming").slice(0, 3).map((s) => plainTitle(s.title)) : [],
  };
}
export const journeyOf = (score) => 11 - score;
// A plan's weeks in blocks of 4 ("Month 1, 2, 3"), each past, now or ahead of today.
export function monthsOf(stops, today) {
  const out = [];
  for (let i = 0; i < stops.length; i += 4) {
    const weeks = stops.slice(i, i + 4), from = weeks[0].from, to = weeks.at(-1).to;
    out.push({ m: i / 4 + 1, weeks, from, to, when: to < today ? "past" : from > today ? "ahead" : "now" });
  }
  return out;
}
// Folded: a month fully in the past, unless "Show all" is on or it was opened. The month now and the next one never fold.
export const folded = (month, { showAll = false, opened = false } = {}) => month.when === "past" && !showAll && !opened;

const STATE_WORDS = { done: "Done, proof on file", talk: "Done, talk only: add proof", tried: "Visited, focus not finished", current: "This week", overdue: "Catch up", upcoming: "Coming up" };
const RESIDENT_WORDS = { done: "Done", talk: "Done", tried: "Started, not finished yet", current: "This week", overdue: "Coming up", upcoming: "Coming up" };
const CHIP = { done: ["Done", "ok"], talk: ["Done · add proof", "talk"], tried: ["Not finished yet", "next"], current: ["This week", "now"], overdue: ["Catch up", "catch"], upcoming: ["Coming up", "next"] };

// A rating ring: filled to "now", a hollow dot where it started, a tick once the goal is reached. Staff only.
function ring(k, size = 56, label = true) {
  const r = size / 2 - 5, C = 2 * Math.PI * r, a = ((k.start ?? k.now) / 10) * 2 * Math.PI - Math.PI / 2, won = k.now >= GOAL, big = size > 40, d = k.start == null ? 0 : k.now - k.start;
  const words = `${k.name}: ${k.now} of 10${k.start != null ? `, was ${k.start}` : ""}${won ? ", goal reached" : ""}`;
  return `<span class="rg ac-${areaOf(k.name).accent}${won ? " won" : ""}"${label ? "" : ` title="${esc(words)}"`}><svg width="${size}" height="${size}" viewBox="${-size / 2} ${-size / 2} ${size} ${size}" role="img" aria-label="${esc(words)}">
    <circle r="${r}" class="rg-track" stroke-width="${big ? 6 : 4}"/><circle r="${r}" class="rg-fill" stroke-width="${big ? 6 : 4}" stroke-dasharray="${((C * k.now) / 10).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90)"/>
    ${k.start != null && big ? `<circle cx="${(r * Math.cos(a)).toFixed(1)}" cy="${(r * Math.sin(a)).toFixed(1)}" r="3.5" class="rg-was"/>` : ""}
    <text y="${big ? 5 : 3.5}" text-anchor="middle" class="rg-n" font-size="${big ? 15 : 10.5}">${k.now}</text>
    ${won ? `<g transform="translate(${(r * 0.75).toFixed(1)} ${(-r * 0.75).toFixed(1)})"><circle r="${big ? 8 : 5.5}" class="rg-tick"/><path d="${big ? "M-3.5 0l2.3 2.3 4.5-4.5" : "M-2.3 0l1.5 1.5 3-3"}" class="rg-tick-l"/></g>` : ""}</svg>
    ${label ? `<b>${esc(k.short ?? k.name)}</b><small>${k.start != null ? `was ${k.start} ${d > 0 ? `<em class="up">↑${d}</em>` : d < 0 ? `<em class="dn">↓${-d}</em>` : "→"}` : ""}</small>` : ""}</span>`;
}

export function renderJourney(el, r, { resident = false, onMilestone, onExport } = {}) {
  const today = r.archived?.date ?? iso(Date.now()), first = r.name.split(" ")[0]; // a stay that ended stops on the move-out date
  const list = plans(r), cur = list.find((p) => p.current) ?? null;
  // Every week of the stay, plan by plan. A plan closed early keeps only the weeks it reached.
  const all = [];
  for (const p of list) for (const s of stopsFor({ ...r, roadmap: p }, today)) if (p.current || s.from <= p.end) all.push({ ...s, plan: p, g: all.length });
  const weeksOf = (p) => all.filter((s) => s.plan === p);
  const hist = scoreHistory(r, today), sess = sessions(r), open$ = openItems(r);
  const risks = resident ? [] : [...r.risks].sort((a, b) => b.score - a.score);
  const shortName = (n) => n.split(" ")[0].replace(/^Drugs$/, "Drink & drugs");
  const ringsAt = (date) => risks.map((k) => { const v = scoreAt(hist, k.name, date); return v == null ? null : { name: k.name, short: shortName(k.name), now: journeyOf(v) }; }).filter(Boolean);
  const strip = (date) => (resident ? "" : `<span class="rstrip">${ringsAt(date).map((k) => ring(k, 28, false)).join("")}</span>`);
  const key = (name) => name.split(" ")[0].toLowerCase();
  const linked = (s, k) => `${s.risk} ${s.title}`.toLowerCase().includes(key(k.name));
  const won = (from, to) => r.notes.filter((x) => x.date >= from && x.date <= to && (x.outcomeText || x.outcomeStatus === "Outcome achieved"));
  const counts = (ws) => ({ proof: ws.filter((s) => s.state === "done").length, talk: ws.filter((s) => s.state === "talk").length, n: ws.length, catchUp: ws.filter((s) => s.state === "overdue").length });
  const bar = (c) => `<span class="jbar" aria-hidden="true"><i style="width:${(c.proof / Math.max(1, c.n)) * 100}%"></i><u style="width:${(c.talk / Math.max(1, c.n)) * 100}%"></u></span>`;
  const doneLine = (c) => `${c.proof + c.talk} of ${c.n} done${resident ? "" : ` · ${c.proof} with proof`}`;
  const reviews = (until) => Array.from({ length: 40 }, (_, k) => [`${(k + 1) * 3}-month review${k || !codeFor("review", r.formSet) ? "" : ` (${codeFor("review", r.formSet)})`}`, addMonths(r.moveIn, (k + 1) * 3)]).filter(([, d]) => d <= until);
  const lastDay = [today, ...list.map((p) => p.end)].sort().at(-1);
  const marks = [...reviews(addMonths(lastDay, 6)), ...(r.deadline ? [["Council deadline (BCC)", r.deadline]] : [])].sort((a, b) => a[1].localeCompare(b[1]));
  const qs = quarters(r.moveIn, lastDay), years = Math.ceil(qs.length / 4);
  const qNow = qs.find((q) => q.start <= today && today <= q.end) ?? qs.at(-1);
  const st = { style: resident ? "board" : roadmapStyle(localStorage), zoom: "month", plan: cur ?? list.at(-1), year: Math.ceil((qNow?.q ?? 1) / 4), showAll: false, opened: new Set(), list: false, earlier: false };

  // ---------- pieces ----------
  const isHere = (s) => s.plan.current && s.from <= today && today <= s.to;
  const chip = (s) => { const word = resident ? RESIDENT_WORDS[s.state] : s.plan.current || s.state !== "overdue" ? CHIP[s.state][0] : "No session"; const c = resident && s.state === "overdue" ? "next" : CHIP[s.state][1]; return `<span class="jchip j-${s.plan.current || s.state !== "overdue" ? c : "next"}">${esc(word)}</span>`; };
  const label = (s) => `Week ${s.week}, ${nice(s.from)} to ${nice(s.to)}: ${s.title}. ${(resident ? RESIDENT_WORDS : STATE_WORDS)[s.state]}.${s.checkIns?.length && !resident ? ` Quick check-in: ${s.checkIns.join(" and ")}.` : ""}`;
  const tile = (s, k) => {
    const now = isHere(s), acts = now && !resident ? stopActions(r, s).filter((a) => a.label !== EDIT_LABEL) : []; // Edit stays in the card
    return `<div class="jt ac-${s.area.accent}${now ? " now" : ""}${s.state === "upcoming" ? " ahead" : ""}" style="--d:${k}">
      <button type="button" class="jt-main" data-g="${s.g}" aria-label="${esc(label(s))}">
        ${now ? `<span class="jt-here">You are here</span>` : ""}
        <span class="jt-top"><small>Week ${s.week} · ${esc(short(s.from))}</small><span class="jt-ico">${svg(s.area.icon, 18)}</span></span>
        <b>${esc(s.title)}</b>${now && s.outcome ? `<span class="jt-out">${esc(s.outcome)}</span>` : ""}
        <span class="jt-foot">${chip(s)}${!resident && s.state === "done" ? `<span class="jproof">${svg("clip", 14)} Proof</span>` : ""}${!resident && s.swap ? `<span class="jswap">${svg("swap", 14)} Changed</span>` : ""}</span>
        ${s.checkIns?.length ? `<span class="jt-ci">Quick check-in: ${esc(s.checkIns.join(", "))}</span>` : ""}
      </button>
      ${acts.length ? `<div class="jt-acts">${acts.map((a) => `<a class="btn${a.primary ? "" : " ghost"} sm" href="${esc(a.href)}">${a.label.startsWith("Work on") ? `${svg("swap", 16)} Work on something else` : esc(a.label)}</a>`).join("")}</div>` : ""}
    </div>`;
  };
  const markTag = ([l, d]) => `<span class="jmark${l.startsWith("Council deadline") ? " dl" : ""}">${svg("flag", 14)} ${esc(l)} · ${esc(short(d))}</span>`;
  const foldCard = (p, mo, attrs) => { const c = counts(mo.weeks); return `<button type="button" class="jfold" ${attrs} aria-label="Month ${mo.m} of plan ${p.n}, ${short(mo.from)} to ${short(mo.to)}: ${doneLine(c)}. Open">
    <span class="jfold-h"><b>Month ${mo.m}</b><small>${esc(short(mo.from))} to ${esc(short(mo.to))}</small></span>
    <span class="jfold-done">${c.proof + c.talk === c.n ? svg("check", 14) : ""} ${c.proof + c.talk} of ${c.n} done</span>
    <span class="jfold-bar">${bar(c)}${resident ? "" : `<small>${c.proof} with proof</small>`}</span>${strip(mo.to < today ? mo.to : today)}
    <span class="jfold-open">Open ${svg("down", 14)}</span></button>`; };

  const goals = () => {
    if (!cur && !list.length) return "";
    const start = (name) => { const b = (r.baseline ?? hist[0]?.risks ?? []).find((x) => x.name === name); return b ? journeyOf(b.score) : null; };
    const ks = r.risks.map((k) => ({ name: k.name, short: shortName(k.name), now: journeyOf(k.score), start: start(k.name) })).sort((a, b) => a.now - b.now);
    const going = ks.filter((k) => k.now < GOAL), reached = ks.filter((k) => k.now >= GOAL);
    const next = marks.filter(([, d]) => d >= today).slice(0, 3);
    if (resident) return reached.length ? `<div class="jgoals"><div class="jg-won"><h3>${svg("check", 16)} Things you've reached</h3><ul class="plain">${reached.map((k) => `<li>${esc(k.name)}</li>`).join("")}</ul></div></div>` : "";
    return `<div class="jgoals"><div class="jg-open"><h3>How ${esc(first)} is doing · was → now</h3><div class="jg-rings">${going.map((k) => ring(k)).join("") || `<span class="muted">Every need has reached its goal.</span>`}</div></div>
      ${reached.length ? `<div class="jg-won"><h3>${svg("check", 16)} Achieved</h3><div class="jg-rings">${reached.map((k) => ring(k)).join("")}</div><small class="muted">Goal of ${GOAL} out of 10 reached. Still on the plan if needed.</small></div>` : ""}
      ${next.length ? `<div class="jg-next"><h3>Coming up</h3>${next.map(markTag).join("")}</div>` : ""}</div>`;
  };

  const complete = (p) => {
    const ws = weeksOf(p), c = counts(ws), got = won(p.start, p.end).slice(-3);
    return `<div class="jdone" role="status"><h2><span class="jdone-ic">${svg("check", 18)}</span>Plan ${p.n} complete</h2>
      <div>${esc(short(p.start))} to ${esc(short(p.end))} · ${doneLine(c)}</div>
      ${got.length ? `<div><b>What ${esc(first)} reached</b><ul>${got.map((x) => `<li>${esc(x.outcomeText || x.title || x.text.slice(0, 80))}</li>`).join("")}</ul></div>` : ""}
      ${strip(today)}${resident || r.archived ? "" : `<div class="jdone-acts"><a class="btn" href="#/roadmap/${esc(r.id)}?new=1">Build the next plan</a></div>`}</div>`;
  };

  // A thin line through every week of the plan: it draws in, done weeks fill, this week pulses.
  const rail = (ws) => {
    const n = ws.length, x = (i) => 12 + (i * 976) / Math.max(1, n - 1), doneTo = ws.reduce((a, s, i) => (s.state === "done" || s.state === "talk" || isHere(s) ? i : a), -1);
    return `<svg class="jrail" viewBox="0 0 1000 24" preserveAspectRatio="none" aria-hidden="true"><path class="jrail-line" d="M12 12H988" pathLength="1"/>${doneTo > 0 ? `<path class="jrail-done" d="M12 12H${x(doneTo).toFixed(1)}" pathLength="1"/>` : ""}</svg>
      <div class="jrail-dots" aria-hidden="true">${ws.map((s, i) => `<i class="jd-${s.state}${isHere(s) ? " pulse" : ""}" style="left:${(x(i) / 10).toFixed(2)}%;--d:${i}"></i>`).join("")}</div>`;
  };

  // ---------- Month: the weeks of one plan, past months folded ----------
  const monthView = () => {
    const p = st.plan;
    if (!p) return "";
    const ws = weeksOf(p), months = monthsOf(ws, today), earlier = list.filter((x) => !x.current && x !== p);
    const top = !p.current
      ? `<div class="jearly"><span class="grow"><b>Plan ${p.n}</b> <span class="muted">· ${esc(short(p.start))} to ${esc(short(p.end))} · ${esc(planSub(p))}</span></span>${cur ? `<button type="button" class="btn ghost sm" data-act="now">Back to now</button>` : ""}</div>`
      : earlier.length ? `<div class="jearly">${svg("check", 18)}<span class="grow"><b>Earlier plan${earlier.length > 1 ? `s 1 to ${earlier.length}` : " 1"}</b><span class="muted"> · ${esc(monYr(earlier[0].start))} to ${esc(monYr(earlier.at(-1).end))} · ${doneLine(counts(earlier.flatMap(weeksOf)))}</span></span>
          <button type="button" class="btn ghost sm" data-act="earlier" aria-expanded="${st.earlier}">${st.earlier ? "Hide" : "Open"}</button>
          ${st.earlier ? `<div class="jearly-list">${earlier.map((x) => `<button type="button" class="btn ghost sm" data-plan="${x.n}">Plan ${x.n} · ${esc(monYr(x.start))}</button>`).join("")}</div>` : ""}</div>` : "";
    const done = p.current && today > p.end;
    const col = (mo) => {
      const k = `${p.n}-${mo.m}`, inMonth = marks.filter(([, d]) => d >= mo.from && d <= mo.to);
      if (folded(mo, { showAll: st.showAll, opened: st.opened.has(k) })) return `<div class="jcol folded">${foldCard(p, mo, `data-open="${k}"`)}</div>`;
      const c = counts(mo.weeks);
      return `<section class="jcol" aria-label="Month ${mo.m}"><div class="jcol-h"><b>Month ${mo.m}</b><small>${esc(short(mo.from))} to ${esc(short(mo.to))}${mo.when === "now" && p.current ? " · now" : ""}</small>
        ${bar(c)}<span class="jcnt"><span>${doneLine(c)}</span>${!resident && c.catchUp && p.current ? `<span>${c.catchUp} to catch up</span>` : ""}</span>
        ${mo.when === "past" && st.opened.has(k) ? `<button type="button" class="linkish" data-close="${k}">Fold up</button>` : ""}</div>
        ${inMonth.map(markTag).join("")}<div class="jtiles">${mo.weeks.map((s, i) => tile(s, i)).join("")}</div></section>`;
    };
    // Path and Timeline: one line through the weeks, each week a stop hanging off it; a folded month is a short thick piece of line.
    const stop = (s, i) => `<li class="jst st-${p.current || s.state !== "overdue" ? s.state : "upcoming"}${isHere(s) ? " here" : ""}" style="--d:${i}"><i class="jdot" aria-hidden="true">${s.state === "done" || s.state === "talk" ? svg("check", 12) : ""}</i>${tile(s, i)}</li>`;
    const stretch = (mo) => {
      const k = `${p.n}-${mo.m}`, sign = `<span class="jm-sign"><b>Month ${mo.m}</b>${PHASE[mo.m - 1] ? ` · ${PHASE[mo.m - 1]}` : ""}${mo.when === "now" && p.current ? " · now" : ""}</span>`;
      if (folded(mo, { showAll: st.showAll, opened: st.opened.has(k) })) return `<section class="jm folded">${sign}<span class="jm-seg" aria-hidden="true"></span>${foldCard(p, mo, `data-open="${k}"`)}</section>`;
      return `<section class="jm${mo.when === "now" ? " now" : ""}" aria-label="Month ${mo.m}">${sign}${mo.when === "past" && st.opened.has(k) ? `<button type="button" class="linkish" data-close="${k}">Fold up</button>` : ""}
        <ol class="jm-weeks">${mo.weeks.map(stop).join("")}</ol>${marks.filter(([, d]) => d >= mo.from && d <= mo.to).map(markTag).join("")}</section>`;
    };
    if (st.style !== "board") return `${done ? complete(p) : ""}${top}<div class="jtl ${st.style}">${months.map(stretch).join("")}</div>`;
    const cols = months.map((mo) => (folded(mo, { showAll: st.showAll, opened: st.opened.has(`${p.n}-${mo.m}`) }) ? "150px" : "minmax(0,1fr)")).join(" ");
    return `${done ? complete(p) : ""}${top}${rail(ws)}<div class="jboard" style="--cols:${cols}">${months.map(col).join("")}</div>`;
  };

  // ---------- Quarter and Year: from move-in, in 3-month quarters, 4 to a year ----------
  const blocks = (q) => list.flatMap((p) => monthsOf(weeksOf(p), today).filter((mo) => mo.from >= q.start && mo.from <= q.end).map((mo) => ({ p, mo })));
  const yearTabs = () => (years < 2 ? "" : `<div class="jyears" role="group" aria-label="Year">${Array.from({ length: years }, (_, i) => i + 1).map((y) => { const q0 = qs[(y - 1) * 4]; return `<button type="button" data-year="${y}" aria-pressed="${st.year === y}">Year ${y}<small>${esc(monYr(q0.start))}${y === Math.ceil(qNow.q / 4) ? " · now" : ""}</small></button>`; }).join("")}</div>`);
  const yearQs = () => { const out = qs.filter((q) => Math.ceil(q.q / 4) === st.year); while (out.length < 4) { const l = out.at(-1); out.push({ q: l.q + 1, start: addMonths(r.moveIn, 3 * l.q), end: iso(Date.parse(addMonths(r.moveIn, 3 * l.q + 3)) - DAY), later: true }); } return out; };
  const qHead = (q) => `<b>Q${q.q}</b><small>${esc(monYr(q.start))} to ${esc(monYr(q.end))}</small>`;
  const quarterView = () => `${yearTabs()}<div class="jboard quarters${st.style === "board" ? "" : " jline"}">${yearQs().map((q) => {
    const bs = q.later ? [] : blocks(q), ws = bs.flatMap((b) => b.mo.weeks), c = counts(ws), isNow = q === qNow;
    return `<section class="jcol${isNow ? " now" : ""}" aria-label="Quarter ${q.q}"><div class="jcol-h">${isNow ? `<span class="jt-here">You are here</span>` : ""}${qHead(q)}${ws.length ? `${bar(c)}<span class="jcnt"><span>${doneLine(c)}</span></span>` : ""}</div>
      ${bs.length ? bs.map(({ p, mo }, i) => `${i && bs[i - 1].p === p ? "" : `<span class="jcol-plan">Plan ${p.n}</span>`}${foldCard(p, mo, `data-plan="${p.n}" data-month="${mo.m}"`)}`).join("") : `<div class="jlater">${q.start > today ? "Not planned yet" : "No weekly plan then"}</div>`}</section>`;
  }).join("")}</div>`;
  const yearView = () => `${yearTabs()}<div class="jqgrid${st.style === "board" ? "" : " jline"}">${yearQs().map((q) => {
    const bs = q.later ? [] : blocks(q), ws = bs.flatMap((b) => b.mo.weeks), c = counts(ws), isNow = q === qNow, names = [...new Set(bs.map((b) => b.p.n))];
    if (!ws.length) return `<div class="jq later"><span class="jq-h">${qHead(q)}</span><span>${q.start > today ? "Not planned yet" : "No weekly plan then"}</span></div>`;
    const got = won(q.start, q.end).length, hi = ws.filter((s) => s.state === "done").slice(-2).map((s) => s.title.replace(/\s*\(\d+\)$/, ""));
    return `<button type="button" class="jq${isNow ? " now" : ""}" data-q="${q.q}" aria-label="Quarter ${q.q}, ${monYr(q.start)} to ${monYr(q.end)}: ${doneLine(c)}, ${got} outcomes reached. Open">
      ${isNow ? `<span class="jt-here">You are here</span>` : ""}<span class="jq-h">${qHead(q)}</span><span class="muted">Plan ${names.join(" and ")}</span>
      ${bar(c)}<span class="jcnt"><span>${doneLine(c)}</span></span>${strip(q.end < today ? q.end : today)}
      <span class="jq-won">${svg("check", 14)} ${got} outcome${got === 1 ? "" : "s"} reached</span>${hi.length ? `<span class="jq-hl">${esc(hi.join(" · "))}</span>` : ""}</button>`;
  }).join("")}</div>`;

  const listView = () => `<ol class="stop-list">${list.map((p) => `<li class="stop-list-plan"><b>Plan ${p.n}</b> <span class="muted">${esc(short(p.start))} to ${esc(short(p.end))}</span><ol class="stop-list">${weeksOf(p).map((s) => `<li><button type="button" class="stop-row ${s.state}" data-g="${s.g}"><b>Week ${s.week}: ${esc(s.title)}</b><span>${esc(nice(s.from))} to ${esc(nice(s.to))} · ${esc((resident ? RESIDENT_WORDS : STATE_WORDS)[s.state])}${s.checkIns?.length && !resident ? ` · quick check-in: ${esc(s.checkIns.join(", "))}` : ""}</span></button></li>`).join("")}</ol></li>`).join("")}</ol>`;

  el.innerHTML = `<div class="jr${resident ? " resident" : ""}">
    <div class="jr-tools"><button type="button" class="btn sm" data-act="now">Jump to now</button>
      ${resident ? "" : `<div class="seg jstyle" role="group" aria-label="View"><span class="jstyle-l" aria-hidden="true">View</span>${STYLES.map((v) => `<button type="button" data-style="${v}" aria-pressed="${st.style === v}">${v[0].toUpperCase() + v.slice(1)}</button>`).join("")}</div>`}
      ${resident || list.length < 2 && years < 2 ? "" : `<div class="seg jzoom" role="group" aria-label="Zoom">${["year", "quarter", "month"].map((z) => `<button type="button" data-zoom="${z}" aria-pressed="${z === "month"}">${z[0].toUpperCase() + z.slice(1)}</button>`).join("")}</div>`}
      <button type="button" class="btn ghost sm" data-act="all" aria-pressed="false">Show all</button>
      <button type="button" class="btn ghost sm" data-act="list" aria-pressed="false">List view</button>
      ${onExport && !resident ? `<button type="button" class="btn ghost sm" data-act="export">${svg("check", 16)} What ${esc(first)} has achieved (PDF)</button>` : ""}</div>
    <div class="milestone" role="status" hidden></div>
    ${goals()}<div class="jr-body"></div>
  </div>
  <div class="sheet" role="dialog" aria-modal="false" aria-labelledby="sheet-h" hidden></div>`;
  const root = el.querySelector(".jr"), body = el.querySelector(".jr-body"), sheet = el.querySelector(".sheet");
  const draw = () => {
    body.innerHTML = st.list ? listView() : st.zoom === "year" ? yearView() : st.zoom === "quarter" ? quarterView() : monthView();
    el.querySelectorAll("[data-zoom]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.zoom === st.zoom));
    el.querySelectorAll("[data-style]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.style === st.style));
    const strip = body.querySelector(".jtl.timeline"), mNow = strip?.querySelector(".jm.now"); // the sideways strip opens at the start of this month
    if (mNow) strip.scrollLeft += mNow.getBoundingClientRect().left - strip.getBoundingClientRect().left;
    el.querySelector('[data-act="all"]').hidden = st.zoom !== "month" || st.list || !st.plan || !monthsOf(weeksOf(st.plan), today).some((m) => m.when === "past");
  };

  // ---------- the card that slides up when a week is tapped ----------
  let lastFocus = null, openIdx = -1;
  const nav = (s) => `<div class="sheet-nav"><button class="btn ghost sm" data-act="prev"${s.g ? "" : " disabled"} aria-label="Previous week">‹ Previous</button><span class="muted">Week ${s.week} of ${s.plan.length} · plan ${s.plan.n}</span><button class="btn ghost sm" data-act="next"${s.g < all.length - 1 ? "" : " disabled"} aria-label="Next week">Next ›</button></div>`;
  const nextStatus = (text) => { const o = open$.find((x) => x.text === text); return !o ? "Picked up at a later session" : o.due ? (o.due < today ? `Overdue: was due ${nice(o.due)}` : `Open, due ${nice(o.due)}`) : "Open"; };
  const thumb = (p) => {
    const url = p.file ? `/api/proof-file?id=${encodeURIComponent(r.id)}&file=${encodeURIComponent(p.file)}` : `#/residents/${r.id}/files`;
    const meta = [["Resident", r.name], ["Uploaded", p.uploadedAt ? `${nice(p.uploadedAt)} by ${p.by}` : ""]]; // opens in the file viewer (viewer.js)
    return `<a class="thumb" href="${esc(url)}"${p.file ? ` data-viewer data-name="${esc(p.name)}" data-meta="${esc(JSON.stringify(meta))}"` : ""} title="${esc(p.name)}">${p.file && p.type?.startsWith("image/") ? `<img src="${esc(url)}" alt="" loading="lazy">` : `<span class="thumb-doc">${p.type === "application/pdf" || /\.pdf$/i.test(p.name) ? "PDF" : "File"}</span>`}<span class="thumb-name">${esc(p.name)}</span></a>`;
  };
  const open = (g) => {
    const s = all[g];
    if (sheet.hidden) lastFocus = document.activeElement; // moving between weeks in the card keeps where focus goes back to
    openIdx = g;
    const inStop = (d) => d >= s.from && d <= s.to, here$ = sess.filter((x) => inStop(x.date)), proofs = r.proofs.filter((p) => !p.staff && inStop((p.uploadedAt ?? p.date ?? "").slice(0, 10)));
    const rings = s.state === "upcoming" ? "" : risks.filter((k) => linked(s, k)).map((k) => { const a = scoreAt(hist, k.name, iso(Date.parse(s.from) - DAY)) ?? scoreAt(hist, k.name, s.from), b = scoreAt(hist, k.name, s.to < today ? s.to : today); return a == null || b == null ? "" : ring({ name: k.name, short: shortName(k.name), start: journeyOf(a), now: journeyOf(b) }, 48); }).join("");
    const acts = s.plan.current ? stopActions(r, s) : s.notes.length ? stopActions(r, s).slice(0, 1) : [];
    sheet.innerHTML = `<div class="sheet-in"><div class="row between"><div><div class="label">Week ${s.week} · ${esc(nice(s.from))} to ${esc(nice(s.to))}${s.plan.current ? "" : ` · plan ${s.plan.n}`}</div><h2 id="sheet-h" tabindex="-1">${esc(s.title)}</h2></div><button class="btn ghost sm" data-act="close" aria-label="Close">✕</button></div>
      <div><b>${resident ? "What we are working towards" : "Planned outcome"}:</b> ${esc(s.outcome)}</div>
      ${s.checkIns?.length ? `<div><b>Quick check-in:</b> ${esc(s.checkIns.join(", "))}</div>` : ""}
      ${s.swap && !resident ? `<div class="muted">Changed from ${esc(s.swap.from)} by ${esc(s.swap.by)}${s.swap.via === "assistant" ? " (suggested by the AI)" : ""} on ${esc(nice(s.swap.date))}: ${esc(s.swap.reason)}</div>${(() => { const v = r.roadmap?.versions?.[s.swap.version - 2]; return v && s.plan.current ? `<details><summary>Plan version ${v.version}, before this change</summary><ul class="plain">${v.weeks.map((w) => `<li>Week ${w.week}: ${esc(w.title)}</li>`).join("")}</ul></details>` : ""; })()}` : ""}
      <div class="pill ${s.state === "done" ? "GREEN" : s.state === "overdue" && !resident && s.plan.current ? "AMBER" : "soft"}">${esc(resident ? RESIDENT_WORDS[s.state] : s.plan.current || s.state !== "overdue" ? STATE_WORDS[s.state] : "No session that week")}</div>
      ${resident ? `${s.words.length ? `<div class="label">Your words</div>${s.words.map((w) => `<blockquote>${esc(w)}</blockquote>`).join("")}` : ""}` : `
      ${here$.length ? `<div class="label">Sessions</div>${here$.map((x) => `<a class="sess-line" href="#/visit/${r.id}/${x.id}"><b>${esc(nice(x.date))}</b> · ${esc(x.worker)} · ${esc(x.type)}<span class="muted clamp">${esc(x.text)}</span></a>`).join("")}` : ""}
      ${s.words.length ? `<div class="label">${esc(first)}'s own words</div>${s.words.map((w) => `<blockquote>${esc(w)}</blockquote>`).join("")}` : ""}
      <div class="label">Proof</div>${proofs.length ? `<div class="thumbs">${proofs.map(thumb).join("")}</div>` : s.proofs.length ? `<div>${s.proofs.map(esc).join("<br>")}</div>` : `<span class="warn-text">No proof yet. Proof to save: ${esc(s.proof)}</span>`}
      ${s.next ? `<div class="label">Next step</div><div>${esc(s.next)} <span class="pill soft">${esc(nextStatus(s.next))}</span></div>` : ""}
      ${rings ? `<div class="label">Ratings: start of the week → end</div><div class="jg-rings">${rings}</div>` : ""}
      ${acts.length ? `<div class="actions">${acts.map((a) => `<a class="btn${a.primary ? "" : " ghost"}${a.label === EDIT_LABEL ? " wide" : ""}" href="${esc(a.href)}">${esc(a.label)}</a>`).join("")}</div>` : ""}`}
      ${nav(s)}</div>`;
    sheet.hidden = false;
    requestAnimationFrame(() => sheet.classList.add("open"));
    sheet.querySelector("#sheet-h").focus();
  };
  const close = () => { sheet.classList.remove("open"); setTimeout(() => (sheet.hidden = true), calm() ? 0 : 250); lastFocus?.focus(); };

  // Jump to now: this plan's month view, this week in the middle and focused.
  const toNow = () => {
    Object.assign(st, { zoom: "month", plan: cur ?? list.at(-1), list: false, year: Math.ceil((qNow?.q ?? 1) / 4) });
    el.querySelector('[data-act="list"]').setAttribute("aria-pressed", false);
    draw();
    const t = body.querySelector(".jt.now .jt-main") ?? [...body.querySelectorAll(".jt-main")].at(-1);
    t?.scrollIntoView({ block: "center", behavior: calm() ? "auto" : "smooth" });
    t?.focus({ preventScroll: true });
  };
  el.addEventListener("click", (e) => {
    const t = e.target.closest("button,[data-g]");
    if (!t || !el.contains(t)) return;
    const d = t.dataset, act = d.act;
    if (d.g !== undefined) return open(+d.g);
    if (act === "close") return close();
    if (e.target === sheet) return close(); // tapping the dim backdrop around the card (laptop) closes it
    if (act === "prev" || act === "next") return open(openIdx + (act === "next" ? 1 : -1));
    if (act === "now") return toNow();
    if (act === "export") return onExport();
    if (act === "list") { st.list = t.getAttribute("aria-pressed") !== "true"; t.setAttribute("aria-pressed", st.list); return draw(); }
    if (act === "all") { st.showAll = t.getAttribute("aria-pressed") !== "true"; t.setAttribute("aria-pressed", st.showAll); return draw(); }
    if (act === "earlier") { st.earlier = !st.earlier; draw(); return body.querySelector('[data-act="earlier"]').focus(); }
    if (d.style) { st.style = d.style; setRoadmapStyle(localStorage, d.style); st.list = false; el.querySelector('[data-act="list"]').setAttribute("aria-pressed", false); return draw(); }
    if (d.zoom) { st.zoom = d.zoom; st.list = false; el.querySelector('[data-act="list"]').setAttribute("aria-pressed", false); return draw(); }
    if (d.year) { st.year = +d.year; draw(); return body.querySelector(`[data-year="${d.year}"]`).focus(); }
    if (d.q) { st.zoom = "quarter"; draw(); return body.querySelector(`[aria-label="Quarter ${d.q}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" }); }
    if (d.open || d.close) { const k = d.open ?? d.close; st.opened[d.open ? "add" : "delete"](k); draw(); return body.querySelector(d.open ? `[aria-label^="Month ${k.split("-")[1]}"] .jt-main` : `[data-open="${k}"]`)?.focus(); }
    if (d.plan) {
      st.plan = list.find((p) => p.n === +d.plan); st.zoom = "month"; st.earlier = false;
      if (d.month) st.opened.add(`${d.plan}-${d.month}`);
      draw();
      const f = body.querySelector(d.month ? `[aria-label="Month ${d.month}"] .jt-main` : ".jt-main");
      f?.scrollIntoView({ block: "nearest" }); f?.focus({ preventScroll: true });
    }
  });
  el.addEventListener("keydown", (e) => { if (e.key === "Escape" && !sheet.hidden) close(); });
  // Swipe the card left or right for the next or previous week.
  let swipe = null;
  sheet.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") swipe = { x: e.clientX, y: e.clientY }; });
  sheet.addEventListener("pointerup", (e) => {
    if (!swipe) return;
    const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
    swipe = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) { const j = openIdx + (dx < 0 ? 1 : -1); if (j >= 0 && j < all.length) open(j); }
  });
  sheet.addEventListener("pointercancel", () => (swipe = null));

  // Animations (not with reduced motion): the line draws in, tiles appear one after another, this week pulses. Only on first show.
  if (!calm()) { root.classList.add("animate"); setTimeout(() => root.classList.remove("animate"), 2500); }
  draw();
  if (cur && !resident) requestAnimationFrame(() => body.querySelector(".jt.now")?.scrollIntoView({ block: "nearest", inline: "center" }));

  // A newly reached week since the last visit gets a banner, and its tile a short glow.
  const curWeeks = cur ? weeksOf(cur) : [], reached = curWeeks.filter((s) => s.state === "done" || s.state === "talk").length;
  const seenKey = `journey-seen-${r.id}`, seen = localStorage.getItem(seenKey); // null on the first visit: no banner then
  localStorage.setItem(seenKey, reached);
  if (!resident && seen !== null && Number(seen) < reached) {
    const s = curWeeks.filter((x) => x.state === "done" || x.state === "talk").at(-1), banner = el.querySelector(".milestone");
    banner.textContent = `Milestone reached: ${s.title}`;
    banner.hidden = false;
    setTimeout(() => (banner.hidden = true), 6000);
    if (!calm()) body.querySelector(`[data-g="${s.g}"]`)?.closest(".jt")?.classList.add("just");
    onMilestone?.(s);
  }
}

// 1-10 journey scale per need (10 = self-reliant), start vs now. Risk scores are turned round: journey = 11 - risk.
const STEPS = [[2, "Stuck"], [4, "Accepting help"], [6, "Taking part"], [8, "Learning to do it"], [10, "Self-reliant"]];
const stepWord = (j) => STEPS.find(([max]) => j <= max)[1];
export function journeyScale(r) {
  const start = r.baseline ?? r.risks, planStart = (r.plans ?? []).length && r.roadmap?.risks; // only worth showing once there is more than one plan
  return `<div class="card"><h2>Journey scale</h2><div class="muted">Each need from 1 (stuck) to 10 (self-reliant), across the whole stay. Hollow marker: at move-in. Filled: now.${planStart ? " The small line under each need compares the start of this plan with now." : ""}</div>
    ${[...r.risks].sort((a, b) => b.score - a.score).map((k) => {
      const was = start.find((s) => s.name === k.name), now = 11 - k.score, then = was ? 11 - was.score : now, d = now - then;
      return `<div class="scale-row"><div class="row between"><span>${esc(k.name)}</span><span class="muted">${d > 0 ? `<b class="good">↑ ${d}</b>` : d < 0 ? `<b class="warn-text">↓ ${-d}</b>` : "→ same"} · ${esc(stepWord(now))} (${now}/10)</span></div>
        <div class="scale" role="img" aria-label="${esc(k.name)}: ${then} at move-in, ${now} now, out of 10"><div class="scale-fill" style="width:${now * 10}%"></div><span class="mk then" style="left:${then * 10}%"></span><span class="mk now" style="left:${now * 10}%"></span></div>
        ${(() => { const p = planStart && planStart.find((x) => x.name === k.name); if (!p) return ""; const ps = 11 - p.score, pd = now - ps; return `<div class="plan-scale muted">This plan: ${ps} → ${now} ${pd > 0 ? `<b class="good">↑ ${pd}</b>` : pd < 0 ? `<b class="warn-text">↓ ${-pd}</b>` : "(same)"}</div>`; })()}</div>`;
    }).join("")}</div>`;
}
