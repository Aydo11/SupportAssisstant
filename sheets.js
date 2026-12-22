// The two sheets for a resident to keep (public/supportsheet.js): make one, put it in their language, keep the PDF on their file.
// Kept apart from Proofs: a sheet Pathway made must never count as proof that a session had a result.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { TITLES, buildSheet, aiInput, applyLines, cleanSheet, problems } from "./public/supportsheet.js";
import { sheetFacts } from "./public/personal.js";
import { ORG } from "./public/growthplus.js";

// The digits in a line, whatever script they are written in (٣ is 3), in order of size: a translation may move them but not change them.
const digit = (d) => { let z = d.codePointAt(0); const c = z; while (/\p{Nd}/u.test(String.fromCodePoint(z - 1))) z--; return (c - z) % 10; };
export const digits = (t) => (String(t).match(/\p{Nd}/gu) ?? []).map(digit).sort().join("");

export function sheetRoutes({ routes, residents, store, state, save, view, bad, ask, propOf, todayIso, proofDir, sha256 }) {
  const kindOf = (b) => (TITLES[b.kind] ? b.kind : bad("Pick which sheet to make."));
  const whoOf = (r) => ({ first: r.name.split(" ")[0], staff: [r.worker, ...store._staff.map((s) => s.name)].filter(Boolean), others: residents.filter((x) => x.id !== r.id).map((x) => x.name) });
  const lastOf = (r, kind) => (state(r.id).sheets ?? []).findLast((x) => x.kind === kind);

  const make = (r, kind) => { const { others, staff } = whoOf(r); return buildSheet(kind, view(r), { today: todayIso(), others, staff, provider: propOf(r)?.managingAgent || ORG, phone: store._staff.find((s) => s.name === r.worker)?.phone ?? "", office: store._settings.officePhone ?? "", last: lastOf(r, kind)?.sheet }); };

  // A new sheet for the worker to check. Nothing is saved. Every fact is worked out in code; one small AI call may reword the short lines.
  routes["POST /api/sheet"] = async (r, b) => {
    const kind = kindOf(b), who = whoOf(r), made = make(r, kind);
    let out = { sheet: made, used: 0, failed: 0 };
    if (kind === "summary") try { out = applyLines(made, await ask("SHEET", aiInput(made)), who); } catch { /* no AI, or not allowed for this file: the lines code made stay */ }
    delete out.sheet.facts;
    return { ...out, version: (state(r.id).sheets ?? []).filter((x) => x.kind === kind).length + 1 };
  };

  // The sheet's words in the language on their file. The AI only translates; a line whose numbers changed stays in English.
  routes["POST /api/sheet/lang"] = async (r, b) => {
    const language = sheetFacts(view(r)).language, lines = (Array.isArray(b.lines) ? b.lines : []).slice(0, 160).map((x) => String(x ?? "").replace(/\s+/g, " ").trim().slice(0, 300)).filter(Boolean);
    if (!language) bad("There is no other language on this file.");
    if (!lines.length) bad("There is nothing to translate.");
    const h = await ask("HANDOUT", `RESIDENT: ${r.name.split(" ")[0]}\nTODAY'S FOCUS: a summary sheet to keep\nALSO IN: ${language}\nREAD BACK (translate only: one section, these lines in this order, same meaning, add nothing):\n${lines.map((l) => `- ${l}`).join("\n")}`);
    const out = (h.translation?.sections ?? []).flatMap((x) => x.lines ?? []).map((x) => String(x ?? "").trim());
    if (out.length !== lines.length || out.some((x) => !x)) throw Object.assign(new Error(`It could not be put into ${language} just now. Use the English sheet, or an interpreter.`), { status: 503 });
    return { language, lines: lines.map((l, i) => (digits(l) === digits(out[i]) ? out[i].slice(0, 600) : l)) };
  };

  // Keep the checked sheet: the PDF as handed over, and its words. Each save is a new version; nothing is ever overwritten.
  routes["POST /api/sheet/save"] = (r, b, _, me) => {
    const kind = kindOf(b.sheet ?? {}), sheet = cleanSheet(b.sheet), refused = problems(sheet, whoOf(r)).filter((p) => p.why !== "others");
    if (refused.length) bad(`This line can't go on a paper sheet, because someone else may read it: "${refused[0].text}". Change it or take it off.`);
    if (typeof b.data !== "string" || b.data.length * 0.75 > 10e6) bad("The PDF is over 10 MB. Try again.");
    const bytes = Buffer.from(b.data, "base64"), at = new Date().toISOString(), list = (state(r.id).sheets ??= []), v = list.filter((x) => x.kind === kind).length + 1;
    if (bytes.subarray(0, 5).toString("latin1") !== "%PDF-") bad("That is not a PDF. Try again.");
    const language = b.lang ? sheetFacts(view(r)).language : "", name = `${TITLES[kind]} - ${at.slice(0, 10)} - version ${v}.pdf`, file = `${at.replace(/[:.]/g, "-")}-${name}`;
    mkdirSync(proofDir(r.id), { recursive: true });
    writeFileSync(join(proofDir(r.id), file), bytes, { flag: "wx" }); // wx: fail rather than overwrite
    const rec = { id: `s${list.length + 1}`, kind, v, name, file, type: "application/pdf", at, by: me.name, sha256: sha256(bytes), ...(make(r, kind).concern && { concern: true }), ...(language && { language }), sheet };
    list.push(rec);
    save();
    return rec;
  };
}
