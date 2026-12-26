import { otherLine } from "./sidebyside.js";
// The resident's own voice in a visit: questions that sound like talk, what's going well, how they felt it went,
// the read-back before they sign, and whose idea each next step was. Pure: shared by the pages, the server and the tests.

// ---- Questions from last time's next steps: said to the resident, short, one thing at a time, never note text ----
const lowerFirst = (s) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s); // keeps "GP", "ID"
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// "Last time you were going to ring the GP. How did that go?" "" for a step that is not a real thing to ask about.
const low1 = (x) => String(x ?? "").trim().split(/\s+/)[0].toLowerCase();
const VERB = /^(?:speak|talk|go|write|try|listen|travel|walk|apply|agree|move|return|come|reply|get|continue|learn|need|remember|want|start|look|send|take|bring|report|refer|respond|commit|aim|plan|ask|offer|begin|stick|add|sign|keep|give|show|read|email|text|ring|call|post|drive|cycle|run|swap|switch|chat|visit)\b/i;
export function askAbout(step, first = "") {
  if (String(step?.ask ?? "").trim()) return String(step.ask).trim(); // a shared activity's own follow-up question (activity.js followUpAsk)
  // A date at the front ("Thu 10 Dec, check the budget") is dropped: the question is about the thing itself.
  let t = String(step?.text ?? step ?? "").trim().replace(/[.!?\s]+$/, "").replace(/^(?:(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?\s+)?\d{1,2}(?:st|nd|rd|th)?\s+[a-z]{3,9}\.?(?:\s+\d{4})?\s*[,:-]\s*/i, "");
  const who = String(step?.who ?? "").trim(), name = String(first ?? "").trim();
  if (!t || /^next (session|visit)\b/i.test(t)) return "";
  // Internal note text (a label and colon, quotes, a long line, "check with X how this went") is never read out to them.
  if (/^check with\b/i.test(t) || /[:"“”]/.test(t) || t.split(/\s+/).length > 12) return "How have things been for you since last time?";
  const n = name && reEsc(name), lead = /^([A-Z][\w'-]+) ([a-z]+s) (?!to\b)/.exec(t); // "Robin rings the café": the same as "Robin to ring the café"
  if (lead && [low1(name), low1(who)].includes(lead[1].toLowerCase()) && !/^(?:is|was|has|does|says|needs|wants|likes|seems|feels)$/.test(lead[2])) t = `${lead[1]} to ${lead[2].replace(/ies$/, "y").replace(/(sh|ch|ss|x|o)es$/, "$1").replace(/([^s])s$/, "$1")} ${t.slice(lead[0].length)}`;
  const both = (n && new RegExp(`^${n} and [\\w' -]+?\\s+(?:to|will)\\s+`, "i").test(t)) || / and /.test(who);
  const them = (n && new RegExp(`^${n}\\s+(?:to|will|is going to)\\s+`, "i").test(t)) || (!!n && who.toLowerCase() === name.toLowerCase());
  const other = /^([A-Z][\w'-]+(?: [A-Z][\w'-]+)?) (?:to|will|is going to) /.exec(t)?.[1], named = !!other && (low1(who) === low1(other) || !VERB.test(other)); // the worker's own step: never asked as if it were theirs. "Speak to the council" names no one
  if (named && !both && !them && !/^(we|i|you)$/i.test(other)) t = t.slice(other.length).replace(/^ (?:to|will|is going to) /, "");
  t = t.replace(new RegExp(`^(?:${n ? `${n}(?: and [\\w' -]+?)?|` : ""}we|i|you)\\s+(?:to|will|are going to|is going to)\\s+`, "i"), "");
  if (n) t = t.replace(new RegExp(`\\b${n}'s\\b`, "gi"), "your").replace(new RegExp(`\\b${n}\\b`, "gi"), "you");
  const v = lowerFirst(t);
  return named && !both && !them && !/^(we|i|you)$/i.test(other) ? `Last time ${other} was going to ${v}. Did that happen?` : both ? `Last time we were going to ${v}. How did that go?` : them ? `Last time you were going to ${v}. How did that go?` : `Last time we agreed to ${v}. How did that go?`;
}

// ---- What's going well: one strengths question in the check-in, their answer kept word for word ----
export const STRENGTHS = ["What's gone well since last time?", "What are you pleased about this week?"];
export const strengthsQ = (hadVisit) => STRENGTHS[hadVisit ? 0 : 1];
export const wellLine = (words) => (String(words ?? "").trim() ? `What's going well: "${String(words).trim()}"` : "");

// ---- How they felt it went: their view, beside the worker's "How they seemed" ----
// A 1 to 5 face scale, worst to best.
export const FELT = { awful: "Really bad", bad: "Not great", ok: "OK", good: "Good", great: "Really good" };
// Drawn, not emoji: the same faces on every phone, laptop and printout. The words beside them carry the meaning.
const face = (fill, brows, eyes, mouth) => `<svg class="face" viewBox="0 0 48 48" width="40" height="40" fill="none" stroke="#2b2a26" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="24" cy="24" r="21" fill="${fill}" stroke="none"/>${brows ? `<path d="${brows}"/>` : ""}<path d="${eyes}"/>${mouth}</svg>`;
const DOTS = "M17 20.500v1M31 20.500v1", m = (d) => `<path d="${d}"/>`;
export const FACE = {
  awful: face("#e99a86", "M12.500 17l6-3M35.500 17l-6-3", "M14.500 21.500q2.500 2 5 0M28.500 21.500q2.500 2 5 0", m("M16 35q8-8 16 0")),
  bad: face("#f1bd7c", "", DOTS, m("M17 33.500q7-4.500 14 0")),
  ok: face("#f2d98a", "", DOTS, m("M17.500 31.500h13")),
  good: face("#bcd98f", "", DOTS, m("M16.500 29.500q7.500 6.500 15 0")),
  great: face("#8fce9b", "", "M14.500 21q2.500-3.500 5 0M28.500 21q2.500-3.500 5 0", '<path d="M15 28h18q-1.500 8.500-9 8.500T15 28z" fill="#fff"/>'),
};
// Words typed with their own quote marks around them: the marks come off, so the app's pair is the only one.
export const bareQuote = (s) => String(s ?? "").trim().replace(/^["“]([^"“”]*)["”]$/, "$1").trim();
export function feltLine(first, felt) {
  const pick = FELT[felt?.pick] ?? "", words = bareQuote(felt?.words);
  if (!pick && !words) return "";
  const not = { declined: `${first} declined to say how today felt`, "not asked": `${first} was not asked how today felt`, "unable to answer": `${first} was unable to say how today felt` }[words.toLowerCase().replace(/[.!]$/, "")];
  if (not) return not; // a tap, never a quote or a rating
  return `${first} said today felt: ${[pick, words && `"${words}"`].filter(Boolean).join(", ")}`;
}

// ---- Whose idea each next step was: only what the worker tapped, "" when they did not say. Never a fail. ----
export const IDEAS = { theirs: "Their idea", together: "Agreed together", mine: "My idea" };
export const ideaOf = (x) => (IDEAS[x] ? x : "");
// How big a next step is: one tap on Agree what's next, kept with the step and shown in the note as these words. Optional.
export const SIZES = { small: "Small step", stretch: "Stretch step" };
export const sizeOf = (x) => (SIZES[x] ? x : "");
// On the note and next time's Get ready: "My idea" is the worker's, so it reads as "Jo's idea" to anyone else.
export const ideaLabel = (idea, first, worker = "") => ({ theirs: `${first}'s idea`, together: "Agreed together", mine: `${worker ? `${worker.split(" ")[0]}'s` : "The worker's"} idea` })[ideaOf(idea)] ?? "";

// ---- Read it back before they sign: the note's key points in plain words, from its sections (no AI) ----
const sectionText = (note, re) => String(note?.sections?.find((s) => re.test(s.heading))?.text ?? "").trim();
// The first plain sentence: labels ("Focus: …") and who chose the focus are for the record, not for reading back.
const LABEL = /^(\[[^\]]*\]\s*)?[A-Z][\w' ]{0,25}:\s|\bchose it\b|^Picked from the plan\b|^The worker wrote this focus\b/;
const firstSentence = (t, max = 160) => { const all = String(t ?? "").replace(/\s+/g, " ").trim().split(/(?<=[.!?])\s+/), s = all.find((x) => !LABEL.test(x)) ?? all[0] ?? ""; return s.length > max ? `${s.slice(0, max).replace(/\s+\S*$/, "")}…` : s; };
const dayName = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
// Said to them: "Alex to ring the GP" → "Ring the GP"; "a letter to Alex" → "a letter to you".
export const toYou = (t, first) => { if (!first) return t; const n = reEsc(first);
  if (new RegExp(`^${n}\\s+(?!to\\b|will\\b|and\\b)`, "i").test(t)) return t; // "Robin pays the rent": as written, not "You pays"
  if (/\b(?:he|she|him|his|her|hers|himself|herself)\b/i.test(t)) return t; // "Robin to ring his GP": as written, never "you" and "his" in one line
  const s = t.replace(new RegExp(`^${n}\\s+(?:to|will)\\s+`, "i"), "").replace(new RegExp(`\\b${n}'s\\b`, "gi"), "your").replace(new RegExp(`\\b${n}\\b`, "gi"), "you");
  return s.charAt(0).toUpperCase() + s.slice(1); };
// lines: [{ label, text }]. input: the write-up's answers (residentDid). steps: the agreed next steps.
export function readBack(note, steps = [], { first = "you", worker = "", input = {} } = {}) {
  const did = firstSentence(sectionText(note, /^what we did/i) || input.summary);
  const own = firstSentence(input.residentDid);
  const came = firstSentence(sectionText(note, /^what came out of it/i) || input.outcome);
  const who = (w) => { const x = String(w ?? "").trim(); return !x ? "" : x.toLowerCase() === first.toLowerCase() ? "you" : x === worker ? "me" : x.replace(new RegExp(`^${reEsc(first)} and `, "i"), "you and "); };
  return [
    did && { label: "What we did", text: did },
    own && { label: "What you did", text: own },
    input.agreed?.matters && { label: "What matters to you", text: `“${input.agreed.matters}”` },
    input.agreed?.helped && { label: "What would tell you it helped", text: `“${input.agreed.helped}”` },
    ...(input.others ?? []).map((o) => ({ label: "What someone else told us", text: otherLine(o) })), // never read as their words
    came && { label: "What came of it", text: came },
    ...steps.filter((x) => x?.text).map((x) => ({ label: "What's next", text: `${toYou(firstSentence(x.text, 200), first).replace(/\.$/, who(x.who) || x.due ? "" : ".")}${who(x.who) ? `. Who: ${who(x.who)}` : ""}${x.due ? `. By: ${dayName(x.due)}` : ""}` })),
  ].filter((l) => l && !STAFF_ONLY.test(l.text) && !/NOT GIVEN/.test(l.text)); // a gap is for the worker to fill, not to read out
}
// Never read out to them: risk scores, the risk assessment, safeguarding and form codes are for staff (the note keeps them).
export const STAFF_ONLY = /\brisk (?:score|assessment)|\bscored? \d|\b\d+\s*\/\s*10\b|safeguarding|\b[A-Z]{2,4}-\d+\b/i;
// Their answer to the read-back. { ok: true } or { change: "…", fixed: bool }. "" when nothing was read back.
export const readBackLine = (first, rb) => (rb?.ok ? `Read back to ${first}: agreed` : rb?.change ? `Read back to ${first}: asked to change: ${rb.change}${rb.fixed ? " (changed before signing)" : ""}` : "");
// A change asked for and not yet made blocks signing: the worker fixes the note first.
export const readBackProblem = (first, rb) => (rb?.change && !rb.fixed ? `${first} asked to change: "${rb.change}". Change the note, then tick that it's done.` : "");
