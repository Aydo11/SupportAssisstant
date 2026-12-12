// Guided risk assessment: the fixed screening and follow-up questions (data, never AI, so they are always the same),
// and the code checks that turn the AI's draft into the same risks, goals and needs the uploaded-forms path makes.
// Shared by the server, the browser and the tests. Pure: no files, no network.

const YN = ["No", "Yes, in the past", "Yes, now"];
const q = (id, text, options = YN) => ({ id, text, options });

// Phase 1. Each area: 2 to 4 plain questions with set answers. The first answer always means "no concern".
export const AREAS = [
  { id: "mental", name: "Mental health", questions: [q("low", "Do they often feel low, worried or stressed?"), q("diag", "Have they been told they have a mental health condition?"), q("meds", "Do they take medicine for their mental health?", ["No", "Yes, but they don't always take it", "Yes, every day"]), q("team", "Do they see a mental health team or doctor about it?", ["No", "Used to", "Yes"])],
    deeper: ["What do they notice when their mental health is bad?", "Who is their GP, and are they registered?"] },
  { id: "physical", name: "Physical health", questions: [q("cond", "Do they have a health problem that affects daily life?"), q("gp", "Are they registered with a GP?", ["Yes", "Not sure", "No"]), q("meds", "Do they need help to take medicine or get to appointments?")],
    deeper: ["What health problems do they have?", "What appointments are coming up?"] },
  { id: "drugs", name: "Drugs and alcohol", questions: [q("alcohol", "Do they drink alcohol more than they want to?"), q("drugs", "Do they use drugs?"), q("treat", "Have they had treatment or support for drink or drugs?", ["No", "Yes, in the past", "Yes, now"])],
    deeper: ["What do they use, how much, and how?", "Have they ever overdosed or been in hospital because of it?"] },
  { id: "money", name: "Money and debt", questions: [q("debt", "Do they owe money (rent, bills, loans, fines)?"), q("short", "Do they run out of money before payday?", ["No", "Sometimes", "Most weeks"]), q("bank", "Do they have a bank account they can use?", ["Yes", "Not sure", "No"])],
    deeper: ["Who do they owe, and about how much?", "Are any letters or court papers about the debt?"] },
  { id: "benefits", name: "Benefits", questions: [q("claim", "Are their benefits set up and paid?", ["Yes", "Waiting for a decision", "No"]), q("hb", "Is Housing Benefit claimed for this home?", ["Yes", "Waiting for a decision", "No"]), q("sanction", "Have their benefits been stopped or cut (sanction)?")],
    deeper: ["Which benefits do they get or need?", "When is their next appointment with the Jobcentre or council?"] },
  { id: "housing", name: "Housing and tenancy", questions: [q("homeless", "Have they been homeless or sofa-surfing?"), q("evict", "Have they lost a home because of rent, damage or behaviour?"), q("rules", "Do they find it hard to keep house rules?", ["No", "Sometimes", "Often"])],
    deeper: ["What happened with their last home?", "Where do they want to live in the future?"] },
  { id: "offending", name: "Offending", questions: [q("record", "Do they have a criminal record?"), q("probation", "Are they on probation, licence or a court order?", ["No", "Ended", "Yes"]), q("conditions", "Are there conditions about where they live or who they see?", ["No", "Not sure", "Yes"])],
    deeper: ["What were the offences, and when?", "Who is their probation officer, and how often do they meet?"] },
  { id: "safeguarding", name: "Safeguarding, abuse and exploitation", questions: [q("unsafe", "Does anyone make them feel unsafe or scared?"), q("abuse", "Have they been hurt or abused by someone?"), q("exploit", "Has anyone made them hold drugs, money or let people stay?"), q("risk2", "Could they be a risk to anyone else?")],
    deeper: ["Who is the person, and are they still in contact?", "Has this been reported to police or social services?"] },
  { id: "selfharm", name: "Self-harm and suicide", questions: [q("harm", "Have they hurt themselves on purpose?"), q("thoughts", "Have they had thoughts of ending their life?"), q("plan", "Do they have a plan or the means to do it?", ["No", "Not sure", "Yes"])],
    deeper: ["When was the last time, and what happened?", "Who can they call if they feel like this?"] },
  { id: "isolation", name: "Social isolation", questions: [q("alone", "Do they feel lonely or cut off?", ["No", "Sometimes", "Most of the time"]), q("contact", "Are they in touch with family or friends?", ["Yes", "A little", "No"]), q("out", "Do they go out to groups, faith or activities?", ["Yes", "Rarely", "No"])],
    deeper: ["Who is important to them?", "What did they enjoy doing before?"] },
  { id: "work", name: "Education, training and work", questions: [q("now", "Are they working, studying or volunteering?", ["Yes", "Looking for it", "No"]), q("skills", "Do they find reading, writing or maths hard?", ["No", "A bit", "Yes"]), q("want", "Would they like help with work or courses?", ["No", "Maybe", "Yes"])],
    deeper: ["What work or courses have they done before?", "What would they like to do?"] },
  { id: "living", name: "Independent living skills", questions: [q("cook", "Can they cook simple meals?", ["Yes", "With help", "No"]), q("clean", "Can they keep their room clean and do laundry?", ["Yes", "With help", "No"]), q("post", "Can they deal with letters, forms and appointments?", ["Yes", "With help", "No"])],
    deeper: ["Which daily tasks are hardest for them?", "Who used to help them with these?"] },
  { id: "immigration", name: "Immigration status", questions: [q("status", "Do they have settled status or the right to live in the UK?", ["Yes", "Not sure", "No"]), q("papers", "Do they have ID and papers that prove it?", ["Yes", "Some", "No"]), q("case", "Are they waiting for a Home Office decision?", ["No", "Not sure", "Yes"])],
    deeper: ["What papers do they have, and when do they run out?", "Do they have a solicitor or adviser?"] },
];

// Phase 2: three set follow-ups for every flagged area, after the area's own deeper questions.
// Together they give what a risk management plan needs: what happens, triggers, what helps, who is involved.
export const FOLLOW_UPS = [["what", "What happens, and how often?"], ["triggers", "What sets it off, and what helps?"], ["who", "Who else is involved, and what support have they had before?"]];
// Drafts saved before the follow-ups were merged into three still load: their answers keep these questions.
export const OLD_FOLLOW_UPS = [["often", "How often does it happen?"], ["helps", "What helps?"], ["past", "What support have they had before, and did it work?"]];
export const deeperOf = (area) => [...area.deeper.map((text, i) => [`d${i}`, text]), ...FOLLOW_UPS];
// What a plan for a 5+ risk rests on, with the answer keys (old and new) that cover each.
export const PLAN_NEEDS = [["what happens", ["what", "often"]], ["what sets it off and what helps", ["triggers", "helps"]], ["who is involved", ["who", "past"]]];

export const NOT_ASKED = "Not asked yet";
const areaOf = (id) => AREAS.find((a) => a.id === id);
const str = (x, n = 2000) => String(x ?? "").trim().slice(0, n);

// "Yes" (any answer but the first) or a rating above 1 opens the "In their own words" box and flags the area for phase 2.
export const concern = (area, s = {}) => +s.rating > 1 || area.questions.some((x) => +(s.q?.[x.id] ?? 0) > 0);
export const flagged = (ans = {}) => AREAS.filter((a) => concern(a, ans.screen?.[a.id]));
// How much phase 2 asks. "full": rated 5+, a "Yes, now", any concern about self-harm or safeguarding (safety first), or the worker
// chose "Ask more": the 2 area questions, the 3 follow-ups, an optional suggested question and their words.
// "light" (rated 2-4 or "Yes, in the past"): "What happens, and how often?" and their words.
const ALWAYS_FULL = ["selfharm", "safeguarding"];
export function depthOf(area, s = {}, more = false) {
  if (!concern(area, s)) return "none";
  const now = area.questions.some((x) => x.options[+(s.q?.[x.id] ?? 0)] === "Yes, now");
  return more || +s.rating >= 5 || now || ALWAYS_FULL.includes(area.id) ? "full" : "light";
}

// Phase 1 is done when every area has a rating: a skipped area is never scored as "no risk" by default.
export const unrated = (ans = {}) => AREAS.filter((a) => !(+ans.screen?.[a.id]?.rating >= 1 && +ans.screen[a.id].rating <= 10));

// Every answer as a line with an id, so each drafted line can point back to the answer it came from.
// words: true marks the resident's own words, which must be quoted exactly.
export function answerList(ans = {}) {
  const out = [];
  for (const a of AREAS) {
    const s = ans.screen?.[a.id] ?? {}, d = ans.deep?.[a.id] ?? {};
    for (const x of a.questions) if (s.q?.[x.id] != null) out.push({ id: `${a.id}.${x.id}`, area: a.id, question: x.text, answer: x.options[+s.q[x.id]] ?? "" });
    if (s.rating) out.push({ id: `${a.id}.rating`, area: a.id, question: "Worker's rating (1 = no risk, 10 = very high)", answer: String(s.rating) });
    if (str(s.words)) out.push({ id: `${a.id}.words`, area: a.id, question: "In their own words", answer: str(s.words), words: true });
    if (!concern(a, s)) continue;
    for (const [k, text] of [...deeperOf(a), ...OLD_FOLLOW_UPS]) if (str(d.a?.[k])) out.push({ id: `${a.id}.${k}`, area: a.id, question: text, answer: str(d.a[k]) });
    (d.extra ?? []).forEach((x, i) => { if (str(x.a)) out.push({ id: `${a.id}.x${i}`, area: a.id, question: str(x.q, 300), answer: str(x.a) }); });
    if (str(d.words)) out.push({ id: `${a.id}.more`, area: a.id, question: "More in their own words", answer: str(d.words), words: true });
  }
  return out;
}

// Quote marks the worker typed round the resident's words, taken off so the app's own quotes are not doubled.
export const unquote = (s) => { const t = String(s ?? "").trim(); return /^["“][^"“”]*["”]$/.test(t) || /^['‘][^'‘’]*['’]$/.test(t) ? t.slice(1, -1).trim() : t; };
// What the AI sees: answers only (no name), each with its id. Resident's words are marked to be quoted exactly.
export const answersText = (ans) => answerList(ans).map((x) => `[${x.id}] ${areaOf(x.area).name}. ${x.question}: ${x.words ? `"${unquote(x.answer)}" (RESIDENT'S OWN WORDS: quote exactly)` : x.answer}`).join("\n");
// Areas the worker rated 5 or more, highest first: each needs its own plan and at least one goal.
export const highRisks = (ans = {}) => flagged(ans).map((a) => ({ id: a.id, name: a.name, score: +ans.screen[a.id].rating })).filter((a) => a.score >= 5).sort((x, y) => y.score - x.score);

const norm = (s) => String(s ?? "").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim();
// A quote counts only if it is word for word inside something the resident said.
export const isTheirWords = (quote, list) => !!norm(quote) && list.some((x) => x.words && norm(x.answer).includes(norm(quote)));
// Quoted words inside a drafted line that the resident never said.
const badQuotes = (text, list) => [...String(text).matchAll(/["“]([^"”]{3,})["”]/g)].map((m) => m[1]).filter((w) => !isTheirWords(w, list));

// The AI draft → the forms the worker reviews. Code decides what may stay:
// - each risk score is the worker's own phase 1 rating, never the AI's (scores are never changed silently);
// - a line must point to real answers, or it becomes "Not asked yet";
// - goals carry the resident's words only when they are word for word; quotes they never said are marked for the worker.
export function checkDraft(ai = {}, ans = {}) {
  const list = answerList(ans), ids = new Set(list.map((x) => x.id));
  const keep = (from) => (Array.isArray(from) ? from : []).filter((id) => ids.has(id));
  const warn = (text) => (badQuotes(text, list).length ? "Has words in quotes they did not say: check or remove them." : "");
  const byArea = (arr, id) => (Array.isArray(arr) ? arr : []).filter((x) => x?.area === id);
  const risks = AREAS.map((a) => {
    const s = ans.screen?.[a.id] ?? {}, score = +s.rating || null, ai1 = byArea(ai.risks, a.id)[0] ?? {};
    const from = keep(ai1.from), planFrom = keep(ai1.planFrom);
    const why = !concern(a, s) ? (score ? "No concerns at screening." : NOT_ASKED) : from.length && str(ai1.why) ? str(ai1.why, 400) : NOT_ASKED;
    const plan = score >= 5 && planFrom.length ? str(ai1.plan, 600) : "";
    // A 5+ risk needs its plan: anything it rests on that was not asked is listed as "Not asked yet" for the worker.
    const missing = score >= 5 ? PLAN_NEEDS.filter(([, keys]) => !keys.some((k) => ids.has(`${a.id}.${k}`))).map(([what]) => what) : [];
    return { area: a.id, name: a.name, score, why, from: from.length ? from : [`${a.id}.rating`].filter((id) => ids.has(id)), plan, planFrom, missing, warn: warn(`${why} ${plan}`) };
  });
  const scoreOf = (id) => risks.find((k) => k.area === id)?.score ?? 0;
  const needs = flagged(ans).flatMap((a) => {
    const lines = byArea(ai.needs, a.id).map((n) => ({ area: a.id, name: a.name, text: str(n.text, 400), from: keep(n.from) })).filter((n) => n.text && n.from.length);
    return (lines.length ? lines : [{ area: a.id, name: a.name, text: NOT_ASKED, from: [] }]).map((n) => ({ ...n, warn: warn(n.text) }));
  });
  const goals = (Array.isArray(ai.goals) ? ai.goals : []).filter((g) => areaOf(g?.area) && keep(g.from).length && str(g.text))
    .map((g) => { const words = isTheirWords(g.words, list) ? norm(g.words) : ""; return { area: g.area, name: areaOf(g.area).name, text: str(g.text, 300), words, from: keep(g.from), warn: warn(g.text) || (str(g.words) && !words ? "Their words could not be found word for word, so they were left out." : "") }; });
  // Every 5+ risk gets a goal row: an empty one, marked for the worker, when the draft gave none.
  for (const k of risks) if (k.score >= 5 && !goals.some((g) => g.area === k.area)) goals.push({ area: k.area, name: k.name, text: "", words: "", from: [], warn: `Scored ${k.score}: add a goal for this risk with them.` });
  goals.sort((x, y) => scoreOf(y.area) - scoreOf(x.area));
  return { risks, needs, goals };
}

// Before signing: what still stops the forms counting.
export function signProblems(forms) {
  const out = [];
  for (const k of forms.risks) {
    if (!(Number.isInteger(+k.score) && +k.score >= 1 && +k.score <= 10)) out.push(`${k.name}: give a score from 1 to 10.`);
    else if (+k.score >= 5 && !str(k.plan)) out.push(`${k.name} is scored ${k.score}: a risk of 5 or more needs its own plan.`);
    if (+k.score >= 5 && !forms.goals.some((g) => g.area === k.area && str(g.text))) out.push(`${k.name} is scored ${k.score}: add at least one goal for it.`);
  }
  if (!forms.goals.some((g) => str(g.text))) out.push("Add at least one goal to the support plan.");
  return out;
}

// The signed forms → the same shape the uploaded-forms path saves (server.js /api/forms/confirm), so the roadmap, Get ready and audits work unchanged.
export function toAssessment(forms, { date, by }) {
  return {
    date, files: [], problems: 0, riskForm: true,
    risks: forms.risks.map((k) => ({ name: k.name, score: +k.score, plan: str(k.plan) ? date : null, planText: str(k.plan, 600) })),
    goals: forms.goals.filter((g) => str(g.text)).map((g) => ({ text: str(g.text, 300), risk: g.name ?? areaOf(g.area)?.name ?? "", ...(g.words && { words: g.words }) })),
    needs: forms.needs.filter((n) => str(n.text) && n.text !== NOT_ASKED).map((n) => `${n.name}: ${str(n.text, 400)}`).join("\n").slice(0, 2000),
    guided: { by, signedOn: date, forms },
  };
}

// What the browser sends to sign, rebuilt from the fixed areas so nothing else gets in. Quotes not word for word in the answers are dropped.
export function cleanForms(f = {}, ans = {}) {
  const list = answerList(ans), arr = (x) => (Array.isArray(x) ? x : []), ids = (x) => arr(x).map((y) => str(y, 40)).slice(0, 20);
  const risks = AREAS.map((a) => { const k = arr(f.risks).find((x) => x?.area === a.id) ?? {}; return { area: a.id, name: a.name, score: Number(k.score), why: str(k.why, 400), from: ids(k.from), plan: str(k.plan, 600), planFrom: ids(k.planFrom) }; });
  const rows = (x, n) => arr(x).filter((y) => areaOf(y?.area) && str(y.text)).slice(0, n);
  return {
    risks,
    needs: rows(f.needs, 60).map((n) => ({ area: n.area, name: areaOf(n.area).name, text: str(n.text, 400), from: ids(n.from) })),
    goals: rows(f.goals, 30).map((g) => ({ area: g.area, name: areaOf(g.area).name, text: str(g.text, 300), words: isTheirWords(g.words, list) ? norm(g.words) : "", from: ids(g.from) })),
  };
}
