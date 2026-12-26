// In the session (#/live/<id>): full screen, used WITH the resident, between Get ready and the write-up. One step of the
// Session guide per screen with big buttons, quick captures (their words, photo proof, a note, a worry), then Finish and a
// summary. Every tap goes into the session draft (saved.store(): this phone at once, the server soon after, kept on the
// phone with no signal), so a refresh, a closed app or lost signal loses nothing. Rules: live.js.
import { liveSteps, liveTasks, taskOut, undone, outcomeOk, asksLeft, FOCUS_ASK, stepWords, workerLed, OUTCOME, STEP_RESULTS, resultLabel, minutes, writeUpFill, splitQuote, keepTypedStep, liveRecap, TRANSCRIPT_HEAD } from "/live.js";
import { SAFETY, TOPICS, topicOf } from "/guide.js";
import { icon } from "/shell.js";
import { visitLine, VISIT_PLAN } from "/visitline.js";
import { serviceBody, personCard } from "/guideview.js";
import { visitPace } from "/visitpace.js";
import { areaOf, svg as areaIcon } from "/journey.js";
import { openMaterial } from "/materialview.js";
import { openAgree } from "/agreeview.js";
import { agreeLine, latestAgree } from "/agree.js";
import { strengthsQ, FELT, FACE, askAbout } from "/voice.js";
import { SR, MIC, micBtn, wireMics as wireMicsIn } from "/mic.js";
import { tellCard, wireTellKind, tellDrafted } from "/tellui.js";
import { byStage, taskStage, STAGES, stageAt, stageHref, stageGuide, stageChecks, stageDone, CHIPS, whenChip, shortVisit } from "/stages.js";
import { MAX_NEXT, PRESENTED, MET_AT, nextVisitDate, dayWords, openItems } from "/timeline.js";
import { IDEAS, SIZES } from "/voice.js";
import { tagsHtml, wireTags, EVID_KINDS, cleanEvidence, evidMissing } from "/taps.js";
import { openDemo } from "/demo.js";
import { shareTreeHtml, shareTreeShown } from "/growth.js"; // growth tree on the Share check-in screen (own block)
import { openActivity, staffHtml, wireStaff } from "/activityview.js"; // the shared activity screen (today's focus)
import { activityFill, intoNext, FLOWS } from "/activity.js";
import { openWatch } from "/watchview.js"; // Watch and try: optional practice clips, then the real task
import { videosFor, videoById } from "/videolib.js";
import { todayFocus, chosenLine } from "/focus.js";
import { pickServices } from "/guide.js";
import { voiceBar, speak } from "/voicebar.js"; // Dictate, Command and (if the organisation allows) a live transcript
import { worryLines, SAFE_STEPS } from "/aicore.js";
import { adviceFor, adviceHtml, aiAdviceHtml, aiWorthAsking, seriousIn, helpHtml } from "/advice.js";
import { viewAttrs } from "/viewer.js";
import { setTalk, isTalk, noteParts, noteHtml, missing, missHtml, ready, threadHtml, whenLine } from "/talk.js"; // Talk and Note: unless this device chose the older look
import { phrasesFor, resultPhrases, nextPhrases, tapPhrase, chipsHtml, hasGap, withoutGaps, GAP } from "/phrases.js"; // words to tap, so there is less to type
import { interpreterLine } from "/personal.js";
import { LEVELS, levelLine, FOLLOW, promises, answered, barrierStep, mattersFrom, cardFor, cleanOthers } from "/sidebyside.js"; // Side by Side: what we owe them, how they want to do it, what matters to them
import { openGuidance, sessionHelp, promiseHtml, wirePromises, othersHtml, wireOthers } from "/sbsview.js";
import { nudgesOn } from "/walk.js";
import { dateField, wirePickers } from "/datepick.js";
import { navOf, navDone, navPlace, wentLine, nextHelp } from "/satnav.js"; // a step one instruction at a time
import { stepEvents, independence, independenceLine } from "/outcomes.js";
import { visitStrip } from "/lonework.js"; // lone working: visit end time, I've left safely, and the discreet Help // advice as you go: a short card when an answer, quote or note is saved

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const hm = (iso) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const tel = (p) => `tel:${String(p).replace(/[^\d+]/g, "")}`;
const CAP = { quote: "“”", photo: "Proof", note: "Note", worry: "Worried" };
const SVG = (d, size = 22) => `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const SPARK = SVG('<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>', 20);
const OUT_ICON = { done: icon("check", 22), not: SVG('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'), no: icon("close", 22) };
const EYE = SVG('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', 20);
const today = () => new Date().toISOString().slice(0, 10);
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// ctx: { r, saved (keep()'s draft), first, me, questions (Get ready's Ask list), onCall, api, toast, offline(), photo(files),
// draftStatus(), writeUp() }
export function livePage(app, ctx) {
  const { r, saved, first, me, questions, api, toast } = ctx;
  // Every guide step, every Get ready question and the safeguarding check, one per screen (liveTasks in live.js).
  // In stage order (stages.js): check in, today's focus, agree what's next, how it felt. Agree and How it felt are tap-first screens.
  const steps = liveSteps(r.prep), g = r.prep.guide, open0 = ctx.open ?? openItems(r), ours = promises(open0, first, me), tasks = byStage([...liveTasks(steps, questions, ours), { id: "agree", kind: "agree", title: "Agree what's next" }, { id: "felt", kind: "felt", title: "How it felt" }]);
  const mats = g?.material ?? []; // session material made on Get ready (material.js), kept with the guide for no signal
  const tf = todayFocus(r), focusText = [tf.title, tf.risk, g?.builtFor?.risk].filter(Boolean).join(" ");
  const own = (tf.custom?.videos ?? []).map((id) => videoById(id)).filter(Boolean); // Write your own: the clips picked for it come first
  const vids = [...own, ...videosFor([topicOf(focusText), ...Object.keys(FLOWS).filter((k) => FLOWS[k].words.test(focusText))]).filter((v) => !own.includes(v))]; // Watch and try clips for today's topic
  const kept = (r.materials ?? []).filter((m) => !m.archived); // sheets saved on their Materials tab, to use and fill in today
  const matN = mats.length + vids.length + kept.length;
  const L = (saved.live ??= { at: 0, out: {}, caps: [] });
  L.start = r.session.startedAt; // the server's stamp from /api/start
  L.out ??= {}; L.caps ??= []; L.more ??= {}; // out: the guide steps' outcomes by step number; more: the questions' and the safeguarding check's
  L.next ??= []; L.seemed ??= [];
  L.at = Math.min(Math.max(0, L.at ?? 0), tasks.length - 1);
  const stageOf = (t) => taskStage(t, tasks), firstOf = (k) => tasks.findIndex((t) => stageOf(t) === k);
  // Counted within its stage ("Check in · 2 of 4"), never one long run of 10 or more.
  const ofStage = (t) => tasks.filter((x) => stageOf(x) === stageOf(t));
  const inStage = (t) => `${STAGES[stageAt(stageOf(t))].title} · ${ofStage(t).indexOf(t) + 1} of ${ofStage(t).length}`;
  if (ctx.stage && firstOf(ctx.stage) >= 0 && stageOf(tasks[L.at]) !== ctx.stage) L.at = firstOf(ctx.stage); // #/live/id/focus opens that stage
  const store = () => saved.store();
  const now = () => new Date().toISOString();

  const TALK = isTalk(); // the same tasks, saving and checks; only the layout and the order on screen differ
  const pcard = personCard(r, first, { open: false }); // shown by the About tool (option A tools bar)
  // One standard screen (mockups/session, direction A): header with Worried? and the tools menu, one time line for the 90 minutes,
  // the task card with one main button, and a side rail (today's plan, quick tools, what's captured) beside it on wide screens, under it on phones.
  // The assistant is the first and biggest tool: easy to find, in the accent colour, with the spark.
  const tools = `<button type="button" class="lv-cap lv-asst asst-btn" aria-label="Ask the AI about this step">${SPARK}<span>Ask the AI</span></button>
      <button type="button" class="lv-cap lv-quote" data-cap="quote">${MIC}<span>Their words</span></button>
      <button type="button" class="lv-cap" data-photo>${icon("camera")}<span>Photo</span></button>
      <button type="button" class="lv-cap" data-upload>${icon("upload")}<span>Upload</span></button>
      <button type="button" class="lv-cap" data-cap="evid">${icon("check")}<span>Told or seen</span></button>
      <button type="button" class="lv-cap lv-note" data-cap="note">${icon("note")}<span>Note</span></button>
      ${pcard ? `<button type="button" class="lv-cap lv-tool" data-tool="lv-about-on" aria-pressed="false">${icon("person")}<span>About ${esc(first)}</span></button>` : ""}
      <button type="button" class="lv-cap" data-tool-tasks>${icon("list")}<span>All tasks</span></button>
      <button type="button" class="lv-cap lv-tool" data-tool="lv-voice-on" aria-pressed="false">${MIC}<span>Voice commands</span></button>
      <button type="button" class="lv-cap" data-lw-help>${icon("warn")}<span>Message my manager</span></button>`;
  app.innerHTML = `<div class="live${TALK ? " lv-talk" : ""}" id="live">
    <header class="lv-top"><a class="icon-btn" href="#/prep/${esc(r.id)}" aria-label="Back to Get ready">${icon("back")}</a>
      <div class="grow lv-who"><div class="lv-name"><b>${esc(r.name)}</b></div><div class="muted lv-sub" id="lv-sub">${esc([interpreterLine(r), tf.title, r.room].filter(Boolean).join(" · "))}</div><div class="draft-status muted" id="draft-status" role="status"></div></div>
      <button type="button" class="lv-cap lv-worry" data-guidance aria-haspopup="dialog" aria-label="Pause and get guidance">${icon("warn")}<span><span class="sbs-long">Pause and get</span> guidance</span></button>
      <details class="lv-more"><summary class="lv-more-btn" aria-label="Tools: ask the AI, their words, photo, note, materials, guide, voice, skip to the write-up">${icon("more", 22)}<span>Tools</span></summary><div class="lv-more-menu">${TALK ? `<div id="lv-visit"></div>` : ""}
        ${tools}
        ${matN ? `<button type="button" class="lv-mats" id="lv-mats" aria-haspopup="dialog" aria-label="Materials (${matN})">${icon("list", 18)}<span>Materials (${matN})</span></button>` : ""}
        <button type="button" data-open-guide>${icon("note")}<span>Guide me</span></button>
        <button type="button" data-cap="other">${icon("person")}<span>Someone else's view</span></button>
        <a href="#/prep/${esc(r.id)}/focus">${icon("flag")}<span>Change today's focus</span></a>
        <button type="button" data-end-now>${icon("check")}<span>End the visit now</span></button>
        <a class="lv-skip" href="#/session/${esc(r.id)}/tell">Skip to write-up</a>
        <button type="button" data-look>${icon("chevron", 18)}<span>${TALK ? "Go back to the old screen" : "Go to the new Talk and Note screen"}</span></button></div></details></header>
    ${TALK ? `<div class="tk-nav"><ol class="lv-plan" id="lv-plan" aria-label="Steps of the visit"></ol><button type="button" class="btn ghost sm" id="tk-hide" aria-expanded="true" aria-controls="tk-note">Hide note</button></div>
    <div class="seg tk-sw" role="group" aria-label="Show"><button type="button" data-tk-see="" aria-pressed="true">Talk</button><button type="button" data-tk-see="1" aria-pressed="false">Note <em id="tk-n"></em></button></div>` : ""}
    <div id="lv-time"></div>${TALK ? "" : `<div id="lv-visit"></div>`}
    <div id="lv-voice"></div><div class="sr" role="status" id="lv-adv-say"></div>
    <input type="file" id="lv-cam" accept="image/*" capture="environment" class="sr" data-nokeep aria-label="Take a photo for their Proofs">
    <input type="file" id="lv-file" accept="application/pdf,image/png,image/jpeg,image/webp" multiple class="sr" data-nokeep aria-label="Upload a file for their Proofs, like a budget they made">
    <div class="lv-wrap"><div class="lv-main">${pcard}<div id="lv-body"></div></div>
      ${TALK ? `<aside class="lv-rail tk-note" id="tk-note" aria-label="Today's note"><div id="tk-parts"></div>
        <details class="tk-caps"><summary>Everything captured, with times</summary><ol class="lv-tl" id="lv-tl" aria-label="Captured so far"></ol></details></aside></div>` : `<aside class="lv-rail" aria-label="Today's plan and tools"><h2 class="lv-rh">Today's plan</h2><ol class="lv-plan" id="lv-plan"></ol>
        <h2 class="lv-rh lv-rtools-h">Tools</h2><div class="lv-rtools" role="group" aria-label="Tools">${tools}</div>
        <h2 class="lv-rh">Captured so far</h2><ol class="lv-tl" id="lv-tl" aria-label="Captured so far"></ol></aside></div>`}
    <dialog class="lv-sheet" id="lv-sheet" data-nokeep aria-labelledby="lv-sh"></dialog>
    <dialog class="lv-show" id="lv-show" data-nokeep aria-label="Show ${esc(first)}"></dialog>
    <dialog class="lv-sheet" id="lv-tasks" data-nokeep aria-labelledby="lv-th"></dialog></div>`;
  const root = app.querySelector("#live"), $ = (s) => root.querySelector(s), body = $("#lv-body"), sheet = $("#lv-sheet");
  const view = TALK ? $(".lv-main") : root; // what scrolls (place() knows about short screens)
  // The microphone writes into a box on this screen: stop it and wait for its last words before the box goes or is hidden.
  let waiting = false, saving = 0;
  const afterMic = (fn) => { const m = root.querySelector("[data-mic].listening"); if (!m) return fn(); if (waiting) return;
    waiting = true; m.rec?.stop(); const until = Date.now() + 30e3;
    const t = setInterval(() => { if (m.classList.contains("listening") && Date.now() < until) return; clearInterval(t); waiting = false; if (document.contains(root)) fn(); }, 100); };
  // The other look, from the same draft at the same task. Drawn here, not by the route: that asks the server, and there may be no signal.
  root.querySelector("[data-look]").onclick = () => afterMic(() => {
    if (saving) return toast("Wait for the file to save first.");
    if (!L.end && $("#lv-why")?.value.trim() && !$("#lv-no").hidden) return toast("Save what happened first.");
    setTalk(!TALK);
    leave(); voice.end(); livePage(app, { ...ctx, stage: "", lone, loneHost: $("#lv-visit") }); dispatchEvent(new Event("routed")); });
  // The note beside the conversation (talk.js): redrawn after every save, only when its words changed.
  let nTimer = 0;
  const parts = () => noteParts({ steps, tasks, live: L, draft: saved, first, why: tf.title.replace(/ \(\d+\)$/, ""), chosen: r.prep.choice ? chosenLine(r.prep.choice, first).split(":")[0] : "" });
  const drawNote = () => { if (!TALK) return;
    const p = parts(), h = noteHtml(p, r.id, L.end ? "felt" : stageOf(tasks[L.at])), box = $("#tk-parts"), k = box.contains(document.activeElement) && document.activeElement.dataset.tkGo;
    $("#tk-n").textContent = ready(p);
    if (box.dataset.h === h) return;
    box.innerHTML = box.dataset.h = h; if (k) box.querySelector(`[data-tk-go="${k}"]`)?.focus({ preventScroll: true }); };
  const drawMiss = () => { const h = $("#tk-miss"); if (h) h.innerHTML = nav(tasks[L.at]) ? "" : missHtml(missing(parts(), stageOf(tasks[L.at]), L.skipMiss)); }; // never in the middle of a task: it is asked on the next question
  const see = (note) => { if (note && root.querySelector("[data-mic].listening")) return afterMic(() => see(true)); root.classList.toggle("tk-see-note", note); root.querySelectorAll("[data-tk-see]").forEach((b) => b.setAttribute("aria-pressed", String(!!b.dataset.tkSee === note))); if (note) drawNote(); };
  if (TALK) {
    root.querySelectorAll("[data-tk-see]").forEach((b) => (b.onclick = () => see(!!b.dataset.tkSee)));
    // The resident may see this screen: one tap puts the note away, and it stays away until it is asked for.
    const hide = (off) => { root.classList.toggle("tk-off", off); $("#tk-hide").textContent = off ? "Show note" : "Hide note"; $("#tk-hide").setAttribute("aria-expanded", String(!off)); sessionStorage.setItem("tkOff", off ? "1" : ""); };
    hide(!!sessionStorage.getItem("tkOff")); $("#tk-hide").onclick = () => hide(!root.classList.contains("tk-off"));
    root.addEventListener("click", (e) => { const b = e.target.closest("[data-tk-go],[data-tk-at],[data-tk-skip],[data-tk-exact]"); if (!b) return;
      if (b.dataset.tkExact) { const k = b.dataset.tkExact; saved[k] = `"${String(saved[k]).trim()}"`; store(); drawTask(false); return toast(`Kept as ${first}'s exact words`); } // the worker says so: never assumed
      if (b.dataset.tkSkip) { (L.skipMiss ??= {})[b.dataset.tkSkip] = true; store(); drawMiss(); return $("#lv-h")?.focus({ preventScroll: true }); }
      see(false);
      const n = b.dataset.tkAt ? +b.dataset.tkAt : parts().find((p) => p.k === b.dataset.tkGo)?.go;
      if (n === "words") return SHEETS.quote();
      if (n >= 0) jump(n, "tkWell" in b.dataset); });
    root.addEventListener("input", () => { clearTimeout(nTimer); nTimer = setTimeout(() => document.contains(root) && drawNote(), 400); });
  }
  // Voice (voicebar.js): commands press this screen's own controls; an action is checked by the worker before it is added.
  const ownerName = (k) => ({ tenant: first, worker: me, both: `${first} and ${me}` })[k] ?? "";
  const voice = voiceBar({ host: $("#lv-voice"), L, store: () => saved.store(), first, me, toast, live: !!ctx.liveTranscript, today: today(),
    onNext: () => { if (!L.end && L.at < tasks.length - 1) go(1); },
    onReadBack: () => { if (L.act && (L.act.flows?.length || L.act.cards?.length)) { L.act.view = "back"; return openAct(); }
      const k = tasks.findIndex((t) => t.kind === "agree"); if (k >= 0 && !L.end) jump(k);
      if (!speak(L.next.map((x) => ({ text: `${x.text.trim().replace(/\.$/, "")}. Who: ${x.who || "not agreed yet"}.${x.due ? ` By ${dayWords(x.due)}.` : ""}` })))) toast("This browser can't read aloud. Read it out yourself."); },
    onAction: (x) => { const t = x.text.trim();
      if (L.next.some((y) => String(y.text).trim().toLowerCase() === t.toLowerCase())) return toast("That action is already on What we agreed.");
      if (L.next.length >= MAX_NEXT) return toast(`${MAX_NEXT} next steps is the most. Remove one first.`);
      L.next.push({ text: t, who: ownerName(x.owner), due: x.due ?? "", idea: "" }); saved.store(); toast("Added to What we agreed"); drawNote();
      if (tasks[L.at]?.kind === "agree" && !L.end) drawTask(false); } });
  ctx.draftStatus();
  // Lone working: the visit starts with this screen (not again after Finish), and ends with Finish visit or I've left safely.
  // Swapping the look keeps the same strip: starting it again could open a second visit.
  if (ctx.loneHost) $("#lv-visit").replaceWith(ctx.loneHost);
  const lone = ctx.lone ?? visitStrip($("#lv-visit"), { api, id: r.id, toast, ended: !!L.end });
  root.querySelectorAll("[data-lw-help]").forEach((b) => (b.onclick = () => lone.help()));

  // Keep the screen on while the session runs, if the browser allows it. If not, nothing else changes.
  let lock = null;
  const wake = async () => { try { lock = await navigator.wakeLock?.request("screen"); } catch { lock = null; } };
  const back = () => document.visibilityState === "visible" && document.contains(root) && wake(); // the lock goes when the tab is hidden
  wake(); document.addEventListener("visibilitychange", back);
  // The time line (visitline.js): the same one as Get ready and the write-up.
  const total = r.session.signWithinMins || 90, PLAN = VISIT_PLAN.map(([k, , len]) => [k, len]), WRITE = Math.max(10, total - 55);
  const drawTime = () => { const el = $("#lv-time"); if (!el) return;
    if (TALK) { const m = minutes(L.start, L.end ?? now()); const w = whenLine(tasks[L.at], tasks, m > 180 ? null : m); $("#lv-sub").textContent = L.end ? `Finished, ${m} min` : (interpreterLine(r) && `${interpreterLine(r)} · `) + (doing(tasks[L.at]) ? w.replace(/, \d+ of \d+/, "") : w); } // on a task the card counts, so the header doesn't
    const cur = L.end ? "write" : stageOf(tasks[L.at]), p = !L.end && tasks[L.at]?.kind !== "safe" && visitPace(L.start, now(), r.session.signWithinMins, cur);
    el.innerHTML = visitLine({ m: minutes(L.start, L.end ?? now()), start: L.start, cur, total, ended: !!L.end, pace: p && (p.closingNow || !p.activity) ? p : null });
    el.title = `Started ${hm(L.start)}${L.end ? `, finished ${hm(L.end)}` : ""}`; };
  const clock = () => drawTime();
  const tick = setInterval(clock, 30e3);
  // The stage bar: ticks from each stage's checklist; the 1.5-hour timer chip sits on it.
  const nextVisit = nextVisitDate(r, today());
  const stState = () => ({ focus: true, questions: true, material: mats.length ? true : null, well: L.well, next: L.next, seemed: L.seemed, felt: L.felt?.pick,
    tasks: tasks.map((t) => ({ stage: stageOf(t), s: out(t)?.s, focus: t.focus })), safe: !!out(tasks.find((t) => t.kind === "safe")), tell: L.tell, words: saved.words || L.caps.some((c) => c.k === "quote") });
  // Leaving for the write-up (Write it up, or stages 6 to 8 on the bar): carry the session's answers and taps into its boxes.
  // At Finish: the recap drafted from this screen's taps, notes and answers (and the live transcript only when the organisation
  // turned it on), put in Tell me about the visit for the worker to check. Words the worker typed or said there stay first;
  // a draft they changed is theirs and is never redrawn.
  const draftTell = () => {
    const tell = String(saved.tell ?? L.tell ?? ""), old = saved.tellDraft ?? "";
    if (old && !tell.endsWith(old)) return; // they changed the draft: leave it alone
    const own = (old ? tell.slice(0, tell.length - old.length) : tell).trim();
    const draft = liveRecap({ steps, tasks, live: L, draft: saved, first, me, transcript: !!ctx.liveTranscript });
    if (!draft) return;
    saved.tellDraft = draft; saved.tell = L.tell = [own, draft].filter(Boolean).join("\n");
    // Nothing of their own in it: every line came from taps and boxes writeUpFill copies across itself, so there is nothing for the AI to read back in.
    if (!own && !draft.includes(TRANSCRIPT_HEAD)) saved.told = saved.tell;
    store();
  };
  const toWriteUp = (e) => { e?.preventDefault?.(); if (L.end) draftTell(); const risk = [r.prep.choice?.risk, g?.builtFor?.risk].find((k) => r.risks.some((x) => x.name === k)) ?? "";
    if (L.act) intoNext(L, saved, L.act, { first, me }); // the shared activity's confirmed, open actions: next steps, never marked done
    Object.assign(saved, writeUpFill(saved, { steps, live: L, first, me, risk, asks: asksLeft(tasks, L) }));
    if (L.act) Object.assign(saved, activityFill(L.act, saved, { first, me })); store(); // its confirmed facts: the same write-up boxes
    const k = e?.currentTarget?.dataset?.stage; if (k && k !== "tell") { ctx.sendDrafts?.(); location.hash = `#/session/${r.id}/${k}`; } else ctx.writeUp(); };
  const drawStages = () => {
    const cur = L.end ? "tell" : stageOf(tasks[L.at]);
    // Today's plan: each stage with its tick (stages.js checks), its usual minutes, a tap to go there; the write-up carries the answers over.
    $("#lv-plan").innerHTML = [...PLAN.map(([k, len]) => [k, STAGES[stageAt(k)].title, `${len} min`]), ["tell", "Write-up", `${WRITE} min`]].map(([k, w, t]) => {
      const own = tasks.filter((x) => stageOf(x) === k), done = k !== "tell" && (TALK ? own.length > 0 && own.every((x) => out(x)) : stageDone(k, stState())), here = k === cur;
      return `<li class="${done ? "ok" : ""}${here ? " here" : ""}"><a href="${stageHref(k, r.id)}" data-stage="${k}"${here ? ' aria-current="step"' : ""}><span class="lp-n" aria-hidden="true">${done ? "✓" : ""}</span><span class="grow">${esc(w)}${done ? '<span class="sr"> (done)</span>' : ""}</span><span class="lp-t">${t}</span></a></li>`; }).join("");
    $("#lv-plan").querySelectorAll("[data-stage]").forEach((a) => { const k = a.dataset.stage, n = firstOf(k);
      if (n >= 0) a.onclick = (e) => { e.preventDefault(); if (L.end) { delete L.end; delete L.endOnPhone; } jump(n); };
      else a.onclick = toWriteUp; });
    drawTime();
    if (!L.end && saved.stage !== cur) { saved.stage = cur; history.replaceState(null, "", stageHref(cur, r.id)); } // after Finish the address stays here until Write it up carries the answers over
    const box = body.querySelector(".st-check span"); // the stage's live counter
    if (box && !L.end) { const c = stageChecks(cur, stState()), ok = c.filter((y) => y.ok).length, done = stageDone(cur, stState());
      const was = box.parentElement.classList.contains("done");
      box.parentElement.classList.toggle("done", done);
      box.textContent = done ? stageGuide(cur, { first, focus: tf.title }).done : `${ok} of ${c.length} done for this stage`;
      if (done && !was && !reduced()) box.parentElement.animate([{ transform: "scale(.96)" }, { transform: "scale(1.03)" }, { transform: "scale(1)" }], { duration: 260, easing: "ease-out" }); }
  };
  const leave = () => { lock?.release?.().catch(() => {}); document.removeEventListener("visibilitychange", back); clearInterval(tick); };
  addEventListener("hashchange", leave, { once: true });

  // The small timeline at the top: every tap and capture with its time, latest last.
  const drawTl = () => {
    const items = [...tasks.map((t) => [t, t.kind === "step" ? L.out[t.i] : L.more[t.id]]).filter(([, o]) => o?.at).map(([t, o]) => ({ at: o.at, text: `${label(t, o.s)}: ${t.title}`, k: o.s })),
      ...L.caps.map((c) => ({ at: c.at, text: c.k === "quote" ? `“${c.text}”` : TALK && c.k === "worry" ? "Private: saved" : `${CAP[c.k]}: ${c.text}`, k: c.k }))].sort((a, b) => (a.at < b.at ? -1 : 1));
    $("#lv-tl").innerHTML = items.length ? items.map((x) => `<li class="lv-ev ${x.k}">${OUT_ICON[x.k] ? OUT_ICON[x.k].replace(/width="22" height="22"/, 'width="14" height="14"') : ""}<time>${hm(x.at)}</time> ${esc(x.text.length > 60 ? `${x.text.slice(0, 60)}…` : x.text)}</li>`).join("") : `<li class="muted">Taps and captures show here with the time.</li>`;
    clock(); drawNote();
  };

  // ---------- One task per screen ----------
  // The check-in (the first task) always asks one strengths question; the answer is kept word for word (L.well).
  const wellQ = strengthsQ((r.notes ?? []).length > 0);
  const wellBox = () => `<div class="lv-key lv-well"><div class="lv-lbl">Ask: what's going well</div><p class="lv-say">“${esc(wellQ)}”</p></div>
        <label class="label" for="lv-well">${esc(first)}'s answer, in their words</label>
        <div class="lv-in"><textarea id="lv-well" rows="2" placeholder="Exactly as ${esc(first)} says it">${esc(L.well ?? "")}</textarea>${micBtn("lv-well", "Say what they said")}</div>
        <div class="muted">It goes in the note under What changed, word for word.</div>`;
  const svcOf = (x) => (x.serviceId && g?.services?.find((v) => v.id === x.serviceId)) || null;
  const area = areaOf([tf.risk, g?.builtFor?.risk].find(Boolean) ?? "", tf.title);
  const fold = (title, inner, open = false) => inner ? `<details class="lv-fold" name="lv-fold"${open ? " open" : ""}><summary>${title}</summary><div>${inner}</div></details>` : "";
  const bullets = (a) => (a?.length ? `<ul>${a.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : "");
  const ASK = SVG('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>', 26);
  const out = (t) => taskOut(t, L, saved), doneN = () => tasks.filter((t) => out(t)?.s === "done").length;
  const label = (t, k) => (t.kind === "safe" && k === "done" ? "No worries" : OUTCOME[k]);
  const small = (k, n = 18) => OUT_ICON[k].replace(/width="22" height="22"/, `width="${n}" height="${n}"`);
  const resPill = (t, o) => (o ? `<div class="lv-res ${o.s}">${small(o.s)} ${o.answered ? "Answered" : o.worry ? "Concern raised" : o.how ? resultLabel(o) : label(t, o.s)}${o.at ? ` at ${hm(o.at)}` : ""}${o.why || o.what ? `: ${esc(o.why || o.what)}` : ""}</div>` : "");
  const head = (t, ico, h) => `<div class="lv-head"><span class="lv-ico">${ico}</span><div class="grow"><div class="lv-n" aria-live="polite">${inStage(t)}${t.focus ? " · Today's focus" : t.kind === "ask" ? " · Question" : ""}</div><h1 id="lv-h" tabindex="-1">${h}</h1></div></div>`;
  // Each stage: what to do now (with Show me how), why it matters, something to say, numbered prompts, a tip, its checklist.
  let guideOpen = localStorage.getItem("guide-me") === "1", help0 = null; // Guide me: open or closed is remembered on this device. Help tips off (Settings): not shown until it is asked for in Tools
  sessionHelp(api).then((h) => { help0 = h; const p = document.contains(root) && !L.end && $("#st-lib"); if (p) p.innerHTML = libHtml(); });
  // The organisation's own card for today's topic (its library), on today's focus only.
  const libHtml = () => { const c = tasks[L.at] && actHere(tasks[L.at]) ? cardFor(help0, topicOf(focusText)) : null; return c ? `<div class="lv-lbl">From your activity cards: ${esc(c.title)}</div>${c.ask ? `<p><b>Start by asking:</b> “${esc(c.ask)}”</p>` : ""}${c.doTogether ? `<p><b>Do next:</b> ${esc(c.doTogether)}</p>` : ""}${c.adapt?.length ? `<p><b>Ways to change it</b></p>${bullets(c.adapt)}` : ""}${c.output ? `<p><b>Something to keep:</b> ${esc(c.output)}</p>` : ""}` : ""; };
  const stageHead = (t) => {
    const k = stageOf(t), st = STAGES[stageAt(k)], firstTask = firstOf(k) === tasks.indexOf(t), x = steps[t.i];
    const gd = stageGuide(k, { first, focus: tf.title, say: x?.say || "", lastAsk: tasks.find((y) => y.kind === "ask")?.title ?? "", hadVisit: (r.notes ?? []).length > 0, me });
    const c = stageChecks(k, stState()), ok = c.filter((y) => y.ok).length, done = stageDone(k, stState());
    const tip = nav(t)?.turn.help; // the tip for the part on screen
    return `<div class="st-head" data-st="${k}"><div class="st-todo"><span><b>Now:</b> ${esc(gd.todo)}</span>
        <span class="st-check${done ? " done" : ""}"><span>${done ? esc(gd.done) : `${ok} of ${c.length} done for ${esc(st.title)}`}</span>${k === "checkin" && !done ? `<button type="button" class="btn ghost sm" data-skip-stage>Skip for now</button>` : ""}</span></div>
      <details class="st-more" id="st-more"${guideOpen ? " open" : ""}${nudgesOn() || guideOpen ? "" : " hidden"}><summary>Guide me</summary>
        <div class="st-why"><b>Why we do this:</b> ${esc(x?.why || gd.why)}${x?.from?.length ? ` <span class="muted">${x.from.map(esc).join(" · ")}</span>` : ""}</div>
        ${tip && tip[1] !== (x?.why || gd.why) ? `<p class="st-now"><b>${esc(tip[0])}</b> ${esc(tip[1])}</p>` : ""}<div id="st-lib">${libHtml()}</div>
        ${gd.say && !(TALK && t.kind === "step") ? `<div class="st-say"><div class="lv-lbl">Say something like…</div><p class="lv-say">“${esc(gd.say)}”</p></div>` : ""}
        ${firstTask ? `<ol class="st-prompts">${gd.prompts.map((p) => `<li>${esc(p)}</li>`).join("")}</ol>` : ""}
        <div class="st-tip"><b>Tip:</b> ${esc(gd.tips[0])}${gd.tips.length > 1 ? `<ul>${gd.tips.slice(1).map((y) => `<li>${esc(y)}</li>`).join("")}</ul>` : ""}</div>
        ${TALK ? stepHelp : ""}
        <button type="button" class="btn ghost sm st-demo" data-demo="${k}">${icon("chevron", 16)} Show me how</button></details></div>`;
  };
  let stepHelp = ""; // the folds for the step on screen: they go in Help, not under the instruction
  // What didn't get finished today comes first, ready to try again.
  const backSteps = () => steps.map((x, i) => (["tried", "blocked"].includes(L.out[i]?.how) ? (L.out[i].how === "blocked" ? barrierStep(x.title, L.out[i].why) : `Try ‘${x.title}’ again together`) : "")).filter((x) => x && !L.next.some((y) => y.text === x)).slice(0, 2);
  const worries = () => worryLines([...tasks.filter((x) => x.kind === "ask").map((x) => saved[x.id]), L.well, L.felt?.words, saved.rdid, ...L.caps.filter((c) => ["quote", "note"].includes(c.k)).map((c) => c.text), ...Object.values(L.did ?? {}).flatMap((x) => Object.values(x ?? {})), ...Object.values(L.out).flatMap((x) => [x?.why, x?.what]), ...Object.values(L.more ?? {}).map((x) => x?.why), ...(L.next ?? []).map((x) => x?.text), L.agreed?.matters, L.agreed?.helped, ...cleanOthers(saved.others).map((x) => x.words), ...ours.flatMap((x) => [saved[`fu-c${x.i}`], saved[`fu-r${x.i}`]])]);
  // The question about last time's step also records if it happened, in the same place Get ready does: else a step they did stays "still to do".
  const lastSteps = open0.map((x, i) => ({ i: x.key ?? i, text: x.text, q: askAbout(x, first) })).filter((x) => !ours.some((y) => y.i === x.i)), asks = tasks.filter((x) => x.kind === "ask"), unasked = lastSteps.filter((x) => !asks.some((y) => y.title === x.q));
  const fuRow = (x, id) => `<div class="tk-fu" role="group" aria-labelledby="${id}">${FOLLOW.map(([v, l]) => `<button type="button" class="chip" data-fu="${x.i}" data-v="${v}" aria-pressed="${saved[`fu-s${x.i}`] === v}">${l}</button>`).join("")}</div><div class="sbs-bar" data-fu-no="${x.i}"${saved[`fu-s${x.i}`] === "no" ? "" : " hidden"}><p>Ask what got in the way. Is it something we can sort?</p><button type="button" class="btn ghost sm" data-fu-ours="${x.i}">${L.next.some((y) => y.of === x.text) || L.agree?.of === x.text ? "Ready in Agree what's next" : "Make it our job"}</button></div>`;
  // Agreed before, with no question of its own today: here if there is time. Not tapped: it stays on the list.
  const folds0 = (t) => (t !== asks.at(-1) ? "" : `${unasked.length ? fold("Also agreed before (optional)", unasked.map((x) => `<div class="label" id="fu-o${x.i}">${esc(x.text)}</div>${fuRow(x, `fu-o${x.i}`)}`).join("")) : ""}${ctx.more?.length ? fold("More questions (optional)", `${bullets(ctx.more.map((q) => q.text))}<p class="muted">Only if there's time. They are not tasks.</p>`) : ""}`);
  const didIt = (t) => { const x = !wellNow() && lastSteps.find((y) => y.q && y.q === t.title); return x ? `<div class="label tk-ful" id="fu-l">How did it go for ${esc(first)}?</div>${fuRow(x, "fu-l")}` : ""; };
  // Agree what's next, How it felt and the safeguarding question: the same card as the steps, with their own boxes under it.
  const turnCard = (t, o, ico, h, now, lead, say, form) => TALK ? `<div class="sn sn-own"><div class="sn-now"><div class="sn-k">${whenLine(t, tasks)}</div><h1 id="lv-h" tabindex="-1">${now}</h1><p class="sn-say"><span>${lead}</span>${say}</p></div><div class="sn-form">${resPill(t, o)}${form}</div></div>`
    : `${head(t, ico, h)}${resPill(t, o)}
        <div class="lv-key"><div class="lv-lbl">${lead}</div><p class="lv-say">${say}</p></div>${form}`;
  const cardHtml = (t) => {
    const o = out(t);
    if (t.kind === "promise") return turnCard(t, null, icon("check", 26), "What we said we would do", `Tell ${esc(first)} what we did`, `Say to ${esc(first)}`, "“Last time we said we would do this. Here is what happened.”", promiseHtml(ours, saved, first, nextVisit));
    if (t.kind === "agree") {
      const g0 = (L.agreed ??= {}), said = mattersFrom(asks.map((x) => ({ q: x.title, a: saved[x.id] })));
      if (said !== (g0.auto ?? "") && (g0.matters ?? "") === (g0.auto ?? "")) g0.matters = g0.auto = said; // only from what they said today, and never over words typed here
      const pend = L.agree ?? {}, chips = (kind, list) => list.map(([l, v]) => `<button type="button" class="chip" data-ag="${kind}" data-v="${esc(v)}" aria-pressed="${pend[kind] === v}">${esc(l)}</button>`).join("");
      return turnCard(t, o, icon("flag", 26), "Agree what's next", "Choose one next step together", `Ask ${esc(first)}`, `“What would you like to do before we next meet, ${esc(first)}?”`, `
        ${workerLed(r.notes) ? `<div class="lv-nudge" role="note">${icon("info", 18)} <span>Could ${esc(first)} take this one? It builds their confidence.</span></div>` : ""}
        ${L.next.length ? `<ol class="ag-list">${L.next.map((x, n) => `<li><b>${esc(x.text)}</b><span class="muted">${esc(x.who || "who?")} · ${esc(x.due ? dayWords(x.due) : "when?")} · ${esc(x.idea === "theirs" ? `${first}'s idea` : IDEAS[x.idea] ?? "")}${x.size ? ` · ${esc(SIZES[x.size] ?? "")}` : ""}</span><button type="button" class="btn ghost sm" data-ag-del="${n}" aria-label="Remove next step ${n + 1}">Remove</button></li>`).join("")}</ol>` : ""}
        ${L.next.length < MAX_NEXT ? `${L.next.length >= 3 ? '<div class="muted">That\'s 3. Add another only if it matters today.</div>' : ""}<label class="label" for="ag-text">What will happen?</label><div class="lv-in"${TALK ? " data-no-boxai" : ""}><textarea id="ag-text" rows="2" placeholder="e.g. Post the form to the council and keep the receipt">${esc(pend.text ?? "")}</textarea>${micBtn("ag-text", "Say the next step")}</div>${TALK ? chipsHtml([...L.at ? backSteps() : [], ...nextPhrases(first)], "ag-text", pend.text, { only: true, show: 5 }) : ""}
        <div id="ag-more"${TALK && !pend.text && !pend.who && !pend.due ? " hidden" : ""}><div class="label" id="ag-who-l">Who does it?</div><div class="chips tap" role="group" aria-labelledby="ag-who-l">${chips("who", CHIPS.who(first, me))}</div>
        <div id="ag-own"${pend.who === "Our service" ? "" : " hidden"}><label class="label" for="ag-owner">Name of the person who will do it</label><input id="ag-owner" maxlength="80" autocomplete="off" value="${esc(pend.owner ?? "")}" placeholder="e.g. Sam in the housing team"></div>
        ${dateField({ id: "ag-due", label: "By when?", value: pend.due ?? "", other: "Pick a date…", rule: (iso) => (iso < today() ? "Pick today or a later date." : ""),
          chips: CHIPS.when.map(([label, d]) => ({ label, value: whenChip(d, today(), nextVisit) })).filter((x, i, all) => x.value && all.findIndex((y) => y.value === x.value) === i) /* In a week and Next visit can be the same day: one chip, or both light up */ })}
        <div class="label" id="ag-idea-l">Whose idea?</div><div class="chips tap" role="group" aria-labelledby="ag-idea-l">${chips("idea", Object.entries(IDEAS).map(([k2, w]) => [k2 === "theirs" ? `${first}'s idea` : w, k2]))}</div>
        <div class="label" id="ag-size-l">How big a step? <span class="muted">(optional)</span></div><div class="chips tap" role="group" aria-labelledby="ag-size-l">${chips("size", Object.entries(SIZES).map(([k2, w]) => [w, k2]))}</div>
        <button type="button" class="btn ghost" id="ag-add">Add this step</button><div class="muted" role="status" id="ag-msg"></div></div>` : `<div class="muted">That's ${MAX_NEXT}: the most for one visit.</div>`}
        <details class="tk-more sbs-mat" id="ag-mat" data-no-boxai><summary><span>What matters to ${esc(first)}${g0.matters ? `: <em>“${esc(g0.matters)}”</em>` : ' <span class="muted">(optional)</span>'}</span></summary><div>
          <label class="label" for="ag-matters">What matters to me</label><textarea id="ag-matters" rows="2" maxlength="500" placeholder="e.g. I want to cook my own tea">${esc(g0.matters ?? "")}</textarea>
          <label class="label" for="ag-helped">What would tell me it helped</label><textarea id="ag-helped" rows="2" maxlength="500" placeholder="e.g. I cooked at home twice">${esc(g0.helped ?? "")}</textarea></div></details>`);
    }
    if (t.kind === "felt") return turnCard(t, o, icon("heart", 26), `How did today feel for ${esc(first)}?`, `Let ${esc(first)} tap a face`, `Ask ${esc(first)}`, "“How did today feel for you?”", `
        <div class="lv-faces lv-faces5" role="group" aria-label="How today felt, 1 to 5">${Object.entries(FELT).map(([k, w], n) => `<button type="button" class="lv-face" data-felt="${k}" aria-pressed="${L.felt?.pick === k}"><span aria-hidden="true">${FACE[k]}</span><span>${n + 1} · ${w}</span></button>`).join("")}</div>
        <label class="label" for="lv-feltw">In ${esc(first)}'s own words <span class="muted">(optional)</span></label>
        <div class="lv-in"><textarea id="lv-feltw" rows="2" placeholder="e.g. Better than I thought it would be">${esc(L.felt?.words ?? "")}</textarea>${micBtn("lv-feltw", "Say what they said")}</div>
        ${TALK ? `<details class="tk-more"><summary>Your own view: for you to tap, not ${esc(first)}</summary><div>` : ""}<div class="label" id="seem-l">How did ${esc(first)} seem? <span class="muted">(your view: tap all that fit)</span></div>
        <div class="chips tap" role="group" aria-labelledby="seem-l">${PRESENTED.map((p) => `<button type="button" class="chip" data-seem="${esc(p)}" aria-pressed="${L.seemed.includes(p)}">${esc(p)}</button>`).join("")}</div>
        ${[["home", "Their room", ["Clean and tidy", "Needs attention", "Not seen today"]], ["loc", "Where you met", MET_AT.slice(0, 3)]].map(([k, l, list]) => `<div class="label" id="pk-${k}">${l}</div>
        <div class="chips tap" role="group" aria-labelledby="pk-${k}">${list.map((p) => `<button type="button" class="chip" data-pick-to="${k}" data-v="${esc(p)}" aria-pressed="${saved[k] === p}">${esc(p)}</button>`).join("")}</div>`).join("")}${TALK ? "</div></details>" : ""}`);
    if (t.kind === "ask") {
      const has = String(saved[t.id] ?? "").trim();
      if (TALK) return `${head(t, ASK, `Ask ${esc(first)}`)}<div class="lv-key"><div class="lv-lbl">Ask ${esc(first)}</div><p class="lv-say">${wellNow() ? `“${esc(wellQ)}”` : esc(t.title)}</p></div>
        ${has && !wellNow() && !L.saidAt?.[t.id] ? `<p class="tk-tip">Already answered on Get ready. Check it, then send.</p>` : L.at === 0 && !wellNow() ? `<p class="tk-tip">${SR ? `Tap the microphone and let ${esc(first)} talk. Check the words, then send.` : `Type what ${esc(first)} says, then send.`} The AI never writes their answers.</p>` : ""}
        ${didIt(t)}${folds0(t)}`;
      return `${head(t, ASK, `Ask ${esc(first)}`)}${resPill(t, o)}
        <div class="lv-key"><div class="lv-lbl">Ask</div><p class="lv-say">${esc(t.title)}</p></div>
        <label class="label" for="${t.id}">${esc(first)}'s answer</label>
        <div class="lv-in"><textarea id="${t.id}" rows="3" placeholder="Their answer. Put their exact words in quotes.">${esc(saved[t.id] ?? "")}</textarea>${micBtn(t.id, "Say their answer")}</div>
        <div class="muted">${has ? "Already answered, here or on Get ready. Add to it if you need to." : `Type what ${esc(first)} said. The AI never writes their answers.`}</div>
        ${didIt(t)}${folds0(t)}`;
    }
    if (t.kind === "safe") return turnCard(t, o, icon("shield", 26), "Any safeguarding worries today?", "Any safeguarding worries today?", "Ask yourself", `Did anything today worry you about ${esc(first)}'s safety, or anyone else's?`, `${worries().length && !o?.worry ? `<div class="lv-adv red" role="note"><p><b>Look at this again before you answer.</b> This was said or typed today:</p><ul class="lv-adv-do">${worries().slice(0, 4).map((x) => `<li>${esc(x)}</li>`).join("")}</ul><p>${esc(SAFE_STEPS)}</p></div>` : ""}
        ${fold("When to raise a concern", bullets(SAFETY))}
        <div class="lv-two"><button type="button" class="btn ghost" id="lv-sg-ok" aria-pressed="${o?.s === "done" && !o.worry}">No worries</button><button type="button" class="btn ghost" id="lv-sg-raise">${icon("warn", 20)} Yes, I'm worried</button></div>
        <div class="muted">In an emergency call <a href="tel:999"><b>999</b></a>.</div>`);
    const x = steps[t.i], svc = svcOf(x), key = x.say || x.do || x.show || "", extra = x.say && x.do ? x.do : "";
    const showB = x.show || x.showOther ? `<button type="button" class="btn ghost lv-show-btn" id="lv-show-btn">${EYE} Show ${esc(first)}</button>` : "";
    const svcBox = svc ? `<div class="lv-svc svc">${serviceBody(svc, today())}</div>` : "";
    const more = `${fold("What to expect", x.expect ? `<p>${esc(x.expect)}</p>` : "")}
        ${fold(`If ${esc(first)} says no or isn't ready`, x.ifNo ? `<p>${esc(x.ifNo)}</p>` : "")}
        ${fold("Tips", bullets(x.tips))}
        ${svc && !TALK ? svcBox : ""}`;
    if (TALK) { stepHelp = more; return navCard(t, x, { svcBox }); }
    return `${head(t, areaIcon(area.icon, 26), esc(x.title))}${resPill(t, o)}${levelBox(t)}
        ${key ? `<div class="lv-key"><div class="lv-lbl">What to say</div><p class="lv-say">${esc(key)}</p>${extra ? `<p class="lv-do">${esc(extra)}</p>` : ""}</div>` : ""}
        ${t.focus ? `<div class="lv-whodoes"><p><b>Who does what today?</b> What will ${esc(first)} do, and what will you do?</p>
          <label class="label" for="rdid">What ${esc(first)} did themselves <span class="muted">(optional)</span></label><div class="lv-in"><textarea id="rdid" rows="2" placeholder="e.g. Made the call and gave their reference number">${esc(saved.rdid ?? "")}</textarea>${micBtn("rdid", "Say what they did")}</div></div>` : ""}
        ${x.link === "plan" ? `<a class="btn ghost lv-plan-link" href="#/residents/${esc(r.id)}/plan">${icon("map", 20)} Open the plan and risks</a>` : ""}
        ${actHere(t) ? `<div id="lv-act" data-nokeep>${staffHtml(L.act, { first, me })}</div>` : ""}
        ${actHere(t) && vids.length ? `<button type="button" class="btn ghost lv-watch-btn" id="lv-watch" aria-haspopup="dialog">▶ Watch and try <span class="muted">(optional, then do it for real)</span></button>` : ""}
        ${showB}
        ${mats.filter((m) => m.step === t.i).map((m) => `<button type="button" class="btn lv-mat-btn" data-mat="${esc(m.id)}">${icon("list", 20)} <span>Material: ${esc(m.name)}</span></button>`).join("")}
        ${L.proof?.[t.i] ? `<div class="lv-res done">${small("done")} Proof saved: ${esc(L.proof[t.i])}</div>` : ""}
        ${fold("Do together", x.together?.length ? `<ul class="lv-tog">${x.together.map((y, k) => `<li><button type="button" class="lv-tog-b" data-tog="${k}" aria-pressed="${!!L.tog?.[t.i]?.[k]}"><span class="lv-box" aria-hidden="true">${L.tog?.[t.i]?.[k] ? "✓" : ""}</span><span>${esc(y)}</span></button></li>`).join("")}</ul><div class="muted lv-tog-n" aria-live="polite">${(L.tog?.[t.i] ?? []).filter(Boolean).length} of ${x.together.length} done together</div>` : "", true)}
        ${more}`;
  };
  // Their choice for this activity, the same one as on the shared screen (L.act.level). For today only: it changes the words here and is never put in the note or counted.
  const levelBox = (t) => (!actHere(t) ? "" : `<div class="sbs-lvl"><div class="label" id="lvl-l">How do you want to do this one, ${esc(first)}? <span class="muted">(optional)</span></div><div class="seg" role="group" aria-labelledby="lvl-l">${LEVELS.map(([k, w]) => `<button type="button" data-lvl="${k}" aria-pressed="${L.act?.level === k}">${w}</button>`).join("")}</div>${L.act?.level ? `<p class="sbs-how">${esc(levelLine(L.act.level, first))}</p>` : ""}</div>`);
  // Sat nav: one instruction at a time in big words, what comes after it, and one big button. Same ticks, results and boxes as the older look.
  const nav = (t) => (TALK && t.kind === "step" ? navOf(steps[t.i], L, t.i) : null);
  // Only the check-in questions are a chat. Everything after them is one card, one big button and the same four small ones.
  const doing = (t) => TALK && t.kind !== "ask";
  // The box for what happened. On "How did it go?" it comes after the six buttons; today's focus asks its own question when one is tapped.
  const didBox = (t, n, y) => `<div class="sn-did" data-nokeep data-no-boxai><label class="label" for="sn-did">${y.k === "went" ? "Anything to add?" : "What happened?"} <span class="muted">(optional)</span></label>
        <div class="lv-in"><textarea id="sn-did" rows="2" placeholder="${y.k === "went" ? "Type it, or tap the microphone" : "Tap the words that are true, type, or speak"}">${esc(L.did?.[t.i]?.[n.at] ?? "")}</textarea>${micBtn("sn-did", "Say what happened")}</div>${y.k === "went" ? "" /* the six buttons say the same */ : chipsHtml(phrasesFor(y.now, first), "sn-did", L.did?.[t.i]?.[n.at])}</div>`;
  // The tools for this step, where they are needed: the shared activities that fit today's focus, its worksheet, a clip and big words.
  // A private topic keeps its plain name here too: the resident may be looking at this screen.
  const fits = (text) => Object.keys(FLOWS).filter((k) => FLOWS[k].words.test(text));
  const flowsHere = (x) => [...new Set([...fits(focusText), ...fits(x.title ?? "")])];
  const stepTools = (t, x) => { const all = actHere(t) ? flowsHere(x) : [], tool = (attrs, ico, title, line, more) => `<button type="button" class="sn-tool${more ? " more" : ""}" ${attrs}>${ico}<span><b>${esc(title)}</b><small>${esc(line)}</small></span></button>`;
    const sheets = mats.filter((m) => m.step === t.i);
    const list = [...all.slice(0, 2).map((k, i) => tool(`data-tool-flow="${esc(k)}"`, icon("person", 20), FLOWS[k].private ? FLOWS[k].discreet ?? "A private check-in" : FLOWS[k].title, "Do it together on screen", i > 0)),
      ...sheets.slice(0, 1).map((m) => tool(`data-mat="${esc(m.id)}"`, icon("list", 20), m.name, "Worksheet to fill in")),
      actHere(t) && vids.length ? tool('id="lv-watch" aria-haspopup="dialog"', `<span class="sn-play" aria-hidden="true">▶</span>`, "Watch a short video", "Then try it together", sheets.length > 0) : "",
      x.show || x.showOther ? tool('id="lv-show-btn"', EYE, `Show ${first}`, "This step in big words") : "",
      tool("data-tools-all aria-haspopup=\"dialog\"", icon("more", 20), "All tools", "Everything you can use")].filter(Boolean);
    return `<section class="sn-tools" aria-labelledby="sn-tools-h"><h2 class="label" id="sn-tools-h">Tools to use with ${esc(first)}</h2><div class="sn-toolrow">${list.join("")}</div></section>`; };
  const navCard = (t, x, { svcBox }) => {
    const n = nav(t), y = n.turn, ok = navDone(y, L, t.i), all = ofStage(t).filter((z) => z.kind === "step");
    return `<div class="sn"><div class="sn-now">
        <div class="sn-segs" aria-hidden="true">${n.turns.map((z, k) => `<i class="${k < n.at ? "ok" : k === n.at ? "on" : ""}"></i>`).join("")}</div>
        <div class="sn-k">${navPlace(n, all.indexOf(t) + 1, all.length)}</div>
        <h1 id="lv-h" tabindex="-1">${esc(y.now)}</h1>
        ${y.k === "went" ? `<p class="sn-sub">${esc(x.title)}</p>` : ""}${y.say ? `<p class="sn-say"><span>What to say</span>${esc(y.say)}</p>` : ""}${y.sub ? `<p class="sn-sub">${esc(y.sub)}</p>` : ""}
        ${y.k === "do" && ok ? `<button type="button" class="sn-undo" data-nav-undo>${small("done", 18)} Done. Undo</button>` : ""}${y.k === "went" ? "" : levelBox(t)}</div>
      ${y.k === "went" ? "" /* drawn under the six buttons (didBox) */ : stepTools(t, x) + didBox(t, n, y)}
      ${n.then ? `<p class="sn-then">${icon("chevron", 18)}<span>Then: <b>${esc(n.then.now)}</b></span></p>` : ""}
      <ol class="sn-list" aria-label="Every part of this step">${n.turns.map((z, k) => `<li class="${navDone(z, L, t.i) || (z.k === "say" && n.at > 0) ? "ok" : ""}${k === n.at ? " here" : ""}"><button type="button" data-nav="${k}"${k === n.at ? ' aria-current="step"' : ""}><span class="sn-dot" aria-hidden="true">${navDone(z, L, t.i) || (z.k === "say" && n.at > 0) ? "✓" : k + 1}</span>${esc(z.now)}</button></li>`).join("")}</ol></div>
      ${y.k !== "went" && svcBox ? fold(`${esc(svcOf(x).name)}: contact details`, svcBox) : ""}
      ${n.last && actHere(t) && actOn() ? actBox() : ""}
      ${L.proof?.[t.i] ? `<div class="lv-res done">${small("done")} Proof saved: ${esc(L.proof[t.i])}</div>` : ""}`;
  };
  // The shared activity: in Help until it is used; then its checks are on "How did it go?", where the worker says what happened.
  const actOn = () => { const A = L.act; return !!(A && (A.flows?.length || A.cards?.length || A.own || A.passed || A.watched?.length)); };
  const actBox = () => `<div id="lv-act" data-nokeep>${staffHtml(L.act, { first, me })}</div>`;
  // Help: everything for this step that isn't the instruction itself, behind one button. In the page (closed), so the same wiring as before finds its buttons.
  const helpDlg = (t, nv) => { const x = steps[t.i] ?? {}, big = (attrs, ico, text) => `<button type="button" class="btn ghost big-btn" ${attrs}>${ico}<span>${text}</span></button>`;
    return `<dialog class="lv-sheet sn-helpbox" id="lv-help" data-nokeep aria-labelledby="lv-help-h"><div class="stack lv-sheet-in"><div class="row between"><h2 id="lv-help-h">Help with this ${nv ? "step" : "part"}</h2><button type="button" class="icon-btn" aria-label="Close">${icon("close")}</button></div>
      <div id="lv-help-tip"></div>
      ${big("data-ai-on", SPARK, "Ask the AI")}
      ${nv ? "" : big('data-cap="quote"', SR ? MIC : icon("note", 20), `Add ${esc(first)}'s words`)}
      ${nv?.last ? stepTools(t, x) : "" /* they are on the step itself until then */}
      ${x.link === "plan" ? `<a class="btn ghost big-btn" href="#/residents/${esc(r.id)}/plan">${icon("map", 20)} <span>Open the plan and risks</span></a>` : ""}
      ${actHere(t) && !(nv?.last && actOn()) ? actBox() : ""}
      ${big("data-guide-me", icon("note", 20), "Guide me: why, tips and what to try")}
      ${!nv || nv.last ? "" : big(`data-nav="${nv.turns.length - 1}"`, icon("chevron", 20), "Stop here and say how it went")}
      ${big("data-end-now", icon("check", 20), "End the visit now")}
      ${big('id="sn-note"', icon("note", 20), "See the note so far")}</div></dialog>`; };
  // The choices for next time. Something stopped us: who will sort it comes first, with what they said stopped it.
  const helpFor = (o, title) => nextHelp(o?.how, first, title).map((z) => (o?.how === "blocked" && z[3] ? [z[0], z[1], barrierStep(title, o.why), z[3] === "me" ? me : z[3]] : z));
  // Under the result: what it shows about how much help was needed, what they did themselves, and how much help next time.
  // The figure is counted from signed notes only, so today's visit is not in it yet.
  const navAfter = (t, o) => {
    const x = steps[t.i], line = wentLine(o?.how, first), ind = o?.s === "done" ? independence(stepEvents(r), today(), 8) : null;
    const opts = helpFor(o, x.title), picked = (z) => (L.agree?.text === z[2] && (z.length < 4 || L.agree.who === z[3])) || L.next.some((y) => y.text === z[2] && (z.length < 4 || y.who === z[3]));
    const stuck = { tried: `We tried "${x.title}" but it didn't work. What can I do now?`, blocked: `Something stopped us doing "${x.title}". What can I do now?`, declined: `${first} said no to "${x.title}". What can I do now?` }[o?.how];
    return `${stuck ? `<button type="button" class="btn ghost big-btn sn-aid" data-ai-help="${esc(stuck)}">${SPARK}<span>Help me with this now</span></button>` : ""}${line ? `<div class="sn-grow ${o.how}"><span class="sn-star" aria-hidden="true">${o.how === "alone" ? SVG('<path d="m12 4 2.4 5 5.600.8-4 3.900.9 5.500L12 16.600l-4.900 2.600.9-5.500-4-3.900 5.600-.8z"/>', 30) : small(o.s, 26)}</span><div><b>${esc(line)}</b>${ind?.enough ? `<p>From signed notes: ${esc(independenceLine(first, ind))}</p>` : ""}</div></div>` : ""}
      ${opts.length && !L.next.some((y) => opts.some((z) => z[2] === y.text)) ? `<div class="label" id="sn-help-l">${o?.how === "blocked" ? "Who will sort it?" : "How much help next time?"}</div><div class="sn-help" role="group" aria-labelledby="sn-help-l">${opts.map((z, k) => `<button type="button" data-nav-help="${k}" aria-pressed="${picked(z)}"><b>${esc(z[0])}</b><span>${esc(z[1])}</span></button>`).join("")}</div>${opts.some(picked) ? `<p class="muted">Ready for you both to check in Agree what's next.</p>` : ""}` : ""}
      ${t.focus && (o?.s === "done" || o?.how === "tried" || String(saved.rdid ?? "").trim()) ? `<label class="label" for="rdid">What ${esc(first)} did themselves <span class="muted">(optional)</span></label><div class="lv-in"><textarea id="rdid" rows="2" placeholder="e.g. Made the call and gave their reference number">${esc(saved.rdid ?? "")}</textarea>${micBtn("rdid", "Say what they did")}</div>` : ""}`;
  };
  // Talk and Note: the going-well question is its own message after the first question, not a second box on the same card.
  const WELL = TALK && tasks[0]?.kind === "ask" && !tasks.some((t) => t.kind === "ask" && /\b(gone|going|went) well\b/i.test(t.title)) /* one of the questions already asks it */, wellNow = () => WELL && L.at === 0 && !!L.wellTurn;
  const PLUS = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>`;
  const SEND = `<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3.5 20.500 21.500 12 3.500 3.500l2.200 6.800L14 12l-8.300 1.700z"/></svg>`;
  // The bar at the bottom, as in any chat: + to attach, the message box, then the microphone or send. Small buttons sit above it.
  const chatBar = (t, main, o) => {
    const well = wellNow(), id = well ? "lv-well" : t.id, text = String((well ? L.well : saved[t.id]) ?? "");
    const nv = nav(t), next = `<button type="button" class="btn" id="lv-next">${esc(main)} ${icon("chevron", 18)}</button>`;
    const aiBar = `<div class="tk-chips tk-aibar" role="group" aria-label="Ask the AI"><button type="button" class="chip" data-ai-off>${icon("back", 16)} Back to ${nv ? "the step" : doing(t) ? "this part" : esc(first)}</button>${STUCK.map((q) => `<button type="button" class="chip" data-ai-q>${esc(q)}</button>`).join("")}</div>
      <div class="lv-in tk-comp tk-aibar${SR ? "" : " nomic"}" data-nokeep><label class="sr" for="lv-ask">Ask the AI for help</label><textarea id="lv-ask" rows="1" maxlength="600" placeholder="Ask the AI"></textarea>${SR ? `<button type="button" class="lv-mic tk-mic" data-mic="lv-ask" aria-pressed="false" aria-label="Say your question">${MIC}</button>` : ""}
      <button type="button" class="tk-send" data-ai-send aria-label="Ask the AI">${SEND}</button></div>`;
    // Doing a task is not a chat: one big button, and four small ones that say what they are.
    if (doing(t)) return `<div class="lv-bar tk-bar sn-bar" role="group" aria-label="This task"><div class="tk-row tk-main"><div class="tk-chips">
      <button type="button" class="chip sn-back" id="lv-back" aria-label="Back"${L.at || nv?.at ? "" : " disabled"}>${icon("back", 18)}</button>
      <button type="button" class="chip" id="sn-help" aria-haspopup="dialog">${icon("info", 16)} <span>Help</span></button>
      <button type="button" class="chip" id="tk-plus" aria-haspopup="dialog">${icon("camera", 16)} Photo</button>
      ${nv ? `<button type="button" class="chip sn-words" data-cap="quote" aria-haspopup="dialog">${SR ? MIC : ""}<span>${esc(first)}'s words</span></button>` : t.kind === "safe" && o?.worry ? "" : `<button type="button" class="chip" id="lv-didnt" aria-haspopup="dialog">Skip</button>`}</div>${next}</div>${aiBar}</div>`;
    return `<div class="lv-bar tk-bar" role="group" aria-label="This task"><div class="tk-row tk-main"><div class="tk-chips">
      <button type="button" class="chip tk-ask-b" data-ai-on>${SPARK}<span>Ask the AI</span></button>
      <button type="button" class="chip" id="lv-back"${L.at || well ? "" : " disabled"}>${icon("back", 16)} Back</button>
      ${well ? `<button type="button" class="chip" id="tk-skip">Skip</button>` : `<button type="button" class="chip" id="lv-didnt" aria-haspopup="dialog">Skip</button>`}</div></div>
      <div class="lv-in tk-comp tk-main${text.trim() ? " has" : ""}${SR ? "" : " nomic"}"><button type="button" class="tk-plus" id="tk-plus" aria-haspopup="dialog" aria-label="Attach proof: a photo, a file or their words">${PLUS}</button>
      <label class="sr" for="${id}">${esc(first)}'s answer</label><textarea id="${id}" rows="1" placeholder="${esc(first)}'s answer">${esc(text)}</textarea>${SR ? `<button type="button" class="lv-mic tk-mic" data-mic="${id}"${well ? "" : " data-quote"} aria-pressed="false" aria-label="Let ${esc(first)} talk: tap, then tap again to stop">${MIC}</button>` : ""}
      <button type="button" class="tk-send" id="lv-next" aria-label="${esc(main)}">${SEND}</button></div>
      ${aiBar}</div>`; };
  // The AI as another person in the chat (POST /api/advise, ask: true). Only the worker talks to it, and nothing here goes in the
  // note or the draft: it lives on this screen until the page is left. Danger words get the fixed safeguarding steps at once.
  const STUCK = ["What do I say next?", `${first} doesn't want to talk`, `${first} is upset`, "How do I explain this simply?"];
  const help = (ctx.help ??= []);
  const aiSays = (html) => `<div class="tk-ai"><div class="tk-ai-who">${SPARK}<b>Pathway AI</b><span>Only for you. Not in the note.</span></div>${html}</div>`;
  const helpHtml = (k, part) => help.filter((x) => x.step === k && (part == null || x.part === part)).map((x) => `<div class="tk-m tk-you"><small>You asked the AI</small>${esc(x.q)}</div>${aiSays((x.card ? adviceHtml(x.card) : "") + (x.text ? `<p class="tk-ai-p">${esc(x.text)}</p>` : aiAdviceHtml(x.data ? { data: x.data } : x.card && x.done ? null : { loading: true }, { serious: !!x.card?.serious })))}`).join("");
  // The words in the box on a step: sent as Their words, exactly. Never lost: Next, a jump and Finish send what is still there.
  // Every answer to a question is checked for a tip once, when it is sent or left. (A typed answer already counts as done, so setOut never sees it.)
  const heard = {};
  const hear = () => { const t = tasks[L.at], k = wellNow() ? "well" : t?.id, nv = t && nav(t);
    if (nv) { const x = String(L.did?.[t.i]?.[nv.at] ?? "").trim(), key = `${t.i}.${nv.at}`; if (x && heard[key] !== x) { heard[key] = x; if (advise(x)) setTimeout(showAdv); } return; }
    if (t?.kind !== "ask") return;
    const x = [wellNow() ? "" : saved[t.id], L.at === 0 && (wellNow() || !TALK) ? L.well : ""].map((v) => String(v ?? "").trim()).filter(Boolean).join("\n");
    if (x && heard[k] !== x) { heard[k] = x; if (advise(x)) setTimeout(showAdv); } };
  const keepSaid = () => { hear(); const x = String(L.said ?? "").trim().replace(/^["“]([^"“”]*)["”]$/, "$1"); if (!x) return; L.said = ""; capture("quote", x); if (advise(x)) setTimeout(showAdv); };
  // After Finish there is no chat: the full assistant opens instead.
  const askMode = (on) => afterMic(() => { const b = body.querySelector(".tk-bar"); if (!b) return dispatchEvent(new CustomEvent("asst-ask", { cancelable: true, detail: "" })); see(false); b.classList.toggle("asking", on); (on ? $("#lv-ask") : b.querySelector(".tk-comp.tk-main textarea") ?? $("#lv-next")).focus(); });
  // What has been said and done in this visit, for the AI's advice.
  const soFar = () => [...tasks.filter((z) => z.kind === "ask" && String(saved[z.id] ?? "").trim()).map((z) => `${z.title} ${first} said: ${saved[z.id]}`), ...steps.map((z, k) => (L.out[k] ? `${z.title}: ${resultLabel(L.out[k])}` : "")).filter(Boolean), ...stepWords(steps, L)].join("\n").slice(-1500);
  const askHelp = (q) => { q = String(q ?? "").trim(); if (!q) return $("#lv-ask").focus();
    const t = tasks[L.at], x = t.kind === "step" ? steps[t.i] : null, card = adviceFor(q, dirAll), m = { step: L.at, part: nav(t)?.at, q, card: card?.serious ? card : null };
    // No signal, or the AI is busy: today's guide and the built-in advice answer instead, and it says so.
    const plain = () => { m.done = true; m.card = card; const tip = x?.ifNo || x?.tips?.[0]; if (!card || tip) m.text = tip ? `I can't reach the AI just now. Today's guide says: ${tip}` : "I can't reach the AI just now. Try again soon, or phone your manager."; };
    const show = () => { drawAdv(); const th = $("#tk-thread"); if (th && L.at !== m.step) th.innerHTML = past(); if (L.at === m.step) [...body.querySelectorAll("#lv-advice .tk-you")].at(-1)?.scrollIntoView({ block: "start" }); }; // at once: the card is redrawn when the answer comes, which stops a slow scroll
    help.push(m); const box = $("#lv-ask"); box.value = ""; grow(box);
    if (ctx.offline()) { plain(); return show(); }
    show(); announce("Asking the AI");
    // What has happened in this visit and the last few answers, so the AI builds on them instead of starting again.
    const sofar = soFar();
    const earlier = help.filter((z) => z !== m && z.done).slice(-3).map((z) => `Q: ${z.q}\nA: ${z.data ? [z.data.why, ...z.data.askNow, ...z.data.doNow].join(" ") : z.text ?? ""}`).join("\n");
    api("/api/advise", { id: r.id, ask: true, sofar, earlier, text: q.slice(0, 600), step: [t.title, x?.say || x?.do].filter(Boolean).join(": ").slice(0, 160), topic: card?.id ?? "" })
      .then((a) => { m.done = true; if (a?.advice) m.data = a.advice; else plain(); }).catch(plain)
      .finally(() => { if (!document.contains(root)) return; show(); announce("The AI answered. Check it before you use it."); }); };
  // A photo or file in the chat: the picture itself, or its name. One taken with no signal says it is still on this phone.
  const photoBubble = (x) => {
    const file = x.file || (saved.proofFiles ?? []).find((p) => p.key && p.name === x.text)?.file;
    if (!file) return `<span class="tk-file">${icon("camera", 20)}<span>${esc(x.text)}<small>On this phone. It sends when you have signal.</small></span></span>`;
    const url = `/api/proof-file?id=${encodeURIComponent(r.id)}&file=${encodeURIComponent(file)}`;
    return `<a class="tk-file" href="${esc(url)}"${viewAttrs(x.text)} aria-label="Open ${esc(x.text)}">${/\.(png|jpe?g|webp)$/i.test(file) ? `<img src="${esc(url)}" alt="">` : `${icon("note", 22)}<span>${esc(x.text)}</span>`}</a>`; };
  const thread = (now = false) => threadHtml({ now, tasks, at: L.at, live: L, draft: saved, first, out, wellQ, photo: photoBubble, help: helpHtml });
  // While a task is being done the chat is out of the way. It is all still there on the next question, and in the note.
  const past = () => (doing(tasks[L.at]) ? "" : thread()), sent = () => (nav(tasks[L.at])?.last === false ? "" : thread(true));
  // The box grows with the words, up to about five lines, and send shows once there are some.
  const grow = (e) => { e.style.height = "auto"; e.style.height = `${Math.min(e.scrollHeight + 2, 132)}px`; e.parentElement.classList.toggle("has", !!e.value.trim()); };
  const drawTask = (focus = true, dir = 0) => {
    if (tasks[L.at].kind === "step" && ctx.newSteps?.()) { store(); return ctx.reopen(); }
    const i = L.at, t = tasks[i], o = out(t), last = i === tasks.length - 1, n = doneN();
    const mine = t.kind === "step" ? L.out[t.i] : L.more[t.id]; // an outcome tapped here (not one implied by the taps)
    const nv = nav(t);
    const main = nv && !nv.last ? "Done, next" : o || t.kind === "step" || t.kind === "safe" ? (last ? "Finish visit" : "Next") : `${t.kind === "ask" ? "Save answer" : label(t, "done")} · ${last ? "finish" : "next"}`;
    body.innerHTML = `<section class="lv-step" id="lv-step" aria-labelledby="lv-h">
      ${TALK ? `<div class="tk-thread" id="tk-thread">${past()}</div><div id="tk-miss"></div>` : ""}${stageHead(t)}
      <article class="lv-card lv-${t.kind}${dir ? ` lv-in-${dir > 0 ? "next" : "back"}` : ""}" style="--acc:var(--c-${t.kind === "ask" ? "violet" : t.kind === "safe" ? "indigo" : area.accent});--acc-soft:var(--c-${t.kind === "ask" ? "violet" : t.kind === "safe" ? "indigo" : area.accent}-soft);--acc-ink:var(--c-${t.kind === "ask" ? "violet" : t.kind === "safe" ? "indigo" : area.accent}-ink)">
        ${cardHtml(t)}
        ${i === 0 && t.kind !== "safe" && !TALK ? wellBox() : "" /* in the chat it is its own message, or one of the questions already asks it */}
        ${t.kind === "step" && (!nv || nv.last) ? `<div class="label" id="lv-how-l">${nv ? "Tap one" : "How did it go?"}</div><div class="lv-six" role="group" aria-labelledby="lv-how-l">${Object.entries(STEP_RESULTS).map(([h, [k, l]]) => `<button type="button" class="chip lv-out ${k}" data-out="${k}" data-how="${h}" aria-pressed="${o?.how === h}">${l}</button>`).join("")}</div>` : ""}
        ${nv?.last && !t.focus ? didBox(t, nv, nv.turn) : ""}${nv?.last ? navAfter(t, o) : ""}
        ${mine && t.kind !== "step" && !o.answered && !o.worry ? `<button type="button" class="btn quiet sm lv-undo" data-undo>Undo: ${esc(label(t, o.s))}</button>` : ""}
      </article>
      ${(TALK ? wellNow() : i === 0 && t.kind !== "safe") ? `<button type="button" class="btn ghost lv-show-btn" id="lv-share-well">${EYE} Let ${esc(first)} type it</button>` : ""}
      <div class="lv-no card" id="lv-no" data-nokeep hidden><label for="lv-why" id="lv-why-l"></label>
        <div class="row lv-in"><input id="lv-why" maxlength="200" placeholder="One line, or tap the microphone">${micBtn("lv-why", "Say the reason")}</div>
        <div id="lv-why-msg" class="ph-gap" role="alert"></div><div id="lv-why-ph"></div>
        <div class="row"><button type="button" class="btn" id="lv-no-save"${TALK ? " hidden" : "" /* Next saves it */}>Save</button><button type="button" class="btn ghost" id="lv-no-skip">No reason</button></div></div>
      ${TALK ? `<div class="tk-thread" id="tk-now">${sent()}</div>` : ""}<div id="lv-advice"></div>
      ${last ? "" : `<div class="lv-nextup"><span class="lv-lbl">Next</span><b>${esc(tasks[i + 1].kind === "ask" ? `Ask: ${tasks[i + 1].title}` : tasks[i + 1].title)}</b><span class="muted">${inStage(tasks[i + 1])}</span></div>`}
    </section>
    ${TALK ? chatBar(t, nv && !nv.last ? main : last ? "Finish" : "Next", o) : `<div class="lv-bar" role="group" aria-label="This task">
      <button type="button" class="btn ghost lv-prev" id="lv-back"${i ? "" : " disabled"} aria-label="Back to the last task">${icon("back", 20)}</button>
      ${t.kind === "step" || (t.kind === "safe" && o?.worry) ? "" : `<button type="button" class="btn quiet" id="lv-didnt" aria-haspopup="dialog">Didn't happen?</button>`}
      <button type="button" class="btn" id="lv-next">${esc(main)} ${icon("chevron", 18)}</button></div>`}${doing(t) ? helpDlg(t, nv) : ""}`;
    root.classList.remove("lv-done-view"); root.classList.toggle("lv-doing", doing(t));
    const talkB = root.querySelector('.tk-sw [data-tk-see=""]'); if (talkB) talkB.textContent = doing(t) ? "Task" : "Talk";
    drawTl(); drawMiss(); drawAdv();
    const hb = $("#lv-help"); if (hb) { $("#sn-help").onclick = () => afterMic(() => hb.showModal()); $("#sn-note").onclick = () => see(true);
      body.querySelector("[data-cap=quote]").onclick = () => afterMic(() => SHEETS.quote());
      // Any button in Help closes it first, then does its job. The activity's tick boxes and the folds keep it open.
      hb.addEventListener("click", (e) => { if (e.target === hb || e.target.closest("button,a[href^='#']")) hb.close(); }, true); }
    if (focus) $("#lv-h").focus({ preventScroll: true });
    body.querySelectorAll("[data-out]").forEach((b) => (b.onclick = () => mark(b.dataset.out, b.dataset.how)));
    $("#lv-back").onclick = () => go(-1);
    body.querySelectorAll("[data-nav]").forEach((b) => (b.onclick = () => turnTo(+b.dataset.nav)));
    body.querySelector("[data-nav-undo]")?.addEventListener("click", () => { L.tog[t.i][nv.turn.i] = false; store(); drawTask(); });
    body.querySelectorAll("[data-nav-help]").forEach((b) => (b.onclick = () => { const z = helpFor(o, steps[t.i].title), [, , text, who] = z[+b.dataset.navHelp], a = (L.agree ??= {}), was = a.text === text && (!who || a.who === who);
      if (String(a.text ?? "").trim() && a.text !== a.help && !z.some((y) => y[2] === a.text)) return toast("You've already started writing a next step. Change it in Agree what's next.");
      a.barrier = !was && o.how === "blocked" && who ? o.why || steps[t.i].title : ""; a.of = "";
      a.text = a.help = was ? "" : text; /* help: ours, so the last choice can take its place; words the worker wrote are never replaced */ a.who = a.text ? z[+b.dataset.navHelp][3] ?? "" : ""; store(); buzz(); drawTask(false); body.querySelector(`[data-nav-help="${b.dataset.navHelp}"]`)?.focus({ preventScroll: true }); }));
    const did = $("#sn-did"); if (did) { grow(did); did.addEventListener("input", () => { grow(did); ((L.did ??= {})[t.i] ??= {})[nv.at] = did.value; store(); }); }
    const chat = body.querySelector(".tk-comp.tk-main textarea"), ai = $("#lv-ask"); for (const e of [chat, ai]) if (e) { grow(e); e.oninput = () => grow(e); }
    if (chat) chat.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing && matchMedia("(pointer:fine)").matches) { e.preventDefault(); chat.parentElement.querySelector(".tk-send").click(); } };
    if (ai) ai.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); afterMic(() => askHelp(ai.value)); } };
    $("#tk-plus")?.addEventListener("click", () => afterMic(SHEETS.attach));
    $("#tk-skip")?.addEventListener("click", () => afterMic(() => { L.wellSkip = true; store(); go(1); }));
    $("#lv-next").onclick = primary;
    $("#lv-didnt")?.addEventListener("click", didnt);
    body.querySelector("[data-undo]")?.addEventListener("click", () => mark(o.s, o.how ?? ""));
    $("#st-more").ontoggle = (e) => { guideOpen = e.target.open; localStorage.setItem("guide-me", guideOpen ? "1" : ""); };
    body.querySelector("[data-guide-me]")?.addEventListener("click", () => showGuide());
    body.querySelectorAll("[data-lvl]").forEach((b) => (b.onclick = () => { const A = (L.act ??= {}); A.level = A.level === b.dataset.lvl ? "" : b.dataset.lvl; store(); buzz(); drawTask(false); body.querySelector(`[data-lvl="${b.dataset.lvl}"]`)?.focus({ preventScroll: true }); }));
    $("#lv-no-save").onclick = () => { if (gapIn("#lv-why")) return; const why = $("#lv-why").value.trim(), k = $("#lv-no").dataset.k;
      if (!outcomeOk(t, k, why)) { $("#lv-why-msg").textContent = k === "done" ? "Say what happened in a few words first." : "Say why in a few words: this one can't be left without a reason."; $("#lv-why").focus({ preventScroll: true }); return $("#lv-why").scrollIntoView({ block: "center" }); }
      setOut(k, why, $("#lv-no").dataset.how); };
    $("#lv-no-skip").onclick = () => setOut($("#lv-no").dataset.k, "", $("#lv-no").dataset.how);
    $("#lv-sg-raise")?.addEventListener("click", () => SHEETS.worry());
    $("#lv-sg-ok")?.addEventListener("click", () => mark("done"));
    wireMics(body);
    $("#lv-share-well")?.addEventListener("click", () => {
      if (root.querySelector(".lv-mic.listening")) return toast("Stop dictation before sharing the screen.");
      const current = $("#lv-well");
      const initial = current.value;
      if (saved.well?.trim() && saved.well.trim() !== initial.trim()) return toast("There is a different answer in the write-up. Check it together before editing.");
      showDlg.innerHTML = `<div class="lv-show-in lv-share">
        <span>My check-in</span>${shareTreeHtml(r)}
        <label for="well">${esc(wellQ)}</label>
        <div>Your words will go in your support note. You can skip this.</div>
        <textarea id="well" rows="4" autocomplete="off" data-nokeep placeholder="Type your answer here"></textarea>
        <div class="row"><button type="button" class="btn" data-keep disabled>Use my answer</button>
        <button type="button" class="btn ghost" data-pass>Go back without changes</button></div></div>`;
      const answer = showDlg.querySelector("#well"), keep = showDlg.querySelector("[data-keep]");
      answer.value = initial;
      answer.oninput = e => { keep.disabled = !e.isTrusted || !answer.value.trim(); };
      showDlg.querySelector("[data-pass]").onclick = () => showDlg.close();
      keep.onclick = () => {
        if (current.value !== initial) { showDlg.close(); toast("The answer changed. Please check it together."); return; }
        if (saved.well?.trim()) saved.well = answer.value;
        L.well = current.value = answer.value;
        store();
        showDlg.close();
        drawStages();
      };
      showDlg.onclose = () => { if (!showDlg.open) { showDlg.replaceChildren(); showDlg.onclose = null; } };
      showDlg.showModal();
      shareTreeShown(showDlg, r, api);
    });
    const sb = $("#lv-show-btn"); if (sb) sb.onclick = () => showThem(steps[t.i]);
    drawStages();
    body.querySelector("[data-demo]")?.addEventListener("click", (e) => openDemo(e.currentTarget.dataset.demo, { opener: e.currentTarget }));
    body.querySelector("[data-skip-stage]")?.addEventListener("click", () => { const n = tasks.findIndex((x, k) => k > L.at && stageOf(x) !== stageOf(t)); if (n >= 0) jump(n); });
    wireTaps(t);
    if (actHere(t)) wireAct();
    body.querySelectorAll("[data-tool-flow]").forEach((b) => (b.onclick = () => afterMic(() => openAct(b.dataset.toolFlow))));
    body.querySelector("[data-tools-all]")?.addEventListener("click", () => afterMic(showTools));
    body.querySelectorAll("[data-mat]").forEach((b) => (b.onclick = () => openMat(b.dataset.mat)));
  };
  // The shared activity (activityview.js): its screen, and the worker's own part on this screen. Services only from the directory.
  let dirSvcs = null;
  const refocus = (q) => { const e = $(q); (e?.offsetParent ? e : $("#sn-help") ?? $("#lv-h"))?.focus(); }; // a button inside closed Help can't take the focus
  const actHere = (t) => t.kind === "step" && (t.focus || stageOf(t) === "focus"); // on today's focus, whichever step the guide made it
  const openAct = async (flow) => {
    if (!dirSvcs) { try { const all = (await api("/api/services")).services ?? []; dirSvcs = TOPICS.flatMap((x) => pickServices(all, x.id, "Birmingham", 5)); } catch { dirSvcs = []; } } // no signal: the guide's own picks
    const services = [...(g?.services ?? []), ...dirSvcs].filter((s, i, all) => all.findIndex((x) => x.id === s.id) === i);
    voice.dock(openActivity(root, { L, saved, first, me, r, toast, services, flow, onGuidance: () => guidance(), onClose: () => { voice.dock(null); if (!L.end) { drawTask(false); refocus(flow ? `[data-tool-flow="${flow}"]` : "[data-act-open]"); } } })); };
  // Watch and try (watchview.js): after the clip, the matching real task on the shared activity screen (or its sheet).
  const watch = (id) => openWatch(root, { L, saved, first, list: vids, id, toast,
    onReal: (v) => { const m = mats.find((x) => x.kind === v.then.material); if (FLOWS[v.then.flow]) openAct(v.then.flow); else if (m) openMat(m.id); },
    onClose: () => { if (!L.end && !root.querySelector("dialog[open]")) { drawTask(false); refocus("#lv-watch"); } } });
  const wireAct = () => { const box = $("#lv-act"); if (!box) return;
    const redraw = () => { const id = document.activeElement?.id, open = $("#lv-help")?.open; drawTask(false); if (open) $("#lv-help")?.showModal(); if (id) document.getElementById(id)?.focus(); };
    wireStaff(box, { L, saved, first, me, toast, redraw, open: () => openAct() });
    $("#lv-watch")?.addEventListener("click", () => watch()); };
  // Words to tap (phrases.js): a tap writes the sentence in the box, as typing would, with its gap picked out to fill.
  const pickGap = (box) => { const at = box.value.indexOf(GAP); if (at < 0) return false; box.focus({ preventScroll: true }); box.setSelectionRange(at, at + GAP.length); return true; };
  const gapIn = (q) => { const box = $(q); if (!box || !hasGap(box.value)) return false; const row = body.querySelector(`[data-ph-for="${box.id}"]`); if (row && !row.querySelector(".ph-gap")) row.insertAdjacentHTML("afterbegin", `<p class="ph-gap" role="alert">Fill in the gap (${GAP}), or tap the words again to take them off.</p>`); box.scrollIntoView({ block: "center", behavior: "auto" }); return pickGap(box); };
  body.addEventListener("click", (e) => { const b = e.target.closest("[data-ph],[data-ph-more]"); if (!b) return; const row = b.parentElement;
    if ("phMore" in b.dataset) { row.querySelectorAll("[hidden]").forEach((x) => (x.hidden = false)); const n = b.previousElementSibling; b.remove(); return n?.focus({ preventScroll: true }); }
    const box = $(`#${row.dataset.phFor}`); if (!box || root.querySelector("[data-mic].listening")) return; // the microphone is writing in the box
    const x = tapPhrase(box.value, b.dataset.ph, { only: "phOnly" in row.dataset });
    if (box.maxLength > 0 && x.text.length > box.maxLength) return toast("That box is full. Take some words off first.");
    box.value = x.text; box.dispatchEvent(new Event("input", { bubbles: true })); buzz(); if (x.on) pickGap(box); });
  body.addEventListener("input", (e) => { const row = body.querySelector(`[data-ph-for="${e.target.id}"]`); if (!hasGap(e.target.value)) row?.querySelector(".ph-gap")?.remove(); row?.querySelectorAll("[data-ph]").forEach((b) => b.setAttribute("aria-pressed", String(e.target.value.includes(b.dataset.ph)))); });
  // Tap before type: chips write the same words typing would, saved with the session.
  const buzz = () => !reduced() && navigator.vibrate?.(12);
  const wireTaps = (t) => {
    body.querySelectorAll("[data-pick-to]").forEach((b) => (b.onclick = () => { const k = b.dataset.pickTo; saved[k] = saved[k] === b.dataset.v ? "" : b.dataset.v; store(); buzz();
      body.querySelectorAll(`[data-pick-to="${k}"]`).forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.v === saved[k]))); }));
    body.querySelectorAll("[data-fu]").forEach((b) => (b.onclick = () => { const k = `fu-s${b.dataset.fu}`; saved[k] = saved[k] === b.dataset.v ? "" : b.dataset.v; store(); buzz(); body.querySelectorAll(`[data-fu="${b.dataset.fu}"]`).forEach((x) => x.setAttribute("aria-pressed", String(saved[k] === x.dataset.v))); body.querySelector(`[data-fu-no="${b.dataset.fu}"]`).hidden = saved[k] !== "no"; }));
    body.querySelectorAll("[data-fu-ours]").forEach((b) => (b.onclick = () => { const x = lastSteps.find((y) => String(y.i) === b.dataset.fuOurs), a = (L.agree ??= {}), why = String((t.title === x.q ? saved[t.id] : "") ?? "").trim().replace(/["“”]/g, "").slice(0, 160);
      if (L.next.some((y) => y.of === x.text)) return toast("It is already in Agree what's next.");
      if (String(a.text ?? "").trim() && a.of !== x.text) return toast("You've already started writing a next step. Add it in Agree what's next first.");
      Object.assign(a, { text: barrierStep(x.text, why), who: me, barrier: why || "Something got in the way", of: x.text }); store(); buzz(); b.textContent = "Ready in Agree what's next"; }));
    if (t.kind === "promise") return wirePromises(body, saved, () => { delete L.more.ours; drawStages(); });
    body.querySelectorAll("[data-felt]").forEach((b) => (b.onclick = () => { const k = b.dataset.felt; L.felt ??= {}; L.felt.pick = L.felt.pick === k ? "" : k; store(); buzz();
      body.querySelectorAll("[data-felt]").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.felt === L.felt.pick))); drawStages(); }));
    body.querySelectorAll("[data-seem]").forEach((b) => (b.onclick = () => { const v = b.dataset.seem; L.seemed = L.seemed.includes(v) ? L.seemed.filter((x) => x !== v) : [...L.seemed, v]; store(); buzz();
      b.setAttribute("aria-pressed", String(L.seemed.includes(v))); drawStages(); }));
    body.querySelectorAll("[data-tog]").forEach((b) => (b.onclick = () => { const k = +b.dataset.tog, row = ((L.tog ??= {})[t.i] ??= []);
      row[k] = !row[k]; store(); buzz(); b.setAttribute("aria-pressed", String(!!row[k])); b.firstElementChild.textContent = row[k] ? "✓" : "";
      if (row[k] && !reduced()) b.firstElementChild.animate([{ transform: "scale(.5)" }, { transform: "scale(1.2)" }, { transform: "scale(1)" }], { duration: 240, easing: "ease-out" });
      const all = body.querySelectorAll("[data-tog]").length, n = row.filter(Boolean).length;
      body.querySelector(".lv-tog-n").textContent = n === all ? "All done together. Nice." : `${n} of ${all} done together`; }));
    if (t.kind !== "agree") return;
    L.agree ??= {};
    for (const k of ["matters", "helped"]) $(`#ag-${k}`).addEventListener("input", (e) => { L.agreed[k] = e.target.value; store(); });
    $("#ag-owner")?.addEventListener("input", (e) => { L.agree.owner = e.target.value; store(); });
    body.querySelectorAll("[data-ag]").forEach((b) => (b.onclick = () => { const k = b.dataset.ag; L.agree[k] = L.agree[k] === b.dataset.v ? "" : b.dataset.v; store(); buzz(); if (k === "who") $("#ag-own").hidden = L.agree.who !== "Our service";
      body.querySelectorAll(`[data-ag="${k}"]`).forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.v === L.agree[k]))); }));
    wirePickers(body, (id, v) => { if (id === "ag-due") { L.agree.due = v; store(); buzz(); } });
    $("#ag-text")?.addEventListener("input", (e) => { L.agree.text = e.target.value; if (L.agree.text.trim()) $("#ag-more").hidden = false; store(); }); // who, when and whose idea are asked once there is a step
    $("#ag-add")?.addEventListener("click", () => { const a = L.agree;
      if (gapIn("#ag-text")) return;
      if (!keepTypedStep(L)) { $("#ag-msg").textContent = "Say what will happen first."; return $("#ag-text").focus(); }
      store(); buzz();
      toast(a.who && a.due ? "Next step added" : "Added. Add who and when in the write-up if you can."); drawTask(false); });
    body.querySelectorAll("[data-ag-del]").forEach((b) => (b.onclick = () => { L.next.splice(+b.dataset.agDel, 1); store(); drawTask(false); }));
  };
  // Show them: the step in big, plain words (and in their language, if the guide has it) to turn the phone round.
  const showDlg = $("#lv-show");
  const showThem = (x) => {
    showDlg.innerHTML = `<div class="lv-show-in">${x.show ? `<p lang="en">${esc(x.show)}</p>` : ""}${x.showOther ? `<p class="lv-other">${esc(x.showOther)}</p>` : ""}
      <button type="button" class="btn big-btn" data-x>Done</button></div>`;
    showDlg.querySelector("[data-x]").onclick = () => showDlg.close();
    showDlg.showModal(); showDlg.querySelector("[data-x]").focus();
  };
  // Session material: the sheet full screen (materialview.js). Saving to Proofs uses the same path as Photo proof, so with
  // no signal it waits on the phone. A filled-in copy also ticks this step's proof.
  const toProofs = async (file) => {
    const before = (saved.proofFiles?.length ?? 0) + (saved.proofQueued?.length ?? 0);
    await ctx.photo([file]);
    const added = [...(saved.proofFiles ?? []), ...(saved.proofQueued ?? [])].slice(before);
    added.forEach((p) => capture("photo", p.name, { file: p.file ?? "", queued: !p.file }));
    if (added.some((p) => !p.file)) toast("No signal: kept on this phone. It goes to their Proofs when you have signal.");
    return added.length > 0;
  };
  const openMat = (id) => { const m = mats.find((x) => x.id === id); if (!m) return;
    openMaterial(m, { first, services: g?.services ?? [], serviceHtml: (s) => serviceBody(s, today()), saved, toast, toProofs,
      agree: (label) => openAgree({ r, what: "material", label, api, onDone: (rec) => { (r.agreements ??= []).push(rec); toast("Saved with the sheet"); } }),
      agreed: (label) => { const a = latestAgree(r.agreements, "material", label); return a ? agreeLine(a) : ""; },
      onFilled: () => { if (!root.classList.contains("lv-done-view")) drawTask(false); } }).addEventListener("close", () => body.querySelector(`[data-mat="${CSS.escape(id)}"]`)?.focus()); };
  // A saved sheet: filled in together and saved to Proofs like the others; the Materials tab then shows it as Completed (a new version).
  const openKept = (id) => { const m = kept.find((x) => x.id === id); if (!m) return; const v = m.versions.at(-1), key = `mat:${id}`;
    api("/api/materials", { id: r.id, op: "used", materialId: id }).catch(() => {}); // no signal: the filled copy still says it was used
    openMaterial({ ...v.sheet, id: key }, { first, services: g?.services ?? [], serviceHtml: (s) => serviceBody(s, today()), saved, toast, toProofs, fill: v.fill,
      onFilled: (name) => api("/api/materials", { id: r.id, op: "fill", materialId: id, fill: saved.matFill?.[key] ?? {}, done: true, proof: name })
        .then(() => toast("It is now Completed on their Materials tab.")).catch(() => toast("The filled copy is in Proofs. Their Materials tab updates when you have signal.")) })
      .addEventListener("close", () => $("#lv-mats")?.focus()); };
  const flowRow = (k) => `<li class="none"><button type="button" data-open-flow="${esc(k)}"><span class="lv-tick">${icon("person", 18)}</span><span><b>${esc(FLOWS[k].title)}</b><span class="muted lv-st">${esc(FLOWS[k].short)}${FLOWS[k].private ? " · private" : ""}</span></span></button></li>`;
  const showTools = () => { const t = tasks[L.at], here = flowsHere(t.kind === "step" ? steps[t.i] : {}), rest = Object.keys(FLOWS).filter((k) => !here.includes(k)).sort((a, b) => FLOWS[a].title.localeCompare(FLOWS[b].title));
    listDlg.innerHTML = `<div class="stack lv-sheet-in"><div class="row between"><h2 id="lv-th">Tools and materials</h2><button type="button" class="icon-btn" data-x aria-label="Close">${icon("close")}</button></div>
      <div class="muted">Everything you can use with ${esc(first)} today. Tap one to open it.</div>
      ${here.length ? `<h3>Do it together on screen</h3><ul class="lv-list lv-tasklist">${here.map(flowRow).join("")}</ul>` : ""}
      ${kept.length ? `<h3>Saved for ${esc(first)}</h3><ul class="lv-list lv-tasklist">${kept.map((m) => { const v = m.versions.at(-1); return `<li class="${v.done ? "done" : "none"}"><button type="button" data-open-kept="${esc(m.id)}"><span class="lv-tick">${v.done ? small("done") : icon("list", 18)}</span><span><b>${esc(v.sheet.title)}</b><span class="muted lv-st">${esc(m.name)} · ${v.done ? "completed" : "draft"}${v.sheet.source === "ai" ? " · AI-made, check before use" : ""}</span></span></button></li>`; }).join("")}</ul>` : ""}
      ${vids.length ? `<h3>Watch and try</h3><ul class="lv-list lv-tasklist">${vids.map((v) => `<li class="none"><button type="button" data-open-vid="${esc(v.id)}"><span class="lv-tick">▶</span><span><b>${esc(v.title)}</b><span class="muted lv-st">About ${v.minutes} min, then: ${esc(v.then.label)}${v.private ? " · private" : ""}</span></span></button></li>`).join("")}</ul>` : ""}${mats.length ? "<h3>Sheets for today</h3>" : ""}
      <ul class="lv-list lv-tasklist">${mats.map((m) => `<li class="${L.proof?.[m.step] ? "done" : "none"}"><button type="button" data-open-mat="${esc(m.id)}"><span class="lv-tick">${L.proof?.[m.step] ? small("done") : icon("list", 18)}</span><span><b>${esc(m.name)}</b><span class="muted lv-st">For: ${esc(steps[m.step]?.title ?? "today")}${L.proof?.[m.step] ? " · filled-in copy saved" : ""}</span></span></button></li>`).join("")}</ul>
      <details class="lv-more-tools"><summary>${here.length ? "More tools" : "Tools to do together on screen"} (${rest.length})</summary><ul class="lv-list lv-tasklist">${rest.map(flowRow).join("")}</ul></details></div>`;
    listDlg.showModal(); listDlg.querySelector("[data-open-flow], [data-open-kept], [data-open-vid], [data-open-mat]")?.focus(); };
  $("#lv-mats")?.addEventListener("click", showTools);
  // The checklist: every task and how it stands; tap one to go to it.
  const listDlg = $("#lv-tasks");
  listDlg.addEventListener("click", (e) => { if (e.target.closest("[data-x]") || e.target === listDlg) listDlg.close(); const b = e.target.closest("[data-go]"); if (b) { listDlg.close(); jump(+b.dataset.go); }
    const fb = e.target.closest("[data-open-flow]"); if (fb) { listDlg.close(); openAct(fb.dataset.openFlow); }
    const mb = e.target.closest("[data-open-mat]"); if (mb) { listDlg.close(); openMat(mb.dataset.openMat); }
    const kb = e.target.closest("[data-open-kept]"); if (kb) { listDlg.close(); openKept(kb.dataset.openKept); }
    const vb = e.target.closest("[data-open-vid]"); if (vb) { listDlg.close(); watch(vb.dataset.openVid); } });
  const taskRows = (list, tap = true) => `<ul class="lv-list lv-tasklist">${list.map((t) => { const o = out(t), k = tasks.indexOf(t);
    return `<li class="${o?.s ?? "none"}${tap && k === L.at ? " here" : ""}"><${tap ? `button type="button" data-go="${k}"` : "div"}><span class="lv-tick">${o ? small(o.s) : ""}</span><span><b>${esc(t.title)}</b>${t.required ? ' <span class="pill soft">needed</span>' : ""}<span class="muted lv-st">${o ? (o.answered ? "Answered" : o.worry ? "Concern raised" : `${label(t, o.s)}${o.why || o.what ? `: ${esc(o.why || o.what)}` : ""}`) : "Not done yet"}</span></span></${tap ? "button" : "div"}></li>`; }).join("")}</ul>`;
  const showTasks = () => {
    listDlg.innerHTML = `<div class="stack lv-sheet-in"><div class="row between"><h2 id="lv-th">${doneN()} of ${tasks.length} done</h2><button type="button" class="icon-btn" data-x aria-label="Close">${icon("close")}</button></div>
      <div class="muted">Tap a task to go to it.</div>${taskRows(tasks)}</div>`;
    listDlg.showModal(); listDlg.querySelector("[data-x]").focus();
  };
  // Talk and Note: the question now, with the end of the last answer just above it.
  const place = () => { const c = body.querySelector(".lv-card"), view = TALK && !matchMedia("(max-height:520px)").matches ? $(".lv-main") : root; if (c && $("#tk-miss").firstElementChild) return (view.scrollTop += $("#tk-miss").getBoundingClientRect().top - view.getBoundingClientRect().top - 12); if (c) view.scrollTop += c.getBoundingClientRect().top - view.getBoundingClientRect().top - (tasks[L.at].kind === "step" ? 4 : $("#tk-thread").firstElementChild ? 110 : 8); };
  // Next/Back land on the new task card (or the stage's "What to do now" when the stage changes), not the top of the page.
  const jump = (n, well = false) => afterMic(() => { see(false); keepSaid(); L.wellTurn = well; dropAdv(); if (tasks[L.at]?.kind === "agree" && keepTypedStep(L)) toast("Your next step is saved");
    const d = n - L.at, was = taskStage(tasks[L.at], tasks), newStage = taskStage(tasks[n], tasks) !== was; L.at = n; store(); drawTask(true, reduced() ? 0 : Math.sign(d));
    if (TALK) return place();
    const to = (newStage && $(".st-head")) || $("#lv-step"); root.scrollTop = to ? Math.max(0, root.scrollTop + to.getBoundingClientRect().top - root.getBoundingClientRect().top - 8) : 0; });
  // What the assistant knows about the screen (pagectx.js): this task, how many are done, and their language.
  app.pageState = () => { const t = tasks[L.at], x = t.kind === "step" ? steps[t.i] : null;
    return { kind: t.kind, guide: { next: { title: t.kind === "ask" ? `Ask ${first}: ${t.title}` : t.title, say: x ? x.say || x.do || x.show : t.kind === "safe" ? "Any safeguarding worries today?" : t.title }, n: L.at, done: doneN(), total: tasks.length }, language: g?.language ?? "" }; };
  // One part of a step to the next. The small "Then" line rises to become the big instruction, so the eye follows where it went.
  const turnTo = (n, ticked = false) => afterMic(() => { keepSaid(); dropAdv(); const t = tasks[L.at], d = n - nav(t).at; if (!d) return;
    const from = d === 1 && $(".sn-then b")?.getBoundingClientRect();
    (L.nav ??= {})[t.i] = n; store(); drawTask(); place(); sail(d, from, ticked); });
  const sail = (d, from, ticked) => {
    const h = $("#lv-h"), rest = [...body.querySelectorAll(".sn-say,.sn-sub,.sn-tip,.sn-undo,.sn-did,.sn-then,.lv-six .chip")], css = getComputedStyle(root), out3 = css.getPropertyValue("--ease-out").trim() || "ease-out";
    if (reduced()) return h.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150 });
    const to = h.getBoundingClientRect();
    if (from?.width) { const k = parseFloat(getComputedStyle($(".sn-then") ?? h).fontSize) / parseFloat(getComputedStyle(h).fontSize);
      h.animate([{ transform: `translate(${from.left - to.left}px,${from.top - to.top}px) scale(${k < 1 ? k : 0.6})`, opacity: 0.35 }, { transform: "none", opacity: 1 }], { duration: 350, easing: css.getPropertyValue("--ease-in-out").trim() || "ease-in-out" }); }
    else h.animate([{ transform: `translateX(${d > 0 ? 24 : -24}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 250, easing: out3 });
    rest.forEach((e, k) => e.animate([{ transform: "translateY(8px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 250, delay: (from?.width && e.closest(".sn-now") ? 280 : 120) + Math.min(k, 6) * 40, easing: out3, fill: "backwards" }));
    if (d === 1) body.querySelectorAll(".sn-segs i")[nav(tasks[L.at]).at - 1]?.classList.add("fill");
    if (ticked) body.querySelector(".sn-segs")?.insertAdjacentHTML("afterend", `<span class="sn-tick" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 24 24"><path d="m5 12.500 4.500 4.500L19 7.500" pathLength="1"/></svg></span>`); };
  const go = (d) => {
    const nv = nav(tasks[L.at]);
    if (nv && (d < 0 ? nv.at > 0 : !nv.last)) return turnTo(nv.at + Math.sign(d));
    if (wellNow() && d < 0) { L.wellTurn = false; store(); drawTask(true, -1); return place(); }
    if (WELL && L.at === 0 && d > 0 && !L.wellTurn && !L.wellSkip && !String(L.well ?? "").trim()) { L.wellTurn = true; dropAdv(); store(); drawTask(true, 1); return place(); }
    const n = L.at + d;
    if (n < 0 || n >= tasks.length) return;
    jump(n);
  };
  // Done on a guide step also ticks it (gdtick), so "What we did" and the guide agree.
  const notChecked = () => { if (saved.sg === "none") delete saved.sg; }; // undone, or not asked today: never "no concerns" in the write-up
  const setOut = (k, why = "", how = "") => {
    const t = tasks[L.at], o = { s: k, ...(how && { how }), at: now(), ...(why && (k === "done" ? { what: why } : { why })) }; // done: what happened (today's focus)
    if (t.kind === "step") {
      L.out[t.i] = o;
      if (g) saved.gdtick = [...new Set([...(saved.gdtick ?? []).map(String).filter((x) => x !== String(t.i)), ...(k === "done" ? [String(t.i)] : [])])];
    } else L.more[t.id] = o;
    if (t.kind === "safe") { if (k !== "done") notChecked(); else if (!saved.sg) saved.sg = "none"; } // the write-up's safeguarding question, pre-filled: the worker still checks it
    store();
    if (!TALK) toast(how ? `${STEP_RESULTS[how][1]}: ${t.title}` : k === "done" ? `Nice, that's done: ${t.title}` : k === "no" ? `That's their choice. Noted: ${t.title}` : `OK, not today: ${t.title}`);
    // Advice as you go, from what was just saved: the reason or what happened, their answer, the check-in answer.
    const got = advise([why, t.kind === "ask" ? saved[t.id] : "", L.at === 0 ? L.well : ""].filter(Boolean).join("\n"));
    // A guide step's result is a choice on the card: it stays, and the main button moves on. Anything else moves on now.
    if (t.kind === "step") { drawTask(false); const w = $(".sn-grow"); if (w) { w.classList.add("new"); w.scrollIntoView({ block: "center", behavior: reduced() ? "auto" : "smooth" }); announce(w.querySelector("b").textContent); } if (got) showAdv(); if (document.activeElement === document.body) $("#lv-next")?.focus({ preventScroll: true }); return; } // its box has gone: the keyboard goes on from Next
    const next = () => { advance(); if (got) showAdv(); };
    if (reduced()) return next();
    // Done: the card pops with a tick; Not today and They said no fade gently. Then the next card slides in.
    const card = body.querySelector(".lv-card");
    if (k === "done") { const t2 = Object.assign(document.createElement("span"), { className: "tick-pop lv-pop", textContent: "✓" }); card?.append(t2);
      t2.animate([{ transform: "scale(.4)", opacity: 0 }, { transform: "scale(1.2)", opacity: 1 }, { transform: "scale(1)", opacity: 1 }], { duration: 240, easing: "ease-out", fill: "forwards" }); }
    else card?.animate([{ opacity: 1 }, { opacity: 0.45 }], { duration: 200, fill: "forwards" });
    setTimeout(next, 260);
  };
  // The one main button: mark this task done (or move on if it already has an outcome); on the last task, finish.
  const advance = () => (L.at < tasks.length - 1 ? go(1) : tryFinish());
  const primary = () => afterMic(() => { const t = tasks[L.at]; keepSaid();
    const said = TALK && t.kind === "ask" ? body.querySelector(".tk-comp.tk-main textarea") : null, key = wellNow() ? "well" : t.id;
    if (said?.value.trim()) { if (L.saidAt?.[key] === undefined || said.value !== said.defaultValue) { (L.saidAt ??= {})[key] = now(); store(); } }
    else if (said && key === "well") { toast(`Write or say ${first}'s answer first, or tap Skip`, null, true); return said.focus(); }
    const nv = nav(t);
    if (gapIn("#sn-did")) return;
    if (nv && !nv.last) { if (nv.turn.k === "do") ((L.tog ??= {})[t.i] ??= [])[nv.turn.i] = true; buzz(); return turnTo(nv.at + 1, true); }
    if (!$("#lv-no").hidden) return $("#lv-no-save").click(); // a choice is waiting for its line: Next saves it, or says what is missing. Before the line below: a result already saved may be being changed
    if (out(t)) return advance();
    const pick = (s, m) => { const b = body.querySelector(s); toast(m, null, true); b?.focus({ preventScroll: true }); b?.scrollIntoView({ block: "center", behavior: reduced() ? "auto" : "smooth" }); };
    if (t.kind === "step") { const l = $("#lv-how-l"), b = body.querySelector("[data-out]"); l.textContent = "Tap how it went first"; l.classList.add("ph-gap"); l.scrollIntoView({ block: "center" }); announce("Tap how it went first."); return b.focus({ preventScroll: true }); } // beside the buttons: a pop-up covered them
    if (t.kind === "safe") return pick("#lv-sg-ok", "Tap No worries, or Yes, I'm worried.");
    if (t.kind === "promise") { const begun = (x) => ["open", "dropped"].includes(saved[`fu-s${x.i}`]), left = ours.filter((x) => !answered(saved, x.i)), k = left.find(begun) ?? left[0], li = `[data-pr="${k.i}"]`;
      const noDate = saved[`fu-s${k.i}`] === "open" && !saved[`fu-d${k.i}`];
      return begun(k) ? pick(noDate ? `${li} .dp-chip` : `#fu-r${k.i}`, noDate ? "Pick the new date" : "Say why, in a few words") : pick(`${li} [data-prs]`, `Tap Done or New date${TALK ? ", or Skip" : ""}`); }
    if (t.kind === "felt") return pick("[data-felt]", `Ask ${first} to tap a face, or tap ${TALK ? "Skip" : "Didn't happen?"}`);
    mark("done"); });
  // Didn't happen?: Not today or They said no (no "said no" for the safeguarding check). A reason is asked where it's needed.
  const didnt = () => { const t = tasks[L.at];
    sheet.innerHTML = `<div class="stack lv-sheet-in"><div class="row between"><h2 id="lv-sh">${TALK ? "Skip this?" : "Didn't happen?"}</h2>${close}</div>
      <div class="muted">${t.required ? "Say why on the next screen: this one can't be left without a reason." : "You can add a reason. It helps the write-up."}</div>
      <button type="button" class="btn ghost big-btn" data-didnt="not">${OUT_ICON.not}<span>Not today</span></button>
      ${t.kind === "safe" ? "" : `<button type="button" class="btn ghost big-btn" data-didnt="no">${OUT_ICON.no}<span>${esc(first)} said no</span></button>`}
      <p class="muted">No answer at the door, so no visit at all? <a href="#/attempt/${esc(r.id)}">Record a missed visit</a>, step by step. Then cancel this session.</p></div>`;
    sheet.showModal(); sheet.querySelector("[data-didnt]").focus(); };
  const mark = (k, how = "") => {
    const t = tasks[L.at], o = t.kind === "step" ? L.out[t.i] : L.more[t.id];
    if (t.kind === "agree" && k === "done") { if (gapIn("#ag-text")) return;
      const a = L.agree ?? {}, need = [!a.who && "who does it", a.who === "Our service" && !String(a.owner ?? "").trim() && "the person's name", !a.due && "by when"].filter(Boolean).join(" and ");
      if (TALK && need && !a.asked && String(a.text ?? "").trim()) { a.asked = true; store(); $("#ag-more").hidden = false; $("#ag-msg").textContent = ""; const l = $(!a.who || (a.who === "Our service" && !a.owner) ? "#ag-who-l" : "#ag-due-l"); l.insertAdjacentHTML("beforebegin", `<p class="ph-gap" role="alert">Add ${need}. Not sure yet? Tap Next again.</p>`); return l.scrollIntoView({ block: "center" }); }
      keepTypedStep(L); // the big Done saves what was typed, as Add this step does
      if (!L.next.length) return toast(`Pick or write one next step, or tap ${TALK ? "Skip" : "Didn't happen?"}`, null, true); }
    if (o?.s === k && (o.how ?? "") === how) { // tapped again: undo
      if (t.kind === "step") { delete L.out[t.i]; if (g) saved.gdtick = (saved.gdtick ?? []).map(String).filter((x) => x !== String(t.i)); }
      else delete L.more[t.id];
      if (t.kind === "safe") notChecked();
      store(); return drawTask();
    }
    if (t.kind === "ask" && k === "done" && !$(`#${t.id}`).value.trim()) { toast(`Write or say ${first}'s answer first, or tap ${TALK ? "Skip" : "Didn't happen?"}`, null, true); return $(`#${t.id}`).focus(); }
    if ((k === "done" && !t.focus) || (k === "not" && !t.required && how !== "blocked") || how === "declined") return setOut(k, "", how);
    if (how) body.querySelectorAll("[data-out]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.how === how)));
    const p = $("#lv-no"); p.dataset.k = k; p.dataset.how = how; p.hidden = false;
    $("#lv-why-l").textContent = k === "done" ? FOCUS_ASK : k === "no" ? `Why did ${first} say no? (optional)` : ({ tried: "What got in the way?", blocked: "What got in the way?", skipped: "Why was it not discussed?" }[how] ?? "Why not today?") + (t.required ? ` (needed: ${t.focus ? "today's focus" : "the safeguarding check"} can't be left blank)` : " (optional)");
    const told = k === "done" ? Object.values(L.did?.[t.i] ?? {}).map((x) => withoutGaps(x).trim()).filter((x) => x && x.length <= 200) : []; // already typed on this task: one tap, not typed again
    $("#lv-why").placeholder = k === "done" ? "A few words, or tap the microphone" : "One line, or tap the microphone";
    $("#lv-no-skip").hidden = !outcomeOk(t, k, ""); $("#lv-why-msg").textContent = "";
    if (TALK) $("#lv-why-ph").innerHTML = chipsHtml([...new Set([...told, ...resultPhrases(k, how, first)])], "lv-why", $("#lv-why").value, { show: 5 });
    p.scrollIntoView({ block: "center" }); if (!TALK) $("#lv-why").focus({ preventScroll: true }); // the keyboard would cover the words to tap
  };
  // Finish: a friendly check first if anything has no outcome. Never stuck: Not today is always allowed, with a
  // reason where one is needed (safeguarding and today's focus).
  const tryFinish = () => {
    if (tasks[L.at]?.kind === "agree" && keepTypedStep(L)) store();
    const left = undone(tasks, L, saved);
    if (!left.length) return finish();
    listDlg.innerHTML = `<form class="stack lv-sheet-in" id="lv-left"><div class="row between"><h2 id="lv-th">${left.length} thing${left.length > 1 ? "s" : ""} not done yet</h2><button type="button" class="icon-btn" data-x aria-label="Close">${icon("close")}</button></div>
      <div class="muted">Go back and do it now, or mark it Not today.</div>${taskRows(left)}
      ${left.filter((t) => t.required).map((t) => `<label for="lv-r-${t.id}">Why not today: ${esc(t.title)}? <span class="muted">(needed)</span></label><input id="lv-r-${t.id}" maxlength="200">`).join("")}
      ${left.some((t) => !t.required) ? `<label for="lv-r-all">Reason for the others <span class="muted">(optional)</span></label><input id="lv-r-all" maxlength="200">` : ""}
      <div id="lv-left-msg" role="alert"></div>
      <div class="lv-row"><button type="button" class="btn ghost" data-x>Go back</button><button class="btn" id="lv-left-ok">Mark Not today and finish</button></div></form>`;
    listDlg.querySelector("form").onsubmit = (e) => {
      e.preventDefault();
      const why = (t) => listDlg.querySelector(`#lv-r-${t.required ? t.id : "all"}`)?.value.trim() ?? "";
      const miss = left.find((t) => !outcomeOk(t, "not", why(t)));
      if (miss) { listDlg.querySelector("#lv-left-msg").innerHTML = `<div class="alert">Say why ${esc(miss.title)} wasn't done today. It can't be left blank.</div>`; return listDlg.querySelector(`#lv-r-${miss.id}`).focus(); }
      const at = now();
      for (const t of left) { const o = { s: "not", at, ...(why(t) && { why: why(t) }) }; if (t.kind === "step") L.out[t.i] = o; else L.more[t.id] = o; }
      store(); listDlg.close(); finish();
    };
    listDlg.showModal(); listDlg.querySelector("[data-go]")?.focus();
  };
  // Swipe left or right for Next and Back (not while typing in a box).
  let sx = null, sy = 0;
  body.addEventListener("touchstart", (e) => { if (e.target.closest("textarea,input,details,dialog")) return (sx = null); sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  body.addEventListener("touchend", (e) => {
    if (sx == null || root.classList.contains("lv-done-view")) return;
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(dy)) go(dx < 0 ? 1 : -1);
    sx = null;
  }, { passive: true });

  const wireMics = (el) => wireMicsIn(el, toast);

  // ---------- Advice as you go (advice.js) ----------
  // One card under the task, from what was just saved. Plain code, so instant and offline. Services only from the directory
  // (with no signal, the guide's own picks, which came from it). It never alerts, sends or writes into the note by itself.
  // Online, an AI suggestion follows under it (POST /api/advise): one call per saved item, none under 4 words; if the AI is
  // off, busy or fails, only the instant card stays.
  let adv = null, aiAdv = null, aiSeq = 0, advNew = false, dirAll = g?.services ?? [];
  // L.red: a safeguarding card nobody has acted on yet. Kept with the visit, so a phone that reloads the page still shows it.
  if (L.red) { const a = adviceFor(L.red.text, dirAll); adv = a?.serious ? { ...a, text: L.red.text } : null; aiAdv = L.red.ai ? { text: L.red.text, data: L.red.ai } : null; }
  const clearAdv = () => { adv = aiAdv = null; aiSeq++; delete L.red; store(); };
  const aiAsked = new Set();
  if (!ctx.offline()) api("/api/services").then((x) => { if (x?.services?.length) dirAll = x.services; }).catch(() => {});
  // The AI activity log: which advice showed and what the worker tapped. Never the tenant's words.
  const advLog = (outcome) => { const id = adv?.id ?? (aiAdv && "ai-only"); if (id && !ctx.offline()) api("/api/ai/outcome", { action: "advice", outcome, what: `Advice as you go: ${id}${adv?.serious ? " (safeguarding)" : ""}`, residentId: r.id }).catch(() => {}); }; // shortcut: taps with no signal are not logged; queue them if the log must be complete
  // While a task is being done, an ordinary tip waits in Help and the button says so. A safeguarding one, or a warning sign, is always on the screen.
  const inHelp = () => !!nav(tasks[L.at]) && !adv?.watch && !aiAdv?.data?.safeguarding;
  const advCards = () => { const h = adviceHtml(adv) + aiAdviceHtml(aiAdv, { serious: !!adv?.serious, alone: !adv }); return h && TALK ? aiSays(h) : h; };
  const advBox = () => (inHelp() || (tasks[L.at]?.kind === "promise" && !adv?.serious && !aiAdv?.data?.safeguarding) ? "" : advCards()) + (TALK ? helpHtml(L.at, nav(tasks[L.at])?.at) : "");
  const drawAdv = () => { const h = $("#lv-advice"); if (h) h.innerHTML = advBox();
    const tip = $("#lv-help-tip"); if (!tip) return; const some = inHelp() && !!(adv || aiAdv?.data); tip.innerHTML = some ? advCards() : "";
    const b = $("#sn-help"); b.classList.toggle("tip", some); b.querySelector("span").textContent = some ? "Help: 1 tip" : "Help"; };
  const announce = (t) => { const say = $("#lv-adv-say"); say.textContent = ""; setTimeout(() => (say.textContent = t), 60); };
  const askAi = (text, a) => {
    const key = text.toLowerCase().replace(/\s+/g, " ");
    if (ctx.offline() || !aiWorthAsking(text) || aiAsked.has(key)) return false;
    aiAsked.add(key); const n = ++aiSeq; // a newer save wins: an older answer that comes back late is dropped
    aiAdv = { text: text.slice(0, 300), loading: true };
    api("/api/advise", { id: r.id, sofar: soFar(), text: text.slice(0, 600), step: tasks[L.at]?.title ?? "", topic: a?.id ?? "" })
      .then((x) => { if (n !== aiSeq) return; aiAdv = x?.advice ? { text: aiAdv.text, data: x.advice } : null; if (x?.advice?.safeguarding) { L.red = { text: aiAdv.text, ai: x.advice }; store(); } drawAdv();
        if (x?.sparks?.length && !adv?.serious) dispatchEvent(new CustomEvent("muse-sparks", { detail: x.sparks })); // the muse's "go deeper" idea, from this same call (assistant.js)
        if (aiAdv) announce(aiAdv.data.safeguarding && !adv?.serious ? "AI suggestion under the task: it may be a safeguarding concern. You decide." : `AI suggestion ${inHelp() ? "in Help" : "under the task"}. Check it before you use it.`); })
      .catch(() => { if (n === aiSeq) { aiAdv = null; drawAdv(); } });
    return true;
  };
  const advise = (text) => {
    text = String(text ?? "").trim();
    const a = adviceFor(text, dirAll);
    if (!a && !(!ctx.offline() && aiWorthAsking(text) && !aiAsked.has(text.toLowerCase().replace(/\s+/g, " ")))) return false;
    if (!a?.serious && (adv?.serious || aiAdv?.data?.safeguarding)) return false; // a safeguarding card stays until Got it or a concern is sent: a tip about something else never takes its place
    adv = a ? { ...a, text: text.slice(0, 300) } : null; aiAdv = null; advNew = true; // the box is about this save now
    if (a?.serious) { L.red = { text: adv.text }; store(); }
    if (a) { advLog("shown"); announce(a.serious ? "Safeguarding advice under the task. It may need action. You decide." : `Advice ${inHelp() ? "in Help" : "under the task"}: ${a.why}`); }
    askAi(text, a); drawAdv();
    return true;
  };
  // In the chat a tip is for the answer just sent: it shows on the next card, then goes. A safeguarding one stays until Got it.
  const dropAdv = () => { if (advNew || !TALK || adv?.serious || aiAdv?.data?.safeguarding) return (advNew = false); adv = aiAdv = null; aiSeq++; };
  const showAdv = () => $("#lv-advice section")?.scrollIntoView(TALK ? { block: "nearest" } : { block: "center", behavior: reduced() ? "auto" : "smooth" });
  root.addEventListener("click", (e) => { const a = e.target.closest("[data-ai-on],[data-ai-off],[data-ai-q],[data-ai-send],[data-ai-help]"); if (a) return "aiHelp" in a.dataset ? askHelp(a.dataset.aiHelp) : "aiQ" in a.dataset ? askHelp(a.textContent) : "aiSend" in a.dataset ? afterMic(() => askHelp($("#lv-ask").value)) : askMode("aiOn" in a.dataset); });
  body.addEventListener("click", (e) => { const b = e.target.closest("[data-adv]"), cur = adv ?? aiAdv; if (!b) return;
    const k = b.dataset.adv;
    if (k === "worry") { advLog("worried"); return SHEETS.worry(); } // the same as Worried?: the worker writes and sends it
    if (TALK && b.closest(".tk-ai")?.previousElementSibling?.matches(".tk-you")) return k === "more" ? askMode(true) : b.closest(".lv-adv-row").remove(); // a card in an answer the worker asked for
    if (!cur) return;
    if (k === "more") { advLog("ask for more"); if (TALK) return askMode(true);
      // The Session helper opens with the words and the question typed in; the worker sends it (assistant.js).
      const shown = !dispatchEvent(new CustomEvent("asst-ask", { cancelable: true, detail: `"${cur.text}" How do I help with this?` }));
      if (!shown) toast("The AI is not available here."); return; }
    if (k === "ok") { advLog("got it"); clearAdv(); drawAdv(); $("#lv-h")?.focus({ preventScroll: true }); }
  });

  // ---------- Quick captures ----------
  const capture = (k, text, extra = {}) => { L.caps.push({ k, text, at: now(), step: L.at, ...extra }); store(); drawTl();
    const th = $("#tk-thread"); if (th) { th.innerHTML = past(); $("#tk-now").innerHTML = sent(); $("#tk-now").lastElementChild?.scrollIntoView({ block: "nearest" }); } };
  const openSheet = (html, wire) => { sheet.innerHTML = `<form method="dialog" class="stack">${html}</form>`; wireMics(sheet); wire(sheet.querySelector("form")); sheet.showModal(); sheet.querySelector("textarea,input")?.focus(); };
  const close = `<button type="button" class="icon-btn" data-x aria-label="Close">${icon("close")}</button>`;
  // Which words are really theirs: typing and the microphone count; a change the AI writes in (an untrusted input event) does not.
  // An answer box the AI changes: what they said (typed or spoken) is saved in Their words, so their exact words are kept.
  root.addEventListener("input", (e) => {
    const t = e.target;
    if (t.id === "lv-well" || t.id === "lv-feltw") { if (e.isTrusted || t.mic) { if (t.id === "lv-well") L.well = t.value; else (L.felt ??= {}).words = t.value; store(); } return; }
    if (t.id !== "lv-q" && !/^q\d+$/.test(t.id)) return;
    if (e.isTrusted || t.mic) { if (!t.dataset.ai) t.dataset.said = t.value; return; }
    t.dataset.ai = "1";
    const said = String(t.dataset.said ?? "").trim();
    if (t.id !== "lv-q" && said && said !== t.value.trim() && !L.caps.some((c) => c.k === "quote" && c.text === said)) { capture("quote", said); toast("Their exact words are kept in Their words"); }
  });
  sheet.addEventListener("click", (e) => { if (e.target.closest("[data-x]") || e.target === sheet) sheet.close();
    const d = e.target.closest("[data-didnt]"); if (d) { sheet.close(); mark(d.dataset.didnt); } });
  const stepTitles = steps.map((x) => x.title), stepNow = () => (tasks[L.at]?.kind === "step" ? stepTitles[tasks[L.at].i] : "");
  const SHEETS = {
    // + in the chat: proof goes into the conversation and into their Proofs.
    attach: () => openSheet(`<div class="row between"><h2 id="lv-sh">Attach</h2>${close}</div><div class="tk-att">
      ${[["cam", icon("camera", 24), "Take a photo"], ["file", icon("upload", 24), "Photo or file"], ["quote", MIC, `${esc(first)}'s words`], ["evid", icon("check", 24), "Told or seen"], ["note", icon("note", 24), "Note for you"], ["other", icon("person", 24), "Someone else's view"]].map(([k, i, l]) => `<button type="button" data-att="${k}"><span class="tk-att-i at-${k}">${i}</span>${l}</button>`).join("")}</div>
      <div class="muted">Photos and files show in the chat and are kept in ${esc(first)}'s Proofs. Ask before you take a photo.</div>`, (f) => f.querySelectorAll("[data-att]").forEach((b) => (b.onclick = () => { sheet.close(); const k = b.dataset.att; k === "cam" ? $("#lv-cam").click() : k === "file" ? $("#lv-file").click() : SHEETS[k](); }))),
    quote: () => openSheet(`<div class="row between"><h2 id="lv-sh">${esc(first)}'s words</h2>${close}</div>
      <div class="muted">Exactly as ${esc(first)} said it. It goes in the note word for word, in quotes.</div>
      <div class="lv-in"><label class="sr" for="lv-q">Their words</label><textarea id="lv-q" rows="3" class="big"></textarea>${SR ? `<button type="button" class="icon-btn lv-mic" data-mic="lv-q" aria-pressed="false" aria-label="Listen and write their words">${MIC}</button>` : ""}</div>
      ${SR ? `<div class="muted">Tap the microphone, then let ${esc(first)} speak. Check the words before you save.</div>` : `<div class="muted">Type it, or tap the microphone on your keyboard.</div>`}
      <details class="add-more"><summary>Not in English? Add a translation (optional)</summary><label for="lv-tr">Translation</label><textarea id="lv-tr" rows="2"></textarea><div class="muted">Labelled “Translation” in the note, never shown as a quote.</div></details>
      <button class="btn big-btn" value="ok">Save their words</button>`, (f) => (f.onsubmit = (e) => {
        const box = f.querySelector("#lv-q"), { quote, note } = splitQuote(box.dataset.said, box.value);
        if (!quote && !note) { e.preventDefault(); return; }
        const tr = f.querySelector("#lv-tr").value.trim();
        if (quote) capture("quote", quote, tr ? { tr } : {});
        if (note) capture("note", `${quote ? "AI version of their words" : "AI wrote"}: ${note}`);
        toast(quote ? (note ? "Their exact words saved, and the AI version as a note" : "Their words saved") : "No words typed by you or them, so it is saved as a note, not a quote");
        if (advise(quote || note)) setTimeout(showAdv); // after the sheet closes
      })),
    note: () => openSheet(`<div class="row between"><h2 id="lv-sh">A note for you</h2>${close}</div>
      <label for="lv-nt">One short line, to help you write it up</label><input id="lv-nt" maxlength="200">
      <button class="btn big-btn" value="ok">Save note</button>`, (f) => (f.onsubmit = (e) => { const t = f.querySelector("#lv-nt").value.trim(); if (!t) { e.preventDefault(); return; } capture("note", t); toast("Note saved"); if (advise(t)) setTimeout(showAdv); })),
    // After a photo or file: what it shows and the step it helps show. Each tap is saved at once; Done just closes it.
    tags: (added) => openSheet(`<div class="row between"><h2 id="lv-sh">Saved. What does it show?</h2>${close}</div>
      <div class="muted">You can skip this. Tap again to take one off.</div>${added.map((p) => `<div><b>${esc(p.name)}</b></div>${tagsHtml(p, stepTitles, esc)}`).join("")}
      <button type="button" class="btn big-btn" data-x>Done</button>`, (f) => wireTags(f, saved)),
    // Told by them or seen by the worker, with no photo or file. It goes in the note, never as proof.
    evid: () => openSheet(`<div class="row between"><h2 id="lv-sh">Told or seen, with no photo</h2>${close}</div>
      <div class="muted">This goes in the note, but it is not proof. Take a photo too if you can.</div>
      <div class="label" id="lv-ek">How do you know?</div><div class="chips tap" role="group" aria-labelledby="lv-ek">${Object.entries(EVID_KINDS).map(([k, w]) => `<button type="button" class="chip" data-ek="${k}" aria-pressed="false">${esc(w(first))}</button>`).join("")}</div>
      <div class="label" id="lv-es">Which step was it?</div><div class="chips tap" role="group" aria-labelledby="lv-es">${stepTitles.map((x) => `<button type="button" class="chip" data-es="${esc(x)}" aria-pressed="${x === stepNow()}">${esc(x)}</button>`).join("")}</div>
      <label for="lv-ew">What was it? A few words (optional)</label><input id="lv-ew" maxlength="200">
      <div class="muted" id="lv-em" role="status"></div><button class="btn big-btn" value="ok">Save</button>`, (f) => {
      const x = { step: stepNow() };
      f.querySelectorAll("[data-ek], [data-es]").forEach((b) => (b.onclick = () => { const a = "ek" in b.dataset ? "ek" : "es", k = a === "ek" ? "kind" : "step"; x[k] = x[k] === b.dataset[a] ? "" : b.dataset[a];
        f.querySelectorAll(`[data-${a}]`).forEach((y) => y.setAttribute("aria-pressed", String(y.dataset[a] === x[k]))); }));
      f.onsubmit = (e) => { x.what = f.querySelector("#lv-ew").value; const miss = evidMissing(x); if (miss) { e.preventDefault(); return (f.querySelector("#lv-em").textContent = miss); }
        saved.evid = cleanEvidence([...(saved.evid ?? []), x], stepTitles); store(); toast("Saved for the note. It is not proof."); };
    }),
    // The safeguarding concern flow (the same as the quick tools): straight to the manager, kept as an open safeguarding flag.
    worry: () => openSheet(`<div class="row between"><h2 id="lv-sh">Safeguarding concern: ${esc(first)}</h2>${close}</div>
      <div class="alert">If someone is in danger now, call <a href="tel:999"><b>999</b></a>. Then follow the safeguarding procedure and tell your manager or on-call${ctx.onCall ? `: <a href="${esc(tel(ctx.onCall))}"><b>${esc(ctx.onCall)}</b></a>` : ""}.</div>
      <details><summary>When to raise a concern</summary><ul class="brief">${SAFETY.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></details>
      <label for="lv-sg">What is the concern? Say what you saw or heard.</label><textarea id="lv-sg" rows="4" required></textarea>
      <div id="lv-sg-help" aria-live="polite"></div>
      <div class="muted">This goes to the top of your manager's list straight away, with your name and the time. It cannot be deleted. The safeguarding question in the write-up is filled in from it.</div>
      <div id="lv-sg-msg" role="alert"></div><button class="btn big-btn">Send to my manager</button>`, (f) => { const box = f.querySelector("#lv-sg"), help = f.querySelector("#lv-sg-help"); let shown = "";
      box.oninput = () => { const a = seriousIn(box.value, dirAll); if ((a?.id ?? "") !== shown) { shown = a?.id ?? ""; help.innerHTML = helpHtml(a); } }; f.onsubmit = async (e) => {
      e.preventDefault();
      const t = box.value.trim();
      if (!t) return;
      let sent = true;
      try { if (ctx.offline()) throw { offline: true }; await api("/api/concern", { id: r.id, text: t }); }
      catch (err) { if (!err.offline) return (f.querySelector("#lv-sg-msg").innerHTML = `<div class="alert">${esc(err.message)}</div>`); sent = false; }
      capture("worry", t, { sent });
      saved.sg = "concern"; saved.sgnote = [String(saved.sgnote ?? "").trim(), t].filter(Boolean).join(" "); delete L.more.sg;
      clearAdv(); sheet.close(); if ($("#lv-no")?.hidden !== false) drawTask(false); // a reason half typed on the screen is never lost
      toast(sent ? "Saved and sent" : "No signal: it is saved here. Phone your manager or on-call now.");
    }; }),
    // A carer, family, an advocate or another professional: kept apart from the tenant's words, all the way to the signed note.
    other: () => openSheet(`<div class="row between"><h2 id="lv-sh">Someone else's view</h2>${close}</div><div id="lv-oth" class="stack" data-no-boxai>${othersHtml(saved.others, first)}</div>
      <button type="button" class="btn big-btn" data-x>Done</button>`, (f) => wireOthers(f.querySelector("#lv-oth"), saved, first, drawNote)),
  };
  const guidance = () => openGuidance({ api, r, first, onCall: ctx.onCall, topic: tasks[L.at] && actHere(tasks[L.at]) ? topicOf(focusText) : "", toast, onWorry: SHEETS.worry });
  root.querySelector("[data-guidance]").onclick = guidance;
  root.querySelectorAll("[data-cap]").forEach((b) => (b.onclick = () => SHEETS[b.dataset.cap]()));
  // Tools (the menu, and the rail on wide screens): About shows how to work with them, Voice commands shows the voice bar, All tasks opens the list.
  root.querySelectorAll("[data-tool]").forEach((b) => (b.onclick = () => { see(false); const on = root.classList.toggle(b.dataset.tool); root.querySelectorAll(`[data-tool="${b.dataset.tool}"]`).forEach((x) => x.setAttribute("aria-pressed", String(on)));
    if (b.dataset.tool === "lv-about-on") { const pc = root.querySelector(".person-card"); if (pc) { pc.open = on; if (on) pc.scrollIntoView({ block: "nearest" }); } }
    if (b.dataset.tool === "lv-voice-on" && on) $("#lv-voice").scrollIntoView({ block: "nearest" }); }));
  root.addEventListener("click", (e) => { if (e.target.closest("[data-end-now]")) afterMic(() => { keepSaid(); tryFinish(); }); }); // lists what isn't done, asks why where it must, then finishes
  root.querySelectorAll("[data-tool-tasks]").forEach((b) => (b.onclick = () => showTasks()));
  root.querySelectorAll("[data-photo]").forEach((b) => (b.onclick = () => $("#lv-cam").click()));
  root.querySelectorAll("[data-upload]").forEach((b) => (b.onclick = () => $("#lv-file").click()));
  const showGuide = () => { see(false); const d = $("#st-more"); if (d) { d.hidden = false; d.open = true; d.scrollIntoView({ block: "nearest" }); d.querySelector("summary").focus(); } };
  root.querySelector("[data-open-guide]").onclick = showGuide;
  // A choice in the Tools menu closes it.
  root.addEventListener("click", (e) => { if (!e.target.closest(".lv-more")) root.querySelector(".lv-more").open = false; });
  root.addEventListener("keydown", (e) => { const m = root.querySelector(".lv-more"); if (e.key === "Escape" && m.open) { m.open = false; m.querySelector("summary").focus(); } });
  root.querySelector(".lv-more-menu").addEventListener("click", (e) => { if (e.target.closest("button,a")) root.querySelector(".lv-more").open = false; }, true); // capture: the assistant's own click handler stops the event
  $("#lv-cam").onchange = $("#lv-file").onchange = async (e) => {
    const files = [...e.target.files];
    e.target.value = "";
    if (!files.length) return;
    const before = (saved.proofFiles?.length ?? 0) + (saved.proofQueued?.length ?? 0);
    toast(files.length > 1 ? `Saving ${files.length} files…` : "Saving…");
    saving++; try { await ctx.photo(files, stepNow()); } finally { saving--; }
    const added = [...(saved.proofFiles ?? []), ...(saved.proofQueued ?? [])].slice(before);
    added.forEach((p) => capture("photo", p.name, { file: p.file ?? "", queued: !p.file }));
    if (added.length) toast(added.some((p) => !p.file) ? "Kept on this phone. It sends when you have signal." : "Saved to Proofs");
    if (added.length && !root.querySelector("dialog[open]")) SHEETS.tags(added);
  };

  // ---------- Finish ----------
  const finish = async () => {
    try { if (ctx.offline()) throw { offline: true }; L.end = (await api("/api/session-end", { id: r.id })).endedAt; L.endOnPhone = false; }
    catch (err) { if (!err.offline) return toast(err.message); L.end = now(); L.endOnPhone = true; } // shortcut: the phone's end time stays in the draft only; send it to /api/session-end on sync if the server ever needs it
    store(); lone.end("finished"); drawSummary();
  };
  const drawSummary = () => {
    const n = (k) => tasks.filter((t) => out(t)?.s === k).length, caps = (k) => L.caps.filter((c) => c.k === k);
    const due = new Date(Date.parse(L.start) + 48 * 36e5);
    root.classList.remove("lv-doing"); body.innerHTML = `<section class="lv-sum stack" aria-labelledby="lv-h">
      <div class="lv-fin">${icon("check", 30)}</div><h1 id="lv-h" tabindex="-1">Session done. Well done.</h1>
      <div class="card"><div><b>${hm(L.start)} to ${hm(L.end)}</b> · ${minutes(L.start, L.end)} minute${minutes(L.start, L.end) === 1 ? "" : "s"} · In person</div><div class="muted">Focus: ${esc(tf.title)}</div>
        ${L.endOnPhone ? `<div class="muted">Finished with no signal: the time is from this phone.</div>` : ""}${shortVisit(minutes(L.start, L.end), first) ? `<div class="alert info" role="note">${esc(shortVisit(minutes(L.start, L.end), first))}</div>` : ""}</div>
      ${tellCard({ first, live: true })}
      ${caps("worry").length ? `<details class="card warn"><summary><b>Safeguarding: ${caps("worry").every((c) => c.sent) ? "sent to your manager" : "not sent yet, no signal. Phone your manager or on-call now"}.</b> Tap to read it when you're on your own.</summary>${caps("worry").map((c) => `<div>${esc(c.text)} <span class="muted">${c.sent ? "· sent to your manager" : "· not sent yet: no signal"}</span></div>`).join("")}</details>` : ""}
      <details class="card"><summary><b>Everything from the visit</b> <span class="muted">${n("done")} done${n("not") ? `, ${n("not")} not today` : ""}${n("no") ? `, ${n("no")} said no` : ""}</span></summary><div class="stack">
      <div class="lv-counts"><span class="pill GREEN">${n("done")} done</span><span class="pill AMBER">${n("not")} not today</span><span class="pill RED">${n("no")} said no</span></div>
      ${taskRows(tasks, false)}
      ${caps("quote").length ? `<div class="card"><div class="label">Their words</div>${caps("quote").map((c) => `<blockquote>“${esc(c.text)}”</blockquote>${c.tr ? `<div class="muted">Translation: ${esc(c.tr)}</div>` : ""}`).join("")}</div>` : ""}
      ${caps("photo").length ? `<div class="card"><div class="label">Photos</div>${caps("photo").map((c) => `<div>${icon("camera", 16)} ${esc(c.text)}${c.queued ? ' <span class="muted">(on this phone, sends with signal)</span>' : ""}</div>`).join("")}</div>` : ""}
      ${caps("note").length ? `<div class="card"><div class="label">Your notes</div>${caps("note").map((c) => `<div>• ${esc(c.text)}</div>`).join("")}</div>` : ""}</div></details>
      <div class="muted">Not a note yet. Write it up and sign it by ${esc(due.toLocaleString("en-GB", { weekday: "short", hour: "2-digit", minute: "2-digit" }))}. That is the 48-hour limit: after it, only a LATE ENTRY. Best to sign it today, while you remember it.</div>
      <div class="lv-bar"><div class="lv-row"><button type="button" class="btn" id="lv-write">Write it up now</button></div>
        <div class="lv-row"><button type="button" class="btn ghost" id="lv-resume">Back to the session</button><a class="btn ghost" href="#/residents/${esc(r.id)}" id="lv-later">Write it up later</a></div></div></section>`;
    root.classList.add("lv-done-view");
    drawTl();
    $("#lv-h").focus({ preventScroll: true }); view.scrollTop = 0; if (TALK) see(false);
    wireMics(body);
    // Tell me about the visit: kept with the session draft (works offline); the write-up fills its boxes from it.
    draftTell();
    $("#tell").value = saved.tell ?? L.tell ?? "";
    $("#tell").addEventListener("input", () => { saved.tell = L.tell = $("#tell").value; store(); });
    tellDrafted(body, saved);
    wireTellKind(body, r.id);
    drawStages();
    if (!reduced()) { body.querySelector(".lv-fin")?.animate([{ transform: "scale(.5)", opacity: 0 }, { transform: "scale(1.15)", opacity: 1 }, { transform: "scale(1)", opacity: 1 }], { duration: 300, easing: "cubic-bezier(.2,.8,.2,1)" });
      [...body.querySelectorAll(".lv-sum > *")].slice(1, 8).forEach((el, k) => el.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 220, delay: 120 + k * 50, fill: "backwards" })); }
    $("#lv-resume").onclick = () => { delete L.end; delete L.endOnPhone; store(); lone.start(); drawTask(); };
    $("#lv-later").onclick = () => toast("Saved as a draft. Write it up from Today or the resident's page.");
    $("#lv-write").onclick = e => {
      if ($("#tell-card")?.dataset.listening) return toast("Stop dictation and check your recap first.");
      toWriteUp(e);
    };
  };

  if (L.end) drawSummary(); else { drawTask(false); if (TALK) place(); $("#lv-h")?.focus({ preventScroll: true }); } // Start the visit is gone, so the keyboard starts at the heading
  store(); // the start stamp and the step are in the draft from the first second
}
