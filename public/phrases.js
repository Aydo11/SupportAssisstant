// Words to tap (liveview.js): short starters for the "What happened?" box, the result and the next step, made from the step on screen.
// Pure and offline, no AI. Nothing is chosen for the worker, a gap (___) asks for the real detail, and there are never ready-made quotes.
export const GAP = "___";
export const hasGap = (s) => String(s ?? "").includes(GAP);
const t = (x) => String(x ?? "").trim();
const PAST = { look: "looked", ask: "asked", check: "checked", write: "wrote", read: "read", ring: "rang", call: "called", phone: "phoned", email: "emailed", send: "sent", open: "opened", choose: "chose", pick: "picked", agree: "agreed", save: "saved", show: "showed",
  explain: "explained", practise: "practised", plan: "planned", make: "made", fill: "filled", find: "found", list: "listed", pack: "packed", set: "set", book: "booked", go: "went", talk: "talked", tell: "told", say: "said", decide: "decided", use: "used", compare: "compared", count: "counted", add: "added", sort: "sorted", mark: "marked", take: "took", try: "tried", work: "worked", draw: "drew", put: "put", visit: "visited", print: "printed", sign: "signed", wait: "waited", listen: "listened", let: "let" };
const KIND = { ask: "ask", say: "ask", tell: "ask", talk: "ask", listen: "ask", explain: "show", show: "show", practise: "show", try: "show", look: "find", check: "find", read: "find", find: "find", compare: "find", open: "find", write: "write", fill: "write", list: "write", make: "write", draw: "write", plan: "write", put: "write", mark: "write",
  ring: "ring", call: "ring", phone: "ring", email: "ring", send: "ring", book: "ring", choose: "choose", pick: "choose", decide: "choose", agree: "choose", save: "save", print: "save", take: "save", sign: "save" };
const MORE = {
  ask: (f) => [`${f} told me that ${GAP}`, `${f} wasn't sure about ${GAP}`],
  find: (f) => [`We found out that ${GAP}`, `We couldn't find ${GAP}`, `${f} read it themselves`],
  write: (f) => [`${f} wrote it themselves`, `I wrote it and ${f} checked it`, `It says ${GAP}`],
  ring: (f) => [`${f} did the talking`, `We spoke to ${GAP}`, `They said ${GAP}`, `No answer, so we will try again on ${GAP}`],
  choose: (f) => [`${f} chose ${GAP}`, `${f}'s reason was ${GAP}`, `${f} wants more time to decide`],
  show: (f) => [`${f} tried it themselves`, `${f} wanted to go over ${GAP} again`],
  save: () => [`We saved a photo of ${GAP}`, `Still to save: ${GAP}`],
  any: (f) => [`${f} did this part themselves`, `We did this part together`, `We agreed ${GAP}`],
};
const verbOf = (w) => { const v = t(w).toLowerCase(); return PAST[v] ? v : ""; }, third = (w) => { const v = t(w).toLowerCase(); return verbOf(v) || verbOf(v.replace(/s$/, "")) || verbOf(v.replace(/es$/, "")) || verbOf(v.replace(/ies$/, "y")); };
// "Look at the file" → "We looked at the file". Only when it turns into a true past sentence: no "you", no "or", no other verb left as an order.
function echo(part, f) {
  const x = t(part).replace(/^\[Mock\]\s*/i, "").replace(/^Do together:\s*/i, "").replace(/[.!]+$/, ""), [w, ...rest] = x.split(/\s+/);
  if (!w || x.length > 90 || /\b(?:you|your|or|if they|don't|do not)\b|["“”:;?.]|“?not known yet/i.test(rest.join(" "))) return "";
  const own = w.toLowerCase() === f.toLowerCase() ? third(rest[0]) : "";
  if (own) return `${f} ${PAST[own]} ${rest.slice(1).join(" ")}: ${GAP}`;
  const v = verbOf(w.replace(/,$/, "")); if (!v) return ""; // "Listen, and let them lead"
  const tail = rest.join(" ").replace(/\b(and|then) (\w+)/g, (m, a, b) => (verbOf(b) ? `${a} ${PAST[verbOf(b)]}` : m)).replace(/ (?:below|above)$/, "").replace(/^them\b/, f);
  return `${["ask", "show", "tell", "explain", "listen"].includes(v) ? "I" : "We"} ${PAST[v]}${w.endsWith(",") ? "," : ""} ${tail}`;
}
// The words for one part of a step. The first ones fit best; the last two are for when it didn't go to plan.
export function phrasesFor(part, first = "They") {
  const x = t(part).replace(/^\[Mock\]\s*/i, ""), ws = x.split(/\s+/), v = ws[0]?.toLowerCase() === first.toLowerCase() ? third(ws[1]) : verbOf(ws[0]?.replace(/,$/, ""));
  return [...new Set([echo(part, first), ...(MORE[KIND[v]] ?? MORE.any)(first), `${first} didn't want to do this part`, `This got in the way: ${GAP}`].filter(Boolean))];
}
// What came of today's focus (done), or why not. k and how are the result tapped (STEP_RESULTS in live.js).
export const resultPhrases = (k, how, first = "They") => k === "done" ? [`We agreed ${GAP}`, `We finished ${GAP}`, `${first} now knows ${GAP}`, `${first} did ${GAP} themselves`, `Still to do: ${GAP}`]
  : k === "no" ? ["Not ready yet", `Wants to do it on ${GAP} instead`, "Would rather do it alone"]
  : [...(how === "skipped" ? ["Something else mattered more today", "We ran out of time"] : ["We ran out of time", `${first} was not feeling up to it`]), `Waiting for ${GAP}`, `We need ${GAP} first`, "The phone line or website was not working"];
export const nextPhrases = (first = "They") => [`${first} to ring ${GAP} about ${GAP}`, `Fill in ${GAP} together`, `${first} to take ${GAP} to ${GAP}`, `Find out ${GAP}`, `Save a photo of ${GAP}`];

// Tapped: the sentence goes on the end. Tapped again while it is still there word for word: it comes off. sel: the gap to fill first.
export function tapPhrase(text, phrase, { only = false } = {}) {
  const now = t(text), full = only || /[.!?]$/.test(phrase) ? phrase : `${phrase}.`;
  if (now.includes(phrase)) { const left = now.replace(full, "").replace(phrase, "").replace(/\s{2,}/g, " ").trim(); return { text: left, on: false, sel: null }; }
  const base = only || !now ? "" : `${now}${/[.!?…]$/.test(now) ? "" : "."} `, out = base + full, at = out.indexOf(GAP, base.length);
  return { text: out, on: true, sel: at < 0 ? null : [at, at + GAP.length] };
}
// A sentence with an empty gap is not a fact yet, so it never goes in a note.
export const withoutGaps = (text) => !hasGap(text) ? t(text) : (t(text).match(/[^.!?\n]+[.!?]*/g) ?? []).filter((x) => !hasGap(x)).map(t).join(" ");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const chipsHtml = (list, box, text = "", { only = false, show = 4 } = {}) => `<div class="ph" role="group" aria-label="Words to tap. Only tap what is true." data-ph-for="${box}"${only ? " data-ph-only" : ""}>${list.map((p, i) => `<button type="button" class="chip" data-ph="${esc(p)}" aria-pressed="${t(text).includes(p)}"${i >= show ? " hidden" : ""}>${esc(p.replaceAll(GAP, "…"))}</button>`).join("")}${list.length > show ? `<button type="button" class="chip ph-more" data-ph-more>More words</button>` : ""}</div>`;
