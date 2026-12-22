// A provider's own paper forms (Dawson's SD1 to SF6), filled in and signed in the app. Shared by the server, the page and the tests.
// The forms' wording is never in the code: an admin adds each blank form in Settings and it stays in DATA_DIR (formwords.js).
// Here are only plain field names and where each one goes: at = the line of the wording a field belongs to.
import { setOf } from "./formtypes.js";

const YN = ["Yes", "No"], LMH = ["Low", "Medium", "High"];
// more: a "details" box under the choice, kept as <key>_d.
const f = (key, label, at = null, o = {}) => ({ key, label, at: at ? [at].flat().map((a) => (a instanceof RegExp ? { re: a } : a)) : [], type: "text", ...o });
const date = { type: "date" }, area = { type: "area" }, money = { type: "money" }, tel = { type: "tel" }, yn = { type: "pick", options: YN, more: true }, lmh = { type: "pick", options: LMH, more: true };
const nth = (re, n) => ({ re, n }), after = (prev) => ({ re: /^[ ….]+$/, prev });
const name = (at) => f("name", "Resident's name", at), address = (at, o) => f("address", "Room and address", at, o), dob = (at) => f("dob", "Date of birth", at, date);
const ni = (at) => f("ni", "National Insurance number", at, { type: "ni" }), worker = (...at) => f("worker", "", at, { auto: true }), today = (...at) => f("today", "", at, { auto: true });
const agent = (at) => f("agent", "Support provider", at);

export const WHEN = { movein: "At move-in", need: "When needed", out: "At move-out" };
// kind: sign = the resident signs or chooses not to; worker = the worker completes and signs it; letter = made from missed visits on
// record; read = for staff to read. counts: a signed one is the paper the file needs (filemeta.js missing).
export const SPECS = { dawson: [
  { code: "SD1", title: "Licence agreement", when: "movein", kind: "sign", counts: true, total: ["total", ["rent", "eligible", "ineligible"]], sections: [
    ["Who and where", [name({ re: /./, token: /NAME/ }), f("building", "Building address", { re: /./, token: /BUILDING/ }), address([{ re: /./, token: /ADDRESS/ }, /^address of room$/i]), f("moveIn", "Start date of the licence", { re: /./, token: /^Click/i }, date)]],
    ["Weekly charges", [f("rent", "Basic rent a week", /^basic rent/i, money), f("eligible", "Service charge Housing Benefit can pay, a week", /^eligible service/i, money), f("ineligible", "Service charge the resident pays, a week", /^ineligible service/i, money), f("total", "Total a week", /^total charge/i, money)]],
    ["Keys and meters", [f("keys", "Keys given", /^keys/i), f("elec", "Electric meter reading", /^elec/i), f("gas", "Gas meter reading", /^gas/i), f("water", "Water meter reading", /^water meter/i)]]] },
  { code: "SD2", title: "Referral and risk form", when: "movein", kind: "sign", counts: true, sections: [
    ["Who sent them", [f("agency", "Agency and contact details", /^contact details/i, area), f("reason", "Why they were referred", /^reason for referral/i, area), f("refDate", "Date of referral", /^date of referral/i, date), f("refRole", "Name and job of the person referring", /^position in/i)]],
    ["About them", [name([/^applicant name/i, /^dear/i, /^name ?:/i, /^i ?[….]/i]), address([/^address$/i]), f("phone", "Phone", [/^contact number$/i, /^contact number ?:/i], tel), dob([/^date of birth/i, /^dob/i]), ni(/^national insurance/i), f("gender", "Gender", [/^gender$/i, /^gender ?:/i]),
      f("orientation", "Sexual orientation (they can choose not to say)", /^sexual orientation/i), f("ethnic", "Ethnic origin, in their words", /^ethnic/i), f("kin", "Next of kin and how they are related", /^next of kin (&|and)/i), f("kinAddr", "Next of kin's address", /^next of kin address/i), f("kinPhone", "Next of kin's phone", /^next of kin contact/i, tel)]],
    ["Benefits: how much, how often, next payment", [f("uc", "Universal Credit", /^universal credit/i), f("esa", "ESA", /^esa$/i), f("pip", "PIP", /^pip$/i), f("sp", "State Pension", /^state pension/i), f("pc", "Pension Credit", /^pension credit/i), f("ben", "Another benefit", { re: /^other/i, prev: /^pension credit/i })]],
    ["Where they have lived", [f("history", "Last 3 years: each address, dates, landlord, why they left", /address history/i, area), f("living", "Where they live now, and who with", /current living situation/i, area), f("why", "Why they want to move", /^why do you want/i, area)]],
    ["Health", [f("pros", "Social worker, nurse, probation or other workers", /^relevant professionals/i, area), f("gp", "GP name and address", /^gp name/i, area), f("sectioned", "Ever held under the Mental Health Act or a community order?", /^if yes please provide/i, yn), f("mental", "Mental health", /^mental health history/i, area),
      f("physical", "Physical health", /^physical health/i, area), f("meds", "Medicine and treatment now", /^present medication/i, area), f("other", "Anything else that matters", /^any other relevant/i, area), f("forensic", "Forensic background", /^forensic/i, area), f("cond", "Other conditions we must know about", /must make us aware/i, area)]],
    ["Support they need", [f("n1", "In touch with a support team already", /external support teams/i, yn), f("n2", "Mental health", /^mental health$/i, yn), f("n3", "Homeless and needs support", /^single homeless/i, yn), f("n4", "Leisure, faith and learning", /^leisure/i, yn), f("n5", "Health services", /^primary health/i, yn), f("n6", "Housing", /^accommodation ?\/ ?housing/i, yn),
      f("n7", "Keeping safe", /^safeguarding ?:/i, yn), f("n8", "Living skills", /^independent living/i, yn), f("n9", "Being alone, family and friends", /^social isolation/i, yn), f("n10", "Willing to work with support", /^are you engaging/i, yn)]],
    ["Risks", [f("k1", "Violence", /^violence/i, lmh), f("k2", "Self-harm or suicide", /^self-harm/i, lmh), f("k3", "Drugs or alcohol", /^drug/i, lmh), f("k4", "Child protection", /^child protection/i, lmh), f("k5", "Sexual offences", /^sexual or/i, lmh), f("k6", "Convictions", /^criminal/i, lmh), f("prob", "Probation officer and end date", /probation, please/i),
      f("k7", "Neglect", /^self-neglect/i, lmh), f("k8", "Antisocial behaviour", /^anti-?social/i, lmh), f("k9", "Damage to property", /^damage/i, lmh), f("k10", "Trouble with neighbours", /^neighbour/i, lmh), f("k11", "Arson", /^arson/i, lmh), f("k12", "Rent arrears", /^rent arrears/i, lmh), f("from", "Could someone hurt them?", /^others\?/i, yn), f("care", "What to take care with when meeting them", /precautions/i, area)]],
    ["Papers", [f("docs", "Papers that go with this form", /^please list documents/i, area), today(/^date ?: ?[….]/i)]]] },
  { code: "SD3", title: "Missing person details", when: "movein", kind: "sign", sections: [
    ["About them", [name(/^resident name/i), address(/^resident.?s address/i), f("gender", "Gender", /^gender/i), ni(/^ni number/i), dob(/^date of birth/i), f("phone", "Phone", /^contact number/i, tel), f("email", "Email", /^email/i, { type: "email" })]],
    ["What they look like", [f("height", "Height", /^height/i), f("shoe", "Shoe size", /^shoe/i), f("clothes", "Clothes size", /^clothing/i), f("build", "Build", /^build/i, { type: "pick", options: ["Small", "Medium", "Large"] }), f("ethnic", "Ethnicity", /^ethnicity/i), f("skin", "Skin tone", /^skin/i), f("hair", "Hair colour", /^hair/i), f("eyes", "Eye colour", /^eye/i), f("marks", "Tattoos, birthmarks, piercings", /distinguishing/i, area)]],
    ["Where they may go", [f("vehicle", "Car or bike: colour, make, number plate", /vehicle/i, area), f("areas", "Places they may go", /destinations/i, area), today(/^date completed/i), worker(/^support worker name/i)]]] },
  { code: "SD4", title: "Confidentiality and data consent", when: "movein", kind: "sign", sections: [["Who", [name([/^i ?[….]/i, /^print name/i]), today(/^date ?:/i)]]] },
  { code: "SD5", title: "Housing Benefit authorisation", when: "movein", kind: "sign", sections: [["Who", [name(nth(/national insurance/i, 0)), address(nth(/national insurance/i, 1)), dob(nth(/national insurance/i, 2)), ni(nth(/national insurance/i, 3)), agent(nth(/national insurance/i, 4))]]] },
  { code: "SD6", title: "Fire evacuation steps", when: "movein", kind: "sign", sections: [["Who", [name(/^resident ?:/i), worker(/^support worker/i), today(/^date ?:/i)]]] },
  { code: "SD7", title: "Fire safety induction", when: "movein", kind: "sign", rows: /^(I|It) .*[^:]$/, checks: /^[a-z][).] /, sections: [["Who", [name(/^resident name/i), address(/^resident address/i), worker(/^name of support worker/i), today(/^date$/i)]]] },
  { code: "SD8", title: "Weekly service charge", when: "movein", kind: "sign", total: ["total", ["utilities", "support"]], sections: [["Who", [name(/^tenant name/i), today(/^date$/i)]],
    ["The amounts, from the rent schedule", [f("utilities", "Heat, water and lights a week", /^personal heat/i, money), f("support", "Support a week", /^housing and personal/i, money), f("total", "Total a week", [/ineligible.* total/i, /agree to pay/i], money), f("twoWeeks", "Most they can owe (two weeks)", /two weeks/i, money)]]] },
  { code: "SD9", title: "Resident rights", when: "movein", kind: "sign", rows: /^I .*[^:]$/, sections: [["Who", [name(/^resident name/i), address(/^resident address/i), worker(/^name of support worker/i), today(/^date of completion/i)]]] },
  { code: "SD10", title: "Photo ID consent", when: "movein", kind: "sign", choice: true, sections: [["Who", [name(/^tenant name/i), agent(/^support provider company/i), ni(/^tenant ni/i), dob(/^tenant d/i), address(/^property address/i), today(/^date ?:/i)]]] },
  { code: "SF1", title: "Nil income form", when: "need", kind: "sign", sections: [["Who", [name(/^i ?[….]/i), address(/property address/i), f("moveIn", "Move-in date", /start date/i, date), ni(/^national insurance/i), dob(/^dob/i), today(/^date ?:/i)]]] },
  { code: "SF2", title: "Incident form", when: "need", kind: "worker", many: true, worry: ["what", "comments", "follow_d"], sections: [
    ["Who is filling it in", [f("provider", "Provider", /^provider name/i), worker(/^name of person completing/i), today(/^date of completion/i), f("email", "Your work email", /^email/i, { type: "email" }), f("phone", "Your work phone", /^contact number/i, tel)]],
    ["What happened", [f("place", "Where it happened", /^address of incident/i), f("what", "What happened: the date and time, what led to it, who did what", /^incident details/i, area), f("who", "Who was there, or saw it", /^name of person ?\/ ?people/i, area)]],
    ["Who came or was told", [f("police", "Police", /^police/i, yn), f("ambulance", "Ambulance", /^ambulance/i, yn), f("fire", "Fire service", /^fire$/i, yn), f("social", "Social services", /^social services/i, yn), f("probation", "Probation", /^probation/i, yn), f("mental", "Mental health services", /^mental health services/i, yn), f("agency", "Someone else", { re: /^other$/i })]],
    ["What next", [f("follow", "Is anything still to do?", /^is there any follow/i, yn), f("comments", "Anything else", /^any other comments/i, area)]]] },
  { code: "SF3", title: "Missed meeting letter", when: "need", kind: "letter", many: true, missed: 1, sections: [
    ["Who", [name([/^residents? name/i, /^dear/i]), f("l1", "Address line 1", /^address line 1/i), f("l2", "Address line 2", /^address line 2/i), f("l3", "Address line 3", /^address line 3/i), f("postcode", "Postcode", /^postcode/i), today(/^date ?:/i), f("missed1", "", /due to meet/i, { auto: true }), worker(after(/sincerely/i))]],
    ["The new appointment", [f("next", "Date", /another appointment/i, date), f("at", "Time and place", /^at ?:/i), f("phone", "Your work phone", after(/calling$/i), tel)]]] },
  { code: "SF4", title: "Non-engagement warning letter", when: "need", kind: "letter", many: true, missed: 2, sections: [
    ["Who", [name([/^residents? name/i, /^dear/i]), f("l1", "Address line 1", /^address line 1/i), f("l2", "Address line 2", /^address line 2/i), f("l3", "Address line 3", /^address line 3/i), f("postcode", "Postcode", /^postcode/i), today(/^date ?:/i), f("missed1", "", nth(/due to meet/i, 0), { auto: true }), f("missed2", "", nth(/due to meet/i, 1), { auto: true }), worker(after(/sincerely/i))]],
    ["The new appointment", [f("next", "Date", nth(/another appointment/i, 0), date), f("time", "Time", nth(/another appointment/i, 1)), f("at", "Place", /^at ?:/i), f("phone", "Your work phone", after(/calling$/i), tel)]]] },
  { code: "SF5", title: "Resident exit form", when: "out", kind: "worker", sections: [
    ["Leaving", [name(/^resident name/i), worker(/^name of person completing/i), today(/^date of completion/i), f("reason", "Why they left", /relevant reason/i, { type: "pick", options: ["Moved to their own home", "In hospital", "Moved back with family", "In prison", "Licence ended: broke the rules", "Died", "Licence ended: did not take part in support", "Not known, or lost contact", "Moved to other supported housing", "Another reason"], more: true }),
      f("left", "Date they left", /^date the resident left/i, date), f("newAddr", "New address, if they said", /new address/i)]],
    ["To finish off", [f("hb", "Housing Benefit claim cancelled?", /housing benefit claim/i, { type: "pick", options: YN }), f("things", "Did they leave anything behind?", /leave any belongings/i, yn), f("kin", "If you lost contact, was next of kin told?", /next of kin/i, { type: "pick", options: [...YN, "Does not apply"] }), f("follow", "Is anything still to do?", /^is any follow/i, yn)]]] },
  { code: "SF6", title: "Support framework", when: "need", kind: "read", sections: [] },
] };
export const specsFor = (r) => SPECS[setOf(r?.formSet)] ?? [];
export const specOf = (set, code) => (SPECS[set] ?? []).find((s) => s.code === code) ?? null;
export const fieldsOf = (spec) => spec.sections.flatMap(([, fs]) => fs);
export const NO_WORDING = (set) => `Ask an admin to add the ${set === "dawson" ? "Dawson" : "provider's"} wording for this form. It can't be filled in or signed until then.`;

// ---------- What was typed ----------
export const NI = /\b[A-Z]{2}[ -]?\d{2}[ -]?\d{2}[ -]?\d{2}[ -]?[A-D]\b/gi;
const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
export const pounds = (v) => { const s = String(v ?? "").replace(/[£,\s]/g, ""); return /^\d{1,5}(\.\d{1,2})?$/.test(s) ? Number(s).toFixed(2) : null; };
// What the browser sent → known fields only. draft: what may be kept before signing, so never the National Insurance number, wherever it was typed.
export function cleanData(spec, data, { draft = false } = {}) {
  const v = {}, d = data?.v ?? {};
  for (const x of fieldsOf(spec)) {
    if (x.auto || (draft && x.type === "ni")) continue;
    for (const k of x.more ? [x.key, `${x.key}_d`] : [x.key]) {
      let s = String(d[k] ?? "").replace(/[\u0000-\u0009\u000b-\u001f]/g, " ").trim().slice(0, x.type === "area" || k !== x.key ? 3000 : 200);
      if (draft) s = s.replace(NI, "");
      if (x.type === "date" && s && !isDate(s)) s = "";
      if (x.type === "pick" && k === x.key && !x.options.includes(s)) s = "";
      if (s) v[k] = s;
    }
  }
  const list = (a) => (Array.isArray(a) ? a.slice(0, 60).map((x) => (YN_ROW.includes(x) ? x : "")) : []);
  return { v, rows: list(data?.rows), checks: list(data?.checks), choice: Number.isInteger(data?.choice) ? data.choice : null, missed: Array.isArray(data?.missed) ? data.missed.map(String).slice(0, 2) : [] };
}
export const YN_ROW = ["Yes", "Not yet"];
// What stops it being signed, in plain words ("" when fine). parts: parseWording of the wording being signed.
// paper: filled in to print and sign by hand, so only what was typed is checked; the rest is left for the pen.
export function formProblem(spec, parts, data, paper = false) {
  const { v } = data, bad = fieldsOf(spec).find((x) => x.type === "money" && v[x.key] && pounds(v[x.key]) === null);
  if (!paper && !v.name && fieldsOf(spec).some((x) => x.key === "name")) return "Add the resident's name.";
  if (bad) return `${bad.label}: type an amount in pounds, like 12.50.`;
  if (spec.total) {
    const [total, bits] = spec.total, p = (k) => Math.round(Number(pounds(v[k])) * 100), label = (k) => fieldsOf(spec).find((x) => x.key === k).label;
    const none = [...bits, total].find((k) => !v[k]);
    if (none && !paper) return `Add the amount for "${label(none)}". Type 0 if there is none.`;
    const sum = bits.reduce((a, k) => a + p(k), 0);
    if (!none && sum !== p(total)) return `The parts add up to £${(sum / 100).toFixed(2)}, but the total says £${pounds(v[total])}. Check the amounts.`;
  }
  if (v.ni && !/^[A-Z]{2}\d{6}[A-D]?$/i.test(v.ni.replace(/[ -]/g, ""))) return "Check the National Insurance number: 2 letters, 6 numbers, then 1 letter. You can leave it blank.";
  if (paper) return "";
  if (parts.rows.some((_, i) => !data.rows[i])) return "Answer every line: Yes, or Not yet.";
  if (parts.checks.some((_, i) => !data.checks[i])) return "Answer both of your own checks at the end of the list.";
  if (spec.choice && !parts.choices[data.choice]) return "Pick one of the choices.";
  return "";
}

// ---------- The form filler: many forms at once ----------
// Not the incident form or the letters: each is about one event, with its own checks first.
export const packSpecs = (set) => (Object.hasOwn(SPECS, set) ? SPECS[set] : []).filter((s) => !s.many && s.kind !== "read");
// Every detail asked once, however many forms want it. The same key with the same words is the same detail (a "total" is not always the same total).
export function packFields(set) {
  const out = new Map();
  for (const s of packSpecs(set)) for (const x of fieldsOf(s)) if (!x.auto) {
    const k = `${x.key}|${x.label}|${s.total?.[0] === x.key ? s.code : ""}`;
    if (!out.has(k)) out.set(k, { id: `${s.code}-${x.key}`, x, codes: [] });
    out.get(k).codes.push(s.code);
  }
  return [...out.values()];
}
// What was typed once → one form's own details.
export const packValues = (set, code, typed) => Object.fromEntries(packFields(set).filter((f) => f.codes.includes(code)).flatMap(({ id, x }) => [[x.key, typed?.[id]], [`${x.key}_d`, typed?.[`${id}_d`]]]));

// ---------- The wording ----------
export const linesOf = (text) => String(text ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
// The lines to confirm one by one, the worker's own checks, and the choices (a line that is only a number, then the choice; or "1. The choice").
export function parseWording(spec, text) {
  const L = linesOf(text), pick = (re) => (re ? L.map((t, i) => ({ i, t })).filter((x) => re.test(x.t)) : []), choices = [];
  if (spec.choice) L.forEach((t, i) => { const m = /^\d[.)]?(?:\s+(.+))?$/.exec(t); if (m && (m[1] || L[i + 1])) choices.push(m[1] ? { i, t: m[1] } : { i: i + 1, t: L[i + 1] }); });
  return { rows: pick(spec.rows), checks: pick(spec.checks), choices };
}
const TOKEN = /\[[A-Z][A-Z '’]+\]|Click or tap to enter a date\.?|_[_ ]*_|[….](?:[ ….]*[….])?|(?<=£)\s*(?=per week)/g;
// Dots count as a blank only when there are enough of them ("and so on…" is not one).
const isBlank = (t) => !/^[ ….]+$/.test(t) || !t.trim() || (t.match(/…/g)?.length ?? 0) * 3 + (t.match(/\./g)?.length ?? 0) >= 6;
const nice = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
export const showValue = (x, v) => { const a = v[x.key] ?? "", d = x.more ? v[`${x.key}_d`] ?? "" : ""; return [x.type === "money" ? pounds(a) ?? a : isDate(a) ? nice(a) : x.type === "ni" ? a.toUpperCase() : a, d].filter(Boolean).join(". "); };
// The wording with only its blanks filled in. Returns { lines: [[{ t, key? }]], left: the filled fields with no place on the form }.
// A bit with a key is a blank: t is what goes in it, or the empty blank as printed.
export function fillWording(spec, text, data) {
  const L = linesOf(text), fields = fieldsOf(spec), v = data.v, used = new Set(), placed = new Set(), parts = parseWording(spec, text), lines = [];
  const say = (x) => (placed.add(x.key), showValue(x, v));
  let skip = false;
  L.forEach((line, i) => {
    if (skip && /^(yes|no|n\/a)$/i.test(line)) return; // the printed Yes / No under a question that is answered on its own line
    skip = false;
    const spots = fields.flatMap((x) => x.at.map((a) => ({ x, a }))).filter(({ a }) => a.token || (!used.has(a) && a.re.test(line) && (!a.prev || a.prev.test(L[i - 1] ?? ""))));
    const bits = []; let from = 0, n = 0;
    for (const m of line.matchAll(TOKEN)) {
      if (!isBlank(m[0])) continue;
      const at = spots.find(({ a }) => (a.token ? a.token.test(m[0]) && /^[[C]/.test(m[0]) : (a.n ?? 0) === n)), val = at && say(at.x);
      n++;
      if (!at) continue;
      if (!at.a.token) used.add(at.a);
      const before = line.slice(from, m.index);
      from = m.index + m[0].length;
      bits.push({ t: before + (/[\w:]$/.test(before) ? " " : "") }, { t: val ? `${at.x.type === "money" && !before.endsWith("£") ? "£" : ""}${val}` : m[0].trim() || "____", key: at.x.key, empty: !val });
      if (/\w/.test(line[from] ?? "")) bits.push({ t: " " });
    }
    const gap = /[:?.]$/.test(line) ? " " : ": ", label = !n && spots.find(({ a }) => !a.token && !a.n);
    bits.push({ t: line.slice(from) });
    if (label) { used.add(label.a); const val = say(label.x); if (val) { bits.push({ t: gap }, { t: `${label.x.type === "money" ? "£" : ""}${val}`, key: label.x.key }); skip = label.x.type === "pick"; } }
    for (const [k, list] of [["rows", parts.rows], ["checks", parts.checks]]) { const j = list.findIndex((x) => x.i === i); if (j >= 0) bits.push({ t: gap }, { t: data[k]?.[j] || "____", key: `${k}${j}`, empty: !data[k]?.[j] }); }
    const c = parts.choices.findIndex((x) => x.i === i);
    if (c >= 0) bits.unshift({ t: data.choice === c ? "[X] " : "[  ] ", key: "choice", empty: data.choice !== c });
    lines.push(bits.filter((b) => b.t));
  });
  return { lines, left: fields.filter((x) => !placed.has(x.key) && showValue(x, v)).map((x) => [x.label, showValue(x, v), x.key]) };
}
export const isHead = (t) => /[A-Z]/.test(t) && t === t.toUpperCase() && t.length < 90;

// ---------- The finished PDF (pdfwrite.js blocks) ----------
// m: { resident, room, keyWorker, provider, worker, at (ISO), n, wordVersion, wordBy, wordAt } and, for a resident's form, { signer, jpeg, w, h } or { declined, reason }.
export function formBlocks(spec, text, data, m) {
  const { lines, left } = fillWording(spec, text, data), letter = spec.kind === "letter", stamp = new Date(m.at).toLocaleString("en-GB", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" });
  const words = lines.map((bits) => { const t = bits.map((b) => b.t).join(""); return { p: t, bold: isHead(t) }; });
  const details = left.filter(([, , k]) => !["worker", "today"].includes(k)).map(([l, t]) => [l || "Missed visit", t]);
  return [
    ...(letter ? [] : [{ h1: `${spec.code} ${spec.title}` }, { p: [`Resident: ${m.resident}`, `Home: ${m.room}`, m.keyWorker && `Key worker: ${m.keyWorker}`, m.provider && `Provider: ${m.provider}`].filter(Boolean).join("\n"), muted: true }]),
    ...words,
    ...(details.length ? [{ h2: "More details" }, { table: [["", ""], ...details], widths: [170, 329] }] : []),
    ...(letter ? [] : [{ h2: spec.kind === "worker" ? "Completed by" : "Signature" },
      ...(m.declined ? [{ p: `${m.resident} chose not to sign.`, bold: true }, { p: `Reason: ${m.reason}` }] : m.jpeg ? [{ p: `Signed on screen by ${m.signer}`, bold: true }, { img: m.jpeg, w: m.w, h: m.h, width: 180 }] : []),
      ...(m.paper ? [{ p: "NOT SIGNED YET", bold: true }, { p: "Signature: ______________________________     Date: ____________________" }] : []),
      { p: `${m.paper ? "Typed in" : spec.kind === "worker" ? "Completed and signed" : "Worker"}: ${m.worker}, signed in to Pathway, ${stamp}` }]),
    ...(letter || m.paper ? [] : [{ p: `Version ${m.n} of this form for ${m.resident}.${m.n > 1 ? " Earlier versions stay on file." : ""} The form's wording: version ${m.wordVersion}, added by ${m.wordBy} on ${nice(m.wordAt.slice(0, 10))}.`, muted: true }]),
  ];
}
// "Signed 3 December 2026", "Chose not to sign, 3 December 2026", "Started" or "Not started". rec: the latest record of this form.
export const statusLine = (rec, draftAt) => {
  const said = rec && `${{ signed: "Signed", declined: "Chose not to sign,", made: "Letter made", done: "Completed" }[rec.status]} ${nice(rec.at.slice(0, 10))}`;
  return rec ? `${said}${draftAt > rec.at ? ". A new one is started" : ""}` : draftAt ? "Started" : "Not started";
};
