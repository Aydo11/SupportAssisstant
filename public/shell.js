// App shell: icon rail, resident sidebar and phone tab bar. Which items show depends on the signed-in person's role.
import { groupFor } from "/timeline.js";
import { skinFor } from "/designs.js";
import { TEXT_SIZES, textSize, setTextSize, applyTextSize } from "/textsize.js";
import { canSeePhotos } from "/photo.js";
import { schemeCss, themeCss, SEE_THROUGH } from "/themes.js";
import { TABS, moreItems, sessionTab } from "/phonetabs.js";
import { copyLink } from "/supportlinks.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const initials = (n) => n.split(" ").map((p) => p[0]).join("").slice(0, 2);

// Line icons, 24px grid, 2px stroke.
const P = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  board: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  today: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  residents: '<circle cx="9" cy="8" r="4"/><path d="M2 21v-1a6 6 0 0 1 12 0v1M16 3.5a4 4 0 0 1 0 8M22 21v-1a6 6 0 0 0-4-5.6"/>',
  files: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  audits: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M9 14l2 2 4-4"/>',
  dashboard: '<path d="M3 3v18h18M8 17v-5M13 17V8M18 17v-9"/>',
  settings: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  add: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  fit: '<path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3M16 21h3a2 2 0 0 0 2-2v-3"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  panel: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M15 3v18"/>',
  close: '<path d="M18 6 6 18M6 6l12 12"/>',
  back: '<path d="m15 18-6-6 6-6"/>',
  upload: '<path d="M12 15V3M7 8l5-5 5 5M5 21h14"/>',
  play: '<path d="M7 4v16l13-8z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  spark: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  pdf: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
  letter: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 5L2 7"/>',
  form: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M12 11h4M12 16h4M8 11h.01M8 16h.01"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  move: '<path d="M2 9V5a2 2 0 0 1 2-2h4l2 2h10a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-2"/><path d="M2 13h10M9 16l3-3-3-3"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  open: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  verified: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
  warn: '<path d="m21.7 18-8-14a2 2 0 0 0-3.4 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3"/><path d="M12 9v4M12 17h.01"/>',
  slot: '<circle cx="12" cy="12" r="9" stroke-dasharray="3 3"/>',
  chevron: '<path d="m9 18 6-6-6-6"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
  video: '<path d="m22 8-6 4 6 4V8z"/><rect x="2" y="6" width="14" height="12" rx="2"/>',
  person: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>',
  clip: '<path d="m21.4 11.1-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/>',
  map: '<path d="M9 3 3 6v15l6-3 6 3 6-3V3l-6 3-6-3zM9 3v15M15 6v15"/>',
  todo: '<rect x="3" y="5" width="6" height="6" rx="1"/><path d="m3 17 2 2 4-4M13 6h8M13 12h8M13 18h8"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>',
  note: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
  bang: '<path d="M12 6v8M12 18.5h.01"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  device: '<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
  flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7"/>',
  digest: '<path d="M4 4h16v16H4zM8 9h8M8 13h8M8 17h5"/>',
  staff: '<circle cx="9" cy="7" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 4a3 3 0 0 1 0 6M21 20c0-2.6-1.6-4.8-4-5.6"/>',
};
P.help = '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>';
P.governance = P.verified;
P.requests = P.letter;
P.weekly = '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4M7 17l3-3 2 2 5-5"/>'; // calendar with a trend line, so it doesn't look like Dashboard
// Risk areas in the guided risk assessment (guided.js LOOK): same 24px stroke style as the rest.
Object.assign(P, {
  mind: '<path d="M12 2v2M4.9 4.9l1.4 1.4M20 12h2M19.1 4.9l-1.4 1.4M15.9 12.6A4 4 0 0 0 10 8.5"/><path d="M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6z"/>',
  heart: '<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z"/>',
  glass: '<path d="M8 22h8M7 10h10M12 15v7M12 15a5 5 0 0 0 5-5c0-2-.5-4-2-8H9c-1.5 4-2 6-2 8a5 5 0 0 0 5 5z"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M14.8 8.6A2.6 2.6 0 0 0 10 10v6M8.5 16h7M8.5 12.5H13"/>',
  receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1z"/><path d="M16 8H8M16 12H8M13 16H8"/>',
  key: '<path d="M2.6 17.4A2 2 0 0 0 2 18.8V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.2a2 2 0 0 0 1.4-.6l.8-.8a6.5 6.5 0 1 0-4-4z"/><circle cx="16.5" cy="7.5" r="1.5"/>',
  scales: '<path d="m16 16 3-8 3 8c-.9.7-1.9 1-3 1s-2.1-.3-3-1zM2 16l3-8 3 8c-.9.7-1.9 1-3 1s-2.1-.3-3-1zM7 21h10M12 3v18M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  lifebuoy: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="4"/><path d="m4.9 4.9 4.3 4.3M14.8 9.2l4.3-4.3M14.8 14.8l4.3 4.3M9.2 14.8l-4.3 4.3"/>',
  briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  pot: '<path d="M2 12h20M20 12v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8M4 8l16-4M8.9 6.8l-.5-1.8a2 2 0 0 1 1.5-2.4l1.9-.5a2 2 0 0 1 2.4 1.5l.5 1.8"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20M2 12h20"/>',
  half: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18"/>',
});
P.chats ='<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>';
export const icon = (name, size = 22) => `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name]}</svg>`;

const ITEMS = {
  home: { label: "Home", href: "#/today" },
  residents: { label: "People", href: "#/residents" },
  files: { label: "Files", href: "#/files" },
  audits: { label: "Audits", href: "#/audits" },
  dashboard: { label: "Dashboard", href: "#/dashboard" },
  governance: { label: "Overview", href: "#/governance/overview" },
  // RSL: each governance list one click from the side.
  gvAgents: { label: "Managing agents", href: "#/governance/agents", icon: "staff" },
  gvProps: { label: "Properties", href: "#/governance/properties", icon: "home" },
  gvTenants: { label: "Tenants (audits)", href: "#/governance/tenants", icon: "person" },
  gvFlags: { label: "Flags", href: "#/governance/flags", icon: "flag" },
  gvRequests: { label: "Requests", href: "#/governance/requests", icon: "letter" },
  gvReports: { label: "Reports", href: "#/governance/reports", icon: "download" },
  digest: { label: "Due this week", href: "#/digest" },
  weekly: { label: "Weekly report", href: "#/weekly" },
  staff: { label: "Staff", href: "#/staff" },
  add: { label: "Add", href: "#/add" },
  chats: { label: "Chats", href: "#/chats" },
  requests: { label: "Record requests", href: "#/requests" },
};
// rail: the menu (laptop top bar; the phone tab bar is phonetabs.js); start: where "#/" lands.
// pages: the pages this role may open (docs/access-levels.md); any other shows "You don't have access to this".
// files: false means the tenant list only, never a tenant's own file. The server enforces the same (access.js).
const FILE_PAGES = ["form", "residents", "property", "visit", "evidence", "journey", "advice", "review"], WRITE_PAGES = ["today", "add", "guided", "roadmap", "swap", "prep", "live", "session", "check", "welfare", "attempt", "record", "log"];
const AUDIT_PAGES = ["audits", "audit", "supportlog", "dayaudit", "workers", "worker", "progress"]; // progress: the team view by worker (progressview.js)
// Top-bar words and places from the mockup (each role's other places sit under More)
const TOP_WORD = { dashboard: "Team", weekly: "Reports" };
const TEAM_TOP = ["home", "dashboard", "residents", "weekly", "chats"];
export const ROLES = {
  worker: { label: "Support worker", rail: ["home", "residents", "files", "weekly", "digest", "chats"], start: "#/today",
    pages: [...FILE_PAGES, ...WRITE_PAGES, "book", "files", "digest", "weekly", "dayaudit", "workers", "worker", "requests", "plan"] },
  manager: { top: TEAM_TOP, label: "Team manager", rail: ["home", "residents", "requests", "files", "audits", "dashboard", "weekly", "staff", "digest", "chats"], start: "#/dashboard",
    pages: [...FILE_PAGES, ...WRITE_PAGES, ...AUDIT_PAGES, "book", "files", "dashboard", "staff", "import", "digest", "weekly", "ailog", "requests", "lonework"] },
  auditor: { top: ["audits", "residents", "weekly"], label: "Internal auditor", rail: ["home", "residents", "requests", "files", "audits", "dashboard", "weekly", "staff", "digest", "chats"], start: "#/audits",
    pages: [...FILE_PAGES, ...WRITE_PAGES, ...AUDIT_PAGES, "files", "dashboard", "staff", "import", "digest", "weekly", "ailog", "accesslog", "requests", "lonework"] },
  agent: { top: ["dashboard", "residents", "weekly", "chats"], label: "Managing agent", rail: ["residents", "dashboard", "weekly", "digest", "chats"], start: "#/dashboard",
    pages: ["residents", "property", "dashboard", "digest", "weekly", "workers"], files: false },
  rsl: { top: ["governance", "gvProps", "gvReports"], label: "RSL", rail: ["governance", "gvAgents", "gvProps", "gvTenants", "gvFlags", "gvRequests", "gvReports", "weekly", "digest", "chats"], start: "#/governance", pages: ["governance", "digest", "weekly"], files: false },
  admin: { top: TEAM_TOP, label: "Admin", rail: ["home", "residents", "requests", "files", "audits", "dashboard", "weekly", "staff", "digest", "chats"], start: "#/dashboard",
    pages: [...FILE_PAGES, ...WRITE_PAGES, ...AUDIT_PAGES, "book", "files", "dashboard", "staff", "import", "digest", "weekly", "ailog", "accesslog", "governance", "requests", "staffaudit", "lonework"] },
};
// Settings (password, photo, theme), Help, the good support guide and Chats (members only, checked by the server) are open to everyone.
// Everyone opens their own staff profile (#/staff/<their name>).
export const canOpenPage = (role, page, id) => page === "settings" || page === "help" || page === "goodsupport" || page === "chats" || (page === "staff" && !!id && decodeURIComponent(id) === me.name) || (!!ROLES[role]?.pages.includes(page) && !(page === "residents" && id && ROLES[role].files === false));
// Who is signed in, from /api/me at start-up. The server checks the role on every request; this only shapes the screens.
let me = { role: "", name: "" };
export const user = () => me;
export { TEXT_SIZES, textSize, setTextSize, applyTextSize };
export const setUser = (u) => { me = u; if (u?.username) applyTextSize(textSize(localStorage, u.username)); };
// Theme: "light", "dark" or "" (match the device). Remembered in this browser.
export const theme = () => localStorage.getItem("theme") || "";
export function setTheme(t) {
  t ? localStorage.setItem("theme", t) : localStorage.removeItem("theme");
  document.documentElement.dataset.theme = t || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  document.querySelector('meta[name="theme-color"]').content = getComputedStyle(document.documentElement).getPropertyValue("--rail").trim();
}
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => !theme() && setTheme(""));
// Page background: a built-in design or one of the person's own pictures, faded so writing stays easy to read. Saved in this browser only.
export const BACKGROUNDS = [["", "Plain"], ["sunrise", "Sunrise"], ["hills", "Hills"], ["dots", "Dots"], ["waves", "Waves"]];
export const FADE = { min: 92, max: 98 }; // below 92% a dark or busy picture can make grey text too faint (checked in both themes)
export const bgPhotos = () => { try { return JSON.parse(localStorage.getItem("bgPhotos") || "[]"); } catch { return []; } };
export function applyBackground() {
  const d = document.documentElement, k = localStorage.getItem("bg") || "", img = k.startsWith("photo:") ? bgPhotos()[+k.slice(6)] : "";
  d.dataset.bg = k.startsWith("photo:") ? (img ? "photo" : "") : k;
  d.dataset.bgKey = img || !k.startsWith("photo:") ? k : "";
  d.style.setProperty("--bg-photo", img ? `url("${img}")` : "none");
  d.style.setProperty("--bg-fade", `${Math.min(FADE.max, Math.max(FADE.min, +localStorage.getItem("bgFade") || 94))}%`);
  // See-through cards: the person's choice, else Soft when a design or picture is behind the page, Solid when it is plain.
  const see = cardLook();
  d.dataset.cards = see;
  d.style.setProperty("--card-see", `${SEE_THROUGH[see]}%`);
}
export const CARD_LOOKS = [["solid", "Solid"], ["soft", "Soft"], ["glass", "Glass"]];
export const cardLook = () => { const k = localStorage.getItem("cardLook"); return k in SEE_THROUGH ? k : localStorage.getItem("bg") ? "soft" : "solid"; };
applyBackground();
// Personal look (Settings > Appearance): colour scheme, menu icon colours, text size, spacing, corners, menu words. Saved in this browser only.
// index.html puts the saved scheme in place before the page paints; this keeps it up to date.
export const LOOK = { scheme: "", custom: "#1f8a70", icons: "", density: "", corners: "", labels: "on", roadmap: "", design: "", profile: "", theme: "" }; // menu words on unless the person hides them
// Settings > Design. design: the look ("" fits the screen: "Your day" on phones, Allotment on tablets and laptops, as index.html works it out too).
const PHONE = matchMedia("(max-width:599px)");

// A Look picked before the themes came (design: "allot" or "paper") becomes the matching theme, which sets the same colours.
const fromDesign = (l) => (l.design && !l.theme ? { ...l, theme: l.design === "allot" ? "allotment" : "paper", design: "" } : l);
export const look = () => { try { return fromDesign({ ...LOOK, ...JSON.parse(localStorage.getItem("look") || "{}") }); } catch { return { ...LOOK }; } };
export function applyLook() {
  const l = look(), d = document.documentElement, css = schemeCss(l.scheme, l.custom) + themeCss(l.theme); // a theme (Settings > Design) after the scheme, so it wins
  for (const k of ["icons", "density", "corners", "labels", "profile"]) l[k] ? d.setAttribute(`data-look-${k}`, l[k]) : d.removeAttribute(`data-look-${k}`);
  d.dataset.skin = skinFor(l.design, PHONE.matches);
  let tag = document.getElementById("look-css");
  if (!tag) document.head.append((tag = Object.assign(document.createElement("style"), { id: "look-css" })));
  tag.textContent = css;
  localStorage.setItem("lookCss", css);
}
PHONE.addEventListener?.("change", () => applyLook()); // a tablet turned, or a window made narrower
export const setLook = (changes) => { localStorage.setItem("look", JSON.stringify(changes ? { ...look(), ...changes } : LOOK)); applyLook(); };
applyLook();
// Printouts and PDFs are always light.
let printTheme;
addEventListener("beforeprint", () => { printTheme = document.documentElement.dataset.theme; document.documentElement.dataset.theme = "light"; });
addEventListener("afterprint", () => (document.documentElement.dataset.theme = printTheme));
// Profile photos: the resident's photo, or initials when there is none or the role must not see photos (RSL).
export const photoUrl = (r) => (r.photo && canSeePhotos(user().role) ? `/api/photo?id=${encodeURIComponent(r.id)}&file=${encodeURIComponent(r.photo.file)}&as=${user().role}` : "");
// Initials circles get one of five accent colours, always the same for the same name.
export const tint = (name = "") => ` t${[...name].reduce((h, c) => h + c.charCodeAt(0), 0) % 5}`;
export const avatar = (r, cls = "") => { const src = photoUrl(r); return src ? `<img class="avatar ${cls}" src="${src}" alt="${esc(r.name)}">` : `<span class="avatar ${cls}${tint(r.name)}">${esc(initials(r.name))}</span>`; };
let staffPhotos = {};
export const setStaffPhotos = (m) => (staffPhotos = m ?? {});
export const staffPhotoUrl = (name) => (staffPhotos[name] ? `/api/staff-photo?name=${encodeURIComponent(name)}&file=${encodeURIComponent(staffPhotos[name])}` : "");
const meFace = (u) => (staffPhotoUrl(u.name) ? `<img src="${staffPhotoUrl(u.name)}" alt="">` : `<span>${esc(initials(u.name))}</span>`);
// An empty list: a picture, a short friendly line and one helpful next step (a link or button, already built).
export const emptyState = (ico, title, text = "", action = "") => `<div class="card pp-empty"><span class="pp-empty-art" aria-hidden="true">${icon(ico, 32)}</span><h2>${esc(title)}</h2>${text ? `<p class="muted">${esc(text)}</p>` : ""}${action}</div>`;
export const canAdd = () => ["worker", "manager", "auditor", "admin"].includes(user().role);
export const canEditProps = () => ["manager", "auditor", "admin"].includes(user().role); // the server refuses POST /api/properties for anyone else


export function counts(residents, today) {
  const g = { today: 0, week: 0, attention: 0 };
  for (const r of residents) g[groupFor(r, today)]++;
  return { ...g, red: residents.filter((r) => r.audit?.rag === "RED").length };
}

// Unread chat messages, kept up to date by the chat feed (chat.js) without redrawing the page.
let chatUnread = 0, chatMentions = 0;
const chatTip = () => `Chats${chatUnread ? `: ${chatUnread} unread ${chatUnread === 1 ? "message" : "messages"}${chatMentions ? `, ${chatMentions} mentioning you` : ""}` : ""}`;
export function setChatBadge(n, mentions = 0) {
  chatUnread = n; chatMentions = mentions;
  document.querySelectorAll('a[href="#/chats"]').forEach((a) => {
    a.querySelector(".badge")?.remove();
    if (n) a.insertAdjacentHTML("beforeend", `<b class="badge" aria-hidden="true">${n > 9 ? "9+" : n}</b>`);
    a.setAttribute("aria-label", chatTip());
    if (a.dataset.tip) a.dataset.tip = chatTip();
  });
  const more = document.querySelector(".tabbar .tab-more");
  if (more) { more.querySelector(".badge")?.remove(); more.insertAdjacentHTML("beforeend", moreBadge()); }
}
// The More tab's badge: what its places have waiting, chats included (chats sit under More on a phone).
let moreBase = 0;
const moreBadge = () => { const n = moreBase + (moreHasChats() ? chatUnread : 0); return n ? `<b class="badge" aria-hidden="true">${n > 9 ? "9+" : n}</b>` : ""; };
const moreHasChats = () => moreItems(user().role, (ROLES[user().role] ?? ROLES.manager).rail).includes("chats");
let lastHere = "";
export function renderShell(residents, here, current, today) {
  const u = user(), role = ROLES[u.role] ?? ROLES.manager, c = counts(residents, today);
  const mine = u.role === "worker" ? counts(residents.filter((r) => r.worker === u.name), today) : c; // Today shows only a worker's own residents
  // Each badge counts exactly what the page it opens lists first: Today's two lists, the Residents "Needs attention" filter, RED audits.
  const badge = { home: mine.today + mine.attention, residents: c.attention, audits: c.red, chats: chatUnread, requests: residents.filter((r) => r.requests?.some((q) => q.open)).length };
  const says = { home: "to see today (due today or needing attention)", residents: "are overdue (visit or action late, or audited RED)", audits: "audited RED", requests: "with records requested, not yet submitted" };
  const href = (k) => (k === "residents" && badge.residents ? "#/residents?filter=attention" : ITEMS[k].href);
  const pip = (k) => (badge[k] ? `<b class="badge" aria-hidden="true">${badge[k] > 9 ? "9+" : badge[k]}</b>` : "");
  const tip = (k) => k === "chats" ? chatTip() : `${ITEMS[k].label}${badge[k] ? `: ${badge[k]} ${badge[k] === 1 ? "resident" : "residents"} ${badge[k] === 1 ? says[k].replace("are ", "is ") : says[k]}` : ""}`;
  const sub = { agent: "gvAgents", property: "gvProps", tenant: "gvTenants" }[location.hash.split("/")[2]];
  const gvOn = sub ?? Object.keys(ITEMS).find((k) => k.startsWith("gv") && location.hash.startsWith(ITEMS[k].href));
  const active = (k) => (k.startsWith("gv") ? k === gvOn : k === "governance" ? here === k && !gvOn : here === k), grow = here !== lastHere ? " grow" : "";
  lastHere = here;
  const railLink = (k) => `<a href="${href(k)}" class="rail-i${active(k) ? ` on${grow}` : ""}" data-k="${k}" aria-label="${tip(k)}" data-tip="${tip(k)}"${active(k) ? ' aria-current="page"' : ""}>${icon(k === "home" ? "board" : ITEMS[k].icon ?? k)}<span class="rail-l" aria-hidden="true">${k === "home" ? "Today" : TOP_WORD[k] ?? ITEMS[k].label}</span>${pip(k)}</a>`;
  // Tablets and laptops: one top bar. Chats and the first three places are links; the rest sit under More.
  const main = role.top ?? role.rail.filter((k) => k !== "chats").slice(0, 3).concat(role.rail.includes("chats") ? ["chats"] : []), more = role.rail.filter((k) => !main.includes(k));
  document.body.classList.add("no-side"); // no residents side list any more 
  const moreN = more.reduce((n, k) => n + (badge[k] || 0), 0);
  document.querySelector(".rail").innerHTML = `<a href="#/" class="rail-logo" aria-label="Pathway, home"><img src="/icon.svg" width="30" height="30" alt=""><span class="tb-word" aria-hidden="true">Pathway</span></a>
    <div class="tb-links">${main.map(railLink).join("")}${more.length || canAdd() ? `<details class="tb-more"><summary class="rail-i${more.some(active) ? " on" : ""}" aria-label="More places${moreN ? `, ${moreN} to look at` : ""}"><span class="rail-l" aria-hidden="true">More</span>${moreN ? `<b class="badge" aria-hidden="true">${moreN > 9 ? "9+" : moreN}</b>` : ""}</summary><div class="tb-menu">${more.map(railLink).join("")}${canAdd() ? `<button type="button" class="rail-i tenant-links" aria-haspopup="dialog">${icon("link")}<span class="rail-l">Pages for tenants</span></button>` : ""}</div></details>` : ""}</div>
    <button class="rail-i search-btn tb-search" aria-label="Search (Ctrl+K)">${icon("search")}<span class="rail-l" aria-hidden="true">Search or jump to…</span><kbd aria-hidden="true">Ctrl K</kbd></button><button class="rail-i asst-btn tb-ask" aria-label="Ask for help: open the AI">${icon("spark")}<span class="rail-l" aria-hidden="true">Ask</span></button>
    <div class="rail-end"><a href="#/help" class="rail-i${active("help") ? " on" : ""}" aria-label="Help" data-tip="Help"${active("help") ? ' aria-current="page"' : ""}>${icon("help")}<span class="rail-l" aria-hidden="true">Help</span></a><a href="#/settings" class="rail-i${active("settings") ? " on" : ""}" aria-label="Settings" data-tip="Settings">${icon("settings")}<span class="rail-l" aria-hidden="true">Settings</span></a>
      <a href="#/staff/${encodeURIComponent(u.name)}" class="me" aria-label="Your profile: ${esc(u.name)}, ${role.label}" data-tip="${esc(u.name)} · ${role.label}">${meFace(u)}<i>${esc(role.label.split(" ").map((w) => w[0]).join(""))}</i></a></div>`;

  shellResidents = residents;
  // Phone tab bar (phonetabs.js): the role's main places, Session (workers), Assistant and More. The current tab is marked.
  const tabs = TABS[u.role] ?? TABS.manager, extra = moreItems(u.role, role.rail);
  moreBase = extra.filter((k) => k !== "chats").reduce((n, k) => n + (badge[k] || 0), 0);
  const word = (k) => ({ home: "Today", dashboard: "Team", governance: "Overview", gvTenants: "Tenants", digest: "This week" })[k] ?? ITEMS[k].label;
  const go = tabs.includes("session") ? sessionTab(residents, u.name, today) : null, moreOn = extra.some(active) || ["settings", "help", "staff"].includes(here);
  document.querySelector(".tabbar").innerHTML = tabs.map((k) => k === "session"
    ? (go ? `<a href="${go.href}" class="tab-session" aria-label="Session: ${esc(go.label)}">${icon("todo")}<span aria-hidden="true">Session</span></a>`
      : `<button type="button" class="tab-start" aria-haspopup="dialog" aria-label="Session: pick who you are visiting">${icon("todo")}<span aria-hidden="true">Session</span></button>`)
    : k === "ask" ? `<button type="button" class="asst-btn tab-ask" aria-label="Ask the AI">${icon("spark")}<span aria-hidden="true">Ask the AI</span></button>`
    : k === "more" ? `<button type="button" class="tab-more${moreOn ? " on" : ""}" aria-haspopup="dialog"${moreOn ? ' aria-current="page"' : ""}>${icon("more")}<span>More</span>${moreBadge()}</button>`
    : `<a href="${href(k)}" data-k="${k}" aria-label="${tip(k).replace(/^Home/, "Today")}"${active(k) ? ' aria-current="page"' : ""}>${icon(k === "home" ? "board" : ITEMS[k].icon ?? k)}<span>${word(k)}</span>${pip(k)}</a>`).join("");
  Object.assign(document.querySelector(".mtop .me"), { innerHTML: meFace(u), href: `#/staff/${encodeURIComponent(u.name)}` });
}

// Phone tab bar: Session (with no visit to carry on or get ready for) and More open a short sheet.
let shellResidents = [];
function tabSheet(title, rows) {
  const d = Object.assign(document.createElement("dialog"), { className: "tb-sheet" });
  d.setAttribute("aria-label", title);
  d.innerHTML = `<div class="tb-sheet-in"><div class="tb-sheet-head"><h2>${esc(title)}</h2><button type="button" class="btn ghost sm" data-close>Close</button></div><div class="tb-sheet-list">${rows}</div></div>`;
  d.addEventListener("close", () => d.remove());
  d.addEventListener("click", (e) => { if (e.target === d || e.target.closest("[data-close], a, .search-btn")) d.close(); });
  document.body.append(d);
  d.showModal();
  return d;
}
const sheetRow = (href, ico, label, sub = "") => `<a class="tb-row" href="${href}">${ico}<span><b>${esc(label)}</b>${sub ? `<span>${esc(sub)}</span>` : ""}</span></a>`;
document.addEventListener("click", (e) => {
  if (e.target.closest(".tabbar .tab-start")) {
    const d = tabSheet("Session", `<button type="button" class="tb-row" data-pick="prep">${icon("todo")}<span><b>Start a visit</b><span>Get ready, then run the session</span></span></button>
      <button type="button" class="tb-row" data-pick="record">${icon("phone")}<span><b>Record a call</b><span>A phone call, text or quick contact</span></span></button>
      ${canAdd() ? sheetRow("#/add", icon("add"), "Add a resident") : ""}`);
    d.addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-pick]");
      if (!b) return;
      const mine = shellResidents.filter((r) => r.worker === user().name), list = mine.length ? mine : shellResidents;
      d.querySelector("h2").textContent = b.dataset.pick === "prep" ? "Who are you visiting?" : "Who was it with?";
      d.querySelector(".tb-sheet-list").innerHTML = list.map((r) => sheetRow(`#/${b.dataset.pick}/${r.id}`, avatar(r, "sm"), r.name, r.room.split(",")[0])).join("") || `<p class="muted">No residents yet.</p>`;
      d.querySelector(".tb-sheet-list a")?.focus();
    });
  }
  if (e.target.closest(".tabbar .tab-more")) {
    const u = user(), role = ROLES[u.role] ?? ROLES.manager;
    tabSheet("More", `<button type="button" class="tb-row search-btn">${icon("search")}<span><b>Search</b><span>People, notes, proofs and flags</span></span></button>` + sheetRow(`#/staff/${encodeURIComponent(u.name)}`, icon("person"), "Your profile", role.label)
      + moreItems(u.role, role.rail).map((k) => sheetRow(ITEMS[k].href, icon(k === "home" ? "board" : ITEMS[k].icon ?? k), k === "home" ? "Today" : ITEMS[k].label, k === "chats" && chatUnread ? `${chatUnread} unread` : "")).join("")
      + (canAdd() ? `<button type="button" class="tb-row tenant-links" aria-haspopup="dialog">${icon("link")}<span><b>Pages for tenants</b><span>Open or copy a link to share</span></span></button>` : "")
      + sheetRow("#/settings", icon("settings"), "Settings") + sheetRow("#/help", icon("help"), "Help"));
  }
});
// Pages a tenant opens on their own phone. No sign-in is needed to read them.
const TENANT_PAGES = [["/support.html", "Get support", "Urgent help and trusted information"], ["/my-place.html", "My Week", "Practise planning a week"]];
document.addEventListener("click", (e) => {
  if (!e.target.closest(".tenant-links")) return;
  document.querySelectorAll(".tb-sheet, .tb-more[open]").forEach((x) => (x.close ? x.close() : x.removeAttribute("open")));
  const d = tabSheet("Pages for tenants", TENANT_PAGES.map(([path, name, what]) => `<div class="tb-share"><div><b>${name}</b><span class="muted">${what}</span></div><a class="btn ghost" href="${path}" target="_blank" rel="noopener">Open<span class="sr"> ${name} in a new tab</span></a><button type="button" class="btn ghost" data-copy="${location.origin}${path}"><span data-l>Copy link</span><span class="sr"> to ${name}</span></button></div>`).join("") + `<p class="sr" role="status"></p>`);
  d.addEventListener("click", (ev) => { const b = ev.target.closest("[data-copy]"); if (b) copyLink(b, b.dataset.copy, (words) => (d.querySelector("[role=status]").textContent = words)); });
});
// The More menu in the top bar closes on a click elsewhere, on a choice, or on Escape.
document.addEventListener("click", (e) => document.querySelectorAll(".tb-more[open]").forEach((d) => (!d.contains(e.target) || e.target.closest(".tb-menu a")) && d.removeAttribute("open")));
// Phone: the menu button and scrim.
document.addEventListener("click", (e) => {
  const btn = e.target.closest(".drawer-btn, .mtop .menu");
  if (btn) { const open = document.body.classList.toggle("drawer"); document.querySelectorAll(".drawer-btn, .mtop .menu").forEach((b) => b.setAttribute("aria-expanded", open)); if (open) document.querySelector("#side-q")?.focus(); return; }
  if (document.body.classList.contains("drawer") && (e.target.closest(".side-row, .side-more") || e.target.classList.contains("scrim"))) document.body.classList.remove("drawer");
  if (e.target.classList.contains("scrim")) document.body.classList.remove("sheet-open");
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape") { document.body.classList.remove("drawer", "sheet-open"); document.querySelectorAll(".tb-more[open]").forEach((d) => d.removeAttribute("open")); } });
// Typing in a box (a phone keyboard is open): the tab bar hides so it never covers what is typed.
const typing = (el) => el?.matches?.("textarea, select, [contenteditable=''], [contenteditable=true], input:not([type=checkbox], [type=radio], [type=button], [type=submit], [type=range], [type=file], [type=color])");
// Things placed above the bar (the assistant window) measure again when it hides or shows.
const setTyping = (on) => document.body.classList.contains("typing") !== on && (document.body.classList.toggle("typing", on), dispatchEvent(new Event("resize")));
document.addEventListener("focusin", (e) => setTyping(!!typing(e.target)));
document.addEventListener("focusout", (e) => typing(e.target) && !typing(e.relatedTarget) && setTyping(false));
