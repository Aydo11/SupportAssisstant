// The muse: a quiet thinking partner inside the assistant. A small "Ideas" strip (at most 3 sparks) on Get ready, the live
// session, the write-up and a resident's profile, and "Spark me" for 3 fresh ideas on demand. Each spark says what it is
// based on ("because…"), and nothing happens until the worker taps Use: then it goes into the right box the same way the
// AI box button writes (assistant.js pageBox.write), or onto their to-do list. Pure functions: the browser, the server
// (cleanSparks) and muse.test.js all use them.
import { cleanText } from "./guide.js";

export const MUSE_MAX = 3; // never more than 3 sparks showing
export const MUSE_PAUSE_MS = 4000; // a call only after about 4 s with no typing, never on every key
export const MUSE_PAGES = ["prep", "live", "session", "residents"];
export const KINDS = { angle: "Angle to try", question: "Question to ask", activity: "Activity that fits", deeper: "Go deeper", add: "You could add", link: "Link to a goal", step: "Small next step", idea: "Fresh idea" };

// The worker's setting, per person on this device: "on", "ask" (only when I ask) or "off". Default: on for a laptop, ask on a phone.
export const museKey = (username = "") => `muse:${username}`;
export const museMode = (saved, phone = false) => (["on", "ask", "off"].includes(saved) ? saved : phone ? "ask" : "on");
export const MODES = [["on", "Ideas on"], ["ask", "Only when I ask"], ["off", "Off"]];

// Never over the safeguarding prompt or the signing step: Check and sign, the write-up's safeguarding or sign part (or its
// worry box open), and the live session's safeguarding card or a red advice card. (The write-up's "check" part is About the visit: fine.)
export const museBlocked = ({ page = "", step = "", kind = "", sgOpen = false, red = false } = {}) =>
  page === "check" || ["safe", "sign"].includes(step) || kind === "safe" || !!sgOpen || !!red;
// Sparks by themselves (page open or a pause)? Only with Ideas on, on a key page, never when blocked. The live session gets
// its sparks from the advice call it already makes, so it never asks on its own.
export const museAuto = ({ mode, page, resident = true, blocked = false }) => mode === "on" && MUSE_PAGES.includes(page) && page !== "live" && (page !== "residents" || !!resident) && !blocked;
// Spark me: any page with a resident or a key page, unless Ideas are off or the screen is blocked.
export const museOnDemand = ({ mode, blocked = false }) => mode !== "off" && !blocked;

// What shows: kinds the worker said "Not now" to are hidden for this session; never more than MUSE_MAX.
export const showSparks = (list = [], hidden = []) => (Array.isArray(list) ? list : []).filter((s) => !hidden.includes(s.kind)).slice(0, MUSE_MAX);

// Typing: a call waits for a pause. typed() on every key restarts the wait; fn runs once, MUSE_PAUSE_MS after the last key.
export function pauser(fn, ms = MUSE_PAUSE_MS, t = globalThis) {
  let id = 0;
  return { typed: () => { t.clearTimeout(id); id = t.setTimeout(fn, ms); }, cancel: () => t.clearTimeout(id) };
}

// ---------- Server side: the AI's reply, trusted for nothing ----------
const line = (x, n) => String(x ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const words = (t) => new Set(String(t ?? "").toLowerCase().match(/[a-z][a-z']{3,}/g) ?? []);
const STOP = new Set(["about", "their", "they", "them", "this", "that", "with", "what", "when", "your", "from", "have", "last", "time", "next", "session", "because", "said", "says", "would", "could", "like", "more", "some", "into", "were", "been", "will", "there", "here", "goal", "plan", "note"]);
// out: { sparks: [{ kind, text, because, box, insert }] }. source: every word the AI was given (the record and the screen).
// boxes: the box ids offered. services: the Services directory. Each spark must have a "because" that shares a real word with
// the source (so it is based on the record or the screen), no number, link or email (cleanText), and no service name that is
// not in the directory. Box ids not offered are dropped. At most MUSE_MAX.
// The fact labels sent to the AI (LIKES:, LAST NOTE: ...) are never shown to the worker: plain words instead.
const LABELS = { "LAST NOTE": "the last note", "NOTE BEFORE": "an earlier note", "ON SCREEN": "this screen", LIKES: "their file", PLAN: "the support plan", RISKS: "the risk assessment", AGREED: "what was agreed" };
export const plainLabels = (t) => String(t ?? "").replace(/\b(?:[Tt]he|[Yy]our) (likes|plan|risks?|last note|agreed) (?:line|field|section)\b/gi, (_, k) => ({ likes: "their file", plan: "the support plan", risk: "the risk assessment", risks: "the risk assessment", "last note": "the last note", agreed: "what was agreed" })[k.toLowerCase()]).replace(/\b(?:[Tt]he |[Yy]our )?(LAST NOTE|NOTE BEFORE|ON SCREEN|LIKES|PLAN|RISKS|AGREED)\b:?/g, (_, k) => LABELS[k]);
export function cleanSparks(out, { source = "", boxes = [], services = [] } = {}) {
  const src = words(source), names = services.map((s) => String(s.name ?? "").toLowerCase()).filter(Boolean), dir = services.map((s) => ({ phone: s.phone ?? "", website: s.website ?? "" }));
  const bad = (s) => cleanText(s, dir, 1000).dropped > 0 || /\b([Rr]ing|[Cc]all|[Pp]hone|[Cc]ontact|[Rr]efer(?:ral)? to)\s+[A-Z]/.test(s) && !names.some((n) => s.toLowerCase().includes(n));
  const grounded = (because) => [...words(because)].some((w) => !STOP.has(w) && src.has(w)); // shortcut: a shared word, not proof; a person still checks every spark
  const seen = new Set();
  return (Array.isArray(out?.sparks) ? out.sparks : []).map((s) => ({
    kind: KINDS[s?.kind] ? s.kind : "idea", text: line(s?.text, 160), because: line(plainLabels(String(s?.because ?? "").replace(/^because\s*/i, "").replace(/^(The|Their|Your|This|It|In|On)\b/, (w) => w.toLowerCase())), 140),
    box: boxes.includes(s?.box) ? s.box : "", insert: line(s?.insert, 140),
  })).filter((s) => s.text && s.because && !bad(s.text) && !bad(s.because) && !bad(s.insert) && grounded(s.because) && !seen.has(s.text.toLowerCase()) && seen.add(s.text.toLowerCase())).slice(0, MUSE_MAX);
}
// Think it through: 1 or 2 short coaching questions back, never an answer.
export const cleanCoach = (out) => (Array.isArray(out?.questions) ? out.questions : []).map((q) => line(q, 160)).filter((q) => q && !cleanText(q, [], 1000).dropped).slice(0, 2);

// ---------- Use ----------
// What goes in the box: the spark's insert (a question, or a starter the worker finishes in their own words) after what is there.
export const withInsert = (had, insert) => { insert = String(insert).replace(/:$/, ": "); return String(had ?? "").trim() ? `${String(had).replace(/\s+$/, "")}\n${insert}` : insert; };
// Kinds that are something to say or try in the room: with no box they are pinned in the strip as a reminder, not saved anywhere.
const SAY = ["angle", "question", "activity", "deeper"];
// box: the page's box with that id, if it can be written in. write(box, text): assistant.js pageBox.write (the AI box button's way).
// addTodo(text): the worker's to-do list. pin(spark): keep it in the strip. Returns where it went.
export function useSpark(spark, { box = null, write, addTodo, pin = () => {} }) {
  if (box) { write(box, withInsert(box.value, spark.insert || spark.text)); return "box"; }
  if (SAY.includes(spark.kind)) { pin(spark); return "pin"; }
  addTodo(spark.text);
  return "todo";
}

// ---------- The strip ----------
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
// One spark: what it is, the idea, the "because…" line, and Use / More like this / Not now.
export const sparkHtml = (s, i) => `<li class="muse-spark"><span class="muse-kind">${esc(KINDS[s.kind] ?? KINDS.idea)}</span>
  <span class="muse-text">${esc(s.text)}</span><span class="muse-why">Because ${esc(s.because)}</span>
  <span class="muse-acts"><button type="button" class="btn sm" data-muse-use="${i}" aria-label="Use: ${esc(s.text)}">Use</button><button type="button" class="btn ghost sm" data-muse-more="${i}">More like this</button><button type="button" class="asst-tx" data-muse-not="${i}" aria-label="Not now: hide ${esc((KINDS[s.kind] ?? KINDS.idea).toLowerCase())} ideas">Not now</button></span></li>`;
// state: { mode, sparks, loading, note, pinned }. Off: nothing at all. pinned: ideas the worker chose to keep in mind.
export function stripHtml({ mode = "on", sparks = [], loading = false, note = "", pinned = [] } = {}) {
  if (mode === "off") return "";
  return `<div class="muse-head"><b class="muse-h">Ideas</b>
    <button type="button" class="btn ghost sm muse-go" data-muse-go aria-label="Spark me: three fresh ideas for this screen">Spark me</button>
    <label class="sr" for="muse-mode">Ideas setting</label><select id="muse-mode" class="muse-mode">${MODES.map(([k, l]) => `<option value="${k}"${k === mode ? " selected" : ""}>${l}</option>`).join("")}</select></div>
    ${pinned.length ? `<ul class="muse-pins" aria-label="Ideas you picked">${pinned.map((p, i) => `<li><span>${esc(p)}</span><button type="button" class="asst-tx" data-muse-unpin="${i}" aria-label="Done with: ${esc(p)}">✕</button></li>`).join("")}</ul>` : ""}
    ${loading ? `<p class="muted muse-wait" aria-busy="true">Thinking of ideas…</p>` : ""}
    ${sparks.length ? `<ul class="muse-list">${sparks.map(sparkHtml).join("")}</ul>${sparks.length > 1 ? `<div class="muse-nav"><button type="button" class="btn ghost sm" data-muse-step="-1" aria-label="Previous idea">‹</button><span class="muse-pos" aria-live="polite">1 of ${sparks.length}</span><button type="button" class="btn ghost sm" data-muse-step="1" aria-label="Next idea">›</button></div>` : ""}<div class="muted muse-note">Ideas only, from the record and this screen. Check them. You decide.</div>` : ""}
    ${note ? `<p class="muted muse-msg" role="status">${esc(note)}</p>` : ""}`;
}
