// Is my home safe? (TEN-07). A walk-round together: smoke alarm, ways out, locks, heaters, electrics, damp. Each is "OK",
// "Not OK" or "Not sure", plus how safe home feels (their feeling, never a score). Anything not OK or not sure is flagged
// for the worker to report the same day (safeguarding reviews: report fire risks the same day), drafted until confirmed.
import { esc, list, chips, art, field, actionBox, clean, REFUSED, wireFlow } from "./kit.js";
import { noteBox, draftLines, lc } from "./safety-kit.js";

// [id, the check in plain words, how to check it]
export const CHECKS = [["alarm", "Smoke alarm", "Press the test button. Does it beep?"], ["exits", "Ways out", "Are the hall, stairs and doors clear, so you could get out fast?"],
  ["locks", "Doors and windows", "Do they shut and lock properly?"], ["heaters", "Heaters", "Is the space round each heater clear, with nothing on it?"],
  ["electrics", "Plugs and wires", "Do they look OK, with no burn marks and not lots of plugs in one socket?"], ["damp", "Damp or mould", "Are the walls dry, with no black marks or musty smell?"]];
const ANS = [["ok", "OK"], ["notok", "Not OK"], ["unsure", "Not sure"]];
const FEEL = [["safe", "Safe"], ["worried", "A bit worried"], ["unsafe", "Not safe"]];
export const flagged = (s) => CHECKS.filter(([id]) => s.ans[id] === "notok" || s.ans[id] === "unsure");
const named = (s, c) => `${lc(c[1])}${s.ans[c[0]] === "unsure" ? " (not sure)" : ""}${s.where[c[0]] ? ` ("${s.where[c[0]]}")` : ""}`;

export const homeSafe = {
  id: "home-safe",
  title: "Is my home safe?",
  short: "Home safety check",
  card: { art: art(`<path d="M14 20h68" /><path d="M30 20v6a18 8 0 0 0 36 0v-6" fill="var(--card)"/><circle cx="48" cy="28" r="3" fill="var(--red)" stroke="none"/><path d="M36 48q12 8 24 0M30 58q18 12 36 0" stroke="var(--c-teal)"/>`),
    line: "Walk round your home together and check it's safe from fire and damage." },
  words: /fire|smoke|alarm|hazard|unsafe|safe home|damp|mould|electric|heater|home safety/i,
  init: () => ({ ans: {}, where: {}, feel: "", actions: [] }),

  view(s) {
    const f = flagged(s);
    return `<div tabindex="-1" class="fl fl-homesafe">
      <p class="fl-lead">Let's walk round your home together. Check each thing. If there's a fire or you smell gas, get out and call for help now.</p>
      <ol class="fl-tiles">${CHECKS.map(([id, w, how]) => `<li class="fl-tile${s.ans[id] === "notok" ? " is-help" : ""}"><h3>${esc(w)}</h3><p class="muted fl-small">${esc(how)}</p>
        ${chips(`ans:${id}`, ANS, s.ans[id] ?? "", w)}
        ${s.ans[id] === "notok" || s.ans[id] === "unsure" ? field(`hs-where-${id}`, "Where, or what's wrong? (optional)", s.where[id] ?? "", 'maxlength="80"') : ""}</li>`).join("")}</ol>
      <h2>How safe does your home feel?</h2>${chips("feel", FEEL, s.feel, "How safe does your home feel?")}
      ${s.feel === "unsafe" ? '<p class="fl-small"><b>For the worker:</b> ask what makes it feel unsafe. If it\'s about a person, follow Valor\'s safeguarding procedure today.</p>' : ""}
      ${f.length ? `<section class="fl-next" aria-labelledby="hs-w"><h3 id="hs-w">For the worker</h3>
        <p class="fl-small">Report these today through Valor's repair and fire safety process: ${esc(list(f.map((c) => named(s, c))))}. Don't wait for the next visit.</p>
        ${actionBox("act-hs", { what: `Report today: ${list(f.map((c) => named(s, c)))}`, kind: "contact", who: "worker", label: "Add the report" })}</section>` : ""}
      ${noteBox(homeSafe.lines(s))}
    </div>`;
  },
  on(k, v, s, ctx, el) {
    if (k === "feel" && FEEL.some(([x]) => x === v)) return (s.feel = s.feel === v ? "" : v), true;
    const id = k.startsWith("ans:") ? k.slice(4) : k.startsWith("hs-where-") ? k.slice(9) : "";
    if (!CHECKS.some(([c]) => c === id)) return;
    if (k.startsWith("ans:") && ANS.some(([x]) => x === v)) { s.ans[id] = s.ans[id] === v ? "" : v; if (s.ans[id] !== "notok" && s.ans[id] !== "unsure") delete s.where[id]; return true; }
    if (k.startsWith("hs-where-")) { const t = clean(v, 80); if (t === null) { el.value = ""; return REFUSED; } return (s.where[id] = t), true; }
  },
  wire(root, s, ctx) { wireFlow(root, homeSafe, s, ctx); },
  lines(s) {
    const ref = "home-safe", ok = CHECKS.filter(([id]) => s.ans[id] === "ok"), f = flagged(s), out = [];
    if (ok.length || f.length) out.push({ text: `Home safety check done together.${ok.length ? ` OK: ${list(ok.map((c) => lc(c[1])))}.` : ""}`, who: "both", ref });
    if (f.length) out.push({ text: `Flagged to report the same day: ${list(f.map((c) => named(s, c)))}.`, who: "both", ref });
    if (s.feel) out.push({ text: `How safe home feels to them: ${lc(FEEL.find(([x]) => x === s.feel)[1])}.`, who: "tenant", ref });
    return [...out, ...draftLines(s, ref)];
  },
  nextUp(s) {
    const gap = CHECKS.find(([id]) => !s.ans[id]);
    if (gap) return `Check: ${lc(gap[1])}.`;
    if (flagged(s).length && !(s.actions ?? []).some((a) => a.kind)) return "Worker: add the report and send it today.";
    return s.feel ? "Done. Read back what goes in the note." : "Ask how safe home feels.";
  },
};
