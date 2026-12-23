// Resident page tabs: a few groups, each with its own sections. Pure, so it can be tested.
// The URL stays #/residents/<id>/<section>, so every old link (…/notes, …/actions, …/audit) still lands in the right place.
// Workers: Overview, Sessions, Plan & risks, Files, Materials, Assistant, More (wording, requests, audit).
// Managers, auditors and admins: the same, with Audit as its own tab.
const AUDIT_FIRST = ["manager", "auditor", "admin"];

export const SECTION_LABEL = { overview: "Summary", actions: "To do", progress: "Progress", sessions: "Sessions", notes: "Full notes", plan: "Plan & risks", files: "Files", materials: "All materials", "mat-drafts": "Drafts", "mat-done": "Completed", assistant: "Assistant", wording: "Wording", requests: "Requests", audit: "Audit" };

export function groupsFor(role) {
  const more = AUDIT_FIRST.includes(role) ? ["wording", "requests"] : ["wording", "requests", "audit"];
  return [
    { key: "overview", label: "Overview", sections: role === "agent" ? ["overview", "actions"] : ["overview", "actions", "progress"] }, // agent: no note facts, so no Progress
    { key: "sessions", label: "Sessions", sections: ["sessions", "notes"] },
    { key: "plan", label: "Plan & risks", sections: ["plan"] },
    { key: "files", label: "Files", sections: ["files"] },
    ...(role === "agent" ? [] : [{ key: "materials", label: "Materials", sections: ["materials", "mat-drafts", "mat-done"] }]), // sheets to use with them: the library, drafts, completed
    { key: "assistant", label: "Ask the AI", sections: ["assistant"] },
    ...(AUDIT_FIRST.includes(role) ? [{ key: "audit", label: "Audit", sections: ["audit"] }] : []),
    { key: "more", label: "More", sections: more },
  ];
}

// Which group and section a URL's last part opens. Unknown or missing: the Overview.
// A group's own name (e.g. "more") opens its first section.
export function placeFor(tab, role) {
  const groups = groupsFor(role);
  const byGroup = groups.find((g) => g.key === tab && !g.sections.includes(tab));
  if (byGroup) return { group: byGroup.key, section: byGroup.sections[0] };
  const g = groups.find((x) => x.sections.includes(tab));
  return g ? { group: g.key, section: tab } : { group: "overview", section: "overview" };
}

// A group's tab opens its first section.
export const groupHref = (id, g) => `#/residents/${id}/${g.sections[0]}`;

// What to do next: one plain line. Order: a session already started, then getting ready, then building a plan.
export function nextLine(r, { canAdd, today }) {
  const name = r.name.split(" ")[0];
  if (r.archived) return `${name} has moved out. This file is read-only.`;
  if (!canAdd) return "";
  if (r.session) return r.typingSaved || r.draft ? `Finish the session you started with ${name}.` : `You started a session with ${name}. Carry on or cancel it.`;
  if (!r.roadmap && !r.prep && !r.nextPrep) return `Build ${name}'s weekly plan, then get ready for the first session.`;
  if (r.prep) return `You are ready. Start the session with ${name}.`;
  const due = r.deadline && r.deadline <= today ? " The council deadline (BCC) has passed." : "";
  return `Get ready for the next session with ${name}.${due}`;
}

// The one main button in the header, and the rest for the ⋯ menu.
export function mainAction(r, { canAdd, draftHref }) {
  if (r.archived || !canAdd) return null;
  if (r.session) return { href: draftHref, label: "Carry on with session", icon: "play" };
  if (!r.roadmap && !r.prep && !r.nextPrep) return { href: `#/roadmap/${r.id}`, label: "Make a plan first", icon: "map" }; // no weekly plan, and no Get ready made without one
  return { href: `#/prep/${r.id}`, label: "Get ready", icon: "todo" }; // Get ready always comes first; its Start session button opens the session
}
