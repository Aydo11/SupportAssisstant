// Worker-initiated dictation only. Provisional speech stays outside the saved draft.
export function transcriptParts(results, from = 0) {
  const final = [], interim = [];
  let cursor = from;
  for (let i = from; i < results.length; i++) {
    const text = results[i][0].transcript.trim();
    if (results[i].isFinal && i === cursor) {
      if (text) final.push(text);
      cursor++;
    } else if (text) interim.push(text);
  }
  return { final: final.join(" "), interim: interim.join(" "), cursor };
}

export const RECAP_MS = 5 * 60e3; // the worker's own recap after the visit: up to 5 minutes in all, with pauses
export function wireRecap(button, box, Recognition) {
  const card = button.closest("#tell-card");
  const status = card.querySelector("[data-voice-state]");
  const preview = card.querySelector("[data-voice-preview]");
  const timer = card.querySelector("[data-voice-time]");
  const label = button.querySelector("span");
  const fix = card.querySelector("[data-voice-fix]"); // Try again / Type instead, shown after a stop that was not the worker's
  if (fix) {
    fix.querySelector("[data-voice-retry]").onclick = () => button.onclick();
    fix.querySelector("[data-voice-type]").onclick = () => { box.readOnly = false; box.focus(); box.setSelectionRange?.(box.value.length, box.value.length); };
  }
  const doc = button.ownerDocument, fmt = (ms) => { const s = Math.floor(ms / 1000); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  // Pause and resume: one recap can run for RECAP_MS in all; after that the next tap starts a fresh one.
  let active, used = 0;
  button.onclick = () => {
    if (active) return active.stop();
    if (card.dataset.busy) return;
    const rec = new Recognition();
    Object.assign(rec, { lang: "en-GB", continuous: true, interimResults: true, maxAlternatives: 1 });
    let cursor = 0, added = false, stopping = false, timeout, tick, started = null;
    if (used >= RECAP_MS) used = 0;
    const observer = new MutationObserver(() => { if (!card.isConnected) cancel(); });
    const done = (message, trouble = false) => {
      if (active !== session) return;
      active = null;
      if (started != null) { used += Date.now() - started; started = null; }
      const full = used >= RECAP_MS;
      if (full) { message = "5 minutes is the most for one recap. Check your text: names, dates, amounts and exact words."; trouble = false; }
      clearInterval(tick);
      clearTimeout(timeout);
      observer.disconnect();
      doc.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", cancel);
      window.removeEventListener("hashchange", cancel);
      rec.onresult = rec.onend = rec.onstart = rec.onerror = null;
      delete card.dataset.listening;
      button.setAttribute("aria-pressed", "false");
      label.textContent = !box.value.trim() ? "Start voice recap" : used && !full ? "Resume voice recap" : "Add more by voice";
      preview.textContent = "";
      status.textContent = message;
      if (fix) fix.hidden = !trouble;
      box.readOnly = false;
    };
    const cancel = () => {
      done("Try again. Dictation stopped: what came through is kept.", true);
      try { rec.abort(); } catch {}
    };
    const visibility = () => { if (doc.hidden) cancel(); };
    const session = active = { stop() {
      if (stopping) return;
      stopping = true;
      status.textContent = "Finishing…";
      clearTimeout(timeout);
      timeout = setTimeout(cancel, rec.slow ? 60000 : 5000); // on-device voice works out the last words after Stop
      try { rec.stop(); } catch { cancel(); }
    }};
    card.dataset.listening = "true";
    button.setAttribute("aria-pressed", "true");
    box.readOnly = true;
    label.textContent = "Pause";
    if (fix) fix.hidden = true;
    status.textContent = "Waiting for the microphone…";
    timer.textContent = fmt(used);
    observer.observe(doc.body, { childList: true, subtree: true });
    doc.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", cancel);
    window.addEventListener("hashchange", cancel);
    timeout = setTimeout(cancel, 30000);
    rec.onstart = () => {
      if (stopping) return;
      clearTimeout(timeout);
      started = Date.now();
      status.textContent = "Listening";
      tick = setInterval(() => { timer.textContent = fmt(used + Date.now() - started); }, 1000);
      timeout = setTimeout(session.stop, RECAP_MS - used);
    };
    rec.onresult = e => {
      if (!card.isConnected) return cancel();
      const parts = transcriptParts(e.results, cursor);
      cursor = parts.cursor;
      preview.textContent = parts.interim;
      if (!parts.final) return;
      box.value += (box.value && !/\s$/.test(box.value) ? " " : "") + parts.final;
      added = true;
      box.mic = true;
      box.dispatchEvent(new Event("input", { bubbles: true }));
      box.mic = false;
      box.scrollTop = box.scrollHeight;
    };
    rec.onerror = e => done(e.error === "aborted" ? "Review your text" : ["not-allowed","service-not-allowed"].includes(e.error)
      ? "Try again. The microphone is blocked: allow it in the browser, or type instead."
      : e.error === "network" ? "Try again. The connection dropped: what came through is kept."
      : e.error === "no-speech" ? "Try again. No words came through."
      : "Try again. Speech stopped: what came through is kept.", e.error !== "aborted");
    rec.onend = () => done(added ? "Paused. Your words are saved on this phone. Check names, dates, amounts and exact words, or tap Resume to carry on." : "Try again. No words came through.", !added);
    try { rec.start(); } catch { cancel(); }
  };
}

// Ask the AI to read one version of the recap. The reply counts only if the worker is still on the same page and the recap
// is word for word what was sent: an edit, another session or another resident while it was out makes it stale.
// A failure keeps the recap as it is and the same text can be tried again. Only an "ok" version is marked as read.
export async function runRecap(text, call, still) {
  try {
    const x = await call(text);
    return still(text) ? { ok: true, x, read: text } : { stale: true };
  } catch (error) {
    return still(text) ? { failed: true, error } : { stale: true };
  }
}
