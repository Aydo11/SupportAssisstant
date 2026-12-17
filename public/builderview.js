// Write your own, on Get ready step 1 (app.js chooseFocus): the worker writes what they want to work on today, Build session
// asks the AI (POST /api/build-focus), and "Here's your session" shows it to check and edit. Use this sends it as the focus
// choice, so Get ready, the session screen, the material and the write-up follow it like any other focus.
// Rules and checks are in custombuild.js (the server checks the edited card again).
import { EXAMPLES, PROMPT, MAX_TEXT, NOT_LINKED, catalogue, safeguardOf } from "/custombuild.js";
import { adviceHtml } from "/advice.js";
import { micBtn, wireMics } from "/mic.js";
import { aiWorking } from "/working.js";
import { esc } from "/flows/kit.js";

const STAGE_NAME = { checkin: "Check in", focus: "Today's focus", next: "Agree what's next" };

// The 4th option card, beside the 3 focus choices and Something else.
export const ownOption = (fn) => `<label class="check fo-opt fo-own-opt"><input type="radio" name="fo" value="own"><span class="fo-ico" aria-hidden="true">✎</span><span class="grow"><b>Write your own</b><br><span class="muted">Say what you want to work on with ${esc(fn)}. Pathway builds the session for you to check.</span></span></label>`;

// The box under it. last: last week's own focus (from the signed note), to use again.
export const ownBox = (fn, last) => `<section id="fo-own-wrap" class="stack fo-own" aria-labelledby="fo-own-h" hidden>
  <h2 id="fo-own-h" class="label">Write your own</h2>
  <label for="fo-own-t">${esc(PROMPT)}</label>
  <div class="fo-own-in" data-no-boxai><textarea id="fo-own-t" rows="3" maxlength="${MAX_TEXT}" aria-describedby="fo-own-hint" placeholder="e.g. Help ${esc(fn)} get ready for a benefits phone call next week. They feel nervous on the phone."></textarea>${micBtn("fo-own-t", "Say it instead of typing")}</div>
  <div class="muted" id="fo-own-hint">Up to ${MAX_TEXT} letters. Only what you know: Pathway never adds facts about ${esc(fn)}.</div>
  <div class="chips tap" role="group" aria-label="Examples: tap to fill the box">${EXAMPLES.map((x) => `<button type="button" class="chip" data-own-ex="${esc(x)}">${esc(x)}</button>`).join("")}</div>
  <div class="row"><button type="button" class="btn ghost" id="fo-own-deep" title="Adds the why and what to watch for, from the file">Make it deeper</button><button type="button" class="btn" id="fo-own-build">Build session</button>${last ? `<button type="button" class="btn ghost" id="fo-own-last">Use last week's again: ${esc(last.title)}</button>` : ""}</div>
  <div id="fo-own-sg"></div><div id="fo-own-st" role="status" aria-live="polite"></div><div id="fo-own-out"></div></section>`;

const chk = (name, id, label) => `<label class="check"><input type="checkbox" data-own-${name}="${esc(id)}" checked><span>${esc(label)}</span></label>`;
// "Here's your session": every part can be changed or left out before Use this.
function preview(b, fn) {
  const cat = catalogue(), nm = (list, id, k) => list.find((x) => x.id === id)?.[k] ?? id;
  return `<section class="card stack fo-own-card" aria-labelledby="fo-own-ph" tabindex="-1" data-no-boxai>
  <div class="row between"><h2 id="fo-own-ph">Here's your session</h2><span class="vs-pill amber">AI-made: check it</span></div>
  <p class="muted">Built from your words and ${esc(fn)}'s file. Change anything, untick what you don't want, then Use this.</p>
  <label for="fo-own-title">Focus title</label><input id="fo-own-title" maxlength="80" value="${esc(b.title)}">
  <div><b>Links to:</b> ${esc(b.linked)}${b.linked === NOT_LINKED ? `<div class="muted">${esc(b.suggest || "If it matters to them, add it to the support plan.")} Nothing on the plan changes unless you change it.</div>` : ""}</div>
  <fieldset class="stack"><legend class="label">Get ready questions</legend>${b.questions.map((q, i) => `<label class="sr" for="fo-own-q${i}">Question ${i + 1}</label><input id="fo-own-q${i}" data-own-q maxlength="200" value="${esc(q)}">`).join("") || '<div class="muted">None: the usual questions are used.</div>'}<div class="muted">Clear a box to leave that question out.</div></fieldset>
  <fieldset class="stack"><legend class="label">Session guide steps</legend><ol class="fo-own-steps">${b.steps.map((s, i) => `<li data-own-step="${i}"><span class="vs-pill plain">${esc(STAGE_NAME[s.stage])}</span>
    <label for="fo-own-s${i}" class="sr">Step ${i + 1} title</label><input id="fo-own-s${i}" data-own-st maxlength="100" value="${esc(s.title)}">
    <label for="fo-own-y${i}" class="sr">Step ${i + 1}: what to say</label><textarea id="fo-own-y${i}" data-own-say rows="2" maxlength="300">${esc(s.say)}</textarea></li>`).join("")}</ol>
    <div class="muted">Clear a title to leave that step out. Check in and Agree what's next are added if they are missing.</div></fieldset>
  ${b.materials.length || b.sheet ? `<fieldset class="stack"><legend class="label">Material sheets</legend>${b.materials.map((id) => chk("mat", id, nm(cat.materials, id, "name"))).join("")}${b.sheet ? `<label class="check"><input type="checkbox" data-own-sheet checked><span>Made for today: ${esc(b.sheet.title)}<br><span class="muted">${esc([...b.sheet.steps, ...b.sheet.questions].slice(0, 3).join(" · "))}</span></span></label>` : ""}</fieldset>` : ""}
  ${b.activities.length ? `<fieldset class="stack"><legend class="label">Activities and practice games</legend>${b.activities.map((id) => chk("act", id, nm(cat.activities, id, "title"))).join("")}</fieldset>` : ""}
  ${b.videos.length ? `<fieldset class="stack"><legend class="label">Videos</legend>${b.videos.map((id) => chk("vid", id, nm(cat.videos, id, "title"))).join("")}</fieldset>` : ""}
  ${b.nextSteps.length ? `<div><div class="label">Next step ideas (${esc(fn)} agrees their own)</div><ul class="brief">${b.nextSteps.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
  ${b.dropped ? `<div class="muted">${b.dropped} thing${b.dropped === 1 ? " was" : "s were"} left out: not in Pathway's lists, or a number or link not from the Services directory.</div>` : ""}
  <div class="row"><button type="button" class="btn ghost" id="fo-own-again">Rebuild</button><button type="button" class="btn" id="fo-own-use">Use this</button></div></section>`;
}

// ctx: { r, fn, api, toast, start: an earlier build to show (this prep's, or none) }. Returns { build(): the checked card, or null }.
export function wireOwn(form, { r, fn, api, toast, start }) {
  const $ = (s) => form.querySelector(s), box = $("#fo-own-t"), out = $("#fo-own-out"), st = $("#fo-own-st");
  let build = null;
  wireMics(form.querySelector("#fo-own-wrap"), toast);
  const show = (b, focus = true) => { build = b; out.innerHTML = preview(b, fn); out.querySelector("#fo-own-again").onclick = run; out.querySelector("#fo-own-use").onclick = () => form.requestSubmit();
    if (focus) out.querySelector(".fo-own-card").focus(); };
  // The existing safeguarding prompt (the session screen's red card), from the instant word check on the words typed.
  const sg = (text) => { const a = safeguardOf(text), el = $("#fo-own-sg"); el.innerHTML = a ? adviceHtml({ ...a, services: [] }) : ""; };
  $("#fo-own-sg").addEventListener("click", async (e) => { const k = e.target.closest("[data-adv]")?.dataset.adv, el = $("#fo-own-sg");
    if (k === "ok") { el.innerHTML = ""; return box.focus(); }
    if (k === "more") { if (dispatchEvent(new CustomEvent("asst-ask", { cancelable: true, detail: `"${box.value.trim()}" How do I help with this?` }))) toast("The assistant is not available here."); return; }
    if (k === "worry") { el.insertAdjacentHTML("beforeend", `<div class="card stack" id="fo-own-worry"><label for="fo-own-w">What is the concern? Say what you saw or heard.</label><textarea id="fo-own-w" rows="3"></textarea><div class="muted">This goes to the top of your manager's list straight away, with your name and the time. It cannot be deleted.</div><button type="button" class="btn" id="fo-own-send">Send to my manager</button></div>`);
      e.target.closest("[data-adv]").hidden = true; return $("#fo-own-w").focus(); }
    if (e.target.id === "fo-own-send") { const t = $("#fo-own-w").value.trim(); if (!t) return $("#fo-own-w").focus();
      try { await api("/api/concern", { id: r.id, text: t }); $("#fo-own-worry").innerHTML = "<b>Sent to your manager.</b>"; toast("Concern sent to your manager"); }
      catch (err) { toast(err.offline ? "No signal: phone your manager or on-call now." : err.message); } }
  });
  form.querySelectorAll("[data-own-ex]").forEach((b) => (b.onclick = () => { box.value = b.dataset.ownEx; box.focus(); }));
  async function run() {
    const text = box.value.trim();
    if (text.length < 3) { st.textContent = "Say what you want to work on first."; return box.focus(); }
    sg(text);
    if (!navigator.onLine) { st.innerHTML = `<div class="alert">Building a session needs signal. Pick one of the choices above, or try again when you have signal.</div>`; return; }
    const b = $("#fo-own-build"); b.disabled = true; st.textContent = "";
    aiWorking(out, ["Reading your words…", `Reading ${fn}'s file and plan…`, "Picking sheets, activities and videos…", "Writing the questions and steps…"], { compact: true });
    try { show((await api("/api/build-focus", { id: r.id, text })).build); }
    catch (e) { out.innerHTML = ""; st.innerHTML = `<div class="alert">${e.offline ? "Building a session needs signal. Pick one of the choices above, or try again when you have signal." : esc(e.message)}</div>`; }
    finally { b.disabled = false; }
  }
  $("#fo-own-build").onclick = run;
  // Make it deeper: the quick model rewrites the box with the why and what to watch for, from the file. Undo puts the worker's words back.
  $("#fo-own-deep").onclick = async (e) => {
    const b = e.currentTarget, was = box.value.trim();
    if (was.length < 3) { st.textContent = "Write a few words first, then Make it deeper."; return box.focus(); }
    if (!navigator.onLine) { st.textContent = "Make it deeper needs signal."; return; }
    b.disabled = true; st.textContent = "Adding detail from the file…";
    try {
      box.value = (await api("/api/build-focus/deepen", { id: r.id, text: was })).text; box.focus();
      st.innerHTML = `Added detail from ${esc(fn)}'s file. Check it and change anything. <button type="button" class="asst-tx" id="fo-own-undo">Undo</button>`;
      $("#fo-own-undo").onclick = () => { box.value = was; st.textContent = "Back to your words."; box.focus(); };
    } catch (err) { st.textContent = err.offline ? "Make it deeper needs signal." : err.message; }
    finally { b.disabled = false; }
  };
  $("#fo-own-last")?.addEventListener("click", () => { box.value = start?.text || box.value; show(start); });
  if (start) { box.value = start.text ?? ""; show(start, false); }
  return {
    // The card as edited: cleared boxes and unticked items left out. The server checks it all again.
    build: () => build && { ...build, title: out.querySelector("#fo-own-title")?.value.trim() || build.title,
      questions: [...out.querySelectorAll("[data-own-q]")].map((x) => x.value.trim()).filter(Boolean),
      steps: build.steps.map((s, i) => { const li = out.querySelector(`[data-own-step="${i}"]`); return { ...s, title: li?.querySelector("[data-own-st]").value.trim() ?? s.title, say: li?.querySelector("[data-own-say]").value.trim() ?? s.say }; }).filter((s) => s.title),
      materials: build.materials.filter((id) => out.querySelector(`[data-own-mat="${CSS.escape(id)}"]`)?.checked), activities: build.activities.filter((id) => out.querySelector(`[data-own-act="${CSS.escape(id)}"]`)?.checked),
      videos: build.videos.filter((id) => out.querySelector(`[data-own-vid="${CSS.escape(id)}"]`)?.checked), sheet: out.querySelector("[data-own-sheet]")?.checked ? build.sheet : null },
  };
}
