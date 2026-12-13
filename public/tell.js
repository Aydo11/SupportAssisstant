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
  const nextRe = /\b(next step|next time|next week|will |going to|by (monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow))/i;
  const outRe = /\b(now (has|have|is)|is now|was booked|got (a|an|the|his|her|their)|paid|registered|set up|signed up|submitted|sent off|booked|received|agreed to)\b/i;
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
