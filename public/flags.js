// Flags in notes (live while typing, on the draft, on signed notes), manual flags, the dashboard roll-up,
// and "Ask AI..." editing with a before/after review. Nothing is saved without the worker's OK.
import { patternFlags, draftWarnings, boxFlags, SAFE_STEPS, FLAG_TYPES } from "/aicore.js";
import { warnPart } from "/writeup.js";
import { dialog } from "/residentsview.js";
import { esc, post, who, checkThis, marked, aiTrouble } from "/aiui.js";
import { aiWorking } from "/working.js";

const ICON = {
  safeguarding: '<svg class="ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
  compliance: '<svg class="ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01"/></svg>',
  tip: '<svg class="ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>',
};
ICON.wellbeing = ICON.compliance; ICON.accuracy = ICON.tip;
const today = () => new Date().toISOString().slice(0, 10);
const canFlag = () => ["worker", "manager", "auditor", "admin"].includes(who().role);
const SOURCE = { pattern: "Pattern check", ai: "AI judgement", manual: "Flagged by" };
const chip = (f, actions = "") => (f.text ??= f.match, `<div class="fl-chip t-${f.type}" data-chip="${esc(f.id ?? "")}"><span class="fl-type">${ICON[f.type]}${FLAG_TYPES[f.type]}</span>
  <span class="fl-body">${f.text ? (f.use && !f.use.startsWith("(") && !/^wording-long/.test(f.rule) ? `<s class="fl-wrong">${esc(f.text)}</s> → <b class="fl-use">${esc(f.use)}</b> ` : `<b>"${esc(f.text.length > 80 ? `${f.text.slice(0, 80)}…` : f.text)}"</b> `) : ""}${esc(f.reason)}
  ${f.by ? `<span class="muted"> · ${esc(f.source === "manual" ? `${SOURCE.manual} ${f.by}` : SOURCE[f.source] ?? f.by)}${f.alert ? `, alert: ${esc(f.alert)}` : ""}</span>` : ""}</span>${actions}</div>`);

// ---------- While typing the session answers: pattern flags in code, debounced ----------
export function liveFlags(app, r, residents) {
  const ctx = () => ({ today: today(), others: residents.filter((x) => x.id !== r.id).map((x) => x.name), risks: r.risks, hasProof: !!app.querySelector("#proof")?.value.trim(),
    previous: residents.flatMap((x) => x.notes.map((n) => ({ date: n.date, text: n.text }))) });
  const fields = [...app.querySelectorAll('textarea[id^="q"], #sum, #outcome')];
  const box = (el) => el.nextElementSibling?.classList.contains("fl-live") ? el.nextElementSibling : (el.insertAdjacentHTML("afterend", '<div class="fl-live" aria-live="polite"></div>'), el.nextElementSibling);
  const whole = document.createElement("div");
  whole.className = "fl-live";
  app.querySelector("#shape")?.closest(".cta").before(whole);
  const run = () => {
    const c = ctx();
    for (const el of fields) box(el).innerHTML = patternFlags(el.value, c).map((f) => chip(f)).join("");
    const all = fields.map((el) => el.value).join("\n");
    whole.innerHTML = all.trim() ? patternFlags(all, { ...c, whole: true }).filter((f) => f.start === -1).map((f) => chip(f)).join("") : "";
  };
  let t;
  app.addEventListener("input", () => { clearTimeout(t); t = setTimeout(run, 250); }, { signal: app.pageOff?.signal });
  run();
}

// ---------- While writing: wording tips only (jargon struck through with the plain word, talk-only words, long sentences) ----------
// The calm session screen shows no other flags while typing; everything else waits for Check and sign.
export function liveWording(app, ids = ["sum", "outcome"]) {
  const run = (el) => {
    let box = el.parentElement.querySelector(`.fl-live[data-for="${el.id}"]`);
    if (!box) { el.insertAdjacentHTML("afterend", `<div class="fl-live" data-for="${el.id}" aria-live="polite"></div>`); box = el.nextElementSibling; }
    const seen = new Set();
    box.innerHTML = patternFlags(el.value, { today: today(), hasProof: true }).filter((f) => (/^wording-/.test(f.rule) || f.rule === "talk-only") && !seen.has(f.rule + f.match.toLowerCase()) && seen.add(f.rule + f.match.toLowerCase())).slice(0, 6).map((f) => chip(f)).join("");
  };
  let t;
  app.addEventListener("input", (e) => { if (ids.includes(e.target.id)) { clearTimeout(t); t = setTimeout(() => run(e.target), 400); } }, { signal: app.pageOff?.signal });
  ids.forEach((id) => { const el = app.querySelector(`#${id}`); if (el?.value.trim()) run(el); });
}

// ---------- Write up (and Tell me): warn while writing, in code, debounced, no pop-ups ----------
// Each box: a safeguarding word (with the steps), an everyday warning sign (one question), talk only, another resident (not staff), a [blank]. Over the form: no outcome, no next step.
const WU_BOXES = 'textarea[id^="q"], #tell, #sum, #rdid, #outcome, #barriers, #words, #well, #sgnote, #pnote, #home, #feltw, textarea[id^="n"]';
export function writeUpWarnings(app, r, residents = [], get = () => ({})) {
  const ctx = () => ({ today: today(), hasProof: true, others: residents.filter((x) => x.id !== r.id).map((x) => x.name), staff: [who().name, r.worker].filter(Boolean) });
  const BOX_RULES = new Set(["safeguarding-word", "other-resident", "warning-sign"]), TALK = new Set(["talk-only"]);
  // Each whole-write-up message sits at the top of the part it is about (How it went, Next steps), else under What's still needed.
  const wholes = {}, wholeFor = (part) => wholes[part] ??= (() => {
    const d = Object.assign(document.createElement("div"), { className: "fl-live wu-warn" });
    d.setAttribute("aria-live", "polite");
    const host = part && app.querySelector(`[data-scr="${part}"] .wu-body`);
    host ? host.prepend(d) : app.querySelector("#left")?.after(d);
    return d;
  })();
  const run = () => {
    const c = ctx(), fields = [...app.querySelectorAll(WU_BOXES)];
    for (const el of fields) {
      let box = el.parentElement.querySelector(`.fl-live[data-warn="${el.id}"]`);
      if (!box) { el.insertAdjacentHTML("afterend", `<div class="fl-live" data-warn="${el.id}" aria-live="polite"></div>`); box = el.nextElementSibling; }
      const seen = new Set(), talk = !["sum", "outcome"].includes(el.id); // sum and outcome already get the wording tips (liveWording)
      const fl = patternFlags(el.value, c).filter((f) => (BOX_RULES.has(f.rule) || (talk && TALK.has(f.rule))) && !seen.has(f.rule + f.match.toLowerCase()) && seen.add(f.rule + f.match.toLowerCase()));
      const blanks = [...new Set(el.value.match(/\[[^\]\n]{1,40}\]/g) ?? [])].map((m) => ({ type: "compliance", rule: "placeholder", match: m, reason: "A blank is still in: fill it in or take it out." }));
      box.innerHTML = boxFlags([...fl.map((f) => (f.rule === "safeguarding-word" ? { ...f, reason: `${f.reason} ${SAFE_STEPS}` } : f)), ...blanks]).map((f) => chip(f)).join("");
    }
    const g = get();
    const ws = fields.some((el) => el.value.trim()) ? draftWarnings({ outcome: g.outcome, steps: g.steps ?? [] }).filter((f) => f.rule !== "placeholder") : [];
    for (const part of new Set([...Object.keys(wholes), ...ws.map((f) => warnPart(f.rule))])) wholeFor(part).innerHTML = ws.filter((f) => warnPart(f.rule) === part).map((f) => chip({ ...f, text: f.match })).join("");
  };
  const signal = app.pageOff?.signal;
  let t;
  const soon = () => { clearTimeout(t); t = setTimeout(() => signal?.aborted || run(), 400); }; // the page may have gone by then (signed, or left): its boxes are not there to read
  app.addEventListener("input", soon, { signal: app.pageOff?.signal });
  app.addEventListener("change", soon, { signal: app.pageOff?.signal });
  run();
  return run;
}

// ---------- Draft note (check step): marks in the text, chips with Fix with AI, manual flags, Ask AI bar ----------
export function noteFlags(app, r, residents, reload) {
  const open = (r.flags ?? []).filter((f) => f.noteId === "draft" && f.status === "open");
  const card = app.querySelector('[data-step="note"] .src')?.closest(".card");
  if (!card) return;
  card.classList.add("flaggable");
  card.dataset.note = "draft";
  for (const el of card.querySelectorAll(".src")) {
    const label = el.querySelector(".label"), text = el.textContent.slice(label.textContent.length);
    const spans = open.filter((f) => f.text).flatMap((f) => { const i = text.toLowerCase().indexOf(f.text.toLowerCase()); return i < 0 ? [] : [{ start: i, end: i + f.text.length, cls: `fl t-${f.type}`, title: f.reason, id: f.id }]; });
    el.innerHTML = `${label.outerHTML}${marked(text, spans)}`;
  }
  // The flags themselves, with Fix with AI, are in "What needs fixing" at the top of the page (fixlist.js).
  card.insertAdjacentHTML("afterend", `<div class="muted fl-hint">Select words in the note to flag them yourself.</div><div id="ask-bar"></div>`);
  askBar(app.querySelector("#ask-bar"), r, null, reload);
  card.addEventListener("click", (e) => {
    const m = e.target.closest("mark[data-flag]"), row = m && app.querySelector(`[data-chip="${m.dataset.flag}"]`);
    if (row) { row.closest("details")?.setAttribute("open", ""); row.scrollIntoView({ block: "center" }); } // it may be in the folded "smaller suggestions"
  });
  manualFlag(card, r, reload);
}

// ---------- Signed note (visit page): marks, chips with Resolve, manual flags, Ask AI makes a LATE ENTRY only ----------
export function visitFlags(app, r, noteId, reload) {
  const all = (r.flags ?? []).filter((f) => f.noteId === noteId).sort((a, b) => (a.status === "open" ? 0 : 1) - (b.status === "open" ? 0 : 1)), open = all.filter((f) => f.status === "open");
  const el = app.querySelector(".note-text");
  if (!el) return;
  const text = el.textContent;
  el.innerHTML = marked(text, open.filter((f) => f.text).flatMap((f) => { const i = text.toLowerCase().indexOf(f.text.toLowerCase()); return i < 0 ? [] : [{ start: i, end: i + f.text.length, cls: `fl t-${f.type}`, title: f.reason, id: f.id }]; }));
  const card = el.closest(".card");
  card.classList.add("flaggable");
  card.dataset.note = noteId;
  card.insertAdjacentHTML("afterend", `${all.length ? `<div class="card" id="fl-list"><h2>Flags <span class="count">${open.length} open</span></h2>
    ${all.map((f) => chip(f, f.status === "open" ? (f.type === "safeguarding" ? (["manager", "auditor", "admin"].includes(who().role) ? `<span class="fl-act"><button class="btn ghost sm" data-resolve="${f.id}" data-why>Close</button></span>` : `<span class="muted">Waiting for a manager</span>`) : canFlag() ? `<span class="fl-act"><button class="btn ghost sm" data-resolve="${f.id}">Resolve</button></span>` : "") : `<span class="pill soft">${f.type === "safeguarding" ? "Closed" : "Resolved"} by ${esc(f.resolvedBy)}${f.note ? `: ${esc(f.note)}` : ""}</span>`)).join("")}</div>` : ""}${app.querySelector("#ask-bar") ? "" : `<div id="ask-bar"></div>`}`);
  app.querySelector("#fl-list")?.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-resolve]");
    if (!b) return;
    const close = async (note) => { await post("/api/flags/resolve", { id: r.id, flagId: b.dataset.resolve, note }); reload(); };
    if (b.matches("[data-why]")) return void (dialog(`<h2>Close this worry</h2><label>What was done about it?<textarea name="why" rows="3" required placeholder="e.g. Rang Robin at 3pm. They are safe. Referral made to the council"></textarea></label><div class="muted">It stays on record with your name and the reason.</div>`, "Close it").ok = (f) => close(f.get("why")));
    try { await close(""); } catch (err) { alert(err.message); }
  });
  if (canFlag()) askBar(app.querySelector("#ask-bar"), r, noteId, reload);
  manualFlag(card, r, reload);
}

// Select words in the note, then "Flag": choose a type, say why and who to alert.
// One floating button for the whole app; each render points it at the current note.
let target = null;
const flagBtn = Object.assign(document.createElement("button"), { className: "btn sm fl-float", type: "button", textContent: "Flag", hidden: true });
document.body.append(flagBtn);
document.addEventListener("selectionchange", () => {
  const sel = getSelection(), t = sel.toString().trim();
  if (!target || !t || !sel.rangeCount || !document.contains(target.card) || !target.card.contains(sel.anchorNode) || sel.anchorNode.parentElement?.closest(".fl-form")) return (flagBtn.hidden = true);
  target.picked = t;
  const box = sel.getRangeAt(0).getBoundingClientRect();
  Object.assign(flagBtn.style, { top: `${box.bottom + scrollY + 6}px`, left: `${Math.max(8, Math.min(box.left + scrollX, innerWidth - 90))}px` });
  flagBtn.hidden = false;
});
flagBtn.onmousedown = (e) => e.preventDefault(); // keep the selection
flagBtn.onclick = () => {
  flagBtn.hidden = true;
  const { card, r, reload, picked } = target;
  card.querySelector(".fl-form")?.remove();
  card.insertAdjacentHTML("beforeend", `<form class="fl-form"><div class="label">Flag: "${esc(picked.slice(0, 120))}"</div>
    <div class="grid"><div><label for="fl-type">Type</label><select id="fl-type">${Object.entries(FLAG_TYPES).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></div>
    <div><label for="fl-alert">Alert</label><select id="fl-alert"><option>Team manager</option><option>Key worker</option><option>Safeguarding lead</option></select></div></div>
    <div><label for="fl-why">Why (one line)</label><input id="fl-why" required></div>
    <div class="row"><button class="btn sm">Save flag</button><button class="btn ghost sm" type="button" data-cancel>Cancel</button></div></form>`);
  const form = card.querySelector(".fl-form");
  form.querySelector("#fl-why").focus();
  form.querySelector("[data-cancel]").onclick = () => form.remove();
  form.onsubmit = async (e) => {
    e.preventDefault();
    try { await post("/api/flags", { id: r.id, noteId: card.dataset.note, text: picked, type: form.querySelector("#fl-type").value, reason: form.querySelector("#fl-why").value, alert: form.querySelector("#fl-alert").value }); reload(); }
    catch (err) { form.querySelector(".alert")?.remove(); form.insertAdjacentHTML("afterbegin", `<div class="alert" role="alert">${esc(err.message)}</div>`); }
  };
};
function manualFlag(card, r, reload) {
  target = canFlag() ? { card, r, reload, picked: "" } : null;
}

// ---------- Ask AI...: proposed changes, before/after per change, accept or reject each ----------
const QUICK = { draft: ["Make this outcome-based", "Add the proof I uploaded", "Shorten for the CRM", "Fix the dates"], locked: ["Add the reference number I typed", "Clarify who was there", "Correct the date of the next step"] };
// Show only what changed: shared start and end are dimmed.
export function diff(a, b) {
  let s = 0, e = 0;
  while (s < a.length && s < b.length && a[s] === b[s]) s++;
  while (e < a.length - s && e < b.length - s && a[a.length - 1 - e] === b[b.length - 1 - e]) e++;
  const part = (x, tag) => `<span class="muted">${esc(x.slice(0, s))}</span><${tag}>${esc(x.slice(s, x.length - e))}</${tag}><span class="muted">${esc(x.slice(x.length - e))}</span>`;
  return { before: part(a, "del"), after: part(b, "ins") };
}
export function askBar(host, r, noteId, reload) {
  const locked = !!noteId;
  host.innerHTML = `<form class="card ask-bar"><label for="ask-in"><b>Ask the AI…</b> <span class="muted">${locked ? "This note is signed, so AI can only draft a LATE ENTRY. The original stays as it is." : "Proposes changes using only what you typed and uploaded. You accept or reject each one."}</span></label>
    <div class="row ask-row"><input id="ask-in" placeholder="${locked ? "e.g. add the reference number I typed" : "e.g. make this outcome-based"}" autocomplete="off"><button class="btn">Ask</button></div>
    <div class="chips">${QUICK[locked ? "locked" : "draft"].map((q) => `<button type="button" class="pill soft q-chip">${q}</button>`).join("")}</div><div class="ask-out"></div></form>`;
  const form = host.querySelector("form"), input = form.querySelector("#ask-in"), out = form.querySelector(".ask-out");
  form.querySelectorAll(".q-chip").forEach((b) => (b.onclick = () => run(b.textContent)));
  form.onsubmit = (e) => { e.preventDefault(); run(input.value); };
  async function run(instruction, fix = "") {
    if (!instruction.trim()) return input.focus();
    input.value = instruction;
    aiWorking(out, ["Asking AI for changes…", "Using only what is in the note and file…", "Checking nothing new was added…"], { compact: true });
    host.scrollIntoView({ block: "nearest" });
    let res;
    try { res = await post("/api/edit", { id: r.id, noteId, instruction, fix }); } catch (e) { out.innerHTML = `<div class="alert" role="alert">${esc(aiTrouble(e))}</div>`; return; }
    const ok = res.changes.filter((c) => c.ok);
    out.innerHTML = `${res.cannotDo ? `<div class="card warn"><b>AI could not do all of it:</b> ${esc(res.cannotDo)}</div>` : ""}
      ${res.changes.map((c, i) => { const d = diff(c.before, c.after); return `<div class="chg${c.ok ? "" : " blocked"}" data-i="${i}"><div class="row between"><div class="label">${esc(c.section)}</div>${c.ok ? `<div class="row" role="group" aria-label="Change ${i + 1}"><label class="pick"><input type="radio" name="c${i}" value="yes"> Accept</label><label class="pick"><input type="radio" name="c${i}" value="no" checked> Reject</label></div>` : `<span class="pill RED">Blocked</span>`}</div>
        ${c.before ? `<div class="before"><span class="sr">Before: </span>${d.before}</div>` : ""}<div class="after"><span class="sr">After: </span>${d.after}</div>
        <div class="muted">${esc(c.ok ? c.why : `Blocked by the app's checks: ${c.reason}`)}</div></div>`; }).join("") || '<div class="muted">AI proposed no changes.</div>'}
      ${ok.length ? `${checkThis("Accept only what is true. Rejected changes are not saved.")}<div class="row"><button type="button" class="btn" id="ask-save">${locked ? "Save choice" : "Save my choices"}</button><button type="button" class="btn ghost" id="ask-cancel">Discard all</button></div>` : ""}`;
    const decide = async (all) => {
      const yes = ok.filter((c) => all && out.querySelector(`[name="c${res.changes.indexOf(c)}"][value="yes"]`)?.checked);
      try {
        if (!locked) await post("/api/edit/apply", { id: r.id, instruction, accepted: yes.map(({ section, before, after }) => ({ section, before, after })), rejected: res.changes.length - yes.length });
        else {
          // Signed note: an accepted change goes through the existing late-entry route, dated today, with the author and the reason.
          if (yes[0]) await post("/api/late-entry", { id: r.id, noteId, text: yes[0].after, reason: `${yes[0].why} (AI-assisted, approved by ${who().name})`, author: who().name });
          await post("/api/ai/outcome", { action: "edit", what: `Late entry on signed note: ${instruction}`, outcome: yes[0] ? "accepted" : "rejected", residentId: r.id });
        }
        reload();
      } catch (e) { out.insertAdjacentHTML("afterbegin", `<div class="alert" role="alert">${esc(e.message)}</div>`); }
    };
    out.querySelector("#ask-save")?.addEventListener("click", () => decide(true));
    out.querySelector("#ask-cancel")?.addEventListener("click", () => decide(false));
  }
  return { run };
}

// ---------- Dashboard roll-up: managers see their team's open flags, auditors all, the RSL counts only ----------
export function flagRollup(residents) {
  const role = who().role;
  if (!["manager", "auditor", "agent", "admin", "rsl"].includes(role)) return "";
  const open = residents.flatMap((r) => (r.flags ?? []).filter((f) => f.status === "open" && (f.noteId !== "draft" || (f.type === "safeguarding" && f.source === "ai"))).map((f) => ({ ...f, r })));
  const by = (t) => open.filter((f) => f.type === t).length;
  const counts = `<div class="chips">${Object.keys(FLAG_TYPES).map((t) => `<span class="fl-count t-${t}">${ICON[t]}${FLAG_TYPES[t]} <b>${by(t)}</b></span>`).join("")}</div>`;
  const links = `<div class="row"><a href="#/digest">Due this week</a>${["manager", "auditor", "admin"].includes(role) ? '<a href="#/ailog">AI activity log</a>' : ""}${["auditor", "admin"].includes(role) ? '<a href="#/accesslog">File access log</a>' : ""}</div>`;
  if (role === "rsl") return `<div class="card"><h2>Open flags on signed notes</h2>${counts}<div class="muted">Counts only. Names and notes are not shown to the RSL.</div>${links}</div>`;
  const order = { safeguarding: 0, compliance: 1, tip: 2 };
  return `<div class="card"><div class="row between"><h2>Open flags <span class="count">${open.length}</span></h2>${links}</div>${counts}
    ${open.sort((a, b) => order[a.type] - order[b.type] || b.at.localeCompare(a.at)).slice(0, 12).map((f) => `<a class="line" href="${f.noteId === "draft" ? `#/check/${f.r.id}` : `#/visit/${f.r.id}/${f.noteId}`}">${chip(f)}<div class="muted">${esc(f.r.name)} · ${esc(f.r.property)} · ${esc(f.at.slice(0, 10))}</div></a>`).join("") || '<div class="muted">No open flags on signed notes. Nice work.</div>'}
    <div class="muted">${role === "manager" ? "Your team's open flags." : "All open flags."} Draft notes count only for AI safeguarding flags, until they are signed.</div></div>`;
}
