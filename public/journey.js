// Journey map: the weekly plan as a winding path over a calm landscape. Plain SVG, CSS and Web Animations.
// Staff view shows trails per SD-9 risk, overdue "catch up" stops and the journey scale.
// Resident view ("My journey"): plain words, large text, no risk scores, no staff notes.

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const DAY = 864e5;
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const nice = (d) => new Date(d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
const addMonths = (d, m) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCMonth(x.getUTCMonth() + m); return iso(x); };
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const TRAIL_COLOURS = ["#c2603f", "#3f7fb5", "#8a6cc0", "#3c9a6b", "#b58a2a", "#5f7f7a"];
const W = 400, GAP = 120, PAD = 110;

// Icon for a week's focus, from words in its title and risk.
const ICONS = {
  money: `<circle r="7" fill="none" stroke="currentColor" stroke-width="1.8"/><text y="3.6" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">£</text>`,
  health: `<path d="M0 6C-9-1-5-8 0-4 5-8 9-1 0 6Z" fill="currentColor"/>`,
  housing: `<circle cx="-4" cy="0" r="3.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M-.5 0H7M4 0v3M6.5 0v2.5" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/>`,
  mental: `<circle cx="-2" cy="-2" r="3.5" fill="currentColor"/><path d="M-6 5h10a3 3 0 0 0 0-6 4 4 0 0 0-7.5 1A2.6 2.6 0 0 0-6 5Z" fill="currentColor" opacity=".75"/>`,
  work: `<rect x="-7" y="-3" width="14" height="10" rx="2" fill="currentColor"/><path d="M-3-3v-2.5h6V-3" fill="none" stroke="currentColor" stroke-width="1.8"/>`,
  social: `<circle cx="-3.5" cy="-3" r="2.6" fill="currentColor"/><circle cx="3.5" cy="-3" r="2.6" fill="currentColor"/><path d="M-8 6c0-4 2-5.5 4.5-5.5S-1 2-1 6ZM1 6c0-4 2-5.5 4.5-5.5S8 2 8 6Z" fill="currentColor"/>`,
  safety: `<path d="M0-7 6-4.5V0c0 4-2.6 6.4-6 7.5C-3.4 6.4-6 4-6 0v-4.5Z" fill="currentColor"/>`,
  other: `<circle r="4" fill="currentColor"/>`,
};
const iconFor = (text) => {
  const t = text.toLowerCase();
  if (/safeguard|safety|risk to|harm/.test(t)) return "safety";
  if (/money|rent|budget|debt|benefit|bill|£/.test(t)) return "money";
  if (/mental|mood|anxiety|steadier|calm|wellbeing/.test(t)) return "mental";
  if (/health|gp|doctor|dentist|medic/.test(t)) return "health";
  if (/work|job|college|course|education|training|cv/.test(t)) return "work";
  if (/social|isolation|group|friend|football|active|community/.test(t)) return "social";
  if (/hous|tenan|licence|flat|home|move/.test(t)) return "housing";
  return "other";
};

// Works out each stop's dates and state from the plan, notes and proofs.
export function stopsFor(r, today = iso(Date.now())) {
  const start = r.roadmap.start ?? r.moveIn;
  return r.roadmap.weeks.map((w, i) => {
    const from = iso(Date.parse(start) + (w.week - 1) * 7 * DAY), to = iso(Date.parse(from) + 6 * DAY);
    const notes = r.notes.filter((n) => n.date >= from && n.date <= to);
    const proofs = r.proofs.filter((p) => p.date >= from && p.date <= to).map((p) => p.name)
      .concat(notes.filter((n) => n.proof).map((n) => n.proof), notes.some((n) => !n.proof && /saved in proofs/i.test(n.text)) ? ["Saved in Proofs (see note)"] : []);
    const state = notes.length ? (proofs.length ? "done" : "talk") : from <= today && today <= to ? "current" : to < today ? "overdue" : "upcoming";
    const words = notes.flatMap((n) => n.text.match(/"[^"]+"|“[^”]+”/g) ?? []);
    const next = notes.at(-1)?.text.match(/Next step:?\s*(.*)$/i)?.[1] ?? "";
    return { ...w, i, from, to, notes, proofs, state, words, next, icon: iconFor(`${w.title} ${w.risk}`) };
  });
}

const STATE_WORDS = { done: "Done, proof on file", talk: "Done, talk only: add proof", current: "This week", overdue: "Catch up", upcoming: "Coming up" };
const RESIDENT_WORDS = { done: "Done", talk: "Done", current: "This week", overdue: "Coming up", upcoming: "Coming up" };

export function renderJourney(el, r, { resident = false, onMilestone, photo = "" } = {}) {
  const today = iso(Date.now()), stops = stopsFor(r, today), n = stops.length;
  const first = r.name.split(" ")[0], initials = r.name.split(" ").map((p) => p[0]).join("");
  const H = PAD * 2 + (n + 1) * GAP;
  // Points bottom to top: 0 = moved in, 1..n = stops, n+1 = ready to move on.
  const pts = Array.from({ length: n + 2 }, (_, i) => ({ x: W / 2 + 115 * Math.sin(i * 1.35), y: H - PAD - i * GAP }));
  const curve = (list, dx = 0) => list.map((p, i) => (i ? `C${list[i - 1].x + dx} ${list[i - 1].y - GAP / 2} ${p.x + dx} ${p.y + GAP / 2} ${p.x + dx} ${p.y}` : `M${p.x + dx} ${p.y}`)).join(" ");
  const reached = stops.filter((s) => s.state === "done" || s.state === "talk").length;
  // The avatar stands on today's stop: before the plan it waits at "Moved in", after it at the last stop.
  const nowIdx = stops.findIndex((s) => today <= s.to);
  const here = !n ? 0 : nowIdx === -1 ? n : today < stops[0].from ? 0 : nowIdx + 1;
  const filled = curve(pts.slice(0, Math.max(1, Math.max(...stops.filter((s) => s.state === "done" || s.state === "talk").map((s) => s.i + 1), 0)) + 1));

  // Trails: one per SD-9 risk, linked to stops by the risk's first word.
  const risks = resident ? [] : [...r.risks].sort((a, b) => b.score - a.score).slice(0, TRAIL_COLOURS.length);
  const key = (name) => name.split(" ")[0].toLowerCase();
  const linked = (s, k) => `${s.risk} ${s.title}`.toLowerCase().includes(key(k.name));

  // Landmarks placed by date between the stops either side.
  const yFor = (date) => {
    if (date <= (stops[0]?.from ?? today)) return { ...pts[0], at: 0 };
    for (let i = 0; i < n; i++) {
      const a = stops[i], b = stops[i + 1];
      if (!b || date < b.from) {
        const span = b ? Date.parse(b.from) - Date.parse(a.from) : 7 * DAY, t = Math.min(1, (Date.parse(date) - Date.parse(a.from)) / span);
        const p = pts[i + 1], q = pts[i + 2];
        return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, at: i + 1 + t };
      }
    }
    return { ...pts[n + 1], at: n + 1 };
  };
  const marks = [
    ["3-month review (SD-12)", addMonths(r.moveIn, 3)], ["6-month review", addMonths(r.moveIn, 6)], ...(r.deadline ? [["BCC deadline", r.deadline]] : []),
  ].map(([label, date]) => ({ label, date, ...yFor(date) })).filter((m) => m.at > 0 && m.at < n + 1);

  // Calm landscape: hills, a river, trees and houses away from the path.
  let seed = [...r.id].reduce((a, c) => a + c.charCodeAt(0), 7);
  const rand = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const scenery = [];
  for (let y = H - 40; y > 0; y -= 70) {
    const near = pts.reduce((a, p) => (Math.abs(p.y - y) < Math.abs(a.y - y) ? p : a)), left = near.x > W / 2;
    const x = left ? 18 + rand() * 70 : W - 88 + rand() * 70;
    scenery.push(rand() < 0.7
      ? `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)})"><rect x="-1.5" y="2" width="3" height="9" style="fill:var(--map-trunk)"/><circle r="9" style="fill:var(${rand() < 0.5 ? "--map-tree" : "--map-tree2"})"/></g>`
      : `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)})"><rect x="-10" y="-4" width="20" height="14" rx="1.5" style="fill:var(--map-house)"/><path d="M-12-3 0-13 12-3Z" style="fill:var(--map-roof)"/><rect x="-2.5" y="3" width="5" height="7" style="fill:var(--map-door)"/></g>`);
  }
  const hills = Array.from({ length: Math.ceil(H / 380) }, (_, k) => `<path d="M0 ${H - k * 380} Q${W * 0.3} ${H - k * 380 - 90} ${W * 0.6} ${H - k * 380 - 30} T${W} ${H - k * 380 - 60} V${H - k * 380 + 40} H0Z" style="fill:var(${k % 2 ? "--map-hill2" : "--map-hill1"})"/>`).join("");
  const riverY = H * 0.45;
  const river = `<path d="M-10 ${riverY} C${W * 0.25} ${riverY - 60} ${W * 0.45} ${riverY + 70} ${W * 0.7} ${riverY + 10} S${W + 10} ${riverY - 40} ${W + 10} ${riverY - 40}" fill="none" style="stroke:var(--map-river)" stroke-width="16" stroke-linecap="round"/>`;

  const label = (s) => `Week ${s.week}, ${nice(s.from)} to ${nice(s.to)}: ${s.title}. ${(resident ? RESIDENT_WORDS : STATE_WORDS)[s.state]}.`;
  const node = (s) => {
    const p = pts[s.i + 1], side = p.x > W / 2 ? -1 : 1, st = resident && s.state === "overdue" ? "upcoming" : resident && s.state === "talk" ? "done" : s.state;
    const tag = resident ? "" : { done: "Proof on file", talk: "Add proof", overdue: "Catch up" }[st] ?? "";
    return `<g class="stop ${st}" data-i="${s.i}" transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})" tabindex="0" role="button" aria-label="${esc(label(s))}" style="--d:${0.6 + s.i * 0.12}s">
      <title>${esc(label(s))}</title><g class="pop">
      ${st === "current" ? `<circle class="glow" r="30"/>` : ""}
      <circle class="disc" r="21"/>
      <g class="ico" style="color:${st === "done" ? "#fff" : st === "upcoming" ? "var(--map-ico-dim)" : "var(--brand)"}">${ICONS[s.icon]}</g>
      ${st === "done" ? `<g transform="translate(15 -15)"><circle r="7.5" style="fill:var(--map-done);stroke:var(--map-disc)" stroke-width="2"/><path d="M-3 0l2 2 4-4" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round"/></g>` : ""}
      ${risks.filter((k) => linked(s, k)).map((k, j) => `<circle cx="${-14 + j * 7}" cy="22" r="3.2" fill="${TRAIL_COLOURS[risks.indexOf(k)]}" style="stroke:var(--map-disc)" stroke-width="1"/>`).join("")}
      <text class="t1" x="${side * 32}" y="-2" text-anchor="${side > 0 ? "start" : "end"}">${esc(s.title.length > 24 ? `${s.title.slice(0, 23)}…` : s.title)}</text>
      <text class="t2" x="${side * 32}" y="14" text-anchor="${side > 0 ? "start" : "end"}">Week ${s.week}${tag ? ` · ${tag}` : ""}</text></g></g>`;
  };
  const flag = (m, i) => {
    const side = m.x > W / 2 ? -1 : 1, fx = m.x + side * 46;
    return `<g class="flag" transform="translate(${fx.toFixed(1)} ${m.y.toFixed(1)})" style="--d:${1 + i * 0.15}s"><title>${esc(`${m.label}: ${nice(m.date)}`)}</title>
      <path d="M0 8V-16" style="stroke:var(--map-pole)" stroke-width="1.6"/><path d="M0-16h${side * 14}l${-side * 4} 4 ${side * 4} 4H0Z" style="fill:var(--amber)"/>
      <text x="${side * 6}" y="22" text-anchor="${side > 0 ? "start" : "end"}" class="t2">${esc(m.label)} · ${esc(nice(m.date))}</text></g>`;
  };
  const end = (p, text, sub) => `<g transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})"><circle r="14" style="fill:var(--map-disc);stroke:var(--brand)" stroke-width="2"/><path d="M-4 3V-7M-4-7h9l-2 3 2 3h-9" style="stroke:var(--brand);fill:var(--brand)" stroke-width="1.6"/>
    <text class="t1" x="${p.x > W / 2 ? -22 : 22}" y="-1" text-anchor="${p.x > W / 2 ? "end" : "start"}">${esc(text)}</text><text class="t2" x="${p.x > W / 2 ? -22 : 22}" y="14" text-anchor="${p.x > W / 2 ? "end" : "start"}">${esc(sub)}</text></g>`;

  el.innerHTML = `<div class="journey${resident ? " resident" : ""}">
    <div class="journey-bar">
      ${risks.length ? `<div class="chips trail-chips" role="group" aria-label="Show trails">${risks.map((k, j) => `<button class="chip" aria-pressed="true" data-k="${j}"><i style="background:${TRAIL_COLOURS[j]}"></i>${esc(k.name)}</button>`).join("")}</div>` : ""}
      <div class="row journey-tools"><button class="btn ghost sm" data-act="now">Jump to now</button>
        <button class="btn ghost sm" data-act="out" aria-label="Zoom out">−</button><button class="btn ghost sm" data-act="in" aria-label="Zoom in">+</button>
        <button class="btn ghost sm" data-act="fit">Whole journey</button>
        <button class="btn ghost sm" data-act="list" aria-pressed="false">List view</button></div></div>
    <div class="milestone" role="status" hidden></div>
    <div class="map-scroll" tabindex="-1">
      <svg class="map" viewBox="0 0 ${W} ${H}" width="100%" role="group" aria-label="${esc(first)}'s journey map: ${n} weekly stops from moving in to moving on">
        <defs><linearGradient id="half" x1="0" y1="1" x2="0" y2="0"><stop offset=".5" style="stop-color:var(--map-half)"/><stop offset=".5" style="stop-color:var(--map-disc)"/></linearGradient></defs><rect width="${W}" height="${H}" style="fill:var(--map-bg)"/>${hills}${river}${scenery.join("")}
        ${risks.map((k, j) => `<path class="trail" data-k="${j}" d="${curve(pts, 15 + j * 5)}" stroke="${TRAIL_COLOURS[j]}"/>`).join("")}
        <path class="road" d="${curve(pts)}" pathLength="1"/><path class="road-line" d="${curve(pts)}" pathLength="1"/>
        <path class="road-done" d="${filled}" pathLength="1"/>
        ${marks.map(flag).join("")}
        ${end(pts[0], "Moved in", nice(r.moveIn))}${end(pts[n + 1], "Ready to move on", "Your next home")}
        ${stops.map(node).join("")}
        <g class="avatar-pin" transform="translate(${pts[here].x.toFixed(1)} ${(pts[here].y - 40).toFixed(1)})"><g class="bob"><path d="M0 16 -6 6H6Z" style="fill:var(--brand)"/><circle r="14" style="fill:var(--brand);stroke:var(--map-disc)" stroke-width="2.5"/>${photo ? `<clipPath id="pin-clip"><circle r="12.5"/></clipPath><image href="${esc(photo)}" x="-12.5" y="-12.5" width="25" height="25" clip-path="url(#pin-clip)" preserveAspectRatio="xMidYMid slice"><title>${esc(r.name)}</title></image>` : `<text y="4.5" text-anchor="middle" fill="#fff" font-size="11.5" font-weight="700">${esc(initials)}</text>`}</g></g>
      </svg></div>
    <ol class="stop-list" hidden>${stops.map((s) => `<li><button class="stop-row ${s.state}" data-i="${s.i}"><b>Week ${s.week}: ${esc(s.title)}</b><span>${esc(nice(s.from))} to ${esc(nice(s.to))} · ${esc((resident ? RESIDENT_WORDS : STATE_WORDS)[s.state])}</span></button></li>`).join("")}</ol>
    ${risks.length ? `<div class="muted">Trails: each coloured line is one SD-9 need. Dots on a stop show which needs it works on.</div>` : ""}
  </div>
  <div class="sheet" role="dialog" aria-modal="false" aria-labelledby="sheet-h" hidden></div>`;

  const root = el.querySelector(".journey"), svg = el.querySelector(".map"), scroller = el.querySelector(".map-scroll"), sheet = el.querySelector(".sheet");
  let zoom = 1, lastFocus = null;
  // Zoom out as far as the whole journey fitting in the box; zoom in to 2.5x. Keeps the same spot in the middle.
  const fitZoom = () => Math.min(1, (scroller.clientHeight - 12) / ((scroller.clientWidth * H) / W));
  const setZoom = (z) => {
    const mid = (scroller.scrollTop + scroller.clientHeight / 2) / scroller.scrollHeight, min = fitZoom();
    zoom = Math.min(2.5, Math.max(min, z));
    svg.style.width = `${zoom * 100}%`;
    svg.style.margin = zoom < 1 ? "0 auto" : "";
    scroller.scrollTop = mid * scroller.scrollHeight - scroller.clientHeight / 2;
    el.querySelector('[data-act="out"]').disabled = zoom <= min + 0.001;
    el.querySelector('[data-act="in"]').disabled = zoom >= 2.5;
  };
  scroller.addEventListener("wheel", (e) => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); setZoom(zoom * (e.deltaY > 0 ? 0.9 : 1.1)); } }, { passive: false });
  const scrollTo = (i, smooth = true) => { const y = (pts[i].y / H) * svg.getBoundingClientRect().height; scroller.scrollTo({ top: y - scroller.clientHeight / 2, behavior: smooth && !calm() ? "smooth" : "auto" }); };

  // Card that slides up when a stop is tapped.
  const open = (i) => {
    const s = stops[i];
    lastFocus = document.activeElement;
    sheet.innerHTML = `<div class="sheet-in"><div class="row between"><div><div class="label">Week ${s.week} · ${esc(nice(s.from))} to ${esc(nice(s.to))}</div><h2 id="sheet-h" tabindex="-1">${esc(s.title)}</h2></div><button class="btn ghost sm" data-act="close" aria-label="Close">✕</button></div>
      <div><b>${resident ? "What we are working towards" : "Planned outcome"}:</b> ${esc(s.outcome)}</div>
      <div class="pill ${s.state === "done" ? "GREEN" : s.state === "overdue" && !resident ? "AMBER" : "soft"}">${esc((resident ? RESIDENT_WORDS : STATE_WORDS)[s.state])}</div>
      ${resident ? "" : `${s.notes.length ? `<div class="label">What happened</div>${s.notes.map((x) => `<div>${esc(nice(x.date))} · ${esc(x.worker)}: ${esc(x.text)}</div>`).join("")}` : ""}
      ${s.words.length ? `<div class="label">${esc(first)}'s own words</div>${s.words.map((w) => `<blockquote>${esc(w)}</blockquote>`).join("")}` : ""}
      <div class="label">Proof</div><div>${s.proofs.length ? s.proofs.map(esc).join("<br>") : `<span class="warn-text">No proof yet. Proof to save: ${esc(s.proof)}</span>`}</div>
      ${s.next ? `<div class="label">Next step</div><div>${esc(s.next)}</div>` : ""}
      <div class="actions"><a class="btn" href="#/prep/${r.id}">Get ready</a><a class="btn ghost" href="#/residents/${r.id}/files">Add proof</a></div>`}</div>`;
    sheet.hidden = false;
    requestAnimationFrame(() => sheet.classList.add("open"));
    sheet.querySelector("#sheet-h").focus();
  };
  const close = () => { sheet.classList.remove("open"); setTimeout(() => (sheet.hidden = true), calm() ? 0 : 250); lastFocus?.focus(); };

  el.addEventListener("click", (e) => {
    const stop = e.target.closest("[data-i]"), act = e.target.closest("[data-act]")?.dataset.act;
    if (stop) return open(+stop.dataset.i);
    if (act === "close") return close();
    if (act === "now") return scrollTo(here);
    if (act === "in" || act === "out") return setZoom(zoom * (act === "in" ? 1.4 : 1 / 1.4));
    if (act === "fit") return setZoom(0);
    if (act === "list") { const b = e.target.closest("button"), on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", on); scroller.hidden = on; el.querySelector(".stop-list").hidden = !on; return; }
    const chip = e.target.closest(".chip");
    if (chip) {
      chip.setAttribute("aria-pressed", chip.getAttribute("aria-pressed") !== "true");
      const on = [...el.querySelectorAll(".chip")].filter((c) => c.getAttribute("aria-pressed") === "true").map((c) => +c.dataset.k);
      el.querySelectorAll(".trail").forEach((t) => t.classList.toggle("off", !on.includes(+t.dataset.k)));
      el.querySelectorAll(".stop").forEach((g) => g.classList.toggle("dim", on.length < risks.length && !risks.some((k, j) => on.includes(j) && linked(stops[+g.dataset.i], k))));
    }
  });
  el.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !sheet.hidden) return close();
    const stop = e.target.closest?.("g.stop");
    if (stop && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); open(+stop.dataset.i); }
  });

  // Animations: the path draws itself, stops pop in, and a newly reached stop gets a walk and a banner.
  if (!calm()) root.classList.add("animate");
  const seenKey = `journey-seen-${r.id}`, seen = localStorage.getItem(seenKey); // null on the first visit: no banner then
  localStorage.setItem(seenKey, reached);
  requestAnimationFrame(() => scrollTo(here, false));
  if (!resident && seen !== null && Number(seen) < reached) {
    const s = stops.filter((x) => x.state === "done" || x.state === "talk").at(-1), from = pts[Math.max(0, here - 1)], to = pts[here];
    const banner = el.querySelector(".milestone");
    banner.textContent = `Milestone reached: ${s.title}`;
    banner.hidden = false;
    setTimeout(() => (banner.hidden = true), 6000);
    if (!calm()) {
      el.querySelector(".avatar-pin").animate([{ transform: `translate(${from.x}px, ${from.y - 40}px)` }, { transform: `translate(${to.x}px, ${to.y - 40}px)` }], { duration: 1400, easing: "cubic-bezier(.4,0,.2,1)", delay: 900, fill: "backwards" });
      el.querySelector(".road-done").animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 1400, delay: 900, fill: "backwards" });
    }
    onMilestone?.(s);
  }
}

// 1-10 journey scale per need (10 = self-reliant), start vs now. Risk scores are turned round: journey = 11 - risk.
const STEPS = [[2, "Stuck"], [4, "Accepting help"], [6, "Taking part"], [8, "Learning to do it"], [10, "Self-reliant"]];
const stepWord = (j) => STEPS.find(([max]) => j <= max)[1];
export function journeyScale(r) {
  const start = r.baseline ?? r.risks;
  return `<div class="card"><h2>Journey scale</h2><div class="muted">Each need from 1 (stuck) to 10 (self-reliant). Hollow marker: at move-in. Filled: now.</div>
    ${[...r.risks].sort((a, b) => b.score - a.score).map((k) => {
      const was = start.find((s) => s.name === k.name), now = 11 - k.score, then = was ? 11 - was.score : now, d = now - then;
      return `<div class="scale-row"><div class="row between"><span>${esc(k.name)}</span><span class="muted">${d > 0 ? `<b class="good">↑ ${d}</b>` : d < 0 ? `<b class="warn-text">↓ ${-d}</b>` : "→ same"} · ${esc(stepWord(now))} (${now}/10)</span></div>
        <div class="scale" role="img" aria-label="${esc(k.name)}: ${then} at move-in, ${now} now, out of 10"><div class="scale-fill" style="width:${now * 10}%"></div><span class="mk then" style="left:${then * 10}%"></span><span class="mk now" style="left:${now * 10}%"></span></div></div>`;
    }).join("")}</div>`;
}
