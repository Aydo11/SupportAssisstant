// The growth tree: the resident's own picture of their progress, put together from treeParts() (outcomes.js).
// Every part sits at a place fixed by its number, so a new leaf never moves an old one and nothing is ever taken away.
// leaves: steps they did alone. branches: outcomes reached. flowers: milestone awards given (each with its signed note).
// Parts new since the tree was last shown to them grow in once (Web Animations API), and not at all with reduced motion.
import { treeParts, treeOn } from "./outcomes.js";
import { ART } from "./treeart.js"; // tree.webp: the parts, modelled in Blender (art/tree.py)
import { streaksOn, streakLines, milestones, goalsReached, goalsTicked, nextStep } from "./growthplus.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const ukDay = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const r1 = (x) => Math.round(x * 10) / 10;
const BARK = "#6e5a47";
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// Where branch k goes: a fan of limbs from the trunk, spread by the golden ratio so each new one lands in the widest gap.
// Wide limbs start low and reach out; upright ones start high and reach up, which gives the crown its shape.
const DEG = Math.PI / 180;
function branchAt(k) {
  const f = (k * 0.618034 + 0.31) % 1, ang = (f - 0.5) * 150, wide = Math.abs(ang) / 75;
  const y0 = 150 + wide * 100 + ((k * 37) % 11) - 5, len = (52 + wide * 66) * 0.86 ** Math.floor(k / 10);
  const x1 = 200 + Math.sin(ang * DEG) * len, y1 = y0 - Math.cos(ang * DEG) * len;
  const cx = 200 + Math.sin(ang * DEG) * len * 0.5, cy = y0 - len * (0.3 + 0.25 * Math.cos(ang * DEG));
  return { d: `M200 ${r1(y0)} Q${r1(cx)} ${r1(cy)} ${r1(x1)} ${r1(y1)}`, w: r1(Math.max(1.4, 5 - k * 0.16)) };
}
// Where leaf j goes: a sunflower spiral through the crown, wider than tall, so each new one fills in at the edge.
function leafAt(j) {
  const a = j * 2.39996, rad = Math.min(128, 15 * Math.sqrt(j + 1));
  return { x: r1(200 + Math.cos(a) * rad * 1.2), y: r1(138 + Math.sin(a) * rad * 0.72), turn: Math.round(a / DEG) % 360 };
}
// Where flower k goes: the same kind of spiral, turned, so flowers sit among the leaves and never on top of one another.
const flowerAt = (k) => { const a = k * 2.39996 + 1.3, rad = 34 + 20 * Math.sqrt(k); return [r1(200 + Math.cos(a) * rad * 1.25), r1(132 + Math.sin(a) * rad * 0.6)]; };
// Blossom j: pale five-petal flowers scattered through the crown, eight for each support plan goal reached.
const blossomAt = (j) => { const a = j * 2.39996 + 0.6, rad = 22 + 13 * Math.sqrt(j); return [r1(200 + Math.cos(a) * Math.min(rad, 120) * 1.2), r1(136 + Math.sin(a) * Math.min(rad, 120) * 0.66)]; };
// Milestone marker k: a small stone on the ground, numbered left to right in the order they happened, around the trunk.
const markAt = (k) => [k < 4 ? 32 + k * 29 : 281 + (k - 4) * 26, 335];
// One modelled part, drawn at its place. Leaves and flowers are a strip of frames, closed to open: the last frame shows.
function part([x, y, w, h, px, py], frames = 1) {
  const W = w * ART.k, H = h * ART.k;
  return `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${r1(px + (frames - 1) * W)} ${py} ${r1(W)} ${r1(H)}"><image${frames > 1 ? ` class="gt-strip" data-w="${r1(W)}"` : ""} href="/tree.webp" width="${ART.size[0]}" height="${ART.size[1]}"/></svg>`;
}
// The twig each leaf sits on: from the nearest place on the trunk or an earlier leaf, so later leaves never change it.
function twigs(n) {
  const from = [0, 1, 2, 3, 4, 5, 6].map((i) => ({ x: 200, y: 112 + i * 20 })), out = [];
  for (let j = 0; j < n; j++) {
    const p = leafAt(j), near = from.reduce((a, b) => (Math.hypot(b.x - p.x, b.y - p.y) < Math.hypot(a.x - p.x, a.y - p.y) ? b : a));
    out.push({ ...p, from: near, way: ((Math.round(Math.atan2(near.y - p.y + 6, p.x - near.x) / DEG / 45) + (j % 3) - 1) % 8 + 8) % 8 }); from.push(p);
  }
  return out;
}

// seen: { leaves, branches, flowers, blossoms } already shown to them (parts after these are new). null: nothing is new.
// blossoms: support plan goals reached. marks: milestones, drawn as numbered stones (the words are beside the tree).
export function treeSvg(parts, { seen = null, label = "Tree", blossoms = 0, marks = [] } = {}) {
  const isNew = (k, i) => seen && i >= (Number(seen[k]) || 0) ? ' data-new="1"' : "";
  const { leaves, branches, flowers } = parts, on = twigs(leaves.length), top = leaves.length > 30 || flowers.length > 9 || blossoms > 3 ? 0 : 56, at = ([x, y], inner) => `<g transform="translate(${x} ${y})">${inner}</g>`;
  return `<svg class="gt-svg" viewBox="0 ${top} 400 ${360 - top}" role="img" aria-label="${esc(label)}" focusable="false">
  <ellipse cx="200" cy="345" rx="66" ry="8" opacity=".2"/>
  ${branches.map((_, k) => { const b = branchAt(k), art = ART.limb[k]; return `<g class="gt-branch" data-at="200 ${b.d.split(" ")[1]}"${isNew("branches", k)}>${art ? part(art) : `<path d="${b.d}" stroke="${BARK}" stroke-width="${b.w}" fill="none" stroke-linecap="round"/>`}</g>`; }).join("")}
  ${part(ART.base[0])}
  ${on.map((p, j) => `<path class="gt-twig" d="M${p.from.x} ${p.from.y} Q${r1((p.from.x + p.x) / 2)} ${r1((p.from.y + p.y) / 2 + 4)} ${p.x} ${p.y}" stroke="${BARK}" stroke-width="1.8" fill="none" stroke-linecap="round"${isNew("leaves", j) ? ' data-in="1"' : ""}/>`).join("")}
  ${on.map((p, j) => at([p.x, p.y], `<g class="gt-leaf"${isNew("leaves", j)}>${part(ART.leaf[p.way], ART.frames)}</g>`)).join("")}
  ${Array.from({ length: Math.min(blossoms, 8) * 8 }, (_, j) => at(blossomAt(j), `<g class="gt-blossom"${isNew("blossoms", Math.floor(j / 8))}>${part(ART.blossom[0], ART.frames)}</g>`)).join("")}
  ${flowers.map((_, k) => at(flowerAt(k), `<g class="gt-flower"${isNew("flowers", k)}>${part(ART.flower[0], ART.frames)}</g>`)).join("")}
  ${marks.slice(0, 9).map((m, k) => { const [x, y] = markAt(k); return `<g class="gt-mark" transform="translate(${x} ${y})"><title>${esc(m.text)}</title>${part(ART.stone[0])}<text y="4" text-anchor="middle" font-size="11" font-weight="700" fill="#3b2f25">${k + 1}</text></g>`; }).join("")}
</svg>`;
}

// The tree with its facts in words beside it (words as well as the picture). who: "Your" on the resident's screens,
// "Robin's" for staff. noteHref: a link maker for each award's signed note, or null to show the date only.
// extra (growthPlus): blossoms, milestone marks and streak lines, when the person has them on.
export function treeHtml(parts, { who = "Your", first = "", seen = null, noteHref = null, big = false, extra = null } = {}) {
  const { leaves, branches, flowers } = parts, you = who === "Your", { blossoms = 0, marks = [], streaks = [] } = extra ?? {};
  const label = `${who} tree: ${plural(leaves.length, "leaf", "leaves")}, ${plural(branches.length, "branch", "branches")}, ${plural(flowers.length, "flower", "flowers")}${blossoms ? `, in blossom for ${plural(blossoms, "goal", "goals")} reached` : ""}`;
  const badges = streaks.length ? `<ul class="gt-streaks" aria-label="Streaks">${streaks.map((x) => `<li>${esc(x.text)}</li>`).join("")}</ul>` : "";
  const markList = marks.length ? `<ol class="gt-marks" aria-label="Milestones">${marks.map((m) => `<li>${esc(m.text)} <span class="muted">${noteHref && m.noteId ? `<a href="${esc(noteHref(m.noteId))}">${esc(ukDay(m.date))}</a>` : esc(ukDay(m.date))}</span></li>`).join("")}</ol>` : "";
  const empty = !leaves.length && !branches.length && !flowers.length;
  return `<figure class="gt${big ? " gt-big" : ""}">${badges}${treeSvg(parts, { seen, label, blossoms, marks })}
  <figcaption>${empty ? `<p>${you ? "Your tree grows from things you do. The first leaf comes with the first step you take on your own." : `${esc(first)}'s tree grows from signed notes: a step done alone, a goal reached, a milestone. Nothing yet.`}</p>` : `<ul class="gt-key">
    <li><span class="gt-dot leaf" aria-hidden="true"></span><b>${plural(leaves.length, "leaf", "leaves")}</b>: ${you ? "steps you did on your own" : `steps ${esc(first)} did alone`}</li>
    <li><span class="gt-dot branch" aria-hidden="true"></span><b>${plural(branches.length, "branch", "branches")}</b>: ${you ? "goals you reached" : "outcomes reached"}</li>
    <li><span class="gt-dot flower" aria-hidden="true"></span><b>${plural(flowers.length, "flower", "flowers")}</b>: ${you ? "milestones you chose" : "milestones they chose"}</li></ul>
    ${blossoms ? `<div class="gt-bloom"><span class="gt-dot blossom" aria-hidden="true"></span><b>In blossom</b>: ${you ? `${plural(blossoms, "goal", "goals")} you reached` : `${plural(blossoms, "support plan goal", "support plan goals")} reached`}</div>` : ""}
    ${markList || (flowers.length ? `<ul class="gt-awards">${[...flowers].reverse().map((f) => `<li>${esc(f.text)} <span class="muted">${noteHref ? `<a href="${esc(noteHref(f.noteId))}">${esc(ukDay(f.date))}</a>` : esc(ukDay(f.date))}</span></li>`).join("")}</ul>` : "")}`}</figcaption></figure>`;
}

// Grow the new parts in, once: branches reach out, then twigs, leaves and flowers open. Nothing moves with reduced motion.
export function growIn(root) {
  if (!root || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const ease = "cubic-bezier(.2,.7,.2,1)";
  let t = 150;
  root.querySelectorAll(".gt-branch[data-new]").forEach((el) => { el.style.transformOrigin = el.dataset.at.replace(/([\d.]+)/g, "$1px"); el.animate([{ transform: "scale(.05)", opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: "scale(1)", opacity: 1 }], { duration: 1100, delay: t, easing: ease, fill: "backwards" }); t += 180; });
  const twigsNew = root.querySelectorAll(".gt-twig[data-in]");
  root.querySelectorAll(".gt-leaf[data-new], .gt-flower[data-new], .gt-blossom[data-new]").forEach((el, i) => {
    const delay = t + Math.min(i, 14) * 110, strip = el.querySelector(".gt-strip"), w = Number(strip.dataset.w), n = ART.frames - 1;
    twigsNew[i]?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250, delay: Math.max(0, delay - 150), fill: "backwards" });
    el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, delay, fill: "backwards" });
    strip.animate([{ transform: `translateX(${n * w}px)` }, { transform: "translateX(0)" }], { duration: 900, delay, easing: `steps(${n})`, fill: "backwards" });
  });
}
// The counts to save as "seen" once the tree has been shown to them.
export const countsOf = (parts, r = null) => ({ leaves: parts.leaves.length, branches: parts.branches.length, flowers: parts.flowers.length, ...(r && { blossoms: goalsReached(r).length }) });
// UK today, for streaks ("this week" is the UK week).
const ukToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" });
// The blossoms, milestones and streaks for the tree (streaks only when on for them).
export const growthPlus = (r, today = ukToday(), parts = treeParts(r)) => ({ blossoms: goalsReached(r).length, marks: milestones(r, parts), streaks: streaksOn(r) ? streakLines(r, today) : [] });

// ---------- On the resident's own screens (Share check-in, the read-back), only when they have it on ----------
// Share check-in: large and calm, parts new since they last saw it grow in, then those are marked seen.
export const shareTreeHtml = (r) => (treeOn(r) ? `<div class="gt-share">${treeHtml(treeParts(r), { seen: r.growth?.seen ?? {}, big: true, extra: growthPlus(r) })}</div>` : "");
export function shareTreeShown(root, r, api) {
  if (!treeOn(r) || !root.querySelector(".gt-share")) return;
  growIn(root.querySelector(".gt-share"));
  const c = countsOf(treeParts(r), r);
  r.growth = { ...r.growth, seen: c };
  api("/api/growth", { id: r.id, op: "seen", ...c }).catch(() => {}); // no signal: it grows in again next time, nothing is lost
}
// The read-back before they sign: their tree as it stands (this note is not signed yet, so it adds nothing).
// On their page (Overview), for staff: the same tree, with a way to its settings.
export const pageTreeHtml = (r, today = ukToday(), parts = treeParts(r)) => (treeOn(r) ? `<section class="card pg-tree" aria-labelledby="rpo-tree-h"><div class="row between wrap"><h2 id="rpo-tree-h">${esc(String(r.name ?? "").split(" ")[0])}'s growth tree</h2><a class="btn ghost sm" href="#/residents/${encodeURIComponent(r.id)}/progress">Progress and settings</a></div>${treeHtml(parts, { who: `${String(r.name ?? "").split(" ")[0]}'s`, first: String(r.name ?? "").split(" ")[0], extra: growthPlus(r, today, parts) })}</section>` : "");
export const readBackTreeHtml = (r) => (treeOn(r) ? `<div class="rb-tree"><h4>Your tree</h4>${treeHtml(treeParts(r), { extra: growthPlus(r) })}</div>` : "");

// ---------- Their own view: the worker opens it on the tablet to show them. Read-only, large plain words ----------
// Only their tree, their goals (ticked when reached), their next agreed step, their streaks and milestones.
// Never a risk, a score, a staff note or anything about safeguarding: nothing here reads those fields.
export function residentViewHtml(r, today = ukToday()) {
  const first = String(r.name ?? "").split(" ")[0], goals = goalsTicked(r), next = nextStep(r), parts = treeParts(r), plus = growthPlus(r, today, parts);
  const due = next?.due ? ` <span class="muted">by ${esc(ukDay(next.due))}</span>` : "";
  return `<div class="lv-show-in gt-me"><div class="row between wrap"><h1 id="gt-me-h">${esc(first)}'s progress</h1><button type="button" class="btn" data-exit>Exit</button></div>
    ${treeOn(r) ? treeHtml(parts, { seen: r.growth?.seen ?? {}, big: true, extra: plus }) : `${plus.streaks.length ? `<ul class="gt-streaks" aria-label="Streaks">${plus.streaks.map((x) => `<li>${esc(x.text)}</li>`).join("")}</ul>` : ""}
      ${plus.marks.length ? `<section aria-labelledby="gt-me-m"><h2 id="gt-me-m">Milestones</h2><ol class="gt-marks">${plus.marks.map((m) => `<li>${esc(m.text)} <span class="muted">${esc(ukDay(m.date))}</span></li>`).join("")}</ol></section>` : ""}`}
    <section aria-labelledby="gt-me-g"><h2 id="gt-me-g">Your goals</h2>${goals.length ? `<ul class="gt-goals">${goals.map((g) => `<li class="${g.done ? "done" : ""}"><span class="gt-tick" aria-hidden="true">${g.done ? "✓" : ""}</span>${esc(g.text)}${g.done ? ` <span class="muted">Reached ${esc(ukDay(g.date))}</span>` : ""}</li>`).join("")}</ul>` : `<p>Your goals are being put together with your support worker.</p>`}</section>
    <section aria-labelledby="gt-me-n"><h2 id="gt-me-n">Your next step</h2><p>${next ? `${esc(String(next.text).replace(/^./, (c) => c.toUpperCase()))}${due}` : "You will agree your next step together."}</p></section></div>`;
}
