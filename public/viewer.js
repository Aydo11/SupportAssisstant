// The file viewer: PDFs and photos open over the page, Drive-style, instead of in a new tab.
// It only fetches the same file URLs the page already links to, so the server's access checks still decide who sees what.
// PDFs are drawn by Mozilla pdf.js (Apache-2.0), served by our own server from node_modules (/pdfjs/, server.js), never a CDN.
import { icon } from "/shell.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
// For a link: <a href="/api/proof-file?..."${viewAttrs(name, [["Resident", "Alex"], ...])}>. A plain click opens the viewer; Ctrl-click still opens a tab.
export const viewAttrs = (name, meta = []) => ` data-viewer data-name="${esc(name)}" data-meta="${esc(JSON.stringify(meta))}"`;
const size = (n) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);
const MIN = 0.1, MAX = 8;

let pdfjs = null;
export const loadPdfjs = async () => {
  if (!pdfjs) { pdfjs = await import("/pdfjs/pdf.min.mjs"); pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs"; }
  return pdfjs;
};

// items: [{ url, name, meta: [[label, text], ...] }], plain text only. i: the one to show first.
export function openViewer(items, i = 0) {
  if (!items.length) return;
  const back = document.activeElement, many = items.length > 1;
  const d = Object.assign(document.createElement("dialog"), { className: "vw" });
  d.setAttribute("aria-labelledby", "vw-title");
  const btn = (act, label, ico, extra = "") => `<button type="button" class="vw-btn" data-act="${act}" aria-label="${label}" title="${label}"${extra}>${icon(ico, 22)}</button>`;
  d.innerHTML = `<header class="vw-bar">
      ${btn("close", "Close", "close")}
      <div class="vw-name"><h2 id="vw-title"></h2><span class="vw-pos muted"></span></div>
      <div class="vw-zoom" role="group" aria-label="Zoom">${btn("out", "Zoom out", "minus")}<span class="vw-pct" aria-live="polite"></span>${btn("in", "Zoom in", "add")}${btn("fit", "Fit to width", "fit")}</div>
      <a class="vw-btn" data-dl aria-label="Download" title="Download">${icon("download", 22)}</a>
      <a class="vw-btn" data-tab target="_blank" rel="noopener" aria-label="Open in new tab" title="Open in new tab">${icon("open", 22)}</a>
      ${btn("info", "Details", "info", ' aria-expanded="false" aria-controls="vw-info"')}
    </header>
    <div class="vw-body">
      <div class="vw-stage" tabindex="0"></div>
      ${many ? `${btn("prev", "Previous file", "back", ' data-side="l"')}${btn("next", "Next file", "chevron", ' data-side="r"')}` : ""}
      <aside class="vw-info" id="vw-info" aria-labelledby="vw-info-h" hidden><div class="vw-info-top"><h3 id="vw-info-h">Details</h3>${btn("info", "Close details", "close")}</div><dl class="dl"></dl></aside>
    </div>
    <footer class="vw-pages" hidden>${btn("pgup", "Previous page", "back")}<span class="vw-pg" aria-live="polite"></span>${btn("pgdn", "Next page", "chevron")}</footer>`;
  document.body.append(d);
  const $ = (s) => d.querySelector(s), stage = $(".vw-stage"), info = $(".vw-info");
  let at = i, load = 0, blobUrl = "", view = null; // view: the open file's zoom controls

  const setInfo = (open) => { info.hidden = !open; d.querySelectorAll('[data-act="info"]').forEach((b) => b.hasAttribute("aria-expanded") && b.setAttribute("aria-expanded", open)); };
  setInfo(matchMedia("(min-width: 1000px)").matches);

  async function show(n) {
    at = (n + items.length) % items.length;
    const it = items[at], me = ++load;
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    blobUrl = ""; view = null;
    $("#vw-title").textContent = it.name;
    $(".vw-pos").textContent = many ? `${at + 1} of ${items.length}` : "";
    Object.assign($("[data-dl]"), { href: it.url, download: it.name });
    $("[data-tab]").href = it.url;
    const rows = (extra) => ($(".vw-info dl").innerHTML = [...(it.meta ?? []), ...extra].map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v || "To confirm")}</dd>`).join(""));
    rows([]);
    $(".vw-pages").hidden = true;
    $(".vw-zoom").hidden = true;
    stage.className = "vw-stage";
    stage.innerHTML = `<div class="vw-msg muted" role="status">Loading ${esc(it.name)}…</div>`;
    try {
      const res = await fetch(it.url);
      if (me !== load) return;
      if (!res.ok) throw new Error((await res.text()).slice(0, 300) || "This file could not be opened.");
      const blob = await res.blob();
      if (me !== load) return;
      blobUrl = URL.createObjectURL(blob);
      $("[data-dl]").href = blobUrl; // no second download, and no second line in the access log
      if (blob.type === "application/pdf") {
        const lib = await loadPdfjs(), doc = await lib.getDocument({ data: await blob.arrayBuffer() }).promise;
        if (me !== load) return doc.destroy();
        rows([["Type", `PDF, ${doc.numPages} page${doc.numPages === 1 ? "" : "s"}`], ["Size", size(blob.size)]]);
        view = await pdfView(lib, doc, me);
      } else if (blob.type.startsWith("image/")) {
        const img = new Image();
        img.src = blobUrl; img.alt = it.name; img.draggable = false;
        await img.decode();
        if (me !== load) return;
        rows([["Type", `Photo, ${img.naturalWidth} × ${img.naturalHeight}`], ["Size", size(blob.size)]]);
        view = imageView(img);
      } else throw new Error("This kind of file can't be shown here. Use Download or Open in new tab.");
      $(".vw-zoom").hidden = false;
    } catch (err) {
      if (me !== load) return;
      stage.innerHTML = `<div class="vw-msg" role="alert"><b>Could not show this file.</b><br>${esc(err.message === "Failed to fetch" ? "No connection. Check your internet and try again." : err.message)}</div>`;
    }
  }

  // ---------- Photos: wheel, pinch and buttons zoom; drag pans; swipe moves file when not zoomed in ----------
  function imageView(img) {
    stage.classList.add("img");
    stage.replaceChildren(img);
    const W = () => stage.clientWidth, H = () => stage.clientHeight, nw = img.naturalWidth, nh = img.naturalHeight;
    let s = 1, x = 0, y = 0;
    const fitAll = () => Math.min(W() / nw, H() / nh, 1);
    const clamp = () => {
      const w = nw * s, h = nh * s;
      x = w <= W() ? (W() - w) / 2 : Math.min(0, Math.max(W() - w, x));
      y = h <= H() ? (H() - h) / 2 : Math.min(0, Math.max(H() - h, y));
      img.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
      $(".vw-pct").textContent = `${Math.round(s * 100)}%`;
    };
    const zoomAt = (to, cx = W() / 2, cy = H() / 2) => { to = Math.min(MAX, Math.max(Math.min(MIN, fitAll()), to)); x = cx - ((cx - x) * to) / s; y = cy - ((cy - y) * to) / s; s = to; clamp(); };
    const fit = (width) => { s = width ? W() / nw : fitAll(); x = 0; y = 0; clamp(); };
    fit();
    stage.onwheel = (e) => { e.preventDefault(); const r = stage.getBoundingClientRect(); zoomAt(s * Math.exp(-e.deltaY / 400), e.clientX - r.left, e.clientY - r.top); };
    const pts = new Map();
    let start = null;
    stage.onpointerdown = (e) => {
      stage.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const [a, b] = [...pts.values()];
      start = { a, s, x, y, swipe: pts.size === 1 && s <= fitAll() + 0.001, dist: b && Math.hypot(a.x - b.x, a.y - b.y) };
    };
    stage.onpointermove = (e) => {
      if (!pts.has(e.pointerId) || !start) return;
      const p0 = pts.get(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2 && start.dist) {
        const [a, b] = [...pts.values()], r = stage.getBoundingClientRect();
        zoomAt((start.s * Math.hypot(a.x - b.x, a.y - b.y)) / start.dist, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
      } else if (pts.size === 1 && !start.swipe) { x += e.clientX - p0.x; y += e.clientY - p0.y; clamp(); }
    };
    stage.onpointerup = stage.onpointercancel = (e) => {
      if (start?.swipe && pts.size === 1 && e.type === "pointerup") swiped(e.clientX - start.a.x, e.clientY - start.a.y);
      pts.delete(e.pointerId);
      start = null;
    };
    stage.ondblclick = (e) => { const r = stage.getBoundingClientRect(); s > fitAll() + 0.001 ? fit() : zoomAt(s * 2.5, e.clientX - r.left, e.clientY - r.top); };
    return { zoom: (k) => zoomAt(s * k), fit: () => fit(true), reset: () => fit(), resize: () => clamp() };
  }

  // ---------- PDFs: every page in one scrolling column, with a text layer so words can be selected and copied ----------
  async function pdfView(lib, doc, me) {
    stage.classList.add("pdf");
    stage.replaceChildren();
    // shortcut: draws every page at each zoom, fine for letters and forms of a few pages; draw only visible pages if long PDFs become common.
    const pages = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n), box = Object.assign(document.createElement("div"), { className: "vw-page" });
      box.setAttribute("role", "region"); box.setAttribute("aria-label", `Page ${n} of ${doc.numPages}`);
      stage.append(box);
      pages.push({ page, box });
    }
    let s = 1, drawn = 0;
    const fitW = () => (stage.clientWidth - 2 * parseFloat(getComputedStyle(stage).paddingLeft)) / pages[0].page.getViewport({ scale: 1 }).width;
    async function draw(to) {
      const ratio = stage.scrollTop / (stage.scrollHeight || 1), mine = ++drawn;
      s = Math.min(MAX, Math.max(MIN, to));
      $(".vw-pct").textContent = `${Math.round(s * 100)}%`;
      for (const { page, box } of pages) {
        const vp = page.getViewport({ scale: s }), dpr = window.devicePixelRatio || 1, canvas = document.createElement("canvas"), text = Object.assign(document.createElement("div"), { className: "textLayer" });
        canvas.width = Math.floor(vp.width * dpr); canvas.height = Math.floor(vp.height * dpr);
        box.style.cssText = `width:${vp.width}px;height:${vp.height}px;--total-scale-factor:${s}`;
        await page.render({ canvas, canvasContext: canvas.getContext("2d"), viewport: vp, transform: dpr === 1 ? null : [dpr, 0, 0, dpr, 0, 0] }).promise;
        if (mine !== drawn || me !== load) return;
        box.replaceChildren(canvas, text);
        new lib.TextLayer({ textContentSource: page.streamTextContent(), container: text, viewport: vp }).render().catch(() => {}); // selectable text is a bonus: the page still shows without it
      }
      stage.style.touchAction = stage.scrollWidth > stage.clientWidth ? "pan-x pan-y" : "pan-y";
      stage.scrollTop = ratio * stage.scrollHeight;
    }
    const current = () => { const mid = stage.scrollTop + stage.clientHeight / 3; let c = 0; pages.forEach((p, k) => p.box.offsetTop <= mid && (c = k)); return c; };
    const label = () => { const c = current(); $(".vw-pg").textContent = `Page ${c + 1} of ${pages.length}`; $('[data-act="pgup"]').disabled = c === 0; $('[data-act="pgdn"]').disabled = c === pages.length - 1; };
    stage.onscroll = label;
    $(".vw-pages").hidden = false;
    await draw(Math.min(fitW(), 1.5));
    label();
    stage.onwheel = (e) => { if (e.ctrlKey) { e.preventDefault(); draw(s * Math.exp(-e.deltaY / 300)); } };
    let start = null; // swipe left or right moves file, when the page fits the width
    stage.onpointerdown = (e) => { start = e.pointerType === "mouse" || stage.scrollWidth > stage.clientWidth ? null : { x: e.clientX, y: e.clientY }; };
    stage.onpointerup = (e) => { if (start) swiped(e.clientX - start.x, e.clientY - start.y); start = null; };
    stage.onpointercancel = () => (start = null);
    return { zoom: (k) => draw(s * k), fit: () => draw(fitW()), reset: () => draw(fitW()), page: (k) => { const c = Math.max(0, Math.min(pages.length - 1, current() + k)); stage.scrollTop = pages[c].box.offsetTop - 16; } };
  }

  const swiped = (dx, dy) => { if (many && Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) show(at + (dx < 0 ? 1 : -1)); };
  const close = () => d.close();
  d.addEventListener("close", () => { load++; if (blobUrl) URL.revokeObjectURL(blobUrl); removeEventListener("resize", onResize); d.remove(); back?.focus?.(); });
  const onResize = () => view?.resize?.();
  addEventListener("resize", onResize);
  d.onclick = (e) => {
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (act === "close") close();
    else if (act === "info") setInfo(info.hidden);
    else if (act === "prev" || act === "next") show(at + (act === "next" ? 1 : -1));
    else if (act === "in" || act === "out") view?.zoom(act === "in" ? 1.25 : 0.8);
    else if (act === "fit") view?.fit();
    else if (act === "pgup" || act === "pgdn") view?.page?.(act === "pgdn" ? 1 : -1);
  };
  d.onkeydown = (e) => {
    if (e.target.closest("input,select,textarea") || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = { ArrowLeft: "prev", ArrowRight: "next", "+": "in", "=": "in", "-": "out", 0: "fit" }[e.key];
    if (!k || ((k === "prev" || k === "next") && !many)) return;
    e.preventDefault();
    if (k === "prev" || k === "next") show(at + (k === "next" ? 1 : -1));
    else if (k === "fit") view?.reset();
    else view?.zoom(k === "in" ? 1.25 : 0.8);
  };
  d.showModal(); // a modal dialog: the page behind can't be reached, and Esc closes it
  $('[data-act="close"]').focus();
  show(at);
}

// Any link marked with viewAttrs opens here. Next and previous go through the other marked links in the same list, page section or dialog.
document.addEventListener("click", (e) => {
  const a = e.target.closest?.("a[data-viewer]");
  if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  const scope = a.closest("[data-viewer-list], dialog, main") ?? document, seen = new Map();
  for (const x of scope.querySelectorAll("a[data-viewer]")) {
    const url = x.getAttribute("href");
    if (!seen.has(url)) { let meta = []; try { meta = JSON.parse(x.dataset.meta || "[]"); } catch {} seen.set(url, { url, name: x.dataset.name || x.textContent.trim() || "File", meta }); }
  }
  const items = [...seen.values()];
  openViewer(items, items.findIndex((it) => it.url === a.getAttribute("href")));
});
