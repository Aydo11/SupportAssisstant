// Support Audit: the factual checks, done in plain code so they never guess. AI only scores the judgement areas.
const DAY = 864e5;
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const same = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const ID_OR_LOGIN = /password|login|passport|driving licen[cs]e|bank statement|\bpin\b/i;

// r: resident, notes: all their notes, others: [{ name, notes }] for the other residents.
export function checkFile(r, notes, others, today = iso(Date.now())) {
  const now = Date.parse(today), flags = [], autoRed = [];
  const flag = (level, text) => flags.push({ level, text });

  // Coverage: every finished week since move-in should have a note.
  const gaps = [];
  for (let t = Date.parse(r.moveIn); t + 6 * DAY < now; t += 7 * DAY) {
    const end = t + 6 * DAY;
    if (notes.some((n) => Date.parse(n.date) >= t && Date.parse(n.date) <= end)) continue;
    const last = gaps.at(-1);
    if (last && Date.parse(last.to) + DAY === t) { last.to = iso(end); last.weeks++; }
    else gaps.push({ from: iso(t), to: iso(end), weeks: 1 });
  }
  for (const g of gaps) if (g.weeks >= 3) autoRed.push(`No support recorded for ${g.weeks} weeks (${g.from} to ${g.to}).`);

  // Honesty: late, batch-written, future-dated, copied or another resident's notes.
  // shortcut: no "AI or fictional text" check: demo data is fictional and signed AI-assisted notes count as worker-authored; add it before real data.
  const byDay = {};
  for (const n of notes) {
    const created = n.created ?? n.date, late = (Date.parse(created) - Date.parse(n.date)) / DAY;
    if (late >= 2) flag("warning", `Note for ${n.date} was written on ${created} (${late} days late).`);
    if (n.date > today) flag("critical", `Note dated in the future: ${n.date}.`);
    byDay[created] = (byDay[created] ?? 0) + 1;
    for (const o of others) {
      if (o.notes.some((x) => same(x.text) === same(n.text))) { flag("critical", `Note for ${n.date} is identical to a note on ${o.name}'s file.`); autoRed.push("Copied records."); }
      if (n.text.includes(o.name)) { flag("critical", `Note for ${n.date} names another resident (${o.name}).`); autoRed.push("Another resident's details on file."); }
    }
  }
  for (const [day, count] of Object.entries(byDay)) if (count >= 3) flag("critical", `${count} notes were written on one day (${day}).`);

  // Risk vs notes: GAP = never in a note, Partly = in notes but no proof, Linked = notes and proof.
  // shortcut: matches a risk to notes by its first word ("Money and rent" -> "money"); upgrade to tagged notes when notes record their risk.
  const risks = r.risks.map((k) => {
    const key = k.name.split(" ")[0].toLowerCase();
    const inNotes = notes.filter((n) => n.text.toLowerCase().includes(key)).length;
    const proofs = r.proofs.filter((p) => p.risk === k.name).length;
    return { ...k, notes: inNotes, proofs, status: !inNotes ? "GAP" : proofs ? "Linked" : "Partly" };
  });
  for (const k of r.risks.filter((k) => k.score >= 5 && !k.plan)) {
    flag("critical", `${k.name} is scored ${k.score} but has no risk management plan.`);
    if (/safeguard/i.test(k.name)) autoRed.push("Safeguarding risk with no plan.");
  }

  // Tenancy and HB claim against the file.
  if (!r.tenancy?.licenceSigned) flag("warning", "No signed licence on file.");
  const hb = r.hbClaim ?? {};
  if (hb.name !== r.name) flag("warning", `HB claim name "${hb.name ?? "missing"}" does not match "${r.name}".`);
  if (hb.room !== r.room) flag("warning", `HB claim room "${hb.room ?? "missing"}" does not match "${r.room}".`);
  if (hb.from !== r.moveIn) flag("warning", `HB claim start ${hb.from ?? "missing"} does not match move-in ${r.moveIn}.`);

  // Data protection.
  for (const p of r.proofs.filter((p) => ID_OR_LOGIN.test(p.name))) flag("warning", `Data protection: "${p.name}" in Proofs may be an ID document or login that is not needed.`);

  flags.sort((a, b) => (a.level === b.level ? 0 : a.level === "critical" ? -1 : 1));
  return { today, gaps, flags, risks, autoRed: [...new Set(autoRed)] };
}

export const ragFor = (total, autoRed) => (autoRed.length || total < 10 ? "RED" : total < 15 ? "AMBER" : "GREEN");
