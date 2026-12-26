// Checks on uploaded forms (any provider), after the AI has read them. Checks go by form type, never by code. Plain code: it never guesses.
import { READ_TYPES, formLabel, typeOf } from "./public/formtypes.js";
const words = (s) => String(s ?? "").toLowerCase().replace(/[^a-z]+/g, " ").trim().split(" ").filter(Boolean);

const sameName = (a, b) => { const [x, y] = [words(a), words(b)].sort((p, q) => p.length - q.length); return x.length > 0 && x.every((w) => y.includes(w)); };

// x: what the AI read from the forms. r: the resident on file, or null for a new resident (nothing on file to compare).
// Returns problems for the worker to fix.
// "block" problems stop the forms being used (wrong person); "fix" problems go back to the worker.
export function checkForms(x, r, today) {
  const problems = [], set = r ? r.formSet ?? "" : null, name = (d) => formLabel(typeOf(d.type ?? d.kind, set) ?? "proof", set, d.code);
  const add = (level, text) => problems.push({ level, text });

  const onForm = words(x.personName);
  if (!onForm.length) add(r ? "block" : "fix", `No name found on the forms.${r ? "" : " Check they are the right person's forms, then type the name."}`); // a new resident: the worker types it
  else if (r && !words(r.name).every((w) => onForm.includes(w))) add("block", `The forms are for "${x.personName}", not ${r.name}. Check you uploaded the right person's forms.`);
  // Every form must be for the same person.
  for (const d of x.documents) if (d.personName?.trim() && onForm.length && !sameName(d.personName, x.personName)) add("block", `The ${name(d)} is for "${d.personName}", but the other forms are for "${x.personName}". Remove or replace the wrong form.`);
  if (r && x.moveIn && x.moveIn !== r.moveIn) add("fix", `The forms give move-in as ${x.moveIn}, but the file says ${r.moveIn}.`);

  for (const t of READ_TYPES) if (!x.documents.some((d) => typeOf(d.type ?? d.kind, set) === t || d.covers?.includes(t))) add("fix", `No ${formLabel(t, set).replace(/^./, (c) => c.toLowerCase())} found in the upload.`);
  for (const d of x.documents) {
    if (!d.signed) add("fix", `${name(d)} is not signed.`);
    if (!d.date) add("fix", `${name(d)} is not dated.`);
    else if (d.date > today) add("fix", `${name(d)} is dated in the future (${d.date}).`);
    for (const c of d.concerns) add("fix", `${name(d)}: ${c}`);
  }

  if (!x.risks.length) add("fix", "No risk areas found in the risk assessment.");
  for (const k of x.risks) {
    if (k.score == null) add("fix", `${k.name} has no score.`);
    else if (!Number.isInteger(k.score) || k.score < 1 || k.score > 10) add("fix", `${k.name} has a score of ${k.score}; scores run from 1 to 10.`);
    else if (k.score >= 5 && !k.plan.trim()) add("fix", `${k.name} is scored ${k.score} but has no management plan of its own.`);
  }
  if (!x.goals.length) add("fix", "No goals found in the support plan.");

  return { problems, blocked: problems.some((p) => p.level === "block") };
}
