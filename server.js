// Minimal API + static server. Fictional data only: see README.
import { createServer } from "node:http";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash, randomUUID } from "node:crypto";
import { ask, MOCK } from "./ai.js";
import { checkFile, ragFor, finalScores, auditPrompt } from "./audit.js";
import { redactor } from "./redact.js";
import { analyseLog } from "./supportlog.js";
import { newResident } from "./residents.js";
import { checkForms } from "./assessment.js";
import { closePlan } from "./public/stay.js";
import { FOLDERS, withEvents } from "./public/filemeta.js";
import { aiRoutes, NO_RESIDENT } from "./airoutes.js";
import { checkUpload, prefill, checkRead, checkSave, fileForms } from "./intake.js";
import { migrate, occupancy, checkRoom, propertyFrom, archive, unarchive, roomOf } from "./properties.js";

const ROOT = fileURLToPath(new URL(".", import.meta.url));
const STORE = join(ROOT, "data/store.json");
const ADDED = join(ROOT, "data/added-residents.json"); // residents added in the app; kept out of git
const added = existsSync(ADDED) ? JSON.parse(readFileSync(ADDED, "utf8")) : [];
const residents = [...JSON.parse(readFileSync(join(ROOT, "data/residents.json"), "utf8")), ...added];
// shortcut: JSON file store, single process; swap for a real database before any real data.
const store = existsSync(STORE) ? JSON.parse(readFileSync(STORE, "utf8")) : {};
const save = () => writeFileSync(STORE, JSON.stringify(store, null, 2));
const state = (id) => (store[id] ??= { roadmap: null, prep: null, draft: null, notes: [] });
// Properties live apart from residents (kept out of git). Residents link to one by id; the first start migrates their property names.
const PROPS = join(ROOT, "data/properties.json");
const db = existsSync(PROPS) ? JSON.parse(readFileSync(PROPS, "utf8")) : { properties: [], links: {} };
const saveProps = () => writeFileSync(PROPS, JSON.stringify(db, null, 2));
const propOf = (r) => db.properties.find((p) => p.id === r.propertyId);
const relink = (r) => { r.propertyId = db.links[r.id]; r.roomName = roomOf(r); const p = propOf(r); if (p) Object.assign(r, { property: p.name, room: `${r.roomName}, ${p.name}` }); };
if (migrate(db, residents)) saveProps();
residents.forEach(relink);
const isArchived = (r) => !!store[r.id]?.archived;
const current = () => residents.filter((r) => !isArchived(r));
// The stay of someone who moved out ends on their move-out date: audits and the evidence pack stop there.
const endDay = (r) => store[r.id]?.archived?.date ?? todayIso();
// Archived files are read-only. These routes only read, or are the audit, which still works for them.
const OPEN_WHEN_ARCHIVED = new Set(["/api/unarchive", "/api/audit", "/api/ask", "/api/supportlog"]);
// Demo residents can arrive with plan history in residents.json; it seeds their state once.
for (const r of residents) if ((r.roadmap || r.plans) && !store[r.id]) Object.assign(state(r.id), { roadmap: r.roadmap ?? null, plans: r.plans ?? [] });
// Adds a resident into a free room of a property. The room cap is checked on the server, whichever way the resident is added.
const createResident = (b) => {
  const p = db.properties.find((x) => x.id === b.propertyId);
  if (!p) bad("Pick a property.");
  checkRoom(p, String(b.room ?? ""), current());
  const r = newResident({ ...b, property: p.name }, residents.map((x) => x.id));
  db.links[r.id] = p.id;
  saveProps();
  relink(r);
  residents.push(r);
  added.push(r);
  writeFileSync(ADDED, JSON.stringify(added, null, 2));
  return r;
};
// shortcut: forms waiting between "read" and "save" are held in memory for an hour; a restart loses them and the worker uploads again.
const intakes = new Map();
// Starting a new plan keeps the old one as a closed chapter, never overwritten.
const archivePlan = (r) => {
  const s = state(r.id);
  if (!s.roadmap) return;
  (s.plans ??= []).push(closePlan({ ...r, notes: allNotes(r), proofs: allProofs(r) }, s.roadmap, todayIso()));
  Object.assign(s, { roadmap: null, prep: null });
};

const bad = (message) => { throw Object.assign(new Error(message), { status: 400 }); };
const todayIso = () => new Date().toISOString().slice(0, 10);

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
const weeksIn = (r) => Math.max(1, Math.ceil((Date.parse(endDay(r)) - Date.parse(r.moveIn)) / 6048e5));
const context = (r) => {
  const s = state(r.id);
  const notes = allNotes(r).slice(-3).map((n) => `${n.date} (${n.worker}${n.contact ? `, ${n.contact}` : ""}): ${n.text}${n.nextSteps?.length ? ` AGREED NEXT STEPS: ${n.nextSteps.map((x) => `${x.text}${x.due ? ` by ${x.due}` : ""}`).join("; ")}` : ""}`).join("\n");
  return `RESIDENT: ${r.name}, ${r.age}. ${r.room}. Moved in ${r.moveIn} (week ${weeksIn(r)}). Usual worker: ${r.worker}.
PREFERENCES: ${r.preferences}
NEEDS ASSESSMENT: ${r.documents.needs}
RISK ASSESSMENT: ${r.documents.risk}
SUPPORT PLAN: ${r.documents.plan}
ROADMAP: ${s.roadmap ? JSON.stringify(s.roadmap.weeks) : "none yet"}
LAST NOTES:\n${notes || "none"}`;
};

const routes = {
  "GET /api/residents": () => residents.map((r) => ({ ...r, weeksIn: weeksIn(r), ...state(r.id), notes: allNotes(r), proofs: allProofs(r), files: formFiles(r) })),
  // A visit that did not happen. Recorded by the worker, no AI.
  "POST /api/missed": (r, b) => {
    const date = String(b.date || ""), worker = String(b.worker || "").trim(), reason = String(b.reason || "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > todayIso()) bad("Give the date of the missed visit (not in the future).");
    if (!worker || !reason) bad("Add your name and what happened.");
    state(r.id).notes.push({ date, created: todayIso(), createdAt: new Date().toISOString(), worker, contact: "Missed", title: "Missed visit", text: `Missed visit: ${reason}` });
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
  "GET /api/properties": () => db.properties.map((p) => ({ ...p, ...occupancy(p, current()), archived: residents.filter((r) => r.propertyId === p.id && isArchived(r)).length })),
  // Add (no propertyId) or edit a property. Rooms can't drop below the number occupied.
  "POST /api/properties": (_, b) => {
    const old = b.propertyId ? db.properties.find((p) => p.id === b.propertyId) : null;
    if (b.propertyId && !old) bad("That property is not on file.");
    const p = propertyFrom(b, db.properties, current(), old);
    if (old) Object.assign(old, p); else db.properties.push(p);
    saveProps();
    residents.filter((r) => r.propertyId === p.id).forEach(relink);
    return { id: p.id };
  },
  "POST /api/archive": (r, b) => { archive(state(r.id), r, b, todayIso()); save(); return { ok: true }; },
  "POST /api/unarchive": (r, b) => { unarchive(state(r.id), r, propOf(r), current(), b); save(); return { ok: true }; },
  "POST /api/residents": (_, b) => ({ id: createResident(b).id }),
  // Add resident from the forms, step 2: the AI reads them and code checks them. The files wait here until the worker saves.
  "POST /api/intake/read": async (_, b) => {
    checkUpload(b.files);
    for (const [k, v] of intakes) if (Date.now() - v.at > 36e5) intakes.delete(k);
    const token = randomUUID(), files = b.files.map((f) => ({ kind: f.kind, name: String(f.name ?? "form").slice(-120), type: f.type, data: f.data }));
    const intake = { at: Date.now(), files, read: null, checks: null };
    intakes.set(token, intake);
    try {
      intake.read = await ask("READDOCS", `NEW RESIDENT: nothing on file yet. Take every detail from the forms.\nUploads: ${files.map((f) => `${f.kind} (${f.name})`).join(", ")}.`, files);
      intake.checks = checkRead(intake.read, todayIso());
      return { token, fields: prefill(intake.read), ...intake.checks, documents: intake.read.documents };
    } catch (e) {
      console.error(e);
      return { token, error: "The AI could not read the forms. Fill in the details by hand: your files are kept and will be filed when you save." };
    }
  },
  // Step 5: the worker has checked every field. Creates the resident (room cap applies), files the forms, records the move-in baseline.
  "POST /api/intake/save": (_, b) => {
    const intake = intakes.get(String(b.token ?? ""));
    checkSave(intake);
    const risks = Array.isArray(b.risks) ? b.risks : [], goals = (Array.isArray(b.goals) ? b.goals : []).map((g) => ({ text: String(g.text ?? "").trim().slice(0, 300), risk: String(g.risk ?? "").slice(0, 60) })).filter((g) => g.text);
    for (const k of risks) {
      if (!String(k.name ?? "").trim()) bad("Each risk needs a name.");
      if (!Number.isInteger(Number(k.score)) || k.score === "" || k.score < 1 || k.score > 10) bad(`${k.name}: give a score from 1 to 10.`);
    }
    const r = createResident({ ...b, risks: risks.map((k) => `${String(k.name).trim()}: ${Number(k.score)}`).join("\n"), plan: goals.map((g) => g.text).join(" ").slice(0, 1000) });
    const date = todayIso(), files = fileForms(join(ROOT, "data/uploads", r.id), intake.files, date);
    const planDate = intake.read?.documents.find((d) => d.kind === "SD-9")?.date || date, s = state(r.id);
    s.baseline = r.risks.map((k) => ({ ...k }));
    s.assessments = [{ date, files, problems: intake.checks?.problems.length ?? 0, goals,
      risks: risks.map((k) => ({ name: String(k.name).trim(), score: Number(k.score), plan: String(k.plan ?? "").trim() ? planDate : null, planText: String(k.plan ?? "").trim().slice(0, 300) })) }];
    applyForms(r);
    save();
    intakes.delete(String(b.token));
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
      if (p.files.some((f) => f.kind === "SD-9" || f.kind === "SD-11")) archivePlan(r); // new review forms start a new plan
    }
    s.pendingForms = null;
    save();
    return { ok: true };
  },
  "POST /api/plan": async (r, b) => {
    const weeks = [4, 8, 12].includes(b.weeks) ? b.weeks : 12;
    const plan = await ask("PLAN", `${context(r)}\n\nBuild a ${weeks}-week roadmap.`);
    archivePlan(r);
    state(r.id).roadmap = { ...plan, start: todayIso(), risks: r.risks.map(({ name, score }) => ({ name, score })) }; // risks at the start, for "this plan" progress
    save();
    return state(r.id).roadmap;
  },
  "POST /api/prepare": async (r, b) => {
    const s = state(r.id);
    s.prep = await ask("PREPARE", `${context(r)}\n\nWorker for this session: ${b.worker || r.worker}${b.worker && b.worker !== r.worker ? " (cover)" : ""}.`);
    save();
    return s.prep;
  },
  "POST /api/write": async (r, b) => {
    const s = state(r.id);
    const answers = (b.answers || []).map((a, i) => `Q${i + 1}: ${a.q}\nRESIDENT ANSWER (as typed): ${a.a}`).join("\n");
    const input = `${context(r)}\n\nSESSION: ${b.duration || "[NOT GIVEN]"}, ${b.how || "in person"}. Worker: ${b.worker || r.worker}.\n${answers}\nWORKER SUMMARY:\n${b.summary || ""}\nPROOF SAVED: ${b.proof || "none"}${b.outcome ? `\nWHAT CHANGED (worker): ${b.outcome}` : ""}${(b.actions || []).length ? `\nACTIONS: ${b.actions.map((a) => `${a.text} (${a.status})`).join("; ")}` : ""}${(b.nextSteps || []).length ? `\nAGREED NEXT STEPS: ${b.nextSteps.map((x) => `${x.text}${x.due ? ` by ${x.due}` : ""}`).join("; ")}` : ""}`;
    const note = await ask("WRITE", input);
    const draft = { note, input: b };
    [draft.audit] = await Promise.all([ask("AUDIT", `${context(r)}\n\nDRAFT NOTE TO AUDIT:\n${JSON.stringify(note)}\nPROOF SAVED: ${b.proof || "none"}`), judge(r, draft)]);
    s.draft = draft;
    save();
    return s.draft;
  },
  "POST /api/approve": (r, b) => {
    const s = state(r.id);
    if (!s.draft) throw Object.assign(new Error("No draft to approve."), { status: 400 });
    if (s.draft.audit.rag === "RED") throw Object.assign(new Error("A RED note cannot be approved. Fix the listed items first."), { status: 400 });
    if (!b.signedBy) throw Object.assign(new Error("Sign the note before approving."), { status: 400 });
    const text = s.draft.note.sections.map((x) => `${x.heading}: ${x.text}`).join(" ") + ` Next step: ${s.draft.note.nextStep}`;
    const today = new Date().toISOString().slice(0, 10);
    const i = s.draft.input, str = (x) => String(x ?? "").trim().slice(0, 300);
    s.notes.push({
      date: today, created: today, createdAt: new Date().toISOString(), worker: b.signedBy, contact: i.how || "In person", proof: i.proof || "", text, rag: s.draft.audit.rag, score: s.draft.audit.total, aiAssisted: true,
      title: str(i.title), start: str(i.start), end: str(i.end), location: str(i.location), interpreter: str(i.interpreter), goal: str(i.goal),
      outcomeStatus: i.outcomeStatus === "In progress" ? "In progress" : "Outcome achieved", outcomeText: str(i.outcome),
      actions: (Array.isArray(i.actions) ? i.actions : []).filter((a) => str(a.text)).map((a) => ({ text: str(a.text), status: ["done", "pending", "failed"].includes(a.status) ? a.status : "done", who: str(a.who) || b.signedBy, when: today })),
      nextSteps: (Array.isArray(i.nextSteps) ? i.nextSteps : []).filter((x) => str(x.text)).map((x) => ({ text: str(x.text), due: /^\d{4}-\d{2}-\d{2}$/.test(x.due) ? x.due : "" })),
      linked: str(i.linked) ? str(i.linked).split("\n").map((x) => x.trim()).filter(Boolean) : [],
    });
    const crmSummary = s.draft.note.crmSummary;
    s.draft = null;
    s.prep = null;
    save();
    return { ok: true, crmSummary };
  },
  // Whole-file audit: rule checks (facts), then a redacted AI review. If the AI fails, the rules still give a report.
  "POST /api/audit": async (r, b) => {
    const date = (x) => (/^\d{4}-\d{2}-\d{2}$/.test(x ?? "") ? x : "");
    const opts = { today: endDay(r), requestedBy: String(b.requestedBy ?? "").trim().slice(0, 100), requestDate: date(b.requestDate), claimFrom: date(b.claimFrom) || r.moveIn, claimTo: date(b.claimTo) || endDay(r), due: date(b.due) || r.deadline };
    if (opts.requestDate > todayIso()) bad("The request date cannot be in the future.");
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
    const rows = current().map((r) => ({ r, s: state(r.id) }));
    const notes = rows.flatMap(({ r }) => allNotes(r).map((n) => ({ ...n, resident: r.name, id: r.id }))).sort((a, b) => a.date.localeCompare(b.date));
    const count = (rag) => notes.filter((n) => n.rag === rag).length;
    return {
      residents: rows.length,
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
        for await (const chunk of req) { raw += chunk; if (raw.length > (url.pathname === "/api/forms" || url.pathname === "/api/intake/read" ? 42e6 : url.pathname === "/api/proofs" ? 14e6 : url.pathname === "/api/supportlog" ? 6e6 : 1e6)) return send(413, { error: "Too large" }); }
        body = raw ? JSON.parse(raw) : {};
      }
      const resident = residents.find((r) => r.id === body.id);
      if (req.method === "POST" && !resident && !["/api/residents", "/api/properties", "/api/intake/read", "/api/intake/save"].includes(url.pathname) && !NO_RESIDENT.has(url.pathname)) return send(404, { error: "Unknown resident" });
      if (req.method === "POST" && resident && isArchived(resident) && !OPEN_WHEN_ARCHIVED.has(url.pathname)) return send(409, { error: `${resident.name} moved out on ${new Date(store[resident.id].archived.date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}. Their file is read-only.` });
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
