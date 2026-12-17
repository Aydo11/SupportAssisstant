import { downloadPdf, downloadCsv, htmlToBlocks, makePdf } from "./pdfwrite.js";
import { residentWording, wordingCard, wireWording } from "./wordingview.js";
import { workerLabel } from "./staff.js";
// Support Audit page (whole file, printable). h: helpers from app.js { app, api, load, find, esc, nice, back, busy, fail }.
const AREAS = { riskAssessed: "Risk assessed", personCentred: "Person-centred", supportDelivered: "Support delivered", outcomeBased: "Outcome-based", honestRecords: "Honest records" };
const FLAGS = { VAGUE_NOTES: "Vague notes", NO_OUTCOMES: "No outcomes", COPY_PASTE: "Copy-paste", RISK_NOT_IN_ASSESSMENT: "Risk not in assessment", MISSED_DISCLOSURE: "Missed disclosure", RISK_SCORE_MISMATCH: "Risk score mismatch", RECORDS_CONFLICT: "Records conflict" };
const SEV = { Critical: "RED", High: "AMBER", Medium: "soft" };
const DOC = { OK: "GREEN", Issues: "AMBER", Unreliable: "RED", Missing: "RED", Copied: "RED", "Not done": "RED", Gap: "AMBER" };
const STATUS = { Linked: "GREEN", Partly: "AMBER", GAP: "RED" };
const RATING = { MAJOR: "RED", HIGH: "AMBER", MEDIUM: "soft", OK: "GREEN" };
const DAY = 864e5;
const SEV_ORDER = { Critical: 0, High: 1, Medium: 2 };
const ORDER = { RED: 0, AMBER: 1, GREEN: 2 }; // the Audits list's order: not audited first, then RED, AMBER, GREEN

// Why an audit is RED or AMBER, in one line for the Audits list. GREEN needs no reason.
export function auditReason(a) {
  if (!a || a.rag === "GREEN") return "";
  const low = (t) => t.charAt(0).toLowerCase() + t.slice(1), red = [a.autoRed].flat().filter(Boolean);
  if (a.rag === "RED" && red.length) return `Auto RED: ${low(red[0])}${red.length > 1 ? ` (and ${red.length - 1} more)` : ""}`;
  const top = [...(a.findings ?? [])].filter((f) => f.severity !== "Medium").sort((x, y) => SEV_ORDER[x.severity] - SEV_ORDER[y.severity])[0];
  const [k, v] = Object.entries(a.scores ?? {}).map(([k, v]) => [k, typeof v === "number" ? v : v?.score ?? 0]).sort((x, y) => x[1] - y[1])[0] ?? [];
  const why = top ? `${top.severity}: ${low(top.title)}` : k ? `lowest area ${AREAS[k]} ${v}/4` : "";
  return a.rag === "RED" ? `Score under 10${why ? `; ${why}` : ""}` : why ? `Top reason: ${why}` : "";
}

const CSS = `
.audit .sev{display:flex;flex-direction:column;gap:10px}
.audit .finding{border-left:4px solid var(--line-strong);padding:4px 0 4px 12px;break-inside:avoid}
.audit .finding.Critical{border-left-color:var(--red)}.audit .finding.High{border-left-color:var(--amber)}
.audit .quote{font-style:italic;color:var(--ink)}
.audit .bars{display:grid;grid-template-columns:repeat(12,1fr);gap:6px;align-items:stretch;height:110px}
.audit .bar{display:flex;flex-direction:column-reverse;height:100%;gap:2px}
.audit .bar i{display:block;border-radius:3px}.audit .bar .f{background:var(--green)}.audit .bar .o{background:var(--c-sky)}.audit .bar .m{background:var(--red);height:4px}
.audit .bar-lab{display:grid;grid-template-columns:repeat(12,1fr);gap:6px;font-size:13px;color:var(--muted);text-align:center}
.audit .key i{display:inline-block;width:10px;height:10px;border-radius:2px;margin:0 4px 0 10px;vertical-align:-1px}
.audit .track{position:relative;height:10px;border-radius:5px;background:var(--soft);margin:22px 0 6px}
.audit .track .claim{position:absolute;top:0;bottom:0;background:var(--c-sky-soft);border:1px solid var(--c-sky);border-radius:5px}
.audit .track .mark{position:absolute;top:-18px;transform:translateX(-50%);font-size:13px;white-space:nowrap;color:var(--ink)}
.audit .track .mark::after{content:"";position:absolute;left:50%;top:16px;width:2px;height:14px;background:var(--ink)}
.audit .track .mark.low{top:14px}.audit .track .mark.low::after{top:-6px}
.audit .track{margin-bottom:22px}
.audit .two{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.audit .box{border:1px solid var(--line);border-radius:10px;padding:12px}
.audit .rules li{margin:4px 0}
.audit .sign div:not(.label){border-bottom:1px solid var(--line-strong);padding:18px 0 4px}
@media (max-width:700px){.audit .two{grid-template-columns:1fr}}
@media print{.shell,body.panel-open .shell,body.no-side .shell{display:block!important}.audit .card{break-inside:auto}.audit .tbl tr,.audit .check,.audit .box{break-inside:avoid}.audit h2{break-after:avoid}.audit .two{grid-template-columns:1fr 1fr}.audit .tbl{font-size:11px}.audit .tbl th,.audit .tbl td{padding:5px}}`;

export async function audit(id, h) {
  const { app, api, load, find, esc, nice, back, busy, fail } = h;
  if (!document.getElementById("audit-css")) document.head.insertAdjacentHTML("beforeend", `<style id="audit-css">${CSS}</style>`);
  await load();
  const r = find(id), a = r.audit?.version === 2 ? r.audit : null, today = new Date().toISOString().slice(0, 10);
  const pill = (cls, text) => `<span class="pill ${cls}">${esc(text)}</span>`;
  const list = (items, fn) => (items?.length ? items.map(fn).join("") : `<div class="muted">None.</div>`);

  // ---- Run form: who asked for the records and when, the claim period, the due date ----
  const form = (prev = {}) => `<form class="card no-print" id="run-form"><h2>${a ? "Run the audit again" : "Run the support audit"}</h2>
    <div class="muted">Checks the whole file against the request: when each note was written, coverage, risks, proof, the HB claim and data protection. Rule checks are facts; the AI review adds judgement. Names and personal details are removed before anything is sent to the AI.</div>
    <div class="two"><label>Who asked for the records<input name="requestedBy" value="${esc(prev.requestedBy ?? "")}" placeholder="e.g. Council HB exempt team"></label>
    <label>Request date<input type="date" name="requestDate" max="${today}" value="${esc(prev.requestDate ?? "")}"></label>
    <label>Claim period from<input type="date" name="claimFrom" value="${esc(prev.claimFrom ?? r.moveIn)}"></label>
    <label>Claim period to<input type="date" name="claimTo" value="${esc(prev.claimTo && prev.claimTo !== prev.today ? prev.claimTo : today)}"></label>
    <label>Due date<input type="date" name="due" value="${esc(prev.due ?? r.deadline ?? "")}"></label></div>
    <div class="row"><button class="btn">Run audit</button>${a ? `<button type="button" class="btn ghost" id="cancel">Cancel</button>` : ""}</div></form>`;
  const wireForm = () => {
    const f = app.querySelector("#run-form");
    f.onsubmit = async (e) => {
      e.preventDefault();
      const body = { id, ...Object.fromEntries(new FormData(f)) };
      busy("Auditing the file", "Rule checks first, then the AI review of every note");
      try { await api("/api/audit", body); audit(id, h); } catch (err) { audit(id, h).then(() => fail(err)); }
    };
    const c = app.querySelector("#cancel");
    if (c) c.onclick = () => audit(id, h);
  };
  if (!a) {
    app.innerHTML = `<div class="rc-page rc-audit">${back(r)}<header class="rc-head"><div class="rc-hl"><h1>${esc(r.name)}: support audit</h1></div></header>${r.audit ? `<div class="card warn">The last audit (${esc(nice(r.audit.today))}) used the old format. Run it again for the full report.</div>` : ""}${form()}</div>`;
    app.firstElementChild.insertAdjacentHTML("beforeend", wordingCard(residentWording(r, h.everyone?.() ?? [r]), { title: "Note wording: every note", rid: r.id }));
    wireWording(app, residentWording(r, h.everyone?.() ?? [r]), { worker: r.worker });
    return wireForm();
  }

  const ai = a.ai ?? {};
  const actions = ["worker", "manager"].flatMap((who) => (ai.actions ?? []).filter((x) => x.who === who).sort((x, y) => x.due.localeCompare(y.due)));
  const title = `${r.name} - ${r.worker || "No key worker"} - Support Audit - ${a.rag} - ${a.today}`;
  const sign = (who) => `<div class="sign box"><div class="label">${who}</div><div>Name</div><div>Signature</div><div>Date</div></div>`;

  // Timeline: move-in to due date, with the claim period shaded and markers for the request and today.
  const due = a.due || a.deadline, span = Math.max(1, Date.parse(due) - Date.parse(a.moveIn));
  const pos = (d) => Math.min(100, Math.max(0, ((Date.parse(d) - Date.parse(a.moveIn)) / span) * 100));
  const daysLeft = Math.round((Date.parse(due) - Date.parse(a.today)) / DAY);
  const timeline = `<div class="track"><div class="claim" style="left:${pos(a.claimFrom)}%;width:${pos(a.claimTo) - pos(a.claimFrom)}%"></div>
    ${a.requestDate ? `<span class="mark low" style="left:${pos(a.requestDate)}%">Requested</span>` : ""}<span class="mark" style="left:${pos(a.today)}%">Today</span></div>
    <div class="row between muted"><span>Move-in ${esc(nice(a.moveIn))}</span><b>${daysLeft >= 0 ? `${daysLeft} days to the due date` : `Due date passed ${-daysLeft} days ago`}</b><span>Due ${esc(nice(due))}</span></div>
    <div class="muted">Shaded: claim period ${esc(nice(a.claimFrom))} to ${esc(nice(a.claimTo))}.</div>`;

  // Findings: rule checks (facts) and the AI review's, grouped by severity.
  const allFindings = [...a.findings.map((f) => ({ ...f, from: "Rule check" })), ...(ai.findings ?? []).map((f) => ({ ...f, quote: f.evidence, from: "AI review" }))];
  // The same finding on many notes is shown once, with one line (and a link to the note) for each.
  const src = (f) => (f.noteId ? `<a href="#/visit/${esc(r.id)}/${esc(f.noteId)}">${esc(f.source)}</a>` : esc(f.source));
  const findingsHtml = ["Critical", "High", "Medium"].map((sev) => {
    const fs = allFindings.filter((f) => f.severity === sev), groups = Object.values(Object.groupBy(fs, (f) => `${f.from}|${f.title}`));
    return fs.length ? `<div class="sev"><h3>${pill(SEV[sev], sev)} ${fs.length}</h3>${groups.map(([f, ...more]) => `<div class="finding ${sev}"><div class="row between"><b>${esc(f.title)}${more.length ? ` (${more.length + 1} times)` : ""}</b><span class="muted">${f.from}</span></div>
      <div>${esc(f.detail)}</div>${f.quote ? `<div class="quote">“${esc(f.quote)}”</div>` : ""}${f.source ? `<div class="muted">Source: ${src(f)}</div>` : ""}
      ${more.map((m) => `<div class="muted">• ${esc(m.detail)}${m.source ? ` Source: ${src(m)}` : ""}</div>`).join("")}</div>`).join("")}</div>` : "";
  }).join("") || `<div class="muted">No findings. Nothing to fix.</div>`;

  // Contact record.
  const c = a.contact, max = Math.max(1, ...c.weeks.map((w) => w.faceToFace + w.other + w.missed));
  const bars = `<div class="bars" role="img" aria-label="Sessions each week for the last ${c.weeks.length} weeks">${c.weeks.map((w) => `<div class="bar" title="${esc(nice(w.from))}: ${w.faceToFace} face to face, ${w.other} other, ${w.missed} missed">
    <i class="f" style="height:${(w.faceToFace / max) * 100}%"></i><i class="o" style="height:${(w.other / max) * 100}%"></i>${w.missed ? `<i class="m"></i>` : ""}</div>`).join("")}</div>
    <div class="bar-lab">${c.weeks.map((w) => `<span>${esc(new Date(w.from).toLocaleDateString("en-GB", { day: "numeric", month: "short" }))}</span>`).join("")}</div>
    <div class="muted key"><i style="background:var(--green)"></i>Face to face<i style="background:var(--c-sky)"></i>Phone or video<i style="background:var(--red)"></i>Missed</div>`;
  const quarterAi = (q) => (ai.quarters ?? []).find((x) => x.quarter === `Q${q.q}`) ?? {};

  // Risk-by-risk: code facts merged with the AI's view of each risk.
  const riskAi = (k) => (ai.riskReview ?? []).find((x) => x.risk.toLowerCase() === k.name.toLowerCase()) ?? {};

  // The page follows the approved design (oversight.html auditor-laptop): which file of the list this is, a strip of the files,
  // then the evidence beside the audit rules. Everything else is folded under "More from this audit" at the bottom.
  const files = (h.everyone?.() ?? [r]).filter((x) => !x.archived || x.id === r.id).sort((x, y) => (ORDER[x.audit?.rag] ?? -1) - (ORDER[y.audit?.rag] ?? -1));
  const at = Math.max(0, files.findIndex((x) => x.id === r.id)), from = Math.max(0, Math.min(at - 5, files.length - 12)), near = files.slice(from, from + 12);
  const cnt = (k) => files.filter((x) => (x.audit?.rag ?? "none") === k).length;
  const tile = (x, k) => `<a href="#/audit/${esc(x.id)}" class="${x.id === r.id ? "now" : x.audit?.rag ?? "todo"}"${x.id === r.id ? ' aria-current="page"' : ""}>${from + k + 1} · ${esc(x.name.split(" ")[0])}<span>${x.id === r.id ? "Open now" : x.audit ? `${x.audit.rag} ${x.audit.total}/20` : "Not audited"}</span></a>`;
  const month = new Date(`${a.today}T12:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  const word = (n) => (n >= 3 ? "Pass" : n === 2 ? "Needs a fix" : "Fail"); // the same bands as the total: 15+ GREEN, 10-14 AMBER, under 10 RED
  const words = Object.keys(AREAS).map((k) => word(a.scores[k].score)), tally = ["Pass", "Needs a fix", "Fail"].map((w) => [w, words.filter((x) => x === w).length]).filter(([, n]) => n);
  const seg = (n) => `<span class="au-pf" aria-hidden="true">${["Pass", "Needs a fix", "Fail"].map((w) => `<span${word(n) === w ? ` class="${w === "Pass" ? "ok" : w === "Fail" ? "no" : "fix"}"` : ""}>${w}</span>`).join("")}</span><span class="sr">${word(n)}</span>`;

  app.innerHTML = `<div class="audit au-page">
  <div class="au-ohead"><div><p class="au-k"><a href="#/audits">Audits</a> · ${esc(workerLabel(r))} · ${esc(month)}</p><h1>File ${at + 1} of ${files.length}</h1></div>
    <div class="row no-print">${at ? `<a class="btn ghost" href="#/audit/${esc(files[at - 1].id)}">Previous file</a>` : `<span class="btn ghost" aria-disabled="true">Previous file</span>`}${at < files.length - 1 ? `<a class="btn ghost" href="#/audit/${esc(files[at + 1].id)}">Next file</a>` : `<span class="btn ghost" aria-disabled="true">Next file</span>`}</div></div>
  <div class="row between au-strip-h no-print"><p class="au-h3">${files.length} resident files, worst first</p><span class="muted">${[["RED", "RED"], ["AMBER", "AMBER"], ["GREEN", "GREEN"], ["none", "not audited"]].map(([k, w]) => `${cnt(k)} ${w}`).join(" · ")}</span></div>
  <nav class="au-sample no-print" aria-label="Resident files">${near.map(tile).join("")}</nav>
  ${a.aiError ? `<div class="alert">The AI review could not run (${esc(a.aiError)}). This report is from the rule checks only; the scores are estimated from the findings.</div>` : ""}

  <div class="au-grid">
  <article class="card au-note">
    <div class="row between au-top"><div><p class="au-k">Support audit · Rating: ${esc(a.rating)}</p><h2>${esc(r.name)}, ${esc(new Date(`${a.today}T12:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }))}</h2>
      <p class="muted au-meta">${esc(r.room)} · key worker ${esc(workerLabel(r))} · moved in ${esc(nice(a.moveIn))} · <a class="no-print" href="#/residents/${esc(r.id)}">Open the file</a></p></div><span class="au-st ${a.rag}">${a.rag} · ${a.total}/20</span></div>
    <p class="muted au-meta">Rule checks are facts worked out from the records and cannot be overruled. Each one gives the evidence and where it came from.</p>
    ${a.autoRed.length ? `<div class="alert">Automatic RED: ${a.autoRed.map(esc).join(" · ")}</div>` : ""}
    ${a.leftOut ? `<div class="alert">The file was too long for one review: the ${a.leftOut} oldest notes were left out of the AI review (the rule checks covered every note).</div>` : ""}
    <div class="au-sec"><p class="au-lab">Summary</p><p class="au-verdict">${esc(a.summary)}</p>${ai.conclusion ? `<p>${esc(ai.conclusion)}</p>` : ""}</div>
    <div class="au-sec"><p class="au-lab">Records requested</p><p>${a.requestedBy ? `By ${esc(a.requestedBy)} ` : ""}${a.requestDate ? `on ${esc(nice(a.requestDate))}` : "No request date given"}.</p>${timeline}</div>
    <div class="au-sec"><h2 class="au-lab">Findings</h2>${findingsHtml}</div>
  </article>

  <aside class="au-side" aria-label="Audit rules and next steps">
  <section class="card au-scores"><div class="row between"><h2>Audit rules</h2><span class="muted">${tally.map(([w, n]) => `${n} ${w === "Pass" ? "pass" : w === "Fail" ? "fail" : n === 1 ? "needs a fix" : "need a fix"}`).join(" · ")}</span></div>
    <table class="tbl au-rules"><tr><th>Area</th><th>Result</th><th>Why</th></tr>${Object.entries(AREAS).map(([k, label]) => `<tr><td>${label}</td><td>${seg(a.scores[k].score)}</td><td>${a.scores[k].score} of 4. ${esc(a.scores[k].why)}</td></tr>`).join("")}
    <tr><td><b>Total ${a.total}/20 · ${esc(a.rag)}</b></td><td></td><td>15–20 GREEN, 10–14 AMBER, 0–9 RED. Any automatic RED makes it RED. Pass is 3 or 4 out of 4, Needs a fix is 2, Fail is 0 or 1.</td></tr></table></section>
  <section class="card au-act no-print"><p class="au-lab">Tasks for ${esc(workerLabel(r))}</p><p class="au-box">Set the findings as tasks for ${esc(workerLabel(r))}. They see them on Today and mark them done for you to sign off.</p>
    <div class="row au-two"><button type="button" class="btn ghost" id="tochat">Send to chat</button><a class="btn" href="#/residents/${r.id}/actions">Set tasks for ${esc(workerLabel(r).split(" ")[0])}</a></div>
    <p class="muted au-meta">Downloads, Run again and the full report are under More from this audit, at the bottom.</p></section>
  </aside>
  </div>

  <details class="card au-more"><summary><b>More from this audit</b> <span class="muted">Downloads, run again, profile, contact record, reviews, risks, actions, late entry rules and sign-off</span></summary>
  <div class="row no-print">${back(r)}<button class="btn ghost" id="again">Run again</button><button class="btn ghost" id="csv">Download CSV</button><button class="btn" id="pdf">Download PDF</button></div>
  <div id="form-slot"></div>
  <div class="card"><h2>Actions</h2>${["worker", "manager"].map((who) => `<div class="label">${who === "worker" ? "Worker" : "Management"}</div>${list(actions.filter((x) => x.who === who), (x) => `<label class="check"><input type="checkbox"><span><b>${esc(nice(x.due))}</b><br>${esc(x.text)}</span></label>`)}`).join("")}</div>

  ${ai.profile ? `<div class="card"><h2>Profile and records</h2><div>${esc(ai.profile)}</div><div><b>How the records were made.</b> ${esc(ai.records)}</div>
    <div class="scroll"><table class="tbl"><tr><th>Document</th><th>Date</th><th>Status</th><th>Why</th></tr>${(ai.documents ?? []).map((d) => `<tr><td>${esc(d.name)}</td><td>${d.date ? esc(nice(d.date)) : "–"}</td><td>${pill(DOC[d.status], d.status)}</td><td>${esc(d.note)}</td></tr>`).join("")}</table></div></div>` : ""}

  <div class="card"><h2>Contact record</h2>
    <div class="grid">${[["Contacts", c.total], ["Face to face", c.faceToFace], ["Longest gap", `${c.longestGap.days} days`], ["Written the same day", `${c.sameDay} of ${c.notes}`]].map(([k, v]) => `<div class="box"><div class="label">${k}</div><div class="big">${esc(v)}</div></div>`).join("")}</div>
    ${c.longestGap.days ? `<div class="muted">Longest gap: ${esc(nice(c.longestGap.from))} to ${esc(nice(c.longestGap.to))}.</div>` : ""}
    <div class="label">Sessions each week, last ${c.weeks.length} weeks</div>${bars}
    <div class="label">Weeks with no support delivered since move-in</div>${list(a.gaps, (g) => `<div>${esc(nice(g.from))} to ${esc(nice(g.to))} (${g.weeks} week${g.weeks > 1 ? "s" : ""})</div>`)}</div>

  <div class="card"><h2>3-monthly review</h2>
    <div class="scroll"><table class="tbl"><tr><th>Quarter</th><th>Records</th><th>Summary</th><th>Results</th><th>Rating</th></tr>${c.quarters.map((q) => { const x = quarterAi(q); return `<tr><td><b>Q${q.q}</b><br><span class="muted">${esc(nice(q.start))} to ${esc(nice(q.end))}</span></td>
      <td>${q.notes} (${q.faceToFace} face to face, ${q.other} other, ${q.missed} missed${q.tried ? `, ${q.tried} with what was tried` : ""})<br><span class="muted">${q.withProof} with proof</span></td>
      <td>${esc(x.summary ?? "–")}</td><td>${esc(x.results ?? "–")}${(x.outcomeNotes ?? []).map((n) => `<div class="muted">• ${esc(n)}</div>`).join("")}</td><td>${x.rag ? pill(x.rag, x.rag) : "–"}</td></tr>`; }).join("")}</table></div></div>

  <div class="card"><h2>Risk-by-risk review</h2>
    <div class="scroll"><table class="tbl"><tr><th>Risk</th><th>Score history</th><th>Plan</th><th>What the notes show</th><th>Status</th><th>Journey</th><th>Next step and proof</th></tr>${a.risks.map((k) => { const x = riskAi(k); return `<tr><td><b>${esc(k.name)}</b><br>${k.score ?? "blank"}/10</td>
      <td>${k.history.map((h) => `${h.date ? esc(nice(h.date)) : "Start"}: ${h.score}`).join("<br>")}${x.history ? `<div class="muted">${esc(x.history)}</div>` : ""}</td>
      <td>${k.plan ? esc(k.planText || nice(k.plan)) : k.score >= 5 ? "<b>None</b>" : "–"}</td>
      <td>${k.notes} note${k.notes === 1 ? "" : "s"}, ${k.proofs} proof${k.proofs === 1 ? "" : "s"}${x.notesShow ? `<div class="muted">${esc(x.notesShow)}</div>` : ""}</td>
      <td>${pill(STATUS[k.status], k.status)}${x.status && x.status !== k.status ? `<div class="muted">AI: ${esc(x.status)}</div>` : ""}</td>
      <td>${x.journeyNow ? `${x.journeyNow} → ${x.journeyTarget}<div class="muted">of 10</div>` : "–"}</td>
      <td>${esc(x.nextStep ?? "")}${x.proofToKeep ? `<div class="muted">Proof: ${esc(x.proofToKeep)}</div>` : ""}</td></tr>`; }).join("")}</table></div></div>

  ${ai.working?.length ? `<div class="card"><h2>What is working</h2>${ai.working.map((w) => `<div>✓ ${esc(w)}</div>`).join("")}</div>` : ""}

  ${ai.fixes ? `<div class="card"><h2>Notes action plan</h2><table class="tbl"><tr><th>Note or period</th><th>What doesn't add up</th><th>What to do</th></tr>${list(ai.fixes, (f) => `<tr><td>${esc(f.where)}</td><td>${esc(f.problem)}</td><td>${esc(f.todo)}</td></tr>`)}</table></div>` : ""}

  ${ai.rewrites?.length ? `<div class="card"><h2>Rewrites: how a weak note could read</h2><div class="muted">Training examples only. The original note stays as it is. [Square brackets] are facts not in the records: fill them from what really happened, or leave them out.</div>
    ${ai.rewrites.map((w) => `<div class="two"><div class="box"><div class="label">Original${w.source ? ` · ${esc(w.source)}` : ""}</div><div>${esc(w.original)}</div></div><div class="box"><div class="label">Outcome-first</div><div>${esc(w.rewrite)}</div></div></div>`).join("")}</div>` : ""}

  ${ai.conversations?.length ? `<div class="card"><h2>Conversations to have</h2>${ai.conversations.map((x) => `<div class="box"><b>${esc(x.with)}</b>: ${esc(x.about)}${x.questions.map((q) => `<div>• ${esc(q)}</div>`).join("")}</div>`).join("")}</div>` : ""}

  ${ai.decisions?.length ? `<div class="card"><h2>Decisions for management</h2>${ai.decisions.map((d) => `<div>• ${esc(d)}</div>`).join("")}</div>` : ""}

  ${ai.flags?.length ? `<div class="card"><h2>AI suggests</h2><div class="muted">Check the records before acting on any of these.</div>${ai.flags.map((f) => `<div class="finding"><b>${esc(FLAGS[f.code] ?? f.code)}</b>: ${esc(f.detail)}${f.source ? `<div class="muted">Source: ${esc(f.source)}</div>` : ""}</div>`).join("")}</div>` : ""}

  <div id="wd-slot"></div>
  <div class="card"><h2>Putting things right: LATE ENTRY rules</h2><ul class="rules">
    <li>Never edit, delete or backdate a record. The original stays as it is.</li>
    <li>Every fix is a new LATE ENTRY, dated the day it is written, with the author's name and the reason.</li>
    <li>Say which note or period it relates to and what is wrong or missing.</li>
    <li>Never write up support that did not happen. A gap is recorded honestly as a gap.</li>
    <li>Quote the resident's words exactly. Add proof to Proofs; it is fingerprinted when uploaded.</li></ul></div>

  <div class="card"><h2>Sign-off</h2><div class="two">${sign("Worker")}${sign("Manager")}</div>
    <div class="muted">Prototype: fictional residents only. Rule checks by code; review AI-assisted from redacted records and checked by a person before use.</div></div></details></div>`;

  app.querySelector("#again").onclick = () => { app.querySelector(".au-more").open = true; app.querySelector("#form-slot").innerHTML = form(a); wireForm(); app.querySelector("#run-form").scrollIntoView({ behavior: "smooth" }); };
  // Note wording check on every note in the file (its own PDF; left out of the audit PDF).
  const wd = residentWording(r, h.everyone?.() ?? [r]);
  app.querySelector("#wd-slot").innerHTML = wordingCard(wd, { title: "Note wording: every note", rid: r.id });
  wireWording(app, wd, { worker: r.worker });
  const blocks = () => { const c = app.cloneNode(true); c.querySelectorAll(".wd").forEach((x) => x.remove()); return htmlToBlocks(c); }; // the wording check has its own PDF
  app.querySelector("#pdf").onclick = () => downloadPdf(title, blocks(), "Prototype: fictional data");
  app.querySelector("#csv").onclick = () => downloadCsv(title, blocks());
  // In the browser only: the server imports this file for auditReason.
  app.querySelector("#tochat").onclick = async () => (await import("/chat.js")).sendToChat({ kind: "audit", id: r.id }, { keyWorker: r.worker, pdf: () => new File([makePdf(blocks(), "Prototype: fictional data")], `${title}.pdf`) });
}
