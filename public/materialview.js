// One sheet of session material, full screen (material.js has the rules). Read it, show it in big text, fill it in together,
// change the words, download the PDF or save it to the resident's Proofs. Works with no signal: the sheet is in Get ready's guide,
// fills and edits go in the session draft, and Proofs uploads wait on the phone (the same queue as Photo proof).
import { sheetHtml, sheetBlocks, applyEdit, keepFilled, sourceLabel } from "/material.js";
import { downloadPdf, makePdf } from "/pdfwrite.js";
import { icon } from "/shell.js";
import { openViewer } from "/viewer.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const day = () => new Date().toISOString().slice(0, 10);

// opts: { first, services, serviceHtml, saved (the session draft, or none on Get ready), toProofs(file) → Promise<bool>,
// onFilled(name), toast, preview (Get ready: read, show and download only), fill (what was typed before),
// draft: { onSave(m) → Promise, saveLabel } (a sheet not saved yet: read it, change the words, then save it),
// store: { onEdit(m), onFill(fill), onDone(), onReopen(), completed } (a copy on the Materials tab: each change is a new version) }
export function openMaterial(m0, opts) {
  const { first = "", services = [], saved = null, toast = () => {}, draft = null, store = null } = opts;
  let m = saved?.matEdit?.[m0.id] ?? m0, mode = "view", big = false;
  const fill = { ...(opts.fill ?? {}), ...(saved?.matFill?.[m0.id] ?? {}) };
  const dlg = Object.assign(document.createElement("dialog"), { className: "mt-dlg" });
  dlg.setAttribute("aria-labelledby", "mt-title");
  dlg.dataset.nokeep = "";
  document.body.append(dlg);
  dlg.addEventListener("close", () => dlg.remove());
  const pdfName = (filled) => `${first ? `${first} - ` : ""}${m.name}${filled ? " filled in" : ""} - ${day()}`;
  const pdfFile = (filled) => new File([makePdf(sheetBlocks(m, { fill, services, first }), `Pathway session material. ${sourceLabel(m)}.`)], `${pdfName(filled)}.pdf`, { type: "application/pdf" });
  const btn = (id, label, cls = "ghost") => `<button type="button" class="btn ${cls}" id="${id}">${label}</button>`;
  // The bottom bar holds the three sheet actions (the first is the one primary button); Show and Edit sit in the top bar.
  const pdfPrint = btn("mt-print", `${icon("pdf", 18)} Print`);
  const bar = () => mode === "fill" ? btn("mt-fill-save", `${icon("check", 18)} ${store ? "Save what we filled in" : "Save filled copy"}`, "") + btn("mt-cancel", "Cancel")
    : mode === "edit" ? btn("mt-edit-save", `${icon("check", 18)} ${draft ? "Keep these words" : store ? "Save as a new version" : "Save changes"}`, "") + btn("mt-cancel", "Cancel")
    : opts.preview ? btn("mt-pdf", `${icon("download", 18)} Download PDF`, "")
    : draft ? btn("mt-keep", `${icon("check", 18)} ${esc(draft.saveLabel ?? "Save to Materials")}`, "") + btn("mt-pdf", `${icon("download", 18)} Download PDF`)
    : store?.completed ? btn("mt-reopen", `${icon("note", 18)} Reopen as a new draft`, "") + btn("mt-pdf", `${icon("download", 18)} Download PDF`) + pdfPrint
    : store ? btn("mt-fill", `${icon("note", 18)} Fill in`, "") + btn("mt-done", `${icon("check", 18)} Mark done`) + btn("mt-pdf", `${icon("download", 18)} Download PDF`) + pdfPrint
    : btn("mt-fill", `${icon("note", 18)} Fill in together`, "") + btn("mt-pdf", `${icon("download", 18)} Download PDF`) + btn("mt-save", `${icon("folder", 18)} Save to their file`);
  const tools = () => mode !== "view" ? "" : btn("mt-big", big ? "Normal size" : `${icon("device", 18)} Show ${esc(first || "them")}`, "ghost sm") + (opts.preview || store?.completed ? "" : btn("mt-edit", `${icon("note", 18)} Edit`, "ghost sm"))
    + (opts.agree && !opts.preview ? btn("mt-agree", `${icon("check", 18)} Sign to agree`, "ghost sm") : "");
  // Busy while a change is saved; the dialog closes when it is (the list behind it is drawn again).
  const run = async (e, f, done, undo) => { e.currentTarget.disabled = true; try { await f(); toast(done, undo); dlg.close(); } catch (err) { toast(err.message); draw(); } };
  const draw = () => {
    dlg.className = `mt-dlg${big ? " mt-big" : ""}${mode !== "view" ? ` mt-${mode}` : ""}`;
    dlg.innerHTML = `<div class="mt-top"><div class="grow"><b>${esc(m.name)}</b>${mode === "fill" ? ` <span class="muted">· Fill in together</span>` : mode === "edit" ? ` <span class="muted">· Change the words</span>` : ""}</div>
        ${tools()}<button type="button" class="icon-btn" id="mt-x" aria-label="Close">${icon("close")}</button></div>
      <div class="mt-body">${mode === "fill" ? `<div class="muted mt-help">Type in the boxes together. What ${esc(first || "they")} types is kept exactly.</div>` : ""}
        ${sheetHtml(m, { fill, mode, services, serviceHtml: opts.serviceHtml, first, icon })}${mode === "view" && opts.agreed?.(m.name) ? `<p class="mt-agreed"><b>${esc(opts.agreed(m.name))}</b></p>` : ""}</div>
      <div class="mt-bar" role="group" aria-label="Sheet actions"><div class="mt-bar-in">${bar()}</div></div>`;
    const $ = (s) => dlg.querySelector(s), on = (s, f) => $(s)?.addEventListener("click", f);
    on("#mt-x", () => dlg.close());
    on("#mt-big", () => { big = !big; draw(); $("#mt-title").focus(); });
    on("#mt-fill", () => { mode = "fill"; big = false; draw(); $("[data-fill]")?.focus(); });
    on("#mt-edit", () => { mode = "edit"; big = false; draw(); $("[data-edit]")?.focus(); });
    on("#mt-cancel", () => { mode = "view"; draw(); });
    on("#mt-agree", () => opts.agree(m.name).addEventListener("close", () => { draw(); $("#mt-agree")?.focus(); }));
    on("#mt-pdf", () => { downloadPdf(pdfName(false), sheetBlocks(m, { fill, services, first }), `Pathway session material. ${sourceLabel(m)}.`); toast("PDF downloaded"); });
    on("#mt-print", () => openViewer([{ url: URL.createObjectURL(new Blob([makePdf(sheetBlocks(m, { fill, services, first }), `Pathway material. ${sourceLabel(m)}.`)], { type: "application/pdf" })), name: `${m.name || "Material"}.pdf`, meta: [["Made", sourceLabel(m)]] }])); // print from the viewer's Open in new tab or Download
    on("#mt-keep", (e) => run(e, () => draft.onSave(m), draft.savedText ?? "Saved to Materials"));
    // Moving a copy between Drafts and Completed: Undo moves it back (one more version; every version is kept).
    on("#mt-done", (e) => run(e, () => store.onDone(), "Marked done. It is in Completed.", () => store.onReopen().then(() => toast("Back in Drafts"), (err) => toast(err.message))));
    on("#mt-reopen", (e) => run(e, () => store.onReopen(), "Reopened as a new draft. The completed copy is kept.", () => store.onDone().then(() => toast("Back in Completed"), (err) => toast(err.message))));
    on("#mt-save", async (e) => { e.currentTarget.disabled = true; if (await opts.toProofs?.(pdfFile(false))) toast("Saved to their Proofs"); draw(); });
    on("#mt-edit-save", (e) => {
      dlg.querySelectorAll("[data-edit]").forEach((x) => { m = applyEdit(m, x.dataset.edit, x.value); });
      if (store) return run(e, () => store.onEdit(m), "Saved as a new version. The old one is kept.");
      if (draft) { draft.onEdit?.(m); mode = "view"; draw(); return toast("Changed. Not saved yet."); }
      if (saved) { (saved.matEdit ??= {})[m0.id] = m; saved.store?.(); }
      mode = "view"; draw(); toast("Changes kept for this session");
    });
    // Every key: kept in the draft as typed (no trimming), so a refresh or no signal loses nothing.
    dlg.querySelectorAll("[data-fill]").forEach((x) => x.addEventListener(x.type === "checkbox" ? "change" : "input", () => {
      fill[x.dataset.fill] = x.type === "checkbox" ? x.checked : x.value;
      if (saved) { (saved.matFill ??= {})[m0.id] = { ...fill }; saved.store?.(); }
    }));
    on("#mt-fill-save", async (e) => {
      if (store) return run(e, () => store.onFill({ ...fill }), "Saved. It stays in Drafts until you mark it done.");
      e.currentTarget.disabled = true;
      const file = pdfFile(true);
      if (!(await opts.toProofs?.(file))) { e.currentTarget.disabled = false; return; }
      if (saved) { keepFilled(saved, m, fill, file.name); saved.store?.(); }
      opts.onFilled?.(file.name);
      mode = "view"; draw(); toast("Filled copy saved to their Proofs. This step's proof is ticked.");
    });
  };
  draw();
  dlg.showModal();
  dlg.querySelector("#mt-title")?.focus();
  return dlg;
}
