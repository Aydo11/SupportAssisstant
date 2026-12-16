// SOC-02 Get back in touch: who they'd like to reconnect with, whether it feels safe and wanted, a worker check that
// nothing stops contact, how, and a first message drafted in their words. Nothing is ever sent from here: sending it is
// a "contact" action, drafted until the worker confirms it really happened.
import { esc, chips, art, field, area, actionBox, clean, REFUSED, wireFlow } from "./kit.js";
import { gate, safeguardView, safeguardLine } from "./health-kit.js";
import { noteBox, draftLines } from "./safety-kit.js";

const YNU = [["yes", "Yes"], ["unsure", "Not sure"], ["no", "No"]];
const CHECK = [["clear", "Checked: nothing stops contact"], ["stop", "Something stops contact"]];
export const HOW = [["text", "A text"], ["letter", "A card or letter"], ["call", "A phone call"], ["meet", "Meet up"], ["someone", "Someone passes on a message"]];
const low = (w) => w[0].toLowerCase() + w.slice(1);
const say = (v) => YNU.find(([k]) => k === v)?.[1].toLowerCase() ?? "";

export const backInTouch = {
  id: "back-in-touch",
  title: "Get back in touch",
  short: "Back in touch",
  private: true,
  discreet: "A private plan",
  card: { art: art(`<rect x="10" y="24" width="76" height="52" rx="5" fill="var(--c-sky-soft)"/><path d="M10 28l38 26 38-26"/><path d="M48 72c-8-5-12-9-10-13 2-3 7-3 10 1 3-4 8-4 10-1 2 4-2 8-10 13z" fill="var(--c-pink-soft)"/>`),
    line: "Plan a small way to get back in touch with someone." },
  words: /lonel|isolat|estrang|family|friend|reconnect|in touch|contact with|lost touch/i,
  init: () => ({ ok: "", who: "", safe: "", wanted: "", check: "", how: "", msg: "", ifnot: "", actions: [] }),

  view(s, ctx = {}) {
    if (s.ok !== "yes") return gate(s, "fl-touch", "This is private and optional. We'll think about someone you might like to get back in touch with. Only if you want to.");
    const me = ctx.me || "the worker", stop = s.safe === "no" || s.check === "stop", ready = s.who && s.safe && s.safe !== "no" && s.wanted && s.check === "clear";
    return `<div tabindex="-1" class="fl">
      <p class="fl-lead">Is there someone you'd like to get back in touch with? A first name, or who they are, is enough. You choose, and you can stop at any time.</p>
      ${field("bt-who", "Who would you like to get back in touch with?", s.who, 'maxlength="40" placeholder="e.g. My brother, Alex from school"')}
      ${s.who ? `<div class="label">Do you feel safe getting in touch with them?</div>${chips("safe", YNU, s.safe, "Do you feel safe getting in touch?")}
        <div class="label">Do you think they would like to hear from you?</div>${chips("wanted", YNU, s.wanted, "Would they like to hear from you?")}
        ${s.safe === "no" ? `<p class="fl-lead">That's OK. We won't plan a message today. If someone is hurting or scaring you, you can tell your worker in private.</p>${safeguardView(s, "their safety with this person")}` : ""}
        ${s.safe === "unsure" || s.wanted === "unsure" ? '<p class="muted">Not sure is fine. We can talk it through first, and only go on if you want to.</p>' : ""}
        ${s.safe && s.safe !== "no" ? `<section class="fl-next" aria-labelledby="bt-ck"><h2 id="bt-ck">For ${esc(me)}</h2>
          <p class="fl-small">Check the file: is there anything that stops contact, like a court order, a bail condition or a safeguarding plan? If so, stop here and follow Valor's safeguarding procedure.</p>
          ${chips("check", CHECK, s.check, "Anything that stops contact?")}</section>` : ""}
        ${s.check === "stop" && s.safe !== "no" ? `<p class="fl-lead">We'll stop the message here for now. Your worker will explain why.</p>${safeguardView(s, "contact with this person")}` : ""}` : ""}
      ${ready ? `<h2>How would you like to get in touch?</h2>${chips("how", HOW, s.how, "How to get in touch")}
        ${s.how ? `${area("bt-msg", "Your first message (your words)", s.msg, 'maxlength="400" placeholder="e.g. Hi, it has been a long time. I think about you. Would you like to talk?"')}
          ${area("bt-ifnot", "If they don't reply, what will you do? (your words)", s.ifnot, 'maxlength="200" placeholder="e.g. Wait a month, then talk to my worker"')}
          <p class="fl-small"><b>Nothing is sent from here.</b> You choose if and when to send it.</p>
          ${s.msg ? actionBox("act-bt", { what: `${HOW.find(([k]) => k === s.how)[1]} to ${s.who}, if I still want to`, kind: "contact", who: "tenant" }) : ""}` : ""}` : ""}
      ${noteBox(backInTouch.lines(s))}
      ${!stop && s.who ? '<p class="muted fl-small">You can change your mind at any time, even after you send it.</p>' : ""}
    </div>`;
  },
  on(k, v, s, ctx, el) {
    if (k === "ok") return (s.ok = v), true;
    const text = (max) => { const t = clean(v, max); if (t === null) el.value = ""; return t; };
    if (k === "bt-who") { const t = text(40); if (t === null) return REFUSED; s.who = t; if (!t) Object.assign(s, backInTouch.init(), { ok: s.ok, actions: s.actions }); return true; }
    if ((k === "safe" || k === "wanted") && YNU.some(([x]) => x === v)) return (s[k] = s[k] === v ? "" : v), true;
    if (k === "check" && CHECK.some(([x]) => x === v)) return (s.check = s.check === v ? "" : v), true;
    if (k === "safeguard") return (s.safeguard = s.safeguard === v ? "" : v), true;
    if (k === "how" && HOW.some(([x]) => x === v)) return (s.how = s.how === v ? "" : v), true;
    if (k === "bt-msg") { const t = text(400); if (t === null) return REFUSED; return (s.msg = t), true; }
    if (k === "bt-ifnot") { const t = text(200); if (t === null) return REFUSED; return (s.ifnot = t), true; }
  },
  wire(root, s, ctx) { wireFlow(root, backInTouch, s, ctx); },
  lines(s) {
    const ref = "back-in-touch", out = [];
    if (s.ok === "no") return [{ text: "Chose not to plan getting back in touch today.", who: "tenant", ref }];
    if (s.ok !== "yes") return out;
    if (!s.who) return out;
    out.push({ text: `Would like to get back in touch with: ${s.who}.`, who: "tenant", ref });
    if (s.safe) out.push({ text: `Feels safe getting in touch: ${say(s.safe)}.`, who: "tenant", ref });
    if (s.wanted) out.push({ text: `Thinks they would like to hear from them: ${say(s.wanted)}.`, who: "tenant", ref });
    if (s.check) out.push({ text: s.check === "clear" ? "Worker checked the file: nothing stops contact." : "Worker found something that stops contact. No message planned.", who: "worker", ref });
    const ok = s.safe && s.safe !== "no" && s.wanted && s.check === "clear";
    if (ok && s.how) out.push({ text: `How: ${low(HOW.find(([k]) => k === s.how)[1])}.`, who: "tenant", ref });
    if (ok && s.how && s.msg) out.push({ text: `Drafted a first message in their words (not sent): "${s.msg}"`, who: "tenant", ref });
    if (ok && s.how && s.ifnot) out.push({ text: `If they don't reply, in their words: "${s.ifnot}"`, who: "tenant", ref });
    out.push(...draftLines(s, ref));
    if (s.safe === "no" || s.check === "stop") out.push(...safeguardLine(s, ref));
    return out;
  },
  nextUp(s) {
    if (s.ok !== "yes") return s.ok === "no" ? "Nothing today. Ask again another time." : "Ask if they'd like to think about getting back in touch with someone.";
    if (!s.who) return "Ask if there's someone they'd like to get back in touch with.";
    if (!s.safe || !s.wanted) return "Ask if it feels safe, and if they'd want to hear from them.";
    if (s.safe === "no") return s.safeguard ? "Don't plan a message. Ask what would help instead." : "Worker: tick the safeguarding step.";
    if (!s.check) return "Worker: check nothing stops contact.";
    if (s.check === "stop") return s.safeguard ? "No message today. Explain why, kindly." : "Worker: tick the safeguarding step.";
    if (!s.how) return "Pick how to get in touch.";
    if (!s.msg) return "Draft the first message, in their words.";
    return "Agree if and when they'll send it. Nothing is sent from here.";
  },
};
