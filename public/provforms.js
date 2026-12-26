// A provider's own paper forms, filled in and signed in the app. Shared by the server, the page and the tests.
// No form is written out here. What a form asks and what it says come from the form pack an admin adds in Settings (formpack.js,
// formwords.js) and stay in DATA_DIR. Here are only the rules for each job a form does, the details many forms share, and how blanks are found.
import { builtIn } from "./formtypes.js";

const YN = ["Yes", "No"], LMH = ["Low", "Medium", "High"];
export const WHEN = { movein: "At move-in", need: "When needed", out: "At move-out" };
// kind: sign = the resident signs or chooses not to; worker = the worker completes and signs it; letter = made and filed, never sent; read =
// for staff to read. counts: a signed one is the paper the file needs (filemeta.js missing). many: each one is about its own event.
// all: every line must be agreed before it can be signed. missed: how many missed visits must be on record first. rest: what a long line with no other clue is for. skip: lines someone else fills in.
const sign = (o) => ({ when: "movein", kind: "sign", ...o }), letter = (o) => ({ when: "need", kind: "letter", many: true, ...o });
export const JOBS = {
  licence: sign({ counts: true, all: true, rest: "agent" }), referral: sign({ counts: true, skip: /^sign:.*date/i }), missing: sign(), consent: sign(), fire: sign(), induction: sign(), charge: sign(), rights: sign(), stage2: sign(), agreement: sign(),
  hbauth: sign({ rest: "agent" }), photoid: sign({ choice: true }), nil: sign({ when: "need" }), exit: { when: "out", kind: "worker" }, read: { when: "need", kind: "read" },
  incident: { when: "need", kind: "worker", many: true, worry: ["what", "comments", "follow"] }, missed1: letter({ missed: 1 }), missed2: letter({ missed: 2 }), missed3: letter({ missed: 3 }),
  rules: sign(), inventory: { when: "movein", kind: "worker" }, idlist: { when: "movein", kind: "worker" }, hbhelp: { when: "movein", kind: "worker" }, details: { when: "movein", kind: "worker" }, term: letter({ managers: true }), // managers: never offered to a worker, never suggested
};

// The details forms share: the key, our plain words for it, what the pack calls it (norm), and the words just before its blank.
// auto: put in by Pathway, never typed.
const auto = { auto: true };
const KEYS = [
  ["worker", "", /^name of person completing|support worker name|name of support worker|^name and job title/, null, auto],
  ["name", "Resident's name", /^(name|name s|print name|print name by the licensee|(residents?|resident s|tenant|applicant) name|name of (the )?(licensee|resident|tenant|person giving consent))$/, /(\bI|\bdear|mr \/ mrs \/ miss|\bname( ?\(s\))?)$/i],
  ["today", "", /^date( completed| of completion| print name| signed)?$|^dated( licensee.*)?$/, /\bdated?$/i, auto],
  ["dob", "Date of birth", /^(date of birth|dob|tenant d ?o ?b)$/, /(date of birth|d\.?o\.?b)$/i],
  ["ni", "National Insurance number", /^(tenant )?(national insurance( number| no)?|ni( number)?|nino)$/, /(national insurance (no|number)|ni ?no|\bni)$/i],
  ["room", "Room", /^room no$/, /room no$/i],
  ["building", "Building address", /^building address$/, null],
  ["address", "Room and address", /^(address( of room| and history| line \d)?|(my )?(residents?|resident s|property|tenant) address( is)?)$/, /(\bof( room)?|address( is)?)$/i],
  ["postcode", "Postcode", /^postcode$/, /postcode$/i],
  ["moveIn", "Move-in date", /^licen[cs]e (start )?date$|^date moved in$|^tenancy start date$/, /(licen[cs]e is dated|begins on|start date( is)?)$/i],
  ["agent", "Managing agent (support provider)", /^(managing agent|support provider company|provider name)$/, /support provider( company)?$/i],
  ["arrears", "Most they can owe", /^maximum arrears/, /arrears of more than.*(namely|total of)$/i],
  ["trigger", "Owed when we talk to them about it", /^arrears trigger/, /arrears reach$/i],
  ["total", "Total a week", /^total charge|gross rent|^total eligible service charge rent|^ineligible service charges total|^(weekly )?service charge amount/, /^total charge|gross rent$|rent for hb$|is a total of$|service charge( amount)? of$/i],
  ["rent", "Basic rent a week", /^(basic|total core|weekly core) rent/, /^(basic|total core|weekly core) rent/i],
  ["eligible", "Service charge Housing Benefit can pay, a week", /^(total )?eligible service/, /^(total )?eligible service/i],
  ["support", "Support a week", /support cost|^housing and personal support/, /support cost|^housing and personal support/i],
  ["utilities", "Heat, water and lights a week", /utilities contribution|^personal heat/, /utilities contribution|^personal heat/i],
  ["ineligible", "Service charge the resident pays, a week", /^ineligible service/, /^ineligible service/i],
  ["missed", "", /^missed session/, /(due to meet( you| on)*|session on)$/i, auto],
  ["next", "New appointment: day and time", /^(new appointment|meeting) date/, /(appointment( \([^)]*\))?( for you)?( on)?|arranged for)$/i],
  ["venue", "Place", /^(new appointment|meeting) venue$/, /^at$|\. at$/i],
  ["email", "Email", /^email( address)?$/, null], ["phone", "Phone", /^contact number$/, /(calling|contact number)$/i],
  ["reasons", "Why they are being warned", /^reason s for warning$/, /following reasons?(\(s\))?$/i],
  ["incomeFrom", "No income from", /^no income from$/, /\bfrom$/i], ["incomeTo", "No income to", /^no income to$/, /\bto$/i],
  ["savings", "Total savings for the period", /^total value of savings/, /value of my savings.*$/i],
  ["endDate", "Date they must leave by", /^(licen[cs]e end date|date to vacate by)$/, /(will end on|you have until)$/i],
  ["what", "What happened: the date and time, what led to it, who did what", /^(incident details|how the incident)/, null], ["comments", "Anything else", /^any other comments/, null], ["follow", "", /follow up action required/, null],
].map(([key, label, re, ctx, o]) => ({ key, label, re, ctx, ...o }));
const KEY = new Map(KEYS.map((k) => [k.key, k])), PARTS = ["rent", "eligible", "ineligible", "support", "utilities"];
const norm = (t) => String(t ?? "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^0-9a-z]+/g, " ").trim();
const TYPE = { long_text: "area", date: "date", datetime: "datetime", money: "money", phone: "tel", email: "email", ni_number: "ni" };

// One form of the pack → what the page and the PDF need. text: its wording, for the few blanks a pack leaves out of its list.
export function buildSpec(t, set, text = "") {
  const row = builtIn(set, t.code), job = row?.job && Object.hasOwn(JOBS, row.job) ? JOBS[row.job] : null;
  if (!job) return null;
  const { skip, rest, ...rules } = job, spec = { ...rules, job: row.job, code: row.code, title: row.title, sections: [], places: [], rows: [], checks: [], choices: [], at: [] }, seen = new Map(), named = new Map();
  const add = (section, x) => {
    if (seen.has(x.key)) return seen.get(x.key);
    let s = spec.sections.find(([n]) => n === section);
    if (!s) spec.sections.push((s = [section, []]));
    s[1].push(x); seen.set(x.key, x);
    return x;
  };
  if (job.kind === "read") return spec;
  // at: what each field of the pack became here, by its number. The map of where answers go on the real PDF names fields that way (pagefill.js).
  for (const [i, f] of t.fields.entries()) {
    const l = norm(f.label), section = f.section.replace(/^section \d+ ?[-–] ?/i, "").trim().replace(/^./, (c) => c.toUpperCase()) || "Details", place = (key, label = f.label, like = null, o = {}) => spec.places.push({ key, label, like, ...o });
    if (f.type === "signature_per_statement") { const own = /^i the support worker/.test(l), to = own ? spec.checks : spec.rows; spec.at[i] = { [own ? "check" : "row"]: to.push(f.label) - 1 }; continue; }
    if (f.type === "signature") { place(null); continue; }
    if (job.choice && f.type === "choice") { spec.choices = f.options; spec.at[i] = { choice: true }; continue; }
    const k = f.options ? null : KEYS.find((x) => x.re.test(l));
    // The provider or the agency fills in its own part by hand.
    if (/^(date|name|print name)/.test(l) && (/on behalf|authorisation referral agency/i.test(`${f.section} ${f.label}`.replace(/[^a-z]+/gi, " ")) || /^dated (?!licensee)/.test(l))) { place(null, f.label, f.type === "date" ? "today" : "name"); continue; }
    if (k) {
      const x = { key: k.key, label: k.label || f.label, type: { incomeFrom: "date", incomeTo: "date", moveIn: "date", dob: "date", endDate: "date" }[k.key] ?? TYPE[f.type] ?? "text", ...(k.auto && auto) };
      if (["phone", "email"].includes(k.key) && job.kind !== "sign") x.label = `Your work ${k.key}`;
      if (k.auto) Object.assign(x, { label: "", type: "text" });
      add(section, x); named.set(l, x); place(k.key, f.label, k.key); spec.at[i] = k.key;
      if (/job title/.test(l)) add(section, { key: "jobTitle", label: "Your job title", type: "text" });
      continue;
    }
    // One box for each line of a printed table; a table with no printed lines is one box.
    if (f.type === "table" && f.rows?.length) {
      const tick = f.options.some((o) => /completed/i.test(o)), keys = [];
      spec.at[i] = { keys };
      for (const r of f.rows) { const label = r.replace(/^ID-\d+\s*/, ""), x = add(section === "Details" ? f.label : section, { key: `${norm(f.label)}_${norm(label)}`.replace(/ /g, "_").slice(0, 60), label, ...(tick ? { type: "pick", options: ["Yes", "Not yet"] } : { type: "text", hint: f.options.join(", ") }) }); place(x.key, label); keys.push(x.key); }
      continue;
    }
    if (f.type === "text" && named.has(l) && !f.follows) { place(named.get(l).key); spec.at[i] = named.get(l).key; continue; } // asked once, printed twice
    let key = l.replace(/ /g, "_").slice(0, 40) || "detail";
    for (let n = 2, b = key; seen.has(key); n++) key = `${b}_${n}`;
    const pick = { choice: f.options, yes_no_with_details: YN, risk_level_with_details: f.options ?? LMH }[f.type];
    const x = add(section, { key, label: f.label.length > 110 ? `${f.label.slice(0, 107).replace(/\s+\S*$/, "")}…` : f.label, type: "text",
      ...(TYPE[f.type] && { type: TYPE[f.type] }), ...(pick && { type: "pick", options: pick }), ...(f.type === "multi_choice" && { type: "multi", options: f.options }),
      ...(f.type === "table" && { type: "area", hint: `One line for each. Put: ${f.options.join("; ").toLowerCase()}. Keep the ; between them` }),
      ...((/_with_details$/.test(f.type) || (pick ?? f.options)?.some((o) => /^other/i.test(o))) && f.type !== "table" && { more: true }) });
    const after = f.follows && named.get(norm(f.follows));
    if (after) x.after = after.key;
    named.set(l, x); spec.at[i] = key;
    if (f.type !== "table") place(key, f.label, null, x.options && { options: x.options });
  }
  if (job.missed && !seen.has("missed")) add("Letter", { key: "missed", label: "", type: "text", ...auto });
  if (job.rest === "agent" && !seen.has("agent") && /(support provider|\band)\W*_{3,}/i.test(text)) add(spec.sections[0]?.[0] ?? "Details", { key: "agent", label: "Managing agent (support provider)", type: "text" });
  // Where the form asks for the room or postcode in a box of its own, it is left out of the address.
  const home = seen.get("address");
  if (home && seen.has("postcode")) Object.assign(home, seen.has("room") ? { from: "street", label: "Address, without the room or postcode" } : { from: "roomStreet", label: "Room and address, without the postcode" });
  if (seen.has("total")) { const bits = PARTS.filter((p) => seen.has(p)); spec.total = ["total", bits]; if (!bits.length) seen.get("total").label = "Service charge a week"; }
  return spec;
}

let specs = {}; // { dawson: [spec…] }: from the form pack on the server; in the browser only code, title, when and kind (form-sets)
export const useSpecs = (s) => (specs = s ?? {});
export const allSpecs = () => specs;
const list = (set) => (Object.hasOwn(specs, set ?? "") ? specs[set] : []);
export const specsFor = (r) => list(r?.formSet); // only a home set to use this provider's forms: never the organisation's usual provider
export const specOf = (set, code) => list(set).find((s) => s.code === code) ?? null;
export const fieldsOf = (spec) => spec.sections.flatMap(([, fs]) => fs);
export const NO_WORDING = (name) => `Ask an admin to add the ${name || "provider's"} wording for this form (Settings, Form pack). It can't be filled in or signed until then.`;

// ---------- What was typed ----------
export const NI = /\b[A-Z]{2}[ -]?\d{2}[ -]?\d{2}[ -]?\d{2}[ -]?[A-D]\b/gi;
const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)), isTime = (v) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
export const pounds = (v) => { const s = String(v ?? "").replace(/[£,\s]/g, ""); return /^\d{1,5}(\.\d{1,2})?$/.test(s) ? Number(s).toFixed(2) : null; };
// Details go with a Yes, a risk level, or "Other"; not with every choice.
export const wantsMore = (x, val) => !!x.more && !!val && (!x.options?.some((o) => /^other/i.test(o)) || val.split("; ").some((o) => /^other/i.test(o)));
// What the browser sent → known fields only. draft: what may be kept before signing, so never the National Insurance number, wherever it was typed.
export function cleanData(spec, data, { draft = false } = {}) {
  const v = {}, d = data?.v ?? {};
  for (const x of fieldsOf(spec)) {
    if (x.auto || (draft && x.type === "ni")) continue;
    for (const k of x.more ? [x.key, `${x.key}_d`] : [x.key]) {
      let s = String(d[k] ?? "").replace(/[\u0000-\u0009\u000b-\u001f]/g, " ").trim().slice(0, x.type === "area" || k !== x.key ? 3000 : 200);
      if (draft) s = s.replace(NI, "");
      if (x.type === "date" && s && !isDate(s)) s = "";
      if (x.type === "datetime" && s && !isTime(s)) s = "";
      if (x.type === "pick" && k === x.key && !x.options.includes(s)) s = "";
      if (x.type === "multi" && k === x.key) s = x.options.filter((o) => s.split("; ").includes(o)).join("; ");
      if (s) v[k] = s;
    }
  }
  for (const x of fieldsOf(spec)) if (x.more && !wantsMore(x, v[x.key])) delete v[`${x.key}_d`];
  for (const x of fieldsOf(spec)) if (x.after && v[x.after] !== "Yes") delete v[x.key]; // "If yes, …": nothing to say after a No
  const list = (a) => (Array.isArray(a) ? a.slice(0, 60).map((x) => (YN_ROW.includes(x) ? x : "")) : []);
  return { v, rows: list(data?.rows), checks: list(data?.checks), choice: Number.isInteger(data?.choice) ? data.choice : null, missed: Array.isArray(data?.missed) ? data.missed.map(String).slice(0, spec.missed ?? 0) : [] };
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
    if (none && !paper) return `Find out the amount for "${label(none)}" before they sign, as they are agreeing to pay it. Type 0 only if you know there is no charge.`;
    const sum = bits.reduce((a, k) => a + p(k), 0);
    if (!none && bits.length > 1 && sum !== p(total)) return `The parts add up to £${(sum / 100).toFixed(2)}, but the total says £${pounds(v[total])}. Check the amounts.`;
  }
  if (v.ni && !/^[A-Z]{2}\d{6}[A-D]?$/i.test(v.ni.replace(/[ -]/g, ""))) return "Check the National Insurance number: 2 letters, 6 numbers, then 1 letter. You can leave it blank.";
  if (paper) return "";
  if (parts.rows.some((_, i) => !data.rows[i])) return "Answer every line: Yes, or Not yet.";
  if (spec.all && data.rows.includes("Not yet")) return "Every part of this form must be agreed before it is signed. Go through the part marked Not yet together first.";
  if (parts.checks.some((_, i) => !data.checks[i])) return "Answer your own check at the end of the list.";
  if (spec.choice && !parts.choices[data.choice]) return "Pick one of the choices.";
  return "";
}

// ---------- The form filler: many forms at once ----------
// Not the incident form or the letters: each is about one event, with its own checks first.
export const packSpecs = (set) => list(set).filter((s) => !s.many && s.kind !== "read");
// Every detail asked once, however many forms want it. The same key with the same words is the same detail (a "total" is not always the same total).
export function packFields(forms) {
  const out = new Map();
  for (const s of forms) for (const x of fieldsOf(s)) if (!x.auto) {
    const k = `${x.key}|${x.label}|${s.total?.[0] === x.key && s.total[1].length ? s.code : ""}`;
    if (!out.has(k)) out.set(k, { id: `${s.code}-${x.key}`, x, codes: [] });
    out.get(k).codes.push(s.code);
  }
  return [...out.values()];
}
// What was typed once → one form's own details.
export const packValues = (forms, code, typed) => Object.fromEntries(packFields(forms).filter((f) => f.codes.includes(code)).flatMap(({ id, x }) => [[x.key, typed?.[id]], [`${x.key}_d`, typed?.[`${id}_d`]]]));

// The company printed on the blank as the managing agent, when it is not the one on this home's record. "" when it fits or none is printed.
// shortcut: only a name ending Ltd or Limited that is printed twice or more counts, so a contractor named once is not mistaken for it.
export function otherAgent(text, agent) {
  if (!agent) return "";
  const n = new Map(), bareCo = (x) => norm(x).replace(/ (ltd|limited)$/, "");
  for (const m of String(text ?? "").matchAll(/\b((?:[A-Z][\w&'’]*[ \t]+){1,4})(?:LTD|Ltd|Limited|LIMITED)\b/g)) { const k = m[0].trim(); n.set(bareCo(k), { name: k, times: (n.get(bareCo(k))?.times ?? 0) + 1 }); }
  for (const [k, x] of n) x.times = [...n].filter(([j]) => j === k || j.endsWith(` ${k}`)).reduce((s, [, y]) => s + (y.own ??= y.times), 0); // "Pay Sample Homes Ltd" names Sample Homes Ltd too
  const top = [...n.values()].sort((a, b) => b.times - a.times)[0], a = bareCo(agent), b = top && bareCo(top.name);
  return top?.times > 1 && ![...n.keys()].some((x) => x.includes(a) || a.includes(x)) ? top.name : "";
}
// ---------- The wording ----------
export const linesOf = (text) => String(text ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
const bare = (t) => norm(t).replace(/^(\d+|o) (?=[a-z])/, ""); // without a list number or a printed bullet
// Is this line that label? One word must be the whole line; a longer label may be cut short or carry on.
const isLine = (line, label) => { const a = bare(line.replace(/\([^)]*\)/g, "")) || bare(line), b = bare(label), c = bare(line), long = (x) => x.length > 11 && x.includes(" "); return a === b || c === b || (long(b) && c.startsWith(b)) || (long(c) && b.startsWith(c)); };
// The lines to confirm one by one, the worker's own check, and the choices: the pack says which, the wording says where.
export function parseWording(spec, text) {
  const L = linesOf(text), at = (t) => { const i = L.findIndex((l) => isLine(l, t)); return { i, t: i >= 0 && L[i].length > t.length ? L[i] : t }; };
  return { rows: spec.rows.map(at), checks: spec.checks.map(at), choices: spec.choices.map(at) };
}
const TOKEN = /\[[A-Z][A-Z '’]+\]|\(\s*[Ii]nsert[^)]*\)|\(\s+\)|^\((?:Name|Job title)\)$|Click or tap to enter a date\.?|DD\/MM\/YYYY|_[_ ]*_|[….](?:[ ….]*[….])?|(?<=£)\s*(?=per week)|(?<=^£):?$|(?<=due to meet on)\((?=\s)|(?<=appointment for you on:)(?= at\b)/g;
// Dots count as a blank only when there are enough of them ("and so on…" is not one).
const isBlank = (t) => !/^[ ….]+$/.test(t) || !t.trim() || (t.match(/…/g)?.length ?? 0) * 3 + (t.match(/\./g)?.length ?? 0) >= 6;
const nice = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const clock = (t) => { const [h, m] = t.split(":"); return `${h % 12 || 12}:${m}${h < 12 ? "am" : "pm"}`; };
const said = (x, a) => (x.type === "money" ? pounds(a) ?? a : isDate(a) ? nice(a) : isTime(a) ? `${nice(a.slice(0, 10))} at ${clock(a.slice(11))}` : x.type === "ni" ? a.toUpperCase() : x.key === "missed" ? a.split(",").filter(Boolean).map(nice).join(", ").replace(/, (?=[^,]*$)/, " and ") : a);
export const showValue = (x, v) => [said(x, v[x.key] ?? ""), x.more ? v[`${x.key}_d`] : ""].filter(Boolean).join(". ");

// The wording with only its blanks filled in. Returns { lines: [[{ t, key? }]], left: the filled fields with no place on the form }.
// A bit with a key is a blank: t is what goes in it, or the empty blank as printed.
// Three passes: 1. blanks, by the words just before them; 2. the form's own labels, in the pack's order, where the line has no blank or one
// nobody claimed; 3. long blanks with no other clue. What finds no place is never lost: it goes under "More details".
export function fillWording(spec, text, data) {
  const L = linesOf(text), v = data.v, fields = new Map(fieldsOf(spec).map((x) => [x.key, x])), job = JOBS[spec.job], parts = parseWording(spec, text), placed = new Set(), ticks = new Map();
  const S = L.map((line) => ({ line, blanks: [...line.matchAll(TOKEN)].filter((m) => isBlank(m[0])).map((m) => ({ at: m.index, end: m.index + m[0].length, t: m[0] })), puts: [], theirs: !!job?.skip?.test(line) }));
  const only = (i) => S[i]?.blanks.length === 1 && S[i].blanks[0].at === 0 && S[i].blanks[0].end === S[i].line.length;
  const before = (t) => t.replace(/[\s:;,.£(“"]+$/, "").trim(), find = (c, i, n) => KEYS.find((k) => k.ctx && fields.has(k.key) && k.ctx.test(c) && (k.key !== "venue" || n === 0 || /\. at$/i.test(c)) && (k.key !== "address" || !/^of/i.test(c) || spec.job === "hbauth"));
  // 1. Blanks.
  S.forEach((s, i) => s.blanks.forEach((b, n) => {
    if (s.theirs) return;
    const from = n ? s.blanks[n - 1].end : 0, left = before(s.line.slice(from, b.at)), c = left || (n ? "" : before(L[i - 1] ?? "")), prev = s.blanks[n - 1]?.key;
    if (/^\[/.test(b.t)) b.key = [["name", /NAME/], ["building", /BUILDING/], ["address", /ADDRESS/]].find(([k, re]) => re.test(b.t) && fields.has(k))?.[0];
    else if (/^Click/.test(b.t) && fields.has("moveIn")) b.key = "moveIn"; // Word's own date box, on a licence
    else if (/^\(\s*insert name\)|^\(Name\)/i.test(b.t) || (only(i) && !only(i + 1) && (/sincerely$/i.test(c) || (only(i - 1) && /sincerely\W*$/i.test(L[i - 2] ?? ""))))) b.key = "worker";
    else if (/^\(Job title/.test(b.t)) b.key = "jobTitle";
    else if (only(i) && only(i + 1) && /sincerely$/i.test(c)) b.key = null; // the space to sign in
    else if (prev === "missed" && /^and$/i.test(left)) b.key = "missed";
    else if (prev === "next" && /^at$/i.test(left)) { b.key = "next"; b.part = "time"; s.blanks[n - 1].part = "date"; }
    else b.key = find(/\b(national insurance|date of birth)\b/i.test(left) || left.length < 400 ? left || c : left.slice(-400), i, n)?.key;
    if (b.key === "today" && /person completing/i.test(L[i - 1] ?? "")) b.key = undefined; // someone else's date
    if (b.key && !fields.has(b.key)) b.key = undefined;
    if (b.key) placed.add(b.key);
  }));
  // 2. Labels.
  let from = 0;
  const fits = (i, p) => { const k = KEY.get(p.like); return isLine(L[i], p.label) || (k && (k.re.test(norm(L[i])) || (k.ctx && !["name", "today", "address"].includes(k.key) && k.ctx.test(before(L[i])) && S[i + 1]?.blanks[0]?.at !== 0))); };
  // "Room No: Address: Postcode:" on one line, or a label with more words after it: straight after its own colon.
  const inside = (s, p) => { const m = new RegExp(`(^|[\\s:.])${norm(p.like === "address" ? "address" : p.label).replace(/ /g, "\\W*")}\\W?[:.](?=\\s*\\S)`, "i").exec(s.line); return m && !s.puts.some((x) => x.at === m.index + m[0].length) ? m.index + m[0].length : -1; };
  for (const p of spec.places) {
    const x = fields.get(p.key);
    if (x?.options) { // printed choices are ticked where they stand
      const near = L.flatMap((l, i) => { const o = i >= from && i < from + 24 && !ticks.has(i) && x.options.find((q) => isLine(l.replace(/#$/, ""), q)); return o ? [{ i, o }] : []; });
      const start = L.findIndex((l, i) => i >= from && isLine(l, p.label)), mine = [...new Map(near.filter(({ i }) => i > start && (start < 0 || i <= start + x.options.length + 12)).reverse().map((q) => [q.o, q])).values()].reverse();
      if (mine.length > x.options.length / 2) { const on = (v[x.key] ?? "").split("; "); for (const { i, o } of mine) ticks.set(i, { key: x.key, on: on.includes(o), more: on.includes(o) && /^other/i.test(o) ? v[`${x.key}_d`] : "" }); placed.add(x.key); from = Math.max(start, ...mine.map((q) => q.i)) + (start < 0 ? 0 : 1); continue; }
    }
    if (x?.type === "money" && placed.has(p.key)) continue;
    const free = (i) => !S[i].theirs && !S[i].done && !ticks.has(i) && !S[i].blanks.some((b) => b.key);
    let i = L.findIndex((_, j) => j >= from && fits(j, p) && free(j)), at = -1;
    // A blank for it comes first: that is the one the pack means, and a later "Name:" is somebody else's.
    const own = p.key ? S.findIndex((s) => s.blanks.some((b) => b.key === p.key && !b.used)) : -1;
    if (own >= 0 && (i < 0 || own < i || !(isLine(L[i], p.label) || KEY.get(p.like)?.re.test(norm(L[i])))) && !(i >= 0 && bare(L[i]) === bare(p.label))) { S[own].blanks.find((b) => b.key === p.key && !b.used).used = true; from = Math.max(from, own + 1); continue; }
    if (i < 0 && p.key && !placed.has(p.key)) { i = S.findIndex((s, j) => j >= from - 1 && fits(j, p) === false && (at = inside(s, p)) >= 0); if (i < 0) at = -1; }
    if (i < 0 && p.key && !placed.has(p.key)) i = L.findIndex((_, j) => fits(j, p) && free(j));
    if (i < 0) continue;
    from = i + 1;
    const s = S[i], b = s.blanks.find((q) => !q.key);
    if (at >= 0) { s.puts.push({ at, key: p.key }); placed.add(p.key); from = i; continue; }
    s.done = true;
    if (!p.key) continue;
    placed.add(p.key);
    if (b) b.key = p.key; else { const mid = inside(s, p); s.puts.push({ at: mid >= 0 && KEY.has(p.key) ? mid : s.line.length, key: p.key, part: /^address line (\d)/i.exec(s.line)?.[1], end: mid < 0 }); }
  }
  // "Address Line 1, 2, 3" is one address.
  const three = L.flatMap((l, i) => (/^address line \d\W*$/i.test(l) ? [i] : []));
  for (const i of three) if (!S[i].puts.length) S[i].puts.push({ at: L[i].length, key: "address", part: /\d/.exec(L[i])[0], end: true });
  // A letter whose blanks were lost ("… rearrange by calling" and nothing after): at the end of its line.
  if (spec.kind === "letter") S.forEach((s, i) => { const tail = before(s.line.slice(s.blanks.at(-1)?.end ?? 0)); if (!tail || s.puts.length || S[i + 1]?.blanks[0]?.at === 0) return; const k = find(tail, i, 0); if (k && !["address", "today"].includes(k.key) && (k.key === "name" ? /^dear$/i.test(tail) : true)) { s.puts.push({ at: s.line.length, key: k.key, end: true }); placed.add(k.key); } });
  // 3. The rest.
  if (job?.rest && fields.has(job.rest)) S.forEach((s, i) => s.blanks.forEach((b) => { if (!b.key && /^_{3}/.test(b.t) && !/sign/i.test(s.line.slice(0, b.at) || L[i - 1] || "")) { b.key = job.rest; placed.add(job.rest); } }));

  const dates = (v.missed ?? "").split(",").filter(Boolean), holes = S.flatMap((s) => s.blanks.filter((b) => b.key === "missed")), hasMissed = placed.has("missed");
  const value = (key, put, left) => {
    const x = fields.get(key);
    if (key === "missed" && holes.length === dates.length && holes.length > 1 && holes.includes(put)) return nice(dates[holes.indexOf(put)]);
    if (key === "next" && put.part && v.next) return put.part === "date" ? nice(v.next.slice(0, 10)) : clock(v.next.slice(11));
    if (key === "reasons" && dates.length && !hasMissed) { placed.add("missed"); return [v.reasons?.replace(/[\s.]*$/, "."), `Missed support visits on ${showValue(fields.get("missed") ?? { key: "missed" }, v)}.`].filter(Boolean).join(" "); }
    let t = showValue(x, v);
    if (key === "address" && put.part) { const bits = t.split(",").map((q) => q.trim()).filter(Boolean); t = { 1: bits.slice(0, 2), 2: bits.slice(2, 3), 3: bits.slice(3) }[put.part].join(", "); }
    if (key === "address" && put.t && /\broom$/i.test(left)) t = t.replace(/^room /i, "");
    if (key === "name" && v.title && /mr \/ mrs/i.test(left)) { placed.add("title"); t = `${v.title} ${t}`; }
    return t;
  };
  const lines = S.map((s, i) => {
    const bits = [], { line } = s; let done = 0;
    const tick = ticks.get(i), c = parts.choices.findIndex((x) => x.i === i);
    if (tick) bits.push({ t: tick.on ? "[X] " : "[  ] ", key: tick.key, empty: !tick.on });
    if (c >= 0) bits.push({ t: data.choice === c ? "[X] " : "[  ] ", key: "choice", empty: data.choice !== c });
    for (const q of [...s.blanks.filter((b) => b.key), ...s.puts].sort((a, b) => a.at - b.at)) {
      const x = fields.get(q.key), pre = line.slice(done, q.at), val = value(q.key, q, pre.trim()), blank = q.t !== undefined;
      done = blank ? q.end : q.at;
      if (!blank && !val) { bits.push({ t: pre }); continue; }
      const gap = blank ? (/[\w:]$/.test(pre) ? " " : "") : /[:?.]$/.test(pre) ? " " : /[a-z] ?$/.test(pre) && spec.kind === "letter" ? " " : ": ";
      bits.push({ t: pre + gap }, { t: val ? `${x.type === "money" && !/£\s*$/.test(pre) ? "£" : ""}${val}` : q.t.trim().replace(/^[:(]?$/, "") || "____", key: q.key, empty: !val });
      if (/\w/.test(line[done] ?? "")) bits.push({ t: " " });
    }
    bits.push({ t: line.slice(done) });
    if (tick?.more) bits.push({ t: ": " }, { t: tick.more, key: tick.key });
    for (const [k, all] of [["rows", parts.rows], ["checks", parts.checks]]) { const j = all.findIndex((x) => x.i === i); if (j >= 0) bits.push({ t: /[:?.]$/.test(line) ? " " : ": " }, { t: data[k]?.[j] || "____", key: `${k}${j}`, empty: !data[k]?.[j] }); }
    return bits.filter((b) => b.t);
  });
  const lost = ["rows", "checks"].flatMap((k) => parts[k].flatMap((x, j) => (x.i < 0 ? [[x.t, data[k]?.[j] || "____", `${k}${j}`]] : [])));
  return { lines, left: [...[...fields.values()].filter((x) => !placed.has(x.key) && showValue(x, v)).map((x) => [x.label, showValue(x, v), x.key]), ...lost] };
}
export const isHead = (t) => /[A-Z]/.test(t) && t === t.toUpperCase() && t.length < 90;

// ---------- The finished PDF (pdfwrite.js blocks) ----------
// m: { resident, room, keyWorker, provider, worker, at (ISO), n, wordVersion, wordBy, wordAt } and, for a resident's form, { signer, jpeg, w, h } or { declined, reason }.
// What was typed, ticked and picked, kept with the record so it can be read, read aloud and checked. Never the National Insurance number.
export function answersOf(spec, text, data) {
  const { rows, checks, choices } = parseWording(spec, text), said = (l, a) => l.map((x, i) => [x.t, a?.[i]]);
  return [...fieldsOf(spec).filter((x) => x.type !== "ni" && !["ni", "worker", "today"].includes(x.key)).flatMap((x) => [[x.label || "Missed visit", showValue({ ...x, more: false }, data.v)], x.more && wantsMore(x, data.v[x.key]) && [`${x.label} (details)`, data.v[`${x.key}_d`]]]).filter(Boolean),
    ...said(rows, data.rows), ...said(checks, data.checks), choices.length ? ["Picked", choices[data.choice]?.t] : []].filter(([, v]) => v);
}
export function formBlocks(spec, text, data, m) {
  if (m.real && spec.kind === "letter") return []; // the letter is the provider's own page, and nothing else
  const { lines, left } = m.real ? { lines: [], left: [] } : fillWording(spec, text, data), letter = spec.kind === "letter", stamp = new Date(m.at).toLocaleString("en-GB", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" });
  const words = lines.map((bits) => { const t = bits.map((b) => b.t).join(""); return { p: t, bold: isHead(t) }; });
  const details = left.filter(([, , k]) => !["worker", "today"].includes(k)).map(([l, t]) => [l || "Missed visit", t]);
  return [
    ...(m.real ? [{ page: true }] : []),
    ...(letter ? [] : [{ h1: `${m.real ? "Signing record: " : ""}${spec.code} ${spec.title}` }, { p: [`Resident: ${m.resident}`, `Home: ${m.room}`, m.keyWorker && `Key worker: ${m.keyWorker}`, m.provider && `Provider: ${m.provider}`].filter(Boolean).join("\n"), muted: true }]),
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
