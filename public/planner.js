// One person's to-do list and calendar, gathered from what is already on file (actions, audit tasks, agreed next steps,
// notes waiting to be signed, reviews, deadlines) plus their own personal to-dos. Pure: no DOM, no network.
// Record items (actions, tasks, steps) are only listed here and link to where they are done; they are never changed here.
import { actionState, carried } from "./todo.js";
import { sessions, nextSessionDate, bookedVisit, prefTimes, addDays } from "./timeline.js";
import { addMonths as plusMonths } from "./plan.js";
import { reviewsDue } from "./review.js";

// Each kind has a word as well as a colour, so colour is never the only clue.
export const KINDS = {
  overdue: { word: "Overdue", tone: "RED" },
  request: { word: "Records requested", tone: "RED" },
  sign: { word: "Sign note", tone: "AMBER" },
  task: { word: "Audit task", tone: "AMBER" },
  staffplan: { word: "Action plan", tone: "AMBER" },
  signoff: { word: "Sign off", tone: "AMBER" },
  action: { word: "Action", tone: "soft" },
  step: { word: "Next step", tone: "soft" },
  session: { word: "Visit", tone: "GREEN" },
  review: { word: "Quarterly review", tone: "violet" },
  plan: { word: "Risk plan review", tone: "violet" },
  deadline: { word: "Council deadline (BCC)", tone: "RED" },
  missed: { word: "Missed visit", tone: "AMBER" },
  movein: { word: "Move-in anniversary", tone: "GREEN" },
  mine: { word: "My to-do", tone: "blue" },
};

const file = (r, tab = "") => `#/residents/${r.id}${tab ? `/${tab}` : ""}`;
const mineStep = (r, x, name) => (x.who ? x.who === name : r.worker === name);

// Everything this person must do, worst and soonest first. me: { name, role }. personal: their own to-dos.
// plan: the open actions on their own staff action plan ([{ text, due }], public/staffplan.js).
export function todoItems(residents, me, today, personal = [], plan = []) {
  if (!["worker", "manager", "admin", "auditor"].includes(me?.role)) return []; // the RSL and the managing agent get no list with names
  const out = [], lead = ["manager", "auditor", "admin"].includes(me.role);
  const add = (r, kind, text, due, href, extra = {}) => out.push({ kind, text, due: due || "", href, resident: r?.name ?? "", residentId: r?.id ?? "", worker: r?.worker ?? "", ...extra });
  for (const r of residents) {
    for (const a of actionState(r)) {
      if (a.source === "audit") {
        if (a.status === "open" && a.owner === me.name) add(r, "task", `${a.text} (set by ${a.by}${a.history.some((h) => h.status === "open") ? `; sent back: ${a.history.findLast((h) => h.status === "open").reason}` : ""})`, a.due, file(r, "actions"));
        else if (a.status === "done" && lead) add(r, "signoff", `${a.text} (done by ${a.closedBy})`, "", file(r, "actions"));
      } else if (a.status === "open" && a.owner === me.name && a.due && a.due <= today) add(r, "action", a.text, a.due, file(r, "actions"));
    }
    for (const x of carried(r)) if (mineStep(r, x, me.name)) add(r, "step", x.text, x.due, file(r, "actions"));
    const signer = r.session?.worker ?? r.worker;
    if (signer === me.name && r.draft) add(r, "sign", "Check and sign the note", r.session?.date ?? today, `#/check/${r.id}`);
    else if (signer === me.name && r.session) add(r, "sign", "Write up the session", r.session.date, `#/session/${r.id}`);
    // Record requests: the key worker, whoever it is assigned to, and their managers, until it is submitted.
    for (const q of r.requests ?? []) if (q.open && (lead || r.worker === me.name || q.assigned === me.name))
      add(r, "request", `Records requested by ${q.from === "Other" ? q.fromName : q.from}${q.ref ? ` (ref ${q.ref})` : ""}: ${q.ready} of ${q.wants.length} ready`, q.due, file(r, "requests"));
    // Quarterly reviews: from 14 days before they are due until signed (overdue ones stay). The worker, and their managers for the team.
    if (r.worker === me.name || lead) for (const q of reviewsDue(r, today)) add(r, "review", `Quarter ${q.q} review${r.worker === me.name ? "" : ` (${r.worker})`}`, q.due, `#/review/${r.id}/${q.q}`);
    if (lead) for (const v of (r.reviews ?? []).filter((v) => !v.managerSignedAt)) add(r, "signoff", `Quarter ${v.q} review signed by ${v.signedBy}`, "", `#/review/${r.id}/${v.q}`);
  }
  for (const a of plan) out.push({ kind: "staffplan", text: a.text, due: a.due || "", resident: "", href: "#/plan" });
  for (const t of personal) if (!t.done) out.push({ kind: "mine", text: t.text, due: t.due || "", id: t.id, resident: "", href: "" });
  // Overdue first (longest late first), then today, then soonest; undated last. Same day: the more serious kind first.
  const rank = Object.keys(KINDS);
  return out.map((x) => ({ ...x, overdue: !!x.due && x.due < today, today: x.due === today }))
    .sort((a, b) => (b.overdue - a.overdue) || (a.due || "9").localeCompare(b.due || "9") || rank.indexOf(a.kind) - rank.indexOf(b.kind) || a.resident.localeCompare(b.resident));
}

// A manager's view of their team: each worker's overdue items. residents: the team's tenants (already scoped by the server).
export function teamOverdue(residents, today) {
  const workers = [...new Set(residents.map((r) => r.worker).filter(Boolean))].sort();
  return workers.map((w) => ({ worker: w, items: todoItems(residents, { name: w, role: "worker" }, today).filter((x) => x.overdue) })).filter((g) => g.items.length);
}

// Calendar items from..to (inclusive, YYYY-MM-DD). see(r): may this person see this tenant (access.js seer); the browser
// already only holds tenants the server allowed, so there it is left out. today: planned visits start from it; anything
// still open before it is late ("Catch up"). Each item says whose it is (worker) so a manager can filter by worker.
const CAN_BE_LATE = new Set(["step", "action", "task", "review", "plan", "deadline", "missed", "mine"]);
export function calendarItems(residents, me, from, to, personal = [], see = () => true, today = from) {
  if (!["worker", "manager", "admin", "auditor"].includes(me?.role)) return [];
  const out = [], inside = (d) => d && d >= from && d <= to;
  const add = (r, kind, date, text, href, extra = {}) => inside(date) && out.push({ kind, date, text, href, resident: r?.name ?? "", residentId: r?.id ?? "", worker: r?.worker ?? me.name, mine: r ? r.worker === me.name : true, late: CAN_BE_LATE.has(kind) && date < today, ...extra });
  for (const r of residents.filter((x) => !x.archived && see(x))) {
    const all = sessions(r), past = all.filter((s) => s.type !== "Missed").map((s) => s.date).sort(), time = prefTimes(r.preferences)[0]?.time ?? "", booked = bookedVisit(r);
    // Next visit as booked, else on their usual day after the last one, then every week; only from today on (earlier ones were done or missed).
    // If that day has passed with no visit, it stays on its day as a visit to catch up.
    const ready = r.prep ? `#/session/${r.id}` : `#/prep/${r.id}`;
    let d = booked?.date ?? nextSessionDate(past, past.at(-1) ?? r.moveIn);
    if (d < today) add(r, "session", d, booked ? "Booked visit, not done yet" : "Visit due, not done yet", ready, { time: booked?.time ?? time, late: true });
    while (d < from || d < today) d = addDays(d, 7);
    for (; d <= to; d = addDays(d, 7)) add(r, "session", d, d === booked?.date ? "Booked visit" : "Planned visit", ready, { time: d === booked?.date ? booked.time : time });
    // A missed visit with no visit since is still to catch up.
    for (const s of all.filter((s) => s.type === "Missed" && !past.some((p) => p > s.date))) add(r, "missed", s.date, "Missed visit: no visit since", ready);
    for (const x of carried(r)) add(r, "step", x.due, x.text, file(r, "actions"), { mine: mineStep(r, x, me.name) });
    for (const a of actionState(r).filter((a) => a.status === "open")) add(r, a.source === "audit" ? "task" : "action", a.due, a.text, file(r, "actions"), { mine: a.owner === me.name });
    // Quarterly reviews (every 3 months from move-in) until the worker has done one; then they drop off.
    for (let q = 1; q <= 40; q++) { const due = plusMonths(r.moveIn, 3 * q); if (due > to) break; if (!(r.reviews ?? []).some((v) => v.q === q)) add(r, "review", due, `Quarter ${q} review`, `#/review/${r.id}/${q}`); }
    // Each risk plan is reviewed at least every 12 months (timeline.js planOverdue).
    for (const k of r.risks ?? []) if (/^\d{4}-\d{2}-\d{2}/.test(k.plan ?? "")) add(r, "plan", plusMonths(k.plan.slice(0, 10), 12), `Risk plan review: ${k.name}`, file(r, "actions"));
    if (r.deadline) add(r, "deadline", r.deadline, "Council deadline (BCC)", file(r));
    for (let y = 0; y <= 20; y++) { const a = plusMonths(r.moveIn, 12 * y); if (a > to) break; add(r, "movein", a, y ? `${y} year${y > 1 ? "s" : ""} since moving in` : "Moved in", file(r)); }
  }
  for (const t of personal) if (!t.done) add(null, "mine", t.due, t.text, "", { id: t.id });
  return out.sort((a, b) => a.date.localeCompare(b.date) || (a.time || "99").localeCompare(b.time || "99"));
}

// An .ics file of the person's own items. Tenants are shown by initials only: a phone calendar often syncs to an outside service.
const ini = (n) => n.split(/\s+/).map((p) => p[0]).join("").toUpperCase();
const icsText = (s) => String(s).replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, "\\n");
export function icsFile(items, now = new Date()) {
  const stamp = now.toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const ev = items.filter((x) => x.mine).map((x, i) => {
    const d = x.date.replace(/-/g, ""), next = addDays(x.date, 1).replace(/-/g, "");
    const when = x.time ? [`DTSTART:${d}T${x.time.replace(":", "")}00`, `DURATION:PT1H`] : [`DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${next}`];
    const title = `${KINDS[x.kind]?.word ?? "Item"}${x.resident ? ` – ${ini(x.resident)}` : ""}: ${x.kind === "mine" ? x.text : x.text.slice(0, 60)}`;
    return ["BEGIN:VEVENT", `UID:${d}-${x.kind}-${x.residentId || x.id || "me"}-${i}@pathway`, `DTSTAMP:${stamp}`, ...when, `SUMMARY:${icsText(title)}`, "DESCRIPTION:Open Pathway for the details.", "END:VEVENT"].join("\r\n");
  });
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Pathway//Planner//EN", "CALSCALE:GREGORIAN", ...ev, "END:VCALENDAR", ""].join("\r\n");
}

// Personal to-dos: add, tick (done/undone) and delete. Only the person's own list; never a record on a tenant's file.
export function personalOp(list, b, now = new Date().toISOString()) {
  const bad = (m) => { throw Object.assign(new Error(m), { status: 400 }); };
  if (b.op === "add") {
    const text = String(b.text ?? "").trim().slice(0, 200), due = String(b.due ?? "");
    if (!text) bad("Write what you need to do.");
    if (due && !/^\d{4}-\d{2}-\d{2}$/.test(due)) bad("The date must be a date.");
    const t = { id: `p${Date.now().toString(36)}${list.length}`, text, due, done: false, at: now };
    list.push(t);
    return t;
  }
  const i = list.findIndex((t) => t.id === b.todoId);
  if (i < 0) bad("That to-do is not on your list.");
  if (b.op === "tick") return Object.assign(list[i], { done: !!b.done, doneAt: b.done ? now : undefined });
  if (b.op === "delete") return list.splice(i, 1)[0];
  bad("Unknown to-do change.");
}
