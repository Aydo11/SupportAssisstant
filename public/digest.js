// Weekly digest per role (built in code, optional AI summary) and the append-only AI activity log.
import { esc, post, who, checkThis, spinner } from "/aiui.js";
import { ROLES } from "/shell.js";

const SECTIONS = { risks: "New risks", gaps: "Gaps in support", reviews: "Reviews due or overdue", audit: "Notes at risk of failing audit" };

export async function digestPage(app) {
  const u = who(), { digest: d } = await post("/api/digest");
  const section = (k) => {
    const x = d[k];
    if (x.anonymised) return `<div class="card"><h2>${SECTIONS[k]} <span class="count">${x.total}</span></h2><div class="muted">Residents (initials only): ${esc(x.initials.join(", ") || "none")}</div></div>`;
    return `<div class="card"><h2>${SECTIONS[k]} <span class="count">${x.length}</span></h2>${x.map((i) => `<a class="line" href="${esc(i.href)}"><b>${esc(i.resident)}</b> <span class="muted">${esc(i.text)}</span></a>`).join("") || '<div class="muted">Nothing this week. Nice work.</div>'}</div>`;
  };
  app.innerHTML = `<div class="row between"><div><h1>Weekly digest</h1><div class="muted">${esc(ROLES[u.role]?.label ?? u.role)} · ${u.role === "worker" ? `${esc(u.name)}'s residents` : u.role === "rsl" ? "counts and initials only" : u.role === "agent" ? "tenants in your properties, figures only" : u.role === "manager" ? "your team's residents" : "all residents"} · worked out from the records on file</div></div>
    <button class="btn ghost" id="dg-ai">Write AI summary</button></div><div id="dg-sum"></div>${Object.keys(SECTIONS).map(section).join("")}`;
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
  app.innerHTML = `<h1>AI activity log</h1><div class="muted">Every AI action: who asked, when, what, and the outcome. Entries are only ever added, never changed or removed.</div>
    <div class="card"><div class="scroll"><table class="tbl"><tr><th>When</th><th>Who</th><th>Action</th><th>What</th><th>Outcome</th></tr>
    ${log.map((l) => `<tr><td>${esc(new Date(l.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))}</td><td>${esc(l.who)} <span class="muted">${esc(ROLES[l.role]?.label ?? l.role)}</span></td><td>${esc(l.action)}</td><td>${l.residentId ? `<a href="#/residents/${esc(l.residentId)}">${esc(l.what)}</a>` : esc(l.what)}</td><td>${pill(l.outcome)}</td></tr>`).join("") || '<tr><td colspan="5" class="muted">No AI activity yet.</td></tr>'}</table></div></div>`;
}

// Who opened which tenant's file, other than their key worker. Admins and auditors only (the server checks).
export async function accessLogPage(app) {
  const log = await (await fetch("/api/access-log")).json();
  if (!Array.isArray(log)) { app.innerHTML = `<h1>File access log</h1><div class="card empty"><div class="muted">${esc(log.error)}</div></div>`; return; }
  app.innerHTML = `<h1>File access log</h1><div class="muted">Every time someone other than the key worker opened a tenant's file, downloaded from it or used it: who, their role, when and what. Entries are only ever added. The latest 500 are shown.</div>
    <div class="card"><div class="scroll"><table class="tbl"><tr><th>When</th><th>Who</th><th>Tenant</th><th>What</th></tr>
    ${log.map((l) => `<tr><td>${esc(new Date(l.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))}</td><td>${esc(l.who)} <span class="muted">${esc(ROLES[l.role]?.label ?? l.role)}</span></td><td>${l.resident ? `${esc(l.resident)} <span class="muted">key worker ${esc(l.keyWorker)}</span>` : "–"}</td><td>${esc(l.what)}</td></tr>`).join("") || '<tr><td colspan="4" class="muted">Nobody but key workers has opened a file yet.</td></tr>'}</table></div></div>`;
}
