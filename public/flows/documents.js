// ID and documents: an illustrated checklist. Have it / need it / not sure, where it is kept, what to do next.
// Never a document number: there is no box for one, and any typed text with a long number or code is refused.
import { esc, list, chips, pairs, art, actionBox, wireFlow } from "./kit.js";

const S = 'fill="var(--c-sky-soft)"';
export const DOCS = [
  { k: "passport", name: "Passport", icon: `<rect x="26" y="16" width="44" height="64" rx="4" ${S}/><circle cx="48" cy="44" r="10"/><path d="M38 44h20M48 34v20M36 66h24"/>` },
  { k: "birth", name: "Birth certificate", icon: `<path d="M24 18h48v60H24z" ${S}/><path d="M34 32h28M34 42h28M34 52h16"/><circle cx="60" cy="64" r="6"/>` },
  { k: "bank", name: "Bank card", icon: `<rect x="14" y="28" width="68" height="42" rx="6" ${S}/><path d="M14 40h68M24 58h14"/>` },
  { k: "address", name: "Proof of address", icon: `<rect x="18" y="26" width="60" height="44" rx="4" ${S}/><path d="m18 30 30 22 30-22"/>` },
  { k: "ni", name: "National Insurance letter", icon: `<path d="M26 14h32l12 12v56H26z" ${S}/><path d="M58 14v12h12M34 44h28M34 54h28M34 64h18"/>` },
  { k: "brp", name: "BRP card or share code", visa: true, icon: `<rect x="14" y="28" width="68" height="42" rx="6" ${S}/><circle cx="32" cy="49" r="8"/><path d="M48 44h24M48 54h16"/>` },
];
const HAVE = [["have", "Have it"], ["need", "Need it"], ["unsure", "Not sure"]];
const KEPT = ["At home, safe", "With family or a friend", "With staff or the office", "I carry it"];
const NEXT = ["Look for it at home", "Ask family or a friend", "Apply for a new one", "Ask an adviser"];

const shown = (s) => DOCS.filter((d) => !d.visa || s.visa);

export const documents = {
  id: "documents",
  title: "Get my ID and documents together",
  short: "ID and documents",
  card: { art: art(`<path d="M20 22h40l12 12v50H20z" fill="var(--c-sky-soft)"/><path d="M60 22v12h12M30 50l6 6 12-12M30 70h28"/><path d="M58 64l8 8 16-20" stroke="var(--c-teal)" stroke-width="5"/>`),
    line: "Tick off your passport, bank card and letters, and what to do about the missing ones." },
  words: /\bid\b|identity|passport|birth cert|document|proof of address|brp|share code|national insurance|\bni\b/i,
  init: () => ({ docs: {}, visa: false, actions: [] }),

  view(s, ctx) {
    const rows = shown(s), done = rows.filter((d) => s.docs[d.k]?.have).length;
    return `<div tabindex="-1" class="fl fl-docs">
      <p class="fl-lead">Go through each one together. We never write down numbers from your documents.</p>
      <div class="fl-progress" aria-hidden="true"><i style="width:${Math.round((done / rows.length) * 100)}%"></i></div>
      <p class="muted">${done} of ${rows.length} checked</p>
      ${chips("visa", [["yes", "Show BRP and share code"]], s.visa ? "yes" : "", "Immigration documents")}
      <ul class="fl-tiles">${rows.map((d) => { const x = s.docs[d.k] ?? {};
        return `<li class="fl-tile${x.have ? ` is-${x.have}` : ""}"><div class="fl-tile-h">${art(d.icon)}<h3>${esc(d.name)}</h3></div>
        ${chips(`have:${d.k}`, HAVE, x.have ?? "", `${d.name}: do you have it?`)}
        ${x.have === "have" ? `<div class="label">Where is it kept?</div>${chips(`kept:${d.k}`, pairs(KEPT), x.kept ?? "", `${d.name}: where is it kept?`)}` : ""}
        ${x.have === "need" || x.have === "unsure" ? `<div class="label">What next?</div>${chips(`next:${d.k}`, pairs(NEXT), x.next ?? "", `${d.name}: what next?`)}
          ${x.next ? actionBox(`act-${d.k}`, { what: `${x.next} (${d.name.toLowerCase()})`, kind: x.next === "Apply for a new one" ? "application" : x.next === "Ask an adviser" ? "referral" : "" }) : ""}` : ""}
        </li>`; }).join("")}</ul></div>`;
  },
  on(k, v, s) {
    if (k === "visa") return (s.visa = !s.visa), true;
    const [what, d] = k.split(":");
    if (!DOCS.some((x) => x.k === d)) return;
    const x = (s.docs[d] ??= {});
    if (what === "have") { x.have = x.have === v ? "" : v; delete x.kept; delete x.next; return true; }
    if (what === "kept") return (x.kept = v), true;
    if (what === "next") return (x.next = v), true;
  },
  wire(root, s, ctx) { wireFlow(root, documents, s, ctx); },
  lines(s) {
    const rows = shown(s).map((d) => ({ d, x: s.docs[d.k] ?? {} })), out = [];
    const have = rows.filter((r) => r.x.have === "have");
    if (have.length) out.push({ text: `Has: ${list(have.map((r) => `${r.d.name.toLowerCase()}${r.x.kept ? ` (${r.x.kept.toLowerCase()})` : ""}`))}.`, who: "tenant", ref: "documents" });
    for (const r of rows.filter((r) => r.x.have === "need" || r.x.have === "unsure"))
      out.push({ text: `${r.d.name}: ${r.x.have === "need" ? "needs it" : "not sure if they have it"}${r.x.next ? `. Next: ${r.x.next.toLowerCase()}` : ""}.`, who: "tenant", ref: `documents:${r.d.k}` });
    for (const a of s.actions ?? []) if (a.kind) out.push({ text: `${a.what}: drafted, not done until the worker confirms it.`, who: a.who, status: "drafted", ref: "documents" });
    return out;
  },
  nextUp(s) {
    const r = shown(s).find((d) => !s.docs[d.k]?.have);
    if (r) return `Check: ${r.name.toLowerCase()}.`;
    const m = shown(s).find((d) => ["need", "unsure"].includes(s.docs[d.k].have) && !s.docs[d.k].next);
    return m ? `Choose what to do next about the ${m.name.toLowerCase()}.` : "All checked. Agree who does the next step.";
  },
};
