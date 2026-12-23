// Write up and sign: one page instead of 9 write-up screens and Check and sign.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PARTS, GROUPS, partFor, partOf, partOfBox, redirectFor, writeUpGaps, partStatus, tidyPreview, signLeft } from "./public/writeup.js";
import { draftWarnings } from "./public/aicore.js";
import { writeUpFill } from "./public/live.js";
import { signProblem } from "./public/timeline.js";
import { chosenLine } from "./public/focus.js";

const words = (n) => Array.from({ length: n }, (_, i) => `word${i}`).join(" ");
const full = { start: "10:00", duration: "45 minutes", location: "Room", present: "Robin and Jo", presented: ["Settled"], safeguarding: "none", risks: ["Money"],
  summary: words(60), timeOn: [{ what: "Money", mins: 45 }], residentDid: "Rang the housing office himself and asked about the rent", words: "It's getting easier", home: "Clean and tidy", proof: "Letter in Proofs" };
const step = [{ text: "Robin to bring the letter", due: "2026-12-20", who: "Robin" }];

test("the gaps list asks only what is missing, in the part where it is answered, and answering removes it", () => {
  assert.deepEqual(writeUpGaps(full, step), []);
  const missing = { ...full, presented: [], safeguarding: "", words: "", home: "" };
  const gaps = writeUpGaps(missing, []);
  assert.deepEqual(gaps.map((g) => [g.key, g.part]), [["presented", "seem"], ["safeguarding", "safe"], ["home", "seem"], ["words", "say"], ["next", "next"]]);
  assert.match(gaps.find((g) => g.key === "safeguarding").ask, /safeguarding/i);
  assert.match(gaps.find((g) => g.key === "next").ask, /date and who/);
  // answering two of them takes them off; the rest stay
  assert.deepEqual(writeUpGaps({ ...missing, safeguarding: "none", words: "Fine" }, []).map((g) => g.key), ["presented", "home", "next"]);
  // a worry needs its line
  assert.match(writeUpGaps({ ...full, safeguarding: "concern" }, step)[0].ask, /concern is/);
});

test("proof is asked for too, but only as a prompt: a photo, a line, or No proof today answers it", () => {
  const noProof = { ...full, proof: "" };
  const g = writeUpGaps(noProof, step);
  assert.deepEqual(g.map((x) => [x.key, x.part, !!x.soft]), [["proof", "proof", true]]);
  assert.deepEqual(writeUpGaps(noProof, step, { noProof: true }), []);
  assert.deepEqual(writeUpGaps({ ...noProof, proofFiles: ["a.jpg"] }, step), []);
});

test("what the session screen fills in lands in a part of the page", () => {
  const steps = [{ title: "Check last time's step" }, { title: "Look at the rent statement" }, { title: "Agree the next step" }];
  const fill = writeUpFill({}, { steps, live: { out: { 0: { s: "done" }, 1: { s: "not", why: "Ran out of time" } }, caps: [{ k: "quote", text: "It's getting easier" }, { k: "worry", text: "Mentioned a debt collector" }], start: "2026-12-13T10:00:00Z", end: "2026-12-13T10:45:00Z" }, first: "Robin", me: "Jo Bloggs", risk: "Money" });
  const boxes = Object.keys(fill).filter((k) => !["liveSuggest", "autoFill", "nSuggested", "notDone", "stepResults"].includes(k)); // nSuggested: which next-step boxes hold the app's own suggestion. notDone, stepResults: lines for the note writer, not boxes
  for (const k of boxes) assert.ok(partOfBox(k), `${k} has a part`);
  assert.equal(partOfBox("sum"), "did"); assert.equal(partOfBox("words"), "say"); assert.equal(partOfBox("sg"), "safe"); assert.equal(partOfBox("n0"), "next"); assert.equal(partOfBox("len"), "check"); assert.equal(partOfBox("q3"), "say");
  assert.equal(fill.sum, undefined); // a bare tap on Done writes nothing in What we did
  assert.equal(fill.notDone, "Not done today: Look at the rent statement (Ran out of time)");
  assert.equal(fill.sg, "concern");
  assert.ok(fill.n0 && fill.w0, "the step not done today is a next step");
});

test("signing is refused with safeguarding blank, a RED note, or no next step", () => {
  const note = { rmsDetails: words(320) };
  const ok = { input: { ...full, nextSteps: step }, note };
  assert.equal(signProblem(ok), "");
  assert.match(signProblem({ ...ok, input: { ...ok.input, safeguarding: "" } }), /safeguarding/i);
  assert.match(signProblem({ ...ok, input: { ...ok.input, nextSteps: [] } }), /next step/i);
  assert.match(signLeft({ rag: "RED", ok: true }).join(" "), /RED/);
  assert.deepEqual(signLeft({ rag: "GREEN", ok: true }), []);
  assert.match(signLeft({ rag: "AMBER", needSig: true, ok: true, first: "Robin" })[0], /Robin signs/);
});

test("old links land on the right part of the one page", () => {
  assert.equal(redirectFor("check", "robin"), "#/session/robin/sign");
  assert.equal(redirectFor("session", "robin"), null);
  for (const p of PARTS) assert.equal(partFor(p), p);
  assert.equal(partFor("visit"), "check"); assert.equal(partFor("q"), "say"); assert.equal(partFor("presented"), "seem"); assert.equal(partFor("result"), "how");
  assert.equal(partFor("note"), "sign"); assert.equal(partFor("sign"), "sign"); assert.equal(partFor("write"), ""); assert.equal(partFor(""), ""); assert.equal(partFor("nonsense"), "");
  assert.equal(partOf("safeguarding"), "safe"); assert.equal(partOf("date"), "check");
});

test("Get ready picks the focus itself; the write-up is one page with no screen-by-screen Next", () => {
  assert.match(chosenLine({ by: "picked", why: "This week on the plan" }, "Robin"), /Picked from the plan: This week on the plan/);
  const app = readFileSync(new URL("public/app.js", import.meta.url), "utf8");
  assert.ok(app.includes('by: "picked"'));
  assert.ok(!/Question \$\{n \+ 1\} of/.test(app), "no Question N of 9");
  assert.ok(!/page === "check"\) await check/.test(app), "Check and sign has no page of its own");
  assert.ok(app.includes('id="sign-host"') && app.includes("Write up and sign"));
  assert.ok(app.includes("canWriteNote(r.session.startedAt)) return lateSession(r)"), "the 48-hour LATE ENTRY rule still guards the page");
});

test("each part has one status that matches what is in it and what the checks say", () => {
  const status = (input, steps, part, more = {}) => partStatus(part, { gaps: writeUpGaps(input, steps), warns: draftWarnings({ outcome: input.outcome, steps }), ...more });
  // How it went, empty: the outcome check says so, so it is Needed, never ticked.
  const how = status(full, step, "how");
  assert.equal(how.kind, "needed");
  assert.match(how.need[0], /came out of it/);
  assert.equal(status({ ...full, outcome: "Registered for the course" }, step, "how", { filled: true }).kind, "done");
  // Proof is optional: empty is Optional (not Needed); No proof today or a file is Done.
  const noProof = { ...full, proof: "" };
  assert.equal(status(noProof, step, "proof").kind, "optional");
  assert.equal(partStatus("proof", { gaps: writeUpGaps(noProof, step, { noProof: true }), filled: true }).kind, "done");
  // A missing required answer is Needed, with what.
  const seem = status({ ...full, presented: [] }, step, "seem", { filled: true });
  assert.deepEqual([seem.kind, seem.label], ["needed", "Needed"]);
  assert.match(seem.need[0], /seemed/);
  // Filled from what you said and not checked yet: Check.
  assert.equal(status(full, step, "did", { filled: true, toCheck: true }).label, "Check this");
  // Next steps: the gap already asks, so the warning is not said twice.
  assert.equal(status(full, [], "next").need.length, 1);
});

test("the parts show in the note's order in 3 groups, and every part is in one", () => {
  assert.deepEqual(GROUPS.map(([name]) => name), ["About the visit", "What happened", "What's next"]);
  assert.deepEqual(GROUPS.flatMap(([, ks]) => ks).sort(), [...PARTS].sort());
  assert.equal(GROUPS[0][1][0], "check", "About the visit comes first, as in the note");
});

test("previews are tidy: no list dashes or bullets, lines joined", () => {
  assert.equal(tidyPreview("- Asked what they want\n- Chased the referral\n•  Rang the council"), "Asked what they want; Chased the referral; Rang the council");
  assert.equal(tidyPreview("Paid £20 - the rest next week"), "Paid £20 - the rest next week");
  assert.equal(tidyPreview(""), "");
});
