// My warning signs: a traffic-light plan in the tenant's words. Green = when I'm well, amber = early signs, red = crisis,
// and what helps at each. Private and optional, like the few-days plan (wellbeing.js). Support, not treatment.
import { esc, list, art, field, clean, REFUSED, wireFlow } from "./kit.js";
import { gate, stopBtn, pickView, pickOn, said, safeguardView, safeguardLine } from "./health-kit.js";

export const ZONES = [
  ["green", "Green: when I'm well", "var(--green)", ["I sleep OK", "I eat properly", "I see people", "I keep my room tidy", "I go out most days", "I laugh"]],
  ["amber", "Amber: early signs", "var(--amber)", ["I can't sleep", "I stop eating", "I stay in my room", "I stop answering my phone", "I get snappy", "I drink or use more"]],
  ["red", "Red: crisis", "var(--red)", ["I can't get out of bed", "I stop looking after myself", "I feel I can't go on", "I can't stop the thoughts", "I don't feel safe"]],
];
export const HELPS = ["Talking to someone", "Getting outside", "Music", "Sleep at a regular time", "A proper meal", "Seeing my worker", "Seeing my GP", "Being with someone"];

export const warningSigns = {
  id: "warning-signs",
  title: "My warning signs",
  short: "Warning signs",
  private: true,
  discreet: "A private plan",
  card: { art: art(`<rect x="34" y="10" width="28" height="68" rx="10" fill="var(--c-teal-soft)"/><circle cx="48" cy="25" r="7" fill="var(--green-soft)"/><circle cx="48" cy="44" r="7" fill="var(--amber-soft)"/><circle cx="48" cy="63" r="7" fill="var(--red-soft)"/><path d="M48 78v10M38 88h20"/>`),
    line: "Spot the signs you're starting to struggle, and what helps at each step." },
  words: /warning sign|relapse|crisis|mental|mood|struggl|low|anxi|depress|wellbeing/i,
  init: () => ({ ok: "", zones: { green: { signs: [], helps: [] }, amber: { signs: [], helps: [] }, red: { signs: [], helps: [] } }, tell: "" }),

  view(s) {
    if (s.ok !== "yes") return gate(s, "fl-warn", "This is private and optional. We'll make a traffic-light plan: how you are when you're well, the early signs, and what helps.");
    return `<div tabindex="-1" class="fl fl-warn">
      <p class="fl-lead">Pick the cards that sound like you, or write your own. Skip anything you like.</p>
      <ol class="fl-days">${ZONES.map(([z, w, c, signs]) => `<li class="fl-day" style="border-top-color:${c}"><h3>${esc(w)}</h3>
        <div class="label">${z === "green" ? "When I'm well…" : "Signs"}</div>${pickView(`sign:${z}`, `${w}: signs`, signs, s.zones[z].signs)}
        <div class="label">What helps</div>${pickView(`help:${z}`, `${w}: what helps`, HELPS, s.zones[z].helps, "Something else that helps (your words)")}
        ${z === "amber" ? field("ws-tell", "At amber, who would you tell? (a first name, or who they are)", s.tell, 'maxlength="40" placeholder="e.g. My worker, my sister"') : ""}
        ${z === "red" ? '<p class="muted fl-small">At red, your worker will help you make a safety plan too (My safety plan).</p>' : ""}</li>`).join("")}</ol>
      ${s.zones.red.signs.length ? safeguardView(s, "self-harm or feeling unsafe") : ""}
      <p class="muted fl-small">This is not medical advice. If you feel unsafe, tell your worker now.</p>
      ${stopBtn}
    </div>`;
  },
  on(k, v, s, ctx, el, root) {
    if (k === "ok") return (s.ok = v), true;
    if (k === "safeguard") return (s.safeguard = s.safeguard === v ? "" : v), true;
    if (k === "ws-tell") { const t = clean(v, 40); if (t === null) { el.value = ""; return REFUSED; } return (s.tell = t), true; }
    for (const [z, , , signs] of ZONES) {
      const a = pickOn(k, v, `sign:${z}`, s.zones[z].signs, root, 8) ?? pickOn(k, v, `help:${z}`, s.zones[z].helps, root, 8);
      if (a !== undefined) return a;
    }
  },
  wire(root, s, ctx) { wireFlow(root, warningSigns, s, ctx); },
  lines(s) {
    if (s.ok === "no") return [{ text: "Chose not to make a warning signs plan today.", who: "tenant", ref: "warning-signs" }];
    if (s.ok !== "yes") return [];
    const out = [];
    for (const [z, w, , signs] of ZONES) {
      const x = s.zones[z], sg = said(x.signs, signs), hp = said(x.helps, HELPS);
      if (sg.length || hp.length) out.push({ text: `${w.split(":")[0]}${z === "green" ? " (when well)" : z === "amber" ? " (early signs)" : " (crisis)"}: ${[sg.length && `signs: ${list(sg)}`, hp.length && `what helps: ${list(hp)}`].filter(Boolean).join("; ")}.`, who: "tenant", ref: `warning-signs:${z}` });
    }
    if (s.tell) out.push({ text: `At amber they would tell: "${s.tell}".`, who: "tenant", ref: "warning-signs:amber" });
    if (out.length) out.unshift({ text: "Warning signs plan made together, in their words.", who: "both", ref: "warning-signs" });
    return [...out, ...safeguardLine(s, "warning-signs:red")];
  },
  nextUp(s) {
    if (s.ok !== "yes") return s.ok === "no" ? "Nothing today. Ask again another time." : "Ask if they'd like to make a warning signs plan.";
    const gap = ZONES.find(([z]) => !s.zones[z].signs.length);
    if (gap) return `Find a sign for ${gap[0]}.`;
    if (s.zones.red.signs.length && !s.safeguard) return "Worker: tick the safeguarding step.";
    if (!s.tell) return "Agree who they'd tell at amber.";
    return ZONES.some(([z]) => !s.zones[z].helps.length) ? "Add what helps at each colour." : "Plan done. Offer to make a safety plan too.";
  },
};
