// Today's focus, one instruction at a time (liveview.js): what to say, then each part to do together, then how it went.
// Pure. The turns come from the step the guide already has, so nothing is made up; ticks and results save where they always did.
const t = (x) => String(x ?? "").trim().replace(/\[NOT GIVEN\]/gi, "‘not known yet’"); // the AI's marker for a gap, in plain words
// The panel already says "What to say": a line that is only Say: "..." loses the word, never what is inside the quotes.
const plain = (s) => t(s).replace(/^(?:say|ask):?\s*["“]([^"“”]+)["”]$/i, "“$1”");
// help: why this step matters on the first screen, then one tip a part, then what to expect: the guide's own words, on the screen where they are needed.
const helpFor = (x, i) => { const tips = (x.tips ?? []).map(t).filter(Boolean); return tips[i] ? ["Tip", tips[i]] : i === tips.length && t(x.expect) ? ["What to expect", t(x.expect)] : null; };
export const navTurns = (x = {}) => [
  { k: "say", now: t(x.title), say: plain(x.say || x.do || x.show), sub: x.say ? t(x.do) : "", help: t(x.why) ? ["Why this matters", t(x.why)] : null },
  ...(x.together ?? []).map((y, i) => ({ k: "do", i, now: t(y), help: helpFor(x, i) })).filter((y) => y.now),
  { k: "went", now: "How did it go?" }];
// Where this step is up to: the turn saved in the draft, or the last one when it already has a result (set in the other look).
export function navOf(x, live = {}, i = 0) {
  const turns = navTurns(x), end = turns.length - 1, at = Math.min(Math.max(0, live.nav?.[i] ?? (live.out?.[i]?.s ? end : 0)), end);
  return { turns, at, last: at === end, turn: turns[at], then: turns[at + 1] ?? null };
}
// Where they are, in words: one line instead of two bars to compare. A visit with one task only counts its steps.
export const navPlace = (n, task, tasks) => `${tasks > 1 ? `Task ${task} of ${tasks} · ` : ""}Step ${n.at + 1} of ${n.turns.length}`;
export const navDone = (turn, live = {}, i = 0) => turn.k === "do" ? !!live.tog?.[i]?.[turn.i] : turn.k === "went" ? !!live.out?.[i]?.s : false;
export const wentLine = (how, first) => ({ alone: `${first} did that one alone`, together: "You did that one together", tried: "You both gave it a go", blocked: "Something got in the way", declined: `${first} said no. That's ${first}'s choice` })[how] ?? "";
// How much help next time: less after a step that went well, a smaller part after one that didn't. Each is only a suggestion for
// the next-step box (with who does it, when the words say so), where the worker and the resident change it or clear it. A no gets none: it is not something to push.
export function nextHelp(how, first, title) {
  const it = `‘${t(title)}’`; // single marks: in a note, double ones mean the resident's exact words (rmsProblems)
  return { alone: [["Less help", `${first} does the next part alone`, `${first} does the part after ${it} on their own`, first], ["The same again", "To build confidence", `${first} does ${it} on their own again`, first]],
    together: [["Less help", `${first} leads, you sit beside`, `${first} leads on ${it}, with their worker beside them`, first], ["The same again", "Do it together", `Do ${it} together again`]],
    tried: [["A smaller part", "Just the first bit", `Try a smaller part of ${it} together`], ["The same again", "Another go together", `Try ${it} together again`]],
    blocked: [["I will sort it", "It becomes your job, with a date", `Sort out what stopped ${it}`, "me"], ["Our service will sort it", "Someone else here, with a name and a date", `Sort out what stopped ${it}`, "Our service"], ["The same again", "Another go together", `Try ${it} together again`]] }[how] ?? [];
}
