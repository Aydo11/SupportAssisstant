// Colour schemes (Settings > Appearance). Each scheme is a main colour and five decorative accents; every shade is worked out
// here so that writing, buttons and icons pass WCAG AA in light and dark mode (themes.test.js checks them all).
// Only --brand* and --c-* (decorative) are ever changed: RAG, safeguarding and warning colours stay as they are in styles.css.

const hex2rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const rgb2hex = (c) => "#" + c.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, "0")).join("");
const lum = (h) => { const [r, g, b] = hex2rgb(h).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const mix = (a, b, t) => rgb2hex(hex2rgb(a).map((v, i) => v * (1 - t) + hex2rgb(b)[i] * t));
function hsl(h) {
  const [r, g, b] = hex2rgb(h), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1)), hue = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(hue * 60 + 360) % 360, s, l];
}
const fromHsl = (h, s, l) => { const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return rgb2hex([0, 8, 4].map((n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)))); };
// The shade of the colour (same hue and strength, lighter or darker) nearest to it that passes the test.
function fit(base, ok) {
  const [h, s, l0] = hsl(base);
  for (let step = 0; step <= 200; step++) for (const l of [l0 - step / 200, l0 + step / 200]) if (l >= 0 && l <= 1 && ok(fromHsl(h, s, l))) return fromHsl(h, s, l);
  return ok("#000000") ? "#000000" : "#ffffff";
}

// The page surfaces from styles.css that writing and icons sit on: Allotment on tablets and laptops, "Your day" on phones.
// A scheme's shades must read on both, so every check below runs against the surfaces of both looks.
export const LOOKS = {
  laptop: {
    light: { card: "#fbfcf9", bg: "#eef2ea", soft: "#e3eadd", raised: "#ffffff", rail: "#f4f7f1", side: "#f4f7f1", muted: "#4c5a4b" },
    dark: { card: "#212821", bg: "#171c17", soft: "#2a322a", raised: "#283028", rail: "#1b211b", side: "#1b211b", muted: "#aab8a6" },
  },
  phone: {
    light: { card: "#fffefc", bg: "#f6f3ee", soft: "#f1ede6", raised: "#ffffff", rail: "#fbf9f5", side: "#fbf9f5", muted: "#5d5850" },
    dark: { card: "#262421", bg: "#1c1b19", soft: "#2f2d29", raised: "#2f2d29", rail: "#21201d", side: "#21201d", muted: "#b4ada2" },
  },
};
export const SURFACES = LOOKS.laptop; // the tablet and laptop look; LOOKS.phone is the phone one
const WHITE = "#ffffff";
const surfaces = (mode) => Object.values(LOOKS).flatMap((l) => { const m = l[mode]; return [m.card, m.bg, m.soft, m.raised, m.rail, m.side]; });
const mutes = (mode) => Object.values(LOOKS).map((l) => l[mode].muted);
const cards = () => Object.values(LOOKS).flatMap((l) => [l.light.card, l.dark.card, l.dark.bg]);

// solid: fill under white icons and words; soft: tinted background; ink: words and icons on cards, the menu and its own soft tint.
function accent(base, mode, aa) {
  const solid = fit(base, (c) => contrast(c, WHITE) >= aa + 0.1), card = SURFACES[mode].card;
  // a gentle tint that grey writing still reads on (very light colours make a dull tint in dark mode, so it is darkened)
  const soft = fit(mode === "light" ? mix(base, WHITE, 0.88) : mix(base, card, 0.78), (c) => mutes(mode).every((m) => contrast(m, c) >= 4.8));
  const ink = fit(base, (c) => [...surfaces(mode), soft].every((s) => contrast(c, s) >= aa + 0.1));
  return { solid, soft, ink };
}

// Shades of the main colour for one mode. Light and dark share the button colours, as styles.css does.
export function brand(base, mode, aa = 4.5) {
  const a = accent(base, mode, aa);
  // --brand: focus rings, bars and fills behind white icons, so 3:1 against white and against the card in both modes and both looks.
  const ring = fit(base, (c) => [WHITE, ...cards()].every((s) => contrast(c, s) >= 3.1));
  const btn = fit(base, (c) => contrast(c, WHITE) >= aa + 0.3), btnHover = mix(btn, "#000000", 0.18);
  const text = fit(base, (c) => [...surfaces(mode), a.soft].every((s) => contrast(c, s) >= aa + 0.1));
  return { "--brand": ring, "--brand-hover": btn, "--btn": btn, "--btn-hover": btnHover, "--brand-text": text, "--brand-soft": a.soft, "--on-brand": WHITE };
}

const SLOTS = ["teal", "sky", "indigo", "violet", "pink"];
// Ready-made schemes. "teal" is the app's own colours from styles.css, so it changes nothing.
export const SCHEMES = [
  { key: "", name: "Pathway teal", main: "#1f8a70" },
  { key: "ocean", name: "Ocean", main: "#0369a1", accents: ["#0e7490", "#0369a1", "#1d4ed8", "#4338ca", "#0f766e"] },
  { key: "forest", name: "Forest", main: "#2f6b3a", accents: ["#2f6b3a", "#4d7c0f", "#0f766e", "#0e7490", "#6d4c9f"] },
  { key: "sunset", name: "Sunset", main: "#c2410c", accents: ["#c2410c", "#b45309", "#be123c", "#9d174d", "#7e22ce"] },
  { key: "berry", name: "Berry", main: "#be185d", accents: ["#be185d", "#a21caf", "#7e22ce", "#9f1239", "#4f46e5"] },
  { key: "lavender", name: "Lavender", main: "#7c3aed", accents: ["#7c3aed", "#6d28d9", "#9333ea", "#4f46e5", "#c026d3"] },
  { key: "slate", name: "Slate", main: "#475569", accents: ["#475569", "#334155", "#5b6b82", "#52525b", "#57534e"] },
  // High contrast: 7:1 for writing, and stronger grey writing and lines.
  { key: "contrast", name: "High contrast", main: "#0b3d91", accents: ["#0b3d91", "#004d40", "#4a148c", "#880e4f", "#1a237e"], aa: 7,
    extra: { light: { "--muted": "#30363d", "--faint": "#3a4048", "--line": "#8a949e", "--line-strong": "#4a525c" }, dark: { "--muted": "#e6e8eb", "--faint": "#d5d9de", "--line": "#6b7684", "--line-strong": "#a0aab6" } } },
];

// The CSS variables a scheme sets in one mode (nothing for the default).
export function schemeVars(key, mode, custom) {
  const s = key === "custom" ? { main: /^#[0-9a-f]{6}$/i.test(custom ?? "") ? custom : "#1f8a70" } : SCHEMES.find((x) => x.key === key);
  if (!s || !s.main || (!s.key && key !== "custom")) return {};
  const aa = s.aa ?? 4.5, v = { ...brand(s.main, mode, aa) };
  (s.accents ?? []).forEach((c, i) => { const a = accent(c, mode, aa); Object.assign(v, { [`--c-${SLOTS[i]}`]: a.solid, [`--c-${SLOTS[i]}-soft`]: a.soft, [`--c-${SLOTS[i]}-ink`]: a.ink }); });
  return { ...v, ...(s.extra?.[mode] ?? {}) };
}
const block = (sel, v) => `${sel}{${Object.entries(v).map(([k, x]) => `${k}:${x}`).join(";")}}`;
export const schemeCss = (key, custom) => (schemeVars(key, "light", custom)["--brand"] ? block("html:root", schemeVars(key, "light", custom)) + block("html:root[data-theme=dark]", schemeVars(key, "dark", custom)) : "");

// Plain words for a picked colour that had to be changed so buttons stay readable.
export function customNote(hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex ?? "")) return "";
  return contrast(hex, WHITE) < 4.8 ? "This colour is quite light, so buttons use a darker shade of it. That keeps the white words on them easy to read." : "";
}

// See-through cards (Settings > Appearance): how much of the card colour stays, in %. The rest is the background showing through, blurred.
// Picked so writing still passes WCAG AA on every background in both modes (cards.test.js). Solid is 100.
export const SEE_THROUGH = { solid: 100, soft: 78, glass: 58 };
// The colour a card ends up when a % of it sits over another colour (what the contrast test reads writing against).
export const over = (card, under, pct) => mix(under, card, pct / 100);

// ---------- Style themes (Settings > Design > Theme) ----------
// A whole look: main colour, page, cards, writing, lines, corners and heading font, in light and dark. Ideas taken from
// the DESIGN.md files in _design-md (named here in `from` only, for the record); the names people see are plain words,
// never a company's name. Fonts are the ones Pathway already has (Inter, Bricolage Grotesque, Fraunces) or the system's.
// Every shade is worked out below so writing passes 4.5:1 and buttons keep white words readable (themes.test.js).
// Light or dark given as [page, card, soft, writing, grey writing, line]; a missing mode is made from the main colour.
// darkMain: a near-black main colour would vanish on a dark page, so dark mode uses the style's own accent instead.
const SANS = "Inter,system-ui,sans-serif", BOLD = '"Bricolage Grotesque",Inter,sans-serif', SERIF = 'Fraunces,Georgia,"Times New Roman",serif';
export const THEMES = [
  { key: "", name: "Pathway", from: "", main: "#1f8a70" },
  // The concept designs from mockups/redesign (mock.css, designs.css), colours as drawn there; dark mode adds to light.
  { key: "allotment", name: "Allotment", from: "Pathway concept: mockups/redesign/designs/allotment", head: '"Bricolage Grotesque",Inter,sans-serif', weight: 700,
    exact: { light: {"--paper": "#eef2ea", "--side": "#f4f7f1", "--card": "#fbfcf9", "--raised": "#ffffff", "--soft": "#e3eadd", "--hover": "#dbe4d4", "--ink": "#1f2a1f", "--strong": "#121a12", "--muted": "#4c5a4b", "--line": "#d8e0d1", "--line2": "#b5c4ac", "--deep": "#28452b", "--deep-2": "#1d3520", "--on-deep-2": "#c9dfc4", "--deep-bar": "#3d5e40", "--deep-fill": "#c4e38a", "--btn": "#2f6b34", "--btn-hover": "#255a2a", "--brand": "#3f8a46", "--brand-soft": "#dcecd8", "--brand-text": "#2a6130", "--r-sm": "14px", "--r": "22px", "--r-btn": "999px", "--mark": "#d9ef9f"},
      dark: {"--deep-2": "#16291a", "--on-deep-2": "#c2d9bd", "--paper": "#171c17", "--side": "#1b211b", "--card": "#212821", "--raised": "#283028", "--soft": "#2a322a", "--hover": "#323b32", "--ink": "#e3eadf", "--strong": "#f4f8f1", "--muted": "#aab8a6", "--line": "#344034", "--line2": "#4d5c4c", "--deep": "#1f3622", "--deep-bar": "#34533a", "--brand-soft": "#26402a", "--brand-text": "#a6dba0", "--mark": "#4f6420"} } },
  { key: "paper", name: "Your day", from: "Pathway concept: mockups/redesign/designs/paper", head: 'Fraunces,Georgia,"Times New Roman",serif', weight: 600,
    exact: { light: {"--paper": "#f6f3ee", "--side": "#fbf9f5", "--card": "#fffefc", "--raised": "#ffffff", "--soft": "#f1ede6", "--hover": "#ece7df", "--ink": "#24221f", "--strong": "#151412", "--muted": "#5d5850", "--line": "#e8e2d9", "--line2": "#d2c9bc", "--deep": "#123f33", "--deep-2": "#0d3128", "--on-deep-2": "#bcd8cd", "--deep-bar": "#2a5c4d", "--deep-fill": "#7fd6b4", "--btn": "#17705a", "--btn-hover": "#125a48", "--brand": "#1f8a70", "--brand-soft": "#e4f3ee", "--brand-text": "#146650", "--mark": "#fbe7a6", "--r-btn": "14px", "--r-sm": "10px", "--r": "16px"},
      dark: {"--paper": "#1c1b19", "--side": "#21201d", "--card": "#262421", "--raised": "#2f2d29", "--soft": "#2f2d29", "--hover": "#37342f", "--ink": "#e8e4dd", "--strong": "#f6f3ee", "--muted": "#b4ada2", "--line": "#3a3732", "--line2": "#57524a", "--deep": "#10372c", "--deep-2": "#0b2a21", "--on-deep-2": "#a9cfc1", "--deep-bar": "#24503f", "--brand-soft": "#21423a", "--brand-text": "#5fd0ad", "--mark": "#5a4a14"} } },
  { key: "marigold", name: "Marigold", from: "Pathway concept: mockups/redesign/designs/marigold", head: 'ui-rounded,"Bricolage Grotesque",Inter,sans-serif', weight: 800,
    exact: { light: {"--paper": "#fdf6ec", "--side": "#fffaf3", "--card": "#ffffff", "--raised": "#ffffff", "--soft": "#f8ecdc", "--hover": "#f3e4d0", "--ink": "#2a1f24", "--strong": "#1a1216", "--muted": "#64555b", "--line": "#eedfcb", "--line2": "#d9c2a4", "--deep": "#3d1d3b", "--deep-2": "#2e142c", "--on-deep-2": "#e8cfe4", "--deep-bar": "#5e3459", "--deep-fill": "#f5b83d", "--btn": "#7a3474", "--btn-hover": "#652a60", "--brand": "#9b4a93", "--brand-soft": "#f6e6f3", "--brand-text": "#7a3474", "--r-sm": "12px", "--r": "18px", "--r-btn": "16px", "--mark": "#ffdf91"},
      dark: {"--on-deep-2": "#e3c9df", "--paper": "#1d1719", "--side": "#211a1d", "--card": "#271f22", "--raised": "#30262a", "--soft": "#30262a", "--hover": "#3a2f33", "--ink": "#efe4e7", "--strong": "#fbf4f6", "--muted": "#bcaab0", "--line": "#3f3337", "--line2": "#5a4a50", "--deep": "#2e1530", "--deep-bar": "#4c2a48", "--brand-soft": "#43263f", "--brand-text": "#f2b6e8", "--mark": "#6a4a10"} } },
  { key: "nightsky", name: "Midnight", from: "Pathway concept: mockups/redesign/designs/midnight", head: '"Bricolage Grotesque",Inter,sans-serif', weight: 800,
    exact: { light: {"--paper": "#f7f7fb", "--side": "#fbfbfe", "--card": "#ffffff", "--raised": "#ffffff", "--soft": "#efeff7", "--hover": "#e6e7f2", "--ink": "#1b1d2e", "--strong": "#0d0f1c", "--muted": "#555a73", "--line": "#e3e4ef", "--line2": "#c4c7dc", "--deep": "#1d1650", "--deep-2": "#150f3d", "--on-deep-2": "#cfc7ff", "--deep-bar": "#372c85", "--deep-fill": "#2dd4bf", "--btn": "#5b3ee6", "--btn-hover": "#4a2fd0", "--brand": "#6a4cf5", "--brand-soft": "#efeafe", "--brand-text": "#4f33d6", "--mark": "#e4dcff", "--r-sm": "10px", "--r": "14px", "--r-btn": "12px"},
      dark: {"--deep-2": "#110d33", "--deep-bar": "#302777", "--on-deep-2": "#cbc3ff", "--paper": "#0d1022", "--side": "#10142b", "--card": "#151a34", "--raised": "#1b2141", "--soft": "#1c2142", "--hover": "#242a4d", "--ink": "#e4e6f4", "--strong": "#ffffff", "--muted": "#a6abc9", "--line": "#272d50", "--line2": "#3d4576", "--btn": "#6a4cf5", "--btn-hover": "#5a3de0", "--brand": "#8b6cff", "--brand-soft": "#28235a", "--brand-text": "#bcacff", "--mark": "#4a3a8c"} } },
  { key: "bluebell", name: "Bluebell", from: "Pathway concept: mockups/redesign/designs/bluebell", head: '"Bricolage Grotesque",Inter,sans-serif', weight: 800,
    exact: { light: {"--paper": "#f4f7fe", "--side": "#f8faff", "--card": "#ffffff", "--raised": "#ffffff", "--soft": "#e8eefc", "--hover": "#dde6fb", "--ink": "#14203d", "--strong": "#0a1430", "--muted": "#47547a", "--line": "#d8e1f5", "--line2": "#b5c4e8", "--deep": "#1446d1", "--deep-2": "#0f379f", "--on-deep-2": "#d5e0ff", "--deep-bar": "#3a66e0", "--deep-fill": "#a8f0c8", "--btn": "#1446d1", "--btn-hover": "#0f379f", "--brand": "#1f5be0", "--brand-soft": "#e3ebfd", "--brand-text": "#1446d1", "--r-sm": "10px", "--r": "14px", "--r-btn": "12px", "--mark": "#cfe0ff"},
      dark: {"--on-deep-2": "#cfdcff", "--paper": "#0c1330", "--side": "#0f1838", "--card": "#131d42", "--raised": "#18234d", "--soft": "#1a2550", "--hover": "#22305f", "--ink": "#e3e9fb", "--strong": "#ffffff", "--muted": "#a9b5da", "--line": "#26336a", "--line2": "#3a4a88", "--deep": "#1238a8", "--deep-bar": "#2c55c8", "--brand-soft": "#1d2d66", "--brand-text": "#a9c1ff", "--mark": "#2b4699"} } },
  { key: "blue", name: "Clear blue", from: "basecamp", main: "#2377d2", radius: [12, 8, 8], head: SANS, weight: 700,
    light: ["#f5f9ff", "#ffffff", "#eff5fc", "#29353c", "#5b656b", "#e1e5e8"] },
  { key: "coral", name: "Warm coral", from: "airbnb", main: "#ff385c", radius: [20, 14, 8], head: SANS, weight: 700,
    light: ["#ffffff", "#ffffff", "#f7f7f7", "#222222", "#5e5e5e", "#dddddd"] },
  { key: "purple", name: "Quiet purple", from: "notion", main: "#5645d4", radius: [12, 8, 8], head: SANS, weight: 700,
    light: ["#f8f7f5", "#ffffff", "#f1efea", "#1f1f1f", "#5f5e5b", "#e6e3dd"] },
  { key: "cream", name: "Cream and ink", from: "intercom", main: "#111111", darkMain: "#65b5ff", radius: [16, 8, 8], head: SANS, weight: 600,
    light: ["#f5f1ec", "#ffffff", "#ebe7e1", "#111111", "#595957", "#d3cec6"] },
  { key: "green", name: "Fresh green", from: "wise", main: "#3d8b1e", radius: [24, 999, 12], head: BOLD, weight: 800,
    light: ["#ffffff", "#ffffff", "#e8ebe6", "#0e0f0c", "#454745", "#d7dcd3"] },
  { key: "tomato", name: "Warm tomato", from: "todoist", main: "#e34432", radius: [15, 8, 8], head: SANS, weight: 700,
    light: ["#fefdfc", "#ffffff", "#fff6f0", "#25221e", "#615e5b", "#e4e4e4"] },
  { key: "sand", name: "Calm sand", from: "oura", main: "#2a72de", radius: [24, 999, 12], head: SERIF, weight: 500,
    light: ["#f7f1e8", "#ffffff", "#efe8dc", "#1c1b1a", "#5d5a55", "#e1dcd3"] },
  { key: "mono", name: "Clean ink", from: "cal", main: "#111111", darkMain: "#3b82f6", radius: [12, 8, 8], head: BOLD, weight: 700,
    light: ["#ffffff", "#ffffff", "#f5f5f5", "#111111", "#5b6170", "#e5e7eb"] },
  { key: "violet", name: "Playful violet", from: "monday", main: "#6161ff", radius: [16, 8, 6], head: BOLD, weight: 700,
    light: ["#f0f3ff", "#ffffff", "#e6eaf9", "#323338", "#535768", "#dddfeb"] },
  { key: "midnight", name: "Midnight ink", from: "superhuman", main: "#1b1938", darkMain: "#8b6cf6", radius: [16, 8, 8], head: SANS, weight: 600,
    light: ["#fafaf8", "#ffffff", "#f1efec", "#292827", "#63605d", "#e8e4dd"],
    dark: ["#0e0c1f", "#1b1938", "#262347", "#f1f0f7", "#bcbac9", "#3f3a52"] },
  { key: "dark", name: "Bold dark", from: "spotify", main: "#1ed760", radius: [8, 999, 8], head: BOLD, weight: 800,
    dark: ["#121212", "#181818", "#1f1f1f", "#ffffff", "#b3b3b3", "#333333"] },
  { key: "navy", name: "Crisp navy", from: "airtable", main: "#1b61c9", radius: [12, 12, 6], head: SANS, weight: 700,
    light: ["#f8fafc", "#ffffff", "#eef1f5", "#181d26", "#41454d", "#dddddd"] },
  { key: "sunny", name: "Sunny blue", from: "miro", main: "#4262ff", radius: [16, 8, 8], head: BOLD, weight: 700,
    light: ["#fafbfc", "#ffffff", "#fff4c4", "#1c1c1e", "#555a6a", "#e0e2e8"] },
];
// The missing mode: a light one from a dark-only style (white paper, the main colour's faint tint), a dark one from the rest.
const madeLight = (m) => ["#f7f8f7", "#ffffff", mix(m, WHITE, 0.92), "#1a1a1a", "#555555", "#dedede"];
const madeDark = (m) => [mix("#121214", m, 0.06), mix("#1c1c1f", m, 0.08), mix("#27272b", m, 0.1), "#ececef", "#b3b3b8", mix("#3a3a40", m, 0.1)];
// One mode's surfaces and shades. Grey writing and the main colour's shades are fitted to these surfaces, not the default ones.
export function themeParts(key, mode) {
  const t = THEMES.find((x) => x.key === key && x.key);
  if (!t) return null;
  const main = (mode === "dark" && t.darkMain) || t.main;
  const [bg, card, soft, ink0, muted0, line] = t[mode] ?? (mode === "light" ? madeLight(main) : madeDark(main));
  const raised = mode === "light" ? WHITE : mix(card, WHITE, 0.04), places = [bg, card, soft, raised];
  const brandSoft = mode === "light" ? mix(main, WHITE, 0.88) : mix(main, card, 0.8);
  const all = [...places, brandSoft];
  const ink = fit(ink0, (c) => all.every((s) => contrast(c, s) >= 7));
  const muted = fit(muted0, (c) => all.every((s) => contrast(c, s) >= 4.6));
  const btn = fit(main, (c) => contrast(c, WHITE) >= 4.8);
  const ring = fit(main, (c) => [WHITE, card, bg].every((s) => contrast(c, s) >= 3.1)); // focus rings, and fills behind white icons
  const text = fit(main, (c) => all.every((s) => contrast(c, s) >= 4.6));
  return { t, bg, card, soft, raised, ink, muted, line, btn, ring, text, brandSoft };
}
// A concept design: its own colours, each checked by the same fit() so it passes; one that already passes is kept exactly.
function exactVars(t, mode) {
  const m = { ...t.exact.light, ...(mode === "dark" ? t.exact.dark : {}) }, card = m["--card"], bg = m["--paper"];
  const places = [bg, card, m["--soft"], m["--raised"], m["--brand-soft"]];
  const reads = (min) => (c) => places.every((x) => contrast(c, x) >= min);
  const btn = fit(m["--btn"], (c) => contrast(c, WHITE) >= 4.6), hover = fit(m["--btn-hover"], (c) => contrast(c, WHITE) >= 4.6);
  return {
    "--bg": bg, "--card": card, "--soft": m["--soft"], "--raised": m["--raised"], "--hover": m["--hover"], "--rail": m["--side"], "--side": m["--side"],
    "--ink": fit(m["--ink"], reads(7)), "--ink-strong": m["--strong"], "--muted": fit(m["--muted"], reads(4.6)), "--faint": fit(m["--muted"], reads(4.6)),
    "--line": m["--line"], "--line-strong": m["--line2"], "--rail-ico": fit(m["--muted"], reads(4.6)), "--rail-btn": card, "--rail-sep": m["--line"],
    "--logo": m["--brand"], "--logo-word": m["--strong"],
    "--brand": fit(m["--brand"], (c) => [WHITE, card, bg].every((x) => contrast(c, x) >= 3.1)), "--brand-hover": hover, "--btn": btn, "--btn-hover": hover,
    "--brand-text": fit(m["--brand-text"], reads(4.6)), "--brand-soft": m["--brand-soft"], "--on-brand": WHITE,
    "--deep": m["--deep"], "--deep-2": m["--deep-2"], "--on-deep-2": m["--on-deep-2"], "--deep-bar": m["--deep-bar"], "--deep-fill": m["--deep-fill"], "--mark": m["--mark"],
    "--session-bg": bg, "--session-card": card, "--session-soft": m["--soft"], "--session-line": m["--line"],
    "--radius": m["--r"], "--radius-sm": m["--r-sm"], "--radius-btn": m["--r-btn"], "--font-head": t.head, "--font-head-weight": t.weight,
  };
}
export function themeVars(key, mode) {
  const ex = THEMES.find((x) => x.key === key && x.exact);
  if (ex) return exactVars(ex, mode);
  const p = themeParts(key, mode);
  if (!p) return {};
  const { t, bg, card, soft, raised, ink, muted, line, btn, ring, text, brandSoft } = p, dark = mode === "dark";
  const [rCard, rBtn, rSm] = t.radius, hover = mix(soft, dark ? WHITE : "#000000", 0.04);
  return {
    "--bg": bg, "--card": card, "--soft": soft, "--raised": raised, "--hover": hover, "--rail": dark ? bg : mix(bg, card, 0.5), "--side": dark ? bg : mix(bg, card, 0.5),
    "--ink": ink, "--ink-strong": ink, "--muted": muted, "--faint": muted, "--line": line, "--line-strong": mix(line, dark ? WHITE : "#000000", 0.18),
    "--rail-ico": muted, "--rail-btn": card, "--rail-sep": line, "--logo": ring, "--logo-word": ink,
    "--brand": ring, "--brand-hover": btn, "--btn": btn, "--btn-hover": mix(btn, "#000000", 0.18), "--brand-text": text, "--brand-soft": brandSoft, "--on-brand": WHITE,
    "--deep": mix(btn, "#000000", 0.45), "--deep-2": mix(btn, "#000000", 0.6), "--on-deep-2": mix(btn, WHITE, 0.8), "--deep-bar": mix(btn, "#000000", 0.25),
    "--session-bg": bg, "--session-card": card, "--session-soft": soft, "--session-line": line,
    "--radius": `${rCard}px`, "--radius-sm": `${rSm}px`, "--radius-btn": `${rBtn}px`, "--font-head": t.head, "--font-head-weight": t.weight,
  };
}
export const themeCss = (key) => (themeVars(key, "light")["--bg"] ? block("html:root", themeVars(key, "light")) + block("html:root[data-theme=dark]", themeVars(key, "dark")) : "");
