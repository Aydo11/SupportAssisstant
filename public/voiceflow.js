// Voice in a visit: the pure rules behind the session screen's voice bar (voicebar.js), shared with the tests.
// Dictate, a few deliberate commands, a spoken action to check, and an optional live transcript turned into suggestions.
//
// WHERE SPEECH IS PROCESSED: on this device, by Pathway's own voice tool (stt.js: Whisper in the browser). No sound leaves
// the phone or laptop, and nothing is sent to Pathway's server but the words, typed into boxes as usual. Only if a worker
// picks "Browser voice (may send audio online)" in Settings is the browser's own speech service used: in Chrome and Edge the
// audio then goes to Google or Microsoft. Reading back aloud (speechSynthesis) uses a UK English voice made on the device.
// HOW TEXT IS STORED: dictated words go into the box they were said into, exactly like typing: the session draft on this
// phone at once (IndexedDB with no signal) and the server's draft store soon after (drafts.js). A live transcript is kept in
// the same session draft (saved.live.voice.lines) and is never part of the note: only what the worker keeps goes in.
// [DPIA] Live transcription is OFF unless an admin turns it on (Settings, "liveTranscript"), needs a tick from each person
// every time, and is marked for practice and demo records only until the DPIA for it is signed off.
import { dueFrom, statusAsk } from "./tell.js";
import { STAFF_ONLY } from "./voice.js";

const norm = (s) => String(s ?? "").toLowerCase().replace(/[’]/g, "'").replace(/[^\w' ]+/g, " ").replace(/\s+/g, " ").trim();

// ---- Commands: a small set, heard only after the worker taps Command, so ordinary conversation never moves anything ----
export const COMMANDS = [
  ["next", "Next question", /\bnext (question|step|one|part)\b/],
  ["action", "Add an action", /\badd (an |a )?(action|step)\b/],
  ["readback", "Read back what we agreed", /\bread (it |that )?back\b/],
  ["pause", "Pause recording", /\b(pause|stop) (the )?recording\b|^pause\b/],
];
export const matchCommand = (said) => COMMANDS.find(([, , re]) => re.test(norm(said)))?.[0] ?? "";

// ---- "Appointment preparation" → the topic it names. Only when one topic clearly fits; "" leaves the choice to a tap ----
const stem = (w) => w.slice(0, 6);
export function pickFlow(said, flows = {}) {
  const t = norm(said), heard = new Set(t.split(" ").filter((w) => w.length > 3).map(stem));
  if (!heard.size) return "";
  const score = Object.entries(flows).filter(([, f]) => !f.extra).map(([k, f]) => [k, (f.words?.test(t) ? 1 : 0) + norm(f.title).split(" ").filter((w) => w.length > 3 && heard.has(stem(w))).length]);
  const best = Math.max(0, ...score.map(([, n]) => n)), top = score.filter(([, n]) => n === best);
  return best > 0 && top.length === 1 ? top[0][0] : "";
}

// ---- A spoken action, for the worker to check before it is added: what, who and by when ----
// "I'll check the appointment time on Tuesday" → { text: "Check the appointment time", owner: "worker", due: <Tuesday> }.
// speaker: who said it ("tenant" | "worker"), so "I'll" means the right person. Nothing is booked, sent or signed by voice.
const WHEN = /\s*(?:\b(?:on|by|before|this|next)\s+)?\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|next week|in a week)\b\.?/gi;
export function spokenAction(said, { first = "", speaker = "worker", today } = {}) {
  let t = String(said ?? "").replace(/^\s*(?:add (?:an |a )?(?:action|step)[,:.]?\s*)/i, "").trim();
  const low = t.toLowerCase().replace(/’/g, "'"), name = first.toLowerCase();
  const me = speaker === "tenant" ? "tenant" : "worker", them = me === "tenant" ? "worker" : "tenant";
  const owner = /^(i|i'll|i'm going to|i am going to)\b/.test(low) ? me : /^(we|we'll|let's)\b/.test(low) ? "both"
    : /^(you|you'll)\b/.test(low) ? them : name && low.startsWith(name) ? "tenant" : "";
  t = t.replace(new RegExp(`^(?:i|we|you|let's${name ? `|${first.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}` : ""})(?:['’]ll| will| am going to| are going to| is going to| to)?\\s+`, "i"), "");
  const due = dueFrom(t, today);
  t = t.replace(WHEN, "").replace(/[\s,.]+$/, "").trim();
  const asks = [!owner && "Who will do it?", !due && "By when?", ...flagsIn(said)].filter(Boolean);
  return { text: t.charAt(0).toUpperCase() + t.slice(1), owner, due, asks };
}

// ---- Flags: an unclear date or an amount is checked by the worker, never guessed ----
export function flagsIn(text) {
  const t = String(text ?? "");
  return [/\b(soon|later|sometime|some time|at some point|next month|in a bit|after christmas)\b/i.test(t) && "The date is unclear: which day?",
    /£\s?\d|\b\d+(?:\.\d+)?\s?(?:pounds?|quid|p)\b|\b(?:fifty|hundred|thousand) (?:pounds?|quid)\b/i.test(t) && "Check the amount."].filter(Boolean);
}

// ---- Live transcript → suggestions for the session draft, each pointing at the line it came from ----
// lines: [{ id, who: "tenant" | "worker" | "" (not sure), text }]. kinds: "action" (a plan: proposed, never done), "ask"
// (a question for the worker, at most 2 at a time) and "flag" (who said it, a date or an amount to check).
const PLAN = /\b(will|['’]ll|going to|next week|tomorrow|by (monday|tuesday|wednesday|thursday|friday))\b/i;
export function transcriptReview(lines = [], { first = "", today } = {}) {
  const out = [];
  let asks = 0;
  for (const l of lines) {
    const text = String(l.text ?? "").trim();
    if (!text) continue;
    const src = { line: l.id, from: text, speaker: l.who || "" };
    if (!l.who) out.push({ ...src, id: `${l.id}:who`, kind: "flag", text: "Who said this? Pick Tenant or Worker before using it." });
    if (PLAN.test(text) && l.who) { const a = spokenAction(text, { first, speaker: l.who, today }); if (a.text) out.push({ ...src, id: `${l.id}:act`, kind: "action", text: a.text, owner: a.owner, due: a.due, asks: a.asks }); }
    const q = statusAsk(text);
    if (q && asks < 2) { asks++; out.push({ ...src, id: `${l.id}:ask`, kind: "ask", text: q.replace(/^Was the (\w+) sent today, or/, "Was it sent today, or") }); }
    for (const f of flagsIn(text)) out.push({ ...src, id: `${l.id}:${f.slice(0, 8)}`, kind: "flag", text: f });
  }
  return out;
}
// Unchecked suggestions go when the line they came from changes or goes; kept and discarded ones are remembered by id.
export const openSuggestions = (lines, decided = {}, who) => transcriptReview(lines, who).filter((s) => !decided[s.id]);

// ---- Read back aloud: only what may be shared with the tenant ----
// The activity's read-back already leaves out private parts the tenant has not agreed to share; staff-only words
// (risk scores, safeguarding, form codes) never go into speech either.
export const spokenLines = (lines = []) => lines.map((l) => String(l.short ?? l.text ?? "").trim()).filter((t) => t && !STAFF_ONLY.test(t));
