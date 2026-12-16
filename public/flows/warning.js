// What does this warning mean? (TEN-06): pick the kind of letter, see a traffic light for how urgent that KIND of letter
// usually is (about the letter, never a score of the person), the act-by date (stated only once checked on the letter),
// and next steps with dates. Advice is a referral, talking to the housing officer a contact: drafted until the worker
// confirms. The worker follows Valor's pre-eviction process; this tool gives no legal advice.
import { esc, list, chips, art, field, area, actionBox, clean, REFUSED, isoDay, ukDay, wireFlow } from "./kit.js";
import { tick, servicesFor, svcChips, noteBox, draftLines, toggle } from "./debts.js";

// [words, light]. The light is about the kind of letter only.
export const KINDS = { info: ["Just information, like a rent change", "green"], reminder: ["Rent reminder or arrears letter", "amber"],
  behaviour: ["Warning about behaviour", "amber"], breach: ["Says I broke a rule in my licence or tenancy", "amber"],
  notice: ["Notice to leave", "red"], court: ["Court papers", "red"], unsure: ["I'm not sure", "amber"] };
export const LIGHT = { green: ["GREEN", "Green: usually not urgent", "Read it with your worker and keep it safe."],
  amber: ["AMBER", "Amber: act soon", "Deal with it in the next few days, before any date on the letter."],
  red: ["RED", "Red: urgent", "Show your worker today. Get advice this week."] };
// [words, kind]. kind = drafted until the worker confirms; "" = just agreed.
export const STEPS = { show: ["Show the letter to my worker today", ""], housing: ["Get housing advice", "referral"], legal: ["Get legal advice", "referral"],
  officer: ["Talk to my housing officer about it", "contact"], rent: ["Make a plan for rent I owe", ""], side: ["Write down my side of what happened", ""] };
const lower = (t) => t[0].toLowerCase() + t.slice(1);
const today = () => new Date().toISOString().slice(0, 10);
export const daysTo = (iso, now = today()) => Math.round((Date.parse(`${iso}T12:00:00Z`) - Date.parse(`${now}T12:00:00Z`)) / 864e5);

export const warning = {
  id: "warning",
  title: "What does this warning mean?",
  short: "Warning letter",
  card: { art: art(`<rect x="12" y="26" width="62" height="44" rx="4" fill="var(--c-indigo-soft)"/><path d="m12 30 31 22 31-22"/><path d="M70 52 86 80H54z" fill="var(--amber-soft)"/><path d="M70 62v8M70 75v1"/>`),
    line: "Make sense of a warning or notice and what to do next." },
  words: /warning|notice|evict|court|breach|possession|section 21|section 8|warning letter/i,
  init: () => ({ kind: "", got: "", by: "", checked: false, steps: [], side: "", svc: {}, actions: [] }),

  view(s, ctx) {
    const k = KINDS[s.kind], l = k && LIGHT[k[1]], left = s.by ? daysTo(s.by) : null, svcs = servicesFor(ctx?.services, ["housing"]);
    const step = (key) => { const [w, kind] = STEPS[key], svc = svcs.find((x) => x.id === s.svc[key]);
      if (key === "side") return `<li class="fl-step"><h3>${esc(w)}</h3><p class="muted fl-small">Only write what you're happy to have in your notes. It goes in exactly as you write it.</p>${area("wn-side", "Your side, in your words", s.side, 'maxlength="400"')}</li>`;
      if (key === "rent") return `<li class="fl-step"><h3>${esc(w)}</h3><p class="fl-small">Next, open "Pay back rent I owe" to make a plan you can keep to.</p></li>`;
      return `<li class="fl-step"><h3>${esc(w)}</h3>${kind === "referral" ? svcChips(`svc:${key}`, svcs, s.svc[key], `${w}: which service?`) : ""}
        ${actionBox(`act-${key}`, { what: `${w}${svc ? ` (${svc.name})` : ""}`, kind, who: key === "show" ? "both" : "tenant" })}</li>`; };
    return `<div tabindex="-1" class="fl fl-warning">
      <h2>What kind of letter is it?</h2>${chips("kind", Object.entries(KINDS).map(([x, [w]]) => [x, w]), s.kind, "What kind of letter is it?")}
      ${l ? `<section class="fl-summary" aria-labelledby="wn-light-h"><b id="wn-light-h"><span class="pill ${l[0]}">${esc(l[1])}</span></b><span>${esc(l[2])}</span>
        <span class="fl-small">This is about the kind of letter, not about you. Your worker will read the letter itself.</span></section>` : ""}
      ${s.kind ? `<div class="act-grid2">${field("wn-got", "When did you get it?", s.got, 'type="date"')}${field("wn-by", "Date on the letter to act by (if it has one)", s.by, 'type="date"')}</div>
        ${s.by ? `<p class="fl-small"><b>${left < 0 ? "That date has passed. Tell your worker today." : left === 0 ? "That is today." : `That is in ${left} day${left > 1 ? "s" : ""}.`}</b></p>
          ${tick("checked", "", s.checked, "I checked this date on the letter")}${s.checked ? "" : ' <span class="pill AMBER">Check the date on the letter</span>'}` : ""}
        <h2>Next steps</h2>${chips("step", Object.entries(STEPS).map(([x, [w]]) => [x, w]), s.steps, "Next steps")}
        ${s.steps.length ? `<ol class="fl-steps">${s.steps.map(step).join("")}</ol>` : ""}
        <p class="muted fl-small">Worker: follow Valor's pre-eviction process and get urgent housing advice if needed. This tool gives no legal advice.</p>` : ""}
      ${noteBox(warning.lines(s))}
    </div>`;
  },
  on(k, v, s, ctx, el) {
    if (k === "kind") return (s.kind = s.kind === v ? "" : v), true;
    if (k === "wn-got") return (s.got = isoDay(v)), true;
    if (k === "wn-by") return (s.by = isoDay(v)), (s.checked = false), true;
    if (k === "checked") return (s.checked = !s.checked), true;
    if (k === "step") { const r = toggle(s.steps, v); if (r === true && v === "show" && s.steps.includes("show")) s.steps = ["show", ...s.steps.filter((x) => x !== "show")]; return r; }
    if (k === "wn-side") { const t = clean(v, 400); if (t === null) { el.value = s.side; return REFUSED; } return (s.side = t), true; }
    if (k.startsWith("svc:")) { const w = k.slice(4); return (s.svc[w] = s.svc[w] === v ? "" : v), true; }
  },
  wire(root, s, ctx) { wireFlow(root, warning, s, ctx); },
  lines(s) {
    const out = [], k = KINDS[s.kind];
    if (k) out.push({ text: `Kind of letter: ${s.kind === "unsure" ? "not sure yet" : lower(k[0]).replace(/\bI\b/g, "they").replace(/\bmy\b/g, "their")} (${LIGHT[k[1]][1].toLowerCase()}).`, who: "both", ref: "warning" });
    if (s.got || s.by) out.push({ text: [s.got && `Received ${ukDay(s.got)}`, s.by && `act by ${ukDay(s.by)} (${s.checked ? "checked on the letter" : "date not checked on the letter yet"})`].filter(Boolean).join("; ").replace(/^a/, "A") + ".", who: "both", ref: "warning" });
    if (s.steps?.length) out.push({ text: `Next steps chosen: ${list(s.steps.map((x) => lower(STEPS[x][0]).replace("my worker", "the worker").replace(/\bmy\b/g, "their").replace(/\bI\b/g, "they")))}.`, who: "tenant", ref: "warning" });
    if (s.side && s.steps?.includes("side")) out.push({ text: `Their side, in their words: "${s.side}".`, who: "tenant", ref: "warning" });
    return [...out, ...draftLines(s, "warning")];
  },
  nextUp(s) {
    if (!s.kind) return "Pick the kind of letter.";
    if (!s.by && !s.got) return "Find the dates on the letter.";
    if (s.by && !s.checked) return "Check the act-by date on the letter.";
    return s.steps.length ? "Agree who does each step, and by when." : "Pick the next steps.";
  },
};
