// Checks and builds a resident from the "Add resident" form. Fictional residents only until a DPIA is signed off.
import { formLabel } from "./public/formtypes.js";
const bad = (message) => Object.assign(new Error(message), { status: 400 });
const text = (v, max, label, required) => {
  const s = String(v ?? "").trim();
  if (required && !s) throw bad(`${label} is required.`);
  if (s.length > max) throw bad(`${label} is too long (max ${max} characters).`);
  return s;
};
const date = (v, label, today, required) => {
  const s = String(v ?? "").trim();
  if (!s && !required) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(Date.parse(s))) throw bad(`${label} must be a date.`);
  if (s > today) throw bad(`${label} cannot be in the future.`);
  return s;
};

// Risks come one per line as "Money and rent: 7".
export function parseRisks(lines) {
  return String(lines ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
    const m = l.match(/^(.{2,60}?)\s*[:\-]\s*(\d{1,2})$/);
    if (!m || +m[2] < 1 || +m[2] > 10) throw bad(`Risk "${l}" should look like "Money and rent: 7", scored 1 to 10.`);
    return { name: m[1], score: +m[2], plan: null };
  });
}

export function newResident(b, ids, today = new Date().toISOString().slice(0, 10)) {
  const name = text(b.name, 80, "Name", true);
  const age = Number(b.age);
  if (!Number.isInteger(age) || age < 16 || age > 120) throw bad("Age must be a whole number from 16 to 120.");
  const property = text(b.property, 80, "Property", true);
  const room = text(b.room, 40, "Room", true);
  const moveIn = date(b.moveIn, "Move-in date", today, true);
  const risks = parseRisks(b.risks);
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "resident";
  let id = base;
  for (let i = 2; ids.includes(id); i++) id = `${base}-${i}`;
  const summary = text(b.summary, 600, "Summary");
  return {
    id, name, age, property, room: `${room}, ${property}`, moveIn,
    worker: text(b.worker, 80, "Key worker"), // checked against the staff list by the caller (createResident)
    summary,
    preferences: text(b.preferences, 400, "Preferences"),
    tenancy: { licenceSigned: date(b.licenceSigned, "Licence signed date", today), referral: text(b.referral, 200, "Referral") || null },
    risks,
    proofs: [],
    documents: {
      needs: text(b.needs, 2000, "Needs assessment") || summary,
      risk: risks.length ? `${formLabel("risk", b.formSet)}, scored 1-10. ${risks.map((k) => `${k.name}: ${k.score}`).join(". ")}.` : "No risk assessment on file yet.",
      plan: text(b.plan, 1000, "Support plan") || "No support plan on file yet.",
    },
    notes: [],
  };
}
