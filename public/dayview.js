// Today's audit: every session, missed visit and welfare call of the day, checked in code (no AI) — see daily.js.
// Workers see their own list, managers (and auditors, agents, admin) the team, the RSL counts only.
import { user, canOpenPage } from "/shell.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const STATUS = { audited: ["Audited ✓", "GREEN"], waiting: ["Waiting to sign", "AMBER"], red: ["RED to fix", "RED"], late: ["Written late", "AMBER"], missing: ["Missing", "soft"] };
const pill = (cls, t) => `<span class="pill ${cls}">${esc(t)}</span>`;
const nice = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const time = (t) => (t && t.length > 10 ? new Date(t).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" }) : t || "");
// shortcut: there is no team model yet, so "team" is everyone; real teams come with sign-in and roles.
const scope = (u) => (u.role === "worker" ? "own" : u.role === "rsl" ? "counts" : "team");
const mineOnly = (a, u) => (scope(u) !== "own" ? a : { ...a, items: a.items.filter((x) => x.worker === u.name), carried: a.carried.filter((x) => x.worker === u.name),
  findings: a.findings.filter((x) => x.worker === u.name), workers: a.workers.filter((w) => w.worker === u.name), files: [] });
const counts = (items) => Object.fromEntries(Object.keys(STATUS).map((k) => [k, items.filter((x) => x.status === k).length]));
const chips = (c) => `<div class="chips">${Object.entries(STATUS).map(([k, [l, cls]]) => pill(c[k] ? cls : "soft", `${l} ${c[k]}`)).join("")}</div>`;
// The Team page's figure strip (redesign/today.css look, reports.css): a number, a dot and the word for each status.
const strip = (c) => `<div class="card rpt-figs rpt-five">${Object.entries(STATUS).map(([k, [l, cls]]) => `<div class="rpt-fig"><span class="big${c[k] && cls === "RED" ? " bad" : ""}">${c[k]}</span><span class="rpt-fl"><i class="rpt-dot ${c[k] ? cls : "soft"}" aria-hidden="true"></i>${esc(l)}</span></div>`).join("")}</div>`;
const initials = (n) => `<span class="avatar" aria-hidden="true">${esc(String(n ?? "").split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase())}</span>`;
const link = (x) => (x.status === "missing" ? `#/residents/${x.id}/sessions` : x.signed ? `#/visit/${x.id}/${x.noteId}` : `#/session/${x.id}/sign`);
const open = (a) => a.items.filter((x) => !x.signed && x.status !== "missing").length + a.carried.length;

const CSS = `.day .trend td{min-width:90px}.day .meter{height:10px;border-radius:5px;background:var(--line);overflow:hidden;margin-top:4px}.day .meter>div{height:100%;background:var(--green)}
.day .meter.mid>div{background:var(--amber)}.day .meter.low>div{background:var(--red)}`;

function trendCard(trend, who) {
  const cell = (p) => {
    if (!p?.total) return `<td class="muted">–</td>`;
    const pct = Math.round((p.done / p.total) * 100);
    return `<td><b>${pct}%</b> <span class="muted">${p.done}/${p.total}</span><div class="meter ${pct >= 90 ? "" : pct >= 70 ? "mid" : "low"}" role="img" aria-label="${pct}%"><div style="width:${pct}%"></div></div></td>`;
  };
  const workers = [...new Set(trend.flatMap((w) => Object.keys(w.workers)))].filter((w) => !who || w === who).sort();
  const wk = (w) => new Date(`${w.from}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  return `<div class="card"><h2>Audited on the day: last 4 weeks</h2><div class="muted">Sessions and welfare checks signed (and so audited) on the day they happened. Missed visits are not counted.</div>
    <div class="scroll"><table class="tbl trend"><tr><th></th>${trend.map((w) => `<th>Week of ${wk(w)}</th>`).join("")}</tr>
    ${who ? "" : `<tr><td><b>Overall</b></td>${trend.map((w) => cell(w.overall)).join("")}</tr>`}
    ${workers.map((k) => `<tr><td>${esc(k)}</td>${trend.map((w) => cell(w.workers[k])).join("")}</tr>`).join("")}</table></div></div>`;
}

export async function dayAuditPage({ app, api, fail }, date) {
  if (!document.getElementById("day-css")) document.head.insertAdjacentHTML("beforeend", `<style id="day-css">${CSS}</style>`);
  const u = user(), sc = scope(u);
  const pick = new URLSearchParams(location.hash.split("?")[1]).get("run"), q = String(new URLSearchParams({ ...(date && { date }), ...(pick && { run: pick }) }));
  const d = await api(`/api/day${q ? `?${q}` : ""}`);
  const runs = d.saved; // each saved run's kind and time; the server sends the one shown in full (d.live today, else d.shown)
  const shown = d.live ?? d.shown;
  const isToday = d.day === d.today;
  // The approved mockup's page head: a small line over the title, the main button on the right.
  const head = `<div class="rpt-head"><div><p class="rpt-k">${canOpenPage(u.role, "audits") ? `<a href="#/audits">Audits</a>` : "Audits"} · ${esc(nice(d.day))} · checked in code, no AI</p><h1>${isToday ? "Today's audit" : "Day audit"}</h1><p class="rpt-sub">The day closes at ${esc(d.closeAt)}.</p></div>
    <div class="rpt-acts">${isToday ? "" : `<a class="btn ghost" href="#/dayaudit">Today</a>`}${sc === "team" && isToday ? `<button class="btn" id="run-now">Run and save now</button>` : ""}</div></div>`;
  // Workers: no audit detail, just what is left (findings, trends and history are for managers and auditors).
  if (sc === "own") { app.innerHTML = `<div class="day rpt"><div class="rpt-head"><div><p class="rpt-k">${esc(nice(d.day))}</p><h1>Your day</h1></div></div>${d.live ? calm(d, u) : `<div class="muted">Your day list is shown for today only.</div>`}<a href="#/worker/${encodeURIComponent(u.name)}">Your worker audit</a></div>`; return; }
  if (!shown) { app.innerHTML = `<div class="day rpt">${head}<div class="card empty"><div class="muted">Nothing was saved for this day.</div></div></div>`; return; }
  const a = mineOnly(shown, u), c = counts(a.items), left = open(a);
  const banner = left ? `<div class="card banner ${shown.closed ? "RED" : "AMBER"}"><b>${left} still to sign.</b> ${shown.closed ? (isToday ? "The working day is over: anything not signed today will show as not done on the day tomorrow." : "Not signed by the end of the day.") : `Sign before ${esc(d.closeAt)} so it counts as done on the day.`}</div>`
    : `<div class="card banner GREEN">${isToday && !shown.closed ? "<b>Nothing waiting to be signed ✓</b> Everything started so far today is signed." : `<b>${c.missing ? "Nothing left to sign" : "Day closed ✓"}</b> Everything started ${isToday ? "today" : "that day"} is signed and audited.`}</div>`;
  const saved = !isToday || runs.length ? `<div class="card"><h2>Saved results</h2><div class="muted">Each run is kept as it was, dated, and never changed.</div>
    ${runs.length ? `<div class="chips">${runs.map((x, i) => `<a class="pill ${shown.index === i ? "GREEN" : "soft"}" href="#/dayaudit/${d.day}?run=${i}">${esc(x.kind)} · ${esc(time(x.at))}</a>`).join("")}</div>` : ""}
    <div class="muted">Other days: ${d.days.filter((x) => x !== d.day).slice(0, 14).map((x) => `<a href="#/dayaudit/${x}">${esc(x)}</a>`).join(" · ") || "none yet"}</div></div>` : "";
  if (sc === "counts") {
    app.innerHTML = `<div class="day rpt">${head}${banner}<section class="rpt-block"><h2>Counts</h2>${strip(c)}<p class="muted">${a.items.length} on the list · ${a.carried.length} not done on an earlier day · ${a.findings.length} findings</p></section>${trendCard(d.trend.map((w) => ({ ...w, workers: {} })))}${saved}</div>`;
    return;
  }
  const row = (x) => `<tr><td><a href="${link(x)}">${esc(x.resident)}</a></td><td data-l="What">${esc(x.kind)}${x.title ? `<div class="muted">${esc(x.title)}</div>` : ""}</td><td>${pill(STATUS[x.status][1], STATUS[x.status][0])}</td>
    <td data-l="Rating">${x.rag ? pill(x.rag, x.rag) : `<span class="muted">–</span>`}</td><td data-l="Signed">${x.signed ? (x.signedAt ? esc(time(x.signedAt)) : `<span class="muted">Time not recorded</span>`) :x.startedAt ? `Started ${esc(time(x.startedAt))}` : ""}${x.flags.length ? `<div class="muted">${x.flags.map(esc).join(", ")}</div>` : ""}</td>
    <td><a href="${link(x)}">${x.status === "missing" ? "Open" : x.signed ? "View" : "Sign"}</a></td></tr>`;
  const workerCard = (w) => {
    const items = a.items.filter((x) => x.worker === w.worker), carried = a.carried.filter((x) => x.worker === w.worker);
    return `<div class="card rpt-card"><div class="rpt-who">${initials(w.worker)}<h2>${esc(w.worker)}</h2>${w.dayClosed ? pill("GREEN", "Day closed ✓") : pill("AMBER", "Day open")}</div>${chips(w.counts)}
      ${items.length ? `<div class="scroll"><table class="tbl rpt-tbl"><tr><th>Resident</th><th>What</th><th>Status</th><th>Rating</th><th>Signed</th><th></th></tr>${items.map(row).join("")}</table></div>` : `<div class="muted">Nothing on the list. All done for this day.</div>`}
      ${carried.length ? `<div class="alert">Not done on the day: ${carried.map((x) => `<a href="#/session/${x.id}/sign">${esc(x.resident)}</a> (started ${esc(x.date)})`).join(", ")}</div>` : ""}</div>`;
  };
  // Laptop: the people and their lists on the left, the side facts (time, findings, saved runs) on the right.
  app.innerHTML = `<div class="day rpt">${head}${banner}<section class="rpt-block"><h2>${sc === "own" ? "Your day" : "The team's day"}</h2>${strip(c)}</section>
    <div class="rpt-two"><div class="rpt-main">
    ${a.workers.map(workerCard).join("") || `<div class="card empty"><div class="muted">No sessions, missed visits or welfare checks ${isToday ? "today" : "that day"}.</div></div>`}
    ${a.files.length ? `<div class="card rpt-card"><h2>Whole-file checks</h2><div class="muted">The file audit's rule checks for every current resident, run each day (no AI). The full audit with the AI review is still run from Audits.</div>
      <div class="scroll"><table class="tbl rpt-tbl"><tr><th>Resident</th><th>Worker</th><th>Rating</th><th>Critical</th><th>High</th><th>Medium</th></tr>${a.files.map((f) => `<tr><td><a href="#/audit/${f.id}">${esc(f.name)}</a></td><td data-l="Worker">${esc(f.worker)}</td><td>${pill({ MAJOR: "RED", HIGH: "RED", MEDIUM: "AMBER", OK: "GREEN" }[f.rating] ?? "soft", f.rating)}</td><td data-l="Critical">${f.critical ? `<b class="bad">${f.critical}</b>` : 0}</td><td data-l="High">${f.high}</td><td data-l="Medium">${f.medium}</td></tr>`).join("")}</table></div></div>` : ""}
    ${trendCard(d.trend, sc === "own" ? u.name : "")}</div>
    <aside class="rpt-side">
    <div class="card"><h2>New findings ${isToday ? "today" : "that day"} <span class="count">${a.findings.length}</span></h2>${a.findings.length ? a.findings.map((f) => `<div class="rpt-row"><b>${esc(f.title)}</b> · <a href="${f.noteId ? `#/visit/${f.id}/${f.noteId}` : `#/residents/${f.id}/sessions`}">${esc(f.resident)}</a> · ${esc(f.worker)}<div class="muted">${esc(f.detail)}</div></div>`).join("") : `<div class="muted">None: no copied text, batch writing, missing proof or missing next step.</div>`}</div>
    <div class="card"><h2>Went over the session and write-up time <span class="count">${(a.overTime ?? []).length}</span></h2><div class="muted">From Start the visit to signing. Shown so it can be talked about: it is not a finding and does not change any rating.</div>
      ${(a.overTime ?? []).map((x) => `<div class="rpt-row"><a href="#/visit/${x.id}/${x.noteId}">${esc(x.resident)}</a> · ${esc(x.worker)} · ${esc(x.overTime)}</div>`).join("") || `<div class="muted">None ${isToday ? "today" : "that day"}.</div>`}</div>
    ${saved}</aside></div></div>`;
  const run = app.querySelector("#run-now");
  if (run) run.onclick = async () => { run.disabled = true; try { await api("/api/day/run", {}); await dayAuditPage({ app, api, fail }, date); } catch (e) { fail(e); run.disabled = false; } };
}

// Dashboard card: today's counts with one click to the full list.
export async function daySummary(api) {
  const u = user(), d = await api("/api/day"), a = mineOnly(d.live, u), left = open(a);
  return `<div class="card"><div class="row between"><h2>Today's audit</h2>${left ? pill(d.live.closed ? "RED" : "AMBER", `${left} still to sign`) : pill("GREEN", "Day closed ✓")}</div>
    ${chips(counts(a.items))}<div class="row">${canOpenPage(u.role, "dayaudit") ? `<a href="#/dayaudit">Open today's audit</a>` : ""}${scope(u) === "own" ? "" : `<a href="#/workers">Workers</a>`}</div></div>`;
}

// The worker's view of the daily audit: one calm card. "No notes waiting ✓", or one grouped list of what is left.
// After the close time the same card is the one end-of-day reminder (never one per item). Sessions are audited at signing, so no extra steps.
const plural = (k, one, many) => `${k} ${k === 1 ? one : many}`;
const short = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
function calm(d, u) {
  const a = mineOnly(d.live, u), team = scope(u) !== "own", left = a.items.filter((x) => !x.signed && x.status !== "missing");
  const groups = [
    [left.filter((x) => !x.rag), (k) => plural(k, "note to write up", "notes to write up")],
    [left.filter((x) => x.rag && x.rag !== "RED"), (k) => plural(k, "note ready to sign", "notes ready to sign")],
    [left.filter((x) => x.rag === "RED"), (k) => plural(k, "note needs a small fix before signing", "notes need a small fix before signing")],
    [a.carried.map((x) => ({ ...x, from: short(x.date) })), (k) => plural(k, "note from an earlier day", "notes from earlier days")],
  ].filter(([list]) => list.length);
  if (!groups.length) return `<div class="card banner GREEN"><b>No notes waiting ✓</b></div>`; // about paperwork only: visits still due are listed below
  return `<div class="card"><h2>${d.live.closed ? "Before you finish today" : "Still to do today"}</h2>
    ${groups.map(([list, label]) => `<div><b>${label(list.length)}</b>${list.map((x) => `<div><a href="#/${x.rag ? "check" : "session"}/${x.id}">${esc(x.resident)}</a>${x.from ? ` <span class="muted">from ${esc(x.from)}</span>` : ""}${team ? ` <span class="muted">· ${esc(x.worker)}</span>` : ""}</div>`).join("")}</div>`).join("")}</div>`;
}
export async function todayCard(api) { return calm(await api("/api/day"), user()); }
