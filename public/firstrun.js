// Words for the first sign-in: kept apart from the screens so they can be tested.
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
    { ico: "info", title: "Help is close", text: "Stuck? Help (the i in the menu) has a 2-minute video and a step-by-step guide, or ask your manager or admin. You can change your password and turn on dark mode in Settings." },
  ];
}
