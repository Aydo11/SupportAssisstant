// Settings > Design: the look, the session screen and the profile layout, each with a small drawing of what it looks like.
// Look and profile are saved in this browser with the other Appearance choices (shell.js look()); the session screen is
// saved per worker on this device (livegame.js). Every choice only moves and recolours things: no field, button or check is lost.

// The look: "" fits the screen ("Your day" on phones, Allotment on tablets and laptops, as before).
export const DESIGNS = [
  ["", "Fit the screen", "Your day on a phone, Allotment on a tablet or laptop."],
  ["allot", "Allotment", "Fresh greens and a bold, rounded heading font."],
  ["paper", "Your day", "Warm paper, a deep green band and a book-style heading font."],
];
// The resident profile. "" fits the screen; the side panel needs a tablet or laptop, so phones always get one column.
export const PROFILES = [
  ["", "Fit the screen", "Three columns on a wide screen, one on a phone."],
  ["three", "Side panel", "Contents on the left, the page in the middle, the next visit on the right."],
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
const outs = (x, y) => r(x, y, 16, 7, "m-btn", 3.5) + r(x + 19, y, 16, 7, "m-soft", 3.5) + r(x + 38, y, 16, 7, "m-soft", 3.5);
const look = (k) => `<g class="dz-look-${k}">${r(0, 0, 120, 72, "m-bg", 0)}${r(0, 0, 120, 14, k === "paper" ? "m-deep" : "m-card", 0)}<text x="8" y="44" class="m-aa">Aa</text>${r(54, 26, 58, 30, "m-card", 5)}${r(60, 32, 30, 4, "m-ink", 2)}${r(60, 40, 44, 3, "m-line", 1.5)}${r(60, 47, 20, 6, "m-btn", 3)}</g>`;
export const PREVIEW = {
  design: {
    "": `<defs><clipPath id="dz-half"><rect x="60" y="0" width="60" height="72"/></clipPath></defs>${look("allot")}<g clip-path="url(#dz-half)">${look("paper")}</g>`,
    allot: look("allot"),
    paper: look("paper"),
  },
  session: {
    rail: r(0, 0, 120, 72, "m-bg", 0) + r(8, 6, 16, 4, "m-btn", 2) + r(27, 6, 46, 4, "m-line", 2) + r(76, 6, 18, 4, "m-line", 2) + r(97, 6, 15, 4, "m-line", 2) + card(28, 17, 64, 28) + outs(33, 49) + r(28, 60, 64, 6, "m-soft", 3),
    list: r(0, 0, 120, 72, "m-bg", 0) + r(0, 0, 38, 72, "m-card", 0) + [10, 20, 30, 40, 50, 60].map((y, i) => r(5, y, 5, 5, i < 2 ? "m-btn" : "m-line", 2.5) + r(13, y + 1, i === 2 ? 20 : 17, 3, i === 2 ? "m-ink" : "m-line", 1.5)).join("") + r(3, 28, 32, 9, "m-sel", 3) + r(13, 31, 20, 3, "m-ink", 1.5) + card(48, 12, 64, 30) + outs(53, 48),
    classic: r(0, 0, 120, 72, "m-bg", 0) + [8, 22, 36, 50, 64, 78, 92, 106].map((x, i) => `<circle cx="${x + 3}" cy="8" r="4" class="${i < 2 ? "m-btn" : "m-line"}"/>`).join("") + r(6, 16, 108, 6, "m-sel", 3) + card(14, 26, 92, 26) + r(0, 58, 120, 14, "m-card", 0) + r(6, 61, 34, 8, "m-btn", 4) + r(43, 61, 34, 8, "m-soft", 4) + r(80, 61, 34, 8, "m-soft", 4),
    route: `<rect width="120" height="72" fill="#0d1424"/><circle cx="104" cy="12" r="5" fill="#f3f1ea"/><path d="M8 62 C 30 62, 22 40, 50 40 S 92 46, 96 30 S 70 18, 80 10" fill="none" stroke="#5eead4" stroke-width="3" stroke-linecap="round"/>${[[8, 62], [50, 40], [96, 30], [80, 10]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="4.5" fill="${i < 2 ? "#5eead4" : "#3b4660"}" stroke="#0d1424" stroke-width="1.5"/>`).join("")}`,
    cards: `<rect width="120" height="72" fill="#0b211d"/><rect x="10" y="20" width="22" height="30" rx="3" fill="#174a3f" stroke="#5eead4" stroke-width="1"/><rect x="46" y="12" width="28" height="40" rx="3" fill="#fbfaf6"/><rect x="51" y="18" width="16" height="3" rx="1.5" fill="#24221f"/><rect x="51" y="25" width="18" height="2" rx="1" fill="#b9bfd0"/><rect x="88" y="22" width="22" height="30" rx="3" fill="#fbfaf6" transform="rotate(8 99 37)"/>${[0, 1, 2].map((i) => `<rect x="${36 + i * 17}" y="58" width="14" height="10" rx="2" fill="${i ? "#2a4d45" : "#5eead4"}"/>`).join("")}`,
    climb: `<rect width="120" height="72" fill="#1d1733"/>${[0, 1, 2, 3, 4].map((i) => `<rect x="${14 + i * 18}" y="${54 - i * 10}" width="18" height="${18 + i * 10}" fill="${i < 3 ? "#9b84ee" : "#3a3060"}" stroke="#1d1733" stroke-width="1.5"/>`).join("")}<path d="M104 14V4l10 3.5-10 3.5" fill="#f3c35f" stroke="#f3c35f" stroke-width="1"/><circle cx="59" cy="26" r="4" fill="#f3f1ea"/>`,
  },
  profile: {
    "": r(0, 0, 120, 72, "m-bg", 0) + r(6, 10, 74, 52, "m-card", 4) + r(11, 16, 12, 40, "m-soft", 2) + r(26, 16, 30, 40, "m-soft", 2) + r(59, 16, 16, 40, "m-sel", 2) + r(88, 6, 26, 60, "m-card", 5) + r(92, 12, 18, 6, "m-sel", 3) + r(92, 22, 18, 12, "m-soft", 2) + r(92, 37, 18, 12, "m-soft", 2),
    three: r(0, 0, 120, 72, "m-bg", 0) + r(0, 0, 120, 16, "m-sel", 0) + `<circle cx="16" cy="18" r="8" class="m-btn"/>` + [8, 16, 24, 32].map((y) => r(6, 28 + y - 8, 20, 4, "m-line", 2)).join("") + card(32, 26, 50, 40) + r(88, 26, 26, 20, "m-card", 4) + r(92, 30, 16, 4, "m-ink", 2) + r(92, 38, 18, 5, "m-btn", 2.5) + r(88, 50, 26, 16, "m-card", 4),
    one: r(0, 0, 120, 72, "m-bg", 0) + r(30, 0, 60, 12, "m-sel", 0) + `<circle cx="40" cy="13" r="6" class="m-btn"/>` + r(34, 22, 52, 7, "m-soft", 3.5) + r(35, 23, 13, 5, "m-card", 2.5) + card(34, 33, 52, 18) + card(34, 54, 52, 18),
  },
};
export const preview = (group, k) => svg(PREVIEW[group]?.[k] ?? "");
