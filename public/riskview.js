// Plan & risks: change the risk assessment, see what changed and every version, and risks suggested from sessions.
// The rules are in riskedit.js; the server checks everything again. The worker decides every score.
import { esc } from "/aiui.js";
import { STATUS, riskChanges } from "/riskedit.js";
import { AREAS } from "/riskq.js";

const nice = (d) => new Date(d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const first = (r) => r.name.split(" ")[0];
let prefill = null; // a suggestion the worker accepted on the Overview, opened on Plan & risks

// "Possible new risk" cards. Nothing changes until the worker saves an edit.
export function riskSuggestHtml(r, canEdit) {
  const list = r.riskSuggestions ?? [];
  if (!list.length || !canEdit || r.archived) return "";
  return `<section class="card warn rk-suggest" aria-labelledby="rk-sg-h"><h2 id="rk-sg-h">From sessions: check the risks <span class="count">${list.length}</span></h2>
    <div class="muted">Words in a signed session may mean a new or changed risk. You decide. Nothing changes unless you save it.</div>
    ${list.map((x) => `<div class="rk-sg" data-key="${esc(x.key)}"><p>${x.kind === "new" ? "Possible new risk" : "Possible change to a risk"}: <b>${esc(x.name)}</b> ("${esc(x.words)}"), from the session on <a href="#/visit/${esc(r.id)}/${esc(x.noteId)}">${esc(nice(x.date))}</a>. ${x.kind === "new" ? "Add to the assessment?" : "Update the assessment?"}</p>
      <div class="actions"><button type="button" class="btn sm" data-sg-yes>${x.kind === "new" ? "Add it" : "Update it"}</button><button type="button" class="btn ghost sm" data-sg-no aria-expanded="false">Not now</button></div>
      <form class="rk-no" hidden><label for="no-${esc(x.key)}">Why not now? (one line)</label><input id="no-${esc(x.key)}" required maxlength="300"><button class="btn ghost sm">Save</button></form></div>`).join("")}</section>`;
}

// What changed since the last version, and every version with who, when and why.
export function riskHistoryHtml(r) {
  const v = r.assessments ?? [];
  if (!v.length) return "";
  const prev = v.length > 1 ? v.at(-2).risks : r.baseline ?? [], last = v.at(-1), what = last.changes ?? riskChanges(prev, last.risks);
  const label = (a) => (a.edit ? `Changed by ${esc(a.by)}` : a.review ? `Quarter ${a.review} review` : a.guided ? `Guided risk assessment, signed by ${esc(a.guided.by)}` : "Signed forms uploaded");
  return `<div class="rk-hist"><h3>What changed since the last version</h3><div class="muted">Version ${v.length}, ${esc(nice(last.date))}. ${label(last)}${last.reason ? `. Why: ${esc(last.reason)}` : ""}</div>
    ${what.length ? `<ul class="rpo-list">${what.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>` : `<div class="muted">No risk changes in this version.</div>`}
    <details><summary>Version history (${v.length})</summary><ul class="plain rk-versions">${[...v].map((a, i) => ({ a, n: i + 1 })).reverse().map(({ a, n }) => `<li><b>Version ${n}</b> · ${esc(nice(a.date))} · ${label(a)}${a.reason ? `<div>Why: ${esc(a.reason)}</div>` : ""}${a.managerTold ? `<div class="muted">Safeguarding procedure followed and manager told (ticked by ${esc(a.by)}).</div>` : ""}
      <details><summary>Risks in version ${n}</summary><ul class="plain">${a.risks.map((k) => `<li>${esc(k.name)}: ${k.score}/10${k.status && k.status !== "current" ? ` (${esc(STATUS[k.status].toLowerCase())})` : ""}</li>`).join("")}</ul></details></li>`).join("")}${r.baseline ? `<li><b>Starting point</b> · ${esc(nice(r.moveIn))} · on file at move-in<details><summary>Risks at the start</summary><ul class="plain">${r.baseline.map((k) => `<li>${esc(k.name)}: ${k.score}/10</li>`).join("")}</ul></details></li>` : ""}</ul></details></div>`;
}

const row = (k, i, isNew) => `<fieldset class="rk-row" data-i="${i}"><legend>${isNew ? "New risk area" : esc(k.name)}</legend>
  ${isNew ? `<label for="rk-name-${i}">Risk area</label><input id="rk-name-${i}" data-f="name" list="rk-areas" required maxlength="80" value="${esc(k.name)}">` : `<input type="hidden" data-f="name" value="${esc(k.name)}">`}
  <div class="grid"><div><label for="rk-score-${i}">Score (1 low to 10 high)</label><select id="rk-score-${i}" data-f="score"><option value="">Choose</option>${Array.from({ length: 10 }, (_, n) => `<option${k.score === n + 1 ? " selected" : ""}>${n + 1}</option>`).join("")}</select></div>
  <div><label for="rk-status-${i}">Is it still a risk?</label><select id="rk-status-${i}" data-f="status">${Object.entries(STATUS).map(([v, l]) => `<option value="${v}"${(k.status ?? "current") === v ? " selected" : ""}>${l}</option>`).join("")}</select></div></div>
  <label for="rk-trig-${i}">Triggers: what makes it worse</label><textarea id="rk-trig-${i}" data-f="triggers" rows="2" maxlength="300">${esc(k.triggers)}</textarea>
  <label for="rk-help-${i}">What helps</label><textarea id="rk-help-${i}" data-f="helps" rows="2" maxlength="300">${esc(k.helps)}</textarea></fieldset>`;

// The edit form, then Check changes (nothing saved), then Save new version.
function editorHtml(r, risks, extra) {
  return `<form class="card stack rk-edit" id="rk-form" aria-labelledby="rk-h"><h2 id="rk-h">Update the risk assessment</h2>
    <div class="muted">Change a score, mark a risk reduced or no longer current, or add a new risk. This saves a new version with today's date, your name and why. The old version stays.</div>
    <datalist id="rk-areas">${AREAS.map((a) => `<option value="${esc(a.name)}">`).join("")}</datalist>
    <div id="rk-rows">${risks.map((k, i) => row(k, i, false)).join("")}${extra ? row(extra, risks.length, true) : ""}</div>
    <button type="button" class="btn ghost sm" id="rk-add">Add a risk area</button>
    <label for="rk-why">Why are you changing it? (needed)</label><textarea id="rk-why" required rows="2" maxlength="300">${esc(extra?.why ?? "")}</textarea>
    <div id="rk-check" aria-live="polite"></div>
    <div class="actions"><button class="btn" id="rk-go">Check changes</button><button type="button" class="btn ghost" id="rk-cancel">Cancel</button></div></form>`;
}

const checkHtml = (c, r) => `<div class="card rk-preview"><h3>What will change</h3><ul class="rpo-list">${c.changes.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
  ${c.alerts.length ? `<div class="alert" role="alert"><b>Follow Valor's safeguarding procedure.</b> ${c.alerts.map(esc).join(" ")} Make sure ${esc(first(r))} is safe now and tell your manager today. In an emergency call 999.
    <label class="check"><input type="checkbox" id="rk-told"> I will follow Valor's procedure and tell my manager today. It also goes on their list.</label></div>` : ""}
  ${c.roadmap.length ? `<div class="rk-map"><h3>Roadmap updated because the risks changed</h3><div class="muted">Only weeks after this one. This week and past weeks stay as they are.</div>
    <ul class="rpo-list">${c.roadmap.map((w) => `<li>Week ${w.week}: ${w.from === w.to ? esc(w.from) : `${esc(w.from)} → <b>${esc(w.to)}</b>`}. ${esc(w.why)}</li>`).join("")}</ul>
    <fieldset><legend>Use these roadmap changes?</legend><label class="check"><input type="radio" name="rk-map" value="accept" checked> Yes, update the roadmap</label><label class="check"><input type="radio" name="rk-map" value="keep"> No, keep the roadmap as it was</label></fieldset></div>` : ""}</div>`;

export function riskEditWire(app, r, { api, toast, redraw, goPlan }) {
  app.querySelectorAll(".rk-sg").forEach((el) => {
    const key = el.dataset.key, x = r.riskSuggestions.find((s) => s.key === key), no = el.querySelector(".rk-no");
    el.querySelector("[data-sg-yes]").onclick = () => { prefill = x; goPlan(); };
    el.querySelector("[data-sg-no]").onclick = (e) => { no.hidden = !no.hidden; e.target.setAttribute("aria-expanded", String(!no.hidden)); if (!no.hidden) no.querySelector("input").focus(); };
    no.onsubmit = async (e) => { e.preventDefault(); try { await api("/api/risks/dismiss", { id: r.id, key, reason: no.querySelector("input").value }); toast("Saved: not added"); redraw(); } catch (err) { no.insertAdjacentHTML("afterbegin", `<div class="alert" role="alert">${esc(err.message)}</div>`); } };
  });
  const slot = app.querySelector("#rk-slot"), open = app.querySelector("#rk-open");
  if (!slot || !open) return;
  const base = (r.assessments?.at(-1)?.risks ?? r.risks).map((k) => ({ ...k }));
  const show = (x) => {
    const k = x && base.find((b) => b.name === x.risk);
    slot.innerHTML = editorHtml(r, base, x && !k ? { name: x.area, why: `From the session on ${nice(x.date)}: "${x.words}".` } : null);
    open.hidden = true;
    const form = slot.querySelector("form"), from = x?.key ?? "";
    if (x && k) form.querySelector("#rk-why").value = `From the session on ${nice(x.date)}: "${x.words}".`;
    let checked = null;
    const collect = () => [...form.querySelectorAll(".rk-row")].map((f) => Object.fromEntries([...f.querySelectorAll("[data-f]")].map((i) => [i.dataset.f, i.value])));
    const body = () => ({ id: r.id, risks: collect().map((k) => ({ ...k, score: Number(k.score) })), reason: form.querySelector("#rk-why").value, from });
    // A change to the risks means Check again; the tick and the roadmap choice do not.
    form.addEventListener("input", (e) => { if (checked && !e.target.closest("#rk-check")) { checked = null; slot.querySelector("#rk-check").innerHTML = ""; form.querySelector("#rk-go").textContent = "Check changes"; } });
    form.querySelector("#rk-add").onclick = () => { const n = form.querySelectorAll(".rk-row").length; form.querySelector("#rk-rows").insertAdjacentHTML("beforeend", row({ name: "" }, n, true)); form.querySelector(`#rk-name-${n}`).focus(); };
    form.querySelector("#rk-cancel").onclick = () => { slot.innerHTML = ""; open.hidden = false; open.focus(); };
    form.onsubmit = async (e) => {
      e.preventDefault();
      form.querySelector(".alert.err")?.remove();
      try {
        if (!checked) {
          checked = await api("/api/risks/check", body());
          slot.querySelector("#rk-check").innerHTML = checkHtml(checked, r);
          form.querySelector("#rk-go").textContent = "Save new version";
          slot.querySelector(".rk-preview").scrollIntoView({ block: "nearest" });
          return;
        }
        const told = form.querySelector("#rk-told");
        const out = await api("/api/risks/save", { ...body(), managerTold: told ? told.checked : undefined, roadmap: form.querySelector("[name=rk-map]:checked")?.value ?? "keep" });
        toast(`Saved as version ${out.version}${out.roadmap.length ? `. Roadmap weeks ${out.roadmap.map((w) => w.week).join(", ")} updated` : ""}`);
        redraw();
      } catch (err) { form.insertAdjacentHTML("afterbegin", `<div class="alert err" role="alert">${esc(err.message)}</div>`); form.querySelector(".alert.err").scrollIntoView({ block: "nearest" }); }
    };
    // After the journey map has scrolled to this week (journey.js), bring the risk to change into view.
    const target = form.querySelector(`#rk-score-${x ? (k ? base.indexOf(k) : base.length) : 0}`);
    requestAnimationFrame(() => requestAnimationFrame(() => { target?.closest("fieldset").scrollIntoView({ block: "center" }); target?.focus({ preventScroll: true }); }));
  };
  open.onclick = () => show(null);
  if (prefill) { const x = prefill; prefill = null; show(x); }
}
