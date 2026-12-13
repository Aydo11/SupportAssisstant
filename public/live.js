// In the session: the rules for the screen used WITH the resident (liveview.js), shared by the page and the tests. Pure.
// Everything here is built only from what the worker tapped or typed during the session: nothing is made up.
import { starterText, TOPICS, topicOf } from "./guide.js";
import { canWriteNote, roundTo5 } from "./timeline.js";

// The steps to follow: the Session guide's, or (no guide yet) from Get ready's focus, so the screen still works.
// The same sections as the guide's (together, expect, ifNo, tips, show), from Get ready and the topic's own text in guide.js.
export function liveSteps(prep = {}) {
  if (prep.guide?.steps?.length) return prep.guide.steps;
  const focus = prep.mainFocus || "today's focus", t = TOPICS.find((x) => x.id === topicOf(focus));
  const act = t ? `${t.act[0].toUpperCase()}${t.act.slice(1)}.` : "Do one small step on it together.";
  return [
    { title: "Check in", say: `Ask: "How have things been since last time?"${prep.checkIns?.length ? ` Check in on: ${prep.checkIns.join(", ")}.` : ""}`, why: "Start with how they are before the main work.",
      together: ["Ask how things have been.", "Listen, and let them lead.", ...(prep.checkIns ?? []).slice(0, 2).map((c) => `Check in on ${c}.`)], expect: "About 5 minutes.",
      ifNo: "That's OK. Ask what would make today useful for them.", tips: ["Use Their words at the top to save what they say exactly."], show: "How have things been since last time?" },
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

// Which step each "Ask [name]" question shows on: the step sharing the most words with it. No match: the second step
// (the main step; the first is usually checking in), or the only one.
// shortcut: plain word matching, so a question can land on a less fitting step; it can still be answered there.
const words = (t) => new Set(String(t ?? "").toLowerCase().match(/[a-z]{5,}/g) ?? []);
export function askOn(steps, questions) {
  const sw = steps.map((s) => words(`${s.title} ${s.say} ${s.do}`));
  return questions.map((q) => {
    const qw = words(q.text ?? q);
    let best = Math.min(1, steps.length - 1), top = 0;
    sw.forEach((w, i) => { const n = [...qw].filter((x) => w.has(x)).length; if (n > top) { top = n; best = i; } });
    return best;
  });
}

export const OUTCOME = { done: "Done", not: "Not today", no: "They said no" };
// out: { [step index]: { s: "done" | "not" | "no", why, at } }
const idx = (out, s) => Object.entries(out ?? {}).filter(([, o]) => o?.s === s).map(([i]) => +i).sort((a, b) => a - b);

// "What you did together": the guide's own starter for the steps done (starterText), then the ones not done today or refused.
export function liveStarter(steps, out, first = "They") {
  const name = (i) => steps[i]?.title ?? `Step ${i + 1}`;
  return [starterText(steps, idx(out, "done")),
    ...idx(out, "not").map((i) => `- Not done today: ${name(i)}`),
    ...idx(out, "no").map((i) => `- ${first} said no to: ${name(i)}${out[i].why ? ` (reason given: ${out[i].why})` : ""}`)].filter(Boolean).join("\n");
}

// Not today and refused steps become suggestions the worker can accept: barriers ("What got in the way") and next steps.
export function liveSuggest(steps, out, { first = "They", me = "" } = {}) {
  const name = (i) => steps[i]?.title ?? `Step ${i + 1}`;
  return {
    barriers: [...idx(out, "not").map((i) => `Not done today: ${name(i)}`), ...idx(out, "no").map((i) => `${first} said no to ${name(i)}${out[i].why ? `: ${out[i].why}` : ""}`)],
    next: [...idx(out, "not"), ...idx(out, "no")].sort((a, b) => a - b).map((i) => ({ text: `${out[i].s === "no" ? "Ask again about" : "Try again"}: ${name(i)}`, who: me ? `${first} and ${me}` : first, due: "" })),
  };
}

// Their words, exactly as typed or said. One quote as it is; several each in quote marks.
export const quotesText = (caps = []) => { const q = caps.filter((c) => c.k === "quote" && c.text).map((c) => c.text); return q.length > 1 ? q.map((t) => `“${t}”`).join(" ") : q[0] ?? ""; };

export const minutes = (from, to) => Math.max(1, Math.round((Date.parse(to) - Date.parse(from)) / 6e4));

// What "Write it up now" puts in the write-up's draft (session(), by the boxes' ids). A box already typed in keeps its words:
// "What you did" only gets the lines it does not have yet. live: { out, caps, start, end }.
// risk: the risk today's focus is on (Get ready's choice), ticked under "Worked on" unless the worker already ticked some.
export function writeUpFill(draft, { steps, live, first, me, mode = "In Person", risk = "" }) {
  const patch = {}, has = (k) => String(draft[k] ?? "").trim();
  const starter = liveStarter(steps, live.out, first);
  if (starter) patch.sum = [has("sum"), ...starter.split("\n").filter((l) => !has("sum").includes(l))].filter(Boolean).join("\n");
  const q = quotesText(live.caps);
  if (q && !has("words")) patch.words = q;
  if (live.start && live.end) { patch.start = roundTo5(new Date(live.start)); patch.len = String(minutes(live.start, live.end)); }
  patch.how = mode;
  if (risk && !draft.risk?.length) patch.risk = [risk];
  patch.liveSuggest = liveSuggest(steps, live.out, { first, me });
  if (live.caps?.some((c) => c.k === "worry")) { patch.sg = "concern"; if (!has("sgnote")) patch.sgnote = live.caps.filter((c) => c.k === "worry").map((c) => c.text).join(" "); }
  return patch;
}

// The 48-hour rule holds here too: an open session past it goes to a LATE ENTRY, never back to this screen.
export const canGoLive = (session, now = Date.now()) => !session || canWriteNote(session.startedAt, now);
