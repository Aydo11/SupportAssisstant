// Where does it hurt? Tap a body outline (or the list under it), say what it feels like and how long, ready to tell a
// doctor. No medical advice: the worker gets urgent help if it sounds serious (Services directory), or helps book the GP
// (a booking stays drafted until the worker confirms it). Then the appointment card (health-appt.js) can take over.
import { esc, list, chips, pairs, art, field, actionBox, clean, REFUSED, wireFlow } from "./kit.js";
import { gate, stopBtn, servicesFor, servicesView } from "./health-kit.js";

// [part, x%, y%] on the picture (it faces you, so their left is on the right). null = list only.
export const PARTS = [["Head", 50, 8], ["Chest", 50, 23], ["Tummy", 50, 37], ["Right arm", 22, 32], ["Left arm", 78, 32], ["Right hand", 14, 52], ["Left hand", 86, 52],
  ["Right leg", 38, 72], ["Left leg", 62, 72], ["Right foot", 36, 95], ["Left foot", 64, 95], ["Neck"], ["Back"], ["Mouth or teeth"], ["Skin"], ["All over"]];
export const FEELS = ["Sharp", "Dull ache", "Burning", "Throbbing", "Itchy", "Swollen", "Numb or tingly", "Stiff"];
export const LONG = ["Since today", "A few days", "About a week", "A few weeks", "Months or more"];
const NEXT = [["gp", "Book the GP"], ["pharmacy", "Ask a pharmacist"], ["urgent", "Get urgent help now"], ["wait", "Wait and see"]];
const BODY = `<svg viewBox="0 0 200 400" width="100%" height="100%" aria-hidden="true" focusable="false" fill="var(--c-sky-soft)" stroke="var(--ink-strong)" stroke-width="3" stroke-linejoin="round">
  <circle cx="100" cy="32" r="24"/><path d="M90 56h20v10H90z"/><path d="M68 66Q100 58 132 66L150 80 178 200 164 204 138 110 136 200 130 384H108L102 230H98L92 384H70L64 200 62 110 36 204 22 200 50 80Z"/></svg>`;
const key = (p) => p.toLowerCase().replace(/\W+/g, "-");
// What it feels like, their words (quoted exactly) and how long, for the card and the note.
const bits = (a = {}) => [a.feel?.length && list(a.feel.map((x) => x.toLowerCase())), a.words && `"${a.words}"`, a.long?.toLowerCase()].filter(Boolean).join(", ");

export const bodyMap = {
  id: "body-map",
  title: "Where does it hurt?",
  short: "Body map",
  private: true,
  discreet: "A private check-in",
  card: { art: art(`<circle cx="48" cy="18" r="9" fill="var(--c-sky-soft)"/><path d="M36 32h24l6 26h-8l-2 30H40l-2-30h-8z" fill="var(--c-sky-soft)"/><circle cx="52" cy="44" r="5" fill="var(--red)" stroke="none"/>`),
    line: "Tap where it hurts and how it feels, ready to tell a doctor." },
  words: /pain|hurt|ache|sore|injur|physical|symptom|\bgp\b|doctor|health/i,
  init: () => ({ ok: "", parts: [], about: {}, next: "", actions: [] }),

  view(s, ctx) {
    if (s.ok !== "yes") return gate(s, "fl-body", "This is private and optional. We'll mark where it hurts, so it's easier to tell a doctor.");
    const card = s.parts.map((p) => [p, bits(s.about[p])]);
    return `<div tabindex="-1" class="fl fl-body">
      <section class="fl-next" aria-labelledby="bm-w"><h3 id="bm-w">For the worker</h3><p class="fl-small">If this sounds serious, get urgent help now. Don't wait for a GP appointment. Don't give medical advice.</p></section>
      <h2>Where does it hurt?</h2><p class="muted">Tap the picture or the list. The picture faces you, so your left is on the right.</p>
      <div style="position:relative;width:min(220px,70vw);aspect-ratio:1/2;margin:0 auto">${BODY}
        ${PARTS.filter((p) => p[1]).map(([p, x, y]) => `<button type="button" data-k="part" data-v="${esc(p)}" aria-pressed="${s.parts.includes(p)}" aria-label="${esc(p)}" title="${esc(p)}"
          style="position:absolute;left:${x}%;top:${y}%;transform:translate(-50%,-50%);width:44px;height:44px;border-radius:50%;cursor:pointer;border:3px solid var(--ink-strong);background:${s.parts.includes(p) ? "var(--red)" : "var(--card)"}"></button>`).join("")}</div>
      ${chips("part", pairs(PARTS.map(([p]) => p)), s.parts, "Where it hurts")}
      ${s.parts.length ? `<ol class="fl-tiles">${s.parts.map((p) => { const a = s.about[p] ?? {}, id = key(p);
        return `<li class="fl-tile"><h3>${esc(p)}</h3><div class="label">What does it feel like?</div>${chips(`feel:${p}`, pairs(FEELS), a.feel ?? [], `${p}: what it feels like`)}
          ${field(`bm-words-${id}`, "In your words (optional)", a.words ?? "", 'maxlength="100" placeholder="e.g. Like a knife when I bend"')}
          <div class="label">How long has it been?</div>${chips(`long:${p}`, pairs(LONG), a.long ?? "", `${p}: how long`)}</li>`; }).join("")}</ol>
        <div class="fl-apptcard"><h2>For the doctor</h2><dl>${card.map(([p, t]) => `<div><dt>${esc(p)}</dt><dd>${esc(t || "–")}</dd></div>`).join("")}</dl></div>
        <h2>What next?</h2>${chips("next", NEXT, s.next, "What next")}
        ${s.next === "gp" ? actionBox("act-gp", { what: `Book a GP appointment about ${list(s.parts.map((p) => p.toLowerCase()))}`, kind: "booking", who: "tenant" }) + '<p class="muted fl-small">Then use "Get ready for an appointment" to make a card.</p>' : ""}
        ${s.next === "pharmacy" ? actionBox("act-ph", { what: "Ask a pharmacist about it", who: "tenant" }) : ""}
        ${s.next === "urgent" ? `${servicesView(servicesFor(ctx, "physical"), "Nothing for health in the Services directory yet. Your worker can ask a manager to add the local services.")}${actionBox("act-urg", { what: "Get urgent help today", kind: "contact", who: "worker" })}` : ""}` : ""}
      <p class="muted fl-small">This is not medical advice. It helps you tell a doctor or nurse.</p>
      ${stopBtn}
    </div>`;
  },
  on(k, v, s, ctx, el) {
    const toggle = (a = []) => (a.includes(v) ? a.filter((x) => x !== v) : [...a, v]);
    if (k === "ok") return (s.ok = v), true;
    if (k === "next") return (s.next = s.next === v ? "" : v), true;
    if (k === "part") { if (!PARTS.some(([p]) => p === v)) return; s.parts = toggle(s.parts); if (!s.parts.includes(v)) delete s.about[v]; return true; }
    const p = k.startsWith("feel:") || k.startsWith("long:") ? k.slice(5) : k.startsWith("bm-words-") ? s.parts.find((x) => key(x) === k.slice(9)) : "";
    if (!p || !s.parts.includes(p)) return;
    const a = (s.about[p] ??= {});
    if (k.startsWith("feel:")) return (a.feel = toggle(a.feel)), true;
    if (k.startsWith("long:")) return (a.long = a.long === v ? "" : v), true;
    const t = clean(v, 100);
    if (t === null) { el.value = ""; return REFUSED; }
    return (a.words = t), true;
  },
  wire(root, s, ctx) { wireFlow(root, bodyMap, s, ctx); },
  lines(s) {
    if (s.ok === "no") return [{ text: "Chose not to do the body map today.", who: "tenant", ref: "body-map" }];
    if (s.ok !== "yes" || !s.parts.length) return [];
    const out = [{ text: `Where it hurts, in their words: ${s.parts.map((p) => `${p.toLowerCase()}${bits(s.about[p]) ? ` (${bits(s.about[p])})` : ""}`).join("; ")}.`, who: "tenant", ref: "body-map" }];
    if (s.next) out.push({ text: `Next: ${({ gp: "book the GP", pharmacy: "ask a pharmacist", urgent: "get urgent help now", wait: "they chose to wait and see" })[s.next]}.`, who: s.next === "urgent" ? "both" : "tenant", ref: "body-map" });
    for (const a of s.actions ?? []) out.push(a.kind ? { text: `${a.what}: drafted, not done until the worker confirms it.`, who: a.who, status: "drafted", ref: "body-map" } : { text: `Agreed: ${a.what}.`, who: a.who, ref: "body-map" });
    return out;
  },
  nextUp(s) {
    if (s.ok !== "yes") return s.ok === "no" ? "Nothing today. Ask again another time." : "Ask if they'd like to show where it hurts.";
    if (!s.parts.length) return "Tap where it hurts.";
    const gap = s.parts.find((p) => !s.about[p]?.long);
    if (gap) return `Ask how long the ${gap.toLowerCase()} has hurt.`;
    if (!s.next) return "Agree what to do next.";
    return s.next === "gp" ? "Make an appointment card for the GP." : "Done. Agree how they'll keep the card for the doctor.";
  },
};
