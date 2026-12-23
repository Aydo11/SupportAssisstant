// After a hard session: the worker tells the assistant what went wrong and gets a plan for the next one (assistant intent "debrief").
// What happened comes from the signed notes, in code. The AI adds the plan; every line is checked here, and if the AI can't answer,
// the plan is made in code from the same facts. Advice only: nothing here is saved to a record.
import { sessions } from "./timeline.js";
import { carried, refusedTopics } from "./nextprep.js";
import { cleanText } from "./guide.js";
import { stepEvents } from "./outcomes.js";
import { MAX_TEXT } from "./custombuild.js";

const t = (x) => String(x ?? "").replace(/\s+/g, " ").trim(), dot = (x) => t(x).replace(/[.\s]+$/, "");
const day = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
export const SAFE_FIRST = "This may be a safeguarding concern. Tell your manager now, before you plan the next session. If anyone is in danger, call 999.";

export function debriefFacts(r) {
  const last = sessions(r).filter((s) => s.type !== "Missed").sort((a, b) => a.date.localeCompare(b.date)).at(-1) ?? null, note = last && (r.notes ?? []).find((n) => n.id === last.id);
  const got = dot(note?.barriers), didnt = carried(r).filter((c) => c.didnt).slice(0, 3), no = refusedTopics(r).slice(0, 3);
  const open = (r.flags ?? []).some((f) => f.source === "concern" && f.status === "open"), refused = last ? stepEvents(r).filter((e) => e.noteId === last.id && e.how === "declined").slice(0, 2) : [];
  return { last, note, didnt, no, lines: !last ? [] : [...(open || note?.safeguarding === "concern" ? ["A safeguarding concern was raised. Ask your manager what happens next, before the visit."] : []), `The last signed session was on ${day(last.date)}.`, ...refused.map((e) => `Said no to: ${dot(e.text)}.`), ...(got && !/^none$/i.test(got) ? [`Got in the way: ${got}.`] : []),
    ...didnt.map((c) => `"${dot(c.step)}": ${dot(c.didnt)}.`), ...no.map((x) => `Did not want to talk about ${dot(x.text)}.`)] };
}
// Was the last signed visit a hard one? Something got in the way, a step did not work or was refused, or it felt bad to them.
export function hardVisit(r) {
  const { last, note } = debriefFacts(r), got = dot(note?.barriers);
  return !!last && ((!!got && !/^(none|no|nothing)$/i.test(got)) || ["awful", "bad"].includes(note?.felt?.pick) || stepEvents(r).some((e) => e.noteId === last.id && ["failed", "declined"].includes(e.how)));
}
// The offer on Get ready and after signing. It says nothing about why: the page may be open beside the resident.
export const ASK_NEXT = "The last session went badly. Help me with the next one";
export const offerHtml = (text, button) => `<section class="card stack db-offer"><p>${text}</p><div><button type="button" class="btn ghost" data-ask-ai="${ASK_NEXT}">${button}</button></div></section>`;
// The plan as words for Write your own, so the worker can change it before Pathway builds the session. Whole steps only.
// It leads with the topic, never "last time was hard": the first words can become the title in the note.
export function planWords(p, f, first) {
  const topic = dot(f?.last?.goal || f?.last?.risks?.[0]);
  let out = `${topic ? `${topic} with ${first}` : `One small step with ${first}`}, at an easy pace.`;
  p.next.forEach((x, i) => { const y = ` ${i + 1}. ${x.do}`; if ((out + y).length <= MAX_TEXT) out += y; });
  return out;
}
// The plan with no AI: the same shape as the AI's answer.
export function codePlan(f, first) {
  return { seen: "", next: [
    { do: "Start with how they are, not the task.", say: "How have you been since I last saw you?" },
    { do: "Say it was hard last time, and ask what would help.", say: "Last time didn't go how we wanted. What would make today better?" },
    ...(f.didnt.length ? f.didnt.slice(0, 2).map((c) => ({ do: c.instead, say: "" })) : [{ do: `Let ${first} pick one small thing, and do the first part of it together.`, say: "What is one small thing you'd like to get done today?" }]),
    { do: "Finish on something that went well, and agree one small next step.", say: "" }],
  ifHard: `Stop the task and offer a break. ${first} can say no, and you can finish early.`, forYou: "", safeguarding: false };
}
// Keeps a line only if it names no service, number or link, and quotes only words that are in the notes or in what the worker said.
export function cleanDebrief(ai, { source = "", names = [] } = {}) {
  const flat = (x) => t(x).toLowerCase().replace(/[’‘]/g, "'"), src = flat(source);
  const ok = (x, n = 240) => { const s = t(x); return s && s.length <= n && !cleanText(s, [], 1000).dropped && !names.some((k) => k && flat(s).includes(flat(k))) && [...s.matchAll(/["“]([^"“”]+)["”]/g)].every((m) => src.includes(flat(m[1]).replace(/[.,!?]+$/, ""))) ? s : ""; };
  const next = (Array.isArray(ai?.next) ? ai.next : []).map((x) => ({ do: ok(x?.do), say: ok(t(x?.say).replace(/^["“]|["”]$/g, "")) })).filter((x) => x.do).slice(0, 5);
  return next.length < 2 ? null : { seen: ok(ai.seen), next, ifHard: ok(ai.ifHard), forYou: ok(ai.forYou), safeguarding: ai.safeguarding === true };
}
export function debriefText(f, p, { first, safe = false }) {
  return [...(safe || p.safeguarding ? [SAFE_FIRST, ""] : []), "What the notes show", ...f.lines.map((x) => `• ${x}`), ...(p.seen ? ["", "What may have made it hard", p.seen] : []),
    "", `Your next session with ${first}`, ...p.next.map((x, i) => `${i + 1}. ${x.do}${x.say ? ` Say: "${x.say}"` : ""}`),
    ...(p.ifHard ? ["", "If it gets hard again", p.ifHard] : []), "", "For you", `${p.forYou ? `${p.forYou} ` : ""}One hard session doesn't mean you did it wrong. If it is still on your mind, talk it over with your manager.`].join("\n");
}
