// The Help page (#/help): short guides for the signed-in person's role first, a search box, and demo-only practice examples.
import { guidesFor, ROLE_NAMES, GROUP_OF, fill } from "/help.js";
import { walkthroughHtml, wireWalkthrough } from "/walkthrough.js";
import { playWalk } from "/walk.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function helpPage(app, { user, canOpen, residents }) {
  const u = user(), mine = residents.filter((r) => u.role !== "worker" || r.worker === u.name);
  const shown = guidesFor(u.role, (page, id) => canOpen(u.role, page, id));
  // A "Show me" link needs a real resident: the first one this person can see. Demo practice names its own.
  const href = (g, r) => fill(g.go, (r ?? mine[0] ?? residents[0])?.id);
  const byName = (n) => residents.find((r) => r.name === n);
  const card = (g) => {
    const t = u.demo && g.tryIt && byName(g.tryIt.resident);
    return `<details class="card help-g" data-k="${esc([g.title, ...g.steps].join(" ").toLowerCase())}"><summary><b>${esc(g.title)}</b></summary>
    <ol class="help-steps">${g.steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>
    <div class="row"><a class="btn" href="${esc(href(g))}">Show me</a>${g.walk ? `<button type="button" class="btn ghost" data-walk="${esc(g.title)}">▶ Play walkthrough</button>` : ""}</div>
    ${t ? `<div class="help-try"><h3>Try it on a demo resident</h3><p>${esc(g.tryIt.intro.replace("{name}", g.tryIt.resident))}</p>
      <dl>${g.tryIt.answers.map(([q, a]) => `<dt>${esc(q)}</dt><dd>${esc(a)}</dd>`).join("")}</dl>
      <p class="muted">Made-up practice answers. Copy them or use your own words.</p>
      <a class="btn ghost" href="${esc(fill(g.tryIt.go ?? g.go, t.id))}">Practise with ${esc(g.tryIt.resident)}</a></div>` : ""}</details>`;
  };
  const order = [GROUP_OF[u.role], ...Object.keys(ROLE_NAMES).filter((k) => k !== GROUP_OF[u.role])]; // your own role first
  const groups = order.map((k) => [k, shown.filter((g) => (g.group === "any" ? GROUP_OF[u.role] : g.group) === k)]).filter(([, list]) => list.length);
  app.innerHTML = `<div class="tk-hhead"><p class="au-k">How to do things in Pathway</p><h1>Help</h1><p class="muted">Short guides. Tap one to open it, then tap <b>Show me</b> to go to that screen, or <b>Play walkthrough</b> to watch how on the real screens.</p>${document.querySelector(".asst-fab:not([hidden])") ? `<button type="button" class="btn help-ask" data-help-ask>✨ Ask the AI</button><p class="muted">Quickest: ask in your own words. It knows the page you are on.</p>` : ""}</div>
    <a class="card gs-link" href="#/goodsupport"><b>How to give good support</b><span class="muted">What SEA is, putting the person first, showing what changed, and the rules with their sources.</span></a>
    <label class="sr" for="help-q">Search the guides</label><div class="tk-search"><svg class="ico" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg><input id="help-q" type="search" placeholder="Search, for example: late entry" autocomplete="off"></div>
    <p class="muted" id="help-n" role="status"></p>
    ${groups.map(([k, list]) => `<section class="help-sec"><h2>${esc(ROLE_NAMES[k])}</h2>${list.map(card).join("")}</section>`).join("")}`;
  // People who write notes also get the demo video and the picture walkthrough of a session, above the guides.
  const writes = ["worker", "manager", "auditor", "admin"].includes(u.role);
  if (writes) { (app.querySelector(".tk-hhead") ?? app.querySelector("h1 + p")).insertAdjacentHTML("afterend", walkthroughHtml()); wireWalkthrough(app, true); }
  app.querySelector("[data-help-ask]")?.addEventListener("click", () => { const f = document.querySelector(".asst-fab:not([hidden])"); if (f?.getAttribute("aria-expanded") !== "true") f?.click(); });
  app.querySelectorAll("[data-walk]").forEach((b) => (b.onclick = () => playWalk(shown.find((g) => g.title === b.dataset.walk))));
  const q = app.querySelector("#help-q");
  q.oninput = () => {
    const words = q.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    let n = 0;
    app.querySelectorAll(".help-g").forEach((d) => { const hit = words.every((w) => d.dataset.k.includes(w)); d.hidden = !hit; d.open = !!words.length && hit; n += hit; });
    app.querySelectorAll(".help-sec").forEach((s) => (s.hidden = !s.querySelector(".help-g:not([hidden])")));
    app.querySelector("#help-n").textContent = words.length ? (n ? `${n} ${n === 1 ? "guide" : "guides"} found` : "No guides found. Try other words, or ask your manager.") : "";
  };
  if (!shown.length) app.insertAdjacentHTML("beforeend", `<div class="card muted">No guides for your role yet. Ask your manager or admin.</div>`);
}
