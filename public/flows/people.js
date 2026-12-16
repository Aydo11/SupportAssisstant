// My people: the people in the tenant's life on three rings (close, OK, not good for me right now), and one they'd like to
// see more of and one less. A strengths-based map in their words. They add only who they want; first names are enough.
import { esc, list, chips, art, field, clean, REFUSED, wireFlow } from "./kit.js";

export const RINGS = [["close", "Close to me"], ["ok", "OK"], ["not", "Not good for me right now"]];
const MAX = 12;
// The picture at the top: three rings, one dot per person on their ring. No text, so it is hidden from screen readers.
const target = (s) => {
  const R = { close: 14, ok: 28, not: 42 }, start = { close: -1.57, ok: -0.9, not: -0.3 }, dots = [];
  for (const [k] of RINGS) s.people.filter((p) => p.ring === k).forEach((p, i, a) => {
    const t = (i / a.length) * 2 * Math.PI + start[k];
    dots.push(`<circle cx="${(48 + R[k] * Math.cos(t)).toFixed(1)}" cy="${(48 + R[k] * Math.sin(t)).toFixed(1)}" r="4" fill="var(--ink-strong)" stroke="none"/>`);
  });
  return art(`<circle cx="48" cy="48" r="42" fill="var(--c-sky-soft)"/><circle cx="48" cy="48" r="28" fill="var(--c-teal-soft)"/><circle cx="48" cy="48" r="14" fill="var(--c-green-soft)"/><circle cx="48" cy="48" r="3" fill="var(--ink-strong)"/>${dots.join("")}`);
};

export const people = {
  id: "people",
  title: "My people",
  short: "My people",
  card: { art: art(`<circle cx="48" cy="48" r="38" fill="var(--c-sky-soft)"/><circle cx="48" cy="48" r="24" fill="var(--c-teal-soft)"/><circle cx="48" cy="48" r="10" fill="var(--c-green-soft)"/>`),
    line: "Put the people in your life on rings: close, OK, or not good for me." },
  words: /friend|family|lonely|isolat|people|relationship|partner|support network|who.*(around|in my life)/i,
  init: () => ({ people: [], more: "", less: "" }),

  view(s) {
    return `<div tabindex="-1" class="fl fl-people">
      <p class="fl-lead">Add only the people you want to. A first name, or who they are, is enough. You can stop at any time.</p>
      <div class="row fl-row">${target(s).replace('class="fl-art"', 'class="fl-art" style="width:min(200px,45vw);height:auto"')}<p class="muted">You are in the middle. The closer the ring, the closer they are to you.</p></div>
      ${field("pp-name", `Add a person (${s.people.length} of ${MAX})`, "", 'maxlength="40" data-enter="add" placeholder="e.g. My sister, Sam from the group"')}<button type="button" class="btn ghost" data-k="add" data-v="">Add person</button>
      ${s.people.length ? `<ul class="fl-tiles">${s.people.map((p) => `<li class="fl-tile${p.ring === "close" ? " is-have" : p.ring === "not" ? " is-need" : ""}"><h3>${esc(p.name)}</h3>
        <div class="label">Which ring?</div>${chips(`ring:${p.id}`, RINGS, p.ring ?? "", `${p.name}: which ring?`)}
        <div class="label">See them more or less? (one person each)</div>${chips(`want:${p.id}`, [["more", "I'd like to see more of them"], ["less", "I'd like to see less of them"]], s.more === p.id ? "more" : s.less === p.id ? "less" : "", `${p.name}: see more or less`)}
        <button type="button" class="btn ghost sm" data-k="del" data-v="${esc(p.id)}" aria-label="Remove ${esc(p.name)}">Remove</button></li>`).join("")}</ul>` : ""}
      <p class="muted fl-small">If someone is hurting you or scaring you, you can tell your worker in private.</p>
    </div>`;
  },
  on(k, v, s, ctx, el, root) {
    if (k === "add") {
      if (s.people.length >= MAX) return `${MAX} people at most. Remove one first.`;
      const t = clean(root.querySelector("#pp-name")?.value, 40);
      if (t === null) return REFUSED;
      if (!t) return "Type a name first.";
      s.people.push({ id: `p${Date.now().toString(36)}${s.people.length}`, name: t, ring: "" });
      return `Added ${t}.`;
    }
    if (k === "del") { s.people = s.people.filter((p) => p.id !== v); if (s.more === v) s.more = ""; if (s.less === v) s.less = ""; return "Removed."; }
    const [what, id] = k.split(":"), p = s.people.find((x) => x.id === id);
    if (!p) return;
    if (what === "ring" && RINGS.some(([r]) => r === v)) return (p.ring = p.ring === v ? "" : v), true;
    if (what === "want" && (v === "more" || v === "less")) {
      const o = v === "more" ? "less" : "more";
      if (s[o] === id) s[o] = "";
      return (s[v] = s[v] === id ? "" : id), true;
    }
  },
  wire(root, s, ctx) { wireFlow(root, people, s, ctx); },
  lines(s) {
    const out = [], name = (id) => s.people.find((p) => p.id === id)?.name;
    for (const [k, w] of [["close", "close to them"], ["ok", "OK"], ["not", "not good for them right now"]]) {
      const ps = s.people.filter((p) => p.ring === k).map((p) => p.name);
      if (ps.length) out.push({ text: `People map, ${w}: ${list(ps)}.`, who: "tenant", ref: "people" });
    }
    if (name(s.more)) out.push({ text: `Would like to see more of: ${name(s.more)}.`, who: "tenant", ref: `people:${s.more}` });
    if (name(s.less)) out.push({ text: `Would like to see less of: ${name(s.less)}.`, who: "tenant", ref: `people:${s.less}` });
    return out;
  },
  nextUp(s) {
    if (!s.people.length) return "Add someone in their life.";
    const p = s.people.find((x) => !x.ring);
    if (p) return `Put ${p.name} on a ring.`;
    if (!s.more) return "Ask who they'd like to see more of.";
    return "Agree one small step to see them.";
  },
};
