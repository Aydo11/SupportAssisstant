// Dev only: ONE fictional resident with a full year on file, to try every part of the resident page.
// Jordan Fictional, key worker Jo Bloggs (manager Sam Patel), moved in a year ago today:
// weekly sessions with next steps and follow-ups, phone calls, missed visits, 3 wellbeing checks a week,
// risk assessments at move-in, 6 and 12 months, 3 quarterly reviews (2 signed off), proofs, forms,
// a licence, 5 weekly plans, file audits with tasks, one open safeguarding flag and one open record request.
//   node scripts/seed-year.mjs                 adds to data/ (stop the server first: it would save over it)
//   node scripts/seed-year.mjs --data <folder> adds to a test copy, the same folder as DATA_DIR
// Run it again to rebuild Jordan from scratch: the old Jordan (store, files, requests) is removed first.
// Built with the app's own rules (reviews, record requests, actions and the file audit), so the server accepts it.
import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { deflateSync, crc32 } from "node:zlib";
import { pdf } from "./fake-forms.js";
import { checkFile, finalScores, ragFor, auditPrompt } from "../audit.js";
import { checkReview, saveReview, signOffReview, afterReview } from "../public/review.js";
import { raiseRequest, requestEvent } from "../public/requests.js";
import { actionOp, withPlans, dueFor } from "../public/todo.js";
import { closePlan } from "../public/stay.js";
import { openItems, repeatedSentence, mostlyRepeated, nextStepProblem, wordCount, endTime, SESSION_RULES } from "../public/timeline.js";
import { welfareWriteUp, cleanTaps } from "../public/welfare.js";
import { rmsDuration } from "../public/rmstypes.js";
import { formLabel, codeFor } from "../public/formtypes.js";
import { occupancy, roomOf } from "../properties.js";

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const ROOT = new URL("..", import.meta.url);
const DATA = resolve(arg("data", fileURLToPath(new URL("data", ROOT))));
const ID = "jordan", NAME = "Jordan Fictional", FIRST = "Jordan", WORKER = "Jo Bloggs", COVER = "Tom Hart", MANAGER = "Sam Patel", ADMIN = "Alex Reid";
const PROPERTY = "10 Example Street";

const DAY = 864e5;
const add = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const TODAY = arg("today", new Date().toISOString().slice(0, 10));
const MOVE_IN = add(TODAY, -364); // the 12-month review is due tomorrow
const addMonths = (iso, m) => { const d = new Date(`${iso}T00:00:00Z`), day = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + m); d.setUTCDate(Math.min(day, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate())); return d.toISOString().slice(0, 10); };
const at = (date, time = "10:00") => `${date}T${time}:00.000Z`;
const uk = (iso) => (iso ? iso.split("-").reverse().join("/") : "");
const sha = (buf) => createHash("sha256").update(buf).digest("hex");
let seed = 2028; // the same data every run
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (list) => list[Math.floor(rand() * list.length)];

// ---- small PNGs: a plain placeholder photo (never a real face) and a scribbled signature ----
function png(w, h, colour) {
  const chunk = (t, d) => { const len = Buffer.alloc(4), c = Buffer.alloc(4), body = Buffer.concat([Buffer.from(t), d]); len.writeUInt32BE(d.length); c.writeUInt32BE(crc32(body)); return Buffer.concat([len, body, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const rows = Buffer.from(Array.from({ length: h }, (_, y) => [0, ...Array.from({ length: w }, (_, x) => colour(x, y)).flat()]).flat());
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(rows)), chunk("IEND", Buffer.alloc(0))]);
}
const photoPng = () => png(256, 256, (x, y) => ((x - 128) ** 2 + (y - 110) ** 2 < 56 ** 2 || ((x - 128) ** 2 / 2 + (y - 260) ** 2 < 110 ** 2) ? [255, 255, 255] : [96, 112, 176]));
const signature = (k) => `data:image/png;base64,${png(220, 60, (x, y) => (Math.abs(y - (30 + 14 * Math.sin((x + k) / 9) * Math.cos((x + 3 * k) / 31))) < 1.6 && x > 15 && x < 205 ? [20, 30, 60] : [255, 255, 255])).toString("base64")}`;

// ---- the resident ----
const RISKS = ["Money and rent", "Mental health", "Drugs and alcohol", "Safeguarding", "Isolation", "Physical health"];
const resident = {
  id: ID, name: NAME, age: 38, property: PROPERTY, room: `Room 5, ${PROPERTY}`, moveIn: MOVE_IN, worker: WORKER,
  summary: "Moved in after a year of sofa surfing when a long relationship ended. Was drinking most days and had rent arrears from the last flat. Low confidence and poor sleep. Wants to stop drinking, get work and have a flat of their own.",
  preferences: "Likes face-to-face sessions on Tuesday mornings. Texts are better than calls. Prefers short written lists to long forms.",
  tenancy: { licenceSigned: MOVE_IN, referral: `Council housing options team, ${uk(add(MOVE_IN, -9))}` },
  hbClaim: { name: NAME, room: `Room 5, ${PROPERTY}`, from: MOVE_IN },
  deadline: add(TODAY, 30),
  risks: [], proofs: [], notes: [],
  documents: { needs: "", risk: "", plan: "" },
};

// ---- where to put it: data folder, its property and a free room ----
const read = (f, d) => (existsSync(join(DATA, f)) ? JSON.parse(readFileSync(join(DATA, f), "utf8")) : d);
mkdirSync(DATA, { recursive: true });
const base = JSON.parse(readFileSync(new URL("data/residents.json", ROOT), "utf8"));
const added = read("added-residents.json", []).filter((r) => r.id !== ID);
const db = read("properties.json", null);
const store = read("store.json", {});
const others = [...base, ...added];
if (db) {
  delete db.links[ID];
  const p = db.properties.find((x) => x.name === PROPERTY) ?? db.properties[0];
  if (!p) throw new Error("properties.json has no properties.");
  const current = others.filter((r) => !store[r.id]?.archived).map((r) => ({ ...r, propertyId: db.links[r.id] }));
  const room = occupancy(p, current).free[0];
  if (!room) throw new Error(`${p.name} is full: free a room first.`);
  db.links[ID] = p.id;
  Object.assign(resident, { property: p.name, room: `${room}, ${p.name}`, roomName: room, formSet: p.formSet ?? "" });
  resident.hbClaim.room = resident.room;
} else { // no properties yet: the server makes them from the property names on its first start
  const used = others.filter((r) => r.property === PROPERTY).map(roomOf), room = Array.from({ length: 30 }, (_, i) => `Room ${i + 1}`).find((x) => !used.includes(x));
  Object.assign(resident, { room: `${room}, ${PROPERTY}` });
  resident.hbClaim.room = resident.room;
}
const SET = resident.formSet ?? "";

// Remove the old Jordan: store, uploads, record requests and their events.
delete store[ID];
rmSync(join(DATA, "uploads", ID), { recursive: true, force: true });
const oldReqs = new Set((store._recReqs ?? []).filter((q) => q.residentIds.includes(ID)).map((q) => q.id));
store._recReqs = (store._recReqs ?? []).filter((q) => !oldReqs.has(q.id));
store._recEvents = (store._recEvents ?? []).filter((e) => !oldReqs.has(e.req));
for (const q of oldReqs) rmSync(join(DATA, "request-files", q), { recursive: true, force: true });

const s = (store[ID] = { roadmap: null, prep: null, draft: null, notes: [] });
const PROOF_DIR = join(DATA, "uploads", ID, "proofs"), FORM_DIR = join(DATA, "uploads", ID), PHOTO_DIR = join(DATA, "uploads", ID, "photo");
for (const d of [PROOF_DIR, PHOTO_DIR]) mkdirSync(d, { recursive: true });

// The file as the server builds it (allNotes / allProofs): note ids from their place, proofs checked against their fingerprint.
const notesNow = () => s.notes.map((n, i) => ({ id: `${ID}-a${i}`, ...n, lateEntries: (s.lateEntries ?? []).filter((l) => l.noteId === `${ID}-a${i}`) }));
const proofsNow = () => (s.proofs ?? []).map((p) => ({ ...p, key: p.file, verified: true }));
const fileNow = () => ({ ...resident, ...s, risks: withPlans(resident.risks, s.riskPlans), notes: notesNow(), proofs: proofsNow(), reviews: s.reviews ?? [], assessments: s.assessments ?? [], baseline: s.baseline });

// ---- proofs and forms (plain one-page PDFs, marked fictional) ----
function proof(date, time, name, lines, { risk = "", noteId = null, folder = "proof", by = WORKER } = {}) {
  const bytes = pdf([name.replace(/\.pdf$/, ""), `Name: ${NAME}`, `Date: ${uk(date)}`, ...lines, "FICTIONAL DEMO DOCUMENT - not a real person"]);
  const uploadedAt = at(date, time), file = `${uploadedAt.replace(/[:.]/g, "-")}-${name.replace(/[^\w. -]+/g, "_")}`;
  writeFileSync(join(PROOF_DIR, file), bytes);
  const p = { name, file, type: "application/pdf", date, uploadedAt, by, noteId, risk, sha256: sha(bytes), duringAudit: false, folder };
  (s.proofs ??= []).push(p);
  return p;
}
function forms(date, list) { // list: [kind, title, lines]
  return list.map(([kind, title, lines]) => {
    const code = codeFor(kind, SET), bytes = pdf([`${code} ${title}`, `Name: ${NAME}`, `Date: ${date}`, ...lines, "Signed: yes", "FICTIONAL DEMO DOCUMENT - not a real person"]);
    const name = `${date}-${code}-${title.replace(/\W+/g, "_")}.pdf`;
    writeFileSync(join(FORM_DIR, name), bytes);
    return { kind, code, name, type: "application/pdf", sha256: sha(bytes) };
  });
}
// Confirmed forms replace the risks and goals on file (server: applyForms).
function applyForms() {
  const a = s.assessments.at(-1);
  resident.risks = a.risks;
  resident.goals = a.goals;
  resident.documents = { ...resident.documents,
    risk: `${formLabel("risk", SET)} (uploaded ${a.date}), scored 1-10. ${a.risks.map((k) => `${k.name}: ${k.score}${k.planText ? ` (plan: ${k.planText})` : " (no plan)"}`).join(". ")}.`,
    plan: `${formLabel("plan", SET)} goals: ${a.goals.map((g, i) => `${i + 1}) ${g.text}`).join(" ")}`, ...(a.needs && { needs: a.needs }) };
}
function assessment(date, scores, plans, goals, needs) {
  const risks = RISKS.map((name, i) => ({ name, score: scores[i], plan: plans[i] ? date : null, planText: plans[i] ?? "" }));
  const files = forms(date, [
    ...(needs ? [["needs", "Needs assessment", [`Needs: ${needs}`]]] : []),
    ["risk", "Risk assessment", risks.map((k) => `Risk: ${k.name} | Score: ${k.score}${k.planText ? ` | Plan: ${k.planText}` : ""}`)],
    ["plan", "Support plan", goals.map((g) => `Goal: ${g.text} | Risk: ${g.risk}`)],
  ]);
  s.baseline ??= risks.map((k) => ({ ...k }));
  (s.assessments ??= []).push({ date, files, problems: 0, riskForm: true, goals, risks, ...(needs && { needs }) });
  applyForms();
}

// ---- weekly plans (roadmaps): a new plan closes the old one as a chapter, never overwritten ----
function newPlan(start, weeks, gaps = []) {
  if (s.roadmap) (s.plans ??= []).push(closePlan(fileNow(), s.roadmap, start));
  s.roadmap = { weeks: weeks.map(([title, risk, outcome, proofName], i) => ({ week: i + 1, title, outcome, risk: `${risk.split(" ")[0]} ${resident.risks.find((k) => k.name === risk)?.score ?? ""}`.trim(), proof: proofName })), gaps, start, risks: resident.risks.map(({ name, score }) => ({ name, score })) };
}

// ---- notes ----
const rms = (date, type, mode, mins, followUp, details, by, attachments = "") => ({ supportDate: uk(date), supportType: type, mode, duration: rmsDuration(mins), followUp: uk(followUp), attachments: attachments || "None", assignTo: by, details, createdBy: by, createdOn: `${uk(date)} 17:05` });
const signedAt = (date, start, by, mins = 60) => ({ startedAt: at(date, start), signedAt: at(date, `${String(+start.slice(0, 2) + Math.ceil(mins / 60) + 1).padStart(2, "0")}:${start.slice(3)}`), signedBy: by });
const sentenceOk = (text) => { const r = repeatedSentence(text, s.notes); if (r) throw new Error(`Repeated sentence: "${r}"`); };

const SELF = ["Jordan did the writing and the clicking while I explained the harder words.", "Jordan led most of it and asked good questions.", "Jordan filled in the form; I only read out the questions.", "Jordan made the phone call and I sat alongside.", "Jordan wrote the list in their own notebook."];
const BARRIERS = ["None today.", "Jordan was tired after a poor night, so we kept the session short and simple.", "The library computers were busy, so we used Jordan's phone.", "Jordan finds long forms hard, so we did one page at a time.", "Money for bus fares is tight until payday.", "Jordan worries about phone calls with big companies, so I sat in on the call."];
const WHERE = ["Jordan's room", "the office at the house", "the café on the high street", "the library", "the shared kitchen"];
const FEELS = [["Settled"], ["Positive"], ["Tired"], ["Settled", "Positive"], ["Anxious"], ["Positive", "Tired"]];
function session(date, spec, { by = WORKER, start = "10:00", mins = 60, late = 0 } = {}) {
  const [risk, type, title, did, outcome, words, proofName, next, amber, dueIn = 7] = spec;
  const r = fileNow(), open = openItems(r), id = `${ID}-a${s.notes.length}`;
  const followUps = open.map((x) => ({ text: x.text, from: x.from, status: "done", cameOf: x.text === "Next session" ? "Session held" : pick(["Done before the session", "Done together today", "Jordan did it", "Checked today: done"]), reason: "" }));
  const where = pick(WHERE), presented = pick(FEELS), nextDate = add(date, dueIn), goal = resident.goals?.find((g) => g.risk === risk)?.text ?? "";
  const step = { text: next, due: nextDate, who: by };
  if (nextStepProblem([step])) throw new Error(nextStepProblem([step]));
  const fu = followUps.filter((f) => f.text !== "Next session").map((f) => f.text.replace(/\.$/, ""));
  const self = pick(SELF), summary = `We met at ${where} and ${FIRST} seemed ${presented.join(" and ").toLowerCase()}. ${did} We spent about ${mins - 15} minutes on this and 15 minutes going over last week${fu.length ? `: ${fu.join("; ").toLowerCase()}` : ""}. ${self}`;
  const proofLine = proofName ? `${proofName} (saved to Proofs).` : "Talk only: no proof yet.";
  const sections = [
    ["About the visit", `${uk(date)}, ${start}, ${mins} minutes, in person at ${where}. Who was there: ${FIRST} and ${by}.`],
    ["Goal / risk", `${risk} (risk score ${resident.risks.find((k) => k.name === risk)?.score ?? "-"})${goal ? `; support plan goal: ${goal}` : ""}.`],
    ["What we did", summary],
    ["What came out of it", `${outcome}.`],
    ["What changed", `${FIRST} said: "${words}"`],
    ["Proof", proofLine],
  ];
  const barrier = pick(BARRIERS);
  const details = [...sections.map(([h, t]) => `${h}: ${t}`),
    `How ${FIRST} presented: ${presented.join(", ").toLowerCase()}. Room or home: tidy, no repairs reported. Safeguarding check: no concerns today.`,
    `Follow-up from last time: ${followUps.length ? followUps.map((f) => `${f.text} (${f.status}, ${f.cameOf.toLowerCase()})`).join("; ") : "none"}.`,
    `What ${FIRST} did themselves: ${FIRST} led the task and agreed the next step in their own words.`,
    `Barriers: ${barrier}`,
    `Why this matters: ${risk} is scored ${r.risks.find((k) => k.name === risk)?.score ?? "-"} out of 10 on the ${formLabel("risk", SET).toLowerCase()}. The plan for it says: ${r.risks.find((k) => k.name === risk)?.planText || "no plan written yet"}.`,
    `Next session: ${uk(nextDate)} at ${start}, the same place unless ${FIRST} texts to change it.`,
    `Next step: ${next}, by ${uk(nextDate)}, ${by}.`].join("\n\n");
  if (wordCount(summary) < SESSION_RULES.minWordsDid) throw new Error(`${date}: "What you did" is ${wordCount(summary)} words.`);
  if (wordCount(details) < SESSION_RULES.minWordsDetails) throw new Error(`${date}: full note is ${wordCount(details)} words.`);
  const text = sections.map(([h, t]) => `${h}: ${t}`).join(" ") + ` Next step: ${next}, by ${nextDate}, ${by}.`;
  const p = proofName && proof(date, `${String(+start.slice(0, 2) + 1).padStart(2, "0")}:00`, proofName, [`About: ${title}`, `${outcome}.`], { risk, noteId: id, by });
  const score = amber ? 11 + Math.floor(rand() * 4) : 15 + Math.floor(rand() * 5), written = add(date, late);
  s.notes.push({
    date, created: written, createdAt: at(written, "16:40"), ...signedAt(date, start, by, mins), ...(late && { signedAt: at(written, "16:45") }), worker: by, contact: "In Person", supportType: type, proof: p ? p.name : "",
    text, rag: amber ? "AMBER" : "GREEN", score, aiAssisted: true, title, start, end: endTime(start, mins), location: where, interpreter: "", goal,
    outcomeStatus: p ? "Outcome achieved" : "In progress", outcomeText: outcome, summary: summary.slice(0, 300), presented, safeguarding: "none", safeguardingNote: "",
    actions: p ? [{ text: `Save ${p.name} to Proofs`, status: "done", who: by, when: date }] : [], nextSteps: [step],
    tenantSig: { image: signature(s.notes.length), name: NAME, at: at(date, "10:55") }, words, risks: [risk], goals: goal ? [goal] : [], followUps,
    rms: rms(date, type, "In Person", mins, nextDate, details, by, p?.name), wordCounts: { workerTyped: wordCount(summary), afterElaborate: wordCount(summary), fullDetails: wordCount(details), minDid: SESSION_RULES.minWordsDid, minDetails: SESSION_RULES.minWordsDetails },
    typed: {}, linked: [], present: `${FIRST} and ${by}`, home: "Tidy, no repairs reported", residentDid: self, barriers: barrier,
    timeOn: [{ what: risk, mins: mins - 15 }, { what: "Going over last week", mins: 15 }],
  });
  return id;
}
function missed(date, mode, reason) {
  const text = `Missed visit (${mode}): ${reason}`;
  sentenceOk(reason);
  s.notes.push({ date, created: date, createdAt: at(date, "11:20"), ...signedAt(date, "10:00", WORKER, 0), signedAt: at(date, "11:20"), worker: WORKER, contact: mode, supportType: "Support", title: "Missed visit", text, rms: rms(date, "Support", mode, 0, "", text, WORKER) });
}
// ---- wellbeing checks: quick taps and a few words, written up the same way as the app's demo AI (public/welfare.js) ----
// Facts follow Jordan's year: what Jordan was doing that week (WEEKS), the groups Jordan had joined by then, sleep and mood as the sessions say.
// Their own random numbers, so the rest of the year stays the same. Never the same text twice, and never mostly copied (the server's rule).
let wseed = 7;
const wrand = () => ((wseed = (wseed * 1103515245 + 12345) % 2147483648) / 2147483648);
const wpick = (list) => list[Math.floor(wrand() * list.length)];
const maybe = (p) => wrand() < p;
// [from week, to week, text]: only true for Jordan in those weeks.
const W_NEWS = [[0, 3, "Jordan had unpacked the last boxes and put some photos up"], [1, 51, "Jordan had done a big food shop with the budget list"], [2, 8, "Jordan had the first GP nurse check-up booked in the diary"],
  [4, 51, "Jordan had been to the Tuesday recovery group"], [5, 51, "Jordan had kept to the weekly budget written on paper"], [8, 51, "The rent and service charge went out by standing order"],
  [9, 51, "Jordan had been on the Thursday walk with the group"], [10, 28, "Jordan had a talking therapies session this week"], [13, 30, "Jordan had the dentist check-up booked"],
  [15, 17, "Jordan had been to the funeral and was spending time with family"], [16, 49, "Jordan had paid this week's five pounds off the old phone bill"], [19, 51, "Jordan had cooked the vegetable curry again at home"],
  [20, 51, "Jordan had topped up the gas on Monday, the new day"], [24, 51, "Jordan had done a food bank shift"], [26, 51, "Five pounds had gone into the savings pot on payday"],
  [31, 35, "Jordan had looked at warehouse jobs on the list from the job fair"], [34, 35, "Jordan had planned the bus route for the interview"], [41, 51, "Jordan had checked the housing register account"],
  [43, 51, "Jordan had put in bids for flats this week"], [44, 51, "Jordan had followed the winter plan and gone out every day"], [46, 51, "Jordan had signed up to help at the food bank Christmas lunch"],
  [47, 51, "Jordan had a letter about the warehouse skills course"], [48, 51, "Jordan had put the food bank certificate up on the wall"]];
const W_WORDS = [[0, 4, "Still getting used to the quiet here."], [0, 8, "I slept a bit better last night."], [1, 9, "The nurse was kind, I didn't expect that."], [3, 12, "The diary's on the fridge so I can't ignore it."],
  [4, 14, "The group's alright. Nobody judges you."], [5, 20, "I've still got twenty quid left and it's Thursday."], [7, 30, "Rent's gone out, I checked the app."], [9, 20, "My legs ache but it was worth it."],
  [10, 28, "Talking about it is getting easier."], [11, 20, "Friday's still the hard one."], [14, 40, "I know everyone's name on the walk now."], [15, 18, "Some days are heavy. Today's alright."],
  [17, 30, "I didn't pick up. I just let it ring."], [19, 40, "I made enough curry for three days."], [20, 51, "Mondays for the gas, I've got it in my phone."], [22, 30, "I'm getting proper sleep now, most nights."],
  [24, 51, "I love the food bank. I'm good at sorting."], [26, 51, "Seeing the savings go up makes me smile."], [27, 29, "It was a rough week but I'm back on track."], [28, 31, "Sleep's gone funny again, but I know what to do."],
  [29, 51, "They asked me to do Saturdays too!"], [30, 33, "No more toothache. Best thing ever."], [32, 36, "I can't believe I've got a CV."], [35, 38, "I'll apply again when they're hiring."],
  [36, 51, "I don't even think about a drink most days."], [37, 49, "It's been quiet. No calls at all."], [38, 51, "I showed a new lad how to stack the shelves."], [41, 51, "A flat of my own. Can you imagine?"],
  [43, 51, "I bid on two this week. Fingers crossed."], [44, 51, "The dark nights aren't getting to me this year."], [46, 51, "Christmas at the food bank sounds good to me."], [47, 51, "I want that forklift course."],
  [48, 51, "That certificate is going in a frame."], [49, 51, "I'm proud of this year, honestly."]];
const W_WORRY = [[5, 20, "Money is tight until payday"], [11, 20, "Weekends are when the urge to drink is strongest"], [15, 18, "Missing family after the funeral"], [17, 20, "The old crowd rang again"],
  [27, 29, "The family phone call is still on Jordan's mind"], [28, 31, "Lying awake again some nights"], [31, 35, "Not knowing if the warehouse will reply"], [43, 51, "How long the housing list might take"], [44, 51, "The dark evenings coming in"]];
const W_AGREED = ["Jordan will bring the latest letters to the next session", "Jordan will text me if anything changes before Monday", "We will look at the budget sheet together at the next session",
  "Jordan will write any worries in the notebook to talk about on Monday", "Jordan will ring the office if the old crowd get in touch", "Jordan will keep the drink diary going this week",
  "Jordan will put the next food bank shift on the calendar", "Jordan will check the bids on Sunday evening", "We will go through the winter plan again on Monday", "Jordan will bring the sleep diary on Monday"];
const inWeek = (list, w) => list.filter(([a, b]) => w >= a && w <= b).map(([, , x]) => x);
const usedWords = new Set(), usedTexts = new Set();
function welfareTaps(w, dayN, concern) {
  const inPerson = concern || maybe(0.25), mode = inPerson ? "In Person" : wpick(["By Phone", "By Phone", "By Phone", "Text Message", "Video"]);
  const hard = [15, 16, 27, 28, 35, 44].includes(w), poorSleep = w < 22 || (w >= 28 && w <= 30);
  const how = concern ? "Struggling" : hard ? wpick(["OK", "Struggling", "OK"]) : wpick(["Doing well", "OK", "Doing well", "Doing well"]);
  const mood = concern ? ["Worried", "Quiet"] : hard ? wpick([["Quiet"], ["Low"], ["Tired", "Quiet"]]) : wpick([["Calm"], ["Cheerful"], ["Calm", "Chatty"], ["Cheerful", "Chatty"], ["Tired"], ["Calm", "Tired"]]);
  const today = dayN === 3 && w >= 24 ? ["Work or volunteering"] : dayN === 6 && w >= 29 ? ["Work or volunteering"] : wpick([["Staying in"], ["Shopping or errands"], ["Seeing friends or family"], ["Staying in", "Shopping or errands"], []]);
  const news = inWeek(W_NEWS, w), words = inWeek(W_WORDS, w).filter((x) => !usedWords.has(x)), worry = inWeek(W_WORRY, w);
  const t = {
    mode, mins: mode === "Text Message" ? 0 : wpick([5, 10, 10, 15]), how, mood, today,
    look: inPerson || mode === "Video" ? wpick(["Well kept", "Well kept", "OK"]) : "", home: inPerson ? wpick(["Clean and tidy", "Clean and tidy", "OK"]) : "",
    eating: maybe(0.6) ? (hard && maybe(0.5) ? "Not eating much" : "Eating well") : "", sleep: maybe(0.6) ? (poorSleep && maybe(0.6) ? "Poor sleep" : "Sleeping well") : "", meds: "",
    news: !!concern || (news.length > 0 && maybe(0.7)), newsLine: concern ? "A visitor from the old crowd came to the door" : "",
    words: words.length && maybe(0.75) ? wpick(words) : "", worry: !concern && worry.length && maybe(0.4) ? wpick(worry) : "", agreed: maybe(0.55) ? wpick(W_AGREED) : "",
  };
  if (t.news && !concern) t.newsLine = wpick(news);
  if (concern) { t.words = "I didn't open the door. I don't want that life back."; t.agreed = "Jordan will ring the office straight away if he comes back, and we will go through the safety plan on Monday"; }
  return t;
}
function welfare(date, next, w, dayN, concern = "") {
  let t, line; const why = { short: 0, long: 0, same: 0, copied: 0 };
  for (let i = 0; i < 400 && !line; i++) {
    t = welfareTaps(w, dayN, concern);
    const text = welfareWriteUp({ ...t, date }, FIRST, wpick), n = wordCount(text);
    if (n >= 60 && n <= 120 && !usedTexts.has(text) && !mostlyRepeated(text, s.notes)) line = text;
    else why[n < 60 ? "short" : n > 120 ? "long" : usedTexts.has(text) ? "same" : "copied"]++;
  }
  if (!line) throw new Error(`${date}: no wellbeing write-up of 60 to 120 words that is not copied (${JSON.stringify(why)}).`);
  usedTexts.add(line);
  if (t.words) usedWords.add(t.words);
  const wf = { how: t.how, news: t.news, newsLine: t.newsLine, next, mode: t.mode, mins: t.mins, safeguarding: concern ? "concern" : "none", safeguardingNote: concern, ...cleanTaps(t) };
  const text = `Welfare check. ${line} Presented: ${t.how}. Safeguarding check: ${concern ? `concern raised: ${concern}` : "no concerns today"}. Next step: next session ${next}, ${WORKER}.`;
  const id = `${ID}-a${s.notes.length}`, at_ = at(date, concern ? "15:10" : wpick(["11:30", "13:15", "16:45", "18:20"]));
  const managerTold = concern ? { name: MANAGER, at: at_ } : null;
  if (concern) (s.flags ??= []).push({ id: `f${Date.parse(at_).toString(36)}seed`, noteId: id, source: "entry", type: "safeguarding", rule: "Welfare Check", text: "", reason: `Welfare Check recorded by ${WORKER}: ${concern}`, by: WORKER, at: at_, status: "open", alert: MANAGER });
  s.notes.push({ date, created: date, createdAt: at_, startedAt: at_, signedAt: at_, signedBy: WORKER, worker: WORKER, contact: t.mode, supportType: "Welfare Check", title: "Welfare check", aiAssisted: true,
    welfare: wf, followUps: [], nextSteps: [{ text: "Next session", due: next, who: WORKER }], text, managerTold, rms: rms(date, "Welfare Check", t.mode, t.mins, next, text, WORKER) });
}
function entry(date, type, mode, mins, f, by = WORKER) { // short-form entries (no AI), as POST /api/entry builds them
  const dot = (x) => (/[.!?]$/.test(x) ? x : `${x}.`);
  const text = [`${type}.`, f.text && `What happened: ${f.text}`, f.condition && `Room condition: ${f.condition}`, f.repairs && `Repairs needed: ${f.repairs}`, f.outcome && `What came out of it: ${f.outcome}`, f.followUp && `Follow-up: ${uk(f.followUp)}, ${by}`].filter(Boolean).map(dot).join(" ");
  if (f.text) sentenceOk(f.text);
  s.notes.push({ date, created: date, createdAt: at(date, "14:30"), ...signedAt(date, "14:00", by, 0), signedAt: at(date, "14:30"), worker: by, contact: mode, supportType: type, title: type, text, risks: [], outcomeText: f.outcome ?? "", proof: "",
    entry: { text: f.text ?? "", toldWho: "", toldWhen: "", reference: "", condition: f.condition ?? "", repairs: f.repairs ?? "", reason: "", outcome: f.outcome ?? "", proof: "", licence: "" }, managerTold: null, followUps: [],
    nextSteps: f.followUp ? [{ text: `Follow up the ${type.toLowerCase()}`, due: f.followUp, who: by }] : [], rms: rms(date, type, mode, mins, f.followUp ?? "", text, by) });
}

// ---- the year, week by week: [risk, support type, title, what we did, what came out of it, Jordan's words, proof, next step, AMBER] ----
const M = "Money and rent", MH = "Mental health", DA = "Drugs and alcohol", SG = "Safeguarding", ISO = "Isolation", PH = "Physical health";
const WEEKS = [
  [M, "Housing Benefit", "Move-in and Housing Benefit claim", "We went through the licence, the house rules and the fire exits. We filled in the Housing Benefit claim together and sent it online.", "HB claim sent the same day", "It feels strange having a key that's mine.", "HB claim receipt.pdf", "Register with the GP near the house"],
  [PH, "Appointment", "Registered with a GP", "We found the nearest GP surgery and filled in the online form together. Jordan booked a first check-up with the nurse.", "Registered with the GP and check-up booked", "I haven't seen a doctor in two years.", "GP registration email.pdf", "Go to the GP check-up and ask about sleep and mood"],
  [MH, "Appointment", "GP visit about sleep and mood", "I went with Jordan to the GP. Jordan told the GP about poor sleep and feeling flat most days. The GP made a referral to talking therapies.", "GP referral to talking therapies made", "I was nervous but she listened.", "Talking therapies referral letter.pdf", "Call talking therapies to book the first chat"],
  [DA, "Support", "First talk about drinking", "We talked about how much Jordan drinks in a normal week. Jordan wrote a drink diary for the last seven days from memory.", "Drink diary started", "Writing it down makes it look like a lot.", "Drink diary week 1.pdf", "Fill in the self-referral for the recovery service"],
  [DA, "Support", "Referral to the recovery service", "We filled in the self-referral form for the local recovery service together. Jordan picked a Tuesday afternoon group so it does not clash with sessions.", "Self-referral sent and first group booked", "I want to try, I really do.", "Recovery service referral.pdf", "Go to the first recovery group"],
  [M, "Finance", "Making a weekly budget", "We listed all the money coming in and going out for a month. We wrote a weekly budget on paper with rent as the first bill.", "Weekly budget written with rent first", "I never knew where it all went.", "Weekly budget.pdf", "Check the budget lasted the week"],
  [M, "Finance", "Catch-up after the missed visit", "Jordan said they slept through the alarm after a bad night. We checked the budget from last week line by line.", "Budget lasted six days out of seven", "Sorry about yesterday, I was wiped out.", "", "Set the rent to go out on payday", true],
  [M, "Finance", "Rent on payday", "We set up a standing order for the rent and service charge to go out the day after Universal Credit is paid.", "Standing order set up for rent and service charge", "That's one less thing to worry about.", "Standing order confirmation.pdf", "Look at the gas and electric top-ups"],
  [SG, "Support", "Feeling safe in town", "Jordan said some people from the old crowd keep ringing and asking for money. We talked about saying no and how to block numbers, and wrote a short personal safety plan.", "Safety plan written and two numbers blocked", "They only ring when they want something.", "Personal safety plan.pdf", "Tell staff if the calls start again"],
  [ISO, "Support", "Finding a weekly group", "We looked at free groups near the house on the council website. Jordan picked a Thursday walking group and a community cooking class.", "Signed up for the walking group", "I used to love being outdoors.", "Walking group sign-up.pdf", "Go to the first walk on Thursday"],
  [MH, "Appointment", "First talking therapies chat", "Jordan had the first phone assessment with talking therapies in the office, with me in the next room. They offered six sessions.", "Six therapy sessions offered and the first one booked", "It helped just saying it out loud.", "Therapy appointment letter.pdf", "Go to therapy session 1"],
  [DA, "Support", "Recovery group check-in", "We talked about the first two recovery groups. Jordan's diary shows drinking has gone down from every day to four days a week.", "Drinking down to four days a week (diary)", "It's hard on Fridays.", "Drink diary week 8.pdf", "Plan something to do on Friday evenings"],
  [M, "Housing Benefit", "Housing Benefit award letter", "The council's Housing Benefit award letter came. We checked the start date, the room and the weekly amount against the licence.", "HB award checked: dates and amount correct", "So that's sorted then?", "HB award letter.pdf", "Keep paying the service charge each week"],
  [PH, "Appointment", "Finding a dentist", "We searched for an NHS dentist taking new patients and rang three. The third one had space and booked a check-up.", "Dentist check-up booked", "My tooth has hurt for months.", "Dentist booking.pdf", "Go to the dentist check-up"],
  [ISO, "Support", "Walking group going well", "Jordan has been to four walks in a row. We talked about the cooking class as well and looked at the dates.", "Four walks in a row (group register)", "Same faces each week, it's nice.", "Walking group register.pdf", "Try the cooking class"],
  [MH, "Support", "Talking after the funeral", "We talked about the funeral and how Jordan is coping. We wrote down who Jordan can call on bad days and saved the Samaritans number in the phone. Jordan will tell the GP and the therapist.", "Jordan has three people to call on bad days", "It brought a lot back.", "", "Tell the therapist about the funeral", true],
  [M, "Finance", "Paying off the old phone bill", "We rang the phone company together about the old bill from the last flat. They agreed five pounds a week with no extra charges.", "Payment plan of £5 a week agreed", "I've been dodging that letter for a year.", "Phone debt payment plan.pdf", "Check the first £5 payment went out"],
  [SG, "Support", "Calls from the old crowd", "The calls started again this week. We blocked two more numbers and went through the safety plan again. I told the manager.", "Numbers blocked and safety plan updated", "I told them no and meant it.", "Safety plan update.pdf", "Look at the safety plan again in four weeks"],
  [DA, "Support", "Two dry weekends", "We looked at the drink diary for the month together. Two whole weekends had no drinking at all, the first time in years.", "Two alcohol-free weekends (diary)", "I actually remembered Saturday.", "Drink diary month 4.pdf", "Keep going to the recovery group"],
  [ISO, "Support", "First cooking class", "Jordan went to the first cooking class and made a vegetable curry. We talked about cooking at home to save money.", "Went to the cooking class", "I'm making it again on Sunday.", "", "Cook one meal at home each week", true],
  [M, "Finance", "Budget check", "We went over the budget again. The gas top-up kept running out on Thursdays, so we moved it.", "Budget changed: gas top-up moved to Mondays", "Thursday was always cold.", "Budget version 2.pdf", "Look at the Warm Home Discount"],
  [M, "Finance", "Warm Home Discount", "We checked whether Jordan can get the Warm Home Discount and applied on the energy company's website.", "Warm Home Discount applied for", "Every bit helps.", "Warm Home Discount application.pdf", "Watch for the energy company letter"],
  [MH, "Support", "Therapy is helping", "Jordan said therapy is helping with sleep. We looked at the sleep diary the therapist asked Jordan to keep.", "Sleep up from four to six hours a night (sleep diary)", "I'm not lying awake as much.", "Sleep diary.pdf", "Finish the last two therapy sessions"],
  [ISO, "Support", "Volunteering idea", "Jordan said they want to do something useful with the week. We read the food bank's volunteer page and filled in the form together.", "Volunteer form sent to the food bank", "I've used food banks, I'd like to give back.", "Food bank volunteer form.pdf", "Go to the volunteer induction"],
  [ISO, "Support", "Volunteer induction done", "Jordan went to the food bank induction yesterday, which is why the visit was missed. We talked about the shifts and the bus there.", "Induction done and Wednesday shifts agreed", "They gave me a lanyard!", "Volunteer induction letter.pdf", "Do the first Wednesday shift"],
  [M, "Finance", "Six-month money check", "We looked back at six months of rent on the statement. Every week was paid on time.", "26 weeks of rent paid on time (rent statement)", "Never managed that before.", "Rent statement 6 months.pdf", "Start saving £5 a week"],
  [M, "Finance", "Opening a savings pot", "We set up a savings pot in Jordan's bank app so five pounds moves across every payday.", "Savings pot opened with £5 a week", "First time I've ever saved.", "Savings pot screenshot.pdf", "Check the savings each month"],
  [DA, "Support", "A hard week", "Jordan said they drank on three days after an upsetting call from family. We talked about what happened and what helped last time. Jordan rang the recovery worker from the office and I told the manager.", "Extra recovery meeting booked for Friday", "I slipped, but I'm not going back to how it was.", "Recovery appointment text.pdf", "Go to the extra recovery meeting on Friday", true],
  [MH, "Appointment", "Sleep and mood after a hard week", "We talked about how the week went. Jordan has been sleeping badly again, so we booked a GP review together.", "GP review booked for sleep", "I know the signs now.", "GP appointment text.pdf", "Go to the GP review"],
  [ISO, "Support", "Food bank shifts", "Jordan has done four Wednesday shifts. The food bank asked if Jordan can help on Saturdays too. We looked at the budget for bus fares.", "Four shifts done and asked to do more", "They said I'm good with people.", "Volunteer hours sheet.pdf", "Decide about Saturday shifts"],
  [PH, "Appointment", "Dentist treatment", "Jordan had two fillings. We filled in the HC1 form for help with health costs.", "HC1 form sent for help with health costs", "The pain's gone, at last.", "HC1 form copy.pdf", "Watch for the HC2 certificate"],
  [M, "Support", "Job fair", "Jordan went to a job fair at the library and spoke to three employers. We wrote a list of jobs to look at.", "List of three jobs to apply for", "One of them was a warehouse with day shifts.", "", "Write a CV together", true],
  [M, "Support", "Writing a CV", "We wrote Jordan's first CV on the library computer, using the food bank work and the cooking class.", "CV written and saved", "I didn't think I had anything to put on it.", "Jordan CV.pdf", "Apply for the warehouse job"],
  [M, "Support", "Job application", "We filled in the warehouse application online and attached the CV.", "Application sent", "Fingers crossed.", "Application confirmation.pdf", "Practise interview questions"],
  [MH, "Support", "Interview nerves", "Jordan got an interview. We practised five questions and planned the bus route and the time to leave.", "Interview practised and bus route planned", "I'm scared but excited.", "Interview letter.pdf", "Go to the interview on Monday"],
  [M, "Support", "After the interview", "The interview went well but Jordan was not picked. We told the work coach and updated the Universal Credit journal together.", "UC journal updated and work coach told", "Gutted, but they said to apply again.", "UC journal entry.pdf", "Apply for two more jobs", true],
  [DA, "Support", "Three months steady", "We looked at the drink diary. It shows only two drinking days a month now.", "Drinking down to two days a month (diary)", "I don't miss it like I thought I would.", "Drink diary month 9.pdf", "Keep the diary going"],
  [SG, "Support", "Safety plan review", "We went through the safety plan line by line. There have been no calls from the old crowd for three months.", "Safety plan reviewed: no contact for three months", "It's quiet now, that's how I like it.", "Safety plan review.pdf", "Look at the safety plan again at the 12-month review"],
  [ISO, "Support", "Saturday shifts", "Jordan now helps at the food bank on Wednesdays and Saturdays and shows new volunteers what to do.", "Two shifts a week and training new volunteers", "Me, training people!", "Volunteer reference letter.pdf", "Ask the food bank about paid roles"],
  [M, "Finance", "Savings check", "We checked the savings pot together on the app. Jordan wants to keep it for a deposit later.", "£150 saved", "That's my moving-on money.", "Savings statement.pdf", "Talk about move-on options"],
  [M, "Support", "Move-on options", "Jordan was on a food bank trip yesterday, so we met today. We talked about where Jordan wants to live next and looked at the housing register.", "Jordan chose to join the housing register", "Somewhere with a little kitchen.", "", "Fill in the housing register form", true],
  [M, "Housing Benefit", "Housing register form", "We filled in the housing register form together and added the support letter from the service.", "Housing register form sent", "It feels real now.", "Housing register receipt.pdf", "Watch for the band letter"],
  [PH, "Appointment", "Health check", "Jordan had a GP health check. Blood pressure is now normal and the nurse was pleased with the walking.", "Blood pressure normal (GP letter)", "Walking's done me good.", "GP health check letter.pdf", "Keep up the walking group"],
  [M, "Support", "Housing band letter", "The council letter came: Jordan is in band C. We read it together and set up the bidding account.", "Band C and bidding account set up", "So I can bid every week?", "Housing band letter.pdf", "Bid on two flats each week"],
  [MH, "Support", "Winter plan", "We talked about winter, because Jordan finds dark evenings hard. We wrote a winter plan with the walking group, the food bank shifts and who to call.", "Winter plan written", "Last winter I didn't leave my room.", "Winter wellbeing plan.pdf", "Use the winter plan and tell staff if it gets hard"],
  [M, "Support", "Bidding check", "We checked the bids on the council website. Jordan bid on four flats this fortnight.", "Four bids placed (bidding history)", "Number 12 in the queue, getting closer.", "Bidding history.pdf", "Keep bidding each week"],
  [DA, "Support", "Christmas worries", "We talked about Christmas, which used to mean heavy drinking. Jordan plans to help at the food bank Christmas lunch and will tell the recovery worker.", "Christmas plan made", "Better to be busy and useful.", "", "Share the Christmas plan with the recovery worker", true],
  [M, "Support", "Jobcentre course offer", "Jordan was at the jobcentre yesterday, which is why the visit was missed. The work coach offered a warehouse skills course, and we read the letter together.", "Course place accepted, starts in January", "A forklift licence would change everything.", "Course offer letter.pdf", "Ask the work coach about the course grant"],
  [ISO, "Support", "100 hours at the food bank", "Jordan got a certificate for 100 hours at the food bank. We added it to the CV.", "Certificate for 100 volunteer hours", "First certificate since school.", "100 hours certificate.pdf", "Add the hours to job applications"],
  [M, "Finance", "Twelve-month money check", "We looked back at the year: rent paid every week, the phone bill cleared and money saved.", "Phone debt cleared (final letter)", "I'm proud of that, honestly.", "Phone debt cleared letter.pdf", "Plan money for the course"],
  [MH, "Support", "Getting ready for the 12-month review", "We read back through the year using Jordan's own words from the sessions. Jordan filled in the self-assessment part of the review form.", "Self-assessment done for the review", "Reading it back, I've come a long way.", "Self-assessment.pdf", "Sign the new risk assessment and support plan"],
  [MH, "Support", "New risk assessment and support plan", "We talked about the visitor at the door and went through the safety plan again; I told the manager. We signed the new risk assessment and support plan. The focus for the next three months is moving on, the course, and staying steady over Christmas.", "New risk assessment and support plan signed", "Next year, my own flat.", "", "Buy safety boots for the course with the grant", false, 3],
];
const MISSED = { 6: ["No Access", "Knocked at 10:00 and rang twice, no answer. Left a card under the door and texted to rebook for tomorrow."],
  15: ["Absent", "Jordan was away at a family funeral and texted the day before. Rebooked for tomorrow."],
  24: ["No Access", "Knocked at 14:00, no answer at the door. Jordan texted later to say they were at the food bank induction and forgot to say."],
  40: ["Absent", "Jordan was on a food bank trip that had been planned for weeks; the visit was not moved in time. Rebooked for the next morning."],
  47: ["No Access", "Knocked at 10:30, no answer. Jordan rang back at noon: the jobcentre had moved the appointment to this morning."] };
const CALLS = { 9: "Quick call about the gas top-up: Jordan had enough left until Monday.", 19: "Call about the gas bill letter: it was the normal statement, nothing owed.",
  29: "Call to check the savings pot: the first two payments had gone in.", 39: "Call about the council tax letter: Jordan is on the full support, nothing to pay.", 45: "Call to check the bids had gone through before the Monday deadline." };
const ROOMS = ["Clean and tidy, bed made, smoke alarm tested and working", "Tidy; some washing drying on the radiator, so we talked about opening the window", "Clean; fridge checked and the food was in date", "Tidy and aired, window open, new plant on the sill", "Clean; bin emptied, a few empty cans in the recycling", "Very tidy; Jordan had put up a calendar of food bank shifts", "Clean; the desk lamp has stopped working, Jordan will buy a bulb", "Tidy; summer clothes put away under the bed", "Tidy; the shower was dripping again, so it is reported below", "Clean; new curtains from the charity shop", "Tidy; the CV and course letters are kept in a folder on the shelf", "Clean and warm; the heating works and the radiator was bled last week", "Tidy; Christmas cards on the shelf, room warm and dry"];
const COVER_WEEKS = new Set([21, 33]); // Jo on leave: Tom Hart covered

// ---- reviews, assessments and plans: when they happen ----
const Q = (n) => addMonths(MOVE_IN, 3 * n); // quarter n is due on this date
const goalsAt0 = [{ text: "Pay rent on time every week", risk: M }, { text: "See the GP about sleep and mood, and keep the appointments", risk: MH }, { text: "Cut down drinking with the recovery service", risk: DA }, { text: "Feel safe at home and in town", risk: SG }, { text: "Go to one group or activity every week", risk: ISO }, { text: "Register with a GP and a dentist", risk: PH }];
const NEEDS = "Jordan, 38. Sofa surfing for a year after a long relationship ended. Rent arrears from the last flat. Drinking most days. Poor sleep and low confidence; not registered with a GP. Some people from an old crowd ask Jordan for money. Universal Credit, not in work. Goals in Jordan's words: \"stop drinking so much\", \"get a job, any job\" and \"a little flat of my own one day\".";
function review(q, date, now, goals, words, newGoals, focus, signOff) {
  const r = fileNow(), b = { risks: RISKS.map((name, i) => ({ name, now: now[i], reason: now[i] !== r.risks.find((k) => k.name === name).score ? `Changed at the review: ${goals.why[i] ?? "see the sessions this quarter"}.` : "" })), goals: goals.list, words, newGoals, focus };
  const rec = saveReview((s.reviews ??= []), checkReview(b, r, q, date), r, { by: WORKER, at: at(date, "15:00"), code: formLabel("review", SET) });
  s.assessments.push({ date, files: [], problems: 0, riskForm: true, review: rec.q, ...afterReview(rec, r) });
  applyForms();
  if (signOff) signOffReview(rec, { by: MANAGER, at: at(signOff, "09:30") });
}
// Audits: the server's own rule checks on the file as it was that day (no AI review, so no AI wording is made up).
function audit(date) {
  const notes = notesNow().filter((n) => n.date <= date), full = { ...fileNow(), notes: undefined, proofs: proofsNow().filter((p) => p.date <= date) };
  const opts = { today: date, requestedBy: "", requestDate: "", claimFrom: MOVE_IN, claimTo: date, due: resident.deadline };
  const checks = checkFile(full, notes, others.map((x) => ({ name: x.name, notes: (x.notes ?? []).map((n, i) => ({ id: `${x.id}-s${i}`, ...n })) })), opts);
  const { leftOut } = auditPrompt(full, notes, checks, opts), { scores, total } = finalScores(null, checks.findings);
  const a = { version: 2, ...checks, ai: null, aiError: "Demo data: rule checks only. Press Run audit to add the AI review.", leftOut, scores, total, autoRed: checks.autoRed, rag: ragFor(total, checks.autoRed),
    requestedBy: "", due: resident.deadline, worker: WORKER, moveIn: MOVE_IN, deadline: resident.deadline,
    summary: `Rule checks only: ${checks.findings.length} findings, rating ${checks.rating}.`, actions: [] };
  s.audit = a;
  (s.auditHistory ??= []).push({ date, score: total, rag: a.rag });
  return a;
}
const act = (b, when) => actionOp(s, b, at(when, "12:00"));
const tasksFrom = (a, date, owner, list) => list.map(([code, text]) => { const f = a.findings.find((x) => x.code === code); return f && act({ op: "add", by: MANAGER, source: "audit", owner, severity: f.severity, message: f.detail, text, due: dueFor(f.severity, Date.parse(at(date))), ref: `audit:${date}:${code}` }, date); }).filter(Boolean);

// ---- build the year: every event with its date, then run in date order (order breaks ties within a day) ----
const plansFor = (from) => WEEKS.slice(from, from + 12).map(([risk, , title, , outcome, , proofName]) => [title, risk, `${outcome}.`, proofName || "Note of what was agreed"]);
const events = [], on = (date, order, fn) => events.push({ date, order, fn });
if (WEEKS.length !== 52) throw new Error(`WEEKS has ${WEEKS.length} weeks, not 52.`);
on(MOVE_IN, 0, () => {
  proof(MOVE_IN, "11:00", "Licence agreement (signed).pdf", [`Licence to occupy ${resident.room}`, `Start date: ${uk(MOVE_IN)}`, "Signed by the licensee and the provider"], { folder: "licence" });
  proof(MOVE_IN, "11:10", "Housing Benefit claim form.pdf", [`Claim from ${uk(MOVE_IN)}`, `Room: ${resident.room}`], { folder: "hb", risk: M });
});
on(add(MOVE_IN, 1), 9, () => {
  const t = at(add(MOVE_IN, 1), "10:30"), ph = photoPng(), file = `${t.replace(/[:.]/g, "-")}.png`;
  writeFileSync(join(PHOTO_DIR, file), ph);
  s.photoLog = [{ op: "upload", file, type: "image/png", at: t, by: WORKER, sha256: sha(ph), consentBy: WORKER, consentAt: t }];
});
on(add(MOVE_IN, 1), 0, () => assessment(add(MOVE_IN, 1), [8, 7, 6, 5, 5, 4], ["Rent by standing order on payday; weekly budget check in sessions", "GP appointment in week 2; referral to talking therapies; check sleep weekly", "Drink diary; self-referral to the recovery service; plan for weekends"], goalsAt0, NEEDS));
on(add(MOVE_IN, 3), 6, () => newPlan(add(MOVE_IN, 3), plansFor(0), ["Safeguarding (5) and Isolation (5) have no risk management plan on the risk assessment."]));
for (let w = 0; w < 52; w++) {
  const day = (n) => add(MOVE_IN, 7 * w + n), when = MISSED[w] ? day(2) : day(1), nextSession = add(when, 7);
  if (MISSED[w]) on(day(1), 1, () => missed(day(1), ...MISSED[w]));
  on(when, 1, () => session(when, WEEKS[w], { by: COVER_WEEKS.has(w) ? COVER : WORKER, start: pick(["09:30", "10:00", "10:30", "11:00"]), mins: pick([45, 60, 60, 75]) }));
  if (CALLS[w]) on(day(3), 2, () => entry(day(3), "General", "By Phone", 10, { text: CALLS[w] }));
  if (w % 4 === 2) on(day(4), 2, () => entry(day(4), "Room Check", "In Person", 15, { condition: ROOMS[(w - 2) / 4], repairs: w === 30 ? "Shower drips: reported to the landlord" : "None" }));
  if (w === 30) on(day(5), 2, () => entry(day(5), "Complaint", "In Person", 10, { text: "Jordan complained that the shower has dripped for two weeks and the landlord has not been out.", outcome: "Repair chased with the landlord by email; visit booked for Monday", followUp: day(9) }));
  if (w === 12) on(day(4), 2, () => entry(day(4), "Correspondence", "By Post", 5, { text: "Housing Benefit award letter received from the council and filed." }));
  if (w === 22) on(day(4), 2, () => entry(day(4), "Resident Charge", "In Person", 5, { text: "Service charge checked on the rent statement: fully paid, no arrears." }));
  // Three wellbeing checks a week; the last week has only two so far, so the app shows one is due.
  for (const d of w === 51 ? [3, 5] : [3, 5, 6]) on(day(d), 3, () => welfare(day(d), nextSession, w, d, w === 50 && d === 3 ? "A man from the old crowd came to the door twice asking for Jordan. Jordan did not let him in. Manager told; safety plan to be gone through at the next session." : ""));
}
// 4-month audit: RED, because Safeguarding (5) had no plan. The task is set, done and signed off, and plans are added.
on(add(MOVE_IN, 120), 4, () => {
  const d = add(MOVE_IN, 120), a = audit(d);
  const tasks = tasksFrom(a, d, WORKER, [["noPlan", "Write a risk management plan for Safeguarding and Isolation"]]);
  act({ op: "plan", by: WORKER, risk: SG, text: "Personal safety plan in Proofs. Block numbers that ask for money; tell staff the same day if anyone comes to the house; go through the plan every month." }, add(d, 2));
  act({ op: "plan", by: WORKER, risk: ISO, text: "One group or activity a week (walking group, cooking class); talk about it at every session." }, add(d, 2));
  for (const t of tasks) { act({ op: "done", by: WORKER, actionId: t.id, reason: "Plans written for both risks on the Actions tab." }, add(d, 2)); act({ op: "signoff", by: MANAGER, actionId: t.id }, add(d, 3)); }
});
on(add(Q(1), -3), 5, () => review(1, add(Q(1), -3), [7, 7, 6, 5, 4, 4], { list: goalsAt0.map((g, i) => (i === 4 ? { text: g.text, status: "reached", proof: "Walking group sign-up and register in Proofs" } : { text: g.text, status: "carry" })),
  why: ["rent paid on time by standing order since week 8", "", "", "", "goes to the walking group every week", ""] },
["Better than I thought. I've got a routine now.", "Having the rent sorted and the walking group.", "The calls from the old crowd, and Fridays.", "Drinking less and getting some money sorted."], [{ text: "Clear the old phone bill", risk: M }], "Money and debts, drinking, and keeping safe from the old crowd.", add(Q(1), -1)));
on(add(Q(1), -2), 6, () => newPlan(add(Q(1), -2), plansFor(13)));
on(add(MOVE_IN, 240), 4, () => audit(add(MOVE_IN, 240)));
on(add(Q(2), -3), 5, () => review(2, add(Q(2), -3), [6, 6, 5, 4, 4, 4], { list: fileNow().goals.map((x) => (/GP/.test(x.text) ? { text: x.text, status: "reached", proof: "GP registration email and therapy letters in Proofs" } : { text: x.text, status: "carry" })),
  why: ["26 weeks of rent paid on time", "therapy finished, sleep better", "two alcohol-free weekends a month", "no calls for six weeks", "", ""] },
["Good. Six months and the rent's never been late.", "Therapy, and the food bank.", "The funeral.", "Saving, and maybe a job."], [{ text: "Volunteer every week", risk: ISO }], "Saving, getting ready for work, and keeping the drinking down.", add(Q(2), 2)));
on(add(Q(2), 4), 0, () => assessment(add(Q(2), 4), [6, 6, 5, 4, 4, 3], ["Standing order for rent; £5 a week savings; budget check every month", "Sleep diary; GP review if sleep drops below 5 hours; winter plan", "Drink diary; recovery group every Tuesday; call the recovery worker after a bad day", "Safety plan; block numbers; tell staff the same day", "Food bank shifts and the walking group every week"],
  [{ text: "Keep paying rent on time and save £5 a week", risk: M }, { text: "Keep sleep at 6 hours or more", risk: MH }, { text: "No more than 2 drinking days a month", risk: DA }, { text: "Volunteer every week", risk: ISO }, { text: "Get ready for work: CV and applications", risk: M }, { text: "Keep safe from the old crowd", risk: SG }]));
on(add(Q(2), 5), 6, () => newPlan(add(Q(2), 5), plansFor(27)));
on(add(Q(3), -3), 5, () => review(3, add(Q(3), -3), [5, 6, 6, 4, 3, 3], { list: fileNow().goals.map((x) => (/CV/.test(x.text) ? { text: x.text, status: "reached", proof: "Jordan CV and application confirmation in Proofs" } : { text: x.text, status: "carry" })),
  why: ["£150 saved and no arrears", "", "a hard week after a family call; three drinking days", "", "two food bank shifts a week", ""] },
["Up and down. The interview knocked me back a bit.", "The food bank lot, and the recovery worker.", "Not getting the job.", "Moving on, and the course."], [{ text: "Join the housing register and bid every week", risk: M }], "Moving on: the housing register, bidding and the jobcentre course.", ""));
on(add(Q(3), -2), 6, () => newPlan(add(Q(3), -2), plansFor(39)));
// The latest audit, with tasks for the worker: one done (waiting for sign-off), one still open.
on(add(TODAY, -10), 4, () => {
  const d = add(TODAY, -10), a = audit(d);
  const [first] = tasksFrom(a, d, WORKER, [["mostlyWelfare", "Make sure every week has a real support session, not only wellbeing checks"]]);
  if (first) act({ op: "done", by: WORKER, actionId: first.id, reason: "Checked: every week has a support session as well as the wellbeing checks. Wellbeing checks are extra, 3 a week." }, add(d, 4));
  const talk = notesNow().find((n) => n.title === "Christmas worries");
  act({ op: "add", by: MANAGER, source: "audit", owner: WORKER, severity: "Medium", message: `The session on ${talk.date} is talk only: no proof of the Christmas plan.`, text: "Save the Christmas plan to Proofs and link it to the session", noteId: talk.id, due: add(d, 3), ref: `audit:${d}:talk` }, d);
});
on(add(TODAY, -7), 0, () => assessment(add(TODAY, -7), [4, 5, 4, 4, 3, 3], ["Standing order for rent; savings; money plan for the course", "Winter plan; GP if sleep drops; call the recovery worker or staff on bad days", "Drink diary; Christmas plan with the recovery worker", "Safety plan gone through after the visitor at the door; tell staff the same day", "Food bank shifts twice a week"],
  [{ text: "Move into a flat of my own", risk: M }, { text: "Finish the warehouse skills course", risk: M }, { text: "Stay steady over Christmas and the winter", risk: MH }, { text: "Keep drinking to 2 days a month or less", risk: DA }, { text: "Keep safe from the old crowd", risk: SG }]));
events.sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order).forEach((e) => e.fn());
// The current plan: started after the 12-month forms, for the next 12 weeks.
newPlan(add(TODAY, -5), [["Christmas plan", DA, "Jordan follows the Christmas plan and helps at the food bank lunch.", "Christmas plan"], ["Course grant and boots", M, "Safety boots bought with the course grant.", "Receipt"], ["Course week 1", M, "Jordan starts the warehouse skills course.", "Course register"], ["Winter check", MH, "Winter plan used; sleep 6 hours or more.", "Sleep diary"], ["Bidding check", M, "Bids placed every week.", "Bidding history"], ["Safety plan", SG, "Safety plan gone through; no more visits from the old crowd.", "Safety plan review"], ["Course halfway", M, "Course attendance on track.", "Course register"], ["Drink diary", DA, "No more than 2 drinking days this month.", "Drink diary"], ["Money for moving", M, "Moving-on budget written.", "Budget"], ["Course end", M, "Course finished; forklift test booked.", "Certificate"], ["Furniture help", M, "Applied for help with furniture for a flat.", "Application"], ["Review ready", MH, "Ready for the Q5 review.", "Self-assessment"]]);

// A late entry on one note: a correction added underneath, never an edit.
const fix = notesNow().find((n) => n.title === "Budget check");
(s.lateEntries ??= []).push({ noteId: fix.id, date: add(fix.date, 1), createdAt: at(add(fix.date, 1), "09:15"), author: WORKER, reason: "Wrong day in the note", text: "The gas top-up was moved to Mondays, not Tuesdays as first said to Jordan. Jordan has the right day on the budget sheet." });
// A session started by mistake and cancelled.
(s.cancelled ??= []).push({ date: add(MOVE_IN, 200), startedAt: at(add(MOVE_IN, 200), "09:02"), worker: WORKER, by: WORKER, reason: "Started on the wrong resident's file by mistake.", at: at(add(MOVE_IN, 200), "09:04"), hadDraft: false });
// An open action on the To do list.
act({ op: "add", by: WORKER, text: "Ask the landlord for a date to fix the shower properly", due: add(TODAY, 2) }, add(TODAY, -3));

// One open record request from the council, with one item ticked.
store._recReqs ??= []; store._recEvents ??= [];
const n = Math.max(0, ...store._recReqs.map((q) => +q.id.slice(3) || 0)) + 1;
const q = raiseRequest({ from: "Birmingham City Council HB", requestDate: add(TODAY, -2), due: add(TODAY, 12), wants: ["notes", "risk", "proofs"], ref: "HB/2026/0457", note: "Fictional request: support notes, risk assessments and proofs for the last 12 months.", residentIds: [ID] },
  { by: ADMIN, canSee: () => true, today: TODAY, n, at: at(add(TODAY, -2), "09:40") });
store._recReqs.push(q);
store._recEvents.push(requestEvent({ op: "tick", id: ID, item: "risk", link: `#/residents/${ID}/plan` }, q, store._recEvents, { by: WORKER, role: "worker", at: at(add(TODAY, -1), "14:00") }));

// ---- checks, then save ----
const final = fileNow();
for (const k of final.risks.filter((k) => k.score >= 5)) if (!k.plan) throw new Error(`${k.name} is scored ${k.score} with no plan.`);
if (s.notes.some((n, i) => i && n.date < s.notes[i - 1].date)) throw new Error("Notes are out of date order.");
if (s.notes.some((n) => n.date > TODAY)) throw new Error("A note is dated in the future.");
added.push({ ...resident, roomName: undefined });
writeFileSync(join(DATA, "added-residents.json"), JSON.stringify(added, null, 2));
writeFileSync(join(DATA, "store.json"), JSON.stringify(store, null, 2));
if (db) writeFileSync(join(DATA, "properties.json"), JSON.stringify(db, null, 2));
const count = (f) => s.notes.filter(f).length;
console.log(`${NAME} added to ${DATA} (moved in ${MOVE_IN}, ${resident.room}).
  ${s.notes.length} notes: ${count((x) => x.rag)} sessions (${count((x) => x.rag === "GREEN")} GREEN, ${count((x) => x.rag === "AMBER")} AMBER), ${count((x) => x.supportType === "Welfare Check")} wellbeing checks, ${count((x) => x.title === "Missed visit")} missed visits, ${count((x) => !x.rag && x.supportType !== "Welfare Check" && x.title !== "Missed visit")} other entries.
  ${s.assessments.length} risk assessments and reviews, ${s.reviews.length} quarterly reviews, ${s.proofs.length} proofs, ${s.plans.length + 1} weekly plans.
  Audits: ${s.auditHistory.map((h) => `${h.date} ${h.rag} ${h.score}/20`).join(", ")}. Latest findings: ${s.audit.findings.map((f) => f.title).join("; ") || "none"}.
  Record request ${q.id} open, due ${q.due}.`);
