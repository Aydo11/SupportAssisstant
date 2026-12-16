// OFF-01 "My licence in plain words": the tenant and worker type each condition from the licence, word for word (nothing
// is pre-filled), then write it in plain words. The worker checks each plain version. The tenant marks "Got it" or
// "Not sure" and can note a question for the probation officer. Not legal advice. Private: it is about their conviction.
import { esc, chips, art, field, area, actionBox, clean, REFUSED, wireFlow } from "./kit.js";
import { gate, stopBtn } from "./health-kit.js";
import { noteBox } from "./safety-kit.js";

const MARK = [["got", "Got it"], ["unsure", "Not sure"]];
const MAX = 20;
const find = (s, id) => s.conds.find((c) => c.id === id);

export const licence = {
  id: "licence",
  title: "My licence in plain words",
  short: "My licence",
  private: true,
  discreet: "A private card",
  card: { art: art(`<path d="M24 16h40l10 10v54H24z" fill="var(--c-indigo-soft)"/><path d="M64 16v10h10M34 38h28M34 50h20"/><path d="M40 66l7 7 13-14" stroke="var(--c-teal)" stroke-width="5"/>`),
    line: "Turn the rules on your licence into plain words you can keep." },
  words: /licen[cs]e|probation|parole|released|recall|curfew|condition|\btag(ged)?\b/i,
  init: () => ({ ok: "", n: 0, conds: [] }),

  view(s) {
    if (s.ok !== "yes") return gate(s, "fl-licence", "This is private. We'll type the rules from your licence and put them in plain words.");
    return `<div tabindex="-1" class="fl fl-licence">
      <section class="fl-next" aria-labelledby="lc-legal"><h2 id="lc-legal">This is not legal advice</h2>
        <p>Your licence says what the rules are. Your probation officer says what they mean. If you're not sure about a rule, ask them.</p></section>
      <p class="fl-lead">Type each rule from your licence, word for word. Then put it in plain words together. ${s.conds.length ? "" : "Nothing is filled in for you."}</p>
      <ul class="fl-tiles">${s.conds.map((c, i) => `<li class="fl-tile${c.mark === "got" ? " is-have" : c.mark === "unsure" ? " is-need" : ""}">
        <h3>Rule ${i + 1}</h3><p>On your licence: "${esc(c.text)}"</p>
        ${area(`lc-plain-${c.id}`, "In plain words", c.plain, 'maxlength="300"')}
        ${c.plain ? `<p>${c.checked ? '<span class="pill">Checked by the worker</span>' : '<span class="pill AMBER">Not checked yet</span>'}</p>
          ${chips(`check:${c.id}`, [["yes", "Worker: I've checked the plain words"]], c.checked ? "yes" : "", `Rule ${i + 1}: worker check`)}
          <div class="label">Does it make sense?</div>${chips(`mark:${c.id}`, MARK, c.mark, `Rule ${i + 1}: got it or not sure`)}
          ${c.mark === "unsure" ? field(`lc-q-${c.id}`, "Your question for your probation officer (your words)", c.q, 'maxlength="160"') : ""}` : ""}
        <button type="button" class="btn ghost sm" data-k="del" data-v="${c.id}" aria-label="Remove rule ${i + 1}">Remove</button></li>`).join("")}</ul>
      ${s.conds.length < MAX ? `${area("lc-new", `A rule from your licence, as it is written${s.conds.length ? " (next one)" : ""}`, "", 'maxlength="300"')}
        <button type="button" class="btn" data-k="add" data-v="">Add this rule</button>` : `<p class="muted">${MAX} rules at most.</p>`}
      ${s.conds.some((c) => c.mark === "unsure") ? actionBox("act-lc", { what: "Ask my probation officer about the rules I'm not sure of", who: "tenant" }) : ""}
      ${noteBox(licence.lines(s))}
      ${stopBtn}
    </div>`;
  },
  on(k, v, s, ctx, el, root) {
    if (k === "ok") return (s.ok = v), true;
    if (k === "add") {
      const t = clean(root.querySelector("#lc-new")?.value, 300);
      if (t === null) return REFUSED;
      if (!t) return "Type the rule first, word for word.";
      if (s.conds.length >= MAX) return `${MAX} rules at most.`;
      return s.conds.push({ id: `c${++s.n}`, text: t, plain: "", checked: false, mark: "", q: "" }), `Rule ${s.conds.length} added.`;
    }
    const [what, id] = k.startsWith("lc-") ? [k.slice(0, k.lastIndexOf("-")), k.slice(k.lastIndexOf("-") + 1)] : k.split(":"), c = find(s, id ?? v);
    if (!c) return;
    if (what === "del") return s.conds.splice(s.conds.indexOf(c), 1), "Rule removed.";
    if (what === "check") return c.plain ? ((c.checked = !c.checked), true) : undefined;
    if (what === "mark") { c.mark = c.mark === v ? "" : v; if (c.mark !== "unsure") c.q = ""; return true; }
    if (what === "lc-plain" || what === "lc-q") {
      const t = clean(v, what === "lc-q" ? 160 : 300);
      if (t === null) { el.value = ""; return REFUSED; }
      // New plain words need checking again.
      if (what === "lc-plain") return t !== c.plain && ((c.plain = t), (c.checked = false)), true;
      return c.mark === "unsure" ? ((c.q = t), true) : undefined;
    }
  },
  wire(root, s, ctx) { wireFlow(root, licence, s, ctx); },
  lines(s) {
    const ref = "licence";
    if (s.ok === "no") return [{ text: "Chose not to go through their licence today.", who: "tenant", ref }];
    if (s.ok !== "yes" || !s.conds.length) return [];
    const out = [{ text: `Went through ${s.conds.length} licence ${s.conds.length === 1 ? "condition" : "conditions"} in plain words. Not legal advice: the probation officer says what each one means.`, who: "both", ref }];
    s.conds.forEach((c, i) => {
      const plain = c.plain ? ` In plain words: "${c.plain}" (${c.checked ? "checked by the worker" : "not checked by the worker yet"}).` : "";
      const mark = c.mark ? ` They said: ${c.mark === "got" ? "got it" : "not sure"}.` : "";
      out.push({ text: `Condition ${i + 1}, as written on the licence: "${c.text}"${/[.!?]$/.test(c.text) ? "" : "."}${plain}${mark}`, who: "both", ref: `licence:${c.id}` });
      if (c.q) out.push({ text: `Question for the probation officer, in their words: "${c.q}"`, who: "tenant", ref: `licence:${c.id}` });
    });
    return out;
  },
  nextUp(s) {
    if (s.ok !== "yes") return s.ok === "no" ? "Nothing today. Ask again another time." : "Ask if they'd like to go through their licence.";
    if (!s.conds.length) return "Type the first rule from the licence, word for word.";
    const i = (f) => s.conds.findIndex(f) + 1;
    if (i((c) => !c.plain)) return `Put rule ${i((c) => !c.plain)} in plain words.`;
    if (i((c) => !c.checked)) return `Worker: check the plain words for rule ${i((c) => !c.checked)}.`;
    if (i((c) => !c.mark)) return `Ask if rule ${i((c) => !c.mark)} makes sense.`;
    return "Read back what goes in the note.";
  },
};
