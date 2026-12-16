// MOV-01 "Am I ready to move on?": tick five areas sorted / not yet / not sure, say what's left, and agree a move-on plan.
// No score and no verdict: the card just lists what's sorted and what's left. Housing options only from the Services
// directory, drafted until the worker confirms it.
import { esc, list, chips, art, field, actionBox, clean, REFUSED, wireFlow } from "./kit.js";
import { noteBox, fitting, kindOf, draftLines, lc } from "./safety-kit.js";

export const AREAS = [["money", "Money", "Paying rent and bills on my own"], ["id", "ID and documents", "Passport or ID, bank card, proof of address"],
  ["health", "Health", "Signed up with a GP and a dentist"], ["skills", "Skills", "Cooking, cleaning, shopping, sorting post"], ["support", "Support", "People and services I can call on after I move"]];
const STATE = [["sorted", "Sorted"], ["notyet", "Not yet"], ["unsure", "Not sure"]];
const TILE = { sorted: "have", notyet: "need", unsure: "unsure" };

export const moveOn = {
  id: "move-on",
  title: "Am I ready to move on?",
  short: "Ready to move on?",
  card: { art: art(`<rect x="24" y="14" width="48" height="70" rx="2" fill="var(--c-teal-soft)"/><path d="M24 14l26 8v70l-26-8z" fill="var(--card)"/><circle cx="44" cy="52" r="3"/><path d="M76 40l10 8-10 8M60 48h26"/>`),
    line: "Check what's sorted and what's left before moving on." },
  words: /move.?on|moving on|own (flat|tenancy|place)|independent|ready to move|leav(e|ing) (here|the project)/i,
  init: () => ({ areas: {}, left: {}, svc: "", actions: [] }),

  view(s, ctx = {}) {
    const svcs = fitting(ctx.services, "housing"), svc = svcs.find((x) => x.id === s.svc), is = (p) => AREAS.filter(([k]) => s.areas[k] === p), todo = AREAS.filter(([k]) => ["notyet", "unsure"].includes(s.areas[k]));
    return `<div tabindex="-1" class="fl">
      <p class="fl-lead">Go through each one together. There's no pass or fail. It's to see what's left to sort.</p>
      <ul class="fl-tiles">${AREAS.map(([k, w, hint]) => { const p = s.areas[k] ?? "";
        return `<li class="fl-tile${p ? ` is-${TILE[p]}` : ""}"><h3>${esc(w)}</h3><p class="muted fl-small">${esc(hint)}</p>${chips(`area:${k}`, STATE, p, w)}
          ${p === "notyet" || p === "unsure" ? field(`mo-${k}`, "What's left? (your words)", s.left[k] ?? "", 'maxlength="120"') : ""}</li>`; }).join("")}</ul>
      ${Object.values(s.areas).some(Boolean) ? `<section class="fl-apptcard" aria-labelledby="mo-card"><h2 id="mo-card">My move-on card</h2><dl>
        <div><dt>Sorted</dt><dd>${esc(list(is("sorted").map(([, w]) => w)) || "Nothing yet")}</dd></div>
        <div><dt>Still to sort</dt><dd>${todo.length ? esc(list(todo.map(([k, w]) => `${w}${s.left[k] ? ` (${s.left[k]})` : ""}`))) : "Nothing"}</dd></div></dl></section>
        <h2>Our move-on plan</h2>${actionBox("act-mo", { what: todo.length ? `Sort out: ${list(todo.map(([, w]) => lc(w)))}` : "Agree a move-on plan", who: "both" })}
        <h2>Housing options</h2>${svcs.length ? `<p class="muted fl-small">From the Services directory.</p>${chips("svc", svcs.map((x) => [x.id, x.name]), s.svc, "Housing options")}`
          : '<p class="muted">Nothing for this in the Services directory yet. Your worker can ask a manager to add the local one.</p>'}
        ${svc ? actionBox("act-mo-svc", { what: `Talk to ${svc.name} about moving on`, kind: kindOf(svc), who: "both" }) : ""}` : ""}
      ${noteBox(moveOn.lines(s))}
    </div>`;
  },
  on(k, v, s, ctx = {}, el) {
    const [what, a] = k.split(":");
    if (what === "area" && AREAS.some(([x]) => x === a) && STATE.some(([x]) => x === v)) { s.areas[a] = s.areas[a] === v ? "" : v; if (s.areas[a] === "sorted" || !s.areas[a]) delete s.left[a]; return true; }
    if (k.startsWith("mo-") && AREAS.some(([x]) => x === k.slice(3))) { const t = clean(v, 120); if (t === null) { el.value = ""; return REFUSED; } return (s.left[k.slice(3)] = t), true; }
    if (k === "svc") { if (!fitting(ctx.services, "housing").some((x) => x.id === v)) return; return (s.svc = s.svc === v ? "" : v), true; }
  },
  wire(root, s, ctx) { wireFlow(root, moveOn, s, ctx); },
  lines(s) {
    const out = [], ref = "move-on", sorted = AREAS.filter(([k]) => s.areas[k] === "sorted");
    if (sorted.length) out.push({ text: `Sorted for moving on: ${list(sorted.map(([, w]) => lc(w)))}.`, who: "tenant", ref });
    for (const [k, w] of AREAS.filter(([k]) => ["notyet", "unsure"].includes(s.areas[k])))
      out.push({ text: `${w}: ${s.areas[k] === "notyet" ? "not sorted yet" : "not sure"}.${s.left[k] ? ` What's left, in their words: "${s.left[k]}"` : ""}`, who: "tenant", ref: `${ref}:${k}` });
    out.push(...draftLines(s, ref));
    return out;
  },
  nextUp(s) {
    const a = AREAS.find(([k]) => !s.areas[k]);
    if (a) return `Check: ${lc(a[1])}.`;
    return (s.actions ?? []).length ? "Read back what goes in the note." : "Agree the move-on plan.";
  },
};
