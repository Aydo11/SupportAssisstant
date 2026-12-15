// Housing options side by side: 2-3 places the tenant types in, what matters most to them highlighted, a shortlist and a
// next step. Viewings, enquiries and the housing register are actions that stay drafted until the worker confirms them.
import { esc, list, chips, pairs, art, field, actionBox, clean, REFUSED, wireFlow } from "./kit.js";

const MATTERS = ["Low rent", "Bills included", "Near family", "Near work", "Near the bus or train", "Step-free", "Quiet", "Safe area"];
// Which row lights up for which thing that matters.
const ROWS = [["area", "Area", ["Near family", "Near work", "Quiet", "Safe area"]], ["rent", "Rent", ["Low rent"]], ["bills", "Bills", ["Bills included"]],
  ["travel", "Travel", ["Near family", "Near work", "Near the bus or train"]], ["access", "Getting in and around", ["Step-free"]]];
const BILLS = [["yes", "Included"], ["some", "Some"], ["no", "Not included"]];
export const NEXT = { viewing: ["Book a viewing", "booking"], enquiry: ["Send an enquiry", "contact"], register: ["Apply to the housing register", "application"] };
const MAX = 3;

export const housing = {
  id: "housing",
  title: "Compare housing options",
  short: "Housing options",
  card: { art: art(`<path d="M14 50 34 32l20 18v30H14z" fill="var(--c-teal-soft)"/><path d="M28 80V62h12v18"/><path d="M50 46 66 32l16 14v34H54" fill="var(--c-sky-soft)"/><path d="M62 80V66h8v14"/>`),
    line: "Put two or three places side by side and see which fits what matters to you." },
  words: /housing|move|flat|tenanc|rent|landlord|register|bidding|accommodation|room/i,
  init: () => ({ matters: [], options: [], actions: [] }),

  view(s) {
    const os = s.options, hot = (keys) => keys.some((m) => s.matters.includes(m));
    return `<div tabindex="-1" class="fl fl-house">
      <h2>What matters most to you?</h2>${chips("matter", pairs(MATTERS), s.matters, "What matters most")}
      ${os.length ? `<div class="fl-compare" role="region" aria-label="Places side by side" tabindex="0"><table><caption class="sr">Places side by side${s.matters.length ? `. Highlighted: what matters to you` : ""}</caption>
        <thead><tr><th scope="col"><span class="sr">Detail</span></th>${os.map((o) => `<th scope="col" class="${o.state === "short" ? "is-short" : o.state === "out" ? "is-out" : ""}">${esc(o.name)}${o.state === "short" ? ' <span class="pill GREEN">Shortlist</span>' : o.state === "out" ? ' <span class="pill soft">Not for me</span>' : ""}</th>`).join("")}</tr></thead>
        <tbody>${ROWS.map(([k, w, keys]) => `<tr class="${hot(keys) ? "fl-hot" : ""}"><th scope="row">${w}${hot(keys) ? ' <span class="sr">(matters to you)</span><span aria-hidden="true"> ★</span>' : ""}</th>${os.map((o) => `<td>${esc(k === "bills" ? BILLS.find(([b]) => b === o.bills)?.[1] ?? "–" : o[k] || "–")}</td>`).join("")}</tr>`).join("")}
        <tr><th scope="row">Decide</th>${os.map((o) => `<td>${chips(`state:${o.id}`, [["short", "Shortlist"], ["out", "Not for me"]], o.state ?? "", `${o.name}: decide`)}
          <button type="button" class="btn ghost sm" data-k="del" data-v="${esc(o.id)}" aria-label="Remove ${esc(o.name)}">Remove</button></td>`).join("")}</tr></tbody></table></div>`
        : '<p class="muted">Add the first place below. You can add up to three.</p>'}
      ${os.length < MAX ? `<details class="fl-add"${os.length ? "" : " open"}><summary>Add a place (${os.length} of ${MAX})</summary><div class="act-grid2">
        ${field("h-name", "Name or street", "", 'maxlength="50" placeholder="e.g. Flat on Oak Road"')}${field("h-area", "Area", "", 'maxlength="40" placeholder="e.g. Erdington"')}
        ${field("h-rent", "Rent", "", 'maxlength="30" placeholder="e.g. £450 a month"')}${field("h-travel", "Travel", "", 'maxlength="50" placeholder="e.g. 10 min bus to work"')}
        ${field("h-access", "Getting in and around", "", 'maxlength="50" placeholder="e.g. Ground floor, no steps"')}</div>
        <div class="label">Bills</div>${chips("newbills", BILLS, s.newBills ?? "", "Bills")}
        <button type="button" class="btn" data-k="add" data-v="">Add place</button></details>` : ""}
      ${os.filter((o) => o.state === "short").map((o) => `<section class="fl-next" aria-label="Next step for ${esc(o.name)}"><h2>Next step for ${esc(o.name)}</h2>
        ${chips(`next:${o.id}`, Object.entries(NEXT).map(([k, [w]]) => [k, w]), o.next ?? "", `Next step for ${o.name}`)}
        ${o.next ? actionBox(`act-${o.id}`, { what: `${NEXT[o.next][0]}: ${o.name}`, kind: NEXT[o.next][1], who: "both" }) : ""}</section>`).join("")}
    </div>`;
  },
  on(k, v, s, ctx, el, root) {
    if (k === "matter") return (s.matters = s.matters.includes(v) ? s.matters.filter((x) => x !== v) : [...s.matters, v]), true;
    if (k === "newbills") return (s.newBills = s.newBills === v ? "" : v), true;
    if (k === "add") {
      if (s.options.length >= MAX) return `Three places at most. Remove one first.`;
      const o = { id: `h${Date.now().toString(36)}${s.options.length}`, bills: s.newBills ?? "" };
      for (const f of ["name", "area", "rent", "travel", "access"]) { const t = clean(root.querySelector(`#h-${f}`)?.value, 50); if (t === null) return REFUSED; o[f] = t; }
      if (!o.name) return "Give the place a name first.";
      s.options.push(o); s.newBills = "";
      return `Added ${o.name}.`;
    }
    if (k === "del") return (s.options = s.options.filter((o) => o.id !== v)), "Removed.";
    const [what, id] = k.split(":"), o = s.options.find((x) => x.id === id);
    if (!o) return;
    if (what === "state") { o.state = o.state === v ? "" : v; if (o.state !== "short") delete o.next; return true; }
    if (what === "next" && NEXT[v]) return (o.next = v), true;
  },
  wire(root, s, ctx) { wireFlow(root, housing, s, ctx); },
  lines(s) {
    const out = [], os = s.options;
    if (s.matters.length) out.push({ text: `What matters most: ${list(s.matters.map((m) => m.toLowerCase()))}.`, who: "tenant", ref: "housing" });
    if (os.length) out.push({ text: `Compared: ${list(os.map((o) => `${o.name}${o.area ? ` (${o.area})` : ""}${o.rent ? `, ${o.rent}` : ""}`))}.`, who: "both", ref: "housing" });
    for (const o of os.filter((x) => x.state)) out.push({ text: `${o.state === "short" ? "Shortlisted" : "Ruled out"}: ${o.name}.`, who: "tenant", ref: `housing:${o.id}` });
    for (const a of s.actions ?? []) if (a.kind) out.push({ text: `${a.what}: drafted, not done until the worker confirms it.`, who: a.who, status: "drafted", ref: "housing" });
    return out;
  },
  nextUp(s) {
    if (!s.matters.length) return "Pick what matters most to you.";
    if (s.options.length < 2) return "Add a place to compare.";
    const short = s.options.filter((o) => o.state === "short");
    if (!short.length) return "Shortlist the place that fits best.";
    const o = short.find((x) => !x.next);
    return o ? `Choose the next step for ${o.name}.` : "Agree who does the next step, and when.";
  },
};
