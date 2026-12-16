// Speak instead of typing into a box. Typing always works.
// SR: the voice engine this worker chose in Settings (stt.js): Pathway's own, on this device, unless they picked Browser voice.
// Shared by the session screen, "Tell me about the visit", the assistant and the ✨ AI box. A live binding: refreshSR() after
// a change in Settings, and the next page drawn uses the new engine.
import { wireRecap } from "./recap.js";
import { engineSR } from "./stt.js";
export let SR = engineSR();
export const refreshSR = () => (SR = engineSR());
export const MIC = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>`;
export const micBtn = (id, what) => (SR ? `<button type="button" class="icon-btn lv-mic" data-mic="${id}" aria-pressed="false" aria-label="${what}">${MIC}</button>` : "");
export function wireMics(el, toast = () => {}) {
  const voice = el.querySelector("[data-voice-start]");
  if (voice && SR) wireRecap(voice, el.querySelector("#tell"), SR);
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
