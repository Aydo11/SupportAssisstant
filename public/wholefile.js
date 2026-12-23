// "Download whole file": a resident's whole profile as sections, for one PDF and one spreadsheet.
// Pure: built from the record the browser already has; nothing is changed. Shared by the browser and the tests.
// anon (the RSL role): initials only, and no free-text quotes or "their words".
import { sessions, openItems, goalsOf } from "./timeline.js";
import { summary, sheetRows, SHEET_COLUMNS, riskRows, RISK_COLUMNS, nameFor, clean, uk, toCsv } from "./exportlog.js";
import { reviewQuarters } from "./review.js";
import { stopsFor } from "./journey.js";
import { actionState } from "./todo.js";
import { folderName, noStaffFiles, STAFF_LABEL } from "./filemeta.js";
import { WANTS } from "./requests.js";
import { progressRows, PROGRESS_COLUMNS } from "./outcomes.js";
import { materialExportRows, MATERIAL_COLUMNS } from "./materialstore.js";

export const SECTIONS = [["profile", "Profile"], ["risks", "Risks and risk plans"], ["plan", "Support plan and journey"], ["sessions", "Sessions"], ["welfare", "Welfare checks"],
  ["reviews", "Quarterly reviews"], ["actions", "Actions and next steps"], ["progress", "Progress and growth tree"], ["audits", "Audits"], ["files", "Files and proofs"], ["materials", "Materials"], ["requests", "Record requests"]];
// Materials and record requests only when there are some; every other section always.
export const sectionsFor = (r) => SECTIONS.filter(([k]) => (k !== "requests" || r.requests?.length) && (k !== "materials" || r.materials?.length || r.sheets?.length));

const isWelfare = (s) => !!s.welfare || s.supportType === "Welfare Check";
const STOP = { done: "Done, proof on file", talk: "Done, talk only (no proof)", tried: "Visited, focus not finished", current: "This week", overdue: "Missed: catch up", upcoming: "Coming up" };
const ACT = { open: "Open", done: "Done", "signed off": "Signed off", dropped: "Dropped" };
const at = (iso) => (iso ? uk(iso.slice(0, 10)) : "");

// Each section: { key, title, columns, rows } and, for sessions, notes: the full text of each one for the PDF.
const BUILD = {
  profile: (r, a, today) => {
    const next = reviewQuarters(r, today).find((q) => q.due >= today && !q.review);
    return { columns: ["Detail", "Value"], rows: [["Name", nameFor(r, a)], ["Room", r.room ?? ""], ["Property", r.property ?? ""], ["Provider", r.provider || "Not on file"],
      ["Form set", r.formSet || "Standard"], ["Moved in", uk(r.moveIn)], ["Key worker", r.worker ?? ""], ["Council deadline (BCC)", uk(r.deadline) || "Not set"],
      ["Next quarterly review", next ? uk(next.due) : "None due"], ["Archived", r.archived ? `Yes: moved out ${uk(r.archived.date)}${r.archived.note ? `. ${clean(r.archived.note, a)}` : ""}` : "No"]] };
  },
  risks: (r, a, today) => ({ columns: RISK_COLUMNS, rows: riskRows(r, today).map((row) => row.map((c, i) => (i === 3 ? clean(c, a) : c))) }),
  plan: (r, a, today) => ({ columns: ["Item", "Dates", "Focus", "Status", "Proof"], rows: [
    ...goalsOf(r).map((g, i) => [`Goal ${i + 1}`, "", clean(g, a), "", ""]),
    ...(r.roadmap ? stopsFor(r, today).map((w) => [`Week ${w.week}`, `${uk(w.from)} to ${uk(w.to)}`, clean(`${w.title}${w.outcome ? `: ${w.outcome}` : ""}`, a), STOP[w.state] ?? w.state,
      w.proofs.length ? w.proofs.join("; ") : w.proof ? `Planned: ${w.proof}` : ""]) : [])] }),
  sessions: (r, a) => {
    const list = sessions(r).filter((s) => !isWelfare(s)).sort((x, y) => x.date.localeCompare(y.date));
    return { columns: SHEET_COLUMNS, rows: sheetRows(r, list, a), notes: list.map((s) => `${s.lateEntry ? "LATE ENTRY. " : ""}${summary(r, s, a)}`) };
  },
  welfare: (r, a) => ({ columns: ["Date", "Worker", "Mode", "How they presented", "Safeguarding", "What is new", "Next session", "Note as signed"],
    rows: sessions(r).filter(isWelfare).sort((x, y) => x.date.localeCompare(y.date)).map((s) => {
      const w = s.welfare ?? {};
      return [uk(s.date), s.worker, s.mode, w.how ?? "", w.safeguarding === "concern" ? `Concern: ${clean(w.safeguardingNote, a)}` : w.safeguarding ? "No concerns" : "", clean(w.newsLine, a), uk(w.next), clean(s.text, a)];
    }) }),
  reviews: (r, a, today) => ({ columns: ["Quarter", "Dates", "Due", "Status", "Signed by", "Manager sign-off", "Risk scores", "Goals", "Their words", "Focus next quarter", "Late entries"],
    rows: reviewQuarters(r, today).map((q) => {
      const v = q.review;
      return [`Q${q.q}${v?.code ? ` (${v.code})` : ""}`, `${uk(q.start)} to ${uk(q.end)}`, uk(q.due), q.status, v ? `${v.signedBy}, ${at(v.signedAt)}` : "", v?.managerSignedBy ? `${v.managerSignedBy}, ${at(v.managerSignedAt)}` : "",
        (v?.risks ?? []).map((k) => `${k.name} ${k.before} to ${k.now}${k.reason ? ` (${clean(k.reason, a)})` : ""}`).join("; "),
        (v?.goals ?? []).map((g) => `${clean(g.text, a)}: ${{ reached: "Reached", carry: "Carry on", stop: "Stop" }[g.status] ?? g.status}${g.proof ? ` (proof: ${clean(g.proof, a)})` : ""}${g.reason ? ` (${clean(g.reason, a)})` : ""}`).join("; "),
        a || !v ? "" : v.words.map((w) => `${w.question} ${w.answer}`).join(" ") || (v.noWords ? `No answer: ${v.noWords}` : ""),
        clean(v?.focus, a), (v?.lateEntries ?? []).map((l) => `LATE ENTRY ${at(l.at)} by ${l.by}: ${clean(l.text, a)} (Reason: ${clean(l.reason, a)})`).join("; ")];
    }) }),
  actions: (r, a) => ({ columns: ["Action", "Kind", "Status", "Who", "Due", "Added", "Closed", "Reason"], rows: [
    ...actionState(r).map((x) => [clean(x.text, a), x.source === "audit" ? "Audit task" : "Action", ACT[x.status] ?? x.status, x.owner ?? "", uk(x.due), `${x.by ?? ""}, ${at(x.at)}`, x.closedBy ? `${x.closedBy}, ${at(x.closedAt)}` : "", clean(x.reason, a)]),
    ...openItems(r).map((x) => [clean(x.text, a), `Next step from the session on ${uk(x.from)}`, "Open", x.who ?? "", uk(x.due), "", "", ""])] }),
  progress: (r, a, today) => ({ columns: PROGRESS_COLUMNS, rows: progressRows(r, today).map((row) => row.map((c) => clean(c, a))) }),
  audits: (r, a) => ({ columns: ["Audit", "Date", "Score", "Result", "Summary"], rows: [
    ...(r.audit ? [["Latest", uk(r.audit.today), `${r.audit.total}/20`, r.audit.rag, clean([...(r.audit.autoRed ?? []).map((x) => `Automatic RED: ${x}`), r.audit.summary].filter(Boolean).join(" "), a)]] : []),
    ...[...(r.auditHistory ?? [])].reverse().map((h) => ["Earlier", uk(h.date), `${h.score}/20`, h.rag, ""])] }),
  files: (r) => ({ columns: ["File name", "Folder", "Uploaded by", "Uploaded on", "Linked session"],
    rows: [...(r.proofs ?? []), ...(r.files ?? [])].map((f) => [f.staff ? `${STAFF_LABEL}: ${f.name}` : f.name, folderName(f.folder ?? "proof", r.formSet), f.by ?? "Not recorded", uk((f.uploadedAt ?? f.date ?? "").slice(0, 10)),
      f.noteId ? uk(r.notes.find((n) => n.id === f.noteId)?.date) || "Yes" : ""]) }),
  materials: (r) => ({ columns: MATERIAL_COLUMNS, rows: materialExportRows(r) }),
  requests: (r) => ({ columns: ["Request", "From", "Asked on", "Due", "Wants", "Status", "Sent on"],
    rows: (r.requests ?? []).map((q) => [q.id, q.fromName || q.from, uk(q.requestDate), uk(q.due), q.wants.map((k) => WANTS[k] ?? k).join(", "), q.status, uk(q.submitted?.sentOn)]) }),
};

// The chosen sections, in the fixed order. keys: which to include (default: all for this resident). staff: the staff copy, the only one that lists staff-only files.
export function wholeFile(full, { anon = false, today = new Date().toISOString().slice(0, 10), keys, staff = false } = {}) {
  const r = staff ? full : noStaffFiles(full);
  return sectionsFor(r).filter(([k]) => !keys || keys.includes(k)).map(([key, title]) => ({ key, title, ...BUILD[key](r, anon, today) }));
}
export const STAFF_COPY = "STAFF COPY. It has documents for staff eyes only. Never show it or give it to the resident.";
export const coveredTo = (r, today) => r.archived?.date ?? today;

// One CSV for Excel: a "Section" column first; each section starts with its own heading row and ends with a blank row.
export function wholeCsv(secs) {
  return toCsv(secs.flatMap((s) => [["Section", ...s.columns], ...(s.rows.length ? s.rows.map((row) => [s.title, ...row]) : [[s.title, "None on file"]]), []]));
}

// PDF blocks: cover page, contents with page numbers (filled in by a first pass of makePdf), then each section.
// Short sections are tables; wide ones are one card per row ("Column: value"); sessions are their full text.
export function wholePdfBlocks(secs, { name, from, to, by, when, staff = false }, makePdf) {
  const body = secs.flatMap((s) => [{ h2: s.title, band: true, mark: s.key },
    ...(!s.rows.length ? [{ p: "None on file.", muted: true }]
      : s.notes ? s.notes.flatMap((t) => t.split("\n").map((l, i) => (i === 0 ? { p: l, bold: true } : { p: l }))).flatMap((b) => (b.bold ? [{ gap: 6 }, b] : [b]))
      : s.columns.length <= 5 ? [{ table: [s.columns, ...s.rows] }]
      : s.rows.flatMap((row) => [{ gap: 4 }, { p: `${s.columns[0]}: ${row[0]}`, bold: true }, ...s.columns.slice(1).map((c, i) => [c, row[i + 1]]).filter(([, v]) => v !== "" && v != null).map(([c, v]) => ({ p: `${c}: ${v}` }))]))]);
  const make = (pages) => [{ h1: `${name}: whole file` }, { p: `Dates covered: ${uk(from)} to ${uk(to)}` }, { p: `Exported by ${by} on ${when}` }, { p: "Prototype: fictional residents only.", bold: true },
    ...(staff ? [{ p: STAFF_COPY, bold: true }] : []),
    { p: "Taken from the stored records; nothing was changed. Signed notes appear exactly as signed. Changes made after signing are shown as LATE ENTRY, with who and when.", muted: true },
    { page: true }, { h1: "Contents" }, { table: [["Section", "Page"], ...secs.map((s) => [s.title, String(pages[s.key] ?? "")])], widths: [395, 100] }, { page: true }, ...body];
  const marks = {};
  makePdf(make({}), "", marks);
  return make(marks);
}
