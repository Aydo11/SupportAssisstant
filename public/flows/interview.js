// Interview quick-fire: common questions one at a time. The tenant answers by typing, or by the voice bar's Dictate into
// the answer box. Then fixed tips for that question: no AI, works offline. Only answers they choose to keep go in the
// note, and only once the worker confirms it (the frame's "I've checked this").
import { esc, chips, art, area, clean, REFUSED, wireFlow } from "./kit.js";
import { noteBox } from "./safety-kit.js";

export const QUESTIONS = [
  { id: "about", q: "Tell me about yourself.", tips: ["Keep it short: three or four sentences.", "Say one thing you are good at and one thing you have done.", "End with why you want this job."] },
  { id: "why", q: "Why do you want this job?", tips: ["Say one thing you like about the job or the place.", "Link it to something you are good at."] },
  { id: "strong", q: "What are your strengths?", tips: ["Pick two strengths.", "Give a short example for each, like “I'm reliable. I was never late for my volunteering.”"] },
  { id: "problem", q: "Tell me about a time you sorted out a problem.", tips: ["Say what happened, what you did, and how it ended.", "It can be from home, volunteering or a course."] },
  { id: "gap", q: "There's a gap on your CV. What were you doing?", tips: ["Be honest and short. You don't have to share private details.", "Say something you did or learned in that time.", "Finish with: “I'm ready to work now.”"] },
  { id: "ask", q: "Do you have any questions for us?", tips: ["Always have one ready.", "For example: “What would a normal day look like?” or “When will I hear back?”"] },
];
const words = (t) => String(t ?? "").trim().split(/\s+/).filter(Boolean).length;
// Fixed tips for a question, plus one about length (short answers: add an example; long ones: cut it down).
export function tipsFor(id, answer = "") {
  const q = QUESTIONS.find((x) => x.id === id), n = words(answer);
  return [...(q?.tips ?? []), ...(n && n < 8 ? ["Try adding a short example."] : n > 120 ? ["That's long. Try saying it in under a minute."] : [])];
}
const said = (s) => QUESTIONS.filter((x) => String(s.answers[x.id] ?? "").trim());

export const interview = {
  id: "interview",
  title: "Interview quick-fire",
  short: "Interview practice",
  card: { art: art(`<rect x="10" y="22" width="44" height="30" rx="8" fill="var(--c-sky-soft)"/><path d="M22 52l-6 10 14-10"/><rect x="44" y="44" width="42" height="28" rx="8" fill="var(--card)"/><path d="M76 72l6 10-14-10M54 56h22"/>`),
    line: "Practise answering common interview questions, then get simple tips." },
  words: /interview|\bjobs?\b|employ|work|cv/i,
  init: () => ({ at: 0, answers: {}, tips: [], keep: [] }),

  view(s) {
    const q = QUESTIONS[s.at] ?? QUESTIONS[0], a = s.answers[q.id] ?? "", done = said(s);
    return `<div tabindex="-1" class="fl fl-interview">
      <p class="fl-lead">One question at a time. Say your answer out loud, or type it. Then look at the tips.</p>
      <div class="fl-progress" aria-hidden="true"><i style="width:${Math.round((100 * (s.at + 1)) / QUESTIONS.length)}%"></i></div>
      <section class="fl-apptcard" aria-labelledby="iv-q"><p class="muted fl-small">Question ${s.at + 1} of ${QUESTIONS.length}</p><h2 id="iv-q">${esc(q.q)}</h2>
        ${area(`iv-${q.id}`, "Your answer", a, 'maxlength="600" style="min-height:120px"')}
        <p class="muted fl-small">To speak: tap the box, then tap Dictate on the voice bar. Check the words after.</p>
        <button type="button" class="btn ghost" data-k="tips" data-v="${q.id}" aria-expanded="${s.tips.includes(q.id)}">${s.tips.includes(q.id) ? "Hide tips" : "Show tips"}</button>
        ${s.tips.includes(q.id) ? `<ul class="fl-list" aria-label="Tips">${tipsFor(q.id, a).map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
        ${chips("keep", [[q.id, "Keep this answer for the note"]], s.keep, "Keep this answer")}</section>
      <div class="row fl-row"><button type="button" class="btn ghost" data-k="go" data-v="-1"${s.at ? "" : " disabled"}>Back</button>
        <button type="button" class="btn" data-k="go" data-v="1"${s.at < QUESTIONS.length - 1 ? "" : " disabled"}>Next question</button></div>
      ${done.length ? `<p class="fl-small"><b>${done.length} of ${QUESTIONS.length} answered.</b></p>` : ""}
      ${noteBox(interview.lines(s))}
    </div>`;
  },
  on(k, v, s, ctx, el) {
    if (k === "go") { const to = s.at + Number(v); if (to < 0 || to >= QUESTIONS.length) return; return (s.at = to), true; }
    if (k === "tips") { if (!QUESTIONS.some((x) => x.id === v)) return; return (s.tips = s.tips.includes(v) ? s.tips.filter((x) => x !== v) : [...s.tips, v]), true; }
    if (k === "keep") { if (!QUESTIONS.some((x) => x.id === v)) return; if (!String(s.answers[v] ?? "").trim()) return "Say or type an answer first."; return (s.keep = s.keep.includes(v) ? s.keep.filter((x) => x !== v) : [...s.keep, v]), true; }
    const id = /^iv-(\w+)$/.exec(k)?.[1];
    if (id && QUESTIONS.some((x) => x.id === id)) {
      const t = clean(v, 600);
      if (t === null) { if (el) el.value = s.answers[id] ?? ""; return REFUSED; }
      s.answers[id] = t;
      if (!t) s.keep = s.keep.filter((x) => x !== id);
      ctx?.save?.(); // kept without a redraw, so a tap on Next straight after typing is never lost
      return;
    }
  },
  wire(root, s, ctx) { wireFlow(root, interview, s, ctx); },
  lines(s) {
    const done = said(s), ref = "interview";
    if (!done.length) return [];
    return [{ text: `Practised ${done.length} interview question${done.length > 1 ? "s" : ""} (practice, not a real interview): ${done.map((x) => x.q.replace(/\.$/, "")).join("; ")}.`, who: "tenant", ref },
      ...done.filter((x) => s.keep.includes(x.id)).map((x) => ({ text: `Their practice answer to "${x.q}": "${s.answers[x.id]}"`, who: "tenant", ref: `interview:${x.id}` }))];
  },
  nextUp(s) {
    const n = said(s).length;
    if (!n) return "Read the first question out loud and answer it.";
    if (n < QUESTIONS.length) return `Answer: ${QUESTIONS.find((x) => !String(s.answers[x.id] ?? "").trim()).q}`;
    return s.keep.length ? "Read back what goes in the note." : "Pick an answer to keep, or read back.";
  },
};
