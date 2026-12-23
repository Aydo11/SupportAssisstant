import { downloadPdf, downloadCsv, htmlToBlocks, makePdf } from "./pdfwrite.js";
import { workerWording, wordingCard, wireWording } from "./wordingview.js";
import { planSection, statusPill } from "./staffplanview.js";
// Worker audit pages: Audits > Workers (all-workers summary) and one worker (with the PDF pack). Data from workeraudit.js.
import { user, staffPhotoUrl, tint } from "/shell.js";
import { explain } from "/words.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const rag = (x, extra = "") => (x ? `<span class="pill ${x}">${x}${extra}</span>` : `<span class="pill soft">No residents</span>`);
const nice = (d) => new Date(`${d.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const at = (t) => new Date(t).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" });
const pc = (x) => (x == null ? "–" : `${x}%`);
const who = () => { const u = user(); return `role=${encodeURIComponent(u.role)}&name=${encodeURIComponent(u.name)}`; };
const href = (w, weeks) => `#/worker/${encodeURIComponent(w)}${weeks ? `?weeks=${weeks}` : ""}`;
const ev = (e) => (e.link ? `<a href="${e.link}">${esc(e.text)}</a>` : esc(e.text));
const face = (n) => (staffPhotoUrl(n) ? `<img class="avatar md" src="${staffPhotoUrl(n)}" alt="">` : `<span class="avatar md${tint(n)}" aria-hidden="true">${esc(n.split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase())}</span>`);
// The figure strip (team.css), as on the Team page: the number first, its words under it.
const fig = (label, value, sub = "") => `<div class="tm-fig"><div class="big">${value}</div><div>${label}</div>${sub ? `<div class="muted">${sub}</div>` : ""}</div>`;

const CSS = `.wa .print-only{display:none}.wa .sev{border-left:4px solid var(--line-strong);padding:4px 0 4px 12px;margin:10px 0;break-inside:avoid}.wa .sev.Critical{border-left-color:var(--red)}.wa .sev.High{border-left-color:var(--amber)}
.wa svg{width:100%;height:auto;display:block}.wa svg text{font:14px var(--font);fill:var(--muted)}.wa label.tick{display:flex;gap:10px;align-items:flex-start;justify-content:flex-start;text-align:left;margin:8px 0}.wa .tick input{width:auto;flex:none;margin-top:3px}
.wa .tpl th{width:40%;white-space:normal}.wa .tpl td{border-bottom:1px solid var(--line-strong);width:60%}
.wa .box{border:1px solid var(--line-strong);border-radius:8px;padding:10px;min-height:70px}.wa ul{margin:6px 0;padding-left:20px}
@media print{.shell,body.panel-open .shell,body.no-side .shell{display:block!important}.wa .print-only{display:block}.wa .card{break-inside:auto}.wa .sev{break-inside:avoid}}`;
const style = () => document.getElementById("wa-css") || document.head.insertAdjacentHTML("beforeend", `<style id="wa-css">${CSS}</style>`);

// ---------- Audits > Workers ----------
export async function workersPage({ app, api }) {
  style();
  const u = user(), d = await api(`/api/workers?${who()}`);
  if (d.rows && u.role === "worker") return location.replace(href(u.name));
  const plans = d.rows ? await api("/api/staffplans").catch(() => ({})) : {};
  const head = `<div class="tm-head"><div><p class="tm-k">Audits</p><h1>Workers</h1><p class="muted">Last 8 weeks. Riskiest first: worst rating, then lowest average file score, then lowest % written on the day. Checked in code, no AI.</p></div><div class="tm-acts">${u.role === "admin" ? `<a class="btn ghost" href="#/staffaudit">All staff summary</a>` : ""}<a class="btn ghost" href="#/audits">Audits</a></div></div>`;
  if (d.counts) {
    const c = d.counts;
    app.innerHTML = `<div class="wa tm-wa">${head}<div class="tm-figs">${fig("Workers", c.workers)}${fig("Worst rating: RED", c.RED)}${fig("Worst rating: AMBER", c.AMBER)}${fig("Worst rating: GREEN", c.GREEN)}${fig("Average written on the day", pc(c.onDay))}</div>
      <div class="muted">Counts only: worker names are not shown at this level.</div></div>`;
    return;
  }
  app.innerHTML = `<div class="wa tm-wa">${head}<div class="card tm-card"><table class="tm-tbl tm-link"><caption class="sr">Workers, riskiest first</caption><thead><tr><th scope="col">Worker</th><th scope="col">Residents</th><th scope="col">Average score</th><th scope="col">Worst rating</th><th scope="col">Written on the day</th><th scope="col">Talk only</th><th scope="col">Overdue actions</th><th scope="col">Action plan</th></tr></thead><tbody>
    ${d.rows.map((x) => `<tr><td><div class="tm-who">${face(x.worker)}<a class="tm-name" href="${href(x.worker)}">${esc(x.worker)}</a></div></td><td data-l="Residents">${x.residents}</td><td data-l="Average score">${x.avg == null ? "–" : `${x.avg}/20`}</td><td data-l="Worst rating">${rag(x.rag)}</td><td data-l="Written on the day">${pc(x.onDay)}</td><td data-l="Talk only">${pc(x.talkOnly)}</td><td data-l="Overdue actions">${x.overdue ? `<b class="bad">${x.overdue}</b>` : 0}</td><td data-l="Action plan">${statusPill(plans[x.worker]?.status ?? "no plan")}${plans[x.worker]?.total && plans[x.worker].status !== "signed off" ? ` <span class="muted">${plans[x.worker].done} of ${plans[x.worker].total}</span>` : ""}</td></tr>`).join("") || `<tr><td colspan="8" class="muted">No workers yet.</td></tr>`}</tbody></table></div></div>`;
}

// Trend: bars are % written on the day, the line is the average rule-checked file score (out of 20).
function chart(trend) {
  const W = 600, H = 150, n = trend.length, bw = W / n, y = (p) => H - (p / 100) * H;
  const pts = trend.map((t, i) => (t.avgScore == null ? null : [i * bw + bw / 2, y((t.avgScore / 20) * 100)])).filter(Boolean);
  const wk = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  return `<svg viewBox="0 -14 ${W} ${H + 34}" role="img" aria-label="Weekly trend">${trend.map((t, i) => `<g><title>Week of ${wk(t.from)}: ${t.onDayPct == null ? "no notes" : `${t.onDayPct}% on the day`}, average score ${t.avgScore ?? "–"}/20</title>
    ${t.onDayPct == null ? `<rect x="${i * bw + 6}" y="${H - 2}" width="${bw - 12}" height="2" fill="var(--line-strong)"/>` : `<rect x="${i * bw + 6}" y="${y(t.onDayPct)}" width="${bw - 12}" height="${H - y(t.onDayPct)}" rx="3" fill="var(--green)" opacity=".55"/><text x="${i * bw + bw / 2}" y="${y(t.onDayPct) - 4}" text-anchor="middle">${t.onDayPct}%</text>`}
    <text x="${i * bw + bw / 2}" y="${H + 16}" text-anchor="middle">${wk(t.from)}</text></g>`).join("")}
    <polyline points="${pts.map((p) => p.join(",")).join(" ")}" fill="none" stroke="var(--amber)" stroke-width="2.5"/>${pts.map(([cx, cy], i) => `<circle cx="${cx}" cy="${cy}" r="4" fill="var(--amber)"/>`).join("")}</svg>
    <div class="muted">Green bars: % of notes written on the day. Amber line: average file score out of 20 from the rule checks (no AI) at the end of each week.</div>`;
}

const LATE_RULES = `<ul><li>Never edit, delete or backdate a record.</li><li>Every fix is a <b>LATE ENTRY</b>: dated today, with your name and the reason, added under the original note.</li><li>Write what happened, not what should have happened. Never record support that did not happen.</li><li>Quote the resident exactly, in their own words.</li></ul>`;
const TEMPLATE = `<table class="tbl tpl"><tr><th>Session date and time</th><td></td></tr><tr><th>Where, and how (in person, phone, video)</th><td></td></tr><tr><th>Risks and support plan goals worked on</th><td></td></tr>
  <tr><th>What the resident said, in their own words</th><td style="height:60px"></td></tr><tr><th>What was done, and what changed</th><td style="height:60px"></td></tr><tr><th>Proof kept (name of the document or photo)</th><td></td></tr>
  <tr><th>Next step: what, who, by when</th><td></td></tr><tr><th>Signed by, date and time written</th><td></td></tr></table>`;

// ---------- One worker ----------
export async function workerPage({ app, api, fail, toast = () => {}, residents = [] }, raw) {
  style();
  const u = user(), [name, q = ""] = (raw ?? "").split("?"), w = decodeURIComponent(name), weeks = Number(new URLSearchParams(q).get("weeks")) || 8;
  let a;
  try { a = await api(`/api/worker?w=${encodeURIComponent(w)}&weeks=${weeks}&${who()}`); }
  catch (e) { app.innerHTML = `<div class="wa"><h1>Worker audit</h1><div class="card"><div class="muted">${esc(e.message)}</div></div></div>`; return; }
  const r = a.records, sign = ["manager", "auditor", "admin"].includes(u.role) && u.name !== a.worker, s = a.since;
  const stat = fig;
  const wd = workerWording(a.worker, residents);
  const title = `${a.worker} - Worker Audit - ${a.rag ?? "No residents"} - ${a.today}`;
  // Head, the figure strip, then the audit (left) beside what to fix and the sign-off (right); one column on tablets and phones.
  app.innerHTML = `<div class="wa tm-wa">
  <div class="tm-head"><div><p class="tm-k"><a class="no-print" href="#/workers">Workers</a><span class="no-print" aria-hidden="true"> · </span>Worker audit · ${esc(nice(a.from))} to ${esc(nice(a.today))}</p><h1>${esc(a.worker)}</h1></div>
    <div class="tm-acts no-print"><label class="tm-wk">Weeks <select id="wk">${[4, 8, 12].map((k) => `<option${k === a.weeks ? " selected" : ""}>${k}</option>`).join("")}</select></label><button class="btn ghost" id="tochat">Send to chat</button><button class="btn ghost" id="csv">Download CSV</button><button class="btn ghost" id="pdf">Download PDF</button></div></div>
  <div class="tm-figs">${fig("Average file score", `${a.avg == null ? "–" : a.avg}<span class="tm-of">/20</span>`)}${fig("Worst rating", rag(a.rag, " worst"))}${fig("Written on the day", pc(r.onDayPct), `${r.onDay} of ${r.total} notes`)}${fig("Findings", a.findings.length)}</div>
  <p class="muted tm-say">${a.residents.length} resident${a.residents.length === 1 ? "" : "s"} · ${r.total} notes · ${pc(r.onDayPct)} written on the day · ${a.findings.length} findings. Score: the average of the residents' file scores. Rating: the worst resident's rating (GREEN, AMBER or RED). Checked in code, no AI.</p>
  <div class="tm-two"><div class="tm-main">
  <div id="sp-box" class="no-print"></div>
  ${s ? `<div class="card"><h2>Since the last sign-off</h2><div class="muted">Signed off by ${esc(s.signedBy)} on ${esc(at(s.signedAt))}.</div>
    <div class="grid"><div><b>Fixed (${s.fixed.length})</b>${s.fixed.map((e) => `<div>✓ ${esc(e.title)}: ${ev(e)}</div>`).join("") || `<div class="muted">Nothing yet.</div>`}</div>
    <div><b>New (${s.new.length})</b>${s.new.map((e) => `<div>${esc(e.title)}: ${ev(e)}</div>`).join("") || `<div class="muted">Nothing new.</div>`}</div></div></div>` : ""}
  <div class="card"><h2>Residents</h2><table class="tm-tbl tm-in"><thead><tr><th scope="col">Resident</th><th scope="col">Latest file score</th><th scope="col">Rating</th><th scope="col">From</th></tr></thead><tbody>
    ${a.residents.map((x) => `<tr><td><a class="tm-name" href="#/residents/${x.rid}/audit">${esc(x.rname)}</a></td><td data-l="Latest file score">${x.total}/20</td><td data-l="Rating">${rag(x.rag)}</td><td data-l="From">${esc(x.from)} · ${esc(nice(x.date))}</td></tr>`).join("") || `<tr><td colspan="4" class="muted">No residents assigned.</td></tr>`}
    ${a.residents.length ? `<tr class="tm-sum"><td><b>Worker</b></td><td data-l="Average"><b>${a.avg}/20</b> average</td><td data-l="Worst">${rag(a.rag)} worst</td><td></td></tr>` : ""}</tbody></table></div>
  <div class="card"><h2>Record-keeping</h2><div class="tm-figs">${stat("Written on the day", pc(r.onDayPct), `${r.onDay} of ${r.total} notes`)}${stat("Written late", r.late, r.late ? `average ${r.avgLate} days late` : "")}${stat("Batch days", r.batchDays, "4+ notes on one day")}
    ${stat("Copied text", r.copied)}${stat(`Talk only ${explain("talk only")}`, r.talkOnly, `${pc(r.talkOnlyPct)} of ${r.sessions} sessions, no proof`)}${stat("No next step or date", r.noNextStep)}${stat("Overdue actions", r.overdue)}</div></div>
  <div class="card"><h2>Risks</h2><div class="muted">Risks scored 5 or more with no session on them for 14 days or more.</div>
    ${a.risks.length ? `<table class="tm-tbl tm-in"><thead><tr><th scope="col">Resident</th><th scope="col">Risk</th><th scope="col">Score</th><th scope="col">Last session on it</th></tr></thead><tbody>${a.risks.map((x) => `<tr><td><a class="tm-name" href="#/residents/${x.rid}/sessions">${esc(x.rname)}</a></td><td data-l="Risk">${esc(x.risk)}</td><td data-l="Score">${x.score}/10</td><td data-l="Last session on it">${x.last ? `${esc(nice(x.last))} (${x.days} days)` : "Never"}</td></tr>`).join("")}</tbody></table>` : `<div class="muted">None.</div>`}</div>
  <div class="card no-print"><h2>Trend: last ${a.weeks} weeks</h2><div class="tm-trend">${chart(a.trend)}</div></div>
  <div class="card"><h2>Findings by severity</h2>${a.findings.map((f) => `<div class="sev ${f.severity}"><b>${esc(f.severity)} · ${esc(f.title)}</b> <span class="muted">(${f.evidence.length})</span><div>${esc(f.detail)}</div>
    ${f.evidence.map((e) => `<div class="muted">Source: ${ev(e)}${e.quote ? ` · "${esc(e.quote)}"` : ""}</div>`).join("")}</div>`).join("") || `<div class="muted">No findings.</div>`}</div>
  ${wordingCard(wd, { title: `Note wording: every note ${a.worker} wrote` })}
  </div><div class="tm-side">
  <div class="card"><h2>Your top 3 to fix</h2>${a.top3.map((t, i) => `<div class="sev ${t.severity}"><b>${i + 1}. ${esc(t.text)}</b><div>${esc(t.why)}</div><div class="muted">${t.evidence.map(ev).join(" · ")}</div></div>`).join("") || `<div class="muted">Nothing to fix.</div>`}</div>
  <div class="card"><h2>What you're doing well</h2>${a.good.map((g) => `<div class="sev">${esc(g.text)}${g.evidence.length ? `<div class="muted">${g.evidence.map(ev).join(" · ")}</div>` : ""}</div>`).join("") || `<div class="muted">No notes in this period yet.</div>`}</div>
  <div class="card"><h2>Actions</h2>${a.actions.map((x) => `<label class="tick"><input type="checkbox"><span><b>${esc(x.text)}</b><br><span class="muted">${esc(x.who)} · by ${esc(nice(x.due))}</span></span></label>`).join("") || `<div class="muted">No actions.</div>`}</div>
  <div class="card"><h2>Sign-off</h2>
    ${a.signoffs.length ? a.signoffs.map((x) => `<div>Signed off by <b>${esc(x.by)}</b> on ${esc(at(x.at))} · ${x.avg ?? "–"}/20 · ${x.rag ?? "–"}</div>`).join("") : `<div class="muted">Not signed off yet.</div>`}
    ${sign ? `<form id="so" class="row no-print"><input id="so-by" value="${esc(u.name)}" aria-label="Your name"><button class="btn">Sign off this audit</button></form><div class="muted no-print">Signing off saves today's findings. The next audit shows what was fixed and what is new. Sign-offs are kept and never changed.</div>` : ""}
    <div class="grid print-only"><div><b>Worker</b><div class="box">Name, signature, date</div></div><div><b>Manager</b><div class="box">Name, signature, date</div></div></div></div>
  </div></div>
  <div class="card print-only"><h2>LATE ENTRY rules</h2>${LATE_RULES}</div>
  <div class="card print-only"><h2>Session note template</h2>${TEMPLATE}</div>
  </div>`;
  app.querySelector("#wk").onchange = (e) => (location.hash = href(a.worker, e.target.value));
  const blocks = () => { const c = app.cloneNode(true); c.querySelectorAll(".wd,#sp-box").forEach((x) => x.remove()); return htmlToBlocks(c); }; // the wording check has its own PDF
  app.querySelector("#pdf").onclick = () => downloadPdf(title, blocks(), "Prototype: fictional data");
  app.querySelector("#csv").onclick = () => downloadCsv(title, blocks());
  wireWording(app, wd);
  await planSection(app.querySelector("#sp-box"), { api, toast, fail, a, wd }).catch((e) => e.status === 400 || fail(e)); // 400: a manager with tenants of their own has no worker action plan
  app.querySelector("#tochat").onclick = async () => (await import("/chat.js")).sendToChat({ kind: "worker", worker: a.worker }, { keyWorker: a.worker, pdf: () => new File([makePdf(blocks(), "Prototype: fictional data")], `${title}.pdf`) });
  const so = app.querySelector("#so");
  if (so) so.onsubmit = async (e) => {
    e.preventDefault();
    try { await api("/api/worker/signoff", { worker: a.worker, by: app.querySelector("#so-by").value, role: u.role, weeks: a.weeks }); await workerPage({ app, api, fail, toast, residents }, raw); }
    catch (err) { fail(err); }
  };
}
