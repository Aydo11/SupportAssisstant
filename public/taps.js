// Referrals and appointments picked with taps on the write-up. Pure: the page, the server and the tests share it.
// What was sent is an action that waits for an answer. It is never written as something that came out of the visit.
const str = (x, n) => String(x ?? "").replace(/["“”]/g, "").replace(/\s+/g, " ").trim().slice(0, n);

export const REF_KINDS = { Referral: "to", Appointment: "with", Application: "to", Call: "to" };
export const REF_STATUS = { sent: "Sent", waiting: "Waiting to hear", confirmed: "Confirmed", notsent: "Not sent yet" };
// Only whole rows with a known kind and status; the same one twice counts once.
export function cleanReferrals(list) {
  const seen = new Set();
  return (Array.isArray(list) ? list : []).slice(0, 10).map((x) => ({ kind: x?.kind, agency: str(x?.agency, 80), status: x?.status }))
    .filter((x) => { const k = `${x.kind}|${x.agency.toLowerCase()}`; return Object.hasOwn(REF_KINDS, x.kind ?? "") && Object.hasOwn(REF_STATUS, x.status ?? "") && x.agency && !seen.has(k) && seen.add(k); });
}
// What is missing on a row being added, in plain words. "" when it is whole.
export const refMissing = (x) => (!REF_KINDS[x.kind] ? "Tap what it is." : !str(x.agency, 80) ? "Say who it is with." : !REF_STATUS[x.status] ? "Tap how it stands." : "");
const STANDS = { // how it stands, in words that fit the kind
  sent: { Call: "made, waiting to hear", Appointment: "asked for, waiting to hear" }, notsent: { Call: "not made yet", Appointment: "not asked for yet" } };
export const refName = (x) => `${x.kind} ${REF_KINDS[x.kind]} ${x.agency}`;
export const refLine = (x) => `${refName(x)}: ${STANDS[x.status]?.[x.kind] ?? { sent: "sent, waiting to hear", waiting: "waiting to hear", confirmed: "confirmed", notsent: "not sent yet" }[x.status]}`;
// As the note's actions. Only a confirmed one is done; the rest stay open, and openItems brings them back next visit with this question.
export const refActions = (list) => cleanReferrals(list).map((x) => ({ text: refLine(x), status: x.status === "confirmed" ? "done" : "pending", ref: x.status, agency: x.agency,
  ...(x.status !== "confirmed" && { ask: x.status === "notsent" ? `We had not sorted the ${x.kind.toLowerCase()} ${REF_KINDS[x.kind]} ${x.agency} last time. Do you still want it?` : `Last time we were waiting to hear about the ${x.kind.toLowerCase()} ${REF_KINDS[x.kind]} ${x.agency}. Have you heard anything?` }) }));
export const REF_PILL = { sent: "Waiting to hear", waiting: "Waiting to hear", confirmed: "Confirmed", notsent: "Still to do" };
