import { test } from "node:test";
import assert from "node:assert/strict";
import { councilReport, councilDocs, visitsCsv, covered, gapsIn, ownWordsIn } from "./public/councilreport.js";
import { makePdf } from "./public/pdfwrite.js";

const full = (id, date, over = {}) => ({ id, date, created: date, worker: "Jo Example", contact: "In Person", supportType: "Support", start: "10:00", end: "11:05", location: "Office", title: "Rent plan agreed", outcomeStatus: "Outcome achieved", outcomeText: "Standing order set up", safeguarding: "none", signedBy: "Jo Example", signedAt: `${date}T11:20:00Z`, text: "x", aiAssisted: true, nextSteps: [],
  rms: { mode: "In Person", duration: "65", details: "Need and goal: We worked on money.\n\nWhat we did together: We rang the bank and set up the standing order.\n\nSafeguarding: No safeguarding concerns today." }, ...over });
const r = (notes, more = {}) => ({ id: "t", name: "Tess Testperson", moveIn: "2026-01-05", worker: "Jo Example", room: "Room 1", property: "1 Made Up Road", risks: [{ name: "Money", score: 4 }], baseline: [{ name: "Money", score: 8 }], goals: [{ text: "Pay rent on time" }], proofs: [{ name: "standing order.pdf", date: "2026-03-02", noteId: "a" }], notes, ...more });
const words = (x) => JSON.stringify(x.blocks);
const span = { from: "2026-03-01", to: "2026-03-31", by: "Jo Example", today: "2026-04-01" };

test("the full signed note goes in, paragraph by paragraph, with its proof and who signed it", () => {
  const x = councilReport(r([full("a", "2026-03-02")]), span), t = words(x);
  for (const w of ["We rang the bank and set up the standing order.", "standing order.pdf", "Signed by Jo Example on 02/03/2026", "Pay rent on time", "1 h 5 min, from 1 session", "AI helped with the wording"]) assert.ok(t.includes(w), w);
  assert.equal(x.count, 1); assert.equal(x.thin, 0);
  assert.equal(String.fromCharCode(...makePdf(x.blocks, "f").slice(0, 5)), "%PDF-");
});
test("one visit, or only the dates asked for", () => {
  const list = [full("a", "2026-03-02"), full("b", "2026-02-02"), full("c", "2026-03-20")];
  assert.deepEqual(covered(r(list), span).map((s) => s.id), ["a", "c"]);
  assert.deepEqual(covered(r(list), { noteId: "b" }).map((s) => s.id), ["b"]);
});
test("gaps, missed visits and thin notes are said, never hidden", () => {
  const thin = { id: "c", date: "2026-03-28", created: "2026-03-28", worker: "Jo Example", contact: "In person", text: "Need: money. We talked.", lateEntries: [{ date: "2026-03-29", author: "Jo Example", text: "Bank called back.", reason: "Forgot" }] };
  const x = councilReport(r([full("a", "2026-03-02"), { id: "m", date: "2026-03-10", created: "2026-03-10", worker: "Jo Example", contact: "Missed", title: "Missed visit", text: "No answer at the door." }, thin]), span), t = words(x);
  assert.match(t, /02\/03\/2026 to 28\/03\/2026 \(26 days\)/); // the missed visit is not contact
  assert.match(t, /No answer at the door/); assert.match(t, /Not recorded in this note/); assert.match(t, /the safeguarding check/); assert.match(t, /LATE ENTRY 29\/03\/2026 by Jo Example/);
  assert.match(t, /None\. This visit counts as talk only/); assert.equal(x.thin, 1);
  assert.deepEqual(gapsIn(r([]), [], "2026-03-01", "2026-03-31").map((g) => g.days), [30]);
});
test("safeguarding details never go in, only that a concern was raised", () => {
  const secret = "Tess said her cousin took her card", on = { safeguarding: "concern", safeguardingNote: secret, title: secret, outcomeText: secret, residentDid: secret, nextSteps: [{ text: secret }], lateEntries: [{ date: "2026-03-03", author: "Jo Example", text: `The cousin again`, reason: "More came out" }] };
  const a = full("a", "2026-03-02", { ...on, text: `Safeguarding check: Concern raised: ${secret}.`, rms: { mode: "In Person", details: `What we did together: We rang the bank.\n\nWhat changed: ${secret} again.\n\nSafeguarding: A concern was raised. ${secret}.` } });
  for (const n of [a, full("a", "2026-03-02", { ...on, rms: undefined, text: `We talked. ${secret}.` })]) { const x = councilReport(r([n]), span), t = words(x);
    assert.ok(!t.includes("cousin"), "held back"); assert.match(t, /A safeguarding concern was raised at this visit/); assert.equal(x.concerns, 1); }
});
test("the pack: forms and proofs in, staff-only files out, concern files and worksheets left for a person to tick", () => {
  const p = [{ key: "l", name: "Licence.pdf", folder: "licence", date: "2026-01-05", file: "l.pdf" }, { key: "s", name: "Staff only note.pdf", folder: "risk", date: "2026-01-05", file: "s.pdf", staff: true }, { key: "a", name: "order.pdf", date: "2026-03-02", noteId: "a", file: "a.pdf" },
    { key: "b", name: "bruise.jpg", date: "2026-03-09", noteId: "b", file: "b.jpg" }, { key: "o", name: "old.pdf", date: "2026-02-01", file: "o.pdf" }, { key: "n", name: "listed only.pdf", date: "2026-03-03" }];
  const who = r([full("a", "2026-03-02"), full("b", "2026-03-09", { safeguarding: "concern", safeguardingNote: "her cousin hit her" })], { proofs: p }), d = councilDocs(who, span);
  assert.deepEqual(d.map((x) => [x.name, x.on, x.got]), [["Licence.pdf", true, true], ["order.pdf", true, true], ["listed only.pdf", false, false], ["bruise.jpg", false, true]]);
  const t = words(councilReport(who, { ...span, docs: d.filter((x) => x.on) }));
  assert.match(t, /Documents sent with this report \(2\)/); assert.ok(!t.includes("bruise.jpg"), "a file name can say too much");
  // A signed provider form is a proof with its form code: it is fetched as a proof, not as an uploaded form.
  assert.deepEqual(councilDocs(r([], { proofs: [{ name: "SD-2.pdf", key: "k", file: "f", form: "SD-2", folder: "licence", date: "2026-03-02" }] }), span).map((x) => [x.on, !!x.f.isForm]), [[true, false]]);
  assert.deepEqual(councilDocs(who, { noteId: "a" }).map((x) => x.name), ["order.pdf"]);
  const csv = visitsCsv(who, span); assert.match(csv, /02\/03\/2026,10:00,11:05,65/); assert.ok(!csv.includes("cousin"));
});

test("their own words are compiled with dates: exact boxes and what the note says they said, never another quote or a concern's words", () => {
  const list = [full("a", "2026-03-02", { words: "I did it myself", wentWell: "“Cooking” “Sleeping”", text: 'We filled in "Form 7". Tess said "I did it myself". The bank said "no fee".' }), full("b", "2026-03-09", { safeguarding: "concern", safeguardingNote: "her cousin", words: "my cousin took it" })];
  const who = r(list), q = ownWordsIn(who, covered(who, span));
  assert.deepEqual(q.map((x) => [x.date, x.text]), [["2026-03-02", "I did it myself"], ["2026-03-02", "Cooking"], ["2026-03-02", "Sleeping"]]);
  const x = councilReport(who, span), t = words(x), marks = {};
  assert.match(t, /In Tess's own words \(3\)/); assert.ok(!t.includes("my cousin"));
  makePdf(x.blocks, "f", marks); const toc = x.blocks.find((b) => b.toc).toc;
  assert.ok(toc.length > 4); assert.ok(toc.every(([, k]) => marks[k] >= 2), "every section has its page in the contents");
});
