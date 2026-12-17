// The AI button on a box: on session pages every box the AI may write in gets a small "AI" button at its top-right
// (shown on hover or focus on a laptop, always on a phone; Ctrl+Space or Alt+A in the box does the same). It turns the
// box into a prompt: say what to write, and the assistant writes it in, using only the prompt, what is already in the
// box and the file (the same request and checks as choosing a box). The result is a preview: nothing changes in the box
// until Keep, which writes it in the way Apply does (input and change events, so the page's draft saves as usual).
// Undo and Esc leave the box exactly as it was: its text is never touched before Keep.
import { esc, quickAsks, wireAsks, aiTrouble } from "/aiui.js";
import { aiButtonFor } from "/pagectx.js";
import { aiWorking } from "/working.js";

import { SR } from "/mic.js";
const SPARK = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>`;
const MIC = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>`;

// ok: may the assistant write in this box. label: the box's name. ask(text, box, info): the assistant's reply, with
// m.decide(yes) to record Keep or Undo. write(box, text): put the words in (Apply's way). say: a screen-reader line.
export function boxAi({ ok, label, page, say, write, kindOf, ask, canUse }) {
  const app = document.getElementById("app");
  const eligible = (x) => canUse() && !x.closest("[data-no-boxai]") && ok(x) && aiButtonFor({ page: page(), box: { tag: x.tagName, type: x.type, readOnly: x.readOnly, disabled: x.disabled, name: x.name, id: x.id } });
  // One button per box, just before it in the page (the page's own helpers often sit just after a box), sitting on its top edge at the right, clear of the text.
  const place = () => {
    const boxes = canUse() ? [...app.querySelectorAll("textarea, input")].filter(eligible) : [];
    app.querySelectorAll(".ai-box-btn").forEach((b) => !boxes.includes(b.nextElementSibling) && b.remove());
    for (const x of boxes) {
      let b = x.previousElementSibling;
      if (!b?.classList.contains("ai-box-btn")) {
        b = Object.assign(document.createElement("button"), { type: "button", className: "ai-box-btn", innerHTML: `${SPARK}<span></span>` });
        b.setAttribute("aria-keyshortcuts", "Control+Space Alt+A");
        b.onclick = () => start(x);
        x.before(b);
      }
      // Named by what it does: an empty box gets help to write; a box with words gets them built on.
      const what = x.value.trim() ? "Elaborate" : "Help me write";
      if (b.lastElementChild.textContent !== what) { b.lastElementChild.textContent = what; b.setAttribute("aria-label", `${what} with AI: ${label(x)}`); }
      const off = !x.offsetParent || x.classList.contains("ai-hide");
      if (b.hidden !== off) b.hidden = off;
      // Laptop: over the box's top-right edge. Phone (ai.css): it sits on its own line above the box, so no place is set.
      const over = !off && getComputedStyle(b).position === "absolute";
      // A microphone beside the box keeps its own space: the button moves left of it.
      const mic = x.parentElement?.querySelector(":scope > [data-mic], :scope > .lv-mic"), gap = mic?.offsetParent ? mic.offsetWidth + 12 : 0;
      Object.assign(b.style, over ? { top: `${x.offsetTop - b.offsetHeight + 3}px`, left: `${x.offsetLeft + x.offsetWidth - b.offsetWidth - 8 - gap}px` } : { top: "", left: "" });
    }
  };
  let queued = 0;
  const later = () => { clearTimeout(queued); queued = setTimeout(place, 30); }; // once per burst of page changes
  new MutationObserver(later).observe(app, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "open"] }); // "open": a <details> opening moves the boxes below it
  addEventListener("resize", later);
  addEventListener("routed", later);
  document.addEventListener("input", later);
  document.addEventListener("keydown", (e) => {
    if (((e.ctrlKey && e.code === "Space") || (e.altKey && !e.ctrlKey && e.key.toLowerCase() === "a")) && eligible(document.activeElement)) { e.preventDefault(); start(document.activeElement); }
  });

  // Prompt mode: the box is hidden and a prompt bar takes its place until Keep, Undo or Cancel.
  const start = (x) => {
    if (x.classList.contains("ai-hide")) return; // already a prompt
    const name = label(x), had = x.value, id = `ai-p-${Date.now()}`;
    const bar = document.createElement("div");
    bar.className = "ai-prompt";
    bar.setAttribute("role", "group");
    bar.setAttribute("aria-label", `AI writing in ${name}`);
    bar.innerHTML = `${had.trim() ? `<div class="ai-p-cur"><span class="ai-p-curl">Current text will be used too</span><div class="ai-p-curt">${esc(had)}</div></div>` : ""}
      <div class="ai-p-row"><span class="ai-p-spark">${SPARK}</span><label class="sr" for="${id}">Tell the AI what to write in ${esc(name)}</label>
        <textarea id="${id}" rows="2" placeholder="Tell the AI what to write… e.g. &quot;say we rang the GP and booked for Monday&quot;"></textarea>
        ${SR ? `<button type="button" class="icon-btn ai-p-mic" aria-pressed="false" aria-label="Speak your prompt">${MIC}</button>` : ""}</div>
      <div class="ai-p-work" hidden><i></i><i></i><i></i><span>AI is writing…</span></div>
      <div class="ai-p-out" hidden></div>
      <div class="ai-p-acts"></div>`;
    const q = bar.querySelector("textarea"), acts = bar.querySelector(".ai-p-acts"), out = bar.querySelector(".ai-p-out"), work = bar.querySelector(".ai-p-work");
    // "Elaborate": the request is filled in for them, so one more tap writes it out fuller. They can change it first.
    if (had.trim()) q.value = "Elaborate: write this out more fully, using only what is already here. Add no new facts.";
    // The prompt is not part of the page's form: its typing must not reach the page's autosave or shortcuts.
    for (const t of ["input", "change", "keydown", "keyup"]) bar.addEventListener(t, (e) => e.stopPropagation());
    let m = null, state = "", answers = []; // answers: quick answers so far, each Add and rewrite sends them all
    const show = (s) => {
      state = s;
      bar.classList.toggle("working", s === "working");
      work.hidden = s !== "working";
      if (s === "working") aiWorking(work, ["AI is writing…", "Using only what you gave…", "Keeping their words exactly…"], { compact: true });
      q.closest(".ai-p-row").hidden = s === "preview";
      acts.innerHTML = { ask: `<button type="button" class="btn sm" data-send>Send</button><button type="button" class="btn ghost sm" data-cancel>Cancel</button>`,
        preview: `<button type="button" class="btn sm" data-keep>Keep</button><button type="button" class="btn ghost sm" data-undo>Undo</button><button type="button" class="btn ghost sm" data-again>Try again</button>`,
        error: `<button type="button" class="btn sm" data-again>Try again</button><button type="button" class="btn ghost sm" data-cancel>Type it yourself</button>`, working: "" }[s];
    };
    const finish = () => { rec?.stop(); bar.remove(); x.classList.remove("ai-hide"); later(); x.focus({ preventScroll: true }); };
    const send = async (more = []) => {
      const text = q.value.trim();
      if (!text) { q.focus(); return say("Type what you want the AI to write first."); }
      show("working"); out.hidden = true;
      say(`AI is writing in ${name}.`);
      if (more.length) { drop(); answers = [...answers, ...more]; }
      m = await ask(text, x, { label: name, text: had, kind: kindOf(x) }, answers);
      const edit = m.actions?.find((a) => a.kind === "edit");
      out.hidden = false;
      if (edit) {
        out.innerHTML = `<div class="ai-p-outl">AI's version, not saved yet</div><div class="ai-p-outt">${esc(edit.after)}</div>${quickAsks(m.questions)}`;
        wireAsks(out, send);
        show("preview");
        acts.querySelector("[data-keep]").focus();
        say(`Here is the AI's version for ${name}: ${edit.after}. Keep, Undo or Try again.`);
      } else {
        out.innerHTML = `<div class="warn-text">${esc(m.error || m.reply || "Nothing came back.")}</div>${quickAsks(m.questions)}`;
        wireAsks(out, send);
        show("error");
        acts.querySelector("[data-again]").focus();
        say(m.error || m.reply || "Nothing came back.");
      }
    };
    const drop = () => m?.decide && m.actions?.some((a) => a.kind === "edit" && !a.done) && m.decide(false).catch(() => {}); // recorded as Not applied
    const undo = () => { drop(); finish(); say(`Undone. ${name} is as it was.`); };
    const again = () => { drop(); m = null; out.hidden = true; show("ask"); q.focus(); };
    const keep = async () => {
      acts.querySelectorAll("button").forEach((b) => (b.disabled = true));
      try {
        const res = await m.decide(true);
        finish();
        write(x, res.after); // input and change: the page's draft saves as usual
      } catch (err) {
        out.insertAdjacentHTML("beforeend", `<div class="alert" role="alert">${esc(aiTrouble(err))}</div>`);
        acts.querySelectorAll("button").forEach((b) => (b.disabled = false));
      }
    };
    acts.onclick = (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if ("send" in b.dataset) { answers = []; send(); } else if ("keep" in b.dataset) keep(); else if ("undo" in b.dataset) undo(); else if ("again" in b.dataset) again();
      else if ("cancel" in b.dataset) { drop(); finish(); say("Cancelled."); }
    };
    bar.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.preventDefault(); if (state === "preview") undo(); else if (state !== "working") { drop(); finish(); say("Cancelled."); } }
      if (e.key === "Enter" && !e.shiftKey && e.target === q && state === "ask") { e.preventDefault(); answers = []; send(); }
    });
    // Speak the prompt instead of typing it (Chrome, Edge, Safari).
    let rec = null;
    const mic = bar.querySelector(".ai-p-mic");
    if (mic) mic.onclick = () => {
      if (rec) return rec.stop();
      rec = Object.assign(new SR(), { lang: "en-GB", interimResults: true, maxAlternatives: 1 });
      const was = q.value;
      rec.onresult = (e) => { q.value = `${was}${was ? " " : ""}${[...e.results].map((r) => r[0].transcript).join("")}`; };
      rec.onerror = () => say("Didn't catch that. Try again or type.");
      rec.onend = () => { rec = null; mic.setAttribute("aria-pressed", "false"); };
      mic.setAttribute("aria-pressed", "true");
      rec.start();
    };
    (x.previousElementSibling?.classList.contains("ai-box-btn") ? x.previousElementSibling : x).before(bar);
    x.classList.add("ai-hide");
    later();
    show("ask");
    q.focus();
    say(`Tell the AI what to write in ${name}. Enter sends, Escape cancels.`);
  };
}
