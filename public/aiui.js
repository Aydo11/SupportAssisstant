// Small helpers shared by the AI-first screens (flags.js, search.js, digest.js).
import { user } from "/shell.js";

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const who = () => { const u = user(); return { role: u.role, name: u.name }; };
// The server knows who is asking from the sign-in session, and scopes and logs by that.
export async function post(path, body = {}) {
  const res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (res.status === 401) location.reload(); // signed out or expired: back to the sign-in page
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}
export const checkThis = (extra = "") => `<div class="ai-check" role="note"><b>Check this.</b> AI can be wrong. ${esc(extra || "Open the sources and check them before you act on it.")}</div>`;
export const spinner = (text) => `<div class="row muted"><div class="spin sm"></div>${esc(text)}</div>`;

// Remember what to highlight on the next page (a sentence, a proof name, flagged words), then go there.
export const jump = (href, text) => { if (text) sessionStorage.setItem("hl", text); if (location.hash === href) highlight(); else location.hash = href; };

// Called after every page render: marks the remembered text and scrolls to it. Works across flag marks.
export function highlight(root = document.getElementById("app")) {
  const text = sessionStorage.getItem("hl");
  if (!text) return;
  sessionStorage.removeItem("hl");
  const nodes = [], walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) if (!n.parentElement.closest("script,style,textarea,.fl-chip")) nodes.push(n);
  const all = nodes.map((n) => n.nodeValue).join(""), start = all.toLowerCase().indexOf(text.toLowerCase());
  if (start < 0) return;
  let pos = 0, first;
  for (const n of nodes) {
    const from = Math.max(start, pos), to = Math.min(start + text.length, pos + n.nodeValue.length), at = pos;
    pos += n.nodeValue.length;
    if (from >= to) continue;
    const range = document.createRange();
    range.setStart(n, from - at);
    range.setEnd(n, to - at);
    const mark = Object.assign(document.createElement("mark"), { className: "hit" });
    range.surroundContents(mark);
    first ??= mark;
  }
  first?.scrollIntoView({ block: "center" });
}

// Text with some spans wrapped: spans [{ start, end, cls, title, id }], non-overlapping after sorting.
export function marked(text, spans) {
  let out = "", at = 0;
  for (const s of [...spans].sort((a, b) => a.start - b.start)) {
    if (s.start < at) continue;
    out += esc(text.slice(at, s.start)) + `<mark class="${s.cls}" title="${esc(s.title)}"${s.id ? ` data-flag="${s.id}"` : ""}>${esc(text.slice(s.start, s.end))}</mark>`;
    at = s.end;
  }
  return out + esc(text.slice(at));
}
