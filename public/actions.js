import { downloadHtmlPdf, downloadHtmlCsv, downloadPdf, htmlToBlocks, makePdf, canPrint } from "/pdfwrite.js";
import { councilReport, councilDocs, visitsCsv } from "/councilreport.js";
import { wholeFile, wholeCsv, wholePdfBlocks, sectionsFor, coveredTo } from "/wholefile.js";
import { sheetBlocks, sourceLabel } from "/material.js";
import { current } from "/materialstore.js";
// Resident page: header (Start session, Get ready, Profile), the collapsible journey map, the Sessions list by month,
// and the Actions tab: one to-do list for the resident, each item dealt with in one or two taps.
// Signed notes are never edited: fixes are LATE ENTRIES or new records, with who and when.
import { icon, user, avatar, photoUrl, canAdd } from "/shell.js";
import { folderName, staffFiles, noStaffFiles, STAFF_LABEL } from "/filemeta.js";
import { makeZip } from "/zipwrite.js";
import { agreeBlocks } from "/agreeview.js";
import { renderJourney, stopsFor, achievements } from "/journey.js";
import { sessions, writtenLabel, signedLine, onTime } from "/timeline.js";
import { triedWords, missedLine } from "/attempt.js";
import { proofForm, proofWire } from "/files.js";
import { openViewer } from "/viewer.js";
import { worryCard } from "/worrycard.js";
import { post } from "/aiui.js";
import { todoList, actionState, dueFor } from "/todo.js";
import { summary, sessionsText, sessionsCsv, pick, nameFor, sessionsSheet, risksSheet, riskRows, RISK_COLUMNS } from "/exportlog.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const nice = (d) => new Date(d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const short = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const isoToday = () => new Date().toISOString().slice(0, 10);
const initials = (n) => n.split(" ").map((p) => p[0]).join("").slice(0, 2);
const first = (r) => r.name.split(" ")[0];

// ---------- Header: one main button (Get ready, Start session, Carry on or Build plan); everything else in the ⋯ menu ----------
// main: { href, label, icon } or null. items: [{ href } or { id }, label, icon]; ids are wired by the page.
// kicker: the small line over the name; props: the key facts under it (HTML). The redesign's hero (redesign/people.css).
export const headHtml = (r, meta, main, items, { kicker = "", props = "" } = {}) => `<div class="rp-head pp-hero">
  <div class="pp-cover" aria-hidden="true"></div><a class="pp-back" href="#/residents" aria-label="Back to People">${icon("back", 22)}</a>
  <div class="rp-who"><span class="pp-portrait">${avatar(r, "xxl")}</span><div class="pp-hname">${kicker ? `<p class="pp-kicker">${esc(kicker)}</p>` : ""}<h1>${esc(r.name)}</h1></div></div>
  ${props ? `<div class="pp-props">${props}</div>` : ""}<div class="row wrap pp-meta">${meta}</div>
  <div class="rp-actions">
    ${main ? `<a class="btn rp-start" href="${esc(main.href)}">${icon(main.icon, 20)} ${esc(main.label)}</a>` : ""}
    <details class="row-menu rp-more"><summary class="btn ghost" aria-label="More actions for ${esc(r.name)}">${icon("more", 20)}<span class="rp-more-l">More</span></summary>
      <div class="menu">${items.map((x) => x.href
        ? `<a href="${esc(x.href)}"${x.cls ? ` class="${esc(x.cls)}"` : ""}>${icon(x.icon, 18)}<span>${esc(x.label)}</span></a>`
        : `<button type="button" id="${esc(x.id)}">${icon(x.icon, 18)}<span>${esc(x.label)}</span></button>`).join("")}</div></details>
  </div></div>`;

const panelShown = () => document.body.classList.contains("panel-open") || document.body.classList.contains("sheet-open");
export function wireHead(root) {
  const menu = root.querySelector(".rp-more"), close = () => menu.removeAttribute("open");
  // Closes after a choice, on Escape (focus back on ⋯), and on a click anywhere else.
  menu.querySelector(".menu").addEventListener("click", (e) => e.target.closest("a,button") && close());
  menu.addEventListener("keydown", (e) => { if (e.key === "Escape" && menu.open) { close(); menu.querySelector("summary").focus(); } });
  const outside = (e) => { if (!menu.isConnected) return document.removeEventListener("click", outside); if (!menu.contains(e.target)) close(); };
  document.addEventListener("click", outside);
  menu.addEventListener("toggle", () => menu.open && menu.querySelector(".menu a, .menu button")?.focus());
  const b = root.querySelector("#rp-profile");
  if (!b) return;
  b.querySelector("span").textContent = panelShown() ? "Hide profile details" : "Profile details";
  b.onclick = () => {
    if (panelShown()) { localStorage.setItem("panel", "closed"); document.body.classList.remove("panel-open", "sheet-open"); return; }
    localStorage.setItem("panel", "open");
    document.body.classList.add(matchMedia("(min-width: 1280px)").matches ? "panel-open" : "sheet-open");
    document.querySelector("#panel-close")?.focus();
  };
  new MutationObserver(() => (b.querySelector("span").textContent = panelShown() ? "Hide profile details" : "Profile details")).observe(document.body, { attributes: true, attributeFilter: ["class"] });
}

// ---------- Journey map: full, or a slim strip. Remembered for each user. ----------
const mapKey = () => `mapCollapsed:${user().name}`;
// "Plan · week 11 of 12 · next stop: …": on the Overview and over the map.
export function planLine(r) {
  const stops = stopsFor(r), today = isoToday(), i = stops.findIndex((s) => today <= s.to), now = stops[i === -1 ? stops.length - 1 : Math.max(0, i)];
  const next = stops.find((s) => ["current", "overdue", "upcoming"].includes(s.state));
  return `Plan · week ${now?.week ?? 1} of ${stops.length} · ${next ? `next stop: ${next.title}` : "every stop reached"}`;
}
export const mapHtml = (r, details) => `<section class="map-top" aria-label="Journey map"><div id="map-slot"></div>${details}</section>`;
export function wireMap(root, r) {
  const slot = root.querySelector("#map-slot"), details = root.querySelector(".progress-more");
  const summary = planLine(r);
  const draw = () => {
    const closed = localStorage.getItem(mapKey()) === "1";
    slot.innerHTML = closed
      ? `<button type="button" class="rp-strip" aria-expanded="false">${icon("map", 20)}<span>${esc(summary)}</span><span class="rp-strip-act">Show map ${icon("chevron", 18)}</span></button>`
      : `<div class="row between rp-map-bar"><span class="muted">${esc(summary)}</span><button type="button" class="btn ghost sm rp-collapse" aria-expanded="true">Hide map</button></div><div id="journey"></div>`;
    if (details) details.hidden = closed;
    slot.querySelector("button").onclick = () => { localStorage.setItem(mapKey(), closed ? "0" : "1"); draw(); slot.querySelector("button").focus(); };
    if (!closed) renderJourney(slot.querySelector("#journey"), r, { onExport: () => exportAchievements(r) });
  };
  draw();
}

// ---------- Sessions: grouped by month, easy to scan; gaps in contact stand out ----------
const TYPE_ICON = { "Face to face": "person", Phone: "phone", Video: "video", Other: "info", Missed: "close" };
const OUT_PILL = { "Outcome achieved": "GREEN", "In progress": "soft", "Talk only": "AMBER", Logged: "soft", Missed: "RED" };
const month = (d) => new Date(d).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
const row = (r, s) => s.swap
  ? `<div class="gap-row swap-row" role="note">${icon("map", 20)}<span class="grow"><b>Week ${s.swap.week} focus changed: ${esc(s.swap.from)} → ${esc(s.swap.to)}</b><span class="muted"> · ${esc(short(s.date))} · ${esc(s.swap.by)}${s.swap.via === "assistant" ? " (suggested by the AI)" : ""} · ${esc(s.swap.reason)} · ${esc(s.swap.from)} moved to week ${s.swap.movedTo}${s.swap.checkIns?.length ? ` · check-in kept on ${esc(s.swap.checkIns.join(" and "))}` : ""}</span>
    ${s.swap.version && s.before.length ? `<details><summary>Plan version ${s.swap.version - 1}, before this change</summary><ul class="plain">${s.before.map((w) => `<li>Week ${w.week}: ${esc(w.title)}</li>`).join("")}</ul></details>` : ""}</span></div>`
  : s.gap
  ? `<div class="gap-row${s.open ? " open" : ""}" role="note">${icon("warn", 20)}<span><b>No contact for ${s.gap} days</b><span class="muted"> · ${esc(short(s.from))} to ${esc(short(s.to))}${s.open ? " · still open" : ""}</span></span></div>`
  : `<div class="sess-item" data-sid="${esc(s.id)}"><a class="sess-row" href="#/visit/${r.id}/${s.id}">
    <span class="sr-date"><b>${new Date(s.date).getDate()}</b><span>${new Date(s.date).toLocaleDateString("en-GB", { weekday: "short" })}</span></span>
    <span class="sr-type" title="${esc(s.type)}">${icon(TYPE_ICON[s.type] ?? "person", 20)}<span class="sr">${esc(s.type)}</span></span>
    <span class="sr-main"><b>${esc(s.title)}</b><span class="muted">${esc(s.supportType)} · ${esc(s.mode)} · ${esc(s.worker)}${s.risk ? ` · ${esc(s.risk)}` : ""}</span>${s.attempt ? `<span class="muted">${s.attempt.kind ? esc(missedLine(s.attempt)) : `Arrived ${esc(s.attempt.arrived)}. Tried: ${esc(triedWords(s.attempt))}`}${s.attempt.worried ? ". <b>Worried</b>" : ""}</span>` : ""}</span>
    <span class="sr-tags">${s.source ? `<span class="pill soft" title="Imported from RoomMatch">Imported</span>` : ""}${s.lateEntry ? `<span class="pill AMBER">Late entry</span>` : s.late ? `<span class="pill AMBER">${writtenLabel(s.writtenAfter)}</span>` : ""}${s.lateEntries.length ? `<span class="pill soft">Late entry</span>` : ""}${s.worker && s.worker !== r.worker ? `<span class="pill soft">Session by ${esc(s.worker)}</span>` : ""}${signedLine(s) ? `<span class="pill ${onTime(s) ? "soft" : "AMBER"}">${esc(signedLine(s))}</span>` : ""}
      ${s.kind === "housing" ? `<span class="pill AMBER">Housing management</span>` : ""}${s.kind !== "support" ? "" : s.hasProof ? `<span class="sr-proof ok" title="Proof on file">${icon("clip", 18)}<span class="sr">Proof on file</span></span>` : `<span class="sr-proof" title="No proof yet">${icon("clip", 18)}<span class="sr">No proof yet</span></span>`}
      <span class="pill ${OUT_PILL[s.outcome]}">${esc(s.outcome)}</span></span></a>
    <details class="row-menu"><summary aria-label="More for the session on ${esc(short(s.date))}">${icon("more", 20)}</summary><div class="menu">${expButtons()}</div></details><div class="sum-slot"></div></div>`;
export function sessionList(r, rows) {
  if (!rows.length) return `<div class="card empty"><div class="muted">No sessions match.</div></div>`;
  const groups = [];
  for (const s of rows) { const m = month(s.gap ? s.to : s.date); if (groups.at(-1)?.m !== m) groups.push({ m, list: [] }); groups.at(-1).list.push(s); }
  return groups.map((g) => `<section class="sess-month" aria-label="${esc(g.m)}"><h3>${esc(g.m)} <span class="count">${g.list.filter((s) => !s.gap && !s.swap).length}</span></h3>
    <div class="sess-rows">${g.list.map((s) => row(r, s)).join("")}</div></section>`).join("");
}

// ---------- Actions tab ----------
export const todoCount = (r) => todoList(r, isoToday()).count;
const GROUPS = {
  signoff: ["Audit tasks waiting for sign-off", "The worker says these are done. Check what they did, then sign off or send back."],
  areas: ["Needs an action", "Each risk on the risk assessment and each support plan goal needs an open action and a session at least every 2 weeks."],
  actions: ["Open actions", "Agreed in sessions or added here. Done and dropped items stay on record."],
  audit: ["From the latest audit", "Findings, the notes action plan and actions. Fix notes with a LATE ENTRY; never edit the original."],
  talk: ["Talk-only notes: add proof", "These sessions count as talk only until proof is saved."],
  flags: ["Flags on notes", "Open flags on signed notes."],
};
const canFlag = () => ["worker", "manager", "auditor", "admin"].includes(user().role);
const canManage = () => ["manager", "admin", "auditor"].includes(user().role);

export function todoView(el, r, reload) {
  const today = isoToday(), { groups, count } = todoList(r, today), items = new Map();
  const sess = [...sessions(r)].reverse();
  const btn = (act, label, ghost = true, ic = "") => `<button type="button" class="btn sm${ghost ? " ghost" : ""}" data-act="${act}">${ic ? icon(ic, 18) : ""}${label}</button>`;
  // Audit tasks that point to a note: a link to it, and whether a late entry was added after the task was set.
  const noteLink = (x) => (x.noteId && !["draft", "concern", "risk"].includes(x.noteId) ? `<a href="#/visit/${r.id}/${esc(x.noteId)}">open note</a>` : "");
  const lateSince = (x) => {
    const s = x.noteId && sess.find((n) => n.id === x.noteId);
    if (!s) return "";
    const n = s.lateEntries.filter((l) => (l.createdAt ?? l.date) >= (l.createdAt ? x.at : x.at.slice(0, 10))).length;
    return n ? `<span class="pill GREEN">${n} late entr${n === 1 ? "y" : "ies"} added since the task was set</span>` : `<span class="pill AMBER">No late entry on that note since the task was set</span>`;
  };
  const item = (g, x) => {
    items.set(x.ref || x.id, { ...x, g });
    const meta = {
      areas: x.kind === "risk" ? (x.noPlan ? `<b class="bad">No risk management plan</b>` : "Risk assessment") : "Support plan goal",
      signoff: [`Done by ${esc(x.closedBy)}, ${esc(short(x.closedAt))}: <b>${esc(x.reason)}</b>`, lateSince(x), noteLink(x)].filter(Boolean).join(" · "),
      actions: [x.source === "audit" ? `<span class="pill AMBER">Audit task</span>` : "", x.overdue ? `<span class="pill RED">Overdue</span>` : "", x.source === "audit" ? `For ${esc(x.owner)} · set by ${esc(x.by)}${x.message ? ` · “${esc(x.message)}”` : ""}${x.history?.some((h) => h.status === "open") ? ` · <b class="warn-text">Sent back: ${esc(x.history.findLast((h) => h.status === "open").reason)}</b>` : ""}` : "", x.due ? `Due ${esc(nice(x.due))}` : "No due date", x.carried ? `agreed in the session on ${esc(nice(x.from))}` : `${esc(x.owner)} · added by ${esc(x.by)}, ${esc(short(x.at))}`, x.source === "audit" ? noteLink(x) : "", x.chat ? `<a href="#/chats/${esc(x.chat)}?m=${esc(x.msg)}">set in chat</a>` : ""].filter(Boolean).join(" · "),
      audit: [x.severity ? `<span class="pill ${{ Critical: "RED", High: "AMBER" }[x.severity] ?? "soft"}">${esc(x.severity)}</span>` : "", esc(x.kind), x.due ? `due ${esc(nice(x.due))}` : "", x.overdue ? `<span class="pill RED">Overdue</span>` : "", x.detail ? `<span class="muted">${esc(x.detail)}</span>` : "", noteLink(x)].filter(Boolean).join(" · "),
      talk: `Session ${esc(nice(x.date))} · <a href="#/visit/${r.id}/${x.noteId}">open note</a>`,
      flags: [esc(x.type), esc(x.reason ?? ""), noteLink(x)].filter(Boolean).join(" · "),
    }[g];
    const acts = {
      areas: btn("add", "Add action", false, "add") + (x.kind === "risk" ? btn("plan", "Add risk plan") : ""),
      signoff: !canManage() ? `<span class="muted">Waiting for a manager</span>` : [x.owner, x.closedBy].includes(user().name) ? btn("sendback", "Send back") + `<span class="muted">Your own work: someone else signs it off</span>` : btn("signoff", "Sign off", false, "check") + btn("sendback", "Send back"),
      actions: (x.source === "audit" ? btn("finish", "Mark done", false, "check") : btn("done", "Done", false, "check") + btn("drop", "Drop")),
      audit: (canManage() ? btn("task", "Set as task", false, "add") : btn("add", "Add action", false, "add")) + btn("late", "Late entry") + btn("done", "Done") + btn("drop", "Drop"),
      talk: btn("proof", "Add proof", false, "camera") + btn("late", "Late entry"),
      flags: btn("late", "Late entry", false, "note") + (x.type === "safeguarding" ? (["manager", "auditor", "admin"].includes(user().role) ? btn("close", "Close") : `<span class="muted">Waiting for a manager</span>`) : canFlag() ? btn("resolve", "Resolve") : ""),
    }[g];
    const title = g === "flags" ? (x.text ? `"${x.text}"` : "Flag on a note") : x.text;
    return `<li class="todo-item${x.overdue ? " overdue" : ""}" data-key="${esc(x.ref || x.id)}"><div class="todo-main"><b>${esc(title)}</b><div class="todo-meta">${meta}</div></div>
      <div class="todo-acts">${acts}</div><div class="todo-form" hidden></div></li>`;
  };
  const done = actionState(r).filter((a) => a.status !== "open" && !(a.source === "audit" && a.status === "done")).slice(-5).reverse();
  el.innerHTML = `<div class="row between"><h2>Actions <span class="count">${count}</span></h2><button type="button" class="btn sm" data-act="add-free">${icon("add", 18)}Add action</button></div>
    <div class="todo-form todo-free" hidden></div>
    ${count ? "" : `<div class="card empty"><div class="muted">Nothing to do for ${esc(first(r))} right now.</div></div>`}
    ${Object.entries(groups).filter(([, list]) => list.length).map(([g, list]) => `<section class="card todo-group" aria-labelledby="tg-${g}" data-guide="todo-${g}"><div><h3 id="tg-${g}">${GROUPS[g][0]} <span class="count">${list.length}</span></h3><div class="muted">${GROUPS[g][1]}${g === "audit" && canManage() ? ` <button type="button" class="btn sm" data-act="task-all">Set all as tasks for ${esc(r.worker)}</button>` : ""}</div></div>
      <ul class="todo-list">${list.map((x) => item(g, x)).join("")}</ul></section>`).join("")}
    ${done.length ? `<details class="card"><summary>Recently closed (${done.length})</summary><ul class="todo-list">${done.map((a) => `<li class="todo-item closed"><div class="todo-main"><b>${esc(a.text)}</b><div class="todo-meta"><span class="pill ${a.status === "dropped" ? "soft" : "GREEN"}">${{ done: "Done", "signed off": "Signed off", dropped: "Dropped" }[a.status]}</span> · ${esc(a.closedBy)}, ${esc(short(a.closedAt))}${a.reason ? ` · ${esc(a.reason)}` : ""}</div></div></li>`).join("")}</ul></details>` : ""}
    <div class="sr" role="status" id="todo-status"></div>`;

  const me = () => user().name;
  const noteOpts = (sel) => sess.map((s) => `<option value="${esc(s.id)}"${s.id === sel ? " selected" : ""}>${esc(short(s.date))}: ${esc(s.title)}</option>`).join("");
  const FORMS = {
    add: (x) => `<form class="todo-f"><div><label for="t-what">What needs doing</label><input id="t-what" required value="${esc(x?.g === "audit" ? x.text : "")}" placeholder="${x?.g === "areas" ? `e.g. Next step on ${esc(x.name)}` : "e.g. Call the council about rent"}"></div>
      <div class="grid"><div><label for="t-due">When</label><input id="t-due" type="date" value="${esc(x?.due ?? "")}"></div><div><label for="t-who">Who</label><input id="t-who" value="${esc(me())}"></div></div>`,
    task: (x) => `<form class="todo-f"><div class="muted">The worker sees this on their Today page and in ${esc(first(r))}'s Actions. When they mark it done, it comes back to you to sign off.</div>
      <div><label for="t-what">Task</label><input id="t-what" required value="${esc(x.text)}"></div>
      <div class="grid"><div><label for="t-who">Worker</label><input id="t-who" required value="${esc(r.worker)}"></div><div><label for="t-due">Due</label><input id="t-due" type="date" value="${dueFor(x.severity)}"></div></div>
      <div><label for="t-msg">Message to the worker</label><textarea id="t-msg" rows="2">${esc(x.detail ? `Audit finding: ${x.detail}` : "")}</textarea></div>`,
    finish: () => `<form class="todo-f"><div><label for="t-why">What did you do?</label><textarea id="t-why" rows="2" required placeholder="e.g. Added a late entry for 3 Nov and uploaded the GP letter to Proofs"></textarea></div><div class="muted">Your manager sees this and signs it off.</div>`,
    sendback: () => `<form class="todo-f"><div><label for="t-why">What still needs doing?</label><input id="t-why" required placeholder="e.g. The letter is not in Proofs yet"></div>`,
    close: () => `<form class="todo-f"><div><label for="t-why">What was done about it?</label><textarea id="t-why" rows="2" required placeholder="e.g. Rang Robin at 3pm. They are safe. Referral made to the council"></textarea></div><div class="muted">It stays on record with your name and the reason.</div>`,
    drop: () => `<form class="todo-f"><div><label for="t-why">Why drop it?</label><input id="t-why" required placeholder="e.g. Resident sorted it themselves"></div><div class="muted">It stays on record as dropped, with your name and the reason.</div>`,
    late: (x) => `<form class="todo-f"><div class="muted">The signed note is never changed. This adds a LATE ENTRY dated today, with your name and the reason.</div>
      <div><label for="t-note">Note</label><select id="t-note">${noteOpts(x?.noteId)}</select></div>
      <div><label for="t-text">Late entry</label><textarea id="t-text" rows="2" required></textarea></div><div><label for="t-reason">Reason</label><input id="t-reason" required value="${esc(x?.g === "audit" ? `Audit: ${x.text}` : x?.g === "flags" ? `Flag: ${x.reason ?? ""}` : "")}"></div>`,
    plan: (x) => `<form class="todo-f"><div><label for="t-plan">Risk management plan for ${esc(x.name)}</label><textarea id="t-plan" rows="3" placeholder="What will reduce the risk, who does what, when it is reviewed"></textarea></div>
      <div><label for="t-file">Or link a file that holds the plan</label><select id="t-file"><option value="">No file</option>${r.proofs.filter((p) => p.file).map((p) => `<option value="${esc(p.key)}">${esc(p.name)}</option>`).join("")}</select></div>`,
  };
  const end = (label) => `<div class="row"><button class="btn sm">${label}</button><button type="button" class="btn ghost sm" data-cancel>Cancel</button></div></form>`;
  const LABEL = { task: "Set task", finish: "Mark done", sendback: "Send back", add: "Save action", drop: "Drop it", close: "Close it", late: "Add late entry", plan: "Save plan" };
  const say = (t) => (el.querySelector("#todo-status").textContent = t);

  async function save(kind, x, f) {
    const v = (s) => f.querySelector(s)?.value.trim() ?? "";
    const ref = x?.ref ?? "";
    if (kind === "task") return post("/api/actions", { id: r.id, op: "add", source: "audit", severity: x.severity ?? "", noteId: x.noteId ?? "", ref, text: v("#t-what"), due: v("#t-due"), owner: v("#t-who"), message: v("#t-msg"), by: me() });
    if (kind === "finish") return post("/api/actions", { id: r.id, op: "done", actionId: x.id, reason: v("#t-why"), by: me() });
    if (kind === "sendback") return post("/api/actions", { id: r.id, op: "sendback", actionId: x.id, reason: v("#t-why"), by: me() });
    if (kind === "close") return post("/api/flags/resolve", { id: r.id, flagId: x.id, note: v("#t-why") });
    if (kind === "add") return post("/api/actions", { id: r.id, op: "add", ref, text: v("#t-what"), due: v("#t-due"), owner: v("#t-who"), by: me() });
    if (kind === "drop") return post("/api/actions", { id: r.id, op: "drop", ...(x.g === "actions" && !x.carried ? { actionId: x.id } : { ref, text: x.text }), reason: v("#t-why"), by: me() });
    if (kind === "late") {
      await post("/api/late-entry", { id: r.id, noteId: v("#t-note"), text: v("#t-text"), reason: v("#t-reason"), author: me() });
      if (x?.g === "audit") await post("/api/actions", { id: r.id, op: "done", ref, text: x.text, reason: "Late entry added", by: me() });
      return;
    }
    if (kind === "plan") return post("/api/actions", { id: r.id, op: "plan", risk: x.name, text: v("#t-plan"), file: v("#t-file"), by: me() });
  }
  function open(kind, x, slot) {
    el.querySelectorAll(".todo-form").forEach((s) => { if (s !== slot) { s.hidden = true; s.innerHTML = ""; } });
    if (!slot.hidden && slot.dataset.kind === kind) { slot.hidden = true; slot.innerHTML = ""; return; }
    slot.dataset.kind = kind;
    slot.hidden = false;
    if (kind === "proof") {
      slot.innerHTML = proofForm(r, x.noteId);
      proofWire(slot, r, reload);
    } else {
      slot.innerHTML = FORMS[kind](x) + end(LABEL[kind]);
      const f = slot.querySelector("form");
      let worry = null;
      if (kind === "late") {
        const t = f.querySelector("#t-text"); t.insertAdjacentHTML("afterend", `<div aria-live="polite"></div>`);
        worry = worryCard(t.nextElementSibling, { text: () => t.value.trim(), r, toast: say, api: (u, b) => (b ? post(u, b) : Promise.reject()) });
        t.addEventListener("change", worry.check);
      }
      f.onsubmit = async (e) => {
        e.preventDefault();
        if (worry?.hold()) return;
        f.querySelector(".alert")?.remove();
        try { await save(kind, x, f); say("Saved"); reload(); }
        catch (err) { f.insertAdjacentHTML("afterbegin", `<div class="alert" role="alert">${esc(err.message)}</div>`); }
      };
      f.querySelector("[data-cancel]").onclick = () => { slot.hidden = true; slot.innerHTML = ""; };
    }
    slot.querySelector("input:not([type=hidden]), textarea, select")?.focus();
  }
  el.onclick = async (e) => {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const li = b.closest(".todo-item"), x = li ? items.get(li.dataset.key) : null, act = b.dataset.act;
    if (act === "add-free") return open("add", null, el.querySelector(".todo-free"));
    if (act === "task-all" || act === "signoff") {
      b.disabled = true;
      try {
        if (act === "signoff") await post("/api/actions", { id: r.id, op: "signoff", actionId: x.id, by: me() });
        else for (const t of groups.audit) await post("/api/actions", { id: r.id, op: "add", source: "audit", severity: t.severity ?? "", noteId: t.noteId ?? "", ref: t.ref, text: t.text, due: t.due || dueFor(t.severity), owner: r.worker, message: t.detail ? `Audit finding: ${t.detail}` : "", by: me() });
        say(act === "signoff" ? "Signed off" : "Tasks set"); reload();
      } catch (err) { b.disabled = false; say(err.message); alert(err.message); }
      return;
    }
    if (act === "done" || act === "resolve") {
      b.disabled = true;
      try {
        if (act === "resolve") await post("/api/flags/resolve", { id: r.id, flagId: x.id });
        else await post("/api/actions", { id: r.id, op: "done", ...(x.g === "actions" && !x.carried ? { actionId: x.id } : { ref: x.ref, text: x.text }), by: me() });
        say(act === "resolve" ? "Resolved" : "Marked done");
        reload();
      } catch (err) { b.disabled = false; li.querySelector(".todo-form").hidden = false; li.querySelector(".todo-form").innerHTML = `<div class="alert" role="alert">${esc(err.message)}</div>`; }
      return;
    }
    open(act, x, li.querySelector(".todo-form"));
  };
}

// ---------- Exports: one session or the filtered list. Built here from the stored records, never changing them. ----------
const COUNCIL_BUTTON = "Summary or full pack for the council";
const expButtons = () => `<button type="button" data-exp="summary">Copy summary</button><button type="button" data-exp="pdf">Download PDF</button><button type="button" data-exp="csv">Download CSV</button><button type="button" data-exp="text">Download text (.txt)</button>${anon() ? "" : `<button type="button" data-exp="council">${COUNCIL_BUTTON}</button>`}`;
const anon = () => user().role === "rsl";
export const logExport = (r, what, format) => post("/api/export-log", { id: r.id, what, format }).catch(() => {}); // the export itself never waits on the log
function download(name, text, type) {
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([text], { type })), download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
// PDF: a print-only copy of the records, printed with the file name as the page title (browsers use it for the PDF name).
export function printDoc(title, html, say = "Set the printer to “Save as PDF”, then press Save") {
  const el = document.getElementById("export-print") ?? document.body.appendChild(Object.assign(document.createElement("div"), { id: "export-print" }));
  el.innerHTML = html;
  const old = document.title;
  document.title = title;
  document.body.classList.add("export-print");
  addEventListener("afterprint", () => { document.title = old; document.body.classList.remove("export-print"); el.innerHTML = ""; }, { once: true });
  document.dispatchEvent(new CustomEvent("toast", { detail: say }));
  setTimeout(print, 300); // shortcut: uses the browser's print-to-PDF; a direct download needs a PDF library
}
const block = (text) => text.split("\n").map((l, i) => { const m = l.match(/^(LATE ENTRY [^:]+|[A-Z][\w ']{1,30}): ([\s\S]*)$/); return i === 0 ? `<h2>${esc(l)}</h2>` : m ? `<p><b>${esc(m[1])}:</b> ${esc(m[2])}</p>` : `<p>${esc(l)}</p>`; }).join("");
const sheetHead = (r, title, sub) => `<h1>${esc(title)}</h1><p class="muted">${esc(sub)} · exported ${esc(nice(new Date()))} by ${esc(user().name)} · taken from the stored records; nothing was changed. Prototype: fictional residents only.</p>`;

function showSummary(slot, text) {
  slot.innerHTML = `<div class="card sum-box"><label for="sum-${slot.dataset.n ??= Math.random().toString(36).slice(2, 7)}">Summary</label><textarea id="sum-${slot.dataset.n}" readonly>${esc(text)}</textarea>
    <div class="row"><button type="button" class="btn sm" data-copy>Copy</button><button type="button" class="btn ghost sm" data-close>Close</button></div><div class="muted" role="status"></div></div>`;
  const ta = slot.querySelector("textarea"), st = slot.querySelector("[role=status]");
  slot.querySelector("[data-copy]").onclick = async () => {
    try { await navigator.clipboard.writeText(ta.value); st.textContent = "Copied."; }
    catch { ta.focus(); ta.select(); st.textContent = "Selected: press Ctrl+C (or Copy on your phone) to copy."; }
  };
  slot.querySelector("[data-close]").onclick = () => (slot.innerHTML = "");
  ta.focus();
  ta.select();
}
export function exportOne(r, s, format, slot) {
  if (format === "council") return councilDialog(r, s.id);
  const a = anon(), text = summary(r, s, a), name = `${nameFor(r, a)} - Session - ${s.date}`;
  if (format === "summary") showSummary(slot, text);
  if (format === "text") download(`${name}.txt`, text, "text/plain;charset=utf-8");
  const html = `${sheetHead(r, `${nameFor(r, a)}: session`, s.date)}<div class="ev">${block(text)}</div>`;
  if (format === "pdf") downloadHtmlPdf(name, html);
  if (format === "csv") downloadHtmlCsv(name, html);
  logExport(r, `Session ${s.date}`, format);
}
export function exportAll(r, f, format) {
  const a = anon(), { list, from, to } = pick(r, f), name = `${nameFor(r, a)} - Sessions - ${from} to ${to}`;
  if (!list.length) return alert("No sessions match the filters, so there is nothing to export.");
  if (format === "text") download(`${name}.txt`, sessionsText(r, f, a), "text/plain;charset=utf-8");
  if (format === "csv") download(`${name}.csv`, sessionsCsv(r, f, a), "text/csv;charset=utf-8");
  if (format === "sheet") download(`${name} (spreadsheet).csv`, sessionsSheet(r, f, a), "text/csv;charset=utf-8");
  if (format === "pdf") downloadHtmlPdf(name, `${sheetHead(r, `${nameFor(r, a)}: sessions`, `${from} to ${to} · ${list.length} session${list.length === 1 ? "" : "s"}`)}${list.map((s) => `<div class="ev">${block(summary(r, s, a))}</div>`).join("")}`);
  logExport(r, `${list.length} sessions, ${from} to ${to}${Object.entries(f).filter(([k, v]) => v && !["from", "to"].includes(k)).map(([k, v]) => `, ${k}: ${v}`).join("")}`, format);
}
// The risk assessment (Plan & risks tab) as a PDF or a spreadsheet, from the stored records.
export function exportRisks(r, format) {
  if (!r.risks.length) return alert("There are no risks on file yet, so there is nothing to export.");
  const a = anon(), name = `${nameFor(r, a)} - Risk assessment - ${new Date().toISOString().slice(0, 10)}`;
  if (format === "sheet") download(`${name}.csv`, risksSheet(r), "text/csv;charset=utf-8");
  // The support plan's agreement goes at the end, with the signature (not in an anonymised copy: it carries the name).
  if (format === "pdf") { const d = document.createElement("div"); d.innerHTML = `${sheetHead(r, `${nameFor(r, a)}: risk assessment`, `${r.risks.length} risks, highest first`)}${riskRows(r).map((row) => `<div class="ev"><h2>${esc(row[0])}: ${esc(row[1])}/10 (${esc(row[2])})</h2>${RISK_COLUMNS.slice(3).map((c, i) => `<p><b>${esc(c)}:</b> ${esc(row[i + 3] || "None")}</p>`).join("")}</div>`).join("")}${r.goals?.length ? `<div class="ev"><h2>Support plan goals</h2>${r.goals.map((g) => `<p>${esc(g.text ?? g)}</p>`).join("")}</div>` : ""}`; (a ? Promise.resolve([]) : agreeBlocks(r, "plan", "Support plan")).then((more) => downloadPdf(name, [...htmlToBlocks(d), ...more])); }
  logExport(r, `risk assessment, ${r.risks.length} risks`, format);
}
// A copy for the resident of what they have achieved, in plain words: no scores and nothing missed.
export function exportAchievements(r) {
  const a = anon(), x = achievements(r), who = a ? nameFor(r, a) : x.first, today = new Date().toISOString().slice(0, 10);
  if (!x.done.length && !x.outcomes.length && !x.reached.length) return alert(`Nothing to show yet. Once ${who} has done a step on the roadmap, it will be here.`);
  const ul = (items) => `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`;
  downloadHtmlPdf(`${nameFor(r, a)} - What I have achieved - ${today}`, `<h1>Well done, ${esc(who)}</h1>
    <p>This is what you have achieved since you moved in on ${esc(nice(x.since))}.${x.plansDone ? ` You have finished ${x.plansDone} plan${x.plansDone === 1 ? "" : "s"}.` : ""}</p>
    ${x.reached.length ? `<h2>Things you have reached</h2>${ul(x.reached)}` : ""}
    ${x.outcomes.length ? `<h2>What you have achieved</h2>${ul(x.outcomes.map((o) => `${nice(o.date)}: ${o.text}`))}` : ""}
    ${x.done.length ? `<h2>Steps you have done (${x.done.length})</h2>${ul(x.done.map((d) => `${nice(d.date)}: ${d.title}`))}` : ""}
    ${x.words.length ? `<h2>In your own words</h2>${x.words.map((w) => `<p>${esc(w)}</p>`).join("")}` : ""}
    ${x.next.length ? `<h2>Coming up next</h2>${ul(x.next)}` : ""}
    <p class="muted">From ${esc(user().name)}, your support worker, on ${esc(nice(today))}.</p>`, "Prototype: fictional residents only");
  logExport(r, "what the resident has achieved", "pdf");
}
// "Download whole file": tick what to include (all ticked to start), then one PDF or one spreadsheet. Same access as opening the file.
const copyName = (staff) => (staff ? "Whole file - STAFF COPY" : "Whole file");
export function exportWhole(r, keys, format, staff = false) {
  const a = anon(), today = new Date().toISOString().slice(0, 10), who = nameFor(r, a), name = `${who} - ${copyName(staff)} - ${today}`, secs = wholeFile(r, { anon: a, today, keys, staff });
  if (format === "sheet") download(`${name}.csv`, wholeCsv(secs), "text/csv;charset=utf-8");
  if (format === "pdf") downloadPdf(name, wholePdfBlocks(secs, { name: who, from: r.moveIn, to: coveredTo(r, today), by: user().name, when: nice(new Date()), staff }, makePdf), "Prototype: fictional residents only");
  logExport(r, `whole file: ${secs.map((s) => s.title).join(", ")}`, format === "sheet" ? "csv" : "pdf");
}
// The same PDF in the file viewer, so it can be checked before it is downloaded. Logged like a download: the viewer can save it.
function previewWhole(r, keys, staff) {
  const a = anon(), today = new Date().toISOString().slice(0, 10), who = nameFor(r, a), secs = wholeFile(r, { anon: a, today, keys, staff }), titles = secs.map((s) => s.title).join(", ");
  const bytes = makePdf(wholePdfBlocks(secs, { name: who, from: r.moveIn, to: coveredTo(r, today), by: user().name, when: nice(new Date()), staff }, makePdf), "Prototype: fictional residents only");
  // shortcut: the preview's blob URL is kept until the page reloads (a few hundred KB at most); revoke on close if previews get big.
  openViewer([{ url: URL.createObjectURL(new Blob([bytes], { type: "application/pdf" })), name: `${who} - ${copyName(staff)} - ${today}.pdf`, meta: [["Resident", who], ["Includes", titles], ["Made", `${nice(new Date())} by ${user().name}`]] }]);
  logExport(r, `whole file (preview): ${titles}`, "pdf");
}
// The whole file as one .zip: the PDF and spreadsheet, plus every form, document and proof in its own folder.
async function exportZip(r, keys, say, staff) {
  const a = anon(), today = new Date().toISOString().slice(0, 10), who = nameFor(r, a), base = `${who} - ${copyName(staff)} - ${today}`.replace(/[\\/:*?"<>|]/g, "-"), secs = wholeFile(r, { anon: a, today, keys, staff }), from = staff ? r : noStaffFiles(r);
  const enc = new TextEncoder(), safe = (t) => String(t).replace(/[\\/:*?"<>|]/g, "-").trim() || "file", used = new Set();
  const uniq = (p) => { let q = p, i = 2; while (used.has(q.toLowerCase())) q = p.replace(/(\.[^.]*)?$/, (x) => ` (${i++})${x}`); used.add(q.toLowerCase()); return q; };
  const pdf = new Uint8Array(await new Blob([makePdf(wholePdfBlocks(secs, { name: who, from: r.moveIn, to: coveredTo(r, today), by: user().name, when: nice(new Date()), staff }, makePdf), "Prototype: fictional residents only")]).arrayBuffer());
  const out = [{ name: uniq(`${base}.pdf`), data: pdf }, { name: uniq(`${base}.csv`), data: enc.encode(wholeCsv(secs)) }];
  // Each material sheet as its latest version, filled in as typed (older versions are listed in the PDF's Materials section).
  if (!a && (!keys || keys.includes("materials"))) for (const m of r.materials ?? []) { const v = current(m);
    out.push({ name: uniq(`Materials/${safe(`${v.sheet.title} - version ${v.v}${m.archived ? " (archived)" : ""}`)}.pdf`), data: new Uint8Array(await new Blob([makePdf(sheetBlocks(v.sheet, { fill: v.fill }), `Pathway material. ${sourceLabel(v.sheet)}.`)]).arrayBuffer()) }); }
  const items = [...(from.files ?? []).map((f) => ({ ...f, isForm: true })), ...(from.proofs ?? []), ...(r.sheets ?? []).map((s) => ({ ...s, to: "Sheets to keep" }))].filter((it) => it.file);
  let failed = 0;
  for (const [i, it] of items.entries()) {
    say(`Adding files ${i + 1} of ${items.length}…`);
    const res = await fetch(`/api/${it.isForm ? "form-file" : "proof-file"}?id=${encodeURIComponent(r.id)}&file=${encodeURIComponent(it.file)}`).catch(() => null);
    if (!res?.ok) { failed++; continue; }
    out.push({ name: uniq(`${safe(it.to ?? folderName(it.folder ?? (it.isForm ? "note" : "proof"), r.formSet))}/${it.staff ? `${STAFF_LABEL} - ` : ""}${safe(it.name ?? it.file)}`), data: new Uint8Array(await res.arrayBuffer()) });
  }
  const link = Object.assign(document.createElement("a"), { href: URL.createObjectURL(makeZip(out)), download: `${base}.zip` });
  document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  logExport(r, `whole file (zip): ${secs.map((s) => s.title).join(", ")}, ${items.length - failed} files`, "zip");
  return { files: items.length - failed, failed };
}
export function wholeFileDialog(r) {
  const d = Object.assign(document.createElement("dialog"), { className: "chat-dialog" }), hush = anon() ? 0 : staffFiles(r).length;
  d.setAttribute("aria-labelledby", "wf-h");
  d.innerHTML = `<form method="dialog" class="stack"><h2 id="wf-h">Download whole file</h2><div class="muted">Everything in ${esc(nameFor(r, anon()))}'s file, in one download. Untick anything you don't need.</div>
    <fieldset class="choices" style="border:0;padding:0;margin:0"><legend class="sr">What to include</legend>${sectionsFor(r).map(([k, t]) => `<label class="check"><input type="checkbox" name="wf" value="${k}" checked> ${esc(t)}</label>`).join("")}</fieldset>
    ${hush ? `<label class="check"><input type="checkbox" id="wf-staff"><span>Make a staff copy, with ${hush} staff-only document${hush === 1 ? "" : "s"}. <b>Never give it to ${esc(nameFor(r, false).split(" ")[0])}.</b> If you leave this unticked, ${hush === 1 ? "it is" : "they are"} left out.</span></label>` : ""}
    <div class="row wrap"><button type="button" class="btn" data-f="pdf">${icon("download", 18)} Download PDF</button><button type="button" class="btn ghost" data-f="view">${icon("open", 18)} Preview PDF</button><button type="button" class="btn ghost" data-f="sheet">Download spreadsheet</button><button type="button" class="btn ghost" data-f="zip">${icon("download", 18)} Download .zip (with documents and proofs)</button><button class="btn ghost">Close</button></div>
    <div class="muted" role="status"></div></form>`;
  document.body.append(d);
  d.addEventListener("close", () => d.remove());
  d.onclick = (e) => {
    const b = e.target.closest("[data-f]"), say = (t) => (d.querySelector("[role=status]").textContent = t);
    if (!b) return;
    const keys = [...d.querySelectorAll("[name=wf]:checked")].map((x) => x.value);
    const staff = !!d.querySelector("#wf-staff")?.checked;
    if (!keys.length) return say("Tick at least one part to include.");
    if (b.dataset.f === "view") return previewWhole(r, keys, staff);
    if (b.dataset.f === "zip") { b.disabled = true; return exportZip(r, keys, say, staff).then((x) => say(`Zip downloaded: the file PDF, the spreadsheet and ${x.files} document${x.files === 1 ? "" : "s"} and proof${x.files === 1 ? "" : "s"}${x.failed ? `. ${x.failed} could not be added.` : "."}`), (err) => say(`Could not make the zip: ${err.message}`)).finally(() => (b.disabled = false)); }
    exportWhole(r, keys, b.dataset.f, staff);
    say(b.dataset.f === "pdf" ? "PDF downloaded." : "Spreadsheet downloaded. It opens in Excel.");
  };
  d.showModal();
}
// The detailed summary for the council (councilreport.js): pick the visit or the dates, read it, then download it. Pathway never sends it.
const COUNCIL_FOOT = "Confidential. Prototype: fictional residents only";
// The full pack: the summary, the visits as a table, and the chosen documents, numbered as the summary lists them. The files come first, so the summary can say which could not be added.
async function councilZip(r, span, docs, today, say) {
  const base = `${r.name} - Council pack - ${today}`, safe = (t) => String(t).replace(/[\\/:*?"<>|]/g, "-").trim() || "file", bytes = async (blob) => new Uint8Array(await blob.arrayBuffer()), out = [], list = [];
  for (const [i, x] of docs.entries()) {
    if (x.note) { list.push(x); continue; }
    say(`Adding documents ${i + 1} of ${docs.length}…`);
    const res = x.sheet ? null : await fetch(`/api/${x.f.isForm ? "form-file" : "proof-file"}?id=${encodeURIComponent(r.id)}&file=${encodeURIComponent(x.f.file)}`).catch(() => null);
    if (!x.sheet && !res?.ok) { list.push({ ...x, note: "could not be added" }); continue; }
    list.push(x);
    out.push({ name: `Documents/${String(list.length).padStart(2, "0")} ${safe(x.name)}`, data: x.sheet ? await bytes(new Blob([makePdf(sheetBlocks(x.sheet.sheet, { fill: x.sheet.fill }), `Pathway material. ${sourceLabel(x.sheet.sheet)}.`)])) : await bytes(res) });
  }
  const rep = councilReport(r, { ...span, by: user().name, today, docs: list }), added = out.length;
  out.unshift({ name: "1 Read this first - Summary for the council.pdf", data: await bytes(new Blob([makePdf(rep.blocks, COUNCIL_FOOT)])) }, { name: "2 Table of visits (opens in Excel).csv", data: new TextEncoder().encode(visitsCsv(r, span)) });
  const link = Object.assign(document.createElement("a"), { href: URL.createObjectURL(makeZip(out)), download: `${safe(base)}.zip` });
  document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  logExport(r, `council pack, ${rep.count} visits, ${rep.from} to ${rep.to}, ${added} documents: ${list.filter((x) => !x.note).map((x) => x.name).join(", ")}`.slice(0, 900), "zip");
  return { added, failed: list.filter((x) => x.note === "could not be added").length };
}
export function councilDialog(r, noteId = "") {
  const d = Object.assign(document.createElement("dialog"), { className: "chat-dialog" }), today = new Date().toISOString().slice(0, 10), first = r.name.split(" ")[0];
  const back = (m) => { const x = new Date(`${today}T12:00:00Z`); x.setUTCMonth(x.getUTCMonth() - m); return x.toISOString().slice(0, 10); };
  d.setAttribute("aria-labelledby", "cr-h");
  d.innerHTML = `<form method="dialog" class="stack"><h2 id="cr-h">Detailed summary for the council</h2><div class="muted">A full PDF made from ${esc(first)}'s signed notes: needs, risks, plan, results, proof, everything they said in their own words, and every visit in detail. The full pack adds the documents.</div>
    <label for="cr-when">What to cover</label><select id="cr-when">${noteId ? `<option value="one">This visit only</option>` : ""}<option value="all">Everything since ${esc(first)} moved in</option><option value="12">The last 12 months</option><option value="3">The last 3 months</option><option value="pick">Choose the dates</option></select>
    <div class="row wrap" id="cr-dates" hidden><label>From <input type="date" id="cr-from" value="${back(3)}" max="${today}"></label><label>To <input type="date" id="cr-to" value="${today}" max="${today}"></label></div>
    <div role="status" id="cr-say"></div>
    <details id="cr-docs"><summary></summary><fieldset class="stack" style="border:0;padding:0;margin:0"><legend class="sr">Documents to put in the pack</legend></fieldset></details>
    <div class="row wrap"><button type="button" class="btn" data-f="view">${icon("open", 18)} Read it first</button><button type="button" class="btn ghost" data-f="zip">${icon("download", 18)} Download the full pack (.zip)</button><button type="button" class="btn ghost" data-f="pdf">${icon("download", 18)} Summary only (PDF)</button><button class="btn ghost">Close</button></div>
    <div class="muted" role="status" id="cr-done"></div>
    <div class="muted">Pathway does not send it. Only send what the council asked for. Check for other people's names, ask your manager to check it, then send it the way the council asks.</div></form>`;
  document.body.append(d);
  d.addEventListener("close", () => d.remove());
  const $ = (s) => d.querySelector(s);
  let docs = [];
  const picked = () => docs.filter((x) => $(`#cr-docs input[value="${x.key}"]`)?.checked), listed = () => docs.filter((x) => !x.got).map((x) => ({ ...x, note: "on the list, but no copy is in Pathway" }));
  const span = () => { const w = $("#cr-when").value;
    return w === "one" ? { noteId } : w === "pick" ? { from: $("#cr-from").value, to: $("#cr-to").value } : { from: w === "all" ? r.moveIn : back(+w), to: today }; };
  const make = (extra = [...picked(), ...listed()]) => ({ w: $("#cr-when").value, ...councilReport(r, { ...span(), by: user().name, today, docs: extra }) });
  const count = () => ($("#cr-docs summary").textContent = `Documents in the pack: ${picked().length} of ${docs.length}`);
  const show = () => { const x = make(), bad = x.w === "pick" && (!$("#cr-from").value || !$("#cr-to").value || $("#cr-from").value > $("#cr-to").value);
    $("#cr-dates").hidden = x.w !== "pick";
    docs = bad ? [] : councilDocs(r, span()); $("#cr-docs").hidden = !docs.length;
    $("#cr-docs fieldset").innerHTML = `<legend class="sr">Documents to put in the pack</legend>${docs.some((x) => x.got) ? `<div class="row wrap"><button type="button" class="btn ghost sm" data-docs="all">Select all</button><button type="button" class="btn ghost sm" data-docs="">Clear</button></div>${docs.some((x) => x.got && x.worry) ? `<div class="muted">Files from a visit with a safeguarding concern are not selected for you. Tick each one yourself.</div>` : ""}` : ""}${docs.map((x) => `<label class="check"><input type="checkbox" value="${x.key}" ${x.on ? "checked" : ""} ${x.got ? "" : "disabled"}><span>${esc(x.name)} <span class="muted">${esc(x.kind)}${x.date ? `, ${esc(short(x.date))}` : ""}${!x.got ? ". No copy in Pathway" : x.worry ? ". From a visit with a safeguarding concern: ask your manager" : x.own ? `. ${esc(first)}'s own worksheet: ask them first` : x.f?.unsigned ? ". Not signed" : ""}</span></span></label>`).join("")}`; count();
    d.querySelectorAll("[data-f]").forEach((b) => (b.disabled = bad || !x.count));
    $("#cr-say").innerHTML = bad ? "Pick a start date before the end date." : !x.count ? "No visits are on file for these dates." : `<b>${x.count} visit${x.count === 1 ? "" : "s"}.</b>${x.thin ? ` ${x.thin} ${x.thin === 1 ? "has" : "have"} no full note, so the report shows what was written and says what is missing.` : ""}${x.concerns ? ` ${x.concerns} ${x.concerns === 1 ? "has" : "have"} a safeguarding concern: the details are left out. Read ${x.concerns === 1 ? "it" : "them"} with care.` : ""}${canPrint(JSON.stringify(x.blocks)) ? "" : " Some letters can't be printed and will show as a question mark."}`; };
  d.oninput = (e) => (e.target.closest("#cr-docs") ? count() : show()); show();
  d.onclick = async (e) => { const t = e.target.closest("[data-docs]");
    if (t) { for (const x of docs) if (x.got && !(t.dataset.docs && x.worry)) $(`#cr-docs input[value="${x.key}"]`).checked = !!t.dataset.docs; return void count(); }
    const b = e.target.closest("[data-f]"); if (!b) return;
    if (b.dataset.f === "zip") { b.disabled = true; const say = (t) => ($("#cr-done").textContent = t);
      try { const n = await councilZip(r, span(), [...picked(), ...listed()], today, say); say(`Pack downloaded: the summary, a table of the visits and ${n.added} document${n.added === 1 ? "" : "s"}.${n.failed ? ` ${n.failed} could not be added. The summary says which.` : ""}`); }
      catch (err) { say(`Could not make the pack: ${err.message}`); } finally { b.disabled = false; }
      return; }
    const x = make(b.dataset.f === "pdf" ? [] : undefined), name = `${r.name} - Council summary - ${x.from === x.to ? x.from : `${x.from} to ${x.to}`}`;
    if (b.dataset.f === "pdf") downloadPdf(name, x.blocks, COUNCIL_FOOT);
    else openViewer([{ url: URL.createObjectURL(new Blob([makePdf(x.blocks, COUNCIL_FOOT)], { type: "application/pdf" })), name: `${name}.pdf`, meta: [["Resident", r.name], ["Visits", String(x.count)], ["Made", `${nice(new Date())} by ${user().name}`]] }]);
    logExport(r, `council summary${b.dataset.f === "pdf" ? "" : " (preview)"}, ${x.count} visits, ${x.from} to ${x.to}`, "pdf"); };
  d.showModal();
}
export const exportMenuHtml = () => `<details class="row-menu exp-menu"><summary class="btn ghost sm">${icon("download", 18)} Export</summary><div class="menu">
  <button type="button" data-all="pdf">Download PDF</button><button type="button" data-all="sheet">Spreadsheet for Excel (one column each)</button><button type="button" data-all="text">Text (.txt)</button><button type="button" data-all="csv">CSV for RMS (pastes into RMS)</button>${anon() ? "" : `<button type="button" data-all="council">${COUNCIL_BUTTON}</button>`}
  <div class="muted" style="padding:4px 12px">Uses the filters below.</div></div></details>`;
// Sessions tab: the Export menu (filtered list) and each row's ⋯ menu.
export function wireExports(root, r, filter) {
  const close = (except) => root.querySelectorAll("details.row-menu[open]").forEach((d) => d !== except && d.removeAttribute("open"));
  root.addEventListener("toggle", (e) => e.target.open && close(e.target), true);
  root.addEventListener("click", (e) => {
    const all = e.target.closest("[data-all]"), one = e.target.closest("[data-exp]");
    if (all?.dataset.all === "council") { close(); return councilDialog(r); }
    if (all) { close(); exportAll(r, filter(), all.dataset.all); }
    if (one) {
      const item = one.closest("[data-sid]"), s = sessions(r).find((x) => x.id === item.dataset.sid);
      close();
      exportOne(r, s, one.dataset.exp, item.querySelector(".sum-slot"));
    }
  });
}
// The session page: the same three, as buttons.
export const exportCard = (s) => `<div class="card no-print" data-sid="${esc(s.id)}"><h2>Share or export</h2><div class="row wrap exp-btns">${expButtons().replace(/<button type="button"/g, '<button type="button" class="btn ghost sm"')}</div><div class="sum-slot"></div></div>`;
