// The next visit's Get ready, made by itself after a note is signed (server.js makeNext), kept as nextPrep and
// moved into Get ready when it is opened. Here: what it was made from, and what has changed on the file since.
// Pure: shared by the server, the page and the tests.

// The parts of the file a prep depends on. A new note or welfare check is found by its time (createdAt after the prep).
export const prepSig = (r) => ({
  risks: (r.risks ?? []).map((k) => `${k.name}:${k.score}`).join("|"),
  done: (r.actionEvents ?? []).filter((e) => e.status === "done").length,
  plan: r.roadmap ? `${r.roadmap.start ?? ""}:${r.roadmap.versions?.length ?? 0}` : "",
});

// Why a made prep is out of date, in plain words. [] when it is still right.
export function staleWhy(p, r) {
  const a = p?.auto;
  if (!a?.sig) return [];
  const now = prepSig(r), out = [], fresh = (r.notes ?? []).filter((n) => (n.createdAt ?? "") > a.at);
  if (fresh.some((n) => n.supportType === "Welfare Check")) out.push("a welfare check");
  if (fresh.some((n) => n.supportType !== "Welfare Check")) out.push("a new note");
  if (now.risks !== a.sig.risks) out.push("a risk score changed");
  if (now.done > a.sig.done) out.push("a next step was marked done");
  if (now.plan !== a.sig.plan) out.push("the plan week was changed");
  return out;
}

// "ready", "stale" or "busy" (being made now) for the Today and profile pills; "" when there is none.
export const nextState = (r) => (r.nextBusy ? "busy" : r.nextPrep ? (staleWhy(r.nextPrep, r).length ? "stale" : "ready") : "");
export const NEXT_PILL = { ready: "Next visit ready", stale: "Next visit: out of date", busy: "Preparing next visit…" };

const day = (iso) => (iso ? new Date(`${String(iso).slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) : "");
// The small line on Get ready: when it was made and from which note, or what it was updated for.
export const madeLine = (a) => (!a ? "" : a.updatedSince
  ? `Updated since ${day(a.updatedSince)}: ${a.why.join(", ")}.`
  : `Made by itself on ${day(a.at)} from the note of ${day(a.noteDate)}.`);

// What happened at the visit, for the next PREPARE: copied from the signed note, never worded by the AI.
export function afterLine(n, first) {
  if (!n) return "";
  const steps = (n.nextSteps ?? []).map((x) => `${x.text}${x.who ? `, ${x.who}` : ""}${x.due ? `, by ${x.due}` : ""}`).join("; ");
  return `LAST VISIT (signed ${n.date}; prepare the next visit from it): What came out of it: ${n.outcomeText || "[NOT GIVEN]"}${n.outcomeStatus ? ` (${n.outcomeStatus.toLowerCase()})` : ""}. What ${first} did themselves: ${n.residentDid || "[NOT GIVEN]"}. Agreed next steps: ${steps || "none"}.`;
}
