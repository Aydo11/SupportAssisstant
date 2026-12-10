// Minimal API + static server. Fictional data only: see README.
import { createServer } from "node:http";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { ask, MOCK } from "./ai.js";
import { checkFile, ragFor } from "./audit.js";
import { newResident } from "./residents.js";
import { checkForms } from "./assessment.js";

const ROOT = fileURLToPath(new URL(".", import.meta.url));
const STORE = join(ROOT, "data/store.json");
const ADDED = join(ROOT, "data/added-residents.json"); // residents added in the app; kept out of git
const added = existsSync(ADDED) ? JSON.parse(readFileSync(ADDED, "utf8")) : [];
const residents = [...JSON.parse(readFileSync(join(ROOT, "data/residents.json"), "utf8")), ...added];
// shortcut: JSON file store, single process; swap for a real database before any real data.
const store = existsSync(STORE) ? JSON.parse(readFileSync(STORE, "utf8")) : {};
const save = () => writeFileSync(STORE, JSON.stringify(store, null, 2));
const state = (id) => (store[id] ??= { roadmap: null, prep: null, draft: null, notes: [] });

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

const allNotes = (r) => [...r.notes, ...state(r.id).notes];
const weeksIn = (r) => Math.max(1, Math.ceil((Date.now() - Date.parse(r.moveIn)) / 6048e5));
const context = (r) => {
  const s = state(r.id);
  const notes = allNotes(r).slice(-3).map((n) => `${n.date} (${n.worker}): ${n.text}`).join("\n");
  return `RESIDENT: ${r.name}, ${r.age}. ${r.room}. Moved in ${r.moveIn} (week ${weeksIn(r)}). Usual worker: ${r.worker}.
PREFERENCES: ${r.preferences}
NEEDS ASSESSMENT: ${r.documents.needs}
RISK ASSESSMENT: ${r.documents.risk}
SUPPORT PLAN: ${r.documents.plan}
ROADMAP: ${s.roadmap ? JSON.stringify(s.roadmap.weeks) : "none yet"}
LAST NOTES:\n${notes || "none"}`;
};

const routes = {
  "GET /api/residents": () => residents.map((r) => ({ ...r, weeksIn: weeksIn(r), ...state(r.id), notes: allNotes(r) })),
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
  "POST /api/plan": async (r, b) => {
    const weeks = [4, 8, 12].includes(b.weeks) ? b.weeks : 12;
    state(r.id).roadmap = { ...(await ask("PLAN", `${context(r)}\n\nBuild a ${weeks}-week roadmap.`)), start: todayIso() };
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
    const input = `${context(r)}\n\nSESSION: ${b.duration || "[NOT GIVEN]"}, ${b.how || "in person"}. Worker: ${b.worker || r.worker}.\n${answers}\nWORKER SUMMARY:\n${b.summary || ""}\nPROOF SAVED: ${b.proof || "none"}`;
    const note = await ask("WRITE", input);
    const audit = await ask("AUDIT", `${context(r)}\n\nDRAFT NOTE TO AUDIT:\n${JSON.stringify(note)}\nPROOF SAVED: ${b.proof || "none"}`);
    s.draft = { note, audit, input: b };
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
    s.notes.push({ date: today, created: today, worker: b.signedBy, contact: s.draft.input.how || "In person", proof: s.draft.input.proof || "", text, rag: s.draft.audit.rag, score: s.draft.audit.total, aiAssisted: true });
    const crmSummary = s.draft.note.crmSummary;
    s.draft = null;
    s.prep = null;
    save();
    return { ok: true, crmSummary };
  },
  "POST /api/audit": async (r) => {
    const notes = allNotes(r);
    const checks = checkFile(r, notes, residents.filter((x) => x !== r).map((x) => ({ name: x.name, notes: allNotes(x) })));
    const ai = await ask("FILEAUDIT", `${context(r)}
TENANCY: licence signed ${r.tenancy?.licenceSigned ?? "[NOT GIVEN]"}; referral ${r.tenancy?.referral ?? "[NOT GIVEN]"}. HB claim: ${JSON.stringify(r.hbClaim ?? null)}.
DEADLINE (BCC): ${r.deadline}
ALL NOTES:\n${notes.map((n) => `${n.date} (written ${n.created ?? n.date} by ${n.worker}${n.aiAssisted ? ", AI-assisted, signed by worker" : ""}): ${n.text}`).join("\n") || "none"}
PROOFS:\n${r.proofs.map((p) => `${p.date} ${p.name} (${p.risk || "no risk linked"})`).join("\n") || "none"}
CODE CHECKS:\n${JSON.stringify(checks)}`);
    for (const s of Object.values(ai.scores)) s.score = Math.max(0, Math.min(4, Math.round(s.score)));
    const total = Object.values(ai.scores).reduce((sum, s) => sum + s.score, 0);
    const audit = { ...checks, ...ai, total, rag: ragFor(total, checks.autoRed), worker: r.worker, moveIn: r.moveIn, deadline: r.deadline };
    state(r.id).audit = audit;
    save();
    return audit;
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

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" };

createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const send = (code, body, type = "application/json") => { res.writeHead(code, { "content-type": type }); res.end(type === "application/json" ? JSON.stringify(body) : body); };
  try {
    if (url.pathname.startsWith("/api/")) {
      const handler = routes[`${req.method} ${url.pathname}`];
      if (!handler) return send(404, { error: "Not found" });
      let body = {};
      if (req.method === "POST") {
        let raw = "";
        for await (const chunk of req) { raw += chunk; if (raw.length > (url.pathname === "/api/forms" ? 42e6 : 1e6)) return send(413, { error: "Too large" }); }
        body = raw ? JSON.parse(raw) : {};
      }
      const resident = residents.find((r) => r.id === body.id);
      if (req.method === "POST" && !resident && url.pathname !== "/api/residents") return send(404, { error: "Unknown resident" });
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
