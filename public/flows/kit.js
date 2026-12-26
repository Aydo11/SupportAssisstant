// Small shared pieces for the flow workspaces in this folder (public/flows/*.js). No DOM needed to import: tests run in Node.

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const list = (a) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`);
export const WHO = { tenant: "Tenant", worker: "Worker", both: "Both" };

// ---------- Never keep numbers or passwords ----------
// 5+ digits in a row (spaces or dashes between allowed): account, card, sort code, NI, passport, phone, share code numbers.
// NI number shape (AB 12 34 56 C), a 9-character share code (ABC 123 XYZ, with at least one digit), or "password is …".
const LONG_DIGITS = /\d(?:[\s-]?\d){4,}/;
const NI = /\b[A-Z]{2}\s?\d{2}\s?\d{2}\s?\d{2}\s?[A-D]\b/i;
const SHARE = /\b(?=[A-Z0-9 ]*\d)[A-Z0-9]{3}\s[A-Z0-9]{3}\s[A-Z0-9]{3}\b/i;
const SECRET = /\b(password|passcode|pin|pass word|memorable word)\b\s*(is|was|:|=)/i;
export const REFUSED = "Please leave out long numbers, codes and passwords. We never keep those here.";
export const unsafe = (t) => LONG_DIGITS.test(t) || NI.test(t) || SHARE.test(t) || SECRET.test(t);
// Trimmed, cut to max. null = refused (nothing is kept), "" = empty.
export function clean(text, max = 120) {
  const t = String(text ?? "").replace(/\s+/g, " ").trim().slice(0, max);
  return unsafe(t) ? null : t;
}
const today = () => new Date().toISOString().slice(0, 10);
export const isoDay = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v ?? "") ? v : "");
export const ukDay = (iso) => (isoDay(iso) ? new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }) : "");
export const overdue = (iso, now = today()) => !!isoDay(iso) && iso < now;

// ---------- Bits of HTML ----------
// Buttons that act like chips. data-k = what changes, data-v = the value. on: one value or an array.
export const chips = (k, items, on, label, extra = "") => `<div class="chips fl-chips" role="group" aria-label="${esc(label)}">${items.map(([v, w]) =>
  `<button type="button" class="chip" data-k="${esc(k)}" data-v="${esc(v)}"${extra} aria-pressed="${Array.isArray(on) ? on.includes(v) : on === v}">${esc(w)}</button>`).join("")}</div>`;
// The same for a game inside a built-in topic (payday.js, job-match.js): the frame hands each tap to the game's on(k, v).
export const tap = (k, v, words, cls = "btn ghost", extra = "") => `<button type="button" class="${cls}" data-act="game" data-v="${esc(k)}:${esc(v)}"${extra}>${words}</button>`;
export const taps = (k, items, on, label) => `<div class="chips tap" role="group" aria-label="${esc(label)}">${items.map(([v, w]) => tap(k, v, esc(w), "chip", ` aria-pressed="${Array.isArray(on) ? on.includes(v) : on === v}"`)).join("")}</div>`;
export const pairs = (a) => a.map((x) => [x, x]);
export const field = (id, label, value = "", extra = "") => `<div class="act-f fl-f"><label class="label" for="${id}">${esc(label)}</label><input id="${id}" value="${esc(value)}" autocomplete="off" ${extra}></div>`;
export const area = (id, label, value = "", extra = "") => `<div class="act-f fl-f"><label class="label" for="${id}">${esc(label)}</label><textarea id="${id}" rows="2" ${extra}>${esc(value)}</textarea></div>`;
// One everyday object, same style for every card: 96x96, round 3px outline in the ink colour, soft fills from the theme.
export const art = (body) => `<svg class="fl-art" viewBox="0 0 96 96" width="96" height="96" aria-hidden="true" focusable="false" fill="none" stroke="var(--ink-strong)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

// "Add this as an action" from inside a workspace. kind (referral | booking | application | contact) = only drafted until
// the worker separately confirms it in the frame. Fields: #<id>-what, -when; who chips data-k="<id>-who".
export function actionBox(id, { what = "", kind = "", who = "tenant", label = "Add this as an action" } = {}) {
  return `<div class="fl-action" data-action="${esc(id)}" data-kind="${esc(kind)}">
    ${field(`${id}-what`, "What will happen?", what, 'maxlength="160"')}
    <div class="label">Who does it?</div>${chips(`${id}-who`, [["tenant", "Me"], ["worker", "Worker"], ["both", "Both of us"]], who, "Who does it?")}
    ${field(`${id}-when`, "By when? (optional)", "", 'type="date"')}
    ${kind ? '<p class="muted fl-small">This stays as a draft until your worker confirms it really happened.</p>' : ""}
    <button type="button" class="btn" data-k="add-action" data-v="${esc(id)}">${esc(label)}</button></div>`;
}
// Read the box, keep the action in state.actions and pass it to the frame. Returns a message.
export function takeAction(root, state, ctx, id) {
  const box = root.querySelector(`[data-action="${id}"]`), what = clean(box?.querySelector(`#${id}-what`)?.value, 160);
  if (what === null) return REFUSED;
  if (!what) return "Write what will happen first.";
  const who = box.querySelector(`[data-k="${id}-who"][aria-pressed="true"]`)?.dataset.v ?? "tenant";
  const kind = box.dataset.kind || "", a = { what, who, when: isoDay(box.querySelector(`#${id}-when`)?.value), status: kind ? "drafted" : "discussed", ...(kind && { kind }) };
  (state.actions ??= []).push(a);
  ctx.addAction?.(a);
  return `Added: ${what}.${kind ? " It is a draft until your worker confirms it." : ""}`;
}

// Hook a workspace up once. on(k, v, el) runs for taps (data-k) and for changed inputs (k = the input's id, v = its value);
// return a message string or true to save and redraw (focus is put back on the same control), false/undefined to do nothing.
export function wireFlow(root, flow, state, ctx) {
  if (root._fl) { Object.assign(root._fl, { state, ctx }); return; }
  root._fl = { state, ctx };
  const say = Object.assign(document.createElement("p"), { className: "fl-msg muted" });
  say.setAttribute("role", "status");
  root.append(say);
  const draw = (focusSel) => {
    const { state: s, ctx: c } = root._fl, old = root.querySelector(".fl");
    const box = document.createElement("div");
    box.innerHTML = flow.view(s, c);
    old ? old.replaceWith(...box.childNodes) : root.prepend(...box.childNodes);
    // The control is gone (a step moved on): go to the part marked data-focus, else the workspace, so keyboard users keep their place.
    const f = (focusSel && root.querySelector(focusSel)) || root.querySelector("[data-focus]") || root.querySelector(".fl");
    f?.focus({ preventScroll: !!(focusSel && f.matches(focusSel)) });
    root.querySelectorAll("[data-landed]").forEach((x) => setTimeout(() => x.removeAttribute("data-landed"), 900));
  };
  const run = (k, v, el) => {
    const { state: s, ctx: c } = root._fl;
    const out = k === "add-action" ? takeAction(root, s, c, v) : flow.on(k, v, s, c, el, root);
    if (!out) return;
    c.save?.();
    if (!root.contains(say)) root.append(say);
    say.textContent = typeof out === "string" ? out : "";
    // Redraw after the event settles, so Tab out of a changed box keeps focus where the person went. A box still being
    // typed in (a date fires change mid-typing) is redrawn only when they leave it.
    const go = () => setTimeout(() => {
      const a = root.contains(document.activeElement) ? document.activeElement : el;
      const sel = a.id ? `#${CSS.escape(a.id)}` : a.dataset?.k ? `[data-k="${CSS.escape(a.dataset.k)}"][data-v="${CSS.escape(a.dataset.v ?? "")}"]` : "";
      draw(sel);
    });
    if (el.matches?.("input, textarea") && document.activeElement === el) el.addEventListener("blur", go, { once: true });
    else go();
  };
  root.addEventListener("click", (e) => { const b = e.target.closest("button[data-k]"); if (b && root.contains(b) && !b.disabled) run(b.dataset.k, b.dataset.v, b); });
  root.addEventListener("change", (e) => { const t = e.target; if (t.id && !t.closest(".fl-action")) run(t.id, t.value, t); });
  root.addEventListener("keydown", (e) => { const t = e.target; if (e.key === "Enter" && t.tagName === "INPUT" && t.dataset.enter) { e.preventDefault(); root.querySelector(`[data-k="${CSS.escape(t.dataset.enter)}"]`)?.click(); } });
}
