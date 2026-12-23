// Manager oversight: one list of everything that needs a manager's eye across the team, sorted by urgency,
// each item linking straight into the right part of the tenant's file, plus one card per support worker.
import { alerts, sinceContact, workerStats, contactLate, contactUrgent, signedOnTime, hoursMins, SESSION_RULES } from "./timeline.js";
import { actionState } from "./todo.js";
import { ago } from "./drafts.js";
import { progressFlags } from "./outcomes.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const LEVELS = [
  { key: "urgent", label: "Urgent", pill: "RED" },
  { key: "today", label: "Today", pill: "AMBER" },
  { key: "week", label: "This week", pill: "soft" },
];
const ALERT = {
  "Action overdue": { level: 1, tab: "actions" },
  "Missed visits in a row": { level: 1, tab: "sessions" }, // 3 in a row, or any worry, is also an Urgent flag (POST /api/missed)
  "Risk not worked on": { level: 1, tab: "actions" },
  "Risk plan out of date": { level: 1, tab: "actions" }, // High
  "Likely copied or recycled outcome": { level: 1 },
  "Proof missing": { level: 2 },
  "Review due": { level: 2, tab: "" },
};

// Everything that needs attention for one resident. Pure, so it can be tested.
export function itemsFor(r, today) {
  const out = [], add = (level, kind, text, href) => out.push({ level, kind, text, href, r });
  const file = (tab = "") => `#/residents/${r.id}${tab ? `/${tab}` : ""}`;
  // Nobody to visit them: urgent, and one click opens the staff picker on the Residents page.
  if (!r.worker && !r.archived) add(0, "No key worker", r.workerWhy ? `${r.workerWhy}: pick someone` : "Pick a key worker", `#/residents?assign=${encodeURIComponent(r.id)}`);
  // The same flag on several notes is one item, with how many times and on which dates; it opens the latest note.
  // An AI safeguarding flag on a note not signed yet counts too: a worry must not wait for the signature.
  const open = (r.flags ?? []).filter((f) => f.status === "open" && f.type !== "tip" && (f.noteId !== "draft" || (f.type === "safeguarding" && f.source === "ai")));
  const dateOf = (f) => (r.notes ?? []).find((n) => n.id === f.noteId)?.date ?? f.at?.slice(0, 10) ?? "";
  for (const same of Object.values(Object.groupBy(open, (f) => `${f.type}|${f.reason ?? f.text ?? ""}`))) {
    const f = same.at(-1), dates = [...new Set(same.map(dateOf))].sort();
    add(f.type === "safeguarding" ? 0 : 2, f.type !== "safeguarding" ? "Compliance flag" : f.rule === "Incident" ? "Incident flag" : "Safeguarding flag",
      `${f.reason ?? f.text ?? ""}${same.length > 1 ? ` (${same.length} times: ${dates.join(", ")})` : ""}`, f.noteId === "draft" ? `#/check/${r.id}` : ["concern", "risk"].includes(f.noteId) ? file("actions") : `#/visit/${r.id}/${f.noteId}`); // a concern sent in the app is on no note: it is on To do
  }
  const tasks = actionState(r).filter((a) => a.source === "audit");
  if (r.audit?.rag === "RED" && !tasks.length) add(0, "RED audit: no tasks set", "Open the Actions tab and set the findings as tasks for the worker", file("actions"));
  for (const a of tasks) {
    if (a.status === "done") add(1, "Audit task to sign off", `${a.text}. Done by ${a.closedBy}: ${a.reason}`, file("actions"));
    else if (a.status === "open" && a.due && a.due < today) add(1, "Audit task overdue", `${a.text} (due ${a.due}, ${a.owner})`, file("actions"));
  }
  if (r.audit?.rag === "RED") add(0, "File audit RED", `${r.audit.total ?? "?"}/20${[r.audit.autoRed].flat().filter(Boolean).length ? `: ${[r.audit.autoRed].flat().filter(Boolean).join("; ")}` : ""}`, file("audit"));
  // Staff rule: any SD-9 risk scored 5 or more needs a full risk management plan.
  for (const k of (r.risks ?? []).filter((k) => k.score >= 5 && !k.plan)) add(0, "No risk plan", `${k.name} scored ${k.score}/10 with no risk management plan`, file("actions"));
  const since = sinceContact(r, today);
  if (contactLate(r, since)) add(contactUrgent(r, since) ? 0 : 1, "No contact", since == null ? "No contact recorded yet" : `Last contact ${since} days ago`, file("sessions"));
  const by = r.session?.worker && r.session.worker !== r.worker ? ` by ${r.session.worker}` : "";
  if (r.draft) add(1, "Note not signed", `Written${by} but not signed`, `#/check/${r.id}`);
  else if (r.session) add(1, "Note not signed", `Session${by} on ${r.session.date} not written up yet${r.typingSaved ? ` · draft saved ${ago(r.typingSaved.at)} by ${r.typingSaved.by}` : ""}`, `#/session/${r.id}`); // the session page brings the draft back
  const warned = alerts(r, today);
  for (const a of warned) {
    const k = ALERT[a.kind] ?? { level: 2 };
    add(k.level, a.kind, a.text, a.noteId ? `#/visit/${r.id}/${a.noteId}` : file(k.tab ?? "sessions"));
  }
  // Goals not worked on, and risks with no clear outcome (outcomes.js), one item each. Left out when "Risk not worked on" already says it.
  const said = new Set(warned.filter((a) => a.kind === "Risk not worked on").map((a) => a.risk));
  const goalFlags = r.archived ? [] : progressFlags(r, today);
  for (const [kind, name, tab] of [["quiet", "Goal not worked on", "actions"], ["noOutcome", "No clear outcome", "progress"]])
    for (const f of goalFlags) if (f.kind === kind && !said.has(f.on)) { said.add(f.on); add(2, name, f.text, file(tab)); }
  // Record requests: red when overdue, amber when due within 2 days, until submitted.
  for (const q of (r.requests ?? []).filter((q) => q.open))
    add(q.status === "overdue" ? 0 : q.status === "soon" ? 1 : 2, q.status === "overdue" ? "Records request overdue" : "Records requested",
      `${q.from === "Other" ? q.fromName : q.from} · due ${q.due} · ${q.ready} of ${q.wants.length} ready`, file("requests"));
  return out;
}

// Urgency for every alert list: 0 safeguarding, 1 overdue or late (or anything urgent), 2 due today, 3 the rest.
export const isSafeguarding = (x) => x.kind === "Safeguarding flag" || x.kind === "Incident flag";
export const urgency = (x) => (isSafeguarding(x) ? 0 : x.level === 0 || /overdue|late|No contact/i.test(x.kind) ? 1 : x.level === 1 ? 2 : 3);
const key = (x) => x.r.id ?? `w:${x.r.name}`;
// Sorted by urgency and grouped by resident: the resident with the most urgent item first, their items together.
export function byUrgency(items) {
  const best = {};
  for (const x of items) best[key(x)] = Math.min(best[key(x)] ?? 9, urgency(x));
  return [...items].sort((a, b) => best[key(a)] - best[key(b)] || a.r.name.localeCompare(b.r.name) || key(a).localeCompare(key(b)) || urgency(a) - urgency(b) || a.level - b.level);
}
// A resident has an open safeguarding concern (for the side list and the red strip).
export const hasSafeguarding = (r) => (r.flags ?? []).some((f) => f.status === "open" && f.type === "safeguarding" && f.noteId !== "draft");

const SHIELD = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>';
const pill = (x) => (isSafeguarding(x) ? `<span class="pill RED sg-pill">${SHIELD} Safeguarding</span>` : `<span class="pill ${LEVELS[x.level].pill}">${LEVELS[x.level].label}</span>`);
// One item as a row linking into the file. Used here and on the worker's Today page.
export const itemRow = (x) => `<a class="ov-row${isSafeguarding(x) ? " sg" : ""}" href="${x.href}" data-level="${x.level}" data-worker="${esc(x.r.worker)}" data-prop="${esc(x.r.property)}">
    ${pill(x)}
    <span class="ov-main"><span><b>${esc(x.r.name)}</b> · ${esc(x.kind)}</span><span class="muted">${esc(x.text)}</span></span>
    <span class="ov-who muted">${x.r.worker ? esc(x.r.worker) : "No key worker"}${x.r.workerOffList ? ` <span class="tag" title="This name is not on the Staff page">not on staff list</span>` : ""} · ${esc(x.r.property)}</span><span class="ov-go" aria-hidden="true">Open file →</span></a>`;
// A list of items, most urgent first, grouped by resident: the first 5 residents, then "Show all".
export const SHOW_FIRST = 5; // residents shown before "Show all"
export const NEEDS_NOW = 5; // items in the Dashboard's "Needs you now"
// The most urgent items themselves (not grouped by resident), so one resident cannot fill all 5.
export const needsNow = (items) => [...items].sort((a, b) => urgency(a) - urgency(b) || a.level - b.level || a.r.name.localeCompare(b.r.name)).slice(0, NEEDS_NOW);
// The Dashboard's "Needs you now": every item grouped by person, the person with the most urgent item first (safeguarding at the top).
// The page shows the first NEEDS_PEOPLE people and up to NEEDS_EACH things each; Show more opens the full list in Team oversight.
export const NEEDS_PEOPLE = 4;
export const NEEDS_EACH = 2;
export const needsGroups = (items) => [...Map.groupBy(byUrgency(items), key).values()];
// The word on each thing: Safeguarding, Urgent, Late, Today or This week (never colour alone).
export const needsWord = (x) => (isSafeguarding(x) ? "Safeguarding" : x.level === 0 ? "Urgent" : urgency(x) === 1 ? "Late" : LEVELS[x.level].label);
export function itemList(items, empty = "") {
  const by = new Map(); // a Map keeps the sorted order whatever the ids look like
  for (const x of byUrgency(items)) by.set(key(x), [...(by.get(key(x)) ?? []), x]);
  const groups = [...by.values()];
  if (!groups.length) return empty;
  const html = (g, i) => `<div class="ov-group" role="group" aria-label="${esc(g[0].r.name)}"${i >= SHOW_FIRST ? " data-more hidden" : ""}>${g.map(itemRow).join("")}</div>`;
  // The rest wait in a <template> (not drawn), so a 300-resident service does not lay out 1,800 rows; fillRest adds them when needed.
  return groups.slice(0, SHOW_FIRST).map(html).join("")
    + (groups.length > SHOW_FIRST ? `<template class="ov-rest">${groups.slice(SHOW_FIRST).map((g, i) => html(g, i + SHOW_FIRST)).join("")}</template><button type="button" class="btn quiet ov-all">Show all ${groups.length} people</button>` : "");
}
// Puts the waiting rows into the list (still hidden): before Show all or a filter looks at every row.
export const fillRest = (list) => list?.querySelectorAll("template.ov-rest").forEach((t) => t.replaceWith(t.content));
if (typeof document !== "undefined") document.addEventListener("click", (e) => {
  const b = e.target.closest(".ov-all");
  if (!b) return;
  const list = b.parentElement;
  fillRest(list);
  list.classList.add("all");
  list.querySelectorAll(".ov-group[data-more]").forEach((g) => (g.hidden = !g.querySelector(".ov-row:not([hidden])")));
  list.querySelector(".ov-group[data-more] a")?.focus();
  b.remove();
});
// The red strip at the top of a manager's Today and Dashboard: every open safeguarding concern, in words, with a shield.
export function sgStrip(items) {
  const sg = items.filter(isSafeguarding);
  if (!sg.length) return "";
  return `<section class="card sg-strip" aria-labelledby="sg-h"><h2 id="sg-h">${SHIELD} Safeguarding: ${sg.length === 1 ? "1 concern" : `${sg.length} concerns`} to act on</h2>
    ${sg.map((x) => `<a class="sg-line" href="${x.href}"><b>${esc(x.r.name)}</b> · ${esc(x.text)} <span class="ov-go">Open →</span></a>`).join("")}</section>`;
}

// Overdue actions on staff action plans (GET /api/staffplans lines), one item per worker, opening their worker audit.
export const planItems = (plans = {}) => Object.entries(plans).filter(([, p]) => p.overdue).map(([w, p]) => ({ level: 1, kind: "Action plan overdue", r: { name: w, worker: w, property: "" },
  text: `${p.overdue} of ${p.total} action${p.total === 1 ? "" : "s"} past due: ${p.overdueActions.map((a) => `${a.text} (due ${a.due})`).join("; ")}`, href: `#/worker/${encodeURIComponent(w)}` }));

export function oversight(residents, today, role, plans = {}) {
  if (!["manager", "admin", "auditor"].includes(role)) return ""; // the managing agent gets figures, not a to-do list into files they cannot open
  const items = byUrgency([...residents.flatMap((r) => itemsFor(r, today)), ...planItems(plans)]);
  const workers = workerStats(residents, today);
  // Sessions signed within the session and write-up time (Settings), last 4 weeks. Only notes with a start time count.
  const signing = signedOnTime(residents.flatMap((r) => r.notes ?? []), today), within = hoursMins(SESSION_RULES.signWithinMins), often = signing.filter((x) => x.often);
  const signOf = (name) => signing.find((x) => x.worker === name);
  const props = [...new Set(residents.map((r) => r.property))].sort();
  const opt = (v, label = v) => `<option value="${esc(v)}">${esc(label)}</option>`;
  const card = (w) => {
    const mine = items.filter((x) => x.r.worker === w.worker), urgent = mine.filter((x) => !x.level).length;
    return `<div class="card ov-staff"><div class="row between"><b>${esc(w.worker)}</b>${urgent ? `<span class="pill RED">${urgent} urgent</span>` : mine.length ? `<span class="pill AMBER">${mine.length} to check</span>` : `<span class="pill GREEN">All clear</span>`}</div>
      <dl class="ov-figs"><div><dt>Residents</dt><dd>${w.residents}</dd></div><div><dt>Contacts</dt><dd title="Contacts done against the expected contacts since move-in">${w.done} of ${w.expected}</dd></div>
      <div><dt>With proof</dt><dd>${w.done ? Math.round((w.withProof / w.done) * 100) : 0}%</dd></div><div><dt>Overdue actions</dt><dd>${w.overdue ? `<b class="bad">${w.overdue}</b>` : 0}</dd></div>
      <div><dt>Not seen 7+ days</dt><dd>${w.noContact.length ? `<b class="bad">${w.noContact.length}</b>` : 0}</dd></div>
      <div><dt>Signed within ${within}</dt><dd title="Sessions in the last 4 weeks signed within ${within} of the start">${signOf(w.worker) ? `${signOf(w.worker).often ? `<b class="bad">${signOf(w.worker).pct}%</b>` : `${signOf(w.worker).pct}%`} <span class="muted">of ${signOf(w.worker).total}</span>` : "–"}</dd></div></dl>
      <div class="row"><button class="link-btn" data-show="${esc(w.worker)}">Show their items (${mine.length})</button><a href="#/worker/${encodeURIComponent(w.worker)}">Worker audit</a></div></div>`;
  };
  const count = (lvl) => items.filter((x) => x.level === lvl).length;
  return `<section class="ov" aria-labelledby="ov-h"><div class="card"><div class="row between"><h2 id="ov-h">Needs your attention <span class="count">${items.length}</span></h2>
      <div class="row"><a href="#/dayaudit">Today's audit</a><a href="#/workers">All workers</a><a href="#/digest">Due this week</a>${["manager", "auditor", "admin"].includes(role) ? '<a href="#/ailog">AI activity log</a>' : ""}${["auditor", "admin"].includes(role) ? '<a href="#/accesslog">File access log</a>' : ""}</div></div>
    <div class="muted">Every open issue across the team. Safeguarding first, then anything late, then what is due today. Open one to go straight to that part of the tenant's file.</div>
    <div class="ov-filters"><div class="chips" role="group" aria-label="Urgency">${LEVELS.map((l, i) => `<button class="chip" data-lvl="${i}" aria-pressed="true">${l.label} <b>${count(i)}</b></button>`).join("")}</div>
      <label>Worker <select data-f="worker"><option value="">Everyone</option>${workers.map((w) => opt(w.worker)).join("")}</select></label>
      <label>Property <select data-f="prop"><option value="">All</option>${props.map((p) => opt(p)).join("")}</select></label></div>
    <div class="ov-list">${itemList(items, `<div class="banner GREEN">No one needs attention. Nice work ✓</div>`)}</div>
    <div class="muted ov-none" hidden>Nothing matches these filters.</div></div>
    <div class="card ov-sign"><h2>Sessions signed within ${within}</h2><div class="muted">Last 4 weeks, from Start the visit to signing. Only shown: nothing is blocked. Older notes with no start time are not counted.</div>
      ${signing.length ? `<ul class="brief">${signing.map((x) => `<li><b>${esc(x.worker)}</b>: ${x.pct}% (${x.onTime} of ${x.total})${x.often ? ` <span class="pill AMBER">Often over</span>` : ""}</li>`).join("")}</ul>${often.length ? `<div>Often over ${within}: ${often.map((x) => esc(x.worker)).join(", ")}.</div>` : ""}` : `<div class="muted">No signed sessions with a start time in the last 4 weeks.</div>`}</div>
    <h2>Support staff</h2><div class="ov-cards">${workers.map(card).join("")}</div></section>`;
}

export function wireOversight(root) {
  const box = root.querySelector(".ov");
  if (!box) return;
  const f = { worker: "", prop: "", lvl: new Set([0, 1, 2]) };
  const apply = () => {
    fillRest(box.querySelector(".ov-list"));
    let shown = 0;
    for (const el of box.querySelectorAll(".ov-row")) {
      const ok = f.lvl.has(+el.dataset.level) && (!f.worker || el.dataset.worker === f.worker) && (!f.prop || el.dataset.prop === f.prop);
      el.hidden = !ok; shown += ok;
    }
    const list = box.querySelector(".ov-list"), filtered = f.worker || f.prop || f.lvl.size < 3;
    for (const g of box.querySelectorAll(".ov-group")) g.hidden = (g.hasAttribute("data-more") && !filtered && !list.classList.contains("all")) || !g.querySelector(".ov-row:not([hidden])");
    const more = box.querySelector(".ov-all"); if (more) more.hidden = !!filtered;
    box.querySelector(".ov-none").hidden = !!shown || !box.querySelector(".ov-row");
  };
  box.querySelectorAll("[data-lvl]").forEach((b) => (b.onclick = () => {
    const on = b.getAttribute("aria-pressed") !== "true";
    b.setAttribute("aria-pressed", on);
    on ? f.lvl.add(+b.dataset.lvl) : f.lvl.delete(+b.dataset.lvl);
    apply();
  }));
  box.querySelectorAll("select[data-f]").forEach((s) => (s.onchange = () => { f[s.dataset.f] = s.value; apply(); }));
  box.querySelectorAll("[data-show]").forEach((b) => (b.onclick = () => {
    const s = box.querySelector('select[data-f="worker"]');
    s.value = f.worker = b.dataset.show;
    apply();
    box.querySelector("#ov-h").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }));
}
