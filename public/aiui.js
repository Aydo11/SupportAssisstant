// Small helpers shared by the AI-first screens (flags.js, search.js, digest.js).
import { user } from "/shell.js";
import { workingHtml, aiTrouble, AI_BUSY, AI_NO_SIGNAL } from "/working.js";
export { aiTrouble, AI_BUSY, AI_NO_SIGNAL };

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const who = () => { const u = user(); return { role: u.role, name: u.name }; };
// The server knows who is asking from the sign-in session, and scopes and logs by that.
export async function post(path, body = {}) {
  const res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (res.status === 401) location.reload(); // signed out or expired: back to the sign-in page
  const data = await res.json();
  if (!res.ok) throw Object.assign(new Error(data.error || "Request failed"), { status: res.status, ai: !!data.ai });
  return data;
}
// When the AI is busy, broken or there is no signal: one kind message, never raw error text, and a way on (Try again or
// Type it yourself). A plain "do this first" message from the server (status 400) is shown as it is.
export const troubleHtml = (e, { retry = true, typeIt = true } = {}) => `<div class="ai-trouble" role="status"><p>${esc(aiTrouble(e))}</p>${retry || typeIt ? `<div class="row">${retry ? `<button type="button" class="btn sm" data-retry>Try again</button>` : ""}${typeIt ? `<button type="button" class="btn ghost sm" data-typeit>Type it yourself</button>` : ""}</div>` : ""}</div>`;
// host: where troubleHtml went. retry(): run it again. box: the box to type in instead (Type it yourself focuses it).
export function wireTrouble(host, { retry, box }) {
  host.querySelector("[data-retry]")?.addEventListener("click", retry);
  host.querySelector("[data-typeit]")?.addEventListener("click", () => { host.innerHTML = ""; box?.focus(); box?.scrollIntoView({ block: "center" }); });
}
export const checkThis = (extra = "") => `<div class="ai-check" role="note"><b>Check this.</b> AI can be wrong. ${esc(extra || "Open the sources and check them before you act on it.")}</div>`;
// Every AI wait looks the same: the processing card (working.js). Rendered as a string here, it starts ticking once on the page.
export const spinner = (text) => workingHtml([text], true);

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

// Elaborate's questions as quick answers: a small box under each question, then "Add and rewrite" runs Elaborate again with
// the answers added as facts, so the text grows from real information. Skip keeps the current version. Never part of the text.
export const quickAsks = (qs) => (qs?.length ? `<div class="qa" role="group" aria-label="Answer to make it fuller">${qs.map((q, i) => { const id = `qa-${Date.now().toString(36)}-${i}`; return `<label class="qa-q" for="${id}">${esc(q)}</label><input id="${id}" data-nokeep data-qa="${esc(q)}" placeholder="Your answer (leave blank to skip)">`; }).join("")}
  <div class="row"><button type="button" class="btn sm" data-qa-go>Add and rewrite</button><button type="button" class="btn ghost sm" data-qa-skip>Skip</button></div></div>` : "");
export const quickAnswers = (root) => [...root.querySelectorAll("[data-qa]")].map((x) => ({ q: x.dataset.qa, a: x.value.trim() })).filter((x) => x.a);
// Wire one quick-answer block. rewrite(answers) runs Elaborate again; earlier answers are kept so each run has them all.
export function wireAsks(root, rewrite) {
  const box = root.querySelector(".qa");
  if (!box) return;
  box.querySelector("[data-qa-skip]").onclick = () => box.remove();
  box.querySelector("[data-qa-go]").onclick = () => { const a = quickAnswers(box); if (!a.length) return box.querySelector("[data-qa]").focus(); rewrite(a); };
  box.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.matches("[data-qa]")) { e.preventDefault(); box.querySelector("[data-qa-go]").click(); } });
}

// The first time a worker taps any AI button: a short, plain explainer, once per person on this device. Then the tap goes on.
export const AI_INTRO = ["The AI can be wrong.", "It only uses what you tell it.", "Check every line.", "You sign it, not the AI."];
export const AI_TRIGGERS = ".ai-box-btn, [data-el], [data-el-all], .asst-fab, .lv-ai, #fix-all, [data-ai], [data-ai-on], [data-ai-help], [data-ask-ai], #gq-ai, #tell-go, #go";
const key = () => `aiIntro:${who().name}`;
// Shows the explainer now if this worker has not seen it. then(): after Got it. false when it is not shown.
export function aiIntroNow(then = () => {}) {
  if (!who().name || localStorage.getItem(key()) || document.querySelector("dialog.ai-intro")) return false;
  const d = document.createElement("dialog");
  d.className = "ai-intro";
  d.setAttribute("aria-labelledby", "ai-intro-h");
  d.innerHTML = `<form method="dialog" class="stack"><h2 id="ai-intro-h">Before you use the AI</h2>
    <ul class="brief">${AI_INTRO.map((x) => `<li><b>${esc(x)}</b></li>`).join("")}</ul>
    <p class="muted">The AI helps you put your own words into sentences. It never signs, saves or sends anything by itself. If it gets something wrong, change it or tap Keep mine.</p>
    <button class="btn big-btn" value="ok">Got it</button></form>`;
  document.body.append(d);
  localStorage.setItem(key(), "1"); // seen once it shows: it never comes back, even if the page is left with it open
  d.addEventListener("close", () => { d.remove(); then(); });
  d.showModal();
  return true;
}
export function aiIntroOnce() {
  document.addEventListener("click", (e) => {
    const b = e.target.closest?.(AI_TRIGGERS);
    if (!b || !aiIntroNow(() => { if (b.isConnected) { b.focus(); b.click(); } })) return;
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);
}
