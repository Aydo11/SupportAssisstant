// The AI processing card, used by every AI wait: a glowing spark, the steps it is on (each ticks off as it goes),
// the time so far, a moving bar and shimmering placeholder lines. When the answer lands, landed() fades it in
// section by section. Motion is transform and opacity only, and none at all with reduced motion.
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const calm = () => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
const SPARK = `<svg class="ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4z"/></svg>`;
export const elapsedText = (secs) => (secs < 60 ? `${Math.floor(secs)}s` : `${Math.floor(secs / 60)}m ${String(Math.floor(secs % 60)).padStart(2, "0")}s`);

export function workingHtml(steps, compact = false) {
  return `<div class="ai-work${compact ? " compact" : ""}" role="status" aria-live="polite" data-ai-wait><div class="ai-orb" aria-hidden="true">${SPARK}</div>
    <div class="grow"><div class="ai-top"><span class="ai-step">${esc(steps[0])}</span><span class="ai-time muted" aria-hidden="true">0s</span></div>
    ${steps.length > 1 ? `<ol class="ai-steps" aria-hidden="true">${steps.map((s, i) => `<li class="${i ? "" : "now"}"><span class="ai-tk">${i ? "" : "•"}</span>${esc(s)}</li>`).join("")}</ol>` : ""}
    <div class="ai-prog" aria-hidden="true"><div></div></div>
    ${compact ? "" : `<div class="skel shimmer" aria-hidden="true"><div class="bar" style="width:88%"></div><div class="bar" style="width:72%"></div><div class="bar" style="width:54%"></div></div>`}</div></div>`;
}

// Grey placeholder cards while a list loads, in the shape of the cards to come. They fade in after a short wait (CSS), so a
// quick load never flashes them; the sheen stops with reduced motion. Screen readers hear "Loading" once.
export const skeleton = (n = 3) => `<div class="skel-list" role="status"><span class="sr">Loading…</span>${Array.from({ length: n }, (_, i) => `<div class="card skel" aria-hidden="true"><div class="skel-row"><span class="skel-dot"></span><div class="bar" style="width:${[46, 38, 52][i % 3]}%"></div></div><div class="bar" style="width:${[88, 76, 82][i % 3]}%"></div><div class="bar" style="width:${[64, 58, 70][i % 3]}%"></div></div>`).join("")}</div>`;

export function aiWorking(el, steps, { compact = false } = {}) {
  el.innerHTML = workingHtml(steps, compact);
  return startTick(el.firstElementChild, steps);
}
function startTick(box, steps) {
  box.dataset.ticking = "1";
  const step = box.querySelector(".ai-step"), time = box.querySelector(".ai-time"), bar = box.querySelector(".ai-prog div"), items = box.querySelectorAll(".ai-steps li"), t0 = Date.now();
  let i = 0;
  const tick = setInterval(() => {
    if (!box.isConnected) return clearInterval(tick);
    const secs = (Date.now() - t0) / 1000;
    time.textContent = elapsedText(secs);
    bar.style.transform = `scaleX(${(0.95 * (1 - Math.exp(-secs / 8))).toFixed(3)})`; // fast at first, never quite full until the answer lands
    if (secs > (i + 1) * 2.2 && i < steps.length - 1) {
      if (items[i]) { items[i].className = "done"; items[i].firstElementChild.textContent = "✓"; }
      step.textContent = steps[++i];
      if (items[i]) { items[i].className = "now"; items[i].firstElementChild.textContent = "•"; }
      if (!calm()) step.animate([{ opacity: 0, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }], { duration: 220, easing: "ease-out" });
    }
  }, 200);
  return () => clearInterval(tick);
}

// Cards drawn as a string (spinner() in aiui.js) start ticking as soon as they are on the page.
export function autoTick(root = document.body) {
  const steps = (b) => { const li = [...b.querySelectorAll(".ai-steps li")].map((x) => x.lastChild.textContent); return li.length ? li : [b.querySelector(".ai-step").textContent]; };
  const start = () => root.querySelectorAll("[data-ai-wait]:not([data-ticking])").forEach((b) => startTick(b, steps(b)));
  new MutationObserver(start).observe(root, { childList: true, subtree: true });
  start();
}

// The answer fades in once it lands, each section a moment after the one before, so the change is easy to spot.
export function landed(el) {
  if (calm() || !el) return;
  const parts = [...el.children].slice(0, 12);
  (parts.length ? parts : [el]).forEach((p, k) => p.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 240, delay: k * 50, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" }));
}

// When the AI is busy, broken or there is no signal: one kind sentence, never raw error text. A plain "do this first" message
// from the server (status 400) is shown as it is. Pure, so the server and tests can load it.
export const AI_BUSY = "The AI is busy right now. Your words are saved. Try again in a minute, or type it yourself.";
export const AI_NO_SIGNAL = "Needs signal: your words are saved here. Try again when you're back online, or type it yourself.";
export const aiTrouble = (e) => (e?.offline || e instanceof TypeError ? AI_NO_SIGNAL : e?.status && e.status < 500 && !e.ai ? String(e.message) : AI_BUSY);
