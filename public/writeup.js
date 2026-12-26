// Write up and sign: one page. Which part of it an old link, a gap or a box belongs to, and what is still needed.
// Pure, so the Node tests can load it. The rules themselves are timeline.js's (sessionLeft, signProblem): nothing new here.
import { sessionLeft } from "./timeline.js";

// The parts, in page order. "check" is the "About the visit" box (times, length, mode, place, risks).
export const PARTS = ["did", "rdid", "how", "say", "seem", "safe", "proof", "next", "check"];
// Older names for the parts (the 9 screens, the checklist's "Add" links, the assistant).
const ALIAS = { q: "say", visit: "check", presented: "seem", result: "how", write: "", note: "sign" };
// Each thing sessionLeft asks for, and the part where it is answered.
const PART_OF = { date: "check", visit: "check", present: "check", risk: "check", goal: "check", time: "check", presented: "seem", home: "seem", safeguarding: "safe", did: "did", didWords: "did", resident: "rdid", residentWords: "rdid", sgWords: "safe", words: "say", next: "next", proof: "proof" };
export const partOf = (key) => PART_OF[key] ?? "check";
// "#/session/id/how" → "how"; "#/session/id/sign" (and old "#/check/id") → "sign"; anything else → "" (the top of the page).
export const partFor = (tab = "") => { const k = ALIAS[tab] ?? tab; return PARTS.includes(k) || k === "sign" ? k : ""; };
// Old links that no longer have a page of their own.
export const redirectFor = (page, id) => (page === "check" && id ? `#/session/${id}/sign` : null);

// The boxes in each part, so what the session screen fills in lands in the right part.
const BOXES = { did: ["sum"], rdid: ["rdid"], how: ["outcome", "ostat", "barriers"], say: ["words"], seem: ["presented", "home", "pnote"], safe: ["sg", "sgnote"], proof: ["proof"], next: [], check: ["sdate", "start", "len", "end", "stype", "how", "loc", "present", "interp", "risk", "goal", "who"] };
export const partOfBox = (id) => (/^q\d+$/.test(id) ? "say" : /^[nwd][0-4]$/.test(id) ? "next" : /^t[am]\d$/.test(id) ? "check" : PARTS.find((p) => BOXES[p].includes(id)) ?? "");

// "What's still needed", top of the page: every required part missing, as a question, each tied to its part.
// soft: asked, but it does not stop the note being written (proof: a photo, or "No proof today" so it counts as talk only).
export function writeUpGaps(input = {}, steps = [], { goalsNeeded = false, noProof = false, now, mode } = {}) {
  const left = sessionLeft(input, steps, { goalsNeeded, now, mode }).map((x) => ({ key: x.key, part: partOf(x.key), ask: x.ask }));
  const proof = String(input.proof ?? "").trim() || (input.proofFiles ?? []).length || noProof;
  return proof ? left : [...left, { key: "proof", part: "proof", ask: 'Take a photo of any proof, or tap "No proof today" (it counts as talk only).', soft: true }];
}

// The parts as the page shows them: in the note's order, in 3 plain groups.
export const GROUPS = [["About the visit", ["check"]], ["What happened", ["did", "rdid", "how", "say", "seem", "safe"]], ["What's next", ["proof", "next"]]];
// The whole-write-up compliance messages (aicore.js draftWarnings), each shown on the part it is about.
const WARN_PART = { "no-outcome": ["how", "Say what came out of it. If nothing did, say so (it counts as talk only)."], "no-next-step": ["next", "Agree a next step, with who does it and by when."], "next-step-gap": ["next", "Say who does each next step and by when."] };
export const warnPart = (rule) => WARN_PART[rule]?.[0] ?? "";
// One status per part, in words: Needed (with what), Check (filled from what you said, not checked yet), Done, or Optional (nothing in it, nothing required).
export function partStatus(part, { gaps = [], warns = [], toCheck = false, filled = false } = {}) {
  let need = gaps.filter((g) => g.part === part && !g.soft).map((g) => g.ask);
  if (!need.length) need = [...new Set(warns.filter((w) => warnPart(w.rule) === part).map((w) => WARN_PART[w.rule][1]))]; // a gap already asks the same thing
  return need.length ? { kind: "needed", label: "Needed", need } : { kind: toCheck ? "check" : filled ? "done" : "optional", label: toCheck ? "Check this" : filled ? "Done" : "Optional", need };
}
// Needed and Check this parts sit open on the page; Done and Optional ones fold into See everything.
export const partInPlace = (kind) => kind === "needed" || kind === "check";
// One line under each part's title: what to write there.
export const partHints = (first = "They") => ({ did: "What you did together today, e.g. 'Rang the drop-in together and booked Thursday 11am'", rdid: `What ${first} did on their own, e.g. '${first} rang the drop-in themselves'`,
  how: "What came of it, e.g. 'Booked in for Thursday 11am', and anything that got in the way", say: `${first}'s answers and words, exactly as said, in quotes`, seem: `How ${first} seemed and their room, e.g. 'Settled; room clean and tidy'`,
  safe: "Any worry for them or anyone else. 'No worries' is an answer too", proof: "A photo of a letter or screenshot, or tap No proof today", next: "1 to 3 steps: what happens, who does it, by when", check: "When, how long, where, who was there, and what you worked on" });
// The exact box for each thing still needed (first empty one wins), so tapping the question lands on it.
const GAP_BOX = { did: ["#sum"], didWords: ["#sum"], resident: ["#rdid"], residentWords: ["#rdid"], sgWords: ["#sgnote"], words: ["#words"], home: ["#home"], present: ["#present"], date: ["#sdate"], visit: ["#start", "#len", "#loc"],
  time: ["#tm0"], timeTotal: ["#tm0"], longVisit: ["#len"], next: ["#n0"], proof: ["#proof"], presented: ['[name="presented"]'], risk: ['[name="risk"]'], goal: ['[name="goal"]'], safeguarding: ['[name="sg"]'] };
export const gapBoxes = (key) => GAP_BOX[key] ?? [];
// A short, tidy one-line preview: list dashes and bullets taken off, lines joined.
export const tidyPreview = (text) => String(text ?? "").split(/\n+/).map((l) => l.replace(/^\s*[-•*]\s+/, "").trim()).filter(Boolean).join("; ").replace(/\s+/g, " ");

// Everything still stopping Sign, listed by the button (the server holds the same rules).
export function signLeft({ rag, problem = "", needSig = false, inked = false, why = "", ok = false, first = "They", mustFix = 0 }) {
  return [rag === "RED" && "Fix the RED items in the list at the top.", !problem && rag !== "RED" && mustFix > 0 && `Fix the ${mustFix} must-fix item${mustFix > 1 ? "s" : ""} in the list at the top.`, problem, needSig && !inked && !String(why).trim() && `${first} signs in the box above, or tap "${first} did not sign" and say why.`, !ok && "Tick to say you have read the note and it is accurate."].filter(Boolean);
}

// ---------- "Write my note": one button runs fill-in, write and check, and stops only when something is really missing ----------
// Most important first: safety, then what the resident said and did, then the visit facts, then the rest.
const FIRST = ["safeguarding", "sgWords", "date", "longVisit", "words", "did", "didWords", "resident", "residentWords", "risk", "visit", "present", "presented", "home", "time", "timeTotal", "goal", "next"];
export const ASK_AT_ONCE = 2;
export const nextQuestions = (gaps = [], n = ASK_AT_ONCE) => gaps.filter((g) => !g.soft).map((g, k) => [g, FIRST.includes(g.key) ? FIRST.indexOf(g.key) : FIRST.length + k])
  .sort((a, b) => a[1] - b[1]).slice(0, n).map(([g]) => g);
// What the button does next. told: the recap already read; toCheck: parts filled from it not yet looked at; left: what is still needed.
export function nextMove({ recap = "", told = "", toCheck = 0, left = [], offline = false } = {}) {
  if (String(recap).trim() && String(recap).trim() !== String(told).trim() && !offline) return { do: "tell" };
  if (toCheck) return { do: "review" };
  const ask = nextQuestions(left);
  if (ask.length) return { do: "ask", ask, more: left.filter((g) => !g.soft).length - ask.length };
  return { do: offline ? "wait" : "write" };
}
// The one main button says what tapping it does next.
export function goLabel(move = {}, written = false) {
  if (move.do === "tell") return "Next: fill the boxes from what you said";
  if (move.do === "review") return "Next: check what I filled in";
  if (move.do === "ask") return `Next: answer what's still needed (${move.ask.length + move.more} left)`;
  if (move.do === "wait") return "Keep it on this phone until there's signal";
  return written ? "Write my note again" : "Write my note";
}
// The numbered path at the top. state: done, now (the one to do) or later.
export function pathSteps({ recap = "", told = "", toCheck = 0, left = 0, written = false } = {}) {
  const r = String(recap).trim(), steps = [
    { n: 1, text: "Tell me about the visit", done: (!!r && r === String(told).trim() && !toCheck) },
    { n: 2, text: left ? `Answer what's still needed (${left} left)` : "Answer what's still needed", done: !left && !toCheck },
    { n: 3, text: "Write my note", done: written },
  ];
  if (!r && !written) steps[0].done = steps[1].done; // no recap: filling the boxes by hand does the same job
  const now = steps.find((s) => !s.done);
  return steps.map((s) => ({ ...s, state: s.done ? "done" : s === now ? "now" : "later" }));
}
// Time on each part, from the length when the worker split nothing: the whole visit on the risk worked on.
export const timeOnFrom = (rows = [], len = 0, risk = "") => (rows.some((t) => +t.mins > 0) || !(+len > 0) ? rows : [{ what: risk || "Support", mins: +len }]);
// The recap said something different from a box that already has an answer: kept as it is, and said, never silently replaced.
export function tellConflicts(told = {}, now = {}, labels = {}) {
  const norm = (x) => String(Array.isArray(x) ? x.join(", ") : x ?? "").trim().toLowerCase().replace(/^[\w'-]+'s room$/, "their room"); // "Resident's room" = "Dee's room"
  return Object.entries(told).filter(([k, v]) => norm(v) && norm(now[k]) && norm(v) !== norm(now[k]) && !norm(now[k]).includes(norm(v)))
    .map(([k, v]) => ({ key: k, said: String(v), kept: String(now[k]), text: `You said "${v}" for ${labels[k] ?? k}, but it already says "${now[k]}". Kept "${now[k]}": change it if that's wrong.` }));
}
// Tap a sentence of the note: where it came from. sources: [{ label, text }] from what the worker gave (noteSources).
const COMMON = new Set("the and was were with their they them how what who for from that this said today our has had have are not but".split(" "));
const WORDS = (t) => new Set((String(t ?? "").toLowerCase().match(/[a-z0-9']{3,}/g) ?? []).filter((w) => !COMMON.has(w)));
export function sentenceSource(sentence, sources = []) {
  const w = WORDS(sentence);
  if (!w.size) return null;
  const best = sources.map((s) => { const x = WORDS(s.text); return { ...s, hit: [...w].filter((y) => x.has(y)).length / w.size }; }).sort((a, b) => b.hit - a.hit)[0];
  return best && best.hit >= 0.3 ? best : null;
}
export const noteSources = (i = {}, first = "They") => [
  ...(i.answers ?? []).filter((a) => a?.a).map((a) => ({ label: `${first}'s answer to "${a.q}"`, text: a.a })),
  { label: i.wordsKind === "own" ? `What ${first} said (your words)` : `${first}'s words`, text: i.words }, { label: "Translation", text: i.wordsTranslation }, { label: "What you did (your words)", text: i.summary }, { label: `What ${first} did themselves (your words)`, text: i.residentDid },
  { label: "What came out of it (your words)", text: i.outcome }, { label: "Your recap", text: i.tell }, { label: "Your taps on the session screen", text: (i.stepResults ?? []).join(". ") },
  { label: "Your taps: how they seemed and their home", text: [...(i.presented ?? []), i.home, i.presentedNote].filter(Boolean).join(". ") },
  { label: `${first}'s tap: how today felt`, text: i.felt?.pick || i.felt?.words ? `felt ${i.felt.pick ?? ""} ${i.felt.words ?? ""}` : "" },
  { label: "The risk assessment and support plan on file", text: [...(i.risks ?? []), ...(i.goals ?? []), "risk score"].join(". ") },
  { label: "The session clock and visit details", text: [i.date, i.start, i.duration, i.location, i.present, i.how, ...(i.risks ?? [])].filter(Boolean).join(" ") },
  { label: "Safeguarding check", text: [i.safeguarding === "none" ? "No safeguarding concerns today" : "", i.safeguardingNote].join(" ") },
  { label: "Next steps you agreed", text: (i.nextSteps ?? []).map((x) => `${x.text} ${x.who} ${x.due}`).join(". ") },
  { label: "What got in the way (your words)", text: [i.barriers, i.notDone].filter(Boolean).join(". ") },
].filter((s) => String(s.text ?? "").trim());
