// Add resident from their signed forms: check the upload, turn what the AI read into form fields, file the forms.
// The AI only fills fields; the worker confirms everything before saving. Pure apart from fileForms, which writes files.
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { checkForms } from "./assessment.js";

export const KINDS = ["SD-1", "SD-9", "SD-11"];
const TYPES = ["application/pdf", "image/png", "image/jpeg"];
const fail = (message) => { throw Object.assign(new Error(message), { status: 400 }); };

export function checkUpload(files) {
  if (!Array.isArray(files) || !files.length || files.length > 3) fail("Add one to three forms: SD-1, SD-9 and SD-11.");
  for (const f of files) {
    if (!KINDS.includes(f.kind)) fail("Each upload must be an SD-1, SD-9 or SD-11.");
    if (!TYPES.includes(f.type)) fail(`${f.name}: upload a PDF, or a PNG or JPEG photo.`);
    if (typeof f.data !== "string" || f.data.length * 0.75 > 10e6) fail(`${f.name} is over 10 MB.`);
  }
  if (new Set(files.map((f) => f.kind)).size !== files.length) fail("Add each form once.");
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
    risks: read.risks.map((k) => ({ name: k.name, score: k.score ?? "", plan: k.plan, from: from(k.score, k.source) })),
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

// Files each form under its own folder (SD-1, SD-9, SD-11). Never overwrites; stores a SHA-256 fingerprint, like proofs.
export function fileForms(dir, files, date) {
  mkdirSync(dir, { recursive: true });
  return files.map((f) => {
    const bytes = Buffer.from(f.data, "base64"), base = `${date}-${f.kind}-${String(f.name || "form").replace(/[^\w.-]+/g, "_").slice(-80)}`;
    for (let i = 1; ; i++) {
      const name = i === 1 ? base : base.replace(/(\.\w+)?$/, `-${i}$1`);
      try { writeFileSync(join(dir, name), bytes, { flag: "wx" }); return { kind: f.kind, name, type: f.type, sha256: createHash("sha256").update(bytes).digest("hex") }; }
      catch (e) { if (e.code !== "EEXIST") throw e; }
    }
  });
}
