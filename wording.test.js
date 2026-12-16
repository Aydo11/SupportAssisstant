import test from "node:test";
import assert from "node:assert/strict";
import { pronounLine, wordingReport, checkNote, writingMistakes, wordingPdf, ragOf, minutesOf } from "./public/wording.js";
import { patternFlags } from "./public/aicore.js";
import { makePdf } from "./public/pdfwrite.js";

// Made-up notes in the style of the sample report ("Sam", Worker A).
const COPY = "A full wellbeing check was completed at the start of the session.";
const LONG = "Sam reflected on the tools and frameworks he has developed across recent sessions and we talked through how keeping a steady routine, eating regularly, getting outside every day and keeping in touch with his family can have a meaningful and cumulative effect on mood, energy and overall wellbeing over the coming weeks and months ahead.";
const sam = [
  { id: "n1", date: "2026-06-23", minutes: 60, worker: "Worker A", text: `We discussed how the week had gone and went through his routine. We discussed his sleep and discussed his budget. Sam said he understood the plan. ${"We looked at what he spends on food and travel each week together. ".repeat(10)}` },
  { id: "n2", date: "2026-08-04", minutes: 60, worker: "Worker A", text: `Sam reflected openly on maintaining a routine and engaging in meaningful activities. We discussed the importance of sleep and explored ways to relax. I encouraged Sam to keep going. Sam was receptive to the information and showed good understanding. ${"He talked about his week and what he would like to change over the next month or so. ".repeat(8)}` },
  { id: "n3", date: "2026-09-22", minutes: 60, worker: "Worker A", text: `${COPY} We explored his goals and discussed planning for the future, particularly in relation to employment. ${LONG} We revisited the plan and discussed how to continue engaging with healthcare proactively rather than only in response to difficulties.Eat well. Alex was mentioned. ${"We talked about the week ahead and how he felt about it overall. ".repeat(6)}` },
  { id: "n4", date: "2026-12-11", worker: "Worker A", text: `We rang the council together and booked a housing appointment; letter saved in Proofs. Sam said "I feel like I'm getting somewhere". Next: Sam to bring his ID, by 18 Dec.` },
];
const others = [{ name: "Alex Sample", notes: [{ date: "2026-10-01", text: `${COPY} We wrote a budget.` }] }];
const rep = wordingReport(sam, { name: "Sam Example", others });

test("wording: the sample's main findings: no quote, no dated next step, vague verbs, a copied sentence, jargon", () => {
  assert.equal(rep.count, 4);
  const top = rep.top3.map((t) => t.key);
  assert.ok(top.includes("next") && top.includes("quote"), `top 3: ${top}`);
  assert.equal(rep.top3.find((t) => t.key === "next").notes, 3);
  assert.equal(rep.top3.find((t) => t.key === "quote").notes, 3);
  const [n1, n2, n3, n4] = rep.notes;
  assert.match(n1.problems.find((p) => p.key === "vague").label, /^4 vague verbs \(discussed, went through\)/);
  assert.ok(n2.problems.some((p) => p.key === "result" && /Understanding/.test(p.label)) || n2.problems.some((p) => p.key === "vague"));
  const copied = n3.problems.find((p) => p.key === "copied");
  assert.ok(copied && copied.fix.includes(COPY), "copied sentence found across residents");
  assert.equal(n1.problems.find((p) => p.key === "next").fix, "End with: Next: [what], [who], by 30 Jun.");
  assert.equal(n4.score, 7);
  assert.equal(n4.rag, "GREEN");
  assert.ok(n3.score <= 3 && n3.rag === "RED", `n3 scored ${n3.score}`);
  // Writing mistakes table: jargon with plain words, long sentences, missing space, other residents.
  const row = (w) => rep.mistakes.find((m) => m.wrong.toLowerCase() === w);
  assert.equal(row("meaningful").use, "(leave out)");
  assert.equal(row("in relation to").use, "about");
  assert.equal(row("frameworks").use, "tools");
  assert.equal(row("proactively").use, "(say what they did)");
  assert.equal(row("cumulative").dates.join(), "22/09");
  assert.ok(rep.mistakes.some((m) => m.rule === "long"));
  assert.ok(rep.mistakes.some((m) => m.rule === "space" && m.use === "difficulties. Eat"));
  assert.ok(rep.mistakes.some((m) => m.rule === "other" && m.wrong === "Alex"));
  assert.ok(rep.mistakesTotal >= 8);
});

test("wording: scores, RAG and session length", () => {
  assert.deepEqual([7, 6, 5, 4, 3.9, 0].map(ragOf), ["GREEN", "GREEN", "AMBER", "AMBER", "RED", "RED"]);
  assert.equal(minutesOf({ text: "Session length 45 mins." }), 45);
  assert.equal(minutesOf({ duration: "1hr" }), 60);
  assert.equal(minutesOf({ text: "No length" }), null);
  const c = checkNote({ date: "2026-12-01", minutes: 60, text: 'We rang the GP. Sam said "ok". Next: Sam, by 8 Dec.' });
  assert.equal(c.points[3], false, "a dozen words is too little for an hour");
  assert.ok(checkNote({ date: "2026-12-01", text: "She was rude and aggressive on the phone." }).problems.some((p) => p.key === "judging"));
  assert.ok(checkNote({ date: "2026-12-01", text: "Sam will apply for the course. Sam is going to ring the bank. We plan to visit the college." }).problems.some((p) => p.key === "plans"));
});

test("wording: before and after never invents facts, and fills jargon with plain words", () => {
  for (const b of rep.beforeAfter) assert.ok(/\[/.test(b.after) || !/\d/.test(b.after.replace(b.before, "")), b.after);
  const jargon = rep.beforeAfter.find((b) => /in relation to/.test(b.before));
  if (jargon) assert.match(jargon.after, /about employment/);
  assert.ok(rep.beforeAfter.some((b) => b.after.includes("[")));
});

test("wording: wrong pronouns only when on file, in a sentence that names the resident", () => {
  assert.equal(writingMistakes("Sam said she was fine.", { first: "Sam", pronouns: "he" })[0]?.rule, "pronoun");
  assert.equal(writingMistakes("Sam said she was fine.", { first: "Sam" }).length, 0);
  assert.equal(writingMistakes("Her mum rang.", { first: "Sam", pronouns: "he" }).length, 0);
});

test("wording: live flags carry the plain word, and vague verbs are flagged once (talk only)", () => {
  const f = patternFlags("We explored options in relation to rent.", {});
  assert.equal(f.filter((x) => x.match === "explored").length, 1);
  assert.equal(f.find((x) => x.rule === "wording-jargon").use, "about");
});

test("wording PDF: like the sample, with struck-through wrong words; RSL copy has initials and no quotes", () => {
  const { title, blocks } = wordingPdf(rep, { worker: "Worker A", today: "11 Dec 2026" });
  assert.equal(title, "Sam Example - Note wording breakdown - 11 Dec 2026");
  const heads = blocks.filter((b) => b.h2).map((b) => b.h2);
  assert.deepEqual(heads, ["Top 3 things to work on", "Writing mistakes and wrong words", "Note by note", "Before and after (from these notes)", "Use this shape for every note"]);
  assert.ok(blocks.some((b) => b.table?.some((r) => r.some((c) => c?.strike))));
  assert.ok(blocks.some((b) => /LATE ENTRY/.test(b.p ?? "")));
  const pdf = String.fromCharCode(...makePdf(blocks, "footer"));
  assert.match(pdf, /^%PDF-1\.4/);
  assert.match(pdf, /0\.8 w .* l S 1 w/, "a line is drawn through the wrong words");
  const anon = wordingPdf(rep, { today: "11 Dec 2026", anonymise: true }), all = JSON.stringify(anon.blocks);
  assert.equal(anon.title, "SE - Note wording breakdown - 11 Dec 2026");
  assert.ok(!all.includes("Sam") && !all.includes(COPY) && !all.includes("getting somewhere"), "no name, no copied line, no quote");
});

test("wording: the support log upload runs the same check on the Full Details text", async () => {
  const { readFileSync } = await import("node:fs");
  const { analyseLog } = await import("./supportlog.js");
  const a = analyseLog(readFileSync("fixtures/support-log-sample.csv", "utf8"), { name: "Alex Sample", risks: [] });
  assert.ok(a.wording.count > 0);
  assert.equal(a.wording.notes.length, a.wording.count);
  assert.ok(a.wording.notes.some((n) => n.length === "1hr"), "minutes come from the Duration column");
});

test("the AI is told the resident's pronouns, and never guesses them", async () => {
  const { readFileSync } = await import("node:fs");
  assert.equal(pronounLine("they"), "they/them/their");
  assert.equal(pronounLine("She/her"), "she/her/hers");
  assert.match(pronounLine(""), /not on file: use their first name or they\/them, never guess/);
  assert.match(readFileSync(new URL("./server.js", import.meta.url), "utf8"), /PRONOUNS: \$\{pronounLine\(r\.pronouns\)\}/); // in every AI context
  assert.match(readFileSync(new URL("./prompts/system.md", import.meta.url), "utf8"), /pronouns on the PRONOUNS line/); // the rulebook says to use it
  const dee = JSON.parse(readFileSync(new URL("./data/residents.json", import.meta.url), "utf8")).find((r) => r.id === "dee");
  assert.equal(dee.pronouns, "they"); // Dee's record says "they"
});
