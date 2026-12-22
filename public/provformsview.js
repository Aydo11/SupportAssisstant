// A provider's own forms on the screen: the list on a resident's Files tab, one form to fill in and sign (#/form/<resident>/<code>),
// and the Settings card where an admin adds the private wording. The rules and field names are in provforms.js; the server makes the PDF.
// Nothing here goes to the AI or into the browser's storage: drafts are kept on the server, without the National Insurance number.
import { WHEN, packFields, specsFor, fieldsOf, parseWording, fillWording, formProblem, isHead, showValue, wantsMore, NO_WORDING, YN_ROW } from "/provforms.js";
import { openAgree } from "/agreeview.js";
import { adviceFor, adviceHtml } from "/advice.js";
import { ukUtterance } from "/stt.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const nice = (iso) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" });
const pdfUrl = (r, file) => `/api/proof-file?id=${encodeURIComponent(r.id)}&file=${encodeURIComponent(file)}`;
const formUrl = (r, code) => `#/form/${encodeURIComponent(r.id)}/${encodeURIComponent(code)}`;

// ---------- The list, on the Files tab ----------
export async function provFormsList(el, r, api) {
  if (r.agentView) return;
  const got = await api("/api/provform/open", { id: r.id }).catch((e) => { if (specsFor(r).length) throw e; }); // no signal: only say so where the list is missed
  if (!got) return;
  const { rows, write } = got, move = rows.filter((x) => x.when === "movein"), done = move.filter((x) => x.n).length;
  const many = write ? `<p class="pf-many"><a class="btn ghost" href="${formUrl(r, "all")}">Fill in many forms at once and save as a zip</a></p>` : "";
  if (got.noPack) return void (el.innerHTML = write ? `<p class="muted">${esc(r.provider || "Provider")} forms can be filled in and signed here once an admin adds the form pack in Settings.</p>` : "");
  if (!rows.length) return void (el.innerHTML = many); // this home's provider has no forms here: the filler can still pick another
  el.innerHTML = `<details class="fold pf-list"><summary>${esc(r.provider || "Provider")} forms to fill in and sign <span class="muted">${done} of ${move.length} move-in forms done</span></summary>${many}
    ${Object.entries(WHEN).map(([k, label]) => `<h3>${label}</h3><ul>${rows.filter((x) => x.when === k).map((x) => `<li><a href="${formUrl(r, x.code)}"><b>${esc(x.title)}</b> <span class="muted">${esc(x.code)}${x.managers ? ", managers only" : ""}</span></a><span class="pf-st${x.n ? " done" : ""}">${esc(x.words ? x.status : "Wording not added yet")}</span>${x.file ? `<a class="pf-pdf" href="${esc(pdfUrl(r, x.file))}" target="_blank" rel="noopener" aria-label="Open the PDF of ${esc(x.title)}">PDF</a>` : ""}</li>`).join("")}</ul>`).join("")}</details>`;
}

// ---------- One form ----------
const input = (x, v) => {
  const id = `pf-${x.key}`, val = esc(v[x.key] ?? ""), hint = x.hint ? `<div class="muted" id="${id}-h">${esc(x.hint)}</div>` : x.type === "ni" ? `<div class="muted" id="${id}-h">Only goes in the finished PDF. It is not kept in the draft, so type it last. You can leave it blank.</div>` : "";
  const more = x.more ? `<div class="pf-more"${wantsMore(x, v[x.key]) ? "" : " hidden"}><label for="${id}_d">Details <span class="muted">(${esc(x.label)})</span></label><textarea id="${id}_d" data-k="${x.key}_d" rows="2" maxlength="3000">${esc(v[`${x.key}_d`] ?? "")}</textarea></div>` : "", wrap = `class="pf-f"${x.after ? ` data-after="${x.after}"${v[x.after] === "Yes" ? "" : " hidden"}` : ""}`;
  if (x.type === "multi") { const on = (v[x.key] ?? "").split("; "); return `<div ${wrap}><fieldset class="pf-row"><legend>${esc(x.label)}</legend><div class="choices">${x.options.map((o) => `<label class="check"><input type="checkbox" data-multi="${x.key}" value="${esc(o)}"${on.includes(o) ? " checked" : ""}><span>${esc(o)}</span></label>`).join("")}</div></fieldset>${more}</div>`; }
  const box = x.type === "area" ? `<textarea id="${id}" data-k="${x.key}" rows="3" maxlength="3000"${hint ? ` aria-describedby="${id}-h"` : ""}>${val}</textarea>`
    : x.type === "pick" ? `<select id="${id}" data-k="${x.key}"><option value="">Leave blank</option>${x.options.map((o) => `<option${v[x.key] === o ? " selected" : ""}>${esc(o)}</option>`).join("")}</select>`
    : `${x.type === "money" ? `<div class="pf-money"><span aria-hidden="true">£</span>` : ""}<input id="${id}" data-k="${x.key}" value="${val}" maxlength="200" autocomplete="off" type="${{ date: "date", datetime: "datetime-local", tel: "tel", email: "email" }[x.type] ?? "text"}"${x.type === "money" ? ` inputmode="decimal"` : ""}${hint ? ` aria-describedby="${id}-h"` : ""}${x.type === "ni" ? ` autocapitalize="characters" spellcheck="false"` : ""}>${x.type === "money" ? "</div>" : ""}`;
  return `<div ${wrap}><label for="${id}">${esc(x.label)}</label>${hint}${box}${more}</div>`;
};
// A box was typed in, picked or ticked → its key, with the value put in v and its own details box shown or hidden. "" when it is not one.
const took = (t, v, fields) => {
  const k = t.dataset.k ?? t.dataset.multi; if (!k) return "";
  v[k] = t.dataset.multi ? [...t.closest("fieldset").querySelectorAll(":checked")].map((c) => c.value).join("; ") : t.value;
  const x = fields.find((f) => f.key === k), m = x?.more && t.closest(".pf-f").querySelector(".pf-more"); if (m) m.hidden = !wantsMore(x, v[k]);
  return k;
};
const COUNT = ["", "a missed visit", "two missed visits on different days", "three missed visits on different days"], NTH = ["First", "Second", "Third"];
const askRow = (k, i, t, on) => `<fieldset class="pf-row"><legend>${esc(t)}</legend><div class="choices">${YN_ROW.map((o) => `<label class="check"><input type="radio" name="pf-${k}${i}" data-row="${k}" data-i="${i}" value="${o}"${on === o ? " checked" : ""}><span>${o}</span></label>`).join("")}</div></fieldset>`;

export async function provFormPage(app, { api, r, code, toast, head, signal, manager }) {
  const F = await api("/api/provform/open", { id: r.id, code }), spec = F.spec, first = r.name.split(" ")[0], text = F.words?.text ?? "", parts = parseWording(spec, text), files = `#/residents/${encodeURIComponent(r.id)}/files`;
  const D = { v: { ...F.fill, ...F.draft?.data.v }, rows: F.draft?.data.rows ?? [], checks: F.draft?.data.checks ?? [], choice: F.draft?.data.choice ?? null, missed: F.draft?.data.missed?.length ? F.draft.data.missed : [] };
  const letter = spec.kind === "letter", sign = spec.kind === "sign", can = F.write && F.words && spec.kind !== "read" && !(letter && new Set(F.missed.map((n) => n.date)).size < spec.missed);
  const days = [...new Map(F.missed.map((n) => [n.date, n])).values()]; // one for each day, newest first
  if (letter && !D.missed.length) D.missed = days.slice(0, spec.missed).map((n) => n.id);
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" });
  // What the form says now, with today, this worker and the missed visits put in as the server will.
  const now = (hideNi = false) => { const dates = D.missed.map((id) => F.missed.find((n) => n.id === id)?.date ?? "").sort(); return { ...D, v: { ...D.v, ...(can && { today, worker: F.me }), missed: dates.join(","), ...(hideNi && { ni: "" }) } }; };
  const wordingHtml = () => { const { lines, left } = fillWording(spec, text, now()); return lines.map((bits) => { const t = bits.map((b) => b.t).join(""); return `<p${isHead(t) ? ' class="pf-h"' : ""}>${bits.map((b) => (b.key ? `<span class="${b.empty ? "pf-gap" : "pf-in"}">${esc(b.t)}</span>` : esc(b.t))).join("")}</p>`; }).join("")
    + (left.filter(([l]) => l).length ? `<p class="pf-h">MORE DETAILS (at the end of the PDF)</p>${left.filter(([l]) => l).map(([l, t]) => `<p>${esc(l)}: <span class="pf-in">${esc(t)}</span></p>`).join("")}` : ""); };
  const blanks = () => fieldsOf(spec).filter((x) => !x.auto && !showValue(x, D.v) && (!x.after || D.v[x.after] === "Yes")).map((x) => x.label);
  const step = (n, t) => `<h2><span class="pf-n">${n}</span> ${t}</h2>`;
  let n = 0;
  const old = F.records.length ? `<div class="card"><h2>Already done</h2><ul class="pf-old">${[...F.records].reverse().map((x) => `<li><a href="${esc(pdfUrl(r, x.file))}" target="_blank" rel="noopener">Version ${x.n}, ${esc(nice(x.at))} (PDF)</a> <span class="muted">${x.status === "declined" ? `chose not to sign: ${esc(x.reason)}` : x.status === "signed" ? `signed by ${esc(x.name)}` : x.status === "made" ? "letter made" : "completed"}, with ${esc(x.by)}</span></li>`).join("")}</ul>${can && !spec.many ? `<div class="muted">To put something right, fill it in again below. That adds a new version. The old one stays as it is.</div>` : ""}</div>` : "";
  const why = !F.words ? NO_WORDING(F.setName) : letter && !can && F.write ? `This letter is only for ${COUNT[spec.missed]} already on ${first}'s record. ${days.length ? `There ${days.length === 1 ? "is" : "are"} only ${days.length} so far.` : "There are none."}` : !F.write && spec.kind !== "read" ? "You can read this form. Only the support team can fill it in or sign it." : "";
  const back = `<a class="back" href="${files}">Back to ${esc(first)}'s files</a>`;
  app.innerHTML = `<div class="rc-page pf-page" data-no-boxai>${back}${head(`${esc(r.name)} · ${WHEN[spec.when]}`, esc(spec.title), { lede: `${esc(r.provider || "Provider")} form ${esc(spec.code)}` })}
    ${why ? `<div class="card" role="note"><b>${esc(why)}</b></div>` : ""}${old}
    ${can ? `
    ${letter ? `<div class="card pf-stop"><h2>First, check if something is wrong</h2><p>Is ${esc(first)} safe and well? Think about their health, any safeguarding worry, and if they need help to read, travel or hear. A phone call or a visit may be better than a letter.</p><p>This only makes the letter and files it. You decide if you give it to them. Nothing is sent.</p><a class="btn ghost" href="#/welfare/${encodeURIComponent(r.id)}">Do a welfare check</a></div>
      ${spec.missed ? `<div class="card">${step(++n, spec.missed === 1 ? "Which missed visit?" : `Which ${spec.missed === 2 ? "two" : "three"} missed visits?`)}<div class="muted">From the record. Only missed visits already on file are here.</div>${Array.from({ length: spec.missed }, (_, i) => `<div class="pf-f"><label for="pf-m${i}">${spec.missed === 1 ? "Missed visit" : `${NTH[i]} missed visit`}</label><select id="pf-m${i}" data-m="${i}">${F.missed.map((m) => `<option value="${esc(m.id)}"${m.id === D.missed[i] ? " selected" : ""}>${esc(nice(m.date))}: ${esc(m.why)}</option>`).join("")}</select></div>`).join("")}</div>` : ""}` : ""}
    <div class="card">${step(++n, "Check the details")}<div class="muted">Filled in from the record where we can. Leave a box blank if you don't know. Never guess.</div>
      ${spec.sections.map(([t, fs], i) => { const show = fs.filter((x) => !x.auto); return show.length ? spec.sections.length > 3 ? `<details class="fold"${i ? "" : " open"}><summary>${esc(t)}</summary><div>${show.map((x) => input(x, D.v)).join("")}</div></details>` : `<h3>${esc(t)}</h3>${show.map((x) => input(x, D.v)).join("")}` : ""; }).join("")}
      <div id="pf-sg" aria-live="polite"></div></div>` : ""}
    ${F.words ? `<div class="card">${spec.kind === "worker" ? `<details class="pf-look"><summary>See the whole form</summary><div class="pf-words" id="pf-words"></div></details>` : `<div class="row wrap">${can ? step(++n, letter ? "Read the whole letter" : `Read all of it with ${esc(first)}`) : "<h2>The wording</h2>"}<button type="button" class="btn ghost" id="pf-say" aria-pressed="false">Read it aloud</button></div>
      ${sign && can ? `<div class="muted">Take your time. ${esc(first)} can ask for a break, an interpreter or someone to be with them.</div>` : ""}<div class="pf-words" id="pf-words"></div>`}<div class="muted">Wording version ${F.words.version}, added by ${esc(F.words.by)} on ${esc(nice(F.words.at))}.</div></div>` : ""}
    ${can && parts.rows.length ? `<div class="card">${step(++n, "Go through each line")}<div class="muted">Ask ${esc(first)} about each one. "Not yet" is a fine answer: go back to it later.</div>${parts.rows.map((x, i) => askRow("rows", i, x.t, D.rows[i])).join("")}${parts.checks.length ? `<h3>Your own checks: does ${esc(first)} understand?</h3>${parts.checks.map((x, i) => askRow("checks", i, x.t, D.checks[i])).join("")}` : ""}</div>` : ""}
    ${can && parts.choices.length ? `<div class="card">${step(++n, "Pick one")}<fieldset class="pf-row"><legend>${esc(first)} decides. Every choice is fine.</legend><div class="choices big-choices">${parts.choices.map((x, i) => `<label class="check"><input type="radio" name="pf-choice" data-choice="${i}"${D.choice === i ? " checked" : ""}><span>${esc(x.t)}</span></label>`).join("")}</div></fieldset></div>` : ""}
    ${can ? `<div class="card">${step(++n, sign ? "Sign" : letter ? "Make the letter" : "Finish")}<div class="muted" id="pf-blank"></div>
      ${sign ? `<label class="check"><input type="checkbox" id="pf-read"><span>${esc(first)} has read all of it, or had it read to them.</span></label>` : letter ? `<label class="check"><input type="checkbox" id="pf-checked"><span>I have checked if something is wrong, and this letter is the right thing to do.</span></label>` : `<div class="muted">This files the form with your name, the date and the time.</div>`}
      <div class="alert" id="pf-err" role="alert" hidden></div>
      <div class="actions"><button type="button" class="btn" id="pf-go">${sign ? `Ask ${esc(first)} to sign` : letter ? "Make the letter" : "Sign and file it"}</button>${sign ? `<button type="button" class="btn ghost" id="pf-no">${esc(first)} chose not to sign</button>` : ""}</div>
      <div class="muted" id="pf-saved" role="status">${F.draft && !(F.records.at(-1)?.at >= F.draft.at) ? `Draft kept ${esc(nice(F.draft.at))}.` : ""}</div></div>` : ""}</div>`;
  const $ = (s) => app.querySelector(s), page = $(".pf-page");
  const draw = () => { page.querySelectorAll("[data-after]").forEach((el) => (el.hidden = D.v[el.dataset.after] !== "Yes")); if ($("#pf-words")) $("#pf-words").innerHTML = wordingHtml(); if ($("#pf-blank")) { const b = blanks(); $("#pf-blank").textContent = b.length ? `Still blank (fine if you don't know): ${b.join(", ")}` : ""; } };
  draw();

  // ---------- Read aloud, with this device's own voices. Skips the empty blanks and the National Insurance number. ----------
  const S = globalThis.speechSynthesis, say = $("#pf-say");
  const hush = () => { S?.cancel(); say?.setAttribute("aria-pressed", "false"); if (say) say.textContent = "Read it aloud"; };
  if (say && !S) say.hidden = true;
  if (say) say.onclick = () => {
    if (say.getAttribute("aria-pressed") === "true") return hush();
    S.cancel(); say.setAttribute("aria-pressed", "true"); say.textContent = "Stop reading";
    const said = fillWording(spec, text, now(true)).lines.map((bits) => bits.filter((b) => !b.empty && !/^\[/.test(b.t)).map((b) => b.t).join("").replace(/[_….]{2,}/g, " ").trim()).filter(Boolean);
    said.forEach((t, i) => { const u = ukUtterance(t); if (i === said.length - 1) u.onend = hush; S.speak(u); });
  };
  let timer = 0, dirty = false, done = false;
  signal?.addEventListener("abort", () => { hush(); if (dirty) keep(); });
  if (!can) return;

  // ---------- The draft: kept on the server as they type ----------
  const plain = () => ({ ...D, v: Object.fromEntries(Object.entries(D.v).filter(([k]) => k !== "ni")) });
  async function keep() {
    clearTimeout(timer); dirty = false;
    if (done) return;
    try { await api("/api/provform/draft", { id: r.id, code, data: plain() }); if ($("#pf-saved")) $("#pf-saved").textContent = `Draft kept at ${new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}.`; }
    catch (e) { dirty = true; if ($("#pf-saved")) $("#pf-saved").textContent = `Not kept yet. ${e.message}`; }
  }
  const touched = () => { dirty = true; clearTimeout(timer); timer = setTimeout(keep, 900); };
  page.addEventListener("input", (e) => {
    const t = e.target, k = took(t, D.v, fieldsOf(spec));
    if (k) { /* kept */ }
    else if (t.dataset.row) D[t.dataset.row][t.dataset.i] = t.value;
    else if (t.dataset.choice) D.choice = Number(t.dataset.choice);
    else if (t.dataset.m) D.missed[t.dataset.m] = t.value;
    else return;
    draw();
    if (k === "ni") return; // nothing to keep
    touched();
  });

  // ---------- An incident may be a safeguarding matter: the same red card and the same route to the manager as in a session ----------
  const sg = $("#pf-sg");
  let hid = "", services = [];
  const worry = () => { const all = spec.worry.map((k) => D.v[k] ?? "").join(" "), a = all === hid ? null : (all.match(/[\s\S]{1,500}(\s|$)/g) ?? []).map((t) => adviceFor(t, services)).find((x) => x?.serious); if (sg.querySelector("#pf-worry")) return; sg.innerHTML = a ? adviceHtml(a) : ""; sg.querySelector('[data-adv="more"]')?.remove(); /* asks the AI: never from a form */ };
  if (spec.worry) {
    page.addEventListener("change", (e) => spec.worry.includes(e.target.dataset.k) && worry());
    worry();
    api("/api/services").then((x) => { services = x.services ?? []; worry(); }).catch(() => {}); // no signal: the card shows without them
    sg.addEventListener("click", async (e) => {
      const k = e.target.closest("[data-adv]")?.dataset.adv;
      if (k === "ok") { hid = spec.worry.map((x) => D.v[x] ?? "").join(" "); sg.innerHTML = ""; }
      if (k === "worry") { e.target.closest("[data-adv]").hidden = true; sg.insertAdjacentHTML("beforeend", `<div class="card stack" id="pf-worry"><label for="pf-w">What is the concern? Say what you saw or heard.</label><textarea id="pf-w" rows="3"></textarea><div class="muted">This goes to the top of your manager's list straight away, with your name and the time. It cannot be deleted.</div><button type="button" class="btn" id="pf-w-send">Send to my manager</button></div>`); sg.querySelector("#pf-w").focus(); }
      if (e.target.id === "pf-w-send") {
        const t = sg.querySelector("#pf-w").value.trim(); if (!t) return sg.querySelector("#pf-w").focus();
        try { await api("/api/concern", { id: r.id, text: t }); sg.querySelector("#pf-worry").innerHTML = "<b>Sent to your manager.</b>"; toast("Concern sent to your manager"); } catch (err) { toast(err.offline ? "No signal: phone your manager or on-call now." : err.message); }
      }
    });
  }

  // ---------- Sign, complete or make the letter ----------
  const err = $("#pf-err"), stop = (m) => { err.textContent = m; err.hidden = !m; if (m) err.scrollIntoView({ block: "center" }); return m; };
  page.addEventListener("change", () => stop("")); // an old message goes once they put something right
  const send = (more) => api("/api/provform/sign", { id: r.id, code, version: F.words.version, data: now(), ...more });
  const finish = (rec) => {
    done = true; dirty = false; clearTimeout(timer); hush();
    const out = spec.when === "out" ? `<p>${manager ? "Next: archive them as moved out. That frees the room and keeps the whole file." : `Next: ask your manager to archive ${esc(first)} as moved out.`}</p>${manager ? `<a class="btn ghost" href="#/residents/${encodeURIComponent(r.id)}">Go to ${esc(first)}'s page</a>` : ""}` : "";
    page.innerHTML = `${back}<div class="card pf-done" tabindex="-1"><h2>${{ signed: "Signed and filed", declined: "Filed: they chose not to sign", made: "Letter made and filed", done: "Completed and filed" }[rec.status]}</h2><p>${esc(spec.title)} is on ${esc(first)}'s file as a PDF.${rec.status === "made" ? " It has not been sent. Print it or hand it over if you decide to." : ""}</p>${out}<div class="actions"><a class="btn" href="${files}">Back to ${esc(first)}'s files</a><a class="btn ghost" href="${esc(pdfUrl(r, rec.file))}" target="_blank" rel="noopener">Open the PDF</a></div></div>`;
    page.querySelector(".pf-done").focus(); scrollTo(0, 0); toast("Filed");
  };
  const ask = (no) => openAgree({ r, what: "form", label: spec.title, api, no, send: (said) => send({ ...said, read: $("#pf-read").checked }), onDone: finish });
  if ($("#pf-no")) $("#pf-no").onclick = () => { stop(""); ask(true); };
  $("#pf-go").onclick = async (e) => {
    const b = e.currentTarget, bad = formProblem(spec, parts, now());
    if (stop(bad || (sign && !$("#pf-read").checked ? `Tick that ${first} has read all of it, or had it read to them.` : letter && !$("#pf-checked").checked ? "Tick that you have checked if something is wrong." : ""))) return;
    if (sign) return ask(false);
    b.disabled = true;
    try { finish(await send({ checked: true })); } catch (x) { stop(x.message); b.disabled = false; }
  };
}

// ---------- The form filler: pick the provider and the forms, type each detail once, save one zip ----------
export async function provPackPage(app, { api, r, toast, head, set = "" }) {
  const P = await api("/api/provform/open", { id: r.id, all: true, set }), first = r.name.split(" ")[0], fields = packFields(P.specs), typed = P.typed, own = P.sets.find((s) => s.id === P.set)?.name ?? "provider's";
  const one = (f) => input({ ...f.x, key: f.id, after: null }, typed); // "If yes, …" is always shown here: its question may be on another form
  const box = (f) => `<div data-codes="${f.codes.join(" ")}">${one(f)}</div>`, shared = fields.filter((f) => f.codes.length > 1), files = `#/residents/${encodeURIComponent(r.id)}/files`;
  const have = P.forms.some((f) => f.words);
  app.innerHTML = `<div class="rc-page pf-page" data-no-boxai><a class="back" href="${files}">Back to ${esc(first)}'s files</a>${head(esc(r.name), "Fill in many forms at once", { lede: "Type each detail once. It goes on every form that needs it." })}
    <div class="card"><h2><span class="pf-n">1</span> Pick the provider and the forms</h2>
      <div class="pf-f"><label for="pk-set">Provider (RSL)</label><select id="pk-set">${P.sets.map((s) => `<option value="${esc(s.id)}"${s.id === P.set ? " selected" : ""}>${esc(s.name)}</option>`).join("")}</select></div>
      ${P.own ? "" : `<div class="alert" role="note">${r.provider?.toLowerCase().includes(own.toLowerCase()) ? `${esc(first)}'s home is with ${esc(own)}, but it is not set to use ${esc(own)}'s forms yet. An admin can change "Whose forms it uses" on the property. Until then you can save the zip, but not sign on screen.` : `${esc(first)}'s home is not set up as a ${esc(own)} home${r.provider ? `. Its provider on file is ${esc(r.provider)}` : ""}. Check you have the right provider.`}</div>`}
      ${have ? "" : `<div class="alert" role="note">${esc(NO_WORDING(own))}</div>`}
      ${Object.entries(WHEN).map(([k, label]) => { const list = P.forms.filter((f) => f.when === k); return list.length ? `<fieldset class="pf-row"><legend>${label}</legend>${list.map((f) => `<label class="check"><input type="checkbox" data-form="${esc(f.code)}"${f.words ? k === "movein" && !f.n ? " checked" : "" : " disabled"}><span>${esc(f.title)} <span class="muted">${esc(f.code)}${f.words ? f.n ? ", already done once" : "" : ", wording not added yet"}</span></span></label>`).join("")}</fieldset>` : ""; }).join("")}
      <div class="muted">Incident forms and missed visit letters are done one at a time, from ${esc(first)}'s files.</div></div>
    <div class="card"><h2><span class="pf-n">2</span> Check the details</h2><div class="muted">Filled in from the record where we can. Leave a box blank if you don't know. Never guess.</div>
      <h3>On more than one form</h3>${shared.map(box).join("")}
      ${P.forms.map((f) => { const only = fields.filter((x) => x.codes.length === 1 && x.codes[0] === f.code); return only.length ? `<details class="fold" data-codes="${esc(f.code)}"><summary>Only on ${esc(f.title)} (${esc(f.code)})</summary><div>${only.map(one).join("")}</div></details>` : ""; }).join("")}</div>
    <div class="card"><h2><span class="pf-n">3</span> Save as a zip</h2><p>One PDF for each form, ready to print. They are <b>not signed</b> and not put on ${esc(first)}'s file. Signatures, "Yes or Not yet" lines and choices are left for ${esc(first)} to do by hand.</p>
      <p class="muted">The zip has private details in it. Keep it safe, and delete it when you have finished.${P.own ? " What you typed is also kept as a draft of each form, without the National Insurance number, so you can sign on screen later instead." : ""}</p>
      <div class="alert" id="pf-err" role="alert" hidden></div><div class="actions"><button type="button" class="btn" id="pk-go">Save as a zip</button></div><div class="muted" id="pk-said" role="status"></div></div></div>`;
  const $ = (s) => app.querySelector(s), picked = () => [...app.querySelectorAll("[data-form]:checked")].map((x) => x.dataset.form);
  const show = () => { const on = picked(); app.querySelectorAll("[data-codes]").forEach((el) => (el.hidden = !el.dataset.codes.split(" ").some((c) => on.includes(c)))); $("#pk-go").disabled = !on.length; };
  show();
  $("#pk-set").onchange = (e) => provPackPage(app, { api, r, toast, head, set: e.target.value });
  $(".pf-page").addEventListener("input", (e) => {
    const t = e.target;
    took(t, typed, fields.map((f) => ({ ...f.x, key: f.id })));
    if (t.dataset.form) show();
    $("#pf-err").hidden = true;
  });
  $("#pk-go").onclick = async (e) => {
    const b = e.currentTarget, err = $("#pf-err"), codes = picked();
    b.disabled = true; $("#pk-said").textContent = "Filling in the forms…";
    try {
      const z = await api("/api/provform/pack", { id: r.id, set: P.set, codes, typed });
      const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([Uint8Array.from(atob(z.data), (c) => c.charCodeAt(0))], { type: "application/zip" })), download: z.name });
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      $("#pk-said").textContent = `Saved: ${z.name}, with ${codes.length} form${codes.length === 1 ? "" : "s"}. Look in your downloads.`; toast("Zip saved");
    } catch (x) { $("#pk-said").textContent = ""; err.textContent = x.message; err.hidden = false; err.scrollIntoView({ block: "center" }); }
    b.disabled = false;
  };
}

// ---------- Settings (admins): the form pack, then one form's wording at a time ----------
const b64 = async (f) => { const u = new Uint8Array(await f.arrayBuffer()); let s = ""; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
export async function formPackCard(el, { api, toast, user, after }) {
  if (user().role !== "admin") return;
  const { pack } = await api("/api/form-pack"), counts = (l) => l.map((x) => `${esc(x.name)}: ${x.forms}`).join(". ");
  el.innerHTML = `<details class="card"${el.dataset.open ? " open" : ""}><summary><h2>Form pack</h2></summary>
    <div class="muted">The blank forms of all your providers, in one go. Pathway uses it to know which form an upload is, and for the wording of forms filled in here. It is kept privately on this system.</div>
    <p>${pack ? `<b>Pack ${pack.no} is in use.</b> ${counts(pack.count)}. Added by ${esc(pack.by)} on ${esc(nice(pack.at))}.${pack.missing.length ? ` No wording for: ${esc(pack.missing.join(", "))}.` : ""}` : "<b>No form pack yet.</b> Uploads are still sorted by their code and heading. Forms can't be filled in here until their wording is added."}</p>
    <form class="stack" id="fp-form"><div><label for="fp-files">The pack's files</label><div class="muted" id="fp-h">Pick them all together: form-templates.json and the wording files that end in .md.</div><input type="file" id="fp-files" multiple accept=".json,.md" aria-describedby="fp-h"></div>
      <div class="actions"><button class="btn ghost">Check the pack</button></div><div id="fp-out" aria-live="polite"></div></form></details>`;
  const $ = (s) => el.querySelector(s), out = $("#fp-out"), fail = (m) => (out.innerHTML = `<div class="alert" role="alert">${esc(m)}</div>`);
  $("details").ontoggle = (e) => (el.dataset.open = e.target.open ? "1" : "");
  $("#fp-files").onchange = () => (out.innerHTML = "");
  $("#fp-form").onsubmit = async (e) => {
    e.preventDefault();
    const list = [...$("#fp-files").files];
    if (!list.length) return fail("Choose the pack's files first.");
    if (list.some((f) => f.size > 2e6)) return fail("One of these files is over 2 MB. Check it is the right file.");
    try {
      const files = await Promise.all(list.map(async (f) => ({ name: f.name, data: await b64(f) }))), c = await api("/api/form-pack", { files });
      out.innerHTML = `<h3>Check it before you add it</h3><p>${esc(c.name)} ${esc(c.version)}. ${counts(c.count)}. New or changed wording: ${c.changed}.</p>${c.missing.length ? `<p>No wording in this pack for: ${esc(c.missing.join(", "))}. They will be recognised, but can't be filled in.</p>` : ""}${c.kept.length ? `<p>These keep the wording from their own Word file: ${esc(c.kept.join(", "))}.</p>` : ""}<button type="button" class="btn" id="fp-add">Add this pack</button>`;
      $("#fp-add").onclick = async (ev) => { ev.currentTarget.disabled = true; try { await api("/api/form-pack", { files, add: true }); toast("Form pack added"); formPackCard(el, { api, toast, user, after }); after?.(); } catch (err) { fail(err.message); } };
    } catch (err) { fail(err.message); }
  };
}
export async function formWordsCard(el, { api, toast, user }) {
  if (user().role !== "admin") return;
  const { forms } = await api("/api/form-words"), have = forms.filter((x) => x.versions.length).length, lost = forms.filter((x) => x.clauses);
  if (!forms.length) return void (el.innerHTML = ""); // no form pack yet: its card says so
  el.innerHTML = `<details class="card"${el.dataset.open ? " open" : ""}><summary><h2>Wording of one form</h2></summary>
    <div class="muted">Use this when one form in the pack is wrong or missing: add its own Word file (.docx) or text file (.txt). Best for a licence, because the Word file keeps its clause numbers. It is kept privately on this system. Workers can't fill in or sign a form until its wording is here. A new file is a new version: forms already signed keep the wording they were signed with. ${have} of ${forms.length} added.</div>
    ${lost.length ? `<p class="warn-text">These point to a clause by its number, but the numbers are missing: ${esc(lost.map((x) => `${x.setName} ${x.code}`).join(", "))}. Add their own Word files before anyone signs one.</p>` : ""}
    <form class="stack" id="fw-form"><div><label for="fw-code">Which form</label><select id="fw-code">${forms.map((x, i) => `<option value="${i}">${esc(x.setName)} ${esc(x.code)} ${esc(x.title)}: ${x.versions.length ? `version ${x.versions.at(-1).version}` : "not added yet"}</option>`).join("")}</select><div class="muted" id="fw-was"></div></div>
      <div><label for="fw-file">The blank form</label><input type="file" id="fw-file" accept=".docx,.txt"></div>
      <div class="actions"><button class="btn ghost">Check this form</button></div><div id="fw-out" aria-live="polite"></div></form></details>`;
  const $ = (s) => el.querySelector(s), out = $("#fw-out"), pick = () => forms[$("#fw-code").value];
  $("details").ontoggle = (e) => (el.dataset.open = e.target.open ? "1" : "");
  const was = () => { out.innerHTML = ""; $("#fw-was").textContent = pick().versions.map((v) => `Version ${v.version}: ${v.name}, added by ${v.by} on ${nice(v.at)}.`).join(" "); };
  const next = forms.findIndex((x) => !x.versions.length); if (next > 0) $("#fw-code").value = next;
  $("#fw-code").onchange = was; $("#fw-file").onchange = () => (out.innerHTML = ""); was();
  $("#fw-form").onsubmit = async (e) => {
    e.preventDefault();
    const f = $("#fw-file").files[0], x = pick();
    const fail = (m) => (out.innerHTML = `<div class="alert" role="alert">${esc(m)}</div>`);
    if (!f) return fail("Choose the blank form first.");
    if (f.size > 5e6) return fail("That file is over 5 MB. Save the form on its own, without big pictures.");
    try {
      const body = { set: x.set, code: x.code, name: f.name, data: await b64(f) }, c = await api("/api/form-words", body);
      out.innerHTML = `<h3>Check it before you add it</h3><p class="muted">Read it against the paper form, above all the clause numbers. ${c.rows ? `${c.rows} lines to confirm were found. ` : ""}${c.choices ? `${c.choices} choices were found. ` : ""}${c.found.length ? `Filled in on the form: ${esc(c.found.join(", "))}. ` : ""}${c.missing.length ? `No place found on the form for: ${esc(c.missing.join(", "))}. These go at the end of the PDF.` : ""}</p>
        <div class="pf-words pf-scroll" tabindex="0" role="region" aria-label="The wording">${c.text.split("\n").map((l) => `<p${isHead(l) ? ' class="pf-h"' : ""}>${esc(l)}</p>`).join("")}</div>${c.same ? "<p><b>This is the same as the wording already here.</b></p>" : `<button type="button" class="btn" id="fw-add">Add this wording</button>`}`;
      if ($("#fw-add")) $("#fw-add").onclick = async (ev) => { ev.currentTarget.disabled = true; try { const w = await api("/api/form-words", { ...body, add: true }); toast(`${x.code}: version ${w.version} added`); formWordsCard(el, { api, toast, user }); } catch (err) { fail(err.message); } };
    } catch (err) { fail(err.message); }
  };
}
