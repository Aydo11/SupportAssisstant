// Sign up with a GP or dentist (PH-02). Do they have one? If not: what they'll need, a practice from the Services directory
// only, and a registration that stays drafted until the worker confirms it. Safeguarding reviews: check GP registration at
// move-in and after hospital or prison, so the worker records why it was checked today.
import { esc, chips, art, field, actionBox, clean, REFUSED, wireFlow } from "./kit.js";
import { noteBox, fitting, draftLines, lc } from "./safety-kit.js";

export const KINDS = [["gp", "GP"], ["dentist", "Dentist"]];
const HAVE = [["yes", "Yes"], ["no", "No"], ["unsure", "Not sure"]];
export const WHY = ["Just moved in", "Back from hospital", "Back from prison", "Moved to a new area", "A regular check"];
// General facts only: anyone can register with a GP without ID or proof of address.
const NEED = { gp: ["You don't need ID or proof of address to join a GP.", "Your name, date of birth and your address here.", "Your old GP's name, if you had one.", "A list of any medicines you take."],
  dentist: ["Ask if they are taking new NHS patients. Not all are.", "Your name, date of birth and your address here.", "Say if you are in pain now."] };
const kindW = (k) => KINDS.find(([x]) => x === k)[1];

export const gpDentist = {
  id: "gp-dentist",
  title: "Sign up with a GP or dentist",
  short: "GP or dentist",
  card: { art: art(`<path d="M30 22c-8 0-12 6-12 14 0 10 4 14 6 26 1 8 6 10 8 2l3-12h6l3 12c2 8 7 6 8-2 2-12 6-16 6-26 0-8-4-14-12-14-4 0-6 2-8 2s-4-2-8-2z" fill="var(--card)"/><path d="M66 20v24a12 12 0 0 0 24 0V20"/><path d="M78 56v10a10 10 0 0 1-20 0" /><circle cx="58" cy="78" r="6" fill="var(--c-teal-soft)"/>`),
    line: "Check you have a GP and a dentist, and get help to join one." },
  words: /\bgp\b|doctor|dentist|dental|register|surgery|teeth|tooth|move.?in|discharge|released|prison/i,
  init: () => ({ why: "", have: {}, where: {}, svc: {}, actions: [] }),

  view(s, ctx = {}) {
    const svcs = fitting(ctx.services, "physical");
    const part = (k) => { const w = kindW(k), h = s.have[k], svc = svcs.find((x) => x.id === s.svc[k]);
      return `<li class="fl-tile"><h3>Do you have a ${esc(w)}?</h3>${chips(`have:${k}`, HAVE, h ?? "", `Do you have a ${w}?`)}
        ${h === "yes" ? field(`gd-where-${k}`, `Which ${w.toLowerCase()}? (optional)`, s.where[k] ?? "", 'maxlength="80"') : ""}
        ${h === "no" || h === "unsure" ? `<div class="label">What you'll need</div><ul class="fl-list">${NEED[k].map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
          ${svcs.length ? `<p class="muted fl-small">From the Services directory.</p>${chips(`svc:${k}`, svcs.map((x) => [x.id, x.name]), s.svc[k] ?? "", `Which ${w.toLowerCase()} to join?`)}`
            : '<p class="muted fl-small">Nothing for health in the Services directory yet. Your worker can ask a manager to add the local ones.</p>'}
          ${actionBox(`act-${k}`, { what: `Register with ${svc ? svc.name : `a ${w.toLowerCase()}`}`, kind: "application", who: "both" })}` : ""}</li>`; };
    return `<div tabindex="-1" class="fl fl-gp">
      <section class="fl-next" aria-labelledby="gd-w"><h3 id="gd-w">For the worker</h3><p class="fl-small">Check this when someone moves in, and again after hospital or prison. Why are you checking today?</p>
        ${chips("why", WHY.map((x) => [x, x]), s.why, "Why we're checking today")}</section>
      <ol class="fl-tiles">${KINDS.map(([k]) => part(k)).join("")}</ol>
      <p class="muted fl-small">This is not medical advice. If you are in pain or unwell now, tell your worker today.</p>
      ${noteBox(gpDentist.lines(s))}
    </div>`;
  },
  on(k, v, s, ctx = {}, el) {
    if (k === "why" && WHY.includes(v)) return (s.why = s.why === v ? "" : v), true;
    const [p, kind] = k.startsWith("gd-where-") ? ["where", k.slice(9)] : k.split(":");
    if (!KINDS.some(([x]) => x === kind)) return;
    if (p === "have" && HAVE.some(([x]) => x === v)) { s.have[kind] = s.have[kind] === v ? "" : v; return true; }
    if (p === "svc") { if (!fitting(ctx.services, "physical").some((x) => x.id === v)) return; return (s.svc[kind] = s.svc[kind] === v ? "" : v), true; }
    if (p === "where") { const t = clean(v, 80); if (t === null) { el.value = ""; return REFUSED; } return (s.where[kind] = t), true; }
  },
  wire(root, s, ctx) { wireFlow(root, gpDentist, s, ctx); },
  lines(s) {
    const out = [], ref = "gp-dentist";
    if (s.why) out.push({ text: `GP and dentist checked today. Why: ${lc(s.why)}.`, who: "worker", ref });
    for (const [k, w] of KINDS) { const h = s.have[k];
      if (h === "yes") out.push({ text: `${w}: has one${s.where[k] ? `, "${s.where[k]}"` : ""}.`, who: "tenant", ref: `${ref}:${k}` });
      if (h === "no" || h === "unsure") out.push({ text: `${w}: ${h === "no" ? "does not have one" : "not sure if they have one"}. Talked about what they need to join.`, who: "both", ref: `${ref}:${k}` }); }
    return [...out, ...draftLines(s, ref)];
  },
  nextUp(s) {
    if (!s.why) return "Worker: say why you're checking today.";
    const k = KINDS.find(([x]) => !s.have[x]);
    if (k) return `Ask if they have a ${k[1]}.`;
    // One drafted registration per GP or dentist they don't have.
    const need = KINDS.filter(([x]) => s.have[x] !== "yes"), drafted = (s.actions ?? []).filter((a) => a.kind).length;
    return drafted < need.length ? `Draft the ${need[drafted][1]} registration.` : "Done. Agree when to check it went through.";
  },
};
