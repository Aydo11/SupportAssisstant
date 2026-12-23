// RSL governance pages (docs/rsl-governance.md): every tenant, rolled up by managing agent → property → anonymised tenant rows.
// The server sends figures, initials and references only; nothing here links into a tenant's file.
// Also the managing agent's card of RSL requests on their dashboard.
import { exportBlocks } from "/pdfwrite.js";
import { dateField, wirePickers } from "/datepick.js";
import { addDays, localIso } from "/timeline.js";
import { readFile } from "/files.js";
import { explain } from "/words.js";

const many = (n, one, more) => `${n.toLocaleString()} ${n === 1 ? one : more}`;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const nice = (d) => (d ? new Date(`${d}T12:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "");
const pct = (v) => (v == null ? "–" : `${v}%`);
// Steps done alone in signed notes, last 12 weeks (outcomes.js via governance.js): a share of counts, never who.
const alone = (x) => (x.alonePct == null ? `<span class="muted">Not enough yet</span>` : `${x.alonePct}%`);
const score = (v, rag) => (v == null ? `<span class="pill soft">Not audited</span>` : `<span class="pill ${rag}">${v}/20</span>`);
const trend = (t) => (t == null ? "–" : t > 0 ? `<span class="good">+${t}</span>` : t < 0 ? `<b class="bad">−${-t}</b>` : "0");
const n = (v) => (v ? `<b class="bad">${v.toLocaleString()}</b>` : "0");
const mix = (r) => `<span class="rsl-mix" title="GREEN ${r.GREEN} · AMBER ${r.AMBER} · RED ${r.RED} · not audited ${r.none}">${["GREEN", "AMBER", "RED"].map((k) => `<span class="pill ${k}">${r[k].toLocaleString()}</span>`).join("")}<span class="pill soft">${r.none.toLocaleString()}</span></span>`;
const enc = encodeURIComponent;
const go = (agent, id) => (id ? `#/governance/property/${enc(agent)}/${enc(id)}` : `#/governance/agent/${enc(agent)}`);
const toTenant = (ref) => `#/governance/tenant/${enc(ref)}`;
const LEVEL = ["RED", "AMBER", "soft"], LEVEL_WORD = ["Urgent", "Soon", "Watch"];

// The same columns for an agent, a property and the RSL total.
const COLS = [["Tenants", (x) => x.tenants.toLocaleString()], ["Audited in time", (x) => pct(x.coverage)], ["Average score", (x) => score(x.avg, x.avgRag)], ["GREEN · AMBER · RED · not audited", (x) => mix(x.rag)],
  ["Notes on the day", (x) => pct(x.onDayPct)], ["Sessions with proof", (x) => pct(x.proofPct)], ["Steps done alone (12 weeks)", alone], ["Open RED tasks", (x) => n(x.redTasks)], ["Overdue tasks", (x) => n(x.overdueTasks)], ["Trend vs last month", (x) => trend(x.trend)]];
const table = (first, rows, cell, extra = "") => `<div class="scroll"><table class="tbl num rsl-tbl"><tr><th>${first}</th>${extra ? "<th>Provider</th>" : ""}${COLS.map(([h]) => `<th>${h}</th>`).join("")}</tr>
  ${rows.map((x) => `<tr><td>${cell(x)}</td>${extra ? `<td class="text">${esc(x.provider || "–")}</td>` : ""}${COLS.map(([, f]) => `<td>${f(x)}</td>`).join("")}</tr>`).join("")}</table></div>`;

const flagRow = (f) => `<div class="rsl-flag"><span class="pill ${LEVEL[f.level]}">${LEVEL_WORD[f.level]}</span>
  <div><div><b>${esc(f.label)}</b>: ${f.kind === "drop" ? esc(f.detail) : `${f.count.toLocaleString()}${f.detail ? ` (${esc(f.detail)})` : ""}`} · <a href="${go(f.agent)}">${esc(f.agent)}</a></div>
  <div class="muted">${f.where.length ? `At ${f.where.map((w) => `${esc(w.name)} (${w.count})`).join(", ")}${f.more ? ` and ${f.more} more ${f.more === 1 ? "property" : "properties"}` : ""}. ` : ""}${f.since ? (f.since === "last month" ? "Since last month." : `Since ${esc(nice(f.since))}.`) : ""}</div></div></div>`;

const requestForm = (d, agent = "") => `<details class="card"><summary><b>Ask a managing agent for an audit or an action plan</b></summary>
  <form id="rq-form" class="stack" novalidate><div class="grid"><div><label for="rq-agent">Managing agent</label><select id="rq-agent" required><option value="">Pick one</option>${d.agentNames.filter((a) => a !== "No managing agent set").map((a) => `<option${a === agent ? " selected" : ""}>${esc(a)}</option>`).join("")}</select></div>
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

// ---------- Where am I: #/governance/<tab>?filters, #/governance/agent/<name>/<tab>, #/governance/property/<agent>/<id>, #/governance/tenant/<ref> ----------
const here = () => { const [path, qs = ""] = location.hash.slice(2).split("?"); return { parts: path.split("/").slice(1).map(decodeURIComponent), path, q: new URLSearchParams(qs) }; };
// Change some filters; anything but the page number sends you back to page 1.
const setQ = (changes) => {
  const { path, q } = here();
  if (!("page" in changes)) q.delete("page");
  for (const [k, v] of Object.entries(changes)) v === "" || v == null ? q.delete(k) : q.set(k, v);
  location.hash = `#/${path}${q.size ? `?${q}` : ""}`;
};
const TABS = [["overview", "Overview"], ["agents", "Managing agents"], ["properties", "Properties"], ["tenants", "Tenants (audits)"], ["flags", "Flags"], ["requests", "Requests"], ["records", "Record requests"], ["reports", "Reports"]];
const AGENT_TABS = [["summary", "Summary"], ["properties", "Properties"], ["tenants", "Tenants"], ["flags", "Flags"], ["history", "Audit history"], ["requests", "Requests"]];
const tabBar = (list, on, href, label) => `<nav class="tabs" aria-label="${label}">${list.map(([k, l]) => `<a href="${href(k)}"${k === on ? ' aria-current="page"' : ""}>${l}</a>`).join("")}</nav>`;
const crumbs = (list) => `<nav class="crumbs au-k" aria-label="Where you are">${list.map(([l, h], i) => (h && i < list.length - 1 ? `<a href="${h}">${esc(l)}</a>` : `<span>${esc(l)}</span>`)).join(" › ")}</nav>`;
// A sub-page head like the overview's: where you are as the small line, the title, its facts under it, the main button on the right.
const pageHead = (trail, title, sub, acts = "") => `<div class="rs-head tk-head"><div>${crumbs(trail)}<h1>${title}</h1><div class="tk-sub">${sub}</div></div>${acts ? `<div class="tk-acts">${acts}</div>` : ""}</div>`;
const stat = (label, big, sub = "") => `<div class="card stat"><div class="muted">${label}</div><div class="big">${big}</div>${sub ? `<div class="muted">${sub}</div>` : ""}</div>`;
// Bars for a trend: one per month (or week), height from the value; the number is written under each bar.
const bars = (items, max, label) => `<div class="rsl-bars" role="img" aria-label="${esc(label)}">${items.map(([k, v]) => `<div class="rsl-bar"><span style="height:${v == null ? 0 : Math.max(4, Math.round((v / max) * 100))}%"></span><b>${v ?? "–"}</b><i>${esc(k)}</i></div>`).join("")}</div>`;
const monthName = (m) => new Date(`${m}-15T12:00`).toLocaleDateString("en-GB", { month: "short" });
const FLAG_KINDS = { autoRed: "Auto-RED", safeguarding: "Safeguarding", noContact: "No contact", redNoTasks: "RED with no tasks", auditOverdue: "Audit overdue" };

// The three list kinds: columns are [heading, sort key or "", cell, CSV value].
const ragMix = (x) => mix(x.rag);
const LISTS = {
  agents: { label: "managing agents", cols: [
    ["Managing agent", "name", (a) => `<a href="${go(a.name)}">${esc(a.name)}</a><div class="muted">${many(a.properties, "property", "properties")}${a.providers?.length ? ` · ${esc(a.providers.slice(0, 2).join(", "))}${a.providers.length > 2 ? "…" : ""}` : ""}</div>`, (a) => a.name],
    ["Tenants", "tenants", (a) => a.tenants.toLocaleString(), (a) => a.tenants], ["Audited in time", "coverage", (a) => pct(a.coverage), (a) => a.coverage],
    ["Average score", "avg", (a) => score(a.avg, a.avgRag), (a) => a.avg], ["GREEN · AMBER · RED · not audited", "", ragMix, (a) => `${a.rag.GREEN}/${a.rag.AMBER}/${a.rag.RED}/${a.rag.none}`],
    ["Notes on the day", "onDayPct", (a) => pct(a.onDayPct), (a) => a.onDayPct], ["With proof", "proofPct", (a) => pct(a.proofPct), (a) => a.proofPct], ["Steps done alone (12 weeks)", "alonePct", alone, (a) => a.alonePct],
    ["Open RED tasks", "redTasks", (a) => n(a.redTasks), (a) => a.redTasks], ["Overdue tasks", "overdueTasks", (a) => n(a.overdueTasks), (a) => a.overdueTasks], ["Trend", "trend", (a) => trend(a.trend), (a) => a.trend]] },
  properties: { label: "properties", cols: [
    ["Property", "name", (p) => `<a href="${go(p.agent, p.id)}">${esc(p.name)}</a><div class="muted">${esc(p.agent)}</div>`, (p) => p.name], ["Managing agent", "agent", null, (p) => p.agent],
    ["Provider", "provider", (p) => esc(p.provider || "–"), (p) => p.provider], ["Tenants", "tenants", (p) => p.tenants, (p) => p.tenants], ["Audited in time", "coverage", (p) => pct(p.coverage), (p) => p.coverage],
    ["Average score", "avg", (p) => score(p.avg, p.avgRag), (p) => p.avg], ["GREEN · AMBER · RED · not audited", "", ragMix, (p) => `${p.rag.GREEN}/${p.rag.AMBER}/${p.rag.RED}/${p.rag.none}`],
    ["With proof", "proofPct", (p) => pct(p.proofPct), (p) => p.proofPct], ["Steps done alone (12 weeks)", "alonePct", alone, (p) => p.alonePct], ["Overdue tasks", "overdueTasks", (p) => n(p.overdueTasks), (p) => p.overdueTasks], ["Trend", "trend", (p) => trend(p.trend), (p) => p.trend]] },
  tenants: { label: "tenants", cols: [
    ["Tenant", "initials", (t) => `<a href="${toTenant(t.ref)}"><b>${esc(t.initials)}</b> <span class="nowrap">${esc(t.ref)}</span></a>`, (t) => `${t.initials} ${t.ref}`],
    ["Property", "property", (t) => `<a href="${go(t.agent, t.propertyId)}">${esc(t.property)}</a><div class="muted">${esc(t.agent)}</div>`, (t) => t.property], ["Managing agent", "agent", null, (t) => t.agent],
    ["Score", "score", (t) => score(t.score, t.rag), (t) => t.score], ["Last audit", "auditDate", (t) => (t.auditDate ? esc(nice(t.auditDate)) : "Never"), (t) => t.auditDate],
    ["Days since contact", "daysSinceContact", (t) => t.daysSinceContact ?? "Never", (t) => t.daysSinceContact], ["With proof", "proofPct", (t) => pct(t.proofPct), (t) => t.proofPct],
    ["Safeguarding (count)", "safeguarding", (t) => n(t.safeguarding), (t) => t.safeguarding], ["Open RED tasks", "redTasks", (t) => n(t.redTasks), (t) => t.redTasks],
    ["Flags", "", (t) => t.flags.map((f) => `<span class="pill soft">${esc(f)}</span>`).join(" ") || "–", (t) => t.flags.join("; ")]] },
};
const listUrl = (kind, q, fixed = {}) => { const p = new URLSearchParams({ ...Object.fromEntries(q), ...fixed, kind }); return `/api/rsl/list?${p}`; };

// One list with its filter bar, sortable headings, pages and a CSV of everything that matches.
async function listBlock(ctx, kind, fixed = {}, meta = {}) {
  const { api } = ctx, { q } = here(), L = LISTS[kind], d = await api(listUrl(kind, q, fixed)), sort = q.get("sort") ?? "", dir = q.get("dir") ?? "asc";
  const cols = L.cols.filter(([, , cell]) => cell);
  const opt = (k, list, all) => `<select data-f="${k}" aria-label="${all}"><option value="">${all}</option>${list.map(([v, l]) => `<option value="${esc(v)}"${q.get(k) === v ? " selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
  const flags = Object.entries(FLAG_KINDS).concat(kind === "tenants" ? [] : [["belowMin", "Below your minimum"]]);
  const head = cols.map(([h, k]) => (k ? `<th data-l="${esc(h)}"><button type="button" class="sort" data-sort="${k}" aria-label="Sort by ${esc(h)}">${esc(h)}${sort === k ? (dir === "desc" ? " ▼" : " ▲") : ""}</button></th>` : `<th data-l="${esc(h)}">${esc(h)}</th>`)).join("");
  return { d, html: `<form class="rsl-filter" role="search"><label class="sr" for="lq-${kind}">Search ${L.label}</label><input id="lq-${kind}" type="search" value="${esc(q.get("q") ?? "")}" placeholder="Search ${L.label}${kind === "tenants" ? " (initials, reference, property, provider)" : " (name or provider)"}"><button class="btn">Search</button>
      ${opt("rag", [["RED", "RED"], ["AMBER", "AMBER"], ["GREEN", "GREEN"], ["none", "Not audited"]], kind === "tenants" ? "Any score" : "Any average")}${opt("flag", flags, "Any flag")}
      ${meta.providers?.length && !fixed.property ? opt("provider", meta.providers.map((p) => [p, p]), "Any provider") : ""}${opt("audited", [["no", kind === "tenants" ? "Never audited only" : "With unaudited tenants"]], "Audited or not")}
      ${[...q.keys()].some((k) => !["page", "t"].includes(k)) ? `<button type="button" class="btn ghost" data-clear>Clear filters</button>` : ""}</form>
    <div class="row between wrap tk-count"><div class="muted" aria-live="polite">${d.total.toLocaleString()} ${L.label}${d.pages > 1 ? ` · page ${d.page} of ${d.pages.toLocaleString()}` : ""}</div><button type="button" class="btn ghost" data-csv>Export these to CSV</button></div>
    ${d.rows.length ? `<section class="card tk-list"><div class="scroll"><table class="tbl num rsl-tbl tk-tbl"><tr>${head}</tr>${d.rows.map((x) => `<tr>${cols.map(([h, , cell]) => `<td data-l="${esc(h)}">${cell(x)}</td>`).join("")}</tr>`).join("")}</table></div></section>` :`<div class="card empty"><div class="muted">Nothing matches. Try clearing a filter.</div></div>`}
    ${d.pages > 1 ? `<div class="row between rsl-pager"><button type="button" class="btn ghost" data-page="${d.page - 1}"${d.page === 1 ? " disabled" : ""}>← Previous</button><span class="muted">Page ${d.page} of ${d.pages.toLocaleString()}</span><button type="button" class="btn ghost" data-page="${d.page + 1}"${d.page === d.pages ? " disabled" : ""}>Next →</button></div>` : ""}`,
    wire(root) {
      root.querySelector(".rsl-filter").onsubmit = (e) => { e.preventDefault(); setQ({ q: root.querySelector(`#lq-${kind}`).value.trim() }); };
      root.querySelectorAll("[data-f]").forEach((el) => (el.onchange = () => setQ({ [el.dataset.f]: el.value })));
      root.querySelector("[data-clear]")?.addEventListener("click", () => { const t = here().q.get("t"); location.hash = `#/${here().path}${t ? `?t=${t}` : ""}`; });
      root.querySelectorAll("[data-sort]").forEach((b) => (b.onclick = () => setQ({ sort: b.dataset.sort, dir: sort === b.dataset.sort && dir === "asc" ? "desc" : "asc" })));
      root.querySelectorAll("[data-page]").forEach((b) => (b.onclick = () => { setQ({ page: b.dataset.page }); scrollTo(0, 0); }));
      root.querySelector("[data-csv]").onclick = async (e) => {
        e.target.disabled = true;
        try {
          const all = await api(`${listUrl(kind, here().q, fixed)}&all=1`);
          download(`RSL ${kind} ${new Date().toISOString().slice(0, 10)}.csv`, [L.cols.map(([h]) => h), ...all.rows.map((x) => L.cols.map(([, , , v]) => v(x)))].map((l) => l.map(cell).join(",")).join("\r\n"));
        } finally { e.target.disabled = false; }
      };
    } };
}
const mount = (block) => { const box = document.createElement("div"); box.innerHTML = block.html; block.wire(box); return box; };

// ---------- PDFs: real files that download, figures and initials only ----------
const FOOT = "RSL governance - figures, initials and references only - Prototype: fictional data";
const txt = (v, suffix = "") => (v == null ? "-" : `${v}${suffix}`);
const figures = (x) => ({ table: [["Tenants", "Audited in time", "Average score", "GREEN / AMBER / RED / not audited", "On the day", "With proof", "Open RED tasks", "Overdue"],
  [x.tenants.toLocaleString(), txt(x.coverage, "%"), x.avg == null ? "Not audited" : `${x.avg}/20 ${x.avgRag ?? ""}`, `${x.rag.GREEN} / ${x.rag.AMBER} / ${x.rag.RED} / ${x.rag.none}`, txt(x.onDayPct, "%"), txt(x.proofPct, "%"), String(x.redTasks), String(x.overdueTasks)]] });
const flagLines = (flags) => flags.map((f) => ({ p: `${LEVEL_WORD[f.level]}: ${f.label}: ${f.kind === "drop" ? f.detail : f.count}${f.where.length ? ` - at ${f.where.map((w) => `${w.name} (${w.count})`).join(", ")}${f.more ? ` and ${f.more} more` : ""}` : ""}${f.since ? `. Since ${f.since === "last month" ? "last month" : nice(f.since)}` : ""}` }));
const tenantTable = (rows) => ({ table: [["Tenant", "Property", "Score", "Last audit", "Days since contact", "With proof", "Flags"],
  ...rows.map((t) => [`${t.initials} ${t.ref}`, t.property, t.score == null ? "Not audited" : `${t.score}/20 ${t.rag ?? ""}`, t.auditDate ? nice(t.auditDate) : "Never", String(t.daysSinceContact ?? "Never"), txt(t.proofPct, "%"), t.flags.join("; ") || "-"])],
  widths: [80, 110, 60, 65, 50, 45, 85] });
function tenantPdf(t, format = "pdf") {
  exportBlocks(format, `${t.initials} ${t.ref} - Audit summary - ${t.rag ?? "Not audited"} - ${new Date().toISOString().slice(0, 10)}`, [
    { h1: `Audit summary: ${t.initials} ${t.ref}` }, { p: `${t.property} - ${t.agent}${t.provider ? ` - ${t.provider}` : ""} - moved in ${nice(t.moveIn)}`, muted: true },
    { p: `Score: ${t.score == null ? "not audited" : `${t.score}/20 ${t.rag}`}${t.autoRed ? " (Auto-RED)" : ""}. ${t.auditDate ? `Audited ${nice(t.auditDate)}.` : "Never audited."}${t.flags.length ? ` Flags: ${t.flags.join("; ")}.` : ""}` },
    { h2: "Audit score by area" }, t.areas.length ? { table: [["Area", "Score", "Why"], ...t.areas.map((x) => [x.label, `${x.score ?? "-"}/4`, x.why || "-"])], widths: [110, 50, 335] } : { p: "No audit yet." },
    { h2: "Findings" }, ...(t.findings.length ? t.findings.map((f) => ({ p: `${(LEVELS[f.level] ?? LEVELS.info)[1]}: ${f.text}` })) : [{ p: "None recorded." }]),
    ...(t.gaps ? [{ p: `${t.gaps} gap(s) in weekly support found by the audit.`, muted: true }] : []),
    { h2: "Contact" }, { p: `Days since last contact: ${t.daysSinceContact ?? "never"}. Longest gap: ${t.longestGap ?? "-"} days. Last 3 months: ${t.sessions} sessions, ${t.onDay} written on the day, ${t.withProof} with proof (${txt(t.proofPct, "%")}).` },
    { p: `Sessions each week, oldest first: ${t.weekly.join(", ")}`, muted: true },
    { h2: "Risks" }, t.risks.length ? { table: [["Risk", "Score", "Support on it"], ...t.risks.map((r) => [r.name, `${r.score}/10`, r.status ?? "-"])], widths: [250, 80, 165] } : { p: "No risk scores on file." },
    { h2: "Actions" }, { p: `Open actions: ${t.openActions}${t.nextDue ? `, next due ${nice(t.nextDue)}` : ""}. Overdue: ${t.overdueTasks}. Open tasks from a RED audit: ${t.redTasks}. Safeguarding flags open: ${t.safeguarding} (count only).` },
    { h2: "Audit history" }, t.hist.length ? { table: [["Date", "Score"], ...[...t.hist].reverse().map(([d, sc]) => [nice(d), `${sc ?? "-"}/20`])], widths: [200, 100] } : { p: "No audits yet." },
    { gap: 10 }, { p: "Initials and a reference only. The managing agent holds the file; text from the audit has names and quotes taken out.", muted: true }], FOOT);
}
async function agentPdf(api, a, format = "pdf") {
  const all = (await api(`/api/rsl/list?kind=tenants&agent=${enc(a.name)}&all=1`)).rows, props = (await api(`/api/rsl/list?kind=properties&agent=${enc(a.name)}&all=1`)).rows;
  exportBlocks(format, `${a.name} - Audit pack - ${a.avgRag ?? "Not audited"} - ${new Date().toISOString().slice(0, 10)}`, [
    { h1: `Audit pack: ${a.name}` }, { p: `${many(a.properties, "property", "properties")} - ${many(a.tenants, "tenant", "tenants")}${a.providers.length ? ` - providers: ${a.providers.join(", ")}` : ""}. ${a.rank} worst of ${many(a.of, "managing agent", "managing agents")}.`, muted: true },
    { h2: "Summary" }, figures(a), { p: `All agents: average ${txt(a.overall.avg, "/20")}, audited in time ${txt(a.overall.coverage, "%")}, with proof ${txt(a.overall.proofPct, "%")}.`, muted: true },
    { h2: "Average score, month by month" }, { table: [["Month", "Average", "Tenants with an audit", "Audits that month"], ...a.months.map((m) => [m.month, txt(m.avg), String(m.audited), String(m.audits)])] },
    { h2: `Flags (${a.flags.length})` }, ...(a.flags.length ? flagLines(a.flags) : [{ p: "No flags." }]),
    { h2: `Properties (${props.length}), worst first` }, { table: [["Property", "Provider", "Tenants", "Audited in time", "Average", "With proof", "Overdue"], ...props.map((p) => [p.name, p.provider || "-", String(p.tenants), txt(p.coverage, "%"), p.avg == null ? "-" : `${p.avg}/20`, txt(p.proofPct, "%"), String(p.overdueTasks)])], widths: [140, 90, 45, 60, 55, 55, 50] },
    { h2: `Every tenant (${all.length}), worst first` }, tenantTable(all),
    { h2: `Requests from the RSL (${a.requests.length})` }, ...(a.requests.length ? a.requests.map((q) => ({ p: `${STATUS[q.status][1]}: ${q.kind === "plan" ? "Action plan" : "File audit"}, due ${nice(q.due)}. ${q.note}${q.reply ? ` Reply: ${q.reply.text}` : ""}` })) : [{ p: "None." }])], FOOT);
}
async function propertyPdf(api, agent, p, format = "pdf") {
  const all = (await api(`/api/rsl/list?kind=tenants&agent=${enc(agent)}&property=${enc(p.id)}&all=1`)).rows;
  exportBlocks(format, `${p.name} - Audit summary - ${new Date().toISOString().slice(0, 10)}`, [{ h1: `Audit summary: ${p.name}` }, { p: `${agent} - ${p.provider || "No provider set"}`, muted: true }, figures(p), { h2: `Tenants (${all.length})` }, tenantTable(all)], FOOT);
}
const governancePdf = (d) => exportBlocks("pdf", `RSL governance report - ${d.today}`, [
  { h1: "RSL governance report" }, { p: `${nice(d.today)} - ${many(d.agentCount, "managing agent", "managing agents")}, ${many(d.propertyCount, "property", "properties")}, ${many(d.overall.tenants, "tenant", "tenants")}.`, muted: true },
  { h2: "Whole portfolio" }, figures(d.overall), { h2: `Flags (${d.flags.length})` }, ...(d.flags.length ? flagLines(d.flags) : [{ p: "None." }]),
  { h2: `Managing agents, worst first (${d.agents.length} shown)` }, { table: [["Managing agent", "Tenants", "Audited in time", "Average", "R / A / G / none", "With proof", "Overdue"], ...d.agents.map((a) => [a.name, String(a.tenants), txt(a.coverage, "%"), a.avg == null ? "-" : `${a.avg}/20`, `${a.rag.RED}/${a.rag.AMBER}/${a.rag.GREEN}/${a.rag.none}`, txt(a.proofPct, "%"), String(a.overdueTasks)])], widths: [150, 45, 60, 55, 75, 55, 55] },
  { p: `Thresholds: minimum score ${d.settings.minScore}/20, audit every ${d.settings.auditDays} days, no contact after ${d.settings.noContactDays} days, sharp drop ${d.settings.dropPoints} points.`, muted: true }], FOOT);

export async function governancePage(ctx) {
  const { parts } = here(), [first = "overview", a, b] = parts;
  if (first === "agent") return agentPage(ctx, a, b || "summary");
  if (first === "property") return propertyPage(ctx, a, b);
  if (first === "tenant") return tenantPage(ctx, a);
  if (first === "batch") return batchPage(ctx, a);
  const { app, api, user, toast } = ctx, tab = TABS.some(([k]) => k === first) ? first : "overview", t0 = performance.now(), d = await api("/api/rsl"), ms = Math.round(performance.now() - t0), o = d.overall;
  const open = d.requests.filter((q) => q.status !== "done");
  // The overview follows the approved design (oversight.html rsl-laptop); the other tabs keep their tab bar.
  const dl = `<svg class="ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>`;
  app.innerHTML = `<div class="rs-page${tab === "overview" ? " rs-over" : ""}"><div class="rs-head"><div><p class="au-k">${esc(nice(d.today))} · ${many(d.agentCount, "managing agent", "managing agents")} · ${many(d.propertyCount, "property", "properties")}${d.scale ? " · <b>Fictional scale dataset</b>" : ""}</p><h1>${TABS.find(([k]) => k === tab)[1]}</h1></div>
    <button type="button" class="btn" id="gv-report">${dl}Download the report</button></div>
    ${tab === "overview" ? "" : tabBar(TABS, tab, (k) => `#/governance/${k}`, "Governance")}<div id="gv-body"></div></div>`;
  const body = app.querySelector("#gv-body");
  // Exports: every agent and every flag in the CSV; the PDF lists the 200 worst agents.
  const full = async (size) => ({ ...d, agents: (await api(`/api/rsl/list?kind=agents&${size}`)).rows, flags: (await api("/api/rsl/flags?all=1")).rows });
  app.querySelector("#gv-report").onclick = async () => governancePdf(await full("size=200"));
  if (tab === "overview") {
    const urgent = d.flags[0], props = (await api("/api/rsl/list?kind=properties&size=10")).rows;
    const big = (n, l) => `<div><div class="n">${n}</div><div class="l">${l}</div></div>`;
    const ragWord = (r) => (r ? { GREEN: "GREEN", AMBER: "AMBER", RED: "RED" }[r] : "No audits");
    const months = d.months.map((m, i) => ({ ...m, rag: m.avg == null ? null : m.avg >= 15 ? "GREEN" : m.avg >= 10 ? "AMBER" : "RED", now: i === d.months.length - 1 }));
    const flagCard = (f) => `<div class="rs-flag"><span class="rs-st ${LEVEL[f.level]}">${esc(f.label)}</span><span>${LEVEL_WORD[f.level]}. ${f.kind === "drop" ? esc(f.detail) : `${f.count.toLocaleString()}${f.detail ? ` (${esc(f.detail)})` : ""}`}${f.where.length ? ` at ${f.where.map((w) => `${esc(w.name)} (${w.count})`).join(", ")}${f.more ? ` and ${f.more} more` : ""}` : ""}, <a href="${go(f.agent)}">${esc(f.agent)}</a>.${f.since ? (f.since === "last month" ? " Since last month." : ` Since ${esc(nice(f.since))}.`) : ""}</span></div>`;
    body.innerHTML = `<p class="rs-sum">${d.flagCount ? `${d.flagCount.toLocaleString()} ${d.flagCount === 1 ? "thing needs" : "things need"} a look.` : "Nothing needs a look right now."} <span>${o.audited.toLocaleString()} of ${many(o.tenants, "tenant", "tenants")} have an audit${urgent ? `. Most urgent: ${esc(urgent.label.toLowerCase())} at ${esc(urgent.agent)}` : ""}.</span></p>
    <div class="rs-stats">${big(o.tenants.toLocaleString(), "People supported")}${big(pct(o.coverage), `Audited in the last ${d.settings.auditDays} days (${o.rag.none.toLocaleString()} never audited)`)}
      ${big(pct(o.proofPct), `Sessions with proof (${pct(o.onDayPct)} written on the day)`)}${big(o.avg == null ? "None yet" : `${o.avg}/20`, o.avg == null ? "Average audit score: no audits yet" : `Average audit score, ${o.avgRag}`)}</div>
    <div class="rs-grid"><section class="card"><h2>Average audit score, each month</h2><p class="muted">Out of 20. 15 or more is GREEN, 10 to 14 AMBER, under 10 RED.</p>
        <div class="rs-trend" role="img" aria-label="${esc(months.map((m) => `${monthName(m.month)} ${m.avg ?? "no audits"}${m.rag ? `, ${m.rag}` : ""}`).join(". "))}">${months.map((m) => `<div><b>${m.avg ?? "–"}</b><i class="${m.rag ?? "none"}${m.now && m.avg != null ? " part" : ""}" style="height:${m.avg == null ? 4 : Math.max(8, Math.round((m.avg / 20) * 136))}px"></i><span>${monthName(m.month)}<br>${m.now ? "So far" : ragWord(m.rag)}</span></div>`).join("")}</div></section>
      <section class="card rs-side"><h2>Worth a look</h2><p class="muted">Worst first</p>${d.flags.slice(0, 3).map(flagCard).join("") || `<p class="rs-none">No flags. Nothing needs a look.</p>`}${d.flagCount > 3 ? `<a class="rs-all" href="#/governance/flags">All ${many(d.flagCount, "flag", "flags")}</a>` : ""}</section></div>
    <section class="card rs-props"><div class="row between"><div><h2>Properties</h2><p class="muted">Counts only. You never see names, notes or what a concern was about.</p></div><a class="btn ghost sm" href="#/governance/properties">Open Properties</a></div>
      <div class="scroll"><table class="rs-t"><tr><th>Property</th><th class="num">Tenants</th><th>Audited in time</th><th>Average score</th><th>With proof</th><th>Overdue tasks</th><th>Status</th></tr>
      ${props.map((p) => `<tr><td class="name"><a href="${go(p.agent, p.id)}">${esc(p.name)}</a></td><td class="num">${p.tenants}</td><td>${pct(p.coverage)}</td><td>${p.avg == null ? "Not audited" : `${p.avg}/20`}</td><td>${pct(p.proofPct)}</td><td>${p.overdueTasks ? `<b class="bad">${p.overdueTasks}</b>` : "None"}</td><td><span class="rs-st ${p.avgRag ?? "soft"}">${p.avgRag ?? "Not audited"}</span></td></tr>`).join("")}</table></div></section>
    <details class="card rs-more"><summary><b>More</b> <span class="muted">Every governance page, more figures, this month, top risks and the 10 worst managing agents</span></summary>
      <nav class="rs-links" aria-label="Governance pages">${TABS.filter(([k]) => k !== "overview").map(([k, l]) => `<a class="btn ghost sm" href="#/governance/${k}">${l}</a>`).join("")}<a class="btn ghost sm" href="#/weekly">Weekly report</a></nav>
      <div class="grid stats">${stat("Steps done alone", alone(o), `Of ${o.stepsDone.toLocaleString()} steps done in signed notes, last 12 weeks`)}${stat("Trend vs last month", trend(o.trend), `${open.length} request${open.length === 1 ? "" : "s"} open`)}${stat("Governance score", `${o.avg ?? "–"}<span class="muted">/20</span>`, `average of ${o.audited.toLocaleString()} audited tenants`)}</div>
      <section class="card"><h2>Every tenant by result ${explain("RAG")}</h2>${mix(o.rag)}<div class="muted">GREEN, AMBER, RED and not audited. <a href="#/governance/tenants?rag=RED">See every RED tenant</a> · <a href="#/governance/tenants?audited=no">never audited</a></div></section>
      <section class="card rs-two"><div><h2>This month</h2><ul class="plain"><li><b>${d.changed.auditedThisMonth.toLocaleString()}</b> tenants audited</li><li><b class="bad">${d.changed.dropped.toLocaleString()}</b> scores dropped ${d.settings.dropPoints}+ points</li><li><b class="good">${d.changed.rose.toLocaleString()}</b> scores rose ${d.settings.dropPoints}+ points</li></ul></div>
        <div><h2>Top risks across all tenants</h2>${d.topRisks.length ? `<ul class="plain">${d.topRisks.map((r) => `<li>${esc(r.name)}: <b>${r.count.toLocaleString()}</b> tenants scored 5+</li>`).join("")}</ul>` : `<div class="muted">No risk scores on file.</div>`}</div></section>
      <section class="card"><div class="row between"><h2>10 worst managing agents ${explain("managing agent")}</h2><a href="#/governance/agents">All ${d.agentCount.toLocaleString()} →</a></div>${table("Managing agent", d.worst, (x) => `<a href="${go(x.name)}">${esc(x.name)}</a><div class="muted">${many(x.properties, "property", "properties")}</div>`)}${table("All agents", [o], () => "<b>RSL total</b>")}</section>
      <div class="muted">Worked out in ${ms} ms. Archived tenants are left out; tenants never audited are shown as not audited, not as 0.</div></details>`;
  } else if (["agents", "properties", "tenants"].includes(tab)) {
    body.innerHTML = `<div class="muted" role="status">Loading…</div>`;
    body.replaceChildren(mount(await listBlock(ctx, tab, {}, d)));
  } else if (tab === "flags") {
    const { q } = here(), lv = q.get("level") ?? "", fl = await api(`/api/rsl/flags?${new URLSearchParams({ level: lv, q: q.get("q") ?? "", page: q.get("page") ?? 1 })}`), { page, pages } = fl, list = fl.rows;
    body.innerHTML = `<form class="rsl-filter" role="search"><label class="sr" for="fq">Search managing agent</label><input id="fq" type="search" value="${esc(q.get("q") ?? "")}" placeholder="Managing agent"><button class="btn">Search</button>
      <select data-f="level" aria-label="How urgent"><option value="">Any urgency</option>${LEVEL_WORD.map((w, i) => `<option value="${i}"${lv === String(i) ? " selected" : ""}>${w}</option>`).join("")}</select></form>
      <div class="muted">${many(fl.total, "flag", "flags")}, most urgent first. Safeguarding is a count only.</div>
      <section class="card"><div class="rsl-flags">${list.map(flagRow).join("") || `<div class="muted">No flags match. Try clearing a filter.</div>`}</div></section>
      ${pages > 1 ? `<div class="row between rsl-pager"><button type="button" class="btn ghost" data-page="${page - 1}"${page === 1 ? " disabled" : ""}>← Previous</button><span class="muted">Page ${page} of ${pages}</span><button type="button" class="btn ghost" data-page="${page + 1}"${page >= pages ? " disabled" : ""}>Next →</button></div>` : ""}`;
    body.querySelector("form").onsubmit = (e) => { e.preventDefault(); setQ({ q: body.querySelector("#fq").value.trim() }); };
    body.querySelector("[data-f]").onchange = (e) => setQ({ level: e.target.value });
    body.querySelectorAll("[data-page]").forEach((x) => (x.onclick = () => { setQ({ page: x.dataset.page }); scrollTo(0, 0); }));
  } else if (tab === "records") {
    body.innerHTML = `<div class="muted" role="status">Loading…</div>`;
    await recordsTab(ctx, body);
  } else if (tab === "requests") {
    const { q } = here(), st = q.get("status") ?? "";
    const list = d.requests.filter((r) => !st || r.status === st);
    body.innerHTML = `${requestForm(d)}<section class="card"><div class="row between wrap"><h2>Requests to managing agents <span class="count">${d.requests.length}</span></h2>
      <select data-f="status" aria-label="Status"><option value="">All</option>${Object.entries(STATUS).map(([k, [, l]]) => `<option value="${k}"${st === k ? " selected" : ""}>${l}</option>`).join("")}</select></div>
      ${list.length ? list.map((r) => requestRow(r, d.kinds)).join("") : `<div class="muted">No requests${st ? " with this status" : " yet"}.</div>`}</section>`;
    body.querySelector("[data-f]").onchange = (e) => setQ({ status: e.target.value });
    wireRequest(body, api, user, toast, () => governancePage(ctx));
  } else {
    body.innerHTML = `<section class="card"><h2>Exports</h2><div class="muted">Figures, initials and references only. A list's own "Export these to CSV" button keeps its filters.</div>
      <div class="row wrap"><button class="btn ghost" data-all="agents">All managing agents (CSV)</button><button class="btn ghost" data-all="properties">All properties (CSV)</button><button class="btn ghost" data-all="tenants">All tenants (CSV)</button>
      <button class="btn ghost" id="rsl-csv">Summary and flags (CSV)</button><button class="btn" id="rsl-pdf">Governance report (PDF)</button></div>
      <div class="muted">PDFs download straight away. Each managing agent, property and tenant page also has its own "Download … (PDF)" button.</div></section>${settingsForm(d.settings, d.settingsLog)}`;
    body.querySelectorAll("[data-all]").forEach((x) => (x.onclick = async () => {
      const kind = x.dataset.all, L = LISTS[kind], all = await api(`/api/rsl/list?kind=${kind}&all=1`);
      download(`RSL ${kind} ${d.today}.csv`, [L.cols.map(([h]) => h), ...all.rows.map((r) => L.cols.map(([, , , v]) => v(r)))].map((l) => l.map(cell).join(",")).join("\r\n"));
    }));
    body.querySelector("#rsl-csv").onclick = async () => download(`RSL governance ${d.today}.csv`, csv(await full("all=1")));
    body.querySelector("#rsl-pdf").onclick = async () => governancePdf(await full("size=200"));
    const th = body.querySelector("#th-form");
    th.querySelector("#th-by").value = user().name;
    th.onsubmit = async (e) => {
      e.preventDefault();
      th.querySelector(".alert")?.remove();
      const v = (k) => th.querySelector(`#th-${k}`).value.trim();
      try { await api("/api/rsl/settings", { role: user().role, by: v("by"), minScore: v("minScore"), auditDays: v("auditDays"), noContactDays: v("noContactDays"), dropPoints: v("dropPoints") }); toast("Thresholds saved"); governancePage(ctx); }
      catch (err) { th.insertAdjacentHTML("afterbegin", `<div class="alert" role="alert">${esc(err.message)}</div>`); }
    };
  }
}

// A side-by-side of one agent (or property) and the whole portfolio.
const compare = (x, o) => `<div class="scroll"><table class="tbl num"><tr><th></th><th>Average score</th><th>Audited in time</th><th>Notes on the day</th><th>With proof</th><th>Never audited</th></tr>
  ${[["This agent", x], ["All agents", o]].map(([l, y]) => `<tr><td><b>${l}</b></td><td>${score(y.avg, y.avgRag)}</td><td>${pct(y.coverage)}</td><td>${pct(y.onDayPct)}</td><td>${pct(y.proofPct)}</td><td>${pct(y.tenants ? Math.round((y.rag.none / y.tenants) * 100) : null)}</td></tr>`).join("")}</table></div>`;

async function agentPage(ctx, name, tab) {
  const { app, api, user, toast } = ctx, a = await api(`/api/rsl/agent?agent=${enc(name)}`), base = go(name);
  app.innerHTML = `<div class="rs-page">${pageHead([["Governance", "#/governance/overview"], ["Managing agents", "#/governance/agents"], [a.name]], esc(a.name),
      `${score(a.avg, a.avgRag)} <span>${a.rank.toLocaleString()}${["st", "nd", "rd"][((a.rank + 90) % 100 - 10) % 10 - 1] ?? "th"} worst of ${a.of.toLocaleString()}</span> <span>${many(a.properties, "property", "properties")} · ${many(a.tenants, "tenant", "tenants")}${a.providers.length ? ` · providers: ${esc(a.providers.join(", "))}` : ""}</span>`,
      `<button type="button" class="btn" id="gv-pdf">Download audit pack (PDF)</button>`)}
    ${tabBar(AGENT_TABS, tab, (k) => `${base}/${k}`, a.name)}<div id="gv-body"></div></div>`;
  pdfButton(app, (f) => agentPdf(api, a, f));
  const body = app.querySelector("#gv-body");
  if (tab === "summary") {
    body.innerHTML = `<div class="grid stats">${stat("Average score", `${a.avg ?? "–"}<span class="muted">/20</span>`, `${a.audited.toLocaleString()} of ${a.tenants.toLocaleString()} tenants audited`)}${stat("Audited in time", pct(a.coverage), `${a.rag.none.toLocaleString()} never audited`)}
      ${stat("Sessions with proof", pct(a.proofPct), `${pct(a.onDayPct)} written on the day`)}${stat("Open tasks", `${a.redTasks + a.overdueTasks}`, `${a.redTasks} from RED audits · ${a.overdueTasks} overdue`)}${stat("Trend vs last month", trend(a.trend), `${many(a.flags.length, "flag", "flags")}`)}</div>
      <section class="card"><h2>Compared with all agents</h2>${compare(a, a.overall)}</section>
      <div class="grid two"><section class="card"><h2>Average score, last 12 months</h2>${bars(a.months.map((m) => [monthName(m.month), m.avg]), 20, "Average score by month")}</section>
      <section class="card"><h2>Every tenant by result</h2>${mix(a.rag)}<div class="muted"><a href="${base}/tenants?rag=RED">RED tenants</a> · <a href="${base}/tenants?audited=no">never audited</a> · <a href="${base}/tenants?flag=noContact">no contact</a></div>
        <h3>About</h3><ul class="plain"><li>First tenant moved in: <b>${a.firstMoveIn ? esc(nice(a.firstMoveIn)) : "–"}</b></li><li>Latest audit: <b>${a.lastAudit ? esc(nice(a.lastAudit)) : "None"}</b></li><li>Safeguarding flags open: <b>${a.n.safeguarding.toLocaleString()}</b> (count only)</li><li>Requests from you: <b>${a.requests.length}</b>, ${a.requests.filter((q) => q.status === "overdue").length} overdue</li></ul></section></div>
      <section class="card"><h2>Flags <span class="count">${a.flags.length}</span></h2><div class="rsl-flags">${a.flags.slice(0, 5).map(flagRow).join("") || `<div class="muted">No flags. Nothing needs a look.</div>`}</div>${a.flags.length > 5 ? `<a href="${base}/flags">All ${many(a.flags.length, "flag", "flags")} →</a>` : ""}</section>`;
  } else if (tab === "properties" || tab === "tenants") {
    body.innerHTML = `<div class="muted" role="status">Loading…</div>`;
    body.replaceChildren(mount(await listBlock(ctx, tab, { agent: a.name }, { providers: a.providers })));
  } else if (tab === "flags") {
    body.innerHTML = `<section class="card"><div class="rsl-flags">${a.flags.map(flagRow).join("") || `<div class="muted">No flags. Nothing needs a look.</div>`}</div></section>`;
  } else if (tab === "history") {
    body.innerHTML = `<section class="card"><h2>Audits, month by month</h2><div class="muted">Average is each tenant's latest audit at the end of the month.</div>${bars(a.months.map((m) => [monthName(m.month), m.avg]), 20, "Average score by month")}
      <div class="scroll"><table class="tbl num"><tr><th>Month</th><th>Average score</th><th>Tenants with an audit</th><th>Audits done that month</th></tr>${[...a.months].reverse().map((m) => `<tr><td>${esc(new Date(`${m.month}-15T12:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric" }))}</td><td>${m.avg ?? "–"}</td><td>${m.audited.toLocaleString()}</td><td>${m.audits.toLocaleString()}</td></tr>`).join("")}</table></div></section>`;
  } else {
    const d = { agentNames: [a.name], kinds: { audit: "File audit", plan: "Action plan" } };
    body.innerHTML = `${requestForm(d, a.name)}<section class="card"><h2>Requests to ${esc(a.name)} <span class="count">${a.requests.length}</span></h2>${a.requests.map((q) => requestRow(q, d.kinds)).join("") || `<div class="muted">No requests yet.</div>`}</section>`;
    wireRequest(body, api, user, toast, () => agentPage(ctx, name, tab));
  }
}

async function propertyPage(ctx, agent, id) {
  const { app, api } = ctx, p = await api(`/api/rsl/property?agent=${enc(agent)}&id=${enc(id)}`);
  app.innerHTML = `<div class="rs-page">${pageHead([["Governance", "#/governance/overview"], [agent, go(agent)], [p.name]], esc(p.name), `${score(p.avg, p.avgRag)} <span>${esc(p.provider || "No provider set")} · ${p.tenants} tenants</span>`, `<button type="button" class="btn" id="gv-pdf">Download (PDF)</button>`)}
    <div class="card">${table("Whole property", [p], () => "<b>Total</b>")}</div>
    <section class="card"><h2>Average score, last 6 months</h2>${bars(p.months.map((m) => [monthName(m.month), m.avg]), 20, "Average score by month")}</section>
    <section class="card"><h2>Tenants</h2><div class="muted">Initials and reference only. Open one to see its audited summary.</div><div id="gv-list"></div></section></div>`;
  pdfButton(app, (f) => propertyPdf(api, agent, { ...p, id }, f));
  app.querySelector("#gv-list").append(mount(await listBlock(ctx, "tenants", { agent, property: id })));
}

// One tenant's audited summary, anonymised: what an RSL needs to judge the file without seeing it.
const LEVELS = { critical: ["RED", "Critical"], warning: ["AMBER", "Warning"], info: ["soft", "Note"] };
async function tenantPage({ app, api }, ref) {
  const t = await api(`/api/rsl/tenant?ref=${enc(ref)}`);
  const weeks = t.weekly.map((v, i) => [i === t.weekly.length - 1 ? "now" : `${t.weekly.length - 1 - i}w`, v]);
  app.innerHTML = `<div class="rs-page">${pageHead([["Governance", "#/governance/overview"], [t.agent, go(t.agent)], [t.property, go(t.agent, t.propertyId)], [`${t.initials} ${t.ref}`]], `${esc(t.initials)} <span class="muted">${esc(t.ref)}</span>`,
      `${score(t.score, t.rag)}${t.autoRed ? ` <span class="pill RED">Auto-RED</span>` : ""} <span>${t.auditDate ? `Audited ${esc(nice(t.auditDate))}` : "Never audited"}</span> <span>${esc(t.property)} · ${esc(t.agent)}${t.provider ? ` · ${esc(t.provider)}` : ""} · moved in ${esc(nice(t.moveIn))}</span>`,
      `<button type="button" class="btn" id="gv-pdf">Download audit (PDF)</button>`)}
    ${t.flags.length ? `<div class="card warn"><div class="row wrap">${t.flags.map((f) => `<span class="pill soft">${esc(f)}</span>`).join("")}</div></div>` : ""}
    <div class="grid two"><section class="card"><h2>Audit score by area</h2>${t.areas.length ? `<div class="scroll"><table class="tbl"><tr><th>Area</th><th>Score</th><th>Why</th></tr>${t.areas.map((x) => `<tr><td>${esc(x.label)}</td><td class="nowrap"><b>${x.score ?? "–"}</b>/4</td><td>${esc(x.why || "–")}</td></tr>`).join("")}</table></div>` : `<div class="muted">No audit yet. Ask the managing agent for one on the Requests tab.</div>`}</section>
      <section class="card"><h2>Contact</h2>${bars(weeks, Math.max(3, ...t.weekly), "Sessions each week, last 12 weeks")}<ul class="plain"><li>Days since last contact: <b>${t.daysSinceContact ?? "Never"}</b></li><li>Longest gap: <b>${t.longestGap ?? "–"} days</b></li><li>Last 3 months: <b>${t.sessions}</b> sessions, ${t.onDay} written on the day, ${t.withProof} with proof (${pct(t.proofPct)})</li></ul></section></div>
    <div class="grid two"><section class="card"><h2>Findings</h2>${t.findings.length ? t.findings.map((f) => `<div class="rsl-flag"><span class="pill ${(LEVELS[f.level] ?? LEVELS.info)[0]}">${(LEVELS[f.level] ?? LEVELS.info)[1]}</span><div>${esc(f.text)}</div></div>`).join("") : `<div class="muted">None recorded.</div>`}
        ${t.gaps ? `<div class="muted">${t.gaps} gap${t.gaps === 1 ? "" : "s"} in weekly support found by the audit.</div>` : ""}</section>
      <section class="card"><h2>Risks</h2>${t.risks.length ? `<div class="scroll"><table class="tbl num"><tr><th>Risk</th><th>Score</th><th>Support on it</th></tr>${t.risks.map((r) => `<tr><td class="text">${esc(r.name)}</td><td>${r.score >= 5 ? `<b class="bad">${r.score}</b>` : r.score}/10</td><td>${r.status ? `<span class="pill ${r.status === "GAP" ? "RED" : r.status === "Partly" ? "AMBER" : "GREEN"}">${esc(r.status)}</span>` : "–"}</td></tr>`).join("")}</table></div>` : `<div class="muted">No risk scores on file.</div>`}</section></div>
    <div class="grid two"><section class="card"><h2>Actions</h2><ul class="plain"><li>Open actions: <b>${t.openActions}</b>${t.nextDue ? `, next due ${esc(nice(t.nextDue))}` : ""}</li><li>Overdue: <b>${n(t.overdueTasks)}</b></li><li>Open tasks from a RED audit: <b>${n(t.redTasks)}</b></li><li>Safeguarding flags open: <b>${n(t.safeguarding)}</b> (count only)</li></ul></section>
      <section class="card"><h2>Audit history</h2>${t.hist.length ? `<div class="scroll"><table class="tbl num"><tr><th>Date</th><th>Score</th></tr>${[...t.hist].reverse().map(([dt, sc]) => `<tr><td>${esc(nice(dt))}</td><td>${sc ?? "–"}/20</td></tr>`).join("")}</table></div>` : `<div class="muted">No audits yet.</div>`}</section></div>
    <div class="muted">Initials and a reference only. The managing agent holds the file; text from the audit has names and quotes taken out.</div></div>`;
  pdfButton(app, (f) => tenantPdf(t, f));
}
// A PDF button that says it is working and cannot be pressed twice.
// The download buttons on a governance page: the PDF, and the same as a CSV for Excel.
function pdfButton(root, make) {
  const b = root.querySelector("#gv-pdf");
  b.insertAdjacentHTML("afterend", `<button type="button" class="${b.className.includes("ghost") ? b.className : `${b.className} ghost`}" id="gv-csv">Same as CSV</button>`);
  for (const [btn, f, busy, done] of [[b, "pdf", "Making the PDF…", "PDF downloaded"], [root.querySelector("#gv-csv"), "csv", "Making the CSV…", "CSV downloaded"]])
    btn.onclick = async () => { const label = btn.textContent; btn.disabled = true; btn.textContent = busy; try { await make(f); document.dispatchEvent(new CustomEvent("toast", { detail: done })); } finally { btn.disabled = false; btn.textContent = label; } };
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

// ---------- Record requests from councils: every batch across every managing agent (server-paged), and one batch with its pack ----------
const B_PILL = { overdue: "RED", soon: "AMBER", open: "soft", ready: "GREEN", sent: "blue", council: "GREEN", withdrawn: "soft" };
const bPill = (st, words) => `<span class="pill ${B_PILL[st]}">${esc(words[st])}</span>`;
const bMeter = (a, b) => `<div class="meter lo" role="img" aria-label="${a} of ${b} ready"><div style="width:${b ? Math.round((a / b) * 100) : 0}%"></div></div>`;
const toBatch = (id) => `#/governance/batch/${enc(id)}`;
const NO_ORG = `<div class="card empty"><div class="muted">Your account is not linked to an RSL yet, so no record requests are shown. Ask an admin to set your organisation on the Staff page.</div></div>`;

async function recordsTab(ctx, body) {
  const { api } = ctx, { q } = here(), d = await api(`/api/rsl/batches?${q}`), t = d.totals;
  if (!d.org) return (body.innerHTML = NO_ORG);
  const opt = (k, list, all) => `<select data-f="${k}" aria-label="${all}"><option value="">${all}</option>${list.map(([v, l]) => `<option value="${esc(v)}"${q.get(k) === v ? " selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
  body.innerHTML = `<div class="grid stats">${stat("Open batches", t.batches.toLocaleString(), `${many(t.open, "tenant", "tenants")} asked for`)}${stat("Ready", t.ready.toLocaleString(), t.open ? `${Math.round((t.ready / t.open) * 100)}% of open tenants` : "")}
      ${stat("Overdue", t.overdue ? `<b class="bad">${t.overdue.toLocaleString()}</b>` : "0", "tenants past the due date, not ready")}${stat("Average days to ready", t.avgDays ?? "–", "from the council's request to marked ready")}</div>
    <details class="card"${q.get("agent") ? "" : " open"}><summary><b>By managing agent</b> <span class="muted">${d.strip.length.toLocaleString()} with requests · most overdue first</span></summary>
      <div class="scroll"><table class="tbl num"><tr><th>Managing agent</th><th>Open</th><th>Ready</th><th>Overdue</th><th>Average days to ready</th></tr>
      ${d.strip.slice(0, 15).map((a) => `<tr><td class="text"><button type="button" class="link-btn" data-agent="${esc(a.agent)}">${esc(a.agent)}</button></td><td>${a.open.toLocaleString()}</td><td>${a.ready.toLocaleString()}</td><td>${n(a.overdue)}</td><td>${a.avgDays ?? "–"}</td></tr>`).join("")}</table></div>
      ${d.strip.length > 15 ? `<div class="muted">Showing the 15 with most overdue. Pick any agent in the filter below to see all of theirs.</div>` : ""}</details>
    <form class="rsl-filter" role="search"><label class="sr" for="bq">Search batches</label><input id="bq" type="search" value="${esc(q.get("q") ?? "")}" placeholder="Batch name, ID or council reference"><button class="btn">Search</button>
      ${opt("agent", d.agents.map((a) => [a, a]), "Any managing agent")}${opt("council", d.councils.map((c) => [c, c]), "Any council")}
      ${opt("status", [["live", "Still open"], ...Object.entries(d.words)], "Any status")}${opt("due", [["overdue", "Overdue"], ["7", "Due in 7 days"], ["30", "Due in 30 days"]], "Any due date")}
      ${[...q.keys()].some((k) => k !== "page") ? `<button type="button" class="btn ghost" data-clear>Clear filters</button>` : ""}</form>
    <div class="muted" aria-live="polite">${d.total.toLocaleString()} batch${d.total === 1 ? "" : "es"}${d.pages > 1 ? ` · page ${d.page} of ${d.pages.toLocaleString()}` : ""}. Overdue first. References and figures only.</div>
    <div class="stack">${d.rows.map((r) => `<a class="card rsl-batch" href="${toBatch(r.id)}"><div class="row between wrap"><b>${esc(r.name)}</b>${bPill(r.status, d.words)}</div>
      <div class="muted">${esc(r.id)} · ${esc(r.from)}${r.ref ? ` · ref ${esc(r.ref)}` : ""} · due ${esc(nice(r.due))} · ${esc(r.agents.slice(0, 3).join(", "))}${r.agents.length > 3 ? ` and ${r.agents.length - 3} more` : ""}</div>
      <div><b>${r.ready.toLocaleString()} of ${r.tenants.toLocaleString()}</b> ready${r.overdue ? ` · <b class="bad">${r.overdue} overdue</b>` : ""}${r.council ? ` · sent to the council ${esc(nice(r.council.sentOn))}` : ""}</div>${bMeter(r.ready, r.tenants)}</a>`).join("") || `<div class="card empty"><div class="muted">No batches match. Try clearing a filter.</div></div>`}</div>
    ${d.pages > 1 ? `<div class="row between rsl-pager"><button type="button" class="btn ghost" data-page="${d.page - 1}"${d.page === 1 ? " disabled" : ""}>← Previous</button><span class="muted">Page ${d.page} of ${d.pages.toLocaleString()}</span><button type="button" class="btn ghost" data-page="${d.page + 1}"${d.page === d.pages ? " disabled" : ""}>Next →</button></div>` : ""}`;
  body.querySelector(".rsl-filter").onsubmit = (e) => { e.preventDefault(); setQ({ q: body.querySelector("#bq").value.trim() }); };
  body.querySelectorAll("[data-f]").forEach((el) => (el.onchange = () => setQ({ [el.dataset.f]: el.value })));
  body.querySelectorAll("[data-agent]").forEach((b) => (b.onclick = () => setQ({ agent: b.dataset.agent })));
  body.querySelector("[data-clear]")?.addEventListener("click", () => (location.hash = "#/governance/records"));
  body.querySelectorAll("[data-page]").forEach((b) => (b.onclick = () => { setQ({ page: b.dataset.page }); scrollTo(0, 0); }));
}

const B_LOG = { send: "Sent to you", grant: "Names allowed in the pack", download: "Pack downloaded", council: "Marked sent to the council", withdraw: "Withdrawn" };
async function batchPage(ctx, id) {
  const { app, api, user, toast } = ctx, b = await api(`/api/rsl/batch?id=${enc(id)}`), u = user(), open = !["council", "withdrawn"].includes(b.status);
  app.innerHTML = `<div class="rs-page">${pageHead([["Governance", "#/governance/overview"], ["Record requests", "#/governance/records"], [b.name]], esc(b.name),
      `${bPill(b.status, b.words)} <span>${esc(b.id)} · ${esc(b.fromName ? `${b.from} (${b.fromName})` : b.from)}${b.ref ? ` · ref ${esc(b.ref)}` : ""} · asked ${esc(nice(b.requestDate))} · due ${esc(nice(b.due))}</span>`)}
    <section class="card stack"><div><b>${b.ready} of ${b.tenants}</b> of your tenants ready${b.overdue ? ` · <b class="bad">${b.overdue} overdue</b>` : ""}. They asked for: ${esc(b.wantsWords.join(", "))}.</div>${bMeter(b.ready, b.tenants)}
      ${b.status === "council" ? `<div class="banner GREEN card"><b>Sent to the council ${esc(nice(b.council.sentOn))} (${esc(b.council.how)}).</b> This batch is closed. It stays in each tenant's history.</div>`
        : !b.sentAt ? `<div class="muted">The managing agent is still getting these ready. You can download the pack once they send it to you.</div>`
        : b.canDownload ? `<div class="row wrap"><a class="btn" href="/api/rsl/pack?id=${enc(b.id)}" download>Download pack (.zip)</a><span class="muted">One folder per tenant with their whole file (PDF, spreadsheet, forms, documents and proofs) and a cover sheet. Every download is logged.</span></div>`
        : `<div class="card banner" role="note"><b>The pack is not available yet: it has tenants' names.</b> You see references and figures only. To get the pack with names, the managing agent's admin must allow names for this batch (${esc(b.id)}), saying why. They do this on their Record requests page; you get a message when it is done.</div>`}
      ${u.role === "rsl" && b.sentAt && open ? `<details><summary class="btn ghost">Mark sent to the council</summary><form class="stack" data-council>
        <div class="grid"><div><label>How it was sent<select name="how">${["Email", "Secure portal", "Post", "By hand"].map((h) => `<option>${h}</option>`).join("")}</select></label></div>
        <div><label>Date sent<input type="date" name="sentOn" value="${b.today}" min="${esc(b.requestDate)}" max="${b.today}"></label></div></div>
        <label>Note <span class="muted">(optional)</span><textarea name="note" rows="2" maxlength="500"></textarea></label>
        <label>Receipt <span class="muted">(optional: PDF or photo)</span><input type="file" name="file" accept="application/pdf,image/png,image/jpeg,image/webp"></label>
        <div class="alert" role="alert" hidden></div><div class="actions"><button class="btn">Mark sent and close the batch</button></div></form></details>` : ""}</section>
    <section class="card"><h2>Tenants <span class="count">${b.tenants}</span></h2><div class="scroll"><table class="tbl"><tr><th>Reference</th><th>Initials</th><th>Managing agent</th><th>Property</th><th>Status</th><th>Missing from the file</th></tr>
      ${tenantRowsOf(b)}</table></div></section>
    <section class="card"><h2>History</h2><ul class="rq-log"><li>${esc(nice(b.requestDate))}: asked by ${esc(b.from)}; raised by ${esc(b.raisedBy)}</li>${b.log.map((e) => `<li>${esc(nice(e.at.slice(0, 10)))}: ${esc(B_LOG[e.op] ?? e.op)}${e.op === "grant" ? ` (${esc(e.reason)})` : ""}${e.op === "council" ? ` (${esc(e.how)}, ${esc(nice(e.sentOn))})` : ""}${e.op === "download" ? (e.named ? ", with names" : "") : ""} by ${esc(e.by)}</li>`).join("")}</ul></section></div>`;
  const f = app.querySelector("[data-council]");
  if (f) f.onsubmit = async (e) => {
    e.preventDefault();
    const v = new FormData(f), file = v.get("file");
    try {
      await api("/api/rsl/council", { req: b.id, how: v.get("how"), sentOn: v.get("sentOn"), note: v.get("note"), file: file?.size ? { name: file.name, type: file.type, data: await readFile(file) } : null });
      toast("Marked sent to the council. The batch is closed."); batchPage(ctx, id);
    } catch (err) { const a = f.querySelector(".alert"); a.hidden = false; a.textContent = err.message; }
  };
}
const tenantRowsOf = (b) => b.tenantList.map((t) => `<tr><td>${esc(t.ref)}</td><td>${esc(t.initials)}</td><td>${esc(t.agent)}</td><td>${esc(t.property)}</td><td>${t.status === "Not ready" ? `<b class="bad">Not ready</b>` : esc(t.status)}${t.readyOn ? ` <span class="muted">${esc(nice(t.readyOn))}</span>` : ""}</td><td>${t.gaps.length ? esc(t.gaps.join(" ")) : `<span class="muted">Nothing flagged</span>`}</td></tr>`).join("");
