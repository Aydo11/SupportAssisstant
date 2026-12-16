// A tenant's first Pathway visit builds on their last imported RMS note: the worker or a manager confirms its next steps.
// The note is never changed: confirmed steps are stored beside it (POST /api/rms-steps) and server.js gives them to the note as its nextSteps,
// so openItems (Get ready's "Last time's steps") and the PREPARE context use them. Unconfirmed suggestions stay on this screen.
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const nice = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

// ---------- Pre-fill (no AI): sentences in the note that look like next steps ----------
const MONTH = "(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*", DAY = "(?:mon|tues|wednes|thurs|fri|satur|sun)day";
const DATE = `(?:\\d{1,2}[/.-]\\d{1,2}(?:[/.-]\\d{2,4})?|\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTH}|${DAY}|tomorrow|next week)`;
const LEAD = /^(?:next steps?|plan|agreed|action)\b\s*[:\-–]?\s*/i;
const LOOKS = [LEAD, /^(?:will|to)\s/i, new RegExp(`^${DATE}\\b`, "i"), /\b(?:[A-Z][a-z]+|I|we|she|he|they) (?:will|is going to|agreed to)\b/, new RegExp(`\\bby\\s+${DATE}\\b`, "i")];
const same = (a, b) => a.toLowerCase().replace(/[.\s]+$/, "") === b.toLowerCase().replace(/[.\s]+$/, "");
const PRONOUN = new Set(["We", "She", "He", "They", "It", "This", "That"]);
// A dd/mm/yyyy date after the note's own date is taken as "by when"; any other date is left for the worker.
export const dueOf = (s, after) => { const m = s.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})\b/); if (!m) return "";
  const iso = `${m[3].length === 2 ? `20${m[3]}` : m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return !isNaN(Date.parse(iso)) && iso > String(after ?? "") ? iso : ""; };
export function prefillSteps(text, noteDate = "") {
  const seen = new Set();
  return String(text ?? "").split(/\n+|(?<=[.!?])\s+/).map((s) => s.trim().replace(/^[-•*]\s*/, "")).filter((s) => s.length >= 6 && LOOKS.some((re) => re.test(s)))
    .map((s) => { const t = s.replace(LEAD, "").replace(/[.\s]+$/, "").replace(/^./, (c) => c.toUpperCase()), who = t.match(/^([A-Z][a-z]+) (?:will|is going to|agreed to)\b/)?.[1];
      return { text: t, who: who && !PRONOUN.has(who) ? who : "", due: dueOf(t, noteDate) }; })
    .filter((x) => x.text && !seen.has(x.text.toLowerCase()) && seen.add(x.text.toLowerCase()));
}

// The card shows for the latest note when it is an imported RMS note: once a Pathway note is written, that note's steps lead instead.
export const rmsNoteFor = (r) => { const last = [...(r.notes ?? [])].sort((a, b) => String(a.date).localeCompare(String(b.date))).at(-1); return last?.readOnly && last.source ? last : null; };

const stepRow = (x, i) => `<li class="rms-step"><div class="rms-what"><label for="rms-t${i}">What</label><input id="rms-t${i}" data-k="text" value="${esc(x.text)}" maxlength="300"></div>
  <div><label for="rms-w${i}">Who</label><input id="rms-w${i}" data-k="who" value="${esc(x.who)}" maxlength="80"></div>
  <div><label for="rms-d${i}">By when <span class="muted">(optional)</span></label><input id="rms-d${i}" type="date" data-k="due" value="${esc(x.due)}"></div>
  <button type="button" class="btn ghost sm" data-rm="${i}" aria-label="Remove step ${i + 1}">Remove</button></li>`;

// el: an empty element on the profile. canEdit: a worker or manager who may write on this file. dpia: Settings' DPIA sign-off.
export function rmsStepsCard(el, r, { api, toast, canEdit, dpia, onSaved }) {
  const n = rmsNoteFor(r);
  if (!n) return (el.innerHTML = "");
  const head = `<h2 id="rms-h">Last RMS note, ${esc(nice(n.date))}: ${n.stepsConfirmed ? "next steps" : "confirm the next steps"}</h2>`;
  const noteBox = (open) => `<details class="rms-note"${open ? " open" : ""}><summary>Read the note</summary><div class="rms-text" tabindex="0" aria-label="The RMS note, word for word">${esc(n.text)}</div>
    <div class="muted">Written in RoomMatch by ${esc(n.worker || "unknown")}. Kept exactly as it was.</div></details>`;
  const done = () => {
    el.innerHTML = `<section class="card rms-steps" aria-labelledby="rms-h">${head}
      <p class="rms-done"><b>Steps confirmed by ${esc(n.stepsConfirmed.by)}, ${esc(nice(n.stepsConfirmed.at))}</b></p>
      <ul class="rpo-list">${n.nextSteps.map((x) => `<li>${esc(x.text)}${x.who ? `, ${esc(x.who)}` : ""}${x.due ? ` <span class="muted">(by ${esc(nice(x.due))})</span>` : ""}</li>`).join("")}</ul>
      <p class="muted">Get ready uses these as last time's steps.</p>${noteBox(false)}
      ${canEdit ? `<div class="actions"><button type="button" class="btn ghost" id="rms-change">Change</button></div>` : ""}</section>`;
    el.querySelector("#rms-change")?.addEventListener("click", () => edit(n.nextSteps.map((x) => ({ ...x }))));
  };
  const edit = (steps) => {
    const picks = prefillSteps(n.text, n.date).map((x) => ({ ...x, from: "note" }));
    const draw = (focus) => {
      const ticked = new Set(steps.map((x) => x.text));
      el.innerHTML = `<section class="card rms-steps" aria-labelledby="rms-h">${head}
        <p>${esc(r.name.split(" ")[0])}'s first visit in Pathway starts from these. The note itself is never changed. Only steps you confirm are used.</p>${noteBox(true)}
        ${picks.length ? `<fieldset class="rms-picks"><legend>Sentences in the note that look like next steps. Tick the ones that are right.</legend>
          ${picks.map((x, i) => `<label class="check"><input type="checkbox" data-pick="${i}"${ticked.has(x.text) ? " checked" : ""}><span>${esc(x.text)}${x.from === "ai" ? ` <span class="muted">(picked by AI)</span>` : ""}</span></label>`).join("")}</fieldset>`
          : `<p class="muted">Nothing in the note looks like a next step. Type them below.</p>`}
        <h3>Next steps</h3>${steps.length ? `<ol class="rms-list">${steps.map(stepRow).join("")}</ol>` : `<p class="muted">None yet.</p>`}
        <div class="actions"><button type="button" class="btn ghost" id="rms-add">Add a step</button>${dpia ? `<button type="button" class="btn ghost" id="rms-ai">Suggest steps from this note</button>` : ""}</div>
        ${dpia ? "" : `<p class="muted">The AI is off for imported notes until the data protection check (DPIA) is signed off, so type the steps or tick them above.</p>`}
        <div class="alert" role="alert" id="rms-err" hidden></div>
        <div class="actions"><button type="button" class="btn" id="rms-save">Confirm these steps</button>${n.stepsConfirmed ? `<button type="button" class="btn ghost" id="rms-cancel">Cancel</button>` : ""}</div></section>`;
      const err = (m) => { const a = el.querySelector("#rms-err"); a.textContent = m; a.hidden = !m; };
      const read = () => el.querySelectorAll(".rms-step").forEach((row, i) => row.querySelectorAll("[data-k]").forEach((f) => (steps[i][f.dataset.k] = f.value.trim())));
      el.querySelectorAll("[data-pick]").forEach((b) => b.addEventListener("change", () => {
        read(); const x = picks[b.dataset.pick];
        if (b.checked) steps.push({ text: x.text, who: x.who, due: x.due }); else steps.splice(steps.findIndex((s) => s.text === x.text), 1);
        draw(`[data-pick="${b.dataset.pick}"]`);
      }));
      el.querySelectorAll("[data-rm]").forEach((b) => b.addEventListener("click", () => { read(); steps.splice(+b.dataset.rm, 1); draw("#rms-add"); }));
      el.querySelector("#rms-add").onclick = () => { read(); steps.push({ text: "", who: "", due: "" }); draw(`#rms-t${steps.length - 1}`); };
      el.querySelector("#rms-cancel")?.addEventListener("click", done);
      el.querySelector("#rms-ai")?.addEventListener("click", async (e) => {
        read(); e.target.disabled = true; e.target.textContent = "Reading the note…";
        try {
          const got = (await api("/api/rms-steps/suggest", { id: r.id, noteId: n.id })).steps.filter((x) => !picks.some((p) => same(p.text, x.text)));
          picks.push(...got.map((x) => ({ ...x, from: "ai" })));
          toast(got.length ? `${got.length} suggested. Tick the ones that are right.` : "The AI found no other next steps in this note.");
          draw(got.length ? `[data-pick="${picks.length - got.length}"]` : "#rms-add");
        } catch (x) { e.target.disabled = false; e.target.textContent = "Suggest steps from this note"; err(x.message); }
      });
      el.querySelector("#rms-save").onclick = async (e) => {
        read(); err("");
        const keep = steps.filter((x) => x.text);
        if (!keep.length) return err("Add at least one next step, or tick one above.");
        e.target.disabled = true;
        try { await api("/api/rms-steps", { id: r.id, noteId: n.id, steps: keep }); toast("Next steps confirmed"); onSaved(); }
        catch (x) { e.target.disabled = false; err(x.message); }
      };
      if (focus) el.querySelector(focus)?.focus();
    };
    draw();
  };
  if (n.stepsConfirmed) done();
  else if (canEdit) edit([]);
  else el.innerHTML = `<section class="card rms-steps" aria-labelledby="rms-h">${head}<p class="muted">Not confirmed yet. The key worker or a manager confirms them.</p>${noteBox(false)}</section>`;
}
