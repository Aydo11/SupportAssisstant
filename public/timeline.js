// Session timeline: turns notes into session records, finds gaps, alerts and per-worker figures.
// Shared by the browser and the tests. Pure functions: give them a resident (with notes and proofs) and today's date.

import { quarters, addMonths as plusMonths } from "./plan.js";
import { classify, MISSED_MODES } from "./rmstypes.js";
import { missedInRow } from "./attempt.js";
import { placeholders } from "./guide.js";
import { askAbout } from "./voice.js";
import { promises } from "./sidebyside.js";

const DAY = 864e5;
export const WELLBEING_PER_WEEK = 3;
// When a note counts as on time. Same calendar day = on the day; within lateEntryHours = allowed but labelled "Written 1 day after";
// after that only a LATE ENTRY. reminderAt: local time of the end-of-day reminder for unsigned sessions started today.
// minWordsDid: the worker's own words in "What you did" before signing (Elaborate's words never count); min/aim/maxWordsDetails: the full note (RMS Full Details): 200 words to sign (a floor, so a genuinely short visit is never blocked); the aim is 350 to 400 real words, counted by noteWordCount (no headings, dates or times).
// signWithinMins: the session and its write-up should be signed within this many minutes of the start. An admin
// changes it in Settings; each session keeps the value it started with. Shown and counted, never enforced.
// boxes: the least of the worker's OWN words (typed, or answers to Elaborate's questions; never words Elaborate added) in each free-text box.
// required: under it, the box shows in What's still needed and signing waits; the rest only show a hint by the box. el: the box on the page
// (n and fu-c are numbered: n0..n2, fu-c0..). Their exact words (quotes, What they said, How they felt) have no minimum and are never elaborated.
// elaborateFrom: under this many own words Elaborate asks 1 or 2 questions instead of writing (too little to expand honestly).
export const SESSION_RULES = { onTimeDays: 0, lateEntryHours: 48, reminderAt: "17:30", minWordsDetails: 200, aimWordsDetails: 350, thinWordsDetails: 150, maxWordsDetails: 400, signWithinMins: 90, elaborateFrom: 5,
  boxes: [
    { key: "summary", el: "sum", label: "What you did", min: 50, required: true }, // the heart of the note: calls, forms, references, step by step
    { key: "residentDid", el: "rdid", label: "What they did themselves", min: 8, required: true }, // one real sentence: what they did and how, not "Rang them"
    { key: "safeguardingNote", el: "sgnote", label: "The safeguarding worry", min: 15, required: true }, // what was seen or heard, and who was told
    { key: "outcome", el: "outcome", label: "What came out of it", min: 15 }, // a checkable result: what, a date or reference
    { key: "barriers", el: "barriers", label: "What got in the way", min: 8 }, // "None" is a full answer
    { key: "presentedNote", el: "pnote", label: "Anything new or different", min: 6 }, // one line
    { key: "tell", el: "tell", label: "Tell me about the visit", min: 40 }, // the whole visit told in a few sentences
    { key: "step", el: "n", label: "Next step", min: 6 }, // what, who and by when
    { key: "followup", el: "fu-c", label: "What came of it", min: 5 }, // last time's step: did it happen
  ],
  get minWordsDid() { return this.boxes[0].min; } };
export const TIMING = SESSION_RULES; // same object; the name the daily audit already uses

// ---------- Session and write-up within signWithinMins ----------
// Bank holidays in England, worked out for any year (one that falls on a weekend also has its Monday or Tuesday off).
export function bankHoliday(iso) {
  const [y, m, d] = String(iso ?? "").split("-").map(Number), day = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  if (!y || !m || !d) return "";
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30, l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7, n = h + l - 7 * Math.floor((a + 11 * h + 22 * l) / 451) + 114;
  const fromEaster = (Date.UTC(y, m - 1, d) - Date.UTC(y, Math.floor(n / 31) - 1, (n % 31) + 1)) / 864e5;
  if (m === 12 && d === 25) return "Christmas Day";
  if (m === 12 && d === 26) return "Boxing Day";
  if (m === 1 && d === 1) return "New Year's Day";
  if (fromEaster === -2) return "Good Friday";
  if (fromEaster === 1) return "Easter Monday";
  const off = (day === 1 && ((m === 5 && (d <= 7 || d >= 25)) || (m === 8 && d >= 25))) || (m === 1 && day === 1 && d <= 3) || (m === 12 && (d === 27 || d === 28) && (day === 1 || day === 2));
  return off ? "Bank holiday" : "";
}
export const MAX_NEXT = 5; // next steps one visit can agree
export const SIGN_AMBER_MINS = 15; // the chip turns amber with this many minutes left
export const minsSince = (from, to) => Math.max(0, Math.floor((Date.parse(to) - Date.parse(from)) / 6e4));
export const hoursMins = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, "0")}` : ""}`); // 65 → "1 h 05"
// The chip: time left from the server-stamped start, amber near the end, then "over" in words. null with no start time.
export function signClock(startedAt, now = new Date(), target = SESSION_RULES.signWithinMins) {
  if (!startedAt || Number.isNaN(Date.parse(startedAt))) return null;
  const left = target - minsSince(startedAt, new Date(now).toISOString()), state = left <= 0 ? "over" : left <= SIGN_AMBER_MINS ? "amber" : "ok";
  return { left, state, text: state === "over" ? `Over ${hoursMins(target)}, finish and sign now` : `Session and write-up: ${hoursMins(left)} left` };
}
// On a signed note. Notes from before (no signedMins) show nothing rather than a guess.
export const signTarget = (n) => n?.signTarget ?? SESSION_RULES.signWithinMins;
export const onTime = (n) => n?.signedMins != null && n.signedMins <= signTarget(n);
export const signedLine = (n) => (n?.signedMins == null ? "" : `Signed ${hoursMins(n.signedMins)} after the start (${onTime(n) ? "on time" : `over ${hoursMins(signTarget(n))}`})`);
// Managers: per worker, sessions signed within the time over the last `days` days, lowest first. often: 3+ sessions and under 3 in 4 on time.
export function signedOnTime(notes, today, days = 28) {
  const from = addDays(today, 1 - days), by = new Map();
  for (const n of notes) {
    if (n.signedMins == null || n.date < from || n.date > today) continue;
    const x = by.get(n.worker || "Not recorded") ?? { worker: n.worker || "Not recorded", total: 0, onTime: 0 };
    x.total++; if (onTime(n)) x.onTime++;
    by.set(x.worker, x);
  }
  return [...by.values()].map((x) => ({ ...x, over: x.total - x.onTime, pct: Math.round((100 * x.onTime) / x.total), often: x.total >= 3 && x.onTime / x.total < 0.75 })).sort((a, b) => a.pct - b.pct || b.total - a.total);
}
// One reminder per session not signed by the target: [{ id, worker, text }]. open: [{ id, name, session }].
const ukTime = (iso) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" });
export const signReminders = (open, now = new Date()) => open.filter((x) => x.session && !x.session.signReminded && signClock(x.session.startedAt, now, x.session.signWithinMins ?? SESSION_RULES.signWithinMins)?.state === "over")
  .map((x) => ({ id: x.id, worker: x.session.worker, text: `${String(x.name).split(" ")[0]}'s session from ${ukTime(x.session.startedAt)} isn't written up yet` }));
// "Thu 26 Nov": how dates read in tables and alerts.
export const shortDate = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).replace(",", "");
const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
export const OUTCOMES = ["Outcome achieved", "In progress", "Talk only", "Logged", "Missed"];
// Contact groups for the counts (meetings, calls, missed), worked out from the RMS mode (rmstypes.js).
export const TYPES = ["Face to face", "Phone", "Video", "Other", "Missed"];
const typeOf = (mode) => (MISSED_MODES.includes(mode) ? "Missed" : mode === "In Person" ? "Face to face" : mode === "Video" ? "Video" : ["By Phone", "Text Message"].includes(mode) ? "Phone" : "Other");
const key = (name) => name.split(" ")[0].toLowerCase();
// shortcut: older notes are linked to a risk by the risk's first word in the text, like the audit; new sessions store it.
// The note's opening line ("Need: ...") is checked before the rest of the text.
const riskFor = (r, n) => {
  if (n.risks?.length) return n.risks[0];
  if (n.goal) return n.goal;
  const ranked = [...r.risks].sort((a, b) => b.score - a.score), head = n.text.split(/[.!?]/)[0].toLowerCase();
  return (ranked.find((k) => head.includes(key(k.name))) ?? ranked.find((k) => n.text.toLowerCase().includes(key(k.name))))?.name || "";
};

export function sessions(r) {
  return r.notes.map((n) => {
    const rms = classify(n), type = typeOf(rms.mode), wd = writtenDay(n);
    const proofs = r.proofs.filter((p) => !p.staff && (p.noteId === n.id || (!p.noteId && !p.unsigned && p.date === n.date))); // a form filled in but not signed proves nothing by its date; a staff-only form is never proof of a session
    const hasProof = proofs.length > 0 || !!n.proof || /saved in proofs/i.test(n.text);
    // A claimed outcome without proof is talk only, whatever was ticked. Entries that are not support need no outcome.
    const outcome = type === "Missed" ? "Missed" : rms.kind !== "support" ? "Logged" : !hasProof ? "Talk only" : n.outcomeStatus === "In progress" ? "In progress" : "Outcome achieved";
    const actions = n.actions ?? [], risk = riskFor(r, n), next = n.text.match(/Next step:?\s*(.*)$/i)?.[1];
    return {
      ...n, ...rms, type, proofs, hasProof, outcome, actions,
      risk, risks: n.risks ?? [risk].filter(Boolean), goals: n.goals ?? [], followUps: n.followUps,
      writtenAfter: wd ? days(n.date, wd) : 0,
      title: n.title || n.text.replace(/^Need:\s*/i, "").split(/[.!?]/)[0].slice(0, 70).replace(/^./, (c) => c.toUpperCase()),
      words: n.text.match(/"[^"]+"|“[^”]+”/g) ?? [],
      nextSteps: n.nextSteps ?? (next ? [{ text: next, due: "" }] : []),
      proofMissing: actions.some((a) => a.status === "done") && !hasProof,
      late: !!wd && days(n.date, wd) > TIMING.onTimeDays,
      onTheDay: !wd || days(n.date, wd) <= TIMING.onTimeDays,
    };
  });
}

// Expected contact: every N days (an admin setting, default weekly; the server puts it on each resident as contactDays).
// A gap over N days is flagged; over twice N is urgent.
export const CONTACT_DAYS = 7;
export const contactEvery = (r) => r.contactDays || CONTACT_DAYS;
export const contactLate = (r, since) => since == null || since > contactEvery(r);
export const contactUrgent = (r, since) => since == null || since > 2 * contactEvery(r);
// Newest first, with "No contact N days" markers where the gap between contacts is longer than expected.
export function timeline(r, today) {
  const list = sessions(r).sort((a, b) => a.date.localeCompare(b.date));
  const contacts = list.filter((s) => s.type !== "Missed");
  const rows = [];
  let last = r.moveIn;
  for (const s of list) {
    if (s.type !== "Missed") {
      if (days(last, s.date) > contactEvery(r)) rows.push({ gap: days(last, s.date), from: last, to: s.date });
      last = s.date;
    }
    rows.push(s);
  }
  if (days(last, today) > contactEvery(r)) rows.push({ gap: days(last, today), from: last, to: today, open: true });
  // Changes to a week's focus ("Work on something else"), from every plan, so auditors see who changed what, when and why.
  rows.push(...[...(r.plans ?? []), r.roadmap].flatMap((p) => (p?.swaps ?? []).map((x) => ({ swap: x, date: x.date, before: p.versions?.[x.version - 2]?.weeks ?? [] }))));
  rows.sort((a, b) => (a.date ?? a.to).localeCompare(b.date ?? b.to)); // stable: a change goes after that day's sessions
  return { rows: rows.reverse(), contacts: contacts.length };
}

export function filterRows(rows, f) {
  return rows.filter((s) => s.gap || s.swap ? !(f.risk || f.worker || f.outcome || f.noProof) && (!f.from || (s.to ?? s.date) >= f.from) && (!f.to || (s.from ?? s.date) <= f.to)
    : (!f.risk || s.risk === f.risk) && (!f.worker || s.worker === f.worker) && (!f.outcome || s.outcome === f.outcome)
      && (!f.noProof || (!s.hasProof && s.kind === "support")) && (!f.from || s.date >= f.from) && (!f.to || s.date <= f.to));
}

// Open items carry forward until a later session marks them done or dropped (with a reason).
// Older notes without follow-ups simply replace what came before.
export function openItems(r) {
  let open = [];
  for (const s of sessions(r).sort((a, b) => a.date.localeCompare(b.date))) {
    open = open.filter((x) => !x.attempt); // a booked next attempt is done once any later visit or attempt is on file
    // A step due by a missed visit stays open: carried forward as "not done: missed visit", never marked done.
    if (s.type === "Missed") { open = open.map((x) => (x.due && x.due <= s.date ? { ...x, missedOn: x.missedOn ?? s.date } : x)); if (s.attempt) open.push(...s.nextSteps.map((x) => ({ ...x, from: s.date, noteId: s.id, attempt: true }))); continue; }
    if (s.imported && !s.followUps) { /* an old record brought in: it answers nothing, so it closes nothing */ }
    else if (!s.followUps) open = [];
    else for (const f of s.followUps) { const it = (x) => x.text === f.text && x.from === f.from;
      if (["done", "dropped"].includes(f.status) || f.to) open = open.filter((x) => !it(x)); // to: what got in the way became our job, on this list in its place
      else if (f.due) open = open.map((x) => (it(x) ? { ...x, due: f.due, moved: f.reason ?? "" } : x)); } // our own promise, given a new date and the reason
    open.push(...s.nextSteps.map((x) => ({ ...x, from: s.date, noteId: s.id })), ...s.actions.filter((a) => a.status === "pending").map((a) => ({ text: a.text, due: "", from: s.date, ...(a.ask && { ask: a.ask }) }))); // ask: a referral's own question (taps.js). An action's "when" is when it was recorded, not a due date
  }
  return open;
}

// "Things they now do alone", from signed notes only (r.notes: drafts are never here), word for word, newest first:
// next steps that were theirs alone (who: the resident) and later marked done. What they did inside a visit stays on that note:
// a plan made or a game played with the worker there is not something they now do alone.
export function doneAlone(r) {
  const low = (x) => String(x ?? "").trim().toLowerCase(), notes = [...(r.notes ?? [])].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const them = [low(r.name), low(String(r.name ?? "").split(" ")[0])].filter(Boolean), out = [];
  for (const n of notes) {
    for (const f of n.followUps ?? []) {
      const step = f.status === "done" && notes.find((m) => m.date === f.from && m.nextSteps?.some((x) => x.text === f.text))?.nextSteps.find((x) => x.text === f.text);
      if (step && them.includes(low(step.who))) out.push({ text: String(f.text).trim(), date: n.date, noteId: n.id, kind: "step" });
    }
  }
  return out.reverse();
}

// Running summary of the whole stay for Get ready: quarters, work per risk, risks with no recent work, every open action however old.
export function stayFacts(r, today) {
  const list = sessions(r).filter((s) => s.type !== "Missed").sort((a, b) => a.date.localeCompare(b.date));
  const qs = quarters(r.moveIn, today).map((q) => `Q${q.q} (${q.start} to ${q.end}): ${list.filter((s) => s.date >= q.start && s.date <= q.end).length} contacts`);
  const perRisk = r.risks.map((k) => { const on = list.filter((s) => s.risks.includes(k.name)); return `${k.name} ${k.score}/10: ${on.length} sessions${on.length ? `, last ${on.at(-1).date}` : ""}`; });
  const stale = alerts(r, today).filter((a) => a.kind === "Risk not worked on").map((a) => a.text);
  const open = openItems(r).map((x) => `${x.text}${x.due ? ` (due ${x.due})` : ""}${x.who ? `, ${x.who}` : ""}, agreed ${x.from}`);
  return `STAY SO FAR: ${qs.join("; ")}.\nWORK PER RISK: ${perRisk.join("; ")}.\nNO RECENT WORK: ${stale.join("; ") || "none"}.\nALL OPEN ACTIONS (however old): ${open.join("; ") || "none"}.`;
}

// The normal note can be written for 48 hours after the session started; after that only a LATE ENTRY with a reason.
export const canWriteNote = (startedAt, now = Date.now()) => now - Date.parse(startedAt) <= TIMING.lateEntryHours * 36e5;
// The day a note counts as written. Recorded with no signal: the day it was typed on the phone (checked by offlineStamp
// on the server), not the day it was sent or signed. The note still keeps its real created date.
export const writtenDay = (n) => n.recordedOn ?? n.created?.slice(0, 10);
// A phone's time stamp, trusted only between from (e.g. the session's start) and when the server got it, with 5 minutes'
// slack for a phone clock that is a little out. Never later than the server's own time. Anything else: null.
export function offlineStamp(at, from, received = Date.now()) {
  const t = Number(at), slack = 5 * 6e4;
  return Number.isFinite(t) && t >= Date.parse(from) - slack && t <= received + slack ? new Date(Math.min(t, received)).toISOString() : null;
}
export const writtenLabel = (n) => (n <= TIMING.onTimeDays ? "Written on the day" : `Written ${n} day${n > 1 ? "s" : ""} after the session`);
// End-of-day reminder: true once local time passes TIMING.reminderAt.
export const pastReminder = (now = new Date()) => `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}` >= TIMING.reminderAt;
export const daysBetween = days;

// Every note ends with a next step, a date and who does it. Returns what is missing, or "".
export function nextStepProblem(steps = []) {
  // A date alone does not count: the form fills in a suggested date on every row.
  const filled = steps.filter((x) => String(x.text ?? "").trim() || String(x.who ?? "").trim());
  if (!filled.length) return "Add a next step, the date and who will do it.";
  const bad = filled.find((x) => !String(x.text ?? "").trim() || !/^\d{4}-\d{2}-\d{2}$/.test(x.due ?? "") || !String(x.who ?? "").trim());
  const noName = filled.find((x) => /^our service$/i.test(String(x.who).trim())); // a service's job has a person's name on it, or nobody does it
  if (!bad && noName) return `Next step "${noName.text}" needs the name of the person who will do it.`;
  return bad ? `Next step "${bad.text || "(no text)"}" needs ${[!String(bad.text ?? "").trim() && "what", !/^\d{4}-\d{2}-\d{2}$/.test(bad.due ?? "") && "a date", !String(bad.who ?? "").trim() && "who does it"].filter(Boolean).join(" and ")}.` : "";
}

// An answer about a worry says something: "no" or "ok" is not an answer.
export const fewWords = (t) => String(t ?? "").trim().split(/\s+/).filter((x) => /\p{L}|\d/u.test(x)).length >= 3;

// Copied sentences: returns the first sentence of text (4+ words) that already appears in an earlier note, or "".
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
// Short labelled facts ("Who was there: Robin and Jo Bloggs.") are the same every visit, so they never count as copied.
// So are the opening lines of those two parts: they name the risk and goal, who met whom, when and where (many visits are at the same time and place).
const labelledFact = (x) => /^(need and goal|about the visit|we talked about):\s|^the session started at \d/i.test(x.trim()) || /^(\w+ )?(who was there|where|location|interpreter|contact|length|date|time|room|their room or home|presented as|time was spent as follows|safeguarding check)\b[^:]{0,20}:\s/i.test(x.trim()) && x.split(/\s+/).length < 12;
const sentencesOf = (t) => String(t ?? "").split(/(?<=[.!?])\s+/).filter((x) => !labelledFact(x) && !x.includes("[NOT GIVEN]")).map((x) => [x, norm(x)]).filter(([, n]) => n.split(" ").length >= 4);
export function repeatedSentence(text, notes, counts = () => true) {
  const seen = new Set(notes.flatMap((n) => sentencesOf(n.text).map(([, x]) => x)));
  return sentencesOf(text).find(([raw, x]) => seen.has(x) && counts(raw))?.[0] ?? "";
}
// Welfare checks repeat plain facts ("Jordan was eating well."), so they are refused only when copied the way the file audit counts it
// (audit.js "copied"): 85% or more of the write-up's 5-word phrases are in one earlier note. Returns a sentence to show, or "".
const phrases5 = (t) => { const w = norm(String(t ?? "")).split(" ").filter(Boolean), out = new Set(); for (let i = 0; i + 5 <= w.length; i++) out.add(w.slice(i, i + 5).join(" ")); return out; };
export function mostlyRepeated(text, notes) {
  const mine = phrases5(text);
  if (mine.size < 4) return repeatedSentence(text, notes);
  const hit = notes.find((n) => { const p = phrases5(n.text); return [...mine].filter((x) => p.has(x)).length / mine.size >= 0.85; });
  return hit ? (sentencesOf(text).find(([, x]) => norm(hit.text).includes(x))?.[0] ?? String(text).split(/(?<=[.!?])\s/)[0]) : "";
}

// Dates in any usual form ("2026-12-14", "14/12/2026", "Mon 14 Dec", "December 14") as "day month" keys, with the text found.
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MON = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?";
export function datesIn(text) {
  const out = new Map(), t = String(text ?? ""), add = (d, m, raw) => out.set(`${+d} ${+m}`, raw);
  for (const x of t.matchAll(/\b\d{4}-(\d{2})-(\d{2})\b/g)) add(x[2], x[1], x[0]);
  for (const x of t.matchAll(/\b(\d{1,2})\/(\d{1,2})\/\d{2,4}\b/g)) add(x[1], x[2], x[0]);
  for (const x of t.matchAll(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${MON}\\b`, "gi"))) add(x[1], MONTHS.indexOf(x[2].slice(0, 3).toLowerCase()) + 1, x[0]);
  for (const x of t.matchAll(new RegExp(`\\b${MON}\\s+(\\d{1,2})\\b(?!\\d)`, "gi"))) add(x[2], MONTHS.indexOf(x[1].slice(0, 3).toLowerCase()) + 1, x[0]);
  return out;
}

// Everything typed in the write-up a quote in the note may come from, word for word: the resident's words and answers,
// and the worker's own boxes (a quote typed in What we did or What came out of it is still typed, not made up).
// A paraphrase (wordsKind "own") is not one of them: it may never be put in quote marks.
export const typedWords = (b = {}) => [b.wordsKind === "own" ? "" : b.words, ...(b.answers || []).map((a) => a?.a), b.wentWell, b.felt?.words, b.tell, b.summary, b.outcome].map((x) => String(x ?? "").trim()).filter(Boolean);
// Who the worker told about a safeguarding concern, and when ("Told Sam Patel at 15:10."), in their own words: put back by
// code when the note writer leaves it out, so the note never loses it and the checks stop asking who was told.
export function keepTold(note, safeguardingNote) {
  const told = String(safeguardingNote ?? "").match(/[^.!?]*\b(?:told|informed|reported (?:it )?to)\b[^.!?]*[.!?]?/i)?.[0].trim();
  if (!told) return note;
  const has = (t) => String(t ?? "").replace(/\s+/g, " ").toLowerCase().includes(told.replace(/[.!?]$/, "").replace(/\s+/g, " ").toLowerCase());
  if (!note.sections.some((x) => has(x.text))) {
    const sec = note.sections.find((x) => /safeguard/i.test(x.heading)) ?? note.sections.find((x) => /^about the visit/i.test(x.heading));
    if (sec) sec.text = `${sec.text.trim()} ${told}`; else note.sections.push({ heading: "Safeguarding", text: told, source: "worker" });
  }
  if (!has(note.rmsDetails)) note.rmsDetails = `${String(note.rmsDetails ?? "").trim()}\n\nSafeguarding: ${told}`;
  return note;
}
// The long RMS note may add nothing: every quote is word for word from the resident's answers, every date is in the session or file,
// and no sentence is copied from an earlier note. Returns the problems found.
// today: everything given for this visit, taps too. A repeated sentence is copying when the worker typed it, or when it is mostly not from today
// (the AI brought it from an old note). The app's own set sentences ("No proof was saved…", "Their room was clean and tidy.") are neither.
export function rmsProblems(text, { answers = [], sources = "", earlier = [], today = null, typed: own = answers, asked = [] }) {
  const quotes = [...String(text ?? "").matchAll(/"([^"]+)"|“([^”]+)”/g)].map((m) => m[1] ?? m[2]);
  const known = datesIn(sources), typed = phrases5(own.join("\n")), given = new Set(norm(`${today} ${RMS_SAID}`).split(" ")),
    copied = repeatedSentence(text, earlier, today === null ? undefined : (x) => { if (asked.some((q) => norm(q).includes(norm(x)))) return false; /* a question asked again today is not a copied line */ const key = norm(x).split(" ").filter((k) => k.length > 3 && !RMS_STOP.has(k)); return [...phrases5(x)].some((p) => typed.has(p)) || key.filter((k) => !given.has(k)).length > key.length / 2; });
  const cut = (t) => (t.length > 90 ? `${t.slice(0, 90)}…` : t);
  return [...quotes.filter((q) => !answers.some((a) => String(a ?? "").includes(q))).map((q) => `The note quotes "${cut(q)}", but that is not in what the resident said: check their words in Questions, then write the note again.`),
    ...[...datesIn(text)].filter(([k]) => !known.has(k)).map(([, raw]) => `The note mentions ${raw}, but that date is not in the session or the file: check the dates, then write the note again.`),
    ...(copied ? [`This sentence is the same as an earlier note: "${cut(copied)}". Add what was different about today, then write the note again.`] : []),
    ...newFacts(text, sources).map((x) => `The note says "${x}", but that is not in the session or the file: check it, then write the note again.`)];
}
// The full note carries the same facts as the main note: a sentence of rmsDetails whose key words are mostly in no section is
// shown to the worker to check (added to the main note, or taken out). Not RED by itself: the audit judges invented content.
const RMS_STOP = new Set("about after also and because been before both could from have into just more said says some that their them then there they this today told were what when which while with would your".split(" "));
// also: the rest of the main note (next steps, the questions asked). Day and month names and the lines code adds always count as said
// (dates are checked by rmsProblems).
const RMS_SAID = "monday tuesday wednesday thursday friday saturday sunday january february march april june july august september october november december met face to face in person no proof was saved so this is recorded as talk only until the next step produces some we asked answer agreed together";
export function rmsOnly(rms, sections = [], also = "") {
  const kw = (t) => (String(t).toLowerCase().match(/[a-z]{4,}/g) ?? []).filter((w) => !RMS_STOP.has(w)).map((w) => w.replace(/(ing|ed|s)$/, ""));
  const have = new Set(kw(`${sections.map((x) => x.text).join(" ")} ${also} ${RMS_SAID}`));
  return String(rms ?? "").split(/\n+/).map((l) => l.replace(/^[A-Z][^:.]{1,40}:\s*/, "")).flatMap((l) => l.match(/[^.!?]+[.!?]?/g) ?? []).map((x) => x.trim())
    .filter((x) => { const k = kw(x); return k.length >= 3 && k.filter((w) => have.has(w)).length / k.length < 0.5; });
}
// Numbers and names in the note that the session and file never gave (dates and quotes are checked above). At most 3.
const COMMON_CAPS = new Set(["The", "This", "That", "They", "Their", "Then", "There", "These", "She", "Her", "His", "And", "But", "When", "After", "Before", "During", "Today", "Next", "Asked", "Proof", "Proofs", "Pathway", "No", "On", "We", "Need", "About", "What", "How", "Safeguarding", "Time", "Steps", "Agreed", "Also", "Both", "Some", "Any", "All", "One", "Two", "Three", "Ring", "Post", "Check", "Bring", "Book", "Set", "Call", "Send", "Read", "Write", "Fill", "Find", "Take", "Get", "Keep", "Make", "Go", "Use", "Help", "Look", "Ask", "Tell", "Talk", "Pay", "Open", "Visit", "Meet", "See", "Start", "Stop", "Try", "Work", "Plan", "Rent", "Money", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December", "In", "Person", "Phone", "Video", "Text", "Message", "Room", "Office", "Support", "Mock", "NOT", "GIVEN", "OK", "Good", "Not", "Yes", "Talk", "Only", "Settled", "Positive", "Low", "Anxious", "Tired", "Unwell", "Angry", "Seemed", "Calm", "None", "Resident", "Worker"]);
// A short weekday ("Thu 17 Dec") is a fact only the dates can give: fine when a date in the session or file falls on it.
const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const dayOk = (w, src) => { const i = DAYS.indexOf(w.slice(0, 3).toLowerCase());
  return /^(sun|mon|tues?|wed|thu(?:rs?)?|fri|sat)$/i.test(w) && [...src.matchAll(/\b\d{4}-\d{2}-\d{2}\b/g)].some((m) => new Date(`${m[0]}T00:00:00Z`).getUTCDay() === i); };
export function newFacts(text, sources) {
  const src = String(sources ?? ""), low = src.toLowerCase(), t = String(text ?? "").replace(/"[^"]*"|“[^”]*”/g, " "); // quotes: checked word for word above
  const noDates = [...datesIn(t).values()].reduce((x, raw) => x.split(raw).join(" "), t).replace(/\b(19|20)\d{2}\b/g, " ");
  const nums = [...new Set(noDates.match(/£?\d+(?:[.:]\d+)?/g) ?? [])].filter((n) => !src.includes(n.replace(/^£/, "")));
  const names = [...new Set(noDates.match(/\b[A-Z][a-z]{2,}(?:\s[A-Z][a-z]{2,})*\b/g) ?? [])].flatMap((n) => n.split(/\s/)).filter((w) => !COMMON_CAPS.has(w) && !low.includes(w.toLowerCase()) && !dayOk(w, src));
  return [...nums, ...new Set(names)].slice(0, 3);
}

// Support plan goals: from the uploaded support plan, else from the plan text on file ("1) ... 2) ...").
export const goalsOf = (r) => (r.goals?.length ? r.goals.map((g) => g.text) : String(r.documents?.plan ?? "").split(/\b\d+\)\s*/).slice(1).map((x) => x.trim().replace(/\.$/, "")).filter(Boolean));

const addMonths = (d, m) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCMonth(x.getUTCMonth() + m); return x.toISOString().slice(0, 10); };

const withYear = (iso) => new Date(iso.slice(0, 10)).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
// The same outcome (near-identical words) marked "Outcome achieved" 3+ times for one resident: likely copied or recycled.
const outcomeWords = (t) => String(t ?? "").toLowerCase().replace(/[^a-z0-9£ ]+/g, " ").split(/\s+/).filter((w) => w.length > 2);
const alike = (a, b) => { const x = new Set(a), y = new Set(b), both = [...x].filter((w) => y.has(w)).length; return both / Math.max(1, new Set([...x, ...y]).size) >= 0.7; };
export function recycledOutcomes(notes, min = 3) {
  const groups = [];
  for (const n of notes.filter((n) => n.outcomeStatus === "Outcome achieved" && outcomeWords(n.outcomeText).length)) {
    const w = outcomeWords(n.outcomeText), g = groups.find((g) => alike(g.words, w));
    if (g) g.notes.push(n); else groups.push({ words: w, text: n.outcomeText, notes: [n] });
  }
  return groups.filter((g) => g.notes.length >= min).map((g) => ({ text: g.text, dates: g.notes.map((n) => n.date).sort(), noteId: g.notes[0].id }));
}
// Staff rule: a risk management plan is reviewed at least every 12 months.
export const planOverdue = (k, today) => /^\d{4}-\d{2}-\d{2}/.test(k.plan ?? "") && addMonths(k.plan.slice(0, 10), 12) < today;
export function alerts(r, today) {
  const out = [];
  const list = sessions(r);
  for (const x of lateSteps(r, today)) out.push({ kind: "Action overdue", text: `${x.text} (due ${shortDate(x.due)})` });
  for (const s of list) {
    const madeAt = s.createdAt ?? `${s.created ?? s.date}T12:00:00Z`;
    if (s.kind === "support" && !s.hasProof && Date.parse(`${today}T23:59:59Z`) - Date.parse(madeAt) > 2 * DAY && days(s.date, today) <= 30)
      out.push({ kind: "Proof missing", text: `${shortDate(s.date)}: ${s.title}`, noteId: s.id });
  }
  for (let m = 3; ; m += 3) {
    const due = addMonths(r.moveIn, m);
    if (due < today) continue;
    if (days(today, due) <= 14) out.push({ kind: "Review due", text: `${m}-month review on ${shortDate(due)}` });
    break;
  }
  const row = r.archived ? 0 : missedInRow(r.notes);
  if (row >= 2) out.push({ kind: "Missed visits in a row", text: `Missed ${row} visits in a row` });
  for (const k of r.risks.filter((k) => planOverdue(k, today))) out.push({ kind: "Risk plan out of date", risk: k.name, text: `${k.name}: plan dated ${withYear(k.plan)}, over 12 months old. Review it with ${r.name.split(" ")[0]}.` });
  for (const g of recycledOutcomes(r.notes ?? [])) out.push({ kind: "Likely copied or recycled outcome", text: `"${g.text}" marked achieved ${g.dates.length} times: ${g.dates.map(withYear).join(", ")}`, noteId: g.noteId });
  // Wellbeing (welfare) checks: about 3 a week once someone has been in for a week.
  const wb = (r.notes ?? []).filter((n) => n.supportType === "Welfare Check" && days(n.date, today) < 7).length;
  if (!r.archived && days(r.moveIn, today) >= 7 && wb < WELLBEING_PER_WEEK) out.push({ kind: "Welfare checks due", text: `${wb} of ${WELLBEING_PER_WEEK} welfare checks in the last 7 days` });
  // A risk scored 5+ needs a session on it at least every 2 weeks.
  const recent = list.filter((s) => s.kind === "support" && days(s.date, today) < 14);
  if (days(r.moveIn, today) >= 14) for (const k of r.risks.filter((k) => k.score >= 5 && !recent.some((s) => s.risks.includes(k.name))))
    out.push({ kind: "Risk not worked on", risk: k.name, text: `${k.name} (${k.score}/10): no session on it for 2+ weeks` });
  return out;
}

// Latest real contact (missed visits do not count), whatever order the notes were saved in.
export const lastContact = (r) => sessions(r).filter((s) => s.type !== "Missed").map((s) => s.date).sort().at(-1) ?? null;
export const sinceContact = (r, today) => { const l = lastContact(r); return l ? days(l, today) : null; };
export const notSeenForAWeek = (r, today) => contactLate(r, sinceContact(r, today)); // never seen counts too
// Meetings (face to face or video), calls and missed visits between two dates. Used by the quarters and the evidence pack.
export function contactCounts(r, from, to) {
  const inRange = sessions(r).filter((s) => s.date >= from && s.date <= to);
  return { meet: inRange.filter((s) => s.type === "Face to face" || s.type === "Video").length, calls: inRange.filter((s) => s.type === "Phone").length, missed: inRange.filter((s) => s.type === "Missed").length };
}

// Sidebar group for a resident, first match wins:
// Needs attention: no contact for longer than expected (or ever), an overdue action, or a RED audit.
// Due today: contact falls due today (last contact exactly the expected days ago), or an agreed step is due today.
// This week: everyone else.
// A booked visit counts on its own day; booked and not done by the end of that day needs attention.
export function groupFor(r, today) {
  const since = sinceContact(r, today) ?? Infinity, open = openItems(r), booked = bookedVisit(r)?.date;
  if (contactLate(r, sinceContact(r, today)) || r.audit?.rag === "RED" || lateSteps(r, today).length || booked < today) return "attention";
  if (booked === today || (!booked && since === contactEvery(r)) || open.some((x) => x.due === today)) return "today";
  return "week";
}

// One rule for "overdue", used by My day, Today, the welcome card and the Overdue lists: the "Needs attention" group above.
// overdueText says why in words: how many days the visit is late, or the late agreed steps, or the RED audit.
export const lateSteps = (r, today) => openItems(r).filter((x) => x.due && x.due < today);
export const isOverdue = (r, today) => groupFor(r, today) === "attention";
export function overdueText(r, today) {
  if (!isOverdue(r, today)) return "";
  const since = sinceContact(r, today), n = since - contactEvery(r), steps = lateSteps(r, today).length;
  if (contactLate(r, since)) return since === null ? "Overdue · never seen" : `Overdue ${n} day${n === 1 ? "" : "s"}`;
  if (bookedVisit(r)?.date < today) return "Overdue · booked visit not done";
  return steps ? `Overdue · ${steps} agreed step${steps === 1 ? "" : "s"} late` : "Overdue · file audited RED";
}

// Expected: one contact every expected period from move-in. Done: contacts recorded (missed visits do not count).
export function workerStats(residents, today) {
  const by = {};
  for (const r of residents.filter((x) => x.worker)) { // no key worker: on the "No key worker" list, not a worker card
    const w = (by[r.worker] ??= { worker: r.worker, residents: 0, expected: 0, done: 0, withProof: 0, overdue: 0, noContact: [], each: [] });
    const list = sessions(r).filter((s) => s.type !== "Missed");
    const last = lastContact(r);
    w.residents++;
    const expected = Math.max(0, Math.floor(days(r.moveIn, today) / contactEvery(r))); // one per full period since move-in
    w.expected += expected;
    w.done += list.length;
    w.each.push({ name: r.name, expected, done: list.length });
    w.withProof += list.filter((s) => s.hasProof).length;
    w.overdue += lateSteps(r, today).length;
    if (contactLate(r, last ? days(last, today) : null)) w.noContact.push({ id: r.id, name: r.name, days: last ? days(last, today) : null });
  }
  return Object.values(by).sort((a, b) => a.worker.localeCompare(b.worker));
}

// AI-suggested next steps: kept only if their basis is in what was typed this session. A date the session did not give
// becomes the next planned session, marked to confirm. Nothing here is saved until the worker accepts it.
export function checkSuggestions(list = [], { sources = "", nextSession }) {
  const said = norm(sources), given = datesIn(sources);
  return list.filter((x) => String(x.text ?? "").trim() && norm(x.basis ?? "").length > 3 && said.includes(norm(x.basis))).slice(0, 3).map((x) => {
    const ok = /^\d{4}-\d{2}-\d{2}$/.test(x.due ?? "") && given.has(`${+x.due.slice(8)} ${+x.due.slice(5, 7)}`);
    return { text: String(x.text).trim(), due: ok ? x.due : nextSession, dateSuggested: !ok, who: String(x.who ?? "").trim(), whoKind: x.whoKind, basis: x.basis, status: "suggested" };
  });
}
// shortcut: next planned session = a week after this one (weekly support); use the booked date once there is a diary.
export const nextPlanned = (date) => new Date(Date.parse(date) + 7 * DAY).toISOString().slice(0, 10);
// Words: anything between spaces that has a letter or digit in it ("£12", "GP", "don't").
export const wordCount = (text) => String(text ?? "").split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
export const wordsLeft = (text, min) => Math.max(0, min - wordCount(text));
// The full note's words that count: no paragraph headings ("About the visit:"), dates, days or times.
const NW_MONTH = /^\(?(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*[),.]?$/i, NW_DAY = /^\(?(mon|tues?|wed|thu|thurs?|fri|sat|sun)(day|nesday|rsday|urday)?[),.]?$/i;
const NUMDATE = /^\(?(\d{1,4}[/.-]\d{1,2}([/.-]\d{2,4})?|\d{1,2}[:.]\d{2}(am|pm)?|\d{1,2}(am|pm))[),.]?$/i, DAYNUM = /^\d{1,2}(st|nd|rd|th)?[,.]?$|^\d{4}[,.]?$/i;
export const noteWordCount = (text) => {
  const w = String(text ?? "").replace(/(^|\n)[ \t]*[^\n:.!?"“]{1,60}:[ \t]/g, "$1").split(/\s+/).filter((x) => /[\p{L}\p{N}]/u.test(x));
  const dated = (i) => NW_MONTH.test(w[i - 1] ?? "") || NW_MONTH.test(w[i + 1] ?? "");
  return w.filter((x, i) => !(NUMDATE.test(x) || NW_DAY.test(x) || (NW_MONTH.test(x) && (DAYNUM.test(w[i - 1] ?? "") || DAYNUM.test(w[i + 1] ?? ""))) || (DAYNUM.test(x) && dated(i)))).length;
};
// The worker's own words in one box: what is in it less what Elaborate added (aiAdded by key; older drafts: aiAddedWords for What you did).
export const ownIn = (i = {}, key = "summary") => Math.max(0, wordCount(i[key]) - Math.max(0, Number(i.aiAdded?.[key] ?? (key === "summary" ? i.aiAddedWords : 0)) || 0));
export const ownWords = (i = {}) => ownIn(i, "summary");
// The rule for a box on the page: "n1" and "fu-c0" are numbered boxes.
export const boxRule = (el = "") => SESSION_RULES.boxes.find((b) => b.el === el || (el.startsWith(b.el) && /^\d+$/.test(el.slice(b.el.length))));
const noneSaid = (t) => /^\s*(none|nothing|no|n\/a)\W*$/i.test(String(t ?? ""));
// Required boxes still under their minimum. An empty box is asked for elsewhere; a worry box only counts when a worry was raised.
export const shortBoxes = (i = {}) => SESSION_RULES.boxes.filter((b) => b.required && String(i[b.key] ?? "").trim() && (b.key !== "safeguardingNote" || i.safeguarding === "concern"))
  .map((b) => ({ ...b, left: Math.max(0, b.min - ownIn(i, b.key)) })).filter((b) => b.left);
// The line under a box: how many of their own words, and what to do if it is short. Required boxes say "Add"; the rest only suggest.
// added: the words Elaborate put in this box.
export function wordsNote(text, added, el) {
  const b = boxRule(el);
  if (!b) return { text: "", met: true };
  const own = Math.max(0, wordCount(text) - Math.max(0, Number(added) || 0)), left = Math.max(0, b.min - own);
  if (!wordCount(text)) return { text: b.required ? `At least ${b.min} words of your own.` : `Aim for ${b.min} words or more.`, met: false }; // nothing typed yet: no "0 of"
  if (b.key === "barriers" && noneSaid(text)) return { text: "✓", met: true };
  if (!left) return { text: `✓ ${own} words (${b.min} needed)`, met: true };
  return { text: `${own} of ${b.min} words. ${b.required ? `Add ${left} more` : `${left} more would help`}, or tap Write it out fully.`, met: false };
}
const ownLeft = (i = {}) => Math.max(0, SESSION_RULES.minWordsDid - ownWords(i));
// When the full note is short, ask the worker for the facts that would fill it, never pad. At most 3, none already answered.
export function gapQuestions(i = {}, name = "they") {
  const asked = new Set((i.gapAnswers ?? []).filter((g) => String(g.a ?? "").trim()).map((g) => g.q));
  const qs = [
    !String(i.residentDid ?? "").trim() && `What did ${name} do themselves?`,
    wordCount(i.outcome) < 6 && "What came out of it? Say it so it can be checked: a date, a reference or what was sent.",
    !String(i.barriers ?? "").trim() && "Did anything get in the way, or make it easier?",
    ownWords(i) < 80 && "What did you do, step by step? Add any calls, forms or reference numbers.",
    "Is there anything else that happened in the session that the note does not say yet?",
  ].filter((q) => q && !asked.has(q));
  return qs.slice(0, 3);
}
// Compliance: what a council or Housing Benefit reviewer looks for in a support note (evidence of more than minimal
// care, support or supervision). required: the worker gives it before the note is written; the rest show as gaps on Check note.
export const MET_AT = ["Resident's room", "Office", "Out in the community", "By phone"];
export const PRESENTED = ["Settled", "Positive", "Low mood", "Anxious", "Tired", "Unwell", "Angry or upset", "Seemed under the influence"];
export function complianceChecklist(i = {}, steps = []) {
  const has = (x) => String(x ?? "").trim().length > 0;
  return [
    { key: "visit", step: "visit", required: true, label: "Visit details: date, start, length, contact type, place", ok: has(i.start) && has(i.duration) && has(i.location), ask: `Add ${[!has(i.start) && "the start time", !has(i.duration) && "the length", !has(i.location) && "where it took place"].filter(Boolean).join(" and ") || "the visit details"}.` },
    { key: "present", step: "visit", required: true, label: "Who was there", ok: has(i.present), ask: "Say who was there." },
    { key: "presented", step: "presented", required: true, label: "How the resident presented", ok: (i.presented ?? []).length > 0 || has(i.presentedNote), ask: "Tap how they seemed today." },
    { key: "safeguarding", step: "presented", required: true, label: "Safeguarding check", ok: i.safeguarding === "none" || (i.safeguarding === "concern" && has(i.safeguardingNote)), ask: i.safeguarding === "concern" ? "Say in one line what the safeguarding concern is." : "Answer the safeguarding check: any concerns today?" },
    { key: "risk", step: "did", required: true, label: "Risk worked on, with its risk assessment score", ok: (i.risks ?? []).length > 0, ask: "Tick the risk or risks this session worked on." },
    { key: "did", step: "did", required: true, label: "What the worker did", ok: has(i.summary), ask: "Add what you did." },
    { key: "time", step: "did", required: true, label: "Time spent on each activity", ok: (i.timeOn ?? []).some((t) => +t.mins > 0), ask: "Pick the minutes for at least one activity under Time on each part." },
    { key: "resident", step: "did", required: true, label: "What the resident did themselves", ok: has(i.residentDid), ask: "Add what they did themselves." },
    { key: "words", step: "result", required: true, label: "The resident's own words", ok: has(i.words), ask: "Add what they said, in their words." },
    { key: "result", step: "result", required: false, label: "What came out of it", ok: has(i.outcome), ask: "Add what came out of it." },
    { key: "proof", step: "proof", required: false, label: "Proof on file", ok: has(i.proof) || (i.proofFiles ?? []).length > 0, ask: "No proof yet, so this counts as talk only." },
    { key: "barriers", step: "result", required: false, label: "Anything that got in the way", ok: has(i.barriers) || has(i.notDone), ask: 'Say what got in the way, or "None".' },
    { key: "next", step: "next", required: false, label: "Next step, date and who", ok: steps.length > 0 && !nextStepProblem(steps), ask: "Agree a next step with a date and who does it." },
  ];
}
export const complianceGap = (i, steps) => complianceChecklist(i, steps).find((x) => x.required && !x.ok);
// Everything still needed before the note can be written and signed, in the order of the session page, so the worker
// sees it while writing instead of as an error at the end. goalsNeeded: the resident has support plan goals to tick.
export function sessionLeft(i = {}, steps = [], { goalsNeeded = false, now, mode = "words" } = {}) {
  const left = complianceChecklist(i, steps).filter((x) => x.required && !x.ok).map(({ key, step, ask }) => ({ key, step, ask }));
  const when = i.date ? sessionDateProblem(i.date, i.start, now) : "";
  if (when) left.unshift({ key: "date", step: "visit", ask: when === "future" ? "The session can't be in the future: check the date and start time." : "That date is over 48 hours ago: save it as a late entry instead." });
  if (!String(i.home ?? "").trim()) left.push({ key: "home", step: "presented", ask: 'Say how their room or home was, or tap "Not seen today".' }); // blank shows as [NOT GIVEN] in the note
  const spent = (i.timeOn ?? []).reduce((a, t) => a + (+t.mins || 0), 0), length = parseInt(i.duration, 10);
  if (length > 0 && spent > length + 5) left.push({ key: "timeTotal", step: "did", ask: `The minutes under Time on each part add up to ${spent}, but the session was ${length} minutes: check them.` });
  if (goalsNeeded && !(i.goals ?? []).length) left.push({ key: "goal", step: "did", ask: "Tick the support plan goal this session worked on." });
  const WORDS = { summary: ["didWords", "did"], residentDid: ["residentWords", "did"], safeguardingNote: ["sgWords", "presented"] }; // an empty box is already asked for above
  for (const b of mode === "facts" ? [] : shortBoxes(i)) left.push({ key: WORDS[b.key][0], step: WORDS[b.key][1], ask: `Add ${b.left} more word${b.left > 1 ? "s" : ""} of your own to ${b.label}.` });
  const next = nextStepProblem(steps);
  if (next) left.push({ key: "next", step: "next", ask: next === "Add a next step, the date and who will do it." ? "Pick or write a next step, with a date and who does it." : next });
  const order = ["visit", "presented", "did", "result", "next"];
  return left.sort((a, b) => order.indexOf(a.step) - order.indexOf(b.step));
}

// What still stops a draft being signed: an unconfirmed suggestion, the next-step rule, the compliance checklist, then the minimum words.
// mode: the organisation's setting (CHECK_MODES), sent with the draft. "facts" swaps the word minimums for factProblems;
// the safeguarding check, the required checklist, the next step and the score out of 20 hold in both.
export function signProblem(draft) {
  const facts = draft.checkMode === "facts";
  const waiting = (draft.suggested ?? []).filter((x) => x.status === "suggested");
  if (waiting.length) return `Answer each suggested next step first (${waiting.length} waiting).`;
  const steps = nextStepProblem(agreedSteps(draft));
  if (steps) return steps;
  const gap = draft.input && "safeguarding" in draft.input && complianceGap(draft.input); // drafts from before the checklist are not held to it
  if (gap) return gap.ask;
  if (facts) { const blanks = draftBlanks(draft); return factProblems(draft.input, agreedSteps(draft), draft.note)[0] ?? (blanks.length ? `Fill in or remove: ${blanks.join(", ")}` : ""); }
  const did = ownLeft(draft.input);
  if (did) return `Add a bit more about what you did (${did} more word${did > 1 ? "s" : ""}).`;
  const short = shortBoxes(draft.input).find((b) => b.key !== "summary");
  if (short) return `Add ${short.left} more word${short.left > 1 ? "s" : ""} of your own to ${short.label}.`;
  const details = wordsLeft(draft.note?.rmsDetails, SESSION_RULES.minWordsDetails), blanks = draftBlanks(draft);
  return details ? `The full note needs ${details} more word${details > 1 ? "s" : ""}. Answer the questions about what is missing, then elaborate it again.`
    : blanks.length ? `Fill in or remove: ${blanks.join(", ")}` : "";
}
// ---------- How notes are checked before signing (Settings, admin, per organisation) ----------
// words: today's rule, the SESSION_RULES.boxes minimums block signing. facts: no word minimums; signing waits for the facts instead.
export const CHECK_MODES = { words: "Word counts", facts: "Fact checks" };
export const checkModeOf = (x) => (x === "words" ? "words" : "facts"); // the default is Fact checks
// Said instead of their words: the note says so plainly and never makes up a quote, rating or feeling.
export const NOT_SAID = { declined: "declined to answer", "not asked": "was not asked", "unable to answer": "was unable to answer" };
export const notSaidLine = (first, k) => `${first} ${NOT_SAID[k]}${k === "not asked" ? " for their own words" : " when asked for their own words"}`;
export const notSaid = (t) => { const k = String(t ?? "").trim().toLowerCase().replace(/[.!]$/, ""); return k in NOT_SAID ? k : ""; };
// How their words were written down: their exact words (every older draft too), or the worker's own words for what they said.
export const WORD_KINDS = { quote: "Exact quote", own: "In my words", none: "No quote today" };
export const OWN_WORDS = "In the worker's words, not a quote:", TRANSLATION = "Translation:";
const unquoted = (t) => String(t ?? "").replace(/["“”]/g, "").replace(/\s+/g, " ").trim();
export const translationLine = (t) => (unquoted(t) ? `${TRANSLATION} ${unquoted(t)}` : "");
export function wordsLine(first, words, { kind = "", translation = "" } = {}) {
  const w = String(words ?? "").trim();
  if (!w) return "";
  if (notSaid(w)) return `${notSaidLine(first, notSaid(w))}.`;
  return kind === "own" ? `${OWN_WORDS} ${unquoted(w)}` : [`${first} said: "${w}"`, translationLine(translation)].filter(Boolean).join(" ");
}
// Takes quote marks off anything that came from a paraphrase or a translation (texts). A quote also typed as their exact words (typed) stays.
export function unquote(text, texts = [], typed = []) {
  const flat = (t) => String(t ?? "").toLowerCase().replace(/["“”]/g, "").replace(/\s+/g, " ").trim().replace(/[.,!?]+$/, ""), has = (list, q) => list.some((x) => flat(x).includes(q));
  return String(text ?? "").replace(/["“]([^"“”]+)["”]/g, (m, q) => (flat(q) && has(texts, flat(q)) && !has(typed, flat(q)) ? q : m));
}
// A change in how someone feels or what they can do (not an activity done). Only allowed when the input says it.
const CHANGE = /\b(less|more|felt|feels?|feeling|seem(?:s|ed)?|now|became|becoming|was)\s+(anxious|worried|stressed|confident|calm(?:er)?|relaxed|independent|motivated|happ(?:y|ier)|settled|overwhelmed|capable|able to cope)\b|\b(improved|improvement in|reduced anxiety|grown in confidence|more confident|less anxious|wellbeing (?:has )?improved)\b/gi;
const RATING = /\b\d{1,2}\s*(?:\/|out of)\s*(?:5|10)\b/gi; // a risk score ("scored 7/10 on the risk assessment") is not a rating they gave
const has = (x) => String(x ?? "").trim().length > 0;
// What stops signing in fact-check mode, most important first: a missing fact (who, what, when, outcome), a contradiction,
// or a claim the input does not support. A completed activity is a fact; a change in ability or wellbeing is a claim.
export function factProblems(i = {}, steps = [], note = {}) {
  const results = i.stepResults ?? [], full = [...(note?.sections ?? []).map((s) => s.text), note?.rmsDetails].filter(Boolean).join("\n");
  // The name of today's focus or a goal ("Opening letters without feeling overwhelmed") is not a claim about how they felt.
  const text = [i.focusTitle, ...(i.goals ?? [])].filter(has).reduce((t, name) => t.replace(new RegExp(String(name).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), ""), full);
  const said = [i.words, i.wentWell, i.felt?.words, i.tell, i.summary, i.outcome, i.residentDid, i.presentedNote, ...(i.answers ?? []).map((a) => a?.a), ...results].filter(Boolean).join("\n").toLowerCase();
  const out = [];
  if (!has(i.present)) out.push("Missing fact: say who was there.");
  if (!has(i.summary) && !results.length) out.push("Missing fact: say what you did.");
  if (!has(i.date) || !has(i.start)) out.push("Missing fact: say when the visit was (date and start time).");
  if (!has(i.outcome) && !results.length) out.push('Missing fact: say what came out of it, or "Nothing yet".');
  const doneAny = results.some((r) => /done together|did it alone/i.test(r));
  if (i.outcomeStatus === "Outcome achieved" && results.length && !doneAny && !has(i.outcome)) out.push("Contradiction: the outcome is marked achieved, but no step was done. Change one of them.");
  if (notSaid(i.felt?.words) && i.felt?.pick) out.push("Contradiction: a rating of how today felt is picked, but you said they declined it. Remove one.");
  const seen = (i.presented ?? []).map((x) => String(x).toLowerCase()); // the worker's own tap: "seemed settled" is their observation
  for (const m of new Set([...text.matchAll(CHANGE)].map((x) => x[0].toLowerCase()))) if (!said.includes(m) && !(/^(seem|seems|seemed|was)\s/.test(m) && seen.includes(m.split(/\s+/).at(-1)))) out.push(`Not supported: the note says "${m}", but nothing you gave says that. Take it out, or add who said it.`);
  if (!i.felt?.pick || notSaid(i.felt?.words)) for (const m of new Set([...text.matchAll(RATING)].filter((x) => !/score|risk/i.test(text.slice(Math.max(0, x.index - 30), x.index))).map((x) => x[0].toLowerCase()))) if (!said.includes(m)) out.push(`Not supported: the note gives a rating ("${m}") that nobody gave. Take it out.`);
  return out;
}
// Template blanks ("[yes or no]") left in what the worker typed or in the full note. The history of typing (typed) is not checked.
export function draftBlanks(draft) {
  const { typed, ...input } = draft?.input ?? {}, n = draft?.note ?? {};
  return placeholders([JSON.stringify(input), ...(n.sections ?? []).map((s) => s.text), n.rmsDetails, n.crmSummary, n.nextStep].join("\n"));
}
export const agreedSteps = (draft) => [...(draft.input?.nextSteps ?? []), ...(draft.suggested ?? []).filter((x) => x.status === "accepted").map(({ text, due, who }) => ({ text, due, who }))];

// ---------- Dates and times for the pickers (local time, UK words) ----------
const pad2 = (n) => String(n).padStart(2, "0");
export const localIso = (d = new Date()) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const atLocal = (iso, time = "00:00") => new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10), +time.slice(0, 2), +time.slice(3, 5));
export const addDays = (iso, n) => { const d = atLocal(iso); d.setDate(d.getDate() + n); return localIso(d); };
export const dayWords = (iso) => atLocal(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" }).replace(",", "");
// "Next session": the resident's usual weekday (most common in their last four sessions), at least 5 days on so a weekly visit isn't set for tomorrow; else a week on.
export function nextSessionDate(pastDates, from) {
  const recent = [...pastDates].filter((d) => d <= from).sort().slice(-4), count = {};
  for (const d of recent) count[atLocal(d).getDay()] = (count[atLocal(d).getDay()] ?? 0) + 1;
  const usual = Object.entries(count).sort((a, b) => b[1] - a[1])[0]?.[0];
  if (usual === undefined) return addDays(from, 7);
  for (let i = 5; i <= 11; i++) if (atLocal(addDays(from, i)).getDay() === +usual) return addDays(from, i);
}
// A booked next visit: r.booked = { date, time, by, at }, one per resident, so booking again moves it. It is used up by a visit
// (or a missed visit) recorded after the booking, or by a session open for it. A welfare check does not use it up. null when there is none.
export function bookedVisit(r) {
  const b = r?.booked;
  if (!b?.date || r.session?.date >= b.date) return null;
  return sessions(r).some((s) => s.date >= b.date && (s.createdAt ?? "") > b.at && (s.kind === "support" || s.type === "Missed")) ? null : b;
}
// The next visit on or after a date: the booked one, else their usual weekday.
export function nextVisitDate(r, from) {
  const b = bookedVisit(r);
  return b?.date >= from ? b.date : nextSessionDate(sessions(r).filter((s) => s.type !== "Missed").map((s) => s.date), from);
}
export const endTime = (start, mins) => { const t = (+start.slice(0, 2) * 60 + +start.slice(3, 5) + +mins) % 1440; return `${pad2(Math.floor(t / 60))}:${pad2(t % 60)}`; };
export const roundTo5 = (d = new Date()) => { const t = Math.round((d.getHours() * 60 + d.getMinutes()) / 5) * 5 % 1440; return `${pad2(Math.floor(t / 60))}:${pad2(t % 60)}`; };
// Can a session on this date (and start time) still get a normal note? "future", "late" (past the 48-hour rule) or "".
export function sessionDateProblem(iso, time, now = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso ?? "")) return "future";
  if (iso > localIso(now)) return "future";
  return now - atLocal(iso, time || "23:59") > SESSION_RULES.lateEntryHours * 36e5 ? "late" : "";
}
// Quick start times from the resident's preferences ("Mornings work best" → Morning 10:00).
export const prefTimes = (pref = "") => [["morning", "Morning", "10:00"], ["lunch", "Lunchtime", "12:00"], ["afternoon", "Afternoon", "14:00"], ["evening", "Evening", "18:00"]]
  .filter(([k]) => pref.toLowerCase().includes(k)).map(([, label, time]) => ({ label: `${label} ${time}`, time }));
// Review (every 3 months from move-in) and Council deadline (BCC) flags for the calendar.
export function calendarFlags(r) {
  const out = new Map();
  for (let m = 3; m <= 120; m += 3) out.set(plusMonths(r.moveIn, m), `${m}-month review`); // same dates as the quarterly reviews (review.js)
  if (r.deadline) out.set(r.deadline, "Council deadline (BCC)");
  return out;
}
export const whenWords = (date, start, mins) => `${dayWords(date)}${start ? `, ${start}${mins ? `–${endTime(start, mins)} (${mins} min)` : ""}` : ""}`;

// ---------- Get ready ----------
// The handover from the last session, in a few plain lines. Newer notes keep these as fields; older ones are read from the note text.
const firstSentence = (t) => String(t ?? "").trim().split(/(?<=[.!?])\s+/)[0] ?? "";
export function handoverLines(n, analysis) {
  if (!n) return null;
  const said = Array.isArray(n.words) ? n.words[0] : n.words; // a sessions() row has the quotes as a list
  const quote = String((!notSaid(said) && said) || String(n.text ?? "").match(/"[^"]+"|“[^”]+”/)?.[0] || "").trim().replace(/^["“]+|["”]+$/g, "");
  const section = String(n.text ?? "").match(/what we did:\s*(?:\[mock\]\s*)?([^.!?]+[.!?])/i)?.[1]; // notes are "Heading: text" sections in a row
  const weDid = section || String(n.text ?? "").split(/(?<=[.!?])\s+/).find((x) => /\bwe\b/i.test(x) && !/^(next step|we started from)/i.test(x.trim()))?.replace(/^during the session we /i, "We ");
  const did = firstSentence(n.summary) || weDid || n.title || firstSentence(n.text), came = n.outcomeText || "";
  return {
    did: did === came ? "" : did,
    came,
    said: quote,
    seemed: (n.presented ?? []).join(", ").toLowerCase() || String(n.text ?? "").match(/presented as:?\s*([^.]+)/i)?.[1]?.trim() || "",
    worries: [n.safeguarding === "concern" && `Safeguarding: ${n.safeguardingNote || "a concern was raised"}`, ...(analysis?.concerns ?? []).map((c) => c.text)].filter(Boolean),
  };
}
// Questions for today: last time's open next steps first, said to them like talk ("Last time you were going to ring the GP.
// How did that go?", askAbout in voice.js: never the note's own words), then the prepared ones. first: their first name.
// ASK_MAX before the focus, the same list on Get ready, the session screen and the write-up: last time's agreed step first,
// then one more of last time's steps, then the best prepared question. Near-identical ones are asked once; the general
// "How have things been" goes last (the check-in asks it anyway). Anything past ASK_MAX is moreQuestions(): optional.
export const ASK_MAX = 3;
const GENERIC = "How have things been for you since last time?";
export const SINCE_Q = "Since last time"; // forRisk of the question about missed visits and short contacts (nextprep.js sinceQuestion): always asked first
const STOP = new Set("last time you we were was going to agreed how did that go the a an and your said have has been for since is of on in it i at with do what things are about this week".split(" "));
const keyWords = (t) => new Set(String(t).toLowerCase().match(/[a-z']{3,}/g)?.filter((w) => !STOP.has(w)) ?? []);
const sameQ = (a, b) => { if (a === b) return true; const x = keyWords(a), y = keyWords(b), n = [...x].filter((w) => y.has(w)).length; return n >= Math.max(1, Math.min(x.size, y.size) * 0.6); };
// A prepared question about last time that shares 2 or more key words with a carried step's question asks the same thing:
// "look at the local drug and alcohol service" and "look at the drink and drug service" (look, drug, service). The carried one stays.
const LAST = /\blast time\b|\bwere going to\b|\bwe agreed\b/i;
export const sameStep = (carriedQ, prepQ) => LAST.test(prepQ) && [...keyWords(carriedQ)].filter((w) => keyWords(prepQ).has(w)).length >= 2;
function allQuestions(open, questions, first) {
  const every = open;
  if (first) { const ours = new Set(promises(open, first).map((x) => x.i)); open = open.filter((x, i) => !ours.has(x.key ?? i)); } // what we said we would do has its own screen: never asked as if it were theirs
  const fu = [...new Set([...open.filter((x) => x.ask), ...open.filter((x) => !x.ask)].slice(0, 3).map((x) => askAbout(x, first)).filter(Boolean))], own = fu.filter((t) => t !== GENERIC); // a shared activity's own follow-up first
  const all = questions.filter((q) => q?.text && !every.some((x) => q.text.includes(x.text)) && ![...own, ...every.map((x) => askAbout(x, first))].some((t) => sameStep(t, q.text))), lead = all.filter((q) => q.forRisk === SINCE_Q), prep = all.filter((q) => q.forRisk !== SINCE_Q);
  const order = [...lead, ...own.slice(0, 2).map((text) => ({ text, forRisk: "Last time's next step" })), ...prep.slice(0, 1), ...own.slice(2).map((text) => ({ text, forRisk: "Last time's next step" })), ...prep.slice(1),
    ...(fu.includes(GENERIC) && !lead.length ? [{ text: GENERIC, forRisk: "Last time's next step" }] : [])];
  if (!own.length && order.at(-1)?.text === GENERIC) order.unshift(order.pop()); // no clear step to ask about: the general one is the follow-up
  return order.reduce((out, q) => (out.some((x) => sameQ(x.text, q.text)) ? out : [...out, q]), []);
}
export const readyQuestions = (open = [], questions = [], max = ASK_MAX, first = "") => allQuestions(open, questions, first).filter((q, i) => i < max || q.own); // own: written by the worker for today, so always asked
export const moreQuestions = (open = [], questions = [], first = "") => allQuestions(open, questions, first).slice(ASK_MAX).filter((q) => !q.own);

// This quarter's signed sessions (quarters run from move-in): average score /20, how many, how many RED. Missed visits and unscored notes don't count.
export function quarterScores(r, today) {
  const q = quarters(r.moveIn, today).at(-1);
  const list = sessions(r).filter((s) => s.date >= q.start && s.date <= today && s.score != null);
  return { q: q.q, n: list.length, avg: list.length ? Math.round((list.reduce((t, s) => t + s.score, 0) / list.length) * 10) / 10 : null, red: list.filter((s) => s.rag === "RED").length };
}
