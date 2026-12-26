// The growth tree: the resident's own picture of their progress, drawn as SVG from treeParts() (outcomes.js).
// Every part sits at a place fixed by its number, so a new leaf never moves an old one and nothing is ever taken away.
// leaves: steps they did alone. branches: outcomes reached. flowers: milestone awards given (each with its signed note).
// Parts new since the tree was last shown to them grow in once (Web Animations API), and not at all with reduced motion.
import { treeParts, treeOn } from "./outcomes.js";
import { streaksOn, streakLines, milestones, goalsReached, goalsTicked, nextStep } from "./growthplus.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const ukDay = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const r1 = (x) => Math.round(x * 10) / 10;
const LEAF = ["#5c8a68", "#76a07c", "#4a7757", "#8db38a", "#679670"];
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
const markAt = (k) => [k < 4 ? 92 + k * 24 : 236 + (k - 4) * 24, 334];
// The soft crown behind the leaves fills out as the total grows (counts only ever go up, so it never gets smaller).
const CROWN = [[-74, 14, 54], [74, 14, 54], [0, -38, 64], [-40, -18, 56], [40, -18, 56], [0, 22, 52]];

// seen: { leaves, branches, flowers, blossoms } already shown to them (parts after these are new). null: nothing is new.
// blossoms: support plan goals reached. marks: milestones, drawn as numbered stones (the words are beside the tree).
export function treeSvg(parts, { seen = null, label = "Tree", blossoms = 0, marks = [] } = {}) {
  const isNew = (k, i) => seen && i >= (Number(seen[k]) || 0) ? ' data-new="1"' : "";
  const { leaves, branches, flowers } = parts, size = r1(Math.min(1, 0.36 + 0.03 * (leaves.length + branches.length + flowers.length)));
  return `<svg class="gt-svg" viewBox="0 0 400 360" role="img" aria-label="${esc(label)}" focusable="false">
  <ellipse cx="200" cy="344" rx="150" ry="12" fill="#b9ad92" opacity=".45"/>
  <g transform="translate(200 140) scale(${size})" fill="#9cc29a" opacity=".22">${CROWN.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join("")}</g>
  ${blossoms ? `<g transform="translate(200 140) scale(${size})" fill="#f2c9d0" opacity=".28">${CROWN.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r - 8}"/>`).join("")}</g>` : ""}
  <path d="M185 346 C192 286 194 214 197 136 Q199 118 200 108 Q201 118 203 136 C206 214 208 286 215 346 Z" fill="${BARK}"/>
  ${branches.map((_, k) => { const b = branchAt(k); return `<path class="gt-branch" d="${b.d}" stroke="${BARK}" stroke-width="${b.w}" fill="none" stroke-linecap="round" pathLength="1"${isNew("branches", k)}/>`; }).join("")}
  ${leaves.map((_, j) => { const p = leafAt(j); return `<g transform="translate(${p.x} ${p.y}) rotate(${p.turn})"><path class="gt-leaf" d="M0 0 C6 -9 19 -9 26 0 C19 9 6 9 0 0 Z" fill="${LEAF[j % LEAF.length]}"${isNew("leaves", j)}/></g>`; }).join("")}
  ${flowers.map((_, k) => { const [x, y] = flowerAt(k); return `<g transform="translate(${x} ${y})"><g class="gt-flower"${isNew("flowers", k)}>${[0, 72, 144, 216, 288].map((d) => `<circle cx="${r1(Math.cos(d * DEG) * 7)}" cy="${r1(Math.sin(d * DEG) * 7)}" r="6" fill="#e0a07e"/>`).join("")}<circle r="4" fill="#f2d27c"/></g></g>`; }).join("")}
  ${Array.from({ length: Math.min(blossoms, 8) * 8 }, (_, j) => { const [x, y] = blossomAt(j); return `<g transform="translate(${x} ${y})"><g class="gt-blossom"${isNew("blossoms", Math.floor(j / 8))}>${[0, 72, 144, 216, 288].map((d) => `<circle cx="${r1(Math.cos(d * DEG) * 4.4)}" cy="${r1(Math.sin(d * DEG) * 4.4)}" r="4" fill="#f6e3e6"/>`).join("")}<circle r="2.2" fill="#d9a3ad"/></g></g>`; }).join("")}
  ${marks.slice(0, 9).map((m, k) => { const [x, y] = markAt(k); return `<g class="gt-mark" transform="translate(${x} ${y})"><title>${esc(m.text)}</title><ellipse rx="10" ry="8" fill="#e9e2cf" stroke="${BARK}" stroke-width="1.2"/><text y="4" text-anchor="middle" font-size="10" font-weight="700" fill="${BARK}">${k + 1}</text></g>`; }).join("")}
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

// Grow the new parts in, once: branches draw out, then leaves and flowers open. Nothing moves with reduced motion.
export function growIn(root) {
  if (!root || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const ease = "cubic-bezier(.2,.7,.2,1)";
  let t = 150;
  root.querySelectorAll(".gt-branch[data-new]").forEach((el) => { el.style.strokeDasharray = "1"; el.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 900, delay: t, easing: ease, fill: "backwards" }); t += 180; });
  root.querySelectorAll(".gt-leaf[data-new], .gt-flower[data-new], .gt-blossom[data-new]").forEach((el, i) => {
    el.style.transformOrigin = "0 0";
    el.animate([{ transform: "scale(0)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], { duration: 700, delay: t + Math.min(i, 14) * 110, easing: ease, fill: "backwards" });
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
