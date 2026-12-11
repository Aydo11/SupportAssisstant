// Writes every logo file in this folder from the symbol drawings below (round 1: a-c, round 2: d-f, rounds 3-4: B refined as b1-b5).
// Run: node docs/logo/build.mjs   (no dependencies). Edit a drawing here, not the .svg files.
import { writeFileSync } from "node:fs";

const TEAL = "#1f8a70", AMBER = "#f0b232", INK = "#111418", LIGHT_INK = "#f2f3f5";
// Round 2 palette: brand teal, a deep teal for the word, a mint that reads on dark, one warm apricot accent.
export const PALETTE = { teal: TEAL, deep: "#0e4a3e", mint: "#5fd0ad", apricot: "#f29e4c" };

// Round 3 stone centres: stem bottom to top, then round the bowl.
const STONES = [[10, 25], [10, 18], [10, 11], [16, 7], [22, 10.5], [18, 16]];
// Each laid-across stone sits square to the direction of travel at that point.
const ACROSS = STONES.map(([x, y], i) => { const [a, b] = [STONES[Math.max(i - 1, 0)], STONES[Math.min(i + 1, 5)]];
  return Math.round(Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI + 90); });

// Round 4: a full P on a square grid. A stem of `rows` stones, then a bowl of three that closes back onto
// the stem; the stone that closes the loop is the warm "next step". g = grid step, w = stone size.
const pGrid = (rows, g, w) => {
  const cells = [...Array(rows)].map((_, r) => [0, r]).concat([[1, 0], [2, 1], [1, 2]]);
  const x0 = 16 - g, y0 = 16 - (g * (rows - 1)) / 2;
  return cells.map(([c, r]) => [x0 + c * g, y0 + r * g, w]);
};
const pStones = (stones) => (fg, ac) => stones.map(([x, y, w], i) =>
  `<rect x="${+(x - w / 2).toFixed(2)}" y="${+(y - w / 2).toFixed(2)}" width="${w}" height="${w}" rx="${+(w / 3).toFixed(2)}" fill="${i === stones.length - 1 && ac ? ac : fg}"/>`).join("");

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

  // Round 2. draw(fg, ac, id): ac = null leaves the accent out (one-colour); id keeps mask ids unique on a page.
  // D: a bold P whose counter is an arched doorway, lit from inside.
  d: { name: "Doorway P", round: 2, word: { weight: 800, spacing: -0.7 }, draw: (fg, ac) =>
    `<path fill-rule="evenodd" d="M6 29V3h12a9 9 0 0 1 0 18h-4.5v8zM14 17v-5.5a3.5 3.5 0 0 1 7 0V17z" fill="${fg}"/>` +
    (ac ? `<path d="M14 17v-5.5a3.5 3.5 0 0 1 7 0V17z" fill="${ac}"/>` : "") },
  // E: an arched doorway; a path is cut out of it, rising from the threshold to a warm light.
  e: { name: "Threshold", round: 2, word: { weight: 700, spacing: -0.4, lower: true }, draw: (fg, ac, id = "e") =>
    `<mask id="m${id}"><rect width="32" height="32" fill="#fff"/><path d="M13 31c0-7 6-6.5 6-12.5" fill="none" stroke="#000" stroke-width="3.6" stroke-linecap="round"/><circle cx="16" cy="12" r="4.2" fill="#000"/></mask>` +
    `<path d="M5 30V15C5 8.4 9.9 3 16 3s11 5.4 11 12v15z" fill="${fg}" mask="url(#m${id})"/>` +
    (ac ? `<circle cx="16" cy="12" r="2.6" fill="${ac}"/>` : `<circle cx="16" cy="12" r="2.6" fill="${fg}"/>`) },
  // F: one continuous line: up the wall, over the roof, and out of the house onto the road ahead.
  f: { name: "Onward", round: 2, word: { weight: 600, spacing: 0.2 }, draw: (fg, ac) =>
    (ac ? `<path d="M11.5 27v-5.2a2.5 2.5 0 0 1 5 0V27z" fill="${ac}"/>` : `<path d="M11.5 27v-5.2a2.5 2.5 0 0 1 5 0V27z" fill="${fg}"/>`) +
    `<path d="M5.5 27V14.2L14 6.5l8.5 7.7V21c0 4 2 6 6 6" fill="none" stroke="${fg}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>` },
  // Round 3: B refined. Six stones on an even rhythm (7 units apart), laid as a P; the last stone is the warm one.
  b1: { name: "Stones, round", round: 2, tileScale: 0.88, fullScale: 0.7, word: { weight: 700, spacing: -0.5 }, draw: (fg, ac) =>
    STONES.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="3" fill="${i === 5 && ac ? ac : fg}"/>`).join("") },
  b2: { name: "Stones, paved", round: 2, tileScale: 0.88, fullScale: 0.7, word: { weight: 700, spacing: -0.5 }, draw: (fg, ac) =>
    STONES.map(([x, y], i) => `<rect x="${x - 2.8}" y="${y - 2.8}" width="5.6" height="5.6" rx="1.8" fill="${i === 5 && ac ? ac : fg}"/>`).join("") },
  b3: { name: "Stones, laid across", round: 2, tileScale: 0.88, fullScale: 0.7, word: { weight: 700, spacing: -0.5 }, draw: (fg, ac) =>
    STONES.map(([x, y], i) => `<rect x="${x - 3.5}" y="${y - 2}" width="7" height="4" rx="2" transform="rotate(${ACROSS[i]} ${x} ${y})" fill="${i === 5 && ac ? ac : fg}"/>`).join("") },
  // Round 4: B2 made into a complete P.
  b4: { name: "P of 7 stones", round: 2, tileScale: 1, fullScale: 0.78, word: { weight: 700, spacing: -0.5 }, draw: pStones(pGrid(4, 6.2, 4.8)) },
  b5: { name: "P of 8 stones", round: 2, tileScale: 0.92, fullScale: 0.72, word: { weight: 700, spacing: -0.5 }, draw: pStones(pGrid(5, 5.6, 4.4)) },
};

// The symbol on its teal tile. full = square edge-to-edge (phone home screens round the corners themselves).
export const tile = (k, { size = 32, full = false } = {}) => {
  const o = OPTIONS[k], r2 = o.round === 2, ac = r2 ? PALETTE.apricot : AMBER;
  const scale = full ? o.fullScale ?? (r2 ? 0.6 : 0.75) : o.tileScale ?? (r2 ? 0.72 : 1), off = +(16 * (1 - scale)).toFixed(2);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 32 32">` +
    `<rect width="32" height="32" rx="${full ? 0 : r2 ? 8 : 9}" fill="${TEAL}"/>` +
    (scale === 1 ? o.draw("#fff", ac) : `<g transform="translate(${off} ${off}) scale(${scale})">${o.draw("#fff", ac, k + "t")}</g>`) + `</svg>\n`;
};

// Symbol plus the word. one = a single colour (no tile, mark drawn in that colour).
const lockup = (k, word, one, mode = "light") => {
  const o = OPTIONS[k];
  if (o.round === 2) {
    const w = o.word, mark = one ? o.draw(one, null, k + "1") : o.draw(mode === "dark" ? PALETTE.mint : TEAL, PALETTE.apricot, k + mode);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="156" height="40" viewBox="0 -4 156 40" role="img" aria-label="Pathway">${mark}` +
      `<text x="40" y="24.5" font-family="'Plus Jakarta Sans','Segoe UI',Arial,sans-serif" font-weight="${w.weight}" font-size="23" letter-spacing="${w.spacing}" fill="${one || word}">${w.lower ? "pathway" : "Pathway"}</text></svg>\n`;
  }
  const mark = one ? `<g>${o.draw(one, one)}</g>` : `<rect width="32" height="32" rx="9" fill="${TEAL}"/>${o.draw("#fff", AMBER)}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="168" height="40" viewBox="0 -4 168 40" role="img" aria-label="Pathway">` +
    `${mark}<text x="42" y="23.5" font-family="'Plus Jakarta Sans','Segoe UI',Arial,sans-serif" font-weight="700" font-size="21" letter-spacing="-.3" fill="${one || word}">Pathway</text></svg>\n`;
};

const dir = new URL(".", import.meta.url);
for (const k of Object.keys(OPTIONS)) {
  writeFileSync(new URL(`${k}-on-light.svg`, dir), lockup(k, OPTIONS[k].round === 2 ? PALETTE.deep : INK));
  writeFileSync(new URL(`${k}-on-dark.svg`, dir), lockup(k, LIGHT_INK, null, "dark"));
  writeFileSync(new URL(`${k}-one-colour.svg`, dir), lockup(k, null, TEAL));
  writeFileSync(new URL(`${k}-symbol.svg`, dir), tile(k));
}

// The option the app uses. To swap, change this letter and run this file again.
export const CHOSEN = "b5";
const pub = new URL("../../public/", import.meta.url);
writeFileSync(new URL("icon.svg", pub), tile(CHOSEN));

writeFileSync(new URL("icon-full.svg", dir), tile(CHOSEN, { full: true })); // source for the phone PNGs
// PNGs (icon-32, apple-touch-icon, icon-192, icon-512): open docs/logo/png.html, see README.md.
