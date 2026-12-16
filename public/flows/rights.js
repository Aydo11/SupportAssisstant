// My rights here: one card per right, in plain words. The tenant opens each, marks "Got it" or "I want to ask", and can
// put the question in their own words. The note says which rights were explained, so there is evidence of the charter.
import { esc, list, chips, art, field, actionBox, clean, REFUSED, wireFlow } from "./kit.js";

export const RIGHTS = [
  ["safe", "A safe home", "Your room and the building should be safe, clean and in good repair. If something breaks, tell us and it should be fixed."],
  ["privacy", "Your privacy", "Your room is your space. Staff should knock and wait before they come in, unless it is an emergency."],
  ["plan", "Support that fits you", "Your support plan is made with you, not for you. You can ask to change it at any time."],
  ["records", "See what we write", "You can ask to see what we write about you, and say if something is wrong."],
  ["fair", "Being treated fairly", "Everyone here should treat you with respect, whatever your age, faith, race, gender, sexuality or disability."],
  ["rules", "Clear rules and charges", "The house rules and any charges should be explained to you in a way you understand."],
  ["complain", "Saying what's wrong", "You can complain, and it will not get you into trouble. We have to listen and reply."],
  ["advocate", "Someone on your side", "You can have someone independent to help you speak up. Your worker can look in the Services directory for one."],
];
const MARK = [["got", "Got it"], ["ask", "I want to ask"]];

export const rights = {
  id: "rights",
  title: "My rights here",
  short: "My rights",
  card: { art: art(`<path d="M26 18h44v60H26z" fill="var(--c-indigo-soft)"/><path d="M20 18c0-5 12-5 12 0M64 78c0 5 12 5 12 0M36 34h24M36 46h24M36 58h14"/>`),
    line: "Find out what you can expect from your home and your support." },
  words: /right|charter|privacy|fair|respect|what can i expect|advocat|house rules/i,
  init: () => ({ open: "", marks: {}, asks: {}, actions: [] }),

  view(s) {
    const done = RIGHTS.filter(([k]) => s.marks[k]).length, asking = RIGHTS.filter(([k]) => s.marks[k] === "ask");
    return `<div tabindex="-1" class="fl fl-rights">
      <p class="fl-lead">Open each card. Say "Got it", or "I want to ask" if you'd like to know more. You can stop at any time.</p>
      <div class="fl-progress" aria-hidden="true"><i style="width:${Math.round((done / RIGHTS.length) * 100)}%"></i></div>
      <p class="muted">${done} of ${RIGHTS.length} looked at</p>
      <ul class="fl-tiles">${RIGHTS.map(([k, name, say]) => { const m = s.marks[k] ?? "", open = s.open === k || m;
        return `<li class="fl-tile${m === "got" ? " is-have" : m === "ask" ? " is-need" : ""}"><h3>${esc(name)}</h3>
        ${open ? `<p>${esc(say)}</p>${chips(`mark:${k}`, MARK, m, `${name}: got it or ask`, s.open === k && !m ? " data-focus" : "")}
          ${m === "ask" ? field(`rt-ask-${k}`, "Your question (optional, your words)", s.asks[k] ?? "", 'maxlength="120"') : ""}`
        : `<button type="button" class="btn ghost" data-k="open" data-v="${k}" aria-expanded="false">Open this card</button>`}</li>`; }).join("")}</ul>
      ${asking.length ? actionBox("act-rights", { what: `Find out more about: ${list(asking.map(([, n]) => n.toLowerCase()))}`, who: "worker" }) : ""}
    </div>`;
  },
  on(k, v, s, ctx, el) {
    if (k === "open") return RIGHTS.some(([x]) => x === v) && ((s.open = v), true);
    if (k.startsWith("mark:")) { const r = k.slice(5); s.marks[r] = s.marks[r] === v ? "" : v; if (s.marks[r] !== "ask") delete s.asks[r]; return true; }
    if (k.startsWith("rt-ask-")) {
      const t = clean(v, 120);
      if (t === null) { el.value = ""; return REFUSED; }
      return (s.asks[k.slice(7)] = t), true;
    }
  },
  wire(root, s, ctx) { wireFlow(root, rights, s, ctx); },
  lines(s) {
    const out = [], name = (k) => RIGHTS.find(([x]) => x === k)[1].toLowerCase();
    const got = RIGHTS.filter(([k]) => s.marks[k] === "got").map(([k]) => name(k)), ask = RIGHTS.filter(([k]) => s.marks[k] === "ask").map(([k]) => k);
    if (got.length || ask.length) out.push({ text: `Rights explained: ${list([...got, ...ask.map(name)])}.`, who: "both", ref: "rights" });
    if (got.length) out.push({ text: `Said they understood: ${list(got)}.`, who: "tenant", ref: "rights" });
    for (const k of ask) out.push({ text: `Wants to ask more about ${name(k)}${s.asks[k] ? `, in their words: "${s.asks[k]}"` : ""}.`, who: "tenant", ref: `rights:${k}` });
    return out;
  },
  nextUp(s) {
    const left = RIGHTS.find(([k]) => !s.marks[k]);
    if (left) return `Look at: ${left[1].toLowerCase()}.`;
    return RIGHTS.some(([k]) => s.marks[k] === "ask") ? "Agree who finds out the answers, and when." : "All done. Offer a copy of the rights to keep.";
  },
};
