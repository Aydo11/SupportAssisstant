// Support log analysis: an RMS support-log CSV, parsed in code and checked with the audit rule engine.
// Nothing here is stored or sent to the AI.
import { checkFile, SETTINGS, wrote, quote, fmt } from "./audit.js";
import { classify, KINDS } from "./public/rmstypes.js";
import { wordingReport } from "./public/wording.js";

// RFC 4180 CSV: quoted fields may hold commas, line breaks and doubled quotes ("").
export function parseCsv(text) {
  const rows = [];
  let row = [], field = "", quoted = false;
  text = text.replace(/^﻿/, "");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += c;
  }
  if (quoted) throw new Error("The CSV has a quote that is never closed.");
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}

const COLUMNS = { "support date": "date", "support type": "type", mode: "mode", duration: "duration", "follow-up date": "followUp", attachments: "attachments", "created by": "createdBy", "created on": "createdOn", "full details": "details" };

// "14/11/2026", "14/11/2026 09:30", "2026-11-14" or "2026-11-14T09:30" -> { date: "2026-11-14", at: "2026-11-14T09:30" }. UK day-first.
const realDay = (d) => !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d; // Date.parse lets 31/02 roll over into March
export function parseDate(s) {
  const t = String(s ?? "").trim();
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{1,2}):(\d{2}))?/);
  if (m) return realDay(`${m[1]}-${m[2]}-${m[3]}`) ? { date: `${m[1]}-${m[2]}-${m[3]}`, at: `${m[1]}-${m[2]}-${m[3]}T${(m[4] ?? "12").padStart(2, "0")}:${m[5] ?? "00"}` } : null;
  m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})(?:,?\s+(\d{1,2}):(\d{2}))?/);
  if (!m) return null;
  const y = m[3].length === 2 ? `20${m[3]}` : m[3], d = `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return !realDay(d) ? null : { date: d, at: `${d}T${(m[4] ?? "12").padStart(2, "0")}:${m[5] ?? "00"}` };
}

export function readLog(text) {
  const [head, ...body] = parseCsv(text);
  if (!head) throw new Error("The file is empty.");
  const keys = head.map((h) => COLUMNS[h.trim().toLowerCase()]);
  const missing = Object.entries(COLUMNS).filter(([, k]) => !keys.includes(k)).map(([h]) => h);
  if (missing.length) throw new Error(`This does not look like an RMS support log. Missing columns: ${missing.join(", ")}.`);
  const skipped = [];
  const rows = body.map((cells, i) => Object.fromEntries(keys.map((k, j) => [k, (cells[j] ?? "").trim()]).filter(([k]) => k)))
    .map((x, i) => {
      const d = parseDate(x.date), c = parseDate(x.createdOn) ?? d;
      if (!d) { skipped.push(i + 2); return null; } // spreadsheet row number (header is row 1)
      return { ...x, line: i + 2, date: d.date, created: c.date, createdAt: c.at, followUp: parseDate(x.followUp)?.date ?? "" };
    }).filter(Boolean);
  return { rows, skipped };
}

const STOP = new Set("their about which where there these would could should other being maintain manage manages support keep back with into from have more less able their your".split(" "));
// Goals: from confirmed support plan uploads, else the numbered list in the support plan summary.
const goalsOf = (r) => r.goals?.map((g) => g.text) ?? (r.documents?.plan ?? "").replace(/^[^:]*:\s*/, "").split(/\s*\d+\)\s*/).map((g) => g.trim().replace(/\.$/, "")).filter(Boolean);
// Codes from the audit rule engine that make sense for a log on its own (no tenancy, assessments or proofs).
const LOG_CODES = ["beforeSession", "aiLink", "password", "otherResident", "copied", "noRecords", "late", "batch", "noInPerson", "disclosure", "sharedLogin", "manyWriters", "noAuthor", "oneLiner", "short", "noSupport", "noFollowUp7", "mostlyWelfare"];

// r: the resident the log belongs to (for risk assessment risks and goals). others: [{ name, notes }].
export function analyseLog(text, r, others = []) {
  const { rows, skipped } = readLog(text);
  if (!rows.length) throw new Error("No rows with a support date were found.");
  const notes = rows.map((x, i) => ({ id: `row${x.line}`, date: x.date, created: x.created, createdAt: x.createdAt, worker: x.createdBy, contact: x.mode, supportType: x.type, text: x.details, proof: x.attachments, line: x.line }));
  const dates = notes.flatMap((n) => [n.date, n.created]).sort(), from = dates[0], to = dates.at(-1);
  // The log has no move-in or "today": its own first and last dates stand in for them.
  const c = checkFile({ name: r.name, worker: r.worker, moveIn: from, risks: r.risks ?? [], proofs: [] }, notes, others, { today: to });
  const findings = c.findings.filter((f) => LOG_CODES.includes(f.code));

  // Late writing, per note; batch days (several notes written on one day).
  const late = notes.map((n) => ({ ...n, daysLate: Math.round((Date.parse(n.created) - Date.parse(n.date)) / 864e5) })).filter((n) => n.daysLate >= 2).sort((a, b) => b.daysLate - a.daysLate);
  const batches = Object.entries(Object.groupBy(notes, wrote)).filter(([, l]) => l.length >= 3).map(([day, l]) => ({ day, count: l.length, sessions: l.map((n) => n.date).sort() })).sort((a, b) => a.day.localeCompare(b.day));
  for (const b of batches) if (b.count < SETTINGS.sittingNotes)
    findings.push({ code: "batchSmall", severity: "Medium", title: `${b.count} notes written on one day`, detail: `Written on ${fmt(b.day)} for sessions on ${b.sessions.map(fmt).join(", ")}.`, quote: "", source: "Support log", date: b.day });
  for (const n of late.filter((n) => n.daysLate < SETTINGS.lateDays))
    findings.push({ code: "lateEntry", severity: "Medium", title: `Written ${n.daysLate} days late`, detail: `Support on ${fmt(n.date)} was recorded on ${fmt(n.created)}.`, quote: quote(n.text), source: `Row ${n.line} (${n.worker || "no author"})`, date: n.date });

  // No follow-up date and no attachment.
  const bare = rows.filter((x) => !x.followUp && !x.attachments);
  for (const x of bare) findings.push({ code: "noFollowUp", severity: "Medium", title: "No follow-up date or attachment", detail: `${x.type || "Support"} on ${fmt(x.date)} has no follow-up date and nothing attached.`, quote: quote(x.details), source: `Row ${x.line} (${x.createdBy || "no author"})`, date: x.date });

  // Risks and goals: keyword match only. A risk is matched by its first word, a goal by its words of 4+ letters; whole words only.
  const has = (words) => notes.filter((n) => words.some((w) => new RegExp(`\\b${w}s?\\b`, "i").test(n.text)));
  const risks = [...(r.risks ?? [])].sort((a, b) => (b.score ?? 0) - (a.score ?? 0)).map((k) => {
    const words = [k.name.split(" ")[0].toLowerCase()], hits = has(words);
    return { name: k.name, score: k.score, words, notes: hits.length, last: hits.map((n) => n.date).sort().at(-1) ?? "", covered: hits.length > 0 };
  });
  const goals = goalsOf(r).map((g) => {
    const words = [...new Set(g.toLowerCase().match(/[a-z]{4,}/g) ?? [])].filter((w) => !STOP.has(w)), hits = words.length ? has(words) : [];
    return { name: g, words, notes: hits.length, last: hits.map((n) => n.date).sort().at(-1) ?? "", covered: hits.length > 0 };
  });
  for (const k of risks.filter((k) => !k.covered && k.score >= SETTINGS.highRisk))
    findings.push({ code: "riskMissing", severity: "High", title: `${k.name} (${k.score}) never mentioned`, detail: `No row mentions "${k.words[0]}" (keyword match only).`, quote: "", source: "Risk assessment against the log", date: "" });

  // Coverage: rows per week from the first date to the last, with gap weeks.
  const weeks = [];
  for (let t = Date.parse(from); t <= Date.parse(to); t += 7 * 864e5) {
    const a = new Date(t).toISOString().slice(0, 10), b = new Date(t + 6 * 864e5).toISOString().slice(0, 10), inW = notes.filter((n) => n.date >= a && n.date <= b);
    weeks.push({ from: a, to: b, count: inW.length, faceToFace: inW.filter((n) => classify(n).mode === "In Person").length, support: inW.filter((n) => classify(n).kind === "support").length });
  }
  const mix = Object.groupBy(notes, (n) => classify(n).kind);
  const order = { Critical: 0, High: 1, Medium: 2 };
  findings.sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999") || order[a.severity] - order[b.severity]);
  return {
    resident: r.name, from, to, rows: rows.length, skipped, writers: [...new Set(rows.map((x) => x.createdBy).filter(Boolean))],
    weeks, gaps: c.gaps, late, delays: notes.map((n) => Math.round((Date.parse(n.created) - Date.parse(n.date)) / 864e5)), sameDay: notes.filter((n) => n.created === n.date).length, batches, bare: bare.length,
    mix: Object.entries(KINDS).map(([k, label]) => ({ kind: label, count: mix[k]?.length ?? 0, types: [...new Set((mix[k] ?? []).map((n) => classify(n).supportType))] })),
    risks, goals, findings,
    // Note wording check on the "Full Details" text, the same as on the resident's file.
    wording: wordingReport(notes.map((n, i) => ({ ...n, minutes: rows[i].duration })), { name: r.name, pronouns: r.pronouns, others }),
    counts: Object.fromEntries(["Critical", "High", "Medium"].map((s) => [s, findings.filter((f) => f.severity === s).length])),
  };
}
