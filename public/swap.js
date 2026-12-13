// "Work on something else this week": the worker changes one week's main focus. Pure, shared by the server, the page and the tests.
// Nothing is lost: the skipped focus takes the week the new focus had, or goes into the next week and later weeks move back one.

export const REASONS = ["Their choice", "Something urgent came up", "Wants a break from this"];
export const HIGH = 5; // a risk scored 5 or more ...
export const MAX_GAP = 2; // ... can't go more than 2 weeks without being the main focus or a check-in
export const REVIEW_AFTER = 3; // swapped away this many times: suggest reviewing the plan

// shortcut: a week is linked to a risk by the risk's first word, like the journey trails; upgrade if two risks share a first word.
const key = (s) => String(s ?? "").replace(/\s*\(\d+\)/, "").trim().split(" ")[0].toLowerCase();
const about = (w, name) => !!key(name) && `${w.risk} ${w.title}`.toLowerCase().includes(key(name));

// The new plan's weeks. focus: { title, risk, outcome, proof }.
export function swapWeeks(weeks, n, focus) {
  const i = weeks.findIndex((w) => w.week === n);
  if (i < 0) throw new Error(`There is no week ${n} in this plan.`);
  const old = weeks[i], later = focus.risk ? weeks.findIndex((w, j) => j > i && key(w.risk) === key(focus.risk)) : -1;
  if (later > -1) return { weeks: weeks.map((w, j) => (j === i ? { ...weeks[later], week: n } : j === later ? { ...old, week: w.week } : w)), movedTo: weeks[later].week };
  const mine = { title: focus.title, outcome: focus.outcome || `${focus.title}: agree one small step together and do it.`, risk: focus.risk || "", proof: focus.proof || "A note of what was agreed, in their words" };
  return { weeks: [...weeks.slice(0, i), { ...mine, week: n }, { ...old, week: n + 1 }, ...weeks.slice(i + 1).map((w) => ({ ...w, week: w.week + 1 }))], movedTo: n + 1 };
}

// Weeks in a row with nothing on a risk, around week n. Weeks before n count if they were the main focus; week n also if kept as a check-in.
function gap(weeks, n, name, checkIns = []) {
  const on = (w) => about(w, name) || (w.week === n && checkIns.some((c) => key(c) === key(name)));
  const last = Math.max(0, ...weeks.filter((w) => w.week < n && on(w)).map((w) => w.week));
  const next = weeks.find((w) => w.week >= n && on(w))?.week ?? Infinity;
  return next - last - 1;
}

// Each 5+ risk the swap leaves more than 2 weeks without work, with the reason in plain words. Empty when the swap is fine.
// checkIns: risks (or the skipped focus) kept as a quick check-in this week. Up to 2, like any session.
export function swapProblems(risks, before, after, n, checkIns = []) {
  const out = [];
  for (const k of risks.filter((x) => x.score >= HIGH)) {
    const was = gap(before, n, k.name), now = gap(after, n, k.name, checkIns);
    if (now > MAX_GAP && now > was) out.push({ risk: k.name, text: `${k.name} is scored ${k.score}. With this change it would go ${now === Infinity ? "the rest of the plan" : `${now} weeks`} without being worked on. Keep a check-in on it this week, or pick something else.` });
  }
  return out;
}
export const MAX_CHECK_INS = 2;

// How many times this plan's week focus on a risk (or title) has been swapped away.
export const timesSwapped = (swaps, from) => (swaps ?? []).filter((s) => key(s.fromRisk || s.from) === key(from)).length;
export const needsReview = (swaps, from) => timesSwapped(swaps, from) >= REVIEW_AFTER;
