// Help me decide: a big choice laid out with the tenant's options, the good and not-so-good of each in their own words,
// who they'd like to ask, and when they want to decide. Records how the decision was supported. It never assesses capacity
// and never makes the choice: "Not decided yet" is a fine answer.
import { esc, list, chips, pairs, art, field, actionBox, clean, REFUSED, wireFlow } from "./kit.js";

const ASK = ["Family", "A friend", "My worker", "An advocate", "Someone else"];
const WHEN = [["today", "Today"], ["think", "After I've had time to think"], ["asked", "After I've asked someone"]];
const MAX = 3;

export const decide = {
  id: "decide",
  title: "Help me decide",
  short: "Decide",
  card: { art: art(`<path d="M48 84V30" /><path d="M48 30H22l-8 9 8 9h26z" fill="var(--c-teal-soft)"/><path d="M48 46h26l8 9-8 9H48z" fill="var(--c-sky-soft)"/><path d="M38 84h20"/>`),
    line: "Weigh up a big choice, one option at a time, and take your time." },
  words: /decid|decision|choice|choose|option|unsure|not sure|weigh up|should i/i,
  init: () => ({ choice: "", options: [], ask: [], when: "", leaning: "", actions: [] }),

  view(s) {
    const os = s.options;
    return `<div tabindex="-1" class="fl fl-decide">
      <p class="fl-lead">It's your choice. Take as long as you need, and stop whenever you like.</p>
      ${field("dc-choice", "What do you need to decide? (your words)", s.choice, 'maxlength="100" placeholder="e.g. Whether to move nearer my sister"')}
      <h2>Your options</h2>
        ${os.length ? `<ul class="fl-tiles">${os.map((o) => `<li class="fl-tile${s.leaning === o.id ? " is-have" : ""}"><h3>${esc(o.name)}</h3>
          ${["good", "bad"].map((w) => `<div class="label">${w === "good" ? "Good things" : "Not so good"}</div>
            ${o[w].length ? `<ul class="fl-list">${o[w].map((t, i) => `<li>"${esc(t)}" <button type="button" class="btn ghost sm" data-k="del:${o.id}:${w}" data-v="${i}" aria-label="Remove ${esc(t)}">Remove</button></li>`).join("")}</ul>` : ""}
            ${field(`dc-${w}-${o.id}`, `${w === "good" ? "Add a good thing" : "Add a not so good thing"} about ${o.name}`, "", `maxlength="80" data-enter="add:${o.id}:${w}"`)}<button type="button" class="btn ghost sm" data-k="add:${o.id}:${w}" data-v="">Add</button>`).join("")}
          <button type="button" class="btn ghost sm" data-k="drop" data-v="${esc(o.id)}" aria-label="Remove option ${esc(o.name)}">Remove option</button></li>`).join("")}</ul>` : ""}
        ${os.length < MAX ? `${field("dc-opt", `Add an option (${os.length} of ${MAX})`, "", 'maxlength="50" data-enter="addopt" placeholder="e.g. Stay where I am"')}<button type="button" class="btn ghost" data-k="addopt" data-v="">Add option</button>` : ""}
      ${os.length >= 2 ? `<h2>Who would you like to ask?</h2>${chips("ask", pairs(ASK), s.ask, "Who would you like to ask?")}
        ${s.ask.includes("An advocate") ? '<p class="muted fl-small">Your worker can look in the Services directory for an advocate.</p>' : ""}
        <h2>When do you want to decide?</h2>${chips("when", WHEN, s.when, "When do you want to decide?")}
        <h2>Is one feeling right? (only if you want to say)</h2>${chips("lean", [...os.map((o) => [o.id, o.name]), ["none", "Not decided yet"]], s.leaning, "Is one feeling right?")}
        ${s.ask.length ? actionBox("act-dc", { what: `Talk it over with ${list(s.ask.map((a) => a.toLowerCase()))}`, who: s.ask.includes("My worker") ? "both" : "tenant" }) : ""}` : ""}
    </div>`;
  },
  on(k, v, s, ctx, el, root) {
    if (k === "dc-choice") { const t = clean(v, 100); if (t === null) { el.value = ""; return REFUSED; } return (s.choice = t), true; }
    if (k === "addopt") {
      if (s.options.length >= MAX) return "Three options at most. Remove one first.";
      const t = clean(root.querySelector("#dc-opt")?.value, 50);
      if (t === null) return REFUSED;
      if (!t) return "Type the option first.";
      s.options.push({ id: `o${Date.now().toString(36)}${s.options.length}`, name: t, good: [], bad: [] });
      return `Added ${t}.`;
    }
    if (k === "drop") { s.options = s.options.filter((o) => o.id !== v); if (s.leaning === v) s.leaning = ""; return "Removed."; }
    if (k === "ask") return (s.ask = s.ask.includes(v) ? s.ask.filter((x) => x !== v) : [...s.ask, v]), true;
    if (k === "when" || k === "lean") { const f = k === "lean" ? "leaning" : "when"; return (s[f] = s[f] === v ? "" : v), true; }
    const [what, id, w] = k.split(":"), o = s.options.find((x) => x.id === id);
    if (!o || !["good", "bad"].includes(w)) return;
    if (what === "add") {
      const t = clean(root.querySelector(`#dc-${w}-${id}`)?.value, 80);
      if (t === null) return REFUSED;
      if (!t) return "Type it in first.";
      return o[w].push(t), "Added.";
    }
    if (what === "del") return o[w].splice(Number(v), 1), "Removed.";
  },
  wire(root, s, ctx) { wireFlow(root, decide, s, ctx); },
  lines(s) {
    const out = s.choice ? [{ text: `Thinking about a choice, in their words: "${s.choice}"`, who: "tenant", ref: "decide" }] : [], q = (a) => a.map((t) => `"${t}"`).join(", ");
    if (s.options.length) out.push({ text: `Options they named: ${list(s.options.map((o) => `"${o.name}"`))}.`, who: "tenant", ref: "decide" });
    for (const o of s.options) if (o.good.length || o.bad.length)
      out.push({ text: `"${o.name}": ${[o.good.length && `good: ${q(o.good)}`, o.bad.length && `not so good: ${q(o.bad)}`].filter(Boolean).join("; ")}.`, who: "tenant", ref: `decide:${o.id}` });
    if (s.options.some((o) => o.good.length || o.bad.length)) out.push({ text: "Support given: options laid out on screen with the good and not so good of each, in their words.", who: "worker", ref: "decide" });
    if (s.ask.length) out.push({ text: `Would like to ask: ${list(s.ask.map((a) => a.toLowerCase().replace("my ", "their ")))}.`, who: "tenant", ref: "decide" });
    if (s.when) out.push({ text: `Wants to decide: ${WHEN.find(([k]) => k === s.when)[1].toLowerCase().replace("i've", "they've")}.`, who: "tenant", ref: "decide" });
    const lean = s.options.find((o) => o.id === s.leaning);
    if (lean) out.push({ text: `Said "${lean.name}" feels right for now.`, who: "tenant", ref: "decide" });
    else if (s.leaning === "none") out.push({ text: "Has not decided yet.", who: "tenant", ref: "decide" });
    return out;
  },
  nextUp(s) {
    if (!s.choice) return "Name the choice in their words.";
    if (s.options.length < 2) return "Add the options.";
    const o = s.options.find((x) => !x.good.length && !x.bad.length);
    if (o) return `Talk through ${o.name}.`;
    if (!s.when) return "Ask when they want to decide.";
    return "Agree when to talk about it again.";
  },
};
