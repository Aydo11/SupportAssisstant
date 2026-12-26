// Summary for the resident: one page in plain words, made from the signed note's own parts. No AI, and it is sent nowhere:
// the worker reads it, leaves lines out, then prints it or saves it as a PDF and hands it over (app.js: the page after signing, and the visit page).
// Never on it: risk scores, staff-only words, safeguarding, or anyone else. A line that has any of these is taken out whole.
import { sessions, nextSessionDate, notSaid } from "./timeline.js";
import { noteFacts, noteKind } from "./notepage.js";
import { readBack, STAFF_ONLY } from "./voice.js";
import { patternFlags, quotesIn } from "./aicore.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const dayName = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).replace(",", "");
const firstOf = (r) => String(r.name ?? "").split(" ")[0];

const STAFF_WORDS = /\b(?:risks?|safeguard\w*|concern(?:s|ed)?|manager|supervisor|on[- ]call|audit\w*|flag(?:s|ged)?|police|probation|incident|marac|mappa|seem(?:s|ed)|appear(?:s|ed)|present(?:s|ed|ing) as|observed)\b|\[[^\]]*\]/i;
// shortcut: other people are found by who they are (mum, neighbour), by the names of the tenants this worker can see, and by "Dave said"; the worker checks for any other name.
const PEOPLE = /\b(?:mum|mam|mom|dad|mother|father|parents?|brothers?|sisters?|sons?|daughters?|kids?|child(?!\s+benefit)|children|baby|wife|husband|partners?|boyfriend|girlfriend|ex|cousins?|uncle|aunt(?:ie|y)?|nan|gran|grandad|grandma|friends?|mates?|neighbours?|housemates?|flatmates?|room ?mates?|visitors?|dealer|someone|somebody|other (?:residents?|tenants?|people)|(?:resident|tenant)s)\b/i;
const NAMED = /[a-z,]\s+(?!(?:He|She|They|We|I|It|You)\b)([A-Z][a-z]+)(?:\s+[A-Z][a-z]+)?\s+(?:said|says|told|asked|came|wants|wanted|gave|gives|took|takes|lent|owes|stayed|stays|shouted|visited)\b/g;
// "" when a line may go to the resident; otherwise why it is left out.
export function keepOff(text, { first = "", staff = [], others = [] } = {}) {
  const t = String(text ?? ""), known = new Set([first, ...staff].map((x) => String(x ?? "").split(" ")[0]).filter(Boolean));
  const flags = patternFlags(t, { others, staff: [...known], hasProof: true });
  if (flags.some((f) => f.type === "safeguarding") || STAFF_ONLY.test(t) || STAFF_WORDS.test(t)) return "staff";
  if (PEOPLE.test(t) || flags.some((f) => f.rule === "other-resident") || [...t.matchAll(NAMED)].some((m) => !known.has(m[1]))) return "others";
  return "";
}

// Sentences, never cut inside a quote or a price.
const sentences = (t) => (String(t ?? "").replace(/\s+/g, " ").match(/(?:"[^"]*"|“[^”]*”|["“”]|[.!?](?!\s|$)|[^.!?"“”])+[.!?]*/g) ?? []).map((x) => x.trim()).filter(Boolean);
const NEXT = /^(?:the )?next (?:session|visit|contact)\b/i;

// A note with a safeguarding concern: ticked on the note, told to the manager, or flagged.
export const hasConcern = (r, s, f = noteFacts(s)) => f.safeguarding === "concern" || !!s.managerTold || (r.flags ?? []).some((x) => x.type === "safeguarding" && x.noteId === s.id);
// { groups: [{ key, heading, lines }], next, leftOut, concern }, or null for a record that is not a signed support session.
export function residentSummary(r, noteId, { others = [], today = "" } = {}) {
  const n = (r?.notes ?? []).find((x) => x.id === noteId), s = n && sessions(r).find((x) => x.id === noteId);
  if (!s || s.source || s.type === "Missed" || s.kind !== "support" || noteKind(s) !== "support") return null;
  const first = firstOf(r), f = noteFacts(s), who = { first, staff: [n.worker, r.worker], others };
  // A concern can be told in words no list knows, so on such a note nothing written or said is offered at all.
  const concern = hasConcern(r, s, f);
  let leftOut = 0;
  const ok = (line, whole = line) => (keepOff(line, who) || keepOff(whole, who) ? (leftOut++, false) : true);
  const body = f.did || String(n.text ?? "").split(/\bNext steps?:/)[0];
  const did = concern ? [] : sentences(body).filter((x) => !/^[A-Z][\w' ]{0,25}:\s/.test(x) && !new RegExp(`^${first.replace(/[^\w'-]/g, "")} said\\b`).test(x)).filter((x) => ok(x));
  // Their words exactly as kept with the note; an older note has them only as quotes in its text.
  const own = [n.words, n.agreed?.matters, n.agreed?.helped, n.wentWell, n.felt?.words].filter((x) => typeof x === "string" && x.trim() && !notSaid(x)).map((x) => [x.trim().replace(/^["“]([^"“”]*)["”]$/, "$1") + (x.length === 300 ? "…" : "")]); // older notes kept only 300 letters of each
  const quoted = own.length || n.words != null ? own : sentences(body).flatMap((x) => quotesIn(x).map((q) => [q, x]));
  const said = concern ? [] : [...new Map(quoted.map((q) => [q[0], q])).values()].filter(([q, x]) => ok(q, x)).map(([q]) => `“${q}”`);
  const visit = s.nextSteps.find((x) => x.due && NEXT.test(x.text));
  const steps = readBack(null, s.nextSteps.filter((x) => x !== visit), { first }).map((l) => l.text); // readBack also drops the staff-only ones
  leftOut += s.nextSteps.filter((x) => x !== visit && x.text).length - steps.length;
  const past = sessions(r).filter((x) => x.type !== "Missed").map((x) => x.date), next = visit?.due ?? (r.booked?.date > n.date ? r.booked.date : nextSessionDate(past, n.date)) ?? "";
  return { first, date: n.date, worker: n.worker ?? "", concern, off: (line) => keepOff(line, who), next: !r.archived && next >= today ? next : "",
    groups: [{ key: "did", heading: "What we did", lines: did }, { key: "said", heading: "What you said", lines: said }, { key: "steps", heading: "What we agreed to do next", lines: steps.filter((x) => ok(x)) }], leftOut };
}

// The page that is printed or saved: only the lines still ticked, and the next visit's date as the worker left it.
export const summaryDoc = (x, groups = x.groups, next = x.next) => `<h1>Summary for ${esc(x.first)}</h1><p>Visit on ${esc(dayName(x.date))}${x.worker ? `, with ${esc(x.worker)}` : ""}</p>
  ${groups.filter((g) => g.lines.length).map((g) => `<h2>${esc(g.heading)}</h2><ul>${g.lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>`).join("")}
  <h2>Next visit</h2><p>${next ? `Planned for ${esc(dayName(next))}.` : "Not set yet."}</p><p>In danger, or badly hurt? Ring 999.</p>`;

export const summaryCard = (x) => `<div class="card rs"><h2>Summary for ${esc(x.first)}</h2>
  <p class="muted">For ${esc(x.first)} to keep, in the words of your signed note. Read it, check no one else is named, and untick any line to leave it out. Nothing is sent.</p>
  ${x.concern ? `<p class="warn-text"><b>This note has a safeguarding concern.</b> What was done and said is left off. Ask your manager before you hand anything over.</p>` : ""}
  ${x.groups.map((g, i) => (g.lines.length ? `<fieldset><legend>${esc(g.heading)}</legend>${g.lines.map((l, k) => `<label class="check"><input type="checkbox" checked data-rs="${i}.${k}"><span>${esc(l)}</span></label>`).join("")}</fieldset>` : "")).join("")}
  <label class="label" for="rs-own">Add something for ${esc(x.first)} (optional)</label><textarea id="rs-own" data-rs-own rows="2" placeholder="e.g. You did really well with that phone call."></textarea>
  <label class="rs-next">Next visit <input type="date" data-rs-next value="${esc(x.next)}"></label><p class="muted">${x.next ? "This is the planned day. Change it if you agreed another day." : "Pick the day if you have agreed one."}</p>
  ${x.leftOut ? `<p class="muted">${x.leftOut} line${x.leftOut === 1 ? " was" : "s were"} left off: about risk, safeguarding, staff matters or someone else.</p>` : ""}
  <div class="row"><button type="button" class="btn" data-rs-go="print">Print</button><button type="button" class="btn ghost" data-rs-go="pdf">Save as PDF</button></div><div class="muted" role="status"></div></div>`;

// The PDF writer has plain Latin letters only and would turn others into "?", which would change their words: those are printed instead.
export const pdfCanShow = (html) => !/[^\n\x20-\xff–—·’‘“”…→▲▼]/.test(html);
// out: { print(title, html), pdf(name, html), log(format) } from the page.
export function wireSummary(root, x, out) {
  root.querySelectorAll("[data-rs-go]").forEach((b) => (b.onclick = () => {
    const own = root.querySelector("[data-rs-own]")?.value.split(/\n+/).map((l) => l.trim()).filter(Boolean) ?? [], no = own.find((l) => x.off(l));
    if (no) return void (root.querySelector("[role=status]").textContent = `Take this line out or change it: “${no}”. It sounds like staff matters, a worry, or someone else.`);
    const on = new Set([...root.querySelectorAll("[data-rs]:checked")].map((c) => c.dataset.rs)), how = b.dataset.rsGo;
    const html = summaryDoc(x, [...x.groups.map((g, i) => ({ ...g, lines: g.lines.filter((_, k) => on.has(`${i}.${k}`)) })), { heading: `A note from ${String(x.worker || "your worker").split(" ")[0]}`, lines: own }], root.querySelector("[data-rs-next]").value), name = `Summary for ${x.first} - ${x.date}`;
    if (how === "pdf" && !pdfCanShow(html)) return void (root.querySelector("[role=status]").textContent = "The PDF can't show some of these letters. Use Print instead, so their words stay right.");
    out[how](name, html); out.log();
  }));
}
