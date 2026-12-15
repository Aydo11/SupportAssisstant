// One glossary for the words staff meet: each term's plain label and a one-line explanation.
// Plain words go first on screen, the code in brackets where staff need it: "Risk assessment (SD-9)".
// explain() makes the small "?" button that shows the explanation; one click handler below opens and closes it.
import { DEFAULT_SETS } from "./formtypes.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const FORM_WHY = {
  needs: "What the resident needs help with, written when they move in.",
  risk: "Each risk is scored 1 to 10. A risk scored 5 or more needs its own plan.",
  plan: "The resident's goals, in their words, and how you will help.",
  review: "A check every 3 months from move-in: what changed, and what is next.",
  note: "The record of one support session.",
  licence: "The agreement to live in the home, and the house rules.",
  hb: "The Housing Benefit claim that pays the rent.",
  proof: "A paper or form kept as proof.",
};
// The provider form codes, from the built-in form sets: "SD-9" → "Risk assessment (SD-9)".
const FORMS = Object.fromEntries(Object.values(DEFAULT_SETS).flatMap((s) => s.forms.map((f) => [f.code, { label: `${f.title} (${f.code})`, explain: `${s.name} form. ${FORM_WHY[f.type]}` }])));

export const WORDS = {
  ...FORMS,
  "WR forms": { label: "Windrush forms (WR)", explain: "Windrush names its forms WR-1, WR-2 and so on. The app shows the plain name first, with the code after it." },
  RAG: { label: "Rating", explain: "A score shown as a colour and a word: GREEN is good, AMBER could be better, RED must be fixed." },
  GREEN: { label: "Good (GREEN)", explain: "Good. A note scored 15 to 20 out of 20. Nothing to fix." },
  AMBER: { label: "Could be better (AMBER)", explain: "Could be better. A note scored 10 to 14 out of 20. Worth a small fix." },
  RED: { label: "Must be fixed (RED)", explain: "Must be fixed. A note scored 0 to 9 out of 20, or a rule was broken." },
  RMS: { label: "Records system (RMS)", explain: "The organisation's main records system. Pathway writes a copy of each note for you to paste into it." },
  BCC: { label: "Birmingham City Council (BCC)", explain: "The council that pays for supported housing. They set deadlines and ask for records." },
  "BCC deadline": { label: "Council deadline (BCC)", explain: "The date Birmingham City Council wants this resident's records by." },
  CRM: { label: "Records system (CRM)", explain: "Another name for the records system (RMS) the notes are copied into. CRM and RMS mean the same place. Your manager tells you if copying is your job." },
  HB: { label: "Housing Benefit (HB)", explain: "Money from the council that pays the rent. Each resident needs a claim on file." },
  DPIA: { label: "Data protection check (DPIA)", explain: "A check that real personal details are kept safe. Until it is signed off, use made-up residents only." },
  "talk only": { label: "Talk only", explain: "A session with no proof on file (no letter, screenshot or form). It still counts, but it is weaker proof." },
  present: { label: "How they seemed", explain: "How the resident looked and acted today: their mood, health and how they got on." },
  battery: { label: "Energy bar", explain: "Five bars that show how well the risk is going: more bars is better." },
  trails: { label: "Paths", explain: "The lines on the roadmap that join each week's step to the risk it works on." },
  "check-ins": { label: "Quick check-ins", explain: "One short question about another risk, asked in a session so nothing urgent is missed." },
  "late entry": { label: "Late entry", explain: "A note written more than 48 hours after the visit. It says why it is late and is never changed after." },
  Elaborate: { label: "Write it out fully", explain: "The AI turns your short words into full sentences. It only uses what you typed, and may ask you a short question to add detail. You still check every word." },
  "AI-assisted": { label: "Written with AI help", explain: "You told the AI what happened and it helped put it in sentences. It only used what you gave it. You checked every line and you signed it, so the note is yours." },
  "Note check": { label: "Note check", explain: "Pathway scores the note out of 20 before you sign: is the risk followed up, is it about the person, what was done, what changed, and is it honest. GREEN is good, AMBER could be better, RED must be fixed." },
  "Copy for RMS": { label: "Copy for RMS", explain: "The note split into the boxes the records system (RMS) has, ready to paste." },
  "outcome-based": { label: "Says what changed", explain: "Writing what came out of the session (a form sent, a bill paid), not just what you talked about." },
  "key worker": { label: "Key worker", explain: "The support worker who looks after this resident most of the time." },
  "managing agent": { label: "Managing agent", explain: "The company that runs the homes day to day for the housing association." },
  "welfare check": { label: "Welfare check", explain: "A short check that the resident is safe and well. Three are expected each week." },
  "session note": { label: "Session note", explain: "The record of one support session, written from your answers and signed by you." },
  "notes waiting to be signed": { label: "Notes waiting to be signed", explain: "Sessions that were started but not yet written up and signed. Sign within 48 hours, or write a late entry." },
  // The words the session screens already explain (term() in app.js).
  risk: { label: "Risk assessment", explain: "Each risk is scored 1 to 10 (scores on other scales are converted, and the form's own score is kept). A risk scored 5 or more needs its own plan." },
  plan: { label: "Support plan", explain: "The support plan: the resident's goals, in their words." },
  "Talk only": { label: "Talk only", explain: "A session with no proof on file (no letter, screenshot or form). It still counts, but it is weaker evidence." },
  Safeguarding: { label: "Safeguarding", explain: "Any risk of harm, abuse or neglect to the resident or someone else. Follow your safeguarding procedure and tell your manager or on-call." },
};

// The plain label for a term or form code: say("SD-9") → "Risk assessment (SD-9)". Unknown words come back as they are.
export const say = (key) => WORDS[key]?.label ?? key;

// The "?" button. With a label it reads as a dotted link ("What is RMS?"); without, a small round "?" that names the term for screen readers.
export const explain = (key, label = "") => `<button type="button" class="term${label ? "" : " q"}" aria-expanded="false" data-term="${esc(key)}"${label ? "" : ` aria-label="What does ${esc(say(key))} mean?"`}>${esc(label)}<span aria-hidden="true">?</span></button><span class="term-tip" role="note" hidden>${esc(WORDS[key]?.explain ?? "")}</span>`;

// Tap or press Enter to open; tap again or press Escape to close.
if (typeof document !== "undefined") {
  const close = (b) => { b.nextElementSibling.hidden = true; b.setAttribute("aria-expanded", "false"); };
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-term]");
    if (!b) return;
    const tip = b.nextElementSibling;
    tip.hidden = !tip.hidden;
    b.setAttribute("aria-expanded", String(!tip.hidden));
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const b = document.activeElement?.closest?.('[data-term][aria-expanded="true"]');
    if (b) { e.stopPropagation(); close(b); }
  }, true);
}
