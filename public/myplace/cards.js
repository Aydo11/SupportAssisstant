// My support cards (My Week): four short parts in the tenant's own words, kept private until they choose what to share.
// openCards(root, { home, draft, onChange, onBack }). home is null for a visitor: then nothing is saved or sent from here.
// The server checks everything again (tenant.js). Everything drawn from saved words goes through esc.
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const PARTS = [["want", "What I want to do", "For example: cook tea twice this week."], ["tryIt", "What I'll try", "One small thing you will do."],
  ["help", "What I'd like help with", "Something your worker could do."], ["when", "When I want to check in", "The day you want to look back at this."]];
export const DID = [["yes", "Yes"], ["partly", "Partly"], ["blocked", "Something got in the way"], ["skip", "Skip"]];
const MAX = 400; // the same as tenant.js LIMITS.words
const day = (d) => (d ? new Date(d.length === 10 ? `${d}T12:00:00Z` : d).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/London" }) : "");
const short = (d) => new Date(d.length === 10 ? `${d}T12:00:00Z` : d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Europe/London" }).replace(",", "");
const show = (k, v) => (k === "when" ? day(v) : v);

export function useCss() {
  if (document.querySelector('link[href="/myplace/cards.css"]')) return;
  document.head.append(Object.assign(document.createElement("link"), { rel: "stylesheet", href: "/myplace/cards.css" }));
}
// One request. The message is always one a person can act on; their words stay on the screen.
export async function send(path, body) {
  let res, data = {};
  try { res = await fetch(path, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : { cache: "no-store" }); data = await res.json(); }
  catch { throw new Error("That did not work. Check your internet, then try again. Your words are still here."); }
  if (res.status === 401 && path !== "/api/login") throw new Error("You have been signed out. Copy your words if you want to keep them, then sign in again.");
  if (!res.ok) throw Object.assign(new Error(data.error || "Something went wrong. Please try again."), { status: res.status });
  return data;
}
const ICONS = { lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', people: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.4A6.5 6.5 0 0 1 21.5 20"/>', tick: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5m0 3.2v.1"/>', back: '<path d="m14 6-6 6 6 6"/>' };
export const ico = (k) => `<svg class="cd-ico" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k]}</svg>`;
export const HELP = `<p class="cd-help">Your worker may not see this straight away. In an emergency call <a class="cd-tap" href="tel:999">999</a>. <a class="cd-tap" href="/support.html" target="_blank" rel="noopener">Get support now (opens a new tab)</a></p>`;
const lines = (words) => `<dl class="cd-words">${PARTS.filter(([k]) => words[k]).map(([k, l]) => `<div><dt>${l}</dt><dd>${esc(show(k, words[k]))}</dd></div>`).join("")}</dl>`;
const label = (shared) => `<span class="cd-label ${shared ? "cd-is-shared" : ""}">${ico(shared ? "people" : "lock")}${shared ? "Shared" : "Private"}</span>`;
export const asText = (words) => PARTS.filter(([k]) => words[k]).map(([k, l]) => `${l}: ${show(k, words[k])}`).join("\n");

export function openCards(root, { home = null, draft = null, onChange = () => {}, onBack = () => {} } = {}) {
  useCss();
  let cards = home?.cards ?? [], busy = false;
  const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/London" });
  const $ = (s) => root.querySelector(s);
  // Every screen is drawn here, so the heading takes the focus and the emergency line is always on it.
  const draw = (title, html, { back = list, backWord = "Back to my cards", said = "" } = {}) => {
    root.innerHTML = `<div class="cd"><header class="cd-head"><button type="button" class="cd-quiet cd-back" data-back>${ico("back")}${backWord}</button>
      <h1 tabindex="-1" class="cd-h">${title}</h1></header><p class="cd-live" role="status"></p>${html}<p class="cd-err" role="alert"></p>${HELP}</div>`;
    $("[data-back]").onclick = back;
    $(".cd-h").focus();
    if (said) live(said);
  };
  const live = (m) => { $(".cd-live").innerHTML = ico("tick") + esc(m); }; // set after it is on the page, so it is read out
  // at: the box it is about. The message moves beside it, and the box is marked and gets the focus.
  const fail = (e, at) => {
    const x = $(".cd-err");
    if (!x) return;
    root.querySelectorAll("[aria-invalid]").forEach((i) => i.removeAttribute("aria-invalid"));
    if (at) { at.closest(".cd-field, fieldset").append(x); at.setAttribute("aria-invalid", "true"); at.focus(); }
    x.innerHTML = ico("alert") + esc(e.message);
    if (!at) x.scrollIntoView({ block: "nearest" });
  };
  // One save at a time: a double tap never makes two cards.
  const act = async (body, then) => {
    if (busy) return;
    busy = true; root.firstElementChild?.setAttribute("aria-busy", "true");
    const screen = root.firstElementChild;
    try { cards = (await send("/api/my/card", body)).cards; onChange(cards); if (root.firstElementChild === screen) then(); }
    catch (e) { if (root.firstElementChild === screen) fail(e); }
    finally { busy = false; screen?.removeAttribute("aria-busy"); }
  };

  // ---------- The list ----------
  const reply = (x, i, all) => {
    const over = x.kind !== "suggest" && x.due && x.due < today() && !all.slice(i + 1).some((y) => y.kind !== "suggest"), who = esc(x.by.split(" ")[0]);
    return `<article class="cd-reply"><h3>${who} ${{ accept: "agreed", suggest: "suggested", update: "sent an update" }[x.kind]}</h3><p>${esc(x.text)}</p>
      <p class="cd-small">${esc(x.by)}, ${short(x.at)}.${x.due ? ` ${{ accept: "Will do it by", suggest: "Day:", update: "Next update by" }[x.kind]} ${short(x.due)}.` : ""}${over ? ` That day has gone by. You can ask ${who} about it.` : ""}${x.kind === "suggest" ? " Your card stays as you wrote it. You can change it if you want to." : ""}</p></article>`;
  };
  const went = (c, f, i) => `<li><div class="cd-top"><b>${DID.find(([k]) => k === f.did)?.[1] ?? ""}</b>${label(f.sharedWith)}</div>${f.words ? `<p>${esc(f.words)}</p>` : ""}<p class="cd-small">${short(f.at)}</p>
      ${c.shared && f.did !== "skip" ? `<button type="button" class="cd-quiet" data-do="${f.sharedWith ? "hide" : "tell"}" data-i="${i}">${f.sharedWith ? "Stop sharing this" : "Share this"}<span class="cd-sr"> check-in from ${short(f.at)}</span></button>` : ""}</li>`;
  const cardHtml = (c) => {
    const name = c.want || c.tryIt || c.help || `Check in on ${day(c.when)}`, w = c.shared?.words, stale = w && PARTS.some(([k]) => k in w && w[k] !== c[k]), part = w && !stale && PARTS.filter(([k]) => c[k] && !(k in w)).map(([, l]) => l);
    return `<article class="cd-card" data-id="${esc(c.id)}" aria-labelledby="cd-${esc(c.id)}"><div class="cd-top"><h2 id="cd-${esc(c.id)}" tabindex="-1">${esc(name)}</h2>${label(!!w)}</div>${w ? "" : `<p class="cd-small">Your worker can't see this.</p>`}
      ${lines({ ...c, ...(c.want && { want: "" }), ...(!c.want && c.tryIt && { tryIt: "" }), ...(!c.want && !c.tryIt && { help: "" }) })}
      ${part?.length ? `<p class="cd-small">Not shared: ${part.join(", ")}.</p>` : ""}
      ${stale ? `<div class="cd-note"><p>You changed this card after you shared it. Your worker still sees your old words:</p>${lines(w)}</div>` : ""}
      ${c.worker.length ? c.worker.map(reply).join("") : w ? `<p class="cd-small">No reply yet. You shared this on ${short(c.shared.at)}.</p>` : ""}
      ${c.followups.length ? `<section class="cd-went"><h3>How it went</h3><ul>${c.followups.map((f, i) => went(c, f, i)).join("")}</ul></section>` : ""}
      ${c.when && c.when <= today() && !c.followups.some((f) => f.at.slice(0, 10) >= c.when) ? `<p class="cd-note">You wanted to check in by ${day(c.when)}. Did you get a chance to try it?</p>` : ""}
      <div class="cd-row"><button type="button" class="cd-btn" data-do="check">How did it go?</button>${!w || stale || part?.length ? `<button type="button" class="cd-btn" data-do="share">${w ? "Share again" : "Share with my worker"}</button>` : ""}</div>
      <div class="cd-row"><button type="button" class="cd-quiet" data-do="edit">Change</button>${w ? `<button type="button" class="cd-quiet" data-do="unshare">Stop sharing card</button>` : ""}<button type="button" class="cd-quiet" data-do="delete">Delete</button></div></article>`;
  };
  function list(said = "", at = "") {
    if (!home) return edit(null, draft);
    draw("My support cards", `<p>Say what you want in your own words. You choose if your worker sees it.</p>
      ${cards.length ? `<button type="button" class="cd-btn cd-main" id="cd-new">Make a new card</button>${[...cards].reverse().map(cardHtml).join("")}` : `<div class="cd-empty"><p>Your saved cards will be here. A card can be one line.</p><button type="button" class="cd-btn cd-main" id="cd-new">Write my first card</button></div>`}`, { back: onBack, backWord: "Back" });
    const card = at && $(`[data-id="${CSS.escape(at)}"]`);
    if (card) { card.querySelector(".cd-top").after($(".cd-live")); card.querySelector("h2").focus(); } // said beside the card it is about
    if (typeof said === "string" && said) live(said);
    $("#cd-new").onclick = () => edit(null, null);
    root.querySelectorAll("[data-do]").forEach((b) => (b.onclick = () => {
      const c = cards.find((x) => x.id === b.closest("[data-id]").dataset.id), f = c.followups[b.dataset.i];
      ({ check: () => check(c), share: () => pick(c), edit: () => edit(c, c), tell: () => tell(c, f),
        hide: () => act({ op: "followup", id: c.id, followup: { at: f.at, sharedWith: false } }, () => list("Your worker can't see that check-in now.", c.id)),
        unshare: () => confirm("Stop sharing this card? Your worker won't see it any more. They may remember what they have read.") && act({ op: "unshare", id: c.id }, () => list("Stopped. Your worker can't see this card now.", c.id)),
        delete: () => confirm(c.shared ? "Delete this card? It goes from your list, and your worker won't see it any more. You can't get it back." : "Delete this card? You can't get it back.") && act({ op: "delete", id: c.id }, () => list("Card deleted.")) })[b.dataset.do]();
    }));
  }

  // ---------- Write or change a card ----------
  function edit(card, from) {
    const start = Object.fromEntries(PARTS.map(([k]) => [k, from?.[k] ?? ""]));
    const read = () => Object.fromEntries(PARTS.map(([k]) => [k, $(`#cd-f-${k}`).value.trim()]));
    const leave = () => { const v = read(); if (PARTS.some(([k]) => v[k] !== start[k].trim()) && !confirm("Leave without saving? Your words here will be lost.")) return; card || (home && !draft) ? list() : onBack(); };
    draw(card ? "Change my card" : "My support card", `<p>Use your own words. You can leave any part empty.</p>
      ${home ? "" : `<p class="cd-note">You are not signed in, so nothing is saved. Your words go when you close this page.</p>`}
      <form class="cd-form" novalidate>${PARTS.map(([k, l, hint]) => `<div class="cd-field"><label for="cd-f-${k}">${l}</label><span class="cd-hint" id="cd-h-${k}">${hint}</span>${k === "when" ? `<input type="date" id="cd-f-${k}" min="2020-01-01" max="2099-12-31" value="${esc(start[k])}" aria-describedby="cd-h-${k}">` : `<textarea id="cd-f-${k}" rows="2" maxlength="${MAX}" aria-describedby="cd-h-${k}">${esc(start[k])}</textarea>`}</div>`).join("")}
      ${home ? `<p class="cd-small">${card?.shared ? "Your worker keeps seeing your old words until you share again." : "Your worker can't see this unless you share it."}</p>` : ""}
      <div class="cd-row">${home ? `<button class="cd-btn cd-main" value="keep">Save just for me</button><button class="cd-btn" value="share">Save, then choose what to share</button>` : `<button class="cd-btn cd-main" value="out">See my card to send or print</button>`}<button type="button" class="cd-quiet" id="cd-skip">Skip this</button></div></form>`,
    { back: leave, backWord: card || (home && !draft) ? "Back to my cards" : "Back" });
    $("#cd-skip").onclick = leave;
    $("form").onsubmit = (e) => {
      e.preventDefault();
      const words = read(), next = e.submitter?.value;
      if ($("#cd-f-when").validity.badInput) return fail(new Error("That day is not finished. Pick a day, or leave it empty."), $("#cd-f-when"));
      if (!Object.values(words).some(Boolean)) return fail(new Error("Write something in one of the boxes first."), $("#cd-f-want"));
      if (next === "out") return pick({ ...words });
      act({ op: "save", ...(card && { id: card.id }), card: { ...words, from: from?.from ?? "own" } }, () => {
        const c = card ? cards.find((x) => x.id === card.id) : cards.at(-1);
        draft = null; // kept now: Back goes to the list
        if (next === "share") pick(c); else list(card?.shared ? "Saved just for you. Your worker still sees your old words." : "Saved just for you.", c.id);
      });
    };
  }

  // ---------- Choose the parts, see exactly what goes, then send or cancel ----------
  function pick(c) {
    const has = PARTS.filter(([k]) => c[k]), chosen = () => Object.fromEntries(has.filter(([k]) => $(`#cd-t-${k}`).checked).map(([k]) => [k, c[k]]));
    const canShare = !home && typeof navigator.share === "function";
    draw(home ? "Choose what to share" : "Choose what to send", `<section class="cd-card"><fieldset><legend>Tick the parts you want to ${home ? "share" : "use"}.</legend>
      <div class="cd-chips">${has.map(([k, l]) => `<label class="cd-chip"><input type="checkbox" id="cd-t-${k}">${ico("tick")}<span>${l}</span></label>`).join("")}</div></fieldset>
      <h2 id="cd-p-h">${home ? "What your worker will see" : "What will be in it"}</h2><blockquote class="cd-paper" id="cd-p" aria-live="polite" aria-labelledby="cd-p-h"></blockquote>
      ${home ? `<p class="cd-small">Your worker, their manager and staff who check records can read what you share. You can stop sharing later.</p>` : ""}
      <div class="cd-row cd-same">${home ? `<button type="button" class="cd-btn cd-main" data-go="worker"></button>` : canShare ? `<button type="button" class="cd-btn cd-main" data-go="out">Share</button>` : `<button type="button" class="cd-btn cd-main" data-go="copy">Copy</button><button type="button" class="cd-btn" data-go="print">Print</button>`}<button type="button" class="cd-btn" data-go="no">${home ? "Keep it private" : "Cancel"}</button></div></section>`,
    { back: () => (home ? list("Nothing was shared.", c.id) : edit(null, c)), backWord: home ? "Back to my cards" : "Back to my words" });
    const see = () => { const w = chosen(), n = Object.keys(w).length; $("#cd-p").innerHTML = n ? lines(w) : `<p class="cd-small">Nothing yet. Tick a part to see it here.</p>`; $(".cd-err").textContent = ""; $(".cd-live").textContent = "";
      const b = $('[data-go="worker"]'); if (b) b.textContent = n ? `Share ${n === 1 ? "this 1 part" : `these ${n} parts`}` : "Share with my worker"; };
    see();
    root.querySelectorAll(".cd-chip input").forEach((x) => (x.onchange = see));
    root.querySelectorAll("[data-go]").forEach((b) => (b.onclick = async () => {
      const w = chosen(), go = b.dataset.go;
      if (go === "no") return $("[data-back]").click();
      if (!Object.keys(w).length) return fail(new Error("Tick at least one part first."), $(".cd-chip input"));
      if (go === "worker") return act({ op: "share", id: c.id, fields: Object.keys(w), card: w }, () => list("Shared. Your worker can see it now.", c.id));
      if (go === "print") { document.documentElement.classList.add("cd-printing"); try { print(); } finally { document.documentElement.classList.remove("cd-printing"); } return; }
      try { if (go === "out") await navigator.share({ title: "My support card", text: asText(w) }); else { await navigator.clipboard.writeText(asText(w)); live("Copied. Paste it where you want it."); } }
      catch (e) { if (e.name !== "AbortError") fail(new Error("That did not work. You can select the words above and copy them.")); } // AbortError: they closed the share box
    }));
  }

  // ---------- The check-in ----------
  function check(c, was) { // was: an answer they came back to change
    draw("How did it go?", `<p class="cd-quote">${esc(c.want || c.tryIt || c.help || "")}</p><form class="cd-form" novalidate><fieldset><legend>Did you get a chance to try it?</legend>
      <div class="cd-chips">${DID.map(([k, l]) => `<label class="cd-chip"><input type="radio" name="did" value="${k}">${ico("tick")}<span>${l}</span></label>`).join("")}</div></fieldset>
      <div class="cd-field" id="cd-more"><label for="cd-w">Anything you want to say?</label><span class="cd-hint" id="cd-w-h">You can leave this empty.</span><textarea id="cd-w" rows="3" maxlength="${MAX}" aria-describedby="cd-w-h"></textarea></div>
      <p class="cd-small">Your worker can't see this unless you share it.</p>
      <div class="cd-row"><button class="cd-btn cd-main" value="keep">Save just for me</button>${c.shared ? `<button class="cd-btn" value="share" id="cd-share">See it, then share it</button>` : ""}</div></form>`);
    const did = () => $('[name="did"]:checked')?.value;
    $("form").onchange = () => { const skip = did() === "skip", b = did() === "blocked"; $("#cd-more").hidden = skip; if ($("#cd-share")) $("#cd-share").hidden = skip;
      $('label[for="cd-w"]').textContent = b ? "What got in the way?" : "Anything you want to say?"; $("#cd-w-h").textContent = b ? "Use your own words. For example: the kitchen was busy. You can leave this empty." : "You can leave this empty."; };
    if (was) { $(`[name="did"][value="${was.did}"]`).checked = true; $("#cd-w").value = was.words; $("form").onchange(); }
    $("form").onsubmit = (e) => {
      e.preventDefault();
      if (!did()) return fail(new Error("Pick one answer first. You can pick Skip."), $('[name="did"]'));
      const f = { did: did(), words: did() === "skip" ? "" : $("#cd-w").value.trim() };
      if (e.submitter?.value === "share") return tell(c, f, true);
      act({ op: "followup", id: c.id, followup: { ...f, sharedWith: false } }, () => list("Saved just for you.", c.id));
    };
  }
  // A check-in is previewed before it is shared too. fresh: not saved yet.
  function tell(c, f, fresh = false) {
    draw("Share how it went", `<section class="cd-card"><h2 id="cd-p-h">What your worker will see</h2><blockquote class="cd-paper" aria-labelledby="cd-p-h"><dl class="cd-words"><div><dt>Did you get a chance to try it?</dt><dd>${DID.find(([k]) => k === f.did)[1]}</dd></div>${f.words ? `<div><dt>In your words</dt><dd>${esc(f.words)}</dd></div>` : ""}</dl></blockquote>
      <div class="cd-row cd-same"><button type="button" class="cd-btn cd-main" id="cd-send">Share this</button><button type="button" class="cd-btn" id="cd-keep">${fresh ? "Save just for me" : "Keep it private"}</button></div></section>`, { back: () => (fresh ? check(c, f) : list("Nothing was shared.", c.id)), backWord: fresh ? "Back to my words" : "Back to my cards" });
    const go = (sharedWith, said) => () => act({ op: "followup", id: c.id, followup: { ...(fresh ? { did: f.did } : { at: f.at }), words: f.words, sharedWith } }, () => list(said, c.id));
    $("#cd-send").onclick = go(true, "Shared. Your worker can see it now.");
    $("#cd-keep").onclick = fresh ? go(false, "Saved just for you.") : () => list("Nothing was shared.", c.id);
  }

  if (draft || !home) edit(null, draft); else list();
}
