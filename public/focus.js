// Get ready: up to 3 things the resident can choose to focus on today, then the roadmap after the session.
// Built in code from the risks, goals, roadmap and notes (no AI). Pure, shared by the server, the page and the tests.
import { sessions, openItems, goalsOf } from "./timeline.js";
import { HIGH, MAX_CHECK_INS, swapWeeks, swapProblems } from "./swap.js";
import { planWeek } from "./stay.js";

export const OVERDUE_DAYS = 14; // a risk of 5+ not worked on this long must be offered
export const MAX_OPTIONS = 3;
const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
// shortcut: things are matched by their first word, like swap.js; upgrade if two risks share a first word.
const key = (s) => String(s ?? "").replace(/\s*\(\d+\)/, "").trim().split(" ")[0].toLowerCase();
const same = (a, b) => !!key(a) && key(a) === key(b);
const riskIn = (r, text) => r.risks.find((k) => same(k.name, text) || (key(k.name) && String(text ?? "").toLowerCase().includes(key(k.name))));
export const thisWeekOf = (r, today) => r.roadmap?.weeks.find((w) => w.week === planWeek(r.roadmap.start ?? r.moveIn, today));
const focusOf = (s) => s.focus?.risk || s.focus?.title || s.risks[0] || s.title;

// Risks of 5+ with no session on them for 14 days or more (counted from move-in if never), highest first.
export function overdueRisks(r, today) {
  const done = sessions(r).filter((s) => s.kind === "support");
  return r.risks.filter((k) => k.score >= HIGH)
    .map((k) => ({ ...k, days: days(done.filter((s) => s.risks.some((x) => same(x, k.name))).map((s) => s.date).sort().at(-1) ?? r.moveIn, today) }))
    .filter((k) => k.days >= OVERDUE_DAYS).sort((a, b) => b.score - a.score || b.days - a.days);
}

// The option cards. Their wishes come first: a step that was their idea last time, what was agreed last time, their goals.
// Rules: this week's plan focus is always in; the highest overdue 5+ risk is always in (more if there is room once a wish
// has a place; any left out still become quick check-ins, forcedCheckIns); the rest skip whatever the last 2 sessions were
// about, so it isn't the same every time. At most 3. Risk is a small note on a card (score), never the reason it leads.
const WISH = ["They asked for this last time", "Agreed last time", "Their goal"];
const rank = (o) => (o.why.some((w) => WISH.includes(w)) ? 0 : o.why.includes("This week on the plan") ? 1 : 2);
export function focusOptions(r, today) {
  const out = [], wk = thisWeekOf(r, today), recent = sessions(r).filter((s) => s.kind === "support").sort((a, b) => a.date.localeCompare(b.date)).slice(-2).map(focusOf);
  const add = (o, forced, filler) => {
    const k = o.risk ? r.risks.find((x) => x.name === o.risk) : null, dup = out.find((x) => same(x.risk || x.title, o.risk || o.title));
    if (dup) return filler || dup.why.includes(o.why) || dup.why.push(o.why);
    if (out.length >= MAX_OPTIONS || (!forced && recent.some((f) => same(f, o.risk || o.title)))) return;
    out.push({ ...o, score: k?.score ?? null, why: [o.why] });
  };
  const open = openItems(r), theirs = open.find((x) => x.idea === "theirs"), agreed = open.find((x) => x !== theirs);
  const wishes = [theirs && { title: theirs.text, risk: riskIn(r, theirs.text)?.name ?? "", why: WISH[0], icon: "person" },
    agreed && { title: agreed.text, risk: riskIn(r, agreed.text)?.name ?? "", why: WISH[1], icon: "check" },
    ...goalsOf(r).map((g) => ({ title: g, risk: r.goals?.find((x) => x.text === g)?.risk || riskIn(r, g)?.name || "", why: WISH[2], icon: "person" }))].filter(Boolean);
  if (wk) add({ title: wk.title.replace(/\s*\(\d+\)$/, ""), risk: riskIn(r, wk.risk || wk.title)?.name ?? "", why: "This week on the plan", icon: "map", outcome: wk.outcome }, true);
  const over = overdueRisks(r, today), room = wishes.length ? Math.max(1, MAX_OPTIONS - out.length - 1) : MAX_OPTIONS;
  const overCard = (k) => ({ title: k.name, risk: k.name, why: `Not worked on for ${k.days} days`, icon: "warn" });
  over.slice(0, room).forEach((k) => add(overCard(k), true));
  for (const w of wishes) add(w);
  over.slice(room).forEach((k) => add(overCard(k)));
  for (const k of [...r.risks].sort((a, b) => b.score - a.score)) add({ title: k.name, risk: k.name, why: "On their risk plan", icon: "flag" }, false, true);
  return out.sort((a, b) => rank(a) - rank(b)).map((o) => ({ ...o, why: o.why.join(" · ") }));
}

// "Something else": a risk on file if the words name one, else their own words.
export const otherFocus = (r, text) => { const t = String(text ?? "").trim().slice(0, 120), k = riskIn(r, t); return { title: t.replace(/^./, (c) => c.toUpperCase()), risk: k?.name ?? "" }; };

// Safety: overdue 5+ risks the choice leaves out become quick check-ins ("Mental health (5)"). The choice can't hide them.
export const forcedCheckIns = (r, today, choice) => overdueRisks(r, today).filter((k) => !same(k.name, choice?.risk || choice?.title)).slice(0, MAX_CHECK_INS).map((k) => `${k.name} (${k.score})`);

// "Robin chose" or "Jo chose: Robin didn't mind".
// "picked": Pathway picked it from the plan and risks, and the worker kept it.
export const chosenLine = (c, first) => (c.by === "resident" ? `${first} chose` : c.by === "picked" ? `Picked from the plan: ${c.why || "change it with " + first + " if they want"}` : `${c.worker || "The worker"} chose: ${first} didn't mind`);

// After a signed session in week n on `focus`: the planned topic moves later (the usual swap), unless it was worked on too.
// A 5+ risk the move would leave too long gets a quick check-in next week. null when the plan needn't change.
export function planAfterSession(risks, weeks, n, focus, workedOn = []) {
  const wk = weeks.find((w) => w.week === n), planned = wk && (wk.risk || wk.title);
  if (!wk || !focus?.title || same(focus.risk || focus.title, planned) || workedOn.some((x) => same(x, planned))) return null;
  const k = risks.find((x) => x.name === focus.risk), tag = k ? `${k.name} (${k.score})` : "";
  // A risk picked as itself swaps with that risk's later week; a goal or their own idea goes in by name, tagged with its risk.
  const { weeks: moved, movedTo } = swapWeeks(weeks, n, { title: focus.title, risk: k && focus.title === k.name ? tag : "" });
  const after = moved.map((w) => (w.week === n && !w.risk ? { ...w, risk: tag } : w));
  const checkIns = swapProblems(risks, weeks, after, n, workedOn).map((p) => p.risk).slice(0, MAX_CHECK_INS);
  // This week's session has happened, so the check-in goes into next week's.
  return { weeks: checkIns.length ? after.map((w) => (w.week === n + 1 ? { ...w, checkIns: [...new Set([...(w.checkIns ?? []), ...checkIns])] } : w)) : after, movedTo, checkIns, from: wk.title };
}
