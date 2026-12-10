// Single-page app: Dashboard, Residents, profile (forms → roadmap) → get ready → session → check and sign.
import { battery, quarters } from "/plan.js";
import { renderJourney, journeyScale } from "/journey.js";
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

const byProperty = (list) => Object.entries(list.reduce((g, r) => ((g[r.property || "No property"] ??= []).push(r), g), {})).sort(([a], [b]) => a.localeCompare(b));
const addBtn = () => `<a class="btn" href="#/add">+ Add resident</a>`;
const groupHead = (name, n) => `<div class="group-head"><h2>${esc(name)}</h2><span class="count">${n}</span></div>`;

// ---------- Add resident ----------
async function addResident() {
  await load();
  const today = new Date().toISOString().slice(0, 10);
  const opts = (list) => [...new Set(list.filter(Boolean))].map((v) => `<option value="${esc(v)}">`).join("");
  const field = (id, label, attrs = "", hint = "") => `<div><label for="${id}">${label}</label>${hint ? `<div class="muted">${hint}</div>` : ""}<input id="${id}" name="${id}" ${attrs}></div>`;
  const area = (id, label, hint = "", rows = 3) => `<div><label for="${id}">${label}</label>${hint ? `<div class="muted">${hint}</div>` : ""}<textarea id="${id}" name="${id}" rows="${rows}"></textarea></div>`;
  app.innerHTML = `<a class="back" href="#/">← Dashboard</a><h1>Add resident</h1>
  <div class="alert">Fictional residents only. Do not enter real tenant details until the DPIA is signed off.</div>
  <datalist id="props">${opts(residents.map((r) => r.property))}</datalist><datalist id="workers">${opts(residents.map((r) => r.worker))}</datalist>
  <form id="add" class="stack" novalidate>
    <div class="card"><h2>Details</h2>
      <div class="grid">${field("name", "Full name", 'required maxlength="80" autocomplete="off"')}${field("age", "Age", 'type="number" min="16" max="120" required')}</div>
      <div class="grid">${field("property", "Property", 'list="props" required maxlength="80"', "Pick one, or type a new address to add a property")}${field("room", "Room", 'required maxlength="40" placeholder="e.g. Room 3"')}</div>
      <div class="grid">${field("moveIn", "Move-in date", `type="date" required max="${today}"`)}${field("worker", "Key worker", 'list="workers" required maxlength="80"')}</div>
      <div class="grid">${field("licenceSigned", "Licence signed", `type="date" max="${today}"`, "Leave blank if not signed yet")}${field("referral", "Referral", 'maxlength="200" placeholder="e.g. Council housing options, 28 Oct 2026"')}</div></div>
    <div class="card"><h2>Assessments</h2>
      ${area("summary", "Summary", "Two or three lines: background and what they want.")}
      ${area("risks", "SD-9 risks", 'One per line, scored 1 to 10, e.g. "Money and rent: 7"', 4)}
      ${area("needs", "SD-1 needs assessment", "", 3)}${area("plan", "SD-11 support plan goals", "", 2)}${area("preferences", "Preferences", "How and when they like to meet.", 2)}</div>
    <div class="actions"><button class="btn" type="submit">Add resident</button><a class="btn ghost" href="#/">Cancel</a></div>
  </form>`;
  const form = app.querySelector("#add");
  form.onsubmit = async (e) => {
    e.preventDefault();
    app.querySelector(".alert.error")?.remove();
    const missing = [...form.querySelectorAll("[required]")].find((x) => !x.value.trim());
    if (missing) return missing.focus(), form.insertAdjacentHTML("beforebegin", `<div class="alert error" role="alert">Fill in "${esc(missing.labels[0].textContent)}".</div>`);
    try {
      const { id } = await api("/api/residents", Object.fromEntries(new FormData(form)));
      location.hash = `#/person/${id}`;
    } catch (err) { form.insertAdjacentHTML("beforebegin", `<div class="alert error" role="alert">${esc(err.message)}</div>`); window.scrollTo(0, 0); }
  };
}

// ---------- Residents: search, filter and sort, built for hundreds ----------
const view = { q: "", prop: "", sort: "name" };
const SORTS = { name: "Name A–Z", room: "Room", due: "Longest since last note", recent: "Newest move-in" };
const daysSince = (d) => Math.floor((Date.now() - Date.parse(d)) / 864e5);
const resRow = (r) => {
  const last = r.notes.at(-1), d = last ? daysSince(last.date) : null;
  return `<a class="res" href="#/person/${r.id}"><div class="avatar">${esc(initials(r.name))}</div>
    <div class="res-main"><div class="res-name">${esc(r.name)}</div><div class="muted">${esc(r.room.split(",")[0])} · ${esc(r.worker)}</div></div>
    <div class="res-meta"><span class="${d === null || d > 7 ? "bad" : "muted"}">${d === null ? "No notes" : d === 0 ? "Note today" : `Last note ${d} day${d > 1 ? "s" : ""} ago`}</span>${r.audit ? rag(r.audit.rag, ` ${r.audit.total}/20`) : ""}</div></a>`;
};

async function residentsPage(prop) {
  await load();
  if (prop !== undefined) view.prop = decodeURIComponent(prop);
  const props = [...new Set(residents.map((r) => r.property).filter(Boolean))].sort();
  app.innerHTML = `<div class="row between"><div><h1>Residents</h1><div class="muted">${residents.length} residents · ${props.length} properties</div></div>${addBtn()}</div>
  <div class="card filters"><input id="q" type="search" placeholder="Search name, room or worker" aria-label="Search residents" value="${esc(view.q)}" autocomplete="off">
    <div class="filter-row"><select id="prop" aria-label="Property"><option value="">All properties</option>${props.map((p) => `<option${p === view.prop ? " selected" : ""}>${esc(p)}</option>`).join("")}</select>
    <select id="sort" aria-label="Sort by">${Object.entries(SORTS).map(([k, l]) => `<option value="${k}"${k === view.sort ? " selected" : ""}>${l}</option>`).join("")}</select></div></div>
  <div id="list" class="stack"></div>`;
  const draw = () => {
    const q = view.q.trim().toLowerCase(), lastDate = (r) => r.notes.at(-1)?.date ?? "";
    const list = residents.filter((r) => (!view.prop || r.property === view.prop) && (!q || `${r.name} ${r.room} ${r.worker}`.toLowerCase().includes(q)));
    list.sort({ name: (a, b) => a.name.localeCompare(b.name), room: (a, b) => a.room.localeCompare(b.room, undefined, { numeric: true }), due: (a, b) => lastDate(a).localeCompare(lastDate(b)), recent: (a, b) => b.moveIn.localeCompare(a.moveIn) }[view.sort]);
    const groups = view.sort === "name" || view.sort === "room" ? byProperty(list) : [["", list]];
    app.querySelector("#list").innerHTML = `<div class="muted">Showing ${list.length} of ${residents.length}</div>` + (list.length
      ? groups.map(([p, rs]) => `<section class="card list">${p ? groupHead(p, rs.length) : ""}${rs.map(resRow).join("")}</section>`).join("")
      : empty("No residents match your search."));
  };
  app.querySelector("#q").oninput = (e) => { view.q = e.target.value; draw(); };
  app.querySelector("#prop").onchange = (e) => { view.prop = e.target.value; draw(); };
  app.querySelector("#sort").onchange = (e) => { view.sort = e.target.value; draw(); };
  draw();
}

// ---------- Batteries, quarters and flags ----------
const isoToday = () => new Date().toISOString().slice(0, 10);
const batt = (score) => { const b = battery(score); return `<span class="batt b${b}" role="img" aria-label="Battery ${b} of 5">${[1, 2, 3, 4, 5].map((i) => `<i${i <= b ? ' class="on"' : ""}></i>`).join("")}</span>`; };
const isCall = (n) => /call/i.test(n.contact ?? "");
function flags(r) {
  const out = [], last = r.notes.at(-1), q = quarters(r.moveIn, isoToday()).at(-1), toReview = Math.ceil((Date.parse(q.end) - Date.now()) / 864e5);
  if (!last) out.push("No contact recorded yet.");
  else if (daysSince(last.date) > 7) out.push(`No contact recorded for ${daysSince(last.date)} days.`);
  for (const k of r.risks.filter((k) => k.score >= 5 && !k.plan)) out.push(`${k.name} is scored ${k.score} with no risk management plan.`);
  if (toReview <= 14) out.push(`Quarter ${q.q} review due ${nice(q.end)}: review the forms with ${first(r)} and upload the new SD-9 and SD-11.`);
  return out;
}
const flagCard = (r) => { const f = flags(r); return f.length ? `<div class="card warn"><div class="label">Flags</div>${f.map((x) => `<div>• ${esc(x)}</div>`).join("")}</div>` : ""; };

function progress(r) {
  const start = r.baseline ?? r.risks, today = isoToday();
  const risks = [...r.risks].sort((a, b) => b.score - a.score);
  const goals = [...(r.goals ?? [])].sort((a, b) => (r.risks.find((k) => k.name === b.risk)?.score ?? 0) - (r.risks.find((k) => k.name === a.risk)?.score ?? 0));
  return `<div class="card"><h2>Risk batteries</h2><div class="muted">Each risk as a battery: high risk = low battery. Starting point from move-in, now from the latest forms.</div>
    <table class="tbl"><tr><th>Risk</th><th>At move-in</th><th>Now</th><th>Change</th></tr>${risks.map((k) => {
      const was = start.find((s) => s.name === k.name), diff = was ? battery(k.score) - battery(was.score) : null;
      return `<tr><td>${esc(k.name)} <span class="muted">${k.score}/10</span></td><td>${was ? batt(was.score) : "–"}</td><td>${batt(k.score)}</td><td>${diff == null ? "New" : diff > 0 ? `<b class="good">Up ${diff}</b>` : diff < 0 ? `<b class="bad">Down ${-diff}</b>` : "No change"}</td></tr>`;
    }).join("")}</table></div>
  <div class="card"><h2>Quarters</h2><div class="quarters">${quarters(r.moveIn, today).map((q) => {
      const notes = r.notes.filter((n) => n.date >= q.start && n.date <= q.end), now = q.end >= today;
      return `<div class="quarter${now ? " now" : ""}"><b>Q${q.q}${now ? " · now" : ""}</b><div class="muted">${esc(nice(q.start))} to ${esc(nice(q.end))}</div><div>${notes.filter((n) => !isCall(n)).length} meetings · ${notes.filter(isCall).length} calls</div><div class="muted">Review ${esc(nice(q.end))}</div></div>`;
    }).join("")}</div></div>
  <div class="card"><h2>Goals</h2>${goals.length ? `<ol class="stops">${goals.map((g) => { const k = r.risks.find((x) => x.name === g.risk); return `<li><div>${esc(g.text)}</div><div class="muted">${k ? `${esc(k.name)} ${batt(k.score)}` : esc(g.risk)}</div></li>`; }).join("")}</ol>` : `<div class="muted">Upload the SD-11 support plan in the Forms tab to add goals.</div>`}</div>`;
}

// ---------- Forms: upload SD-1 / SD-9 / SD-11, check what the AI read, confirm ----------
const FORMS = { "SD-1": "SD-1 needs assessment", "SD-9": "SD-9 risk assessment", "SD-11": "SD-11 support plan" };
const readFile = (f) => new Promise((ok, no) => { const fr = new FileReader(); fr.onload = () => ok(fr.result.split(",")[1]); fr.onerror = no; fr.readAsDataURL(f); });
function formsPanel(r) {
  const p = r.pendingForms;
  if (p) return `<div class="card"><h2>Check what was read</h2><div class="muted">From ${p.files.map((f) => esc(f.kind)).join(", ")}, uploaded ${esc(nice(p.date))}. Nothing changes until you confirm.</div>
    ${p.problems.length ? `<div class="label">Problems to fix</div>${p.problems.map((x) => `<div class="${x.level === "block" ? "alert" : ""}">• ${esc(x.text)}</div>`).join("")}` : `<div><b class="good">No problems found.</b></div>`}
    <div class="label">Risks (SD-9)</div><table class="tbl"><tr><th>Area</th><th>Score</th><th>Battery</th><th>Plan</th></tr>${p.read.risks.map((k) => `<tr><td>${esc(k.name)}</td><td>${k.score ?? "<b class=bad>None</b>"}</td><td>${k.score ? batt(k.score) : ""}</td><td>${esc(k.plan) || (k.score >= 5 ? "<b class=bad>None</b>" : "–")}</td></tr>`).join("")}</table>
    <div class="label">Goals (SD-11)</div>${p.read.goals.map((g) => `<div>• ${esc(g.text)} <span class="muted">(${esc(g.risk)})</span></div>`).join("") || `<div class="muted">None found.</div>`}
    <div class="actions"><button class="btn" id="use"${p.blocked ? " disabled" : ""}>${p.blocked ? "Wrong person: cannot be used" : "Use these risks and goals"}</button><button class="btn ghost" id="discard">Discard</button></div></div>`;
  return `<div class="card"><h2>Upload signed forms</h2><div class="muted">At move-in and at every quarterly review. A PDF or a clear photo, up to 10 MB each. The assistant reads the scores and goals; you check them before anything changes.</div>
    <div class="alert">Fictional residents only until the DPIA is signed off: uploaded forms are sent to the AI provider.</div>
    <div class="grid">${Object.entries(FORMS).map(([k, label]) => `<div><label for="f-${k}">${label}</label><input type="file" id="f-${k}" data-kind="${k}" accept="application/pdf,image/png,image/jpeg"></div>`).join("")}</div>
    <button class="btn" id="read">Upload and read</button></div>
  <div class="card"><h2>History</h2>${(r.assessments ?? []).length ? `<table class="tbl"><tr><th>Date</th><th>Forms</th><th>Risks</th><th>Goals</th><th>Problems</th></tr>${[...r.assessments].reverse().map((a) => `<tr><td>${esc(nice(a.date))}</td><td>${a.files.map((f) => esc(f.kind)).join(", ")}</td><td>${a.risks.length}</td><td>${a.goals.length}</td><td>${a.problems}</td></tr>`).join("")}</table>` : `<div class="muted">No forms uploaded yet. The risks on file came from the move-in details.</div>`}</div>`;
}
function formsWire(r) {
  const go = async (body) => { try { await api("/api/forms/confirm", { id: r.id, ...body }); person(r.id, body.discard ? "forms" : "roadmap"); } catch (e) { fail(e); } };
  app.querySelector("#use")?.addEventListener("click", () => go({}));
  app.querySelector("#discard")?.addEventListener("click", () => go({ discard: true }));
  app.querySelector("#read")?.addEventListener("click", async () => {
    const picked = [...app.querySelectorAll("input[type=file]")].filter((i) => i.files[0]);
    if (!picked.length) return fail(new Error("Choose at least one form to upload."));
    const big = picked.find((i) => i.files[0].size > 10e6);
    if (big) return fail(new Error(`${big.files[0].name} is over 10 MB.`));
    const files = await Promise.all(picked.map(async (i) => ({ kind: i.dataset.kind, name: i.files[0].name, type: i.files[0].type, data: await readFile(i.files[0]) })));
    busy("Reading the forms", "Finding each risk score, plan and goal, then checking them");
    try { await api("/api/forms", { id: r.id, files }); } catch (e) { await person(r.id, "forms"); return fail(e); }
    person(r.id, "forms");
  });
}

// ---------- Profile ----------
const TABS = { overview: "Overview", forms: "Forms", notes: "Notes", roadmap: "Roadmap", proofs: "Proofs", audit: "Audit" };
const level = (s) => (s >= 7 ? "hi" : s >= 5 ? "mid" : "lo");
const planGaps = (r) => (r.roadmap.gaps.length ? `<div class="card warn"><div class="label">To check with your manager</div>${r.roadmap.gaps.map((g) => `<div>${esc(g)}</div>`).join("")}<div class="muted">The weekly stops are suggestions to agree with ${esc(first(r))}. Check them against the original risk assessment.</div></div>` : "");
const PANELS = {
  overview: (r) => `${flagCard(r)}<div class="grid">
    <div class="card"><h2>About</h2><dl class="dl">
      <dt>Property</dt><dd>${esc(r.property ?? "Not set")}</dd><dt>Moved in</dt><dd>${esc(nice(r.moveIn))} (week ${r.weeksIn})</dd><dt>Key worker</dt><dd>${esc(r.worker)}</dd>
      <dt>Referral</dt><dd>${esc(r.tenancy?.referral ?? "Not on file")}</dd><dt>Licence signed</dt><dd>${r.tenancy?.licenceSigned ? esc(nice(r.tenancy.licenceSigned)) : "<b>Not on file</b>"}</dd>
      <dt>HB claim</dt><dd>${r.hbClaim ? `${esc(r.hbClaim.name)}, from ${esc(nice(r.hbClaim.from))}` : "<b>Not on file</b>"}</dd><dt>Preferences</dt><dd>${esc(r.preferences)}</dd></dl></div>
    <div class="card"><h2>Risks (SD-9)</h2>${r.risks.map((k) => `<div><div class="row between"><span>${esc(k.name)}</span><b>${k.score}/10</b></div><div class="meter ${level(k.score)}"><div style="width:${k.score * 10}%"></div></div>
      <div class="muted">${k.plan ? `Plan agreed ${esc(nice(k.plan))}` : k.score >= 5 ? `<b class="bad">No risk management plan</b>` : "No plan"}</div></div>`).join("")}</div></div>
    <div class="card"><h2>Background and goals</h2><div>${esc(r.summary)}</div><div class="label">Support plan</div><div>${esc(r.documents.plan)}</div><div class="label">Needs assessment</div><div class="muted">${esc(r.documents.needs)}</div></div>`,
  notes: (r) => (r.notes.length ? [...r.notes].reverse().map((n, i) => `<div class="card" style="animation-delay:${i * 50}ms"><div class="row between"><div><b>${esc(nice(n.date))}</b> · ${esc(n.worker)}</div>
    <div class="row">${n.aiAssisted ? `<span class="pill soft">AI-assisted, signed</span>` : ""}${n.created && n.created !== n.date ? `<span class="pill AMBER">Written ${esc(nice(n.created))}</span>` : ""}${rag(n.rag, n.score != null ? ` ${n.score}/20` : "")}</div></div>
    <div>${esc(n.text)}</div></div>`).join("") : empty("No notes yet.")),
  forms: formsPanel,
  roadmap: (r) => `<div class="row between"><h2>Journey map</h2><a href="#/journey/${r.id}">${esc(first(r))}'s view: My journey</a></div>`
    + (r.roadmap ? `${planGaps(r)}<div id="journey"></div>` : empty("No weekly plan yet.", btn(`#/roadmap/${r.id}`, "Build weekly plan")))
    + journeyScale(r) + progress(r),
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
    <div class="actions">${nextAction(r)}</div></div>${chips(r)}
    ${r.notes.at(-1) && nextStep(r.notes.at(-1)) ? `<div class="next"><div class="label">Next step from last note</div>${esc(nextStep(r.notes.at(-1)))}</div>` : ""}</div>
  <nav class="tabs" aria-label="${esc(first(r))}'s file">${Object.entries(TABS).map(([k, label]) => `<a href="#/person/${id}/${k}"${k === tab ? ' aria-current="page"' : ""}>${label}${k === "notes" ? ` <span class="count">${r.notes.length}</span>` : ""}</a>`).join("")}</nav>
  ${PANELS[tab](r)}`;
  if (tab === "forms") formsWire(r);
  if (tab === "roadmap" && r.roadmap) renderJourney(app.querySelector("#journey"), r);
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
      try { await api("/api/plan", { id, weeks }); location.hash = `#/person/${id}/roadmap`; } catch (e) { roadmap(id).then(() => fail(e)); }
    };
    return;
  }
  location.replace(`#/person/${id}/roadmap`);
}

// ---------- My journey: the resident's own view. Plain words, large text, no scores or staff notes ----------
async function myJourney(id) {
  await load();
  const r = find(id);
  if (!r) return (location.hash = "#/");
  app.innerHTML = `${back(r)}<div class="my-journey"><h1>${esc(first(r))}'s journey</h1>
    <p>Every step you take is on this map. Tap a step to see what it is about.</p>
    ${r.roadmap ? `<div id="journey"></div>` : `<p>Your plan is being put together with your support worker.</p>`}
    ${(r.goals ?? []).length ? `<h2>Your goals</h2><ul>${r.goals.map((g) => `<li>${esc(g.text)}</li>`).join("")}</ul>` : ""}</div>`;
  if (r.roadmap) renderJourney(app.querySelector("#journey"), r, { resident: true });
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
  ${flagCard(r)}
  ${p.proofToCollect?.length ? `<div class="card"><div class="label">Proof to collect today</div>${p.proofToCollect.map((x) => `<div>• ${esc(x)}</div>`).join("")}</div>` : ""}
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
    <div class="grid"><div><label for="how">Contact</label><select id="how">${["In person", "Phone call", "Video call"].map((x) => `<option>${x}</option>`).join("")}</select></div><div><label for="dur">Duration</label><input id="dur" placeholder="e.g. 45 minutes"></div></div>
    <div class="grid"><div><label for="proof">Proof saved (what and where)</label><input id="proof" placeholder="e.g. rent receipt photo in Proofs"></div></div>
    <div><label for="who">Your name</label><input id="who" value="${esc(r.worker)}"></div></div>
  <button class="btn" id="shape">Shape my note</button>`;
  app.querySelector("#shape").onclick = async () => {
    const v = (s) => app.querySelector(s).value.trim();
    const body = { id, answers: p.questions.map((q, i) => ({ q: q.text, a: v(`#q${i}`) })), summary: v("#sum"), how: v("#how"), duration: v("#dur"), proof: v("#proof"), worker: v("#who") };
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
  ${d.input.proof ? "" : `<div class="card warn"><div class="label">No proof saved</div><div>Any outcome in this note will count as talk only until proof is saved. <a href="#/session/${id}">Add proof</a></div></div>`}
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
      app.innerHTML = `<div class="card" style="align-items:center;text-align:center"><svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#1f7a4d" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M7 12.5l3.2 3L17 9"/></svg><h2>Note saved</h2><div class="muted">The next session's questions will be built from this note, for any worker.</div><div style="width:100%;text-align:left"><div class="label">Summary for the CRM</div><textarea id="crm" rows="6">${esc(crmSummary || "")}</textarea></div><div class="actions" style="width:100%"><button class="btn" id="copy">Copy summary</button><a class="btn ghost" href="#/person/${id}/notes">See all notes</a></div></div>`;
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
  const groups = byProperty(d.people);
  app.innerHTML = `<div class="row between"><h1>Dashboard</h1>${addBtn()}</div>
  <div class="grid stats">${stat("Properties", groups.length)}${stat("Residents", d.residents)}${stat("Notes on file", d.notes)}${stat("No roadmap yet", d.noRoadmap.length)}${stat("Files audited RED", red)}</div>
  <div class="card"><div class="row between"><h2>Properties</h2><a href="#/residents">See all residents</a></div><div class="scroll"><table class="tbl"><tr><th>Property</th><th>Residents</th><th>No note for 7+ days</th><th>No roadmap</th><th>Audited RED</th></tr>
    ${groups.map(([prop, list]) => {
      const n = (f) => list.filter(f).length, show = (x) => (x ? `<b class="bad">${x}</b>` : "0");
      return `<tr><td><a href="#/residents/${encodeURIComponent(prop)}">${esc(prop)}</a></td><td>${list.length}</td><td>${show(n((p) => !p.lastNote || daysSince(p.lastNote) > 7))}</td><td>${show(n((p) => !p.roadmap))}</td><td>${show(n((p) => p.audit?.rag === "RED"))}</td></tr>`;
    }).join("")}</table></div></div>
  <div class="card"><h2>Note quality</h2><div class="muted">Notes written in the app are scored when they are signed. ${scored} of ${d.notes} notes are scored.</div>
    <div class="chips">${rag("GREEN", ` ${d.rag.GREEN}`)}${rag("AMBER", ` ${d.rag.AMBER}`)}${rag("RED", ` ${d.rag.RED}`)}</div>
    <div class="ragbar"><div style="width:0;background:#2f9e64" data-w="${w(d.rag.GREEN)}"></div><div style="width:0;background:#e8a33d" data-w="${w(d.rag.AMBER)}"></div><div style="width:0;background:#d64535" data-w="${w(d.rag.RED)}"></div></div></div>
  <div class="card"><h2>Recent notes</h2>${d.recent.length ? d.recent.map((n) => `<a class="line" href="#/person/${n.id}/notes"><div class="row between"><div><b>${esc(n.resident)}</b> · ${esc(nice(n.date))} · ${esc(n.worker)}</div>${rag(n.rag, n.score != null ? ` ${n.score}/20` : "")}</div><div class="muted clamp">${esc(n.text)}</div></a>`).join("") : `<div class="muted">No notes yet.</div>`}</div>`;
  requestAnimationFrame(() => app.querySelectorAll("[data-w]").forEach((el) => (el.style.width = el.dataset.w)));
}

// ---------- Router ----------
async function route() {
  const [, page, id, tab] = location.hash.split("/");
  const here = !page || page === "dashboard" ? "#/" : "#/residents";
  document.querySelectorAll(".top nav a").forEach((a) => a.toggleAttribute("aria-current", a.getAttribute("href") === here));
  try {
    if (page === "add") await addResident();
    else if (page === "journey") await myJourney(id);
    else if (page === "residents" || page === "today") await residentsPage(id);
    else if (page === "person") await person(id, tab);
    else if (page === "roadmap") await roadmap(id);
    else if (page === "prep") await prep(id);
    else if (page === "session") await session(id);
    else if (page === "check") await check(id);
    else if (page === "audit") await audit(id);
    else await dashboard();
  } catch (e) { fail(e); }
  window.scrollTo(0, 0);
}
addEventListener("hashchange", route);
route();
