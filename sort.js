// Drop-anything sorter: the AI reads one file and says whose it is, which folder and what it is.
// This checks that reply against the residents on file. Nothing is saved here: the worker confirms first.
import { TYPES, typeOf } from "./public/formtypes.js";
export const SORT_FOLDERS = Object.keys(TYPES);

const clean = (v, max = 80) => String(v ?? "").replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const low = (v) => String(v ?? "").toLowerCase().replace(/[^a-z ]/g, "").trim();

// Whose file: an exact full-name match first, then a unique first-name match. Anything else is left for the worker.
export function matchResident(name, residents) {
  const n = low(name);
  if (!n) return null;
  const full = residents.filter((r) => low(r.name) === n);
  if (full.length === 1) return full[0];
  const firsts = residents.filter((r) => low(r.name).split(" ")[0] === n.split(" ")[0]);
  return firsts.length === 1 ? firsts[0] : null;
}

export function checkSort(ai, file, residents, today) {
  const r = matchResident(ai?.residentName, residents);
  // The type the reader found from the content; a code it saw is a fallback. Never refused for an unfamiliar code.
  const set = r ? r.formSet ?? "" : null, folder = typeOf(ai?.folder, set) ?? typeOf(ai?.code, set) ?? "proof", code = clean(ai?.code, 20);
  const type = clean(ai?.docType, 40) || "Document";
  const date = /^\d{4}-\d{2}-\d{2}$/.test(ai?.docDate ?? "") && ai.docDate <= today ? ai.docDate : "";
  const ext = (String(file.name).match(/\.(pdf|png|jpe?g|webp)$/i)?.[0] ?? "").toLowerCase();
  const warnings = (Array.isArray(ai?.warnings) ? ai.warnings : []).map((w) => clean(w, 160)).filter(Boolean).slice(0, 4);
  if (ai?.residentName && !r) warnings.unshift(`The file names "${clean(ai.residentName, 60)}", who is not a resident on file: pick who it belongs to.`);
  return {
    file: clean(file.name, 120), residentId: r?.id ?? "", folder, code, type, date,
    name: r ? `${r.name} - ${type} - ${date || today}${ext}` : "",
    reason: clean(ai?.reason, 200), warnings,
  };
}
