// The compiled session note (the full note, "Copy for RMS"): its headings in order, taps turned into sentences,
// and the CRM summary cut from the same note so both always carry the same facts. Pure: the server, the demo AI and the tests share it.

import { mattersHead, OTHERS_HEAD } from "./sidebyside.js";

// The 11 parts, in this order. Empty parts are left out, never padded.
export const noteHeadings = (first = "the resident") => ["Need and goal", "About the visit", "What we did together", `What ${first} did themselves`, "What came out of it",
  `What changed for ${first}`, "What's going well", `How ${first} felt it went`, "Safeguarding", "What got in the way", "Next steps"];

const lc = (s) => String(s ?? "").replace(/^./, (c) => c.toLowerCase());
// Added by code, word for word, after the note is written: never asked of the AI, so not in its list of headings.
const added = (first) => [mattersHead(first), OTHERS_HEAD];
const list = (a) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`);
// Taps become plain sentences: "Calm; Tired" → "Alex seemed calm and tired." The tap words are kept, only joined up.
export function tapSentences({ first = "They", presented = [], home = "", seemed = "" } = {}) {
  const p = (Array.isArray(presented) ? presented : String(presented).split(/;\s*/)).map((x) => x.trim()).filter(Boolean);
  return [p.length && `${first} seemed ${list(p.map((x) => (x === "Seemed under the influence" ? "under the influence" : lc(x))))}.`,
    String(home).trim() && `Their room or home: ${lc(String(home).trim().replace(/\.$/, ""))}.`,
    String(seemed).trim() && `${String(seemed).trim().replace(/\.?$/, ".")}`].filter(Boolean).join(" ");
}
// One agreed next step as a sentence: what, who, when, and whose idea.
export const stepSentence = ({ text, who, when, idea }) => `${String(text).trim().replace(/\.$/, "")}: ${who || "[who NOT GIVEN]"} by ${when || "[date NOT GIVEN]"}${idea ? ` (${String(idea).replace(/^Agreed/, "agreed")})` : ""}.`;

// The labelled parts of a compiled note: [{ heading, text }] in the order written.
export function partsOf(note, first) {
  const heads = [...noteHeadings(first), ...added(first)];
  return String(note ?? "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).map((p) => {
    const h = heads.find((x) => p.startsWith(`${x}:`));
    return h ? { heading: h, text: p.slice(h.length + 1).trim() } : { heading: "", text: p };
  });
}
// True when the headings that are there come in the set order.
export function inOrder(note, first) {
  const heads = noteHeadings(first), at = partsOf(note, first).filter((p) => heads.includes(p.heading)).map((p) => heads.indexOf(p.heading));
  return at.length > 0 && at.every((n, i) => i === 0 || n > at[i - 1]);
}
// CRM summary: the same note, shorter. What was done, by whom, what came of it, safeguarding and next steps stay whole;
// every other part keeps its first sentence and every sentence with their quoted words,
// so nothing is in the CRM that is not in the full note.
export function crmFrom(note, first) {
  return partsOf(note, first).filter((p) => p.heading).map(({ heading, text }) => {
    const s = text.match(/\S.*?[.!?]+["”]?(?=\s|$)|\S.*$/gm)?.map((x) => x.trim()).reduce((a, x) => (/\b(?:Dr|Mr|Mrs|Ms|Mx|Prof|St|No|Rd)\.$/.test(a.at(-1) ?? "") ? [...a.slice(0, -1), `${a.at(-1)} ${x}`] : [...a, x]), []) ?? [text]; // "Dr. Smith" is one sentence, not two
    const whole = /^(safeguarding|what (came out of it|we did together|changed\b.*|.+ did themselves|matters to .+)|someone else's view|next steps?)/i.test(heading); // never cut short: "Jo asked. No concerns today." must not become "Jo asked."
    const keep = whole ? s : s.filter((x, i) => i === 0 || /["“]/.test(x));
    return `${heading}: ${keep.join(" ")}`;
  }).join("\n\n");
}
