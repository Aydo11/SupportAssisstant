// The session as 8 stages: Before (1), During (2 to 5, the session screen's tasks), After (6 to 8, the write-up split up).
// Pure, so the pages and the Node tests share it. The rules are the ones already there: this only groups and words them.
import { STEP_INFO } from "./pagectx.js";
import { strengthsQ } from "./voice.js";

export const STAGES = [
  { key: "ready", group: "Before", title: "Get ready", page: "prep" },
  { key: "checkin", group: "During", title: "Check in", page: "live", mins: 10 },
  { key: "focus", group: "During", title: "Today's focus", page: "live", mins: 30 },
  { key: "next", group: "During", title: "Agree what's next", page: "live", mins: 10 },
  { key: "felt", group: "During", title: "How it felt", page: "live", mins: 5 },
  { key: "tell", group: "After", title: "Tell me and fill the gaps", page: "session" },
  { key: "check", group: "After", title: "Check the note", page: "session" },
  { key: "sign", group: "After", title: "Read it back and sign", page: "session" },
];
export const GROUPS = ["Before", "During", "After"];
// A rough guide for an hour's support, not a rule: "Check in about 10 min · Today's focus about 30 min · …".
export const VISIT_MINS = STAGES.reduce((a, s) => a + (s.mins ?? 0), 0);
export const timeGuide = () => STAGES.filter((s) => s.mins).map((s) => `${s.title} about ${s.mins} min`).join(" · ");
// Under 20 minutes is short for a support session: a gentle word on the finish screen, never a block.
export const shortVisit = (mins, first = "them") => (mins > 0 && mins < 20 ? `That was ${mins} minute${mins === 1 ? "" : "s"}. A support session is usually about an hour. If it was short on purpose (${first} had to go, or wasn't up to it), say why in the write-up.` : "");
export const stageAt = (key) => STAGES.findIndex((s) => s.key === key);
export const stageHref = (key, id) => { const s = STAGES[stageAt(key)]; return s.page === "prep" ? `#/prep/${id}` : `#/${s.page}/${id}/${key}`; };

// Which stage a session-screen task belongs to. The guide's first step (looking back) and the questions are the check-in;
// the guide's last step agrees what's next; safeguarding and how it felt close the session.
export function taskStage(t, tasks) {
  if (t.kind === "ask" || t.kind === "promise") return "checkin";
  if (t.kind === "safe" || t.kind === "felt") return "felt";
  if (t.kind === "agree") return "next";
  if (t.stage) return t.stage; // a Write your own step keeps the stage the worker gave it
  const steps = tasks.filter((x) => x.kind === "step");
  if (steps.length > 2 && t === steps[0]) return "checkin";
  if (steps.length > 1 && t === steps.at(-1) && !t.focus) return "next"; // the visit's main job is never filed under Agree what's next
  return "focus";
}
// Tasks in stage order (stable within a stage).
export const byStage = (tasks) => tasks.map((t, k) => ({ t, k, s: stageAt(taskStage(t, tasks)) + (t.kind === "safe" ? 0.5 : 0) /* after how it felt, so the worker answers it having heard everything */ })).sort((a, b) => a.s - b.s || a.k - b.k).map((x) => x.t);

// Old links land on the right stage: the write-up's parts are in stage 6; "check" and "sign" are stages 7 and 8.
const PART_TABS = ["did", "rdid", "how", "say", "seem", "safe", "proof", "next", "visit", "q", "presented", "result", "write"];
export function stageForTab(page, tab = "", resume = "") {
  if (page === "check") return "sign";
  if (page === "prep") return "ready";
  if (page === "live") return ["checkin", "focus", "next", "felt"].includes(tab) ? tab : ["checkin", "focus", "next", "felt"].includes(resume) ? resume : "checkin";
  if (["tell", "check", "sign"].includes(tab)) return tab;
  if (tab === "note") return "sign";
  if (PART_TABS.includes(tab)) return "tell";
  return ["tell", "check", "sign"].includes(resume) ? resume : "tell";
}
// Where a saved draft carries on: the stage it was left on (saved by every stage), else the start of its page.
export const resumeStage = (saved = {}) => (stageAt(saved.stage) >= 0 ? saved.stage : saved.live?.end ? "tell" : saved.live ? "checkin" : "ready");

// Each stage's checklist: [{ label, ok, required }]. s: what is known so far (see stageState in the pages).
export function stageChecks(key, s = {}) {
  const t = (k) => (s.tasks ?? []).filter((x) => x.stage === k), outs = (k) => t(k).filter((x) => x.s), real = (s.next ?? []).filter((x) => String(x.text ?? "").trim());
  const C = {
    ready: [{ label: "Focus chosen", ok: !!s.focus }, { label: "Questions ready", ok: !!s.questions }, { label: "Material ready", ok: !!s.material || s.material === null }],
    checkin: [{ label: "Asked about last time's steps", ok: outs("checkin").length > 0 }, { label: "Asked what's gone well", ok: !!String(s.well ?? "").trim() }, { label: "Questions asked or marked", ok: t("checkin").length > 0 && outs("checkin").length === t("checkin").length }],
    focus: [{ label: "The focus step has an outcome", fix: "Say what came out of today's focus: fill What came out of it, or mark the focus step on the session screen.", ok: t("focus").some((x) => x.focus && x.s) || !!String(s.outcome ?? "").trim(), required: true }, { label: "Every step marked", ok: t("focus").length > 0 && outs("focus").length === t("focus").length }],
    next: [{ label: "A next step agreed", ok: real.length > 0, required: true }, { label: "Who does it, and by when", ok: real.length > 0 && real.every((x) => x.who && x.due), required: true }, { label: "Whose idea", ok: real.length > 0 && real.every((x) => x.idea) }],
    felt: [{ label: "Safeguarding check answered", ok: !!s.safe, required: true }, { label: "How they seemed", ok: (s.seemed ?? []).length > 0 }, { label: "How today felt for them", ok: !!s.felt }],
    tell: [{ label: "Their words, exactly", ok: !!String(s.words ?? "").trim(), required: true }, { label: "Nothing still needed", ok: s.gaps === 0 }, { label: "Told about the visit", ok: !!String(s.tell ?? "").trim() }],
    check: [{ label: "Full note written", ok: !!s.noteWritten }, { label: "No must-fix items", ok: !!s.noteWritten && !s.mustFix, required: true }],
    sign: [{ label: "Read it back to them", ok: !!s.readBack }, { label: "Signed", ok: !!s.signed }],
  };
  return C[key] ?? [];
}
export const stageDone = (key, s) => { const c = stageChecks(key, s); return c.length > 0 && c.every((x) => x.ok); };
export const stageCount = (key, s) => { const c = stageChecks(key, s); return [c.filter((x) => x.ok).length, c.length]; };
// Required items stop only Sign, each with a plain message and the stage to fix it in.
export function signBlockers(s) {
  return STAGES.flatMap((st) => stageChecks(st.key, s).filter((x) => x.required && !x.ok).map((x) => ({ stage: st.key, text: x.fix ?? `${st.title}: ${x.label.toLowerCase()}` })));
}

// The stage bar: a list of links grouped Before / During / After, ticks on done stages, the current one marked, the timer chip's place.
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export function stageBarHtml({ id, current, state = {} }) {
  const at = stageAt(current);
  return `<nav class="stage-bar" aria-label="Session stages"><div class="sb-clock" data-clock></div>${GROUPS.map((gname) => `<div class="sb-group"><div class="sb-g">${gname}</div><ol>${STAGES.map((st, i) => [st, i]).filter(([st]) => st.group === gname).map(([st, i]) => {
    const [n, of] = stageCount(st.key, state), done = stageDone(st.key, state), here = i === at;
    const left = stageChecks(st.key, state).filter((x) => !x.ok).map((x) => x.label).join("; ");
    return `<li class="sb-st${done ? " done" : ""}${here ? " here" : ""}${i > at ? " later" : ""}" style="--p:${done ? 1 : of ? (n / of).toFixed(2) : 0}"><a href="${stageHref(st.key, id)}"${here ? ' aria-current="step"' : ""} data-stage="${st.key}"${left ? ` title="Still to do: ${esc(left)}"` : ""}><span class="sb-n" aria-hidden="true">${done ? "✓" : i + 1}</span><span class="sb-t">${esc(st.title)}${here ? '<span class="sb-now" aria-hidden="true"> · now</span>' : ""}<span class="sb-c">${n} of ${of} done${st.mins ? `<span class="sb-m"> · about ${st.mins} min</span>` : ""}</span></span><span class="sr">${done ? ", done" : `${left ? `, still to do: ${esc(left)}` : ""}${here ? ", you are here" : ""}`}</span></a></li>`;
  }).join("")}</ol></div>`).join("")}</nav>`;
}

// Guided, easy-to-read stages: what to do now, why it matters, something to say, numbered prompts, a tip, and the done line.
// The words come from what is already there: the guide's steps (What to say), STEP_INFO and voice.js; nothing new to keep in step.
export function stageGuide(key, { first = "them", focus = "today's focus", say = "", lastAsk = "", hadVisit = true, me = "me" } = {}) {
  const info = (k) => ({ why: STEP_INFO[k].why.replaceAll("{name}", first), todo: STEP_INFO[k].todo.replaceAll("{name}", first) });
  const nextTitle = (k) => STAGES[stageAt(k) + 1]?.title.toLowerCase() ?? "you're done";
  const G = {
    ready: { todo: `Check today's focus and the steps, then tap Start the visit.`, why: `${first} chose or agreed the focus, so the visit is about what matters to them.`, say: `Today I thought we'd look at ${focus}. Is that still right for you, ${first}?`,
      prompts: ["Read what to know about " + first, "Look at today's steps", "Have the material ready"], tips: ["You can change the focus with Change if they want something else."] },
    checkin: { todo: `Ask how things have been and how last time's steps went.`, why: `Starting from last time shows ${first} their steps count, and you can see what moved.`, say: lastAsk || `How have things been for you since last time, ${first}?`,
      prompts: [lastAsk || "How have things been since last time?", strengthsQ(hadVisit), "Ask today's questions, one at a time"], tips: [`Put anything ${first} says word for word in quotes.`, "Tap Not today if a question doesn't fit."] },
    focus: { todo: `Work through today's steps together, one at a time.`, why: STEP_INFO.did.why, say: say || `Shall we start on ${focus}, ${first}?`,
      prompts: ["Say what the step is for", `Do it together; let ${first} do what they can`, "Tap Done, Not today or They said no"], tips: [`If ${first} says no, that's their choice: say why in one line.`, "Use the material sheet if there is one."] },
    next: { todo: `Agree 1 to 3 next steps: what, who and when.`, why: info("next").why, say: `What would you like to do before we next meet, ${first}?`,
      prompts: ["What will happen?", "Who does it: them, me or both?", "By when?", "Whose idea was it?"], tips: [`${first}'s own idea counts most: tap ${first}'s idea.`] },
    felt: { todo: `Check for safeguarding worries and ask how today felt.`, why: info("safe").why, say: `How did today feel for you, ${first}?`,
      prompts: ["Any worries about their safety, or anyone else's?", `How did ${first} seem?`, "How did today feel for them?"], tips: ["If you are worried, raise it now. In an emergency call 999."] },
    tell: { todo: `Tell me about the visit, then fill in what's still needed.`, why: info("did").why, say: `Met ${first} in their room… we… ${first} did… they said "…"`,
      prompts: ["Say or type what happened", "Check each part marked From what you said", "Answer what's still needed"], tips: ["Speak it with the microphone: it's quicker than typing."] },
    check: { todo: `Read the full note and fix anything in the list.`, why: "A reviewer reads this note. Must-fix items stop it being signed.", say: "",
      prompts: ["Read the note through", "Fix each must-fix item", "Check their words are exact"], tips: ["Fix with AI only uses what you already gave."] },
    sign: { todo: info("sign").todo, why: info("sign").why, say: `I'll read back what I've written. Tell me if anything is wrong, ${first}.`,
      prompts: [`Read the note back to ${first}`, "Change anything they ask for", "They sign, you tick and sign"], tips: ["Turn the screen round if that's easier."] },
  };
  const x = G[key];
  return x && { ...x, done: `Done: next, ${nextTitle(key)}.` };
}

// Tap before type: common answers as chips. A tap writes the same words typing would.
export const CHIPS = {
  where: ["Resident's room", "Office", "Out in the community", "By phone"],
  barriers: ["None", "Missed appointment", "No phone credit", "Agency did not answer", "Not ready yet"],
  done: ["Filled in the form together", "Made the call together", "Wrote the budget together", "Booked the appointment"],
  who: (first, me) => [["Them", first], ["Me", me], ["Both", `${first} and ${me}`], ["Our service", "Our service"]],
  when: [["Tomorrow", 1], ["In a week", 7], ["Next visit", 0]],
};
// The date a when-chip means: tomorrow, a week on, or the next planned visit (given).
export const whenChip = (days, today, nextVisit = "") => {
  if (!days) return nextVisit;
  const d = new Date(`${today}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

// Get ready in plain words. A check-in is just the area ("Isolation", not "Isolation 2/10: one question on…").
export const checkInName = (s) => String(s ?? "").split(":")[0].replace(/\s*\(?\d+(\/10)?\)?\s*$/, "").trim();
// What to know: at most 3 lines, no score said twice, form codes in brackets after the words.
// "Money and rent: 8 (form: 4/5)" is the score again and goes; "Money and rent: 7 (past arrears, no budget)" keeps its words;
// "WR-11 Support plan: 1) Keep the tenancy." becomes "Support plan (WR-11): Keep the tenancy."
export function knowLines(texts, max = 3) {
  const out = [];
  for (const raw of texts) {
    let t = String(raw ?? "").trim();
    const score = t.match(/^([A-Za-z][\w ,&'-]*?):\s*\d+(?:\/10)?\s*(?:\(([^)]*)\))?\.?$/);
    if (score) { const why = (score[2] ?? "").trim(); if (!why || /\bform\b|^\d|\d\/\d/.test(why)) continue; t = `${score[1]}: ${why}.`; }
    const code = t.match(/^([A-Z]{1,4}-\d+)\s+(.+?):\s*(.*)$/);
    if (code) t = `${code[2]} (${code[1]}): ${code[3]}`;
    t = t.replace(/:\s*\d\)\s*/, ": ").replace(/\s{2,}/g, " ");
    if (t && !out.some((x) => x.toLowerCase() === t.toLowerCase())) out.push(t);
    if (out.length === max) break;
  }
  return out;
}
