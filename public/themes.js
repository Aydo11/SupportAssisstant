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
export function themeVars(key, mode) {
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
