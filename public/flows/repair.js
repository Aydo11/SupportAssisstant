// Something's broken (TEN-02). What, where, how bad, their words, and a photo slot. The repair report is a contact with
// Valor's repair process, drafted until the worker logs it, plus a date to check it's fixed. The photo stays on this
// device only (never saved in the draft or the note); the note just says one was taken.
import { esc, chips, pairs, art, field, area, actionBox, clean, REFUSED, isoDay, ukDay, wireFlow } from "./kit.js";
import { noteBox, draftLines, lc } from "./safety-kit.js";

export const ITEMS = ["Tap or sink", "Toilet", "Shower or bath", "Heating or hot water", "Lights or sockets", "Door or lock", "Window", "Cooker or fridge", "Damp or mould", "Something else"];
export const ROOMS = ["Kitchen", "Bathroom", "Bedroom", "Living room", "Hall or stairs", "Outside"];
// How bad the repair is (never the person). now = report it today.
export const BAD = [["now", "Dangerous, or no water, heat or power"], ["soon", "Making life hard"], ["wait", "Annoying, but it can wait"]];
const previews = new WeakMap(); // state → object URL of the photo, this page only

export const repair = {
  id: "repair",
  title: "Something's broken",
  short: "Repair",
  card: { art: art(`<path d="M20 30h36v10H40v8" fill="var(--c-sky-soft)"/><path d="M40 52c-3 5-5 8-5 11a5 5 0 0 0 10 0c0-3-2-6-5-11z" fill="var(--c-teal-soft)"/><path d="m62 54 20 20M70 46a8 8 0 1 0 8 8" /><path d="m84 76-6 6" />`),
    line: "Show what's broken, where, and how bad, so it can be reported." },
  words: /repair|broken|leak|drip|boiler|heating|hot water|damp|mould|landlord|fix/i,
  init: () => ({ item: "", room: "", bad: "", words: "", photo: false, check: "", actions: [] }),

  view(s) {
    const url = previews.get(s);
    return `<div tabindex="-1" class="fl fl-repair">
      <h2>What's broken?</h2>${chips("item", pairs(ITEMS), s.item, "What's broken?")}
      ${s.item ? `<h2>Where is it?</h2>${chips("room", pairs(ROOMS), s.room, "Where is it?")}
        <h2>How bad is it?</h2>${chips("bad", BAD, s.bad, "How bad is it?")}
        ${s.bad === "now" ? `<section class="fl-next" aria-labelledby="rp-w"><h3 id="rp-w">For the worker</h3><p class="fl-small">Report this today through Valor's repair process. If there is danger now, like fire, a gas smell or water near electrics, get everyone out and call the emergency services.</p></section>` : ""}
        ${area("rp-words", "What's wrong? (your words)", s.words, 'maxlength="200" placeholder="e.g. It drips all night"')}
        <h2>Photo (optional)</h2>
        ${s.photo ? `${url ? `<img src="${esc(url)}" alt="Your photo of what's broken" style="max-width:min(100%,320px);border-radius:8px;display:block">` : '<p class="muted">A photo was taken on this device.</p>'}
          <button type="button" class="btn ghost sm" data-k="rp-nophoto" data-v="" data-focus>Take the photo off</button>`
          : `<div class="act-f fl-f"><label class="label" for="rp-photo">Add a photo</label><input id="rp-photo" type="file" accept="image/*"></div>`}
        <p class="muted fl-small">The photo stays on this device. Your worker adds it when they log the repair.</p>
        ${actionBox("act-rep", { what: `Report the repair: ${lc(s.item)}${s.room ? ` in the ${lc(s.room)}` : ""}`, kind: "contact", who: "worker", label: "Add the repair report" })}
        <p class="muted fl-small">It stays a draft until your worker logs it.</p>
        ${field("rp-check", "When shall we check it's fixed? (optional)", s.check, 'type="date"')}` : ""}
      ${noteBox(repair.lines(s))}
    </div>`;
  },
  on(k, v, s, ctx, el) {
    if (k === "item" && ITEMS.includes(v)) return (s.item = s.item === v ? "" : v), true;
    if (k === "room" && ROOMS.includes(v)) return (s.room = s.room === v ? "" : v), true;
    if (k === "bad" && BAD.some(([x]) => x === v)) return (s.bad = s.bad === v ? "" : v), true;
    if (k === "rp-words") { const t = clean(v, 200); if (t === null) { el.value = ""; return REFUSED; } return (s.words = t), true; }
    if (k === "rp-check") return (s.check = isoDay(v)), true;
    if (k === "rp-photo") {
      const f = el.files?.[0];
      if (el.files && !f?.type?.startsWith("image/")) return "That isn't a photo. Try again.";
      if (f && typeof URL !== "undefined") previews.set(s, URL.createObjectURL(f));
      el.blur?.(); // a file box is done once picked: redraw now, not when they leave it
      return (s.photo = !!(f || v)), "Photo added.";
    }
    if (k === "rp-nophoto") { const u = previews.get(s); if (u) URL.revokeObjectURL(u); previews.delete(s); return (s.photo = false), "Photo taken off."; }
  },
  wire(root, s, ctx) { wireFlow(root, repair, s, ctx); },
  lines(s) {
    if (!s.item) return [];
    const ref = "repair", out = [{ text: `Repair: ${lc(s.item)}${s.room ? ` in the ${lc(s.room)}` : ""}.${s.words ? ` In their words: "${s.words}"` : ""}`, who: "tenant", ref }];
    if (s.bad) out.push({ text: `How bad they said it is: ${lc(BAD.find(([x]) => x === s.bad)[1])}.${s.bad === "now" ? " To report today." : ""}`, who: "tenant", ref });
    if (s.photo) out.push({ text: "Photo taken, to add when the repair is logged.", who: "tenant", ref });
    if (s.check) out.push({ text: `Check it's fixed by ${ukDay(s.check)}.`, who: "both", ref });
    return [...out, ...draftLines(s, ref)];
  },
  nextUp(s) {
    if (!s.item) return "Tap what's broken.";
    if (!s.room) return "Say where it is.";
    if (!s.bad) return "Say how bad it is.";
    if (!(s.actions ?? []).some((a) => a.kind)) return s.bad === "now" ? "Add the repair report and log it today." : "Add the repair report.";
    return s.check ? "Done. Worker: log the repair and confirm it." : "Pick a date to check it's fixed.";
  },
};
