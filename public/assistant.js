// The assistant chat: on a resident's file (their own assistant, reading that whole file as it is now) and on the dashboard
// (everything the signed-in person may see). The server works out the answer from the file (POST /api/assistant);
// anything it offers to do is a button the worker presses. It never signs, saves a note or changes a record by itself.
// Chats are saved on the server for the signed-in person only, like Claude: a list (sidebar on a laptop, History on a
// phone), New chat, and every old chat reopens as it was. Within one chat the assistant remembers the last few questions.
//
// Voice: speech to text is Pathway's own voice tool on this device (stt.js), unless the worker picked "Browser voice" in
// Settings. Browser voice in Chrome (and some other browsers) sends the audio to the browser maker's servers (Google for
// Chrome): a data flow to a third party, so it must be covered in the DPIA before real resident details are spoken.
// Answers are read aloud with a UK English voice made on the device where there is one.
import { ask } from "/ask.js";
import { esc, post, jump, quickAsks, quickAnswers, aiTrouble } from "/aiui.js";
import { GUIDES } from "/help.js";
import { playWalk } from "/walk.js";
import { boxAi } from "/boxai.js";
import { aiWorking } from "/working.js";
import { openMaterial } from "/materialview.js";
import { pageContext, canTarget, planApply, MAX_BOXES, asstAuto, asstBig } from "/pagectx.js";
import { museKey, museMode, museBlocked, museAuto, museOnDemand, showSparks, pauser, useSpark, stripHtml } from "/muse.js";
import { user } from "/shell.js";

import { SR } from "/mic.js";
import { ukUtterance, staysOnDevice } from "/stt.js";
const canSpeak = "speechSynthesis" in window;
const speakPref = () => localStorage.getItem("asst-speak"); // "on", "off", or unset: read out answers to spoken questions

// The reply read aloud: plain words only.
function say(text) {
  if (!canSpeak) return;
  speechSynthesis.cancel();
  const u = ukUtterance(String(text).replace(/\[Mock\]\s*/g, ""), 1);
  speechSynthesis.speak(u);
}

// A proposed change: before and after, and Apply / Not now. Nothing is saved until Apply. A late entry's words and
// reason, and a task's reason, can be edited first; everything else comes from the saved proposal on the server.
// Elaborate's questions under a reply or a box change, as quick answers (aiui.js). A saved chat reopened shows them as plain questions.
const asks = (qs, off, i) => (!qs?.length ? "" : off ? `<div class="el-ask">${qs.map((q) => `<div>• ${esc(q)}</div>`).join("")}</div>` : `<div data-qa-i="${i}">${quickAsks(qs)}</div>`);
const FIELD = { text: "The words to add", reason: "Reason (needed)", line: "How they are, in your words (goes in the log)" };
// A sheet the assistant made (a budget, a coping plan…): Preview, Change the words, then Save to Materials. Not saved until Save.
const matCard = (a, i, j) => `<div class="asst-edit asst-mat"><div class="label">${esc(a.label)}</div>
  <div><b>${esc((a.edited ?? a.material).title)}</b> <span class="muted">· ${esc(a.material.name)}</span></div>
  <div><span class="pill ${a.material.source === "ai" ? "AMBER" : "soft"}">${a.material.source === "ai" ? "AI-made, check before use" : "Pathway template"}${a.edited ? " · changed by you" : ""}</span></div>
  ${a.done ? `<span class="pill soft">${esc(a.done)}</span>` : `<div class="asst-acts"><button type="button" class="btn ghost sm" data-mprev="${i}:${j}">Preview</button><button type="button" class="btn ghost sm" data-mchange="${i}:${j}">Change</button>
  <button type="button" class="btn sm" data-apply="${i}:${j}">Save to Materials</button><button type="button" class="btn ghost sm" data-notnow="${i}:${j}">Not now</button></div>`}</div>`;
const editCard = (a, i, j) => a.material ? matCard(a, i, j) : `<div class="asst-edit"><div class="label">${esc(a.label)}</div>
  <div class="asst-ba"><div><span class="muted">${a.route === "POST /api/late-entry" ? "Signed note (stays as it is)" : "Before"}</span><div class="${a.route === "POST /api/late-entry" ? "asst-kept" : "asst-before"}">${a.before ? esc(a.before) : '<span class="muted">(empty)</span>'}</div></div>
  <div><span class="muted">After</span>${a.fields?.includes("text") && !a.done ? "" : `<div class="asst-after">${esc(a.after)}</div>`}
  ${a.done ? "" : (a.fields ?? []).map((k) => `<label class="asst-field">${FIELD[k] ?? k}<textarea rows="${k === "text" ? 3 : 2}" data-field="${k}">${esc(k === "text" ? a.after : a.body?.[k] ?? "")}</textarea></label>`).join("")}</div></div>
  ${a.route === "POST /api/late-entry" ? '<div class="muted">Added as a LATE ENTRY dated today in your name. The signed note stays as it is.</div>' : ""}
  ${a.problem && !a.done ? `<div class="alert" role="alert">Skipped: ${esc(a.problem)}</div>` : ""}
  ${asks(a.done ? null : a.questions, false, i)}
  ${a.done ? `<span class="pill soft">${esc(a.done)}</span>` : `<div class="asst-acts"><button type="button" class="btn sm" data-apply="${i}:${j}">Apply</button><button type="button" class="btn ghost sm" data-notnow="${i}:${j}">Not now</button></div>`}</div>`;

const bubble = (m, i) => m.from === "me" ? `<div class="asst-msg you"><div class="asst-bubble">${esc(m.text)}</div></div>`
  : `<div class="asst-msg ai"><span class="asst-av" aria-hidden="true">AI</span><div class="asst-bubble">
    ${m.error ? `<div class="alert" role="alert">${esc(m.error)}</div>` : `<div class="asst-reply">${esc(m.reply)}</div>${m.coach ? asks(m.questions, m.qaDone, i).replace(">Add and rewrite<", ">Now answer me<") : asks(m.questions, m.qaDone || !m.req, i)}
    ${m.links?.length ? `<details class="asst-src"${m.links.length <= 4 ? " open" : ""}><summary>Sources and records (${m.links.length})</summary>${m.links.map((l) => `<a class="hit-row" href="${esc(l.href)}" data-hl="${esc(l.hl)}"><b>${esc(l.title)}</b>${l.text ? `<span class="muted">${esc(l.text)}</span>` : ""}</a>`).join("")}</details>` : ""}
    ${(m.actions ?? []).some((a) => a.kind === "edit") ? `<div class="asst-edits">${(m.actions ?? []).map((a, j) => (a.kind === "edit" ? editCard(a, i, j) : "")).join("")}
      ${(m.actions ?? []).filter((a) => isBox(a) && !a.done).length > 1 ? `<button type="button" class="btn sm" data-applyall="${i}">Apply all (${m.actions.filter((a) => isBox(a) && !a.done).length})</button>` : ""}</div>` : ""}
    ${m.actions?.some((a) => a.kind !== "edit") ? `<div class="asst-acts">${m.actions.map((a, j) => a.kind === "edit" ? "" : a.done ? `<span class="pill soft">${esc(a.done)}</span>` : `<button type="button" class="btn sm${j ? " ghost" : ""}" data-act="${i}:${j}">${esc(a.label)}</button>`).join("")}${m.actions.some((a) => a.kind === "todo" && !a.done) ? `<button type="button" class="btn ghost sm" data-no="${i}">No thanks</button>` : ""}</div>` : ""}
    <div class="ai-check" role="note"><b>Check this.</b> ${esc(m.check)}</div>`}</div></div>`;

// A box edit, and which chosen box it is for (older saved chats said true for the one box).
const isBox = (a) => a.kind === "edit" && a.box != null && a.box !== false;
const boxAt = (a) => (a.box === true ? 0 : a.box);
const when = (iso) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(new Date(iso).getFullYear() !== new Date().getFullYear() && { year: "numeric" }) });

// el: an empty element. resident: the open file (or none for the dashboard). prompts: suggested questions.
// context(): what the page knows (the box being typed in, the note on screen). pageBox: that box, for an Apply.
// pageOnly: the RSL and the managing agent: help with the page only, no residents and no saved chats.
// targets: the boxes chosen on the page for the AI to write in ({ list, remove, clear, pick }), on the floating panel only.
export function assistantChat(el, { resident = null, prompts = [], context = () => ({}), pageBox = null, onClose = null, pageOnly = false, targets = null, helper = null } = {}) {
  // helper: the page's own helper ({ key, title, sub }, helperFor below). Each helper keeps its own open chat.
  const place = resident?.id ?? "", key = `asst-chat:${place || "all"}${helper?.key ? `:${helper.key}` : ""}`, first = resident?.name.split(" ")[0];
  let chatId = sessionStorage.getItem(key) || "", title = "", msgs = [], list = [], rec = null;
  el.innerHTML = `<section class="card asst" aria-label="Assistant">
    <div class="row between asst-head"><div><h2>${esc(helper?.title ?? "Pathway AI")}</h2>
      <div class="muted">${helper?.sub ? esc(helper.sub) : pageOnly ? "Help with the page you are on: what it is for and how to use it." : resident ? `Reads ${esc(first)}'s whole file as it is now: risks, plan, sessions, actions and proofs.` : "Ask about anyone you can see, like searching a drive. Answers link to the record."}</div></div>
      <div class="row asst-tools"><button type="button" class="btn ghost sm asst-hist" aria-expanded="false"${pageOnly ? " hidden" : ""}>History</button><button type="button" class="btn ghost sm asst-new">New chat</button>
      ${canSpeak ? `<button type="button" class="icon-btn asst-spk" aria-pressed="${speakPref() === "on"}" title="Read answers out loud" aria-label="Read answers out loud">${SPK}</button>` : ""}${onClose ? '<button type="button" class="btn ghost sm asst-close">Hide assistant</button>' : ""}</div></div>
    <div class="asst-body">
      <aside class="asst-side" aria-label="Your chats"><label class="sr" for="${key}-s">Search your chats</label><input id="${key}-s" type="search" placeholder="Search chats" autocomplete="off"><div class="asst-list"></div></aside>
      <div class="asst-main">
        <div class="row between asst-title" hidden><b class="asst-name"></b><span class="row"><button type="button" class="btn ghost sm asst-ren">Rename</button><button type="button" class="btn ghost sm asst-del">Delete</button></span></div>
        <div class="asst-log" aria-live="polite"></div>
        ${targets ? `<div class="asst-targets" aria-label="Boxes the AI writes in"></div>` : ""}
        <div class="chips asst-chips">${prompts.map((p) => `<button type="button" class="pill soft">${esc(p)}</button>`).join("")}</div>
        <form class="asst-form"><label class="sr" for="${key}-q">Message the AI</label>
          <input id="${key}-q" autocomplete="off" placeholder="${SR ? "Type, or press the microphone and speak" : "Type a question"}">
          ${SR ? `<button type="button" class="icon-btn asst-mic" aria-pressed="false" aria-label="Speak your question">${MIC}</button>` : ""}
          <button class="btn">Send</button></form>
        ${pageOnly ? "" : `<button type="button" class="btn quiet sm asst-think" aria-pressed="false" title="I ask you 1 or 2 questions first, to help you think it through">Think it through with me</button>`}
        ${SR ? "" : `<div class="muted asst-novoice">Voice is not available in this browser, so the microphone is hidden. A recent Chrome, Edge, Safari or Firefox can listen.</div>`}
        <div class="muted asst-note">${pageOnly ? "Page help is not saved as a chat." : "Your chats are saved for you only."} AI never signs, saves or changes a record: it offers buttons and you decide.${!SR ? "" : staysOnDevice() ? " Speech is turned into text on this device: no sound is sent anywhere." : " Speech may be sent to your browser's maker (Google in Chrome) to be turned into text."}</div></div></div></section>`;
  const $ = (s) => el.querySelector(s), box = $(".asst"), log = $(".asst-log"), input = $(".asst-form input"), mic = $(".asst-mic"), search = $(".asst-side input");
  const drawList = () => {
    const q = search.value.trim().toLowerCase(), shown = list.filter((c) => !q || c.title.toLowerCase().includes(q));
    $(".asst-list").innerHTML = shown.map((c) => `<button type="button" class="asst-item" data-chat="${esc(c.id)}"${c.id === chatId ? ' aria-current="true"' : ""}><span>${esc(c.title)}</span><span class="muted">${esc(when(c.updated))} · ${c.count} ${c.count === 1 ? "question" : "questions"}</span></button>`).join("")
      || `<div class="muted">${list.length ? "No chats match." : "No saved chats yet."}</div>`;
    box.classList.toggle("no-chats", !list.length); // no empty sidebar until there is a chat to list
  };
  // The list only (titles and dates), never every message, so old chats never slow the page.
  const loadList = async () => { if (pageOnly) return drawList(); try { const res = await fetch(`/api/assistant/chats${place ? `?resident=${encodeURIComponent(place)}` : ""}`); list = res.ok ? await res.json() : []; } catch { list = []; } drawList(); };
  const draw = (typing = false) => {
    $(".asst-title").hidden = !chatId;
    $(".asst-name").textContent = title;
    log.innerHTML = msgs.map(bubble).join("") + (typing ? `<div class="asst-msg ai"><span class="asst-av" aria-hidden="true">AI</span><div class="asst-bubble asst-wait"></div></div>` : "")
      || `<div class="asst-empty"><span class="ai-orb still" aria-hidden="true">${SPARK}</span><b>${pageOnly ? "Stuck? Ask me about this page" : resident ? `Ask me anything about ${esc(first)}` : "Ask me about your residents"}</b><span class="muted">${resident ? "I read their whole file and link every answer to the record." : "Pick a question below, or type your own."}</span></div>`;
    const wait = log.querySelector(".asst-wait"); if (wait) aiWorking(wait, ["Reading the file…", "Finding the answer…", "Checking it against the record…"], { compact: true });
    log.scrollTop = log.scrollHeight;
  };
  const setChat = (id) => { chatId = id; id ? sessionStorage.setItem(key, id) : sessionStorage.removeItem(key); };
  const openChat = async (id) => {
    setChat(id);
    msgs = [];
    title = "";
    if (id) {
      const res = await fetch(`/api/assistant/chat?chat=${encodeURIComponent(id)}`);
      if (!res.ok) setChat(""); // deleted, or no longer allowed: start fresh
      else {
        const c = await res.json();
        title = c.title;
        msgs = c.turns.flatMap((t, i) => t.hidden ? [{ from: "ai", error: "Hidden: this part was about a resident you can no longer see." }] : [{ from: "me", text: t.q }, { from: "ai", ...t.out, turn: i }]);
      }
    }
    box.classList.remove("show-side");
    $(".asst-hist").setAttribute("aria-expanded", "false");
    draw();
    drawList();
  };
  const send = async (text, spoken = false) => {
    text = text.trim();
    if (!text) return;
    await loading; // a question asked as the panel opens (the "Need a hand?" bubble) waits for the saved chat to load
    input.value = "";
    if (thinking()) return coach(text);
    msgs.push({ from: "me", text });
    draw(true);
    const els = pageBox?.snapshot?.() ?? []; // the boxes as asked about: an Apply writes into these, and only if unchanged
    try {
      const req = { ...context(), message: text, ...(resident && { id: resident.id }) };
      const a = await post("/api/assistant", { ...req, ...(chatId && { chatId }) });
      if (a.chatId !== chatId) { setChat(a.chatId); title = a.title; }
      msgs.push({ from: "ai", ...a, els, req });
      loadList();
    } catch (e) { msgs.push({ from: "ai", error: aiTrouble(e) }); }
    draw();
    if (el.closest(".asst-panel")) [...log.querySelectorAll(".asst-msg.you")].at(-1)?.scrollIntoView({ block: "start" }); // on a phone the whole sheet scrolls: show the question and its answer
    const m = msgs.at(-1);
    if (m.reply?.length > 500) el.dispatchEvent(new Event("asst-long", { bubbles: true })); // a plan to read, not a line: open the bigger window
    if (m.reply && (speakPref() === "on" || (spoken && speakPref() !== "off"))) say(m.reply);
  };
  $(".asst-form").onsubmit = (e) => { e.preventDefault(); send(input.value); };
  // Think it through with me (the muse): 1 or 2 coaching questions back first, as quick answers. Add and answer, or Skip,
  // then the question goes to the normal chat with the answers. Optional: the normal chat is unchanged when it is off.
  const think = $(".asst-think"), thinking = () => think?.getAttribute("aria-pressed") === "true";
  if (think) think.onclick = () => { const on = !thinking(); think.setAttribute("aria-pressed", on); input.placeholder = on ? "What do you want to think through?" : SR ? "Type, or press the microphone and speak" : "Type a question"; input.focus(); };
  const coach = async (text) => {
    msgs.push({ from: "me", text });
    draw(true);
    try {
      const { questions } = await post("/api/muse", { want: "coach", message: text, page: context().page, ...(resident && { id: resident.id }) });
      if (!questions.length) { msgs.pop(); think.setAttribute("aria-pressed", "false"); return send(text); }
      msgs.push({ from: "ai", reply: "Before I answer, have a think. Answer below if you like, or Skip.", questions, coach: text, req: {}, check: "These questions are only to help you think. You decide." });
    } catch (e) { msgs.push({ from: "ai", error: aiTrouble(e) }); }
    draw();
  };
  // One chip per chosen box, each with its own ✕, Clear all, and Pick a box (the way to choose on a phone or by keyboard).
  const drawTargets = (note = "") => {
    const t = $(".asst-targets"), list = targets?.list() ?? [];
    if (!t) return;
    t.innerHTML = `${list.map((b, k) => `<span class="pill asst-tchip"><span title="${esc(b.label)}">${k ? "" : "Writing in: "}${esc(b.label)}</span><button type="button" class="asst-tx" data-untarget="${k}" aria-label="Stop writing in ${esc(b.label)}">✕</button></span>`).join("")}
      ${list.length > 1 ? `<button type="button" class="btn ghost sm" data-untarget="all">Clear all</button>` : ""}<button type="button" class="btn ghost sm" data-pick>${list.length ? "Pick more boxes" : "Pick a box"}</button>
      ${note ? `<div class="warn-text" role="status">${esc(note)}</div>` : list.length ? "" : `<span class="muted">Or click a box on the page. On a keyboard: Alt+Enter in a box.</span>`}`;
  };
  $(".asst-targets")?.addEventListener("click", (e) => {
    const u = e.target.closest("[data-untarget]");
    if (u) return u.dataset.untarget === "all" ? targets.clear() : targets.remove(+u.dataset.untarget);
    if (e.target.closest("[data-pick]")) targets.pick();
  });
  drawTargets();
  const setPrompts = (list) => { $(".asst-chips").innerHTML = list.map((p) => `<button type="button" class="pill soft">${esc(p)}</button>`).join(""); };
  $(".asst-chips").onclick = (e) => { const b = e.target.closest("button"); if (b) send(b.textContent); };
  $(".asst-new").onclick = () => { openChat(""); input.focus(); };
  if (onClose) $(".asst-close").onclick = onClose;
  $(".asst-hist").onclick = (e) => { const on = box.classList.toggle("show-side"); e.currentTarget.setAttribute("aria-expanded", on); if (on) search.focus(); };
  search.oninput = drawList;
  $(".asst-list").onclick = (e) => { const b = e.target.closest("[data-chat]"); if (b) openChat(b.dataset.chat); };
  $(".asst-ren").onclick = async () => {
    const t = await ask({ title: "Rename this chat", input: title, ok: "Save" });
    if (!t) return;
    try { await post("/api/assistant/chats", { op: "rename", chatId, title: t }); title = t; draw(); loadList(); } catch (e) { alert(e.message); }
  };
  $(".asst-del").onclick = async () => {
    if (!(await ask({ title: "Delete this chat?", text: `"${title}" will go from your list.\nThe record of what you asked stays in the AI activity log. Nothing in the resident's file changes.`, ok: "Delete chat", cancel: "Keep it", danger: true }))) return;
    try { await post("/api/assistant/chats", { op: "delete", chatId }); await openChat(""); loadList(); } catch (e) { alert(e.message); }
  };
  $(".asst-spk")?.addEventListener("click", (e) => {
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
    rec.onerror = (e) => {
      const msg = { "not-allowed": "The microphone is blocked here. Allow it in your browser (the lock by the address), or open Pathway in Chrome or Edge, or tap the microphone on your phone's keyboard.", "service-not-allowed": "This browser can't turn speech into text. Use Chrome or Edge, or your phone keyboard's microphone.", network: staysOnDevice() ? "The voice tool couldn't get ready. It needs the internet the first time only. Type instead for now." : "Speech needs internet in this browser. Check your signal, or type instead.", "audio-capture": "No microphone found. Plug one in, or type instead." }[e.error];
      input.placeholder = msg ? "Microphone not available: type instead" : "Didn't catch that. Try again or type";
      const form = el.querySelector(".asst-form"), say = form.nextElementSibling?.classList.contains("asst-mic-msg") ? form.nextElementSibling : form.insertAdjacentElement("afterend", Object.assign(document.createElement("div"), { className: "warn-text asst-mic-msg", role: "status" }));
      say.textContent = msg || "";
    };
    rec.onend = () => { rec = null; mic.setAttribute("aria-pressed", "false"); mic.classList.remove("listening"); if (heard) send(heard, true); };
    mic.setAttribute("aria-pressed", "true");
    mic.classList.add("listening");
    if (canSpeak) speechSynthesis.cancel();
    rec.start();
  };
  log.addEventListener("click", async (e) => {
    const qa = e.target.closest("[data-qa-go],[data-qa-skip]");
    if (qa) { // quick answers to Elaborate's questions: Add and rewrite, or Skip (keep this version)
      const i = +qa.closest("[data-qa-i]").dataset.qaI, m = msgs[i];
      if (!m.req) return;
      if (m.coach) { // Think it through: now the real question, with whatever the worker answered
        const a = "qaSkip" in qa.dataset ? [] : quickAnswers(qa.closest(".qa"));
        m.qaDone = true; think.setAttribute("aria-pressed", "false");
        return send(`${m.coach}${a.map((x) => `\n${x.q} ${x.a}`).join("")}`.slice(0, 500));
      }
      if ("qaSkip" in qa.dataset) { m.qaDone = true; return draw(); }
      const a = quickAnswers(qa.closest(".qa"));
      return a.length ? rewrite(i, a) : qa.closest(".qa").querySelector("[data-qa]").focus();
    }
    const a = e.target.closest("a.hit-row"), act = e.target.closest("[data-act]"), no = e.target.closest("[data-no]"), ap = e.target.closest("[data-apply],[data-notnow]");
    const all = e.target.closest("[data-applyall]");
    const mp = e.target.closest("[data-mprev],[data-mchange]");
    if (mp) { // Preview reads the sheet; Change edits its words here. Neither saves anything.
      const [i, j] = (mp.dataset.mprev ?? mp.dataset.mchange).split(":").map(Number), x = msgs[i].actions[j], change = "mchange" in mp.dataset;
      const dlg = openMaterial(x.edited ?? x.material, { first: resident?.name.split(" ")[0] ?? "", services: x.services ?? [], toast: (t) => pageBox?.say?.(t),
        ...(change ? { draft: { saveLabel: "Done changing", savedText: "Changed. Press Save to Materials to keep it.", onEdit: (m) => { x.edited = m; draw(); }, onSave: async () => {} } } : { preview: true }) });
      if (change) dlg.querySelector("#mt-edit")?.click();
      dlg.addEventListener("close", () => el.querySelector(`[data-${change ? "mchange" : "mprev"}="${i}:${j}"]`)?.focus());
      return;
    }
    if (all) { // each box checked on its own: one that fails is skipped with its reason, the others still apply
      const m = msgs[+all.dataset.applyall];
      all.disabled = true;
      const plan = planApply(m.actions.map((x, j) => ({ j, x, before: x.before, box: boxAt(x) })).filter(({ x }) => isBox(x) && !x.done), (m.els ?? []).map((b) => ({ connected: b.isConnected, value: b.value })));
      for (const { j, x, problem } of plan) {
        x.problem = problem;
        if (problem) continue;
        try { const res = await post("/api/assistant/apply", { chatId, turn: m.turn, action: j, decision: "yes", fields: {} }); pageBox.write(m.els[boxAt(x)], res.after); x.done = res.done; } catch (err) { x.problem = err.message; }
      }
      const done = plan.filter((p) => !p.x.problem).length;
      pageBox.say?.(`${done} of ${plan.length} boxes changed.${done < plan.length ? " The others were skipped: see why under each." : ""}`);
      return draw();
    }
    if (ap) {
      const [i, j] = (ap.dataset.apply ?? ap.dataset.notnow).split(":").map(Number), m = msgs[i], x = m.actions[j], card = ap.closest(".asst-edit");
      const fields = Object.fromEntries([...card.querySelectorAll("[data-field]")].map((f) => [f.dataset.field, f.value]));
      if (x.material && x.edited) fields.sheet = x.edited; // the worker's changed words; the server checks the sheet again
      const yes = "apply" in ap.dataset, warn = (t) => { card.querySelector(".alert")?.remove(); card.insertAdjacentHTML("beforeend", `<div class="alert" role="alert">${esc(t)}</div>`); };
      // A box change is checked on the page first: the box must still be there, holding what it held when asked.
      const target = isBox(x) ? m.els?.[boxAt(x)] : null;
      const problem = yes && isBox(x) && planApply([{ before: x.before, box: 0 }], target ? [{ connected: target.isConnected, value: target.value }] : [])[0].problem;
      if (problem) return warn(problem);
      ap.disabled = true;
      try {
        const res = await post("/api/assistant/apply", { chatId, turn: m.turn, action: j, decision: yes ? "yes" : "no", fields });
        if (yes && res.box) pageBox.write(target, res.after);
        x.done = res.done;
        draw();
      } catch (err) { ap.disabled = false; warn(err.message); }
      return;
    }
    if (a) { e.preventDefault(); jump(a.getAttribute("href"), a.dataset.hl); }
    const outcome = (what, result) => post("/api/ai/outcome", { action: "assistant", outcome: result, what, residentId: resident?.id ?? "" }).catch(() => {});
    // A pressed button is remembered in the saved chat, so it shows as done when the chat is reopened.
    const keep = (m, j) => post("/api/assistant/chats", { op: "acted", chatId, turn: m.turn, action: j, done: m.actions[j].done }).catch(() => {});
    if (no) {
      const m = msgs[+no.dataset.no];
      m.actions.forEach((x, j) => x.kind === "todo" && ((x.done = "Not added"), keep(m, j)));
      outcome(m.actions[0]?.text ?? "", "rejected");
      draw();
    }
    if (!act) return;
    const [i, j] = act.dataset.act.split(":").map(Number), m = msgs[i], x = m.actions[j];
    if (x.kind === "link") { outcome(x.label, "accepted"); location.hash = x.href; return; }
    // The plan after a hard session: into Write your own on Get ready (app.js chooseFocus), to change and build.
    if (x.kind === "plan") { outcome(x.label, "accepted"); sessionStorage.setItem(`ownPlan:${x.residentId}`, x.text); $(".asst-min")?.click(); /* as if they closed it, or the next page opens it again over the plan */ const to = `#/prep/${x.residentId}/focus`; if (location.hash === to) dispatchEvent(new HashChangeEvent("hashchange")); else location.hash = to; return; }
    // Page help: go to the missing box, or play the matching walkthrough. The panel closes so the screen can be seen.
    if (x.kind === "jump") { outcome(x.label, "accepted"); onClose?.(); goTo(x.href, x.focus); return; }
    if (x.kind === "walk") { const g = GUIDES.find((y) => y.title === x.guide); if (g?.walk) { outcome(x.label, "accepted"); onClose?.(); playWalk(g, resident?.id); } return; }
    if (x.kind === "todo") {
      act.disabled = true;
      try { await post("/api/mytodos", { op: "add", text: x.text }); x.done = "Added to your to-do list"; keep(m, j); outcome(x.text, "accepted"); }
      catch (err) { x.done = `Not added: ${err.message}`; }
      draw();
    }
  });
  const loading = openChat(chatId);
  loadList();
  // The AI button on a box (boxai.js): one prompt for one box, kept in this chat like any other question.
  const askBox = async (text, el, info, answers = []) => {
    await loading;
    msgs.push({ from: "me", text: answers.length ? `${text}\n${answers.map((x) => `${x.q} ${x.a}`).join("\n")}` : text });
    draw(true);
    let m;
    try {
      const req = { ...context(), box: undefined, boxes: [info], prompt: true, message: text, answers, ...(resident && { id: resident.id }) };
      const a = await post("/api/assistant", { ...req, ...(chatId && { chatId }) });
      if (a.chatId !== chatId) { setChat(a.chatId); title = a.title; }
      m = { from: "ai", ...a, els: [el], req };
      loadList();
    } catch (e) { m = { from: "ai", error: aiTrouble(e) }; }
    msgs.push(m);
    draw();
    return m;
  };
  // Keep (yes) or Undo (no) on askBox's change: recorded like Apply and Not now, so the chat and the AI log show it.
  const decideBox = async (m, yes) => {
    const j = m.actions?.findIndex((x) => x.kind === "edit" && !x.done) ?? -1;
    if (j < 0) return null;
    const res = await post("/api/assistant/apply", { chatId, turn: m.turn, action: j, decision: yes ? "yes" : "no", fields: {} });
    m.actions[j].done = res.done;
    m.qaDone = true; // decided: its questions are done with too
    draw();
    return res;
  };
  // Add and rewrite: the same request again with the quick answers added as facts. The earlier version is recorded as not applied.
  const rewrite = async (i, answers) => {
    const m = msgs[i], all = [...(m.req.answers ?? []), ...answers];
    m.qaDone = true;
    for (const [j, x] of (m.actions ?? []).entries()) if (x.kind === "edit" && !x.done) x.done = (await post("/api/assistant/apply", { chatId, turn: m.turn, action: j, decision: "no", fields: {} }).catch(() => ({ done: "Not applied" }))).done;
    msgs.push({ from: "me", text: answers.map((x) => `${x.q} ${x.a}`).join("\n") });
    draw(true);
    try {
      const a = await post("/api/assistant", { ...m.req, answers: all, ...(chatId && { chatId }) });
      msgs.push({ from: "ai", ...a, els: m.els, req: { ...m.req, answers: all } });
    } catch (e) { msgs.push({ from: "ai", error: aiTrouble(e) }); }
    draw();
  };
  return { send, setPrompts, drawTargets, askBox, decideBox };
}

// Open a page (if not already there) and put the cursor in a box; the step's heading if the box is not on screen.
function goTo(href, id) {
  const focus = () => {
    const box = id && document.getElementById(id), seen = box && box.getClientRects().length;
    const el = seen ? box : document.querySelector("[data-scr]:not([hidden]) h1, #app h1");
    el?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    el?.focus({ preventScroll: true });
  };
  if (location.hash === href) return focus();
  addEventListener("routed", () => setTimeout(focus, 50), { once: true });
  location.hash = href;
}

const MIC = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>`;
const SPK = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/></svg>`;

// ---------- On every page: a floating button that opens the assistant for this page ----------
// A side panel on a laptop, a full-screen sheet on a phone. On a resident's pages (file, Get ready, session, Check and
// sign, a note) it is that resident's assistant and knows the note on screen and the box last typed in; elsewhere it is
// the overview one. Same saved chats as the Assistant tab and the dashboard.
const BOX_LABEL = (x) => (x.id && document.querySelector(`label[for="${CSS.escape(x.id)}"]`)?.textContent.trim()) || x.getAttribute("aria-label") || x.placeholder || "this box";
// Questions to tap, for the page and step on screen. The RSL and the agent get page help only.
// Each page has its own helper: a name, a line on what it knows, and its own open chat.
export function helperFor(page, r, pageOnly) {
  const first = r?.name?.split(" ")[0], of = first ? ` for ${first}` : "";
  if (pageOnly) return { key: "page", title: "Pathway AI", sub: "Help with the page you are on: what it is for and how to use it." };
  const named = {
    live: ["Pathway AI", `Helps you through the session${of}, step by step.`],
    session: ["Pathway AI", `Helps you write up and check the note${of}.`],
    check: ["Pathway AI", `Helps you write up and check the note${of}.`],
    prep: ["Pathway AI", `Helps you get ready for the visit${of}.`],
    dashboard: ["Pathway AI", "Knows your team's residents, what is late and what needs you now."],
    today: ["Pathway AI", "Knows who you are seeing today and what is still to write up."],
    audits: ["Pathway AI", "Helps you check notes against the audit rules."],
    audit: ["Pathway AI", `Helps you check ${first ? `${first}'s` : "this"} file against the audit rules.`],
  }[page];
  if (named) return { key: page === "check" ? "session" : page, title: named[0], sub: named[1] };
  return r ? { key: "file", title: "Pathway AI", sub: `Reads ${first}'s whole file as it is now: risks, plan, sessions, actions and proofs.` } : null;
}
function promptsFor(page, r, pageOnly, step, language = "") {
  const here = "What do I do here?";
  if (pageOnly) return [here, "How do I see the flags?"];
  if (page === "live") return ["What do I say next?", "They're upset, what do I do?", "Explain this to them simply", "What if they say no?", `Translate this step into ${language || "their language"}`];
  if (page === "check") return ["Why can't I sign?", "Why is this RED?", "Fix the note"];
  if (page === "session") return [here, step === "proof" ? "What counts as proof?" : step === "check" ? "Why can't I sign?" : "I'm stuck", "Tidy this box"];
  if (page === "visit") return ["What's a late entry?", "How do I write a late entry?", "How did the last session go?"];
  if (page === "prep") return ["The last session went badly. Help me with the next one", here, "Tidy this box", "What's overdue?"];
  if (["record", "guided", "risk", "welfare"].includes(page)) return [here, "Tidy this box", "What's overdue?"];
  return r ? ["How did the last session go?", "The last session went badly. Help me with the next one", "What's overdue?", "Prepare today's session", here] : ["Who hasn't been seen this week?", "Which risks of 5+ have no plan?", "Find notes about rent arrears", here];
}
export function floatingAssistant({ canUse, findResident, pageOnly = () => false, pageState = () => null }) {
  // The Ask button: round, in the bottom-right corner of every page. It opens a chat window just above it (small), which
  // can grow to about half the screen (expanded) or go back to the button (minimise). It floats over the page: the page
  // keeps its width and layout, with no dimming or blur, and stays usable while it is open. On a phone it is a sheet from the bottom, dragged up to full height.
  const fab = Object.assign(document.createElement("button"), { type: "button", className: "asst-fab", innerHTML: `${SPARK}<span class="asst-fab-l">Ask the AI</span>` });
  // A gentle pulse the first time someone sees it on this device (none with reduced motion: ai.css).
  if (!localStorage.getItem("asstSeen")) { fab.classList.add("asst-pulse"); localStorage.setItem("asstSeen", "1"); setTimeout(() => fab.classList.remove("asst-pulse"), 4800); }
  fab.setAttribute("aria-expanded", "false");
  const panel = Object.assign(document.createElement("div"), { className: "asst-panel", hidden: true });
  panel.setAttribute("role", "dialog"); // not modal: the page behind it stays usable
  panel.setAttribute("aria-label", "Pathway AI");
  const handle = Object.assign(document.createElement("button"), { type: "button", className: "asst-handle", innerHTML: "<span></span>" });
  handle.setAttribute("aria-label", "Make the window taller or shorter");
  const chatEl = Object.assign(document.createElement("div"), { className: "asst-scroll" });
  // The muse's Ideas strip (muse.js): at the top of the window, part of the same assistant.
  const museEl = Object.assign(document.createElement("section"), { className: "muse", hidden: true });
  museEl.setAttribute("aria-label", "Ideas");
  panel.append(handle, museEl, chatEl);
  const B = document.body.classList, PHONE = matchMedia("(max-width:599px)"), TABBAR = matchMedia("(max-width:767px)"); // TABBAR: the phone tab bar's width
  let size = localStorage.getItem("asstSize") === "big" ? "big" : "small";
  // The page's own bars at the bottom of the screen (tab bar, session buttons, Next): the button and the window stay above them.
  const BARS = ".tabbar, .si-tabs, .pp-now, .vs-bar, .lv-bar, .lv-caps, #gm-dock, .act-bar, .cta";
  const clear = () => {
    let top = innerHeight;
    for (const x of document.querySelectorAll(BARS)) { const r = x.getBoundingClientRect(); if (r.height && r.bottom >= innerHeight - 2 && r.top > innerHeight / 2 && r.right > innerWidth - 200) top = Math.min(top, r.top); }
    return Math.round(innerHeight - top);
  };
  const layout = () => {
    const open = !panel.hidden;
    panel.dataset.size = open ? size : "";
    document.body.style.setProperty("--asst-w", `${asstBig(document.documentElement.clientWidth)}px`); // the expanded width
    document.body.style.setProperty("--asst-clear", `${clear()}px`);
    const sb = panel.querySelector(".asst-size");
    if (sb) { const big = size === "big"; sb.innerHTML = big ? SHRINK : GROW; sb.setAttribute("aria-label", big ? "Make the window smaller" : "Make the window bigger"); sb.dataset.tip = big ? "Smaller" : "Expand"; }
  };
  const setSize = (s) => { size = s; localStorage.setItem("asstSize", s); layout(); };
  panel.addEventListener("asst-long", () => { if (size === "big") return; size = "big"; layout(); panel.querySelector(".asst-scroll .asst-msg.ai:last-child, .asst-msg.ai:last-of-type")?.scrollIntoView({ block: "start" }); }); // for this answer only: the size they chose stays saved
  let tick = 0, dragged = false;
  addEventListener("resize", layout);
  new ResizeObserver(() => document.body.style.setProperty("--asst-clear", `${clear()}px`)).observe(document.getElementById("app")); // a page drawn after this one can bring its own bottom bar
  addEventListener("scroll", () => tick || (tick = requestAnimationFrame(() => { tick = 0; document.body.style.setProperty("--asst-clear", `${clear()}px`); })), { passive: true });
  // Phone: drag the handle up for full height, down to go back to 70% (or further down to minimise). A tap swaps the two.
  handle.onpointerdown = (e) => {
    const y0 = e.clientY, h0 = panel.offsetHeight; let moved = false; dragged = false;
    handle.setPointerCapture(e.pointerId); panel.classList.add("dragging");
    handle.onpointermove = (m) => { const dy = m.clientY - y0; if (Math.abs(dy) > 6) moved = true; panel.style.height = `${Math.max(120, h0 - dy)}px`; };
    handle.onpointerup = (u) => {
      handle.onpointermove = handle.onpointerup = null; panel.classList.remove("dragging"); panel.style.height = "";
      const dy = u.clientY - y0;
      if (!(dragged = moved)) return;
      if (dy < -60) setSize("big"); else if (dy > 60) size === "big" ? setSize("small") : close();
    };
  };
  handle.onclick = () => { if (dragged) return (dragged = false); setSize(size === "big" ? "small" : "big"); };
  document.body.append(fab, panel);
  let auto = false; // open because a page opened it, not the person
  let box = null, shownFor = null, chat = null, picking = null;
  // A box the assistant may write in (pagectx.js canTarget): never read-only, a score, or a box in the assistant itself.
  const ok = (x) => x instanceof HTMLElement && canTarget({ tag: x.tagName, type: x.type, readOnly: x.readOnly, disabled: x.disabled, name: x.name, id: x.id, inAssistant: !!x.closest(".asst, .asst-panel, .asst-pickbar, .stuck, .ai-prompt, .qa, .act, .pf-page") }); // .pf-page: a provider's own form never goes to the AI. .act: the shared activity screen keeps the tenant's words exactly as typed
  // The last box typed in: what "tidy this box" means when no box has been chosen.
  document.addEventListener("focusin", (e) => { if (ok(e.target)) box = e.target; });
  // Chosen boxes (at most MAX_BOXES): outlined on the page, one chip each in the panel. Screen readers hear each change.
  let targets = [];
  const live = Object.assign(document.createElement("div"), { className: "sr" });
  live.setAttribute("role", "status");
  const say = (t) => { live.textContent = ""; setTimeout(() => (live.textContent = t), 60); };
  const tip = Object.assign(document.createElement("div"), { className: "asst-tip", hidden: true });
  tip.setAttribute("aria-hidden", "true");
  const bar = Object.assign(document.createElement("div"), { className: "asst-pickbar", hidden: true });
  bar.setAttribute("role", "region"); bar.setAttribute("aria-label", "Pick the boxes the AI writes in");
  bar.innerHTML = `<div><b>Tap the box you want me to write in.</b> <span class="asst-pickn"></span></div><div class="row"><button type="button" class="btn sm" data-done>Done</button><button type="button" class="btn ghost sm" data-cancel>Cancel</button></div>`;
  document.body.append(live, tip, bar);
  const prompts = () => targets.length ? [targets.length > 1 ? "Tidy these boxes" : "Tidy this box", "Write it out fully", "Make it outcome-based"] : promptsFor(where().page, where().r, pageOnly(), pageState()?.step, pageState()?.language);
  const changed = (note = "") => {
    targets = targets.filter((x) => x.isConnected || (x.classList.remove("asst-target"), false)); // gone with the page
    chat?.drawTargets(note);
    chat?.setPrompts(prompts());
    bar.querySelector(".asst-pickn").textContent = note || (targets.length ? `${targets.length} chosen.` : "");
  };
  const choose = (x) => {
    if (targets.includes(x)) return;
    if (targets.length >= MAX_BOXES) { const n = `You can choose up to ${MAX_BOXES} boxes at once, so each request stays small. Remove one first.`; say(n); return changed(n); }
    targets.push(x); x.classList.add("asst-target");
    if (!tip.hidden && x.classList.contains("asst-hover")) tip.textContent = `Writing in: ${BOX_LABEL(x)}`;
    say(`Writing in: ${BOX_LABEL(x)}. ${targets.length} ${targets.length === 1 ? "box" : "boxes"} chosen.`);
    changed();
  };
  const unchoose = (x) => { targets = targets.filter((y) => y !== x); x.classList.remove("asst-target"); say(`Not writing in ${BOX_LABEL(x)} any more.`); changed(); };
  const targetApi = {
    list: () => targets.map((x) => ({ label: BOX_LABEL(x) })),
    remove: (k) => targets[k] && unchoose(targets[k]),
    clear: () => { targets.forEach((x) => x.classList.remove("asst-target")); targets = []; say("No boxes chosen."); changed(); },
    pick: () => startPick(),
  };
  // Hover (laptop): while the panel is open or picking, a writable box gets an outline and "Write here: <label>".
  const hoverOn = () => !panel.hidden || !!picking;
  document.addEventListener("mouseover", (e) => {
    const x = e.target.closest?.("textarea, input");
    document.querySelectorAll(".asst-hover").forEach((y) => y !== x && y.classList.remove("asst-hover"));
    if (!hoverOn() || !ok(x)) return (tip.hidden = true);
    x.classList.add("asst-hover");
    const r = x.getBoundingClientRect();
    tip.textContent = targets.includes(x) ? `Writing in: ${BOX_LABEL(x)}` : `Write here: ${BOX_LABEL(x)}`;
    Object.assign(tip.style, { left: `${Math.max(8, r.left)}px`, top: `${Math.max(8, r.top - 30)}px` });
    tip.hidden = false;
  });
  // Click (or tap while picking) chooses a box; another click adds another. The ✕ on its chip, or Alt+Enter, takes it off.
  document.addEventListener("pointerdown", (e) => { if (picking && ok(e.target.closest?.("textarea, input"))) e.preventDefault(); }, true); // picking on a phone: no keyboard pops up
  document.addEventListener("click", (e) => { const x = e.target.closest?.("textarea, input"); if (hoverOn() && ok(x)) choose(x); }, true);
  document.addEventListener("keydown", (e) => {
    if (e.altKey && e.key === "Enter" && ok(document.activeElement)) { e.preventDefault(); const x = document.activeElement; targets.includes(x) ? unchoose(x) : choose(x); }
    if (e.key === "Escape" && picking) stopPick(false);
  });
  // Pick a box (needed on a phone, where the panel covers the page): the panel hides until Done or Cancel.
  const startPick = () => {
    picking = [...targets];
    if (!PHONE.matches) B.add("asst-picking"); // laptop: the window stays open while you click boxes
    else { panel.hidden = true; B.replace("asst-open", "asst-picking") || B.add("asst-picking"); }
    bar.hidden = false; changed();
    bar.querySelector("[data-done]").focus();
    say("Tap the box you want me to write in. Then press Done.");
  };
  const stopPick = (keep) => {
    if (!keep) { targets.forEach((x) => !picking.includes(x) && x.classList.remove("asst-target")); targets = picking; picking.forEach((x) => x.classList.add("asst-target")); }
    picking = null; bar.hidden = true; B.remove("asst-picking"); changed(); open();
  };
  bar.querySelector("[data-done]").onclick = () => stopPick(true);
  bar.querySelector("[data-cancel]").onclick = () => stopPick(false);
  const helperKey = () => { const { r, page } = where(); return `${r?.id ?? ""}|${helperFor(page, r, pageOnly())?.key ?? ""}`; };
  const where = () => {
    const m = location.hash.match(/^#\/([\w-]+)\/([\w-]+)(?:\/([\w-]+))?/), r = m && !pageOnly() && findResident(m[2]);
    return { r, page: m?.[1] ?? location.hash.slice(2), noteId: r && m[1] === "visit" ? m[3] : "" };
  };
  const pageBox = {
    snapshot: () => (targets.length ? [...targets] : box?.isConnected ? [box] : []), // the boxes a question is about
    // Apply: the words go in, the page's own autosave saves them, and the box flashes (a still outline with reduced motion).
    write: (el, text) => {
      if (!el?.isConnected || !ok(el)) return;
      el.value = text; el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true }));
      el.classList.remove("asst-flash"); void el.offsetWidth; el.classList.add("asst-flash"); setTimeout(() => el.classList.remove("asst-flash"), 1600);
      say(`Written in ${BOX_LABEL(el)}.`);
    },
    say,
  };
  // Minimise (the button, Esc, or the Ask button again): hidden, the chat kept. user: the person did it, so it stays minimised on
  // this page for the rest of the day on this device (focus back on the Ask button); it opens by itself again tomorrow.
  const day = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD, local time
  const minKey = () => `asstMin:${where().page}`;
  const close = ({ user = true } = {}) => {
    tip.hidden = true; document.querySelectorAll(".asst-hover").forEach((y) => y.classList.remove("asst-hover"));
    panel.hidden = true; B.remove("asst-open"); layout();
    fab.setAttribute("aria-expanded", "false");
    if (user) { localStorage.setItem(minKey(), day()); localStorage.setItem("asstPhone", "closed"); fab.focus(); }
  };
  // focus: false when it opens by itself, so the keyboard stays on the page.
  const open = ({ focus = true } = {}) => {
    auto = !focus;
    if (focus) { localStorage.removeItem(minKey()); localStorage.setItem("asstPhone", "open"); } // opened by the person: remembered on this device
    ensureChat();
    changed();
    panel.hidden = false; B.add("asst-open"); layout();
    fab.setAttribute("aria-expanded", "true");
    if (focus) panel.querySelector(".asst-form input").focus({ preventScroll: true });
    muse.opened();
  };
  // The chat for the resident on screen (made once per resident): the panel shows it, and the AI button on a box writes to it.
  const ensureChat = () => {
    const { r, page } = where(), helper = helperFor(page, r, pageOnly()), key = helperKey();
    if (shownFor !== key) {
      shownFor = key;
      panel.setAttribute("aria-label", "Pathway AI");
      chat = assistantChat(chatEl, {
        resident: r, onClose: () => close({ user: false }), pageBox, pageOnly: pageOnly(), helper,
        // Every question carries the page it was asked on (pagectx.js): page and step names, box labels and counts.
        targets: pageOnly() ? null : targetApi,
        context: () => {
          const w = where(), info = (x) => ({ label: BOX_LABEL(x), text: x.value, kind: document.querySelector(`[data-el="${x.id}"]`)?.dataset.kind ?? "" });
          return { page: pageContext({ hash: location.hash, state: pageOnly() ? null : pageState() }), ...(w.noteId && { noteId: w.noteId }), ...(targets.length ? { boxes: targets.map(info) } : box?.isConnected && { box: info(box) }) };
        },
      });
      // The window's own buttons in place of Hide assistant: expand or smaller, and minimise (the chat is never lost).
      const btn = (cls, label, tipText, svg) => `<button type="button" class="icon-btn ${cls}" aria-label="${label}" data-tip="${tipText}">${svg}</button>`;
      chatEl.querySelector(".asst-close").outerHTML = `<span class="asst-win">${btn("asst-size", "Make the window bigger", "Expand", GROW)}${btn("asst-min", "Minimise the window (keeps the chat)", "Minimise", MIN)}</span>`;
      chatEl.querySelector(".asst-size").onclick = () => setSize(size === "big" ? "small" : "big");
      chatEl.querySelector(".asst-min").onclick = () => close();
      layout();
    }
    return chat;
  };
  fab.onclick = () => (panel.hidden ? open() : close());
  document.addEventListener("click", (e) => { if (e.target.closest(".asst-btn") && !fab.hidden) fab.click(); }); // side-menu icon does the same
  panel.addEventListener("keydown", (e) => e.key === "Escape" && !picking && (e.preventDefault(), close()));
  const sync = () => {
    fab.hidden = !canUse() || document.body.classList.contains("signed-out");
    if (!panel.hidden && shownFor !== helperKey()) { const was = auto; panel.hidden = true; open({ focus: false }); auto = was; } // moved to another resident or page: its own helper
    if (fab.hidden && !panel.hidden) close({ user: false });
  };
  // After each page is drawn: on a working page it opens by itself (small, not taking the keyboard) unless minimised there today
  // (on a phone only once the person has opened it themselves: pagectx.js asstAuto).
  const settle = () => {
    if (fab.hidden || picking) return layout();
    // Talk and Note: its own big button is on the screen, and the window would cover the note, so it opens on a tap.
    const talk = document.querySelector(".lv-talk");
    if (talk && auto && !panel.hidden) return close({ user: false });
    // It opens by itself only beside the page, never over its buttons.
    const main = document.querySelector("main#app"), room = TABBAR.matches || !main || innerWidth - Math.max(...[...main.children].map((x) => x.getBoundingClientRect().right), 0) > 400;
    if (panel.hidden && !talk && room && asstAuto({ page: where().page, resident: where().r, minDay: localStorage.getItem(minKey()), today: day(), phone: TABBAR.matches, pref: localStorage.getItem("asstPhone") })) { size = "small"; open({ focus: false }); }
    else layout();
  };
  addEventListener("hashchange", () => { box = null; sync(); muse.newPage(); });
  addEventListener("routed", () => { if (chat) changed(); settle(); }); // chips follow the step; boxes gone with the page are dropped
  sync();
  // "Ask for more" on an advice card (liveview.js): opens with the question typed in, not sent. The worker sends it.
  // An offer of help on a page: opens the assistant and asks for them.
  document.addEventListener("click", (e) => { const b = e.target.closest?.("[data-ask-ai]"); if (b && !dispatchEvent(new CustomEvent("asst-ask", { cancelable: true, detail: b.dataset.askAi }))) panel.querySelector(".asst-form")?.requestSubmit(); });
  addEventListener("asst-ask", (e) => { if (fab.hidden) return; e.preventDefault(); open(); const i = panel.querySelector(".asst-form input"); if (i) { i.value = String(e.detail ?? ""); i.focus(); } });
  // Open the assistant with a question already asked (the "Need a hand?" bubble).
  const askNow = (q) => { if (fab.hidden) return; open(); if (!panel.hidden) chat?.send(q); };
  // The AI button on each writable box of a session page (boxai.js).
  boxAi({ ok, label: BOX_LABEL, page: () => where().page, say, write: pageBox.write, kindOf: (x) => document.querySelector(`[data-el="${x.id}"]`)?.dataset.kind ?? "",
    canUse: () => !fab.hidden && !pageOnly(), // the RSL and the agent get page help only
    ask: async (text, el, info, answers) => { const c = ensureChat(), m = await c.askBox(text, el, info, answers); m.decide = (yes) => c.decideBox(m, yes); return m; } });
  const muse = museStrip({ el: museEl, where, ok, label: BOX_LABEL, pageBox, say, pageState, pageOnly, isOpen: () => !panel.hidden, phone: () => TABBAR.matches, close: () => close({ user: false }) });
  addEventListener("routed", () => muse.routed());
  return { sync, ask: askNow };
}

// ---------- The muse (muse.js): ideas as the worker works ----------
// Sparks come on page open, after a pause in typing (about 4 s), or on Spark me; the live session's come with its advice
// (liveview.js "muse-sparks"), never a call of their own. Only while the window is open, never over safeguarding or signing.
function museStrip({ el, where, ok, label, pageBox, say, pageState, pageOnly, isOpen, phone, close }) {
  let sparks = [], loading = false, note = "", seq = 0, visit = "", asked = false, lastScreen = "";
  const hidden = () => JSON.parse(sessionStorage.getItem("muse-not") || "[]"); // "Not now": that kind, for this session
  const pinned = () => JSON.parse(sessionStorage.getItem(`muse-pin:${visit}`) || "[]");
  const mode = () => museMode(localStorage.getItem(museKey(user()?.username ?? "")), phone());
  const blocked = () => { const s = pageState() ?? {}; return museBlocked({ page: where().page, step: s.step, kind: s.kind, sgOpen: !!document.querySelector("#sg-more:not([hidden])"), red: !!document.querySelector("#app .lv-adv.red") }); };
  let typedIn = null; // the box typed in last: first in what is sent, so a long page never hides it
  const boxes = () => { const all = [...document.querySelectorAll("#app textarea[id], #app input[id]")].filter((x) => ok(x) && x.offsetParent);
    return [...new Set([typedIn, ...all.filter((x) => x.value.trim()), ...all].filter((x) => all.includes(x)))].slice(0, 8); };
  const screen = () => [pageState()?.guide?.next?.title, ...boxes().filter((x) => x.value.trim()).map((x) => `${label(x)}: ${x.value.trim()}`)].filter(Boolean).join(" | ").slice(0, 600);
  let wasOff = true;
  const draw = () => {
    const off = wasOff = pageOnly() || mode() === "off" || blocked();
    el.hidden = off;
    if (!off) el.innerHTML = stripHtml({ mode: mode(), sparks: showSparks(sparks, hidden()), loading, note, pinned: pinned() });
  };
  const fetchSparks = async ({ more = "" } = {}) => {
    if (pageOnly() || blocked()) return draw();
    const n = ++seq, { r } = where(), state = pageState();
    loading = true; note = ""; asked = true; lastScreen = screen(); draw();
    try {
      const res = await post("/api/muse", { ...(r && { id: r.id }), page: pageContext({ hash: location.hash, state }), screen: lastScreen, boxes: boxes().map((x) => ({ id: x.id, label: label(x) })), visit, more, skip: hidden() });
      if (n !== seq) return; // a newer ask won
      sparks = res.sparks; note = sparks.length ? "" : "No ideas this time. Try Spark me again later.";
      if (sparks.length) say(`${Math.min(sparks.length, 3)} ideas at the top of the window.`);
    } catch (e) { if (n === seq) { sparks = []; note = aiTrouble(e); } }
    if (n === seq) { loading = false; draw(); }
  };
  const auto = () => isOpen() && museAuto({ mode: mode(), page: where().page, resident: !!where().r, blocked: blocked() });
  // Typing (real keys only, not Use or Apply writing in): one call after a pause, only if the screen really changed. Never on every key.
  const wait = pauser(() => { if (auto() && screen() !== lastScreen) fetchSparks(); });
  document.addEventListener("input", (e) => { if (e.isTrusted && ok(e.target) && e.target.closest("#app")) { typedIn = e.target; wait.typed(); } });
  // A tap or change on the page can open the safeguarding box or move to the safeguarding card: hide at once (no AI call).
  for (const t of ["click", "change"]) document.addEventListener(t, (e) => { if (e.target.closest?.("#app")) setTimeout(() => { if (wasOff !== (pageOnly() || mode() === "off" || blocked())) draw(); }); });
  addEventListener("muse-sparks", (e) => { if (mode() === "on" && !blocked()) { sparks = Array.isArray(e.detail) ? e.detail : []; note = ""; draw(); } });
  const outcome = (outcome, what) => post("/api/ai/outcome", { action: "muse", outcome, what, residentId: where().r?.id ?? "" }).catch(() => {});
  el.addEventListener("change", (e) => {
    if (!e.target.matches(".muse-mode")) return;
    localStorage.setItem(museKey(user()?.username ?? ""), e.target.value);
    say({ on: "Ideas on.", ask: "Ideas only when you tap Spark me.", off: "Ideas off. Turn them back on in Settings." }[e.target.value]);
    if (e.target.value === "off") { sparks = []; draw(); } else if (auto() && !sparks.length) fetchSparks(); else draw();
    el.querySelector(".muse-mode")?.focus();
  });
  // "2 of 3" follows the row as it is swiped or stepped (scroll does not bubble, so listen on the way down).
  el.addEventListener("scroll", (e) => {
    const l = e.target, pos = el.querySelector(".muse-pos"), c = l.firstElementChild;
    if (!l.classList?.contains("muse-list") || !pos || !c) return;
    pos.textContent = `${Math.min(l.children.length, Math.round(l.scrollLeft / (c.offsetWidth + 8)) + 1)} of ${l.children.length}`;
  }, true);
  el.addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if ("museStep" in b.dataset) { const l = el.querySelector(".muse-list"), c = l?.firstElementChild; return l?.scrollBy({ left: +b.dataset.museStep * ((c?.offsetWidth ?? 0) + 8), behavior: "smooth" }); }
    if ("museGo" in b.dataset) return museOnDemand({ mode: mode(), blocked: blocked() }) && fetchSparks();
    if (b.dataset.museUnpin) { const p = pinned(); p.splice(+b.dataset.museUnpin, 1); sessionStorage.setItem(`muse-pin:${visit}`, JSON.stringify(p)); return draw(); }
    const shown = showSparks(sparks, hidden()), i = +(b.dataset.museUse ?? b.dataset.museMore ?? b.dataset.museNot), s = shown[i];
    if (!s) return;
    if ("museMore" in b.dataset) return fetchSparks({ more: s.kind });
    if ("museNot" in b.dataset) {
      sessionStorage.setItem("muse-not", JSON.stringify([...new Set([...hidden(), s.kind])]));
      outcome("rejected", `Ideas: not now (${s.kind})`); say("Hidden for this session."); draw();
      return el.querySelector("[data-muse-go]")?.focus();
    }
    // Use: into the right box the AI box button's way (pageBox.write: input and change, so the page's draft saves), else a reminder or the to-do list.
    const box = s.box && document.getElementById(s.box), first = where().r?.name.split(" ")[0];
    const went = useSpark(s, { box: box && ok(box) && box.offsetParent ? box : null, write: pageBox.write,
      pin: (x) => sessionStorage.setItem(`muse-pin:${visit}`, JSON.stringify([...pinned(), x.text].slice(-3))),
      addTodo: (t) => post("/api/mytodos", { op: "add", text: first ? `For ${first}: ${t}` : t }).then(() => say("Added to your to-do list."), (err) => say(err.message)) });
    outcome("accepted", `Ideas: used ${s.kind} (${went})`);
    sparks = sparks.filter((x) => x !== s);
    draw();
    if (went === "box") { if (phone()) close(); box.focus(); box.setSelectionRange?.(box.value.length, box.value.length); }
    else el.querySelector("[data-muse-go]")?.focus();
  });
  const newPage = () => { typedIn = null; seq++; sparks = []; note = ""; loading = false; asked = false; lastScreen = ""; wait.cancel(); visit = Math.random().toString(36).slice(2, 10); };
  newPage();
  return {
    newPage,
    routed: () => { if (!asked && auto()) fetchSparks(); else draw(); },
    opened: () => { if (!asked && auto()) fetchSparks(); else draw(); },
  };
}
const ic = (d) => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;
const GROW = ic('<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>'), SHRINK = ic('<path d="M4 14h6v6M20 10h-6V4M10 14l-7 7M14 10l7-7"/>');
const MIN = ic('<path d="M5 12h14"/>');
const SPARK = `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>`;

