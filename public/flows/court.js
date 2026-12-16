// OFF-05 "Ready for court": a court card (when, where, how to get there, what to bring, who to tell, who's coming).
// Not legal advice. Legal help comes only from the Services directory, and contacting one stays drafted until the
// worker confirms it. Private: it is about a charge or conviction.
import { esc, list, chips, pairs, art, field, actionBox, clean, REFUSED, isoDay, ukDay, wireFlow } from "./kit.js";
import { gate, stopBtn, said } from "./health-kit.js";
import { noteBox, draftLines, kindOf, toggle } from "./safety-kit.js";

export const TRAVEL = ["Walk", "Bus", "Train", "Lift from someone", "Taxi"];
export const BRING = ["The court letter", "Photo ID", "Papers from my solicitor", "Money or a pass for travel", "My medicines", "Something to eat and drink", "Glasses"];
export const TELL = ["My solicitor", "My probation officer", "My worker", "Work or college", "Family or a friend"];
const SOLICITOR = [["yes", "Yes"], ["no", "No"], ["unsure", "Not sure"]];
// The directory has no legal topic: legal help is any directory entry whose name or notes say so. Never made up.
export const legalHelp = (services = []) => services.filter((x) => x?.name && /legal|solicitor|law\b|lawyer|court|witness/i.test(`${x.name} ${x.notes ?? ""}`));

export const court = {
  id: "court",
  title: "Ready for court",
  short: "Court card",
  private: true,
  discreet: "A private card",
  card: { art: art(`<path d="M20 78h56M28 70h40" /><rect x="30" y="20" width="36" height="16" rx="4" fill="var(--c-indigo-soft)" transform="rotate(-30 48 28)"/><path d="M52 40l14 24" stroke-width="6"/>`),
    line: "Make a court card: when, where, how to get there and what to bring." },
  words: /court|hearing|magistrate|crown|solicitor|trial|warrant|bail|sentenc/i,
  init: () => ({ ok: "", date: "", time: "", place: "", travel: "", leave: "", bring: [], tell: [], coming: "", solicitor: "", svc: "", actions: [] }),

  view(s, ctx = {}) {
    if (s.ok !== "yes") return gate(s, "fl-court", "This is private. We'll make a card to help you get to court on time.");
    const help = legalHelp(ctx.services), svc = help.find((x) => x.id === s.svc);
    return `<div tabindex="-1" class="fl fl-court">
      <section class="fl-apptcard" aria-labelledby="ct-card"><h2 id="ct-card">My court card</h2><dl>
        ${[["When", [ukDay(s.date), s.time].filter(Boolean).join(", ")], ["Where", s.place], ["Getting there", [s.travel, s.leave && `leave by ${s.leave}`].filter(Boolean).join(", ")],
          ["Bring", list(s.bring)], ["Tell", list(s.tell)], ["Coming with me", s.coming]].map(([w, x]) => `<div><dt>${w}</dt><dd>${esc(x || "–")}</dd></div>`).join("")}</dl></section>
      <h2>When and where</h2><div class="act-grid2">${field("ct-date", "Date", s.date, 'type="date"')}${field("ct-time", "Time", s.time, 'type="time"')}</div>
      ${field("ct-place", "Which court? (from your letter)", s.place, 'maxlength="80"')}
      <h2>Getting there</h2>${chips("travel", pairs(TRAVEL), s.travel, "How I'll get there")}
      ${field("ct-leave", "What time will you leave?", s.leave, 'type="time"')}
      <p class="muted fl-small">Leave extra time. There may be a queue to get in.</p>
      <h2>What to bring</h2>${chips("bring", pairs(BRING), s.bring, "What to bring")}
      <h2>Who to tell</h2>${chips("tell", pairs(TELL), s.tell, "Who to tell")}
      ${field("ct-coming", "Is anyone coming with you? (first name, optional)", s.coming, 'maxlength="30"')}
      <h2>Do you have a solicitor for this?</h2>${chips("solicitor", SOLICITOR, s.solicitor, "Do you have a solicitor?")}
      ${s.solicitor && s.solicitor !== "yes" ? (help.length ? `<p class="muted fl-small">Legal help from the Services directory. Only if you want it.</p>${chips("svc", help.map((x) => [x.id, x.name]), s.svc, "Legal help")}`
        : '<p class="muted">No legal help in the Services directory yet. Your worker can ask a manager to add the local one.</p>') : ""}
      ${svc ? actionBox("act-ct", { what: `Contact ${svc.name} about the court date`, kind: kindOf(svc), who: "both" }) : ""}
      <section class="fl-next" aria-labelledby="ct-legal"><h2 id="ct-legal">This is not legal advice</h2>
        <p>Your solicitor gives legal advice. If something stops you getting to court, tell your solicitor or the court before the day.</p></section>
      ${noteBox(court.lines(s))}
      ${stopBtn}
    </div>`;
  },
  on(k, v, s, ctx = {}, el) {
    if (k === "ok") return (s.ok = v), true;
    if (k === "travel" || k === "solicitor") { s[k] = s[k] === v ? "" : v; if (k === "solicitor" && s.solicitor === "yes") s.svc = ""; return true; }
    if (k === "bring" && BRING.includes(v)) return (s.bring = toggle(s.bring, v)), true;
    if (k === "tell" && TELL.includes(v)) return (s.tell = toggle(s.tell, v)), true;
    if (k === "svc") { if (!legalHelp(ctx.services).some((x) => x.id === v)) return; return (s.svc = s.svc === v ? "" : v), true; }
    if (k === "ct-date") return (s.date = isoDay(v)), true;
    if (k === "ct-time" || k === "ct-leave") return (s[k === "ct-time" ? "time" : "leave"] = /^\d{2}:\d{2}$/.test(v) ? v : ""), true;
    if (k === "ct-place" || k === "ct-coming") {
      const t = clean(v, k === "ct-place" ? 80 : 30);
      if (t === null) { el.value = ""; return REFUSED; }
      return (s[k === "ct-place" ? "place" : "coming"] = t), true;
    }
  },
  wire(root, s, ctx) { wireFlow(root, court, s, ctx); },
  lines(s) {
    const ref = "court";
    if (s.ok === "no") return [{ text: "Chose not to make a court card today.", who: "tenant", ref }];
    if (s.ok !== "yes") return [];
    const got = [[[ukDay(s.date), s.time].filter(Boolean).join(", "), "when"], [s.place && `"${s.place}"`, "where"], [s.travel && s.travel.toLowerCase(), "getting there"], [s.leave, "leaving at"],
      [list(said(s.bring, BRING)), "bring"], [list(said(s.tell, TELL)), "tell"], [s.coming, "coming with them"]].filter(([x]) => x).map(([x, w]) => `${w}: ${x}`);
    const out = got.length ? [{ text: `Court card made. ${got.join("; ")}.`, who: "both", ref }] : [];
    if (s.solicitor) out.push({ text: `Has a solicitor for this: ${({ yes: "yes", no: "no", unsure: "not sure" })[s.solicitor]}.`, who: "tenant", ref });
    return [...out, ...draftLines(s, ref)];
  },
  nextUp(s) {
    if (s.ok !== "yes") return s.ok === "no" ? "Nothing today. Ask again another time." : "Ask if they'd like to make a court card.";
    if (!s.date || !s.place) return "Add the date and the court from the letter.";
    if (!s.travel) return "Plan how they'll get there.";
    if (!s.solicitor) return "Ask if they have a solicitor.";
    return "Read back what goes in the note.";
  },
};
