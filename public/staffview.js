// Staff: the list (#/staff: search, filters, a card per person) and each person's profile (#/staff/<name>/<tab>).
// Admins change everything; managers see and assign tenants within their team; everyone sees their own profile.
// The server checks every rule again (server.js, access.js, auth.js, staff.js); this only shapes the screens.
import { user, staffPhotoUrl, icon, tint, canOpenPage } from "/shell.js";
import { photoPicker } from "/photoui.js";
import { passwordPage } from "/login.js";
import { workerWording } from "/wordingview.js";
import { statusPill as planPill } from "/staffplanview.js";
import { ragPill, contactCell, reviewCell, dialog, checkThenDo } from "/residentsview.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const enc = encodeURIComponent;
const ROLE = { admin: "Admin", manager: "Team manager", worker: "Support worker", auditor: "Internal auditor", agent: "Managing agent", rsl: "RSL" };
const KEY_ROLES = ["worker", "manager"]; // who can be a key worker (the server checks too)
const STATUS = { active: ["GREEN", "Active"], locked: ["AMBER", "Locked"], disabled: ["soft", "Turned off"], none: ["soft", "No sign-in"] };
const LEAD = ["admin", "manager", "auditor"];
const initials = (n) => String(n).split(/\s+/).filter(Boolean).map((p) => p[0]).join("").slice(0, 2).toUpperCase();
const first = (n) => String(n).split(" ")[0];
const face = (name, cls = "") => (staffPhotoUrl(name) ? `<img class="avatar ${cls}" src="${staffPhotoUrl(name)}" alt="">` : `<span class="avatar ${cls}${tint(name)}" aria-hidden="true">${esc(initials(name))}</span>`);
const dateOf = (iso) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const timeOf = (iso) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
function when(iso) {
  if (!iso) return "Never";
  const days = Math.round((new Date(new Date().toDateString()) - new Date(new Date(iso).toDateString())) / 864e5);
  return days === 0 ? `Today ${timeOf(iso)}` : days === 1 ? `Yesterday ${timeOf(iso)}` : days < 14 ? `${days} days ago` : dateOf(iso);
}
const statusPill = (st) => `<span class="pill ${STATUS[st][0]}">${STATUS[st][1]}</span>`;
// Caseload against the target: green under 90%, amber up to the target, red over it.
const load = (n, target) => `<div class="sf-load" title="${n} tenants, target ${target}"><div class="meter ${n > target ? "hi" : n >= target * 0.9 ? "mid" : "lo"}"><div style="width:${Math.min(100, (n / target) * 100)}%"></div></div><span>${n}/${target}</span></div>`;
const again = () => dispatchEvent(new HashChangeEvent("hashchange"));

export async function staffPage(ctx, id, tab) {
  return id ? profile(ctx, decodeURIComponent(id), tab) : list(ctx);
}

// ---------- The list ----------
async function list({ app, api, residents, toast }) {
  const u = user(), isAdmin = u.role === "admin";
  if (!LEAD.includes(u.role)) return (location.hash = `#/staff/${enc(u.name)}`); // everyone else: their own profile
  const d = await api("/api/staff"), staff = d.staff.sort((a, b) => a.name.localeCompare(b.name));
  const teams = staff.filter((s) => s.role === "manager").map((s) => s.name);
  const teamOf = (s) => (s.role === "manager" ? s.name : s.manager);
  const names = new Set(staff.map((s) => s.name));
  const unassigned = u.role === "manager" ? [] : residents.filter((r) => !r.archived && !names.has(r.worker));
  const over = staff.filter((s) => KEY_ROLES.includes(s.role) && !s.disabled && s.tenants > (s.target ?? d.target)).length;
  const n = (st) => staff.filter((s) => s.status === st).length;
  const sel = (id, label, opts) => `<label class="cl-f"><span>${label}</span><select id="${id}">${opts.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join("")}</select></label>`;
  app.innerHTML = `<div class="tm-head"><div><p class="tm-k">Team</p><h1>Staff</h1><p class="muted">${u.role === "manager" ? "You and your team." : "Everyone who uses Pathway."} Open someone to see their details, sign-in, tenants and work.</p></div>
      ${isAdmin ? `<div class="tm-acts"><a class="btn ghost" href="#/import/staff">Import from a spreadsheet</a><button type="button" class="btn" id="sf-add">${icon("add", 18)} Add staff</button></div>` : ""}</div>
    <div class="chips sf-sum"><span class="pill soft">${staff.length} staff</span>${over ? `<button type="button" class="pill RED" data-quick="over">${over} over their target</button>` : ""}${n("locked") ? `<button type="button" class="pill AMBER" data-quick="locked">${n("locked")} locked</button>` : ""}${n("none") ? `<button type="button" class="pill soft" data-quick="none">${n("none")} with no sign-in</button>` : ""}</div>
    ${unassigned.length ? `<details class="card warn"><summary><b>${unassigned.length} tenant${unassigned.length === 1 ? " has" : "s have"} no key worker on the staff list</b></summary>
      <div class="muted">Open a support worker or manager below, then use <b>Assign tenants</b> on their Tenants tab.</div><ul>${unassigned.slice(0, 30).map((r) => `<li><a href="#/residents/${esc(r.id)}">${esc(r.name)}</a> <span class="muted">${esc(r.worker ? `${r.worker}, not on the staff list` : "none")}</span></li>`).join("")}</ul></details>` : ""}
    <form class="cl-tools sf-tools pp-tools tm-find" role="search"><div class="cl-search">${icon("search", 18)}<label class="sr" for="sf-q">Search staff</label><input id="sf-q" type="search" placeholder="Search name, job title or username" autocomplete="off"></div>
      <div class="sf-filters">${sel("sf-role", "Role", [["", "All"], ...Object.entries(ROLE).filter(([k]) => staff.some((s) => s.role === k))])}
      ${teams.length ? sel("sf-team", "Team", [["", "All"], ...teams.map((t) => [t, `${t}'s team`])]) : ""}
      ${sel("sf-status", "Status", [["", "All"], ["active", "Active"], ["locked", "Locked"], ["none", "No sign-in"], ["disabled", "Turned off (left)"], ["over", "Over their target"]])}</div></form>
    <div class="muted" id="sf-count" aria-live="polite"></div><div id="sf-grid"></div>`;
  const $ = (s) => app.querySelector(s);
  // One row per person, grouped by team as in the People list; on a phone each row is a card you can tap.
  const row = (s) => `<tr><td><div class="tm-who">${face(s.name, "md")}<span class="tm-tx"><a class="tm-name" href="#/staff/${enc(s.name)}">${esc(s.name)}</a>
      <span class="tm-s">${esc(ROLE[s.role])}${s.jobTitle && s.jobTitle !== ROLE[s.role] ? ` · ${esc(s.jobTitle)}` : ""}</span></span></div></td>
    <td data-l="Reports to">${s.manager ? esc(s.manager) : "Top layer"}${s.org ? `<span class="tm-s">${esc(s.org)}</span>` : ""}</td>
    <td data-l="Tenants">${KEY_ROLES.includes(s.role) && !s.disabled ? load(s.tenants, s.target ?? d.target) : `<span class="muted">None</span>`}</td>
    <td data-l="Last signed in">${esc(when(s.lastLogin))}</td><td>${statusPill(s.status)}</td></tr>`;
  const draw = () => {
    const q = $("#sf-q").value.trim().toLowerCase(), role = $("#sf-role").value, team = $("#sf-team")?.value ?? "", st = $("#sf-status").value;
    const shown = staff.filter((s) => (!q || [s.name, s.jobTitle, d.accounts[s.name]?.username].some((x) => x?.toLowerCase().includes(q)))
      && (!role || s.role === role) && (!team || teamOf(s) === team)
      && (st === "over" ? KEY_ROLES.includes(s.role) && !s.disabled && s.tenants > (s.target ?? d.target) : !st ? !s.disabled : s.status === st));
    $("#sf-count").textContent = `${shown.length} shown${!st && staff.some((s) => s.disabled) ? " · people who have left are hidden: pick Status, Turned off" : ""}`;
    const groups = teams.length ? [...teams.map((t) => [`${t}'s team`, shown.filter((s) => teamOf(s) === t)]), ["Not in a team", shown.filter((s) => !teams.includes(teamOf(s)))]] : [["Everyone", shown]];
    $("#sf-grid").innerHTML = shown.length ? `<div class="card tm-card"><table class="tm-tbl tm-link"><caption class="sr">Staff</caption><thead><tr><th scope="col">Name</th><th scope="col">Reports to</th><th scope="col">Tenants</th><th scope="col">Last signed in</th><th scope="col">Status</th></tr></thead>
      ${groups.filter(([, l]) => l.length).map(([h, l]) => `<tbody><tr class="tm-g"><th colspan="5" scope="colgroup">${esc(h)}<span class="tm-n">${l.length}</span></th></tr>${l.map(row).join("")}</tbody>`).join("")}</table></div>`
      : `<div class="card empty"><div class="muted">Nobody matches. Try clearing a filter.</div></div>`;
  };
  app.querySelector(".sf-tools").onsubmit = () => false;
  app.querySelectorAll(".sf-tools input, .sf-tools select").forEach((x) => (x.oninput = draw));
  app.querySelectorAll("[data-quick]").forEach((b) => (b.onclick = () => { $("#sf-status").value = b.dataset.quick; draw(); }));
  draw();
  $("#sf-add")?.addEventListener("click", () => addStaff(api, staff, toast));
}

// Admin: a new person, and their sign-in if wanted. The temporary password is made by the server and shown once.
function addStaff(api, staff, toast) {
  const bosses = staff.filter((s) => ["manager", "admin"].includes(s.role) && !s.disabled);
  const dlg = dialog(`<h2>Add staff</h2>${detailFields({ role: "worker" }, bosses)}
    <fieldset><legend>Sign-in</legend><label class="dir-toggle"><input type="checkbox" name="signin" checked> Make a sign-in now</label>
      <label>Username<input name="username" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="e.g. jo.bloggs"></label>
      <div class="muted">Pathway makes a temporary password. You see it once, to give them in person. They choose their own when they first sign in.</div></fieldset>`, "Add staff");
  const nameBox = dlg.querySelector("[name=name]"), userBox = dlg.querySelector("[name=username]");
  nameBox.oninput = () => { if (!userBox.dataset.typed) userBox.value = nameBox.value.trim().toLowerCase().replace(/[^a-z0-9]+/g, ".").replace(/^\.|\.$/g, ""); };
  userBox.oninput = () => (userBox.dataset.typed = "1");
  dlg.ok = async (f) => {
    const b = Object.fromEntries(f);
    await api("/api/staff", b);
    const temp = b.signin ? (await api("/api/account", { name: b.name, username: b.username })).temp : "";
    toast(`${b.name} added`);
    location.hash = `#/staff/${enc(b.name)}/${temp ? "signin" : "details"}`;
    if (temp) showTemp(b.name, temp);
  };
}

const FIELDS = [["jobTitle", "Job title", "text", 'maxlength="80" placeholder="e.g. Senior support worker"'], ["phone", "Phone", "tel", 'maxlength="30" autocomplete="off"'], ["email", "Work email", "email", 'maxlength="120" autocomplete="off"'], ["startDate", "Start date", "date", ""]];
const detailFields = (s, bosses) => `<div class="grid sf-form">
  <label>Name<input name="name" required maxlength="60" value="${esc(s.name ?? "")}"${s.name ? " readonly" : ""}></label>
  <label>Role<select name="role">${Object.entries(ROLE).map(([k, l]) => `<option value="${k}"${k === s.role ? " selected" : ""}>${l}</option>`).join("")}</select></label>
  <label>Reports to<select name="manager"><option value="">Nobody (top layer)</option>${bosses.filter((x) => x.name !== s.name).map((x) => `<option${x.name === s.manager ? " selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>
  ${FIELDS.map(([k, l, t, a]) => `<label>${l}<input name="${k}" type="${t}" ${a} value="${esc(s[k] ?? "")}"></label>`).join("")}
  <label>Tenants for this person <span class="muted">(blank = team target)</span><input name="caseload" type="number" min="1" max="200" step="1" inputmode="numeric" value="${esc(s.caseload ?? "")}"></label>
  <label>Organisation <span class="muted">(managing agents only)</span><input name="org" maxlength="80" value="${esc(s.org ?? "")}" placeholder="As named on the properties"></label></div>`;

function showTemp(name, temp) {
  const dlg = dialog(`<h2>Temporary password for ${esc(name)}</h2>
    <p>Give this to ${esc(first(name))} in person or by phone. It works once: they must choose their own password when they sign in.</p>
    <div class="sf-temp" aria-label="Temporary password">${esc(temp)}</div>
    <button type="button" class="btn ghost sm" data-copy>Copy</button>
    <div class="alert">It will not be shown again. If it is lost, reset the password again.</div>`, "Done");
  dlg.querySelector("[data-x]").hidden = true;
  dlg.querySelector("[data-copy]").onclick = async (e) => { await navigator.clipboard?.writeText(temp); e.target.textContent = "Copied"; };
  dlg.ok = () => {};
}

// ---------- One person's profile ----------
async function profile(ctx, name, tab) {
  const { app, api } = ctx, u = user();
  const p = await api(`/api/staff/profile?name=${enc(name)}`), s = p.person, key = KEY_ROLES.includes(s.role);
  const TABS = [["details", "Details"], ["signin", "Sign-in"], ...(key ? [["tenants", `Tenants <span class="count">${p.tenants.length}</span>`], ["work", "Work"]] : []), ["history", "History"]];
  if (!TABS.some(([k]) => k === tab)) tab = "details";
  const n = p.tenants.length, over = key && n > p.target;
  // Laid out like a resident's profile (people.css): cover band, portrait, facts line, then the contents list beside the page.
  const lead = LEAD.includes(u.role);
  app.innerHTML = `<div class="pp-hero tm-hero"><div class="pp-cover" aria-hidden="true"></div>${lead ? `<a class="pp-back" href="#/staff" aria-label="All staff">${icon("back", 22)}</a>` : ""}
    <div class="rp-who"><span class="pp-portrait" id="sf-face">${face(name, "xxl")}</span><div class="pp-hname"><p class="pp-kicker">${lead ? `<a href="#/staff">All staff</a> · ` : ""}${esc(ROLE[s.role])}</p><h1>${esc(name)}${p.can.self ? ` <span class="muted sf-you">(you)</span>` : ""}</h1></div></div>
    ${p.can.self ? `<div class="row rp-actions"><a class="btn ghost" href="#/settings">${icon("settings", 18)} Settings</a></div>` : ""}
    <div class="pp-props"><span>Role <b>${esc(ROLE[s.role])}</b></span>${s.jobTitle && s.jobTitle !== ROLE[s.role] ? `<span>Job title <b>${esc(s.jobTitle)}</b></span>` : ""}${s.manager ? `<span>Reports to <b>${esc(s.manager)}</b></span>` : ""}${s.org ? `<span>Organisation <b>${esc(s.org)}</b></span>` : ""}</div>
    <div class="row wrap pp-meta">${statusPill(p.account.status)}${key && !s.disabled ? `<span class="pill ${over ? "RED" : "soft"}">${n} of ${p.target} tenants${over ? ": over target" : ""}</span>` : ""}</div></div>
    <div class="pp-body tm-body"><nav class="tabs pp-toc" aria-label="Profile sections">${TABS.map(([k, l]) => `<a href="#/staff/${enc(name)}/${k}"${k === tab ? ' aria-current="page"' : ""}>${l}</a>`).join("")}</nav>
    <div class="pp-col"><div id="sf-body" class="sf-body"></div></div></div>`;
  await TAB[tab]({ ...ctx, p, name, body: app.querySelector("#sf-body") });
}

const dl = (rows) => `<dl class="dl">${rows.filter(([, v]) => v).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>`;

const TAB = {
  async details({ p, name, body, api, toast, app }) {
    const s = p.person;
    body.innerHTML = `<div class="card"><div class="row between"><h2>Details</h2>${p.can.edit ? `<button type="button" class="btn ghost sm" id="sf-edit">Edit</button>` : ""}</div>
      ${dl([["Name", esc(s.name)], ["Role", esc(ROLE[s.role])], ["Job title", esc(s.jobTitle) || `<span class="muted">Not given</span>`], ["Reports to", s.manager ? (LEAD.includes(user().role) ? `<a href="#/staff/${enc(s.manager)}">${esc(s.manager)}</a>` : esc(s.manager)) : "Nobody (top layer)"],
        ["Organisation", esc(s.org)], ["Phone", s.phone ? `<a href="tel:${esc(s.phone.replace(/\s/g, ""))}">${esc(s.phone)}</a>` : `<span class="muted">Not given</span>`],
        ["Work email", s.email ? `<a href="mailto:${esc(s.email)}">${esc(s.email)}</a>` : `<span class="muted">Not given</span>`], ["Start date", s.startDate ? dateOf(s.startDate) : `<span class="muted">Not given</span>`],
        ["Notes", s.notes ? `<span class="sf-notes">${esc(s.notes)}</span>` : ""], ["Left", s.disabled ? `${dateOf(s.disabled.at)}, sign-in turned off by ${esc(s.disabled.by)}${s.disabled.reason ? `: ${esc(s.disabled.reason)}` : ""}` : ""]])}
      ${!p.can.edit ? `<div class="muted">Only an admin can change these. Ask an admin if something is wrong.</div>` : ""}</div>
      ${p.can.self ? `<div class="card"><h2>Your photo</h2><div class="muted">Shown next to your name. Cropped to a square in your browser; location data is removed.</div><div id="sf-photo"></div></div>
        <div class="card"><h2>Your password</h2><div class="muted">At least 10 characters. Nobody else can see it, not even an admin.</div><div class="row"><button type="button" class="btn ghost" id="sf-pw">Change password</button></div></div>` : ""}`;
    if (p.can.self) {
      photoPicker(body.querySelector("#sf-photo"), face(name, "xxl"), { path: "/api/staff-photo", body: {}, consent: false, current: staffPhotoUrl(name), done: again });
      body.querySelector("#sf-pw").onclick = () => passwordPage(app);
    }
    body.querySelector("#sf-edit")?.addEventListener("click", async () => {
      const { staff } = await api("/api/staff"), bosses = staff.filter((x) => ["manager", "admin"].includes(x.role) && !x.disabled);
      const dlg = dialog(`<h2>Edit ${esc(name)}</h2>${detailFields(s, bosses)}<label>Notes <span class="muted">(staff only, never about tenants)</span><textarea name="notes" maxlength="1000" rows="3">${esc(s.notes ?? "")}</textarea></label>`, "Save");
      dlg.ok = async (f) => { await api("/api/staff", Object.fromEntries(f)); toast("Saved. Logged with your name."); again(); };
    });
  },

  async signin({ p, name, body, api, toast, app, fail }) {
    const a = p.account, s = p.person, admin = p.can.edit, act = (op, label, cls = "ghost") => `<button type="button" class="btn ${cls} sm" data-op="${op}">${label}</button>`;
    body.innerHTML = `<div class="card"><h2>Sign-in</h2>
      ${dl([["Username", a.username !== undefined ? (a.username ? `<b>${esc(a.username)}</b>` : `<span class="muted">No sign-in yet</span>`) : ""], ["Status", statusPill(a.status)], ["Last sign-in", esc(when(a.lastLogin))],
        ["Password", a.status === "none" ? "" : a.mustChange ? "Temporary: they must choose their own at next sign-in" : "Chosen by them. Nobody can see it."],
        ["Two-step sign-in", a.status === "none" ? "" : a.twoStep === "on" ? "On: a code from their phone app after the password" : a.twoStep === "redo" ? "Reset: they set it up again at their next sign-in" : "Off"]])}
      ${admin ? `<div class="sf-acts">${a.status === "none" && !s.disabled ? act("create", "Make a sign-in", "") : ""}
        ${a.status !== "none" && !s.disabled ? act("reset", "Reset password") + act("username", "Change username") + (a.twoStep === "on" && !p.can.self ? act("twostep", "Reset two-step") : "") + (p.can.self ? "" : a.status === "locked" ? act("unlock", "Unlock") : act("lock", "Lock")) : ""}
        ${p.can.self ? "" : s.disabled ? act("enable", "Turn sign-in back on") : act("disable", "Turn off sign-in (left)", "danger")}</div>
        <div class="muted">To change their role or manager, use Edit on the Details tab. Every change is logged with your name.</div>`
      : p.can.self ? `<div class="row"><button type="button" class="btn ghost" id="sf-pw">Change password</button></div>` : `<div class="muted">Only an admin can reset passwords, lock or turn off sign-ins, or change roles.</div>`}</div>`;
    body.querySelector("#sf-pw")?.addEventListener("click", () => passwordPage(app));
    const send = async (b) => { const r = await api("/api/account", { name, ...b }); if (r.temp) showTemp(name, r.temp); toast("Done. Logged with your name."); again(); return r; };
    const ops = {
      create: () => { const dlg = dialog(`<h2>Make a sign-in for ${esc(name)}</h2><label>Username<input name="username" required autocapitalize="none" spellcheck="false" value="${esc(name.toLowerCase().replace(/[^a-z0-9]+/g, "."))}"></label><div class="muted">Pathway makes a temporary password, shown to you once.</div>`, "Make sign-in"); dlg.ok = (f) => send({ op: "create", username: f.get("username") }); },
      reset: () => { const dlg = dialog(`<h2>Reset ${esc(first(name))}'s password?</h2><p>Pathway makes a new temporary password and shows it to you once. Their current password stops working and they are signed out everywhere. They choose a new one when they next sign in.</p>`, "Reset password"); dlg.ok = () => send({ op: "reset" }); },
      username: () => { const dlg = dialog(`<h2>Change username</h2><label>New username<input name="username" required autocapitalize="none" spellcheck="false" value="${esc(a.username)}"></label><div class="muted">They are signed out and sign in with the new username. Their password stays the same.</div>`, "Change"); dlg.ok = (f) => send({ op: "username", username: f.get("username") }); },
      twostep: () => { const dlg = dialog(`<h2>Reset ${esc(first(name))}'s two-step sign-in?</h2><p>For a lost or new phone. Codes from their old app and their backup codes stop working, and they are signed out everywhere. At their next sign-in they set it up again on their phone.</p><p class="muted">Check it is really them asking, for example by phone or in person.</p>`, "Reset two-step"); dlg.ok = () => send({ op: "twostep" }); },
      lock: () => { const dlg = dialog(`<h2>Lock ${esc(first(name))}'s sign-in?</h2><p>They are signed out and cannot sign in until an admin unlocks it. Use this if you think someone else knows their password.</p>`, "Lock"); dlg.ok = () => send({ op: "lock" }); },
      unlock: () => send({ op: "unlock" }),
      enable: () => send({ op: "enable" }),
      disable: () => leaver(p, name, api, send),
    };
    body.querySelectorAll("[data-op]").forEach((b) => (b.onclick = async () => { b.disabled = true; try { await ops[b.dataset.op](); } catch (e) { fail(e); } finally { b.disabled = false; } }));
  },

  async tenants({ p, name, body, api, toast, residents }) {
    const n = p.tenants.length, over = n - p.target, sum = (k) => p.tenants.reduce((t, x) => t + (x[k] || 0), 0);
    body.innerHTML = `<div class="card"><div class="row between"><div><h2>Caseload</h2><div class="muted">${n} tenant${n === 1 ? "" : "s"}. The target is ${p.target}${p.person.caseload ? ` (their own; the team target is ${p.teamTarget})` : ""}${over > 0 ? `: <b class="bad">${over} over</b>` : n >= p.target * 0.9 ? ": nearly full" : ""}.${user().role === "admin" ? " Change the target in Settings." : ""}</div></div>
        ${p.can.assign && !p.person.disabled ? `<div class="sf-acts"><button type="button" class="btn sm" id="sf-assign">Assign tenants</button>${n ? `<button type="button" class="btn ghost sm" id="sf-moveall">Move all to…</button>` : ""}</div>` : ""}</div>
      ${load(n, p.target)}</div>
      ${n ? `<div class="scroll cl-wrap"><table class="tbl cl-tbl rsl-tbl"><thead><tr><th scope="col">Name</th><th scope="col">Property</th><th scope="col">Audit</th><th scope="col">Last contact</th><th scope="col">Next review</th><th scope="col">Open actions</th></tr></thead><tbody>
        ${p.tenants.map((x) => `<tr><td data-label="Name"><a href="#/residents/${esc(x.id)}">${esc(x.name)}</a></td><td data-label="Property">${esc(x.property || "–")}${x.room ? ` <span class="muted">${esc(x.room)}</span>` : ""}</td><td data-label="Audit">${ragPill(x)}</td><td data-label="Last contact">${contactCell(x)}</td><td data-label="Next review">${reviewCell(x)}</td><td data-label="Open actions">${x.actions || 0}</td></tr>`).join("")}</tbody></table></div>
        <div class="muted">${sum("actions")} open actions in all. <a href="#/residents?worker=${enc(name)}">Open in the Residents list</a> for filters, exports and more.</div>`
      : `<div class="card empty"><div class="muted">No tenants yet.</div></div>`}`;
    const ctx = { api, toast, reload: again };
    body.querySelector("#sf-moveall")?.addEventListener("click", () => checkThenDo({ ...ctx, target: () => ({ match: new URLSearchParams({ worker: name }).toString() }) }, "reassign",
      `<h2>Move all ${n} of ${esc(first(name))}'s tenants</h2><div class="muted">For a handover, or when someone leaves. Nothing changes until you confirm on the next step.</div>
      <label>New key worker<select name="worker" required><option value="">Pick someone</option>${p.people.filter((x) => x !== name).map((x) => `<option>${esc(x)}</option>`).join("")}</select></label>
      <label>Why <span class="muted">(goes in each tenant's history)</span><input name="reason" maxlength="200" required placeholder="e.g. Handover while ${esc(first(name))} is on leave"></label>`, (k) => `Move ${k} tenant${k === 1 ? "" : "s"}`));
    body.querySelector("#sf-assign")?.addEventListener("click", () => assignPicker(ctx, p, name, residents));
  },

  async work({ p, name, body, residents, api }) {
    const plan = p.person.role === "worker" ? (await api(`/api/staffplan?w=${enc(name)}`).catch(() => null))?.active : null;
    const u = user(), w = workerWording(name, residents), open = residents.filter((r) => r.session && (r.session.worker || r.worker) === name);
    const acts = p.tenants.reduce((t, x) => t + (x.actions || 0), 0), stat = (label, big, sub) => `<div class="tm-fig"><div class="big">${big}</div><div>${label}</div><div class="muted">${sub}</div></div>`;
    body.innerHTML = `<div class="tm-figs">
      ${stat("Notes waiting to be signed", open.length, open.length ? open.map((r) => `<a href="#/residents/${esc(r.id)}">${esc(r.name)}</a>`).join(", ") : "None. All signed.")}
      ${stat("Open tasks", acts, acts ? `<a href="#/residents?worker=${enc(name)}&sort=actions&dir=desc">See which tenants</a>` : "On their tenants' files")}
      ${stat("Note wording score", w.avg == null ? "–" : `<span class="pill ${w.rag}">${w.avg}/7 ${w.rag}</span>`, w.count ? `Average over ${w.count} notes` : "No notes to check yet")}
      ${p.person.role === "worker" ? stat("Action plan", plan ? `${plan.done} of ${plan.total}` : "–", plan ? `${planPill(plan.status)} <a href="${u.name === name ? "#/plan" : `#/worker/${enc(name)}`}">Open the plan</a>` : u.name !== name && canOpenPage(u.role, "worker") ? `No plan going. <a href="#/worker/${enc(name)}">Make action plan</a>` : "No plan going") : ""}</div>
      <div class="card"><h2>Reports</h2><ul class="sf-links">
        ${canOpenPage(u.role, "worker") ? `<li><a href="#/worker/${enc(name)}">Worker audit</a> <span class="muted">their notes and files checked: scores, findings, note wording and sign-off</span></li>` : ""}
        ${canOpenPage(u.role, "weekly") ? `<li><a href="#/weekly${LEAD.includes(u.role) ? `?worker=${enc(name)}` : ""}">Weekly report</a> <span class="muted">last week's sessions, notes and risks${LEAD.includes(u.role) ? ` for ${esc(first(name))}'s tenants` : ""}</span></li>` : ""}
        <li><a href="#/residents?worker=${enc(name)}">Their tenants in the Residents list</a></li></ul></div>`;
  },

  async history({ p, body }) {
    const line = (e) => {
      const by = `<span class="muted">${esc(e.by)} · ${esc(dateOf(e.at))} ${esc(timeOf(e.at))}</span>`;
      if (e.kind === "assign") return `${e.worker === p.person.name ? `Became key worker for <b>${esc(e.resident)}</b>${e.from ? ` (from ${esc(e.from)})` : ""}` : `<b>${esc(e.resident)}</b> moved to ${esc(e.worker)}`}${e.reason ? `: ${esc(e.reason)}` : ""} ${by}`;
      if (e.kind === "staff") return `${e.changed?.[0] === "added" ? `Added as ${esc(ROLE[e.role])}${e.manager ? `, reporting to ${esc(e.manager)}` : ""}` : !e.changed ? `Set as ${esc(ROLE[e.role])}${e.manager ? `, reporting to ${esc(e.manager)}` : ""}` : !e.changed.length ? "Details saved, nothing changed" : `Changed ${e.changed.map((k) => (k === "role" ? `role to ${esc(ROLE[e.role])}` : k === "manager" ? `manager to ${esc(e.manager || "nobody")}` : { jobTitle: "job title", startDate: "start date", email: "work email", org: "organisation", caseload: "tenant target" }[k] ?? k)).join(", ")}`} ${by}`;
      const OPS = { create: `Sign-in made (username ${esc(e.username)}), with a temporary password`, reset: "Password reset: a temporary password was given", lock: "Sign-in locked", unlock: "Sign-in unlocked",
        username: `Username changed from ${esc(e.from)} to ${esc(e.username)}`, disable: `Sign-in turned off${e.reason ? `: ${esc(e.reason)}` : ""}`, enable: "Sign-in turned back on",
        "twostep-on": e.again ? "Two-step sign-in set up on a new phone" : "Two-step sign-in turned on", "twostep-off": "Two-step sign-in turned off", twostep: "Two-step sign-in reset (lost or new phone): they set it up again at next sign-in",
        "twostep-backup": `Signed in with a backup code (${e.left} left)`, "twostep-fail": `Wrong two-step code${e.locked ? ": the account locked for 15 minutes" : ""}` };
      if (e.kind === "plan") return `Action plan ${e.op === "sent" ? `sent (${e.actions} action${e.actions === 1 ? "" : "s"})` : "signed off"} ${by}`;
      return `${OPS[e.op] ?? `Sign-in set up (username ${esc(e.username)})`} ${by}`;
    };
    body.innerHTML = `<div class="card"><h2>History</h2><div class="muted">Changes to ${esc(first(p.person.name))}'s record and sign-in, and tenants moved to or from them. Newest first. Passwords are never logged.</div>
      ${p.history.length ? `<ul class="sf-hist">${p.history.map((e) => `<li>${line(e)}</li>`).join("")}</ul>` : `<div class="muted">Nothing yet.</div>`}</div>`;
  },
};

// Someone leaves: move their tenants (if any) in the same step, then turn off their sign-in.
function leaver(p, name, api, send) {
  const n = p.tenants.length;
  const dlg = dialog(`<h2>Turn off ${esc(first(name))}'s sign-in?</h2><p>For when someone leaves. They are signed out and cannot sign in. Their record and history stay. An admin can turn it back on.</p>
    ${n ? `<div class="alert">${esc(first(name))} is key worker for ${n} tenant${n === 1 ? "" : "s"}. Move them now, or they show under "No key worker" for an admin or manager to pick someone.</div>
      <label>Move them to<select name="worker"><option value="">Nobody yet: show them under "No key worker"</option>${p.people.filter((x) => x !== name).map((x) => `<option>${esc(x)}</option>`).join("")}</select></label>` : ""}
    <label>Reason <span class="muted">(goes in the history${n ? " and each tenant's history" : ""})</span><input name="reason" required maxlength="200" placeholder="e.g. Left on 11 December"></label>`, "Turn off sign-in");
  dlg.ok = async (f) => {
    if (n && f.get("worker")) {
      const r = await api("/api/bulk", { op: "reassign", match: new URLSearchParams({ worker: name }).toString(), worker: f.get("worker"), reason: f.get("reason") });
      if (r.skipped.length) throw new Error(`${r.skipped.length} could not move: ${r.skipped.map((x) => `${x.name} (${x.why})`).join("; ")}. Sign-in left on.`);
    }
    await send({ op: "disable", reason: f.get("reason") });
  };
}

// Assign tenants: pick from everyone the viewer may see who is not already with this person, then check and confirm (bulk reassign).
async function assignPicker(ctx, p, name, residents) {
  const [{ rows }, { staff }] = await Promise.all([ctx.api("/api/caseload?all=1"), ctx.api("/api/staff")]);
  const names = new Set(staff.map((s) => s.name)), pool = rows.filter((x) => !x.archived && x.worker !== name), ticked = new Set();
  const props = [...new Map(pool.filter((x) => x.propertyId).map((x) => [x.propertyId, x.property])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const none = (x) => !x.worker || !names.has(x.worker);
  checkThenDo({ ...ctx, target: () => ({ ids: [...ticked], worker: name }) }, "reassign", `<h2>Assign tenants to ${esc(name)}</h2>
    <div class="sf-pickbar"><label class="sr" for="sf-pq">Search tenants</label><input id="sf-pq" type="search" placeholder="Search name or room" autocomplete="off">
      <label class="sr" for="sf-pp">Property</label><select id="sf-pp"><option value="">Any property</option>${props.map(([id, l]) => `<option value="${esc(id)}">${esc(l)}</option>`).join("")}</select></div>
    <label class="dir-toggle"><input type="checkbox" id="sf-none"${pool.some(none) ? "" : " disabled"}> Only tenants with no key worker (${pool.filter(none).length})</label>
    <div class="sf-pick" id="sf-list" role="group" aria-label="Tenants to assign"></div><div class="muted" id="sf-n" aria-live="polite">None ticked</div>
    <label>Why <span class="muted">(goes in each tenant's history)</span><input name="reason" maxlength="200" required placeholder="e.g. New starter's caseload"></label>`, (k) => `Assign ${k} tenant${k === 1 ? "" : "s"}`);
  const dlg = document.querySelector("dialog.cl-dlg:last-of-type"), $ = (s) => dlg.querySelector(s), MAX = 150;
  const draw = () => {
    const q = $("#sf-pq").value.trim().toLowerCase(), prop = $("#sf-pp").value, only = $("#sf-none").checked;
    const shown = pool.filter((x) => (!q || `${x.name} ${x.room}`.toLowerCase().includes(q)) && (!prop || x.propertyId === prop) && (!only || none(x)));
    $("#sf-list").innerHTML = shown.slice(0, MAX).map((x) => `<label><input type="checkbox" value="${esc(x.id)}"${ticked.has(x.id) ? " checked" : ""}><span><b>${esc(x.name)}</b> <span class="muted">${esc(x.property || "")} ${esc(x.room || "")}</span><br><span class="muted">Now: ${esc(none(x) ? "no key worker" : x.worker)}</span></span></label>`).join("")
      + (shown.length > MAX ? `<div class="muted sf-more">Showing ${MAX} of ${shown.length}. Search or pick a property to narrow it.</div>` : "") || `<div class="muted sf-more">No tenants match.</div>`;
  };
  $("#sf-list").onchange = (e) => { e.target.checked ? ticked.add(e.target.value) : ticked.delete(e.target.value); $("#sf-n").textContent = ticked.size ? `${ticked.size} ticked` : "None ticked"; };
  [$("#sf-pq"), $("#sf-pp"), $("#sf-none")].forEach((x) => (x.oninput = draw));
  draw();
}
