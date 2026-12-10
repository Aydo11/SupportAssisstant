// Settings → Form codes (admins): each provider's own form codes, mapped to the standard types the app thinks in.
// Rename a code, add one, or add a provider. No code changes needed: the server checks and keeps each save with who and when.
import { TYPES, formSets, useFormSets } from "/formtypes.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const typeSelect = (v, label) => `<select data-k="type" aria-label="${esc(label)}">${Object.entries(TYPES).map(([k, l]) => `<option value="${k}"${k === v ? " selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
const row = (f) => `<tr><td><input data-k="code" value="${esc(f.code)}" maxlength="20" aria-label="Code"></td><td>${typeSelect(f.type ?? "proof", `What ${f.code || "this form"} is`)}</td>
  <td><input data-k="title" value="${esc(f.title)}" maxlength="60" aria-label="Title on the form"></td><td><label class="check inline"><input type="checkbox" data-k="guess"${f.guess ? " checked" : ""}><span>Guess</span></label></td></tr>`;

export function formCodesCard(el, { api, toast, user }) {
  if (user().role !== "admin") return;
  const draw = () => {
    const { sets, defaultSet } = formSets();
    el.innerHTML = `<details class="card"><summary><h2>Form codes</h2></summary>
      <div class="muted">Each provider names its forms its own way. Map each code to what the form is; the app checks forms by what they are, and shows the code next to it, e.g. "Risk assessment (WR-4)". Rows marked Guess have not been checked against the provider's real forms yet: check them and untick. Leave a code empty to remove it.</div>
      <form id="fc-form" class="stack">
        <div><label for="fc-default">Used when a property doesn't say</label><select id="fc-default">${Object.entries(sets).map(([id, s]) => `<option value="${esc(id)}"${id === defaultSet ? " selected" : ""}>${esc(s.name)}</option>`).join("")}</select></div>
        ${Object.entries(sets).map(([id, s]) => `<fieldset class="fc-set" data-set="${esc(id)}"><legend class="label">Provider</legend><input data-k="name" value="${esc(s.name)}" maxlength="60" aria-label="Provider name">
          <div class="scroll"><table class="tbl fc-tbl"><tr><th>Code</th><th>What it is</th><th>Title on the form</th><th></th></tr>${[...s.forms, { code: "", type: "proof", title: "" }].map(row).join("")}</table></div></fieldset>`).join("")}
        <div><label for="fc-new">Add a provider</label><input id="fc-new" maxlength="60" placeholder="e.g. Harbour Housing"></div>
        <div class="actions"><button class="btn">Save form codes</button></div></form></details>`;
    el.querySelector("details").open = !!el.dataset.open;
    el.querySelector("details").ontoggle = (e) => (el.dataset.open = e.target.open ? "1" : "");
    el.querySelector("#fc-form").onsubmit = async (e) => {
      e.preventDefault();
      const out = {};
      for (const fs of el.querySelectorAll("fieldset")) out[fs.dataset.set] = { name: fs.querySelector("[data-k=name]").value, forms: [...fs.querySelectorAll("tr")].slice(1).map((tr) => ({ code: tr.querySelector("[data-k=code]").value, type: tr.querySelector("[data-k=type]").value, title: tr.querySelector("[data-k=title]").value, guess: tr.querySelector("[data-k=guess]").checked })) };
      const added = el.querySelector("#fc-new").value.trim();
      if (added) out[added.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) || "provider"] = { name: added, forms: [] };
      el.querySelector(".alert")?.remove();
      try { useFormSets(await api("/api/form-sets", { sets: out, defaultSet: el.querySelector("#fc-default").value })); toast("Form codes saved"); draw(); }
      catch (err) { el.querySelector("form").insertAdjacentHTML("afterbegin", `<div class="alert" role="alert">${esc(err.message)}</div>`); }
    };
  };
  draw();
}
