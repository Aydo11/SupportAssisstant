// Speak instead of typing into a box. Typing always works.
// SR: the voice engine this worker chose in Settings (stt.js): Pathway's own, on this device, unless they picked Browser voice.
// Shared by the session screen, "Tell me about the visit", the assistant and the ✨ AI box. A live binding: refreshSR() after
// a change in Settings, and the next page drawn uses the new engine.
import { wireRecap } from "./recap.js";
import { engineSR, isIos } from "./stt.js";
export let SR = engineSR();
export const refreshSR = () => (SR = engineSR());
export const MIC = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>`;
export const micBtn = (id, what) => (SR ? `<button type="button" class="icon-btn lv-mic" data-mic="${id}" aria-pressed="false" aria-label="${what}">${MIC}</button>` : "");
// The talking bar under a box while the microphone is on: "Listening" with bars that move with the voice, then
// "Writing your words…" until they arrive. The level is read here on the device and never kept or sent.
export function talkBar(after) {
  const bar = Object.assign(document.createElement("div"), { className: "mic-bar", role: "status" });
  bar.innerHTML = `<span class="mic-dot" aria-hidden="true"></span><b>Listening</b><span class="mic-lvl" aria-hidden="true">${"<i></i>".repeat(5)}</span><span class="muted">Speak now. Tap the microphone to stop.</span>`;
  after.after(bar);
  let stream, ctx, raf = 0;
  if (!isIos()) navigator.mediaDevices?.getUserMedia?.({ audio: true }).then((s) => {
    if (!bar.isConnected) return s.getTracks().forEach((t) => t.stop());
    stream = s; ctx = new AudioContext(); const an = ctx.createAnalyser(), d = new Uint8Array(an.fftSize = 256), bars = [...bar.querySelectorAll("i")];
    ctx.createMediaStreamSource(s).connect(an);
    const tick = () => { an.getByteTimeDomainData(d); const v = Math.min(1, Math.max(...d.map((x) => Math.abs(x - 128))) / 50);
      bars.forEach((b, i) => (b.style.transform = `scaleY(${0.25 + v * (0.5 + 0.5 * Math.abs(Math.sin(Date.now() / 120 + i)))})`)); raf = requestAnimationFrame(tick); };
    tick();
  }).catch(() => {}); // no level is fine: the words still say it is listening (iPhones: a second use of the microphone can cut off the first)
  const quiet = () => { cancelAnimationFrame(raf); stream?.getTracks().forEach((t) => t.stop()); ctx?.close(); };
  return {
    writing: () => { quiet(); bar.classList.add("writing"); bar.innerHTML = `<span class="mic-spin" aria-hidden="true"></span><b>Writing your words…</b>`; },
    done: () => { quiet(); bar.remove(); },
  };
}
export function wireMics(el, toast = () => {}) {
  const voice = el.querySelector("[data-voice-start]");
  if (voice && SR) wireRecap(voice, el.querySelector("#tell"), SR);
  el.querySelectorAll("[data-mic]").forEach((m) => (m.onclick = () => {
    const box = el.querySelector(`#${m.dataset.mic}`);
    if (m.rec) return m.rec.stop();
    const rec = (m.rec = Object.assign(new SR(), { lang: "en-GB", interimResults: true, maxAlternatives: 1 })), was = box.value.trim();
    rec.onresult = (e) => { const words = [...e.results].map((x) => x[0].transcript).join("").trim(); // data-quote: the button that lets the resident talk, so these are their own words
      box.value = `${was}${was ? " " : ""}${"quote" in m.dataset && words ? `“${words}”` : words}`; box.mic = true; box.dispatchEvent(new Event("input", { bubbles: true })); box.mic = false; }; // saved like typing, and counted as their words
    rec.onerror = (e) => toast(/not-allowed/.test(e.error) ? "The microphone is blocked here. Type instead, or tap the microphone on your keyboard." : "Didn't catch that. Try again or type.");
    const bar = talkBar(m.parentElement.contains(box) ? m.parentElement : box.closest(".lv-in") ?? box), stop = rec.stop.bind(rec);
    rec.stop = () => { bar.writing(); stop(); }; // on this device the words are written after the last pause: say so
    rec.onend = () => { bar.done(); m.rec = null; m.setAttribute("aria-pressed", "false"); m.classList.remove("listening"); box.focus(); };
    m.setAttribute("aria-pressed", "true"); m.classList.add("listening");
    rec.start();
  }));
}
