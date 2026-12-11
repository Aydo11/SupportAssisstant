// Spots passwords, bank details and National Insurance numbers in a chat message, so the sender is warned before it goes.
// Used by the server (it refuses until the sender confirms) and the app (to hide what was found). Pure.
const luhn = (d) => [...d].reverse().reduce((s, c, i) => s + (i % 2 ? [0, 2, 4, 6, 8, 1, 3, 5, 7, 9][c] : +c), 0) % 10 === 0;
const RULES = [
  ["a password", /\b(?:password|passwd|pwd|passcode|pin(?: number)?|login)\b\s*(?:is|was|:|=)\s*\S{3,}/gi],
  ["a bank card number", /\b(?:\d[ -]?){12,18}\d\b/g, (m) => luhn(m.replace(/\D/g, ""))],
  ["bank details (sort code or account number)", /\b\d{2}-\d{2}-\d{2}\b|\bsort ?code\s*:?\s*\d{2} ?\d{2} ?\d{2}\b|\b(?:account|acc|a\/c)(?: no| number)?\s*[:.]?\s*\d{8}\b/gi],
  ["a National Insurance number", /\b[A-CEGHJ-PR-TW-Z][A-CEGHJ-NPR-TW-Z] ?\d{2} ?\d{2} ?\d{2} ?[A-D]\b/gi],
];
// [{ kind, text }] for everything that looks sensitive.
export const sensitive = (text) => RULES.flatMap(([kind, re, ok = () => true]) => [...String(text ?? "").matchAll(re)].filter((m) => ok(m[0])).map((m) => ({ kind, text: m[0] })));
export const kindsIn = (text) => [...new Set(sensitive(text).map((x) => x.kind))];
// "Hide them": each match becomes dots, so the rest of the message can still be sent.
export const hideSensitive = (text) => sensitive(text).reduce((t, x) => t.split(x.text).join("••••"), String(text ?? ""));
