// The two sheets a worker can make for a resident with one tap: "My Support Summary" and "My Goals".
// Everything on them is worked out here in code from signed notes, the plan and goals, next steps and bookings. The AI only
// rewords a few short lines (aiInput), and each one is checked here (lineOk); a line that fails keeps the words code made.
// A paper sheet can be read by a partner or housemate, so nothing private, no safeguarding and no one else is ever on it (off).
// Pure: used by the server, the page and the tests. Drawn by sheetdraw.js, checked by the worker in sheetview.js.
import { sessions, openItems, bookedVisit, contactCounts } from "./timeline.js";
import { battery, quarters, addMonths } from "./plan.js";
import { scoreHistory } from "./journey.js";
import { stepEvents, goalStory, DONE } from "./outcomes.js";
import { goalsReached } from "./growthplus.js";
import { goalList, reviewQuarters, QUESTIONS } from "./review.js";
import { isCurrent } from "./riskedit.js";
import { keepOff, hasConcern } from "./residentsummary.js";
import { actionState, stepRef } from "./todo.js";
import { sheetFacts } from "./personal.js";
import { toYou } from "./voice.js";

const DAY = 864e5, MOVE_IN_DAYS = 42; // a first score counts as "when you moved in" only if it was made within 6 weeks of it
export const TITLES = { summary: "My Support Summary", goals: "My Goals" };
export const JOURNEY = ["Moved in", "Settling in", "Building my skills", "Getting ready to move on", "My own home"];
export const MAX = { line: 90, result: 70, safe: 90, what: 90, who: 40, goal: 140, why: 160, start: 120, alone: 90, phone: 30 };
export const NOT_YET = "Nothing to show here yet.";
export const OLD_NOT_YET = "We haven't talked about this yet."; // the old words are on sheets saved before

// The six cards, in the order they are shown. say: the line for a low, middle and high battery (what the battery means, nothing more).
// tip: a gentle reminder, used when the battery is not yet high.
export const AREAS = [
  { key: "well", label: "Feeling well", icon: "mind", say: ["We take this one step at a time, together.", "You do some of this, with a bit of help.", "You look after how you feel well."], tip: "Rest when you need to. Tell us how you feel." },
  { key: "money", label: "Money and bills", icon: "coin", say: ["We work on money together, step by step.", "You do some money jobs, with a bit of help.", "You look after your money well."], tip: "Open letters about money. We can read them together." },
  { key: "skills", label: "Everyday skills", icon: "pot", say: ["We build these skills together, step by step.", "You do some of these jobs, with a bit of help.", "You do everyday jobs well."], tip: "Check the cooker, windows and door before bed." },
  { key: "health", label: "Health", icon: "heart", say: ["We work on this together, step by step.", "You do some of this, with a bit of help.", "You look after your health well."], tip: "Go to your health visits. Ask if you want a reminder." },
  { key: "work", label: "Work and learning", icon: "briefcase", say: ["We take small steps towards this together.", "You do some of this, with a bit of help.", "You are doing well with this."], tip: "Small steps count. Do one thing at a time." },
  { key: "habits", label: "Healthy habits", icon: "sun", say: ["We take this one step at a time, together.", "You do some of this, with a bit of help.", "You keep good habits."], tip: "Try to sleep, eat and rest at the same times each day." },
];
const TIPS = ["If something worries you, tell your support worker.", "In an emergency, call 999.", "Keep this sheet somewhere safe."];

// Areas never shown at all, whatever their score. Drugs, alcohol and smoking count only as "Healthy habits", with no words from their notes.
const NEVER = /offend|crimin|safeguard|abus|exploit|self.?harm|suicid|violen|aggress|anger|arson|\bfire|immigra|gang|weapon|neglect|\bothers\b|domestic/i;
const HABITS = /drug|alcohol|substance|addict|gambl|smok/i;
const MATCH = [["habits", /habit|sleep|diet|eating|exercise|routine/i], ["well", /mental|mood|anxi|stress|emotion|wellbeing|feel|isolat|social|lonel/i], ["money", /money|rent\b|budget|debt|benefit|\bbills?\b|financ|arrears|universal credit/i],
  ["work", /\bwork|\bjobs?\b|employ|educat|train|learn|college|course|volunteer|esol/i], ["health", /health|\bgp\b|doctor|dentist|medic|physical|keep well/i], ["skills", /living|skill|tenancy|housing|home|cook|clean|self.?care|hygiene|licence/i]];
export const areaFor = (name) => (NEVER.test(name) ? "" : HABITS.test(name) ? "habits" : MATCH.find(([, re]) => re.test(name))?.[0] ?? "");
const privateArea = (name) => NEVER.test(name) || HABITS.test(name);

// Words that could put someone at risk, or shame them, if another person reads the paper.
const PRIVATE = /\b(?:drugs?|alcohol\w*|drink(?:s|ing|er)?|drunk|sober\w*|relapse\w*|detox\w*|rehab\w*|cannabis|weed|spice|crack|heroin|cocaine|methadone|needles?|addict\w*|gambl\w*|offen[cd]\w*|crim(?:e|es|inal)|arrest\w*|bail|court|prison|jail|custody|police|probation|refuge|injunction|solicitor|violen\w*|abus\w*|assault\w*|exploit\w*|traffick\w*|suicid\w*|self[- ]harm\w*|overdos\w*|depress\w*|bipolar|schizo\w*|psychos\w*|psychot\w*|ptsd|hiv|hepatitis|sexual\w*|pregnan\w*|asylum|immigration|deport\w*|evict\w*|rape\w*)\b/i;
// "" when a line may go on the sheet; otherwise why not: "private" | "staff" | "others". others: every other resident's name.
export function off(text, who = {}) {
  const t = String(text ?? "");
  if (PRIVATE.test(t)) return "private";
  const near = (who.others ?? []).filter((n) => t.includes(String(n).split(" ")[0])); // only the names that could match, so a long list stays fast
  return near.some((n) => t.includes(n)) ? "others" : keepOff(t, { ...who, others: near });
}

const low = (s) => String(s ?? "").trim().toLowerCase();
const firstOf = (r) => String(r.name ?? "").split(" ")[0];
const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
const tidy = (s) => String(s ?? "").replace(/\s+/g, " ").replace(/\s*\(\d+\)$/, "").replace(/[.\s]+$/, "").trim();
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
// A result in their words to them: "Applies for two jobs" or "Alex applied for two jobs" → "You applied for two jobs". Anything
// less sure is left as written: it may be something we did together, or not a verb ("Calls from the council stopped").
const PAST = { applies: "applied", pays: "paid", books: "booked", calls: "called", rings: "rang", goes: "went", makes: "made", opens: "opened", joins: "joined", starts: "started", finishes: "finished", attends: "attended", registers: "registered", cooks: "cooked", cleans: "cleaned", saves: "saved", fills: "filled", writes: "wrote", gets: "got", sets: "set", keeps: "kept", completes: "completed" };
export function youDid(t, first) {
  const s = String(t), bare = first && s.toLowerCase().startsWith(`${first.toLowerCase()} `) ? s.slice(first.length + 1) : s, w = bare.split(" ")[0], v = w.toLowerCase();
  const named = bare !== s, did = /\b(?:he|she|they|his|her|their)\b/i.test(bare) ? "" : named ? PAST[v] ?? (Object.values(PAST).includes(v) ? v : "") : /^(?:applies|attends|pays|joins|completes)$/.test(v) ? PAST[v] : "";
  return did ? toYou(`You ${did}${bare.slice(w.length)}`, first) : cap(toYou(s, first));
}
export const ukDay = (iso) => (iso ? new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "");

// What both sheets need: the notes that may be used, the filter, and how many lines it left off.
function source(r, { today, others = [], staff = [] }) {
  const all = sessions(r).filter((s) => s.date <= today), concern = all.filter((s) => hasConcern(r, s)), bad = new Set(concern.map((s) => s.id));
  const badSteps = new Set(concern.flatMap((s) => s.nextSteps.map((x) => low(x.text)))); // a step agreed on such a note is left out later too
  const flags = (r.flags ?? []).filter((f) => f.type === "safeguarding");
  // Open: a flag not closed yet, or a concern on a note of the last 90 days that has no flag saying it was closed.
  const open = flags.some((f) => f.status === "open") || concern.some((s) => days(s.date, today) <= 90 && !flags.some((f) => f.noteId === s.id));
  const first = firstOf(r), who = { first, staff: [r.worker, ...staff, ...new Set(all.map((s) => s.worker))].filter(Boolean), others };
  const left = new Map(), ok = (t) => { if (!off(t, who)) return true; left.set(low(t), tidy(t)); return false; }; // left: shown to the worker on the review screen only
  const hidden = (s) => bad.has(s.id) || [...s.risks, ...s.goals].some(privateArea);
  const used = all.filter((s) => s.type !== "Missed" && !hidden(s)), usable = new Set(used.map((s) => s.id));
  const events = stepEvents(r).filter((e) => usable.has(e.noteId) && !e.on.some(privateArea) && !badSteps.has(low(e.text)));
  const closed = new Set(actionState(r).filter((a) => a.status !== "open").map((a) => a.ref)); // done or dropped on the To do list
  const steps = openItems(r).filter((x) => x.noteId && usable.has(x.noteId) && !x.attempt && !badSteps.has(low(x.text)) && !closed.has(stepRef(x)) && !/^(?:the )?next (?:session|visit|contact)\b/i.test(x.text));
  return { all, used, usable, events, steps, first, who, left, ok, concern: open };
}

// Who does a step, in names: their first name, the worker's, or as written if it names no one else.
const whoFor = (x, r, ok) => { const t = String(x.who ?? "").trim(), f = firstOf(r); return !t ? "" : low(t) === low(r.name) || low(t) === low(f) ? f : ok(t) ? t.slice(0, MAX.who) : ""; };
// Open steps, soonest first. A date that has gone by is left blank for the worker and the resident to agree again.
const stepRows = (list, r, src, today) => list.filter((x) => x.text && src.ok(x.text)).map((x) => ({ what: cap(tidy(toYou(x.text, src.first))).slice(0, MAX.what), who: whoFor(x, r, src.ok), due: x.due >= today ? x.due : "", late: !!x.due && x.due < today }))
  .sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999"));

const head = (r, src, { today, provider = "", phone = "", office = "" }) => ({
  first: src.first, name: r.name, provider, date: today, language: sheetFacts(r).language, worker: r.worker ?? "", review: reviewQuarters(r, today).find((q) => q.due >= today)?.due ?? "",
  phone, office, concern: src.concern, covers: { from: src.used.map((s) => s.date).sort()[0] ?? "", to: src.used.map((s) => s.date).sort().at(-1) ?? "", notes: src.used.length } });

// ---------- Sheet 1: My Support Summary ----------
// opts: { today, others, staff, provider, phone, office, last } (last: the newest saved copy's sheet, so a card hidden before stays hidden).
export function buildSummary(r, opts) {
  const { today, last = null } = opts, src = source(r, opts), hist = scoreHistory(r, today);
  const risks = [...(r.risks ?? [])].sort((a, b) => isCurrent(b) - isCurrent(a) || b.score - a.score);
  const firstScore = (name) => { const h = hist.find((x) => x.date < today && x.risks.some((k) => k.name === name)); return h && days(r.moveIn, h.date) <= MOVE_IN_DAYS ? h.risks.find((k) => k.name === name).score : null; };
  const cards = AREAS.map((a) => {
    const risk = risks.find((k) => areaFor(k.name) === a.key && Number.isInteger(k.score)); // the one that needs most help now, against its own first score
    const now = risk ? battery(risk.score) : null, was = risk ? firstScore(risk.name) : null;
    const alone = risk && !privateArea(risk.name) ? goalStory(r, risk.name, src.events).alone.map((e) => tidy(toYou(e.text, src.first))).find((t) => t.length <= 55 && src.ok(t)) : "";
    return { key: a.key, label: a.label, icon: a.icon, now, then: was ? battery(was) : null, from: risk?.name ?? "", hide: !!last?.cards?.find((c) => c.key === a.key)?.hide,
      line: !now ? NOT_YET : alone ? `You did this on your own: ${/^[A-Z][a-z]/.test(alone) ? alone[0].toLowerCase() + alone.slice(1) : alone}.` : a.say[now <= 2 ? 0 : now === 3 ? 1 : 2] };
  });
  // Four quarters: up to two before this one, this one, then what is coming up.
  const cur = quarters(r.moveIn, today).at(-1).q, from = Math.max(1, cur - 2), reached = goalsReached(r), shown = new Set();
  const qs = Array.from({ length: 4 }, (_, i) => {
    const q = from + i, start = addMonths(r.moveIn, 3 * (q - 1)), end = new Date(Date.parse(addMonths(r.moveIn, 3 * q)) - DAY).toISOString().slice(0, 10), c = contactCounts({ ...r, notes: r.notes.filter((n) => n.date <= today) }, start, end);
    const won = src.used.filter((s) => s.outcome === "Outcome achieved" && s.date >= start && s.date <= end).map((s) => ({ date: s.date, text: [s.outcomeText, s.title].map(tidy).find((t) => t && t.length <= MAX.result && src.ok(t)) }));
    const goals = reached.filter((g) => g.date >= start && g.date <= end && !privateArea(g.text) && src.ok(g.text)).map((g) => ({ date: g.date, text: tidy(g.text) })).filter((g) => g.text.length <= MAX.result);
    const results = [...goals, ...won.filter((x) => x.text).sort((a, b) => b.date.localeCompare(a.date))].map((x) => youDid(x.text, src.first));
    const all = [...new Map(results.map((t) => [low(t), t])).values()], fresh = all.filter((t) => !shown.has(low(t))), top = (fresh.length ? fresh : all).slice(0, 3); // the same result is not said in every box, unless it is the only one
    if (q <= cur) top.forEach((t) => shown.add(low(t)));
    return { q, start, end, state: q < cur ? "Done" : q === cur ? "Now" : "Coming up", meet: c.meet, calls: c.calls, results: q > cur ? [] : top };
  });
  const goals = goalFacts(r, src).filter((g) => canShow(g, src)), booked = bookedVisit(r);
  const next = [...(booked && booked.date >= today ? [{ what: `Next visit${booked.time ? ` at ${booked.time}` : ""}`, who: [src.first, firstOf({ name: r.worker })].filter(Boolean).join(" and "), due: booked.date }] : []), ...stepRows(src.steps, r, src, today)].slice(0, 4);
  const soft = cards.filter((c) => c.now && c.now <= 3 && !c.hide).sort((a, b) => a.now - b.now).map((c) => AREAS.find((a) => a.key === c.key).tip);
  const j = suggestStep(r, src, cards, today);
  // The step the worker picked last time stays, unless the file now points further on.
  const kept = last?.stepBy && last.step >= j.step;
  return { kind: "summary", ...head(r, src, opts), step: kept ? last.step : j.step, stepBy: !!kept, stepWhy: kept ? "You picked this step last time." : j.why, cards, quarters: qs,
    goals: { done: goals.filter((g) => g.result).length, total: goals.length }, safe: [...new Set([...soft, ...TIPS])].slice(0, 3), steps: next, leftOut: [...src.left.values()], facts: cardFacts(r, src, cards) };
}

// Where they are on the journey, from facts on file. "My own home" is never suggested: only the worker knows that.
function suggestStep(r, src, cards, today) {
  if (!src.all.some((s) => s.type !== "Missed")) return { step: 0, why: "No visit is on file yet." };
  if (addMonths(r.moveIn, 3) > today) return { step: 1, why: `${src.first} moved in less than 3 months ago.` };
  const scored = cards.filter((c) => c.now);
  if (addMonths(r.moveIn, 6) <= today && scored.length >= 3 && scored.every((c) => c.now >= 4)) return { step: 3, why: "Every battery is nearly full or full." };
  return { step: 2, why: `${src.first} moved in 3 months ago or more, and is still building skills.` };
}

// True facts for the AI to reword on each card: steps they did and results with proof, already filtered. None from a private area.
const cardFacts = (r, src, cards) => Object.fromEntries(cards.filter((c) => c.now && !privateArea(c.from)).map((c) => {
  const ev = src.events.filter((e) => e.on.some((n) => areaFor(n) === c.key) && DONE.has(e.how)).toReversed(), won = src.used.filter((s) => s.outcome === "Outcome achieved" && s.risks.some((n) => areaFor(n) === c.key)).toReversed();
  return [c.key, { alone: ev.some((e) => e.how === "alone"), list: [...new Set([...ev.map((e) => `${tidy(e.text)} (${e.how === "alone" ? "on their own" : "with help"})`), ...won.map((s) => tidy(s.outcomeText || s.title))].filter((t) => src.ok(t)))].slice(0, 3) }];
}));

// ---------- Goals: both sheets ----------
// Each goal with the sessions on it. A goal no session names is matched to a risk (its own on the plan, else the one in the same
// area), but only when no other goal points to that risk, so one result is never counted for two goals.
function goalFacts(r, src) {
  const done = goalsReached(r), now = goalList(r).filter((g) => !done.some((d) => d.text === g.text)), names = (r.risks ?? []).map((k) => k.name);
  const direct = (t) => src.used.some((s) => s.goals.includes(t) || s.risks.includes(t));
  const riskOf = (g) => (names.includes(g.risk) ? g.risk : names.filter((n) => areaFor(n) && areaFor(n) === areaFor(g.text)).length === 1 ? names.find((n) => areaFor(n) === areaFor(g.text)) : "");
  const list = [...now.map((g) => ({ ...g, done: "" })), ...done.toReversed().map((g) => ({ ...g, done: g.date }))];
  const claims = list.filter((g) => !direct(g.text)).map(riskOf), named = new Set(list.map((g) => g.text)); // work done on a goal by name is that goal's only
  return list.map((g) => {
    const via = direct(g.text) ? g.text : claims.filter((c) => c && c === riskOf(g)).length === 1 ? riskOf(g) : "";
    const mine = (names_) => via && names_.includes(via) && (via === g.text || !names_.some((n) => named.has(n)));
    const on = src.used.filter((s) => mine([...s.risks, ...s.goals])), ev = src.events.filter((e) => mine(e.on));
    return { ...g, via, on, ev, private: [g.text, g.risk, via].some((t) => t && privateArea(t)), result: !!g.done || on.some((s) => s.outcome === "Outcome achieved") };
  });
}

// A private goal is on neither sheet, not even in the count: a number that does not match would raise the question.
const canShow = (g, src) => { if (!g.private) return src.ok(g.text) || !!(g.words && src.ok(g.words)); src.left.set(low(g.text), tidy(g.text)); return false; };

// ---------- Sheet 2: My Goals ----------
export const MARKS = ["Started", "Did it with help", "Did it on my own", "Real result", "Goal done"];
export function buildGoals(r, opts) {
  const { today, last = null } = opts, src = source(r, opts), all = goalFacts(r, src);
  const goals = all.filter((g) => canShow(g, src)).map((g) => {
    const story = g.via ? goalStory(r, g.via, g.ev) : null, start = g.on.map((s) => s).sort((a, b) => a.date.localeCompare(b.date))[0], title = tidy(start?.title);
    const own = g.words && src.ok(g.words) ? String(g.words).trim().replace(/^["“]([^"“”]*)["”]$/, "$1") : "";
    const next = !g.done && story ? stepRows(src.steps.filter((x) => g.on.some((s) => s.id === x.noteId)), r, src, today)[0] : null;
    return { text: src.ok(g.text) ? tidy(g.text).slice(0, MAX.goal) : "", own, why: last?.goals?.find((x) => x.text === tidy(g.text))?.why ?? "",
      start: start ? `We started on ${ukDay(start.date)}.${title && title.length <= 60 && low(title) !== low(g.via) && src.ok(title) ? ` ${cap(title)}.` : ""}` : "",
      alone: [...new Set((story?.alone ?? []).map((e) => cap(tidy(toYou(e.text, src.first)))).filter((t) => t.length <= MAX.alone && src.ok(t)))].slice(0, 2),
      next: next ?? { what: "", who: "", due: "" }, done: g.done, marks: [g.on.length > 0, g.ev.some((e) => ["together", "worker", "done"].includes(e.how)), g.ev.some((e) => e.how === "alone"), g.on.some((s) => s.outcome === "Outcome achieved"), !!g.done] };
  });
  // Their own words for the top of the sheet: the goal in the needs assessment, else what they said at the last signed review.
  const said = [sheetFacts(r).goal, ...(r.reviews ?? []).filter((v) => v.signedAt).toReversed().map((v) => v.words?.find((w) => w.question === QUESTIONS[3])?.answer)].find((t) => t && t.length <= MAX.goal && src.ok(t)) ?? "";
  return { kind: "goals", ...head(r, src, opts), said, goals, leftOut: [...src.left.values()] };
}
export const buildSheet = (kind, r, opts) => (kind === "goals" ? buildGoals(r, opts) : buildSummary(r, opts));

// ---------- The AI's part: short lines only ----------
// What it is given: the lines code made and the true facts behind them. No name, no score, no date, nothing private.
export const aiInput = (x) => `CARDS: ${JSON.stringify(x.cards.filter((c) => c.now && !c.hide && !privateArea(c.from)).map((c) => ({ key: c.key, about: c.label, how: c.now <= 2 ? "we do this together" : c.now === 3 ? "does some of this with help" : "does this well", better: !!c.then && c.now > c.then, facts: x.facts?.[c.key]?.list ?? [], line: c.line })))}
RESULTS: ${JSON.stringify(x.quarters.flatMap((q, i) => q.results.map((text, k) => ({ id: `${i}.${k}`, text }))))}
REMINDERS: ${JSON.stringify(x.safe.map((text, i) => ({ id: String(i), text })))}`;

const STARTS = new Set("you your we this it well keep great good nice doing each every small now try take ask call rest go tell talk open bring write read make use plan today some with when if in get got did made paid joined started finished went found booked sent set cooked cleaned saved filled wrote learned practised".split(" "));
const NUMBER = /\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|fifty|hundred|thousand|twice|half|percent)\b/gi;
const WHEN = /\b(?:january|february|march|april|june|july|august|september|october|november|december|monday|tuesday|wednesday|thursday|friday|saturday|sunday|today|tomorrow|tonight|yesterday|(?:next|last|this) (?:week|month|year)|soon)\b/gi;
const SERVICE = /\b(?:nhs|gp|doctors?|nurse|hospital|clinic|pharmacy|samaritans|shelter|mind|citizens advice|job ?centre|council|college|food ?bank|library|charity|helpline|hotline|support group|counsell\w*|therap\w*|benefits?|universal credit|pip|app|website|online)\b/gi;
// A line the AI wrote may be used only if it adds nothing: every number, date, name, place and service in it must be in src.
export function lineOk(line, src, { who = {}, max = MAX.line, alone = false, better = false } = {}) {
  const t = String(line ?? "").trim(), low_ = low(src), known = new Set(low_.match(/[\p{L}\d']+/gu) ?? []), words = t.match(/[\p{L}\d']+/gu) ?? [];
  if (!t || t.length > max || words.length > 14 || /[<>[\]{}"“”@/\\\n]|https?|www\./i.test(t)) return false;
  if ((t.match(/\d+/g) ?? []).some((n) => !known.has(n))) return false;
  for (const re of [NUMBER, WHEN, SERVICE]) if ((t.match(re) ?? []).some((w) => !low_.includes(low(w)))) return false;
  // A capital letter may be a name or a place: it must be in the facts, or start a sentence with an everyday word.
  for (const m of t.matchAll(/\p{Lu}[\p{L}']*/gu)) if (m[0] !== "I" && !known.has(low(m[0])) && !(/(?:^|[.!?]\s+)$/.test(t.slice(0, m.index)) && STARTS.has(low(m[0])))) return false;
  if (words.some((w) => w.length > 11 && !known.has(low(w)))) return false; // long words are hard to read
  if (/\b(?:he|she|him|her|his|hers|they|them|their)\b/i.test(t)) return false; // it speaks to them, about them
  if (!alone && /\b(?:on your own|by yourself|alone|independent\w*|without help)\b/i.test(t)) return false;
  if (!better && /\b(?:better|improv\w*|stronger|more than before|progress)\b/i.test(t)) return false;
  return !off(t, who);
}
// The AI's reply put onto the sheet. Returns { sheet, used, failed }: a line that fails its check keeps the words code made.
export function applyLines(x, ai, who = {}) {
  const s = structuredClone(x), byId = (list, id) => (Array.isArray(list) ? list : []).find((y) => String(y?.id ?? y?.key) === id)?.line;
  let used = 0, failed = 0;
  const swap = (was, now, src, o) => { if (now == null) return was; if (lineOk(now, `${src} ${was}`, { who, ...o })) { used++; return String(now).trim(); } failed++; return was; };
  for (const c of s.cards) if (c.now && !c.hide && !privateArea(c.from)) { const f = s.facts?.[c.key] ?? { list: [] }; c.line = swap(c.line, byId(ai?.cards, c.key), `${c.label} ${f.list.join(" ")}`, { alone: f.alone, better: !!c.then && c.now > c.then }); }
  s.quarters.forEach((q, i) => { q.results = q.results.map((t, k) => swap(t, byId(ai?.results, `${i}.${k}`), t, { max: MAX.result })); });
  s.safe = s.safe.map((t, i) => swap(t, byId(ai?.reminders, String(i)), t, { max: MAX.safe }));
  return { sheet: s, used, failed };
}

// ---------- Words the worker can change ----------
// Every changeable line: { path, label, text, max, group, take } (take: what "Take off" removes; "" when it can't be taken off).
export function linesOf(x) {
  const out = [], add = (group, path, label, text, max, take = path) => out.push({ group, path, label, text: text ?? "", max, take });
  if (x.kind === "summary") {
    x.cards.forEach((c, i) => { if (!c.hide) add("How I am doing", `cards.${i}.line`, c.label, c.line, MAX.line, `cards.${i}`); });
    x.quarters.forEach((q, i) => q.results.forEach((t, k) => add("My support, every 3 months", `quarters.${i}.results.${k}`, `Result, months ${q.q * 3 - 2} to ${q.q * 3}`, t, MAX.result)));
    x.safe.forEach((t, i) => add("Staying safe and well", `safe.${i}`, "Reminder", t, MAX.safe));
    x.steps.forEach((s, i) => { add("My next steps", `steps.${i}.what`, "What", s.what, MAX.what, `steps.${i}`); add("My next steps", `steps.${i}.who`, "Who", s.who, MAX.who, ""); add("My next steps", `steps.${i}.due`, "By when", s.due, 10, ""); });
  } else {
    if (x.said) add("In my own words", "said", "Their words, exactly as recorded", x.said, 0);
    x.goals.forEach((g, i) => { const h = `Goal ${i + 1}`;
      if (g.own) add(h, `goals.${i}.own`, "Their words, exactly as recorded", g.own, 0);
      add(h, `goals.${i}.text`, "Goal", g.text, MAX.goal, `goals.${i}`); add(h, `goals.${i}.why`, "Why it matters to me", g.why, MAX.why, ""); add(h, `goals.${i}.start`, "Where I started", g.start, MAX.start, "");
      g.alone.forEach((t, k) => add(h, `goals.${i}.alone.${k}`, "What I can do on my own now", t, MAX.alone));
      if (!g.done) { add(h, `goals.${i}.next.what`, "My next small step", g.next.what, MAX.what, ""); add(h, `goals.${i}.next.who`, "Who", g.next.who, MAX.who, ""); add(h, `goals.${i}.next.due`, "By when", g.next.due, 10, ""); } });
  }
  add("Need help?", "phone", "Support worker's phone", x.phone, MAX.phone, ""); add("Need help?", "office", "Office phone", x.office, MAX.phone, "");
  return out;
}
const walk = (x, path) => { const keys = path.split("."), end = keys.pop(); return [keys.reduce((o, k) => o?.[k], x), end]; };
export const setLine = (x, path, value) => { const s = structuredClone(x), [o, k] = walk(s, path); o[k] = value; return s; };
// Take a line off. A card is hidden (and stays hidden next time); a list line goes; anything else is left blank.
export function takeOff(x, path) {
  const s = structuredClone(x), [o, k] = walk(s, path);
  if (/^cards\.\d$/.test(path)) o[k].hide = true; else if (Array.isArray(o)) o.splice(+k, 1); else o[k] = "";
  return s;
}
// Lines that must not go on paper: [{ label, text, why }]. "others" is only a warning (the worker may have a reason); the rest are refused.
export const problems = (x, who) => linesOf(x).filter((l) => l.text && !/\.(?:due|who)$|^(?:phone|office)$/.test(l.path)).map((l) => ({ label: l.label, text: l.text, why: off(l.text, who) })).filter((l) => l.why);

// A sheet from the browser, cut to the shape a sheet has, so what is kept on file is only ever a sheet. null if it isn't one.
export function cleanSheet(x) {
  const s = (v, n) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n), n = (v, a, b) => (Number.isInteger(v) && v >= a && v <= b ? v : null), d = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v ?? "") ? v : ""), arr = (a, m) => (Array.isArray(a) ? a.slice(0, m) : []);
  if (!TITLES[x?.kind]) return null;
  const step = (y) => ({ what: s(y?.what, MAX.what), who: s(y?.who, MAX.who), due: d(y?.due) });
  const base = { kind: x.kind, first: s(x.first, 80), name: s(x.name, 80), provider: s(x.provider, 80), date: d(x.date), language: s(x.language, 30), worker: s(x.worker, 80), review: d(x.review), phone: s(x.phone, MAX.phone), office: s(x.office, MAX.phone),
    covers: { from: d(x.covers?.from), to: d(x.covers?.to), notes: n(x.covers?.notes, 0, 1e5) ?? 0 } };
  if (x.kind === "goals") return { ...base, said: String(x.said ?? "").slice(0, MAX.goal), goals: arr(x.goals, 40).map((g) => ({ text: s(g?.text, MAX.goal), own: String(g?.own ?? "").slice(0, 400), why: s(g?.why, MAX.why), start: s(g?.start, MAX.start), alone: arr(g?.alone, 2).map((t) => s(t, MAX.alone)), next: step(g?.next), done: d(g?.done), marks: MARKS.map((_, i) => g?.marks?.[i] === true) })) };
  return { ...base, step: n(x.step, 0, 4) ?? 0, stepBy: x.stepBy === true, cards: AREAS.map((a) => { const c = arr(x.cards, 6).find((y) => y?.key === a.key) ?? {}; return { key: a.key, label: a.label, icon: a.icon, now: n(c.now, 1, 5), then: n(c.then, 1, 5), line: s(c.line, MAX.line), hide: c.hide === true }; }),
    quarters: arr(x.quarters, 4).map((q) => ({ q: n(q?.q, 1, 200) ?? 1, start: d(q?.start), end: d(q?.end), state: ["Done", "Now"].includes(q?.state) ? q.state : "Coming up", meet: n(q?.meet, 0, 1e4) ?? 0, calls: n(q?.calls, 0, 1e4) ?? 0, results: arr(q?.results, 3).map((t) => s(t, MAX.result)) })),
    goals: { done: n(x.goals?.done, 0, 999) ?? 0, total: n(x.goals?.total, 0, 999) ?? 0 }, safe: arr(x.safe, 3).map((t) => s(t, MAX.safe)), steps: arr(x.steps, 4).map(step) };
}
