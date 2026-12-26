// Profile photos: the rules, shared by the server, the browser and the tests. Pure functions, no files.
// A photo log is append-only: { op: "upload" | "remove" | "withdraw", at, by, file?, type?, consentBy?, consentAt? }.
// Nothing is deleted: removing a photo or withdrawing consent only hides it.

export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const PHOTO_MAX = 5 * 1024 * 1024;
const EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

// The type is checked from the file's first bytes, not only the name or the browser's word for it.
const sniff = (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? "image/jpeg"
  : b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 ? "image/png"
  : String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP" ? "image/webp" : "";

// The same for any upload. A PDF may have a few stray bytes before its mark; a Word file is a zip.
export const isReally = (type, b) => type === "application/pdf" ? String.fromCharCode(...b.slice(0, 1024)).includes("%PDF")
  : type.startsWith("image/") ? sniff(b) === type : b[0] === 0x50 && b[1] === 0x4b;

// bytes: Uint8Array (a Buffer on the server). Returns the file extension, or throws a plain-English 400.
export function checkPhoto(type, bytes) {
  const bad = (m) => { throw Object.assign(new Error(m), { status: 400 }); };
  if (!PHOTO_TYPES.includes(type)) bad("Use a JPEG, PNG or WebP photo.");
  if (!bytes?.length) bad("The photo is empty.");
  if (bytes.length > PHOTO_MAX) bad("The photo is over 5 MB.");
  if (sniff(bytes) !== type) bad("That file is not the photo type it says it is.");
  return EXT[type];
}

// The photo on show: the latest upload, unless it was removed or consent was withdrawn after it.
export function currentPhoto(log = []) {
  const i = log.findLastIndex((e) => e.op === "upload");
  return i >= 0 && !log.slice(i + 1).some((e) => e.op === "remove" || e.op === "withdraw") ? log[i] : null;
}

// The RSL sees anonymised records: initials only, never a photo.
export const canSeePhotos = (role) => !!role && role !== "rsl";

// What GET /api/photo answers. Only the photo on show is served, so a hidden or replaced one is never sent.
export function photoRequest(log, { file, as }) {
  if (!canSeePhotos(as)) return { status: 403 };
  const p = currentPhoto(log);
  return p && p.file === file ? { status: 200, photo: p } : { status: 404 };
}
