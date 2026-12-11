// Weekly report page: one week's figures from the records on file (worked out on the server, weekly.js),
// compared with the week before. Click a figure to see the tenants behind it. Download as PDF or CSV.
import { esc, post, checkThis, spinner } from "/aiui.js";
import { user, ROLES } from "/shell.js";
import { downloadPdf } from "/pdfwrite.js";

const day = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const shift = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const show = (f, v = f.value, of = f.of) => (v == null ? "–" : `${v}${f.pct ? "%" : ""}${of != null ? ` of ${of}` : ""}`);
// Up or down on last week, with a word as well as an arrow; green when it moved the good way.
function change(f) {
  if (f.value == null || f.before == null || f.value === f.before) return `<span class="muted">Same as last week (${esc(show(f, f.before, f.beforeOf))})</span>`;
  const up = f.value > f.before, good = f.better === "" ? "" : (up === (f.better === "up") ? "good" : "bad");
  return `<span class="${good}">${up ? "▲ Up" : "▼ Down"}</span> <span class="muted">from ${esc(show(f, f.before, f.beforeOf))} last week</span>`;
}
const scopeWords = (d, u) => (d.worker ? `${d.worker}'s tenants` : { worker: "Your tenants", manager: "Your team", admin: "Whole organisation", auditor: "Whole organisation", rsl: "All tenants, figures only (no names)", agent: "Tenants in your properties, figures only" }[u.role] ?? "");
const csvCell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

export async function weeklyPage(app, { api, query = "" }) {
  const u = user(), q = new URLSearchParams(query);
  let d;
  try { d = await api(`/api/weekly?${q}`); } catch (e) { app.innerHTML = `<h1>Weekly report</h1><div class="alert" role="alert">${esc(e.message)}</div>`; return; }
  const go = (from, worker = d.worker) => (location.hash = `#/weekly?${new URLSearchParams({ from, ...(worker && { worker }) })}`);
  const title = `Weekly report: ${day(d.from)} to ${day(d.to)}`, scope = scopeWords(d, u);
  app.innerHTML = `<div class="row between wrap"><div><h1>Weekly report</h1><div class="muted">${esc(day(d.from))} to ${esc(day(d.to))} · ${esc(scope)} · ${d.tenants} tenant${d.tenants === 1 ? "" : "s"} · worked out from the records on file</div></div>
    <div class="row wrap"><button type="button" class="btn ghost sm" id="wk-pdf">Download PDF</button><button type="button" class="btn ghost sm" id="wk-csv">Download CSV</button></div></div>
  <div class="card no-print"><div class="row wrap">
    <button type="button" class="btn ghost sm" id="wk-prev">◀ Week before</button>
    <label class="row">Any day in the week <input type="date" id="wk-day" value="${esc(d.from)}" max="${esc(d.today)}"></label>
    <button type="button" class="btn ghost sm" id="wk-next"${shift(d.from, 7) > d.today ? " disabled" : ""}>Week after ▶</button>
    ${d.workers.length ? `<label class="row">Worker <select id="wk-worker"><option value="">Everyone</option>${d.workers.map((w) => `<option${w === d.worker ? " selected" : ""}>${esc(w)}</option>`).join("")}</select></label>` : ""}
  </div></div>
  <div class="card"><div class="row between wrap"><h2>What went well / What needs doing next week</h2><button type="button" class="btn ghost sm" id="wk-ai">Draft with AI</button></div>
    <div id="wk-sum" class="muted">The AI drafts this from the figures below only. You check it.</div></div>
  <div class="grid stats wk-grid">${d.figures.map((f, i) => `<button type="button" class="card stat wk-fig" data-i="${i}"${d.figuresOnly ? " disabled" : ""} aria-expanded="false">
    <div class="muted">${esc(f.label)}</div><div class="big">${esc(show(f))}</div>${f.sub ? `<div class="muted">${esc(f.sub)}</div>` : ""}<div class="wk-chg">${change(f)}</div></button>`).join("")}</div>
  <div id="wk-who"></div>
  ${d.figuresOnly ? `<div class="muted">Figures only: names and notes are not shown to your role.</div>` : `<div class="muted">Click a figure to see the tenants behind it.</div>`}`;
  const $ = (s) => app.querySelector(s);
  $("#wk-prev").onclick = () => go(shift(d.from, -7));
  $("#wk-next").onclick = () => go(shift(d.from, 7));
  $("#wk-day").onchange = (e) => e.target.value && go(e.target.value);
  if ($("#wk-worker")) $("#wk-worker").onchange = (e) => go(d.from, e.target.value);
  app.querySelectorAll(".wk-fig").forEach((b) => (b.onclick = () => {
    const f = d.figures[b.dataset.i], open = b.getAttribute("aria-expanded") === "true";
    app.querySelectorAll(".wk-fig").forEach((x) => x.setAttribute("aria-expanded", "false"));
    if (open) return ($("#wk-who").innerHTML = "");
    b.setAttribute("aria-expanded", "true");
    $("#wk-who").innerHTML = `<div class="card"><h2>${esc(f.label)} <span class="count">${f.tenants.length}</span></h2>${f.tenants.map((t) => `<a class="line" href="${esc(t.href)}"><b>${esc(t.name)}</b> <span class="muted">${esc(t.text)}</span></a>`).join("") || '<div class="muted">Nobody this week.</div>'}</div>`;
    $("#wk-who").scrollIntoView({ block: "nearest", behavior: "smooth" });
  }));
  let ai = null;
  $("#wk-ai").onclick = async () => {
    $("#wk-sum").innerHTML = spinner("Drafting from the figures…");
    try {
      ({ ai } = await post("/api/weekly/summary", { from: d.from, worker: d.worker }));
      const list = (h, xs) => `<div class="label">${h}</div>${xs.map((x) => `<div>• ${esc(x)}</div>`).join("") || '<div class="muted">Nothing.</div>'}`;
      $("#wk-sum").outerHTML = `<div id="wk-sum" class="ai-answer">${list("What went well", ai.wentWell)}${list("What needs doing next week", ai.nextWeek)}${checkThis("It was drafted from the figures on this page only. Check it against them.")}</div>`;
    } catch (e) { $("#wk-sum").innerHTML = `<div class="alert" role="alert">${esc(e.message)}</div>`; }
  };
  const name = `Weekly report ${d.from}${d.worker ? ` ${d.worker}` : ""}`;
  $("#wk-pdf").onclick = () => downloadPdf(name, [
    { h1: "Weekly report" }, { p: `${day(d.from)} to ${day(d.to)}. ${scope}. ${d.tenants} tenants. Worked out from the records on file.`, muted: true },
    ...(ai ? [{ h2: "What went well (AI draft, checked by the reader)" }, ...ai.wentWell.map((p) => ({ p: `- ${p}` })), { h2: "What needs doing next week" }, ...ai.nextWeek.map((p) => ({ p: `- ${p}` }))] : []),
    { h2: "Figures" }, { table: [["Figure", "This week", "Last week"], ...d.figures.map((f) => [f.label, show(f), show(f, f.before, f.beforeOf)])], widths: [255, 120, 120] },
    ...(d.figuresOnly ? [] : d.figures.filter((f) => f.tenants.length).flatMap((f) => [{ h2: f.label }, { table: [["Tenant", "Detail"], ...f.tenants.map((t) => [t.name, t.text])], widths: [150, 345] }])),
  ], `${ROLES[u.role]?.label ?? u.role} - ${u.name}`);
  $("#wk-csv").onclick = () => {
    const rows = [["Figure", "This week", "Last week", ...(d.figuresOnly ? [] : ["Tenant", "Detail"])],
      ...d.figures.flatMap((f) => (d.figuresOnly || !f.tenants.length ? [[f.label, show(f), show(f, f.before, f.beforeOf)]] : f.tenants.map((t) => [f.label, show(f), show(f, f.before, f.beforeOf), t.name, t.text])))];
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([rows.map((r) => r.map(csvCell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" })), download: `${name}.csv` });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
}
