// "Read the words": reads the text on a photo of a letter (rent arrears, benefits and so on) on this device only,
// with tesseract.js served by the app (vendor.js). Nothing is sent anywhere and nothing is saved: the worker checks
// the words and copies what they need into a note. The pure parts at the top are shared with the tests.

// Photos only (PDFs have their own viewer). A stored file is needed to read it.
export const canRead = (f) => !!f?.file && /^image\/(png|jpeg|webp)$/.test(f.type ?? "");
// Tidy what the reader found: no runs of spaces, no empty lines in a row, no stray spaces at line ends.
export const tidy = (t) => String(t ?? "").replace(/[ \t]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();

let lib = null;
const loadLib = () => (lib ??= new Promise((ok, no) => {
  const s = Object.assign(document.createElement("script"), { src: "/vendor/tesseract/tesseract.min.js" });
  s.onload = () => ok(window.Tesseract);
  s.onerror = () => { lib = null; s.remove(); no(new Error("The word reader could not load. Check your signal and try again. Once it has loaded, it works with no signal.")); };
  document.head.append(s);
}));

// Every path is on this app, so nothing goes to another site. progress(0-1) as it reads.
export async function readWords(url, progress = () => {}) {
  const T = await loadLib();
  const w = await T.createWorker("eng", 1, { workerPath: "/vendor/tesseract/worker.min.js", corePath: "/vendor/tesseract-core", langPath: "/vendor/tesseract-lang", workerBlobURL: false,
    logger: (m) => m.status === "recognizing text" && progress(m.progress) });
  try { return tidy((await w.recognize(url)).data.text); } finally { await w.terminate(); }
}

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
// The box the worker checks. Never saved into a record: Copy puts it on the clipboard and the worker pastes what they want.
export function readWordsDialog(url, name) {
  const dlg = Object.assign(document.createElement("dialog"), { className: "rw-dlg" });
  dlg.setAttribute("aria-labelledby", "rw-h");
  dlg.innerHTML = `<div class="row between"><h2 id="rw-h">Read the words</h2><button type="button" class="icon-btn" data-close aria-label="Close">✕</button></div>
    <div class="muted">${esc(name)}</div>
    <div class="rw-status" role="status" aria-live="polite">Getting the word reader ready…</div>
    <div class="rw-out" hidden><div class="row between"><label for="rw-text"><b>Words found</b></label><span class="pill AMBER">Check before use</span></div>
      <textarea id="rw-text" rows="10" spellcheck="true"></textarea>
      <div class="muted">Read on this phone only. Nothing was sent or saved. The reader can get words and numbers wrong: check them against the letter, then copy what you need into the note or the "What came out of it" box.</div>
      <div class="row"><button type="button" class="btn" data-copy>Copy the words</button><button type="button" class="btn ghost" data-close>Close</button></div></div>`;
  document.body.append(dlg);
  dlg.addEventListener("close", () => dlg.remove());
  dlg.querySelectorAll("[data-close]").forEach((b) => (b.onclick = () => dlg.close()));
  const status = dlg.querySelector(".rw-status"), box = dlg.querySelector("#rw-text");
  dlg.querySelector("[data-copy]").onclick = async () => {
    try { await navigator.clipboard.writeText(box.value); } catch { box.select(); document.execCommand("copy"); }
    status.textContent = "Copied. Paste it where you need it, and check it first.";
  };
  dlg.showModal();
  readWords(url, (p) => (status.textContent = `Reading the words… ${Math.round(p * 100)}%`)).then((text) => {
    status.textContent = text ? "Done. Check the words below." : "No words found. Try a sharper photo, taken straight on in good light.";
    box.value = text;
    dlg.querySelector(".rw-out").hidden = !text;
    if (text) box.focus();
  }, (e) => { status.textContent = e.message?.startsWith("The word reader") ? e.message : "Could not read the words. Try again, or try a sharper photo."; status.setAttribute("role", "alert"); });
  return dlg;
}
