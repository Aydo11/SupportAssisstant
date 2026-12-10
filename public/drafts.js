// Drafts of an open session: the typed answers, saved on this device and on the server as the worker goes. Pure, so it can be tested.
// A draft is not a note: it is never signed, counted or audited, and it goes when the note is signed or the session is closed.

// This device's copy (local: the saved answers, with _at = when last typed, in ms) against the server's ({ at: ISO, data }).
// The one typed last wins. push: this device has typing the server has not got yet (e.g. typed with no signal).
export function pickDraft(local = {}, server = null) {
  const l = Number(local._at) || 0, s = server ? Date.parse(server.at) || 0 : 0;
  if (s > l) return { use: "server", data: { ...server.data, _at: s } };
  return { use: "local", data: local, push: l > s };
}

// "just now", "2 min ago", "3 hours ago", "2 days ago".
export function ago(at, now = Date.now()) {
  const m = Math.floor((now - (typeof at === "number" ? at : Date.parse(at))) / 6e4);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  if (m < 1440) { const h = Math.floor(m / 60); return `${h} hour${h > 1 ? "s" : ""} ago`; }
  const d = Math.floor(m / 1440);
  return `${d} day${d > 1 ? "s" : ""} ago`;
}

// The draft as plain text for a LATE ENTRY, so nothing typed is lost after 48 hours. The worker checks and edits it before saving.
export function lateText(d = {}, questions = []) {
  const s = (k) => String(d[k] ?? "").trim();
  return [...questions.map((q, i) => (s(`q${i}`) ? `${q.text ?? q}: ${s(`q${i}`)}` : "")),
    s("sum") && `What we did: ${s("sum")}`, s("rdid") && `What they did themselves: ${s("rdid")}`,
    s("outcome") && `What came out of it: ${s("outcome")}`, s("words") && `In their words: "${s("words")}"`]
    .filter(Boolean).join("\n");
}

// Has anything been typed or ticked? (Only the bookkeeping keys starting with _ means nothing.)
export const hasTyping = (d = {}) => Object.entries(d).some(([k, v]) => !k.startsWith("_") && (Array.isArray(v) ? v.length : typeof v === "object" ? v && Object.keys(v).length : String(v ?? "").trim()));
