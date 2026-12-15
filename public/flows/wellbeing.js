// A gentle plan for the next few days, in the tenant's own words: what helps, an easier option for a hard day, people
// they choose, and when to look at it again. Private and optional. Support, not treatment: no clinical advice.
import { esc, list, chips, pairs, art, field, actionBox, clean, REFUSED, isoDay, ukDay, wireFlow } from "./kit.js";

const HELPS = ["Getting outside", "Talking to someone", "Music", "A proper meal", "A shower and clean clothes", "Sleep at a regular time", "Something with my hands", "Faith or prayer"];
export const DAYS = [["d1", "Today"], ["d2", "Tomorrow"], ["d3", "The day after"]];

export const wellbeing = {
  id: "wellbeing",
  title: "A plan for the next few days",
  short: "Few-days plan",
  private: true,
  card: { art: art(`<rect x="16" y="22" width="64" height="56" rx="6" fill="var(--c-pink-soft)"/><path d="M16 38h64M32 16v12M64 16v12"/><path d="M30 52h8M44 52h8M58 52h8M30 64h8"/>`),
    line: "Plan a few days your way: what helps, an easier option, and who you'd like around." },
  words: /wellbeing|mood|low|anxious|anxiety|stress|sleep|mental|lonely|struggl|cope|coping/i,
  init: () => ({ ok: "", helps: [], ownHelps: [], days: {}, people: [], revisit: "", actions: [] }),

  view(s) {
    if (s.ok !== "yes") return `<div tabindex="-1" class="fl fl-well"><div class="fl-gate"><p class="fl-lead">${s.ok === "no" ? "You chose not to do this today. That's fine." : "This part is private and optional. You choose what goes in it, and we can stop at any time."}</p>
      <div class="row fl-row"><button type="button" class="btn" data-k="ok" data-v="yes">${s.ok === "no" ? "Actually, let's do it" : "Yes, let's do it"}</button>${s.ok === "no" ? "" : '<button type="button" class="btn ghost" data-k="ok" data-v="no">Not today</button>'}</div></div></div>`;
    const all = [...s.helps, ...s.ownHelps];
    return `<div tabindex="-1" class="fl fl-well">
      <h2>What helps you?</h2>${chips("help", pairs(HELPS), s.helps, "What helps you")}
      ${s.ownHelps.length ? `<ul class="fl-list">${s.ownHelps.map((h, i) => `<li>"${esc(h)}" <button type="button" class="btn ghost sm" data-k="delown" data-v="${i}" aria-label="Remove ${esc(h)}">Remove</button></li>`).join("")}</ul>` : ""}
      ${field("wb-own", "Something else that helps (your words)", "", 'maxlength="80" data-enter="addown"')}<button type="button" class="btn ghost" data-k="addown" data-v="">Add</button>
      ${all.length ? `<h2>The next few days</h2><ol class="fl-days">${DAYS.map(([d, w]) => { const x = s.days[d] ?? {};
        return `<li class="fl-day"><h3>${w}</h3><div class="label">One thing that helps</div>${chips(`do:${d}`, pairs(all), x.do ?? "", `${w}: one thing that helps`)}
          ${x.do ? `${field(`wb-easy-${d}`, "If it's a hard day, an easier option", x.easy ?? "", 'maxlength="80" placeholder="e.g. Sit by the open window instead"')}` : ""}</li>`; }).join("")}</ol>` : ""}
      ${all.length ? `<h2>People you'd like around</h2>${s.people.length ? `<ul class="fl-list">${s.people.map((p, i) => `<li>${esc(p)} <button type="button" class="btn ghost sm" data-k="delp" data-v="${i}" aria-label="Remove ${esc(p)}">Remove</button></li>`).join("")}</ul>` : ""}
        ${field("wb-person", "A first name, or who they are", "", 'maxlength="40" data-enter="addp" placeholder="e.g. My sister, Sam from the group"')}<button type="button" class="btn ghost" data-k="addp" data-v="">Add person</button>
        <h2>When shall we look at it again?</h2>${field("wb-revisit", "Date", s.revisit, 'type="date"')}
        ${s.revisit ? actionBox("act-wb", { what: `Look at the few-days plan again on ${ukDay(s.revisit)}`, who: "both" }) : ""}` : ""}
      <p class="muted fl-small">This is not medical advice. If you feel unsafe, tell your worker now.</p>
      <button type="button" class="btn ghost" data-k="ok" data-v="no">Stop here</button>
    </div>`;
  },
  on(k, v, s, ctx, el, root) {
    if (k === "ok") return (s.ok = v), true;
    if (k === "help") return (s.helps = s.helps.includes(v) ? s.helps.filter((x) => x !== v) : [...s.helps, v]), true;
    if (k === "addown" || k === "addp") {
      const t = clean(root.querySelector(k === "addown" ? "#wb-own" : "#wb-person")?.value, k === "addown" ? 80 : 40);
      if (t === null) return REFUSED;
      if (!t) return "Type it in first.";
      return (k === "addown" ? s.ownHelps : s.people).push(t), "Added.";
    }
    if (k === "delown") return s.ownHelps.splice(Number(v), 1), "Removed.";
    if (k === "delp") return s.people.splice(Number(v), 1), "Removed.";
    if (k === "wb-revisit") return (s.revisit = isoDay(v)), true;
    if (k.startsWith("do:")) { const x = (s.days[k.slice(3)] ??= {}); return (x.do = x.do === v ? "" : v), true; }
    if (k.startsWith("wb-easy-")) { const t = clean(v, 80); if (t === null) { el.value = ""; return REFUSED; } return ((s.days[k.slice(8)] ??= {}).easy = t), true; }
  },
  wire(root, s, ctx) { wireFlow(root, wellbeing, s, ctx); },
  lines(s) {
    if (s.ok === "no") return [{ text: "Chose not to make a few-days plan today.", who: "tenant", ref: "wellbeing" }];
    if (s.ok !== "yes") return [];
    const out = [], helps = [...s.helps.map((h) => h.toLowerCase()), ...s.ownHelps.map((h) => `"${h}"`)];
    if (helps.length) out.push({ text: `What helps them: ${list(helps)}.`, who: "tenant", ref: "wellbeing" });
    const plan = DAYS.filter(([d]) => s.days[d]?.do).map(([d, w]) => `${w.toLowerCase()}: ${s.days[d].do.toLowerCase()}${s.days[d].easy ? ` (easier option: "${s.days[d].easy}")` : ""}`);
    if (plan.length) out.push({ text: `Few-days plan in their words: ${plan.join("; ")}.`, who: "tenant", ref: "wellbeing" });
    if (s.people.length) out.push({ text: `People they chose: ${list(s.people)}.`, who: "tenant", ref: "wellbeing" });
    if (s.revisit) out.push({ text: `Agreed to look at it again on ${ukDay(s.revisit)}.`, who: "both", ref: "wellbeing" });
    return out;
  },
  nextUp(s) {
    if (s.ok !== "yes") return s.ok === "no" ? "Nothing today. Ask again another time." : "Ask if they'd like to make a plan.";
    if (!s.helps.length && !s.ownHelps.length) return "Find one thing that helps.";
    const d = DAYS.find(([x]) => !s.days[x]?.do);
    if (d) return `Pick one thing for ${d[1].toLowerCase()}.`;
    return s.revisit ? "Agree how they'll keep the plan handy." : "Agree when to look at it again.";
  },
};
