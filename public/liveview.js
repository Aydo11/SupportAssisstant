// In the session (#/live/<id>): full screen, used WITH the resident, between Get ready and the write-up. One step of the
// Session guide per screen with big buttons, quick captures (their words, photo proof, a note, a worry), then Finish and a
// summary. Every tap goes into the session draft (saved.store(): this phone at once, the server soon after, kept on the
// phone with no signal), so a refresh, a closed app or lost signal loses nothing. Rules: live.js.
import { liveSteps, liveTasks, taskOut, undone, outcomeOk, asksLeft, FOCUS_ASK, workerLed, OUTCOME, STEP_RESULTS, resultLabel, minutes, writeUpFill, splitQuote, keepTypedStep } from "/live.js";
import { SAFETY, topicOf } from "/guide.js";
import { icon, user } from "/shell.js";
import { serviceBody, personCard } from "/guideview.js";
import { visitPace } from "/visitpace.js";
import { clockChip } from "/signclock.js";
import { areaOf, svg as areaIcon } from "/journey.js";
import { openMaterial } from "/materialview.js";
import { strengthsQ, FELT, FACE } from "/voice.js";
import { SR, MIC, micBtn, wireMics as wireMicsIn } from "/mic.js";
import { tellCard, wireTellKind } from "/tellui.js";
import { byStage, taskStage, STAGES, stageAt, stageHref, stageBarHtml, stageGuide, stageChecks, stageDone, CHIPS, whenChip, shortVisit } from "/stages.js";
import { PRESENTED, nextSessionDate, dayWords } from "/timeline.js";
import { IDEAS, SIZES } from "/voice.js";
import { openDemo } from "/demo.js";
import { shareTreeHtml, shareTreeShown } from "/growth.js"; // growth tree on the Share check-in screen (own block)
import { LAYOUTS, layoutIn, setLayout, designFor, sceneHtml, dockHtml, mount, doneMoment, stageMoment, swipe, tilt, wireHand } from "/livegame.js";
import { VISIT_MINS } from "/stages.js";
import { openActivity, staffHtml, wireStaff } from "/activityview.js"; // the shared activity screen (today's focus)
import { activityFill, intoNext, FLOWS } from "/activity.js";
import { openWatch } from "/watchview.js"; // Watch and try: optional practice clips, then the real task
import { videosFor } from "/videolib.js";
import { pickServices } from "/guide.js";
import { voiceBar, speak } from "/voicebar.js"; // Dictate, Command and (if the organisation allows) a live transcript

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
  const steps = liveSteps(r.prep), g = r.prep.guide, tasks = byStage([...liveTasks(steps, questions), { id: "agree", kind: "agree", title: "Agree what's next" }, { id: "felt", kind: "felt", title: "How it felt" }]);
  const mats = g?.material ?? []; // session material made on Get ready (material.js), kept with the guide for no signal
  const focusText = [r.prep.mainFocus, r.prep.choice?.risk, g?.builtFor?.risk].filter(Boolean).join(" ");
  const vids = videosFor([topicOf(focusText), ...Object.keys(FLOWS).filter((k) => FLOWS[k].words.test(focusText))]); // Watch and try clips for today's topic
  const matN = mats.length + vids.length;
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

  const pcard = personCard(r, first, { open: false }); // shown by the About tool (option A tools bar)
  app.innerHTML = `<div class="live" id="live">
    <header class="lv-top"><a class="icon-btn" href="#/prep/${esc(r.id)}" aria-label="Back to Get ready">${icon("back")}</a>
      <div class="grow lv-who"><div class="lv-name"><b>${esc(r.name)}</b></div><div class="muted lv-sub">${esc([r.prep.mainFocus, r.room].filter(Boolean).join(" · "))}</div><div class="draft-status muted" id="draft-status" role="status"></div></div>
      <span class="lv-clock" id="lv-clock"></span>
      <button type="button" class="lv-cap lv-worry" data-cap="worry">${icon("warn")}<span>Worried?</span></button>
      <details class="lv-more"><summary class="lv-more-btn" aria-label="More: Ask AI, materials, skip to the write-up">${icon("more", 22)}<span>More</span></summary><div class="lv-more-menu">
        <button type="button" class="lv-ai asst-btn" aria-label="Ask for help with this step">${SPARK}<span>Ask for help</span></button>
        ${matN ? `<button type="button" class="lv-mats" id="lv-mats" aria-haspopup="dialog" aria-label="Materials (${matN})">${icon("list", 18)}<span>Materials (${matN})</span></button>` : ""}
        <a class="lv-skip" href="#/session/${esc(r.id)}/tell">Skip to write-up</a></div></details></header>
    <div id="lv-stages"></div><nav id="lv-plan" aria-label="This visit" hidden></nav><div id="lv-game"></div><div id="lv-sign-clock" hidden></div>
    <aside id="lv-pace" aria-label="Suggested timing" hidden><strong></strong><span></span></aside>
    ${pcard}
    <div class="lv-caps" role="group" aria-label="Tools">
      <button type="button" class="lv-cap lv-tool" data-tool="lv-guide-on" aria-pressed="false">${icon("note")}<span>Guide</span></button>
      ${pcard ? `<button type="button" class="lv-cap lv-tool" data-tool="lv-about-on" aria-pressed="false">${icon("person")}<span>About ${esc(first)}</span></button>` : ""}
      <button type="button" class="lv-cap lv-quote" data-cap="quote">${MIC}<span>Their words</span></button>
      <label class="lv-cap lv-photo">${icon("camera")}<span>Photo</span><input type="file" id="lv-cam" accept="image/*" capture="environment" class="sr" data-nokeep></label>
      <button type="button" class="lv-cap lv-note" data-cap="note">${icon("note")}<span>Note</span></button>
      <button type="button" class="lv-cap" data-tool-tasks>${icon("list")}<span>All tasks</span></button>
      <button type="button" class="lv-cap asst-btn" aria-label="Open the assistant">${icon("spark")}<span>Assistant</span></button></div>
    <div id="lv-voice"></div>
    <ol class="lv-tl" id="lv-tl" aria-label="Captured so far"></ol>
    <div id="lv-body"></div><div id="gm-dock"></div>
    <dialog class="lv-sheet" id="lv-sheet" data-nokeep aria-labelledby="lv-sh"></dialog>
    <dialog class="lv-show" id="lv-show" data-nokeep aria-label="Show ${esc(first)}"></dialog>
    <dialog class="lv-sheet" id="lv-tasks" data-nokeep aria-labelledby="lv-th"></dialog></div>`;
  const root = app.querySelector("#live"), $ = (s) => root.querySelector(s), body = $("#lv-body"), sheet = $("#lv-sheet");
  // Voice (voicebar.js): commands press this screen's own controls; an action is checked by the worker before it is added.
  const ownerName = (k) => ({ tenant: first, worker: me, both: `${first} and ${me}` })[k] ?? "";
  const voice = voiceBar({ host: $("#lv-voice"), L, store: () => saved.store(), first, me, toast, live: !!ctx.liveTranscript, today: today(),
    onNext: () => { if (!L.end && L.at < tasks.length - 1) go(1); },
    onReadBack: () => { if (L.act && (L.act.flows?.length || L.act.cards?.length)) { L.act.view = "back"; return openAct(); }
      const k = tasks.findIndex((t) => t.kind === "agree"); if (k >= 0 && !L.end) jump(k);
      if (!speak(L.next.map((x) => ({ text: `${x.text}. Who: ${x.who || "not agreed yet"}.${x.due ? ` By ${dayWords(x.due)}.` : ""}` })))) toast("This browser can't read aloud. Read it out yourself."); },
    onAction: (x) => { const t = x.text.trim();
      if (L.next.some((y) => String(y.text).trim().toLowerCase() === t.toLowerCase())) return toast("That action is already on What we agreed.");
      if (L.next.length >= 3) return toast("3 next steps is the most. Remove one first.");
      L.next.push({ text: t, who: ownerName(x.owner), due: x.due ?? "", idea: "together" }); saved.store(); toast("Added to What we agreed");
      if (tasks[L.at]?.kind === "agree" && !L.end) drawTask(false); } });
  // The session layout (livegame.js): the worker's own choice, switchable here at any time without losing anything.
  const who = user()?.username ?? "";
  let layout = layoutIn(localStorage, who), design = designFor(layout);
  // The finished-session summary is always the plain screen, centred, with its own buttons on to the write-up.
  const showDesign = () => { if (design && !L.end) root.dataset.design = design; else delete root.dataset.design; };
  // Progress rail (A) and Visit list (B) share the calm screen (.lv-a in redesign/visit.css); Visit list adds the list (.lv-b). Classic is the plain screen.
  const applyLayout = () => { showDesign(); root.classList.toggle("lv-a", !design && layout !== "classic"); root.classList.toggle("lv-b", !design && layout === "list");
    root.classList.remove("gm-guide", "gm-about"); if (!design) { $("#lv-game").innerHTML = $("#gm-dock").innerHTML = ""; } };
  applyLayout();
  const layoutTabs = () => `<div class="lv-layouts seg" role="group" aria-label="Session layout">${LAYOUTS.map(([k, w]) => `<button type="button" data-layout="${k}" aria-pressed="${layout === k}">${w}</button>`).join("")}</div>`;
  ctx.draftStatus();

  // Keep the screen on while the session runs, if the browser allows it. If not, nothing else changes.
  let lock = null;
  const wake = async () => { try { lock = await navigator.wakeLock?.request("screen"); } catch { lock = null; } };
  const back = () => document.visibilityState === "visible" && document.contains(root) && wake(); // the lock goes when the tab is hidden
  wake(); document.addEventListener("visibilitychange", back);
  const pace = $("#lv-pace");
  const updatePace = () => {
    const p = !L.end && tasks[L.at]?.kind !== "safe" && visitPace(L.start, now(), r.session.signWithinMins, stageOf(tasks[L.at]));
    pace.hidden = !p;
    if (!p) return;
    pace.classList.toggle("closing", p.closingNow);
    pace.firstElementChild.textContent = p.title;
    pace.lastElementChild.textContent = p.hint;
  };
  const clock = () => { updatePace(); const el = document.getElementById("lv-clock"); if (el) { el.textContent = L.end ? `${minutes(L.start, L.end)} min, done` : `${minutes(L.start, now())} min in`; el.title = `Started ${hm(L.start)}${L.end ? `, finished ${hm(L.end)}` : ""}`; } };
  const tick = setInterval(clock, 30e3);
  const chip = document.getElementById("lv-sign-clock");
  clockChip(chip, r.session.startedAt, r.session.signWithinMins);
  // The stage bar: ticks from each stage's checklist; the 1.5-hour timer chip sits on it.
  const nextVisit = nextSessionDate((r.notes ?? []).filter((n) => !n.missed).map((n) => n.date), today());
  const stState = () => ({ focus: true, questions: true, material: mats.length ? true : null, well: L.well, next: L.next, seemed: L.seemed, felt: L.felt?.pick,
    tasks: tasks.map((t) => ({ stage: stageOf(t), s: out(t)?.s, focus: t.focus })), safe: !!out(tasks.find((t) => t.kind === "safe")), tell: L.tell, words: saved.words || L.caps.some((c) => c.k === "quote") });
  // Leaving for the write-up (Write it up, or stages 6 to 8 on the bar): carry the session's answers and taps into its boxes.
  const toWriteUp = (e) => { e?.preventDefault?.(); const risk = [r.prep.choice?.risk, g?.builtFor?.risk].find((k) => r.risks.some((x) => x.name === k)) ?? "";
    if (L.act) intoNext(L, saved, L.act, { first, me }); // the shared activity's confirmed, open actions: next steps, never marked done
    Object.assign(saved, writeUpFill(saved, { steps, live: L, first, me, risk, asks: asksLeft(tasks, L) }));
    if (L.act) Object.assign(saved, activityFill(L.act, saved, { first, me })); store(); // its confirmed facts: the same write-up boxes
    const k = e?.currentTarget?.dataset?.stage; if (k && k !== "tell") { ctx.sendDrafts?.(); location.hash = `#/session/${r.id}/${k}`; } else ctx.writeUp(); };
  const drawStages = () => {
    const cur = L.end ? "tell" : stageOf(tasks[L.at]);
    $("#lv-stages").innerHTML = stageBarHtml({ id: r.id, current: cur, state: stState() });
    const slot = $("#lv-stages [data-clock]"); if (slot && chip) { slot.append(chip); chip.hidden = false; }
    $("#lv-stages .here")?.scrollIntoView({ block: "nearest", inline: "center" });
    $("#lv-stages").querySelectorAll("[data-stage]").forEach((a) => { const k = a.dataset.stage, n = firstOf(k);
      if (n >= 0) a.onclick = (e) => { e.preventDefault(); if (L.end) { delete L.end; delete L.endOnPhone; } jump(n); };
      else if (STAGES[stageAt(k)].page === "session") a.onclick = toWriteUp; });
    if (design) drawGame(cur);
    drawPlan();
    if (!L.end && saved.stage !== cur) { saved.stage = cur; history.replaceState(null, "", stageHref(cur, r.id)); } // after Finish the address stays here until Write it up carries the answers over
    const box = body.querySelector(".st-check span"); // the stage's live counter
    if (box && !L.end) { const c = stageChecks(cur, stState()), ok = c.filter((y) => y.ok).length, done = stageDone(cur, stState());
      const was = box.parentElement.classList.contains("done");
      box.parentElement.classList.toggle("done", done);
      box.textContent = done ? stageGuide(cur, { first, focus: r.prep.mainFocus }).done : `${ok} of ${c.length} done for this stage`;
      if (done && !was && !reduced()) box.parentElement.animate([{ transform: "scale(.96)" }, { transform: "scale(1.03)" }, { transform: "scale(1)" }], { duration: 260, easing: "ease-out" }); }
  };
  // Visit list (B): every task by stage with a word for how it went (Done, Not today, They said no) and Now on the one you're on.
  // No clock times: the app keeps when a task was marked only for the captures line, not as a running order.
  const drawPlan = () => { const el = $("#lv-plan"); el.hidden = layout !== "list" || !!design || !!L.end; if (el.hidden) { el.innerHTML = ""; return; }
    el.innerHTML = `<h2>This visit</h2><p class="muted">${doneN()} of ${tasks.length} done · usually about an hour</p>${["checkin", "focus", "next", "felt"].map((k) => { const st = STAGES[stageAt(k)], mine = tasks.filter((t) => stageOf(t) === k);
      return mine.length ? `<section class="lv-pstg"><h3>${esc(st.title)} <span>about ${st.mins} min</span></h3><ul>${mine.map((t) => { const o = out(t), n = tasks.indexOf(t), here = n === L.at;
        const w = here ? "Now" : o ? (o.answered ? "Answered" : o.worry ? "Concern raised" : label(t, o.s)) : "";
        return `<li><button type="button" class="lv-pt ${here ? "now" : o?.s ?? "todo"}" data-go="${n}"${here ? ' aria-current="step"' : ""}><span class="k" aria-hidden="true">${o && !here ? small(o.s, 14) : ""}</span><span class="t">${esc(t.kind === "ask" ? `Ask: ${t.title}` : t.title)}</span><span class="w">${esc(w)}</span>${w ? "" : '<span class="sr">, not done yet</span>'}</button></li>`; }).join("")}</ul></section>` : ""; }).join("")}`;
    el.querySelectorAll("[data-go]").forEach((b) => (b.onclick = () => jump(+b.dataset.go)));
    const here = el.querySelector('[aria-current="step"]'); if (here && el.scrollHeight > el.clientHeight) here.scrollIntoView({ block: "nearest" }); };
  // The game scene and controls (livegame.js). The controls press the screen's own buttons.
  let gmPrev = null;
  const drawGame = (cur) => { const el = $("#lv-game"), dock = $("#gm-dock");
    showDesign(); root.style.setProperty("--lv-sb", `${root.offsetWidth - root.clientWidth}px`); // the bar is fixed, the panel sits inside the scroll bar
    if (L.end) { el.innerHTML = dock.innerHTML = ""; gmPrev = null; return; }
    const t = tasks[L.at], o = out(t), mins = minutes(L.start, now());
    const x = { first, at: L.at, total: tasks.length, marked: tasks.filter((y) => out(y)).length, cur, mins, visit: VISIT_MINS,
      signLeft: r.session.signWithinMins ? Math.max(0, r.session.signWithinMins - mins) : null, pace: visitPace(L.start, now(), r.session.signWithinMins, cur),
      task: { s: o && !o.answered && !o.worry ? o.s : "" }, last: L.at === tasks.length - 1, guide: root.classList.contains("gm-guide"), about: root.classList.contains("gm-about"),
      outs: ["done", "not", "no"].filter((k) => !(t.kind === "safe" && (k === "no" || o?.worry))).map((k) => [k, label(t, k)]),
      tasks: tasks.map((y, i) => ({ i, stage: stageOf(y), s: out(y)?.s ?? "", title: y.kind === "ask" ? `Ask: ${y.title}` : y.title })),
      stages: ["checkin", "focus", "next", "felt"].map((k) => { const mine = tasks.filter((y) => stageOf(y) === k);
        return { key: k, title: STAGES[stageAt(k)].title, n: mine.length, marked: mine.filter((y) => out(y)).length, done: stageDone(k, stState()), first: firstOf(k), end: tasks.indexOf(mine.at(-1)) + 1 }; }) };
    el.innerHTML = sceneHtml(design, x); dock.innerHTML = dockHtml(design, x); mount(design, el, x, gmPrev, reduced()); gmPrev = x;
    const each = (q, f) => [el, dock].forEach((c) => c.querySelectorAll(q).forEach(f));
    each("[data-gm-click]", (b) => (b.onclick = () => root.querySelector(b.dataset.gmClick)?.click()));
    each("[data-gm-toggle]", (b) => (b.onclick = () => { b.setAttribute("aria-pressed", String(root.classList.toggle(b.dataset.gmToggle))); }));
    each("[data-gm-go]", (b) => { const go1 = () => jump(+b.dataset.gmGo); b.onclick = go1; b.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go1(); } }; });
    each("[data-gm-out]", (b) => (b.onclick = () => mark(b.dataset.gmOut)));
    dock.querySelector("[data-gm-back]").onclick = () => go(-1);
    dock.querySelector("[data-gm-next]").onclick = () => (L.at === tasks.length - 1 ? tryFinish() : go(1));
    if (design === "cards") wireHand(dock, (k) => mark(k)); };
  addEventListener("hashchange", () => { lock?.release?.().catch(() => {}); document.removeEventListener("visibilitychange", back); clearInterval(tick); }, { once: true });

  // The small timeline at the top: every tap and capture with its time, latest last.
  const drawTl = () => {
    const items = [...tasks.map((t) => [t, t.kind === "step" ? L.out[t.i] : L.more[t.id]]).filter(([, o]) => o?.at).map(([t, o]) => ({ at: o.at, text: `${label(t, o.s)}: ${t.title}`, k: o.s })),
      ...L.caps.map((c) => ({ at: c.at, text: c.k === "quote" ? `“${c.text}”` : `${CAP[c.k]}: ${c.text}`, k: c.k }))].sort((a, b) => (a.at < b.at ? -1 : 1));
    $("#lv-tl").innerHTML = items.length ? items.map((x) => `<li class="lv-ev ${x.k}">${OUT_ICON[x.k] ? OUT_ICON[x.k].replace(/width="22" height="22"/, 'width="14" height="14"') : ""}<time>${hm(x.at)}</time> ${esc(x.text.length > 60 ? `${x.text.slice(0, 60)}…` : x.text)}</li>`).join("") : `<li class="muted">Taps and captures show here with the time.</li>`;
    $("#lv-tl").scrollLeft = 1e6;
    clock();
  };

  // ---------- One task per screen ----------
  // The check-in (the first task) always asks one strengths question; the answer is kept word for word (L.well).
  const wellQ = strengthsQ((r.notes ?? []).length > 0);
  const wellBox = () => `<div class="lv-key lv-well"><div class="lv-lbl">Ask: what's going well</div><p class="lv-say">“${esc(wellQ)}”</p></div>
        <label class="label" for="lv-well">${esc(first)}'s answer, in their words</label>
        <div class="lv-in"><textarea id="lv-well" rows="2" placeholder="Exactly as ${esc(first)} says it">${esc(L.well ?? "")}</textarea>${micBtn("lv-well", "Say what they said")}</div>
        <div class="muted">It goes in the note under What changed, word for word.</div>`;
  const svcOf = (x) => (x.serviceId && g?.services?.find((v) => v.id === x.serviceId)) || null;
  const area = areaOf([r.prep.choice?.risk, g?.builtFor?.risk].find(Boolean) ?? "", r.prep.mainFocus);
  const fold = (title, inner, open = false) => inner ? `<details class="lv-fold" name="lv-fold"${open ? " open" : ""}><summary>${title}</summary><div>${inner}</div></details>` : "";
  const bullets = (a) => (a?.length ? `<ul>${a.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : "");
  const ASK = SVG('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>', 26);
  const out = (t) => taskOut(t, L, saved), doneN = () => tasks.filter((t) => out(t)?.s === "done").length;
  const label = (t, k) => (t.kind === "safe" && k === "done" ? "No worries" : OUTCOME[k]);
  const small = (k, n = 18) => OUT_ICON[k].replace(/width="22" height="22"/, `width="${n}" height="${n}"`);
  const resPill = (t, o) => (o ? `<div class="lv-res ${o.s}">${small(o.s)} ${o.answered ? "Answered" : o.worry ? "Concern raised" : o.how ? resultLabel(o) : label(t, o.s)}${o.at ? ` at ${hm(o.at)}` : ""}${o.why || o.what ? `: ${esc(o.why || o.what)}` : ""}</div>` : "");
  const head = (t, ico, h) => `<div class="lv-head"><span class="lv-ico">${ico}</span><div class="grow"><div class="lv-n" aria-live="polite">${inStage(t)}${t.focus ? " · Today's focus" : t.kind === "ask" ? " · Question" : ""}</div><h1 id="lv-h" tabindex="-1">${h}</h1></div></div>`;
  // Each stage: what to do now (with Show me how), why it matters, something to say, numbered prompts, a tip, its checklist.
  const stageHead = (t) => {
    const k = stageOf(t), st = STAGES[stageAt(k)], firstTask = firstOf(k) === tasks.indexOf(t), x = steps[t.i];
    const gd = stageGuide(k, { first, focus: r.prep.mainFocus, say: x?.say || "", lastAsk: tasks.find((y) => y.kind === "ask")?.title ?? "", hadVisit: (r.notes ?? []).length > 0, me });
    const c = stageChecks(k, stState()), ok = c.filter((y) => y.ok).length, done = stageDone(k, stState());
    return `<div class="st-head" data-st="${k}"><div class="st-top"><span class="st-n">Stage ${stageAt(k) + 1} of 8 · ${st.group}</span><h2 class="st-title">${esc(st.title)}</h2></div>
      <div class="st-todo"><span><b>What to do now:</b> ${esc(gd.todo)}</span><button type="button" class="btn ghost sm st-demo" data-demo="${k}">${icon("chevron", 16)} Show me how</button></div>
      <div class="st-why">Why it matters: ${esc(gd.why)}</div>
      ${firstTask ? `${gd.say ? `<div class="st-say"><div class="lv-lbl">Say something like…</div><p class="lv-say">“${esc(gd.say)}”</p></div>` : ""}
        <ol class="st-prompts">${gd.prompts.map((p) => `<li>${esc(p)}</li>`).join("")}</ol>
        <div class="st-tip"><b>Tip:</b> ${esc(gd.tips[0])}${gd.tips.length > 1 ? `<details><summary>More tips</summary><ul>${gd.tips.slice(1).map((y) => `<li>${esc(y)}</li>`).join("")}</ul></details>` : ""}</div>` : ""}
      <div class="st-check${done ? " done" : ""}"><span>${done ? esc(gd.done) : `${ok} of ${c.length} done for this stage`}</span>${k === "checkin" && !done ? `<button type="button" class="btn ghost sm" data-skip-stage>Skip for now</button>` : ""}</div></div>`;
  };
  const cardHtml = (t) => {
    const o = out(t);
    if (t.kind === "agree") {
      const pend = L.agree ?? {}, chips = (kind, list) => list.map(([l, v]) => `<button type="button" class="chip" data-ag="${kind}" data-v="${esc(v)}" aria-pressed="${pend[kind] === v}">${esc(l)}</button>`).join("");
      return `${head(t, icon("flag", 26), "Agree what's next")}${resPill(t, o)}
        <div class="lv-key"><div class="lv-lbl">Ask</div><p class="lv-say">What would you like to do before we next meet, ${esc(first)}?</p></div>
        ${workerLed(r.notes) ? `<div class="lv-nudge" role="note">${icon("info", 18)} <span>Could ${esc(first)} take this one? It builds their confidence.</span></div>` : ""}
        ${L.next.length ? `<ol class="ag-list">${L.next.map((x, n) => `<li><b>${esc(x.text)}</b><span class="muted">${esc(x.who || "who?")} · ${esc(x.due ? dayWords(x.due) : "when?")} · ${esc(x.idea === "theirs" ? `${first}'s idea` : IDEAS[x.idea] ?? "")}${x.size ? ` · ${esc(SIZES[x.size] ?? "")}` : ""}</span><button type="button" class="btn ghost sm" data-ag-del="${n}" aria-label="Remove next step ${n + 1}">Remove</button></li>`).join("")}</ol>` : ""}
        ${L.next.length < 3 ? `<label class="label" for="ag-text">What will happen?</label><div class="lv-in"><textarea id="ag-text" rows="2" placeholder="e.g. Post the form to the council and keep the receipt">${esc(pend.text ?? "")}</textarea>${micBtn("ag-text", "Say the next step")}</div>
        <div class="label" id="ag-who-l">Who does it?</div><div class="chips tap" role="group" aria-labelledby="ag-who-l">${chips("who", CHIPS.who(first, me))}</div>
        <div class="label" id="ag-due-l">By when?</div><div class="chips tap" role="group" aria-labelledby="ag-due-l">${chips("due", CHIPS.when.map(([l, d]) => [l, whenChip(d, today(), nextVisit)]).filter(([, v]) => v))}</div>
        <div class="label" id="ag-idea-l">Whose idea?</div><div class="chips tap" role="group" aria-labelledby="ag-idea-l">${chips("idea", Object.entries(IDEAS).map(([k2, w]) => [k2 === "theirs" ? `${first}'s idea` : w, k2]))}</div>
        <div class="label" id="ag-size-l">How big a step? <span class="muted">(optional)</span></div><div class="chips tap" role="group" aria-labelledby="ag-size-l">${chips("size", Object.entries(SIZES).map(([k2, w]) => [w, k2]))}</div>
        <button type="button" class="btn" id="ag-add">Add this step</button><div class="muted" role="status" id="ag-msg"></div>` : `<div class="muted">That's 3: enough for one visit.</div>`}`;
    }
    if (t.kind === "felt") return `${head(t, icon("heart", 26), `How did today feel for ${esc(first)}?`)}${resPill(t, o)}
        <div class="lv-key"><div class="lv-lbl">Ask</div><p class="lv-say">“How did today feel for you?”</p></div>
        <div class="lv-faces lv-faces5" role="group" aria-label="How today felt, 1 to 5">${Object.entries(FELT).map(([k, w], n) => `<button type="button" class="lv-face" data-felt="${k}" aria-pressed="${L.felt?.pick === k}"><span aria-hidden="true">${FACE[k]}</span><span>${n + 1} · ${w}</span></button>`).join("")}</div>
        <label class="label" for="lv-feltw">In ${esc(first)}'s own words <span class="muted">(optional)</span></label>
        <div class="lv-in"><textarea id="lv-feltw" rows="2" placeholder="e.g. Better than I thought it would be">${esc(L.felt?.words ?? "")}</textarea>${micBtn("lv-feltw", "Say what they said")}</div>
        <div class="label" id="seem-l">How did ${esc(first)} seem? <span class="muted">(your view: tap all that fit)</span></div>
        <div class="chips tap" role="group" aria-labelledby="seem-l">${PRESENTED.map((p) => `<button type="button" class="chip" data-seem="${esc(p)}" aria-pressed="${L.seemed.includes(p)}">${esc(p)}</button>`).join("")}</div>
        <div class="muted">Their view and yours go side by side in the note.</div>`;
    if (t.kind === "ask") {
      const has = String(saved[t.id] ?? "").trim();
      return `${head(t, ASK, `Ask ${esc(first)}`)}${resPill(t, o)}
        <div class="lv-key"><div class="lv-lbl">Ask</div><p class="lv-say">${esc(t.title)}</p></div>
        <label class="label" for="${t.id}">${esc(first)}'s answer</label>
        <div class="lv-in"><textarea id="${t.id}" rows="3" placeholder="Their answer. Put their exact words in quotes.">${esc(saved[t.id] ?? "")}</textarea>${micBtn(t.id, "Say their answer")}</div>
        <div class="muted">${has ? "Already answered, here or on Get ready. Add to it if you need to." : `Type what ${esc(first)} said. The AI never writes their answers.`}</div>
        ${ctx.more?.length && t === tasks.filter((x) => x.kind === "ask").at(-1) ? fold("More questions (optional)", `${bullets(ctx.more.map((q) => q.text))}<p class="muted">Only if there's time. They are not tasks.</p>`) : ""}`;
    }
    if (t.kind === "safe") return `${head(t, icon("shield", 26), "Any safeguarding worries today?")}${resPill(t, o)}
        <div class="lv-key"><div class="lv-lbl">Ask yourself</div><p class="lv-say">Did anything today worry you about ${esc(first)}'s safety, or anyone else's?</p></div>
        ${fold("When to raise a concern", bullets(SAFETY))}
        <button type="button" class="btn lv-raise" id="lv-sg-raise">${icon("warn", 20)} Yes, I'm worried: raise a concern</button>
        <div class="muted">In an emergency call <a href="tel:999"><b>999</b></a>.</div>`;
    const x = steps[t.i], svc = svcOf(x), key = x.say || x.do || x.show || "", extra = x.say && x.do ? x.do : "";
    return `${head(t, areaIcon(area.icon, 26), esc(x.title))}${resPill(t, o)}
        ${key ? `<div class="lv-key"><div class="lv-lbl">What to say</div><p class="lv-say">${esc(key)}</p>${extra ? `<p class="lv-do">${esc(extra)}</p>` : ""}</div>` : ""}
        ${t.focus ? `<div class="lv-whodoes"><p><b>Who does what today?</b> What will ${esc(first)} do, and what will you do?</p>
          <label class="label" for="rdid">What ${esc(first)} did themselves <span class="muted">(optional)</span></label><div class="lv-in"><textarea id="rdid" rows="2" placeholder="e.g. Made the call and gave their reference number">${esc(saved.rdid ?? "")}</textarea>${micBtn("rdid", "Say what they did")}</div></div>` : ""}
        ${x.link === "plan" ? `<a class="btn ghost lv-plan-link" href="#/residents/${esc(r.id)}/plan">${icon("map", 20)} Open the plan and risks</a>` : ""}
        ${actHere(t) ? `<div id="lv-act" data-nokeep>${staffHtml(L.act, { first, me })}</div>` : ""}
        ${actHere(t) && vids.length ? `<button type="button" class="btn ghost lv-watch-btn" id="lv-watch" aria-haspopup="dialog">▶ Watch and try <span class="muted">(optional, then do it for real)</span></button>` : ""}
        ${x.show || x.showOther ? `<button type="button" class="btn ghost lv-show-btn" id="lv-show-btn">${EYE} Show ${esc(first)}</button>` : ""}
        ${mats.filter((m) => m.step === t.i).map((m) => `<button type="button" class="btn lv-mat-btn" data-mat="${esc(m.id)}">${icon("list", 20)} <span>Material: ${esc(m.name)}</span></button>`).join("")}
        ${L.proof?.[t.i] ? `<div class="lv-res done">${small("done")} Proof saved: ${esc(L.proof[t.i])}</div>` : ""}
        ${fold("Do together", x.together?.length ? `<ul class="lv-tog">${x.together.map((y, k) => `<li><button type="button" class="lv-tog-b" data-tog="${k}" aria-pressed="${!!L.tog?.[t.i]?.[k]}"><span class="lv-box" aria-hidden="true">${L.tog?.[t.i]?.[k] ? "✓" : ""}</span><span>${esc(y)}</span></button></li>`).join("")}</ul><div class="muted lv-tog-n" aria-live="polite">${(L.tog?.[t.i] ?? []).filter(Boolean).length} of ${x.together.length} done together</div>` : "", true)}
        ${fold("What to expect", x.expect ? `<p>${esc(x.expect)}</p>` : "")}
        ${fold(`If ${esc(first)} says no or isn't ready`, x.ifNo ? `<p>${esc(x.ifNo)}</p>` : "")}
        ${fold("Tips", bullets(x.tips))}
        ${svc ? `<div class="lv-svc svc">${serviceBody(svc, today())}</div>` : ""}
        ${x.why || x.from?.length ? `<details class="lv-why"><summary>Why this step</summary><div>${esc(x.why)}${x.from?.length ? ` <span class="muted">${x.from.map(esc).join(" · ")}</span>` : ""}</div></details>` : ""}`;
  };
  const drawTask = (focus = true, dir = 0) => {
    const i = L.at, t = tasks[i], o = out(t), last = i === tasks.length - 1, n = doneN();
    body.innerHTML = `<section class="lv-step" id="lv-step" aria-labelledby="lv-h">
      <div class="lv-prog"><button type="button" class="lv-count" id="lv-list-btn" aria-haspopup="dialog" aria-label="All tasks: ${n} of ${tasks.length} done">${icon("list", 16)} All tasks</button>
        <div class="lv-track" role="progressbar" aria-label="Tasks done" aria-valuemin="0" aria-valuemax="${tasks.length}" aria-valuenow="${n}"><i style="width:${Math.round((100 * n) / tasks.length)}%"></i></div></div>
      <div class="lv-dots" aria-hidden="true">${ofStage(t).map((x) => `<span class="${[x === t ? "on" : "", out(x)?.s ?? ""].join(" ")}"></span>`).join("")}</div>
      ${layoutTabs()}
      ${i === 0 && t.kind !== "safe" ? `<button type="button" class="btn ghost lv-show-btn" id="lv-share-well">${EYE} Share check-in screen</button>` : ""}
      ${stageHead(t)}
      <article class="lv-card lv-${t.kind}${dir ? ` lv-in-${dir > 0 ? "next" : "back"}` : ""}" style="--acc:var(--c-${t.kind === "ask" ? "violet" : t.kind === "safe" ? "indigo" : area.accent});--acc-soft:var(--c-${t.kind === "ask" ? "violet" : t.kind === "safe" ? "indigo" : area.accent}-soft);--acc-ink:var(--c-${t.kind === "ask" ? "violet" : t.kind === "safe" ? "indigo" : area.accent}-ink)">
        ${cardHtml(t)}
        ${i === 0 && t.kind !== "safe" ? wellBox() : ""}
      </article>
      <div class="lv-no card" id="lv-no" data-nokeep hidden><label for="lv-why" id="lv-why-l"></label>
        <div class="row lv-in"><input id="lv-why" maxlength="200" placeholder="One line, or tap the microphone">${micBtn("lv-why", "Say the reason")}</div>
        <div id="lv-why-msg" class="muted" role="alert"></div>
        <div class="row"><button type="button" class="btn" id="lv-no-save">Save</button><button type="button" class="btn ghost" id="lv-no-skip">No reason</button></div></div>
    </section>
    <div class="lv-bar" role="group" aria-label="This task">
      ${t.kind === "step" ? `<div class="lv-row lv-six" role="group" aria-label="How did this step go?">${Object.entries(STEP_RESULTS).map(([h, [k, l]]) => `<button type="button" class="btn lv-out ${k}" data-out="${k}" data-how="${h}" aria-pressed="${o?.how === h}">${OUT_ICON[k]}<span>${l}</span></button>`).join("")}</div>`
        : `<div class="lv-row">${["done", "not", "no"].filter((k) => !(t.kind === "safe" && (k === "no" || o?.worry))).map((k) => `<button type="button" class="btn lv-out ${k}" data-out="${k}" aria-pressed="${!!o && !o.answered && !o.worry && o.s === k}">${OUT_ICON[k]}<span>${label(t, k)}</span></button>`).join("")}</div>`}
      <div class="lv-row"><button type="button" class="btn ghost" id="lv-back"${i ? "" : " disabled"}>${icon("back", 18)} Back</button>
        <button type="button" class="btn ${last ? "" : "ghost"}" id="lv-next">${last ? "Finish session" : `Next ${icon("chevron", 18)}`}</button></div></div>
    ${last ? "" : `<div class="lv-nextup"><span class="lv-lbl">Next</span><b>${esc(tasks[i + 1].kind === "ask" ? `Ask: ${tasks[i + 1].title}` : tasks[i + 1].title)}</b><span class="muted">${inStage(tasks[i + 1])}</span></div>`}`;
    root.classList.remove("lv-done-view");
    drawTl();
    if (focus) $("#lv-h").focus({ preventScroll: true });
    body.querySelectorAll("[data-out]").forEach((b) => (b.onclick = () => mark(b.dataset.out, b.dataset.how)));
    $("#lv-back").onclick = () => go(-1);
    $("#lv-next").onclick = () => (last ? tryFinish() : go(1));
    $("#lv-list-btn").onclick = showTasks;
    $("#lv-no-save").onclick = () => { const why = $("#lv-why").value.trim(), k = $("#lv-no").dataset.k;
      if (!outcomeOk(t, k, why)) { $("#lv-why-msg").textContent = k === "done" ? "Say what happened in a few words first." : "Say why in a few words: this one can't be left without a reason."; return $("#lv-why").focus(); }
      setOut(k, why, $("#lv-no").dataset.how); };
    $("#lv-no-skip").onclick = () => setOut($("#lv-no").dataset.k, "", $("#lv-no").dataset.how);
    $("#lv-sg-raise")?.addEventListener("click", () => SHEETS.worry());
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
    body.querySelectorAll("[data-layout]").forEach((b) => (b.onclick = () => { layout = b.dataset.layout; setLayout(localStorage, who, layout); design = designFor(layout); gmPrev = null;
      applyLayout(); drawTask(false); body.querySelector(`[data-layout="${layout}"]`)?.focus(); toast(`Layout: ${b.textContent}. Nothing is lost.`); }));
    if (design === "cards") { swipe(body.querySelector(".lv-card"), go); if (!reduced()) tilt(body.querySelector(".lv-card")); }
    body.querySelectorAll("[data-mat]").forEach((b) => (b.onclick = () => openMat(b.dataset.mat)));
  };
  // The shared activity (activityview.js): its screen, and the worker's own part on this screen. Services only from the directory.
  let dirSvcs = null;
  const actHere = (t) => t.kind === "step" && (t.focus || stageOf(t) === "focus"); // on today's focus, whichever step the guide made it
  const openAct = async (flow) => {
    if (!dirSvcs) { try { dirSvcs = pickServices((await api("/api/services")).services ?? [], "drugs", "Birmingham", 5); } catch { dirSvcs = []; } } // no signal: the guide's own picks
    const services = [...(g?.services ?? []).filter((s) => !s.topics || s.topics.includes("drugs")), ...dirSvcs].filter((s, i, all) => all.findIndex((x) => x.id === s.id) === i);
    voice.dock(openActivity(root, { L, saved, first, me, r, toast, services, flow, onClose: () => { voice.dock(null); if (!L.end) { drawTask(false); $("[data-act-open]")?.focus(); } } })); };
  // Watch and try (watchview.js): after the clip, the matching real task on the shared activity screen (or its sheet).
  const watch = (id) => openWatch(root, { L, saved, first, list: vids, id, toast,
    onReal: (v) => { const m = mats.find((x) => x.kind === v.then.material); if (FLOWS[v.then.flow]) openAct(v.then.flow); else if (m) openMat(m.id); },
    onClose: () => { if (!L.end && !root.querySelector("dialog[open]")) { drawTask(false); $("#lv-watch")?.focus(); } } });
  const wireAct = () => { const box = $("#lv-act"); if (!box) return;
    const redraw = () => { const id = document.activeElement?.id; drawTask(false); if (id) document.getElementById(id)?.focus(); };
    wireStaff(box, { L, saved, first, me, toast, redraw, open: () => openAct() });
    $("#lv-watch")?.addEventListener("click", () => watch()); };
  // Tap before type: chips write the same words typing would, saved with the session.
  const buzz = () => !reduced() && navigator.vibrate?.(12);
  const wireTaps = (t) => {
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
    body.querySelectorAll("[data-ag]").forEach((b) => (b.onclick = () => { const k = b.dataset.ag; L.agree[k] = L.agree[k] === b.dataset.v ? "" : b.dataset.v; store(); buzz();
      body.querySelectorAll(`[data-ag="${k}"]`).forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.v === L.agree[k]))); }));
    $("#ag-text")?.addEventListener("input", (e) => { L.agree.text = e.target.value; store(); });
    $("#ag-add")?.addEventListener("click", () => { const a = L.agree;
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
      onFilled: () => { if (!root.classList.contains("lv-done-view")) drawTask(false); } }).addEventListener("close", () => body.querySelector(`[data-mat="${CSS.escape(id)}"]`)?.focus()); };
  $("#lv-mats")?.addEventListener("click", () => {
    listDlg.innerHTML = `<div class="stack lv-sheet-in"><div class="row between"><h2 id="lv-th">Materials (${mats.length})</h2><button type="button" class="icon-btn" data-x aria-label="Close">${icon("close")}</button></div>
      <div class="muted">Clips and sheets to use with ${esc(first)} today. Tap one to open it.</div>
      ${vids.length ? `<h3>Watch and try</h3><ul class="lv-list lv-tasklist">${vids.map((v) => `<li class="none"><button type="button" data-open-vid="${esc(v.id)}"><span class="lv-tick">▶</span><span><b>${esc(v.title)}</b><span class="muted lv-st">About ${v.minutes} min, then: ${esc(v.then.label)}${v.private ? " · private" : ""}</span></span></button></li>`).join("")}</ul>${mats.length ? "<h3>Sheets</h3>" : ""}` : ""}
      <ul class="lv-list lv-tasklist">${mats.map((m) => `<li class="${L.proof?.[m.step] ? "done" : "none"}"><button type="button" data-open-mat="${esc(m.id)}"><span class="lv-tick">${L.proof?.[m.step] ? small("done") : icon("list", 18)}</span><span><b>${esc(m.name)}</b><span class="muted lv-st">For: ${esc(steps[m.step]?.title ?? "today")}${L.proof?.[m.step] ? " · filled-in copy saved" : ""}</span></span></button></li>`).join("")}</ul></div>`;
    listDlg.showModal(); listDlg.querySelector("[data-open-vid], [data-open-mat]")?.focus();
  });
  // The checklist: every task and how it stands; tap one to go to it.
  const listDlg = $("#lv-tasks");
  listDlg.addEventListener("click", (e) => { if (e.target.closest("[data-x]") || e.target === listDlg) listDlg.close(); const b = e.target.closest("[data-go]"); if (b) { listDlg.close(); jump(+b.dataset.go); }
    const mb = e.target.closest("[data-open-mat]"); if (mb) { listDlg.close(); openMat(mb.dataset.openMat); }
    const vb = e.target.closest("[data-open-vid]"); if (vb) { listDlg.close(); watch(vb.dataset.openVid); } });
  const taskRows = (list, tap = true) => `<ul class="lv-list lv-tasklist">${list.map((t) => { const o = out(t), k = tasks.indexOf(t);
    return `<li class="${o?.s ?? "none"}${tap && k === L.at ? " here" : ""}"><${tap ? `button type="button" data-go="${k}"` : "div"}><span class="lv-tick">${o ? small(o.s) : ""}</span><span><b>${esc(t.title)}</b>${t.required ? ' <span class="pill soft">needed</span>' : ""}<span class="muted lv-st">${o ? (o.answered ? "Answered" : o.worry ? "Concern raised" : `${label(t, o.s)}${o.why || o.what ? `: ${esc(o.why || o.what)}` : ""}`) : "Not done yet"}</span></span></${tap ? "button" : "div"}></li>`; }).join("")}</ul>`;
  const showTasks = () => {
    listDlg.innerHTML = `<div class="stack lv-sheet-in"><div class="row between"><h2 id="lv-th">${doneN()} of ${tasks.length} done</h2><button type="button" class="icon-btn" data-x aria-label="Close">${icon("close")}</button></div>
      <div class="muted">Tap a task to go to it.</div>${taskRows(tasks)}</div>`;
    listDlg.showModal(); listDlg.querySelector("[data-x]").focus();
  };
  // Next/Back land on the new task card (or the stage's "What to do now" when the stage changes), not the top of the page.
  const jump = (n) => { if (tasks[L.at]?.kind === "agree" && keepTypedStep(L)) toast("Your next step is saved");
    const d = n - L.at, was = taskStage(tasks[L.at], tasks), newStage = taskStage(tasks[n], tasks) !== was; L.at = n; store(); drawTask(true, reduced() ? 0 : Math.sign(d));
    if (design && newStage && d > 0) { const k2 = taskStage(tasks[n], tasks); stageMoment(design, root, STAGES[stageAt(was)].title, STAGES[stageAt(k2)].title, ["checkin", "focus", "next", "felt"].indexOf(k2) + 1, reduced()); }
    const to = (newStage && $(".st-head")) || $("#lv-step"); root.scrollTop = to ? Math.max(0, root.scrollTop + to.getBoundingClientRect().top - root.getBoundingClientRect().top - 8) : 0; if (design) root.scrollTop = 0; };
  // What the assistant knows about the screen (pagectx.js): this task, how many are done, and their language.
  app.pageState = () => { const t = tasks[L.at], x = t.kind === "step" ? steps[t.i] : null;
    return { guide: { next: { title: t.kind === "ask" ? `Ask ${first}: ${t.title}` : t.title, say: x ? x.say || x.do || x.show : t.kind === "safe" ? "Any safeguarding worries today?" : t.title }, n: L.at, done: doneN(), total: tasks.length }, language: g?.language ?? "" }; };
  const go = (d) => {
    const n = L.at + d;
    if (n < 0 || n >= tasks.length) return;
    jump(n);
  };
  // Done on a guide step also ticks it (gdtick), so "What we did" and the guide agree.
  const setOut = (k, why = "", how = "") => {
    const t = tasks[L.at], o = { s: k, ...(how && { how }), at: now(), ...(why && (k === "done" ? { what: why } : { why })) }; // done: what happened (today's focus)
    if (t.kind === "step") {
      L.out[t.i] = o;
      if (g) saved.gdtick = [...new Set([...(saved.gdtick ?? []).map(String).filter((x) => x !== String(t.i)), ...(k === "done" ? [String(t.i)] : [])])];
    } else L.more[t.id] = o;
    if (t.kind === "safe" && k === "done" && !saved.sg) saved.sg = "none"; // the write-up's safeguarding question, pre-filled: the worker still checks it
    store();
    toast(how ? `${STEP_RESULTS[how][1]}: ${t.title}` : k === "done" ? `Nice, that's done: ${t.title}` : k === "no" ? `That's their choice. Noted: ${t.title}` : `OK, not today: ${t.title}`);
    const next = () => (L.at < tasks.length - 1 ? go(1) : drawTask());
    if (reduced()) return next();
    if (design) { drawStages(); return setTimeout(next, doneMoment(design, body.querySelector(".lv-card"), k, root, reduced())); }
    // Done: the card pops with a tick and its dot fills; Not today and They said no fade gently. Then the next card slides in.
    const card = body.querySelector(".lv-card"), dot = body.querySelectorAll(".lv-dots span")[ofStage(t).indexOf(t)];
    dot?.classList.add(k);
    dot?.animate([{ transform: "scale(1)" }, { transform: "scale(1.6)" }, { transform: "scale(1)" }], { duration: 220, easing: "ease-out" });
    if (k === "done") { const t2 = Object.assign(document.createElement("span"), { className: "tick-pop lv-pop", textContent: "✓" }); card?.append(t2);
      t2.animate([{ transform: "scale(.4)", opacity: 0 }, { transform: "scale(1.2)", opacity: 1 }, { transform: "scale(1)", opacity: 1 }], { duration: 240, easing: "ease-out", fill: "forwards" }); }
    else card?.animate([{ opacity: 1 }, { opacity: 0.45 }], { duration: 200, fill: "forwards" });
    setTimeout(next, 260);
  };
  const mark = (k, how = "") => {
    const t = tasks[L.at], o = t.kind === "step" ? L.out[t.i] : L.more[t.id];
    if (t.kind === "agree" && k === "done") keepTypedStep(L); // the big Done saves what was typed, as Add this step does
    if (o?.s === k && (o.how ?? "") === how) { // tapped again: undo
      if (t.kind === "step") { delete L.out[t.i]; if (g) saved.gdtick = (saved.gdtick ?? []).map(String).filter((x) => x !== String(t.i)); }
      else delete L.more[t.id];
      store(); return drawTask();
    }
    if (t.kind === "ask" && k === "done" && !$(`#${t.id}`).value.trim()) { toast(`Write or say ${first}'s answer first, or tap Not today.`); return $(`#${t.id}`).focus(); }
    if ((k === "done" && !t.focus) || (k === "not" && !t.required) || how === "declined") return setOut(k, "", how);
    const p = $("#lv-no"); p.dataset.k = k; p.dataset.how = how; p.hidden = false;
    $("#lv-why-l").textContent = k === "done" ? FOCUS_ASK : k === "no" ? `Why did ${first} say no? (optional)` : `Why not today? (needed: ${t.focus ? "today's focus" : "the safeguarding check"} can't be left blank)`;
    $("#lv-why").placeholder = k === "done" ? "A few words, or tap the microphone" : "One line, or tap the microphone";
    $("#lv-no-skip").hidden = !outcomeOk(t, k, ""); $("#lv-why-msg").textContent = "";
    p.scrollIntoView({ block: "center" }); $("#lv-why").focus({ preventScroll: true });
  };
  // Finish: a friendly check first if anything has no outcome. Never stuck: Not today is always allowed, with a
  // reason where one is needed (safeguarding and today's focus).
  const tryFinish = () => {
    if (tasks[L.at]?.kind === "agree" && keepTypedStep(L)) store();
    const left = undone(tasks, L, saved);
    if (!left.length) return finish();
    listDlg.innerHTML = `<form class="stack lv-sheet-in" id="lv-left"><div class="row between"><h2 id="lv-th">${left.length} thing${left.length > 1 ? "s" : ""} not done yet</h2><button type="button" class="icon-btn" data-x aria-label="Close">${icon("close")}</button></div>
      <div class="muted">Go back to them, or mark them Not today.</div>${taskRows(left)}
      ${left.filter((t) => t.required).map((t) => `<label for="lv-r-${t.id}">Why not today: ${esc(t.title)}? <span class="muted">(needed)</span></label><input id="lv-r-${t.id}" maxlength="200">`).join("")}
      ${left.some((t) => !t.required) ? `<label for="lv-r-all">Reason for the others <span class="muted">(optional)</span></label><input id="lv-r-all" maxlength="200">` : ""}
      <div id="lv-left-msg" role="alert"></div>
      <div class="lv-row"><button type="button" class="btn ghost" data-x>Go back</button><button class="btn" id="lv-left-ok">Mark them Not today and finish</button></div></form>`;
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
  body.addEventListener("touchstart", (e) => { if (e.target.closest("textarea,input,details")) return (sx = null); sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  body.addEventListener("touchend", (e) => {
    if (sx == null || root.classList.contains("lv-done-view")) return;
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(dy)) go(dx < 0 ? 1 : -1);
    sx = null;
  }, { passive: true });

  const wireMics = (el) => wireMicsIn(el, toast);

  // ---------- Quick captures ----------
  const capture = (k, text, extra = {}) => { L.caps.push({ k, text, at: now(), step: L.at, ...extra }); store(); drawTl(); };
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
  sheet.addEventListener("click", (e) => { if (e.target.closest("[data-x]") || e.target === sheet) sheet.close(); });
  const SHEETS = {
    quote: () => openSheet(`<div class="row between"><h2 id="lv-sh">${esc(first)}'s words</h2>${close}</div>
      <div class="muted">Exactly as ${esc(first)} said it. It goes in the note word for word, in quotes.</div>
      <div class="lv-in"><label class="sr" for="lv-q">Their words</label><textarea id="lv-q" rows="3" class="big"></textarea>${SR ? `<button type="button" class="icon-btn lv-mic" data-mic="lv-q" aria-pressed="false" aria-label="Listen and write their words">${MIC}</button>` : ""}</div>
      ${SR ? `<div class="muted">Tap the microphone, then let ${esc(first)} speak. Check the words before you save.</div>` : `<div class="muted">Type it, or tap the microphone on your keyboard.</div>`}
      <button class="btn big-btn" value="ok">Save their words</button>`, (f) => (f.onsubmit = (e) => {
        const box = f.querySelector("#lv-q"), { quote, note } = splitQuote(box.dataset.said, box.value);
        if (!quote && !note) { e.preventDefault(); return; }
        if (quote) capture("quote", quote);
        if (note) capture("note", `${quote ? "AI version of their words" : "AI wrote"}: ${note}`);
        toast(quote ? (note ? "Their exact words saved, and the AI version as a note" : "Their words saved") : "No words typed by you or them, so it is saved as a note, not a quote");
      })),
    note: () => openSheet(`<div class="row between"><h2 id="lv-sh">A note for you</h2>${close}</div>
      <label for="lv-nt">One short line, to help you write it up</label><input id="lv-nt" maxlength="200">
      <button class="btn big-btn" value="ok">Save note</button>`, (f) => (f.onsubmit = (e) => { const t = f.querySelector("#lv-nt").value.trim(); if (!t) { e.preventDefault(); return; } capture("note", t); toast("Note saved"); })),
    // The safeguarding concern flow (the same as the quick tools): straight to the manager, kept as an open safeguarding flag.
    worry: () => openSheet(`<div class="row between"><h2 id="lv-sh">Safeguarding concern: ${esc(first)}</h2>${close}</div>
      <div class="alert">If someone is in danger now, call <a href="tel:999"><b>999</b></a>. Then follow the safeguarding procedure and tell your manager or on-call${ctx.onCall ? `: <a href="${esc(tel(ctx.onCall))}"><b>${esc(ctx.onCall)}</b></a>` : ""}.</div>
      <details><summary>When to raise a concern</summary><ul class="brief">${SAFETY.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></details>
      <label for="lv-sg">What is the concern? Say what you saw or heard.</label><textarea id="lv-sg" rows="4" required></textarea>
      <div class="muted">This goes to the top of your manager's list straight away, with your name and the time. It cannot be deleted. The safeguarding question in the write-up is filled in from it.</div>
      <div id="lv-sg-msg" role="alert"></div><button class="btn big-btn">Send to my manager</button>`, (f) => (f.onsubmit = async (e) => {
      e.preventDefault();
      const t = f.querySelector("#lv-sg").value.trim();
      if (!t) return;
      let sent = true;
      try { if (ctx.offline()) throw { offline: true }; await api("/api/concern", { id: r.id, text: t }); }
      catch (err) { if (!err.offline) return (f.querySelector("#lv-sg-msg").innerHTML = `<div class="alert">${esc(err.message)}</div>`); sent = false; }
      capture("worry", t, { sent });
      saved.sg = "concern"; saved.sgnote = [String(saved.sgnote ?? "").trim(), t].filter(Boolean).join(" "); delete L.more.sg; store();
      sheet.close(); drawTask(false);
      toast(sent ? "Concern sent to your manager" : "No signal: it is saved here. Phone your manager or on-call now.");
    })),
  };
  root.querySelectorAll("[data-cap]").forEach((b) => (b.onclick = () => SHEETS[b.dataset.cap]()));
  // Option A tools bar: Guide shows the stage guide, timing and layouts; About shows how to work with them; All tasks opens the list.
  root.querySelectorAll("[data-tool]").forEach((b) => (b.onclick = () => { const on = root.classList.toggle(b.dataset.tool); b.setAttribute("aria-pressed", String(on)); if (b.dataset.tool === "lv-about-on") { const pc = root.querySelector(".person-card"); if (pc) pc.open = on; } }));
  root.querySelector("[data-tool-tasks]").onclick = () => showTasks();
  $("#lv-cam").onchange = async (e) => {
    const files = [...e.target.files];
    e.target.value = "";
    if (!files.length) return;
    const before = (saved.proofFiles?.length ?? 0) + (saved.proofQueued?.length ?? 0);
    toast("Saving the photo…");
    await ctx.photo(files);
    const added = [...(saved.proofFiles ?? []), ...(saved.proofQueued ?? [])].slice(before);
    added.forEach((p) => capture("photo", p.name, { file: p.file ?? "", queued: !p.file }));
    if (added.length) toast(added.some((p) => !p.file) ? "Photo kept on this phone. It sends when you have signal." : "Photo saved to Proofs");
  };

  // ---------- Finish ----------
  const finish = async () => {
    try { if (ctx.offline()) throw { offline: true }; L.end = (await api("/api/session-end", { id: r.id })).endedAt; L.endOnPhone = false; }
    catch (err) { if (!err.offline) return toast(err.message); L.end = now(); L.endOnPhone = true; } // shortcut: the phone's end time stays in the draft only; send it to /api/session-end on sync if the server ever needs it
    store(); drawSummary();
  };
  const drawSummary = () => {
    const n = (k) => tasks.filter((t) => out(t)?.s === k).length, caps = (k) => L.caps.filter((c) => c.k === k);
    const due = new Date(Date.parse(L.start) + 48 * 36e5);
    body.innerHTML = `<section class="lv-sum stack" aria-labelledby="lv-h">
      <div class="lv-fin">${icon("check", 30)}</div><h1 id="lv-h" tabindex="-1">Session done. Well done.</h1>
      <div class="card"><div><b>${hm(L.start)} to ${hm(L.end)}</b> · ${minutes(L.start, L.end)} minute${minutes(L.start, L.end) === 1 ? "" : "s"} · In person</div><div class="muted">Focus: ${esc(r.prep.mainFocus)}</div>
        ${L.endOnPhone ? `<div class="muted">Finished with no signal: the time is from this phone.</div>` : ""}${shortVisit(minutes(L.start, L.end), first) ? `<div class="alert info" role="note">${esc(shortVisit(minutes(L.start, L.end), first))}</div>` : ""}</div>
      ${tellCard({ first, live: true })}
      <div class="lv-counts"><span class="pill GREEN">${n("done")} done</span><span class="pill AMBER">${n("not")} not today</span><span class="pill RED">${n("no")} said no</span></div>
      ${taskRows(tasks, false)}
      ${caps("quote").length ? `<div class="card"><div class="label">Their words</div>${caps("quote").map((c) => `<blockquote>“${esc(c.text)}”</blockquote>`).join("")}</div>` : ""}
      ${caps("photo").length ? `<div class="card"><div class="label">Photos</div>${caps("photo").map((c) => `<div>${icon("camera", 16)} ${esc(c.text)}${c.queued ? ' <span class="muted">(on this phone, sends with signal)</span>' : ""}</div>`).join("")}</div>` : ""}
      ${caps("note").length ? `<div class="card"><div class="label">Your notes</div>${caps("note").map((c) => `<div>• ${esc(c.text)}</div>`).join("")}</div>` : ""}
      ${caps("worry").length ? `<div class="card warn"><div class="label">Safeguarding</div>${caps("worry").map((c) => `<div>${esc(c.text)} <span class="muted">${c.sent ? "· sent to your manager" : "· not sent yet: no signal"}</span></div>`).join("")}</div>` : ""}
      <div class="muted">Not a note yet. Write it up and sign it by ${esc(due.toLocaleString("en-GB", { weekday: "short", hour: "2-digit", minute: "2-digit" }))}. After 48 hours only a LATE ENTRY is allowed.</div>
      <div class="lv-bar"><div class="lv-row"><button type="button" class="btn" id="lv-write">Write it up now</button></div>
        <div class="lv-row"><button type="button" class="btn ghost" id="lv-resume">Back to the session</button><a class="btn ghost" href="#/residents/${esc(r.id)}" id="lv-later">Write it up later</a></div></div></section>`;
    root.classList.add("lv-done-view");
    drawTl();
    $("#lv-h").focus({ preventScroll: true }); root.scrollTop = 0;
    wireMics(body);
    // Tell me about the visit: kept with the session draft (works offline); the write-up fills its boxes from it.
    $("#tell").value = saved.tell ?? L.tell ?? "";
    $("#tell").addEventListener("input", () => { saved.tell = L.tell = $("#tell").value; store(); });
    wireTellKind(body, r.id);
    drawStages();
    if (!reduced()) { body.querySelector(".lv-fin")?.animate([{ transform: "scale(.5)", opacity: 0 }, { transform: "scale(1.15)", opacity: 1 }, { transform: "scale(1)", opacity: 1 }], { duration: 300, easing: "cubic-bezier(.2,.8,.2,1)" });
      [...body.querySelectorAll(".lv-sum > *")].slice(1, 8).forEach((el, k) => el.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 220, delay: 120 + k * 50, fill: "backwards" })); }
    $("#lv-resume").onclick = () => { delete L.end; delete L.endOnPhone; store(); drawTask(); };
    $("#lv-later").onclick = () => toast("Saved as a draft. Write it up from Today or the resident's page.");
    $("#lv-write").onclick = e => {
      if ($("#tell-card")?.dataset.listening) return toast("Stop dictation and check your recap first.");
      toWriteUp(e);
    };
  };

  if (L.end) drawSummary(); else drawTask(false);
  store(); // the start stamp and the step are in the draft from the first second
}
