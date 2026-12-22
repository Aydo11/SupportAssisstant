// The voice bar on the session screen (#/live/<id>), also inside the shared activity while it is open.
// Dictate (the tenant's answer into the box they tapped, or the worker's own account into the recap), Command (one of
// four phrases, heard only after the tap), and, if the organisation turned it on, a live transcript with both people's
// agreement. Pause and Stop are always on screen while it listens; typing and taps always work. Rules: voiceflow.js
// (where speech is processed and how text is stored is written there). Signing, sending, booking and changing an
// assessment are never done by voice: they keep their own buttons.
import { SR, MIC } from "/mic.js";
import { ukUtterance, staysOnDevice } from "/stt.js";
import { transcriptParts } from "/recap.js";
import { COMMANDS, matchCommand, pickFlow, spokenAction, openSuggestions, spokenLines } from "/voiceflow.js";
import { FLOWS } from "/activity.js";
import { STATUS_SAID } from "/tellui.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const FIELD = 'textarea, input:not([type]), input[type="text"]';

// Read lines aloud with the device's voices. Returns false when the browser cannot speak.
export function speak(lines, { onEnd = () => {} } = {}) {
  const s = globalThis.speechSynthesis;
  if (!s || !globalThis.SpeechSynthesisUtterance) return false;
  s.cancel();
  const said = spokenLines(lines);
  said.forEach((t, i) => { const u = ukUtterance(t); if (i === said.length - 1) u.onend = onEnd; s.speak(u); });
  if (!said.length) onEnd();
  return true;
}
export const stopSpeaking = () => globalThis.speechSynthesis?.cancel();

// ctx: { host, L, store, first, me, toast, live (organisation setting), today, onNext, onReadBack, onAction({ text, owner, due }) }
export function voiceBar(ctx) {
  const { host, L, store, first, me, toast } = ctx;
  const V = (L.voice ??= { who: "tenant", lines: [], decided: {} });
  V.lines ??= []; V.decided ??= {};
  const el = document.createElement("section");
  el.className = "vb"; el.dataset.nokeep = ""; el.setAttribute("aria-label", "Voice");
  // body is redrawn; sr is one live region that outlives redraws, so screen readers hear each change once
  const body = el.appendChild(document.createElement("div")), sr = el.appendChild(document.createElement("p"));
  body.className = "vb-body"; sr.className = "sr"; sr.setAttribute("aria-live", "polite");
  const KEYS = ["id", "data-vb", "data-vb-who", "data-vb-speaker", "data-vb-line", "data-vb-ok"];
  let rec = null, mode = "", paused = "", tick = 0, started = 0, lastField = null, act = null, out = "", preview = "", state = "", said = "";
  const who = () => (V.who === "worker" ? "Worker's account" : "Tenant's answer");
  const owners = [["tenant", first], ["worker", me || "Me"], ["both", "Both"]];

  const draw = () => {
    el.dataset.on = rec || paused ? "1" : ""; // inside the activity, only the strip shows while listening
    const on = !!rec, sugg = V.liveOn ? openSuggestions(V.lines, V.decided, { first, today: ctx.today }) : [];
    const f = document.activeElement, had = el.contains(f), k = had && KEYS.find((a) => f.hasAttribute(a));
    body.innerHTML = `<div class="vb-row">
      ${SR ? `<button type="button" class="btn vb-go" data-vb="dictate" aria-pressed="${mode === "dictate"}">${MIC}<span>Dictate</span></button>
      <div class="seg vb-who" role="group" aria-label="Whose words">${[["tenant", "Tenant's answer"], ["worker", "Worker's account"]].map(([k, w]) => `<button type="button" data-vb-who="${k}" aria-pressed="${V.who === k}">${w}</button>`).join("")}</div>
      <button type="button" class="btn ghost" data-vb="command" aria-pressed="${mode === "command" || mode === "action"}">Command</button>
      ${ctx.live ? `<button type="button" class="btn ghost" data-vb="live" aria-pressed="${mode === "live"}">Live transcript</button>` : ""}`
      : `<p class="muted">Voice isn't available in this browser. Type, or use the microphone on your keyboard.</p>`}</div>
    ${on || paused ? `<div class="vb-on" data-mode="${on ? "on" : "paused"}"><span class="recap-dot" aria-hidden="true"></span><b>${esc(on ? state || "Listening" : "Paused")}</b>
      ${on && mode === "dictate" ? `<span class="vb-sub vb-whotag" data-who="${V.who === "worker" ? "worker" : "tenant"}">${who()}</span>` : `<span class="vb-sub muted">${esc(on ? mode === "command" ? "Say a command" : mode === "action" ? "Say the action" : mode === "live" ? "Live transcript" : who() : "Nothing is being heard")}</span>`}<span class="vb-time" aria-label="Time">${fmt()}</span>
      <span class="vb-btns">${on && mode !== "command" && mode !== "action" ? '<button type="button" class="btn ghost sm" data-vb="pause">Pause</button>' : paused ? '<button type="button" class="btn sm" data-vb="resume">Resume</button>' : ""}<button type="button" class="btn vb-stop" data-vb="stop">Stop</button></span></div>` : ""}
    ${preview ? `<p class="vb-preview" aria-hidden="true">${esc(preview)}</p>` : ""}
    <div class="vb-out">${out}</div>
    ${V.consentAsk ? consentHtml() : ""}
    ${V.liveOn && V.lines.length ? linesHtml(sugg) : ""}`;
    // keyboard focus stays on the same control after a redraw (or the strip / Dictate when that control went away)
    if (had) (k && body.querySelector(`[${k}="${CSS.escape(f.getAttribute(k))}"]`) || body.querySelector(".vb-on button") || body.querySelector(".vb-go"))?.focus({ preventScroll: true });
    const o = body.querySelector(".vb-out"), news = [...body.querySelectorAll(".vb-on b, .vb-sub")].map((n) => n.textContent).concat((o.querySelector("h3, p") ?? o).textContent).map((s) => s.trim()).filter(Boolean).join(". ");
    if (news !== said) sr.textContent = said = news;
  };
  const fmt = () => { const s = started ? Math.floor((Date.now() - started) / 1000) : 0; return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  const say = (html) => { out = html; said = ""; draw(); }; // said reset: the same message twice is announced twice
  const consentHtml = () => `<div class="vb-consent" role="group" aria-labelledby="vb-c-h"><h3 id="vb-c-h">Live transcript: ask first</h3>
    <p>${staysOnDevice() ? "The conversation is turned into text on this phone or laptop as you talk. Stays on this device: no sound is sent anywhere." : "The conversation is turned into text as you talk. The browser's speech service does this, so audio may go online."} You both need to agree. You can stop at any time.</p>
    <p class="act-warn">Practice and demo records only until the data protection check (DPIA) is signed off.</p>
    <label class="tick"><input type="checkbox" data-vb-ok="tenant"${V.consent?.tenant ? " checked" : ""}> ${esc(first)} agrees</label>
    <label class="tick"><input type="checkbox" data-vb-ok="worker"${V.consent?.worker ? " checked" : ""}> I agree (${esc(me || "worker")})</label>
    <div class="row"><button type="button" class="btn" data-vb="livego"${V.consent?.tenant && V.consent?.worker ? "" : " disabled"}>Start live transcript</button><button type="button" class="btn ghost" data-vb="liveno">Not now</button></div></div>`;
  const linesHtml = (sugg) => `<details class="vb-lines" open><summary>Transcript (${V.lines.length})</summary>
    <ol>${V.lines.map((l) => `<li data-who="${esc(l.who)}"><select data-vb-speaker="${esc(l.id)}" aria-label="Who said this">${[["", "Not sure"], ["tenant", first], ["worker", me || "Worker"]].map(([k, w]) => `<option value="${k}"${l.who === k ? " selected" : ""}>${esc(w)}</option>`).join("")}</select>
      <input data-vb-line="${esc(l.id)}" value="${esc(l.text)}" aria-label="What was said"></li>`).join("")}</ol>
    ${sugg.length ? `<h3>Suggestions from the transcript</h3><ul class="rv-list">${sugg.map((s) => `<li class="rv-row" data-vb-s="${esc(s.id)}"><p class="rv-say">${s.kind === "action" ? "Proposed action: " : ""}${esc(s.text)}</p>
      <p class="rv-from"><span>From the transcript:</span> ${esc(s.from)}</p><div class="row">${s.kind === "ask" ? '<button type="button" class="btn ghost sm" data-vb-ask="draft">Still a draft</button><button type="button" class="btn ghost sm" data-vb-ask="sent">Sent today</button>'
        : s.kind === "action" ? '<button type="button" class="btn sm" data-vb-keep>Keep</button><button type="button" class="btn ghost sm" data-vb-keep>Edit</button>' : ""}<button type="button" class="btn ghost sm" data-vb-drop>${s.kind === "flag" ? "Checked" : "Discard"}</button></div></li>`).join("")}</ul>` : ""}</details>`;
  // The spoken action, before anything is added: correct it, then add it (or cancel).
  const checkAction = (x) => say(`<div class="vb-act" role="group" aria-labelledby="vb-a-h"><h3 id="vb-a-h">Check the action</h3>
    <label class="vb-lab" for="vb-a-t">What will happen?</label><input id="vb-a-t" value="${esc(x.text)}" maxlength="200">
    <p class="vb-lab" id="vb-a-w">Who does it?</p><div class="chips tap" role="group" aria-labelledby="vb-a-w">${owners.map(([k, w]) => `<button type="button" class="chip" data-vb-own="${k}" aria-pressed="${x.owner === k}">${esc(w)}</button>`).join("")}</div>
    <label class="vb-lab" for="vb-a-d">By when?</label><input id="vb-a-d" type="date" value="${esc(x.due)}">
    ${(x.asks ?? []).length ? `<p class="act-warn">${esc(x.asks.join(" "))}</p>` : ""}
    <div class="row"><button type="button" class="btn" data-vb="addact">Add to What we agreed</button><button type="button" class="btn ghost" data-vb="cancel">Cancel</button></div></div>`);

  // ---------- Listening ----------
  // Stop and Pause keep the words already said: they can arrive a moment later (on-device voice works them out after a pause).
  // drop: leaving the page, so nothing lands in a box on another screen.
  const stopRec = (drop) => { const r = rec; rec = null; clearInterval(tick); preview = ""; if (r) { r.onend = r.onerror = r.onstart = null; if (drop) r.onresult = null; try { drop ? r.abort() : r.stop(); } catch {} } };
  const listen = (kind) => {
    if (!SR) return toast("Voice isn't available in this browser. Type instead.");
    stopSpeaking(); stopRec(); paused = ""; mode = kind; state = "Waiting for the microphone…";
    const r = (rec = Object.assign(new SR(), { lang: "en-GB", continuous: kind === "dictate" || kind === "live", interimResults: true, maxAlternatives: 1 }));
    let cursor = 0;
    r.onstart = () => { state = "Listening"; started = Date.now(); tick = setInterval(() => { const t = el.querySelector(".vb-time"); if (t) t.textContent = fmt(); }, 1000); draw(); };
    r.onresult = (e) => { const p = transcriptParts(e.results, cursor); cursor = p.cursor; if (rec !== r) { if (p.final && (kind === "dictate" || kind === "live")) heard(kind, p.final); return; } // late words after Stop: kept; a late command: ignored
      preview = p.interim; if (p.final) heard(kind, p.final); else draw(); };
    r.onerror = (e) => { if (e.error === "aborted") return; const was = kind; stopRec(); mode = ""; if (was === "dictate" || was === "live") paused = was;
      say(`<p class="recap-state">Try again. ${e.error === "not-allowed" || e.error === "service-not-allowed" ? "The microphone is blocked: allow it in the browser, or type instead." : e.error === "network" ? (staysOnDevice() ? "The voice tool couldn't get ready: check the internet (only needed the first time)." : "The connection dropped.") : e.error === "no-speech" ? "No words came through." : "Speech stopped."} What came through is kept.</p>
        <div class="row"><button type="button" class="btn sm" data-vb="${was === "command" || was === "action" ? was : "resume"}">Try again</button><button type="button" class="btn ghost sm" data-vb="type">Type instead</button></div>`); };
    r.onend = () => { if (rec !== r) return; const was = mode; stopRec(); mode = ""; if (was === "dictate" || was === "live") paused = was; draw(); }; // a long silence ends it: Resume carries on
    draw();
    try { r.start(); } catch { stopRec(); mode = ""; say('<p class="recap-state">Try again. The microphone could not start.</p>'); }
  };
  const usable = (f) => f?.isConnected && f.matches?.(FIELD) && !f.readOnly && !f.disabled && !el.contains(f) && f.id !== "tell";
  const target = () => [document.activeElement, lastField].find(usable) ?? null;
  const append = (box, text) => { box.value += (box.value && !/\s$/.test(box.value) ? " " : "") + text; box.mic = true; box.dispatchEvent(new Event("input", { bubbles: true })); box.mic = false; box.dispatchEvent(new Event("change", { bubbles: true })); };
  // What was heard, by what the worker asked for: never a command unless they tapped Command.
  const heard = (kind, text) => {
    if (kind === "live") { V.lines.push({ id: `l${Date.now().toString(36)}${V.lines.length}`, who: "", text, at: new Date().toISOString() }); store(); return draw(); }
    if (kind === "dictate") {
      if (V.who === "worker") { L.tell = [String(L.tell ?? "").trim(), text].filter(Boolean).join(" "); const t = document.getElementById("tell"); if (t) { t.value = L.tell; t.dispatchEvent(new Event("input", { bubbles: true })); } store(); return say(`Added to your recap: “${esc(text)}”`); }
      const box = target();
      if (box) { append(box, text); return say(`Added to “${esc(box.labels?.[0]?.textContent?.trim() || "the box")}”. Check the words.`); }
      const k = act?.view?.() === "choose" ? pickFlow(text, FLOWS) : "";
      if (k) return say(`<p>Heard: “${esc(text)}”</p><div class="row"><button type="button" class="btn sm" data-vb-flow="${esc(k)}">Choose: ${esc(FLOWS[k].title)}</button><button type="button" class="btn ghost sm" data-vb="cancel">Not this</button></div>`);
      return say(`<p>Heard: “${esc(text)}”. Tap the box for their answer, then Dictate again.</p>`);
    }
    stopRec(); mode = "";
    if (kind === "action") { const x = spokenAction(text, { first, speaker: "worker", today: ctx.today }); if (!x.text) return say("No action heard. Tap Command and say Add an action again.");
      return act ? (act.propose(x), say("Check the action on the screen, then add it.")) : checkAction(x); }
    const cmd = matchCommand(text);
    if (cmd === "next") { act ? act.next() : ctx.onNext(); return say("Next question."); }
    if (cmd === "action") return listen("action");
    if (cmd === "readback") { act ? act.readBack() : ctx.onReadBack(); return say("Reading back what we agreed."); }
    if (cmd === "pause") return pause();
    say(`<p>Heard: “${esc(text)}”. That isn't a command. Say one of: ${COMMANDS.map(([, w]) => `“${w}”`).join(", ")}.</p>`);
  };
  const pause = () => { const was = rec && (mode === "dictate" || mode === "live") ? mode : paused || V.lastMode || ""; stopRec(); mode = ""; paused = was; if (!was) return say("Nothing was recording."); toast("Recording paused"); draw(); };

  // ---------- Taps ----------
  el.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const k = b.dataset.vb;
    if (b.dataset.vbWho) { V.who = b.dataset.vbWho; store(); return draw(); }
    if (k === "dictate") { if (mode === "dictate") return pause(); V.lastMode = "dictate"; out = ""; return listen("dictate"); }
    if (k === "command") { const was = rec && (mode === "dictate" || mode === "live") ? mode : ""; if (was) { stopRec(); paused = was; } out = ""; return listen("command"); }
    if (k === "action") return listen("action");
    if (k === "live") { if (mode === "live") return pause(); V.consentAsk = true; return draw(); }
    if (k === "liveno") { V.consentAsk = false; return draw(); }
    if (k === "livego") { V.consentAsk = false; V.liveOn = true; V.consent = { ...V.consent, at: new Date().toISOString() }; V.lastMode = "live"; store(); return listen("live"); }
    if (k === "pause") return pause();
    if (k === "resume") return listen(paused || V.lastMode || "dictate");
    if (k === "stop") { stopRec(); mode = ""; paused = ""; return say("Stopped. Review your text."); }
    if (k === "type") { out = ""; draw(); return (target() ?? document.getElementById("tell"))?.focus(); }
    if (k === "cancel") return say("");
    if (k === "addact") { const x = { text: el.querySelector("#vb-a-t").value.trim(), owner: el.querySelector("[data-vb-own][aria-pressed=true]")?.dataset.vbOwn ?? "", due: el.querySelector("#vb-a-d").value };
      if (!x.text) return el.querySelector("#vb-a-t").focus();
      ctx.onAction(x); return say(`✓ Added to What we agreed: ${esc(x.text)}`); }
    if (b.dataset.vbOwn) { el.querySelectorAll("[data-vb-own]").forEach((c) => c.setAttribute("aria-pressed", String(c === b))); return; }
    if (b.dataset.vbFlow) { act?.choose(b.dataset.vbFlow); return say(`✓ Chosen: ${esc(FLOWS[b.dataset.vbFlow].title)}`); }
    const row = b.closest("[data-vb-s]"), s = row && openSuggestions(V.lines, V.decided, { first, today: ctx.today }).find((x) => x.id === row.dataset.vbS);
    if (!s) return;
    if (b.hasAttribute("data-vb-drop")) { V.decided[s.id] = "dropped"; store(); return draw(); }
    if (b.dataset.vbAsk) { V.decided[s.id] = b.dataset.vbAsk; L.tell = [String(L.tell ?? "").trim(), `${s.from.replace(/[.!]?$/, ".")} ${STATUS_SAID[b.dataset.vbAsk]}`].filter(Boolean).join(" "); store(); return say(`✓ Added to your recap: ${esc(STATUS_SAID[b.dataset.vbAsk])}`); }
    if (b.hasAttribute("data-vb-keep")) { V.decided[s.id] = "kept"; store(); return act ? (act.propose(s), draw()) : checkAction(s); }
  });
  el.addEventListener("change", (e) => {
    const t = e.target;
    if (t.dataset.vbOk) { (V.consent ??= {})[t.dataset.vbOk] = t.checked ? new Date().toISOString() : ""; store(); return draw(); }
    const line = V.lines.find((l) => l.id === (t.dataset.vbSpeaker ?? t.dataset.vbLine));
    if (!line) return;
    if (t.dataset.vbSpeaker != null) line.who = t.value; else line.text = t.value.trim(); // a changed line drops its unchecked suggestions
    store(); draw();
  });
  // The box the tenant's answer goes into: the last one tapped on this screen (never the bar's own boxes).
  const onFocus = (e) => { if (e.target.matches?.(FIELD) && !el.contains(e.target) && e.target.id !== "tell") lastField = e.target; };
  document.addEventListener("focusin", onFocus);
  const end = () => { stopRec(true); stopSpeaking(); document.removeEventListener("focusin", onFocus); };
  addEventListener("hashchange", end, { once: true });
  addEventListener("pagehide", end, { once: true });
  draw();
  host.append(el);
  return {
    el, end,
    // Inside the shared activity: its own controls do Next, Read back, choosing a topic and the action editor.
    dock(dlg) { act = dlg?.voice ?? null; (dlg ?? host).append(el); el.classList.toggle("vb-in-act", !!dlg); draw(); },
  };
}
