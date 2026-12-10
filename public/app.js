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

const nice = (d) => new Date(d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const first = (r) => r.name.split(" ")[0];
const btn = (href, text, ghost) => `<a class="btn${ghost ? " ghost" : ""}" href="${href}">${esc(text)}</a>`;
const back = (r) => `<a class="back no-print" href="#/person/${r.id}">← ${esc(r.name)}</a>`;
const rag = (x, extra = "") => (x ? `<span class="pill ${x}">${x}${extra}</span>` : "");
const empty = (text, action = "") => `<div class="card empty"><div class="muted">${esc(text)}</div>${action}</div>`;
const nextStep = (n) => n.text.match(/Next step:?\s*(.*)$/i)?.[1] ?? "";
const nextAction = (r) => (r.roadmap ? btn(`#/prep/${r.id}`, "Get ready for session") : btn(`#/roadmap/${r.id}`, "Build roadmap"));
const chips = (r) => {
  const last = r.notes.at(-1);
  return `<div class="chips"><span class="pill soft">Week ${r.weeksIn}</span>
    ${last ? `<span class="pill soft">Last note ${esc(nice(last.date))}</span>` : `<span class="pill RED">No notes</span>`}
    ${r.roadmap ? `<span class="pill soft">Roadmap ready</span>` : `<span class="pill AMBER">No roadmap</span>`}
    ${r.audit ? rag(r.audit.rag, ` audit ${r.audit.total}/20`) : ""}</div>`;
};

// ---------- Today ----------
async function today() {
  await load();
  app.innerHTML = `<div><h1>Today</h1><div class="muted">${esc(nice(Date.now()))} · ${residents.length} residents</div></div><div class="grid">${residents.map((r, i) => {
    const last = r.notes.at(-1);
    return `<div class="card person" style="animation-delay:${i * 70}ms">
    <a class="row who" href="#/person/${r.id}"><div class="avatar">${esc(initials(r.name))}</div><div><h3>${esc(r.name)}, ${r.age}</h3><div class="muted">${esc(r.room)} · ${esc(r.worker)}</div></div></a>
    ${chips(r)}
    ${last && nextStep(last) ? `<div class="next"><div class="label">Next step from last note</div>${esc(nextStep(last))}</div>` : `<div class="muted">${esc(r.summary)}</div>`}
    <div class="actions">${nextAction(r)}${btn(`#/person/${r.id}`, "Profile", true)}</div>
  </div>`;
  }).join("")}</div>`;
}

// ---------- Profile ----------
const TABS = { overview: "Overview", notes: "Notes", roadmap: "Roadmap", proofs: "Proofs", audit: "Audit" };
const level = (s) => (s >= 7 ? "hi" : s >= 5 ? "mid" : "lo");
const weeksList = (r) => `${r.roadmap.gaps.length ? `<div class="card warn"><div class="label">To check with your manager</div>${r.roadmap.gaps.map((g) => `<div>${esc(g)}</div>`).join("")}</div>` : ""}
  ${r.roadmap.weeks.map((w, i) => `<div class="card week" style="animation-delay:${i * 60}ms"><div class="n">${w.week}</div><div><h3>${esc(w.title)}</h3><div><b>Outcome:</b> ${esc(w.outcome)}</div><div class="muted">${esc(w.risk)} · Proof: ${esc(w.proof)}</div></div></div>`).join("")}
  <div class="muted">Suggestions to agree with ${esc(first(r))}. Check against the original risk assessment.</div>`;
const PANELS = {
  overview: (r) => `<div class="grid">
    <div class="card"><h2>About</h2><dl class="dl">
      <dt>Moved in</dt><dd>${esc(nice(r.moveIn))} (week ${r.weeksIn})</dd><dt>Key worker</dt><dd>${esc(r.worker)}</dd>
      <dt>Referral</dt><dd>${esc(r.tenancy?.referral ?? "Not on file")}</dd><dt>Licence signed</dt><dd>${r.tenancy?.licenceSigned ? esc(nice(r.tenancy.licenceSigned)) : "<b>Not on file</b>"}</dd>
      <dt>HB claim</dt><dd>${r.hbClaim ? `${esc(r.hbClaim.name)}, from ${esc(nice(r.hbClaim.from))}` : "<b>Not on file</b>"}</dd><dt>Preferences</dt><dd>${esc(r.preferences)}</dd></dl></div>
    <div class="card"><h2>Risks (SD-9)</h2>${r.risks.map((k) => `<div><div class="row between"><span>${esc(k.name)}</span><b>${k.score}/10</b></div><div class="meter ${level(k.score)}"><div style="width:${k.score * 10}%"></div></div>
      <div class="muted">${k.plan ? `Plan agreed ${esc(nice(k.plan))}` : k.score >= 5 ? `<b class="bad">No risk management plan</b>` : "No plan"}</div></div>`).join("")}</div></div>
    <div class="card"><h2>Background and goals</h2><div>${esc(r.summary)}</div><div class="label">Support plan</div><div>${esc(r.documents.plan)}</div><div class="label">Needs assessment</div><div class="muted">${esc(r.documents.needs)}</div></div>`,
  notes: (r) => (r.notes.length ? [...r.notes].reverse().map((n, i) => `<div class="card" style="animation-delay:${i * 50}ms"><div class="row between"><div><b>${esc(nice(n.date))}</b> · ${esc(n.worker)}</div>
    <div class="row">${n.aiAssisted ? `<span class="pill soft">AI-assisted, signed</span>` : ""}${n.created && n.created !== n.date ? `<span class="pill AMBER">Written ${esc(nice(n.created))}</span>` : ""}${rag(n.rag, n.score != null ? ` ${n.score}/20` : "")}</div></div>
    <div>${esc(n.text)}</div></div>`).join("") : empty("No notes yet.")),
  roadmap: (r) => (r.roadmap ? weeksList(r) : empty("No roadmap yet.", btn(`#/roadmap/${r.id}`, "Build roadmap"))),
  proofs: (r) => `<div class="card">${r.proofs.length ? `<table class="tbl"><tr><th>Date</th><th>File</th><th>Risk</th></tr>${r.proofs.map((p) => `<tr><td>${esc(nice(p.date))}</td><td>${esc(p.name)}</td><td>${esc(p.risk || "Not linked")}</td></tr>`).join("")}</table>` : `<div class="muted">No proof on file.</div>`}
    <div class="muted">Uploading proof is not built yet.</div></div>`,
  audit: (r) => (r.audit ? `<div class="card banner ${r.audit.rag}"><div class="row between"><div class="label">Last audit · ${esc(nice(r.audit.today))}</div><div class="row"><div class="big">${r.audit.total}<span class="muted">/20</span></div>${rag(r.audit.rag)}</div></div>
    ${r.audit.autoRed.length ? `<div class="alert">Automatic RED: ${r.audit.autoRed.map(esc).join(" ")}</div>` : ""}<div>${esc(r.audit.summary)}</div>
    <div class="muted">${r.audit.actions.length} actions · ${r.audit.flags.length} flags · ${r.audit.gaps.reduce((s, g) => s + g.weeks, 0)} weeks with no note</div>${btn(`#/audit/${r.id}`, "Open full audit")}</div>`
    : empty("This file has not been audited yet.", btn(`#/audit/${r.id}`, "Run audit"))),
};

async function person(id, tab) {
  await load();
  const r = find(id);
  if (!r) return (location.hash = "#/");
  if (!TABS[tab]) tab = "overview";
  app.innerHTML = `<div class="card profile"><div class="row between"><div class="row"><div class="avatar lg">${esc(initials(r.name))}</div><div><h1>${esc(r.name)}</h1><div class="muted">${r.age} · ${esc(r.room)}</div></div></div>
    <div class="actions">${nextAction(r)}</div></div>${chips(r)}</div>
  <nav class="tabs" aria-label="${esc(first(r))}'s file">${Object.entries(TABS).map(([k, label]) => `<a href="#/person/${id}/${k}"${k === tab ? ' aria-current="page"' : ""}>${label}${k === "notes" ? ` <span class="count">${r.notes.length}</span>` : ""}</a>`).join("")}</nav>
  ${PANELS[tab](r)}`;
}

// ---------- Roadmap ----------
async function roadmap(id) {
  await load();
  const r = find(id);
  if (!r.roadmap) {
    let weeks = 12;
    app.innerHTML = `${back(r)}<h1>Build roadmap</h1><div class="card"><div class="muted">Uses the needs assessment, risk assessment and support plan on file. Highest risks come first.</div>
      <div class="seg" role="group" aria-label="Plan length">${[4, 8, 12].map((n) => `<button data-n="${n}" aria-pressed="${n === 12}">${n} weeks</button>`).join("")}</div>
      <button class="btn" id="go">Build roadmap</button></div>`;
    app.querySelectorAll(".seg button").forEach((b) => (b.onclick = () => { weeks = +b.dataset.n; app.querySelectorAll(".seg button").forEach((x) => x.setAttribute("aria-pressed", x === b)); }));
    app.querySelector("#go").onclick = async () => {
      busy("Building roadmap", "Reading risk scores, putting the highest first, writing an outcome for each week");
      try { await api("/api/plan", { id, weeks }); roadmap(id); } catch (e) { roadmap(id).then(() => fail(e)); }
    };
    return;
  }
  app.innerHTML = `${back(r)}<div class="row between"><h1>Roadmap</h1>${btn(`#/prep/${id}`, "Get ready")}</div>${weeksList(r)}`;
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
  app.innerHTML = `${back(r)}<h1>Get ready</h1>
  <div class="card"><div class="chips"><span class="pill">Main: ${esc(p.mainFocus)}</span>${p.checkIns.map((c) => `<span class="pill soft">Check-in: ${esc(c)}</span>`).join("")}</div>
    <div><b>Planned outcome:</b> ${esc(p.plannedOutcome)}</div><div class="muted"><b>Why this focus:</b> ${esc(p.whyThisFocus)}</div><div class="muted"><b>Where now:</b> ${esc(p.whereNow)}</div></div>
  <div class="seg" role="group" aria-label="Checklists">${[["Before", p.before], ["What to bring", p.bring], ["After", p.after]].map(([t, items], i) => `<button data-t="${i}" aria-pressed="${i === 0}">${t} <span class="count">${items.length}</span></button>`).join("")}</div>
  <div class="card" data-p="0">${list(p.before, "b")}</div><div class="card" data-p="1" hidden>${list(p.bring, "w")}</div><div class="card" data-p="2" hidden>${list(p.after, "a")}</div>
  ${btn(`#/session/${id}`, "Start session")}`;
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
  app.innerHTML = `${back(r)}<h1>Session</h1><div class="muted">${esc(p.plannedOutcome)}</div>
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
  app.innerHTML = `${back(r)}<h1>Check your note</h1>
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
      app.innerHTML = `<div class="card" style="align-items:center;text-align:center"><svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#1f7a4d" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M7 12.5l3.2 3L17 9"/></svg><h2>Note saved</h2><div class="muted">The next session's questions will be built from this note, for any worker.</div><div style="width:100%;text-align:left"><div class="label">Summary for the CRM</div><textarea id="crm" rows="6" style="width:100%;font:inherit;padding:10px;border-radius:10px;border:1px solid #d0d7d4">${esc(crmSummary || "")}</textarea></div><div class="actions" style="width:100%"><button class="btn" id="copy">Copy summary</button><a class="btn ghost" href="#/person/${id}/notes">See all notes</a></div></div>`;
      const copy = app.querySelector("#copy"), box = app.querySelector("#crm");
      copy.onclick = async () => {
        try { await navigator.clipboard.writeText(box.value); copy.textContent = "Copied"; } catch { box.select(); copy.textContent = "Selected: press Ctrl+C"; }
      };
    } catch (e) { fail(e); }
  };
}

// ---------- Support audit (whole file, printable) ----------
const AREAS = { riskAssessed: "Risk assessed", personCentred: "Person-centred", supportDelivered: "Support delivered", outcomeBased: "Outcome-based", honestRecords: "Honest records" };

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
  app.innerHTML = `<div class="row between no-print">${back(r)}<div class="row"><button class="btn ghost" id="run">Run again</button><button class="btn" id="pdf">Save as PDF</button></div></div>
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
  const scored = d.rag.GREEN + d.rag.AMBER + d.rag.RED, w = (n) => `${(n / (scored || 1)) * 100}%`;
  const red = d.people.filter((p) => p.audit?.rag === "RED").length;
  const stat = (label, value, sub = "") => `<div class="card stat"><div class="muted">${label}</div><div class="big">${value}</div>${sub ? `<div class="muted">${esc(sub)}</div>` : ""}</div>`;
  app.innerHTML = `<h1>Dashboard</h1>
  <div class="grid stats">${stat("Residents", d.residents)}${stat("Notes on file", d.notes)}${stat("No roadmap yet", d.noRoadmap.length, d.noRoadmap.join(", "))}${stat("Files audited RED", red)}</div>
  <div class="card"><h2>Residents</h2><div class="scroll"><table class="tbl"><tr><th>Resident</th><th>Worker</th><th>Week</th><th>Notes</th><th>Last note</th><th>Roadmap</th><th>Audit</th></tr>
    ${d.people.map((p) => `<tr><td><a href="#/person/${p.id}">${esc(p.name)}</a></td><td>${esc(p.worker)}</td><td>${p.weeksIn}</td><td>${p.notes}</td><td>${p.lastNote ? esc(nice(p.lastNote)) : "<b>None</b>"}</td><td>${p.roadmap ? "Ready" : "<b>None</b>"}</td><td>${p.audit ? rag(p.audit.rag, ` ${p.audit.total}/20`) : `<a href="#/audit/${p.id}">Run audit</a>`}</td></tr>`).join("")}</table></div></div>
  <div class="card"><h2>Note quality</h2><div class="muted">Notes written in the app are scored when they are signed. ${scored} of ${d.notes} notes are scored.</div>
    <div class="chips">${rag("GREEN", ` ${d.rag.GREEN}`)}${rag("AMBER", ` ${d.rag.AMBER}`)}${rag("RED", ` ${d.rag.RED}`)}</div>
    <div class="ragbar"><div style="width:0;background:#2f9e64" data-w="${w(d.rag.GREEN)}"></div><div style="width:0;background:#e8a33d" data-w="${w(d.rag.AMBER)}"></div><div style="width:0;background:#d64535" data-w="${w(d.rag.RED)}"></div></div></div>
  <div class="card"><h2>Recent notes</h2>${d.recent.length ? d.recent.map((n) => `<a class="line" href="#/person/${n.id}/notes"><div class="row between"><div><b>${esc(n.resident)}</b> · ${esc(nice(n.date))} · ${esc(n.worker)}</div>${rag(n.rag, n.score != null ? ` ${n.score}/20` : "")}</div><div class="muted clamp">${esc(n.text)}</div></a>`).join("") : `<div class="muted">No notes yet.</div>`}</div>`;
  requestAnimationFrame(() => app.querySelectorAll("[data-w]").forEach((el) => (el.style.width = el.dataset.w)));
}

// ---------- Router ----------
async function route() {
  const [, page, id, tab] = location.hash.split("/");
  document.querySelectorAll(".top nav a").forEach((a) => a.toggleAttribute("aria-current", a.getAttribute("href") === `#/${page === "dashboard" ? "dashboard" : ""}`));
  try {
    if (page === "person") await person(id, tab);
    else if (page === "roadmap") await roadmap(id);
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
