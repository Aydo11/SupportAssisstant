// Session layouts: three full-screen game looks for the session screen (#/live), plus three plain ones (Progress rail, Visit list, Classic).
// Route (a night route, stop to stop) · Cards (a card table) · Climb (blocks build a stair). Each worker picks one in
// Settings or on the session screen. Only the scene, the controls and the motion differ: every task, check, capture and
// saved answer is the session screen's own (the controls here press its buttons), so switching mid-visit loses nothing.
// x: { first, at, total, marked, cur, mins, visit, signLeft, pace, task: { s }, outs: [[k, word]], last, guide, about,
//      tasks: [{ i, stage, s, title }], stages: [{ key, title, n, marked, done, first, end }] }
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const ic = (d, n = 20) => `<svg viewBox="0 0 24 24" width="${n}" height="${n}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  done: ic('<path d="M5 12l5 5 9-10"/>', 26), not: ic('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', 26), no: ic('<path d="M6 6l12 12M18 6L6 18"/>', 26),
  guide: ic('<path d="M4 5h11a4 4 0 0 1 4 4v10H8a4 4 0 0 1-4-4z"/><path d="M8 9h7M8 13h5"/>'), person: ic('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
  mic: ic('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'), cam: ic('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
  note: ic('<path d="M4 20h4L19 9l-4-4L4 16z"/>'), list: ic('<path d="M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1"/>'), warn: ic('<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h0"/>', 18),
  spark: ic('<path d="M12 3l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/>'),
  back: ic('<path d="M15 5l-7 7 7 7"/>', 24), next: ic('<path d="M9 5l7 7-7 7"/>', 24),
};
const WORD = { done: "done", not: "not today", no: "they said no" };
const OUT_WORD = { done: "Done", not: "Not today", no: "They said no" };
const st = (s, cur) => (s.key === cur ? "now" : s.done || (s.n && s.marked === s.n) ? "done" : "todo");
const curIx = (x) => x.stages.findIndex((s) => s.key === x.cur);
const NAME = { route: "Stop", cards: "Round", climb: "Level" };

// [setting, words, what it looks like]. Progress rail is the default. Saved per worker on this device: { username: setting }.
// Progress rail and Visit list are the two calm options from mockups/redesign/session.html (A and B). Visit list has no
// clock times: the app does not record when each task was done, so each row says Done, Not today, They said no or Now.
export const LAYOUTS = [
  ["rail", "Progress rail", "One bar across the top fills as you go. The task you're on, then what's next."],
  ["list", "Visit list", "Every task in a list beside the task you're on. Tap a row to go to it."],
  ["classic", "Classic", "The plain screen, with the stage guide and timing always showing."],
  ["route", "Route", "A night route, stop to stop."],
  ["cards", "Cards", "A card table: play each task as a card."],
  ["climb", "Climb", "Blocks build a stair to each level."],
];
const KEY = "sessionLayout";
const mine = (store) => { try { return JSON.parse(store.getItem(KEY) || "{}") ?? {}; } catch { return {}; } };
export const layoutIn = (store, who) => { const v = mine(store)[who]; return LAYOUTS.some(([k]) => k === v) ? v : "rail"; };
export const setLayout = (store, who, v) => store.setItem(KEY, JSON.stringify({ ...mine(store), [who]: LAYOUTS.some(([k]) => k === v) ? v : "rail" }));
// The game scene a setting draws: Route, Cards or Climb; "" for the plain screens (Progress rail, Visit list, Classic).
export const designFor = (v) => (["route", "cards", "climb"].includes(v) ? v : "");

// ---------- Route: a night route ----------
const ROUTE = "M24 268 C 110 272, 70 196, 160 196 S 330 220, 340 160 S 190 120, 210 84 S 360 70, 380 28";
function sceneA(x) {
  const go = (n, label) => `data-gm-go="${n}" tabindex="0" role="button" aria-label="${esc(label)}"`;
  return `<div class="gm-sky" style="--t:${Math.min(1, x.mins / x.visit).toFixed(2)}"><i class="gm-stars"></i><i class="gm-moon"></i></div>
  <svg class="gm-map" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid meet" role="group" aria-label="Your route: ${x.marked} of ${x.total} tasks gone through">
    <path class="gm-route" d="${ROUTE}"/><path class="gm-route-lit" d="${ROUTE}"/>
    ${x.tasks.map((t) => `<circle class="gm-dot ${t.s}${t.i === x.at ? " here" : ""}" r="4" data-gm-pos="${(t.i + 0.5) / x.total}" ${go(t.i, `${t.title}${t.s ? `: ${WORD[t.s]}` : ""}`)}/>`).join("")}
    ${x.stages.map((s, n) => `<g class="gm-station ${st(s, x.cur)}" data-gm-pos="${s.end / x.total}" ${go(s.first, `Stop ${n + 1}: ${s.title}, ${s.marked} of ${s.n}`)}><circle r="11"/><text class="gm-st-n" y="4">${st(s, x.cur) === "done" ? "✓" : n + 1}</text><text class="gm-st-l" y="-18">${esc(s.title)}</text></g>`).join("")}
    <g class="gm-me" data-gm-pos="${(x.at + 0.5) / x.total}" aria-hidden="true"><circle class="gm-halo" r="14"/><circle class="gm-core" r="6"/></g>
  </svg>`;
}
function mountA(el, x, prev, reduced) {
  const path = el.querySelector(".gm-route"), lit = el.querySelector(".gm-route-lit"); if (!path) return;
  const L = path.getTotalLength(), pt = (f) => path.getPointAtLength(L * f);
  el.querySelectorAll("[data-gm-pos]").forEach((n) => { const p = pt(+n.dataset.gmPos);
    if (n.tagName === "circle") { n.setAttribute("cx", p.x); n.setAttribute("cy", p.y); } else n.setAttribute("transform", `translate(${p.x} ${p.y})`); });
  const me = el.querySelector(".gm-me"), to = +me.dataset.gmPos;
  lit.style.strokeDasharray = L; lit.style.strokeDashoffset = L * (1 - to);
  if (reduced || !prev || prev.at === x.at) return;
  const from = (prev.at + 0.5) / prev.total, steps = Array.from({ length: 13 }, (_, k) => { const p = pt(from + ((to - from) * k) / 12); return { transform: `translate(${p.x}px, ${p.y}px)` }; });
  me.animate(steps, { duration: 700, easing: "cubic-bezier(.45,0,.2,1)" });
  lit.animate([{ strokeDashoffset: L * (1 - from) }, { strokeDashoffset: L * (1 - to) }], { duration: 700, easing: "cubic-bezier(.45,0,.2,1)" });
}

// ---------- Cards: a card table ----------
function sceneB(x) {
  const left = x.total - x.marked, s = x.stages[curIx(x)], played = x.tasks.filter((t) => t.s).slice(-3);
  return `<div class="gm-felt"></div><div class="gm-table">
    <div class="gm-deck" role="img" aria-label="${left} cards left in the deck">${Array.from({ length: Math.min(left, 4) }, (_, k) => `<i style="--k:${k}"></i>`).join("")}<b>${left}</b><span>left</span></div>
    <div class="gm-round"><span class="gm-kicker">Round ${curIx(x) + 1} of 4</span><b>${esc(s?.title)}</b>
      <span class="gm-pips" aria-label="${s?.marked} of ${s?.n} in this round">${x.tasks.filter((t) => t.stage === x.cur).map((t) => `<i class="${t.s}${t.i === x.at ? " here" : ""}"></i>`).join("")}</span></div>
    <div class="gm-discard" role="img" aria-label="${x.marked} played">${played.map((t, k) => `<i class="${t.s}" style="--k:${k}"><em>${esc(OUT_WORD[t.s])}</em><small>${esc(t.title.replace(/^Ask: /, ""))}</small></i>`).join("")}<b>${x.marked}</b><span>played</span></div></div>`;
}
// Drag a hand card up onto the table to play it (a tap does the same).
export function wireHand(dock, play) {
  dock.querySelectorAll(".gm-dock-cards [data-gm-out]").forEach((b) => {
    let y0 = null, x0 = 0, moved = false;
    b.addEventListener("pointerdown", (e) => { y0 = e.clientY; x0 = e.clientX; moved = false; b.setPointerCapture(e.pointerId); });
    b.addEventListener("pointermove", (e) => { if (y0 == null) return; const dy = Math.min(0, e.clientY - y0); if (dy < -6) { moved = true; b.style.transform = `translate(${e.clientX - x0}px, ${dy}px) rotate(0deg) scale(1.05)`; } });
    b.addEventListener("pointerup", (e) => { if (y0 == null) return; const dy = e.clientY - y0; y0 = null; b.style.transform = ""; if (moved && dy < -70) { b.dataset.played = "1"; play(b.dataset.gmOut); } });
    b.addEventListener("click", (e) => { if (moved) { e.stopImmediatePropagation(); moved = false; } }, true);
  });
}
// The card leans towards the pointer (mouse only, never on touch or with reduced motion).
export function tilt(card) {
  card.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; const r = card.getBoundingClientRect();
    card.style.transform = `perspective(1200px) rotateX(${((e.clientY - r.top) / r.height - 0.5) * -3}deg) rotateY(${((e.clientX - r.left) / r.width - 0.5) * 4}deg)`; });
  card.addEventListener("pointerleave", () => (card.style.transform = ""));
}

// ---------- Climb: blocks build a stair to each level ----------
const S = 22, H = 14, RISE = 8; // block half-width, block height, extra rise per step
const cube = (cx, cy, s, h, cls, attrs = "") => `<g class="${cls}" ${attrs}><path class="f-l" d="M${cx - s} ${cy}L${cx} ${cy + s / 2}V${cy + s / 2 + h}L${cx - s} ${cy + h}Z"/><path class="f-r" d="M${cx + s} ${cy}L${cx} ${cy + s / 2}V${cy + s / 2 + h}L${cx + s} ${cy + h}Z"/><path class="f-t" d="M${cx} ${cy - s / 2}L${cx + s} ${cy}L${cx} ${cy + s / 2}L${cx - s} ${cy}Z"/></g>`;
// One straight stair rising to the right: a block per task, a wider landing with a flag at the end of each level.
export function layoutC(x) {
  let px = 84, py = 0; const items = [{ k: "start", x: px, y: py }];
  const step = (w) => { px += w; py -= w / 2 + RISE; };
  x.stages.forEach((s, n) => { x.tasks.filter((t) => t.stage === s.key).forEach((t) => { step(S); items.push({ k: "cube", x: px, y: py, t }); });
    step(S * 1.3); items.push({ k: "plat", x: px, y: py, s, n }); step(S * 0.3); });
  return items;
}
function sceneC(x) {
  const items = layoutC(x), here = items.find((it) => it.t?.i === x.at) ?? items[0], ox = Math.round(165 - here.x), off = Math.round(182 - here.y); // the camera keeps your block in view
  const draw = [...items].reverse().map((it) => {
    if (it.k === "start") return cube(it.x, it.y, S * 1.3, 8, "gm-slab done");
    if (it.k === "plat") { const s = it.s, state = st(s, x.cur);
      return `${cube(it.x, it.y, S * 1.3, 8, `gm-slab ${state}`, `data-gm-go="${s.first}" tabindex="0" role="button" aria-label="Level ${it.n + 1}: ${esc(s.title)}, ${s.marked} of ${s.n}"`)}
        <path class="gm-pole" d="M${it.x} ${it.y - 1}V${it.y - 28}"/><path class="gm-flag ${state}" d="M${it.x} ${it.y - 28}l14 4.5l-14 4.5z"/>
        <text class="gm-lvl" x="${it.x - S * 1.6}" y="${it.y - 10}" text-anchor="end">${it.n + 1} · ${esc(s.title)}</text>`; }
    const t = it.t, cls = t.s ? `gm-cube built ${t.s}` : t.i === x.at ? "gm-cube here" : "gm-cube ghost";
    return cube(it.x, it.y, S, H, cls, `data-gm-i="${t.i}" data-gm-go="${t.i}" tabindex="0" role="button" aria-label="${esc(t.title)}${t.s ? `: ${WORD[t.s]}` : ""}"`);
  }).join("");
  return `<div class="gm-dawn"></div><svg class="gm-map" viewBox="90 40 220 190" preserveAspectRatio="xMidYMid meet" role="group" aria-label="Your climb: ${x.marked} of ${x.total} tasks built">
    <g class="gm-world" data-off="${ox} ${off}" transform="translate(${ox} ${off})">${draw}<g class="gm-orb" transform="translate(${here.x} ${here.y - S / 2 - 12})" aria-hidden="true"><circle class="gm-halo" r="10"/><circle r="4.5"/></g></g></svg>`;
}
function mountC(el, x, prev, reduced) {
  const w = el.querySelector(".gm-world"); if (!w || reduced || !prev) return;
  const px = (o) => o.split(" ").map((n) => `${n}px`).join(", ");
  if (prev.off != null && prev.off !== w.dataset.off) w.animate([{ transform: `translate(${px(prev.off)})` }, { transform: `translate(${px(w.dataset.off)})` }], { duration: 650, easing: "cubic-bezier(.45,0,.2,1)" });
  x.tasks.filter((t) => t.s && !prev.tasks[t.i]?.s).forEach((t) => el.querySelector(`[data-gm-i="${t.i}"]`)?.animate([{ transform: "translateY(-40px)", opacity: 0 }, { transform: "translateY(3px)", opacity: 1, offset: 0.75 }, { transform: "none" }], { duration: 520, easing: "cubic-bezier(.3,0,.3,1)" }));
}

// ---------- Shared ----------
const hud = (x) => `<div class="gm-hud" style="--t:${Math.min(1, x.mins / x.visit).toFixed(2)}"><i aria-hidden="true"></i><span class="gm-time"><span><b>${x.mins} min</b> in${x.pace ? ` · ${esc(x.pace.title)}` : ""}</span>${x.pace?.closingNow ? `<span>${esc(x.pace.hint)}</span>` : ""}${x.signLeft != null ? `<span>Write-up and sign: ${Math.floor(x.signLeft / 60) ? `${Math.floor(x.signLeft / 60)} h ` : ""}${x.signLeft % 60} min left</span>` : ""}</span>
  <button type="button" class="gm-worry" data-gm-click=".lv-worry">${I.warn}<span>Worried?</span></button></div>`;
export const sceneHtml = (d, x) => `${d === "route" ? sceneA(x) : d === "cards" ? sceneB(x) : sceneC(x)}${hud(x)}`;
export const dockHtml = (d, x) => {
  const tool = (attr, ico, word, pressed) => `<button type="button" class="gm-tool" ${attr}${pressed != null ? ` aria-pressed="${pressed}"` : ""}>${ico}<span>${esc(word)}</span></button>`;
  return `<div class="gm-dock gm-dock-${d}" role="group" aria-label="This task">
    <div class="gm-tools">${tool('data-gm-toggle="gm-guide"', I.guide, "Guide", x.guide)}${tool('data-gm-toggle="gm-about"', I.person, `About ${x.first}`, x.about)}${tool('data-gm-click=".lv-quote"', I.mic, "Their words")}${tool('data-gm-click="#lv-cam"', I.cam, "Photo")}${tool('data-gm-click=".lv-note"', I.note, "Note")}${tool('data-gm-click="#lv-list-btn"', I.list, "All tasks")}${tool('data-gm-click=".lv-caps .asst-btn"', I.spark, "Assistant")}</div>
    <div class="gm-play"><button type="button" class="gm-nav" data-gm-back aria-label="Back"${x.at ? "" : " disabled"}>${I.back}</button>
      <div class="gm-outs">${x.outs.map(([k, w]) => `<button type="button" class="gm-out ${k}" data-gm-out="${k}" aria-pressed="${x.task.s === k}">${I[k]}<span>${esc(w)}</span></button>`).join("")}</div>
      <button type="button" class="gm-nav gm-next" data-gm-next aria-label="${x.last ? "Finish session" : "Next"}">${x.last ? "<span>Finish</span>" : I.next}</button></div></div>`;
};
export function mount(d, el, x, prev, reduced) { if (d === "route") mountA(el, x, prev, reduced); if (d === "climb") { mountC(el, x, prev, reduced); x.off = el.querySelector(".gm-world")?.dataset.off; } }

// The Done moment, before the next card comes in. Returns how long to wait.
export function doneMoment(d, card, k, root, reduced) {
  if (!card || reduced) return 0;
  if (d === "route") { card.animate([{ transform: "none" }, { transform: "translateY(28px)", opacity: 0, filter: "blur(2px)" }], { duration: 320, easing: "ease-in", fill: "forwards" }); return 300; }
  if (d === "cards") {
    const hand = root.querySelector(`.gm-dock [data-gm-out="${k}"]`), pile = root.querySelector(".gm-discard")?.getBoundingClientRect(), c = card.getBoundingClientRect();
    if (hand && !hand.dataset.played) { const h = hand.getBoundingClientRect(); hand.animate([{ transform: "none" }, { transform: `translate(${c.left + c.width / 2 - h.left - h.width / 2}px, ${c.top + 120 - h.top}px) rotate(-4deg)`, opacity: 0.9 }], { duration: 260, easing: "cubic-bezier(.3,0,.2,1)", fill: "forwards" }); }
    const dx = pile ? pile.left + pile.width / 2 - c.left - c.width / 2 : 160, dy = pile ? pile.top + pile.height / 2 - c.top - c.height / 2 : -300;
    const stamp = Object.assign(document.createElement("div"), { className: `gm-stamp ${k}`, textContent: OUT_WORD[k] });
    stamp.setAttribute("aria-hidden", "true"); card.append(stamp);
    stamp.animate([{ transform: "rotate(-8deg) scale(2.2)", opacity: 0 }, { transform: "rotate(-8deg) scale(1)", opacity: 1 }], { duration: 260, delay: 120, easing: "cubic-bezier(.2,1.4,.4,1)", fill: "both" });
    const sc = pile ? Math.max(0.12, pile.width / c.width) : 0.2;
    card.animate([{ transform: "none" }, { transform: "translateY(-14px) rotate(-1.5deg)", offset: 0.45 }, { transform: `translate(${dx}px, ${dy}px) rotate(10deg) scale(${sc})`, opacity: 0.85 }], { duration: 700, delay: 380, easing: "cubic-bezier(.55,0,.25,1)", fill: "forwards" });
    return 1100;
  }
  card.animate([{ transform: "none" }, { transform: "translateY(-10px) scale(1.01)", offset: 0.3 }, { transform: "translateY(60px) scale(.94)", opacity: 0 }], { duration: 420, easing: "cubic-bezier(.5,0,.75,0)", fill: "forwards" });
  return 400;
}
// The stage change: a title card in words, like a new chapter. role=status so a screen reader hears it once. Tap to close.
export function stageMoment(d, root, from, to, n, reduced) {
  root.querySelector(".gm-title")?.remove();
  const el = Object.assign(document.createElement("div"), { className: `gm-title gm-title-${d}` });
  el.setAttribute("role", "status");
  el.innerHTML = `<div><span class="gm-kicker">${esc(from)}: done</span><b>${esc(to)}</b><span class="gm-rule"></span><span class="gm-kicker">${NAME[d]} ${n} of 4</span></div>`;
  root.append(el);
  const close = () => el.isConnected && (reduced ? el.remove() : el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: "forwards" }).finished.then(() => el.remove()));
  el.onclick = close;
  if (!reduced) { el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, fill: "forwards" });
    el.firstElementChild.animate([{ transform: "translateY(14px)", letterSpacing: ".2em", opacity: 0 }, { transform: "none", letterSpacing: "normal", opacity: 1 }], { duration: 700, easing: "cubic-bezier(.2,.8,.2,1)" }); }
  setTimeout(close, reduced ? 2200 : 1700);
}
// Cards: swipe the card left or right for Next or Back (the buttons still do the same).
export function swipe(card, go) {
  let x0 = null, y0 = 0;
  card.addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse" || e.target.closest("textarea,input,button,a,summary,label")) return; x0 = e.clientX; y0 = e.clientY; });
  card.addEventListener("pointermove", (e) => { if (x0 == null) return; const dx = e.clientX - x0; if (Math.abs(dx) > 8 && Math.abs(e.clientY - y0) < 40) card.style.transform = `translateX(${dx}px) rotate(${dx / 40}deg)`; });
  card.addEventListener("pointerup", (e) => { if (x0 == null) return; const dx = e.clientX - x0; x0 = null; card.style.transform = ""; if (Math.abs(dx) > 90 && Math.abs(e.clientY - y0) < 60) go(dx < 0 ? 1 : -1); });
  card.addEventListener("pointercancel", () => { x0 = null; card.style.transform = ""; });
}
