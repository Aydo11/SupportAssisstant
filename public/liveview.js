// In the session (#/live/<id>): full screen, used WITH the resident, between Get ready and the write-up. One step of the
// Session guide per screen with big buttons, quick captures (their words, photo proof, a note, a worry), then Finish and a
// summary. Every tap goes into the session draft (saved.store(): this phone at once, the server soon after, kept on the
// phone with no signal), so a refresh, a closed app or lost signal loses nothing. Rules: live.js.
import { liveSteps, liveTasks, taskOut, undone, outcomeOk, asksLeft, OUTCOME, minutes, writeUpFill, splitQuote } from "/live.js";
import { SAFETY } from "/guide.js";
import { icon } from "/shell.js";
import { serviceBody } from "/guideview.js";
import { clockChip } from "/signclock.js";
import { areaOf, svg as areaIcon } from "/journey.js";
import { openMaterial } from "/materialview.js";
import { strengthsQ, FELT, FACE } from "/voice.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const SR = window.SpeechRecognition || window.webkitSpeechRecognition; // the same browser speech recognition as the assistant and the ✨ AI box
const MIC = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>`;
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
  const steps = liveSteps(r.prep), g = r.prep.guide, tasks = liveTasks(steps, questions);
  const mats = g?.material ?? []; // session material made on Get ready (material.js), kept with the guide for no signal
  const L = (saved.live ??= { at: 0, out: {}, caps: [] });
  L.start = r.session.startedAt; // the server's stamp from /api/start
  L.out ??= {}; L.caps ??= []; L.more ??= {}; // out: the guide steps' outcomes by step number; more: the questions' and the safeguarding check's
  L.at = Math.min(Math.max(0, L.at ?? 0), tasks.length - 1);
  const store = () => saved.store();
  const now = () => new Date().toISOString();

  app.innerHTML = `<div class="live" id="live">
    <header class="lv-top"><a class="icon-btn" href="#/prep/${esc(r.id)}" aria-label="Back to Get ready">${icon("back")}</a>
      <div class="grow lv-who"><div class="lv-name"><b>${esc(first)}</b> <span class="muted">· ${esc(r.prep.mainFocus)}</span></div><div class="muted lv-clock" id="lv-clock"></div><div class="draft-status muted" id="draft-status" role="status"></div></div>
      ${mats.length ? `<button type="button" class="lv-mats" id="lv-mats" aria-haspopup="dialog" aria-label="Materials (${mats.length})">${icon("list", 18)}<span><span class="lv-mats-w">Materials </span>(${mats.length})</span></button>` : ""}
      <button type="button" class="lv-ai asst-btn" aria-label="Ask AI about this step">${SPARK}<span>Ask AI</span></button>
      <a class="lv-skip" href="#/session/${esc(r.id)}">Skip to write-up</a></header>
    <div class="lv-signbar"><div id="lv-sign-clock"></div></div>
    <div class="lv-caps" role="group" aria-label="Quick captures">
      <button type="button" class="lv-cap lv-quote" data-cap="quote">${MIC}<span>Their words</span></button>
      <label class="lv-cap lv-photo">${icon("camera")}<span>Photo proof</span><input type="file" id="lv-cam" accept="image/*" capture="environment" class="sr" data-nokeep></label>
      <button type="button" class="lv-cap lv-note" data-cap="note">${icon("note")}<span>Note</span></button>
      <button type="button" class="lv-cap lv-worry" data-cap="worry">${icon("warn")}<span>Worried?</span></button></div>
    <ol class="lv-tl" id="lv-tl" aria-label="Captured so far"></ol>
    <div id="lv-body"></div>
    <dialog class="lv-sheet" id="lv-sheet" data-nokeep aria-labelledby="lv-sh"></dialog>
    <dialog class="lv-show" id="lv-show" data-nokeep aria-label="Show ${esc(first)}"></dialog>
    <dialog class="lv-sheet" id="lv-tasks" data-nokeep aria-labelledby="lv-th"></dialog></div>`;
  const root = app.querySelector("#live"), $ = (s) => root.querySelector(s), body = $("#lv-body"), sheet = $("#lv-sheet");
  ctx.draftStatus();

  // Keep the screen on while the session runs, if the browser allows it. If not, nothing else changes.
  let lock = null;
  const wake = async () => { try { lock = await navigator.wakeLock?.request("screen"); } catch { lock = null; } };
  const back = () => document.visibilityState === "visible" && document.contains(root) && wake(); // the lock goes when the tab is hidden
  wake(); document.addEventListener("visibilitychange", back);
  const clock = () => { const el = document.getElementById("lv-clock"); if (el) el.textContent = `Started ${hm(L.start)}${L.end ? ` · finished ${hm(L.end)} (${minutes(L.start, L.end)} min)` : ` · ${minutes(L.start, now())} min so far`}`; };
  const tick = setInterval(clock, 30e3);
  clockChip(document.getElementById("lv-sign-clock"), r.session.startedAt, r.session.signWithinMins);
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
  const fold = (title, inner, open = false) => inner ? `<details class="lv-fold"${open ? " open" : ""}><summary>${title}</summary><div>${inner}</div></details>` : "";
  const bullets = (a) => (a?.length ? `<ul>${a.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : "");
  const ASK = SVG('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>', 26);
  const out = (t) => taskOut(t, L, saved), doneN = () => tasks.filter((t) => out(t)?.s === "done").length;
  const label = (t, k) => (t.kind === "safe" && k === "done" ? "No worries" : OUTCOME[k]);
  const small = (k, n = 18) => OUT_ICON[k].replace(/width="22" height="22"/, `width="${n}" height="${n}"`);
  const resPill = (t, o) => (o ? `<div class="lv-res ${o.s}">${small(o.s)} ${o.answered ? "Answered" : o.worry ? "Concern raised" : label(t, o.s)}${o.at ? ` at ${hm(o.at)}` : ""}${o.why ? `: ${esc(o.why)}` : ""}</div>` : "");
  const head = (t, ico, h) => `<div class="lv-head"><span class="lv-ico">${ico}</span><div class="grow"><div class="lv-n" aria-live="polite">Task ${tasks.indexOf(t) + 1} of ${tasks.length}${t.focus ? " · Today's focus" : t.kind === "ask" ? " · Question" : ""}</div><h1 id="lv-h" tabindex="-1">${h}</h1></div></div>`;
  const micBtn = (id, what) => (SR ? `<button type="button" class="icon-btn lv-mic" data-mic="${id}" aria-pressed="false" aria-label="${what}">${MIC}</button>` : "");
  const cardHtml = (t) => {
    const o = out(t);
    if (t.kind === "ask") {
      const has = String(saved[t.id] ?? "").trim();
      return `${head(t, ASK, `Ask ${esc(first)}`)}${resPill(t, o)}
        <div class="lv-key"><div class="lv-lbl">Ask</div><p class="lv-say">${esc(t.title)}</p></div>
        <label class="label" for="${t.id}">${esc(first)}'s answer</label>
        <div class="lv-in"><textarea id="${t.id}" rows="3" placeholder="Their answer. Put their exact words in quotes.">${esc(saved[t.id] ?? "")}</textarea>${micBtn(t.id, "Say their answer")}</div>
        <div class="muted">${has ? "Already answered, here or on Get ready. Add to it if you need to." : `Their exact words are kept: if the AI tidies the answer, what ${esc(first)} said is saved in Their words too.`}</div>`;
    }
    if (t.kind === "safe") return `${head(t, icon("shield", 26), "Any safeguarding worries today?")}${resPill(t, o)}
        <div class="lv-key"><div class="lv-lbl">Ask yourself</div><p class="lv-say">Did anything today worry you about ${esc(first)}'s safety, or anyone else's?</p></div>
        ${fold("When to raise a concern", bullets(SAFETY))}
        <button type="button" class="btn lv-raise" id="lv-sg-raise">${icon("warn", 20)} Yes, I'm worried: raise a concern</button>
        <div class="muted">In an emergency call <a href="tel:999"><b>999</b></a>.</div>`;
    const x = steps[t.i], svc = svcOf(x), key = x.say || x.do || x.show || "", extra = x.say && x.do ? x.do : "";
    return `${head(t, areaIcon(area.icon, 26), esc(x.title))}${resPill(t, o)}
        ${key ? `<div class="lv-key"><div class="lv-lbl">What to say</div><p class="lv-say">${esc(key)}</p>${extra ? `<p class="lv-do">${esc(extra)}</p>` : ""}</div>` : ""}
        ${tasks.indexOf(t) === 0 ? wellBox() : ""}
        ${x.show || x.showOther ? `<button type="button" class="btn ghost lv-show-btn" id="lv-show-btn">${EYE} Show ${esc(first)}</button>` : ""}
        ${mats.filter((m) => m.step === t.i).map((m) => `<button type="button" class="btn lv-mat-btn" data-mat="${esc(m.id)}">${icon("list", 20)} <span>Material: ${esc(m.name)}</span></button>`).join("")}
        ${L.proof?.[t.i] ? `<div class="lv-res done">${small("done")} Proof saved: ${esc(L.proof[t.i])}</div>` : ""}
        ${fold("Do together", bullets(x.together?.length ? x.together : []), true)}
        ${fold("What to expect", x.expect ? `<p>${esc(x.expect)}</p>` : "")}
        ${fold(`If ${esc(first)} says no or isn't ready`, x.ifNo ? `<p>${esc(x.ifNo)}</p>` : "")}
        ${fold("Tips", bullets(x.tips))}
        ${svc ? `<div class="lv-svc svc">${serviceBody(svc, today())}</div>` : ""}
        ${x.why || x.from?.length ? `<details class="lv-why"><summary>Why this step</summary><div>${esc(x.why)}${x.from?.length ? ` <span class="muted">${x.from.map(esc).join(" · ")}</span>` : ""}</div></details>` : ""}`;
  };
  const drawTask = (focus = true, dir = 0) => {
    const i = L.at, t = tasks[i], o = out(t), last = i === tasks.length - 1, n = doneN();
    body.innerHTML = `<section class="lv-step" id="lv-step" aria-labelledby="lv-h">
      <div class="lv-prog"><button type="button" class="lv-count" id="lv-list-btn" aria-haspopup="dialog">${icon("check", 16)} ${n} of ${tasks.length} done</button>
        <div class="lv-track" role="progressbar" aria-label="Tasks done" aria-valuemin="0" aria-valuemax="${tasks.length}" aria-valuenow="${n}"><i style="width:${Math.round((100 * n) / tasks.length)}%"></i></div></div>
      <div class="lv-dots" aria-hidden="true">${tasks.map((x, k) => `<span class="${[k === i ? "on" : "", out(x)?.s ?? ""].join(" ")}"></span>`).join("")}</div>
      <article class="lv-card lv-${t.kind}${dir ? ` lv-in-${dir > 0 ? "next" : "back"}` : ""}" style="--acc:var(--c-${t.kind === "ask" ? "violet" : t.kind === "safe" ? "indigo" : area.accent});--acc-soft:var(--c-${t.kind === "ask" ? "violet" : t.kind === "safe" ? "indigo" : area.accent}-soft);--acc-ink:var(--c-${t.kind === "ask" ? "violet" : t.kind === "safe" ? "indigo" : area.accent}-ink)">
        ${cardHtml(t)}
      </article>
      <div class="lv-no card" id="lv-no" data-nokeep hidden><label for="lv-why" id="lv-why-l"></label>
        <div class="row lv-in"><input id="lv-why" maxlength="200" placeholder="One line, or tap the microphone">${micBtn("lv-why", "Say the reason")}</div>
        <div id="lv-why-msg" class="muted" role="alert"></div>
        <div class="row"><button type="button" class="btn" id="lv-no-save">Save</button><button type="button" class="btn ghost" id="lv-no-skip">No reason</button></div></div>
    </section>
    <div class="lv-bar" role="group" aria-label="This task">
      <div class="lv-row">${["done", "not", "no"].filter((k) => !(t.kind === "safe" && k === "no")).map((k) => `<button type="button" class="btn lv-out ${k}" data-out="${k}" aria-pressed="${!!o && !o.answered && !o.worry && o.s === k}">${OUT_ICON[k]}<span>${label(t, k)}</span></button>`).join("")}</div>
      <div class="lv-row"><button type="button" class="btn ghost" id="lv-back"${i ? "" : " disabled"}>${icon("back", 18)} Back</button>
        <button type="button" class="btn ${last ? "" : "ghost"}" id="lv-next">${last ? "Finish session" : `Next ${icon("chevron", 18)}`}</button></div></div>`;
    root.classList.remove("lv-done-view");
    drawTl();
    if (focus) $("#lv-h").focus({ preventScroll: true });
    body.querySelectorAll("[data-out]").forEach((b) => (b.onclick = () => mark(b.dataset.out)));
    $("#lv-back").onclick = () => go(-1);
    $("#lv-next").onclick = () => (last ? tryFinish() : go(1));
    $("#lv-list-btn").onclick = showTasks;
    $("#lv-no-save").onclick = () => { const why = $("#lv-why").value.trim(), k = $("#lv-no").dataset.k;
      if (!outcomeOk(t, k, why)) { $("#lv-why-msg").textContent = "Say why in a few words: this one can't be left without a reason."; return $("#lv-why").focus(); }
      setOut(k, why); };
    $("#lv-no-skip").onclick = () => setOut($("#lv-no").dataset.k, "");
    $("#lv-sg-raise")?.addEventListener("click", () => SHEETS.worry());
    wireMics(body);
    const sb = $("#lv-show-btn"); if (sb) sb.onclick = () => showThem(steps[t.i]);
    body.querySelectorAll("[data-mat]").forEach((b) => (b.onclick = () => openMat(b.dataset.mat)));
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
      <div class="muted">Sheets to use with ${esc(first)} today. Tap one to open it.</div>
      <ul class="lv-list lv-tasklist">${mats.map((m) => `<li class="${L.proof?.[m.step] ? "done" : "none"}"><button type="button" data-open-mat="${esc(m.id)}"><span class="lv-tick">${L.proof?.[m.step] ? small("done") : icon("list", 18)}</span><span><b>${esc(m.name)}</b><span class="muted lv-st">For: ${esc(steps[m.step]?.title ?? "today")}${L.proof?.[m.step] ? " · filled-in copy saved" : ""}</span></span></button></li>`).join("")}</ul></div>`;
    listDlg.showModal(); listDlg.querySelector("[data-open-mat]")?.focus();
  });
  // The checklist: every task and how it stands; tap one to go to it.
  const listDlg = $("#lv-tasks");
  listDlg.addEventListener("click", (e) => { if (e.target.closest("[data-x]") || e.target === listDlg) listDlg.close(); const b = e.target.closest("[data-go]"); if (b) { listDlg.close(); jump(+b.dataset.go); }
    const mb = e.target.closest("[data-open-mat]"); if (mb) { listDlg.close(); openMat(mb.dataset.openMat); } });
  const taskRows = (list, tap = true) => `<ul class="lv-list lv-tasklist">${list.map((t) => { const o = out(t), k = tasks.indexOf(t);
    return `<li class="${o?.s ?? "none"}${tap && k === L.at ? " here" : ""}"><${tap ? `button type="button" data-go="${k}"` : "div"}><span class="lv-tick">${o ? small(o.s) : ""}</span><span><b>${esc(t.title)}</b>${t.required ? ' <span class="pill soft">needed</span>' : ""}<span class="muted lv-st">${o ? (o.answered ? "Answered" : `${label(t, o.s)}${o.why ? `: ${esc(o.why)}` : ""}`) : "Not done yet"}</span></span></${tap ? "button" : "div"}></li>`; }).join("")}</ul>`;
  const showTasks = () => {
    listDlg.innerHTML = `<div class="stack lv-sheet-in"><div class="row between"><h2 id="lv-th">${doneN()} of ${tasks.length} done</h2><button type="button" class="icon-btn" data-x aria-label="Close">${icon("close")}</button></div>
      <div class="muted">Tap a task to go to it.</div>${taskRows(tasks)}</div>`;
    listDlg.showModal(); listDlg.querySelector("[data-x]").focus();
  };
  const jump = (n) => { const d = n - L.at; L.at = n; store(); drawTask(true, reduced() ? 0 : Math.sign(d)); root.scrollTop = 0; };
  // What the assistant knows about the screen (pagectx.js): this task, how many are done, and their language.
  app.pageState = () => { const t = tasks[L.at], x = t.kind === "step" ? steps[t.i] : null;
    return { guide: { next: { title: t.kind === "ask" ? `Ask ${first}: ${t.title}` : t.title, say: x ? x.say || x.do || x.show : t.kind === "safe" ? "Any safeguarding worries today?" : t.title }, n: L.at, done: doneN(), total: tasks.length }, language: g?.language ?? "" }; };
  const go = (d) => {
    const n = L.at + d;
    if (n < 0 || n >= tasks.length) return;
    jump(n);
  };
  // Done on a guide step also ticks it (gdtick), so "What we did" and the guide agree.
  const setOut = (k, why = "") => {
    const t = tasks[L.at], o = { s: k, at: now(), ...(why && { why }) };
    if (t.kind === "step") {
      L.out[t.i] = o;
      if (g) saved.gdtick = [...new Set([...(saved.gdtick ?? []).map(String).filter((x) => x !== String(t.i)), ...(k === "done" ? [String(t.i)] : [])])];
    } else L.more[t.id] = o;
    if (t.kind === "safe" && k === "done" && !saved.sg) saved.sg = "none"; // the write-up's safeguarding question, pre-filled: the worker still checks it
    store();
    toast(`${label(t, k)}: ${t.title}`);
    if (L.at < tasks.length - 1) go(1); else drawTask();
  };
  const mark = (k) => {
    const t = tasks[L.at], o = t.kind === "step" ? L.out[t.i] : L.more[t.id];
    if (o?.s === k) { // tapped again: undo
      if (t.kind === "step") { delete L.out[t.i]; if (g) saved.gdtick = (saved.gdtick ?? []).map(String).filter((x) => x !== String(t.i)); }
      else delete L.more[t.id];
      store(); return drawTask();
    }
    if (t.kind === "ask" && k === "done" && !$(`#${t.id}`).value.trim()) { toast(`Write or say ${first}'s answer first, or tap Not today.`); return $(`#${t.id}`).focus(); }
    if (k === "done" || (k === "not" && !t.required)) return setOut(k);
    const p = $("#lv-no"); p.dataset.k = k; p.hidden = false;
    $("#lv-why-l").textContent = k === "no" ? `Why did ${first} say no? (optional)` : `Why not today? (needed: ${t.focus ? "today's focus" : "the safeguarding check"} can't be left blank)`;
    $("#lv-no-skip").hidden = !outcomeOk(t, k, ""); $("#lv-why-msg").textContent = "";
    p.scrollIntoView({ block: "center" }); $("#lv-why").focus({ preventScroll: true });
  };
  // Finish: a friendly check first if anything has no outcome. Never stuck: Not today is always allowed, with a
  // reason where one is needed (safeguarding and today's focus).
  const tryFinish = () => {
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

  // Speak instead of typing: the browser's own speech recognition into the box (Chrome, Edge, Safari). Typing always works.
  function wireMics(el) {
    el.querySelectorAll("[data-mic]").forEach((m) => (m.onclick = () => {
      const box = el.querySelector(`#${m.dataset.mic}`);
      if (m.rec) return m.rec.stop();
      const rec = (m.rec = Object.assign(new SR(), { lang: "en-GB", interimResults: true, maxAlternatives: 1 })), was = box.value.trim();
      rec.onresult = (e) => { box.value = `${was}${was ? " " : ""}${[...e.results].map((x) => x[0].transcript).join("")}`; box.mic = true; box.dispatchEvent(new Event("input", { bubbles: true })); box.mic = false; }; // saved like typing, and counted as their words
      rec.onerror = (e) => toast(e.error === "not-allowed" ? "The microphone is blocked here. Type instead, or tap the microphone on your keyboard." : "Didn't catch that. Try again or type.");
      rec.onend = () => { m.rec = null; m.setAttribute("aria-pressed", "false"); m.classList.remove("listening"); box.focus(); };
      m.setAttribute("aria-pressed", "true"); m.classList.add("listening");
      rec.start();
    }));
  }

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
      saved.sg = "concern"; saved.sgnote = [String(saved.sgnote ?? "").trim(), t].filter(Boolean).join(" "); store();
      sheet.close();
      toast(sent ? "Concern sent to your manager" : "No signal: it is saved here. Phone your manager or on-call now.");
    })),
  };
  root.querySelectorAll("[data-cap]").forEach((b) => (b.onclick = () => SHEETS[b.dataset.cap]()));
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
      <div class="lv-fin">${icon("check", 30)}</div><h1 id="lv-h" tabindex="-1">Session finished</h1>
      <div class="card"><div><b>${hm(L.start)} to ${hm(L.end)}</b> · ${minutes(L.start, L.end)} minute${minutes(L.start, L.end) === 1 ? "" : "s"} · In person</div><div class="muted">Focus: ${esc(r.prep.mainFocus)}</div>
        ${L.endOnPhone ? `<div class="muted">Finished with no signal: the time is from this phone.</div>` : ""}</div>
      <div class="card lv-felt" role="group" aria-labelledby="lv-felt-h"><div class="label" id="lv-felt-h">Ask ${esc(first)} (optional)</div><p class="lv-say">“How did today feel for you?”</p>
        <div class="lv-faces">${Object.entries(FELT).map(([k, w]) => `<button type="button" class="lv-face" data-felt="${k}" aria-pressed="${L.felt?.pick === k}"><span aria-hidden="true">${FACE[k]}</span>${w}</button>`).join("")}</div>
        <label class="label" for="lv-feltw">In ${esc(first)}'s own words <span class="muted">(optional)</span></label>
        <div class="lv-in"><textarea id="lv-feltw" rows="2" placeholder="Exactly as they say it">${esc(L.felt?.words ?? "")}</textarea>${micBtn("lv-feltw", "Say what they said")}</div>
        <div class="muted">Their view goes in the note beside How ${esc(first)} seemed (yours).</div></div>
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
    body.querySelectorAll("[data-felt]").forEach((b) => (b.onclick = () => { const k = b.dataset.felt; L.felt ??= {}; L.felt.pick = L.felt.pick === k ? "" : k; store();
      body.querySelectorAll("[data-felt]").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.felt === L.felt.pick))); }));
    $("#lv-resume").onclick = () => { delete L.end; delete L.endOnPhone; store(); drawTask(); };
    $("#lv-later").onclick = () => toast("Saved as a draft. Write it up from Today or the resident's page.");
    $("#lv-write").onclick = () => { const risk = [r.prep.choice?.risk, g?.builtFor?.risk].find((k) => r.risks.some((x) => x.name === k)) ?? "";
      Object.assign(saved, writeUpFill(saved, { steps, live: L, first, me, risk, asks: asksLeft(tasks, L) })); store(); ctx.writeUp(); };
  };

  if (L.end) drawSummary(); else drawTask(false);
  store(); // the start stamp and the step are in the draft from the first second
}
