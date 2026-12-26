// The detailed summary for the council: one PDF for a visit or a stretch of time, made only from signed notes. No AI, nothing added,
// and it is sent nowhere: the worker reads it, a manager checks it, then they send it the way the council asks.
// What was not written down is said as "not recorded", and gaps and missed visits are listed. Safeguarding details are always left out. Pure.
import { sessions, contactEvery, daysBetween, goalsOf, writtenLabel } from "./timeline.js";
import { noteFacts, noteKind } from "./notepage.js";
import { hasConcern } from "./residentsummary.js";
import { riskRows, toCsv } from "./exportlog.js";
import { reviewQuarters } from "./review.js";
import { stopsFor } from "./journey.js";
import { folderName, noStaffFiles } from "./filemeta.js";
import { current, statusOf } from "./materialstore.js";
import { stepEvents, independence, independenceLine } from "./outcomes.js";

const day = (iso) => new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).replace(",", "");
const uk = (iso) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "");
const has = (x) => String(x ?? "").trim();
const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
const STOP = { done: "Done, proof on file", talk: "Done, no proof on file", tried: "Visited, focus not finished yet", current: "This week", overdue: "Not done yet", upcoming: "Coming up" };
const HELD = "A safeguarding concern was raised at this visit. The details are kept in the safeguarding record and are not in this report.";

// The visits it covers, oldest first. noteId: just that one.
export function covered(r, { from = "", to = "", noteId = "" } = {}) {
  return sessions(r).filter((s) => !s.swap && (noteId ? s.id === noteId : (!from || s.date >= from) && (!to || s.date <= to))).sort((a, b) => a.date.localeCompare(b.date));
}
// Stretches with no contact longer than the contact this person should get.
export function gapsIn(r, list, from, to) {
  const start = from > (r.moveIn ?? "") ? from : r.moveIn || from, seen = [...new Set(list.filter((s) => s.type !== "Missed").map((s) => s.date))], edges = [start, ...seen, to].filter(Boolean);
  return edges.slice(1).map((d, i) => ({ from: edges[i], to: d, days: daysBetween(edges[i], d) })).filter((g) => g.days > contactEvery(r));
}

// The worker's words for a concern can turn up in a title, a result or a next step too: any line that has them is left out.
const holds = (s, text) => !!has(s.safeguardingNote) && String(text ?? "").toLowerCase().includes(has(s.safeguardingNote).toLowerCase().replace(/[.!?]+$/, ""));
// What they said, word for word, from every visit covered: the boxes that hold only their exact words, and in older notes only what the
// note says they said. Any other quote in a note may be a form's name or someone else's words, so it is not put down as theirs.
export function ownWordsIn(r, list) {
  const first = r.name.split(" ")[0], raw = new Map((r.notes ?? []).map((n) => [n.id, n])), split = (x) => [...String(x ?? "").matchAll(/["“]([^"“”]+)["”]/g)].map((m) => m[1]), whole = (x) => (split(x).length ? split(x) : [x]);
  const said = new RegExp(`(?:^|[^\\p{L}])${first.replace(/[^\p{L}\p{N}]/gu, "\\$&")} said:? ((?:["“][^"“”]+["”]\\s*)+)`, "gu");
  return list.filter((s) => s.type !== "Missed" && !hasConcern(r, s)).flatMap((s) => {
    const n = raw.get(s.id) ?? {}, mine = [...whole(n.words), ...whole(n.wentWell), ...whole(n.felt?.words), ...[n.text, n.rms?.details].flatMap((x) => [...String(x ?? "").matchAll(said)].flatMap((m) => split(m[1])))].map(has).filter((x) => x && !holds(s, x));
    const key = (x) => x.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    return mine.filter((x, i) => mine.findIndex((y) => key(y) === key(x)) === i).map((text) => ({ date: s.date, text, about: has(s.goal) || s.risks.join("; ") || s.supportType, worker: s.worker }));
  });
}
// One visit in full: the signed full note's own paragraphs when it has one, else every fact the note holds.
function visit(r, s) {
  const f = noteFacts(s), kind = noteKind(s), concern = hasConcern(r, s, f), out = [{ visit: (!holds(s, s.title) && has(s.title)) || s.supportType, date: day(s.date), tag: s.type === "Missed" ? "Did not happen" : s.outcome, good: s.outcome === "Outcome achieved" }];
  const say = (label, text) => has(text) && !holds(s, text) && out.push({ fact: label, text: has(text) });
  out.push({ p: [s.mode, s.start && s.end ? `${s.start} to ${s.end}` : "", f.duration, f.where, `with ${s.worker}`].filter(Boolean).join(" · "), muted: true });
  if (s.type === "Missed") { say("Visit that did not happen", s.text); return [...out, ...late(s, concern)]; }
  const missing = [];
  if (has(s.rms?.details)) {
    for (const para of s.rms.details.split(/\n{2,}/).map(has).filter(Boolean)) {
      const [, label, text] = para.match(/^([A-Z][^:\n]{2,60}): ([^]+)$/) ?? [null, "Note", para];
      if (concern && (/safeguard/i.test(label) || /safeguarding concern/i.test(text))) { if (/safeguard/i.test(label)) say("Safeguarding", HELD); continue; }
      say(label, text);
    }
  } else {
    const facts = [["Why we met", [...new Set([s.goal, ...s.risks, ...s.goals].map(has).filter(Boolean))].join("; "), "the need or goal"], ["Who was there", f.who, "who was there"], ["What we did together", f.did, "what was done, step by step"],
      ["What they did themselves", f.self, "what they did themselves"], ["What came out of it", f.outcome, "the result"], ["What changed", f.changed, ""], ["What got in the way", f.barriers, ""],
      ["How they seemed", [f.presented, f.presentedNote].filter(Boolean).join(". "), "how they seemed"], ["Their room or home", f.home, "their room or home"], ["Time on each part", f.time.map((t) => t.filter(Boolean).join(": ")).join("; "), ""]];
    for (const [label, text, gap] of facts) { say(label, text); if (!has(text) && gap && kind === "support") missing.push(gap); }
    if (concern) say("Safeguarding", HELD);
    else if (f.safeguarding === "none") say("Safeguarding", "Checked: no concerns.");
    else if (kind === "support") missing.push("the safeguarding check");
    if (kind === "support" && !f.mins && !f.duration) missing.push("the length of the visit");
    say("Steps in the visit", (s.stepResults ?? []).join("\n"));
    if (!concern) say(f.did ? "Note as signed" : "Note as written", s.text); // free words may hold the concern, so a visit with one keeps them out
    say("Next step", s.nextSteps.map((x) => [x.text, x.who && `who: ${x.who}`, x.due && `by ${uk(x.due)}`].filter(Boolean).join(", ")).join("\n"));
  }
  say("Proof on file", concern && s.proofs.length ? `${many(s.proofs.length, "file")} on record.` : s.proofs.length ? s.proofs.map((p) => p.name).join("; ") : has(s.proof) ? `Noted by the worker: ${s.proof} (no file attached)` : "None. This visit counts as talk only.");
  if (missing.length) say("Not recorded in this note", `${missing.join(", ")}.`);
  const signed = s.signedBy ? `Signed by ${s.signedBy}${s.signedAt ? ` on ${uk(s.signedAt)}` : ""}` : `Written by ${s.worker}`;
  out.push({ p: `${signed}. ${writtenLabel(s.writtenAfter)}.${s.aiAssisted ? " AI helped with the wording; the worker checked it." : ""}`, muted: true });
  return [...out, ...late(s, concern)];
}
const late = (s, concern) => (s.lateEntries ?? []).flatMap((l) => [{ p: `LATE ENTRY ${uk(l.createdAt ?? l.date)} by ${l.author}`, bold: true }, { p: concern ? "Added to a visit with a safeguarding concern, so it is not in this report." : `${l.text}${l.reason ? ` Reason it is late: ${l.reason}` : ""}` }]);

// The documents that can go with it: forms always, proofs and finished worksheets for the visits or dates covered. Never a staff-only file.
// on: ticked to start. A file from a visit with a concern, or the resident's own worksheet, is left for a person to decide. got: Pathway holds the file itself.
export function councilDocs(full, { from = "", to = "", noteId = "" } = {}) {
  const r = noStaffFiles(full), all = sessions(r), worry = new Set(all.filter((s) => hasConcern(r, s)).flatMap((s) => [s.id, ...s.proofs.map((p) => p.key)]));
  const inside = (d) => (!from || d >= from) && (!to || d <= to), mine = noteId ? new Set(all.find((s) => s.id === noteId)?.proofs.map((p) => p.key)) : null;
  const files = [...(r.files ?? []).map((f) => ({ ...f, isForm: true })), ...(r.proofs ?? [])].map((f) => ({ f, name: f.name, date: (f.date ?? f.uploadedAt ?? "").slice(0, 10), kind: folderName(f.folder ?? "proof", r.formSet), proof: (f.folder ?? "proof") === "proof", got: !!f.file, worry: worry.has(f.noteId) || worry.has(f.key) }))
    .filter((d) => (mine ? mine.has(d.f.key) : !d.proof || inside(d.date)));
  const sheets = noteId ? [] : (r.materials ?? []).filter((m) => !m.archived && statusOf(m) === "completed").map((m) => { const v = current(m); return { sheet: v, name: `${v.sheet.title}.pdf`, date: (v.at ?? "").slice(0, 10), kind: "Worksheet", got: true, own: true }; }).filter((d) => inside(d.date));
  return [...files.sort((a, b) => a.proof - b.proof || a.date.localeCompare(b.date)), ...sheets].map((d, i) => ({ ...d, key: String(i), on: d.got && !d.worry && !d.own && !d.f?.unsigned }));
}
// The visits as one row each, to sort and count in Excel. No free text from a visit with a concern.
export function visitsCsv(r, span) {
  return toCsv([["Date", "Start", "End", "Minutes", "Type", "Support worker", "Need or goal", "What came out of it", "Result", "Proof on file", "Written up", "Signed by"], ...covered(r, span).map((s) => { const f = noteFacts(s), held = hasConcern(r, s, f);
    return [uk(s.date), s.start ?? "", s.end ?? "", f.mins || +s.rms?.duration || "", s.type === "Missed" ? "Visit that did not happen" : s.mode, s.worker, held ? "" : s.goal || s.risks.join("; "), held ? "See the report" : s.type === "Missed" ? "" : has(s.outcomeText) || s.title, s.outcome, s.proofs.length || (has(s.proof) ? "Named in the note" : 0), writtenLabel(s.writtenAfter), s.signedBy || s.worker]; })]);
}

// docs: what is going with it, in order: { name, kind, date, note? } (note: why a file could not be added).
export function councilReport(r, { from = "", to = "", noteId = "", by = "", today, docs = [] }) {
  const list = covered(r, { from, to, noteId }), one = !!noteId, start = one ? list[0]?.date : from || r.moveIn || list[0]?.date || today, end = one ? list[0]?.date : to || today;
  const support = list.filter((s) => s.kind === "support" && s.type !== "Missed"), missed = list.filter((s) => s.type === "Missed"), other = list.length - support.length - missed.length;
  const timed = support.map((s) => noteFacts(s).mins || +s.rms?.duration || 0).filter(Boolean), mins = timed.reduce((a, b) => a + b, 0), proved = support.filter((s) => s.hasProof), gaps = one ? [] : gapsIn(r, list, start, end);
  const concerns = list.filter((s) => hasConcern(r, s)).length, was = Object.fromEntries((r.baseline ?? []).map((b) => [b.name, b.score])), goals = goalsOf(r);
  const quotes = ownWordsIn(r, list), first = r.name.split(" ")[0], ind = !one && end === today ? independence(stepEvents(r), today, 8) : null;
  const blocks = [{ h1: `Support record for the council: ${r.name}`, cover: [one ? `Visit on ${day(start)}` : `${day(start)} to ${day(end)}`, `Prepared by ${by} on ${day(today)}`, "Made from the signed support notes on file. Nothing was added or changed.", "Where something was not written down at the time, this report says so."] },
    ...(one || !list.length ? [] : [{ tiles: [[support.length, support.length === 1 ? "support session" : "support sessions"], [timed.length ? `${Math.floor(mins / 60)} h ${mins % 60} m` : "Not recorded", timed.length ? "support time recorded" : "session lengths"], [`${proved.length} of ${support.length}`, "sessions with proof on file"], [missed.length, missed.length === 1 ? "visit did not happen" : "visits did not happen"]] },
      ...(quotes.length ? [{ p: `The last thing ${first} is quoted as saying`, bold: true, keep: true }, { quote: quotes.at(-1).text, from: `${first}, ${day(quotes.at(-1).date)}` }] : []), { p: "What is in this report", bold: true, keep: true }, { toc: [] }, { p: "How to read each visit", bold: true, keep: true }, { fact: "Outcome achieved", text: "The result was reached and there is proof on file." }, { fact: "In progress", text: "Work was done, with proof, but the result was not reached yet." }, { fact: "Talk only", text: "Support was given but there is no proof on file for it." }, { page: true }]),
    { h2: "About the resident", band: true }, { table: [["Detail", "On file"], ["Name", r.name], ["Date of birth", uk(r.dob) || "Not recorded"], ["Address", has(r.room).includes(has(r.property)) && has(r.room) ? r.room : [r.room, r.property].filter(has).join(", ") || "Not recorded"], ["Moved in", uk(r.moveIn) || "Not recorded"], ["Support worker", r.worker || "Not recorded"], ["Housing Benefit claim from", uk(r.hbClaim?.from) || "Not recorded"]], widths: [170, 329] }];
  if (has(r.summary)) blocks.push({ p: "Background", bold: true }, { p: r.summary });
  if (!one) {
    blocks.push({ h2: "Support given in this period", band: true }, { table: [["What", "How much"], ["Support sessions", String(support.length)], ...(other ? [["Other contacts, such as welfare checks", String(other)]] : []), ["Visits that did not happen", String(missed.length)],
      ["Support time recorded", timed.length ? `${Math.floor(mins / 60)} h ${mins % 60} min, from ${many(timed.length, "session")}${timed.length < support.length ? `. No length was recorded for ${support.length - timed.length}` : ""}` : "No session lengths were recorded"],
      ["Sessions with proof on file", `${proved.length} of ${support.length}`], ["Written up on the day", `${support.filter((s) => s.onTheDay).length} of ${support.length}`]], widths: [230, 269] },
      { p: gaps.length ? `Gaps of more than ${many(contactEvery(r), "day")} with no contact recorded: ${gaps.map((g) => `${uk(g.from)} to ${uk(g.to)} (${g.days} days)`).join("; ")}.` : `No gap of more than ${many(contactEvery(r), "day")} between contacts.` });
  }
  blocks.push({ h2: "Needs and risks", band: true }, ...(r.risks?.length ? [{ p: "Lower is better. 10 is the highest risk.", muted: true }, { bars: r.risks.map((k) => [k.name, was[k.name] ?? null, k.score]) }, ...(ind?.enough ? [{ p: `Counted from signed notes: ${independenceLine(first, ind)}` }] : [])] : [{ p: "No risk assessment is on file." }]), ...(r.risks?.length ? [...(one ? [] : riskRows(r, today).flatMap(([name, , , plan, agreed, due]) => [{ p: `${name}: how it is managed`, bold: true, keep: true }, { p: `${({ "Not needed": "Low risk: no plan needed.", "NO PLAN: needed for a risk of 5 or more": "No plan on file yet. One is needed for a risk of 5 or more.", "Plan agreed (text not on file)": "A plan was agreed, but its words are not in Pathway." })[plan] ?? plan}${agreed ? ` Agreed ${agreed}. Review due ${due}.` : ""}` }]))] : []));
  blocks.push({ h2: "Support plan goals", band: true }, ...(goals.length ? goals.map((g) => ({ p: `- ${g}` })) : [{ p: "No support plan goals are on file." }]));
  if (!one && r.roadmap) blocks.push({ h2: "Support plan, week by week", band: true }, { p: "The plan the resident is on now.", muted: true }, { table: [["Week", "Dates", "Focus and aim", "Where it is"], ...stopsFor(r, today).map((w) => [String(w.week), `${uk(w.from)} to ${uk(w.to)}`, [w.title, w.outcome].filter(has).join(": "), STOP[w.state] ?? w.state])], widths: [40, 130, 209, 120] });
  const reviews = one ? [] : reviewQuarters(r, today).filter((q) => q.review || q.status === "overdue");
  if (reviews.length) blocks.push({ h2: "Quarterly reviews", band: true }, { table: [["Quarter", "Dates", "Status", "Risk scores"], ...reviews.map((q) => [`Q${q.q}`, `${uk(q.start)} to ${uk(q.end)}`, q.review ? `Signed by ${q.review.signedBy}` : "Overdue: not done yet", (q.review?.risks ?? []).map((k) => `${k.name} ${k.before} to ${k.now}`).join("; ") || "Not recorded"])], widths: [50, 130, 139, 180] });
  if (!one && proved.some((s) => s.outcome === "Outcome achieved")) blocks.push({ h2: "Results with proof", band: true }, { table: [["Date", "What came out of it", "Proof on file"], ...proved.filter((s) => s.outcome === "Outcome achieved").map((s) => [uk(s.date), holds(s, `${s.outcomeText} ${s.title}`) ? "See the visit" : has(s.outcomeText) || s.title, hasConcern(r, s) ? "On record" : s.proofs.map((p) => p.name).join("; ") || s.proof || "Named in the note"])], widths: [70, 229, 200] });
  if (quotes.length) blocks.push({ h2: `In ${first}'s own words (${quotes.length})`, band: true }, { p: `Everything ${first} is quoted as saying at these visits, word for word as it was written down. Words from a visit with a safeguarding concern are left out.`, muted: true }, { table: [["Date", `What ${first} said`, "Visit was about", "Written down by"], ...quotes.map((q) => [uk(q.date), `"${q.text}"`, q.about, q.worker])], widths: [64, 245, 105, 85] });
  blocks.push({ h2: one ? "The visit in detail" : `Every visit in detail (${list.length})`, band: true }, ...(list.length ? list.flatMap((s) => visit(r, s)) : [{ p: "No visits are on file for these dates." }]));
  if (docs.length) blocks.push({ h2: `Documents sent with this report (${docs.filter((d) => !d.note).length})`, band: true }, { p: "The numbers match the file names in the Documents folder.", muted: true }, { table: [["No.", "Document", "Type", "Date"], ...docs.map((d, i) => [String(i + 1), `${d.name}${d.note ? ` (${d.note})` : ""}`, d.kind, uk(d.date) || "Not recorded"])], widths: [35, 244, 140, 80] });
  blocks.push({ h2: "Checked before sending", band: true }, { table: [["Role", "Name", "Signature", "Date"], ["Support worker\n ", "", "", ""], ["Manager\n ", "", "", ""]], widths: [110, 140, 160, 89] });
  const toc = blocks.find((b) => b.toc);
  if (toc) toc.toc = blocks.filter((b) => b.h2 && b.band === true).map((b, i) => { b.mark = `s${i}`; b.gap = 6; return [b.h2, b.mark]; });
  return { blocks, count: list.length, concerns, thin: support.filter((s) => !has(s.rms?.details)).length, from: start, to: end };
}
