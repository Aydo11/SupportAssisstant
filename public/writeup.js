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
export const partOfBox = (id) => (/^q\d+$/.test(id) ? "say" : /^[nwd][0-2]$/.test(id) ? "next" : /^t[am]\d$/.test(id) ? "check" : PARTS.find((p) => BOXES[p].includes(id)) ?? "");

// "What's still needed", top of the page: every required part missing, as a question, each tied to its part.
// soft: asked, but it does not stop the note being written (proof: a photo, or "No proof today" so it counts as talk only).
export function writeUpGaps(input = {}, steps = [], { goalsNeeded = false, noProof = false, now } = {}) {
  const left = sessionLeft(input, steps, { goalsNeeded, now }).map((x) => ({ key: x.key, part: partOf(x.key), ask: x.ask }));
  const proof = String(input.proof ?? "").trim() || (input.proofFiles ?? []).length || noProof;
  return proof ? left : [...left, { key: "proof", part: "proof", ask: 'Take a photo of any proof, or tap "No proof today" (it counts as talk only).', soft: true }];
}

// The parts as the page shows them: in the note's order, in 3 plain groups.
export const GROUPS = [["The visit", ["check"]], ["What happened", ["did", "rdid", "how", "say", "seem", "safe"]], ["Before you finish", ["proof", "next"]]];
// The whole-write-up compliance messages (aicore.js draftWarnings), each shown on the part it is about.
const WARN_PART = { "no-outcome": ["how", "Say what came out of it. If nothing did, say so (it counts as talk only)."], "no-next-step": ["next", "Agree a next step, with who does it and by when."], "next-step-gap": ["next", "Say who does each next step and by when."] };
export const warnPart = (rule) => WARN_PART[rule]?.[0] ?? "";
// One status per part, in words: Needed (with what), Check (filled from what you said, not checked yet), Done, or Optional (nothing in it, nothing required).
export function partStatus(part, { gaps = [], warns = [], toCheck = false, filled = false } = {}) {
  let need = gaps.filter((g) => g.part === part && !g.soft).map((g) => g.ask);
  if (!need.length) need = [...new Set(warns.filter((w) => warnPart(w.rule) === part).map((w) => WARN_PART[w.rule][1]))]; // a gap already asks the same thing
  return need.length ? { kind: "needed", label: "Needed", need } : { kind: toCheck ? "check" : filled ? "done" : "optional", label: toCheck ? "Check" : filled ? "Done" : "Optional", need };
}
// A short, tidy one-line preview: list dashes and bullets taken off, lines joined.
export const tidyPreview = (text) => String(text ?? "").split(/\n+/).map((l) => l.replace(/^\s*[-•*]\s+/, "").trim()).filter(Boolean).join("; ").replace(/\s+/g, " ");

// Everything still stopping Sign, listed by the button (the server holds the same rules).
export function signLeft({ rag, problem = "", needSig = false, inked = false, why = "", ok = false, first = "They" }) {
  return [rag === "RED" && "Fix the RED items in the list at the top.", problem, needSig && !inked && !String(why).trim() && `${first} signs in the box above, or tap "${first} did not sign" and say why.`, !ok && "Tick to say you have read the note and it is accurate."].filter(Boolean);
}
