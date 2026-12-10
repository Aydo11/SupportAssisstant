// Session timeline: turns notes into session records, finds gaps, alerts and per-worker figures.
// Shared by the browser and the tests. Pure functions: give them a resident (with notes and proofs) and today's date.

const DAY = 864e5;
// "Thu 26 Nov": how dates read in tables and alerts.
export const shortDate = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).replace(",", "");
const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
export const OUTCOMES = ["Outcome achieved", "In progress", "Talk only", "Missed"];
export const TYPES = ["Face to face", "Phone", "Video", "Missed"];

const typeOf = (c = "") => (/miss/i.test(c) ? "Missed" : /phone|call/i.test(c) && !/video/i.test(c) ? "Phone" : /video/i.test(c) ? "Video" : "Face to face");
const key = (name) => name.split(" ")[0].toLowerCase();
// shortcut: older notes are linked to a risk by the risk's first word in the text, like the audit; new sessions store it.
// The note's opening line ("Need: ...") is checked before the rest of the text.
const riskFor = (r, n) => {
  if (n.goal) return n.goal;
  const ranked = [...r.risks].sort((a, b) => b.score - a.score), head = n.text.split(/[.!?]/)[0].toLowerCase();
  return (ranked.find((k) => head.includes(key(k.name))) ?? ranked.find((k) => n.text.toLowerCase().includes(key(k.name))))?.name || "";
};

export function sessions(r) {
  return r.notes.map((n) => {
    const type = typeOf(n.contact);
    const proofs = r.proofs.filter((p) => p.noteId === n.id || (!p.noteId && p.date === n.date));
    const hasProof = proofs.length > 0 || !!n.proof || /saved in proofs/i.test(n.text);
    // A claimed outcome without proof is talk only, whatever was ticked.
    const outcome = type === "Missed" ? "Missed" : !hasProof ? "Talk only" : n.outcomeStatus === "In progress" ? "In progress" : "Outcome achieved";
    const actions = n.actions ?? [];
    return {
      ...n, type, proofs, hasProof, outcome, actions,
      risk: riskFor(r, n),
      title: n.title || n.text.replace(/^Need:\s*/i, "").split(/[.!?]/)[0].slice(0, 70).replace(/^./, (c) => c.toUpperCase()),
      words: n.text.match(/"[^"]+"|“[^”]+”/g) ?? [],
      nextSteps: n.nextSteps ?? (n.text.match(/Next step:?\s*(.*)$/i)?.[1] ? [{ text: n.text.match(/Next step:?\s*(.*)$/i)[1], due: "" }] : []),
      proofMissing: actions.some((a) => a.status === "done") && !hasProof,
      late: n.created && days(n.date, n.created.slice(0, 10)) >= 2,
    };
  });
}

// Newest first, with "No contact N days" markers where the gap between contacts is over 7 days.
export function timeline(r, today) {
  const list = sessions(r).sort((a, b) => a.date.localeCompare(b.date));
  const contacts = list.filter((s) => s.type !== "Missed");
  const rows = [];
  let last = r.moveIn;
  for (const s of list) {
    if (s.type !== "Missed") {
      if (days(last, s.date) > 7) rows.push({ gap: days(last, s.date), from: last, to: s.date });
      last = s.date;
    }
    rows.push(s);
  }
  if (days(last, today) > 7) rows.push({ gap: days(last, today), from: last, to: today, open: true });
  return { rows: rows.reverse(), contacts: contacts.length };
}

export function filterRows(rows, f) {
  return rows.filter((s) => s.gap ? !(f.risk || f.worker || f.outcome || f.noProof) && (!f.from || s.to >= f.from) && (!f.to || s.from <= f.to)
    : (!f.risk || s.risk === f.risk) && (!f.worker || s.worker === f.worker) && (!f.outcome || s.outcome === f.outcome)
      && (!f.noProof || (!s.hasProof && s.type !== "Missed")) && (!f.from || s.date >= f.from) && (!f.to || s.date <= f.to));
}

// Open items come from the latest contact: its next steps, and any action still pending.
export function openItems(r) {
  const last = sessions(r).filter((s) => s.type !== "Missed").sort((a, b) => a.date.localeCompare(b.date)).at(-1);
  if (!last) return [];
  return [...last.nextSteps.map((x) => ({ ...x, from: last.date })), ...last.actions.filter((a) => a.status === "pending").map((a) => ({ text: a.text, due: "", from: last.date }))]; // an action's "when" is when it was recorded, not a due date
}

const addMonths = (d, m) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCMonth(x.getUTCMonth() + m); return x.toISOString().slice(0, 10); };

export function alerts(r, today) {
  const out = [];
  const list = sessions(r);
  for (const x of openItems(r)) if (x.due && x.due < today) out.push({ kind: "Action overdue", text: `${x.text} (due ${shortDate(x.due)})` });
  for (const s of list) {
    const madeAt = s.createdAt ?? `${s.created ?? s.date}T12:00:00Z`;
    if (s.type !== "Missed" && !s.hasProof && Date.parse(`${today}T23:59:59Z`) - Date.parse(madeAt) > 2 * DAY && days(s.date, today) <= 30)
      out.push({ kind: "Proof missing", text: `${shortDate(s.date)}: ${s.title}`, noteId: s.id });
  }
  for (let m = 3; ; m += 3) {
    const due = addMonths(r.moveIn, m);
    if (due < today) continue;
    if (days(today, due) <= 14) out.push({ kind: "Review due", text: `${m}-month review on ${shortDate(due)}` });
    break;
  }
  const month = list.filter((s) => s.type !== "Missed" && days(s.date, today) <= 30);
  for (const k of r.risks.filter((k) => k.score >= 5 && !month.some((s) => s.risk === k.name)))
    out.push({ kind: "Risk not worked on", text: `${k.name} (${k.score}/10): no session on it in the last 30 days` });
  return out;
}

// Latest real contact (missed visits do not count), whatever order the notes were saved in.
export const lastContact = (r) => sessions(r).filter((s) => s.type !== "Missed").map((s) => s.date).sort().at(-1) ?? null;
export const sinceContact = (r, today) => { const l = lastContact(r); return l ? days(l, today) : null; };
export const notSeenForAWeek = (r, today) => (sinceContact(r, today) ?? Infinity) > 7; // never seen counts too
// Meetings (face to face or video), calls and missed visits between two dates. Used by the quarters and the evidence pack.
export function contactCounts(r, from, to) {
  const inRange = sessions(r).filter((s) => s.date >= from && s.date <= to);
  return { meet: inRange.filter((s) => s.type === "Face to face" || s.type === "Video").length, calls: inRange.filter((s) => s.type === "Phone").length, missed: inRange.filter((s) => s.type === "Missed").length };
}

// Sidebar group for a resident, first match wins:
// Needs attention: no contact for over 7 days (or ever), an overdue action, or a RED audit.
// Due today: weekly contact falls due today (last contact 7 days ago), or an agreed step is due today.
// This week: everyone else.
export function groupFor(r, today) {
  const since = sinceContact(r, today) ?? Infinity, open = openItems(r);
  if (since > 7 || r.audit?.rag === "RED" || open.some((x) => x.due && x.due < today)) return "attention";
  if (since === 7 || open.some((x) => x.due === today)) return "today";
  return "week";
}

// Expected: one contact a week from move-in. Done: contacts recorded (missed visits do not count).
export function workerStats(residents, today) {
  const by = {};
  for (const r of residents) {
    const w = (by[r.worker] ??= { worker: r.worker, residents: 0, expected: 0, done: 0, withProof: 0, overdue: 0, noContact: [], each: [] });
    const list = sessions(r).filter((s) => s.type !== "Missed");
    const last = lastContact(r);
    w.residents++;
    const expected = Math.max(0, Math.floor(days(r.moveIn, today) / 7)); // one per full week since move-in
    w.expected += expected;
    w.done += list.length;
    w.each.push({ name: r.name, expected, done: list.length });
    w.withProof += list.filter((s) => s.hasProof).length;
    w.overdue += openItems(r).filter((x) => x.due && x.due < today).length;
    if (!last || days(last, today) > 7) w.noContact.push({ id: r.id, name: r.name, days: last ? days(last, today) : null });
  }
  return Object.values(by).sort((a, b) => a.worker.localeCompare(b.worker));
}
