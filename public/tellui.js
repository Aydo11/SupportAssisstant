// "Tell me about the visit": one big box (type or speak). The kind-of-contact hint is code, so it works offline;
// "Fill in the boxes" asks the AI (POST /api/tell) and fills the write-up boxes as suggestions marked "From what you said, check it".
// A suggestion is not saved (keep() skips data-tell boxes) until the worker taps "Looks right" or changes it.
import { esc } from "/aiui.js";
import { SR, MIC } from "/mic.js";
import { staysOnDevice } from "/stt.js";
import { kindHint, KIND, tellBoxes, SECTIONS, recapChecks } from "/tell.js";
import { tellConflicts } from "/writeup.js";

// extra: what goes under the box (the write-up adds its word count and Elaborate).
export const tellCard = ({ first, live = false, extra = "" }) => `<section class="card tell" id="tell-card" aria-labelledby="tell-h">
  <h2 id="tell-h">Tell me about the visit</h2>
  <p class="recap-lead">Give a short recap in your own words. AI will suggest entries for you to check in the write-up.</p>
  <div class="recap-cues"><span>What did you do?</span><span>What did ${esc(first)} do?</span><span>What changed?</span><span>What was agreed?</span></div>
  ${SR ? `<div class="recap-controls"><button type="button" class="btn recap-go" data-voice-start aria-pressed="false" aria-controls="tell">${MIC}<span>Start voice recap</span></button>
    <span class="recap-dot" aria-hidden="true"></span><span data-voice-time aria-label="Time recording">0:00</span><span class="muted">Up to 5 minutes. Pause any time.</span></div>
    <div class="recap-state" data-voice-state role="status">For your own summary after the visit. ${staysOnDevice() ? "Speech is turned into text on this device: no sound is sent anywhere." : "Your browser's speech service turns speech into text (it may send audio online)."}</div>
    <div class="row recap-fix" data-voice-fix hidden><button type="button" class="btn sm" data-voice-retry>Try again</button><button type="button" class="btn ghost sm" data-voice-type>Type instead</button></div>
    <div class="recap-preview" data-voice-preview aria-live="off"></div>` : '<div class="muted">Voice input is unavailable here. Type below or use your keyboard microphone.</div>'}
  <h3 class="recap-h"><label for="tell">Your recap</label></h3>
  <p class="card soft" id="tell-drafted" role="note" hidden><b>Drafted from the live session: check it.</b> It joins what you tapped and typed. Change anything that is wrong, and add what is missing.</p>
  <textarea id="tell" rows="5" class="big" placeholder="Include where and when, any concerns and who will do what next. Put exact quotes in quotation marks."></textarea>
  <div class="recap-checks" id="tell-checks" aria-label="What the note needs"></div>${extra}
  <div class="muted">Check the text before continuing. Only use quotation marks for words you can confirm.</div>
  <div id="tell-kind" aria-live="polite"></div><div id="tell-more"></div>
  ${live ? "" : `<div class="cta-inline"><button type="button" class="btn" id="tell-go">Fill in the boxes</button></div><div id="tell-out" aria-live="polite"></div>`}
</section>`;

// "Drafted from the live session: check it", shown while the recap holds the draft made at Finish (liveRecap in live.js).
export function tellDrafted(root, draft) {
  const box = root.querySelector("#tell"), note = root.querySelector("#tell-drafted");
  if (!box || !note) return;
  const draw = () => { note.hidden = !(draft.tellDraft && box.value.trim()); };
  box.addEventListener("input", draw); draw();
}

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
  // What the note needs, ticked as the recap says it (code only). A tap on one not said yet adds its prompt line to the recap.
  const checks = root.querySelector("#tell-checks");
  const drawChecks = () => { if (!checks) return; const list = recapChecks(box.value), n = list.filter((c) => c.ok).length;
    checks.innerHTML = `<span class="muted">Covered ${n} of ${list.length}${n < list.length ? ". Tap to add:" : ". Nothing missing."}</span> ${list.filter((c) => !c.ok).map((c) => `<button type="button" class="chip" data-add-line="${esc(c.add)}" aria-label="Add a line for ${esc(c.label)}">+ ${esc(c.label)}</button>`).join("")}`; };
  checks?.addEventListener("click", (e) => { const b = e.target.closest("[data-add-line]"); if (!b) return;
    box.value = `${box.value.trim()}${box.value.trim() ? "\n" : ""}${b.dataset.addLine}`; box.focus(); box.setSelectionRange(box.value.length, box.value.length);
    box.dispatchEvent(new Event("input", { bubbles: true })); });
  let t;
  box.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { draw(); drawChecks(); }, 400); });
  draw(); drawChecks();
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
  const mark = (els, anchor) => { // one mark can hold two boxes (a time row: activity and minutes), kept or cleared together
    els = [].concat(els);
    for (const el of els) { el.dataset.tell = "1"; el.classList.add("from-tell"); }
    anchor.insertAdjacentHTML("afterend", `<div class="tell-mark" data-tell-for="${esc(els.map((el) => el.id || el.name).join(" "))}"><span>From what you said, check it</span><button type="button" class="btn sm" data-tell-ok>Looks right</button><button type="button" class="btn ghost sm" data-tell-clear>Clear</button></div>`);
  };
  const kept = {}; // a box that already has an answer keeps it; a different one in the recap is said, never put in
  // Never attach a new owner or deadline to a different, existing action.
  const occupied = [0, 1, 2].map(i => ["n", "w", "d"].some(p => $(`#${p}${i}`)?.value.trim()));
  for (const [k, v] of Object.entries(box)) {
    if (/^[nwd]\d$/.test(k) && occupied[+k[1]] || /^tm\d$/.test(k)) continue; // minutes go with their activity, below
    const el = $(`#${k}`);
    if (el?.value.trim() && ["len", "start", "sdate", "loc", "home", "present"].includes(k)) kept[k] = el.value; // short facts only: long boxes often say more than the recap
    if (!el || el.value.trim()) continue;
    const step = el.closest("[data-ns]");
    if (step) step.hidden = false;
    const mins = /^ta\d$/.test(k) && $(`#tm${k[2]}`);
    if (mins) { if (mins.value) continue; el.value = v; mins.value = box[`tm${k[2]}`] ?? ""; mark([el, mins], el.closest(".time-row") ?? el); filled.push(k); continue; }
    el.value = v;
    mark(el, el.closest(".dp") ?? el);
    if (el.type === "hidden") el.dispatchEvent(new Event("change"));
    filled.push(k);
  }
  for (const [name, vals] of Object.entries(picks)) {
    const all = [...app.querySelectorAll(`[name="${name}"]`)];
    if (!all.length || all.some(i => i.checked) || !all.some(i => vals.includes(i.value))) continue;
    all.forEach((i) => { i.checked = vals.includes(i.value); i.dataset.tell = "1"; });
    const group = all[0].closest(".choices");
    group.classList.add("from-tell");
    mark(all[0], group);
    filled.push(name);
  }
  // Check: keep it (now saved like typing) or clear it.
  app.querySelectorAll(".tell-mark").forEach((m) => {
    const ks = m.dataset.tellFor.split(" "), els = ks.flatMap((key) => [...app.querySelectorAll(`#${CSS.escape(key)}, [name="${CSS.escape(key)}"]`)]);
    const done = () => { els.forEach((el) => { delete el.dataset.tell; el.classList.remove("from-tell"); }); m.previousElementSibling?.classList.remove("from-tell"); m.remove(); onDone(); };
    m.querySelector("[data-tell-ok]").onclick = () => { done(); ks.map((k) => els.find((el) => (el.id || el.name) === k)).filter(Boolean).forEach((el) => el.dispatchEvent(new Event(el.type === "radio" || el.type === "checkbox" ? "change" : "input", { bubbles: true }))); };
    m.querySelector("[data-tell-clear]").onclick = () => { els.forEach((el) => (el.type === "radio" || el.type === "checkbox" ? (el.checked = false) : (el.value = ""))); els.forEach((el) => el.type === "hidden" && el.dispatchEvent(new Event("change"))); done(); };
  });
  // Typing in a suggested box makes it the worker's own.
  if (app.recapEditOn !== app.pageOff) { // once per page: pageOff drops it when the page changes
    app.recapEditOn = app.pageOff;
    app.recapEditHandler = e => {
      const el = e.target;
      if (!el.dataset?.tell || !e.isTrusted) return;
      const key = el.name || el.id;
      const group = el.closest(".choices");
      for (const field of group ? group.querySelectorAll("[data-tell]") : [el]) {
        delete field.dataset.tell;
        field.classList.remove("from-tell");
      }
      group?.classList.remove("from-tell");
      const m = app.querySelector(`.tell-mark[data-tell-for~="${CSS.escape(key)}"]`);
      for (const k of m?.dataset.tellFor.split(" ").filter((k) => k !== key) ?? []) { const o = app.querySelector(`#${CSS.escape(k)}`); if (o) { delete o.dataset.tell; o.classList.remove("from-tell"); o.dispatchEvent(new Event("change", { bubbles: true })); } } // its partner box is the worker's now too
      m?.remove();
    };
    app.addEventListener("input", app.recapEditHandler, { capture: true, signal: app.pageOff?.signal });
  }
  filled.conflicts = tellConflicts(Object.fromEntries(Object.keys(kept).map((k) => [k, box[k]])), kept, { len: "the length (minutes)", start: "the start time", sdate: "the date", loc: "where", home: "their room", present: "who was there" });
  return filled;
}
export const unchecked = (app) => app.querySelector(".tell-mark");

// ---- Review suggestions: compact sections, each suggestion beside the words it came from, Keep / Edit / Discard ----
// rows: suggestionRows() for the parts fillFromTell really put in; clashes: a fact on file and a different one in the recap;
// asks: at most 2 questions (gapQuestions). Keep and Discard press the box's own Looks right / Clear, so there is one record.
export function reviewHtml({ rows = [], clashes = [], asks = [], first = "they" }) {
  const sec = ([k, w]) => { const mine = rows.filter((r) => r.sec === k); return mine.length ? `<div class="rv-sec" data-sec="${k}"><h4>${esc(w.replace("{first}", first))}</h4><ul class="rv-list">${mine.map((r) => `<li class="rv-row" data-rv="${esc(r.key)}">
      <p class="rv-say">${r.key === "words" ? `<b>Exact words?</b> Keep only if ${esc(first)} said exactly this: ` : ""}${esc(r.text)}</p>
      ${r.from ? `<p class="rv-from"><span>From your recap:</span> ${esc(r.from)}</p>` : ""}
      <div class="row rv-btns"><button type="button" class="btn sm" data-rv-keep>Keep</button><button type="button" class="btn ghost sm" data-rv-edit>Edit</button><button type="button" class="btn ghost sm" data-rv-drop>Discard</button></div>
      <p class="rv-done" role="status"></p></li>`).join("")}</ul></div>` : ""; };
  // The panel lands in a live region: say how many to check, not the whole panel (each row's ✓ Kept is still announced).
  const n = rows.length + clashes.length + asks.length;
  return `<p class="sr">Review suggestions: ${n} to check.</p><section class="rv" aria-labelledby="rv-h" aria-live="off"><h3 id="rv-h">Review suggestions</h3>
    <p class="muted">Nothing is kept until you keep it. Safeguarding always goes through the safeguarding steps below.</p>
    ${rows.length > 1 ? `<div class="row"><button type="button" class="btn sm" data-rv-keepall>Keep all ${rows.filter((r) => r.key !== "words").length} suggestions</button><span class="muted">Read them first. Exact words are left for you to check one by one.</span></div>` : ""}
    ${asks.length ? `<div class="rv-sec rv-asks"><h4>Questions</h4>${asks.map((q, i) => `<div class="rv-ask"><p>${esc(q)}</p>${/still a draft/.test(q)
      ? `<div class="row"><button type="button" class="btn ghost sm" data-rv-status="draft">Still a draft</button><button type="button" class="btn ghost sm" data-rv-status="sent">Sent today</button></div>`
      : `<button type="button" class="btn ghost sm" data-rv-who="${i}">Add who and when</button>`}</div>`).join("")}</div>` : ""}
    ${clashes.length ? `<div class="rv-sec rv-clash"><h4>Check which is right</h4>${clashes.map((c) => `<div class="rv-row" data-clash="${esc(c.key)}"><p>On file: <b>${esc(c.kept)}</b></p><p>In your recap: <b>${esc(c.said)}</b></p>
      <div class="row"><button type="button" class="btn ghost sm" data-clash-keep>Keep "${esc(c.kept)}"</button><button type="button" class="btn ghost sm" data-clash-use="${esc(c.said)}">Use "${esc(c.said)}"</button></div></div>`).join("")}</div>` : ""}
    ${SECTIONS.map(sec).join("")}</section>`;
}
// The status answer the worker taps: a fact in their words for What came out of it, added once.
export const STATUS_SAID = { draft: "Still a draft: not sent yet.", sent: "Sent today (worker confirmed)." };
export function wireReview(out, app, { onDone = () => {}, onUse = () => {}, toast = () => {} } = {}) {
  let many = false; // Keep all says so once, not once per row
  const box = (key) => app.querySelector(`#${CSS.escape(key)}`) ?? app.querySelector(`[name="${CSS.escape(key)}"]`);
  const mark = (key) => app.querySelector(`.tell-mark[data-tell-for~="${CSS.escape(key)}"]`);
  const settle = (row, said) => { row.querySelectorAll("button").forEach((b) => (b.disabled = true)); row.dataset.state = said; row.querySelector(".rv-done").textContent = said === "kept" ? "✓ Kept" : said === "dropped" ? "Discarded" : "Editing: change it in its box"; }; // the kept highlight is CSS (data-state), so reduced motion gets it too
  out.querySelectorAll(".rv-row[data-rv]").forEach((row) => {
    const key = row.dataset.rv;
    if (!mark(key)) return settle(row, "edited"); // typed over already: it is the worker's own
    const all = /^n\d$/.test(key) ? [key, `w${key[1]}`, `d${key[1]}`] : [key]; // a next step's row holds its who and when too
    row.querySelector("[data-rv-keep]").onclick = () => { all.forEach((k) => mark(k)?.querySelector("[data-tell-ok]")?.click()); settle(row, "kept"); if (!many) toast("Kept"); onDone(); };
    row.querySelector("[data-rv-drop]").onclick = () => { all.forEach((k) => mark(k)?.querySelector("[data-tell-clear]")?.click()); settle(row, "dropped"); onDone(); };
    row.querySelector("[data-rv-edit]").onclick = () => { const el = box(key); el?.closest("details:not([open])")?.setAttribute("open", ""); el?.scrollIntoView({ block: "center" }); el?.focus(); settle(row, "edit"); };
  });
  // Keep all: the same as pressing each Keep, except exact quotes, which the worker confirms one by one.
  const all = out.querySelector("[data-rv-keepall]");
  if (all) all.onclick = () => { const bs = out.querySelectorAll('.rv-row[data-rv]:not([data-rv="words"]) [data-rv-keep]:not(:disabled)'); many = true; bs.forEach((b) => b.click()); many = false; toast(`Kept ${bs.length}`); all.disabled = true; all.textContent = "✓ Kept"; };
  out.querySelectorAll("[data-clash]").forEach((row) => {
    row.querySelector("[data-clash-keep]").onclick = () => { settle2(row, "Kept what was on file."); };
    row.querySelector("[data-clash-use]").onclick = (e) => { onUse(row.dataset.clash, e.currentTarget.dataset.clashUse); settle2(row, "Changed to what you said."); };
  });
  function settle2(row, said) { row.querySelectorAll("button").forEach((b) => (b.disabled = true)); row.insertAdjacentHTML("beforeend", `<p class="rv-done" role="status">✓ ${esc(said)}</p>`); }
  out.querySelectorAll("[data-rv-status]").forEach((b) => (b.onclick = () => {
    const el = app.querySelector("#outcome"), line = STATUS_SAID[b.dataset.rvStatus];
    if (el && !el.value.includes(line)) { el.value = [el.value.trim(), line].filter(Boolean).join("\n"); el.dispatchEvent(new Event("input", { bubbles: true })); }
    b.closest(".rv-ask").innerHTML = `<p class="rv-done" role="status">✓ Added to What came out of it: ${esc(line)}</p>`; onDone();
  }));
  out.querySelectorAll("[data-rv-who]").forEach((b) => (b.onclick = () => { const el = app.querySelector("#w0"); el?.closest("details:not([open]), [data-ns][hidden]")?.removeAttribute("hidden"); el?.scrollIntoView({ block: "center" }); el?.focus(); }));
}
