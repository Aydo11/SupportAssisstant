// The assistant chat: on a resident's file (their own assistant, reading that whole file as it is now) and on the dashboard
// (everything the signed-in person may see). The server works out the answer from the file (POST /api/assistant);
// anything it offers to do is a button the worker presses. It never signs, saves a note or changes a record by itself.
//
// Voice uses the browser's own speech recognition and speech synthesis. In Chrome (and some other browsers) speech
// recognition sends the audio to the browser maker's servers (Google for Chrome) to turn it into text. That is a
// data flow to a third party, so it must be covered in the DPIA before real resident details are spoken.
import { esc, post, jump } from "/aiui.js";

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const canSpeak = "speechSynthesis" in window;
const MAX = 40; // messages kept per chat in this tab (sessionStorage), so switching tabs keeps the conversation
const speakPref = () => localStorage.getItem("asst-speak"); // "on", "off", or unset: read out answers to spoken questions

// The reply read aloud: plain words only.
function say(text) {
  if (!canSpeak) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(String(text).replace(/\[Mock\]\s*/g, ""));
  u.lang = "en-GB";
  speechSynthesis.speak(u);
}

const bubble = (m, i) => m.from === "me" ? `<div class="asst-msg me"><div class="asst-bubble">${esc(m.text)}</div></div>`
  : `<div class="asst-msg ai"><span class="asst-av" aria-hidden="true">AI</span><div class="asst-bubble">
    ${m.error ? `<div class="alert" role="alert">${esc(m.error)}</div>` : `<div>${esc(m.reply)}</div>
    ${m.links?.length ? `<details class="asst-src"${m.links.length <= 4 ? " open" : ""}><summary>Sources and records (${m.links.length})</summary>${m.links.map((l) => `<a class="hit-row" href="${esc(l.href)}" data-hl="${esc(l.hl)}"><b>${esc(l.title)}</b>${l.text ? `<span class="muted">${esc(l.text)}</span>` : ""}</a>`).join("")}</details>` : ""}
    ${m.actions?.length ? `<div class="asst-acts">${m.actions.map((a, j) => a.done ? `<span class="pill soft">${esc(a.done)}</span>` : `<button type="button" class="btn sm${j ? " ghost" : ""}" data-act="${i}:${j}">${esc(a.label)}</button>`).join("")}${m.actions.some((a) => a.kind === "todo" && !a.done) ? `<button type="button" class="btn ghost sm" data-no="${i}">No thanks</button>` : ""}</div>` : ""}
    <div class="ai-check" role="note"><b>Check this.</b> ${esc(m.check)}</div>`}</div></div>`;

// el: an empty element. resident: the open file (or none for the dashboard). prompts: suggested questions.
export function assistantChat(el, { resident = null, prompts = [] } = {}) {
  const key = `asst:${resident?.id ?? "all"}`, first = resident?.name.split(" ")[0];
  let msgs = JSON.parse(sessionStorage.getItem(key) || "[]"), rec = null;
  el.innerHTML = `<section class="card asst" aria-label="Assistant">
    <div class="row between"><div><h2>${resident ? `${esc(first)}'s assistant` : "Assistant"}</h2>
      <div class="muted">${resident ? `Reads ${esc(first)}'s whole file as it is now: risks, plan, sessions, actions and proofs.` : "Ask about anyone you can see, like searching a drive. Answers link to the record."}</div></div>
      ${canSpeak ? `<button type="button" class="icon-btn asst-spk" aria-pressed="${speakPref() === "on"}" title="Read answers out loud" aria-label="Read answers out loud">${SPK}</button>` : ""}</div>
    <div class="asst-log" aria-live="polite"></div>
    <div class="chips asst-chips">${prompts.map((p) => `<button type="button" class="pill soft">${esc(p)}</button>`).join("")}</div>
    <form class="asst-form"><label class="sr" for="${key}-q">Message the assistant</label>
      <input id="${key}-q" autocomplete="off" placeholder="${SR ? "Type, or press the microphone and speak" : "Type a question"}">
      ${SR ? `<button type="button" class="icon-btn asst-mic" aria-pressed="false" aria-label="Speak your question">${MIC}</button>` : ""}
      <button class="btn">Send</button></form>
    ${SR ? "" : `<div class="muted asst-novoice">Voice is not available in this browser, so the microphone is hidden. Chrome, Edge or Safari can listen.</div>`}
    <div class="muted asst-note">AI never signs, saves or changes a record. It offers buttons; you decide.${SR ? " Speech may be sent to your browser's maker (Google in Chrome) to be turned into text." : ""}</div></section>`;
  const log = el.querySelector(".asst-log"), input = el.querySelector("input"), mic = el.querySelector(".asst-mic");
  const draw = (typing = false) => {
    log.innerHTML = msgs.map(bubble).join("") + (typing ? `<div class="asst-msg ai"><span class="asst-av" aria-hidden="true">AI</span><div class="asst-bubble asst-typing" aria-label="Thinking"><i></i><i></i><i></i></div></div>` : "")
      || `<div class="muted asst-empty">${resident ? `Ask anything about ${esc(first)}, or pick a question below.` : "Pick a question below, or ask your own."}</div>`;
    log.scrollTop = log.scrollHeight;
    sessionStorage.setItem(key, JSON.stringify(msgs.slice(-MAX)));
  };
  const send = async (text, spoken = false) => {
    text = text.trim();
    if (!text) return;
    input.value = "";
    msgs.push({ from: "me", text });
    draw(true);
    try { msgs.push({ from: "ai", ...(await post("/api/assistant", { message: text, ...(resident && { id: resident.id }) })) }); }
    catch (e) { msgs.push({ from: "ai", error: e.message }); }
    draw();
    const m = msgs.at(-1);
    if (m.reply && (speakPref() === "on" || (spoken && speakPref() !== "off"))) say(m.reply);
  };
  el.querySelector(".asst-form").onsubmit = (e) => { e.preventDefault(); send(input.value); };
  el.querySelectorAll(".asst-chips button").forEach((b) => (b.onclick = () => send(b.textContent)));
  el.querySelector(".asst-spk")?.addEventListener("click", (e) => {
    const on = e.currentTarget.getAttribute("aria-pressed") !== "true";
    localStorage.setItem("asst-speak", on ? "on" : "off");
    e.currentTarget.setAttribute("aria-pressed", on);
    if (!on) speechSynthesis.cancel();
  });
  // Hands-free: press the mic, speak, and the question is sent when you stop talking.
  if (mic) mic.onclick = () => {
    if (rec) return rec.stop();
    rec = new SR();
    Object.assign(rec, { lang: "en-GB", interimResults: true, maxAlternatives: 1 });
    let heard = "";
    rec.onresult = (e) => { heard = [...e.results].map((r) => r[0].transcript).join(""); input.value = heard; };
    rec.onerror = (e) => { input.placeholder = e.error === "not-allowed" ? "Microphone blocked: allow it in the browser to speak" : "Didn't catch that. Try again or type"; };
    rec.onend = () => { rec = null; mic.setAttribute("aria-pressed", "false"); mic.classList.remove("listening"); if (heard) send(heard, true); };
    mic.setAttribute("aria-pressed", "true");
    mic.classList.add("listening");
    if (canSpeak) speechSynthesis.cancel();
    rec.start();
  };
  log.addEventListener("click", async (e) => {
    const a = e.target.closest("a.hit-row"), act = e.target.closest("[data-act]"), no = e.target.closest("[data-no]");
    if (a) { e.preventDefault(); jump(a.getAttribute("href"), a.dataset.hl); }
    const outcome = (m, what, result) => post("/api/ai/outcome", { action: "assistant", outcome: result, what, residentId: resident?.id ?? "" }).catch(() => {});
    if (no) {
      const m = msgs[+no.dataset.no];
      m.actions.forEach((x) => x.kind === "todo" && (x.done = "Not added"));
      outcome(m, m.actions[0]?.text ?? "", "rejected");
      draw();
    }
    if (!act) return;
    const [i, j] = act.dataset.act.split(":").map(Number), m = msgs[i], x = m.actions[j];
    if (x.kind === "link") { outcome(m, x.label, "accepted"); location.hash = x.href; return; }
    if (x.kind === "todo") {
      act.disabled = true;
      try { await post("/api/mytodos", { op: "add", text: x.text }); x.done = "Added to your to-do list"; outcome(m, x.text, "accepted"); }
      catch (err) { x.done = `Not added: ${err.message}`; }
      draw();
    }
  });
  draw();
}

const MIC = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>`;
const SPK = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/></svg>`;
