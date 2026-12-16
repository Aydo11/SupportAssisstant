// Weekly digest per role (built in code, optional AI summary) and the append-only AI activity log.
import { esc, post, who, checkThis, spinner } from "/aiui.js";
import { ROLES } from "/shell.js";

const SECTIONS = { risks: "New risks", gaps: "Gaps in support", reviews: "Reviews due or overdue", audit: "Notes at risk of failing audit" };
const initials = (n) => `<span class="avatar" aria-hidden="true">${esc(String(n ?? "").split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase())}</span>`;
const when = (at) => esc(new Date(at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }));
// The page head from the approved mockup: a small line over the title, the main button on the right.
const head = (kicker, title, sub, acts = "") => `<div class="rpt-head"><div><p class="rpt-k">${kicker}</p><h1>${title}</h1>${sub ? `<p class="rpt-sub">${sub}</p>` : ""}</div>${acts ? `<div class="rpt-acts">${acts}</div>` : ""}</div>`;

export async function digestPage(app) {
  const u = who(), { digest: d } = await post("/api/digest");
  const size = (k) => (d[k].anonymised ? d[k].total : d[k].length);
  const section = (k) => {
    const x = d[k];
    if (x.anonymised) return `<div class="card rpt-list"><h2>${SECTIONS[k]} <span class="count">${x.total}</span></h2><div class="muted">Residents (initials only): ${esc(x.initials.join(", ") || "none")}</div></div>`;
    return `<div class="card rpt-list"><h2>${SECTIONS[k]} <span class="count">${x.length}</span></h2>${x.map((i) => `<a class="rpt-li" href="${esc(i.href)}">${initials(i.resident)}<span class="rpt-tx"><b>${esc(i.resident)}</b> <span class="muted">${esc(i.text)}</span></span></a>`).join("") || '<p class="muted">Nothing this week. Nice work.</p>'}</div>`;
  };
  const scope = u.role === "worker" ? `${esc(u.name)}'s residents` : u.role === "rsl" ? "counts and initials only" : u.role === "agent" ? "tenants in your properties, figures only" : u.role === "manager" ? "your team's residents" : "all residents";
  app.innerHTML = `<div class="rpt">${head(`Reports · ${esc(ROLES[u.role]?.label ?? u.role)} · ${scope}`, "Due this week", "Worked out from the records on file.", `<button class="btn" id="dg-ai">Write AI summary</button>`)}
    <div class="card rpt-figs">${Object.keys(SECTIONS).map((k) => `<div class="rpt-fig"><span class="big">${size(k)}</span><span class="rpt-fl">${SECTIONS[k]}</span></div>`).join("")}</div>
    <div id="dg-sum"></div><div class="rpt-grid">${Object.keys(SECTIONS).map(section).join("")}</div></div>`;
  app.querySelector("#dg-ai").onclick = async () => {
    const out = app.querySelector("#dg-sum");
    out.innerHTML = `<div class="card">${spinner("Summarising the digest…")}</div>`;
    try {
      const { ai } = await post("/api/digest", { ai: true });
      out.innerHTML = `<div class="card ai-answer"><div class="label">AI summary</div><div>${esc(ai.summary)}</div>${ai.priorities.length ? `<div class="label">Priorities</div>${ai.priorities.map((p) => `<div>• ${esc(p)}</div>`).join("")}` : ""}
        <div class="muted">Source: the digest items listed below, worked out in code.</div>${checkThis("The lists below are the facts; the summary is only a reading of them.")}</div>`;
    } catch (e) { out.innerHTML = `<div class="alert" role="alert">${esc(e.message)}</div>`; }
  };
}

export async function aiLogPage(app) {
  let log;
  try { log = await post("/api/ailog"); } catch (e) { app.innerHTML = `<h1>AI activity log</h1><div class="card empty"><div class="muted">${esc(e.message)}</div></div>`; return; }
  const pill = (o) => `<span class="pill ${/accepted/.test(o) && !/0 accepted/.test(o) ? "GREEN" : /rejected|blocked|dropped|does not know/.test(o) ? "AMBER" : "soft"}">${esc(o)}</span>`;
  app.innerHTML = `<div class="rpt">${head(`Reports · ${log.length} entr${log.length === 1 ? "y" : "ies"} · only ever added to`, "AI activity log", "Every AI action: who asked, when, what, and the outcome. Entries are only ever added, never changed or removed.")}
    <div class="card rpt-card"><div class="scroll"><table class="tbl rpt-tbl"><tr><th>When</th><th>Who</th><th>Action</th><th>What</th><th>Outcome</th></tr>
    ${log.map((l) => `<tr><td data-l="When">${when(l.at)}</td><td>${esc(l.who)} <span class="muted">${esc(ROLES[l.role]?.label ?? l.role)}</span></td><td data-l="Action">${esc(l.action)}</td><td data-l="What">${l.residentId ? `<a href="#/residents/${esc(l.residentId)}">${esc(l.what)}</a>` : esc(l.what)}</td><td>${pill(l.outcome)}</td></tr>`).join("") || '<tr><td colspan="5" class="muted">No AI activity yet.</td></tr>'}</table></div></div></div>`;
}

// Who opened which tenant's file, other than their key worker. Admins and auditors only (the server checks).
export async function accessLogPage(app) {
  const log = await (await fetch("/api/access-log")).json();
  if (!Array.isArray(log)) { app.innerHTML = `<h1>File access log</h1><div class="card empty"><div class="muted">${esc(log.error)}</div></div>`; return; }
  app.innerHTML = `<div class="rpt">${head("Reports · the latest 500 · only ever added to", "File access log", "Every time someone other than the key worker opened a tenant's file, downloaded from it or used it: who, their role, when and what. Entries are only ever added. The latest 500 are shown.")}
    <div class="card rpt-card"><div class="scroll"><table class="tbl rpt-tbl"><tr><th>When</th><th>Who</th><th>Tenant</th><th>What</th></tr>
    ${log.map((l) => `<tr><td data-l="When">${when(l.at)}</td><td>${esc(l.who)} <span class="muted">${esc(ROLES[l.role]?.label ?? l.role)}</span></td><td data-l="Tenant">${l.resident ? `${esc(l.resident)} <span class="muted">key worker ${esc(l.keyWorker)}</span>` : "–"}</td><td data-l="What">${esc(l.what)}</td></tr>`).join("") || '<tr><td colspan="4" class="muted">Nobody but key workers has opened a file yet.</td></tr>'}</table></div></div></div>`;
}
