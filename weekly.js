// Weekly report: one Monday-to-Sunday week worked out from the records on file. Code only (the AI summary is separate).
// list: tenants with notes, proofs, flags and requests (the server passes only those this person may see).
import { sessions, openItems, contactEvery, onTime, hoursMins, signedOnTime, SESSION_RULES } from "./public/timeline.js";
import { addDays } from "./daily.js";

const gap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
export const mondayOf = (iso) => addDays(iso, -((new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7));
export const lastWeek = (today) => addDays(mondayOf(today), -7);

// better: which way is good news, for the up/down arrows ("" = neither).
const FIGURES = [
  ["done", "Sessions done", "up"], ["f2f", "Face to face", "up"], ["other", "Phone, video or other", ""],
  ["onDay", "Notes written on the day", "up"], ["late", "Notes written late", "down"], ["proof", "Sessions with proof", "up"],
  ["outcomes", "Outcomes achieved", "up"], ["riskWorked", "Risks 5+ worked on", "up"], ["riskNot", "Risks 5+ not worked on", "down"],
  ["missed", "Missed visits", "down"], ["noContact", "No contact for 7+ days", "down"], ["overdue", "Overdue actions", "down"],
  ["green", "Notes audited GREEN", "up"], ["amber", "Notes audited AMBER", "down"], ["red", "Notes audited RED", "down"],
  ["safeguarding", "Safeguarding concerns raised", ""], ["requests", "Records requests open", "down"],
  ["signedOnTime", "Sessions signed in time", "up"], // the label says the time from Settings; the tenants behind it are the ones over
];

export function weekFigures(list, from, today) {
  const to = addDays(from, 6), asAt = to < today ? addDays(to, 1) : today, T = Object.fromEntries(FIGURES.map(([k]) => [k, []]));
  const add = (k, r, text, href = `#/residents/${r.id}`) => T[k].push({ id: r.id, name: r.name, text, href });
  let expected = 0, support = 0, doneN = 0, timed = 0;
  for (const r0 of list.filter((r) => r.moveIn <= to)) {
    const r = { ...r0, notes: r0.notes.filter((n) => n.date <= to) }, all = sessions(r), week = all.filter((s) => s.date >= from);
    const visit = (s) => `#/visit/${r.id}/${s.id}`, line = (s, extra = "") => `${s.date}: ${s.title}${extra}`;
    const due = Math.ceil(7 / contactEvery(r)), done = week.filter((s) => s.type !== "Missed");
    expected += due;
    doneN += done.length;
    add("done", r, `${done.length} of ${due} expected`);
    for (const s of week) {
      if (s.type === "Missed") add("missed", r, line(s), visit(s));
      else add(s.type === "Face to face" ? "f2f" : "other", r, line(s, ` (${s.type})`), visit(s));
      add(s.late ? "late" : "onDay", r, line(s, s.late ? `, written ${s.writtenAfter} day${s.writtenAfter > 1 ? "s" : ""} later` : ""), visit(s));
      if (s.kind === "support") { support++; if (s.hasProof) add("proof", r, line(s), visit(s)); }
      if (s.signedMins != null) { timed++; if (!onTime(s)) add("signedOnTime", r, line(s, `, signed ${hoursMins(s.signedMins)} after the start, by ${s.worker}`), visit(s)); }
      if (s.outcome === "Outcome achieved") add("outcomes", r, line(s, s.outcomeText ? `: ${s.outcomeText}` : ""), visit(s));
      if (["GREEN", "AMBER", "RED"].includes(s.rag)) add(s.rag.toLowerCase(), r, line(s, s.score != null ? `, ${s.score}/20` : ""), visit(s));
    }
    for (const k of r.risks.filter((k) => k.score >= 5)) add(week.some((s) => s.kind === "support" && s.risks.includes(k.name)) ? "riskWorked" : "riskNot", r, `${k.name} (${k.score}/10)`, `#/residents/${r.id}/sessions`);
    const last = all.filter((s) => s.type !== "Missed").map((s) => s.date).sort().at(-1);
    if (!last || gap(last, asAt) >= 7) add("noContact", r, last ? `Last contact ${last}` : "No contact recorded yet", `#/residents/${r.id}/sessions`);
    for (const x of openItems(r).filter((x) => x.due && x.due < asAt)) add("overdue", r, `${x.text} (due ${x.due})`, `#/residents/${r.id}/actions`);
    for (const f of (r0.flags ?? []).filter((f) => f.type === "safeguarding" && f.at.slice(0, 10) >= from && f.at.slice(0, 10) <= to)) add("safeguarding", r, f.reason || "Concern raised");
    // shortcut: "open" is whether the request is open today, not at the end of a past week; the request log holds the history if that is ever needed.
    for (const q of (r0.requests ?? []).filter((q) => q.open && q.requestDate <= to)) add("requests", r, `${q.from === "Other" ? q.fromName : q.from}, due ${q.due}`, `#/residents/${r.id}/requests`);
  }
  const value = (k) => (k === "proof" ? (support ? Math.round((T.proof.length / support) * 100) : null) : k === "signedOnTime" ? (timed ? Math.round(((timed - T.signedOnTime.length) / timed) * 100) : null) : T[k].length);
  const within = hoursMins(SESSION_RULES.signWithinMins), often = signedOnTime(list.flatMap((r) => r.notes ?? []), to).filter((x) => x.often).map((x) => x.worker); // over the 4 weeks to this week's end, as on the dashboard
  return { from, to, figures: FIGURES.map(([key, label, better]) => ({ key, better, value: key === "done" ? doneN : value(key),
    label: key === "signedOnTime" ? `Sessions signed within ${within}` : label,
    ...(key === "done" && { of: expected }), ...(key === "proof" && { sub: `${T.proof.length} of ${support} support sessions`, pct: true }),
    ...(key === "signedOnTime" && { pct: true, sub: `${timed - T.signedOnTime.length} of ${timed} with a start time${often.length ? `. Often over (4 weeks): ${often.join(", ")}` : ""}` }), tenants: T[key] })) };
}

// This week next to the week before, cut to figures only for roles that may not see names (RSL, managing agent).
export function weekReport(list, from, today, figuresOnly = false) {
  const now = weekFigures(list, from, today), before = weekFigures(list, addDays(from, -7), today);
  return { ...now, figures: now.figures.map((f, i) => ({ ...f, before: before.figures[i].value, ...(f.of != null && { beforeOf: before.figures[i].of }), tenants: figuresOnly ? undefined : f.tenants })) };
}
