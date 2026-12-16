// Walkthroughs: a guide from help.js played like a short video on the real screens. Each step goes to its page, dims the rest,
// moves a pointer to the button and shows the step as a caption. It never presses Save, Sign, Send or Delete: it only points.
// In demo mode it may type made-up text into a box (put back when it leaves the page) and press Elaborate (mock AI).
// Also: the "Stuck?" button on the main working screens, and a one-off "Need a hand?" nudge on a session or sign step.
import { GUIDES } from "/help.js";
import { HAND } from "/demo.js";
import { STEP_INFO, nudgeDue, NUDGE_MS } from "/pagectx.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const SPEEDS = { slow: 1.5, normal: 1, fast: 0.6 };
const voice = "speechSynthesis" in window;
let ctx; // { user, residents, canOpen } from app.js
export const walks = () => GUIDES.filter((g) => g.walk);

// Pages that do something on opening: only go there when it is safe (demo, or the session is already open).
const canGo = (page, r, demo) => !r ? true
  : page === "prep" ? !!r.roadmap && (!!r.prep || demo)
  : page === "session" ? !!r.prep && (!!r.session || demo)
  : page === "check" ? !!(r.draft && r.session) : true;

const WANT = { red: (r) => !!r.audit && r.audit.rag !== "GREEN", session: (r) => r.session || r.prep, notes: (r) => r.notes?.some((n) => !n.missed) };
// Which resident to show: the one on screen, the demo practice one, one that fits (a RED audit), or the first of mine.
function pickResident(g, here) {
  const u = ctx.user(), all = ctx.residents(), mine = all.filter((r) => u.role !== "worker" || r.worker === u.name);
  return all.find((r) => r.id === here) || mine.find(WANT[g.walk.want] ?? (() => false))
    || (u.demo && all.find((r) => r.name === g.tryIt?.resident)) || mine[0] || all[0];
}
const hereId = () => { const m = location.hash.match(/^#\/(residents|prep|session|check|visit|guided|audit)\/([^/?#]+)/); return m && decodeURIComponent(m[2]); };

const visible = (el) => { const b = el?.getBoundingClientRect(); return !!b && b.width > 0 && b.height > 0 && (el.checkVisibility?.({ visibilityProperty: true }) ?? true); }; // false inside a closed fold
// "a, b, c": the first that is on screen, in that order (querySelector would take document order).
const findIn = (sel) => { for (const s of sel.split(/\s*,\s*/)) { const el = [...document.querySelectorAll(s)].find(visible); if (el) return el; } return null; };
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const routed = () => new Promise((ok) => { const t = setTimeout(ok, 6000); addEventListener("routed", () => { clearTimeout(t); ok(); }, { once: true }); });

let player = null;
export function playWalk(g, residentId) {
  player?.close(false);
  const r = pickResident(g, residentId ?? hereId()), demo = !!ctx.user().demo, steps = g.walk.steps;
  const first = r?.name.split(" ")[0] ?? "this resident", note = r?.notes?.filter((n) => !n.missed).at(-1)?.id;
  const fill = (s) => (s.includes("{n}") && !note) || (s.includes("{r}") && !r) ? null : s.replaceAll("{r}", encodeURIComponent(r?.id ?? "")).replaceAll("{n}", encodeURIComponent(note ?? "")).replaceAll("{name}", first);
  const startHash = location.hash, opener = document.activeElement, typed = [];
  let i = 0, playing = true, timer = 0, gen = 0, target = null, raf = 0, spoken = true, tick = 0;
  let speed = localStorage.getItem("walk-speed") in SPEEDS ? localStorage.getItem("walk-speed") : "normal", talk = voice && localStorage.getItem("walk-voice") === "on";

  const dim = Object.assign(document.createElement("div"), { className: "wk-dim" }), spot = Object.assign(document.createElement("div"), { className: "wk-spot" });
  const hand = Object.assign(document.createElement("div"), { className: "wk-hand", innerHTML: HAND });
  const bar = Object.assign(document.createElement("section"), { className: "wk-bar" });
  bar.setAttribute("aria-label", `Walkthrough: ${g.title}`);
  bar.innerHTML = `<div class="wk-top"><b class="wk-title">${esc(g.title)}</b><button type="button" class="wk-x" data-k="close" aria-label="Close the walkthrough">✕</button></div>
    <div class="wk-cap" aria-live="polite"></div>
    <div class="wk-prog">${steps.map((_, k) => `<button type="button" data-go="${k}" aria-label="Go to step ${k + 1}"></button>`).join("")}</div>
    <div class="wk-ctl"><button type="button" class="btn ghost sm" data-k="back">◀ Back</button><button type="button" class="btn sm wk-play" data-k="play"></button><button type="button" class="btn ghost sm" data-k="next">Next ▶</button>
      <button type="button" class="btn ghost sm" data-k="restart" aria-label="Restart">↺<span class="wk-l"> Restart</span></button>
      <label class="sr" for="wk-speed">Speed</label><select id="wk-speed" class="wk-speed">${Object.keys(SPEEDS).map((k) => `<option value="${k}"${k === speed ? " selected" : ""}>${k[0].toUpperCase() + k.slice(1)}</option>`).join("")}</select>
      ${voice ? `<button type="button" class="btn ghost sm" data-k="voice" aria-label="Read aloud"></button>` : ""}</div>`;
  document.body.append(dim, spot, hand, bar);
  document.body.classList.add("walking");
  const $ = (s) => bar.querySelector(s);

  const drawCtl = () => {
    $(".wk-play").textContent = playing ? "❚❚ Pause" : i === steps.length - 1 ? "▶ Play again" : "▶ Play";
    if (voice) { $("[data-k=voice]").textContent = talk ? "🔊" : "🔇"; $("[data-k=voice]").setAttribute("aria-pressed", String(talk)); $("[data-k=voice]").title = talk ? "Reading aloud. Tap to mute." : "Read aloud is off"; }
    bar.querySelectorAll("[data-go]").forEach((b, k) => { b.classList.toggle("on", k <= i); b.toggleAttribute("aria-current", k === i); });
    $("[data-k=back]").disabled = i === 0;
    $("[data-k=next]").disabled = i === steps.length - 1;
  };
  // The spotlight and pointer follow the target every frame (it moves while the page scrolls).
  const place = () => {
    cancelAnimationFrame(raf); raf = requestAnimationFrame(place);
    const on = target?.isConnected && visible(target);
    hand.hidden = spot.hidden = !on;
    if (!on) return (dim.style.clipPath = ""); // nothing to point at: the whole page is dimmed
    const b = target.getBoundingClientRect(), pad = 6, [l, t, r2, b2] = [b.left - pad, b.top - pad, b.right + pad, b.bottom + pad];
    dim.style.clipPath = `polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,${l}px ${t}px,${r2}px ${t}px,${r2}px ${b2}px,${l}px ${b2}px,${l}px ${t}px)`; // a hole round the target
    Object.assign(spot.style, { left: `${b.left - pad}px`, top: `${b.top - pad}px`, width: `${b.width + pad * 2}px`, height: `${b.height + pad * 2}px` });
    const h = bar.offsetHeight + 12; // a button stuck to the bottom of the screen (Next, Start session): the caption moves to the top
    bar.classList.toggle("top", b.bottom > innerHeight - h && b.top > h);
    hand.style.transform = `translate(${b.left + Math.min(b.width * 0.6, b.width - 8)}px,${b.top + b.height * 0.55}px)`;
  };
  // Scroll so the target sits in the middle of the space above the caption bar. Later checks only move it if it is out of view.
  const bring = (el, onlyIfHidden) => {
    if (!el.isConnected) return;
    const c = bar.getBoundingClientRect(), [lo, hi] = bar.classList.contains("top") ? [c.bottom, innerHeight] : [0, c.top], b = el.getBoundingClientRect();
    if (onlyIfHidden && b.top >= lo && b.bottom <= hi) return;
    el.scrollIntoView({ block: "nearest" }); // inside a scrolling box, if any
    const b2 = el.getBoundingClientRect();
    scrollBy({ top: b2.top + b2.height / 2 - (lo + hi) / 2, behavior: calm.matches || document.hidden ? "auto" : "smooth" });
  };
  // Demo text: typed a letter at a time (all at once with reduced motion). The old value goes back when the walkthrough leaves the page.
  const typeInto = async (el, text, my) => {
    if (!typed.some((x) => x[0] === el)) typed.push([el, el.value]);
    const fire = () => el.dispatchEvent(new Event("input", { bubbles: true }));
    if (calm.matches) { el.value = text; return fire(); }
    el.value = "";
    for (const ch of text) { if (my !== gen) return; el.value += ch; await sleep(28); }
    fire(); el.dispatchEvent(new Event("change", { bubbles: true }));
  };
  const putBack = () => { for (const [el, v] of typed.splice(0)) if (el.isConnected) { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); } };
  const say = (text) => {
    if (!talk) return (spoken = true);
    speechSynthesis.cancel();
    const u = Object.assign(new SpeechSynthesisUtterance(text), { lang: "en-GB", rate: speed === "slow" ? 0.85 : speed === "fast" ? 1.15 : 1 });
    spoken = false;
    u.onend = u.onerror = () => { spoken = true; if (playing && timer === -1) next(); };
    speechSynthesis.speak(u);
  };

  const show = async (k) => {
    const my = ++gen;
    clearTimeout(timer); i = k; target = null; bar.classList.remove("top"); drawCtl();
    const s = steps[i], text = g.steps[i];
    // The page: this step's, or the last one set before it.
    const go = fill([...steps.slice(0, i + 1)].reverse().find((x) => x.go)?.go ?? ""), page = go?.split("/")[1]?.split("?")[0];
    const blocked = !go || !canGo(page, ctx.residents().find((x) => x.id === r?.id) ?? r, demo); // fresh copy: Get ready may have just made the prep
    $(".wk-cap").innerHTML = `<span class="wk-n">Step ${i + 1} of ${steps.length}</span> ${esc(text)}<div class="wk-why" hidden></div>`;
    say(`Step ${i + 1}. ${text}`);
    if (!blocked && location.hash !== go) { putBack(); const done = routed(); location.hash = go; await done; }
    if (my !== gen) return;
    // Wait for the button (pages load their data first). If a harmless opener reveals it (a menu, a form), use that.
    const at = fill(s.at) ?? "";
    let el = null;
    for (let t = 0; t < 25 && my === gen && !blocked; t++) {
      if ((el = findIn(at))) break;
      if (t === 3 && s.click) findIn(fill(s.click))?.click();
      await sleep(160);
    }
    if (my !== gen) return;
    if (!el) { const why = $(".wk-why"); why.hidden = false; why.textContent = `Not on this screen right now. ${fill(s.why ?? "") || "You will see it when you get to this step."}`; }
    else {
      target = el;
      bring(el);
      setTimeout(() => my === gen && bring(el, true), 900); // the page may still be loading below it
      if (!calm.matches) { hand.classList.remove("tap"); void hand.offsetWidth; hand.classList.add("tap"); }
      if (demo && s.type) { const box = findIn(fill(s.type[0])); if (box) await typeInto(box, s.type[1], my); }
      if (demo && s.press && my === gen) { await sleep(500); findIn(fill(s.press))?.click(); }
    }
    if (my !== gen) return;
    wait();
  };
  // Like a video: the next step after a pause that fits the caption (and after the voice has finished).
  const wait = () => {
    clearTimeout(timer);
    if (!playing) return;
    if (i === steps.length - 1) { playing = false; return drawCtl(); }
    timer = setTimeout(() => (spoken ? next() : (timer = -1)), (2600 + 55 * g.steps[i].length) * SPEEDS[speed]);
  };
  const next = () => i < steps.length - 1 && show(i + 1);
  const close = (back = true) => {
    gen++; clearTimeout(timer); clearInterval(tick); cancelAnimationFrame(raf); if (voice) speechSynthesis.cancel();
    putBack();
    dim.remove(); spot.remove(); hand.remove(); bar.remove();
    document.body.classList.remove("walking");
    removeEventListener("keydown", onKey, true);
    player = null;
    if (!back) return;
    // Focus goes back to where it was (or the same Play button, drawn again).
    routed().then(() => (opener?.isConnected && opener !== document.body ? opener : document.querySelector(`[data-walk="${CSS.escape(g.title)}"]`) ?? document.getElementById("app"))?.focus());
    if (location.hash !== startHash) location.hash = startHash;
    else dispatchEvent(new HashChangeEvent("hashchange")); // draws the page again, so a menu or form it opened is closed
  };
  const onKey = (e) => { if (e.key === "Escape") { e.preventDefault(); close(); } };
  addEventListener("keydown", onKey, true);
  bar.onclick = (e) => {
    const k = e.target.closest("[data-k]")?.dataset.k, to = e.target.closest("[data-go]")?.dataset.go;
    if (to != null) { playing = false; return show(+to); }
    if (k === "close") return close();
    if (k === "back") { playing = false; return show(i - 1); }
    if (k === "next") { playing = false; return show(i + 1); }
    if (k === "restart") { playing = true; return show(0); }
    if (k === "play") { if (!playing && i === steps.length - 1) { playing = true; return show(0); } playing = !playing; drawCtl(); return playing ? wait() : clearTimeout(timer); }
    if (k === "voice") { talk = !talk; localStorage.setItem("walk-voice", talk ? "on" : "off"); if (!talk) { speechSynthesis.cancel(); spoken = true; } else say(g.steps[i]); drawCtl(); }
  };
  $(".wk-speed").onchange = (e) => { speed = e.target.value; localStorage.setItem("walk-speed", speed); wait(); };
  place();
  tick = setInterval(place, 250); // animation frames pause in a background tab; this keeps the spotlight in place
  show(0);
  $(".wk-play").focus();
  player = { close };
}

// ---------- Stuck? button and the idle nudge ----------
const STUCK_PAGES = ["prep", "session", "check", "guided", "residents", "audits", "audit", "dayaudit"];
// Walkthroughs for this screen, best match first: "page/tab" before "page".
export const walksFor = (role, page, tab) => {
  const list = walks().filter((g) => g.roles.includes(role)), rank = (g) => (g.walk.screens.includes(`${page}/${tab}`) ? 0 : g.walk.screens.includes(page) ? 1 : 2);
  return list.filter((g) => rank(g) < 2).sort((a, b) => rank(a) - rank(b));
};
const where = () => { const [, page = "", id = "", tab = ""] = location.hash.split("?")[0].split("/"); return { page, id, tab: tab.split("#")[0] || (page === "residents" && id ? "overview" : "") }; };
export const nudgesOn = () => localStorage.getItem("walk-nudge") !== "off";
export const setNudges = (on) => localStorage.setItem("walk-nudge", on ? "on" : "off");

export function initWalk(c) {
  ctx = c;
  const wrap = Object.assign(document.createElement("div"), { className: "stuck", hidden: true });
  wrap.innerHTML = `<div class="stuck-nudge" role="status" hidden></div><div class="stuck-menu" id="stuck-menu" hidden></div>
    <button type="button" class="stuck-btn" aria-expanded="false" aria-controls="stuck-menu">Stuck?</button>`;
  document.body.append(wrap);
  const btn = wrap.querySelector(".stuck-btn"), menu = wrap.querySelector(".stuck-menu"), nudge = wrap.querySelector(".stuck-nudge");
  let idle = 0, list = [];
  const hide = () => { menu.hidden = true; btn.setAttribute("aria-expanded", "false"); };
  const play = (g) => { hide(); nudge.hidden = true; btn.focus(); playWalk(g); }; // focus comes back to Stuck? on Close
  btn.onclick = () => {
    if (!menu.hidden) return hide();
    nudge.hidden = true;
    // Ask the assistant first: it knows this page and this resident, so it is the quickest help.
    const ask = document.querySelector(".asst-fab:not([hidden])") ? `<button type="button" class="stuck-ask" data-ask>✨ Ask the assistant</button><hr>` : "";
    menu.innerHTML = `${ask}<div class="label">Watch how</div>${list.map((g, k) => `<button type="button" data-w="${k}">▶ ${esc(g.title)}</button>`).join("") || `<div class="muted">No walkthrough for this screen yet.</div>`}
      <hr><a href="#/help">Open Help</a>`;
    menu.hidden = false; btn.setAttribute("aria-expanded", "true");
    menu.querySelector("button, a").focus();
  };
  menu.onclick = (e) => {
    const w = e.target.closest("[data-w]");
    if (w) return play(list[+w.dataset.w]);
    if (e.target.closest("[data-ask]")) { hide(); const f = document.querySelector(".asst-fab:not([hidden])"); if (f?.getAttribute("aria-expanded") !== "true") f?.click(); }
    if (e.target.closest("a")) hide();
  };
  wrap.addEventListener("keydown", (e) => { if (e.key === "Escape" && !menu.hidden) { hide(); btn.focus(); } });
  document.addEventListener("click", (e) => { if (!wrap.contains(e.target)) hide(); });
  // "Need a hand with <step>?" by the assistant button: about 2 minutes on one step without typing, or the same button
  // refused twice. Never while typing, once per step per visit, off with Help tips in Settings. Tapping it asks the assistant.
  const stepNow = () => where().page === "check" ? "sign" : where().page === "session" ? document.querySelector("[data-scr]:not([hidden])")?.dataset.scr ?? "" : "";
  const keyNow = () => `${location.hash.split("?")[0]}|${stepNow()}`;
  const shown = () => JSON.parse(sessionStorage.getItem("walk-nudged") || "[]");
  let lastTyped = 0;
  const refused = {};
  const offer = (why, times = 0) => {
    const step = stepNow(), key = keyNow(), name = STEP_INFO[step]?.short;
    if (player || !name || !nudgeDue({ on: nudgesOn(), typing: Date.now() - lastTyped < 5000, idleMs: why === "idle" ? NUDGE_MS : 0, refused: times, key, shown: shown() })) return;
    sessionStorage.setItem("walk-nudged", JSON.stringify([...shown(), key]));
    nudge.innerHTML = `<button type="button" class="stuck-ask" data-ask>Need a hand with ${esc(name)}?</button><button type="button" class="wk-x" data-shut aria-label="No thanks">✕</button>`;
    nudge.hidden = false;
    nudge.querySelector("[data-ask]").onclick = () => { nudge.hidden = true; ctx.ask?.(`I'm stuck on "${STEP_INFO[step].name}". What do I do here?`); };
    nudge.querySelector("[data-shut]").onclick = () => (nudge.hidden = true);
  };
  const arm = () => { clearTimeout(idle); if (stepNow()) idle = setTimeout(() => offer("idle"), NUDGE_MS); };
  document.addEventListener("input", (e) => { if (e.target.closest(".stuck, .asst-panel")) return; lastTyped = Date.now(); nudge.hidden = true; arm(); });
  // Counted per button; offered on the step the refusal leads to (Next on the last check jumps to what is missing).
  addEventListener("refused", (e) => { const n = (refused[e.detail] = (refused[e.detail] ?? 0) + 1); setTimeout(() => n >= 2 && offer("refused", n), 400); });
  addEventListener("routed", () => {
    const { page, id, tab } = where(), role = ctx.user().role;
    hide(); nudge.hidden = true; clearTimeout(idle);
    list = walksFor(role, page, tab);
    wrap.hidden = !STUCK_PAGES.includes(page) || (page === "residents" && !id);
    arm(); // each step starts its own 2 minutes
  });
}
