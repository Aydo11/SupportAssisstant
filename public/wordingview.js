// Note wording check on the page: the Wording tab, the audit page, the worker page and the support log all show this card.
// The checks themselves are in wording.js (plain code, no AI). Signed notes are never changed: fixes are LATE ENTRIES.
import { wordingReport, wordingPdf, pointsLine, SHAPE, LATE_LINE, initialsOf } from "./wording.js";
import { exportBlocks } from "./pdfwrite.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const dm = (d) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : "");
const todayLong = () => new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const notesOf = (r) => (r.notes ?? []).map((n) => ({ ...n, minutes: n.minutes ?? n.duration }));

// One resident's notes, checked against everyone else's for copied sentences.
export const residentWording = (r, all) => wordingReport(notesOf(r), { name: r.name, pronouns: r.pronouns,
  others: all.filter((x) => x.id !== r.id).map((x) => ({ name: x.name, notes: x.notes ?? [] })) });
// Every note one worker wrote, across all their residents.
export function workerWording(worker, all) {
  const mine = all.flatMap((r) => notesOf(r).filter((n) => n.worker === worker).map((n) => ({ ...n, resident: r.name, rid: r.id, pronouns: r.pronouns })));
  const rep = wordingReport(mine, { others: all.map((r) => ({ name: r.name, notes: (r.notes ?? []).filter((n) => n.worker !== worker) })) });
  return { ...rep, name: worker, first: "the resident" }; // each note's own problems still name its resident
}

// opts: { title, worker, pdfName, rid (for LATE ENTRY links), anonymise }
export function wordingCard(rep, opts = {}) {
  if (!rep.count) return `<div class="card wd"><h2>${esc(opts.title ?? "Note wording")}</h2><div class="muted">No session notes to check yet.</div></div>`;
  const f = opts.anonymise ? initialsOf(rep.name) : rep.first, link = (c) => (c.id && (opts.rid || c.rid) ? `#/visit/${opts.rid || c.rid}/${c.id}#amend` : "");
  const strike = (m) => `<s class="fl-wrong">${esc(m.wrong)}</s>`;
  return `<div class="card wd banner ${rep.rag}"><div class="row between wrap"><h2>${esc(opts.title ?? "Note wording")}</h2><button type="button" class="btn ghost no-print" data-wd-pdf>Download PDF</button><button type="button" class="btn ghost no-print" data-wd-csv>Download CSV</button></div>
    <div class="wd-sum"><b>Average wording score: <span class="pill ${rep.rag}">${rep.avg}/7 ${rep.rag}</span></b> · Writing mistakes found: <b>${rep.mistakesTotal}</b> · ${rep.count} notes (${esc(dm(rep.from))} to ${esc(dm(rep.to))})</div>
    <details class="muted"><summary>The 7 points</summary>${esc(pointsLine(f))}</details>
    <div class="muted">${esc(LATE_LINE)}</div>
    <h3>Top 3 things to work on</h3><div class="scroll"><table class="tbl"><tr><th>Problem</th><th>Notes</th><th>How to fix it</th></tr>
      ${rep.top3.map((t) => `<tr><td><b>${esc(t.problem)}</b></td><td>${t.notes} of ${rep.count}</td><td>${esc(t.fix)}</td></tr>`).join("") || `<tr><td colspan="3" class="muted">Nothing to fix.</td></tr>`}</table></div>
    <h3>Writing mistakes and wrong words</h3>${rep.mistakes.length ? `<div class="scroll"><table class="tbl wd-mis"><tr><th>Note(s)</th><th>Where</th><th>Wrong</th><th>Use instead</th><th>Why</th></tr>
      ${rep.mistakes.map((m) => `<tr><td>${esc(m.dates.slice(0, 4).join(", "))}${m.dates.length > 4 ? ` +${m.dates.length - 4}` : ""}</td><td class="muted">${esc(opts.anonymise && m.rule !== "long" ? "" : m.where)}</td><td>${strike(m)}</td><td><b class="fl-use">${esc(m.use)}</b></td><td class="muted">${esc(m.why)}</td></tr>`).join("")}</table></div>` : `<div class="muted">None found.</div>`}
    <h3>Note by note</h3><div class="scroll"><table class="tbl"><tr><th>Note</th><th>Words / time</th><th>Score</th><th>What to fix and how</th></tr>
      ${rep.notes.map((c) => `<tr><td><b>${esc(dm(c.date))}</b>${c.resident && c.resident !== rep.name ? `<div class="muted">${esc(opts.anonymise ? initialsOf(c.resident) : c.resident)}</div>` : ""}</td><td>${c.words} / ${esc(c.length)}</td><td><span class="pill ${c.rag}">${c.score}/7</span></td>
        <td>${c.problems.length || c.mistakes.length ? `<ul class="wd-list">${c.problems.map((p) => `<li><b>${esc(p.label)}:</b> ${esc(p.fix)}</li>`).join("")}${c.mistakes.length ? `<li><b>${c.mistakes.length} writing mistake${c.mistakes.length > 1 ? "s" : ""}:</b> see the table above.</li>` : ""}</ul>${link(c) && !opts.anonymise ? `<a class="no-print" href="${link(c)}">Add a LATE ENTRY</a>` : ""}` : `<span class="muted">Nothing to fix.</span>`}</td></tr>`).join("")}</table></div>
    ${rep.beforeAfter.length && !opts.anonymise ? `<h3>Before and after (from these notes)</h3><div class="muted">Words in [brackets] are for you to fill in with what really happened. Never add anything that did not happen.</div>
      <div class="scroll"><table class="tbl"><tr><th>Note</th><th>As written</th><th>Better</th></tr>${rep.beforeAfter.map((b) => `<tr><td><b>${esc(dm(b.date))}</b></td><td>${esc(b.before)}</td><td>${esc(b.after)}</td></tr>`).join("")}</table></div>` : ""}
    <h3>Use this shape for every note</h3><ul class="wd-list">${SHAPE(f).map(([k, v]) => `<li><b>${esc(k)}:</b> ${esc(v)}</li>`).join("")}</ul>
    <div class="muted">Checked in code, no AI. Wording only: this does not re-score the support audit.</div></div>`;
}

// The card's PDF button: a real PDF laid out like the sample.
export function wireWording(root, rep, opts = {}) {
  const b = root.querySelector("[data-wd-pdf]");
  if (!b) return;
  const out = (format) => { const { title, blocks } = wordingPdf(rep, { worker: opts.worker ?? "", today: todayLong(), anonymise: !!opts.anonymise }); exportBlocks(format, opts.pdfName ?? title, blocks, "Prototype: fictional data - CONFIDENTIAL - STAFF"); };
  b.onclick = () => out("pdf");
  root.querySelector("[data-wd-csv]").onclick = () => out("csv");
}
