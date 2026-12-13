// The resident's own voice in a visit: questions that sound like talk, what's going well, how they felt it went,
// the read-back before they sign, and whose idea each next step was. Pure: shared by the pages, the server and the tests.

// ---- Questions from last time's next steps: said to the resident, short, one thing at a time, never note text ----
const lowerFirst = (s) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s); // keeps "GP", "ID"
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// "Last time you were going to ring the GP. How did that go?" "" for a step that is not a real thing to ask about.
export function askAbout(step, first = "") {
  let t = String(step?.text ?? step ?? "").trim().replace(/[.!?\s]+$/, "");
  const who = String(step?.who ?? "").trim(), name = String(first ?? "").trim();
  if (!t || /^next (session|visit)\b/i.test(t)) return "";
  // Internal note text (a label and colon, quotes, a long line, "check with X how this went") is never read out to them.
  if (/^check with\b/i.test(t) || /[:"“”]/.test(t) || t.split(/\s+/).length > 12) return "How have things been for you since last time?";
  const n = name && reEsc(name);
  const both = (n && new RegExp(`^${n} and [\\w' -]+?\\s+(?:to|will)\\s+`, "i").test(t)) || / and /.test(who);
  const them = (n && new RegExp(`^${n}\\s+(?:to|will|is going to)\\s+`, "i").test(t)) || (!!n && who.toLowerCase() === name.toLowerCase());
  t = t.replace(new RegExp(`^(?:${n ? `${n}(?: and [\\w' -]+?)?|` : ""}we|i|you)\\s+(?:to|will|are going to|is going to)\\s+`, "i"), "");
  if (n) t = t.replace(new RegExp(`\\b${n}'s\\b`, "gi"), "your").replace(new RegExp(`\\b${n}\\b`, "gi"), "you");
  const v = lowerFirst(t);
  return both ? `Last time we were going to ${v}. How did that go?` : them ? `Last time you were going to ${v}. How did that go?` : `Last time we agreed to ${v}. How did that go?`;
}

// ---- What's going well: one strengths question in the check-in, their answer kept word for word ----
export const STRENGTHS = ["What's gone well since last time?", "What are you pleased about this week?"];
export const strengthsQ = (hadVisit) => STRENGTHS[hadVisit ? 0 : 1];
export const wellLine = (words) => (String(words ?? "").trim() ? `What's going well: "${String(words).trim()}"` : "");

// ---- How they felt it went: their view, beside the worker's "How they seemed" ----
export const FELT = { good: "Good", ok: "OK", bad: "Not great" };
export const FACE = { good: "🙂", ok: "😐", bad: "🙁" };
export function feltLine(first, felt) {
  const pick = FELT[felt?.pick] ?? "", words = String(felt?.words ?? "").trim();
  if (!pick && !words) return "";
  return `${first} said today felt: ${[pick, words && `"${words}"`].filter(Boolean).join(", ")}`;
}

// ---- Whose idea each next step was. "Agreed together" unless the worker says otherwise. Never a fail. ----
export const IDEAS = { theirs: "Their idea", together: "Agreed together", mine: "My idea" };
export const ideaOf = (x) => (IDEAS[x] ? x : "together");
// On the note and next time's Get ready: "My idea" is the worker's, so it reads as "Jo's idea" to anyone else.
export const ideaLabel = (idea, first, worker = "") => ({ theirs: `${first}'s idea`, together: "Agreed together", mine: `${worker ? `${worker.split(" ")[0]}'s` : "The worker's"} idea` })[ideaOf(idea)];

// ---- Read it back before they sign: the note's key points in plain words, from its sections (no AI) ----
const sectionText = (note, re) => String(note?.sections?.find((s) => re.test(s.heading))?.text ?? "").trim();
const firstSentence = (t, max = 160) => { const s = String(t ?? "").replace(/\s+/g, " ").trim().split(/(?<=[.!?])\s+/)[0] ?? ""; return s.length > max ? `${s.slice(0, max).replace(/\s+\S*$/, "")}…` : s; };
const dayName = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
// lines: [{ label, text }]. input: the write-up's answers (residentDid). steps: the agreed next steps.
export function readBack(note, steps = [], { first = "you", worker = "", input = {} } = {}) {
  const did = firstSentence(sectionText(note, /^what we did/i) || input.summary);
  const own = firstSentence(input.residentDid);
  const came = firstSentence(sectionText(note, /^what came out of it/i) || input.outcome);
  const who = (w) => { const x = String(w ?? "").trim(); return !x ? "" : x.toLowerCase() === first.toLowerCase() ? "you" : x === worker ? "me" : x.replace(new RegExp(`^${reEsc(first)} and `, "i"), "you and "); };
  return [
    did && { label: "What we did", text: did },
    own && { label: "What you did", text: own },
    came && { label: "What came of it", text: came },
    ...steps.filter((x) => x?.text).map((x) => ({ label: "What's next", text: `${firstSentence(x.text, 200)}${who(x.who) ? `. Who: ${who(x.who)}` : ""}${x.due ? `. By: ${dayName(x.due)}` : ""}` })),
  ].filter(Boolean);
}
// Their answer to the read-back. { ok: true } or { change: "…", fixed: bool }. "" when nothing was read back.
export const readBackLine = (first, rb) => (rb?.ok ? `Read back to ${first}: agreed` : rb?.change ? `Read back to ${first}: asked to change: ${rb.change}${rb.fixed ? " (changed before signing)" : ""}` : "");
// A change asked for and not yet made blocks signing: the worker fixes the note first.
export const readBackProblem = (first, rb) => (rb?.change && !rb.fixed ? `${first} asked to change: "${rb.change}". Change the note, then tick that it's done.` : "");
