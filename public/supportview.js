// Settings → Get support links: the list on the tenants' public page (support.html). Rules: supportlinks.js, checked again by the server.
import { NATIONS, SECTIONS, KEEP_IDS, sectionName, isOld, isUk, niceDate, esc, copyLink } from "/supportlinks.js";
import { icon } from "/shell.js";
import { ask } from "/ask.js";

export async function supportLinksCard(el, { api, toast, user }) {
  const role = user().role, canEdit = ["admin", "manager", "auditor"].includes(role);
  if (!canEdit && role !== "worker") return;
  let { links } = await api("/api/support-links"), editing = null, open = false, filter = "";
  const today = new Date().toISOString().slice(0, 10);
  const field = (k, label, extra = "", hint = "") => `<div><label for="sl-${k}">${label}</label><input id="sl-${k}" name="${k}" value="${esc(editing[k])}" ${extra}${hint ? ` aria-describedby="sl-${k}-h"><div class="muted" id="sl-${k}-h">${hint}</div>` : ">"}</div>`;
  const form = () => `<form class="card stack sv-form" id="sl-form" data-nokeep novalidate><h3>${editing.id ? `Change ${esc(editing.publisher)}: ${esc(editing.title)}` : "Add a link"}</h3>
    <div><label for="sl-section">Section</label><select id="sl-section" name="section">${SECTIONS.map(([k, l]) => `<option value="${k}"${editing.section === k ? " selected" : ""}>${l}</option>`).join("")}</select></div>
    ${field("publisher", "Who publishes it", 'maxlength="80" required', "Official or well-known national services only, such as the NHS.")}${field("title", "Title of the page", 'maxlength="160" required')}
    ${field("url", "Web address", 'inputmode="url" autocapitalize="none" spellcheck="false" maxlength="500" placeholder="https://" required')}
    ${field("phone", "Phone (if there is one)", 'inputmode="tel" maxlength="20"')}${field("text", "Text number (if there is one)", 'inputmode="tel" maxlength="20"')}
    <div><label for="sl-about">What it is for, in one short line</label><textarea id="sl-about" name="about" rows="3" maxlength="240" required aria-describedby="sl-about-h">${esc(editing.about)}</textarea><div class="muted" id="sl-about-h">Plain words. No advice on symptoms or treatment: leave that to the service.</div></div>
    <fieldset><legend class="label">Where it is for</legend><div class="choices">${NATIONS.map((n) => `<label class="check"><input type="checkbox" name="nations" value="${n}"${editing.nations?.includes(n) ? " checked" : ""}><span>${n}</span></label>`).join("")}</div></fieldset>
    <label class="check"><input type="checkbox" name="checkedNow"><span>I have opened the page and checked this today</span></label>
    <div id="sl-err" class="warn-text" role="alert"></div>
    <div class="row"><button class="btn">Save link</button><button type="button" class="btn ghost" id="sl-cancel">Cancel</button>${editing.id && !KEEP_IDS.includes(editing.id) ? `<button type="button" class="btn ghost danger" id="sl-del">Remove</button>` : ""}</div></form>`;
  const item = (l) => { const of = `<span class="sr"> ${esc(l.publisher)}: ${esc(l.title)}</span>`;
    return `<li class="card sv-row"><div class="svc-name"><b>${esc(l.publisher)}: ${esc(l.title)}</b> <span class="pill soft">${isUk(l) ? "All of the UK" : esc(l.nations.join(", "))}</span> ${isOld(l, today) ? `<span class="pill AMBER">${icon("warn", 14)} Not checked for over 6 months</span>` : ""}</div>
      <div>${esc(l.about)}</div><div class="muted">${[l.phone && `Phone ${esc(l.phone)}`, l.text && `Text ${esc(l.text)}`, `Checked ${niceDate(l.checked)}`].filter(Boolean).join(" · ")}</div>
      <div class="row"><a class="btn ghost" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">Open${of}</a><button type="button" class="btn ghost" data-sl-copy="${esc(l.url)}"><span data-l>Copy link</span>${of}</button>
      ${canEdit ? `<button type="button" class="btn ghost" data-sl-edit="${esc(l.id)}">Change${of}</button><button type="button" class="btn ghost" data-sl-ok="${esc(l.id)}">Checked today${of}</button>` : ""}</div></li>`; };
  // focus: where the keyboard goes after the redraw, so it is never lost.
  const draw = (focus = "") => {
    const old = links.filter((l) => isOld(l, today)).length, shown = SECTIONS.filter(([k]) => !filter || k === filter);
    el.innerHTML = `<details class="card" id="support-links"${open ? " open" : ""}><summary><h2>Get support links</h2></summary>
      <div class="muted">What tenants see on the <a href="/support.html" target="_blank" rel="noopener">Get support page</a>. Anyone with the link can read it, so never add anything about a tenant.${canEdit ? " Check each one every 6 months." : " Ask your manager to add or fix one."}</div>
      ${old && canEdit ? `<div class="alert">${old === 1 ? "1 link has" : `${old} links have`} not been checked for over 6 months. Open each one, then press Checked today.</div>` : ""}
      <p class="sr" role="status" id="sl-say"></p>
      ${editing ? form() /* on its own, so nothing else on the card can redraw it and lose what is typed */ : `<div class="row"><label for="sl-filter">Show</label><select id="sl-filter"><option value="">All sections</option>${SECTIONS.map(([k, l]) => `<option value="${k}"${filter === k ? " selected" : ""}>${l}</option>`).join("")}</select>
        ${canEdit ? `<button type="button" class="btn" id="sl-add">${icon("add", 18)} Add a link</button>` : ""}</div>
      ${shown.map(([k]) => { const list = links.filter((l) => l.section === k); return list.length ? `<h3>${sectionName(k)}</h3><ul class="sv-list">${list.map(item).join("")}</ul>` : ""; }).join("")}`}</details>`;
    const $ = (q) => el.querySelector(q), d = $("#support-links"), f = $("#sl-form");
    const send = async (btn, body, done, focusAfter, err) => { btn.disabled = true;
      try { ({ links } = await api("/api/support-links", body)); editing = null; draw(focusAfter); toast(done); } catch (e) { btn.disabled = false; err(e.message); } };
    d.ontoggle = () => (open = d.open);
    $("#sl-filter")?.addEventListener("change", (e) => { filter = e.target.value; draw("#sl-filter"); });
    $("#sl-add")?.addEventListener("click", () => { editing = { section: filter || "money" }; draw("#sl-section"); });
    d.onclick = (e) => { const b = e.target.closest("button"), id = b?.dataset;
      if (id?.slCopy) copyLink(b, id.slCopy, (words) => ($("#sl-say").textContent = words));
      if (id?.slEdit) { editing = links.find((l) => l.id === id.slEdit); draw("#sl-section"); }
      if (id?.slOk) send(b, { op: "checked", id: id.slOk }, "Marked as checked today", `[data-sl-ok="${id.slOk}"]`, toast); };
    if (f) {
      const back = editing.id ? `[data-sl-edit="${editing.id}"]` : "#sl-add", err = (m) => ($("#sl-err").textContent = m);
      $("#sl-cancel").onclick = () => { editing = null; draw(back); };
      $("#sl-del")?.addEventListener("click", async (e) => {
        if (await ask({ title: `Remove ${editing.publisher}: ${editing.title}?`, text: "Tenants will stop seeing it on the Get support page.", ok: "Remove it", cancel: "Keep it", danger: true })) send(e.target, { op: "delete", id: editing.id }, "Link removed", "#sl-add", err);
      });
      f.onsubmit = (e) => { e.preventDefault(); err("");
        const fd = new FormData(f), link = { ...Object.fromEntries(["section", "publisher", "title", "url", "phone", "text", "about"].map((k) => [k, fd.get(k)])), nations: fd.getAll("nations") };
        send(f.querySelector(".btn"), { op: "save", id: editing.id, link, checkedNow: !!fd.get("checkedNow") }, "Link saved", back, err); };
    }
    if (focus) $(focus)?.focus();
  };
  draw();
}
