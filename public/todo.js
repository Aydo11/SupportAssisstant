// A resident's to-do list: areas with no action, open actions, audit fixes, talk-only notes, open flags.
// Shared by the server, the browser and the tests. Pure functions, no DOM.
// Nothing is ever edited or deleted: an action is a record, and done/dropped is a later event with who and when.
import { sessions, openItems } from "./timeline.js";

const DAY = 864e5;
const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
const str = (v, max = 300) => String(v ?? "").trim().slice(0, max);
const bad = (message) => { throw Object.assign(new Error(message), { status: 400 }); };

// Audit task due dates by severity: Critical 1 day, High 3, otherwise 7.
export const dueFor = (sev, now = Date.now()) => new Date(now + ({ Critical: 1, High: 3 }[sev] ?? 7) * DAY).toISOString().slice(0, 10);

// Each action with its current status, worked out from its events (the last one wins).
export function actionState(s) {
  const ev = s.actionEvents ?? [];
  return (s.actions ?? []).map((a) => {
    const mine = ev.filter((e) => e.id === a.id), last = mine.at(-1);
    return { ...a, status: last?.status ?? "open", reason: last?.reason ?? "", closedBy: last?.by, closedAt: last?.at, history: mine };
  });
}

// add / done / drop / plan. Only ever appends to the store. Throws a plain-English 400 on bad input.
export function actionOp(s, b, now = new Date().toISOString()) {
  const by = str(b.by, 80);
  if (!by) bad("Add your name.");
  const list = (s.actions ??= []), ev = (s.actionEvents ??= []);
  const make = (text, extra = {}) => { const a = { id: `a${list.length + 1}`, ref: str(b.ref, 200), text, due: "", owner: by, by, at: now, ...extra }; list.push(a); return a; };
  if (b.op === "add") {
    const text = str(b.text), due = str(b.due);
    if (!text) bad("Say what needs doing.");
    if (due && !/^\d{4}-\d{2}-\d{2}$/.test(due)) bad("The due date must be a date.");
    const task = b.source === "audit" ? { source: "audit", severity: str(b.severity, 20), message: str(b.message, 600), noteId: str(b.noteId, 80) } : {};
    if (task.source && !str(b.owner, 80)) bad("Pick the worker this task is for.");
    return make(text, { due, owner: str(b.owner, 80) || by, ...task }); // not "who": the browser helper sends who = the signed-in user
  }
  if (b.op === "done" || b.op === "drop") {
    const reason = str(b.reason);
    if (b.op === "drop" && !reason) bad("Say why you are dropping it.");
    if (b.op === "done" && b.actionId && list.find((x) => x.id === b.actionId)?.source === "audit" && !reason) bad("Say what you did, so your manager can sign it off.");
    let a = b.actionId ? list.find((x) => x.id === b.actionId) : null;
    if (b.actionId && !a) bad("That action is not on file.");
    if (!a) { // an item from a signed note or the audit: record it here, the note itself is never changed
      const text = str(b.text);
      if (!text) bad("Say which item this is.");
      a = list.find((x) => x.ref && x.ref === str(b.ref, 200)) ?? make(text, { from: "carried" });
    }
    if (actionState(s).find((x) => x.id === a.id).status !== "open") bad("That item is already closed.");
    const e = { id: a.id, status: b.op === "done" ? "done" : "dropped", reason, by, at: now };
    ev.push(e);
    return e;
  }
  // Audit tasks: once the worker marks one done, a manager signs it off or sends it back with a reason.
  if (b.op === "signoff" || b.op === "sendback") {
    const a = list.find((x) => x.id === b.actionId), reason = str(b.reason);
    if (!a || a.source !== "audit") bad("That task is not on file.");
    const st = actionState(s).find((x) => x.id === a.id);
    if (st.status !== "done") bad("Only a task marked done can be signed off or sent back.");
    if (b.op === "sendback" && !reason) bad("Say what still needs doing.");
    // honesty: nobody signs off their own work (a task about their note, or one they marked done)
    if (b.op === "signoff" && (a.owner === by || st.closedBy === by)) bad("This task is about your own work, so someone else must sign it off.");
    const e = { id: a.id, status: b.op === "signoff" ? "signed off" : "open", reason, by, at: now };
    ev.push(e);
    return e;
  }
  if (b.op === "plan") {
    const risk = str(b.risk, 80), text = str(b.text, 600), file = str(b.file, 200);
    if (!risk) bad("Pick the risk this plan is for.");
    if (!text && !file) bad("Write the plan or pick a file that holds it.");
    const p = { risk, text, file, by, at: now };
    (s.riskPlans ??= []).push(p);
    return p;
  }
  bad("Unknown action.");
}

// Risks with a plan added in the app keep the latest one (the risk assessment's plan stays as it was).
export const withPlans = (risks, plans = []) => risks.map((k) => { const p = plans.findLast((x) => x.risk === k.name); return p ? { ...k, plan: p.at.slice(0, 10), planText: p.text || `See file ${p.file}`, planBy: p.by } : k; });

export const stepRef = (x) => `step:${x.from}:${x.text}`;
const covered = (r) => new Set(actionState(r).map((a) => a.ref).filter(Boolean));
export const carried = (r) => { const c = covered(r); return openItems(r).map((x) => ({ ...x, ref: stepRef(x) })).filter((x) => !c.has(x.ref)); };

// Each risk on the risk assessment (and any support plan goal not tied to one) with no open action, or no session on it for 2+ weeks.
export function missingAreas(r, today) {
  const open = actionState(r).filter((a) => a.status === "open");
  const list = sessions(r).filter((s) => s.type !== "Missed");
  const lastRisk = list.at(-1)?.risk, stillCarried = carried(r).length > 0;
  const areas = [...[...r.risks].sort((a, b) => b.score - a.score).map((k) => ({ name: k.name, score: k.score, kind: "risk", noPlan: !k.plan && k.score >= 5 })),
    ...(r.goals ?? []).filter((g) => !r.risks.some((k) => k.name === g.risk)).map((g) => ({ name: g.text, kind: "goal" }))];
  return areas.map((a) => {
    const ref = `area:${a.name}`, planned = open.some((x) => x.ref === ref) || (a.name === lastRisk && stillCarried);
    // Every risk ticked in the session counts, not just the first.
    const last = list.filter((s) => (s.risks ?? [s.risk]).includes(a.name)).map((s) => s.date).sort().at(-1), gap = last ? days(last, today) : null;
    const why = [a.noPlan && "no risk management plan", !planned && "no action planned", (gap === null || gap >= 14) && (gap === null ? "no session yet" : `no session in ${Math.floor(gap / 7)} weeks`)].filter(Boolean);
    return why.length ? { ...a, ref, why, text: `${a.name}${a.score != null ? ` (${a.score})` : ""}: ${why.join(", ")}` } : null;
  }).filter(Boolean);
}

// Everything still to do, in groups. An item disappears once an action is added for it or it is done or dropped.
export function todoList(r, today) {
  const c = covered(r), fresh = (x) => !c.has(x.ref);
  const open = actionState(r).filter((a) => a.status === "open").map((a) => ({ ...a, overdue: !!a.due && a.due < today }));
  const steps = carried(r).map((x) => ({ ...x, overdue: !!x.due && x.due < today, carried: true }));
  const a = r.audit?.version === 2 ? r.audit : null, ai = a?.ai ?? {}, key = (k, i) => `audit:${a.today}:${k}:${i}`;
  const audit = a ? [
    // One item per kind of rule finding (28 copied notes are one job, not 28), keeping the note it points to.
    ...Object.values(Object.groupBy(a.findings.map((f, i) => ({ ...f, i })), (f) => f.code ?? f.i)).map(([f, ...more]) => ({ ref: key("f", f.i), kind: "Finding", severity: f.severity, noteId: f.noteId ?? "",
      text: more.length ? `${f.title} (${more.length + 1} times)` : f.title, detail: `${f.detail}${more.length ? ` And ${more.length} more like it: see the audit.` : ""}${f.source ? ` Source: ${f.source}.` : ""}` })),
    ...(ai.findings ?? []).map((f, i) => ({ ref: key("f", a.findings.length + i), kind: "Finding", severity: f.severity, text: f.title, detail: `${f.detail}${f.source ? ` Source: ${f.source}.` : ""}` })),
    ...(ai.fixes ?? []).map((f, i) => ({ ref: key("x", i), kind: "Notes action plan", text: f.todo, detail: `${f.where}: ${f.problem}` })),
    ...(ai.actions ?? []).map((x, i) => ({ ref: key("a", i), kind: x.who === "manager" ? "Management action" : "Worker action", text: x.text, due: x.due, overdue: !!x.due && x.due < today })),
  ].filter(fresh) : [];
  const talk = sessions(r).filter((s) => s.outcome === "Talk only").map((s) => ({ ref: `proof:${s.id}`, noteId: s.id, date: s.date, text: s.title })).filter(fresh).reverse();
  const flags = (r.flags ?? []).filter((f) => f.status === "open" && f.noteId !== "draft").map((f) => ({ ...f, ref: `flag:${f.id}` })).filter(fresh);
  const signoff = actionState(r).filter((x) => x.source === "audit" && x.status === "done");
  const groups = { signoff, areas: missingAreas(r, today), actions: [...steps, ...open].sort((x, y) => y.overdue - x.overdue || (x.due || "9").localeCompare(y.due || "9")), audit, talk, flags };
  return { groups, count: Object.values(groups).reduce((n, g) => n + g.length, 0) };
}
