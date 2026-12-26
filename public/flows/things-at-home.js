// Things at home: short moving pictures of real things in a flat, for the worker and the tenant to look at together.
// Each guide: the picture (modelled in Blender, art/athome.py), 3 or 4 short steps with a still of each, when to stop and
// who to tell, and where every fact comes from. Nothing here is a test: the note only says what they looked at together,
// and only if they ask for it. Not approved until a manager approves the "Things at home" card (sessionlib.js).
import { esc, list, chips, art, actionBox, wireFlow } from "./kit.js";
import { noteBox, draftLines, lc } from "./safety-kit.js";

const CHECKED = "26 December 2026";
// Read on that day. Only official pages: publisher, page title, link, where it is about.
export const SOURCES = {
  detect: ["Fire Kills (UK Government)", "Detection", "https://firekills.campaign.gov.uk/detect/", "England"],
  escape: ["Fire Kills (UK Government)", "Escape", "https://firekills.campaign.gov.uk/escape/", "England"],
  alarmLaw: ["GOV.UK", "Smoke and Carbon Monoxide Alarm (Amendment) Regulations 2022: guidance for landlords and tenants", "https://www.gov.uk/government/publications/smoke-and-carbon-monoxide-alarms-explanatory-booklet-for-landlords/the-smoke-and-carbon-monoxide-alarm-england-regulations-2015-qa-booklet-for-the-private-rented-sector-landlords-and-tenants", "England"],
  nyfire: ["North Yorkshire Fire and Rescue Service", "Smoke and carbon monoxide alarms", "https://www.northyorksfire.gov.uk/your-safety/safe-at-home/smoke-and-carbon-monoxide-alarms/", "North Yorkshire, England"],
};

// Pictures 0 to 19 of /athome/<id>.webp, 5 across and 4 down. Each step: its words, what its picture shows, its first and last
// picture, and the one that is its still. loop: play that part this many times.
export const GUIDES = [
  { id: "alarm", title: "Test the smoke alarm", before: "Can't reach it? Don't stand on a chair or table. Use a broom handle.",
    steps: [
      { text: "Find the test button on the alarm.", alt: "A round white smoke alarm on a ceiling. A finger points to the button in the middle, marked Test.", from: 0, to: 4, still: 4 },
      { text: "Press the button until the alarm sounds.", alt: "The finger presses the button.", from: 5, to: 7, still: 7 },
      { text: "A loud sound means it works. Test it every month.", alt: "The finger holds the button. A red light is on and the alarm is sounding.", from: 8, to: 11, still: 11, loop: 3 },
      { text: "No sound? Tell your landlord or worker today. It may need a new battery.", alt: "The hand has gone. The alarm is quiet.", from: 15, to: 19, still: 19 }],
    stop: ["Fire or smoke? Get out, stay out and call 999.", "Going off by mistake? Never take the battery out to stop it."],
    from: [["detect", "Test at least once a month. Press the button until it sounds. No sound: a new battery or a new alarm. Never take the battery out if it goes off by mistake."], ["nyfire", "Don't stand on a chair or table. Use a broom handle."], ["alarmLaw", "Tenants who can't get an alarm working should tell the landlord, who must repair or replace it."], ["escape", "Get out, stay out, call 999."]] },
];
const guide = (id) => GUIDES.find((g) => g.id === id);
const at = (f) => `background-position:${(f % 5) * 25}% ${(Math.floor(f / 5) * 100) / 3}%`;
const sheet = (g, f) => `style="background-image:url(/athome/${g.id}.webp);${at(f)}"`;

// ---------- Playing ----------
let fresh = null; // the work whose guide was just picked: the page moves to the picture once
const players = new WeakMap(); // saved work → { id, step, f, on, left }: on this page only, never saved
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const playerOf = (s) => { let p = players.get(s); if (p?.id !== s.open) players.set(s, (p = { id: s.open, step: 0, f: guide(s.open)?.steps[0].from ?? 0, on: true, left: 0 })); return p; };
// One picture on: through each step's pictures, a rest on its last one, then the next step, then round again.
export function advance(p, g) {
  const st = g.steps[p.step];
  if (p.f < st.to) p.f += 1;
  else if ((p.left += 1) < (st.loop ?? 1)) p.f = st.from;
  else { p.left = 0; p.step = (p.step + 1) % g.steps.length; p.f = g.steps[p.step].from; }
  const now = g.steps[p.step];
  return p.f === now.to && p.left + 1 >= (now.loop ?? 1) ? 2200 : 130; // how long to leave this picture up
}
function show(root, p, g) {
  const pic = root.querySelector(".th-pic"), b = root.querySelector(".th-play");
  if (!pic) return;
  pic.style.cssText = pic.style.cssText.replace(/background-position:[^;]*;?/, "") + at(p.f);
  root.querySelectorAll(".th-step").forEach((x, i) => (i === p.step ? x.setAttribute("aria-current", "step") : x.removeAttribute("aria-current")));
  if (b) b.textContent = p.on ? "Pause" : "Play";
}
function tick(root) {
  clearTimeout(root._th);
  const s = root._fl?.state, g = guide(s?.open);
  if (!root.isConnected || !g) return;
  const p = playerOf(s);
  if (still()) p.on = false;
  if (!p.on) { p.f = g.steps[p.step].still; return show(root, p, g); }
  const wait = document.hidden ? 1000 : advance(p, g);
  show(root, p, g);
  root._th = setTimeout(() => tick(root), wait);
}

export const thingsAtHome = {
  id: "things-at-home",
  title: "Things at home",
  short: "Things at home",
  card: { art: art(`<path d="M14 44 48 16l34 28v36H14z" fill="var(--c-teal-soft)"/><circle cx="48" cy="40" r="9" fill="var(--card)"/><circle cx="48" cy="40" r="2.5" fill="var(--red)" stroke="none"/><path d="M30 80V60h8v20M38 60h8v20M46 60h8v20M54 60h8v20" fill="var(--card)"/>`),
    line: "See how to test the smoke alarm, with moving pictures and short steps." },
  words: /smoke alarm|radiator|heating|fuse|electric|tripp|stop ?tap|stopcock|leak|burst/i,
  init: () => ({ open: "", seen: [], fix: "", actions: [] }),

  view(s, ctx = {}) {
    const g = guide(s.open), note = ctx.cardNote?.("act-things") ?? "", p = g && playerOf(s);
    return `<div tabindex="-1" class="fl fl-things">
      ${note ? `<p class="fl-small"><span class="pill AMBER">${esc(note)}</span></p>` : ""}
      <p class="fl-lead">Pick one. Watch it together, then go and find yours.</p>
      ${chips("open", GUIDES.map((x) => [x.id, x.title]), s.open, "What to look at")}
      ${g ? `<section class="th" aria-labelledby="th-h"><h2 id="th-h" data-focus tabindex="-1">${esc(g.title)}</h2>
        <p class="th-before"><b>First:</b> ${esc(g.before)}</p>
        <div class="th-show"><div class="th-pic" role="img" aria-label="Moving picture: ${esc(g.title)}. Each step is shown and described below." ${sheet(g, p.f)}></div>
          <p class="th-lost" hidden>The picture needs signal the first time. The steps still work without it.</p>
          <button type="button" class="btn ghost th-play" data-k="play" data-v="">${p.on ? "Pause" : "Play"}</button></div>
        <ol class="th-steps">${g.steps.map((x, i) => `<li><button type="button" class="th-step" data-k="step" data-v="${i}"${i === p.step ? ' aria-current="step"' : ""}><span class="th-still" role="img" aria-label="${esc(x.alt)}" ${sheet(g, x.still)}></span><span><b>${i + 1}.</b> ${esc(x.text)}</span></button></li>`).join("")}</ol>
        <section class="th-stop" aria-labelledby="th-stop"><h3 id="th-stop">Stop and get help</h3><ul class="fl-list">${g.stop.map((x) => `<li>${esc(x).replace(/\b999\b|\b0800 111 999\b/g, (n) => `<a href="tel:${n.replace(/ /g, "")}"><b>${n}</b></a>`)}</li>`).join("")}</ul></section>
        ${chips("fix", [[g.id, "Something needs fixing"]], s.fix, "Does something need fixing?")}
        ${s.fix === g.id ? actionBox(`act-th-${g.id}`, { what: `Report a problem at home: ${lc(g.title)}`, kind: "contact", who: "worker", label: "Add the report" }) : ""}
        ${chips("seen", [[g.id, "Put in the note that we looked at this"]], s.seen, "Put it in the note?")}
        <details class="th-from"><summary>Where this comes from</summary><ul class="fl-list">${g.from.map(([k, fact]) => { const [who, title, link, where] = SOURCES[k]; return `<li>${esc(fact)} <span class="muted">${esc(who)}, <a href="${esc(link)}" target="_blank" rel="noopener noreferrer">${esc(title)}</a>. ${esc(where)}. Checked ${CHECKED}.</span></li>`; }).join("")}</ul></details></section>` : ""}
      ${noteBox(thingsAtHome.lines(s))}
    </div>`;
  },
  on(k, v, s, ctx, el, root) {
    if (k === "open" && guide(v)) return (s.open = s.open === v ? "" : v), (s.fix = ""), (fresh = s), true;
    if (k === "seen" && guide(v)) return (s.seen = s.seen.includes(v) ? s.seen.filter((x) => x !== v) : [...s.seen, v]), true;
    if (k === "fix" && guide(v)) return (s.fix = s.fix === v ? "" : v), true;
    // Play and the steps only move the picture: nothing is saved, so nothing is drawn again.
    const p = guide(s.open) && playerOf(s);
    if (p && k === "play") p.on = !p.on;
    if (p && k === "step" && guide(s.open).steps[v]) Object.assign(p, { step: Number(v), on: false, left: 0 });
    if (p && (k === "play" || k === "step")) tick(root);
  },
  wire(root, s, ctx) {
    wireFlow(root, thingsAtHome, s, ctx);
    root._thWatch ??= new MutationObserver(() => begin(root)); // the kit draws again after each tap
    root._thWatch.observe(root, { childList: true });
    begin(root);
  },
  lines(s) {
    const ref = "things-at-home", seen = GUIDES.filter((g) => s.seen.includes(g.id));
    return [...(seen.length ? [{ text: `Looked together at picture guides for the home: ${list(seen.map((g) => lc(g.title)))}.`, who: "both", ref }] : []), ...draftLines(s, ref)];
  },
  nextUp(s) {
    if (!s.open) return s.seen.length ? "Pick another one, or read back what goes in the note." : "Pick one thing to look at together.";
    if (s.fix && !(s.actions ?? []).some((a) => a.kind)) return "Worker: add the report and send it today.";
    return "Watch it together, then go and find yours.";
  },
};
// A new picture on the page: say so if it can't be fetched, and start it moving.
function begin(root) {
  const pic = root.querySelector(".th-pic");
  if (!pic || pic._on) return;
  pic._on = true;
  const probe = new Image();
  probe.onerror = () => { pic.hidden = true; root.querySelector(".th-lost").hidden = false; root.querySelector(".th-play").hidden = true; };
  probe.src = `/athome/${root._fl.state.open}.webp`;
  if (fresh === root._fl.state) root.querySelector(".th").scrollIntoView({ block: "start" });
  fresh = null;
  tick(root);
}
