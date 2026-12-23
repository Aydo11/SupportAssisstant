// The standard form TYPES the app thinks in, and each provider's own form codes mapped onto them.
// Shared by the server, the browser and the tests. Admins add or rename codes in Settings (useFormSets loads them).
export const TYPES = { needs: "Needs assessment", risk: "Risk assessment", plan: "Support plan", review: "Review", note: "Session note", licence: "Licence / tenancy", hb: "HB claim", proof: "Proof" };
// The signed forms the app reads risks, goals and needs from.
export const READ_TYPES = ["needs", "risk", "plan"];

// guess: true marks a mapping nobody has confirmed against the provider's real forms yet.
// extra: goes in that folder, but is not the signed paper the file needs (a nil income form is not the HB claim).
// staff: for staff only, so never shown or given to the resident.
export const DEFAULT_SETS = {
  sd: { name: "Concept Housing", forms: [
    { code: "SD-1", type: "needs", title: "Initial needs assessment" }, { code: "SD-2", type: "licence", job: "licence", title: "Licence agreement" },
    { code: "SD-3", type: "proof", job: "induction", title: "Fire safety induction" }, { code: "SD-4", type: "hb", job: "hbauth", title: "Housing Benefit authorisation", extra: true },
    { code: "SD-5", type: "proof", job: "missing", title: "Missing person details" }, { code: "SD-6", type: "hb", job: "nil", title: "Nil income form", extra: true },
    { code: "SD-7", type: "licence", job: "charge", title: "Weekly service charge", extra: true }, { code: "SD-8", type: "proof", job: "read", title: "Risk assessment guidance" },
    { code: "SD-9", type: "risk", title: "Risk assessment" }, { code: "SD-10", type: "risk", title: "Risk assessment, staff only", extra: true, staff: true },
    { code: "SD-11", type: "plan", title: "Support plan" }, { code: "SD-12", type: "review", title: "Review" },
    { code: "SD-13", type: "note", title: "Support session record" }, { code: "SD-14", type: "note", title: "Contact log", extra: true },
    { code: "SD-15", type: "proof", job: "incident", title: "Incident form" }, { code: "SD-16", type: "proof", job: "missed1", title: "Missed meeting letter" },
    { code: "SD-17", type: "proof", job: "missed2", title: "Warning letter" }, { code: "SD-18", type: "proof", job: "missed3", title: "Final warning letter" },
    { code: "SD-19", type: "proof", job: "rights", title: "Resident rights" }, { code: "SD-20", type: "proof", job: "exit", title: "Resident exit form" },
    { code: "SD-21", type: "proof", job: "read", title: "Support guidance for staff" }, { code: "SD-24", type: "hb", title: "Housing Benefit declaration", extra: true },
    { code: "CH-CONF", type: "proof", job: "consent", title: "Confidentiality and data consent" }, { code: "CH-FIRE", type: "proof", job: "fire", title: "Fire evacuation steps" },
    { code: "CH-RULES", type: "proof", job: "rules", title: "House rules" }, { code: "CH-HBSPEED", type: "hb", title: "Housing Benefit details form", extra: true },
    { code: "CH-TERM", type: "proof", job: "term", title: "Notice of termination" }, { code: "CH-BCCLOG", type: "proof", title: "Council contact log" },
    { code: "CH-REF", type: "needs", title: "Referral form", extra: true }, { code: "CH-INCOME", type: "proof", title: "Income and spending form" }] },
  windrush: { name: "Windrush", forms: [
    { code: "WR-1", type: "needs", title: "Initial needs assessment" }, { code: "WR-2", type: "licence", job: "licence", title: "Licence agreement" },
    { code: "WR-3", type: "proof", job: "induction", title: "Fire safety induction" }, { code: "WR-4", type: "hb", job: "hbauth", title: "Housing Benefit authorisation", extra: true },
    { code: "WR-5", type: "proof", job: "missing", title: "Missing person details" }, { code: "WR-6", type: "hb", job: "nil", title: "Nil income form", extra: true },
    { code: "WR-7", type: "licence", job: "charge", title: "Weekly service charge", extra: true }, { code: "WR-8", type: "proof", job: "read", title: "Risk assessment guidance" },
    { code: "WR-9", type: "risk", title: "Risk assessment" }, { code: "WR-10", type: "risk", title: "Risk assessment, staff only", extra: true, staff: true },
    { code: "WR-11", type: "plan", title: "Support plan" }, { code: "WR-12", type: "review", title: "Review" },
    { code: "WR-13", type: "note", title: "Support session record" }, { code: "WR-14", type: "note", title: "Contact log", extra: true },
    { code: "WR-15", type: "proof", job: "incident", title: "Incident form" }, { code: "WR-16", type: "proof", job: "missed1", title: "Missed meeting letter" },
    { code: "WR-17", type: "proof", job: "missed2", title: "Warning letter" }, { code: "WR-18", type: "proof", job: "missed3", title: "Final warning letter" },
    { code: "WR-19", type: "proof", job: "rights", title: "Resident rights" }, { code: "WR-20", type: "proof", job: "exit", title: "Resident exit form" },
    { code: "WR-21", type: "proof", job: "inventory", title: "Inventory" }, { code: "WR-22", type: "proof", job: "idlist", title: "ID checklist" },
    { code: "WR-23", type: "proof", job: "read", title: "Support pack guidance" }, { code: "WR-TERM", type: "proof", title: "Termination letter" },
    { code: "WR-NOTE", type: "proof", title: "Note to tenant" }, { code: "WR-TOC", type: "proof", title: "Pack checklist" }] },
  // job: what a form is for. Those with one can be filled in here (provforms.js).
  dawson: { name: "Dawson", forms: [
    { code: "SD1", type: "licence", job: "licence", title: "Licence agreement" }, { code: "SD2", type: "needs", job: "referral", title: "Referral and risk form" },
    { code: "SD3", type: "proof", job: "missing", title: "Missing person details" }, { code: "SD4", type: "proof", job: "consent", title: "Confidentiality and data consent" },
    { code: "SD5", type: "hb", job: "hbauth", title: "Housing Benefit authorisation", extra: true }, { code: "SD6", type: "proof", job: "fire", title: "Fire evacuation steps" },
    { code: "SD7", type: "proof", job: "induction", title: "Fire safety induction" }, { code: "SD8", type: "licence", job: "charge", title: "Weekly service charge", extra: true },
    { code: "SD9", type: "proof", job: "rights", title: "Resident rights" }, { code: "SD10", type: "proof", job: "photoid", title: "Photo ID consent" },
    { code: "SF1", type: "hb", job: "nil", title: "Nil income form", extra: true }, { code: "SF2", type: "proof", job: "incident", title: "Incident form" },
    { code: "SF3", type: "proof", job: "missed1", title: "Missed meeting letter" }, { code: "SF4", type: "proof", job: "missed2", title: "Non-engagement warning letter" },
    { code: "SF5", type: "proof", job: "exit", title: "Resident exit form" }, { code: "SF6", type: "proof", job: "read", title: "Support framework (staff guidance)" }] },
  // Reliance's paper has no codes: RL-1 to RL-17 are ours, in the order of its pack.
  reliance: { name: "Reliance", forms: [
    { code: "RL-1", type: "proof", job: "read", title: "Pack checklist and staff guidance" }, { code: "RL-2", type: "needs", job: "referral", title: "First assessment, stage 1" },
    { code: "RL-3", type: "hb", job: "hbhelp", title: "Housing Benefit help sheet", extra: true }, { code: "RL-4", type: "proof", job: "details", title: "Personal details" },
    { code: "RL-5", type: "proof", job: "missing", title: "Missing person details" }, { code: "RL-6", type: "hb", job: "hbauth", title: "Housing Benefit authorisation", extra: true },
    { code: "RL-7", type: "licence", job: "charge", title: "Weekly service charge", extra: true }, { code: "RL-8", type: "proof", job: "fire", title: "Fire evacuation steps" },
    { code: "RL-9", type: "licence", job: "licence", title: "Key facts and licence agreement" }, { code: "RL-10", type: "proof", job: "consent", title: "Confidentiality and data consent" },
    { code: "RL-11", type: "needs", job: "stage2", title: "First assessment, stage 2", extra: true }, { code: "RL-12", type: "risk", title: "Risk assessment and reviews" },
    { code: "RL-13", type: "plan", title: "Progress tracker", extra: true }, { code: "RL-14", type: "note", title: "Daily contact notes", extra: true },
    { code: "RL-15", type: "note", title: "Support session notes" }, { code: "RL-16", type: "proof", job: "agreement", title: "Support agreement" },
    { code: "RL-17", type: "plan", title: "Support plan and reviews" }] },
};

let sets = DEFAULT_SETS, defaultSet = "sd";
// Settings saved before the three providers' real codes were built in (no v: 2) get them now. Rows an admin confirmed stay as they are; only
// rows still marked as a guess are replaced. A provider built in since the settings were saved (v) is added when there is none.
const V = 3, SINCE = { dawson: 2, reliance: 3 }; // SINCE: the settings version each later provider came with
const same = (a) => (b) => norm(a.code) === norm(b.code);
function real(id, old) {
  const now = DEFAULT_SETS[id], sure = old?.forms.filter((f) => !f.guess) ?? [];
  if (SINCE[id]) return sure.length ? old : now;
  return { name: old.name === "SD forms" ? now.name : old.name, forms: [...now.forms.map((f) => sure.find(same(f)) ?? f), ...sure.filter((f) => !now.forms.some(same(f)))] };
}
export function useFormSets(cfg) {
  const saved = cfg?.sets;
  const v = cfg?.v ?? 1;
  sets = !saved ? DEFAULT_SETS : { ...saved, ...Object.fromEntries(Object.keys(DEFAULT_SETS).filter((id) => (saved[id] ? v < 2 : v < SINCE[id])).map((id) => [id, real(id, saved[id])])) };
  defaultSet = sets[cfg?.defaultSet] ? cfg.defaultSet : Object.keys(sets)[0];
}
export const formSets = () => ({ sets, defaultSet, v: V });
export const setOf = (id) => (sets[id] ? id : defaultSet);

// "sd 01", "SD-1" and "SD1" are the same code.
const norm = (code) => String(code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^([A-Z]+)0+(?=\d)/, "$1");
// "SD-9", "wr 4", "risk", or the old "Proofs" folder → the type key. Unknown codes give null: the content decides instead.
// Two providers can use the same code for different forms, so set (the resident's formSet, "" = the organisation default) is
// read first. set null: provider not known, so a code counts only when every provider that uses it means the same type.
export function typeOf(x, set = null) {
  if (TYPES[x]) return x;
  if (x === "Proofs") return "proof";
  const n = norm(x), inSet = (s) => s?.forms.find((y) => norm(y.code) === n)?.type;
  const own = set === null ? null : inSet(sets[setOf(set)]), all = new Set(Object.values(sets).map(inSet).filter(Boolean));
  return own ?? (all.size === 1 ? [...all][0] : null);
}
// A folder or form kind already saved on a file: the old names saved there ("SD-9") are all from the first provider's set. A Windrush code
// saved there means what it was filed as then, before the real codes were known.
const FILED = { WR1: "needs", WR2: "licence", WR3: "hb", WR4: "risk", WR5: "plan", WR6: "note", WR7: "review", WR8: "licence" };
export const savedType = (x) => FILED[norm(x)] ?? typeOf(x, "sd");
// The built-in row for a provider's form, whatever an admin has renamed: what the paper itself is.
export const builtIn = (set, code) => DEFAULT_SETS[set]?.forms.find(same({ code })) ?? null;
export const codeFor = (type, set) => sets[setOf(set)]?.forms.find((f) => f.type === type && !f.extra)?.code ?? "";
export const typeName = (type) => TYPES[type] ?? "Document";
// "Risk assessment (WR-9)": the standard label, with the provider's own code when known. set null: no provider yet, so only a code seen on the form.
export const formLabel = (type, set, code) => { const c = code || (set === null ? "" : codeFor(type, set)); return c ? `${typeName(type)} (${c})` : typeName(type); };

// Admin edits: every code once within a provider, so for that provider it always means one type.
export function checkSets(b) {
  const fail = (m) => { throw Object.assign(new Error(m), { status: 400 }); };
  const out = {};
  for (const [id, s] of Object.entries(b?.sets ?? {})) {
    const name = String(s?.name ?? "").trim().slice(0, 60);
    if (!/^[a-z0-9-]{1,30}$/.test(id) || !name) fail("Each provider needs a name.");
    const forms = (Array.isArray(s.forms) ? s.forms : []).map((f) => ({ code: String(f.code ?? "").trim().slice(0, 20), type: f.type, title: String(f.title ?? "").trim().slice(0, 60), ...(f.guess && { guess: true }), ...(DEFAULT_SETS[id]?.forms.some((x) => x.extra && norm(x.code) === norm(f.code)) && { extra: true }) })).filter((f) => f.code), seen = new Set();
    for (const f of forms) {
      if (!TYPES[f.type]) fail(`${f.code}: pick what kind of form it is.`);
      if (seen.has(norm(f.code))) fail(`${f.code} is used twice in ${name}. For one provider, each code can only mean one kind of form.`);
      seen.add(norm(f.code));
    }
    out[id] = { name, forms };
  }
  if (!Object.keys(out).length) fail("Keep at least one provider.");
  return { sets: out, defaultSet: out[b.defaultSet] ? b.defaultSet : Object.keys(out)[0], v: V };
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
// The provider's own code written near the top, e.g. "WR-9".
export const findCode = (text) => { const m = String(text ?? "").split("\n").slice(0, 3).join(" ").match(/\b([A-Z]{1,5})[- ]?(\d{1,3})\b/); return m ? `${m[1]}-${m[2]}` : ""; };
// For the AI: this provider's codes, so it can name forms the way the worker knows them.
export const codesLine = (set) => { const s = sets[setOf(set)]; return `${s.name}: ${s.forms.map((f) => `${f.code} = ${typeName(f.type)}${f.title && f.title !== typeName(f.type) ? ` (${f.title})` : ""}`).join("; ")}`; };
