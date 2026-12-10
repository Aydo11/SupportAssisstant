// RMS support log words: the Support Type list and the Mode list exactly as RMS has them, and what each one counts as.
// One config, one place: the forms, Copy for RMS, the CSV export, the file audit and Analyse support log all read this.
// Shared by the browser and the server. Pure.

// kind: "support" counts as support for the audit and BCC (needs a risk, an outcome and proof);
// "logged" is recorded but is not support (short form, no outcome, does not fill a gap in support);
// "housing" is housing management (its own tag, shown to managers).
// form: "session" uses the full session write-up; "welfare" the welfare check; otherwise the short form with these needs.
export const SUPPORT_TYPES = [
  { name: "Support", kind: "support", form: "session", what: "A planned key work session on their goals and risks." },
  { name: "Appointment", kind: "support", form: "session", what: "Helping with or going to an appointment (GP, Jobcentre, court)." },
  { name: "Finance", kind: "support", form: "session", what: "Money: budgeting, debts, bills, bank, benefits other than Housing Benefit." },
  { name: "Housing Benefit", kind: "support", form: "session", what: "The Housing Benefit claim: forms, evidence, letters from the council." },
  { name: "Safeguarding", kind: "support", what: "A risk of harm, abuse or neglect: what happened and who you told.", needs: ["happened", "toldWho", "toldWhen", "reference", "risk", "outcome"], alert: true },
  { name: "Welfare Check", kind: "logged", form: "welfare", what: "A quick check they are safe and well. Not a support session." },
  { name: "Room Check", kind: "logged", what: "Looking at the room: its condition and any repairs needed.", needs: ["condition", "repairs"] },
  { name: "Correspondence", kind: "logged", what: "A letter or email sent or received for them." },
  { name: "Resident Charge", kind: "logged", what: "Service charge or personal charge: payments and arrears." },
  { name: "General", kind: "logged", what: "Anything else worth logging that is not support." },
  { name: "Incident", kind: "housing", what: "Something that happened in the property: what, who you told, the reference.", needs: ["happened", "toldWho", "toldWhen", "reference"], alert: true },
  { name: "Warning", kind: "housing", what: "A warning about their licence, with the letter.", needs: ["reason", "letter"], licence: true },
  { name: "Complaint", kind: "housing", what: "A complaint by or about the resident." },
  { name: "Eviction", kind: "housing", what: "Notice to end their licence, with the letter.", needs: ["reason", "letter"], licence: true },
  { name: "Relocate", kind: "housing", what: "Moving them to another room or property." },
];
export const TYPE_NAMES = SUPPORT_TYPES.map((t) => t.name);
export const typeInfo = (name) => SUPPORT_TYPES.find((t) => t.name === name);
export const KINDS = { support: "Support", logged: "Logged, not support", housing: "Housing management", missed: "Missed visit" };

// RMS modes, plus Video (ours: RMS has no video mode).
export const MODES = ["In Person", "By Phone", "Text Message", "Email", "By Post", "Indirect", "Administration", "No Access", "Absent", "Video"];
export const MISSED_MODES = ["No Access", "Absent"];
export const NOT_SUPPORT_MODES = ["Administration", "Email", "By Post"];
// Modes a support session can be held in (the full write-up). Missed visits and paperwork use their own forms.
export const SESSION_MODES = ["In Person", "By Phone", "Video", "Text Message"];
// Modes a short-form entry can be: every one except the missed-visit modes.
export const ENTRY_MODES = MODES.filter((m) => !MISSED_MODES.includes(m));

// Old records and older RMS words, mapped on read (stored records are never rewritten).
export function modeOf(contact = "") {
  const c = String(contact).trim(), exact = MODES.find((m) => m.toLowerCase() === c.toLowerCase());
  if (exact) return exact;
  if (/miss|no access/i.test(c)) return "No Access";
  if (/absent/i.test(c)) return "Absent";
  if (/video/i.test(c)) return "Video";
  if (/phone|call/i.test(c)) return "By Phone";
  if (/text|sms/i.test(c)) return "Text Message";
  if (/e-?mail/i.test(c)) return "Email";
  if (/post|letter/i.test(c)) return "By Post";
  if (/admin/i.test(c)) return "Administration";
  if (/indirect/i.test(c)) return "Indirect";
  return "In Person"; // "In person", "Face to face", blank
}
// A note's support type: stored on new records; old ones from the welfare call or their RMS words.
export function supportTypeOf(n = {}) {
  const t = String(n.supportType ?? "").trim(), exact = TYPE_NAMES.find((x) => x.toLowerCase() === t.toLowerCase());
  if (exact) return exact;
  if (n.welfare || /welfare/i.test(t || n.title || "")) return "Welfare Check";
  if (/room|flat|property check/i.test(t || n.title || "")) return "Room Check";
  if (/safeguard/i.test(t)) return "Safeguarding";
  if (/housing benefit|\bhb\b/i.test(t)) return "Housing Benefit";
  if (/financ|money|budget/i.test(t)) return "Finance";
  if (/appointment/i.test(t)) return "Appointment";
  return "Support"; // "Key Work Session", "Support session", blank
}
// support / logged / housing / missed. A missed-visit mode wins; paperwork modes never count as support.
export function kindOf(type, mode) {
  if (MISSED_MODES.includes(mode)) return "missed";
  const k = typeInfo(type)?.kind ?? "support";
  return k === "support" && NOT_SUPPORT_MODES.includes(mode) ? "logged" : k;
}
export const countsAsSupport = (type, mode) => kindOf(type, mode) === "support";
// For any stored note or RMS row: { supportType, mode, kind }.
export const classify = (n = {}) => { const supportType = supportTypeOf(n), mode = modeOf(n.mode ?? n.contact); return { supportType, mode, kind: kindOf(supportType, mode) }; };

// The optional RMS prompts, asked in the session write-up.
export const RMS_PROMPTS = [
  ["wellbeing", "Wellbeing and appearance"],
  ["repairs", "Repairs needed in the room"],
  ["safeguarding", "Safeguarding, ASB or warnings"],
  ["community", "Community and appointments"],
  ["substance", "Substance misuse"],
  ["goals", "Positive goals"],
];

// RMS Duration: whole minutes, in 5-minute steps.
export const DURATIONS = Array.from({ length: 24 }, (_, i) => (i + 1) * 5);
export const rmsDuration = (mins) => (+mins > 0 ? String(Math.round(+mins / 5) * 5 || 5) : "");
