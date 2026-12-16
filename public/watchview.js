// Watch and try (optional, in the live session): a short clip in two parts. Watch the setup, pause at a decision, try one
// thing (tap a detail, put steps in order, choose what to say, or predict), see the answer and the reveal, then do the real
// task on the shared activity screen. Modes, switchable any time: Show me, Try together, My turn, Skip to the real task.
// Captions on, sound off by default. A missing clip, or no signal, shows the poster or a calm card with the captions as text.
// Data and rules: videolib.js. It records what was practised (recordWatch) and nothing else: no outcome, risk or progress.
import { judge, captionAt } from "/videolib.js";
import { recordWatch } from "/activity.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const MODES = [["show", "Show me"], ["together", "Try together"], ["mine", "My turn"], ["skip", "Skip to the real task"]];
const CARD = '<svg viewBox="0 0 120 80" width="120" height="80" aria-hidden="true"><rect x="10" y="8" width="100" height="64" rx="10" fill="#e9f2ef" stroke="#7aa89a" stroke-width="2"/><circle cx="60" cy="40" r="16" fill="#fff" stroke="#7aa89a" stroke-width="2"/><path d="M55 32l12 8-12 8z" fill="#2f6f5e"/></svg>';

// host: where the dialog goes. ctx: { L, saved, first, list (today's clips), id (open this one), toast, onReal(video), onClose }
export function openWatch(host, ctx) {
  const { L, list, toast } = ctx, store = () => ctx.saved.store();
  const S = { v: list.find((x) => x.id === ctx.id) ?? (list.length === 1 ? list[0] : null), mode: L.watchMode || "together", phase: "pick", clip: "setup", t: 0, paused: false,
    caps: true, sound: false, read: false, big: localStorage.getItem("wtBig") === "1", full: false, noVideo: !navigator.onLine, picked: [], order: [], pick: "", hint: false, result: "" };
  const dlg = Object.assign(document.createElement("dialog"), { className: "act wt" });
  dlg.dataset.nokeep = ""; dlg.setAttribute("aria-labelledby", "wt-h");
  host.append(dlg);
  let timer = 0, vid = null, lastCap = "";
  const $ = (s) => dlg.querySelector(s);
  const D = () => S.v.decision;
  const speak = (text) => { if (!S.read || !text || !window.speechSynthesis) return; speechSynthesis.cancel(); speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance(text), { lang: "en-GB", rate: 0.9 })); };

  // ---------- The clip: a real video, or (missing file, no signal) the poster or a calm card with the captions on a timer ----------
  const caps = () => S.v.captions[S.clip];
  const showCap = () => { const c = captionAt(caps(), S.t); const el = $("#wt-cap"); if (el) el.textContent = c; if (c && c !== lastCap) speak(c); lastCap = c; };
  const stop = () => { clearInterval(timer); timer = 0; vid?.pause(); };
  const tick = () => { if (S.paused) return; S.t += 0.25; showCap(); if (S.t >= caps().at(-1)[1]) ended(); };
  const play = (clip, from = 0) => { stop(); S.clip = clip; S.t = from; S.paused = false; lastCap = ""; drawStage();
    if (!S.noVideo && vid) { vid.src = S.v.clips[clip]; vid.muted = !S.sound; vid.currentTime = from; vid.play().catch(() => {}); } else timer = setInterval(tick, 250);
    showCap(); drawControls(); };
  const ended = () => { stop(); setFull(false); /* the question and end card sit beside the video */ if (S.clip === "setup") toDecide(); else if (S.phase === "feedback") { S.phase = "end"; drawPanel(); } };
  const fallBack = () => { if (S.noVideo) return; S.noVideo = true; drawStage(); drawControls(); if (S.phase === "setup" || S.phase === "feedback") { const t = S.t; stop(); S.paused = false; timer = setInterval(tick, 250); S.t = t; } };
  // ---------- Size: Bigger (remembered on this device) and Expand (full screen, or a full-window view where full screen isn't offered, e.g. iPhone) ----------
  const setFull = (on) => { if (S.full === on) return; S.full = on; dlg.classList.toggle("wt-full", on);
    const el = $(".wt-left"), fs = document.fullscreenElement;
    if (on && el?.requestFullscreen) el.requestFullscreen().catch(() => {}); else if (!on && fs && dlg.contains(fs)) document.exitFullscreen().catch(() => {});
    drawControls(); $('[data-w="full"]')?.focus(); };
  const onFs = () => { if (!document.fullscreenElement && S.full) setFull(false); }; // Esc or the browser's own exit
  document.addEventListener("fullscreenchange", onFs);
  const drawStage = () => { const st = $("#wt-stage"); if (st) st.className = `wt-stage${S.noVideo ? " novideo" : ""}`; };
  // Tap a detail: the still (poster) with the overlay labels on it, under the question; after, the right part highlighted.
  const board = () => `<div class="wt-board" style="background-image:url('${esc(S.v.clips.poster)}')" role="group" aria-label="${esc(D().prompt)}">${D().items.map((x) => { const hl = S.phase === "feedback" ? (D().answer.includes(x.id) ? " hl" : S.picked[0] === x.id ? " no" : "") : "";
    return `<button type="button" class="wt-hot${hl}" style="left:${x.x}%;top:${x.y}%" data-w="tap" data-v="${esc(x.id)}"${S.phase === "decide" ? "" : " disabled"}>${esc(x.label)}${hl === " hl" ? " ✓" : ""}</button>`; }).join("")}</div>`;

  // ---------- The decision ----------
  const toDecide = () => { stop(); lastCap = ""; if ($("#wt-cap")) $("#wt-cap").textContent = ""; S.phase = "decide"; S.picked = []; S.pick = ""; S.hint = S.mode === "together"; S.order = D().kind === "order" ? D().items.map((x) => x.id).reverse() : [];
    if (S.mode === "show") return showMe(); drawStage(); drawPanel(); speak(D().prompt); };
  const showMe = () => { S.picked = D().answer.length ? [...D().answer] : D().kind === "order" ? D().items.map((x) => x.id) : [D().items[0].id]; answered(); };
  const answered = () => { S.result = judge(S.v, S.picked); S.phase = "feedback"; keep(); drawStage(); drawPanel();
    speak(fb()); if (S.result !== "notQuite") play("reveal"); };
  const fb = () => D().feedback[S.result];
  const keep = () => { recordWatch((L.act ??= {}), S.v, S.mode); store(); }; // a practice record only

  // ---------- Panels ----------
  const label = (id) => D().items.find((x) => x.id === id)?.label ?? "";
  const orderList = (done) => `<ol class="wt-order" id="wt-order">${S.order.map((id, i) => { const right = done && D().answer.length && D().answer[i] === id;
    return `<li draggable="${!done}" data-i="${i}" class="${S.pick === id ? "picked" : ""}${done && D().answer.length ? (right ? " hl" : " no") : ""}">
      <button type="button" class="wt-ob" id="wo-${esc(id)}" data-w="otap" data-v="${esc(id)}" aria-pressed="${S.pick === id}"${done ? " disabled" : ""}>${i + 1}. ${esc(label(id))}</button>
      ${done ? "" : `<button type="button" class="btn ghost sm" data-w="omv" data-v="${i}" data-s="-1" aria-label="Move ${esc(label(id))} up"${i ? "" : " disabled"}>↑</button><button type="button" class="btn ghost sm" data-w="omv" data-v="${i}" data-s="1" aria-label="Move ${esc(label(id))} down"${i < S.order.length - 1 ? "" : " disabled"}>↓</button>`}</li>`; }).join("")}</ol>`;
  const panel = () => {
    const v = S.v, d = v && D(), others = list.filter((x) => x !== v);
    if (S.phase === "pick") return `<h1 id="wt-h" tabindex="-1">Watch and try</h1><p class="act-lead">A short clip, then you try. Pick one.</p>
      <ul class="wt-pick">${list.map((x) => `<li><button type="button" class="act-goal" data-w="open" data-v="${esc(x.id)}"><b>${esc(x.title)}</b><span class="muted">About ${x.minutes} minute${x.minutes > 1 ? "s" : ""}</span>${x.private ? '<span class="muted">Private. Only if you want to.</span>' : ""}</button></li>`).join("")}</ul>`;
    const real = `<button type="button" class="btn" data-w="real">${esc(v.then.label)}</button>`;
    if (S.phase === "setup") return `<h1 id="wt-h" tabindex="-1">${esc(v.title)}</h1>${v.private ? '<p class="muted">Private and optional. We can stop at any time.</p>' : ""}
      <p class="act-lead">Watch first. It stops when it's your turn.</p><div class="row"><button type="button" class="btn ghost" data-w="decide">My turn now</button></div>`;
    if (S.phase === "decide") return `<h1 id="wt-h" tabindex="-1">${esc(d.prompt)}</h1>
      ${d.kind === "tap" ? board() : ""}
      ${d.kind === "choose" || d.kind === "predict" ? `<div class="wt-opts" role="group" aria-label="${esc(d.prompt)}">${d.items.map((x) => `<button type="button" class="act-goal" data-w="pick" data-v="${esc(x.id)}"><b>${esc(x.label)}</b></button>`).join("")}</div>` : ""}
      ${d.kind === "order" ? `<p class="muted">${S.pick ? "Now tap where it should go." : "Tap one, then tap where it should go. Or use the arrows, or drag."}</p>${orderList(false)}<button type="button" class="btn" data-w="ocheck">${d.answer.length ? "Check my order" : "This order works for me"}</button>` : ""}
      ${S.hint ? `<p class="wt-hint">Hint: ${esc(d.hint)}</p>` : `<button type="button" class="btn ghost sm" data-w="hint">Need a hint?</button>`}
      <div class="row"><button type="button" class="btn ghost" data-w="replay">Watch that part again</button></div>`;
    const say = `<p class="wt-fb ${S.result}" role="status">${esc(fb())}</p>`;
    if (S.phase === "feedback") return `<h1 id="wt-h" tabindex="-1">${S.result === "notQuite" ? "Not quite" : S.mode === "show" ? "Here it is" : S.result === "right" ? "That's it" : "Thanks"}</h1>${say}
      ${d.kind === "tap" ? board() : d.kind === "order" ? orderList(true) : d.kind !== "tap" ? `<ul class="wt-ans">${d.items.map((x) => `<li class="${d.answer.includes(x.id) ? "hl" : S.picked[0] === x.id ? "no" : ""}">${esc(x.label)}${d.answer.includes(x.id) ? " ✓" : S.picked[0] === x.id ? " (your pick)" : ""}</li>`).join("")}</ul>` : ""}
      <div class="row">${S.result === "notQuite" ? `<button type="button" class="btn ghost" data-w="replay">Replay that moment</button><button type="button" class="btn ghost" data-w="again">Try again</button><button type="button" class="btn" data-w="reveal">See what happens</button>` : `<button type="button" class="btn ghost" data-w="next">Skip to the end</button>`}</div>`;
    return `<h1 id="wt-h" tabindex="-1">Want to try another or do yours?</h1><p class="wt-fb any" role="status">${esc(d.answer.length ? d.feedback.right : d.feedback.any)}</p>
      <div class="row">${real}<button type="button" class="btn ghost" data-w="again">Try this one again</button>${others.length ? '<button type="button" class="btn ghost" data-w="pickother">Try another clip</button>' : ""}</div>`; };
  const drawPanel = () => { $("#wt-panel").innerHTML = panel(); wireOrderDrag(); $("#wt-h")?.focus(); drawControls(); };
  const drawControls = () => { const c = $("#wt-ctl"); if (!c) return; const on = S.v && S.phase !== "pick";
    c.hidden = !on; if (!on) return;
    c.innerHTML = `${S.phase === "setup" || S.phase === "feedback" ? `<button type="button" class="btn ghost sm" data-w="pause" aria-pressed="${S.paused}">${S.paused ? "Play" : "Pause"}</button>` : ""}
      <button type="button" class="btn ghost sm" data-w="restart">Start again</button>
      <button type="button" class="btn ghost sm" data-w="caps" aria-pressed="${S.caps}">Captions</button>
      <button type="button" class="btn ghost sm" data-w="big" aria-pressed="${S.big}">Bigger</button>
      <button type="button" class="btn ${S.full ? "" : "ghost "}sm" data-w="full" aria-label="${S.full ? "Exit full screen and go back to normal size" : "Expand the video to fill the screen"}">${S.full ? "Exit full screen" : "Expand"}</button>
      ${S.noVideo ? (window.speechSynthesis ? `<button type="button" class="btn ghost sm" data-w="read" aria-pressed="${S.read}">Read aloud</button>` : "") : `<button type="button" class="btn ghost sm" data-w="sound" aria-pressed="${S.sound}">${S.sound ? "Sound on" : "Play sound"}</button>`}`; };
  const modes = () => `<div class="seg wt-modes" role="group" aria-label="How do you want to do it?">${MODES.map(([k, w]) => `<button type="button" data-w="mode" data-v="${k}" aria-pressed="${S.mode === k}">${w}</button>`).join("")}</div>`;

  const shell = () => { dlg.innerHTML = `<div class="act-in"><header class="act-top"><b class="wt-name">Watch and try</b><button type="button" class="act-exit" data-w="hide" aria-label="Hide this screen and go back to the worker's screen">Hide</button></header>
    <div class="wt-main">${S.v ? `<div class="wt-left"><div id="wt-modes">${modes()}</div>
      <div class="wt-stage" id="wt-stage"><video playsinline muted preload="none" poster="${esc(S.v.clips.poster)}" aria-label="${esc(S.v.title)} clip"></video>
        <div class="wt-ph"><img src="${esc(S.v.clips.poster)}" alt="">${CARD}<span>${esc(S.v.title)}</span></div></div>
      <div class="wt-cap" id="wt-cap" ${S.caps ? "" : "hidden"}></div><div class="row wt-ctl" id="wt-ctl"></div>
      <details class="wt-tr"><summary>Transcript</summary><p>${esc(S.v.transcript)}</p></details></div>` : ""}
      <main class="wt-panel" id="wt-panel"></main></div></div>`;
    dlg.classList.toggle("wt-big", S.big); dlg.classList.toggle("wt-full", S.full);
    vid = $("video"); $(".wt-ph img")?.addEventListener("error", (e) => e.target.remove()); // no poster yet: the calm card
    if (vid) { vid.addEventListener("error", fallBack); vid.addEventListener("timeupdate", () => { S.t = vid.currentTime; showCap(); }); vid.addEventListener("ended", ended); } };
  const start = (v) => { S.v = v; S.phase = "setup"; shell(); drawPanel(); play("setup"); };

  // ---------- Taps, keys and drag ----------
  const real = () => { if (S.v) recordWatch((L.act ??= {}), S.v, S.mode === "skip" ? "skip" : S.mode); store(); const v = S.v; dlg.close(); ctx.onReal?.(v); };
  const W = {
    hide: () => dlg.close(), open: (id) => start(list.find((x) => x.id === id)),
    mode: (k) => { S.mode = k; L.watchMode = k === "skip" ? L.watchMode : k; store(); if (k === "skip") return real();
      $("#wt-modes").innerHTML = modes(); if (S.phase === "decide") { if (k === "show") showMe(); else { S.hint = k === "together" || S.hint; drawPanel(); } } $(`[data-w="mode"][data-v="${k}"]`)?.focus(); },
    decide: toDecide, hint: () => { S.hint = true; drawPanel(); speak(D().hint); },
    tap: (id) => { S.picked = [id]; answered(); }, pick: (id) => { S.picked = [id]; answered(); },
    otap: (id) => { if (!S.pick || S.pick === id) { S.pick = S.pick === id ? "" : id; return drawPanel(); }
      const from = S.order.indexOf(S.pick), to = S.order.indexOf(id); S.order.splice(to, 0, ...S.order.splice(from, 1)); S.pick = ""; drawPanel(); $(`#wo-${CSS.escape(S.order[to])}`)?.focus(); },
    omv: (i, b) => { const to = +i + +b.dataset.s; S.order.splice(to, 0, ...S.order.splice(+i, 1)); drawPanel(); $(`#wo-${CSS.escape(S.order[to])}`)?.focus(); },
    ocheck: () => { S.picked = [...S.order]; answered(); },
    replay: () => { S.phase = "setup"; drawPanel(); play("setup", S.v.captions.setup.at(-1)[0]); }, // the decision moment, then try again
    again: () => { S.phase = "setup"; drawPanel(); play("setup"); },
    reveal: () => { play("reveal"); }, next: () => ended(),
    pickother: () => { stop(); S.v = null; S.phase = "pick"; shell(); drawPanel(); },
    real, pause: () => { S.paused = !S.paused; if (vid && !S.noVideo) S.paused ? vid.pause() : vid.play().catch(() => {}); drawControls(); $('[data-w="pause"]')?.focus(); },
    restart: () => { S.phase = "setup"; drawPanel(); play("setup"); },
    big: () => { S.big = !S.big; localStorage.setItem("wtBig", S.big ? "1" : "0"); dlg.classList.toggle("wt-big", S.big); drawControls(); $('[data-w="big"]')?.focus(); },
    full: () => setFull(!S.full),
    caps: () => { S.caps = !S.caps; $("#wt-cap").hidden = !S.caps; drawControls(); $('[data-w="caps"]')?.focus(); },
    sound: () => { S.sound = !S.sound; if (vid) vid.muted = !S.sound; drawControls(); $('[data-w="sound"]')?.focus(); },
    read: () => { S.read = !S.read; if (!S.read) speechSynthesis.cancel(); else speak(captionAt(caps(), S.t) || $("#wt-h")?.textContent); drawControls(); $('[data-w="read"]')?.focus(); },
  };
  const wireOrderDrag = () => dlg.querySelectorAll("#wt-order [draggable=true]").forEach((li) => {
    li.ondragstart = (e) => e.dataTransfer.setData("text/plain", li.dataset.i); li.ondragover = (e) => e.preventDefault();
    li.ondrop = (e) => { e.preventDefault(); const from = +e.dataTransfer.getData("text/plain"), to = +li.dataset.i; S.order.splice(to, 0, ...S.order.splice(from, 1)); drawPanel(); }; });
  dlg.addEventListener("click", (e) => { const b = e.target.closest("[data-w]"); if (!b || b.disabled) return; W[b.dataset.w]?.(b.dataset.v, b); });
  dlg.addEventListener("cancel", (e) => { e.preventDefault(); if (S.full) setFull(false); else dlg.close(); }); // Esc: back to normal size first, then the discreet exit
  dlg.addEventListener("close", () => { setFull(false); document.removeEventListener("fullscreenchange", onFs); stop(); if (vid) vid.removeAttribute("src"); window.speechSynthesis?.cancel(); dlg.remove(); ctx.onClose?.(); });

  shell(); dlg.showModal();
  if (S.v) start(S.v); else drawPanel();
  return dlg;
}
