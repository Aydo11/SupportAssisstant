// The staff side of My Week (tenant.js): what a tenant chose to share, in their words, with a separate space for the worker's reply;
// the tenant's own sign-in; and the row on Today. Nothing here says whether anything private is saved.
import { worryCard } from "/worrycard.js";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const nice = (d) => new Date(d.length === 10 ? `${d}T12:00:00Z` : d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Europe/London" });
const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/London" });
const PARTS = [["want", "What I want to do"], ["tryIt", "What I'll try"], ["help", "What I'd like help with"], ["when", "When I want to check in"]];
const DID = { yes: "Tried it", partly: "Partly tried it", blocked: "Something got in the way", skip: "Skipped" };
const KIND = { accept: "Agreed to do this", suggest: "Suggested a change", update: "What happened" };
const FORMS = { accept: ["What will you do?", "By when", "Send: I'll do this"], suggest: ["What do you suggest? Their own words stay as they are.", "Day (optional)", "Send suggestion"], update: ["What happened, or what changed?", "Next date (optional)", "Send update"] };

// el: an empty element on the resident's Overview. Nothing shared: nothing at all is drawn.
export async function sharedCards(el, r, { api, toast, canReply }) {
  const { cards } = await api(`/api/cards?id=${encodeURIComponent(r.id)}`);
  if (!el.isConnected) return;
  const first = r.name.split(" ")[0];
  const draw = (cards, focus = "") => {
    if (!cards.length) return (el.innerHTML = "");
    el.innerHTML = `<section class="card tc" aria-labelledby="tc-h"><div><h2 id="tc-h" tabindex="-1">Shared by ${esc(first)}</h2><p class="muted">${esc(first)}'s own words, from My Week. Only what ${esc(first)} chose to share. You can't change them.</p></div><div class="tc-worry"></div>
      ${[...cards].reverse().map((c) => { const last = c.worker.filter((x) => x.kind !== "suggest").at(-1), late = last?.due && last.due < today();
        return `<article class="tc-card stack" data-card="${esc(c.id)}" aria-label="Card shared ${nice(c.at)}"><dl class="tc-words">${PARTS.filter(([k]) => c.words[k]).map(([k, l]) => `<div><dt>${l}</dt><dd>${k === "when" ? nice(c.words[k]) : `“${esc(c.words[k])}”`}</dd></div>`).join("")}</dl><p class="muted">Shared ${nice(c.at)}</p>
        ${c.followups.length ? `<div><h3>How it went, in ${esc(first)}'s words</h3><ul class="tc-list">${c.followups.map((f) => `<li><b>${DID[f.did]}</b> <span class="muted">${nice(f.at)}</span>${f.words ? `<p>“${esc(f.words)}”</p>` : ""}</li>`).join("")}</ul></div>` : ""}
        ${c.worker.length ? `<div><h3>Staff replies</h3><ul class="tc-list">${c.worker.map((x) => `<li><b>${KIND[x.kind]}</b> <span class="muted">${esc(x.by)}, ${nice(x.at)}</span><p>${esc(x.text)}</p>${x.due ? `<p>By ${nice(x.due)}${x === last && late ? ` <span class="pill RED">Late</span>` : ""}</p>` : ""}</li>`).join("")}</ul></div>` : ""}
        ${canReply ? `<div class="actions"><button type="button" class="btn" data-op="${c.worker.length ? "update" : "accept"}">${c.worker.length ? "Add what happened" : "I'll do this"}</button><button type="button" class="btn ghost" data-op="${c.worker.length ? "accept" : "update"}">${c.worker.length ? "I'll do this" : "Add what happened"}</button><button type="button" class="btn ghost" data-op="suggest">Suggest a change</button></div><div class="tc-form"></div>` : ""}</article>`; }).join("")}</section>`;
    // The app's own worry check, on their shared words only. It shows the help; it never raises anything by itself.
    if (canReply) worryCard(el.querySelector(".tc-worry"), { text: () => cards.flatMap((c) => [c.words.want, c.words.tryIt, c.words.help, ...c.followups.map((f) => f.words)]).filter(Boolean).join("\n"), r, api, toast }).check();
    el.querySelectorAll("[data-op]").forEach((b) => (b.onclick = () => form(b.closest("[data-card]"), b.dataset.op, b)));
    if (focus) el.querySelector(focus)?.focus();
  };
  const form = (card, op, from) => {
    const [what, by, go] = FORMS[op], box = card.querySelector(".tc-form"), id = card.dataset.card;
    el.querySelectorAll(".tc-form").forEach((x) => (x.innerHTML = "")); // one form at a time
    box.innerHTML = `<form class="stack" novalidate><div><label for="tc-text">${what}</label><textarea id="tc-text" rows="2" maxlength="400" aria-describedby="tc-hint"></textarea><div class="muted" id="tc-hint">${esc(first)} will read this, with your name. Use plain, kind words.</div></div>
      <div><label for="tc-due">${by}</label><input type="date" id="tc-due" min="${today()}" style="max-width:14em"></div><div class="alert" role="alert" hidden></div>
      <div class="actions"><button class="btn">${go}</button><button type="button" class="btn ghost" data-no>Cancel</button></div></form>`;
    const f = box.querySelector("form"), alert = f.querySelector(".alert"), say = (m, at) => { alert.textContent = m; alert.hidden = false; at?.focus(); };
    f.querySelector("#tc-text").focus();
    f.querySelector("[data-no]").onclick = () => { box.innerHTML = ""; from.focus(); };
    f.onsubmit = async (e) => {
      e.preventDefault();
      const text = f.querySelector("#tc-text").value.trim(), due = f.querySelector("#tc-due").value, send = f.querySelector(".btn");
      if (!text) return say("Write what you will tell them first.", f.querySelector("#tc-text"));
      if (op === "accept" && !due) return say("Pick the day you will do it by.", f.querySelector("#tc-due"));
      send.disabled = true;
      try { const out = await api("/api/cards", { id: r.id, card: id, op, text, due }); toast(`Sent to ${first}`); draw(out.cards, "#tc-h"); }
      catch (err) { send.disabled = false; say(err.message); }
    };
  };
  draw(cards);
}

// Whether they have a My Week sign-in. A manager or admin makes, resets or turns it off. Nothing shows while tenant sign-in is off.
export async function tenantSignIn(el, r, { api, toast, canManage }) {
  const first = r.name.split(" ")[0], draw = (a, focus) => {
    if (!a.on || !el.isConnected) return;
    const have = a.status === "active", none = a.status === "none";
    el.innerHTML = `<section class="card ta" aria-labelledby="ta-h"><div><h2 id="ta-h" tabindex="-1">My Week sign-in</h2><p>${none ? `${esc(first)} has no sign-in.` : have ? `${esc(first)} has a sign-in. Username: <b>${esc(a.username)}</b>` : `${esc(first)}'s sign-in is turned off.`}</p>
      <p class="muted">${canManage ? `It lets ${esc(first)} plan their week and share cards with you. You can't see what they keep private.` : "A manager or admin makes and changes it."}</p></div>
      ${a.temp ? `<div class="alert ta-temp" role="status"><b>Temporary password: <code>${esc(a.temp)}</code></b><div>You won't see this again. Give it to ${esc(first)} in person. They pick their own when they first sign in.</div></div>` : ""}
      ${canManage ? `${none ? `<form class="stack" novalidate><div><label for="ta-user">Username</label><input id="ta-user" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="40" value="${esc(r.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim().replaceAll(" ", ".").slice(0, 40))}" style="max-width:20em"></div><div class="actions"><button class="btn">Make a sign-in</button></div></form>`
        : `<div class="actions"><button type="button" class="btn ghost" data-ta="reset">${have ? "Reset the password" : "Turn it back on, with a new password"}</button>${have ? `<button type="button" class="btn ghost" data-ta="off">Turn it off</button>` : ""}</div>`}` : ""}<div class="alert ta-err" role="alert" hidden></div></section>`;
    if (focus) el.querySelector("#ta-h").focus();
    const go = async (body, btn) => {
      btn.disabled = true;
      try { draw(await api("/api/tenant-account", { id: r.id, ...body }), true); toast("Saved"); }
      catch (e) { btn.disabled = false; const x = el.querySelector(".ta-err"); x.textContent = e.message; x.hidden = false; }
    };
    const f = el.querySelector("form");
    if (f) f.onsubmit = (e) => { e.preventDefault(); go({ op: "create", username: f.querySelector("#ta-user").value }, f.querySelector(".btn")); };
    el.querySelectorAll("[data-ta]").forEach((b) => (b.onclick = () => (b.dataset.ta === "off" ? confirm(`Turn off ${first}'s sign-in? They are signed out now. What they saved is kept.`) : confirm(`Make a new password for ${first}? The old one stops working.`)) && go({ op: b.dataset.ta }, b)));
  };
  draw(await api(`/api/tenant-account?id=${encodeURIComponent(r.id)}`));
}

// Today: one row for each person whose shared card needs a reply, in the same list as the urgent items (oversight.js). "" when there are none.
export function waitingHtml(waiting, residents) {
  const rows = waiting.map((w) => ({ ...w, r: residents.find((x) => x.id === w.id) })).filter((w) => w.r).sort((a, b) => b.serious - a.serious || (a.why === b.why ? 0 : a.why === "late" ? -1 : 1));
  if (!rows.length) return "";
  return `<section class="card ov tc-today" aria-labelledby="tc-t-h"><h2 id="tc-t-h">Shared with you <span class="count">${rows.length}</span></h2><div class="ov-list">${rows.map((w) => `<a class="ov-row${w.serious ? " sg" : ""}" href="#/residents/${esc(w.id)}"><span class="pill ${w.serious || w.why === "late" ? "RED" : "AMBER"}">${w.serious ? "Read today" : w.why === "late" ? "Late" : "New"}</span>
    <span class="ov-main"><span><b>${esc(w.r.name)}</b> · ${w.why === "late" ? "A day you gave has gone by" : "Shared something with you"}</span><span class="muted">${w.serious ? "Some of the words may be a safety worry. Read it now." : w.why === "late" ? "Tell them what happened, or give a new day." : "Read it and reply."}</span></span>
    <span class="ov-who muted">${w.r.worker ? esc(w.r.worker) : "No key worker"}</span><span class="ov-go" aria-hidden="true">Open file →</span></a>`).join("")}</div></section>`;
}
