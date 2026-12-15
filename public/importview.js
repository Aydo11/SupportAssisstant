// Import from a spreadsheet (#/import/<properties|residents|staff>): pick a file, match its columns, check every row, then import.
// The server reads and checks everything again on each step (sheetimport.js, server.js); this only shapes the screens.
import { roommatchPage, drop } from "/roommatchview.js";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const plural = (n, w) => `${n.toLocaleString("en-GB")} ${w}${n === 1 ? "" : "s"}`;
const KINDS = {
  properties: { what: "properties", back: ["#/dashboard", "Dashboard"], cols: "address, postcode, number of rooms and provider (RSL)" },
  residents: { what: "residents", back: ["#/residents", "Residents"], cols: "name, property, room, move-in date, date of birth (or age), key worker and provider" },
  staff: { what: "staff", back: ["#/staff", "Staff"], cols: "name, role, username or work email, and team or manager" },
};
const STATUS = { new: ["GREEN", "New"], existing: ["soft", "Already there"], problem: ["RED", "Problem"] };
const SHOW_MAX = 500;
export const canImport = (role, kind) => role === "admin" || (kind === "residents" && ["manager", "auditor"].includes(role)); // the server checks the same

// A cell for the downloaded report: quoted, and never something a spreadsheet would run as a formula.
export const excelDay = (n, date1904) => new Date(Date.UTC(date1904 ? 1904 : 1899, date1904 ? 0 : 11, date1904 ? 1 : 30) + n * 864e5).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
export const csvCell = (v) => `"${String(v ?? "").replace(/^([=+\-@\t\r])/, "'$1").replace(/"/g, '""')}"`;

export async function importPage({ app, api, icon, user }, kind) {
  if (kind === "roommatch") return roommatchPage({ app, api, icon, user });
  const k = KINDS[kind];
  if (!k) return (location.hash = "#/residents");
  // The approved mockup's page head: the way back in the small line over the title.
  const head = `<div class="rpt-head"><div><p class="rpt-k"><a href="${k.back[0]}">${k.back[1]}</a> · Import · nothing is saved until you press Import</p><h1>Import ${k.what} from a spreadsheet</h1></div></div>`;
  if (!canImport(user().role, kind)) return (app.innerHTML = `<div class="rpt">${head}<div class="card empty"><div class="muted">Only an admin can import ${k.what}.</div></div></div>`);
  app.innerHTML = `<div class="rpt rpt-im">${head}
    ${kind === "residents" ? `<div class="alert">Fictional residents only. Do not import real tenant details until the data protection check (DPIA) is signed off.</div>` : ""}
    ${kind === "residents" ? `<div class="card"><p><b>Moving from RoomMatch?</b> <a href="#/import/roommatch">Import from RoomMatch</a> brings in residents, their past support notes and their documents together.</p></div>` : ""}
    <div class="card"><h2>1. Pick the file</h2>
      <p class="muted">An Excel workbook (.xlsx) or a .csv file, up to 5 MB and 2,000 rows, with headings in the first row. Pathway looks for: ${k.cols}.
      It never runs formulas or macros${kind === "staff" ? ", and never imports passwords: each new person with a username gets a one-time password and chooses their own when they first sign in" : ""}. Nothing is saved until you press Import.</p>
      <div class="rm-drops one">${drop("im-file", "Spreadsheet file", ".xlsx or .csv", `Headings in the first row: ${k.cols}.`, ".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv", false)}</div>
      <div class="alert" role="alert" id="im-err" hidden></div></div>
    <div id="im-map"></div><div id="im-check"></div><div id="im-done"></div><div class="sr" aria-live="polite" id="im-say"></div></div>`;
  const $ = (s) => app.querySelector(s), say = (t) => ($("#im-say").textContent = t);
  let file = null, read = null, mapping = [], checked = null;
  const post = (op, extra = {}) => api("/api/import", { op, kind, name: file.name, data: file.data, sheet: read?.sheet, mapping, ...extra });
  const oops = (e, where = "#im-err") => { const a = $(where); a.hidden = false; a.textContent = e.message; a.focus?.(); };
  const show = (sel, html) => { $(sel).innerHTML = html; const h = $(`${sel} h2`); if (h) { h.tabIndex = -1; h.focus(); } };
  const clearFrom = (...sels) => sels.forEach((s) => ($(s).innerHTML = ""));

  { // the drop box: click to choose, or drag a file onto it (same box as Import from RoomMatch)
    const input = $("#im-file"), box = input.closest(".drop");
    box.ondragover = (e) => { e.preventDefault(); box.classList.add("over"); };
    box.ondragleave = () => box.classList.remove("over");
    box.ondrop = (e) => { e.preventDefault(); box.classList.remove("over"); const dt = new DataTransfer(); const f0 = e.dataTransfer.files[0]; if (!f0) return; dt.items.add(f0); input.files = dt.files; input.dispatchEvent(new Event("change")); };
  }
  $("#im-file").onchange = async (e) => {
    const f = e.target.files[0];
    $("#im-file-got").textContent = f ? `Chosen: ${f.name}` : "Nothing chosen yet"; $("#im-file").closest(".drop").classList.toggle("has", !!f);
    $("#im-err").hidden = true; clearFrom("#im-map", "#im-check", "#im-done");
    if (!f) return;
    if (!/\.(xlsx|csv)$/i.test(f.name)) return oops(new Error(/\.xlsm$/i.test(f.name) ? "This file has macros (.xlsm). Pathway does not take files with macros. Save it as .xlsx or .csv." : /\.xls$/i.test(f.name) ? "This is an old Excel file (.xls). Open it in Excel and save it as .xlsx or .csv." : "Pathway takes .xlsx or .csv files."));
    if (f.size > 5 * 1024 * 1024) return oops(new Error("This file is over 5 MB. Split it into smaller files."));
    const data = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] ?? ""); r.onerror = no; r.readAsDataURL(f); });
    file = { name: f.name, data };
    read = null;
    say("Reading the file");
    try { await readStep(); } catch (err) { oops(err); }
  };

  async function readStep(sheet) {
    read = await api("/api/import", { op: "read", kind, name: file.name, data: file.data, sheet });
    mapping = [...read.mapping];
    // Excel keeps dates as day numbers: shown as dates where the column is matched to a date field.
    const exampleList = (i) => read.examples[i].map((x) => (["moveIn", "dob"].includes(mapping[i]) && /^\d{4,5}$/.test(x) ? `${esc(excelDay(+x, read.date1904))} <span class="sr">(Excel date ${esc(x)})</span>` : esc(x))).join("<br>") || "–";
    const opt = (i) => `<option value="">Don't import</option>${read.fields.map((f) => `<option value="${f.key}"${mapping[i] === f.key ? " selected" : ""}>${esc(f.label)}${f.required ? " (needed)" : ""}</option>`).join("")}`;
    show("#im-map", `<div class="card"><h2>2. Match your columns</h2>
      <p class="muted">${plural(read.rows, "row")} found${read.sheet ? ` on the sheet ${esc(read.sheet)}` : ""}. Check that each of your columns goes to the right Pathway field, or choose Don't import. Pathway remembers your choices for next time.</p>
      ${read.sheets.length > 1 ? `<label for="im-sheet">Sheet</label><select id="im-sheet">${read.sheets.map((s) => `<option${s === read.sheet ? " selected" : ""}>${esc(s)}</option>`).join("")}</select>` : ""}
      ${read.aiNote ? `<div class="muted">${esc(read.aiNote)}</div>` : ""}
      <div class="scroll"><table class="tbl im-tbl"><thead><tr><th scope="col">Your column</th><th scope="col">Examples</th><th scope="col">Pathway field</th></tr></thead><tbody>
      ${read.headings.map((h, i) => `<tr><th scope="row">${esc(h)}</th><td class="muted" data-label="Examples" id="im-ex${i}">${exampleList(i)}</td>
        <td data-label="Pathway field"><label class="sr" for="im-m${i}">Pathway field for ${esc(h)}</label><select id="im-m${i}" data-col="${i}">${opt(i)}</select>
        ${read.suggested.includes(i) ? `<div class="pill AMBER">Suggested by the assistant: please check</div>` : ""}</td></tr>`).join("")}</tbody></table></div>
      <div id="im-missing" class="muted"></div><div class="alert" role="alert" id="im-err2" hidden></div>
      <div class="actions"><button type="button" class="btn" id="im-go">Check the rows</button></div></div>`);
    const missing = () => {
      const need = read.fields.filter((f) => f.required && !mapping.includes(f.key)).map((f) => f.label);
      $("#im-missing").textContent = need.length ? `Not matched yet: ${need.join(", ")}. Rows will show as Problem until a column is matched to these.` : "";
    };
    missing();
    $("#im-sheet")?.addEventListener("change", (e) => readStep(e.target.value).catch((err) => oops(err)));
    app.querySelectorAll("[data-col]").forEach((s) => (s.onchange = () => {
      const i = +s.dataset.col;
      // One column per field: picking a field already used frees the other column.
      if (s.value) mapping.forEach((m, j) => { if (j !== i && m === s.value) { mapping[j] = ""; $(`#im-m${j}`).value = ""; say(`${read.headings[j]} is now Don't import.`); } });
      mapping[i] = s.value;
      $(`#im-ex${i}`).innerHTML = exampleList(i);
      clearFrom("#im-check", "#im-done");
      missing();
    }));
    $("#im-go").onclick = () => checkStep().catch((err) => oops(err, "#im-err2"));
  }

  async function checkStep() {
    $("#im-go").disabled = true;
    try { checked = await post("check"); } finally { $("#im-go").disabled = false; }
    clearFrom("#im-done");
    const c = checked.counts, total = checked.rows.length;
    const chip = (f, label, n, tone) => `<button type="button" class="pill ${tone}" data-f="${f}" aria-pressed="${f === "" ? "true" : "false"}">${label} ${n.toLocaleString("en-GB")}</button>`;
    show("#im-check", `<div class="card"><h2>3. Check before saving</h2>
      <p class="muted">Nothing is saved yet. Rows marked Problem are left out. Fix them in your file and import it again, or add them one at a time.</p>
      <div class="chips" role="group" aria-label="Show rows">${chip("", "All", total, "soft")}${chip("new", "New", c.new, "GREEN")}${chip("existing", "Already there", c.existing, "soft")}${chip("problem", "Problem", c.problem, "RED")}</div>
      ${c.existing ? `<fieldset class="im-up"><legend>${plural(c.existing, "row")} already in Pathway</legend>
        <label><input type="radio" name="im-up" value="" checked> Leave them as they are (skip)</label>
        <label><input type="radio" name="im-up" value="1"> Update them from this file</label></fieldset>` : ""}
      <div class="scroll"><table class="tbl im-tbl"><thead><tr><th scope="col">Row</th><th scope="col">${kind === "properties" ? "Property" : "Name"}</th><th scope="col">Status</th><th scope="col">Why</th></tr></thead><tbody id="im-rows"></tbody></table></div>
      <div class="muted" id="im-more"></div><div class="alert" role="alert" id="im-err3" hidden></div>
      <div class="actions"><button type="button" class="btn" id="im-run"></button></div></div>`);
    const why = (r) => (r.status === "problem" ? r.reasons.map(esc).join("<br>") : r.status === "existing" ? `Matches ${esc(r.match)}. ${r.change ? `Would change: ${esc(r.change)}.` : "Nothing new to change."}` : (r.warnings ?? []).map((w) => `<span class="warn-text">${esc(w)}</span>`).join("<br>"));
    const rowsFor = (f) => checked.rows.filter((r) => !f || r.status === f);
    const draw = (f) => {
      const list = rowsFor(f);
      $("#im-rows").innerHTML = list.slice(0, SHOW_MAX).map((r) => `<tr><td data-label="Row">${r.row}</td><td><b>${esc(r.label || "–")}</b></td><td><span class="pill ${STATUS[r.status][0]}">${STATUS[r.status][1]}</span></td><td>${why(r)}</td></tr>`).join("") || `<tr><td colspan="4" class="muted">No rows here.</td></tr>`;
      $("#im-more").textContent = list.length > SHOW_MAX ? `Showing the first ${SHOW_MAX} of ${list.length.toLocaleString("en-GB")}.` : "";
    };
    const count = () => c.new + (app.querySelector("[name=im-up]:checked")?.value ? checked.rows.filter((r) => r.status === "existing" && r.change).length : 0);
    const label = () => { const n = count(); $("#im-run").textContent = n ? `Import ${plural(n, "row")}` : "Nothing to import"; $("#im-run").disabled = !n; };
    draw("");
    label();
    app.querySelectorAll("[data-f]").forEach((b) => (b.onclick = () => {
      app.querySelectorAll("[data-f]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      draw(b.dataset.f);
      say(`Showing ${plural(rowsFor(b.dataset.f).length, "row")}.`);
    }));
    app.querySelectorAll("[name=im-up]").forEach((x) => (x.onchange = label));
    $("#im-run").onclick = () => runStep().catch((err) => oops(err, "#im-err3"));
  }

  async function runStep() {
    const btn = $("#im-run");
    btn.disabled = true; btn.textContent = "Importing…";
    let done;
    try { done = await post("run", { update: !!app.querySelector("[name=im-up]:checked")?.value }); } catch (e) { btn.disabled = false; btn.textContent = "Try again"; throw e; }
    const { counts: n, results, temps } = done, skipped = results.filter((r) => r.outcome === "skipped");
    clearFrom("#im-map", "#im-check");
    $("#im-file").value = ""; $("#im-file-got").textContent = "Nothing chosen yet"; $("#im-file").closest(".drop").classList.remove("has");
    show("#im-done", `<div class="card"><h2>Done</h2>
      <p><b>${n.added} added, ${n.updated} updated, ${n.skipped} skipped.</b> This import is logged with your name and the time.</p>
      ${skipped.length ? `<details${skipped.length <= 10 ? " open" : ""}><summary>Why ${skipped.length === 1 ? "1 row was" : `${skipped.length} rows were`} skipped</summary><ul>${skipped.slice(0, SHOW_MAX).map((r) => `<li>Row ${r.row}${r.name ? `, ${esc(r.name)}` : ""}: ${esc(r.why)}</li>`).join("")}</ul></details>` : ""}
      ${temps.length ? `<div class="card warn"><b>New sign-ins: ${temps.length === 1 ? "1 person" : `${temps.length} people`}</b><p>Give each person their temporary password in person. It is shown only now and is not in the download. They choose their own password when they first sign in.</p>
        <div class="scroll"><table class="tbl"><thead><tr><th scope="col">Name</th><th scope="col">Username</th><th scope="col">Temporary password</th></tr></thead><tbody>${temps.map((t) => `<tr><td>${esc(t.name)}</td><td>${esc(t.username)}</td><td><code>${esc(t.temp)}</code></td></tr>`).join("")}</tbody></table></div></div>` : ""}
      <div class="actions"><button type="button" class="btn ghost" id="im-csv">Download the report (CSV)</button><a class="btn" href="${k.back[0]}">Back to ${k.back[1]}</a></div></div>`);
    $("#im-csv").onclick = () => {
      const csv = [["Row", "Name", "Result", "Why"], ...results.map((r) => [r.row, r.name, r.outcome, r.why])].map((r) => r.map(csvCell).join(",")).join("\r\n");
      const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv" })), download: `import-${kind}-report.csv` });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
  }
}
