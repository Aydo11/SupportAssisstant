// AI-first routes: flags, edit by prompting, search, ask about a resident, weekly digest, and the append-only AI activity log.
// Every AI reply is checked in code (public/aicore.js) before it is shown, and nothing is saved without the worker's OK.
import { shapeFor, agentLine } from "./access.js";
import { liveSteps } from "./public/live.js";
import { patternFlags, worryLines, checkChange, cleanWho, forRole, keywordSearch, runFilter, digest, LOG_ROLES, FLAG_TYPES, datedQuotes, oldNoteDay } from "./public/aicore.js";
import { itemsFor } from "./public/oversight.js";
import { openItems, sinceContact, sessions, shortDate } from "./public/timeline.js";
import { FOLDERS, folderName, withEvents } from "./public/filemeta.js";
import { actionState, carried } from "./public/todo.js";
import { proposeSwap, assistantSwapOk } from "./public/swap.js";
import { planWeek, plans } from "./public/stay.js";
import { stopsFor } from "./public/journey.js";
import { cleanPage, pageLabel, helpLines, missingBox, stepInfo, OVERSIGHT, MAX_BOXES, promptFacts } from "./public/pagectx.js";
import { GUIDES, matchGuide, fill } from "./public/help.js";
import { gatherProblems } from "./public/fixlist.js";
import { signProblem, TIMING, agreedSteps, fewWords } from "./public/timeline.js";
import { WELFARE_TAPS, cleanTaps, welfareAnswers, sameAsLast, sameLine } from "./public/welfare.js";
import { cleanAiAdvice, aiWorthAsking } from "./public/advice.js";
import { pickKind } from "./public/material.js";
import { cleanSparks, cleanCoach, KINDS } from "./public/muse.js";
import { focusLine } from "./public/focus.js";
import { debriefFacts, codePlan, cleanDebrief, debriefText, planWords } from "./public/debrief.js";

const PAGE_HELP = new Set(["here", "howto", "rule"]);
// The guide a rule question points to, for its "Show me" walkthrough.
const RULE_GUIDE = { late: "write a late entry", proof: "add proof with the camera", red: "fix a red note" };

// Routes that do not need a resident id in the body.
export const NO_RESIDENT = new Set(["/api/muse", "/api/search", "/api/digest", "/api/ailog", "/api/ai/outcome", "/api/assistant", "/api/assistant/chats", "/api/assistant/apply"]);
// Follow-on questions: the last few turns of a saved chat go with the next question, capped so it can never grow without limit.
export const CHAT_TURNS = 6, CHAT_CHARS = 3000;
export function recentTurns(turns, max = CHAT_TURNS, chars = CHAT_CHARS) {
  const lines = turns.slice(-max).map((t) => `Q: ${String(t.q).slice(0, 300)}\nA: ${String(t.out?.reply ?? "").slice(0, 400)}`);
  while (lines.join("\n").length > chars) lines.shift();
  return lines.join("\n");
}
// Resident ids a saved answer is about (the open file, and every link and button), so it can be hidden from someone who loses access.
export const idsIn = (t) => [...new Set([t.residentId, ...[...(t.out?.links ?? []), ...(t.out?.actions ?? [])].map((x) => x.residentId ?? String(x.href ?? "").match(/^#\/(?:residents|visit|prep|session)\/([\w-]+)/)?.[1])].filter(Boolean))];
// The only routes an Apply may run: never signing, approving, a risk score or a signed record (a correction is a late entry).
export const EDIT_ROUTES = { "POST /api/files": () => true, "POST /api/actions": (b) => ["add", "done"].includes(b.op), "POST /api/late-entry": () => true, "POST /api/edit/apply": () => true, "POST /api/welfare": () => true, "POST /api/swap": assistantSwapOk, "POST /api/materials": (b) => b.op === "save" };
// What the assistant will not do, in plain words.
const NO_CHANGE = {
  sign: "I can't sign anything. Open Check and sign, read the note and sign it yourself.",
  "risk-score": "I can't change a risk score. Scores only change when you review the risk assessment and sign it.",
  profile: "Profile details (room, phone, GP, key dates) can't be changed in the app yet, by hand or by me. Ask an admin.",
  "file-rename": "Files can't be renamed in the app yet. I can move a file to another folder, or link it to a session.",
  "task-date": "A task's date can't be changed in the app yet. I can mark it done and add a new task with the new date.",
  other: "I can't make that change. I can fill or tidy a box, fix the draft note, add a late entry, move or link a file, add a task or mark one done, or change a week's focus on the weekly plan.",
};
const ACTIONS = ["flag", "edit", "search", "ask", "digest", "assistant", "advice", "muse"];
// Advice as you go (public/advice.js, plain code): that a card showed, and which button the worker tapped.
const OUTCOMES = { advice: ["shown", "ask for more", "got it", "worried"] };
const ALERT = ["Key worker", "Team manager", "Safeguarding lead"];
const norm = (s) => String(s ?? "").toLowerCase().replace(/\s+/g, " ").trim();
const newId = () => `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function aiRoutes({ routes, residents, store, state, save, allNotes, allProofs, context, bad, ask, todayIso, fullOf, callRoute, makeSheet }) {
  // Who is asking comes from the signed-in session (server.js passes it to every route).
  // Append-only: entries are only ever pushed, never edited or removed.
  const log = (who, action, what, outcome, residentId = "") => { (store._aiLog ??= []).push({ at: new Date().toISOString(), who: who.name, role: who.role, action, what: String(what).slice(0, 300), outcome, residentId }); save(); };
  const flagsOf = (r) => (state(r.id).flags ??= []);
  // Only the tenants this person may see (who.see, from access.js), shaped for their role. The RSL counts across everyone,
  // and forRole then turns every result into counts and initials, so no name or text reaches them.
  const data = (who) => residents.filter((r) => who.role === "rsl" || who.see(r))
    .map((r) => shapeFor(who, { ...r, notes: allNotes(r), proofs: allProofs(r), flags: flagsOf(r), assessments: state(r.id).assessments ?? [] }));
  // A saved assistant chat: the owner's own, not deleted, and (for a resident's chat) only while they can still see that resident.
  const ownerOf = (who) => who.account?.username ?? who.name; // the sign-in, not the display name, so two people with one name never share chats
  const mayOpen = (who, c) => !c.residentId || residents.some((x) => x.id === c.residentId && who.see(x));
  const chatFor = (who, id) => (store._asstChats ?? []).find((c) => c.id === id && c.owner === ownerOf(who) && !c.deleted && mayOpen(who, c));
  // The muse's short facts about a resident: a few lines, kept for one page visit (visit: the browser's id for it), so a
  // pause or Spark me on the same page reuses them. Capped so it can never grow without limit.
  const cut = (t, n) => String(t ?? "").replace(/\s+/g, " ").trim().slice(0, n);
  const museFacts = (r) => [focusLine({ prep: state(r.id).prep }), `LIKES: ${cut(r.preferences, 240)}`, `PLAN: ${cut(r.documents?.plan, 300)}`, `RISKS: ${(r.risks ?? []).map((k) => k.name).join(", ")}`,
    ...allNotes(r).slice(-2).reverse().map((n, i) => `${i ? "NOTE BEFORE" : "LAST NOTE"}: ${cut(n.text, 300)}${n.nextSteps?.length ? ` AGREED: ${cut(n.nextSteps.map((x) => x.text).join("; "), 160)}` : ""}`)].filter(Boolean).join("\n");
  const museCache = new Map();
  const museFact = (r, visit) => {
    const k = `${r.id}|${visit}|${focusLine({ prep: state(r.id).prep })}`; // a new focus: new facts
    if (!museCache.has(k)) { if (museCache.size > 200) museCache.delete(museCache.keys().next().value); museCache.set(k, museFacts(r)); }
    return museCache.get(k);
  };
  const mustOpen = (r, who) => { if (!who.see?.(r)) throw Object.assign(new Error("You don't have access to this tenant's file. It is not in your caseload."), { status: 403 }); };

  // The draft as named sections the worker sees, so the AI can only change what is on screen.
  const sectionsOf = (d) => [...d.note.sections.map((s) => ({ heading: s.heading, text: s.text })), { heading: "Next step", text: agreedSteps(d).map((x) => `${x.text} (${x.who || "who?"}, by ${x.due || "no date"})`).join("; ") || d.note.nextStep }, { heading: "CRM summary", text: d.note.crmSummary }];
  // A next step is agreed with the resident, with who and when, and the signed note takes it from there: an AI rewording is never
  // offered, as it would be accepted and then not be on the record.
  const STEP_EDIT = "A next step is agreed with the resident: add it under What happens next, with who and a date.";
  const stepEdit = (c, text) => c.section === "Next step" || (c.section === "CRM summary" && String(text).split("\n").some((l) => /^Next steps?:/.test(l) && (c.before ? l.includes(c.before) || c.before.includes(l) : false)));
  const setSection = (d, heading, text) => {
    if (heading === "CRM summary") d.note.crmSummary = text;
    else d.note.sections.find((s) => s.heading === heading).text = text;
  };
  const draftText = (d) => sectionsOf(d).slice(0, -1).map((s) => `${s.heading}: ${s.text}`).join("\n");
  const sourcesOf = (r, d) => `${JSON.stringify(d.input)}\n${draftText(d)}\nUPLOADED FILES: ${allProofs(r).map((p) => p.name).join(", ")}`;
  // staff: names that are never another resident: every staff account, the key worker, this session's worker and who was there.
  const staffNames = (r, d) => [...(store._staff ?? []), ...(store._accounts ?? [])].map((x) => x.name)
    .concat(r.worker, d?.input?.worker, ...String(d?.input?.present ?? "").split(/,|\band\b|&|\+/)).map((x) => String(x ?? "").trim()).filter(Boolean);
  const flagCtx = (r, hasProof, d) => ({ today: todayIso(), others: residents.filter((x) => x !== r).map((x) => x.name), staff: staffNames(r, d), risks: r.risks, hasProof,
    previous: residents.flatMap((x) => allNotes(x).map((n) => ({ date: n.date, text: n.text }))) });

  // Pattern flags on the draft are re-worked out whenever the draft changes; AI and manual flags are kept.
  const refreshPattern = (r, d) => {
    const list = flagsOf(r), at = new Date().toISOString(), seen = new Set();
    // The same open flag keeps its id, so a page still showing it can resolve it after another change to the draft.
    const was = new Map(list.filter((f) => f.noteId === "draft" && f.source === "pattern" && f.status === "open").map((f) => [`${f.rule}|${f.line ?? f.text}|${f.reason}`, f.id])), idFor = (rule, text, reason) => was.get(`${rule}|${text}|${reason}`) ?? newId();
    state(r.id).flags = list.filter((f) => !(f.noteId === "draft" && f.source === "pattern" && f.status === "open"));
    // A pattern flag the worker resolved stays resolved: it is not made again on the next change.
    const done = new Set(list.filter((f) => f.noteId === "draft" && f.source === "pattern" && f.status === "resolved").map((f) => `${f.rule}|${f.line ?? f.text}|${f.reason}`)), fresh = (f) => !done.has(`${f.rule}|${f.line ?? f.match ?? ""}|${f.reason}`);
    const hasProof = !!d.input.proof || allProofs(r).some((p) => !p.unsigned && p.date === todayIso());
    // What was typed on the visit, even if the AI left it out of the note: danger words there hold the note. Each line is its own worry, so one
    // answer never clears another ("scared of the dentist", "scared of my ex"). Step titles and questions are the app's words, not theirs.
    const i = d.input ?? {}, deep = (x) => (typeof x === "string" ? [x] : x && typeof x === "object" ? Object.values(x).flatMap(deep) : []), rows = (x) => (Array.isArray(x) ? x : []);
    const ours = [...liveSteps(state(r.id).prep ?? {}).map((x) => x.title), ...rows(i.answers).map((a) => a?.q), ...rows(i.gapAnswers).map((a) => a?.q)].filter((x) => String(x ?? "").length > 12);
    const told = String(i.tell ?? "").split("\n").filter((l) => !/^Not asked today:|didn't want to answer:/.test(l)).map((l) => l.replace(/^Asked: .*? Answer: /, ""));
    const typed = [...rows(i.answers).map((a) => a?.a), ...rows(i.gapAnswers).map((a) => a?.a), ...rows(i.followUps).flatMap((f) => [f?.cameOf, f?.reason]), ...rows(i.nextSteps).map((x) => x?.text), ...rows(i.actions).map((x) => x?.text), ...told,
      ...[i.words, i.ownWords, i.wordsTranslation, i.wentWell, i.felt?.words, i.summary, i.residentDid, i.outcome, i.barriers, i.notDone, i.presentedNote, i.home, i.linked, i.stepResults, i.prompts, i.referrals, i.evidence].flatMap(deep)]
      .map((t) => ours.reduce((x, y) => x.replaceAll(y, " "), String(t ?? "")));
    const heard = new Set(), plain = (x) => norm(x);
    for (const line of worryLines(typed)) for (const x of patternFlags(line, { hasProof: true }).filter((x) => x.rule === "safeguarding-word")) {
      const f = { ...x, line: line.trim() }, key = `${plain(line)}|${plain(f.match)}`;
      heard.add(plain(f.match));
      if (seen.has(key) || !fresh(f)) continue;
      seen.add(key);
      state(r.id).flags.push({ id: idFor(f.rule, f.line, f.reason), noteId: "draft", source: "pattern", type: f.type, rule: f.rule, text: f.match, line: f.line, reason: f.reason, by: "Pattern check", at, status: "open", alert: "Team manager" });
    }
    // The worker's own answer to a worry says it again ("Told Sam that his ex hits him"): it is the answer, not a new worry.
    const answers = plain((d.worryAnswers ?? []).join(" ")), answered = (text, f) => !!answers && answers.includes(plain(text.slice(text.lastIndexOf(".", f.start) + 1, text.indexOf(".", f.end) < 0 ? undefined : text.indexOf(".", f.end))));
    // The long version for RMS is read for danger words too: some boxes only reach that one.
    for (const s of [...sectionsOf(d).slice(0, -1), { heading: "RMS", text: d.note.rmsDetails }]) {
      // The heading tells the date check that a next step is meant to be in the future.
      for (const f of patternFlags(s.heading === "Next step" ? `Next step: ${s.text}` : s.text, flagCtx(r, hasProof, d))) {
        const danger = f.rule === "safeguarding-word";
        if (s.heading === "RMS" && !danger) continue;
        if (danger && (heard.has(plain(f.match)) || answered(String(s.text ?? ""), f))) continue; // already asked about, in their own words
        if (seen.has(f.rule + f.match) || !fresh(f)) continue;
        seen.add(f.rule + f.match);
        state(r.id).flags.push({ id: idFor(f.rule, f.match, f.reason), noteId: "draft", source: "pattern", type: f.type, rule: f.rule, text: f.match, ...(f.use ? { use: f.use } : {}), reason: f.reason, by: "Pattern check", at, status: "open", alert: f.type === "safeguarding" ? "Team manager" : "" });
      }
    }
    for (const f of patternFlags(`${draftText(d)}\n${d.note.rmsDetails ?? ""}\n${rows(i.answers).filter((a) => String(a?.a ?? "").trim()).map((a) => a.q).join("\n")}`, { ...flagCtx(r, hasProof, d), whole: true }).filter((f) => f.start === -1 && fresh({ ...f, match: "" })))
      state(r.id).flags.push({ id: idFor(f.rule, "", f.reason), noteId: "draft", source: "pattern", type: f.type, rule: f.rule, text: "", reason: f.reason, by: "Pattern check", at, status: "open", alert: "" });
    // An AI flag whose words were edited away is resolved, with who and when.
    for (const f of flagsOf(r)) if (f.noteId === "draft" && f.source === "ai" && f.status === "open" && f.text && !norm(draftText(d)).includes(norm(f.text))) Object.assign(f, { status: "resolved", resolvedBy: "Edit accepted", resolvedAt: at });
  };

  // Called from /api/write next to the note audit: pattern flags in code, then Claude's judgement flags anchored to real text.
  const judge = async (r, d) => {
    const who = cleanWho({ role: "worker", name: d.input.worker || r.worker });
    state(r.id).flags = flagsOf(r).filter((f) => !(f.noteId === "draft" && f.source !== "manual"));
    refreshPattern(r, d);
    const code = flagsOf(r).filter((f) => f.noteId === "draft").map((f) => `${f.type}: ${f.reason}`);
    const { flags } = d.input.plain ? { flags: [] } : await ask("FLAGS", `${context(r)}\n\nCODE FLAGS:\n${code.join("\n") || "none"}\nDRAFT NOTE:\n${draftText(d)}`);
    const text = norm(draftText(d)), at = new Date().toISOString();
    const kept = flags.filter((f) => FLAG_TYPES[f.type] && (!f.quote || text.includes(norm(f.quote))));
    for (const f of kept) flagsOf(r).push({ id: newId(), noteId: "draft", source: "ai", type: f.type, text: f.quote, reason: f.reason, by: "AI (judgement)", at, status: "open", alert: f.type === "safeguarding" ? "Team manager" : "" });
    log(who, "flag", "Judgement flags on the draft note", `${kept.length} flags shown${flags.length > kept.length ? `, ${flags.length - kept.length} dropped (quote not in note)` : ""}`, r.id);
  };

  // Signing moves the draft's flags onto the new note.
  const approve = routes["POST /api/approve"];
  routes["POST /api/approve"] = (r, b, ...rest) => {
    const n = state(r.id).notes.length, out = approve(r, b, ...rest);
    for (const f of flagsOf(r)) if (f.noteId === "draft") f.noteId = `${r.id}-a${n}`;
    save();
    return out;
  };

  Object.assign(routes, {
    "POST /api/flags": (r, b, _url, who) => {
      if (!["worker", "manager", "auditor", "admin"].includes(who.role)) bad("Only staff who write in files can flag text.");
      mustOpen(r, who);
      const text = String(b.text ?? "").trim().slice(0, 500), reason = String(b.reason ?? "").trim().slice(0, 300);
      const where = b.noteId === "draft" ? state(r.id).draft && draftText(state(r.id).draft) : allNotes(r).find((n) => n.id === b.noteId)?.text;
      if (!where) bad("That note is not on file.");
      if (!text || !norm(where).includes(norm(text))) bad("Select the words in the note you want to flag.");
      if (!FLAG_TYPES[b.type] || !reason) bad("Choose a type and say why.");
      const f = { id: newId(), noteId: b.noteId, source: "manual", type: b.type, text, reason, by: who.name, role: who.role, at: new Date().toISOString(), status: "open", alert: ALERT.includes(b.alert) ? b.alert : "Team manager" };
      flagsOf(r).push(f);
      save();
      return f;
    },
    "POST /api/flags/resolve": (r, b, _url, who) => {
      const f = flagsOf(r).find((x) => x.id === b.flagId);
      if (!f) bad("That flag is not on file.");
      if (!["worker", "manager", "auditor", "admin"].includes(who.role)) bad("Only staff who write in files can resolve flags.");
      mustOpen(r, who);
      if (f.status === "resolved") return f; // closed once: who closed it, when and why are never written over
      const note = String(b.note ?? "").trim().slice(0, 300);
      if (f.type === "safeguarding") {
        if (f.noteId !== "draft" && !["manager", "auditor", "admin"].includes(who.role)) bad("Only a manager can close a safeguarding worry.");
        if (!fewWords(note)) bad("Say what was done about this worry, in a few words.");
      }
      Object.assign(f, { status: "resolved", resolvedBy: who.name, resolvedAt: new Date().toISOString(), note });
      save();
      return f;
    },

    // Ask AI on a note. Draft: proposed changes, each checked in code. Signed note: one LATE ENTRY proposal only.
    "POST /api/edit": async (r, b, _url, who) => {
      const instruction = String(b.instruction ?? "").trim().slice(0, 500), fix = String(b.fix ?? "").trim().slice(0, 500);
      if (!instruction) bad("Say what you want changed.");
      mustOpen(r, who);
      const note = b.noteId && allNotes(r).find((n) => n.id === b.noteId), d = state(r.id).draft;
      if (b.noteId && !note) bad("That note is not on file.");
      if (!note && !d) bad("There is no draft note to change.");
      const sections = note ? [{ heading: "Signed note", text: note.text }] : sectionsOf(d);
      const sources = note ? `${note.text}\n${note.lateEntries.map((l) => l.text).join("\n")}\nUPLOADED FILES: ${allProofs(r).map((p) => p.name).join(", ")}` : sourcesOf(r, d);
      const ai = await ask("EDIT", `${context(r)}\n\nLOCKED: ${note ? "yes" : "no"}\nINSTRUCTION: ${instruction}\n${fix ? `FIX TEXT: ${fix}\n` : ""}SECTIONS: ${JSON.stringify(sections)}\nSOURCES:\n${sources}`);
      const changes = (note ? ai.changes.slice(0, 1).map((c) => ({ ...c, section: "Late entry", before: "" })) : ai.changes).map((c) => {
        const sec = note ? { text: note.text } : sections.find((s) => s.heading === c.section);
        return { ...c, ...(!note && sec && stepEdit(c, sec.text) ? { ok: false, step: true, reason: STEP_EDIT } : sec ? checkChange({ sectionText: sec.text, before: c.before, after: c.after }, sources) : { ok: false, reason: "That section is not in the note." }) };
      });
      log(who, "edit", `${note ? "Late entry on signed note" : "Draft note"}: ${instruction}`, `${changes.filter((c) => c.ok).length} proposed, ${changes.filter((c) => !c.ok).length} blocked by checks`, r.id);
      return { locked: !!note, changes, cannotDo: changes.some((c) => c.step) ? `- ${STEP_EDIT}` : ai.cannotDo };
    },
    // The worker's decision on each proposed change. Only accepted changes are applied, each re-checked.
    "POST /api/edit/apply": (r, b, _url, who) => {
      const d = state(r.id).draft;
      mustOpen(r, who);
      if (!d) bad("There is no draft note to change.");
      const accepted = Array.isArray(b.accepted) ? b.accepted : [], sources = sourcesOf(r, d);
      for (const c of accepted) {
        const sec = sectionsOf(d).find((s) => s.heading === c.section);
        const ok = sec && (stepEdit(c, sec.text) ? { ok: false, reason: STEP_EDIT } : checkChange({ sectionText: sec.text, before: c.before, after: c.after }, sources));
        if (!ok?.ok) bad(ok?.reason ?? "That section is not in the note.");
        setSection(d, c.section, c.before ? sec.text.replace(c.before, c.after) : `${sec.text} ${c.after}`);
        d.auditStale = true; // straight away: if a later change or the check fails, the old score can't be used to sign
        // The same words in the CRM summary and RMS text change too, so the copies never keep the old wording.
        if (c.before) for (const k of ["crmSummary", "rmsDetails"]) if (typeof d.note?.[k] === "string") d.note[k] = d.note[k].split(c.before).join(c.after);
      }
      refreshPattern(r, d);
      log(who, "edit", `Draft note: ${String(b.instruction ?? "").slice(0, 200)}`, `${accepted.length} accepted, ${Number(b.rejected) || 0} rejected`, r.id);
      return d;
    },
    // Outcomes the browser reports (a late entry accepted or rejected, an answer dismissed).
    "POST /api/ai/outcome": (_, b, _url, who) => {
      if (!ACTIONS.includes(b.action) || !(OUTCOMES[b.action] ?? ["accepted", "rejected"]).includes(b.outcome)) bad("Unknown AI action or outcome.");
      log(who, b.action, b.what ?? "", b.outcome, String(b.residentId ?? ""));
      return { ok: true };
    },

    // Search: instant keyword search in code; with ai, Claude turns the question into a filter that code runs.
    "POST /api/search": async (_, b, _url, who) => {
      const q = String(b.q ?? "").trim().slice(0, 300), all = data(who);
      if (!b.ai) return { results: forRole(keywordSearch(q, all), who) };
      if (!q) bad("Type a question.");
      const people = all.map((r) => ({ name: who.role === "rsl" ? "" : r.name, property: r.property, worker: r.worker }));
      const filter = await ask("SEARCH", `QUESTION: ${q}\nTODAY: ${todayIso()}\nRESIDENTS: ${JSON.stringify(people)}`);
      const results = runFilter(filter, all);
      log(who, "search", q, `${results.length} results`);
      return { filter, results: forRole(results, who) };
    },
    "POST /api/ask": async (r, b, _url, who) => {
      const question = String(b.question ?? "").trim().slice(0, 500);
      if (!question) bad("Type a question.");
      mustOpen(r, who);
      const notes = allNotes(r);
      const file = notes.map((n) => `[${n.id}] ${n.date}: ${n.text}${n.lateEntries.map((l) => ` LATE ENTRY ${l.date} (${l.author}): ${l.text}`).join("")}`).join("\n");
      const full = fullOf(r, who);
      const earlier = String(b.history ?? "").slice(0, CHAT_CHARS);
      const ai = await ask("ASK", `${context(r)}\n${earlier ? `EARLIER IN THIS CHAT (for what "it" or "that" means; facts still only from the NOTES):\n${earlier}\n` : ""}RISK SCORES: ${full.risks.map((k) => `${k.name} ${k.score}/10${k.plan ? "" : " (no risk plan)"}`).join("; ") || "none"}\nLAST AUDIT: ${full.audit ? `${full.audit.rag} ${full.audit.total}/20 on ${full.audit.today}` : "none"}\nPROOFS: ${allProofs(r).map((p) => `${p.date} ${p.name}`).join("; ") || "none"}\n\nQUESTION: ${question}\nNOTES:\n${file}`);
      // A source counts only if its quote really is in that note.
      const sources = ai.sources.filter((s) => notes.some((n) => n.id === s.noteId && norm(`${n.text} ${n.lateEntries.map((l) => l.text).join(" ")}`).includes(norm(s.quote))));
      const known = ai.known && sources.length > 0;
      log(who, "ask", `${r.name}: ${question}`, known ? `answered with ${sources.length} sources` : "said it does not know", r.id);
      return { known, answer: known ? ai.answer : ai.known ? "I could not back this up with a note on file, so I won't guess. Check the notes or ask the key worker." : ai.answer, sources };
    },
    // Advice as you go (liveview.js): one AI suggestion for something just saved in the session, under the instant card.
    // Through ask, so the demo mock and the DPIA gate apply as everywhere. Code drops any service, number or link (cleanAiAdvice).
    "POST /api/advise": async (r, b, _url, who) => {
      mustOpen(r, who);
      const text = String(b.text ?? "").trim().slice(0, 600);
      const stuck = b.ask === true; // the worker asked the AI in the chat (liveview.js): any length, and it is answered
      if (stuck ? !text : !aiWorthAsking(text)) bad("Too short for an AI suggestion.");
      const what = `${stuck ? "Asked in the session chat (AI)" : "Advice as you go (AI)"}, topic ${String(b.topic || "none").slice(0, 40)}`; // never the tenant's words
      let out;
      // Asked for help: what happened so far in this visit and the last questions go too, so the next answer builds on them.
      if (stuck) try { out = await ask("STUCK", `${context(r)}\n${focusLine({ prep: state(r.id).prep }) || "TODAY'S FOCUS: none chosen"}\nSESSION STEP: ${String(b.step ?? "").slice(0, 160)}\nTHIS VISIT SO FAR:\n${String(b.sofar ?? "").slice(0, 1500) || "nothing yet"}\nEARLIER QUESTIONS:\n${String(b.earlier ?? "").slice(-1500) || "none"}\nTHE WORKER ASKS:\n${text}`); }
      catch (e) { log(who, "advice", what, "failed", r.id); throw e; }
      else try { out = await ask("ADVISE", `${context(r)}\n${focusLine({ prep: state(r.id).prep }) || "TODAY'S FOCUS: none chosen"}\nSESSION STEP: ${String(b.step ?? "").slice(0, 160)}\nINSTANT CARD TOPIC: ${String(b.topic || "none").slice(0, 40)}\nTHIS VISIT SO FAR:\n${String(b.sofar ?? "").slice(-1500) || "nothing yet"}\nSAVED IN THE SESSION:\n${text}`); }
      catch (e) { log(who, "advice", what, "failed", r.id); throw e; }
      const advice = cleanAiAdvice(out, (store._services ?? []).map((s) => s.name), stuck ? 3 : 2);
      log(who, "advice", `${what}${advice?.safeguarding ? ", AI says may be safeguarding" : ""}`, advice ? "AI suggestion shown" : "nothing usable", r.id);
      // The muse's "go deeper" idea rides on this same call; none when it may be safeguarding (no spark over that prompt).
      const sparks = advice?.safeguarding ? [] : cleanSparks({ sparks: (out?.deeper ?? []).slice(0, 1).map((d) => ({ ...d, kind: "deeper", box: "" })) }, { source: `${museFacts(r)}\n${text}`, services: store._services ?? [] });
      return { advice, sparks };
    },
    // The muse (public/muse.js): 3 short ideas for the screen, or (want "coach") 1 or 2 coaching questions back. Cheap model, short
    // lines, the resident's facts cached per page visit. Only ideas: each one checked in code, nothing written until the worker taps Use.
    "POST /api/muse": async (r, b, _url, who) => {
      if (OVERSIGHT.includes(who.role)) bad("Ideas are for support staff.");
      if (r) mustOpen(r, who);
      const coach = b.want === "coach", page = cleanPage(b.page), screen = String(b.screen ?? "").replace(/\s+/g, " ").trim().slice(0, 600);
      const message = String(b.message ?? "").trim().slice(0, 500);
      if (coach && !message) bad("Say what you want to think through.");
      const boxes = (Array.isArray(b.boxes) ? b.boxes : []).slice(0, 8).map((x) => ({ id: String(x?.id ?? "").slice(0, 40), label: String(x?.label ?? "").replace(/\s+/g, " ").slice(0, 60) })).filter((x) => /^[\w-]+$/.test(x.id));
      const more = KINDS[b.more] ? b.more : "", skip = (Array.isArray(b.skip) ? b.skip : []).filter((k) => KINDS[k]);
      const facts = r ? museFact(r, String(b.visit ?? "")) : "";
      const ctx = `MUSE: ${coach ? "coach" : "sparks"}\nPAGE: ${pageLabel(page)}\n${r ? `FIRST NAME: ${r.name.split(" ")[0]}\n${facts}\n` : ""}ON SCREEN: ${screen || "nothing typed yet"}\nBOXES: ${boxes.map((x) => `${x.id}: ${x.label}`).join("; ") || "none"}${more ? `\nMORE LIKE: ${more}` : ""}${skip.length ? `\nNOT NOW: ${skip.join(", ")}` : ""}${coach ? `\nWORKER WANTS TO THINK THROUGH: ${message}` : ""}`;
      const what = `Ideas (muse) on ${pageLabel(page)}${coach ? ": think it through" : more ? `: more like ${more}` : ""}`; // never the screen's words
      let out;
      try { out = await ask("MUSE", ctx); } catch (e) { log(who, "muse", what, "failed", r?.id ?? ""); throw e; }
      if (coach) { const questions = cleanCoach(out); log(who, "muse", what, `${questions.length} questions`, r?.id ?? ""); return { questions }; }
      const sparks = cleanSparks(out, { source: `${facts}\n${screen}\n${message}`, boxes: boxes.map((x) => x.id), services: store._services ?? [] }).filter((s) => !skip.includes(s.kind));
      log(who, "muse", what, `${sparks.length} ideas shown`, r?.id ?? "");
      return { sparks };
    },
    // The assistant chat (public/assistant.js): one resident's file (b.id) or everything this person may see.
    // ASSIST only says what is being asked; the answer comes from code, ASK, SEARCH or PREPARE, always from the file as it is now.
    // It never saves or changes a record: anything it offers to do is a button the worker presses.
    "POST /api/assistant": async (r, b, url, who) => {
      const message = String(b.message ?? "").trim().slice(0, 1500); // room to say how a hard session went
      if (!message) bad("Type or say a question.");
      // The saved chat this question belongs to (only the asker's own, in the same place), or a new one.
      const chat = b.chatId ? chatFor(who, b.chatId) : null;
      if (b.chatId && (!chat || chat.residentId !== (r?.id ?? ""))) bad("That chat is not yours or is not about this resident. Start a new chat.");
      const prev = chat?.turns.at(-1), history = chat ? recentTurns(chat.turns) : "";
      // The page they are on (public/pagectx.js): names and counts only. The RSL and the agent get page help only: no residents at all.
      const page = cleanPage(b.page), side = OVERSIGHT.includes(who.role);
      if (side) r = undefined;
      const mine = side ? [] : residents.filter((x) => who.see(x)), today = todayIso();
      const workers = [...new Set(mine.map((x) => x.worker).filter(Boolean))];
      // The AI button on one box (public/boxai.js): no need to work out what is asked, it is always "write in this box".
      const boxPrompt = !!b.prompt && !side && Array.isArray(b.boxes) && b.boxes.length === 1;
      const pick = boxPrompt ? { intent: "change", what: "box", resident: "", worker: "", task: "", text: "", date: "", file: "", folder: "", reason: "", topic: "" } : await ask("ASSIST", `QUESTION: ${message}\nPAGE: ${pageLabel(page)}${Array.isArray(b.boxes) && b.boxes.length ? `\nBOXES CHOSEN: ${Math.min(b.boxes.length, MAX_BOXES)}` : ""}\nTHIS RESIDENT: ${r?.name ?? "none"}\nRESIDENTS: ${mine.map((x) => x.name).join("; ")}\nWORKERS: ${workers.join("; ")}${prev ? `\nPREVIOUS INTENT: ${prev.out.intent}\nEARLIER IN THIS CHAT:\n${history}` : ""}`);
      // Only names this person may see were offered, so a name outside their caseload is never found (and never confirmed).
      const byName = (n) => mine.find((x) => norm(x.name) === norm(n)) ?? mine.find((x) => norm(x.name).split(" ")[0] === norm(n).split(" ")[0]);
      const before = prev?.residentId && mine.find((x) => x.id === prev.residentId); // a follow-on with no name is about whoever was talked about last
      const t = (pick.resident && byName(pick.resident)) || r || (!pick.resident && before) || undefined, full = t && fullOf(t, who), first = t?.name.split(" ")[0];
      const link = (title, href, text = "", hl = "") => ({ title, href, text, hl });
      const out = { intent: pick.intent, reply: "", links: [], actions: [], check: "" };
      const need = () => { out.reply = pick.resident ? `I can't find ${pick.resident} in the residents you can see.` : "Which resident? Say their name, for example: \"Prepare today's session for Alex\"."; };
      if (side && !PAGE_HELP.has(pick.intent)) {
        out.reply = "I can help you use the pages you can open. Ask \"What do I do here?\" or \"How do I…?\". I can't answer questions about residents.";
      } else if (PAGE_HELP.has(pick.intent)) {
        // Stuck: answered from this screen, the app's own rules and Help guides, and the real draft and its fix list. Never a made-up screen.
        const topic = pick.intent === "rule" ? pick.topic || "here" : "here", d = t && state(t.id).draft;
        const draft = d && { rag: d.audit?.rag, score: d.audit?.total, signProblem: signProblem(d), noProof: !String(d.input?.proof ?? "").trim() && !(d.input?.proofFiles ?? []).length,
          must: gatherProblems(d, state(t.id).flags ?? [], first).filter((x) => x.must).map((x) => String(x.what)).slice(0, 3) };
        const g = pick.intent === "howto" ? matchGuide(message, who.role) : RULE_GUIDE[topic] ? matchGuide(RULE_GUIDE[topic], who.role)
          : topic === "here" ? GUIDES.find((x) => x.roles.includes(who.role) && x.walk?.screens.some((s) => s === page.page || s === `${page.page}/${page.tab}`)) : null;
        if (t && page.step) ({ why: page.why, todo: page.todo } = stepInfo(page.step, first)); // their first name, not "the resident"
        const facts = pick.intent === "howto" ? (g ? [`Guide: ${g.title}.`, ...g.steps] : []) : helpLines({ topic, page, draft, lateHours: TIMING.lateEntryHours });
        if (!facts.length) {
          out.reply = "I don't have a guide for that, so I won't guess. Open Help to see every guide, or ask your manager.";
          out.actions.push({ kind: "link", label: "Open Help", href: "#/help" });
        } else {
          const said = await ask("PAGEHELP", `QUESTION: ${message}\nPAGE: ${pageLabel(page)}\nFACTS:\n${facts.map((f) => `- ${f}`).join("\n")}`).catch(() => null);
          const ok = said?.lines?.length && said.lines.length <= Math.max(4, facts.length) && said.lines.every((l) => l.length <= 300);
          out.reply = (ok ? said.lines : facts).join("\n");
          const box = missingBox(page);
          if (t && box && (page.page === "session" || topic === "sign")) out.actions.push({ kind: "jump", label: "Go to the missing box", href: `#/session/${t.id}/${box.step}`, focus: box.box });
          else if (t && draft && page.page === "check" && (topic === "sign" || topic === "red") && draft.must.length) out.actions.push({ kind: "jump", label: "Show what needs fixing", href: `#/check/${t.id}`, focus: "to-sug" });
          if (g?.walk) out.actions.push({ kind: "walk", label: "Show me", guide: g.title });
          if (g && pick.intent === "howto") out.actions.push({ kind: "link", label: "Take me there", href: fill(g.go, t?.id) });
        }
        out.check = "From this screen and the app's own rules and guides. If it doesn't match what you see, ask your manager.";
      } else if (pick.intent === "prepare") {
        if (!t) need();
        else if (state(t.id).archived) out.reply = `${first} has moved out, so there is no session to prepare.`;
        else {
          const open = openItems(full), p = state(t.id).prep ?? await routes["POST /api/prepare"](t, { worker: who.name, open }); // already prepared: never swap the focus they chose
          out.reply = `${first}'s session is ready. Main focus: ${p.mainFocus}. Planned outcome: ${p.plannedOutcome} ${p.questions.length ? `First question: ${p.questions[0].text}` : ""}`;
          out.links = [...p.questions.map((q) => link("Question", `#/prep/${t.id}`, `${q.text}${q.forRisk ? ` (${q.forRisk})` : ""}`)), ...p.proofToCollect.map((x) => link("Proof to collect", `#/prep/${t.id}`, x)),
            ...open.filter((x) => x.noteId).map((x) => link(`Open next step from ${x.from}`, `#/visit/${t.id}/${x.noteId}`, x.text, x.text))];
          out.actions = [{ kind: "link", label: "Open Get ready", href: `#/prep/${t.id}` }, { kind: "link", label: "Start session", href: `#/session/${t.id}` }];
          out.check = "Prepared by AI from the file. Check it on Get ready before the session.";
        }
      } else if (pick.intent === "material") {
        // A sheet for the resident in view (or the one named), made from their file only. A card: Preview, Change, Save to Materials.
        // Nothing is saved until the worker presses Save (POST /api/assistant/apply runs POST /api/materials through the same checks).
        if (!t) need();
        else if (state(t.id).archived) out.reply = `${first} has moved out, so their file is read-only.`;
        else {
          const kind = pickKind(message), { sheet, services } = await makeSheet(t, kind, message, true);
          out.reply = `Here is a ${sheet.name.toLowerCase()} for ${first}, made from ${first}'s file. ${sheet.source === "ai" ? "It is AI-made: check it before use. " : ""}Any amount or detail not on file is left blank for you to fill in. Press Preview to read it, Change to edit the words, then Save to Materials. Nothing is saved until you do.`;
          out.actions.push({ kind: "edit", label: `Save "${sheet.title}" to ${first}'s Materials`, before: "", after: sheet.title, residentId: t.id, material: sheet, services: services.map(({ id, name, phone, website }) => ({ id, name, phone, website })),
            route: "POST /api/materials", body: { id: t.id, op: "save", sheet, asked: message, origin: "assistant" }, fields: ["sheet"] });
          out.check = "Made from the file. Check every line with the tenant before you use it.";
        }
      } else if (pick.intent === "debrief") {
        // A session went badly: what the signed notes show (code), then a plan for the next one (AI, checked line by line; made in code if it can't answer).
        const f = t && debriefFacts(full);
        if (!t) need();
        else if (state(t.id).archived) out.reply = `${first} has moved out, so there is no next session to plan.`;
        else if (!f.last) out.reply = `There are no signed sessions on ${first}'s file yet. Open Get ready to plan the first one.`;
        else {
          const recent = allNotes(t).slice().sort((a, b2) => a.date.localeCompare(b2.date)).slice(-3).map((n) => `${n.date}: ${n.text}`).join("\n");
          const ai = await ask("DEBRIEF", `${context(t)}\n${history ? `EARLIER IN THIS CHAT:\n${history}\n` : ""}WHAT THE NOTES SHOW:\n${f.lines.join("\n")}\nANOTHER WAY TO TRY:\n${f.didnt.map((c) => c.instead).join("\n") || "none"}\nLAST NOTES:\n${recent}\nTHE WORKER SAYS:\n${message}`).catch(() => null);
          const plan = cleanDebrief(ai, { source: `${recent}\n${message}`, names: (store._services ?? []).map((s) => s.name) });
          out.reply = debriefText(f, plan ?? codePlan(f, first), { first, safe: patternFlags(message).some((x) => x.type === "safeguarding") });
          out.links = [link(`Session ${f.last.date}`, `#/visit/${t.id}/${f.last.id}`)];
          out.actions = [...(state(t.id).session ? [] : [{ kind: "plan", label: "Use this plan for the next session", residentId: t.id, text: planWords(plan ?? codePlan(f, first), f, first) }]), { kind: "link", label: "Open Get ready", href: `#/prep/${t.id}` }];
          out.check = `${plan ? "Ideas from the AI, using the notes and what you said." : "The AI could not answer, so this was made from the notes."} You know ${first} best. Nothing here is saved to a note.`;
        }
      } else if (pick.intent === "last") {
        const last = t && sessions(full).filter((s) => s.type !== "Missed").sort((a, b2) => a.date.localeCompare(b2.date)).at(-1), note = last;
        if (!t) need();
        else if (!note) out.reply = `There are no sessions on ${first}'s file yet.`;
        else {
          const said = note.text.split(/(?<=[.!?])\s+/).slice(0, 2).join(" ");
          out.reply = `The last session was on ${shortDate(note.date)} with ${note.worker}. ${said}${last.nextSteps?.length ? ` Next step agreed: ${last.nextSteps[0].text.replace(/\.+$/, "")}.` : ""}`;
          out.links = [link(`Session ${note.date}`, `#/visit/${t.id}/${note.id}`, said, said)];
        }
      } else if (["overdue", "unseen", "riskgaps"].includes(pick.intent)) {
        const scope = t ? [full] : mine.map((x) => fullOf(x, who));
        const rows = pick.intent === "unseen" ? scope.map((x) => ({ x, d: sinceContact(x, today) })).filter(({ d }) => d == null || d > 7).map(({ x, d }) => ({ r: x, kind: "No contact", text: d == null ? "No contact recorded yet" : `Last contact ${d} days ago`, href: `#/residents/${x.id}/sessions` }))
          : pick.intent === "riskgaps" ? scope.flatMap((x) => x.risks.filter((k) => k.score >= 5 && !k.plan).map((k) => ({ r: x, kind: "No risk plan", text: `${k.name} ${k.score}/10`, href: `#/residents/${x.id}/actions` })))
          : scope.flatMap((x) => itemsFor(x, today)).filter((i) => t || i.level === 0);
        const label = { unseen: "not been seen for over 7 days", riskgaps: "a risk of 5 or more with no plan", overdue: t ? "overdue or needing attention" : "urgent" }[pick.intent];
        out.reply = rows.length ? `${rows.length} ${rows.length === 1 ? "item" : "items"} ${t ? `on ${first}'s file` : "across your residents"}: ${label}. ${rows.slice(0, 3).map((i) => `${t ? "" : `${i.r.name}: `}${i.text}`).join(". ")}.`
          : pick.intent === "unseen" ? `${t ? `${first} has` : "Everyone has"} been seen in the last 7 days.` : pick.intent === "riskgaps" ? `Every risk of 5 or more ${t ? `on ${first}'s file ` : ""}has a plan.` : `Nothing ${t ? `on ${first}'s file ` : ""}is ${label} right now.`;
        out.links = rows.slice(0, 30).map((i) => link(`${i.r.name} · ${i.kind}`, i.href, i.text));
      } else if (pick.intent === "riskcheck") {
        // Every risk on the file, from code: plan for 5+, plan under 12 months old, worked on in the last 2 weeks.
        if (!t) need();
        else {
          const days = (d) => Math.round((Date.parse(today) - Date.parse(d)) / 864e5), list = sessions(full).filter((s) => s.type !== "Missed");
          const lastOn = (k) => list.filter((s) => s.risks?.includes(k.name)).map((s) => s.date).sort().at(-1);
          const issues = [...full.risks].sort((a, b2) => b2.score - a.score).flatMap((k) => {
            const out2 = [], last = lastOn(k);
            if (k.score >= 5 && !k.plan) out2.push(`${k.name} ${k.score}/10 has no risk management plan`);
            if (k.plan && days(k.plan) > 365) out2.push(`${k.name}: the plan was agreed on ${shortDate(k.plan)}, over 12 months ago, so review it`);
            if (k.score >= 5 && (!last || days(last) > 14)) out2.push(`${k.name} ${k.score}/10 ${last ? `was last worked on ${shortDate(last)}` : "has not been worked on in any session"}`);
            return out2;
          });
          out.reply = !full.risks.length ? `${first} has no risk assessment on file yet. Do a guided risk assessment or upload the signed form.`
            : issues.length ? `${first}'s risk assessment has ${full.risks.length} risks. ${issues.length} ${issues.length === 1 ? "thing" : "things"} to look at: ${issues.join(". ")}.`
            : `${first}'s ${full.risks.length} risks are all scored, every risk of 5 or more has a plan less than 12 months old, and each was worked on in the last 2 weeks.`;
          out.links = [link("Plan & risks", `#/residents/${t.id}/plan`), link("Actions", `#/residents/${t.id}/actions`)];
          out.actions = [{ kind: "link", label: "Open Plan & risks", href: `#/residents/${t.id}/plan` }, { kind: "link", label: "Guided risk assessment", href: `#/guided/${t.id}` }];
        }
      } else if (pick.intent === "changes") {
        if (!t) need();
        else {
          const start = Object.fromEntries((state(t.id).roadmap?.risks ?? []).map((k) => [k.name, k.score])), list = sessions(full).filter((s) => s.type !== "Missed");
          const moved = full.risks.filter((k) => start[k.name] != null && start[k.name] !== k.score).map((k) => `${k.name} ${start[k.name]} to ${k.score}`);
          out.reply = `${first} moved in on ${shortDate(t.moveIn)}. Since then: ${list.length} sessions and ${full.proofs.length} proofs on file. ${moved.length ? `Risk scores changed since the plan started: ${moved.join("; ")}.` : "No risk score has changed since the plan started."} Open next steps: ${openItems(full).length}.`;
          out.links = [link("Sessions timeline", `#/residents/${t.id}/sessions`), link("Proofs and files", `#/residents/${t.id}/files`), link("Actions", `#/residents/${t.id}/actions`)];
        }
      } else if (pick.intent === "caseload") {
        const w = workers.find((n) => norm(n) === norm(pick.worker)) ?? (who.role === "worker" ? who.name : "");
        const list = mine.filter((x) => x.worker === w).map((x) => fullOf(x, who));
        if (!w) out.reply = pick.worker ? `I can't find ${pick.worker}'s caseload among the residents you can see.` : "Whose caseload? Say the worker's name.";
        else {
          const urgent = list.flatMap((x) => itemsFor(x, today)).filter((i) => i.level === 0), unseen = list.filter((x) => { const d = sinceContact(x, today); return d == null || d > 7; });
          out.reply = `${w} has ${list.length} residents you can see. ${unseen.length} not seen for over 7 days. ${urgent.length} urgent ${urgent.length === 1 ? "item" : "items"}. ${list.filter((x) => !x.roadmap).length} with no weekly plan.`;
          out.links = list.map((x) => { const d = sinceContact(x, today); return link(x.name, `#/residents/${x.id}`, `${d == null ? "Never seen" : `Last contact ${d} days ago`} · top risk ${[...x.risks].sort((a, b2) => b2.score - a.score)[0]?.name ?? "none"} · ${itemsFor(x, today).filter((i) => i.level === 0).length} urgent`); });
        }
      } else if (pick.intent === "todo") {
        const text = pick.task.trim().slice(0, 200);
        out.reply = text ? `I can add this to your own to-do list: "${text}". Press Add to confirm.` : "What should the to-do say?";
        if (text) out.actions = [{ kind: "todo", label: "Add to my to-do list", text: t ? `${text} (${t.name})` : text }];
      } else if (pick.intent === "open") {
        if (!t) need();
        else { out.reply = `Here is ${first}'s file.`; out.actions = [{ kind: "link", label: `Open ${first}'s file`, href: `#/residents/${t.id}` }]; }
      } else if (pick.intent === "rephrase") {
        // Shorter, from the last answer's own words only: no new facts, the same sources and buttons.
        if (!prev) out.reply = "There is no earlier answer in this chat to change.";
        else Object.assign(out, prev.out, { intent: "rephrase", reply: prev.out.reply.split(/(?<=[.!?])\s+/).slice(0, 2).join(" "), actions: prev.out.actions.filter((a) => a.kind !== "edit").map(({ done, ...a }) => a) });
      } else if (pick.intent === "change") {
        // A proposal only: before and after, and the exact route call. Nothing changes until the worker presses Apply.
        // The boxes the worker chose on the page (at most MAX_BOXES), or the one they last typed in.
        const w = pick.what, boxes = (Array.isArray(b.boxes) ? b.boxes : b.box ? [b.box] : []).filter((x) => x && typeof x === "object").slice(0, MAX_BOXES)
          .map((x) => ({ label: String(x.label ?? "this box").slice(0, 120), text: String(x.text ?? "").slice(0, 3000), kind: String(x.kind ?? "") })), box = boxes[0];
        const answers = Array.isArray(b.answers) ? b.answers.slice(0, 6) : []; // quick answers to Elaborate's last questions (Add and rewrite)
        const edit = (label, before, after, extra = {}) => out.actions.push({ kind: "edit", label, before, after, residentId: t?.id ?? "", ...extra });
        const note = b.noteId && full?.notes.find((n) => n.id === b.noteId) || (pick.date ? full?.notes.filter((n) => n.date === pick.date).at(-1) : null);
        const files = full ? [...full.proofs, ...full.files].map((f) => withEvents(f, state(t.id).fileEvents)) : [], file = pick.file && files.find((f) => norm(f.name).includes(norm(pick.file)));
        if (NO_CHANGE[w]) {
          out.reply = NO_CHANGE[w];
          if (w === "sign" && t && state(t.id).draft) out.actions = [{ kind: "link", label: "Open Check and sign", href: `#/check/${t.id}` }];
        } else if (boxPrompt) {
          // The worker's prompt and what is already in the box, written up by Elaborate: no facts beyond these, quotes exact.
          // before is the box exactly as it was, so Undo (never pressing Keep) leaves it untouched.
          const notes = [box.text.trim(), promptFacts(message)].filter(Boolean).join("\n");
          if (!notes) out.reply = `Tell me what to write in "${box.label}", in your words.`;
          else {
            const e = await routes["POST /api/elaborate"](t, { text: notes, kind: box.kind, label: box.label, ask: message, answers });
            out.questions = e.questions; // shown as quick answers under the reply (Add and rewrite), never in the text
            if (!e.ok || !e.after) out.reply = `I couldn't write this safely: ${e.reason || "nothing came back"}${e.questions?.length ? " Answer below to give me more to go on." : ""}`;
            else { out.reply = `Here is "${box.label}", using only what you told me${box.text.trim() ? " and what was already there" : ""}${answers.length ? ", and your answers" : ""}.${e.questions?.length ? " Answer below to make it fuller." : ""}`; edit(`AI writing in "${box.label}"`, box.text, e.after, { box: 0 }); }
          }
        } else if (w === "box" && boxes.length > 1) {
          // Several boxes, one request: one change per box, each tidied by Elaborate (no new facts, quotes exact). Empty or unsafe ones are skipped.
          const skipped = [];
          for (const [k, x] of boxes.entries()) {
            if (!x.text.trim()) { skipped.push(`"${x.label}" is empty`); continue; }
            const e = await routes["POST /api/elaborate"](t, { text: x.text, kind: x.kind, label: x.label, ask: message, answers });
            if (!e.ok) skipped.push(`"${x.label}": ${e.reason || "nothing came back"}`);
            else edit(`Rewrite "${x.label}"`, e.before, e.after, { box: k, questions: e.questions });
          }
          out.reply = `${out.actions.length ? `${out.actions.length} of ${boxes.length} boxes to check, each with its own before and after, using only what is already in them.` : "No safe change to suggest."}${skipped.length ? ` Not changed: ${skipped.join("; ")}.` : ""}`;
        } else if (w === "box") {
          // The box the worker chose or is typing in. Filled with their own words, or tidied by Elaborate (no new facts, quotes exact).
          if (!box) out.reply = "Tap in the box you want me to work on first, or press Pick a box, then ask again.";
          else if (!box.text.trim() && !pick.text) out.reply = `"${box.label}" is empty. Tell me what to put in it, in your words.`;
          else if (!box.text.trim()) { out.reply = `I can put your words into "${box.label}".`; edit(`Fill "${box.label}"`, "", pick.text, { box: 0 }); }
          else {
            const e = await routes["POST /api/elaborate"](t, { text: box.text, kind: box.kind, label: box.label, ask: message, answers });
            out.questions = e.questions;
            if (!e.ok) out.reply = `I couldn't tidy this safely: ${e.reason || "nothing came back"}${e.questions?.length ? " Answer below to give me more to go on." : ""}`;
            else { out.reply = `Here is "${box.label}" in full, using only what you typed and this session${answers.length ? ", and your answers" : ""}.${e.questions?.length ? " Answer below to make it fuller." : ""}`; edit(`Rewrite "${box.label}"`, e.before, e.after, { box: 0 }); }
          }
        } else if (!t) need();
        else if ((w === "plan-swap" || w === "plan-new") && !full.roadmap) {
          out.reply = `${first} has no weekly plan yet. Build one first.`;
          out.actions.push({ kind: "link", label: "Build weekly plan", href: `#/roadmap/${t.id}` });
        } else if (w === "plan-new") {
          // A bigger change is a new plan (PLAN mode), never a run of swaps. The current plan is kept as a finished chapter.
          out.reply = `That is a bigger change than one week, so it needs a new plan. Build it with ${first}: plan ${plans(full).length} is kept on the journey map as a finished chapter, with its weeks and proof.`;
          out.actions.push({ kind: "link", label: "Build a new plan", href: `#/roadmap/${t.id}?new=1` });
        } else if (w === "plan-swap") {
          // One week's focus, by the same rules as doing it by hand. A week that already had a session never changes, so that means next week.
          const now = planWeek(full.roadmap.start ?? full.moveIn, today), stops = stopsFor(full, today), had = (n) => ["done", "talk"].includes(stops.find((x) => x.week === n)?.state);
          let n = /next week/i.test(message) ? now + 1 : now;
          if (had(n)) n += 1;
          const p = proposeSwap(full.risks, full.roadmap.weeks, n, pick.text);
          if (p.problems.length) out.reply = `${p.problems.map((x) => x.text).join(" ")}${p.old ? " You can still change it by hand from the journey map, and pick the check-ins yourself." : ""}`;
          else {
            const ci = p.checkIns.length ? ` Quick check-in on ${p.checkIns.join(" and ")}.` : "";
            out.reply = `Here is the change for week ${n}. ${p.old.title} moves to week ${p.movedTo}; the rest of the plan stays the same.${p.checkIns.length ? ` I've added a quick check-in on ${p.checkIns.join(" and ")} this week: a risk of 5 or more can't go more than 2 weeks without being worked on.` : ""} Check the reason, then Apply. The plan as it is now is kept, so you can look back at it.`;
            edit(`Change week ${n} of ${first}'s plan`, `Week ${n}: ${p.old.title}`, `Week ${n}: ${p.title}${p.risk ? "" : ` (${first}'s choice)`}. ${p.old.title} moves to week ${p.movedTo}.${ci}`,
              { route: "POST /api/swap", body: { id: t.id, week: n, title: p.title, risk: p.risk, reason: pick.reason || "Their choice", checkIns: p.checkIns, via: "assistant" }, fields: ["reason"] });
          }
        } else if (w === "note" && !b.noteId) {
          if (!state(t.id).draft) out.reply = `${first} has no unsigned note to change. Signed notes are never changed: I can draft a late entry instead. Open the session and ask me.`;
          else {
            const e = await routes["POST /api/edit"](t, { instruction: message }, url, who);
            for (const c of e.changes.filter((c) => c.ok)) edit(`Change "${c.section}" in the draft note`, c.before, c.after, { route: "POST /api/edit/apply", body: { id: t.id, accepted: [{ section: c.section, before: c.before, after: c.after }], instruction: message } });
            const blocked = e.changes.filter((c) => !c.ok);
            out.reply = `${out.actions.length ? `${out.actions.length} ${out.actions.length === 1 ? "change" : "changes"} to check.` : "No safe change to suggest."}${blocked.length ? ` ${blocked.length} blocked by the checks: ${blocked.map((c) => c.reason).join("; ")}.` : ""}${e.cannotDo ? ` ${e.cannotDo}` : ""}`;
          }
        } else if (w === "late-entry" || w === "note") {
          // A signed note never changes: the correction is a LATE ENTRY with today's date, your name and the reason.
          const n = note ?? full.notes.at(-1);
          if (!n) out.reply = `There is no signed note on ${first}'s file to add to.`;
          else {
            out.reply = `Signed notes never change. Here is a late entry for the session on ${shortDate(n.date)}, dated today in your name. Check the words and the reason, then Apply.`;
            edit(`Late entry on the ${shortDate(n.date)} note`, n.text.slice(0, 300), pick.text, { route: "POST /api/late-entry", body: { id: t.id, noteId: n.id, text: pick.text, reason: pick.reason, author: who.name }, fields: ["text", "reason"] });
          }
        } else if (w === "file-folder" || w === "file-link") {
          const folder = FOLDERS.find((k) => norm(k) === norm(pick.folder) || norm(folderName(k, t.formSet)).includes(norm(pick.folder)) || (pick.folder && norm(pick.folder).includes(norm(folderName(k, t.formSet)))));
          const n = note ?? (w === "file-link" ? full.notes.at(-1) : null);
          if (!file) out.reply = `I can't find a file called "${pick.file}" on ${first}'s file.`;
          else if (w === "file-folder" && !folder) out.reply = `Which folder? For example: ${FOLDERS.map((k) => folderName(k, t.formSet)).join(", ")}.`;
          else if (w === "file-link" && !n) out.reply = "Which session? Say its date.";
          else {
            out.reply = w === "file-folder" ? `I can move ${file.name}. The file itself is not changed or copied.` : `I can link ${file.name} to the session on ${shortDate(n.date)} as its proof.`;
            const from = full.notes.find((x) => x.id === file.noteId);
            edit(`${w === "file-folder" ? "Move" : "Link"} ${file.name}`, w === "file-folder" ? `In ${folderName(file.folder, t.formSet)}` : from ? `Linked to ${shortDate(from.date)}` : "Not linked to a session",
              w === "file-folder" ? `In ${folderName(folder, t.formSet)}` : `Proof for ${shortDate(n.date)}`, { route: "POST /api/files", body: { id: t.id, keys: [file.key], by: who.name, ...(w === "file-folder" ? { folder } : { noteId: n.id }) } });
          }
        } else if (w === "welfare") {
          // A quick wellbeing check, from the worker's own words. Never guessed: anything not said is asked for. Saved only when they press Apply.
          const how = pick.presented, sg = pick.safeguarding, line = String(pick.text ?? "").trim(), concern = String(pick.concern ?? "").trim();
          const missing = [!how && `how ${first} seemed (doing well, OK, struggling or not well)`, !sg && "whether there were any safeguarding concerns today", sg === "concern" && !concern && "what the safeguarding concern is", !line && `one line on how ${first} is, in your words`].filter(Boolean);
          if (missing.length) out.reply = `To log a welfare check for ${first}, tell me ${missing.join("; ")}. For example: "Welfare check for ${first}: doing well, no concerns, said 'I'm sleeping better'".`;
          else {
            const next = /^\d{4}-\d{2}-\d{2}$/.test(pick.date) && pick.date >= today ? pick.date : new Date(Date.parse(today) + 2 * 864e5).toISOString().slice(0, 10); // about 3 a week
            const mode = /\b(phone|call|rang)\b/i.test(message) ? "By Phone" : /\btext(ed)?\b/i.test(message) ? "Text Message" : "In Person";
            // The same short write-up as the welfare form, from only what the worker said: any taps they named, and their line (the resident's words when quoted).
            const taps = cleanTaps(Object.fromEntries(WELFARE_TAPS.map(([k, , opts, many]) => { const hit = opts.filter((o) => (pick.taps ?? []).some((x) => x.toLowerCase() === o.toLowerCase())); return [k, many ? hit : hit[0]]; })));
            const quoted = /["“'‘].+["”'’]/.test(message), w = { how, mode, mins: 0, news: false, newsLine: "", ...taps, ...(quoted ? { words: line } : { workerLine: line }) };
            const { line: writeUp } = await ask("WELFARE", `${context(t)}\n\nWELFARE CHECK ANSWERS (use only these):\n${welfareAnswers({ ...w, date: today }, first)}\nNext session confirmed: ${next}.`);
            out.reply = `I've drafted a welfare check for ${first} from what you told me. Check it, then press Apply: it saves to ${first}'s file with today's date and time, signed by you.${sg === "concern" ? " Your manager is told about the safeguarding concern straight away." : ""}${sameAsLast(w, allNotes(t)) ? ` ${sameLine(sameAsLast(w, allNotes(t)))}` : ""}`;
            edit(`Log a welfare check for ${first}`, "", `${writeUp} Presented: ${how}. Safeguarding: ${sg === "concern" ? `concern: ${concern}` : "no concerns today"}. Next contact: ${shortDate(next)}.`,
              { route: "POST /api/welfare", body: { id: t.id, how, safeguarding: sg, safeguardingNote: sg === "concern" ? concern : "", next, line: writeUp, mode, ...taps, ...(w.words && { words: w.words }), signedBy: who.name }, fields: ["line"] });
          }
        } else if (w === "task-add") {
          const due = /^\d{4}-\d{2}-\d{2}$/.test(pick.date) && pick.date >= today ? pick.date : "";
          if (!pick.text) out.reply = "What should the task say?";
          else { out.reply = `I can add this to ${first}'s actions.`; edit(`Add a task for ${first}`, "", `${pick.text}${due ? ` (due ${shortDate(due)})` : ""}`, { route: "POST /api/actions", body: { id: t.id, op: "add", text: pick.text, due, by: who.name } }); }
        } else if (w === "task-done") {
          const open = [...actionState(full).filter((a) => a.status === "open"), ...carried(full)], a = pick.text && open.find((x) => norm(x.text).includes(norm(pick.text)));
          if (!a) out.reply = `I can't find an open task like "${pick.text}" on ${first}'s file.`;
          else {
            out.reply = `I can mark "${a.text}" as done. Say what you did in the reason.`;
            edit(`Mark a task done`, `${a.text} (open)`, `${a.text} (done)`, { route: "POST /api/actions", body: { id: t.id, op: "done", reason: pick.reason, by: who.name, ...(a.id ? { actionId: a.id } : { text: a.text, ref: a.ref }) }, fields: ["reason"] });
          }
        }
      } else if (pick.intent === "ask" && t) {
        const a = await routes["POST /api/ask"](t, { question: message, history }, url, who);
        out.reply = a.answer;
        out.links = a.sources.map((x) => link(`Note ${full.notes.find((n) => n.id === x.noteId)?.date ?? x.noteId}`, `#/visit/${t.id}/${x.noteId}`, `"${x.quote}"`, x.quote));
        out.check = a.known ? "" : "The AI does not guess. Check the notes or ask the key worker.";
      } else {
        // find, or a question with no resident: search everything this person may see.
        const { results } = await routes["POST /api/search"](undefined, { q: t && !pick.resident ? `${t.name} ${message}` : message, ai: true }, url, who);
        const list = Array.isArray(results) ? results : [];
        out.intent = "find";
        out.reply = list.length ? `I found ${list.length} ${list.length === 1 ? "record" : "records"}. ${list.slice(0, 3).map((x) => x.title).join("; ")}.` : "I found nothing on file for that.";
        out.links = list.slice(0, 30).map((x) => link(x.title, x.href, (x.snippet || x.text || "").slice(0, 180), x.kind === "note" ? x.snippet : x.kind === "proof" ? x.title : x.quote ?? ""));
      }
      if (out.actions.length === 0 && t && !["open", "todo", ...PAGE_HELP].includes(pick.intent) && !r) out.actions.push({ kind: "link", label: `Open ${first}'s file`, href: `#/residents/${t.id}` });
      out.check ||= "AI can be wrong. Open the sources and check them before you act on it.";
      // An old note's words are never offered as today's: every quote and note link says its date.
      if (full) {
        const today = todayIso(), ns = full.notes ?? [];
        out.reply = datedQuotes(out.reply, ns, today);
        out.links = out.links.map((l) => { const n = ns.find((x) => l.href?.endsWith(`/${x.id}`)), tag = n && oldNoteDay(n.date, today); return tag ? { ...l, title: `${l.title} (${tag})` } : l; });
      }
      // A "stuck" question is logged by the page it was asked on, never its words.
      if (PAGE_HELP.has(pick.intent) || side) log(who, "assistant", `Page help on ${pageLabel(page)}`, `${pick.intent}${pick.topic ? `: ${pick.topic}` : ""}`);
      else log(who, "assistant", `${t ? `${t.name}: ` : ""}${message}`, `${pick.intent}: ${out.links.length} sources, ${out.actions.length} offers`, t?.id ?? "");
      if (side) return { ...out, chatId: "", title: "", turn: -1 }; // page help for the RSL and the agent is not kept as a chat
      // Saved for the asker only, like a Claude chat: title from the first question.
      const at = new Date().toISOString(), c = chat ?? { id: `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, owner: ownerOf(who), residentId: r?.id ?? "", title: message.slice(0, 80), created: at, turns: [] };
      if (!chat) (store._asstChats ??= []).push(c);
      c.turns.push({ at, q: message, residentId: t?.id ?? "", out });
      c.updated = at;
      save();
      return { ...out, chatId: c.id, title: c.title, turn: c.turns.length - 1 };
    },
    // Saved chats: the list only (no messages), so old chats never slow a page down. Own chats only; a resident's chats
    // only while the asker can still see that resident.
    "GET /api/assistant/chats": (_, __, url, who) => {
      const place = url.searchParams.get("resident") ?? "";
      return (store._asstChats ?? []).filter((c) => c.owner === ownerOf(who) && !c.deleted && c.residentId === place && mayOpen(who, c))
        .map(({ id, title, created, updated, turns }) => ({ id, title, created, updated, count: turns.length })).sort((a, b) => b.updated.localeCompare(a.updated));
    },
    // One chat, every turn as it was. A turn about a resident this person can no longer see is hidden.
    "GET /api/assistant/chat": (_, __, url, who) => {
      const c = chatFor(who, url.searchParams.get("chat"));
      if (!c) throw Object.assign(new Error("That chat is not yours, or you no longer have access to the resident it is about."), { status: 404 });
      const gone = (t) => idsIn(t).some((id) => { const x = residents.find((y) => y.id === id); return !x || !who.see(x); });
      return { id: c.id, title: c.title, residentId: c.residentId, created: c.created, turns: c.turns.map((t) => (gone(t) ? { at: t.at, hidden: true } : t)) };
    },
    // Rename, delete (hidden from the list, kept for the audit trail) and remember a pressed button.
    "POST /api/assistant/chats": (_, b, _url, who) => {
      const c = chatFor(who, b.chatId);
      if (!c) bad("That chat is not yours.");
      if (b.op === "rename") { const title = String(b.title ?? "").trim().slice(0, 80); if (!title) bad("Give the chat a name."); c.title = title; }
      else if (b.op === "delete") Object.assign(c, { deleted: true, deletedAt: new Date().toISOString() });
      else if (b.op === "acted") { const a = c.turns[Number(b.turn)]?.out?.actions?.[Number(b.action)]; if (!a || a.kind === "edit") bad("That button is not in this chat."); a.done = String(b.done ?? "Done").slice(0, 120); }
      else bad("Unknown chat change.");
      save();
      if (b.op !== "acted") log(who, "assistant", `${b.op === "delete" ? "Deleted" : "Renamed"} chat: ${c.title}`, b.op, c.residentId);
      return { ok: true };
    },
    // Apply or Not now on a proposed change. The proposal is read from the saved chat, never from the browser, and run
    // through the same route and checks as doing it by hand. Only the words the worker may edit (fields) come from the card.
    "POST /api/assistant/apply": async (_, b, _url, who) => {
      const c = chatFor(who, b.chatId), a = c?.turns[Number(b.turn)]?.out?.actions?.[Number(b.action)];
      if (!a || a.kind !== "edit") bad("That change is not in this chat.");
      if (a.done) bad(`That change was already dealt with: ${a.done}.`);
      if (b.decision === "no") {
        a.done = "Not applied";
        log(who, "assistant", `Not applied: ${a.label}`, "rejected", a.residentId);
        return { ok: true, done: a.done };
      }
      const body = { ...a.body };
      for (const k of a.fields ?? []) if (b.fields?.[k] !== undefined) body[k] = k === "sheet" ? { ...b.fields[k], source: a.body.sheet.source, edited: true } : String(b.fields[k]).trim().slice(0, 2000); // a changed sheet is checked by its route (checkSheet)
      if (a.route) {
        if (!EDIT_ROUTES[a.route]?.(body)) bad("I can't make that change.");
        a.done = "Applying"; // a double tap can't apply it twice
        try { await callRoute(who, a.route, body); } catch (e) { delete a.done; throw e; }
      }
      const after = a.fields?.includes("text") ? body.text : a.after, at = new Date().toISOString();
      a.done = a.material ? `Saved to Materials by ${who.name}` : `Applied by ${who.name}`;
      // History: on the resident's record and in the AI activity log, with the before and after.
      if (a.residentId) (state(a.residentId).assistantEdits ??= []).push({ at, by: who.name, what: a.label, before: a.before, after, ...(a.fields?.includes("reason") && { reason: body.reason }) });
      log(who, "assistant", `Suggested by the assistant, applied by ${who.name}: ${a.label}`, `Before: ${String(a.before).slice(0, 200) || "(empty)"} | After: ${String(after).slice(0, 200)}`, a.residentId);
      return { ok: true, done: a.done, after, box: a.box != null && a.box !== false };
    },
    "POST /api/digest": async (_, b, _url, who) => {
      // The agent's digest is worked out from their tenants' whole files (so proof counts are right), then cut to figures.
      const agent = who.role === "agent", d = digest(agent ? data({ ...who, role: "admin" }) : data(who), todayIso());
      const out = Object.fromEntries(Object.entries(d).map(([k, list]) => [k, agent ? list.map(agentLine) : forRole(list, who)]));
      if (!b.ai) return { digest: out };
      const ai = await ask("DIGEST", `TODAY: ${todayIso()}\nROLE: ${who.role}\nDIGEST: ${JSON.stringify(out)}`);
      log(who, "digest", `Weekly digest summary (${who.role})`, "summary shown");
      return { digest: out, ai };
    },
    "POST /api/ailog": (_, b, _url, who) => {
      if (!LOG_ROLES.includes(who.role)) throw Object.assign(new Error("Only managers and auditors can see the AI activity log."), { status: 403 });
      // A manager sees entries about their team's tenants only.
      const mine = (e) => who.role !== "manager" || (e.residentId ? residents.some((r) => r.id === e.residentId && who.see(r)) : e.who === who.name);
      return [...(store._aiLog ?? [])].filter(mine).reverse();
    },
  });
  return { judge, refreshPattern };
}
