// Add resident from their signed forms: check the upload, turn what the AI read into form fields, file the forms.
// The AI only fills fields; the worker confirms everything before saving. Pure apart from fileForms, which writes files.
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { checkForms } from "./assessment.js";
import { typeOf, toTen } from "./public/formtypes.js";
import { marks } from "./formpack.js";

// Any provider's forms: the worker may say what each one is, or leave it for the reader to decide from the content.
export const MAX_FORMS = 6;
const TYPES = ["application/pdf", "image/png", "image/jpeg"];
const fail = (message) => { throw Object.assign(new Error(message), { status: 400 }); };

export function checkUpload(files) {
  if (!Array.isArray(files) || !files.length || files.length > MAX_FORMS) fail(`Add one to ${MAX_FORMS} forms: the needs assessment, risk assessment and support plan.`);
  for (const f of files) {
    if (!TYPES.includes(f.type)) fail(`${f.name}: upload a PDF, or a PNG or JPEG photo.`);
    if (typeof f.data !== "string" || f.data.length * 0.75 > 10e6) fail(`${f.name} is over 10 MB.`);
  }
  if (new Set(files.map((f) => `${f.name}|${f.data.length}`)).size !== files.length) fail("Add each form once.");
}

// After reading: each file takes the type the reader found in its content (the worker's label only when the reader could not tell),
// plus the provider's own code. Risk scores on other scales become 1 to 10; the wording on the form is kept as original.
// hit on a file: the form was recognised for sure from its own words (formpack.js), so that decides what it is.
// set: the resident's provider, whose codes these are; null for a new resident, when the provider is not known yet.
export function settleRead(files, read, set = null) {
  read.documents.forEach((d, i) => { const hit = (files.find((f) => f.name === d.file) ?? files[i])?.hit; if (hit) Object.assign(d, { type: hit.type, code: hit.code, covers: hit.covers }); d.type = typeOf(d.type, set) ?? typeOf(d.code, set) ?? files[i]?.kind ?? "proof"; });
  files.forEach((f, i) => { const d = read.documents.find((x) => x.file === f.name) ?? read.documents[i]; if (d) Object.assign(f, { kind: d.type, code: d.code ?? "" }); else f.kind ||= "proof"; });
  for (const k of read.risks) {
    const ten = toTen(k.original);
    if (ten != null) k.score = ten;
    if (k.original && String(k.original).trim() === String(k.score)) k.original = "";
  }
  return read;
}

// Where a field came from, in plain words. Nothing read means nothing filled: the worker adds it.
const from = (value, source) => (value === "" || value == null ? "Not found — please add" : source ? `From ${source}` : "From the forms");

export function prefill(read) {
  const src = read.sources ?? {};
  const field = (value, source) => ({ value: value ?? "", from: from(value, source) });
  return {
    name: field(read.personName, src.personName),
    age: field(read.age, src.age),
    moveIn: field(read.moveIn, src.moveIn),
    needs: field(read.needs, src.needs),
    summary: field(read.summary, src.summary),
    risks: read.risks.map((k) => ({ name: k.name, score: k.score ?? "", original: k.original ?? "", plan: k.plan, from: from(k.score, k.source) })),
    goals: read.goals.map((g) => ({ text: g.text, risk: g.risk, from: from(g.text, g.source) })),
  };
}

export const checkRead = (read, today) => checkForms(read, null, today);

// Saving is refused while the forms disagree about who they are for. The fix is to replace or remove the wrong form and read again.
export function checkSave(intake) {
  if (!intake) fail("The uploaded forms have expired. Upload them again.");
  const block = intake.checks?.problems.find((p) => p.level === "block");
  if (block) fail(`Can't save yet: ${block.text}`);
}

// Files each form under the folder for its type, named with the provider's own code when known. Never overwrites; stores a SHA-256 fingerprint, like proofs.
export function fileForms(dir, files, date) {
  mkdirSync(dir, { recursive: true });
  return files.map((f) => {
    const bytes = Buffer.from(f.data, "base64"), base = `${date}-${f.code || f.kind || "form"}-${String(f.name || "form").replace(/[^\w.-]+/g, "_").slice(-80)}`;
    for (let i = 1; ; i++) {
      const name = i === 1 ? base : base.replace(/(\.\w+)?$/, `-${i}$1`);
      try { writeFileSync(join(dir, name), bytes, { flag: "wx" }); return { kind: f.kind, code: f.code ?? "", name, type: f.type, sha256: createHash("sha256").update(bytes).digest("hex"), ...marks(f.hit, f.kind) }; }
      catch (e) { if (e.code !== "EEXIST") throw e; }
    }
  });
}
