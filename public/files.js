// Files, Drive-style: folders, grid or list, select several, move or link (stored as metadata, never touching the file),
// details with the fingerprint check, and uploads with a progress bar per file.
import { icon, user, emptyState } from "/shell.js";
import { sessions } from "/timeline.js";
import { FOLDERS, folderName, kindOf, missing, fileType, knownName, DOCX } from "/filemeta.js";
import { READ_TYPES } from "/formtypes.js";
import { tagsLine } from "/taps.js";
import { openViewer, viewAttrs } from "/viewer.js";
import { canRead, readWordsDialog } from "/readwords.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const nice = (d) => new Date(d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const at = (iso) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
export const readFile = (f) => new Promise((ok, no) => { const fr = new FileReader(); fr.onload = () => ok(fr.result.split(",")[1]); fr.onerror = no; fr.readAsDataURL(f); });

// JSON POST with upload progress (fetch cannot report it).
export const send = (path, body, onProgress) => new Promise((ok, no) => {
  const x = new XMLHttpRequest();
  x.open("POST", path);
  x.setRequestHeader("content-type", "application/json");
  x.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
  x.onload = () => { let d = {}; try { d = JSON.parse(x.responseText); } catch {} x.status < 400 ? ok(d) : no(new Error(d.error || "Request failed")); };
  x.onerror = () => no(new Error("No connection. Check your internet and try again."));
  x.send(JSON.stringify(body));
});

// ---------- Proof upload form (session page and the file browser) ----------
const fingerprint = (p) => (!p.uploadedAt ? `<span class="muted">No fingerprint (listed on file)</span>`
  : p.verified ? `<b class="good">${icon("verified", 16)} Verified</b>` : `<b class="bad">${icon("warn", 16)} Changed since upload</b>`);
// What the viewer's details panel shows for a proof or form. s: the session it proves, when known.
export const proofMeta = (r, p, s) => [["Resident", r.name], ["Folder", folderName(p.folder ?? "proof", r.formSet)], ...(p.known ? [["Form", knownName(p)]] : []),
  ["Proves", s ? `${nice(s.date)}: ${s.title}` : p.risk ? `Progress on ${p.risk}` : "Not linked to a session yet"],
  ["Uploaded", p.uploadedAt ? `${at(p.uploadedAt)} by ${p.by}` : p.isForm ? `${nice(p.date)} (signed form)` : `Listed on file ${nice(p.date)}, no upload record`]];
export const proofLine = (r, p, s) => `<div class="proof"><div><b>${p.file ? `<a href="/api/proof-file?id=${encodeURIComponent(r.id)}&file=${encodeURIComponent(p.file)}"${viewAttrs(p.name, proofMeta(r, p, s))}>${esc(p.name)}</a>` : esc(p.name)}</b>${p.risk ? ` <span class="muted">· ${esc(p.risk)}</span>` : ""}${tagsLine(p) ? `<div>${esc(tagsLine(p))}</div>` : ""}
  ${p.noteId && !location.hash.startsWith("#/visit") ? ` <a class="muted" href="#/visit/${r.id}/${p.noteId}">· session</a>` : ""}</div>
  <div class="muted">${p.uploadedAt ? `${fingerprint(p)}, uploaded ${esc(at(p.uploadedAt))} by ${esc(p.by)}` : `Listed in Proofs, ${esc(nice(p.date))} (no fingerprint)`}
  ${p.duringAudit ? ` · <span class="pill AMBER">Added during audit</span>` : ""}</div></div>`;
export const proofForm = (r, noteId = "", folder = "proof") => `<form class="card" id="proof-form"><h2>${folder === "proof" ? "Add proof" : `Add to ${esc(folderName(folder, r.formSet))}`}</h2>
  <label class="drop" id="drop"><input type="file" id="pf" multiple accept="application/pdf,image/png,image/jpeg,image/webp,.docx,${DOCX}"><span>${icon("upload", 28)}<br><b>Drop files here, paste a screenshot, or tap to choose</b><br><span class="muted">On a phone you can take a photo. PDF, Word, PNG, JPEG or WebP, up to 10 MB each.</span></span></label>
  <div id="pf-list" class="stack"></div>
  <div class="grid"><div><label for="pf-risk">Proves progress on</label><select id="pf-risk"><option value="">Not linked</option>${r.risks.map((k) => `<option>${esc(k.name)}</option>`).join("")}</select></div><div><label for="pf-by">Your name</label><input id="pf-by" value="${esc(user().name || r.worker)}"></div></div>
  <input type="hidden" id="pf-note" value="${esc(noteId)}"><input type="hidden" id="pf-folder" value="${esc(folder)}">
  ${READ_TYPES.includes(folder) ? `<div class="muted">Stored as a file only. To update the risks and goals from a signed form, use "Upload signed forms" below.</div>` : ""}
  <div class="muted">Do not upload passwords, logins, bank card numbers or ID that is not needed. The server stamps the date, time and your name, and keeps a fingerprint so any later change shows.</div>
  <button class="btn" id="pf-go" disabled>Upload</button></form>`;
export function proofWire(root, r, after) {
  const $ = (s) => root.querySelector(s);
  let files = [];
  const show = () => {
    $("#pf-list").innerHTML = files.map((f, i) => `<div class="upl" data-i="${i}"><div class="upl-top"><span>${esc(f.name)}</span><span class="muted" data-st>${(f.size / 1e6).toFixed(1)} MB</span></div>
      <div class="upl-bar" role="progressbar" aria-label="${esc(f.name)} upload" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div></div></div></div>`).join("");
    $("#pf-go").disabled = !files.length;
  };
  const add = (list) => { files = [...files, ...[...list].filter(fileType)]; show(); };
  $("#pf").onchange = (e) => add(e.target.files);
  const drop = $("#drop");
  drop.ondragover = (e) => { e.preventDefault(); drop.classList.add("over"); };
  drop.ondragleave = () => drop.classList.remove("over");
  drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove("over"); add(e.dataTransfer.files); };
  $("#proof-form").onpaste = (e) => add([...e.clipboardData.items].filter((x) => x.kind === "file").map((x) => x.getAsFile()));
  $("#proof-form").onsubmit = async (e) => {
    e.preventDefault();
    $("#pf-go").disabled = true;
    let failed = 0, done = 0;
    for (const [i, f] of files.entries()) {
      const row = root.querySelector(`.upl[data-i="${i}"]`), st = row.querySelector("[data-st]"), bar = row.querySelector(".upl-bar");
      if (st.dataset.done) continue;
      const set = (p) => { bar.firstElementChild.style.width = `${Math.round(p * 100)}%`; bar.setAttribute("aria-valuenow", Math.round(p * 100)); };
      row.classList.remove("failed");
      st.textContent = "Uploading…"; set(0.02);
      try {
        await send("/api/proofs", { id: r.id, noteId: $("#pf-note").value, risk: $("#pf-risk").value, by: $("#pf-by").value, folder: $("#pf-folder").value, name: f.name, type: fileType(f), data: await readFile(f) }, (p) => set(p * 0.95));
        set(1); st.textContent = "Uploaded"; st.dataset.done = 1; done++;
      } catch (err) { failed++; row.classList.add("failed"); st.textContent = `Failed: ${err.message}`; }
    }
    if (done) document.dispatchEvent(new CustomEvent("toast", { detail: `Uploaded ${done} file${done > 1 ? "s" : ""}` }));
    if (failed) { $("#pf-go").disabled = false; $("#pf-go").textContent = "Retry failed uploads"; } else after();
  };
}

// ---------- The file browser ----------
const KIND = { pdf: "PDF", image: "Image", letter: "Letter", form: "Form" };
const itemsFor = (r) => [...r.proofs.map((p) => ({ ...p, r })), ...(r.files ?? []).map((f) => ({ ...f, r, isForm: true }))];
const urlOf = (it) => (it.file ? `/api/${it.isForm ? "form-file" : "proof-file"}?id=${encodeURIComponent(it.r.id)}&file=${encodeURIComponent(it.file)}` : "");
const idOf = (it) => `${it.r.id}|${it.key}`;
const sessOf = (it) => { const sess = sessions(it.r); return (it.noteId && sess.find((x) => x.id === it.noteId)) || sess.find((x) => x.proofs.some((p) => p.key === it.key)); };
const when = (it) => it.uploadedAt ?? it.date;
const fileIcon = (k, size = 40) => `<span class="fi-ico ${k}">${icon(k === "pdf" ? "pdf" : k, size)}<b>${KIND[k]}</b></span>`;

// el: where to draw. residents: current list. load(): fresh list after a change. resident: lock to one resident (their Files tab).
export function fileBrowser(el, { residents, load, resident = null, folder = null }) {
  const st = { res: resident, folder: resident && FOLDERS.includes(folder) ? folder : null, sel: new Set(), anchor: null, details: false };
  const mode = () => localStorage.getItem("filesView") || "grid";
  let shown = [];
  const all = () => residents.flatMap(itemsFor);
  const byId = (k) => all().find((it) => idOf(it) === k);
  const say = (msg) => { el.querySelector(".fb-status").textContent = msg; document.dispatchEvent(new CustomEvent("toast", { detail: msg })); };

  function draw() {
    const r = st.res && residents.find((x) => x.id === st.res);
    shown = (r ? itemsFor(r) : all()).filter((it) => !st.folder || it.folder === st.folder).sort((a, b) => when(b).localeCompare(when(a)));
    const total = shown.length;
    if (!st.folder) shown = shown.slice(0, 6);
    const keep = new Set(shown.map(idOf));
    st.sel = new Set([...st.sel].filter((k) => keep.has(k)));
    const crumb = (label, attrs, here) => (here ? `<span aria-current="page">${esc(label)}</span>` : `<button type="button" class="crumb" ${attrs}>${esc(label)}</button>`);
    const crumbs = [resident ? `<a class="crumb" href="#/files">Residents</a>` : crumb("Residents", 'data-go-res=""', !r),
      r && crumb(r.name, `data-go-res="${esc(r.id)}"`, !st.folder), st.folder && crumb(folderName(st.folder, r?.formSet), "", true)].filter(Boolean);
    const tiles = !r ? residents.map((x) => ({ go: `data-go-res="${esc(x.id)}"`, name: x.name, n: itemsFor(x).length, sub: x.room.split(",")[0] }))
      : !st.folder ? FOLDERS.map((f) => ({ go: `data-go-folder="${f}"`, name: folderName(f, r.formSet), n: itemsFor(r).filter((it) => it.folder === f).length, sub: "" })) : [];
    el.innerHTML = `<div class="fb">
      ${crumbs.length > 1 ? `<nav class="crumbs" aria-label="Folder path">${crumbs.join(`<span class="crumb-sep" aria-hidden="true">${icon("chevron", 16)}</span>`)}</nav>` : ""}
      ${r && !st.folder ? `<details class="fold"><summary>What's missing</summary>${missingPanel(r)}</details>` : ""}
      ${tiles.length ? `<div class="label">${r ? "Folders" : "Residents"}</div><div class="folders">${tiles.map((t) => `<button type="button" class="folder" ${t.go}>${icon("folder", 24)}<span><b>${esc(t.name)}</b><span class="muted">${t.sub ? `${esc(t.sub)} · ` : ""}${t.n} file${t.n === 1 ? "" : "s"}</span></span></button>`).join("")}</div>` : ""}
      <div class="fb-tools" role="toolbar" aria-label="Selected files"><span class="fb-count" aria-live="polite"></span>
        ${[["link", "Link to note"], ["download", "Download"], ["move", "Move"], ["info", "Details"]].map(([k, l]) => `<button type="button" class="tb-btn" data-act="${k}" aria-label="${l}" data-tip="${l}">${icon(k, 20)}<span>${l}</span></button>`).join("")}
        <button type="button" class="tb-btn" data-act="clear" aria-label="Clear selection" data-tip="Clear selection">${icon("close", 20)}</button></div>
      <div class="fb-pop" hidden></div>
      <div class="fb-bar"><label class="sel-all"><input type="checkbox" id="fb-all"${shown.length ? "" : " disabled"}> Select all</label><span class="muted">${!st.folder && total > shown.length ? `Newest ${shown.length} of ${total} files · open a folder to see the rest` : `${shown.length} file${shown.length === 1 ? "" : "s"}`}${st.folder ? ` in ${esc(folderName(st.folder, r?.formSet))}` : r ? "" : " across all residents"}</span>
        <div class="seg view-seg" role="group" aria-label="View">${["grid", "list"].map((v) => `<button type="button" data-view="${v}" aria-pressed="${mode() === v}" aria-label="${v === "grid" ? "Grid" : "List"} view" data-tip="${v === "grid" ? "Grid" : "List"} view">${icon(v, 20)}</button>`).join("")}</div></div>
      <div class="fb-body${st.details ? " with-details" : ""}">
        <div class="fb-files ${mode()}"${shown.length ? ' role="listbox" aria-multiselectable="true" aria-label="Files"' : ""}>${shown.map(tile).join("") || `<div class="fb-empty">${r ? emptyState("files", "No files here yet.", "Proofs, letters and signed forms go here.", `<button type="button" class="btn" data-fb-up>Upload a file</button>`) : emptyState("files", "No files yet.", "Each resident's proofs, letters and signed forms show here once they are added.", `<a class="btn" href="#/residents">See all residents</a>`)}</div>`}</div>
        <aside class="fb-details card" aria-label="File details"${st.details ? "" : " hidden"}></aside></div>
      ${r ? `<details class="fold"${st.folder ? " open" : ""}><summary>Upload files${st.folder ? ` to ${esc(folderName(st.folder, r.formSet))}` : ""}</summary><div id="fb-upload">${proofForm(r, "", st.folder || "proof")}</div></details>` : ""}
      <div class="sr fb-status" role="status"></div></div>`;
    if (r) proofWire(el.querySelector("#fb-upload"), r, refresh);
    el.querySelector("[data-fb-up]")?.addEventListener("click", () => { const d = el.querySelector("#fb-upload").closest("details"); d.open = true; d.querySelector("input, select, button")?.focus(); });
    wire();
    sync();
  }

  const tile = (it) => {
    const k = kindOf(it), s = !it.uploadedAt && !it.isForm ? "Listed" : it.isForm ? "Form" : it.verified ? "Verified" : "Changed";
    return `<div class="fi" role="option" tabindex="-1" aria-selected="false" data-k="${esc(idOf(it))}" title="${esc(it.name)}">
      <span class="fi-tick" aria-hidden="true">${icon("check", 16)}</span>${fileIcon(k)}
      <span class="fi-name">${esc(it.name)}</span>
      <span class="fi-meta">${st.res ? "" : `<span>${esc(it.r.name)}</span>`}<span>${esc(folderName(it.folder, it.r.formSet))}</span>${it.known ? `<span>${esc(knownName(it))}</span>` : ""}${it.staff ? `<span class="pill AMBER">Staff only</span>` : ""}<span>${esc(nice(when(it)))}</span><span class="fi-state ${s}">${s === "Verified" ? icon("verified", 14) : s === "Changed" ? icon("warn", 14) : ""}${s}</span></span></div>`;
  };

  function sync() {
    const n = st.sel.size, files = el.querySelector(".fb-files");
    el.querySelectorAll(".fi").forEach((x) => { const on = st.sel.has(x.dataset.k); x.classList.toggle("on", on); x.setAttribute("aria-selected", on); });
    if (!files.querySelector('.fi[tabindex="0"]')) files.querySelector(".fi")?.setAttribute("tabindex", 0);
    const all = el.querySelector("#fb-all");
    all.checked = n > 0 && n === shown.length; all.indeterminate = n > 0 && n < shown.length;
    const tools = el.querySelector(".fb-tools");
    tools.classList.toggle("show", n > 0);
    tools.querySelector(".fb-count").textContent = n ? `${n} selected` : "";
    const picked = [...st.sel].map(byId).filter(Boolean), oneRes = new Set(picked.map((it) => it.r.id)).size === 1;
    const dis = { link: !oneRes || !sessions(picked[0].r).length, move: !oneRes, download: !picked.some(urlOf) };
    for (const [k, v] of Object.entries(dis)) { const b = tools.querySelector(`[data-act="${k}"]`); if (b) { b.disabled = n > 0 && v; b.dataset.tip = b.disabled ? (k === "download" ? "No stored file to download" : k === "link" && oneRes ? "No sessions to link to yet" : "Pick files from one resident") : b.getAttribute("aria-label"); } }
    tools.querySelector('[data-act="info"]').setAttribute("aria-pressed", st.details);
    if (!n) el.querySelector(".fb-pop").hidden = true;
    details(picked);
  }

  function details(picked) {
    const box = el.querySelector(".fb-details");
    box.hidden = !st.details;
    el.querySelector(".fb-body").classList.toggle("with-details", st.details);
    if (!st.details) return;
    const it = picked.find((x) => idOf(x) === st.anchor) ?? picked[0];
    if (!it) return (box.innerHTML = `<div class="row between"><h2>Details</h2>${closeBtn}</div><div class="muted">Select a file to see who uploaded it, its fingerprint check and what it proves.</div>`);
    const sess = sessions(it.r), s = sessOf(it);
    const ev = (e) => `<li>${e.folder !== undefined ? `Moved to ${esc(folderName(e.folder, it.r.formSet))}` : `Linked to session ${esc(sess.find((x) => x.id === e.noteId)?.title ?? e.noteId)}`}<span class="muted"> · ${esc(e.by)}, ${esc(at(e.at))}</span></li>`;
    box.innerHTML = `<div class="row between"><h2>Details</h2>${closeBtn}</div>
      ${picked.length > 1 ? `<div class="muted">${picked.length} files selected. Showing the last one you picked.</div>` : ""}
      <div class="fd-head">${fileIcon(kindOf(it), 32)}<b>${esc(it.name)}</b></div>
      <dl class="dl"><dt>Resident</dt><dd><a href="#/residents/${esc(it.r.id)}/files">${esc(it.r.name)}</a></dd><dt>Folder</dt><dd>${esc(folderName(it.folder, it.r.formSet))}</dd>${it.known ? `<dt>Form</dt><dd>${esc(knownName(it))}</dd>` : ""}${it.staff ? `<dt>Who can see it</dt><dd><b>Staff only.</b> Never show it or give it to ${esc(it.r.name.split(" ")[0])}.</dd>` : ""}
        <dt>Uploaded</dt><dd>${it.uploadedAt ? `${esc(at(it.uploadedAt))} by ${esc(it.by)}` : it.isForm ? `${esc(nice(it.date))} (signed form)` : `Listed on file ${esc(nice(it.date))}, no upload record`}</dd>
        <dt>Fingerprint</dt><dd>${it.isForm ? `<span class="muted">Not fingerprinted (signed form, ${esc(it.status.toLowerCase())})</span>` : fingerprint(it)}</dd>
        <dt>Proves</dt><dd>${s ? `<a href="#/visit/${esc(it.r.id)}/${esc(s.id)}">${esc(nice(s.date))}: ${esc(s.title)}</a><br><span class="muted">${esc(s.outcomeText || s.outcome)}</span>` : it.risk ? `Progress on ${esc(it.risk)}` : `<span class="muted">Not linked to a session yet</span>`}${tagsLine(it) ? `<br>${esc(tagsLine(it))}` : ""}</dd></dl>
      ${it.history?.length ? `<div class="label">History</div><ul class="hist-list">${it.history.map(ev).join("")}</ul>` : ""}
      ${urlOf(it) ? `<a class="btn ghost" href="${urlOf(it)}" data-act="open" data-k="${esc(idOf(it))}">${icon("open", 18)} Open</a>` : ""}
      ${canRead(it) ? `<button type="button" class="btn ghost" data-act="read">${icon("note", 18)} Read the words</button><div class="muted">For a photo of a letter. Reads it on this phone only.</div>` : ""}`;
  }
  const closeBtn = `<button type="button" class="icon-btn" data-act="info" aria-label="Close details" data-tip="Close">${icon("close", 20)}</button>`;

  function pick(k, e) {
    const keys = shown.map(idOf);
    if (e.shiftKey && st.anchor && keys.includes(st.anchor)) {
      const [a, b] = [keys.indexOf(st.anchor), keys.indexOf(k)].sort((x, y) => x - y);
      if (!(e.ctrlKey || e.metaKey)) st.sel.clear();
      keys.slice(a, b + 1).forEach((x) => st.sel.add(x));
    } else if (e.ctrlKey || e.metaKey || e.target.closest?.(".fi-tick") || e.key === " ") { st.sel.has(k) ? st.sel.delete(k) : st.sel.add(k); st.anchor = k; }
    else { st.sel = new Set([k]); st.anchor = k; }
    sync();
  }
  // Opens in the viewer; next and previous go through the other stored files shown here.
  const openIt = (k) => { const list = shown.filter(urlOf), i = list.findIndex((it) => idOf(it) === k);
    if (i >= 0) openViewer(list.map((it) => ({ url: urlOf(it), name: it.name, meta: proofMeta(it.r, it, sessOf(it)) })), i); else { st.details = true; st.anchor = k; st.sel.add(k); sync(); } };

  function popup(kind) {
    const pop = el.querySelector(".fb-pop"), picked = [...st.sel].map(byId), r = picked[0].r;
    if (!pop.hidden && pop.dataset.kind === kind) return (pop.hidden = true);
    pop.dataset.kind = kind;
    const opts = kind === "move" ? FOLDERS.map((f) => `<option value="${f}">${esc(folderName(f, r.formSet))}</option>`).join("")
      : [...sessions(r)].reverse().map((s) => `<option value="${esc(s.id)}">${esc(nice(s.date))}: ${esc(s.title)} (${esc(s.outcome)})</option>`).join("");
    pop.innerHTML = `<form class="card"><label for="pop-sel">${kind === "move" ? `Move ${picked.length} file${picked.length > 1 ? "s" : ""} to` : `Link ${picked.length} file${picked.length > 1 ? "s" : ""} to the session it proves`}</label>
      <select id="pop-sel">${opts}</select>
      <div class="muted">The file itself is never changed, copied or deleted. The ${kind === "move" ? "move" : "link"} is recorded with your name (${esc(user().name)}) and the time, and shows in the file's history.</div>
      <div class="actions"><button class="btn">${kind === "move" ? "Move" : "Link"}</button><button type="button" class="btn ghost" data-cancel>Cancel</button></div></form>`;
    pop.hidden = false;
    pop.querySelector("select").focus();
    pop.querySelector("[data-cancel]").onclick = () => (pop.hidden = true);
    pop.querySelector("form").onsubmit = async (e) => {
      e.preventDefault();
      const v = pop.querySelector("select").value;
      try {
        await send("/api/files", { id: r.id, keys: picked.map((it) => it.key), by: user().name, ...(kind === "move" ? { folder: v } : { noteId: v }) });
        await refresh();
        say(kind === "move" ? `Moved to ${folderName(v, r.formSet)}` : "Linked to the session");
      } catch (err) { pop.insertAdjacentHTML("afterbegin", `<div class="alert" role="alert">${esc(err.message)}</div>`); }
    };
  }

  function wire() {
    const files = el.querySelector(".fb-files");
    el.querySelectorAll("[data-go-res]").forEach((b) => (b.onclick = () => { st.res = b.dataset.goRes || null; st.folder = null; st.sel.clear(); draw(); el.querySelector(".crumbs [aria-current]")?.scrollIntoView({ block: "nearest" }); }));
    el.querySelectorAll("[data-go-folder]").forEach((b) => (b.onclick = () => { st.folder = b.dataset.goFolder; st.sel.clear(); draw(); }));
    el.querySelectorAll("[data-view]").forEach((b) => (b.onclick = () => { localStorage.setItem("filesView", b.dataset.view); files.className = `fb-files ${b.dataset.view}`; el.querySelectorAll("[data-view]").forEach((x) => x.setAttribute("aria-pressed", x === b)); }));
    el.querySelector("#fb-all").onchange = (e) => { st.sel = e.target.checked ? new Set(shown.map(idOf)) : new Set(); sync(); };
    files.onclick = (e) => { const it = e.target.closest(".fi"); if (!it) { st.sel.clear(); return sync(); } it.focus(); pick(it.dataset.k, e); };
    files.ondblclick = (e) => { const it = e.target.closest(".fi"); if (it) openIt(it.dataset.k); };
    files.onkeydown = (e) => {
      const list = [...files.querySelectorAll(".fi")], i = list.indexOf(document.activeElement);
      if (i < 0) return;
      const cols = mode() === "grid" ? Math.max(1, Math.round(files.clientWidth / list[0].offsetWidth)) : 1;
      const to = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + cols, ArrowUp: i - cols, Home: 0, End: list.length - 1 }[e.key];
      if (to !== undefined) { e.preventDefault(); const t = list[Math.max(0, Math.min(list.length - 1, to))]; list.forEach((x) => (x.tabIndex = -1)); t.tabIndex = 0; t.focus(); if (e.shiftKey) pick(t.dataset.k, e); }
      else if (e.key === " ") { e.preventDefault(); pick(list[i].dataset.k, e); }
      else if (e.key === "Enter") openIt(list[i].dataset.k);
      else if (e.key === "Escape") { st.sel.clear(); sync(); }
    };
    el.onclick = (e) => {
      const act = e.target.closest("[data-act]")?.dataset.act;
      if (!act) return;
      if (act === "open") { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); openIt(e.target.closest("[data-k]").dataset.k); }
      else if (act === "clear") { st.sel.clear(); sync(); }
      else if (act === "read") { const it = [...st.sel].map(byId).find((x) => idOf(x) === st.anchor) ?? byId([...st.sel][0]); if (it) readWordsDialog(urlOf(it), it.name); }
      else if (act === "info") { st.details = !st.details; sync(); if (st.details) el.querySelector(".fb-details").scrollIntoView({ block: "nearest", behavior: "smooth" }); }
      else if (act === "download") {
        const list = [...st.sel].map(byId).filter(urlOf), skipped = st.sel.size - list.length;
        list.forEach((it) => Object.assign(document.createElement("a"), { href: urlOf(it), download: it.name }).click());
        say(`Downloading ${list.length} file${list.length === 1 ? "" : "s"}${skipped ? `. ${skipped} listed only, with no stored file` : ""}`);
      } else popup(act);
    };
  }

  async function refresh() { residents = await load(); draw(); }
  draw();
  return { refresh };
}

// Licence, HB claim and the three signed forms: ticks for what is on file, greyed slots for what is still needed.
export function missingPanel(r) {
  const m = missing(r, itemsFor(r), nice), left = m.filter((x) => !x.ok).length;
  return `<section class="card missing" aria-label="What's missing"><div class="row between"><h2>What's missing</h2><span class="pill ${left ? "AMBER" : "GREEN"}">${left ? `${left} still needed` : "All on file"}</span></div>
    <ul class="slots">${m.map((x) => `<li class="slot${x.ok ? " ok" : ""}">${icon(x.ok ? "check" : "slot", 20)}<span><b>${esc(x.label)}</b><span class="muted">${esc(x.text)}</span></span><span class="sr">${x.ok ? "on file" : "missing"}</span></li>`).join("")}</ul></section>`;
}
