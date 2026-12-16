// My money stopped (BEN-05): food for today first, then what happened in order, the letter's date (only stated once checked
// on the letter, like the post sort), and next steps. Asking for a decision to be looked at again, a hardship payment and
// a referral are drafted until the worker confirms them. Food places come only from the Services directory.
import { esc, list, chips, pairs, art, field, area, actionBox, clean, REFUSED, isoDay, ukDay, wireFlow } from "./kit.js";
import { fitting } from "./essentials.js";
import { tick, servicesFor, svcChips, noteBox, draftLines, toggle } from "./debts.js";

export const WHICH = ["Universal Credit", "Housing Benefit", "PIP", "ESA", "Wages", "Something else"];
export const EVENTS = ["I got a letter", "I missed an appointment", "I moved or changed address", "I started or stopped work", "I was in hospital",
  "I was sanctioned", "The money just didn't come", "I don't know why"];
// [words, kind]. kind = drafted until the worker confirms; "" = just agreed.
export const STEPS = { again: ["Ask for the decision to be looked at again", "application"], hardship: ["Ask for a hardship payment or an advance", "application"],
  food: ["Get food for today", "referral"], advice: ["Get benefits advice", "referral"], rent: ["Tell the rent team the money stopped", "contact"] };
const YN = [["yes", "Yes"], ["no", "No"], ["unsure", "Not sure"]];
const lower = (t) => t[0].toLowerCase() + t.slice(1);
const fromI = (t) => lower(t.replace(/^I /, "")); // "I got a letter" → "got a letter"

export const moneyStopped = {
  id: "money-stopped",
  title: "My money stopped",
  short: "Money stopped",
  card: { art: art(`<path d="M16 54c0-16 14-28 32-28s32 12 32 28-14 24-32 24-32-8-32-24z" fill="var(--c-pink-soft)"/><path d="M42 26 48 44l-6 10 8 12M40 18h16M74 46l8-4M30 76v6M66 76v6"/>`),
    line: "Work out what happened and get your money back on track." },
  words: /stopped|sanction|no money|hardship|suspend|money (?:has )?not (?:come|arrived)|benefit.*(?:stop|cut)/i,
  init: () => ({ which: [], since: "", food: "", events: [], words: "", letter: "", reply: "", checked: false, steps: [], svc: {}, actions: [] }),

  view(s, ctx) {
    const food = fitting(ctx?.services), adv = servicesFor(ctx?.services, ["benefits", "money"]);
    const step = (k) => { const [w, kind] = STEPS[k], pool = k === "food" ? food : adv, svc = pool.find((x) => x.id === s.svc[k]);
      return `<li class="fl-step"><h3>${esc(w)}</h3>${k === "food" || k === "advice" ? svcChips(`svc:${k}`, pool, s.svc[k], `${w}: which service?`) : ""}
        ${actionBox(`act-${k}`, { what: `${w}${svc ? ` (${svc.name})` : ""}`, kind: k === "food" && svc && !svc.refer?.includes("worker") ? "contact" : kind, who: k === "food" ? "both" : "tenant" })}</li>`; };
    return `<div tabindex="-1" class="fl fl-stopped">
      <section class="fl-next" aria-labelledby="ms-food-h"><h2 id="ms-food-h">First: do you have food and gas or electric for today?</h2>
        ${chips("food", YN, s.food, "Food and gas or electric for today?")}
        ${s.food && s.food !== "yes" ? '<p class="fl-small"><b>Let\'s sort that today.</b> Tap "Get food for today" in the next steps below.</p>' : ""}</section>
      <h2>Which money stopped?</h2>${chips("which", pairs(WHICH), s.which, "Which money stopped?")}
      ${field("ms-since", "When did it stop? (if you know)", s.since, 'type="date"')}
      <h2>What happened?</h2><p class="muted fl-small">Tap what happened, in the order it happened. Skip anything you don't want to say.</p>
      ${chips("ev", pairs(EVENTS), s.events, "What happened?")}
      ${s.events.length ? `<ol class="fl-steps" aria-label="What happened, in order">${s.events.map((e, i) => `<li class="fl-step"><p><b>${i + 1}.</b> ${esc(e)}</p><div class="chips fl-row">
        <button type="button" class="btn ghost sm" data-k="up" data-v="${i}"${i ? "" : " disabled"} aria-label="Move ${esc(e)} earlier">Earlier</button>
        <button type="button" class="btn ghost sm" data-k="down" data-v="${i}"${i < s.events.length - 1 ? "" : " disabled"} aria-label="Move ${esc(e)} later">Later</button></div></li>`).join("")}</ol>` : ""}
      ${area("ms-words", "Anything else, in your words (optional)", s.words, 'maxlength="300"')}
      <h2>Did you get a letter about it?</h2>${chips("letter", YN, s.letter, "Did you get a letter about it?")}
      ${s.letter === "yes" ? `<p class="muted fl-small">Letters about a decision usually say how long you have to ask for it to be looked at again. Look for that date on the letter.</p>
        ${field("ms-reply", "Date to reply by (from the letter)", s.reply, 'type="date"')}
        ${s.reply ? `${tick("checked", "", s.checked, "I checked this date on the letter")}${s.checked ? "" : ' <span class="pill AMBER">Check the date on the letter</span>'}` : ""}` : ""}
      <h2>Next steps</h2>${chips("step", Object.entries(STEPS).map(([k, [w]]) => [k, w]), s.steps, "Next steps")}
      ${s.steps.length ? `<ol class="fl-steps">${s.steps.map(step).join("")}</ol>` : ""}
      <p class="muted fl-small">Worker: explain looking at a decision again and hardship payments, and check current rules. No legal or financial advice here.</p>
      ${noteBox(moneyStopped.lines(s))}
    </div>`;
  },
  on(k, v, s, ctx, el) {
    if (k === "food") { s.food = s.food === v ? "" : v; if (s.food && s.food !== "yes" && !s.steps.includes("food")) s.steps.unshift("food"); return true; }
    if (k === "which") return toggle(s.which, v);
    if (k === "ms-since") return (s.since = isoDay(v)), true;
    if (k === "ev") return toggle(s.events, v);
    if (k === "up" || k === "down") { const i = Number(v), j = k === "up" ? i - 1 : i + 1; if (j < 0 || j >= s.events.length) return; [s.events[i], s.events[j]] = [s.events[j], s.events[i]]; return "Moved."; }
    if (k === "ms-words") { const t = clean(v, 300); if (t === null) { el.value = s.words; return REFUSED; } return (s.words = t), true; }
    if (k === "letter") return (s.letter = s.letter === v ? "" : v), true;
    if (k === "ms-reply") return (s.reply = isoDay(v)), (s.checked = false), true;
    if (k === "checked") return (s.checked = !s.checked), true;
    if (k === "step") return toggle(s.steps, v);
    if (k.startsWith("svc:")) { const w = k.slice(4); return (s.svc[w] = s.svc[w] === v ? "" : v), true; }
  },
  wire(root, s, ctx) { wireFlow(root, moneyStopped, s, ctx); },
  lines(s) {
    const out = [];
    if (s.food) out.push({ text: `Food and gas or electric for today: ${s.food === "yes" ? "has some" : s.food === "no" ? "has none" : "not sure"}.`, who: "tenant", ref: "money-stopped" });
    if (s.which?.length || s.since) out.push({ text: `Money that stopped: ${s.which?.length ? list(s.which) : "not said"}${s.since ? ` (from ${ukDay(s.since)})` : ""}.`, who: "tenant", ref: "money-stopped" });
    if (s.events?.length) out.push({ text: `What happened, in their order: ${s.events.map(fromI).join(", then ")}.`, who: "tenant", ref: "money-stopped" });
    if (s.words) out.push({ text: `In their words: "${s.words}".`, who: "tenant", ref: "money-stopped" });
    if (s.letter) out.push({ text: `Letter about it: ${s.letter === "yes" ? `yes${s.reply ? `; reply by ${ukDay(s.reply)} (${s.checked ? "checked on the letter" : "date not checked on the letter yet"})` : ""}` : s.letter === "no" ? "no" : "not sure"}.`, who: "both", ref: "money-stopped" });
    if (s.steps?.length) out.push({ text: `Next steps chosen: ${list(s.steps.map((k) => lower(STEPS[k][0])))}.`, who: "tenant", ref: "money-stopped" });
    return [...out, ...draftLines(s, "money-stopped")];
  },
  nextUp(s) {
    if (!s.food) return "Check there is food and gas or electric for today.";
    if (s.food !== "yes" && !(s.actions ?? []).some((a) => /food/i.test(a.what))) return "Sort food for today first.";
    if (!s.which.length) return "Say which money stopped.";
    if (!s.events.length) return "Put what happened in order.";
    if (s.letter === "yes" && s.reply && !s.checked) return "Check the reply date on the letter.";
    return s.steps.length ? "Agree who does each step, and by when." : "Pick the next steps.";
  },
};
