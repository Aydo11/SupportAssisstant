// Record requests on screen: the mark on lists, the banner and Requests tab on a tenant's file, the raise form and the Requests page.
// Rules and state: requests.js. Words as well as colour on every mark.
import { WANTS, WANT_TAB, REQUESTERS, HOW_SENT, TONE_WORD, addedAfter, requestsCsv } from "./requests.js";
import { readFile } from "./files.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const day = (d) => new Date(`${d.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const PILL = { overdue: "RED", soon: "AMBER", open: "blue", submitted: "GREEN", withdrawn: "soft" };
const who = (q) => q.fromName ? (q.from === "Other" ? q.fromName : `${q.from} (${q.fromName})`) : q.from;
const pill = (status) => `<span class="pill ${PILL[status]}">${TONE_WORD[status]}</span>`;
const lead = (u) => ["manager", "auditor", "admin"].includes(u.role);

// The small mark on the residents list and the sidebar: the open request, else "Requested before (N)".
export function reqMark(r, short = false) {
  const all = r.requests ?? [], q = all.find((x) => x.open);
  if (q) return `<span class="pill ${PILL[q.status]} rq-mark" title="Records requested by ${esc(who(q))}, due ${esc(day(q.due))}">${short ? (q.status === "overdue" ? "Overdue" : "Requested") : `${q.status === "overdue" ? "Request overdue" : "Requested"} · due ${esc(day(q.due).slice(0, -5))}`}</span>`;
  return all.length && !short ? `<span class="pill soft rq-mark">Requested before (${all.length})</span>` : "";
}

// The banner at the top of the tenant's file: one line per open request, until it is submitted.
export const reqBanner = (r) => (r.requests ?? []).filter((q) => q.open).map((q) => `<a class="card rq-banner ${PILL[q.status]}" href="#/residents/${esc(r.id)}/requests">
  <span>${pill(q.status)} <b>Records requested by ${esc(who(q))}</b> · due ${esc(day(q.due))}${q.ref ? ` · ref ${esc(q.ref)}` : ""}</span>
  <span class="muted">${q.ready} of ${q.wants.length} ready${q.assigned ? ` · with ${esc(q.assigned)}` : ""}. It stays marked until it is submitted.</span></a>`).join("");

// A card of open requests on Today and the Dashboard.
export function requestsCard(residents) {
  const rows = residents.flatMap((r) => (r.requests ?? []).filter((q) => q.open).map((q) => ({ r, q }))).sort((a, b) => a.q.due.localeCompare(b.q.due));
  if (!rows.length) return "";
  return `<section class="card"><div class="row between"><h2>Records requested <span class="count">${rows.length}</span></h2><a href="#/requests">All requests</a></div>
    <div class="muted">Get these ready before the due date. They stay highlighted until they are submitted.</div>
    ${rows.map(({ r, q }) => `<a class="line row between" href="#/residents/${esc(r.id)}/requests"><span><b>${esc(r.name)}</b> · ${esc(who(q))} · due ${esc(day(q.due))}<span class="muted"> · ${q.ready} of ${q.wants.length} ready</span></span>${pill(q.status)}</a>`).join("")}</section>`;
}

// ---------- The tenant's Requests tab: checklist while open, history for good ----------
export function requestsTab(r, u) {
  const list = r.requests ?? [];
  if (!list.length) return `<div class="card empty"><div class="muted">No council or RSL has asked for ${esc(r.name.split(" ")[0])}'s records yet.</div></div>`;
  const writer = ["worker", "manager", "auditor", "admin"].includes(u.role) && !r.agentView;
  const card = (q) => {
    const after = addedAfter(r, q.requestDate);
    const item = (k) => {
      const t = q.items[k], late = after.filter((a) => a.kind === k || (k === "full" && a));
      return `<div class="rq-item"><label class="rq-tick"><input type="checkbox" data-tick="${k}"${t ? " checked" : ""}${q.open && writer ? "" : " disabled"}> <b>${esc(WANTS[k])}</b> <span class="muted">${t ? `Ready · ticked by ${esc(t.by)} ${esc(day(t.at))}` : "Not ready yet"}</span></label>
        <a href="${esc(t?.link || `#/residents/${r.id}/${WANT_TAB[k]}`)}">Open</a>
        ${late.length ? `<div class="rq-after">${late.map((a) => `<span class="pill AMBER">Added after request</span> ${esc(a.what)}`).join("<br>")}</div>` : ""}</div>`;
    };
    const sent = q.submitted;
    return `<section class="card stack rq-card" data-req="${esc(q.id)}"><div class="row between wrap"><h2>${esc(who(q))}${q.ref ? ` · ref ${esc(q.ref)}` : ""}</h2>${pill(q.status)}</div>
      <div class="muted">${esc(q.id)} · asked ${esc(day(q.requestDate))} · due ${esc(day(q.due))} · raised by ${esc(q.by)}${q.note ? ` · ${esc(q.note)}` : ""}</div>
      ${q.open ? `<div class="label">${q.ready} of ${q.wants.length} ready</div>` : ""}
      <div class="rq-items">${q.wants.map(item).join("")}</div>
      ${after.length ? `<div class="muted">Anything added to the file after ${esc(day(q.requestDate))} is marked "Added after request". It is shown, never hidden.</div>` : ""}
      ${sent ? `<div class="banner GREEN card"><b>Submitted ${esc(day(sent.sentOn))} by ${esc(sent.by)} (${esc(sent.how)})</b><div>Took ${q.took} day${q.took === 1 ? "" : "s"} from the request.</div>${sent.missing?.length ? `<div>Not sent: ${esc(sent.missing.map((k) => WANTS[k]).join(", "))}</div>` : ""}${sent.note ? `<div>${esc(sent.note)}</div>` : ""}
        ${sent.file ? `<div><a href="/api/request-file?req=${encodeURIComponent(q.id)}&file=${encodeURIComponent(sent.file.file)}" target="_blank" rel="noopener">${esc(sent.file.name)}</a></div>` : ""}</div>` : ""}
      ${q.withdrawn && !sent ? `<div class="card banner"><b>Withdrawn ${esc(day(q.withdrawn.at))} by ${esc(q.withdrawn.by)}</b>: ${esc(q.withdrawn.reason)}</div>` : ""}
      ${q.open && writer ? `<div class="row wrap"><label class="rq-assign">Assigned to <input data-assign list="rq-staff" value="${esc(q.assigned)}" placeholder="Type a name" maxlength="80"></label><button type="button" class="btn ghost sm" data-save-assign>Save</button></div>` : ""}
      ${q.open && lead(u) ? `<details class="rq-submit"><summary class="btn">Mark submitted</summary><form class="stack" data-submit>
        <div class="grid"><div><label>How it was sent<select name="how">${HOW_SENT.map((h) => `<option>${h}</option>`).join("")}</select></label></div>
        <div><label>Date sent<input type="date" name="sentOn" value="${new Date().toISOString().slice(0, 10)}" min="${esc(q.requestDate)}" max="${new Date().toISOString().slice(0, 10)}"></label></div></div>
        <label>Note <span class="muted">Needed if anything was not sent</span><textarea name="note" rows="2" maxlength="500"></textarea></label>
        <label>What was sent, or the receipt (optional) <input type="file" name="file" accept="application/pdf,image/png,image/jpeg,image/webp"></label>
        <div class="actions"><button class="btn">Mark submitted</button></div></form></details>` : q.open ? `<div class="muted">A manager or admin marks it submitted when it has gone. Tick each item when it is ready.</div>` : ""}
      ${q.open && u.role === "admin" ? `<details><summary class="link-btn">Withdraw this request</summary><form class="row wrap" data-withdraw><label>Reason <input name="reason" required maxlength="300"></label><button class="btn ghost sm">Withdraw for all tenants</button></form></details>` : ""}
      <details><summary class="muted">History (${q.log.length + 1})</summary><ul class="rq-log"><li>${esc(day(q.at))}: raised by ${esc(q.by)}</li>${q.log.map((e) => `<li>${esc(day(e.at))}: ${esc(LOG[e.op](e))} by ${esc(e.by)}</li>`).join("")}</ul></details></section>`;
  };
  return `<datalist id="rq-staff">${[...new Set([r.worker, u.name].filter(Boolean))].map((n) => `<option value="${esc(n)}">`).join("")}</datalist>
    <div class="muted">Every time a council or RSL asked for ${esc(r.name.split(" ")[0])}'s records. Kept for good: nothing here is changed or deleted.</div>${list.map(card).join("")}`;
}
const LOG = { tick: (e) => `${WANTS[e.item]} ticked ready`, untick: (e) => `${WANTS[e.item]} unticked`, assign: (e) => `assigned to ${e.name}`, submit: (e) => `submitted (${e.how})`, withdraw: (e) => `withdrawn: ${e.reason}` };

export function wireRequestsTab(root, r, { api, toast, fail, redraw }) {
  const go = async (body, done) => { try { await api(body.op === "withdraw" ? "/api/requests/withdraw" : "/api/requests/update", { id: r.id, ...body }); toast(done); redraw(); } catch (e) { fail(e); } };
  root.querySelectorAll(".rq-card").forEach((c) => {
    const req = c.dataset.req;
    c.querySelectorAll("[data-tick]").forEach((x) => (x.onchange = () => go({ req, op: x.checked ? "tick" : "untick", item: x.dataset.tick }, x.checked ? "Marked ready" : "Marked not ready")));
    const a = c.querySelector("[data-save-assign]");
    if (a) a.onclick = () => go({ req, op: "assign", name: c.querySelector("[data-assign]").value }, "Assigned");
    const s = c.querySelector("[data-submit]");
    if (s) s.onsubmit = async (e) => {
      e.preventDefault();
      const f = new FormData(s), file = f.get("file");
      try { await api("/api/requests/update", { id: r.id, req, op: "submit", how: f.get("how"), sentOn: f.get("sentOn"), note: f.get("note"), file: file?.size ? { name: file.name, type: file.type, data: await readFile(file) } : null }); } catch (err) { return fail(err); }
      // A short tick before the list redraws (reduced motion: the tick is simply shown).
      c.innerHTML = `<div class="done-card rq-done" role="status"><svg class="done-tick" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10" pathLength="1"/><path d="M7 12.5l3.2 3L17 9" pathLength="1"/></svg><h2>Request complete</h2><div class="muted">Marked submitted. It stays on file for good.</div></div>`;
      setTimeout(redraw, 1800);
    };
    const w = c.querySelector("[data-withdraw]");
    if (w) w.onsubmit = (e) => { e.preventDefault(); go({ req, op: "withdraw", reason: new FormData(w).get("reason") }, "Request withdrawn"); };
  });
}

// ---------- Raise a request: the tenants ticked on the residents list ----------
export function raiseDialog(ids, residents, { api, toast, fail }, done) {
  const dlg = document.createElement("dialog"), today = new Date().toISOString().slice(0, 10);
  dlg.className = "qt-dlg rq-dlg";
  dlg.innerHTML = `<form class="stack" method="dialog"><h2>Records request for ${ids.length} tenant${ids.length === 1 ? "" : "s"}</h2>
    <div class="muted">${esc(ids.map((id) => residents.find((r) => r.id === id)?.name).join(", "))}</div>
    <div class="grid"><div><label>Who asked<select name="from" required>${REQUESTERS.map((x) => `<option>${x}</option>`).join("")}</select></label></div>
      <div><label>Their name or team <span class="muted">(needed for Other)</span><input name="fromName" maxlength="100"></label></div></div>
    <div class="grid"><div><label>Date they asked<input type="date" name="requestDate" required max="${today}" value="${today}"></label></div>
      <div><label>Due date<input type="date" name="due" required min="${today}"></label></div></div>
    <fieldset class="rq-wants"><legend>What they want</legend>${Object.entries(WANTS).map(([k, l]) => `<label><input type="checkbox" name="wants" value="${k}"> ${l}</label>`).join("")}</fieldset>
    <div class="grid"><div><label>Their reference number<input name="ref" maxlength="60"></label></div><div><label>Note<input name="note" maxlength="500"></label></div></div>
    <div class="alert" role="alert" hidden></div>
    <div class="actions"><button class="btn" value="ok">Raise request</button><button type="button" class="btn ghost" data-x>Cancel</button></div></form>`;
  document.body.append(dlg);
  const form = dlg.querySelector("form"), close = () => { dlg.close(); dlg.remove(); };
  dlg.querySelector("[data-x]").onclick = close;
  form.onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(form);
    try {
      const q = await api("/api/requests/raise", { ...Object.fromEntries(f), wants: f.getAll("wants"), residentIds: ids });
      close(); toast(`${q.id} raised for ${ids.length} tenant${ids.length === 1 ? "" : "s"}`); done();
    } catch (err) { const a = dlg.querySelector(".alert"); a.hidden = false; a.textContent = err.message; }
  };
  dlg.showModal();
}

// ---------- The Requests page: every open request, overdue first ----------
export async function requestsPage({ app, api, user }) {
  const d = await api("/api/requests"), view = { from: "", status: "live" };
  const name = (id) => d.names[id] ?? id;
  const draw = () => {
    const list = d.list.filter((q) => (!view.from || q.from === view.from) && (view.status === "all" || (view.status === "live" ? ["overdue", "soon", "open"].includes(q.status) : q.status === view.status)));
    app.querySelector("#rq-list").innerHTML = list.map((q) => `<section class="card stack"><div class="row between wrap"><h2>${esc(who(q))}${q.ref ? ` · ref ${esc(q.ref)}` : ""}</h2>${pill(q.status)}</div>
      <div class="muted">${esc(q.id)} · asked ${esc(day(q.requestDate))} · due ${esc(day(q.due))} · ${esc(q.wants.map((k) => WANTS[k]).join(", "))}</div>
      <div><b>${q.ready} of ${q.tenants.length}</b> tenant${q.tenants.length === 1 ? "" : "s"} ready${q.done ? ` · ${q.done} submitted` : ""}</div>
      <div class="rq-tenants">${q.tenants.map((t) => `<a href="#/residents/${esc(t.id)}/requests">${esc(name(t.id))} <span class="muted">${t.submitted ? "submitted" : `${q.wants.filter((k) => t.items[k]).length} of ${q.wants.length} ready`}</span></a>`).join("")}</div></section>`).join("")
      || `<div class="card empty"><div class="muted">No requests match.</div></div>`;
  };
  const opt = (v, l, on) => `<option value="${esc(v)}"${on ? " selected" : ""}>${esc(l)}</option>`;
  app.innerHTML = `<div class="dir-head"><div><h1>Record requests</h1><div class="muted">Councils and RSLs asking for tenants' records. Overdue first.</div></div>
    <div class="actions">${lead(user()) ? `<a class="btn" href="#/residents?select=1">Raise a request</a>` : ""}<button class="btn ghost" id="rq-csv">Export CSV</button></div></div>
    <div class="card"><div class="row wrap"><label>Who asked <select id="rq-from">${opt("", "Everyone")}${REQUESTERS.map((x) => opt(x, x)).join("")}</select></label>
      <label>Status <select id="rq-status">${opt("live", "Open (not yet submitted)", true)}${opt("overdue", "Overdue")}${opt("soon", "Due soon")}${opt("submitted", "Submitted")}${opt("withdrawn", "Withdrawn")}${opt("all", "All")}</select></label></div></div>
    <div id="rq-list" class="stack"></div>`;
  app.querySelector("#rq-from").onchange = (e) => { view.from = e.target.value; draw(); };
  app.querySelector("#rq-status").onchange = (e) => { view.status = e.target.value; draw(); };
  app.querySelector("#rq-csv").onclick = () => {
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([requestsCsv(d.list, name)], { type: "text/csv;charset=utf-8" })), download: `Record requests ${d.today}.csv` });
    a.click();
  };
  draw();
}
