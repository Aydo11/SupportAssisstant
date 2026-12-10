// File metadata shared by the server, the browser and the tests. Pure functions, no DOM.
export const FOLDERS = ["SD-1", "SD-9", "SD-11", "Proofs"];
export const FOLDER_NAMES = { "SD-1": "SD-1 needs assessment", "SD-9": "SD-9 risk assessment", "SD-11": "SD-11 support plan", Proofs: "Proofs" };

// Move and link never touch the file itself: each is stored as an event (who, when) and the latest one wins,
// so the full history stays on record.
export function withEvents(f, events = []) {
  const mine = events.filter((e) => e.key === f.key);
  const last = (k) => mine.findLast((e) => e[k] !== undefined)?.[k];
  return { ...f, folder: last("folder") ?? f.folder ?? "Proofs", noteId: last("noteId") ?? f.noteId ?? null, history: mine };
}

export const kindOf = (f) => (FOLDERS.slice(0, 3).includes(f.folder) ? "form"
  : /letter/i.test(f.name) ? "letter"
  : /^image\//.test(f.type ?? "") || /\.(png|jpe?g|webp)$/i.test(f.name) ? "image" : "pdf");

// What a resident's file still needs: the tenancy papers and the three signed forms.
export function missing(r, files, fmt = (d) => d) {
  const inFolder = (k) => files.find((f) => f.folder === k);
  return [
    { label: "Licence", ok: !!r.tenancy?.licenceSigned, text: r.tenancy?.licenceSigned ? `Signed ${fmt(r.tenancy.licenceSigned)}` : "Still needed: the signed licence" },
    { label: "HB claim", ok: !!r.hbClaim, text: r.hbClaim ? `${r.hbClaim.name}, from ${fmt(r.hbClaim.from)}` : "Still needed: the Housing Benefit claim" },
    ...FOLDERS.slice(0, 3).map((k) => ({ label: k, ok: !!inFolder(k), text: inFolder(k) ? inFolder(k).name : `Still needed: the signed ${FOLDER_NAMES[k]}` })),
  ];
}
