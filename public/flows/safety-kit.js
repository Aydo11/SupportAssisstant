// Shared by this batch of tools. noteBox: the "What goes in the note" box, the exact lines the note and read-back get.
// sortFlow: the private "sort made-up examples" tools (is-this-ok.js, whos-home.js). The tenant chooses, can stop or hide
// the screen at any time, decides what is written down; nothing is scored; the worker is prompted to follow Valor's
// safeguarding procedure. Support comes only from the Services directory and stays drafted until the worker confirms it.
import { esc, list, chips, pairs, actionBox, area, field, clean, REFUSED, wireFlow } from "./kit.js";

export const noteBox = (lines) => `<section class="fl-next" aria-labelledby="nb-h"><h2 id="nb-h">What goes in the note</h2>
  ${lines.length ? `<ul class="fl-list">${lines.map((l) => `<li>${esc(l.text)}${l.status === "drafted" ? ' <span class="pill warn">Draft</span>' : ""}</li>`).join("")}</ul>` : '<p class="muted">Nothing yet.</p>'}
  <p class="muted fl-small">This is all that goes in. Your worker checks it with you before it is saved.</p></section>`;

// Services from the directory with this topic id (guide.js TOPICS), and whether using one is a referral or a contact.
export const fitting = (services = [], topic) => services.filter((x) => x?.name && (x.topics ?? []).includes(topic));
export const kindOf = (svc) => (svc?.refer?.includes("worker") ? "referral" : "contact");
export const draftLines = (s, ref) => (s.actions ?? []).filter((a) => a.kind).map((a) => ({ text: `${a.what}: drafted, not done until the worker confirms it.`, who: a.who, status: "drafted", ref }));
// Lower-case the first letter only, and not in "ID" or "GP": "How I feel" -> "how I feel".
export const lc = (w) => (/^[A-Z][a-z]/.test(w) ? w[0].toLowerCase() + w.slice(1) : w);
export const toggle = (a, v) => (a.includes(v) ? a.filter((x) => x !== v) : [...a, v]);

export const PILES = [["ok", "OK"], ["notok", "Not OK"], ["unsure", "Not sure"]];
const TILE = { ok: "have", notok: "need", unsure: "unsure" };
const ANSWER = [["no", "No"], ["talk", "I'd like to talk about it"], ["private", "I'd rather not say"]];
const SAID = { no: "said no", talk: "said they would like to talk about it", private: "chose not to say" };

// cfg: { id, title, short, discreet, card, words, about, examples: [{id, text}], signs?: {title, items}, ask, plan?: [..], topic,
//   more?: {init, view, on, lines} (an extra part shown after sorting, e.g. the money picture), sgMore?: extra words for the worker }
export function sortFlow(cfg) {
  const ex = cfg.examples;
  const flow = {
    id: cfg.id, title: cfg.title, short: cfg.short, private: true, discreet: cfg.discreet, card: cfg.card, words: cfg.words,
    init: () => ({ ok: "", hidden: false, sort: {}, talked: false, happening: "", consent: "", said: "", plan: [], ownPlan: [], svc: "", sg: "", actions: [], ...cfg.more?.init() }),

    view(s, ctx = {}) {
      // Hidden: nothing on screen says what this was.
      if (s.hidden) return `<div tabindex="-1" class="fl" data-focus><p class="fl-lead">Paused.</p><button type="button" class="btn ghost" data-k="hide" data-v="">Show again</button></div>`;
      const hide = '<div class="row fl-row"><button type="button" class="btn ghost" data-k="hide" data-v="1" aria-label="Hide screen now">Hide screen</button></div>';
      if (s.ok !== "yes") return `<div tabindex="-1" class="fl">${s.ok === "no" ? "" : hide}<div class="fl-gate"><p class="fl-lead">${s.ok === "no" ? "You chose not to do this today. That's fine." : `This is private and you choose. The examples are made up. You can stop or hide the screen at any time.`}</p>
        <div class="row fl-row"><button type="button" class="btn" data-k="ok" data-v="yes">${s.ok === "no" ? "Actually, let's do it" : "Yes, let's look"}</button>${s.ok === "no" ? "" : '<button type="button" class="btn ghost" data-k="ok" data-v="no">Not today</button>'}</div></div></div>`;
      const sorted = ex.filter((e) => s.sort[e.id]).length, svcs = fitting(ctx.services, cfg.topic), svc = svcs.find((x) => x.id === s.svc), me = ctx.me || "your worker";
      return `<div tabindex="-1" class="fl">${hide}
        <p class="fl-lead">${esc(cfg.lead)} Tap OK, Not OK or Not sure. There are no wrong answers.</p>
        <ul class="fl-tiles">${ex.map((e) => { const p = s.sort[e.id] ?? "";
          return `<li class="fl-tile${p ? ` is-${TILE[p]}` : ""}"><span class="pill soft">Made-up example</span><h3>${esc(e.text)}</h3>${chips(`pile:${e.id}`, PILES, p, `${e.text} OK, not OK or not sure?`)}</li>`; }).join("")}</ul>
        ${sorted && cfg.signs ? `<section class="fl-apptcard" aria-labelledby="sk-signs"><h2 id="sk-signs">${esc(cfg.signs.title)}</h2><ul class="fl-list">${cfg.signs.items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
          ${chips("talked", [["yes", "We talked about these"]], s.talked ? "yes" : "", "Talked about the card")}</section>` : ""}
        ${sorted && cfg.more ? cfg.more.view(s, ctx) : ""}
        ${sorted ? `<h2>${esc(cfg.ask)}</h2><p class="muted">You don't have to answer.</p>${chips("happening", ANSWER, s.happening, cfg.ask)}
          ${s.happening === "talk" ? `<div class="label">Can ${esc(me)} write down what you say?</div>${chips("consent", [["yes", "Yes"], ["no", "No, just talk"]], s.consent, "OK to write it down?")}
            ${s.consent === "yes" ? area("sk-said", "What you said, in your words", s.said, 'maxlength="400"') : ""}` : ""}
          ${cfg.plan ? `<h2>My plan if I feel unsafe at home</h2>${chips("plan", pairs(cfg.plan), s.plan, "My plan")}
            ${s.ownPlan.length ? `<ul class="fl-list">${s.ownPlan.map((p, i) => `<li>"${esc(p)}" <button type="button" class="btn ghost sm" data-k="delplan" data-v="${i}" aria-label="Remove ${esc(p)}">Remove</button></li>`).join("")}</ul>` : ""}
            ${field("sk-plan", "Something else (your words)", "", 'maxlength="80" data-enter="addplan"')}<button type="button" class="btn ghost" data-k="addplan" data-v="">Add</button>` : ""}
          <h2>Support you could get</h2>${svcs.length ? `<p class="muted fl-small">From the Services directory. Only if you want it.</p>${chips("svc", svcs.map((x) => [x.id, x.name]), s.svc, "Support you could get")}`
            : '<p class="muted">Nothing for this in the Services directory yet. Your worker can ask a manager to add the local one.</p>'}
          ${svc ? actionBox("act-sk", { what: `Contact ${svc.name}`, kind: kindOf(svc), who: "both" }) : ""}
          <section class="fl-next" aria-labelledby="sk-sg"><h2 id="sk-sg">For ${esc(ctx.me || "the worker")}</h2>
            <p>If anything here worries you, follow Valor's safeguarding procedure today. It says what to do if someone may be in danger, even if they say no.${cfg.sgMore ? ` ${esc(cfg.sgMore)}` : ""}</p>
            ${chips("sg", [["follow", "I'll follow the procedure today"], ["none", "Nothing to raise today"]], s.sg, "Safeguarding procedure")}</section>` : ""}
        ${noteBox(flow.lines(s))}
        <p class="muted fl-small">If you are in danger now, tell your worker or call the police.</p>
        <button type="button" class="btn ghost" data-k="ok" data-v="no">Stop here</button></div>`;
    },
    on(k, v, s, ctx = {}, el, root) {
      if (k === "hide") return (s.hidden = !!v), true;
      const m = cfg.more?.on(k, v, s, ctx, el, root);
      if (m !== undefined) return m;
      if (k === "ok") return (s.ok = v), (s.hidden = false), true;
      if (k.startsWith("pile:")) { const id = k.slice(5); if (!ex.some((e) => e.id === id)) return; return (s.sort[id] = s.sort[id] === v ? "" : v), true; }
      if (k === "talked") return (s.talked = !s.talked), true;
      if (k === "happening") { s.happening = s.happening === v ? "" : v; if (s.happening !== "talk") (s.consent = ""), (s.said = ""); return true; }
      if (k === "consent") { s.consent = v; if (v !== "yes") s.said = ""; return true; }
      if (k === "sk-said") { if (s.consent !== "yes") return; const t = clean(v, 400); if (t === null) { el.value = ""; return REFUSED; } return (s.said = t), true; }
      if (k === "plan" && cfg.plan?.includes(v)) return (s.plan = toggle(s.plan, v)), true;
      if (k === "addplan") { const t = clean(root.querySelector("#sk-plan")?.value, 80); if (t === null) return REFUSED; if (!t) return "Type it in first."; return s.ownPlan.push(t), "Added."; }
      if (k === "delplan") return s.ownPlan.splice(Number(v), 1), "Removed.";
      if (k === "svc") { if (!fitting(ctx.services, cfg.topic).some((x) => x.id === v)) return; return (s.svc = s.svc === v ? "" : v), true; }
      if (k === "sg") return (s.sg = s.sg === v ? "" : v), true;
    },
    wire(root, s, ctx) { wireFlow(root, flow, s, ctx); },
    lines(s) {
      const ref = cfg.id, out = [];
      if (s.ok === "no") return [{ text: `Chose not to do "${cfg.title}" today.`, who: "tenant", ref }];
      if (s.ok !== "yes") return out;
      const by = (p) => ex.filter((e) => s.sort[e.id] === p), n = ex.filter((e) => s.sort[e.id]).length;
      if (n) out.push({ text: `Sorted ${n} made-up examples ${cfg.about}: ${PILES.map(([p, w]) => `${by(p).length} ${lc(w)}`).join(", ")}.`, who: "tenant", ref });
      if (by("unsure").length) out.push({ text: `Not sure about: ${list(by("unsure").map((e) => `"${e.text}"`))}`, who: "tenant", ref });
      if (s.talked && cfg.signs) out.push({ text: `Talked through the "${cfg.signs.title}" card.`, who: "both", ref });
      if (cfg.more) out.push(...cfg.more.lines(s));
      if (s.happening) out.push({ text: `Asked if anything like this happens to them: ${SAID[s.happening]}.`, who: "tenant", ref });
      if (s.happening === "talk" && s.consent === "no") out.push({ text: "Did not want what they said written down.", who: "tenant", ref });
      if (s.consent === "yes" && s.said) out.push({ text: `In their words, with their OK to write it down: "${s.said}"`, who: "tenant", ref });
      const plan = [...s.plan.map(lc), ...s.ownPlan.map((p) => `"${p}"`)];
      if (plan.length) out.push({ text: `Their plan if they feel unsafe at home: ${list(plan)}.`, who: "tenant", ref });
      out.push(...draftLines(s, ref));
      if (s.sg) out.push({ text: s.sg === "follow" ? "Worker will follow Valor's safeguarding procedure today." : "Worker: nothing to raise under the safeguarding procedure today.", who: "worker", ref });
      return out;
    },
    nextUp(s) {
      if (s.ok !== "yes") return s.ok === "no" ? "Nothing today. Ask again another time." : "Ask if they'd like to do this today.";
      if (ex.some((e) => !s.sort[e.id])) return "Sort the next made-up example.";
      if (!s.happening) return "Ask if anything like this happens to them. They don't have to say.";
      if (!s.sg) return "Worker: decide about Valor's safeguarding procedure.";
      return "Read back what goes in the note.";
    },
  };
  return flow;
}
