// Minimal API + static server. Fictional data only: see README.
import { createServer } from "node:http";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { ask, MOCK, analyse } from "./ai.js";
import { checkFile, ragFor, finalScores, auditPrompt } from "./audit.js";
import { redactor } from "./redact.js";
import { analyseLog } from "./supportlog.js";
import { newResident } from "./residents.js";
import { checkForms } from "./assessment.js";
import { FOLDERS, withEvents } from "./public/filemeta.js";
import { aiRoutes, NO_RESIDENT } from "./airoutes.js";
import { checkElaborate } from "./public/aicore.js";
import { canWriteNote, nextStepProblem, repeatedSentence, stayFacts, rmsProblems, checkSuggestions, nextPlanned, signProblem, agreedSteps, SESSION_RULES, wordCount, sessionDateProblem, nextSessionDate } from "./public/timeline.js";

const ROOT = fileURLToPath(new URL(".", import.meta.url));
const STORE = join(ROOT, "data/store.json");
const ADDED = join(ROOT, "data/added-residents.json"); // residents added in the app; kept out of git
const added = existsSync(ADDED) ? JSON.parse(readFileSync(ADDED, "utf8")) : [];
const residents = [...JSON.parse(readFileSync(join(ROOT, "data/residents.json"), "utf8")), ...added];
// shortcut: JSON file store, single process; swap for a real database before any real data.
const store = existsSync(STORE) ? JSON.parse(readFileSync(STORE, "utf8")) : {};
const save = () => writeFileSync(STORE, JSON.stringify(store, null, 2));
// Stable fields for the daily audit: when the session started, when the note was signed and by whom (server time).
const signed = (by, sess) => ({ startedAt: sess?.startedAt ?? new Date().toISOString(), signedAt: new Date().toISOString(), signedBy: String(by ?? "") });
// workerTyped: words in "What you did" minus the words Elaborate added (the worker may type more after accepting a rewrite).
const wordCounts = (i, note) => ({ workerTyped: Math.max(0, wordCount(i.summary) - Math.max(0, Number(i.aiAddedWords) || 0)), afterElaborate: wordCount(i.summary), fullDetails: wordCount(note.rmsDetails),
  minDid: SESSION_RULES.minWordsDid, minDetails: SESSION_RULES.minWordsDetails });
const state = (id) => (store[id] ??= { roadmap: null, prep: null, draft: null, notes: [] });

const bad = (message) => { throw Object.assign(new Error(message), { status: 400 }); };
const todayIso = () => new Date().toISOString().slice(0, 10);
const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d ?? "");
const LATE = "It is more than 48 hours since this session started, so the normal note can no longer be written. Write a LATE ENTRY with the reason instead.";
// The session is stamped by the server when it starts; the note must follow within 48 hours.
const openSession = (s) => {
  if (!s.session) bad("Start the session first.");
  if (!canWriteNote(s.session.startedAt)) bad(LATE);
  return s.session;
};
const welfareInput = (b) => {
  const how = String(b.how || ""), news = b.news === true || b.news === "yes", line = String(b.newsLine || "").trim().slice(0, 200), next = String(b.next || "");
  if (!["Doing well", "OK", "Struggling", "Not well"].includes(how)) bad("Choose how the resident is.");
  if (news && !line) bad("Add one line on what is new.");
  if (!isDate(next) || next < todayIso()) bad("Give the date of the next session (today or later).");
  return { how, news, newsLine: news ? line : "", next };
};

// Confirmed form uploads replace the risks and goals on file. The first set is kept as the starting point (state.baseline).
const applyForms = (r) => {
  const a = state(r.id).assessments?.at(-1);
  if (!a) return;
  r.risks = a.risks;
  r.goals = a.goals;
  r.documents = { ...r.documents,
    risk: `SD-9 Risk assessment (uploaded ${a.date}), scored 1-10. ${a.risks.map((k) => `${k.name}: ${k.score}${k.planText ? ` (plan: ${k.planText})` : " (no plan)"}`).join(". ")}.`,
    plan: `SD-11 Support plan goals: ${a.goals.map((g, i) => `${i + 1}) ${g.text}`).join(" ")}` };
};
residents.forEach(applyForms);

// Notes are append-only, so a note's position is a stable id. Late entries are attached, never merged into the original.
const allNotes = (r) => {
  const s = state(r.id);
  return [...r.notes.map((n, i) => ({ id: `${r.id}-s${i}`, ...n })), ...s.notes.map((n, i) => ({ id: `${r.id}-a${i}`, ...n }))]
    .map((n) => ({ ...n, lateEntries: (s.lateEntries ?? []).filter((l) => l.noteId === n.id) }));
};
const PROOF_DIR = (id) => join(ROOT, "data/uploads", id, "proofs");
const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");
// Uploaded proofs are re-hashed each time they are listed, so any change to the file after upload shows.
// Each file has a key; its folder and linked note come from the move/link events (see filemeta.js).
const allProofs = (r) => [...r.proofs.map((p) => ({ ...p, key: `listed:${p.name}` })), ...(state(r.id).proofs ?? []).map((p) => {
  const f = join(PROOF_DIR(r.id), p.file);
  return { ...p, key: p.file, verified: existsSync(f) && sha256(readFileSync(f)) === p.sha256 };
})].map((p) => withEvents(p, state(r.id).fileEvents));
// Signed SD forms uploaded to be read. Same file name on the same day is listed once.
const formFiles = (r) => {
  const s = state(r.id), list = [...(s.assessments ?? []).flatMap((a) => a.files.map((f) => ({ ...f, date: a.date, status: "Read and confirmed" }))),
    ...(s.pendingForms?.files ?? []).map((f) => ({ ...f, date: s.pendingForms.date, status: "Read, waiting to be checked" }))];
  return [...new Map(list.map((f) => [f.name, f])).values()].map((f) => withEvents({ key: `form:${f.name}`, name: f.name, file: f.name, folder: f.kind, date: f.date, status: f.status,
    type: /\.pdf$/i.test(f.name) ? "application/pdf" : /\.png$/i.test(f.name) ? "image/png" : "image/jpeg" }, s.fileEvents));
};
const weeksIn = (r) => Math.max(1, Math.ceil((Date.now() - Date.parse(r.moveIn)) / 6048e5));
const context = (r) => {
  const s = state(r.id);
  const notes = allNotes(r).slice(-3).map((n) => `${n.date} (${n.worker}${n.contact ? `, ${n.contact}` : ""}): ${n.text}${n.nextSteps?.length ? ` AGREED NEXT STEPS: ${n.nextSteps.map((x) => `${x.text}${x.due ? ` by ${x.due}` : ""}`).join("; ")}` : ""}`).join("\n");
  const lastAnalysis = Object.entries(s.analyses ?? {}).filter(([, a]) => a.result).sort(([, a], [, b]) => a.at.localeCompare(b.at)).at(-1)?.[1];
  return `RESIDENT: ${r.name}, ${r.age}. ${r.room}. Moved in ${r.moveIn} (week ${weeksIn(r)}). Usual worker: ${r.worker}.
PREFERENCES: ${r.preferences}
NEEDS ASSESSMENT: ${r.documents.needs}
RISK ASSESSMENT: ${r.documents.risk}
SUPPORT PLAN: ${r.documents.plan}
ROADMAP: ${s.roadmap ? JSON.stringify(s.roadmap.weeks) : "none yet"}
LAST NOTES:\n${notes || "none"}
${stayFacts({ ...r, notes: allNotes(r), proofs: allProofs(r) }, todayIso())}
LAST SESSION ANALYSIS (AI, unconfirmed): ${lastAnalysis ? JSON.stringify(lastAnalysis.result) : "none"}`;
};

// Field-by-field values for the RMS support log, plus the long Full Details. Only built for a signed, non-RED note.
const ukDate = (iso) => (isDate(iso) ? iso.split("-").reverse().join("/") : "");
const rmsFields = (i, sess, nextSteps, details) => ({
  supportDate: ukDate(sess.date), supportType: "Session", mode: { "Phone call": "Phone", "Video call": "Video" }[i.how] ?? "Face to face",
  duration: String(i.duration || "").split(" (")[0] || "[NOT GIVEN]", followUp: ukDate(nextSteps[0]?.due),
  attachments: [...(i.proofNames || []), i.proof].filter(Boolean).join(", ") || "None", assignTo: [...new Set(nextSteps.map((x) => x.who))].join(", "), details: String(details || ""),
});

// Analysis runs after the note is saved and is stored apart from it (never part of the signed record). It cannot fail the signing.
const analyseNote = (r, noteId, proofNames = []) => {
  const s = state(r.id), n = allNotes(r).find((x) => x.id === noteId);
  (s.analyses ??= {})[noteId] = { pending: true, at: new Date().toISOString() };
  save();
  analyse(`${context(r)}\n\nSIGNED NOTE ${noteId} (session ${n.date}, signed by ${n.worker}):\n${n.text}\nRISKS: ${(n.risks ?? []).join("; ")}\nRISK SCORES: ${r.risks.map((k) => `${k.name} ${k.score}`).join("; ")}\nGOALS: ${(n.goals ?? []).join("; ")}\nWORDS: ${n.words ?? ""}\nOUTCOME: ${n.outcomeText ?? ""}\nPROOF: ${[n.proof, ...proofNames].filter(Boolean).join("; ") || "none"}\nNEXT STEPS: ${JSON.stringify(n.nextSteps ?? [])}`)
    .then((a) => { s.analyses[noteId] = a; save(); });
};

const routes = {
  "GET /api/residents": () => residents.map((r) => ({ ...r, weeksIn: weeksIn(r), ...state(r.id), notes: allNotes(r), proofs: allProofs(r), files: formFiles(r) })),
  // A visit that did not happen. Recorded by the worker, no AI.
  "POST /api/missed": (r, b) => {
    const date = String(b.date || ""), worker = String(b.worker || "").trim(), reason = String(b.reason || "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > todayIso()) bad("Give the date of the missed visit (not in the future).");
    if (!worker || !reason) bad("Add your name and what happened.");
    state(r.id).notes.push({ date, created: todayIso(), createdAt: new Date().toISOString(), worker, contact: "Missed", title: "Missed visit", text: `Missed visit: ${reason}`, ...signed(worker) });
    save();
    return { ok: true };
  },
  // Corrections never change the original note: they are added as a LATE ENTRY with today's date, the author and the reason.
  "POST /api/late-entry": (r, b) => {
    const text = String(b.text || "").trim(), reason = String(b.reason || "").trim(), author = String(b.author || "").trim();
    if (!allNotes(r).some((n) => n.id === b.noteId)) bad("That session is not on file.");
    if (!text || !reason || !author) bad("A late entry needs the text, the reason and your name.");
    (state(r.id).lateEntries ??= []).push({ noteId: b.noteId, date: todayIso(), createdAt: new Date().toISOString(), author, reason, text });
    save();
    return { ok: true };
  },
  // Proof upload: stamped by the server with date, time and uploader, fingerprinted (SHA-256), never overwritten.
  "POST /api/proofs": (r, b) => {
    const by = String(b.by || "").trim(), name = String(b.name || "file").replace(/[^\w. -]+/g, "_").slice(-80);
    if (!by) bad("Add your name.");
    if (!["application/pdf", "image/png", "image/jpeg", "image/webp"].includes(b.type)) bad(`${name}: upload a PDF, or a PNG, JPEG or WebP image.`);
    if (typeof b.data !== "string" || b.data.length * 0.75 > 10e6) bad(`${name} is over 10 MB.`);
    if (b.noteId && !allNotes(r).some((n) => n.id === b.noteId)) bad("That session is not on file.");
    const s = state(r.id), at = new Date().toISOString(), bytes = Buffer.from(b.data, "base64");
    const file = `${at.replace(/[:.]/g, "-")}-${name}`;
    mkdirSync(PROOF_DIR(r.id), { recursive: true });
    writeFileSync(join(PROOF_DIR(r.id), file), bytes, { flag: "wx" }); // wx: fail rather than overwrite
    const proof = { name, file, type: b.type, date: at.slice(0, 10), uploadedAt: at, by, noteId: b.noteId || null, risk: String(b.risk || ""), sha256: sha256(bytes), duringAudit: !!s.audit, folder: FOLDERS.includes(b.folder) ? b.folder : "Proofs" };
    (s.proofs ??= []).push(proof);
    save();
    return proof;
  },
  // Move to a folder or link to a session. Never touches, copies or deletes the file: stored as an event with who and when.
  "POST /api/files": (r, b) => {
    const by = String(b.by || "").trim(), keys = Array.isArray(b.keys) ? b.keys : [];
    if (!by) bad("Add your name.");
    const known = [...allProofs(r), ...formFiles(r)].map((f) => f.key);
    if (!keys.length || keys.some((k) => !known.includes(k))) bad("Pick files that are on this resident's file.");
    if (b.folder !== undefined && !FOLDERS.includes(b.folder)) bad("Pick a folder: SD-1, SD-9, SD-11 or Proofs.");
    if (b.noteId !== undefined && !allNotes(r).some((n) => n.id === b.noteId)) bad("That session is not on file.");
    if (b.folder === undefined && b.noteId === undefined) bad("Say where to move the files or which session they prove.");
    const s = state(r.id), at = new Date().toISOString();
    for (const key of keys) (s.fileEvents ??= []).push({ key, at, by, ...(b.folder !== undefined && { folder: b.folder }), ...(b.noteId !== undefined && { noteId: b.noteId }) });
    save();
    return { ok: true };
  },
  "POST /api/residents": (_, b) => {
    const r = newResident(b, residents.map((x) => x.id));
    residents.push(r);
    added.push(r);
    writeFileSync(ADDED, JSON.stringify(added, null, 2));
    return { id: r.id };
  },
  // Upload signed SD-1 / SD-9 / SD-11 forms (PDF or photo). The AI reads them, code checks them, the worker confirms.
  "POST /api/forms": async (r, b) => {
    const files = Array.isArray(b.files) ? b.files : [];
    if (!files.length || files.length > 3) bad("Choose one to three forms to upload.");
    for (const f of files) {
      if (!["SD-1", "SD-9", "SD-11"].includes(f.kind)) bad("Each upload must be an SD-1, SD-9 or SD-11.");
      if (!["application/pdf", "image/png", "image/jpeg"].includes(f.type)) bad(`${f.name}: upload a PDF, or a PNG or JPEG photo.`);
      if (typeof f.data !== "string" || f.data.length * 0.75 > 10e6) bad(`${f.name} is over 10 MB.`);
    }
    const date = todayIso(), dir = join(ROOT, "data/uploads", r.id);
    mkdirSync(dir, { recursive: true });
    const names = files.map((f) => {
      const name = `${date}-${f.kind}-${String(f.name).replace(/[^\w.-]+/g, "_").slice(-80)}`;
      writeFileSync(join(dir, name), Buffer.from(f.data, "base64"));
      return { kind: f.kind, name };
    });
    // The real model sees only the name and move-in on file, so it cannot copy scores from the file instead of the forms.
    const onFile = { name: r.name, moveIn: r.moveIn, ...(MOCK && { risks: r.risks }) };
    const read = await ask("READDOCS", `ON FILE: ${JSON.stringify(onFile)}\nThe worker labelled the uploads: ${names.map((f) => f.kind).join(", ")}.`, files);
    const s = state(r.id);
    s.pendingForms = { date, files: names, read, ...checkForms(read, r, date) };
    save();
    return s.pendingForms;
  },
  "POST /api/forms/confirm": (r, b) => {
    const s = state(r.id), p = s.pendingForms;
    if (!p) bad("There are no uploaded forms waiting.");
    if (!b.discard) {
      if (p.blocked) bad("These forms are not for this resident, so they cannot be used.");
      const planDate = p.read.documents.find((d) => d.kind === "SD-9")?.date || p.date;
      s.baseline ??= r.risks;
      (s.assessments ??= []).push({
        date: p.date, files: p.files, problems: p.problems.length, goals: p.read.goals,
        risks: p.read.risks.filter((k) => Number.isInteger(k.score) && k.score >= 1 && k.score <= 10)
          .map((k) => ({ name: k.name, score: k.score, plan: k.plan.trim() ? planDate : null, planText: k.plan.trim() })),
      });
      applyForms(r);
    }
    s.pendingForms = null;
    save();
    return { ok: true };
  },
  // Start of a session: the server stamps the day and time. Starting again keeps the first stamp.
  "POST /api/start": (r, b) => {
    const s = state(r.id);
    s.session ??= { date: todayIso(), startedAt: new Date().toISOString(), worker: String(b.worker || r.worker).trim() };
    save();
    return s.session;
  },
  // After 48 hours the normal note is closed: the session is recorded as a LATE ENTRY, dated today, with the reason.
  "POST /api/late-session": (r, b) => {
    const s = state(r.id), text = String(b.text || "").trim(), reason = String(b.reason || "").trim(), author = String(b.author || "").trim();
    if (!s.session) bad("There is no session waiting for a note.");
    if (canWriteNote(s.session.startedAt)) bad("This session is still inside 48 hours: write the normal note.");
    if (!text || !reason || !author) bad("A late entry needs what happened, the reason it is late and your name.");
    const today = todayIso();
    s.notes.push({ date: s.session.date, created: today, createdAt: new Date().toISOString(), ...signed(author, s.session), worker: author, contact: "In person", title: "Late entry",
      lateEntry: true, lateReason: reason, followUps: [],
      text: `LATE ENTRY – written ${today} by ${author}. Relates to the session on ${s.session.date}. ${text} Reason it is late: ${reason}.` });
    s.session = s.draft = s.prep = null;
    save();
    return { ok: true };
  },
  // Welfare call: three answers, one short personal line from the AI, never a sentence copied from an earlier note.
  "POST /api/welfare/draft": async (r, b) => {
    const w = welfareInput(b), notes = allNotes(r);
    const input = `${context(r)}\n\nWELFARE CALL ANSWERS: how ${r.name.split(" ")[0]} is: ${w.how}. Anything new: ${w.news ? w.newsLine : "no"}. Next session confirmed: ${w.next}.`;
    let { line } = await ask("WELFARE", input);
    let repeated = repeatedSentence(line, notes);
    if (repeated) ({ line } = await ask("WELFARE", `${input}\nDO NOT REPEAT THIS SENTENCE FROM AN EARLIER NOTE, use different words: "${repeated}"`));
    repeated = repeatedSentence(line, notes);
    return { line, repeated };
  },
  "POST /api/welfare": (r, b) => {
    const w = welfareInput(b), line = String(b.line || "").trim().slice(0, 400), by = String(b.signedBy || "").trim();
    if (!line) bad("Add the line for the note.");
    if (!by) bad("Add your name to sign.");
    const repeated = repeatedSentence(line, allNotes(r));
    if (repeated) bad(`This sentence is already in an earlier note: "${repeated}" Write what was different this time.`);
    const today = todayIso();
    state(r.id).notes.push({ date: today, created: today, createdAt: new Date().toISOString(), ...signed(by), worker: by, contact: "Phone call", title: "Welfare call", aiAssisted: true,
      welfare: w, followUps: [], nextSteps: [{ text: "Next session", due: w.next, who: by }],
      text: `Welfare call. ${line} Next step: next session ${w.next}, ${by}.` });
    save();
    analyseNote(r, `${r.id}-a${state(r.id).notes.length - 1}`);
    return { ok: true };
  },
  "POST /api/plan": async (r, b) => {
    const weeks = [4, 8, 12].includes(b.weeks) ? b.weeks : 12;
    state(r.id).roadmap = { ...(await ask("PLAN", `${context(r)}\n\nBuild a ${weeks}-week roadmap.`)), start: todayIso() };
    save();
    return state(r.id).roadmap;
  },
  "POST /api/prepare": async (r, b) => {
    const s = state(r.id);
    s.prep = await ask("PREPARE", `${context(r)}\n\nOPEN NEXT STEPS (start the session from these): ${JSON.stringify(b.open ?? [])}\nWorker for this session: ${b.worker || r.worker}${b.worker && b.worker !== r.worker ? " (cover)" : ""}.`);
    save();
    return s.prep;
  },
  "POST /api/write": async (r, b) => {
    const s = state(r.id), sess = openSession(s), words = String(b.words || "").trim();
    // The worker can say the session was today or yesterday; never in the future, never past the 48-hour rule.
    const when = sessionDateProblem(b.date || sess.date, /^\d{2}:\d{2}$/.test(b.start ?? "") ? b.start : "");
    if (when === "future") bad("A session date can't be in the future.");
    if (when === "late") bad(LATE);
    sess.date = b.date || sess.date;
    if (!words) bad("Add what the resident said, in their words.");
    if ((b.followUps || []).some((f) => f.status === "dropped" && !String(f.reason || "").trim())) bad("Give the reason for each action you drop.");
    const answers = (b.answers || []).map((a, i) => `Q${i + 1}: ${a.q}\nRESIDENT ANSWER (as typed): ${a.a}`).join("\n");
    const input = `${context(r)}\n\nSESSION: ${b.duration || "[NOT GIVEN]"}, ${b.how || "in person"}. Worker: ${b.worker || r.worker}.\n${answers}\nWORKER SUMMARY:\n${String(b.summary || "").replace(/\s*\n\s*/g, " ")}\nSESSION DATE: ${sess.date}\nNEXT PLANNED SESSION: ${nextSessionDate(allNotes(r).filter((n) => n.contact !== "Missed").map((n) => n.date), sess.date)}\nRISKS WORKED ON (SD-9): ${(b.risks || []).map((n) => `${n} (SD-9 score ${r.risks.find((k) => k.name === n)?.score ?? "[NOT GIVEN]"})`).join("; ") || "[NOT GIVEN]"}\nSUPPORT PLAN GOALS WORKED ON: ${(b.goals || []).join("; ") || "[NOT GIVEN]"}\nRESIDENT'S OWN WORDS (quote exactly): "${words}"\nFOLLOW-UP FROM LAST TIME: ${(b.followUps || []).map((f) => `${f.text}: ${f.status}${f.cameOf ? `, ${f.cameOf}` : ""}${f.reason ? ` (dropped: ${f.reason})` : ""}`).join("; ") || "none"}\nPROOF SAVED: ${[b.proof, ...(b.proofNames || [])].filter(Boolean).join("; ") || "none"}${b.outcome ? `\nWHAT CAME OUT OF IT (worker): ${String(b.outcome).replace(/\s*\n\s*/g, " ")}` : ""}${(b.actions || []).length ? `\nACTIONS: ${b.actions.map((a) => `${a.text} (${a.status})`).join("; ")}` : ""}${(b.nextSteps || []).length ? `\nAGREED NEXT STEPS: ${b.nextSteps.map((x) => `${x.text}${x.due ? ` by ${x.due}` : ""}${x.who ? `, ${x.who}` : ""}`).join("; ")}` : ""}`;
    const note = await ask("WRITE", input);
    // The outcome always has its own place: "What came out of it" and "What changed" (their words, exactly) in the note, CRM summary and RMS text.
    const quoteLine = `${r.name.split(" ")[0]} said: "${words}"`, cameOut = String(b.outcome || "").trim() || "[NOT GIVEN]";
    if (!note.sections.some((x) => /^what came out of it/i.test(x.heading))) note.sections.push({ heading: "What came out of it", text: cameOut, source: "worker" });
    const changed = note.sections.find((x) => /^what changed/i.test(x.heading));
    if (!changed) note.sections.push({ heading: "What changed", text: quoteLine, source: "resident" });
    else if (!changed.text.includes(words)) changed.text = `${changed.text} ${quoteLine}`.trim();
    const withOutcome = (t) => `${t}${/what came out of it/i.test(t) ? "" : `\n\nWhat came out of it: ${cameOut}`}${/what changed/i.test(t) ? "" : `\n\nWhat changed: ${quoteLine}`}`;
    note.crmSummary = withOutcome(note.crmSummary);
    note.rmsDetails = withOutcome(note.rmsDetails);
    // Suggested next steps: only from this session's own words; dates the session did not give become "suggested date — confirm".
    const said = [b.summary, b.outcome, words, b.linked, ...(b.answers || []).map((a) => a.a), ...(b.actions || []).map((a) => a.text)].filter(Boolean).join("\n");
    const draft = { note, input: b, suggested: checkSuggestions(note.suggestedSteps, { sources: said, nextSession: nextSessionDate(allNotes(r).filter((n) => n.contact !== "Missed").map((n) => n.date), sess.date) }) };
    [draft.audit] = await Promise.all([ask("AUDIT", `${context(r)}\n\nDRAFT NOTE TO AUDIT:\n${JSON.stringify(note)}\nPROOF SAVED: ${[b.proof, ...(b.proofNames || [])].filter(Boolean).join("; ") || "none"}`), judge(r, draft)]);
    const audit = draft.audit;
    // Code check on the long RMS version: nothing the session and file do not contain. Any problem makes the draft RED.
    const problems = rmsProblems(note.rmsDetails, { answers: [words, ...(b.answers || []).map((a) => a.a)], sources: `${input}\n${todayIso()}`,
      earlier: allNotes(r).map((n) => ({ text: n.rms?.details ?? n.text })) });
    // How much the worker wrote, and how much after Elaborate, so an auditor can see both.
    audit.wordCounts = wordCounts(b, note);
    if (problems.length) { audit.rag = "RED"; audit.fixBeforeApproval.push(...problems.map((p) => `Long RMS note: ${p}. Shape the note again.`)); }
    s.draft = draft;
    save();
    return s.draft;
  },
  // Elaborate one part of the session: short notes into full sentences. Checked in code; nothing replaces the worker's text until they accept.
  "POST /api/elaborate": async (r, b) => {
    const text = String(b.text ?? "").trim().slice(0, 3000), kind = ["answer", "did", "outcome"].includes(b.kind) ? b.kind : "answer";
    if (!text) bad("Type a few words first.");
    const min = kind === "did" ? SESSION_RULES.minWordsDid : 0;
    const ai = await ask("ELABORATE", `RESIDENT: ${r.name}\nKIND: ${kind}\nLABEL: ${String(b.label ?? "").slice(0, 300)}\n${min ? `MINIMUM WORDS: ${min} (typed so far: ${wordCount(text)}). Never pad to reach it: ask for the missing facts instead.\n` : ""}NOTES:\n${text}`);
    const check = checkElaborate(text, ai.text, allNotes(r).map((n) => n.text));
    return { before: text, after: check.ok ? ai.text : "", ok: check.ok, reason: check.reason ?? "", questions: ai.questions.slice(0, 2) };
  },
  // The worker accepts (with any edits) or removes each AI-suggested next step. Nothing is saved to the note until signing.
  "POST /api/suggested": (r, b) => {
    const s = state(r.id), x = s.draft?.suggested?.[b.i];
    if (!x) bad("No such suggestion.");
    if (b.action === "remove") x.status = "removed";
    else {
      const step = { text: String(b.text ?? "").trim().slice(0, 300), due: isDate(b.due) ? b.due : "", who: String(b.who ?? "").trim().slice(0, 100) };
      const problem = nextStepProblem([step]);
      if (problem) bad(problem);
      Object.assign(x, step, { status: "accepted", dateSuggested: x.dateSuggested && step.due === x.due && !b.dateConfirmed });
    }
    save();
    return s.draft;
  },
  "POST /api/approve": (r, b) => {
    const s = state(r.id);
    if (!s.draft) throw Object.assign(new Error("No draft to approve."), { status: 400 });
    if (s.draft.audit.rag === "RED") throw Object.assign(new Error("A RED note cannot be approved. Fix the listed items first."), { status: 400 });
    if (!b.signedBy) throw Object.assign(new Error("Sign the note before approving."), { status: 400 });
    const sess = openSession(s), i = s.draft.input, str = (x) => String(x ?? "").trim().slice(0, 300);
    const nextSteps = agreedSteps({ ...s.draft, input: { nextSteps: Array.isArray(i.nextSteps) ? i.nextSteps : [] } }).map((x) => ({ text: str(x.text), due: isDate(x.due) ? x.due : "", who: str(x.who) }));
    const problem = signProblem(s.draft) || nextStepProblem(nextSteps);
    if (problem) bad(problem);
    const text = s.draft.note.sections.map((x) => `${x.heading}: ${x.text}`).join(" ") + ` Next step: ${nextSteps.map((x) => `${x.text}, by ${x.due}, ${x.who}`).join("; ")}.`;
    const today = todayIso(), files = Array.isArray(i.proofFiles) ? i.proofFiles : [];
    const noteId = `${r.id}-a${s.notes.length}`;
    for (const p of s.proofs ?? []) if (!p.noteId && files.includes(p.file)) p.noteId = noteId; // link proof taken during the session
    s.notes.push({
      date: sess.date, created: today, createdAt: new Date().toISOString(), ...signed(b.signedBy, sess), worker: b.signedBy, contact: i.how || "In person", proof: i.proof || "", text, rag: s.draft.audit.rag, score: s.draft.audit.total, aiAssisted: true,
      title: str(i.title) || str(i.outcome).slice(0, 70), start: str(i.start), end: str(i.end), location: str(i.location), interpreter: str(i.interpreter), goal: str(i.goal),
      outcomeStatus: i.outcomeStatus === "In progress" ? "In progress" : "Outcome achieved", outcomeText: str(i.outcome),
      actions: (Array.isArray(i.actions) ? i.actions : []).filter((a) => str(a.text)).map((a) => ({ text: str(a.text), status: ["done", "pending", "failed"].includes(a.status) ? a.status : "done", who: str(a.who) || b.signedBy, when: today })),
      nextSteps, words: str(i.words), risks: (Array.isArray(i.risks) ? i.risks : []).map(str).filter(Boolean), goals: (Array.isArray(i.goals) ? i.goals : []).map(str).filter(Boolean),
      followUps: (Array.isArray(i.followUps) ? i.followUps : []).map((f) => ({ text: str(f.text), from: str(f.from), status: ["done", "partly", "no", "open", "dropped"].includes(f.status) ? f.status : "open", cameOf: str(f.cameOf), reason: f.status === "dropped" ? str(f.reason) : "" })),
      rms: rmsFields(i, sess, nextSteps, s.draft.note.rmsDetails),
      // What the worker typed before Elaborate, so an auditor can compare. Label → original text.
      wordCounts: wordCounts(i, s.draft.note),
      typed: Object.fromEntries(Object.entries(i.typed && typeof i.typed === "object" ? i.typed : {}).slice(0, 20).map(([k, v]) => [str(k), String(v ?? "").slice(0, 3000)])),
      linked: str(i.linked) ? str(i.linked).split("\n").map((x) => x.trim()).filter(Boolean) : [],
    });
    const crmSummary = s.draft.note.crmSummary;
    s.draft = s.prep = s.session = null;
    save();
    analyseNote(r, noteId, i.proofNames);
    return { ok: true, crmSummary, noteId, rms: s.notes.at(-1).rms };
  },
  // Whole-file audit: rule checks (facts), then a redacted AI review. If the AI fails, the rules still give a report.
  "POST /api/audit": async (r, b) => {
    const date = (x) => (/^\d{4}-\d{2}-\d{2}$/.test(x ?? "") ? x : "");
    const opts = { today: todayIso(), requestedBy: String(b.requestedBy ?? "").trim().slice(0, 100), requestDate: date(b.requestDate), claimFrom: date(b.claimFrom) || r.moveIn, claimTo: date(b.claimTo) || todayIso(), due: date(b.due) || r.deadline };
    if (opts.requestDate > opts.today) bad("The request date cannot be in the future.");
    if (opts.claimFrom > opts.claimTo) bad("The claim period starts after it ends.");
    const s = state(r.id), notes = allNotes(r), others = residents.filter((x) => x !== r);
    const full = { ...r, proofs: allProofs(r), assessments: s.assessments, baseline: s.baseline };
    const checks = checkFile(full, notes, others.map((x) => ({ name: x.name, notes: allNotes(x) })), opts);
    const { text, leftOut } = auditPrompt(full, notes, checks, opts);
    const red = redactor(r.name, others.map((x) => x.name));
    let ai = null, aiError = "";
    try {
      const raw = await ask("FILEAUDIT", red.redact(text));
      ai = { ...red.restore(raw), profile: red.restore(raw.profile, red.initials), findings: raw.findings.slice(0, 12).map(red.restore) };
    } catch (e) { console.error(e); aiError = e.message || "The AI review failed."; }
    const { scores, total } = finalScores(ai?.scores, checks.findings);
    const autoRed = [...checks.autoRed, ...(ai?.autoRed ? [ai.autoRed] : [])];
    const audit = {
      version: 2, ...checks, ai, aiError, leftOut, scores, total, autoRed, rag: ragFor(total, autoRed),
      requestedBy: opts.requestedBy, due: opts.due, worker: r.worker, moveIn: r.moveIn, deadline: r.deadline,
      summary: ai?.headline ?? `Rule checks only (the AI review could not run): ${checks.findings.length} findings, rating ${checks.rating}.`, actions: ai?.actions ?? [],
    };
    s.audit = audit;
    save();
    return audit;
  },
  // Support log CSV: analysed in memory with the audit rules. Never saved and never sent to the AI.
  "POST /api/supportlog": (r, b) => {
    try { return analyseLog(String(b.csv ?? ""), r, residents.filter((x) => x !== r).map((x) => ({ name: x.name, notes: allNotes(x) }))); }
    catch (e) { bad(e.message); }
  },
  "GET /api/dashboard": () => {
    const rows = residents.map((r) => ({ r, s: state(r.id) }));
    const notes = rows.flatMap(({ r }) => allNotes(r).map((n) => ({ ...n, resident: r.name, id: r.id }))).sort((a, b) => a.date.localeCompare(b.date));
    const count = (rag) => notes.filter((n) => n.rag === rag).length;
    return {
      residents: residents.length,
      notes: notes.length,
      rag: { GREEN: count("GREEN"), AMBER: count("AMBER"), RED: count("RED") },
      noRoadmap: rows.filter(({ s }) => !s.roadmap).map(({ r }) => r.name),
      people: rows.map(({ r, s }) => ({ id: r.id, name: r.name, property: r.property, worker: r.worker, weeksIn: weeksIn(r), notes: allNotes(r).length, lastNote: allNotes(r).at(-1)?.date ?? null, roadmap: !!s.roadmap, audit: s.audit ? { rag: s.audit.rag, total: s.audit.total } : null })),
      recent: notes.slice(-10).reverse(),
    };
  },
};

const { judge } = aiRoutes({ routes, residents, store, state, save, allNotes, allProofs, context, bad, ask, todayIso });

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" };

createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const send = (code, body, type = "application/json") => { res.writeHead(code, { "content-type": type }); res.end(type === "application/json" ? JSON.stringify(body) : body); };
  try {
    if (url.pathname === "/api/proof-file") {
      const r = residents.find((x) => x.id === url.searchParams.get("id"));
      const p = r && (state(r.id).proofs ?? []).find((x) => x.file === url.searchParams.get("file"));
      if (!p) return send(404, "Not found", "text/plain");
      return send(200, readFileSync(join(PROOF_DIR(r.id), p.file)), p.type);
    }
    if (url.pathname === "/api/form-file") {
      const r = residents.find((x) => x.id === url.searchParams.get("id"));
      const f = r && formFiles(r).find((x) => x.file === url.searchParams.get("file")); // only names on record, so no path tricks
      if (!f || !existsSync(join(ROOT, "data/uploads", r.id, f.file))) return send(404, "Not found", "text/plain");
      return send(200, readFileSync(join(ROOT, "data/uploads", r.id, f.file)), f.type);
    }
    if (url.pathname.startsWith("/api/")) {
      const handler = routes[`${req.method} ${url.pathname}`];
      if (!handler) return send(404, { error: "Not found" });
      let body = {};
      if (req.method === "POST") {
        let raw = "";
        for await (const chunk of req) { raw += chunk; if (raw.length > (url.pathname === "/api/forms" ? 42e6 : url.pathname === "/api/proofs" ? 14e6 : url.pathname === "/api/supportlog" ? 6e6 : 1e6)) return send(413, { error: "Too large" }); }
        body = raw ? JSON.parse(raw) : {};
      }
      const resident = residents.find((r) => r.id === body.id);
      if (req.method === "POST" && !resident && url.pathname !== "/api/residents" && !NO_RESIDENT.has(url.pathname)) return send(404, { error: "Unknown resident" });
      return send(200, await handler(resident, body));
    }
    const file = normalize(join(ROOT, "public", url.pathname === "/" ? "index.html" : url.pathname));
    if (!file.startsWith(join(ROOT, "public")) || !existsSync(file)) return send(404, "Not found", "text/plain");
    send(200, readFileSync(file), TYPES[extname(file)] || "application/octet-stream");
  } catch (e) {
    console.error(e);
    send(e.status || 500, { error: e.status ? e.message : "Something went wrong. " + (e.message || "") });
  }
}).listen(process.env.PORT || 3000, () => console.log(`Support Assistant on http://localhost:${process.env.PORT || 3000}${MOCK ? " (mock AI)" : ""}`));
