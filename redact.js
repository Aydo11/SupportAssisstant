// Redaction before anything goes to Claude. The resident becomes [R], other residents their initials,
// and identifiers are blanked by pattern. restore() puts the first name back in what is shown.
const reEsc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const initials = (name) => name.split(/\s+/).map((p) => p[0].toUpperCase()).join("");

// Order matters: emails before names (they often hold a name), cards before phone numbers (longer digit runs).
// shortcut: sort codes and account numbers are blanked only when labelled, so dates like 26-11-26 and references survive; add bare patterns if real files need them.
const PATTERNS = [
  [/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[EMAIL]"],
  [/\b(password|passcode|pwd|pin)\b(\s*(?:is|was|:|=|-)\s*)\S+/gi, "$1$2[PASSWORD]"],
  [/\b(DOB|D\.O\.B\.?|date of birth|born(?: on)?)(\s*:?\s*)(\d{1,2}[\/.\- ]\d{1,2}[\/.\- ]\d{2,4}|\d{1,2}(?:st|nd|rd|th)? \w{3,9},? \d{4}|\d{4}-\d{2}-\d{2})/gi, "$1$2[DOB]"],
  [/\b[A-CEGHJ-PR-TW-Z]{2} ?\d{2} ?\d{2} ?\d{2} ?[A-D]\b/gi, "[NI NUMBER]"],
  [/\b(?:\d[ -]?){12,18}\d\b/g, "[CARD]"],
  [/\b(sort ?code)(\s*:?\s*)\d{2}[- ]?\d{2}[- ]?\d{2}\b/gi, "$1$2[SORT CODE]"],
  [/\b(account(?: number| no\.?)?|acc(?:ount)? no\.?|a\/c(?: no\.?)?)(\s*:?\s*)\d{6,10}\b/gi, "$1$2[ACCOUNT]"],
  [/(?:\+44\s?\(?0?\)?\s?|\b0)(?:\d[\s-]?){8,9}\d\b/g, "[PHONE]"],
  [/\b[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}\b/gi, "[POSTCODE]"],
];

export function redactor(name, others = []) {
  const parts = name.split(/\s+/).filter((p) => p.length >= 2);
  const swaps = [
    [new RegExp(`\\b${reEsc(name)}\\b`, "gi"), "[R]"],
    ...others.map((o) => [new RegExp(`\\b${reEsc(o)}\\b`, "gi"), initials(o)]),
    ...parts.map((p) => [new RegExp(`\\b${reEsc(p)}\\b`, "gi"), "[R]"]),
    // Other residents' first names alone become their initials too (3+ letters, so "Jo" is left alone).
    ...others.map((o) => o.split(/\s+/)[0]).filter((f) => f.length >= 3 && !parts.some((p) => p.toLowerCase() === f.toLowerCase())).map((f) => [new RegExp(`\\b${reEsc(f)}\\b`, "g"), initials(others.find((o) => o.split(/\s+/)[0] === f))]),
  ];
  const redact = (text) => [...PATTERNS, ...swaps].reduce((t, [re, to]) => t.replace(re, to), String(text));
  const first = name.split(/\s+/)[0];
  // Deep: works on strings, arrays and objects (Claude's reply).
  const restore = (x, to = first) => typeof x === "string" ? x.replaceAll("[R]", to) : Array.isArray(x) ? x.map((y) => restore(y, to)) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, restore(v, to)])) : x;
  return { redact, restore, initials: initials(name) };
}
