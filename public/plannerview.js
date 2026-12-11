// Planner on the Dashboard and Today: quick tools, a to-do list and a calendar (data from planner.js).
// Usage: put plannerSlots("tools" | "todo" | "cal") in the page, then await wirePlanner(app, ctx).
import { todoItems, teamOverdue, calendarItems, icsFile, KINDS } from "./planner.js";
import { addDays, dayWords, canWriteNote, sessions } from "./timeline.js";
import { dateField, wirePickers } from "./datepick.js";
import { icon } from "./shell.js";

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
  { k: "welfare", label: "Welfare call", ico: "phone", roles: WRITERS, go: (r) => `#/welfare/${r.id}` },
  { k: "missed", label: "Record a missed visit", ico: "bang", roles: WRITERS, go: (r) => `#/residents/${r.id}/sessions?miss` },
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
const VIEWS = [["week", "Week"], ["month", "Month"]];
function calRange(st) {
  if (st.view === "week") { const from = monday(st.anchor); return [from, addDays(from, 6)]; }
  const first = `${st.anchor.slice(0, 7)}-01`, from = monday(first), next = new Date(`${first}T12:00`); next.setMonth(next.getMonth() + 1);
  const last = addDays(`${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-01`, -1);
  return [from, addDays(monday(last), 6)];
}
const calRow = (x) => `<li><a class="pl-main" href="${x.href || "#/today"}">${pill(x.kind)} <span>${x.resident ? `<b>${esc(x.resident)}</b> · ` : ""}${esc(x.text)}${x.time ? ` · ${esc(x.time)}` : ""}</span></a></li>`;
const dayList = (d, list, today) => `<div class="cal-day"><h3>${d === today ? "Today · " : ""}${esc(dayWords(d))}</h3><ul class="pl-list">${list.map(calRow).join("") || '<li class="muted">Nothing on this day.</li>'}</ul></div>`;
function calHtml(st, items, residents) {
  const [from, to] = calRange(st), days = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  const on = (d) => items.filter((x) => x.date === d);
  const title = st.view === "week" ? `Week of ${dayWords(from)}` : new Date(`${st.anchor}T12:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  const kinds = [...new Set(items.map((x) => x.kind))];
  const head = `<div class="row between wrap"><h2>Calendar</h2><div class="seg" role="group" aria-label="Calendar view">${VIEWS.map(([k, l]) => `<button type="button" data-view="${k}" aria-pressed="${st.view === k}">${l}</button>`).join("")}</div></div>
    <div class="cal-nav"><button type="button" class="icon-btn" data-step="-1" aria-label="Back">${icon("back", 22)}</button><b aria-live="polite">${esc(title)}</b>
      <button type="button" class="icon-btn flip" data-step="1" aria-label="Forward">${icon("back", 22)}</button><button type="button" class="btn ghost sm" data-today>Today</button></div>
    <div class="cal-filters"><label>Resident <select data-cf="res"><option value="">Everyone</option>${residents.map((r) => `<option value="${esc(r.id)}"${st.res === r.id ? " selected" : ""}>${esc(r.name)}</option>`).join("")}</select></label>
      <label>Kind <select data-cf="kind"><option value="">All kinds</option>${Object.entries(KINDS).filter(([k]) => k !== "overdue" && k !== "sign" && k !== "signoff").map(([k, v]) => `<option value="${k}"${st.kind === k ? " selected" : ""}>${esc(v.word)}</option>`).join("")}</select></label></div>`;
  const key = `<div class="cal-key">${kinds.map((k) => pill(k)).join("")}</div>`;
  const dl = `<button type="button" class="btn ghost" data-ics>${icon("download", 20)} Download to my calendar</button><div class="muted">Your own items for the next 3 months, as an .ics file for your phone or Outlook. Residents show as initials only.</div>`;
  if (st.view === "week") return `${head}${key}${days.filter((d) => d === st.today || on(d).length).map((d) => dayList(d, on(d), st.today)).join("") || '<div class="muted">Nothing on this week.</div>'}${dl}`;
  const cell = (d) => {
    const xs = on(d), other = d.slice(0, 7) !== st.anchor.slice(0, 7);
    return `<button type="button" class="cal-cell${other ? " other" : ""}${d === st.today ? " is-today" : ""}" data-day="${d}" aria-pressed="${st.day === d}" aria-label="${esc(dayWords(d))}: ${xs.length ? `${xs.length} item${xs.length > 1 ? "s" : ""}` : "nothing"}">
      <span class="cal-n">${+d.slice(8)}</span>${xs.slice(0, 3).map((x) => `<span class="cal-ev t-${KINDS[x.kind].tone}">${esc(KINDS[x.kind].word)}</span>`).join("")}${xs.length > 3 ? `<span class="cal-more">+${xs.length - 3}</span>` : ""}${xs.length ? `<span class="cal-c">${xs.length}</span>` : ""}</button>`;
  };
  return `${head}${key}<div class="cal-grid" role="group" aria-label="${esc(title)}">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => `<div class="cal-h" aria-hidden="true">${d}</div>`).join("")}${days.map(cell).join("")}</div>
    ${st.day ? dayList(st.day, on(st.day), st.today) : '<div class="muted">Tap a day to see what is on.</div>'}${dl}`;
}

// ---------- Wiring ----------
export async function wirePlanner(root, { api, residents, user, today, toast, fail }) {
  const me = user();
  if (!PLANNERS.includes(me.role)) return root.querySelectorAll("[data-pl]").forEach((el) => el.remove());
  const slot = (k) => root.querySelector(`[data-pl="${k}"]`);
  if (slot("tools")) { slot("tools").innerHTML = toolsHtml(me.role); wireTools(slot("tools"), { residents, user, api, toast }); }
  let personal = await api("/api/mytodos");
  const st = { tab: "me", all: false, today, lead: ["manager", "auditor", "admin"].includes(me.role), view: matchMedia("(max-width: 700px)").matches ? "week" : "month", anchor: today, day: today, res: "", kind: "" };
  const todo = slot("todo"), cal = slot("cal");
  const drawTodo = () => {
    if (!todo) return;
    st.items = todoItems(residents, me, today, personal);
    st.team = st.lead ? teamOverdue(residents.filter((r) => r.worker !== me.name), today) : [];
    todo.innerHTML = `<div class="card pl-todo">${todoHtml(st)}</div>`;
    wirePickers(todo);
    todo.querySelectorAll("[data-tab]").forEach((b) => (b.onclick = () => { st.tab = b.dataset.tab; drawTodo(); }));
    todo.querySelector("[data-all]")?.addEventListener("click", () => { st.all = !st.all; drawTodo(); });
    const change = async (body, msg) => { try { await api("/api/mytodos", body); personal = await api("/api/mytodos"); drawTodo(); drawCal(); if (msg) toast(msg); } catch (e) { fail(e); } };
    todo.querySelector("#pl-add")?.addEventListener("submit", (e) => { e.preventDefault(); change({ op: "add", text: todo.querySelector("#pl-text").value, due: todo.querySelector("#pl-due").value }, "Added"); });
    todo.querySelectorAll("[data-tick]").forEach((c) => (c.onchange = () => change({ op: "tick", todoId: c.dataset.tick, done: c.checked }, "Done ✓")));
    todo.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => change({ op: "delete", todoId: b.dataset.del }, "Deleted")));
  };
  const drawCal = () => {
    if (!cal) return;
    const [from, to] = calRange(st);
    const items = calendarItems(residents, me, from, to, personal, undefined, today).filter((x) => (!st.res || x.residentId === st.res) && (!st.kind || x.kind === st.kind));
    cal.innerHTML = `<div class="card pl-cal">${calHtml(st, items, [...residents].sort((a, b) => a.name.localeCompare(b.name)))}</div>`;
    cal.querySelectorAll("[data-view]").forEach((b) => (b.onclick = () => { st.view = b.dataset.view; drawCal(); }));
    cal.querySelectorAll("[data-step]").forEach((b) => (b.onclick = () => {
      if (st.view === "week") st.anchor = addDays(st.anchor, 7 * +b.dataset.step);
      else { const d = new Date(`${st.anchor.slice(0, 7)}-15T12:00`); d.setMonth(d.getMonth() + +b.dataset.step); st.anchor = d.toISOString().slice(0, 10); }
      st.day = ""; drawCal();
    }));
    cal.querySelector("[data-today]").onclick = () => { st.anchor = st.day = today; drawCal(); };
    cal.querySelectorAll("[data-day]").forEach((b) => (b.onclick = () => { st.day = b.dataset.day; drawCal(); cal.querySelector(".cal-day")?.scrollIntoView({ block: "nearest" }); }));
    cal.querySelectorAll("[data-cf]").forEach((s) => (s.onchange = () => { st[s.dataset.cf] = s.value; drawCal(); }));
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
