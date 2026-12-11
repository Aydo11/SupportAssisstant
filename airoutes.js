// AI-first routes: flags, edit by prompting, search, ask about a resident, weekly digest, and the append-only AI activity log.
// Every AI reply is checked in code (public/aicore.js) before it is shown, and nothing is saved without the worker's OK.
import { shapeFor, agentLine } from "./access.js";
import { patternFlags, checkChange, cleanWho, forRole, keywordSearch, runFilter, digest, LOG_ROLES, FLAG_TYPES } from "./public/aicore.js";

// Routes that do not need a resident id in the body.
export const NO_RESIDENT = new Set(["/api/search", "/api/digest", "/api/ailog", "/api/ai/outcome"]);
const ACTIONS = ["flag", "edit", "search", "ask", "digest"];
const ALERT = ["Key worker", "Team manager", "Safeguarding lead"];
const norm = (s) => String(s ?? "").toLowerCase().replace(/\s+/g, " ").trim();
const newId = () => `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function aiRoutes({ routes, residents, store, state, save, allNotes, allProofs, context, bad, ask, todayIso }) {
  // Who is asking comes from the signed-in session (server.js passes it to every route).
  // Append-only: entries are only ever pushed, never edited or removed.
  const log = (who, action, what, outcome, residentId = "") => { (store._aiLog ??= []).push({ at: new Date().toISOString(), who: who.name, role: who.role, action, what: String(what).slice(0, 300), outcome, residentId }); save(); };
  const flagsOf = (r) => (state(r.id).flags ??= []);
  // Only the tenants this person may see (who.see, from access.js), shaped for their role. The RSL counts across everyone,
  // and forRole then turns every result into counts and initials, so no name or text reaches them.
  const data = (who) => residents.filter((r) => who.role === "rsl" || who.see(r))
    .map((r) => shapeFor(who, { ...r, notes: allNotes(r), proofs: allProofs(r), flags: flagsOf(r), assessments: state(r.id).assessments ?? [] }));
  const mustOpen = (r, who) => { if (!who.see?.(r)) throw Object.assign(new Error("You don't have access to this tenant's file. It is not in your caseload."), { status: 403 }); };

  // The draft as named sections the worker sees, so the AI can only change what is on screen.
  const sectionsOf = (d) => [...d.note.sections.map((s) => ({ heading: s.heading, text: s.text })), { heading: "Next step", text: d.note.nextStep }, { heading: "CRM summary", text: d.note.crmSummary }];
  const setSection = (d, heading, text) => {
    if (heading === "Next step") d.note.nextStep = text;
    else if (heading === "CRM summary") d.note.crmSummary = text;
    else d.note.sections.find((s) => s.heading === heading).text = text;
  };
  const draftText = (d) => sectionsOf(d).slice(0, -1).map((s) => `${s.heading}: ${s.text}`).join("\n");
  const sourcesOf = (r, d) => `${JSON.stringify(d.input)}\n${draftText(d)}\nUPLOADED FILES: ${allProofs(r).map((p) => p.name).join(", ")}`;
  const flagCtx = (r, hasProof) => ({ today: todayIso(), others: residents.filter((x) => x !== r).map((x) => x.name), risks: r.risks, hasProof,
    previous: residents.flatMap((x) => allNotes(x).map((n) => ({ date: n.date, text: n.text }))) });

  // Pattern flags on the draft are re-worked out whenever the draft changes; AI and manual flags are kept.
  const refreshPattern = (r, d) => {
    const list = flagsOf(r), at = new Date().toISOString(), seen = new Set();
    state(r.id).flags = list.filter((f) => !(f.noteId === "draft" && f.source === "pattern" && f.status === "open"));
    // A pattern flag the worker resolved stays resolved: it is not made again on the next change.
    const done = new Set(list.filter((f) => f.noteId === "draft" && f.source === "pattern" && f.status === "resolved").map((f) => `${f.rule}|${f.text}|${f.reason}`)), fresh = (f) => !done.has(`${f.rule}|${f.match ?? ""}|${f.reason}`);
    const hasProof = !!d.input.proof || allProofs(r).some((p) => p.date === todayIso());
    for (const s of sectionsOf(d).slice(0, -1)) {
      // The heading tells the date check that a next step is meant to be in the future.
      for (const f of patternFlags(s.heading === "Next step" ? `Next step: ${s.text}` : s.text, flagCtx(r, hasProof))) {
        if (seen.has(f.rule + f.match) || !fresh(f)) continue;
        seen.add(f.rule + f.match);
        state(r.id).flags.push({ id: newId(), noteId: "draft", source: "pattern", type: f.type, rule: f.rule, text: f.match, ...(f.use ? { use: f.use } : {}), reason: f.reason, by: "Pattern check", at, status: "open", alert: f.type === "safeguarding" ? "Team manager" : "" });
      }
    }
    for (const f of patternFlags(draftText(d), { ...flagCtx(r, hasProof), whole: true }).filter((f) => f.start === -1 && fresh({ ...f, match: "" })))
      state(r.id).flags.push({ id: newId(), noteId: "draft", source: "pattern", type: f.type, rule: f.rule, text: "", reason: f.reason, by: "Pattern check", at, status: "open", alert: "" });
    // An AI flag whose words were edited away is resolved, with who and when.
    for (const f of flagsOf(r)) if (f.noteId === "draft" && f.source === "ai" && f.status === "open" && f.text && !norm(draftText(d)).includes(norm(f.text))) Object.assign(f, { status: "resolved", resolvedBy: "Edit accepted", resolvedAt: at });
  };

  // Called from /api/write next to the note audit: pattern flags in code, then Claude's judgement flags anchored to real text.
  const judge = async (r, d) => {
    const who = cleanWho({ role: "worker", name: d.input.worker || r.worker });
    state(r.id).flags = flagsOf(r).filter((f) => !(f.noteId === "draft" && f.source !== "manual"));
    refreshPattern(r, d);
    const code = flagsOf(r).filter((f) => f.noteId === "draft").map((f) => `${f.type}: ${f.reason}`);
    const { flags } = await ask("FLAGS", `${context(r)}\n\nCODE FLAGS:\n${code.join("\n") || "none"}\nDRAFT NOTE:\n${draftText(d)}`);
    const text = norm(draftText(d)), at = new Date().toISOString();
    const kept = flags.filter((f) => FLAG_TYPES[f.type] && (!f.quote || text.includes(norm(f.quote))));
    for (const f of kept) flagsOf(r).push({ id: newId(), noteId: "draft", source: "ai", type: f.type, text: f.quote, reason: f.reason, by: "AI (judgement)", at, status: "open", alert: f.type === "safeguarding" ? "Team manager" : "" });
    log(who, "flag", "Judgement flags on the draft note", `${kept.length} flags shown${flags.length > kept.length ? `, ${flags.length - kept.length} dropped (quote not in note)` : ""}`, r.id);
  };

  // Signing moves the draft's flags onto the new note.
  const approve = routes["POST /api/approve"];
  routes["POST /api/approve"] = (r, b) => {
    const n = state(r.id).notes.length, out = approve(r, b);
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
      Object.assign(f, { status: "resolved", resolvedBy: who.name, resolvedAt: new Date().toISOString(), note: String(b.note ?? "").slice(0, 300) });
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
        return { ...c, ...(sec ? checkChange({ sectionText: sec.text, before: c.before, after: c.after }, sources) : { ok: false, reason: "That section is not in the note." }) };
      });
      log(who, "edit", `${note ? "Late entry on signed note" : "Draft note"}: ${instruction}`, `${changes.filter((c) => c.ok).length} proposed, ${changes.filter((c) => !c.ok).length} blocked by checks`, r.id);
      return { locked: !!note, changes, cannotDo: ai.cannotDo };
    },
    // The worker's decision on each proposed change. Only accepted changes are applied, each re-checked.
    "POST /api/edit/apply": (r, b, _url, who) => {
      const d = state(r.id).draft;
      mustOpen(r, who);
      if (!d) bad("There is no draft note to change.");
      const accepted = Array.isArray(b.accepted) ? b.accepted : [], sources = sourcesOf(r, d);
      for (const c of accepted) {
        const sec = sectionsOf(d).find((s) => s.heading === c.section);
        const ok = sec && checkChange({ sectionText: sec.text, before: c.before, after: c.after }, sources);
        if (!ok?.ok) bad(ok?.reason ?? "That section is not in the note.");
        setSection(d, c.section, c.before ? sec.text.replace(c.before, c.after) : `${sec.text} ${c.after}`);
        // The same words in the CRM summary and RMS text change too, so the copies never keep the old wording.
        if (c.before) for (const k of ["crmSummary", "rmsDetails"]) if (typeof d.note?.[k] === "string") d.note[k] = d.note[k].split(c.before).join(c.after);
      }
      refreshPattern(r, d);
      log(who, "edit", `Draft note: ${String(b.instruction ?? "").slice(0, 200)}`, `${accepted.length} accepted, ${Number(b.rejected) || 0} rejected`, r.id);
      return d;
    },
    // Outcomes the browser reports (a late entry accepted or rejected, an answer dismissed).
    "POST /api/ai/outcome": (_, b, _url, who) => {
      if (!ACTIONS.includes(b.action) || !["accepted", "rejected"].includes(b.outcome)) bad("Unknown AI action or outcome.");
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
      const ai = await ask("ASK", `${context(r)}\nPROOFS: ${allProofs(r).map((p) => `${p.date} ${p.name}`).join("; ") || "none"}\n\nQUESTION: ${question}\nNOTES:\n${file}`);
      // A source counts only if its quote really is in that note.
      const sources = ai.sources.filter((s) => notes.some((n) => n.id === s.noteId && norm(`${n.text} ${n.lateEntries.map((l) => l.text).join(" ")}`).includes(norm(s.quote))));
      const known = ai.known && sources.length > 0;
      log(who, "ask", `${r.name}: ${question}`, known ? `answered with ${sources.length} sources` : "said it does not know", r.id);
      return { known, answer: known ? ai.answer : ai.known ? "I could not back this up with a note on file, so I won't guess. Check the notes or ask the key worker." : ai.answer, sources };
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
