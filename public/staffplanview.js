// Staff action plans on the page: the editor on a worker audit, the plan with its progress (worker, manager and admin),
// the worker's own plan page (#/plan), the Today card and the all-staff summary for admins (#/staffaudit).
// The rules are in staffplan.js; the server checks every step again.
import { draftPlan, STATUS, LEADS } from "./staffplan.js";
import { htmlToBlocks, makePdf, downloadPdf, downloadCsv } from "./pdfwrite.js";
import { readFile } from "./files.js";
import { ask } from "./ask.js";
import { workerWording } from "./wordingview.js";
import { user } from "./shell.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const nice = (d) => (d ? new Date(`${d.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "");
const enc = encodeURIComponent;
const FOOT = "Prototype: fictional data - CONFIDENTIAL - STAFF";
const CSS = `.sp-acts{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:12px}.sp-act{border:1px solid var(--line);border-left:4px solid var(--line-strong);border-radius:10px;padding:12px 14px}
.sp-act.done{border-left-color:var(--green)}.sp-act.overdue{border-left-color:var(--red)}.sp-ex{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px;margin:8px 0}
.sp-ex>div{background:var(--soft);border-radius:8px;padding:8px 10px}.sp-act p{margin:6px 0}.sp-ed{border:1px solid var(--line);border-radius:10px;padding:12px 14px;margin:0 0 12px}
.sp-ed legend{font-weight:700;padding:0 6px}.sp-ed label{display:block;margin:6px 0}.sp-prog{height:12px;border-radius:6px;background:var(--soft);overflow:hidden}.sp-prog div{height:100%;background:var(--green)}
.sp-tbl th button{all:unset;cursor:pointer;font-weight:600}.sp-tbl th button:focus-visible{outline:2px solid var(--brand);outline-offset:2px}`;
const style = () => document.getElementById("sp-css") || document.head.insertAdjacentHTML("beforeend", `<style id="sp-css">${CSS}</style>`);

export const statusPill = (s) => { const [c, w] = STATUS[s] ?? ["soft", s]; return `<span class="pill ${c}">${esc(w)}</span>`; };
const ACT = { done: ["GREEN", "Done"], overdue: ["RED", "Overdue"], open: ["soft", "To do"] };
const examples = (a) => (a.examples ?? []).length ? `<div class="sp-ex">${a.examples.map((x) => x.after
  ? `<div><div class="label">As written${x.date ? ` · ${esc(nice(x.date))}` : ""}${x.resident ? ` · ${esc(x.resident)}` : ""}</div><div>“${esc(x.before)}”</div></div><div><div class="label">${x.fill ? "Better: fill in the [brackets] with what really happened" : "Better: from the same note"}</div><div>${esc(x.after)}</div></div>`
  : `<div><div class="label">Where</div><div>${esc(x.before)}</div></div>`).join("")}</div>` : "";
const progress = (p) => `<div class="row between"><b>${p.done} of ${p.total} done</b>${statusPill(p.status)}</div>
  <div class="sp-prog" role="progressbar" aria-label="Actions done" aria-valuemin="0" aria-valuemax="${p.total}" aria-valuenow="${p.done}"><div style="width:${p.total ? Math.round((p.done / p.total) * 100) : 0}%"></div></div>`;

// One plan: progress, then each action. mode: "worker" (can mark done) or "lead" (can sign off once all are done).
export function planHtml(p, { mode = "", me = user() } = {}) {
  const head = `<div class="muted">Sent by ${esc(p.by)} on ${esc(nice(p.at))}${p.signedOff ? ` · signed off by ${esc(p.signedOff.by)} on ${esc(nice(p.signedOff.at))}` : p.endedAt ? ` · ${esc(p.ended)} on ${esc(nice(p.endedAt))}` : ""}</div>`;
  return `${progress(p)}${head}<ol class="sp-acts">${p.actions.map((a, i) => { const [c, w] = ACT[a.status]; return `<li class="sp-act ${a.status}" data-act="${esc(a.id)}">
    <div class="row between"><b>${i + 1}. ${esc(a.text)}</b><span class="pill ${c}">${w}</span></div>
    ${a.why ? `<p><span class="label">Why</span> ${esc(a.why)}</p>` : ""}${examples(a)}
    <p><span class="label">Due</span> ${a.status === "overdue" ? `<b class="bad">${esc(nice(a.due))}</b>` : esc(nice(a.due))} · <span class="label">How it will be checked</span> ${esc(a.check)}</p>
    ${a.status === "done" ? `<p>✓ <b>Done ${esc(nice(a.doneAt))}:</b> “${esc(a.note)}”</p>` : mode === "worker" && !p.endedAt && !p.signedOff ? `<div class="no-print"><button type="button" class="btn ghost sm" data-done="${esc(a.id)}">Mark done</button>
      <form class="stack" data-done-form="${esc(a.id)}" hidden><label for="sp-n-${esc(a.id)}">What did you do? A few words for your manager</label><textarea id="sp-n-${esc(a.id)}" rows="2" maxlength="300" required placeholder="e.g. Wrote all my notes this week on the day of the visit"></textarea>
      <div class="row"><button class="btn sm">Save as done</button><button type="button" class="btn ghost sm" data-cancel>Cancel</button></div></form></div>` : ""}</li>`; }).join("")}</ol>
    ${mode === "lead" && p.status === "ready to sign off" ? (p.worker === me.name ? `<div class="muted">This is your own plan: someone else signs it off.</div>` : `<form class="row no-print" data-signoff><button class="btn">Sign off this plan</button><span class="muted">Every action is done. Read the notes first; signing off is saved with your name and the time.</span></form>`) : ""}`;
}

// The plan as a PDF for the chat: the same words as on screen, made by the house PDF maker.
// One paragraph per line, so the PDF maker keeps the words apart.
const pdfHtml = (p) => `<p>${p.done} of ${p.total} done. Sent by ${esc(p.by)} on ${esc(nice(p.at))}.</p>${p.actions.map((a, i) => `<h2>${i + 1}. ${esc(a.text)}</h2>${a.why ? `<p>Why: ${esc(a.why)}</p>` : ""}
  ${(a.examples ?? []).map((x) => (x.after ? `<p>As written${x.date ? ` (${esc(nice(x.date))}${x.resident ? `, ${esc(x.resident)}` : ""})` : ""}: “${esc(x.before)}”</p><p>Better${x.fill ? " (fill in the [brackets] with what really happened)" : " (from the same note)"}: ${esc(x.after)}</p>` : `<p>Where: ${esc(x.before)}</p>`)).join("")}
  <p>Due: ${esc(nice(a.due))}. How it will be checked: ${esc(a.check)}</p><p>Done: ____ What I did: ________________________________</p>`).join("")}`;
const planPdf = (p, title) => { const d = document.createElement("div"); d.innerHTML = `<h1>${esc(title)}</h1>${pdfHtml(p)}<h2>Remember</h2><ul><li>Signed notes are never changed. Fix a note by adding a LATE ENTRY: dated today, with your name and the reason.</li><li>Only write what really happened.</li></ul>`; return new File([makePdf(htmlToBlocks(d), FOOT)], `${title}.pdf`, { type: "application/pdf" }); };

// Mark done and sign off, wired once the plan is on the page. after(): reload the section.
function wirePlan(box, p, { api, toast, fail, after }) {
  box.querySelectorAll("[data-done]").forEach((b) => (b.onclick = () => { const f = box.querySelector(`[data-done-form="${b.dataset.done}"]`); f.hidden = false; b.hidden = true; f.querySelector("textarea").focus(); }));
  box.querySelectorAll("[data-done-form]").forEach((f) => {
    f.querySelector("[data-cancel]").onclick = () => { f.hidden = true; box.querySelector(`[data-done="${f.dataset.doneForm}"]`).hidden = false; };
    f.onsubmit = async (e) => { e.preventDefault(); try { const v = await api("/api/staffplan", { op: "done", worker: p.worker, action: f.dataset.doneForm, note: f.querySelector("textarea").value }); toast(`Marked done ✓ ${v.done} of ${v.total}`); after(); } catch (err) { fail(err); } };
  });
  const so = box.querySelector("[data-signoff]");
  if (so) so.onsubmit = async (e) => { e.preventDefault(); try { await api("/api/staffplan", { op: "signoff", worker: p.worker }); toast("Plan signed off"); after(); } catch (err) { fail(err); } };
}
const history = (list) => (list.length ? `<details><summary>Earlier plans (${list.length})</summary>${list.map((p) => `<div class="card">${planHtml(p)}</div>`).join("")}</details>` : "");

// ---------- On a worker audit (#/worker/<name>) ----------
export async function planSection(box, { api, toast, fail, a, wd }) {
  style();
  const me = user(), lead = LEADS.includes(me.role) && me.name !== a.worker, d = await api(`/api/staffplan?w=${enc(a.worker)}`);
  const draw = () => {
    box.innerHTML = `<div class="card" id="sp"><div class="row between"><h2>Action plan</h2>${lead ? `<button type="button" class="btn" data-make>${d.active ? "Make a new action plan" : "Make action plan"}</button>` : ""}</div>
      ${d.active ? planHtml(d.active, { mode: me.name === a.worker ? "worker" : lead ? "lead" : "" }) : `${d.history[0]?.signedOff ? `<div class="row">${statusPill("signed off")} <span>The last plan was signed off by ${esc(d.history[0].signedOff.by)} on ${esc(nice(d.history[0].signedOff.at))}.</span></div>` : ""}<div class="muted">${lead ? `No action plan going for ${esc(a.worker)}. Make one from this audit: it starts from their top 3 to fix, findings and note wording.` : "No action plan going."}</div>`}
      ${history(d.history)}</div>`;
    if (d.active) wirePlan(box, d.active, { api, toast, fail, after: reload });
    box.querySelector("[data-make]")?.addEventListener("click", () => editor(box, { api, toast, fail, a, acts: draftPlan(a, wd, d.today), active: d.active, cancel: draw }));
  };
  const reload = () => planSection(box, { api, toast, fail, a, wd });
  draw();
}

// Edit, add, remove and reorder, then send. Everything typed is kept in acts while moving things about.
function editor(box, { api, toast, fail, a, acts, active, cancel }) {
  const today = new Date().toISOString().slice(0, 10);
  const read = () => box.querySelectorAll("[data-i]").forEach((f) => f.querySelectorAll("[data-k]").forEach((x) => (acts[+f.dataset.i][x.dataset.k] = x.value)));
  const draw = (focus) => {
    box.innerHTML = `<form class="card" id="sp-form"><h2>Action plan for ${esc(a.worker)}</h2>
      <div class="muted">Started from the audit and their note wording. Change the words, dates and checks, remove what is not needed, add your own and put the most important first. Examples come from ${esc(a.worker)}'s own notes; nothing in them is made up.</div>
      ${active ? `<div class="card warn" role="status">${esc(a.worker)} already has a plan going (${active.done} of ${active.total} done). Sending this one replaces it; the old one is kept as finished.</div>` : ""}
      ${acts.map((x, i) => `<fieldset class="sp-ed" data-i="${i}"><legend>Action ${i + 1}</legend>
        <label>What to do<input data-k="text" maxlength="200" required value="${esc(x.text)}"></label>
        <label>Why<textarea data-k="why" rows="2" maxlength="600">${esc(x.why)}</textarea></label>
        <div class="grid"><label>Due<input type="date" data-k="due" required min="${today}" value="${esc(x.due)}"></label><label>How it will be checked<input data-k="check" maxlength="300" required value="${esc(x.check)}"></label></div>
        ${examples(x)}
        <div class="row"><button type="button" class="btn ghost sm" data-up="${i}"${i ? "" : " disabled"} aria-label="Move action ${i + 1} up">↑ Up</button><button type="button" class="btn ghost sm" data-down="${i}"${i < acts.length - 1 ? "" : " disabled"} aria-label="Move action ${i + 1} down">↓ Down</button>
        <button type="button" class="btn ghost sm" data-rm="${i}" aria-label="Remove action ${i + 1}">Remove</button></div></fieldset>`).join("") || `<div class="muted">No actions yet. Add one.</div>`}
      <div class="row"><button type="button" class="btn ghost" data-add>+ Add an action</button></div>
      <div class="row"><button class="btn" data-send>Send to ${esc(a.worker)}</button><button type="button" class="btn ghost" data-cancel>Cancel</button></div>
      <div class="muted">It goes to ${esc(a.worker)} as a chat message with the plan as a PDF, and onto their To do list and Today page. Sending is logged in their History.</div></form>`;
    if (focus) box.querySelector(focus)?.focus();
    const move = (i, j) => { read(); [acts[i], acts[j]] = [acts[j], acts[i]]; draw(`[data-i="${j}"] [data-k="text"]`); };
    box.querySelectorAll("[data-up]").forEach((b) => (b.onclick = () => move(+b.dataset.up, +b.dataset.up - 1)));
    box.querySelectorAll("[data-down]").forEach((b) => (b.onclick = () => move(+b.dataset.down, +b.dataset.down + 1)));
    box.querySelectorAll("[data-rm]").forEach((b) => (b.onclick = () => { read(); acts.splice(+b.dataset.rm, 1); draw("[data-add]"); }));
    box.querySelector("[data-add]").onclick = () => { read(); acts.push({ text: "", why: "", due: new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10), check: "", examples: [] }); draw(`[data-i="${acts.length - 1}"] [data-k="text"]`); };
    box.querySelector("[data-cancel]").onclick = cancel;
    box.querySelector("form").onsubmit = async (e) => {
      e.preventDefault();
      read();
      if (active && !(await ask({ title: "Replace the current plan?", text: `${a.worker}'s current plan will be kept as finished.`, ok: "Send the new plan" }))) return;
      const go = box.querySelector("[data-send]");
      go.disabled = true;
      try {
        const title = `${a.worker} - Action plan - ${today}`, view = { worker: a.worker, by: user().name, at: new Date().toISOString(), done: 0, total: acts.length, status: "on track", actions: acts.map((x, i) => ({ ...x, id: `a${i + 1}`, status: "open" })) };
        const f = planPdf(view, title), v = await api("/api/staffplan", { op: "send", worker: a.worker, weeks: a.weeks, actions: acts, pdf: { name: f.name, type: f.type, data: await readFile(f) } });
        toast(`Sent to ${a.worker} ✓`);
        location.hash = `#/chats/${v.chat ?? ""}`;
      } catch (err) { go.disabled = false; fail(err); }
    };
  };
  draw('[data-i="0"] [data-k="text"]');
}

// ---------- The worker's own plan (#/plan) ----------
export async function myPlanPage({ app, api, toast, fail }) {
  style();
  const me = user(), d = await api("/api/staffplan");
  app.innerHTML = `<div class="tm-head"><div><p class="tm-k">Your work</p><h1>Your action plan</h1></div><div class="tm-acts"><a class="btn ghost" href="#/worker/${enc(me.name)}">Your worker audit</a></div></div>
    <div class="tm-two"><div class="tm-main">${d.active ? `<div class="card">${planHtml(d.active, { mode: "worker" })}</div>`
    : `<div class="card"><div class="muted">You have no action plan going. ${d.history.length ? "Your earlier plans are in Earlier plans." : ""}</div></div>`}</div>
    <div class="tm-side">${d.active ? `<div class="card"><h2>How it works</h2><ul><li>Work through each action before its due date.</li><li>When you have done one, press <b>Mark done</b> and say in a few words what you did.</li><li>When all are done, your manager reads your notes and signs the plan off.</li><li>Signed notes are never changed. If an action is about an old note, add a LATE ENTRY to it.</li></ul></div>` : ""}
    <div class="card"><h2>Earlier plans</h2>${history(d.history) || `<div class="muted">None.</div>`}</div></div></div>`;
  if (d.active) wirePlan(app, d.active, { api, toast, fail, after: () => myPlanPage({ app, api, toast, fail }) });
}
// The Today page card for a worker with a plan going.
export async function planTodayCard(api) {
  const d = await api("/api/staffplan"), p = d.active;
  if (!p) return "";
  style();
  const next = p.actions.find((a) => a.status === "overdue") ?? p.actions.find((a) => a.status === "open");
  return `<a class="card line" href="#/plan"><div class="row between"><b>Your action plan: ${p.done} of ${p.total} done</b>${statusPill(p.status)}</div>
    <div class="sp-prog" aria-hidden="true"><div style="width:${Math.round((p.done / p.total) * 100)}%"></div></div>
    ${next ? `<div class="muted">Next: ${esc(next.text)} · due ${esc(nice(next.due))}</div>` : `<div class="muted">All done. Your manager will sign it off.</div>`}</a>`;
}

// ---------- All staff (admins): RAG, wording, plan and overdue actions for everyone ----------
export async function staffAuditPage({ app, api, residents }) {
  style();
  const [w, plans] = await Promise.all([api("/api/workers"), api("/api/staffplans")]);
  const names = [...new Set([...(w.rows ?? []).map((x) => x.worker), ...Object.keys(plans)])];
  const RANK = { RED: 0, AMBER: 1, GREEN: 2 }, PRANK = { overdue: 0, "ready to sign off": 1, "on track": 2, "no plan": 3, "signed off": 4 };
  const rows = names.map((n) => { const a = w.rows.find((x) => x.worker === n) ?? {}, wd = workerWording(n, residents), p = plans[n] ?? { status: "no plan", done: 0, total: 0, overdue: 0 };
    return { n, rag: a.rag ?? null, avg: a.avg ?? null, wording: wd.avg, wordingRag: wd.rag, plan: p, overdue: (a.overdue ?? 0) + p.overdue }; });
  const COLS = [["n", "Worker", (x) => x.n], ["rag", "Audit rating", (x) => RANK[x.rag] ?? 3], ["avg", "Average score", (x) => x.avg ?? 99], ["wording", "Wording score", (x) => x.wording ?? 99], ["plan", "Action plan", (x) => PRANK[x.plan.status] ?? 5], ["overdue", "Overdue actions", (x) => -x.overdue]];
  const st = { by: "rag", dir: 1 };
  const draw = () => {
    const get = COLS.find((c) => c[0] === st.by)[2];
    rows.sort((x, y) => { const a = get(x), b = get(y); return (typeof a === "string" ? a.localeCompare(b) : a - b) * st.dir || x.n.localeCompare(y.n); });
    app.innerHTML = `<div class="tm-head"><div><p class="tm-k">Audits</p><h1>All staff audit summary</h1><p class="muted">Every support worker: worker audit rating and score (last 8 weeks), note wording score out of 7, action plan and overdue actions (on residents' files and on their plan). Checked in code, no AI.</p></div>
      <div class="tm-acts no-print"><a class="btn ghost" href="#/workers">Workers</a><button type="button" class="btn ghost" id="sp-pdf">Download PDF</button><button type="button" class="btn ghost" id="sp-csv">Download CSV</button></div></div>
      <div class="card tm-card"><table class="tm-tbl tm-link tm-sort sp-tbl"><caption class="sr">Sort by pressing a column heading</caption><thead><tr>${COLS.map(([k, l]) => `<th scope="col" aria-sort="${st.by === k ? (st.dir > 0 ? "ascending" : "descending") : "none"}"><button type="button" data-sort="${k}">${l}${st.by === k ? (st.dir > 0 ? " ▲" : " ▼") : ""}</button></th>`).join("")}</tr></thead><tbody>
      ${rows.map((x) => `<tr><td><a class="tm-name" href="#/worker/${enc(x.n)}">${esc(x.n)}</a></td><td data-l="Audit rating">${x.rag ? `<span class="pill ${x.rag}">${x.rag}</span>` : `<span class="pill soft">No residents</span>`}</td><td data-l="Average score">${x.avg == null ? "–" : `${x.avg}/20`}</td>
        <td data-l="Wording score">${x.wording == null ? "–" : `<span class="pill ${x.wordingRag}">${x.wording}/7 ${x.wordingRag}</span>`}</td><td data-l="Action plan">${statusPill(x.plan.status)}${x.plan.total && x.plan.status !== "signed off" ? ` <span class="muted">${x.plan.done} of ${x.plan.total}</span>` : ""}</td><td data-l="Overdue actions">${x.overdue ? `<b class="bad">${x.overdue}</b>` : 0}</td></tr>`).join("") || `<tr><td colspan="6" class="muted">No workers yet.</td></tr>`}</tbody></table></div>`;
    app.querySelectorAll("[data-sort]").forEach((b) => (b.onclick = () => { st.dir = st.by === b.dataset.sort ? -st.dir : 1; st.by = b.dataset.sort; draw(); app.querySelector(`[data-sort="${st.by}"]`).focus(); }));
    app.querySelector("#sp-pdf").onclick = () => downloadPdf(`All staff audit summary - ${new Date().toISOString().slice(0, 10)}`, htmlToBlocks(app), FOOT);
    app.querySelector("#sp-csv").onclick = () => downloadCsv(`All staff audit summary - ${new Date().toISOString().slice(0, 10)}`, htmlToBlocks(app));
  };
  draw();
}
