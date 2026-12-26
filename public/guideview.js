// Settings → Services (the directory) and the Session guide card (Get ready and the session). Rules: guide.js.
import { TOPICS, AREAS, REFER, LOCAL_IDEAS, SAFETY, topicName, checkWarning, workWith, wantsOf } from "/guide.js";
import { icon } from "/shell.js";
import { aiWorking } from "/working.js";
import { drop } from "/roommatchview.js";
import { readFile } from "/files.js";
import { printDoc } from "/actions.js";
import { openMaterial } from "/materialview.js";
import { ask } from "/ask.js";

const esc = (s) => String(s ?? "").replace(/\[NOT GIVEN\]/g, "‘not known yet’" /* the AI's marker for a gap, in plain words */).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const referWords = (s) => (s.refer ?? []).map((k) => REFER.find((r) => r[0] === k)?.[1]).filter(Boolean).join(", ");
const tel = (p) => `tel:${String(p).replace(/[^\d+]/g, "")}`;
const warnPill = (s, today) => { const w = checkWarning(s, today); return w ? `<span class="pill AMBER">${icon("warn", 14)} ${w}</span>` : ""; };

// One service's details, for workers and in the directory.
export const serviceBody = (s, today) => `<div class="svc-name"><b>${esc(s.name)}</b> <span class="pill soft">${esc(s.area)}</span> ${warnPill(s, today)}</div>
  ${s.why ? `<div class="muted">${esc(s.why)}</div>` : ""}
  <div class="row svc-links">${s.phone ? `<a class="btn sm" href="${esc(tel(s.phone))}">${icon("phone", 16)} Call ${esc(s.phone)}</a>` : ""}${s.website ? `<a class="btn ghost sm" href="${esc(s.website)}" target="_blank" rel="noopener noreferrer">Website</a>` : ""}</div>
  <ul class="brief">${[["How to refer", referWords(s)], ["What to bring", s.bring], ["What to expect", s.expect], ["Opening hours", s.hours], ["Address", s.address], ["Languages", s.languages], ["Notes", s.notes]]
    .filter(([, v]) => v).map(([k, v]) => `<li><b>${k}:</b> ${esc(v)}</li>`).join("")}</ul>
  ${s.lastChecked ? `<div class="muted">Last checked ${esc(s.lastChecked)}${s.checkedBy ? ` by ${esc(s.checkedBy)}` : ""}</div>` : ""}`;

// ---------- Settings → Services ----------
export async function servicesCard(el, { api, toast, user }) {
  const role = user().role, canEdit = ["admin", "manager", "auditor"].includes(role);
  if (!canEdit && role !== "worker") return;
  let data = await api("/api/services"), editing = null, open = false, filter = "";
  const field = (k, label, v, extra = "") => `<div><label for="sv-${k}">${label}</label><input id="sv-${k}" name="${k}" value="${esc(v)}" ${extra}></div>`;
  const form = (s = {}) => `<form class="card stack sv-form" id="sv-form" data-nokeep novalidate><h3>${s.id ? `Change ${esc(s.name)}` : "Add a service"}</h3>
    ${field("name", "Name", s.name, 'maxlength="120" required')}
    <fieldset><legend class="label">Topics</legend><div class="choices">${TOPICS.map((t) => `<label class="check"><input type="checkbox" name="topics" value="${t.id}"${s.topics?.includes(t.id) ? " checked" : ""}><span>${t.label}</span></label>`).join("")}</div></fieldset>
    <fieldset><legend class="label">Area</legend><div class="choices">${AREAS.map((a) => `<label class="check"><input type="radio" name="area" value="${a}"${(s.area ?? "Birmingham") === a ? " checked" : ""}><span>${a}</span></label>`).join("")}</div></fieldset>
    ${field("phone", "Phone", s.phone, 'inputmode="tel" maxlength="20"')}${field("website", "Website", s.website, 'inputmode="url" maxlength="200" placeholder="https://"')}${field("address", "Address", s.address, 'maxlength="200"')}
    ${field("hours", "Opening hours", s.hours, 'maxlength="200"')}
    <fieldset><legend class="label">How to refer</legend><div class="choices">${REFER.map(([k, l]) => `<label class="check"><input type="checkbox" name="refer" value="${k}"${s.refer?.includes(k) ? " checked" : ""}><span>${l}</span></label>`).join("")}</div></fieldset>
    ${field("bring", "What to bring", s.bring, 'maxlength="300"')}<div><label for="sv-expect">What to expect (waiting times, the first appointment)</label><textarea id="sv-expect" name="expect" rows="2" maxlength="500">${esc(s.expect)}</textarea></div>
    ${field("languages", "Languages", s.languages, 'maxlength="200"')}<div><label for="sv-notes">Notes</label><textarea id="sv-notes" name="notes" rows="2" maxlength="500">${esc(s.notes)}</textarea></div>
    <label class="check"><input type="checkbox" name="checkedNow"${s.id ? "" : " checked"}><span>I have checked these details today</span></label>
    <div id="sv-err" class="warn-text" role="alert"></div>
    <div class="row"><button class="btn">Save service</button><button type="button" class="btn ghost" id="sv-cancel">Cancel</button>${s.id ? `<button type="button" class="btn ghost danger" id="sv-del">Remove</button>` : ""}</div></form>`;
  const draw = () => {
    const today = data.today, list = data.services.filter((s) => !filter || s.topics.includes(filter)).sort((a, b) => AREAS.indexOf(a.area) - AREAS.indexOf(b.area) || a.name.localeCompare(b.name));
    const local = data.services.some((s) => s.area !== "National"), old = data.services.filter((s) => checkWarning(s, today)).length;
    el.innerHTML = `<details class="card" id="services"${open ? " open" : ""}><summary><h2>Services</h2></summary>
      <div class="muted">Where workers send residents for help. The Session guide only ever shows services from this list, with these details.${canEdit ? " Check each one every 6 months." : " Ask your manager to add or fix one."}</div>
      ${old && canEdit ? `<div class="alert">${old} service${old > 1 ? "s need" : " needs"} checking: phone the service or look at its website, then press Checked today.</div>` : ""}
      ${!local ? `<div class="card soft sv-empty"><b>Add your local services</b><div class="muted">Only national services are here so far. Workers need local ones most. Add:</div><ul>${LOCAL_IDEAS.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
      <div class="row"><label for="sv-filter">Show</label><select id="sv-filter"><option value="">All topics</option>${TOPICS.map((t) => `<option value="${t.id}"${filter === t.id ? " selected" : ""}>${t.label}</option>`).join("")}</select>
        ${canEdit ? `<button type="button" class="btn" id="sv-add">${icon("add", 18)} Add a service</button>` : ""}</div>
      <div id="sv-edit">${editing ? form(editing) : ""}</div>
      <ul class="sv-list">${list.map((s) => `<li class="card sv-row">${serviceBody(s, today)}<div class="muted">${s.topics.map(topicName).join(", ")}</div>
        ${canEdit ? `<div class="row"><button type="button" class="btn ghost sm" data-sv-edit="${esc(s.id)}">Change</button><button type="button" class="btn ghost sm" data-sv-ok="${esc(s.id)}">Checked today</button></div>` : ""}</li>`).join("") || `<li class="muted">No services for this topic yet.</li>`}</ul>
      ${role === "admin" ? `<details class="sv-import"><summary>Import services from a spreadsheet</summary><div class="stack">
        <div class="muted">One service per row. Headings in the first row, such as: Service name, Topics, Area, Phone, Website, How to refer, Last checked. A service with the same name and area is updated.</div>
        ${drop("sv-file", "Services spreadsheet", ".xlsx or .csv", "Topics can be several, split by commas, e.g. Drugs and alcohol, Mental health.", ".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv", false)}
        <div id="sv-imp" aria-live="polite"></div></div></details>` : ""}</details>`;
    const d = el.querySelector("#services");
    d.ontoggle = () => (open = d.open);
    el.querySelector("#sv-filter").onchange = (e) => { filter = e.target.value; draw(); };
    el.querySelector("#sv-add")?.addEventListener("click", () => { editing = {}; draw(); el.querySelector("#sv-name").focus(); });
    el.querySelectorAll("[data-sv-edit]").forEach((b) => (b.onclick = () => { editing = data.services.find((s) => s.id === b.dataset.svEdit); draw(); el.querySelector("#sv-name").focus(); }));
    el.querySelectorAll("[data-sv-ok]").forEach((b) => (b.onclick = async () => { try { await api("/api/services", { op: "checked", id: b.dataset.svOk }); data = await api("/api/services"); toast("Marked as checked today"); draw(); } catch (err) { toast(err.message); } }));
    const f = el.querySelector("#sv-form");
    if (f) {
      f.querySelector("#sv-cancel").onclick = () => { editing = null; draw(); };
      f.querySelector("#sv-del")?.addEventListener("click", async () => {
        if (!(await ask({ title: `Remove ${editing.name} from the services list?`, text: "Workers will stop seeing it in Get ready.", ok: "Remove it", cancel: "Keep it", danger: true }))) return;
        await api("/api/services", { op: "delete", id: editing.id }); data = await api("/api/services"); editing = null; toast("Service removed"); draw();
      });
      f.onsubmit = async (e) => {
        e.preventDefault();
        const fd = new FormData(f), service = { ...Object.fromEntries(["name", "area", "phone", "website", "address", "hours", "bring", "expect", "languages", "notes"].map((k) => [k, fd.get(k) ?? ""])), topics: fd.getAll("topics"), refer: fd.getAll("refer"), id: editing.id,
          lastChecked: fd.get("checkedNow") ? data.today : editing.lastChecked ?? "", checkedBy: fd.get("checkedNow") ? user().name : editing.checkedBy ?? "" };
        try { await api("/api/services", { op: "save", service }); data = await api("/api/services"); editing = null; toast("Service saved"); draw(); }
        catch (err) { f.querySelector("#sv-err").textContent = err.message; }
      };
    }
    const file = el.querySelector("#sv-file");
    if (file) file.onchange = async () => {
      const out = el.querySelector("#sv-imp"), fl = file.files[0];
      if (!fl) return;
      el.querySelector("#sv-file-got").textContent = fl.name;
      const body = { name: fl.name, data: await readFile(fl) };
      try {
        const c = await api("/api/services", { ...body, op: "import-check" }), ok = c.rows.filter((x) => x.status !== "problem");
        out.innerHTML = `<div class="muted">Columns: ${c.matched.map((m) => `${esc(m.heading)} → ${m.field ? esc(m.field) : "<i>not used</i>"}`).join("; ")}</div>
          <ul class="brief">${c.rows.map((x) => `<li>Row ${x.row}: ${esc(x.name || "(no name)")} · ${x.status === "problem" ? `<span class="warn-text">${esc(x.why)}</span>` : x.status === "existing" ? "will be updated" : "new"}</li>`).join("")}</ul>
          ${ok.length ? `<button type="button" class="btn" id="sv-run">Import ${ok.length} service${ok.length > 1 ? "s" : ""}</button>` : `<div class="warn-text">Nothing can be imported. Fix the rows above and choose the file again.</div>`}`;
        out.querySelector("#sv-run")?.addEventListener("click", async () => {
          const res = await api("/api/services", { ...body, op: "import-run" });
          data = await api("/api/services"); toast(`${res.added} added, ${res.updated} updated, ${res.skipped} skipped`); draw();
        });
      } catch (err) { out.innerHTML = `<div class="alert" role="alert">${esc(err.message)}</div>`; }
    };
  };
  draw();
}

// ---------- Session guide ----------
// el: where it goes (Get ready only: a read-only preview). ctx: { api, r, first, draft (the session draft from keep()), onCall }.
// Steps are ticked only on the session screen (liveview.js), saved in the draft as "gdtick".
const ticks = (draft) => (Array.isArray(draft?.gdtick) ? draft.gdtick : []).map(Number);
export function guideHtml(g, { first, onCall, today, ticked = [] }) {
  const svc = (id) => g.services.find((s) => s.id === id);
  const list = (a) => `<ul class="brief">${a.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
  return `<div class="guide stack">
    <div class="gd-for"><b>Made for:</b> ${esc(g.builtFor?.title || g.focus)}${g.builtFor?.by ? ` <span class="pill soft">${g.builtFor.by === "resident" ? `${esc(first)} chose` : g.builtFor.by === "picked" ? "Picked from the plan" : "Worker chose"}</span>` : ""}</div>
    ${g.source === "template" ? `<div class="muted">Standard steps, fitted to ${esc(first)}'s file (the AI was not used).</div>` : `<div class="muted">Written by AI from ${esc(first)}'s file. Each step says why: check it fits.</div>`}
    ${g.know?.length ? `<div class="label">What to know about ${esc(first)}</div><ul class="brief gd-know">${g.know.map((k) => `<li>${esc(k.text)} <span class="muted">(${esc(k.source)})</span></li>`).join("")}</ul>` : `<div class="muted">Nothing on file about this yet: ask ${esc(first)}.</div>`}
    <div class="label">Before you go</div>${list(g.before)}<div class="label">Bring</div>${list(g.bring)}
    <div class="label">During the session</div>
    <ol class="gd-steps">${g.steps.map((s, i) => `<li class="gd-step${ticked.includes(i) ? " done" : ""}"><div class="gd-head"><b>${esc(s.title)}</b></div>
      ${s.say ? `<div>${icon("chats", 16)} ${esc(s.say)}</div>` : ""}${s.do ? `<div>${esc(s.do)}${s.serviceId && svc(s.serviceId) ? ` <a href="#gd-svc-${esc(s.serviceId)}">${esc(svc(s.serviceId).name)}</a>` : ""}</div>` : ""}
      ${s.link === "plan" && g.rid ? `<div><a href="#/residents/${esc(g.rid)}/plan">Open the plan and risks</a></div>` : ""}${s.ifNo ? `<div class="muted"><b>If ${esc(first)} says no or isn't ready:</b> ${esc(s.ifNo)}</div>` : ""}
      ${s.why || s.from?.length ? `<div class="gd-why"><b>Why this step:</b> ${esc(s.why)}${s.from?.length ? ` <span class="gd-src">${s.from.map(esc).join(" · ")}</span>` : ""}</div>` : ""}</li>`).join("")}</ol>
    <div class="muted">You work through these steps with ${esc(first)} on the session screen (Start the visit), with Get ready's questions.</div>
    <div class="label">Questions to ask</div>${list(g.questions)}
    <div class="label">Write down in ${esc(first)}'s own words</div><div>${esc(g.capture)}</div>
    <div class="label">Who to use</div>${g.services.length ? g.services.map((s) => `<div class="card soft svc" id="gd-svc-${esc(s.id)}">${serviceBody(s, today)}</div>`).join("") : `<div class="card soft">No service for this yet. Ask your manager to add one in Settings → Services.</div>`}
    ${!g.services.length && g.look?.length ? `<div class="muted">Kinds of service to look for: ${g.look.map(esc).join("; ")}.</div>` : ""}
    ${g.good?.length ? `<div class="label">Good to know</div>${list(g.good)}` : ""}
    <div class="label">What to expect</div>${list(g.expect)}<div class="label">Common problems</div>${list(g.problems)}
    <div class="label">Proof to save</div>${list(g.proof)}<a class="sm" href="#/session/${esc(g.rid)}/proof">${icon("camera", 16)} Add proof</a>
    <div class="alert gd-safe" role="note"><b>${icon("warn", 16)} Safety: stop and raise a safeguarding concern if</b>${list(SAFETY)}
      <div>In an emergency call <a href="tel:999"><b>999</b></a>. Then call your manager or on-call${onCall ? `: <a href="${esc(tel(onCall))}"><b>${esc(onCall)}</b></a>` : " (ask your manager for the on-call number)"}.</div>
      <div>The safeguarding question in the session still has to be answered.</div></div>
    <div class="row no-print"><label class="sr" for="gd-lang">Handout also in (optional)</label><input id="gd-lang" value="${esc(g.language ?? "")}" placeholder="Also in… e.g. Arabic (optional)"><button type="button" class="btn ghost" id="gd-handout">Make a handout for this</button><button type="button" class="btn ghost" id="gd-print">Print worker checklist</button><button type="button" class="btn ghost sm" id="gd-again">Make the guide again</button></div>
    <div id="gd-ho"></div></div>`;
}
export const checklistHtml = (g, { first, onCall }) => `<h2>Session guide: ${esc(g.focus)}</h2>
  <h3>Before you go</h3><ul>${[...g.before, ...g.bring.map((b) => `Bring: ${b}`)].map((x) => `<li>☐ ${esc(x)}</li>`).join("")}</ul>
  ${g.know?.length ? `<h3>What to know about ${esc(first)}</h3><ul>${g.know.map((k) => `<li>${esc(k.text)} (${esc(k.source)})</li>`).join("")}</ul>` : ""}
  <h3>During</h3><ol>${g.steps.map((s) => `<li>☐ <b>${esc(s.title)}</b><br>${esc(s.say)}<br>${esc(s.do)}<br><i>If not ready: ${esc(s.ifNo)}</i>${s.from?.length ? `<br>Why: ${esc(s.from.join(", "))}` : ""}</li>`).join("")}</ol>
  <h3>Write down in ${esc(first)}'s words</h3><p>${esc(g.capture)}</p>
  <h3>Who to use</h3><ul>${g.services.map((s) => `<li>${esc(s.name)}${s.phone ? `, ${esc(s.phone)}` : ""}${s.website ? `, ${esc(s.website)}` : ""}${referWords(s) ? `. How to refer: ${esc(referWords(s))}` : ""}${s.bring ? `. Bring: ${esc(s.bring)}` : ""}</li>`).join("") || "<li>No service in the directory yet.</li>"}</ul>
  <h3>Proof to save</h3><ul>${g.proof.map((x) => `<li>☐ ${esc(x)}</li>`).join("")}</ul>
  <h3>Safety</h3><ul>${SAFETY.map((x) => `<li>${esc(x)}</li>`).join("")}</ul><p>Emergency: 999. Manager or on-call: ${esc(onCall || "ask your manager")}.</p>`;

// Get ready: one small line naming the session material made with the guide (material.js); each name opens a preview.
// "How to work with them" and "What they want": straight from their file, word for word, never cut. Empty when the file has neither.
export function personCard(r, first, { open = true } = {}) {
  const how = workWith(r), want = wantsOf(r), li = (x) => `<li>${esc(x.text)} <span class="muted pc-src">${esc(x.source)}</span></li>`;
  if (!how.length && !want.length) return "";
  return `<details class="card person-card"${open ? " open" : ""}><summary><b>How to work with ${esc(first)}</b>${how[0] ? ` <span class="muted">· ${esc(how[0].text.length > 50 ? `${how[0].text.slice(0, 50)}…` : how[0].text)}</span>` : ""}</summary>
    ${how.length ? `<ul class="brief">${how.map(li).join("")}</ul>` : `<div class="muted">Nothing in the file yet about language, reading or best times. Ask ${esc(first)} and add it to their preferences.</div>`}
    ${want.length ? `<div class="label">What ${esc(first)} wants</div><ul class="brief">${want.map(li).join("")}</ul>` : ""}</details>`;
}
export function materialLine(el, g, { first, toast }) {
  const mats = g?.material ?? [], today = new Date().toISOString().slice(0, 10);
  if (!mats.length) return;
  el.insertAdjacentHTML("beforeend", `<div class="mt-ready">${icon("list", 16)} Material ready: ${mats.map((m) => `<button type="button" class="link-btn" data-mat="${esc(m.id)}" aria-label="Preview ${esc(m.name)}">${esc(m.name)}</button>`).join(", ")} <span class="muted">(tap to preview)</span></div>`);
  el.querySelectorAll("[data-mat]").forEach((b) => (b.onclick = () => openMaterial(mats.find((m) => m.id === b.dataset.mat), { first, services: g.services ?? [], serviceHtml: (s) => serviceBody(s, today), toast, preview: true })
    .addEventListener("close", () => b.focus())));
}

export async function guideCard(el, { api, r, first, draft, toast, open = [], onReady, auto = false }) {
  const id = r.id, today = new Date().toISOString().slice(0, 10);
  let g = r.prep?.guide, onCall = "";
  try { onCall = (await api("/api/settings")).onCall ?? ""; } catch {}
  // Last time's next steps, with what the worker ticked on Get ready (Done, Partly, Not done).
  const steps = () => open.slice(0, 3).map((x, i) => ({ text: x.text, status: { done: "done", partly: "partly", no: "not done", dropped: "not done", changed: "changed their mind" }[document.querySelector(`[name="fu-s${i}"]:checked`)?.value] ?? "" }));
  const draw = () => {
    if (g) onReady?.(g);
    const head = `<div class="row between"><h2>${icon("map", 20)} Session guide</h2>${g ? `<span class="pill soft">${g.steps.length} steps</span>` : ""}</div>`;
    const body = g ? guideHtml({ ...g, rid: id }, { first, onCall, today }) : "";
    el.innerHTML = `<div class="card gd-card">${head}<div class="muted">Step by step for today: what to say, who to use, what to expect and what proof to save.</div>
        ${g ? `<details${el.dataset.open ? " open" : ""}><summary>Open session guide</summary>${body}</details>` : `<button type="button" class="btn" id="gd-make">Open session guide</button><div id="gd-msg" aria-live="polite"></div>`}</div>`;
    el.querySelector("details")?.addEventListener("toggle", (e) => (el.dataset.open = e.target.open ? "1" : ""));
    el.querySelector("#gd-make")?.addEventListener("click", () => make(false));
    el.querySelector("#gd-again")?.addEventListener("click", () => make(true));
    el.querySelector("#gd-print")?.addEventListener("click", () => printDoc(`${r.name} - Session guide - ${today}`, checklistHtml(g, { first, onCall })));
    el.querySelector("#gd-handout")?.addEventListener("click", async (e) => {
      const out = el.querySelector("#gd-ho"), b = e.currentTarget;
      b.disabled = true; aiWorking(out, ["Reading today's focus…", "Writing the handout in plain words…", "Checking every number and address…"]);
      try {
        const h = await api("/api/handout", { id, guide: true, language: el.querySelector("#gd-lang").value });
        const page = (x) => `<div class="handout"><h3>${esc(x.title)}</h3>${x.sections.map((sec) => `<div class="label">${esc(sec.heading)}</div><ul>${sec.lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>`).join("")}</div>`;
        const html = page(h) + (h.translation ? `<div dir="auto">${page(h.translation)}</div>` : "");
        out.innerHTML = `${h.blanked ? `<div class="alert">${h.blanked} phone number or web address was not in the services list and has been blanked.</div>` : ""}${html}<div class="row"><button type="button" class="btn" id="gd-ho-print">Print or save as PDF</button></div>`;
        out.querySelector("#gd-ho-print").onclick = () => printDoc(`${r.name} - Handout - ${today}`, html);
      } catch (err) { out.innerHTML = `<div class="alert" role="alert">${esc(err.message)}</div>`; }
      b.disabled = false;
    });
  };
  const make = async (again) => {
    const msg = el.querySelector("#gd-msg") ?? el.querySelector("#gd-ho");
    if (msg) aiWorking(msg, ["Reading the plan and last session…", "Picking the steps for today's focus…", "Finding who can help…", "Making the material…"]);
    try {
      const made = await api("/api/guide", { id, again, open: steps() });
      dispatchEvent(new CustomEvent("guide-ready", { detail: id })); // the visit may have started on the standard steps meanwhile (app.js liveSession)
      if (!el.isConnected) return; // the focus was changed, or the page left, while it was being made
      g = made; r.prep.guide = g; el.dataset.open = "1";
      if (again && draft?.gdtick?.length) { draft.gdtick = []; draft.store?.(); } // new steps: old ticks no longer fit them
      draw(); el.querySelector(".gd-steps")?.scrollIntoView({ block: "nearest" }); }
    catch (err) { if (msg) msg.innerHTML = `<div class="alert" role="alert">${esc(err.message)}</div>`; else toast?.(err.message); }
  };
  draw();
  // A new focus was chosen ("Change"), or Get ready wants the steps: make the guide straight away.
  if (!g && (auto || r.prep?.guideWanted) && navigator.onLine !== false) make(false); // auto: Get ready shows the steps without a tap
  return { state: () => { if (!g) return null; const t = ticks(draft), n = g.steps.findIndex((_, i) => !t.includes(i)); return { next: g.steps[n], n: n + 1, done: t.length, total: g.steps.length }; } };
}

