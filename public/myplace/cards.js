// My support cards (My Week): four short parts in the tenant's own words, kept private until they choose what to share.
// openCards(root, { home, draft, onChange, onBack }). home is null for a visitor: then nothing is saved or sent from here.
// The server checks everything again (tenant.js). Everything drawn from saved words goes through esc.
import { pic, openDays } from "./tiles.js";
import { still, clink, useCss as tileCss } from "./coins.js";
import { daysBetween } from "./moneyplan.js";
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const PARTS = [["want", "What I want to do", "hobby"], ["tryIt", "What I'll try", "small"], ["help", "What I'd like help with", "together"], ["when", "When I want to check in", "date"]];
export const DID = [["yes", "Yes"], ["partly", "Partly"], ["blocked", "Something got in the way"], ["skip", "Skip"]];
// The tiles for each part. What is on a tile is exactly what it adds, after the part's first words.
const OFTEN = ["How often?", [["once this week", "every-once"], ["twice this week", "every-twice"], ["every day", "every-daily"]]], TIME = ["What time of day?", [["in the morning", "morning"], ["in the afternoon", "afternoon"], ["in the evening", "evening"]]];
export const BUILD = {
  want: { stem: "I want to", what: [["cook tea at home", "cook"], ["plan a food shop", "food"], ["get out more", "outside"], ["see my family", "family"], ["see my friends", "friends"], ["do my hobby", "hobby"], ["go to the gym", "gym"], ["keep my room tidy", "tidy"], ["save some money", "jar"], ["sleep better", "sleep"], ["sort out my post", "form"], ["make time to rest", "rest"]], more: [OFTEN, TIME, ["Who with?", [["on my own", "alone"], ["with someone", "together"]]]] },
  tryIt: { stem: "I'll", what: [["start small", "small"], ["write a list", "list"], ["set an alarm", "alarm"], ["pick a day", "date"], ["make a phone call", "phone"], ["look up what's on", "look"], ["find the right bus", "bus"], ["put some money aside", "jar"], ["get my things ready", "tidy"], ["ask someone to come", "talk"]], more: [OFTEN, TIME] },
  help: { stem: "I'd like someone to", what: [["come with me", "together"], ["show me how", "show"], ["talk it through with me", "talk"], ["remind me", "remind"], ["help me fill in a form", "form"], ["help me make a call", "phone"], ["help me find what's on", "look"], ["help me plan my money", "money"]], more: [["How often?", [["the first time", "every-once"], ["every week", "every-week"]]], TIME] },
};
const TYPED = "(their own words)";
// The sentence as pieces: { t: text, w: the tile it came from }. Their own words come first, just as they wrote them.
export function sentence(k, picks, typed = "") {
  const { stem, what, more } = BUILD[k], own = typed.trim(), main = picks.filter((w) => what.some(([x]) => x === w)), out = own ? [{ t: own, w: TYPED }] : [];
  if (!main.length) return out;
  out.push({ t: `${own ? " " : ""}${stem} ` });
  main.forEach((w, i) => out.push(...(i ? [{ t: i === main.length - 1 ? " and " : ", " }] : []), { t: w, w }));
  for (const [, all] of more) { const w = all.map(([x]) => x).find((x) => picks.includes(x)); if (w) out.push({ t: " " }, { t: w, w }); }
  return [...out, { t: "." }];
}
// On or off. Only one answer to each "How often?", "What time of day?" and "Who with?".
export function toggle(k, picks, w) {
  if (picks.includes(w)) return picks.filter((x) => x !== w);
  const group = BUILD[k].more.map(([, all]) => all.map(([x]) => x)).find((all) => all.includes(w)) ?? [];
  return [...picks.filter((x) => !group.includes(x)), w];
}
// The picture hops from its tile to its place in the sentence.
function hop(img, to) {
  if (still()) return;
  const a = img.getBoundingClientRect(), b = to.getBoundingClientRect(), g = img.cloneNode();
  Object.assign(g.style, { position: "fixed", left: `${a.left}px`, top: `${a.top}px`, zIndex: 20, pointerEvents: "none" }); img.closest(".cd").append(g);
  const end = `translate(${b.left + b.width / 2 - a.left - a.width / 2}px, ${b.top + b.height / 2 - a.top - a.height / 2}px) scale(.5)`;
  g.animate([{ transform: "none" }, { transform: end, opacity: .6 }], { duration: 220, easing: "cubic-bezier(.3,.7,.4,1)" }).finished.finally(() => { g.remove(); clink(to, "cn-drop"); });
}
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
  useCss(); tileCss();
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
  // The card itself, with a row for each part. A new card goes through the parts one at a time first.
  // said: words they wrote, now or before. picks: tiles tapped since. The sentence is both, and nothing else.
  function edit(card, from) {
    const start = Object.fromEntries(PARTS.map(([k]) => [k, from?.[k] ?? ""])), said = { ...start }, picks = { want: [], tryIt: [], help: [] };
    const words = (k) => (k === "when" ? said.when : sentence(k, picks[k], said[k]).map((b) => b.t).join("")).trim();
    const read = () => Object.fromEntries(PARTS.map(([k]) => [k, words(k)])), any = () => PARTS.some(([k]) => words(k));
    const leave = () => { if (PARTS.some(([k]) => words(k) !== start[k].trim()) && !confirm("Leave without saving? Your words here will be lost.")) return; card || (home && !draft) ? list() : onBack(); };
    const out = { back: leave, backWord: card || (home && !draft) ? "Back to my cards" : "Back" };
    const visitor = home ? "" : `<p class="cd-note">You are not signed in, so nothing is saved. Your words go when you close this page.</p>`;

    function paper(at = "") {
      draw(card ? "Change my card" : "My support card", `<p>Tap a part to change it. You can leave any part empty.</p>${visitor}
        <form class="cd-form" novalidate><div class="cd-parts">${PARTS.map(([k, l, p]) => `<button type="button" class="cd-part" data-part="${k}">${pic(BUILD[k]?.what.find(([w]) => words(k).includes(w))?.[1] ?? p)}<span><small>${l}</small>${words(k) ? `<b>${esc(show(k, words(k)))}</b>` : "<i>Tap to add</i>"}</span></button>`).join("")}</div>
        ${home ? `<p class="cd-small">${card?.shared ? "Your worker keeps seeing your old words until you share again." : "Your worker can't see this unless you share it."}</p>` : ""}
        <div class="cd-row">${home ? `<button class="cd-btn cd-main" value="keep">Save just for me</button><button class="cd-btn" value="share">Save, then choose what to share</button>` : `<button class="cd-btn cd-main" value="out">See my card to send or print</button>`}<button type="button" class="cd-quiet" id="cd-skip">Skip this</button></div></form>`, out);
      root.querySelectorAll("[data-part]").forEach((b) => (b.onclick = () => part(PARTS.findIndex(([k]) => k === b.dataset.part), false)));
      if (at) $(`[data-part="${at}"]`).focus();
      $("#cd-skip").onclick = leave;
      $("form").onsubmit = (e) => {
        e.preventDefault();
        const w = read(), next = e.submitter?.value;
        if (!any()) return fail(new Error("Put something on your card first. Tap any part."));
        if (next === "out") return pick({ ...w });
        act({ op: "save", ...(card && { id: card.id }), card: { ...w, from: from?.from ?? "own" } }, () => {
          const c = card ? cards.find((x) => x.id === card.id) : cards.at(-1);
          draft = null; // kept now: Back goes to the list
          if (next === "share") pick(c); else list(card?.shared ? "Saved just for you. Your worker still sees your old words." : "Saved just for you.", c.id);
        });
      };
    }

    // One part. guided: Next goes on to the next part, not back to the card.
    function part(i, guided) {
      const [k, l] = PARTS[i], go = () => (!guided || i === PARTS.length - 1 ? paper(k) : part(i + 1, true));
      const nav = `<div class="cd-row"><button type="button" class="cd-btn cd-main" id="cd-next"></button><button type="button" class="cd-quiet" id="cd-end">Finish here</button></div>`;
      const label = () => { $("#cd-next").textContent = !guided ? "Done" : words(k) ? "Next" : "Skip this part"; $("#cd-end").hidden = !guided || i === PARTS.length - 1 || !any(); };
      const at = !guided ? { back: () => paper(k), backWord: "Back to my card" } : i ? { back: () => part(i - 1, true), backWord: "Back" } : out;
      if (k === "when") {
        draw(l, `<p class="cd-line cd-day" role="status"></p><div id="cd-days"></div>${nav}`, at);
        const tell = () => { $(".cd-day").innerHTML = words(k) ? `<span>${day(words(k))}</span><button type="button" class="cd-quiet" id="cd-none">No day</button>` : "Tap the day you want to look back at this."; if ($("#cd-none")) $("#cd-none").onclick = () => { said.when = ""; days.set(""); tell(); days.focus(); }; label(); };
        const days = openDays($("#cd-days"), { value: said.when, from: today(), today: today(), label: l, typed: "The day", onPick: (d) => { said.when = d; tell(); },
          check: (d) => (d === start.when ? "" : d < today() ? "That day has gone. Pick today or a later day." : daysBetween(today(), d) > 366 ? "Pick a day in the next 12 months." : "") });
        tell();
      } else {
        const { stem, what, more } = BUILD[k], tile = ([w, p]) => `<button type="button" class="ti-tile" data-w="${esc(w)}" aria-pressed="false">${pic(p)}<span>${esc(w)}</span></button>`;
        draw(l, `${guided && !i ? visitor : ""}<div class="cd-build"><div class="cd-line"></div><p class="cd-sr" role="status"></p>
            <div class="ti-tiles">${what.map(tile).join("")}</div><div class="cd-more">${more.map(([q, all]) => `<h2>${q}</h2><div class="ti-tiles">${all.map(tile).join("")}</div>`).join("")}</div></div>
          <div class="cd-field" hidden><label for="cd-f-${k}">In my own words</label><span class="cd-hint" id="cd-h-${k}">Type, or use the microphone on your keyboard.</span><textarea id="cd-f-${k}" rows="3" maxlength="${MAX}" aria-describedby="cd-h-${k}"></textarea></div>
          <button type="button" class="cd-quiet" id="cd-own"></button>${nav}`, at);
        const line = $(".cd-line"), box = $("textarea");
        const see = (speak = true) => {
          const bits = sentence(k, picks[k], said[k]);
          line.innerHTML = bits.length ? bits.map((b) => (b.w ? `<button type="button" class="cd-bit" data-off="${esc(b.w)}" aria-label="Take off: ${esc(b.t)}">${esc(b.t)}</button>` : esc(b.t))).join("") : `<span class="cd-small">${stem}…</span>`;
          root.querySelectorAll(".cd-build .ti-tile").forEach((b) => b.setAttribute("aria-pressed", picks[k].includes(b.dataset.w)));
          $(".cd-more").hidden = !picks[k].some((w) => what.some(([x]) => x === w));
          if (speak) $(".cd-build [role=status]").textContent = words(k) || "Nothing picked.";
          $("#cd-own").textContent = !box.parentElement.hidden ? "Use pictures instead" : words(k) ? "Change the words" : "Use my own words";
          $(".cd-err").textContent = ""; label();
        };
        $(".cd-build").onclick = (e) => {
          const b = e.target.closest("button"); if (!b) return;
          if (b.dataset.off === TYPED) said[k] = ""; else picks[k] = toggle(k, picks[k], b.dataset.w ?? b.dataset.off);
          if (words(k).length > MAX) { picks[k] = toggle(k, picks[k], b.dataset.w); return fail(new Error("That is as much as fits on one part.")); }
          see();
          if (b.dataset.off) return (line.querySelector("button") ?? $(".ti-tile")).focus({ preventScroll: true });
          const bit = line.querySelector(`[data-off="${CSS.escape(b.dataset.w)}"]`); if (bit) hop(b.querySelector("img"), bit);
        };
        box.oninput = () => { said[k] = box.value; picks[k] = []; see(false); };
        $("#cd-own").onclick = () => { const on = box.parentElement.hidden; box.parentElement.hidden = !on; $(".cd-build").hidden = on; if (on) box.value = words(k); see(false); (on ? box : $(".ti-tile")).focus(); };
        see(false);
      }
      $("#cd-next").onclick = go; $("#cd-end").onclick = () => paper(k);
    }
    PARTS.some(([k]) => start[k]) ? paper() : part(0, true);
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
