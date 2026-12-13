// Folded sections that remember, per person, which ones they left open. Nothing inside is removed: one tap opens it.
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
let who = "";
export const foldUser = (name) => (who = name ?? "");
const keyOf = (id) => `fold:${who}:${id}`;
export const isOpen = (id, open = false) => { const v = globalThis.localStorage?.getItem(keyOf(id)); return v == null ? open : v === "1"; };
export const remember = (id, open) => globalThis.localStorage?.setItem(keyOf(id), open ? "1" : "0");

// A folded card. title is plain text; hint (optional) says what is inside, so a closed fold still tells you what it holds.
export const fold = (id, title, body, { open = false, hint = "", count = "" } = {}) => `<details class="card fold" data-fold="${esc(id)}"${isOpen(id, open) ? " open" : ""}>
  <summary><b>${esc(title)}</b>${count !== "" ? ` <span class="count">${esc(count)}</span>` : ""}${hint ? ` <span class="muted">${esc(hint)}</span>` : ""}</summary><div class="fold-body stack">${body}</div></details>`;

if (typeof document !== "undefined") {
  // "toggle" does not bubble: listen in the capture phase for every fold on every page.
  document.addEventListener("toggle", (e) => { const d = e.target; if (d.matches?.("details[data-fold]")) remember(d.dataset.fold, d.open); }, true);
  // A "Show all" button elsewhere on the page that opens a fold and goes to it.
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-open-fold]");
    if (!b) return;
    const d = document.querySelector(`details[data-fold="${CSS.escape(b.dataset.openFold)}"]`);
    if (!d) return;
    d.open = true;
    d.scrollIntoView({ block: "start" });
    d.querySelector("summary")?.focus();
  });
}
