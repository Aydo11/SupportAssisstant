// Set up or check one thing online, as ordered steps, marking who did each step. There is never a password box, and
// typed notes with a password or a long number are refused and not kept. Sending an online form is drafted until the
// worker confirms it.
import { esc, chips, art, field, actionBox, clean, REFUSED, wireFlow } from "./kit.js";

export const TASKS = {
  email: { name: "Set up or check an email account", steps: ["Open the email website or app", "Choose to sign in, or to make a new account", "Pick an email address you can remember",
    "Make a strong password on your own (three random words)", "Add a way to get back in, like your phone", "Send a test email to yourself"] },
  account: { name: "Get into an online account", steps: ["Find the right website (type it in, don't follow a link in a text)", "Find 'Sign in'", "Type your sign-in details on your own",
    "If you're stuck, use 'Forgot password'", "Check your messages or to-do list", "Sign out when you finish"] },
  password: { name: "Make my passwords safer", steps: ["Make a new password from three random words", "Use a different password for email", "Turn on the extra sign-in check (a code to your phone)",
    "Keep passwords somewhere only you can see, not in this app", "Never tell anyone your password, not even your worker"] },
  form: { name: "Fill in an online form", steps: ["Open the form on the right website", "Have your letters and documents ready", "Fill in each part on your own or with help",
    "Check every answer together", "Your worker checks before it is sent", "Save or screenshot the confirmation"], formal: true },
};
export const HOW = [["self", "I did it myself"], ["help", "With help"], ["worker", "Worker did it"], ["not", "Not yet"]];

export const digital = {
  id: "digital",
  title: "Do one thing online",
  short: "Online",
  card: { art: art(`<rect x="28" y="12" width="40" height="72" rx="8" fill="var(--c-sky-soft)"/><path d="M42 74h12"/><rect x="38" y="34" width="20" height="16" rx="3" fill="var(--card)"/><path d="M42 34v-4a6 6 0 0 1 12 0v4"/>`),
    line: "Set up email, get into an account or make passwords safer, step by step." },
  words: /\bonline\b|e-?mail|password|internet|log ?in|sign ?in|website|\bapps?\b|digital|computer|smartphone/i,
  init: () => ({ task: "", steps: {}, note: "", actions: [] }),

  view(s) {
    const t = TASKS[s.task], marks = t ? t.steps.map((_, i) => s.steps[i] ?? "") : [], done = marks.filter((m) => m && m !== "not").length;
    return `<div tabindex="-1" class="fl fl-dig">
      <h2>What would you like to do?</h2>${chips("task", Object.entries(TASKS).map(([k, x]) => [k, x.name]), s.task, "What to do online")}
      <p class="muted fl-small">We never type or keep passwords here. You type them yourself, on your own device.</p>
      ${t ? `<div class="fl-progress" aria-hidden="true"><i style="width:${Math.round((done / t.steps.length) * 100)}%"></i></div><p class="muted">${done} of ${t.steps.length} steps done</p>
        <ol class="fl-steps">${t.steps.map((st, i) => { const m = marks[i], open = i === 0 || marks[i - 1];
          return `<li class="fl-step${m && m !== "not" ? " is-done" : ""}${!open ? " is-later" : ""}"><p><b>${i + 1}.</b> ${esc(st)}</p>
            ${open ? chips(`step:${i}`, HOW, m, `Step ${i + 1}: who did it?`) : '<p class="muted fl-small">After the step before.</p>'}</li>`; }).join("")}</ol>
        ${field("dg-note", "A note for next time (no passwords or numbers)", s.note, 'maxlength="120" placeholder="e.g. The sign-in button is at the top right"')}
        ${actionBox("act-dig", { what: t.formal ? "Send the online form after the worker checks it" : `Finish: ${t.name.toLowerCase()}`, kind: t.formal ? "application" : "", who: "tenant" })}` : ""}
    </div>`;
  },
  on(k, v, s, ctx, el) {
    if (k === "task") return s.task !== v && ((s.task = v), (s.steps = {})), true;
    if (k.startsWith("step:")) { const i = Number(k.slice(5)); if (!TASKS[s.task]?.steps[i]) return; s.steps[i] = s.steps[i] === v ? "" : v; return true; }
    if (k === "dg-note") { const t = clean(v, 120); if (t === null) { el.value = s.note; return REFUSED; } return (s.note = t), true; }
  },
  wire(root, s, ctx) { wireFlow(root, digital, s, ctx); },
  lines(s) {
    const t = TASKS[s.task];
    if (!t) return [];
    const out = [{ text: `Worked on: ${t.name.toLowerCase()}.`, who: "both", ref: "digital" }], who = { self: "tenant", help: "both", worker: "worker" };
    for (const [m, w] of [["self", "Did on their own"], ["help", "Did with help"], ["worker", "Worker did"]]) {
      const st = t.steps.filter((_, i) => s.steps[i] === m);
      if (st.length) out.push({ text: `${w}: ${st.map((x) => x.replace(/\s*\(.*\)$/, "").toLowerCase()).join("; ")}.`, who: who[m], ref: "digital" });
    }
    if (s.note) out.push({ text: `Note for next time: "${s.note}".`, who: "tenant", ref: "digital" });
    for (const a of s.actions ?? []) if (a.kind) out.push({ text: `${a.what}: drafted, not done until the worker confirms it.`, who: a.who, status: "drafted", ref: "digital" });
    return out;
  },
  nextUp(s) {
    const t = TASKS[s.task];
    if (!t) return "Pick one thing to do online.";
    const i = t.steps.findIndex((_, n) => !s.steps[n] || s.steps[n] === "not");
    return i === -1 ? "All steps done. Agree what to practise next time." : `Next step: ${t.steps[i].toLowerCase()}.`;
  },
};
