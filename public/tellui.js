// "Tell me about the visit": one big box (type or speak). The kind-of-contact hint is code, so it works offline;
// "Fill in the boxes" asks the AI (POST /api/tell) and fills the write-up boxes as suggestions marked "From what you said, check it".
// A suggestion is not saved (keep() skips data-tell boxes) until the worker taps "Looks right" or changes it.
import { esc } from "/aiui.js";
import { micBtn, wireMics } from "/mic.js";
import { kindHint, KIND, tellBoxes } from "/tell.js";
import { tellConflicts } from "/writeup.js";

// extra: what goes under the box (the write-up adds its word count and Elaborate).
export const tellCard = ({ first, live = false, extra = "" }) => `<section class="card tell" id="tell-card" aria-labelledby="tell-h">
  <h2 id="tell-h">Tell me about the visit</h2>
  <div class="muted">Say or type what happened, in your own words: where, how long, what you did, what ${esc(first)} did, what came of it, what they said (in quotes), how they seemed, any worries, and what's next.${live ? " It fills in the write-up for you to check." : " The boxes below fill in as suggestions. Nothing is kept until you check it."}</div>
  <div class="lv-in"><label class="sr" for="tell">What happened</label><textarea id="tell" rows="5" class="big" placeholder="e.g. Met ${esc(first)} in their room at 2pm for 45 minutes. We rang the council together. ${esc(first)} filled in the form themselves. They said &quot;I feel calmer now&quot;. Next step: ${esc(first)} to post the form by Friday."></textarea>${micBtn("tell", "Speak instead of typing")}</div>${extra}
  <div id="tell-kind" aria-live="polite"></div>
  ${live ? "" : `<div class="cta-inline"><button type="button" class="btn" id="tell-go">Fill in the boxes</button></div><div id="tell-out" aria-live="polite"></div>`}
</section>`;

// The kind-of-contact suggestion, and the switch to the short form on the worker's tap (the words go with them).
export function wireTellKind(root, id, extra = () => "") {
  const box = root.querySelector("#tell"), out = root.querySelector("#tell-kind");
  let no = "";
  const draw = (kind = kindHint(box.value) || extra()) => {
    out.innerHTML = KIND[kind] && kind !== no ? `<div class="card soft tell-kind"><b>This sounds like ${esc(KIND[kind].label)}.</b> Use the short form instead? <span class="muted">Your words go with you.</span>
      <div class="row"><button type="button" class="btn sm" data-kind-go="${kind}">Use the short form</button><button type="button" class="btn ghost sm" data-kind-no="${kind}">No, it was a session</button></div></div>` : "";
    out.querySelector("[data-kind-go]")?.addEventListener("click", () => {
      sessionStorage.setItem(`carry:${id}`, JSON.stringify({ kind, text: box.value.trim() }));
      location.hash = KIND[kind].go(id);
    });
    out.querySelector("[data-kind-no]")?.addEventListener("click", () => { no = kind; draw(); });
  };
  let t;
  box.addEventListener("input", () => { clearTimeout(t); t = setTimeout(draw, 400); });
  draw();
  return draw;
}

// The words carried to a short form: read once, then gone.
export function takeCarry(id) {
  const raw = sessionStorage.getItem(`carry:${id}`);
  sessionStorage.removeItem(`carry:${id}`);
  try { return raw ? JSON.parse(raw) : null; } catch { return null; }
}

// Fill the write-up boxes from a checked reply. Never over what the worker already typed or picked.
export function fillFromTell(app, x, { onDone = () => {} } = {}) {
  const { box, picks } = tellBoxes(x), $ = (q) => app.querySelector(q), filled = [];
  const mark = (el, anchor) => {
    el.dataset.tell = "1";
    el.classList.add("from-tell");
    anchor.insertAdjacentHTML("afterend", `<div class="tell-mark" data-tell-for="${esc(el.id || el.name)}"><span>From what you said, check it</span><button type="button" class="btn sm" data-tell-ok>Looks right</button><button type="button" class="btn ghost sm" data-tell-clear>Clear</button></div>`);
  };
  const kept = {}; // a box that already has an answer keeps it; a different one in the recap is said, never put in
  for (const [k, v] of Object.entries(box)) {
    const el = $(`#${k}`);
    if (el?.value.trim() && ["len", "start", "sdate", "loc", "home", "present"].includes(k)) kept[k] = el.value; // short facts only: long boxes often say more than the recap
    if (!el || el.value.trim()) continue;
    const step = el.closest("[data-ns]");
    if (step) step.hidden = false;
    el.value = v;
    if (el.type === "hidden") el.dispatchEvent(new Event("change")); // the picker shows it; keep() skips data-tell
    mark(el, el.closest(".dp") ?? el);
    filled.push(k);
  }
  for (const [name, vals] of Object.entries(picks)) {
    const all = [...app.querySelectorAll(`[name="${name}"]`)];
    if (!all.length || all.some((i) => i.checked && !(name === "how"))) continue; // "how" starts on a default: what they said wins
    all.forEach((i) => { i.checked = vals.includes(i.value); i.dataset.tell = "1"; });
    const group = all[0].closest(".choices");
    group.classList.add("from-tell");
    mark(all[0], group);
    filled.push(name);
  }
  // Check: keep it (now saved like typing) or clear it.
  app.querySelectorAll(".tell-mark").forEach((m) => {
    const key = m.dataset.tellFor, els = [...app.querySelectorAll(`#${CSS.escape(key)}, [name="${CSS.escape(key)}"]`)];
    const done = () => { els.forEach((el) => { delete el.dataset.tell; el.classList.remove("from-tell"); }); m.previousElementSibling?.classList.remove("from-tell"); m.remove(); onDone(); };
    m.querySelector("[data-tell-ok]").onclick = () => { done(); els[0].dispatchEvent(new Event(els[0].type === "radio" || els[0].type === "checkbox" ? "change" : "input", { bubbles: true })); };
    m.querySelector("[data-tell-clear]").onclick = () => { els.forEach((el) => (el.type === "radio" || el.type === "checkbox" ? (el.checked = false) : (el.value = ""))); els.forEach((el) => el.type === "hidden" && el.dispatchEvent(new Event("change"))); done(); };
  });
  // Typing in a suggested box makes it the worker's own.
  app.addEventListener("input", (e) => { if (e.target.dataset?.tell && e.isTrusted) { delete e.target.dataset.tell; e.target.classList.remove("from-tell"); app.querySelector(`.tell-mark[data-tell-for="${CSS.escape(e.target.id)}"]`)?.remove(); } }, { capture: true, signal: app.pageOff?.signal });
  filled.conflicts = tellConflicts(Object.fromEntries(Object.keys(kept).map((k) => [k, box[k]])), kept, { len: "the length (minutes)", start: "the start time", sdate: "the date", loc: "where", home: "their room", present: "who was there" });
  return filled;
}
export const unchecked = (app) => app.querySelector(".tell-mark");
