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

// ---------- Evidence: what a photo or file shows, the step it helps show, and what was told or seen with no file ----------
export const PROOF_SHOWS = ["Appointment confirmation", "Referral acknowledgement", "Letter or document", "Photo of what we did"];
// steps: this visit's step titles. Anything not on these lists is dropped, so a file never says it shows more than was tapped.
export const cleanTags = (x, steps = []) => ({ ...(PROOF_SHOWS.includes(x?.shows) && { shows: x.shows }), ...(steps.includes(x?.step) && { step: x.step }) });
export const cleanAbout = (list, { steps = [], files = [] } = {}) => (Array.isArray(list) ? list : []).slice(0, 40).filter((x) => files.includes(x?.file)).map((x) => ({ file: x.file, ...cleanTags(x, steps) })).filter((x) => x.shows || x.step);
export const tagsLine = (x) => [x.shows && `Shows: ${x.shows.toLowerCase()}`, x.step && `Step: ${str(x.step, 200)}`].filter(Boolean).join(" · ");
export const proofSays = (name, x) => `${name} ${x.shows ? `shows: ${x.shows.toLowerCase()}` : "was taken"}${x.step ? `${x.shows ? "," : ""} for the step: ${str(x.step, 200)}` : ""}`;
// Their own report or the worker's own eyes. Never proof: a visit with only these still counts as talk only.
export const EVID_KINDS = { told: (first) => `${first} told me`, saw: () => "I saw it" };
const EVID_SAY = { told: "their own report, no file", saw: "seen by the worker, no file" };
export const cleanEvidence = (list, steps = []) => (Array.isArray(list) ? list : []).slice(0, 10).map((x) => ({ kind: x?.kind, step: steps.includes(x?.step) ? x.step : "", what: str(x?.what, 200) })).filter((x) => Object.hasOwn(EVID_KINDS, x.kind ?? "") && (x.step || x.what));
export const evidLine = (first, x) => `${EVID_KINDS[x.kind](first)}${x.what ? `: ${x.what.replace(/[.\s]+$/, "")}` : ""} (${EVID_SAY[x.kind]}${x.step ? `; step: ${str(x.step, 200)}` : ""})`;
export const evidMissing = (x) => (!EVID_KINDS[x.kind] ? "Tap how you know." : !x.step && !str(x.what, 200) ? "Tap a step, or say what it was in a few words." : "");

// The chips, shared by the session screen and the write-up. p: a saved or waiting file in the draft. Tap again to take one off.
const chipRow = (label, attr, list, on, esc) => `<div class="label">${label} <span class="muted">(optional)</span></div><div class="chips tap" role="group" aria-label="${label}">${list.map((x) => `<button type="button" class="chip" ${attr}="${esc(x)}" aria-pressed="${on === x}">${esc(x)}</button>`).join("")}</div>`;
export const tagsHtml = (p, steps, esc) => `<div class="stack" data-tags="${esc(p.key ?? p.file)}">${chipRow("What does it show?", "data-shows", PROOF_SHOWS, p.shows, esc)}${chipRow("Which step does it help show?", "data-supports", steps, p.step, esc)}</div>`;
export const wireTags = (root, saved, done) => root.querySelectorAll("[data-tags] .chip").forEach((b) => (b.onclick = () => {
  const key = b.closest("[data-tags]").dataset.tags, p = [...(saved.proofFiles ?? []), ...(saved.proofQueued ?? [])].find((x) => (x.key ?? x.file) === key), a = "shows" in b.dataset ? "shows" : "supports", k = a === "shows" ? a : "step";
  if (!p) return;
  if (p[k] === b.dataset[a]) delete p[k]; else p[k] = b.dataset[a];
  b.parentElement.querySelectorAll(".chip").forEach((x) => x.setAttribute("aria-pressed", String(p[k] === x.dataset[a])));
  saved.store(); done?.();
}));
