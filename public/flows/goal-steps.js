// HOPE-03 One goal, small steps: the tenant's own goal in their words, broken into small steps with who and when, ticked
// off as they go. Links to a support plan goal only if the frame passes one (ctx.goals) and the tenant picks it. No scoring.
import { esc, chips, art, field, clean, REFUSED, isoDay, ukDay, wireFlow } from "./kit.js";
import { noteBox } from "./safety-kit.js";

const WHO = [["tenant", "Me"], ["worker", "Worker"], ["both", "Both of us"]];
const WHO_NOTE = { tenant: "them", worker: "the worker", both: "both" };
const MAX = 6;
const stepWords = (x) => `"${x.text}" (${WHO_NOTE[x.who] ?? "them"}${x.when ? `, by ${ukDay(x.when)}` : ""})`;

export const goalSteps = {
  id: "goal-steps",
  title: "One goal, small steps",
  short: "Goal and steps",
  card: { art: art(`<path d="M8 80h80" /><ellipse cx="22" cy="72" rx="12" ry="6" fill="var(--c-sky-soft)"/><ellipse cx="46" cy="58" rx="12" ry="6" fill="var(--c-teal-soft)"/><ellipse cx="70" cy="44" rx="12" ry="6" fill="var(--c-green-soft)"/><path d="M70 38V14l14 6-14 6" fill="var(--c-amber-soft)"/>`),
    line: "Break one big goal into small steps you can tick off." },
  words: /goal|stuck|motivat|plan ahead|future|hope|small steps?|achiev/i,
  init: () => ({ goal: "", link: "", steps: [] }),

  view(s, ctx = {}) {
    const goals = ctx.goals ?? [];
    return `<div tabindex="-1" class="fl">
      <p class="fl-lead">Pick one thing you'd like to change or do. Say it your way. Then we'll break it into small steps.</p>
      ${field("gs-goal", "My goal (your words)", s.goal, 'maxlength="120" placeholder="e.g. Get back into cooking"')}
      ${s.goal ? `${goals.length ? `<div class="label">Is it part of a goal in your support plan?</div>${chips("link", [...goals.map((g) => [g, g]), ["none", "No, it's a new one"]], s.link, "Link to a support plan goal")}` : ""}
        <h2>Small steps</h2><p class="muted">Small means you could do it soon, maybe this week.</p>
        ${s.steps.length ? `<ol class="fl-list">${s.steps.map((x, i) => `<li class="fl-tile${x.done ? " is-have" : ""}"><h3>${i + 1}. ${esc(x.text)}</h3>
          <div class="label">Who does it?</div>${chips(`who:${x.id}`, WHO, x.who, `${x.text}: who does it?`)}
          ${field(`gs-when-${x.id}`, "By when? (optional)", x.when, 'type="date"')}
          <div class="row fl-row"><button type="button" class="btn${x.done ? "" : " ghost"}" data-k="done" data-v="${esc(x.id)}" aria-pressed="${!!x.done}">${x.done ? "✓ Done" : "Tick it off"}</button>
            <button type="button" class="btn ghost sm" data-k="agree" data-v="${esc(x.id)}"${x.agreed ? ' disabled aria-disabled="true"' : ""}>${x.agreed ? "Added to what we agreed" : "Add to what we agreed"}</button>
            <button type="button" class="btn ghost sm" data-k="del" data-v="${esc(x.id)}" aria-label="Remove ${esc(x.text)}">Remove</button></div></li>`).join("")}</ol>` : ""}
        ${s.steps.length < MAX ? `${field("gs-step", `A small step (${s.steps.length} of ${MAX})`, "", 'maxlength="80" data-enter="add" placeholder="e.g. Look up one easy recipe"')}<button type="button" class="btn ghost" data-k="add" data-v="">Add step</button>` : `<p class="muted">${MAX} steps is plenty. Tick some off first.</p>`}` : ""}
      ${noteBox(goalSteps.lines(s))}
    </div>`;
  },
  on(k, v, s, ctx = {}, el, root) {
    if (k === "gs-goal") { const t = clean(v, 120); if (t === null) { el.value = ""; return REFUSED; } s.goal = t; if (!t) s.link = ""; return true; }
    if (k === "link") { if (v !== "none" && !(ctx.goals ?? []).includes(v)) return; return (s.link = s.link === v ? "" : v), true; }
    if (k === "add") {
      if (s.steps.length >= MAX) return `${MAX} steps at most.`;
      const t = clean(root.querySelector("#gs-step")?.value, 80);
      if (t === null) return REFUSED;
      if (!t) return "Type the step first.";
      s.steps.push({ id: `s${Date.now().toString(36)}${s.steps.length}`, text: t, who: "tenant", when: "", done: false });
      return `Added: ${t}.`;
    }
    if (k.startsWith("gs-when-")) { const x = s.steps.find((y) => y.id === k.slice(8)); if (!x) return; return (x.when = isoDay(v)), true; }
    const [what, id] = k.includes(":") ? k.split(":") : [k, v], x = s.steps.find((y) => y.id === id);
    if (!x) return;
    if (what === "who" && WHO.some(([w]) => w === v)) return (x.who = v), true;
    if (what === "done") return (x.done = !x.done), x.done ? `Well done: ${x.text}.` : true;
    if (what === "del") return (s.steps = s.steps.filter((y) => y !== x)), "Removed.";
    if (what === "agree" && !x.agreed) { x.agreed = true; ctx.addAction?.({ what: x.text, who: x.who, when: x.when, status: "discussed" }); return `Added to what we agreed: ${x.text}.`; }
  },
  wire(root, s, ctx) { wireFlow(root, goalSteps, s, ctx); },
  lines(s) {
    if (!s.goal) return [];
    const ref = "goal-steps", out = [{ text: `Their goal, in their words: "${s.goal}".`, who: "tenant", ref }];
    if (s.link && s.link !== "none") out.push({ text: `Links to the support plan goal: ${s.link}.`, who: "both", ref });
    if (s.link === "none") out.push({ text: "A new goal, not in the support plan yet.", who: "tenant", ref });
    if (s.steps.length) out.push({ text: `Small steps agreed: ${s.steps.map((x, i) => `${i + 1}. ${stepWords(x)}`).join("; ")}.`, who: "both", ref });
    const done = s.steps.filter((x) => x.done);
    if (done.length) out.push({ text: `Ticked off as done: ${done.map((x) => `"${x.text}"`).join(", ")}.`, who: "tenant", ref });
    return out;
  },
  nextUp(s) {
    if (!s.goal) return "Ask what they'd like to change or do, in their words.";
    if (!s.steps.length) return "Find one small first step.";
    if (s.steps.length < 2) return "Add another small step, or agree when to do the first.";
    return s.steps.every((x) => x.done) ? "All steps done. Ask what helped, and what's next." : "Agree who does each step, and when.";
  },
};
