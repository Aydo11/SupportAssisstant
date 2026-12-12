// Session exports: plain-text summary, text file and CSV in the RMS support-log column order.
// Built from the stored records and never changes them. Pure functions, shared by the browser and the tests.
// anon (the RSL role): initials only, and no free-text quotes.
import { sessions, filterRows } from "./timeline.js";
import { rmsDuration } from "./rmstypes.js";

export const CSV_COLUMNS = ["Support Date", "Support Type", "Mode", "Duration", "Follow-Up Date", "Attachments", "Created By", "Created On", "Assign To", "Full Details"];
export const uk = (iso) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "");
const ukTime = (iso) => (iso && iso.length > 10 ? `${uk(iso)} ${new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" })}` : uk(iso));
const long = (iso) => new Date(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const initials = (n) => n.split(" ").map((p) => `${p[0]}.`).join("");
export const nameFor = (r, anon) => (anon ? initials(r.name) : r.name);
export const clean = (t, anon) => (anon ? String(t ?? "").replace(/"[^"]*"|“[^”]*”/g, "[quote removed]") : String(t ?? ""));
const mins = (s) => { if (!s.start || !s.end) return 0; const [a, b] = [s.start, s.end].map((t) => t.split(":").reduce((h, m) => h * 60 + +m)); return b > a ? b - a : 0; };
const proofLine = (p) => `${p.name}${p.sha256 ? ` (SHA-256 ${p.sha256})` : ""}`;
const proofsOf = (s) => (s.proofs.length ? s.proofs.map(proofLine).join("; ") : s.proof ? `Noted: ${s.proof} (no file attached)` : "None");
const lateLines = (s, anon) => s.lateEntries.map((l) => `LATE ENTRY ${uk(l.createdAt ?? l.date)} by ${l.author}: ${clean(l.text, anon)} (Reason: ${clean(l.reason, anon)})`);

// The sessions an export covers: the Sessions tab's filters, oldest first, gap markers left out.
export function pick(r, f = {}) {
  const list = filterRows(sessions(r), f).sort((a, b) => a.date.localeCompare(b.date));
  return { list, from: f.from || list[0]?.date || "", to: f.to || list.at(-1)?.date || "" };
}

export function summary(r, s, anon = false) {
  const m = mins(s);
  return [
    `${nameFor(r, anon)}: session on ${long(s.date)}`,
    `Type: ${s.supportType} (${s.mode})${s.start ? ` · ${s.start}–${s.end}` : ""}${m ? ` (${m} mins)` : ""}`,
    `Worker: ${s.worker}`,
    `Risk or goal: ${s.risk || "Not linked"}`,
    `What we did: ${clean(s.text, anon)}`,
    `What came out of it: ${s.outcome}${s.outcomeText ? `. ${clean(s.outcomeText, anon)}` : ""}`,
    ...(!anon && s.words.length ? [`In ${r.name.split(" ")[0]}'s words: ${s.words.join(" ")}`] : []),
    `Proof: ${proofsOf(s)}`,
    `Next step: ${s.nextSteps.length ? s.nextSteps.map((x) => `${clean(x.text, anon)}${x.due ? ` (by ${uk(x.due)})` : ""}`).join("; ") : "None recorded"}`,
    ...lateLines(s, anon),
  ].join("\n");
}

export function sessionsText(r, f = {}, anon = false) {
  const { list, from, to } = pick(r, f);
  return [`${nameFor(r, anon)}: sessions ${uk(from)} to ${uk(to)} (${list.length})`, `Exported ${uk(new Date().toISOString())}. Taken from the stored records; nothing was changed.`, "",
    ...list.map((s) => `${summary(r, s, anon)}\n`)].join("\n");
}

// One cell: quoted when it holds a comma, quote or line break. A leading = + - @ is made inert so a spreadsheet won't run it.
export const cell = (v) => { let t = String(v ?? ""); if (/^[=+\-@]/.test(t)) t = `'${t}`; return /[",\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
export const toCsv = (rows) => `﻿${rows.map((row) => row.map(cell).join(",")).join("\r\n")}\r\n`;

export function sessionsCsv(r, f = {}, anon = false) {
  const { list } = pick(r, f);
  return toCsv([CSV_COLUMNS, ...list.map((s) => [
    s.start ? `${uk(s.date)} ${s.start}` : uk(s.date),
    s.supportType, // RMS words (rmstypes.js), the same as Copy for RMS
    s.mode,
    s.rms?.duration ?? rmsDuration(mins(s)),
    uk(s.nextSteps.find((x) => x.due)?.due),
    s.proofs.length ? s.proofs.map(proofLine).join("; ") : s.proof || "",
    s.worker,
    ukTime(s.createdAt ?? s.created ?? s.date),
    r.worker,
    [clean(s.text, anon), s.outcomeText ? `Outcome: ${clean(s.outcomeText, anon)}` : "", ...lateLines(s, anon)].filter(Boolean).join("\n"),
  ])]);
}

// The same sessions laid out for reading in Excel: one column per part of the note, one row per session.
export const SHEET_COLUMNS = ["Date", "Start", "End", "Minutes", "Support type", "Mode", "Worker", "Risk or goal", "What we did", "What came out of it", "In their own words", "Proof", "Next step", "Next step by", "Late entries"];
export const sessionsSheet = (r, f = {}, anon = false) => toCsv([SHEET_COLUMNS, ...sheetRows(r, pick(r, f).list, anon)]);
export function sheetRows(r, list, anon = false) {
  return list.map((s) => [uk(s.date), s.start ?? "", s.end ?? "", mins(s) || "", s.supportType, s.mode, s.worker, s.risk || "Not linked",
    clean(s.text, anon), [s.outcome, clean(s.outcomeText, anon)].filter(Boolean).join(": "), anon ? "" : s.words.join(" "), proofsOf(s),
    s.nextSteps.map((x) => clean(x.text, anon)).join("; "), uk(s.nextSteps.find((x) => x.due)?.due), lateLines(s, anon).join("; ")]);
}

// The risk assessment as rows, highest score first: what the Plan & risks tab shows, plus when each risk was last worked on.
export const RISK_COLUMNS = ["Risk", "Score (1-10)", "Level", "Risk management plan", "Plan agreed", "Plan review due", "Last worked on in a session"];
export function riskRows(r, today = new Date().toISOString().slice(0, 10)) {
  const list = sessions(r).filter((s) => s.type !== "Missed");
  const lastOn = (k) => list.filter((s) => s.risks?.includes(k.name)).map((s) => s.date).sort().at(-1) ?? "";
  const yearOn = (d) => (d ? `${Number(d.slice(0, 4)) + 1}${d.slice(4, 10)}` : "");
  return [...r.risks].sort((a, b) => b.score - a.score).map((k) => [k.name, k.score, k.score >= 7 ? "High" : k.score >= 5 ? "Medium" : "Low",
    k.planText || (k.plan ? "Plan agreed (text not on file)" : k.score >= 5 ? "NO PLAN: needed for a risk of 5 or more" : "Not needed"), uk(k.plan), k.plan ? `${uk(yearOn(k.plan))}${yearOn(k.plan) < today ? " (overdue)" : ""}` : "", uk(lastOn(k))]);
}
export const risksSheet = (r) => toCsv([RISK_COLUMNS, ...riskRows(r)]);
