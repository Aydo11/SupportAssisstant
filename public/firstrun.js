// Words for the first sign-in and the welcome card: kept apart from the screens so they can be tested.
import { itemsFor, planItems, byUrgency } from "./oversight.js";
import { groupFor, notSeenForAWeek } from "./timeline.js";
import { fold } from "./fold.js";

export const firstName = (name) => String(name ?? "").trim().split(/\s+/)[0];
// The tour after a first sign-in: three cards, worded for the person's role.
export function tourSteps(role) {
  const home = {
    worker: "Today shows the residents you need to see and what is due.",
    auditor: "Audits shows notes to check. The RED ones come first.",
    rsl: "Governance shows your managing agents, homes and anything flagged.",
  }[role] ?? "The dashboard shows how things are going and what needs a look.";
  const writes = ["worker", "manager", "admin"].includes(role);
  return [
    { ico: "home", title: "Your home page", text: `${home} Use the menu to move around.` },
    writes
      ? { ico: "note", title: "Writing a note", text: "Answer a few short questions. Pathway helps you write the note. Read it, change anything that is wrong, then sign it." }
      : { ico: "search", title: "Finding things", text: "Use the menu to find residents, homes and reports. Tap a name to see more." },
    { ico: "info", title: "Help is close", text: "Stuck? Tap Help (the ? button) for short guides, or ask your manager or admin. You can change your password and turn on dark mode in Settings." },
  ];
}

// "Good morning" by the clock on this device.
export const greeting = (d = new Date()) => (d.getHours() < 12 ? "Good morning" : d.getHours() < 18 ? "Good afternoon" : "Good evening");

// The day's counts, shared by the welcome card and the Today page so they always agree.
// mine: the residents Today lists for this person. notes: unfinished sessions (written or not) this person must write up and sign.
export function dayCounts(residents, today, role = "", me = "") {
  const mine = role === "worker" ? residents.filter((r) => r.worker === me) : residents;
  const notes = residents.filter((r) => (r.session || r.draft) && (role !== "worker" || (r.session?.worker || r.worker) === me));
  return { mine, due: mine.filter((r) => groupFor(r, today) === "today"), late: mine.filter((r) => groupFor(r, today) === "attention"), notes };
}

// The welcome card's 3 or 4 counts for this role and the one most important thing today, from data the app already loads.
// residents: what /api/residents gave this person (the server already cut it to what they may see); plans: GET /api/staffplans;
// rsl: GET /api/rsl (the RSL sees counts only). Returns { tiles: [{ n, label }], top: { text, href } | null }.
export function welcomeSummary(role, { residents = [], me = "", today, plans = {}, rsl = null } = {}) {
  if (role === "rsl") {
    if (!rsl) return { tiles: [], top: null };
    const open = (rsl.requests ?? []).filter((q) => q.status !== "done").length;
    return { tiles: [{ n: rsl.overall?.tenants ?? 0, label: "Tenants" }, { n: rsl.overall?.rag?.RED ?? 0, label: "Tenants audited RED" }, { n: rsl.flagCount ?? 0, label: "Flags to look at" }, { n: open, label: "Requests still open" }],
      top: rsl.flagCount ? { text: "Look at the most urgent flags first.", href: "#/governance/flags" } : null };
  }
  const count = (list, f) => list.filter(f).length;
  if (role === "agent") { // figures only, the same ones the dashboard shows
    const red = count(residents, (r) => r.audit?.rag === "RED");
    return { tiles: [{ n: residents.length, label: "Residents" }, { n: red, label: "Files audited RED" }, { n: count(residents, (r) => notSeenForAWeek(r, today)), label: "Not seen for over 7 days" }, { n: count(residents, (r) => !r.roadmap), label: "No roadmap yet" }],
      top: red ? { text: `${red} file${red === 1 ? " is" : "s are"} audited RED. See which homes on the dashboard.`, href: "#/dashboard" } : null };
  }
  const day = dayCounts(residents, today, role, me), mine = day.mine;
  const items = [...mine.flatMap((r) => itemsFor(r, today)), ...(role === "worker" ? [] : planItems(plans))]; // safeguarding first, as in every alert list
  const kinds = (...k) => count(items, (x) => k.includes(x.kind));
  const urgent = byUrgency(items).find((x) => x.level === 0), top = urgent ? { text: `${urgent.kind} for ${urgent.r.name}.`, href: urgent.href } : null;
  if (role === "worker") {
    const visit = day.late[0] ?? day.due[0]; // the same lists and numbers as the Today page
    return { tiles: [{ n: day.due.length, label: "Visits due today" }, { n: day.late.length, label: "Overdue" },
      { n: day.notes.length, label: "Notes to write or sign" }, { n: kinds("Welfare checks due"), label: "Welfare checks due" }],
      top: top ?? (visit ? { text: `Visit ${visit.name}.`, href: `#/residents/${visit.id}` } : null) };
  }
  const tiles = [{ n: count(mine, (r) => r.audit?.rag === "RED"), label: "Files audited RED" }, { n: kinds("Action overdue", "Audit task overdue"), label: "Overdue actions" },
    { n: kinds("Note not signed", "Audit task to sign off"), label: "Waiting for sign-off" }, { n: Object.values(plans).filter((p) => p.overdue).length, label: "Staff with overdue plans" }];
  if (role === "admin") tiles.push({ n: mine.flatMap((r) => r.requests ?? []).filter((q) => q.open).length, label: "Open record requests" });
  return { tiles, top };
}

// The "notes waiting to be signed" banner: only on Today, and on the Dashboard for managers, auditors and admins.
export const bannerShows = (page, role) => page === "today" || (page === "dashboard" && ["manager", "auditor", "admin"].includes(role));
// Its heading. late: how many of the notes are past 48 hours, so only a late entry is possible.
export const bannerTitle = (n, late) => (late === n ? (n === 1 ? "1 note needs a late entry" : `${n} notes need a late entry`) : n === 1 ? "1 note waiting to be signed" : `${n} notes waiting to be signed`);

// The Today page: two sections first (Still to write up, Who to see today), and everything else folded under More.
// sg: the red safeguarding strip, shown above them whenever there is an open concern (never folded away).
export function todaySections({ sg = "", writeUp = [], toSee = [], more = "", openMore = false }) {
  return `${sg}
  <section id="write-up" class="today-sec"><h2>Still to write up <span class="count">${writeUp.length}</span></h2>${writeUp.join("") || `<p class="muted">Nothing to write up ✓</p>`}</section>
  <section id="to-see" class="today-sec"><h2>Who to see today <span class="count">${toSee.length}</span></h2><div class="muted">Overdue first, then due today.</div>
    ${toSee.join("") || `<div class="card empty"><div class="muted">No one to see today. Nice work. Open More for the week ahead.</div></div>`}</section>
  ${fold("today-more", "More", more, { open: openMore, hint: "Weekly report, quick tools, planner, urgent list, cover visits" })}`;
}
