// Settings > Design: the look and the profile layout, each with a small drawing of what it looks like.
// Saved in this browser with the other Appearance choices (shell.js look()). Every choice only moves and recolours things:
// no field, button or check is lost. The session screen has one layout (its own redesign).

// The look: "" fits the screen ("Your day" on phones, Allotment on tablets and laptops, as before).
export const DESIGNS = [
  ["", "Fit the screen", "Your day on a phone, Allotment on a tablet or laptop."],
  ["allot", "Allotment", "Fresh greens and a bold, rounded heading font."],
  ["paper", "Your day", "Warm paper, a deep green band and a book-style heading font."],
];
// The resident profile. "" fits the screen; the side panel needs a tablet or laptop, so phones always get one column.
export const PROFILES = [
  ["", "Fit the screen", "Three columns on a wide screen, one on a phone."],
  ["top", "Next visit on top", "Contents on the left, the next visit across the top, the page underneath: more room to read."],
  ["one", "One column", "Everything in one column, with a switch at the top for Summary, Timeline and the rest."],
];
// Which look a page uses: the person's pick, else by screen width.
export const skinFor = (design, phone) => (design === "paper" || design === "allot" ? design : phone ? "paper" : "allot");
export const pick = (list, v) => (list.some(([k]) => k === v) ? v : "");

// Small drawings (120 x 72). Classes take the page's colours (redesign/records.css .dz-*), so they follow
// the colour scheme and dark mode; the look drawings show that look's own paper and ink.
const svg = (body) => `<svg class="dz-mini" viewBox="0 0 120 72" aria-hidden="true" focusable="false">${body}</svg>`;
const r = (x, y, w, h, c, rx = 3) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" class="${c}"/>`;
const card = (x, y, w, h) => r(x, y, w, h, "m-card", 4) + r(x + 6, y + 6, w * 0.5, 4, "m-ink", 2) + r(x + 6, y + 14, w - 12, 3, "m-line", 1.5) + r(x + 6, y + 20, w * 0.7, 3, "m-line", 1.5);
const look = (k) => `<g class="dz-look-${k}">${r(0, 0, 120, 72, "m-bg", 0)}${r(0, 0, 120, 14, k === "paper" ? "m-deep" : "m-card", 0)}<text x="8" y="44" class="m-aa">Aa</text>${r(54, 26, 58, 30, "m-card", 5)}${r(60, 32, 30, 4, "m-ink", 2)}${r(60, 40, 44, 3, "m-line", 1.5)}${r(60, 47, 20, 6, "m-btn", 3)}</g>`;
export const PREVIEW = {
  design: {
    "": `<defs><clipPath id="dz-half"><rect x="60" y="0" width="60" height="72"/></clipPath></defs>${look("allot")}<g clip-path="url(#dz-half)">${look("paper")}</g>`,
    allot: look("allot"),
    paper: look("paper"),
  },
  profile: {
    "": r(0, 0, 120, 72, "m-bg", 0) + r(6, 10, 74, 52, "m-card", 4) + r(11, 16, 12, 40, "m-soft", 2) + r(26, 16, 30, 40, "m-soft", 2) + r(59, 16, 16, 40, "m-sel", 2) + r(88, 6, 26, 60, "m-card", 5) + r(92, 12, 18, 6, "m-sel", 3) + r(92, 22, 18, 12, "m-soft", 2) + r(92, 37, 18, 12, "m-soft", 2),
    top: r(0, 0, 120, 72, "m-bg", 0) + r(0, 0, 120, 16, "m-sel", 0) + `<circle cx="16" cy="18" r="8" class="m-btn"/>` + [8, 16, 24, 32].map((y) => r(6, 28 + y - 8, 20, 4, "m-line", 2)).join("") + r(32, 24, 40, 14, "m-card", 4) + r(36, 28, 16, 4, "m-ink", 2) + r(76, 24, 38, 14, "m-card", 4) + r(80, 29, 18, 5, "m-btn", 2.5) + card(32, 42, 82, 26),
    one: r(0, 0, 120, 72, "m-bg", 0) + r(30, 0, 60, 12, "m-sel", 0) + `<circle cx="40" cy="13" r="6" class="m-btn"/>` + r(34, 22, 52, 7, "m-soft", 3.5) + r(35, 23, 13, 5, "m-card", 2.5) + card(34, 33, 52, 18) + card(34, 54, 52, 18),
  },
};
export const preview = (group, k) => svg(PREVIEW[group]?.[k] ?? "");
