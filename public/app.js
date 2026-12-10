// Single-page app: Today → roadmap → get ready → session → check and sign. Dashboard.
const app = document.getElementById("app");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const initials = (n) => n.split(" ").map((p) => p[0]).join("");
let residents = [];

async function api(path, body) {
  const res = await fetch(path, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {});
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}
const load = async () => (residents = await api("/api/residents"));
const find = (id) => residents.find((r) => r.id === id);

function busy(title, lines) {
  app.innerHTML = `<div class="card"><div class="row"><div class="spin"></div><div><h2>${esc(title)}</h2><div class="muted">${esc(lines)}</div></div></div>
  <div class="bar" style="width:70%"></div><div class="bar" style="width:92%"></div><div class="bar" style="width:55%"></div></div>`;
}
function fail(e) { app.insertAdjacentHTML("afterbegin", `<div class="alert" role="alert">${esc(e.message)}</div>`); }

// ---------- Today ----------
async function today() {
  await load();
  app.innerHTML = `<h1>Today</h1><div class="muted">${residents.length} residents</div><div class="grid">${residents.map((r, i) => `
  <div class="card" style="animation-delay:${i * 70}ms">
    <div class="row between"><div class="row"><div class="avatar">${esc(initials(r.name))}</div><div><h3>${esc(r.name)}, ${r.age}</h3><div class="muted">${esc(r.room)} · week ${r.weeksIn} · ${esc(r.worker)}</div></div></div>
    ${r.notes.at(-1) ? `<span class="pill ${r.notes.at(-1).rag}">Last note ${r.notes.at(-1).rag}</span>` : ""}</div>
    <div>${esc(r.summary)}</div>
    ${r.roadmap ? `<a class="btn" href="#/prep/${r.id}" style="display:flex;align-items:center;justify-content:center;text-decoration:none">Get ready for session</a><a href="#/roadmap/${r.id}">View roadmap</a>`
      : `<a class="btn ghost" href="#/roadmap/${r.id}" style="display:flex;align-items:center;justify-content:center;text-decoration:none">Build roadmap</a>`}
    <a href="#/audit/${r.id}">Support audit${r.audit ? ` (${r.audit.rag} ${r.audit.total}/20)` : ""}</a>
  </div>`).join("")}</div>`;
}

// ---------- Roadmap ----------
async function roadmap(id) {
  await load();
  const r = find(id);
  if (!r.roadmap) {
    let weeks = 12;
    app.innerHTML = `<h1>${esc(r.name)}: build roadmap</h1><div class="card"><div class="muted">Uses the needs assessment, risk assessment and support plan on file. Highest risks come first.</div>
      <div class="seg" role="group" aria-label="Plan length">${[4, 8, 12].map((n) => `<button data-n="${n}" aria-pressed="${n === 12}">${n} weeks</button>`).join("")}</div>
      <button class="btn" id="go">Build roadmap</button></div>`;
    app.querySelectorAll(".seg button").forEach((b) => (b.onclick = () => { weeks = +b.dataset.n; app.querySelectorAll(".seg button").forEach((x) => x.setAttribute("aria-pressed", x === b)); }));
    app.querySelector("#go").onclick = async () => {
      busy("Building roadmap", "Reading risk scores, putting the highest first, writing an outcome for each week");
      try { await api("/api/plan", { id, weeks }); roadmap(id); } catch (e) { roadmap(id).then(() => fail(e)); }
    };
    return;
  }
  const { weeks, gaps } = r.roadmap;
  app.innerHTML = `<div class="row between"><h1>${esc(r.name)}: roadmap</h1><a href="#/prep/${id}" class="btn" style="display:flex;align-items:center;text-decoration:none">Get ready</a></div>
  ${gaps.length ? `<div class="card" style="background:#fdf0e1;border-color:#f3d9b6"><div class="label" style="color:#6b3a00">To check with your manager</div>${gaps.map((g) => `<div>${esc(g)}</div>`).join("")}</div>` : ""}
  ${weeks.map((w, i) => `<div class="card week" style="animation-delay:${i * 60}ms"><div class="n">${w.week}</div><div><h3>${esc(w.title)}</h3><div><b>Outcome:</b> ${esc(w.outcome)}</div><div class="muted">${esc(w.risk)} · Proof: ${esc(w.proof)}</div></div></div>`).join("")}
  <div class="muted">Suggestions to agree with ${esc(r.name.split(" ")[0])}. Check against the original risk assessment.</div>`;
}

// ---------- Get ready ----------
async function prep(id) {
  await load();
  let r = find(id);
  if (!r.prep) {
    busy("Preparing the session", "Reading the roadmap and last note, choosing the focus and questions");
    try { await api("/api/prepare", { id }); await load(); r = find(id); } catch (e) { app.innerHTML = ""; return fail(e); }
  }
  const p = r.prep;
  const list = (items, key) => items.map((x, i) => `<label class="check"><input type="checkbox" data-k="${key}${i}"><span><b>${esc(x.title)}</b><br><span class="muted">${esc(x.why)}</span></span></label>`).join("");
  app.innerHTML = `<h1>${esc(r.name)}: get ready</h1>
  <div class="card"><div class="row"><span class="pill">Main: ${esc(p.mainFocus)}</span>${p.checkIns.map((c) => `<span class="pill" style="background:#eef1f0;color:#2f3b38">Check-in: ${esc(c)}</span>`).join("")}</div>
    <div><b>Planned outcome:</b> ${esc(p.plannedOutcome)}</div><div class="muted"><b>Why this focus:</b> ${esc(p.whyThisFocus)}</div><div class="muted"><b>Where now:</b> ${esc(p.whereNow)}</div></div>
  <div class="seg" role="tablist">${["Before", "What to bring", "After"].map((t, i) => `<button data-t="${i}" aria-pressed="${i === 0}">${t}</button>`).join("")}</div>
  <div class="card" data-p="0">${list(p.before, "b")}</div><div class="card" data-p="1" hidden>${list(p.bring, "w")}</div><div class="card" data-p="2" hidden>${list(p.after, "a")}</div>
  <a class="btn" href="#/session/${id}" style="display:flex;align-items:center;justify-content:center;text-decoration:none">Start session</a>`;
  app.querySelectorAll(".seg button").forEach((b) => (b.onclick = () => {
    app.querySelectorAll(".seg button").forEach((x) => x.setAttribute("aria-pressed", x === b));
    app.querySelectorAll("[data-p]").forEach((c) => (c.hidden = c.dataset.p !== b.dataset.t));
  }));
}

// ---------- Session ----------
async function session(id) {
  await load();
  const r = find(id), p = r.prep;
  if (!p) return (location.hash = `#/prep/${id}`);
  const first = r.name.split(" ")[0];
  app.innerHTML = `<h1>${esc(first)}: session</h1><div class="muted">${esc(p.plannedOutcome)}</div>
  <div class="label">${esc(first)}'s answers</div>
  ${p.questions.map((q, i) => `<div class="card"><label for="q${i}">${i + 1}. ${esc(q.text)}</label><span class="muted">${esc(q.forRisk)}</span><textarea id="q${i}" rows="2" placeholder="Type what ${esc(first)} said. Put their exact words in quotes."></textarea></div>`).join("")}
  <div class="label">What you did</div>
  <div class="card"><label for="sum">Your summary: actions, referrals, applications, reference numbers</label><textarea id="sum" rows="4"></textarea>
    <div class="grid"><div><label for="dur">Duration</label><input id="dur" placeholder="e.g. 45 minutes"></div><div><label for="proof">Proof saved (what and where)</label><input id="proof" placeholder="e.g. rent receipt photo in Proofs"></div></div>
    <div><label for="who">Your name</label><input id="who" value="${esc(r.worker)}"></div></div>
  <button class="btn" id="shape">Shape my note</button>`;
  app.querySelector("#shape").onclick = async () => {
    const v = (s) => app.querySelector(s).value.trim();
    const body = { id, answers: p.questions.map((q, i) => ({ q: q.text, a: v(`#q${i}`) })), summary: v("#sum"), duration: v("#dur"), proof: v("#proof"), worker: v("#who") };
    if (!body.summary) return alertInline("Add a short summary of what you did.");
    sessionStorage.setItem("draftWorker", body.worker);
    busy("Shaping your note", "Using only what you typed, then checking it against the audit");
    try { await api("/api/write", body); location.hash = `#/check/${id}`; } catch (e) { session(id).then(() => fail(e)); }
  };
}
const alertInline = (msg) => fail(new Error(msg));

// ---------- Check and sign ----------
async function check(id) {
  await load();
  const r = find(id), d = r.draft;
  if (!d) return (location.hash = "#/");
  const { note, audit } = d;
  app.innerHTML = `<h1>Check your note</h1>
  ${note.safeguardingFlag ? `<div class="alert" role="alert">Safeguarding: ${esc(note.safeguardingMessage)}</div>` : ""}
  <div class="card"><div class="row between"><div class="row"><div class="big">${audit.total}<span class="muted">/20</span></div><span class="pill ${audit.rag}">${audit.rag}</span></div></div>
    ${audit.fixBeforeApproval.length ? `<div class="label">Fix before approval</div>${audit.fixBeforeApproval.map((f) => `<div>• ${esc(f)}</div>`).join("")}` : "<div>Ready to approve.</div>"}
    ${audit.goodPractice.map((g) => `<div class="muted">✓ ${esc(g)}</div>`).join("")}</div>
  <div class="card"><div class="key"><span class="w">From what you did</span><span class="r">From ${esc(r.name.split(" ")[0])}'s answers</span><span class="b">Both</span></div>
    ${note.sections.map((s, i) => `<div class="src ${s.source}" style="animation:up .4s ${i * 90}ms both"><div class="label">${esc(s.heading)}</div>${esc(s.text)}</div>`).join("")}
    <div class="src plan"><div class="label">Next step</div>${esc(note.nextStep)}</div>
    <div class="muted">AI-assisted, written from the worker's answers.</div></div>
  ${note.questionsBeforeApproval.length ? `<div class="card"><div class="label">Questions before you approve</div>${note.questionsBeforeApproval.map((q) => `<div>• ${esc(q)}</div>`).join("")}<a href="#/session/${id}">Go back and add answers</a></div>` : ""}
  <div class="card"><label class="check"><input type="checkbox" id="ok"><span>I have read this note. It is accurate and only says what happened.</span></label>
    <button class="btn" id="approve" disabled>${audit.rag === "RED" ? "RED notes cannot be approved" : "Approve and sign"}</button></div>`;
  const ok = app.querySelector("#ok"), btn = app.querySelector("#approve");
  ok.onchange = () => (btn.disabled = !ok.checked || audit.rag === "RED");
  btn.onclick = async () => {
    try {
      const { crmSummary } = await api("/api/approve", { id, signedBy: sessionStorage.getItem("draftWorker") || r.worker });
      app.innerHTML = `<div class="card" style="align-items:center;text-align:center"><svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#1f7a4d" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M7 12.5l3.2 3L17 9"/></svg><h2>Note saved</h2><div class="muted">The next session's questions will be built from this note, for any worker.</div><div style="width:100%;text-align:left"><div class="label">Summary for the CRM</div><textarea id="crm" rows="6" style="width:100%;font:inherit;padding:10px;border-radius:10px;border:1px solid #d0d7d4">${esc(crmSummary || "")}</textarea></div><button class="btn" id="copy">Copy summary</button><a class="btn" href="#/" style="display:flex;align-items:center;text-decoration:none">Back to today</a></div>`;
      const copy = app.querySelector("#copy");
      copy.onclick = async () => { await navigator.clipboard.writeText(app.querySelector("#crm").value); copy.textContent = "Copied"; };
    } catch (e) { fail(e); }
  };
}

// ---------- Support audit (whole file, printable) ----------
const AREAS = { riskAssessed: "Risk assessed", personCentred: "Person-centred", supportDelivered: "Support delivered", outcomeBased: "Outcome-based", honestRecords: "Honest records" };
const nice = (d) => new Date(d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

async function audit(id) {
  await load();
  const r = find(id), a = r.audit;
  const run = async () => {
    busy("Auditing the file", "Checking coverage, risks, proof and records, then scoring");
    try { await api("/api/audit", { id }); audit(id); } catch (e) { audit(id).then(() => fail(e)); }
  };
  if (!a) {
    app.innerHTML = `<h1>${esc(r.name)}: support audit</h1><div class="card"><div class="muted">Checks the whole file from move-in to today: weekly coverage, each risk against the notes, proof on file, the HB claim and data protection. Scores out of 20.</div><button class="btn" id="run">Run audit</button></div>`;
    return (app.querySelector("#run").onclick = run);
  }
  const span = Date.parse(a.deadline) - Date.parse(a.moveIn), done = Math.min(100, Math.max(0, ((Date.parse(a.today) - Date.parse(a.moveIn)) / span) * 100));
  const daysLeft = Math.round((Date.parse(a.deadline) - Date.parse(a.today)) / 864e5);
  const actions = ["worker", "manager"].flatMap((who) => a.actions.filter((x) => x.who === who).sort((x, y) => x.due.localeCompare(y.due)));
  const title = `${r.name} - ${a.worker} - Support Audit - ${a.rag} - ${a.today}`;
  const sign = (who) => `<div class="sign"><div class="label">${who}</div><div>Name</div><div>Signature</div><div>Date</div></div>`;
  app.innerHTML = `<div class="row between no-print"><a href="#/">Back to today</a><div class="row"><button class="btn ghost" id="run">Run again</button><button class="btn" id="pdf">Save as PDF</button></div></div>
  <div class="card banner ${a.rag}"><div class="row between"><div><div class="label">Support audit · ${esc(nice(a.today))}</div><h1>${esc(r.name)}</h1><div class="muted">${esc(r.room)} · worker ${esc(a.worker)} · moved in ${esc(nice(a.moveIn))}</div></div>
    <div class="row"><div class="big">${a.total}<span class="muted">/20</span></div><span class="pill ${a.rag}">${a.rag}</span></div></div>
    ${a.autoRed.length ? `<div class="alert">Automatic RED: ${a.autoRed.map(esc).join(" ")}</div>` : ""}
    <div>${esc(a.summary)}</div>
    <div class="grid">${Object.entries(AREAS).map(([k, label]) => `<div><div class="row between"><span>${label}</span><b>${a.scores[k].score}/4</b></div><div class="meter"><div style="width:${a.scores[k].score * 25}%"></div></div></div>`).join("")}</div>
    <div><div class="row between muted"><span>Move-in ${esc(nice(a.moveIn))}</span><b>${daysLeft >= 0 ? `${daysLeft} days to BCC deadline` : `BCC deadline passed ${-daysLeft} days ago`}</b><span>Deadline ${esc(nice(a.deadline))}</span></div><div class="meter"><div style="width:${done}%"></div></div></div></div>
  <div class="card"><h2>Actions</h2>${actions.map((x) => `<label class="check"><input type="checkbox"><span><b>${esc(nice(x.due))}</b> · ${x.who === "worker" ? "Worker" : "Manager"}<br>${esc(x.text)}</span></label>`).join("") || `<div class="muted">No actions.</div>`}</div>
  <div class="card"><h2>What we checked and found</h2>
    <table class="tbl"><tr><th>Area</th><th>Score</th><th>Why</th></tr>${Object.entries(AREAS).map(([k, label]) => `<tr><td>${label}</td><td>${a.scores[k].score}/4</td><td>${esc(a.scores[k].why)}</td></tr>`).join("")}</table>
    <div class="label">Risks against notes</div>
    <table class="tbl"><tr><th>Risk (SD-9)</th><th>Score</th><th>Plan</th><th>Notes</th><th>Proof</th><th>Status</th></tr>${a.risks.map((k) => `<tr><td>${esc(k.name)}</td><td>${k.score}</td><td>${k.plan ? esc(nice(k.plan)) : k.score >= 5 ? "<b>None</b>" : "–"}</td><td>${k.notes}</td><td>${k.proofs}</td><td><span class="pill ${{ Linked: "GREEN", Partly: "AMBER", GAP: "RED" }[k.status]}">${k.status}</span></td></tr>`).join("")}</table>
    <div class="label">Weeks with no note</div>${a.gaps.map((g) => `<div>${esc(nice(g.from))} to ${esc(nice(g.to))} (${g.weeks} week${g.weeks > 1 ? "s" : ""})</div>`).join("") || `<div class="muted">None.</div>`}
    <div class="label">Flags</div>${a.flags.map((f) => `<div>${f.level === "critical" ? "<b>Critical:</b>" : "Check:"} ${esc(f.text)}</div>`).join("") || `<div class="muted">None.</div>`}</div>
  <div class="card"><h2>Sign-off</h2><div class="grid">${sign("Worker")}${sign("Manager")}</div>
    <div class="muted">Fixes are LATE ENTRIES dated the day they are written, with the author and the reason. Never edit, delete or backdate a record. Prototype: fictional residents only.</div></div>`;
  app.querySelector("#run").onclick = run;
  app.querySelector("#pdf").onclick = () => {
    const old = document.title;
    document.title = title; // the browser uses this as the PDF file name
    addEventListener("afterprint", () => (document.title = old), { once: true });
    print();
  };
}

// ---------- Dashboard ----------
async function dashboard() {
  const d = await api("/api/dashboard");
  const total = d.notes || 1, w = (n) => `${(n / total) * 100}%`;
  app.innerHTML = `<h1>Dashboard</h1>
  <div class="grid"><div class="card"><div class="muted">Residents</div><div class="big">${d.residents}</div></div>
    <div class="card"><div class="muted">Notes approved</div><div class="big">${d.notes}</div></div>
    <div class="card"><div class="muted">No roadmap yet</div><div class="big">${d.noRoadmap.length}</div><div class="muted">${esc(d.noRoadmap.join(", "))}</div></div></div>
  <div class="card"><h2>Note quality</h2><div class="row muted"><span class="pill GREEN">GREEN ${d.rag.GREEN}</span><span class="pill AMBER">AMBER ${d.rag.AMBER}</span><span class="pill RED">RED ${d.rag.RED}</span></div>
    <div class="ragbar"><div style="width:0;background:#2f9e64" data-w="${w(d.rag.GREEN)}"></div><div style="width:0;background:#e8a33d" data-w="${w(d.rag.AMBER)}"></div><div style="width:0;background:#d64535" data-w="${w(d.rag.RED)}"></div></div></div>
  <div class="card"><h2>Recent notes</h2>${d.recent.length ? d.recent.map((n) => `<div class="row between" style="border-top:1px solid var(--line);padding-top:8px"><div><b>${esc(n.resident)}</b> · ${esc(n.date)} · ${esc(n.worker)}</div><span class="pill ${n.rag}">${n.rag} ${n.score}/20</span></div>`).join("") : `<div class="muted">No notes yet.</div>`}</div>`;
  requestAnimationFrame(() => app.querySelectorAll("[data-w]").forEach((el) => (el.style.width = el.dataset.w)));
}

// ---------- Router ----------
async function route() {
  const [, page, id] = location.hash.split("/");
  try {
    if (page === "roadmap") await roadmap(id);
    else if (page === "prep") await prep(id);
    else if (page === "session") await session(id);
    else if (page === "check") await check(id);
    else if (page === "audit") await audit(id);
    else if (page === "dashboard") await dashboard();
    else await today();
  } catch (e) { fail(e); }
  window.scrollTo(0, 0);
}
addEventListener("hashchange", route);
route();
