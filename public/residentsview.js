// Residents page at scale (1,000+ tenants): the server filters, sorts and pages (GET /api/caseload, caseload.js);
// the filters live in the address, so the back button and links work. Saved views, bulk actions on ticked tenants,
// and a summary at the top when the list is one property or one worker.
import { ask } from "/ask.js";
import { downloadHtmlPdf } from "/pdfwrite.js";
import { raiseDialog } from "/requestsview.js";
import { canOpenPage, tint, emptyState } from "/shell.js";
import { sideHtml, sideWire, folderHead, roomsPanel, emptyRooms, pickFolder, FOLDER_EDITORS } from "/folderview.js";
import { holders, workerSelect } from "/staff.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const enc = encodeURIComponent;
const short = (d) => (d ? new Date(`${d}T12:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "2-digit" }) : "");
const plural = (n, w) => `${n.toLocaleString()} ${w}${n === 1 ? "" : "s"}`;
const LEADS = ["manager", "auditor", "admin"];
const REASONS = { "moved-on": "Moved on", evicted: "Evicted", abandoned: "Abandoned", other: "Other" };
// Filters kept in the address. page, size, sort, dir and group are how it is shown, not what is picked.
const FILTER_KEYS = ["q", "folder", "property", "prop", "provider", "worker", "team", "rag", "audit", "contact", "review", "risk", "request", "filter", "archived"];
const SHOW_KEYS = ["sort", "dir", "page", "size", "group", "view"];

const here = () => new URLSearchParams(location.hash.split("?")[1] ?? "");
const go = (q) => { location.hash = `#/residents${q.size ? `?${q}` : ""}`; };
// Change some filters; anything but the page sends you back to page 1.
const setQ = (changes) => {
  const q = here();
  if (!("page" in changes)) q.delete("page");
  for (const [k, v] of Object.entries(changes)) v === "" || v == null ? q.delete(k) : q.set(k, v);
  go(q);
};
const filterKey = (q) => FILTER_KEYS.filter((k) => q.get(k)).map((k) => `${k}=${q.get(k)}`).join("&");

// Older links (the sidebar, the badge) used ?filter=mine|red|stale|archived: turned into today's filters.
function legacy(q, me) {
  const f = q.get("filter"), map = { mine: ["worker", me], red: ["rag", "RED"], stale: ["contact", "7"], archived: ["archived", "1"] }[f];
  if (!map) return false;
  q.delete("filter"); q.set(...map);
  location.replace(`#/residents?${q}`);
  return true;
}

// Ticked tenants: kept while you page through the same filters; cleared when the filters change.
let picked = { key: null, ids: new Map(), all: false };

const WORD = { GREEN: "Green", AMBER: "Amber", RED: "Red" };
export const ragPill = (x) => (x.score == null ? `<span class="pill soft">Not audited</span>` : `<span class="pill ${x.rag}" title="Audited ${esc(short(x.auditDate))}">${WORD[x.rag] ?? ""} ${x.score}/20</span>`);
export const contactCell = (x) => (x.contact == null ? `<b class="bad">Never</b>` : x.contact >= 7 ? `<b class="bad">${x.contact} days ago</b>` : x.contact === 0 ? "Today" : `${x.contact} days ago`);
export const reviewCell = (x) => (x.archived ? "–" : x.reviewStatus === "overdue" ? `<b class="bad">Overdue ${esc(short(x.review))}</b>` : x.reviewStatus === "due" ? `<span class="warn-text">${esc(short(x.review))}</span>` : esc(short(x.review)) || "–");
// [heading, sort key, cell, CSV value]
const COLS = [
  ["Name", "name", (x) => (canOpenPage(USER.role, "residents", x.id) ? `<a href="#/residents/${esc(x.id)}">${esc(x.name)}</a>` : esc(x.name)) + `${x.requestOpen ? ` <span class="pill AMBER" title="Records request open">Request</span>` : ""}${x.riskNoPlan ? ` <span class="pill RED" title="${x.riskNoPlan} risk${x.riskNoPlan > 1 ? "s" : ""} scored 5+ with no plan">No risk plan</span>` : ""}`, (x) => x.name],
  ["Property", "property", (x) => (x.propertyId ? `<button type="button" class="link-btn" data-rooms="${esc(x.propertyId)}" aria-haspopup="dialog">${esc(x.property)}</button>` : esc(x.property || "–")), (x) => x.property],
  ["Room", "room", (x) => esc(x.room), (x) => x.room],
  ["Key worker", "worker", (x) => (x.worker ? `<a href="#/residents?worker=${enc(x.worker)}">${esc(x.worker)}</a>` : `<span class="pill AMBER">No key worker</span>`), (x) => x.worker || "No key worker"],
  ["Provider", "provider", (x) => esc(x.provider || "–"), (x) => x.provider],
  ["Audit", "score", ragPill, (x) => (x.score == null ? "Not audited" : `${x.score}/20 ${x.rag}`)],
  ["Last contact", "contact", contactCell, (x) => x.lastContact ?? "Never"],
  ["Next review", "review", reviewCell, (x) => `${x.review ?? ""}${x.reviewStatus ? ` (${x.reviewStatus})` : ""}`],
  ["Open actions", "actions", (x) => (x.actions ? `<b>${x.actions}</b>` : "0"), (x) => x.actions],
];
let USER = {};

const statCard = (label, big, sub = "") => `<div class="card stat"><div class="muted">${label}</div><div class="big">${big}</div>${sub ? `<div class="muted">${sub}</div>` : ""}</div>`;
const mix = (r) => `<span class="cl-mix">${["GREEN", "AMBER", "RED"].map((k) => `<span class="pill ${k}">${r[k]} ${k[0] + k.slice(1).toLowerCase()}</span>`).join("")}<span class="pill soft">${r.none} not audited</span></span>`;
const summaryCards = (s) => `<div class="grid stats cl-stats">${statCard("Tenants", s.tenants.toLocaleString())}${statCard("Average audit score", s.avg == null ? "–" : `${s.avg}/20`, mix(s.rag))}
  ${statCard("No contact 7+ days", s.noContact.toLocaleString(), `<a href="${link({ contact: "7" })}">Show them</a>`)}${statCard("Reviews", `${s.reviewsOverdue} overdue`, `${s.reviewsDue} due in 2 weeks · <a href="${link({ review: "overdue" })}">Show overdue</a>`)}
  ${statCard("Open actions", s.actions.toLocaleString(), `${s.riskNoPlan} with a risk 5+ and no plan`)}</div>`;
const link = (changes) => { const q = here(); q.delete("page"); for (const [k, v] of Object.entries(changes)) q.set(k, v); return `#/residents?${q}`; };

// One status word per row (most urgent first), so a long list scans fast. Always a word as well as a colour.
export function statusOf(x) {
  if (x.archived) return [["soft", x.moveOut ? `Moved out ${short(x.moveOut)}` : "Moved out"]];
  const out = [];
  if (x.safeguarding) out.push(["RED", "Safeguarding"]);
  if (x.group === "attention") out.push(["RED", x.contact == null ? "No contact yet" : x.contact >= 7 ? `Not seen for ${x.contact} days` : "Something overdue"]);
  if (x.riskNoPlan) out.push(["RED", "Risk plan missing"]);
  if (x.reviewStatus === "overdue") out.push(["RED", "Review overdue"]);
  if (x.rag === "RED") out.push(["RED", "Audit red"]);
  if (x.group === "today") out.push(["AMBER", "Visit due today"]);
  if (x.reviewStatus === "due") out.push(["AMBER", `Review due ${short(x.review)}`]);
  if (x.requestOpen) out.push(["AMBER", "Records request open"]);
  return out.length ? out : [["GREEN", "On track"]];
}
// The status word, then "+2 more" (phone) or "and 2 more things" (laptop); a screen reader hears what they are.
const statusCell = (x) => {
  const [[tone, word], ...rest] = statusOf(x), n = rest.length;
  return `<span class="pill ${tone}">${esc(word)}</span>${n ? `<span class="pp-more"><span class="pp-ph">+${n} more</span><span class="pp-lp">and ${n} more thing${n === 1 ? "" : "s"}</span><span class="sr">: ${esc(rest.map((s) => s[1]).join(", "))}</span></span>` : ""}`;
};
const ago = (x) => (x.contact == null ? null : x.contact === 0 ? "today" : x.contact === 1 ? "yesterday" : `${x.contact} days ago`);
const seenWords = (x) => (ago(x) ? `Seen ${ago(x)}` : "No contact yet");
const dayShort = (d) => new Date(`${d}T12:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
const initials = (n) => n.split(" ").map((p) => p[0]).join("").slice(0, 2);
// Page buttons: first, last, and the two either side of this one, with … for the gaps.
const pageList = (page, pages) => [...new Set([1, page - 1, page, page + 1, pages])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
// "Did you mean": names one or two letters away from what was typed (a whole name or one part of it).
export function closeNames(typed, rows, max = 3) {
  const t = typed.trim().toLowerCase(), far = (a, b) => {
    let p = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; }
    return p[b.length];
  };
  const score = (x) => Math.min(far(t, x.name.toLowerCase()), ...x.name.toLowerCase().split(" ").map((w) => far(t, w)));
  return t.length < 3 ? [] : rows.map((x) => [x, score(x)]).filter(([, s]) => s <= Math.max(1, Math.min(2, Math.floor(t.length / 4)))).sort((a, b) => a[1] - b[1]).slice(0, max).map(([x]) => x);
}
const SEARCH_TIP = "You can search by first name, surname, room or house.";

export async function residentsList({ app, api, user, toast, fail, icon, links = [] }) {
  USER = user();
  const [add, ...rest] = links; // Add a resident is the one main button; imports and Add property sit under More
  const actionsHtml = add ? `<div class="actions pp-acts">${rest.length ? `<details class="row-menu pp-more"><summary class="btn ghost">${icon("more", 20)} More</summary><div class="menu">${rest.map(([h, l]) => `<a href="${h}">${icon(h.includes("import") ? "upload" : "home", 18)}<span>${esc(l)}</span></a>`).join("")}</div></details>` : ""}<a class="btn pp-add" href="${add[0]}">${esc(add[1])}</a></div>` : "";
  const q = here();
  if (legacy(q, USER.name)) return;
  const t0 = performance.now();
  // 20 a page, grouped by house, unless the address says otherwise (group=worker|status, or group=none for one plain list).
  const groupBy = { none: "", worker: "worker", status: "status" }[q.get("group")] ?? "property";
  const aq = new URLSearchParams(q);
  if (!aq.get("size")) aq.set("size", "20");
  if (groupBy) aq.set("group", groupBy); else aq.delete("group");
  // "Needs you now" on top of the plain list: one row per person, the 3 most urgent, then "Show all".
  const plain = !FILTER_KEYS.some((k) => q.get(k)) && (Number(q.get("page")) || 1) === 1 && q.get("view") !== "empty";
  const [d, views, folders, needs] = await Promise.all([api(`/api/caseload?${aq}`), api("/api/views"), api("/api/folders").catch(() => null), // null: this role has no folders
    plain ? api("/api/caseload?filter=attention&size=200").catch(() => null) : null]);
  const sq = q.get("q") ?? "", narrowed = FILTER_KEYS.some((k) => k !== "q" && q.get(k));
  const near = !d.total && sq ? closeNames(sq, (await api("/api/caseload?all=1").catch(() => ({ rows: [] }))).rows) : [];
  const key = filterKey(q);
  if (picked.key !== key) picked = { key, ids: new Map(), all: false };
  const lead = LEADS.includes(USER.role), sort = q.get("sort") ?? "name", dir = q.get("dir") ?? "asc", c = d.counts ?? {};
  const prop = q.get("property") && d.choices.properties.find((p) => p.id === q.get("property")), worker = q.get("worker");
  const one = (prop || worker) && FILTER_KEYS.filter((k) => q.get(k)).length === 1; // a property's or a worker's own page
  const opt = (k, list, all, cur = q.get(k) ?? "") => `<label class="cl-f"><span>${all[0]}</span><select data-f="${k}">${[["", all[1]], ...list].map(([v, l]) => `<option value="${esc(v)}"${cur === v ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`;
  const showVal = q.get("archived") === "1" ? "archived" : q.get("filter") ?? "";
  const nFilters = FILTER_KEYS.filter((k) => !["q", "folder"].includes(k) && q.get(k)).length; // the folder is picked on the left, not in Filters
  const isOn = (vq) => q.toString() === vq || (filterKey(new URLSearchParams(vq)) === key && key);
  const folder = folders?.find((f) => f.id === q.get("folder")), editor = FOLDER_EDITORS.includes(USER.role), emptyView = q.get("view") === "empty";
  const mine = worker && worker === USER.name && FILTER_KEYS.filter((k) => q.get(k)).length === 1;
  const viewName = mine ? "Mine" : q.get("filter") === "attention" ? "Overdue" : folder?.name ?? (views.ready.concat(views.mine).find((v) => isOn(v.q))?.name || (narrowed ? "these filters" : "All residents"));
  const title = one && prop ? esc(prop.name) : one && worker && !mine ? esc(worker) : "Residents";
  const sub = one && prop ? `<a href="#/property/${enc(prop.id)}">Rooms and address</a>` : one && worker && lead ? `<a href="#/worker/${enc(worker)}">Worker audit</a>`
    : `${esc(viewName === "these filters" ? "Filtered" : viewName)} · ${plural(d.choices.properties.length, "house")} · ${plural(d.choices.workers.length, "key worker")}`;
  const HEAD = [["Name", "name"], ["House and room", "property"], ["Key worker", "worker"], ["Last seen", "contact"], ["Next visit", ""], ["Status", ""]];
  const head = HEAD.map(([h, k]) => `<th scope="col"${k === "worker" ? ' class="pp-kw-h"' : ""}>${k ? `<button type="button" class="sort" data-sort="${k}" aria-label="Sort by ${h}">${h}${sort === k && q.get("sort") ? (dir === "desc" ? " ▼" : " ▲") : ""}</button>` : h}</th>`).join("");
  const cols = HEAD.length + (lead ? 1 : 0);
  // Group headings: the house (opens its rooms), the key worker or the status, with how many of them.
  const STATUS = { attention: "Overdue", today: "Due today", week: "On track", "": "Moved out" };
  const gKey = (x) => (groupBy === "worker" ? x.worker : groupBy === "status" ? x.group : x.property), onPage = {};
  for (const x of d.rows) onPage[gKey(x)] = (onPage[gKey(x)] ?? 0) + 1;
  const houseN = (x) => d.choices.properties.find((p) => p.id === x.propertyId)?.n;
  const gLabel = (x) => (groupBy === "worker" ? (x.worker ? `<a href="#/residents?worker=${enc(x.worker)}">${esc(x.worker)}</a>` : "No key worker") : groupBy === "status" ? STATUS[x.group]
    : x.propertyId ? `<button type="button" class="link-btn" data-rooms="${esc(x.propertyId)}" aria-haspopup="dialog">${esc(x.property)}</button>` : "No property");
  const firstG = d.rows[0] && gKey(d.rows[0]), lastG = d.rows.at(-1) && gKey(d.rows.at(-1));
  let curG = null;
  const groupRow = (x) => {
    if (!groupBy || gKey(x) === curG) return "";
    curG = gKey(x);
    const total = groupBy === "property" ? houseN(x) : null, n = total ?? onPage[curG], kws = new Set(d.rows.filter((y) => gKey(y) === curG).map((y) => y.worker));
    return `<tr class="pp-g"><th colspan="${cols}" scope="colgroup"><span class="pp-gt">${gLabel(x)} · ${n}</span>${d.pages > 1 && onPage[curG] < n ? `<span class="pp-n">${onPage[curG]} on this page</span>` : groupBy === "property" && kws.size === 1 && [...kws][0] ? `<span class="pp-n pp-ph">${esc([...kws][0])}</span>` : ""}</th></tr>`;
  };
  // "34 more at 22 Sample Road on the next page": only when that house starts on this page, so the number is right.
  const restRow = () => {
    if (groupBy !== "property" || d.page >= d.pages || !d.rows.length) return "";
    const x = d.rows.at(-1), left = (houseN(x) ?? 0) - onPage[lastG];
    return left > 0 ? `<tr class="pp-rest"><td colspan="${cols}">${firstG === lastG && d.page > 1 ? "More" : left} more at ${esc(x.property)} on the next page.</td></tr>`.replace("More more", "More") : "";
  };
  const nameOf = (x) => (canOpenPage(USER.role, "residents", x.id) ? `<a class="pp-name" href="#/residents/${esc(x.id)}">${esc(x.name)}</a>` : `<b class="pp-name">${esc(x.name)}</b>`);
  // One row per tenant: on a phone the face, name, room, last seen and status (CSS); on a laptop six columns.
  const row = (x, top = false) => {
    const on = !top && (picked.all || picked.ids.has(x.id)), where = `${x.room}${(top || groupBy !== "property") && x.property ? `, ${x.property}` : ""}`;
    return `<tr class="pp-r${on ? " on" : ""}">${lead ? `<td class="cl-tick">${top ? "" : `<input type="checkbox" data-pick="${esc(x.id)}" data-name="${esc(x.name)}"${on ? " checked" : ""}${picked.all ? " disabled" : ""} aria-label="Tick ${esc(x.name)}">`}</td>` : ""}
      <td class="pp-who"><div class="pp-whoin"><span class="avatar sm${tint(x.name)}" aria-hidden="true">${esc(initials(x.name))}</span><span class="pp-tx">${nameOf(x)}<span class="pp-sub">${esc(where)} · ${seenWords(x)}</span></span>${icon("chevron", 18)}</div></td>
      <td class="pp-place">${esc(x.room || "–")}<span class="pp-s">${x.propertyId ? `<button type="button" class="link-btn" data-rooms="${esc(x.propertyId)}" aria-haspopup="dialog">${esc(x.property)}</button>` : esc(x.property || "No property")}</span></td>
      <td class="pp-kw">${x.worker ? `<a href="#/residents?worker=${enc(x.worker)}">${esc(x.worker)}</a>` : `<span class="pp-warn">No key worker</span>`}</td>
      <td class="pp-seen">${ago(x) ? esc(ago(x)[0].toUpperCase() + ago(x).slice(1)) : `<span class="pp-warn">Never</span>`}</td>
      <td class="pp-next">${x.archived ? "–" : x.nextVisit ? esc(dayShort(x.nextVisit)) : `<span class="pp-warn">None booked</span>`}</td><td class="pp-st">${statusCell(x)}</td></tr>`;
  };
  const urgent = needs?.total ? [...needs.rows].sort((a, b) => (b.contact ?? 1e9) - (a.contact ?? 1e9)).slice(0, 3) : [];
  const things = needs?.rows.reduce((s, x) => s + statusOf(x).length, 0) ?? 0, people = (n) => `${n} ${n === 1 ? "person" : "people"}`;
  const needsHtml = urgent.length ? `<tbody class="pp-needs"><tr class="pp-g pp-urgent"><th colspan="${cols}" scope="colgroup"><span class="pp-gt"><span class="pp-dot" aria-hidden="true"></span>Overdue<span class="pp-lp"> · ${people(needs.total)}</span></span><span class="pp-n"><span class="pp-ph">${people(needs.total)} · ${things} things</span><span class="pp-lp">· ${things} things, one row per person, most urgent first</span></span></th></tr>
    <tr class="pp-gsub"><td colspan="${cols}">One row per person, most urgent first.</td></tr>
    ${urgent.map((x) => row(x, true)).join("")}${needs.total > urgent.length ? `<tr class="pp-showall"><td colspan="${cols}"><a href="#/residents?filter=attention">Show all ${needs.total}${icon("chevron", 18)}</a></td></tr>` : ""}</tbody>` : "";
  const from = (d.page - 1) * d.size + 1, to = Math.min(d.total, d.page * d.size);
  const pager = d.total ? `<nav class="pp-pager" aria-label="Pages"><p>Showing <b>${from.toLocaleString()} to ${to.toLocaleString()}</b> of ${d.total.toLocaleString()}<span class="pp-ph"> · page ${d.page} of ${d.pages}</span></p>
    ${d.pages > 1 ? `<span class="pp-pages"><button type="button" class="btn ghost sm pp-prev" data-page="${d.page - 1}"${d.page === 1 ? " disabled" : ""}>Previous</button>${pageList(d.page, d.pages).map((n, i, a) => `${i && n - a[i - 1] > 1 ? `<span class="muted pp-gap" aria-hidden="true">…</span>` : ""}<button type="button" class="pp-pg" data-page="${n}" aria-label="Page ${n}"${n === d.page ? ' aria-current="page"' : ""}>${n}</button>`).join("")}<button type="button" class="btn sm pp-next-b" data-page="${d.page + 1}"${d.page === d.pages ? " disabled" : ""}>Next page${icon("chevron", 18)}</button></span>` : ""}</nav>` : "";
  const none = !c.all && !sq && !narrowed && !q.get("folder") && q.get("archived") !== "1"; // nobody on file yet (a new account)
  const emptyHtml = none ? emptyState("residents", "No residents yet.", add ? "Add your first resident to start their file." : "Residents show here once they are added.", add ? `<a class="btn" href="${add[0]}">${esc(add[1])}</a>` : `<a class="btn" href="#/help">How Pathway works</a>`) : `<div class="pp-empty"><span class="pp-empty-art" aria-hidden="true">${icon("search", 32)}</span><h2>${sq ? `No one called “${esc(sq)}” in ${esc(viewName)}` : `No residents in ${esc(viewName)}`}</h2>
    <p class="muted">${sq ? `Check the spelling${narrowed ? `, or look in all ${(c.all ?? 0).toLocaleString()} residents` : ""}.` : "Try clearing a filter."}</p></div>
    <div class="pp-empty-more">${near.length ? `<div><p class="pp-label">Did you mean</p><div class="card pp-dym">${near.map((x) => `<a href="#/residents/${esc(x.id)}"><span class="avatar${tint(x.name)}" aria-hidden="true">${esc(initials(x.name))}</span><span class="pp-tx"><b>${esc(x.name)}</b><span class="muted">${esc(x.room)}${x.property ? `, ${esc(x.property)}` : ""} · ${seenWords(x)}</span></span>${icon("chevron", 18)}</a>`).join("")}</div></div>` : ""}
    ${narrowed ? `<a class="btn pp-full" href="#/residents${sq ? `?q=${enc(sq)}` : ""}">${icon("search", 18)} ${sq ? `Search all ${(c.all ?? 0).toLocaleString()} residents` : "Show all residents"}</a>` : ""}
    ${sq && q.get("archived") !== "1" ? `<a class="btn ghost pp-full" href="#/residents?q=${enc(sq)}&archived=1">Look in people who moved out</a>` : ""}<p class="muted pp-hint">${SEARCH_TIP}</p></div>`;
  const headHtml = `<div class="dir-head pp-head"><div>${one && !mine ? `<a class="back" href="#/residents">${icon("back", 20)} All residents</a>` : ""}<h1>${title === "Residents" ? `<span class="pp-lp">Residents</span><span class="pp-ph">People</span>` : title}</h1><div class="muted pp-lp">${sub}</div></div>
    <span class="pp-count pp-ph">${mine ? `${d.total} are yours` : plural(c.all ?? d.total, "resident")}</span>${one && !mine ? "" : actionsHtml}</div>`;
  // Phone and tablet: the same links at the foot of the sheet.
  const sheetLinks = links.length ? `<section class="pp-sheet-links" aria-label="Add and import">${links.map(([h, l], i) => `<a class="btn${i ? " ghost" : ""} pp-full" href="${h}">${esc(l)}</a>`).join("")}</section>` : "";
  // Phone: four chips. "By house" opens the sheet with houses, saved views and every filter.
  const chip = (label, href, on) => `<a class="chip pp-chip${on ? " on" : ""}" href="${href}"${on ? ' aria-current="page"' : ""}>${label}</a>`;
  const chips = `<div class="pp-chips" role="group" aria-label="Show">${c.mine ? chip("Mine", `#/residents?worker=${enc(USER.name)}`, mine) : ""}${chip("Needs you", "#/residents?filter=attention", q.get("filter") === "attention")}${chip("All", "#/residents", !narrowed && !sq)}
    <button type="button" class="chip pp-chip cl-open" aria-expanded="false" aria-controls="pp-side">By house${nFilters ? ` (${nFilters} on)` : ""}</button></div>`;
  // The side column (a sheet on phones and tablets): saved views, house, key worker, status. Everything else is folded under it.
  const vItem = (href, on, ico, label, n, del) => `<span class="pp-vi${on ? " on" : ""}"><a href="${href}"${on ? ' aria-current="page"' : ""}>${ico}<span class="pp-vt">${esc(label)}</span>${n == null ? "" : `<span class="count">${Number(n).toLocaleString()}</span>`}</a>${del ? `<button type="button" class="cl-x" data-del="${esc(label)}" aria-label="Delete the saved view ${esc(label)}">×</button>` : ""}</span>`;
  const tog = (k, v, label, n, tone = "") => `<label class="pp-fl"><input type="checkbox" data-tog="${k}" value="${esc(v)}"${q.get(k) === v ? " checked" : ""}><span class="pp-fw${tone ? ` pp-${tone}` : ""}">${esc(label)}</span>${n == null ? "" : `<span class="count">${Number(n).toLocaleString()}</span>`}</label>`;
  const props = d.choices.properties, shownProps = [...props.filter((p) => p.id === q.get("property")), ...props.filter((p) => p.id !== q.get("property"))];
  const s = d.summary;
  const sideCol = `<aside class="pp-side" id="pp-side" aria-label="Saved views and filters"><div class="pp-sheet-h"><h2>Houses and filters</h2><button type="button" class="btn ghost sm cl-close">Done</button></div>
    <section aria-labelledby="pp-v-h"><h2 class="pp-h" id="pp-v-h">Saved views</h2><nav class="pp-views" aria-labelledby="pp-v-h">
      ${vItem("#/residents?filter=attention", q.get("filter") === "attention" && FILTER_KEYS.filter((k) => q.get(k)).length === 1, '<span class="pp-dot" aria-hidden="true"></span>', "Needs you now", c.attention)}
      ${vItem("#/residents", !narrowed && !sq && !emptyView, icon("residents", 18), "All residents", c.all)}
      ${c.mine && c.mine < c.all ? vItem(`#/residents?worker=${enc(USER.name)}`, mine, icon("person", 18), "My caseload", c.mine) : ""}
      ${views.ready.filter((v) => v.q !== "filter=attention").map((v) => vItem(`#/residents?${esc(v.q)}`, isOn(v.q), icon("today", 18), v.name)).join("")}
      ${views.mine.map((v) => vItem(`#/residents?${esc(v.q)}`, isOn(v.q), icon("flag", 18), v.name, null, true)).join("")}</nav>
      <button type="button" class="btn ghost sm pp-save" id="cl-save"${nFilters || sq ? "" : ' aria-disabled="true"'}>Save this view</button></section>
    ${props.length ? `<section aria-labelledby="pp-h-h"><h2 class="pp-h" id="pp-h-h">House</h2>${shownProps.slice(0, 3).map((p) => tog("property", p.id, p.name, p.n)).join("")}
      ${props.length > 3 ? `<details class="pp-allh"><summary class="btn quiet sm">Show all ${props.length} houses</summary>${shownProps.slice(3).map((p) => tog("property", p.id, p.name, p.n)).join("")}</details>` : ""}</section>` : ""}
    <section aria-labelledby="pp-k-h"><h2 class="pp-h" id="pp-k-h">Key worker</h2><label class="sr" for="pp-kw">Key worker</label><select id="pp-kw" data-f="worker"><option value="">Anyone</option>${d.choices.workers.map((w) => `<option${worker === w ? " selected" : ""}>${esc(w)}</option>`).join("")}</select></section>
    <section aria-labelledby="pp-s-h"><h2 class="pp-h" id="pp-s-h">Status</h2>${tog("contact", "7", "Overdue", s.noContact, "red")}${tog("risk", "1", "Risk plan missing", s.riskNoPlan, "red")}
      ${tog("review", "overdue", "Review overdue", s.reviewsOverdue, "red")}${tog("review", "due", "Due soon", s.reviewsDue, "amber")}${tog("rag", "RED", "Audited red", s.rag.RED, "red")}</section>
    <details class="pp-fold"${folder || emptyView || q.get("archived") ? " open" : ""}><summary>More filters and folders</summary>${sideHtml(q, d, folders, editor, USER.name)}
      <div class="cl-grid">${opt("show", [["attention", "Overdue"], ["today", "Due today"], ["archived", "Archived (moved out)"]], ["Show", "Current tenants"], showVal)}
      ${opt("property", props.map((p) => [p.id, p.name]), ["Property", `Any property (${props.length})`])}
      ${opt("provider", d.choices.providers.map((p) => [p, p]), ["Provider", "Any provider"])}
      ${d.teams.length ? opt("team", d.teams.map((t) => [t, `${t}'s team`]), ["Team", "Any team"]) : ""}
      ${opt("rag", [["RED", "RED"], ["AMBER", "AMBER"], ["GREEN", "GREEN"], ["none", "Not audited"]], ["Audit result", "Any"])}
      ${opt("audit", [["old", "Not audited in 90 days"]], ["Audit date", "Any"])}
      ${opt("contact", [["7", "No contact for 7+ days"]], ["Contact", "Any"])}
      ${opt("review", [["overdue", "Overdue"], ["due", "Due in the next 2 weeks"], ["month", "Due in the next 30 days"]], ["Quarterly review", "Any"])}
      ${opt("risk", [["1", "A risk scored 5+ with no plan"]], ["Risk plans", "Any"])}
      ${opt("request", [["1", "Records request open"]], ["Records requests", "Any"])}
      <label class="cl-f"><span>Group the list</span><select id="pp-grp">${[["", "By house"], ["worker", "By key worker"], ["status", "By status"], ["none", "No groups"]].map(([v, l]) => `<option value="${v}"${(groupBy === "property" ? "" : groupBy || "none") === v ? " selected" : ""}>${l}</option>`).join("")}</select></label>
      <label class="cl-f"><span>Sort by</span><select id="pp-sort">${COLS.map(([h, k]) => `<option value="${k}"${sort === k ? " selected" : ""}>${h}</option>`).join("")}</select></label>
      <label class="cl-f"><span>Order</span><select id="pp-dir"><option value="asc">A to Z, low to high</option><option value="desc"${dir === "desc" ? " selected" : ""}>Z to A, high to low</option></select></label>
      <label class="cl-f"><span>A page shows</span><select id="cl-size">${[20, 50, 100, 200].map((n) => `<option${d.size === n ? " selected" : ""}>${n}</option>`).join("")}</select></label></div>
      ${nFilters ? `<button type="button" class="btn ghost" data-clear>Clear all filters</button>` : ""}
      <p class="muted pp-figs">Average audit score ${d.summary.avg ?? "–"}/20 · ${d.summary.noContact} no contact 7+ days · ${d.summary.reviewsOverdue} reviews overdue · ${plural(d.summary.actions, "open action")}${d.archived ? ` · ${d.archived} archived` : ""}.</p></details>${sheetLinks}</aside>`;
  const GROUPS = [["", "By house"], ["worker", "By key worker"], ["status", "By status"]], gNow = groupBy === "property" ? "" : groupBy;
  const listHtml = emptyView ? `<div id="fd-empty" class="card"><div class="muted">Finding empty rooms…</div></div>` : `${one ? summaryCards(d.summary) : ""}
  <div class="pp-bar"><form class="pp-tools" role="search" id="cl-form"><div class="cl-search">${icon("search", 18)}<label class="sr" for="cl-q">Search residents</label><input id="cl-q" type="search" value="${esc(sq)}" placeholder="${matchMedia("(max-width: 767px)").matches ? "Search by name or room" : "Search by name, room or house"}" autocomplete="off" enterkeyhint="search"><button class="sr">Search</button></div></form>
    <div class="seg pp-seg" role="group" aria-label="Group by">${GROUPS.map(([v, l]) => `<button type="button" data-group="${v}" aria-pressed="${v === gNow}">${l}</button>`).join("")}</div></div>
  ${chips}
  ${d.total ? `<p class="pp-match" aria-live="polite"><b>${d.total === 1 ? "1 resident matches" : `${d.total.toLocaleString()} residents match`}</b> · ${groupBy === "worker" ? "grouped by key worker" : groupBy === "status" ? "grouped by status" : groupBy ? "grouped by house, then room" : "not grouped"} · ${d.size} a page</p>` : ""}
  ${lead && d.total ? `<div class="cl-pickline muted">${d.rows.length > 1 ? `<button type="button" class="link-btn" id="cl-page">Tick all ${d.rows.length} on this page</button>` : ""}${d.total > d.rows.length ? ` · <button type="button" class="link-btn" id="cl-all">Select all ${d.total.toLocaleString()} matching</button>` : ""}</div>` : ""}
  ${d.rows.length ? `<div class="card pp-card"><table class="pp-tbl"><thead><tr>${lead ? `<th class="cl-tick"><span class="sr">Tick</span></th>` : ""}${head}</tr></thead>${needsHtml}<tbody>${d.rows.map((x) => groupRow(x) + row(x)).join("")}${restRow()}</tbody></table></div>` : emptyHtml}
  ${pager}
  ${lead ? `<div class="rq-bar card cl-bar" id="cl-bar" hidden><span id="cl-n" role="status"></span>
    <div class="cl-acts"><button type="button" class="btn ghost sm" data-do="reassign">Change key worker</button><button type="button" class="btn ghost sm" data-do="request">Records request</button><button type="button" class="btn ghost sm" data-do="audit">Run audits</button>
    <button type="button" class="btn ghost sm" data-do="archive">Archive</button>${editor && folders ? `<button type="button" class="btn ghost sm" data-do="file">Put in a folder</button>${folder ? `<button type="button" class="btn ghost sm" data-do="unfile">Take out of ${esc(folder.name)}</button>` : ""}` : ""}<button type="button" class="btn ghost sm" data-do="csv">Export CSV</button><button type="button" class="btn ghost sm" data-do="pdf">PDF summary</button><button type="button" class="btn ghost sm" data-do="clear">Untick all</button></div></div>` : ""}`;
  // No key worker: at the top for admins and managers, each with Assign. Never hidden: they stay here until someone is picked.
  const noWorker = d.noWorker?.length ? `<section class="card warn nkw" aria-labelledby="nkw-h"><h2 id="nkw-h">No key worker <span class="count">${d.noWorker.length}</span></h2>
    <div class="muted">These tenants have nobody to visit them. Pick a key worker for each.</div><ul class="plain stack">${d.noWorker.map((x) => `<li class="row between wrap"><span><a href="#/residents/${esc(x.id)}"><b>${esc(x.name)}</b></a> · ${esc(x.room)}${x.why ? ` <span class="muted">· ${esc(x.why)}</span>` : ""}</span>
    <button type="button" class="btn sm" data-assign="${esc(x.id)}" data-name="${esc(x.name)}">Assign</button></li>`).join("")}</ul></section>` : "";
  app.innerHTML = `<div class="pp-lay">${sideCol}<div class="fd-main pp-main">${headHtml}${noWorker}${folder ? folderHead(folder, editor) : emptyView ? `<div class="fd-head"><h2>Empty rooms</h2><span class="muted">Properties with a free room. Pick one to see its rooms.</span></div>` : ""}${listHtml}</div></div>`;
  app.dataset.loadMs = Math.round(performance.now() - t0); // shown nowhere; read when checking the speed

  const $ = (s) => app.querySelector(s), form = $("#cl-form");
  app.querySelectorAll("[data-assign]").forEach((b) => (b.onclick = () => assignDialog(api, toast, b.dataset.assign, b.dataset.name)));
  const auto = d.noWorker?.find((x) => x.id === q.get("assign")); // from the Dashboard's "Needs you now"
  if (auto) assignDialog(api, toast, auto.id, auto.name);
  const ctxF = { api, toast, fail, folders, folder, editor, role: USER.role };
  sideWire(app, ctxF);
  app.querySelector(".pp-lay").onclick = (e) => { const b = e.target.closest("[data-rooms]"); if (b) roomsPanel(b.dataset.rooms, ctxF, b); };
  // Phone and tablet: the side column is a sheet. Escape or Done closes it.
  const open = (on) => { document.body.classList.toggle("cl-drawer-open", on); app.querySelectorAll(".cl-open").forEach((b) => b.setAttribute("aria-expanded", on)); if (on) $(".pp-side .cl-close")?.focus(); };
  app.querySelectorAll(".cl-open").forEach((b) => (b.onclick = () => open(!document.body.classList.contains("cl-drawer-open"))));
  $(".cl-close").onclick = () => { open(false); $(".cl-open")?.focus(); };
  $(".pp-side").addEventListener("keydown", (e) => { if (e.key === "Escape" && document.body.classList.contains("cl-drawer-open")) { open(false); $(".cl-open")?.focus(); } });
  document.body.classList.remove("cl-drawer-open");
  app.querySelectorAll("[data-f]").forEach((el) => (el.onchange = () => (el.dataset.f === "show" ? setQ({ filter: ["attention", "today"].includes(el.value) ? el.value : "", archived: el.value === "archived" ? "1" : "" }) : setQ({ [el.dataset.f]: el.value }))));
  app.querySelectorAll("[data-tog]").forEach((el) => (el.onchange = () => setQ({ [el.dataset.tog]: el.checked ? el.value : "" })));
  app.querySelector("[data-clear]")?.addEventListener("click", () => { const keep = new URLSearchParams(); for (const k of [...SHOW_KEYS, "folder"]) if (here().get(k) && k !== "page") keep.set(k, here().get(k)); go(keep); });
  $("#cl-save").addEventListener("click", (e) => (e.currentTarget.getAttribute("aria-disabled") ? toast("Pick a filter or search first, then save it as a view.") : saveView(api, toast, fail)));
  app.querySelectorAll("[data-del]").forEach((b) => (b.onclick = async () => { if (!(await ask({ title: "Delete this saved view?", text: `"${b.dataset.del}"`, ok: "Delete view", danger: true }))) return; try { await api("/api/views", { op: "delete", name: b.dataset.del }); toast("View deleted"); dispatchEvent(new HashChangeEvent("hashchange")); } catch (e) { fail(e); } }));
  $("#cl-size").onchange = (e) => setQ({ size: e.target.value === "20" ? "" : e.target.value });
  $("#pp-grp").onchange = (e) => setQ({ group: e.target.value });
  $("#pp-sort").onchange = (e) => setQ({ sort: e.target.value === "name" ? "" : e.target.value });
  $("#pp-dir").onchange = (e) => setQ({ dir: e.target.value === "asc" ? "" : e.target.value });
  if (emptyView) return emptyRooms(app, api, q.get("provider"));
  form.onsubmit = (e) => { e.preventDefault(); setQ({ q: $("#cl-q").value.trim() }); };
  $("#cl-q").addEventListener("search", () => { if (!$("#cl-q").value) setQ({ q: "" }); }); // the × in the box
  app.querySelectorAll("[data-group]").forEach((b) => (b.onclick = () => setQ({ group: b.dataset.group })));
  app.querySelectorAll("[data-sort]").forEach((b) => (b.onclick = () => setQ({ sort: b.dataset.sort, dir: sort === b.dataset.sort && dir === "asc" ? "desc" : "asc" })));
  app.querySelectorAll("[data-page]").forEach((b) => (b.onclick = () => setQ({ page: b.dataset.page })));
  if (!lead) return;

  // ---------- Ticking and bulk actions ----------
  const count = () => (picked.all ? d.total : picked.ids.size);
  const bar = () => {
    $("#cl-bar").hidden = !count();
    $("#cl-n").textContent = picked.all ? `All ${d.total.toLocaleString()} matching ticked` : `${plural(picked.ids.size, "tenant")} ticked`;
  };
  app.querySelectorAll("[data-pick]").forEach((x) => (x.onchange = () => { x.checked ? picked.ids.set(x.dataset.pick, x.dataset.name) : picked.ids.delete(x.dataset.pick); x.closest("tr").classList.toggle("on", x.checked); bar(); }));
  $("#cl-page")?.addEventListener("click", () => { app.querySelectorAll("[data-pick]").forEach((x) => { x.checked = true; picked.ids.set(x.dataset.pick, x.dataset.name); x.closest("tr").classList.add("on"); }); bar(); });
  $("#cl-all")?.addEventListener("click", () => { picked.all = true; app.querySelectorAll("[data-pick]").forEach((x) => { x.checked = true; x.disabled = true; x.closest("tr").classList.add("on"); }); bar(); });
  bar();
  // The ticked tenants as rows (all matching: fetched from the server).
  const chosen = async () => {
    if (!picked.all) { const all = await api(`/api/caseload?${filtersOnly()}&all=1`); return all.rows.filter((x) => picked.ids.has(x.id)); }
    return (await api(`/api/caseload?${filtersOnly()}&all=1`)).rows;
  };
  const target = () => (picked.all ? { match: filtersOnly() } : { ids: [...picked.ids.keys()] });
  const reload = () => { picked = { key: null, ids: new Map(), all: false }; dispatchEvent(new HashChangeEvent("hashchange")); };
  const ctx = { api, toast, fail, count, target, chosen, reload, folders, folder, name: `${title.replace(/&[^;]+;/g, "")} ${new Date().toISOString().slice(0, 10)}`, user: USER };
  $("#cl-bar").onclick = async (e) => {
    const b = e.target.closest("[data-do]");
    if (!b) return;
    b.disabled = true;
    try { await ACTIONS[b.dataset.do](ctx, b); } catch (err) { fail(err); } finally { b.disabled = false; }
  };
}
const filtersOnly = () => { const q = here(), out = new URLSearchParams(); for (const k of FILTER_KEYS) if (q.get(k)) out.set(k, q.get(k)); for (const k of ["sort", "dir", "group"]) if (q.get(k)) out.set(k, q.get(k)); return out.toString(); };

// Assign a key worker from the staff list (people who can hold a caseload; a manager sees their own team).
async function assignDialog(api, toast, id, name) {
  const people = holders((await api("/api/staff")).staff);
  const dlg = dialog(`<h2>Key worker for ${esc(name)}</h2><label for="as-w">Key worker</label>${workerSelect("as-w", people, "", 'name="worker"')}
    <label>Why <span class="muted">(optional, goes in their history)</span><input name="reason" maxlength="200" placeholder="e.g. New tenant"></label>`, "Assign");
  dlg.ok = async (f) => {
    await api("/api/assign", { id, worker: f.get("worker"), reason: f.get("reason") });
    toast(`${f.get("worker")} is now ${name}'s key worker`);
    const q = here();
    if (q.has("assign")) { q.delete("assign"); go(q); } else dispatchEvent(new HashChangeEvent("hashchange"));
  };
}

async function saveView(api, toast, fail) {
  const dlg = dialog(`<h2>Save this view</h2><div class="muted">Saves these filters with a name, for you only. It shows at the top of the Residents page.</div>
    <label>Name<input name="name" maxlength="60" required placeholder="e.g. Harbour Row RED"></label>`, "Save view");
  dlg.ok = async (f) => { await api("/api/views", { op: "save", name: f.get("name"), q: filtersOnly() }); toast("View saved"); dispatchEvent(new HashChangeEvent("hashchange")); };
}

// A small form in a dialog. ok(formData) runs on submit; a thrown error shows in the dialog and keeps it open.
export function dialog(inner, okLabel) {
  const dlg = document.createElement("dialog");
  dlg.className = "qt-dlg cl-dlg";
  dlg.innerHTML = `<form class="stack" method="dialog">${inner}<div class="alert" role="alert" hidden></div><div class="cl-out"></div>
    <div class="actions"><button class="btn" value="ok">${okLabel}</button><button type="button" class="btn ghost" data-x>Cancel</button></div></form>`;
  document.body.append(dlg);
  const form = dlg.querySelector("form"), close = () => { dlg.close(); dlg.remove(); };
  dlg.close2 = close;
  dlg.querySelector("[data-x]").onclick = close;
  dlg.addEventListener("cancel", () => dlg.remove());
  form.onsubmit = async (e) => {
    e.preventDefault();
    const a = dlg.querySelector(".alert"), btn = form.querySelector("[value=ok]");
    a.hidden = true; btn.disabled = true;
    try { if ((await dlg.ok(new FormData(form), dlg)) !== false) close(); } catch (err) { a.hidden = false; a.textContent = err.message; } finally { btn.disabled = false; }
  };
  dlg.showModal();
  return dlg;
}
const listOut = (list, fn, max = 25) => `<ul class="cl-list">${list.slice(0, max).map((x) => `<li>${fn(x)}</li>`).join("")}${list.length > max ? `<li class="muted">and ${list.length - max} more</li>` : ""}</ul>`;

// Two steps for anything that changes files: check (nothing changes, shows what would), then confirm. Then what changed.
export function checkThenDo(ctx, op, fields, okLabel) {
  const dlg = dialog(fields, "Check what will change");
  let checked = null;
  dlg.ok = async (f) => {
    const body = { op, ...Object.fromEntries(f), ...ctx.target() };
    if (!checked) {
      const r = await ctx.api("/api/bulk", { ...body, dry: true });
      dlg.querySelector(".cl-out").innerHTML = `<div class="card"><b>${plural(r.changed.length, "tenant")} will change.</b>${r.changed.length ? listOut(r.changed, (x) => `${esc(x.name)}${x.from !== undefined ? `: ${esc(x.from || "none")} → ${esc(x.to)}` : ""}`) : ""}
        ${r.skipped.length ? `<b>${plural(r.skipped.length, "tenant")} will be left as they are:</b>${listOut(r.skipped, (x) => `${esc(x.name)}: ${esc(x.why)}`)}` : ""}</div>`;
      if (!r.changed.length) return false;
      checked = body;
      dlg.querySelectorAll("input,select,textarea").forEach((x) => (x.disabled = true));
      dlg.querySelector("[value=ok]").textContent = okLabel(r.changed.length);
      return false;
    }
    const r = await ctx.api("/api/bulk", checked);
    ctx.toast(`${plural(r.changed.length, "tenant")} changed${r.skipped.length ? `, ${r.skipped.length} left as they were` : ""}`);
    dlg.querySelector(".cl-out").innerHTML = `<div class="card"><b>Done. ${plural(r.changed.length, "tenant")} changed.</b>${listOut(r.changed, (x) => `${esc(x.name)}${x.from !== undefined ? `: ${esc(x.from || "none")} → ${esc(x.to)}` : ""}`)}${r.skipped.length ? `<b>Left as they were:</b>${listOut(r.skipped, (x) => `${esc(x.name)}: ${esc(x.why)}`)}` : ""}<div class="muted">Logged with your name and the time.</div></div>`;
    const ok = dlg.querySelector("[value=ok]");
    ok.hidden = true;
    dlg.querySelector("[data-x]").textContent = "Close";
    dlg.querySelector("[data-x]").onclick = () => { dlg.close2(); ctx.reload(); };
    return false;
  };
}

const ACTIONS = {
  async reassign(ctx) {
    const { staff } = await ctx.api("/api/staff"), people = staff.filter((s) => ["worker", "manager"].includes(s.role) && !s.disabled).map((s) => s.name).sort();
    checkThenDo(ctx, "reassign", `<h2>Change key worker for ${plural(ctx.count(), "tenant")}</h2>
      <label>New key worker<select name="worker" required><option value="">Pick someone</option>${people.map((n) => `<option>${esc(n)}</option>`).join("")}</select></label>
      <label>Why <span class="muted">(goes in each tenant's history)</span><input name="reason" maxlength="200" required placeholder="e.g. Caseloads shared out after a worker left"></label>`, (n) => `Change ${plural(n, "tenant")}`);
  },
  async archive(ctx) {
    const today = new Date().toISOString().slice(0, 10);
    checkThenDo(ctx, "archive", `<h2>Archive ${plural(ctx.count(), "tenant")}</h2><div class="muted">For tenants who moved out. Their files become read-only and drop out of every list and count. An admin or manager can unarchive.</div>
      <div class="grid"><label>Move-out date<input type="date" name="date" required max="${today}" value="${today}"></label>
      <label>Reason<select name="reason" required><option value="">Pick one</option>${Object.entries(REASONS).map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</select></label></div>
      <label>Note <span class="muted">(needed for Other)</span><input name="note" maxlength="200"></label>`, (n) => `Archive ${plural(n, "tenant")}`);
  },
  async request(ctx) {
    const rows = await ctx.chosen();
    raiseDialog(rows.map((x) => x.id), rows, { api: ctx.api, toast: ctx.toast, fail: ctx.fail }, () => (location.hash = "#/requests"));
  },
  async audit(ctx, b) {
    const MAX = 100, rows = (await ctx.chosen()).filter((x) => !x.archived);
    if (rows.length > MAX) throw new Error(`That is ${rows.length} tenants. Run audits for up to ${MAX} at a time: narrow the filters or tick fewer.`);
    if (!rows.length) throw new Error("None of the ticked tenants can be audited.");
    if (!(await ask({ title: `Run a full file audit for ${plural(rows.length, "tenant")}?`, text: "Each one takes a few seconds and replaces their current audit result. The old score stays in their history.", ok: "Run audits" }))) return;
    let done = 0, failed = [];
    const status = document.querySelector("#cl-n");
    for (const x of rows) {
      status.textContent = `Auditing ${done + failed.length + 1} of ${rows.length}: ${x.name}…`;
      try { await ctx.api("/api/audit", { id: x.id }); done++; } catch (e) { failed.push(`${x.name}: ${e.message}`); }
    }
    ctx.toast(`${plural(done, "audit")} done${failed.length ? `, ${failed.length} failed` : ""}`);
    if (failed.length) alert(`These audits did not run:\n${failed.slice(0, 20).join("\n")}`);
    ctx.reload();
  },
  async csv(ctx) {
    const rows = await ctx.chosen(), cell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const text = [COLS.map(([h]) => h), ...rows.map((x) => COLS.map(([, , , v]) => v(x)))].map((l) => l.map(cell).join(",")).join("\r\n");
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob(["﻿" + text], { type: "text/csv" })), download: `Residents ${ctx.name}.csv` });
    document.body.append(a); a.click(); a.remove();
  },
  async pdf(ctx) {
    const rows = await ctx.chosen(), cols = COLS.filter(([h]) => h !== "Provider");
    const html = `<h1>Residents: ${esc(ctx.name)}</h1><p class="muted">${plural(rows.length, "tenant")}. Made by ${esc(ctx.user.name)}.</p>
      <table><tr>${cols.map(([h]) => `<th>${h}</th>`).join("")}</tr>${rows.map((x) => `<tr>${cols.map(([, , , v]) => `<td>${esc(v(x))}</td>`).join("")}</tr>`).join("")}</table>`;
    downloadHtmlPdf(`Residents ${ctx.name}`, html, "Prototype: fictional data");
  },
  async clear(ctx) { ctx.reload(); },
  async file(ctx) { const ids = (await ctx.chosen()).map((x) => x.id); pickFolder(ctx, { people: ids }, plural(ids.length, "resident"), ctx.reload); },
  async unfile(ctx) {
    const rows = await ctx.chosen(), direct = rows.filter((x) => ctx.folder.people.includes(x.id)), via = rows.length - direct.length;
    if (!direct.length) throw new Error(`These residents are in ${ctx.folder.name} through their property. Take the property out from its rooms panel.`);
    if (!(await ask({ title: `Take ${plural(direct.length, "resident")} out of ${ctx.folder.name}?`, text: `They stay on file: only the folder changes.${via ? ` ${plural(via, "other resident")} ${via === 1 ? "is" : "are"} in it through their property: take the property out from its rooms panel.` : ""}`, ok: "Take out" }))) return;
    await ctx.api("/api/folders", { op: "remove", id: ctx.folder.id, people: direct.map((x) => x.id) });
    ctx.toast("Taken out of the folder"); ctx.reload();
  },
};
