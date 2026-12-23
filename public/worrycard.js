// The red safeguarding card for a box outside a session (a provider's form, a late entry, a paper sheet): the same word
// check, card and route to the manager as in a session (advice.js, POST /api/concern). Plain code, no AI, works offline.
import { seriousIn, adviceHtml } from "/advice.js";

// el: where the card goes. text(): the words to check now. Returns { check(), hold() }: hold() is true, once per wording, when a
// serious worry has had neither "Got it" nor a concern sent, so the caller stops and the worker sees the card before it saves.
export function worryCard(el, { text, r, api, toast }) {
  const $ = (s) => el.querySelector(s);
  let hid = "", held = "", services = [];
  const check = () => {
    const all = text(), a = all === hid ? null : seriousIn(all, services);
    if ($(".wc-send")) return; // they are telling the manager now, or have
    el.innerHTML = a ? adviceHtml(a) : "";
    $('[data-adv="more"]')?.remove(); // asks the AI: never from a form
  };
  api("/api/services").then((x) => { services = x.services ?? []; check(); }).catch(() => {}); // no signal: the card shows without them
  el.addEventListener("click", async (e) => {
    const k = e.target.closest("[data-adv]")?.dataset.adv;
    if (k === "ok") { hid = text(); el.innerHTML = ""; }
    if (k === "worry") { e.target.closest("[data-adv]").hidden = true; el.insertAdjacentHTML("beforeend", `<div class="card stack wc-send"><label for="wc-t">What is the concern? Say what you saw or heard.</label><textarea id="wc-t" rows="3"></textarea><div class="muted">This goes to the top of your manager's list straight away, with your name and the time. It cannot be deleted.</div><button type="button" class="btn" data-wc-send>Send to my manager</button></div>`); $("#wc-t").focus(); }
    if (e.target.closest("[data-wc-send]")) {
      const t = $("#wc-t").value.trim(); if (!t) return $("#wc-t").focus();
      try { await api("/api/concern", { id: r.id, text: t }); hid = text(); $(".wc-send").innerHTML = "<b>Sent to your manager.</b>"; toast("Concern sent to your manager"); }
      catch (err) { toast(err.offline ? "No signal: phone your manager or on-call now." : err.message); }
    }
  });
  return { check, hold() { check(); const all = text(); if (!$(".lv-adv") || all === hid || all === held) return false; held = all; el.scrollIntoView({ block: "center" }); toast("Read the red card first, then save again."); return true; } };
}
