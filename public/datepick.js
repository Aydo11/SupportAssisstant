// Date, time and length pickers for the session flow: chips first, a calendar sheet for anything else.
// Each picker keeps its value in a hidden input (YYYY-MM-DD, HH:MM or minutes), so stored data and server checks are unchanged.
// Usage: put dateField(...) / timeField(...) / lengthField(...) in the page HTML, then call wirePickers(root) once it is in the DOM.
import { localIso, addDays, dayWords, roundTo5 } from "./timeline.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const cfgs = new Map(); // id → field settings, read when the field is wired
const LONG = (iso) => new Date(`${iso}T12:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

const chip = (v, label, sel, extra = "") => `<button type="button" class="chip dp-chip" data-v="${esc(v)}" aria-pressed="${sel}"${extra}>${esc(label)}</button>`;
const shell = (id, label, inner, value) => `<div class="dp" data-dp="${esc(id)}"><div class="label" id="${esc(id)}-l">${esc(label)}</div>
  <div class="chips tap" role="group" aria-labelledby="${esc(id)}-l">${inner}</div><div class="dp-words muted" aria-live="polite"></div>
  <input type="hidden" id="${esc(id)}" value="${esc(value)}"></div>`;

// chips: [{ label, value }]; rule(iso) → "" or why it cannot be picked; marks: { dots: Set of dates, flags: Map date → label }
export function dateField({ id, label, value = "", chips = [], other = "Other date…", rule = () => "", marks = {} }) {
  cfgs.set(id, { kind: "date", chips, rule, marks });
  return shell(id, label, `${chips.map((c) => chip(c.value, c.label, c.value === value, rule(c.value) ? ` aria-disabled="true" title="${esc(rule(c.value))}"` : "")).join("")}${chip("", other, false, " data-cal")}`, value);
}
// chips: [{ label, time }]; "Now" (rounded to 5 minutes) comes first when now is given, then a 24-hour hour:minute picker in 5-minute steps.
export function timeField({ id, label, value = "", chips = [], now }) {
  cfgs.set(id, { kind: "time" });
  const sel = (part, opts) => `<select data-part="${part}" aria-label="${part === "h" ? "Hour" : "Minutes"}"><option value="">--</option>${opts.map((o) => `<option>${o}</option>`).join("")}</select>`;
  const hours = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0")), mins = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, "0"));
  return shell(id, label, `${now ? chip(now, `Now ${now}`, value === now, " data-now") : ""}${chips.map((c) => chip(c.time, c.label, c.time === value)).join("")}
    <span class="dp-hm">${sel("h", hours)}<b>:</b>${sel("m", mins)}</span>`, value);
}
export function lengthField({ id, label, value = "", options = [10, 15, 20, 30, 45, 60, 75, 90] }) {
  cfgs.set(id, { kind: "length" });
  return shell(id, label, options.map((m) => chip(String(m), `${m} min`, String(m) === String(value))).join(""), value);
}

export function wirePickers(root, onChange = () => {}) {
  root.querySelectorAll("[data-dp]").forEach((box) => {
    const id = box.dataset.dp, cfg = cfgs.get(id), input = box.querySelector(`#${CSS.escape(id)}`), words = box.querySelector(".dp-words");
    if (!cfg || box.dataset.wired) return;
    box.dataset.wired = 1;
    const draw = () => {
      const v = input.value;
      box.querySelectorAll(".dp-chip[data-v]:not([data-cal])").forEach((b) => b.setAttribute("aria-pressed", String(!!v && b.dataset.v === v)));
      if (cfg.kind === "time") { const [h = "", m = ""] = v.split(":"); const ms = box.querySelector('[data-part="m"]'); if (m && ![...ms.options].some((o) => o.value === m)) ms.add(new Option(m, m), [...ms.options].find((o) => o.value > m) ?? null); box.querySelector('[data-part="h"]').value = h; ms.value = m; } // 10:02 shows as 10:02
      words.textContent = !v ? "Not set" : cfg.kind === "date" ? dayWords(v) : cfg.kind === "length" ? `${v} minutes` : v;
    };
    input.addEventListener("change", draw); // a value filled in by code (e.g. suggested next steps) shows too
    const set = (v) => {
      const why = cfg.rule?.(v);
      if (why) { words.textContent = why; return; }
      input.value = v;
      input.dispatchEvent(new Event("input", { bubbles: true })); // the session page's keep() saves it
      draw();
      onChange(id, v);
    };
    box.querySelectorAll(".dp-chip").forEach((b) => (b.onclick = () => {
      if (b.hasAttribute("data-cal")) return openCalendar(cfg, input.value, set, b);
      if (b.hasAttribute("data-now")) b.dataset.v = roundTo5();
      set(b.dataset.v);
    }));
    box.querySelectorAll("select[data-part]").forEach((s) => (s.onchange = () => {
      const h = box.querySelector('[data-part="h"]').value, m = box.querySelector('[data-part="m"]').value;
      if (h && m) set(`${h}:${m}`); else if (h) set(`${h}:00`);
    }));
    draw();
  });
}

// ---------- Calendar sheet: bottom sheet on phones, popover on laptops ----------
function openCalendar(cfg, value, pick, trigger) {
  const today = localIso();
  let focus = value || today;
  const back = document.createElement("div"), sheet = document.createElement("div");
  back.className = "dp-back";
  sheet.className = "dp-sheet";
  sheet.setAttribute("role", "dialog");
  sheet.setAttribute("aria-modal", "true");
  sheet.setAttribute("aria-labelledby", "dp-title");
  const close = () => { back.remove(); sheet.remove(); document.removeEventListener("keydown", onKey, true); trigger.focus(); };
  const choose = (iso) => {
    const why = cfg.rule(iso);
    if (why) return (sheet.querySelector(".dp-note").textContent = `${dayWords(iso)}: ${why}`);
    close();
    pick(iso);
  };
  const render = () => {
    const first = `${focus.slice(0, 8)}01`, lead = (new Date(`${first}T12:00`).getDay() + 6) % 7, start = addDays(first, -lead);
    const month = new Date(`${first}T12:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
    const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i));
    const rows = Array.from({ length: 6 }, (_, w) => cells.slice(w * 7, w * 7 + 7)).filter((r) => r.some((d) => d.slice(0, 7) === first.slice(0, 7)));
    sheet.innerHTML = `<div class="dp-head"><button type="button" class="icon-btn" data-m="-1" aria-label="Previous month">‹</button><h2 id="dp-title" aria-live="polite">${esc(month)}</h2><button type="button" class="icon-btn" data-m="1" aria-label="Next month">›</button></div>
      <div class="dp-grid" role="grid" aria-labelledby="dp-title"><div role="row" class="dp-row">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => `<div role="columnheader" class="dp-dow" aria-label="${d}">${d.slice(0, 2)}</div>`).join("")}</div>
      ${rows.map((r) => `<div role="row" class="dp-row">${r.map((d) => {
        const why = cfg.rule(d), dot = cfg.marks?.dots?.has(d), flag = cfg.marks?.flags?.get(d), out = d.slice(0, 7) !== first.slice(0, 7);
        const label = [LONG(d), d === today && "today", d === value && "selected", dot && "session recorded", flag, why && `not available: ${why}`].filter(Boolean).join(", ");
        return `<div role="gridcell"><button type="button" class="dp-day${out ? " out" : ""}${d === today ? " today" : ""}${d === value ? " sel" : ""}${why ? " off" : ""}" data-d="${d}" tabindex="${d === focus ? 0 : -1}" aria-label="${esc(label)}"${why ? ' aria-disabled="true"' : ""}${d === value ? ' aria-selected="true"' : ""}>${+d.slice(8)}${dot ? '<i class="dp-dot"></i>' : ""}${flag ? '<i class="dp-flag" title="' + esc(flag) + '"></i>' : ""}</button></div>`;
      }).join("")}</div>`).join("")}</div>
      <div class="dp-note muted" aria-live="polite">${cfg.rule(focus) ? esc(`${dayWords(focus)}: ${cfg.rule(focus)}`) : ""}</div>
      <div class="dp-key muted"><span><i class="dp-dot"></i> session</span><span><i class="dp-flag"></i> review or deadline</span><span><i class="dp-ring"></i> today</span></div>
      <div class="dp-foot"><button type="button" class="btn ghost" data-close>Close</button></div>`;
    sheet.querySelectorAll("[data-m]").forEach((b) => (b.onclick = () => { const d = new Date(`${focus}T12:00`); d.setMonth(d.getMonth() + +b.dataset.m, 1); focus = localIso(d); render(); sheet.querySelector(`[data-m="${b.dataset.m}"]`).focus(); }));
    sheet.querySelectorAll("[data-d]").forEach((b) => (b.onclick = () => { focus = b.dataset.d; choose(b.dataset.d); }));
    sheet.querySelector("[data-close]").onclick = close;
  };
  const move = (n) => { const was = focus.slice(0, 7); focus = addDays(focus, n); if (focus.slice(0, 7) !== was || !sheet.querySelector(`[data-d="${focus}"]`)) render(); else { sheet.querySelectorAll("[data-d]").forEach((b) => (b.tabIndex = b.dataset.d === focus ? 0 : -1)); sheet.querySelector(".dp-note").textContent = cfg.rule(focus) ? `${dayWords(focus)}: ${cfg.rule(focus)}` : ""; } sheet.querySelector(`[data-d="${focus}"]`).focus(); };
  const onKey = (e) => {
    if (e.key === "Escape") { e.preventDefault(); return close(); }
    if (!e.target.dataset?.d) return;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (step) { e.preventDefault(); move(step); }
    else if (e.key === "PageUp" || e.key === "PageDown") { e.preventDefault(); const d = new Date(`${focus}T12:00`); d.setMonth(d.getMonth() + (e.key === "PageUp" ? -1 : 1)); move(Math.round((d - new Date(`${focus}T12:00`)) / 864e5)); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(focus); }
  };
  back.onclick = close;
  document.addEventListener("keydown", onKey, true);
  document.body.append(back, sheet);
  render();
  if (matchMedia("(min-width: 700px)").matches) { // popover beside the button that opened it
    const r = trigger.getBoundingClientRect(), h = sheet.offsetHeight;
    sheet.style.left = `${Math.min(r.left, innerWidth - sheet.offsetWidth - 12)}px`;
    sheet.style.top = `${r.bottom + 6 + h > innerHeight ? Math.max(12, r.top - h - 6) : r.bottom + 6}px`;
  }
  sheet.querySelector(`[data-d="${focus}"]`)?.focus();
}
