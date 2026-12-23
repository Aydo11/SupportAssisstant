// The two sheets a resident keeps: the card with one button for each, and the page the worker checks before it is saved.
// Nothing is saved or printed until the worker presses it. The page is a picture; the same words are in the list beside it, as buttons.
import { TITLES, JOURNEY, NOT_YET, OLD_NOT_YET, linesOf, setLine, takeOff, off, ukDay } from "/supportsheet.js";
import { drawSheet, picturePdf, isRtl, PAGE } from "/sheetdraw.js";
import { printDoc, logExport } from "/actions.js";
import { speak, stopSpeaking } from "/voicebar.js";
import { viewAttrs } from "/viewer.js";
import { icon } from "/shell.js";
import { ask } from "/ask.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const firstOf = (r) => r.name.split(" ")[0];
const canvas = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });
const fileUrl = (r, s) => `/api/proof-file?id=${encodeURIComponent(r.id)}&file=${encodeURIComponent(s.file)}`;

const saved = (r) => (r.sheets ?? []).toReversed();
function cardHtml(r, canMake) {
  const f = esc(firstOf(r)), list = saved(r), row = (s) => `<li><a class="btn ghost sm" href="${fileUrl(r, s)}"${viewAttrs(s.name, [["Made by", s.by], ["Made on", ukDay(s.at.slice(0, 10))]])}>${icon("pdf", 16)} ${TITLES[s.kind]}, version ${s.v}</a>
    <span class="muted">${esc(ukDay(s.at.slice(0, 10)))}, by ${esc(s.by)}${s.language ? `, with ${esc(s.language)}` : ""}</span></li>`;
  if (!canMake && !list.length) return "";
  return `<section class="card sh-card" aria-label="Sheets for ${f} to keep"><h2>Sheets for ${f} to keep</h2>
    ${canMake ? `<div class="muted">Made from ${f}'s signed notes, plan and goals. You check it before it is saved.</div>
      <div class="sh-make"><button type="button" class="btn" data-sheet="summary">${icon("note", 18)} Make a summary for ${f}</button><button type="button" class="btn ghost" data-sheet="goals">${icon("flag", 18)} Make a goals sheet</button></div>` : ""}
    ${list.length ? `<h3>Saved copies</h3><ul class="sh-list" role="list">${list.slice(0, 3).map(row).join("")}</ul>${list.length > 3 ? `<details><summary>Older copies (${list.length - 3})</summary><ul class="sh-list" role="list">${list.slice(3).map(row).join("")}</ul></details>` : ""}` : ""}</section>`;
}

// Fills every <div data-sheets> under root. ctx: { api, toast, canMake, others: names of the other residents this worker can see }.
export function sheetCards(root, r, ctx) {
  root.querySelectorAll("[data-sheets]").forEach((el) => {
    const draw = () => { el.innerHTML = cardHtml(r, ctx.canMake); el.querySelectorAll("[data-sheet]").forEach((b) => (b.onclick = () => make(b))); };
    const make = async (b) => {
      const was = b.innerHTML; b.disabled = true; b.setAttribute("aria-busy", "true"); b.textContent = "Making it…";
      try {
        const x = await ctx.api("/api/sheet", { id: r.id, kind: b.dataset.sheet });
        if (!x.sheet.concern || (await ask({ title: "Ask your manager first", text: `There is a safeguarding concern on ${firstOf(r)}'s file. Ask your manager before you make this sheet.\nNothing from a note with a concern is on it. Someone else at home may still read it.`, ok: "My manager said yes", cancel: "Stop here", danger: true })))
          review(r, x, { ...ctx, onSaved: (rec) => { (r.sheets ??= []).push(rec); draw(); } }).addEventListener("close", () => el.querySelector(`[data-sheet="${b.dataset.sheet}"]`)?.focus());
      } catch (e) { ctx.toast(e.message); }
      if (b.isConnected) { b.disabled = false; b.removeAttribute("aria-busy"); b.innerHTML = was; }
    };
    draw();
  });
}

// ---------- Check it, then save or print ----------
function review(r, made, { api, toast, others = [], onSaved }) {
  let x = made.sheet, version = made.version, big = false, edited = false, tr = null, lang = false, rec = null, reading = false;
  const first = x.first, who = { first, staff: [x.worker], others }, language = x.language && !/^english$/i.test(x.language) ? x.language : "";
  const d = Object.assign(document.createElement("dialog"), { className: "mt-dlg sh-dlg" });
  d.setAttribute("aria-labelledby", "sh-t"); d.dataset.nokeep = "";
  document.body.append(d);
  const drawn = (translated, scale) => drawSheet(x, { canvas, icon, scale, ...(translated && { language, tr }) });
  const missing = () => drawn(false, 0.1).words.filter((w) => !tr?.has(w));
  const change = (y) => { x = y; edited = true; rec = null; draw(); };

  const rows = () => {
    const btn = (l) => `<li><button type="button" class="sh-line" data-path="${l.path}"><small>${esc(l.label)}</small><span>${esc(l.path.endsWith(".due") ? ukDay(l.text) || "No date" : l.text || "Blank, to write in by hand")}</span></button></li>`;
    const all = linesOf(x), groups = [...new Set(all.map((l) => l.group))], pick = (path, label, text) => btn({ path, label, text });
    const cards = x.kind === "summary" ? x.cards.map((c, i) => (c.hide ? `<li><button type="button" class="sh-line" data-back="${i}"><small>Left off</small><span>${esc(c.label)}: put it back</span></button></li>` : pick(`cards.${i}.now`, `${c.label}: battery`, c.now ? `${c.now} of 5 now${c.then ? `, ${c.then} of 5 when they moved in` : ""}` : "No battery"))).join("") : "";
    return `${x.kind === "summary" ? `<h3>My journey</h3><ul role="list">${pick("step", "You are here", JOURNEY[x.step])}</ul>` : ""}${groups.map((g) => `<h3>${esc(g)}</h3><ul role="list">${all.filter((l) => l.group === g).map(btn).join("")}${g === "How I am doing" ? cards : ""}</ul>`).join("")}`;
  };
  const covers = () => (x.covers.notes ? `Made from ${x.covers.notes} signed note${x.covers.notes === 1 ? "" : "s"}, ${ukDay(x.covers.from)} to ${ukDay(x.covers.to)}, and the plan and goals on file today.` : "No signed notes could be used yet. It is made from the plan and goals on file today.");
  const facts = () => [
    x.concern && `<div class="alert">There is a safeguarding concern on this file. Ask your manager before you hand this over.</div>`,
    lang && `<div class="alert warn">Translated by AI, not checked. Ask someone who reads ${esc(language)} to check it. The English page is kept with it.</div>`,
    `<p>${covers()}</p>`,
    made.sheet.leftOut.length > 0 && `<details><summary>${made.sheet.leftOut.length} line${made.sheet.leftOut.length === 1 ? " was" : "s were"} left off, because someone else could read this paper</summary><ul class="sh-left">${made.sheet.leftOut.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></details>`,
    x.kind === "summary" && `<p>${esc(x.stepBy ? "You picked the journey step." : `Journey step: ${made.sheet.stepWhy} Change it if it is wrong.`)}</p>`,
    x.steps?.some((s) => s.late) && `<p>A date for a next step has gone by, so it is left blank. Agree a new one.</p>`,
    !x.phone && !x.office && `<p>There is no phone number on file for you or the office. Tap "Need help?" to add one, or write it in.</p>`,
    x.goals?.length === 0 && `<p>There are no goals on file to show. You can write one in together.</p>`,
  ].filter(Boolean).join("");

  function draw() {
    const top = d.querySelector(".mt-body")?.scrollTop ?? 0, side = d.querySelector(".sh-side")?.scrollTop ?? 0, back = d.contains(document.activeElement) ? document.activeElement?.dataset : null;
    const view = drawn(lang, Math.min(3, Math.max(1.5, devicePixelRatio * (big ? 1.4 : 1))));
    d.classList.toggle("sh-big", big);
    d.innerHTML = `<div class="mt-top"><div class="grow"><b id="sh-t" tabindex="-1">${TITLES[x.kind]} for ${esc(first)}</b></div>
        <button type="button" class="btn ghost sm" id="sh-big" aria-pressed="${big}">${big ? "Fit the page" : "Bigger page"}</button><button type="button" class="icon-btn" id="sh-x" aria-label="Close">${icon("close")}</button></div>
      <div class="mt-body sh-body"><div class="sh-pages">${language ? `<div class="row wrap sh-lang" role="group" aria-label="Language"><button type="button" class="btn ghost sm" data-lang="" aria-pressed="${!lang}">English</button><button type="button" class="btn ghost sm" data-lang="1" aria-pressed="${lang}">${esc(language)}${tr ? "" : " (AI translation)"}</button></div>` : ""}
          ${view.cut.length ? `<div class="alert warn">Too long to fit, so it is cut short on the page: "${esc(view.cut[0])}"${view.cut.length > 1 ? ` and ${view.cut.length - 1} more` : ""}. ${lang ? "Shorten the English line." : "Tap it and make it shorter."}</div>` : ""}</div>
        <div class="sh-side"><section class="sh-facts" aria-label="About this sheet">${facts()}</section>
          <section aria-label="The words on the page"><h2>Change or take off a line</h2><p class="muted">Tap a line here or on the page.</p>${rows()}</section></div></div>
      <div class="mt-bar" role="group" aria-label="Save or print"><div class="mt-bar-in">
        ${rec ? `<a class="btn" href="${fileUrl(r, rec)}"${viewAttrs(rec.name)}>${icon("pdf", 18)} Open the PDF</a>` : `<button type="button" class="btn" id="sh-save">${icon("download", 18)} Save as PDF</button>`}
        <button type="button" class="btn ghost" id="sh-print">${icon("pdf", 18)} Print</button>${"speechSynthesis" in window ? `<button type="button" class="btn ghost" id="sh-read" aria-pressed="${reading}">${icon("play", 18)} ${reading ? "Stop reading" : "Read aloud"}</button>` : ""}
        <p class="muted sh-note" role="status">${rec ? `Saved to ${esc(first)}'s file as version ${rec.v}.` : `Not saved yet. Saving keeps version ${version} on ${esc(first)}'s file.`}</p></div></div>`;
    const host = d.querySelector(".sh-pages");
    view.pages.forEach((c, p) => {
      const wrap = Object.assign(document.createElement("div"), { className: "sh-page" });
      c.setAttribute("role", "img"); c.setAttribute("aria-label", `${TITLES[x.kind]}, page ${p + 1} of ${view.pages.length}. The same words are in the list.`);
      wrap.append(c);
      // The places to tap. The list has the same lines as real buttons, so these are kept away from the keyboard and screen readers.
      for (const a of view.areas.filter((y) => y.page === p)) { const b = Object.assign(document.createElement("button"), { type: "button", className: "sh-tap", tabIndex: -1 }); b.dataset.path = a.path; b.setAttribute("aria-hidden", "true"); b.style.cssText = `left:${(a.x / PAGE.w) * 100}%;top:${(a.y / PAGE.h) * 100}%;width:${(a.w / PAGE.w) * 100}%;height:${(a.h / PAGE.h) * 100}%`; wrap.append(b); }
      host.append(wrap);
    });
    d.querySelector(".mt-body").scrollTop = top; d.querySelector(".sh-side").scrollTop = side;
    const on = (s, f) => d.querySelector(s)?.addEventListener("click", f);
    on("#sh-x", close); on("#sh-big", () => { big = !big; draw(); d.querySelector("#sh-big").focus(); });
    on("#sh-save", (e) => busy(e.currentTarget, "Saving…", save)); on("#sh-print", (e) => busy(e.currentTarget, "Getting ready…", print));
    on("#sh-read", () => { reading = !reading; if (reading) speak([TITLES[x.kind], ...linesOf(x).filter((l) => l.text && !/phone|office/.test(l.path)).flatMap((l) => (l.path.endsWith(".line") ? [`${l.label}. ${l.text}`] : [l.path.endsWith(".due") ? `By ${ukDay(l.text)}` : l.text]))], { onEnd: () => { reading = false; if (d.open) draw(); } }); else stopSpeaking(); draw(); d.querySelector("#sh-read").focus(); });
    d.querySelectorAll("[data-path]").forEach((b) => (b.onclick = () => edit(b.dataset.path)));
    d.querySelectorAll("[data-back]").forEach((b) => (b.onclick = () => change(setLine(x, `cards.${b.dataset.back}.hide`, false))));
    d.querySelectorAll("[data-lang]").forEach((b) => (b.onclick = () => busy(b, "Translating…", async () => { if (b.dataset.lang) await translate(); lang = !!b.dataset.lang; })));
    if (back?.path) d.querySelector(`.sh-line[data-path="${CSS.escape(back.path)}"]`)?.focus({ preventScroll: true });
  }
  const busy = async (b, words, f) => { b.disabled = true; b.textContent = words; try { await f(); } catch (e) { toast(e.message); } if (d.open) draw(); };
  // Only the lines not translated yet are sent, so changing one line later sends one line.
  const translate = async () => { const need = missing(); if (!need.length) return; const got = await api("/api/sheet/lang", { id: r.id, lines: need }); tr = new Map([...(tr ?? []), ...need.map((l, i) => [l, got.lines[i]])]); };
  const close = async () => { if (edited && !rec && !(await ask({ title: "Close without saving?", text: "Your changes to this sheet will be lost.", ok: "Close", cancel: "Go back", danger: true }))) return; d.close(); };

  // One line: change the words, or take it off. Their own words are never changed, only taken off.
  function edit(path) {
    const goal = path.match(/^goals\.(\d+)\.(\w+)$/), line = linesOf(x).find((l) => l.path === path), card = path.match(/^cards\.(\d)\.now$/)?.[1];
    if (!line && path !== "step" && !card) return;
    const e = Object.assign(document.createElement("dialog"), { className: "chat-dialog sh-edit" }); e.setAttribute("aria-labelledby", "sh-e");
    const pick = (name, items, now) => `<div class="choices" role="radiogroup">${items.map(([v, l]) => `<label class="check"><input type="radio" name="${name}" value="${v}"${String(v) === String(now) ? " checked" : ""}> ${esc(l)}</label>`).join("")}</div>`;
    const level = [[0, "No battery"], [1, "1 bar"], [2, "2 bars"], [3, "3 bars"], [4, "4 bars"], [5, "5 bars: does this well on their own"]];
    const c = card && x.cards[card], fixed = line && !line.max, area = line?.text.length > 40 || line?.max > 60;
    e.innerHTML = `<div class="stack"><h2 id="sh-e">${esc(path === "step" ? "Where are they now?" : c ? `${c.label}: battery` : line.label)}</h2>
      ${path === "step" ? pick("step", JOURNEY.map((l, i) => [i, l]), x.step) : c ? `<fieldset><legend>Now</legend>${pick("now", level, c.now ?? 0)}</fieldset><fieldset><legend>When they moved in</legend>${pick("then", level, c.then ?? 0)}</fieldset>`
        : fixed ? `<p class="sh-own">“${esc(line.text)}”</p><p class="muted">These are ${esc(first)}'s own words, so they can't be changed here. You can take them off.</p>`
        : path.endsWith(".due") ? `<input type="date" id="sh-v" aria-labelledby="sh-e" value="${esc(line.text)}">` : area ? `<textarea id="sh-v" rows="3" maxlength="${line.max}" aria-labelledby="sh-e">${esc(line.text)}</textarea>` : `<input id="sh-v" maxlength="${line.max}" aria-labelledby="sh-e" value="${esc(line.text)}"${/^(?:phone|office)$/.test(path) ? ' inputmode="tel"' : ""}>`}
      <p class="alert" role="alert" hidden></p>
      <div class="row wrap">${fixed ? "" : `<button type="button" class="btn" data-do="ok">Keep</button>`}${line?.take || c ? `<button type="button" class="btn ghost" data-do="off">${goal?.[2] === "text" ? "Take this goal off" : c || /^cards/.test(path) ? "Take this card off" : "Take off"}</button>` : ""}<button type="button" class="btn ghost" data-do="no">Cancel</button></div></div>`;
    document.body.append(e);
    let warned = "";
    e.addEventListener("close", () => { e.remove(); d.querySelector(`.sh-line[data-path="${CSS.escape(path)}"]`)?.focus({ preventScroll: true }); });
    e.querySelector('[data-do="no"]').onclick = () => e.close();
    e.querySelector('[data-do="off"]')?.addEventListener("click", () => { change(takeOff(x, c ? `cards.${card}` : line.take)); e.close(); });
    const keep = () => {
      const val = (n) => Number(e.querySelector(`[name="${n}"]:checked`)?.value ?? 0);
      if (path === "step") { change({ ...setLine(x, "step", val("step")), stepBy: true }); return e.close(); }
      if (c) { const y = setLine(setLine(x, `cards.${card}.now`, val("now") || null), `cards.${card}.then`, val("now") && val("then") ? val("then") : null); change(!val("now") ? setLine(y, `cards.${card}.line`, NOT_YET) : [NOT_YET, OLD_NOT_YET].includes(c.line) ? setLine(y, `cards.${card}.line`, "We are working on this together.") : y); return e.close(); }
      const v = e.querySelector("#sh-v").value.replace(/\s+/g, " ").trim(), why = /\.(?:due|who)$|^(?:phone|office)$/.test(path) || v === warned ? "" : off(v, who), p = e.querySelector(".alert");
      if (why) { p.hidden = false; p.textContent = why === "others" ? "This may be about someone else. Take their name out. If it is safe for others to read, press Keep again." : "This can't go on the paper, because someone else may read it. Use other words, or take it off."; if (why === "others") warned = v; return; }
      if (!v && line.take) change(takeOff(x, line.take)); else change(setLine(x, path, v));
      e.close();
    };
    e.querySelector('[data-do="ok"]')?.addEventListener("click", keep);
    e.querySelector("input#sh-v")?.addEventListener("keydown", (k) => k.key === "Enter" && (k.preventDefault(), keep()));
    e.showModal(); (e.querySelector("#sh-v") ?? e.querySelector("input:checked") ?? e.querySelector("button")).focus();
  }

  // The pages as handed over: the translated page first (when there is one), then the English.
  const pages = async () => {
    if (tr) await translate();
    return Promise.all([...(tr ? drawn(true, 2.5).pages : []), ...drawn(false, 2.5).pages].map(async (c) => ({ w: c.width, h: c.height, url: c.toDataURL("image/jpeg", 0.9) })));
  };
  const bytes = (url) => Uint8Array.from(atob(url.split(",")[1]), (c) => c.charCodeAt(0));
  async function save() {
    const list = await pages(), pdf = picturePdf(list.map((p) => ({ ...p, jpg: bytes(p.url) })), `${TITLES[x.kind]} - ${x.name}`);
    const data = await new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result.split(",")[1]); f.onerror = () => no(new Error("The PDF could not be made. Try again.")); f.readAsDataURL(new Blob([pdf])); });
    rec = await api("/api/sheet/save", { id: r.id, sheet: x, lang: !!tr, data });
    edited = false; version = rec.v + 1; onSaved(rec); toast(`Saved to ${first}'s file`);
    return list;
  }
  // Printing keeps a copy first, so what is handed over is always on file.
  async function print() {
    const list = rec ? await pages() : await save();
    logExport(r, `${TITLES[x.kind]} sheet, version ${rec.v}, printed`, "pdf");
    printDoc(rec.name.replace(/\.pdf$/, ""), `<div class="sh-print">${list.map((p) => `<img src="${p.url}" alt="">`).join("")}</div>`, `Printing ${TITLES[x.kind]}`);
  }
  d.addEventListener("cancel", (e) => { e.preventDefault(); close(); });
  d.addEventListener("close", () => { stopSpeaking(); d.remove(); });
  d.showModal(); draw(); d.querySelector("#sh-t").focus();
  return d;
}
