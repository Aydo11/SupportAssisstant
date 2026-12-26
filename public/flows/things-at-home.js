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
  yorkHeat: ["City of York Council", "Your central heating system explained", "https://www.york.gov.uk/council-homes/central-heating-system-explained", "York, England"],
  towerHeat: ["Tower Hamlets Council", "Thermostat on Radiator (leaflet)", "https://www.towerhamlets.gov.uk/Documents/Planning-and-building-control/Strategic-Planning/Sustainable-development/Radiator-thermostat.pdf", "London, England"],
  lanarkHeat: ["North Lanarkshire Council", "General information on heating systems", "https://www.northlanarkshire.gov.uk/housing/being-a-council-tenant-0-5", "North Lanarkshire, Scotland"],
  yorkTrip: ["City of York Council", "Advice about resetting a trip switch", "https://www.york.gov.uk/council-homes/advice-resetting-trip-switch", "York, England"],
  esfAsk: ["Electrical Safety First", "Your questions answered", "https://www.electricalsafetyfirst.org.uk/safety-advice/your-questions-answered/", "UK"],
  esfFlood: ["Electrical Safety First", "Electrical safety after a flood", "https://www.electricalsafetyfirst.org.uk/safety-advice/home-and-people/house-maintenance/electrical-safety-after-a-flood/", "UK"],
  prevent: ["Fire Kills (UK Government)", "Prevention", "https://firekills.campaign.gov.uk/prevention/", "England"],
  thames: ["Thames Water", "Find and use your inside stop valve", "https://www.thameswater.co.uk/help/water-and-waste-help/how-to-turn-your-water-on-and-off/how-to-find-and-use-your-inside-stop-valve", "London and the Thames Valley, England"],
  southern: ["Southern Water", "Where is my stop tap?", "https://www.southernwater.co.uk/help-and-support/wheres-my-stop-tap/", "South East England"],
  anglian: ["Anglian Water", "Burst and leaking pipes", "https://www.anglianwater.co.uk/help-and-advice/plumbing/burst-and-leaking-pipes", "East of England"],
  gas: ["National Gas", "Emergency Contacts", "https://www.nationalgas.com/emergency-contacts", "England, Scotland and Wales"],
  cadent: ["Cadent Gas", "What to do if you smell gas", "https://cadentgas.com/smell-gas", "England"],
};
const GAS = "Smell gas? Don't touch any switches. Open doors and windows. Go outside and call 0800 111 999. Stay out until they say it is safe.";
const GAS_FROM = [["gas", "The National Gas Emergency Service is 0800 111 999, free, 24 hours a day."], ["cadent", "Open doors and windows. Don't turn power or light switches on or off. Wait for the all-clear before you go back in."]];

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
  { id: "radiator", title: "Turn a radiator up or down", before: "Is the heating on? A radiator only gets warm when it is.",
    steps: [
      { text: "Find the dial at the side of the radiator. It has numbers.", alt: "A white radiator on a wall. A ring shows the dial beside it, set to 2.", from: 0, to: 3, still: 2 },
      { text: "Too cold? Turn it up by 1. A higher number is hotter.", alt: "An orange arrow shows the dial turning from 2 to 3.", from: 4, to: 9, still: 9 },
      { text: "Now give it time. It goes cool again when the room is warm enough.", alt: "The dial is at 3. The radiator glows and warm air rises from it.", from: 10, to: 14, still: 14 },
      { text: "Too warm? Turn it down by 1.", alt: "A blue arrow shows the dial turning back to 2.", from: 15, to: 19, still: 19 }],
    stop: ["Leaking? Or cold in a cold room, with the heating on? Tell your landlord or worker. Only turn the dial. Don't take it off.", GAS],
    from: [["yorkHeat", "The dial is at the side of the radiator, with the numbers 1 to 5. The middle, 3, is about 20°C."], ["towerHeat", "Too warm, turn it down by 1. Too cool, turn it up by 1. The radiator goes cool when the room is warm enough, and only comes on if the heating is on."], ["lanarkHeat", "The higher the number, the hotter the radiator."], ...GAS_FROM] },
  { id: "switch", title: "A switch has tripped", before: "Wet, hot, buzzing or a burning smell? Don't touch the box. Leave it if you feel unsure or unsteady too.",
    steps: [
      { text: "Look at the row of switches. Find the one that is down.", alt: "A white switch box on a wall. All the switches are up but one. A ring shows the one that is down. The lamp is off.", from: 0, to: 3, still: 3 },
      { text: "Push that switch back up, one time.", alt: "A finger pushes the switch up.", from: 4, to: 9, still: 9 },
      { text: "Stays up? The power is back.", alt: "All the switches are up. The lamp is on.", from: 10, to: 14, still: 14 },
      { text: "Goes down again? Leave it down. Tell your landlord or worker today.", alt: "The same switch is down again, with a red ring round it. The lamp is off.", from: 15, to: 19, still: 19 }],
    stop: ["Burning smell, buzzing, scorch marks or water near it? Don't touch it. Tell your landlord straight away. It needs an electrician.", "An older fuse box, without switches like these? Don't touch it. Tell your landlord.", "Fire or smoke? Get out, stay out and call 999.", GAS],
    from: [["yorkTrip", "Find the switch that has gone to off and push it in or up. Don't try if you are unsteady or unsure. Don't touch an older fuse board. If it keeps tripping, report it."], ["esfAsk", "If it keeps tripping there is likely to be a fault. Burn marks, buzzing or tripping: a registered electrician should check."], ["esfFlood", "Water inside the box, or signs of overheating: get a registered electrician."], ["prevent", "Scorch marks, burning smells and sparks are warning signs of fire."], ["escape", "Get out, stay out, call 999."], ...GAS_FROM] },
  { id: "stoptap", title: "Turn the water off", before: "Water near lights, sockets or plugs? Don't touch them.",
    steps: [
      { text: "Find the stop tap. It is often under the kitchen sink.", alt: "The cupboard under a kitchen sink. A ring shows a brass tap on a copper pipe. Water runs from the tap above.", from: 0, to: 3, still: 3 },
      { text: "Turn it clockwise, the way a clock's hands go.", alt: "An arrow shows the brass tap turning clockwise. The water gets thinner.", from: 4, to: 11, still: 8 },
      { text: "Stop when it won't turn any more. Don't force it.", alt: "The brass tap has stopped turning. A thin line of water still runs.", from: 12, to: 14, still: 12 },
      { text: "The water can take a few minutes to stop. Turn it the other way for water again.", alt: "The water has stopped. There is a green tick beside the pipe.", from: 15, to: 19, still: 19 }],
    stop: ["Wet lights, sockets or plugs? Keep away. Tell your landlord straight away. They need an electrician.", "Stuck, or still leaking? Tell your landlord straight away. It needs a plumber.", "Can't find it? Flats can share one. Ask your landlord or worker where yours is."],
    from: [["thames", "Often under the kitchen sink. Clockwise is off, anticlockwise is on. No excessive force. Water can take a few minutes to stop. Flats may share one."], ["southern", "If it is stuck, or does not fully stop the water, contact a qualified plumber."], ["anglian", "Don't touch wet lights, sockets or appliances. Call an electrician."]] },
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
  return p.f === now.to && p.left + 1 >= (now.loop ?? 1) ? 3800 : 130; // how long to leave this picture up: the last one of a step stays while they read its words
}
function show(root, p, g) {
  const pic = root.querySelector(".th-pic"), b = root.querySelector(".th-play");
  if (!pic) return;
  pic.style.cssText = pic.style.cssText.replace(/background-position:[^;]*;?/, "") + at(p.f);
  root.querySelectorAll(".th-step").forEach((x, i) => (i === p.step ? x.setAttribute("aria-current", "step") : x.removeAttribute("aria-current")));
  const now = root.querySelector(".th-now"), words = `${p.step + 1}. ${g.steps[p.step].text}`;
  if (now && now.textContent !== words) now.textContent = words;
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
    line: "The smoke alarm, a radiator, a tripped switch and the stop tap, in moving pictures." },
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
        <div class="th-show"><p class="th-now" aria-hidden="true">${p.step + 1}. ${esc(g.steps[p.step].text)}</p><div class="th-pic" role="img" aria-label="Moving picture: ${esc(g.title)}. Each step is shown and described below." ${sheet(g, p.f)}></div>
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
