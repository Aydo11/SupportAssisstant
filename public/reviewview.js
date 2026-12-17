// Quarterly review screen (public/review.js has the rules). Before it is signed: a guided form. After: the signed record,
// read-only, with the manager's sign-off, late entries, a PDF and "Build next plan from this review".
import { ask } from "/ask.js";
import { esc } from "/aiui.js";
import { user } from "/shell.js";
import { exportBlocks } from "/pdfwrite.js";
import { reviewQuarters, risksAt, quarterSessions, QUESTIONS, GOAL_STATUS, goalList } from "/review.js";
import { formLabel } from "/formtypes.js";

const day = (iso) => (iso ? new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "");
const choice = (name, value, label, checked) => `<label class="check"><input type="radio" name="${esc(name)}" value="${esc(value)}"${checked ? " checked" : ""}><span>${esc(label)}</span></label>`;
const sessionsHtml = (r, s) => `<div>${s.done} contacts (${s.faceToFace} face to face) · ${s.missed} missed · ${s.outcomes} outcomes achieved</div>
  ${s.list.map((x) => `<a class="line" href="#/visit/${esc(r.id)}/${esc(x.id)}"><b>${esc(day(x.date))}</b> ${esc(x.title)} <span class="muted">${esc(x.type)} · ${esc(x.outcome)}</span></a>`).join("") || '<div class="muted">No contacts recorded in this quarter.</div>'}`;

export function reviewPage(app, { api, r, q: qn, today, toast, fail, reload }) {
  const q = reviewQuarters(r, today).find((x) => x.q === Number(qn)), code = formLabel("review", r.formSet);
  if (!q) { app.innerHTML = `<div class="rc-page rc-review"><header class="rc-head"><div class="rc-hl"><h1>Quarterly review</h1></div></header><div class="card"><div class="muted">That quarter is not part of ${esc(r.name)}'s stay yet.</div><a class="btn" href="#/residents/${esc(r.id)}">Back to the file</a></div></div>`; return; }
  const head = `<a class="back" href="#/residents/${esc(r.id)}">← ${esc(r.name)}</a><header class="rc-head"><div class="rc-hl"><h1>Quarter ${q.q} review</h1><p class="rc-lede">${esc(code)} · ${esc(day(q.start))} to ${esc(day(q.end))} · due ${esc(day(q.due))}${q.status === "overdue" ? ' · <b class="bad">Overdue</b>' : ""}</p></div></header>`;
  if (q.review) return signedView(app, { api, r, q, head, toast, fail, reload });
  if (q.status === "not yet") { app.innerHTML = `<div class="rc-page rc-review">${head}<div class="card"><div>This review can start 14 days before it is due, on ${esc(day(new Date(Date.parse(q.due) - 14 * 864e5).toISOString()))}.</div></div></div>`; return; }
  if (!["worker", "manager", "admin"].includes(user().role)) { app.innerHTML = `<div class="rc-page rc-review">${head}<div class="card"><div class="muted">Not done yet. The key worker writes and signs the review.</div></div></div>`; return; }
  const was = risksAt(r, q.start), s = quarterSessions(r, q), goals = goalList(r);
  const opts = (sel) => Array.from({ length: 10 }, (_, i) => `<option${i + 1 === sel ? " selected" : ""}>${i + 1}</option>`).join("");
  app.innerHTML = `<div class="rc-page rc-review">${head}
  <form id="rv" class="stack" novalidate>
  <div class="card"><h2>1. Risks</h2><div class="muted">Score each risk again with ${esc(r.name.split(" ")[0])}: 1 is low risk, 10 is high. Say why any score changed.</div>
    ${r.risks.map((k, i) => `<div class="rv-risk"><div><b>${esc(k.name)}</b><div class="muted">Start of quarter ${was.find((w) => w.name === k.name)?.score ?? "new"} · on file now ${k.score}</div></div>
      <label>New score <select name="now${i}">${opts(k.score)}</select></label><label>Why it changed <input name="why${i}" placeholder="Only if it changed"></label></div>`).join("")}</div>
  <div class="card"><h2>2. Goals</h2>${goals.map((g, i) => `<fieldset class="stack"><legend><b>${esc(g.text)}</b></legend>
    <div class="choices">${Object.entries(GOAL_STATUS).map(([k, l]) => choice(`goal${i}`, k, l, false)).join("")}</div>
    <label>Proof it was reached (if reached) <input name="proof${i}" placeholder="For example: rent statement, GP letter"></label>
    <label>Why it stops (if it stops) <input name="stop${i}"></label></fieldset>`).join("") || '<div class="muted">No goals on file yet.</div>'}</div>
  <div class="card"><h2>3. Sessions and outcomes this quarter</h2><div class="muted">Filled in from the notes.</div>${sessionsHtml(r, s)}</div>
  <div class="card"><h2>4. In ${esc(r.name.split(" ")[0])}'s own words</h2><div class="muted">Ask each question and type the answer exactly as it was said. It is saved word for word.</div>
    ${QUESTIONS.map((x, i) => `<label>${esc(x)}<textarea name="words${i}" rows="2"></textarea></label>`).join("")}
    <label>If they did not want to answer, say why <input name="noWords"></label></div>
  <div class="card"><h2>5. New goals</h2>${[0, 1, 2].map((i) => `<div class="row wrap"><input name="ng${i}" aria-label="New goal ${i + 1}" placeholder="New goal ${i + 1}">
    <select name="ngr${i}" aria-label="Risk for new goal ${i + 1}"><option value="">Which risk?</option>${r.risks.map((k) => `<option>${esc(k.name)}</option>`).join("")}</select></div>`).join("")}</div>
  <div class="card"><h2>6. Next quarter's focus</h2><textarea name="focus" rows="2" aria-label="Next quarter's focus"></textarea></div>
  <div class="card"><label class="check"><input type="checkbox" name="ok"><span>I went through this review with ${esc(r.name.split(" ")[0])}. It is true and complete.</span></label>
    <div class="muted">Signing saves it as the ${esc(code)} for Quarter ${q.q}. It cannot be changed after: any change is added as a late entry.</div>
    <button class="btn" type="submit">Sign and save the review</button></div></form></div>`;
  const f = app.querySelector("#rv");
  f.onsubmit = async (e) => {
    e.preventDefault();
    const v = (n) => f.elements[n]?.value ?? "";
    if (!f.elements.ok.checked) return fail(new Error("Tick to confirm you went through the review with the resident."));
    const body = { id: r.id, q: q.q,
      risks: r.risks.map((k, i) => ({ name: k.name, now: Number(v(`now${i}`)), reason: v(`why${i}`) })),
      goals: goals.map((g, i) => ({ text: g.text, status: f.querySelector(`[name="goal${i}"]:checked`)?.value ?? "", proof: v(`proof${i}`), reason: v(`stop${i}`) })),
      words: QUESTIONS.map((_, i) => v(`words${i}`)), noWords: v("noWords"), newGoals: [0, 1, 2].map((i) => ({ text: v(`ng${i}`), risk: v(`ngr${i}`) })), focus: v("focus") };
    try { await api("/api/review", body); toast(`Quarter ${q.q} review signed and saved.`); await reload(); } catch (err) { fail(err); }
  };
}

function signedView(app, { api, r, q, head, toast, fail, reload }) {
  const v = q.review, role = user().role, quote = (t) => `“${t}”`;
  const risks = [["Risk", "Start of quarter", "Before review", "Now", "Why it changed"], ...v.risks.map((k) => [k.name, String(k.start ?? "New"), String(k.before), String(k.now), k.reason || "No change"])];
  const goals = [["Goal", "Result", "Proof or reason"], ...v.goals.map((g) => [g.text, GOAL_STATUS[g.status], g.proof || g.reason || ""])];
  const table = (rows) => `<div class="scroll"><table class="tbl"><tr>${rows[0].map((h) => `<th>${esc(h)}</th>`).join("")}</tr>${rows.slice(1).map((x) => `<tr>${x.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</table></div>`;
  const signed = `Signed by ${v.signedBy} on ${day(v.signedAt)}. ${v.managerSignedAt ? `Signed off by ${v.managerSignedBy} on ${day(v.managerSignedAt)}.` : "Waiting for a manager to sign it off."}`;
  app.innerHTML = `<div class="rc-page rc-review">${head}
  <div class="card"><div class="row between wrap"><div><span class="pill ${v.managerSignedAt ? "GREEN" : "AMBER"}">${v.managerSignedAt ? "Signed off" : "Waiting for sign-off"}</span> <span class="muted">${esc(signed)}</span></div>
    <div class="row wrap"><button type="button" class="btn ghost sm" id="rv-pdf">Download PDF</button><button type="button" class="btn ghost sm" id="rv-csv">Download CSV</button>
    ${["manager", "admin"].includes(role) && !v.managerSignedAt ? `<button type="button" class="btn sm" id="rv-sign">Sign off</button>` : ""}
    ${["worker", "manager", "admin"].includes(role) ? `<button type="button" class="btn ghost sm" id="rv-plan">Build next plan from this review</button>` : ""}</div></div></div>
  <div class="card"><h2>Risks</h2>${table(risks)}</div>
  <div class="card"><h2>Goals</h2>${table(goals)}</div>
  <div class="card"><h2>Sessions and outcomes this quarter</h2><div class="muted">As they were when the review was signed.</div>${sessionsHtml(r, v.sessions)}</div>
  <div class="card"><h2>In ${esc(r.name.split(" ")[0])}'s own words</h2>${v.words.map((w) => `<div class="label">${esc(w.question)}</div><blockquote>${esc(quote(w.answer))}</blockquote>`).join("") || `<div class="muted">Did not answer: ${esc(v.noWords)}</div>`}</div>
  <div class="card"><h2>New goals</h2>${v.newGoals.map((g) => `<div>• ${esc(g.text)}${g.risk ? ` <span class="muted">(${esc(g.risk)})</span>` : ""}</div>`).join("") || '<div class="muted">None.</div>'}
    <h2>Next quarter's focus</h2><div>${esc(v.focus)}</div></div>
  <div class="card"><h2>Late entries</h2>${v.lateEntries.map((l) => `<div class="line"><b>LATE ENTRY ${esc(day(l.at))}, ${esc(l.by)}:</b> ${esc(l.text)} <span class="muted">Why late: ${esc(l.reason)}</span></div>`).join("") || '<div class="muted">None. The signed review above is never changed.</div>'}
    ${["worker", "manager", "admin"].includes(role) ? `<details><summary>Add a late entry</summary><form id="rv-late" class="stack"><label>What to add<textarea name="text" rows="2"></textarea></label><label>Why it is late<input name="reason"></label><button class="btn sm" type="submit">Add late entry</button></form></details>` : ""}</div></div>`;
  const $ = (s) => app.querySelector(s);
  const out = (format) => exportBlocks(format, `${r.name} Quarter ${v.q} review`, [
    { h1: `${r.name}: Quarter ${v.q} review` }, { p: `${v.code}. ${day(v.start)} to ${day(v.end)}. ${signed}`, muted: true },
    { h2: "Risks" }, { table: risks, widths: [120, 70, 70, 45, 190] }, { h2: "Goals" }, { table: goals, widths: [180, 70, 245] },
    { h2: "Sessions and outcomes this quarter" }, { p: `${v.sessions.done} contacts (${v.sessions.faceToFace} face to face), ${v.sessions.missed} missed, ${v.sessions.outcomes} outcomes achieved.` },
    ...(v.sessions.list.length ? [{ table: [["Date", "Session", "Outcome"], ...v.sessions.list.map((x) => [day(x.date), x.title, x.outcome])], widths: [80, 300, 115] }] : []),
    { h2: "In their own words" }, ...(v.words.length ? v.words.flatMap((w) => [{ p: w.question, muted: true }, { p: quote(w.answer) }]) : [{ p: `Did not answer: ${v.noWords}` }]),
    { h2: "New goals" }, ...(v.newGoals.length ? v.newGoals.map((g) => ({ p: `- ${g.text}${g.risk ? ` (${g.risk})` : ""}` })) : [{ p: "None." }]),
    { h2: "Next quarter's focus" }, { p: v.focus },
    ...(v.lateEntries.length ? [{ h2: "Late entries" }, ...v.lateEntries.map((l) => ({ p: `LATE ENTRY ${day(l.at)}, ${l.by}: ${l.text} Why late: ${l.reason}` }))] : []),
  ], `${r.name} - ${v.code} Q${v.q}`);
  $("#rv-pdf").onclick = () => out("pdf");
  $("#rv-csv").onclick = () => out("csv");
  if ($("#rv-sign")) $("#rv-sign").onclick = async () => { try { await api("/api/review/signoff", { id: r.id, q: v.q }); toast("Review signed off."); await reload(); } catch (e) { fail(e); } };
  if ($("#rv-plan")) $("#rv-plan").onclick = async (e) => {
    if (!(await ask({ title: "Build a new 12-week plan from this review?", text: "The current plan is kept as a closed chapter.", ok: "Build plan" }))) return;
    e.target.disabled = true; e.target.textContent = "Building the plan…";
    try { await api("/api/plan", { id: r.id, weeks: 12 }); location.hash = `#/roadmap/${r.id}`; } catch (err) { e.target.disabled = false; e.target.textContent = "Build next plan from this review"; fail(err); }
  };
  if ($("#rv-late")) $("#rv-late").onsubmit = async (e) => {
    e.preventDefault();
    try { await api("/api/review/late", { id: r.id, q: v.q, text: e.target.elements.text.value, reason: e.target.elements.reason.value }); toast("Late entry added."); await reload(); } catch (err) { fail(err); }
  };
}
