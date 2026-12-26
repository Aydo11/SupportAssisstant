// Import from RoomMatch (#/import/roommatch): a residents export, RMS support logs and documents in one go.
// Check shows what would happen (nothing saved); Import saves it. The server reads and checks everything again (roommatch.js, server.js).
import { csvCell } from "/importview.js";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const plural = (n, w, many = `${w}s`) => `${n.toLocaleString("en-GB")} ${n === 1 ? w : many}`;
const nice = (d) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "");
const STATUS = { new: ["GREEN", "New account"], existing: ["soft", "Already on Pathway"], problem: ["RED", "Problem"] };
const FOLDER = { needs: "Needs assessment", risk: "Risk assessment", plan: "Support plan", review: "Review", note: "Session notes", licence: "Licence", hb: "HB claim", proof: "Proofs" };
export const WARNING = "Fictional test data only until the data protection check (DPIA) is signed off. Do not upload real tenant records.";
export const canRoomMatch = (role) => ["admin", "manager", "auditor"].includes(role); // the server checks the same

// A drop box (the .drop style from the Files page): click or press Enter to choose, or drag files onto it. The chosen names show inside.
export const drop = (id, title, kinds, hint, accept, many) => `<label class="drop rm-drop" for="${id}"><input type="file" id="${id}" accept="${accept}"${many ? " multiple" : ""} aria-describedby="${id}-hint ${id}-got">
  <span><b>${title}</b><br><span class="muted">${kinds}</span><br><span class="rm-pick">Choose ${many ? "files" : "a file"} or drop ${many ? "them" : "it"} here</span>
  <span class="muted rm-hint" id="${id}-hint">${hint}</span><span class="rm-got" id="${id}-got" aria-live="polite">Nothing chosen yet</span></span></label>`;
const readB64 = (f) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] ?? ""); r.onerror = no; r.readAsDataURL(f); });

export async function roommatchPage({ app, api, icon, user }) {
  const head = `<div class="rpt-head"><div><p class="rpt-k"><a href="#/residents">Residents</a></p><h1>Import from RoomMatch</h1></div></div>`;
  if (!canRoomMatch(user().role)) return (app.innerHTML = `<div class="rpt rpt-im">${head}<div class="card empty"><div class="muted">Only an admin, a manager or an auditor can import from RoomMatch.</div></div></div>`);
  const dpia = !!(await api("/api/settings").catch(() => ({}))).dpiaSignedOff;
  app.innerHTML = `<div class="rpt rpt-im">${head}
    ${dpia ? `<div class="card"><b>The data protection check (DPIA) is recorded as signed off.</b> <span class="muted">An admin can change this in Settings.</span></div>`
      : `<div class="alert" role="note"><b>${esc(WARNING)}</b> Nothing imported here is sent to the AI.</div>`}
    <div class="card"><h2>1. Pick the files</h2>
      <p class="muted">Any mix of the three. Nothing is saved until you press Import, and nothing already on Pathway is changed or deleted. Importing the same files again skips what is already there.</p>
      <div class="rm-drops">
      ${drop("rm-res", "Residents export", ".xlsx or .csv", "Name, property, move-in date, date of birth (or age) and key worker. A Tenant ID column helps match the notes.", ".xlsx,.csv", false)}
      ${drop("rm-logs", "RMS support logs", "one or more .csv files", "Support Date, Support Type, Mode, Duration, Follow-Up Date, Attachments, Created By, Created On and Full Details, plus the tenant's name or ID if the log covers more than one person.", ".csv", true)}
      ${drop("rm-docs", "Documents", "PDFs, pictures, or a .zip with one folder per resident", "The folder (or file) name says whose it is. SD-9 or risk goes to Risk assessment, licence to Licence, and so on.", ".zip,.pdf,.png,.jpg,.jpeg,.webp", true)}
      </div>
      <div class="alert" role="alert" id="rm-err" hidden></div>
      <div class="actions"><button type="button" class="btn" id="rm-check">Check the files</button></div></div>
    <div id="rm-plan"></div><div id="rm-done"></div><div class="sr" aria-live="polite" id="rm-say"></div></div>`;
  const $ = (s) => app.querySelector(s), say = (t) => ($("#rm-say").textContent = t);
  const oops = (e, where = "#rm-err") => { const a = $(where); a.hidden = false; a.textContent = e.message; a.focus?.(); };
  const show = (sel, html) => { $(sel).innerHTML = html; const h = $(`${sel} h2`); if (h) { h.tabIndex = -1; h.focus(); } };
  let files = null, assign = {}, logFor = {}, plan = null;

  const body = (op) => ({ op, residents: files.res, logs: files.logs.map((f) => ({ ...f, for: logFor[f.name] ?? "" })), docs: files.docs, assign });
  const pick = async () => {
    const one = $("#rm-res").files[0], too = [...$("#rm-logs").files, ...$("#rm-docs").files, ...(one ? [one] : [])].reduce((a, f) => a + f.size, 0);
    if (too > 30 * 1024 * 1024) throw new Error("These files are over 30 MB together. Import them in smaller batches.");
    const all = async (list) => Promise.all([...list].map(async (f) => ({ name: f.name, data: await readB64(f) })));
    files = { res: one ? { name: one.name, data: await readB64(one) } : null, logs: await all($("#rm-logs").files), docs: await all($("#rm-docs").files) };
    if (!files.res && !files.logs.length && !files.docs.length) throw new Error("Pick at least one file.");
  };
  const shown = (input) => { const l = [...input.files]; $(`#${input.id}-got`).textContent = l.length ? `Chosen: ${l.map((f) => f.name).join(", ")}` : "Nothing chosen yet"; input.closest(".drop").classList.toggle("has", l.length > 0); };
  ["#rm-res", "#rm-logs", "#rm-docs"].forEach((s) => {
    const input = $(s), box = input.closest(".drop");
    input.onchange = () => { shown(input); files = null; assign = {}; logFor = {}; $("#rm-plan").innerHTML = $("#rm-done").innerHTML = ""; };
    box.ondragover = (e) => { e.preventDefault(); box.classList.add("over"); };
    box.ondragleave = () => box.classList.remove("over");
    box.ondrop = (e) => { e.preventDefault(); box.classList.remove("over"); const dt = new DataTransfer(); [...e.dataTransfer.files].slice(0, input.multiple ? 50 : 1).forEach((f) => dt.items.add(f)); input.files = dt.files; input.onchange(); };
  });
  $("#rm-check").onclick = async () => {
    $("#rm-err").hidden = true;
    const b = $("#rm-check"); b.disabled = true; say("Checking the files");
    try { if (!files) await pick(); await check(); } catch (e) { oops(e); } finally { b.disabled = false; }
  };

  async function check() {
    plan = await api("/api/roommatch", body("check"));
    const c = plan.counts;
    const opts = (sel) => `<option value="">Choose a resident</option>${plan.choices.map((p) => `<option value="${esc(p.key)}"${sel === p.key ? " selected" : ""}>${esc(p.label)}</option>`).join("")}`;
    const stat = (n, label) => `<div><dt>${label}</dt><dd><b>${n.toLocaleString("en-GB")}</b></dd></div>`;
    const notesCell = (r) => (r.notes ? `${plural(r.notes, "note")}<br><span class="muted">${esc(nice(r.from))} to ${esc(nice(r.to))}</span>${r.late ? `<br><span class="pill AMBER">${plural(r.late, "written 2+ days late", "written 2+ days late")}</span>` : ""}` : `<span class="muted">None</span>`);
    const docsCell = (r) => (r.docs ? `${plural(r.docs, "document")}<br><span class="muted">${r.folders.map(([f, n]) => `${esc(FOLDER[f] ?? f)} ${n}`).join(", ")}</span>` : `<span class="muted">None</span>`);
    // Logs with no tenant column: say whose they are once for the whole file.
    const orphanFiles = [...new Set(plan.unplaced.filter((x) => x.kind === "note" && x.whoText === "No resident given").map((x) => x.file))];
    show("#rm-plan", `<div class="card"><h2>2. Check before saving</h2>
      <p class="muted">Nothing is saved yet. Notes and documents marked with a problem are left out; the rest are imported.</p>
      ${plan.errors.length ? `<div class="alert" role="alert">${plan.errors.map(esc).join("<br>")}</div>` : ""}
      <dl class="rm-counts">${stat(c.residents, "Residents")}${stat(c.newAccounts, "New accounts")}${stat(c.existing, "Already on Pathway")}${stat(c.notes, "Notes to import")}${stat(c.docs, "Documents to file")}${stat(c.skipped, "Left out")}${stat(c.unplaced, "Unplaced")}${stat(c.already ?? 0, "Already on file")}${stat(c.problems, "Problems")}</dl>
      <div class="scroll"><table class="tbl im-tbl"><caption class="sr">One row per resident</caption><thead><tr><th scope="col">Resident</th><th scope="col">Account</th><th scope="col">Past notes</th><th scope="col">Documents</th></tr></thead><tbody>
      ${plan.rows.map((r) => `<tr><td><b>${esc(r.label)}</b></td><td data-label="Account"><span class="pill ${STATUS[r.status][0]}">${STATUS[r.status][1]}</span></td><td data-label="Past notes">${notesCell(r)}</td><td data-label="Documents">${docsCell(r)}</td></tr>
        ${r.problems.length ? `<tr class="rm-probs"><td colspan="4"><b class="warn-text">${r.problems.length === r.already ? `Already on file for ${esc(r.name)}, so left out` : `${plural(r.problems.length, "line")} left out or to check for ${esc(r.name)}`}:</b><ul class="plain">${r.problems.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></td></tr>` : ""}`).join("") || `<tr><td colspan="4" class="muted">No residents found in these files.</td></tr>`}</tbody></table></div></div>
    ${plan.unplaced.length ? `<div class="card"><h2>Unplaced (${plan.unplaced.length})</h2><p class="muted">Pathway could not tell whose these are. Choose a resident for each, then check again, or leave them out.</p>
      ${orphanFiles.map((f, i) => `<label for="rm-for${i}">Whose is the whole log ${esc(f)}?</label><select id="rm-for${i}" data-for="${esc(f)}">${opts(logFor[f])}</select>`).join("")}
      <div class="scroll"><table class="tbl im-tbl"><thead><tr><th scope="col">Item</th><th scope="col">What it says</th><th scope="col">Resident</th></tr></thead><tbody>
      ${plan.unplaced.map((x, i) => `<tr><td><b>${x.kind === "note" ? "Note" : "Document"}:</b> ${esc(x.label)}${x.why ? `<br><span class="warn-text">${esc(x.why)}</span>` : ""}</td><td>${esc(x.whoText)}${x.kind === "note" ? `<br><span class="muted">${esc(x.rms.supportDate)} · ${esc(x.rms.supportType)}</span>` : ""}</td>
        <td><label class="sr" for="rm-a${i}">Resident for ${esc(x.label)}</label><select id="rm-a${i}" data-key="${esc(x.key)}">${opts(assign[x.key])}</select></td></tr>`).join("")}</tbody></table></div>
      <div class="actions"><button type="button" class="btn ghost" id="rm-again">Check again</button></div></div>` : ""}
    <div class="card"><div class="alert" role="alert" id="rm-err2" hidden></div><div class="actions"><button type="button" class="btn" id="rm-run"${c.notes + c.docs + c.newAccounts ? "" : " disabled"}>${c.notes + c.docs + c.newAccounts ? `Import ${[c.newAccounts && plural(c.newAccounts, "new account"), plural(c.notes, "note"), plural(c.docs, "document")].filter(Boolean).join(", ")}` : "Nothing to import"}</button></div></div>`);
    app.querySelectorAll("[data-key]").forEach((s) => (s.onchange = () => { assign[s.dataset.key] = s.value; say("Choice kept. Press Check again to see the change."); }));
    app.querySelectorAll("[data-for]").forEach((s) => (s.onchange = () => { logFor[s.dataset.for] = s.value; say("Choice kept. Press Check again to see the change."); }));
    $("#rm-again")?.addEventListener("click", () => check().catch((e) => oops(e)));
    $("#rm-run").onclick = () => run().catch((e) => oops(e, "#rm-err2"));
  }

  async function run() {
    const btn = $("#rm-run");
    btn.disabled = true; btn.textContent = "Importing…";
    let done;
    try { done = await api("/api/roommatch", body("run")); } catch (e) { btn.disabled = false; btn.textContent = "Try again"; throw e; }
    const n = done.counts, skipped = done.results.filter((r) => r.outcome === "skipped");
    $("#rm-plan").innerHTML = "";
    ["#rm-res", "#rm-logs", "#rm-docs"].forEach((s) => { $(s).value = ""; shown($(s)); });
    files = null;
    show("#rm-done", `<div class="card"><h2>Done</h2>
      <p><b>${n.added} added, ${n.skipped} left out.</b> The notes are marked Imported from RoomMatch and kept exactly as they were. This import is in the access log with your name and the time.</p>
      ${skipped.length ? `<details${skipped.length <= 10 ? " open" : ""}><summary>Why ${plural(skipped.length, "item was", "items were")} left out</summary><ul>${skipped.slice(0, 500).map((r) => `<li>${r.resident ? `${esc(r.resident)}: ` : ""}${esc(r.item)}: ${esc(r.why)}</li>`).join("")}</ul></details>` : ""}
      <div class="scroll"><table class="tbl"><thead><tr><th scope="col">Resident</th><th scope="col">Imported</th><th scope="col">Forms</th></tr></thead><tbody>
      ${done.residents.map((r) => `<tr><th scope="row"><a href="#/residents/${encodeURIComponent(r.id)}">${esc(r.name)}</a></th><td>${plural(r.notes, "note")}, ${plural(r.files, "document")}${r.notes ? `<br><a href="#/residents/${encodeURIComponent(r.id)}">Confirm the next steps from the last note</a>` : ""}</td>
        <td>${r.forms ? (done.dpia ? `<button type="button" class="btn ghost sm" data-read="${esc(r.id)}">Read forms with AI</button>` : `<span class="muted">Reading forms with AI is off until the data protection check (DPIA) is signed off.</span>`) : `<span class="muted">No forms to read</span>`}</td></tr>`).join("")}</tbody></table></div>
      <div class="alert" role="alert" id="rm-err3" hidden></div>
      <div class="actions"><button type="button" class="btn ghost" id="rm-csv">Download the report (CSV)</button><a class="btn" href="#/residents">Back to Residents</a></div></div>`);
    app.querySelectorAll("[data-read]").forEach((b) => (b.onclick = async () => {
      b.disabled = true; b.textContent = "Reading…";
      try { await api("/api/roommatch", { op: "readforms", rid: b.dataset.read }); b.outerHTML = `<a href="#/residents/${encodeURIComponent(b.dataset.read)}/files">Read: check and confirm on their file</a>`; }
      catch (e) { b.disabled = false; b.textContent = "Read forms with AI"; oops(e, "#rm-err3"); }
    }));
    $("#rm-csv").onclick = () => {
      const csv = [["Resident", "Item", "Result", "Why"], ...done.results.map((r) => [r.resident, r.item, r.outcome, r.why])].map((r) => r.map(csvCell).join(",")).join("\r\n");
      const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv" })), download: `roommatch-import-${done.at.slice(0, 10)}.csv` });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
  }
}

// Settings (admins): the link, and the DPIA record. Turning it on lets imported records go to the AI and unlocks "Read forms with AI".
export async function roommatchSettings(el, { api, toast, user }) {
  if (user().role !== "admin") return;
  const on = !!(await api("/api/settings").catch(() => ({}))).dpiaSignedOff;
  el.innerHTML = `<div class="card"><h2>Import from RoomMatch</h2><p><a href="#/import/roommatch">Import residents, past notes and documents from RoomMatch</a></p>
    <label class="check"><input type="checkbox" id="rm-dpia"${on ? " checked" : ""} aria-describedby="rm-dpia-hint"><span>The data protection check (DPIA) for RoomMatch data is signed off</span></label>
    <div class="muted" id="rm-dpia-hint">Leave this off until the Data Protection Impact Assessment is signed off. While it is off, the import screen says to use fictional test data only, and nothing imported is sent to the AI. Every change is kept with your name and the time.</div></div>`;
  el.querySelector("#rm-dpia").onchange = async (e) => {
    try { await api("/api/settings", { dpiaSignedOff: e.target.checked }); toast(e.target.checked ? "Recorded: data protection check (DPIA) signed off" : "Recorded: data protection check (DPIA) not signed off"); }
    catch (err) { e.target.checked = !e.target.checked; toast(err.message); }
  };
}
