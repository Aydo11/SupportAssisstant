// Fast search on this device (MiniSearch, see vendor.js): residents, properties, staff, services and help guides.
// Built only from what the page's own API calls gave this person (GET /api/residents, /properties, /staff, /services),
// so it never shows anyone they could not already open. Typos and the start of a word still match.
// Pure: give it the MiniSearch class and the lists (the tests pass the npm copy, the page the one served at /vendor/).

export const LOCAL_KIND = { resident: "Residents", property: "Properties", staff: "Staff", service: "Services", guide: "Help guides" };
const OPTIONS = { fields: ["title", "text"], storeFields: ["kind", "title", "text", "href", "hl"],
  // A typo is allowed in words of 4 letters or more (2 from 8): short words would match common words all over the help guides.
  searchOptions: { prefix: true, fuzzy: (term) => (term.length > 3 ? 0.25 : false), boost: { title: 3 }, combineWith: "AND" } };
const join = (...xs) => xs.flat().filter(Boolean).join(" · ");

export function buildIndex(MiniSearch, { residents = [], properties = [], staff = [], services = [], guides = [] } = {}) {
  const ix = new MiniSearch(OPTIONS);
  ix.addAll([
    ...residents.map((r) => ({ id: `r:${r.id}`, kind: "resident", title: r.name, text: join(r.room, r.worker && `Key worker ${r.worker}`, r.archived && "Moved out"), href: `#/residents/${encodeURIComponent(r.id)}` })),
    ...properties.map((p) => ({ id: `p:${p.id}`, kind: "property", title: p.name, text: join(p.address?.lines, p.address?.postcode, p.managingAgent), href: `#/property/${encodeURIComponent(p.id)}` })),
    ...staff.map((s) => ({ id: `s:${s.name}`, kind: "staff", title: s.name, text: join(s.role, s.manager && `Manager ${s.manager}`), href: `#/staff/${encodeURIComponent(s.name)}` })),
    ...services.map((s) => ({ id: `v:${s.id}`, kind: "service", title: s.name, text: join(s.area, s.topics, s.phone), href: "#/settings", hl: s.name })),
    ...guides.map((g, i) => ({ id: `g:${i}`, kind: "guide", title: g.title, text: g.steps.filter((x) => typeof x === "string").join(" "), href: "#/help", hl: g.title })),
  ]);
  return ix;
}

// Up to `each` results per kind, best first, in the order of LOCAL_KIND.
export function findLocal(ix, q, each = 6) {
  const hits = String(q ?? "").trim() ? ix.search(String(q).trim()) : [];
  return Object.keys(LOCAL_KIND).flatMap((k) => hits.filter((h) => h.kind === k).slice(0, each));
}
