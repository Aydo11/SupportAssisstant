// MH-01 My week's weather: a weather picture for each day of the week (sun, cloud, rain, storm), with the tenant's words
// for any day. Private and optional. No score and no totals. A stormy day gently prompts the worker (Valor's safeguarding
// procedure, never a risk rating). Support, not treatment.
import { esc, chips, art, field, area, clean, REFUSED, wireFlow } from "./kit.js";
import { gate, stopBtn, safeguardView, safeguardLine } from "./health-kit.js";
import { noteBox } from "./safety-kit.js";

export const WEEK = [["mon", "Monday"], ["tue", "Tuesday"], ["wed", "Wednesday"], ["thu", "Thursday"], ["fri", "Friday"], ["sat", "Saturday"], ["sun", "Sunday"]];
export const WX = [["sun", "Sunny"], ["cloud", "Cloudy"], ["rain", "Rainy"], ["storm", "Stormy"]];
const CLOUD = `<path d="M26 62c-8 0-12-6-12-11s5-11 12-10c2-9 10-14 19-13 8 1 13 7 14 13 8-1 14 5 14 11s-5 10-12 10z" fill="var(--card)"/>`;
const PIC = {
  sun: `<circle cx="48" cy="48" r="16" fill="var(--c-amber-soft)"/><path d="M48 14v10M48 72v10M14 48h10M72 48h10M24 24l7 7M65 65l7 7M72 24l-7 7M31 65l-7 7"/>`,
  cloud: `<circle cx="62" cy="34" r="12" fill="var(--c-amber-soft)"/>${CLOUD}`,
  rain: `${CLOUD}<path d="M32 70l-4 10M48 70l-4 10M64 70l-4 10"/>`,
  storm: `<path d="M26 56c-8 0-12-6-12-11s5-11 12-10c2-9 10-14 19-13 8 1 13 7 14 13 8-1 14 5 14 11s-5 10-12 10z" fill="var(--c-sky-soft)"/><path d="M50 58l-8 14h10l-6 14" stroke="var(--ink-strong)"/>`,
};
const wxName = (w) => WX.find(([k]) => k === w)?.[1] ?? "";
const pic = (w) => art(PIC[w] ?? `<circle cx="48" cy="48" r="30" stroke-dasharray="4 8"/>`);

export const weekWeather = {
  id: "week-weather",
  title: "My week's weather",
  short: "Week's weather",
  private: true,
  discreet: "A private check-in",
  card: { art: art(`<circle cx="58" cy="34" r="14" fill="var(--c-amber-soft)"/><path d="M58 10v6M80 34h-6M74 18l-4 4"/>${CLOUD}`),
    line: "Pick the weather that matches each day of your week." },
  words: /mood|low|feel|wellbeing|mental|anxi|depress|getting worse|week/i,
  init: () => ({ ok: "", days: {}, helped: "" }),

  view(s) {
    if (s.ok !== "yes") return gate(s, "fl-wx", "This is private and optional. Pick a weather picture for how each day of your week felt. There are no right answers.");
    const has = (w) => WEEK.some(([d]) => s.days[d]?.wx === w);
    return `<div tabindex="-1" class="fl fl-wx">
      <p class="fl-lead">How did each day feel? Pick the weather. Add a word or two if you want to. Skip any day.</p>
      <ul class="fl-wxstrip" aria-label="My week">${WEEK.map(([d, w]) => `<li>${pic(s.days[d]?.wx)}<span aria-hidden="true">${w.slice(0, 3)}</span><span class="sr">${w}: ${wxName(s.days[d]?.wx) || "not picked"}</span></li>`).join("")}</ul>
      <ol class="fl-days">${WEEK.map(([d, w]) => { const x = s.days[d] ?? {};
        return `<li class="fl-day"><h3>${w}</h3>${chips(`wx:${d}`, WX, x.wx ?? "", `${w}: what was the weather?`)}
          ${x.wx ? field(`ww-say-${d}`, "A word or two about it (optional)", x.say ?? "", 'maxlength="80"') : ""}</li>`; }).join("")}</ol>
      ${has("sun") ? area("ww-helped", "On the sunny days, what helped? (your words)", s.helped, 'maxlength="200"') : ""}
      ${has("storm") ? `<p class="fl-small">Stormy days can be really hard. You can tell your worker about it if you want to. You don't have to.</p>${safeguardView(s, "their safety, after a stormy day")}` : ""}
      ${noteBox(weekWeather.lines(s))}
      <p class="muted fl-small">This is not medical advice. If you feel unsafe, tell your worker now.</p>
      ${stopBtn}
    </div>`;
  },
  on(k, v, s, ctx, el) {
    if (k === "ok") return (s.ok = v), true;
    if (k === "safeguard") return (s.safeguard = s.safeguard === v ? "" : v), true;
    if (k.startsWith("wx:")) {
      const d = k.slice(3);
      if (!WEEK.some(([x]) => x === d) || !WX.some(([w]) => w === v)) return;
      const x = (s.days[d] ??= {});
      if (x.wx === v) delete s.days[d]; else x.wx = v;
      return true;
    }
    if (k.startsWith("ww-say-") && s.days[k.slice(7)]) { const t = clean(v, 80); if (t === null) { el.value = ""; return REFUSED; } return (s.days[k.slice(7)].say = t), true; }
    if (k === "ww-helped") { const t = clean(v, 200); if (t === null) { el.value = ""; return REFUSED; } return (s.helped = t), true; }
  },
  wire(root, s, ctx) { wireFlow(root, weekWeather, s, ctx); },
  lines(s) {
    const ref = "week-weather";
    if (s.ok === "no") return [{ text: "Chose not to do the week's weather today.", who: "tenant", ref }];
    if (s.ok !== "yes") return [];
    const out = [], days = WEEK.filter(([d]) => s.days[d]?.wx).map(([d, w]) => `${w} ${wxName(s.days[d].wx).toLowerCase()}${s.days[d].say ? ` ("${s.days[d].say}")` : ""}`);
    if (days.length) out.push({ text: `Their week's weather, in their words: ${days.join("; ")}.`, who: "tenant", ref });
    if (s.helped && WEEK.some(([d]) => s.days[d]?.wx === "sun")) out.push({ text: `What helped on the sunny days: "${s.helped}"`, who: "tenant", ref });
    return [...out, ...(WEEK.some(([d]) => s.days[d]?.wx === "storm") ? safeguardLine(s, ref) : [])];
  },
  nextUp(s) {
    if (s.ok !== "yes") return s.ok === "no" ? "Nothing today. Ask again another time." : "Ask if they'd like to do the week's weather.";
    const gap = WEEK.find(([d]) => !s.days[d]?.wx);
    if (gap && WEEK.filter(([d]) => s.days[d]?.wx).length < 3) return `Pick the weather for ${gap[1]}.`;
    const storm = WEEK.some(([d]) => s.days[d]?.wx === "storm");
    if (storm && !s.safeguard) return "Gently ask about the stormy day. Worker: tick the safeguarding step.";
    if (WEEK.some(([d]) => s.days[d]?.wx === "sun") && !s.helped) return "Ask what helped on the sunny days.";
    return "Read back the week together.";
  },
};
