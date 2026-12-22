// Phone bottom tab bar (under 768px wide): 5 tabs at thumb reach, per role. Pure, so it can be tested.
// Place tabs are keys of shell.js ITEMS and must be in the role's rail (its menu). "session", "ask" and "more" are special:
// session opens the ongoing or next visit, ask opens the assistant, more lists the rest of the menu.
import { dayCounts } from "./firstrun.js";
import { mainAction } from "./profiletabs.js";

export const TABS = {
  worker: ["home", "residents", "session", "ask", "more"],
  manager: ["dashboard", "residents", "audits", "ask", "more"],
  auditor: ["audits", "residents", "dashboard", "ask", "more"],
  admin: ["dashboard", "residents", "audits", "ask", "more"],
  agent: ["dashboard", "residents", "digest", "ask", "more"],
  rsl: ["governance", "gvProps", "gvTenants", "ask", "more"],
};

// What the More sheet lists: the role's menu minus what is already a tab.
export const moreItems = (role, rail) => rail.filter((k) => !(TABS[role] ?? TABS.manager).includes(k));

// "Carry on": where they left off (the visit's own screen, Get ready or the write-up), so nobody lands in the write-up mid-visit.
export const draftHref = (r) => (/^#\/(prep|live|session|check)\/[\w-]+(\/[\w-]+)?$/.test(r.typingSaved?.where ?? "") && r.typingSaved.where.split("/")[2] === r.id ? r.typingSaved.where : r.draft ? `#/session/${r.id}/sign` : `#/session/${r.id}`);
// The Session tab: carry on with a visit already started, else get ready for the next one due, else null (pick who).
export function sessionTab(residents, me, today) {
  const day = dayCounts(residents, today, "worker", me);
  const going = day.notes.find((r) => r.session && !r.archived);
  if (going) return { href: draftHref(going), label: `Carry on with ${going.name}'s visit` };
  const next = [...day.late, ...day.due].find((r) => !r.archived), go = next && mainAction(next, { canAdd: true, draftHref: "" });
  return go ? { href: go.href, label: `${go.label} for ${next.name}` } : null;
}
