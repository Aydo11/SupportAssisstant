// The next visit's Get ready, made by itself after a note is signed (server.js makeNext), kept as nextPrep and
// moved into Get ready when it is opened. Here: what it was made from, and what has changed on the file since.
// It is an editable preparation draft only: never a session, never a note. One per resident per planned week (auto.id).
// Pure: shared by the server, the page and the tests.
import { openItems, goalsOf } from "./timeline.js";
import { focusOptions } from "./focus.js";
import { reviewsDue } from "./review.js";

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
  const missed = (n) => n.title === "Missed visit", welfare = (n) => n.supportType === "Welfare Check";
  if (fresh.some(missed)) out.push("a missed visit");
  if (fresh.some(welfare)) out.push("a welfare check");
  if (fresh.some((n) => !missed(n) && !welfare(n))) out.push("a new note");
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
  ? `Preparation draft, updated since ${day(a.updatedSince)}: ${a.why.join(", ")}. Change anything before you use it.`
  : `Preparation draft, made by itself on ${day(a.at)} from the note of ${day(a.noteDate)}. Change anything before you use it.`);

// What happened at the visit, for the next PREPARE: copied from the signed note, never worded by the AI.
export function afterLine(n, first) {
  if (!n) return "";
  const steps = (n.nextSteps ?? []).map((x) => `${x.text}${x.who ? `, ${x.who}` : ""}${x.due ? `, by ${x.due}` : ""}`).join("; ");
  return `LAST VISIT (signed ${n.date}; prepare the next visit from it): What came out of it: ${n.outcomeText || "[NOT GIVEN]"}${n.outcomeStatus ? ` (${n.outcomeStatus.toLowerCase()})` : ""}. What ${first} did themselves: ${n.residentDid || "[NOT GIVEN]"}. Agreed next steps: ${steps || "none"}.`;
}

// ---------- Carried forward, refusals and another way (from signed notes only) ----------
const byDate = (r) => [...(r.notes ?? [])].sort((a, b) => String(a.date).localeCompare(String(b.date)));
const RETRY = /^(?:Try again|Ask again about|Ask again):\s*/i;
const firstOf = (r) => String(r.name ?? "").split(" ")[0] || "they";
const none = (t) => !String(t ?? "").trim() || /^none\.?$/i.test(String(t).trim());
// A step that did not work is not offered the same way again: a smaller way, or (said no) ask what would help instead.
const anotherWay = (step, declined, first) => (declined
  ? `Don't ask the same way again. Ask ${first} what would make "${step}" easier, or what they would like to do instead.`
  : `Try a smaller way: do the first part of "${step}" together in the visit, with ${first} leading.`);

// Each open agreed step with who, when, what got in the way, whose idea it was, and (if it did not work) another way to try.
export function carried(r) {
  const notes = byDate(r), first = firstOf(r), checks = notes.flatMap((n) => n.followUps ?? []);
  return openItems(r).map((x) => {
    const step = String(x.text).replace(RETRY, ""), fu = checks.filter((f) => f.text === x.text || f.text === step).at(-1), n = notes.find((m) => m.id === x.noteId);
    const failed = notes.some((m) => (m.actions ?? []).some((a) => a.text === step && a.status === "failed"));
    const declined = /^Ask again/i.test(x.text);
    const didnt = fu?.status === "no" ? `not done${fu.cameOf ? `: ${fu.cameOf}` : ""}` : fu?.status === "partly" ? `only partly done${fu.cameOf ? `: ${fu.cameOf}` : ""}`
      : declined ? `${first} said no last time` : RETRY.test(x.text) ? "not done last time" : failed ? "it did not work" : "";
    return { text: x.text, step, who: x.who ?? "", due: x.due ?? "", from: x.from, noteId: x.noteId ?? "", blockers: none(n?.barriers) ? "" : n.barriers,
      preference: x.idea === "theirs" ? `${first}'s own idea` : "", didnt, instead: didnt ? anotherWay(step, declined || /said no|declin|refus/i.test(didnt), first) : "" };
  });
}

// Topics the resident said they did not want to go back to, in the worker's words in a signed note, until a later note works on it.
const REFUSE = [/(?:did ?n.?t|did not|does ?n.?t|does not|do ?n.?t|do not) want to (?:talk about|revisit|go back to|discuss|look at|work on) ([^.;,]+)/gi, /asked not to (?:talk about|revisit|discuss|go back to) ([^.;,]+)/gi];
const STOP = new Set(["about", "again", "their", "there", "these", "this", "that", "with", "today", "anymore", "right", "more", "week", "next", "time"]);
const words = (t) => (String(t ?? "").toLowerCase().match(/[a-z]{4,}/g) ?? []).filter((w) => !STOP.has(w));
const overlaps = (a, b) => { const w = new Set(words(b)); return words(a).some((x) => w.has(x)); };
export function refusedTopics(r) {
  let out = [];
  for (const n of byDate(r)) {
    const worked = [...(n.risks ?? []), n.focus?.title, n.focus?.risk].filter(Boolean);
    out = out.filter((t) => !worked.some((w) => overlaps(t.text, w)));
    const text = `${n.text ?? ""} ${n.barriers ?? ""}`;
    for (const re of REFUSE) for (const m of text.matchAll(re)) out.push({ text: m[1].replace(/\s*\([^)]*\)/g, "").replace(/\s+again$/i, "").trim(), date: n.date, noteId: n.id });
  }
  return out;
}

// The focus options for Get ready: never a topic they said no to (a 5+ check-in still stays: focus.js forcedCheckIns),
// and a step that did not work comes back as another way, not the same step.
export function nextOptions(r, today) {
  const no = refusedTopics(r), tried = carried(r).filter((c) => c.didnt);
  return focusOptions(r, today).filter((o) => !no.some((t) => overlaps(t.text, `${o.title} ${o.risk}`)))
    .map((o) => (o.also && no.some((t) => overlaps(t.text, o.also)) ? (({ also, ...x }) => x)(o) : o)) // a related topic they said no to is dropped too
    .map((o) => { const c = tried.find((x) => x.text === o.title || x.step === o.title); return c ? { ...o, title: `Another way: ${c.step}`, why: `${o.why} · ${c.didnt}` } : o; });
}

// What to check on opening Get ready, each with its dated source: reviews due, an old assessment, risks with no plan,
// overdue steps, no goals in their words, and anything changed since the draft was made.
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
export function checksFor(r, today) {
  const out = [], plan = `#/residents/${r.id}/plan`, a = (r.assessments ?? []).at(-1)?.date ?? r.moveIn;
  for (const q of reviewsDue(r, today)) out.push({ text: `Quarter ${q.q} review ${q.status === "overdue" ? "overdue" : "due"}`, date: q.due, href: plan });
  if (a && daysBetween(a, today) > 90) out.push({ text: "Risk assessment not updated for over 3 months: check it is still right", date: a, href: plan });
  for (const k of r.risks ?? []) if (k.score >= 5 && !k.plan) out.push({ text: `No risk plan for ${k.name} (${k.score}/10)`, date: a, href: plan });
  for (const c of carried(r)) if (c.due && c.due < today) out.push({ text: `Overdue: ${c.step}`, date: c.from, href: c.noteId ? `#/visit/${r.id}/${c.noteId}` : "" });
  if (!goalsOf(r).length) out.push({ text: "No goals in their own words on file", date: "", href: plan });
  return out;
}

// The Get ready card: what to check, the steps carried forward (with another way where one did not work), today's activity.
// h: { esc, nice } from the page.
export function checkCard(r, p, today, { esc, nice }) {
  const src = (date, href) => (href ? ` <a class="muted" href="${esc(href)}">${date ? esc(nice(date)) : "see"}</a>` : date ? ` <span class="muted">${esc(nice(date))}</span>` : "");
  const checks = checksFor(r, today), steps = carried(r).slice(0, 5), act = p?.guide?.activity, first = firstOf(r);
  if (!checks.length && !steps.length && !act) return "";
  return `<div class="card gr-checks"><h2>Check before you go</h2>
    ${checks.length ? `<ul class="brief">${checks.map((c) => `<li class="warn-text">${esc(c.text)}${src(c.date, c.href)}</li>`).join("")}</ul>` : ""}
    ${steps.length ? `<div class="label">Carried forward</div><ul class="brief">${steps.map((c) => `<li><b>${esc(c.step)}</b> <span class="muted">· ${esc(c.who || "who?")}${c.due ? `, by ${esc(nice(c.due))}` : ""}${c.preference ? ` · ${esc(c.preference)}` : ""}</span>${src(c.from, c.noteId && `#/visit/${r.id}/${c.noteId}`)}${c.didnt && c.blockers ? `<div class="muted">Got in the way: ${esc(c.blockers)}</div>` : ""}${c.instead ? `<div><span class="warn-text">${esc(c.didnt)}.</span> ${esc(c.instead)}</div>` : ""}</li>`).join("")}</ul>` : ""}
    ${act ? `<div class="label">Today's activity</div><div><b>${esc(act.name)}</b>${act.fresh ? ` <span class="pill soft">New for ${esc(first)}</span>` : ""}</div>${act.easier ? `<div class="muted">If it's too much: ${esc(act.easier)}</div>` : ""}` : ""}</div>`;
}
