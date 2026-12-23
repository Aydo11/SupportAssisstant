// The focus was changed part way through a visit. The draft keeps answers by number (question 1, step 2), so it also keeps
// what they were filled in for (madeFor). When that changes, an answer to the same question stays with it; everything else
// that belonged to the old focus moves, in full, to a note on the session ("Earlier, on …"). Nothing typed is lost. Pure.
import { liveSteps, stepResults } from "./live.js";
import { todayFocus } from "./focus.js";
import { activityFill, intoNext } from "./activity.js";
import { evidLine } from "./taps.js";

// questions: the ones on screen (readyQuestions), in order.
// Steps begun: something typed, ticked or given a result on one. From then on the steps on screen never change under the worker.
export const stepsBegun = (L = {}) => [L.out, L.did, L.tog].some((x) => Object.values(x ?? {}).some((v) => (v && typeof v === "object" ? Object.values(v).some((y) => (typeof y === "string" ? y.trim() : y)) : v)));
export const madeFor = (r, questions = []) => ({ focus: todayFocus(r).title, kind: r.prep?.choice?.type ?? "", qs: questions.map((q) => String(q?.text ?? q)), steps: liveSteps(r.prep).map((s) => s.title) });
const t = (x) => String(x ?? "").trim();
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Changes draft in place to fit now. Returns the lines moved to the session's notes ([] when nothing had to move).
export function refocus(draft, now, { first = "They", me = "" } = {}) {
  const was = draft.madeFor;
  draft.madeFor = now;
  if (!was || same(was, now)) return [];
  const changed = was.focus !== now.focus || was.kind !== now.kind, moved = [], L = draft.live;
  // Questions: an answer or a tap goes with its question. Anything about a question no longer asked becomes a line.
  const old = was.qs.map((q, i) => ({ q, a: t(draft[`q${i}`]), o: L?.more?.[`q${i}`] }));
  old.forEach((_, i) => { delete draft[`q${i}`]; if (L?.more) delete L.more[`q${i}`]; });
  for (const { q, a, o } of old) {
    const i = now.qs.indexOf(q);
    if (i >= 0) { if (a) draft[`q${i}`] = a; if (o) (L.more ??= {})[`q${i}`] = o; continue; }
    if (a) moved.push(`Asked: ${q} Answer: ${a}`);
    else if (o?.s === "no") moved.push(`${first} didn't want to answer: ${q}`);
  }
  // Guide steps: the same focus with a new guide keeps results by step title; a new focus starts with none.
  if (L && (changed || !same(was.steps, now.steps))) {
    const out = L.out ?? {}, left = {};
    L.out = {};
    for (const [i, o] of Object.entries(out)) { const k = changed ? -1 : now.steps.indexOf(was.steps[i]); if (k >= 0) L.out[k] = o; else left[i] = o; }
    moved.push(...stepResults(was.steps.map((title) => ({ title })), left, first));
    // "What happened?" typed on a step goes with that step, the same way.
    const did = L.did ?? {}, kept = {};
    for (const [i, x] of Object.entries(did)) { const k = changed ? -1 : now.steps.indexOf(was.steps[i]), said = Object.values(x ?? {}).map(t).filter(Boolean); if (k >= 0) kept[k] = x; else if (said.length) moved.push(`What happened, ${was.steps[i] ?? "a step"}: ${said.join(" ")}`); }
    if (L.did) L.did = kept;
    L.caps?.forEach((c) => delete c.step); // their words stay in the note, never under another guide's step
    delete L.tog; delete L.nav; delete L.proof; // ticks inside a step; the photos themselves stay in Proofs
  }
  // What a photo helps show, and what was told or seen, is about a step of the old guide: a step no longer there becomes a line, never a wrong link.
  for (const p of [...(draft.proofFiles ?? []), ...(draft.proofQueued ?? [])]) if (p.step && !now.steps.includes(p.step)) { moved.push(`Proof ${p.name} was for the step: ${p.step}`); delete p.step; }
  const gone = (draft.evid ?? []).filter((x) => x.step && !now.steps.includes(x.step));
  if (gone.length) { draft.evid = draft.evid.filter((x) => !gone.includes(x)); moved.push(...gone.map((x) => evidLine(first, x))); }
  if (draft.evstep && !now.steps.includes(draft.evstep)) delete draft.evstep; // picked but not added yet
  if (changed) {
    if (t(draft.outcome)) moved.push(`What came of it: ${t(draft.outcome)}`);
    // The shared activity: what they confirmed goes into the write-up's boxes as usual; the board is kept for its own focus.
    if (L?.act) {
      delete draft.outcome;
      intoNext(L, draft, L.act, { first, me });
      Object.assign(draft, activityFill(L.act, draft, { first, me }));
      if (t(draft.outcome)) moved.push(`From the activity: ${t(draft.outcome)}`);
      (L.acts ??= {})[was.focus] = L.act;
    }
    if (L) { L.at = 0; L.act = L.acts?.[now.focus]; if (!L.act) delete L.act; delete L.end; delete L.endOnPhone; }
    // The bespoke sheet always has the same id, so its filled boxes would show on the new one.
    for (const id of Object.keys(draft.matFill ?? {}).filter((k) => k.startsWith("own-"))) {
      const words = Object.values(draft.matFill[id]).flat(3).filter((x) => typeof x === "string" && t(x));
      if (words.length) moved.push(`Filled in on the sheet: ${words.join("; ")}`);
      delete draft.matFill[id];
    }
    for (const id of Object.keys(draft.matEdit ?? {}).filter((k) => k.startsWith("own-"))) delete draft.matEdit[id];
    // Pathway's own suggested next steps ("Try again: …") were about the old focus. Steps agreed with the resident stay.
    for (const i of [0, 1, 2]) if (t(draft[`n${i}`]) && (draft.nSuggested ?? []).includes(t(draft[`n${i}`]))) for (const k of "nwdiz") delete draft[k + i];
    // The recap Pathway drafted goes; anything the worker added before it stays. It is drafted again at Finish.
    if (draft.tellDraft && t(draft.tell).endsWith(t(draft.tellDraft))) { draft.tell = t(draft.tell).slice(0, -t(draft.tellDraft).length).trim(); if (L) L.tell = draft.tell; }
    for (const k of ["outcome", "ostat", "title", "risk", "goal", "goalnone", "stype", "gdtick", "stepResults", "notDone", "liveSuggest", "nSuggested", "tellDraft", "told"]) delete draft[k];
  }
  if (moved.length) ((draft.live ??= { at: 0, out: {}, caps: [] }).caps ??= []).push(...moved.map((x) => ({ k: "note", text: `Earlier, on ${was.focus}. ${x}`, at: new Date().toISOString() })));
  return moved;
}
