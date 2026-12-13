// In the session (#/live/<id>): full screen, used WITH the resident, between Get ready and the write-up. One step of the
// Session guide per screen with big buttons, quick captures (their words, photo proof, a note, a worry), then Finish and a
// summary. Every tap goes into the session draft (saved.store(): this phone at once, the server soon after, kept on the
// phone with no signal), so a refresh, a closed app or lost signal loses nothing. Rules: live.js.
import { liveSteps, askOn, OUTCOME, minutes, writeUpFill, splitQuote } from "/live.js";
import { SAFETY } from "/guide.js";
import { icon } from "/shell.js";
import { serviceBody } from "/guideview.js";
import { areaOf, svg as areaIcon } from "/journey.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const SR = window.SpeechRecognition || window.webkitSpeechRecognition; // the same browser speech recognition as the assistant and the ✨ AI box
const MIC = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>`;
const hm = (iso) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const tel = (p) => `tel:${String(p).replace(/[^\d+]/g, "")}`;
const CAP = { quote: "“”", photo: "Photo", note: "Note", worry: "Worried" };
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
  const steps = liveSteps(r.prep), g = r.prep.guide, on = askOn(steps, questions);
  const L = (saved.live ??= { at: 0, out: {}, caps: [] });
  L.start = r.session.startedAt; // the server's stamp from /api/start
  L.out ??= {}; L.caps ??= [];
  L.at = Math.min(Math.max(0, L.at ?? 0), steps.length - 1);
  const store = () => saved.store();
  const now = () => new Date().toISOString();

  app.innerHTML = `<div class="live" id="live">
    <header class="lv-top"><a class="icon-btn" href="#/prep/${esc(r.id)}" aria-label="Back to Get ready">${icon("back")}</a>
      <div class="grow lv-who"><div class="lv-name"><b>${esc(first)}</b> <span class="muted">· ${esc(r.prep.mainFocus)}</span></div><div class="muted lv-clock" id="lv-clock"></div><div class="draft-status muted" id="draft-status" role="status"></div></div>
      <button type="button" class="lv-ai asst-btn" aria-label="Ask AI about this step">${SPARK}<span>Ask AI</span></button>
      <a class="lv-skip" href="#/session/${esc(r.id)}">Skip to write-up</a></header>
    <div class="lv-caps" role="group" aria-label="Quick captures">
      <button type="button" class="lv-cap lv-quote" data-cap="quote">${MIC}<span>Their words</span></button>
      <label class="lv-cap lv-photo">${icon("camera")}<span>Photo proof</span><input type="file" id="lv-cam" accept="image/*" capture="environment" class="sr" data-nokeep></label>
      <button type="button" class="lv-cap lv-note" data-cap="note">${icon("note")}<span>Note</span></button>
      <button type="button" class="lv-cap lv-worry" data-cap="worry">${icon("warn")}<span>Worried?</span></button></div>
    <ol class="lv-tl" id="lv-tl" aria-label="Captured so far"></ol>
    <div id="lv-body"></div>
    <dialog class="lv-sheet" id="lv-sheet" data-nokeep aria-labelledby="lv-sh"></dialog>
    <dialog class="lv-show" id="lv-show" data-nokeep aria-label="Show ${esc(first)}"></dialog></div>`;
  const root = app.querySelector("#live"), $ = (s) => root.querySelector(s), body = $("#lv-body"), sheet = $("#lv-sheet");
  ctx.draftStatus();

  // Keep the screen on while the session runs, if the browser allows it. If not, nothing else changes.
  let lock = null;
  const wake = async () => { try { lock = await navigator.wakeLock?.request("screen"); } catch { lock = null; } };
  const back = () => document.visibilityState === "visible" && document.contains(root) && wake(); // the lock goes when the tab is hidden
  wake(); document.addEventListener("visibilitychange", back);
  const clock = () => { const el = document.getElementById("lv-clock"); if (el) el.textContent = `Started ${hm(L.start)}${L.end ? ` · finished ${hm(L.end)} (${minutes(L.start, L.end)} min)` : ` · ${minutes(L.start, now())} min so far`}`; };
  const tick = setInterval(clock, 30e3);
  addEventListener("hashchange", () => { lock?.release?.().catch(() => {}); document.removeEventListener("visibilitychange", back); clearInterval(tick); }, { once: true });

  // The small timeline at the top: every tap and capture with its time, latest last.
  const drawTl = () => {
    const items = [...Object.entries(L.out).filter(([, o]) => o).map(([i, o]) => ({ at: o.at, text: `${OUTCOME[o.s]}: ${steps[i]?.title ?? ""}`, k: o.s })),
      ...L.caps.map((c) => ({ at: c.at, text: c.k === "quote" ? `“${c.text}”` : `${CAP[c.k]}: ${c.text}`, k: c.k }))].sort((a, b) => (a.at < b.at ? -1 : 1));
    $("#lv-tl").innerHTML = items.length ? items.map((x) => `<li class="lv-ev ${x.k}">${OUT_ICON[x.k] ? OUT_ICON[x.k].replace(/width="22" height="22"/, 'width="14" height="14"') : ""}<time>${hm(x.at)}</time> ${esc(x.text.length > 60 ? `${x.text.slice(0, 60)}…` : x.text)}</li>`).join("") : `<li class="muted">Taps and captures show here with the time.</li>`;
    $("#lv-tl").scrollLeft = 1e6;
    clock();
  };

  // ---------- One step per screen ----------
  const svcOf = (s) => (s.serviceId && g?.services?.find((x) => x.id === s.serviceId)) || null;
  const area = areaOf([r.prep.choice?.risk, g?.builtFor?.risk].find(Boolean) ?? "", r.prep.mainFocus);
  const fold = (title, inner, open = false) => inner ? `<details class="lv-fold"${open ? " open" : ""}><summary>${title}</summary><div>${inner}</div></details>` : "";
  const bullets = (a) => (a?.length ? `<ul>${a.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : "");
  const drawStep = (focus = true, dir = 0) => {
    const i = L.at, s = steps[i], st = L.out[i], svc = svcOf(s), last = i === steps.length - 1;
    const asks = questions.map((q, k) => [q, k]).filter(([, k]) => on[k] === i);
    const key = s.say || s.do || s.show || "", extra = s.say && s.do ? s.do : "", done = Object.values(L.out).filter(Boolean).length;
    body.innerHTML = `<section class="lv-step" id="lv-step" aria-labelledby="lv-h">
      <div class="lv-prog"><div class="lv-track" role="progressbar" aria-label="Steps marked" aria-valuemin="0" aria-valuemax="${steps.length}" aria-valuenow="${done}"><i style="width:${Math.round((100 * done) / steps.length)}%"></i></div>
        <div class="lv-dots" aria-hidden="true">${steps.map((_, k) => `<span class="${[k === i ? "on" : "", L.out[k]?.s ?? ""].join(" ")}"></span>`).join("")}</div></div>
      <article class="lv-card${dir ? ` lv-in-${dir > 0 ? "next" : "back"}` : ""}" style="--acc:var(--c-${area.accent});--acc-soft:var(--c-${area.accent}-soft);--acc-ink:var(--c-${area.accent}-ink)">
        <div class="lv-head"><span class="lv-ico">${areaIcon(area.icon, 26)}</span><div class="grow"><div class="lv-n" aria-live="polite">Step ${i + 1} of ${steps.length}</div><h1 id="lv-h" tabindex="-1">${esc(s.title)}</h1></div></div>
        ${st ? `<div class="lv-res ${st.s}">${OUT_ICON[st.s].replace(/width="22" height="22"/, 'width="18" height="18"')} ${OUTCOME[st.s]} at ${hm(st.at)}${st.why ? `: ${esc(st.why)}` : ""}</div>` : ""}
        ${key ? `<div class="lv-key"><div class="lv-lbl">What to say</div><p class="lv-say">${esc(key)}</p>${extra ? `<p class="lv-do">${esc(extra)}</p>` : ""}</div>` : ""}
        ${s.show || s.showOther ? `<button type="button" class="btn ghost lv-show-btn" id="lv-show-btn">${EYE} Show ${esc(first)}</button>` : ""}
        ${fold("Do together", bullets(s.together?.length ? s.together : []), true)}
        ${fold("What to expect", s.expect ? `<p>${esc(s.expect)}</p>` : "")}
        ${fold(`If ${esc(first)} says no or isn't ready`, s.ifNo ? `<p>${esc(s.ifNo)}</p>` : "")}
        ${fold("Tips", bullets(s.tips))}
        ${svc ? `<div class="lv-svc svc">${serviceBody(svc, today())}</div>` : ""}
        ${asks.map(([q, k]) => `<details class="lv-ask"${String(saved[`q${k}`] ?? "").trim() ? " open" : ""}><summary>Ask ${esc(first)}: ${esc(q.text)}</summary>
          <label class="sr" for="q${k}">${esc(q.text)}</label><textarea id="q${k}" rows="2" placeholder="Their answer. Put their exact words in quotes.">${esc(saved[`q${k}`] ?? "")}</textarea></details>`).join("")}
        ${s.why || s.from?.length ? `<details class="lv-why"><summary>Why this step</summary><div>${esc(s.why)}${s.from?.length ? ` <span class="muted">${s.from.map(esc).join(" · ")}</span>` : ""}</div></details>` : ""}
      </article>
      <div class="lv-no card" id="lv-no" data-nokeep hidden><label for="lv-why">Why did ${esc(first)} say no? (optional)</label>
        <div class="row lv-in"><input id="lv-why" maxlength="200" placeholder="One line, or tap the microphone">${SR ? `<button type="button" class="icon-btn lv-mic" data-mic="lv-why" aria-pressed="false" aria-label="Say the reason">${MIC}</button>` : ""}</div>
        <div class="row"><button type="button" class="btn" id="lv-no-save">Save</button><button type="button" class="btn ghost" id="lv-no-skip">No reason</button></div></div>
    </section>
    <div class="lv-bar" role="group" aria-label="This step">
      <div class="lv-row">${["done", "not", "no"].map((k) => `<button type="button" class="btn lv-out ${k}" data-out="${k}" aria-pressed="${st?.s === k}">${OUT_ICON[k]}<span>${OUTCOME[k]}</span></button>`).join("")}</div>
      <div class="lv-row"><button type="button" class="btn ghost" id="lv-back"${i ? "" : " disabled"}>${icon("back", 18)} Back</button>
        <button type="button" class="btn ${last ? "" : "ghost"}" id="lv-next">${last ? "Finish session" : `Next ${icon("chevron", 18)}`}</button></div></div>`;
    root.classList.remove("lv-done-view");
    drawTl();
    if (focus) $("#lv-h").focus({ preventScroll: true });
    body.querySelectorAll("[data-out]").forEach((b) => (b.onclick = () => mark(b.dataset.out)));
    $("#lv-back").onclick = () => go(-1);
    $("#lv-next").onclick = () => (last ? finish() : go(1));
    $("#lv-no-save").onclick = () => setOut("no", $("#lv-why").value.trim());
    $("#lv-no-skip").onclick = () => setOut("no", "");
    wireMics(body);
    const sb = $("#lv-show-btn"); if (sb) sb.onclick = () => showThem(s);
  };
  // Show them: the step in big, plain words (and in their language, if the guide has it) to turn the phone round.
  const showDlg = $("#lv-show");
  const showThem = (s) => {
    showDlg.innerHTML = `<div class="lv-show-in">${s.show ? `<p lang="en">${esc(s.show)}</p>` : ""}${s.showOther ? `<p class="lv-other">${esc(s.showOther)}</p>` : ""}
      <button type="button" class="btn big-btn" data-x>Done</button></div>`;
    showDlg.querySelector("[data-x]").onclick = () => showDlg.close();
    showDlg.showModal(); showDlg.querySelector("[data-x]").focus();
  };
  // What the assistant knows about the screen (pagectx.js): this step, how many are marked, and their language.
  app.pageState = () => ({ guide: { next: { title: steps[L.at].title, say: steps[L.at].say || steps[L.at].do || steps[L.at].show }, n: L.at, done: Object.values(L.out).filter(Boolean).length, total: steps.length }, language: g?.language ?? "" });
  const go = (d) => {
    const n = L.at + d;
    if (n < 0 || n >= steps.length) return;
    L.at = n; store(); drawStep(true, reduced() ? 0 : d); root.scrollTop = 0;
  };
  // Done also ticks the guide step (gdtick), so the guide card and its "What we did" starter agree.
  const setOut = (k, why = "") => {
    const i = L.at;
    L.out[i] = { s: k, at: now(), ...(why && { why }) };
    if (g) saved.gdtick = [...new Set([...(saved.gdtick ?? []).map(String).filter((x) => x !== String(i)), ...(k === "done" ? [String(i)] : [])])];
    store();
    toast(`${OUTCOME[k]}: ${steps[i].title}`);
    if (i < steps.length - 1) go(1); else drawStep();
  };
  const mark = (k) => {
    if (L.out[L.at]?.s === k) { // tapped again: undo
      delete L.out[L.at];
      if (g) saved.gdtick = (saved.gdtick ?? []).map(String).filter((x) => x !== String(L.at));
      store(); return drawStep();
    }
    if (k !== "no") return setOut(k);
    $("#lv-no").hidden = false; $("#lv-no").scrollIntoView({ block: "center" }); $("#lv-why").focus({ preventScroll: true });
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
      rec.onresult = (e) => { box.value = `${was}${was ? " " : ""}${[...e.results].map((x) => x[0].transcript).join("")}`; if (!box.dataset.ai) box.dataset.said = box.value; };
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
  sheet.addEventListener("input", (e) => { const t = e.target; if (t.id !== "lv-q") return; if (!e.isTrusted) t.dataset.ai = "1"; else if (!t.dataset.ai) t.dataset.said = t.value; });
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
    const n = (k) => Object.values(L.out).filter((o) => o?.s === k).length, caps = (k) => L.caps.filter((c) => c.k === k);
    const due = new Date(Date.parse(L.start) + 48 * 36e5);
    body.innerHTML = `<section class="lv-sum stack" aria-labelledby="lv-h">
      <div class="lv-fin">${icon("check", 30)}</div><h1 id="lv-h" tabindex="-1">Session finished</h1>
      <div class="card"><div><b>${hm(L.start)} to ${hm(L.end)}</b> · ${minutes(L.start, L.end)} minute${minutes(L.start, L.end) === 1 ? "" : "s"} · In person</div><div class="muted">Focus: ${esc(r.prep.mainFocus)}</div>
        ${L.endOnPhone ? `<div class="muted">Finished with no signal: the time is from this phone.</div>` : ""}</div>
      <div class="lv-counts"><span class="pill GREEN">${n("done")} done</span><span class="pill AMBER">${n("not")} not today</span><span class="pill RED">${n("no")} said no</span></div>
      <ul class="lv-list">${steps.map((s, i) => { const o = L.out[i]; return `<li class="${o?.s ?? "none"}"><span class="lv-tick">${o ? OUT_ICON[o.s].replace(/width="22" height="22"/, 'width="18" height="18"') : ""}</span><div><b>${esc(s.title)}</b><div class="muted">${o ? `${OUTCOME[o.s]}${o.why ? `: ${esc(o.why)}` : ""}` : "Not marked"}</div></div></li>`; }).join("")}</ul>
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
    $("#lv-resume").onclick = () => { delete L.end; delete L.endOnPhone; store(); drawStep(); };
    $("#lv-later").onclick = () => toast("Saved as a draft. Write it up from Today or the resident's page.");
    $("#lv-write").onclick = () => { const risk = [r.prep.choice?.risk, g?.builtFor?.risk].find((k) => r.risks.some((x) => x.name === k)) ?? "";
      Object.assign(saved, writeUpFill(saved, { steps, live: L, first, me, risk })); store(); ctx.writeUp(); };
  };

  if (L.end) drawSummary(); else drawStep(false);
  store(); // the start stamp and the step are in the draft from the first second
}
