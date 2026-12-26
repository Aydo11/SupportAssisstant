// Words for the first sign-in and the welcome card: kept apart from the screens so they can be tested.
import { itemsFor, planItems, byUrgency } from "./oversight.js";
import { isOverdue, groupFor, notSeenForAWeek } from "./timeline.js";
import { fold } from "./fold.js";

export const firstName = (name) => String(name ?? "").trim().split(/\s+/)[0];
// The tour after a first sign-in: three cards, worded for the person's role.
export function tourSteps(role) {
  // Support workers: the three steps of the approved design (mockups/redesign/today.html welcome-phone), each pointing at a tab.
  if (role === "worker") return [
    { ico: "home", art: "today", tab: 0, title: "Today is your plan for the day", text: "It shows who to see next, who's later, and notes to finish. It's the first tab at the bottom." },
    { ico: "residents", art: "people", tab: 1, title: "People is everyone you support", text: "Tap a name to see their goals, risks and visits. It's the second tab at the bottom." },
    { ico: "add", art: "start", tab: 2, title: "Start a visit with the big + button", text: "Tap Start in the middle to begin a visit or record a call. Pathway saves as you go." },
  ];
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
    return { mine, due: mine.filter((r) => groupFor(r, today) === "today"), late: mine.filter((r) => isOverdue(r, today)), notes };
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
    return { tiles: [{ n: new Set([...day.late, ...day.due]).size, label: "People to see today" }, { n: day.late.length, label: "Overdue" },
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

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
// The Today page ("Your day"): the green day band, then Who to see today (Up next, then Later today), then Finish off
// (notes still to write up or sign), then the rest of the week and everything else folded under More.
// sg: the red safeguarding strip, shown under the band whenever there is an open concern (never folded away).
// toSee: the Up next card first, then the Later today rows. day: { date, name, done, next, seen } for the band, already escaped.
// plan: the worker's My day card (dayplan.js), under the safeguarding strip; "" for everyone else.
// none: what shows when no one is due (the app passes a friendly empty card with a next step).
export function todaySections({ sg = "", plan = "", writeUp = [], toSee = [], week = "", more = "", openMore = false, day = null, none = `<div class="card empty td-next"><div class="muted">No one to see today. Nice work. Open More for the week ahead.</div></div>` }) {
  const [next, ...later] = toSee, total = toSee.length + (day?.done ?? 0);
  const say = toSee.length || writeUp.length ? `${toSee.length ? plural(toSee.length, "person", "people") : "No one"} to see and ${writeUp.length ? plural(writeUp.length, "note") : "nothing"} to finish.` : "No one to see and nothing to finish.";
  const initials = String(day?.name ?? "").split(/\s+/).map((w) => w[0] ?? "").join("").slice(0, 2).toUpperCase();
  const band = day ? `<header class="td-band"><div class="td-band-in"><div class="td-hello"><div class="td-top"><p class="td-date">${day.date}</p><span class="td-me" aria-hidden="true">${initials}</span></div><h1>${greeting().replace(/^Good (\w)/, (_, c) => c.toUpperCase())}, ${firstName(day.name)}</h1><p class="td-say">${say}</p></div>
    ${total ? `<div class="td-prog"><div class="td-dayprog"><span>${day.done} of ${total} done</span><span class="td-bar" aria-hidden="true"><i style="width:${Math.round((day.done / total) * 100)}%"></i></span></div>${day.next || day.seen ? `<p>${day.seen ? `${day.seen} seen today. ` : ""}${day.next ? `${day.next} is next.` : ""}</p>` : ""}</div>` : ""}</div></header>` : "";
  return `${band}${sg}${plan}
  <section id="to-see" class="today-sec td-see${later.length ? "" : " td-one"}" aria-labelledby="to-see-h"><h2 id="to-see-h" class="td-sr">Who to see today <span class="count">${toSee.length}</span></h2>
    ${next ?? none}
    ${later.length ? `<section class="card td-later" aria-labelledby="td-later-h"><div class="td-sec"><h2 id="td-later-h">Later today</h2><span>${plural(later.length, "person", "people")}</span></div><ul class="td-list">${later.join("")}</ul></section>` : ""}</section>
  <section id="write-up" class="today-sec card td-fin" aria-labelledby="write-up-h"><div class="td-sec"><h2 id="write-up-h">Finish off</h2><span>${writeUp.length ? `${plural(writeUp.length, "note")}<span class="td-l"> to finish before you go home</span>` : "All done"}</span></div>
    <div class="td-rows">${writeUp.join("") || `<p class="muted">Nothing to write up ✓</p>`}</div></section>
  ${week}${fold("today-more", "More", more, { open: openMore, hint: "Weekly report, quick tools, planner, urgent list, cover visits" })}`;
}
