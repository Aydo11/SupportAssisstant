// File metadata shared by the server, the browser and the tests. Pure functions, no DOM.
import { TYPES, READ_TYPES, savedType, formLabel, builtIn, DEFAULT_SETS } from "./formtypes.js";
// One folder per form type. Old folder names ("SD-9", "Proofs") still map to theirs.
export const FOLDERS = Object.keys(TYPES);
export const folderName = (k, set) => (k === "proof" ? "Proofs" : formLabel(k, set));

// A Word file's type, and a file's type by its name when the browser does not say.
export const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
export const fileType = (f) => f.type || (/\.docx$/i.test(f.name) ? DOCX : "");
// "Concept Housing SD-9, Your Risk Assessment": which provider's form a file was recognised as (formpack.js).
export const knownName = (f) => (f.known ? `${f.known.provider} ${f.known.code}, ${f.known.title}` : "");

// A form for staff eyes only: marked when it was recognised, or its name says so ("staff only", or its code when the words were not recognised). It is never proof of a session
// and never goes in a copy for the resident. One code can be another provider's ordinary form, so the resident's own set is read first.
export function staffOnly(f, set) {
  const name = String(f.name ?? ""), code = (c) => builtIn(set, c) ?? Object.keys(DEFAULT_SETS).map((id) => builtIn(id, c)).find((x) => x?.staff);
  return !!f.staff || /staff[\W_]*(?:eyes[\W_]*)?only/i.test(name) || !f.known && [...name.matchAll(/(?<![a-z0-9])[a-z]{2}[-_ ]?\d+(?!\d)/gi)].some(([c]) => !!code(c)?.staff);
}
export const STAFF_LABEL = "STAFF ONLY";
// The same resident without those files: what any copy is made from, unless staff ask for the staff copy.
export const noStaffFiles = (r) => ({ ...r, proofs: (r.proofs ?? []).filter((f) => !f.staff), files: (r.files ?? []).filter((f) => !f.staff) });
export const staffFiles = (r) => [...(r.files ?? []), ...(r.proofs ?? [])].filter((f) => f.staff);

// Move and link never touch the file itself: each is stored as an event (who, when) and the latest one wins,
// so the full history stays on record.
export function withEvents(f, events = []) {
  const mine = events.filter((e) => e.key === f.key);
  const last = (k) => mine.findLast((e) => e[k] !== undefined)?.[k];
  // A person who moved a recognised file knows better than the check: it is then only what they said it is.
  return { ...f, ...(f.known && last("folder") && { covers: [], extra: false }), folder: savedType(last("folder") ?? f.folder) ?? "proof", noteId: last("noteId") ?? f.noteId ?? null, history: mine };
}

// extra: filed in the folder, but not the signed paper itself (a provider form they chose not to sign, or one that only goes with it).
const counts = (f) => !f.extra;
// covers: other kinds of form the same paper also is (a referral form with a risk assessment inside).
export const isForm = (f, k) => (counts(f) && savedType(f.folder) === k) || !!f.covers?.includes(k);

export const kindOf = (f) => (["needs", "risk", "plan", "review"].includes(savedType(f.folder)) ? "form"
  : /letter/i.test(f.name) ? "letter"
  : /^image\//.test(f.type ?? "") || /\.(png|jpe?g|webp)$/i.test(f.name) ? "image" : "pdf");

// What is missing on a file for getting a visit ready, in plain words (the server puts it on each resident as needsInfo).
// s: { unread: forms uploaded that could not be read ({ date, names }), pending: forms read and waiting to be checked }.
const onFile = (t) => !!String(t ?? "").trim() && !/^No .+ on file yet\.$/.test(String(t).trim()); // residents.js newResident
export function visitNeeds(r, files = [], { unread = null, pending = null } = {}) {
  const has = (k) => onFile(r.documents?.[k]) || files.some((f) => isForm(f, k));
  return [!has("risk") && !(r.risks ?? []).length && "no risk assessment", !has("plan") && !(r.goals ?? []).length && "no support plan",
    unread && `a document could not be read: ${unread.names.join(", ")}`,
    pending && (pending.blocked ? "the uploaded forms can't be used: check them in Files" : "uploaded forms waiting for you to check")].filter(Boolean);
}

// What a resident's file still needs: the tenancy papers and the three signed forms, named in the resident's provider's codes.
export function missing(r, files, fmt = (d) => d) {
  const inFolder = (k) => files.find((f) => isForm(f, k));
  const paper = (k, fact, okText, need) => ({ label: formLabel(k, r.formSet), ok: !!fact || !!inFolder(k), text: fact ? okText : inFolder(k) ? inFolder(k).name : need });
  return [
    paper("licence", r.tenancy?.licenceSigned, `Signed ${fmt(r.tenancy?.licenceSigned ?? "")}`, "Still needed: the signed licence"),
    paper("hb", r.hbClaim, r.hbClaim ? `${r.hbClaim.name}, from ${fmt(r.hbClaim.from)}` : "", "Still needed: the Housing Benefit claim"),
    ...READ_TYPES.map((k) => ({ label: formLabel(k, r.formSet), ok: !!inFolder(k), text: inFolder(k) ? inFolder(k).name : `Still needed: the signed ${formLabel(k, r.formSet).replace(/^./, (c) => c.toLowerCase())}` })),
  ];
}
