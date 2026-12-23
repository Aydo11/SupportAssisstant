// "Show me how": a 10 to 20 second demo of one stage, played in a small phone frame with made-up data (Casey Example).
// It uses the app's own classes and styles, a pointer (shared with walk.js), typing and ticks, all with the Web Animations API.
// No video, no outside services. Reduced motion gets a numbered still sequence. "Try it yourself" lets the worker tap
// through the same screen: it lives only inside the dialog, so it never writes to the session or the store.
import { STAGES, stageAt, stageGuide } from "./stages.js"; import { FACE } from "./voice.js";

// The pointer, shared with the guided walkthrough (walk.js).
export const HAND = `<svg width="34" height="34" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3l14 8-6 1.6L10 19z" fill="#fff" stroke="#111418" stroke-width="1.6" stroke-linejoin="round"/></svg>`;

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const DEMO_PERSON = { first: "Casey", focus: "Money and rent" }; // made up: never a real resident

// Each stage's script: what the pointer does, in order. at: a selector inside the demo screen.
export const DEMOS = {
  ready: [{ cap: "Check today's focus. Casey chose it.", act: "look", at: ".d-focus" }, { cap: "Read the 3 things to know before you go.", act: "look", at: ".d-know" }, { cap: "Tap Start the visit.", act: "tap", at: ".d-start" }],
  checkin: [{ cap: "Ask how last time's step went.", act: "look", at: ".lv-say" }, { cap: "Write or say their answer. Their exact words go in quotes.", act: "type", at: ".d-box", text: '"I posted the form on Monday"' }, { cap: "Tap Done.", act: "tap", at: ".lv-out.done" }, { cap: "It ticks off. On to the next one.", act: "tick", at: ".lv-out.done" }],
  focus: [{ cap: "Say what the step is for.", act: "look", at: ".lv-say" }, { cap: "Do it together: tick each thing as you go.", act: "tap", at: ".d-do" }, { cap: "Tap Done when it's done.", act: "tap", at: ".lv-out.done" }, { cap: "Nice, that's done.", act: "tick", at: ".lv-out.done" }],
  next: [{ cap: "Say what will happen.", act: "type", at: ".d-box", text: "Post the form to the council" }, { cap: "Tap who does it.", act: "tap", at: '[data-d="who"]' }, { cap: "Tap when.", act: "tap", at: '[data-d="when"]' }, { cap: "Tap whose idea it was.", act: "tap", at: '[data-d="idea"]' }, { cap: "Add this step.", act: "tap", at: ".d-add" }],
  felt: [{ cap: "Any safeguarding worries? Tap No worries, or raise a concern.", act: "tap", at: ".d-safe" }, { cap: "Ask how today felt: they tap a face.", act: "tap", at: '[data-d="face"]' }, { cap: "Tap how they seemed to you.", act: "tap", at: '[data-d="seem"]' }],
  tell: [{ cap: "Tell me about the visit, in your own words.", act: "type", at: ".d-box", text: "Met Casey in their room at 2pm. We rang the council together." }, { cap: "Tap Fill in the boxes.", act: "tap", at: ".d-fill" }, { cap: "Each part is marked From what you said. Check it.", act: "look", at: ".tell-mark" }, { cap: "Tap Looks right.", act: "tap", at: ".d-ok" }],
  check: [{ cap: "Read the full note through.", act: "look", at: ".d-note" }, { cap: "Fix each must-fix item.", act: "tap", at: ".d-fix" }, { cap: "The score goes up.", act: "tick", at: ".d-score" }],
  sign: [{ cap: "Read it back to Casey.", act: "look", at: ".rb-lines" }, { cap: "Casey says: That's right.", act: "tap", at: ".d-right" }, { cap: "Casey signs, you tick, then Approve and sign.", act: "tap", at: ".d-approve" }],
};

// The stage's screen, in the app's own markup, with the made-up person. Nothing in it is a form the app reads.
export function demoScreen(key) {
  const { first, focus } = DEMO_PERSON, gd = stageGuide(key, { first, focus }), st = STAGES[stageAt(key)];
  const head = `<div class="st-head"><div class="st-top"><span class="st-n">Stage ${stageAt(key) + 1} of 8</span><h2 class="st-title">${esc(st.title)}</h2></div><div class="st-todo"><span><b>What to do now:</b> ${esc(gd.todo)}</span></div></div>`;
  const bar = `<div class="lv-row d-bar"><button type="button" class="btn lv-out done">Done</button><button type="button" class="btn lv-out not">Not today</button><button type="button" class="btn lv-out no">They said no</button></div>`;
  const box = (ph) => `<textarea class="d-box" rows="2" placeholder="${esc(ph)}" aria-label="Demo box"></textarea>`;
  const chip = (d, l) => `<button type="button" class="chip" data-d="${d}" aria-pressed="false">${esc(l)}</button>`;
  const body = {
    ready: `<div class="card d-focus"><b>${esc(focus)}</b> <span class="muted">· ${first} chose it</span></div><div class="card d-know"><b>What to know</b><ul><li>Rent letter came last week</li><li>Prefers paper</li><li>Likes mornings</li></ul></div><button type="button" class="btn d-start">Start the visit</button>`,
    checkin: `<div class="lv-key"><div class="lv-lbl">Ask</div><p class="lv-say">Last time you were going to post the form. How did that go?</p></div>${box("Their answer, in quotes")}${bar}`,
    focus: `<div class="lv-key"><div class="lv-lbl">What to say</div><p class="lv-say">Let's look at the rent letter together.</p></div><ul class="d-dolist"><li><button type="button" class="chip d-do" aria-pressed="false">Read the letter</button></li><li><button type="button" class="chip" aria-pressed="false">Ring the council</button></li></ul>${bar}`,
    next: `${box("What will happen?")}<div class="chips tap">${chip("who", "Them")}${chip("", "Me")}${chip("", "Both")}</div><div class="chips tap">${chip("", "Tomorrow")}${chip("when", "In a week")}</div><div class="chips tap">${chip("idea", `${first}'s idea`)}${chip("", "Together")}</div><button type="button" class="btn d-add">Add this step</button>`,
    felt: `<button type="button" class="btn d-safe">No worries</button><div class="lv-faces">${Object.values(FACE).map((f, i) => `<button type="button" class="lv-face"${i === 3 ? ' data-d="face"' : ""} aria-pressed="false">${f}</button>`).join("")}</div><div class="chips tap">${chip("seem", "Settled")}${chip("", "Tired")}</div>`,
    tell: `${box("Say or type what happened")}<button type="button" class="btn d-fill">Fill in the boxes</button><div class="card"><b>What we did</b><div class="from-tell">We rang the council together.</div><div class="tell-mark"><span>From what you said, check it</span><button type="button" class="btn sm d-ok">Looks right</button></div></div>`,
    check: `<div class="card d-note"><b>Need and goal:</b> Money and rent… <b>What came out of it:</b> Payment plan agreed…</div><div class="card"><b>Must fix</b><div><button type="button" class="btn sm d-fix">Fix with AI</button> No proof saved</div></div><div class="card d-score"><b>Note strength</b> <span class="pill GREEN">16 of 20</span></div>`,
    sign: `<div class="card rb-card"><ul class="rb-lines"><li><b>What we did</b> We rang the council.</li><li><b>What's next</b> You post the form by Friday.</li></ul><div class="choices"><button type="button" class="btn d-right">That's right</button></div></div><button type="button" class="btn d-approve">Approve and sign</button>`,
  }[key];
  return `<div class="live demo-live">${head}<article class="lv-card">${body}</article></div>`;
}
// Reduced motion: the same steps as a numbered list, no movement.
export const demoStill = (key) => `<ol class="demo-still">${DEMOS[key].map((x, i) => `<li><span class="demo-n">${i + 1}</span>${esc(x.cap)}</li>`).join("")}</ol>`;
// Practice: the step moves on only when the highlighted thing is tapped. Pure: no store, no network.
export const practiceNext = (key, i, tapped) => (DEMOS[key][i] && tapped === DEMOS[key][i].at ? i + 1 : i);

export function openDemo(key, { opener } = {}) {
  const script = DEMOS[key], st = STAGES[stageAt(key)];
  if (!script) return;
  document.querySelector(".demo-sheet")?.remove();
  const dlg = document.createElement("dialog");
  dlg.className = "demo-sheet";
  dlg.setAttribute("aria-label", `Show me how: ${st.title}. A demo with made-up data.`);
  dlg.innerHTML = `<div class="demo-top"><b>Show me how: ${esc(st.title)}</b><span class="pill soft">Demo: made-up data</span><button type="button" class="icon-btn" data-k="close" aria-label="Close the demo">✕</button></div>
    <div class="demo-body">${calm() ? demoStill(key) : `<div class="demo-phone"><div class="demo-screen" inert>${demoScreen(key)}</div><div class="wk-hand demo-hand">${HAND}</div></div>`}</div>
    ${calm() ? "" : `<p class="wk-cap demo-cap" aria-live="polite"></p><div class="demo-count muted" aria-live="off"></div>
    <div class="wk-ctl demo-ctl"><button type="button" class="btn sm" data-k="play">Pause</button><button type="button" class="btn ghost sm" data-k="replay">↺ Replay</button><button type="button" class="btn ghost sm" data-k="try">Try it yourself</button></div>`}`;
  document.body.append(dlg);
  dlg.showModal();
  let i = 0, playing = true, stop = false, practice = false, wait = null;
  const $ = (q) => dlg.querySelector(q), close = () => { stop = true; dlg.close(); dlg.remove(); opener?.focus(); };
  dlg.addEventListener("cancel", (e) => { e.preventDefault(); close(); });
  $('[data-k="close"]').onclick = close;
  if (calm()) return dlg;
  const screen = $(".demo-screen"), hand = $(".demo-hand"), phone = $(".demo-phone");
  const sleep = (ms) => new Promise((ok) => { wait = setTimeout(ok, ms); });
  const spot = (sel) => screen.querySelector(sel);
  const pointAt = async (el) => {
    const b = el.getBoundingClientRect(), p = phone.getBoundingClientRect(), x = b.left - p.left + b.width / 2, y = b.top - p.top + b.height / 2;
    await hand.animate([{ transform: getComputedStyle(hand).transform === "none" ? "translate(20px, 20px)" : getComputedStyle(hand).transform }, { transform: `translate(${x}px, ${y}px)` }], { duration: 600, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" }).finished;
  };
  const show = (n) => { $(".demo-cap").textContent = script[n]?.cap ?? "Done. Tap Replay, or Try it yourself."; $(".demo-count").textContent = n < script.length ? `Step ${n + 1} of ${script.length}` : `${script.length} of ${script.length}`; };
  const act = async (x) => {
    const el = spot(x.at); if (!el) return;
    el.scrollIntoView({ block: "nearest" });
    await pointAt(el);
    if (x.act === "type") for (const ch of x.text) { if (stop) return; el.value += ch; await sleep(35); }
    if (x.act === "tap") { el.animate([{ transform: "scale(1)" }, { transform: "scale(.94)" }, { transform: "scale(1)" }], { duration: 220 }); el.setAttribute("aria-pressed", "true"); el.classList.add("demo-on"); }
    if (x.act === "tick") { const t = Object.assign(document.createElement("span"), { className: "tick-pop", textContent: "✓" }); el.append(t); t.animate([{ transform: "scale(.4)", opacity: 0 }, { transform: "scale(1.15)", opacity: 1 }, { transform: "scale(1)", opacity: 1 }], { duration: 300, easing: "ease-out", fill: "forwards" }); }
    if (x.act === "look") el.animate([{ outline: "3px solid transparent" }, { outline: "3px solid var(--brand)" }, { outline: "3px solid transparent" }], { duration: 900 });
  };
  const play = async () => {
    while (!stop && !practice && i < script.length) {
      if (!playing) { await sleep(150); continue; }
      show(i);
      await act(script[i]);
      await sleep(1700);
      i++;
    }
    if (!practice) show(i);
  };
  const reset = () => { screen.innerHTML = demoScreen(key); i = 0; };
  $('[data-k="play"]').onclick = (e) => { playing = !playing; e.target.textContent = playing ? "Pause" : "Play"; };
  $('[data-k="replay"]').onclick = () => { practice = false; screen.inert = true; phone.classList.remove("practice"); clearTimeout(wait); reset(); playing = true; $('[data-k="play"]').textContent = "Pause"; stop = false; play(); };
  // Try it yourself: the next thing to tap is highlighted; typing steps fill in on a tap. Nothing leaves this dialog.
  $('[data-k="try"]').onclick = () => {
    practice = true; clearTimeout(wait); reset(); screen.inert = false; phone.classList.add("practice"); hand.style.opacity = 0;
    $(".demo-cap").textContent = `Practice: nothing is saved. ${script[0].cap}`;
    const mark = () => { screen.querySelectorAll(".practice-next").forEach((x) => x.classList.remove("practice-next")); const el = spot(script[i]?.at ?? "-"); el?.classList.add("practice-next"); el?.focus?.(); $(".demo-count").textContent = i < script.length ? `Step ${i + 1} of ${script.length}` : "All done"; };
    screen.onclick = (e) => {
      const want = script[i]; if (!want) return;
      const el = e.target.closest(want.at);
      if (!el) return;
      if (want.act === "type" && !el.value) el.value = want.text;
      if (want.act !== "type") el.setAttribute("aria-pressed", "true");
      if (want.act === "tick" || want.act === "look") el.classList.add("demo-on");
      i = practiceNext(key, i, want.at);
      $(".demo-cap").textContent = i < script.length ? `Practice: nothing is saved. ${script[i].cap}` : "Well done. That's the stage. Practice: nothing was saved.";
      if (!calm()) navigator.vibrate?.(10);
      mark();
    };
    mark();
  };
  hand.style.transform = "translate(20px, 20px)";
  play();
  return dlg;
}
