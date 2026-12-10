// RSL governance pages (docs/rsl-governance.md): every tenant, rolled up by managing agent → property → anonymised tenant rows.
// The server sends figures, initials and references only; nothing here links into a tenant's file.
// Also the managing agent's card of RSL requests on their dashboard.
import { printDoc } from "/actions.js";
import { dateField, wirePickers } from "/datepick.js";
import { addDays, localIso } from "/timeline.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const nice = (d) => (d ? new Date(`${d}T12:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "");
const pct = (v) => (v == null ? "–" : `${v}%`);
const score = (v, rag) => (v == null ? `<span class="pill soft">Not audited</span>` : `<span class="pill ${rag}">${v}/20</span>`);
const trend = (t) => (t == null ? "–" : t > 0 ? `<span class="good">+${t}</span>` : t < 0 ? `<b class="bad">−${-t}</b>` : "0");
const n = (v) => (v ? `<b class="bad">${v.toLocaleString()}</b>` : "0");
const mix = (r) => `<span class="rsl-mix" title="GREEN ${r.GREEN} · AMBER ${r.AMBER} · RED ${r.RED} · not audited ${r.none}">${["GREEN", "AMBER", "RED"].map((k) => `<span class="pill ${k}">${r[k].toLocaleString()}</span>`).join("")}<span class="pill soft">${r.none.toLocaleString()}</span></span>`;
const go = (...parts) => `#/governance/${parts.map(encodeURIComponent).join("/")}`;
const LEVEL = ["RED", "AMBER", "soft"], LEVEL_WORD = ["Urgent", "Soon", "Watch"];

// The same columns for an agent, a property and the RSL total.
const COLS = [["Tenants", (x) => x.tenants.toLocaleString()], ["Audited in time", (x) => pct(x.coverage)], ["Average score", (x) => score(x.avg, x.avgRag)], ["GREEN · AMBER · RED · not audited", (x) => mix(x.rag)],
  ["Notes on the day", (x) => pct(x.onDayPct)], ["Sessions with proof", (x) => pct(x.proofPct)], ["Open RED tasks", (x) => n(x.redTasks)], ["Overdue tasks", (x) => n(x.overdueTasks)], ["Trend vs last month", (x) => trend(x.trend)]];
const table = (first, rows, cell, extra = "") => `<div class="scroll"><table class="tbl num rsl-tbl"><tr><th>${first}</th>${extra ? "<th>Provider</th>" : ""}${COLS.map(([h]) => `<th>${h}</th>`).join("")}</tr>
  ${rows.map((x) => `<tr><td>${cell(x)}</td>${extra ? `<td class="text">${esc(x.provider || "–")}</td>` : ""}${COLS.map(([, f]) => `<td>${f(x)}</td>`).join("")}</tr>`).join("")}</table></div>`;

const flagRow = (f) => `<div class="rsl-flag"><span class="pill ${LEVEL[f.level]}">${LEVEL_WORD[f.level]}</span>
  <div><div><b>${esc(f.label)}</b>: ${f.kind === "drop" ? esc(f.detail) : `${f.count.toLocaleString()}${f.detail ? ` (${esc(f.detail)})` : ""}`} · <a href="${go(f.agent)}">${esc(f.agent)}</a></div>
  <div class="muted">${f.where.length ? `At ${f.where.map((w) => `${esc(w.name)} (${w.count})`).join(", ")}${f.more ? ` and ${f.more} more ${f.more === 1 ? "property" : "properties"}` : ""}. ` : ""}${f.since ? (f.since === "last month" ? "Since last month." : `Since ${esc(nice(f.since))}.`) : ""}</div></div></div>`;

const requestForm = (d, agent = "") => `<details class="card"><summary><b>Ask a managing agent for an audit or an action plan</b></summary>
  <form id="rq-form" class="stack" novalidate><div class="grid"><div><label for="rq-agent">Managing agent</label><select id="rq-agent" required><option value="">Pick one</option>${d.agents.filter((a) => a.name !== "No managing agent set").map((a) => `<option${a.name === agent ? " selected" : ""}>${esc(a.name)}</option>`).join("")}</select></div>
    <div><label for="rq-kind">What you need</label><select id="rq-kind">${Object.entries(d.kinds).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join("")}</select></div></div>
    ${dateField({ id: "rq-due", label: "Due by", value: addDays(localIso(), 14), chips: [7, 14, 28].map((k) => ({ value: addDays(localIso(), k), label: `In ${k} days` })), other: "Pick a date…", rule: (v) => (v < localIso() ? "The due date cannot be in the past" : "") })}
    <div><label for="rq-note">What and why</label><textarea id="rq-note" rows="3" maxlength="500" placeholder="e.g. Audit coverage is 40%. Audit every file not audited since September and send an action plan."></textarea></div>
    <div><label for="rq-by">Your name</label><input id="rq-by" maxlength="80"></div>
    <div class="actions"><button class="btn">Send request</button></div><div class="muted">The agent sees it on their dashboard with the due date. It is logged and cannot be edited.</div></form></details>`;

function wireRequest(app, api, user, toast, reload) {
  const form = app.querySelector("#rq-form");
  if (!form) return;
  wirePickers(form);
  form.querySelector("#rq-by").value = user().name;
  form.onsubmit = async (e) => {
    e.preventDefault();
    form.querySelector(".alert")?.remove();
    const v = (id) => form.querySelector(`#${id}`).value.trim();
    try { await api("/api/rsl/request", { role: user().role, agent: v("rq-agent"), kind: v("rq-kind"), due: v("rq-due"), note: v("rq-note"), by: v("rq-by") }); toast("Request sent"); reload(); }
    catch (err) { form.insertAdjacentHTML("afterbegin", `<div class="alert" role="alert">${esc(err.message)}</div>`); }
  };
}

const STATUS = { open: ["soft", "Open"], overdue: ["RED", "Overdue"], done: ["GREEN", "Done"] };
const requestRow = (q, kinds) => `<div class="rsl-flag"><span class="pill ${STATUS[q.status][0]}">${STATUS[q.status][1]}</span><div>
  <div><b>${esc(kinds[q.kind] ?? q.kind)}</b> · ${esc(q.agent)} · due ${esc(nice(q.due))}</div><div class="muted">${esc(q.note)} (${esc(q.by)}, ${esc(nice(q.at.slice(0, 10)))})</div>
  ${q.reply ? `<div class="muted">Reply from ${esc(q.reply.by)} on ${esc(nice(q.reply.at.slice(0, 10)))}: ${esc(q.reply.text)}</div>` : ""}</div></div>`;

const settingsForm = (s, log) => `<details class="card"><summary><b>Your thresholds</b> <span class="muted">minimum score ${s.minScore}/20 · audit every ${s.auditDays} days · no contact ${s.noContactDays}+ days · sharp drop ${s.dropPoints}+ points</span></summary>
  <form id="th-form" class="stack" novalidate><div class="grid">
    ${[["minScore", "Minimum average score (out of 20)", 0, 20], ["auditDays", "Audit every (days)", 7, 365], ["noContactDays", "Flag no contact after (days)", 1, 90], ["dropPoints", "A sharp drop is (points)", 1, 20]]
      .map(([k, label, min, max]) => `<div><label for="th-${k}">${label}</label><input id="th-${k}" type="number" inputmode="numeric" min="${min}" max="${max}" value="${s[k]}"></div>`).join("")}</div>
    <div><label for="th-by">Your name</label><input id="th-by" maxlength="80"></div>
    <div class="actions"><button class="btn">Save thresholds</button></div>
    <div class="muted">Changes apply to every figure and flag straight away. Each change is logged${log.length ? `; last by ${esc(log.at(-1).by)} on ${esc(nice(log.at(-1).at.slice(0, 10)))}` : ""}.</div></form></details>`;

// Home: one score, flags, the agents worst first, requests, thresholds, exports.
export async function governancePage(ctx, id, sub) {
  if (id) return sub ? propertyPage(ctx, decodeURIComponent(id), decodeURIComponent(sub)) : agentPage(ctx, decodeURIComponent(id));
  const { app, api, user, toast } = ctx, t0 = performance.now(), d = await api("/api/rsl"), ms = Math.round(performance.now() - t0), o = d.overall;
  const open = d.requests.filter((q) => q.status !== "done");
  app.innerHTML = `<div class="row between wrap"><div><h1>Governance</h1><div class="muted">Every tenant, by managing agent. Counts, scores and initials only: no names or notes.${d.scale ? " <b>Fictional scale dataset.</b>" : ""}</div></div>
    <div class="row"><button class="btn ghost" id="rsl-csv">Export CSV</button><button class="btn" id="rsl-pdf">Governance report (PDF)</button></div></div>
  <div class="grid stats"><div class="card stat"><div class="muted">Governance score</div><div class="big">${o.avg ?? "–"}<span class="muted">/20</span></div>${o.avgRag ? `<span class="pill ${o.avgRag}">${o.avgRag}</span>` : ""}<div class="muted">Average file audit across ${o.audited.toLocaleString()} audited tenants</div></div>
    <div class="card stat"><div class="muted">Tenants</div><div class="big">${o.tenants.toLocaleString()}</div><div class="muted">${d.agents.length} managing agents</div></div>
    <div class="card stat"><div class="muted">Audited in the last ${d.settings.auditDays} days</div><div class="big">${pct(o.coverage)}</div><div class="muted">${o.rag.none.toLocaleString()} never audited</div></div>
    <div class="card stat"><div class="muted">Sessions with proof</div><div class="big">${pct(o.proofPct)}</div><div class="muted">${pct(o.onDayPct)} written on the day</div></div>
    <div class="card stat"><div class="muted">Trend vs last month</div><div class="big">${trend(o.trend)}</div><div class="muted">${open.length} request${open.length === 1 ? "" : "s"} open</div></div></div>
  <section class="card" aria-labelledby="fl-h"><div class="row between"><h2 id="fl-h">Flags <span class="count">${d.flags.length}</span></h2><span class="muted">Most urgent first. Safeguarding is a count only.</span></div>
    ${d.flags.length ? `<div class="rsl-flags">${d.flags.slice(0, 12).map(flagRow).join("")}</div>${d.flags.length > 12 ? `<details><summary>Show all ${d.flags.length} flags</summary><div class="rsl-flags">${d.flags.slice(12).map(flagRow).join("")}</div></details>` : ""}` : `<div class="banner GREEN">No flags ✓</div>`}</section>
  <section class="card" aria-labelledby="ag-h"><div class="row between"><h2 id="ag-h">Managing agents</h2><span class="muted">Worst first. Open one to see its properties.</span></div>
    ${table("Managing agent", d.agents, (a) => `<a href="${go(a.name)}">${esc(a.name)}</a><div class="muted">${a.properties.toLocaleString()} properties</div>`)}
    ${table("All agents", [o], () => "<b>RSL total</b>")}</section>
  <section class="card" aria-labelledby="rq-h"><h2 id="rq-h">Requests to managing agents <span class="count">${d.requests.length}</span></h2>
    ${d.requests.length ? d.requests.slice(0, 20).map((q) => requestRow(q, d.kinds)).join("") : `<div class="muted">No requests yet.</div>`}</section>
  ${requestForm(d)}${settingsForm(d.settings, d.settingsLog)}
  <div class="muted">Worked out from ${o.tenants.toLocaleString()} tenants in ${ms} ms. Archived tenants are left out; tenants never audited are shown as not audited, not as 0.</div>`;
  wireRequest(app, api, user, toast, () => governancePage(ctx));
  const th = app.querySelector("#th-form");
  th.querySelector("#th-by").value = user().name;
  th.onsubmit = async (e) => {
    e.preventDefault();
    th.querySelector(".alert")?.remove();
    const v = (k) => th.querySelector(`#th-${k}`).value.trim();
    try { await api("/api/rsl/settings", { role: user().role, by: v("by"), minScore: v("minScore"), auditDays: v("auditDays"), noContactDays: v("noContactDays"), dropPoints: v("dropPoints") }); toast("Thresholds saved"); governancePage(ctx); }
    catch (err) { th.insertAdjacentHTML("afterbegin", `<div class="alert" role="alert">${esc(err.message)}</div>`); }
  };
  app.querySelector("#rsl-csv").onclick = () => download(`RSL governance ${d.today}.csv`, csv(d));
  app.querySelector("#rsl-pdf").onclick = () => printDoc(`RSL governance ${d.today}`, report(d, user()));
}

async function agentPage(ctx, name) {
  const { app, api, user, toast } = ctx, [a, d] = await Promise.all([api(`/api/rsl/agent?agent=${encodeURIComponent(name)}`), api("/api/rsl")]), flags = d.flags.filter((f) => f.agent === a.name).map(flagRow).join("");
  app.innerHTML = `<a class="back" href="#/governance">← Governance</a><h1>${esc(a.name)}</h1>
  <div class="muted">${a.properties.length} properties${a.providers.length ? ` · providers: ${esc(a.providers.join(", "))}` : ""}</div>
  <div class="card">${table("Whole agent", [a], () => "<b>Total</b>")}</div>
  ${flags ? `<section class="card"><h2>Flags</h2><div class="rsl-flags">${flags}</div></section>` : ""}
  <section class="card"><div class="row between"><h2>Properties</h2><span class="muted">Worst first. Open one to see its tenants (initials and reference only).</span></div>
    ${table("Property", a.properties, (p) => `<a href="${go(a.name, p.id)}">${esc(p.name)}</a>`, true)}</section>
  ${requestForm(d, a.name)}`;
  wireRequest(app, api, user, toast, () => agentPage(ctx, name));
}

async function propertyPage({ app, api }, agent, id) {
  const p = await api(`/api/rsl/property?agent=${encodeURIComponent(agent)}&id=${encodeURIComponent(id)}`);
  app.innerHTML = `<a class="back" href="${go(agent)}">← ${esc(agent)}</a><h1>${esc(p.name)}</h1><div class="muted">${esc(p.provider || "No provider set")} · ${p.tenants} tenants</div>
  <div class="card">${table("Whole property", [p], () => "<b>Total</b>")}</div>
  <section class="card"><h2>Tenants</h2><div class="muted">Initials and reference only. The managing agent holds the files; ask them for an audit if something needs looking at.</div>
  <div class="scroll"><table class="tbl num text-last"><tr><th>Tenant</th><th>Score</th><th>Last audit</th><th>Days since contact</th><th>Sessions (3 months)</th><th>On the day</th><th>With proof</th><th>Safeguarding</th><th>Open RED tasks</th><th>Overdue tasks</th><th>Flags</th></tr>
  ${p.rows.map((t) => `<tr><td><b>${esc(t.initials)}</b> <span class="muted nowrap">${esc(t.ref)}</span></td><td>${score(t.score, t.rag)}</td><td>${t.auditDate ? esc(nice(t.auditDate)) : "–"}</td><td>${t.daysSinceContact ?? "Never"}</td>
    <td>${t.sessions}</td><td>${t.onDay}</td><td>${t.withProof}</td><td>${n(t.safeguarding)}</td><td>${n(t.redTasks)}</td><td>${n(t.overdueTasks)}</td><td>${t.flags.map((f) => `<span class="pill soft">${esc(f)}</span>`).join(" ") || "–"}</td></tr>`).join("")}</table></div></section>`;
}

// CSV: the RSL total, every agent, then every flag. Figures only, like the page.
const cell = (v) => (/[",\n]/.test(String(v ?? "")) ? `"${String(v).replace(/"/g, '""')}"` : String(v ?? ""));
export function csv(d) {
  const head = ["Managing agent", "Tenants", "Properties", "Audited in time %", "Average score /20", "RAG", "GREEN", "AMBER", "RED", "Not audited", "Notes on the day %", "Sessions with proof %", "Open RED tasks", "Overdue tasks", "Trend vs last month"];
  const row = (name, x, props) => [name, x.tenants, props, x.coverage, x.avg, x.avgRag, x.rag.GREEN, x.rag.AMBER, x.rag.RED, x.rag.none, x.onDayPct, x.proofPct, x.redTasks, x.overdueTasks, x.trend];
  const lines = [head, row("RSL total", d.overall, d.agents.reduce((s, a) => s + a.properties, 0)), ...d.agents.map((a) => row(a.name, a, a.properties)), [],
    ["Flag", "Managing agent", "How many", "Where", "Since"], ...d.flags.map((f) => [f.label, f.agent, f.kind === "drop" ? f.detail : f.count, f.where.map((w) => `${w.name} (${w.count})`).join("; ") + (f.more ? `; and ${f.more} more` : ""), f.since ?? ""])];
  return lines.map((l) => l.map(cell).join(",")).join("\r\n");
}
function download(name, text) {
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" })), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const report = (d, u) => `<h1>RSL governance report</h1><p class="muted">${esc(nice(d.today))} · exported by ${esc(u.name)} · figures, initials and references only; no tenant names or notes. Prototype: fictional data only.</p>
  <p><b>Governance score ${d.overall.avg ?? "–"}/20 ${d.overall.avgRag ?? ""}</b> across ${d.overall.audited.toLocaleString()} audited tenants of ${d.overall.tenants.toLocaleString()}. Audited in the last ${d.settings.auditDays} days: ${pct(d.overall.coverage)}. Sessions with proof: ${pct(d.overall.proofPct)}. Notes on the day: ${pct(d.overall.onDayPct)}.</p>
  <h2>Flags</h2>${d.flags.map((f) => `<div class="ev">${flagRow(f).replace(/<a [^>]*>|<\/a>/g, "")}</div>`).join("") || "<p>None.</p>"}
  <h2>Managing agents (worst first)</h2>${table("Managing agent", d.agents, (a) => esc(a.name))}${table("All agents", [d.overall], () => "RSL total")}
  <p class="muted">Thresholds: minimum score ${d.settings.minScore}/20, audit every ${d.settings.auditDays} days, no contact after ${d.settings.noContactDays} days, sharp drop ${d.settings.dropPoints} points.</p>`;

// The managing agent's dashboard card: requests from the RSL to the agents whose properties they run, with a reply box.
export async function rslRequestsCard({ app, api, user, toast }, agents, reload) {
  const mine = (await api("/api/rsl/requests")).filter((q) => agents.includes(q.agent));
  if (!mine.length) return;
  const todo = mine.filter((q) => q.status !== "done"), kinds = { audit: "File audit", plan: "Action plan" };
  app.querySelector(".stats").insertAdjacentHTML("afterend", `<section class="card" id="rsl-req"><h2>Requests from the RSL <span class="count">${todo.length}</span></h2>
    ${todo.map((q) => `<div class="rsl-ask">${requestRow(q, kinds)}<form class="row wrap" data-q="${esc(q.id)}"><label class="sr" for="rp-${esc(q.id)}">What was done</label><input id="rp-${esc(q.id)}" placeholder="What was done" maxlength="500" style="flex:1;min-width:220px"><button class="btn sm">Mark done</button></form></div>`).join("") || `<div class="muted">Nothing open ✓</div>`}
    ${mine.length > todo.length ? `<details><summary>Done (${mine.length - todo.length})</summary>${mine.filter((q) => q.status === "done").map((q) => requestRow(q, kinds)).join("")}</details>` : ""}</section>`);
  app.querySelectorAll("#rsl-req form[data-q]").forEach((f) => (f.onsubmit = async (e) => {
    e.preventDefault();
    f.querySelector(".alert")?.remove();
    try { await api("/api/rsl/reply", { role: user().role, requestId: f.dataset.q, by: user().name, text: f.querySelector("input").value }); toast("Reply sent to the RSL"); reload(); }
    catch (err) { f.insertAdjacentHTML("afterbegin", `<div class="alert" role="alert">${esc(err.message)}</div>`); }
  }));
}
