// Record requests on screen: the mark on lists, the banner and Requests tab on a tenant's file, the raise form and the Requests page.
// Rules and state: requests.js. Words as well as colour on every mark.
import { WANTS, WANT_TAB, REQUESTERS, HOW_SENT, TONE_WORD, addedAfter, requestsCsv, fileGaps } from "./requests.js";
import { readFile } from "./files.js";
import { viewAttrs } from "./viewer.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const day = (d) => new Date(`${d.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const PILL = { overdue: "RED", soon: "AMBER", open: "blue", ready: "GREEN", sent: "GREEN", submitted: "GREEN", withdrawn: "soft" };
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
  <span class="muted">${q.status === "sent" ? "Marked ready and sent to the RSL." : q.readyMark ? `Marked ready by ${esc(q.readyMark.by)}.` : `${q.ready} of ${q.wants.length} ticked. <b>Open Requests to mark it ready →</b>`}${q.assigned ? ` · with ${esc(q.assigned)}` : ""} It stays marked until it is submitted.</span></a>`).join("");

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
      return `<div class="rq-item"><label class="rq-tick"><input type="checkbox" data-tick="${k}"${t ? " checked" : ""} disabled> <b>${esc(WANTS[k])}</b> <span class="muted">${t ? `Ready · ticked by ${esc(t.by)} ${esc(day(t.at))}` : "Not ready yet"}</span></label>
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
        ${sent.file ? `<div><a href="/api/request-file?req=${encodeURIComponent(q.id)}&file=${encodeURIComponent(sent.file.file)}"${viewAttrs(sent.file.name, [["Resident", r.name], ["Request", `${q.id}${q.ref ? `, their ref ${q.ref}` : ""}`], ["Sent", `${day(sent.sentOn)} by ${sent.by} (${sent.how})`]])}>${esc(sent.file.name)}</a></div>` : ""}</div>` : ""}
      ${q.withdrawn && !sent ? `<div class="card banner"><b>Withdrawn ${esc(day(q.withdrawn.at))} by ${esc(q.withdrawn.by)}</b>: ${esc(q.withdrawn.reason)}</div>` : ""}
      ${q.open && writer ? readyBlock(r, q, u) : ""}
      ${q.open && writer ? `<div class="row wrap"><label class="rq-assign">Assigned to <input data-assign list="rq-staff" value="${esc(q.assigned)}" placeholder="Type a name" maxlength="80"></label><button type="button" class="btn ghost sm" data-save-assign>Save</button></div>` : ""}
      ${q.open && lead(u) ? `<details class="rq-submit"><summary class="btn">Mark submitted</summary><form class="stack" data-submit>
        <div class="grid"><div><label>How it was sent<select name="how">${HOW_SENT.map((h) => `<option>${h}</option>`).join("")}</select></label></div>
        <div><label>Date sent<input type="date" name="sentOn" value="${new Date().toISOString().slice(0, 10)}" min="${esc(q.requestDate)}" max="${new Date().toISOString().slice(0, 10)}"></label></div></div>
        <label>Note <span class="muted">Needed if anything was not sent</span><textarea name="note" rows="2" maxlength="500"></textarea></label>
        <label>What was sent, or the receipt (optional) <input type="file" name="file" accept="application/pdf,image/png,image/jpeg,image/webp"></label>
        <div class="actions"><button class="btn">Mark submitted</button></div></form></details>` : q.open ? `<div class="muted">Tick what they asked for and press Mark ready. The admin sends it on when every tenant is ready.</div>` : ""}
      ${q.open && u.role === "admin" ? `<details><summary class="link-btn">Withdraw this request</summary><form class="row wrap" data-withdraw><label>Reason <input name="reason" required maxlength="300"></label><button class="btn ghost sm">Withdraw for all tenants</button></form></details>` : ""}
      <details><summary class="muted">History (${q.log.length + 1})</summary><ul class="rq-log"><li>${esc(day(q.at))}: raised by ${esc(q.by)}</li>${q.log.map((e) => `<li>${esc(day(e.at))}: ${esc(LOG[e.op](e))} by ${esc(e.by)}</li>`).join("")}</ul></details></section>`;
  };
  return `<datalist id="rq-staff">${[...new Set([r.worker, u.name].filter(Boolean))].map((n) => `<option value="${esc(n)}">`).join("")}</datalist>
    <div class="muted">Every time a council or RSL asked for ${esc(r.name.split(" ")[0])}'s records. Kept for good: nothing here is changed or deleted.</div>${list.map(card).join("")}`;
}
// Mark ready: tick what they asked for, see what the file is missing, then Mark ready. Anyone but the key worker says why.
function readyBlock(r, q, u) {
  if (q.status === "sent") return `<div class="banner GREEN card"><b>Sent to the RSL ${esc(day(q.sent.at))}</b> by ${esc(q.sent.by)}. Add anything new as a late entry on the file.</div>`;
  const gaps = fileGaps(r, q.wants, new Date().toISOString().slice(0, 10)), mine = u.name === r.worker;
  return `<form class="card stack rq-ready" data-ready><h3>${q.readyMark ? `Marked ready by ${esc(q.readyMark.by)} on ${esc(day(q.readyMark.at))}` : "Mark it ready"}</h3>
    <fieldset class="rq-wants"><legend>What they asked for. Tick each one you have checked.</legend>${q.wants.map((k) => `<label><input type="checkbox" name="items" value="${k}"${q.items[k] ? " checked" : ""}${q.readyMark ? " disabled" : ""}> ${esc(WANTS[k])}</label>`).join("")}</fieldset>
    ${gaps.length ? `<div class="alert soft" role="note"><b>Missing from the file:</b><ul>${gaps.map((g) => `<li>${esc(g)}</li>`).join("")}</ul>Fix these if you can. You can still mark it ready; the list goes with it.</div>` : `<div class="muted">Nothing is missing from the file for what they asked.</div>`}
    ${mine ? "" : `<label>Why you are marking it for ${esc(r.worker || "them")} <span class="muted">(kept in the history)</span><input name="reason" maxlength="300" placeholder="e.g. ${esc((r.worker || "The key worker").split(" ")[0])} is on leave"></label>`}
    ${q.readyMark ? "" : `<div class="actions"><button class="btn">Mark ready</button></div>`}</form>`;
}
const LOG = { ready: (e) => `marked ready${e.reason ? ` (${e.reason})` : ""}`, send: () => "sent to the RSL", grant: (e) => `names allowed in the RSL's pack (${e.reason})`, council: (e) => `sent to the council by the RSL (${e.how})`, remind: (e) => `${e.kind === "overdue" ? "overdue" : "2-day"} reminder sent`, tick: (e) => `${WANTS[e.item]} ticked ready`, untick: (e) => `${WANTS[e.item]} unticked`, assign: (e) => `assigned to ${e.name}`, submit: (e) => `submitted (${e.how})`, withdraw: (e) => `withdrawn: ${e.reason}` };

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
    const rd = c.querySelector("[data-ready]");
    if (rd) rd.onsubmit = (e) => { e.preventDefault(); const f = new FormData(rd); go({ req, op: "ready", items: f.getAll("items"), reason: f.get("reason") ?? "" }, "Marked ready"); };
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

// ---------- The Requests page: paste a council list, then every batch with its progress, overdue first ----------
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const meter = (a, b, label) => `<div class="meter lo" role="img" aria-label="${esc(label)}"><div style="width:${pct(a, b)}%"></div></div>`;
const tenantWord = (t, q) => (t.submitted ? "Submitted" : q.wants.every((k) => t.items[k]) ? "Ready" : "Not ready");

// "Paste a council list": text or a .csv / .xlsx. Shows Matched, Possible (pick one) and Not found before anything changes.
function pasteCard() {
  return `<details class="card fold rq-paste" id="rq-paste"><summary><b>Paste a council list</b> <span class="muted">Names, dates of birth, references or addresses, in any order</span></summary>
    <div class="fold-body stack"><form class="stack" data-match><label for="rq-text">Paste the list here, one person on each line</label>
      <textarea id="rq-text" name="text" rows="6" placeholder="Alex Sample, 14/05/1992&#10;Example, Sam, 3/2/1999&#10;Robin Placeholder, Room 7, 22 Sample Road"></textarea>
      <label>Or choose their spreadsheet (.csv or .xlsx) <input type="file" name="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"></label>
      <div class="actions"><button class="btn">Find these tenants</button></div><div class="muted" role="status" aria-live="polite"></div></form>
    <div data-preview></div></div></details>`;
}
const optLabel = (o) => `${o.name}${o.room ? `, ${o.room}` : ""}${o.dob ? `, born ${day(o.dob)}` : ""}`;
function previewHtml(m) {
  const matched = m.lines.filter((l) => l.status === "matched"), possible = m.lines.filter((l) => l.status === "possible"), none = m.lines.filter((l) => l.status === "none"), today = new Date().toISOString().slice(0, 10);
  return `<form class="stack" data-confirm><h3>What we found</h3>
    <div class="row wrap"><span class="pill GREEN">${matched.length} matched</span><span class="pill AMBER">${possible.length} possible</span><span class="pill RED">${none.length} not found</span></div>
    ${matched.length ? `<fieldset class="rq-found"><legend>Matched. Untick anyone who should not be on it.</legend>${matched.map((l) => `<label class="check"><input type="checkbox" name="ids" value="${esc(l.match.id)}" checked> <b>${esc(optLabel(l.match))}</b> <span class="muted">line ${l.n}: "${esc(l.text)}" · by ${esc(l.how.toLowerCase())}</span></label>`).join("")}</fieldset>` : ""}
    ${possible.map((l) => `<fieldset class="rq-found"><legend>Possible match, line ${l.n}: "${esc(l.text)}"</legend><div class="muted">${esc(l.why)}</div>
      ${l.options.map((o) => `<label class="check"><input type="radio" name="pick${l.n}" value="${esc(o.id)}"> ${esc(optLabel(o))}</label>`).join("")}<label class="check"><input type="radio" name="pick${l.n}" value="" checked> None of these</label></fieldset>`).join("")}
    ${none.length ? `<div class="card"><b>Not found (${none.length})</b><div class="muted">Check the spelling, or find them on the Residents page. Nobody is flagged for these lines.</div><ul>${none.map((l) => `<li>Line ${l.n}: "${esc(l.text)}"</li>`).join("")}</ul></div>` : ""}
    ${m.ai ? `<div class="muted">The AI read lines the rules could not match. Its suggestions are only possible matches: you pick.</div>` : `<div class="muted">The AI was not used${m.counts.none ? " (it is off until the DPIA is signed off)" : ""}.</div>`}
    <h3>About the request</h3>
    <div class="grid"><div><label>Who asked<select name="from" required>${REQUESTERS.map((x) => `<option>${x}</option>`).join("")}</select></label></div>
      <div><label>Their name or team <span class="muted">(needed for Other)</span><input name="fromName" maxlength="100"></label></div></div>
    <div class="grid"><div><label>Their reference number<input name="ref" maxlength="60" placeholder="e.g. HB/2026/114"></label></div><div><label>Name for this batch <span class="muted">(optional)</span><input name="name" maxlength="80" placeholder="e.g. Birmingham CC request HB/2026/114"></label></div></div>
    <div class="grid"><div><label>Date they asked<input type="date" name="requestDate" required max="${today}" value="${today}"></label></div><div><label>Due date<input type="date" name="due" required min="${today}"></label></div></div>
    <fieldset class="rq-wants"><legend>What they want</legend>${Object.entries(WANTS).map(([k, l]) => `<label><input type="checkbox" name="wants" value="${k}"> ${l}</label>`).join("")}</fieldset>
    <label>Note <input name="note" maxlength="500"></label>
    <div class="alert" role="alert" hidden></div>
    <div class="actions"><button class="btn" data-go>Flag these tenants</button></div>
    <div class="muted">Each key worker gets one message and one to-do listing their tenants, with reminders 2 days before the due date and when it is overdue.</div></form>`;
}
function wirePaste(app, api, toast, reload) {
  const card = app.querySelector("#rq-paste");
  if (!card) return;
  const form = card.querySelector("[data-match]"), out = card.querySelector("[data-preview]"), say = (t) => (form.querySelector("[role=status]").textContent = t);
  form.onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(form), file = f.get("file");
    say("Matching…");
    try {
      const m = await api("/api/requests/match", file?.size ? { file: { name: file.name, data: await readFile(file) } } : { text: f.get("text") });
      say(`${m.lines.length} line${m.lines.length === 1 ? "" : "s"} read. Nothing has changed yet: check below, then press Flag these tenants.`);
      out.innerHTML = previewHtml(m);
      const c = out.querySelector("[data-confirm]");
      c.onsubmit = async (ev) => {
        ev.preventDefault();
        const v = new FormData(c), ids = [...new Set([...v.getAll("ids"), ...m.lines.filter((l) => l.status === "possible").map((l) => v.get(`pick${l.n}`)).filter(Boolean)])];
        try {
          const q = await api("/api/requests/raise", { from: v.get("from"), fromName: v.get("fromName"), ref: v.get("ref"), name: v.get("name"), requestDate: v.get("requestDate"), due: v.get("due"), wants: v.getAll("wants"), note: v.get("note"), residentIds: ids });
          toast(`${q.name} (${q.id}): ${ids.length} tenant${ids.length === 1 ? "" : "s"} flagged. ${q.told.length} ${q.told.length === 1 ? "person" : "people"} told.`);
          reload();
        } catch (err) { const a = c.querySelector(".alert"); a.hidden = false; a.textContent = err.message; a.scrollIntoView({ block: "center" }); }
      };
      out.querySelector("h3").focus?.();
    } catch (err) { say(err.message); }
  };
}

// One batch on the Requests page: progress, by worker and by status, and (admin) Send to the RSL.
function batchCard(q, d, u) {
  const name = (id) => d.names[id] ?? id, wk = (id) => d.workers[id] || "No key worker", rsl = d.rsl[q.id];
  const byWorker = [...q.tenants.reduce((m, t) => m.set(wk(t.id), [...(m.get(wk(t.id)) ?? []), t]), new Map())].sort((a, b) => a[0].localeCompare(b[0]));
  const ready = q.ready, all = q.tenants.length, live = !["submitted", "withdrawn"].includes(q.status);
  return `<section class="card stack rq-batch" data-req="${esc(q.id)}"><div class="row between wrap"><h2>${esc(q.name ?? who(q))}</h2>${pill(q.status)}</div>
    <div class="muted">${esc(q.id)} · ${esc(who(q))}${q.ref ? ` · ref ${esc(q.ref)}` : ""} · asked ${esc(day(q.requestDate))} · due ${esc(day(q.due))} · ${esc(q.wants.map((k) => WANTS[k]).join(", "))}</div>
    <div><b>${ready} of ${all}</b> ready${q.done ? ` · ${q.done} submitted` : ""}${all < q.total ? ` <span class="muted">(${q.total - all} not in your team)</span>` : ""}</div>${meter(ready, all, `${ready} of ${all} ready`)}
    <details><summary>By worker and by status</summary>
      <div class="scroll"><table class="tbl"><tr><th>Key worker</th><th>Ready</th><th>Not ready</th></tr>${byWorker.map(([w, ts]) => { const r = ts.filter((t) => tenantWord(t, q) !== "Not ready").length; return `<tr><td>${esc(w)}</td><td>${r}</td><td>${ts.length - r ? `<b class="bad">${ts.length - r}</b>` : "0"}</td></tr>`; }).join("")}</table></div>
      <label>Show <select data-show><option value="">Everyone</option><option>Not ready</option><option>Ready</option><option>Submitted</option></select></label>
      <div class="rq-tenants">${q.tenants.map((t) => `<a href="#/residents/${esc(t.id)}/requests" data-word="${tenantWord(t, q)}">${esc(name(t.id))} <span class="muted">${esc(wk(t.id))} · ${tenantWord(t, q)}${t.readyMark?.reason ? ` (for them: ${esc(t.readyMark.reason)})` : ""}</span></a>`).join("")}</div></details>
    ${u.role === "admin" && live && !q.sent ? `<details class="rq-send"><summary class="btn${q.status === "ready" ? "" : " ghost"}">Send to ${esc(rsl)}</summary><form class="stack" data-send>
      ${q.status === "ready" ? "" : `<div class="muted">${all - ready} not ready yet. Every tenant must be marked ready before it can be sent.</div>`}
      <label class="check"><input type="checkbox" name="named"> Let ${esc(rsl)} see names in the records pack</label>
      <label>Why they need names <span class="muted">(needed if ticked; kept in the history)</span><input name="reason" maxlength="300" placeholder="e.g. The council needs names to match their claims"></label>
      <div class="muted">Without names, ${esc(rsl)} sees references and figures only and cannot download the pack.</div>
      <div class="alert" role="alert" hidden></div><div class="actions"><button class="btn"${q.status === "ready" ? "" : " disabled"}>Send to ${esc(rsl)}</button></div></form></details>` : ""}
    ${q.sent ? `<div class="banner GREEN card"><b>Sent to ${esc(rsl)} ${esc(day(q.sent.at))}</b> by ${esc(q.sent.by)}. ${q.granted ? `Names allowed by ${esc(q.granted.by)}: ${esc(q.granted.reason)}` : "Names are not allowed in the pack yet."}</div>` : ""}
    ${u.role === "admin" && q.sent && !q.granted && live ? `<form class="row wrap" data-grant><label>Let ${esc(rsl)} see names: why <input name="reason" required maxlength="300"></label><button class="btn ghost sm">Allow names for this batch</button></form>` : ""}</section>`;
}

export async function requestsPage({ app, api, user, toast = () => {} }) {
  const d = await api("/api/requests"), view = { from: "", status: "live" }, u = user();
  const draw = () => {
    const list = d.list.filter((q) => (!view.from || q.from === view.from) && (view.status === "all" || (view.status === "live" ? ["overdue", "soon", "open", "ready", "sent"].includes(q.status) : q.status === view.status)));
    const box = app.querySelector("#rq-list");
    box.innerHTML = list.map((q) => batchCard(q, d, u)).join("") || `<div class="card empty"><div class="muted">No requests match. Clear a filter, or use Paste a council list above to start one.</div></div>`;
    box.querySelectorAll(".rq-batch").forEach((c) => {
      const q = d.list.find((x) => x.id === c.dataset.req);
      c.querySelector("[data-show]").onchange = (e) => c.querySelectorAll("[data-word]").forEach((a) => (a.hidden = !!e.target.value && a.dataset.word !== e.target.value));
      const s = c.querySelector("[data-send]");
      if (s) s.onsubmit = async (e) => {
        e.preventDefault();
        const f = new FormData(s);
        try { const r = await api("/api/requests/send", { req: q.id, named: f.get("named") === "on", reason: f.get("reason") }); toast(`Sent to ${d.rsl[q.id]}. ${r.told.length ? `${r.told.join(", ")} told.` : "No RSL account to tell yet."}`); requestsPage({ app, api, user, toast }); }
        catch (err) { const a = s.querySelector(".alert"); a.hidden = false; a.textContent = err.message; }
      };
      const g = c.querySelector("[data-grant]");
      if (g) g.onsubmit = async (e) => { e.preventDefault(); try { await api("/api/requests/grant", { req: q.id, reason: new FormData(g).get("reason") }); toast("Names allowed for this batch"); requestsPage({ app, api, user, toast }); } catch (err) { toast(err.message); } };
    });
  };
  const opt = (v, l, on) => `<option value="${esc(v)}"${on ? " selected" : ""}>${esc(l)}</option>`;
  // The approved mockup's page head (kicker, title, main button right), a filter bar, then one card per batch.
  app.innerHTML = `<div class="rpt rpt-rq"><div class="rpt-head"><div><p class="rpt-k">Records · ${d.list.length} request${d.list.length === 1 ? "" : "s"} on file</p><h1>Record requests</h1><p class="rpt-sub">Councils and RSLs asking for tenants' records. Overdue first.</p></div>
    <div class="rpt-acts">${lead(u) ? `<a class="btn" href="#/residents?select=1">Raise a request</a>` : ""}<button class="btn ghost" id="rq-csv">Export CSV</button></div></div>
    ${lead(u) ? pasteCard() : ""}
    <div class="card rpt-bar"><label>Who asked <select id="rq-from">${opt("", "Everyone")}${REQUESTERS.map((x) => opt(x, x)).join("")}</select></label>
      <label>Status <select id="rq-status">${opt("live", "Open (not yet closed)", true)}${opt("overdue", "Overdue")}${opt("soon", "Due soon")}${opt("ready", "Ready to send")}${opt("sent", "With the RSL")}${opt("submitted", "Submitted")}${opt("withdrawn", "Withdrawn")}${opt("all", "All")}</select></label></div>
    <div id="rq-list" class="stack"></div></div>`;
  app.querySelector("#rq-from").onchange = (e) => { view.from = e.target.value; draw(); };
  app.querySelector("#rq-status").onchange = (e) => { view.status = e.target.value; draw(); };
  app.querySelector("#rq-csv").onclick = () => {
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([requestsCsv(d.list, (id) => d.names[id] ?? id)], { type: "text/csv;charset=utf-8" })), download: `Record requests ${d.today}.csv` });
    a.click();
  };
  wirePaste(app, api, toast, () => requestsPage({ app, api, user, toast }));
  draw();
}
