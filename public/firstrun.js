// Words for the first sign-in and the welcome card: kept apart from the screens so they can be tested.
import { itemsFor, planItems } from "./oversight.js";
import { groupFor, openItems, notSeenForAWeek } from "./timeline.js";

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
  const mine = role === "worker" ? residents.filter((r) => r.worker === me) : residents;
  const items = [...mine.flatMap((r) => itemsFor(r, today)), ...(role === "worker" ? [] : planItems(plans))].sort((a, b) => a.level - b.level);
  const kinds = (...k) => count(items, (x) => k.includes(x.kind));
  const urgent = items.find((x) => x.level === 0), top = urgent ? { text: `${urgent.kind} for ${urgent.r.name}.`, href: urgent.href } : null;
  if (role === "worker") {
    const visit = mine.find((r) => groupFor(r, today) !== "week");
    return { tiles: [{ n: count(mine, (r) => groupFor(r, today) !== "week"), label: "Visits due today" },
      { n: mine.flatMap(openItems).filter((x) => x.due && x.due <= today).length, label: "Actions due" },
      { n: kinds("Note not signed"), label: "Notes to finish or sign" }, { n: kinds("Wellbeing checks due"), label: "Wellbeing checks due" }],
      top: top ?? (visit ? { text: `Visit ${visit.name}.`, href: `#/residents/${visit.id}` } : null) };
  }
  const tiles = [{ n: count(mine, (r) => r.audit?.rag === "RED"), label: "Files audited RED" }, { n: kinds("Action overdue", "Audit task overdue"), label: "Overdue actions" },
    { n: kinds("Note not signed", "Audit task to sign off"), label: "Waiting for sign-off" }, { n: Object.values(plans).filter((p) => p.overdue).length, label: "Staff with overdue plans" }];
  if (role === "admin") tiles.push({ n: mine.flatMap((r) => r.requests ?? []).filter((q) => q.open).length, label: "Open record requests" });
  return { tiles, top };
}
