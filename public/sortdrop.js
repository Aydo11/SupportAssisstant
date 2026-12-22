// Files page: drop any files, the AI suggests whose each one is, its folder and a tidy name; the worker checks, then files them.
import { readFile } from "/files.js";
import { post } from "/aiui.js";
import { icon, user } from "/shell.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
import { FOLDERS, folderName, fileType, DOCX } from "/filemeta.js";
const TYPES = ["application/pdf", "image/png", "image/jpeg", "image/webp", DOCX];

export function sortDrop(el, residents, done) {
  let rows = []; // { f, data, s, state }
  const draw = () => {
    el.innerHTML = `<section class="card sort-drop">
      <label class="drop" for="sd-in">${icon("upload", 28)}<b>Drop any files here</b><span class="muted">Forms, letters, screenshots, photos, for any resident. The assistant suggests whose each one is and where it goes; you check before anything is saved.</span></label>
      <input id="sd-in" type="file" multiple accept="${TYPES.join(",")},.docx" class="sr">
      <div class="alert">Fictional residents only until the data protection check (DPIA) is signed off: dropped files are sent to the AI provider to be read.</div>
      ${rows.length ? `<table class="tbl sort-tbl"><tr><th>File</th><th>Resident</th><th>Folder</th><th>Save as</th></tr>${rows.map((x, i) => `<tr data-i="${i}">
        <td><b>${esc(x.f.name)}</b>${x.state === "reading" ? `<div class="muted">Reading…</div>` : ""}${x.state === "filed" ? `<div class="good">Filed</div>` : ""}${x.err ? `<div class="alert">${esc(x.err)}</div>` : ""}${x.s?.reason ? `<div class="muted">${esc(x.s.reason)}</div>` : ""}${(x.s?.warnings ?? []).map((w) => `<div class="warn-text">⚠ ${esc(w)}</div>`).join("")}</td>
        <td><select data-k="residentId" aria-label="Resident for ${esc(x.f.name)}"${x.state === "filed" ? " disabled" : ""}><option value="">Pick…</option>${residents.map((r) => `<option value="${esc(r.id)}"${r.id === x.s?.residentId ? " selected" : ""}>${esc(r.name)}</option>`).join("")}</select></td>
        <td><select data-k="folder" aria-label="Folder for ${esc(x.f.name)}"${x.state === "filed" ? " disabled" : ""}>${FOLDERS.map((f) => `<option value="${f}"${f === (x.s?.folder ?? "proof") ? " selected" : ""}>${esc(folderName(f, residents.find((r) => r.id === x.s?.residentId)?.formSet))}</option>`).join("")}</select></td>
        <td><input data-k="name" aria-label="Save ${esc(x.f.name)} as" value="${esc(x.s?.name || x.f.name)}"${x.state === "filed" ? " disabled" : ""}></td></tr>`).join("")}</table>
      <div class="row"><button type="button" class="btn" id="sd-file"${rows.some((x) => x.state === "ready") ? "" : " disabled"}>File ${rows.filter((x) => x.state === "ready").length} checked file${rows.filter((x) => x.state === "ready").length === 1 ? "" : "s"}</button><button type="button" class="btn ghost" id="sd-clear">Clear list</button></div>` : ""}
    </section>`;
    wire();
  };
  async function add(files) {
    for (const f of [...files]) {
      if (!TYPES.includes(fileType(f))) { rows.push({ f, state: "error", err: "Upload a PDF, a Word file (.docx), or a PNG, JPEG or WebP image." }); continue; }
      if (f.size > 10e6) { rows.push({ f, state: "error", err: "Over 10 MB." }); continue; }
      rows.push({ f, state: "reading" });
    }
    draw();
    for (const x of rows.filter((r) => r.state === "reading")) {
      try { x.data = await readFile(x.f); x.s = await post("/api/sort", { file: { name: x.f.name, type: fileType(x.f), data: x.data } }); x.state = "ready"; }
      catch (e) { x.state = "error"; x.err = e.message; }
      draw();
    }
  }
  function wire() {
    const drop = el.querySelector(".drop"), inp = el.querySelector("#sd-in");
    inp.onchange = () => { add(inp.files); inp.value = ""; };
    drop.ondragover = (e) => { e.preventDefault(); drop.classList.add("over"); };
    drop.ondragleave = () => drop.classList.remove("over");
    drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove("over"); add(e.dataTransfer.files); };
    el.querySelectorAll("[data-k]").forEach((c) => (c.onchange = () => { const x = rows[+c.closest("tr").dataset.i]; x.s = { ...x.s, [c.dataset.k]: c.value }; if (c.dataset.k === "residentId") draw(); }));
    el.querySelector("#sd-clear")?.addEventListener("click", () => { rows = []; draw(); });
    el.querySelector("#sd-file")?.addEventListener("click", async () => {
      let filed = 0;
      for (const x of rows.filter((r) => r.state === "ready")) {
        if (!x.s.residentId) { x.err = "Pick whose file this is."; continue; }
        try {
          await post("/api/proofs", { id: x.s.residentId, folder: x.s.folder, checked: true, name: x.s.name || x.f.name, type: fileType(x.f), data: x.data, by: user().name });
          x.state = "filed"; x.err = ""; filed++;
        } catch (e) { x.err = e.message; }
      }
      draw();
      if (filed) { document.dispatchEvent(new CustomEvent("toast", { detail: `Filed ${filed}` })); done(); }
    });
  }
  draw();
}
