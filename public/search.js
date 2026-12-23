// One global search (Ctrl/Cmd+K or the search icon): instant keyword search in code, then "Ask AI" turns the question
// into a filter that code runs, so every result is a real record. Also "Ask about this resident" on the resident page.
import { esc, post, who, checkThis, spinner, jump } from "/aiui.js";
import MiniSearch from "/vendor/minisearch.js";
import { buildIndex, findLocal, LOCAL_KIND } from "/findlocal.js";
import { GUIDES } from "/help.js";

const KIND = { resident: "Residents", note: "Notes", proof: "Proofs", flag: "Flags" };
// Searched on this device as you type (findlocal.js), from the lists the app has already loaded for this person.
// app.js hands over residents and properties as it loads them; staff and services come from their own pages' calls.
const data = {};
let ix = null;
export const searchData = (part) => { Object.assign(data, part); ix = null; };
const getList = (path, key) => fetch(path).then((r) => (r.ok ? r.json() : {})).then((x) => x[key] ?? (Array.isArray(x) ? x : [])).catch(() => []);
async function localIndex() {
  if (!data.properties) data.properties = await getList("/api/properties");
  if (!data.staff) data.staff = await getList("/api/staff", "staff"); // refused for a worker: an empty list
  if (!data.services) data.services = await getList("/api/services", "services");
  return (ix ??= buildIndex(MiniSearch, { ...data, guides: GUIDES.filter((g) => g.roles.includes(who().role)) }));
}
const EXAMPLES = ["residents with no GP registration", "Alex's last money session", "notes written late this month", "all safeguarding flags at 10 Example Street"];
const dlg = document.createElement("dialog");
dlg.className = "search-dlg";
dlg.setAttribute("aria-label", "Search");
dlg.innerHTML = `<form method="dialog" class="search-top"><label class="sr" for="gq">Search residents, properties, staff, services, help guides, notes, proofs and flags</label>
  <input id="gq" type="search" placeholder="Search, or ask in plain English" autocomplete="off"><button class="btn sm" id="gq-ai" type="button">Ask the AI</button><button class="icon-btn" value="close" aria-label="Close search">✕</button></form>
  <div class="search-body" aria-live="polite"></div>`;
document.body.append(dlg);
const input = dlg.querySelector("#gq"), body = dlg.querySelector(".search-body");

const links = () => `<div class="row search-links"><a href="#/digest">Due this week</a>${["manager", "auditor", "admin"].includes(who().role) ? '<a href="#/ailog">AI activity log</a>' : ""}</div>`;
const welcome = () => `<div class="muted">Type to search as you go. Press <b>Ask the AI</b> (or Enter) to ask in plain English, for example:</div>
  <div class="chips">${EXAMPLES.map((x) => `<button type="button" class="pill soft ex">${esc(x)}</button>`).join("")}</div>${links()}`;
// What to highlight on the page a result opens: the exact sentence of a note, a proof's name, flagged words.
const hlFor = (x) => (x.kind === "note" ? x.snippet : x.kind === "proof" ? x.title : x.kind === "flag" ? x.quote : "");
function list(res) {
  if (res.anonymised) return `<div class="card"><b>${res.total} records</b><div class="chips">${Object.entries(res.counts).map(([k, n]) => `<span class="pill soft">${KIND[k]} ${n}</span>`).join("")}</div>
    <div class="muted">Residents (initials only): ${esc(res.initials.join(", ") || "none")}. The RSL sees counts and anonymised initials only.</div></div>`;
  if (!res.length) return "";
  return Object.entries(KIND).map(([k, label]) => { const xs = res.filter((x) => x.kind === k); return xs.length ? `<div class="label">${label}</div>${xs.map((x) => `<a class="hit-row" href="${esc(x.href)}" data-hl="${esc(hlFor(x))}"><b>${esc(x.title)}</b><span class="muted">${esc(x.snippet || x.text).slice(0, 180)}</span></a>`).join("")}` : ""; }).join("");
}
let t, seq = 0;
const localList = (hits) => Object.entries(LOCAL_KIND).map(([k, label]) => { const xs = hits.filter((x) => x.kind === k); return xs.length ? `<div class="label">${label}</div>${xs.map((x) => `<a class="hit-row" href="${esc(x.href)}" data-hl="${esc(x.hl ?? "")}"><b>${esc(x.title)}</b><span class="muted">${esc(x.text).slice(0, 180)}</span></a>`).join("")}` : ""; }).join("");
async function instant() {
  const q = input.value.trim(), n = ++seq;
  if (!q) return (body.innerHTML = welcome());
  const mine = localList(findLocal(await localIndex(), q));
  if (n !== seq) return;
  body.innerHTML = mine || '<div class="muted">Searching notes, proofs and flags…</div>';
  // Notes, proofs and flags are searched on the server, as before. Residents are already listed above when the app has them.
  try { const { results } = await post("/api/search", { q }); if (n !== seq) return;
    const more = list(Array.isArray(results) && data.residents ? results.filter((x) => x.kind !== "resident") : results);
    body.innerHTML = mine + more || `<div class="search-none"><p><b>Nothing found for “${esc(q)}”.</b></p><p class="muted">Check the spelling, or ask in your own words.</p><button type="button" class="btn sm" data-ask-ai>Ask the AI instead</button></div>`;
  } catch (e) { body.innerHTML = mine + `<div class="alert">${esc(e.message)}</div>`; }
}
async function askAI() {
  const q = input.value.trim(), n = ++seq;
  if (!q) return input.focus();
  body.innerHTML = spinner("Working out what you're asking…");
  try {
    const { filter: f, results } = await post("/api/search", { q, ai: true });
    if (n !== seq) return;
    const read = [KIND[f.kind], f.resident && `resident ${f.resident}`, f.property && `at ${f.property}`, f.worker && `worker ${f.worker}`, f.words.length && `with "${f.words.join(", ")}"`, f.without.length && `without "${f.without.join(", ")}"`,
      (f.from || f.to) && `${f.from || "start"} to ${f.to || "today"}`, f.late && "written late", f.flagType !== "any" && f.flagType, f.flagStatus !== "any" && f.flagStatus, f.latest && "latest only"].filter(Boolean);
    body.innerHTML = `<div class="ai-read"><div class="label">AI read your question as</div><div class="chips">${read.map((x) => `<span class="pill">${esc(x)}</span>`).join("")}</div><div class="muted">${esc(f.explain)}</div></div>
      ${list(results) || `<p class="muted">Nothing on file matches that. Try other words, or a resident's name.</p>`}${checkThis("These results come from the records on file, filtered by code. Open each one to check it.")}`;
  } catch (e) { body.innerHTML = `<div class="alert" role="alert">${esc(e.message)}</div>`; }
}
export function openSearch() {
  if (dlg.open) return input.focus();
  dlg.showModal();
  input.select();
  if (!input.value) body.innerHTML = welcome();
}
input.addEventListener("input", () => { clearTimeout(t); t = setTimeout(instant, 150); });
input.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); askAI(); } });
dlg.querySelector("#gq-ai").onclick = askAI;
body.addEventListener("click", (e) => {
  const ex = e.target.closest(".ex"), a = e.target.closest("a");
  if (ex) { input.value = ex.textContent; askAI(); }
  if (e.target.closest("[data-ask-ai]")) askAI();
  if (a) { e.preventDefault(); dlg.close(); jump(a.getAttribute("href"), a.dataset.hl); }
});
dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); }); // click outside closes
addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openSearch(); } });
document.addEventListener("click", (e) => { if (e.target.closest(".search-btn")) openSearch(); });

// ---------- Ask about this resident: answers only from the file, with sources, or says it doesn't know ----------
// Sits on the resident's Assistant tab, under the chat. slot: the element to fill.
export function askResident(slot, r) {
  if (who().role === "rsl" || !slot) return;
  const app = slot;
  slot.innerHTML = `<form class="card ask-res" id="ask-res"><label for="ar-q"><b>Quick question about ${esc(r.name.split(" ")[0])}</b> <span class="muted">One answer, only from this file, with links to the notes it came from.</span></label>
    <div class="row ask-row"><input id="ar-q" placeholder="e.g. Is ${esc(r.name.split(" ")[0])} registered with a GP?" autocomplete="off"><button class="btn">Ask</button></div><div class="ar-out" aria-live="polite"></div></form>`;
  const form = app.querySelector("#ask-res"), out = form.querySelector(".ar-out");
  form.onsubmit = async (e) => {
    e.preventDefault();
    const question = form.querySelector("#ar-q").value.trim();
    if (!question) return;
    out.innerHTML = spinner("Reading the file…");
    try {
      const a = await post("/api/ask", { id: r.id, question });
      out.innerHTML = `<div class="ai-answer${a.known ? "" : " unknown"}">${a.known ? "" : '<div class="label">Not known from the file</div>'}${esc(a.answer)}</div>
        ${a.sources.length ? `<div class="label">Sources</div>${a.sources.map((s) => `<a class="hit-row" href="#/visit/${r.id}/${esc(s.noteId)}" data-hl="${esc(s.quote)}"><b>${esc(r.notes.find((n) => n.id === s.noteId)?.date ?? s.noteId)}</b><span class="muted">"${esc(s.quote)}"</span></a>`).join("")}` : ""}
        ${checkThis(a.known ? "Open the source notes and check the answer before you act on it." : "The AI does not guess. Check the notes or ask the key worker.")}`;
      out.querySelectorAll("a[data-hl]").forEach((l) => (l.onclick = (ev) => { ev.preventDefault(); jump(l.getAttribute("href"), l.dataset.hl); }));
    } catch (err) { out.innerHTML = `<div class="alert" role="alert">${esc(err.message)}</div>`; }
  };
}
