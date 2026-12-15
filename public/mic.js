// Speak instead of typing: the browser's own speech recognition into a box (Chrome, Edge, Safari). Typing always works.
// Shared by the session screen and "Tell me about the visit" (the same recognition as the assistant and the ✨ AI box).
import { wireRecap } from "./recap.js";
export const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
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
