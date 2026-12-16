// Note wording check: plain code, no AI. Scores each note on 7 points and finds writing mistakes, like the sample
// "Note wording breakdown" report. Shared by the browser (live flags, Wording tab, worker view, PDF) and the server
// (support log). Pure functions only. Signed notes are never changed: the report says to add a LATE ENTRY.

const DAY = 864e5;
const words = (t) => String(t ?? "").match(/[A-Za-z0-9£'’-]+/g) ?? [];
const norm = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const sentences = (t) => String(t ?? "").split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean);
const re = (list) => new RegExp(`\\b(?:${list.join("|")})\\b`, "gi");
export const firstName = (n) => String(n ?? "").trim().split(/\s+/)[0] || "the resident";
export const initialsOf = (n) => String(n ?? "").split(/\s+/).filter(Boolean).map((p) => p[0]).join("").slice(0, 2).toUpperCase();
const dm = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : "");
const addDays = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const short = (iso) => `${+iso.slice(8, 10)} ${MONTHS[+iso.slice(5, 7) - 1]}`;

// ---------- Word lists (one place: live flags, Check and sign and the report all use these) ----------
// Jargon: [pattern, use instead]. "(leave out)" means the sentence reads fine without it.
export const JARGON = [
  ["meaningful", "(leave out)"], ["meaningfully", "(leave out)"], ["in relation to", "about"], ["with regards? to", "about"], ["in terms of", "about"],
  ["cumulative", "(leave out)"], ["proactively", "(say what they did)"], ["frameworks?", "tools"], ["trajector(?:y|ies)", "progress"],
  ["therapeutic interventions?", "(leave out, say what you did)"], ["self[- ]?efficacy", "confidence"], ["catastrophi[sz]ing", "expecting the worst"],
  ["engaging", "taking part"], ["engaged (?:well )?with", "took part in"], ["holistic(?:ally)?", "(leave out)"], ["utili[sz](?:e|ed|es|ing)", "use"],
  ["facilitat(?:e|ed|es|ing)", "help"], ["going forward", "from now on"], ["moving forward", "from now on"], ["empower(?:ed|ing|ment)?", "help"],
  ["coping (?:mechanisms|strategies)", "ways to cope"], ["psycho-?education", "(say what you explained)"], ["ascertain(?:ed)?", "find out"],
  ["commenc(?:e|ed|es|ing)", "start"], ["prior to", "before"], ["resilience", "(say what they did)"],
  ["signposted", "told them about [service]"],
];
// Talk words that hide what was done. aicore.js flags these live as "talk only"; the report counts them per note.
export const VAGUE_VERBS = ["discussed", "explored", "encouraged", "went through", "the importance of", "revisited", "talked about", "spoke about", "touched base", "checked in", "had a chat", "chatted"];
// Labels instead of facts (point 5).
export const JUDGING = ["rude", "aggressive", "hostile", "manipulative", "attention[- ]seeking", "non[- ]compliant", "uncooperative", "difficult", "lazy", "unmotivated",
  "challenging behaviou?r", "kicked off", "receptive", "demanding", "in denial", "refused to engage", "disengaged", "volatile", "bad attitude", "argumentative"];
// Common misspellings and wrong words: [pattern, right word].
export const SPELLING = [
  ["definately", "definitely"], ["seperate(?:ly)?", "separate"], ["recieved?", "received"], ["accomodation", "accommodation"], ["alot", "a lot"],
  ["could of", "could have"], ["would of", "would have"], ["should of", "should have"], ["untill", "until"], ["tommorr?ow", "tomorrow"], ["tomorow", "tomorrow"],
  ["occured", "occurred"], ["begining", "beginning"], ["beleive[ds]?", "believe"], ["goverment", "government"], ["enviroment", "environment"],
  ["neccessary", "necessary"], ["necesary", "necessary"], ["arguement", "argument"], ["wich", "which"], ["thier", "their"], ["truely", "truly"], ["apparantly", "apparently"],
  ["refered", "referred"], ["appologi[sz]e", "apologise"], ["independant", "independent"], ["calender", "calendar"], ["collegue", "colleague"],
  ["sucessful", "successful"], ["adress", "address"], ["buisness", "business"], ["wierd", "weird"], ["payed", "paid"], ["organiz(?:e|ed|ing)", "organise"],
  ["apologiz(?:e|ed)", "apologise"], ["recogniz(?:e|ed)", "recognise"], ["realiz(?:e|ed)", "realise"], ["behavior", "behaviour"], ["favor", "favour"], ["counselor", "counsellor"],
];
const JARGON_RE = JARGON.map(([p, use]) => [new RegExp(`\\b${p}\\b`, "gi"), use]);
const SPELL_RE = SPELLING.map(([p, use]) => [new RegExp(`\\b${p}\\b`, "gi"), use]);
const VAGUE_RE = re(VAGUE_VERBS.map((v) => v.replace(/ /g, "\\s+")));
const JUDGE_RE = re(JUDGING);
const one = (rx) => new RegExp(rx.source, "i"); // a non-global copy for .test()
const UNDERSTAND = /\b(understood|understanding|understands|aware(?:ness)?|insight|recogni[sz]ed|acknowledged|was receptive|would be beneficial)\b/i;
const DONE = /\b(rang|phoned|called|e-?mailed|texted|wrote|written|filled (?:in|out)|completed|booked|sent|submitted|applied|registered|paid|visited|went (?:to|with)|took|printed|signed|set up|opened|bought|cooked|cleaned|attended|collected|delivered|referred|checked|looked up|showed|made|gave|read|listed|agreed|saved|uploaded|cancelled|changed|moved|met)\b/i;
const FUTURE = /\b(will|plans? to|planning to|going to|intends? to|hopes? to|would like to|aims? to)\b/gi;
const SPECIFIC = /\b(forms?|letters?|calls?|called|rang|phoned|e-?mail(?:ed)?|website|online|app|gp|doctor|council|dwp|universal credit|uc|pip|esa|bank|college|course|job ?centre|benefits?|nhs|pharmacy|dentist|food ?bank|appointments?|applications?|referrals?|ref(?:erence)?|budget|cv|direct debit|rent|bill|meter|tenancy|licence|proofs?|screenshot|receipt)\b/i;
const MONTH = "jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec";
const DATED = new RegExp(`\\b\\d{4}-\\d{2}-\\d{2}\\b|\\b\\d{1,2}(?:st|nd|rd|th)? (?:${MONTH})[a-z]*\\b|\\b\\d{1,2}/\\d{1,2}(?:/\\d{2,4})?\\b|\\b(?:${MONTH})[a-z]* \\d{1,2}\\b`, "i");
const NEXT = /\b(next(?: step)?s?|follow[- ]up|by)\b/i;
// The resident's pronouns on file, as the AI context's PRONOUNS line (prompts/system.md 3.12). None on file: never guessed from the name.
const PRONOUN_SETS = { he: "he/him/his", she: "she/her/hers", they: "they/them/their" };
export const pronounLine = (p) => PRONOUN_SETS[String(p ?? "").toLowerCase().split("/")[0]] ?? "not on file: use their first name or they/them, never guess";
const PRONOUNS = { he: /\b(she|her|hers|herself)\b/gi, she: /\b(he|him|his|himself)\b/gi, they: null };

// "…words around it…": where a mistake is in the note.
export function around(text, start, end, n = 45) {
  let a = Math.max(0, start - n), b = Math.min(text.length, end + n);
  while (a > 0 && /\S/.test(text[a - 1]) && a < start) a++; // whole words only
  while (b < text.length && /\S/.test(text[b]) && b > end) b--;
  return `${a > 0 ? "…" : ""}${text.slice(a, b).replace(/\s+/g, " ").trim()}${b < text.length ? "…" : ""}`;
}

// Writing mistakes in one piece of text, with positions, for live flags and the report. Vague verbs are not here:
// aicore.js flags them live as "talk only", so they are counted separately (no duplicate warnings).
// ctx: { others: [names] (report only; live flags check other residents in aicore.js), first, pronouns: "he" | "she" | "they" }
export function writingMistakes(text, ctx = {}) {
  text = String(text ?? "");
  const out = [], add = (rule, m, use, why, extra = {}) => out.push({ rule, start: m.index, end: m.index + m[0].length, match: m[0], use, why, ...extra });
  for (const [rx, use] of JARGON_RE) for (const m of text.matchAll(rx)) if (!out.some((x) => x.start <= m.index && m.index < x.end)) add("jargon", m, use, "jargon: use plain words");
  for (const [rx, use] of SPELL_RE) for (const m of text.matchAll(rx)) add("spelling", m, use, "spelling or wrong word");
  for (const m of text.matchAll(JUDGE_RE)) add("judging", m, "(say what they said or did)", "a label, not a fact");
  for (const m of text.matchAll(/([a-z)]+)([.!?])([A-Z][a-z]+)/g)) add("space", m, `${m[1]}${m[2]} ${m[3]}`, "missing space after a full stop");
  let at = 0;
  for (const s of sentences(text)) {
    const i = text.indexOf(s, at); at = i + s.length;
    if (words(s).length >= 55) out.push({ rule: "long", start: i, end: i + s.length, match: s, use: "split into 2 or 3 short sentences", why: "too long to read easily", words: words(s).length });
  }
  for (const name of ctx.others ?? []) for (const part of new Set([name, firstName(name)])) {
    if (part.length < 3 || part.toLowerCase() === String(ctx.first ?? "").toLowerCase()) continue;
    for (const m of text.matchAll(new RegExp(`\\b${part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "g"))) if (!out.some((x) => x.rule === "other" && x.start <= m.index && m.index < x.end)) add("other", m, "(remove: another resident)", "names another resident");
  }
  // Wrong pronoun: only in a sentence that names the resident, and only when their pronouns are on file.
  const wrong = ctx.first && PRONOUNS[ctx.pronouns];
  if (wrong) { at = 0; for (const s of sentences(text)) { const i = text.indexOf(s, at); at = i + s.length; if (!new RegExp(`\\b${ctx.first}\\b`).test(s)) continue; for (const m of s.matchAll(wrong)) add("pronoun", { index: i + m.index, 0: m[0] }, ctx.pronouns === "he" ? "he / him / his" : "she / her", `wrong pronoun for ${ctx.first}`); } }
  return out.sort((a, b) => a.start - b.start);
}

// Session length in minutes: a field on the note if there is one, else "45 mins" / "1hr" in the text. null if not known.
export function minutesOf(n) {
  const v = n.minutes ?? n.duration ?? n.mins;
  if (v != null && v !== "" && !Number.isNaN(parseFloat(v))) return /h/i.test(String(v)) ? parseFloat(v) * 60 : parseFloat(v);
  const t = String(n.text ?? ""), m = t.match(/\b(\d{1,3})\s*(?:mins?|minutes)\b/i), h = t.match(/\b(\d(?:\.\d)?)\s*(?:hrs?|hours?)\b/i);
  return m ? +m[1] : h ? +h[1] * 60 : null;
}
const lengthLabel = (m) => (m == null ? "?" : m % 60 === 0 ? `${m / 60}hr` : `${m}min`);
const sentenceKeys = (t) => sentences(t).map(norm).filter((k) => k.split(" ").length >= 8);

export const POINTS = ["{First}'s own words quoted", "A result you can check (not 'understanding')", "Says what happened, not plans", "Enough detail for the session length",
  "Facts, not judging words", "Specific (names the form, call, website) and not copied from other notes", "Ends with a dated next step"];
export const ragOf = (score) => (score == null ? null : score >= 6 ? "GREEN" : score >= 4 ? "AMBER" : "RED");

// One note on the 7 points. ctx: { first, others, pronouns, copies: Map(sentence key → number of notes it is in) }
export function checkNote(n, ctx = {}) {
  const text = String(n.text ?? ""), first = ctx.first ?? "the resident", w = words(text).length, minutes = minutesOf(n);
  const sents = sentences(text), nextSent = [...sents].reverse().find((s) => NEXT.test(s)) ?? "";
  const vague = text.match(VAGUE_RE) ?? [], future = sents.filter((s) => s !== nextSent).join(" ").match(FUTURE) ?? [], done = sents.filter((s) => s !== nextSent && DONE.test(s)).length;
  const copied = sentences(text).filter((s) => { const k = norm(s); return k.split(" ").length >= 8 && (ctx.copies?.get(k) ?? 0) > 1; });
  const mistakes = writingMistakes(text, ctx), judging = mistakes.filter((x) => x.rule === "judging");
  const need = minutes ? Math.max(20, minutes * 2) : 30;
  const hasQuote = /["“][^"”]{3,}["”]/.test(text);
  const hasResult = DONE.test(text) || /£\s?\d|\bref(?:erence)?\b/i.test(text);
  const plans = future.length >= 2 && future.length > done;
  // As in the sample: 3 or more vague verbs means the note says talk happened, not what happened (point 3).
  const points = [hasQuote, hasResult, !plans && vague.length < 3, w >= need, !judging.length, !copied.length && SPECIFIC.test(text), !!nextSent && DATED.test(nextSent)];
  const due = short(addDays(n.date, 7)), problems = [];
  const p = (key, label, fix) => problems.push({ key, label, fix });
  if (!points[0]) p("quote", `No quote from ${first}`, "add one thing they said, in quotes");
  if (!points[1]) UNDERSTAND.test(text) ? p("result", "'Understanding' given as the result", "write a result you can check") : p("result", "No result you can check", "write what changed: a form sent, an appointment booked, money paid");
  if (plans) p("plans", "Says what is planned, not what happened", "write what you did together this session");
  if (!points[3]) p("short", `Short for ${minutes ? `a ${lengthLabel(minutes)} session` : "a session"} (${w} words)`, `add what you did, what ${first} said and the result`);
  if (!points[4]) p("judging", `Judging words (${[...new Set(judging.map((x) => x.match.toLowerCase()))].join(", ")})`, "describe what happened ('she ended the call after a minute'), not a label ('rude')");
  if (vague.length >= 3) p("vague", `${vague.length} vague verbs (${[...new Set(vague.map((v) => v.toLowerCase().replace(/\s+/g, " ")))].slice(0, 3).join(", ")})`, "say what was actually done");
  if (copied.length) p("copied", `${copied.length} sentence(s) copied in other notes`, `Write this note fresh for this session. Copied line: "${copied[0]}"`);
  if (!points[5] && !copied.length) p("specific", "Does not name the form, call, website or service", "name what you used together");
  if (!points[6]) p("next", "No dated next step", `End with: Next: [what], [who], by ${due}.`);
  const score = points.filter(Boolean).length;
  return { id: n.id, date: n.date, worker: n.worker ?? "", words: w, minutes, length: lengthLabel(minutes), points, score, rag: ragOf(score), problems, mistakes, vague: vague.length, copied, text };
}

const TOP = {
  quote: ["No quote from {First}", 'Write one thing {First} said, in quote marks. e.g. {First} said: "[their words]".'],
  result: ["No result you can check ('understanding' instead)", "Write what changed: a form sent (ref), an appointment booked (date), money paid."],
  plans: ["Plans written instead of what happened", "Write what you did together this session; put plans in the next step."],
  short: ["Too little detail for the session length", "Add what you did, what {First} said and the result. Record the real session length."],
  judging: ["Judging words (rude, aggressive, receptive…)", "Describe what happened ('she ended the call after a minute'), not a label."],
  vague: ["Vague verbs (discussed, explored…) instead of what was done", "Say what was actually done: 'we rang [service] and booked [date]' instead of 'we discussed'."],
  copied: ["Sentences copied from other notes", "Write each note fresh for that session."],
  specific: ["Does not name the form, call, website or service", "Name it: 'we filled in the [form]', 'we rang [service]'."],
  next: ["No dated next step", "End with: Next: [what], [who], by {due}."],
};

// The whole report for one resident (or one worker's residents, or a support log).
// notes: [{ id, date, text, worker, minutes?, contact?, resident? }]. opts: { name, others: [{ name, notes }], pronouns }.
export function wordingReport(notes, opts = {}) {
  const list = notes.filter((n) => n.contact !== "Missed" && String(n.text ?? "").trim()).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const first = firstName(opts.name);
  // How many notes each long sentence is in: this resident's and everyone else's.
  const copies = new Map();
  for (const t of [...list.map((n) => n.text), ...(opts.others ?? []).flatMap((o) => (o.notes ?? []).map((n) => n.text))]) for (const k of new Set(sentenceKeys(t))) copies.set(k, (copies.get(k) ?? 0) + 1);
  const otherNames = (opts.others ?? []).map((o) => o.name).filter(Boolean);
  const checked = list.map((n) => {
    const f = n.resident ? firstName(n.resident) : first;
    const c = checkNote(n, { first: f, others: otherNames.filter((x) => firstName(x) !== f), pronouns: n.pronouns ?? opts.pronouns, copies });
    return { ...c, rid: n.rid, resident: n.resident ?? opts.name ?? "", first: f };
  });
  // Writing mistakes, one row per wrong word (or rule), with the notes it is in.
  const rows = new Map();
  for (const c of checked) for (const m of c.mistakes) {
    const key = m.rule === "long" || m.rule === "space" ? m.rule : `${m.rule}|${m.match.toLowerCase()}`;
    const row = rows.get(key) ?? rows.set(key, { rule: m.rule, wrong: m.rule === "long" ? "Very long sentences" : m.rule === "space" ? "No space after full stop" : m.match, use: m.use, why: m.why, where: m.rule === "long" ? "Sentences of 55+ words" : around(c.text, m.start, m.end), dates: [], count: 0 }).get(key);
    row.count++;
    if (row.dates.at(-1) !== dm(c.date)) row.dates.push(dm(c.date));
  }
  const mistakes = [...rows.values()];
  const count = (k) => checked.filter((c) => c.problems.some((p) => p.key === k)).length;
  const lastDue = checked.length ? short(addDays(checked.at(-1).date, 7)) : "";
  const fill = (s, f = first) => s.replaceAll("{First}", f).replace("{due}", lastDue);
  const top3 = Object.keys(TOP).map((k) => ({ key: k, problem: fill(TOP[k][0], opts.name ? first : "the resident"), notes: count(k), fix: fill(TOP[k][1], opts.name ? first : "the resident") }))
    .filter((x) => x.notes).sort((a, b) => b.notes - a.notes).slice(0, 3);
  const avg = checked.length ? Math.round((checked.reduce((s, c) => s + c.score, 0) / checked.length) * 10) / 10 : null;
  return { name: opts.name ?? "", first, count: checked.length, from: checked[0]?.date ?? "", to: checked.at(-1)?.date ?? "", avg, rag: ragOf(avg),
    mistakesTotal: mistakes.reduce((s, m) => s + m.count, 0), top3, mistakes, notes: checked, beforeAfter: beforeAfter(checked) };
}

// Before and after, from the notes themselves. [Brackets] are for the worker to fill in: nothing is invented.
function beforeAfter(checked) {
  const out = [], used = new Set();
  const take = (key, find, better) => {
    for (const c of checked) {
      if (used.has(c.date) || !c.problems.some((p) => p.key === key)) continue;
      const s = sentences(c.text).find(find);
      if (s) { used.add(c.date); out.push({ date: c.date, resident: c.resident, before: s, after: better(s, c.first) }); return; }
    }
  };
  take("quote", (s) => /\b(said|told|felt|understood|explained)\b/i.test(s), (_, f) => `${f} said: "[${f}'s own words, exactly as said]".`);
  take("vague", (s) => one(VAGUE_RE).test(s), () => "We [rang / filled in / looked up] [the service, form or website] together. Result: [appointment on date / reference number / form sent].");
  take("result", (s) => UNDERSTAND.test(s), (_, f) => `${f} [did what, e.g. wrote their own weekly budget: £[in] in, £[out] out]. Copy saved in Proofs.`);
  take("judging", (s) => one(JUDGE_RE).test(s), (_, f) => `${f} [what they said or did, e.g. ended the call after a minute].`);
  // A jargon sentence: swap the words for the plain ones (a real rewrite, no facts added).
  for (const c of checked) {
    if (used.has(c.date) || out.length >= 5) continue;
    const s = sentences(c.text).find((x) => writingMistakes(x).some((m) => m.rule === "jargon" && !m.use.startsWith("(")));
    if (!s) continue;
    let after = s;
    for (const m of writingMistakes(s).filter((m) => m.rule === "jargon" && !m.use.startsWith("(")).reverse()) after = after.slice(0, m.start) + m.use + after.slice(m.end);
    used.add(c.date); out.push({ date: c.date, resident: c.resident, before: s, after });
    break;
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

export const SHAPE = (f) => [["Why we met", "the goal this session is for (one line)."], ["What we did", "what you actually did together: the form, call, website or letter."],
  [`What ${f} said`, "at least one quote in their own words."], ["Result", "something that can be checked: an appointment booked, a form sent (ref), money paid, a decision made."],
  ["Proof", "what you saved in Proofs (screenshot, letter, text)."], ["Next", "what, who, by when (a date)."]];
export const LATE_LINE = "These notes are signed and are never changed. To correct or add a fact, add a LATE ENTRY to the note (dated today, with who and why).";
export const pointsLine = (f) => `Each note is checked on 7 points: ${POINTS.map((p, i) => `${i + 1}. ${p.replace("{First}", f)}`).join(" · ")}. Separately, every note is checked for spelling, wrong words, jargon, very long sentences, missing spaces, other residents' names and wrong pronouns.`;

// PDF blocks for pdfwrite.js, laid out like the sample. anonymise (RSL, managing agent): initials only, no quotes or note text.
export function wordingPdf(rep, { worker = "", today, anonymise = false } = {}) {
  const who = anonymise ? initialsOf(rep.name) : rep.name, f = anonymise ? who : rep.first, nice = (d) => (d ? `${dm(d)}/${d.slice(0, 4)}` : "");
  const strip = (s) => (anonymise ? "" : s);
  const ragColour = { GREEN: [0.13, 0.5, 0.2], AMBER: [0.7, 0.45, 0], RED: [0.75, 0.15, 0.12] };
  const ttl = `${who} - Note wording breakdown - ${today}`;
  const blocks = [
    { h1: `Note wording breakdown: ${who}` },
    { p: `${worker ? `Support worker: ${worker} - ` : ""}${rep.count} session notes checked (${nice(rep.from)} to ${nice(rep.to)}) - ${today}`, muted: true },
    { p: `Average wording score: ${rep.avg ?? "-"}/7 (${rep.rag ?? "no notes"})  -  Writing mistakes found: ${rep.mistakesTotal}`, bold: true, color: ragColour[rep.rag] },
    { p: pointsLine(f), muted: true, size: 8 },
    { h2: "Top 3 things to work on", band: true },
    { table: [["Problem", "Notes", "How to fix it"], ...rep.top3.map((t) => [{ s: anonymise ? t.problem.replaceAll(rep.first, f) : t.problem, bold: true }, `${t.notes} of ${rep.count}`, anonymise ? t.fix.replaceAll(rep.first, f) : t.fix])], widths: [170, 70, 255] },
    { h2: "Writing mistakes and wrong words", band: true },
    rep.mistakes.length ? { table: [["Note(s)", "Where", "Wrong", "Use instead", "Why"], ...rep.mistakes.map((m) => [`${m.dates.slice(0, 4).join(", ")}${m.dates.length > 4 ? ` +${m.dates.length - 4}` : ""}`,
      { s: m.rule === "long" ? m.where : strip(m.where), size: 7 }, { s: m.rule === "other" && anonymise ? initialsOf(m.wrong) : m.wrong, strike: true, color: ragColour.RED }, { s: m.use, bold: true, color: ragColour.GREEN }, { s: m.why, size: 7 }])], widths: [65, 150, 95, 105, 80] }
      : { p: "None found." },
    { h2: "Note by note", band: true },
    { p: LATE_LINE, muted: true, size: 8 },
    { table: [["Note", "Words / time", "Score", "What to fix and how", "Done"], ...rep.notes.map((c) => [{ s: `${dm(c.date)}${c.resident && c.resident !== rep.name ? `\n${anonymise ? initialsOf(c.resident) : c.first}` : ""}`, bold: true },
      `${c.words} / ${c.length}`, { s: `${c.score}/7`, bold: true, color: ragColour[c.rag] },
      [...c.problems.map((p) => `- ${anonymise ? p.label.replaceAll(c.first, initialsOf(c.resident)) : p.label}: ${p.key === "copied" && anonymise ? "Write this note fresh for this session." : p.fix}`),
        ...(c.mistakes.length ? [`- ${c.mistakes.length} writing mistake${c.mistakes.length > 1 ? "s" : ""}: see the table above.`] : [])].join("\n") || "Nothing to fix.", { box: true }])], widths: [50, 65, 40, 305, 35] },
  ];
  if (!anonymise && rep.beforeAfter.length) blocks.push({ h2: "Before and after (from these notes)", band: true },
    { p: "Words in [brackets] are for you to fill in with what really happened. Never add anything that did not happen. Add it as a LATE ENTRY: the signed note stays as it is.", muted: true, size: 8 },
    { table: [["Note", "As written", "Better"], ...rep.beforeAfter.map((b) => [{ s: dm(b.date), bold: true }, b.before, b.after])], widths: [50, 225, 220] });
  blocks.push({ h2: "Use this shape for every note", band: true }, ...SHAPE(f).map(([k, v]) => ({ p: `- ${k}: ${v}` })),
    { p: "Keep it short and plain. Describe what happened ('she ended the call after a minute'), not labels ('rude'). Read it back once for spelling before saving. Record the real session length." },
    { p: "Note wording check - checked in code, no AI. Wording only: this does not re-score the support audit.", muted: true, size: 8 });
  return { title: ttl, blocks };
}

// ---------- Examples for a staff action plan (public/staffplan.js) ----------
// Up to `max` examples of one habit from the worker's own notes: the sentence as written, and a better version that
// uses only what that note already says. When the note has no fact to use, the better version has [brackets] to fill
// in (fill: true): nothing is invented. Newest notes first; examples with a real fact come before ones to fill in.
const FIND = { vague: one(VAGUE_RE), specific: one(VAGUE_RE), result: UNDERSTAND, plans: new RegExp(FUTURE.source, "i"), judging: one(JUDGE_RE), quote: /\b(said|told|felt|understood|explained)\b/i };
const USE_FACT = new Set(["vague", "specific", "result", "plans"]);
const FILL = { vague: () => "We [rang / filled in / looked up] [what]. Result: [what changed].", specific: () => "We [rang / filled in / looked up] [the service, form or website].",
  result: (c) => `${c.first} [what they did that you saw]. Proof: [where it is saved].`, plans: () => "This session we [what you did together].", short: () => "Keep what you wrote, then add: [what you did, step by step] and [the result].",
  quote: (c) => `${c.first} said: "[their exact words]".`,
  // A next step with no date keeps its own words: only who and when are added, in brackets.
  next: (c) => { const own = sentences(c.text).at(-1).match(/^next(?: steps?)?\s*[:-]\s*(.+?)\.?$/i)?.[1]; return `Next: ${own ?? "[what]"}, [who], by ${short(addDays(c.date, 7))}.`; }, copied: () => "[What happened in this session, in new words.]" };
export function habitExamples(rep, key, max = 2) {
  const out = [];
  for (const c of [...rep.notes].reverse()) {
    if (!c.problems.some((p) => p.key === key)) continue;
    const ss = sentences(c.text);
    const before = key === "copied" ? c.copied[0] : key === "next" ? ss.at(-1) : key === "short" ? (c.text.length > 160 ? `${c.text.slice(0, 157)}…` : c.text) : ss.find((s) => FIND[key]?.test(s));
    if (!before || (!FILL[key] && key !== "judging")) continue;
    const fact = USE_FACT.has(key) && ss.find((s) => s !== before && DONE.test(s) && !one(VAGUE_RE).test(s) && !UNDERSTAND.test(s) && !FIND.plans.test(s));
    const after = fact || (key === "judging" ? before.replace(one(JUDGE_RE), "[what they said or did]") : FILL[key](c));
    out.push({ date: c.date, resident: c.resident, rid: c.rid ?? "", id: c.id ?? "", before, after, fill: !fact });
  }
  return out.sort((a, b) => a.fill - b.fill).slice(0, max);
}
// Jargon and spelling: the sentence part as written, and the same words with the plain or right word swapped in.
export const wordExamples = (rep, max = 2) => rep.mistakes.filter((m) => ["jargon", "spelling"].includes(m.rule) && !m.use.startsWith("(")).slice(0, max)
  .map((m) => ({ date: "", resident: "", before: m.where, after: m.where.replace(new RegExp(m.wrong.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), m.use), fill: false, dates: m.dates }));
// The vague word used most, for the habit's name ("Write what changed, not 'encouraged'").
export const topVague = (rep) => {
  const n = new Map();
  for (const c of rep.notes) for (const m of c.text.match(VAGUE_RE) ?? []) { const k = m.toLowerCase().replace(/\s+/g, " "); n.set(k, (n.get(k) ?? 0) + 1); }
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "discussed";
};
