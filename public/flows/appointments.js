// OFF-02 "All my appointments": probation, court, the drug service and the rest in one list, by date. Two on the same
// day less than 2 hours apart (or one with no time) are a clash, shown in words, not colour only. Asking a service to
// move one is a booking: drafted until the worker confirms it.
import { esc, list, chips, art, field, actionBox, clean, REFUSED, isoDay, ukDay, wireFlow } from "./kit.js";
import { noteBox, draftLines } from "./safety-kit.js";

export const KINDS = ["Probation", "Court", "Drug and alcohol service", "GP or health", "Jobcentre", "Housing", "Other"];
const GAP = 120; // minutes: closer than this on the same day is a clash
const MAX = 20;
const mins = (t) => (t ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3)) : null);
const nameOf = (a) => (a.kind === "Other" && a.other ? a.other : a.kind);
const whenOf = (a) => [ukDay(a.date), a.time].filter(Boolean).join(", ");
const sorted = (s) => [...s.appts].sort((a, b) => (a.date + (a.time || "99")).localeCompare(b.date + (b.time || "99")));
// Every pair that clashes, in date order.
export function clashes(appts) {
  const out = [], all = [...appts].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  all.forEach((a, i) => all.slice(i + 1).forEach((b) => {
    if (a.date === b.date && (!a.time || !b.time || Math.abs(mins(a.time) - mins(b.time)) < GAP)) out.push([a, b]);
  }));
  return out;
}

export const appointments = {
  id: "appointments",
  title: "All my appointments",
  short: "All my appointments",
  card: { art: art(`<rect x="16" y="22" width="64" height="58" rx="6" fill="var(--c-sky-soft)"/><path d="M16 38h64M32 16v12M64 16v12"/><circle cx="58" cy="58" r="8" fill="var(--c-pink-soft)"/><path d="M58 66v10"/>`),
    line: "Put probation, court and other appointments in one list and spot clashes." },
  words: /probation|court|appointments|clash|reporting|missed appointment|drug service|recall/i,
  init: () => ({ n: 0, kind: "", draft: {}, appts: [], actions: [] }),

  view(s) {
    const cl = clashes(s.appts), d = s.draft ?? {}, clashIds = new Set(cl.flat().map((a) => a.id));
    return `<div tabindex="-1" class="fl fl-appts">
      <p class="fl-lead">Add each appointment. We'll put them in date order and show any that clash.</p>
      <section class="fl-apptcard" aria-labelledby="aps-h"><h2 id="aps-h">My appointments</h2>
        ${s.appts.length ? `<ul class="fl-list">${sorted(s).map((a) => `<li${s.landed === a.id ? " data-landed" : ""}><b>${esc(nameOf(a))}</b>: ${esc(whenOf(a) || "no date yet")}${a.where ? ` at ${esc(a.where)}` : ""}
          ${clashIds.has(a.id) ? ' <span class="pill AMBER">Clash</span>' : ""} <button type="button" class="btn ghost sm" data-k="del" data-v="${a.id}" aria-label="Remove ${esc(nameOf(a))} ${esc(whenOf(a))}">Remove</button></li>`).join("")}</ul>`
          : '<p class="muted">Nothing yet.</p>'}</section>
      ${cl.length ? `<section class="fl-next" aria-labelledby="aps-cl"><h2 id="aps-cl">Clashes</h2><ul class="fl-list">${cl.map(([a, b]) => `<li>${esc(nameOf(a))} (${esc(whenOf(a))}) and ${esc(nameOf(b))} (${esc(whenOf(b))}) are close together.</li>`).join("")}</ul>
        <p>Ask one of the services to move it. If you can't get to a probation appointment, tell your probation officer before, not after.</p>
        ${actionBox("act-move", { what: `Ask ${nameOf(cl[0][1])} to move the appointment on ${ukDay(cl[0][1].date)}`, kind: "booking", who: "both" })}</section>` : ""}
      ${s.appts.length < MAX ? `<h2>Add an appointment</h2>${chips("kind", KINDS.map((k) => [k, k]), s.kind, "Who is it with?")}
        ${s.kind === "Other" ? field("ap-other", "Who with? (your words)", d["ap-other"], 'maxlength="40"') : ""}
        <div class="act-grid2">${field("ap-date", "Date", d["ap-date"], 'type="date"')}${field("ap-time", "Time (optional)", d["ap-time"], 'type="time"')}</div>
        ${field("ap-where", "Where? (optional)", d["ap-where"], 'maxlength="60"')}
        <button type="button" class="btn" data-k="add" data-v="">Add to my list</button>` : `<p class="muted">${MAX} appointments at most.</p>`}
      ${noteBox(appointments.lines(s))}
    </div>`;
  },
  on(k, v, s, ctx, el, root) {
    s.landed = "";
    if (k === "kind") return (s.kind = s.kind === v ? "" : KINDS.includes(v) ? v : ""), true;
    if (k === "del") { const i = s.appts.findIndex((a) => a.id === v); return i < 0 ? undefined : (s.appts.splice(i, 1), "Removed."); }
    // Half-filled boxes survive a redraw (tapping "who with" after the date). Nothing with a long number is kept.
    if (/^ap-(date|time|where|other)$/.test(k)) { (s.draft ??= {})[k] = clean(v, 60) ?? ""; return; }
    if (k !== "add") return;
    const val = (id) => root.querySelector(`#${id}`)?.value ?? "";
    if (!s.kind) return "Pick who the appointment is with first.";
    const date = isoDay(val("ap-date")), time = /^\d{2}:\d{2}$/.test(val("ap-time")) ? val("ap-time") : "";
    if (!date) return "Add the date first.";
    const where = clean(val("ap-where"), 60), other = s.kind === "Other" ? clean(val("ap-other"), 40) : "";
    if (where === null || other === null) return REFUSED;
    if (s.appts.length >= MAX) return `${MAX} appointments at most.`;
    const a = { id: `a${++s.n}`, kind: s.kind, other, date, time, where };
    s.appts.push(a); s.kind = ""; s.draft = {}; s.landed = a.id;
    const c = clashes(s.appts).find((p) => p.includes(a));
    return c ? `Added. It clashes with ${nameOf(c[0] === a ? c[1] : c[0])}.` : "Added to your list.";
  },
  wire(root, s, ctx) { wireFlow(root, appointments, s, ctx); },
  lines(s) {
    if (!s.appts.length) return [];
    const ref = "appointments", out = [{ text: `Appointments in one list: ${list(sorted(s).map((a) => `${nameOf(a)} (${whenOf(a)}${a.where ? `, ${a.where}` : ""})`))}.`, who: "both", ref }];
    for (const [a, b] of clashes(s.appts)) out.push({ text: `Clash: ${nameOf(a)} (${whenOf(a)}) and ${nameOf(b)} (${whenOf(b)}).`, who: "both", ref });
    return [...out, ...draftLines(s, ref)];
  },
  nextUp(s) {
    if (!s.appts.length) return "Add the first appointment.";
    const cl = clashes(s.appts);
    if (cl.length && !(s.actions ?? []).some((a) => a.kind)) return "Agree who asks a service to move the clashing appointment.";
    return "Check nothing is missing, then agree how they'll keep the list handy.";
  },
};
