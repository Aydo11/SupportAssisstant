// MH-04 Sort my worries: the tenant writes each worry on a card and puts it in a box ("I can do something", "Someone can
// help", "Out of my hands"), then picks one worry and one small step. Private and optional; nothing is scored. Talking
// support only from the Services directory (topic "mental"), drafted until the worker confirms it.
import { esc, chips, art, field, actionBox, clean, REFUSED, wireFlow } from "./kit.js";
import { gate, stopBtn, safeguardView, safeguardLine } from "./health-kit.js";
import { noteBox, fitting, kindOf, draftLines } from "./safety-kit.js";

export const BOXES = [["me", "I can do something"], ["help", "Someone can help"], ["out", "Out of my hands"]];
const MAX = 8;
const q = (t) => `"${t}"`;

export const sortWorries = {
  id: "sort-worries",
  title: "Sort my worries",
  short: "Sort my worries",
  private: true,
  discreet: "A private plan",
  card: { art: art(`<rect x="8" y="50" width="24" height="30" rx="3" fill="var(--c-green-soft)"/><rect x="36" y="50" width="24" height="30" rx="3" fill="var(--c-sky-soft)"/><rect x="64" y="50" width="24" height="30" rx="3" fill="var(--c-pink-soft)"/><path d="M6 44h28M34 44h28M62 40l26-6"/>`),
    line: "Put your worries in boxes, then pick one small step for one." },
  words: /worr|anxi|overwhelm|stress|panic|too much|can't cope|mental/i,
  init: () => ({ ok: "", worries: [], pick: "", step: "", svc: "", actions: [] }),

  view(s, ctx = {}) {
    if (s.ok !== "yes") return gate(s, "fl-worry", "This is private and optional. We'll write your worries down and sort them into boxes. Only what you want to.");
    const svcs = fitting(ctx.services, "mental"), svc = svcs.find((x) => x.id === s.svc), canAct = s.worries.filter((w) => w.box === "me" || w.box === "help"), pick = s.worries.find((w) => w.id === s.pick);
    return `<div tabindex="-1" class="fl fl-worry">
      <p class="fl-lead">Write one worry at a time. Then pick a box for it. Short is fine.</p>
      ${s.worries.length < MAX ? `${field("mw-worry", `A worry (${s.worries.length} of ${MAX})`, "", 'maxlength="80" data-enter="add"')}<button type="button" class="btn ghost" data-k="add" data-v="">Add worry</button>` : `<p class="muted">That's ${MAX}. Sort these first.</p>`}
      ${s.worries.length ? `<ul class="fl-tiles">${s.worries.map((w) => `<li class="fl-tile${w.box === "me" ? " is-have" : w.box === "help" ? " is-need" : w.box === "out" ? " is-unsure" : ""}"><h3>${esc(w.text)}</h3>
        ${chips(`box:${w.id}`, BOXES, w.box, `${w.text}: which box?`)}
        <button type="button" class="btn ghost sm" data-k="del" data-v="${esc(w.id)}" aria-label="Remove ${esc(w.text)}">Remove</button></li>`).join("")}</ul>` : ""}
      ${s.worries.some((w) => w.box === "out") ? '<p class="muted fl-small">Some things really are out of our hands. It is OK to put those down for now.</p>' : ""}
      ${canAct.length ? `<h2>Pick one to work on</h2>${chips("pick", canAct.map((w) => [w.id, w.text]), s.pick, "Pick one worry to work on")}` : ""}
      ${pick ? `${field("mw-step", "One small thing that could help (your words)", s.step, 'maxlength="120" placeholder="e.g. Ring the council on Monday with my worker"')}
        ${s.step ? actionBox("act-mw", { what: s.step, who: pick.box === "help" ? "both" : "tenant" }) : ""}
        ${pick.box === "help" ? `<h2>Talking support</h2>${svcs.length ? `<p class="muted fl-small">From the Services directory. Only if you want it.</p>${chips("svc", svcs.map((x) => [x.id, x.name]), s.svc, "Talking support")}`
          : '<p class="muted">Nothing for this in the Services directory yet. Your worker can ask a manager to add the local one.</p>'}
          ${svc ? actionBox("act-mw-svc", { what: `Contact ${svc.name}`, kind: kindOf(svc), who: "both" }) : ""}` : ""}` : ""}
      ${s.worries.length ? safeguardView(s, "their safety, from these worries") : ""}
      ${noteBox(sortWorries.lines(s))}
      <p class="muted fl-small">This is not medical advice. If you feel unsafe, tell your worker now.</p>
      ${stopBtn}
    </div>`;
  },
  on(k, v, s, ctx = {}, el, root) {
    if (k === "ok") return (s.ok = v), true;
    if (k === "safeguard") return (s.safeguard = s.safeguard === v ? "" : v), true;
    if (k === "add") {
      if (s.worries.length >= MAX) return `${MAX} at most. Sort these first.`;
      const t = clean(root.querySelector("#mw-worry")?.value, 80);
      if (t === null) return REFUSED;
      if (!t) return "Type the worry first.";
      s.worries.push({ id: `w${Date.now().toString(36)}${s.worries.length}`, text: t, box: "" });
      return "Added. Now pick a box for it.";
    }
    if (k === "del") { s.worries = s.worries.filter((w) => w.id !== v); if (s.pick === v) (s.pick = ""), (s.step = ""), (s.svc = ""); return "Removed."; }
    if (k.startsWith("box:")) {
      const w = s.worries.find((x) => x.id === k.slice(4));
      if (!w || !BOXES.some(([b]) => b === v)) return;
      w.box = w.box === v ? "" : v;
      if (s.pick === w.id && (w.box === "out" || !w.box)) (s.pick = ""), (s.step = ""), (s.svc = "");
      return true;
    }
    if (k === "pick") { if (!s.worries.some((w) => w.id === v && w.box && w.box !== "out")) return; s.pick = s.pick === v ? "" : v; s.step = ""; s.svc = ""; return true; }
    if (k === "mw-step") { const t = clean(v, 120); if (t === null) { el.value = ""; return REFUSED; } return (s.step = t), true; }
    if (k === "svc") { if (!fitting(ctx.services, "mental").some((x) => x.id === v)) return; return (s.svc = s.svc === v ? "" : v), true; }
  },
  wire(root, s, ctx) { wireFlow(root, sortWorries, s, ctx); },
  lines(s) {
    const ref = "sort-worries";
    if (s.ok === "no") return [{ text: "Chose not to sort worries today.", who: "tenant", ref }];
    if (s.ok !== "yes") return [];
    const out = [], sorted = BOXES.map(([b, w]) => [w, s.worries.filter((x) => x.box === b)]).filter(([, a]) => a.length);
    if (sorted.length) out.push({ text: `Sorted their worries, in their words: ${sorted.map(([w, a]) => `${w.toLowerCase()}: ${a.map((x) => q(x.text)).join(", ")}`).join("; ")}.`, who: "tenant", ref });
    const pick = s.worries.find((w) => w.id === s.pick);
    if (pick) out.push({ text: `Chose to work on: ${q(pick.text)}.${s.step ? ` One small step, in their words: ${q(s.step)}.` : ""}`, who: "tenant", ref });
    out.push(...draftLines(s, ref));
    return [...out, ...(s.worries.length ? safeguardLine(s, ref) : [])];
  },
  nextUp(s) {
    if (s.ok !== "yes") return s.ok === "no" ? "Nothing today. Ask again another time." : "Ask if they'd like to sort their worries.";
    if (!s.worries.length) return "Write down one worry.";
    if (s.worries.some((w) => !w.box)) return "Pick a box for each worry.";
    if (!s.pick) return s.worries.some((w) => w.box !== "out") ? "Pick one worry to work on." : "All out of their hands. Ask what helps them let go for now.";
    if (!s.step) return "Find one small step for it.";
    return s.safeguard ? "Read back what goes in the note." : "Worker: tick the safeguarding step.";
  },
};
