// Planner on the Dashboard and Today: quick tools, a to-do list and a calendar (data from planner.js).
// Usage: put plannerSlots("tools" | "todo" | "cal") in the page, then await wirePlanner(app, ctx).
import { todoItems, teamOverdue, calendarItems, icsFile, KINDS } from "./planner.js";
import { addDays, dayWords, canWriteNote, sessions } from "./timeline.js";
import { dateField, wirePickers } from "./datepick.js";
import { icon, canOpenPage } from "./shell.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const WRITERS = ["worker", "manager", "auditor", "admin"], PLANNERS = ["worker", "manager", "admin", "auditor"];
const pill = (k) => `<span class="pill ${KINDS[k].tone}">${esc(KINDS[k].word)}</span>`;
const late = (x, today) => { const n = Math.round((Date.parse(today) - Date.parse(x.due)) / 864e5); return `${n} day${n > 1 ? "s" : ""} late`; };
const dueWords = (x, today) => (!x.due ? "No date" : x.overdue ? `<b class="bad">${late(x, today)}</b> · was due ${esc(dayWords(x.due))}` : x.today ? "<b>Due today</b>" : `Due ${esc(dayWords(x.due))}`);
const monday = (iso) => { const d = new Date(`${iso}T12:00`).getDay(); return addDays(iso, -((d + 6) % 7)); };

export const plannerSlots = (which) => `<div data-pl="${which}"></div>`;

// ---------- Quick tools ----------
// need: "who" asks for the tenant first; go(r) gives where to go. Late entry and proof go to the latest visit.
const lastVisit = (r) => sessions(r).filter((s) => s.type !== "Missed").at(-1);
const TOOLS = [
  { k: "start", label: "Start a session", ico: "play", roles: WRITERS, go: (r) => (r.session || r.prep ? `#/session/${r.id}` : r.roadmap ? `#/prep/${r.id}` : `#/roadmap/${r.id}`) },
  { k: "welfare", label: "Welfare check", ico: "phone", roles: WRITERS, go: (r) => `#/welfare/${r.id}` },
  { k: "missed", label: "Record a missed visit", ico: "bang", roles: WRITERS, go: (r) => `#/attempt/${r.id}` },
  { k: "proof", label: "Add proof", ico: "clip", roles: WRITERS, go: (r) => (lastVisit(r) ? `#/visit/${r.id}/${lastVisit(r).id}` : `#/residents/${r.id}/files`), hint: "Add the proof under this visit." },
  { k: "late", label: "Write a late entry", ico: "note", roles: WRITERS, go: (r) => (r.session && !canWriteNote(r.session.startedAt) ? `#/session/${r.id}` : lastVisit(r) ? `#/visit/${r.id}/${lastVisit(r).id}#amend` : `#/residents/${r.id}/sessions`) },
  { k: "handout", label: "Make a handout", ico: "letter", roles: WRITERS, go: (r) => (r.roadmap ? `#/prep/${r.id}` : `#/roadmap/${r.id}`), hint: "Press Make handout on this page." },
  { k: "concern", label: "Raise a safeguarding concern", ico: "flag", roles: WRITERS, urgent: true },
  { k: "upload", label: "Upload files", ico: "upload", roles: WRITERS, href: "#/files" },
  { k: "log", label: "Analyse a support log", ico: "audits", roles: ["manager", "auditor", "admin"], href: "#/supportlog" },
  { k: "add", label: "Add resident", ico: "add", roles: WRITERS, href: "#/add" },
];
const toolsHtml = (role) => `<section aria-labelledby="qt-h"><h2 id="qt-h">Quick tools</h2><div class="qt">${TOOLS.filter((t) => t.roles.includes(role)).map((t) => t.href
  ? `<a class="qt-btn" href="${t.href}">${icon(t.ico, 24)}<span>${esc(t.label)}</span></a>`
  : `<button type="button" class="qt-btn${t.urgent ? " urgent" : ""}" data-tool="${t.k}">${icon(t.ico, 24)}<span>${esc(t.label)}</span></button>`).join("")}</div>
  <dialog class="qt-dlg" aria-labelledby="qt-dh"></dialog></section>`;

function wireTools(box, { residents, user, api, toast }) {
  const dlg = box.querySelector(".qt-dlg"), me = user();
  const mine = [...residents].sort((a, b) => (b.worker === me.name) - (a.worker === me.name) || a.name.localeCompare(b.name));
  const close = () => dlg.close();
  const ask = (t) => {
    dlg.innerHTML = `<div class="row between"><h2 id="qt-dh">${esc(t.label)}: for who?</h2><button type="button" class="icon-btn" data-x aria-label="Close">${icon("close", 22)}</button></div>
      <label for="qt-q">Search by name or room</label><input id="qt-q" type="search" autocomplete="off">
      <div class="qt-list">${mine.map((r) => `<button type="button" class="qt-pick" data-id="${esc(r.id)}" data-q="${esc(`${r.name} ${r.room}`.toLowerCase())}"><b>${esc(r.name)}</b><span class="muted">${esc(String(r.room ?? "").split(",")[0])}${r.worker !== me.name ? ` · ${esc(r.worker)}` : ""}</span></button>`).join("") || '<div class="muted">No residents you can open.</div>'}</div>`;
    dlg.querySelector("[data-x]").onclick = close;
    const q = dlg.querySelector("#qt-q");
    q.oninput = () => dlg.querySelectorAll(".qt-pick").forEach((b) => (b.hidden = !b.dataset.q.includes(q.value.trim().toLowerCase())));
    dlg.querySelectorAll(".qt-pick").forEach((b) => (b.onclick = () => {
      const r = residents.find((x) => x.id === b.dataset.id);
      if (t.k === "concern") return concern(r);
      close();
      location.hash = t.go(r);
      if (t.hint) toast(t.hint);
    }));
    dlg.showModal();
    q.focus();
  };
  // No separate safeguarding page exists outside a session, so this records it as an open safeguarding flag and alerts the manager.
  const concern = (r) => {
    dlg.innerHTML = `<form class="stack" id="qt-sg"><div class="row between"><h2 id="qt-dh">Safeguarding concern: ${esc(r.name)}</h2><button type="button" class="icon-btn" data-x aria-label="Close">${icon("close", 22)}</button></div>
      <div class="alert">If someone is in danger now, call 999. Then follow the safeguarding procedure and tell your manager or on-call.</div>
      <label for="sg-what">What is the concern? Say what you saw or heard.</label><textarea id="sg-what" rows="4" required></textarea>
      <div class="muted">This goes to the top of your manager's list straight away, with your name and the time. It cannot be deleted.</div>
      <button class="btn">Send to my manager</button></form>`;
    dlg.querySelector("[data-x]").onclick = close;
    dlg.querySelector("#qt-sg").onsubmit = async (e) => {
      e.preventDefault();
      try { await api("/api/concern", { id: r.id, text: dlg.querySelector("#sg-what").value }); close(); toast("Concern sent to your manager"); }
      catch (err) { dlg.querySelector(".alert").insertAdjacentHTML("afterend", `<div class="alert" role="alert">${esc(err.message)}</div>`); }
    };
    if (!dlg.open) dlg.showModal();
    dlg.querySelector("#sg-what").focus();
  };
  box.querySelectorAll("[data-tool]").forEach((b) => (b.onclick = () => ask(TOOLS.find((t) => t.k === b.dataset.tool))));
}

// ---------- To-do list ----------
const SHOW = 5;
function todoRow(x, today) {
  const what = `${x.resident ? `<b>${esc(x.resident)}</b> · ` : ""}${esc(x.text)}`, meta = `<span class="muted">${dueWords(x, today)}</span>`;
  if (x.kind === "mine") return `<li class="pl-item${x.overdue ? " overdue" : ""}"><label class="pl-tick"><input type="checkbox" data-tick="${esc(x.id)}"><span class="sr">Done</span></label>
    <span class="pl-main">${pill("mine")} <span>${what}</span>${meta}</span><button type="button" class="icon-btn" data-del="${esc(x.id)}" aria-label="Delete: ${esc(x.text)}">${icon("close", 20)}</button></li>`;
  return `<li class="pl-item${x.overdue ? " overdue" : ""}"><a class="pl-main" href="${x.href}">${x.overdue ? pill("overdue") : ""} ${pill(x.kind)} <span>${what}</span>${meta}</a><span class="ov-go" aria-hidden="true">${icon("chevron", 20)}</span></li>`;
}
function todoHtml(st) {
  const { items, team, tab, all, today, lead } = st;
  const tabs = lead ? `<div class="seg" role="tablist" aria-label="Whose to-dos">${[["me", "Mine"], ["team", "Team"]].map(([k, l]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${tab === k}" aria-pressed="${tab === k}">${l}</button>`).join("")}</div>` : "";
  if (tab === "team") return `<div class="row between"><h2>To do</h2>${tabs}</div><div class="muted">Your team's overdue items, by worker.</div>
    ${team.map((g) => `<details class="pl-team"><summary><b>${esc(g.worker)}</b> <span class="pill RED">${g.items.length} overdue</span></summary><ul class="pl-list">${g.items.map((x) => todoRow(x, today)).join("")}</ul></details>`).join("") || '<div class="banner GREEN">Nobody in your team has anything overdue ✓</div>'}`;
  const shown = all ? items : items.slice(0, SHOW);
  return `<div class="row between"><h2>To do <span class="count">${items.length}</span></h2>${tabs}</div>
    <ul class="pl-list">${shown.map((x) => todoRow(x, today)).join("") || '<li class="muted">Nothing to do right now ✓</li>'}</ul>
    ${items.length > SHOW ? `<button type="button" class="link-btn" data-all>${all ? "Show fewer" : `Show all ${items.length}`}</button>` : ""}
    <details class="pl-add"><summary class="btn ghost">${icon("add", 20)} Add my own to-do</summary><form class="stack" id="pl-add">
      <label for="pl-text">What do you need to do?</label><input id="pl-text" maxlength="200" autocomplete="off" required>
      ${dateField({ id: "pl-due", label: "When (optional)", chips: [{ label: "Today", value: today }, { label: "Tomorrow", value: addDays(today, 1) }, { label: "Next week", value: addDays(today, 7) }] })}
      <div class="muted">Only you see these. They are not part of any resident's file.</div><button class="btn">Add to my list</button></form></details>`;
}

// ---------- Calendar ----------
// Day (an agenda), Week (best on a phone) and Month. Tap a day for its list and "Add to my to-dos"; tap an item for its
// details and one button to the real screen. Anything still open from before today is amber with "Catch up".
const VIEWS = [["day", "Day"], ["week", "Week"], ["month", "Month"]];
const GO = { session: "Get ready", missed: "Get ready", step: "Open actions", action: "Open actions", task: "Open actions", review: "Start review", plan: "Open risk plan", deadline: "Open file", movein: "Open file" };
const tone = (x) => (x.late ? "AMBER" : KINDS[x.kind].tone);
const word = (x) => (x.late ? "Catch up" : KINDS[x.kind].word);
const chip = (x) => `<span class="pill ${tone(x)}">${esc(word(x))}</span>`;
const daysLate = (d, today) => { const n = Math.round((Date.parse(today) - Date.parse(d)) / 864e5); return `${n} day${n > 1 ? "s" : ""} late`; };
function calRange(st) {
  if (st.view === "day") return [st.anchor, st.anchor];
  if (st.view === "week") { const from = monday(st.anchor); return [from, addDays(from, 6)]; }
  const first = `${st.anchor.slice(0, 7)}-01`, next = new Date(`${first}T12:00`); next.setMonth(next.getMonth() + 1);
  const last = addDays(`${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-01`, -1);
  return [monday(first), addDays(monday(last), 6)];
}
// One item as a full-width row button (day lists) or a small chip (week columns).
const itemBtn = (x, i, st, small) => `<button type="button" class="cal-it${small ? " sm" : ""} t-${tone(x)}" data-item="${i}">${chip(x)}<span>${x.resident ? `<b>${esc(x.resident)}</b> · ` : ""}${esc(x.text)}${x.time ? ` · ${esc(x.time)}` : ""}${x.late && !small ? ` · <b>${daysLate(x.date, st.today)}</b>` : ""}${st.lead && !x.mine ? ` <span class="muted">(${esc(x.worker)})</span>` : ""}</span></button>`;
const dayName = (d, today) => `${d === today ? "Today · " : ""}${esc(dayWords(d))}`;
function calHtml(st, items, late, residents, workers) {
  const [from, to] = calRange(st), days = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  const on = (d) => items.map((x, i) => [x, i]).filter(([x]) => x.date === d);
  const title = st.view === "day" ? dayName(st.anchor, st.today) : st.view === "week" ? `Week of ${esc(dayWords(from))}` : new Date(`${st.anchor}T12:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  const unit = st.view === "day" ? "day" : st.view;
  const sel = (k, label, all, opts) => `<label>${label} <select data-cf="${k}"><option value="">${all}</option>${opts.map(([v, l]) => `<option value="${esc(v)}"${st[k] === v ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`;
  const used = [st.worker, st.res, st.kind].filter(Boolean).length;
  const head = `<div class="row between wrap"><h2>Calendar</h2><div class="seg" role="group" aria-label="Calendar view">${VIEWS.map(([k, l]) => `<button type="button" data-view="${k}" aria-pressed="${st.view === k}">${l}</button>`).join("")}</div></div>
    <div class="cal-nav"><button type="button" class="icon-btn" data-step="-1" aria-label="Last ${unit}">${icon("back", 22)}</button><b aria-live="polite">${title}</b>
      <button type="button" class="icon-btn flip" data-step="1" aria-label="Next ${unit}">${icon("back", 22)}</button><button type="button" class="btn ghost sm" data-today>Today</button></div>
    ${late.length ? `<button type="button" class="cal-catch" data-catch>${icon("warn", 20)}<span><b>${late.length} to catch up</b> · missed or overdue, still open</span>${icon("chevron", 20)}</button>` : ""}
    <details class="cal-filt"${used ? " open" : ""}><summary>Filter${used ? ` (${used})` : ""}</summary><div class="cal-filters">
      ${st.lead ? sel("worker", "Worker", "All workers", workers.map((w) => [w, w])) : ""}${sel("res", "Resident", "Everyone", residents.map((r) => [r.id, r.name]))}
      ${sel("kind", "Kind", "All kinds", Object.entries(KINDS).filter(([k]) => !["overdue", "sign", "signoff", "request"].includes(k)).map(([k, v]) => [k, v.word]))}</div></details>`;
  const kinds = [...new Set(items.filter((x) => !x.late).map((x) => x.kind))];
  const key = `<div class="cal-key" aria-label="What the colours mean">${kinds.map((k) => `<span class="cal-k"><i class="t-${KINDS[k].tone}"></i>${esc(KINDS[k].word)}</span>`).join("")}${items.some((x) => x.late) || late.length ? '<span class="cal-k"><i class="t-AMBER"></i>Catch up</span>' : ""}</div>`;
  const dl = `<div class="cal-dl"><button type="button" class="btn ghost" data-ics>${icon("download", 20)} Download to my calendar</button><div class="muted">Your own items for the next 3 months, as an .ics file for your phone or Outlook. Residents show as initials only.</div></div>`;
  let body;
  if (st.view === "day") {
    const xs = on(st.anchor);
    body = `<ul class="cal-list">${xs.map(([x, i]) => `<li>${itemBtn(x, i, st)}</li>`).join("") || '<li class="muted">Nothing on this day.</li>'}</ul>${addForm(st.anchor)}`;
  } else if (st.view === "week") {
    body = `<div class="cal-week">${days.map((d) => { const xs = on(d); return `<div class="cal-wd${d === st.today ? " is-today" : ""}">
      <button type="button" class="cal-wh" data-day="${d}" aria-label="${dayName(d, st.today)}: ${xs.length || "nothing"}${xs.length ? ` item${xs.length > 1 ? "s" : ""}` : ""}. Open the day."><span>${esc(dayWords(d).split(" ")[0])}</span><b class="cal-n">${+d.slice(8)}</b>${d === st.today ? '<span class="cal-tag">Today</span>' : ""}</button>
      <div class="cal-wl">${xs.map(([x, i]) => itemBtn(x, i, st, true)).join("") || '<span class="muted cal-none">Free</span>'}</div></div>`; }).join("")}</div>`;
  } else {
    const cell = (d) => {
      const xs = on(d).map(([x]) => x), other = d.slice(0, 7) !== st.anchor.slice(0, 7);
      return `<button type="button" class="cal-cell${other ? " other" : ""}${d === st.today ? " is-today" : ""}" data-day="${d}" aria-label="${dayName(d, st.today)}: ${xs.length ? `${xs.length} item${xs.length > 1 ? "s" : ""}` : "nothing"}">
        <span class="cal-n">${+d.slice(8)}</span>${xs.slice(0, 3).map((x) => `<span class="cal-ev t-${tone(x)}">${esc(x.resident ? x.resident.split(" ")[0] : word(x))}</span>`).join("")}${xs.length > 3 ? `<span class="cal-more">+${xs.length - 3} more</span>` : ""}
        <span class="cal-dots" aria-hidden="true">${xs.slice(0, 4).map((x) => `<i class="t-${tone(x)}"></i>`).join("")}</span></button>`;
    };
    body = `<div class="cal-grid" role="group" aria-label="${esc(title)}">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => `<div class="cal-h" aria-hidden="true">${d}</div>`).join("")}${days.map(cell).join("")}</div>`;
  }
  return `${head}${key}<div class="cal-body">${body}</div><div class="muted cal-hint">Tap a day to see it and add a to-do. On a phone, swipe left or right to move.</div>${dl}<dialog class="qt-dlg cal-dlg" aria-labelledby="cal-dh"></dialog>`;
}
const addForm = (d) => `<form class="cal-add" data-add="${d}"><label for="cal-new-${d}">Add to my to-dos on ${esc(dayWords(d))}</label>
  <div class="row"><input id="cal-new-${d}" maxlength="200" autocomplete="off" required placeholder="e.g. Ring the council"><button class="btn">${icon("add", 20)} Add</button></div><div class="muted">Only you see these.</div></form>`;
const dlgHead = (h, back) => `<div class="row between">${back ? `<button type="button" class="icon-btn" data-back aria-label="Back to the day">${icon("back", 22)}</button>` : ""}<h2 id="cal-dh">${h}</h2><button type="button" class="icon-btn" data-x aria-label="Close">${icon("close", 22)}</button></div>`;

// ---------- Wiring ----------
export async function wirePlanner(root, { api, residents, user, today, toast, fail }) {
  const me = user();
  if (!PLANNERS.includes(me.role)) return root.querySelectorAll("[data-pl]").forEach((el) => el.remove());
  const slot = (k) => root.querySelector(`[data-pl="${k}"]`);
  if (slot("tools")) { slot("tools").innerHTML = toolsHtml(me.role); wireTools(slot("tools"), { residents, user, api, toast }); }
  let personal = await api("/api/mytodos");
  const plan = me.role === "worker" ? ((await api("/api/staffplan").catch(() => null))?.active?.actions ?? []).filter((a) => a.status !== "done") : [];
  const st = { tab: "me", all: false, today, lead: ["manager", "auditor", "admin"].includes(me.role), view: matchMedia("(max-width: 700px)").matches ? "week" : "month", anchor: today, worker: "", res: "", kind: "" };
  const todo = slot("todo"), cal = slot("cal");
  const change = async (body, msg, undo) => { try { await api("/api/mytodos", body); personal = await api("/api/mytodos"); drawTodo(); drawCal(); if (msg) toast(msg, undo); return true; } catch (e) { fail(e); } };
  // Ticking or deleting your own to-do: no "Are you sure?", just Undo (it is your own list, never a record on a file).
  const tick = (todoId, done) => change({ op: "tick", todoId, done }, done ? "Done" : "Not done", () => change({ op: "tick", todoId, done: !done }));
  const del = (todoId) => { const x = personal.find((t) => t.id === todoId); return change({ op: "delete", todoId }, "Deleted", x && (() => change({ op: "add", text: x.text, due: x.due }))); };
  const drawTodo = () => {
    if (!todo) return;
    st.items = todoItems(residents, me, today, personal, plan);
    st.team = st.lead ? teamOverdue(residents.filter((r) => r.worker !== me.name), today) : [];
    todo.innerHTML = `<div class="card pl-todo">${todoHtml(st)}</div>`;
    wirePickers(todo);
    todo.querySelectorAll("[data-tab]").forEach((b) => (b.onclick = () => { st.tab = b.dataset.tab; drawTodo(); }));
    todo.querySelector("[data-all]")?.addEventListener("click", () => { st.all = !st.all; drawTodo(); });
    todo.querySelector("#pl-add")?.addEventListener("submit", (e) => { e.preventDefault(); change({ op: "add", text: todo.querySelector("#pl-text").value, due: todo.querySelector("#pl-due").value }, "Added"); });
    todo.querySelectorAll("[data-tick]").forEach((c) => (c.onchange = () => tick(c.dataset.tick, c.checked)));
    todo.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => del(b.dataset.del)));
  };
  const sorted = [...residents].sort((a, b) => a.name.localeCompare(b.name)), workers = [...new Set(residents.map((r) => r.worker).filter(Boolean))].sort();
  const pick = (x) => (!st.worker || x.worker === st.worker) && (!st.res || x.residentId === st.res) && (!st.kind || x.kind === st.kind);
  const step = (n) => {
    if (st.view === "month") { const d = new Date(`${st.anchor.slice(0, 7)}-15T12:00`); d.setMonth(d.getMonth() + n); st.anchor = d.toISOString().slice(0, 10); }
    else st.anchor = addDays(st.anchor, (st.view === "week" ? 7 : 1) * n);
    drawCal(`[data-step="${n}"]`);
  };
  const drawCal = (focus) => {
    if (!cal) return;
    const [from, to] = calRange(st);
    const items = calendarItems(residents, me, from, to, personal, undefined, today).filter(pick);
    const late = calendarItems(residents, me, "2000-01-01", addDays(today, -1), personal, undefined, today).filter((x) => x.late && pick(x));
    cal.innerHTML = `<div class="card pl-cal">${calHtml(st, items, late, sorted, workers)}</div>`;
    if (focus) cal.querySelector(focus)?.focus();
    const dlg = cal.querySelector(".cal-dlg");
    const wireAdd = (box) => box.querySelectorAll("[data-add]").forEach((f) => (f.onsubmit = async (e) => {
      e.preventDefault();
      if (await change({ op: "add", text: f.querySelector("input").value, due: f.dataset.add }, `Added to your to-dos for ${dayWords(f.dataset.add)}`)) dlg.open && dlg.close();
    }));
    // A list (a day, or the catch-up list) in the panel; each row opens that item.
    const showList = (h, list, day) => {
      dlg.innerHTML = `${dlgHead(h)}<ul class="cal-list">${list.map(([x, i]) => `<li>${itemBtn(x, i, st)}</li>`).join("") || '<li class="muted">Nothing on this day.</li>'}</ul>${day ? addForm(day) : ""}
        ${day && st.view !== "day" ? `<button type="button" class="link-btn" data-open-day="${day}">Open this day</button>` : ""}`;
      dlg.querySelector("[data-x]").onclick = () => dlg.close();
      dlg.querySelectorAll("[data-item]").forEach((b) => (b.onclick = () => showItem(src[b.dataset.item], () => showList(h, list, day))));
      dlg.querySelector("[data-open-day]")?.addEventListener("click", () => { dlg.close(); st.view = "day"; st.anchor = day; drawCal(); });
      wireAdd(dlg);
      if (!dlg.open) dlg.showModal();
    };
    let src = items;
    const showItem = (x, back) => {
      const who = x.resident ? `<dt>Resident</dt><dd>${esc(x.resident)}</dd>${st.lead ? `<dt>Worker</dt><dd>${esc(x.worker)}</dd>` : ""}` : "";
      const btn = x.kind === "mine" ? `<button type="button" class="btn" data-done>${icon("check", 20)} Mark done</button>` : `<a class="btn" href="${x.href}">${esc(GO[x.kind] ?? "Open file")}</a>${x.kind === "session" && canOpenPage(user().role, "book") ? `<a class="btn ghost" href="#/book/${esc(x.residentId)}">Book a day and time</a>` : ""}`;
      dlg.innerHTML = `${dlgHead(esc(KINDS[x.kind].word), back)}<div class="cal-pills">${x.late ? `${chip(x)} ` : ""}<span class="pill ${KINDS[x.kind].tone}">${esc(KINDS[x.kind].word)}</span></div>
        <p class="cal-what">${esc(x.text)}</p><dl class="dl">${who}<dt>When</dt><dd>${esc(dayWords(x.date))}${x.time ? `, about ${esc(x.time)}` : ""}${x.late ? ` · <b class="warn-text">${daysLate(x.date, today)}</b>` : ""}</dd></dl>
        ${x.kind === "mine" ? '<div class="muted">Your own to-do. Only you see it.</div>' : ""}<div class="cal-go">${btn}</div>`;
      dlg.querySelector("[data-x]").onclick = () => dlg.close();
      dlg.querySelector("[data-back]")?.addEventListener("click", back);
      dlg.querySelector("[data-done]")?.addEventListener("click", async () => { if (await tick(x.id, true)) dlg.open && dlg.close(); });
      dlg.querySelectorAll("a.btn").forEach((a) => a.addEventListener("click", () => dlg.close()));
      if (!dlg.open) dlg.showModal();
      dlg.querySelector(".cal-go .btn").focus();
    };
    cal.querySelectorAll("[data-view]").forEach((b) => (b.onclick = () => { st.view = b.dataset.view; drawCal(`[data-view="${st.view}"]`); }));
    cal.querySelectorAll("[data-step]").forEach((b) => (b.onclick = () => step(+b.dataset.step)));
    cal.querySelector("[data-today]").onclick = () => { st.anchor = today; drawCal("[data-today]"); };
    cal.querySelectorAll("[data-cf]").forEach((s) => (s.onchange = () => { st[s.dataset.cf] = s.value; drawCal(`[data-cf="${s.dataset.cf}"]`); }));
    cal.querySelectorAll(".cal-body [data-item]").forEach((b) => (b.onclick = () => { src = items; showItem(items[b.dataset.item]); }));
    cal.querySelectorAll(".cal-body [data-day]").forEach((b) => (b.onclick = () => { src = items; const d = b.dataset.day; showList(dayName(d, today), items.map((x, i) => [x, i]).filter(([x]) => x.date === d), d); }));
    cal.querySelector("[data-catch]")?.addEventListener("click", () => { src = late; showList("To catch up", late.map((x, i) => [x, i])); });
    wireAdd(cal.querySelector(".cal-body"));
    // Swipe left or right on the calendar to move on or back (phones).
    const body = cal.querySelector(".cal-body");
    let sx = null, sy = 0;
    body.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    body.addEventListener("touchend", (e) => {
      if (sx === null) return;
      const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null;
      if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) step(dx < 0 ? 1 : -1);
    }, { passive: true });
    cal.querySelector("[data-ics]").onclick = () => {
      const own = calendarItems(residents, me, today, addDays(today, 92), personal, undefined, today).filter((x) => x.mine);
      if (!own.length) return toast("You have no dates of your own in the next 3 months. Add a to-do with a date first.");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([icsFile(own)], { type: "text/calendar" }));
      a.download = "pathway-calendar.ics";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
  };
  drawTodo();
  drawCal();
}
