// MOCKUP (session-game): three game-like looks for the session screen, picked with ?design=a|b|c. Temporary: once one is
// chosen the switch and the other two go. Only looks and motion: every task, check and saved answer stays as it is.
// info: { cur, stages: [{ key, title, n, marked, done }], marked, total, pos, mins, visit, pace, hand: [{ title, s }] }
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const TICK = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>';
const C = 2 * Math.PI * 26; // ring circumference (r = 26)
const ring = (cls, frac, big, small, label) => `<div class="gm-ring ${cls}" role="img" aria-label="${esc(label)}">
  <svg viewBox="0 0 64 64" aria-hidden="true"><circle class="gm-ring-bg" cx="32" cy="32" r="26"/><circle class="gm-ring-fill" cx="32" cy="32" r="26" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - frac)).toFixed(1)}" data-frac="${frac}"/></svg>
  <div class="gm-ring-txt"><b>${esc(big)}</b><span>${esc(small)}</span></div></div>`;
const state = (s, cur) => (s.key === cur ? "now" : s.done || (s.n && s.marked === s.n) ? "done" : "todo");
const STATE_WORD = { now: "Now", done: "Done", todo: "Next" };

export const designOf = (search) => { const d = new URLSearchParams(search).get("design"); return ["a", "b", "c"].includes(d) ? d : ""; };

// A. Mission board: a ring for the visit, a ring for the time, and the four stages as missions.
function hudA(x) {
  const time = Math.min(1, x.mins / x.visit);
  return `<div class="gm-a"><div class="gm-rings">
    ${ring("gm-visit", x.marked / x.total, `${x.marked}/${x.total}`, "tasks", `${x.marked} of ${x.total} tasks gone through`)}
    <div class="gm-now"><span class="gm-kicker">Mission ${x.stages.findIndex((s) => s.key === x.cur) + 1} of 4</span><b>${esc(x.stages.find((s) => s.key === x.cur)?.title)}</b><span class="muted">${esc(x.pace?.title ?? "")}</span></div>
    ${ring(`gm-time${x.pace?.closingNow ? " closing" : ""}`, time, `${x.mins}`, `of ~${x.visit} min`, `${x.mins} of about ${x.visit} minutes`)}</div>
    <ol class="gm-missions">${x.stages.map((s, n) => { const st = state(s, x.cur);
      return `<li class="${st}"><button type="button" data-gm-stage="${s.key}" aria-current="${st === "now" ? "step" : "false"}"><span class="gm-mn">${st === "done" ? TICK : n + 1}</span><span class="gm-mt">${esc(s.title)}</span><span class="gm-ms">${s.marked} of ${s.n} · ${STATE_WORD[st]}</span><i style="--f:${s.n ? s.marked / s.n : 0}"></i></button></li>`; }).join("")}</ol></div>`;
}
// B. Card deck: done cards collect in a hand; the deck shows what's left.
function hudB(x) {
  const left = x.total - x.marked;
  return `<div class="gm-b"><div class="gm-hand" aria-label="Done so far: ${x.marked}">${x.hand.length ? `<span class="gm-hand-n">${x.marked} in your hand</span>` : ""}${x.hand.length ? x.hand.map((h) => `<span class="gm-mini ${h.s}" title="${esc(h.title)}">${h.s === "done" ? TICK : ""}</span>`).join("") : '<span class="muted">Done cards stack here</span>'}</div>
    <div class="gm-pile"><b>${left}</b> left in the deck<span class="muted"> · ${esc(x.stages.find((s) => s.key === x.cur)?.title)} ${x.pos}</span></div></div>`;
}
// C. Path: the visit as a road with a checkpoint per stage. It fills as tasks are gone through.
function hudC(x) {
  const W = 320, pad = 20, seg = (W - 2 * pad) / 4, ix = x.stages.findIndex((s) => s.key === x.cur);
  const fill = x.stages.reduce((a, s, n) => a + (n < ix ? 1 : n === ix ? (s.n ? s.marked / s.n : 0) : 0), 0) / 4;
  const pips = x.stages.flatMap((s, n) => Array.from({ length: s.n }, (_, k) => pad + seg * n + (seg * (k + 1)) / (s.n + 1)));
  const len = W - 2 * pad;
  return `<div class="gm-c"><svg class="gm-road" viewBox="0 0 ${W} 56" role="img" aria-label="Path: ${x.marked} of ${x.total} tasks gone through">
      <path class="gm-road-bg" d="M${pad} 30 H${W - pad}"/><path class="gm-road-fill" d="M${pad} 30 H${W - pad}" stroke-dasharray="${len}" stroke-dashoffset="${(len * (1 - fill)).toFixed(1)}" data-frac="${fill}"/>
      ${pips.map((p) => `<circle class="gm-pip${p < pad + len * fill ? " on" : ""}" cx="${p.toFixed(1)}" cy="30" r="2.5"/>`).join("")}
      ${x.stages.map((s, n) => { const st = state(s, x.cur);
        return `<g class="gm-cp ${st}" transform="translate(${(pad + seg * (n + 1)).toFixed(1)} 30)"><circle r="${st === "now" ? 11 : 8}"/>${st === "done" ? '<path d="M-4 0l3 3 5-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>' : `<text y="4" text-anchor="middle">${n + 1}</text>`}</g>`; }).join("")}
      <g class="gm-cp start" transform="translate(${pad} 30)"><circle r="5"/></g></svg>
    <div class="gm-here"><b>${esc(x.stages[ix]?.title)}</b> · ${esc(x.pos)}<span class="muted"> · ${x.mins} min in</span></div></div>`;
}
export const hudHtml = (d, x) => (d === "a" ? hudA(x) : d === "b" ? hudB(x) : d === "c" ? hudC(x) : "");

// Rings and the road grow from where they were, so a tap is seen to move them.
export function growFrom(el, prev, reduced) {
  if (reduced || prev == null) return;
  el.querySelectorAll("[data-frac]").forEach((p) => { const to = +p.getAttribute("stroke-dashoffset"), full = +p.getAttribute("stroke-dasharray"), from = full * (1 - (prev[p.className.baseVal] ?? 0));
    if (Math.abs(from - to) > 0.5) p.animate([{ strokeDashoffset: from }, { strokeDashoffset: to }], { duration: 600, easing: "cubic-bezier(.2,.8,.2,1)" }); });
}
export const fracs = (el) => Object.fromEntries([...el.querySelectorAll("[data-frac]")].map((p) => [p.className.baseVal, +p.dataset.frac]));

// The Done moment. Returns how long to wait before the next card comes in.
export function doneMoment(d, card, k, hud) {
  if (!card) return 0;
  if (d === "a") { const st = Object.assign(document.createElement("span"), { className: `gm-stamp ${k}`, textContent: k === "done" ? "✓ Done" : k === "not" ? "Not today" : "Their choice" });
    card.append(st); st.animate([{ transform: "translate(-50%,-50%) scale(1.6) rotate(-8deg)", opacity: 0 }, { transform: "translate(-50%,-50%) scale(1) rotate(-8deg)", opacity: 1 }], { duration: 180, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" });
    card.animate([{ transform: "perspective(900px) rotateY(0)" }, { transform: "perspective(900px) rotateY(-6deg) scale(.98)", offset: 0.55 }, { transform: "perspective(900px) translateX(-30%) rotateY(-25deg)", opacity: 0 }], { duration: 620, easing: "cubic-bezier(.5,0,.75,0)", fill: "forwards" }); return 600; }
  if (d === "b") { const to = hud?.querySelector(".gm-hand")?.getBoundingClientRect(), from = card.getBoundingClientRect();
    const dx = to ? to.left + to.width - from.left - from.width / 2 : 0, dy = to ? to.top - from.top - from.height / 2 : -300;
    card.animate([{ transform: "none" }, { transform: `translate(${dx}px, ${dy}px) scale(.12) rotate(${k === "done" ? -8 : 8}deg)`, opacity: 0.2 }], { duration: 460, easing: "cubic-bezier(.6,0,.4,1)", fill: "forwards" }); return 440; }
  if (d === "c") { card.animate([{ transform: "none" }, { transform: "translateY(-14px) scale(.97)", opacity: 0 }], { duration: 320, easing: "ease-in", fill: "forwards" }); return 300; }
  return 0;
}
// The stage change: a short banner in words, with a calm sweep. role=status so a screen reader hears it once.
export function stageMoment(d, root, from, to, reduced) {
  root.querySelector(".gm-moment")?.remove();
  const el = Object.assign(document.createElement("div"), { className: `gm-moment gm-moment-${d}` });
  el.setAttribute("role", "status");
  el.innerHTML = `<span class="gm-mk">${d === "c" ? "Checkpoint reached" : d === "b" ? "New pile" : "Mission complete"}</span><b>${esc(from)} ${d === "b" ? "done" : "✓"}</b><span>Next: ${esc(to)}</span>`;
  root.append(el);
  if (reduced) return setTimeout(() => el.remove(), 2500);
  el.animate([{ opacity: 0, transform: "translate(-50%, 12px) scale(.96)" }, { opacity: 1, transform: "translate(-50%, 0) scale(1)" }], { duration: 280, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" });
  el.animate([{ backgroundPosition: "-200% 0" }, { backgroundPosition: "200% 0" }], { duration: 1100, easing: "ease-out" });
  setTimeout(() => el.animate([{ opacity: 1 }, { opacity: 0, transform: "translate(-50%, -8px)" }], { duration: 260, fill: "forwards" }).finished.then(() => el.remove()), 1900);
}
// B: swipe the card left or right for Next or Back (the buttons still do the same).
export function swipe(card, go) {
  let x0 = null, y0 = 0;
  card.addEventListener("pointerdown", (e) => { if (e.target.closest("textarea,input,button,a,summary,label")) return; x0 = e.clientX; y0 = e.clientY; });
  card.addEventListener("pointermove", (e) => { if (x0 == null) return; const dx = e.clientX - x0; if (Math.abs(dx) > 8 && Math.abs(e.clientY - y0) < 40) card.style.transform = `translateX(${dx}px) rotate(${dx / 40}deg)`; });
  const end = (e) => { if (x0 == null) return; const dx = e.clientX - x0; x0 = null; card.style.transform = "";
    if (Math.abs(dx) > 90 && Math.abs(e.clientY - y0) < 60) go(dx < 0 ? 1 : -1); };
  card.addEventListener("pointerup", end); card.addEventListener("pointercancel", () => { x0 = null; card.style.transform = ""; });
}
