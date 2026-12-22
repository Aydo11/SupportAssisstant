// The Materials tab on a tenant's file: All materials (every kind, ready to use, and "What do you need?"), Drafts and Completed.
// Lists come from materialstore.js; a sheet opens full screen in materialview.js. Each change is a new version on the server
// (POST /api/materials); nothing is deleted. AI-made sheets say "AI-made, check before use" and are only saved when the worker presses Save.
import { materialRows, current } from "/materialstore.js";
import { openMaterial } from "/materialview.js";
import { serviceBody } from "/guideview.js";
import { icon, emptyState } from "/shell.js";
import { viewAttrs } from "/viewer.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const day = (iso) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "");
const today = () => new Date().toISOString().slice(0, 10);
const firstOf = (r) => r.name.split(" ")[0];
let svcCache = null; // the Services directory: the only place a sheet's "Who can help" comes from
const servicesOf = (api) => (svcCache ??= api("/api/services").then((x) => x.services ?? []).catch(() => { svcCache = null; return []; }));

// Counts for the sub-tabs: "Drafts (2)".
export const materialCounts = (r) => { const x = materialRows(r); return { materials: x.library.length, "mat-drafts": x.drafts.length, "mat-done": x.completed.length }; };

export function materialsPanel(r, tab) {
  const x = materialRows(r), first = firstOf(r), live = !r.archived;
  if (tab === "materials") return `<div data-sheets></div>${live ? `<form class="card stack mt-ask" id="mt-ask" aria-labelledby="mt-ask-h"><h2 id="mt-ask-h">${icon("spark", 20)} What do you need?</h2>
      <div><label for="mt-ask-t">Say what the sheet is for</label><textarea id="mt-ask-t" rows="2" maxlength="300" placeholder="e.g. a weekly budget for ${esc(first)} using their Universal Credit and rent"></textarea>
      <div class="muted">Made from ${esc(first)}'s file. Amounts and details that are not on file are left blank for you to fill in. Nothing is saved until you press Save.</div></div>
      <div><label for="mt-ask-k">Kind of sheet</label><select id="mt-ask-k"><option value="">Let Pathway pick from your words</option>${x.library.map((k) => `<option value="${k.kind}">${esc(k.name)}</option>`).join("")}</select></div>
      <div class="actions"><button class="btn" id="mt-ask-go">${icon("spark", 18)} Make it</button></div></form>` : ""}
    <section aria-labelledby="mt-lib-h"><h2 id="mt-lib-h">All materials (${x.library.length})</h2><p class="muted">Every sheet is ready to use. "Use this" starts a copy for ${esc(first)}, with what is already on their file.</p>
    <ul class="mt-lib" role="list">${x.library.map((k) => `<li class="card mt-kind"><b>${esc(k.name)}</b>${live ? `<div class="mt-kind-acts"><button type="button" class="btn sm" data-use="${k.kind}">Use this</button><button type="button" class="btn ghost sm" data-aimake="${k.kind}">${icon("spark", 16)} Ask the AI to make it for ${esc(first)}</button></div>` : ""}</li>`).join("")}</ul></section>`;
  const rows = tab === "mat-drafts" ? x.drafts : x.completed;
  const none = tab === "mat-drafts" ? emptyState("note", "No drafts yet.", "Start a copy of any sheet from All materials.", `<a class="btn" href="#/residents/${esc(r.id)}/materials">See all materials</a>`)
    : emptyState("check", "Nothing completed yet.", "A copy moves here when you mark it done, or when it is filled in during a session.", `<a class="btn" href="#/residents/${esc(r.id)}/mat-drafts">See drafts</a>`);
  return `<p class="muted">${tab === "mat-drafts" ? "Copies started or saved, not finished yet. Newest first." : "Filled-in copies. A completed copy is never changed: reopen it as a new draft. Newest first."}</p>
    ${rows.length ? `<ul class="mt-rows" role="list">${rows.map((m) => rowHtml(m, r, live)).join("")}</ul>` : none}
    ${tab === "mat-done" && x.archived.length ? `<details class="fold"><summary>Archived (${x.archived.length})</summary><ul class="mt-rows" role="list">${x.archived.map((m) => rowHtml(m, r, false)).join("")}</ul></details>` : ""}`;
}

function rowHtml(m, r, live) {
  const stored = r.materials?.find((x) => x.id === m.id), versions = stored?.versions ?? [];
  const label = m.source === "ai" ? `<span class="pill AMBER">${icon("warn", 14)} ${esc(m.label)}</span>` : `<span class="pill soft">${esc(m.label)}</span>`;
  const open = m.id.startsWith("proof:") ? `<a class="btn sm" href="/api/proof-file?id=${encodeURIComponent(r.id)}&file=${encodeURIComponent(m.proof)}"${viewAttrs(m.name ?? m.proof)}>${icon("pdf", 16)} Open PDF</a>`
    : `<button type="button" class="btn sm" data-open="${esc(m.id)}">${icon("note", 16)} Open</button>`;
  return `<li class="card mt-row"><div class="mt-row-h"><div><h3>${esc(m.name)}</h3><div class="muted">${esc(m.kindName)}</div></div><div class="chips">${label}${m.archived ? `<span class="pill soft">Archived</span>` : ""}</div></div>
    <dl class="mt-facts"><div><dt>Made by</dt><dd>${esc(m.by || "Not recorded")}, ${esc(day(m.at))}</dd></div><div><dt>Used in a session</dt><dd>${m.used ? (/^\d{4}-\d{2}-\d{2}$/.test(m.used) ? esc(day(m.used)) : "Yes") : "Not yet"}</dd></div>
      <div><dt>Filled in</dt><dd>${m.filled ? "Yes" : "Not yet"}</dd></div>${m.stored ? `<div><dt>Version</dt><dd>${m.version}${m.changedBy && m.version > 1 ? `, ${esc(m.changedBy)} ${esc(day(m.changedAt))}` : ""}</dd></div>` : ""}</dl>
    ${m.from ? `<div class="muted">${esc(m.from)}</div>` : ""}${m.archived ? `<div class="muted">Archived by ${esc(m.archived.by)} on ${esc(day(m.archived.at))}: ${esc(m.archived.reason)}</div>` : ""}
    <div class="mt-kind-acts">${open}${m.proof && m.stored ? `<a class="btn ghost sm" href="/api/proof-file?id=${encodeURIComponent(r.id)}&file=${encodeURIComponent(m.proof)}"${viewAttrs(m.name ?? m.proof)}>${icon("pdf", 16)} Filled-in PDF</a>` : ""}${live && m.stored ? `<button type="button" class="btn ghost sm" data-archive="${esc(m.id)}">${icon("folder", 16)} Archive</button>` : ""}</div>
    ${versions.length > 1 ? `<details class="mt-vers"><summary>Versions (${versions.length})</summary><ol>${versions.map((v) => `<li>Version ${v.v}: ${esc(v.why)}, ${esc(v.by)}, ${esc(day(v.at))}${v.done ? " (completed)" : ""}</li>`).join("")}</ol></details>` : ""}
    <div class="mt-arch" data-arch-slot="${esc(m.id)}"></div></li>`;
}

// el: the tab body. ctx: { api, toast, redraw, go(section) }
export function materialsWire(el, r, ctx) {
  const { api, toast } = ctx, first = firstOf(r);
  const post = (body) => api("/api/materials", { id: r.id, ...body });
  const done = async (body, where) => { await post(body); ctx.redraw(where); };
  const svc = (s) => serviceBody(s, today());
  // A sheet made on request: previewed full screen, the words can be changed, and it is only saved when the worker presses Save.
  const make = async (kind, asked, btn) => {
    if (btn) { btn.disabled = true; btn.setAttribute("aria-busy", "true"); }
    try {
      const { sheet, services, picked } = await api("/api/materials/make", { id: r.id, kind, asked });
      if (picked) toast(`Picked from your words: ${sheet.name}. Pick another kind if it's wrong.`);
      let m = sheet;
      openMaterial(m, { first, services, serviceHtml: svc, toast, draft: { onEdit: (x) => (m = x), onSave: (x) => done({ op: "save", sheet: x, asked, origin: "ai" }, "mat-drafts") } });
    } catch (e) { toast(e.message); } finally { if (btn) { btn.disabled = false; btn.removeAttribute("aria-busy"); } }
  };
  el.querySelector("#mt-ask")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const asked = el.querySelector("#mt-ask-t").value.trim(), kind = el.querySelector("#mt-ask-k").value;
    if (!asked && !kind) { el.querySelector("#mt-ask-t").focus(); return toast("Say what you need, or pick a kind of sheet."); }
    make(kind, asked, el.querySelector("#mt-ask-go"));
  });
  el.addEventListener("click", async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.use) { b.disabled = true; try { await done({ op: "use", kind: b.dataset.use }, "mat-drafts"); toast("Started a copy. It is in Drafts."); } catch (err) { b.disabled = false; toast(err.message); } }
    if (b.dataset.aimake) make(b.dataset.aimake, "", b);
    if (b.dataset.open) {
      const id = b.dataset.open, services = await servicesOf(api);
      if (id.startsWith("prep:")) { const s = r.prep.guide.material.find((x) => `prep:${x.id}` === id); return openMaterial(s, { first, services: r.prep.guide.services ?? services, serviceHtml: svc, toast, preview: true }); }
      const m = r.materials.find((x) => x.id === id), v = current(m), completed = !!v.done, ref = { materialId: id };
      openMaterial({ ...v.sheet, id }, { first, services, serviceHtml: svc, toast, fill: v.fill, store: { completed,
        onEdit: (x) => done({ ...ref, op: "edit", sheet: x }, "mat-drafts"), onFill: (fill) => done({ ...ref, op: "fill", fill }, "mat-drafts"),
        onDone: () => done({ ...ref, op: "done" }, "mat-done"), onReopen: () => done({ ...ref, op: "reopen" }, "mat-drafts") } }).addEventListener("close", () => el.querySelector(`[data-open="${CSS.escape(id)}"]`)?.focus());
    }
    if (b.dataset.archive) {
      const slot = el.querySelector(`[data-arch-slot="${CSS.escape(b.dataset.archive)}"]`);
      slot.innerHTML = `<form class="stack"><label for="arch-why-${esc(b.dataset.archive)}">Why archive it? It is kept on the file and can still be seen under Archived.</label><input id="arch-why-${esc(b.dataset.archive)}" required maxlength="200">
        <div class="actions"><button class="btn sm">Archive</button><button type="button" class="btn ghost sm" data-arch-no>Cancel</button></div></form>`;
      const f = slot.querySelector("form"); f.querySelector("input").focus();
      f.querySelector("[data-arch-no]").onclick = () => { slot.innerHTML = ""; b.focus(); };
      f.onsubmit = async (ev) => { ev.preventDefault(); try { await done({ op: "archive", materialId: b.dataset.archive, reason: f.querySelector("input").value }, "mat-done"); toast("Archived. Nothing was deleted."); } catch (err) { toast(err.message); } };
    }
  });
}
