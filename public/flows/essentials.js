// Food and essentials: what they need most, what to sort today, where from, and what they need to collect it.
// Places come only from the admin Services directory (ctx.services); nothing is made up. Using a service is a contact
// (or a referral, if the directory says the worker refers), so it stays drafted until the worker confirms it.
import { esc, list, chips, pairs, art, actionBox, wireFlow } from "./kit.js";
import { ownEnergy } from "../housing.js";

const NEEDS = ["Food", "Toiletries", "Cleaning things", "Phone credit", "Clothes", "Bedding", "Pots and pans"];
const WHEN = [["today", "Today"], ["week", "This week"], ["later", "Later"]];
const FROM = [["shop", "A shop"], ["family", "Family or friends"], ["service", "A service"]];
const ACCESS = ["I can collect it", "I need it delivered", "I need a lift", "I need ID or a letter", "Opening times are hard for me"];
const ESSENTIAL = /food|essential|pantry|larder|clothes|furniture|household|hardship/i;
// Services that fit: the "food" topic, or the name says so.
export const fitting = (services = []) => services.filter((x) => x?.name && ((x.topics ?? []).includes("food") || ESSENTIAL.test(x.name)));

export const essentials = {
  id: "essentials",
  title: "Food and essentials",
  short: "Food and essentials",
  card: { art: art(`<path d="M22 36h52l-6 44H28z" fill="var(--c-teal-soft)"/><path d="M34 36c0-12 6-20 14-20s14 8 14 20"/><path d="M38 50v18M48 50v18M58 50v18"/>`),
    line: "Sort out what you need most this week, where it can come from and how you'll get it." },
  words: /food|hungry|essential|toiletr|top.?up|food ?bank|pantry|clothes|bedding|cupboard/i,
  init: () => ({ needs: [], items: {}, access: [], actions: [] }),

  view(s, ctx) {
    const svcs = fitting(ctx?.services);
    return `<div tabindex="-1" class="fl fl-ess">
      <h2>What do you need most?</h2><p class="muted">Pick up to three, most important first.</p>
      ${chips("need", pairs([...NEEDS.slice(0, 3), ...(ownEnergy() ? [`${ownEnergy().replace(" and ", " or ")} top-up`] : []), ...NEEDS.slice(3)]), s.needs, "What you need most")}
      ${s.needs.length ? `<ol class="fl-tiles">${s.needs.map((n, i) => { const x = s.items[n] ?? {}, svc = svcs.find((y) => y.id === x.svc);
        return `<li class="fl-tile"><h3><span class="fl-num" aria-hidden="true">${i + 1}</span>${esc(n)}</h3>
          <div class="label">When?</div>${chips(`when:${n}`, WHEN, x.when ?? "", `${n}: when?`)}
          ${x.when ? `<div class="label">Where from?</div>${chips(`from:${n}`, FROM, x.from ?? "", `${n}: where from?`)}` : ""}
          ${x.from === "service" ? (svcs.length ? `<p class="muted fl-small">From the Services directory.</p>${chips(`svc:${n}`, svcs.map((y) => [y.id, y.name]), x.svc ?? "", `${n}: which service?`)}`
            : '<p class="muted">Nothing for this in the Services directory yet. Your worker can ask a manager to add the local one.</p>') : ""}
          ${x.from && (x.from !== "service" || svc) ? actionBox(`act-${i}`, { what: `Get ${n.toLowerCase()} ${x.when === "today" ? "today" : x.when === "week" ? "this week" : "later"}${svc ? ` from ${svc.name}` : x.from === "family" ? " from family or friends" : ""}`,
            kind: svc ? (svc.refer?.includes("worker") ? "referral" : "contact") : "", who: x.when === "today" ? "both" : "tenant" }) : ""}</li>`; }).join("")}</ol>
      <h2>Getting it</h2>${chips("access", pairs(ACCESS), s.access, "What you need to collect it")}` : ""}
    </div>`;
  },
  on(k, v, s, ctx) {
    if (k === "need") {
      if (s.needs.includes(v)) return (s.needs = s.needs.filter((x) => x !== v)), delete s.items[v], true;
      if (s.needs.length >= 3) return "Three at most. Take one off first.";
      return s.needs.push(v), true;
    }
    if (k === "access") return (s.access = s.access.includes(v) ? s.access.filter((x) => x !== v) : [...s.access, v]), true;
    const [what, n] = [k.slice(0, k.indexOf(":")), k.slice(k.indexOf(":") + 1)];
    if (!s.needs.includes(n)) return;
    const x = (s.items[n] ??= {});
    if (what === "when") return (x.when = v), true;
    if (what === "from") return (x.from = v), delete x.svc, true;
    if (what === "svc" && fitting(ctx?.services).some((y) => y.id === v)) return (x.svc = v), (x.svcName = fitting(ctx.services).find((y) => y.id === v).name), true;
  },
  wire(root, s, ctx) { wireFlow(root, essentials, s, ctx); },
  lines(s) {
    if (!s.needs.length) return [];
    const where = (x) => (x.from === "service" ? (x.svcName ? `from ${x.svcName}` : "from a service (not chosen)") : x.from === "family" ? "from family or friends" : x.from === "shop" ? "from a shop" : "");
    const out = [{ text: `Most needed: ${list(s.needs.map((n) => n.toLowerCase()))}.`, who: "tenant", ref: "essentials" }];
    for (const n of s.needs) { const x = s.items[n] ?? {}; if (x.when) out.push({ text: `${n}: ${WHEN.find(([k]) => k === x.when)[1].toLowerCase()}${where(x) ? `, ${where(x)}` : ""}.`, who: "both", ref: `essentials:${n}` }); }
    if (s.access.length) out.push({ text: `To get it: ${list(s.access.map((a) => a.replace(/^I /, "they ").replace(/\bmy\b/g, "their").replace(/\bme\b/g, "them")))}.`, who: "tenant", ref: "essentials" });
    for (const a of s.actions ?? []) if (a.kind) out.push({ text: `${a.what}: drafted, not done until the worker confirms it.`, who: a.who, status: "drafted", ref: "essentials" });
    return out;
  },
  nextUp(s) {
    if (!s.needs.length) return "Pick what you need most.";
    const n = s.needs.find((x) => !s.items[x]?.when) ?? s.needs.find((x) => !s.items[x]?.from);
    if (n) return `Decide when and where from for ${n.toLowerCase()}.`;
    return s.needs.some((x) => s.items[x].when === "today") ? "Sort out today's things before the visit ends." : "Agree who does what this week.";
  },
};
