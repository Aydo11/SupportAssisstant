// The offline copy on this phone (IndexedDB): a support worker's own residents from the last time they were online, so Get ready
// and a session work with no signal, and proof photos waiting to be sent. Workers only: never a manager's, auditor's or RSL's view.
// Everything here is deleted on sign-out, when someone else signs in on this phone, and once the copy is older than KEEP_MS.
export const KEEP_MS = 12 * 36e5; // the same as a sign-in (auth.js SESSION_MS): an old copy is not opened without signing in again
const DB = "pathway-offline";
const open = () => new Promise((ok, no) => {
  const q = indexedDB.open(DB, 1);
  q.onupgradeneeded = () => { q.result.createObjectStore("copy"); q.result.createObjectStore("photos"); };
  q.onsuccess = () => ok(q.result);
  q.onerror = () => no(q.error);
});
const run = async (store, mode, fn) => {
  const db = await open();
  return new Promise((ok, no) => {
    const t = db.transaction(store, mode), q = fn(t.objectStore(store));
    t.oncomplete = () => { db.close(); ok(q?.result); };
    t.onerror = () => { db.close(); no(t.error); };
  });
};
export const getCopy = (key) => run("copy", "readonly", (s) => s.get(key)).catch(() => null);
export const putCopy = (key, data) => run("copy", "readwrite", (s) => s.put({ at: Date.now(), data }, key)).catch(() => {});
// Proof photos taken with no signal: { key, id (resident), name, type, data (base64), takenAt (ms) }, sent when the signal is back.
export const queuePhoto = (p) => run("photos", "readwrite", (s) => s.put(p, p.key));
export const queuedPhotos = () => run("photos", "readonly", (s) => s.getAll()).catch(() => []);
export const dropPhoto = (key) => run("photos", "readwrite", (s) => s.delete(key));
export const wipe = () => new Promise((ok) => { const q = indexedDB.deleteDatabase(DB); q.onsuccess = q.onerror = q.onblocked = () => ok(); });

// Someone else is signing in on this phone: the residents' copy, waiting photos and typed drafts all go.
export async function clearStaff() {
  await wipe();
  for (const k of Object.keys(localStorage)) if (/^sess-/.test(k)) localStorage.removeItem(k);
}
// Has a worker typed something, or taken a photo, on this phone that Pathway has not had yet?
export async function staffUnsent() {
  for (const k of Object.keys(localStorage)) if (/^sess-/.test(k)) { try { const d = JSON.parse(localStorage.getItem(k)); if (d._dirty || d._offStart) return true; } catch { /* not a draft */ } }
  return (await queuedPhotos()).length > 0;
}

// What is kept of each resident: their own (key worker, or a session they have open), the profile, risks, Get ready (the next visit's, made by itself, too) and
// the last few sessions. Files, proofs, record requests, forms and older notes stay on the server.
export const LAST_NOTES = 5;
export function offlineCopy(list = [], me = {}) {
  return list.filter((r) => r.worker === me.name || r.session?.worker === me.name).map((r) => {
    const notes = (r.notes ?? []).slice(-LAST_NOTES), ids = new Set(notes.map((n) => n.id));
    return { ...r, prep: r.prep ?? r.nextPrep ?? null, notes, analyses: Object.fromEntries(Object.entries(r.analyses ?? {}).filter(([k]) => ids.has(k))),
      proofs: (r.proofs ?? []).filter((p) => ids.has(p.noteId)).map(({ name, date, noteId, folder }) => ({ name, date, noteId, folder })),
      files: [], requests: [], assessments: [], documents: { plan: r.documents?.plan }, photo: null }; // the support plan: its goals are asked in the session
  });
}
