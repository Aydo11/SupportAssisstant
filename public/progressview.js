// Progress: the profile section (staff), the team view by worker (managers, auditors, admins), and the growth tree's settings.
// Every figure is counted in code from signed notes (outcomes.js). The tree's facts are here as plain numbers too.
import { stepEvents, independence, independenceLine, progress, progressFlags, goalStory, treeParts, treeOn, WINDOWS, TEAM_SORTS, MIN_STEPS } from "./outcomes.js";
import { treeHtml, growthPlus, residentViewHtml, growIn, countsOf } from "./growth.js";
import { streaksOn, certsOn, certChoices, certHtml } from "./growthplus.js";
import { printDoc } from "./actions.js";
import { ask } from "./ask.js";
import { exportBlocks } from "./pdfwrite.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const nice = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const firstOf = (r) => r.name.split(" ")[0];
const noteHref = (r) => (id) => `#/visit/${r.id}/${id}`;
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
// A bar for the share done alone. The words beside it say the same, so the bar is hidden from screen readers.
const bar = (x) => `<div class="pg-bar" aria-hidden="true"><span style="width:${x.enough ? Math.round(x.share * 100) : 0}%"></span></div>`;
const TREND_WORD = { up: "Up", down: "Down", same: "Same" };

export function progressPanel(r, { today, canEdit }) {
  const f = firstOf(r), ev = stepEvents(r), items = progress(r, today, ev), flags = progressFlags(r, today, items, ev), parts = treeParts(r, ev);
  const all = items.reduce((t, it) => ({ alone: t.alone + it.by.alone, together: t.together + it.by.together, worker: t.worker + it.by.worker, unknown: t.unknown + it.by.unknown }), { alone: 0, together: 0, worker: 0, unknown: 0 });
  const ind = `<section class="card pg-ind" aria-labelledby="pg-ind-h"><h2 id="pg-ind-h">Doing it alone</h2>
    <div class="muted">Steps done, from signed notes only: session steps and last time's next steps. ${MIN_STEPS} or more are needed to give a share.</div>
    ${WINDOWS.map((w) => { const x = independence(ev, today, w); return `<div class="pg-win"><div class="label">Last ${w} weeks</div><div>${esc(independenceLine(f, x))}</div>${x.enough ? bar(x) : ""}</div>`; }).join("")}
    <div class="muted">All steps done since moving in: ${all.alone} alone, ${all.together} together, ${all.worker} by staff${all.unknown ? `, ${all.unknown} with no "who" on the note` : ""}.
    The things ${esc(f)} now does alone, word for word, are on the <a href="#/residents/${esc(r.id)}/overview">Summary</a>.</div></section>`;
  const flagCard = flags.length ? `<section class="card warn" aria-labelledby="pg-fl-h"><h2 id="pg-fl-h">Where progress needs a look <span class="count">${flags.length}</span></h2><ul class="rpo-list">${flags.map((x) => `<li>${esc(x.text)}</li>`).join("")}</ul></section>` : "";
  // From start to now: where it started, the support given, what they now do alone, what is left. The newest 3 of each.
  const some = (list, line, none) => (list.length ? `<ul>${list.slice(0, 3).map((x) => `<li>${line(x)}</li>`).join("")}</ul>${list.length > 3 ? `<span class="muted">and ${list.length - 3} more in the notes</span>` : ""}` : `<span class="muted">${none}</span>`);
  const HOW = { together: "done together", worker: "done by staff" };
  const story = (it) => {
    const s = goalStory(r, it.name, ev), src = (x) => `${esc(x.text)} ${HOW[x.how] ? `<span class="muted">(${HOW[x.how]})</span> ` : ""}<a class="muted" href="${noteHref(r)(x.noteId)}">${esc(nice(x.date))}</a>`, was = it.scores[0];
    return `<dl class="pg-story"><div><dt>Where it started</dt><dd>${[was && `Risk ${was.score}/10 on ${esc(nice(was.date))}.`, s.start && `First session: ${src(s.start)}`].filter(Boolean).join(" ") || '<span class="muted">No session on it yet.</span>'}</dd></div>
      <div><dt>Support given</dt><dd>${some(s.support, src, "None recorded yet.")}</dd></div>
      <div><dt>What ${esc(f)} now does alone</dt><dd>${some(s.alone, src, "Nothing recorded yet.")}</dd></div>
      <div><dt>What is left</dt><dd>${some(s.left, (x) => `${esc(x.text)} <span class="muted">${[x.who, x.due && `by ${nice(x.due)}`].filter(Boolean).map(esc).join(", ")}</span>`, "No open steps.")}</dd></div></dl>`;
  };
  const itemCard = (it) => it.sessions || it.done || it.scores.length > 1 ? `<div class="pg-item"><div class="row between"><h3>${esc(it.name)}</h3>${it.kind === "risk" ? `<span class="pill soft">Risk ${it.score}/10</span>` : `<span class="pill soft">Goal</span>`}</div>
    <div>${plural(it.sessions, "session")}${it.last ? `, last ${esc(nice(it.last))}` : ""}. Steps: ${it.agreed} agreed, ${it.done} done (${it.by.alone} alone, ${it.by.together} together, ${it.by.worker} by staff${it.by.unknown ? `, ${it.by.unknown} not said` : ""})${it.failed ? `, ${it.failed} not done yet` : ""}${it.declined ? `, ${it.declined} declined` : ""}.</div>
    ${it.scores.length ? `<div class="muted">Risk score over time: ${it.scores.map((s) => `${s.score}/10 (${esc(nice(s.date))})`).join(" → ")}</div>` : ""}
    ${story(it)}
    ${it.outcomes.length ? `<details><summary>${plural(it.outcomes.length, "outcome")} reached</summary><ul class="rpo-list">${[...it.outcomes].reverse().map((o) => `<li>${esc(o.text)} <a class="muted" href="${noteHref(r)(o.noteId)}">${esc(nice(o.date))}</a></li>`).join("")}</ul></details>` : `<div class="muted">No outcome reached yet.</div>`}</div>`
    : `<div class="pg-item pg-none"><b>${esc(it.name)}</b> <span class="muted">No sessions or steps on this yet.</span></div>`;
  const tree = treeCard(r, parts, canEdit, today);
  return `<div data-sheets></div>${ind}${flagCard}<section class="card" aria-labelledby="pg-items-h"><h2 id="pg-items-h">Each goal and risk</h2>${items.map(itemCard).join("") || `<div class="muted">No risks or goals on file yet.</div>`}</section>${tree}`;
}

// The tree card: the picture (when on), the same facts as numbers, the on/off switch and the milestones.
function treeCard(r, parts, canEdit, today) {
  const f = firstOf(r), on = treeOn(r), g = r.growth ?? {}, waiting = (g.awards ?? []).filter((a) => !a.given);
  const notes = [...(r.notes ?? [])].filter((n) => n.contact !== "Missed").sort((a, b) => String(b.date).localeCompare(a.date)).slice(0, 12);
  const numbers = `<div class="muted">As numbers: ${plural(parts.leaves.length, "step")} done alone, ${plural(parts.branches.length, "outcome")} reached, ${plural(parts.flowers.length, "milestone")} given. It only grows from signed notes and never loses anything.</div>`;
  return `<section class="card pg-tree" aria-labelledby="pg-tree-h"><div class="row between wrap"><h2 id="pg-tree-h">${esc(f)}'s growth tree</h2>
    ${canEdit ? `<button type="button" class="btn" id="gt-me-open">Show ${esc(f)} their progress</button>` : ""}</div>
    <fieldset class="gt-set"><legend>What ${esc(f)} sees</legend>${[["gt-on", "Their tree", on], ["gt-streaks", "Streaks", streaksOn(r)], ["gt-certs", "Certificates", certsOn(r)]].map(([id, l, x]) => canEdit
      ? `<label class="check"><input type="checkbox" id="${id}"${x ? " checked" : ""}> ${l}</label>` : `<span>${l}: <b>${x ? "On" : "Off"}</b></span>`).join("")}
      <div class="muted">Some adults find these childish. Ask ${esc(f)}. Turning one off loses nothing.</div></fieldset>
    ${on ? treeHtml(parts, { who: `${f}'s`, first: f, noteHref: noteHref(r), extra: growthPlus(r, today, parts) }) : `<p>Off. Ask ${esc(f)} first: some people like seeing it grow, some adults find it childish. It is their choice, and they can change their mind.</p>`}
    ${numbers}
    <h3>Milestones ${esc(f)} chose</h3><div class="muted">A flower grows when a signed note shows it happened. Set them together, in ${esc(f)}'s words.</div>
    ${waiting.length ? `<ul class="pg-awards">${waiting.map((a) => `<li><span>${esc(a.text)} <span class="muted">set by ${esc(a.by)}</span></span>${canEdit ? `<span class="row wrap"><label class="sr" for="gt-n-${a.id}">Signed note that shows it</label><select id="gt-n-${a.id}"><option value="">Pick the signed note…</option>${notes.map((n) => `<option value="${esc(n.id)}">${esc(nice(n.date))}: ${esc(String(n.title || n.text || "").slice(0, 50))}</option>`).join("")}</select>
      <button type="button" class="btn sm" data-give="${a.id}">Give award</button><button type="button" class="btn ghost sm" data-drop="${a.id}">Remove</button></span>` : ""}</li>`).join("")}</ul>` : `<div class="muted">None waiting.</div>`}
    ${certsOn(r) ? certList(r, canEdit) : ""}
    ${canEdit ? `<form class="row wrap" id="gt-add"><label class="sr" for="gt-text">New milestone</label><input id="gt-text" maxlength="80" placeholder="e.g. Opened my own post for a month"><button class="btn ghost sm">Add milestone</button></form>` : ""}</section>`;
}

// Certificates: one for each goal reached or milestone award given. The worker confirms before one is made; then it prints.
function certList(r, canEdit) {
  const made = r.growth?.made ?? [], list = certChoices(r);
  return `<h3>Certificates</h3><div class="muted">For a goal reached or a milestone given. Useful for move-on or job applications. First name only.</div>
    ${list.length ? `<ul class="pg-awards">${list.map((c) => { const m = made.find((x) => x.key === c.key); return `<li><span>${esc(c.what)} <span class="muted">${esc(nice(c.date))}</span></span>
      ${m ? `<button type="button" class="btn ghost sm" data-print="${esc(m.id)}" aria-label="Print certificate: ${esc(c.what)}">Print certificate</button>` : canEdit ? `<button type="button" class="btn ghost sm" data-cert="${esc(c.key)}" aria-label="Make certificate: ${esc(c.what)}">Make certificate</button>` : ""}</li>`; }).join("")}</ul>`
    : `<div class="muted">Nothing yet. A certificate can be made once a goal is reached at a quarterly review, or a milestone is given.</div>`}`;
}

export function wireProgress(root, r, { api, toast, fail, redraw }) {
  const send = (b, msg) => api("/api/growth", { id: r.id, ...b }).then(() => { toast(msg); redraw(); }, fail);
  const f = firstOf(r), printCert = (m) => printDoc(`Certificate ${f} ${m.date}`, certHtml(r, m));
  root.querySelector("#gt-on")?.addEventListener("change", (e) => send({ op: "on", on: e.target.checked }, e.target.checked ? "Tree on" : "Tree off. Nothing is lost."));
  for (const k of ["streaks", "certs"]) root.querySelector(`#gt-${k}`)?.addEventListener("change", (e) => send({ op: "set", key: k, on: e.target.checked }, `${k === "streaks" ? "Streaks" : "Certificates"} ${e.target.checked ? "on" : "off. Nothing is lost."}`));
  root.querySelectorAll("[data-print]").forEach((b) => (b.onclick = () => printCert(r.growth.made.find((m) => m.id === b.dataset.print))));
  root.querySelectorAll("[data-cert]").forEach((b) => (b.onclick = async () => {
    const c = certChoices(r).find((x) => x.key === b.dataset.cert);
    if (!(await ask({ title: "Make a certificate?", text: `For ${f}: ${c.what} (${nice(c.date)}).\nIt shows ${f}'s first name, what they achieved, the date and Valor Housing. It is kept on file and can be printed again.`, ok: "Make certificate" }))) return;
    try { const g = await api("/api/growth", { id: r.id, op: "cert", key: c.key }); r.growth = g; printCert(g.made.at(-1)); redraw(); } catch (e) { fail(e); }
  }));
  // Their own view: full screen, read-only, with a clear Exit. Opening it is logged. Parts new since they last saw the tree grow in.
  root.querySelector("#gt-me-open")?.addEventListener("click", async () => {
    try { await api("/api/growth", { id: r.id, op: "view" }); } catch (e) { return fail(e); } // not logged: not shown
    const d = document.createElement("dialog");
    d.className = "lv-show gt-me-dlg"; d.setAttribute("aria-labelledby", "gt-me-h");
    d.innerHTML = residentViewHtml(r);
    document.body.append(d);
    d.querySelector("[data-exit]").onclick = () => d.close();
    d.onclose = () => d.remove();
    d.showModal(); d.querySelector("[data-exit]").focus();
    if (r.growth?.on) { growIn(d); const c = countsOf(treeParts(r), r); r.growth = { ...r.growth, seen: c }; api("/api/growth", { id: r.id, op: "seen", ...c }).catch(() => {}); }
  });
  root.querySelector("#gt-add")?.addEventListener("submit", (e) => { e.preventDefault(); send({ op: "add", text: root.querySelector("#gt-text").value }, "Milestone added"); });
  root.querySelectorAll("[data-give]").forEach((b) => (b.onclick = () => { const note = root.querySelector(`#gt-n-${b.dataset.give}`).value; if (!note) return toast("Pick the signed note that shows it happened."); send({ op: "give", award: b.dataset.give, note }, "Award given"); }));
  root.querySelectorAll("[data-drop]").forEach((b) => (b.onclick = () => send({ op: "remove", award: b.dataset.drop }, "Milestone removed")));
}

// ---------- Team view (#/progress): by worker, sortable, one page at a time from the server ----------
export async function teamProgressPage({ app, api, query = "" }) {
  const q = new URLSearchParams(query), weeks = q.get("weeks") || "8", sort = q.get("sort") || "worker", worker = q.get("worker") || "", page = q.get("page") || "1";
  const d = await api(`/api/progress?${new URLSearchParams({ weeks, sort, worker, page })}`);
  const link = (k) => `#/progress?${new URLSearchParams({ weeks, sort, worker, page, ...k })}`;
  const share = (x) => (x.enough ? `${Math.round(x.share * 100)}% <span class="muted">(${x.alone} of ${x.done})</span>` : `<span class="muted">Not enough yet (${x.done} done)</span>`);
  const was = (x) => (x.before.done >= MIN_STEPS ? `${x.before.alone} of ${x.before.done}` : "Not enough");
  app.innerHTML = `<div class="tm-head"><div><p class="tm-k">Team</p><h1>Progress by worker</h1><p class="muted">Steps done alone in signed notes, last ${d.weeks} weeks, against the ${d.weeks} weeks before. Counted in code, no AI. ${d.total.toLocaleString()} current tenants you can see.</p></div>
    <div class="tm-acts"><button type="button" class="btn ghost" data-exp="pdf">Download PDF</button><button type="button" class="btn ghost" data-exp="csv">Download CSV</button></div></div>
  <div class="card tm-tools"><div><span class="tm-lab" id="pg-weeks">Weeks</span><div class="tm-seg" role="group" aria-labelledby="pg-weeks">${WINDOWS.map((w) => `<a href="${link({ weeks: w, page: 1 })}"${String(w) === String(d.weeks) ? ' aria-current="true"' : ""}>${w} weeks</a>`).join("")}</div></div>
    <div><label class="tm-lab" for="pg-worker">Key worker</label><select id="pg-worker"><option value="">Everyone</option>${d.workers.map((w) => `<option${w === worker ? " selected" : ""}>${esc(w)}</option>`).join("")}</select></div>
    <div><label class="tm-lab" for="pg-sort">Sort by</label><select id="pg-sort">${Object.entries(TEAM_SORTS).map(([k, l]) => `<option value="${k}"${k === d.sort ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></div></div>
  <div class="card tm-card"><table class="tm-tbl tm-link pg-team"><caption class="sr">Tenants by key worker</caption><thead><tr><th scope="col">Tenant</th><th scope="col">Key worker</th><th scope="col">Done alone</th><th scope="col">${d.weeks} weeks before</th><th scope="col">Trend</th><th scope="col">Flags</th></tr></thead><tbody>
    ${d.rows.map((x) => `<tr><td><a class="tm-name" href="#/residents/${esc(x.id)}/progress">${esc(x.name)}</a></td><td data-l="Key worker">${esc(x.worker)}</td><td data-l="Done alone">${share(x)}</td><td data-l="${d.weeks} weeks before">${was(x)}</td><td data-l="Trend">${x.trend ? TREND_WORD[x.trend] : "–"}</td><td data-l="Flags">${x.flags.length ? `<details><summary>${plural(x.flags.length, "flag")}</summary><ul class="rpo-list">${x.flags.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></details>` : "0"}</td></tr>`).join("") || `<tr><td colspan="6" class="muted">No tenants to show.</td></tr>`}</tbody></table></div>
  ${d.pages > 1 ? `<nav class="row" aria-label="Pages">${d.page > 1 ? `<a class="btn ghost sm" href="${link({ page: d.page - 1 })}">Previous</a>` : ""}<span>Page ${d.page} of ${d.pages}</span>${d.page < d.pages ? `<a class="btn ghost sm" href="${link({ page: d.page + 1 })}">Next</a>` : ""}</nav>` : ""}`;
  const go = (k) => (location.hash = link({ ...k, page: 1 }));
  app.querySelector("#pg-worker").onchange = (e) => go({ worker: e.target.value });
  app.querySelector("#pg-sort").onchange = (e) => go({ sort: e.target.value });
  app.querySelectorAll("[data-exp]").forEach((b) => (b.onclick = async () => {
    const all = [], first = await api(`/api/progress?${new URLSearchParams({ weeks, sort, worker, page: 1 })}`);
    for (let p = 1; p <= first.pages; p++) all.push(...(p === 1 ? first : await api(`/api/progress?${new URLSearchParams({ weeks, sort, worker, page: p })}`)).rows);
    exportBlocks(b.dataset.exp, `progress-by-worker-${d.today}`, [{ h1: "Progress by worker" }, { p: `Steps done alone in signed notes, last ${d.weeks} weeks. ${d.today}.`, muted: true },
      { table: [["Tenant", "Key worker", "Done alone", "Steps done", `${d.weeks} weeks before`, "Trend", "Flags"], ...all.map((x) => [x.name, x.worker, String(x.alone), String(x.done), was(x), x.trend ? TREND_WORD[x.trend] : "", x.flags.join(" ")])] }]);
  }));
}
