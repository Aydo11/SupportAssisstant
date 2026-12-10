// Single-page app: Dashboard, Residents, profile (forms → roadmap) → get ready → session → check and sign.
import { battery, quarters } from "/plan.js";
import { renderJourney, journeyScale, stopsFor, EDIT_LABEL } from "/journey.js";
import { sessions, timeline, filterRows, alerts, openItems, workerStats, groupFor, OUTCOMES, sinceContact, notSeenForAWeek, contactCounts } from "/timeline.js";
import { renderShell, icon, user, setUser, ROLES, canAdd, theme, setTheme, avatar, photoUrl, setStaffPhotos, staffPhotoUrl } from "/shell.js";
import { photoPicker } from "/photoui.js";
import { proofLine, proofForm, proofWire, readFile, fileBrowser } from "/files.js";
import { headHtml, wireHead, mapHtml, wireMap, sessionList, todoView, todoCount, exportMenuHtml, wireExports, exportCard, exportOne } from "/actions.js";
import { audit as auditPage } from "/auditview.js";
import { supportLog } from "/logview.js";
import { dayAuditPage, daySummary, todayCard } from "/dayview.js";
import { workersPage, workerPage } from "/workerview.js";
import { liveFlags, noteFlags, visitFlags, flagRollup } from "/flags.js";
import { askResident } from "/search.js";
import { digestPage, aiLogPage } from "/digest.js";
import { highlight } from "/aiui.js";
import { facts, pick, split, FILTERS, SORTS } from "/directory.js";
import { stayLine, stayLength, plans } from "/stay.js";
import { intakePage } from "/intake.js";
const app = document.getElementById("app");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const initials = (n) => n.split(" ").map((p) => p[0]).join("");
let residents = [], archived = [], properties = [];

async function api(path, body) {
  const res = await fetch(path, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {});
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}
// residents: current tenants only, so every count, badge and list leaves out those who moved out. archived: kept apart, read-only.
const load = async () => { const [all] = await Promise.all([api("/api/residents"), api("/api/staff-photos").then(setStaffPhotos)]); ({ current: residents, archived } = split(all)); return residents; };
const everyone = () => [...residents, ...archived];
const find = (id) => everyone().find((r) => r.id === id);
const loadProps = async () => (properties = await api("/api/properties"));
// Someone who moved out: their stay, alerts and evidence stop on the move-out date.
const dayFor = (r) => r.archived?.date ?? isoToday();
const occ = (p) => `${p.occupied.length} of ${p.rooms.length} rooms`;
const freeText = (p) => (p.free.length ? `Free: ${p.free.join(", ")}` : "Full: every room is taken");
const address = (p) => [...p.address.lines, p.address.postcode].filter(Boolean).join(", ");
const REASONS = { "moved-on": "Moved on", evicted: "Evicted", abandoned: "Abandoned", other: "Other" };
const isManager = () => ["manager", "admin"].includes(user().role);

function busy(title, lines) {
  app.dataset.view = "";
  // Skeleton shaped like the note sections that are coming, so nothing jumps when they arrive.
  app.innerHTML = `<div class="card busy" aria-busy="true"><div class="row"><div class="spin"></div><div><h2 role="status">${esc(title)}…</h2><div class="muted">${esc(lines)}</div></div></div>
  ${[92, 70, 84].map((w) => `<div class="skel"><div class="bar" style="width:22%"></div><div class="bar" style="width:${w}%"></div><div class="bar" style="width:${w - 24}%"></div></div>`).join("")}</div>`;
}
// Motion: transform and opacity only, and none at all when the person asks for less motion.
const calm = matchMedia("(prefers-reduced-motion: reduce)");
// List items fade in 30ms apart. Only the first 12 wait, so 300 rows still settle in well under half a second.
function stagger(els) {
  if (calm.matches) return;
  [...els].slice(0, 40).forEach((el, i) => el.animate([{ opacity: 0, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }], { duration: 180, delay: Math.min(i, 12) * 30, easing: "ease-out", fill: "backwards" }));
}
// Toasts: short confirmations bottom right (above the tab bar on phones), read out by screen readers.
function toast(text) {
  let box = document.querySelector(".toasts");
  if (!box) { box = document.createElement("div"); box.className = "toasts"; box.setAttribute("role", "status"); document.body.append(box); }
  const t = document.createElement("div");
  t.className = "toast";
  t.innerHTML = `<span class="toast-tick" aria-hidden="true">✓</span>${esc(text)}`;
  box.append(t);
  if (!calm.matches) t.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 180, easing: "ease-out" });
  setTimeout(() => {
    if (calm.matches) return t.remove();
    t.animate([{ opacity: 1 }, { opacity: 0, transform: "translateY(4px)" }], { duration: 200, easing: "ease-in", fill: "forwards" }).onfinish = () => t.remove();
  }, 2600);
}
// Score ring: fills to the score while the number counts up, then the RAG word pops in. ring(12, 20, "AMBER").
const RAG_NAME = { RED: "Red", AMBER: "Amber", GREEN: "Green" };
const ring = (v, max, ragKey) => `<div class="ring-wrap"><div class="ring" role="img" aria-label="${v} out of ${max}${ragKey ? `, ${RAG_NAME[ragKey]}` : ""}" data-v="${v}" data-max="${max}">
  <svg viewBox="0 0 44 44" width="64" height="64" aria-hidden="true"><circle class="ring-bg" cx="22" cy="22" r="19"/><circle class="ring-fg ${ragKey ?? ""}" cx="22" cy="22" r="19" pathLength="100" stroke-dasharray="100" stroke-dashoffset="${100 - (v / max) * 100}" transform="rotate(-90 22 22)"/></svg>
  <span class="ring-n" aria-hidden="true"><b>${v}</b><small>/${max}</small></span></div>${ragKey ? `<span class="pill ${ragKey}" aria-hidden="true">${RAG_NAME[ragKey]}</span>` : ""}</div>`;
function playRings() {
  if (calm.matches) return;
  app.querySelectorAll(".ring-wrap").forEach((w) => {
    const el = w.querySelector(".ring"), v = +el.dataset.v, to = 100 - (v / +el.dataset.max) * 100, n = el.querySelector("b"), D = 700, t0 = performance.now();
    el.querySelector(".ring-fg").animate([{ strokeDashoffset: 100 }, { strokeDashoffset: to }], { duration: D, easing: "cubic-bezier(.2,.8,.2,1)" });
    n.textContent = 0;
    const count = (t) => { const k = Math.min(1, (t - t0) / D); n.textContent = Math.round(v * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(count); };
    requestAnimationFrame(count);
    w.querySelector(".pill")?.animate([{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "scale(1.08)", offset: 0.7 }, { opacity: 1, transform: "none" }], { duration: 280, delay: D - 120, easing: "ease-out", fill: "backwards" });
  });
}
function fail(e) { app.insertAdjacentHTML("afterbegin", `<div class="alert" role="alert">${esc(e.message)}</div>`); }

const nice = (d) => new Date(d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const first = (r) => r.name.split(" ")[0];
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const btn = (href, text, ghost) => `<a class="btn${ghost ? " ghost" : ""}" href="${href}">${esc(text)}</a>`;
const back = (r) => `<a class="back no-print" href="#/residents/${r.id}">${icon("back", 20)} ${esc(r.name)}</a>`;
const rag = (x, extra = "") => (x ? `<span class="pill ${x}">${x}${extra}</span>` : "");
const empty = (text, action = "") => `<div class="card empty"><div class="muted">${esc(text)}</div>${action}</div>`;
const nextStep = (n) => n.text.match(/Next step:?\s*(.*)$/i)?.[1] ?? "";
const nextAction = (r) => (r.roadmap ? btn(`#/prep/${r.id}`, "Get ready for session") : btn(`#/roadmap/${r.id}`, "Build roadmap"));
const chips = (r) => {
  const last = r.notes.at(-1);
  return `<div class="chips"><span class="pill soft">Week ${r.weeksIn}</span>
    ${last ? `<span class="pill soft">Last note ${esc(nice(last.date))}</span>` : `<span class="pill RED">No notes</span>`}
    ${r.roadmap ? `<span class="pill soft">Roadmap ready</span>` : `<span class="pill AMBER">No roadmap</span>`}
    ${r.audit ? rag(r.audit.rag, ` audit ${r.audit.total}/20`) : ""}</div>`;
};

const byProperty = (list) => Object.entries(list.reduce((g, r) => ((g[r.property || "No property"] ??= []).push(r), g), {})).sort(([a], [b]) => a.localeCompare(b));
const addBtn = () => `<a class="btn" href="#/add">${icon("add", 20)} Add resident</a>`;
const groupHead = (name, n) => `<div class="group-head"><h2>${esc(name)}</h2><span class="count">${n}</span></div>`;

// ---------- Add resident ----------
async function addResident(query = "") {
  await Promise.all([load(), loadProps()]);
  const pre = new URLSearchParams(query).get("prop") ?? "";
  const today = new Date().toISOString().slice(0, 10);
  const opts = (list) => [...new Set(list.filter(Boolean))].map((v) => `<option value="${esc(v)}">`).join("");
  const field = (id, label, attrs = "", hint = "") => `<div><label for="${id}">${label}</label>${hint ? `<div class="muted">${hint}</div>` : ""}<input id="${id}" name="${id}" ${attrs}></div>`;
  const area = (id, label, hint = "", rows = 3) => `<div><label for="${id}">${label}</label>${hint ? `<div class="muted">${hint}</div>` : ""}<textarea id="${id}" name="${id}" rows="${rows}"></textarea></div>`;
  app.innerHTML = `<a class="back" href="#/">${icon("back", 20)} Dashboard</a><h1>Add resident</h1>
  <div class="alert">Fictional residents only. Do not enter real tenant details until the DPIA is signed off.</div><a href="#/add${pre ? `?prop=${encodeURIComponent(pre)}` : ""}">Have the signed forms? Start from them instead</a>
  <datalist id="workers">${opts(residents.map((r) => r.worker))}</datalist>
  <form id="add" class="stack" novalidate>
    <div class="card"><h2>Details</h2>
      <div class="grid">${field("name", "Full name", 'required maxlength="80" autocomplete="off"')}${field("age", "Age", 'type="number" min="16" max="120" required')}</div>
      <div class="grid"><div><label for="propertyId">Property</label><div class="muted">Full properties can't be picked. <a href="#/property/new">Add a property</a></div><select id="propertyId" name="propertyId" required><option value="">Pick a property</option>${[...properties].sort((a, b) => a.name.localeCompare(b.name)).map((p) => `<option value="${esc(p.id)}"${p.free.length ? "" : " disabled"}${p.id === pre && p.free.length ? " selected" : ""}>${esc(p.name)} (${occ(p)}${p.free.length ? "" : ", full"})</option>`).join("")}</select></div>
        <div><label for="room">Room</label><div class="muted">Free rooms only</div><select id="room" name="room" required></select></div></div>
      <div class="grid">${field("moveIn", "Move-in date", `type="date" required max="${today}"`)}${field("worker", "Key worker", 'list="workers" required maxlength="80"')}</div>
      <div class="grid">${field("licenceSigned", "Licence signed", `type="date" max="${today}"`, "Leave blank if not signed yet")}${field("referral", "Referral", 'maxlength="200" placeholder="e.g. Council housing options, 28 Oct 2026"')}</div></div>
    <div class="card"><h2>Assessments</h2>
      ${area("summary", "Summary", "Two or three lines: background and what they want.")}
      ${area("risks", "SD-9 risks", 'One per line, scored 1 to 10, e.g. "Money and rent: 7"', 4)}
      ${area("needs", "SD-1 needs assessment", "", 3)}${area("plan", "SD-11 support plan goals", "", 2)}${area("preferences", "Preferences", "How and when they like to meet.", 2)}</div>
    <div class="actions"><button class="btn" type="submit">Add resident</button><a class="btn ghost" href="#/">Cancel</a></div>
  </form>`;
  const form = app.querySelector("#add"), propSel = form.querySelector("#propertyId"), roomSel = form.querySelector("#room");
  const rooms = () => {
    const p = properties.find((x) => x.id === propSel.value);
    roomSel.disabled = !p;
    roomSel.innerHTML = p ? p.free.map((x) => `<option>${esc(x)}</option>`).join("") : `<option value="">Pick a property first</option>`;
  };
  propSel.onchange = rooms;
  rooms();
  form.onsubmit = async (e) => {
    e.preventDefault();
    app.querySelector(".alert.error")?.remove();
    const missing = [...form.querySelectorAll("[required]")].find((x) => !x.value.trim());
    if (missing) return missing.focus(), form.insertAdjacentHTML("beforebegin", `<div class="alert error" role="alert">Fill in "${esc(missing.labels[0].textContent)}".</div>`);
    try {
      const { id } = await api("/api/residents", Object.fromEntries(new FormData(form)));
      location.hash = `#/residents/${id}`;
    } catch (err) { form.insertAdjacentHTML("beforebegin", `<div class="alert error" role="alert">${esc(err.message)}</div>`); window.scrollTo(0, 0); }
  };
}

// ---------- Residents: search, filter chips, sort, grouped by property. Built for 300 on a phone ----------
const short = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const RAG_WORD = { RED: "Red", AMBER: "Amber", GREEN: "Green" };
const when = (d) => (d === null ? "Never seen" : d === 0 ? "Seen today" : d === 1 ? "Yesterday" : `${d} days ago`);
const closedProps = new Set(JSON.parse(localStorage.getItem("dirClosed") || "[]"));
const resRow = (f) => {
  const { r, since, next } = f;
  return `<a class="res" href="#/residents/${r.id}">${avatar(r, "sm").replace(/ alt="[^"]*"/, ' alt=""').replace("<span class", '<span aria-hidden="true" class')}
    <span class="res-main"><b class="res-name">${esc(r.name)}</b><span class="muted">${esc(r.room.split(",")[0])} · ${esc(r.worker)}</span></span>
    <span class="res-when${since === null || since > 7 ? " bad" : ""}"><span class="sr">Last contact: </span>${when(since)}</span>
    <span class="res-rag">${r.audit ? `<span class="pill ${r.audit.rag}" title="Audit ${r.audit.total} out of 20">${RAG_WORD[r.audit.rag]} ${r.audit.total}/20</span>` : `<span class="pill soft">Not audited</span>`}</span>
    <span class="res-next${next.warn ? " warn-text" : ""}"><span class="sr">Next: </span>${esc(next.text)}${next.due ? ` · ${esc(short(next.due))}` : ""}</span></a>`;
};
const COLS = `<div class="res res-cols" aria-hidden="true"><span></span><span>Resident</span><span>Last contact</span><span>Audit</span><span>Next</span></div>`;

const archRow = (r) => `<a class="res res-arch" href="#/residents/${r.id}"><span class="avatar sm" aria-hidden="true">${esc(initials(r.name).slice(0, 2))}</span>
    <span class="res-main"><b class="res-name">${esc(r.name)}</b><span class="muted">${esc(r.room.split(",")[0])} · ${esc(r.worker)}</span></span>
    <span class="res-when">Moved out ${esc(short(r.archived.date))}</span><span class="res-rag"><span class="pill soft">Archived</span></span>
    <span class="res-next">${esc(REASONS[r.archived.reason] ?? "")}${r.archived.note ? `: ${esc(r.archived.note)}` : ""}</span></a>`;

async function residentsPage(legacyProp, query = "") {
  await Promise.all([load(), loadProps()]);
  const p = new URLSearchParams(query);
  const view = { q: p.get("q") ?? "", filter: FILTERS[p.get("filter")] || p.get("filter") === "archived" ? p.get("filter") : "all", prop: p.get("prop") ?? (legacyProp ? decodeURIComponent(legacyProp) : ""), sort: SORTS[p.get("sort")] ? p.get("sort") : "name", flat: p.get("group") === "off" };
  const today = isoToday(), me = user().name, all = residents.map((r) => facts(r, today));
  const gone = archived.map((r) => facts(r, r.archived.date)), byName = Object.fromEntries(properties.map((x) => [x.name, x]));
  const props = [...new Set([...properties.map((x) => x.name), ...residents.map((r) => r.property)].filter(Boolean))].sort();
  app.innerHTML = `<div class="dir-head"><div><h1>Residents</h1><div class="muted">${plural(residents.length, "resident")} · ${props.length} ${props.length === 1 ? "property" : "properties"}${archived.length ? ` · ${archived.length} archived` : ""}</div></div>${canAdd() ? `<div class="actions">${btn("#/property/new", "Add property", true)}${addBtn()}</div>` : ""}</div>
  <div class="card dir-tools">
    <div class="dir-search">${icon("search", 18)}<label class="sr" for="q">Search residents</label><input id="q" type="search" placeholder="Search name, room, key worker or property" value="${esc(view.q)}" autocomplete="off" enterkeyhint="search"></div>
    <div class="dir-line"><span class="dir-label" id="l-show">Show</span><div class="chip-row" role="group" aria-labelledby="l-show" id="filters"></div></div>
    ${props.length > 1 && props.length <= 6 ? `<div class="dir-line"><span class="dir-label" id="l-prop">Property</span><div class="chip-row" role="group" aria-labelledby="l-prop" id="props"></div></div>` : ""}
    <div class="dir-opts">${props.length > 6 ? `<div class="dir-opt"><label class="dir-label" for="prop">Property</label><select id="prop"></select></div>` : ""}
      <div class="dir-opt"><label class="dir-label" for="sort">Sort by</label><select id="sort">${Object.entries(SORTS).map(([k, l]) => `<option value="${k}"${k === view.sort ? " selected" : ""}>${l}</option>`).join("")}</select></div>
      <label class="dir-toggle"><input type="checkbox" id="grp"${view.flat ? "" : " checked"}> Group by property</label></div>
  </div>
  <div class="dir-status"><span class="muted" id="showing" role="status"></span><button class="link-btn" id="clear" hidden>Clear filters</button></div>
  <div id="list" class="stack dir-list"></div>`;
  const $ = (s) => app.querySelector(s);
  let first = true;
  const sync = () => {
    const q = new URLSearchParams();
    if (view.q.trim()) q.set("q", view.q.trim());
    if (view.filter !== "all") q.set("filter", view.filter);
    if (view.prop) q.set("prop", view.prop);
    if (view.sort !== "name") q.set("sort", view.sort);
    if (view.flat) q.set("group", "off");
    history.replaceState(null, "", `#/residents${q.size ? `?${q}` : ""}`); // no hashchange: the page stays as it is
  };
  const chip = (attr, val, label, n, on) => `<button type="button" class="fchip" ${attr}="${esc(val)}" aria-pressed="${on}">${esc(label)} <span class="chip-n">${n}</span></button>`;
  const draw = () => {
    const old = view.filter === "archived", cur = pick(all, old ? { ...view, filter: "all" } : view, me), past = pick(gone, { ...view, filter: "all" }, me);
    const { list, props: pc } = old ? past : cur, counts = cur.counts, pool = old ? archived : residents;
    $("#filters").innerHTML = Object.entries(FILTERS).map(([k, l]) => chip("data-f", k, l, counts[k], view.filter === k)).join("") + chip("data-f", "archived", "Archived", past.list.length, old);
    const inAll = Object.values(pc).reduce((a, b) => a + b, 0);
    if ($("#props")) $("#props").innerHTML = chip("data-p", "", "All", inAll, !view.prop) + props.map((x) => chip("data-p", x, x, pc[x] ?? 0, view.prop === x)).join("");
    if ($("#prop")) $("#prop").innerHTML = `<option value="">All properties (${inAll})</option>` + props.map((x) => `<option value="${esc(x)}"${view.prop === x ? " selected" : ""}>${esc(x)} (${pc[x] ?? 0})</option>`).join("");
    $("#showing").textContent = `${list.length === pool.length ? `Showing all ${pool.length}` : `Showing ${list.length} of ${pool.length}`}${old ? " archived" : ""}`;
    $("#clear").hidden = !(view.q.trim() || view.filter !== "all" || view.prop);
    const row = old ? (f) => archRow(f.r) : resRow, q = view.q.trim().toLowerCase();
    const groups = view.flat || view.prop ? [[view.prop, list]] : byProperty(list.map((f) => ({ ...f, property: f.r.property })));
    // With nothing filtered, empty properties still show, so their free rooms are visible.
    if (!view.flat && !view.prop && !q && view.filter === "all") for (const x of properties) if (!groups.some(([g]) => g === x.name)) groups.push([x.name, []]);
    groups.sort(([a], [b]) => a.localeCompare(b));
    const propLine = (g) => byName[g] ? `<div class="dir-prop"><span class="muted">${esc(freeText(byName[g]))}</span><a href="#/property/${esc(byName[g].id)}">Property details</a></div>` : "";
    const pastIn = (g) => (old ? [] : gone.filter((f) => f.r.property === g && (!q || f.text.includes(q))));
    const archBox = (g) => { const a = pastIn(g); return a.length ? `<details class="dir-arch"><summary>Archived (${a.length})</summary>${a.map((f) => archRow(f.r)).join("")}</details>` : ""; };
    $("#list").innerHTML = groups.length && (list.length || !old)
      ? groups.map(([g, fs]) => (view.flat || view.prop
        ? `<section class="card dir-group">${view.prop ? propLine(g) : ""}${fs.length ? COLS + fs.map(row).join("") : `<div class="muted">No residents match.</div>`}${view.prop ? archBox(g) : ""}</section>`
        : `<details class="card dir-group" data-g="${esc(g)}"${closedProps.has(g) && !q ? "" : " open"}><summary><span class="dir-chev" aria-hidden="true"></span><h2>${esc(g)}</h2><span class="count">${fs.length}</span>${byName[g] && !old ? `<span class="dir-occ">${occ(byName[g])}</span>` : ""}</summary>${old ? "" : propLine(g)}${fs.length ? COLS + fs.map(row).join("") : `<div class="muted dir-none">No current residents.</div>`}${archBox(g)}</details>`)).join("")
      : empty(old ? "No archived tenants match." : "No residents match.", `<button class="btn ghost" id="clear2">Clear filters</button>`);
    app.querySelectorAll("details.dir-group").forEach((d) => (d.ontoggle = () => { d.open ? closedProps.delete(d.dataset.g) : closedProps.add(d.dataset.g); localStorage.setItem("dirClosed", JSON.stringify([...closedProps])); }));
    if (first) stagger(app.querySelectorAll(".dir-list > * > .res:not(.res-cols)"));
    first = false;
    sync();
  };
  const clear = () => { Object.assign(view, { q: "", filter: "all", prop: "" }); $("#q").value = ""; draw(); };
  $("#q").oninput = (e) => { view.q = e.target.value; draw(); };
  $("#sort").onchange = (e) => { view.sort = e.target.value; draw(); };
  if ($("#prop")) $("#prop").onchange = (e) => { view.prop = e.target.value; draw(); };
  $("#grp").onchange = (e) => { view.flat = !e.target.checked; draw(); };
  $("#clear").onclick = clear;
  app.querySelector(".dir-tools").onclick = (e) => {
    const b = e.target.closest(".fchip");
    if (!b) return;
    if (b.dataset.f) view.filter = b.dataset.f === view.filter ? "all" : b.dataset.f;
    else view.prop = b.dataset.p === view.prop ? "" : b.dataset.p;
    draw();
  };
  $("#list").onclick = (e) => { if (e.target.id === "clear2") clear(); };
  draw();
}

// ---------- Property: rooms, who is in them, archived tenants; add and edit ----------
async function propertyPage(id, tab) {
  await Promise.all([load(), loadProps()]);
  const p = properties.find((x) => x.id === id);
  if (id === "new" || (p && tab === "edit")) return propertyForm(p ?? null);
  if (!p) return (location.hash = "#/residents");
  const gone = archived.filter((r) => r.propertyId === p.id);
  app.innerHTML = `<a class="back" href="#/residents">${icon("back", 20)} Residents</a>
  <div class="row between wrap"><div><h1>${esc(p.name)}</h1><div class="muted">${esc(address(p))}</div></div>
    ${canAdd() ? `<div class="actions">${btn(`#/property/${p.id}/edit`, "Edit property", true)}${p.free.length ? btn(`#/add?prop=${p.id}`, "Add resident here") : ""}</div>` : ""}</div>
  <div class="card"><div class="row between"><h2>Rooms</h2><span class="pill ${p.free.length ? "soft" : "AMBER"}">${occ(p)}</span></div><div class="muted">${esc(freeText(p))}</div>
    <div class="rooms">${p.rooms.map((room) => { const o = p.occupied.find((x) => x.room === room); return `<div class="room-row"><b>${esc(room)}</b>${o ? `<a href="#/residents/${esc(o.id)}">${esc(o.name)}</a>` : `<span class="muted">Free</span>`}</div>`; }).join("")}</div></div>
  <details class="card"${gone.length ? "" : " hidden"}><summary><h2>Archived (${gone.length})</h2></summary><div class="muted">Tenants who moved out. Their files are read-only.</div>${gone.map(archRow).join("")}</details>`;
}

function propertyForm(p) {
  const l = p?.address.lines ?? [], f = (id, label, v, attrs = "", hint = "") => `<div><label for="${id}">${label}</label>${hint ? `<div class="muted">${hint}</div>` : ""}<input id="${id}" name="${id}" value="${esc(v ?? "")}" ${attrs}></div>`;
  app.innerHTML = `<a class="back" href="${p ? `#/property/${p.id}` : "#/residents"}">${icon("back", 20)} ${esc(p?.name ?? "Residents")}</a><h1>${p ? `Edit ${esc(p.name)}` : "Add property"}</h1>
  <form id="pf-form" class="card stack" novalidate>
    ${f("name", "Name", p?.name, 'required maxlength="80" autocomplete="off"', "How staff refer to it, e.g. 10 Example Street")}
    <div class="grid">${f("line1", "Address line 1", l[0], 'required maxlength="80"')}${f("line2", "Address line 2", l[1], 'maxlength="80"')}</div>
    <div class="grid">${f("town", "Town or city", l[2], 'maxlength="60"')}${f("postcode", "Postcode", p?.address.postcode, 'maxlength="10" autocapitalize="characters"')}</div>
    ${f("rooms", "Number of rooms", p?.rooms.length ?? 6, 'type="number" min="1" max="200" required', p ? `${p.occupied.length} occupied now, so at least ${p.occupied.length}.` : "")}
    <div><label for="roomNames">Room names</label><div class="muted">${p ? `Leave blank to keep the current names (${esc(p.rooms.join(", "))}), adding Room 7, Room 8 and so on if you add rooms. Or type every name, one per line.` : "Leave blank for Room 1, Room 2 and so on. Or type every name, one per line."}</div><textarea id="roomNames" name="roomNames" rows="3"></textarea></div>
    <div class="actions"><button class="btn">${p ? "Save changes" : "Add property"}</button><a class="btn ghost" href="${p ? `#/property/${p.id}` : "#/residents"}">Cancel</a></div>
  </form>`;
  const form = app.querySelector("#pf-form");
  form.onsubmit = async (e) => {
    e.preventDefault();
    app.querySelector(".alert")?.remove();
    try {
      const { id } = await api("/api/properties", { ...Object.fromEntries(new FormData(form)), propertyId: p?.id });
      toast("Saved");
      location.hash = `#/property/${id}`;
    } catch (err) { form.insertAdjacentHTML("beforebegin", `<div class="alert" role="alert">${esc(err.message)}</div>`); window.scrollTo(0, 0); }
  };
}

// ---------- Batteries, quarters and flags ----------
const isoToday = () => new Date().toISOString().slice(0, 10);
const batt = (score) => { const b = battery(score); return `<span class="batt b${b}" role="img" aria-label="Battery ${b} of 5">${[1, 2, 3, 4, 5].map((i) => `<i${i <= b ? ' class="on"' : ""}></i>`).join("")}</span>`; };
function flags(r) {
  const out = [], since = sinceContact(r, isoToday()), q = quarters(r.moveIn, isoToday()).at(-1), toReview = Math.ceil((Date.parse(q.end) - Date.now()) / 864e5);
  if (since === null) out.push("No contact recorded yet.");
  else if (since > 7) out.push(`No contact recorded for ${since} days.`);
  for (const k of r.risks.filter((k) => k.score >= 5 && !k.plan)) out.push(`${k.name} is scored ${k.score} with no risk management plan.`);
  if (toReview <= 14) out.push(`Quarter ${q.q} review due ${nice(q.end)}: review the forms with ${first(r)} and upload the new SD-9 and SD-11.`);
  return out;
}
const flagCard = (r) => { const f = r.archived ? [] : flags(r); return f.length ? `<div class="card warn"><div class="label">Flags</div>${f.map((x) => `<div>• ${esc(x)}</div>`).join("")}</div>` : ""; };

function progress(r) {
  const start = r.baseline ?? r.risks, today = dayFor(r);
  const risks = [...r.risks].sort((a, b) => b.score - a.score);
  const goals = [...(r.goals ?? [])].sort((a, b) => (r.risks.find((k) => k.name === b.risk)?.score ?? 0) - (r.risks.find((k) => k.name === a.risk)?.score ?? 0));
  return `<div class="card"><h2>Risk batteries</h2><div class="muted">Each risk as a battery: high risk = low battery. Starting point from move-in, now from the latest forms.</div>
    <table class="tbl"><tr><th>Risk</th><th>At move-in</th><th>Now</th><th>Change</th></tr>${risks.map((k) => {
      const was = start.find((s) => s.name === k.name), diff = was ? battery(k.score) - battery(was.score) : null;
      return `<tr><td>${esc(k.name)} <span class="muted">${k.score}/10</span></td><td>${was ? batt(was.score) : "–"}</td><td>${batt(k.score)}</td><td>${diff == null ? "New" : diff > 0 ? `<b class="good">Up ${diff}</b>` : diff < 0 ? `<b class="bad">Down ${-diff}</b>` : "No change"}</td></tr>`;
    }).join("")}</table></div>
  <div class="card"><h2>Quarters</h2><div class="quarters">${quarters(r.moveIn, today).map((q) => {
      const c = contactCounts(r, q.start, q.end), now = q.end >= today;
      return `<div class="quarter${now ? " now" : ""}"><b>Q${q.q}${now ? " · now" : ""}</b><div class="muted">${esc(nice(q.start))} to ${esc(nice(q.end))}</div><div>${plural(c.meet, "meeting")} · ${plural(c.calls, "call")}${c.missed ? ` · ${c.missed} missed` : ""}</div><div class="muted">Review ${esc(nice(q.end))}</div></div>`;
    }).join("")}</div></div>
  <div class="card"><h2>Goals</h2>${goals.length ? `<ol class="stops">${goals.map((g) => { const k = r.risks.find((x) => x.name === g.risk); return `<li><div>${esc(g.text)}</div><div class="muted">${k ? `${esc(k.name)} ${batt(k.score)}` : esc(g.risk)}</div></li>`; }).join("")}</ol>` : `<div class="muted">Upload the SD-11 support plan in the Forms tab to add goals.</div>`}</div>`;
}

// ---------- Forms: upload SD-1 / SD-9 / SD-11, check what the AI read, confirm ----------
const FORMS = { "SD-1": "SD-1 needs assessment", "SD-9": "SD-9 risk assessment", "SD-11": "SD-11 support plan" };
function formsPanel(r) {
  const p = r.pendingForms;
  if (p) return `<div class="card"><h2>Check what was read</h2><div class="muted">From ${p.files.map((f) => esc(f.kind)).join(", ")}, uploaded ${esc(nice(p.date))}. Nothing changes until you confirm.</div>
    ${p.problems.length ? `<div class="label">Problems to fix</div>${p.problems.map((x) => `<div class="${x.level === "block" ? "alert" : ""}">• ${esc(x.text)}</div>`).join("")}` : `<div><b class="good">No problems found.</b></div>`}
    <div class="label">Risks (SD-9)</div><table class="tbl"><tr><th>Area</th><th>Score</th><th>Battery</th><th>Plan</th></tr>${p.read.risks.map((k) => `<tr><td>${esc(k.name)}</td><td>${k.score ?? "<b class=bad>None</b>"}</td><td>${k.score ? batt(k.score) : ""}</td><td>${esc(k.plan) || (k.score >= 5 ? "<b class=bad>None</b>" : "–")}</td></tr>`).join("")}</table>
    <div class="label">Goals (SD-11)</div>${p.read.goals.map((g) => `<div>• ${esc(g.text)} <span class="muted">(${esc(g.risk)})</span></div>`).join("") || `<div class="muted">None found.</div>`}
    <div class="actions"><button class="btn" id="use"${p.blocked ? " disabled" : ""}>${p.blocked ? "Wrong person: cannot be used" : "Use these risks and goals"}</button><button class="btn ghost" id="discard">Discard</button></div></div>`;
  return `<div class="card"><h2>Upload signed forms</h2><div class="muted">At move-in and at every quarterly review. A PDF or a clear photo, up to 10 MB each. The assistant reads the scores and goals; you check them before anything changes.</div>
    <div class="alert">Fictional residents only until the DPIA is signed off: uploaded forms are sent to the AI provider.</div>
    <div class="grid">${Object.entries(FORMS).map(([k, label]) => `<div><label for="f-${k}">${label}</label><input type="file" id="f-${k}" data-kind="${k}" accept="application/pdf,image/png,image/jpeg"></div>`).join("")}</div>
    <button class="btn" id="read">Upload and read</button></div>
  <div class="card"><h2>History</h2>${(r.assessments ?? []).length ? `<table class="tbl"><tr><th>Date</th><th>Forms</th><th>Risks</th><th>Goals</th><th>Problems</th></tr>${[...r.assessments].reverse().map((a) => `<tr><td>${esc(nice(a.date))}</td><td>${a.files.map((f) => esc(f.kind)).join(", ")}</td><td>${a.risks.length}</td><td>${a.goals.length}</td><td>${a.problems}</td></tr>`).join("")}</table>` : `<div class="muted">No forms uploaded yet. The risks on file came from the move-in details.</div>`}</div>`;
}
function formsWire(r) {
  const go = async (body) => { try { await api("/api/forms/confirm", { id: r.id, ...body }); if (!body.discard) toast("Saved"); person(r.id, body.discard ? "files" : "sessions"); } catch (e) { fail(e); } };
  app.querySelector("#use")?.addEventListener("click", () => go({}));
  app.querySelector("#discard")?.addEventListener("click", () => go({ discard: true }));
  app.querySelector("#read")?.addEventListener("click", async () => {
    const picked = [...app.querySelectorAll("input[type=file][data-kind]")].filter((i) => i.files[0]);
    if (!picked.length) return fail(new Error("Choose at least one form to upload."));
    const big = picked.find((i) => i.files[0].size > 10e6);
    if (big) return fail(new Error(`${big.files[0].name} is over 10 MB.`));
    const files = await Promise.all(picked.map(async (i) => ({ kind: i.dataset.kind, name: i.files[0].name, type: i.files[0].type, data: await readFile(i.files[0]) })));
    busy("Reading the forms", "Finding each risk score, plan and goal, then checking them");
    try { await api("/api/forms", { id: r.id, files }); } catch (e) { await person(r.id, "files"); return fail(e); }
    person(r.id, "files");
  });
}

// ---------- Profile ----------
// ---------- Sessions timeline ----------
const OUT_PILL = { "Outcome achieved": "GREEN", "In progress": "soft", "Talk only": "AMBER", Missed: "RED" };
const outPill = (o) => `<span class="pill ${OUT_PILL[o]}">${esc(o)}</span>`;
const at = (iso) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const sessFilter = {};
function goalView(r, risk) {
  const k = r.risks.find((x) => x.name === risk);
  if (!k) return "";
  const history = [...(r.baseline ? [{ date: r.moveIn, label: "Move-in", list: r.baseline }] : []), ...(r.assessments ?? []).map((a) => ({ date: a.date, label: "Review", list: a.risks }))]
    .map((h) => ({ ...h, score: h.list.find((x) => x.name === risk)?.score })).filter((h) => h.score != null);
  const list = sessions(r).filter((s) => s.risk === risk);
  return `<div class="card"><div class="row between"><h2>${esc(risk)}</h2><span>${batt(k.score)} now ${k.score}/10</span></div>
    <div class="row wrap">${(history.length ? history : [{ date: r.moveIn, label: "On file", score: k.score }]).map((h) => `<div class="hist"><div class="muted">${esc(h.label)} · ${esc(nice(h.date))}</div>${batt(h.score)} ${h.score}/10</div>`).join('<span class="muted">→</span>')}</div>
    <div class="muted">${plural(list.length, "session")} on this need · ${list.filter((s) => s.hasProof).length} with proof · ${plural(list.filter((s) => s.outcome === "Outcome achieved").length, "outcome")} achieved</div></div>`;
}
function sessionsPanel(r) {
  const workers = [...new Set(r.notes.map((n) => n.worker))];
  const sel = (id, label, opts) => `<div><label for="${id}">${label}</label><select id="${id}"><option value="">All</option>${opts.map((o) => `<option>${esc(o)}</option>`).join("")}</select></div>`;
  return `<div class="row between"><h2>Sessions</h2><div class="row">${exportMenuHtml()}<button class="btn ghost sm" id="miss-open">Record missed visit</button><a class="btn ghost sm" href="#/evidence/${r.id}">Evidence pack</a></div></div>
  <form class="card" id="miss" hidden><div class="grid"><div><label for="m-date">Date</label><input id="m-date" type="date" max="${isoToday()}" value="${isoToday()}"></div><div><label for="m-who">Your name</label><input id="m-who" value="${esc(r.worker)}"></div></div>
    <label for="m-why">What happened</label><input id="m-why" placeholder="e.g. Not in; left a card and texted"><button class="btn">Save missed visit</button></form>
  ${alertCard(r)}
  <details class="card filters-card"${matchMedia("(min-width: 700px)").matches ? " open" : ""}><summary>Filters</summary><div class="grid four">${sel("f-risk", "Goal or risk", r.risks.map((k) => k.name))}${sel("f-worker", "Worker", workers)}${sel("f-outcome", "Outcome", OUTCOMES)}
    <div><label for="f-from">From</label><input id="f-from" type="date"></div><div><label for="f-to">To</label><input id="f-to" type="date"></div>
    <label class="check inline"><input type="checkbox" id="f-noproof"><span>No proof yet</span></label></div></details>
  <div id="goal"></div><div id="sess-list" class="stack"></div>`;
}
function sessionsWire(r) {
  const $ = (s) => app.querySelector(s), today = dayFor(r);
  const draw = () => {
    Object.assign(sessFilter, { risk: $("#f-risk").value, worker: $("#f-worker").value, outcome: $("#f-outcome").value, from: $("#f-from").value, to: $("#f-to").value, noProof: $("#f-noproof").checked });
    const rows = filterRows(timeline(r, today).rows, sessFilter);
    $("#goal").innerHTML = sessFilter.risk ? goalView(r, sessFilter.risk) : "";
    $("#sess-list").innerHTML = sessionList(r, rows);
    const on = Object.values(sessFilter).filter(Boolean).length;
    $(".filters-card summary").textContent = on ? `Filters (${on} on)` : "Filters";
    stagger($("#sess-list").children);
  };
  for (const [k, id] of Object.entries({ risk: "#f-risk", worker: "#f-worker", outcome: "#f-outcome", from: "#f-from", to: "#f-to" })) if (sessFilter[k]) $(id).value = sessFilter[k];
  $("#f-noproof").checked = !!sessFilter.noProof;
  app.querySelectorAll(".filters-card select, .filters-card input").forEach((el) => (el.onchange = draw));
  wireExports(app.querySelector("#tab-body"), r, () => ({ ...sessFilter }));
  $("#miss-open").onclick = () => { $("#miss").hidden = !$("#miss").hidden; $("#m-why").focus(); };
  $("#miss").onsubmit = async (e) => {
    e.preventDefault();
    try { await api("/api/missed", { id: r.id, date: $("#m-date").value, worker: $("#m-who").value, reason: $("#m-why").value }); toast("Saved"); person(r.id, "sessions"); } catch (err) { fail(err); }
  };
  draw();
}
const alertCard = (r) => { const a = r.archived ? [] : alerts(r, isoToday()); return a.length ? `<div class="card warn"><div class="label">Alerts</div>${a.map((x) => `<div><b>${esc(x.kind)}:</b> ${x.noteId ? `<a href="#/visit/${r.id}/${x.noteId}">${esc(x.text)}</a>` : esc(x.text)}</div>`).join("")}</div>` : ""; };

// ---------- One session in full ----------
async function visit(id, noteId) {
  await load();
  const r = find(id), s = r && sessions(r).find((x) => x.id === noteId);
  if (!s) return (location.hash = r ? `#/residents/${id}/sessions` : "#/");
  app.classList.toggle("is-archived", !!r.archived);
  const k = r.risks.find((x) => x.name === s.risk), stop = r.roadmap && stopsFor(r).find((x) => x.from <= s.date && s.date <= x.to);
  const statusPill = { done: "GREEN", pending: "soft", failed: "RED" };
  app.innerHTML = `<div class="row between wrap"><a class="back" href="#/residents/${id}/sessions">${icon("back", 20)} ${esc(r.name)}: sessions</a>${r.archived ? "" : `<a class="btn ghost sm" href="#/visit/${id}/${noteId}#amend">${esc(EDIT_LABEL)}</a>`}</div>
  <div class="card"><div class="row between"><div><div class="label">${esc(nice(s.date))}${s.start ? ` · ${esc(s.start)}–${esc(s.end)}` : ""}</div><h1>${esc(s.title)}</h1></div>${outPill(s.outcome)}</div>
    <dl class="dl"><dt>Type</dt><dd>${esc(s.type)}</dd><dt>Worker</dt><dd>${esc(s.worker)}</dd>${s.location ? `<dt>Location</dt><dd>${esc(s.location)}</dd>` : ""}${s.interpreter ? `<dt>Interpreter</dt><dd>${esc(s.interpreter)}</dd>` : ""}
      <dt>Goal or risk</dt><dd>${s.risk ? `${esc(s.risk)}${k ? ` · now ${k.score}/10 ${batt(k.score)}` : ""}` : "Not linked"}</dd>${stop ? `<dt>Roadmap stop</dt><dd>Week ${stop.week}: ${esc(stop.title)}</dd>` : ""}</dl></div>
  ${s.outcome !== "Missed" ? `<div class="card"><h2>Outcome</h2><div>${s.outcomeText ? esc(s.outcomeText) : `<span class="muted">Not recorded separately: see what happened below.</span>`}</div></div>` : ""}
  <div class="card"><h2>What happened</h2><div class="note-text">${esc(s.text)}</div>${s.aiAssisted ? `<div class="muted">AI-assisted, signed by ${esc(s.worker)}.</div>` : ""}</div>
  ${s.actions.length ? `<div class="card"><h2>Actions</h2>${s.actions.map((a) => `<div class="row between"><span>${esc(a.text)} <span class="muted">· ${esc(a.who)}, ${esc(nice(a.when))}</span></span><span class="pill ${statusPill[a.status]}">${esc(a.status)}</span></div>`).join("")}${s.proofMissing ? `<div class="warn-text"><b>Proof missing:</b> actions are marked done but no proof is attached.</div>` : ""}</div>` : ""}
  ${s.words.length ? `<div class="card"><h2>${esc(first(r))}'s own words</h2>${s.words.map((w) => `<blockquote>${esc(w)}</blockquote>`).join("")}</div>` : ""}
  ${s.nextSteps.length ? `<div class="card"><h2>Next steps</h2>${s.nextSteps.map((x) => `<div>• ${esc(x.text)}${x.due ? ` <span class="muted">(due ${esc(nice(x.due))})</span>` : ""}</div>`).join("")}<div class="muted">These carry into the next session's prompt.</div></div>` : ""}
  ${s.linked?.length ? `<div class="card"><h2>Referrals, appointments, applications</h2>${s.linked.map((x) => `<div>• ${esc(x)}</div>`).join("")}</div>` : ""}
  <div class="card"><h2>Proof</h2>${s.proofs.length ? s.proofs.map((p) => proofLine(r, p)).join("") : s.proof ? `<div>Noted: ${esc(s.proof)} <span class="muted">(no file attached)</span></div>` : `<div class="warn-text">No proof yet.</div>`}</div>
  ${proofForm(r, s.id)}
  ${exportCard(s)}
  <div class="card"><h2>Record trail</h2><dl class="dl"><dt>Session date</dt><dd>${esc(nice(s.date))}</dd><dt>Written</dt><dd>${s.createdAt ? esc(at(s.createdAt)) : esc(nice(s.created ?? s.date))}${s.late ? ` <span class="pill AMBER">Written late</span>` : ""}</dd><dt>By</dt><dd>${esc(s.worker)}</dd></dl>
    ${s.lateEntries.map((l) => `<div class="late"><div class="label">LATE ENTRY · ${esc(at(l.createdAt))} · ${esc(l.author)}</div><div>${esc(l.text)}</div><div class="muted">Reason: ${esc(l.reason)}</div></div>`).join("")}
    <div class="muted">The original is never changed. Corrections are added below as a LATE ENTRY with today's date.</div>
    <form id="late"><label for="l-text">${esc(EDIT_LABEL)}</label><div class="muted">Saved as a LATE ENTRY with today's date, your name and the reason. The session is not redone.</div><textarea id="l-text" rows="2"></textarea><div class="grid"><div><label for="l-why">Reason</label><input id="l-why" placeholder="e.g. Reference number added"></div><div><label for="l-who">Your name</label><input id="l-who" value="${esc(r.worker)}"></div></div><button class="btn ghost">Add late entry</button></form></div>`;
  proofWire(app, r, () => visit(id, noteId));
  visitFlags(app, r, noteId, () => visit(id, noteId));
  // Arriving from the journey map: #amend opens the amendment form, #proof the upload.
  const jump = location.hash.endsWith("#amend") ? "#l-text" : location.hash.endsWith("#proof") ? "#proof-form" : "";
  if (jump && app.querySelector(jump)) { app.querySelector(jump).scrollIntoView({ block: "center" }); if (jump === "#l-text") app.querySelector(jump).focus({ preventScroll: true }); }
  app.querySelector(".exp-btns").onclick = (e) => { const b = e.target.closest("[data-exp]"); if (b) exportOne(r, s, b.dataset.exp, b.closest(".card").querySelector(".sum-slot")); };
  app.querySelector("#late").onsubmit = async (e) => {
    e.preventDefault();
    const v = (q) => app.querySelector(q).value;
    try { await api("/api/late-entry", { id, noteId, text: v("#l-text"), reason: v("#l-why"), author: v("#l-who") }); toast("Saved"); visit(id, noteId); } catch (err) { fail(err); }
  };
}

// ---------- Evidence pack for BCC: every session in date order with its proof, printable ----------
async function evidence(id) {
  await load();
  const r = find(id), today = dayFor(r), list = sessions(r).sort((a, b) => a.date.localeCompare(b.date));
  const qs = quarters(r.moveIn, today).map((q) => ({ ...q, ...contactCounts(r, q.start, q.end) }));
  const won = list.filter((s) => s.outcome === "Outcome achieved");
  app.innerHTML = `<div class="row between no-print"><a class="back" href="#/residents/${id}/sessions">${icon("back", 20)} ${esc(r.name)}: sessions</a><button class="btn" id="pdf">Save as PDF</button></div>
  <div class="card"><div class="label">Evidence pack · ${esc(nice(today))}</div><h1>${esc(r.name)}</h1><div class="muted">${esc(r.room)} · key worker ${esc(r.worker)} · moved in ${esc(nice(r.moveIn))}${r.archived ? ` · moved out ${esc(nice(r.archived.date))}` : ""} · fictional prototype data</div>
    <table class="tbl"><tr><th>Quarter</th><th>Dates</th><th>Meetings</th><th>Calls</th><th>Missed</th></tr>${qs.map((q) => `<tr><td>Q${q.q}</td><td>${esc(nice(q.start))} to ${esc(nice(q.end))}</td><td>${q.meet}</td><td>${q.calls}</td><td>${q.missed}</td></tr>`).join("")}</table></div>
  <div class="card"><h2>Outcomes achieved (${won.length})</h2>${won.map((s) => `<div>• ${esc(nice(s.date))}: ${esc(s.outcomeText || s.title)} <span class="muted">(${s.proofs.length ? s.proofs.map((p) => esc(p.name)).join(", ") : esc(s.proof || "proof noted")})</span></div>`).join("") || `<div class="muted">None with proof yet.</div>`}</div>
  <div class="card"><h2>All sessions</h2>${list.map((s) => `<div class="ev"><div class="row between"><b>${esc(nice(s.date))} · ${esc(s.title)}</b>${outPill(s.outcome)}</div><div class="muted">${esc(s.type)} · ${esc(s.worker)}${s.risk ? ` · ${esc(s.risk)}` : ""}${s.late ? " · written late" : ""}</div><div>${esc(s.text)}</div>
    ${s.lateEntries.map((l) => `<div class="late"><b>LATE ENTRY ${esc(nice(l.date))}, ${esc(l.author)}:</b> ${esc(l.text)} <span class="muted">(${esc(l.reason)})</span></div>`).join("")}
    <div class="muted">Proof: ${s.proofs.length ? s.proofs.map((p) => `${esc(p.name)}${p.sha256 ? ` (SHA-256 ${p.sha256.slice(0, 12)}…, ${esc(at(p.uploadedAt))}, ${esc(p.by)})` : ""}`).join("; ") : esc(s.proof || "none")}</div></div>`).join("") || `<div class="muted">No sessions yet.</div>`}</div>`;
  app.querySelector("#pdf").onclick = () => {
    const old = document.title;
    document.title = `${r.name} - Evidence pack - ${today}`; // used as the PDF file name
    addEventListener("afterprint", () => (document.title = old), { once: true });
    print();
  };
}

// ---------- Resident page: header, journey map on top, four tabs; profile summary in the side panel ----------
const TABS = { sessions: "Sessions", actions: "Actions", notes: "Notes", files: "Files", audit: "Audit" };
const level = (s) => (s >= 7 ? "hi" : s >= 5 ? "mid" : "lo");
const planGaps = (r) => (r.roadmap.gaps.length ? `<div class="card warn"><div class="label">To check with your manager</div>${r.roadmap.gaps.map((g) => `<div>${esc(g)}</div>`).join("")}<div class="muted">The weekly stops are suggestions to agree with ${esc(first(r))}. Check them against the original risk assessment.</div></div>` : "");
const PANELS = {
  sessions: sessionsPanel,
  actions: () => `<div id="todo" class="stack"></div>`,
  notes: (r) => (r.notes.length ? [...r.notes].reverse().map((n) => `<div class="card"><div class="row between"><div><b>${esc(nice(n.date))}</b> · ${esc(n.worker)}</div>
    <div class="row">${n.aiAssisted ? `<span class="pill soft">AI-assisted, signed</span>` : ""}${n.created && n.created !== n.date ? `<span class="pill AMBER">Written ${esc(nice(n.created))}</span>` : ""}${rag(n.rag, n.score != null ? ` ${n.score}/20` : "")}</div></div>
    <div>${esc(n.text)}</div>${(n.lateEntries ?? []).map((l) => `<div class="late"><b>LATE ENTRY ${esc(nice(l.date))}, ${esc(l.author)}:</b> ${esc(l.text)} <span class="muted">(${esc(l.reason)})</span></div>`).join("")}</div>`).join("") : empty("No notes yet.")),
  files: (r) => `<div id="fb"></div><h2>Signed forms (SD-1, SD-9, SD-11)</h2>${formsPanel(r)}`,
  audit: (r) => (r.audit ? `<div class="card banner ${r.audit.rag}"><div class="row between"><div class="label">Last audit · ${esc(nice(r.audit.today))}</div>${ring(r.audit.total, 20, r.audit.rag)}</div>
    ${r.audit.autoRed.length ? `<div class="alert">Automatic RED: ${r.audit.autoRed.map(esc).join(" ")}</div>` : ""}<div>${esc(r.audit.summary)}</div>
    <div class="muted">${plural(r.audit.actions.length, "action")} · ${plural((r.audit.findings ?? r.audit.flags).length, "finding")} · ${plural(r.audit.gaps.reduce((s, g) => s + g.weeks, 0), "week")} with no note</div>${btn(`#/audit/${r.id}`, "Open full audit")}</div>`
    : empty("This file has not been audited yet.", btn(`#/audit/${r.id}`, "Run audit"))),
};
const addMonths = (d, m) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCMonth(x.getUTCMonth() + m); return x.toISOString().slice(0, 10); };

// Right panel: profile summary, top risks, next step, key dates. Docked on wide screens, a sheet on smaller ones.
const panelOpen = () => localStorage.getItem("panel") !== "closed";
function renderPanel(r) {
  const panel = document.getElementById("panel"), next = openItems(r), lastStep = r.notes.at(-1) && nextStep(r.notes.at(-1));
  const review = [3, 6, 9, 12].map((m) => addMonths(r.moveIn, m)).find((d) => d >= isoToday());
  panel.innerHTML = `<div class="row between"><h2>Profile</h2><button class="icon-btn" id="panel-close" aria-label="Close profile panel" data-tip="Close">${icon("close", 20)}</button></div>
    <div id="pp-slot">${avatar(r, "xxl")}</div>
    ${flagCard(r)}
    <dl class="dl"><dt>Age</dt><dd>${r.age}</dd><dt>Room</dt><dd>${esc(r.room)}</dd><dt>Moved in</dt><dd>${esc(nice(r.moveIn))}${r.archived ? "" : ` (week ${r.weeksIn})`}</dd><dt>Key worker</dt><dd>${esc(r.worker)}</dd>
      <dt>Referral</dt><dd>${esc(r.tenancy?.referral ?? "Not on file")}</dd><dt>Licence</dt><dd>${r.tenancy?.licenceSigned ? esc(nice(r.tenancy.licenceSigned)) : "<b>Not on file</b>"}</dd>
      <dt>HB claim</dt><dd>${r.hbClaim ? `${esc(r.hbClaim.name)}, from ${esc(nice(r.hbClaim.from))}` : "<b>Not on file</b>"}</dd><dt>Prefers</dt><dd>${esc(r.preferences)}</dd></dl>
    <div class="label">Top risks (SD-9)</div>${[...r.risks].sort((a, b) => b.score - a.score).slice(0, 4).map((k) => `<div><div class="row between"><span>${esc(k.name)}</span><b>${k.score}/10</b></div><div class="meter ${level(k.score)}"><div style="width:${k.score * 10}%"></div></div>
      <div class="muted">${k.plan ? `Plan agreed ${esc(nice(k.plan))}` : k.score >= 5 ? `<b class="bad">No risk management plan</b>` : "No plan"}</div></div>`).join("")}
    <div class="label">Next step</div>${next.length ? next.map((x) => `<div>• ${esc(x.text)}${x.due ? ` <span class="${x.due < isoToday() ? "warn-text" : "muted"}">(${esc(nice(x.due))})</span>` : ""}</div>`).join("") : `<div>${esc(lastStep || "None agreed yet.")}</div>`}
    <div class="label">Key dates</div><dl class="dl">${r.archived ? `<dt>Moved out</dt><dd>${esc(nice(r.archived.date))}</dd>` : `<dt>Next review</dt><dd>${review ? esc(nice(review)) : "–"}</dd>`}<dt>BCC deadline</dt><dd>${r.deadline ? esc(nice(r.deadline)) : "Not set"}</dd></dl>
    <div class="label">Background</div><div class="muted">${esc(r.summary)}</div>
    <a href="#/journey/${r.id}">${esc(first(r))}'s view: My journey</a>`;
  panel.hidden = false;
  if (canAdd()) photoPicker(panel.querySelector("#pp-slot"), avatar(r, "xxl"), { path: "/api/photo", body: { id: r.id }, consent: true, current: r.photo, done: () => dispatchEvent(new HashChangeEvent("hashchange")) });
  document.body.classList.toggle("panel-open", panelOpen() && matchMedia("(min-width: 1280px)").matches);
  panel.querySelector("#panel-close").onclick = () => { localStorage.setItem("panel", "closed"); document.body.classList.remove("panel-open", "sheet-open"); };
}

function archiveCard(r) {
  const a = r.archived, log = r.archiveLog ?? [];
  const history = log.length ? `<details class="arch-log"><summary>Archive history (${log.length})</summary>${log.map((x) => `<div>${esc(at(x.at))} · <b>${x.action === "archived" ? "Archived" : "Unarchived"}</b> by ${esc(x.by)} (${esc(x.role)})${x.action === "archived" ? `: ${esc(REASONS[x.reason])}, moved out ${esc(nice(x.date))}${x.note ? `. ${esc(x.note)}` : ""}` : `: ${esc(x.reason)}`}</div>`).join("")}</details>` : "";
  if (!a) return history ? `<div class="card">${history}</div>` : "";
  return `<div class="card arch-banner" role="note"><div class="row between"><div><b>Archived: moved out ${esc(nice(a.date))}</b><div class="muted">${esc(REASONS[a.reason])}${a.note ? `: ${esc(a.note)}` : ""} · archived by ${esc(a.by)}</div></div>${isManager() ? `<button class="btn ghost" id="unarch-open">Unarchive</button>` : ""}</div>
    <div class="muted">Their room is free. This file is read-only: notes, proofs, audits and plans are kept as they were. The audit and evidence pack still work, ending on the move-out date.</div>${history}<div id="arch-form"></div></div>`;
}
function archiveWire(r) {
  const box = () => app.querySelector("#arch-form"), u = user(), today = isoToday();
  const show = (html, send) => {
    box().innerHTML = html;
    const form = box().querySelector("form"), v = (s) => form.querySelector(s).value;
    form.querySelector("input, select").focus();
    form.querySelector(".cancel").onclick = () => (box().innerHTML = "");
    form.onsubmit = async (e) => {
      e.preventDefault();
      form.querySelector(".alert")?.remove();
      try { await send(v); toast("Saved"); route(); } catch (err) { form.insertAdjacentHTML("afterbegin", `<div class="alert" role="alert">${esc(err.message)}</div>`); }
    };
  };
  const by = `<div><label for="a-by">Your name</label><input id="a-by" required maxlength="80" value="${esc(u.name)}"></div>`;
  const open = app.querySelector("#arch-open"), un = app.querySelector("#unarch-open");
  if (open) open.onclick = () => show(`<form class="card stack arch-form"><h2>Archive ${esc(r.name)}</h2><div class="muted">Use this when they move out. Their room becomes free. Nothing in their file is deleted or changed, and it stays viewable.</div>
      <div class="grid"><div><label for="a-date">Move-out date</label><input type="date" id="a-date" required min="${esc(r.moveIn)}" max="${today}" value="${today}"></div>
      <div><label for="a-why">Reason</label><select id="a-why">${Object.entries(REASONS).map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</select></div></div>
      <div class="grid"><div><label for="a-note">Note</label><div class="muted">One line. Needed if the reason is Other.</div><input id="a-note" maxlength="200"></div>${by}</div>
      <div class="actions"><button class="btn">Archive and free the room</button><button type="button" class="btn ghost cancel">Cancel</button></div></form>`,
    (v) => api("/api/archive", { id: r.id, date: v("#a-date"), reason: v("#a-why"), note: v("#a-note"), by: v("#a-by"), role: u.role }));
  if (un) un.onclick = () => show(`<form class="stack arch-form"><h2>Unarchive ${esc(r.name)}</h2><div class="muted">They go back into ${esc(r.room)}, if it is still free.</div>
      <div class="grid"><div><label for="a-why">Reason</label><input id="a-why" required maxlength="200"></div>${by}</div>
      <div class="actions"><button class="btn">Unarchive</button><button type="button" class="btn ghost cancel">Cancel</button></div></form>`,
    (v) => api("/api/unarchive", { id: r.id, reason: v("#a-why"), by: v("#a-by"), role: u.role }));
}

async function person(id, tab) {
  await load();
  const r = find(id);
  if (!r) return (location.hash = "#/residents");
  if (!TABS[tab]) tab = "sessions";
  const gone = !!r.archived, live = !gone && canAdd();
  app.classList.toggle("is-archived", gone);
  const meta = `${r.audit ? rag(r.audit.rag, ` ${r.audit.total}/20`) : `<span class="pill soft">Not audited</span>`}<span class="muted">${esc(r.room.split(",")[0])}</span>${gone ? `<span class="pill soft">Archived</span>` : ""}<div class="stay-line">${esc(gone ? `Stayed ${stayLength(r.moveIn, r.archived.date).replace(" in", "")} · moved out ${nice(r.archived.date)}` : stayLine(r, isoToday()))}</div>`;
  app.innerHTML = `${headHtml(r, meta, !gone && isManager() ? `<button class="btn ghost" id="arch-open">Archive</button>` : "")}
  ${archiveCard(r)}${gone ? "" : `<div id="arch-form"></div>`}
  ${r.roadmap ? mapHtml(r, `<details class="card progress-more"><summary>Plan and progress details</summary>${planGaps(r)}${journeyScale(r)}${progress(r)}
      ${live ? `<div class="row between"><div class="muted">At a review, or when this plan no longer fits, start the next one. This plan is kept as a completed chapter.</div>${btn(`#/roadmap/${id}?new=1`, "Start a new plan", true)}</div>` : ""}</details>`)
    : `<section class="map-top" aria-label="Journey map">${gone ? empty(`No weekly plan was running when ${first(r)} moved out.`) : empty(`${plans(r).length ? `Plan ${plans(r).length} is complete. ` : ""}No weekly plan yet. Build one to see the journey map.`, btn(`#/roadmap/${id}`, plans(r).length ? `Build plan ${plans(r).length + 1}` : "Build weekly plan"))}</section>`}
  <nav class="tabs" aria-label="${esc(first(r))}'s file">${Object.entries(TABS).map(([k, label]) => `<a href="#/residents/${id}/${k}"${k === tab ? ' aria-current="page"' : ""}>${label}${k === "sessions" || k === "notes" ? ` <span class="count">${r.notes.length}</span>` : k === "files" ? ` <span class="count">${r.proofs.length}</span>` : k === "actions" ? ` <span class="count">${todoCount(r)}</span>` : ""}</a>`).join("")}</nav>
  <div id="tab-body" class="stack">${PANELS[tab](r)}</div>`;
  renderPanel(r);
  askResident(app, r);
  archiveWire(r);
  wireHead(app);
  if (tab === "actions") todoView(app.querySelector("#todo"), r, () => person(id, "actions"));
  if (tab === "files") {
    fileBrowser(app.querySelector("#fb"), { residents: everyone(), load: async () => (await load(), everyone()), resident: id });
    formsWire(r);
    if (location.hash.endsWith("#upload")) app.querySelector("#proof-form").scrollIntoView();
  }
  if (tab === "sessions") sessionsWire(r);
  if (r.roadmap) wireMap(app, r);
  playRings();
}

// ---------- Roadmap ----------
async function roadmap(id, query = "") {
  await load();
  const r = find(id), n = plans(r).filter((p) => !p.current).length + 1;
  if (!r.roadmap || new URLSearchParams(query).has("new")) {
    let weeks = 12;
    app.innerHTML = `${back(r)}<h1>Build plan ${r.roadmap ? n + 1 : n}</h1><div class="card"><div class="muted">Uses the needs assessment, risk assessment and support plan on file. Highest risks come first.</div>
      ${r.roadmap ? `<div class="card warn"><div>Plan ${n} ends today and is kept on the journey map as a completed chapter, with its weeks, outcomes and proof.</div></div>` : ""}
      <div class="seg" role="group" aria-label="Plan length">${[4, 8, 12].map((n) => `<button data-n="${n}" aria-pressed="${n === 12}">${n} weeks</button>`).join("")}</div>
      <button class="btn" id="go">Build roadmap</button></div>`;
    app.querySelectorAll(".seg button").forEach((b) => (b.onclick = () => { weeks = +b.dataset.n; app.querySelectorAll(".seg button").forEach((x) => x.setAttribute("aria-pressed", x === b)); }));
    app.querySelector("#go").onclick = async () => {
      busy("Building roadmap", "Reading risk scores, putting the highest first, writing an outcome for each week");
      try { await api("/api/plan", { id, weeks }); location.hash = `#/residents/${id}`; } catch (e) { roadmap(id).then(() => fail(e)); }
    };
    return;
  }
  location.replace(`#/residents/${id}`);
}

// ---------- My journey: the resident's own view. Plain words, large text, no scores or staff notes ----------
async function myJourney(id) {
  await load();
  const r = find(id);
  if (!r) return (location.hash = "#/");
  app.innerHTML = `${back(r)}<div class="my-journey"><h1>${esc(first(r))}'s journey</h1>
    <p>Every step you take is on this map. Tap a step to see what it is about.</p>
    ${r.roadmap ? `<div id="journey"></div>` : `<p>Your plan is being put together with your support worker.</p>`}
    ${(r.goals ?? []).length ? `<h2>Your goals</h2><ul>${r.goals.map((g) => `<li>${esc(g.text)}</li>`).join("")}</ul>` : ""}</div>`;
  if (r.roadmap) renderJourney(app.querySelector("#journey"), r, { resident: true, photo: photoUrl(r) });
}

// ---------- Get ready ----------
async function prep(id) {
  await load();
  let r = find(id);
  if (!r.prep) {
    busy("Preparing the session", "Reading the roadmap and last note, choosing the focus and questions");
    try { await api("/api/prepare", { id }); await load(); r = find(id); } catch (e) { app.innerHTML = ""; return fail(e); }
  }
  const p = r.prep;
  const list = (items, key) => items.map((x, i) => `<label class="check"><input type="checkbox" data-k="${key}${i}"><span><b>${esc(x.title)}</b><br><span class="muted">${esc(x.why)}</span></span></label>`).join("");
  app.innerHTML = `${flowBar(1, `#/residents/${id}`, id)}<h1>Get ready</h1>
  <div class="card"><div class="chips"><span class="pill">Main: ${esc(p.mainFocus)}</span>${p.checkIns.map((c) => `<span class="pill soft">Check-in: ${esc(c)}</span>`).join("")}</div>
    <div><b>Planned outcome:</b> ${esc(p.plannedOutcome)}</div><div class="muted"><b>Why this focus:</b> ${esc(p.whyThisFocus)}</div><div class="muted"><b>Where now:</b> ${esc(p.whereNow)}</div></div>
  ${flagCard(r)}
  ${openItems(r).length ? `<div class="card"><div class="label">Agreed last time (${esc(nice(openItems(r)[0].from))})</div>${openItems(r).map((x) => `<div>• ${esc(x.text)}${x.due ? ` <span class="${x.due < isoToday() ? "warn-text" : "muted"}">(due ${esc(nice(x.due))})</span>` : ""}</div>`).join("")}<div class="muted">You'll mark each one done or not in the session.</div></div>` : ""}
  ${p.proofToCollect?.length ? `<div class="card"><div class="label">Proof to collect today</div>${p.proofToCollect.map((x) => `<div>• ${esc(x)}</div>`).join("")}</div>` : ""}
  <div class="seg" role="group" aria-label="Checklists">${[["Before", p.before], ["What to bring", p.bring], ["After", p.after]].map(([t, items], i) => `<button data-t="${i}" aria-pressed="${i === 0}">${t} <span class="count">${items.length}</span></button>`).join("")}</div>
  <div class="card" data-p="0">${list(p.before, "b")}</div><div class="card" data-p="1" hidden>${list(p.bring, "w")}</div><div class="card" data-p="2" hidden>${list(p.after, "a")}</div>
  <div class="cta">${btn(`#/session/${id}`, "Start session")}</div>`;
  app.querySelectorAll(".seg button").forEach((b) => (b.onclick = () => {
    app.querySelectorAll(".seg button").forEach((x) => x.setAttribute("aria-pressed", x === b));
    app.querySelectorAll("[data-p]").forEach((c) => (c.hidden = c.dataset.p !== b.dataset.t));
  }));
}

// ---------- Session ----------
async function session(id, step = "q") {
  await load();
  const r = find(id), p = r.prep;
  if (!p) return (location.hash = `#/prep/${id}`);
  const first = r.name.split(" ")[0], carried = openItems(r);
  app.innerHTML = `${flowBar(2, `#/prep/${id}`, id)}
  <section data-step="q" class="stack"><h1>Questions</h1><div class="muted">${esc(p.plannedOutcome)}</div>
  ${p.questions.map((q, i) => `<div class="card"><label for="q${i}">${i + 1}. ${esc(q.text)}</label><span class="muted">${esc(q.forRisk)}</span><textarea id="q${i}" rows="2" placeholder="Type what ${esc(first)} said. Put their exact words in quotes."></textarea></div>`).join("")}
  <div class="cta"><a class="btn" href="#/session/${id}/did">Next: what you did</a></div></section>
  <section data-step="did" class="stack" hidden><h1>What you did</h1>
  <div class="card"><div><label for="title">Session title</label><input id="title" placeholder="e.g. GP registration: booked appointment"></div>
    <div class="grid"><div><label for="how">Contact</label><select id="how">${["In person", "Phone call", "Video call"].map((x) => `<option>${x}</option>`).join("")}</select></div>
      <div><label for="goal">Goal or risk worked on</label><select id="goal">${r.risks.map((k) => `<option${k.name === p.mainFocus ? " selected" : ""}>${esc(k.name)}</option>`).join("")}</select></div></div>
    <div class="grid"><div><label for="start">Start time</label><input id="start" type="time"></div><div><label for="end">End time</label><input id="end" type="time"></div></div>
    <div class="grid"><div><label for="loc">Location</label><input id="loc" placeholder="e.g. resident's room"></div><div><label for="interp">Interpreter (name, if used)</label><input id="interp"></div></div>
    <label for="sum">Your summary: actions, referrals, applications, reference numbers</label><textarea id="sum" rows="4"></textarea>
    <label for="outcome">What changed for ${esc(first)} (one or two lines)</label><input id="outcome" placeholder="e.g. Registered with the GP; first appointment booked">
    <div class="grid"><div><label for="ostat">Outcome</label><select id="ostat"><option>Outcome achieved</option><option>In progress</option></select></div>
      <div><label for="proof">Proof saved (what and where)</label><input id="proof" placeholder="e.g. rent receipt photo in Proofs"></div></div></div>
  ${carried.length ? `<div class="card"><div class="label">Agreed last time</div>${carried.map((x, i) => `<div class="grid"><div>${esc(x.text)}${x.due ? ` <span class="muted">(due ${esc(nice(x.due))})</span>` : ""}</div><div><label class="sr" for="c${i}">Status</label><select id="c${i}"><option value="done">Done</option><option value="pending" selected>Still to do</option><option value="failed">Could not be done</option></select></div></div>`).join("")}</div>` : ""}
  <div class="card"><label for="acts">Other actions done today (one per line)</label><textarea id="acts" rows="2" placeholder="e.g. Called the GP surgery with Alex"></textarea>
    <div class="label">Next steps agreed</div>${[0, 1, 2].map((i) => `<div class="grid"><div><label class="sr" for="n${i}">Next step ${i + 1}</label><input id="n${i}" placeholder="Next step ${i + 1}"></div><div><label class="sr" for="d${i}">Due date</label><input id="d${i}" type="date"></div></div>`).join("")}
    <label for="linked">Referrals, appointments, applications (one per line: what, agency, date sent, reference, response)</label><textarea id="linked" rows="2"></textarea>
    <div><label for="who">Your name</label><input id="who" value="${esc(r.worker)}"></div></div>
  <div class="cta"><button class="btn" id="shape">Shape my note</button></div></section>`;
  // Typed answers are kept in this tab until the note is signed, so going back never loses them.
  const saved = JSON.parse(sessionStorage.getItem(`sess-${id}`) || "{}");
  app.querySelectorAll("input[id], textarea[id], select[id]").forEach((el) => { if (saved[el.id] != null) el.value = saved[el.id]; });
  app.oninput = app.onchange = (e) => { if (e.target.id) { saved[e.target.id] = e.target.value; sessionStorage.setItem(`sess-${id}`, JSON.stringify(saved)); } };
  stepper(`session/${id}`, { q: [2, "Questions", `#/prep/${id}`], did: [3, "What you did", `#/session/${id}`] }, step);
  liveFlags(app, r, residents);
  app.querySelector("#shape").onclick = async () => {
    const v = (s) => app.querySelector(s).value.trim();
    const mins = (t) => (t ? +t.slice(0, 2) * 60 + +t.slice(3) : null), len = mins(v("#end")) - mins(v("#start"));
    const actions = [...carried.map((x, i) => ({ text: x.text, status: v(`#c${i}`) })), ...v("#acts").split("\n").filter((x) => x.trim()).map((text) => ({ text: text.trim(), status: "done" }))];
    const body = { id, answers: p.questions.map((q, i) => ({ q: q.text, a: v(`#q${i}`) })), summary: v("#sum"), how: v("#how"), duration: v("#start") && v("#end") && len > 0 ? `${len} minutes (${v("#start")} to ${v("#end")})` : "", proof: v("#proof"), worker: v("#who"),
      title: v("#title"), goal: v("#goal"), start: v("#start"), end: v("#end"), location: v("#loc"), interpreter: v("#interp"), outcome: v("#outcome"), outcomeStatus: v("#ostat"), actions,
      nextSteps: [0, 1, 2].map((i) => ({ text: v(`#n${i}`), due: v(`#d${i}`) })).filter((x) => x.text), linked: v("#linked") };
    if (!body.summary) return alertInline("Add a short summary of what you did.");
    if (v("#start") && v("#end") && len <= 0) return alertInline("The end time must be after the start time.");
    app.oninput = app.onchange = null;
    sessionStorage.setItem("draftWorker", body.worker);
    busy("Shaping your note", "Using only what you typed, then checking it against the audit");
    try { await api("/api/write", body); location.hash = `#/check/${id}`; } catch (e) { session(id, "did").then(() => fail(e)); }
  };
}
const alertInline = (msg) => fail(new Error(msg));

// ---------- Session flow: Get ready → Questions → What you did → Check note → Sign ----------
const flowBar = (n, backHref, id) => `<div class="flow-bar"><a class="icon-btn" id="flow-back" href="${backHref}" aria-label="Back" data-tip="Back">${icon("back")}</a>
  <div class="flow-step"><span class="muted" id="flow-n">Step ${n} of 5</span><b id="flow-name">${["Get ready", "Questions", "What you did", "Check note", "Sign"][n - 1]}</b></div>
  <a class="icon-btn" href="#/residents/${id}" aria-label="Leave the session" data-tip="Leave">${icon("close")}</a></div>
  <div class="flow-prog" role="progressbar" aria-label="Session progress" aria-valuemin="1" aria-valuemax="5" aria-valuenow="${n}"><div style="transform:scaleX(${n / 5})"></div></div>`;
// Steps inside one page switch by URL (so Back works) without re-rendering, so nothing typed is lost.
function stepper(view, steps, current) {
  app.dataset.view = view;
  app.stepTo = (key) => {
    const k = steps[key] ? key : Object.keys(steps)[0], [n, name, backHref] = steps[k];
    app.querySelectorAll("[data-step]").forEach((s) => (s.hidden = s.dataset.step !== k));
    app.querySelector("#flow-n").textContent = `Step ${n} of 5`;
    app.querySelector("#flow-name").textContent = name;
    app.querySelector("#flow-back").href = backHref;
    const bar = app.querySelector(".flow-prog");
    bar.setAttribute("aria-valuenow", n);
    bar.firstElementChild.style.transform = `scaleX(${n / 5})`;
    window.scrollTo(0, 0);
    app.querySelector(`[data-step="${k}"] h1`)?.focus();
  };
  app.querySelectorAll("[data-step] h1").forEach((h) => (h.tabIndex = -1));
  app.stepTo(current);
}

// ---------- Check and sign ----------
async function check(id, step = "note") {
  await load();
  const r = find(id), d = r.draft;
  if (!d) return (location.hash = `#/residents/${id}`);
  const { note, audit } = d;
  app.innerHTML = `${flowBar(4, `#/session/${id}/did`, id)}
  <section data-step="note" class="stack"><h1>Check your note</h1>
  ${note.safeguardingFlag ? `<div class="alert" role="alert">Safeguarding: ${esc(note.safeguardingMessage)}</div>` : ""}
  ${d.input.proof ? "" : `<div class="card warn"><div class="label">No proof saved</div><div>Any outcome in this note will count as talk only until proof is saved. <a href="#/session/${id}">Add proof</a></div></div>`}
  <div class="card"><div class="row between">${ring(audit.total, 20, audit.rag)}</div>
    ${audit.fixBeforeApproval.length ? `<div class="label">Fix before approval</div>${audit.fixBeforeApproval.map((f) => `<div>• ${esc(f)}</div>`).join("")}` : "<div>Ready to approve.</div>"}
    ${audit.goodPractice.map((g) => `<div class="muted good-line">${icon("check", 20)} ${esc(g)}</div>`).join("")}</div>
  <div class="card"><div class="muted shape-status" role="status">Shaping your note…</div><div class="key"><span class="w">From what you did</span><span class="r">From ${esc(r.name.split(" ")[0])}'s answers</span><span class="b">Both</span></div>
    ${note.sections.map((s, i) => `<div class="src ${s.source}" style="animation:up .35s ${150 + i * 160}ms ease-out both"><div class="label">${esc(s.heading)}</div>${esc(s.text)}</div>`).join("")}
    <div class="src plan" style="animation:up .35s ${150 + note.sections.length * 160}ms ease-out both"><div class="label">Next step</div>${esc(note.nextStep)}</div>
    <div class="muted">AI-assisted, written from the worker's answers.</div></div>
  ${note.questionsBeforeApproval.length ? `<div class="card"><div class="label">Questions before you approve</div>${note.questionsBeforeApproval.map((q) => `<div>• ${esc(q)}</div>`).join("")}<a href="#/session/${id}">Go back and add answers</a></div>` : ""}
  <div class="cta">${audit.rag === "RED" ? `<a class="btn" href="#/session/${id}/did">RED: go back and fix</a>` : `<a class="btn" href="#/check/${id}/sign">Next: sign</a>`}</div></section>
  <section data-step="sign" class="stack" hidden><h1>Sign</h1>
  <div class="card"><div class="label">Summary for the CRM</div><div class="muted">This is what will be copied into the CRM. Check it too.</div><div class="crm-text">${esc(note.crmSummary || "No summary.")}</div></div>
  <div class="card"><label class="check"><input type="checkbox" id="ok"><span>I have read this note and the summary. They are accurate and only say what happened.</span></label></div>
  <div class="cta"><button class="btn" id="approve" disabled>${audit.rag === "RED" ? "RED notes cannot be approved" : "Approve and sign"}</button></div></section>`;
  stepper(`check/${id}`, { note: [4, "Check note", `#/session/${id}/did`], sign: [5, "Sign", `#/check/${id}`] }, step);
  noteFlags(app, r, residents, () => check(id, "note"));
  playRings();
  const status = app.querySelector(".shape-status");
  setTimeout(() => (status.textContent = "Note ready to check"), calm.matches ? 0 : 500 + note.sections.length * 160);
  const ok = app.querySelector("#ok"), btn = app.querySelector("#approve");
  ok.onchange = () => (btn.disabled = !ok.checked || audit.rag === "RED");
  btn.onclick = async () => {
    try {
      const { crmSummary } = await api("/api/approve", { id, signedBy: sessionStorage.getItem("draftWorker") || r.worker });
      sessionStorage.removeItem(`sess-${id}`);
      app.dataset.view = "";
      app.innerHTML = `<div class="card done-card"><svg class="done-tick" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10" pathLength="1"/><path d="M7 12.5l3.2 3L17 9" pathLength="1"/></svg><h2 tabindex="-1">Note saved</h2><div class="muted">The next session's questions will be built from this note, for any worker.</div><div style="width:100%;text-align:left"><div class="label">Summary for the CRM</div><textarea id="crm" rows="6">${esc(crmSummary || "")}</textarea></div><div class="actions" style="width:100%"><button class="btn" id="copy">Copy summary</button><a class="btn ghost" href="#/residents/${id}/sessions">See all notes</a></div></div>`;
      toast("Saved");
      app.querySelector(".done-card h2").focus();
      const copy = app.querySelector("#copy"), box = app.querySelector("#crm");
      copy.onclick = async () => {
        try { await navigator.clipboard.writeText(box.value); copy.textContent = "Copied"; toast("Copied"); } catch { box.select(); copy.textContent = "Selected: press Ctrl+C"; }
      };
    } catch (e) { fail(e); }
  };
}

// ---------- Support audit (whole file, printable): see auditview.js ----------
const audit = (id) => auditPage(id, { app, api, load, find, esc, nice, back, busy, fail });

// ---------- Dashboard ----------
async function dashboard() {
  const d = await api("/api/dashboard");
  await loadProps();
  const scored = d.rag.GREEN + d.rag.AMBER + d.rag.RED, w = (n) => `${(n / (scored || 1)) * 100}%`;
  await load();
  const today = isoToday(), red = residents.filter((r) => r.audit?.rag === "RED").length;
  const stat = (label, value, sub = "") => `<div class="card stat"><div class="muted">${label}</div><div class="big">${value}</div>${sub ? `<div class="muted">${esc(sub)}</div>` : ""}</div>`;
  const all = residents.flatMap((r) => alerts(r, today).map((a) => ({ ...a, r })));
  const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : "–");
  app.innerHTML = `<div class="row between"><h1>Dashboard</h1>${addBtn()}</div>
  <div class="grid stats">${stat("Properties", properties.length)}${stat("Residents", d.residents)}${stat("Notes on file", d.notes)}${stat("No roadmap yet", d.noRoadmap.length)}${stat("Files audited RED", red)}</div>
  <div class="card"><div class="row between"><h2>Properties</h2><div class="row">${canAdd() ? `<a href="#/property/new">Add property</a>` : ""}<a href="#/residents">See all residents</a></div></div><div class="scroll"><table class="tbl num"><tr><th>Property</th><th>Rooms</th><th>Free rooms</th><th>No contact for over 7 days</th><th>No roadmap</th><th>Audited RED</th></tr>
    ${[...properties].sort((a, b) => a.name.localeCompare(b.name)).map((p) => {
      const list = residents.filter((r) => r.property === p.name), n = (f) => list.filter(f).length, show = (x) => (x ? `<b class="bad">${x}</b>` : "0");
      return `<tr><td><a href="#/property/${esc(p.id)}">${esc(p.name)}</a></td><td>${occ(p)}</td><td class="text">${p.free.length ? esc(p.free.join(", ")) : "Full"}</td><td>${show(n((r) => notSeenForAWeek(r, today)))}</td><td>${show(n((r) => !r.roadmap))}</td><td>${show(n((r) => r.audit?.rag === "RED"))}</td></tr>`;
    }).join("")}</table></div></div>
  <div class="card"><h2>Alerts <span class="count">${all.length}</span></h2>${all.length ? `<div class="scroll"><table class="tbl"><tr><th>Resident</th><th>Alert</th><th>Detail</th></tr>${all.map((a) => `<tr><td><a href="#/residents/${a.r.id}/sessions">${esc(a.r.name)}</a></td><td>${esc(a.kind)}</td><td>${a.noteId ? `<a href="#/visit/${a.r.id}/${a.noteId}">${esc(a.text)}</a>` : esc(a.text)}</td></tr>`).join("")}</table></div>` : `<div class="muted">No alerts.</div>`}</div>
  <div class="card"><h2>Workers</h2><div class="muted">Expected: one contact for each full week since a resident moved in (a resident in their first week expects none yet). Extra contacts count, so a worker can be above what is expected. Missed visits do not count as contact. Hover a figure to see each resident.</div><div class="scroll"><table class="tbl num text-last"><tr><th>Worker</th><th>Residents</th><th>Contacts</th><th>With proof</th><th>Overdue actions</th><th>No contact for over 7 days</th></tr>
    ${workerStats(residents, today).map((w) => `<tr><td>${esc(w.worker)}</td><td>${w.residents}</td><td title="${esc(w.each.map((x) => `${x.name}: ${x.done} of ${x.expected}`).join("; "))}">${w.done} of ${w.expected} expected${w.expected ? ` <span class="muted">(${w.done >= w.expected ? "on track" : pct(w.done, w.expected)})</span>` : ""}</td><td>${pct(w.withProof, w.done)}${w.done ? ` <span class="muted">(${w.withProof} of ${w.done})</span>` : ""}</td><td>${w.overdue ? `<b class="bad">${w.overdue}</b>` : 0}</td><td>${w.noContact.map((x) => `<a href="#/residents/${x.id}/sessions">${esc(x.name)}</a> (${x.days == null ? "never seen" : `${x.days} days`})`).join(", ") || "None"}</td></tr>`).join("")}</table></div></div>
  <div class="card"><h2>Note quality</h2><div class="muted">Notes written in the app are scored when they are signed. ${scored} of ${d.notes} notes are scored.</div>
    <div class="chips">${rag("GREEN", ` ${d.rag.GREEN}`)}${rag("AMBER", ` ${d.rag.AMBER}`)}${rag("RED", ` ${d.rag.RED}`)}</div>
    <div class="ragbar"><div style="width:${w(d.rag.GREEN)};background:var(--green)"></div><div style="width:${w(d.rag.AMBER)};background:var(--amber)"></div><div style="width:${w(d.rag.RED)};background:var(--red)"></div></div></div>
  <div class="card"><h2>Recent notes</h2>${d.recent.length ? d.recent.map((n) => `<a class="line" href="#/residents/${n.id}/sessions"><div class="row between"><div><b>${esc(n.resident)}</b> · ${esc(nice(n.date))} · ${esc(n.worker)}</div>${rag(n.rag, n.score != null ? ` ${n.score}/20` : "")}</div><div class="muted clamp">${esc(n.text)}</div></a>`).join("") : `<div class="muted">No notes yet.</div>`}</div>`;
  app.querySelector(".stats").insertAdjacentHTML("afterend", flagRollup(residents));
  app.querySelector(".stats").insertAdjacentHTML("afterend", await daySummary(api));
  requestAnimationFrame(() => app.querySelectorAll("[data-w]").forEach((el) => (el.style.width = el.dataset.w)));
}

// ---------- Today: who to see, one big card each ----------
async function todayPage() {
  const today = isoToday(), u = user();
  const mine = u.role === "worker" ? residents.filter((r) => r.worker === u.name) : residents;
  const list = (g) => mine.filter((r) => groupFor(r, today) === g);
  const card = (r) => {
    const d = sinceContact(r, today);
    const focus = r.prep?.mainFocus ?? openItems(r)[0]?.text ?? [...r.risks].sort((a, b) => b.score - a.score)[0]?.name ?? "First visit";
    return `<div class="card today-card"><div class="row">${avatar(r, "md")}<div><h2><a href="#/residents/${r.id}">${esc(r.name)}</a></h2><div class="muted">${esc(r.room.split(",")[0])} · ${d === null ? "Never seen" : d === 0 ? "Seen today" : `Last seen ${d} day${d > 1 ? "s" : ""} ago`}</div></div></div>
      <div><span class="label">Focus</span> ${esc(focus)}</div>
      <div class="cta-inline">${r.prep ? btn(`#/session/${r.id}`, "Start session") : r.roadmap ? btn(`#/prep/${r.id}`, "Get ready") : btn(`#/roadmap/${r.id}`, "Build plan")}</div></div>`;
  };
  const due = list("today"), late = list("attention");
  app.innerHTML = `<div><h1>Today</h1><div class="muted">${esc(nice(today))}${u.role === "worker" ? ` · ${esc(u.name)}'s residents` : ""}</div></div>
  <h2>Due today <span class="count">${due.length}</span></h2>${due.map(card).join("") || `<div class="card empty"><div class="muted">Nobody's weekly visit falls due today.</div></div>`}
  <h2>Needs attention <span class="count">${late.length}</span></h2>${late.map(card).join("") || `<div class="card empty"><div class="muted">Nobody needs attention.</div></div>`}
  <div class="muted">No appointment times yet: the list is worked out from each resident's last contact and agreed next steps.</div>`;
  app.querySelector("h1").parentElement.insertAdjacentHTML("afterend", await todayCard(api));
  stagger(app.querySelectorAll(".today-card"));
}

// ---------- Settings: role and name for this prototype ----------
async function settingsPage() {
  const u = user();
  app.innerHTML = `<h1>Settings</h1><form class="card" id="set"><h2>You</h2>
    <div class="muted">Prototype: there is no sign-in yet. Pick a role to see the app as that person would.</div>
    <div><label for="s-name">Your name</label><input id="s-name" list="s-workers" value="${esc(u.name)}"><datalist id="s-workers">${[...new Set(residents.map((r) => r.worker))].map((w) => `<option value="${esc(w)}">`).join("")}</datalist></div>
    <fieldset class="roles"><legend>Role</legend>${Object.entries(ROLES).map(([k, x]) => `<label class="check"><input type="radio" name="role" value="${k}"${k === u.role ? " checked" : ""}><span><b>${x.label}</b><br><span class="muted">Sees: ${x.rail.map((i) => i[0].toUpperCase() + i.slice(1)).join(", ")}</span></span></label>`).join("")}</fieldset>
    <div class="cta-inline"><button class="btn">Save</button></div></form>
  <div class="card"><h2>Your photo</h2><div class="muted">Shown next to your name in this app. Cropped to a square in your browser; location data is removed.</div><div id="me-photo"></div></div>
  <div class="card"><h2>Appearance</h2><div class="muted">Dark mode is easier on the eyes at night. Saved in this browser straight away.</div>
    <div class="seg" role="group" aria-label="Theme">${[["light", "Light", "sun"], ["dark", "Dark", "moon"], ["", "Match device", "device"]].map(([k, l, i]) => `<button type="button" data-theme-pick="${k}" aria-pressed="${theme() === k}">${icon(i, 20)} ${l}</button>`).join("")}</div></div>`;
  const face = staffPhotoUrl(u.name) ? `<img class="avatar xxl" src="${staffPhotoUrl(u.name)}" alt="${esc(u.name)}">` : `<span class="avatar xxl">${esc(initials(u.name))}</span>`;
  photoPicker(app.querySelector("#me-photo"), face, { path: "/api/staff-photo", body: {}, consent: false, current: staffPhotoUrl(u.name), done: () => dispatchEvent(new HashChangeEvent("hashchange")) });
  app.querySelectorAll("[data-theme-pick]").forEach((b) => (b.onclick = () => {
    setTheme(b.dataset.themePick);
    app.querySelectorAll("[data-theme-pick]").forEach((x) => x.setAttribute("aria-pressed", x === b));
  }));
  app.querySelector("#set").onsubmit = (e) => {
    e.preventDefault();
    setUser({ name: app.querySelector("#s-name").value.trim() || "Jo Bloggs", role: app.querySelector("[name=role]:checked").value });
    toast("Saved");
    location.hash = "#/";
  };
}

// ---------- Files: Drive-style browser across all residents (see files.js) ----------
async function filesPage() {
  app.innerHTML = `<h1>Files</h1><div id="fb"></div>`;
  fileBrowser(app.querySelector("#fb"), { residents, load });
}

// ---------- Audits: every resident's file audit ----------
async function auditsPage() {
  const list = [...residents].sort((a, b) => ({ RED: 0, AMBER: 1, GREEN: 2 }[a.audit?.rag] ?? -1) - ({ RED: 0, AMBER: 1, GREEN: 2 }[b.audit?.rag] ?? -1));
  const n = (k) => residents.filter((r) => (r.audit?.rag ?? "none") === k).length;
  app.innerHTML = `<div class="row between"><h1>Audits</h1><div class="row"><a class="btn" href="#/dayaudit">Today's audit</a><a class="btn ghost" href="#/workers">Workers</a><a class="btn ghost" href="#/supportlog">Analyse support log</a></div></div><div class="chips"><span class="pill soft">Not audited ${n("none")}</span>${rag("RED", ` ${n("RED")}`)}${rag("AMBER", ` ${n("AMBER")}`)}${rag("GREEN", ` ${n("GREEN")}`)}</div><div class="muted">Not yet audited first, then RED, AMBER, GREEN.</div>
  <div class="card"><div class="scroll"><table class="tbl"><tr><th>Resident</th><th>Worker</th><th>Result</th><th>Date</th><th></th></tr>
  ${list.map((r) => `<tr><td><a href="#/residents/${r.id}/audit">${esc(r.name)}</a></td><td>${esc(r.worker)}</td><td>${r.audit ? rag(r.audit.rag, ` ${r.audit.total}/20`) : `<span class="pill soft">Not audited</span>`}</td><td>${r.audit ? esc(nice(r.audit.today)) : "–"}</td><td><a href="#/audit/${r.id}">${r.audit ? "Open" : "Run audit"}</a></td></tr>`).join("")}</table></div></div>`;
}

// ---------- Router: the URL always matches the screen ----------
const AREA = { today: "home", residents: "residents", property: "residents", add: "add", files: "files", audits: "audits", audit: "audits", supportlog: "audits", dayaudit: "audits", workers: "audits", worker: "audits", dashboard: "dashboard", digest: "digest", ailog: "dashboard", settings: "settings", visit: "residents", evidence: "residents", journey: "residents", roadmap: "residents", prep: "flow", session: "flow", check: "flow" };
let lastPath = null;
async function route() {
  const [path, query = ""] = location.hash.split("?"), [, page = "", id, rawTab] = path.split("/"), tab = rawTab?.split("#")[0];
  if (!page) return location.replace(ROLES[user().role]?.start ?? "#/dashboard");
  if (page === "person") return location.replace(`#/residents/${id}${tab ? `/${tab}` : ""}`);
  // Moving between steps of the same session page keeps what was typed.
  if ((page === "session" || page === "check") && app.dataset.view === `${page}/${id}` && app.stepTo) return app.stepTo(tab);
  app.dataset.view = "";
  app.classList.remove("is-archived");
  app.oninput = app.onchange = null;
  const panel = document.getElementById("panel");
  panel.hidden = true;
  document.body.classList.remove("panel-open", "sheet-open", "drawer");
  try {
    await load();
    const resident = page === "residents" && id && find(id);
    renderShell(residents, AREA[page] ?? "dashboard", resident ? id : page === "visit" || page === "evidence" ? id : "", isoToday());
    document.body.classList.toggle("in-flow", AREA[page] === "flow");
    if (page === "add") await (new URLSearchParams(query).has("manual") ? addResident(query) : intakePage(app, { api, esc, icon, toast, user, loadProps, occ, residents, query, today: isoToday() }));
    else if (page === "property") await propertyPage(id, tab);
    else if (page === "today") await todayPage();
    else if (page === "settings") await settingsPage();
    else if (page === "files") await filesPage();
    else if (page === "audits") await auditsPage();
    else if (page === "supportlog") await supportLog({ app, api, residents, esc, nice, fail, busy, id });
    else if (page === "dayaudit") await dayAuditPage({ app, api, fail }, id?.split("?")[0]);
    else if (page === "workers") await workersPage({ app, api });
    else if (page === "worker") await workerPage({ app, api, fail }, id);
    else if (page === "journey") await myJourney(id);
    else if (resident) await person(id, tab);
    else if (page === "residents") await residentsPage(id, query);
    else if (page === "roadmap") await roadmap(id, query);
    else if (page === "prep") await prep(id);
    else if (page === "session") await session(id, tab);
    else if (page === "check") await check(id, tab);
    else if (page === "audit") await audit(id);
    else if (page === "visit") await visit(id, tab);
    else if (page === "evidence") await evidence(id);
    else if (page === "digest") await digestPage(app);
    else if (page === "ailog") await aiLogPage(app);
    else await dashboard();
  } catch (e) { fail(e); }
  if (!rawTab?.includes("#")) window.scrollTo(0, 0);
  highlight();
  // Switching areas: the new page fades in and rises 8px. Filters that only change the query string do not replay it.
  if (lastPath !== null && path !== lastPath && !calm.matches) app.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 180, easing: "ease-out" });
  lastPath = path;
}
addEventListener("hashchange", route);
// Something in the page's place while the first data loads, so it never flashes empty.
app.innerHTML = `<div class="card skel" aria-hidden="true"><div class="bar" style="width:38%"></div><div class="bar" style="width:92%"></div><div class="bar" style="width:76%"></div></div>`;
// Docked panel only fits on wide screens: re-check when the window is resized.
matchMedia("(min-width: 1280px)").addEventListener("change", (e) => {
  if (!document.getElementById("panel").hidden) document.body.classList.toggle("panel-open", e.matches && localStorage.getItem("panel") !== "closed");
  if (e.matches) document.body.classList.remove("sheet-open");
});
route();