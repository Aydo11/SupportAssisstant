// The growth tree: the resident's own picture of their progress, drawn as SVG from treeParts() (outcomes.js).
// Every part sits at a place fixed by its number, so a new leaf never moves an old one and nothing is ever taken away.
// leaves: steps they did alone. branches: outcomes reached. flowers: milestone awards given (each with its signed note).
// Parts new since the tree was last shown to them grow in once (Web Animations API), and not at all with reduced motion.
import { treeParts, treeOn } from "./outcomes.js";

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
// The soft crown behind the leaves fills out as the total grows (counts only ever go up, so it never gets smaller).
const CROWN = [[-74, 14, 54], [74, 14, 54], [0, -38, 64], [-40, -18, 56], [40, -18, 56], [0, 22, 52]];

// seen: { leaves, branches, flowers } already shown to them (parts after these are new). null: nothing is new.
export function treeSvg(parts, { seen = null, label = "Tree" } = {}) {
  const isNew = (k, i) => seen && i >= (Number(seen[k]) || 0) ? ' data-new="1"' : "";
  const { leaves, branches, flowers } = parts, size = r1(Math.min(1, 0.36 + 0.03 * (leaves.length + branches.length + flowers.length)));
  return `<svg class="gt-svg" viewBox="0 0 400 360" role="img" aria-label="${esc(label)}" focusable="false">
  <ellipse cx="200" cy="344" rx="150" ry="12" fill="#b9ad92" opacity=".45"/>
  <g transform="translate(200 140) scale(${size})" fill="#9cc29a" opacity=".22">${CROWN.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join("")}</g>
  <path d="M185 346 C192 286 194 214 197 136 Q199 118 200 108 Q201 118 203 136 C206 214 208 286 215 346 Z" fill="${BARK}"/>
  ${branches.map((_, k) => { const b = branchAt(k); return `<path class="gt-branch" d="${b.d}" stroke="${BARK}" stroke-width="${b.w}" fill="none" stroke-linecap="round" pathLength="1"${isNew("branches", k)}/>`; }).join("")}
  ${leaves.map((_, j) => { const p = leafAt(j); return `<g transform="translate(${p.x} ${p.y}) rotate(${p.turn})"><path class="gt-leaf" d="M0 0 C6 -9 19 -9 26 0 C19 9 6 9 0 0 Z" fill="${LEAF[j % LEAF.length]}"${isNew("leaves", j)}/></g>`; }).join("")}
  ${flowers.map((_, k) => { const [x, y] = flowerAt(k); return `<g transform="translate(${x} ${y})"><g class="gt-flower"${isNew("flowers", k)}>${[0, 72, 144, 216, 288].map((d) => `<circle cx="${r1(Math.cos(d * DEG) * 7)}" cy="${r1(Math.sin(d * DEG) * 7)}" r="6" fill="#e0a07e"/>`).join("")}<circle r="4" fill="#f2d27c"/></g></g>`; }).join("")}
</svg>`;
}

// The tree with its facts in words beside it (words as well as the picture). who: "Your" on the resident's screens,
// "Robin's" for staff. noteHref: a link maker for each award's signed note, or null to show the date only.
export function treeHtml(parts, { who = "Your", first = "", seen = null, noteHref = null, big = false } = {}) {
  const { leaves, branches, flowers } = parts, you = who === "Your";
  const label = `${who} tree: ${plural(leaves.length, "leaf", "leaves")}, ${plural(branches.length, "branch", "branches")}, ${plural(flowers.length, "flower", "flowers")}`;
  const empty = !leaves.length && !branches.length && !flowers.length;
  return `<figure class="gt${big ? " gt-big" : ""}">${treeSvg(parts, { seen, label })}
  <figcaption>${empty ? `<p>${you ? "Your tree grows from things you do. The first leaf comes with the first step you take on your own." : `${esc(first)}'s tree grows from signed notes: a step done alone, a goal reached, a milestone. Nothing yet.`}</p>` : `<ul class="gt-key">
    <li><span class="gt-dot leaf" aria-hidden="true"></span><b>${plural(leaves.length, "leaf", "leaves")}</b>: ${you ? "steps you did on your own" : `steps ${esc(first)} did alone`}</li>
    <li><span class="gt-dot branch" aria-hidden="true"></span><b>${plural(branches.length, "branch", "branches")}</b>: ${you ? "goals you reached" : "outcomes reached"}</li>
    <li><span class="gt-dot flower" aria-hidden="true"></span><b>${plural(flowers.length, "flower", "flowers")}</b>: ${you ? "milestones you chose" : "milestones they chose"}</li></ul>
    ${flowers.length ? `<ul class="gt-awards">${[...flowers].reverse().map((f) => `<li>${esc(f.text)} <span class="muted">${noteHref ? `<a href="${esc(noteHref(f.noteId))}">${esc(ukDay(f.date))}</a>` : esc(ukDay(f.date))}</span></li>`).join("")}</ul>` : ""}`}</figcaption></figure>`;
}

// Grow the new parts in, once: branches draw out, then leaves and flowers open. Nothing moves with reduced motion.
export function growIn(root) {
  if (!root || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const ease = "cubic-bezier(.2,.7,.2,1)";
  let t = 150;
  root.querySelectorAll(".gt-branch[data-new]").forEach((el) => { el.style.strokeDasharray = "1"; el.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 900, delay: t, easing: ease, fill: "backwards" }); t += 180; });
  root.querySelectorAll(".gt-leaf[data-new], .gt-flower[data-new]").forEach((el, i) => {
    el.style.transformOrigin = "0 0";
    el.animate([{ transform: "scale(0)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], { duration: 700, delay: t + Math.min(i, 14) * 110, easing: ease, fill: "backwards" });
  });
}
// The counts to save as "seen" once the tree has been shown to them.
export const countsOf = (parts) => ({ leaves: parts.leaves.length, branches: parts.branches.length, flowers: parts.flowers.length });

// ---------- On the resident's own screens (Share check-in, the read-back), only when they have it on ----------
// Share check-in: large and calm, parts new since they last saw it grow in, then those are marked seen.
export const shareTreeHtml = (r) => (treeOn(r) ? `<div class="gt-share">${treeHtml(treeParts(r), { seen: r.growth?.seen ?? {}, big: true })}</div>` : "");
export function shareTreeShown(root, r, api) {
  if (!treeOn(r) || !root.querySelector(".gt-share")) return;
  growIn(root.querySelector(".gt-share"));
  const c = countsOf(treeParts(r));
  r.growth = { ...r.growth, seen: c };
  api("/api/growth", { id: r.id, op: "seen", ...c }).catch(() => {}); // no signal: it grows in again next time, nothing is lost
}
// The read-back before they sign: their tree as it stands (this note is not signed yet, so it adds nothing).
export const readBackTreeHtml = (r) => (treeOn(r) ? `<div class="rb-tree"><h4>Your tree</h4>${treeHtml(treeParts(r))}</div>` : "");
