// "Work on something else this week": the worker changes one week's main focus. Pure, shared by the server, the page and the tests.
// Nothing is lost: the skipped focus takes the week the new focus had, or goes into the next week and later weeks move back one.

export const REASONS = ["Their choice", "Something urgent came up", "Wants a break from this"];
export const HIGH = 5; // a risk scored 5 or more ...
export const MAX_GAP = 2; // ... can't go more than 2 weeks without being the main focus or a check-in
export const REVIEW_AFTER = 3; // swapped away this many times: suggest reviewing the plan

// Full labels are authoritative. Older plans sometimes use a single-word abbreviation.
export const riskKey = s => String(s ?? "").trim().replace(/\s*\(\d+\)$/, "").trim().replace(/\s+/g, " ").toLowerCase();
const key = riskKey;
export function resolveRisk(risks, text, freeText = false) {
  const value = key(text);
  if (!value) return;
  const exact = risks.filter(k => key(k.name) === value);
  if (exact.length) return exact.length === 1 ? exact[0] : undefined;
  const words = s => key(s).match(/[\p{L}\p{N}]+/gu) ?? [];
  const tokens = words(value);
  if (!freeText && tokens.length !== 1) return;
  const phrase = " " + tokens.join(" ") + " ";
  const named = risks.filter(k => words(k.name).length && phrase.includes(" " + words(k.name).join(" ") + " "));
  if (named.length) {
    const best = named.filter(k => !named.some(other => other !== k && (" " + words(other.name).join(" ") + " ").includes(" " + words(k.name).join(" ") + " ")));
    return best.length === 1 ? best[0] : undefined;
  }
  const matches = risks.filter(k => words(k.name)[0] !== "self" && tokens.includes(words(k.name)[0])); // "Self-harm" is not "Self-neglect"
  return matches.length === 1 ? matches[0] : undefined;
}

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
function gap(weeks, n, risk, risks, checkIns = []) {
  const on = (w) => resolveRisk(risks, w.risk || w.title) === risk || (w.week === n && checkIns.some(c => resolveRisk(risks, c) === risk));
  const last = Math.max(0, ...weeks.filter((w) => w.week < n && on(w)).map((w) => w.week));
  const next = weeks.find((w) => w.week >= n && on(w))?.week ?? Infinity;
  return next - last - 1;
}

// Each 5+ risk the swap leaves more than 2 weeks without work, with the reason in plain words. Empty when the swap is fine.
// checkIns: risks (or the skipped focus) kept as a quick check-in this week. Up to 2, like any session.
export function swapProblems(risks, before, after, n, checkIns = []) {
  const out = [];
  for (const k of risks.filter((x) => x.score >= HIGH)) {
    const was = gap(before, n, k, risks), now = gap(after, n, k, risks, checkIns);
    if (now > MAX_GAP && now > was) out.push({ risk: k.name, text: `${k.name} is scored ${k.score}. With this change it would go ${now === Infinity ? "the rest of the plan" : `${now} weeks`} without being worked on. Keep a check-in on it this week, or pick something else.` });
  }
  return out;
}
export const MAX_CHECK_INS = 2;

// How many times this plan's week focus on a risk (or title) has been swapped away.
export const timesSwapped = (swaps, from) => (swaps ?? []).filter((s) => key(s.fromRisk || s.from) === key(from)).length;
export const needsReview = (swaps, from) => timesSwapped(swaps, from) >= REVIEW_AFTER;

// The assistant's proposal for "can we do cooking this week?": a risk on file if the words name one, else the resident's own choice.
// 5+ risks the swap would leave too long are added as check-ins (up to 2); anything still wrong is in problems and nothing is offered.
export function proposeSwap(risks, weeks, n, text) {
  const old = weeks.find((w) => w.week === n), words = String(text ?? "").trim(), k = resolveRisk(risks, words, true);
  if (!old) return { problems: [{ text: `There is no week ${n} in this plan.` }] };
  if (!words) return { problems: [{ text: "What would they like to work on instead?" }] };
  const focus = k ? { title: k.name, risk: k.name } : { title: words.replace(/^./, (c) => c.toUpperCase()).slice(0, 120), risk: "" };
  if ((k && resolveRisk(risks, old.risk || old.title) === k) || key(focus.risk || focus.title) === key(old.risk || old.title)) return { ...focus, problems: [{ text: `${old.title} is already week ${n}'s focus.` }] };
  const { weeks: after, movedTo } = swapWeeks(weeks, n, focus), need = swapProblems(risks, weeks, after, n).map((p) => p.risk);
  const checkIns = need.length > MAX_CHECK_INS ? [] : need;
  return { ...focus, old, movedTo, checkIns, problems: swapProblems(risks, weeks, after, n, checkIns) };
}

// What an assistant Apply may send to the swap route: one week's focus, a reason and check-ins. Never a score, a signature or anything else.
const SWAP_KEYS = ["id", "week", "title", "risk", "reason", "checkIns", "via"];
export const assistantSwapOk = (b) => !!b && b.via === "assistant" && Object.keys(b).every((k) => SWAP_KEYS.includes(k))
  && Number.isInteger(b.week) && b.week > 0 && typeof b.title === "string" && !!b.title.trim() && typeof b.reason === "string"
  && Array.isArray(b.checkIns) && b.checkIns.length <= MAX_CHECK_INS && b.checkIns.every((c) => typeof c === "string");
