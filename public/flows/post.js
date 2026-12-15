// Letter sort (after the "Opening and sorting post" clip): put each letter on a pile, by tap or drag.
// Practice letters first, clearly labelled and fictional; then their own (what it is and who from, nothing private).
// A reply date on their own letter is only stated once someone checked it on the letter itself.
export const BINS = { action: "Needs action", keep: "Keep", help: "Ask for help" };
export const PRACTICE_LETTERS = [
  { id: "p1", from: "Repairs team", what: "Repair visit: please reply", reply: "Tuesday 9 June", practice: true },
  { id: "p2", from: "Your bank", what: "Monthly statement", practice: true },
  { id: "p3", from: "Council Tax", what: "A bill you don't understand", practice: true },
];
const plural = (n) => `${n} practice letter${n > 1 ? "s" : ""}`;
const find = (api, id) => api.D().letters.find((y) => y.id === id);

export default {
  title: "Sort my post", short: "Letter sort", words: /\bpost\b|letters?|paperwork/i,
  lines(d, { list, ukDay }) {
    const ls = (d.letters ?? []).filter((x) => x.bin), real = ls.filter((x) => !x.practice), prac = ls.filter((x) => x.practice), out = [];
    const when = (x) => (x.reply && (x.checked || x.practice) ? ` (reply by ${x.practice ? x.reply : ukDay(x.reply)}${x.practice ? "" : ", date checked on the letter"})` : x.reply ? " (reply date not checked yet)" : "");
    if (prac.length) out.push({ text: `Practised sorting ${plural(prac.length)} (not real post).`, back: `You practised with ${plural(prac.length)}.` });
    for (const [b, w] of Object.entries(BINS)) { const r = real.filter((x) => x.bin === b);
      if (r.length) out.push({ text: `${w}: ${list(r.map((x) => `${x.what}${x.from ? ` from ${x.from}` : ""}${when(x)}`))}.`, back: `${w}: ${list(r.map((x) => `${x.what}${when(x).replace(", date checked on the letter", "")}`))}.` }); }
    return out;
  },
  view(d, { esc, field, day }) {
    d.letters ??= PRACTICE_LETTERS.map((x) => ({ ...x }));
    const letter = (x) => `<li class="act-letter${x.practice ? " practice" : ""}" data-id="${esc(x.id)}" draggable="true" id="lt-${esc(x.id)}" tabindex="-1">
      <div>${x.practice ? '<span class="pill soft">Practice letter</span> ' : ""}<b>${esc(x.what)}</b>${x.from ? `<span class="muted"> from ${esc(x.from)}</span>` : ""}</div>
      ${x.reply ? `<div class="muted">Reply by ${esc(x.practice ? x.reply : day(x.reply))}${x.practice ? "" : x.checked ? " · checked on the letter" : ' · <span class="pill warn">Check the date on the letter</span>'}</div>` : ""}
      <div class="seg" role="group" aria-label="Which pile for ${esc(x.what)}?">${Object.entries(BINS).map(([k, w]) => `<button type="button" data-act="bin" data-v="${k}" data-id="${esc(x.id)}" aria-pressed="${x.bin === k}">${w}</button>`).join("")}</div>
      ${!x.practice && x.reply ? `<button type="button" class="btn ghost sm" data-act="ltcheck" data-v="${esc(x.id)}" aria-pressed="${!!x.checked}">I checked the date on the letter</button>` : ""}
      ${x.practice ? "" : `<button type="button" class="btn ghost sm" data-act="ltdel" data-v="${esc(x.id)}" aria-label="Remove ${esc(x.what)}">✕</button>`}</li>`;
    const left = d.letters.filter((x) => !x.bin);
    return `<p class="act-lead">Put each letter on a pile. Tap a pile, or drag the letter onto it.</p>
      ${left.length ? `<h2>To sort (${left.length})</h2><ul class="act-letters">${left.map(letter).join("")}</ul>` : '<p class="good">All sorted.</p>'}
      <div class="act-bins">${Object.entries(BINS).map(([k, w]) => { const on = d.letters.filter((x) => x.bin === k);
        return `<section class="act-bin" data-bin="${k}" aria-labelledby="bin-${k}"><h2 id="bin-${k}">${w} (${on.length})</h2><ul class="act-letters">${on.map(letter).join("")}</ul></section>`; }).join("")}</div>
      <details class="act-add"><summary>Add one of your own letters</summary><p class="muted">Only what it is and who it's from. Don't type private details.</p><div class="act-grid2">
        ${field("lt-what", "What is it about?", "", 'maxlength="60" placeholder="e.g. Universal Credit appointment"')}${field("lt-from", "Who is it from?", "", 'maxlength="40"')}${field("lt-reply", "Reply by (if it says)", "", 'type="date"')}</div>
        <button type="button" class="btn" data-act="ltadd">Add letter</button></details>`;
  },
  on: {
    bin: (v, b, api) => { const x = find(api, b.dataset.id); x.bin = x.bin === v ? "" : v; x.by = api.by(); api.save(x.bin ? `${x.what}: ${BINS[v]}` : `${x.what}: back to sort`); api.dlg.querySelector(`#lt-${CSS.escape(x.id)} [data-v="${v}"]`)?.focus(); },
    ltcheck: (v, b, api) => { const x = find(api, v); x.checked = !x.checked; api.save(); },
    ltdel: (v, b, api) => { const d = api.D(); d.letters = d.letters.filter((x) => x.id !== v); api.save("Removed."); },
    ltadd: (v, b, api) => { const what = api.val("lt-what"); if (!what) { api.say("Say what the letter is about first."); return api.dlg.querySelector("#lt-what").focus(); }
      api.D().letters.push({ id: api.newId("l"), what, from: api.val("lt-from"), reply: api.val("lt-reply"), checked: false, by: api.by() }); api.save(`Added: ${what}. Now put it on a pile.`); },
  },
  // Optional drag: a letter onto a pile. Tapping a pile does the same.
  wire(dlg, api) {
    dlg.querySelectorAll(".act-letter[draggable]").forEach((li) => (li.ondragstart = (e) => e.dataTransfer.setData("text/plain", li.dataset.id)));
    dlg.querySelectorAll(".act-bin").forEach((bin) => { bin.ondragover = (e) => e.preventDefault();
      bin.ondrop = (e) => { e.preventDefault(); const x = find(api, e.dataTransfer.getData("text/plain")); if (!x) return; x.bin = bin.dataset.bin; x.by = api.by(); api.save(`${x.what}: ${BINS[x.bin]}`); }; });
  },
};
