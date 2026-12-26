// Settings → Safeguarding guidance and contacts, and Session activities. Rules, starting cards and guidanceHtml: sessionlib.js.
// Managers and admins change them; support workers and auditors read them.
import { CARD_FIELDS, CARD_TOPICS, CONTACT_MAX, SEED_CARDS, NO_GUIDANCE, cleanCard, cleanGuidance, stillNeeded, stateOf, cardNote, longDate, guidanceHtml } from "/sessionlib.js";
import { icon } from "/shell.js";
import { ask } from "/ask.js";
import { esc } from "/aiui.js";
export { guidanceHtml };

const pill = (kind, text) => (text ? `<span class="pill ${kind}">${kind === "AMBER" ? `${icon("warn", 14)} ` : ""}${esc(text)}</span>` : "");
const andList = (a) => (a.length > 1 ? `${a.slice(0, -1).join(", ")} and ${a.at(-1)}` : a[0]);
const signed = (x, today) => (stateOf(x, today) === "missing" ? "" : `Owner: ${esc(x.owner)} · Review by ${longDate(x.reviewBy)}`);
// One activity card, all of it, to read.
export const cardHtml = (c) => `<dl class="sl-card">${CARD_FIELDS.slice(1).map(([k, label]) => `<dt>${label}</dt><dd>${k === "adapt" ? `<ul>${c.adapt.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : esc(c[k])}</dd>`).join("")}</dl>`;

export async function sessionHelpCards(guideEl, actsEl, { api, toast, user }) {
  const role = user().role, canEdit = ["manager", "admin"].includes(role);
  if (!canEdit && !["worker", "auditor"].includes(role)) return;
  let data, editing = null; // editing: "guidance", "new" or a card's id
  const open = new Set();
  try { data = await api("/api/session-help"); } catch (err) {
    guideEl.innerHTML = `<div class="card stack"><h2>Safeguarding guidance and contacts</h2>${guidanceHtml(null)}<div class="muted">${err.offline ? "It needs signal the first time." : esc(err.message)}</div><div class="row"><button type="button" class="btn ghost">Try again</button></div></div>`;
    guideEl.querySelector("button").onclick = () => sessionHelpCards(guideEl, actsEl, { api, toast, user });
    return;
  }
  const page = guideEl.parentElement, $ = (q) => page.querySelector(q), today = data.today;

  // ---------- Forms ----------
  const box = (k, label, max, v, { rows = 0, hint = "", extra = "" } = {}) => `<div><label for="sl-${k}">${label}</label>${hint ? `<div class="muted" id="sl-${k}-h">${hint}</div>` : ""}
    ${rows ? `<textarea id="sl-${k}" name="${k}" rows="${rows}" maxlength="${max}"${hint ? ` aria-describedby="sl-${k}-h"` : ""}>${esc(v)}</textarea>` : `<input id="sl-${k}" name="${k}" maxlength="${max}" value="${esc(v)}"${hint ? ` aria-describedby="sl-${k}-h"` : ""}${extra}>`}</div>`;
  const approval = (x) => `<fieldset class="stack"><legend class="label">Approval</legend><div class="muted">Leave these empty until your organisation has approved it.</div>
    ${box("owner", "Owner (a named person)", 80, x.owner)}
    <div><label for="sl-reviewBy">Review by</label><input type="date" id="sl-reviewBy" name="reviewBy" value="${esc(x.reviewBy)}"></div></fieldset>`;
  const foot = (more = "") => `<div class="row wrap"><button class="btn">Save</button><button type="button" class="btn ghost" data-cancel>Cancel</button>${more}</div>`;
  const cardForm = (c = {}) => `<form class="stack sl-form" data-nokeep novalidate>
    ${CARD_FIELDS.map(([k, label, max]) => (k === "adapt" ? box(k, label, 1300, (c.adapt ?? []).join("\n"), { rows: 5, hint: "One idea on each line." }) : box(k, label, max, c[k], { rows: k === "title" ? 0 : max > 200 ? 4 : 2 })
      + (k === "title" ? `<div><label for="sl-topic">Topic</label><select id="sl-topic" name="topic">${CARD_TOPICS.map(([id, l]) => `<option value="${id}"${(c.topic ?? "open") === id ? " selected" : ""}>${l}</option>`).join("")}</select></div>` : ""))).join("")}
    ${approval(c)}${foot(SEED_CARDS.some((s) => s.id === c.id) ? `<button type="button" class="btn ghost" data-restore>Put back the first words</button>` : "")}</form>`;
  const contactRow = (c = {}) => `<fieldset class="sl-contact stack"><legend class="label"></legend>
    ${[["role", "Job", 80, ""], ["name", "Name", 80, ""], ["phone", "Phone", 20, ' inputmode="tel"'], ["when", "When to ring", 120, ""]].map(([k, l, max, extra]) => `<label>${l}<input data-c="${k}" maxlength="${max}" value="${esc(c[k])}"${extra}></label>`).join("")}
    <div class="row wrap"><button type="button" class="btn ghost sm" data-up>Move up</button><button type="button" class="btn ghost sm" data-gone>Remove</button></div></fieldset>`;
  const guideForm = (g) => `<form class="stack sl-form" data-nokeep novalidate>
    ${box("text", "What to do", 6000, g.text, { rows: 8, hint: "Copy your organisation's own words. Pathway never writes them for you." })}
    ${box("link", "Where the full procedure is", 300, g.link, { hint: "A web link, or where to find it." })}${box("version", "Version", 40, g.version)}
    <div id="sl-contacts" class="stack">${(g.contacts.length ? g.contacts : [{}, {}]).map(contactRow).join("")}</div>
    <div class="row"><button type="button" class="btn ghost" id="sl-more">${icon("add", 18)} Add a contact</button></div>
    <fieldset class="stack"><legend class="label">Out of hours</legend>${box("outOfHoursName", "Who answers", 80, g.outOfHours.name)}
      <div class="muted">${g.outOfHours.phone ? `They ring the on-call number: <b>${esc(g.outOfHours.phone)}</b>.` : "No on-call number yet."} ${role === "admin" ? "Change it under On-call number on this page." : "An admin sets it in Settings."}</div></fieldset>
    ${approval(g)}${foot()}</form>`;

  // Checks with the server's own rules first, so the message sits by the box it is about and nothing typed is lost.
  function wireForm(f, { check, body, back, after, said }) {
    const btn = f.querySelector(".btn:not(.ghost)"), msg = Object.assign(document.createElement("div"), { id: "sl-err", className: "warn-text" });
    msg.setAttribute("role", "alert"); btn.closest(".row").before(msg);
    f.querySelector("[data-cancel]").onclick = () => { editing = null; draw(); back(); };
    f.onsubmit = async (e) => {
      e.preventDefault();
      f.querySelectorAll("[aria-invalid]").forEach((x) => { x.removeAttribute("aria-invalid"); x.removeAttribute("aria-errormessage"); });
      msg.textContent = "";
      try { check(); } catch (err) {
        const at = /^contact-(\d+)$/.exec(err.field ?? ""), bad = at ? f.querySelectorAll(".sl-contact")[at[1]]?.querySelector(/phone/.test(err.message) ? '[data-c="phone"]' : "input") : f.elements[err.field];
        if (bad) { bad.setAttribute("aria-invalid", "true"); bad.setAttribute("aria-errormessage", "sl-err"); (bad.closest("label") ?? bad).after(msg); bad.focus(); }
        msg.textContent = err.message;
        return;
      }
      btn.disabled = true;
      try { data = await api("/api/session-help", body()); editing = null; draw(); toast(said); after(); }
      catch (err) { btn.closest(".row").before(msg); msg.textContent = err.message; btn.disabled = false; btn.focus(); }
    };
  }

  // ---------- Guidance ----------
  function drawGuidance() {
    const g = data.guidance, state = stateOf(g, today), need = stillNeeded(g);
    guideEl.innerHTML = `<details class="card" id="guidance-card"${open.has("guidance") || editing === "guidance" ? " open" : ""}><summary><span class="sl-sum"><h2>Safeguarding guidance and contacts</h2>${state === "ok" ? "" : pill("AMBER", state === "outofdate" ? "Out of date" : "Not finished")}</span></summary><div class="stack">
      ${editing === "guidance" ? guideForm(g) : `${canEdit ? `<div class="muted">This is what workers see when they pause a visit to get help.</div>${need.length ? `<div class="sl-warn"><b>Still needed:</b> ${andList(need)}.</div>` : ""}` : ""}
        <div class="card soft">${guidanceHtml(g, today)}</div>
        ${canEdit ? `${g.changedBy ? `<div class="muted">Last changed by ${esc(g.changedBy)}, ${longDate(g.changedAt.slice(0, 10))}</div>` : ""}<div class="row"><button type="button" class="btn" id="sl-g-edit">${g.changedBy || g.text ? "Change" : "Add your guidance"}</button></div>` : ""}`}</div></details>`;
    const d = $("#guidance-card"), back = () => $("#sl-g-edit")?.focus();
    d.ontoggle = () => (d.open ? open.add("guidance") : open.delete("guidance"));
    $("#sl-g-edit")?.addEventListener("click", () => { editing = "guidance"; draw(); $("#sl-text").focus(); });
    const f = d.querySelector("form");
    if (!f) return;
    const list = $("#sl-contacts"), rows = () => [...list.children];
    const name = () => { rows().forEach((r, i) => { r.querySelector("legend").textContent = i ? `Contact ${i + 1}: if they are not available` : "Contact 1: ring first"; r.querySelector("[data-up]").hidden = !i; }); $("#sl-more").hidden = rows().length >= CONTACT_MAX; };
    list.onclick = (e) => {
      const r = e.target.closest(".sl-contact"), i = rows().indexOf(r);
      if (e.target.closest("[data-up]")) { r.previousElementSibling.before(r); name(); (i > 1 ? e.target : r.querySelector("input")).focus(); toast(`Now contact ${i}`); }
      if (e.target.closest("[data-gone]")) { r.remove(); name(); (rows()[Math.min(i, rows().length - 1)]?.querySelector("input") ?? $("#sl-more")).focus(); }
    };
    $("#sl-more").onclick = () => { list.insertAdjacentHTML("beforeend", contactRow()); name(); rows().at(-1).querySelector("input").focus(); };
    name();
    const guidance = () => ({ ...Object.fromEntries(["text", "link", "version", "outOfHoursName", "owner", "reviewBy"].map((k) => [k, f.elements[k].value])), contacts: rows().map((r) => Object.fromEntries([...r.querySelectorAll("[data-c]")].map((x) => [x.dataset.c, x.value]))) });
    wireForm(f, { check: () => cleanGuidance(guidance(), { old: g, today }), body: () => ({ op: "guidance", seen: g.changedAt ?? "", guidance: guidance() }), back, after: back, said: "Guidance saved" });
  }

  // ---------- Activities ----------
  function drawActs() {
    const live = data.cards.filter((c) => c.on), count = (s) => live.filter((c) => stateOf(c, today) === s).length, wait = count("missing"), old = count("outofdate");
    actsEl.innerHTML = `<details class="card" id="acts-card"${open.has("acts") ? " open" : ""}><summary><span class="sl-sum"><h2>Session activities</h2>${role === "worker" ? "" : `${pill("AMBER", wait && `${wait} not approved`)}${pill("AMBER", old && `${old} out of date`)}`}</span></summary><div class="stack">
      <div class="muted">${canEdit ? "Ideas for a visit. Read each one, then add an owner and a review date to approve it." : "Ideas for a visit. Your manager keeps these up to date."}</div>
      ${canEdit ? (editing === "new" ? `<div class="card soft"><h3>Add an activity</h3>${cardForm()}</div>` : `<div class="row"><button type="button" class="btn" id="sl-add">${icon("add", 18)} Add an activity</button></div>`) : ""}
      <ul class="sv-list">${data.cards.filter((c) => canEdit || c.on).map((c) => `<li><details class="card sl-row" data-id="${esc(c.id)}"${open.has(c.id) || editing === c.id ? " open" : ""}><summary><span class="sl-sum"><b>${esc(c.title)}</b>${c.on ? "" : pill("soft", "Off")}${pill("AMBER", { missing: "Not approved", outofdate: "Out of date" }[stateOf(c, today)])}</span></summary>
        ${editing === c.id ? cardForm(c) : `<div class="stack">${cardNote(c, today) ? `<div class="sl-warn">${cardNote(c, today)}</div>` : ""}${cardHtml(c)}<div class="muted">${[signed(c, today), c.changedBy && `Last changed by ${esc(c.changedBy)}, ${longDate(c.changedAt.slice(0, 10))}`].filter(Boolean).join("<br>")}</div>
        ${canEdit ? `<div class="row wrap"><button type="button" class="btn ghost" data-edit>Change<span class="sr"> ${esc(c.title)}</span></button><button type="button" class="btn ghost" data-switch>Turn ${c.on ? "off" : "on"}<span class="sr"> ${esc(c.title)}</span></button></div>` : ""}</div>`}</details></li>`).join("")}</ul></div></details>`;
    const d = $("#acts-card");
    d.ontoggle = (e) => { if (e.target === d) d.open ? open.add("acts") : open.delete("acts"); };
    $("#sl-add")?.addEventListener("click", () => { editing = "new"; draw(); $("#sl-title").focus(); });
    const read = (f) => Object.fromEntries([...CARD_FIELDS.map(([k]) => k), "topic", "owner", "reviewBy"].map((k) => [k, f.elements[k].value]));
    if (editing === "new") {
      const f = actsEl.querySelector("form"), before = new Set(data.cards.map((c) => c.id)), added = () => data.cards.find((c) => !before.has(c.id));
      wireForm(f, { check: () => cleanCard(read(f), { today }), body: () => ({ op: "add", card: read(f) }), back: () => $("#sl-add").focus(), after: () => row(added().id).querySelector("summary").focus(), said: "Activity added" });
    }
    actsEl.querySelectorAll(".sl-row").forEach((r) => {
      const c = data.cards.find((x) => x.id === r.dataset.id), f = r.querySelector("form"), send = (op, more) => api("/api/session-help", { op, id: c.id, seen: c.changedAt ?? "", ...more });
      r.ontoggle = () => (r.open ? open.add(c.id) : open.delete(c.id));
      r.querySelector("[data-edit]")?.addEventListener("click", () => { editing = c.id; draw(); $("#sl-title").focus(); });
      r.querySelector("[data-switch]")?.addEventListener("click", async () => {
        try { data = await send("switch", { on: !c.on }); draw(); toast(`${c.title} is ${c.on ? "off" : "on"}`); row(c.id).querySelector("[data-switch]").focus(); } catch (err) { toast(err.message); }
      });
      if (!f) return;
      const back = () => row(c.id).querySelector("[data-edit]").focus();
      wireForm(f, { check: () => cleanCard(read(f), { old: c, today }), body: () => ({ op: "save", id: c.id, seen: c.changedAt ?? "", card: read(f) }), back, after: back, said: "Activity saved" });
      f.querySelector("[data-restore]")?.addEventListener("click", async () => {
        if (!(await ask({ title: "Put back the first words?", text: "Your changes, the owner and the review date are cleared. It will need approving again.", ok: "Put them back", cancel: "Keep mine", danger: true }))) return;
        try { data = await send("restore"); editing = null; draw(); toast("First words are back"); back(); } catch (err) { toast(err.message); }
      });
    });
  }
  const row = (id) => actsEl.querySelector(`[data-id="${CSS.escape(id)}"]`);
  // One form at a time, so the box ids are never on the page twice.
  function draw() { drawGuidance(); drawActs(); }
  draw();
}
