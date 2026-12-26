// Minimal API + static server. Fictional data only: see README.
import { createServer } from "node:http";
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { clash } from "./public/drafts.js";
import { cleanTaps, welfareAnswers, sameAsLast, sameLine } from "./public/welfare.js";
import { SHORT, nextLabel, cleanAttempt, attemptNote, missedInRow, tellsManager, WORRIES, isMissed, byTime } from "./public/attempt.js";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { AsyncLocalStorage } from "node:async_hooks";
import { openDb } from "./storedb.js";
import { createHash, createHmac, randomUUID, randomBytes } from "node:crypto";
import { ask as askAi, MOCK, DEMO, analyse, writeNote, plainNote, notSavedYet, onUsage, costSummary, concernSent, holdLower } from "./ai.js";
import { readLogs, readDocs, planImport, importedNote, aiBit, flat, SOURCE as RM_SOURCE } from "./roommatch.js";
import { checkFile, ragFor, finalScores, auditPrompt, scoreNote } from "./audit.js";
import { redactor } from "./redact.js";
import { analyseLog } from "./supportlog.js";
import { tick, dayAudit, trend, ukDay, ukTime } from "./daily.js";
import { pronounLine } from "./public/wording.js";
import { workerAudit, summary, listFor, canOpen } from "./workeraudit.js";
import { newResident } from "./residents.js";
import { checkForms } from "./assessment.js";
import { closePlan, planWeek } from "./public/stay.js";
import { checkEdit, resuggestWeeks, riskSuggestions, isCurrent } from "./public/riskedit.js";
import { swapWeeks, swapProblems, needsReview, MAX_CHECK_INS } from "./public/swap.js";
import { stopsFor, UNFINISHED } from "./public/journey.js";
import { forcedCheckIns, otherFocus, chosenLine, planAfterSession, thisWeekOf, focusKey, focusMoved } from "./public/focus.js";
import { wellLine, feltLine, bareQuote, ideaOf, ideaLabel, sizeOf, SIZES, readBackLine, readBackProblem } from "./public/voice.js";
import { crmFrom } from "./public/compile.js";
import { cleanFollowUps, cleanAgreed, cleanOthers, sideWords, followLine, addPart, agreedText, mattersHead, otherLine, OTHERS_HEAD, kindOf } from "./public/sidebyside.js";
import { cleanReferrals, refLine, refActions, cleanAbout, proofSays, cleanEvidence, evidLine } from "./public/taps.js";
import { checkTell } from "./public/tell.js";
import { FOLDERS, withEvents, folderName, visitNeeds, DOCX, staffOnly, staffFiles, STAFF_LABEL } from "./public/filemeta.js";
import { createChat, changeMembers, leaveChat, postMessage, editMessage, deleteMessage, shareFor, cannotSee, shapeMessage, summaryFor, memberOnly, pickable, isMember, planTasks, topFindings, LEADS, NO_ACCESS } from "./chat.js";
import { auditReason } from "./public/auditview.js";
import { useFormSets, formSets, checkSets, typeOf, savedType, formLabel, codesLine, setOf, builtIn, DEFAULT_SETS } from "./public/formtypes.js";
import { useSpecs, allSpecs, buildSpec, specsFor, specOf, fieldsOf, cleanData, formProblem, parseWording, formBlocks, answersOf, showValue, statusLine, NO_WORDING, NI, packSpecs, packFields, packValues } from "./public/provforms.js";
import { readBlank, readBack, lostClauses } from "./formwords.js";
import { actionOp, withPlans, actionState } from "./public/todo.js";
import { personalOp } from "./public/planner.js";
import { checkPhoto, isReally, currentPhoto, photoRequest } from "./public/photo.js";
import { deflateSync, crc32 } from "node:zlib";
import { aiRoutes, NO_RESIDENT } from "./airoutes.js";
import { sheetRoutes } from "./sheets.js";
import { growthOp, teamRow, teamPage, WINDOWS } from "./public/outcomes.js";
import { certChoices } from "./public/growthplus.js";
import { checkSort } from "./sort.js";
import { checkPack, detector, wordsIn, marks, setFor, SURE } from "./formpack.js";
import { readFile as readSheet, autoMatch, takeSuggestions, columnsForAi, examples, checkRows, FIELDS, KINDS, norm, toDate, textFrom } from "./sheetimport.js";
import { usedRecords, editPrep } from "./public/prepedit.js";
import { setHousing, cleanHousing, homeLine } from "./public/housing.js";
import { SEED as SUPPORT_SEED, editLinks } from "./public/supportlinks.js";
import { careProblem, SEED_CARDS, NO_GUIDANCE, CARD_MAX, DEMO_ON_CALL, demoGuidance, cleanCard, cleanGuidance, stateOf } from "./public/sessionlib.js";
import { SEED as SERVICE_SEED, cleanService, pickServices, topicOf, makeGuide, checkGuide, fallbackGuide, personFacts, clip, AREAS as SERVICE_AREAS, SESSION_TYPES, sessionType as visitType, TOPICS } from "./public/guide.js";
import { seedStaff, staffOp, assignOp, teamUnder, keyWorkerOf, namedWorker, findStaff, canHold, whyNone, disableOp } from "./public/staff.js";
import { TYPE_NAMES, typeInfo, SESSION_MODES, ENTRY_MODES, MISSED_MODES, DURATIONS, RMS_PROMPTS, modeOf, rmsDuration } from "./public/rmstypes.js";
import { routeProblem, seer, scopeOf, shapeFor, NOT_YOURS, actionProblem, logOpen, orgOf, canPickUp, ROUTE_ROLES } from "./access.js";
import { checkHandout } from "./handout.js";
import { makeMaterial, template, checkMaterial, KINDS as MAT_KINDS, pickKind } from "./public/material.js";
import { buildInput, deepenInput, checkDeepen, checkBuild, keepBuild, buildSteps, buildSheet, safeguardOf, cleanAsk } from "./public/custombuild.js";
import { addMaterial, addVersion, checkSheet, checkFill, keepSessionSheets, current as matNow, statusOf as matStatus, proofSafe } from "./public/materialstore.js";
import { prepSig, staleWhy, byHand, codePrep, usedPrep, afterLine, carried, nextOptions, sinceLast, sinceBlock, sinceQ } from "./public/nextprep.js"; // next visit's Get ready, made after signing
import { sheetFacts, pickActivity, personalise } from "./public/personal.js";
import { runOnce, nextRunning } from "./nextjob.js";
import { openItems, typedWords, keepTold, noteWordCount, goalsOf, wordsLine, translationLine, unquote } from "./public/timeline.js";
import { dueOf } from "./public/rmssteps.js";
import { login, newSession, sessionFor, sessionCookie, deviceCookie, rememberDevice, endSessions, whoOf, gate, setAccount, changePassword, hashPassword, accountOp, statusOf, tempPassword, passwordProblem, usernameProblem, callerOf, addressCheck, addressFail, MAX_FAILS, LOCK_MS } from "./auth.js";
import { secretKey, policyOf, required, POLICIES, startSetup, confirmSetup, useCode, clearTwoStep } from "./twostep.js";
import { checkElaborate, elabInput, shortAsks, stripAdded, worryLines } from "./public/aicore.js";
import { fewWords, daysBetween, sessions as noteList, offlineStamp, canWriteNote, nextStepProblem, repeatedSentence, mostlyRepeated, stayFacts, rmsProblems, rmsOnly, CONTACT_DAYS, checkSuggestions, nextPlanned, signProblem, agreedSteps, SESSION_RULES, wordCount, sessionDateProblem, nextSessionDate, nextVisitDate, bookedVisit, gapQuestions, minsSince, signReminders, checkModeOf, notSaid, notSaidLine } from "./public/timeline.js";
import { gatherProblems } from "./public/fixlist.js";
import { AREAS, flagged, unrated, answersText, checkDraft, cleanForms, signProblems, toAssessment, highRisks } from "./public/riskq.js";
import { checkUpload, prefill, checkRead, checkSave, fileForms, settleRead, MAX_FORMS } from "./intake.js";
import { migrate, occupancy, checkRoom, propertyFrom, archive, unarchive, roomOf, seedAgents } from "./properties.js";
import { raiseRequest, requestEvent, requestsFor, requestList, tenantState, batchEvent, batchState, batchFigures, fileGaps, BATCH_WORD, WANTS } from "./public/requests.js";
import { linesOf, matchLines } from "./councillist.js";
import { zipStream } from "./packzip.js";
import { checkPlan, checkPrefs, cardOp, forStaff, replyOp, promiseNews, waiting, demoCards } from "./tenant.js";
import { seriousIn } from "./public/advice.js";
import { cell } from "./public/exportlog.js";
import { wholeFile, wholeCsv, wholePdfBlocks, coveredTo } from "./public/wholefile.js";
import { makePdf, canPrint } from "./public/pdfwrite.js";
import { vendorFile, VENDOR_SHELL } from "./vendor.js";
import { checkAgree, sigBytes } from "./public/agree.js";
import { weekReport, mondayOf, lastWeek } from "./weekly.js";
import { planOp, planView, planLine, activePlan } from "./public/staffplan.js";
import { checkReview, saveReview, signOffReview, lateEntry, afterReview } from "./public/review.js";
import { folderOp, folderList } from "./folders.js";
import { tick as loneTick, board as loneBoard, visitsOf, addressOf, minsOk, logRows as loneRows, statusOf as alertStatus, DEFAULT_MINS } from "./lonework.js";
import { TRANSCRIPT_HEAD, aboutThem, carryAsks, focusStep, liveSteps } from "./public/live.js";
// The recap without any live transcript lines: those reach the AI only through Write my note (/api/tell).
const ownTell = (t) => String(t ?? "").split(TRANSCRIPT_HEAD)[0].trim();
import { rowOf, listOf as caseList, choicesOf, readyViews, viewOp, bulkRun, BULK } from "./caseload.js";
import { rollup, factsOf, tenantRow, flatOf, listOf, monthsOf, tenantSummary, checkSettings, requestFrom, replyFrom, requestState, DEFAULTS, NO_AGENT, REQUEST_KINDS, initialsOf } from "./governance.js";

const ROOT = fileURLToPath(new URL(".", import.meta.url));
// DATA_DIR keeps a test run's store and uploads apart from the real ones.
const DATA = process.env.DATA_DIR ? resolve(process.env.DATA_DIR) : join(ROOT, "data");
// Everything is kept in one SQLite file, DATA_DIR/pathway.db (storedb.js). On the first start it imports store.json, properties.json,
// added-residents.json and day-audits.jsonl in one go and keeps them beside it as *.migrated.
// shortcut: one server process owns the database and holds the working set in memory; for several servers, move to managed Postgres.
mkdirSync(DATA, { recursive: true });
// The fictional people in data/residents.json are demo only: a real install starts with no residents, properties or staff.
const demoPeople = JSON.parse(readFileSync(join(ROOT, "data/residents.json"), "utf8"));
const base = DEMO ? demoPeople : [];
const disk = openDb(DATA, base), added = disk.added;
// Never mix demo people into real records, or the other way round: one data folder is either demo or real, for good.
{
  const s = disk.store, accts = s._accounts ?? [], demoData = !!s._demo || accts.some((a) => a.demo);
  const realData = !!s._settings?.setupAt || (accts.length > 0 && !demoData);
  const stop = (why) => { console.error(`${why}\nPathway has not started. Nothing was changed.`); process.exit(1); };
  if (DEMO && realData) stop(`This data folder (${DATA}) holds real records, so Pathway will not start the demo here.\nStart without --demo, or give the demo its own folder with DATA_DIR.`);
  if (!DEMO && demoData) stop(`This data folder (${DATA}) holds the demo's made-up records, so Pathway will not start for real here.\nStart with --demo, or use a new, empty folder with DATA_DIR for real records.`);
}
const residents = [...base, ...added];
// The store keeps its old JSON shape. A save writes only the top-level keys this request used (or, outside a request, the server
// itself): each resident is one key, so a save touches a few rows, not the whole file. peek: the same data, read without counting as used.
const peek = disk.store, used = new AsyncLocalStorage(), loose = new Set();
const mark = (k) => { if (typeof k === "string") (used.getStore() ?? loose).add(k); };
const store = new Proxy(peek, { get: (t, k) => (mark(k), t[k]), set: (t, k, v) => (mark(k), (t[k] = v), true), deleteProperty: (t, k) => (mark(k), delete t[k]) });
let gov = null; // the RSL roll-up, cached until something is saved (see govNow)
let progCache = null; // the Progress team view rows, rebuilt after any save
let caseCache = null; // the Residents list rows (caseRows), rebuilt after any save
let reqIx = null; // record requests by tenant, their events by request, and the RSL's batch lists: rebuilt after any save
let crowdCache = null; // every file as the audits read it (people()), rebuilt after any save
let lastCrowd = null; // the one before: files that are exactly the same keep their place, so what was worked out from them is reused
// only: which used keys to write. Saved inside one transaction, so a crash never leaves half a save.
const flush = (only = () => true) => { const set = used.getStore() ?? loose, keys = [...set].filter(only); disk.write(peek, keys, residents); if (set === loose) keys.forEach((k) => loose.delete(k)); };
const writeStore = () => flush((k) => !disk.isResident(k)); // sign-ins and the access log: only those lists change, so the worked-out pages are kept
const save = () => { gov = caseCache = reqIx = progCache = crowdCache = null; flush(); };
// A safety net: every 10 minutes, anything changed without a save is written too (rows that did not change are skipped).
setInterval(() => { try { disk.write(peek, Object.keys(peek), residents); } catch (e) { console.error(e); } }, 600e3).unref();
// Daily audit runs (daily.js): one row each in the database, only ever added to.
const addRuns = () => disk.write(peek, ["dayAudits"], residents);
store.dayAudits = disk.runs;
// Staff layers and key-worker changes: the latest assignment wins, so every screen sees the current key worker.
store._staff ??= seedStaff(residents);
store._staffLog ??= [];
store._accounts ??= [];
// Tenants' sign-ins (My Week, tenant.js): a list of their own, so nothing that reads the staff's accounts can pick one up.
// { username, residentId, role: "tenant", hash... }. What they save is one key each, "_my/<resident id>", apart from their record.
store._tenantAccounts ??= [];
const everyAccount = () => [...store._accounts, ...store._tenantAccounts];
const tenantOn = () => store._settings?.tenantSignIn ?? DEMO; // a real install: off until an admin turns it on in Settings
const liveTenant = (id) => (tenantOn() && residents.find((r) => r.id === id && !isArchived(r))) || null;
const whoIs = (a) => whoOf(a, store._staff, liveTenant);
const offWhy = (a) => `This sign-in has been turned off. Ask ${a.residentId ? "your worker" : "an admin"} if you think this is wrong.`;
const myKey = (id) => `_my/${id}`;
const myOf = (me) => (store[myKey(me.residentId)] ??= { prefs: {}, goal: null, plan: null, cards: [] });
const cardsOf = (id) => peek[myKey(id)]?.cards ?? [];
// A username is one person's, staff or tenant.
const notATenants = (username) => { if (store._tenantAccounts.some((a) => a.username === username)) bad(`The username ${username} is taken.`); };
const sessions = new Map();
// Two-step sign-in (twostep.js). A right password with two-step on (or needed) gives a short-lived ticket, not a session:
// the session is made only once the code is right. Kept in memory like sessions.
const TWO_KEY = secretKey(DATA), tickets = new Map(), TICKET_MS = 10 * 6e4;
if (!process.env.PATHWAY_KEY && !DEMO) console.warn("PATHWAY_KEY is not set, so two-step sign-in keys are locked with a key kept in the data folder. Set PATHWAY_KEY (docs/hosting.md).");
const twoStepPolicy = () => policyOf(store._settings);
const needsTwoStep = (a) => !!a.totp || a.twoStepRedo === true || (!a.residentId && required(whoIs(a)?.role, twoStepPolicy())); // "everyone" means staff: a tenant may have no app for the codes
// Form codes per provider: the latest saved set wins (see public/formtypes.js). Admins change them in Settings.
store._formSets ??= [];
useFormSets(store._formSets.at(-1));
const allCodes = () => `${Object.keys(formSets().sets).map(codesLine).join(" | ")}. Two providers can use the same code for different forms: go by the form's title and what it says.`;
// Demo only: one account per role, with fresh random passwords printed to this console on every start (never in the UI or the repo).
if (DEMO) {
  store._demo = true; // marks this data folder as demo for good (see the check above)
  const DEMO_USERS = [["worker", "Jo Bloggs", "jo.bloggs"], ["manager", "Sam Patel", "sam.patel"], ["admin", "Alex Reid", "alex.reid"], ["auditor", "Priya Shah", "priya.shah"], ["agent", "Lee Turner", "lee.turner"], ["rsl", "Rhona Price", "rhona.price"]];
  const lines = [];
  for (const [role, name, username] of DEMO_USERS) {
    if (!store._staff.some((s) => s.name === name)) store._staff.push({ name, role, manager: role === "worker" ? "Sam Patel" : "" });
    const st = store._staff.find((s) => s.name === name);
    if (role === "worker") st.manager ||= "Sam Patel"; // a demo team, so the manager sees someone
    if (role === "agent") st.org ||= "Northgate Support Partners"; // the agent runs the first demo properties
    if (role === "rsl") st.org ||= "Dawson"; // the RSL sees only its own tenants' record requests
    const a = store._accounts.find((x) => x.name === name);
    if (a && !a.demo) { lines.push(`  ${role.padEnd(8)} ${a.username.padEnd(12)} (own password set)`); continue; }
    const password = randomBytes(9).toString("base64url");
    const row = { username, name, hash: hashPassword(password), mustChange: false, fails: 0, lockedUntil: 0, demo: true };
    if (a) Object.assign(a, row); else store._accounts.push(row);
    lines.push(`  ${role.padEnd(8)} ${username.padEnd(12)} ${password}`);
  }
  for (const [id, username] of [["robin", "robin"], ["alex", "alex"]]) { // two made-up tenants, for My Week
    const a = store._tenantAccounts.find((x) => x.residentId === id);
    if (a && !a.demo) { lines.push(`  ${"tenant".padEnd(8)} ${a.username.padEnd(12)} (own password set)`); continue; }
    const password = randomBytes(9).toString("base64url"), row = { username, residentId: id, role: "tenant", hash: hashPassword(password), mustChange: false, fails: 0, lockedUntil: 0, demo: true };
    if (a) Object.assign(a, row); else store._tenantAccounts.push(row);
    lines.push(`  ${"tenant".padEnd(8)} ${username.padEnd(12)} ${password}`);
  }
  store[myKey("robin")] ??= { prefs: {}, goal: null, plan: null, cards: demoCards(new Date().toISOString().slice(0, 10)) };
  console.log(`Demo sign-ins (new passwords each start):\n${lines.join("\n")}`);
}
// One source for the key worker (keyWorkerOf): set at start, on assignment, when staff change and for each new resident.
// named: the name first on their record, kept so a name that comes back on the staff list works again. workerWas: the name
// they point at when it isn't someone who can hold a caseload, so the "No key worker" list can say who it was.
const setWorker = (r) => {
  r.named ??= r.worker ?? "";
  const h = peek[r.id]?.keyWorkers;
  r.worker = keyWorkerOf({ worker: r.named }, h, store._staff);
  r.workerWas = r.worker ? "" : namedWorker({ worker: r.named }, h);
  r.workerWhy = whyNone(r.workerWas, store._staff);
};
const setWorkers = () => residents.forEach(setWorker);
setWorkers();
// App settings, set by an admin. contactDays: how often each tenant should be contacted (default weekly).
// shortcut: one value for everyone; a per-provider value would be picked here from the resident's property.
store._settings ??= { contactDays: CONTACT_DAYS };
store._settingsLog ??= [];
// First start (not demo) with no admin: a one-time setup code is printed here, and the sign-in page offers "Set up Pathway"
// (POST /api/setup). Once the first admin is made the code is gone and setup stays closed, even after a restart.
const hasAdmin = () => store._accounts.some((a) => store._staff.some((s) => s.name === a.name && s.role === "admin"));
let setupCode = !DEMO && !store._settings.setupAt && !hasAdmin() ? tempPassword() : "";
const setupTries = { fails: 0, lockedUntil: 0 }; // like sign-in: 5 wrong codes lock setup for 15 minutes
if (setupCode) console.log(`Pathway has no admin yet. Open Pathway in a browser and choose "Set up Pathway".\nOne-time setup code: ${setupCode}`);
// AI costs (Settings, admins): one row per real AI call (mode, model, tokens, pence), the last 5,000 only. No tenant data.
store._aiCosts ??= [];
onUsage((row) => { store._aiCosts.push(row); store._aiCosts.splice(0, store._aiCosts.length - 5000); save(); });
// Settings → Services: the organisation's services directory. Starts with a few national services, each marked "Check before use".
// shortcut: one directory for the whole organisation, like _settings; a per-provider list would be keyed here.
store._services ??= SERVICE_SEED.map((x) => ({ ...x }));
// Settings → Get support links: the tenants' public page (public/support.html).
store._supportLinks ??= SUPPORT_SEED.map((x) => ({ ...x }));
// Settings → Session activities, and Safeguarding guidance and contacts (public/sessionlib.js). A real install starts with no guidance and no card approved.
store._sessionCards ??= [];
for (const x of SEED_CARDS) if (!store._sessionCards.some((c) => c.id === x.id)) store._sessionCards.push({ ...x }); // a card new in this version joins the list, not approved (cards are never deleted, only turned off)
if (DEMO && !store._guidance) { store._guidance = demoGuidance(new Date(Date.now() + 180 * 864e5).toISOString().slice(0, 10)); store._settings.onCall ||= DEMO_ON_CALL; }
store._guidance ??= { ...NO_GUIDANCE };
// How many tenants one key worker should have. Over it shows as overloaded on the Staff pages.
const CASELOAD_TARGET = 20, caseloadTarget = () => store._settings.caseloadTarget ?? CASELOAD_TARGET, targetFor = (s) => s?.caseload ?? caseloadTarget();
// signWithinMins (Settings): new sessions get it, and each file carries it so Get ready can say it with no signal.
const SIGN_DEFAULT = SESSION_RULES.signWithinMins;
const setContact = () => { SESSION_RULES.signWithinMins = store._settings.signWithinMins ?? SIGN_DEFAULT; residents.forEach((r) => { r.contactDays = store._settings.contactDays; r.signWithinMins = SESSION_RULES.signWithinMins; r.checkMode = checkMode(); r.housing = housing(); }); setHousing(housing()); };
// What tenants pay for their home and what it covers (public/housing.js): carried on each file, so it is right with no signal.
const housing = () => cleanHousing(store._settings.housing);
// How notes are checked before signing (Settings, admin): "facts" (the default) or "words" (word minimums; timeline.js CHECK_MODES).
const checkMode = () => checkModeOf(store._settings.checkMode);
setContact();
// One reminder to the worker when a session isn't signed by its target: a to-do (shown on Today), ticked off when the note is signed.
const remindSign = () => {
  const open = residents.map((r) => ({ id: r.id, name: r.name, session: peek[r.id]?.session })).filter((x) => x.session);
  for (const x of signReminders(open)) {
    const t = personalOp(((store._todos ??= {})[x.worker] ??= []), { op: "add", text: x.text, due: todayIso() });
    store[x.id].session.signReminded = { at: new Date().toISOString(), todoId: t.id };
  }
  return open.length;
};
// Lone working (lonework.js): one append-only list. The minute check gives an overdue worker their "Are you OK?" prompt, then,
// 15 minutes on with no answer, a red alert for their manager. It runs on every lone-working request too, so a page never waits a minute.
store._loneLog ??= [];
const LONE_MINS = (DEMO && Number(process.env.LONE_DEMO_MINS)) || DEFAULT_MINS; // demo only: a short visit, to try the "Are you OK?" prompt
const loneCheck = () => { const add = loneTick(store._loneLog); if (add.length) { store._loneLog.push(...add); writeStore(); } };
setInterval(() => { try { loneCheck(); } catch (e) { console.error(e); } }, 60e3).unref();
const loneAdd = (e) => { store._loneLog.push({ at: new Date().toISOString(), ...e }); writeStore(); return e; };
const myVisit = (me, id) => { const v = visitsOf(store._loneLog).get(String(id ?? "")); if (!v || v.worker !== me.name) bad("That visit is not one of yours."); return v; };
const canSeeWorker = (me) => (w) => me.see({ worker: w });
setInterval(() => { try { const before = JSON.stringify(store._todos ?? {}); remindSign(); if (JSON.stringify(store._todos ?? {}) !== before) save(); } catch {} }, 60e3).unref();
// Nothing imported from RoomMatch goes to the AI until an admin records that the DPIA is signed off (Settings). Every AI call passes here.
const NO_AI_IMPORT = "The AI is off for records imported from RoomMatch until the DPIA is signed off.";
const ask = (mode, text, files = []) => {
  if (!store._settings.dpiaSignedOff) {
    const t = flat(text), bits = residents.flatMap((r) => (store[r.id]?.notes ?? []).filter((n) => n.source === RM_SOURCE).map((n) => aiBit(n.text)).filter(Boolean));
    if (bits.some((b) => t.includes(b))) return Promise.reject(Object.assign(new Error(NO_AI_IMPORT), { status: 409 }));
  }
  return askAi(mode, text, files);
};
const offList = (r) => !!r.workerWas;
const rmsNote = (r, id) => allNotes(r).find((n) => n.id === id && n.source === RM_SOURCE) ?? bad("That RoomMatch note is not on file.");
// The properties where this worker has tenants: they can cover a tenant there who has no key worker.
const myProps = (me) => current().filter((r) => r.worker === me.name).map((r) => r.propertyId);
// Stable fields for the daily audit: when the session started, when the note was signed and by whom (server time).
// The resident's signature on the note: a small PNG drawn on screen, or why they did not sign. Needed for in-person sessions.
const tenantSigOf = (t, how) => {
  const image = typeof t?.image === "string" && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(t.image) && t.image.length < 300e3 ? t.image : "";
  const reason = String(t?.reason ?? "").trim().slice(0, 200), name = String(t?.name ?? "").trim().slice(0, 80);
  if (!image && !reason && modeOf(how) === "In Person") bad("Ask the resident to sign, or say why they did not.");
  return image ? { image, name, at: new Date().toISOString() } : reason ? { reason, at: new Date().toISOString() } : null;
};
const signed = (by, sess) => ({ startedAt: sess?.startedAt ?? new Date().toISOString(), signedAt: new Date().toISOString(), signedBy: String(by ?? "") });
// workerTyped: words in "What you did" minus the words Elaborate added (the worker may type more after accepting a rewrite).
const wordCounts = (i, note) => ({ workerTyped: Math.max(0, wordCount(i.summary) - Math.max(0, Number(i.aiAddedWords) || 0)), afterElaborate: wordCount(i.summary), fullDetails: noteWordCount(note.rmsDetails),
  minDid: SESSION_RULES.minWordsDid, minDetails: SESSION_RULES.minWordsDetails });
const state = (id) => (store[id] ??= { roadmap: null, prep: null, draft: null, notes: [] });
// Properties live apart from residents (kept out of git). Residents link to one by id; the first start migrates their property names.
const db = disk.props; // { properties, links }: each resident's property is kept on their row
const saveProps = () => { gov = caseCache = null; disk.write(peek, [], residents, db); };
const propOf = (r) => db.properties.find((p) => p.id === r.propertyId);
const relink = (r) => { r.propertyId = db.links[r.id]; r.roomName = roomOf(r); const p = propOf(r); if (p) Object.assign(r, { property: p.name, room: `${r.roomName}, ${p.name}`, formSet: p.formSet ?? "", provider: p.provider ?? "" }); };
if (migrate(db, residents) | (DEMO && seedAgents(db.properties))) saveProps();
residents.forEach(relink);
const isArchived = (r) => !!peek[r.id]?.archived;
// A provider's own forms (public/provforms.js). The auditor reads them and never signs or fills one in.
const PROV_WRITERS = ["worker", "manager", "admin"];
const wordsOf = (set, code) => (store._formWords ?? []).findLast((w) => w.set === set && w.code === code) ?? null;
const packNow = () => { if (!store._formPack) return null; const { templates, maps, blanks, ...rest } = store._formPack; return rest; };
// The provider's own blank PDFs, kept for each pack in DATA_DIR. A form for ending a licence is for managers and admins, like the form itself.
const blankFile = (no, id) => join(DATA, "formpack", String(no), `${id}.pdf`);
const codeOf = (set, t) => builtIn(set, t.code)?.code ?? t.code;
const blankOf = (set, code, me) => { const t = store._formPack?.templates.find((x) => setFor(x.provider) === set && codeOf(set, x) === code); return t && store._formPack.blanks?.[t.id] && (!/terminat|\bnotice of\b/i.test(t.title) || me.role !== "worker") ? t : null; };
// Where the answers go on the real page: only when its positions were checked, and nobody has added newer wording than the pack's.
const realPage = (set, code, me) => { const t = blankOf(set, code, me), map = t && store._formPack.maps?.[t.id]; return map && wordsOf(set, code)?.pack ? { no: store._formPack.no, map } : null; };
const provKey = (r, set, code, me) => `${r.id}|${set}|${code}|${me.name}`;
// When anyone last worked on it: the list says "Started" to the whole team, the draft itself stays with its worker.
const startedAt = (r, set, code) => Object.entries(store._provDrafts ?? {}).filter(([k]) => k.startsWith(provKey(r, set, code, { name: "" }))).map(([, d]) => d.at).sort().at(-1);
const provDraft = (r, set, code, me) => store._provDrafts?.[provKey(r, set, code, me)] ?? null;
// What the record already knows. Anything it does not know is left out, so its box stays blank.
const provFill = (r) => {
  const p = propOf(r), lines = (p?.address?.lines ?? []).filter(Boolean), street = lines.length ? lines : [p?.name].filter(Boolean), home = [...street, p?.address?.postcode].filter(Boolean).join(", ");
  return Object.fromEntries(Object.entries({ name: r.name, dob: r.dob, moveIn: r.moveIn, building: home, address: [r.roomName, home].filter(Boolean).join(", "), postcode: p?.address?.postcode, agent: p?.managingAgent, room: r.roomName, street: lines.join(", ") || p?.name, roomStreet: [r.roomName, ...street].filter(Boolean).join(", ") }).filter(([, v]) => v));
};
// …for one form: some ask for the room or postcode in a box of its own (from).
const fillFor = (spec, fill) => Object.fromEntries(fieldsOf(spec).map((x) => [x.key, fill[x.from ?? x.key]]).filter(([, v]) => v));
// Ending someone's licence is for managers and admins (the auditor can read it).
const mayOpen = (spec, me) => !spec.managers || ["manager", "admin", "auditor"].includes(me.role);
const provSpec = (r, code, me) => { const spec = specOf(r.formSet, code) ?? bad("This form is not one of this resident's provider's forms."); if (!mayOpen(spec, me)) throw Object.assign(new Error("Only a manager or an admin can use this form."), { status: 403 }); return spec; };
const providerName = (set) => formSets().sets[set]?.name ?? "";
// Missed visits already on record. One moved to another day was not missed, so no letter is made from it.
const missedVisits = (r) => byTime(allNotes(r)).filter((n) => isMissed(n) && n.attempt?.kind !== "moved").reverse().map((n) => ({ id: n.id, date: n.date, why: n.attempt?.kind === "declined" ? "They declined" : "No answer or did not come" }));
// Width and height from a JPEG's own header.
const jpegSize = (buf) => { for (let i = 2; i + 9 < buf.length && buf[i] === 0xff; i += 2 + buf.readUInt16BE(i + 2)) if (buf[i + 1] >= 0xc0 && buf[i + 1] <= 0xc2) return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) }; return null; };
const current = () => residents.filter((r) => !isArchived(r));
// The stay of someone who moved out ends on their move-out date: audits and the evidence pack stop there.
const endDay = (r) => store[r.id]?.archived?.date ?? todayIso();
// Archived files are read-only. These routes only read, or are the audit, which still works for them.
const OPEN_WHEN_ARCHIVED = new Set(["/api/unarchive", "/api/audit", "/api/ask", "/api/supportlog", "/api/requests/update", "/api/provform/open"]); // councils ask for past tenants' records too
// Demo residents can arrive with plan history in residents.json; it seeds their state once.
for (const r of residents) if ((r.roadmap || r.plans) && !store[r.id]) Object.assign(state(r.id), { roadmap: r.roadmap ?? null, plans: r.plans ?? [] });
// Adds a resident into a free room of a property. The room cap is checked on the server, whichever way the resident is added.
// The key worker must be someone on the staff list who can hold a caseload. noneOk: imports, where an unknown name becomes "No key worker".
// Added one at a time (the imports check for themselves): the same name is asked about once, so nobody ends up with two files.
const askSameName = (b) => {
  const key = (x) => String(x ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim(), was = !b.sameName && key(b.name) && residents.find((r) => key(r.name) === key(b.name));
  if (was) throw Object.assign(new Error(`There is already a ${was.name} on file (${isArchived(was) ? "moved out" : was.room}). If this is a different person, save again.`), { status: 409 });
};
const createResident = (b, noneOk = false) => {
  const p = db.properties.find((x) => x.id === b.propertyId);
  if (!p) bad("Pick a property.");
  const w = String(b.worker ?? "").trim(), kw = findStaff(store._staff, w, store._accounts);
  if (w && !canHold(kw)) bad(kw ? `${kw.name} can't be a key worker. Pick a support worker or manager from the list.` : `"${w}" isn't on the staff list. Pick a key worker from the list.`);
  if (!w && !noneOk) bad("Pick a key worker from the list.");
  b = { ...b, worker: kw?.name ?? "" };
  checkRoom(p, String(b.room ?? ""), current());
  const r = newResident({ ...b, property: p.name, formSet: p.formSet }, residents.map((x) => x.id));
  db.links[r.id] = p.id;
  saveProps();
  relink(r);
  r.contactDays = store._settings.contactDays;
  r.checkMode = checkMode(); r.housing = housing();
  residents.push(r);
  added.push(r);
  disk.addResident(r);
  setWorker(r);
  return r;
};
// The worker's signed guided forms, checked again here: only the fixed areas, a 1-10 score each, a plan for every 5+, quotes word for word.
const signedGuided = (b, me) => {
  const forms = cleanForms(b.forms, b.answers), problems = signProblems(forms);
  if (problems.length) bad(problems[0]);
  if (unrated(b.answers).length) bad("Every area needs a rating from 1 to 10 before signing.");
  return { ...toAssessment(forms, { date: todayIso(), by: me.name }), guided: { by: me.name, signedOn: todayIso(), forms, answers: b.answers } };
};
// shortcut: forms waiting between "read" and "save" are held in memory for an hour; a restart loses them and the worker uploads again.
const intakes = new Map();
// Starting a new plan keeps the old one as a closed chapter, never overwritten.
const archivePlan = (r) => {
  const s = state(r.id);
  if (!s.roadmap) return;
  (s.plans ??= []).push(closePlan({ ...r, notes: allNotes(r), proofs: allProofs(r) }, s.roadmap, todayIso()));
  s.roadmap = null;
  prepOutdated(r);
};

const bad = (message) => { throw Object.assign(new Error(message), { status: 400 }); };
const todayIso = () => new Date().toISOString().slice(0, 10);
const sessionHelp = () => {
  const today = todayIso(), { outOfHoursName = "", ...g } = store._guidance;
  return { today, guidance: { ...g, outOfHours: { name: outOfHoursName, phone: store._settings.onCall ?? "" }, state: stateOf(g, today) }, cards: store._sessionCards.map((c) => ({ ...c, state: stateOf(c, today) })) };
};
const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d ?? "");
const PAPER_REASON = "Paper sheet: no signal";
// A log or missed visit written up more than 48 hours later says so in its own words: today's date, the author and the reason.
const writtenLate = (date, by, why) => (daysBetween(date, todayIso()) > 2 ? `LATE ENTRY – written ${todayIso()} by ${by}. Reason it is late: ${String(why ?? "").trim().slice(0, 200) || "not given"}` : "");
// Jobs where the AI writes or reads something: each one goes on the AI activity log, next to the assistant's own entries (airoutes.js).
const AI_JOBS = { "/api/prepare": "Get ready for a visit", "/api/write": "Session note from the worker's answers", "/api/draft/extra": "Session note written again", "/api/tell": "Sorted what the worker said into boxes", "/api/elaborate": "Elaborate on the worker's words", "/api/guide": "Session guide", "/api/suggest-steps": "Ideas for next steps", "/api/build-focus": "Session on a topic the worker wrote", "/api/build-focus/deepen": "Make a topic deeper",
  "/api/handout": "Sheet for the resident", "/api/plan": "Weekly plan", "/api/audit": "Whole-file audit", "/api/welfare/draft": "Welfare check write-up", "/api/weekly/summary": "Weekly report summary", "/api/guided/questions": "Risk assessment questions", "/api/guided/draft": "Risk assessment draft", "/api/intake/read": "Read a form for a new resident", "/api/rms-steps/suggest": "Ideas for RMS steps" };
const LATE = "It is more than 48 hours since this session started, so the normal note can no longer be written. Write a LATE ENTRY with the reason instead.";
// The session is stamped by the server when it starts; the note must follow within 48 hours.
// Autosaved typing of an open session (POST /api/typing). Not a note: it never goes into notes, audits, exports or counts.
// The newest by the time it was typed wins (a late, older save from another tab never hides a newer one).
const latestTyping = (s) => (s.session && s.typing?.length ? s.typing.reduce((a, b) => (b.at >= a.at ? b : a)) : null);
const DRAFT_KEEP = 5; // versions kept per session
const openSession = (s) => {
  if (!s.session) bad("Start the session first.");
  if (!canWriteNote(s.session.startedAt)) bad(LATE);
  return s.session;
};
// Welfare Check: how they presented and the safeguarding check. The mode and length are for RMS.
const WELFARE_MODES = ["By Phone", "In Person", "Text Message", "Video"];
const welfareInput = (b) => {
  const how = String(b.how || ""), news = b.news === true || b.news === "yes", line = String(b.newsLine || "").trim().slice(0, 200), next = String(b.next || "");
  const mode = WELFARE_MODES.includes(b.mode) ? b.mode : "By Phone", mins = b.mins ? Number(b.mins) : 0, sgNote = String(b.safeguardingNote || "").trim().slice(0, 300);
  if (!["Doing well", "OK", "Struggling", "Not well"].includes(how)) bad("Choose how the resident presented.");
  if (!["none", "concern"].includes(b.safeguarding)) bad("Answer the safeguarding check: any concerns today?");
  if (b.safeguarding === "concern" && !sgNote) bad("Say in one line what the safeguarding concern is.");
  if (mins && !DURATIONS.includes(mins)) bad("Pick the length in 5-minute steps.");
  if (news && !line) bad("Add one line on what is new.");
  if (!isDate(next) || next < todayIso()) bad("Give the date of the next session (today or later).");
  return { how, news, newsLine: news ? line : "", next, mode, mins, safeguarding: b.safeguarding, safeguardingNote: b.safeguarding === "concern" ? sgNote : "", ...cleanTaps(b) };
};

// "No concerns" beside words that sound like one: the worker says why it isn't a concern, or changes the answer. Never both in one signed note.
const welfareWorries = (w, line = "") => (w.safeguarding === "none" ? worryLines([...Object.values(w).flat().filter((x) => typeof x === "string"), String(line ?? "")]) : []);

// Confirmed form uploads replace the risks and goals on file. The first set is kept as the starting point (state.baseline).
const applyForms = (r) => {
  const a = state(r.id).assessments?.at(-1);
  if (!a) return;
  r.risks = a.risks.filter(isCurrent); // "No longer current" risks stay in the version, off the live list
  r.goals = a.goals;
  r.documents = { ...r.documents,
    risk: `${formLabel("risk", r.formSet)} (${a.edit ? "updated" : "uploaded"} ${a.date}), scored 1-10. ${r.risks.map((k) => `${k.name}: ${k.score}${k.original ? ` (on the form: ${k.original})` : ""}${k.planText ? ` (plan: ${k.planText})` : " (no plan)"}`).join(". ")}.`,
    plan: `${formLabel("plan", r.formSet)} goals: ${a.goals.map((g, i) => `${i + 1}) ${g.text}`).join(" ")}`, ...(a.needs && { needs: a.needs }) };
};
residents.forEach(applyForms);

// Notes are append-only, so a note's position is a stable id. Late entries are attached, never merged into the original.
const allNotes = (r) => {
  const s = state(r.id);
  return [...r.notes.map((n, i) => ({ id: `${r.id}-s${i}`, ...n })), ...s.notes.map((n, i) => ({ id: `${r.id}-a${i}`, ...n }))]
    .map((n) => ({ ...n, lateEntries: (s.lateEntries ?? []).filter((l) => l.noteId === n.id), ...rmsConfirmed(s, n) }));
};
// An imported RMS note's next steps, confirmed by a worker or manager: kept beside the note (s.rmsSteps, newest wins), never written into it.
const rmsConfirmed = (s, n) => { const c = n.source === RM_SOURCE && (s.rmsSteps ?? []).findLast((x) => x.noteId === n.id); return c ? { nextSteps: c.steps, stepsConfirmed: { by: c.by, at: c.at } } : {}; };
const PROOF_DIR = (id) => join(DATA, "uploads", id, "proofs");
// What a page may load and run: Pathway's own files, its fonts and the voice model. A script slipped into someone's note cannot run or send anything out.
// The pages' own inline scripts are allowed by their hash (browsers read line ends as \n).
const VOICE_HOSTS = [...new Set(["https://huggingface.co", "https://*.huggingface.co", "https://*.hf.co", ...(URL.canParse(process.env.VOICE_MODEL_HOST ?? "") ? [new URL(process.env.VOICE_MODEL_HOST).origin] : [])])].join(" ");
const pageRules = (html) => [`default-src 'self'`, `script-src 'self' 'wasm-unsafe-eval' blob: ${[...html.replace(/\r\n/g, "\n").matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash("sha256").update(m[1]).digest("base64")}'`).join(" ")}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com", "font-src 'self' data: https://fonts.gstatic.com", "img-src 'self' data: blob:", "media-src 'self' blob:", `connect-src 'self' blob: https://fonts.googleapis.com https://fonts.gstatic.com ${VOICE_HOSTS}`,
  "worker-src 'self' blob:", "frame-src 'self' blob:", "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'self'"].join("; ");
const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");
// Whether an uploaded proof still matches the fingerprint taken at upload, so any change to the file after upload shows.
// The file is hashed again when its size or time changes, and at least once an hour. Hashing every file on every list
// was the slow part of the list pages (10 proofs a tenant x 1,000 tenants: 10,000 files read on each request).
const PROOF_OK = new Map(), RECHECK_MS = 36e5;
const proofOk = (id, p) => {
  const f = join(PROOF_DIR(id), p.file);
  let st;
  try { st = statSync(f); } catch { PROOF_OK.delete(f); return false; } // missing
  const k = `${p.sha256}|${st.size}|${st.mtimeMs}`, c = PROOF_OK.get(f), now = Date.now();
  if (c?.k === k && now - c.at < RECHECK_MS) return c.ok;
  const ok = sha256(readFileSync(f)) === p.sha256;
  PROOF_OK.set(f, { k, ok, at: now });
  return ok;
};
// Each file has a key; its folder and linked note come from the move/link events (see filemeta.js).
const allProofs = (r) => [...r.proofs.map((p) => ({ ...p, key: `listed:${p.name}` })), ...(state(r.id).proofs ?? []).map((p) => ({ ...p, key: p.file, verified: proofOk(r.id, p) }))]
  .map((p) => withEvents({ ...p, ...(staffOnly(p, r.formSet) && { staff: true }) }, state(r.id).fileEvents));
// Record requests on one tenant, newest first (public/requests.js).
const reqIndex = () => {
  if (reqIx) return reqIx;
  const byTenant = new Map(), events = new Map();
  for (const q of store._recReqs ?? []) for (const id of q.residentIds) { const l = byTenant.get(id); l ? l.push(q) : byTenant.set(id, [q]); }
  for (const e of store._recEvents ?? []) { const l = events.get(e.req); l ? l.push(e) : events.set(e.req, [e]); }
  return (reqIx = { byTenant, events, rsl: new Map() });
};
const evOf = (q) => reqIndex().events.get(q.id) ?? [];
const reqsOf = (id) => { const qs = reqIndex().byTenant.get(id) ?? []; return requestsFor(id, qs, qs.flatMap(evOf), todayIso()); };
// What was sent, or the receipt: kept with the request, never overwritten, fingerprinted like proofs.
const REQ_DIR = (reqId) => join(DATA, "request-files", reqId);
const requestFile = (q, r, f) => {
  const name = String(f.name || "file").replace(/[^\w. -]+/g, "_").slice(-80);
  if (!["application/pdf", "image/png", "image/jpeg", "image/webp"].includes(f.type)) bad(`${name}: upload a PDF, or a PNG, JPEG or WebP image.`);
  if (typeof f.data !== "string" || f.data.length * 0.75 > 10e6) bad(`${name} is over 10 MB.`);
  const at = new Date().toISOString(), bytes = Buffer.from(f.data, "base64"), file = `${r.id}-${at.replace(/[:.]/g, "-")}-${name}`;
  mkdirSync(REQ_DIR(q.id), { recursive: true });
  writeFileSync(join(REQ_DIR(q.id), file), bytes, { flag: "wx" });
  return { name, file, type: f.type, sha256: sha256(bytes) };
};
// Signed forms uploaded to be read (any provider). Same file name on the same day is listed once.
const formFiles = (r) => {
  const s = state(r.id), list = [...(s.assessments ?? []).flatMap((a) => a.files.map((f) => ({ ...f, date: a.date, status: "Read and confirmed" }))),
    ...(s.pendingForms?.files ?? []).map((f) => ({ ...f, date: s.pendingForms.date, status: "Read, waiting to be checked" }))];
  return [...new Map(list.map((f) => [f.name, f])).values()].map((f) => withEvents({ key: `form:${f.name}`, name: f.name, file: f.name, folder: savedType(f.kind) ?? "proof", code: f.code ?? "", date: f.date, status: f.status, known: f.known, extra: f.extra, covers: f.covers, staff: staffOnly(f, r.formSet) || undefined,
    type: /\.pdf$/i.test(f.name) ? "application/pdf" : /\.png$/i.test(f.name) ? "image/png" : "image/jpeg" }, s.fileEvents));
};
// Profile photos: kept apart from Proofs, never overwritten (wx). The photo log is append-only (see public/photo.js).
const PHOTO_DIR = (id) => join(DATA, "uploads", id, "photo"), STAFF_DIR = join(DATA, "uploads/staff");
const photoOut = (log) => { const p = currentPhoto(log); return p ? { file: p.file, at: p.at, by: p.by, consentBy: p.consentBy, consentAt: p.consentAt } : null; };
const savePhoto = (dir, b, by) => {
  const bytes = Buffer.from(String(b.data ?? ""), "base64"), ext = checkPhoto(b.type, bytes), at = new Date().toISOString(), file = `${at.replace(/[:.]/g, "-")}.${ext}`;
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, file), bytes, { flag: "wx" });
  return { op: "upload", file, type: b.type, at, by, sha256: sha256(bytes) };
};
const photoOp = (log, b, who, dir, needConsent) => {
  if (who.role === "rsl") bad("The RSL role cannot change photos.");
  if (b.op === "upload") {
    if (needConsent && b.consent !== true) bad("Tick that the resident agreed to their photo being used in this app.");
    const e = savePhoto(dir, b, who.name);
    log.push(needConsent ? { ...e, consentBy: who.name, consentAt: e.at } : e);
  } else if (b.op === "remove" || b.op === "withdraw") {
    if (!currentPhoto(log)) bad("There is no photo to remove.");
    log.push({ op: b.op, at: new Date().toISOString(), by: who.name });
  } else bad("Unknown photo action.");
  save();
  return photoOut(log);
};
// Demo only: a plain generated placeholder (flat colour and a circle), never a real face.
const placeholderPng = (rgb, size = 256) => {
  const row = (y) => [0, ...Array.from({ length: size }, (_, x) => ((x - 128) ** 2 + (y - 110) ** 2 < 56 ** 2 || ((x - 128) ** 2 / 2 + (y - 260) ** 2 < 110 ** 2) ? [255, 255, 255] : rgb)).flat()];
  const chunk = (t, d) => { const len = Buffer.alloc(4), c = Buffer.alloc(4), body = Buffer.concat([Buffer.from(t), d]); len.writeUInt32BE(d.length); c.writeUInt32BE(crc32(body)); return Buffer.concat([len, body, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(Buffer.from(Array.from({ length: size }, (_, y) => row(y)).flat()))), chunk("IEND", Buffer.alloc(0))]);
};
if (DEMO && residents[0] && !state(residents[0].id).photoLog) {
  state(residents[0].id).photoLog = [{ ...savePhoto(PHOTO_DIR(residents[0].id), { type: "image/png", data: placeholderPng([47, 158, 128]).toString("base64") }, "Demo data"), consentBy: "Demo data", consentAt: new Date().toISOString() }];
  save();
}
const weeksIn = (r) => Math.max(1, Math.ceil((Date.parse(endDay(r)) - Date.parse(r.moveIn)) / 6048e5));
const reviewLine = (v) => (v ? `Q${v.q} ${v.start} to ${v.end}. Goals: ${v.goals.map((g) => `${g.text} (${g.status})`).join("; ") || "none"}. New goals: ${v.newGoals.map((g) => g.text).join("; ") || "none"}. Next quarter's focus: ${v.focus}` : "none");
// What a material sheet may use from the file: the words on it, facts that make it fit (personal.js) and the language for a second copy.
const sheetInputs = (r) => {
  const file = `${r.documents.needs}\n${r.documents.plan}\n${r.preferences}`, v = view(r), mine = (x) => !x.who || x.who.split(/,\s*| and /).includes(r.name.split(" ")[0]), dated = openItems(v).filter((x) => x.due), due = dated.filter(mine).at(-1) ?? dated.at(-1); // the sheet is theirs: their own step first
  const facts = sheetFacts(v, due && { text: due.text, due: due.due, from: due.from });
  const language = !facts.interpreter ? "" : /kurdish sorani/i.test(file) && /^kurdish$/i.test(facts.language) ? "Kurdish Sorani" : facts.language;
  return { file, facts, language, v, due };
};
// One sheet made on request (the Materials tab's AI box or the assistant): the template from code, filled only from the file,
// worded for this person by the AI (HANDOUT with a KIND) when ai is true. Never saved here: the worker previews, edits, then saves.
// Amounts only from the file (moneyFromFile); the worker's words can add a line's name, never a figure. Services only from the directory.
const makeSheet = async (r, kind, asked = "", ai = true) => {
  const { file, facts, language, v, due } = sheetInputs(r), name = MAT_KINDS[kind]?.name ?? MAT_KINDS.general.name;
  const area = SERVICE_AREAS.find((a) => a !== "National" && new RegExp(a, "i").test(propOf(r)?.town ?? "")) ?? "Birmingham";
  const services = pickServices(store._services, topicOf(`${asked} ${name}`), area).slice(0, 3).map((x) => store._services.find((y) => y.id === x.id) ?? x);
  const tpl = { ...template(kind, { first: r.name.split(" ")[0], goal: goalsOf(v)[0] ?? "", last: due?.text ?? "", file: `${file}\n${r.summary ?? ""}`, asked, serviceId: services[0]?.id ?? "" }), id: kind };
  let m = tpl;
  if (ai) try {
    const svcLine = services.map((x) => `- id ${x.id}: ${x.name}`).join("\n") || "none";
    m = checkMaterial(await ask("HANDOUT", `${context(r)}\n\nKIND: ${tpl.kind} (${tpl.name})\nWORKER ASKED: ${String(asked).replace(/\s+/g, " ").slice(0, 300) || "(nothing more)"}${language ? `\nALSO IN: ${language}` : ""}\nSERVICE BLOCK (from the directory; copy as it is): ${svcLine}\nTEMPLATE: ${JSON.stringify({ kind: tpl.kind, title: tpl.title, intro: tpl.intro, blocks: tpl.blocks.map(({ values, rows, ...b }) => b) })}`), tpl, services, language);
  } catch { /* no AI (or the DPIA gate): the template stays, labelled "Pathway template" */ }
  const { id, step, dropped, ...sheet } = personalise(m, facts, true);
  return { sheet, services };
};
const context = (r) => {
  const s = state(r.id);
  const notes = allNotes(r).slice(-3).map((n) => `${n.date} (${n.worker}${n.contact ? `, ${n.contact}` : ""}): ${n.text}${n.nextSteps?.length ? ` AGREED NEXT STEPS: ${n.nextSteps.map((x) => `${x.text}${x.due ? ` by ${x.due}` : ""}`).join("; ")}` : ""}`).join("\n");
  const lastAnalysis = Object.entries(s.analyses ?? {}).filter(([, a]) => a.result).sort(([, a], [, b]) => a.at.localeCompare(b.at)).at(-1)?.[1];
  return `RESIDENT: ${r.name}, ${r.age}. ${r.room}. Moved in ${r.moveIn} (week ${weeksIn(r)}). Usual worker: ${r.worker}.
PRONOUNS: ${pronounLine(r.pronouns)}
FORM CODES: ${codesLine(r.formSet)}
PREFERENCES: ${r.preferences}
${homeLine()}
NEEDS ASSESSMENT: ${r.documents.needs}
RISK ASSESSMENT: ${r.documents.risk}
SUPPORT PLAN: ${r.documents.plan}
ROADMAP: ${s.roadmap ? JSON.stringify(s.roadmap.weeks) : "none yet"}
LAST NOTES:\n${notes || "none"}
${stayFacts({ ...r, notes: allNotes(r), proofs: allProofs(r) }, todayIso())}
LAST SESSION ANALYSIS (AI, unconfirmed): ${lastAnalysis ? JSON.stringify(lastAnalysis.result) : "none"}
LATEST QUARTERLY REVIEW (signed): ${reviewLine(s.reviews?.at(-1))}`;
};

// Each change makes a new version of the plan; the one before is kept as it was, so it can still be looked at. rec: who, when, why.
const newPlanVersion = (plan, weeks, rec) => {
  rec.version = (plan.versions ??= []).push({ version: plan.versions.length + 1, weeks: plan.weeks, until: rec.at, by: rec.by, reason: rec.reason, via: rec.via }) + 1;
  rec.to = weeks.find((w) => w.week === rec.week).title;
  weeks.find((w) => w.week === rec.week).swap = rec;
  plan.weeks = weeks;
  (plan.swaps ??= []).push(rec);
  return rec;
};
// Is this focus the one the plan has for that week? By the first word, as the plan writes "Money (6)".
const aboutWeek = (c, wk) => { const w1 = (x) => String(x).toLowerCase().split(" ")[0]; return w1(c.risk || c.title) === w1(wk.risk || wk.title); };
// The resident's choice of focus on Get ready (from the option cards, or "Something else"). Checked here: the page is not trusted.
const focusChoice = (r, c, me) => {
  const by = ["worker", "picked"].includes(c?.by) ? c.by : "resident", why = String(c?.why ?? "").trim().slice(0, 100);
  // A review needs no focus of its own: it covers the whole plan. An appointment keeps the focus it is about (e.g. Physical health).
  const type = visitType(c?.type), none = type === "review" && !c?.other && !c?.title && !c?.custom;
  // Write your own: the built session, checked again here (catalogue ids, the file's risks and goals only).
  const custom = !none && c?.custom && keepBuild(c.custom, { risks: r.risks, goals: goalsOf(view(r)) });
  const f = none ? { title: SESSION_TYPES.review.title, risk: "" } : custom ? { title: custom.title, risk: custom.risk } : c?.other ? otherFocus(r, c.other) : { title: String(c?.title ?? "").trim().slice(0, 120), risk: r.risks.some((k) => k.name === c?.risk) ? c.risk : "" };
  if (!f.title) bad("Pick one focus, or type what they would like to work on.");
  const also = !c?.other && TOPICS.find((t) => t.label === c?.also)?.label; // a related topic only from the list, never free text
  return { ...f, ...(type && { type }), ...(also && { also }), why: none ? SESSION_TYPES.review.hint : custom ? custom.linked : c?.other ? "Their own idea" : why, by, worker: me?.name ?? "", at: new Date().toISOString(), ...(custom && { custom }) };
};

// A tenant's whole file as the browser gets it (before shapeFor cuts it for the role). Also what the assistant reads.
// ---------- Next visit's Get ready (public/nextprep.js) ----------
// The file as the page sees it, for the focus options, open steps and what has changed since a prep was made.
const view = (r) => ({ ...r, ...state(r.id), risks: withPlans(r.risks, state(r.id).riskPlans), notes: allNotes(r), proofs: allProofs(r) });
// The day Get ready is for: the open session's, else the booked visit's, else today.
const visitDay = (r) => { const s = state(r.id), b = bookedVisit(view(r)), today = todayIso(); return s.session?.date ?? (b?.date > today ? b.date : today); };
// Something changed on the file (a missed visit, a welfare check, a new plan). A Get ready in use, or with a focus chosen by hand,
// stays; one Pathway picked is refreshed when it is opened (staleWhy). An older one that can't tell what changed is made again.
const prepOutdated = (r) => {
  const s = state(r.id), p = s.prep, since = sinceLast(view(r));
  if (!p || s.session) return;
  if (byHand(p)) { if (since.length) p.questions = [sinceQ(since), ...(p.questions ?? []).filter((q) => q.forRisk !== sinceQ(since).forRisk)]; } // still asked first
  else if (!(p.made ?? p.auto)?.sig) s.prep = null;
};
// Book the next visit: one per resident, so booking again moves it. The same date and time again changes nothing.
const cleanBooking = (b) => {
  const date = String(b?.date ?? ""), time = String(b?.time ?? ""), today = todayIso(), d = new Date(`${date}T12:00:00Z`);
  if (!isDate(date) || isNaN(d) || d.toISOString().slice(0, 10) !== date) bad("Pick a date for the next visit.");
  if (date < today) bad("Pick today or a later date for the next visit.");
  if (d - Date.parse(today) > 366 * 864e5) bad("Pick a date in the next 12 months.");
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) bad("Pick a time for the next visit.");
  return { date, time };
};
const bookVisit = (r, v, me) => {
  const s = state(r.id), now = bookedVisit(view(r));
  return now?.date === v.date && now.time === v.time ? now : (s.booked = { ...v, by: me.name, at: new Date().toISOString() });
};
// After a session note is signed, or a visit is booked: the next visit prepared from the file (focus, questions, guide and
// material), kept as nextPrep until Get ready is opened. Same AI jobs as opening Get ready, so nothing extra is spent. Errors only go to the log.
// A preparation draft only: no session, no note. One per resident per planned week: made again for the same week, it keeps its id.
// One that is still right is kept, so booking twice makes nothing new. Never while a session is open (signing makes the next one), never
// over a focus chosen by hand. If the booking or the file changes while it is being made, it is made again.
const makeNext = (r, by) => runOnce(r.id, async () => {
  for (let tries = 0; tries < 3; tries++) {
    const s = state(r.id), v = view(r), was = s.prep, cur = was ?? s.nextPrep, at = new Date().toISOString();
    if (isArchived(r) || s.session || byHand(cur) || (cur && !staleWhy(cur, v).length)) return;
    const seen = v.notes.filter((n) => n.contact !== "Missed" && !isMissed(n) && n.supportType !== "Welfare Check"), last = seen.reduce((a, n) => ((n.createdAt ?? "") >= (a?.createdAt ?? "") ? n : a), null); // none yet: the first visit
    const usual = last && nextSessionDate(seen.map((n) => n.date), last.date), today = todayIso();
    const forDate = [bookedVisit(v)?.date ?? usual ?? today, today].sort().at(-1), week = mondayOf(forDate), id = `${r.id}-${week}`;
    const open = carried(v), top = nextOptions(v, forDate)[0]; // with who, when, blockers, whose idea; another way where a step did not work
    const choice = top && { title: top.title, risk: top.risk, why: top.why, by: "picked" };
    const p = await routes["POST /api/prepare"](r, { worker: by, open, choice, after: afterLine(last, r.name.split(" ")[0]) }, { dry: true, today: forDate }, { name: by });
    await routes["POST /api/guide"](r, { open: open.slice(0, 3).map((x) => ({ text: x.step, who: x.who, status: x.didnt ? "not done" : "" })) }, { into: p, today: forDate });
    if (s.session || s.prep !== was) continue; // opened or started meanwhile: look again
    const same = [s.nextPrep?.auto, s.nextMade].find((x) => x?.id === id); // one draft per planned week, even after Get ready used it
    s.nextMade = { id, created: same?.created ?? at };
    s.nextPrep = { ...p, auto: { id, week, created: s.nextMade.created, at, noteId: last?.id ?? "", noteDate: last?.date ?? "", forDate, sig: prepSig(v), draft: true } };
    s.prep = null; // out of date: the new one opens instead
    save();
  }
});
// Possible risks from the last 8 weeks of signed sessions (public/riskedit.js). Each is logged once, the first time it shows.
const riskSuggest = (r) => {
  const s = state(r.id), since = new Date(Date.now() - 56 * 864e5).toISOString().slice(0, 10);
  const list = riskSuggestions({ notes: allNotes(r), flags: s.flags ?? [], risks: r.risks, handled: s.riskHandled ?? [], since });
  const fresh = list.filter((x) => !(s.riskSeen ??= []).includes(x.key));
  if (fresh.length) {
    for (const x of fresh) { s.riskSeen.push(x.key); riskLog({ name: "Pattern check", role: "system" }, r, "risk-suggested", `${x.kind === "new" ? "Possible new risk" : "Possible change"}: ${x.name} ("${x.words}"), from the session on ${x.date}`, "shown on the profile"); }
    save();
  }
  return list;
};
const riskLog = (who, r, action, what, outcome) => (store._aiLog ??= []).push({ at: new Date().toISOString(), who: who.name, role: who.role, action, what: `${r.name}: ${String(what).slice(0, 280)}`, outcome, residentId: r.id });
// The latest version's risks, closed ones too: what an edit starts from.
const riskBase = (r) => { const s = state(r.id), a = s.assessments?.at(-1); return withPlans(a ? a.risks : r.risks, s.riskPlans); };
// The weekly plan after a risk change: only weeks after this one change (resuggestWeeks).
const riskRoadmap = (r, before, after) => {
  const plan = state(r.id).roadmap;
  if (!plan) return { weeks: null, changed: [] };
  return resuggestWeeks(plan.weeks, before.filter(isCurrent), after, planWeek(plan.start ?? r.moveIn, todayIso()), r.name.split(" ")[0]);
};
const fullOf = (r, me) => ({ ...r, riskSuggestions: riskSuggest(r), nextBusy: !!nextRunning(r.id), workerOffList: offList(r), weeksIn: weeksIn(r), ...state(r.id), risks: withPlans(r.risks, state(r.id).riskPlans), photo: photoOut(state(r.id).photoLog), photoLog: undefined, typing: undefined, typingSaved: draftLine(me, state(r.id)), notes: allNotes(r), proofs: allProofs(r), requests: reqsOf(r.id), ...filesOf(r) });
const filesOf = (r) => { const s = state(r.id), u = s.formsUnread, files = formFiles(r); return { files, needsInfo: visitNeeds(r, files, { unread: u && !(s.assessments?.at(-1)?.date >= u.date) ? u : null, pending: s.pendingForms }) }; };

// Field-by-field values for the RMS support log, plus the long Full Details. Only built for a signed, non-RED note.
const ukDate = (iso) => (isDate(iso) ? iso.split("-").reverse().join("/") : "");
// The long note is written before the worker accepts the suggested next steps, so the accepted ones are put in here.
const withSteps = (details, steps) => {
  const t = steps.map((x) => `${x.text}, by ${ukDate(x.due) || "a date to confirm"}${x.who ? `, ${x.who}` : ""}`).join("; ");
  const d = String(details || "").replace(/^Next steps?[^\n]*\[NOT GIVEN\][^\n]*$/m, t ? `Next step: ${t}.` : "$&");
  return !t || steps.every((x) => d.includes(x.text)) ? d : `${d}\n\nNext step: ${t}.`;
};
// One RMS support-log row, in RMS's own words (rmstypes.js): the same for sessions, short-form entries, welfare checks and missed visits.
const rmsRow = ({ date, type, mode, mins, followUp, attachments, assignTo, details, by }) => ({
  supportDate: ukDate(date), supportType: type, mode, duration: rmsDuration(mins), followUp: ukDate(followUp), attachments: attachments || "None", assignTo: assignTo || String(by ?? ""), details,
  createdBy: String(by ?? ""), createdOn: `${ukDate(todayIso())} ${new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" })}`,
});
const sessionType = (t) => (typeInfo(t)?.form === "session" ? t : "Support");
const sessionMode = (m) => (SESSION_MODES.includes(modeOf(m)) ? modeOf(m) : "In Person");
const rmsFields = (i, sess, nextSteps, details, by) => rmsRow({ date: sess.date, type: sessionType(i.supportType), mode: sessionMode(i.how), mins: parseInt(i.duration, 10), followUp: nextSteps.map((x) => x.due).filter((d) => d > sess.date).sort()[0] ?? nextSteps[0]?.due, // the next contact, not a job for later today
  attachments: [...(i.proofNames || []), i.proof].filter(Boolean).join(", "), assignTo: [...new Set(nextSteps.flatMap((x) => String(x.who ?? "").split(/,\s*| and /)).map((n) => n.trim()).filter((n) => store._staff.some((s) => s.name === n)))].join(", "), details: withSteps(details, nextSteps), by });
// Safeguarding and Incident entries (and a welfare check with a concern) tell the manager straight away: an Urgent item on their oversight list.
const tellManager = (r, noteId, type, what, by) => {
  const manager = store._staff.find((x) => x.name === r.worker)?.manager || store._staff.find((x) => x.name === by)?.manager || "the team manager", at = new Date().toISOString();
  (state(r.id).flags ??= []).push({ id: `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, noteId, source: "entry", type: "safeguarding", rule: type, text: "", reason: `${type} recorded by ${by}: ${what}`.slice(0, 300), by, at, status: "open", alert: manager });
  return { name: manager, at };
};
// The same alert as the session's Worried? button (POST /api/concern): an open safeguarding flag the manager sees.
const raiseConcern = (r, text, me) => {
  const f = { id: `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, noteId: "concern", source: "concern", type: "safeguarding", text, reason: `Concern raised by ${me.name}: ${text}`, by: me.name, role: me.role, at: new Date().toISOString(), status: "open", alert: "Team manager" };
  (state(r.id).flags ??= []).push(f);
  return f;
};
const nextNoteId = (r) => `${r.id}-a${state(r.id).notes.length}`;

// Analysis runs after the note is saved and is stored apart from it (never part of the signed record). It cannot fail the signing.
const analyseNote = (r, noteId, proofNames = []) => {
  const s = state(r.id), n = allNotes(r).find((x) => x.id === noteId);
  (s.analyses ??= {})[noteId] = { pending: true, at: new Date().toISOString() };
  save();
  analyse(`${context(r)}\n\nSIGNED NOTE ${noteId} (session ${n.date}, signed by ${n.worker}):\n${n.text}\nRISKS: ${(n.risks ?? []).join("; ")}\nRISK SCORES: ${r.risks.map((k) => `${k.name} ${k.score}`).join("; ")}\nGOALS: ${(n.goals ?? []).join("; ")}\nWORDS: ${n.words ?? ""}\nOUTCOME: ${n.outcomeText ?? ""}\nPROOF: ${[n.proof, ...proofNames].filter(Boolean).join("; ") || "none"}\nNEXT STEPS: ${JSON.stringify(n.nextSteps ?? [])}`, ask)
    .then((a) => { s.analyses[noteId] = holdLower(a, n); save(); });
};

// Daily audit (daily.js): end of the working day, UK time. Set DAY_CLOSE=HH:MM to change it.
const CLOSE = /^([01]\d|2[0-3]):[0-5]\d$/.test(process.env.DAY_CLOSE ?? "") ? process.env.DAY_CLOSE : "17:30";
// me: only the tenants this person may see (me.see, set for each request). No me: everyone, for the daily audit itself.
// Made once and kept until something is saved (per person: the same list each time, so daily.js and workeraudit.js reuse what
// they worked out from it). This person's tenants' uploaded proofs are still re-checked on every call, as before: a file changed
// since upload makes a fresh list.
const people = (me, fresh = false) => {
  if (!crowdCache) {
    const cur = current(), made = cur.map((r) => ({ r: { ...r, notes: allNotes(r), proofs: allProofs(r) }, session: state(r.id).session ?? null, draftRag: state(r.id).draft?.audit?.rag ?? null, audit: state(r.id).audit ?? null }));
    // A fingerprint, not a comparison: saved records are changed in place, so an old copy would change with them.
    const marks = made.map((e) => createHash("sha1").update(JSON.stringify(e)).digest("base64")), old = new Map(lastCrowd?.all.map((e, i) => [lastCrowd.marks[i], e]));
    const kept = made.map((e, i) => old.get(marks[i]) ?? e), same = !!lastCrowd && kept.length === lastCrowd.all.length && kept.every((e, i) => e === lastCrowd.all[i]);
    const all = same ? lastCrowd.all : kept;
    crowdCache = lastCrowd = { cur, all, marks, was: same ? lastCrowd.mine : null, mine: new Map(), sigs: all.map(({ r }) => r.proofs.filter((p) => "verified" in p).map((p) => (p.verified ? 1 : 0)).join("")) };
    fresh = true;
  }
  const { cur, all, mine, sigs } = crowdCache, key = me ? `${me.role}|${me.name}` : "";
  if (!mine.has(key)) {
    const ix = cur.map((_, i) => i).filter((i) => !me || me.see(cur[i])), w = crowdCache.was?.get(key);
    mine.set(key, w && w.ix.length === ix.length && w.ix.every((x, k) => x === ix[k]) ? w : { ix, list: ix.length === all.length ? all : ix.map((i) => all[i]) });
  }
  const { ix, list } = mine.get(key);
  if (!fresh && ix.some((i) => proofsNow(cur[i]) !== sigs[i])) { crowdCache = null; return people(me, true); }
  return list;
};
// Whether each of a tenant's uploaded proofs still matches its fingerprint now (as allProofs works it out).
const proofsNow = (r) => (state(r.id).proofs ?? []).map((p) => (proofOk(r.id, p) ? 1 : 0)).join("");
// "Draft in progress" for the list pages: when and by whom, never what. Only for roles that write notes (not the auditor, agent or RSL).
const draftLine = (me, s) => { const t = ROUTE_ROLES["POST /api/typing"].includes(me.role) && latestTyping(s); return t ? { at: t.at, by: t.by, where: t.where } : null; };
// The week's tenants: those this person may see (the RSL: everyone, as figures only), or one worker's when a lead picks one.
const weekOf = (me, q) => {
  const today = todayIso(), from = isDate(q.from) ? mondayOf(q.from) : lastWeek(today);
  if (from > today) bad("That week has not started yet.");
  const mine = current().filter((r) => me.role === "rsl" || me.see(r));
  const workers = ["manager", "admin", "auditor"].includes(me.role) ? [...new Set(mine.map((r) => r.worker).filter(Boolean))].sort() : [];
  const worker = workers.includes(q.worker) ? q.worker : "", figuresOnly = ["rsl", "agent"].includes(me.role);
  const list = mine.filter((r) => !worker || r.worker === worker).map((r) => ({ ...r, notes: allNotes(r), proofs: allProofs(r), flags: state(r.id).flags ?? [], requests: reqsOf(r.id) }));
  return { ...weekReport(list, from, today, figuresOnly), today, worker, workers, figuresOnly, tenants: list.length };
};
// One row per tenant for the Residents list (caseload.js), sorted by name. Built once, then reused until something is saved.
const caseRows = () => {
  const today = todayIso();
  if (caseCache?.today === today) return caseCache.rows;
  const rows = residents.map((r) => { const s = state(r.id); return rowOf({ ...r, ...s, risks: withPlans(r.risks, s.riskPlans), notes: allNotes(r), proofs: [...r.proofs, ...(s.proofs ?? [])], requests: reqsOf(r.id) }, propOf(r), today); });
  caseCache = { today, rows: rows.sort((a, b) => a.name.localeCompare(b.name)) };
  return caseCache.rows;
};
const caseCtx = (p) => ({ today: todayIso(), team: p.team ? teamUnder(store._staff, p.team).add(p.team) : null,
  folder: p.folder ? store._folders?.find((f) => f.id === p.folder) ?? { props: [], people: [] } : null }); // a deleted folder matches no one
const forReview = (r) => { const s = state(r.id); return { ...r, notes: allNotes(r), proofs: allProofs(r), reviews: s.reviews ?? [], assessments: s.assessments ?? r.assessments ?? [], baseline: s.baseline ?? r.baseline }; };
const weeksOf = (url) => Math.min(Math.max(Math.floor(Number(url.searchParams.get("weeks"))) || 8, 1), 52);
// Reminders first: their once-a-day save starts a fresh people() list, which the runs below then fill for the pages after.
const dailyTick = () => { remindTick(); addRuns(tick((store.dayAudits ??= []), () => people(), new Date(), CLOSE)); };

// Signing in once the password (and any two-step code) is right: the session cookie, and what the page needs next.
// lostPhone: they used a backup code, so for a few minutes they can set up a new phone without giving another one.
function signIn(a, res, lostPhone = false) {
  if (!whoIs(a)) throw Object.assign(new Error(offWhy(a)), { status: 403 });
  const first = !a.lastLogin; // never signed in before: the app shows a short tour
  a.lastLogin = new Date().toISOString();
  writeStore();
  const token = newSession(sessions, a.username);
  if (lostPhone) sessions.get(token).newPhone = Date.now() + TICKET_MS;
  res.setHeader("set-cookie", [sessionCookie(token, undefined, res.secure), deviceCookie(rememberDevice(a, res.device), res.secure)]);
  return { ok: true, mustChange: a.mustChange, first };
}
// Signing in with a password, a code or the setup code: wrong ones count against the caller's address.
// Not on the online demo (made-up people only): its visitors all come through one shared address.
function fromAddress(res, check) {
  if (DEMO) return check();
  const ip = callerOf(res.req);
  addressCheck(ip);
  try { return check(); } catch (e) { if (e.status === 401 || e.status === 423) addressFail(ip); throw e; }
}
// The account a sign-in ticket is for (two-step, between the password and the code).
function ticketAccount(b) {
  const t = tickets.get(String(b.ticket ?? "")), a = t && t.exp > Date.now() && everyAccount().find((x) => x.username === t.username);
  if (!a) { tickets.delete(String(b.ticket ?? "")); throw Object.assign(new Error("Your sign-in timed out. Please sign in again."), { status: 401 }); }
  return a;
}
const mine = (me) => { if (!me) throw Object.assign(new Error("Please sign in."), { status: 401 }); return me.account; };
// Every turn-on, turn-off, reset, backup code used and wrong code goes in the staff log (the person's History), like other sign-in changes.
const twoStepLog = (a, op, extra = {}) => store._staffLog.push({ kind: "account", op, name: a.name, username: a.username, ...extra, by: a.name, at: new Date().toISOString() });
// Runs a code check; a wrong code is logged and the count kept (writeStore) before the refusal goes back. A lockout ends the ticket.
function twoStepCode(a, check) {
  try { return check(); }
  catch (e) {
    if (e.status === 401 || e.status === 423) { twoStepLog(a, "twostep-fail", e.status === 423 ? { locked: true } : {}); if (e.status === 423) for (const [k, t] of tickets) if (t.username === a.username) tickets.delete(k); }
    writeStore();
    throw e;
  }
}

const tenantAccount = (r) => { const a = store._tenantAccounts.find((x) => x.residentId === r.id); return { on: tenantOn(), status: !a ? "none" : a.off ? "off" : "active", username: a?.username ?? "" }; };
const staffWords = (c) => [...Object.values(c.shared.words), ...c.followups.filter((f) => f.sharedWith).map((f) => f.words)].join("\n");

const RES_PAGE = 100; // residents per page of GET /api/residents: well under a megabyte, even for files with many notes
// Proof upload: stamped by the server with date, time and uploader, fingerprinted (SHA-256), never overwritten.
// hit: which provider's form it is, when that is sure (formpack.js). A folder a person picked stays; "Proofs" is only the starting choice.
const fileProof = (r, b, hit = null) => {
  const by = String(b.by || "").trim(), name = String(b.name || "file").replace(/[^\w. -]+/g, "_").slice(-80);
  if (!by) bad("Add your name.");
  if (!["application/pdf", "image/png", "image/jpeg", "image/webp", DOCX].includes(b.type)) bad(`${name}: upload a PDF, a Word file (.docx), or a PNG, JPEG or WebP image.`);
  if (typeof b.data !== "string" || b.data.length * 0.75 > 10e6) bad(`${name} is over 10 MB.`);
  if (!isReally(b.type, Buffer.from(b.data.slice(0, 1400), "base64"))) bad(`${name} is not really the kind of file its name says. Open it to check, then save it again as a PDF, Word file or picture.`);
  if (b.noteId && !allNotes(r).some((n) => n.id === b.noteId)) bad("That session is not on file.");
  const s = state(r.id), at = new Date().toISOString(), bytes = Buffer.from(b.data, "base64");
  const takenAt = b.takenAt ? offlineStamp(b.takenAt, new Date(Date.now() - SESSION_RULES.lateEntryHours * 36e5).toISOString()) : null; // taken with no signal, sent later
  // The very same file sent twice on one visit (a double tap, or a slow signal) is one proof, not two.
  const same = !b.noteId && (s.proofs ?? []).find((p) => !p.noteId && p.by === by && p.name === name && p.sha256 === sha256(bytes));
  if (same) return same;
  const file = `${at.replace(/[:.]/g, "-")}-${name}`;
  mkdirSync(PROOF_DIR(r.id), { recursive: true });
  writeFileSync(join(PROOF_DIR(r.id), file), bytes, { flag: "wx" }); // wx: fail rather than overwrite
  const picked = typeOf(b.folder, r.formSet ?? "") ?? "proof", folder = hit && !b.checked && picked === "proof" ? hit.type : picked;
  const proof = { name, file, type: b.type, date: (takenAt ?? at).slice(0, 10), uploadedAt: at, ...(takenAt && { takenAt }), by, noteId: b.noteId || null, risk: String(b.risk || ""), sha256: sha256(bytes), duringAudit: !!s.audit, folder, ...marks(hit, folder) };
  (s.proofs ??= []).push(proof);
  save();
  return proof;
};
// Which provider's form an upload is, from its own words and the form pack in Settings. null when there is no pack, or it is not sure.
let findForm = null;
// Risks and goals read from a form go into the plan the resident sees, so a staff-only form is never read there.
const notShared = (files, set) => { const f = files.find((x) => staffOnly({ ...x, staff: x.hit?.staff, known: x.hit }, set)); if (f) bad(`${f.name} is for staff eyes only. It is not read here, because the resident sees their plan. Take it out, then add it in Files.`); };
const usePack = () => {
  const all = store._formPack?.templates ?? [], specs = {};
  findForm = all.length ? detector(all) : null;
  for (const [set, { forms }] of Object.entries(DEFAULT_SETS)) {
    const mine = forms.flatMap((f) => { const t = f.job && all.find((x) => setFor(x.provider) === set && builtIn(set, x.code) === f); return t ? [buildSpec(t, set, wordsOf(set, f.code)?.text)] : []; });
    if (mine.length) specs[set] = mine;
  }
  useSpecs(specs);
};
usePack();
const spot = async (f, maxPages) => { const hit = findForm && findForm(await wordsIn(f, maxPages), f.name); return hit?.confidence >= SURE ? hit : null; };
// Ends every open My Week sign-in of one tenant.
const endTenant = (id) => { for (const a of (store._tenantAccounts ?? []).filter((x) => x.residentId === id)) for (const open of [sessions, tickets]) endSessions(open, a.username); };
const routes = {
  // Sign-in. The cookie holds only a random token; who someone is and their role are looked up on the server.
  "POST /api/login": (_, b, __, ___, res) => {
    let a;
    try { a = fromAddress(res, () => login(everyAccount(), b.username, b.password, Date.now(), res.device)); } finally { writeStore(); } // the wrong-password count is kept. Only the account changes, so the worked-out pages are kept
    if (!whoIs(a)) throw Object.assign(new Error(a.residentId || store._staff.find((s) => s.name === a.name)?.disabled ? offWhy(a) : "This account is not on the staff list. Ask an admin."), { status: 403 });
    if (needsTwoStep(a)) { // the code (or setting it up) comes next; no session yet
      const ticket = randomBytes(32).toString("base64url"), now = Date.now();
      for (const [k, t] of tickets) if (t.exp <= now) tickets.delete(k); // old unused tickets
      tickets.set(ticket, { username: a.username, exp: Date.now() + TICKET_MS });
      writeStore();
      return { twoStep: a.totp ? "code" : "setup", ticket, backups: a.backups?.length ?? 0 };
    }
    return signIn(a, res);
  },
  // Two-step sign-in, after a right password: the 6-digit code from the app, or a backup code. Wrong ones count towards the lockout.
  "POST /api/login/code": (_, b, __, ___, res) => {
    const a = ticketAccount(b);
    if (!a.totp) bad("Set up two-step sign-in first.");
    const how = fromAddress(res, () => twoStepCode(a, () => useCode(a, b.code, TWO_KEY)));
    tickets.delete(String(b.ticket));
    if (how === "backup") twoStepLog(a, "twostep-backup", { left: a.backups.length });
    return { ...signIn(a, res, how === "backup"), backupsLeft: a.backups?.length ?? 0, usedBackup: how === "backup" };
  },
  // Setting up two-step: from Settings (signed in), or straight after the password when it is needed (with the ticket).
  // Already on: a password alone (the ticket) can never move it to another phone, and a left-open laptop needs a code first.
  "POST /api/twostep/start": (_, b, __, me) => {
    const a = b.ticket ? ticketAccount(b) : mine(me);
    if (a.totp && b.ticket) bad("Two-step sign-in is already on. Type the code from your app, or a backup code.");
    if (a.totp && !(sessions.get(me.token)?.newPhone > Date.now())) twoStepCode(a, () => useCode(a, b.code, TWO_KEY));
    return startSetup(a, TWO_KEY);
  },
  "POST /api/twostep/confirm": (_, b, __, me, res) => {
    const a = b.ticket ? ticketAccount(b) : mine(me), again = !!a.totp;
    if (again && b.ticket) bad("Two-step sign-in is already on. Type the code from your app, or a backup code.");
    const backups = twoStepCode(a, () => confirmSetup(a, b.code, TWO_KEY));
    twoStepLog(a, "twostep-on", again ? { again } : {});
    if (!b.ticket) { save(); return { ok: true, backups }; }
    tickets.delete(String(b.ticket));
    return { ...signIn(a, res), backups };
  },
  // Turning it off: only when the organisation's rule lets this person, and with a code, so a left-open laptop can't.
  "POST /api/twostep/off": (_, b, __, me) => {
    const a = me.account;
    if (!a.totp) bad("Two-step sign-in is already off.");
    if (required(me.role, twoStepPolicy())) bad("Your organisation needs two-step sign-in for your role, so it can't be turned off. To use a new phone, choose Set up on a new phone.");
    twoStepCode(a, () => useCode(a, b.code, TWO_KEY));
    clearTwoStep(a);
    twoStepLog(a, "twostep-off");
    save();
    return { ok: true };
  },
  // First setup: the first admin, made with the setup code from the server's console. Closed (404) once done.
  "GET /api/setup": () => ({ open: !!setupCode }),
  "POST /api/setup": (_, b, __, ___, res) => fromAddress(res, () => {
    const no = (message, status = 400) => { throw Object.assign(new Error(message), { status }); }, now = Date.now(), plain = (x) => String(x ?? "").toLowerCase().replace(/[\s-]/g, "");
    if (!setupCode) no("Pathway is already set up. Sign in instead.", 404);
    if (setupTries.lockedUntil > now) no("Setup is locked after 5 wrong codes. Try again in 15 minutes.", 423);
    if (!plain(b.code) || plain(b.code) !== plain(setupCode)) {
      if (++setupTries.fails >= MAX_FAILS) Object.assign(setupTries, { fails: 0, lockedUntil: now + LOCK_MS });
      no("That setup code is not right. Copy it from the server's console.", 401);
    }
    setupTries.fails = 0;
    const org = String(b.org ?? "").trim().slice(0, 80), name = String(b.name ?? "").trim().slice(0, 80), username = String(b.username ?? "").trim().toLowerCase();
    if (!org) no("Type your organisation's name.");
    if (!name) no("Type your full name.");
    usernameProblem(store._accounts, username, name);
    if (passwordProblem(b.password)) no(passwordProblem(b.password));
    const at = new Date().toISOString(), by = "Pathway setup";
    staffOp(store._staff, store._staffLog, { name, role: "admin" }, by, at);
    setAccount(store._accounts, store._staff, { name, username, password: b.password }).mustChange = false; // they chose it themselves
    store._staffLog.push({ kind: "account", op: "create", name, username, by, at });
    store._settings = { ...store._settings, orgName: org, setupAt: at };
    store._settingsLog.push({ orgName: org, setupAt: at, by: name, at });
    (store._accessLog ??= []).push({ at, who: name, role: "admin", residentId: "", resident: "", keyWorker: "", what: `Set up Pathway for ${org}: made the first admin sign-in (${username})` });
    setupCode = "";
    setWorkers(); save();
    console.log(`Pathway is set up for ${org}. ${name} is the first admin. The setup code no longer works.`);
    return { ok: true };
  }),
  "POST /api/logout": (_, __, ___, me, res) => { sessions.delete(me.token); res.setHeader("set-cookie", sessionCookie("", 0, res.secure)); return { ok: true }; },
  "GET /api/me": (_, __, ___, me) => ({ name: me.name, role: me.role, username: me.account.username, mustChange: me.account.mustChange, demo: DEMO,
    twoStep: { on: !!me.account.totp, needed: required(me.role, twoStepPolicy()), backupsLeft: me.account.backups?.length ?? 0 } }),
  "POST /api/password": (_, b, __, me) => { try { changePassword(me.account, b.current, b.next); } finally { writeStore(); } /* the wrong-password count is kept */ endSessions(sessions, me.account.username, me.token); endSessions(tickets, me.account.username); save(); return { ok: true }; }, // signed out everywhere else
  // Admins only: set up or change someone's sign-in. create and reset make a one-time temporary password, returned once
  // for the admin to give in person and never stored or logged; they must choose their own at next sign-in.
  // Every change ends that person's open sessions and is logged with who and when.
  "POST /api/account": (_, b, __, me) => {
    const name = String(b.name ?? ""), at = new Date().toISOString(), op = b.op || "create";
    if (op === "create" || op === "username") notATenants(String(b.username ?? "").trim().toLowerCase());
    let out = {}, a = store._accounts.find((x) => x.name === name);
    if (op === "disable" || op === "enable") { const n = current().filter((r) => r.worker === name).length; disableOp(store._staff, store._staffLog, b, me.name, n); setWorkers(); if (op === "disable") out.unassigned = n; }
    else if (op === "twostep") { // lost phone: they set it up again at their next sign-in. Never your own (another admin, or a backup code)
      if (name === me.name) bad("You can't reset your own two-step sign-in. Ask another admin. If you are the only admin, sign in with one of your backup codes, then choose Set up on a new phone in Settings.");
      if (!a) bad("This person has no sign-in yet.");
      clearTwoStep(a, true);
    }
    else if (op === "create") { const temp = tempPassword(); a = setAccount(store._accounts, store._staff, { ...b, password: temp }); out = { temp }; }
    else out = accountOp(a, b, store._accounts);
    if (a) for (const open of [sessions, tickets]) endSessions(open, out.from ?? a.username);
    if (op !== "disable" && op !== "enable") store._staffLog.push({ kind: "account", op, name, ...(a && { username: a.username }), ...(out.from && { from: out.from }), by: me.name, at });
    save();
    return { ...out, status: statusOf(a, store._staff.find((s) => s.name === name)) };
  },
  // ---------- My Week (tenant.js) ----------
  // The tenant is me.residentId, from their own account. Nothing here is logged: staff must not see that something private was saved.
  "GET /api/my/home": (_, __, ___, me) => { const m = myOf(me); return { first: me.name.split(" ")[0], prefs: m.prefs, goal: m.goal,
    provider: { charge: housing(), onRecord: null }, // onRecord: Pathway keeps no approved service charge yet
    plan: m.plan, cards: m.cards }; },
  "POST /api/my/prefs": (_, b, __, me) => { const m = myOf(me), next = { prefs: "prefs" in b ? checkPrefs(b.prefs) ?? {} : m.prefs, goal: "goal" in b ? checkPrefs(b.goal) : m.goal }; Object.assign(m, next); writeStore(); return { ok: true, ...next }; },
  "POST /api/my/plan": (_, b, __, me) => {
    const m = myOf(me);
    if (b.op === "save") m.plan = checkPlan(b.plan); else if (b.op === "delete") m.plan = null; else bad("Pick save or delete.");
    writeStore();
    return { plan: m.plan };
  },
  "POST /api/my/card": (_, b, __, me) => { const m = myOf(me); cardOp(m.cards, b, { id: `c-${randomUUID()}`, at: new Date().toISOString() }); writeStore(); return { cards: m.cards }; },
  // The staff side. With ?id=: that resident's shared cards, only the parts they sent. Without: which of my residents' cards need a reply (Today).
  "GET /api/cards": (_, __, url, me) => {
    const id = url.searchParams.get("id"), today = ukDay(new Date());
    if (id === null) return { waiting: current().filter(me.see).flatMap((r) => { const due = cardsOf(r.id).map((c) => [waiting(c, today), c]).filter(([w]) => w); // one row a person, however many cards
      return due.length ? [{ id: r.id, why: due.some(([w]) => w === "late") ? "late" : "new", serious: due.some(([, c]) => !!seriousIn(staffWords(c))) }] : []; }) };
    const r = residents.find((x) => x.id === id);
    if (!r) throw Object.assign(new Error("Unknown resident"), { status: 404 });
    if (!me.see(r)) throw Object.assign(new Error(NOT_YOURS), { status: 403 });
    const cards = forStaff(cardsOf(r.id));
    if (cards.length && logOpen((store._accessLog ??= []), me, r, "Read the cards they shared")) writeStore();
    return { cards };
  },
  "POST /api/cards": (r, b, _, me) => { replyOp(cardsOf(r.id), b, { by: me.name, at: new Date().toISOString(), today: ukDay(new Date()) }); mark(myKey(r.id)); writeStore(); return { cards: forStaff(cardsOf(r.id)) }; },
  // A tenant's own sign-in. Staff see whether there is one, never when it was used.
  "GET /api/tenant-account": (_, __, url, me) => {
    const r = residents.find((x) => x.id === url.searchParams.get("id"));
    if (!r) throw Object.assign(new Error("Unknown resident"), { status: 404 });
    if (!me.see(r)) throw Object.assign(new Error(NOT_YOURS), { status: 403 });
    return tenantAccount(r);
  },
  "POST /api/tenant-account": (r, b, _, me) => {
    if (!tenantOn()) bad("Tenant sign-in is off. An admin turns it on in Settings.");
    const a = store._tenantAccounts.find((x) => x.residentId === r.id), log = (what) => (store._accessLog ??= []).push({ at: new Date().toISOString(), who: me.name, role: me.role, residentId: r.id, resident: r.name, keyWorker: r.worker ?? "", what });
    let temp;
    if (b.op === "create") {
      if (a) bad("They already have a sign-in. Reset it instead.");
      const username = String(b.username ?? "").trim().toLowerCase();
      usernameProblem(everyAccount(), username, null);
      temp = tempPassword();
      store._tenantAccounts.push({ username, residentId: r.id, role: "tenant", hash: hashPassword(temp), mustChange: true, fails: 0, lockedUntil: 0 });
      log("Made their My Week sign-in");
    } else if (!a) bad("They have no sign-in yet. Make one first.");
    else if (b.op === "reset") { ({ temp } = accountOp(a, { op: "reset" })); a.off = false; log("Reset their My Week sign-in"); }
    else if (b.op === "off") { a.off = true; log("Turned off their My Week sign-in"); }
    else bad("Pick what to change.");
    if (a) for (const open of [sessions, tickets]) endSessions(open, a.username);
    writeStore();
    return { ...tenantAccount(r), ...(temp && { temp }) };
  },
  // Only the tenants this person may see (access.js). ?open=<id>&page=<page> says a file is being opened, for the access log.
  // One page at a time, picked in the database: ?limit= (default ${RES_PAGE}) and ?offset=, filtered by ?property=<id>, ?worker=<name>
  // and ?q= (name, room, property or provider). The opened file always comes too, and so does ?with=<id> (the file a page has open,
  // asked for again: not logged again). X-Total-Count says how many match in all.
  "GET /api/residents": (_, __, url, me, res) => {
    const p = url.searchParams, opened = residents.find((r) => r.id === p.get("open"));
    if (opened && !me.see(opened)) throw Object.assign(new Error(NOT_YOURS), { status: 403 });
    if (opened && logOpen((store._accessLog ??= []), me, opened, `Opened the file (${String(p.get("page") ?? "file").slice(0, 30)})`)) writeStore(); // the access log feeds no worked-out page
    disk.syncIndex(residents, peek); // the list columns as they are now (a key worker or session can change without a save)
    const limit = Math.min(Math.max(Math.trunc(Number(p.get("limit"))) || RES_PAGE, 1), 5000), offset = Math.max(Math.trunc(Number(p.get("offset"))) || 0, 0);
    const { ids, total } = disk.page(scopeOf(me, { staff: store._staff, properties: db.properties }), { property: p.get("property") ?? "", worker: p.get("worker") ?? "", q: p.get("q") ?? "" }, limit, offset);
    const byId = new Map(residents.map((r) => [r.id, r])), list = ids.map((id) => byId.get(id)).filter((r) => r && me.see(r)); // me.see again: the page can never be wider than the rule
    const kept = residents.find((r) => r.id === p.get("with") && me.see(r));
    for (const r of [kept, opened]) if (r && !list.includes(r)) list.unshift(r);
    res.setHeader("x-total-count", total);
    return list.map((r) => shapeFor(me, fullOf(r, me)));
  },
    // An open session's autosaved draft: what was typed, kept for whoever may write the note. Each save is a new version with who and when.
  // Refused once the session is closed (signed, cancelled or late entry), so a draft can never land on a signed note.
  "POST /api/typing": (r, b, _, me) => {
    const s = state(r.id), at = Number(b.at), data = b.data;
    if (!s.session) throw Object.assign(new Error("This session is closed, so there is no draft to save."), { status: 409 });
    if (!data || typeof data !== "object" || Array.isArray(data) || !Number.isFinite(at) || JSON.stringify(data).length > 400e3) bad("The draft could not be read.");
    const list = (s.typing ??= []), when = new Date(Math.min(at, Date.now())).toISOString(); // a phone clock ahead of ours cannot win for ever
    if (JSON.stringify(list.at(-1)?.data) === JSON.stringify(data)) return { ok: true, at: list.at(-1).at };
    // Typed with no signal and changed on another device meanwhile: keep both and let the worker choose (drafts.js clash).
    const device = String(b.device ?? "").slice(0, 40), latest = latestTyping(s);
    if ("base" in b && clash({ ...data, _at: at, _base: b.base }, latest, device)) throw Object.assign(new Error("This session was changed on another device. Choose which copy to keep."), { status: 409, extra: { conflict: latest } });
    // Recorded offline: the latest time typed on the phone with no signal, if it falls inside the session (timeline.js offlineStamp).
    const off = offlineStamp(data._off, s.session.startedAt);
    if (off && off > (s.session.offlineAt ?? "")) s.session.offlineAt = off;
    list.push({ at: when, savedAt: new Date().toISOString(), by: me.name, device, where: String(b.where ?? "").slice(0, 80), data });
    list.splice(0, list.length - DRAFT_KEEP);
    save();
    return { ok: true, at: latestTyping(s).at };
  },
  "POST /api/typing/load": (r) => ({ draft: latestTyping(state(r.id)) }),
  // Cover: names and rooms only of teammates' tenants a worker may pick up (access.js).
  "GET /api/pickup": (_, __, ___, me) => current().filter((r) => !me.see(r) && canPickUp(me, r, store._staff, myProps(me))).map((r) => ({ id: r.id, name: r.name, room: r.room, worker: r.worker || "No key worker" })),
  // Who opened which tenant's file, other than their key worker. Append-only. Admins and auditors only (access.js).
  "GET /api/access-log": () => [...(store._accessLog ?? [])].reverse().slice(0, 500),
  // A visit that did not happen. Recorded by the worker, no AI.
  // With b.attempt (the guided "No answer" flow, public/attempt.js): what was tried and when, any worries, and the next attempt as a next step.
  // Any worry, or 3 missed in a row, goes on the manager's list as an Urgent item.
  "POST /api/missed": (r, b, _, me) => {
    const date = String(b.date || ""), worker = me.name, reason = String(b.reason || "").trim().slice(0, 500), type = sessionType(b.type);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > todayIso()) bad("Give the date of the missed visit (not in the future).");
    const a = b.attempt ? cleanAttempt(b.attempt, todayIso()) : null, mode = SHORT[a?.kind]?.mode ?? (MISSED_MODES.includes(b.mode) ? b.mode : "No Access"); // declined or moved: never support, always one of the two missed modes
    if (!worker || (!reason && !a)) bad("Add your name and what happened.");
    const was = bookedVisit(view(r)), notes = allNotes(r), inRow = missedInRow([...notes, { date, title: "Missed visit", createdAt: new Date().toISOString() }]), noteId = nextNoteId(r);
    const text = a ? `Missed visit (${mode}): ${attemptNote(a, r.name.split(" ")[0], { inRow, line: reason })}` : `Missed visit (${mode}): ${reason}`, late = writtenLate(date, worker, b.lateReason);
    const why = tellsManager(a ?? {}, inRow) && [a?.worries.length && `worries: ${a.worries.map((k) => WORRIES.find((x) => x[0] === k)[1].toLowerCase()).join(", ")}`, inRow >= 3 && `missed ${inRow} visits in a row`].filter(Boolean).join("; ");
    const managerTold = why ? tellManager(r, noteId, "Missed visit", `${a ? (a.kind ? SHORT[a.kind].say : `no answer at ${a.arrived}`) : reason} (${why}).${a ? ` ${nextLabel(a)} ${ukDate(a.next.date)}.` : ""}`, worker) : null;
    state(r.id).notes.push({ date, created: todayIso(), createdAt: new Date().toISOString(), worker, contact: mode, supportType: type, title: "Missed visit", text: late ? `${text} ${late}.` : text, ...signed(worker),
      inRow, managerTold, ...(a && { attempt: a, nextSteps: [{ text: `${nextLabel(a)}: ${a.next.how.toLowerCase()}`, due: a.next.date, who: worker }] }),
      rms: rmsRow({ date, type, mode, followUp: a?.next.date, details: text, by: worker }) });
    if (a?.kind === "moved" && was) bookVisit(r, { date: a.next.date, time: was.time }, me); // the booking moves too, at the same time of day
    prepOutdated(r); // Get ready is made again with this missed visit in it
    save();
    return { ok: true, noteId, inRow, managerTold };
  },
  // Profile photo: upload (needs the resident's consent), replace (the old file stays), remove or withdraw consent (hides it).
  "POST /api/photo": (r, b, _, me) => photoOp((state(r.id).photoLog ??= []), b, me, PHOTO_DIR(r.id), true),
  // Staff set their own avatar in Settings: the same, without the consent step.
  "POST /api/staff-photo": (_, b, __, who) => photoOp(((store._staffPhotos ??= {})[who.name] ??= []), b, who, join(STAFF_DIR, who.name.replace(/[^\w-]+/g, "_")), false),
  "GET /api/staff-photos": () => Object.fromEntries(Object.entries(store._staffPhotos ?? {}).map(([n, log]) => [n, photoOut(log)?.file]).filter(([, f]) => f)),
  // Exports are built in the browser from the stored records; each one is logged here (append-only), nothing else changes.
  "POST /api/export-log": (r, b, _, who) => {
    const format = String(b.format ?? "");
    if (!["summary", "text", "pdf", "csv", "sheet", "zip"].includes(format)) bad("Unknown export format.");
    (store._aiLog ??= []).push({ at: new Date().toISOString(), who: who.name, role: who.role, action: "export", what: `${r.name}: ${String(b.what ?? "").slice(0, 200)}`, outcome: format, residentId: r.id });
    save();
    return { ok: true };
  },
  // Actions for the resident's to-do list: add, done, drop (needs a reason), or add a risk plan. Append-only, with who and when.
  "POST /api/actions": (r, b, _, me) => {
    if (b.op === "plan" && !r.risks.some((k) => k.name === b.risk)) bad("That risk is not on this resident's risk assessment.");
    if (b.op === "plan" && b.file && !allProofs(r).some((p) => p.key === b.file)) bad("That file is not on this resident's file.");
    const no = actionProblem(me, b);
    if (no) throw Object.assign(new Error(no), { status: 403 });
    const out = actionOp(state(r.id), b);
    save();
    pingCards(r.id); // plan and audit cards in chats show the new state live
    return out;
  },
  // Corrections never change the original note: they are added as a LATE ENTRY with today's date, the author and the reason.
  "POST /api/late-entry": (r, b) => {
    const text = String(b.text || "").trim(), reason = String(b.reason || "").trim(), author = String(b.author || "").trim();
    if (!allNotes(r).some((n) => n.id === b.noteId)) bad("That session is not on file.");
    if (!text || !reason || !author) bad("A late entry needs the text, the reason and your name.");
    (state(r.id).lateEntries ??= []).push({ noteId: b.noteId, date: todayIso(), createdAt: new Date().toISOString(), author, reason, text });
    save();
    return { ok: true };
  },
  // Next steps from an imported RMS note (public/rmssteps.js): the worker or a manager confirms them. Each change is kept, with who and when.
  "POST /api/rms-steps": (r, b, _, me) => {
    const n = rmsNote(r, b.noteId), t = (x, max) => String(x ?? "").trim().slice(0, max);
    const steps = (Array.isArray(b.steps) ? b.steps : []).slice(0, 10).map((x) => ({ text: t(x?.text, 300), who: t(x?.who, 80), due: /^\d{4}-\d{2}-\d{2}$/.test(x?.due) ? x.due : "" })).filter((x) => x.text);
    if (!steps.length) bad("Add at least one next step.");
    const at = new Date().toISOString();
    (state(r.id).rmsSteps ??= []).push({ noteId: n.id, steps, by: me.name, at });
    (store._accessLog ??= []).push({ at, who: me.name, role: me.role, residentId: r.id, resident: r.name, keyWorker: r.worker ?? "", what: `Confirmed ${steps.length} next step${steps.length === 1 ? "" : "s"} from the RoomMatch note of ${n.date}` });
    save();
    return { by: me.name, at, steps };
  },
  // "Suggest steps from this note": through ask, so it is refused until the DPIA is signed off. Only steps whose basis is the note's own words come back.
  "POST /api/rms-steps/suggest": async (r, b) => {
    const n = rmsNote(r, b.noteId);
    const ai = await ask("STEPS", `RESIDENT: ${r.name}\nWorker: ${r.worker}.\nIMPORTED RMS NOTE: suggest only the next steps this note itself records. basis must be copied word for word from it. Add no step, date or person it does not give.\nWHAT WE DID (worker): ${n.text}`);
    // The AI only picks; the step is the note's own words. Who only if the note names them; a date only if the note gives it.
    return { steps: ai.suggestedSteps.filter((x) => x.basis?.trim() && flat(n.text).includes(flat(x.basis).trim()))
      .map((x) => ({ text: x.basis.trim().replace(/^./, (c) => c.toUpperCase()), who: x.who && flat(n.text).includes(flat(x.who)) ? x.who : "", due: dueOf(x.basis, n.date) })) };
  },
  "POST /api/proofs": async (r, b) => fileProof(r, b, await spot(b)),
  // The tenant agrees their support plan or a material sheet (public/agree.js). The signature is kept as a proof (stamped,
  // fingerprinted, never overwritten); choosing not to sign is kept with the reason. Append-only, with the worker's name.
  "POST /api/agree": (r, b, _, me) => {
    const a = checkAgree(b), at = new Date().toISOString();
    const proof = a.png && fileProof(r, { by: me.name, name: `Signature - ${a.label.replace(/[^\w -]+/g, "")} - ${at.slice(0, 10)}.png`, type: "image/png", data: a.png.toString("base64"), folder: "proof" });
    const rec = { what: a.what, label: a.label, name: a.name, at, by: me.name, ...(proof ? { file: proof.file } : { declined: true, reason: a.reason }) };
    (state(r.id).agreements ??= []).push(rec);
    save();
    return rec;
  },
  // Move to a folder or link to a session. Never touches, copies or deletes the file: stored as an event with who and when.
  "POST /api/files": (r, b) => {
    const by = String(b.by || "").trim(), keys = Array.isArray(b.keys) ? b.keys : [];
    if (!by) bad("Add your name.");
    const known = [...allProofs(r), ...formFiles(r)].map((f) => f.key);
    if (!keys.length || keys.some((k) => !known.includes(k))) bad("Pick files that are on this resident's file.");
    if (b.folder !== undefined && !FOLDERS.includes(b.folder)) bad("Pick a folder.");
    if (b.noteId !== undefined && !allNotes(r).some((n) => n.id === b.noteId)) bad("That session is not on file.");
    if (b.folder === undefined && b.noteId === undefined) bad("Say where to move the files or which session they prove.");
    const s = state(r.id), at = new Date().toISOString();
    for (const key of keys) (s.fileEvents ??= []).push({ key, at, by, ...(b.folder !== undefined && { folder: b.folder }), ...(b.noteId !== undefined && { noteId: b.noteId }) });
    save();
    return { ok: true };
  },
  // The Materials tab (public/materialstore.js). make: a preview for the worker to check, never saved.
  "POST /api/materials/make": async (r, b) => {
    const asked = String(b.asked ?? "").trim().slice(0, 300), kind = MAT_KINDS[b.kind] ? b.kind : pickKind(asked);
    if (!MAT_KINDS[b.kind] && !asked) bad("Say what you need, or pick a kind of sheet.");
    const { sheet, services } = await makeSheet(r, kind, asked, b.ai !== false);
    return { sheet, services, picked: !MAT_KINDS[b.kind] };
  },
  // Every change adds a version (the old ones are kept) or a line in the copy's log. Nothing is deleted: archive only hides it.
  "POST /api/materials": async (r, b, _, me) => {
    const list = (state(r.id).materials ??= []), at = new Date().toISOString(), by = me.name, op = b.op;
    const m = b.materialId ? list.find((x) => x.id === b.materialId) : null;
    if (["edit", "fill", "done", "reopen", "used", "archive"].includes(op) && !m) bad("That material is not on this file.");
    if (m?.archived) bad("That copy is archived. Make a new one from All materials.");
    if (m && ["edit", "fill", "done"].includes(op) && matStatus(m) === "completed" && !(op === "fill" && b.done)) bad("This copy is completed. Reopen it as a new draft to change it.");
    if (op === "use") {
      if (!MAT_KINDS[b.kind]) bad("Pick a kind of sheet.");
      addMaterial(list, (await makeSheet(r, b.kind, "", false)).sheet, { by, at, origin: "library" });
    } else if (op === "save") {
      // shortcut: the label (AI-made or template) comes with the sheet from the page that made it; a signed-in worker could change it.
      const sheet = checkSheet(b.sheet);
      if (!sheet) bad("That sheet can't be saved. Make it again.");
      addMaterial(list, sheet, { by, at, origin: b.origin === "assistant" ? "assistant" : "ai", asked: b.asked });
    } else if (op === "edit") {
      const sheet = checkSheet(b.sheet);
      if (!sheet || sheet.kind !== m.kind) bad("That sheet can't be saved. Open it again.");
      addVersion(m, { by, at, why: "Changed the words", sheet: { ...sheet, source: matNow(m).sheet.source, edited: true } });
    } else if (op === "fill") {
      // A filled-in copy saved to Proofs in a session: linked by its file, not copied. With done, the copy is Completed.
      if (matStatus(m) === "completed") addVersion(m, { by, at, why: "Reopened" }); // filled in again in a session: the completed copy is kept as it was
      const proof = b.proof ? (state(r.id).proofs ?? []).findLast((p) => p.name === proofSafe(b.proof).slice(-80))?.file ?? "" : "";
      addVersion(m, { by, at, why: b.done ? "Filled in during a session" : "Filled in", fill: checkFill(b.fill), done: !!b.done, proof });
      if (b.done) m.used.push({ at, by });
    } else if (op === "done") addVersion(m, { by, at, why: "Marked done", done: true });
    else if (op === "reopen") {
      if (matStatus(m) !== "completed") bad("Only a completed copy can be reopened.");
      addVersion(m, { by, at, why: "Reopened" });
    } else if (op === "used") {
      if (m.used.at(-1)?.at.slice(0, 10) !== at.slice(0, 10)) m.used.push({ at, by });
    } else if (op === "archive") {
      const reason = String(b.reason ?? "").trim().slice(0, 200);
      if (!reason) bad("Say why you are archiving it.");
      m.archived = { by, at, reason };
      m.log.push({ at, by, what: `Archived: ${reason}` });
      (store._accessLog ??= []).push({ at, who: by, role: me.role, residentId: r.id, resident: r.name, keyWorker: r.worker ?? "", what: `Archived material "${matNow(m).sheet.title}": ${reason}` });
    } else bad("Unknown change to a material.");
    save();
    return { materials: list };
  },
  // Form codes per provider (see public/formtypes.js). Admins add or rename codes; each save is kept with who and when.
  // fill: which forms can be filled in here (from the form pack): their names only.
  "GET /api/form-sets": () => ({ ...formSets(), fill: Object.fromEntries(Object.entries(allSpecs()).map(([set, l]) => [set, l.map(({ code, title, when, kind, managers }) => ({ code, title, when, kind, managers }))])), log: store._formSets.slice(-5).map(({ by, at }) => ({ by, at })) }),
  "POST /api/form-sets": (_, b, __, who) => {
    if (who.role !== "admin") bad("Only an admin can change form codes.");
    const cfg = checkSets(b);
    store._formSets.push({ ...cfg, by: who.name, at: new Date().toISOString() });
    useFormSets(cfg);
    residents.forEach((r) => applyForms(r));
    save();
    return formSets();
  },
  // The wording of a provider's blank forms (public/provforms.js): private, so it is kept here and never in the code. Each upload is a new
  // version; the old ones stay, because signed forms name the version they were signed with. add: false is a look before adding it.
  "GET /api/form-words": () => ({ forms: Object.entries(allSpecs()).flatMap(([set, l]) => l.map((s) => ({ set, setName: formSets().sets[set]?.name ?? set, code: s.code, title: s.title, clauses: !realPage(set, s.code, { role: "admin" }) && lostClauses(wordsOf(set, s.code)?.text ?? ""), versions: (store._formWords ?? []).filter((w) => w.set === set && w.code === s.code).map(({ version, name, by, at }) => ({ version, name, by, at })) }))) }),
  "POST /api/form-words": (_, b, __, me) => {
    const spec = specOf(b.set, b.code) ?? bad(allSpecs()[b.set] ? "Pick which form this is." : "Add the form pack first."), buf = Buffer.from(String(b.data ?? ""), "base64"), name = String(b.name ?? "").replace(/[^\w. -]+/g, "_").slice(-80);
    const text = readBlank(spec, name, buf), last = wordsOf(b.set, b.code);
    if (!b.add) return { text, same: last?.text === text, ...readBack(spec, text) };
    if (last?.text === text) bad(`This is the same wording as version ${last.version}, so nothing was added.`);
    const w = { set: b.set, code: b.code, version: (last?.version ?? 0) + 1, text, name, sha256: sha256(buf), by: me.name, at: new Date().toISOString() };
    (store._formWords ??= []).push(w);
    usePack();
    save();
    return { version: w.version };
  },
  // The form pack (formpack.js): every provider's blank forms at once. The newest pack is used; its wording is added as new versions, like one
  // form at a time, and a form whose wording came from its own Word file keeps that. add: false is a look before adding it.
  "GET /api/form-pack": () => ({ pack: packNow() }),
  "POST /api/form-pack": (_, b, __, me) => {
    const files = (Array.isArray(b.files) ? b.files.slice(0, 11) : []).map((f) => ({ name: String(f?.name ?? "").replace(/[^\w. -]+/g, "_").slice(-80), buf: Buffer.from(String(f?.data ?? ""), "base64") }));
    const p = checkPack(files), at = new Date().toISOString(), version = (store._formPack?.no ?? 0) + 1, kept = [], fresh = [];
    for (const t of p.templates) {
      const set = setFor(t.provider), code = builtIn(set, t.code)?.code ?? t.code, text = p.words[t.id], last = wordsOf(set, code);
      if (!text || last?.text === text) continue;
      if (last && !last.pack) kept.push(`${t.provider} ${code}`);
      else fresh.push({ set, code, version: (last?.version ?? 0) + 1, text, name: `Form pack ${version}`, pack: version, by: me.name, at });
    }
    // Forms filled in here that keep Pathway's own layout: no PDF in the pack, or its positions are not checked.
    const plain = p.templates.filter((t) => ["form", "prose"].includes(t.kind) && p.words[t.id] && !["read", undefined].includes(builtIn(setFor(t.provider), t.code)?.job) && !p.maps[t.id]).map((t) => `${t.provider} ${t.code}`), pages = { pdfs: Object.keys(p.pdfs).length, checked: Object.keys(p.maps).length, plain };
    const count = Object.entries(Object.groupBy(p.templates, (t) => t.provider)).map(([name, l]) => ({ name, forms: l.length }));
    if (!b.add) return { name: p.name, version: p.version, count, missing: p.missing, kept, changed: fresh.length, pages };
    const rec = { no: version, name: p.name, version: p.version, by: me.name, at, files: files.map((f) => ({ name: f.name, sha256: sha256(f.buf) })), missing: p.missing, count, pages };
    if (pages.pdfs) mkdirSync(join(DATA, "formpack", String(version)), { recursive: true });
    for (const [id, buf] of Object.entries(p.pdfs)) writeFileSync(blankFile(version, id), buf);
    store._formPack = { ...rec, templates: p.templates, maps: p.maps, blanks: Object.fromEntries(Object.entries(p.pdfs).map(([id, buf]) => [id, sha256(buf)])) };
    (store._formPackLog ??= []).push(rec);
    (store._formWords ??= []).push(...fresh);
    usePack();
    save();
    return { pack: packNow() };
  },
  // A provider's own forms for one resident. No code: the list. With a code: the form, what the record already knows, and this worker's draft.
  "POST /api/provform/open": (r, b, _, me) => {
    const set = r.formSet, recs = state(r.id).provForms ?? [], write = PROV_WRITERS.includes(me.role) && !isArchived(r);
    // The form filler: pick a provider, type each detail once. Filled in from the record, then from this worker's own drafts.
    if (b.all) {
      const to = packSpecs(b.set).length ? b.set : packSpecs(set).length ? set : Object.keys(allSpecs())[0] ?? "", fill = provFill(r), typed = {};
      for (const { id, x, codes } of packFields(packSpecs(to))) for (const k of [x.key, `${x.key}_d`]) { const v = (write && to === set && codes.map((c) => provDraft(r, set, c, me)?.data.v[k]).find(Boolean)) || fill[k === x.key ? x.from ?? k : k]; if (v) typed[k === x.key ? id : `${id}_d`] = v; }
      return { write, set: to, own: to === set, sets: Object.keys(allSpecs()).map((id) => ({ id, name: providerName(id) })), typed, me: me.name, specs: packSpecs(to), real: Object.fromEntries(packSpecs(to).map((s) => [s.code, realPage(to, s.code, me)]).filter(([, x]) => x)),
        forms: packSpecs(to).map((s) => ({ code: s.code, title: s.title, when: s.when, words: !!wordsOf(to, s.code), n: to === set ? recs.filter((x) => x.code === s.code && x.set === set).length : 0 })) };
    }
    if (!b.code) return { setName: providerName(set), noPack: !store._formPack && !!DEFAULT_SETS[set]?.forms.some((f) => f.job), rows: specsFor(r).filter((s) => mayOpen(s, me)).map((s) => { const mine = recs.filter((x) => x.code === s.code && x.set === set), last = mine.at(-1); return { code: s.code, title: s.title, when: s.when, kind: s.kind, managers: s.managers, words: !!wordsOf(set, s.code), status: s.kind === "read" ? "For staff to read" : statusLine(last, startedAt(r, set, s.code)), file: last?.file ?? "", n: mine.length, blank: !!blankOf(set, s.code, me) }; }), write,
      blanks: (store._formPack?.templates ?? []).filter((t) => setFor(t.provider) === set && blankOf(set, codeOf(set, t), me) && !specOf(set, codeOf(set, t))).map((t) => ({ code: codeOf(set, t), title: t.title, staff: !!builtIn(set, t.code)?.staff })) };
    const spec = provSpec(r, b.code, me), words = wordsOf(set, spec.code), draft = write ? provDraft(r, set, spec.code, me) : null, records = recs.filter((x) => x.code === spec.code && x.set === set).map((x) => ({ ...x, answers: store._provAnswers?.[`${r.id}|${x.file}`] ?? [] }));
    // A new version starts from the last answers, but every line and choice is confirmed again.
    const again = draft && records.at(-1)?.at >= draft.at;
    return { set, setName: providerName(set), code: spec.code, spec, write, real: realPage(set, spec.code, me), blank: !!blankOf(set, spec.code, me), me: me.name, agent: propOf(r)?.managingAgent ?? "", words: words && { version: words.version, text: words.text, by: words.by, at: words.at }, fill: fillFor(spec, provFill(r)), missed: spec.missed ? missedVisits(r) : [], records,
      draft: draft && { at: draft.at, data: { ...draft.data, ...(again && { rows: [], checks: [], choice: null }) } } };
  },
  // The form filler: each picked form filled in (the page puts them in one zip), to print and sign by hand. Nothing is filed or marked signed. What was typed
  // (never the National Insurance number) becomes this worker's draft of each form, so signing on screen later needs no typing.
  "POST /api/provform/pack": async (r, b, _, me) => {
    const specs = packSpecs(b.set).filter((s) => Array.isArray(b.codes) && b.codes.includes(s.code)), own = b.set === r.formSet, at = new Date().toISOString(), provider = providerName(b.set);
    if (!specs.length) bad("Tick at least one form.");
    const made = specs.map((spec) => {
      const words = wordsOf(b.set, spec.code) ?? bad(`${spec.code}: ${NO_WORDING(provider)}`), data = cleanData(spec, { v: packValues(packSpecs(b.set), spec.code, b.typed) });
      const real = realPage(b.set, spec.code, me), lost = !real && fieldsOf(spec).find((x) => !canPrint(showValue(x, data.v))), problem = formProblem(spec, parseWording(spec, words.text), data, true);
      if (problem || lost) bad(`${spec.code} ${spec.title}. ${problem || `"${lost.label}" has letters the PDF can't print. Type it in English letters.`}`);
      const name = `${spec.code} ${spec.title} - ${proofSafe(r.name)}.pdf`;
      if (real) return { spec, data, file: { name, code: spec.code, no: real.no, v: { ...data.v, worker: me.name } } }; // the browser writes it on the provider's own page
      const pdf = makePdf(formBlocks(spec, words.text, { ...data, v: { ...data.v, worker: me.name } }, { resident: r.name, room: r.room, keyWorker: r.worker, provider, worker: me.name, at, paper: true }), `${spec.code} - ${r.name} - not signed`);
      return { spec, data, file: { name, code: spec.code, data: Buffer.from(pdf).toString("base64") } };
    });
    if (own) for (const { spec, data } of made) if (!(state(r.id).provForms ?? []).some((x) => x.code === spec.code && x.set === b.set)) {
      const key = provKey(r, b.set, spec.code, me), old = store._provDrafts?.[key]?.data;
      (store._provDrafts ??= {})[key] = { at, data: { ...old, ...cleanData(spec, { ...old, v: data.v }, { draft: true }) } };
    }
    routes["POST /api/export-log"](r, { format: "zip", what: `${provider} forms filled in, not signed: ${specs.map((s) => s.code).join(", ")}` }, null, me); // saves too
    return { name: `${proofSafe(r.name)} - ${provider} forms - ${todayIso()}.zip`, files: made.map((m) => m.file) };
  },
  // One filled-in form from the filler, put on the resident's file. It is not signed: it never counts as the signed paper, or as proof of a visit that day.
  "POST /api/provform/keep": (r, b, _, me) => {
    if (b.set !== r.formSet) bad("Only this home's own provider's forms can be saved to the file.");
    const spec = packSpecs(b.set).find((s) => s.code === b.code && mayOpen(s, me)) ?? bad("This form can't be saved to the file.");
    if (Buffer.from(String(b.data ?? "").slice(0, 8), "base64").toString("latin1").slice(0, 4) !== "%PDF") bad("The form did not come through. Try again.");
    const proof = fileProof(r, { by: me.name, name: `${spec.code} ${spec.title} - not signed - ${todayIso()}.pdf`, type: "application/pdf", data: b.data, folder: spec.code });
    Object.assign(proof, { form: spec.code, extra: true, unsigned: true });
    save();
    return { file: proof.file, name: proof.name };
  },
  // Kept here like the other drafts, for this worker only, and never with the National Insurance number (cleanData).
  "POST /api/provform/draft": (r, b, _, me) => {
    const set = r.formSet, spec = provSpec(r, b.code, me);
    if (spec.kind === "read" || !wordsOf(set, spec.code)) bad(NO_WORDING(providerName(set)));
    const at = new Date().toISOString();
    (store._provDrafts ??= {})[provKey(r, set, spec.code, me)] = { at, data: cleanData(spec, b.data, { draft: true }) };
    save();
    return { at };
  },
  // Sign it (or say they chose not to), complete it, or make the letter: the PDF is made here, from the wording kept here, and filed as a proof.
  // Nothing already filed is changed: doing it again adds a new version.
  "POST /api/provform/sign": (r, b, _, me) => {
    const set = r.formSet, spec = provSpec(r, b.code, me), words = wordsOf(set, spec.code);
    if (spec.kind === "read") bad("This one is for staff to read. There is nothing to sign.");
    if (!words) bad(NO_WORDING(providerName(set)));
    if (b.version !== words.version) throw Object.assign(new Error("The wording of this form has changed since you opened it. Open it again and read the new wording first."), { status: 409 });
    const real = realPage(set, spec.code, me);
    if ((real?.no ?? 0) !== (b.page?.no ?? 0)) throw Object.assign(new Error("The form pack has changed since you opened this form. Open it again and check the page first."), { status: 409 });
    const data = cleanData(spec, b.data), declined = spec.kind === "sign" && !!b.declined, reason = String(b.reason ?? "").replace(NI, "").replace(/\s+/g, " ").trim().slice(0, 300), signer = String(b.name ?? "").replace(/\s+/g, " ").trim().slice(0, 80), at = new Date().toISOString();
    // Not signing is always possible, whatever is still blank.
    const problem = declined ? !reason && "Say why they chose not to sign." : formProblem(spec, parseWording(spec, words.text), data);
    if (problem) bad(problem);
    if (spec.kind === "sign" && !declined) { if (!signer) bad("Add the name of the person signing."); if (!b.read) bad("Tick that they have read all of it, or had it read to them, before they sign."); }
    const pic = spec.kind === "sign" && !declined ? sigBytes(b.image, 0xffd8ff) : null, size = pic && jpegSize(pic);
    if (pic && !size) bad("The signature did not come through. Ask them to sign again.");
    if (spec.missed) {
      const seen = missedVisits(r), picked = [...new Set(data.missed)].map((id) => seen.find((n) => n.id === id)).filter(Boolean).sort((x, y) => x.date.localeCompare(y.date));
      if (picked.length !== spec.missed || new Set(picked.map((n) => n.date)).size !== spec.missed) bad(spec.missed === 1 ? "Pick the missed visit this letter is about. It must be on record first." : `Pick ${spec.missed === 2 ? "two" : "three"} missed visits on different days. They must be on record first.`);
      data.v.missed = picked.map((n) => n.date).join(",");
      data.missed = picked.map((n) => n.id);
    }
    if (spec.kind === "letter" && !b.checked) bad("Tick that you have checked if something is wrong before you make this letter.");
    const lost = [...(real ? [] : fieldsOf(spec)).filter((x) => !canPrint(showValue(x, data.v))).map((x) => x.label), !canPrint(signer) && "Name of the person signing", !canPrint(reason) && "Why not"].find(Boolean);
    if (lost) bad(`"${lost}" has letters the PDF can't print. Type it in English letters.`);
    Object.assign(data.v, { today: todayIso(), worker: me.name });
    // The provider's own pages, with the answers drawn on them by the worker's browser. What was typed is checked here and kept beside them.
    const shots = real ? (Array.isArray(b.page.shots) ? b.page.shots.slice(0, 80) : []).map((x) => { const img = /^[A-Za-z0-9+/=]+$/.test(x) ? Buffer.from(x, "base64") : Buffer.alloc(0); return { img, full: true, ...(img[0] === 0xff && img[1] === 0xd8 && jpegSize(img)) }; }) : null;
    if (shots && (shots.length < real.map.pages || shots.some((x) => !x.w || !x.h))) bad("The form's pages did not come through. Try again.");
    if (shots && ["today", "missed"].some((k) => b.data?.v?.[k] && data.v[k] !== b.data.v[k])) throw Object.assign(new Error("Something on this page has changed since you opened it. Open it again and check the page first."), { status: 409 });
    const n = (state(r.id).provForms ?? []).filter((x) => x.code === spec.code && x.set === set).length + 1, status = declined ? "declined" : { sign: "signed", worker: "done", letter: "made" }[spec.kind];
    const pdf = makePdf([...(shots ?? []), ...formBlocks(spec, words.text, data, { real: !!real, resident: r.name, room: r.room, keyWorker: r.worker, provider: providerName(set), worker: me.name, at, n, wordVersion: words.version, wordBy: words.by, wordAt: words.at, signer, declined, reason, jpeg: pic, ...size })],
      `${spec.code} - ${r.name} - ${declined ? "chose not to sign" : status} ${at.slice(0, 10)}`);
    const proof = fileProof(r, { by: me.name, name: `${spec.code} ${spec.title}${n > 1 ? ` v${n}` : ""}${declined ? " - not signed" : ""} - ${at.slice(0, 10)}.pdf`, type: "application/pdf", data: Buffer.from(pdf).toString("base64"), folder: spec.code });
    // extra: in the right folder, but not the signed paper the file still needs (filemeta.js missing).
    Object.assign(proof, { form: spec.code, ...((declined || !spec.counts) && { extra: true }) });
    const rec = { set, code: spec.code, title: spec.title, status, at, by: me.name, n, file: proof.file, words: words.version, ...(real && { pack: real.no }), ...(pic && { name: signer }), ...(declined && { reason }), ...(spec.missed && { missed: data.missed }) };
    (state(r.id).provForms ??= []).push(rec);
    const answers = (store._provAnswers ??= {})[`${r.id}|${rec.file}`] = answersOf(spec, words.text, data); // apart from the resident, so no list, copy or AI prompt carries them
    const key = provKey(r, set, spec.code, me);
    if (spec.many) delete store._provDrafts?.[key]; else (store._provDrafts ??= {})[key] = { at, data: cleanData(spec, b.data, { draft: true }) };
    save();
    return { ...rec, answers };
  },
  // A managing agent gets only the properties they manage. Rooms show who is in them only where this person may see that tenant.
  // Tenants are grouped by property once (with thousands of tenants, filtering them all again for each property took seconds).
  "GET /api/properties": (_, __, ___, me) => {
    const cur = current(), at = Map.groupBy(cur, (r) => r.propertyId), seen = new Set(cur.filter((r) => me.see(r)).map((r) => r.id)), gone = Map.groupBy(residents.filter(isArchived), (r) => r.propertyId);
    return db.properties.filter((p) => me.role !== "agent" || p.managingAgent === orgOf(store._staff, me.name)).map((p) => {
      const o = occupancy(p, at.get(p.id) ?? []);
      return { ...p, ...o, occupied: o.occupied.map((x) => (seen.has(x.id) ? x : { room: x.room, id: "", name: "" })), archived: gone.get(p.id)?.length ?? 0 };
    });
  },
  // Add (no propertyId) or edit a property. Rooms can't drop below the number occupied.
  "POST /api/properties": (_, b) => {
    const old = b.propertyId ? db.properties.find((p) => p.id === b.propertyId) : null;
    if (b.propertyId && !old) bad("That property is not on file.");
    if (b.formSet && !formSets().sets[b.formSet]) bad("Pick a provider for the forms.");
    const p = propertyFrom(b, db.properties, current(), old);
    if (old) Object.assign(old, p); else db.properties.push(p);
    saveProps();
    residents.filter((r) => r.propertyId === p.id).forEach(relink);
    return { id: p.id };
  },
  // Admins also see who can sign in (never the password hashes).
  // A manager gets their own team only.
  "GET /api/staff": (_, __, ___, me) => {
    const team = ["admin", "auditor"].includes(me.role) ? null : teamUnder(store._staff, me.name).add(me.name), mine = (n) => !team || team.has(n);
    const count = new Map(); for (const r of current()) count.set(r.worker, (count.get(r.worker) ?? 0) + 1);
    const acct = (n) => store._accounts.find((a) => a.name === n);
    return { staff: store._staff.filter((s) => mine(s.name)).map((s) => ({ ...s, notes: undefined, tenants: count.get(s.name) ?? 0, target: targetFor(s), status: statusOf(acct(s.name), s), lastLogin: acct(s.name)?.lastLogin ?? null })),
      log: store._staffLog.filter((e) => mine(e.name)).slice(-50), target: caseloadTarget(),
      accounts: me.role === "admin" ? Object.fromEntries(store._accounts.map((a) => [a.name, { username: a.username, mustChange: a.mustChange, locked: a.locked || a.lockedUntil > Date.now() }])) : {} };
  },
  // One staff member's profile. Anyone sees their own; managers their team; admins and auditors everyone.
  // Only what the viewer may see: tenants through canSee; the username to admins and the person themself.
  "GET /api/staff/profile": (_, __, url, me) => {
    const name = url.searchParams.get("name") ?? "", row = store._staff.find((s) => s.name === name), self = name === me.name;
    const lead = ["admin", "auditor"].includes(me.role) || (me.role === "manager" && teamUnder(store._staff, me.name).has(name));
    if (!row || !(self || lead)) throw Object.assign(new Error("You don't have access to this profile. You can see your own; managers see their team."), { status: 403 });
    const a = store._accounts.find((x) => x.name === name), admin = me.role === "admin";
    const byId = new Map(residents.map((r) => [r.id, r.name]));
    const moves = residents.flatMap((r) => (state(r.id).keyWorkers ?? []).filter((e) => e.worker === name || e.from === name).map((e) => ({ kind: "assign", resident: r.name, ...e })));
    const history = [...store._staffLog.filter((e) => e.name === name), ...moves].sort((x, y) => String(y.at).localeCompare(String(x.at))).slice(0, 300);
    const assignable = ["admin", "auditor"].includes(me.role) ? store._staff : store._staff.filter((s) => s.name === me.name || teamUnder(store._staff, me.name).has(s.name));
    return { person: row, target: targetFor(row), teamTarget: caseloadTarget(), history: history.map((e) => ({ ...e, resident: e.resident ?? byId.get(e.id) })),
      account: { status: statusOf(a, row), lastLogin: a?.lastLogin ?? null, mustChange: !!a?.mustChange, twoStep: a?.totp ? "on" : a?.twoStepRedo ? "redo" : "off", ...((admin || self) && { username: a?.username ?? "" }) },
      tenants: caseRows().filter((x) => x.worker === name && !x.archived && me.see(x)),
      can: { edit: admin, assign: lead && me.role !== "worker", self },
      people: assignable.filter((s) => ["worker", "manager"].includes(s.role) && !s.disabled).map((s) => s.name).sort() };
  },
  "POST /api/staff": (_, b, __, who) => {
    if (who.role !== "admin") bad("Only an admin can change staff.");
    const name = String(b.name ?? "").trim(), isAdmin = (s) => s.role === "admin" && !s.disabled && store._accounts.some((a) => a.name === s.name);
    if (b.role !== "admin" && store._staff.some((s) => s.name === name && isAdmin(s)) && !store._staff.some((s) => s.name !== name && isAdmin(s))) bad(`${name} is the only admin. Make someone else an admin first, or nobody could manage staff and settings.`);
    const row = staffOp(store._staff, store._staffLog, b, who.name); setWorkers(); save(); return row;
  },
  "GET /api/ai-costs": () => ({ ...costSummary(store._aiCosts), demoAi: MOCK }),
  "GET /api/settings": () => ({ ...store._settings, caseloadTarget: caseloadTarget(), dpiaSignedOff: !!store._settings.dpiaSignedOff, liveTranscript: store._settings.liveTranscript === true, tenantSignIn: tenantOn(), housing: housing(), careSetting: "housing", signWithinMins: SESSION_RULES.signWithinMins, checkMode: checkMode(), twoStep: twoStepPolicy(), twoStepChoices: POLICIES }),
  "POST /api/settings": (_, b, __, me) => {
    const contactDays = Number(b.contactDays ?? store._settings.contactDays), caseloadTarget = Number(b.caseloadTarget ?? store._settings.caseloadTarget ?? CASELOAD_TARGET);
    if (!Number.isInteger(contactDays) || contactDays < 1 || contactDays > 60) bad("Expected contact: give a whole number of days from 1 to 60.");
    if (!Number.isInteger(caseloadTarget) || caseloadTarget < 1 || caseloadTarget > 200) bad("Caseload target: give a whole number of tenants from 1 to 200.");
    // dpiaSignedOff: an admin records that the DPIA is signed off. Until then RoomMatch imports keep the warning and send nothing to the AI.
    const dpiaSignedOff = b.dpiaSignedOff === undefined ? !!store._settings.dpiaSignedOff : b.dpiaSignedOff === true;
    // onCall: the number workers ring out of hours, shown on every Session guide's safety box.
    const onCall = b.onCall === undefined ? store._settings.onCall ?? "" : String(b.onCall).trim().slice(0, 20);
    if (onCall && !/^[0-9 +()-]{3,20}$/.test(onCall)) bad("On-call number: use only numbers and spaces.");
    // officePhone: printed under "Need help?" on the sheets a resident keeps (sheets.js).
    const officePhone = b.officePhone === undefined ? store._settings.officePhone ?? "" : String(b.officePhone).trim().slice(0, 20);
    if (officePhone && !/^[0-9 +()-]{3,20}$/.test(officePhone)) bad("Office number: use only numbers and spaces.");
    const signWithinMins = Number(b.signWithinMins ?? store._settings.signWithinMins ?? SIGN_DEFAULT);
    if (!Number.isInteger(signWithinMins) || signWithinMins < 30 || signWithinMins > 480) bad("Session and write-up time: give a whole number of minutes from 30 to 480.");
    if (b.checkMode !== undefined && !["words", "facts"].includes(b.checkMode)) bad('How notes are checked: pick "Word counts" or "Fact checks".');
    const checkMode = checkModeOf(b.checkMode ?? store._settings.checkMode);
    // liveTranscript: a session's optional live transcript (voicebar.js). OFF unless an admin turns it on. [DPIA] not for real tenants until signed off.
    const liveTranscript = b.liveTranscript === undefined ? store._settings.liveTranscript === true : b.liveTranscript === true;
    // tenantSignIn: tenants can sign in to My Week. OFF in a real install unless an admin turns it on. [DPIA] not for real tenants until signed off.
    const tenantSignIn = b.tenantSignIn === undefined ? tenantOn() : b.tenantSignIn === true;
    if (b.careSetting !== undefined && careProblem(b.careSetting)) bad(careProblem(b.careSetting));
    const home = b.housing === undefined ? housing() : cleanHousing(b.housing);
    // outOfHours: what a manager does when a lone-working alert is escalated (lonework.js). Written by the admin, never made up.
    const outOfHours = b.outOfHours === undefined ? store._settings.outOfHours ?? "" : String(b.outOfHours).trim().slice(0, 1500);
    // twoStep: who must use two-step sign-in (twostep.js POLICIES). Anyone it newly covers sets it up at their next sign-in.
    if (b.twoStep !== undefined && !POLICIES.some(([k]) => k === b.twoStep)) bad("Two-step sign-in: pick one of the choices.");
    const twoStep = b.twoStep ?? twoStepPolicy();
    store._settings = { ...store._settings, contactDays, caseloadTarget, dpiaSignedOff, onCall, officePhone, outOfHours, signWithinMins, checkMode, liveTranscript, tenantSignIn, twoStep, housing: home };
    store._settingsLog.push({ contactDays, caseloadTarget, dpiaSignedOff, onCall, officePhone, outOfHours, signWithinMins, checkMode, liveTranscript, tenantSignIn, twoStep, housing: home, by: me.name, at: new Date().toISOString() });
    if (!tenantSignIn) for (const a of store._tenantAccounts ?? []) endTenant(a.residentId); // turned back on later, they sign in again
    setContact(); save(); return store._settings;
  },
  // Settings → Services. Everyone reads it (the Session guide uses it); managers and admins change it; only admins import.
  "GET /api/services": () => ({ services: store._services, areas: SERVICE_AREAS, today: todayIso() }),
  "POST /api/services": (_, b, __, me) => {
    const list = store._services, at = new Date().toISOString(), today = todayIso(), log = (what) => (store._accessLog ??= []).push({ at, who: me.name, role: me.role, residentId: "", resident: "", keyWorker: "", what });
    if (b.op === "save") {
      const old = list.find((x) => x.id === b.service?.id), row = cleanService({ ...b.service, seeded: old?.seeded }, { id: old?.id, by: me.name, today });
      if (old) Object.assign(old, row); else list.push(row);
      log(`${old ? "Changed" : "Added"} the service ${row.name} in Settings → Services`); save(); return row;
    }
    if (b.op === "checked") {
      const row = list.find((x) => x.id === b.id) ?? bad("That service is not in the list.");
      Object.assign(row, { lastChecked: today, checkedBy: me.name, seeded: false }); log(`Checked the service ${row.name}`); save(); return row;
    }
    if (b.op === "delete") {
      const i = list.findIndex((x) => x.id === b.id);
      if (i < 0) bad("That service is not in the list.");
      log(`Removed the service ${list[i].name}`); list.splice(i, 1); save(); return { ok: true };
    }
    if (b.op === "import-check" || b.op === "import-run") {
      if (me.role !== "admin") throw Object.assign(new Error("Only an admin can import services."), { status: 403 });
      const name = String(b.name ?? "").slice(0, 120), read = readSheet(Buffer.from(String(b.data ?? ""), "base64"), name, b.sheet), { mapping } = autoMatch("services", read.headings);
      const missing = FIELDS.services.filter(([k, , req]) => req && !mapping.includes(k)).map(([, label]) => label);
      if (missing.length) bad(`No column is matched to ${missing.join(", ")}. Name the columns like the example: Service name, Topics, Area.`);
      const inFile = new Set();
      const rows = read.rows.map((r) => {
        const v = Object.fromEntries(FIELDS.services.map(([k]) => [k, mapping.includes(k) ? r.cells[mapping.indexOf(k)] ?? "" : ""]));
        if (v.lastChecked) v.lastChecked = toDate(v.lastChecked, read.date1904) || "";
        try { const row = cleanService(v, { by: me.name, today }), same = list.find((x) => norm(x.name) === norm(row.name) && x.area === row.area), twice = `${norm(row.name)}|${row.area}`;
          if (inFile.has(twice)) return { row: r.n, name: row.name, status: "problem", why: "This service is already higher up in the file." };
          inFile.add(twice); return { row: r.n, name: row.name, status: same ? "existing" : "new", service: row, id: same?.id }; }
        catch (e) { return { row: r.n, name: v.name, status: "problem", why: e.message }; }
      });
      const matched = read.headings.map((h, i) => ({ heading: h, field: FIELDS.services.find((f) => f[0] === mapping[i])?.[1] ?? "" }));
      if (b.op === "import-check") return { rows: rows.map(({ service, ...x }) => x), matched };
      let added = 0, updated = 0;
      for (const x of rows) if (x.status === "new") { list.push(x.service); added++; } else if (x.status === "existing") { Object.assign(list.find((s) => s.id === x.id), { ...x.service, id: x.id }); updated++; }
      log(`Imported services from the spreadsheet "${name}": ${added} added, ${updated} updated, ${rows.length - added - updated} skipped`); save();
      return { added, updated, skipped: rows.length - added - updated };
    }
    bad("Unknown change.");
  },
  // Settings → Get support links. The list is public, so it holds no staff names: who changed what is in the access log.
  "GET /api/support-links": () => ({ links: store._supportLinks }),
  "POST /api/support-links": (_, b, __, me) => {
    const { links, said } = editLinks(store._supportLinks, b, todayIso());
    store._supportLinks = links;
    (store._accessLog ??= []).push({ at: new Date().toISOString(), who: me.name, role: me.role, residentId: "", resident: "", keyWorker: "", what: `${said} (Settings → Get support links)` });
    save(); return { links };
  },
  "GET /api/session-help": () => sessionHelp(),
  "POST /api/session-help": (_, b, __, me) => {
    const at = new Date().toISOString(), today = todayIso(), who = { by: me.name, at, today }, cards = store._sessionCards;
    const done = (what) => { (store._accessLog ??= []).push({ at, who: me.name, role: me.role, residentId: "", resident: "", keyWorker: "", what: `${what} in Settings` }); save(); return sessionHelp(); };
    // seen: when the copy on their screen was last changed, so two managers never save over each other.
    const fresh = (old) => { if ((b.seen ?? "") !== (old.changedAt ?? "")) throw Object.assign(new Error(`${old.changedBy} changed this after you opened it. Copy anything you need, reload the page and try again.`), { status: 409 }); };
    const signedFor = (x) => (stateOf(x, today) === "missing" ? "not approved" : `owner ${x.owner}, review by ${x.reviewBy}`);
    if (b.op === "guidance") {
      fresh(store._guidance);
      store._guidance = cleanGuidance(b.guidance, { old: store._guidance, ...who });
      return done(`Changed the safeguarding guidance and contacts (${signedFor(store._guidance)})`);
    }
    if (b.op === "add") {
      if (cards.length >= CARD_MAX) bad(`There is room for ${CARD_MAX} activities. Change one you no longer use.`);
      const row = cleanCard(b.card, who); cards.push(row);
      return done(`Added the session activity ${row.title} (${signedFor(row)})`);
    }
    const old = cards.find((x) => x.id === b.id) ?? bad("That activity is not in the list.");
    fresh(old);
    if (b.op === "save") { Object.assign(old, cleanCard(b.card, { old, ...who })); return done(`Changed the session activity ${old.title} (${signedFor(old)})`); }
    if (b.op === "switch") { Object.assign(old, { on: b.on === true, changedBy: me.name, changedAt: at }); return done(`Turned ${old.on ? "on" : "off"} the session activity ${old.title}`); }
    if (b.op === "restore") {
      const first = SEED_CARDS.find((x) => x.id === old.id) ?? bad("This activity was added here, so there are no first words to put back.");
      Object.assign(old, first, { on: old.on, changedBy: me.name, changedAt: at }); // the owner approved the other words, so approval goes too
      return done(`Put back the first words of the session activity ${old.title} (not approved)`);
    }
    bad("Unknown change.");
  },
  "POST /api/assign": (r, b, _, me) => {
    const s = state(r.id), e = assignOp(store._staff, (s.keyWorkers ??= []), b, me, r.worker);
    if (!e.from && r.workerWas) e.from = r.workerWas; // the history says who it was, e.g. someone who has left
    setWorkers(); save(); return e;
  },
  "POST /api/archive": (r, b) => { archive(state(r.id), r, b, todayIso()); for (const k of Object.keys(store._provDrafts ?? {})) if (k.startsWith(`${r.id}|`)) delete store._provDrafts[k]; /* unfinished provider forms: the signed PDFs stay */ endTenant(r.id); save(); return { ok: true }; },
  "POST /api/unarchive": (r, b) => { unarchive(state(r.id), r, propOf(r), current(), b); save(); return { ok: true }; },
  "POST /api/residents": (_, b) => { askSameName(b); return { id: createResident(b).id }; },
  // Bulk import from a spreadsheet (sheetimport.js): read (match columns), check (nothing saved), run. The file comes with each step; nothing is kept.
  // Admins import anything; managers and auditors only residents, as they add residents one at a time too. OK rows go through the same
  // routes as adding one person, so every check still applies. Nothing is ever deleted.
  "POST /api/import": async (_, b, __, me) => {
    const kind = String(b.kind ?? "");
    if (!KINDS.includes(kind)) bad("Pick what to import: properties, residents or staff.");
    if (kind !== "residents" && me.role !== "admin") throw Object.assign(new Error("Only an admin can import properties or staff."), { status: 403 });
    const name = String(b.name ?? "").slice(0, 120), read = readSheet(Buffer.from(String(b.data ?? ""), "base64"), name, b.sheet);
    const maps = ((store._importMaps ??= {})[kind] ??= {}); // how each heading was matched last time, for next time
    if (b.op === "read") {
      const { mapping, unplaced } = autoMatch(kind, read.headings, maps);
      let out = { mapping, suggested: [] }, aiNote = "";
      // Only the headings code could not place, with at most 3 example values each, ever go to the assistant.
      if (unplaced.length) try { out = takeSuggestions(kind, mapping, unplaced, (await ask("COLUMNS", columnsForAi(kind, read, unplaced))).matches); } catch { aiNote = "The assistant could not suggest matches this time. Pick them yourself."; }
      return { sheets: read.sheets, sheet: read.sheet, date1904: read.date1904, rows: read.rows.length, headings: read.headings, examples: read.headings.map((_, i) => examples(read, i)), ...out, aiNote,
        fields: FIELDS[kind].map(([key, label, required]) => ({ key, label, required })) };
    }
    const mapping = read.headings.map((_, i) => (FIELDS[kind].some((f) => f[0] === b.mapping?.[i]) ? b.mapping[i] : ""));
    if (new Set(mapping.filter(Boolean)).size !== mapping.filter(Boolean).length) bad("Two columns are matched to the same Pathway field. Pick one of them.");
    read.headings.forEach((h, i) => (maps[norm(h)] = mapping[i]));
    const checked = checkRows(kind, read, mapping, { properties: db.properties, current: current(), staff: store._staff, accounts: store._accounts, formSets: formSets().sets, today: todayIso() });
    save();
    if (b.op !== "run") return checked;
    const results = [], temps = [], did = (r, outcome, why = "") => results.push({ row: r.row, name: r.label ?? "", outcome, why });
    const one = (r) => {
      if (r.status === "existing" && !b.update) return did(r, "skipped", "Already there. You chose to leave these as they are.");
      if (r.status === "existing" && !r.change) return did(r, "skipped", "Already there, with nothing new to change.");
      try {
        if (kind === "properties") routes["POST /api/properties"](null, r.data);
        if (kind === "residents" && r.status === "existing") routes["POST /api/assign"](residents.find((x) => x.id === r.data.id), { worker: r.data.worker, reason: "Spreadsheet import" }, null, me);
        if (kind === "residents" && r.status === "new") createResident(r.data, true); // an unknown key worker: "No key worker yet" (row warning)
        if (kind === "staff") {
          routes["POST /api/staff"](null, r.data, null, me);
          // A new sign-in works as for one person: a one-time temporary password, shown once to the admin; they choose their own at first sign-in.
          if (r.data.username) temps.push({ name: r.data.name, username: r.data.username, temp: routes["POST /api/account"](null, { name: r.data.name, username: r.data.username }, null, me).temp });
        }
        did(r, r.status === "existing" ? "updated" : "added", r.change ?? "");
      } catch (e) { did(r, "skipped", e.message); }
    };
    for (const r of checked.rows) if (r.status === "problem") did(r, "skipped", r.reasons.join(" "));
    // Staff: a manager may be further down the file, so add in rounds until nobody else can be added.
    for (let todo = checked.rows.filter((r) => r.status !== "problem"); todo.length;) {
      const ready = kind === "staff" ? todo.filter((r) => !r.data.manager || store._staff.some((s) => s.name === r.data.manager)) : todo;
      if (!ready.length) { todo.forEach((r) => did(r, "skipped", `${r.data.manager} was not added, so cannot be their manager.`)); break; }
      ready.forEach(one);
      todo = todo.filter((r) => !ready.includes(r));
    }
    const counts = Object.fromEntries(["added", "updated", "skipped"].map((k) => [k, results.filter((x) => x.outcome === k).length]));
    (store._accessLog ??= []).push({ at: new Date().toISOString(), who: me.name, role: me.role, residentId: "", resident: "", keyWorker: "",
      what: `Imported ${kind} from the spreadsheet "${name}"${read.sheet ? ` (sheet ${read.sheet})` : ""}: ${counts.added} added, ${counts.updated} updated, ${counts.skipped} skipped` });
    save();
    return { results: results.sort((x, y) => x.row - y.row), counts, temps };
  },
  // Import from RoomMatch (roommatch.js): a residents export, RMS support logs and documents, matched and checked (op "check": nothing saved),
  // then saved (op "run") through the same create and upload routes as one at a time. Nothing is deleted or overwritten; a second run skips what is there.
  // Admins, managers and auditors, as for importing residents (managers file only into tenants they can see). Never the AI, except "Read forms with AI" once the DPIA is signed off.
  "POST /api/roommatch": async (_, b, __, me) => {
    const arr = (x) => (Array.isArray(x) ? x : []);
    if (b.op === "readforms") {
      if (!store._settings.dpiaSignedOff) bad("Reading forms with AI is off until the DPIA is signed off. An admin records that in Settings.");
      const r = residents.find((x) => x.id === b.rid);
      if (!r || !me.see(r)) throw Object.assign(new Error(NOT_YOURS), { status: 403 });
      const files = allProofs(r).filter((p) => p.source === RM_SOURCE && ["needs", "risk", "plan"].includes(p.folder) && !p.staff && ["application/pdf", "image/png", "image/jpeg"].includes(p.type)).slice(0, MAX_FORMS)
        .map((p) => ({ kind: p.folder, name: p.name, type: p.type, data: readFileSync(join(PROOF_DIR(r.id), p.file)).toString("base64") }));
      if (!files.length) bad(`${r.name} has no imported needs assessment, risk assessment or support plan to read.`);
      await routes["POST /api/forms"](r, { files });
      return { ok: true, rid: r.id };
    }
    // The residents export: read, matched and checked by the spreadsheet import (sheetimport.js). Unknown headings stay unmatched: no AI here.
    const people = residents.filter((r) => me.see(r)).map((r) => ({ key: `r:${r.id}`, name: r.name, rmId: state(r.id).roomMatchId ?? "", room: r.room, roomName: r.roomName, status: "existing", formSet: r.formSet ?? "" }));
    if (b.residents?.data) {
      const read = readSheet(Buffer.from(String(b.residents.data), "base64"), String(b.residents.name ?? "").slice(0, 120));
      // A RoomMatch ID column ("Tenant ID") is kept for matching the notes, never taken as the name.
      const idCol = read.headings.findIndex((h) => /^(tenant|resident|client|customer|roommatch|rm)?(id|ref|reference|no|number)$/.test(norm(h)));
      const { mapping } = autoMatch("residents", read.headings, { ...store._importMaps?.residents, ...(idCol >= 0 && { [norm(read.headings[idCol])]: "" }) });
      const checked = checkRows("residents", read, mapping, { properties: db.properties, current: current(), staff: store._staff, accounts: store._accounts, formSets: formSets().sets, today: todayIso() });
      for (const row of checked.rows) {
        const rmId = idCol >= 0 ? read.rows.find((x) => x.n === row.row)?.cells[idCol] ?? "" : "", old = row.status === "existing" && people.find((x) => x.key === `r:${row.data.id}`);
        if (old) { Object.assign(old, { fromExport: true, rmId: old.rmId || rmId, label: `${row.label} (row ${row.row})` }); continue; }
        const why = row.status === "existing" ? ["Already on Pathway, in a caseload you cannot see."] : row.reasons;
        people.push({ key: `n:${row.row}`, name: row.values.name || `Row ${row.row}`, rmId, room: row.values.room, status: why.length ? "problem" : "new", fromExport: true, label: `${row.label || row.values.name} (row ${row.row})`, problems: [...why, ...(row.warnings ?? [])], data: row.data, formSet: db.properties.find((x) => x.id === row.data?.propertyId)?.formSet ?? "" });
      }
    }
    const text = (f) => textFrom(Buffer.from(String(f.data ?? ""), "base64"));
    const logs = readLogs(arr(b.logs).map((f) => ({ name: String(f.name ?? "log.csv").slice(-120), text: text(f), for: String(f.for ?? "") })));
    const docs = readDocs(arr(b.docs));
    for (const d of docs) if (d.data) d.hit = await spot(d, 3); // the first pages are enough, and there can be hundreds
    const live = (key) => residents.find((r) => `r:${r.id}` === key);
    const onFile = Object.fromEntries(people.filter((p) => p.status === "existing").map((p) => [p.key, allNotes(live(p.key))]));
    const docsOnFile = Object.fromEntries(people.filter((p) => p.status === "existing").map((p) => [p.key, allProofs(live(p.key)).map((x) => x.sha256).filter(Boolean)]));
    const assign = Object.fromEntries(Object.entries(b.assign ?? {}).filter(([, v]) => people.some((p) => p.key === v)));
    const plan = planImport({ people, logs: logs.rows, docs, assign, onFile, docsOnFile, sha: (d) => sha256(Buffer.from(d.data, "base64")) });
    const lean = (x) => { const { data, ...rest } = x; return rest; };
    const choices = people.filter((p) => p.status !== "problem").map((p) => ({ key: p.key, label: p.fromExport && p.status === "new" ? `${p.name} (new, from the export)` : `${p.name}${p.roomName ? `, ${p.roomName}` : ""}` }));
    if (b.op !== "run") return { ...plan, rows: plan.rows.map((r) => ({ ...r, items: r.items.map(lean) })), unplaced: plan.unplaced.map(lean), errors: logs.errors, choices, dpia: !!store._settings.dpiaSignedOff };
    if (logs.errors.length) bad(`Fix these first: ${logs.errors.join(" ")}`);
    const at = new Date().toISOString(), results = [], touched = [], did = (who, what, outcome, why = "") => results.push({ resident: who, item: what, outcome, why });
    const itemName = (x) => (x.line ? `Note: ${x.file} row ${x.line} (${x.date || x.rms.supportDate}, ${x.rms.supportType || "no type"})` : `Document: ${x.hint ? `${x.hint}/` : ""}${x.name}`);
    for (const row of plan.rows) {
      const p = people.find((x) => x.key === row.key);
      let r = live(row.key);
      if (!r && p.status === "new") try { r = createResident(p.data, true); did(r.name, "Account", "added", `${r.roomName}, ${r.property}`); } catch (e) { did(p.name, "Account", "skipped", e.message); }
      else if (!r) did(p.name, "Account", "skipped", p.problems.join(" "));
      else if (p.fromExport) did(r.name, "Account", "skipped", "Already on Pathway: left as it is.");
      if (!r) { row.items.forEach((x) => did(p.name, itemName(x), "skipped", "Their account could not be made.")); continue; }
      const s = state(r.id);
      if (p.rmId && !s.roomMatchId) s.roomMatchId = p.rmId; // so the next import matches by ID
      let notes = 0, files = 0;
      for (const x of row.items) {
        if (x.action !== "import") { did(r.name, itemName(x), "skipped", x.why); continue; }
        try {
          if (x.line) { s.notes.push(importedNote(x, me.name, at)); notes++; }
          else { const proof = fileProof(r, { by: me.name, name: x.name, type: x.type, data: x.data, folder: x.folder, checked: true }, x.hit); proof.source = RM_SOURCE; files++; }
          did(r.name, itemName(x), "added", x.line ? "" : `Filed in ${folderName(x.folder, r.formSet)}`);
        } catch (e) { did(r.name, itemName(x), "skipped", e.message); }
      }
      touched.push({ id: r.id, name: r.name, notes, files, forms: row.items.some((x) => !x.line && x.action === "import" && ["needs", "risk", "plan"].includes(x.folder)) });
      (store._accessLog ??= []).push({ at, who: me.name, role: me.role, residentId: r.id, resident: r.name, keyWorker: r.worker ?? "", what: `Imported from RoomMatch: ${notes} past note${notes === 1 ? "" : "s"} and ${files} document${files === 1 ? "" : "s"}` });
    }
    plan.unplaced.forEach((x) => did("", itemName(x), "skipped", "No resident matched. Pick one under Unplaced, then import again."));
    const counts = Object.fromEntries(["added", "skipped"].map((k) => [k, results.filter((x) => x.outcome === k).length]));
    (store._accessLog ??= []).push({ at, who: me.name, role: me.role, residentId: "", resident: "", keyWorker: "",
      what: `Imported from RoomMatch (${[b.residents?.name, ...arr(b.logs).map((f) => f.name), ...arr(b.docs).map((f) => f.name)].filter(Boolean).map((n) => String(n).slice(0, 80)).join(", ")}): ${counts.added} added, ${counts.skipped} skipped` });
    save();
    return { results, counts, at, residents: touched, dpia: !!store._settings.dpiaSignedOff };
  },
  // Add resident from the forms, step 2: the AI reads them and code checks them. The files wait here until the worker saves.
  // Drop-anything sorter: the AI suggests whose file, which folder and a name. Nothing is stored until the worker files it through /api/proofs.
  "POST /api/sort": async (_, b, __, me) => {
    const f = b.file ?? {}, name = String(f.name ?? "file").slice(-120);
    if (!["application/pdf", "image/png", "image/jpeg", "image/webp", DOCX].includes(f.type)) bad(`${name}: upload a PDF, a Word file (.docx), or a PNG, JPEG or WebP image.`);
    if (typeof f.data !== "string" || f.data.length * 0.75 > 10e6) bad(`${name} is over 10 MB.`);
    const people = current().filter((r) => me.see(r)), hit = await spot({ ...f, name });
    // The AI can't open a Word file, so it is not sent: the form is known from its words, and the worker picks whose it is.
    if (f.type === DOCX) return checkSort({ reason: "A Word file. Pick who it belongs to.", warnings: [] }, { name }, people, todayIso(), hit);
    const ai = await ask("SORT", `RESIDENTS: ${people.map((r) => r.name).join("; ")}\nFORM CODES: ${allCodes()}\nFILE NAME: ${name}`, [{ type: f.type, data: f.data }]);
    return checkSort(ai, { name }, people, todayIso(), hit);
  },
  "POST /api/intake/read": async (_, b) => {
    checkUpload(b.files);
    for (const [k, v] of intakes) if (Date.now() - v.at > 36e5) intakes.delete(k);
    const token = randomUUID(), files = b.files.map((f) => ({ kind: typeOf(f.kind) ?? "", name: String(f.name ?? "form").slice(-120), type: f.type, data: f.data }));
    for (const f of files) f.hit = await spot(f);
    notShared(files);
    const intake = { at: Date.now(), files, read: null, checks: null };
    intakes.set(token, intake);
    try {
      intake.read = await ask("READDOCS", `NEW RESIDENT: nothing on file yet. Take every detail from the forms.\nFORM CODES: ${allCodes()}\nUploads, in order: ${files.map((f) => f.name).join(", ")}.`, files);
      settleRead(intake.files, intake.read);
      intake.checks = checkRead(intake.read, todayIso());
      return { token, fields: prefill(intake.read), ...intake.checks, documents: intake.read.documents };
    } catch (e) {
      console.error(e);
      return { token, error: "The AI could not read the forms. Fill in the details by hand: your files are kept and will be filed when you save." };
    }
  },
  // Step 5: the worker has checked every field. Creates the resident (room cap applies), files the forms, records the move-in baseline.
  "POST /api/intake/save": (_, b, __, me) => {
    // Guided path: the signed guided risk assessment stands in for uploaded forms.
    const g = b.guided && signedGuided(b.guided, me);
    const intake = g ? null : intakes.get(String(b.token ?? ""));
    if (g) Object.assign(b, { risks: g.risks, goals: g.goals, needs: g.needs || b.needs });
    else checkSave(intake);
    const risks = Array.isArray(b.risks) ? b.risks : [], goals = (Array.isArray(b.goals) ? b.goals : []).map((g) => ({ text: String(g.text ?? "").trim().slice(0, 300), risk: String(g.risk ?? "").slice(0, 60) })).filter((g) => g.text);
    for (const k of risks) {
      if (!String(k.name ?? "").trim()) bad("Each risk needs a name.");
      if (!Number.isInteger(Number(k.score)) || k.score === "" || k.score < 1 || k.score > 10) bad(`${k.name}: give a score from 1 to 10.`);
    }
    askSameName(b);
    const r = createResident({ ...b, risks: risks.map((k) => `${String(k.name).trim()}: ${Number(k.score)}`).join("\n"), plan: goals.map((g) => g.text).join(" ").slice(0, 1000) });
    const date = todayIso(), files = g ? [] : fileForms(join(DATA, "uploads", r.id), intake.files, date);
    const planDate = intake?.read?.documents.find((d) => d.type === "risk")?.date || date, s = state(r.id);
    s.baseline = r.risks.map((k) => ({ ...k }));
    s.assessments = [g ? { ...g, guided: { ...g.guided, set: r.formSet ?? "" } } : { date, files, problems: intake.checks?.problems.length ?? 0, goals,
      risks: risks.map((k) => ({ name: String(k.name).trim(), score: Number(k.score), ...(k.original && { original: String(k.original).slice(0, 40) }), plan: String(k.plan ?? "").trim() ? planDate : null, planText: String(k.plan ?? "").trim().slice(0, 300) })) }];
    applyForms(r);
    if (g) delete store._guided?.[String(b.guided.draftId ?? "")];
    save();
    intakes.delete(String(b.token));
    return { id: r.id };
  },
  // Change the risk assessment between reviews (public/riskedit.js). Check shows what would change, Save keeps a new version.
  // Nothing is overwritten: each save is a new dated version with who and why; the old ones stay readable.
  "POST /api/risks/check": (r, b) => {
    const before = riskBase(r), e = checkEdit(before, b.risks, b.reason);
    if (e.problems.length) bad(e.problems[0]);
    return { changes: e.changes, alerts: e.alerts, roadmap: riskRoadmap(r, before, e.risks).changed };
  },
  "POST /api/risks/save": (r, b, _, me) => {
    const s = state(r.id), before = riskBase(r), e = checkEdit(before, b.risks, b.reason), reason = String(b.reason).trim().slice(0, 300);
    if (e.problems.length) bad(e.problems[0]);
    if (e.alerts.length && b.managerTold !== true) bad("Tick that you will follow Valor's safeguarding procedure and tell your manager today.");
    const from = b.from && riskSuggest(r).find((x) => x.key === b.from), at = new Date().toISOString(), date = todayIso(), last = s.assessments?.at(-1);
    s.baseline ??= r.risks;
    (s.assessments ??= []).push({ date, at, by: me.name, role: me.role, edit: true, reason, changes: e.changes, files: [], problems: 0, riskForm: true,
      goals: last?.goals ?? r.goals ?? [], ...(last?.needs && { needs: last.needs }), risks: e.risks, ...(e.alerts.length && { alerts: e.alerts, managerTold: true }), ...(from && { from: { noteId: from.noteId, date: from.date, area: from.area } }) });
    if (e.alerts.length) tellManager(r, "risk", "Risk assessment", `${e.alerts.join(" ")} Why: ${reason}`, me.name); // goes on the manager's list as an Urgent item
    applyForms(r);
    riskLog(me, r, "risk-edit", `Risk assessment version ${s.assessments.length}: ${e.changes.join(" ")} Why: ${reason}`, e.alerts.length ? `saved; ${me.name} ticked to follow the safeguarding procedure and tell their manager` : "saved");
    if (from) { (s.riskHandled ??= []).push({ area: from.area, date: from.date, noteId: from.noteId, action: "accepted", by: me.name, at }); riskLog(me, r, "risk-accepted", `Possible risk ${from.area} from the session on ${from.date}`, "added to the assessment"); }
    const map = riskRoadmap(r, before, e.risks), plan = s.roadmap;
    if (map.changed.length && b.roadmap === "accept") {
      const version = (plan.versions ??= []).push({ version: plan.versions.length + 1, weeks: plan.weeks, until: at, by: me.name, reason: `Risk assessment changed: ${reason}`, via: "risk change" }) + 1;
      plan.weeks = map.weeks;
      (plan.riskUpdates ??= []).push({ date, at, by: me.name, reason, changed: map.changed, version });
      riskLog(me, r, "roadmap-updated", `Weeks ${map.changed.map((c) => c.week).join(", ")} re-suggested after the risk change`, "accepted");
    } else if (map.changed.length) riskLog(me, r, "roadmap-updated", `Weeks ${map.changed.map((c) => c.week).join(", ")} could change after the risk change`, "kept as it was");
    save();
    return { ok: true, version: s.assessments.length, roadmap: b.roadmap === "accept" ? map.changed : [] };
  },
  // "Not now" on a suggested risk: needs a reason, hides that area's suggestions up to that session. The assessment does not change.
  "POST /api/risks/dismiss": (r, b, _, me) => {
    const s = state(r.id), x = riskSuggest(r).find((y) => y.key === b.key), reason = String(b.reason ?? "").trim().slice(0, 300);
    if (!x) bad("That suggestion is no longer showing.");
    if (!reason) bad("Say why not now, in one line.");
    (s.riskHandled ??= []).push({ area: x.area, date: x.date, noteId: x.noteId, action: "not now", reason, by: me.name, at: new Date().toISOString() });
    riskLog(me, r, "risk-not-now", `Possible risk ${x.name} from the session on ${x.date}. Why: ${reason}`, "not added");
    save();
    return { ok: true };
  },
  // Guided risk assessment (public/riskq.js). Drafts are kept per worker so they can stop and come back; nothing counts until signed.
  "POST /api/guided/list": (r, _, __, me) => Object.entries(store._guided ?? {}).filter(([, d]) => d.owner === me.name && d.residentId === (r?.id ?? "")).map(([draftId, d]) => ({ draftId, ...d })),
  "POST /api/guided/save": (r, b, _, me) => {
    const draftId = b.draftId ? String(b.draftId) : randomUUID(), old = store._guided?.[draftId];
    if (b.draftId && old?.owner !== me.name) bad("This draft was signed or removed. Start a new one.");
    const data = b.data && typeof b.data === "object" ? b.data : {};
    if (JSON.stringify(data).length > 3e5) bad("This draft is too long to save.");
    const at = new Date().toISOString();
    (store._guided ??= {})[draftId] = { owner: me.name, residentId: r?.id ?? "", label: String(b.label ?? "").slice(0, 80), at, data };
    save();
    return { draftId, at };
  },
  "POST /api/guided/discard": (_, b, __, me) => { if (store._guided?.[b.draftId]?.owner === me.name) { delete store._guided[b.draftId]; save(); } return { ok: true }; },
  "POST /api/guided/questions": async (_, b) => {
    const list = flagged(b.answers);
    if (!list.length) return { questions: [] };
    const ai = await ask("RISKQ", `FLAGGED: ${list.map((a) => `${a.id} = ${a.name}`).join(", ")}\nSET QUESTIONS: ${list.map((a) => a.deeper.join(" ")).join(" ")}\nANSWERS:\n${answersText(b.answers)}`);
    // At most one optional extra question per area.
    return { questions: list.map((a) => ai.questions.find((q) => q.area === a.id && String(q.text ?? "").trim())).filter(Boolean).map((q) => ({ area: q.area, text: String(q.text).trim().slice(0, 300) })) };
  },
  "POST /api/guided/draft": async (_, b) => {
    const missing = unrated(b.answers);
    if (missing.length) bad(`Give ${missing[0].name} a rating from 1 to 10 first.`);
    const list = flagged(b.answers);
    const high = highRisks(b.answers);
    const ai = list.length ? await ask("RISKDRAFT", `FLAGGED: ${list.map((a) => `${a.id} = ${a.name}`).join(", ")}\nSCORED 5 OR MORE, highest first (each needs a plan and at least one goal): ${high.map((a) => `${a.id} = ${a.name} (${a.score})`).join(", ") || "none"}\nANSWERS:\n${answersText(b.answers)}`) : {};
    return checkDraft(ai, b.answers);
  },
  // An existing tenant (e.g. at review): the signed forms are filed like uploaded ones, and a new plan starts.
  "POST /api/guided/sign": (r, b, _, me) => {
    const s = state(r.id), a = signedGuided(b, me);
    s.baseline ??= r.risks;
    (s.assessments ??= []).push({ ...a, guided: { ...a.guided, set: r.formSet ?? "" } });
    applyForms(r);
    archivePlan(r);
    delete store._guided?.[String(b.draftId ?? "")];
    save();
    return { ok: true };
  },
  // Upload signed forms from any provider (PDF or photo). The AI decides what each one is from its content, code checks it, the worker confirms.
  "POST /api/forms": async (r, b) => {
    const files = (Array.isArray(b.files) ? b.files : []).map((f) => ({ kind: typeOf(f.kind, r.formSet ?? "") ?? "", name: String(f.name ?? "form").slice(-120), type: f.type, data: f.data }));
    if (!files.length || files.length > MAX_FORMS) bad(`Choose one to ${MAX_FORMS} forms to upload.`);
    for (const f of files) {
      if (!["application/pdf", "image/png", "image/jpeg"].includes(f.type)) bad(`${f.name}: upload a PDF, or a PNG or JPEG photo.`);
      if (typeof f.data !== "string" || f.data.length * 0.75 > 10e6) bad(`${f.name} is over 10 MB.`);
      f.hit = await spot(f);
    }
    notShared(files, r.formSet);
    // The real model sees only the name and move-in on file, so it cannot copy scores from the file instead of the forms.
    const onFile = { name: r.name, moveIn: r.moveIn, ...(MOCK && { risks: r.risks }) };
    // Could not be read: remembered, so Today says so until the forms are read or a newer assessment is on file.
    const read = await ask("READDOCS", `ON FILE: ${JSON.stringify(onFile)}\nFORM CODES: ${codesLine(r.formSet)}\nUploads, in order: ${files.map((f) => f.name).join(", ")}.`, files)
      .catch((e) => { state(r.id).formsUnread = { date: todayIso(), names: files.map((f) => f.name) }; save(); throw e; });
    settleRead(files, read, r.formSet ?? "");
    const date = todayIso(), s = state(r.id);
    s.formsUnread = null;
    s.pendingForms = { date, files: fileForms(join(DATA, "uploads", r.id), files, date), read, ...checkForms(read, r, date) };
    save();
    return s.pendingForms;
  },
  "POST /api/forms/confirm": (r, b) => {
    const s = state(r.id), p = s.pendingForms;
    if (!p) bad("There are no uploaded forms waiting.");
    if (!b.discard) {
      if (p.blocked) bad("These forms are not for this resident, so they cannot be used.");
      const planDate = p.read.documents.find((d) => d.type === "risk")?.date || p.date;
      s.baseline ??= r.risks;
      // Only the forms uploaded replace what is on file: a support plan on its own keeps the risks, and the reverse.
      const has = (t) => p.read.documents.some((d) => savedType(d.type ?? d.kind) === t), last = s.assessments?.at(-1);
      (s.assessments ??= []).push({
        date: p.date, files: p.files, problems: p.problems.length, riskForm: has("risk"), goals: has("plan") ? p.read.goals : last?.goals ?? r.goals ?? [],
        risks: has("risk") ? p.read.risks.filter((k) => Number.isInteger(k.score) && k.score >= 1 && k.score <= 10)
          .map((k) => ({ name: k.name, score: k.score, ...(k.original && { original: k.original }), plan: k.plan.trim() ? planDate : null, planText: k.plan.trim() })) : last?.risks ?? r.risks,
      });
      applyForms(r);
      if (p.files.some((f) => ["risk", "plan"].includes(savedType(f.kind)))) archivePlan(r); // new review forms start a new plan
    }
    s.pendingForms = null;
    save();
    return { ok: true };
  },
  // Start of a session: the server stamps the day and time. Starting again keeps the first stamp.
  // A worker starts sessions in their own name. A manager or admin may start one for a cover worker they manage, who can then see this tenant while it is open.
  "POST /api/start": (r, b, _, me) => {
    const s = state(r.id), w = String(b.worker ?? "").trim();
    const worker = me.role !== "worker" && store._staff.some((x) => x.name === w && x.role === "worker") && me.see({ worker: w }) ? w : me.name;
    // Started on a phone with no signal: its start time counts, if it is inside the last 48 hours (never in the future).
    const off = b.startedAt && offlineStamp(Date.parse(b.startedAt), new Date(Date.now() - SESSION_RULES.lateEntryHours * 36e5).toISOString()), startedAt = off || new Date().toISOString();
    // The UK day, not the UTC one: from midnight to 1am in summer the UTC date is still yesterday.
    s.session ??= { date: ukDay(startedAt), startedAt, worker, signWithinMins: SESSION_RULES.signWithinMins, ...(off && { offline: true }) };
    save();
    return s.session;
  },
  // End of a session (Finish session on the In the session screen): the server stamps the time. Finishing again moves it on.
  // Finished with no signal: the phone's time counts, if it falls inside the session (offlineStamp).
  "POST /api/session-end": (r, b) => {
    const s = state(r.id);
    if (!s.session) bad("There is no open session to finish.");
    s.session.endedAt = (b.endedAt && offlineStamp(Number(b.endedAt), s.session.startedAt)) || new Date().toISOString();
    save();
    return s.session;
  },
  // After 48 hours the normal note is closed: the session is recorded as a LATE ENTRY, dated today, with the reason.
  "POST /api/late-session": (r, b) => {
    const s = state(r.id), text = String(b.text || "").trim(), reason = String(b.reason || "").trim(), author = String(b.author || "").trim();
    if (!s.session) bad("There is no session waiting for a note.");
    if (canWriteNote(s.session.startedAt)) bad("This session is still inside 48 hours: write the normal note.");
    if (!text || !reason || !author) bad("A late entry needs what happened, the reason it is late and your name.");
    const today = todayIso();
    s.notes.push({ date: s.session.date, created: today, createdAt: new Date().toISOString(), ...signed(author, s.session), worker: author, contact: "In person", title: "Late entry",
      lateEntry: true, lateReason: reason, followUps: [], ...(s.prep && { prepUsed: usedPrep(s.prep, { open: openItems(view(r)), first: r.name.split(" ")[0] }) }),
      text: `LATE ENTRY – written ${today} by ${author}. Relates to the session on ${s.session.date}. ${text} Reason it is late: ${reason}.` });
    s.session = s.draft = s.prep = s.typing = null;
    save();
    return { ok: true };
  },
  // A paper session sheet typed up later (public/paper.js): a LATE ENTRY for the real session date, written today, by the signed-in worker.
  "POST /api/paper-entry": (r, b, _, me) => {
    const s = state(r.id), text = String(b.text || "").trim().slice(0, 8000), date = String(b.date || ""), today = todayIso();
    if (!isDate(date) || date > today) bad("Give the date of the visit on the paper sheet. It can't be in the future.");
    if (!text) bad("Type up what the paper sheet says.");
    s.notes.push({ date, created: today, createdAt: new Date().toISOString(), ...signed(me.name), worker: me.name, contact: "In person", title: "Late entry (paper sheet)",
      lateEntry: true, lateReason: PAPER_REASON, paper: true, followUps: [],
      text: `LATE ENTRY – written ${today} by ${me.name}. Relates to the session on ${date}. ${text} Reason it is late: ${PAPER_REASON}.` });
    save();
    return { ok: true };
  },
  // A session started by mistake: closed with a reason and the name of who cancelled it. Logged, never deleted.
  "POST /api/cancel-session": (r, b) => {
    const s = state(r.id), reason = String(b.reason || "").trim().slice(0, 300), by = String(b.by || "").trim().slice(0, 80);
    if (!s.session) bad("There is no session to cancel.");
    if (!reason || !by) bad("Give the reason and your name.");
    (s.cancelled ??= []).push({ date: s.session.date, startedAt: s.session.startedAt, worker: s.session.worker, by, reason, at: new Date().toISOString(), hadDraft: !!s.draft });
    s.session = s.draft = s.prep = s.typing = null;
    save();
    return { ok: true };
  },
  // Welfare check: the taps and short boxes, written up by the AI as one short paragraph (about 60 to 120 words) from only those answers.
  // Plain facts ("Jordan was eating well.") come up again and again, so only a write-up that is mostly copied is refused.
  "POST /api/welfare/draft": async (r, b) => {
    const w = welfareInput(b), notes = allNotes(r);
    const input = `${context(r)}\n\nWELFARE CHECK ANSWERS (use only these):\n${welfareAnswers({ ...w, date: todayIso() }, r.name.split(" ")[0])}\nNext session confirmed: ${w.next}.`;
    let { line } = await ask("WELFARE", input);
    let repeated = mostlyRepeated(line, notes);
    if (repeated) ({ line } = await ask("WELFARE", `${input}\nDO NOT REPEAT THIS SENTENCE FROM AN EARLIER NOTE, use different words: "${repeated}"`));
    repeated = mostlyRepeated(line, notes);
    return { line, repeated, same: sameLine(sameAsLast(w, notes)), worries: welfareWorries(w, line) };
  },
  "POST /api/welfare": (r, b) => {
    const w = welfareInput(b), line = String(b.line || "").trim().slice(0, 1500), by = String(b.signedBy || "").trim();
    if (!line) bad("Add the write-up for the note.");
    if (!by) bad("Add your name to sign.");
    const worries = welfareWorries(w, line), sgWhy = String(b.sgWhy ?? "").trim().slice(0, 300);
    if (worries.length && !sgWhy) bad(`This was written: "${worries[0]}" If it is a concern, change the safeguarding check to "Yes, I have a concern". If it isn't, say why in the box above your name.`);
    const repeated = mostlyRepeated(line, allNotes(r));
    if (repeated) bad(`This sentence is already in an earlier note: "${repeated}" Write what was different this time.`);
    const today = todayIso(), noteId = nextNoteId(r);
    const text = `Welfare check. ${line} Presented: ${w.how}. Safeguarding check: ${w.safeguarding === "concern" ? `concern raised: ${w.safeguardingNote}` : `no concerns today${worries.length ? ` (looked at: "${worries[0].replace(/["“”]/g, "'")}" Not a concern: ${sgWhy.replace(/[.\s]+$/, "")})` : ""}`}. Next step: next session ${w.next}, ${by}.`;
    const managerTold = w.safeguarding === "concern" ? tellManager(r, noteId, "Welfare Check", w.safeguardingNote, by) : null;
    state(r.id).notes.push({ date: today, created: today, createdAt: new Date().toISOString(), ...signed(by), worker: by, contact: w.mode, supportType: "Welfare Check", title: "Welfare check", aiAssisted: true,
      welfare: w, followUps: [], nextSteps: [{ text: "Next session", due: w.next, who: by }], text, managerTold,
      rms: rmsRow({ date: today, type: "Welfare Check", mode: w.mode, mins: w.mins, followUp: w.next, details: text, by }) });
    prepOutdated(r); // Get ready is made again with this welfare check in it
    save();
    analyseNote(r, noteId);
    return { ok: true, managerTold };
  },
  // Short-form entries: every RMS support type that is not a session or a welfare check. Each type asks only for what it needs (rmstypes.js).
  // Recorded by the worker, no AI. Safeguarding and Incident tell the manager at once; Warning and Eviction need the letter.
  "POST /api/entry": (r, b, _, me) => {
    const t = typeInfo(b.type), needs = new Set(t?.needs ?? []), str = (x, n = 300) => String(x ?? "").trim().slice(0, n);
    if (!t || t.form) bad("Pick a support type.");
    const date = String(b.date || ""), mode = String(b.mode || ""), mins = b.mins ? Number(b.mins) : 0, followUp = String(b.followUp || "");
    if (!isDate(date) || date > todayIso()) bad("Give the date (not in the future).");
    if (!ENTRY_MODES.includes(mode)) bad("Pick the mode.");
    if (mins && !DURATIONS.includes(mins)) bad("Pick the length in 5-minute steps.");
    if (followUp && (!isDate(followUp) || followUp < date)) bad("The follow-up date must be on or after the date.");
    const f = { text: str(b.text, 2000), toldWho: str(b.toldWho, 120), toldWhen: String(b.toldWhen || ""), reference: str(b.reference, 80), condition: str(b.condition), repairs: str(b.repairs), reason: str(b.reason, 600), outcome: str(b.outcome, 600), proof: str(b.proof) };
    const risks = (Array.isArray(b.risks) ? b.risks : []).map((x) => str(x)).filter((x) => r.risks.some((k) => k.name === x));
    if (!f.text && !needs.has("condition")) bad("Say what happened.");
    if (needs.has("toldWho") && !f.toldWho) bad("Say who you told.");
    if (needs.has("toldWhen") && (!isDate(f.toldWhen) || f.toldWhen > todayIso())) bad("Give the date you told them (not in the future).");
    if (needs.has("reference") && !f.reference) bad("Add the reference number (police, council or safeguarding).");
    if (needs.has("risk") && !risks.length) bad("Tick the risk this is about.");
    if (needs.has("outcome") && !f.outcome) bad("Say what came out of it.");
    if (needs.has("condition") && !f.condition) bad("Say what condition the room is in.");
    if (needs.has("repairs") && !f.repairs) bad('Say what repairs are needed, or "None".');
    if (needs.has("reason") && !f.reason) bad("Give the reason.");
    const letter = b.letter && typeof b.letter === "object" ? b.letter : null;
    if (needs.has("letter")) {
      if (!letter?.data) bad("Attach the letter.");
      if (!["application/pdf", "image/png", "image/jpeg", "image/webp"].includes(letter.type)) bad("Attach the letter as a PDF, or a PNG, JPEG or WebP image.");
      if (typeof letter.data !== "string" || letter.data.length * 0.75 > 10e6) bad("The letter is over 10 MB.");
    }
    const repeated = f.text && repeatedSentence(f.text, allNotes(r));
    if (repeated) bad(`This sentence is already in an earlier note: "${repeated}" Write what was different this time.`);
    const licence = t.licence ? (r.tenancy?.licenceSigned ? `Licence signed ${ukDate(r.tenancy.licenceSigned)}` : "No signed licence on file") : "";
    const dot = (x) => (/[.!?]$/.test(x) ? x : `${x}.`);
    const text = [`${t.name}.`, f.text && `What happened: ${f.text}`, f.condition && `Room condition: ${f.condition}`, f.repairs && `Repairs needed: ${f.repairs}`,
      f.reason && `Reason: ${f.reason}`, licence, f.toldWho && `Told: ${f.toldWho} on ${ukDate(f.toldWhen)}`, f.reference && `Reference: ${f.reference}`,
      risks.length && `Risk: ${risks.join(", ")}`, f.outcome && `What came out of it: ${f.outcome}`, f.proof && `Proof: ${f.proof}`, letter && `Letter: ${str(letter.name, 80)}`,
      followUp && `Follow-up: ${ukDate(followUp)}, ${me.name}`, writtenLate(date, me.name, b.lateReason)].filter(Boolean).map(dot).join(" ");
    const noteId = nextNoteId(r), managerTold = t.alert ? tellManager(r, noteId, t.name, f.text, me.name) : null;
    state(r.id).notes.push({ date, created: todayIso(), createdAt: new Date().toISOString(), ...signed(me.name), worker: me.name, contact: mode, supportType: t.name, title: t.name,
      text, risks, outcomeText: f.outcome, proof: f.proof, entry: { ...f, licence }, managerTold, followUps: [], nextSteps: followUp ? [{ text: `Follow up the ${t.name.toLowerCase()}`, due: followUp, who: me.name }] : [],
      rms: rmsRow({ date, type: t.name, mode, mins, followUp, attachments: [letter && str(letter.name, 80), f.proof].filter(Boolean).join(", "), details: text, by: me.name }) });
    if (letter) fileProof(r, { by: me.name, name: letter.name, type: letter.type, data: letter.data, noteId });
    save();
    return { ok: true, noteId, managerTold };
  },
  // Book the next visit (date and time). The Get ready for it is made in the background, so it is there on the day.
  "POST /api/book": (r, b, _, me) => {
    const booked = bookVisit(r, cleanBooking(b), me);
    save();
    makeNext(r, me.name);
    return { booked };
  },
  "POST /api/plan": async (r, b, _, me) => {
    const weeks = [4, 8, 12].includes(b.weeks) ? b.weeks : 12;
    const plan = await ask("PLAN", `${context(r)}\n\nBuild a ${weeks}-week roadmap.`);
    archivePlan(r);
    state(r.id).roadmap = { ...plan, start: todayIso(), risks: r.risks.map(({ name, score }) => ({ name, score })) }; // risks at the start, for "this plan" progress
    save();
    if (!allNotes(r).length) makeNext(r, me.name); // a new resident: the first visit is prepared too
    return state(r.id).roadmap;
  },
  // "Work on something else this week": one week's focus changes, the rest of the plan is kept, and the swap is on the record (who, when, why).
  "POST /api/swap": (r, b, _, me) => {
    const s = state(r.id), plan = s.roadmap, n = Number(b.week), str = (x, k = 200) => String(x ?? "").trim().slice(0, k), today = todayIso();
    if (!plan) bad("Build a weekly plan first.");
    const week = plan.weeks.find((w) => w.week === n), stop = week && stopsFor({ ...r, notes: allNotes(r), proofs: allProofs(r), roadmap: plan }, today).find((x) => x.week === n);
    if (!week) bad("That week is not in this plan.");
    if (["done", "talk", "tried"].includes(stop.state)) bad("This week already has a session, so its focus can't be changed.");
    const title = str(b.title, 120), reason = str(b.reason), k = r.risks.find((x) => x.name === b.risk), risk = k ? `${k.name} (${k.score})` : "";
    if (!title) bad("Pick what to work on instead, or type their choice.");
    if (!reason) bad("Say why, in one line.");
    if ([title, risk].some((x) => x && x.toLowerCase().split(" ")[0] === (week.risk || week.title).toLowerCase().split(" ")[0])) bad(`${week.title} is already this week's focus. Pick something else.`);
    const { weeks, movedTo } = swapWeeks(plan.weeks, n, { title, risk });
    const checkIns = (Array.isArray(b.checkIns) ? b.checkIns : []).map((x) => str(x, 120)).filter(Boolean);
    if (checkIns.length > MAX_CHECK_INS) bad(`Keep up to ${MAX_CHECK_INS} check-ins. Pick something else for the main focus instead.`);
    const problems = swapProblems(r.risks, plan.weeks, weeks, n, checkIns);
    if (problems.length) bad(problems.map((x) => x.text).join(" "));
    const via = b.via === "assistant" ? "assistant" : "by hand", at = new Date().toISOString();
    newPlanVersion(plan, weeks, { date: today, at, by: me.name, via, week: n, from: week.title, fromRisk: week.risk, reason, movedTo, checkIns });
    if (planWeek(plan.start ?? r.moveIn, today) === n) s.prep = null; // Get ready is made again with the new focus
    save();
    return { ok: true, movedTo, review: needsReview(plan.swaps, week.risk || week.title) };
  },
  // A one-page handout for the resident on today's focus. Not stored: the worker checks it, then prints or shows it.
  "POST /api/handout": async (r, b) => {
    const s = state(r.id), focus = String(b.focus || s.prep?.mainFocus || "").replace(/\s*\(\d{1,2}(?:\/10)?\)/g, "").trim().slice(0, 200), lang = String(b.language || "").trim().slice(0, 30);
    if (!focus) bad("Get ready first, or say what the handout is about.");
    // The read-back before they sign, in their language: the lines were made in code from the note; the AI only translates them.
    if (Array.isArray(b.readBack)) {
      if (!lang) bad("Say which language.");
      const lines = b.readBack.slice(0, 8).map((x) => String(x ?? "").slice(0, 300)).filter(Boolean);
      return checkHandout(await ask("HANDOUT", `RESIDENT: ${r.name.split(" ")[0]}\nTODAY'S FOCUS: ${focus}\nALSO IN: ${lang}\nREAD BACK (translate only: one section, these lines in this order, same meaning, add nothing):\n${lines.map((l) => `- ${l}`).join("\n")}`), lines.join("\n"));
    }
    // From the Session guide: the chosen services' real details, from the directory only.
    const svc = b.guide ? (s.prep?.guide?.services ?? []).map((x) => store._services.find((y) => y.id === x.id)).filter(Boolean) : [];
    const ctx = `${context(r)}\n\nTODAY'S FOCUS: ${focus}${s.prep?.plannedOutcome ? `\nPLANNED OUTCOME: ${s.prep.plannedOutcome}` : ""}${lang ? `\nALSO IN: ${lang}` : ""}${svc.length ? `\nWHO CAN HELP (from the services directory: copy these details exactly, add no others):\n${svc.map((x) => `- ${[x.name, x.phone && `phone ${x.phone}`, x.website, x.refer.length && `how to start: ${x.refer.map((k) => ({ self: "you can contact them yourself", worker: "your worker can refer you", gp: "ask your GP" })[k]).join(" or ")}`, x.bring && `bring: ${x.bring}`].filter(Boolean).join(", ")}`).join("\n")}` : ""}`;
    return checkHandout(await ask("HANDOUT", ctx), ctx);
  },
  // Session guide for today's focus: steps from the AI (GUIDE) or the standard template, services only from the directory.
  // Saved on Get ready (prep), so it is made again only when asked or when the focus changes.
  // opt (server only): { into: a prep being made for the next visit, today: that visit's date }.
  "POST /api/guide": async (r, b, opt) => {
    if (!opt?.into) await nextRunning(r.id); // the next visit's prep is being made: use it, don't make it twice
    const s = state(r.id), p = opt?.into ?? s.prep, today = opt?.today ?? visitDay(r);
    if (!p) bad("Get ready first: choose today's focus.");
    // Built for the focus chosen today: a different choice (or "Choose a different focus") makes it again.
    const type = visitType(p.choice?.type), builtFor = { title: String(p.choice?.title || p.mainFocus || ""), risk: p.choice?.risk ?? "", by: p.choice?.by ?? "", type };
    if (p.guide && !b.again && p.guide.builtFor?.title === builtFor.title && p.guide.builtFor?.risk === builtFor.risk && (p.guide.builtFor?.type ?? "") === type) return p.guide;
    const focus = String(p.choice?.title || p.mainFocus || "").replace(/\s*\(\d{1,2}\)$/, ""), named = r.risks.find((k) => k.name === p.choice?.risk) ?? r.risks.find((k) => focus.toLowerCase().includes(k.name.split(" ")[0].toLowerCase()));
    const topic = topicOf(`${p.choice?.risk ?? ""} ${focus} ${named?.name ?? ""}`), risk = named ?? r.risks.find((k) => topic && topicOf(k.name) === topic); // "the local drug service" is the Drugs and alcohol risk
    // This week's plan counts only when today's focus is this week's: another focus has its own planned outcome.
    const week = s.roadmap?.weeks.find((w) => w.week === planWeek(s.roadmap.start ?? r.moveIn, today)), wk = week && (!p.choice || aboutWeek(p.choice, week)) ? week : undefined;
    const area = SERVICE_AREAS.find((a) => a !== "National" && new RegExp(a, "i").test(propOf(r)?.town ?? "")) ?? "Birmingham"; // shortcut: every home counts as Birmingham unless its town says otherwise
    const step = (x) => (x?.text ? { text: String(x.text).slice(0, 200), who: String(x.who ?? "").slice(0, 100), status: ["done", "partly", "not done"].includes(x.status) ? x.status : "" } : null);
    const open = (Array.isArray(b.open) ? b.open : [b.last]).map(step).filter(Boolean).slice(0, 3), last = open[0] ? { ...open[0], status: open[0].status || "not checked yet" } : null;
    const services = pickServices(store._services, topic, area);
    const also = TOPICS.find((t) => t.label === p.choice?.also && t.id !== topic)?.id ?? "";
    const input = { topic, focus, type, also, score: risk?.score ?? null, goal: wk?.outcome ?? p.plannedOutcome ?? "", week: wk ? { n: wk.week, title: wk.title } : null, last, firstVisit: !allNotes(r).length };
    // This person's own facts, copied from the file with where each came from (needs, risk, plan, sessions on this topic, open steps).
    const person = personFacts({ ...r, notes: allNotes(r) }, { topic, risk, goal: input.goal, week: input.week, open, goalFrom: wk ? "" : "Today's planned outcome (Get ready)" });
    // Write your own: the steps the worker checked, through the same guide check (they win over a review's or appointment's fixed steps).
    const own = p.choice?.custom?.steps?.length && p.choice.custom, fb = own && fallbackGuide(input, services, person);
    const g = own ? checkGuide({ steps: buildSteps(own, fb) }, { services, fallback: fb, person }) : await makeGuide(input, services, ask, person);
    p.guide = { ...g, topic, area, focus, builtFor, at: new Date().toISOString(), services: g.services.map((x) => ({ ...store._services.find((y) => y.id === x.id), why: x.why })) };
    // Session material for the steps that need it: templates from code, worded for this person by the AI (HANDOUT with a KIND).
    // Kept in the guide, so the session screen has it with no signal. Services only from the guide's directory picks.
    // Made for this person from facts on file only (personal.js): a line in their language only if the file says they want an interpreter.
    const { file, facts, language } = sheetInputs(r);
    const svcLine = p.guide.services.map((x) => `- id ${x.id}: ${x.name}`).join("\n") || "none";
    const typeArea = { review: "Review session ", appt: "Accompanied appointment " }[type] ?? ""; // material.js picks the type's sheets first
    p.guide.material = await makeMaterial({ kinds: own ? own.materials : [], area: `${typeArea}${p.choice?.risk ?? ""} ${focus} ${named?.name ?? ""}`.trim(), also: also && TOPICS.find((t) => t.id === also).label, steps: g.steps, services: p.guide.services, first: person.first, goal: input.goal, last: last?.text ?? "", file, language, person: facts },
      (kind, tpl) => ask("HANDOUT", `${context(r)}\n\nKIND: ${kind} (${tpl.name})\nTODAY'S FOCUS: ${focus}\nGUIDE STEP: ${g.steps[tpl.step]?.title ?? ""}${language ? `\nALSO IN: ${language}` : ""}\nSERVICE BLOCK (from the directory; copy as it is): ${svcLine}\nTEMPLATE: ${JSON.stringify({ kind, title: tpl.title, intro: tpl.intro, blocks: tpl.blocks.map(({ values, rows, ...b }) => b) })}`));
    const sheet = own && buildSheet(own, focusStep(g.steps)); // the bespoke sheet, on today's focus step
    if (sheet) p.guide.material.push(sheet);
    p.guide.activity = pickActivity(p.guide.material, allProofs(r)); // today's one activity: a sheet not used before, with an easier way
    save();
    return p.guide;
  },
  // Write your own (Get ready): the worker's words built into a session by the AI (BUILD), in the same shape a chosen focus
  // gets. Nothing is saved: the worker checks the preview, then Use this sends it as the choice (focusChoice checks it again).
  "POST /api/build-focus/deepen": async (r, b) => {
    const text = cleanAsk(b.text);
    if (text.length < 3) bad("Write a few words first, then Make it deeper.");
    return { text: checkDeepen(await ask("DEEPEN", deepenInput(context(r), text)), text) };
  },
  "POST /api/build-focus": async (r, b) => {
    const text = cleanAsk(b.text);
    if (text.length < 3) bad("Say what you want to work on today.");
    const v = view(r), goals = goalsOf(v), sg = safeguardOf(text); // the instant word check: the page shows the safeguarding prompt too
    const ctx = `${context(r)}\nGOALS ON THE PLAN (link to one of these, word for word, or to a risk name): ${JSON.stringify(goals)}\nRISKS ON FILE: ${JSON.stringify(r.risks.map((k) => k.name))}`;
    const build = checkBuild(await ask("BUILD", buildInput(ctx, text)), { risks: r.risks, goals, text });
    return { build, ...(sg && { safeguarding: { why: sg.why, todo: sg.todo, steps: sg.steps } }) };
  },
  // opt (server only): { dry: make it and return it without storing, today: the next visit's date } (makeNext).
  "POST /api/prepare": async (r, b, opt, me) => {
    const s = state(r.id), dry = opt?.dry, first = r.name.split(" ")[0];
    // The next visit's prep, made after signing or booking: use it (waiting if it is still being made), never make it twice.
    // Out of date (staleWhy): made again here, with "Updated since". A focus chosen by hand always makes a new one, and is
    // never replaced by one Pathway picks. Nothing is refreshed once the session has started.
    if (!dry) await nextRunning(r.id);
    const at = new Date().toISOString(), today = opt?.today ?? visitDay(r), sig = prepSig(view(r)), was = s.prep, picked = b.choice?.by === "picked";
    const again = !dry && !!(b.again || b.remake || b.plainPlan) && !!was; // the same focus. again: "Try the AI again" on one made without it. remake, plainPlan: Change this plan (prepedit.js)
    if (again && (s.session || (b.again && was.made?.how !== "code"))) return was;
    const plain = b.plainPlan === true || (!b.remake && !b.choice && was?.made?.how === "plain"); // set aside stays set aside until they ask for the AI
    const next = dry || again ? null : was ? (picked || (!b.choice && byHand(was)) ? was : null) : !b.choice || picked ? s.nextPrep : null, why = next && !s.session && !byHand(next) ? staleWhy(next, view(r)) : [];
    if (next && !why.length) { if (next !== was) { s.prep = next; s.nextPrep = null; save(); } return s.prep; }
    const wk = s.roadmap?.weeks.find((w) => w.week === planWeek(s.roadmap.start ?? r.moveIn, today)), swap = wk?.swap;
    // The resident's choice from the option cards. A 5+ risk not worked on for 14+ days stays in as a check-in, whatever they pick.
    const choice = again ? was.choice : b.choice && focusChoice(r, b.choice, me), score = choice && r.risks.find((k) => k.name === choice.risk)?.score;
    const must = choice ? forcedCheckIns({ ...r, notes: allNotes(r), proofs: allProofs(r), roadmap: s.roadmap }, today, choice) : [];
    const chose = choice && `\n${first.toUpperCase()} CHOSE TODAY'S FOCUS: "${choice.title}"${choice.risk ? ` (risk: ${choice.risk} ${score})` : ""}. ${chosenLine(choice, first)}. Use it as the main focus: write the questions, what to bring and the proof to collect for it.${choice.custom ? " The worker wrote this focus in their own words (Write your own)." : ""}${must.length ? ` Keep a quick check-in on ${must.join(" and ")} (scored 5+ and not worked on for 2 weeks or more).` : ""}${choice.also ? `\nRELATED TOPIC: ${choice.also}. The file links it to the main focus: add one question on how it connects, in the resident's words.` : ""}${choice.type ? `\nSESSION TYPE: ${choice.type} (${SESSION_TYPES[choice.type].label}). ${choice.type === "review" ? "Questions go through the support plan and risks area by area: their view in their words, what changed, new targets with dates." : "Questions cover before (what to bring, the journey, what to ask), during (who they saw, what was said) and after (what was agreed, the next date, how they felt)."}` : ""}`;
    const hadGuide = !!s.prep?.guide; // after "Choose a different focus", the guide is made again for the new focus
    const since = sinceLast(view(r)), sinceIn = since.length ? `\nSINCE LAST SESSION (missed visits and short contacts since the last full session; ask about them first, e.g. "${sinceQ(since).text}"):\n${sinceBlock(since)}` : "";
    // The AI can't be reached: made in code from the file, and marked so (nextprep.js codePrep). The visit can always go ahead.
    let how = plain ? "plain" : "ai";
    const p = plain ? codePrep(view(r), { today, choice, swap }) : await ask("PREPARE", `${context(r)}${sinceIn}\n\nOPEN NEXT STEPS (start the session from these): ${JSON.stringify(b.open ?? [])}\nWorker for this session: ${b.worker || r.worker}${b.worker && b.worker !== r.worker ? " (cover)" : ""}.${chose || (swap ? `\nTHIS WEEK'S FOCUS WAS CHANGED BY THE WORKER to "${swap.to}" (${swap.reason}). Use it as the main focus.${swap.checkIns.length ? ` Keep a check-in on ${swap.checkIns.join(" and ")}.` : ""}` : "")}${wk?.checkIns?.length ? `\nKeep a quick check-in on ${wk.checkIns.join(" and ")} (added to the plan after the last session).` : ""}${b.after ? `\n${String(b.after).slice(0, 2000)}` : ""}`)
      .catch((e) => { if (again) throw e; how = "code"; return codePrep(view(r), { today, choice, swap }); });
    // The resident's choice (or the worker's swap) wins over the AI's own choice of focus. Check-ins are kept once each, never the main focus.
    const w1 = (x) => String(x).toLowerCase().split(" ")[0], keepIns = (main, lead) => [...lead, ...(wk?.checkIns ?? []), ...p.checkIns].filter((c, k, all) => w1(c) !== w1(main) && all.findIndex((d) => w1(d) === w1(c)) === k).slice(0, MAX_CHECK_INS);
    if (choice) {
      const planned = wk && aboutWeek(choice, wk);
      Object.assign(p, { choice, mainFocus: score && !choice.custom ? `${choice.title} (${score})` : choice.title, ...(planned && { plannedOutcome: wk.outcome }), whyThisFocus: `${chosenLine(choice, first)}${choice.why ? ` (${choice.why.toLowerCase()})` : ""}.`, checkIns: keepIns(choice.risk || choice.title, must) });
    } else if (swap) Object.assign(p, { mainFocus: swap.to, plannedOutcome: wk.outcome, whyThisFocus: `Changed this week by ${swap.by}: ${swap.reason}.`, checkIns: keepIns(swap.to, swap.checkIns) });
    // Write your own: the questions the worker checked on the preview card are today's questions.
    if (choice?.custom?.questions.length) p.questions = choice.custom.questions.map((text) => ({ text, forRisk: choice.risk || "Today's focus", own: true }));
    if (hadGuide) p.guideWanted = true;
    const build = choice?.custom ?? s.prep?.choice?.custom ?? s.prep?.ownBuild; // Write your own, kept while they try another option
    if (build) p.ownBuild = build;
    // The first question picks up the missed visits and short contacts, whatever the AI wrote (timeline.js asks SINCE_Q first).
    if (since.length && !p.questions.some((q) => q.forRisk === sinceQ(since).forRisk)) p.questions.unshift(sinceQ(since));
    p.made = { at, how, sig, forDate: today };
    p.sources = usedRecords(r, allNotes(r), b.open ?? []);
    if (dry) return p;
    // Asked for twice, or the focus chosen or the session started while this was being made: what is there now stays.
    if ((next || again || picked) && s.prep && (s.prep !== was || s.session)) return s.prep;
    const a = next && (next.auto ?? next.made), week = mondayOf(today);
    if (again && was.auto) p.auto = was.auto;
    if (next) p.auto = { id: a.id ?? `${r.id}-${week}`, week: a.week ?? week, created: a.created ?? a.at, draft: true, at, noteId: a.noteId ?? "", noteDate: a.noteDate ?? "", updatedSince: a.at, why };
    s.prep = p;
    s.nextPrep = null; // this visit's Get ready is made now
    save();
    return s.prep;
  },
  "POST /api/prep/edit": (r, b, _, me) => {
    const s = state(r.id);
    if (!s.prep) bad("There is no plan to change yet.");
    if (s.session) bad("This visit has started, so the plan stays as it is. Change the focus on the session screen instead.");
    s.prep = editPrep(s.prep, b, me.name, new Date().toISOString());
    save(); return s.prep;
  },
  "POST /api/write": async (r, b, _, me) => {
    if (MOCK) b = JSON.parse(JSON.stringify(b).replaceAll("[Mock] ", "")); // the practice AI marks its plans; a note never carries the mark
    b.plain = b.plain === true; // "Write it without the AI": built by code from these answers (ai.js plainNote)
    if (aboutThem(b.wentWell, r.name.split(" ")[0])) { b.summary = `${b.summary ?? ""}\n- Going well: ${b.wentWell}`.trim(); b.wentWell = ""; } // the worker's own words are never shown as the resident's
    b.words = bareQuote(b.words); b.wentWell = bareQuote(b.wentWell); if (b.felt) b.felt = { ...b.felt, words: bareQuote(b.felt.words) }; // the note adds the quote marks
    const s = state(r.id), sess = openSession(s);
    // One line each: a line break in an answer can never start a new part ("WORKER SUMMARY:") in what the note is made from.
    const line = (x) => String(x ?? "").replace(/\s*[\r\n\u2028\u2029]+\s*/g, " ").trim(), words = line(b.words);
    for (const k of ["start", "duration", "how", "worker", "outcome"]) if (typeof b[k] === "string") b[k] = line(b[k]);
    b.answers = (Array.isArray(b.answers) ? b.answers : []).map((a) => ({ ...a, q: line(a?.q), a: line(a?.a) }));
    // What they typed to fix this note (a result, the proof, something they did) is not on the page: it stays when the note is written again.
    const kept = s.draft?.focusKey === focusKey(s.prep) ? s.draft?.kept ?? [] : [];
    for (const k of kept) { const now = String(b[k.field] ?? "").trim(); if (k.add ? !now.includes(k.text) : now === k.was) b[k.field] = k.add ? `${now} ${k.text}`.trim() : k.text; }
    b.wordsKind = b.wordsKind === "own" && !notSaid(words) ? "own" : "quote"; // "own": the worker's words for what they said, never in quote marks
    b.wordsTranslation = b.wordsKind === "own" || notSaid(words) ? "" : String(b.wordsTranslation ?? "").trim().slice(0, 1000);
    b.referrals = cleanReferrals(b.referrals);
    const flat = (o) => Object.fromEntries(Object.entries(o ?? {}).map(([k, v]) => [k, typeof v === "string" ? line(v) : v])), flats = (l) => (Array.isArray(l) ? l : []).map(flat);
    b.others = cleanOthers(flats(b.others)); b.agreed = cleanAgreed(flat(b.agreed)); b.followUps = flats(b.followUps); b.nextSteps = flats(b.nextSteps);
    // What each photo shows and the step it supports, and what was told or seen with no file: only this visit's steps and files.
    const stepTitles = liveSteps(s.prep ?? {}).map((x) => x.title), proofName = (f) => (s.proofs ?? []).find((p) => p.file === f)?.name ?? "";
    b.proofAbout = cleanAbout(b.proofAbout, { steps: stepTitles, files: (Array.isArray(b.proofFiles) ? b.proofFiles : []).filter(proofName) });
    b.evidence = cleanEvidence(b.evidence, stepTitles);
    const shown = b.proofAbout.map((x) => proofSays(proofName(x.file), x)).join("; "), noFile = b.evidence.map((x) => evidLine(r.name.split(" ")[0], x)).join("; ");
    // The worker can say the session was today or yesterday; never in the future, never past the 48-hour rule.
    const when = sessionDateProblem(b.date || sess.date, /^\d{2}:\d{2}$/.test(b.start ?? "") ? b.start : "");
    if (when === "future") bad("A session date can't be in the future.");
    if (when === "late") bad(LATE);
    sess.date = b.date || sess.date;
    if (!words) bad("Add what the resident said, in their words.");
    if ((b.followUps || []).some((f) => f.status === "dropped" && f.answer !== "changed" && !String(f.reason || "").trim())) bad("Give the reason for each action you drop.");
    if ("safeguarding" in b && !["none", "concern"].includes(b.safeguarding)) bad("Answer the safeguarding check: any concerns today?");
    // "Yes, I'm worried" in the write-up tells the manager like the Worried? button: once, so not again when Worried? was
    // already pressed for this session or the write-up is redrafted.
    if (b.safeguarding === "concern" && line(b.safeguardingNote) && !(s.flags ?? []).some((f) => f.source === "concern" && ukDay(f.at) >= sess.date))
      raiseConcern(r, line(b.safeguardingNote).slice(0, 1000), me ?? { name: b.worker || r.worker, role: "worker" });
    const visit = "safeguarding" in b ? `\nABOUT THE VISIT: ${b.start ? `started ${b.start}` : "[start NOT GIVEN]"}, ${b.duration || "[length NOT GIVEN]"}, ${b.how || "in person"}, at ${line(b.location) || "[place NOT GIVEN]"}. Who was there: ${line(b.present) || "[NOT GIVEN]"}.${b.interpreter ? ` Interpreter: ${line(b.interpreter)}.` : ""}
HOW THE RESIDENT PRESENTED (worker's observation): ${[...(b.presented || []), line(b.presentedNote)].filter(Boolean).join("; ") || "[NOT GIVEN]"}
ROOM OR HOME: ${line(b.home) || "[NOT GIVEN]"}
SAFEGUARDING CHECK: ${b.safeguarding === "concern" ? `CONCERN RAISED: ${line(b.safeguardingNote)}${concernSent(s.flags, sess.date, ukDay, ukTime, line(b.safeguardingNote))}` : worryLines([b.words, b.wentWell, b.summary, b.outcome, ...sideWords(b), ...(b.answers ?? []).map((a) => a?.a)]).length ? "Something said today may be a worry (see the resident's words)" : "No concerns today"}
TIME ON EACH ACTIVITY: ${(b.timeOn || []).filter((t) => t.what).map((t) => `${line(t.what)}${+t.mins ? ` (${+t.mins} minutes)` : ""}`).join("; ") || "[NOT GIVEN]"}
WHAT THE RESIDENT DID THEMSELVES: ${line(b.residentDid) || "[NOT GIVEN]"}
BARRIERS: ${[line(b.barriers), line(b.notDone)].filter(Boolean).join(". ") || "[NOT GIVEN]"}` : ""; // notDone: steps not done today, from the session screen
    const gaps = (Array.isArray(b.gapAnswers) ? b.gapAnswers : []).map((g) => ({ q: line(g?.q).slice(0, 200), a: line(g?.a).slice(0, 1000) })).filter((g) => g.a).slice(0, 6);
    const prompts = RMS_PROMPTS.map(([k, q]) => [q, line(b.prompts?.[k])]).filter(([, a]) => a);
    const answers = [`SUPPORT TYPE (RMS): ${sessionType(b.supportType)}. MODE (RMS): ${sessionMode(b.how)}.`, ...(b.answers || []).map((a, i) => `Q${i + 1}: ${a.q}\nRESIDENT ANSWER (as typed): ${a.a}${String(a.a ?? "").trim() ? "" : { not: "\n(Not asked today: never say it was asked.)", no: "\n(They did not want to answer: say so, no more.)" }[a.s] ?? ""}`),
      ...(prompts.length ? [`RMS PROMPTS (worker's answers, use them where they fit): ${prompts.map(([q, a]) => `${q}: ${a}`).join("; ")}`] : [])].join("\n");
    const input = `${context(r)}\n\nSESSION: ${b.duration || "[NOT GIVEN]"}, ${b.how || "in person"}. Worker: ${b.worker || r.worker}.${visit}\n${answers}\nWORKER SUMMARY:\n${String(b.summary || "").replace(/\s*\n\s*/g, " ")}\nSESSION DATE: ${sess.date}\nSTART: ${b.start || ""}\nNEXT PLANNED SESSION: ${nextVisitDate(view(r), sess.date)}${s.prep?.choice?.type ? `\nKIND OF SESSION: ${SESSION_TYPES[s.prep.choice.type]?.label}.` : ""}${s.prep?.choice ? `\nFOCUS CHOSEN: ${s.prep.choice.title}.${s.prep.choice.custom ? ` The worker wrote this focus in their own words (Write your own), AI-assisted and checked by the worker. ${s.prep.choice.custom.linked || "Not linked to the plan"}.` : ""} ${s.prep.choice.by === "resident" ? `${r.name.split(" ")[0]} chose it (the resident's choice)` : s.prep.choice.by === "picked" ? `Picked from the plan and risks (${s.prep.choice.why}); ${s.prep.choice.worker} kept it` : `${s.prep.choice.worker} chose it because ${r.name.split(" ")[0]} didn't mind`}.` : ""}\nRISKS WORKED ON (risk assessment): ${(b.risks || []).map((n) => `${n} (risk score ${r.risks.find((k) => k.name === n)?.score ?? "[NOT GIVEN]"})`).join("; ") || "[NOT GIVEN]"}\nSUPPORT PLAN GOALS WORKED ON: ${(b.goals || []).join("; ") || (b.goalNone ? "none of the plan's goals today (the worker said so)" : goalsOf(view(r)).length ? "[NOT GIVEN]" : "no goals listed on the support plan yet")}\n${notSaid(words) ? `RESIDENT'S OWN WORDS: none: ${notSaidLine(r.name.split(" ")[0], notSaid(words))} (say so plainly: no quote, rating or feeling for them)` : b.wordsKind === "own" ? `RESIDENT'S OWN WORDS: none: ${wordsLine("", words, { kind: "own" })} (say so plainly: keep that label, never in quote marks)` : `RESIDENT'S OWN WORDS (quote exactly): "${words}"`}${b.wordsTranslation ? `\nTRANSLATION OF THEIR WORDS (not a quote: label it "Translation:", never in quote marks): ${line(b.wordsTranslation)}` : ""}${((l) => (l.length ? `\nSTEP RESULTS (the worker's taps; each means only what it says): ${l.map(line).join("; ")}` : ""))((b.stepResults || []).filter((x) => !String(b.summary ?? "").includes(x)))}\nFOLLOW-UP FROM LAST TIME: ${cleanFollowUps(b.followUps).map((f) => line(followLine(f))).join("; ") || "none"}\nPROOF SAVED: ${[b.proof, ...(b.proofNames || [])].filter(Boolean).join("; ") || "none"}${shown ? `\nWHAT THE PROOF SHOWS (worker's taps): ${shown}` : ""}${noFile ? `\nEVIDENCE WITH NO FILE (told or seen, not proof): ${noFile}` : ""}${b.outcome ? `\nWHAT CAME OUT OF IT (worker): ${String(b.outcome).replace(/\s*\n\s*/g, " ")}` : ""}${(b.actions || []).length ? `\nACTIONS: ${b.actions.map((a) => `${a.text} (${a.status})`).join("; ")}` : ""}${b.referrals.length ? `\nREFERRALS AND APPOINTMENTS (actions; one not confirmed is never an outcome): ${b.referrals.map(refLine).join("; ")}` : ""}${(b.nextSteps || []).length ? `\nAGREED NEXT STEPS: ${b.nextSteps.map((x) => `${x.text}${x.due ? ` by ${x.due}` : ""}${x.who ? `, ${x.who}` : ""} ${((l) => (l.length ? ` [${l.join("; ")}]` : ""))([ideaOf(x.idea) && `idea: ${ideaLabel(x.idea, r.name.split(" ")[0], b.worker || r.worker)}`, sizeOf(x.size) && SIZES[x.size].toLowerCase()].filter(Boolean))}`).join("; ")}` : ""}${String(b.wentWell ?? "").trim() ? `\nWHAT'S GOING WELL (resident's words, quote exactly): ${String(b.wentWell).trim().slice(0, 300)}` : ""}${b.felt?.pick ? `\nHOW THE RESIDENT FELT IT WENT: ${feltLine("", { pick: b.felt.pick, words: String(b.felt.words ?? "").trim().slice(0, 300) }).replace(/^ said today felt: /, "")}` : ""}${s.prep?.guide?.material?.title ? `\nMATERIAL USED: ${s.prep.guide.material.title}` : ""}${ownTell(b.tell) ? `\nTOLD BY THE WORKER (Tell me about the visit, their own account): ${line(ownTell(b.tell)).slice(0, 3000)}` : ""}${gaps.length ? `\nWORKER'S ANSWERS TO EARLIER QUESTIONS (facts, in the worker's words): ${gaps.map((g) => `${g.q} Answer: ${g.a}`).join(" | ")}` : ""}`;
    const note = b.plain ? plainNote(input) : await writeNote(MOCK ? input.replaceAll("[Mock] ", "") : input, SESSION_RULES.maxWordsDetails, ask);
    if (![b.proof, ...(b.proofNames || [])].some(Boolean)) { // nothing really in Proofs: never let the note claim it is
      note.rmsDetails = notSavedYet(note.rmsDetails);
      for (const x of note.sections ?? []) x.text = notSavedYet(x.text);
    }
    if (b.safeguarding === "concern") keepTold(note, line(b.safeguardingNote));
    if (b.safeguarding === "concern") { note.safeguardingFlag = true; note.safeguardingMessage ||= "A safeguarding concern was raised in this session. Follow the safeguarding procedure now and tell your manager or on-call."; }
    // The outcome always has its own place: "What came out of it" and "What changed" (their words, exactly) in the note, CRM summary and RMS text.
    const notQuotes = [b.wordsKind === "own" && words, b.wordsTranslation].filter(Boolean), bare = (t) => unquote(t, notQuotes, typedWords(b));
    if (notQuotes.length) { for (const x of note.sections) x.text = bare(x.text); note.rmsDetails = bare(note.rmsDetails); }
    const quoteLine = wordsLine(r.name.split(" ")[0], words, { kind: b.wordsKind, translation: b.wordsTranslation }), cameOut = String(b.outcome || "").trim() || "[NOT GIVEN]";
    if (!note.sections.some((x) => /^what came out of it/i.test(x.heading))) note.sections.push({ heading: "What came out of it", text: cameOut, source: "worker" });
    const changed = note.sections.find((x) => /^what changed/i.test(x.heading));
    if (!changed) note.sections.push({ heading: "What changed", text: quoteLine, source: "resident" });
    else if (!changed.text.includes(b.wordsKind === "own" ? quoteLine : words)) changed.text = `${changed.text} ${quoteLine}`.trim();
    else if (b.wordsTranslation && !changed.text.includes(translationLine(b.wordsTranslation))) changed.text = `${changed.text} ${translationLine(b.wordsTranslation)}`;
    // Their own voice, added by code word for word (never by the AI): what's going well under What changed, and how they
    // felt it went beside how they seemed (About the visit, else What changed).
    const own = (x) => String(x ?? "").trim().slice(0, 300), first = r.name.split(" ")[0];
    // Referrals and appointments, as tapped: added by code under What we did, never under What came out of it.
    const addTo = (re, heading, t) => { const x = note.sections.find((y) => re.test(y.heading)); if (x) x.text = `${x.text} ${t}`; else note.sections.push({ heading, text: t, source: "worker" });
      note.rmsDetails = /^What we did.*$/m.test(note.rmsDetails) ? note.rmsDetails.replace(/^What we did.*$/m, (m) => `${m} ${t}`) : `${note.rmsDetails}\n\nWhat we did together: ${t}`; };
    if (b.referrals.length) addTo(/^what we did/i, "What we did", `Referrals and appointments: ${b.referrals.map(refLine).join("; ")}.`);
    if (shown) addTo(/^proof/i, "Proof", `What the proof shows: ${shown}.`);
    if (noFile) addTo(/^proof/i, "Proof", `Evidence with no file: ${noFile}.`);
    const once = (x) => (own(x) === words ? "" : own(x)), well = wellLine(once(b.wentWell)), felt = feltLine(first, { pick: b.felt?.pick, words: once(b.felt?.words) }); // already there as their words: not said twice
    const wc = note.sections.find((x) => /^what changed/i.test(x.heading));
    if (well) wc.text = `${wc.text}\n${well}`;
    if (felt) { const about = note.sections.find((x) => /^about the visit/i.test(x.heading)) ?? wc; about.text = `${about.text}\n${felt}`; }
    // Their own words on what matters, and someone else's view: two parts of their own, added by code, never given to the AI to reword or join up.
    if (b.agreed) addPart(note, mattersHead(first), agreedText(b.agreed, first), "resident");
    if (b.others.length) addPart(note, OTHERS_HEAD, b.others.map(otherLine).join(" "), "worker");
    const withOutcome = (t) => `${t}${/what came out of it/i.test(t) ? "" : `\n\nWhat came out of it: ${cameOut}`}${/what changed/i.test(t) ? "" : `\n\nWhat changed: ${quoteLine}`}`;
    // Their words, word for word in the full note too (code, never the AI): what's going well and how they felt it went.
    if (well && !note.rmsDetails.includes(own(b.wentWell))) note.rmsDetails += `\n\nWhat's going well: ${first} said: "${own(b.wentWell)}"`;
    if (felt && b.felt?.words && !note.rmsDetails.includes(own(b.felt.words))) note.rmsDetails += `\n\nHow ${first} felt it went: ${felt}`;
    const label = b.wordsKind === "own" ? quoteLine : translationLine(b.wordsTranslation); // the label always reaches the full note and the CRM summary too
    const labelled = (t) => (!label || t.includes(label) ? t : t.replace(/^What changed.*$/m, (m) => `${m} ${label}`));
    note.rmsDetails = labelled(withOutcome(note.rmsDetails));
    note.crmSummary = labelled(withOutcome(crmFrom(note.rmsDetails, first))); // the CRM summary is cut from the same compiled note: the same facts
    // Suggested next steps (only when the worker picked none): only from this session's own words; dates the session did not give become "suggested date — confirm".
    const said = [b.summary, b.outcome, words, b.linked, ...(b.answers || []).map((a) => a.a), ...[...(b.actions || []), ...refActions(b.referrals)].map((a) => a.text)].filter(Boolean).join("\n");
    // Full note short of the 350-word aim: the facts did not stretch, so ask the worker 1 to 3 questions instead of padding.
    const short = noteWordCount(note.rmsDetails) < (checkMode() === "words" ? SESSION_RULES.aimWordsDetails : SESSION_RULES.thinWordsDetails); // Fact checks: only a very thin note is asked about
    const draftGaps = short ? [...new Set([...gapQuestions({ ...b, gapAnswers: gaps }, r.name.split(" ")[0]), ...(note.questionsBeforeApproval || [])])].slice(0, 3) : [];
    const draft = { checkMode: checkMode(), focusKey: focusKey(s.prep), ...(kept.length && { kept }), note, input: { ...b, date: sess.date, focusTitle: s.prep?.choice?.title ?? "" }, gaps: draftGaps, suggested: (b.nextSteps || []).length ? [] : checkSuggestions(note.suggestedSteps, { sources: said, nextSession: nextVisitDate(view(r), sess.date) }) };
    draft.suggested.push(...carryAsks(draft.input, { first, worker: b.worker || r.worker, nextSession: nextVisitDate(view(r), sess.date), steps: [...(b.nextSteps || []), ...draft.suggested], was: s.draft?.suggested })); // unfinished things, and who checks on them soon
    // Code check on the long RMS version: nothing the session and file do not contain. Any problem makes the draft RED (see auditDraft).
    draft.rmsOnly = rmsOnly(note.rmsDetails, note.sections, [note.nextStep, ...(b.nextSteps || []).map((x) => `${x.text} ${x.who}`), ...(b.answers || []).map((a) => a.q)].join(" ")); // lines only in the full note: shown to check, so both copies say the same
    const theirs = [...typedWords(b), ...Object.values(b.agreed ?? {}), ...cleanFollowUps(b.followUps).map((f) => f.words ?? "")]; // everything they said today
    draft.rmsProblems = rmsProblems(note.rmsDetails, { answers: theirs, typed: [...theirs, ...b.others.map((o) => o.words), String(b.residentDid ?? "")], asked: (b.answers || []).map((a) => String(a?.q ?? "")), today: `${JSON.stringify(b)} ${r.name} ${s.prep?.choice?.title ?? ""} ${(r.goals ?? []).map((g) => g.text ?? g).join(" ")}`, sources: `${input}\n${todayIso()}\n${b.others.length ? `${OTHERS_HEAD}: ${b.others.map(otherLine).join(" ")}` : ""}`,
      earlier: allNotes(r).map((n) => ({ text: n.rms?.details ?? n.text })) });
    // What the worker already answered about a worry in this visit stays when the note is written again (added by code, never the AI).
    if (s.draft?.worryAnswers?.length) {
      draft.worryAnswers = s.draft.worryAnswers;
      if (s.draft.notConcern) draft.notConcern = s.draft.notConcern;
      const told = draft.worryAnswers.filter((t) => !note.sections.some((x) => x.text.includes(t)));
      if (told.length) {
        if (b.safeguarding === "concern") draft.input.safeguardingNote = [b.safeguardingNote, ...told].filter(Boolean).join(" ");
        const sec = note.sections.find((x) => /^safeguarding/i.test(x.heading));
        if (sec) sec.text = [sec.text, ...told].join(" "); else note.sections.push({ heading: "Safeguarding", text: told.join(" "), source: "worker" });
        for (const k of ["crmSummary", "rmsDetails"]) note[k] = /^Safeguarding: .*$/m.test(note[k]) ? note[k].replace(/^Safeguarding: .*$/m, (l) => [l, ...told].join(" ")) : `${note[k]}\n\nSafeguarding: ${told.join(" ")}`;
      }
    }
    await Promise.all([auditDraft(r, draft), judge(r, draft)]);
    // Signed or closed on another screen while the AI was writing: this draft must never land in the next visit.
    if (s.session !== sess) bad("This visit was signed or closed while the note was being written. Nothing was changed.");
    s.draft = draft;
    save();
    return s.draft;
  },
  // Elaborate one part of the session: short notes into full sentences. Checked in code; nothing replaces the worker's text until they accept.
  // "Tell me about the visit": the worker's account read into the write-up boxes. Suggestions only: nothing is saved here,
  // and code drops any quote not word for word in what they said and any number or name they did not say.
  "POST /api/tell": async (r, b, _, me) => {
    const text = String(b.text ?? "").trim().slice(0, 6000);
    if (!text) bad("Say or type what happened first.");
    const today = state(r.id).session?.date || todayIso(), worker = me?.name || r.worker, first = r.name.split(" ")[0]; // dates count from the session's day
    const list = (x, n) => (Array.isArray(x) ? x : []).map((q) => String(q ?? "").trim().slice(0, 300)).filter(Boolean).slice(0, n);
    const questions = list(b.questions, 8), topics = list(b.topics, 6).filter((x) => r.risks.some((k) => k.name === x)); // today's questions; topics only from the risks on file
    const ai = await ask("TELL", `RESIDENT: ${r.name}\nWORKER: ${worker}\nTODAY: ${today}\nQUESTIONS:\n${questions.map((q, k) => `${k}. ${q}`).join("\n") || "(none)"}\nTOPICS: ${topics.join("; ") || "(none)"}\nWHAT THE WORKER SAID:\n${text}`);
    return checkTell(text, ai, { today, first, worker, questions, topics });
  },
  "POST /api/elaborate": async (r, b) => {
    const text = String(b.text ?? "").trim().slice(0, 3000), kind = ["answer", "did", "outcome", "resident", "seemed", "home", "safeguarding", "barriers", "followup", "risk", "tell", "step"].includes(b.kind) ? b.kind : "answer";
    if (!text) bad("Type a few words first.");
    // Too little to expand honestly: ask for the facts instead of padding. Their answers count as typed, so the next run can write.
    // Not when the worker asked for a change (the assistant's "tidy this box"): that rewrites, it does not expand.
    const typed = wordCount(text) + (Array.isArray(b.answers) ? b.answers : []).reduce((n, x) => n + wordCount(x?.a), 0);
    if (typed < SESSION_RULES.elaborateFrom && !b.ask && !["answer", "risk"].includes(kind)) return { before: text, after: "", ok: false, reason: "Not enough to write more from yet. Answer a question below, then tap Add and rewrite.", questions: shortAsks(kind, r?.name?.split(" ")[0]) };
    const label = String(b.label ?? "").slice(0, 300);
    // Only this box's own words and the worker's answers to its questions: never other facts from the session or plan (today's
    // focus, last time's step, risk scores), so the AI cannot make them look like they happened. The guided risk assessment
    // (kind "risk") sends its own answers as facts; r is missing only there, for someone not yet added (public/guided.js).
    const facts = kind === "risk" ? String(b.facts ?? "").trim().slice(0, 3000) : "";
    const x = elabInput({ name: r?.name, kind, label, ask: b.ask, text, facts, answers: b.answers }), known = `${r?.name ?? ""}\n${text}\n${x.facts}\n${String(b.ask ?? "").slice(0, 200)}`; // WORKER ASKED counts as typed too
    const ai = await ask("ELABORATE", x.input);
    // The code check after the AI: sentences not built from the worker's words are taken out, then the usual checks run.
    const strip = stripAdded(ai.text, known), out = strip.text || (strip.removed.length ? "" : ai.text);
    const check = out ? checkElaborate(text, out, r ? allNotes(r).map((n) => n.text) : [], known) : { ok: false, reason: "Everything it wrote was not in your words, so your words stay as they are." };
    return { before: text, after: check.ok ? out : "", ok: check.ok, reason: check.reason ?? "", removed: strip.removed, added: check.ok ? strip.added : [], questions: [...new Set([...ai.questions, ...(check.asks ?? [])])].slice(0, 3) };
  },
  // Next steps suggested while writing up, from what is typed so far. They only fill the boxes; the worker edits them.
  "POST /api/suggest-steps": async (r, b) => {
    const sess = state(r.id).session;
    if (!sess) bad("There is no session open.");
    const t = (x) => String(x ?? "").trim().slice(0, 3000), words = t(b.words);
    const said = [t(b.summary), t(b.outcome), words, ...(b.answers || []).map((a) => t(a))].filter(Boolean).join("\n");
    if (!t(b.summary) && !t(b.outcome)) bad("Fill in What you did or What came out of it first.");
    const ai = await ask("STEPS", `RESIDENT: ${r.name}\nWorker: ${t(b.worker) || sess.worker}.\nWHAT WE DID (worker): ${t(b.summary)}\nWHAT CAME OUT OF IT (worker): ${t(b.outcome)}\n${b.wordsKind === "own" ? `RESIDENT'S OWN WORDS: none: ${wordsLine("", words, { kind: "own" })} (say so plainly)` : `RESIDENT'S OWN WORDS (quote exactly): "${words}"`}\nANSWERS:\n${(b.answers || []).map(t).join("\n")}`);
    return { steps: checkSuggestions(ai.suggestedSteps, { sources: said, nextSession: nextVisitDate(view(r), sess.date) }) };
  },
  // The worker accepts (with any edits) or removes each AI-suggested next step. Nothing is saved to the note until signing.
  "POST /api/suggested": (r, b) => {
    const s = state(r.id), x = s.draft?.suggested?.[b.i];
    if (!x) bad("No such suggestion.");
    if (b.action === "remove") x.status = "removed";
    else {
      const step = { text: String(b.text ?? "").trim().slice(0, 300), due: isDate(b.due) ? b.due : "", who: String(b.who ?? "").trim().slice(0, 100) };
      const problem = nextStepProblem([step]);
      if (problem) bad(problem);
      Object.assign(x, step, { status: "accepted", dateSuggested: x.dateSuggested && step.due === x.due && !b.dateConfirmed });
    }
    save();
    return s.draft;
  },
  "POST /api/approve": (r, b, _, me) => {
    const s = state(r.id), nextVisit = b.book?.date && ROUTE_ROLES["POST /api/book"].includes(me.role) ? cleanBooking(b.book) : null; // checked before anything is saved
    if (!s.draft) throw Object.assign(new Error("No draft to approve."), { status: 400 });
    if (openSession(s).worker && openSession(s).worker !== me.name) throw Object.assign(new Error(`${openSession(s).worker} did this visit, so only ${openSession(s).worker} can sign the note.`), { status: 403 });
    // The page sends the note it is showing. Changed since (another tab or person): they must read it before their name goes on it.
    if (b.seen && b.seen !== JSON.stringify([s.draft.note, s.draft.suggested ?? []])) throw Object.assign(new Error("This note was changed after you opened it. Read it again, then sign."), { status: 409, extra: { changed: true } });
    if (s.draft.auditStale) throw Object.assign(new Error("The note was changed and has not been checked again yet. Reload this page to check it, then sign."), { status: 400 });
    if (s.draft.audit.rag === "RED") throw Object.assign(new Error("A RED note cannot be approved. Fix the listed items first."), { status: 400 });
    if (!b.signedBy) throw Object.assign(new Error("Sign the note before approving."), { status: 400 });
    b.signedBy = me.name; // their own name goes on it, whatever the page sent
    const sess = openSession(s), i = s.draft.input, str = (x) => String(x ?? "").trim().slice(0, 300), long = (x) => String(x ?? "").trim().slice(0, 5000); // long: what they said and what the worker wrote, never cut mid-sentence
    const nextSteps = agreedSteps({ ...s.draft, input: { nextSteps: Array.isArray(i.nextSteps) ? i.nextSteps : [] } }).map((x) => ({ text: long(x.text), due: isDate(x.due) ? x.due : "", who: str(x.who), idea: ideaOf(x.idea), ...(sizeOf(x.size) && { size: sizeOf(x.size) }), ...(str(x.ask) && { ask: str(x.ask) }), kind: kindOf(x, r.name.split(" ")[0], b.signedBy) || "tenant", barrier: x.barrier === true || str(x.barrier), ...(str(x.card) && { card: str(x.card) }) })); // kind: whose job it is, from the name on it. barrier: what got in the way that made it. card: the tenant's shared card it answers. ask: a shared activity's follow-up question
    const tenantSig = tenantSigOf(b.tenantSig, i.how), first = r.name.split(" ")[0];
    // Read back to them before they sign: "agreed", or a change they asked for, which the worker makes before signing.
    const rb = b.readBack?.ok ? { ok: true, at: new Date().toISOString() } : str(b.readBack?.change) ? { change: str(b.readBack.change), fixed: !!b.readBack.fixed, at: new Date().toISOString() } : null;
    // Every must-fix item on the page's list (fixlist.js) blocks here too, not only RED: the page and the server agree.
    const mode = checkMode(), must = gatherProblems({ ...s.draft, checkMode: mode }, s.flags ?? [], first).filter((x) => x.must);
    const problem = focusMoved(s.draft, s.prep) || readBackProblem(first, rb) || signProblem({ ...s.draft, checkMode: mode }) || nextStepProblem(nextSteps) || (must.length ? `Fix the must-fix item${must.length > 1 ? "s" : ""} first: ${must.map((x) => x.what).join("; ")}` : "");
    if (problem) bad(problem);
    const text = s.draft.note.sections.map((x) => `${x.heading}: ${x.text}`).join(" ") + ` Next step: ${nextSteps.map((x) => `${x.text}, by ${x.due}, ${x.who}`).join("; ")}.`
      + (rb ? ` ${readBackLine(first, rb)}.` : "");
    const today = todayIso(), files = Array.isArray(i.proofFiles) ? i.proofFiles : [], tags = (file) => { const { shows, step } = (i.proofAbout ?? []).find((x) => x.file === file) ?? {}; return { ...(shows && { shows }), ...(step && { step }) }; }; // checked in /api/write
    const noteId = `${r.id}-a${s.notes.length}`, choice = s.prep?.choice;
    const plan = s.roadmap, n = plan && planWeek(plan.start ?? r.moveIn, sess.date), stop = plan && stopsFor({ ...r, notes: allNotes(r), proofs: allProofs(r), roadmap: plan }, today).find((x) => x.week === n);
    // Wellbeing checks and other logs don't count: only an earlier support session that week means the plan was already followed.
    const followed = stop && noteList({ ...r, notes: allNotes(r), proofs: allProofs(r) }).some((x) => x.kind === "support" && x.date >= stop.from && x.date <= stop.to);
    for (const p of s.proofs ?? []) if (!p.noteId && files.includes(p.file)) Object.assign(p, { noteId }, tags(p.file)); // link proof taken during the session, with what the worker said it shows
    s.notes.push({
      date: sess.date, created: today, createdAt: new Date().toISOString(), ...signed(b.signedBy, sess), ...(sess.offlineAt && { recordedOffline: true, recordedOn: sess.offlineAt.slice(0, 10), offlineAt: sess.offlineAt }), worker: b.signedBy, contact: sessionMode(i.how), supportType: sessionType(i.supportType), proof: i.proof || "", text, rag: s.draft.audit.rag, score: s.draft.audit.total, aiAssisted: !i.plain || Object.keys(i.typed ?? {}).length > 0, ...(i.plain && { noAi: true }), // typed: a part the AI had elaborated
      title: str(i.title) || clip(str(i.outcome), 70), start: str(i.start), end: str(i.end), location: str(i.location), interpreter: str(i.interpreter), goal: str(i.goal),
      outcomeStatus: i.outcomeStatus === "In progress" ? "In progress" : "Outcome achieved", outcomeText: long(i.outcome),
      summary: long(i.summary), presented: (Array.isArray(i.presented) ? i.presented : []).map(str).filter(Boolean), safeguarding: str(i.safeguarding), safeguardingNote: long(i.safeguardingNote), // for the next visit's handover
      // Kept on their own too, so the note page can show each part (they are also in the signed text and Full Details).
      present: str(i.present), home: str(i.home), presentedNote: long(i.presentedNote), residentDid: long(i.residentDid), barriers: long(i.barriers),
      timeOn: (Array.isArray(i.timeOn) ? i.timeOn : []).slice(0, 6).map((t) => ({ what: str(t?.what), mins: Math.max(0, Math.min(600, parseInt(t?.mins, 10) || 0)) })).filter((t) => t.what || t.mins),
      actions: (Array.isArray(i.actions) ? i.actions : []).filter((a) => str(a.text)).map((a) => ({ text: str(a.text), status: ["done", "pending", "failed"].includes(a.status) ? a.status : "done", who: str(a.who) || (new RegExp(`^${first.replace(/[^\p{L}'-]/gu, "")}\\s+(?!and\\b)`, "iu").test(str(a.text)) ? first : b.signedBy), when: today })).concat(refActions(i.referrals).map((a) => ({ ...a, who: b.signedBy, when: today }))),
      ...(i.evidence?.length && { evidence: i.evidence }), // told or seen, no file (taps.js), checked in /api/write: never counted as proof
      stepResults: (Array.isArray(i.stepResults) ? i.stepResults : []).slice(0, 20).map(str).filter(Boolean), // the session's step taps, counted by outcomes.js
      checkIn: (Array.isArray(i.answers) ? i.answers : []).filter((a) => str(a?.a)).slice(0, 12).map((a) => ({ q: str(a.q), a: String(a.a).trim().slice(0, 1000) })), // every answer as typed, whatever the note writer left out
      nextSteps, tenantSig, words: i.wordsKind === "own" ? "" : long(i.words), ...(i.wordsKind === "own" && { ownWords: long(i.words) }), ...(str(i.wordsTranslation) && { wordsTranslation: long(i.wordsTranslation) }), ...(str(i.wentWell) && { wentWell: long(i.wentWell) }),
      ...((i.felt?.pick in { good: 1, ok: 1, bad: 1 } || str(i.felt?.words)) && { felt: { pick: i.felt.pick in { good: 1, ok: 1, bad: 1 } ? i.felt.pick : "", words: long(i.felt.words) } }), ...(rb && { readBack: rb }), risks: (Array.isArray(i.risks) ? i.risks : []).map(str).filter(Boolean), goals: (Array.isArray(i.goals) ? i.goals : []).map(str).filter(Boolean),
      followUps: cleanFollowUps(i.followUps), ...(cleanAgreed(i.agreed) && { agreed: cleanAgreed(i.agreed) }), ...(cleanOthers(i.others).length && { others: cleanOthers(i.others) }),
      rms: rmsFields(i, sess, nextSteps, s.draft.note.rmsDetails, b.signedBy),
      // What the worker typed before Elaborate, so an auditor can compare. Label → original text.
      wordCounts: wordCounts(i, s.draft.note),
      typed: Object.fromEntries(Object.entries(i.typed && typeof i.typed === "object" ? i.typed : {}).slice(0, 20).map(([k, v]) => [str(k), String(v ?? "").slice(0, 3000)])),
      linked: str(i.linked) ? str(i.linked).split("\n").map((x) => x.trim()).filter(Boolean) : [],
      ...(s.prep && { prepUsed: usedPrep(s.prep, { open: openItems(view(r)), first }) }), // the Get ready this visit was done from
      ...(choice && { focus: { title: choice.title, risk: choice.risk, by: choice.by, worker: choice.worker, ...(choice.type && { type: choice.type }), ...(choice.custom && { custom: choice.custom }) } }), // a focus the worker wrote carries to next week's Get ready
      // Minutes from the server-stamped start to signing, and the target that applied (shown on the note, counted by managers).
      signedMins: minsSince(sess.startedAt, new Date().toISOString()), signTarget: sess.signWithinMins ?? SESSION_RULES.signWithinMins,
    });
    const rem = sess.signReminded && (store._todos?.[sess.worker] ?? []).find((t) => t.id === sess.signReminded.todoId);
    if (rem) Object.assign(rem, { done: true, doneAt: new Date().toISOString() }); // the reminder is done: the note is signed
    // Possible worries the worker said were not a concern: a second pair of eyes. Only a manager can close this.
    if (s.draft.notConcern?.length && i.safeguarding !== "concern") {
      const words = [...new Set((s.flags ?? []).filter((f) => f.type === "safeguarding" && f.status === "resolved" && ["draft", noteId].includes(f.noteId)).map((f) => f.line || f.text).filter(Boolean))].join(" / ").slice(0, 300);
      (s.flags ??= []).push({ id: `w${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, noteId, source: "second-look", type: "safeguarding", text: "", reason: `Check you agree this is not a concern.${words ? ` The note says: "${words}".` : ""} ${me.name} said: "${s.draft.notConcern.join(" ").slice(0, 300)}"`, by: me.name, role: me.role, at: new Date().toISOString(), status: "open", alert: "Team manager" });
    }
    // The roadmap after the session: the week is done (with proof or talk only, from its notes). If they chose something else,
    // the planned topic moves later (a new plan version), and a 5+ risk that would wait too long gets a check-in next week.
    if (stop && !followed) {
      const first = r.name.split(" ")[0], proof = !!(i.proof || files.length || (Array.isArray(i.proofNames) && i.proofNames.length));
      const u = choice && choice.type !== "review" && planAfterSession(r.risks, plan.weeks, n, choice, s.notes.at(-1).risks);
      if (u) newPlanVersion(plan, u.weeks, { date: today, at: new Date().toISOString(), by: b.signedBy, via: "after session", week: n, from: u.from, fromRisk: stop.risk, reason: `Changed after the session on ${ukDate(sess.date)}: ${choice.by === "resident" ? `${first} chose` : choice.by === "picked" ? `picked from the plan (${choice.worker} kept it):` : `${choice.worker} chose (${first} didn't mind)`} ${choice.title}`, movedTo: u.movedTo, checkIns: u.checkIns });
      s.notes.at(-1).planUpdate = `Plan updated: week ${n} ${UNFINISHED.test(str(i.outcome)) ? "visited, today's focus not finished" : `done${proof ? "" : " (talk only)"}`}${u ? `, on ${choice.title}. ${u.from} moved to week ${u.movedTo}.${u.checkIns.length ? ` Quick check-in on ${u.checkIns.join(" and ")} added to week ${n + 1}.` : ""} The plan before is kept as version ${plan.versions.length}.` : "."}`;
    }
    const crmSummary = withSteps(s.draft.note.crmSummary, nextSteps); // steps accepted after the draft was written
    keepSessionSheets((s.materials ??= []), s.prep?.guide?.material, s.proofs, { by: b.signedBy, at: new Date().toISOString(), noteId }); // the Materials tab keeps today's sheets
    if (promiseNews(cardsOf(r.id), s.notes.at(-1).followUps, { by: me.name, at: new Date().toISOString() })) mark(myKey(r.id));
    s.draft = s.prep = s.session = s.typing = null;
    if (nextVisit) bookVisit(r, nextVisit, me); // booked while signing
    save();
    analyseNote(r, noteId, i.proofNames);
    makeNext(r, b.signedBy); // the next visit's Get ready, in the background: signing never waits for it
    return { ok: true, crmSummary, noteId, rms: s.notes.at(-1).rms, planUpdate: s.notes.at(-1).planUpdate };
  },
  // Whole-file audit: rule checks (facts), then a redacted AI review. If the AI fails, the rules still give a report.
  "POST /api/audit": async (r, b) => {
    const date = (x) => (/^\d{4}-\d{2}-\d{2}$/.test(x ?? "") ? x : "");
    const asked = reqsOf(r.id).find((q) => q.open) ?? reqsOf(r.id)[0]; // the latest record request, when none is typed in
    const opts = { today: endDay(r), requestedBy: String(b.requestedBy ?? "").trim().slice(0, 100) || (asked ? asked.fromName || asked.from : ""), requestDate: date(b.requestDate) || (asked?.requestDate ?? ""), claimFrom: date(b.claimFrom) || r.moveIn, claimTo: date(b.claimTo) || endDay(r), due: date(b.due) || r.deadline };
    if (opts.requestDate > todayIso()) bad("The request date cannot be in the future.");
    if (opts.claimFrom > opts.claimTo) bad("The claim period starts after it ends.");
    const s = state(r.id), notes = allNotes(r), others = residents.filter((x) => x !== r);
    const full = { ...r, risks: withPlans(r.risks, s.riskPlans), proofs: allProofs(r), assessments: s.assessments, baseline: s.baseline }; // plans added on the Actions tab count
    const checks = checkFile(full, notes, others.map((x) => ({ name: x.name, notes: allNotes(x) })), opts);
    const { text, leftOut } = auditPrompt(full, notes, checks, opts);
    const red = redactor(r.name, others.map((x) => x.name));
    let ai = null, aiError = "";
    try {
      const raw = await ask("FILEAUDIT", red.redact(text));
      ai = { ...red.restore(raw), profile: red.restore(raw.profile, red.initials), findings: raw.findings.slice(0, 12).map(red.restore) };
    } catch (e) { console.error(e); aiError = e.message || "The AI review failed."; }
    const { scores, total } = finalScores(ai?.scores, checks.findings);
    const autoRed = [...checks.autoRed, ...(ai?.autoRed ? [ai.autoRed] : [])];
    const audit = {
      version: 2, ...checks, ai, aiError, leftOut, scores, total, autoRed, rag: ragFor(total, autoRed),
      requestedBy: opts.requestedBy, due: opts.due, worker: r.worker, moveIn: r.moveIn, deadline: r.deadline,
      summary: ai?.headline ?? `Rule checks only (the AI review could not run): ${checks.findings.length} findings, rating ${checks.rating}.`, actions: ai?.actions ?? [],
    };
    s.audit = audit;
    (s.auditHistory ??= []).push({ date: audit.today, score: total, rag: audit.rag }); // for the RSL trend; append-only
    save();
    return audit;
  },
  // Support log CSV: analysed in memory with the audit rules. Never saved and never sent to the AI.
  "POST /api/supportlog": (r, b) => {
    try { return analyseLog(String(b.csv ?? ""), r, residents.filter((x) => x !== r).map((x) => ({ name: x.name, notes: allNotes(x) }))); }
    catch (e) { bad(e.message); }
  },
  // Today's audit, live, with the saved runs for the day asked for (?date=), the days on record and the 4-week trend.
  "GET /api/day": (_, __, url, me) => {
    const today = ukDay(new Date()), asked = url.searchParams.get("date") ?? "", day = /^\d{4}-\d{2}-\d{2}$/.test(asked) ? asked : today;
    const runs = store.dayAudits ?? [], list = people(me), dayRuns = runs.filter((x) => x.day === day), pick = Number(url.searchParams.get("run"));
    const live = day === today ? dayAudit(list, day, { closeAt: CLOSE, kind: "live" }) : null;
    // The page shows one run: today's live one, or else the saved run picked (?run=), as the page picked it. That run is cut down to
    // this person; the day's other saved runs are just their kind and time (for the links), and other days just their dates.
    const shown = live ? null : dayRuns.find((_, i) => i === pick) ?? dayRuns.findLast((x) => x.kind === "close") ?? dayRuns.at(-1);
    const cut = (x) => (["agent", "rsl"].includes(me.role) ? countsOnly(x) : x);
    return { today, day, closeAt: CLOSE, live: live && cut(live), shown: shown ? { ...cut(scopeRun(shown, me)), index: dayRuns.indexOf(shown) } : null, saved: dayRuns.map((x) => ({ kind: x.kind, at: x.at })),
      days: [...new Set(runs.map((x) => x.day))].sort().reverse().slice(0, 60), trend: trend(list, today) };
  },
  // On demand: adds a new dated run. Earlier runs are kept as they were.
  "POST /api/day/run": (_, __, ___, me) => {
    const run = dayAudit(people(), ukDay(new Date()), { closeAt: CLOSE, kind: "on demand" });
    (store.dayAudits ??= []).push(run);
    addRuns([run]);
    return scopeRun(run, me);
  },
  // Worker audits (workeraudit.js). Admins, managers and auditors see every worker, a worker only their own, the RSL counts only.
  "GET /api/workers": (_, __, url, me) => listFor(me, summary(people(me), ukDay(new Date()), weeksOf(url))),
  "GET /api/worker": (_, __, url, me) => {
    const w = url.searchParams.get("w") ?? "";
    if (!canOpen(me, w) || (me.role === "manager" && !me.see({ worker: w }))) throw Object.assign(new Error("You do not have access to this worker audit. Workers can open their own; managers, admins and auditors can open any."), { status: 403 });
    return workerAudit(w, people(me), { today: ukDay(new Date()), weeks: weeksOf(url), signoffs: store.workerSignoffs ?? [] });
  },
  // A manager signs off a worker audit. Stored with who and when, added to the list, never overwritten.
  "POST /api/worker/signoff": (_, b, __, me) => {
    const by = me.name, w = String(b.worker ?? "");
    if (!["manager", "auditor", "admin"].includes(me.role)) bad("Only a manager, auditor or admin can sign off a worker audit.");
    if (!w) bad("Pick a support worker.");
    if (!by) bad("Add your name to sign off.");
    if (by === w) bad("You cannot sign off your own worker audit. Someone else must check your work.");
    if (!me.see({ worker: w })) throw Object.assign(new Error("This worker is not in your team."), { status: 403 });
    const a = workerAudit(w, people(), { today: ukDay(new Date()), weeks: Number(b.weeks) || 8, signoffs: store.workerSignoffs ?? [] });
    const entry = { worker: w, by, at: new Date().toISOString(), avg: a.avg, rag: a.rag, records: a.records, findings: a.findings, actions: a.actions };
    (store.workerSignoffs ??= []).push(entry);
    save();
    return entry;
  },
  // RSL governance (governance.js, docs/rsl-governance.md). Anonymised by construction: initials, references and figures only.
  "GET /api/rsl": (_, __, url, me) => {
    const g = govFor(me), { requests, settingsLog } = rslLogs(g.today);
    const f = flatOf(g), short = ({ properties, ...a }) => ({ ...lean(a), properties: properties.length });
    return { today: g.today, scale: !!scaleFacts, settings: g.settings, settingsLog: settingsLog.slice(-5), kinds: REQUEST_KINDS, overall: lean(g.overall),
      agentCount: g.agents.length, propertyCount: f.props.length, worst: g.agents.slice(0, 10).map(short), agentNames: g.agents.map((a) => a.name).sort(),
      providers: (f.providers ??= [...new Set(f.props.map((p) => p.provider).filter(Boolean))].sort()), topRisks: f.topRisks, changed: f.changed,
      months: (f.months ??= monthsOf([...f.byRef.values()], g.today)), flagCount: g.flags.length, flags: g.flags.slice(0, 8), requests };
  },
  // Any list, filtered, sorted and one page at a time: ?kind=agents|properties|tenants&q=&agent=&property=&provider=&rag=&flag=&audited=&sort=&dir=&page=
  "GET /api/rsl/list": (_, __, url, me) => {
    const p = Object.fromEntries(url.searchParams), kind = ["agents", "properties", "tenants"].includes(p.kind) ? p.kind : "agents";
    const out = listOf(govFor(me), kind, p);
    return kind === "tenants" ? out : { ...out, rows: out.rows.map(lean) };
  },
  "GET /api/rsl/agent": (_, __, url, me) => {
    const g = govFor(me), i = g.agents.findIndex((x) => x.name === url.searchParams.get("agent")), a = g.agents[i];
    if (!a) bad("That managing agent is not on file.");
    const facts = a.properties.flatMap((p) => p.rows), moves = facts.map((f) => f.moveIn).filter(Boolean).sort();
    return { ...lean(a), properties: a.properties.length, rank: i + 1, of: g.agents.length, overall: lean(g.overall), months: monthsOf(facts, g.today, 12),
      firstMoveIn: moves[0] ?? null, lastAudit: facts.map((f) => f.auditDate).filter(Boolean).sort().at(-1) ?? null,
      flags: g.flags.filter((f) => f.agent === a.name), requests: rslLogs(g.today).requests.filter((q) => q.agent === a.name) };
  },
  "GET /api/rsl/property": (_, __, url, me) => {
    const g = govFor(me), p = g.agents.find((x) => x.name === url.searchParams.get("agent"))?.properties.find((x) => x.id === url.searchParams.get("id"));
    if (!p) bad("That property is not on file.");
    return { agent: url.searchParams.get("agent"), ...lean(p), months: monthsOf(p.rows, g.today) };
  },
  // Flags, most urgent first, one page at a time: ?level=0|1|2&q=agent&page=
  "GET /api/rsl/flags": (_, __, url, me) => {
    const p = Object.fromEntries(url.searchParams), q = String(p.q ?? "").trim().toLowerCase();
    const list = govFor(me).flags.filter((f) => (!["0", "1", "2"].includes(p.level) || String(f.level) === p.level) && (!q || f.agent.toLowerCase().includes(q)));
    const size = p.all ? Math.max(1, list.length) : 50, pages = Math.max(1, Math.ceil(list.length / size)), page = Math.min(pages, Math.max(1, Number(p.page) || 1));
    return { total: list.length, page, pages, rows: list.slice((page - 1) * size, page * size) };
  },
  "GET /api/rsl/tenant": (_, __, url, me) => tenantSummary(govFor(me), url.searchParams.get("ref")) ?? bad("That tenant reference is not on file."),
  // Requests are open to the managing agent too: they hold no tenant data.
  "GET /api/rsl/requests": (_, __, ___, me) => rslLogs(ukDay(new Date())).requests.filter((q) => me.role !== "agent" || q.agent === orgOf(store._staff, me.name)),
  "POST /api/rsl/settings": (_, b, __, me) => {
    rslOnly(me);
    const by = String(b.by ?? "").trim().slice(0, 80);
    if (!by) bad("Add your name.");
    (store._rslSettings ??= []).push({ ...checkSettings(b), by, at: new Date().toISOString() });
    save();
    return { ok: true };
  },
  "POST /api/rsl/request": (_, b, __, me) => {
    rslOnly(me);
    const list = (store._rslRequests ??= []), q = requestFrom(b, govFor(me).agents.map((a) => a.name).filter((n) => n !== NO_AGENT), ukDay(new Date()), list.length);
    list.push(q);
    save();
    return q;
  },
  "POST /api/rsl/reply": (_, b, __, me) => {
    if (me?.role !== "agent") bad("Only the managing agent can reply to an RSL request.");
    const q = (store._rslRequests ?? []).find((x) => x.id === b.requestId);
    if (q && q.agent !== orgOf(store._staff, me.name)) throw Object.assign(new Error("This request is for another managing agent."), { status: 403 });
    const e = replyFrom(q, b);
    (store._rslReplies ??= []).push(e);
    save();
    return e;
  },
  // Personal to-dos: the signed-in person's own list (planner on the dashboard and Today). Not part of any tenant's file.
  "GET /api/mytodos": (_, __, ___, me) => { if (remindSign()) save(); return store._todos?.[me.name] ?? []; },
  "POST /api/mytodos": (_, b, __, me) => { const t = personalOp(((store._todos ??= {})[me.name] ??= []), b); save(); return t; },
  // A safeguarding concern raised from the quick tools, outside a session. Kept as an open safeguarding flag (never deleted),
  // so it shows at the top of the manager's "Needs your attention" until it is resolved.
  "POST /api/concern": (r, b, _, me) => {
    const text = String(b.text ?? "").trim().slice(0, 1000);
    if (!text) bad("Say what the concern is.");
    const f = raiseConcern(r, text, me);
    save();
    return f;
  },
  // Record requests (public/requests.js). Requests and their events are append-only; the state is worked out from them.
  "GET /api/requests": (_, __, ___, me) => {
    const see = (id) => { const r = residents.find((x) => x.id === id); return !!r && me.see(r); };
    const list = requestList(store._recReqs, store._recEvents, todayIso(), see), byId = new Map(residents.map((r) => [r.id, r])), ids = new Set(list.flatMap((q) => q.tenants.map((t) => t.id)));
    return { today: todayIso(), list, names: Object.fromEntries([...ids].map((id) => [id, byId.get(id).name])), workers: Object.fromEntries([...ids].map((id) => [id, byId.get(id).worker || ""])),
      rsl: Object.fromEntries(list.map((q) => [q.id, [...new Set(q.tenants.map((t) => byId.get(t.id).provider).filter(Boolean))].join(" and ") || "the RSL"])) };
  },
  "POST /api/requests/raise": (_, b, __, me) => {
    const canSee = (id) => { const r = residents.find((x) => x.id === id); return !!r && me.see(r); };
    const q = raiseRequest(b, { by: me.name, canSee, today: todayIso(), n: (store._recReqs ??= []).length + 1 });
    store._recReqs.push(q);
    const told = tellWorkers(q, me); // one message and one to-do per key worker
    save();
    return { ...q, told };
  },
  "POST /api/requests/update": (r, b, _, me) => {
    const q = (store._recReqs ?? []).find((x) => x.id === b.req), events = (store._recEvents ??= []);
    const e = requestEvent({ ...b, file: null }, q, events, { by: me.name, role: me.role, staff: store._staff, keyWorker: r.worker, gaps: b.op === "ready" && q ? fileGaps(fullOf(r, me), q.wants, todayIso()) : [] });
    if (e.op === "submit" && b.file) e.file = requestFile(q, r, b.file);
    events.push(e);
    save();
    return reqsOf(r.id).find((x) => x.id === q.id);
  },
  "POST /api/requests/withdraw": (_, b, __, me) => {
    const e = requestEvent({ ...b, op: "withdraw" }, (store._recReqs ?? []).find((x) => x.id === b.req), (store._recEvents ??= []), { by: me.name, role: me.role });
    store._recEvents.push(e);
    save();
    return e;
  },
  // Weekly report (weekly.js): this person's tenants, or one worker's for a lead; the RSL and the agent get figures only.
  "GET /api/weekly": (_, __, url, me) => weekOf(me, Object.fromEntries(url.searchParams)),
  "POST /api/weekly/summary": async (_, b, __, me) => {
    const w = weekOf(me, b), fig = (f, v, of) => (v == null ? "none" : `${v}${f.pct ? "%" : ""}${of != null ? ` of ${of} expected` : ""}`);
    const ai = await ask("WEEKLY", `WEEK: ${w.from} to ${w.to}\nFIGURES (last week in brackets):\n${w.figures.map((f) => `${f.label}: ${fig(f, f.value, f.of)} (${fig(f, f.before, f.beforeOf)})`).join("\n")}`);
    (store._aiLog ??= []).push({ at: new Date().toISOString(), who: me.name, role: me.role, action: "digest", what: `Weekly report summary, week of ${w.from} (${me.role})`, outcome: "summary shown", residentId: "" });
    save();
    return { ai };
  },
  // Quarterly review (public/review.js): the worker signs it, a manager signs it off; changes after that are late entries.
  "POST /api/review": (r, b, _, me) => {
    const s = state(r.id);
    s.reviews ??= [];
    const f = forReview(r), rec = saveReview(s.reviews, checkReview(b, f, Number(b.q), todayIso()), f, { by: me.name, at: new Date().toISOString(), code: formLabel("review", r.formSet) });
    // The new scores and goals go on file the same way as uploaded forms, so batteries, plans and audits use them.
    s.baseline ??= r.baseline ?? r.risks; // keep the move-in scores for the batteries
    (s.assessments ??= []).push({ date: todayIso(), files: [], problems: 0, riskForm: true, review: rec.q, ...afterReview(rec, r) });
    applyForms(r);
    save();
    return rec;
  },
  "POST /api/review/signoff": (r, b, _, me) => { const rec = signOffReview(state(r.id).reviews?.find((x) => x.q === Number(b.q)), { by: me.name, at: new Date().toISOString() }); save(); return rec; },
  "POST /api/review/late": (r, b, _, me) => { const rec = lateEntry(state(r.id).reviews?.find((x) => x.q === Number(b.q)), b, { by: me.name, at: new Date().toISOString() }); save(); return rec; },
  // The Residents list, one page at a time, only the tenants this person may see (caseload.js). Filters: see matches().
  "GET /api/caseload": (_, __, url, me) => {
    const p = Object.fromEntries(url.searchParams), mine = caseRows().filter((x) => me.see(x));
    const teams = me.role === "agent" ? [] : store._staff.filter((s) => s.role === "manager" && (me.role !== "manager" || me.see({ worker: s.name }))).map((s) => s.name).sort();
    const now = mine.filter((x) => !x.archived); // counts beside the ready-made folders on the left
    const counts = { all: now.length, attention: now.filter((x) => x.group === "attention").length, red: now.filter((x) => x.rag === "RED").length, mine: now.filter((x) => x.worker === me.name).length };
    // No key worker: shown at the top for admins and managers, with Assign (never hidden from them).
    const noWorker = ["admin", "manager"].includes(me.role) ? current().filter((r) => !r.worker && me.see(r)).map((r) => ({ id: r.id, name: r.name, room: r.room, was: r.workerWas, why: r.workerWhy })) : [];
    return { ...caseList(mine, p, caseCtx(p)), choices: choicesOf(now), teams, archived: mine.length - now.length, counts: { ...counts, noWorker: noWorker.length }, noWorker };
  },
  // ---------- Progress (public/outcomes.js): counted in code from signed notes, no AI ----------
  // The team view: one row per current tenant this person may see, sorted and one page at a time. ?weeks=4|8|12&sort=&worker=&page=
  "GET /api/progress": (_, __, url, me) => {
    const p = Object.fromEntries(url.searchParams), weeks = WINDOWS.includes(Number(p.weeks)) ? Number(p.weeks) : 8, today = todayIso(), key = `${today}|${weeks}`;
    if (progCache?.key !== key) progCache = { key, rows: current().map((r) => { const s = state(r.id); return [r, teamRow({ ...r, ...s, risks: withPlans(r.risks, s.riskPlans), notes: allNotes(r), proofs: [...r.proofs, ...(s.proofs ?? [])] }, today, weeks)]; }) };
    return { ...teamPage(progCache.rows.filter(([r]) => me.see(r)).map(([, x]) => x), p), weeks, today };
  },
  // The growth tree's settings: on or off (the resident's choice), milestones they chose, an award given from a signed note.
  "POST /api/growth": (r, b, _, me) => {
    const s = state(r.id), at = new Date().toISOString();
    s.growth = growthOp(s.growth ?? r.growth, b, allNotes(r), me.name, at, b.op === "cert" ? certChoices(view(r)) : []);
    if (b.op === "view") (store._accessLog ??= []).push({ at, who: me.name, role: me.role, residentId: r.id, resident: r.name, keyWorker: r.worker ?? "", what: "Showed them their own progress view" });
    save(); return s.growth;
  },
  // Saved views (filters with a name), each person's own, plus the ready-made ones.
  "GET /api/views": (_, __, ___, me) => ({ ready: readyViews(me), mine: store._views?.[me.name] ?? [] }),
  "POST /api/views": (_, b, __, me) => { const list = viewOp(store._views?.[me.name] ?? [], b); (store._views ??= {})[me.name] = list; save(); return list; },
  // "Our folders" (folders.js): the organisation's own groups of properties and residents. Managers and admins change them.
  "GET /api/folders": (_, __, ___, me) => folderList(store._folders ?? [], caseRows().filter((x) => me.see(x)), me),
  "POST /api/folders": (_, b, __, me) => { store._folders = folderOp(store._folders ?? [], b, me); save(); return folderList(store._folders, caseRows().filter((x) => me.see(x)), me); },
  // Bulk change on ticked tenants (ids) or on everything a filter matches (match: the query string). dry: say what would change, change nothing.
  // Each tenant goes through the same checks as one at a time; any that cannot change are listed with the reason. Logged in _bulkLog.
  "POST /api/bulk": (_, b, __, me) => {
    if (!BULK[b.op]) bad("Pick what to do.");
    const byId = new Map(residents.map((r) => [r.id, r])), match = b.match != null && Object.fromEntries(new URLSearchParams(String(b.match)));
    const ids = match ? caseList(caseRows().filter((x) => me.see(x)), { ...match, all: 1 }, caseCtx(match)).rows.map((x) => x.id) : Array.isArray(b.ids) ? [...new Set(b.ids.map(String))] : [];
    if (!ids.length) bad(match ? "Nothing you can see matches these filters." : "Tick at least one tenant.");
    if (ids.length > 2000) bad("That is more than 2,000 tenants. Narrow the filters first.");
    const dry = !!b.dry, today = todayIso(), reason = String(b.reason ?? "").trim().slice(0, 200);
    if (b.op === "reassign" && !reason) bad("Say why the key worker is changing. It goes in each tenant's history.");
    const each = b.op === "reassign"
      ? (r) => { if (isArchived(r)) bad("Moved out: the file is read-only."); const s = state(r.id), e = assignOp(store._staff, dry ? [] : (s.keyWorkers ??= []), { worker: b.worker, reason }, me, r.worker); return { from: e.from, to: e.worker }; }
      : (r) => { const s = state(r.id); archive(dry ? { ...s } : s, r, { ...b, by: me.name, role: me.role }, today); return { to: "Archived" }; };
    const out = bulkRun(ids.map((id) => byId.get(id)).filter(Boolean), (r) => me.see(r), each);
    if (!dry && out.changed.length) {
      if (b.op === "reassign") setWorkers();
      (store._bulkLog ??= []).push({ op: b.op, by: me.name, role: me.role, at: new Date().toISOString(), worker: String(b.worker ?? ""), reason, archiveReason: b.op === "archive" ? b.reason : "", note: String(b.note ?? "").slice(0, 200), changed: out.changed.map((x) => x.id), skipped: out.skipped.length });
      save();
    }
    return { dry, ...out };
  },
  // Lone working. Start: on the session screen (liveview.js). Starting again with the same tenant gives back the open visit.
  "POST /api/lone/start": (r, _, __, me) => {
    loneCheck();
    const open = [...visitsOf(store._loneLog).values()].find((v) => !v.endedAt && v.worker === me.name && v.residentId === r.id);
    if (open) return open;
    const visit = randomUUID(), dueAt = new Date(Date.now() + LONE_MINS * 6e4).toISOString();
    loneAdd({ kind: "start", visit, worker: me.name, residentId: r.id, resident: r.name, address: addressOf(r, propOf(r)), dueAt });
    return visitsOf(store._loneLog).get(visit);
  },
  // +30 min or +1 hour, from the chips or "I'm safe, add 30 min". From now if the visit is already past its end.
  "POST /api/lone/extend": (_, b, __, me) => {
    const v = myVisit(me, b.visit), mins = minsOk(b.mins) ?? bad("Add 30 minutes or 1 hour.");
    if (v.endedAt) bad("This visit has ended.");
    const dueAt = new Date(Math.max(Date.now(), Date.parse(v.dueAt)) + mins * 6e4).toISOString();
    loneAdd({ kind: "extend", visit: v.id, worker: me.name, mins, dueAt });
    return visitsOf(store._loneLog).get(v.id);
  },
  // Finish visit (how: finished) or "I've left safely" (how: left). Ending again changes nothing.
  "POST /api/lone/end": (_, b, __, me) => {
    const v = myVisit(me, b.visit);
    if (!v.endedAt) loneAdd({ kind: "end", visit: v.id, worker: me.name, how: b.how === "finished" ? "finished" : "left" });
    return visitsOf(store._loneLog).get(v.id);
  },
  // The discreet Help: a red alert for the manager now. The location comes after, once, if the phone allows it.
  "POST /api/lone/help": (_, b, __, me) => {
    const v = myVisit(me, b.visit), alert = randomUUID();
    loneAdd({ kind: "alert", visit: v.id, worker: me.name, alert, reason: "sos" });
    return { ok: true, alert };
  },
  "POST /api/lone/location": (_, b, __, me) => {
    const v = myVisit(me, b.visit), lat = Number(b.lat), lng = Number(b.lng), accuracy = Math.round(Number(b.accuracy) || 0);
    if (!v.alerts.some((a) => a.id === b.alert)) bad("That help message is not on this visit.");
    if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) bad("That location could not be read.");
    if (v.alerts.find((a) => a.id === b.alert).location) return { ok: true }; // once only
    loneAdd({ kind: "location", visit: v.id, worker: me.name, alert: b.alert, lat, lng, accuracy });
    return { ok: true };
  },
  // The worker's own open visits, with the server's clock: late ones get "Are you OK?".
  "GET /api/lone/mine": (_, __, ___, me) => { loneCheck(); return loneBoard(store._loneLog, (w) => w === me.name).out; },
  // Managers and admins: their team's visits now and open alerts (access.js: a manager sees their team).
  "GET /api/lone/now": (_, __, ___, me) => { loneCheck(); return { ...loneBoard(store._loneLog, canSeeWorker(me)), outOfHours: store._settings.outOfHours ?? "", onCall: store._settings.onCall ?? "" }; },
  "POST /api/lone/respond": (_, b, __, me) => {
    const outcome = ["safe", "escalated"].includes(b.outcome) ? b.outcome : bad('Pick "Contacted, safe" or "Escalated".');
    const v = [...visitsOf(store._loneLog).values()].find((x) => x.alerts.some((a) => a.id === b.alert));
    if (!v || !canSeeWorker(me)(v.worker)) bad("That alert is not for your team.");
    if (alertStatus(v.alerts.find((a) => a.id === b.alert)) === "safe") bad("This alert is already closed.");
    loneAdd({ kind: "response", visit: v.id, worker: v.worker, alert: b.alert, outcome, by: me.name });
    if (outcome === "safe" && !v.endedAt) loneAdd({ kind: "end", visit: v.id, worker: v.worker, how: "manager", by: me.name }); // safe and off the visit
    return { ok: true, outcome, outOfHours: store._settings.outOfHours ?? "", onCall: store._settings.onCall ?? "" };
  },
  "GET /api/lone/log": (_, __, url, me) => {
    const q = Object.fromEntries(url.searchParams), see = canSeeWorker(me);
    return { rows: loneRows(store._loneLog, see, q).slice(0, 500), workers: [...new Set(store._loneLog.map((e) => e.worker))].filter(see).sort() };
  },
  "GET /api/dashboard": (_, __, ___, me) => {
    const rows = current().filter((r) => me.see(r)).map((r) => ({ r, s: state(r.id) }));
    const notes = rows.flatMap(({ r }) => shapeFor(me, { ...r, notes: allNotes(r), proofs: allProofs(r) }).notes.map((n) => ({ ...n, resident: r.name, id: r.id }))).sort((a, b) => a.date.localeCompare(b.date));
    const count = (rag) => notes.filter((n) => n.rag === rag).length;
    return {
      residents: rows.length,
      notes: notes.length,
      rag: { GREEN: count("GREEN"), AMBER: count("AMBER"), RED: count("RED") },
      noRoadmap: rows.filter(({ s }) => !s.roadmap).map(({ r }) => r.name),
      people: rows.map(({ r, s }) => ({ id: r.id, name: r.name, property: r.property, worker: r.worker, weeksIn: weeksIn(r), notes: allNotes(r).length, lastNote: allNotes(r).at(-1)?.date ?? null, roadmap: !!s.roadmap, audit: s.audit ? { rag: s.audit.rag, total: s.audit.total } : null })),
      recent: notes.slice(-10).reverse(),
    };
  },
};

// RSL governance helpers. RSL_DATA points at a fictional scale file (scripts/rsl-scale.js) to try the page at 150,000 tenants.
// shortcut: the scale file is loaded whole into memory; at real scale the facts live in a database table (docs/rsl-governance.md).
const scaleFacts = process.env.RSL_DATA ? JSON.parse(readFileSync(join(ROOT, process.env.RSL_DATA), "utf8")).facts : null;
// The key behind each tenant's RSL reference: made once and kept, so references stay the same and cannot be worked back from an id.
if (!store._refSalt) { store._refSalt = randomUUID(); save(); }
const refOf = (id) => `T-${createHmac("sha256", store._refSalt).update(id).digest("hex").slice(0, 10).toUpperCase()}`;
const rslSettings = () => { const { by, at, ...s } = store._rslSettings?.at(-1) ?? DEFAULTS; return s; };
// One roll-up per day and settings, rebuilt after any save. Tenants' proofs are listed without re-hashing the files: only counts are needed.
// A housing provider's sign-in sees its own homes only (rslMay); an admin sees them all.
const govFor = (me) => {
  const org = rslOrg(me), today = ukDay(new Date()), key = `${today}|${JSON.stringify(rslSettings())}|${org}`;
  if (gov?.key === key) return gov.g;
  const names = residents.map((r) => r.name);
  const facts = scaleFacts ?? residents.filter(rslMay(org)).map((r) => { const s = state(r.id); return factsOf({ ...r, notes: allNotes(r), proofs: [...r.proofs, ...(s.proofs ?? [])] }, s, propOf(r), today, refOf(r.id), names); });
  gov = { key, g: rollup(facts, today, rslSettings()) };
  return gov.g;
};
// A saved day-audit run cut down to the tenants this person may see. shortcut: the run's overall counts stay whole-organisation (figures, no names).
// The managing agent and the RSL see how many, never which session or what was found: the titles say too much ("Safeguarding").
const countsOnly = (run) => ({ day: run.day, kind: run.kind, at: run.at, closeAt: run.closeAt, closed: run.closed, dayClosed: run.dayClosed, counts: run.counts, files: [], workers: [], overTime: [], unsignedAfterClose: [],
  items: run.items.map(({ status, signed }) => ({ status, signed })), carried: run.carried.map(() => ({})), findings: run.findings.map(() => ({})) });
const scopeRun = (run, me) => {
  if (["admin", "auditor"].includes(me.role)) return run;
  const byId = new Map(residents.map((r) => [r.id, r])), ok = (x) => { const r = byId.get(x.id); return r && me.see(r); }, keep = (k) => (run[k] ?? []).filter(ok);
  const items = keep("items"), carried = keep("carried"), names = new Set([...items, ...carried].map((x) => x.worker));
  return { ...run, items, carried, findings: keep("findings"), files: keep("files"), unsignedAfterClose: keep("unsignedAfterClose"), workers: (run.workers ?? []).filter((w) => names.has(w.worker)) };
};
// The figures without the per-property detail the API sends separately.
const lean = ({ rows, scoreSum, prevSum, prevN, ...x }) => x;
const rslLogs = (today) => ({ requests: requestState(store._rslRequests, store._rslReplies, today).reverse(), settingsLog: store._rslSettings ?? [] });
const rslOnly = (me) => { if (me?.role !== "rsl") bad("Only the RSL can do this."); };

sheetRoutes({ routes, residents, store, state, save, view, bad, ask, propOf, todayIso, proofDir: PROOF_DIR, sha256 }); // the two sheets for a resident to keep
const { judge, refreshPattern } = aiRoutes({ routes, residents, store, state, save, allNotes, allProofs, context, bad, ask, todayIso, fullOf, callRoute, makeSheet });
// The assistant's Apply runs a change through the same route, with the same checks, as if the person did it by hand
// (the same as the request handler below: their role, their tenants, archived files read-only, names from the sign-in).
async function callRoute(me, route, body) {
  const no = routeProblem(me, route);
  if (no) throw Object.assign(new Error(no), { status: 403 });
  const b = { ...body, role: me.role };
  for (const k of ["by", "signedBy", "author"]) if (k in b) b[k] = me.name;
  const r = residents.find((x) => x.id === b.id), path = route.split(" ")[1];
  if (!r) bad("That resident is not on file.");
  if (!me.see(r)) throw Object.assign(new Error(NOT_YOURS), { status: 403 });
  if (isArchived(r) && !OPEN_WHEN_ARCHIVED.has(path)) throw Object.assign(new Error(`${r.name} has moved out. Their file is read-only.`), { status: 409 });
  return routes[route](r, b, new URL(`http://x${path}`), me);
}

// The note check (score and RAG), run when the draft is written and again after each fix the worker accepts.
const auditDraft = async (r, d) => {
  const was = JSON.stringify(d.note);
  // Written without the AI: only the rule checks score it, never GREEN, and it says a person must read it.
  const audit = d.input.plain ? { scores: { riskAssessed: 3, personCentred: 3, supportDelivered: 3, outcomeBased: 2, honestRecords: 3 }, total: 14, rag: "AMBER", fixBeforeApproval: [], goodPractice: [], plain: true } : await ask("AUDIT", `${context(r)}\n\nDRAFT NOTE TO AUDIT:\n${JSON.stringify(d.note)}\nPROOF SAVED: ${[d.input.proof, ...(d.input.proofNames || [])].filter(Boolean).join("; ") || "none"}\nNEXT PLANNED SESSION (set by the app, on file): ${nextVisitDate(view(r), d.input.date || todayIso())}`);
  // How much the worker wrote, and how much after Elaborate, so an auditor can see both.
  audit.wordCounts = wordCounts(d.input, d.note);
  // Rule checks cap the AI's scores (scoreNote): no proof, no resident's words, [NOT GIVEN] parts, no next step. Any RMS-text problem makes it RED.
  const i = d.input;
  Object.assign(audit, scoreNote(audit, d.note.sections.map((x) => `${x.heading}: ${x.text}`).join("\n"), { words: String(i.words || "").trim(), proof: [i.proof, ...(i.proofNames || [])].filter(Boolean).join("; "), steps: [...(i.nextSteps || []), ...(d.suggested || [])], risks: riskBase(r) }, d.rmsProblems ?? []));
  d.auditStale = JSON.stringify(d.note) !== was; // a fix accepted while this check ran: the note still needs checking
  return (d.audit = audit);
};
const applyEdit = routes["POST /api/edit/apply"];
routes["POST /api/edit/apply"] = async (r, b, url, who) => {
  const d = applyEdit(r, b, url, who);
  // A run of fixes skips the slow full AI re-check on each Accept (recheck: false) and asks for one at the end (/api/edit/recheck).
  if (b.accepted?.length) { if (b.recheck === false) d.auditStale = true; else await auditDraft(r, d); save(); }
  return d;
};
routes["POST /api/edit/recheck"] = async (r) => {
  const d = state(r.id).draft;
  if (!d?.note) bad("There is no draft note to check.");
  await auditDraft(r, d); save();
  return d;
};
// Fix list on Check and sign: the worker adds a missing detail in their own words. It joins what they typed for "What we did",
// then the whole note is written again from all their answers and checked again (same rules as the first time).
routes["POST /api/draft/extra"] = async (r, b, url, who) => {
  const d = state(r.id).draft;
  if (!d?.input) bad("There is no draft note to add to. Write the note first.");
  const text = String(b.text ?? "").replace(/\s+/g, " ").trim().slice(0, 1000);
  if (!text) bad("Type the missing details first.");
  const input = { ...d.input, summary: `${String(d.input.summary ?? "").trim()}\n${text}`.trim() };
  return routes["POST /api/write"](r, input, url, who);
};
// Fix list on Check and sign: a fact only the worker knows (what came out of it, the proof, something they did), in their own words.
// No AI: the answer goes into the input and the matching part of the note, then the note is checked again.
// safeguarding: the worker's answer to a safeguarding must-fix item (who they told, when, is the resident safe), added to the concern.
const ANSWER = { outcome: ["What came out of it", "replace"], proof: ["Proof", "replace"], did: ["What we did", "add"], safeguarding: ["Safeguarding", "add", "safeguardingNote"] };
routes["POST /api/draft/answer"] = async (r, b) => {
  const d = state(r.id).draft, [heading, how, field = b.key] = ANSWER[b.key] ?? [];
  if (!d) bad("There is no draft note to change.");
  // Read back, and the tenant puts their own words right: the exact old words are swapped wherever the note has them.
  if (["words", "matters", "helped"].includes(b.key)) {
    const box = b.key === "words" ? d.input : (d.input.agreed ??= {}), was = String(box[b.key] ?? "").trim().replace(/^["“]([^"“”]*)["”]$/, "$1"), now = String(b.text ?? "").replace(/["“”]/g, "'").replace(/\s+/g, " ").trim().slice(0, 1000);
    if (!now) bad("Type their words first.");
    const old = [was, was.replace(/["“”]/g, "'")].find((x) => x && d.note.sections.some((s) => s.text.includes(`"${x}`) || s.text.includes(`“${x}`)));
    if (!old) bad("The note does not have those words exactly. Change them in the parts above, then write the note again.");
    const swap = (x) => ['"', "“"].reduce((out, q) => out.split(q + old).join(q + now), String(x ?? "")); // only where they are quoted: the same word elsewhere is not theirs
    for (const s of d.note.sections) s.text = swap(s.text);
    for (const k of ["crmSummary", "rmsDetails"]) d.note[k] = swap(d.note[k]);
    box[b.key] = now; d.auditStale = true;
    refreshPattern(r, d); await auditDraft(r, d); save();
    return d;
  }
  if (!heading) bad("Unknown part of the note.");
  const text = String(b.text ?? "").replace(/\s+/g, " ").trim().slice(0, 1000);
  if (!text) bad("Type your answer first.");
  if (b.key === "safeguarding" && !fewWords(text)) bad("Say a bit more: what was the worry, and what did you do about it?");
  const i = d.input, sec = d.note.sections.find((s) => s.heading.toLowerCase().startsWith(heading.toLowerCase()));
  // A worry was looked at. A concern: the app's own "no concerns today" goes from the rest of the note, before the answer joins it. Never inside
  // quote marks (their words stay exact), and never "no concerns about rent". Not a concern: the check stands, with the worker's reason beside it.
  if (b.key === "safeguarding") {
    d.worryAnswers = [...(d.worryAnswers ?? []), text];
    const worry = ["concern", "none"].includes(b.worry) ? b.worry : /\bnot a (?:safeguarding )?(?:concern|worry)\b/i.test(text) ? "none" : "concern";
    if (worry === "none") (d.notConcern ??= []).push(text); // a manager looks at it again after signing
    if (worry === "concern" && i.safeguarding === "none" && (b.worry || (state(r.id).flags ?? []).some((f) => f.noteId === "draft" && f.type === "safeguarding" && f.status === "resolved"))) {
      const NONE = /\b(?:there (?:were|was) )?no (?:safeguarding (?:concerns?|worries)|(?:concerns?|worries)(?= today| (?:were |was )?(?:raised|noted)))(?: (?:were|was))?(?: raised| noted)?(?: today)?|(?<=safeguarding(?: check)?: )no (?:concerns?|worries)/gi;
      const fixNone = (t, own) => String(t ?? "").split(/("[^"\n]*"|“[^”\n]*”)/).map((x, k) => (k % 2 ? x : x.replace(NONE, own ? "A worry came up today" : "a worry was looked at today, see Safeguarding"))).join("");
      for (const s of d.note.sections) s.text = fixNone(s.text, s === sec);
      for (const k of ["crmSummary", "rmsDetails"]) d.note[k] = String(d.note[k] ?? "").split("\n").map((l) => (l.startsWith("Safeguarding: ") ? `Safeguarding: ${fixNone(l.slice(14), true)}` : fixNone(l, false))).join("\n");
      i.safeguarding = "concern"; // the record and next time's Get ready carry it
    }
  }
  if (b.key !== "safeguarding") { const f = b.key === "did" ? "summary" : field; (d.kept ??= []).push({ field: f, text, add: how === "add", was: String(i[f] ?? "").trim() }); }
  if (b.key === "did") i.summary = `${i.summary ?? ""} ${text}`.trim(); else i[field] = how === "add" && !String(i[field] ?? "").includes(text) ? `${i[field] ?? ""} ${text}`.trim() : how === "add" ? i[field] : text;
  const next = (old) => (how !== "add" ? text : String(old).includes(text) ? old : `${old} ${text}`); // the same answer twice is said once
  if (sec) sec.text = next(sec.text); else d.note.sections.push({ heading, text, source: "worker" });
  const line = new RegExp(`(${heading}(?: together)?: )([^\\n]*)`);
  for (const k of ["crmSummary", "rmsDetails"]) d.note[k] = b.key === "did" && !line.test(d.note[k]) ? `${d.note[k] ?? ""}\n\nWhat we did together: ${text}`.trim() : String(d.note[k] ?? "").replace(line, (_, h, old) => h + next(old));
  d.auditStale = true; // until the check below has run: if it fails, the old score can't be used to sign
  refreshPattern(r, d);
  await auditDraft(r, d);
  save();
  return d;
};

// ---------- Staff chats (chat.js). Members only; shared app items are links, checked again for each reader. ----------
store._chats ??= [];
store._chatMsgs ??= [];
store._chatLog ??= []; // append-only: membership changes, and the words of edited or deleted messages
store._chatRead ??= {};
const CHAT_DIR = (id) => join(DATA, "chat-uploads", id);
const chatOf = (id) => store._chats.find((c) => c.id === id);
// Would this person be let into this tenant's file? The same rule as every other route (access.js).
const mayFor = (person) => { const see = seer(person, { staff: store._staff, properties: db.properties }); return (r) => see(r, peek[r.id]?.session); };
const roleOf = (name) => store._staff.find((s) => s.name === name)?.role ?? "";
// Live updates: each open app keeps one stream. Events carry only which chat changed, never words; the app then asks again.
const streams = new Set();
const ping = (names, chat, extra = {}) => { for (const s of streams) if (names.includes(s.name)) s.res.write(`data: ${JSON.stringify({ chat, ...extra })}\n\n`); };
setInterval(() => { for (const s of streams) s.res.write(": keep-alive\n\n"); }, 25e3).unref();
// What the sender is sharing from the app, checked against what the sender may open.
const workerSeen = (me, w) => canOpen(me, w) && (me.role !== "manager" || seer(me, { staff: store._staff })({ worker: w }));
const shareOf = (b, me) => {
  if (b?.kind === "worker") { // a worker audit: same rule as GET /api/worker
    const w = String(b.worker ?? "");
    if (!workerSeen(me, w)) throw Object.assign(new Error("You do not have access to this worker audit."), { status: 403 });
    const a = workerAudit(w, people(me), { today: ukDay(new Date()), weeks: 8, signoffs: store.workerSignoffs ?? [] });
    return { kind: "worker", worker: w, name: `Worker audit: ${w}`, today: ukDay(new Date()), avg: a.avg, rag: a.rag, top: topFindings(a.findings) };
  }
  const r = residents.find((x) => x.id === b?.id);
  if (!r || !["worker", "manager", "auditor", "admin"].includes(me.role) || !me.see(r)) throw Object.assign(new Error(NOT_YOURS), { status: 403 });
  if (b.kind === "resident") return { kind: "resident", id: r.id, name: `${r.name}'s file` };
  if (b.kind === "audit") { // a snapshot of the audit as it was sent; the open task count stays live (shareView)
    const a = state(r.id).audit;
    if (a?.version !== 2) bad("This tenant has no audit to send yet. Run the audit first.");
    return { kind: "audit", id: r.id, name: `Support audit, ${a.today}`, today: a.today, total: a.total, rag: a.rag, reason: auditReason(a), top: topFindings([...a.findings, ...(a.ai?.findings ?? [])]) };
  }
  if (b.kind === "folder") { if (!FOLDERS.includes(b.folder)) bad("Pick a folder."); return { kind: "folder", id: r.id, folder: b.folder, name: `${folderName(b.folder, r.formSet)} folder` }; }
  if (b.kind === "proof") { const p = (state(r.id).proofs ?? []).find((x) => x.file === b.file); if (!p) bad("That file is not on the tenant's file."); return { kind: "proof", id: r.id, file: p.file, name: p.name }; }
  if (b.kind === "form") { const f = formFiles(r).find((x) => x.file === b.file); if (!f) bad("That form is not on the tenant's file."); return { kind: "form", id: r.id, file: f.file, name: f.name }; }
  bad("Pick something to share.");
};
// A file from the phone or computer: same types and size as proofs, stamped by the server and fingerprinted, never overwritten.
const attachOf = (chat, b) => {
  const name = String(b.name || "file").replace(/[^\w. -]+/g, "_").slice(-80);
  if (!["application/pdf", "image/png", "image/jpeg", "image/webp"].includes(b.type)) bad(`${name}: send a PDF, or a PNG, JPEG or WebP image.`);
  if (typeof b.data !== "string" || b.data.length * 0.75 > 10e6) bad(`${name} is over 10 MB.`);
  const at = new Date().toISOString(), bytes = Buffer.from(b.data, "base64"), file = `${at.replace(/[:.]/g, "-")}-${name}`;
  mkdirSync(CHAT_DIR(chat.id), { recursive: true });
  writeFileSync(join(CHAT_DIR(chat.id), file), bytes, { flag: "wx" });
  return { name, file, type: b.type, size: bytes.length, at, sha256: sha256(bytes) };
};
// A shared item as this reader sees it: the tenant check for tenant items, the worker audit rule for worker audits.
// Plan cards carry each task's live state, audit cards the open task count.
const shareView = (sh, me, may) => {
  if (!sh) return null;
  if (sh.kind === "worker" || sh.kind === "staffplan") return workerSeen(me, sh.worker) ? (sh.kind === "staffplan" ? { ...sh, ...planLine(store._staffPlans[sh.worker], ukDay(new Date())) } : sh) : { kind: sh.kind, blocked: true, label: NO_ACCESS };
  const r = residents.find((x) => x.id === sh.id), out = shareFor(sh, me, r, may);
  if (out.blocked) return out;
  const tasks = actionState(state(r.id)).filter((a) => a.source === "audit");
  if (sh.kind === "audit") Object.assign(out, { keyWorker: r.worker, openTasks: tasks.filter((a) => ["open", "done"].includes(a.status)).length, latest: state(r.id).audit?.today === sh.today });
  if (sh.kind === "plan") Object.assign(out, { keyWorker: r.worker, tasks: sh.tasks.map((id) => tasks.find((a) => a.id === id)).filter(Boolean)
    .map(({ id, text, owner, by, due, severity, status, closedBy, reason }) => ({ id, text, owner, by, due, severity, status, closedBy, reason })) });
  return out;
};
// Something changed on a tenant's tasks: tell the chats that show a card for that tenant.
const pingCards = (id) => {
  const chats = new Set(store._chatMsgs.filter((m) => ["plan", "audit"].includes(m.share?.kind) && m.share.id === id).map((m) => m.chat));
  for (const c of chats) { const chat = chatOf(c); if (chat) ping(chat.members, chat.id); }
};
const readAt = (me, id) => store._chatRead[me.name]?.[id] ?? "";
const chatList = (me) => store._chats.filter((c) => isMember(c, me.name)).map((c) => summaryFor(c, store._chatMsgs, me, readAt(me, c.id)))
  .sort((a, b) => (b.last?.at ?? "").localeCompare(a.last?.at ?? ""));
routes["GET /api/chats"] = (_, __, ___, me) => {
  const mine = chatList(me);
  return { chats: mine, unread: mine.reduce((n, c) => n + c.unread, 0), mentions: mine.reduce((n, c) => n + c.mentions, 0),
    // Admins see other groups' names and members (to manage them), never their messages.
    others: me.role === "admin" ? store._chats.filter((c) => c.kind === "group" && !isMember(c, me.name)).map((c) => ({ id: c.id, name: c.name, members: c.members })) : [],
    people: store._staff.filter((s) => s.name !== me.name).map((s) => ({ name: s.name, role: s.role })), canAdd: pickable(me, store._staff) };
};
routes["GET /api/chats/messages"] = (_, __, url, me) => {
  const chat = chatOf(url.searchParams.get("chat"));
  memberOnly(chat, me);
  const msgs = store._chatMsgs.filter((m) => m.chat === chat.id), may = mayFor(me);
  const last = msgs.at(-1)?.at ?? "";
  if (last && last > readAt(me, chat.id)) { (store._chatRead[me.name] ??= {})[chat.id] = last; save(); }
  return { chat: { ...summaryFor(chat, store._chatMsgs, me, last), members: chat.members.map((n) => ({ name: n, role: roleOf(n) })) },
    messages: msgs.map((m) => shapeMessage(m, store._chatMsgs, me, shareView(m.share, me, may))) };
};
routes["POST /api/chats/create"] = (_, b, __, me) => {
  const chat = createChat(store._chats, store._chatLog, store._staff, me, b);
  save();
  ping(chat.members, chat.id);
  return summaryFor(chat, store._chatMsgs, me);
};
routes["POST /api/chats/members"] = (_, b, __, me) => {
  const chat = chatOf(b.chat), before = [...(chat?.members ?? [])];
  changeMembers(chat, store._chatLog, store._staff, me, b);
  save();
  ping([...new Set([...before, ...chat.members])], chat.id);
  return { ok: true, members: chat.members };
};
routes["POST /api/chats/leave"] = (_, b, __, me) => {
  const chat = chatOf(b.chat);
  leaveChat(chat, store._chatLog, me);
  save();
  ping([...chat.members, me.name], chat.id);
  return { ok: true };
};
routes["POST /api/chats/send"] = (_, b, __, me) => {
  const chat = chatOf(b.chat);
  memberOnly(chat, me);
  const share = b.share ? shareOf(b.share, me) : null;
  if (share?.id && b.confirmShare !== true) {
    const r = residents.find((x) => x.id === share.id), cannot = cannotSee(chat, store._staff, r, mayFor);
    if (cannot.length) throw Object.assign(new Error(`${cannot.length === 1 ? "1 person" : `${cannot.length} people`} in this chat cannot open this tenant's file: ${cannot.join(", ")}. They will see "You don't have access to this".`), { status: 409, extra: { cannotSee: cannot } });
  }
  const m = postMessage(store._chatMsgs, chat, me, b, { share, attach: b.attach ? "pending" : null }); // checks the words before any file is written
  if (b.attach) try { m.attach = attachOf(chat, b.attach); } catch (e) { store._chatMsgs.pop(); throw e; }
  save();
  ping(chat.members.filter((n) => n !== me.name), chat.id, { from: me.name });
  for (const n of m.mentions) ping([n], chat.id, { mention: me.name, name: chat.kind === "group" ? chat.name : "" });
  return { ok: true, id: m.id };
};
routes["POST /api/chats/edit"] = (_, b, __, me) => {
  const chat = chatOf(b.chat);
  editMessage(store._chatMsgs, store._chatLog, chat, me, b);
  save();
  ping(chat.members, chat.id);
  return { ok: true };
};
routes["POST /api/chats/delete"] = (_, b, __, me) => {
  const chat = chatOf(b.chat);
  deleteMessage(store._chatMsgs, store._chatLog, chat, me, b);
  save();
  ping(chat.members, chat.id);
  return { ok: true };
};
// "Make action plan" on an audit card, or "+ Task" on a message: real audit tasks (POST /api/actions rules), and a plan card
// in the chat that lists them. Each task keeps the chat and the card's message, to link back.
routes["POST /api/chats/plan"] = (r, b, __, me) => {
  const chat = chatOf(b.chat);
  memberOnly(chat, me);
  if (!LEADS.includes(me.role)) throw Object.assign(new Error("Only a manager, auditor or admin can make an action plan."), { status: 403 });
  if (!r) bad("Pick the tenant these tasks are for."); // the tenant check (me.see) has already run on b.id
  const from = store._chatMsgs.find((m) => m.id === b.msg && m.chat === chat.id && !m.removedAt);
  if (!from) bad("That message is not there.");
  const tasks = planTasks(b.tasks, (name) => { const s = store._staff.find((x) => x.name === name); return !!s && ["worker", "manager", "auditor", "admin"].includes(s.role) && mayFor(s)(r); });
  const m = postMessage(store._chatMsgs, chat, me, { replyTo: from.id }, { share: { kind: "plan", id: r.id, name: `Action plan for ${r.name}`, tasks: [] } });
  for (const t of tasks) {
    const a = actionOp(state(r.id), { op: "add", source: "audit", by: me.name, ...t });
    Object.assign(a, { chat: chat.id, msg: m.id });
    m.share.tasks.push(a.id);
  }
  save();
  ping(chat.members, chat.id);
  return { ok: true, id: m.id, tasks: m.share.tasks };
};
// Staff action plans (public/staffplan.js). A worker sees only their own; managers their team; auditors and admins everyone
// (the same rule as tenants: me.see). The RSL and the managing agent are refused by access.js.
store._staffPlans ??= {};
const planWorker = (me, w) => {
  if (!store._staff.some((s) => s.name === w && s.role === "worker") && !store._staffPlans[w]) bad("Pick a support worker.");
  if (me.role === "worker" ? w !== me.name : !me.see({ worker: w })) throw Object.assign(new Error("You don't have access to this action plan. Workers see their own; managers their team."), { status: 403 });
  return (store._staffPlans[w] ??= []);
};
routes["GET /api/staffplan"] = (_, __, url, me) => {
  const w = url.searchParams.get("w") || me.name, plans = planWorker(me, w), today = ukDay(new Date());
  return { worker: w, today, active: activePlan(plans) && planView(activePlan(plans), today), history: plans.slice(0, activePlan(plans) ? -1 : undefined).reverse().map((p) => planView(p, today)) };
};
// One line per worker this person may see, for #/workers, the all-staff summary and the oversight list.
routes["GET /api/staffplans"] = (_, __, ___, me) => {
  const today = ukDay(new Date()), names = new Set([...store._staff.filter((s) => s.role === "worker").map((s) => s.name), ...Object.keys(store._staffPlans)]);
  return Object.fromEntries([...names].filter((w) => (me.role === "worker" ? w === me.name : me.see({ worker: w }))).map((w) => [w, planLine(store._staffPlans[w], today)]));
};
routes["POST /api/staffplan"] = (_, b, __, me) => {
  const w = String(b.worker ?? ""), plans = planWorker(me, w), today = ukDay(new Date()), was = activePlan(plans);
  const out = planOp(plans, { ...b, worker: w }, me, today);
  if (b.op === "send") {
    // To the worker: a one-to-one chat message with the plan as a PDF, made in the browser by the PDF maker.
    const chat = createChat(store._chats, store._chatLog, store._staff, me, { kind: "direct", with: w });
    const m = postMessage(store._chatMsgs, chat, me, { text: `Your action plan is ready: ${out.actions.length} action${out.actions.length === 1 ? "" : "s"}. Open it from your Today page, mark each one done and add a short note on what you did.` },
      { share: { kind: "staffplan", worker: w, name: `Action plan for ${w}`, plan: out.id }, attach: b.pdf ? "pending" : null });
    if (b.pdf) try { m.attach = attachOf(chat, b.pdf); } catch (e) { store._chatMsgs.pop(); plans.pop(); if (was) { delete was.endedAt; delete was.ended; } throw e; }
    out.chat = chat.id;
    ping(chat.members.filter((n) => n !== me.name), chat.id, { from: me.name });
  }
  // The staff audit log (each person's History tab): who sent or signed off whose plan, and when.
  if (b.op !== "done") store._staffLog.push({ kind: "plan", op: b.op === "send" ? "sent" : "signed off", name: w, plan: plans.at(-1).id, actions: plans.at(-1).actions.length, by: me.name, at: new Date().toISOString() });
  save();
  return planView(plans.at(-1), today);
};

// The chat's audit log: admins for any chat, managers for chats they are in.
routes["GET /api/chats/audit"] = (_, __, url, me) => {
  const chat = chatOf(url.searchParams.get("chat"));
  if (!chat) throw Object.assign(new Error("That chat does not exist."), { status: 404 });
  if (me.role !== "admin" && !(["manager", "auditor"].includes(me.role) && isMember(chat, me.name))) throw Object.assign(new Error("Only an admin, or a manager or auditor in this chat, can read its audit log."), { status: 403 });
  return [...store._chatLog.filter((e) => e.chat === chat.id)].reverse();
};

const VENDOR = {
  "/vendor/transformers.min.js": "@huggingface/transformers/dist/transformers.min.js",
  "/vendor/ort-wasm-simd-threaded.asyncify.mjs": "onnxruntime-web/dist/ort-wasm-simd-threaded.asyncify.mjs",
  "/vendor/ort-wasm-simd-threaded.asyncify.wasm": "onnxruntime-web/dist/ort-wasm-simd-threaded.asyncify.wasm",
  "/vendor/ort-wasm-simd-threaded.mjs": "onnxruntime-web/dist/ort-wasm-simd-threaded.mjs",
  "/vendor/ort-wasm-simd-threaded.wasm": "onnxruntime-web/dist/ort-wasm-simd-threaded.wasm",
};
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json", ".mp4": "video/mp4", ".jpg": "image/jpeg", ".webp": "image/webp" };
// pdf.js (Mozilla, Apache-2.0) for the file viewer (public/viewer.js): only these two files, from node_modules, so it never comes from a CDN.
const PDFJS = { "/pdfjs/pdf.min.mjs": "build/pdf.min.mjs", "/pdfjs/pdf.worker.min.mjs": "build/pdf.worker.min.mjs" };

// ---------- Council lists and batches (public/requests.js, councillist.js) ----------
// Paste a council list → one batch request → each key worker told → workers mark ready → admin sends to the RSL →
// the RSL downloads the pack and marks it sent to the council. Every step is a new event: nothing is edited or removed.
const reqById = (id) => (store._recReqs ?? []).find((q) => q.id === id);
const shortDay = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const liveStaff = (name) => store._staff.some((s) => s.name === name && !s.disabled);
// One chat message and one to-do per key worker per batch, listing only their own tenants. No key worker: the person who raised it.
// kind: new | soon (2 days before the due date) | overdue. Reminders leave out tenants already ready. Returns who was told.
const tellWorkers = (q, from, kind = "new") => {
  const evs = evOf(q), by = new Map();
  for (const id of q.residentIds) {
    const r = residents.find((x) => x.id === id), t = tenantState(q, evs, id);
    if (!r || t.submitted || (kind !== "new" && q.wants.every((k) => t.items[k]))) continue;
    const w = r.worker && liveStaff(r.worker) ? r.worker : from.name;
    by.set(w, [...(by.get(w) ?? []), r]);
  }
  for (const [w, list] of by) {
    const n = list.length, lead = { new: "", soon: "Reminder, due in 2 days. ", overdue: "Overdue. " }[kind];
    const text = `${lead}${n} of your residents ${n === 1 ? "is" : "are"} in ${q.name} (${q.id}), due ${shortDay(q.due)}: ${list.map((r) => r.name).join(", ")}. On each file open Requests, tick what they asked for and press Mark ready.`;
    personalOp(((store._todos ??= {})[w] ??= []), { op: "add", text: `${lead}Get ${n} file${n === 1 ? "" : "s"} ready for ${q.name} (${q.id})`.slice(0, 200), due: q.due });
    if (w !== from.name && liveStaff(w)) {
      const chat = createChat(store._chats, store._chatLog, store._staff, from, { kind: "direct", with: w });
      postMessage(store._chatMsgs, chat, from, { text, confirmSensitive: true });
      ping([w], chat.id, { from: from.name });
    }
  }
  return [...by.keys()];
};
// Once a day: a reminder 2 days before the due date and one when it is overdue, each sent once per batch.
const remindTick = () => {
  const today = todayIso();
  if (store._remindDay === today) return;
  store._remindDay = today;
  const soon = new Date(Date.parse(`${today}T12:00:00Z`) + 2 * 864e5).toISOString().slice(0, 10);
  for (const q of store._recReqs ?? []) {
    const b = batchState(q, evOf(q)), kind = q.due < today ? "overdue" : q.due <= soon ? "soon" : null;
    if (!kind || b.sent || b.withdrawn || b.council || b.reminded.includes(kind)) continue;
    const to = tellWorkers(q, { name: q.by, role: "admin" }, kind);
    if (to.length) store._recEvents.push({ req: q.id, id: "", op: "remind", kind, to, by: "Pathway", role: "system", at: new Date().toISOString() });
  }
  save();
};

routes["POST /api/requests/match"] = async (_, b, __, me) => {
  const rows = linesOf({ text: b.text, file: b.file });
  // The AI only reads lines no rule could match, and only once the DPIA is signed off. It never sees the tenant list.
  const aiRead = store._settings.dpiaSignedOff ? async (lines) => {
    (store._aiLog ??= []).push({ at: new Date().toISOString(), who: me.name, role: me.role, action: "council-list", what: `Read ${lines.length} council list line${lines.length === 1 ? "" : "s"} that could not be matched`, outcome: "shown as possible matches", residentId: "" });
    return (await ask("COUNCILLINES", `LINES:\n${JSON.stringify(lines)}`)).lines;
  } : null;
  const out = await matchLines(rows, residents.filter((r) => me.see(r)), { refsOf: (r) => [r.id, refOf(r.id), r.hbClaim?.ref, r.ref], aiRead });
  if (aiRead) save();
  return { ...out, ai: !!aiRead };
};

// The RSL people for a batch: RSL accounts whose organisation runs one of its tenants' properties.
const rslPeople = (q) => { const provs = new Set(q.residentIds.map((id) => residents.find((r) => r.id === id)?.provider).filter(Boolean)); return store._staff.filter((s) => s.role === "rsl" && !s.disabled && provs.has(s.org)); };
const tellRsl = (q, me, text) => { for (const s of rslPeople(q)) { const chat = createChat(store._chats, store._chatLog, store._staff, me, { kind: "direct", with: s.name }); postMessage(store._chatMsgs, chat, me, { text, confirmSensitive: true }); ping([s.name], chat.id, { from: me.name }); } };
const NAMES_WORD = "Names are left out until an admin allows them for this batch.";
routes["POST /api/requests/send"] = (_, b, __, me) => {
  const q = reqById(b.req), evs = (store._recEvents ??= []), ctx = { by: me.name, role: me.role, today: todayIso() };
  const e = batchEvent({ op: "send" }, q, evs, ctx), g = b.named ? batchEvent({ op: "grant", reason: b.reason }, q, evs, ctx) : null; // both checked before either is kept
  evs.push(e, ...(g ? [g] : []));
  tellRsl(q, me, `${q.name} (${q.id}) is ready: ${q.residentIds.length} tenant${q.residentIds.length === 1 ? "" : "s"}, due ${shortDay(q.due)}. Open Governance, then Record requests, to download the pack.${g ? "" : ` ${NAMES_WORD}`}`);
  save();
  return { ok: true, told: rslPeople(q).map((s) => s.name) };
};
routes["POST /api/requests/grant"] = (_, b, __, me) => {
  const q = reqById(b.req), e = batchEvent({ op: "grant", reason: b.reason }, q, (store._recEvents ??= []), { by: me.name, role: me.role, today: todayIso() });
  store._recEvents.push(e);
  if (batchState(q, store._recEvents).sent) tellRsl(q, me, `Names are now allowed in the pack for ${q.name} (${q.id}). Download it again from Record requests.`);
  save();
  return e;
};

// ---------- The RSL side: every batch across every managing agent, one page at a time ----------
// "*": an admin sees every tenant. An RSL account sees only tenants in properties its organisation runs; none if it has no organisation.
const rslOrg = (me) => (me.role === "rsl" ? orgOf(store._staff, me.name) || null : "*");
const rslMay = (org) => (r) => !!r && (org === "*" || r.provider === org);
// The RSL's rows and the figures strip, worked out once per day and organisation and kept until the next save.
const rslBatches = (me) => {
  const org = rslOrg(me), ix = reqIndex(), today = todayIso(), key = `${org}|${today}`;
  if (ix.rsl.has(key)) return ix.rsl.get(key);
  const byId = new Map(residents.map((r) => [r.id, r])), may = rslMay(org), agentOf = (r) => propOf(r)?.managingAgent || NO_AGENT, per = new Map(), rows = [];
  for (const q of org ? store._recReqs ?? [] : []) {
    const ids = q.residentIds.filter((id) => may(byId.get(id)));
    if (!ids.length) continue;
    const f = batchFigures(q, evOf(q), today, ids), agents = new Set();
    for (const t of f.rows) {
      const agent = agentOf(byId.get(t.id)), a = per.get(agent) ?? per.set(agent, { agent, open: 0, ready: 0, overdue: 0, days: 0, n: 0 }).get(agent), ready = !!t.submitted || q.wants.every((k) => t.items[k]);
      agents.add(agent);
      if (!["council", "withdrawn"].includes(f.status)) { a.open++; if (ready) a.ready++; else if (q.due < today && !f.sent) a.overdue++; }
      if (t.readyMark) { a.days += Math.max(0, Math.round((Date.parse(t.readyMark.at.slice(0, 10)) - Date.parse(q.requestDate)) / 864e5)); a.n++; }
    }
    rows.push({ id: q.id, name: q.name ?? q.id, from: q.from, fromName: q.fromName, ref: q.ref, requestDate: q.requestDate, due: q.due, wants: q.wants, agents: [...agents].sort(),
      tenants: f.tenants, ready: f.ready, overdue: f.overdue, status: f.status, named: !!f.granted, sentAt: f.sent?.at ?? null, council: f.council ? { sentOn: f.council.sentOn, how: f.council.how } : null, downloads: f.downloads.length });
  }
  const strip = [...per.values()].map(({ days, n, ...a }) => ({ ...a, avgDays: n ? Math.round((days / n) * 10) / 10 : null })).sort((a, b) => b.overdue - a.overdue || b.open - a.open || a.agent.localeCompare(b.agent));
  const sum = (k) => strip.reduce((t, a) => t + a[k], 0), all = [...per.values()].reduce((t, a) => [t[0] + a.days, t[1] + a.n], [0, 0]);
  const out = { org, rows, strip, totals: { batches: rows.filter((r) => !["council", "withdrawn"].includes(r.status)).length, open: sum("open"), ready: sum("ready"), overdue: sum("overdue"), avgDays: all[1] ? Math.round((all[0] / all[1]) * 10) / 10 : null } };
  ix.rsl.set(key, out);
  return out;
};
const RSL_STATUS_RANK = { overdue: 0, soon: 1, open: 2, ready: 3, sent: 4, council: 5, withdrawn: 6 };
// ?agent=&council=&status=&due=overdue|7|30&q=&page=
routes["GET /api/rsl/batches"] = (_, __, url, me) => {
  const p = Object.fromEntries(url.searchParams), d = rslBatches(me), today = todayIso(), q = String(p.q ?? "").trim().toLowerCase();
  const until = /^\d+$/.test(p.due ?? "") ? new Date(Date.parse(`${today}T12:00:00Z`) + Number(p.due) * 864e5).toISOString().slice(0, 10) : null;
  const list = d.rows.filter((r) => (!p.agent || r.agents.includes(p.agent)) && (!p.council || r.from === p.council) && (!p.status || (p.status === "live" ? !["council", "withdrawn"].includes(r.status) : r.status === p.status))
    && (!p.due || (p.due === "overdue" ? r.overdue > 0 : r.due >= today && r.due <= until)) && (!q || [r.id, r.name, r.ref, r.from, r.fromName].some((v) => String(v ?? "").toLowerCase().includes(q))))
    .sort((a, b) => RSL_STATUS_RANK[a.status] - RSL_STATUS_RANK[b.status] || a.due.localeCompare(b.due));
  const size = 25, pages = Math.max(1, Math.ceil(list.length / size)), page = Math.min(pages, Math.max(1, Number(p.page) || 1));
  return { org: d.org, today, total: list.length, page, pages, rows: list.slice((page - 1) * size, page * size), strip: d.strip, totals: d.totals, words: BATCH_WORD,
    agents: d.strip.map((a) => a.agent).sort(), councils: [...new Set(d.rows.map((r) => r.from))].sort() };
};
// One batch for the RSL: references, initials and figures; no names (the pack has them only if an admin allowed it).
routes["GET /api/rsl/batch"] = (_, __, url, me) => {
  const org = rslOrg(me), q = reqById(url.searchParams.get("id")), may = rslMay(org), byId = new Map(residents.map((r) => [r.id, r]));
  const ids = q && org ? q.residentIds.filter((id) => may(byId.get(id))) : [];
  if (!ids.length) throw Object.assign(new Error("That request is not one of yours."), { status: 404 });
  const evs = evOf(q), f = batchFigures(q, evs, todayIso(), ids), row = rslBatches(me).rows.find((x) => x.id === q.id);
  return { ...row, note: q.note, raisedBy: q.by, words: BATCH_WORD, wantsWords: q.wants.map((k) => WANTS[k]), today: todayIso(),
    canDownload: !!f.sent && (me.role === "admin" || !!f.granted), named: !!f.granted, grant: f.granted ? { by: f.granted.by, at: f.granted.at, reason: f.granted.reason } : null,
    tenantList: f.rows.map((t) => { const r = byId.get(t.id); return { ref: refOf(r.id), initials: initialsOf(r.name), agent: propOf(r)?.managingAgent || NO_AGENT, property: propOf(r)?.name ?? "",
      status: t.submitted ? "Sent" : q.wants.every((k) => t.items[k]) ? "Ready" : "Not ready", readyOn: t.readyMark?.at.slice(0, 10) ?? null, gaps: t.readyMark?.gaps ?? [] }; }),
    log: evs.filter((e) => !e.id && e.op !== "remind").map(({ op, by, at, how, sentOn, reason, named, file }) => ({ op, by, at, how, sentOn, reason, named, file: file ? { name: file.name, file: file.file } : null })) };
};
routes["POST /api/rsl/council"] = (_, b, __, me) => {
  const org = rslOrg(me), q = reqById(b.req);
  if (!q || !org || !q.residentIds.some((id) => rslMay(org)(residents.find((r) => r.id === id)))) throw Object.assign(new Error("That request is not one of yours."), { status: 404 });
  // shortcut: a batch with tenants of more than one RSL is closed by the first RSL to send it; split by provider if that ever happens.
  const e = batchEvent({ ...b, op: "council", file: null }, q, (store._recEvents ??= []), { by: me.name, role: me.role, today: todayIso() });
  if (b.file) e.file = requestFile(q, { id: "council" }, b.file);
  store._recEvents.push(e);
  save();
  return e;
};

// The records pack: one zip, a folder per tenant with their whole file (PDF, spreadsheet, forms, documents, proofs), and a cover sheet.
// Streamed tenant by tenant, so memory holds one tenant at a time. The RSL gets names only when an admin allowed them for this batch.
const safeName = (t) => String(t ?? "").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-").trim().slice(0, 80) || "file";
async function sendPack(res, me, id) {
  const send = (code, text) => { res.writeHead(code, { "content-type": "text/plain; charset=utf-8" }); res.end(text); };
  const org = rslOrg(me), q = reqById(id), may = rslMay(org), list = q && org ? q.residentIds.map((x) => residents.find((r) => r.id === x)).filter(may) : [];
  if (!list.length) return send(404, "That request is not one of yours.");
  const b = batchState(q, evOf(q));
  if (!b.sent) return send(409, "The managing agent has not sent this batch yet.");
  if (me.role === "rsl" && !b.granted) return send(403, `This pack has tenants' names and records. ${NAMES_WORD} Ask the managing agent's admin to allow names for ${q.id}.`);
  store._recEvents.push(batchEvent({ op: "download", tenants: list.length }, q, store._recEvents, { by: me.name, role: me.role, today: todayIso() }));
  save();
  const today = todayIso(), when = new Date().toLocaleString("en-GB", { timeZone: "Europe/London" }), base = safeName(`${q.name} ${q.id} records pack ${today}`), evs = evOf(q);
  res.writeHead(200, { "content-type": "application/zip", "content-disposition": `attachment; filename="${base.replace(/[^\w .()-]/g, "_")}.zip"; filename*=UTF-8''${encodeURIComponent(`${base}.zip`)}` });
  const zip = zipStream(res), cover = [];
  for (const [i, r] of list.entries()) {
    const rec = fullOf(r, me), secs = wholeFile(rec, { anon: false, today, staff: true }), staff = staffFiles(rec).length > 0, folder = `${String(i + 1).padStart(3, "0")} ${safeName(r.name)} (${refOf(r.id)})`, used = new Set();
    const uniq = (p) => { let x = p, k = 2; while (used.has(x.toLowerCase())) x = p.replace(/(\.[^.]*)?$/, (m) => ` (${k++})${m}`); used.add(x.toLowerCase()); return x; };
    await zip.add(uniq(`${folder}/${safeName(r.name)} - Whole file - ${today}.pdf`), makePdf(wholePdfBlocks(secs, { name: r.name, from: r.moveIn, to: coveredTo(rec, today), by: me.name, when, staff }, makePdf), "Prototype: fictional residents only"));
    await zip.add(uniq(`${folder}/${safeName(r.name)} - Whole file - ${today}.csv`), Buffer.from(wholeCsv(secs), "utf8"));
    let files = 0;
    const docs = [...formFiles(r).map((f) => ({ ...f, path: join(DATA, "uploads", r.id, f.file) })), ...allProofs(r).filter((p) => p.file && p.uploadedAt).map((p) => ({ ...p, path: join(PROOF_DIR(r.id), p.file) }))];
    for (const d of docs) if (existsSync(d.path)) { await zip.add(uniq(`${folder}/${safeName(folderName(d.folder ?? "proof", r.formSet))}/${d.staff ? `${STAFF_LABEL} - ` : ""}${safeName(d.name ?? d.file)}`), readFileSync(d.path)); files++; }
    const t = tenantState(q, evs, r.id);
    cover.push([String(i + 1), r.name, refOf(r.id), propOf(r)?.managingAgent || NO_AGENT, r.room ?? "", t.submitted ? "Sent" : q.wants.every((k) => t.items[k]) ? "Ready" : "Not ready",
      t.readyMark ? `${t.readyMark.at.slice(0, 10)} by ${t.readyMark.by}` : "", `Whole file PDF and spreadsheet, ${files} document${files === 1 ? "" : "s"} and proof${files === 1 ? "" : "s"}`, (t.readyMark?.gaps ?? []).join(" ") || "Nothing flagged"]);
    logOpen((store._accessLog ??= []), me, r, `In the records pack for ${q.id}`);
  }
  const head = ["No.", "Tenant", "Reference", "Managing agent", "Room", "Status", "Marked ready", "Included", "Missing from the file"];
  await zip.add("000 Cover sheet.csv", Buffer.from([head, ...cover].map((row) => row.map(cell).join(",")).join("\r\n"), "utf8"));
  await zip.add("000 Cover sheet.pdf", makePdf([{ h1: `${q.name} (${q.id}): records pack` }, { p: `Asked by ${q.fromName ? `${q.from} (${q.fromName})` : q.from} on ${q.requestDate}${q.ref ? `, their reference ${q.ref}` : ""}. Due ${q.due}.` },
    { p: `What they asked for: ${q.wants.map((k) => WANTS[k]).join(", ")}.` }, { p: `Made by ${me.name} on ${when}. ${list.length} tenant${list.length === 1 ? "" : "s"}, one folder each.` },
    { table: [["No.", "Tenant", "Reference", "Status", "Missing from the file"], ...cover.map((c) => [c[0], c[1], c[2], c[5], c[8]])], widths: [30, 120, 90, 60, 195] }], "Prototype: fictional residents only"));
  await zip.end();
  res.end();
  save();
}

// The day's audit runs are made now, not on the first request after a start (with thousands of tenants that made the first sign-in slow).
dailyTick();
flush(); // what the start set up (staff, demo sign-ins, properties) is saved now
createServer((req, res) => used.run(new Set(), async () => {
  let url;
  try { url = new URL(req.url, "http://x"); } catch { res.writeHead(400, { "content-type": "text/plain" }); return res.end("Bad address"); } // e.g. "//": outside the try below it would stop the whole server
  if (url.pathname.startsWith("/api/")) res.setHeader("cache-control", "no-store"); // people's records are never kept by the browser (photos set their own)
  const send = (code, body, type = "application/json") => { res.writeHead(code, { "content-type": type }); res.end(type === "application/json" ? JSON.stringify(body) : body); };
  try {
    // Caddy (deploy/Caddyfile) says the browser used HTTPS; a client faking it only makes its own cookie stricter.
    res.secure = req.headers["x-forwarded-proto"] === "https"; res.device = /(?:^|;\s*)dev=([\w-]{20,60})/.exec(req.headers.cookie ?? "")?.[1] ?? "";
    // For the server's health check (deploy/): ok only when the database answers.
    if (url.pathname === "/healthz") { try { disk.db.prepare("SELECT count(*) FROM kv").get(); return send(200, "ok", "text/plain"); } catch { return send(503, "database not answering", "text/plain"); } }
    // Every API request needs a signed-in session (except signing in). Role and name come from the account, never the browser.
    let me = null;
    if (url.pathname.startsWith("/api/")) {
      if (req.method !== "GET" && req.headers["sec-fetch-site"] === "cross-site") return send(403, { error: "This can only be sent from Pathway itself." }); // another website can't sign a browser in or change anything
      const sess = sessionFor(sessions, req.headers.cookie), account = sess && everyAccount().find((a) => a.username === sess.username), who = whoIs(account);
      const stop = gate(`${req.method} ${url.pathname}`, who, account);
      if (stop) return send(stop.status, { error: stop.error });
      me = who && { ...who, token: sess.token, account };
      // What this role may call (access.js). Refused plainly, never silently.
      const no = me && routeProblem(me, `${req.method} ${url.pathname}`);
      if (no) return send(403, { error: no });
      if (me) { const see = seer(me, { staff: store._staff, properties: db.properties }); me.see = (r) => see(r, peek[r.id]?.session); }
    }
    // A tenant's file opened through a request, by anyone but their key worker, goes in the access log.
    const opened = (r, what) => { if (logOpen((store._accessLog ??= []), me, r, what)) writeStore(); }; // the access log feeds no worked-out page, so they are kept
    const notYours = (r) => r && !me.see(r) && (send(403, NOT_YOURS, "text/plain"), true);
    // A provider's own blank form, to view, print, or write the answers on. No one's details are on it.
    if (url.pathname === "/api/provform/blank") {
      const set = url.searchParams.get("set"), code = url.searchParams.get("code"), t = blankOf(set, code, me), no = store._formPack?.no;
      if (!t || !existsSync(blankFile(no, t.id))) return send(404, "There is no blank PDF for this form.", "text/plain");
      return send(200, readFileSync(blankFile(no, t.id)), "application/pdf");
    }
    if (url.pathname === "/api/proof-file") {
      const r = residents.find((x) => x.id === url.searchParams.get("id"));
      if (notYours(r)) return;
      const p = r && [...(state(r.id).proofs ?? []), ...(state(r.id).sheets ?? [])].find((x) => x.file === url.searchParams.get("file"));
      if (!p) return send(404, "Not found", "text/plain");
      opened(r, `Downloaded proof ${p.name}`);
      return send(200, readFileSync(join(PROOF_DIR(r.id), p.file)), p.type);
    }
    if (req.method === "GET" && (url.pathname === "/api/photo" || url.pathname === "/api/staff-photo")) {
      const q = { ...Object.fromEntries(url.searchParams), as: me.role }, staff = url.pathname === "/api/staff-photo";
      if (!staff && notYours(residents.find((x) => x.id === q.id))) return;
      const log = staff ? store._staffPhotos?.[q.name] : residents.some((x) => x.id === q.id) && state(q.id).photoLog;
      const ans = photoRequest(log || [], staff ? { ...q, as: "worker" } : q);
      if (ans.status !== 200) return send(ans.status, ans.status === 403 ? "Photos are not shown to this role." : "Not found", "text/plain");
      const dir = staff ? join(STAFF_DIR, q.name.replace(/[^\w-]+/g, "_")) : PHOTO_DIR(q.id);
      res.writeHead(200, { "content-type": ans.photo.type, "cache-control": "private, max-age=86400" }); // the file name changes on every upload
      return res.end(readFileSync(join(dir, ans.photo.file)));
    }
    if (url.pathname === "/api/request-file") {
      const q = (store._recReqs ?? []).find((x) => x.id === url.searchParams.get("req"));
      const e = q && (store._recEvents ?? []).find((x) => x.req === q.id && x.file?.file === url.searchParams.get("file")); // only names on record, so no path tricks
      const r = e && residents.find((x) => x.id === e.id);
      if (!r || !me.see(r)) return send(404, "Not found", "text/plain");
      opened(r, `Downloaded what was sent for ${q.id}`);
      return send(200, readFileSync(join(REQ_DIR(q.id), e.file.file)), e.file.type);
    }
    if (url.pathname === "/api/rsl/pack") return await sendPack(res, me, url.searchParams.get("id"));
    if (url.pathname === "/api/chat-file") {
      const chat = chatOf(url.searchParams.get("chat"));
      if (!chat || !isMember(chat, me.name)) return send(403, "You don't have access to this. Only members of the chat can open its files.", "text/plain");
      const m = store._chatMsgs.find((x) => x.chat === chat.id && x.attach?.file === url.searchParams.get("file")); // only names on record, so no path tricks
      if (!m) return send(404, "Not found", "text/plain");
      return send(200, readFileSync(join(CHAT_DIR(chat.id), m.attach.file)), m.attach.type);
    }
    if (`${req.method} ${url.pathname}` === "GET /api/chats/stream") {
      res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache", connection: "keep-alive" });
      const s = { res, name: me.name };
      streams.add(s);
      res.write(": open\n\n");
      return req.on("close", () => streams.delete(s));
    }
    if (url.pathname === "/api/form-file") {
      const r = residents.find((x) => x.id === url.searchParams.get("id"));
      if (notYours(r)) return;
      const f = r && formFiles(r).find((x) => x.file === url.searchParams.get("file")); // only names on record, so no path tricks
      if (!f || !existsSync(join(DATA, "uploads", r.id, f.file))) return send(404, "Not found", "text/plain");
      opened(r, `Downloaded form ${f.name}`);
      return send(200, readFileSync(join(DATA, "uploads", r.id, f.file)), f.type);
    }
    if (url.pathname.startsWith("/api/")) {
      dailyTick();
      const handler = routes[`${req.method} ${url.pathname}`];
      if (!handler) return send(404, { error: "Not found" });
      let body = {};
      if (req.method === "POST") {
        let raw = "";
        for await (const chunk of req) { raw += chunk; if (raw.length > (url.pathname === "/api/forms" || url.pathname === "/api/intake/read" || url.pathname === "/api/roommatch" || url.pathname === "/api/form-pack" ? 42e6 : /photo$/.test(url.pathname) || url.pathname === "/api/import" || url.pathname === "/api/form-words" || url.pathname === "/api/requests/match" ? 7.2e6 : url.pathname === "/api/provform/sign" || url.pathname === "/api/provform/keep" || url.pathname === "/api/proofs" || url.pathname === "/api/sheet/save" || url.pathname === "/api/requests/update" || url.pathname === "/api/rsl/council" || url.pathname === "/api/sort" || url.pathname === "/api/chats/send" ? 14e6 : url.pathname === "/api/supportlog" ? 6e6 : 1e6)) return send(413, { error: "That is too big to send. Files can be up to 10 MB each. Try a smaller file, or send fewer at once." }); }
        try { body = raw ? JSON.parse(raw) : {}; } catch { body = null; }
        if (typeof body !== "object" || !body) bad("That did not come through properly. Try again.");
        // Names on signatures and audit trails are the signed-in person's, whatever the form said.
        if (me) for (const k of ["by", "signedBy", "author"]) if (k in body) body[k] = me.name;
        if (me && url.pathname !== "/api/staff") body.role = me.role; // a role sent by the browser is never trusted (the staff form sets someone else's role)
      }
      const resident = me?.role === "tenant" ? undefined : residents.find((r) => r.id === body.id); // a tenant's request never picks a resident: an id sent is ignored
      // Picking up a teammate's tenant: starting the session is what opens their file (see /api/start).
      const pickUp = url.pathname === "/api/start" && resident && canPickUp(me, resident, store._staff, myProps(me));
      if (pickUp && store[resident.id]?.session && store[resident.id].session.worker !== me.name) return send(409, { error: `${store[resident.id].session.worker} already has a session open with ${resident.name}.` });
      if (resident && !pickUp && !me.see(resident)) return send(403, { error: NOT_YOURS });
      if (resident) opened(resident, `Used ${url.pathname.replace("/api/", "")}`);
      if (req.method === "POST" && !resident && !["/api/residents", "/api/services", "/api/properties", "/api/import", "/api/roommatch", "/api/folders", "/api/staffplan", "/api/intake/read", "/api/form-words", "/api/form-pack", "/api/sort", "/api/intake/save", "/api/guided/list", "/api/guided/save", "/api/guided/discard", "/api/guided/questions", "/api/guided/draft", "/api/elaborate", "/api/day/run", "/api/worker/signoff", "/api/staff-photo", "/api/staff", "/api/settings", "/api/login", "/api/login/code", "/api/twostep/start", "/api/twostep/confirm", "/api/twostep/off", "/api/setup", "/api/logout", "/api/password", "/api/account", "/api/rsl/settings", "/api/form-sets", "/api/rsl/request", "/api/rsl/reply", "/api/mytodos", "/api/requests/raise", "/api/requests/withdraw", "/api/requests/match", "/api/requests/send", "/api/requests/grant", "/api/rsl/council", "/api/views", "/api/bulk", "/api/weekly/summary", "/api/lone/extend", "/api/lone/end", "/api/lone/help", "/api/lone/location", "/api/lone/respond", "/api/support-links", "/api/session-help"].includes(url.pathname) && !NO_RESIDENT.has(url.pathname) && !url.pathname.startsWith("/api/chats/") && !url.pathname.startsWith("/api/my/")) return send(404, { error: "Unknown resident" });
      if (req.method === "POST" && resident && isArchived(resident) && !OPEN_WHEN_ARCHIVED.has(url.pathname)) return send(409, { error: `${resident.name} moved out on ${new Date(store[resident.id].archived.date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}. Their file is read-only.` });
      const answer = await handler(resident, body, url, me, res);
      if (AI_JOBS[url.pathname]) (store._aiLog ??= []).push({ at: new Date().toISOString(), who: me.name, role: me.role, action: "write", what: AI_JOBS[url.pathname], outcome: "shown to the worker to check", residentId: resident?.id ?? "" }), save();
      return send(200, answer);
    }
    if (url.pathname === "/sw-files.json") return send(200, ["/", ...[...readdirSync(join(ROOT, "public")), ...readdirSync(join(ROOT, "public/flows")).map((f) => `flows/${f}`), ...readdirSync(join(ROOT, "public/redesign")).map((f) => `redesign/${f}`), ...readdirSync(join(ROOT, "public/myplace")).map((f) => `myplace/${f}`)].filter((f) => TYPES[extname(f)]).map((f) => `/${f}`), ...Object.keys(PDFJS)]); // what the service worker keeps for no signal (sw.js); flows/ holds the extra activity topics, redesign/ the page styles
    if (PDFJS[url.pathname]) { res.writeHead(200, { "content-type": TYPES[".mjs"], "cache-control": "no-cache" }); return res.end(readFileSync(join(ROOT, "node_modules/pdfjs-dist", PDFJS[url.pathname]))); }
    // The on-device voice tool (public/stt.js): its code from node_modules, served here so no page needs a CDN. Only these files.
    if (VENDOR[url.pathname]) { res.writeHead(200, { "content-type": TYPES[extname(url.pathname)], "cache-control": "no-cache" }); return res.end(readFileSync(join(ROOT, "node_modules", VENDOR[url.pathname]))); }
    // Where the voice tool's model comes from. VOICE_MODEL_HOST: a self-hosted copy (a web address ending in /), instead of Hugging Face.
    if (url.pathname === "/stt-config.json") return send(200, { host: process.env.VOICE_MODEL_HOST || "https://huggingface.co/", model: process.env.VOICE_MODEL || "onnx-community/whisper-tiny.en" });
    const lib = vendorFile(url.pathname); // npm packages' browser files (vendor.js), only those listed
    if (lib) { res.writeHead(200, { "content-type": TYPES[extname(lib)] || "application/octet-stream", "cache-control": "no-cache" }); return res.end(readFileSync(lib)); }
    const file = normalize(join(ROOT, "public", url.pathname === "/" ? "index.html" : url.pathname));
    if (!file.startsWith(join(ROOT, "public")) || !existsSync(file)) return send(404, "Not found", "text/plain");
    // Watch and try clips (public/videos/): phones only play video sent in parts (Range). shortcut: reads the whole file, fine for short clips.
    const range = extname(file) === ".mp4" && /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? "");
    if (range) { const all = readFileSync(file), a = range[1] ? +range[1] : Math.max(0, all.length - +range[2]), b = range[1] && range[2] ? Math.min(+range[2], all.length - 1) : all.length - 1;
      if (a > b || a >= all.length) { res.writeHead(416, { "content-range": `bytes */${all.length}` }); return res.end(); }
      res.writeHead(206, { "content-type": "video/mp4", "accept-ranges": "bytes", "content-range": `bytes ${a}-${b}/${all.length}`, "content-length": b - a + 1, "cache-control": "no-cache" }); return res.end(all.subarray(a, b + 1)); }
    // no-cache: the browser checks for a newer copy every time, so an update never leaves people on an old screen
    const body = readFileSync(file), page = extname(file) === ".html" ? { "content-security-policy": pageRules(body.toString("utf8")) } : {};
    res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream", "cache-control": "no-cache", ...page }); res.end(body);
  } catch (e) {
    console.error(e);
    send(e.status || 500, { error: e.status ? e.message : "Something went wrong on our side. Your work is saved. Please try again.", ...e.extra }); // never raw error text on screen
  }
})).listen(process.env.PORT || 3000, process.env.HOST, () => console.log(`Pathway on http://localhost:${process.env.PORT || 3000}${MOCK ? " (mock AI)" : ""}`));
