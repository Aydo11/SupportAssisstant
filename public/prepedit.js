// Get ready: "Change this plan". The worker can reword it, have it made again, or set the AI's draft aside, and see what it came from.
// Once the visit has started the plan stays as it is (server.js checks too).
const CUT = 300;

// The records a plan was made from: what context() in server.js gives the AI, by name and date. notes: signed notes, oldest first.
export function usedRecords(r, notes, open = []) {
  const doc = (k, what) => (String(r.documents?.[k] ?? "").trim() ? [{ what }] : []);
  return [...notes.slice(-3).reverse().map((n) => ({ what: "Visit note", date: n.date, noteId: n.id })), ...(open.length ? [{ what: `${open.length} open next step${open.length === 1 ? "" : "s"}` }] : []),
    ...doc("plan", "Support plan"), ...doc("risk", "Risk assessment"), ...doc("needs", "Needs assessment"), ...(String(r.preferences ?? "").trim() ? [{ what: "What they prefer" }] : [])];
}
// The worker's own wording. A box left empty keeps what was there, so no question (a risk check-in is one) can be dropped by accident.
export function editPrep(p, b, who, at) {
  const t = (x) => String(x ?? "").replace(/\s+/g, " ").trim().slice(0, CUT);
  const questions = (p.questions ?? []).map((q, i) => { const text = t(b.questions?.[i]); return text && text !== q.text ? { ...q, text, own: true } : q; });
  return { ...p, plannedOutcome: t(b.plannedOutcome) || p.plannedOutcome, questions, edited: { by: who, at } };
}

export const prepTools = (r, p, { esc, nice }) => (r.archived || r.session ? "" : `<details class="vs-fold gr-edit" id="gr-edit"><summary><h2>Change this plan</h2></summary><div class="vs-fold-b">
  ${p.made?.how === "plain" ? `<p class="muted">You set the AI's plan aside. This is the plain plan, made from the file.</p>` : ""}${p.edited ? `<p class="muted">Changed by ${esc(p.edited.by)}, ${esc(nice(p.edited.at.slice(0, 10)))}.</p>` : ""}
  <form id="gr-edit-f" data-no-boxai><label for="ge-out">What good looks like</label><textarea id="ge-out" rows="2" maxlength="${CUT}">${esc(p.plannedOutcome ?? "")}</textarea>
  ${(p.questions ?? []).map((q, i) => `<label for="ge-q${i}">Question ${i + 1}</label><textarea id="ge-q${i}" data-ge-q rows="2" maxlength="${CUT}">${esc(q.text)}</textarea>`).join("")}
  <div class="row"><button class="btn">Save changes</button></div></form>
  <div class="row"><button type="button" class="btn ghost" data-ge="remake">Make it again</button>${p.made?.how === "ai" ? `<button type="button" class="btn ghost" data-ge="plainPlan">Use the plain plan</button>` : ""}</div>
  <p class="muted">Both keep the same focus and replace your changes.</p><div id="ge-msg" role="status"></div>
  ${p.sources?.length ? `<h3>Made from</h3><ul class="gr-from">${p.sources.map((s) => `<li>${s.noteId ? `<a href="#/visit/${esc(r.id)}/${esc(s.noteId)}">${esc(s.what)}, ${esc(nice(s.date))}</a>` : esc(s.what)}</li>`).join("")}</ul>` : ""}
</div></details>`);
// again(): draw the page once more. body: what every prepare call sends.
export function wirePrepTools(app, r, { api, toast, again, body, aiWorking }) {
  const f = app.querySelector("#gr-edit-f"), msg = app.querySelector("#ge-msg");
  if (!f) return;
  const go = async (b, path, send, said) => { b.disabled = true; if (path === "/api/prepare") aiWorking(msg, ["Keeping the same focus…"], { compact: true });
    try { await api(path, { id: r.id, ...send }); toast(said); again(); } catch (e) { b.disabled = false; msg.textContent = e.message; } };
  f.onsubmit = (e) => { e.preventDefault(); go(f.querySelector("button"), "/api/prep/edit", { plannedOutcome: f.querySelector("#ge-out").value, questions: [...f.querySelectorAll("[data-ge-q]")].map((x) => x.value) }, "Plan changed"); };
  app.querySelectorAll("[data-ge]").forEach((b) => { b.onclick = () => go(b, "/api/prepare", { ...body, [b.dataset.ge]: true }, b.dataset.ge === "remake" ? "Made again. The focus is the same." : "Using the plain plan"); });
}
