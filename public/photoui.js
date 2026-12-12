// Photo picker for the profile panel (resident, with consent) and Settings (your own avatar, no consent step).
// The photo is cropped to a square and resized to 256px in the browser; redrawing it on a canvas drops EXIF (location etc.).
import { ask } from "/ask.js";
import { icon } from "/shell.js";
import { post } from "/aiui.js";
import { PHOTO_TYPES, PHOTO_MAX } from "/photo.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const nice = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export async function squarePhoto(file, size = 256) {
  if (!PHOTO_TYPES.includes(file.type)) throw new Error("Use a JPEG, PNG or WebP photo.");
  if (file.size > PHOTO_MAX) throw new Error("The photo is over 5 MB.");
  const img = await createImageBitmap(file, { imageOrientation: "from-image" }), side = Math.min(img.width, img.height);
  const c = Object.assign(document.createElement("canvas"), { width: size, height: size });
  c.getContext("2d").drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
  return c.toDataURL("image/jpeg", 0.88);
}

// host: element to fill. face: current avatar HTML. o: { path, body, consent, current, done }.
export function photoPicker(host, face, o) {
  const phone = matchMedia("(pointer: coarse)").matches;
  host.innerHTML = `<div class="pp">${face}
    <div class="pp-acts">${phone ? `<button type="button" class="btn ghost sm" data-pick="cam">${icon("camera", 18)} Take photo</button>` : ""}
      <button type="button" class="btn ghost sm" data-pick="file">${icon("upload", 18)} ${o.current ? "Replace photo" : phone ? "Choose photo" : "Add photo"}</button>
      ${o.current ? `<button type="button" class="btn ghost sm" data-op="remove">Remove photo</button>${o.consent ? `<button type="button" class="btn ghost sm" data-op="withdraw">Consent withdrawn</button>` : ""}` : ""}</div>
    ${o.current && o.consent ? `<div class="muted">Consent recorded by ${esc(o.current.consentBy)}, ${esc(nice(o.current.consentAt))}.</div>` : ""}
    <input type="file" class="sr" tabindex="-1" aria-hidden="true" data-in="cam" accept="image/*" capture="user"><input type="file" class="sr" tabindex="-1" aria-hidden="true" data-in="file" accept="image/jpeg,image/png,image/webp">
    <form class="pp-confirm" hidden><img class="avatar xxl" alt="New photo, cropped to a square">
      ${o.consent ? `<label class="check"><input type="checkbox" required><span>The resident agreed to their photo being used in this app</span></label>` : ""}
      <div class="row"><button class="btn sm">Save photo</button><button type="button" class="btn ghost sm" data-cancel>Cancel</button></div></form>
    <div class="pp-msg" role="status"></div></div>`;
  const form = host.querySelector(".pp-confirm"), msg = host.querySelector(".pp-msg");
  const say = (t, err) => (msg.innerHTML = t ? `<div class="${err ? "alert" : "muted"}"${err ? ' role="alert"' : ""}>${esc(t)}</div>` : "");
  let data = "";
  host.querySelectorAll("[data-pick]").forEach((b) => (b.onclick = () => host.querySelector(`[data-in="${b.dataset.pick}"]`).click()));
  host.querySelectorAll("[data-in]").forEach((inp) => (inp.onchange = async () => {
    const f = inp.files[0];
    inp.value = "";
    if (!f) return;
    try { data = await squarePhoto(f); } catch (e) { return say(e.message || "That photo could not be read.", true); }
    say("");
    form.querySelector("img").src = data;
    form.hidden = false;
    (form.querySelector("input") ?? form.querySelector("button")).focus();
  }));
  form.querySelector("[data-cancel]").onclick = () => { form.hidden = true; data = ""; };
  form.onsubmit = async (e) => {
    e.preventDefault();
    try { await post(o.path, { ...o.body, op: "upload", type: "image/jpeg", data: data.split(",")[1], consent: o.consent ? form.querySelector("[type=checkbox]").checked : undefined }); o.done(); }
    catch (err) { say(err.message, true); }
  };
  host.querySelectorAll("[data-op]").forEach((b) => (b.onclick = async () => {
    if (b.dataset.op === "withdraw" && !(await ask({ title: "Record that consent was withdrawn?", text: "The photo will be hidden. The file is kept on record.", ok: "Record it" }))) return;
    try { await post(o.path, { ...o.body, op: b.dataset.op }); o.done(); } catch (err) { say(err.message, true); }
  }));
}
