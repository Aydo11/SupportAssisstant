// "Tell me about the visit": the worker says what happened in their own words; the boxes are filled from it as suggestions.
// Pure, so the server (mock reply and checks) and the Node tests share it. Nothing here invents: every value comes from the words.
import { quotesIn } from "./aicore.js";
import { PRESENTED } from "./timeline.js";

// Other kinds of contact the words may really be, and the existing short form for each. The worker taps to switch; never automatic.
export const KIND = {
  welfare: { label: "a welfare check", go: (id) => `#/welfare/${id}` },
  phone: { label: "a phone call", go: (id) => `#/log/${id}/General` },
  missed: { label: "a missed visit", go: (id) => `#/residents/${id}/sessions?miss` },
  noaccess: { label: "no access", go: (id) => `#/residents/${id}/sessions?miss` },
};
const MET = /\b(met|visited|went (to|with)|sat (down )?with|in (his|her|their) (room|flat)|face to face|at the office)\b/i;
// Code rules first (they work offline): what kind of contact this sounds like ("" = a support session).
export function kindHint(text) {
  const t = String(text ?? ""), words = t.split(/\s+/).filter(Boolean).length;
  if (!words) return "";
  if (/\b(no answer|no one answered|nobody answered|wasn'?t in|was not in|not in (his|her|their) room|couldn'?t get in|could not get in|no access)\b/i.test(t)) return "noaccess";
  if (/\b(didn'?t turn up|did not turn up|did not attend|didn'?t attend|missed (the|our|today'?s) (visit|session|appointment)|cancell?ed (the|our|today'?s) (visit|session))\b/i.test(t)) return "missed";
  if (/\b(rang|phoned|called|phone call|on the phone)\b/i.test(t) && !MET.test(t)) return "phone";
  if (/\b(welfare check|quick check|just checking|checked (in )?on (him|her|them))\b/i.test(t) && words < 80) return "welfare";
  return "";
}

// A plan for later: "next step", "will", "we'll", "going to", "by Friday". "We'll send it Tuesday" is a proposed action, never done.
const NEXT_RE = /\b(next step|next time|next week|will |going to|\w+['’]ll |by (monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow))/i;
const sentences = (t) => String(t ?? "").replace(/\s+/g, " ").match(/[^.!?]+[.!?]?("|”)?/g)?.map((s) => s.trim()).filter(Boolean) ?? [];
const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const iso = (d) => d.toISOString().slice(0, 10);
// "by Friday", "tomorrow", "next week": the date they said, from today. Nothing said, nothing filled.
export function dueFrom(text, today = iso(new Date())) {
  const t = String(text).toLowerCase(), d = new Date(`${today}T12:00:00Z`), add = (n) => (d.setUTCDate(d.getUTCDate() + n), iso(d));
  if (/\btomorrow\b/.test(t)) return add(1);
  if (/\bnext week\b|\bin a week\b/.test(t)) return add(7);
  const day = DAYS.findIndex((x) => new RegExp(`\\b${x}\\b`).test(t));
  return day < 0 ? "" : add(((day - d.getUTCDay() + 7) % 7) || 7);
}
const toTime = (h, m = "00", ap = "") => { let n = +h; if (/pm/i.test(ap) && n < 12) n += 12; if (/am/i.test(ap) && n === 12) n = 0; return n < 24 && +m < 60 ? `${String(n).padStart(2, "0")}:${String(m).padStart(2, "0")}` : ""; };

// The demo reply (and the shape the real AI fills): only what the words say, "" or [] for anything unsaid.
export function readTell(text, { first = "", worker = "", today } = {}) {
  const t = String(text ?? ""), all = sentences(t), low = t.toLowerCase(), name = first.toLowerCase();
  const self = /\b(him|her|them)sel(f|ves)\b|\bon (his|her|their) own\b|\bby (him|her|them)sel(f|ves)\b/i;
  const nextRe = NEXT_RE;
  const outRe = /\b(now (has|have|is)|is now|was booked|got (a|an|the|his|her|their)|paid|registered|set up|signed up|submitted|sent off|booked|received|agreed to|drafted|still a draft|not (?:yet )?(?:been )?(?:sent|submitted|posted|booked))\b/i; // a draft and "not sent" are what came of it
  const mins = t.match(/\b(\d{1,3})\s*(?:min|mins|minutes)\b/i)?.[1] ?? (/\bhalf an hour\b/i.test(t) ? "30" : /\b(an|one|1) hour\b/i.test(t) ? "60" : /\b(an|one|1) hour and a half\b|\b1\.5 hours\b/i.test(t) ? "90" : "");
  const tm = t.match(/\bat (\d{1,2})(?::|\.)(\d{2})\s*(am|pm)?\b/i) ?? t.match(/\bat (\d{1,2})\s*(am|pm)\b/i);
  const start = tm ? (tm.length === 4 ? toTime(tm[1], tm[2], tm[3] ?? "") : toTime(tm[1], "00", tm[2])) : "";
  const where = /\bin (his|her|their) (room|flat)\b/i.test(t) ? "Resident's room" : /\bat the office\b/i.test(t) ? "Office" : t.match(/\b(?:met|went to|at) (the (?:gp|jobcentre|job centre|bank|library|council|surgery|hospital|post office)[\w ]*?)\b(?=[.,]| to | for | and |$)/i)?.[1] ?? "";
  const mode = /\b(video call|video)\b/i.test(t) ? "Video" : /\b(rang|phoned|on the phone|phone call)\b/i.test(t) && !MET.test(t) ? "By Phone" : MET.test(t) ? "In Person" : "";
  const isNext = (s) => nextRe.test(s);
  const residentDid = all.filter((s) => !isNext(s) && name && s.toLowerCase().startsWith(name) && self.test(s)).join(" ");
  const did = all.filter((s) => !isNext(s) && !residentDid.includes(s) && /\b(we|together)\b/i.test(s) && !outRe.test(s)).join(" ");
  const outcome = all.filter((s) => !isNext(s) && !residentDid.includes(s) && outRe.test(s)).join(" ");
  const presented = PRESENTED.filter((p) => ({ Settled: /\b(settled|calm)\b/, Positive: /\b(positive|cheerful|upbeat|happy)\b/, "Low mood": /\b(low|down|flat)\b/, Anxious: /\b(anxious|worried|nervous|on edge)\b/, Tired: /\btired\b/, Unwell: /\b(unwell|ill|poorly)\b/, "Angry or upset": /\b(angry|upset|tearful|cried)\b/, "Seemed under the influence": /\b(under the influence|drunk|high)\b/ })[p]?.test(low));
  const SAFE_WORD = /\b(self[- ]harm\w*|suicid\w*|overdos\w*|abus\w*|assault\w*|threat\w*|exploit\w*|county lines|knife|knives|weapons?|domestic violence|unsafe|scared|hurt (?:my|him|her)self)\b/i;
  const sgSentence = all.find((s) => SAFE_WORD.test(s));
  const safeguarding = sgSentence ? "concern" : /\bno (safeguarding )?(worries|concerns)\b/i.test(t) ? "none" : "";
  const nextSteps = all.filter(isNext).slice(0, 3).map((s) => {
    const text = s.replace(/^next step(s)?\s*(is|was|:)?\s*/i, "").replace(/^./, (c) => c.toUpperCase());
    const who = name && text.toLowerCase().startsWith(name) ? first : /^(i|i'll|i will)\b/i.test(text) ? worker : /^we\b/i.test(text) ? `${first} and ${worker}` : "";
    return { text, who, due: dueFrom(text, today) };
  });
  return { contactKind: kindHint(t) || "session", mode, where, minutes: mins ? +mins : null, start, did, residentDid, outcome, quotes: quotesIn(t), presented, safeguarding, safeguardingNote: sgSentence ?? "", nextSteps };
}

const COMMON = new Set(["The", "They", "Their", "Then", "This", "That", "She", "Her", "His", "And", "After", "Today", "Next", "When", "Resident", "Office"]);
// Code check on any reply (real or demo): quotes must be word for word in what was said; numbers and names must be there too.
// Anything that fails is dropped, so the box stays empty and shows in What's still needed.
export function checkTell(text, ai, { today } = {}) {
  const t = String(text ?? ""), low = t.toLowerCase();
  const traced = (s) => { s = String(s ?? "").trim(); if (!s) return "";
    const nums = s.match(/\d+/g) ?? [], names = (s.match(/\b[A-Z][a-z]{2,}\b/g) ?? []).filter((w) => !COMMON.has(w));
    return nums.every((n) => t.includes(n)) && names.every((n) => low.includes(n.toLowerCase())) ? s : ""; };
  const has = (n) => n != null && (t.includes(String(n)) || ({ 30: /half an hour/i, 60: /\b(an|one) hour\b/i, 90: /hour and a half/i })[n]?.test(t));
  const startOk = ai.start && (t.includes(ai.start) || t.includes(String(+ai.start.slice(0, 2) % 12 || 12)));
  return {
    contactKind: KIND[ai.contactKind] ? ai.contactKind : kindHint(t) || "session",
    mode: ["In Person", "By Phone", "Video", "Text Message"].includes(ai.mode) ? ai.mode : "",
    where: ["Resident's room", "Office"].includes(ai.where) || low.includes(String(ai.where ?? "").toLowerCase()) ? traced(ai.where) : "", minutes: has(ai.minutes) ? +ai.minutes : null, start: startOk ? ai.start : "",
    did: traced(ai.did), residentDid: traced(ai.residentDid), outcome: traced(ai.outcome),
    quotes: (ai.quotes ?? []).filter((q) => q && t.includes(q)),
    presented: (ai.presented ?? []).filter((p) => PRESENTED.includes(p)),
    safeguarding: ["none", "concern"].includes(ai.safeguarding) ? ai.safeguarding : "", safeguardingNote: traced(ai.safeguardingNote),
    nextSteps: (ai.nextSteps ?? []).map((x) => ({ text: traced(x.text), who: traced(x.who), due: /^\d{4}-\d{2}-\d{2}$/.test(x.due) && dueFrom(x.text, today) === x.due ? x.due : "" })).filter((x) => x.text).slice(0, 3),
  };
}

// The write-up boxes each value fills: { id: value } for boxes, { name: [values] } for ticks and choices.
export function tellBoxes(x) {
  const box = { sum: x.did, rdid: x.residentDid, outcome: x.outcome, words: x.quotes[0] ?? "", sgnote: x.safeguardingNote, loc: x.where, start: x.start, len: x.minutes ? String(x.minutes) : "" };
  x.nextSteps.forEach((s, i) => Object.assign(box, { [`n${i}`]: s.text, [`w${i}`]: s.who, [`d${i}`]: s.due }));
  const picks = { presented: x.presented, sg: x.safeguarding ? [x.safeguarding] : [], how: x.mode ? [x.mode] : [] };
  return { box: Object.fromEntries(Object.entries(box).filter(([, v]) => v)), picks: Object.fromEntries(Object.entries(picks).filter(([, v]) => v.length)) };
}

// ---- Is it sent or still a draft? Asked only when the words leave it open ----
const THING = /\b(application|form|referral|letter|email|claim|booking)\b/i;
const MADE = /\b(drafted|filled (?:it )?in|filled out|started|wrote|written|did|done|completed|finished)\b/i;
const SETTLED = /\bstill a draft\b|\bnot (?:yet )?(?:been )?(?:sent|submitted|posted)\b|\b(?:sent (?:it )?off|submitted|posted it|was sent|has been sent|have sent|sent it today)\b|\b(?:will|['’]ll|going to) (?:send|submit|post)\b/i;
export function statusAsk(text) {
  const t = String(text ?? "");
  for (const s of sentences(t)) {
    const thing = s.match(THING)?.[1];
    if (thing && MADE.test(s) && !SETTLED.test(t)) return `Was the ${thing.toLowerCase()} sent today, or is it still a draft?`;
  }
  return "";
}
// The gaps that matter most, at most 2 at a time: a status left open, then a next step with no one or no date.
export function gapQuestions(text, x = {}) {
  const asks = [statusAsk(text)];
  const loose = (x.nextSteps ?? []).find((s) => !s.who || !s.due);
  if (loose) asks.push(`Who agreed to ${String(loose.text).replace(/^\w+ (?:to|will) /i, "").replace(/[.!]$/, "").replace(/^./, (c) => c.toLowerCase())}, and when?`);
  return asks.filter(Boolean).slice(0, 2);
}

// ---- Review suggestions: each suggested wording beside the words of the recap it came from ----
// Kept apart: what the worker did, what the tenant did (their words only once the worker confirms them), what changed,
// what the worker noticed, and what happens next.
export const SECTIONS = [["visit", "About the visit"], ["did", "What we did"], ["them", "What {first} did"], ["changed", "What changed"], ["seen", "What you noticed"], ["next", "What happens next"]];
const words = (s) => new Set(String(s).toLowerCase().match(/[a-z0-9£']+/g) ?? []);
// The sentence (or two) of the recap a suggestion came from: the closest by shared words. "" when nothing is close.
export function sourceOf(recap, text) {
  const want = words(text);
  if (!want.size) return "";
  let best = "", score = 0;
  for (const s of sentences(recap)) { const have = words(s), n = [...want].filter((w) => have.has(w)).length / want.size; if (n > score) { best = s; score = n; } }
  return score >= 0.5 ? best : "";
}
// x: the checked reply (checkTell). Rows: { key (the box or choice it fills), sec, text, from }.
export function suggestionRows(x, recap) {
  const rows = [], add = (key, sec, text, from = sourceOf(recap, text)) => { if (String(text ?? "").trim()) rows.push({ key, sec, text: String(text).trim(), from }); };
  const fact = (re) => sentences(recap).find((t) => re.test(t)) ?? "";
  if (x.where) add("loc", "visit", `Where: ${x.where}`, fact(/\b(in (his|her|their) (room|flat)|at the|office|met)\b/i));
  if (x.start) add("start", "visit", `Started: ${x.start}`, fact(/\bat \d/i));
  if (x.minutes) add("len", "visit", `How long: ${x.minutes} minutes`, fact(/\bmin|hour/i));
  if (x.mode) add("how", "visit", `How: ${x.mode}`, fact(/\b(met|visited|rang|phoned|video|face to face)\b/i));
  add("sum", "did", x.did);
  add("rdid", "them", x.residentDid);
  if (x.quotes?.[0]) add("words", "them", `"${x.quotes[0]}"`, sourceOf(recap, x.quotes[0]));
  add("outcome", "changed", x.outcome);
  if (x.presented?.length) add("presented", "seen", `Seemed: ${x.presented.join(", ").toLowerCase()}`, sourceOf(recap, x.presented.join(" ")));
  if (x.safeguarding) add("sg", "seen", x.safeguarding === "concern" ? `Safeguarding concern: ${x.safeguardingNote}` : "No safeguarding concerns", x.safeguardingNote || sourceOf(recap, "no safeguarding worries concerns"));
  (x.nextSteps ?? []).forEach((s, i) => add(`n${i}`, "next", [s.text, s.who && `Who: ${s.who}`, s.due && `By: ${s.due}`].filter(Boolean).join(" · "), sourceOf(recap, s.text)));
  return rows;
}
