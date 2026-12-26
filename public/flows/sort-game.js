// Practice sorting games: made-up bills or letters go on piles, by tap (keyboard too) or drag. Each one gets kind, plain
// feedback once it is on a pile. Nothing is the tenant's own: the note says it was practice, with the score. Never advice.
import { esc, chips, art, wireFlow } from "./kit.js";
import { noteBox } from "./safety-kit.js";

// items: [{ id, name, from, ok: [piles that fit, the usual one first], why, next? }]
export function score(items, got = {}) {
  const sorted = items.filter((x) => got[x.id]), right = sorted.filter((x) => x.ok.includes(got[x.id]));
  return { total: items.length, sorted: sorted.length, right: right.length, again: sorted.filter((x) => !x.ok.includes(got[x.id])).map((x) => x.name) };
}

export function sortGame(cfg) {
  const { id, items, piles } = cfg, pileName = (k) => piles.find(([p]) => p === k)?.[1] ?? "";
  const flow = {
    id, title: cfg.title, short: cfg.short, card: cfg.card, words: cfg.words,
    init: () => ({ got: {} }),
    view(s) {
      const sc = score(items, s.got);
      return `<div tabindex="-1" class="fl fl-sortgame">
        <p class="fl-lead">${esc(cfg.lead)}</p><p class="muted fl-small">Practice only. These are made up, not yours.</p>
        <div class="fl-progress" aria-hidden="true"><i style="width:${Math.round((100 * sc.sorted) / sc.total)}%"></i></div>
        <p class="fl-small"><b>${sc.sorted} of ${sc.total} sorted.</b>${sc.sorted ? ` ${sc.right} in the usual pile.` : ""}</p>
        <ul class="fl-piles" aria-label="Piles">${piles.map(([k, w]) => `<li data-drop="${k}"><b>${esc(w)}</b> <span class="muted">${items.filter((x) => s.got[x.id] === k).length}</span></li>`).join("")}</ul>
        <ul class="fl-tiles">${items.map((x) => { const at = s.got[x.id], fit = at && x.ok.includes(at);
          return `<li class="fl-tile${at ? (fit ? " is-have" : " is-need") : ""}" draggable="true" data-drag="${esc(x.id)}"><h3>${esc(x.name)}</h3>${x.from ? `<p class="muted fl-small">${esc(x.from)}</p>` : ""}
            ${chips(`pile:${x.id}`, piles, at ?? "", `${x.name}: which pile?`)}
            ${at ? `<p class="fl-fb" role="note">${fit ? "<b>Good thinking.</b>" : `<b>Have another look.</b> Most people put this in “${esc(pileName(x.ok[0]))}”.`} ${esc(x.why)}</p>
              ${x.next ? `<p class="fl-small"><b>What to do next:</b> ${esc(x.next)}</p>` : ""}` : ""}</li>`; }).join("")}</ul>
        ${sc.sorted === sc.total ? `<p class="fl-summary"><b>All sorted: ${sc.right} of ${sc.total} in the usual pile.</b><span>${esc(cfg.done)}</span></p>` : ""}
        <button type="button" class="btn ghost" data-k="again" data-v="">Start again</button>
        ${noteBox(flow.lines(s))}
      </div>`;
    },
    on(k, v, s) {
      if (k === "again") return (s.got = {}), "Cleared. Have another go.";
      const x = k.startsWith("pile:") && items.find((y) => y.id === k.slice(5));
      if (!x || !piles.some(([p]) => p === v)) return;
      if (s.got[x.id] === v) delete s.got[x.id]; else s.got[x.id] = v;
      return !s.got[x.id] ? true : x.ok.includes(v) ? `${x.name}: ${pileName(v)}. Good thinking.` : `${x.name}: have another look.`;
    },
    wire(root, s, ctx) {
      wireFlow(root, flow, s, ctx);
      if (root._drag) return;
      root._drag = true; // optional drag: drop a tile on a pile, the same as tapping that pile's button
      root.addEventListener("dragstart", (e) => { const t = e.target.closest?.("[data-drag]"); if (t) e.dataTransfer.setData("text/plain", t.dataset.drag); });
      root.addEventListener("dragover", (e) => { if (e.target.closest?.("[data-drop]")) e.preventDefault(); });
      root.addEventListener("drop", (e) => { const p = e.target.closest?.("[data-drop]"), it = e.dataTransfer.getData("text/plain"); if (!p || !it) return; e.preventDefault();
        const b = root.querySelector(`[data-k="pile:${CSS.escape(it)}"][data-v="${CSS.escape(p.dataset.drop)}"]`); if (b?.getAttribute("aria-pressed") !== "true") b?.click(); });
    },
    lines(s) {
      const sc = score(items, s.got);
      if (!sc.sorted) return [];
      return [{ text: `Practised sorting made-up ${cfg.things} (not their own): ${sc.sorted === sc.total ? `all ${sc.total} sorted` : `${sc.sorted} of ${sc.total} sorted`}, ${sc.right} in the usual pile.${sc.again.length ? ` Talked through: ${sc.again.map((w) => w.toLowerCase()).join(", ")}.` : ""}`, who: "tenant", ref: id }];
    },
    nextUp(s) {
      const sc = score(items, s.got);
      return sc.sorted < sc.total ? `Put ${items.find((x) => !s.got[x.id]).name.toLowerCase()} on a pile.` : sc.again.length ? `Talk about ${sc.again[0].toLowerCase()}.` : "Read back what goes in the note.";
    },
  };
  return flow;
}

// ---------- Bills sort ----------
export const BILLS = [
  { id: "rent", name: "Service charge", from: "Your housing provider: £12 a week, with your electricity included", ok: ["first"], why: "This keeps your home. It is a priority bill, so it comes first." },
  { id: "ctax", name: "Council tax", from: "Brookfield Council: £18 this month", ok: ["first"], why: "Council tax is a priority bill. If it is not paid, the council can take strong action." },
  { id: "fine", name: "Court fine", from: "The court: £20 this month", ok: ["first", "advice"], why: "A court fine must be paid. It is a priority bill too. If you can't pay, ask for help early." },
  { id: "phone", name: "Mobile phone", from: "Phone contract: £15 this month", ok: ["soon"], why: "Your phone matters, but it comes after your home, council tax and court fines." },
  { id: "tv", name: "TV licence", from: "£13 this month", ok: ["soon", "first"], why: "You need one to watch live TV. Pay it soon, after the priority bills. You can pay a bit at a time." },
  { id: "catalogue", name: "Catalogue debt", from: "Shop-at-home catalogue: £60 owed", ok: ["wait", "advice"], why: "This is not a priority bill. It can wait while you pay the priority ones. Debt advice can help agree a small payment." },
  { id: "shark", name: "Cash loan offer", from: "A man at the shop: “£200 today, no checks, pay me back £400”", ok: ["advice"], why: "This sounds like a loan shark. That is illegal lending. Don't borrow. Tell your support worker." },
];
export const billsSort = sortGame({
  id: "bills-sort", title: "Bills sort: what to pay first", short: "Bills sort", things: "bills", items: BILLS,
  piles: [["first", "Pay first"], ["soon", "Pay soon"], ["wait", "Can wait"], ["advice", "Get advice"]],
  lead: "Put each bill on a pile. Tap a pile, or drag the bill onto it.",
  done: "What you pay for your home, council tax and court fines are priority bills. Pay those first. So are gas and electric, if you pay for those yourself.",
  card: { art: art(`<rect x="12" y="18" width="40" height="52" rx="4" fill="var(--amber-soft)"/><path d="M20 32h24M20 42h24M20 52h14"/><rect x="48" y="40" width="36" height="40" rx="4" fill="var(--card)"/><path d="M56 54l6 6 12-12"/>`),
    line: "Practise putting made-up bills in order: what to pay first and when to get advice." },
  words: /bill|priority|council tax|energy|gas|electric|debt|loan|arrear|budget/i,
});

// ---------- Which letter is urgent? ----------
export const LETTERS = [
  { id: "evict", name: "Notice seeking possession", from: "From your landlord", ok: ["now"], why: "This is a legal letter about your home. It must not be ignored.", next: "Show it to your support worker today. Ask your support worker before you reply or sign anything." },
  { id: "final", name: "Final notice: £86 unpaid", from: "A debt collection company", ok: ["now"], why: "A final notice means they may take action soon.", next: "Ask your support worker to help you call them today about a payment plan." },
  { id: "uc", name: "Upload your fit note by Friday", from: "Universal Credit (DWP), in your journal", ok: ["week", "now"], why: "There is a date. If you miss it, your payment could change.", next: "Upload it before Friday. Ask your worker to help if you are not sure how." },
  { id: "ctax", name: "Council tax reminder: payment missed", from: "Brookfield Council", ok: ["week", "now"], why: "Council tax is a priority bill. A reminder gives you a few days.", next: "Pay what is missed, or ask your support worker to help you call the council." },
  { id: "gp", name: "Your appointment: Tuesday at 10:20am", from: "Elm Road Surgery", ok: ["week"], why: "It is soon, but there is nothing to pay or sign.", next: "Put it in your phone or calendar. Call the surgery if you can't go." },
  { id: "bank", name: "Your monthly statement", from: "Your bank", ok: ["later"], why: "Nothing to do by a date. It is good to check it.", next: "Look for anything you don't know about, then keep it in a safe place." },
  { id: "junk", name: "You've WON a holiday! Call now!", from: "A company you've never heard of", ok: ["junk"], why: "This is junk mail. It wants your details or money.", next: "Never give bank details. Put it in the recycling." },
];
export const letterUrgent = sortGame({
  id: "letter-urgent", title: "Which letter is urgent?", short: "Urgent letters", things: "letters", items: LETTERS,
  piles: [["now", "Today"], ["week", "This week"], ["later", "Can wait"], ["junk", "Junk"]],
  lead: "Read each letter. How soon does it need doing? Tap a pile, or drag the letter onto it.",
  done: "Legal letters, like a notice about your home, go to your support worker the same day.",
  card: { art: art(`<rect x="10" y="26" width="56" height="40" rx="4" fill="var(--c-indigo-soft)"/><path d="m10 30 28 20 28-20"/><circle cx="72" cy="30" r="14" fill="var(--amber-soft)"/><path d="M72 22v10M72 37v1"/>`),
    line: "Practise spotting which made-up letters need doing today, this week or not at all." },
  words: /letter|post|notice|eviction|possession|council tax|dwp|universal credit|paperwork/i,
});
