// The tenant signs on the shared screen to agree their support plan or a material sheet (agree.js has the rules).
// The pad is signature_pad (vendor.js). Optional: "chose not to sign" with a reason is just as complete, and the
// worker's note never waits for either.
import SignaturePad from "/vendor/signature_pad.js";
import { agreeLine, latestAgree } from "/agree.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const firstOf = (r) => r.name.split(" ")[0];
export const sigUrl = (r, a) => `/api/proof-file?id=${encodeURIComponent(r.id)}&file=${encodeURIComponent(a.file)}`;

// What is on file: the line, the signature, who recorded it. canSign: show the button.
export function agreeHtml(r, what, label, canSign) {
  const a = latestAgree(r.agreements, what, label), first = firstOf(r);
  return `<div class="card agree-card"><h2>${esc(first)} agrees the ${esc(label.toLowerCase())}</h2>
    ${a ? `<p class="agree-line"><b>${esc(agreeLine(a))}</b></p>${a.file ? `<img class="agree-sig" src="${sigUrl(r, a)}" alt="${esc(first)}'s signature" loading="lazy">` : ""}<div class="muted">Recorded by ${esc(a.by)}.</div>`
      : `<div class="muted">Not signed yet. Signing is optional. ${esc(first)} can sign on this screen with a finger or the mouse.</div>`}
    ${canSign ? `<div class="row"><button type="button" class="btn ghost" data-agree-open>${a ? "Sign again" : `Ask ${esc(first)} to sign`}</button></div>` : ""}</div>`;
}

let n = 0;
// The dialog. Saves through POST /api/agree; onDone(record) after it is saved. send: a provider form is saved its own way (provformsview.js),
// with the signature as a JPEG because it goes in the PDF.
export function openAgree({ r, what, label, api, send = null, no: startNo = false, onDone = () => {} }) {
  const first = firstOf(r), k = ++n, today = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const dlg = Object.assign(document.createElement("dialog"), { className: "agree-dlg" });
  dlg.setAttribute("aria-labelledby", `ag-h${k}`);
  dlg.innerHTML = `<form method="dialog" class="stack"><div class="row between"><h2 id="ag-h${k}">${send ? esc(label) : `${esc(label)}: does ${esc(first)} agree?`}</h2><button type="button" class="icon-btn" data-x aria-label="Close">✕</button></div>
    <div class="muted">Turn the screen to ${esc(first)}. ${send ? "Signing and not signing are both fine." : "Signing is optional. Your note can be saved without it."}</div>
    <fieldset class="agree-pick"><legend class="sr">What ${esc(first)} wants to do</legend>
      <label class="check"><input type="radio" name="ag" value="sign" checked><span>${esc(first)} signs now</span></label>
      <label class="check"><input type="radio" name="ag" value="no"><span>${esc(first)} chose not to sign</span></label></fieldset>
    <div data-part="sign" class="stack"><label for="ag-name${k}">Name of the person signing</label><input id="ag-name${k}" autocomplete="off" value="${esc(r.name)}">
      <div class="agree-pad-wrap"><canvas class="agree-pad" aria-label="Signature box. Draw the signature here with a finger or the mouse."></canvas></div>
      <div class="row between"><span class="muted">Date: ${esc(today)}</span><button type="button" class="btn ghost" data-clear>Clear</button></div></div>
    <div data-part="no" class="stack" hidden><label for="ag-why${k}">Why not? In a few words</label><textarea id="ag-why${k}" rows="2" placeholder="e.g. Wants to read it again first"></textarea></div>
    <div class="alert" role="alert" hidden></div>
    <div class="row"><button type="button" class="btn" data-save>Save</button><button type="button" class="btn ghost" data-x>Cancel</button></div></form>`;
  document.body.append(dlg);
  dlg.addEventListener("close", () => dlg.remove());
  const $ = (s) => dlg.querySelector(s), canvas = $(".agree-pad"), err = $(".alert");
  dlg.showModal();
  // The canvas is sized to the box it sits in (sharper on high-density screens), on white like paper in light and dark.
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = canvas.offsetWidth * ratio; canvas.height = canvas.offsetHeight * ratio;
  canvas.getContext("2d").scale(ratio, ratio);
  const pad = new SignaturePad(canvas, { backgroundColor: "rgb(255,255,255)", penColor: "rgb(17,17,17)" });
  const mode = () => dlg.querySelector('[name="ag"]:checked').value;
  dlg.querySelectorAll('[name="ag"]').forEach((x) => (x.onchange = () => { $('[data-part="sign"]').hidden = mode() !== "sign"; $('[data-part="no"]').hidden = mode() !== "no"; err.hidden = true; }));
  dlg.querySelectorAll("[data-x]").forEach((b) => (b.onclick = () => dlg.close()));
  $("[data-clear]").onclick = () => pad.clear();
  if (startNo) dlg.querySelector('[name="ag"][value="no"]').click();
  $("[data-save]").onclick = async (e) => {
    const no = mode() === "no", name = $(`#ag-name${k}`).value.trim(), reason = $(`#ag-why${k}`).value.trim();
    const problem = no ? (!reason && "Say why they chose not to sign.") : !name ? "Add the name of the person signing." : pad.isEmpty() && `Ask ${first} to sign in the box, or pick "chose not to sign".`;
    if (problem) { err.textContent = problem; err.hidden = false; return; }
    e.currentTarget.disabled = true;
    try {
      const said = { name: no ? r.name : name, ...(no ? { declined: true, reason } : { image: pad.toDataURL(send ? "image/jpeg" : "image/png") }) };
      const rec = send ? await send(said) : await api("/api/agree", { id: r.id, what, label, ...said });
      dlg.close();
      onDone(rec);
    } catch (x) { err.textContent = x.message; err.hidden = false; e.currentTarget.disabled = false; }
  };
  return dlg;
}

// For the plan's PDF: the line, and the signature as a JPEG picture (pdfwrite.js { img }).
export async function agreeBlocks(r, what, label) {
  const a = latestAgree(r.agreements, what, label);
  if (!a) return [{ h2: `${label}: agreed by the tenant` }, { p: "Not signed yet.", muted: true }];
  const out = [{ h2: `${label}: agreed by the tenant` }, { p: agreeLine(a), bold: true }];
  if (a.file) {
    try {
      const img = new Image();
      img.src = sigUrl(r, a);
      await img.decode();
      const c = Object.assign(document.createElement("canvas"), { width: img.naturalWidth, height: img.naturalHeight }), g = c.getContext("2d");
      g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0);
      const blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.85));
      out.push({ img: new Uint8Array(await blob.arrayBuffer()), w: c.width, h: c.height, width: 180 });
    } catch { out.push({ p: "The signature is on file in Proofs.", muted: true }); } // no signal: the words still go in
  }
  out.push({ p: `Recorded by ${a.by}.`, muted: true });
  return out;
}
