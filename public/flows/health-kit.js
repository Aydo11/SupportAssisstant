// Shared bits for the private health tools (warning signs, safety plan, staying safer, triggers, body map).
// The opt-in gate is the few-days plan's (wellbeing.js); services come only from the admin Services directory.
import { esc, chips, field, clean, REFUSED } from "./kit.js";

// Private and optional: nothing is shown until the tenant says yes. ok: "" | "yes" | "no".
export const gate = (s, cls, lead) => s.ok === "yes" ? "" : `<div tabindex="-1" class="fl ${cls}"><div class="fl-gate"><p class="fl-lead">${s.ok === "no" ? "You chose not to do this today. That's fine." : esc(lead)} You choose what goes in it, and we can stop at any time.</p>
  <div class="row fl-row"><button type="button" class="btn" data-k="ok" data-v="yes">${s.ok === "no" ? "Actually, let's do it" : "Yes, let's do it"}</button>${s.ok === "no" ? "" : '<button type="button" class="btn ghost" data-k="ok" data-v="no">Not today</button>'}</div></div></div>`;
export const stopBtn = '<button type="button" class="btn ghost" data-k="ok" data-v="no">Stop here</button>';

// Cards to tick, plus the tenant's own words (own ones show as pressed cards too; tapping takes them off).
export const pickView = (id, label, presets, chosen, ownLabel = "Something else (your words)") => `${chips(id, [...presets, ...chosen.filter((x) => !presets.includes(x))].map((x) => [x, x]), chosen, label)}
  ${field(`${id}-own`, ownLabel, "", `maxlength="80" data-enter="${id}-add"`)}<button type="button" class="btn ghost" data-k="${id}-add" data-v="">Add</button>`;
// Handles a tap or an Add for pickView(id). undefined = not this list.
export function pickOn(k, v, id, arr, root, max = 8) {
  if (k === id) { const i = arr.indexOf(v); if (i >= 0) return arr.splice(i, 1), true; if (arr.length >= max) return `${max} at most. Take one off first.`; return arr.push(v), true; }
  if (k !== `${id}-add`) return undefined;
  const t = clean(root.querySelector(`[id="${id}-own"]`)?.value, 80);
  if (t === null) return REFUSED;
  if (!t) return "Type it in first.";
  if (arr.includes(t)) return "That's already there.";
  if (arr.length >= max) return `${max} at most. Take one off first.`;
  return arr.push(t), "Added.";
}
// For the note: cards in plain words, the tenant's own words quoted exactly.
// "Talking to someone" → "talking to someone", but "I can't sleep" keeps its capital I.
export const lc = (x) => (/^[A-Z][a-z]/.test(x) ? x[0].toLowerCase() + x.slice(1) : x);
export const said = (arr, presets) => arr.map((x) => (presets.includes(x) ? lc(x) : `"${x}"`));

// Services directory entries for a topic (guide.js TOPICS ids). Nothing made up: name and phone only as the admin entered them.
export const servicesFor = (ctx, topic) => (ctx?.services ?? []).filter((x) => x?.name && (x.topics ?? []).includes(topic));
export const servicesView = (svcs, none) => svcs.length
  ? `<ul class="fl-list">${svcs.map((x) => `<li><b>${esc(x.name)}</b>${x.phone ? ` · ${esc(x.phone)}` : ""}${x.hours ? ` <span class="muted">(${esc(x.hours)})</span>` : ""}</li>`).join("")}</ul><p class="muted fl-small">From the Services directory.</p>`
  : `<p class="muted">${esc(none)}</p>`;

// The worker's safeguarding step (self-harm, overdose). The worker taps it; nothing is assumed or scored.
export const SAFEGUARD = [["followed", "Followed Valor's safeguarding procedure today"], ["not-needed", "Not needed today"]];
export const safeguardView = (s, about) => `<section class="fl-next" aria-labelledby="sg-h"><h3 id="sg-h">For the worker</h3>
  <p class="fl-small">If there is any worry about ${esc(about)} today, follow Valor's safeguarding procedure now and make sure urgent help is there today. Don't score risk on this screen.</p>
  ${chips("safeguard", SAFEGUARD, s.safeguard ?? "", "Safeguarding procedure")}</section>`;
export const safeguardLine = (s, ref) => s.safeguard ? [{ text: s.safeguard === "followed" ? "Worker followed Valor's safeguarding procedure today." : "Worker recorded that the safeguarding procedure was not needed today.", who: "worker", ref }] : [];
