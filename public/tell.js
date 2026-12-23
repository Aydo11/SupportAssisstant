// "Tell me about the visit": the worker says what happened in their own words; the boxes are filled from it as suggestions.
// Pure, so the server (mock reply and checks) and the Node tests share it. Nothing here invents: every value comes from the words.
import { quotesIn } from "./aicore.js";
import { PRESENTED, endTime, dayWords } from "./timeline.js";

// Other kinds of contact the words may really be, and the existing short form for each. The worker taps to switch; never automatic.
export const KIND = {
  welfare: { label: "a welfare check", go: (id) => `#/welfare/${id}` },
  phone: { label: "a phone call", go: (id) => `#/log/${id}/General` },
  missed: { label: "a missed visit", go: (id) => `#/attempt/${id}` },
  noaccess: { label: "no access", go: (id) => `#/attempt/${id}` },
};
const MET = /\b(met|visited|went (to|with)|sat (down )?with|in (his|her|their) (room|flat)|face to face|at the office)\b/i;
// Code rules first (they work offline): what kind of contact this sounds like ("" = a support session).
export function kindHint(text) {
  const t = String(text ?? ""), words = t.split(/\s+/).filter(Boolean).length;
  if (!words) return "";
  // An agency that did not pick up is not a resident who did not answer the door.
  const door = t.split(/[.!?;\n]+/).filter((s) => !/\b(team|office|line|surgery|gp|council|centre|jobcentre|bank|service|agency|reception)\b/i.test(s)).join(". ");
  if (/\b(no answer|no one answered|nobody answered|wasn'?t in|was not in|not in (his|her|their) room|couldn'?t get in|could not get in|no access)\b/i.test(door)) return "noaccess";
  if (/\b(didn'?t turn up|did not turn up|did not attend|didn'?t attend|missed (the|our|today'?s) (visit|session|appointment)|cancell?ed (the|our|today'?s) (visit|session))\b/i.test(t)) return "missed";
  if (/\b(rang|phoned|called|phone call|on the phone)\b/i.test(t) && !MET.test(t)) return "phone";
  if (/\b(welfare check|quick check|just checking|checked (in )?on (him|her|them))\b/i.test(t) && words < 80) return "welfare";
  return "";
}

// A plan for later: "next step", "will", "we'll", "going to", "by Friday". "We'll send it Tuesday" is a proposed action, never done.
const NEXT_RE = /\b(next step|next time|next week|will |going to|\w+['’]ll |by (monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow))/i;
const sentences = (t) => String(t ?? "").replace(/\s+/g, " ").match(/(?:[^.!?]|\.(?=\d))+[.!?]?("|”)?/g)?.map((s) => s.trim()).filter(Boolean) ?? [];
const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const iso = (d) => d.toISOString().slice(0, 10);
// "by Friday", "tomorrow", "next week": the date they said, from today. Nothing said, nothing filled.
// "by 23 Dec" or "Friday 18 Dec": the next such date from today; a day name that does not fit the date is unsure, so "".
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
export function dueFrom(text, today = iso(new Date())) {
  const t = String(text).toLowerCase(), d = new Date(`${today}T12:00:00Z`), add = (n) => (d.setUTCDate(d.getUTCDate() + n), iso(d));
  const m = t.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/);
  if (m) {
    const at = (y) => new Date(Date.UTC(y, MONTHS.indexOf(m[2]), +m[1], 12));
    let x = at(d.getUTCFullYear());
    if (x.getUTCDate() !== +m[1]) return ""; // 31 Feb is not a date
    if (iso(x) < today) x = at(d.getUTCFullYear() + 1);
    const named = DAYS.findIndex((n) => new RegExp(`\\b${n}\\b`).test(t));
    return named >= 0 && named !== x.getUTCDay() ? "" : iso(x);
  }
  if (/\btomorrow\b/.test(t)) return add(1);
  if (/\bnext week\b|\bin a week\b/.test(t)) return add(7);
  const day = DAYS.findIndex((x) => new RegExp(`\\b${x}\\b`).test(t));
  return day < 0 ? "" : add(((day - d.getUTCDay() + 7) % 7) || 7);
}
const toTime = (h, m = "00", ap = "") => { let n = +h; if (/pm/i.test(ap) && n < 12) n += 12; if (/am/i.test(ap) && n === 12) n = 0; return n < 24 && +m < 60 ? `${String(n).padStart(2, "0")}:${String(m).padStart(2, "0")}` : ""; };

// Where, said plainly: "in their room" or "in Dee's room" is the resident's room.
// "from 10 to 11.05": when it started and how long, worked out. Only for clock times, never "from 4 to 7 out of 10".
const spanOf = (t) => {
  const m = String(t ?? "").match(/\b(?:from|between)\s+(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?\s*(?:to|until|till|and|-|–)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?\b(?!\s*(?:out of|\/|%|days?|weeks?|months?|pounds|times|people|steps|a (?:day|week)))/i);
  if (!m || !(m[2] || m[5] || m[3] || m[6] || /\b(saw|met|visit(?:ed)?|session|there)\b/i.test(sentences(t).find((s) => s.includes(m[0])) ?? ""))) return null;
  const at = (h, mm, ap) => (+h < 24 && +(mm ?? 0) < 60 ? (+h + (/pm/i.test(ap ?? "") && +h < 12 ? 12 : 0)) * 60 + +(mm ?? 0) : NaN), from = at(m[1], m[2], m[3] ?? (+m[1] <= +m[4] ? m[6] : ""));
  let to = at(m[4], m[5], m[6]); if (to <= from) to += 720;
  return to - from > 0 && to - from <= 240 ? { start: `${String(Math.floor(from / 60)).padStart(2, "0")}:${String(from % 60).padStart(2, "0")}`, mins: to - from } : null;
};
const whereOf = (t) => /\bin (his|her|their|[A-Z][a-z]+['’]s) (room|flat)\b/.test(t) ? "Resident's room" : /\bat the office\b/i.test(t) ? "Office" : "";
// What the worker saw of their room or home: the sentence that says so, as said.
const homeOf = (t) => (sentences(t).find((s) => /\b(room|flat|home|kitchen)\b/i.test(s) && /\b(tidy|untidy|messy|clean|cluttered|dirty|smel\w*|needs attention|not seen today)\b/i.test(s)) ?? "").replace(/^[A-Z][A-Za-z ]{2,30}:\s*/, "").replace(/^./, (c) => c.toUpperCase());
// Who does a step, only when the words start with it: their name, "I" (the worker) or "we" (both).
const NEXT_LEAD = /^next(?: steps?)?\s*:\s*|^next steps?\s*(?:is|was)?\s*/i;
export const whoOf = (s, first = "", worker = "") => { const x = String(s).replace(NEXT_LEAD, "").trim(), low = x.toLowerCase();
  return first && low.startsWith(first.toLowerCase()) ? first : worker && /^(i|i'll|i will|i['’]m going to)\b/i.test(x) ? worker : first && worker && /^we\b/i.test(x) ? `${first} and ${worker}` : ""; };
// Key words, for matching a question or a topic to the part of the recap about it ("drugs" = "drug").
const KEY_STOP = new Set("last time you we were was going to agreed how did that go the a an and your said have has been for since is of on in it i at with do what things are about this week today quick check-in check them they their there would make one could".split(" "));
export const keys = (s) => new Set((String(s).toLowerCase().match(/[a-z][a-z'-]{2,}/g) ?? []).filter((w) => !KEY_STOP.has(w)).map((w) => w.replace(/s$/, "")));
const shares = (a, b) => { const x = keys(a), y = keys(b), n = [...x].filter((w) => y.has(w)).length; return x.size > 0 && n >= Math.min(2, x.size); };
// The recap in parts: "Benefits: ..." starts a part that runs to the next label; with no label, each sentence is a part.
const partsOf = (t) => sentences(t).reduce((out, s) => { const lab = s.match(/^([A-Z][A-Za-z ]{2,30}):\s/)?.[1];
  if (lab) out.push({ label: lab, said: [s.slice(lab.length + 1).trim()] }); else if (out.at(-1)?.label) out.at(-1).said.push(s); else out.push({ label: "", said: [s] }); return out; }, []);
// A split of the visit's time over the topics the recap covered: the main one gets most, each other one about a sixth (5-minute steps).
export function splitTime(minutes, covered = []) {
  if (!(minutes > 0) || covered.length < 2) return [];
  const other = Math.max(5, Math.round(minutes / 6 / 5) * 5), main = minutes - other * (covered.length - 1);
  return main >= other ? [{ what: covered[0], mins: main }, ...covered.slice(1).map((what) => ({ what, mins: other }))] : [];
}

// The demo reply (and the shape the real AI fills): only what the words say, "" or [] for anything unsaid.
export function readTell(text, { first = "", worker = "", today, questions = [], topics = [] } = {}) {
  const t = String(text ?? ""), all = sentences(t), low = t.toLowerCase(), name = first.toLowerCase();
  const self = /\b(him|her|them)sel(f|ves)\b|\bon (his|her|their) own\b|\bby (him|her|them)sel(f|ves)\b/i;
  const nextRe = NEXT_RE;
  const outRe = /\b(now (has|have|is)|is now|was booked|got (a|an|the|his|her|their)|paid|registered|set up|signed up|submitted|sent off|booked|received|agreed to|drafted|still a draft|not (?:yet )?(?:been )?(?:sent|submitted|posted|booked))\b/i; // a draft and "not sent" are what came of it
  const mins = t.match(/\b(\d{1,3})\s*(?:min|mins|minutes)\b/i)?.[1] ?? (/\bhalf an hour\b/i.test(t) ? "30" : /\b(an|one|1) hour and a half\b|\b1\.5 hours\b/i.test(t) ? "90" : /\b(an|one|1) hour\b/i.test(t) ? "60" : String(spanOf(t)?.mins ?? ""));
  const tm = t.match(/\bat (\d{1,2})(?::|\.)(\d{2})\s*(am|pm)?\b/i) ?? t.match(/\bat (\d{1,2})\s*(am|pm)\b/i);
  const start = tm ? (tm.length === 4 ? toTime(tm[1], tm[2], tm[3] ?? "") : toTime(tm[1], "00", tm[2])) : spanOf(t)?.start ?? "";
  const where = whereOf(t) || (t.match(/\b(?:met|went to|at) (the (?:gp|jobcentre|job centre|bank|library|council|surgery|hospital|post office)[\w ]*?)\b(?=[.,]| to | for | and |$)/i)?.[1] ?? "");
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
    const text = s.replace(NEXT_LEAD, "").replace(/^./, (c) => c.toUpperCase());
    return { text, who: whoOf(text, first, worker), due: dueFrom(text, today) };
  });
  // Each question the recap answers: the part about it, word for word. Not answered: not there.
  const parts = partsOf(t).filter((p) => !/^next/i.test(p.label));
  const answers = questions.map((q, k) => ({ q: k, text: parts.find((p) => shares(q, `${p.label} ${p.said.join(" ")}`))?.said.filter((s) => !isNext(s)).join(" ").replace(/^./, (c) => c.toUpperCase()) ?? "" })).filter((a) => a.text);
  const timeOn = splitTime(mins ? +mins : 0, topics.filter((x) => shares(x, t)));
  return { contactKind: kindHint(t) || "session", mode, where, minutes: mins ? +mins : null, start, did, residentDid, outcome, quotes: quotesIn(t), presented, safeguarding, safeguardingNote: sgSentence ?? "", nextSteps,
    home: homeOf(t), answers, timeOn };
}

const COMMON = new Set(["The", "They", "Their", "Then", "This", "That", "She", "Her", "His", "And", "After", "Today", "Next", "When", "Resident", "Office"]);
// Code check on any reply (real or demo): quotes must be word for word in what was said; numbers and names must be there too.
// Anything that fails is dropped, so the box stays empty and shows in What's still needed.
export function checkTell(text, ai, { today, first = "", worker = "", questions = [], topics = [] } = {}) {
  const t = String(text ?? ""), low = t.toLowerCase();
  const traced = (s) => { s = String(s ?? "").trim(); if (!s) return "";
    const nums = s.match(/\d+/g) ?? [], names = (s.match(/\b[A-Z][a-z]{2,}\b/g) ?? []).filter((w) => !COMMON.has(w));
    return nums.every((n) => t.includes(n)) && names.every((n) => low.includes(n.toLowerCase())) ? s : ""; };
  const mostlySaid = (s) => { const w = String(s).toLowerCase().match(/[a-z]{4,}/g) ?? []; return w.length > 0 && w.filter((x) => low.includes(x)).length / w.length >= 0.75; }; // 3 in 4 of its words are the recap's
  const span = spanOf(t), has = (n) => n != null && (span?.mins === n || t.includes(String(n)) || ({ 30: /half an hour/i, 60: /\b(an|one) hour\b/i, 90: /hour and a half/i })[n]?.test(t));
  const startOk = ai.start && (t.includes(ai.start) || t.includes(String(+ai.start.slice(0, 2) % 12 || 12)));
  return {
    contactKind: KIND[ai.contactKind] ? ai.contactKind : kindHint(t) || "session",
    mode: ["In Person", "By Phone", "Video", "Text Message"].includes(ai.mode) ? ai.mode : whereOf(t) && !/\b(video|over the phone|by phone|on the phone to (?:him|her|them))\b/i.test(t) ? "In Person" : "", // "in his room" says how they met
    where: (/\b(room|flat)\b/i.test(ai.where ?? "") && whereOf(t)) || (["Resident's room", "Office"].includes(ai.where) || low.includes(String(ai.where ?? "").toLowerCase()) ? traced(ai.where) : "") || whereOf(t), minutes: has(ai.minutes) ? +ai.minutes : span?.mins ?? null, start: startOk ? ai.start : span?.start ?? "",
    did: traced(ai.did), residentDid: traced(ai.residentDid), outcome: traced(ai.outcome),
    quotes: (ai.quotes ?? []).filter((q) => q && t.includes(q)),
    presented: (ai.presented ?? []).filter((p) => PRESENTED.includes(p)),
    safeguarding: ["none", "concern"].includes(ai.safeguarding) ? ai.safeguarding : "", safeguardingNote: traced(ai.safeguardingNote),
    // Who and when are worked out in code from the step's words (or the recap sentence it came from), never taken on trust.
    // shortcut: a sentence with two steps and two dates gives both the first date; split clauses if that shows up.
    nextSteps: (ai.nextSteps ?? []).map((x) => { const s = traced(x.text), from = sourceOf(t, s) || s, me = worker && x.who === worker && /\b(I|me|my)\b/.test(from) ? worker : "";
      return { text: s, who: whoOf(s, first, worker) || whoOf(from, first, worker) || traced(x.who) || me, due: dueFrom(s, today) || dueFrom(from, today) }; }).filter((x) => x.text).slice(0, 3),
    home: (traced(ai.home) && (String(ai.home).toLowerCase().match(/[a-z]{4,}/g) ?? []).every((w) => low.includes(w)) ? traced(ai.home) : "") || homeOf(t), // every word in their words
    // An answer to a Get ready question: only from the recap's words, quotes exact. A question it does not answer stays empty.
    answers: (ai.answers ?? []).filter((a, k, all) => Number.isInteger(a?.q) && a.q >= 0 && a.q < questions.length && all.findIndex((b) => b.q === a.q) === k)
      .map((a) => ({ q: a.q, ask: questions[a.q], text: traced(a.text) })).filter((a) => a.text && quotesIn(a.text).every((q) => t.includes(q)) && mostlySaid(a.text)),
    timeOn: timeOk(ai.timeOn, has(ai.minutes) ? +ai.minutes : 0, topics, t),
  };
}

// A time split only over topics on file that the recap talks about, in 5-minute steps, adding up to the visit's length.
function timeOk(rows = [], minutes, topics, t) {
  const ok = rows.filter((x) => topics.includes(x.what) && shares(x.what, t) && Number.isInteger(x.mins) && x.mins > 0 && x.mins % 5 === 0);
  return ok.length >= 2 && ok.length === rows.length && new Set(ok.map((x) => x.what)).size === ok.length && ok.reduce((a, x) => a + x.mins, 0) === minutes ? ok.slice(0, 3) : [];
}

// The write-up boxes each value fills: { id: value } for boxes, { name: [values] } for ticks and choices.
export function tellBoxes(x) {
  const box = { sum: x.did, rdid: x.residentDid, outcome: x.outcome, words: x.quotes[0] ?? "", sgnote: x.safeguardingNote, loc: x.where, start: x.start, len: x.minutes ? String(x.minutes) : "" };
  x.nextSteps.forEach((s, i) => Object.assign(box, { [`n${i}`]: s.text, [`w${i}`]: s.who, [`d${i}`]: s.due }));
  (x.answers ?? []).forEach((a) => (box[`q${a.q}`] = a.text));
  (x.timeOn ?? []).forEach((r, i) => Object.assign(box, { [`ta${i}`]: r.what, [`tm${i}`]: String(r.mins) }));
  box.home = x.home;
  const picks = { presented: x.presented, sg: x.safeguarding ? [x.safeguarding] : [], how: x.mode ? [x.mode] : [] };
  return { box: Object.fromEntries(Object.entries(box).filter(([, v]) => v)), picks: Object.fromEntries(Object.entries(picks).filter(([, v]) => v.length)) };
}

// The recap's next steps, each put in a free place. One already written (all its words are there, with its who and when) is not a second step.
// taken: the 3 steps now, each as "what who when", "" when free.
export function freeSteps(x, taken = []) {
  const w = (t) => String(t).toLowerCase().match(/[a-z0-9']{3,}/g)?.filter((y) => !["will", "the", "and", "who", "agreed", "yet", "date"].includes(y)) ?? [], places = [0, 1, 2].filter((i) => !taken[i]), nextSteps = [];
  const have = taken.filter(Boolean).map((t) => new Set(w(t)));
  for (const s of x.nextSteps ?? []) if (places.length && !have.some((h) => w(s.text).filter((y) => h.has(y)).length >= w(s.text).length * 0.7)) nextSteps[places.shift()] = s; // most of it: dates are worded differently
  return { ...x, nextSteps };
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
  const loose = (x.nextSteps ?? []).find((s) => s && (!s.who || !s.due));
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
  if (x.minutes) add("len", "visit", `How long: ${x.minutes} minutes${x.start ? ` (${x.start} to ${endTime(x.start, x.minutes)})` : ""}`, fact(/\bmin|hour/i)); // the end time worked out, never left [NOT GIVEN]
  if (x.mode) add("how", "visit", `How: ${x.mode}`, fact(/\b(met|visited|rang|phoned|video|face to face)\b/i));
  add("sum", "did", x.did);
  add("rdid", "them", x.residentDid);
  (x.answers ?? []).forEach((a) => add(`q${a.q}`, "them", `${a.ask} Answer: ${a.text}`, sourceOf(recap, a.text)));
  if (x.quotes?.[0]) add("words", "them", `"${x.quotes[0]}"`, sourceOf(recap, x.quotes[0]));
  add("outcome", "changed", x.outcome);
  if (x.presented?.length) add("presented", "seen", `Seemed: ${x.presented.join(", ").toLowerCase()}`, sourceOf(recap, x.presented.join(" ")));
  if (x.home) add("home", "seen", `Their room: ${x.home}`, sourceOf(recap, x.home));
  if (x.safeguarding) add("sg", "seen", x.safeguarding === "concern" ? `Safeguarding concern: ${x.safeguardingNote}` : "No safeguarding concerns", x.safeguardingNote || sourceOf(recap, "no safeguarding worries concerns"));
  (x.timeOn ?? []).forEach((r, i) => add(`ta${i}`, "did", `Time on ${r.what}: ${r.mins} min (a suggestion from what you covered: check it)`, fact(/\bmin|hour/i)));
  (x.nextSteps ?? []).forEach((s, i) => add(`n${i}`, "next", [s.text, s.who && `Who: ${s.who}`, s.due && `By: ${dayWords(s.due)}`].filter(Boolean).join(" · "), sourceOf(recap, s.text)));
  return rows;
}

// ---- Before writing: what the audit will look for, ticked as the recap covers it (code only, no AI) ----
// Each: key, label, ok, add (a prompt line the worker can tap in to say it).
const has = (re) => (t) => re.test(t);
const CHECKS = [
  ["where", "Where", (t) => !!whereOf(t) || /\b(office|room|flat|at the|in the community|on the phone)\b/i.test(t), "Where: "],
  ["long", "How long", (t) => /\b\d{1,3}\s*(min|mins|minutes)\b|\bhalf an hour\b|\b(an|one|1) hour\b|\b(until|till|finished at|ended at)\b/i.test(t) || !!spanOf(t), "How long: "],
  ["did", "What we did", has(/\b(we|together)\b/i), "What we did: "],
  ["came", "What came out of it", has(/\b(booked|sent|submitted|done|got|agreed|now has|referral|referred|signed up|paid|registered|completed|drafted|cannot|can't|not yet)\b/i), "What came out of it: "],
  ["words", "Their own words", (t) => quotesIn(t).length > 0, 'They said: "'],
  ["seemed", "How they seemed and their home", (t) => /\b(seemed|looked|presented|mood|tired|calm|settled|low|anxious|upset|cheerful)\b/i.test(t) && !!homeOf(t), "They seemed … Their room was "],
  ["safe", "Safeguarding", has(/\b(safeguarding|no (worries|concerns)|concern|worried|unsafe|harm\w*)\b/i), "Safeguarding: "],
  ["next", "Next steps: who and when", (t) => sentences(t).some((s) => NEXT_RE.test(s) && whoOf(s, "x", "x") !== "" && dueFrom(s) !== "") || sentences(t).some((s) => NEXT_RE.test(s) && /\b(I|we|\w+) will\b/i.test(s) && dueFrom(s) !== ""), "Next: I will … by …"],
  ["proof", "Proof", has(/\b(photo(?! ID)|screenshot|letter|email|receipt|reference|proof|form|confirmation)\b/i), "Proof: "],
];
export const recapChecks = (text) => CHECKS.map(([key, label, test, add]) => ({ key, label, ok: !!String(text ?? "").trim() && test(String(text)), add }));

// A thing that could be proof, named in the recap: show "Add it now" and ask for its reference number.
export const proofMention = (text) => String(text ?? "").match(/\b(screenshot|email|letter|receipt|reference number|reference|form|referral)\b/i)?.[1].toLowerCase() ?? "";
// Low mood said in the recap: ask the worker two quick questions. It never replaces the safeguarding question.
export const LOW_MOOD = /\b(stay(s|ed)? in bed|feeling low|felt low|feel(s)? low|low mood|can['’]?t be bothered|cannot be bothered|no point|fed up|down in the dumps|not sleeping|can['’]?t sleep|hopeless|lonely)\b/i;
export const lowMood = (text) => LOW_MOOD.test(String(text ?? ""));
export const MOOD_ASKS = [["asked", "Did you ask about their mood today?", "Asked about mood today"], ["crisis", "Crisis numbers checked?", "Crisis numbers checked"]];
// The worker's taps as one line in their words for the wellbeing prompt: "Asked about mood today: yes. Crisis numbers checked: no."
export const moodLine = (picks = {}) => MOOD_ASKS.filter(([k]) => picks[k]).map(([k, , say]) => `${say}: ${picks[k]}.`).join(" ");
