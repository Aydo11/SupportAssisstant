// Staff action plans: a manager, auditor or admin turns a worker audit into a short plan, sends it, the worker marks
// each action done with a note, and someone else signs it off. Pure functions shared by the server, the browser and
// the tests. Plans are kept per worker, oldest first; only the last one can be active. Older plans stay, as finished.
import { habitExamples, wordExamples, topVague } from "./wording.js";

const DAY = 864e5;
export const addDays = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const str = (v, max) => String(v ?? "").trim().slice(0, max);
const bad = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };
const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d ?? "");
export const LEADS = ["manager", "auditor", "admin"];

// ---------- The first draft, from the worker audit and the note wording check ----------
// What to do, and how it is checked, for each kind of audit finding (workeraudit.js findingsFrom codes).
const FINDING = {
  copied: ["Write each note fresh for that session", "No copied text in your notes at the next worker audit."],
  redFile: ["Bring your RED files up to standard", "Each of these files is AMBER or GREEN at its next audit."],
  overdue: ["Close or update your overdue actions", "No overdue actions on your residents' files."],
  riskGap: ["Have a session on each high risk at least every 14 days", "Every risk scored 5 or more has a session in the last 14 days."],
  batch: ["Write each note on the day of the session", "No day with 4 or more notes written at once."],
  late: ["Write notes on the day, not later", "At least 8 in 10 notes written on the day."],
  talkOnly: ["Keep proof of what changed in each session", "Proof saved for most sessions at the next worker audit."],
  noNextStep: ["End each session with a next step, who and by when", "Every note ends with a dated next step."],
};
// Note wording habits (wording.js TOP keys): the habit's name and how it is checked.
const HABIT = {
  vague: (rep) => `Write what changed, not '${topVague(rep)}'`,
  quote: () => "Quote the resident's own words in each note",
  result: () => "Write a result you can check, not 'understanding'",
  plans: () => "Write what happened, not what is planned",
  short: () => "Give enough detail for the length of the session",
  judging: () => "Describe what happened, not a label like 'rude'",
  copied: () => "Write each note fresh, in new words",
  specific: () => "Name the form, call, website or service you used",
  next: () => "End each note with a dated next step",
};
const DUE = { Critical: 7, High: 14 };

// actions: [{ text, why, due, check, examples? }], audit findings first (worst first), then up to 3 wording habits.
export function draftPlan(audit, rep, today) {
  const out = [], seen = new Set();
  for (const f of (audit?.findings ?? []).slice(0, 3)) { // the audit's "Your top 3 to fix"
    const [text, check] = FINDING[f.code] ?? [f.title, `"${f.title}" is gone at the next worker audit.`];
    if (seen.has(text)) continue;
    seen.add(text);
    out.push({ text, why: `${f.title}: ${f.detail}`, due: addDays(today, DUE[f.severity] ?? 21), check, examples: f.evidence.slice(0, 2).map((e) => ({ before: e.text, after: "", fill: false })), from: f.severity });
  }
  for (const t of rep?.top3 ?? []) {
    if (!HABIT[t.key] || (t.key === "copied" && seen.has(FINDING.copied[0])) || (t.key === "next" && seen.has(FINDING.noNextStep[0]))) continue; // already on the plan from the audit
    out.push({ text: HABIT[t.key](rep), why: `${t.notes} of your ${rep.count} notes: ${t.problem}. ${t.fix}`, due: addDays(today, 28),
      check: `The note wording check on your next 5 notes (now ${t.notes} of ${rep.count} notes have this).`, examples: habitExamples(rep, t.key), from: "Wording" });
  }
  const words = rep ? wordExamples(rep) : [];
  if (words.length && out.filter((x) => x.from === "Wording").length < 3) out.push({ text: "Use plain words and check spelling", why: `${rep.mistakesTotal} writing mistakes or jargon words in your notes.`,
    due: addDays(today, 28), check: "No jargon or spelling mistakes in your next 5 notes.", examples: words, from: "Wording" });
  return out;
}

// ---------- Saving ----------
// The actions as the lead left them, checked before anything is saved.
export function cleanActions(list, today) {
  const acts = (Array.isArray(list) ? list : []).slice(0, 12).map((a, i) => ({ id: `a${i + 1}`, text: str(a?.text, 200), why: str(a?.why, 600), due: str(a?.due, 10), check: str(a?.check, 300),
    examples: (Array.isArray(a?.examples) ? a.examples : []).slice(0, 2).map((x) => ({ before: str(x?.before, 400), after: str(x?.after, 400), fill: !!x?.fill, date: str(x?.date, 10), resident: str(x?.resident, 80) })).filter((x) => x.before) }));
  if (!acts.length) bad("Add at least one action.");
  for (const a of acts) {
    if (!a.text) bad("Every action needs words to say what to do.");
    if (!isDate(a.due)) bad(`Give "${a.text.slice(0, 40)}" a due date.`);
    if (a.due < today) bad(`"${a.text.slice(0, 40)}" is due in the past. Pick today or a later date.`);
  }
  return acts;
}
// The plan that is still going: the last one, unless it was signed off or replaced.
export const activePlan = (plans = []) => { const p = plans.at(-1); return p && !p.signedOff && !p.endedAt ? p : null; };

// send / done / signoff. plans: this worker's list (changed in place). me: { name, role }. Returns what was added or changed.
// Who may do it (their team) is checked by the caller; the rules about the plan itself are here.
export function planOp(plans, b, me, today, now = new Date().toISOString()) {
  if (b.op === "send") {
    if (!LEADS.includes(me.role)) bad("Only a manager, auditor or admin can send an action plan.", 403);
    if (b.worker === me.name) bad("You cannot make an action plan for yourself. Someone else must do it.");
    const actions = cleanActions(b.actions, today), old = activePlan(plans);
    if (old) Object.assign(old, { endedAt: now, ended: "Replaced by a new plan" });
    const p = { id: `p${plans.length + 1}`, worker: b.worker, by: me.name, at: now, weeks: Number(b.weeks) || 8, actions, events: [] };
    plans.push(p);
    return p;
  }
  const p = activePlan(plans);
  if (!p) bad("There is no action plan going at the moment.");
  if (b.op === "done") {
    if (me.name !== p.worker) bad("Only the person the plan is for can mark their actions done.", 403);
    const a = p.actions.find((x) => x.id === b.action), note = str(b.note, 300);
    if (!a) bad("That action is not on the plan.");
    if (p.events.some((e) => e.action === a.id)) bad("That action is already marked done.");
    if (!note) bad("Say in a few words what you did, so your manager can check it.");
    const e = { action: a.id, status: "done", note, by: me.name, at: now };
    p.events.push(e);
    return e;
  }
  if (b.op === "signoff") {
    if (!LEADS.includes(me.role)) bad("Only a manager, auditor or admin can sign off an action plan.", 403);
    if (me.name === p.worker) bad("This is your own plan, so someone else must sign it off.");
    if (planView(p, today).done < p.actions.length) bad("Every action must be done before the plan is signed off.");
    p.signedOff = { by: me.name, at: now, note: str(b.note, 300) };
    return p;
  }
  bad("Unknown action.");
}

// ---------- Where it stands ----------
// Each action: done (with the worker's note and when), overdue (past its due date) or open.
export function planView(p, today) {
  const actions = p.actions.map((a) => {
    const e = p.events.find((x) => x.action === a.id);
    return { ...a, status: e ? "done" : a.due < today ? "overdue" : "open", note: e?.note ?? "", doneAt: e?.at ?? "" };
  });
  const done = actions.filter((a) => a.status === "done").length, overdue = actions.filter((a) => a.status === "overdue").length;
  const status = p.signedOff ? "signed off" : p.endedAt ? "finished" : done === actions.length ? "ready to sign off" : overdue ? "overdue" : "on track";
  return { ...p, actions, done, total: actions.length, overdue, status };
}
// The one line for lists (#/workers, the all-staff view, oversight): the latest plan, or "no plan".
export function planLine(plans = [], today) {
  const p = plans.at(-1);
  if (!p || (p.endedAt && !p.signedOff)) return { status: "no plan", done: 0, total: 0, overdue: 0, overdueActions: [] };
  const v = planView(p, today);
  return { status: v.status, done: v.done, total: v.total, overdue: v.overdue, at: p.at, by: p.by, signedOff: p.signedOff ?? null,
    overdueActions: v.actions.filter((a) => a.status === "overdue").map((a) => ({ text: a.text, due: a.due })) };
}
// Words and colour for each status; the words are always shown, so colour is never the only clue.
export const STATUS = { "no plan": ["soft", "No plan"], "on track": ["GREEN", "On track"], overdue: ["RED", "Overdue"], "ready to sign off": ["AMBER", "Ready to sign off"], "signed off": ["GREEN", "Signed off"], finished: ["soft", "Finished"] };
// The worker's To do list (public/planner.js): their open plan actions.
export const planTodos = (p, today) => (p && !p.signedOff && !p.endedAt ? planView(p, today).actions.filter((a) => a.status !== "done").map((a) => ({ text: a.text, due: a.due })) : []);
