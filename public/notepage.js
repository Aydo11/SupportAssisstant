// The note page (app.js visit): every fact a signed note holds, gathered for its labelled sections.
// Facts come from the note's own fields first; older notes keep some only as labelled sentences in the signed text or the RMS Full Details.
// Pure: the tests load it straight from Node.

// The session note's own headings, in order (prompts/system.md WRITE).
const HEADS = ["About the visit", "Goal / risk", "What we did", "What came out of it", "What changed", "Proof", "Next step"];
export function textSections(text = "") {
  const re = new RegExp(`(?:^|\\s)(${HEADS.map((h) => h.replace("/", "\\/")).join("|")}|What matters to [^:.]{1,40}|Someone else's view):\\s`, "g"), hits = [...text.matchAll(re)];
  const out = {};
  hits.forEach((m, i) => { out[m[1]] = text.slice(m.index + m[0].length, hits[i + 1]?.index ?? text.length).trim(); });
  return out;
}
// The value after a label, up to the end of its sentence: "Room or home: tidy, no repairs reported." → "tidy, no repairs reported".
export function labelled(text = "", labels) {
  for (const l of labels) {
    const m = text.match(new RegExp(`(?:^|[\\s.])${l}:\\s+([^\\n]*?)(?:\\.(?=\\s+[A-Z"“]|\\s*$|\\n)|\\n|$)`, "i"));
    if (m && m[1].trim()) return m[1].trim();
  }
  return "";
}
const NAME = "[A-Z][a-z]+";
// What kind of entry it is: the sections differ for each.
export const noteKind = (s) => (s.welfare || s.supportType === "Welfare Check" ? "welfare" : s.title === "Missed visit" ? "missed" : s.paper ? "paper" : s.lateEntry ? "late" : s.entry ? "entry" : "support");

export function noteFacts(s) {
  const kind = noteKind(s), text = s.text ?? "", details = s.rms?.details ?? "", sec = kind === "support" ? textSections(text) : {}, both = `${text}\n${details}`;
  const w = s.welfare ?? {};
  const f = { kind, sections: sec };
  // About the visit
  f.who = s.present || labelled(both, ["Who was there"]);
  f.where = s.location || "";
  f.mins = s.start && s.end ? minsBetween(s.start, s.end) : w.mins || 0;
  f.duration = f.mins ? `${f.mins} minutes` : +s.rms?.duration ? `${s.rms.duration} minutes` : "";
  // What happened
  f.did = kind === "support" ? sec["What we did"] || s.summary || "" : "";
  f.self = s.residentDid || labelled(both, [`What ${NAME} did themselves`, `${NAME} did this themselves`]);
  f.outcome = s.outcomeText || sec["What came out of it"] || s.entry?.outcome || "";
  f.changed = sec["What changed"] || "";
  f.barriers = s.barriers || labelled(details, ["Barriers", "What got in the way"]);
  // How they seemed and their home
  f.presented = [].concat(s.presented ?? []).join(", ") || w.how || labelled(both, [`How ${NAME} presented`, "How they seemed", "Presented as", "presented as", "Presented"]);
  f.presentedNote = s.presentedNote || "";
  f.home = s.home || w.home || s.entry?.condition || labelled(both, ["Their room or home", "Room or home", "Room condition"]);
  f.repairs = s.entry?.repairs && s.entry.repairs !== "None" ? s.entry.repairs : "";
  // Safeguarding: none, a concern, or not recorded
  const sg = s.safeguarding || w.safeguarding || "", sgLine = labelled(both, ["Safeguarding check"]);
  f.safeguarding = sg === "concern" || /concern raised/i.test(sgLine) ? "concern" : sg === "none" || /no concerns/i.test(sgLine) ? "none" : sgLine ? "noted" : "";
  f.safeguardingNote = s.safeguardingNote || w.safeguardingNote || (f.safeguarding === "noted" ? sgLine : "");
  // Time on each area: stored for new sessions; older ones say it in a sentence.
  f.time = (s.timeOn ?? []).filter((t) => t.what || t.mins).map((t) => [t.what || "Support", t.mins ? `${t.mins} minutes` : ""]);
  if (!f.time.length) { const t = labelled(both, ["Time was spent as follows", "Time spent"]); if (t) f.time = [[t, ""]]; }
  // Welfare check: the write-up between "Welfare check." and the fixed facts after it.
  f.writeUp = kind === "welfare" ? text.replace(/^Welfare check\.\s*/, "").replace(/\s*Presented: [^]*$/, "") : "";
  return f;
}
const minsBetween = (a, b) => { const m = (t) => +t.slice(0, 2) * 60 + +t.slice(3, 5); const d = m(b) - m(a); return d > 0 ? d : 0; };

// Older and newer notes, by date then by when they were written, for the arrows at the top of a note.
export function neighbours(list, id) {
  const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date) || String(a.createdAt ?? "").localeCompare(String(b.createdAt ?? "")));
  const i = sorted.findIndex((x) => x.id === id);
  return { older: i > 0 ? sorted[i - 1] : null, newer: i >= 0 && i < sorted.length - 1 ? sorted[i + 1] : null };
}
