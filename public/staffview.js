// Staff page: the layers (managers > workers > tenants). Admins add staff and set who reports to whom;
// admins and managers assign tenants (managers only within their own team). Every change is logged.
import { user } from "/shell.js";
import { teamUnder } from "/staff.js";
import { post } from "/aiui.js"; // sends who is signed in, which the server checks

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const KEY_ROLES = ["worker", "manager"]; // who can be a key worker (the server checks too)
const ROLE = { admin: "Admin", manager: "Manager", worker: "Support worker", auditor: "Internal auditor", agent: "Managing agent", rsl: "RSL" };

export async function staffPage({ app, api, residents, fail, toast }) {
  const u = user(), isAdmin = u.role === "admin";
  if (!["admin", "manager", "auditor"].includes(u.role)) { app.innerHTML = `<h1>Staff</h1><div class="card"><div class="muted">Only admins, managers and auditors can see this page.</div></div>`; return; }
  const { staff, log, accounts } = await api("/api/staff");
  const mine = u.role === "manager" ? new Set([u.name, ...teamUnder(staff, u.name)]) : null; // a manager sees their own team only
  const signIn = (n) => { const a = accounts[n]; return !a ? "No sign-in yet" : `Signs in as ${esc(a.username)}${a.locked ? " (locked)" : a.mustChange ? " (temporary password)" : ""}`; };
  const tenantsOf = (n) => residents.filter((r) => r.worker === n && !r.archived);
  const canGive = (n) => !mine || mine.has(n);
  const person = (s, depth) => `<li class="st-node" style="--d:${depth}"><div class="st-row"><div><b>${esc(s.name)}</b> <span class="pill soft">${ROLE[s.role]}</span>${s.org ? ` <span class="muted">${esc(s.org)}</span>` : ""}${s.manager ? ` <span class="muted">reports to ${esc(s.manager)}</span>` : ""}${isAdmin ? ` <span class="muted">· ${signIn(s.name)}</span>` : ""}</div>
      ${isAdmin ? `<button type="button" class="btn ghost sm" data-edit="${esc(s.name)}">Edit</button>` : ""}</div>
      <div class="st-tenants">${tenantsOf(s.name).map((r) => `<span class="chip-t"><a href="#/residents/${esc(r.id)}">${esc(r.name)}</a><select data-move="${esc(r.id)}" aria-label="Move ${esc(r.name)} to"><option value="">Move…</option>${staff.filter((x) => x.name !== s.name && canGive(x.name) && KEY_ROLES.includes(x.role)).map((x) => `<option>${esc(x.name)}</option>`).join("")}</select></span>`).join("") || `<span class="muted">No tenants</span>`}</div>
      ${tree(s.name, depth + 1)}</li>`;
  const tree = (manager, depth) => { const kids = staff.filter((s) => s.manager === manager && (!mine || mine.has(s.name))); return kids.length ? `<ul class="st-tree">${kids.map((s) => person(s, depth)).join("")}</ul>` : ""; };
  const roots = staff.filter((s) => (mine ? s.name === u.name : !s.manager || !staff.some((x) => x.name === s.manager)));
  const unassigned = residents.filter((r) => !r.archived && !staff.some((s) => s.name === r.worker));
  app.innerHTML = `<div class="row between"><h1>Staff</h1>${isAdmin ? `<button class="btn" data-edit="">Add staff</button>` : ""}</div>
    <div class="muted">${isAdmin ? "Set who reports to whom, and give each tenant a key worker." : mine ? "Your team. You can move tenants between people in your team." : "Everyone. You can move tenants between any support workers and managers."} Changes are logged with your name.</div>
    <div class="card st-form" hidden></div>
    ${unassigned.length ? `<div class="card warn"><h2>Tenants with no key worker on the staff list</h2>${unassigned.map((r) => `<div class="row"><a href="#/residents/${esc(r.id)}">${esc(r.name)}</a> <span class="muted">(${esc(r.worker ? `${r.worker}, not on staff list` : "none")})</span><select data-move="${esc(r.id)}" aria-label="Assign ${esc(r.name)} to"><option value="">Assign to…</option>${staff.filter((x) => canGive(x.name) && KEY_ROLES.includes(x.role)).map((x) => `<option>${esc(x.name)}</option>`).join("")}</select></div>`).join("")}</div>` : ""}
    <div class="card"><ul class="st-tree">${roots.map((s) => person(s, 0)).join("") || `<li class="muted">No staff yet.</li>`}</ul></div>
    ${isAdmin && log.length ? `<details class="card"><summary>Recent staff changes (${log.length})</summary><ul>${[...log].reverse().map((e) => `<li>${esc(e.name)}: ${ROLE[e.role]}${e.manager ? `, reports to ${esc(e.manager)}` : ""} <span class="muted">· ${esc(e.by)}, ${esc(new Date(e.at).toLocaleString("en-GB"))}</span></li>`).join("")}</ul></details>` : ""}`;

  const again = () => staffPage({ app, api, residents: residents, fail, toast });
  app.querySelectorAll("[data-move]").forEach((sel) => (sel.onchange = async () => {
    if (!sel.value) return;
    const r = residents.find((x) => x.id === sel.dataset.move), reason = prompt(`Why is ${r.name} moving to ${sel.value}? (optional)`) ?? null;
    if (reason === null) { sel.value = ""; return; }
    try { await post("/api/assign", { id: r.id, worker: sel.value, reason }); r.worker = sel.value; toast(`${r.name} now with ${sel.value}`); again(); } catch (e) { sel.value = ""; fail(e); }
  }));
  app.querySelectorAll("[data-edit]").forEach((b) => (b.onclick = () => {
    const s = staff.find((x) => x.name === b.dataset.edit) ?? { name: "", role: "worker", manager: "" }, f = app.querySelector(".st-form");
    f.hidden = false;
    f.innerHTML = `<form><h2>${s.name ? `Edit ${esc(s.name)}` : "Add staff"}</h2>
      <div class="grid"><div><label for="st-n">Name</label><input id="st-n" required value="${esc(s.name)}"${s.name ? " readonly" : ""}></div>
      <div><label for="st-r">Role</label><select id="st-r">${Object.entries(ROLE).map(([k, l]) => `<option value="${k}"${k === s.role ? " selected" : ""}>${l}</option>`).join("")}</select></div>
      <div><label for="st-o">Organisation (managing agents only)</label><input id="st-o" value="${esc(s.org ?? "")}" placeholder="As named on the properties"></div>
      <div><label for="st-m">Reports to</label><select id="st-m"><option value="">Nobody (top layer)</option>${staff.filter((x) => x.name !== s.name && ["manager", "admin"].includes(x.role)).map((x) => `<option${x.name === s.manager ? " selected" : ""}>${esc(x.name)}</option>`).join("")}</select></div></div>
      <fieldset class="grid"><legend>Sign-in</legend><div class="muted" style="grid-column:1/-1">Give a username and a temporary password (at least 10 characters) and tell them it in person. They must choose their own when they first sign in. Leave the password empty to keep their sign-in as it is.</div>
        <div><label for="st-u">Username</label><input id="st-u" autocomplete="off" autocapitalize="none" value="${esc(accounts[s.name]?.username ?? "")}"></div>
        <div><label for="st-p">Temporary password</label><input id="st-p" type="text" autocomplete="new-password" spellcheck="false"></div></fieldset>
      <div class="row"><button class="btn">Save</button><button type="button" class="btn ghost" data-x>Cancel</button></div></form>`;
    f.querySelector("[data-x]").onclick = () => (f.hidden = true);
    f.querySelector("form").onsubmit = async (e) => {
      e.preventDefault();
      const name = f.querySelector("#st-n").value, password = f.querySelector("#st-p").value;
      try {
        await post("/api/staff", { name, role: f.querySelector("#st-r").value, manager: f.querySelector("#st-m").value, org: f.querySelector("#st-o").value });
        if (password) await post("/api/account", { name, username: f.querySelector("#st-u").value, password });
        toast(password ? "Saved. They must change the password when they sign in." : "Saved"); again();
      } catch (err) { fail(err); }
    };
    f.querySelector("input,select").focus();
  }));
}
