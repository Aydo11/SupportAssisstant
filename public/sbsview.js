// Side by Side on the page: Get guidance, what we said we would do, and someone else's view. The rules are in sidebyside.js.
import { icon } from "/shell.js";
import { dateField, wirePickers } from "/datepick.js";
import { dayWords, addDays } from "/timeline.js";
import { guidanceHtml } from "/sessionlib.js";
import { cardFor, lateBy, OTHERS, otherLine, cleanOthers } from "/sidebyside.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const today = () => new Date().toISOString().slice(0, 10);

// The organisation's guidance and activity cards. With no signal the app's own kept copy answers (COPY in app.js); null: it could not be opened.
let help = null;
export const sessionHelp = async (api) => { try { const h = await api("/api/session-help"); if (h?.guidance) help = h; } catch { /* the last one opened, or the "could not be opened" words */ } return help; };

export const helpNow = () => help;

// Pause and get guidance: a box over the screen, so nothing under it changes and Go back is exactly where they were.
// onWorry: the page's own worry form. With none, the same report is sent from here.
export function openGuidance({ api, r, first, onCall = "", topic = "", toast, onWorry }) {
  const d = document.createElement("dialog"), from = document.activeElement;
  d.className = "lv-sheet sbs-dlg"; d.dataset.nokeep = ""; d.setAttribute("aria-labelledby", "sbs-h");
  const shut = () => d.close(), $ = (s) => d.querySelector(s);
  const draw = (h) => { const c = cardFor(h, topic); return `${c?.pause ? `<p><b>For this activity:</b> ${esc(c.pause)}</p>` : ""}${guidanceHtml(h?.guidance ?? null)}${!h && onCall ? `<p>Manager on call: <a href="tel:${esc(String(onCall).replace(/[^\d+]/g, ""))}"><b>${esc(onCall)}</b></a></p>` : ""}`; };
  d.innerHTML = `<div class="stack lv-sheet-in"><div class="row between sbs-top"><h2 id="sbs-h" tabindex="-1">Pause and get guidance</h2><button type="button" class="icon-btn" data-x aria-label="Close">${icon("close")}</button></div>
    <div class="sbs-note"><p><b>Saving a session note does not report a concern.</b> If you are worried about ${esc(first)}, report it.</p><button type="button" class="btn ghost" data-w>${icon("warn", 20)} Report a worry</button></div>
    <div id="sbs-g">${help ? draw(help) : '<div class="alert">If someone is in danger now, call <a href="tel:999"><b>999</b></a></div>'}</div>
    <button type="button" class="btn big-btn" data-x>Go back</button></div>`;
  const report = () => {
    if (onWorry) { shut(); return onWorry(); }
    $(".sbs-note").innerHTML = `<label for="sbs-w">What is the concern? Say what you saw or heard.</label><textarea id="sbs-w" rows="3"></textarea><p class="muted">This goes to the top of your manager's list straight away, with your name and the time. It cannot be deleted.</p><div id="sbs-m" role="alert"></div><button type="button" class="btn ghost" data-s>Send to my manager</button>`;
    $("#sbs-w").focus();
    $("[data-s]").onclick = async (e) => { const t = $("#sbs-w").value.trim(), b = e.currentTarget; if (!t) return $("#sbs-w").focus();
      b.disabled = true;
      try { await api("/api/concern", { id: r.id, text: t }); $(".sbs-note").innerHTML = "<p role=\"status\"><b>Sent to your manager.</b></p>"; toast("Concern sent to your manager"); }
      catch (err) { b.disabled = false; $("#sbs-m").innerHTML = `<div class="alert">${esc(err.offline ? "No signal, so it is not sent. Phone your manager or on-call now." : err.message)}</div>`; } };
  };
  d.addEventListener("click", (e) => { if (e.target === d || e.target.closest("[data-x]")) shut(); else if (e.target.closest("[data-w]")) report(); else if (e.target.closest("a[href^='#']")) shut(); });
  d.addEventListener("close", () => { d.remove(); from?.focus?.({ preventScroll: true }); });
  document.body.append(d); d.showModal(); $("#sbs-h").focus();
  sessionHelp(api).then((h) => { if (d.isConnected) $("#sbs-g").innerHTML = draw(h); });
}

// ---- What we said we would do ----
// list: promises() in sidebyside.js. Done, or a new date and why, or not needed and why. Not answered: it stays on the list.
// fold: on Get ready each one is a single line, and a tap opens its buttons.
export const latePill = (x) => { const n = lateBy(x.due, today()); return n ? `<span class="vs-pill red">Late by ${n} day${n === 1 ? "" : "s"}</span>` : ""; };
const SAID = { done: "Done", open: "New date", dropped: "Not needed now" };
export const promiseHtml = (list, saved, first, nextVisit = "", fold = false) => `<ul class="sbs-prs" data-no-boxai>${list.map((x) => { const k = x.i, s = saved[`fu-s${k}`] || (saved[`fu-d${k}`] ? "open" : "");
  return `<li data-pr="${k}">${fold ? "<details><summary><span>" : ""}<b id="pr-t${k}">${esc(x.text)}</b>${fold ? " " : ""}<span class="vs-meta"><span>${esc(x.who)}${x.due ? ` · by ${esc(dayWords(x.due))}` : " · no date"}</span>${latePill(x)}${fold ? `<span class="vs-pill green" data-prd${SAID[s] ? "" : " hidden"}>${SAID[s] ?? ""}</span></span></span></summary>` : "</span>"}${x.moved ? `<div class="muted">Moved before: ${esc(x.moved)}</div>` : ""}
    <div class="chips tap" role="group" aria-labelledby="pr-t${k}">${Object.entries(SAID).map(([v, l]) => `<button type="button" class="chip" data-prs="${v}" aria-pressed="${s === v}">${l}</button>`).join("")}</div>
    <div data-prm="done"${s === "done" ? "" : " hidden"}><label for="fu-c${k}">What did you find out? <span class="muted">(optional)</span></label><input id="fu-c${k}" name="fu-c${k}" maxlength="300" placeholder="e.g. The kitchen is free Tue and Thu from 5pm" value="${esc(saved[`fu-c${k}`] ?? "")}"></div>
    <div data-prm="open"${s === "open" ? "" : " hidden"}>${dateField({ id: `fu-d${k}`, label: "New date", value: saved[`fu-d${k}`] ?? "", other: "Pick a date…", rule: (iso) => (iso < today() ? "Pick today or a later date." : ""), chips: [["Tomorrow", addDays(today(), 1)], ["In a week", addDays(today(), 7)], ["Next visit", nextVisit]].filter(([, v], i, all) => v && all.findIndex((y) => y[1] === v) === i).map(([label, value]) => ({ label, value })) })}</div>
    <div data-prm="why"${s === "open" || s === "dropped" ? "" : " hidden"}><label for="fu-r${k}">Why? ${esc(first)} can hear this.</label><input id="fu-r${k}" name="fu-r${k}" maxlength="300" placeholder="e.g. The housing team was closed" value="${esc(saved[`fu-r${k}`] ?? "")}"></div>${fold ? "</details>" : ""}</li>`; }).join("")}</ul>`;
export function wirePromises(el, saved, onChange = () => {}) {
  wirePickers(el, (id, v) => { saved[id] = v; saved.store(); onChange(); });
  el.querySelectorAll("[data-pr]").forEach((li) => { const k = li.dataset.pr, set = (key, v) => { saved[key] = v; saved.store(); };
    li.querySelectorAll("[data-prs]").forEach((b) => (b.onclick = () => { const v = saved[`fu-s${k}`] === b.dataset.prs ? "" : b.dataset.prs;
      set(`fu-s${k}`, v); if (v !== "open") set(`fu-d${k}`, "");
      li.querySelectorAll("[data-prs]").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.prs === v)));
      li.querySelectorAll("[data-prm]").forEach((x) => (x.hidden = !(x.dataset.prm === v || (x.dataset.prm === "why" && ["open", "dropped"].includes(v)))));
      const pill = li.querySelector("[data-prd]"); if (pill) { pill.hidden = !v; pill.textContent = SAID[v] ?? ""; }
      onChange(); }));
    li.querySelectorAll(`#fu-c${k},#fu-r${k}`).forEach((i) => i.addEventListener("input", () => { set(i.id, i.value); onChange(); })); });
}

// ---- Someone else's view ----
// In the session (a sheet) and on the write-up (a fold): the same box and the same list, saved.others.
export const othersHtml = (list, first) => `${cleanOthers(list).length ? `<ul class="sbs-oth">${cleanOthers(list).map((o, i) => `<li><span>${esc(otherLine(o))}</span><button type="button" class="btn ghost sm" data-od="${i}" aria-label="Remove what ${esc(o.who || OTHERS[o.role])} said">Remove</button></li>`).join("")}</ul>` : ""}
  <div class="label" id="so-l">Who are they to ${esc(first)}?</div><div class="chips tap" role="group" aria-labelledby="so-l">${Object.entries(OTHERS).map(([k, w]) => `<button type="button" class="chip" data-or="${k}" aria-pressed="false">${w}</button>`).join("")}</div>
  <label for="so-n">Their name <span class="muted">(optional)</span></label><input id="so-n" maxlength="80" autocomplete="off" data-nokeep>
  <label for="so-w">What did they say?</label><textarea id="so-w" rows="2" maxlength="1000" data-nokeep></textarea>
  <p class="muted">Kept apart from ${esc(first)}'s words. The note says who said it.</p><p class="ph-gap" id="so-m" role="alert"></p>
  <button type="button" class="btn ghost" data-oa>Add their view</button>`;
export function wireOthers(el, saved, first, onChange = () => {}) {
  let role = "";
  const again = () => { el.innerHTML = othersHtml(saved.others, first); wireOthers(el, saved, first, onChange); onChange(); };
  el.querySelectorAll("[data-or]").forEach((b) => (b.onclick = () => { role = role === b.dataset.or ? "" : b.dataset.or; el.querySelectorAll("[data-or]").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.or === role))); }));
  el.querySelectorAll("[data-od]").forEach((b) => (b.onclick = () => { saved.others = cleanOthers(saved.others).filter((_, i) => i !== +b.dataset.od); saved.store(); again(); }));
  el.querySelector("[data-oa]").onclick = () => { const who = el.querySelector("#so-n").value.trim(), words = el.querySelector("#so-w").value.trim(), say = (t, q) => { el.querySelector("#so-m").textContent = t; el.querySelector(q)?.focus(); };
    if (!words) return say("Write what they said.", "#so-w");
    if (!role) return say(`Tap who they are to ${first}.`, "[data-or]");
    if (cleanOthers(saved.others).length >= 4) return say("4 is the most for one visit. Remove one first.", "[data-od]");
    saved.others = [...cleanOthers(saved.others), { who, role, words }]; saved.store(); again(); };
}
