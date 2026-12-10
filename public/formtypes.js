// The standard form TYPES the app thinks in, and each provider's own form codes mapped onto them.
// Shared by the server, the browser and the tests. Admins add or rename codes in Settings (useFormSets loads them).
export const TYPES = { needs: "Needs assessment", risk: "Risk assessment", plan: "Support plan", review: "Review", note: "Session note", licence: "Licence / tenancy", hb: "HB claim", proof: "Proof" };
// The signed forms the app reads risks, goals and needs from.
export const READ_TYPES = ["needs", "risk", "plan"];

// guess: true marks a mapping nobody has confirmed against the provider's real forms yet.
export const DEFAULT_SETS = {
  sd: { name: "SD forms", forms: [
    { code: "SD-1", type: "needs", title: "Needs assessment" }, { code: "SD-9", type: "risk", title: "Risk assessment" }, { code: "SD-11", type: "plan", title: "Support plan" },
    { code: "SD-12", type: "review", title: "Review" }, { code: "SD-13", type: "note", title: "Session notes" }] },
  windrush: { name: "Windrush", forms: [
    { code: "WR-1", type: "needs", title: "Referral and needs assessment", guess: true }, { code: "WR-2", type: "licence", title: "Licence agreement", guess: true },
    { code: "WR-3", type: "hb", title: "Housing Benefit claim", guess: true }, { code: "WR-4", type: "risk", title: "Risk assessment", guess: true },
    { code: "WR-5", type: "plan", title: "Support plan", guess: true }, { code: "WR-6", type: "note", title: "Key work session record", guess: true },
    { code: "WR-7", type: "review", title: "Three-month review", guess: true }, { code: "WR-8", type: "licence", title: "Induction and house rules", guess: true },
    { code: "WR-9", type: "proof", title: "Consent to share information", guess: true }, { code: "WR-10", type: "proof", title: "Incident report", guess: true },
    { code: "WR-11", type: "proof", title: "Move-on plan", guess: true }] },
};

let sets = DEFAULT_SETS, defaultSet = "sd";
export function useFormSets(cfg) { sets = cfg?.sets ?? DEFAULT_SETS; defaultSet = sets[cfg?.defaultSet] ? cfg.defaultSet : Object.keys(sets)[0]; }
export const formSets = () => ({ sets, defaultSet });
export const setOf = (id) => (sets[id] ? id : defaultSet);

const norm = (code) => String(code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
// "SD-9", "wr 4", "risk", or the old "Proofs" folder → the type key. Unknown codes give null: the content decides instead.
export function typeOf(x) {
  if (TYPES[x]) return x;
  if (x === "Proofs") return "proof";
  const n = norm(x);
  for (const s of Object.values(sets)) { const f = s.forms.find((y) => norm(y.code) === n); if (f) return f.type; }
  return null;
}
export const codeFor = (type, set) => sets[setOf(set)]?.forms.find((f) => f.type === type)?.code ?? "";
export const typeName = (type) => TYPES[type] ?? "Document";
// "Risk assessment (WR-4)": the standard label, with the provider's own code when known. set null: no provider yet, so only a code seen on the form.
export const formLabel = (type, set, code) => { const c = code || (set === null ? "" : codeFor(type, set)); return c ? `${typeName(type)} (${c})` : typeName(type); };

// Admin edits: every code once across all providers, so a code always means one type.
export function checkSets(b) {
  const fail = (m) => { throw Object.assign(new Error(m), { status: 400 }); };
  const out = {}, seen = new Map();
  for (const [id, s] of Object.entries(b?.sets ?? {})) {
    const name = String(s?.name ?? "").trim().slice(0, 60);
    if (!/^[a-z0-9-]{1,30}$/.test(id) || !name) fail("Each provider needs a name.");
    const forms = (Array.isArray(s.forms) ? s.forms : []).map((f) => ({ code: String(f.code ?? "").trim().slice(0, 20), type: f.type, title: String(f.title ?? "").trim().slice(0, 60), ...(f.guess && { guess: true }) })).filter((f) => f.code);
    for (const f of forms) {
      if (!TYPES[f.type]) fail(`${f.code}: pick what kind of form it is.`);
      if (seen.has(norm(f.code))) fail(`${f.code} is used twice (${seen.get(norm(f.code))} and ${name}). Each code can only mean one kind of form.`);
      seen.set(norm(f.code), name);
    }
    out[id] = { name, forms };
  }
  if (!Object.keys(out).length) fail("Keep at least one provider.");
  return { sets: out, defaultSet: out[b.defaultSet] ? b.defaultSet : Object.keys(out)[0] };
}

// A risk score as written on the form → the app's 1 to 10. Unknown wording gives null: the worker scores it.
const WORDS = { "very low": 1, low: 2, "low to medium": 3, "low-medium": 3, medium: 5, moderate: 5, "medium to high": 7, "medium-high": 7, high: 8, "very high": 10 };
export function toTen(written) {
  const s = String(written ?? "").trim().toLowerCase().replace(/\s*risk$/, "");
  if (WORDS[s]) return WORDS[s];
  const m = s.match(/^(\d+(?:\.\d+)?)\s*(?:\/|out of|of)\s*(\d+)$/);
  if (m && +m[2] > 0 && +m[1] <= +m[2]) return Math.min(10, Math.max(1, Math.round((+m[1] / +m[2]) * 10)));
  return /^\d+$/.test(s) && +s >= 1 && +s <= 10 ? +s : null;
}

// Demo reader only: what a form is, from its words. The title decides first, then what the body holds (scores = risk, goals = plan).
const TITLE = [["review", /review/], ["risk", /risk/], ["plan", /support plan|action plan|goals/], ["needs", /needs|referral|about you/], ["licence", /licen[cs]e|tenancy|occupancy|house rules|induction/], ["hb", /housing benefit|hb claim/], ["note", /session|key ?work|contact record/]];
const BODY = [["risk", /risk[\s\S]*(\bscore|\d\s*\/\s*\d|\b(low|medium|high)\b)/], ["plan", /\bgoal/], ["needs", /\bneeds?\b|background|history/]];
export function classify(text) {
  const t = String(text ?? "").toLowerCase(), head = t.split("\n").slice(0, 2).join(" ");
  return (TITLE.find(([, re]) => re.test(head)) ?? BODY.find(([, re]) => re.test(t)) ?? ["proof"])[0];
}
// The provider's own code written near the top, e.g. "WR-4".
export const findCode = (text) => { const m = String(text ?? "").split("\n").slice(0, 3).join(" ").match(/\b([A-Z]{1,5})[- ]?(\d{1,3})\b/); return m ? `${m[1]}-${m[2]}` : ""; };
// For the AI: this provider's codes, so it can name forms the way the worker knows them.
export const codesLine = (set) => { const s = sets[setOf(set)]; return `${s.name}: ${s.forms.map((f) => `${f.code} = ${typeName(f.type)}${f.title && f.title !== typeName(f.type) ? ` (${f.title})` : ""}`).join("; ")}`; };
