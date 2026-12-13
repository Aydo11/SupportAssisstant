// Residents page at scale (1,000+ tenants): the server filters, sorts and pages (GET /api/caseload, caseload.js);
// the filters live in the address, so the back button and links work. Saved views, bulk actions on ticked tenants,
// and a summary at the top when the list is one property or one worker.
import { ask } from "/ask.js";
import { downloadHtmlPdf } from "/pdfwrite.js";
import { raiseDialog } from "/requestsview.js";
import { canOpenPage } from "/shell.js";
import { sideHtml, sideWire, folderHead, roomsPanel, emptyRooms, pickFolder, FOLDER_EDITORS } from "/folderview.js";
import { holders, workerSelect } from "/staff.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const enc = encodeURIComponent;
const short = (d) => (d ? new Date(`${d}T12:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "2-digit" }) : "");
const plural = (n, w) => `${n.toLocaleString()} ${w}${n === 1 ? "" : "s"}`;
const LEADS = ["manager", "auditor", "admin"];
const REASONS = { "moved-on": "Moved on", evicted: "Evicted", abandoned: "Abandoned", other: "Other" };
// Filters kept in the address. page, size, sort, dir and group are how it is shown, not what is picked.
const FILTER_KEYS = ["q", "folder", "property", "prop", "provider", "worker", "team", "rag", "audit", "contact", "review", "risk", "request", "filter", "archived"];
const SHOW_KEYS = ["sort", "dir", "page", "size", "group", "view"];

const here = () => new URLSearchParams(location.hash.split("?")[1] ?? "");
const go = (q) => { location.hash = `#/residents${q.size ? `?${q}` : ""}`; };
// Change some filters; anything but the page sends you back to page 1.
const setQ = (changes) => {
  const q = here();
  if (!("page" in changes)) q.delete("page");
  for (const [k, v] of Object.entries(changes)) v === "" || v == null ? q.delete(k) : q.set(k, v);
  go(q);
};
const filterKey = (q) => FILTER_KEYS.filter((k) => q.get(k)).map((k) => `${k}=${q.get(k)}`).join("&");

// Older links (the sidebar, the badge) used ?filter=mine|red|stale|archived: turned into today's filters.
function legacy(q, me) {
  const f = q.get("filter"), map = { mine: ["worker", me], red: ["rag", "RED"], stale: ["contact", "7"], archived: ["archived", "1"] }[f];
  if (!map) return false;
  q.delete("filter"); q.set(...map);
  location.replace(`#/residents?${q}`);
  return true;
}

// Ticked tenants: kept while you page through the same filters; cleared when the filters change.
let picked = { key: null, ids: new Map(), all: false };

const WORD = { GREEN: "Green", AMBER: "Amber", RED: "Red" };
export const ragPill = (x) => (x.score == null ? `<span class="pill soft">Not audited</span>` : `<span class="pill ${x.rag}" title="Audited ${esc(short(x.auditDate))}">${WORD[x.rag] ?? ""} ${x.score}/20</span>`);
export const contactCell = (x) => (x.contact == null ? `<b class="bad">Never</b>` : x.contact >= 7 ? `<b class="bad">${x.contact} days ago</b>` : x.contact === 0 ? "Today" : `${x.contact} days ago`);
export const reviewCell = (x) => (x.archived ? "–" : x.reviewStatus === "overdue" ? `<b class="bad">Overdue ${esc(short(x.review))}</b>` : x.reviewStatus === "due" ? `<span class="warn-text">${esc(short(x.review))}</span>` : esc(short(x.review)) || "–");
// [heading, sort key, cell, CSV value]
const COLS = [
  ["Name", "name", (x) => (canOpenPage(USER.role, "residents", x.id) ? `<a href="#/residents/${esc(x.id)}">${esc(x.name)}</a>` : esc(x.name)) + `${x.requestOpen ? ` <span class="pill AMBER" title="Records request open">Request</span>` : ""}${x.riskNoPlan ? ` <span class="pill RED" title="${x.riskNoPlan} risk${x.riskNoPlan > 1 ? "s" : ""} scored 5+ with no plan">No risk plan</span>` : ""}`, (x) => x.name],
  ["Property", "property", (x) => (x.propertyId ? `<button type="button" class="link-btn" data-rooms="${esc(x.propertyId)}" aria-haspopup="dialog">${esc(x.property)}</button>` : esc(x.property || "–")), (x) => x.property],
  ["Room", "room", (x) => esc(x.room), (x) => x.room],
  ["Key worker", "worker", (x) => (x.worker ? `<a href="#/residents?worker=${enc(x.worker)}">${esc(x.worker)}</a>` : `<span class="pill AMBER">No key worker</span>`), (x) => x.worker || "No key worker"],
  ["Provider", "provider", (x) => esc(x.provider || "–"), (x) => x.provider],
  ["Audit", "score", ragPill, (x) => (x.score == null ? "Not audited" : `${x.score}/20 ${x.rag}`)],
  ["Last contact", "contact", contactCell, (x) => x.lastContact ?? "Never"],
  ["Next review", "review", reviewCell, (x) => `${x.review ?? ""}${x.reviewStatus ? ` (${x.reviewStatus})` : ""}`],
  ["Open actions", "actions", (x) => (x.actions ? `<b>${x.actions}</b>` : "0"), (x) => x.actions],
];
let USER = {};

const statCard = (label, big, sub = "") => `<div class="card stat"><div class="muted">${label}</div><div class="big">${big}</div>${sub ? `<div class="muted">${sub}</div>` : ""}</div>`;
const mix = (r) => `<span class="cl-mix">${["GREEN", "AMBER", "RED"].map((k) => `<span class="pill ${k}">${r[k]} ${k[0] + k.slice(1).toLowerCase()}</span>`).join("")}<span class="pill soft">${r.none} not audited</span></span>`;
const summaryCards = (s) => `<div class="grid stats cl-stats">${statCard("Tenants", s.tenants.toLocaleString())}${statCard("Average audit score", s.avg == null ? "–" : `${s.avg}/20`, mix(s.rag))}
  ${statCard("No contact 7+ days", s.noContact.toLocaleString(), `<a href="${link({ contact: "7" })}">Show them</a>`)}${statCard("Reviews", `${s.reviewsOverdue} overdue`, `${s.reviewsDue} due in 2 weeks · <a href="${link({ review: "overdue" })}">Show overdue</a>`)}
  ${statCard("Open actions", s.actions.toLocaleString(), `${s.riskNoPlan} with a risk 5+ and no plan`)}</div>`;
const link = (changes) => { const q = here(); q.delete("page"); for (const [k, v] of Object.entries(changes)) q.set(k, v); return `#/residents?${q}`; };

export async function residentsList({ app, api, user, toast, fail, icon, actionsHtml }) {
  USER = user();
  const q = here();
  if (legacy(q, USER.name)) return;
  const t0 = performance.now();
  const [d, views, folders] = await Promise.all([api(`/api/caseload?${q}`), api("/api/views"), api("/api/folders").catch(() => null)]); // null: this role has no folders
  const key = filterKey(q);
  if (picked.key !== key) picked = { key, ids: new Map(), all: false };
  const lead = LEADS.includes(USER.role), sort = q.get("sort") ?? "name", dir = q.get("dir") ?? "asc", grouped = q.get("group") === "property";
  const prop = q.get("property") && d.choices.properties.find((p) => p.id === q.get("property")), worker = q.get("worker");
  const one = (prop || worker) && FILTER_KEYS.filter((k) => q.get(k)).length === 1; // a property's or a worker's own page
  const opt = (k, list, all, cur = q.get(k) ?? "") => `<label class="cl-f"><span>${all[0]}</span><select data-f="${k}">${[["", all[1]], ...list].map(([v, l]) => `<option value="${esc(v)}"${cur === v ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`;
  const showVal = q.get("archived") === "1" ? "archived" : q.get("filter") ?? "";
  const nFilters = FILTER_KEYS.filter((k) => !["q", "folder"].includes(k) && q.get(k)).length; // the folder is picked on the left, not in Filters
  const viewChip = (v, mine) => `<span class="cl-view${q.toString() === v.q || (filterKey(new URLSearchParams(v.q)) === key && key) ? " on" : ""}"><a href="#/residents?${esc(v.q)}">${esc(v.name)}</a>${mine ? `<button type="button" class="cl-x" data-del="${esc(v.name)}" aria-label="Delete the saved view ${esc(v.name)}">×</button>` : ""}</span>`;
  const folder = folders?.find((f) => f.id === q.get("folder")), editor = FOLDER_EDITORS.includes(USER.role), emptyView = q.get("view") === "empty";
  const title = one && prop ? esc(prop.name) : one && worker ? esc(worker) : "Residents";
  const sub = one && prop ? `<a href="#/property/${enc(prop.id)}">Rooms and address</a>` : one && worker && lead ? `<a href="#/worker/${enc(worker)}">Worker audit</a>` : `${plural(d.summary.tenants, "tenant")}${d.archived && !one ? ` · ${d.archived} archived` : ""}`;
  const head = COLS.map(([h, k]) => `<th scope="col"><button type="button" class="sort" data-sort="${k}" aria-label="Sort by ${h}">${h}${sort === k ? (dir === "desc" ? " ▼" : " ▲") : ""}</button></th>`).join("");
  let lastProp = null;
  const row = (x) => {
    const g = grouped && x.property !== lastProp ? `<tr class="group-row"><td colspan="${COLS.length + (lead ? 1 : 0)}">${x.propertyId ? `<button type="button" class="link-btn" data-rooms="${esc(x.propertyId)}" aria-haspopup="dialog">${esc(x.property)}</button>` : "No property"}</td></tr>` : "";
    lastProp = x.property;
    return `${g}<tr${picked.all || picked.ids.has(x.id) ? ' class="on"' : ""}>${lead ? `<td class="cl-tick"><input type="checkbox" data-pick="${esc(x.id)}" data-name="${esc(x.name)}"${picked.all || picked.ids.has(x.id) ? " checked" : ""}${picked.all ? " disabled" : ""} aria-label="Tick ${esc(x.name)}"></td>` : ""}${COLS.map(([h, , cell]) => `<td data-label="${h}">${cell(x)}</td>`).join("")}</tr>`;
  };
  const headHtml = `<div class="dir-head"><div>${one ? `<a class="back" href="#/residents">${icon("back", 20)} All residents</a>` : ""}<h1>${title}</h1><div class="muted">${sub}</div></div>${one ? "" : actionsHtml}</div>`;
  const listHtml = emptyView ? `<div id="fd-empty" class="card"><div class="muted">Finding empty rooms…</div></div>` : `<div class="cl-views" aria-label="Saved views">${views.ready.map((v) => viewChip(v, false)).join("")}${views.mine.map((v) => viewChip(v, true)).join("")}
    ${nFilters || q.get("q") ? `<button type="button" class="link-btn" id="cl-save">+ Save this view</button>` : ""}</div>
  ${one ? summaryCards(d.summary) : ""}
  <form class="card cl-tools" role="search" id="cl-form"><div class="cl-search">${icon("search", 18)}<label class="sr" for="cl-q">Search residents</label><input id="cl-q" type="search" value="${esc(q.get("q") ?? "")}" placeholder="Search name, room, property or provider" autocomplete="off" enterkeyhint="search"><button class="btn">Search</button>
      <button type="button" class="btn ghost cl-open" aria-expanded="false" aria-controls="cl-drawer">Filters${nFilters ? ` (${nFilters})` : ""}</button></div>
    <div class="cl-drawer" id="cl-drawer"><div class="cl-drawer-head"><h2>Filters</h2><button type="button" class="btn ghost sm cl-close">Done</button></div><div class="cl-grid">
      ${opt("show", [["attention", "Overdue"], ["today", "Due today"], ["archived", "Archived (moved out)"]], ["Show", "Current tenants"], showVal)}
      ${opt("property", d.choices.properties.map((p) => [p.id, p.name]), ["Property", `Any property (${d.choices.properties.length})`])}
      ${opt("provider", d.choices.providers.map((p) => [p, p]), ["Provider", "Any provider"])}
      ${opt("worker", d.choices.workers.map((w) => [w, w]), ["Key worker", "Anyone"])}
      ${d.teams.length ? opt("team", d.teams.map((t) => [t, `${t}'s team`]), ["Team", "Any team"]) : ""}
      ${opt("rag", [["RED", "RED"], ["AMBER", "AMBER"], ["GREEN", "GREEN"], ["none", "Not audited"]], ["Audit result", "Any"])}
      ${opt("audit", [["old", "Not audited in 90 days"]], ["Audit date", "Any"])}
      ${opt("contact", [["7", "No contact for 7+ days"]], ["Contact", "Any"])}
      ${opt("review", [["overdue", "Overdue"], ["due", "Due in the next 2 weeks"], ["month", "Due in the next 30 days"]], ["Quarterly review", "Any"])}
      ${opt("risk", [["1", "A risk scored 5+ with no plan"]], ["Risk plans", "Any"])}
      ${opt("request", [["1", "Records request open"]], ["Records requests", "Any"])}
      </div>${nFilters ? `<button type="button" class="btn ghost" data-clear>Clear all filters</button>` : ""}</div></form>
  <div class="row between wrap cl-status"><div aria-live="polite"><b>${d.total.toLocaleString()} match</b>${d.pages > 1 ? ` <span class="muted">· showing ${((d.page - 1) * d.size + 1).toLocaleString()}–${Math.min(d.total, d.page * d.size).toLocaleString()}</span>` : ""}${one ? "" : ` <span class="muted">· average ${d.summary.avg ?? "–"}/20 · ${d.summary.noContact} no contact 7+ days · ${d.summary.reviewsOverdue} reviews overdue</span>`}</div>
    <div class="row wrap cl-show"><label class="dir-toggle"><input type="checkbox" id="cl-grp"${grouped ? " checked" : ""}> Group by property</label>
      <label class="cl-f inline"><span>Show</span><select id="cl-size">${[50, 100, 200].map((n) => `<option${d.size === n ? " selected" : ""}>${n}</option>`).join("")}</select></label></div></div>
  ${lead && d.total ? `<div class="cl-pickline muted">${d.rows.length > 1 ? `<button type="button" class="link-btn" id="cl-page">Tick all ${d.rows.length} on this page</button>` : ""}${d.total > d.rows.length ? ` · <button type="button" class="link-btn" id="cl-all">Select all ${d.total.toLocaleString()} matching</button>` : ""}</div>` : ""}
  ${d.rows.length ? `<div class="scroll cl-wrap"><table class="tbl cl-tbl rsl-tbl"><thead><tr>${lead ? `<th class="cl-tick"><span class="sr">Tick</span></th>` : ""}${head}</tr></thead><tbody>${d.rows.map(row).join("")}</tbody></table></div>`
    : `<div class="card empty"><div class="muted">No residents match. Try clearing a filter.</div></div>`}
  ${d.pages > 1 ? `<div class="row between rsl-pager"><button type="button" class="btn ghost" data-page="${d.page - 1}"${d.page === 1 ? " disabled" : ""}>← Previous</button><span class="muted">Page ${d.page} of ${d.pages}</span><button type="button" class="btn ghost" data-page="${d.page + 1}"${d.page === d.pages ? " disabled" : ""}>Next →</button></div>` : ""}
  ${lead ? `<div class="rq-bar card cl-bar" id="cl-bar" hidden><span id="cl-n" role="status"></span>
    <div class="cl-acts"><button type="button" class="btn ghost sm" data-do="reassign">Change key worker</button><button type="button" class="btn ghost sm" data-do="request">Records request</button><button type="button" class="btn ghost sm" data-do="audit">Run audits</button>
    <button type="button" class="btn ghost sm" data-do="archive">Archive</button>${editor && folders ? `<button type="button" class="btn ghost sm" data-do="file">Put in a folder</button>${folder ? `<button type="button" class="btn ghost sm" data-do="unfile">Take out of ${esc(folder.name)}</button>` : ""}` : ""}<button type="button" class="btn ghost sm" data-do="csv">Export CSV</button><button type="button" class="btn ghost sm" data-do="pdf">PDF summary</button><button type="button" class="btn ghost sm" data-do="clear">Untick all</button></div></div>` : ""}`;
  // No key worker: at the top for admins and managers, each with Assign. Never hidden: they stay here until someone is picked.
  const noWorker = d.noWorker?.length ? `<section class="card warn nkw" aria-labelledby="nkw-h"><h2 id="nkw-h">No key worker <span class="count">${d.noWorker.length}</span></h2>
    <div class="muted">These tenants have nobody to visit them. Pick a key worker for each.</div><ul class="plain stack">${d.noWorker.map((x) => `<li class="row between wrap"><span><a href="#/residents/${esc(x.id)}"><b>${esc(x.name)}</b></a> · ${esc(x.room)}${x.why ? ` <span class="muted">· ${esc(x.why)}</span>` : ""}</span>
    <button type="button" class="btn sm" data-assign="${esc(x.id)}" data-name="${esc(x.name)}">Assign</button></li>`).join("")}</ul></section>` : "";
  app.innerHTML = `${headHtml}${noWorker}<div class="fd-lay">${sideHtml(q, d, folders, editor, USER.name)}<div class="fd-main">${folder ? folderHead(folder, editor) : emptyView ? `<div class="fd-head"><h2>Empty rooms</h2><span class="muted">Properties with a free room. Pick one to see its rooms.</span></div>` : ""}${listHtml}</div></div>`;
  app.dataset.loadMs = Math.round(performance.now() - t0); // shown nowhere; read when checking the speed

  const $ = (s) => app.querySelector(s), form = $("#cl-form");
  app.querySelectorAll("[data-assign]").forEach((b) => (b.onclick = () => assignDialog(api, toast, b.dataset.assign, b.dataset.name)));
  const auto = d.noWorker?.find((x) => x.id === q.get("assign")); // from the Dashboard's "Needs you now"
  if (auto) assignDialog(api, toast, auto.id, auto.name);
  const ctxF = { api, toast, fail, folders, folder, editor, role: USER.role };
  sideWire(app, ctxF);
  $(".fd-main").onclick = (e) => { const b = e.target.closest("[data-rooms]"); if (b) roomsPanel(b.dataset.rooms, ctxF, b); };
  if (emptyView) return emptyRooms(app, api, q.get("provider"));
  form.onsubmit = (e) => { e.preventDefault(); setQ({ q: $("#cl-q").value.trim() }); };
  $("#cl-q").addEventListener("search", () => { if (!$("#cl-q").value) setQ({ q: "" }); }); // the × in the box
  app.querySelectorAll("[data-f]").forEach((el) => (el.onchange = () => (el.dataset.f === "show" ? setQ({ filter: ["attention", "today"].includes(el.value) ? el.value : "", archived: el.value === "archived" ? "1" : "" }) : setQ({ [el.dataset.f]: el.value }))));
  form.querySelector("[data-clear]")?.addEventListener("click", () => { const keep = new URLSearchParams(); for (const k of [...SHOW_KEYS, "folder"]) if (here().get(k) && k !== "page") keep.set(k, here().get(k)); go(keep); });
  // Phone: filters slide up as a drawer.
  const open = (on) => { document.body.classList.toggle("cl-drawer-open", on); $(".cl-open").setAttribute("aria-expanded", on); if (on) $(".cl-drawer select")?.focus(); };
  $(".cl-open").onclick = () => open(!document.body.classList.contains("cl-drawer-open"));
  $(".cl-close").onclick = () => open(false);
  document.body.classList.remove("cl-drawer-open");
  app.querySelectorAll("[data-sort]").forEach((b) => (b.onclick = () => setQ({ sort: b.dataset.sort, dir: sort === b.dataset.sort && dir === "asc" ? "desc" : "asc" })));
  app.querySelectorAll("[data-page]").forEach((b) => (b.onclick = () => setQ({ page: b.dataset.page })));
  $("#cl-size").onchange = (e) => setQ({ size: e.target.value === "50" ? "" : e.target.value });
  $("#cl-grp").onchange = (e) => setQ({ group: e.target.checked ? "property" : "" });
  $("#cl-save")?.addEventListener("click", () => saveView(api, toast, fail));
  app.querySelectorAll("[data-del]").forEach((b) => (b.onclick = async () => { if (!(await ask({ title: "Delete this saved view?", text: `"${b.dataset.del}"`, ok: "Delete view", danger: true }))) return; try { await api("/api/views", { op: "delete", name: b.dataset.del }); toast("View deleted"); dispatchEvent(new HashChangeEvent("hashchange")); } catch (e) { fail(e); } }));
  if (!lead) return;

  // ---------- Ticking and bulk actions ----------
  const count = () => (picked.all ? d.total : picked.ids.size);
  const bar = () => {
    $("#cl-bar").hidden = !count();
    $("#cl-n").textContent = picked.all ? `All ${d.total.toLocaleString()} matching ticked` : `${plural(picked.ids.size, "tenant")} ticked`;
  };
  app.querySelectorAll("[data-pick]").forEach((x) => (x.onchange = () => { x.checked ? picked.ids.set(x.dataset.pick, x.dataset.name) : picked.ids.delete(x.dataset.pick); x.closest("tr").classList.toggle("on", x.checked); bar(); }));
  $("#cl-page")?.addEventListener("click", () => { app.querySelectorAll("[data-pick]").forEach((x) => { x.checked = true; picked.ids.set(x.dataset.pick, x.dataset.name); x.closest("tr").classList.add("on"); }); bar(); });
  $("#cl-all")?.addEventListener("click", () => { picked.all = true; app.querySelectorAll("[data-pick]").forEach((x) => { x.checked = true; x.disabled = true; x.closest("tr").classList.add("on"); }); bar(); });
  bar();
  // The ticked tenants as rows (all matching: fetched from the server).
  const chosen = async () => {
    if (!picked.all) { const all = await api(`/api/caseload?${filtersOnly()}&all=1`); return all.rows.filter((x) => picked.ids.has(x.id)); }
    return (await api(`/api/caseload?${filtersOnly()}&all=1`)).rows;
  };
  const target = () => (picked.all ? { match: filtersOnly() } : { ids: [...picked.ids.keys()] });
  const reload = () => { picked = { key: null, ids: new Map(), all: false }; dispatchEvent(new HashChangeEvent("hashchange")); };
  const ctx = { api, toast, fail, count, target, chosen, reload, folders, folder, name: `${title.replace(/&[^;]+;/g, "")} ${new Date().toISOString().slice(0, 10)}`, user: USER };
  $("#cl-bar").onclick = async (e) => {
    const b = e.target.closest("[data-do]");
    if (!b) return;
    b.disabled = true;
    try { await ACTIONS[b.dataset.do](ctx, b); } catch (err) { fail(err); } finally { b.disabled = false; }
  };
}
const filtersOnly = () => { const q = here(), out = new URLSearchParams(); for (const k of FILTER_KEYS) if (q.get(k)) out.set(k, q.get(k)); for (const k of ["sort", "dir", "group"]) if (q.get(k)) out.set(k, q.get(k)); return out.toString(); };

// Assign a key worker from the staff list (people who can hold a caseload; a manager sees their own team).
async function assignDialog(api, toast, id, name) {
  const people = holders((await api("/api/staff")).staff);
  const dlg = dialog(`<h2>Key worker for ${esc(name)}</h2><label for="as-w">Key worker</label>${workerSelect("as-w", people, "", 'name="worker"')}
    <label>Why <span class="muted">(optional, goes in their history)</span><input name="reason" maxlength="200" placeholder="e.g. New tenant"></label>`, "Assign");
  dlg.ok = async (f) => {
    await api("/api/assign", { id, worker: f.get("worker"), reason: f.get("reason") });
    toast(`${f.get("worker")} is now ${name}'s key worker`);
    const q = here();
    if (q.has("assign")) { q.delete("assign"); go(q); } else dispatchEvent(new HashChangeEvent("hashchange"));
  };
}

async function saveView(api, toast, fail) {
  const dlg = dialog(`<h2>Save this view</h2><div class="muted">Saves these filters with a name, for you only. It shows at the top of the Residents page.</div>
    <label>Name<input name="name" maxlength="60" required placeholder="e.g. Harbour Row RED"></label>`, "Save view");
  dlg.ok = async (f) => { await api("/api/views", { op: "save", name: f.get("name"), q: filtersOnly() }); toast("View saved"); dispatchEvent(new HashChangeEvent("hashchange")); };
}

// A small form in a dialog. ok(formData) runs on submit; a thrown error shows in the dialog and keeps it open.
export function dialog(inner, okLabel) {
  const dlg = document.createElement("dialog");
  dlg.className = "qt-dlg cl-dlg";
  dlg.innerHTML = `<form class="stack" method="dialog">${inner}<div class="alert" role="alert" hidden></div><div class="cl-out"></div>
    <div class="actions"><button class="btn" value="ok">${okLabel}</button><button type="button" class="btn ghost" data-x>Cancel</button></div></form>`;
  document.body.append(dlg);
  const form = dlg.querySelector("form"), close = () => { dlg.close(); dlg.remove(); };
  dlg.close2 = close;
  dlg.querySelector("[data-x]").onclick = close;
  dlg.addEventListener("cancel", () => dlg.remove());
  form.onsubmit = async (e) => {
    e.preventDefault();
    const a = dlg.querySelector(".alert"), btn = form.querySelector("[value=ok]");
    a.hidden = true; btn.disabled = true;
    try { if ((await dlg.ok(new FormData(form), dlg)) !== false) close(); } catch (err) { a.hidden = false; a.textContent = err.message; } finally { btn.disabled = false; }
  };
  dlg.showModal();
  return dlg;
}
const listOut = (list, fn, max = 25) => `<ul class="cl-list">${list.slice(0, max).map((x) => `<li>${fn(x)}</li>`).join("")}${list.length > max ? `<li class="muted">and ${list.length - max} more</li>` : ""}</ul>`;

// Two steps for anything that changes files: check (nothing changes, shows what would), then confirm. Then what changed.
export function checkThenDo(ctx, op, fields, okLabel) {
  const dlg = dialog(fields, "Check what will change");
  let checked = null;
  dlg.ok = async (f) => {
    const body = { op, ...Object.fromEntries(f), ...ctx.target() };
    if (!checked) {
      const r = await ctx.api("/api/bulk", { ...body, dry: true });
      dlg.querySelector(".cl-out").innerHTML = `<div class="card"><b>${plural(r.changed.length, "tenant")} will change.</b>${r.changed.length ? listOut(r.changed, (x) => `${esc(x.name)}${x.from !== undefined ? `: ${esc(x.from || "none")} → ${esc(x.to)}` : ""}`) : ""}
        ${r.skipped.length ? `<b>${plural(r.skipped.length, "tenant")} will be left as they are:</b>${listOut(r.skipped, (x) => `${esc(x.name)}: ${esc(x.why)}`)}` : ""}</div>`;
      if (!r.changed.length) return false;
      checked = body;
      dlg.querySelectorAll("input,select,textarea").forEach((x) => (x.disabled = true));
      dlg.querySelector("[value=ok]").textContent = okLabel(r.changed.length);
      return false;
    }
    const r = await ctx.api("/api/bulk", checked);
    ctx.toast(`${plural(r.changed.length, "tenant")} changed${r.skipped.length ? `, ${r.skipped.length} left as they were` : ""}`);
    dlg.querySelector(".cl-out").innerHTML = `<div class="card"><b>Done. ${plural(r.changed.length, "tenant")} changed.</b>${listOut(r.changed, (x) => `${esc(x.name)}${x.from !== undefined ? `: ${esc(x.from || "none")} → ${esc(x.to)}` : ""}`)}${r.skipped.length ? `<b>Left as they were:</b>${listOut(r.skipped, (x) => `${esc(x.name)}: ${esc(x.why)}`)}` : ""}<div class="muted">Logged with your name and the time.</div></div>`;
    const ok = dlg.querySelector("[value=ok]");
    ok.hidden = true;
    dlg.querySelector("[data-x]").textContent = "Close";
    dlg.querySelector("[data-x]").onclick = () => { dlg.close2(); ctx.reload(); };
    return false;
  };
}

const ACTIONS = {
  async reassign(ctx) {
    const { staff } = await ctx.api("/api/staff"), people = staff.filter((s) => ["worker", "manager"].includes(s.role) && !s.disabled).map((s) => s.name).sort();
    checkThenDo(ctx, "reassign", `<h2>Change key worker for ${plural(ctx.count(), "tenant")}</h2>
      <label>New key worker<select name="worker" required><option value="">Pick someone</option>${people.map((n) => `<option>${esc(n)}</option>`).join("")}</select></label>
      <label>Why <span class="muted">(goes in each tenant's history)</span><input name="reason" maxlength="200" required placeholder="e.g. Caseloads shared out after a worker left"></label>`, (n) => `Change ${plural(n, "tenant")}`);
  },
  async archive(ctx) {
    const today = new Date().toISOString().slice(0, 10);
    checkThenDo(ctx, "archive", `<h2>Archive ${plural(ctx.count(), "tenant")}</h2><div class="muted">For tenants who moved out. Their files become read-only and drop out of every list and count. An admin or manager can unarchive.</div>
      <div class="grid"><label>Move-out date<input type="date" name="date" required max="${today}" value="${today}"></label>
      <label>Reason<select name="reason" required><option value="">Pick one</option>${Object.entries(REASONS).map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</select></label></div>
      <label>Note <span class="muted">(needed for Other)</span><input name="note" maxlength="200"></label>`, (n) => `Archive ${plural(n, "tenant")}`);
  },
  async request(ctx) {
    const rows = await ctx.chosen();
    raiseDialog(rows.map((x) => x.id), rows, { api: ctx.api, toast: ctx.toast, fail: ctx.fail }, () => (location.hash = "#/requests"));
  },
  async audit(ctx, b) {
    const MAX = 100, rows = (await ctx.chosen()).filter((x) => !x.archived);
    if (rows.length > MAX) throw new Error(`That is ${rows.length} tenants. Run audits for up to ${MAX} at a time: narrow the filters or tick fewer.`);
    if (!rows.length) throw new Error("None of the ticked tenants can be audited.");
    if (!(await ask({ title: `Run a full file audit for ${plural(rows.length, "tenant")}?`, text: "Each one takes a few seconds and replaces their current audit result. The old score stays in their history.", ok: "Run audits" }))) return;
    let done = 0, failed = [];
    const status = document.querySelector("#cl-n");
    for (const x of rows) {
      status.textContent = `Auditing ${done + failed.length + 1} of ${rows.length}: ${x.name}…`;
      try { await ctx.api("/api/audit", { id: x.id }); done++; } catch (e) { failed.push(`${x.name}: ${e.message}`); }
    }
    ctx.toast(`${plural(done, "audit")} done${failed.length ? `, ${failed.length} failed` : ""}`);
    if (failed.length) alert(`These audits did not run:\n${failed.slice(0, 20).join("\n")}`);
    ctx.reload();
  },
  async csv(ctx) {
    const rows = await ctx.chosen(), cell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const text = [COLS.map(([h]) => h), ...rows.map((x) => COLS.map(([, , , v]) => v(x)))].map((l) => l.map(cell).join(",")).join("\r\n");
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob(["﻿" + text], { type: "text/csv" })), download: `Residents ${ctx.name}.csv` });
    document.body.append(a); a.click(); a.remove();
  },
  async pdf(ctx) {
    const rows = await ctx.chosen(), cols = COLS.filter(([h]) => h !== "Provider");
    const html = `<h1>Residents: ${esc(ctx.name)}</h1><p class="muted">${plural(rows.length, "tenant")}. Made by ${esc(ctx.user.name)}.</p>
      <table><tr>${cols.map(([h]) => `<th>${h}</th>`).join("")}</tr>${rows.map((x) => `<tr>${cols.map(([, , , v]) => `<td>${esc(v(x))}</td>`).join("")}</tr>`).join("")}</table>`;
    downloadHtmlPdf(`Residents ${ctx.name}`, html, "Prototype: fictional data");
  },
  async clear(ctx) { ctx.reload(); },
  async file(ctx) { const ids = (await ctx.chosen()).map((x) => x.id); pickFolder(ctx, { people: ids }, plural(ids.length, "resident"), ctx.reload); },
  async unfile(ctx) {
    const rows = await ctx.chosen(), direct = rows.filter((x) => ctx.folder.people.includes(x.id)), via = rows.length - direct.length;
    if (!direct.length) throw new Error(`These residents are in ${ctx.folder.name} through their property. Take the property out from its rooms panel.`);
    if (!(await ask({ title: `Take ${plural(direct.length, "resident")} out of ${ctx.folder.name}?`, text: `They stay on file: only the folder changes.${via ? ` ${plural(via, "other resident")} ${via === 1 ? "is" : "are"} in it through their property: take the property out from its rooms panel.` : ""}`, ok: "Take out" }))) return;
    await ctx.api("/api/folders", { op: "remove", id: ctx.folder.id, people: direct.map((x) => x.id) });
    ctx.toast("Taken out of the folder"); ctx.reload();
  },
};
