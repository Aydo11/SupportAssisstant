import { exportBlocks, htmlToBlocks } from "./pdfwrite.js";
import { wordingCard, wireWording } from "./wordingview.js";
// Analyse support log: upload an RMS support-log CSV, see coverage, late and batch writing, missing follow-up,
// copied text, risk and goal coverage and the support type mix. h: helpers from app.js.
const SEV = { Critical: "RED", High: "AMBER", Medium: "soft" };
const CSS = `
.log svg{width:100%;height:auto;display:block}.log svg text{font:11px var(--font);fill:var(--muted)}
.log .find{border-left:4px solid var(--line-strong);padding:4px 0 4px 12px;break-inside:avoid}.log .find.Critical{border-left-color:var(--red)}.log .find.High{border-left-color:var(--amber)}
.log .two{display:grid;grid-template-columns:1fr 1fr;gap:16px}@media (max-width:760px){.log .two{grid-template-columns:1fr}}
@media print{.shell,body.panel-open .shell,body.no-side .shell{display:block!important}.log .card{break-inside:auto}}`;
let last = null; // shortcut: the analysis lives only in this page's memory; nothing is saved, by design until the DPIA is approved.

// RMS exports are Windows-1252; read UTF-8 when the bytes are valid UTF-8, otherwise Windows-1252.
export function decodeCsv(bytes) {
  try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { return Array.from(new Uint8Array(bytes), (b) => CP1252[b - 0x80] ?? String.fromCharCode(b)).join(""); }
}
// Bytes 0x80-0x9F in Windows-1252 (Node's TextDecoder treats them as Latin-1, so map them here; unused bytes stay as they are).
const CP1252 = [..."€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008DŽ\u008F\u0090‘’“”•–—˜™š›œ\u009DžŸ"];

const dm = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

// Vertical bars: items [{ label, value, color, title }].
function columns(items, { height = 120, note = "" } = {}) {
  const max = Math.max(1, ...items.map((x) => x.value)), w = 100 / Math.max(1, items.length), H = height;
  return `<svg class="rpt-cols" viewBox="0 -16 600 ${H + 46}" role="img" aria-label="${note}">${items.map((x, i) => {
    const bh = x.value ? (x.value / max) * H : 3, x0 = i * w * 6 + 3;
    return `<g><title>${x.title ?? `${x.label}: ${x.value}`}</title><rect x="${x0}" y="${H - bh}" width="${w * 6 - 6}" height="${bh}" rx="3" style="fill:${x.value ? x.color ?? "var(--brand)" : "var(--red)"}"/>
      ${x.value ? `<text x="${x0 + (w * 6 - 6) / 2}" y="${H - bh - 4}" text-anchor="middle">${x.value}</text>` : ""}<text x="${x0 + (w * 6 - 6) / 2}" y="${H + 16}" text-anchor="middle">${x.label}</text></g>`;
  }).join("")}</svg>`;
}
// Horizontal bars with a label column; narrow viewBox so text stays readable in half-width cards.
function rows(items, { unit = "", mark } = {}) {
  const max = Math.max(1, mark ?? 0, ...items.map((x) => x.value)), H = items.length * 26 + 6;
  return `<svg class="rpt-rows" viewBox="0 0 360 ${H}" role="img">${items.map((x, i) => `<g><title>${x.title ?? ""}</title><text x="0" y="${i * 26 + 18}">${x.label}</text>
    <rect x="140" y="${i * 26 + 5}" width="${Math.max(2, (x.value / max) * 170)}" height="18" rx="3" style="fill:${x.color ?? "var(--brand)"}"/><text x="${146 + (x.value / max) * 170}" y="${i * 26 + 18}">${x.value}${unit}</text></g>`).join("")}
    ${mark ? `<line x1="${140 + (mark / max) * 170}" x2="${140 + (mark / max) * 170}" y1="0" y2="${H}" style="stroke:var(--red)" stroke-dasharray="3 3"/>` : ""}</svg>`;
}

export async function supportLog(h) {
  const { app, api, residents, esc, nice, fail, busy } = h;
  if (!document.getElementById("log-css")) document.head.insertAdjacentHTML("beforeend", `<style id="log-css">${CSS}</style>`);
  const pill = (cls, t) => `<span class="pill ${cls}">${esc(t)}</span>`;
  const dpia = `<div class="alert"><b>Made-up logs only.</b> Do not upload a real resident's support log until the data protection check (DPIA) is approved. The file is checked in memory and is not saved or sent to the AI.</div>`;
  const form = `<form class="card no-print" id="log-form"><h2>Upload an RMS support log (CSV)</h2>
    <div class="muted">Columns: Support Date, Support Type, Mode, Duration, Follow-Up Date, Attachments, Created By, Created On, Full Details. Pick the resident so their risk assessment risks and support plan goals can be checked.</div>
    <label>Resident<select name="id" required>${residents.map((r) => `<option value="${r.id}"${(last?.id ?? h.id) === r.id ? " selected" : ""}>${esc(r.name)}</option>`).join("")}</select></label>
    <label>Support log CSV<input type="file" name="file" accept=".csv,text/csv" required></label>
    <div class="row"><button class="btn">Analyse</button></div></form>`;
  const render = () => {
    const a = last?.a;
    app.innerHTML = `<div class="log rpt"><div class="rpt-head"><div><p class="rpt-k no-print"><a href="#/audits">Audits</a> · checked in memory, not saved</p><h1>Analyse support log</h1></div>
    ${a ? `<div class="rpt-acts no-print"><button class="btn" id="pdf">Download PDF</button><button class="btn ghost" id="csv">Download CSV</button></div>` : ""}</div>${dpia}${form}${a ? report(a, last.file) : ""}${a?.wording ? wordingCard(a.wording, { title: "Note wording: the Full Details text" }) : ""}</div>`;
    if (a?.wording) wireWording(app, a.wording);
    const f = app.querySelector("#log-form");
    f.onsubmit = async (e) => {
      e.preventDefault();
      const file = f.file.files[0], id = f.id.value;
      if (file.size > 4e6) return fail(new Error("That file is over 4 MB."));
      const csv = decodeCsv(await file.arrayBuffer());
      busy("Checking the support log", "Coverage, late writing, copied text and risks");
      try { last = { id, file: file.name, a: await api("/api/supportlog", { id, csv }) }; } catch (err) { render(); return fail(err); }
      render();
    };
    const pdf = app.querySelector("#pdf");
    const out = (format) => { const c = app.cloneNode(true); c.querySelectorAll(".wd").forEach((x) => x.remove()); exportBlocks(format, `${a.resident} - Support log analysis - ${a.from} to ${a.to}`, htmlToBlocks(c), "Prototype: fictional data"); };
    if (pdf) { pdf.onclick = () => out("pdf"); app.querySelector("#csv").onclick = () => out("csv"); }
  };

  const report = (a, file) => {
    const cov = a.weeks.map((w) => ({ label: dm(w.from), value: w.count, title: `Week of ${dm(w.from)}: ${w.count} rows, ${w.support} support, ${w.faceToFace} in person` }));
    const lateBuckets = [["Before session", (n) => n < 0], ["Same day", (n) => n === 0], ["1 day", (n) => n === 1], ["2–6 days", (n) => n >= 2 && n <= 6], ["7–13 days", (n) => n >= 7 && n <= 13], ["14+ days", (n) => n >= 14]];
    const counts = lateBuckets.map(([, f]) => a.delays.filter(f).length);
    const copied = a.findings.filter((f) => f.code === "copied" || f.code === "oneLiner");
    const covTable = (list, what) => `<table class="tbl"><tr><th>${what}</th><th>Keywords</th><th>Rows</th><th>Last mentioned</th><th></th></tr>${list.map((k) => `<tr><td>${esc(k.name)}${k.score != null ? ` <span class="muted">(${k.score})</span>` : ""}</td><td class="muted">${esc(k.words.join(", ") || "none")}</td><td>${k.notes}</td><td>${k.last ? esc(nice(k.last)) : "–"}</td><td>${k.covered ? pill("GREEN", "Covered") : pill("RED", "Missing")}</td></tr>`).join("") || `<tr><td colspan="5" class="muted">None on file.</td></tr>`}</table>`;
    return `
    <div class="card"><div class="label">${esc(file)} · ${esc(a.resident)}</div><h2>${a.rows} rows from ${esc(nice(a.from))} to ${esc(nice(a.to))}</h2>
      <div class="row">${["Critical", "High", "Medium"].map((s) => pill(SEV[s], `${a.counts[s]} ${s}`)).join("")}<span class="muted">Written by ${esc(a.writers.join(", ") || "nobody named")}</span></div>
      ${a.skipped.length ? `<div class="muted">Rows skipped (no readable support date): ${a.skipped.join(", ")}.</div>` : ""}</div>

    <div class="card"><h2>Coverage</h2><div class="muted">Rows each week. A red stub is a week with nothing recorded.</div>${columns(cov, { note: "Rows each week" })}
      <div class="label">Weeks with no support delivered</div>${a.gaps.map((g) => `<div>${esc(nice(g.from))} to ${esc(nice(g.to))} (${g.weeks} week${g.weeks > 1 ? "s" : ""})</div>`).join("") || `<div class="muted">None.</div>`}</div>

    <div class="two"><div class="card"><h2>Late writing</h2><div class="muted">Created On against Support Date.</div>${rows(lateBuckets.map(([l], i) => ({ label: l, value: counts[i], color: i === 0 || i >= 5 ? "var(--red)" : i >= 3 ? "var(--amber)" : "var(--green)" })))}
        ${a.late.length ? `<table class="tbl"><tr><th>Support date</th><th>Written</th><th>Days late</th><th>By</th></tr>${a.late.map((n) => `<tr><td>${esc(nice(n.date))}</td><td>${esc(nice(n.created))}</td><td><b>${n.daysLate}</b></td><td>${esc(n.worker || "–")}</td></tr>`).join("")}</table>` : ""}</div>
      <div class="card"><h2>Batch writing</h2><div class="muted">Days when 3 or more rows were written.</div>
        ${a.batches.length ? rows(a.batches.map((b) => ({ label: nice(b.day), value: b.count, color: "var(--amber)", title: `Sessions: ${b.sessions.join(", ")}` })), { unit: " rows" }) + a.batches.map((b) => `<div class="muted">${esc(nice(b.day))}: sessions on ${b.sessions.map((d) => esc(dm(d))).join(", ")}</div>`).join("") : `<div class="muted">None.</div>`}</div></div>

    <div class="two"><div class="card"><h2>Follow-up and proof</h2>${rows([{ label: "Follow-up or attachment", value: a.rows - a.bare, color: "var(--green)" }, { label: "Neither", value: a.bare, color: "var(--red)" }])}
        <div class="muted">${a.bare} of ${a.rows} rows have no follow-up date and no attachment.</div></div>
      <div class="card"><h2>Support type mix</h2>${rows(a.mix.map((m) => ({ label: m.kind, value: m.count, title: m.types.join(", ") })))}
        <div class="muted">${a.mix.map((m) => `${m.kind}: ${m.types.map(esc).join(", ") || "none"}`).join(" · ")}</div></div></div>

    <div class="card"><h2>Copied text</h2><div class="muted">Rows where 85% or more of the 5-word phrases match an earlier row, or the same short line repeats.</div>
      ${copied.map((f) => `<div class="find ${f.severity}"><b>${esc(f.title)}</b><div>${esc(f.detail)}</div>${f.quote ? `<div class="muted">“${esc(f.quote)}”</div>` : ""}</div>`).join("") || `<div class="muted">None found.</div>`}</div>

    <div class="card"><h2>Risks and goals</h2><div class="alert">Keyword-based: a risk counts as covered if a row mentions its first word; a goal if a row mentions one of its words. A mention is not proof that the risk was worked on. Read the rows before relying on this.</div>
      <div class="label">Risk assessment risks</div>${covTable(a.risks, "Risk")}<div class="label">Support plan goals</div>${covTable(a.goals, "Goal")}</div>

    <div class="card"><h2>Findings by date</h2>${a.findings.map((f) => `<div class="find ${f.severity}"><div class="row between"><b>${f.date ? `${esc(nice(f.date))} · ` : ""}${esc(f.title)}</b>${pill(SEV[f.severity], f.severity)}</div>
      <div>${esc(f.detail)}</div>${f.quote ? `<div class="muted">“${esc(f.quote)}”</div>` : ""}${f.source ? `<div class="muted">Source: ${esc(f.source.replace(/^Note for/, "Row for"))}</div>` : ""}</div>`).join("") || `<div class="muted">No findings. Nothing to fix.</div>`}
      <div class="muted">Fixes are LATE ENTRIES in RMS, dated the day they are written, with the author and the reason. Never edit, delete or backdate a record.</div></div>`;
  };
  render();
}
