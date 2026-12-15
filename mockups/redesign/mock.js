// Mockup helpers only. URL options: ?design=<idea> picks a design idea, ?frame=<id> shows one device frame alone (for screenshots),
// ?pane=<timeline|materials|notes> opens a side pane, ?open=sheet|cmd opens the side sheet or command bar, ?ideas=0 hides the "idea from" notes.
const q = new URLSearchParams(location.search);
const DESIGNS = ["paper", "midnight", "bluebell", "allotment", "marigold"];

// Fake audio: bar waveforms and the wavy line at the top of the session panel (and the Midnight cover).
let waveId = 0;
const heroWave = () => {
  const id = "wg" + waveId++;
  let paths = "";
  for (let j = 0; j < 9; j++) {
    let d = "M0 52";
    for (let x = 0; x <= 400; x += 6) d += ` L${x} ${(52 + Math.sin(x / 34 + j * 0.45) * (10 + j * 3.2) * Math.sin(x / 120 + 0.5)).toFixed(1)}`;
    paths += `<path d="${d}" opacity="${(0.25 + j * 0.08).toFixed(2)}"/>`;
  }
  return `<svg viewBox="0 0 400 104" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" x2="1"><stop offset="0" style="stop-color:var(--brand)"/><stop offset=".55" style="stop-color:var(--wave,var(--deep-fill))"/><stop offset="1" style="stop-color:var(--brand)"/></linearGradient></defs><g fill="none" stroke="url(#${id})" stroke-width="1.6" stroke-dasharray="1 3" stroke-linecap="round">${paths}</g></svg>`;
};
document.querySelectorAll(".wave").forEach((w, k) => {
  const n = +w.dataset.n || 40;
  w.innerHTML = Array.from({ length: n }, (_, i) => `<i style="height:${Math.round(14 + 80 * Math.abs(Math.sin(i * 0.7 + k * 2)) * (0.35 + 0.65 * Math.abs(Math.sin(i * 0.21 + k))))}%"></i>`).join("");
});
// Dark copies: <div class="frame" data-copy="x" data-theme="dark"> gets the same screen as #x.
document.querySelectorAll("[data-copy]").forEach((f) => { f.innerHTML = document.getElementById(f.dataset.copy).innerHTML; });
document.querySelectorAll(".hero-wave, .cover").forEach((el) => el.insertAdjacentHTML("beforeend", heroWave()));

// Design picker: ?design=… wins, then the last one picked.
const pick = document.querySelector(".pick");
const setDesign = (d) => {
  if (!DESIGNS.includes(d)) d = "paper";
  document.documentElement.dataset.design = d;
  try { localStorage.setItem("mk-design", d); } catch {}
  pick?.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.d === d));
};
if (pick) {
  pick.innerHTML = "Design:" + DESIGNS.map((d) => `<button type="button" data-d="${d}">${d[0].toUpperCase() + d.slice(1)}</button>`).join("");
  pick.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) setDesign(b.dataset.d); });
}
let saved = null; try { saved = localStorage.getItem("mk-design"); } catch {}
setDesign(q.get("design") || saved || "paper");

if (q.get("frame")) { document.body.classList.add("solo"); document.getElementById(q.get("frame"))?.classList.add("shot"); }
if (q.get("ideas") === "0") document.body.classList.add("no-ideas");
const ideas = document.getElementById("ideas-toggle");
if (ideas) { ideas.checked = q.get("ideas") !== "0"; ideas.onchange = () => document.body.classList.toggle("no-ideas", !ideas.checked); }

// Clickable bits: [data-open=sheet|cmd] opens the side sheet or command bar in its frame; the scrim or [data-close] closes it.
// A segmented switch or chip row marks the clicked one; with data-pane it also shows the matching [data-pane-id] pane.
document.addEventListener("click", (e) => {
  const open = e.target.closest("[data-open]"), close = e.target.closest("[data-close],.sheet-scrim"), frame = e.target.closest(".frame");
  if (open && frame) { e.preventDefault(); frame.classList.add(open.dataset.open + "-open"); }
  else if (close && frame) frame.classList.remove("sheet-open", "cmd-open");
  const seg = e.target.closest(".seg a, .tl-filter .chip");
  if (!seg) return;
  e.preventDefault();
  [...seg.parentElement.children].forEach((x) => x.classList.toggle("on", x === seg));
  const box = seg.dataset.pane && seg.closest("[data-panes]");
  if (box) box.querySelectorAll("[data-pane-id]").forEach((p) => { p.hidden = p.dataset.paneId !== seg.dataset.pane; });
});
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); document.querySelector(".frame.laptop")?.classList.toggle("cmd-open"); }
  if (e.key === "Escape") document.querySelectorAll(".frame").forEach((f) => f.classList.remove("sheet-open", "cmd-open"));
});
if (q.get("open")) document.getElementById(q.get("frame"))?.classList.add(q.get("open") + "-open");
if (q.get("pane")) document.querySelectorAll(`.seg a[data-pane="${q.get("pane")}"]`).forEach((a) => a.click());
