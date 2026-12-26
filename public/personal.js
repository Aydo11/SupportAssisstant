// Session material made to fit the person, from facts on their file only (needs assessment, support plan, preferences,
// their open next step). Each fact is copied, with where it came from, and listed on the sheet's "About this sheet" line.
// Nothing is guessed: no fact, no change. Contacts never come from here (only the Services directory, material.js).
// Pure: shared by the server, the page and the tests.
import { cleanText, FLAG_RULES } from "./guide.js";

const sentences = (t) => String(t ?? "").split(/(?<=[.!?;])\s+|\s*\n\s*/).map((s) => s.trim()).filter(Boolean);
const words = (s) => s.split(/\s+/).filter(Boolean).length;
// Hobbies and pastimes the file may name. Only these words are copied ("play football again" gives "football").
const INTERESTS = ["football", "walking", "running", "the gym", "swimming", "cycling", "boxing", "music", "singing", "cooking", "baking", "art", "drawing", "painting", "gaming", "fishing", "gardening", "photography", "dancing", "films"];
const LANG = /[Ff]irst language (?:is )?([A-Z][a-z]+)|([A-Z][a-z]+) is (?:their|his|her) first language|[Ii]nterpreter(?:: | \()([A-Z][a-z]+)|\ban? ([A-Z][a-z]+) interpreter\b/;
const WANTS_INTERPRETER = /\b(?:wants?|needs?|asked for|uses?) an interpreter\b|\binterpreter (?:for|at|needed|please)\b/i;
const NO_INTERPRETER = /\b(?:doesn.?t|does not|no|not) (?:want|need)s? an interpreter\b|\bno interpreter\b/i;
const WRITTEN = /written down|in writing|large print|big print/i;
const GOAL = /in (?:his|her|their|my) (?:own )?words:?\s*[“"]([^”"]{3,160})[”"]/i;
const ukDay = (iso) => (/^\d{4}-\d{2}-\d{2}$/.test(iso ?? "") ? new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : "");

// r: the resident (documents, preferences). step: their real open next step { text, due, from } or null.
export function sheetFacts(r = {}, step = null) {
  const docs = r.documents ?? {}, src = [["needs assessment", docs.needs], ["support plan", docs.plan], ["preferences", r.preferences]];
  const find = (re) => { for (const [source, t] of src) { const s = sentences(t).find((x) => re.test(x)); if (s) return { s, source }; } return null; };
  const out = { language: "", interpreter: false, easyRead: false, bigPrint: false, goal: "", step: null, interests: [], used: [] };
  const lang = find(LANG), m = lang?.s.match(LANG), l = m && (m[1] || m[2] || m[3] || m[4]);
  if (l && !/^english$/i.test(l)) {
    out.language = l;
    const want = find(WANTS_INTERPRETER);
    out.interpreter = !!want && !find(NO_INTERPRETER);
    out.used.push(`first language ${l}${out.interpreter ? ", wants an interpreter" : ""} (${lang.source})`);
  }
  const lit = find(FLAG_RULES.literacy);
  if (lit) { out.easyRead = true; out.used.push(`"${lit.s.replace(/\.$/, "")}", so short sentences (${lit.source})`); }
  const wr = find(WRITTEN);
  if (wr) { out.bigPrint = true; out.used.push(`"${wr.s.replace(/\.$/, "")}", so big print (${wr.source})`); }
  for (const [source, t] of src) { const g = String(t ?? "").match(GOAL); if (g) { out.goal = cleanText(g[1], [], 160).text; out.used.push(`their goal in their own words (${source})`); break; } }
  if (step?.text) {
    out.step = { text: cleanText(step.text, [], 200).text, due: step.due ?? "" };
    out.used.push(`their next step${step.due ? " and date" : ""} (note of ${ukDay(step.from) || "the last visit"})`);
  }
  const all = src.map(([, t]) => String(t ?? "")).join("\n").toLowerCase();
  out.interests = INTERESTS.filter((w) => new RegExp(`\\b${w}\\b`).test(all));
  if (out.interests.length) out.used.push(`what they enjoy: ${out.interests.join(", ")}`);
  return out;
}

// "Arabic interpreter" when their file says they want one, to show wherever a visit starts. "" otherwise.
export const interpreterLine = (r) => { const f = sheetFacts(r); return f.interpreter ? `${f.language} interpreter` : ""; };

// Short sentences for someone who reads English a little: each part keeps its first sentences, up to about 15 words each.
const shortText = (t, n) => { const s = sentences(t); const keep = s.filter((x) => words(x) <= 15).slice(0, n); return (keep.length ? keep : s.slice(0, 1)).join(" "); };
const PERSONAL = new Set(["coping", "goodBad", "tryThings", "goalsCard", "general", "course", "cv", "interview"]); // sheets where what they enjoy fits
const line = (heading, items, values) => ({ type: "lines", heading, items, values });

// One sheet made to fit. main: the first sheet of the visit, which also carries their goal and next step.
export function personalise(m, f, main = false) {
  if (!f) return m;
  const out = structuredClone(m), add = [];
  if (main && f.goal && !out.blocks.some((b) => b.values?.includes(`"${f.goal}"`))) add.push(line("My goal, in my words", [""], [`"${f.goal}"`]));
  if (main && f.step) add.push(line("My next step", ["What:", "By when:"], [f.step.text, ukDay(f.step.due)]));
  if (f.interests.length && PERSONAL.has(out.kind)) add.push(line("Things I enjoy", [""], [f.interests.join(", ")]));
  out.blocks = [...out.blocks, ...add]; // after the template's own parts, so their order (and what was filled in) stays
  if (f.easyRead) {
    out.intro = shortText(out.intro, 2);
    out.blocks = out.blocks.map((b) => (b.type === "means" ? { ...b, text: shortText(b.text, 2) } : b));
  }
  // Plain English, plus one short line of the key point in their language, only when the file says they want an interpreter.
  const tr = out.translation;
  out.translation = f.interpreter && tr?.intro ? { language: tr.language, title: "", intro: tr.intro, blocks: [], machine: true } : null;
  out.bigPrint = f.bigPrint;
  out.about = f.used.length ? `About this sheet: made for this person from their file: ${f.used.join("; ")}. Contacts only from the Services directory.`
    : "About this sheet: the standard sheet. Nothing on their file changed it. Contacts only from the Services directory.";
  return out;
}

// How to use each sheet: a short line for the worker to say, what the resident can try, an easier way if it is too much,
// and a sign you can see that it helped. From code, the same for everyone; nothing here is recorded when a sheet is opened.
const HOWTO = {
  oneLetter: ["Open one letter and find who it is from and what it wants", "You open it and read the first line out; they say which pile it goes in", "They find the date or deadline on the letter themselves"],
  budget: ["Write one money-in line and one money-out line", "Just list the money coming in today", "They say one figure without looking it up with you"],
  bills: ["Tick which bill to pay first", "Point to the one bill that worries them most", "They name the first bill to pay"],
  gpReg: ["Find one GP surgery near home together", "You find it; they choose which one", "They know the surgery name and how to register"],
  gpAppt: ["Write one thing to tell the GP", "They say it, you write it", "They can say what they want to ask the GP"],
  meds: ["Fill in one medicine and when it is taken", "Start with one day only", "They tick a day themselves"],
  coping: ["Write one thing that helps", "Pick one from a few you read out", "They name one thing that helps without a prompt"],
  goodBad: ["Fill in today's line", "Just good, OK or bad for today", "They fill in a day on their own"],
  course: ["Look at one course together", "Write down only the subject they like", "They say one course they want to find out about"],
  cv: ["Fill in About me", "They tell you one thing they are good at", "They say one thing they are good at"],
  interview: ["Practise one answer out loud", "Read one answer from the card", "They answer one question in their own words"],
  letter: ["Fill in who it is to and what it is about", "They say it, you write it", "They say what they are asking for"],
  letterMeans: ["Find who sent it and the date on it", "Just find the deadline together", "They find the deadline themselves"],
  firstAppt: ["Write the appointment date and place", "Read the What happens part together", "They know when and where it is"],
  goalsCard: ["Write one small step for this week", "They say it, you write it", "They say their step in their own words"],
  safetyPlan: ["Write one safe place", "Talk it through and write nothing today", "They can name one person to call"],
  tryThings: ["Tick one thing to try", "Point to one idea", "They pick one thing without being asked twice"],
  contactPlan: ["Write one person and how to keep in touch", "Just name one person who matters to them", "They choose one contact step themselves"],
  onlineSafe: ["Do one task on their phone, with them pressing the buttons", "Look at one text together: scam or not?", "They spot a sign of a scam on their own"],
  homeRota: ["Fill in one job for one day", "Pick one job they already do", "They fill in a day on their own"],
  journeyPlan: ["Fill in where from and where to", "Just find the bus number together", "They say the time to leave without looking"],
  readBill: ["Find who the bill is from and how much", "Just find the pay-by date", "They find the amount and date themselves"],
  enrol: ["Tick what they already have for enrolment", "Look at one thing to bring", "They say what to bring on the day"],
  review: ["Write their view of one area, in their words", "Start with the area going best", "They say what changed in their own words"],
  appt: ["Fill in the appointment details from the letter", "Just write one question to ask", "They ask their own question at the appointment"],
  general: ["Write one next step", "They say it, you write it", "They say what happens next in their own words"],
};
export function howTo(kind) {
  const [tryIt, easier, sign] = HOWTO[kind] ?? HOWTO.general;
  return { say: "Shall we look at this together? You do what you can, I'll help if you want. We can stop any time.", try: tryIt, easier, sign };
}

// Today's one activity: the first sheet not used before (a filled-in copy saved to their Proofs), with its easier way.
// Only a saved filled-in copy counts as used: opening or showing a sheet is never recorded.
export function pickActivity(material = [], proofs = []) {
  const used = (m) => proofs.some((p) => String(p.name ?? "").includes(`${m.name} filled in`));
  const m = material.find((x) => !used(x)) ?? material[0];
  return m ? { id: m.id, name: m.name, fresh: !used(m), easier: m.howTo?.easier ?? howTo(m.kind).easier } : null;
}
