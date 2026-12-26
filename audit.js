// Support Audit rule engine: the factual checks, in plain code so they never guess. Claude can never overrule these.
import { sessions } from "./public/timeline.js";
import { quarters, addMonths } from "./public/plan.js";
import { formLabel } from "./public/formtypes.js";
import { planOverdue, recycledOutcomes, onTime, hoursMins, signTarget } from "./public/timeline.js";
import { classify } from "./public/rmstypes.js";
import { worryLines } from "./public/aicore.js";

// Every threshold in one place.
export const SETTINGS = {
  copyShare: 0.85, // share of 5-word phrases found in an earlier note
  phrase: 5,
  minPhrases: 6, // notes shorter than this many phrases are not checked for copying
  noRecordDays: 14,
  raDays: 42, // first risk assessment due within this many days of move-in
  reviewMonths: 3,
  redoMonths: 12,
  lateDays: 14,
  sittingNotes: 4,
  inPersonDays: 14,
  disclosureDays: 7,
  highRisk: 5,
  writers: 3,
  oneLinerRepeats: 5,
  shortWords: 20,
  riskJump: 3,
  contactWeeks: 12,
  welfareShare: 0.5, // a log where more than half the entries are Welfare Checks
  welfareMin: 4, // only judged once there are this many entries
  followUpDays: 7, // a Safeguarding or Incident entry needs another entry within this many days
  promptChars: 300000,
};

// code: [severity, score area it counts against]
export const RULES = {
  beforeSession: ["Critical", "honestRecords"], afterRequest: ["Critical", "honestRecords"], assessmentAfterRequest: ["Critical", "riskAssessed"],
  proofChanged: ["Critical", "outcomeBased"], otherResident: ["Critical", "honestRecords"], copied: ["Critical", "honestRecords"],
  noRecords: ["Critical", "supportDelivered"], aiLink: ["Critical", "honestRecords"], password: ["Critical", "honestRecords"],
  noRA: ["High", "riskAssessed"], undatedRA: ["High", "riskAssessed"], lateRA: ["High", "riskAssessed"], reviewOverdue: ["High", "riskAssessed"], notRedone: ["High", "riskAssessed"],
  blankScores: ["High", "riskAssessed"], late: ["High", "honestRecords"], batch: ["High", "honestRecords"], noInPerson: ["High", "supportDelivered"],
  disclosure: ["High", "riskAssessed"], future: ["High", "honestRecords"], noPlan: ["High", "riskAssessed"], oldPlan: ["High", "riskAssessed"], recycled: ["High", "outcomeBased"],
  noSupport: ["High", "supportDelivered"], noFollowUp7: ["High", "riskAssessed"], mostlyWelfare: ["Medium", "supportDelivered"],
  sharedLogin: ["Medium", "honestRecords"], manyWriters: ["Medium", "personCentred"], noWorker: ["Medium", "supportDelivered"],
  signedLate: ["Medium", "honestRecords"], outOfOrder: ["Medium", "honestRecords"], noAuthor: ["Medium", "honestRecords"], oneLiner: ["Medium", "personCentred"],
  short: ["Medium", "outcomeBased"], tenancy: ["Medium", "honestRecords"], riskJump: ["Medium", "riskAssessed"], idInProofs: ["Medium", "honestRecords"],
};
export const AREAS = { riskAssessed: "Risk assessed", personCentred: "Person-centred", supportDelivered: "Support delivered", outcomeBased: "Outcome-based", honestRecords: "Honest records" };
const ORDER = { Critical: 0, High: 1, Medium: 2 };
// Where to look for findings that do not come from one note, so every finding names its evidence.
// Rules check the form TYPE; the label names it in the resident's provider's own code, e.g. "Risk assessment (WR-9)".
const RA = ["noRA", "undatedRA", "lateRA", "notRedone", "reviewOverdue", "blankScores", "noPlan", "oldPlan", "riskJump"];
const DOC_SOURCE = {
  assessmentAfterRequest: "Uploaded risk assessments", noRecords: "Session notes (none in that period)", noInPerson: "Session notes: contact type of each one in that period",
  manyWriters: "Author of each note", noWorker: "Resident profile", noSupport: "Support type of each entry, week by week", mostlyWelfare: "Support type of each entry" };

const DAY = 864e5;
const ISO = new Map(); // day number -> "YYYY-MM-DD": the audits ask for the same few hundred days millions of times
const iso = (t) => { const k = Math.floor(t / DAY); let d = ISO.get(k); if (d === undefined) ISO.set(k, (d = new Date(t).toISOString().slice(0, 10))); return d; };
const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
const plus = (d, n) => iso(Date.parse(d) + n * DAY);
const FMT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }); // made once: toLocaleDateString builds one per call
const FMTS = new Map(); // and each date is formatted once
export const fmt = (d) => { const k = d.slice(0, 10); let s = FMTS.get(k); if (s === undefined) { const t = new Date(`${k}T00:00:00Z`); s = Number.isNaN(t.getTime()) ? "Invalid Date" : FMT.format(t); if (FMTS.size > 1e5) FMTS.clear(); FMTS.set(k, s); } return s; };
const reEsc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const words = (t) => t.toLowerCase().replace(/[^a-z0-9']+/g, " ").trim().split(" ").filter(Boolean);
const s = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const wrote = (n) => (n.recordedOn ?? n.created ?? n.createdAt ?? n.date).slice(0, 10);
const source = (n) => `Note for ${fmt(n.date)} (written ${fmt(wrote(n))}${n.worker ? ` by ${n.worker}` : ", no author"})`;
// Up to 12 words around the first match (or the start): evidence quotes stay under 15 words.
export function quote(text, re) {
  const at = re ? Math.max(0, text.search(re)) : 0, list = text.split(/\s+/);
  const i = text.slice(0, at).split(/\s+/).length - 1, from = Math.max(0, i - 4), cut = list.slice(from, from + 12);
  const out = cut.join(" ");
  return `${from ? "…" : ""}${out.slice(0, 120)}${from + 12 < list.length || out.length > 120 ? "…" : ""}`;
}

const AI_LINK = /chatgpt\.com|chat\.openai\.com|claude\.ai|gemini\.google\.com|g\.co\/gemini|bard\.google\.com/i;
const PASSWORD = /\b(password|passcode|pwd|pin)\b\s*(?:is|was|:|=|-)\s*\S+/i;
const DISCLOSURE = /low mood|depress|self[- ]?harm|suicid|kill (?:my|him|her)self|overdose|no food|not eaten|hungry|abuse|assault|hit (?:me|her|him)|threat|exploit|cuckoo|relapse|domestic/i;
const RESPONSE = /refer|signpost|safeguard|alert|\bGP\b|crisis|risk assessment|\b[A-Z]{1,5}-\d{1,3}\b|reported|food ?bank|voucher|manager|on-call|111|999/i;
// "Safeguarding check: no concerns today" is in every signed note: it is not a response to a disclosure, so it is taken out before RESPONSE is tested.
const NO_CONCERN = /safeguarding check:?\s*(?:no(?:ne)?(?: safeguarding)? (?:concerns?|worries)(?: (?:today|raised|noted))?|none)|no safeguarding (?:concerns?|worries|issues?)(?: (?:today|raised|noted|were raised))?/gi;
const responds = (t) => RESPONSE.test(String(t).replace(NO_CONCERN, ""));
const SHARED = /^(office|admin|staff|team|support|user|reception|shared|test|login)\b/i;
const ID_OR_LOGIN = /password|login|passport|driving licen[cs]e|bank statement|\bpin\b|birth certificate|national insurance|\bid card\b/i;

// Gaps of N+ days with no date in `dates` between from and to (both ends count as open).
function gapsOver(dates, from, to, min) {
  const list = [plus(from, -1), ...dates.filter((d) => d >= from && d <= to).sort(), plus(to, 1)], out = [];
  for (let i = 1; i < list.length; i++) {
    const without = days(list[i - 1], list[i]) - 1;
    if (without >= min) out.push({ from: plus(list[i - 1], 1), to: plus(list[i], -1), days: without });
  }
  return out;
}

// Risk assessment dates: uploaded risk assessments, else the date written on the risk assessment summary on file.
const raDates = (r) => {
  const up = (r.assessments ?? []).filter((a) => a.riskForm !== false).map((a) => a.date); // a support plan on its own is not a risk assessment
  const doc = r.documents?.risk?.match(/\((\d{1,2} \w{3,9} \d{4})/)?.[1];
  return [...(doc ? [iso(Date.parse(`${doc} UTC`))] : []), ...up].sort();
};

const phraseSet = (t) => { const w = words(t), out = new Set(); for (let i = 0; i + SETTINGS.phrase <= w.length; i++) out.add(w.slice(i, i + SETTINGS.phrase).join(" ")); return out; };
// A note's phrases, worked out once per note (every file's copy check reads every other note's phrases). Read only.
const PHRASES = new WeakMap();
const phrasesOf = (n) => { const c = PHRASES.get(n); if (c?.text === n.text && c.size === SETTINGS.phrase) return c.p; const p = phraseSet(n.text); PHRASES.set(n, { text: n.text, size: SETTINGS.phrase, p }); return p; };
// A resident's first name and lower-case name, worked out once (each is read for every note that could name them).
const NAMES = new WeakMap();
const nameParts = (o) => { let x = NAMES.get(o); if (x?.name !== o.name) NAMES.set(o, (x = { name: o.name, firstName: o.name.split(" ")[0], lowName: o.name.toLowerCase(), start: o.name.toLowerCase().split(" ").slice(0, 2).join(" ") })); return x; };
// "\bSam\b" for each first name, made once.
const WORD_RE = new Map();
const wordRe = (w) => { let re = WORD_RE.get(w); if (!re) { if (WORD_RE.size > 1e5) WORD_RE.clear(); WORD_RE.set(w, (re = new RegExp(`\\b${reEsc(w)}\\b`))); } return re; };
const listPush = (m, k, v) => { const l = m.get(k); l ? l.push(v) : m.set(k, [v]); };
// Everyone on the books ([{ name, notes }]), indexed once so each file's "names another resident" and "copied" checks
// look up only the residents and notes that could match, not all of them (that was O(n²) with thousands of tenants).
// Pass { crowd, skip: i } as checkFile's `others` to check list[i]'s file against everyone else. Results are the same as the plain list.
export function crowd(list) {
  const lower = new Map(), exact = new Map(), odd = [];
  list.forEach((o, i) => {
    const first = o.name.split(" ")[0];
    // A first word of plain letters/digits followed by more name: findable through the words of the note. Anything else is always checked.
    if (!/^\w+$/.test(first) || !o.name.includes(" ")) return odd.push(i);
    listPush(lower, first.toLowerCase(), i);
    listPush(exact, first, i);
  });
  return { list, lower, exact, odd, longest: Math.max(0, ...[...lower.keys()].map((k) => k.length)), pool: null };
}
// The other residents a note could name, in list order: the full name in any case ends its first word at a space, so that word
// is the end of a word in the note; the first name on its own is a whole word.
function named({ crowd: c, skip }, text) {
  const hits = new Set(c.odd);
  for (const w of text.toLowerCase().match(/\w+/g) ?? []) for (let k = Math.max(0, w.length - c.longest); k < w.length; k++) for (const i of c.lower.get(w.slice(k)) ?? []) hits.add(i);
  for (const w of text.match(/\w+/g) ?? []) for (const i of c.exact.get(w) ?? []) hits.add(i);
  hits.delete(skip);
  return [...hits].sort((a, b) => a - b).map((i) => c.list[i]);
}
// Every other resident's note with its phrases, in list order, and which notes hold each phrase. Built once per crowd.
const poolOf = (c) => {
  if (c.pool?.size === SETTINGS.phrase) return c.pool;
  const entries = [], by = new Map();
  c.list.forEach((o, i) => { for (const n of o.notes) { const e = { n, who: o.name, p: phrasesOf(n), i }; for (const x of e.p) listPush(by, x, entries.length); entries.push(e); } });
  return (c.pool = { size: SETTINGS.phrase, entries, by });
};
// Other residents' notes written by `upTo` that could share copyShare of `mine`, in list order. Any such note shares at least
// one of the (size - need + 1) rarest phrases, so only those phrases' notes are walked, merged in order.
function* copyCandidates({ crowd: c, skip }, mine, upTo) {
  const { entries, by } = poolOf(c), m = mine.size;
  let need = Math.ceil(SETTINGS.copyShare * m);
  while (need > 0 && (need - 1) / m >= SETTINGS.copyShare) need--;
  while (need <= m && need / m < SETTINGS.copyShare) need++;
  if (need > m) return;
  const lists = need <= 0 ? [entries.map((_, k) => k)] : [...mine].map((x) => by.get(x) ?? []).sort((a, b) => a.length - b.length).slice(0, m - need + 1);
  const at = lists.map(() => 0);
  let last = -1;
  for (;;) {
    let k = -1;
    for (let j = 0; j < lists.length; j++) if (at[j] < lists[j].length && (k < 0 || lists[j][at[j]] < lists[k][at[k]])) k = j;
    if (k < 0) return;
    const id = lists[k][at[k]++];
    if (id === last) continue;
    last = id;
    const e = entries[id];
    if (e.i !== skip && wrote(e.n) <= upTo) yield e;
  }
}

// r: resident with proofs (uploaded ones carry sha256 and verified), assessments and baseline from the store.
// notes: all their notes (oldest first as stored). others: [{ name, notes }].
// opts: { today, requestDate, claimFrom, claimTo }
export function checkFile(r, notes, others, opts = {}) {
  const today = opts.today ?? iso(Date.now()), C = SETTINGS, findings = [], raLabel = formLabel("risk", r.formSet);
  const claimFrom = opts.claimFrom || r.moveIn, claimTo = [opts.claimTo || today, today].sort()[0], req = opts.requestDate || "";
  const add = (code, title, detail, n, re, severity, date) =>
    findings.push({ code, severity: severity ?? RULES[code][0], area: RULES[code][1], title, detail, quote: n ? quote(n.text, re) : "", source: n ? source(n) : RA.includes(code) ? raLabel : DOC_SOURCE[code] ?? "", noteId: n?.id ?? "", date: date ?? n?.date ?? "" });
  const cw = others?.crowd ? others : { crowd: crowd(others), skip: -1 }; // the other residents, indexed (see crowd)
  const byWritten = [...notes].sort((a, b) => (a.createdAt ?? wrote(a)).localeCompare(b.createdAt ?? wrote(b)));
  const kinds = new Map(notes.map((n) => [n, classify(n)]));
  const real = notes.filter((n) => kinds.get(n).kind !== "missed"), support = notes.filter((n) => kinds.get(n).kind === "support");

  // ---- Critical ----
  for (const n of notes) {
    if (wrote(n) < n.date) add("beforeSession", "Note written before the session", `The note for ${fmt(n.date)} was written on ${fmt(wrote(n))}, ${s(days(wrote(n), n.date), "day")} before the session.`, n);
    if (req && n.date <= req && (n.created ?? wrote(n)) > req) add("afterRequest", "Note written after the records were requested", `Records were requested on ${fmt(req)}. The note for ${fmt(n.date)} was written on ${fmt(n.created ?? wrote(n))}.`, n); // sent after the request, even if recorded offline before it
    if (AI_LINK.test(n.text)) add("aiLink", "AI chat link in a note", `The note for ${fmt(n.date)} contains a link to an AI chat tool.`, n, AI_LINK);
    if (PASSWORD.test(n.text)) add("password", "Password in a note", `The note for ${fmt(n.date)} records a password or PIN. Passwords must never be kept in notes.`, n, PASSWORD);
    const low = n.text.toLowerCase(), selfNames = [r.name.split(" ")[0], String(n.worker ?? "").split(" ")[0]], has = new Map();
    // Many residents share a first and last name ("Sam Example 12", "Sam Example 40"): their shared start is looked for once per note.
    const holds = (part) => { let x = has.get(part); if (x === undefined) has.set(part, (x = low.includes(part))); return x; };
    for (const o of named(cw, n.text)) {
      // Full name in any case, or the first name as a capitalised word (3+ letters, not this resident's or the note's worker's own).
      const { firstName, lowName, start } = nameParts(o);
      if ((holds(start) && low.includes(lowName)) || (firstName.length >= 3 && !selfNames.includes(firstName) && wordRe(firstName).test(n.text)))
        add("otherResident", "Another resident named in a note", `The note for ${fmt(n.date)} names ${o.name}, who lives elsewhere on the books.`, n, new RegExp(`${reEsc(o.name)}|\\b${reEsc(firstName)}\\b`, "i"));
    }
  }
  for (const a of r.assessments ?? []) if (req && a.date > req) add("assessmentAfterRequest", "Assessment uploaded after the records were requested", `Records were requested on ${fmt(req)}. A risk assessment was uploaded on ${fmt(a.date)}.`, null);
  for (const p of (r.proofs ?? []).filter((p) => p.sha256 && !p.verified))
    findings.push({ code: "proofChanged", severity: "Critical", area: "outcomeBased", title: "Proof changed since upload", detail: `"${p.name}" (uploaded ${fmt(p.date)} by ${p.by}) no longer matches the fingerprint taken at upload, or is missing.`, quote: "", source: `Proof: ${p.name}` });

  // Copied: 85%+ of a note's 5-word phrases already in an earlier note (this file, or another resident's).
  const own = byWritten.map((x) => ({ n: x, who: "", p: phrasesOf(x) }));
  byWritten.forEach((n, i) => {
    const mine = own[i].p;
    if (mine.size < C.minPhrases) return;
    let best = null;
    const consider = (e) => {
      const share = [...mine].filter((x) => e.p.has(x)).length / mine.size;
      if (share >= C.copyShare && (!best || share > best.share)) best = { ...e, share };
      return share;
    };
    own.slice(0, i).forEach(consider);
    // Then other residents' notes, oldest-listed first, as before; only notes sharing a phrase with this one can reach copyShare.
    for (const e of copyCandidates(cw, mine, wrote(n))) if (consider(e) === 1) break; // nothing later can beat 100%
    if (best) add("copied", "Note copied from an earlier note", `${Math.round(best.share * 100)}% of the wording of the note for ${fmt(n.date)} is the same as ${best.who ? `a note on ${best.who}'s file` : "the earlier note"} for ${fmt(best.n.date)}.`, n);
  });

  for (const g of gapsOver(notes.map((n) => n.date), [claimFrom, r.moveIn].sort()[1], claimTo, C.noRecordDays))
    add("noRecords", `No records for ${g.days} days`, `Nothing is recorded from ${fmt(g.from)} to ${fmt(g.to)} (${s(g.days, "day")}) in the claim period.`, null, null, undefined, g.from);

  // ---- High ----
  const ra = raDates(r);
  if (!r.risks?.length) add("noRA", "No risk assessment on file", "There are no scored risks on file, so support cannot be shown to follow assessed need.", null);
  if (r.risks?.length && !ra.length) add("undatedRA", "Risk assessment has no date", `The ${raLabel.replace(/^R/, "r")} on file has no date, so it cannot be shown that it was done within 6 weeks of move-in or reviewed every 3 months.`, null);
  if (ra[0] && days(r.moveIn, ra[0]) > C.raDays) add("lateRA", "Risk assessment done late", `The first risk assessment is dated ${fmt(ra[0])}, ${days(r.moveIn, ra[0])} days after move-in on ${fmt(r.moveIn)} (should be within ${C.raDays}).`, null);
  const lastRa = ra.at(-1);
  if (lastRa && addMonths(lastRa, C.redoMonths) < today) add("notRedone", "Risk assessment not redone in 12 months", `The last risk assessment is dated ${fmt(lastRa)}. It was due to be redone by ${fmt(addMonths(lastRa, C.redoMonths))}.`, null);
  else if (lastRa && addMonths(lastRa, C.reviewMonths) < today) add("reviewOverdue", "3-month review overdue", `The last risk assessment is dated ${fmt(lastRa)}. The review was due by ${fmt(addMonths(lastRa, C.reviewMonths))}.`, null);
  const blank = (r.risks ?? []).filter((k) => typeof k.score !== "number" || Number.isNaN(k.score));
  if (blank.length) add("blankScores", "Risks with no score", `${blank.map((k) => k.name).join(", ")} ${blank.length === 1 ? "has" : "have"} no score.`, null);
  const late = notes.filter((n) => days(n.date, wrote(n)) >= C.lateDays);
  if (late.length) add("late", `${s(late.length, "note")} entered ${C.lateDays}+ days late`, late.map((n) => `${fmt(n.date)} written ${fmt(wrote(n))} (${days(n.date, wrote(n))} days)`).join("; ") + ".", late[0]);
  // Signed within the session and write-up time (Settings): counted under Honest records, Medium only, so never a RED on its own.
  const timed = notes.filter((n) => n.signedMins != null), overTime = timed.filter((n) => !onTime(n));
  if (overTime.length) add("signedLate", `${overTime.length} of ${timed.length} sessions signed over ${hoursMins(signTarget(overTime[0]))} after the start`, `${timed.length - overTime.length} of ${timed.length} sessions with a start time were signed on time. Over: ${overTime.map((n) => `${fmt(n.date)} (${hoursMins(n.signedMins)})`).join("; ")}.`, overTime[0]);
  const byDay = Object.groupBy(notes, wrote);
  for (const [day, list] of Object.entries(byDay)) if (list.length >= C.sittingNotes)
    add("batch", `${list.length} notes written in one sitting`, `${list.length} notes were written on ${fmt(day)}, for sessions on ${list.map((n) => fmt(n.date)).join(", ")}.`, list[0], null, undefined, day);
  const list = sessions({ ...r, notes, proofs: r.proofs ?? [] });
  const f2f = list.filter((x) => x.type === "Face to face").map((x) => x.date);
  for (const g of gapsOver(f2f, [claimFrom, r.moveIn].sort()[1], claimTo, C.inPersonDays)) {
    const inGap = list.filter((x) => x.date >= g.from && x.date <= g.to), missed = inGap.filter((x) => x.type === "Missed").length, tried = inGap.filter((x) => x.type === "Missed" && x.attempt?.tries?.length).length;
    if (inGap.length) add("noInPerson", `No in-person session for ${g.days} days`, `From ${fmt(g.from)} to ${fmt(g.to)} there ${inGap.length - missed === 1 ? "was" : "were"} ${s(inGap.length - missed, "phone or video contact")} and ${s(missed, "missed visit")}${tried ? ` (${tried} with what was tried written down)` : ""}, none face to face.`, null, null, undefined, g.from); // a gap with no records at all is already Critical
  }
  for (const n of real.filter((n) => DISCLOSURE.test(n.text) || worryLines([n.text]).length)) {
    const end = plus(n.date, C.disclosureDays);
    const answered = responds(n.text) || notes.some((x) => x !== n && x.date >= n.date && x.date <= end && responds(x.text)) || (r.assessments ?? []).some((a) => a.date >= n.date && a.date <= end);
    if (!answered) add("disclosure", "Disclosure with no referral or risk update", `The note for ${fmt(n.date)} records a disclosure, but no referral or risk update follows within ${C.disclosureDays} days.`, n, DISCLOSURE);
  }
  for (const n of notes) if (n.date > today || wrote(n) > today) add("future", "Note dated in the future", `A note is dated ${fmt(n.date)} (written ${fmt(wrote(n))}); today is ${fmt(today)}.`, n);
  for (const k of (r.risks ?? []).filter((k) => k.score >= C.highRisk && !k.plan))
    add("noPlan", `${k.name} scored ${k.score} with no plan`, `${k.name} is scored ${k.score}/10 but has no risk management plan.`, null, null, /safeguard/i.test(k.name) ? "Critical" : undefined);
  for (const k of (r.risks ?? []).filter((k) => planOverdue(k, today)))
    add("oldPlan", `${k.name} risk plan over 12 months old`, `The ${k.name} risk management plan is dated ${fmt(k.plan)}. It was due for review by ${fmt(addMonths(k.plan, 12))}.`, null);

  for (const g of recycledOutcomes(notes))
    add("recycled", "Likely copied or recycled outcome", `"${g.text}" is marked "Outcome achieved" ${g.dates.length} times: ${g.dates.map(fmt).join(", ")}.`, notes.find((n) => n.id === g.noteId) ?? null);

  // Weeks with entries, but only ones that are not support (welfare checks, room checks, paperwork): no support delivered.
  const onlyLogged = weeksOf([claimFrom, r.moveIn].sort()[1], claimTo).filter((w) => notes.some((n) => n.date >= w.from && n.date <= w.to) && !support.some((n) => n.date >= w.from && n.date <= w.to));
  if (onlyLogged.length) add("noSupport", `${s(onlyLogged.length, "week")} with no support delivered`, `Only welfare checks, room checks or other entries that are not support in the week${onlyLogged.length > 1 ? "s" : ""} of ${onlyLogged.map((w) => fmt(w.from)).join(", ")}.`, null, null, undefined, onlyLogged[0].from);
  for (const n of notes.filter((n) => ["Safeguarding", "Incident"].includes(kinds.get(n).supportType) && plus(n.date, C.followUpDays) <= today)) {
    const end = plus(n.date, C.followUpDays), t = kinds.get(n).supportType;
    // A welfare check or room check is not a follow-up; a support or housing entry is.
    if (!notes.some((x) => x !== n && x.date > n.date && x.date <= end && ["support", "housing"].includes(kinds.get(x).kind)))
      add("noFollowUp7", `${t} with no follow-up in ${C.followUpDays} days`, `The ${t.toLowerCase()} entry for ${fmt(n.date)} has no follow-up entry by ${fmt(end)}.`, n);
  }

  // ---- Medium ----
  const writers = [...new Set(notes.map((n) => n.worker).filter(Boolean))];
  for (const w of writers.filter((w) => SHARED.test(w))) add("sharedLogin", "Shared login used to write notes", `Notes are signed "${w}", which looks like a shared login, so the author cannot be known.`, notes.find((n) => n.worker === w));
  if (writers.length >= C.writers) add("manyWriters", `${writers.length} different people wrote notes`, `Notes are written by ${writers.join(", ")}.`, null);
  if (!r.worker) add("noWorker", "No assigned worker", "The file has no assigned support worker.", null);
  for (let i = 1; i < notes.length; i++) if (notes[i].date < notes[i - 1].date)
    add("outOfOrder", "Dates out of order", `On file, the note for ${fmt(notes[i].date)} comes after the note for ${fmt(notes[i - 1].date)}.`, notes[i]);
  const anon = notes.filter((n) => !n.worker?.trim());
  if (anon.length) add("noAuthor", `${s(anon.length, "note")} not saying who wrote them`, `Notes for ${anon.map((n) => fmt(n.date)).join(", ")} have no author.`, anon[0]);
  const same = Object.groupBy(real.filter((n) => words(n.text).length < C.shortWords * 1.5), (n) => words(n.text).join(" "));
  const copiedDates = new Set(findings.filter((f) => f.code === "copied").map((f) => f.noteId || f.date));
  // A repeat already reported as copied is not reported again as a one-liner.
  for (const group of Object.values(same)) if (group.length >= C.oneLinerRepeats && !group.slice(1).every((n) => copiedDates.has(n.id || n.date)))
    add("oneLiner", `Same one-liner ${group.length} times`, `The same wording is used for ${group.map((n) => fmt(n.date)).join(", ")}.`, group[0]);
  const welfare = real.filter((n) => kinds.get(n).supportType === "Welfare Check");
  if (real.length >= C.welfareMin && welfare.length / real.length > C.welfareShare)
    add("mostlyWelfare", "Log is mostly welfare checks", `${welfare.length} of ${real.length} entries are Welfare Checks, which do not count as support.`, null);
  const short = support.filter((n) => words(n.text).length < C.shortWords); // logged entries need no write-up
  if (short.length) add("short", `${s(short.length, "note")} under ${C.shortWords} words`, `Short notes on ${short.map((n) => fmt(n.date)).join(", ")}.`, short[0]);
  const hb = r.hbClaim ?? {}, t = r.tenancy ?? {};
  const mism = [
    !t.licenceSigned && "no signed licence on file",
    t.licenceSigned && t.licenceSigned !== r.moveIn && `licence signed ${fmt(t.licenceSigned)} but move-in is ${fmt(r.moveIn)}`,
    hb.name !== r.name && `HB claim name "${hb.name ?? "missing"}" does not match "${r.name}"`,
    hb.room !== r.room && `HB claim room "${hb.room ?? "missing"}" does not match "${r.room}"`,
    hb.from !== r.moveIn && `HB claim start ${hb.from ? fmt(hb.from) : "missing"} does not match move-in ${fmt(r.moveIn)}`,
  ].filter(Boolean);
  if (mism.length) findings.push({ code: "tenancy", severity: "Medium", area: "honestRecords", title: "Licence or HB claim does not match the file", detail: `${mism.join("; ")}.`.replace(/^./, (c) => c.toUpperCase()), quote: "", source: "Tenancy and HB claim" });
  const risks = riskTable(r, notes);
  for (const k of risks) for (let i = 1; i < k.history.length; i++) {
    const [a, b] = [k.history[i - 1], k.history[i]];
    if (Math.abs(b.score - a.score) >= C.riskJump) add("riskJump", `Big jump in ${k.name} score`, `${k.name} went from ${a.score} (${a.date ? fmt(a.date) : "start"}) to ${b.score} (${fmt(b.date)}).`, null);
  }
  for (const p of (r.proofs ?? []).filter((p) => ID_OR_LOGIN.test(p.name)))
    findings.push({ code: "idInProofs", severity: "Medium", area: "honestRecords", title: "ID or login kept in Proofs", detail: `"${p.name}" looks like an ID document or login that is not needed as proof of support.`, quote: "", source: `Proof: ${p.name}` });

  findings.sort((a, b) => ORDER[a.severity] - ORDER[b.severity]);
  const worst = findings[0]?.severity;
  return {
    today, requestDate: req, claimFrom, claimTo: opts.claimTo || today,
    findings, rating: { Critical: "MAJOR", High: "HIGH", Medium: "MEDIUM" }[worst] ?? "OK",
    autoRed: [...new Set(findings.filter((f) => f.severity === "Critical").map((f) => f.title))],
    gaps: weekGaps(r, support, today), risks, contact: contactRecord(r, list, today),
  };
}

// Finished weeks (7 days each) from a start date, up to today. Worked out once per pair of dates (callers only read them).
const WEEKS = new Map();
function weeksOf(from, today) {
  const k = `${from}|${today}`;
  if (!WEEKS.has(k)) { if (WEEKS.size > 1e5) WEEKS.clear(); WEEKS.set(k, weeksFrom(from, today)); }
  return WEEKS.get(k);
}
function weeksFrom(from, today) {
  const out = [];
  for (let t = Date.parse(from); t + 6 * DAY < Date.parse(today); t += 7 * DAY) out.push({ from: iso(t), to: iso(t + 6 * DAY) });
  return out;
}
// Every finished week since move-in should have support (notes: the support entries only).
function weekGaps(r, notes, today) {
  const gaps = [];
  for (const w of weeksOf(r.moveIn, today)) {
    if (notes.some((n) => n.date >= w.from && n.date <= w.to)) continue;
    const last = gaps.at(-1);
    if (last && plus(last.to, 1) === w.from) { last.to = w.to; last.weeks++; }
    else gaps.push({ ...w, weeks: 1 });
  }
  return gaps;
}

// Risk vs notes: GAP = never in a note, Partly = in notes but no proof, Linked = notes and proof. Plus score history.
// shortcut: matches a risk to notes by its first word ("Money and rent" -> "money"); upgrade to tagged notes when notes record their risk.
function riskTable(r, notes) {
  const ra = raDates(r);
  return [...(r.risks ?? [])].sort((a, b) => (b.score ?? 0) - (a.score ?? 0)).map((k) => {
    const key = k.name.split(" ")[0].toLowerCase();
    const inNotes = notes.filter((n) => n.goal === k.name || n.text.toLowerCase().includes(key)).length;
    const proofs = (r.proofs ?? []).filter((p) => p.risk === k.name).length;
    const base = (r.baseline ?? []).find((b) => b.name === k.name);
    const history = [
      ...(base ? [{ date: ra[0] ?? "", score: base.score }] : []),
      ...(r.assessments ?? []).map((a) => ({ date: a.date, score: a.risks.find((x) => x.name === k.name)?.score })).filter((h) => typeof h.score === "number"),
    ];
    return { name: k.name, score: k.score, plan: k.plan, planText: k.planText ?? "", notes: inNotes, proofs, status: !inNotes ? "GAP" : proofs ? "Linked" : "Partly", history: history.length ? history : [{ date: ra[0] ?? "", score: k.score }] };
  });
}

// The same move-in and today give the same quarters: worked out once (they are copied below, never changed).
const QS = new Map();
const quartersOf = (from, to) => { const k = `${from}|${to}`; let q = QS.get(k); if (!q) { if (QS.size > 1e5) QS.clear(); QS.set(k, (q = quarters(from, to))); } return q; };
// Contact record: last 12 weeks, longest gap, notes written the same day, and quarters of the stay.
function contactRecord(r, list, today) {
  const contacts = list.filter((x) => x.type !== "Missed");
  const weeks = [];
  for (let i = SETTINGS.contactWeeks - 1; i >= 0; i--) {
    const to = plus(today, -7 * i), from = plus(to, -6), inWeek = list.filter((x) => x.date >= from && x.date <= to);
    if (to < r.moveIn) continue;
    weeks.push({ from, to, faceToFace: inWeek.filter((x) => x.type === "Face to face").length, other: inWeek.filter((x) => x.type === "Phone" || x.type === "Video").length, missed: inWeek.filter((x) => x.type === "Missed").length });
  }
  const longest = gapsOver(contacts.map((x) => x.date), r.moveIn, today, 0).sort((a, b) => b.days - a.days)[0] ?? { days: 0 };
  return {
    weeks, longestGap: longest, total: contacts.length, faceToFace: contacts.filter((x) => x.type === "Face to face").length,
    sameDay: list.filter((x) => wrote(x) === x.date).length, notes: list.length,
    quarters: quartersOf(r.moveIn, today).map((q) => {
      const inQ = list.filter((x) => x.date >= q.start && x.date <= q.end);
      return { ...q, notes: inQ.length, faceToFace: inQ.filter((x) => x.type === "Face to face").length, other: inQ.filter((x) => x.type === "Phone" || x.type === "Video").length, missed: inQ.filter((x) => x.type === "Missed").length, tried: inQ.filter((x) => x.type === "Missed" && x.attempt?.tries?.length).length, withProof: inQ.filter((x) => x.hasProof).length };
    }),
  };
}

// Scoring: Claude's scores, but rule facts always win. With no AI scores, estimate them from the findings.
const START = { riskAssessed: 4, personCentred: 3, supportDelivered: 4, outcomeBased: 2, honestRecords: 4 };
const COST = { Critical: 2, High: 1, Medium: 0.5 };
export function finalScores(aiScores, findings) {
  const has = (...codes) => findings.filter((f) => codes.includes(f.code));
  const out = {};
  for (const k of Object.keys(AREAS)) {
    if (aiScores) out[k] = { score: Math.max(0, Math.min(4, Math.round(aiScores[k]?.score ?? 0))), why: aiScores[k]?.why ?? "" };
    else {
      const mine = findings.filter((f) => f.area === k), lost = mine.reduce((t, f) => t + COST[f.severity], 0);
      out[k] = { score: Math.max(0, Math.floor(START[k] - lost)), why: `Estimated from the rule checks (${s(mine.length, "finding")} in this area).` };
    }
  }
  const cap = (k, max, list) => { if (list.length && out[k].score > max) { out[k].score = max; out[k].why += ` Capped at ${max}: ${list[0].title.toLowerCase()}.`; } };
  cap("honestRecords", 0, has("afterRequest", "beforeSession", "copied", "aiLink", "otherResident"));
  cap("honestRecords", 2, has("late", "batch"));
  cap("riskAssessed", 0, has("noRA"));
  const total = Object.values(out).reduce((t, x) => t + x.score, 0);
  return { scores: out, total };
}

export const ragFor = (total, autoRed) => (autoRed.length || total < 10 ? "RED" : total < 15 ? "AMBER" : "GREEN");

// One note, before signing: the AI's 0-4 scores, capped by rule checks on the note itself, so a thin note cannot score well.
// critical: problems that make the note RED whatever the score (invented quotes or dates, copied wording).
export function scoreNote(ai, text, { words = "", proof = "", steps = [], risks = [] } = {}, critical = []) {
  const t = String(text ?? ""), caps = [];
  const cap = (area, max, why, fix) => caps.push({ area, max, why, fix });
  const blanks = (t.match(/\[NOT GIVEN\]/gi) ?? []).length, lines = t.split(/\n+|(?<=[.!?])\s+/).filter((x) => x.trim()).length;
  if (!String(proof).trim() || /talk only/i.test(t)) cap("outcomeBased", 1, "talk only: no proof of the outcome", "Add proof (a photo of the letter, receipt or form) so the outcome can be checked.");
  if (!String(words).trim() && !/"[^"]{3,}"|“[^”]{3,}”/.test(t)) cap("personCentred", 1, "no words from the resident", "Add what the resident said, in their own words.");
  if (blanks) cap("honestRecords", 2, `${s(blanks, "field")} left as [NOT GIVEN]`, "Fill in each part marked [NOT GIVEN], or say why it is not known.");
  if (!steps.length && (!/next step/i.test(t) || /next step[^\n]*\[NOT GIVEN\]/i.test(t))) cap("supportDelivered", 1, "no next step", "Add the next step: what, by when and who.");
  if (lines <= 3) { cap("supportDelivered", 1, `only ${s(lines, "line")}`, "Say what you did in the session, step by step."); cap("personCentred", 2, "no personal detail", "Add what was personal to the resident today."); }
  const noPlan = risks.filter((k) => k.score >= SETTINGS.highRisk && !k.plan).map((k) => k.name); // the fix is on the risks page, not in the note
  if (noPlan.length) cap("riskAssessed", 2, `no plan for ${noPlan.join(", ")}`, "");
  const scores = Object.fromEntries(Object.keys(AREAS).map((k) => [k, Math.max(0, Math.min(4, Math.round(Number(ai?.scores?.[k]) || 0), ...caps.filter((c) => c.area === k).map((c) => c.max)))]));
  const total = Object.values(scores).reduce((a, b) => a + b, 0), rag = ragFor(total, critical);
  const fixes = [...critical, ...(ai?.fixBeforeApproval ?? []), ...caps.map((c) => c.fix).filter(Boolean)];
  // Whose idea a next step was is a positive sign only: it never caps a score or asks for a fix ("Agreed together" is fine too).
  const positives = steps.some((x) => x?.idea === "theirs") ? [`${AREAS.personCentred}: a next step was the resident's own idea`] : [];
  return { scores, total, rag: noPlan.length && rag === "GREEN" ? "AMBER" : rag, noPlan, capped: caps.map((c) => `${AREAS[c.area]}: ${c.why}`), fixBeforeApproval: [...new Set(fixes)], positives };
}

// Prompt for the AI review. Notes are oldest first; if too long, the oldest whole notes are left out.
export function auditPrompt(r, notes, checks, opts) {
  const head = `RESIDENT: [R], ${r.age ?? "age not given"}. ${r.room}. Moved in ${r.moveIn}. Assigned worker: ${r.worker || "[NONE]"}.
TODAY: ${checks.today}. RECORDS REQUESTED BY: ${opts.requestedBy || "[NOT GIVEN]"} on ${checks.requestDate || "[NOT GIVEN]"}. CLAIM PERIOD: ${checks.claimFrom} to ${checks.claimTo}. AUDIT DUE: ${opts.due || r.deadline || "[NOT GIVEN]"}.
NEEDS ASSESSMENT: ${r.documents?.needs ?? "[NONE]"}
RISK ASSESSMENT: ${r.documents?.risk ?? "[NONE]"}
SUPPORT PLAN: ${r.documents?.plan ?? "[NONE]"}
TENANCY: licence signed ${r.tenancy?.licenceSigned ?? "[NOT GIVEN]"}; referral ${r.tenancy?.referral ?? "[NOT GIVEN]"}. HB claim: ${JSON.stringify(r.hbClaim ?? null)}.
RISKS (highest first, with score history):
${checks.risks.map((k) => `- ${k.name}: now ${k.score ?? "blank"}; history ${k.history.map((h) => `${h.date || "start"}=${h.score}`).join(", ")}; plan ${k.plan ? `${k.plan}${k.planText ? ` (${k.planText})` : ""}` : "NONE"}; notes mentioning it ${k.notes}; proofs ${k.proofs}; ${k.status}`).join("\n") || "none"}
QUARTERS: ${checks.contact.quarters.map((q) => `Q${q.q} ${q.start} to ${q.end}: ${q.notes} records (${q.faceToFace} face to face, ${q.other} phone/video, ${q.missed} missed, ${q.withProof} with proof)`).join("; ")}
PROOFS:
${(r.proofs ?? []).map((p) => `${p.date ?? "undated"} ${p.name} (${p.risk || "no risk linked"}${p.sha256 ? `, uploaded by ${p.by}${p.verified ? "" : ", CHANGED SINCE UPLOAD"}` : ""})`).join("\n") || "none"}
RULE FINDINGS (facts, never contradict them):
${checks.findings.map((f) => `[${f.severity}] ${f.title}: ${f.detail}${f.quote ? ` Evidence: "${f.quote}"` : ""}${f.source ? ` Source: ${f.source}` : ""}`).join("\n") || "none"}
`;
  const lines = notes.map((n) => `--- Session ${n.date} | written ${wrote(n)} | ${n.contact || "In person"} | ${n.worker || "[NO AUTHOR]"}${n.aiAssisted ? " | AI-assisted, signed by worker" : ""}\n${n.text}${(n.lateEntries ?? []).map((l) => `\nLATE ENTRY ${l.date} by ${l.author} (${l.reason}): ${l.text}`).join("")}`);
  let kept = lines.length, size = lines.reduce((t, l) => t + l.length + 1, head.length);
  while (kept && size > SETTINGS.promptChars) size -= lines[lines.length - kept--].length + 1;
  const left = lines.length - kept;
  return { text: `${head}${left ? `NOTE: the ${left} oldest notes were left out to fit; only the newest ${kept} are below. Say so in the report.\n` : ""}ALL NOTES (oldest first):\n${lines.slice(left).join("\n") || "none"}`, leftOut: left };
}
