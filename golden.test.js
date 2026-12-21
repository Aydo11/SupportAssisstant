// Golden sessions for the compiled note (demo AI): the 11 parts in order, 200 to 350 words, their words exact,
// nothing invented, taps as sentences, and the same facts in the CRM summary and the full note (Copy for RMS).
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { inOrder, partsOf, noteHeadings, tapSentences, stepSentence, crmFrom } from "./public/compile.js";
import { newFacts } from "./public/timeline.js";

test("taps become plain sentences, and a next step says what, who, when and whose idea", () => {
  assert.equal(tapSentences({ first: "Kit", presented: ["Calm", "Tired"], home: "Clean and tidy" }), "Kit seemed calm and tired. Their room or home: clean and tidy.");
  assert.equal(tapSentences({ first: "Kit", presented: ["Low mood", "Anxious", "Seemed under the influence"] }), "Kit seemed low mood, anxious and under the influence.");
  assert.equal(stepSentence({ text: "Post the form", who: "Kit", when: "Friday 18 December 2026", idea: "Kit's idea" }), "Post the form: Kit by Friday 18 December 2026 (Kit's idea).");
  assert.ok(inOrder("Need and goal: a.\n\nAbout the visit: b.\n\nNext steps: c.", "Kit"));
  assert.ok(!inOrder("Next steps: c.\n\nNeed and goal: a.", "Kit"));
  assert.deepEqual(newFacts("Kit paid £40 at the Jobcentre Plus.", "RESIDENT: Kit. Paid rent."), ["£40", "Jobcentre", "Plus"]);
});

const PORT = 41000 + Math.floor(Math.random() * 2000), dir = mkdtempSync(join(tmpdir(), "golden-")), url = `http://localhost:${PORT}`;
let server, jar = {};
before(async () => {
  server = spawn(process.execPath, ["server.js", "--demo"], { cwd: new URL(".", import.meta.url), env: { ...process.env, PORT, DATA_DIR: dir, ANTHROPIC_API_KEY: "" } });
  let out = "";
  await new Promise((ok, no) => {
    server.stderr.on("data", (d) => (out += d));
    server.stdout.on("data", (d) => { out += d; if (out.includes("Pathway on")) ok(); });
    server.on("exit", () => no(new Error(out)));
  });
  for (const [, user, pass] of out.matchAll(/^\s+\w+\s+([\w.]+)\s+(\S+)$/gm)) jar[user] = (await fetch(`${url}/api/login`, { method: "POST", body: JSON.stringify({ username: user, password: pass }) })).headers.get("set-cookie").split(";")[0];
});
after(() => { server?.kill(); rmSync(dir, { recursive: true, force: true, maxRetries: 20 }); });
const call = async (path, body) => {
  const res = await fetch(url + path, { method: "POST", headers: { cookie: jar["jo.bloggs"] }, body: JSON.stringify(body) });
  const text = await res.text();
  return { status: res.status, text, json: (() => { try { return JSON.parse(text); } catch { return null; } })() };
};
const due = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), words = (t) => t.split(/\s+/).filter(Boolean).length;
const visit = (first, extra = {}) => ({ start: "10:00", duration: "45 minutes", how: "In Person", location: "Resident's room", present: `${first} and Jo Bloggs`, home: "Clean and tidy", timeOn: [{ what: "Support", mins: 45 }], ...extra });

const SESSIONS = [
  { name: "money with proof", id: "alex", risk: "Money and rent",
    body: { ...visit("Alex"), safeguarding: "none", presented: ["Settled", "Positive"], residentDid: "Alex logged in to the rent account and read out the balance himself",
      summary: "We went through the rent account on Alex's phone line by line and found the missed week from November. We rang the housing office together on speaker and asked for a payment plan, then wrote the agreed amount into the budget sheet so Alex can see what is left each week after rent and bills.",
      outcome: "Payment plan agreed with the housing office: £5 a week extra until the arrears are cleared", proof: "Screenshot of the payment plan email, saved to Proofs",
      words: "I feel like I can breathe now", wentWell: "I paid my phone bill on time", felt: { pick: "good", words: "Better than I thought" }, barriers: "The office line was busy the first time",
      nextSteps: [{ text: "Alex to check the first £5 payment has gone out", due: due(3), who: "Alex", idea: "theirs" }, { text: "Check the arrears balance together", due: due(7), who: "Alex and Jo Bloggs" }] },
    taps: "Alex seemed settled and positive." },
  { name: "mental health with a safeguarding worry", id: "robin", risk: "Mental health",
    body: { ...visit("Robin"), safeguarding: "concern", safeguardingNote: "Robin said a man from the next building has been shouting threats at the door at night", presented: ["Anxious", "Tired"],
      residentDid: "Robin wrote down the dates the shouting happened",
      summary: "We talked through how Robin has been sleeping and what has been happening at night. We filled in the coping plan sheet together and Robin picked two things that help when the shouting starts. I rang the duty manager from the room and reported the threats.",
      outcome: "Threats reported to the duty manager the same day; coping plan written with Robin", proof: "Coping plan sheet, photo saved to Proofs",
      words: "I just want to feel safe in my own room", wentWell: "I have been going for walks again", felt: { pick: "ok", words: "Glad I told someone" }, barriers: "",
      nextSteps: [{ text: "Jo Bloggs to follow up with the duty manager about the threats", due: due(1), who: "Jo Bloggs" }] },
    taps: "Robin seemed anxious and tired." },
  { name: "a refused step", id: "kit", risk: "Money and rent",
    body: { ...visit("Kit"), safeguarding: "none", presented: ["Low mood"], residentDid: "Kit found the council letter and read the reference number out",
      summary: "We read the council tax letter together and worked out what it is asking for. Kit did not want to ring the council today, so we wrote down the questions to ask when the line opens, and put the reference number on the budget sheet.",
      outcome: "Talk only: no call made yet; questions for the council written down", proof: "",
      notDone: "Kit said no to ringing the council today: wants to do it on their own tomorrow",
      words: "I'd rather ring them myself when I'm ready", wentWell: "", felt: { pick: "bad", words: "" },
      nextSteps: [{ text: "Kit to ring the council with the questions", due: due(1), who: "Kit", idea: "theirs" }] },
    taps: "Kit seemed low mood." },
];

for (const g of SESSIONS) test(`golden: ${g.name}`, async () => {
  const first = g.id === "alex" ? "Alex" : g.id === "robin" ? "Robin" : "Kit";
  assert.equal((await call("/api/prepare", { id: g.id, worker: "Jo Bloggs", open: [], choice: { title: g.risk, risk: g.risk, by: "resident" } })).status, 200);
  await call("/api/start", { id: g.id });
  const w = await call("/api/write", { id: g.id, risks: [g.risk], answers: [], ...g.body });
  assert.equal(w.status, 200, w.text);
  const { rmsDetails: rms, crmSummary: crm } = w.json.note;
  // The 11 parts in order (empty ones left out), and the first and last always there.
  assert.ok(inOrder(rms, first), rms);
  const heads = partsOf(rms, first).map((p) => p.heading);
  assert.equal(heads[0], "Need and goal");
  assert.equal(heads.at(-1), "Next steps");
  assert.ok(heads.every((h) => noteHeadings(first).includes(h)), heads.join(" | "));
  // 350 words at most; never padded, so a short session may be under the 300 aim (then the worker gets questions).
  assert.ok(words(rms) <= 350, `${words(rms)} words`);
  assert.ok(words(rms) >= 150, `${words(rms)} words`);
  // Their words exact, and nothing the session or file did not give.
  for (const q of [g.body.words, g.body.wentWell, g.body.felt.words].filter(Boolean)) assert.ok(rms.includes(`"${q}"`), q);
  assert.deepEqual(w.json.rmsProblems, []);
  // Taps turned into sentences, and per-step "said no" and whose idea used.
  assert.ok(rms.includes(g.taps), g.taps);
  if (g.body.notDone) assert.match(rms, /said no to ringing the council today/);
  if (g.body.nextSteps.some((x) => x.idea === "theirs")) assert.match(rms, new RegExp(`\\(${first}'s idea\\)`));
  if (g.body.safeguarding === "concern") assert.match(rms, /^Safeguarding: A safeguarding concern was raised: Robin said a man/m);
  if (!g.body.proof) assert.match(rms, /talk only/i);
  // The CRM summary is cut from the same note: every quote, number and date in it is in the full note.
  assert.equal(crm.replace(/\n\nWhat came out of it: [\s\S]*$/, "").split("\n\n")[0], crmFrom(rms, first).split("\n\n")[0]);
  for (const bit of [...crm.matchAll(/"[^"]+"|£?\d+(?:[.:]\d+)?/g)].map((m) => m[0])) assert.ok(rms.includes(bit), bit);
  // Plain sentences: no list dashes, no ".:" , no internal labels.
  assert.doesNotMatch(rms, /\s-\s[A-Z]|\.:|kept it|answered:/, rms);
  if (g.id === "alex") console.log(`\n--- Compiled mock note (${words(rms)} words) ---\n${rms}\n--- CRM summary ---\n${crm}\n`);
});

test("a note written for one focus is refused once the focus changes, and the kind of session is kept", async () => {
  const g = SESSIONS.find((x) => x.id === "robin"), sign = { id: "robin", signedBy: "Jo Bloggs", readBack: { ok: true }, tenantSig: { reason: "Did not want to sign today" } };
  await call("/api/prepare", { id: "robin", worker: "Jo Bloggs", open: [], choice: { title: g.risk, risk: g.risk, by: "resident" } });
  assert.equal((await call("/api/write", { id: "robin", risks: [g.risk], answers: [], ...g.body })).status, 200);
  await call("/api/prepare", { id: "robin", worker: "Jo Bloggs", open: [], choice: { other: "Finding a cheap gym", by: "resident", type: "appt" } });
  const no = await call("/api/approve", sign);
  assert.equal(no.status, 400);
  assert.match(no.text, /focus was changed after this note was written/);
  const w = await call("/api/write", { id: "robin", risks: [g.risk], answers: [], ...g.body });
  assert.equal(w.json.focusKey, "Finding a cheap gym|appt");
});
