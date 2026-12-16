// SAF-04 "Is someone taking my money?": sort made-up examples, then the tenant's own picture of where this week's money
// went and which parts didn't feel OK. Private, hide-screen exit (sortFlow). Nothing is scored. The worker is prompted
// to follow Valor's safeguarding procedure and to check for exploitation before any warning or eviction step.
import { esc, list, chips, art, area, clean, REFUSED } from "./kit.js";
import { sortFlow, lc, toggle } from "./safety-kit.js";

export const WENT = ["Rent", "Food", "Bills", "Phone", "Travel", "Given to someone", "Lent to someone", "Paying back what I borrowed", "I don't know"];
const FELT = [["ok", "Felt OK"], ["notok", "Didn't feel OK"]];

export const moneyTaken = sortFlow({
  id: "money-taken",
  title: "Is someone taking my money?",
  short: "Is someone taking my money?",
  discreet: "A private check-in",
  card: { art: art(`<path d="M22 40h52l-4 38H26z" fill="var(--c-violet-soft)"/><path d="M34 40c0-10 6-16 14-16s14 6 14 16"/><path d="M60 58l14-26c2-4 8-2 7 2l-9 22" fill="var(--c-pink-soft)"/>`),
    line: "A private look at where your money went this week." },
  words: /money (taken|missing|gone)|taking (my|their|his|her) money|financial abuse|exploit|cuckoo|lend|lent|borrow|loan shark|owes? (money|someone)/i,
  topic: "safety",
  lead: "Here are some made-up things about money and other people. Is each one OK?",
  about: "about money and other people",
  examples: [
    { id: "m1", text: "A friend borrows £5 and pays it back on Friday." },
    { id: "m2", text: "Someone takes your bank card \"to look after it\"." },
    { id: "m3", text: "You buy a mate a coffee because you want to." },
    { id: "m4", text: "Someone says you owe them, but you don't know what for." },
    { id: "m5", text: "Someone comes round every payday and asks for money." },
    { id: "m6", text: "You tell someone no and they are fine about it." },
    { id: "m7", text: "Someone says they'll hurt you if you don't pay." },
  ],
  signs: { title: "Your money is yours", items: ["You choose who to give money to.", "You can say no.", "Your bank card and PIN stay with you.", "A real friend doesn't scare you into paying.", "If someone is taking your money, it is not your fault."] },
  ask: "Is anyone taking your money, or making you give it to them?",
  sgMore: "If money is being taken, check for exploitation before any warning or eviction step for rent or behaviour.",
  more: {
    init: () => ({ went: [], felt: {}, want: "" }),
    view(s) {
      return `<section class="fl-apptcard" aria-labelledby="mt-h"><h2 id="mt-h">My money this week</h2>
        <p>Where did your money go? Tap all that fit. You don't have to say amounts.</p>${chips("went", WENT.map((w) => [w, w]), s.went, "Where my money went")}
        ${s.went.length ? `<p>Did any of these not feel OK?</p><ul class="fl-list">${s.went.map((w) => `<li><b>${esc(w)}</b>${chips(`felt:${w}`, FELT, s.felt[w] ?? "", `${w}: did it feel OK?`)}</li>`).join("")}</ul>
          ${area("mt-want", "What would you like to happen? (optional, your words)", s.want, 'maxlength="300"')}` : ""}</section>`;
    },
    on(k, v, s, ctx, el) {
      if (k === "went" && WENT.includes(v)) { s.went = toggle(s.went, v); if (!s.went.includes(v)) delete s.felt[v]; return true; }
      if (k.startsWith("felt:")) { const w = k.slice(5); if (!s.went.includes(w)) return; return (s.felt[w] = s.felt[w] === v ? "" : v), true; }
      if (k === "mt-want") { const t = clean(v, 300); if (t === null) { el.value = ""; return REFUSED; } return (s.want = t), true; }
    },
    lines(s) {
      const ref = "money-taken:money", out = [], bad = s.went.filter((w) => s.felt[w] === "notok");
      if (s.went.length) out.push({ text: `Where their money went this week, in their picture: ${list(s.went.map(lc))}.`, who: "tenant", ref });
      if (bad.length) out.push({ text: `Didn't feel OK to them: ${list(bad.map(lc))}.`, who: "tenant", ref });
      if (s.want) out.push({ text: `What they would like to happen, in their words: "${s.want}"`, who: "tenant", ref });
      return out;
    },
  },
});
