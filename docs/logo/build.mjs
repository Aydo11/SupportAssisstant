// Writes every logo file in this folder from the three symbol drawings below.
// Run: node docs/logo/build.mjs   (no dependencies). Edit a drawing here, not the .svg files.
import { writeFileSync } from "node:fs";

const TEAL = "#1f8a70", AMBER = "#f0b232", INK = "#111418", LIGHT_INK = "#f2f3f5";

// Each drawing sits on a 32x32 grid. fg = main mark colour, ac = accent colour.
export const OPTIONS = {
  // A: a winding path (the journey map) that rises to a lit doorway.
  a: { name: "Journey", draw: (fg, ac) =>
    `<path d="M19 15.5V10a3 3 0 0 1 6 0v5.5z" fill="${ac}"/>` +
    `<path d="M17.5 15.5V10a4.5 4.5 0 0 1 9 0v5.5" fill="none" stroke="${fg}" stroke-width="2.2" stroke-linejoin="round"/>` +
    `<path d="M5.5 25.5h4c4.5 0 4.5-5 9-5 2.8 0 3.5-2 3.5-5" fill="none" stroke="${fg}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>` },
  // B: stepping stones that make a P.
  b: { name: "Stepping stones", draw: (fg, ac) =>
    [[11, 24.5], [11, 18.5], [11, 12.5], [16.5, 8.8], [21.6, 12.5], [17.2, 17.6]]
      .map(([x, y], i) => `<ellipse cx="${x}" cy="${y}" rx="2.6" ry="2.3" fill="${i === 5 ? ac : fg}"/>`).join("") },
  // C: a house outline whose open door leads out onto a path.
  c: { name: "Open door", draw: (fg, ac) =>
    `<path d="M7 15.5 16 8l9 7.5" fill="none" stroke="${fg}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M10 14v9.5h3M22 14v9.5h-3" fill="none" stroke="${fg}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M14 23.5V17h4v6.5z" fill="${ac}"/>` +
    `<path d="M16 23.5c0 3.2 5 2.6 5 6.3" fill="none" stroke="${fg}" stroke-width="2.2" stroke-linecap="round"/>` },
};

// The symbol on its teal tile. full = square edge-to-edge (phone home screens round the corners themselves).
export const tile = (k, { size = 32, full = false } = {}) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 32 32">` +
  `<rect width="32" height="32" rx="${full ? 0 : 9}" fill="${TEAL}"/>` +
  (full ? `<g transform="translate(4 4) scale(.75)">${OPTIONS[k].draw("#fff", AMBER)}</g>` : OPTIONS[k].draw("#fff", AMBER)) + `</svg>\n`;

// Symbol plus the word. one = a single colour (no tile, mark drawn in that colour).
const lockup = (k, word, one) => {
  const mark = one ? `<g>${OPTIONS[k].draw(one, one)}</g>` : `<rect width="32" height="32" rx="9" fill="${TEAL}"/>${OPTIONS[k].draw("#fff", AMBER)}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="168" height="40" viewBox="0 -4 168 40" role="img" aria-label="Pathway">` +
    `${mark}<text x="42" y="23.5" font-family="'Plus Jakarta Sans','Segoe UI',Arial,sans-serif" font-weight="700" font-size="21" letter-spacing="-.3" fill="${one || word}">Pathway</text></svg>\n`;
};

const dir = new URL(".", import.meta.url);
for (const k of Object.keys(OPTIONS)) {
  writeFileSync(new URL(`${k}-on-light.svg`, dir), lockup(k, INK));
  writeFileSync(new URL(`${k}-on-dark.svg`, dir), lockup(k, LIGHT_INK));
  writeFileSync(new URL(`${k}-one-colour.svg`, dir), lockup(k, null, TEAL));
  writeFileSync(new URL(`${k}-symbol.svg`, dir), tile(k));
}

// The option the app uses. To swap, change this letter and run this file again.
export const CHOSEN = "a";
const pub = new URL("../../public/", import.meta.url);
writeFileSync(new URL("icon.svg", pub), tile(CHOSEN));

writeFileSync(new URL("icon-full.svg", dir), tile(CHOSEN, { full: true })); // source for the phone PNGs
// PNGs (icon-32, apple-touch-icon, icon-192, icon-512): open docs/logo/png.html, see README.md.
