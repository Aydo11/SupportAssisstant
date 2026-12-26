// AI-first helpers that are plain code: pattern flags, quote and fact guards, role scope, search filters, the weekly digest.
// Shared by the browser and the server, and tested with node --test. Pure functions only.
import { sessions, alerts, contactLate, openItems, readyQuestions, shortDate } from "./timeline.js";
import { writingMistakes, VAGUE_VERBS } from "./wording.js";

const DAY = 864e5;
const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
const norm = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const initials = (n) => String(n).split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase();

// ---------- Pattern flags ----------
export const FLAG_TYPES = { safeguarding: "Safeguarding", wellbeing: "Wellbeing check", accuracy: "Doesn't match", compliance: "Record rule", tip: "Tip" };
// How people really say it, with or without the apostrophe (dictation and quick typing drop it).
const END = String.raw`(?= any ?more| no more| like this|\s*(?:[.!?,;"”\n]|$))`, LIVING = "(?:being (?:here|alive|around)|living|life|going on|carrying on)", SELVES = "(?:my|him|her|them)sel(?:f|ves)", PILLS = "(?:tablets|pills|meds|medication|painkillers|paracetamol)";
// The same wish in other plain words: "I don't see the point in being here", "I can't go on". Not "no point in budgeting", not "I can't go on the bus".
const NO_POINT = new RegExp(`(?:do not|don['’]?t|doesn['’]?t|didn['’]?t|cannot|can['’]?t|not) see (?:the|any|a) point(?: (?:in|of|to) ${LIVING}| any ?more)|(?:no|what['’]?s the|what is the) point(?: (?:in|of|to) ${LIVING}| any ?more)|(?:can ?not|can['’]?t) (?:go|carry) on${END}|(?:can ?not|can['’]?t) (?:do|take) (?:this|it) any ?more|(?:life|living)(?: is|['’]s)? ?(?:not|isn['’]?t|ain['’]?t) worth (?:it|living)|not worth living|enough of (?:(?:my|his|her|their) )?(?:life|living)(?! (?:in|with|at|here))|want(?:s|ed)? to (?:just )?disappear|(?:sleep|bed) and (?:not|never) wak(?:e|ing) up${END}|kill(?:s|ing)? ${SELVES}(?! (?:laughing|trying|at the gym))|(?:tak(?:e|ing) (?:my|his|her|their)|end(?:ing)? (?:my|his|her|their) own) (?:own )?life|top(?:ping)? ${SELVES}|hang(?:ing)? ${SELVES}|(?:think(?:s|ing)?|thought)s? (?:about|of) (?:jumping|hanging|drowning)|(?:been|started) cutting(?= again|\\s*(?:[.!?,;"”\\n]|$))`);
const TOO_MANY = new RegExp(`t(?:ook|aken) (?:too many|(?:some |a few |loads of )?extra|(?:loads|a load|a bunch|a handful) of) ${PILLS}`);
const WANTS_TO_DIE = /end(?:ing)? (?:it all|(?:my|his|her|their) (?:own )?life(?! (?:story|insurance)))|(?:do not|don['’]?t|doesn['’]?t|didn['’]?t) want to (?:be alive|wake up|(?:be here|live)(?= any ?more| no more|\s*(?:[.!?,;"”\n]|$)))|want(?:s|ed)? to die(?! (?:my|his|her|their|the|it)\b)|wish(?:es|ed)? (?:I|he|she|they) (?:(?:was|were) (?:dead|never born)|(?:wasn['’]?t|weren['’]?t) (?:here|alive))|better off (?:dead|without me)|nothing to live for|no (?:reason to live|point (?:in )?living)|giv(?:e|en|ing) up on life|cutting (?:my|him|her|them)sel(?:f|ves)/;
// Who might be doing it. HESHE is kept apart: "he took his card" is his own card.
const PERSON = "some ?(?:one|body)|partner|boyfriend|girlfriend|husband|wife|ex|mum|mom|mother|dad|father|parents?|brother|sister|son|daughter|cousin|nephew|niece|uncle|aunt(?:ie|y)?|carer|friends?|mates?|neighbours?|housemates?|flatmates?|dealers?|people", HESHE = "he|she|they";
const BEEN = "(?:['’]?s|['’]re| is| are| was| were| keeps?| has| have| had| been| always| just)*", ME = "(?:me|him|her|them)", MY = "(?:my|his|her|their)", HOMEW = "(?:flat|room|place|home|house)", CASH = "(?:money|cash|benefits?|bank card|card|pin|phone)(?! (?:back|details|number|to the shop))";
// A person hurting them, in the plainest words. Not a sore knee, not "she hurt her back", not "he beat me at pool".
const HURT = new RegExp(`(?:${PERSON}|${HESHE})${BEEN} hurt(?:s|ing)? ${ME}(?! (?:feelings|back|knee|leg|arm|foot|hand|head|shoulder|ankle|hip|neck|wrist|finger|toe)\\b)|(?:some ?(?:one|body)|he|she|they|partner|ex)\\b[^.!?]{0,60} (?:and|or) hurting ${ME}|(?:punch|strangl|chok)(?:ed|es|ing) ${ME}|slap(?:s|ped|ping)? ${ME}|kick(?:ed|s|ing) (?:me|her|him)(?! out)|hit(?:s|ting) ${ME}|beat(?:s|ing|en)? (?:${ME} up|(?:me|him|them)(?! (?:at|to|in|on|by)\\b))|push(?:ed|es|ing) ${ME} (?:down|into|over|against)|pushes me around|(?:${PERSON}|${HESHE})(?:['’]?d|['’]?ll| would| will| (?:is|was) going to|['’]s going to) kill ${ME}|won['’]?t let ${ME} (?:out|leave|go out|see (?:my|his|her|their)|have (?:my|his|her|their))|rap(?:ed|ing) ${ME}|(?:was|been|got) raped|(?:made|makes|making|forced|forces|forcing) ${ME} (?:to )?have sex|forced (?:himself|herself|themselves) on|(?:frightened|terrified|afraid) of (?:him|her|them|(?:my|his|her|their) (?:${PERSON}))\\b`);
// Someone taking their money. "He took his card to the shop" and "I lent him a tenner" are not (a lent tenner is a Worth asking sign).
const TAKEN = new RegExp(`(?:steal(?:s|ing)?|stole|stolen|robb(?:ed|ing)|nick(?:ed|ing)) (?:from )?(?:${ME}|${MY} ${CASH})|(?:was|were|been|got|getting) (?:robbed|mugged)|(?:money|cash|card|phone|purse|wallet|bag)(?: was| were| got| has been| had been| been) (?:stolen|nicked|robbed)|(?:${PERSON})${BEEN} (?:tak(?:es?|ing|en)|took) (?:all )?(?:of )?${MY} ${CASH}|(?:${HESHE})${BEEN} (?:tak(?:es?|ing|en)|took) (?:all )?(?:of )?my ${CASH}|(?:tak(?:es?|ing|en)|took) (?:\\w+ )?(?:money|cash|card|phone) (?:off|from) ${ME}`);
// Someone using their home (cuckooing). Not "he is anxious and won't leave his room", not "I can't get them out of the packet".
export const HOME_TAKEN = new RegExp(`taken over (?:my|his|her|their|the) ${HOMEW}|(?:took|takes|taking) over ${MY} ${HOMEW}|(?:can['’]?t|cannot) (?:get|make) ${ME} (?:to leave|leave|out(?! of (?!(?:my|his|her|their|the) ${HOMEW})))|(?:(?:${HESHE})${BEEN} won['’]?t leave my|(?:${PERSON}|visitors?)${BEEN} won['’]?t leave (?:my|his|her|their)) ${HOMEW}|(?:dealing|selling) (?:from|in) (?:my|his|her|their|the) ${HOMEW}`);
const SAFE = new RegExp(String.raw`\b(${WANTS_TO_DIE.source}|${NO_POINT.source}|${HURT.source}|${TAKEN.source}|${HOME_TAKEN.source}|cut(?:s|ting)? (?:my|him|her|them)sel(?:f|ves)(?! (?:shaving|cooking|chopping|on|a|some|off|while|when|by|with the)\b)|${TOO_MANY.source}|self[- ]harm\w*|suicid\w*|overdos\w*|abus(?:e|ed|ive|ing)|assault\w*|hit (?:me|her|him)|threat(?:en\w*|s)?|exploit\w*|county lines|cuckoo\w*|knife|knives|weapons?|domestic violence|unsafe|scared|hurt(?:ing)? ${SELVES}|voices (?:are |were |keep |that )?tell(?:ing)? (?:me|him|her|them)|(?:do not|don['’]?t|doesn['’]?t|didn['’]?t|never) feel safe|missing from home)\b`, "gi");
// Which risk area a safeguarding word points to (riskedit.js suggests it as a possible risk; never a score).
const SELF = new RegExp(`self[- ]harm|suicid|overdos|${TOO_MANY.source}|(?:my|him|her|them)sel(?:f|ves)$|${WANTS_TO_DIE.source}|${NO_POINT.source}`, "i");
// Everyday words for signs that Safeguarding Adults Reviews found were seen but not named (docs/safeguarding-learning.md).
// Each asks the worker one question; never a score, never a manager alert (the worker decides).
const SIGNS = [
  [/\b(hopeless|(?:a|feel like a|such a) burden|no reason to get up|(?:can ?not|can['’]?t) cope|(?:giv(?:e|en|ing)|gave) (?:away (?:my|his|her|their) (?:things|stuff|belongings)|(?:my|his|her|their) (?:things|stuff|belongings) away)|goodbye (?:note|letter)s?|do(?:ing)? something (?:stupid|silly)|hear(?:s|ing)? voices)\b/gi,
    "are they having any thoughts of hurting themselves, or of not wanting to be here? Ask it straight: asking does not put the idea in their head.", "Mental health"],
  [/\b(crash(?:es|ed|ing)? (?:here|at (?:his|her|their|my) (?:place|room|flat))|(?:stay|sleep)(?:s|ed|ing)? over|new (?:friends?|mates?)|people (?:coming and going|staying)|came and went|coming and going)\b/gi,
    "who is staying or visiting, and do they want them there? Could this be cuckooing or exploitation?", "Safeguarding, abuse and exploitation"],
  [/\b(lent|lend(?:s|ing)?|borrow(?:ed|s|ing)?|gave (?:him|her|them) (?:money|cash)|back ?payment|money (?:went|goes|has gone|was) missing|owes? (?:him|her|them|someone))\b/gi,
    "where did the money go, and was it their choice? Money being taken is financial abuse.", "Money and debt"],
  [/\b(evict\w*|notice to quit|section (?:21|8)|notice (?:was |has been )?(?:served|given)|discharged|released from (?:prison|custody|hospital)|leaving (?:prison|hospital)|due out of (?:prison|hospital))\b/gi,
    "a move is coming. Who else needs to know, and what is the plan for the first three days?", "Housing and tenancy"],
  [/\b(refus(?:ed|es|ing)|declined|said no|didn'?t want|did not want)\b/gi,
    "why, in their words? Could they explain the risk, and could they really do what they said instead?"],
  [/\b(lifestyle choice|(?:chose|chooses|choice) to (?:drink|use))\b/gi,
    "what does the drinking or drug use mean for their health, safety and daily life? It is a need, not a 'lifestyle choice'."],
  [/\b(not eating|(?:hasn'?t|has not) eaten|out[- ]of[- ]date food|no food in|mouldy food|stopped (?:taking )?(?:his |her |their )?(?:meds|medication|medicines?)|not washing|hoard\w*|room (?:is )?(?:very )?(?:untidy|a mess|dirty|filthy))\b/gi,
    "could this be self-neglect? Compare with last time. It can be a safeguarding concern, not only a cleaning job.", "Independent living skills"],
  [/\b(missed (?:(?:his|her|their|my|a|some) )?(?:meds|medication|medicines?|tablets|pills|doses?|injection)|forg(?:o|e)t(?:s|ting)? (?:to take )?(?:(?:his|her|their|my) )?(?:meds|medication|medicines?|tablets|pills))\b/gi,
    "how often is medicine missed, and what gets in the way? Does the GP or pharmacy know?", "Physical health"],
  [/\b(missed (?:the |his |her |their )?(?:last )?(?:\w+ )?(?:visits?|appointments?|sessions?)|no answer at the door|(?:did not|didn'?t) answer|not seen (?:for|since))\b/gi,
    "when were they last seen in person, and what is the plan to reach them? Unwilling or unable?"],
  [/\b(a ?& ?e|a and e|police (?:were |was )?called|arrested|ambulance)\b/gi,
    "has this happened before? Look at the file for a pattern of incidents since the last visit."],
];
// Talk-only words: the note wording check's vague verbs (wording.js) plus catch-up phrases.
const VAGUE = new RegExp(`\\b(${[...VAGUE_VERBS.map((v) => v.replace(/ /g, "\\s+")), "general catch[- ]?up", "catch[- ]?up"].join("|")})\\b`, "gi");
// Note wording check mistakes as tips; jargon and spelling carry the word to use instead (shown struck through → plain word).
const WORDING_REASON = {
  jargon: (m) => (m.use.startsWith("(") ? `Jargon: ${m.use.slice(1, -1)}.` : `Jargon: use "${m.use}" instead.`),
  spelling: (m) => `Spelling or wrong word: use "${m.use}".`, judging: () => "A label, not a fact: say what they said or did.",
  space: () => "Missing space after the full stop.", long: (m) => `${m.words} words in one sentence: split it into 2 or 3 short ones.`,
};
const DONE = /\b(registered|paid|applied|booked|sent|submitted|signed up|referred)\b/gi;
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DATES = /\b(\d{4}-\d{2}-\d{2})\b|\b(\d{1,2}) (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?: (\d{4}))?\b/gi;
// A future date is fine when the sentence plans ahead ("Next step: Thu 17 Dec").
const PLANNED = /next|due|\bby\b|booked|appointment|\bwill\b|plan|review|\bon\b.*\bat\b/i;
const sentenceAt = (text, i) => { const s = text.lastIndexOf(".", i - 1) + 1, e = text.indexOf(".", i); return text.slice(s, e < 0 ? undefined : e); };

// ctx: { today, others: [names], staff: [names never read as another resident], risks: [{ name, score }], hasProof, previous: [{ date, text }], whole }
// Returns [{ type, rule, start, end, match, reason }]; start -1 means the flag is about the whole note.
export function patternFlags(text, ctx = {}) {
  text = String(text ?? "");
  const out = [], today = ctx.today ?? new Date().toISOString().slice(0, 10);
  const add = (type, rule, m, reason) => out.push({ type, rule, start: m.index, end: m.index + m[0].length, match: m[0], reason });
  for (const m of text.matchAll(SAFE)) { add("safeguarding", "safeguarding-word", m, `May be a safeguarding concern: tell your manager today and record who you told.`); out.at(-1).area = SELF.test(m[0]) ? "Self-harm and suicide" : "Safeguarding, abuse and exploitation"; }
  for (const [re, q, area] of SIGNS) for (const m of text.matchAll(re)) { add("tip", "warning-sign", m, `Worth asking: ${q}`); if (area) out.at(-1).area = area; }
  for (const m of text.matchAll(VAGUE)) add("tip", "talk-only", m, `Reads as talk only: say what was done or decided.`);
  for (const m of writingMistakes(text)) out.push({ type: "tip", rule: `wording-${m.rule}`, start: m.start, end: m.end, match: m.match, use: m.use, reason: WORDING_REASON[m.rule](m) });
  if (!ctx.hasProof) for (const m of text.matchAll(DONE)) add("compliance", "missing-proof", m, `Says this was done but no proof is saved: add the letter, receipt or screenshot.`);
  // Another resident: their full name first; their first name alone only when no staff member (ctx.staff: the worker, staff
  // accounts, who was there) has that first name, so "Alex" written by or about Alex Reid is not read as Alex Sample.
  const staffFirst = new Set((ctx.staff ?? []).map((n) => String(n).trim().split(/\s+/)[0].toLowerCase()).filter(Boolean));
  const reOf = (part) => new RegExp(`\\b${part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "g");
  for (const name of ctx.others ?? []) {
    const first = name.split(" ")[0];
    for (const part of new Set([name, ...(staffFirst.has(first.toLowerCase()) ? [] : [first])])) {
      for (const m of text.matchAll(reOf(part))) {
        if (!out.some((f) => f.rule === "other-resident" && f.start <= m.index && m.index < f.end)) add("compliance", "other-resident", m, `Names another resident (${name}): remove their details from this file.`);
      }
    }
  }
  for (const m of text.matchAll(DATES)) {
    const iso = m[1] ?? `${m[4] ?? today.slice(0, 4)}-${String(MONTHS.indexOf(m[3].toLowerCase()) + 1).padStart(2, "0")}-${m[2].padStart(2, "0")}`;
    if (iso > today && !PLANNED.test(sentenceAt(text, m.index))) add("compliance", "future-date", m, `This date is in the future: notes record what has happened.`);
  }
  // Copied text: a long sentence word-for-word the same as one in an earlier note.
  for (const m of text.matchAll(/[^.!?]{40,}[.!?]?/g)) {
    const prev = (ctx.previous ?? []).find((p) => p.text.split(/(?<=[.!?])\s+/).some((s) => norm(s) === norm(m[0])));
    if (prev) out.push({ type: "compliance", rule: "copied", start: m.index + (m[0].length - m[0].trimStart().length), end: m.index + m[0].length, match: m[0].trim(), reason: `Same wording as the note of ${prev.date}: write what happened this time.` });
  }
  if (ctx.whole) {
    const low = text.toLowerCase();
    for (const k of (ctx.risks ?? []).filter((k) => k.score >= 5 && !low.includes(k.name.split(" ")[0].toLowerCase())))
      out.push({ type: "compliance", rule: "risk-not-addressed", start: -1, end: -1, match: "", reason: `${k.name} is scored ${k.score}/10 but this note does not mention it: add a check-in or say why not.` });
  }
  return out.sort((a, b) => a.start - b.start);
}

// What was typed or said on a visit that may be a safeguarding concern, one line each, in the order given. The session screen shows it at the
// safeguarding question, and the server (airoutes.js) holds the note until the worker says who was told: never only what the AI kept.
export const worryLines = (texts = []) => [...new Set(texts.map((x) => String(x ?? "").trim()).filter(Boolean))].flatMap((x) => x.split(/(?<=[.!?])\s+|\n+/)).filter((x) => patternFlags(x, { hasProof: true }).some((f) => f.rule === "safeguarding-word"));
// A box shows at most `max` warnings, but never drops a safeguarding word: those go first and always show.
export function boxFlags(list, max = 4) {
  const sg = list.filter((f) => f.rule === "safeguarding-word");
  return [...sg, ...list.filter((f) => f.rule !== "safeguarding-word")].slice(0, Math.max(max, sg.length));
}

// While writing up (and in "Tell me"): what the whole write-up is still missing, worked out in code (no AI, works offline).
// texts: every box's words; steps: [{ text, who, due }]. Same flag shape as patternFlags, with start -1 (about the whole write-up).
export const SAFE_STEPS = "Safeguarding steps: make sure they are safe now; tell your manager or on-call today; write who you told and when. In an emergency call 999.";
export function draftWarnings({ texts = [], outcome = "", steps = [] }) {
  const out = [], add = (type, rule, reason, match = "") => out.push({ type, rule, start: -1, end: -1, match, reason });
  if (!String(outcome).trim()) add("compliance", "no-outcome", "No outcome yet: say what came out of it, something you can check. If nothing did, say so: it counts as talk only.");
  const real = steps.filter((x) => String(x.text ?? "").trim());
  if (!real.length) add("compliance", "no-next-step", "No next step yet: agree one, with who does it and by when.");
  for (const x of real) { const miss = [!String(x.who ?? "").trim() && "who does it", !String(x.due ?? "").trim() && "by when"].filter(Boolean);
    if (miss.length) add("compliance", "next-step-gap", `This next step has no ${miss.join(" and no ")}: add it.`, x.text); }
  for (const m of new Set(texts.join("\n").match(/\[[^\]\n]{1,40}\]/g) ?? [])) add("compliance", "placeholder", `A blank is still in: fill in ${m} or take it out.`, m);
  return out;
}

// ---------- Quote and fact guards for AI edits ----------
export const quotesIn = (text) => [...String(text ?? "").matchAll(/"([^"]+)"|“([^”]+)”/g)].map((m) => m[1] ?? m[2]);
// The assistant quoting a note: each quote from an earlier day gets that day's date, so an old quote is never read (or
// pasted into today's note) as what the resident said today. notes: [{ date: YYYY-MM-DD, text }]; today: YYYY-MM-DD.
const longDay = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
export const oldNoteDay = (date, today) => (date && date < today ? `from a note on ${longDay(date)}, not today` : "");
export function datedQuotes(reply, notes = [], today = "") {
  return String(reply ?? "").replace(/"([^"]{3,})"|“([^”]{3,})”/g, (m, a, b, at, all) => {
    const q = a ?? b, from = notes.filter((n) => String(n.text ?? "").includes(q)).map((n) => n.date).sort().at(-1);
    const tag = oldNoteDay(from, today);
    return tag && !all.slice(at + m.length, at + m.length + 60).includes(", not today)") ? `${m} (${tag})` : m;
  });
}
const numbers = (text) => String(text ?? "").match(/\d[\d:/.-]*\d|\d/g) ?? [];

// One proposed change to one section. sources: everything the worker typed or uploaded (and the note as it stands).
// Rejected if it alters or drops a resident's quote, adds a quote nobody said, or adds a number or date not in the sources.
export function checkChange({ sectionText, before, after }, sources) {
  sectionText = String(sectionText ?? "");
  if (before && !sectionText.includes(before)) return { ok: false, reason: "The text to change is not in the note any more." };
  const next = before ? sectionText.replace(before, after) : `${sectionText} ${after}`;
  for (const q of quotesIn(sectionText)) if (!quotesIn(next).includes(q)) return { ok: false, reason: `Changes or removes the resident's own words: "${q}". Quotes stay word for word.` };
  const src = String(sources ?? "");
  for (const q of quotesIn(after)) if (!src.includes(q)) return { ok: false, reason: `Adds a quote that is not in what you typed: "${q}".` };
  const known = new Set([...numbers(src), ...numbers(before)]);
  const added = numbers(after).find((n) => !known.has(n));
  if (added) return { ok: false, reason: `Adds a number or date (${added}) that is not in what you typed or uploaded.` };
  return { ok: true };
}

// Elaborate: short notes rewritten as full sentences. Same checks as a change (quotes word for word, no new numbers or dates),
// plus no new day, month or time words ("Friday", "tomorrow", "next week") that the worker did not type.
const DATE_WORDS = /\b(?:(?:mon|tues|wednes|thurs|fri|satur|sun)day|mon|tue|tues|wed|thu|thur|thurs|fri|jan(?:uary)?|feb(?:ruary)?|march|apr(?:il)?|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|today|tomorrow|yesterday|tonight|morning|afternoon|evening|weekend|weeks?|months?|years?)\b/gi;
// Stock phrases that add words but no facts. Rejected unless the worker typed them.
export const FILLER = [/productive (session|meeting|discussion)/i, /positive(ly)? engage(d|ment)?/i, /engaged well/i, /good rapport/i, /in good spirits/i,
  /(fruitful|meaningful|constructive) (discussion|conversation|session)/i, /went well overall/i, /(was|were) receptive/i, /holistic(ally)?/i, /moving forward/i, /all (areas|aspects) (were )?(covered|discussed)/i, /no further (concerns|issues)/i];
// Feelings and reactions Elaborate may not add (checked outside quotes; the first 5 letters must appear in what was typed).
const FEELINGS = /\b(happy|happier|unhappy|pleased|glad|relieved|grateful|thankful|excited|upset|sad|angry|annoyed|frustrated|anxious|worried|nervous|scared|afraid|stressed|calm|calmer|confident|hopeful|proud|embarrassed|ashamed|lonely|overwhelmed|motivated|keen|eager|reluctant|enthusiastic|delighted|disappointed|content|comfortable|uncomfortable|positive|negative|felt|feels|feeling|seemed)\b/gi;
const SAID = /\b(said|says|told (me|us|them|him|her)|mentioned|explained|expressed|shared that|reported)\b/i;
const sentenceKeys = (t) => String(t ?? "").split(/(?<=[.!?])\s+/).map((x) => x.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()).filter((x) => x.split(" ").length >= 4);
// facts: SESSION FACTS the worker already gave (other boxes, focus, plan, answers). Dates, numbers and quotes in them count as typed.
export function checkElaborate(original, after, earlier = [], facts = "") {
  if (!String(after ?? "").trim()) return { ok: false, reason: "Nothing came back." };
  // Only questions came back (not enough facts to write more): they must never replace the answer.
  const lines = String(after).split(/\n+|(?<=\?)\s+/).map((x) => x.replace(/^[\s•*-]+/, "").trim()).filter(Boolean);
  if (lines.every((x) => x.endsWith("?"))) return { ok: false, reason: "Not enough to write more yet, so your answer stays as it is.", asks: lines };
  // Questions go under the text as quick answers, never inside it (a question inside their quoted words is fine).
  if (String(after).replace(/"[^"]*"|“[^”]*”/g, "").includes("?")) return { ok: false, reason: "Put a question inside the text. Questions go below it." };
  const known = `${original}\n${facts}`, bare = (t) => String(t).replace(/"[^"]*"|“[^”]*”/g, " ");
  const pad = FILLER.find((f) => f.test(after) && !f.test(original));
  if (pad) return { ok: false, reason: `Adds stock wording ("${after.match(pad)[0]}") instead of facts.` };
  // No feelings, reactions or reported words nobody typed: "John said he was happy" needs "said" and "happy" in what was typed.
  const feel = bare(after).match(FEELINGS)?.find((w) => !new RegExp(`\\b${w.slice(0, 5)}`, "i").test(known));
  if (feel) return { ok: false, reason: `Adds a feeling or reaction ("${feel}") that nobody typed.` };
  if (SAID.test(bare(after)) && !SAID.test(bare(known)) && !quotesIn(known).length) return { ok: false, reason: `Reports what someone said ("${bare(after).match(SAID)[0]}"), but nobody typed what they said.` };
  const keys = sentenceKeys(after), seen = new Set(earlier.flatMap(sentenceKeys));
  if (new Set(keys).size < keys.length) return { ok: false, reason: "Says the same sentence twice." };
  const copied = keys.find((k) => seen.has(k) && !sentenceKeys(known).includes(k));
  if (copied) return { ok: false, reason: "Repeats a sentence from an earlier note." };
  const res = checkChange({ sectionText: original, before: original, after }, known);
  if (!res.ok) return res;
  const had = new Set((known.match(DATE_WORDS) ?? []).map((w) => w.toLowerCase().slice(0, 3)));
  const added = (String(after).match(DATE_WORDS) ?? []).find((w) => !had.has(w.toLowerCase().slice(0, 3)));
  return added ? { ok: false, reason: `Adds a time or date ("${added}") that is not in what you typed.` } : { ok: true };
}

// Elaborate may only write out the box's own words. A sentence built mostly from words the worker never typed (today's focus,
// last time's step, a risk score from the plan) is taken out before the worker sees it. known: what they typed, their
// answers to its questions and what they asked for. Returns { text, removed: [sentences] }.
const GLUE = new Set(("about after again also and any are back been before being but came can come could did does done during each for from gave get give "
  + "going got had has have help helped her here him his how into its just let made make more much need next not now off once only other our out over "
  + "same she should some still such than that the their them then there these they this those through time today together too took two very "
  + "was way went were what when where which while who why will with would you your yes ok okay").split(" "));
const words = (t) => (String(t ?? "").match(/[A-Za-z][A-Za-z'’-]*|\d+/g) ?? []).filter((w) => /\d/.test(w) || (w.length >= 3 && !GLUE.has(w.toLowerCase().replace(/['’]s$/, ""))));
export function stripAdded(after, known) {
  const have = words(known).map((w) => w.toLowerCase().replace(/['’]s$/, ""));
  // A word counts as theirs when it shares its start with one they typed: "min" and "minutes", "rang" and "ringing" do not, so allow 3 letters.
  const theirs = (w) => { const x = w.toLowerCase().replace(/['’]s$/, ""), k = x.slice(0, Math.min(4, x.length)); return have.some((h) => h.startsWith(k) || (h.length >= 3 && x.startsWith(h))); };
  const kept = [], removed = [], added = new Set();
  for (const sent of String(after ?? "").split(/(?<=[.!?]["”]?)\s+/).filter((x) => x.trim())) {
    const w = words(sent.replace(/"[^"]*"|“[^”]*”/g, " ")), fresh = w.filter((x) => !theirs(x));
    const name = w.find((x, i) => i > 0 && /^[A-Z]/.test(x) && !theirs(x)); // a new name or place (a service, a risk) is never made up
    if ((fresh.length >= 2 && fresh.length / w.length > 0.4) || name || (w.length && fresh.length === w.length)) removed.push(sent.trim());
    else { kept.push(sent.trim()); fresh.forEach((x) => added.add(x.toLowerCase())); }
  }
  return { text: kept.join(" "), removed, added: [...added] }; // added: words in what is kept that they did not type, shown to check
}

// How long each Elaborate box should be. Only a target: short facts give short text plus questions, never padding.
export const elabWords = (kind) => ({ did: [80, 150], tell: [120, 250], step: [8, 25] })[kind] ?? [40, 80];
// Too few words to expand honestly (under SESSION_RULES.elaborateFrom): Elaborate asks these instead of writing. Facts only, never advice.
const SHORT_ASKS = {
  did: ["What did you do first, and who did you contact?", "What did you fill in, send or book?"],
  resident: ["What did {n} do themselves?", "Did {n} make a call, fill in a form or bring something?"],
  outcome: ["What happened as a result?", "Is there a date, a reference or something sent that shows it?"],
  barriers: ["What got in the way, and what did you do about it?"],
  safeguarding: ["What did you see or hear, and when?", "Who have you told so far?"],
  seemed: ["What was new or different today?"],
  home: ["What did you notice about their room?"],
  tell: ["Where did you meet, and for how long?", "What did you do, and what did {n} do themselves?"],
  step: ["Who will do it, and by when?", "What will show it is done?"],
  followup: ["Did it happen? What came of it?"],
};
export const shortAsks = (kind, name = "they") => (SHORT_ASKS[kind] ?? ["What happened, step by step?"]).map((q) => q.replaceAll("{n}", name));
// The ELABORATE input. answers: the worker's quick answers to the last run's questions, added as facts.
export function elabInput({ name = "the resident", kind, label = "", ask = "", text, facts = "", answers = [] }) {
  const said = (Array.isArray(answers) ? answers : []).map((x) => ({ q: String(x?.q ?? "").trim().slice(0, 200), a: String(x?.a ?? "").trim().slice(0, 600) })).filter((x) => x.a);
  const all = [String(facts).trim(), said.length ? `Worker's answers to your questions:\n${said.map((x) => `- ${x.q} ${x.a}`).join("\n")}` : ""].filter(Boolean).join("\n");
  const [lo, hi] = elabWords(kind), typed = String(text).split(/\s+/).filter(Boolean).length;
  return { facts: all, input: `RESIDENT: ${name}\nKIND: ${kind}\nLABEL: ${String(label).slice(0, 300)}\n${ask ? `WORKER ASKED: ${String(ask).slice(0, 200)}\n` : ""}TARGET WORDS: ${lo} to ${hi} (typed so far: ${typed}). Never pad to reach it: write what the facts support and ask for what is missing.\n${all ? `SESSION FACTS:\n${all}\n` : ""}NOTES:\n${text}` };
}

// SESSION FACTS for Elaborate, from the open session's draft and Get ready: short and labelled. The box being written is left out.
// r: the resident with all notes; week: this week of the plan ({ n, title, outcome }) or null.
const DRAFT_BOXES = { sum: "What you did together", rdid: "What they did themselves", outcome: "What came out of it", ostat: "Is it finished", barriers: "What got in the way", words: "Their words (exact)", presented: "How they seemed", home: "Their room", pnote: "Anything new", sgnote: "Safeguarding worry", proof: "Proof" };
const BOX_OF = { did: "sum", resident: "rdid", outcome: "outcome", barriers: "barriers", home: "home", seemed: "pnote", safeguarding: "sgnote" };
const STEP_STATE = { done: "done", partly: "partly done", no: "not done", dropped: "dropped", changed: "they changed their mind" };
export function sessionFacts({ r, prep = null, session = null, draft = {}, week = null, kind = "", label = "", text = "" }) {
  const cut = (x, n = 300) => { const t = String(Array.isArray(x) ? x.join(", ") : x ?? "").replace(/\s+/g, " ").trim(); return t.length > n ? `${t.slice(0, n)}…` : t; };
  const out = [], open = openItems(r), own = String(text).trim();
  if (session) out.push(`Visit: ${[shortDate(draft.sdate || session.date), draft.how, draft.loc, draft.len && `${draft.len} minutes`].filter(Boolean).join(", ")}`);
  if (prep?.mainFocus) out.push(`Today's focus: ${cut(prep.mainFocus, 120)}`);
  if (prep?.whyThisFocus) out.push(`Why this focus: ${cut(prep.whyThisFocus, 160)}`);
  const focus = String(prep?.mainFocus ?? "").toLowerCase(), ticked = Array.isArray(draft.risk) ? draft.risk : [];
  const risks = (r.risks ?? []).filter((k) => (ticked.length ? ticked.includes(k.name) : prep?.choice?.risk ? k.name === prep.choice.risk : focus && focus.includes(k.name.split(" ")[0].toLowerCase())));
  for (const k of risks.slice(0, 2)) out.push(`Linked risk: ${k.name} (${k.score}/10)`);
  const goals = Array.isArray(draft.goal) && draft.goal.length ? draft.goal : (r.goals ?? []).filter((g) => risks.some((k) => k.name === g.risk)).map((g) => g.text);
  for (const g of goals.slice(0, 2)) out.push(`Plan goal: ${cut(g, 160)}`);
  if (week) out.push(`Plan week ${week.n}: ${cut(week.title, 120)}${week.outcome ? `, aiming for: ${cut(week.outcome, 160)}` : ""}`);
  open.slice(0, 3).forEach((x, i) => {
    const st = STEP_STATE[draft[`fu-s${i}`]], came = cut(draft[`fu-c${i}`]);
    out.push(`Last time's agreed step (${shortDate(x.from)}): ${cut(x.text, 160).replace(/[.!?]+$/, "")}${st ? `. Now: ${st}` : ""}${came && came !== own ? `. What came of it: ${came}` : ""}`);
  });
  const qs = readyQuestions(open, prep?.questions ?? [], undefined, String(r.name ?? "").split(" ")[0]), boxes = [];
  for (const [f, name] of [...Object.entries({ ...DRAFT_BOXES, ...(draft.wkind === "own" && { words: "What they said, in the worker's words (not a quote)" }) }).filter(([k]) => k !== "words" || draft.wkind !== "none"), ...qs.map((q, i) => [`q${i}`, q.text])]) {
    const v = cut(draft[f]);
    if (!v || f === BOX_OF[kind] || (kind === "answer" && name === label) || v === own) continue;
    boxes.push(`- ${name}: ${v}`);
  }
  if (boxes.length) out.push(`Other boxes typed in this session:\n${boxes.join("\n")}`);
  return out.map((x) => (x.startsWith("Other boxes") ? x : `- ${x}`)).join("\n");
}

// ---------- Roles ----------
export const ROLE_NAMES = ["worker", "manager", "auditor", "agent", "rsl", "admin"];
export const LOG_ROLES = ["manager", "auditor", "admin"];
export const cleanWho = (w) => ({ role: ROLE_NAMES.includes(w?.role) ? w.role : "worker", name: String(w?.name ?? "").trim().slice(0, 60) || "Unknown" });
// Who may see which tenant is decided on the server (access.js).
// RSL sees counts and anonymised initials only: never names, text or links.
export const forRole = (results, who) => (who.role !== "rsl" ? results
  : { anonymised: true, total: results.length, counts: results.reduce((c, x) => ((c[x.kind] = (c[x.kind] ?? 0) + 1), c), {}), initials: [...new Set(results.map((x) => initials(x.resident)))] });

// ---------- Search ----------
const STOP = new Set(["the", "a", "an", "of", "for", "in", "at", "on", "to", "and", "with", "all", "any", "show", "me", "find", "s"]);
const tokens = (q) => norm(q).split(" ").filter((t) => t.length > 1 && !STOP.has(t));
const sentenceWith = (text, word) => text.split(/(?<=[.!?])\s+/).find((s) => s.toLowerCase().includes(word)) ?? text.slice(0, 140);
const hit = (kind, r, extra) => ({ kind, residentId: r.id, resident: r.name, ...extra });

// data: [{ ...resident, notes (with id), proofs, flags }] already limited to what the user may see.
export function items(data) {
  return data.flatMap((r) => [
    hit("resident", r, { title: r.name, text: `${r.name} ${r.room} ${r.worker} ${r.risks.map((k) => k.name).join(" ")}`, href: `#/residents/${r.id}` }),
    ...r.notes.map((n) => hit("note", r, { noteId: n.id, date: n.date, created: n.created, worker: n.worker, title: `${r.name} · ${n.date}`, text: n.text, href: `#/visit/${r.id}/${n.id}` })),
    ...r.proofs.map((p) => hit("proof", r, { date: p.date, title: p.name, text: `${p.name} ${p.risk ?? ""}`, href: `#/residents/${r.id}/files` })),
    ...(r.flags ?? []).map((f) => hit("flag", r, { flagId: f.id, quote: f.text, noteId: f.noteId, date: f.at.slice(0, 10), type: f.type, status: f.status, title: `${FLAG_TYPES[f.type]} flag · ${r.name}`, text: `${f.reason} ${f.text}`, href: f.noteId && f.noteId !== "draft" ? `#/visit/${r.id}/${f.noteId}` : `#/residents/${r.id}` })),
  ]);
}
const snip = (x, word) => ({ ...x, snippet: x.kind === "note" ? sentenceWith(x.text, word ?? "") : x.text.slice(0, 160), hl: word ?? "" });

// Instant search: every word must appear. Results carry the word to highlight on the page they open.
export function keywordSearch(q, data, limit = 20) {
  const t = tokens(q);
  if (!t.length) return [];
  return items(data).filter((x) => t.every((w) => norm(x.text).includes(w))).slice(0, limit)
    .map((x) => snip(x, x.kind === "resident" ? "" : t.find((w) => x.text.toLowerCase().includes(w))));
}

// The AI turns a question into this filter; code runs it, so results are always real records.
// f: { kind, resident, property, worker, words: [], without: [], from, to, late, flagType, flagStatus, latest }
export function runFilter(f, data) {
  const has = (x, w) => norm(x).includes(norm(w));
  const scoped = data.filter((r) => (!f.resident || has(r.name, f.resident)) && (!f.property || has(r.property, f.property)) && (!f.worker || has(r.worker, f.worker)));
  const words = (f.words ?? []).filter(Boolean), without = (f.without ?? []).filter(Boolean);
  if (f.kind === "resident") {
    return scoped.filter((r) => {
      const file = `${r.notes.map((n) => n.text).join(" ")} ${r.proofs.map((p) => p.name).join(" ")}`;
      return words.every((w) => has(file, w)) && !without.some((w) => has(file, w));
    }).map((r) => snip(hit("resident", r, { title: r.name, text: `${r.room} · ${r.worker}`, href: `#/residents/${r.id}` })));
  }
  let list = items(scoped).filter((x) => x.kind === f.kind && words.every((w) => has(x.text, w)) && !without.some((w) => has(x.text, w))
    // "Written late this month" means written this month, so late notes are dated by when they were written.
    && (!f.from || (f.late ? x.created : x.date) >= f.from) && (!f.to || (f.late ? x.created : x.date) <= f.to)
    && (!f.late || (x.created && days(x.date, x.created) >= 2))
    && (f.kind !== "flag" || ((!f.flagType || f.flagType === "any" || x.type === f.flagType) && (!f.flagStatus || f.flagStatus === "any" || x.status === f.flagStatus))));
  if (f.latest) list = Object.values(list.reduce((m, x) => (!m[x.residentId] || m[x.residentId].date <= x.date ? { ...m, [x.residentId]: x } : m), {}));
  return list.map((x) => snip(x, words[0]?.toLowerCase()));
}

// ---------- Weekly digest: built in code from what is on file ----------
// data: residents as in items(), plus assessments (form uploads). today: YYYY-MM-DD.
export function digest(data, today) {
  const addMonths = (d, m) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCMonth(x.getUTCMonth() + m); return x.toISOString().slice(0, 10); };
  const row = (r, text, href = `#/residents/${r.id}`) => ({ residentId: r.id, resident: r.name, kind: "resident", text, href });
  const out = { risks: [], gaps: [], reviews: [], audit: [] };
  for (const r of data) {
    const list = sessions(r), contacts = list.filter((s) => s.type !== "Missed"), last = contacts.map((s) => s.date).sort().at(-1);
    for (const k of r.risks.filter((k) => k.score >= 5 && !k.plan)) out.risks.push(row(r, `${k.name} is ${k.score}/10 with no risk management plan.`));
    for (const f of (r.flags ?? []).filter((f) => f.type === "safeguarding" && f.status === "open" && days(f.at.slice(0, 10), today) <= 7)) out.risks.push(row(r, `Open safeguarding flag: ${f.reason}`, f.noteId && f.noteId !== "draft" ? `#/visit/${r.id}/${f.noteId}` : `#/residents/${r.id}`));
    for (const a of alerts(r, today)) {
      if (a.kind === "Risk not worked on") out.gaps.push(row(r, a.text));
      if (a.kind === "Action overdue") out.gaps.push(row(r, `Overdue: ${a.text}`));
      if (a.kind === "Review due") out.reviews.push(row(r, `Coming up: ${a.text}`));
    }
    if (contactLate(r, last ? days(last, today) : null)) out.gaps.push(row(r, last ? `No contact for ${days(last, today)} days.` : "No contact recorded yet."));
    // A review is overdue when its date has passed and no forms were uploaded within a month before it or since. A risk change between reviews is not a review.
    for (let m = 3; addMonths(r.moveIn, m) <= today; m += 3) {
      const due = addMonths(r.moveIn, m);
      if (!(r.assessments ?? []).some((a) => !a.edit && a.date >= addMonths(due, -1))) out.reviews.push(row(r, `${m}-month review was due ${due}; no updated forms since.`));
    }
    for (const s of list.filter((s) => s.type !== "Missed" && days(s.date, today) <= 30)) {
      const why = [s.outcome === "Talk only" && "no proof (talk only)", s.late && "written late", ["AMBER", "RED"].includes(s.rag) && `scored ${s.rag}`,
        (r.flags ?? []).some((f) => f.noteId === s.id && f.status === "open" && f.type !== "tip") && "open flags"].filter(Boolean);
      if (why.length) out.audit.push({ ...row(r, `${s.date} ${s.title}: ${why.join(", ")}.`, `#/visit/${r.id}/${s.id}`) });
    }
  }
  return out;
}
