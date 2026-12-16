// DLS-05 "Get there on my own": a trip card built step by step (where, how, the steps in the tenant's words, what to
// take, what to do if it goes wrong), and practice runs ticked off with the date, from "with my worker" to "on my own".
// No real fares or times: the card says to check them before going.
import { esc, list, chips, pairs, art, field, clean, REFUSED, wireFlow } from "./kit.js";
import { noteBox, lc } from "./safety-kit.js";
import { printOut, printRow } from "./strengths.js";

export const HOW = ["Walk", "Bus", "Train", "Tram"];
export const STEP_IDEAS = ["Check the times before I leave", "Walk to the stop", "Check the bus number or platform", "Pay or show my ticket", "Watch for my stop", "Press the bell", "Walk the last bit", "Text when I get there"];
export const TAKE = ["Phone, charged", "Ticket, pass or fare money", "Keys", "This trip card", "The address written down", "Water", "Headphones"];
export const WRONG = [["late", "The bus or train is late or doesn't come", "e.g. Wait 20 minutes, then ask staff or text my worker"], ["lost", "I get lost", "e.g. Go into a shop and ask, or use the map on my phone"],
  ["missed", "I miss my stop", "e.g. Get off at the next one and go back"], ["phone", "My phone dies", "e.g. Keep the address on paper"],
  ["panic", "I feel panicky or worried", "e.g. Sit down, breathe slowly, listen to music"], ["ticket", "I lose my ticket or money", "e.g. Tell the driver or staff"]];
export const PRACTICE = [["with", "With my worker"], ["near", "My worker nearby"], ["meet", "On my own, met at the end"], ["alone", "On my own"]];
const WENT = [["good", "Went well"], ["ok", "OK"], ["hard", "Hard"]];
const today = () => new Date().toISOString().slice(0, 10);
const day = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export const getThere = {
  id: "get-there",
  title: "Get there on my own",
  short: "Get there",
  card: { art: art(`<rect x="16" y="18" width="64" height="54" rx="8" fill="var(--c-sky-soft)"/><path d="M16 46h64M28 18v28M68 18v28"/><circle cx="30" cy="78" r="6" fill="var(--card)"/><circle cx="66" cy="78" r="6" fill="var(--card)"/>`),
    line: "Plan a bus or train trip step by step, then practise it." },
  words: /travel|bus|train|tram|journey|get there|on my own|lost|transport|isolat/i,
  init: () => ({ to: "", how: [], steps: [], take: [], wrong: {}, runs: [], printed: false }),

  view(s) {
    const bad = WRONG.filter(([k]) => k in s.wrong);
    return `<div tabindex="-1" class="fl fl-trip">
      <p class="fl-lead">Make a trip card together. Then practise the trip, a bit more on your own each time.</p>
      <div class="fl-appt-grid"><section class="fl-appt-ask" aria-labelledby="gt-make"><h2 id="gt-make" class="sr">Make the trip card</h2>
        ${field("gt-to", "Where are you going?", s.to, 'maxlength="60" placeholder="e.g. The college on Elm Road"')}
        <div class="label">How?</div>${chips("how", pairs(HOW), s.how, "How will you get there?")}
        <p class="muted fl-small">Check the fare and times before you go. We don't show real fares or times here.</p>
        <h3>The steps</h3><p class="muted fl-small">Tap an idea or write your own. Put them in order.</p>
        ${chips("idea", pairs(STEP_IDEAS), [], "Step ideas")}
        ${field("gt-step", "A step in your words", "", 'maxlength="80" data-enter="addstep" placeholder="e.g. Get the 8 from outside the chip shop"')}<button type="button" class="btn ghost" data-k="addstep" data-v="">Add the step</button>
        <h3>What to take</h3>${chips("take", pairs(TAKE), s.take, "What to take")}
        <h3>What if it goes wrong?</h3><p class="muted fl-small">Tap the ones that worry you, then say what you'll do.</p>
        ${chips("wrong", WRONG.map(([k, w]) => [k, w]), Object.keys(s.wrong), "What could go wrong?")}
        ${bad.map(([k, w, eg]) => field(`gt-w-${k}`, `${w}: what I'll do`, s.wrong[k], `maxlength="100" placeholder="${esc(eg)}"`)).join("")}</section>
      <section class="fl-apptcard" aria-labelledby="gt-card"><h2 id="gt-card">My trip card</h2><dl>
        <div><dt>Going to</dt><dd>${esc(s.to || "–")}</dd></div><div><dt>How</dt><dd>${esc(list(s.how) || "–")}</dd></div>
        <div><dt>Take</dt><dd>${esc(list(s.take.map(lc)) || "–")}</dd></div></dl>
        ${s.steps.length ? `<ol class="fl-list">${s.steps.map((t, i) => `<li>${esc(t)} <span class="row">${i ? `<button type="button" class="btn ghost sm" data-k="up" data-v="${i}" aria-label="Move step ${i + 1} up">Up</button>` : ""}<button type="button" class="btn ghost sm" data-k="delstep" data-v="${i}" aria-label="Remove step ${i + 1}">Remove</button></span></li>`).join("")}</ol>` : '<p class="muted">No steps yet.</p>'}
        ${bad.length ? `<h3>If it goes wrong</h3><ul class="fl-list">${bad.map(([k, w]) => `<li><b>${esc(w)}:</b> ${esc(s.wrong[k] || "decide what to do")}</li>`).join("")}</ul>` : ""}
        <div class="row fl-row"><button type="button" class="btn ghost" data-k="print" data-v="">Print or save my trip card</button></div>${printRow}</section></div>
      <section class="fl-next" aria-labelledby="gt-prac"><h2 id="gt-prac">Practice runs</h2><p class="muted fl-small">Tick one off each time you do it. Go at your own pace: you can stay on a step as long as you like.</p>
        <ul class="fl-steps">${PRACTICE.map(([k, w]) => { const done = s.runs.filter((r) => r.k === k);
          return `<li class="fl-step${done.length ? " is-done" : ""}"><p><b>${esc(w)}</b>${done.length ? ` · done ${done.length} time${done.length > 1 ? "s" : ""} (${esc(done.map((r) => `${day(r.date)}${r.went ? `, ${WENT.find(([x]) => x === r.went)[1].toLowerCase()}` : ""}`).join("; "))})` : ""}</p>
            <button type="button" class="btn ghost sm" data-k="run" data-v="${k}">Done today</button></li>`; }).join("")}</ul>
        ${s.runs.length ? `<div class="label">How did today's run go?</div>${chips("went", WENT, s.runs.at(-1).went ?? "", "How did it go?")}` : ""}</section>
      ${noteBox(getThere.lines(s))}
    </div>`;
  },
  on(k, v, s, ctx, el, root) {
    const text = (key, max, set) => { const t = clean(v, max); if (t === null) { el.value = ""; return REFUSED; } return set(t), true; };
    if (k === "gt-to") return text("to", 60, (t) => (s.to = t));
    if (k === "how" && HOW.includes(v)) return (s.how = s.how.includes(v) ? s.how.filter((x) => x !== v) : [...s.how, v]), true;
    if (k === "take" && TAKE.includes(v)) return (s.take = s.take.includes(v) ? s.take.filter((x) => x !== v) : [...s.take, v]), true;
    if (k === "idea" && STEP_IDEAS.includes(v)) return s.steps.push(v), `Added step ${s.steps.length}.`;
    if (k === "addstep") { const t = clean(root?.querySelector("#gt-step")?.value, 80); if (t === null) return REFUSED; if (!t) return "Type the step first."; return s.steps.push(t), `Added step ${s.steps.length}.`; }
    if (k === "delstep") return s.steps.splice(Number(v), 1), "Removed.";
    if (k === "up") { const i = Number(v); if (!(i > 0 && i < s.steps.length)) return; [s.steps[i - 1], s.steps[i]] = [s.steps[i], s.steps[i - 1]]; return `Moved to step ${i}.`; }
    if (k === "wrong" && WRONG.some(([w]) => w === v)) { if (v in s.wrong) delete s.wrong[v]; else s.wrong[v] = ""; return true; }
    if (k.startsWith("gt-w-") && k.slice(5) in s.wrong) return text("", 100, (t) => (s.wrong[k.slice(5)] = t));
    if (k === "run" && PRACTICE.some(([p]) => p === v)) return s.runs.push({ k: v, date: today() }), "Ticked off. Well done.";
    if (k === "went" && s.runs.length) { const r = s.runs.at(-1); return (r.went = r.went === v ? "" : v), true; }
    if (k === "print") {
      const bad = WRONG.filter(([x]) => x in s.wrong);
      printOut("My trip card", `<h1>My trip card</h1><p><b>Going to:</b> ${esc(s.to)}</p><p><b>How:</b> ${esc(list(s.how))}</p><ol>${s.steps.map((t) => `<li>${esc(t)}</li>`).join("")}</ol>
        <p><b>Take:</b> ${esc(list(s.take.map(lc)))}</p>${bad.map(([x, w]) => `<p><b>${esc(w)}:</b> ${esc(s.wrong[x])}</p>`).join("")}<p>Check the fare and times before you go.</p>`);
      return (s.printed = true), "Printing. Choose Save as PDF to keep it on your phone.";
    }
  },
  wire(root, s, ctx) { wireFlow(root, getThere, s, ctx); },
  lines(s) {
    const out = [], ref = "get-there", bad = WRONG.filter(([k]) => k in s.wrong);
    if (s.to || s.how.length) out.push({ text: `Trip planned${s.to ? ` to "${s.to}"` : ""}${s.how.length ? `, by ${list(s.how.map(lc))}` : ""}.`, who: "tenant", ref });
    if (s.steps.length) out.push({ text: `Steps, in order: ${s.steps.map((t, i) => `${i + 1}. ${t}`).join("; ")}.`, who: "tenant", ref });
    if (s.take.length) out.push({ text: `Taking: ${list(s.take.map(lc))}.`, who: "tenant", ref });
    if (bad.length) out.push({ text: `If it goes wrong: ${bad.map(([k, w]) => `${lc(w)}: ${s.wrong[k] ? `"${s.wrong[k]}"` : "not decided yet"}`).join("; ")}.`, who: "tenant", ref });
    for (const r of s.runs) out.push({ text: `Practice run on ${day(r.date)}: ${lc(PRACTICE.find(([k]) => k === r.k)[1])}${r.went ? `, ${WENT.find(([x]) => x === r.went)[1].toLowerCase()}` : ""}.`, who: "both", ref: `${ref}:practice` });
    if (s.printed) out.push({ text: "Chose to print or save the trip card.", who: "tenant", ref });
    return out;
  },
  nextUp(s) {
    if (!s.to) return "Say where they want to get to.";
    if (!s.steps.length) return "Add the steps of the trip.";
    if (!Object.keys(s.wrong).length) return "Plan what to do if it goes wrong.";
    return s.runs.length ? "Agree the next practice run." : "Do the first practice run together.";
  },
};
