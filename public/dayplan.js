// My day: a support worker's plan for today, at the top of Today. Visits grouped by building, in the worker's own order
// (kept on this phone for the day), one bring list, each visit's state, and what is still to write up.
// The pure parts are tested in dayplan.test.js. Works with no signal: it is made from the residents copy on this phone.
import { sessions, openItems, prefTimes, groupFor, canWriteNote, TIMING, lateSteps, isOverdue, overdueText, bookedVisit } from "./timeline.js";
import { staleWhy, byHand } from "./nextprep.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const first = (r) => r.name.split(" ")[0];
// The same wording as the lone-working line in the appointment guide (guide.js).
export const LONE_WORKING = "Tell a colleague where you are going and when you will be back (lone working).";

// to do, started (session open), written (not signed yet), signed (a note today), or missed (an attempted visit today).
export function visitState(r, today) {
  if (r.draft) return "written";
  if (r.session) return "started";
  if (bookedVisit(r)?.date === today) return "todo"; // booked for today and not done: a call earlier today is not the visit
  const s = sessions(r).filter((x) => x.date === today);
  if (s.some((x) => x.type !== "Missed")) return "signed";
  return s.some((x) => x.type === "Missed") ? "missed" : "todo";
}

// One plain status in words for each visit. "Needs information" names what is missing (note): from the file (needsInfo, server.js), or no Get ready yet.
export function visitStatus(r, today) {
  const state = visitState(r, today), p = r.prep ?? r.nextPrep;
  if (state === "written") return { tone: "AMBER", word: "Ready to sign", note: "" };
  if (state === "started") return { tone: "AMBER", word: "In progress", note: "" };
  if (state === "signed") return { tone: "GREEN", word: "Done", note: "" };
  if (state === "missed") return { tone: "AMBER", word: "Done", note: "Not in: missed visit recorded" };
  const needs = [...(r.needsInfo ?? []), !p && (r.nextBusy ? "Get ready is being made now" : r.roadmap ? "Get ready not made yet" : "no weekly plan yet")].filter(Boolean);
  if (needs.length) return { tone: "AMBER", word: "Needs information", note: needs.join("; ").replace(/^./, (c) => c.toUpperCase()) };
  const why = byHand(p) ? [] : staleWhy(p, r);
  return { tone: "GREEN", word: "Ready", note: why.length ? `Changed since: ${why.join(", ")}. It updates when you open it` : p.made?.how === "code" ? "Made without the AI: check it" : "" };
}

// Today's visits: due or overdue, plus anyone already seen, tried or started today, so done visits stay on the plan.
export const dayVisits = (mine, today) => mine.filter((r) => !r.archived && (["today", "attention"].includes(groupFor(r, today)) || visitState(r, today) !== "todo"));

const prepOf = (r) => r.prep ?? r.nextPrep ?? null;
const bookedTime = (r, today) => (r.booked?.date === today ? r.booked.time : "");
const timeOf = (r, today) => bookedTime(r, today) || (prefTimes(r.preferences ?? "")[0]?.time ?? "");
const titleOf = (x) => String(typeof x === "string" ? x : x?.title ?? "").trim();
// One line per visit: what the worker needs at the door.
export function visitInfo(r, today) {
  const p = prepOf(r), state = visitState(r, today);
  const sg = (r.flags ?? []).filter((f) => f.status === "open" && f.type === "safeguarding").length;
  return { state, status: visitStatus(r, today), time: timeOf(r, today), booked: !!bookedTime(r, today), worker: r.session?.worker || r.worker || "", ready: !!r.prep,
    focus: p?.mainFocus ?? openItems(r)[0]?.text ?? [...(r.risks ?? [])].sort((a, b) => b.score - a.score)[0]?.name ?? "First visit",
    bring: (p?.bring ?? []).map(titleOf).filter(Boolean), proof: (p?.proofToCollect ?? []).map(titleOf).filter(Boolean), sg, lateSteps: lateSteps(r, today).length,
    overdue: overdueText(r, today) };
}

// The worker's order first; anyone new goes after, by time (no time last), overdue first, then name.
const placeKey = (r) => r.propertyId || r.property || "";
export function planGroups(visits, order = [], today) {
  const at = (r) => { const i = order.indexOf(r.id); return i < 0 ? Infinity : i; };
  const late = (r) => (isOverdue(r, today) ? 0 : 1);
  const sorted = [...visits].sort((a, b) => at(a) - at(b) || (timeOf(a, today) || "99").localeCompare(timeOf(b, today) || "99") || late(a) - late(b) || a.name.localeCompare(b.name));
  const groups = [];
  for (const r of sorted) { // a building's place is where its first visit is, so visits in one building stay together
    let g = groups.find((x) => x.key === placeKey(r));
    if (!g) groups.push((g = { key: placeKey(r), name: r.property || "No property", visits: [] }));
    g.visits.push(r);
  }
  return groups;
}
export const flatOrder = (groups) => groups.flatMap((g) => g.visits.map((r) => r.id));
const swap = (xs, i, j) => { if (j < 0 || j >= xs.length) return xs; const out = [...xs]; [out[i], out[j]] = [out[j], out[i]]; return out; };
// Up (-1) or down (+1): a visit moves inside its building, a building moves with all its visits.
export function moveVisit(groups, id, dir) {
  return flatOrder(groups.map((g) => { const i = g.visits.findIndex((r) => r.id === id); return i < 0 ? g : { ...g, visits: swap(g.visits, i, i + dir) }; }));
}
export const movePlace = (groups, key, dir) => flatOrder(swap(groups, groups.findIndex((g) => g.key === key), groups.findIndex((g) => g.key === key) + dir));

// One bring list for the day, each thing once ("Work phone charged" and "work phone charged." are the same).
const same = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
export function bringList(visits) {
  const seen = new Set(), out = [];
  for (const r of visits) for (const t of (prepOf(r)?.bring ?? []).map(titleOf)) if (t && !seen.has(same(t))) { seen.add(same(t)); out.push(t); }
  return out;
}

// Visits to get ready: still to do, with no Get ready yet (it needs the weekly plan), or one that is out of date.
export const toPrepare = (visits, today) => visits.filter((r) => { const p = prepOf(r); return (p ? !byHand(p) && staleWhy(p, r).length : r.roadmap) && !r.archived && visitState(r, today) === "todo"; });

// Notes still to write up or sign, with the hours left under the 48-hour rule (0: it needs a late entry now).
export function toWriteUp(notes, now = Date.now()) {
  return notes.filter((r) => r.session && !r.archived).map((r) => ({ r, hoursLeft: Math.max(0, Math.floor(TIMING.lateEntryHours - (now - Date.parse(r.session.startedAt)) / 36e5)), late: !canWriteNote(r.session.startedAt, now) }))
    .sort((a, b) => a.hoursLeft - b.hoursLeft);
}

// Where a tap on a visit goes: the next step for its state.
export function stepFor(r, state, draftHref) {
  if (state === "written" || state === "started") return { href: draftHref, label: state === "written" ? "Read and sign" : "Carry on" };
  if (state === "signed") return { href: `#/residents/${r.id}/sessions`, label: "See the note" };
  if (!r.roadmap && !prepOf(r)) return { href: `#/roadmap/${r.id}`, label: "Make a plan first" };
  return { href: `#/prep/${r.id}`, label: prepOf(r) ? "Open Get ready" : "Get ready" };
}

// ---------- Kept on this phone for the day: the order and the ticks on the bring list ----------
const KEY = (who) => `pathway-dayplan:${who}`;
export function readPlan(store, who, today) {
  try { const p = JSON.parse(store.getItem(KEY(who)) ?? "null"); if (p?.day === today) return { day: today, order: p.order ?? [], ticks: p.ticks ?? [] }; } catch {}
  return { day: today, order: [], ticks: [] }; // a new day starts a new plan
}
export const savePlan = (store, who, plan) => { try { store.setItem(KEY(who), JSON.stringify(plan)); } catch {} };

// ---------- The card ----------
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
// team: a manager's view of their team's visits. The same places, times, workers and statuses, with nothing to sort or pack.
export function dayPlanCard({ mine, notes, today, plan, draftHref, canAdd = true, team = false, now = Date.now() }) {
  if (team) return teamCard(dayVisits(mine, today), today);
  const visits = dayVisits(mine, today), groups = planGroups(visits, plan.order, today), bring = bringList(visits.filter((r) => visitState(r, today) !== "signed")), waiting = toPrepare(visits, today), unready = visits.some((r) => !prepOf(r) && visitState(r, today) === "todo"), wu = toWriteUp(notes, now);
  if (!visits.length && !wu.length) return "";
  const arrows = (attr, label, i, n) => `<span class="dp-move">${[[-1, "Up", "↑"], [1, "Down", "↓"]].map(([d, w, a]) => `<button type="button" class="icon-btn" ${attr} data-dir="${d}" aria-label="Move ${esc(label)} ${w.toLowerCase()}"${(d < 0 ? i === 0 : i === n - 1) ? " disabled" : ""}>${a}</button>`).join("")}</span>`;
  const visit = (r, i, n) => {
    const v = visitInfo(r, today), go = stepFor(r, v.state, draftHref(r));
    const warn = [v.sg ? `<span class="pill RED td-st">Safeguarding: ${v.sg} open</span>` : "", v.overdue ? `<span class="pill RED td-st">${esc(v.overdue)}</span>` : "", v.lateSteps ? `<span class="pill AMBER td-st">${plural(v.lateSteps, "agreed step")} late</span>` : ""].join("");
    return `<li class="dp-v" data-id="${esc(r.id)}"><div class="dp-vh"><b>${esc(r.name)}</b>${headOf(v)}</div>
      ${whoOf(v)}
      ${v.state === "signed" ? "" : `<div class="dp-line"><span class="muted">Focus:</span> ${esc(v.focus)}</div>`}
      ${v.state !== "signed" && v.bring.length ? `<div class="dp-line"><span class="muted">Bring:</span> ${esc(v.bring.join(", "))}</div>` : ""}
      ${v.state !== "signed" && v.proof.length ? `<div class="dp-line"><span class="muted">Proof to get:</span> ${esc(v.proof.join(", "))}</div>` : ""}
      ${warn ? `<div class="td-tags">${warn}</div>` : ""}
      <div class="dp-acts"><a class="btn sm" href="${go.href}">${go.label} <span class="td-sr">for ${esc(r.name)}</span></a>${canAdd && v.state === "todo" ? `<a class="btn ghost sm" href="#/attempt/${esc(r.id)}">Not in? <span class="td-sr">Record a missed visit for ${esc(r.name)}</span></a>` : ""}${n > 1 ? arrows(`data-dp-v="${esc(r.id)}"`, r.name, i, n) : ""}</div></li>`;
  };
  const place = (g, i) => `<li class="dp-place"><div class="dp-ph"><h3>${esc(g.name)}</h3><span class="muted">${plural(g.visits.length, "visit")}</span>${groups.length > 1 ? arrows(`data-dp-p="${esc(g.key)}"`, g.name, i, groups.length) : ""}</div>
    <ol class="dp-visits">${g.visits.map((r, j) => visit(r, j, g.visits.length)).join("")}</ol></li>`;
  const tick = (k, text, cls = "") => `<li class="${cls}"><label class="check"><input type="checkbox" data-dp-tick="${esc(k)}"${plan.ticks.includes(k) ? " checked" : ""}><span>${esc(text)}</span></label></li>`;
  const left = (x) => (x.late ? `Over ${TIMING.lateEntryHours} hours: write a late entry with the reason` : `${plural(x.hoursLeft, "hour")} left`);
  return `<section class="card dp" id="my-day" aria-labelledby="dp-h"><div class="td-sec"><h2 id="dp-h" tabindex="-1">My day</h2><span>${plural(visits.length, "visit")} · ${plural(groups.length, "place")}</span></div>
  ${visits.length ? `<p class="muted dp-lede">Grouped by building. Use the arrows to change the order. It stays on this phone for today.</p>
  <div class="dp-ready">${waiting.length ? `<button type="button" class="btn" id="dp-ready">Get ready for all (${waiting.length})</button>` : unready ? `<span class="pill AMBER td-st">Not every visit has a Get ready yet</span>` : `<span class="pill GREEN td-st">Get ready done for every visit</span>`}<p class="muted" id="dp-prog" role="status" aria-live="polite">${waiting.length ? "Makes Get ready for each visit that has none or is out of date, one after another. Do it while you have signal." : unready ? "See what each one needs below." : "Saved on this phone, so it works with no signal."}</p><div id="dp-work" class="dp-work"></div></div>
  ${visits.every((r) => visitState(r, today) === "signed") ? "" : `<details class="dp-bring"${plan.ticks.length < bring.length + 1 ? " open" : ""}><summary><b>Before you go</b> <span class="muted">${plural(bring.length + 1, "thing")}</span></summary>
    <ul class="dp-list">${tick("lone", LONE_WORKING, "dp-lone")}${bring.map((t) => tick(same(t), t)).join("")}</ul></details>`}
  <ol class="dp-places">${groups.map(place).join("")}</ol>` : ""}
  ${wu.length ? `<div class="dp-end"><h3>End of day: still to write up</h3><p class="muted">Write up and sign within ${TIMING.lateEntryHours} hours of the visit. After that it needs a late entry with the reason.</p>
    <ul class="dp-list">${wu.map((x) => `<li><a href="${draftHref(x.r)}">${esc(first(x.r))}</a> · <span class="${x.late || x.hoursLeft < 6 ? "bad" : "muted"}">${left(x)}</span></li>`).join("")}</ul></div>` : ""}</section>`;
}

// The time and the one status of a visit; under it, who is going and what the status needs you to know. Words, not only colour.
const headOf = (v) => `${v.time ? `<span class="dp-time">${v.booked ? "" : "about "}${esc(v.time)}</span>` : `<span class="muted">No time set</span>`}<span class="pill ${v.status.tone} td-st">${v.status.word}</span>`;
const whoOf = (v) => `<div class="dp-line"><span class="muted">Worker:</span> ${esc(v.worker || "No key worker yet")}</div>${v.status.note ? `<div class="dp-line${v.status.word === "Needs information" ? " warn-text" : ""}">${esc(v.status.note)}.</div>` : ""}`;
function teamCard(visits, today) {
  if (!visits.length) return "";
  const groups = planGroups(visits, [], today), info = new Map(visits.map((r) => [r.id, visitInfo(r, today)]));
  const counts = (list) => { const n = {}; for (const r of list) n[info.get(r.id).status.word] = (n[info.get(r.id).status.word] ?? 0) + 1; return Object.entries(n).map(([w, k]) => `${k} ${w.toLowerCase()}`).join(" · "); };
  return `<section class="card dp" id="my-day" aria-labelledby="dp-h"><div class="td-sec"><h2 id="dp-h" tabindex="-1">Your team's visits today</h2><span>${plural(visits.length, "visit")} · ${plural(groups.length, "place")}</span></div>
  <p class="muted dp-lede">${esc(counts(visits))}</p>
  <div class="dp-places">${groups.map((g) => `<details class="dp-bring"${groups.length <= 3 ? " open" : ""}><summary><b>${esc(g.name)}</b> <span class="muted">${esc(counts(g.visits))}</span></summary>
    <ol class="dp-visits">${g.visits.map((r) => { const v = info.get(r.id); return `<li class="dp-v" data-id="${esc(r.id)}"><div class="dp-vh"><b><a href="#/residents/${esc(r.id)}">${esc(r.name)}</a></b>${headOf(v)}</div>${whoOf(v)}${v.overdue ? `<div class="td-tags"><span class="pill RED td-st">${esc(v.overdue)}</span></div>` : ""}</li>`; }).join("")}</ol></details>`).join("")}</div></section>`;
}

// Buttons: order arrows and ticks are saved straight away; "Get ready for all" runs one visit at a time.
// deps: { mine(): today's residents, card(): the card's HTML now, today, who, store, prepare(r, el): shows the AI card in el, reload(), fail(e) }
export function wireDayPlan(root, deps) {
  const { mine, card, today, who, store, prepare, reload, fail } = deps, box = root.querySelector("#my-day");
  if (!box) return;
  const plan = readPlan(store, who, today), groups = () => planGroups(dayVisits(mine(), today), plan.order, today);
  // Draw the card again and put the focus back where it was, so keyboard and screen-reader users keep their place.
  const redraw = (sel) => { const t = document.createElement("div"); t.innerHTML = card(); box.replaceWith(...t.children); wireDayPlan(root, deps); const f = root.querySelector(sel); (f && !f.disabled ? f : root.querySelector("#dp-h"))?.focus?.(); };
  const keep = (order, sel) => { plan.order = order; savePlan(store, who, plan); redraw(sel); };
  box.querySelectorAll("[data-dp-v]").forEach((b) => (b.onclick = () => keep(moveVisit(groups(), b.dataset.dpV, +b.dataset.dir), `[data-dp-v="${CSS.escape(b.dataset.dpV)}"][data-dir="${b.dataset.dir}"]`)));
  box.querySelectorAll("[data-dp-p]").forEach((b) => (b.onclick = () => keep(movePlace(groups(), b.dataset.dpP, +b.dataset.dir), `[data-dp-p="${CSS.escape(b.dataset.dpP)}"][data-dir="${b.dataset.dir}"]`)));
  box.querySelectorAll("[data-dp-tick]").forEach((c) => (c.onchange = () => { plan.ticks = c.checked ? [...plan.ticks, c.dataset.dpTick] : plan.ticks.filter((k) => k !== c.dataset.dpTick); savePlan(store, who, plan); }));
  const go = box.querySelector("#dp-ready");
  if (go) go.onclick = async () => {
    const list = toPrepare(dayVisits(mine(), today), today), say = box.querySelector("#dp-prog");
    go.disabled = true;
    let done = 0;
    for (const r of list) {
      say.textContent = `Getting ready ${done + 1} of ${list.length}: ${r.name}…`;
      try { await prepare(r, box.querySelector("#dp-work")); done++; } catch (e) {
        box.querySelector("#dp-work").innerHTML = "";
        say.textContent = e.offline ? `No signal: ${done} of ${list.length} ready. Try again when you have signal.` : `${done} of ${list.length} ready. ${r.name}'s Get ready could not be made.`;
        go.disabled = false; if (!e.offline) fail(e); return;
      }
    }
    await reload(); // the new Get ready pages are now in the copy on this phone
    redraw("#dp-h");
    const msg = root.querySelector("#dp-prog");
    if (msg) msg.textContent = `All ${list.length} ready, and saved on this phone, so they work with no signal.`;
  };
}
