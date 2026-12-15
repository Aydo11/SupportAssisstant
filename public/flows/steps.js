// Call plan and routine (after the appointment-call and home-routine clips): pick steps and put them in your own order
// (tap one then tap where it goes, the arrows, or drag). A call plan is never a booking: nothing is rung from the screen.
export const STEP_IDEAS = {
  call: ["Have the letter and a pen ready", "Say your name and date of birth", "Say why you are calling", "Ask for a time that suits you", "Write down the date and time", "Say it back to check"],
  routine: ["Get up at the same time", "Open the curtains", "Wash and get dressed", "Eat something", "Tidy one small thing", "Check post and phone", "Get ready for bed"],
};
// Move a step from one place to another (tap-tap, buttons and drag all use this). Out of range: unchanged.
export function moveStep(steps, from, to) {
  if (from < 0 || from >= steps.length || to < 0 || to >= steps.length || from === to) return steps;
  const [x] = steps.splice(from, 1); steps.splice(to, 0, x); return steps;
}
const numbered = (st) => st.map((x, i) => `${i + 1}. ${x}`).join("; ");
const focusStep = (api, id) => api.dlg.querySelector(`#stp-${CSS.escape(id)}`)?.focus();
const add = (api, text) => { api.D().steps.push({ id: api.newId("s"), text, by: api.by() }); api.save(`Added: ${text}`); };

const stepsFlow = (k, meta) => ({ ...meta,
  lines(d, { first, q }) {
    const st = (d.steps ?? []).map((x) => x.text).filter(Boolean), out = [];
    const head = k === "call" ? `Call plan${d.who ? ` for ${d.who}` : ""}` : `Routine${d.when ? ` (${d.when.toLowerCase()})` : ""}`;
    if (st.length) out.push({ text: `${head}, in ${first}'s order: ${numbered(st)}.${k === "call" ? " No call made from the screen." : ""}`, back: `${k === "call" ? "Your call plan" : "Your routine"}: ${numbered(st)}.` });
    if (String(d.say ?? "").trim()) out.push({ them: true, text: `${first} wrote what to say first: ${q(d.say)}.`, back: `What you'll say first: ${q(d.say)}.` });
    return out;
  },
  view(d, { A, esc, field, area, chips }) {
    d.steps ??= []; const pick = A.stepPick, ideas = STEP_IDEAS[k].filter((x) => !d.steps.some((y) => y.text === x));
    return `${k === "call" ? `<div class="act-grid2">${field("call-who", "Who are you calling?", d.who ?? "", 'maxlength="60" placeholder="e.g. The GP surgery"')}</div>
        ${area("call-say", "What will you say first? (your words)", d.say ?? "", "e.g. Hello, my name is … I'm calling to book an appointment.")}`
      : `<div class="label">When?</div>${chips("rwhen", [["Morning", "Morning"], ["Evening", "Evening"]], d.when ?? "", "When is the routine")}`}
      <h2>Your steps, in order</h2>${d.steps.length ? `<p class="muted">${pick ? "Now tap where it should go." : "Tap a step, then tap where it should go. Or use the arrows, or drag."}</p>
      <ol class="act-steplist" id="act-steplist">${d.steps.map((x, i) => `<li draggable="true" data-i="${i}" class="${pick === x.id ? "picked" : ""}">
        <button type="button" class="act-stepb" id="stp-${esc(x.id)}" data-act="steptap" data-v="${esc(x.id)}" aria-pressed="${pick === x.id}">${i + 1}. ${esc(x.text)}</button>
        <button type="button" class="btn ghost sm" data-act="stepmv" data-v="${i}" data-s="-1" aria-label="Move ${esc(x.text)} up"${i ? "" : " disabled"}>↑</button>
        <button type="button" class="btn ghost sm" data-act="stepmv" data-v="${i}" data-s="1" aria-label="Move ${esc(x.text)} down"${i < d.steps.length - 1 ? "" : " disabled"}>↓</button>
        <button type="button" class="btn ghost sm" data-act="stepdel" data-v="${esc(x.id)}" aria-label="Remove ${esc(x.text)}">✕</button></li>`).join("")}</ol>` : '<p class="muted">Nothing yet. Pick from the ideas below, or write your own.</p>'}
      ${ideas.length ? `<div class="label">Ideas</div><div class="chips tap" role="group" aria-label="Step ideas">${ideas.map((x) => `<button type="button" class="chip" data-act="stepadd" data-v="${esc(x)}">+ ${esc(x)}</button>`).join("")}</div>` : ""}
      <div class="act-addrow">${field("step-own", "Your own step", "", 'maxlength="80"')}<button type="button" class="btn ghost" data-act="stepown">Add</button></div>
      ${k === "call" ? '<p class="muted act-small">This is a plan. Nothing is booked until the call is really made.</p>' : ""}`;
  },
  on: {
    rwhen: (v, b, api) => { const d = api.D(); d.when = d.when === v ? "" : v; api.save(); },
    stepadd: (v, b, api) => add(api, v),
    stepown: (v, b, api) => { const t = api.val("step-own"); if (!t) { api.say("Write the step first."); return api.dlg.querySelector("#step-own").focus(); } add(api, t); api.dlg.querySelector("#step-own")?.focus(); },
    stepdel: (v, b, api) => { const d = api.D(); d.steps = d.steps.filter((x) => x.id !== v); api.A.stepPick = ""; api.save("Removed."); },
    stepmv: (v, b, api) => { const s = api.D().steps, to = +v + +b.dataset.s; moveStep(s, +v, to); api.save(`Moved to ${to + 1}.`); focusStep(api, s[to].id); },
    steptap: (v, b, api) => { const s = api.D().steps, A = api.A; if (!A.stepPick || A.stepPick === v) { A.stepPick = A.stepPick === v ? "" : v; return api.draw(); }
      const to = s.findIndex((x) => x.id === v); moveStep(s, s.findIndex((x) => x.id === A.stepPick), to); A.stepPick = ""; api.save(`Moved to ${to + 1}.`); focusStep(api, s[to].id); },
  },
  input(t, d) { if (t.id === "call-say") d.say = t.value; else if (t.id === "call-who") d.who = t.value; else return false; return true; },
  // Optional drag: a step onto another step's place.
  wire(dlg, api) {
    dlg.querySelectorAll("#act-steplist [draggable]").forEach((li) => { li.ondragstart = (e) => e.dataTransfer.setData("text/plain", li.dataset.i); li.ondragover = (e) => e.preventDefault();
      li.ondrop = (e) => { e.preventDefault(); moveStep(api.D().steps, +e.dataTransfer.getData("text/plain"), +li.dataset.i); api.save(`Moved to ${+li.dataset.i + 1}.`); }; });
  },
});

export const call = stepsFlow("call", { title: "Plan a phone call", short: "Call plan", words: /\bcall|phone|appointment/i });
export const routine = stepsFlow("routine", { title: "Build a routine", short: "Routine", words: /routine|daily living|morning|evening/i });
