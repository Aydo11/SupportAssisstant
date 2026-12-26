// In the session: the rules for the screen used WITH the resident (liveview.js), shared by the page and the tests. Pure.
// Everything here is built only from what the worker tapped or typed during the session: nothing is made up.
import { TOPICS, topicOf } from "./guide.js";
import { MAX_NEXT, canWriteNote, dayWords, addDays, typedWords } from "./timeline.js";
import { strengthsQ, FELT, bareQuote } from "./voice.js";
import { worryLines } from "./aicore.js";
import { answered, cleanOthers, otherLine, OTHERS_HEAD } from "./sidebyside.js";
import { hasGap, withoutGaps } from "./phrases.js"; // words tapped with a gap still in them are not a fact yet

// The steps to follow: the Session guide's, or (no guide yet) from Get ready's focus, so the screen still works.
// The same sections as the guide's (together, expect, ifNo, tips, show), from Get ready and the topic's own text in guide.js.
export function liveSteps(prep = {}) {
  if (prep.guide?.steps?.length) return prep.guide.steps;
  const focus = String(prep.mainFocus ?? "").replace(/\s*\(\d{1,2}\)$/, "") || "today's focus" /* no risk score: the resident sees this screen */, t = TOPICS.find((x) => x.id === topicOf(focus));
  const act = t ? `${t.act[0].toUpperCase()}${t.act.slice(1)}.` : "Do one small step on it together.";
  return [
    { title: "Check in", say: `Ask: "How have things been since last time?" Then: "${strengthsQ(true)}"${prep.checkIns?.length ? ` Check in on: ${prep.checkIns.join(", ")}.` : ""}`, why: "Start with how they are before the main work.",
      together: ["Ask how things have been.", "Listen, and let them lead.", ...(prep.checkIns ?? []).slice(0, 2).map((c) => `Check in on ${c}.`)], expect: "About 5 minutes.",
      ifNo: "That's OK. Ask what would make today useful for them.", tips: ["Use Their words at the top to save what they say exactly."], show: `How have things been since last time? ${strengthsQ(true)}` },
    { title: focus, say: prep.plannedOutcome ? `Aim for today: ${prep.plannedOutcome}` : "", do: prep.whereNow ? `Where things are now: ${prep.whereNow}` : "", why: prep.whyThisFocus || "Today's focus from Get ready.",
      together: [act, "Let them do as much as they can.", "Write down any reference number."], expect: t?.expect[0] ?? "Things can take time. Small steps count.",
      ifNo: "That's OK. Agree when to try again, and write it as a next step.", tips: [t?.bring[0] && `Have ready: ${t.bring[0]}.`, t?.problems[0]].filter(Boolean),
      show: prep.plannedOutcome ? `Today we want to: ${prep.plannedOutcome}` : `Let's work on ${focus} together.` },
    { title: "Agree the next step", say: 'Ask: "What will you do next, and by when?"', do: "Agree what, who and by when.", why: "A next step with a date makes the support count.",
      together: ["Agree what will happen.", "Agree who does it.", "Agree by when."], expect: "About 5 minutes.", ifNo: "Agree to talk about it again next session.",
      tips: ["Write it so anyone could check it happened.", "Take a photo of any proof before you go."], show: "What will you do next, and by when?" },
  ];
}

// Their words stay exactly as typed or said. said: the box as the worker last typed or spoke it, before any AI change.
// now: the box when saved. If the AI changed it (tidied or translated), the original is the quote and the AI's version a note.
export function splitQuote(said = "", now = "") {
  const q = String(said).trim(), n = String(now).trim();
  return { quote: q, note: n && n !== q ? n : "" };
}

// The tasks on the session screen, one per screen, in this order: the guide's first step (checking in), last time's
// agreed steps and check-in questions from Get ready, the other Get ready questions, the guide's middle steps, the
// safeguarding check, and agreeing the next step last. Every guide step and every Get ready question is a task.
const opening = (q) => q?.forRisk === "Last time's next step" || /^Last time (you|we)\b|check-in|how (are|have) things/i.test(q?.text ?? "");
// Today's focus: the step just before agreeing the next step (the main piece of work), or the only one.
// A Write your own guide says which steps are today's focus: the last of them.
export const focusStep = (steps) => { const k = steps.findLastIndex((x) => x?.stage === "focus"); return k >= 0 ? k : steps.length >= 3 ? steps.length - 2 : 0; };
// ours: what we said we would do (sidebyside.js promises), one screen: told to them and answered, like their own steps.
export function liveTasks(steps = [], questions = [], ours = []) {
  const qs = questions.map((q, k) => ({ id: `q${k}`, kind: "ask", k, title: q?.text ?? String(q) }));
  const st = steps.map((x, i) => ({ id: `s${i}`, kind: "step", i, title: x.title, ...(x.stage && { stage: x.stage }), ...(i === focusStep(steps) && { required: true, focus: true }) }));
  let last = st.length > 1 ? st.pop() : null, head = st.length > 1 ? [st.shift()] : [];
  // No doubles: the "Agree what's next" card (added by every caller) is the next step, and a "Last time…" question is the check on last time's step.
  if (last && !last.focus && /next step/i.test(last.title)) last = null;
  if (last?.stage === "focus") { st.push(last); last = null; } // Write your own: a focus step stays with today's focus
  if (head[0] && !head[0].focus && /last time/i.test(head[0].title) && questions.some((q) => q?.forRisk === "Last time's next step" || /^Last time (you|we)\b/i.test(q?.text ?? ""))) head = [];
  const checkin = [...head, ...qs.filter((t) => opening(questions[t.k])), ...qs.filter((t) => !opening(questions[t.k]))];
  if (ours.length) checkin.splice(1, 0, { id: "ours", kind: "promise", title: "What we said we would do", list: ours.map((x) => ({ i: x.i, text: x.text })) }); // second: how they are comes first
  return [...checkin, ...st,
    { id: "sg", kind: "safe", title: "Safeguarding check", required: true }, ...(last ? [last] : [])];
}
// A task's outcome: { s: "done" | "not" | "no", why, at }, or null. A question with an answer (typed here or on Get ready)
// is done; so is the safeguarding check once a worry was raised. live: the draft's live part; draft: the session draft.
export function taskOut(t, live = {}, draft = {}) {
  // A concern raised wins over an earlier "No worries" tap: the record must never say both.
  if (t.kind === "safe" && live.caps?.some((c) => c.k === "worry")) return { s: "done", worry: true };
  const o = t.kind === "step" ? live.out?.[t.i] : live.more?.[t.id];
  if (o) return o;
  if (t.kind === "promise" && t.list.every((x) => answered(draft, x.i))) return { s: "done" };
  if (t.kind === "ask" && String(draft[t.id] ?? "").trim()) return { s: "done", answered: true };
  // The tap-first cards are done once their taps are in: a next step agreed; a face or how they seemed.
  if (t.kind === "agree" && (live.next ?? []).some((x) => String(x.text ?? "").trim())) return { s: "done" };
  if (t.kind === "felt" && (live.felt?.pick || String(live.felt?.words ?? "").trim())) return { s: "done" }; // only what they said or picked: how the worker thinks they seemed is not an answer
  return null;
}
// A next step typed on Agree what's next but not yet added (Add this step): kept when the worker taps Done, Next or Finish
// instead, so typed words are never lost. live: { agree, next }. Returns true when one was added.
export function keepTypedStep(live) {
  const a = live.agree ?? {}, text = String(a.text ?? "").trim();
  if (!text || hasGap(text) || (live.next ??= []).length >= MAX_NEXT) return false;
  const owner = String(a.owner ?? "").trim();
  live.next.push({ text, who: a.who === "Our service" && owner ? `${owner} (our service)` : a.who ?? "", due: a.due ?? "", idea: a.idea || "", ...(a.size && { size: a.size }), ...(a.barrier && { barrier: a.barrier }), ...(a.of && { of: a.of }) });
  live.agree = {};
  return true;
}
export const undone = (tasks, live, draft) => tasks.filter((t) => !taskOut(t, live, draft));
// Safeguarding and today's focus can't be left blank: Done, They said no, or Not today WITH a reason.
// Today's focus Done needs one short line of what happened, in the worker's words (focusLine): a few words is enough.
export const outcomeOk = (t, s, why = "") => !((t.required && s === "not") || (t.focus && s === "done")) || !!String(why).trim();
export const FOCUS_ASK = "What happened? e.g. Rang the drop-in, booked Thursday 11am";
export const focusLine = (steps, out) => String(out?.[focusStep(steps)]?.s === "done" ? out[focusStep(steps)].what ?? "" : "").trim();
// Questions marked Not today or refused, for liveSuggest and writeUpFill.
export const asksLeft = (tasks, live) => tasks.filter((t) => t.kind === "ask" && ["not", "no"].includes(live.more?.[t.id]?.s)).map((t) => ({ title: t.title, ...live.more[t.id] }));

export const OUTCOME = { done: "Done", not: "Not today", no: "They said no" };
// A guide step's result: one of six, each a tap that means only what it says. s keeps the three older states the rest of the
// app reads (done, not today, said no); how is the result itself. Older taps with no how read as plain "done".
export const STEP_RESULTS = { together: ["done", "Done together"], alone: ["done", "Did it alone"], tried: ["not", "Tried"], blocked: ["not", "Something stopped us"], declined: ["no", "Said no"], skipped: ["not", "Not discussed"] };
export const resultLabel = (o) => STEP_RESULTS[o?.how]?.[1] ?? OUTCOME[o?.s] ?? "";
// Each marked step as one literal line for the note writer: "Sort the letters: did it alone (found one deadline)".
// Nothing is added: "alone" is never said for "together", and a tap never becomes a feeling or a change in ability.
export function stepResults(steps = [], out = {}, first = "They") {
  const say = { together: `done together with ${first}`, alone: `${first} did it alone`, tried: "tried, not finished", blocked: "blocked", declined: `${first} declined`, skipped: "not discussed" };
  return Object.entries(out ?? {}).filter(([, o]) => o?.s).sort((a, b) => +a[0] - +b[0])
    .map(([i, o]) => `${steps[i]?.title ?? `Step ${+i + 1}`}: ${say[o.how] ?? { done: "done", not: "not done today", no: `${first} said no` }[o.s]}${o.what || o.why ? ` (${String(o.what || o.why).trim()})` : ""}`);
}
// What the worker typed or said on each part of a step ("What happened?", liveview.js): one line a step, in their own words, in order.
export const stepWords = (steps = [], live = {}) => Object.entries(live.did ?? {}).sort((a, b) => +a[0] - +b[0])
  .map(([i, parts]) => [steps[i]?.title, Object.entries(parts ?? {}).sort((a, b) => +a[0] - +b[0]).map(([, x]) => withoutGaps(x).replace(/\s+/g, " ")).filter(Boolean).map((x) => (/[.!?"”]$/.test(x) ? x : `${x}.`)).join(" ")])
  .filter(([title, text]) => title && text).map(([title, text]) => `${title}: ${text}`);
// out: { [step index]: { s: "done" | "not" | "no", why, at } }
const idx = (out, s) => Object.entries(out ?? {}).filter(([, o]) => o?.s === s).map(([i]) => +i).sort((a, b) => a - b);

// Only some of the steps, as the same literal lines.
const resultsOf = (steps, out, keep, first) => stepResults(steps, Object.fromEntries(Object.entries(out ?? {}).filter(([, o]) => keep(o ?? {}))), first);

// "What you did together": only lines the worker typed for a step marked Done. A bare tap on Done writes nothing: the
// step's scripted "done" sentence is never put in, as it may not be what happened. Today's focus line goes to How it went
// instead (writeUpFill), so it is not said twice. Steps not done go in notDoneLine.
export const liveStarter = (steps, out) => idx(out, "done").filter((i) => i !== focusStep(steps))
  .map((i) => String(out[i]?.what ?? "").trim()).filter(Boolean).map((t) => `- ${t}`).join("\n");

// Steps marked Not today or They said no, as one short line the note writer can use under what got in the way or what's next:
// "Not done today: X (reason), Y; Sam said no to: Z (reason)". Never in What we did.
export function notDoneLine(steps, out, first = "They") {
  const name = (i) => `${steps[i]?.title ?? `Step ${i + 1}`}${out[i].why ? ` (${out[i].why})` : ""}`, not = idx(out, "not").map(name), no = idx(out, "no").map(name);
  return [not.length && `Not done today: ${not.join(", ")}`, no.length && `${first} said no to: ${no.join(", ")}`].filter(Boolean).join("; ");
}

// Not today and refused steps become next steps the worker can accept (today's focus first). Get ready's questions never
// become "Ask again" steps; ones not asked or refused are offered as barriers only. asks: asksLeft().
export function liveSuggest(steps, out, { first = "They", me = "", asks = [] } = {}) {
  const name = (i) => steps[i]?.title ?? `Step ${i + 1}`, who = me ? `${first} and ${me}` : first;
  return {
    barriers: asks.map((a) => (a.s === "no" ? `${first} didn't want to answer: ${a.title}` : `Not asked today: ${a.title}`)),
    next: [...idx(out, "not"), ...idx(out, "no")].sort((a, b) => (b === focusStep(steps)) - (a === focusStep(steps)) || a - b).map((i) => ({ text: `${out[i].s === "no" ? "Ask again about" : "Try again"}: ${name(i)}`, who, due: "" })),
  };
}

// Asked before signing (server.js puts these with the suggested next steps; the worker adds or turns down each one):
// "unfinished": something started today that did not get finished, and no next step picks it up. 2 at most.
// "check": a worry or new medicine today, and nobody from the team is due to be in touch within 3 days.
// Made in code from what was tapped and typed, so it works with no AI. was: the last draft's list, so one already answered is never asked again.
const UNFINISHED = /^(.*?): (?:tried, not finished|blocked|not done today)(?: \(.*\))?$/s;
const PLAIN = /^(?:about|again|together|their|there|today|first|where|which|would|could|should|after|before|finish|write|check)$/;
const NEW_MEDS = /\b(?:new|start(?:ed|s|ing)?|put (?:me|him|her|them)? ?on|prescribed|changed|increased|upped|gave (?:me|him|her|them))\b[^.!?\n]{0,30}\b(?:tablets?|medication|medicines?|meds|pills?|antidepressants?|dose|injections?)\b/i;
export function carryAsks(i = {}, { first = "They", worker = "", nextSession = "", steps = [], was = [] } = {}) {
  const me = String(worker).split(" ")[0].toLowerCase(), words = (t) => (String(t).toLowerCase().match(/[a-z]{5,}/g) ?? []).filter((w) => !PLAIN.test(w));
  const planned = new Set(steps.flatMap((x) => words(x.text))), out = [];
  for (const l of i.stepResults ?? []) {
    const title = String(l).match(UNFINISHED)?.[1]?.replace(/^one small step:\s*/i, "").trim().replace(/^./, (c) => c.toUpperCase());
    if (title && !words(title).some((w) => planned.has(w)) && !steps.some((x) => String(x.text ?? "").toLowerCase().includes(title.toLowerCase()))) out.push({ prompt: "unfinished", basis: title, text: `Try again: ${title}`, who: worker ? `${first} and ${worker}` : first, due: nextSession });
  }
  const typed = [...typedWords(i), ...cleanOthers(i.others).map((o) => o.words)], worry = i.safeguarding === "concern" ? String(i.safeguardingNote ?? "").trim() || "a concern was raised today" : worryLines(typed)[0], meds = typed.join("\n").split(/(?<=[.!?])\s+|\n+/).find((x) => NEW_MEDS.test(x));
  const soon = i.date && steps.some((x) => x.due && x.due <= addDays(i.date, 3) && me && String(x.who ?? "").toLowerCase().includes(me));
  const asks = out.slice(0, 2);
  if (i.date && (worry || meds) && !soon) asks.push({ prompt: "check", basis: worry || meds, why: worry && meds ? "A worry and new medicine today" : worry ? "There was a worry today" : "New medicine today", text: `Ring or visit ${first} to see how they are${meds ? ", and ask how the new medicine is going" : ""}`, who: worker, due: addDays(i.date, 2) });
  return asks.map((x) => was.find((w) => w.status !== "suggested" && w.prompt === x.prompt && w.basis === x.basis) ?? { ...x, dateSuggested: true, status: "suggested" });
}

// Next-step ideas on the write-up: ones made from what was typed today first, then at most one "Try again" for an undone
// guide step; 3 at most, none already written. With 2 or more steps written they fold behind "More ideas (N)".
export function pickIdeas(typed = [], live = [], used = [], have = 0) {
  const u = used.map((t) => String(t).trim().toLowerCase()).filter(Boolean), fresh = (x) => !u.includes(String(x.text).toLowerCase());
  const again = live.filter((x) => fresh(x) && !/^Ask again: /.test(x.text)).slice(0, 1); // "Ask again:" came from Get ready's questions in older drafts
  return { list: [...typed.filter(fresh), ...again].slice(0, 3), fold: have >= 2 };
}

// Their words, exactly as typed or said. One quote as it is; several each in quote marks.
export const quotesText = (caps = []) => { const q = caps.filter((c) => c.k === "quote" && c.text).map((c) => c.text); return q.length > 1 ? q.map((t) => `“${t}”`).join(" ") : q[0] ?? ""; };

// Where the visit was: one place, or a second when it moved ("Casey's room, then the GP surgery"), never a list.
export const placeText = (where = "", also = "", first = "the resident") => [where, also].map((x) => String(x).trim()).filter(Boolean)
  .map((x) => (x === "Resident's room" ? `${first}'s room` : x)).join(", then ");

export const minutes = (from, to) => Math.max(1, Math.round((Date.parse(to) - Date.parse(from)) / 6e4));

// What "Write it up now" puts in the write-up's draft (session(), by the boxes' ids). A box already typed in keeps its words:
// "What you did" only gets the lines it does not have yet. live: { out, caps, start, end }.
// risk: the risk today's focus is on (Get ready's choice), ticked under "Worked on" unless the worker already ticked some.
// asks: asksLeft(). Not today and refused become the write-up's next steps (if none are written yet), so once signed they
// show on next time's Get ready as agreed last time (openItems in timeline.js), like any next step.
const noNextLine = (live, first) => { const o = live.more?.agree; return (live.next ?? []).some((x) => String(x.text ?? "").trim()) || !["not", "no"].includes(o?.s) ? "" : `${o.s === "no" ? `${first} didn't want to agree a next step` : "No next step agreed today"}${o.why ? ` (${o.why})` : ""}`; };
// Back to the visit and Finish again: a box still holding exactly what was filled last time (autoFill) is the app's, so it is filled afresh from
// what the visit says now. A box the worker has changed is theirs. Boxes that belong together (a next step, who and when) go together.
const FILLED = [["sum"], ["rdid"], ["outcome"], ["words", "wtrans"], ["well"], ["felt"], ["feltw"], ["presented"], [0, 1, 2].flatMap((i) => ["n", "w", "d", "i", "z"].map((k) => k + i)), ["matters"], ["helped"]];
const boxText = (x) => (Array.isArray(x) ? JSON.stringify(x) : String(x ?? "").trim());
// "He sent the text himself", "Danny rang the GP": about them, so not something they said. "She rang me" could be theirs.
export const aboutThem = (t, first = "") => new RegExp(`^(?:he|she${first ? `|${first.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}` : ""})\\b(?!['’]s\\s+(?:mum|dad))`, "i").test(String(t ?? "").trim()) && !/\b(?:I|I['’]\w+|me|my|mine|we|us|our)\b/i.test(t);
export function writeUpFill(was, opts) {
  const auto = was.autoFill ?? {}, draft = { ...was }, cleared = [];
  for (const keys of FILLED) if (keys.some((k) => boxText(auto[k])) && keys.every((k) => boxText(was[k]) === boxText(auto[k]))) for (const k of keys) { if (k in was) cleared.push(k); delete draft[k]; }
  const patch = fillFrom(draft, opts);
  for (const k of cleared) if (!(k in patch)) patch[k] = Array.isArray(was[k]) ? [] : "";
  patch.autoFill = Object.fromEntries(FILLED.flat().filter((k) => boxText(patch[k]) && boxText(patch[k]) !== "[]").map((k) => [k, patch[k]]));
  for (const keys of FILLED) if (!keys.some((k) => k in patch)) for (const k of keys) if (boxText(auto[k])) patch.autoFill[k] = auto[k]; // not touched this time: still remembered
  return patch;
}
function fillFrom(draft, { steps, live, first, me, mode = "In Person", risk = "", asks = [] }) {
  const patch = {}, has = (k) => String(draft[k] ?? "").trim();
  const starter = liveStarter(steps, live.out);
  if (starter) patch.sum = [has("sum"), ...starter.split("\n").filter((l) => !has("sum").includes(l))].filter(Boolean).join("\n");
  else if (!has("sum")) { // no words typed: the taps that say who did it, as they are. A plain Done says too little, so it still writes nothing
    const said = resultsOf(steps, live.out, (o) => ["together", "alone"].includes(o.how), first);
    if (said.length) patch.sum = said.map((l) => `- ${l}`).join("\n");
  }
  const own = stepWords(steps, live).map((l) => `- ${l}`).filter((l) => !has("sum").includes(l));
  if (own.length) patch.sum = [patch.sum ?? has("sum"), ...own].filter(Boolean).join("\n");
  const alone = Object.entries(live.out ?? {}).filter(([, o]) => o?.how === "alone").map(([i]) => steps[i]?.title).filter(Boolean);
  if (alone.length && !has("rdid")) patch.rdid = `${first} did on their own: ${alone.join("; ")}`;
  patch.notDone = notDoneLine(steps, live.out, first);
  patch.stepResults = stepResults(steps, live.out, first);
  const what = focusLine(steps, live.out); // what happened on today's focus, the worker's own words, into What came out of it
  if (what && !has("outcome").includes(what)) patch.outcome = [has("outcome"), what].filter(Boolean).join("\n");
  const f = live.out?.[focusStep(steps)]; // not done: that is what came of it, from the tap and the reason. Never left as a blank in a signed note
  if (!what && !has("outcome") && f?.s && f.s !== "done") patch.outcome = `Today's focus was not finished: ${resultLabel(f).toLowerCase()}${String(f.why ?? "").trim() ? `. ${f.why.trim()}` : ""}`;
  const q = quotesText(live.caps);
  if (q && !has("words")) { patch.words = q; const tr = live.caps.filter((c) => c.k === "quote" && c.tr).map((c) => c.tr).join(" "); if (tr) patch.wtrans = tr; }
  // No quote taken down: their exact words already given in an answer, about today, or about what's going well. Never asked for again.
  else if (!q && !has("words")) { const said = [0, 1, 2, 3, 4, 5].map((i) => has(`q${i}`).match(/["“]([^"“”]{3,})["”]/)?.[1]).find(Boolean) ?? ([live.felt?.words, live.well].map((x) => String(x ?? "").trim()).find((x) => x && !aboutThem(x, first)) ?? ""); if (said) patch.words = said; }
  const well = String(live.well ?? "").trim(); // what's going well, word for word. Written about them ("He sent the text himself"): the worker's words, never shown as a quote
  if (well && aboutThem(well, first)) { const l = `- Going well: ${well}`; if (!(patch.sum ?? has("sum")).includes(l)) patch.sum = [patch.sum ?? has("sum"), l].filter(Boolean).join("\n"); }
  else if (well && !has("well")) patch.well = well;
  if (live.felt?.pick && !has("felt")) patch.felt = live.felt.pick; // how they felt it went: their view, beside How they seemed
  if (String(live.felt?.words ?? "").trim() && !has("feltw")) patch.feltw = live.felt.words.trim();
  // Start to Finish is only the visit length when it is 2 hours or less; longer (the screen left open), the length is the
  // time-on minutes and the write-up asks the worker to confirm it (longVisit). The 1.5-hour timer is separate.
  if (live.start && live.end) {
    const span = minutes(live.start, live.end), timeOn = [0, 1, 2].reduce((t, k) => t + (+draft[`tm${k}`] || 0), 0);
    patch.start = new Date(live.start).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }); // the real time, not rounded
    if (span <= 120) patch.len = String(span);
    else { patch.longVisit = span; if (!draft.lenOk) patch.len = timeOn ? String(timeOn) : ""; }
  }
  patch.how = mode;
  if (risk && !draft.risk?.length) patch.risk = [risk];
  patch.liveSuggest = liveSuggest(steps, live.out, { first, me, asks });
  const noNext = noNextLine(live, first); // they said no to a next step: say so, and never fill one in for them
  if (noNext) patch.liveSuggest.barriers.push(noNext);
  // Agreed on the session screen (taps or typing): the same boxes typing fills, with who, when and whose idea.
  // A box still holding the app's own suggestion (nSuggested) is not the worker's: a step agreed later replaces it.
  for (const k of ["matters", "helped"]) if (String(live.agreed?.[k] ?? "").trim() && !has(k)) patch[k] = live.agreed[k].trim(); // their words
  const got = (live.next ?? []).filter((x) => x.barrier || x.of); // what got in the way, and the step it stopped: kept with the step it became
  if (got.length) patch.stopped = { ...(draft.stopped ?? {}), ...Object.fromEntries(got.map((x) => [x.text.trim(), { why: x.barrier ?? "", of: x.of ?? "" }])) };
  const agreed = (live.next ?? []).filter((x) => String(x.text ?? "").trim()).slice(0, MAX_NEXT), rows = [...Array(MAX_NEXT).keys()];
  const typed = rows.some((i) => has(`n${i}`) && !(draft.nSuggested ?? []).includes(has(`n${i}`)));
  if (agreed.length && !typed) {
    rows.forEach((i) => { const x = agreed[i]; Object.assign(patch, { [`n${i}`]: x?.text.trim() ?? "", [`w${i}`]: x?.who ?? "", [`d${i}`]: x?.due ?? "", [`i${i}`]: x?.idea ?? "", [`z${i}`]: x?.size ?? "" }); });
    patch.nSuggested = [];
  }
  if ((live.seemed ?? []).length && !(draft.presented ?? []).length) patch.presented = [...live.seemed]; // how they seemed: the same ticks as the write-up
  if (!agreed.length && !noNext && !rows.some((i) => has(`n${i}`))) {
    const sug = patch.liveSuggest.next.slice(0, 3);
    sug.forEach((x, i) => { patch[`n${i}`] = x.text; patch[`w${i}`] = x.who; });
    if (sug.length) patch.nSuggested = sug.map((x) => String(x.text ?? "").trim());
  }
  if (live.caps?.some((c) => c.k === "worry")) { patch.sg = "concern"; if (!has("sgnote")) patch.sgnote = live.caps.filter((c) => c.k === "worry").map((c) => c.text).join(" "); }
  return patch;
}

// The last 3 sessions' next steps (signed notes) were all the worker's to do ("Me") or the worker's idea: Agree what's next
// gives a gentle nudge to let them take one. Never a block. me: the worker's name, as the "Me" chip writes it.
export function workerLed(notes = []) {
  const low = (x) => String(x ?? "").trim().toLowerCase();
  const last = [...notes].filter((n) => n.nextSteps?.length).sort((a, b) => String(a.date).localeCompare(String(b.date))).slice(-3);
  return last.length === 3 && last.every((n) => n.nextSteps.every((x) => x.idea === "mine" || (low(x.who) && [low(n.worker), "me"].includes(low(x.who)))));
}

// The 48-hour rule holds here too: an open session past it goes to a LATE ENTRY, never back to this screen.
export const canGoLive = (session, now = Date.now()) => !session || canWriteNote(session.startedAt, now);

// The worker's recap, drafted at Finish from what they tapped and typed on the session screen: times, step results, answers,
// their words, notes, photos, safeguarding, how they seemed and what was agreed. Every line is a tap, a typed box or (only
// when the organisation's live transcript is on and was started) a line heard, so nothing is made up. A quote is only ever
// something typed as their words, or a transcript line. It goes into "Tell me about the visit" for the worker to check;
// the AI reads it only when they tap Write my note. "Face to face": the session screen is used with the resident (In person,
// as writeUpFill says), so the short-form hint for a phone call does not fire on "rang". MAX: what /api/tell reads (server.js).
export const RECAP_MAX = 6000;
// The heading the transcript lines sit under. server.js cuts the recap here before writing the note: the transcript reaches the
// AI only through Write my note (/api/tell), and only when the organisation's switch is on.
export const TRANSCRIPT_HEAD = "From the live transcript (check who said what):";
export function liveRecap({ steps = [], tasks = [], live = {}, draft = {}, first = "They", me = "", transcript = false } = {}) {
  const t = (x) => String(x ?? "").trim(), q = (x) => `“${bareQuote(x)}”`, caps = (k) => (live.caps ?? []).filter((c) => c.k === k && t(c.text));
  const hm = (iso) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const out = [];
  const where = placeText(draft.loc, draft.loc2, first);
  if (where) out.push(`Where: ${where}.`);
  if (live.start && live.end) out.push(`How long: ${minutes(live.start, live.end)} minute${minutes(live.start, live.end) === 1 ? "" : "s"}, ${hm(live.start)} to ${hm(live.end)}, face to face.`);
  const did = resultsOf(steps, live.out, (o) => o.s === "done", first), undoneToday = resultsOf(steps, live.out, (o) => o.s !== "done", first);
  if (did.length) out.push(`What we did: ${did.join("; ")}.`);
  for (const l of stepWords(steps, live)) out.push(`What happened, ${l}`);
  if (undoneToday.length) out.push(`Not finished today: ${undoneToday.join("; ")}.`); // never under What we did
  if (t(draft.rdid) && !t(draft.rdid).startsWith(`${first} did on their own:`)) out.push(`What ${first} did themselves: ${t(draft.rdid).replace(/[.!?]+$/, "")}.`);
  for (const p of tasks.filter((x) => x.kind === "promise").flatMap((x) => x.list)) { const s = draft[`fu-s${p.i}`], why = t(draft[`fu-r${p.i}`]); if (answered(draft, p.i)) out.push(`We said we would: ${t(p.text).replace(/[.!?]+$/, "")}. ${s === "done" ? `Done${t(draft[`fu-c${p.i}`]) ? `: ${t(draft[`fu-c${p.i}`]).replace(/[.!?]+$/, "")}` : ""}.` : s === "dropped" ? `Not needed now: ${why}.` : `Not done yet: ${why}. New date ${dayWords(draft[`fu-d${p.i}`])}.`}`); }
  for (const k of tasks.filter((x) => x.kind === "ask")) if (t(draft[k.id])) out.push(`Asked: ${k.title} Answer: ${t(draft[k.id])}`);
  for (const a of asksLeft(tasks, live)) out.push(a.s === "no" ? `${first} didn't want to answer: ${a.title}` : `Not asked today: ${a.title}`);
  if (t(live.agreed?.matters)) out.push(`What matters to ${first}, in their words: ${q(live.agreed.matters)}`);
  if (t(live.agreed?.helped)) out.push(`What would tell ${first} it helped: ${q(live.agreed.helped)}`);
  for (const o of cleanOthers(draft.others)) out.push(`${OTHERS_HEAD}: ${otherLine(o)}`);
  if (caps("quote").length) out.push(`${first} said: ${caps("quote").map((c) => `${q(c.text)}${t(c.tr) ? ` (Translation: ${t(c.tr)})` : ""}`).join(" ")}`);
  if (t(live.well)) out.push(`Going well, in ${first}'s words: ${q(live.well)}`);
  if (live.felt?.pick) out.push(`How ${first} felt it went: ${FELT[live.felt.pick] ?? live.felt.pick}${t(live.felt.words) ? `, ${q(live.felt.words)}` : ""}.`);
  if ((live.seemed ?? []).length) out.push(`${first} seemed: ${live.seemed.join(", ").toLowerCase()}.`);
  if (t(draft.home)) out.push(`Their room: ${t(draft.home).toLowerCase()}.`);
  for (const c of caps("note")) out.push(`Note: ${t(c.text)}`);
  for (const c of caps("photo")) out.push(`Photo proof: ${t(c.text)}.`);
  const worry = caps("worry"), safe = tasks.find((x) => x.kind === "safe"), so = safe && live.more?.[safe.id];
  // The words stay in the Safeguarding box (writeUpFill): the resident may still be there when this is on the screen.
  if (worry.length) out.push("Safeguarding: a concern was raised today. The details are in the Safeguarding box.");
  // "No worries" tapped, but what was said reads like one: the recap never says there were none.
  else if (so?.s === "done") out.push(worryLines(out).length ? "Safeguarding: something said today may be a worry. Say who you told, and when." : "Safeguarding: no worries today.");
  else if (so) out.push(`Safeguarding check: not done today${t(so.why) ? ` (${t(so.why).replace(/[.!?]+$/, "")})` : ""}.`);
  for (const x of (live.next ?? []).filter((y) => t(y.text))) out.push(`Next step: ${t(x.text).replace(/[.!?]+(?=\s)/g, ";").replace(/[.!?]+$/, "")} (${[t(x.who) && `${t(x.who)} will do it`, x.due ? `by ${dayWords(x.due)}` : "no date agreed yet"].filter(Boolean).join(x.due ? " " : ", ")}).`); // one sentence: never read as two steps
  if (noNextLine(live, first)) out.push(`${noNextLine(live, first)}.`);
  const lines = transcript && live.voice?.liveOn ? (live.voice.lines ?? []).filter((l) => t(l.text)) : [];
  if (lines.length) {
    const who = (l) => (l.who === "tenant" ? first : l.who === "worker" ? me || "Worker" : "Speaker not set");
    let text = out.join("\n"), head = `\n${TRANSCRIPT_HEAD}`, cut = "\n(More of the transcript is on the session screen.)";
    text += head;
    for (const [i, l] of lines.entries()) {
      const add = `\n${who(l)}: ${q(l.text)}`;
      if (text.length + add.length + (i < lines.length - 1 ? cut.length : 0) > RECAP_MAX) { text += cut; break; }
      text += add;
    }
    return text;
  }
  return out.join("\n").slice(0, RECAP_MAX);
}

// The worker's own quick notes ("Note" on the session screen) that the note does not say yet. Shown before writing and before
// signing, so a line is left out only by choice. Said = every word of it (3 letters or more, so "not" counts) is in one sentence.
export function notesLeft(caps = [], text = "") {
  const words = (x) => String(x).toLowerCase().match(/[a-z0-9']{3,}/g) ?? [], said = String(text).split(/[.!?;\n]+/).map((x) => new Set(words(x)));
  return caps.filter((c) => c.k === "note" && String(c.text ?? "").trim()).map((c) => c.text.trim()).filter((n) => !words(n).length || !said.some((x) => words(n).every((w) => x.has(w))));
}
