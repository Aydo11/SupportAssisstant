import { downloadPdf, downloadCsv, downloadHtmlPdf, htmlToBlocks } from "/pdfwrite.js";
// Single-page app: Dashboard, Residents, profile (forms → roadmap) → get ready → session → check and sign.
import { actionState } from "/todo.js";
import { battery, quarters } from "/plan.js";
import { renderJourney, journeyScale, stopsFor } from "/journey.js";
import { stepEvents } from "/outcomes.js";
import { MAX_NEXT, planOverdue, noteWordCount, WORD_KINDS, quarterScores, PRESENTED, MET_AT, overdueText, complianceChecklist, handoverLines, readyQuestions, ownWords, sessions, timeline, filterRows, alerts, openItems, workerStats, groupFor, OUTCOMES, canWriteNote, goalsOf, daysBetween, signProblem, agreedSteps, TIMING, signedLine, onTime, hoursMins, signClock, signedOnTime, writtenLabel, writtenDay, pastReminder, SESSION_RULES, wordCount, wordsNote, boxRule, sessionDateProblem, notSaid, notSaidLine, addDays, dayWords, roundTo5, prefTimes, calendarFlags, whenWords, endTime, sinceContact, notSeenForAWeek, contactCounts, contactLate, contactEvery, shortDate, moreQuestions, ASK_MAX, doneAlone, bookedVisit, nextVisitDate } from "/timeline.js";
import { dateField, timeField, lengthField, wirePickers } from "/datepick.js";
import { interpreterLine } from "/personal.js";
import { CSV_COLUMNS } from "/exportlog.js";
import { WELFARE_TAPS, WELFARE_LINES, CALL_QUESTIONS } from "/welfare.js";
import { SHORT, nextLabel, missedLine, PLACES, TRIES, WAITS, WORRIES, ACTIONS, NEXT_HOW, attemptNote, attemptSteps, concernReasons, tellsManager, suggestNext, missedInRow, missedConcern } from "/attempt.js";
import { noteFacts, neighbours } from "/notepage.js";
import { residentSummary, summaryCard, wireSummary } from "/residentsummary.js"; // one page for the resident to keep
import { SCHEMES, schemeVars, customNote, THEMES, themeVars } from "/themes.js";
import { renderShell, icon, user, setUser, TEXT_SIZES, textSize, setTextSize, applyTextSize, ROLES, canAdd, canEditProps, theme, setTheme, BACKGROUNDS, FADE, applyBackground, CARD_LOOKS, cardLook, look, setLook, bgPhotos, avatar, tint, photoUrl, setStaffPhotos, staffPhotoUrl, canOpenPage, emptyState } from "/shell.js";
import { photoPicker } from "/photoui.js";
import { proofLine, proofMeta, proofForm, proofWire, readFile, fileBrowser } from "/files.js";
import { viewAttrs } from "/viewer.js";
import { sortDrop } from "/sortdrop.js";
import { staffPage } from "/staffview.js";
import { importPage } from "/importview.js";
import { roommatchSettings, canRoomMatch } from "/roommatchview.js";
import { workerLabel, holders, workerSelect } from "/staff.js";
import { headHtml, wireHead, mapHtml, wireMap, planLine, sessionList, todoView, todoCount, exportMenuHtml, wireExports, exportCard, exportOne, councilDialog, printDoc, logExport, exportRisks, wholeFileDialog } from "/actions.js";
import { audit as auditPage, auditReason } from "/auditview.js";
import { auditList, byProperty, auditDue, AUDIT_SORTS, AUDIT_DAYS } from "/auditlist.js";
import { residentWording, wordingCard, wireWording } from "/wordingview.js";
import { supportLog } from "/logview.js";
import { dayAuditPage, daySummary, todayCard } from "/dayview.js";
import { workersPage, workerPage } from "/workerview.js";
import { myPlanPage, planTodayCard, staffAuditPage } from "/staffplanview.js";
import { liveWording, writeUpWarnings, noteFlags, visitFlags, flagRollup, diff } from "/flags.js";
import { tellCard, wireTellKind, tellDrafted, fillFromTell, unchecked, takeCarry, reviewHtml, wireReview } from "/tellui.js";
import { draftHref } from "/phonetabs.js";
import { KIND, freeSteps, suggestionRows, gapQuestions, proofMention, lowMood, MOOD_ASKS, moodLine } from "/tell.js";
import { runRecap } from "/recap.js";
import { micBtn, wireMics, refreshSR } from "/mic.js";
import { ENGINES, engineChoice, setEngineChoice, has as voiceHas, isIos, prepare, isKept, readyText } from "/stt.js";
import { fixList, gatherProblems } from "/fixlist.js";
import { post, quickAsks, wireAsks, aiIntroOnce, aiIntroNow, aiTrouble, troubleHtml, wireTrouble } from "/aiui.js";
import { oversight, wireOversight, itemsFor, itemList, sgStrip, byUrgency, planItems, isSafeguarding, urgency, needsGroups, needsWord, NEEDS_PEOPLE, NEEDS_EACH } from "/oversight.js";
import { plannerSlots, wirePlanner } from "/plannerview.js";
import { governancePage, rslRequestsCard } from "/rslview.js";
import { askResident, searchData } from "/search.js";
import { agreeHtml, openAgree } from "/agreeview.js";
import { groupsFor, placeFor, groupHref, SECTION_LABEL, nextLine, mainAction } from "/profiletabs.js";
import { assistantChat, floatingAssistant } from "/assistant.js";
import { digestPage, aiLogPage, accessLogPage } from "/digest.js";
import { weeklyPage } from "/weekly.js";
import { progressPanel, wireProgress, teamProgressPage } from "/progressview.js";
import { readBackTreeHtml, pageTreeHtml } from "/growth.js"; // Progress and the growth tree (outcomes.js, growth.js)
import { reviewPage } from "/reviewview.js";
import { reviewQuarters } from "/review.js";
import { highlight } from "/aiui.js";
import { loginPage, passwordPage, firstRun, signOut, twoStepSetup } from "/login.js";
import { welcomeSummary, dayCounts, bannerShows, bannerTitle, todaySections } from "/firstrun.js";
import { dayPlanCard, wireDayPlan, readPlan } from "/dayplan.js"; // the worker's My day plan on Today
import { helpPage } from "/helpview.js";
import { goodSupportPage } from "/goodsupport.js";
import { ask } from "/ask.js";
import { split } from "/directory.js";
import { residentsList, dialog } from "/residentsview.js";
import { stayLine, stayLength, plans, planWeek } from "/stay.js";
import { REASONS as SWAP_REASONS, swapWeeks, swapProblems, timesSwapped, REVIEW_AFTER, HIGH, MAX_CHECK_INS } from "/swap.js";
import { intakePage } from "/intake.js";
import { focusOptions, overdueRisks, chosenLine, todayFocus, focusMoved } from "/focus.js";
import { ownOption, ownBox, wireOwn } from "/builderview.js";
import { PARTS, GROUPS, partOf, partFor, redirectFor, writeUpGaps, partStatus, tidyPreview, signLeft as signReasons, nextMove, nextQuestions, timeOnFrom, sentenceSource, noteSources, partInPlace, partHints, gapBoxes, goLabel, pathSteps } from "/writeup.js";
import { draftWarnings, SAFE_STEPS } from "/aicore.js";
import { clockChip } from "/signclock.js";
import { guidedPage } from "/guided.js";
import { riskSuggestHtml, riskHistoryHtml, riskEditWire } from "/riskview.js";
import { provFormsList, provFormPage, provPackPage, formWordsCard, formPackCard } from "/provformsview.js";
import { worryCard } from "/worrycard.js";
import { sharedCards, tenantSignIn, waitingHtml } from "/tenantcards.js"; // My Week: what a tenant chose to share
import { specsFor, useSpecs } from "/provforms.js";
import { staffFiles, STAFF_LABEL } from "/filemeta.js";
import { formLabel, codeFor, typeName, savedType, useFormSets, formSets, READ_TYPES } from "/formtypes.js";
import { formCodesCard } from "/formsettings.js";
import { rmsStepsCard } from "/rmssteps.js";
import { servicesCard, guideCard, materialLine, personCard } from "/guideview.js";
import { supportLinksCard } from "/supportview.js";
import { setHousing, COVERS } from "/housing.js";
import { prepTools, wirePrepTools } from "/prepedit.js";
import { promises, cardPromises, halfSaid, followUpsFrom, FOLLOW, OTHERS_HEAD, otherLine, mattersHead, agreedText } from "/sidebyside.js";
import { openGuidance, promiseHtml, wirePromises, othersHtml, wireOthers } from "/sbsview.js";
import { CARE_SETTINGS } from "/sessionlib.js";
import { sessionHelpCards } from "/sessionlibview.js";
import { SESSION_TYPES, topicOf, workWith } from "/guide.js";
import { hardVisit, offerHtml } from "/debrief.js"; // an offer of help after a hard visit
import { nextState, NEXT_PILL, madeLine, staleWhy, byHand, HOW_MADE, nextOptions, checkCard, sinceCard, concernHtml } from "/nextprep.js"; // next visit's Get ready, made after signing
const nextPill = (r) => { const k = nextState(r); return k ? `<a class="pill ${k === "ready" ? "GREEN" : "soft"}" href="#/prep/${r.id}">${NEXT_PILL[k]}</a>` : ""; };
import { livePage } from "/liveview.js"; import { setTalk, isTalk } from "/talk.js";
import { materialsPanel, materialsWire, materialCounts } from "/materialsview.js";
import { sheetCards } from "/sheetview.js";
import { PROFILES, preview as dzPreview, pick } from "/designs.js";
import { madeFor, refocus, stepsBegun } from "/refocus.js";
import { canGoLive, pickIdeas, placeText, liveSteps, liveTasks, taskOut, notesLeft } from "/live.js";
import { STAGES, stageAt, stageHref, stageBarHtml, stageGuide, stageChecks, stageForTab, signBlockers, byStage, taskStage, checkInName, knowLines, timeGuide } from "/stages.js";
import { visitLine } from "/visitline.js";
import { openDemo } from "/demo.js";
import { aiWorking, landed, autoTick, skeleton } from "/working.js";
import { strengthsQ, feltLine, FELT, FACE, IDEAS, SIZES, sizeOf, ideaOf, ideaLabel, readBack, readBackLine, readBackProblem, askAbout } from "/voice.js";
import { mergeDraft, ago, lateText, hasTyping } from "/drafts.js";
import { getCopy, putCopy, offlineCopy, queuePhoto, queuedPhotos, dropPhoto, wipe, clearStaff, KEEP_MS } from "/offline.js";
import { paperBlocks } from "/paper.js";
import { SUPPORT_TYPES, typeInfo, SESSION_MODES, ENTRY_MODES, MISSED_MODES, DURATIONS, RMS_PROMPTS, KINDS, modeOf } from "/rmstypes.js";
import { chatsPage, startChatFeed, leaveChats, sendToChat } from "/chat.js";
import { initWalk, nudgesOn, setNudges } from "/walk.js";
import { museKey, museMode, MODES as MUSE_MODES } from "/muse.js";
import { STEP_INFO, stepInfo, coachHint } from "/pagectx.js";
import { explain, say } from "/words.js";
import { fold, foldUser } from "/fold.js";
import { REF_KINDS, REF_STATUS, REF_PILL, cleanReferrals, refMissing, refLine, tagsHtml, wireTags, EVID_KINDS, cleanEvidence, evidLine, evidMissing } from "/taps.js";
import { watchLone, outNowCard, loneWorkPage } from "/lonework.js"; // lone working: visits, overdue checks, Help, alerts
import { reqMark, reqBanner, requestsCard, requestsTab, wireRequestsTab, raiseDialog, requestsPage } from "/requestsview.js";
const app = document.getElementById("app");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const initials = (n) => n.split(" ").map((p) => p[0]).join("");
let residents = [], archived = [], properties = [];

// No signal: a support worker's own residents come from the copy kept on this phone (offline.js); anything else says it needs signal.
const COPY = ["/api/residents", "/api/staff-photos", "/api/form-sets", "/api/session-help"];
const NEEDS_SIGNAL = "Needs signal: your answers are safe, this runs when you're back online.";
const noSignal = (fallback) => (e) => (e.offline ? fallback : Promise.reject(e)); // a part of a page that can be left out with no signal
const keepsCopy = () => user().role === "worker"; // never a manager's, auditor's, agent's or RSL's view
// A second tap while the same thing is still being saved waits for the first: on a slow signal it used to be saved twice.
const saving = new Map();
function api(path, body) {
  if (!body) return callApi(path).then((d) => { if (path.startsWith("/api/residents")) setHousing(d?.[0]?.housing); return d; }); // from the server or this phone's copy
  const key = path + JSON.stringify(body);
  if (!saving.has(key)) saving.set(key, callApi(path, body).finally(() => saving.delete(key)));
  return saving.get(key);
}
async function callApi(path, body) {
  const base = path.split("?")[0];
  let res;
  try { res = await fetch(path, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {}); } catch {
    setOffline(true);
    const copy = !body && keepsCopy() && COPY.includes(base) && (await getCopy(base));
    if (copy) return copy.data;
    throw Object.assign(new Error(NEEDS_SIGNAL), { offline: true });
  }
  if (offline) setOffline(false);
  if (res.status === 401) location.reload(); // signed out or expired: back to the sign-in page
  const data = await res.json();
  if (!res.ok) throw Object.assign(new Error(data.error || "Request failed"), { status: res.status, ai: !!data.ai });
  if (!body && keepsCopy() && COPY.includes(base)) putCopy(base, base === "/api/residents" ? offlineCopy(data, user()) : data);
  if (base === "/api/residents") resTotal = Number(res.headers.get("x-total-count")) || 0;
  return data;
}
// Thousands of residents come a page at a time (GET /api/residents; "Load more" asks for the next page too). Pages that count or list
// every resident say when they only have some of them.
const RES_PAGE = 100;
let resTotal = 0, resWant = RES_PAGE;
function moreBar(page) {
  if (resTotal <= resWant || !["dashboard", "audits", "files", "today"].includes(page)) return;
  app.insertAdjacentHTML("afterbegin", `<div class="card row between wrap no-print" id="res-more"><span class="muted">Showing the first ${resWant.toLocaleString("en-GB")} of ${resTotal.toLocaleString("en-GB")} residents. Counts on this page are for these only.</span><button class="btn ghost" type="button">Load ${RES_PAGE} more</button></div>`);
  app.querySelector("#res-more button").onclick = () => { resWant += RES_PAGE; route(); };
}
// residents: current tenants only, so every count, badge and list leaves out those who moved out. archived: kept apart, read-only.
// open: the tenant whose file this page opens, so the server can log who opened it (access log). The router always says (or "");
// a page loading again leaves it out, and that file still comes (?with=), as it may not be in the first page of residents.
let opened = "";
const load = async (open, page) => {
  if (open !== undefined) opened = open;
  const [all] = await Promise.all([api(`/api/residents?limit=${resWant}${open ? `&open=${encodeURIComponent(open)}&page=${encodeURIComponent(page)}` : opened ? `&with=${encodeURIComponent(opened)}` : ""}`), api("/api/staff-photos").then(setStaffPhotos), api("/api/form-sets").then((x) => { useFormSets(x); useSpecs(x.fill); })]);
  ({ current: residents, archived } = split(all));
  searchData({ residents: all });
  // A session started with no signal is not on the server yet: it lives in this phone's draft until it is sent.
  if (offline) for (const r of residents) { const d = localDraft(r.id); if (!r.session && d._offStart) r.session = { date: d._sess.slice(0, 10), startedAt: d._sess, worker: user().name, offline: true }; }
  return residents;
};
const everyone = () => [...residents, ...archived];
const find = (id) => everyone().find((r) => r.id === id);
const loadProps = async () => { properties = await api("/api/properties"); searchData({ properties }); return properties; };
// Someone who moved out: their stay, alerts and evidence stop on the move-out date.
const dayFor = (r) => r.archived?.date ?? isoToday();
const occ = (p) => `${p.occupied.length} of ${p.rooms.length} rooms`;
const freeText = (p) => (p.free.length ? `Free: ${p.free.join(", ")}` : "Full: every room is taken");
const address = (p) => [...p.address.lines, p.address.postcode].filter(Boolean).join(", ");
const REASONS = { "moved-on": "Moved on", evicted: "Evicted", abandoned: "Abandoned", other: "Other" };
const isManager = () => ["manager", "auditor", "admin"].includes(user().role);

function busy(title, lines, steps) {
  app.dataset.view = "";
  // The same "AI working" look as Elaborate: a glowing spark, steps that change as it goes and a moving bar.
  app.innerHTML = `<div class="card busy" aria-busy="true"><h2>${esc(title)}…</h2><div class="muted">${esc(lines)}</div><div id="busy-ai"></div></div>`;
  aiWorking(app.querySelector("#busy-ai"), steps ?? [`${title}…`]);
}
// Motion: transform and opacity only, and none at all when the person asks for less motion.
// Questions to ask in a session: at most 3, so Check in stays about 4 tasks (with last time's step).

const calm = matchMedia("(prefers-reduced-motion: reduce)");
autoTick(); // every AI wait card ticks: steps, time so far, the bar
// List items fade in 30ms apart. Only the first 12 wait, so 300 rows still settle in well under half a second.
function stagger(els) {
  if (calm.matches) return;
  [...els].slice(0, 40).forEach((el, i) => el.animate([{ opacity: 0, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }], { duration: 180, delay: Math.min(i, 12) * 30, easing: "ease-out", fill: "backwards" }));
}
// Toasts: short confirmations bottom right (above the tab bar on phones), read out by screen readers.
// toast(text, undo): small changes that are easy to take back get an Undo button for 6 seconds in place of an "Are you sure?" box.
function toast(text, undo, warn = false) { // warn: something to do first, so no tick
  let box = document.querySelector(".toasts");
  if (!box) { box = document.createElement("div"); box.className = "toasts"; box.setAttribute("role", "status"); document.body.append(box); }
  const t = document.createElement("div");
  t.className = "toast";
  t.innerHTML = `<span class="toast-tick${warn ? " warn" : ""}" aria-hidden="true">${warn ? "!" : "✓"}</span>${esc(text)}${undo ? `<button type="button" class="toast-undo">Undo</button>` : ""}`;
  box.append(t);
  if (!calm.matches) t.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 180, easing: "ease-out" });
  const gone = () => {
    if (!t.isConnected) return;
    if (calm.matches) return t.remove();
    t.animate([{ opacity: 1 }, { opacity: 0, transform: "translateY(4px)" }], { duration: 200, easing: "ease-in", fill: "forwards" }).onfinish = () => t.remove();
  };
  const timer = setTimeout(gone, undo ? 6000 : 2600);
  t.querySelector(".toast-undo")?.addEventListener("click", (e) => { e.currentTarget.disabled = true; clearTimeout(timer); t.remove(); undo(); });
}
// Score ring: fills to the score while the number counts up, then the RAG word pops in. ring(12, 20, "AMBER").
const RAG_NAME = { RED: "Red", AMBER: "Amber", GREEN: "Green" };
const ring = (v, max, ragKey) => `<div class="ring-wrap"><div class="ring" role="img" aria-label="${v} out of ${max}${ragKey ? `, ${RAG_NAME[ragKey]}` : ""}" data-v="${v}" data-max="${max}">
  <svg viewBox="0 0 44 44" width="64" height="64" aria-hidden="true"><circle class="ring-bg" cx="22" cy="22" r="19"/><circle class="ring-fg ${ragKey ?? ""}" cx="22" cy="22" r="19" pathLength="100" stroke-dasharray="100" stroke-dashoffset="${100 - (v / max) * 100}" transform="rotate(-90 22 22)"/></svg>
  <span class="ring-n" aria-hidden="true"><b>${v}</b><small>/${max}</small></span></div>${ragKey ? `<span class="pill ${ragKey}" aria-hidden="true">${RAG_NAME[ragKey]}</span>` : ""}</div>`;
function playRings() {
  if (calm.matches) return;
  app.querySelectorAll(".ring-wrap").forEach((w) => {
    const el = w.querySelector(".ring"), v = +el.dataset.v, to = 100 - (v / +el.dataset.max) * 100, n = el.querySelector("b"), D = 700, t0 = performance.now();
    el.querySelector(".ring-fg").animate([{ strokeDashoffset: 100 }, { strokeDashoffset: to }], { duration: D, easing: "cubic-bezier(.2,.8,.2,1)" });
    n.textContent = 0;
    const count = (t) => { const k = Math.min(1, (t - t0) / D); n.textContent = Math.round(v * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(count); };
    requestAnimationFrame(count);
    w.querySelector(".pill")?.animate([{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "scale(1.08)", offset: 0.7 }, { opacity: 1, transform: "none" }], { duration: 280, delay: D - 120, easing: "ease-out", fill: "backwards" });
  });
}
function fail(e) { app.insertAdjacentHTML("afterbegin", `<div class="alert" role="alert">${esc(e.message)}</div>`); window.scrollTo(0, 0); } // the message goes at the top of the page, so show it (on a phone the form can be far below)

const nice = (d) => new Date(d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const first = (r) => r.name.split(" ")[0];
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const btn = (href, text, ghost) => `<a class="btn${ghost ? " ghost" : ""}" href="${href}">${esc(text)}</a>`;
const back = (r) => `<a class="back no-print" href="#/residents/${r.id}">${icon("back", 20)} ${esc(r.name)}</a>`;
// The redesign's page head (redesign/records.css): a small kicker line over the title, a line under it, the main button on the right (under the title on a phone). kicker and title are HTML.
const rcHead = (kicker, title, { lede = "", acts = "" } = {}) => `<header class="rc-head"><div class="rc-hl">${kicker ? `<p class="rc-k">${kicker}</p>` : ""}<h1>${title}</h1>${lede ? `<p class="rc-lede">${lede}</p>` : ""}</div>${acts ? `<div class="rc-acts">${acts}</div>` : ""}</header>`;
const rag = (x, extra = "") => (x ? `<span class="pill ${x}">${x}${extra}</span>` : "");
const empty = (text, action = "") => `<div class="card empty"><div class="muted">${esc(text)}</div>${action}</div>`;
const nextStep = (n) => n.text.match(/Next step:?\s*(.*)$/i)?.[1] ?? "";
const nextAction = (r) => (r.roadmap ? btn(`#/prep/${r.id}`, "Get ready for session") : btn(`#/roadmap/${r.id}`, "Build roadmap"));
const chips = (r) => {
  const last = r.notes.at(-1);
  return `<div class="chips"><span class="pill soft">Week ${r.weeksIn}</span>
    ${last ? `<span class="pill soft">Last note ${esc(nice(last.date))}</span>` : `<span class="pill RED">No notes</span>`}
    ${r.roadmap ? `<span class="pill soft">Roadmap ready</span>` : `<span class="pill AMBER">No roadmap</span>`}
    ${r.audit ? rag(r.audit.rag, ` audit ${r.audit.total}/20`) : ""}</div>`;
};

const addBtn = () => (canAdd() ? `<a class="btn" href="#/add">${icon("add", 20)} Add resident</a>` : "");
const groupHead = (name, n) => `<div class="group-head"><h2>${esc(name)}</h2><span class="count">${n}</span></div>`;

// ---------- Add resident ----------
// Key worker pickers: people who can hold a caseload. A support worker can't list the staff, so they get themselves.
const keyWorkers = () => api("/api/staff").then((d) => holders(d.staff), () => [user().name]);
async function addResident(query = "") {
  const [people] = await Promise.all([keyWorkers(), load(), loadProps()]);
  const pre = new URLSearchParams(query).get("prop") ?? "";
  const today = new Date().toISOString().slice(0, 10);
  const field = (id, label, attrs = "", hint = "") => `<div><label for="${id}">${label}</label>${hint ? `<div class="muted">${hint}</div>` : ""}<input id="${id}" name="${id}" ${attrs}></div>`;
  const area = (id, label, hint = "", rows = 3) => `<div><label for="${id}">${label}</label>${hint ? `<div class="muted">${hint}</div>` : ""}<textarea id="${id}" name="${id}" rows="${rows}"></textarea></div>`;
  app.innerHTML = `<div class="rc-page rc-add"><a class="back" href="#/">${icon("back", 20)} Dashboard</a>${rcHead("People · add a resident by hand", "Add resident", { acts: `<a class="btn ghost" href="#/add${pre ? `?prop=${encodeURIComponent(pre)}` : ""}">Have the signed forms? Start from them instead</a>` })}
  <div class="alert">Fictional residents only. Do not enter real tenant details until the data protection check (DPIA) is signed off. ${explain("DPIA")}</div>
  <form id="add" class="stack" novalidate><div class="rc-cols">
    <div class="card"><h2>Details</h2>
      <div class="grid">${field("name", "Full name", 'required maxlength="80" autocomplete="off"')}${field("age", "Age", 'type="number" min="16" max="120" required')}</div>
      <div class="grid"><div><label for="propertyId">Property</label><div class="muted">Full properties can't be picked. <a href="#/property/new">Add a property</a></div><select id="propertyId" name="propertyId" required><option value="">Pick a property</option>${[...properties].sort((a, b) => a.name.localeCompare(b.name)).map((p) => `<option value="${esc(p.id)}"${p.free.length ? "" : " disabled"}${p.id === pre && p.free.length ? " selected" : ""}>${esc(p.name)} (${occ(p)}${p.free.length ? "" : ", full"})</option>`).join("")}</select></div>
        <div><label for="room">Room</label><div class="muted">Free rooms only</div><select id="room" name="room" required></select></div></div>
      <div class="grid">${field("moveIn", "Move-in date", `type="date" required max="${today}"`)}<div><label for="worker">Key worker</label><div class="muted">Someone on the staff list</div>${workerSelect("worker", people, people.length === 1 ? people[0] : "", 'name="worker"')}</div></div>
      <div class="grid">${field("licenceSigned", "Licence signed", `type="date" max="${today}"`, "Leave blank if not signed yet")}${field("referral", "Referral", 'maxlength="200" placeholder="e.g. Council housing options, 28 Oct 2026"')}</div></div>
    <div class="card"><h2>Assessments</h2>
      ${area("summary", "Summary", "Two or three lines: background and what they want.")}
      ${area("risks", "Risks from the risk assessment", 'One per line, scored 1 to 10, e.g. "Money and rent: 7"', 4)}
      ${area("needs", "Needs assessment", "", 3)}${area("plan", "Support plan goals", "", 2)}${area("preferences", "Preferences", "How and when they like to meet.", 2)}</div></div>
    <div class="actions"><button class="btn" type="submit">Add resident</button><a class="btn ghost" href="#/">Cancel</a></div>
  </form></div>`;
  const form = app.querySelector("#add"), propSel = form.querySelector("#propertyId"), roomSel = form.querySelector("#room");
  const rooms = () => {
    const p = properties.find((x) => x.id === propSel.value);
    roomSel.disabled = !p;
    roomSel.innerHTML = p ? p.free.map((x) => `<option>${esc(x)}</option>`).join("") : `<option value="">Pick a property first</option>`;
  };
  propSel.onchange = rooms;
  rooms();
  let sameName = false; // true once they were told of someone with this name and press Add again
  form.onsubmit = async (e) => {
    e.preventDefault();
    app.querySelector(".alert.error")?.remove();
    const missing = [...form.querySelectorAll("[required]")].find((x) => !x.value.trim());
    if (missing) return missing.focus(), form.insertAdjacentHTML("beforebegin", `<div class="alert error" role="alert">Fill in "${esc(missing.labels[0].textContent)}".</div>`);
    try {
      const { id } = await api("/api/residents", { ...Object.fromEntries(new FormData(form)), sameName });
      location.hash = `#/residents/${id}`;
    } catch (err) { sameName = err.status === 409; form.insertAdjacentHTML("beforebegin", `<div class="alert error" role="alert">${esc(err.message)}</div>`); window.scrollTo(0, 0); }
  };
}

// ---------- Residents: the server-paged list for 1,000+ tenants (residentsview.js) ----------
const short = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const archRow = (r) => `<a class="res res-arch" href="#/residents/${r.id}"><span class="avatar sm${tint(r.name)}" aria-hidden="true">${esc(initials(r.name).slice(0, 2))}</span>
    <span class="res-main"><b class="res-name">${esc(r.name)}</b><span class="muted">${esc(r.room.split(",")[0])} · ${esc(workerLabel(r))}</span></span>
    <span class="res-when">Moved out ${esc(short(r.archived.date))}</span><span class="res-rag"><span class="pill soft">Archived</span></span>
    <span class="res-next">${esc(REASONS[r.archived.reason] ?? "")}${r.archived.note ? `: ${esc(r.archived.note)}` : ""}</span></a>`;

async function residentsPage(legacyProp, query = "") {
  if (legacyProp) return location.replace(`#/residents?prop=${legacyProp}`); // old #/residents/property/<name> style links
  // Add a resident is the one main button (as in the design); imports and Add property sit under More, and in the phone sheet.
  const more = [...(canEditProps() ? [["#/import/residents", "Import from a spreadsheet"], ...(canRoomMatch(user().role) ? [["#/import/roommatch", "Import from RoomMatch"]] : []), ["#/property/new", "Add property"]] : [])];
  await residentsList({ app, api, user, toast, fail, icon, links: canAdd() ? [["#/add", "Add a resident"], ...more] : [] });
}

// ---------- Property: rooms, who is in them, archived tenants; add and edit ----------
async function propertyPage(id, tab) {
  await Promise.all([load(), loadProps()]);
  const p = properties.find((x) => x.id === id);
  if (id === "new" || (p && tab === "edit")) return canEditProps() ? propertyForm(p ?? null) : (location.hash = p ? `#/property/${p.id}` : "#/residents");
  if (!p) return (location.hash = "#/residents");
  const gone = archived.filter((r) => r.propertyId === p.id);
  app.innerHTML = `<div class="rc-page rc-prop"><a class="back" href="#/residents">${icon("back", 20)} Residents</a>
  ${rcHead("", esc(p.name), { lede: esc(address(p)), acts: canAdd() ? `${canEditProps() ? btn(`#/property/${p.id}/edit`, "Edit property", true) : ""}${p.free.length ? btn(`#/add?prop=${p.id}`, "Add resident here") : ""}` : "" })}
  <div class="card"><div class="row between"><h2>Rooms</h2><span class="pill ${p.free.length ? "soft" : "AMBER"}">${occ(p)}</span></div><div class="muted">${esc(freeText(p))}</div>
    <div class="rooms">${p.rooms.map((room) => { const o = p.occupied.find((x) => x.room === room); return `<div class="room-row"><b>${esc(room)}</b>${o ? (o.name ? `<a href="#/residents/${esc(o.id)}">${esc(o.name)}</a>` : `<span class="muted">Taken</span>`) : `<span class="muted">Free</span>`}</div>`; }).join("")}</div></div>
  <details class="card"${gone.length ? "" : " hidden"}><summary><h2>Archived (${gone.length})</h2></summary><div class="muted">Tenants who moved out. Their files are read-only.</div>${gone.map(archRow).join("")}</details></div>`;
}

function propertyForm(p) {
  const l = p?.address.lines ?? [], f = (id, label, v, attrs = "", hint = "") => `<div><label for="${id}">${label}</label>${hint ? `<div class="muted">${hint}</div>` : ""}<input id="${id}" name="${id}" value="${esc(v ?? "")}" ${attrs}></div>`;
  app.innerHTML = `<div class="rc-page rc-add rc-prop"><a class="back" href="${p ? `#/property/${p.id}` : "#/residents"}">${icon("back", 20)} ${esc(p?.name ?? "Residents")}</a>${rcHead("", p ? `Edit ${esc(p.name)}` : "Add property")}
  <form id="pf-form" class="card stack" novalidate>
    ${f("name", "Name", p?.name, 'required maxlength="80" autocomplete="off"', "How staff refer to it, e.g. 10 Example Street")}
    <div class="grid">${f("line1", "Address line 1", l[0], 'required maxlength="80"')}${f("line2", "Address line 2", l[1], 'maxlength="80"')}</div>
    <div class="grid">${f("town", "Town or city", l[2], 'maxlength="60"')}${f("postcode", "Postcode", p?.address.postcode, 'maxlength="10" autocapitalize="characters"')}</div>
    <div class="grid">${f("managingAgent", "Managing agent", p?.managingAgent, 'maxlength="80"', "Who runs it for the RSL. The RSL's figures roll up through this.")}${f("provider", "Provider or scheme", p?.provider, 'maxlength="80"')}</div>
    <div><label for="formSet">Whose forms it uses</label><div class="muted">Sets the form codes shown for residents here, e.g. "Risk assessment (WR-9)". Admins edit the codes in Settings.</div><select id="formSet" name="formSet"><option value="">Organisation default (${esc(formSets().sets[formSets().defaultSet]?.name ?? "")})</option>${Object.entries(formSets().sets).map(([id, s]) => `<option value="${esc(id)}"${id === p?.formSet ? " selected" : ""}>${esc(s.name)}</option>`).join("")}</select></div>
    ${f("rooms", "Number of rooms", p?.rooms.length ?? 6, 'type="number" min="1" max="200" required', p ? `${p.occupied.length} occupied now, so at least ${p.occupied.length}.` : "")}
    <div><label for="roomNames">Room names</label><div class="muted">${p ? `Leave blank to keep the current names (${esc(p.rooms.join(", "))}), adding Room 7, Room 8 and so on if you add rooms. Or type every name, one per line.` : "Leave blank for Room 1, Room 2 and so on. Or type every name, one per line."}</div><textarea id="roomNames" name="roomNames" rows="3"></textarea></div>
    <div class="actions"><button class="btn">${p ? "Save changes" : "Add property"}</button><a class="btn ghost" href="${p ? `#/property/${p.id}` : "#/residents"}">Cancel</a></div>
  </form></div>`;
  const form = app.querySelector("#pf-form");
  form.onsubmit = async (e) => {
    e.preventDefault();
    app.querySelector(".alert")?.remove();
    try {
      const { id } = await api("/api/properties", { ...Object.fromEntries(new FormData(form)), propertyId: p?.id });
      toast("Saved");
      location.hash = `#/property/${id}`;
    } catch (err) { form.insertAdjacentHTML("beforebegin", `<div class="alert" role="alert">${esc(err.message)}</div>`); window.scrollTo(0, 0); }
  };
}

// ---------- Batteries, quarters and flags ----------
const isoToday = () => new Date().toISOString().slice(0, 10);
// Picker rules and chips shared by the session, next steps, welfare call and missed visits.
const sessionRule = (iso) => ({ future: "Future dates can't be picked.", late: "Over 48 hours ago: use a late entry instead." })[sessionDateProblem(iso, "")] ?? "";
const notFuture = (iso) => (iso > isoToday() ? "Future dates can't be picked." : "");
const notPast = (iso) => (iso < isoToday() ? "Pick today or a later date." : "");
const calMarks = (r) => ({ dots: new Set(sessions(r).filter((s) => s.type !== "Missed").map((s) => s.date)), flags: calendarFlags(r) });
const nextFor = (r, from = isoToday()) => nextVisitDate(r, from);
const stepChips = (r, from) => [{ label: "Tomorrow", value: addDays(isoToday(), 1) }, { label: `Next visit (${dayWords(nextFor(r, from)).replace(/ \d{4}$/, "")})`, value: nextFor(r, from) },
  { label: "In a week", value: addDays(isoToday(), 7) }];
const dayChips = () => [{ label: "Today", value: isoToday() }, { label: "Yesterday", value: addDays(isoToday(), -1) }];
const batt = (score) => { const b = battery(score); return `<span class="batt b${b}" role="img" aria-label="Battery ${b} of 5">${[1, 2, 3, 4, 5].map((i) => `<i${i <= b ? ' class="on"' : ""}></i>`).join("")}</span>`; };
function flags(r) {
  const out = [], since = sinceContact(r, isoToday());
  if (since === null) out.push("No contact recorded yet.");
  else if (contactLate(r, since)) out.push(`No contact recorded for ${since} days (expected every ${contactEvery(r)}).`);
  for (const k of r.risks.filter((k) => k.score >= 5 && !k.plan)) out.push(`${k.name} is scored ${k.score} with no risk management plan.`);
  for (const x of reviewQuarters(r, isoToday()).filter((x) => x.status === "due" || x.status === "overdue")) out.push(`Quarter ${x.q} review ${x.status === "overdue" ? "overdue" : "due"} ${nice(x.due)}: do it with ${first(r)} on the review screen (open Q${x.q} under Quarters).`);
  return out;
}
const flagCard = (r) => { const f = attention(r); /* overdue reviews are one line here: each is listed in the check above */ return f.length ? `<div class="card warn"><div class="label">Flags</div>${f.map((x) => `<div>• ${esc(x)}</div>`).join("")}</div>` : ""; };

function progress(r) {
  const start = r.baseline ?? r.risks, today = dayFor(r);
  const risks = [...r.risks].sort((a, b) => b.score - a.score);
  const goals = [...(r.goals ?? [])].sort((a, b) => (r.risks.find((k) => k.name === b.risk)?.score ?? 0) - (r.risks.find((k) => k.name === a.risk)?.score ?? 0));
  return `<div class="card"><h2>Risk batteries</h2><div class="muted">Each risk as a battery: high risk = low battery. Starting point from move-in, now from the latest forms.</div>
    <div class="scroll"><table class="tbl"><tr><th>Risk</th><th>At move-in</th><th>Now</th><th>Change</th></tr>${risks.map((k) => {
      const was = start.find((s) => s.name === k.name), diff = was ? battery(k.score) - battery(was.score) : null;
      return `<tr><td>${esc(k.name)} <span class="muted">${k.score}/10</span></td><td>${was ? batt(was.score) : "–"}</td><td>${batt(k.score)}</td><td>${diff == null ? "New" : diff > 0 ? `<b class="good">Up ${diff}</b>` : diff < 0 ? `<b class="bad">Down ${-diff}</b>` : "No change"}</td></tr>`;
    }).join("")}</table></div></div>
  <div class="card"><h2>Quarters</h2><div class="muted">A review every 3 months from move-in. Open one to see it, or to do it once it is due.</div><div class="quarters">${reviewQuarters(r, today).map((q) => {
      const c = contactCounts(r, q.start, q.end), now = q.end >= today;
      const st = { "signed off": `<span class="good">Review signed off</span>`, "waiting for sign-off": "Review signed, waiting for sign-off", overdue: `<b class="bad">Review overdue</b>`, due: "<b>Review due</b>", "not yet": "" }[q.status];
      return `<a class="quarter${now ? " now" : ""}" href="#/review/${esc(r.id)}/${q.q}"><b>Q${q.q}${now ? " · now" : ""}</b><div class="muted">${esc(nice(q.start))} to ${esc(nice(q.end))}</div><div>${plural(c.meet, "meeting")} · ${plural(c.calls, "call")}${c.missed ? ` · ${c.missed} missed` : ""}</div><div class="muted">Review due ${esc(nice(q.due))}</div>${st ? `<div>${st}</div>` : ""}</a>`;
    }).join("")}</div></div>
  <div class="card"><h2>Goals</h2>${goals.length ? `<ol class="stops">${goals.map((g) => { const k = r.risks.find((x) => x.name === g.risk); return `<li><div>${esc(g.text)}</div><div class="muted">${k ? `${esc(k.name)} ${batt(k.score)}` : esc(g.risk)}</div></li>`; }).join("")}</ol>` : `<div class="muted">No goals from a ${esc(lc(formLabel("plan", r.formSet)))} yet. Upload it in the Files tab to add them.</div>`}</div>`;
}

// ---------- Forms: upload any provider's signed forms, check what the AI read, confirm ----------
// Labels use the standard type with the resident's provider's own code, e.g. "Risk assessment (WR-9)".
const lc = (s) => s.replace(/^./, (c) => c.toLowerCase());
const codeOr = (t, r) => codeFor(t, r.formSet) || lc(typeName(t));
const scoreCell = (k) => `${k.score ?? "<b class=bad>None</b>"}${k.original ? ` <span class="muted">(form: ${esc(k.original)})</span>` : ""}`;
function formsPanel(r) {
  const p = r.pendingForms;
  if (p) return `<div class="card"><h2>Check what was read</h2><div class="muted">Uploaded ${esc(nice(p.date))}. Nothing changes until you confirm.</div>
    <div class="label">Forms found</div>${p.read.documents.map((d) => `<div>• <b>${esc(formLabel(savedType(d.type ?? d.kind) ?? "proof", r.formSet, d.code))}</b> <span class="muted">${esc(d.title || d.file || "")}${d.date ? `, dated ${esc(nice(d.date))}` : ""}</span></div>`).join("")}
    ${p.problems.length ? `<div class="label">Problems to fix</div>${p.problems.map((x) => `<div class="${x.level === "block" ? "alert" : ""}">• ${esc(x.text)}</div>`).join("")}` : `<div><b class="good">No problems found.</b></div>`}
    <div class="label">Risks (${esc(codeOr("risk", r))})</div><div class="muted">Scores on another scale are turned into 1 to 10; the form's own score is shown in brackets.</div><table class="tbl"><tr><th>Area</th><th>Score</th><th>Battery</th><th>Plan</th></tr>${p.read.risks.map((k) => `<tr><td>${esc(k.name)}</td><td>${scoreCell(k)}</td><td>${k.score ? batt(k.score) : ""}</td><td>${esc(k.plan) || (k.score >= 5 ? "<b class=bad>None</b>" : "–")}</td></tr>`).join("")}</table>
    <div class="label">Goals (${esc(codeOr("plan", r))})</div>${p.read.goals.map((g) => `<div>• ${esc(g.text)} <span class="muted">(${esc(g.risk)})</span></div>`).join("") || `<div class="muted">None found.</div>`}
    <div class="actions"><button class="btn" id="use"${p.blocked ? " disabled" : ""}>${p.blocked ? "Wrong person: cannot be used" : "Use these risks and goals"}</button><button class="btn ghost" id="discard">Discard</button></div></div>`;
  return `<div class="card"><h2>Upload signed forms</h2><div class="muted">At move-in and at every quarterly review: the ${esc(READ_TYPES.map((t) => lc(formLabel(t, r.formSet))).join(", "))}. Any provider's forms work: the AI works out which is which from what each form says. A PDF or a clear photo, up to 10 MB each. You check everything before anything changes.</div>
    <div class="alert">Fictional residents only until the data protection check (DPIA) is signed off: uploaded forms are sent to the AI provider.</div>
    <label for="f-forms">Forms (up to 6)</label><input type="file" id="f-forms" multiple accept="application/pdf,image/png,image/jpeg">
    <button class="btn" id="read">Upload and read</button></div>
  <div class="card"><h2>No forms, or time to review?</h2><div class="muted">Do a guided risk assessment with ${esc(r.name.split(" ")[0])}: set questions, then the AI drafts the ${esc(READ_TYPES.map((t) => codeOr(t, r)).join(", "))} for you to check and sign. Signed forms start a new plan.</div><div class="actions"><a class="btn ghost" href="#/guided/${esc(r.id)}">Start a guided risk assessment</a></div></div>
  <div class="card"><h2>History</h2>${(r.assessments ?? []).length ? `<table class="tbl"><tr><th>Date</th><th>Forms</th><th>Risks</th><th>Goals</th><th>Problems</th></tr>${[...r.assessments].reverse().map((a) => `<tr><td>${esc(nice(a.date))}</td><td>${a.review ? `Quarter ${a.review} review` : a.guided ? `Guided risk assessment, signed by ${esc(a.guided.by)}` : a.files.map((f) => esc(f.code || typeName(savedType(f.kind) ?? "proof"))).join(", ")}</td><td>${a.risks.length}</td><td>${a.goals.length}</td><td>${a.problems}</td></tr>`).join("")}</table>` : `<div class="muted">No forms uploaded yet. The risks on file came from the move-in details.</div>`}</div>`;
}
function formsWire(r) {
  const go = async (body) => { try { await api("/api/forms/confirm", { id: r.id, ...body }); if (!body.discard) toast("Saved"); person(r.id, body.discard ? "files" : "sessions"); } catch (e) { fail(e); } };
  app.querySelector("#use")?.addEventListener("click", () => go({}));
  app.querySelector("#discard")?.addEventListener("click", () => go({ discard: true }));
  app.querySelector("#read")?.addEventListener("click", async () => {
    const picked = [...app.querySelector("#f-forms").files];
    if (!picked.length) return fail(new Error("Choose at least one form to upload."));
    if (picked.length > 6) return fail(new Error("Choose up to 6 forms at a time."));
    const big = picked.find((x) => x.size > 10e6);
    if (big) return fail(new Error(`${big.name} is over 10 MB.`));
    const files = await Promise.all(picked.map(async (x) => ({ kind: "", name: x.name, type: x.type, data: await readFile(x) })));
    busy("Reading the forms", "Finding each risk score, plan and goal, then checking them", ["Opening the forms…", "Finding each risk and its score…", "Finding the plans and goals…", "Checking nothing is missing…"]);
    try { await api("/api/forms", { id: r.id, files }); } catch (e) { await person(r.id, "files"); return fail(e); }
    person(r.id, "files");
  });
}

// ---------- Profile ----------
// ---------- Sessions timeline ----------
const OUT_PILL = { "Outcome achieved": "GREEN", "In progress": "soft", "Talk only": "AMBER", Logged: "soft", Missed: "RED" };
const outPill = (o) => `<span class="pill ${OUT_PILL[o]}">${esc(o)}</span>`;
const at = (iso) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const sessFilter = {};
function goalView(r, risk) {
  const k = r.risks.find((x) => x.name === risk);
  if (!k) return "";
  const history = [...(r.baseline ? [{ date: r.moveIn, label: "Move-in", list: r.baseline }] : []), ...(r.assessments ?? []).map((a) => ({ date: a.date, label: "Review", list: a.risks }))]
    .map((h) => ({ ...h, score: h.list.find((x) => x.name === risk)?.score })).filter((h) => h.score != null);
  const list = sessions(r).filter((s) => s.risk === risk);
  return `<div class="card"><div class="row between"><h2>${esc(risk)}</h2><span>${batt(k.score)} now ${k.score}/10</span></div>
    <div class="row wrap">${(history.length ? history : [{ date: r.moveIn, label: "On file", score: k.score }]).map((h) => `<div class="hist"><div class="muted">${esc(h.label)} · ${esc(nice(h.date))}</div>${batt(h.score)} ${h.score}/10</div>`).join('<span class="muted">→</span>')}</div>
    <div class="muted">${plural(list.length, "session")} on this need · ${list.filter((s) => s.hasProof).length} with proof · ${plural(list.filter((s) => s.outcome === "Outcome achieved").length, "outcome")} achieved</div></div>`;
}
function sessionsPanel(r) {
  const workers = [...new Set(r.notes.map((n) => n.worker))];
  const sel = (id, label, opts) => `<div><label for="${id}">${label}</label><select id="${id}"><option value="">All</option>${opts.map((o) => `<option>${esc(o)}</option>`).join("")}</select></div>`;
  return `<div class="row between"><h2>Sessions</h2><div class="row">${exportMenuHtml()}${canAdd() ? `<a class="btn ghost sm" id="miss-open" href="#/attempt/${r.id}">Record missed visit</a>` : ""}<a class="btn ghost sm" href="#/evidence/${r.id}">Evidence pack</a></div></div>
  ${alertCard(r)}
  ${r.cancelled?.length ? `<details class="card"><summary>Cancelled sessions (${r.cancelled.length})</summary>${r.cancelled.map((c) => `<div>${esc(nice(c.date))}: started by ${esc(c.worker)}, cancelled by ${esc(c.by)}. Reason: ${esc(c.reason)}</div>`).join("")}</details>` : ""}
  <details class="card filters-card"${matchMedia("(min-width: 700px)").matches ? " open" : ""}><summary>Filters</summary><div class="grid four">${sel("f-risk", "Goal or risk", r.risks.map((k) => k.name))}${sel("f-worker", "Worker", workers)}${sel("f-outcome", "Outcome", OUTCOMES)}
    <div><label for="f-from">From</label><input id="f-from" type="date"></div><div><label for="f-to">To</label><input id="f-to" type="date"></div>
    <label class="check inline"><input type="checkbox" id="f-noproof"><span>No proof yet</span></label></div></details>
  <div id="goal"></div><div id="sess-list" class="stack"></div>`;
}
function sessionsWire(r) {
  const $ = (s) => app.querySelector(s), today = dayFor(r);
  const draw = () => {
    Object.assign(sessFilter, { risk: $("#f-risk").value, worker: $("#f-worker").value, outcome: $("#f-outcome").value, from: $("#f-from").value, to: $("#f-to").value, noProof: $("#f-noproof").checked });
    const rows = filterRows(timeline(r, today).rows, sessFilter);
    $("#goal").innerHTML = sessFilter.risk ? goalView(r, sessFilter.risk) : "";
    $("#sess-list").innerHTML = sessionList(r, rows);
    const on = Object.values(sessFilter).filter(Boolean).length;
    $(".filters-card summary").textContent = on ? `Filters (${on} on)` : "Filters";
    stagger($("#sess-list").children);
  };
  for (const [k, id] of Object.entries({ risk: "#f-risk", worker: "#f-worker", outcome: "#f-outcome", from: "#f-from", to: "#f-to" })) if (sessFilter[k]) $(id).value = sessFilter[k];
  $("#f-noproof").checked = !!sessFilter.noProof;
  app.querySelectorAll(".filters-card select, .filters-card input").forEach((el) => (el.onchange = draw));
  wirePickers(app);
  wireExports(app.querySelector("#tab-body"), r, () => ({ ...sessFilter }));
  if (location.hash.endsWith("?miss") && canAdd()) return location.replace(`#/attempt/${r.id}`); // older links: the guided No answer flow
  draw();
}
const alertCard = (r) => { const a = r.archived ? [] : alerts(r, isoToday()); return a.length ? `<div class="card warn"><div class="label">Alerts</div>${a.map((x) => `<div><b>${esc(x.kind)}:</b> ${x.noteId ? `<a href="#/visit/${r.id}/${x.noteId}">${esc(x.text)}</a>` : esc(x.text)}</div>`).join("")}</div>` : ""; };

// Copy for RMS: field-by-field values matching the RMS support log, then the long Full Details. Only for signed, audited notes.
// Same boxes, same order as the RMS CSV export (exportlog.js), so both match the RMS support log.
const RMS_KEY = { "Support Date": "supportDate", "Support Type": "supportType", Mode: "mode", Duration: "duration", "Follow-Up Date": "followUp", Attachments: "attachments", "Created By": "createdBy", "Created On": "createdOn", "Assign To": "assignTo" };
const RMS = CSV_COLUMNS.filter((c) => RMS_KEY[c]).map((c) => [RMS_KEY[c], c]);
const rmsCard = (rms) => (!rms ? "" : `<div class="card rms"><h2>Copy for RMS</h2>${term("RMS", "What is RMS?")}<div class="muted">Paste each value into the matching RMS box, then Full Details.</div>
  ${RMS.map(([k, label]) => `<div class="rms-row"><label for="rms-${k}">${label}${k === "duration" ? " (nearest 5 minutes, as RMS needs)" : ""}</label><input id="rms-${k}" readonly value="${esc(rms[k] ?? "")}"><button class="btn ghost sm" type="button" data-copy="rms-${k}">Copy</button></div>`).join("")}
  <div class="rms-row full"><label for="rms-details">Full Details</label><textarea id="rms-details" readonly rows="12">${esc(rms.details)}</textarea><button class="btn ghost sm" type="button" data-copy="rms-details">Copy</button></div>
  <textarea id="rms-all" class="sr" readonly tabindex="-1" aria-hidden="true">${esc(`${RMS.map(([k, label]) => `${label}: ${rms[k] ?? ""}`).join("\n")}\n\nFull Details:\n${rms.details}`)}</textarea>
  <div class="actions"><button class="btn" type="button" data-copy="rms-all">Copy all</button></div></div>`);
function rmsWire(rms) {
  if (!rms) return;
  app.querySelectorAll("[data-copy]").forEach((b) => (b.onclick = async () => {
    const el = app.querySelector(`#${b.dataset.copy}`);
    try { await navigator.clipboard.writeText(el.value); b.textContent = "Copied"; }
    catch { el.focus(); el.select(); b.textContent = document.execCommand("copy") ? "Copied" : "Selected: press Ctrl+C"; } // no clipboard on a plain http address: the older copy, else leave the text selected
  }));
}

// AI analysis after signing: advice for the worker to check, never part of the signed record.
const MOVED = { better: "GREEN", worse: "RED", same: "soft", unclear: "soft" };
function analysisCard(a) {
  const head = `<div class="row between"><h2>AI analysis — check this</h2><span class="pill AMBER">Advice, not the record</span></div>`;
  if (!a || a.failed) return `<div class="card">${head}<div class="muted">Analysis not available.</div></div>`;
  if (a.pending) return `<div class="card">${head}<div class="muted">Analysis is being prepared. Refresh in a minute.</div></div>`;
  const x = a.result, src = (t) => `<span class="muted">(${esc(t)})</span>`, sec = (title, rows) => `<div class="label">${title}</div>${rows || `<div class="muted">None.</div>`}`;
  return `<div class="card analysis">${head}<div class="muted">By ${esc(a.by)} (${esc(a.model)}), ${esc(at(a.at))}. Check every point against the note before acting on it.</div>
    ${sec("Risks and goals worked on", x.worked.map((w) => `<div><span class="pill ${MOVED[w.moved]}">${esc(w.moved)}</span> <b>${esc(w.area)}</b> <span class="muted">${w.kind}</span><br>${esc(w.evidence)} ${src(w.source)}</div>`).join(""))}
    ${sec("Achieved", x.achieved.map((y) => `<div>• ${esc(y.text)}. Proof: ${esc(y.proof)} ${src(y.source)}</div>`).join(""))}
    ${sec("Actions still open", x.openActions.map((y) => `<div>• ${esc(y.text)}${y.due ? `, ${esc(nice(y.due))}` : ""}${y.who ? `, ${esc(y.who)}` : ""} ${src(y.source)}</div>`).join(""))}
    ${sec("Suggested journey change (1–10)", x.journey.map((j) => `<div>• ${esc(j.risk)}: ${j.now} → <b>${j.suggested}</b> suggested. ${esc(j.why)} ${src(j.source)}</div>`).join(""))}
    <div class="muted">Suggestions only: the worker or manager confirms at review. Risk scores never change automatically.</div>
    ${sec("Concerns", x.concerns.map((c) => `<div class="warn-text">• ${esc(c.text)} ${src(c.source)}</div>`).join(""))}
    ${sec("Next time", `<div>${esc(x.nextFocus)}</div>${x.questions.map((q) => `<div>• ${esc(q.text)} <span class="muted">(${esc(q.forRisk)})</span></div>`).join("")}`)}</div>`;
}

// ---------- Summary for the resident: on the page after signing and on the visit page ----------
// Fills el with the card. false when there is nothing to make it from (a missed visit, an import) or the reader does not write in files.
// The two sheets a resident keeps (sheetview.js): made by the people who support them, seen by every reader.
const sheetsIn = (el, r) => sheetCards(el, r, { api, toast, canMake: ["worker", "manager", "admin"].includes(user().role) && !r.archived, others: everyone().filter((x) => x.id !== r.id).map((x) => x.name) });
function residentSummaryIn(el, r, noteId) {
  const x = canAdd() && r && residentSummary(r, noteId, { today: isoToday(), others: everyone().filter((y) => y.id !== r.id).map((y) => y.name) });
  if (!x) return false;
  el.innerHTML = summaryCard(x);
  wireSummary(el, x, { print: printDoc, pdf: (name, html) => downloadHtmlPdf(name, html, "Prototype: fictional data"), log: () => logExport(r, `Summary for the resident, visit ${x.date}`, "pdf") });
  return true;
}

// One proof as a picture (or its file type) with its name; a tap opens the viewer over the page.
const thumbHtml = (r, p, s) => { const url = p.file ? `/api/proof-file?id=${encodeURIComponent(r.id)}&file=${encodeURIComponent(p.file)}` : ""; const img = p.file && (p.type?.startsWith("image/") || /\.(png|jpe?g|gif|webp)$/i.test(p.file));
    return `<a class="thumb" ${url ? `href="${esc(url)}"${viewAttrs(p.name, proofMeta(r, p, s))}` : 'role="img"'} aria-label="${esc(p.name)}">${img ? `<img src="${esc(url)}" alt="" loading="lazy">` : `<span class="thumb-doc">${/\.pdf$/i.test(p.name) ? "PDF" : "File"}</span>`}<span class="thumb-name">${esc(p.name)}</span></a>`; };

// ---------- One note in full ----------
// A summary header, a sticky bar of actions, then every part of the record in labelled sections (notepage.js finds the facts).
// Empty sections are left out, except Proof and Next steps, which say what is missing. AI advice is folded away after the record.
const SEC_ICON = { about: "today", did: "todo", tried: "check", self: "person", how: "check", said: "note", seemed: "heart", safe: "shield", worked: "scales", time: "grid", proof: "clip", next: "chevron", plan: "map", last: "open", acts: "todo", linked: "link", note: "note", rms: "form", audit: "audits", imported: "upload" };
async function visit(id, noteId) {
  await load();
  const r = find(id), list = r ? sessions(r) : [], s = list.find((x) => x.id === noteId);
  if (!s) return (location.hash = r ? `#/residents/${id}/sessions` : "#/");
  app.classList.toggle("is-archived", !!r.archived);
  const f = noteFacts(s), w = s.welfare ?? {}, name = first(r), kind = f.kind, { older, newer } = neighbours(list, s.id);
  const stop = r.roadmap && stopsFor(r).find((x) => x.from <= s.date && s.date <= x.to);
  const statusPill = { done: "GREEN", pending: "soft", failed: "RED" };
  const a = r.analyses?.[s.id], hasAnalysis = a && !a.failed;
  const secs = [];
  const sec = (k, title, body, extra = "") => body && secs.push({ k, title, html: `<section class="card note-sec" id="sec-${k}" aria-labelledby="h-${k}"${extra}><h2 id="h-${k}">${icon(SEC_ICON[k], 20)} ${title}</h2>${body}</section>` });
  const dl = (rows) => { const x = rows.filter(([, v]) => v); return x.length ? `<dl class="dl">${x.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>` : ""; };
  const para = (t) => (t ? `<p>${esc(t)}</p>` : "");
  const time = s.start ? `${esc(s.start)}${s.end ? `–${esc(s.end)}` : ""}` : s.createdAt && ["welfare", "missed", "entry"].includes(kind) ? `Logged at ${esc(new Date(s.createdAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }))}` : "";
  // Imported from RoomMatch: the original row word for word. Read-only and never signed in Pathway.
  if (s.source) sec("imported", "Imported from RoomMatch", `<p>This note was written in RoomMatch and imported on ${esc(at(s.imported?.at))} by ${esc(s.imported?.by)}. It is read-only and kept exactly as it was: Pathway has not signed it again and no AI wrote any of it. Corrections are added as a late entry.</p>
    ${dl([["Support Date", esc(s.rms?.supportDate)], ["Support Type", esc(s.rms?.supportType)], ["Mode", esc(s.rms?.mode)], ["Duration", esc(s.rms?.duration)], ["Follow-Up Date", esc(s.rms?.followUp)], ["Attachments", esc(s.rms?.attachments)], ["Created By", esc(s.rms?.createdBy)], ["Created On", esc(s.rms?.createdOn)], ["From the file", esc(`${s.imported?.file ?? ""}, row ${s.imported?.row ?? ""}`)]])}`);
  // About the visit
  sec("about", "About the visit", dl([["Date", esc(nice(s.date))], ["Time", time], ["Length", esc(f.duration)], ["How", esc(s.mode)], ["Where", esc(f.where)], ["Who was there", esc(f.who)], ["Interpreter", esc(s.interpreter)], ["Support type", `${esc(s.supportType)}${kind === "support" ? "" : ` <span class="pill ${s.kind === "housing" ? "AMBER" : "soft"}">${esc(KINDS[s.kind])}</span>`}`], ["Worker", esc(s.worker)]]));
  // What happened: the note's own words. Sessions are split into their headings; other entries are short and shown whole.
  const parsed = kind === "support" && f.did;
  if (kind === "welfare") sec("did", "What happened", `<div class="note-text">${esc(s.text)}</div>${s.aiAssisted ? `<div class="muted">${say("AI-assisted")} from the worker's taps, checked and signed by ${esc(s.worker)}. ${explain("AI-assisted")}</div>` : ""}`);
  else if (!parsed) sec("did", kind === "missed" ? "What happened (missed visit)" : kind === "paper" ? "What the paper sheet says" : "What happened", `<div class="note-text">${esc(s.text)}</div>${s.lateReason ? `<div class="muted">Late entry. Reason: ${esc(s.lateReason)}</div>` : ""}`);
  else sec("did", "What we did together", para(f.did));
  // Attempted visit (the No answer flow): each step with its time, the worries, and the next attempt.
  const av = s.attempt;
  if (av) sec("tried", av.kind ? "Why it did not happen" : "What was tried", `<ol class="av-steps">${attemptSteps(av).map(([t, what]) => `<li><b>${esc(t)}</b> ${esc(what)}</li>`).join("")}</ol>
    <p><b>Any worries?</b> ${av.worried ? esc(av.worries.map((k) => (k === "noContact" && av.noContactDays ? `No contact for ${av.noContactDays} days` : WORRIES.find((x) => x[0] === k)?.[1])).join(", ")) : "No, nothing seen or heard."}</p>
    ${s.inRow >= 2 ? `<p class="warn-text"><b>Missed ${s.inRow} visits in a row</b> when this was saved.</p>` : ""}
    <p><b>${nextLabel(av)}:</b> ${esc(av.next.how)} on ${esc(nice(av.next.date))}</p>`);
  sec("self", `What ${esc(name)} did themselves`, para(f.self));
  if (kind === "support") sec("how", "How it went", `${s.outcomeStatus ? `<div><span class="pill ${s.outcome === "Outcome achieved" ? "GREEN" : s.outcome === "Talk only" ? "AMBER" : "soft"}">${esc(s.outcome)}</span></div>` : ""}${f.outcome ? `<p><b>Outcome:</b> ${esc(f.outcome)}</p>` : `<p class="muted">No outcome written.</p>`}${f.changed.replace(/\S+ said:\s*["“][^]*$/, "").trim() ? para(f.changed.replace(/\S+ said:\s*["“][^]*$/, "")) : ""}${f.barriers && !/^none/i.test(f.barriers) ? `<p><b>What got in the way:</b> ${esc(f.barriers)}</p>` : ""}`);
  else if (f.outcome) sec("how", "What came out of it", para(f.outcome));
  // Their words, quoted exactly
  const words = [...new Set([...s.words.map((x) => x.replace(/^["“]+|["”]+$/g, "")), ...(w.words ? [w.words] : [])])];
  sec("said", `What ${esc(name)} said`, words.length ? `${words.map((x) => `<blockquote class="quote"><p>“${esc(x)}”</p><footer>${esc(name)}</footer></blockquote>`).join("")}<div class="muted">Word for word, as written in the note.</div>${s.wordsTranslation ? `<p><b>Translation:</b> ${esc(s.wordsTranslation)}</p>` : ""}` : s.ownWords ? `<p><b>In the worker's words, not a quote:</b> ${esc(s.ownWords)}</p>` : "");
  sec("matters", mattersHead(esc(name)), s.agreed ? para(agreedText(s.agreed, name)) : "");
  sec("others", OTHERS_HEAD, s.others?.length ? `${s.others.map((o) => `<p>${esc(otherLine(o))}</p>`).join("")}<div class="muted">Not ${esc(name)}'s words.</div>` : "");
  sec("checkin", "Check-in answers", s.checkIn?.length ? `${dl(s.checkIn.map((x) => [esc(x.q), esc(x.a)]))}<div class="muted">As typed on the day.</div>` : "");
  // How they seemed and their home (the welfare taps too)
  const join = (x) => [].concat(x ?? []).join(", ");
  sec("seemed", `How ${esc(name)} seemed`, dl([["Presented", esc(f.presented)], ["Mood", esc(join(w.mood))], ["How they looked", esc(w.look)], ["Anything new", esc(f.presentedNote || (w.news ? w.newsLine : ""))], [kind === "welfare" ? "Their room" : "Their room or home", esc(f.home)], ["Repairs", esc(f.repairs)],
    ["Eating", esc(w.eating)], ["Sleep", esc(w.sleep)], ["Medication", esc(w.meds)], ["Doing today", esc(join(w.today))], ["Other worries", esc(w.worry)], ["Agreed", esc(w.agreed)]]));
  // Safeguarding, and who was told
  const told = s.managerTold ? `<p><b>Manager told:</b> ${esc(s.managerTold.name)}, ${esc(at(s.managerTold.at))}. It is on their list as Urgent.</p>` : "";
  sec("safe", "Safeguarding", f.safeguarding === "concern" ? `<div class="sg-box concern"><b>${icon("warn", 18)} Concern raised</b>${f.safeguardingNote ? `<p>${esc(f.safeguardingNote)}</p>` : ""}${told}</div>`
    : f.safeguarding === "none" ? (f.safeguardingNote ? `<div class="sg-box"><b>A possible worry was looked at</b><p>The worker said it is not a concern: ${esc(f.safeguardingNote)}</p></div>${told}` : `<div class="sg-box">${icon("check", 18)} No concerns today.</div>${told}`) : f.safeguarding ? `<p>${esc(f.safeguardingNote)}</p>${told}` : told, s.managerTold ? ' data-told="1"' : "");
  // Risks and goals worked on, with their ratings now
  const worked = [
    ...(["welfare", "missed"].includes(kind) ? [] : s.risks).map((n) => { const x = r.risks.find((y) => y.name === n); return `<div class="risk-line"><span>${esc(n)}</span>${x ? `<span class="muted">now ${x.score}/10</span> ${batt(x.score)}` : ""}</div>`; }),
    ...(kind === "support" && !s.risks.length ? [`<div class="muted">No risk linked (${esc(codeOr("risk", r))}).</div>`] : []),
    ...s.goals.map((g) => `<div>Goal: ${esc(g)}</div>`),
    ...(stop && kind === "support" ? [`<div class="muted">Roadmap week ${stop.week}: ${esc(stop.title)}</div>`] : []),
    ...(s.focus ? [`<div class="muted">Focus: ${esc(s.focus.title)} · ${esc(chosenLine(s.focus, name))}</div>`] : []),
  ].join("");
  sec("worked", "Risks and goals worked on", worked);
  sec("time", "Time on each area", f.time.length ? `<ul class="note-time">${f.time.map(([what, mins]) => `<li><span>${esc(what)}</span>${mins ? `<b>${esc(mins)}</b>` : ""}</li>`).join("")}</ul>` : "");
  // Proof: always shown, with thumbnails
  sec("proof", `Proof${s.kind === "support" && !s.hasProof ? ` <span class="pill AMBER">Talk only</span>` : ""}`, (s.proofs.length ? `<div class="thumbs">${s.proofs.map((p) => thumbHtml(r, p, s)).join("")}</div>${s.proofs.map((p) => proofLine(r, p, s)).join("")}`
    : s.proof ? `<div>Noted: ${esc(s.proof)} <span class="muted">(no file attached)</span></div>` : `<div class="${s.kind === "support" ? "warn-text" : "muted"}">No proof yet.${canAdd() ? " Tap Add proof to upload a letter, photo or screenshot." : ""}</div>`)
    + (s.evidence?.length ? `<div class="label">With no file</div>${s.evidence.map((x) => `<div>• ${esc(evidLine(name, x))}</div>`).join("")}` : ""));
  // Next steps: always shown
  sec("next", "Next steps", s.nextSteps.length ? `<ul class="note-steps">${s.nextSteps.map((x) => `<li><b>${esc(x.text)}</b><span class="muted">${x.who ? `${esc(x.who)}` : "Who: not given"} · ${x.due ? `by ${esc(nice(x.due))}` : "no date"}${x.idea ? ` · ${esc(ideaLabel(x.idea, first(r), s.worker))}` : ""}${SIZES[x.size] ? ` · ${SIZES[x.size]}` : ""}${x.kind === "service" ? " · our service's job" : x.kind === "worker" ? " · our job" : ""}${typeof x.barrier === "string" && x.barrier ? `<br>What got in the way: ${esc(x.barrier)}` : ""}</span></li>`).join("")}</ul>${s.readBack ? `<div>${icon("check", 16)} ${esc(readBackLine(first(r), s.readBack))}</div>` : ""}<div class="muted">These carry forward into each Get ready until done or dropped with a reason.</div>`
    : `<div class="${kind === "support" ? "warn-text" : "muted"}">No next step recorded${kind === "missed" ? " for a missed visit" : ""}.</div>`);
  sec("plan", "Plan updated", s.planUpdate ? `<div class="plan-upd">${icon("map", 16)} ${esc(s.planUpdate)} <a href="#/residents/${id}/plan">See the plan</a></div>` : "");
  sec("last", "Followed up from last time", (s.followUps ?? []).map((x) => `<div class="row between"><span>${esc(x.text)} <span class="muted">· agreed ${esc(nice(x.from))}</span>${x.cameOf ? `<br>${esc(x.cameOf)}` : ""}${x.words ? `<br>${esc(name)} said: ${esc(x.words)}` : ""}${x.reason && x.reason !== x.words ? `<br><span class="muted">${x.due ? `Moved to ${esc(nice(x.due))}` : "Dropped"} because: ${esc(x.reason)}</span>` : ""}</span><span class="pill ${x.answer === "changed" ? "soft" : { done: "GREEN", dropped: "AMBER" }[x.status] ?? "soft"}">${x.answer === "changed" ? "Changed their mind" : x.answer === "worked" ? "Worked" : x.to ? "Something got in the way: now our job" : { done: "Done", partly: "Partly worked: carried forward", no: `${x.answer ? "Something got in the way" : "Not done"}: carried forward`, dropped: "Dropped" }[x.status] ?? (x.due ? "New date" : "Carried forward")}</span></div>`).join(""));
  const refs = s.actions.filter((x) => x.ref), acts = s.actions.filter((x) => !x.ref); // referrals have their own part below
  sec("acts", "Actions", acts.length ? `${acts.map((x) => `<div class="row between"><span>${esc(x.text)} <span class="muted">· ${esc(x.who)}, ${esc(nice(x.when))}</span></span><span class="pill ${statusPill[x.status]}">${esc(x.status)}</span></div>`).join("")}${s.proofMissing ? `<div class="warn-text"><b>Proof missing:</b> actions are marked done but no proof is attached.</div>` : ""}` : "");
  sec("linked", "Referrals, appointments, applications", refs.map((x) => `<div class="row between"><span>${esc(x.text)}</span><span class="pill ${statusPill[x.status]}">${esc(REF_PILL[x.ref])}</span></div>`).join("") + (s.linked ?? []).map((x) => `<div>• ${esc(x)}</div>`).join(""));
  // The signed note word for word (sessions only: other entries are shown whole above). Opens when it has an open flag.
  const openFlag = (r.flags ?? []).some((x) => x.noteId === s.id && x.status === "open");
  if (parsed) secs.push({ k: "note", title: "Signed note, word for word", html: `<details class="card note-sec fold-sec" id="sec-note"${openFlag ? " open" : ""}><summary><h2>${icon("note", 20)} Signed note, word for word</h2></summary><div class="note-text">${esc(s.text)}</div>${s.aiAssisted ? `<div class="muted">AI-assisted, signed by ${esc(s.worker)}.</div>` : ""}</details>` });
  const u = s.prepUsed;
  if (u) secs.push({ k: "used", title: "The Get ready used", html: `<details class="card note-sec fold-sec" id="sec-used"><summary><h2>${icon("todo", 20)} The Get ready used</h2><span class="muted">What was planned</span></summary>
    ${dl([["Focus", esc(u.focus)], ["What good looked like", esc(u.outcome)], ["Questions", u.questions?.length ? `<ul class="brief">${u.questions.map((q) => `<li>${esc(q)}</li>`).join("")}</ul>` : ""], ["Sheets", esc((u.sheets ?? []).join(", "))], ["Made", esc([u.at ? at(u.at) : "", HOW_MADE[u.how] ?? ""].filter(Boolean).join(" · "))]])}
    <div class="muted">This was the plan before the visit. What happened is in the note.</div></details>` });
  if (s.rms && !s.source) secs.push({ k: "rms", title: "Full RMS text", html: `<details class="card note-sec fold-sec" id="sec-rms"><summary><h2>${icon("form", 20)} Full RMS text</h2><span class="muted">Copy for RMS</span></summary>${rmsCard(s.rms)}</details>` });
  // Audit result and the history of late entries
  const audit = [
    s.rag ? `<div class="row">${rag(s.rag, s.score != null ? ` ${s.score}/20` : "")}<span class="muted">Checked before signing.</span></div>` : kind === "support" ? "" : `<div class="muted">${kind === "welfare" ? "Welfare checks are logged, not support, so they are not scored." : "Not scored: only support sessions are."}</div>`,
    s.lateEntries.length ? `<div class="label">Late entries (${s.lateEntries.length})</div>${s.lateEntries.map((l) => `<div class="late"><div class="label">LATE ENTRY · ${esc(at(l.createdAt))} · ${esc(l.author)}</div><div>${esc(l.text)}</div><div class="muted">Reason: ${esc(l.reason)}</div></div>`).join("")}<div class="muted">Added after signing. The original note is unchanged.</div>` : `<div class="muted">No late entries.</div>`,
  ].join("");
  sec("audit", "Audit and late entries", audit);
  // Header: what it is at a glance
  const onDay = s.writtenAfter <= TIMING.onTimeDays;
  const chips = [`<span class="pill ${kind === "welfare" ? "soft" : kind === "missed" ? "RED" : s.kind === "housing" ? "AMBER" : "GREEN"}">${esc(kind === "missed" ? "Missed visit" : s.supportType || "Note")}</span>`,
    s.signedAt ? `<span class="pill GREEN">${icon("check", 14)} Signed by ${esc(s.signedBy ?? s.worker)}</span>` : `<span class="pill soft">Saved by ${esc(s.worker)}</span>`,
    `<span class="pill ${onDay ? "soft" : "AMBER"}">${esc(writtenLabel(s.writtenAfter))}</span>`, signedLine(s) ? `<span class="pill ${onTime(s) ? "soft" : "AMBER"}">${esc(signedLine(s))}</span>` : "", f.duration ? `<span class="pill soft">${icon("today", 14)} ${esc(f.duration)}</span>` : "",
    s.source ? `<span class="pill soft">Imported</span>` : "", s.lateEntry ? `<span class="pill AMBER">Late entry</span>` : "", s.lateEntries.length ? `<span class="pill AMBER">${plural(s.lateEntries.length, "late entry", "late entries")}</span>` : ""].join("");
  const arrow = (x, dir) => (x ? `<a class="icon-btn" href="#/visit/${id}/${x.id}" aria-label="${dir === "back" ? "Older" : "Newer"} note: ${esc(nice(x.date))}, ${esc(x.title)}" data-tip="${dir === "back" ? "Older" : "Newer"}: ${esc(shortDate(x.date))}">${icon(dir === "back" ? "back" : "chevron", 20)}</a>` : `<span class="icon-btn off" aria-hidden="true">${icon(dir === "back" ? "back" : "chevron", 20)}</span>`);
  const btn = (k, ico, label) => `<button type="button" class="btn ghost" data-panel="${k}" aria-expanded="false" aria-controls="pn-${k}">${icon(ico, 20)} ${label}</button>`;
  const toc = secs.length >= 6 ? `<nav class="note-toc" aria-label="On this page"><div class="label">On this page</div><ul>${secs.map((x) => `<li><a href="#sec-${x.k}" data-jump="sec-${x.k}">${x.title.replace(/<span[^]*<\/span>/, "").replace(/<[^>]+>/g, "").trim()}</a></li>`).join("")}</ul></nav>` : "";
  app.innerHTML = `<div class="rc-page rc-visit"><a class="back" href="#/residents/${id}/sessions">${icon("back", 20)} ${esc(r.name)}: sessions</a>
  <header class="note-head rc-vhead"><div class="nh-top"><p class="rc-k">${esc(r.name)} · ${esc(nice(s.date))}${time ? ` · ${time}` : ""}</p><nav class="nh-nav" aria-label="Other notes">${arrow(older, "back")}${arrow(newer, "next")}</nav></div>
    <h1>${esc(s.title)}</h1>
    <p class="rc-lede">${esc(s.worker)} · ${esc(s.mode)}${f.where ? `, ${esc(f.where)}` : ""}${s.kind === "support" ? ` · ${s.hasProof ? "Proof attached" : `<b class="warn-text">Talk only: no proof yet</b>${term("Talk only", "What does this mean?")}`}` : ""}</p><div class="nh-chips">${chips}</div></header>
  <div class="visit-acts" role="toolbar" aria-label="Note actions">${btn("proof", "upload", "Add proof")}${btn("late", "note", "Correct this note")}${btn("share", "download", "Share or export")}${btn("rs", "person", `Summary for ${esc(name)}`)}</div>
  <div id="pn-proof" class="visit-panel" hidden>${proofForm(r, s.id)}</div>
  <div id="pn-late" class="visit-panel" hidden><form id="late" class="card"><h2>Correct this note</h2><div class="muted">The signed note is never changed. What you write here is added under it as a LATE ENTRY, with today's date, your name and the reason.</div>
    <label for="l-text">What to add or correct</label><textarea id="l-text" rows="3" required></textarea><div id="l-sg" aria-live="polite"></div><div class="grid"><div><label for="l-why">Reason</label><input id="l-why" placeholder="e.g. Reference number added" required></div><div><label for="l-who">Your name</label><input id="l-who" value="${esc(r.worker)}"></div></div><div class="row"><button class="btn">Add late entry</button><button type="button" class="btn ghost" data-close="late">Cancel</button></div></form></div>
  <div id="pn-share" class="visit-panel" hidden>${exportCard(s)}${s.rms ? `<div class="card"><div class="muted">${icon("form", 16)} Copy for RMS is in <a href="#sec-rms" data-jump="sec-rms">Full RMS text</a>, near the end of the note.</div></div>` : ""}</div>
  <div id="pn-rs" class="visit-panel" hidden></div>
  <div class="note-layout"><div class="note-grid${toc ? " has-toc" : ""}">${toc}<div class="note-body">${secs.map((x) => x.html).join("")}
  <details class="card ai-fold"${location.hash.endsWith("#ai") ? " open" : ""}><summary><span>${icon("spark", 20)} <b>Ask the AI about this note</b></span><span class="pill AMBER">Advice only</span></summary>
    <div class="muted">The AI reads this note and ${esc(name)}'s file. It is advice for you to check, never part of the signed record.</div><div id="ask-bar"></div>${hasAnalysis ? analysisCard(a) : ""}</details>
  <footer class="visit-trail"><div class="label">Record trail</div><dl class="dl"><dt>Session date</dt><dd>${esc(nice(s.date))}</dd>${s.recordedOffline ? `<dt>Recorded offline</dt><dd>Typed on the phone with no signal, last at ${esc(at(s.offlineAt))}. It counts as written on ${esc(nice(s.recordedOn))}; it reached the server when the signal came back.</dd>` : ""}<dt>${s.recordedOffline ? "Sent and signed" : "Written"}</dt><dd>${s.createdAt ? esc(at(s.createdAt)) : esc(nice(s.created ?? s.date))} · ${onDay ? writtenLabel(s.writtenAfter) : `<b class="warn-text">${writtenLabel(s.writtenAfter)}</b>`}</dd>${s.signedAt ? `<dt>Signed</dt><dd>${esc(at(s.signedAt))} by ${esc(s.signedBy)}${signedLine(s) ? `<br>${esc(signedLine(s))}` : ""}</dd>` : ""}${s.tenantSig ? `<dt>Resident</dt><dd>${s.tenantSig.image ? `<img class="sig-img" src="${s.tenantSig.image}" alt="Resident's signature"><br>Signed ${esc(at(s.tenantSig.at))}${s.tenantSig.name ? ` by ${esc(s.tenantSig.name)}` : ""}` : `Did not sign: ${esc(s.tenantSig.reason)}`}</dd>` : ""}${s.wordCounts ? `<dt>Words</dt><dd>${s.wordCounts.workerTyped} typed by the worker, ${s.wordCounts.afterElaborate} after Elaborate; Full Details ${s.wordCounts.fullDetails}</dd>` : ""}${s.lateReason ? `<dt>Why late</dt><dd>${esc(s.lateReason)}</dd>` : ""}<dt>By</dt><dd>${esc(s.worker)}</dd></dl>
    ${Object.keys(s.typed ?? {}).length ? `<details><summary>What the worker typed before Write it out fully</summary>${Object.entries(s.typed).map(([k, t]) => `<div class="label">${esc(k)}</div><div>${esc(t)}</div>`).join("")}</details>` : ""}
    <div class="muted">The original is never changed. Corrections are added as a LATE ENTRY with today's date.</div></footer></div></div></div></div>`;
  visitFlags(app, r, noteId, () => visit(id, noteId));
  if (!residentSummaryIn(app.querySelector("#pn-rs"), r, noteId)) app.querySelectorAll('#pn-rs,[data-panel="rs"]').forEach((x) => x.remove());
  rmsWire(!s.source && s.rms);
  const fold = app.querySelector(".ai-fold");
  if (s.source || (!fold.querySelector("#ask-bar").childElementCount && !hasAnalysis)) fold.remove(); // imported notes: no AI // no AI for this role and nothing to show
  proofWire(app, r, () => visit(id, noteId));
  const open = (k, show) => {
    app.querySelectorAll("[data-panel]").forEach((b) => { const on = show && b.dataset.panel === k; b.setAttribute("aria-expanded", String(on)); b.classList.toggle("on", on); app.querySelector(`#pn-${b.dataset.panel}`).hidden = !on; });
    if (show) app.querySelector(`#pn-${k}`).scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  app.querySelector(".visit-acts").onclick = (e) => { const b = e.target.closest("[data-panel]"); if (b) open(b.dataset.panel, b.getAttribute("aria-expanded") !== "true"); };
  app.querySelector("[data-close=late]").onclick = () => open("late", false);
  // "On this page" links stay on this note (the hash is the route), open a folded section and move focus to its heading.
  app.querySelectorAll("[data-jump]").forEach((x) => (x.onclick = (e) => {
    e.preventDefault();
    const el = app.querySelector(`#${x.dataset.jump}`);
    if (el.tagName === "DETAILS") el.open = true;
    const h = el.querySelector("h2");
    h.tabIndex = -1; h.focus({ preventScroll: true });
    el.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }));
  // Older links: #amend opens the correction, #proof the upload.
  if (location.hash.endsWith("#amend")) { open("late", true); app.querySelector("#l-text").focus({ preventScroll: true }); }
  if (location.hash.endsWith("#proof")) open("proof", true);
  app.querySelector(".exp-btns").onclick = (e) => { const b = e.target.closest("[data-exp]"); if (b) exportOne(r, s, b.dataset.exp, b.closest(".card").querySelector(".sum-slot")); };
  const lWorry = worryBox(r, "#l-text", "#l-sg");
  app.querySelector("#late").onsubmit = async (e) => {
    e.preventDefault();
    if (lWorry.hold()) return;
    const v = (q) => app.querySelector(q).value;
    try { await api("/api/late-entry", { id, noteId, text: v("#l-text"), reason: v("#l-why"), author: v("#l-who") }); toast("Saved"); visit(id, noteId); } catch (err) { fail(err); }
  };
}

// ---------- Evidence pack for BCC: every session in date order with its proof, printable ----------
async function evidence(id, staff = false) { // staff: the staff copy, the only one that lists staff-only documents
  await load();
  const r = find(id), today = dayFor(r), list = sessions(r).sort((a, b) => a.date.localeCompare(b.date));
  const qs = quarters(r.moveIn, today).map((q) => ({ ...q, ...contactCounts(r, q.start, q.end) }));
  const won = list.filter((s) => s.outcome === "Outcome achieved");
  const hush = user().role === "rsl" ? [] : staffFiles(r), forms = r.proofs.filter((p) => p.form && !p.staff); // a provider's own forms belong to no session, so they have their own list
  app.innerHTML = `<div class="rc-page rc-ev"><a class="back no-print" href="#/residents/${id}/sessions">${icon("back", 20)} ${esc(r.name)}: sessions</a>
  ${rcHead(`Evidence pack${staff ? ", STAFF COPY" : ""} · ${esc(nice(today))}`, esc(r.name), { lede: `${esc(r.room)} · key worker ${esc(workerLabel(r))} · moved in ${esc(nice(r.moveIn))}${r.archived ? ` · moved out ${esc(nice(r.archived.date))}` : ""} · fictional prototype data`, acts: `<div class="row no-print"><button class="btn ghost" id="csv">${icon("download", 20)} Download CSV</button><button class="btn" id="pdf">${icon("pdf", 20)} Download PDF</button></div>` })}
  ${hush.length ? `<label class="check no-print"><input type="checkbox" id="ev-staff"${staff ? " checked" : ""}><span>Make a staff copy, with ${hush.length} staff-only document${hush.length === 1 ? "" : "s"} listed. <b>Never give it to ${esc(first(r))}.</b></span></label>` : ""}
  ${staff ? `<div class="card warn"><h2>${STAFF_LABEL}: documents never shown to ${esc(first(r))}</h2>${hush.map((p) => `<div>• ${esc(p.name)} <span class="muted">(${esc(nice(p.uploadedAt ?? p.date))}${p.by ? `, ${esc(p.by)}` : ""})</span></div>`).join("")}</div>` : ""}
  <div class="card"><h2>Contact each quarter</h2><div class="scroll"><table class="tbl rc-qtbl"><tr><th>Quarter</th><th>Dates</th><th>Meetings</th><th>Calls</th><th>Missed</th></tr>${qs.map((q) => `<tr><td>Q${q.q}</td><td>${esc(nice(q.start))} to ${esc(nice(q.end))}</td><td>${q.meet}</td><td>${q.calls}</td><td>${q.missed}</td></tr>`).join("")}</table></div></div>
  ${forms.length ? `<div class="card"><h2>${esc(r.provider || "Provider")} forms on file (${forms.length})</h2>${forms.map((p) => `<div>• ${esc(p.name)} <span class="muted">(${p.sha256 ? `SHA-256 ${p.sha256.slice(0, 12)}…, ` : ""}${esc(at(p.uploadedAt))}, ${esc(p.by)})</span></div>`).join("")}</div>` : ""}
  <div class="rc-two"><div class="rc-side"><div class="card"><h2>Outcomes achieved (${won.length})</h2>${won.map((s) => `<div>• ${esc(nice(s.date))}: ${esc(s.outcomeText || s.title)} <span class="muted">(${s.proofs.length ? s.proofs.map((p) => esc(p.name)).join(", ") : esc(s.proof || "proof noted")})</span></div>`).join("") || `<div class="muted">None with proof yet.</div>`}</div></div>
  <div class="card rc-main"><h2>All sessions <span class="count">${list.length}</span></h2>${list.map((s) => `<div class="ev"><div class="row between"><b>${esc(nice(s.date))} · ${esc(s.title)}</b><span> </span>${outPill(s.outcome)}</div><div class="muted">${esc(s.type)} · ${esc(s.worker)}${s.risk ? ` · ${esc(s.risk)}` : ""}${s.late ? " · written late" : ""}</div><div>${esc(s.text)}</div>
    ${s.lateEntries.map((l) => `<div class="late"><b>LATE ENTRY ${esc(nice(l.date))}, ${esc(l.author)}:</b> ${esc(l.text)} <span class="muted">(${esc(l.reason)})</span></div>`).join("")}
    <div class="muted">Proof: ${s.proofs.length ? s.proofs.map((p) => `${esc(p.name)}${p.sha256 ? ` (SHA-256 ${p.sha256.slice(0, 12)}…, ${esc(at(p.uploadedAt))}, ${esc(p.by)})` : ""}`).join("; ") : esc(s.proof || "none")}</div></div>`).join("") || `<div class="muted">No sessions yet. They show here once signed.</div>`}</div></div></div>`;
  const logged = (format) => logExport(r, `evidence pack${staff ? ", STAFF COPY" : ""}, ${list.length} sessions`, format);
  app.querySelector("#pdf").onclick = () => { logged("pdf"); downloadPdf(`${r.name} - Evidence pack${staff ? " - STAFF COPY" : ""} - ${today}`, htmlToBlocks(app), "Prototype: fictional data"); };
  app.querySelector("#csv").onclick = () => { logged("csv"); downloadCsv(`${r.name} - Evidence pack${staff ? " - STAFF COPY" : ""} - ${today}`, htmlToBlocks(app)); };
  if (hush.length) app.querySelector("#ev-staff").onchange = (e) => evidence(id, e.target.checked).then(() => app.querySelector("#ev-staff").focus());
}

// ---------- Resident page: header with one main button, then a few tabs (profiletabs.js); details in the side panel ----------
// Who may use the assistant chat (access.js: POST /api/assistant). Not the RSL or the managing agent.
const canAssist = () => ["worker", "manager", "auditor", "admin"].includes(user().role);
const DASH_PROMPTS = (who) => ["Who hasn't been seen this week?", "Which risks of 5+ have no plan?", who ? `Summarise ${who.split(" ")[0]}'s caseload` : "Summarise my caseload", "Find notes about rent arrears"];
const level = (s) => (s >= 7 ? "hi" : s >= 5 ? "mid" : "lo");
const planGaps = (r) => (r.roadmap.gaps.length ? `<div class="card warn"><div class="label">To check with your manager</div>${r.roadmap.gaps.map((g) => `<div>${esc(g)}</div>`).join("")}<div class="muted">The weekly stops are suggestions to agree with ${esc(first(r))}. Check them against the original risk assessment.</div></div>` : "");
const PANELS = {
  overview: overviewPanel,
  progress: (r) => progressPanel(r, { today: isoToday(), canEdit: canAdd() && !r.archived && !r.agentView }),
  plan: planPanel,
  sessions: sessionsPanel,
  actions: () => `<div id="todo" class="stack"></div>`,
  assistant: (r) => `${canAssist() && !r.agentView ? `<div id="asst"></div>` : empty("The AI is for staff who can read the notes.")}<div id="ask-slot"></div>
    ${r.assistantEdits?.length ? `<details class="card"><summary><b>Changes made with the AI</b> <span class="count">${r.assistantEdits.length}</span></summary><div class="muted">Each one was suggested by the AI and applied by the person named.</div>
      ${[...r.assistantEdits].reverse().map((e) => `<div class="line"><div><b>${esc(e.what)}</b> <span class="muted">· applied by ${esc(e.by)} · ${esc(nice(e.at.slice(0, 10)))}</span></div><div class="muted">Before: ${esc(e.before || "(empty)")}</div><div>After: ${esc(e.after)}</div>${e.reason ? `<div class="muted">Reason: ${esc(e.reason)}</div>` : ""}</div>`).join("")}</details>` : ""}`,
  requests: (r) => requestsTab(r, user()),
  notes: (r) => (r.notes.length ? [...r.notes].reverse().map((n) => `<div class="card"><div class="row between"><div><b>${esc(nice(n.date))}</b> · ${esc(n.worker)}</div>
    <div class="row">${n.aiAssisted ? `<span class="pill soft">${say("AI-assisted")}, signed by the worker</span>` : ""}${n.noAi ? `<span class="pill AMBER">Written without the AI: a manager should read it</span>` : ""}${n.recordedOffline ? `<span class="pill soft">Recorded offline</span>` : ""}${n.created && writtenDay(n) !== n.date ? `<span class="pill AMBER">Written ${esc(nice(writtenDay(n)))}</span>` : ""}${rag(n.rag, n.score != null ? ` ${n.score}/20` : "")}</div></div>
    <div>${esc(n.text)}</div>${(n.lateEntries ?? []).map((l) => `<div class="late"><b>LATE ENTRY ${esc(nice(l.date))}, ${esc(l.author)}:</b> ${esc(l.text)} <span class="muted">(${esc(l.reason)})</span></div>`).join("")}</div>`).join("") : empty("No notes yet. Notes show here once a session is signed.")),
  wording: (r) => (r.agentView ? empty("Note wording is checked by staff who can read the notes.") : wordingCard(residentWording(r, everyone()), { title: `Note wording: ${first(r)}`, rid: r.id })),
  materials: (r) => materialsPanel(r, "materials"), "mat-drafts": (r) => materialsPanel(r, "mat-drafts"), "mat-done": (r) => materialsPanel(r, "mat-done"),
  files: (r) => `<div id="pf-list"></div><div id="fb"></div><details class="fold"${r.pendingForms ? " open" : ""}><summary>Signed forms (${esc(READ_TYPES.map((t) => codeOr(t, r)).join(", "))}): upload and history</summary>${formsPanel(r)}</details>`,
  audit: (r) => (r.audit ? `<div class="card banner ${r.audit.rag}"><div class="row between"><div class="label">Last audit · ${esc(nice(r.audit.today))}</div>${ring(r.audit.total, 20, r.audit.rag)}</div>
    ${r.audit.autoRed.length ? `<div class="alert">Automatic RED: ${r.audit.autoRed.map(esc).join(" ")}</div>` : ""}<div>${esc(r.audit.summary)}</div>
    <div class="muted">${plural(r.audit.actions.length, "action")} · ${plural((r.audit.findings ?? r.audit.flags).length, "finding")} · ${plural(r.audit.gaps.reduce((s, g) => s + g.weeks, 0), "week")} with no note</div>${btn(`#/audit/${r.id}`, "Open full audit")}</div>`
    : empty("This file has not been audited yet.", btn(`#/audit/${r.id}`, "Run audit"))),
};

// Right panel: photo and profile details. Docked on wide screens, a sheet on smaller ones.
// Flags, top risks, next step and key dates are on the Overview tab, so they are not repeated here.
const panelOpen = () => localStorage.getItem("panel") === "open"; // closed until asked for: the key facts sit under the name
function renderPanel(r) {
  const panel = document.getElementById("panel");
  panel.innerHTML = `<div class="row between"><h2>Profile details</h2><button class="icon-btn" id="panel-close" aria-label="Close profile panel" data-tip="Close">${icon("close", 20)}</button></div>
    <div id="pp-slot">${avatar(r, "xxl")}</div>
    <dl class="dl"><dt>Age</dt><dd>${r.age}</dd><dt>Room</dt><dd>${esc(r.room)}</dd><dt>Moved in</dt><dd>${esc(nice(r.moveIn))}${r.archived ? "" : ` (week ${r.weeksIn})`}</dd><dt>Key worker ${explain("key worker")}</dt><dd>${esc(workerLabel(r))}</dd>
      <dt>Referral</dt><dd>${esc(r.tenancy?.referral ?? "Not on file")}</dd><dt>Licence</dt><dd>${r.tenancy?.licenceSigned ? esc(nice(r.tenancy.licenceSigned)) : "<b>Not on file</b>"}</dd>
      <dt>Housing Benefit claim (HB) ${explain("HB")}</dt><dd>${r.hbClaim ? `${esc(r.hbClaim.name)}, from ${esc(nice(r.hbClaim.from))}` : "<b>Not on file</b>"}</dd><dt>Prefers</dt><dd>${esc(r.preferences)}</dd></dl>
    <div class="label">Background</div><div class="muted">${esc(r.summary)}</div>
    <a href="#/journey/${r.id}">${esc(first(r))}'s view: My journey</a>`;
  panel.hidden = false;
  if (canAdd()) photoPicker(panel.querySelector("#pp-slot"), avatar(r, "xxl"), { path: "/api/photo", body: { id: r.id }, consent: true, current: r.photo, done: () => dispatchEvent(new HashChangeEvent("hashchange")) });
  document.body.classList.toggle("panel-open", panelOpen() && matchMedia("(min-width: 1280px)").matches);
  panel.querySelector("#panel-close").onclick = () => { localStorage.setItem("panel", "closed"); document.body.classList.remove("panel-open", "sheet-open"); };
}

// ---------- Overview tab: what to do next, flags, top risks, dates. Short on purpose; each part links to the full section. ----------
// Several overdue quarterly reviews read as one line here; each one is listed with its date on Plan & risks.
function attention(r) {
  if (r.archived) return [];
  const list = flags(r), reviews = list.filter((x) => /^Quarter \d review/.test(x)), rest = list.filter((x) => !reviews.includes(x));
  const qs = reviewQuarters(r, isoToday()).filter((x) => x.status === "due" || x.status === "overdue");
  const stale = alerts(r, isoToday()).filter((x) => x.kind === "Risk not worked on").map((x) => x.text);
  return [...rest, ...stale, ...(reviews.length === 1 ? reviews : reviews.length ? [`${reviews.length} quarterly reviews to do (${qs.map((q) => `Q${q.q}`).join(", ")}). The oldest was due ${nice(qs[0].due)}. Open them under Plan & risks.`] : [])];
}
// One row per risk, as in the design: the name, its score and plan, a level word (never colour alone), and Write a plan when one is needed.
const RISK_WORD = { hi: ["RED", "High"], mid: ["AMBER", "Medium"], lo: ["GREEN", "Low"] };
const riskRows = (list, r) => list.map((k) => { const [tone, word] = RISK_WORD[level(k.score)], none = !k.plan && k.score >= 5;
  return `<div class="rpo-risk pp-risk"><div><b>${esc(k.name)}</b>${k.status === "reduced" ? ` <span class="pill soft">Reduced</span>` : ""}<div class="muted">${k.score}/10${k.original ? ` (form: ${esc(k.original)})` : ""} · ${k.plan ? `Plan agreed ${esc(nice(k.plan))}` : none ? `<b class="bad">No risk management plan</b>` : "No plan"}</div>${k.triggers ? `<div class="muted">Triggers: ${esc(k.triggers)}</div>` : ""}${k.helps ? `<div class="muted">What helps: ${esc(k.helps)}</div>` : ""}</div>
  <span class="pill ${tone}">${word}${none ? " · no plan yet" : k.plan ? (planOverdue(k, isoToday()) ? " · plan over a year old" : " · plan in place") : ""}</span>${none && canAdd() && !r.archived ? `<a class="btn sm" href="#/residents/${esc(r.id)}/actions">Write a plan</a>` : "<span></span>"}</div>`; }).join("");
// Things they now do alone: word for word from signed notes, each with its date and a link to its note. Never made up.
const aloneCard = (r) => { const f = first(r), steps = stepEvents(r).filter((e) => e.how === "alone" && !e.tap).map((e) => ({ text: e.text, date: e.date, noteId: e.noteId })); // the same signed steps Progress counts
  const list = [...doneAlone(r), ...steps].filter((x, i, a) => a.findIndex((y) => y.noteId === x.noteId && y.text === x.text) === i).sort((a, b) => b.date.localeCompare(a.date));
  return `<div class="card rpo-alone"><h2>Things ${esc(f)} now does alone</h2>${list.length ? `<ul class="rpo-list">${list.slice(0, 5).map((x) => `<li>${esc(x.text)} <a class="muted" href="#/visit/${esc(r.id)}/${esc(x.noteId)}">${esc(nice(x.date))}</a></li>`).join("")}</ul>${list.length > 5 ? `<a href="#/residents/${esc(r.id)}/sessions">See all notes</a>` : ""}` : `<div class="muted">Nothing yet. It fills in from signed notes: next steps ${esc(f)} did on their own, and What ${esc(f)} did themselves.</div>`}</div>`; };
function overviewPanel(r) {
  const id = r.id, line = nextLine(r, { canAdd: canAdd(), today: isoToday() }), steps = openItems(r), lastStep = r.notes.at(-1) && nextStep(r.notes.at(-1));
  const flagList = attention(r), top = [...r.risks].sort((a, b) => b.score - a.score);
  const review = reviewQuarters(r, isoToday()).find((q) => q.due >= isoToday())?.due, next = !r.archived && nextFor(r);
  return `${reqBanner(r)}${r.archived ? "" : draftCard(r)}${riskSuggestHtml(r, canAdd())}<div id="rms-slot"></div>${r.agentView ? "" : `<div id="tc-slot"></div>`}
  <div class="card rpo-next"><h2>What to do next</h2>${nextPill(r) && `<div>${nextPill(r)}</div>`}${line ? `<p class="rpo-line">${esc(line)}</p>` : ""}
    <div class="label">Next steps agreed</div>${steps.length ? `<ul class="rpo-list">${steps.slice(0, 3).map((x) => `<li>${esc(x.text)}${x.due ? ` <span class="${x.due < isoToday() ? "warn-text" : "muted"}">(${esc(nice(x.due))})</span>` : ""}</li>`).join("")}</ul>${steps.length > 3 ? `<a href="#/residents/${id}/actions">See all ${steps.length} in To do</a>` : ""}` : `<div>${esc(lastStep || "None agreed yet.")}</div>`}</div>
  <div class="card pp-risks"><div class="row between"><div><h2>Risks</h2><div class="muted">From the ${esc(codeOr("risk", r))}, highest first. Every level has a word.</div></div><a class="btn ghost sm" href="#/residents/${id}/plan">All ${r.risks.length} risks</a></div>${riskRows(top.slice(0, 3), r) || `<div class="muted">No risks on file yet. Add the signed risk assessment in Files.</div>`}</div>
  ${flagList.length ? `<div class="card warn rpo-flags"><h2>Things to look at <span class="count">${flagList.length}</span></h2><ul class="rpo-list">${flagList.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
  ${r.roadmap ? `<a class="rp-strip" href="#/residents/${id}/plan">${icon("map", 20)}<span>${esc(planLine(r))}</span><span class="rp-strip-act">Show map ${icon("chevron", 18)}</span></a>` : ""}
  ${aloneCard(r)}
  ${r.agentView ? "" : pageTreeHtml(r, isoToday())}
  ${fold("profile-dates", "Key dates", `<dl class="dl">${next ? `<dt>Next session</dt><dd>${esc(dayWords(next))}</dd>` : ""}
      ${r.archived ? `<dt>Moved out</dt><dd>${esc(nice(r.archived.date))}</dd>` : `<dt>Next review</dt><dd>${review ? esc(nice(review)) : "–"}</dd>`}<dt>Council deadline (BCC) ${explain("BCC deadline")}</dt><dd>${r.deadline ? esc(nice(r.deadline)) : "Not set"}</dd>
      <dt>Moved in</dt><dd>${esc(nice(r.moveIn))}${r.archived ? "" : ` (week ${r.weeksIn})`}</dd></dl>`, { hint: next ? `Next session ${dayWords(next)}` : "" })}${r.agentView || r.archived ? "" : `<div id="ta-slot"></div>`}`;
}
// ---------- Plan & risks tab: risks not worked on, quarterly reviews, every risk with its plan, then the journey map and plan details ----------
function planPanel(r) {
  const id = r.id, gone = !!r.archived, live = !gone && canAdd();
  return `${gone ? "" : staleCard(r)}${riskSuggestHtml(r, live)}${reviewsCard(r)}${r.agentView ? "" : agreeHtml(r, "plan", "Support plan", live)}
  <div class="card"><div class="row between wrap"><h2>Risks (${esc(codeOr("risk", r))})</h2>${r.risks.length || live ? `<div class="row">${live ? `<button type="button" class="btn sm" id="rk-open">Update risks</button>` : ""}${r.risks.length ? `<button type="button" class="btn ghost sm" data-risk-exp="pdf">${icon("download", 18)} PDF</button><button type="button" class="btn ghost sm" data-risk-exp="sheet">Spreadsheet</button>` : ""}</div>` : ""}</div><div class="muted">Each risk scored 1 to 10. A risk of 5 or more needs its own plan.</div>${riskRows([...r.risks].sort((a, b) => b.score - a.score), r) || `<div class="muted">No risks on file yet. Add the signed risk assessment in Files.</div>`}${riskHistoryHtml(r)}</div><div id="rk-slot"></div>
  ${r.roadmap ? mapHtml(r, `<details class="card progress-more" open><summary>Plan and progress details</summary>${planGaps(r)}${journeyScale(r)}${progress(r)}
      ${live ? `<div class="row between"><div class="muted">At a review, or when this plan no longer fits, start the next one. This plan is kept as a completed chapter.</div>${btn(`#/roadmap/${id}?new=1`, "Start a new plan", true)}</div>` : ""}</details>`)
    : `<section class="map-top" aria-label="Journey map">${gone ? empty(`No weekly plan was running when ${first(r)} moved out.`) : empty(`${plans(r).length ? `Plan ${plans(r).length} is complete. ` : ""}No weekly plan yet.${live ? " Build one to see the journey map." : ""}`, live ? btn(`#/roadmap/${id}`, plans(r).length ? `Build plan ${plans(r).length + 1}` : "Build weekly plan") : "")}</section>`}`;
}

// Risks scored 5+ with no session for 2+ weeks, shown over the journey map.
// Quarterly reviews so far, one chip each (word and colour): open one to read it, or to do it once it is due.
const REVIEW_TONE = { "signed off": ["GREEN", "signed off"], "waiting for sign-off": ["AMBER", "waiting for sign-off"], overdue: ["RED", "overdue"], due: ["violet", "due"], "not yet": ["soft", "not due yet"] };
const reviewsCard = (r) => `<div class="card"><div class="row between wrap"><h2>Quarterly reviews</h2><span class="muted">Every 3 months from move-in (${esc(formLabel("review", r.formSet))})</span></div>
  <div class="chips">${reviewQuarters(r, dayFor(r)).map((q) => `<a class="pill ${REVIEW_TONE[q.status][0]}" href="#/review/${esc(r.id)}/${q.q}">Q${q.q} · ${REVIEW_TONE[q.status][1]} · ${esc(nice(q.due))}</a>`).join("")}</div></div>`;
const staleCard = (r) => { const a = alerts(r, isoToday()).filter((x) => x.kind === "Risk not worked on"); return a.length ? `<div class="card warn"><div class="label">Not worked on for 2+ weeks</div>${a.map((x) => `<div>• ${esc(x.text)}</div>`).join("")}</div>` : ""; };
function archiveCard(r) {
  const a = r.archived, log = r.archiveLog ?? [];
  const history = log.length ? `<details class="arch-log"><summary>Archive history (${log.length})</summary>${log.map((x) => `<div>${esc(at(x.at))} · <b>${x.action === "archived" ? "Archived" : "Unarchived"}</b> by ${esc(x.by)} (${esc(x.role)})${x.action === "archived" ? `: ${esc(REASONS[x.reason])}, moved out ${esc(nice(x.date))}${x.note ? `. ${esc(x.note)}` : ""}` : `: ${esc(x.reason)}`}</div>`).join("")}</details>` : "";
  if (!a) return history ? `<div class="card">${history}</div>` : "";
  return `<div class="card arch-banner" role="note"><div class="row between"><div><b>Archived: moved out ${esc(nice(a.date))}</b><div class="muted">${esc(REASONS[a.reason])}${a.note ? `: ${esc(a.note)}` : ""} · archived by ${esc(a.by)}</div></div>${isManager() ? `<button class="btn ghost" id="unarch-open">Unarchive</button>` : ""}</div>
    <div class="muted">Their room is free. This file is read-only: notes, proofs, audits and plans are kept as they were. The audit and evidence pack still work, ending on the move-out date.</div>${history}<div id="arch-form"></div></div>`;
}
function archiveWire(r) {
  const box = () => app.querySelector("#arch-form"), u = user(), today = isoToday();
  const show = (html, send) => {
    box().innerHTML = html;
    const form = box().querySelector("form"), v = (s) => form.querySelector(s).value;
    form.querySelector("input, select").focus();
    form.querySelector(".cancel").onclick = () => (box().innerHTML = "");
    form.onsubmit = async (e) => {
      e.preventDefault();
      form.querySelector(".alert")?.remove();
      try { await send(v); toast("Saved"); route(); } catch (err) { form.insertAdjacentHTML("afterbegin", `<div class="alert" role="alert">${esc(err.message)}</div>`); }
    };
  };
  const by = `<div><label for="a-by">Your name</label><input id="a-by" required maxlength="80" value="${esc(u.name)}"></div>`;
  const open = app.querySelector("#arch-open"), un = app.querySelector("#unarch-open");
  if (open) open.onclick = () => show(`<form class="card stack arch-form"><h2>Archive ${esc(r.name)}</h2><div class="muted">Use this when they move out. Their room becomes free. Nothing in their file is deleted or changed, and it stays viewable.</div>
      ${specsFor(r).filter((x) => x.when === "out").map((x) => `<div><a href="#/form/${esc(r.id)}/${x.code}">Fill in the ${esc(x.title.toLowerCase())} (${x.code}) first</a> <span class="muted">You can't add it once they are archived.</span></div>`).join("")}
      <div class="grid"><div><label for="a-date">Move-out date</label><input type="date" id="a-date" required min="${esc(r.moveIn)}" max="${today}" value="${today}"></div>
      <div><label for="a-why">Reason</label><select id="a-why">${Object.entries(REASONS).map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</select></div></div>
      <div class="grid"><div><label for="a-note">Note</label><div class="muted">One line. Needed if the reason is Other.</div><input id="a-note" maxlength="200"></div>${by}</div>
      <div class="actions"><button class="btn">Archive and free the room</button><button type="button" class="btn ghost cancel">Cancel</button></div></form>`,
    (v) => api("/api/archive", { id: r.id, date: v("#a-date"), reason: v("#a-why"), note: v("#a-note"), by: v("#a-by"), role: u.role }));
  if (un) un.onclick = () => show(`<form class="stack arch-form"><h2>Unarchive ${esc(r.name)}</h2><div class="muted">They go back into ${esc(r.room)}, if it is still free.</div>
      <div class="grid"><div><label for="a-why">Reason</label><input id="a-why" required maxlength="200"></div>${by}</div>
      <div class="actions"><button class="btn">Unarchive</button><button type="button" class="btn ghost cancel">Cancel</button></div></form>`,
    (v) => api("/api/unarchive", { id: r.id, reason: v("#a-why"), by: v("#a-by"), role: u.role }));
}

async function person(id, tab) {
  await load();
  const r = find(id);
  if (!r) return (location.hash = "#/residents");
  const role = user().role, groups = groupsFor(role), place = placeFor(tab, role);
  if (tab && tab !== place.section) history.replaceState(null, "", `#/residents/${id}/${place.section}`); // e.g. …/more shows …/wording
  tab = place.section;
  const gone = !!r.archived, live = !gone && canAdd();
  app.classList.toggle("is-archived", gone);
  const qs = quarterScores(r, isoToday());
  const meta = `${interpreterLine(r) ? `<span class="pill AMBER">${esc(interpreterLine(r))}</span>` : ""}${r.audit ? rag(r.audit.rag, ` audit ${r.audit.total}/20`) : `<span class="pill soft">Not audited</span>`}${qs.n ? `<span class="pill soft" title="Average score of the signed sessions since this quarter began">Q${qs.q} sessions: ${qs.avg}/20 average · ${qs.n} session${qs.n === 1 ? "" : "s"}${qs.red ? ` · ${qs.red} RED` : ""}</span>` : `<span class="pill soft">Q${qs.q}: no scored sessions yet</span>`}${gone ? `<span class="pill soft">Archived</span>` : ""}<div class="stay-line">${esc(gone ? `Stayed ${stayLength(r.moveIn, r.archived.date).replace(" in", "")} · moved out ${nice(r.archived.date)}` : stayLine(r, isoToday()))}</div>`;
  const main = mainAction(r, { canAdd: canAdd(), draftHref: draftHref(r) });
  // Everything that used to sit next to Start session, in the ⋯ menu. Nothing removed.
  const items = [
    ...(live && r.roadmap && main?.label !== "Get ready" && !r.session ? [{ href: `#/prep/${id}`, label: "Get ready", icon: "todo" }] : []),
    ...(live && canOpenPage(role, "book") ? [{ href: `#/book/${id}`, label: "Book the next visit", icon: "today" }] : []),
    ...(live ? [{ href: `#/record/${id}`, label: "Record contact", icon: "phone" }, { href: `#/attempt/${id}`, label: "Record missed visit", icon: "close" }, { href: `#/residents/${id}/files#upload`, label: "Upload proof", icon: "upload" }] : []),
    { href: `#/evidence/${id}`, label: "Evidence pack", icon: "pdf" },
    { id: "wf-open", label: "Download whole file", icon: "download" },
    ...(user().role === "rsl" ? [] : [{ id: "council-open", label: "Pack for the council", icon: "download" }]),
    { id: "rp-profile", label: "Profile details", icon: "panel" },
    { href: `#/journey/${id}`, label: `${first(r)}'s view: My journey`, icon: "person" },
    ...(!gone && isManager() ? [{ id: "arch-open", label: "Archive (moved out)", icon: "folder" }] : []),
    ...groups.slice(4).map((g) => ({ href: groupHref(id, g), label: g.label, icon: "chevron", cls: "pp-ph" })), // phone: the switch shows 4 tabs; the rest are here too
  ];
  const counts = { overview: todoCount(r), actions: todoCount(r), sessions: r.notes.length, notes: r.notes.length, files: r.proofs.length, requests: (r.requests ?? []).filter((q) => q.open).length, ...(r.agentView ? {} : materialCounts(r)) };
  const count = (k) => (counts[k] ? ` <span class="count">${counts[k]}</span>` : "");
  const group = groups.find((g) => g.key === place.group);
  const moreCount = (g) => (g.key === "more" && counts.requests ? count("requests") : "");
  const since = sinceContact(r, isoToday()), late = !gone && contactLate(r, since), next = !gone && nextFor(r), bk = !gone && bookedVisit(r), isBooked = bk?.date === next, book = live && canOpenPage(role, "book"), steps = gone ? [] : openItems(r), kw = workerLabel(r);
  const nextTxt = next ? `${dayWords(next)}${isBooked ? `, ${bk.time}` : ""}` : "None booked", seenTxt = since == null ? "No contact recorded yet" : since === 0 ? "Last seen today" : `Last seen ${plural(since, "day")} ago`;
  const focus = nextLine(r, { canAdd: canAdd(), today: isoToday() }), inRow = gone ? 0 : missedInRow(r.notes);
  const missTxt = inRow >= 2 ? `Missed ${inRow} visits in a row` : "";
  const support = r.risks.filter((k) => k.score >= 5).map((k) => k.name).join(", "), dmy = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  // Key facts under the name; a phone shows the short set (the rest is in Profile details).
  const props = [["Room", String(r.room ?? "").replace(/^Room /, "")], ...(gone ? [] : [["Week", r.weeksIn, "pp-ph"]]), ["Key worker", kw], ["Moved in", dmy(r.moveIn), "pp-lp"], ["Age", r.age, "pp-lp"], ...(support ? [["Support", support, "pp-lp"]] : [])]
    .map(([k, v, c]) => `<span${c ? ` class="${c}"` : ""}>${k} <b>${esc(v)}</b></span>`).join("");
  // Right-hand column on laptops: the next visit with its main button, the key worker, and steps agreed but not done yet.
  const rail = `<aside class="pp-rail" aria-label="Next visit and key worker">${gone ? "" : `<section class="card pp-visit" aria-labelledby="pp-visit-h"><h2 class="pp-label" id="pp-visit-h">Next visit</h2><p class="pp-when">${esc(nextTxt)}</p><p class="pp-seen">${isBooked ? `Booked by ${esc(bk.by)}` : `${bk ? `The visit booked for ${esc(dayWords(bk.date))} has not been done. ` : ""}Not booked: this is their usual day`}${book ? ` · <a href="#/book/${id}">${isBooked ? "Change it" : "Book a day and time"}</a>` : ""}</p>${nextPill(r) && `<div>${nextPill(r)}</div>`}
      <p class="pp-seen">${late ? `<b class="bad">Overdue</b> · ` : ""}${esc(seenTxt)}${missTxt ? ` · <b class="bad">${missTxt}</b>` : ""}</p>${focus ? `<div class="pp-focus"><span class="pp-label">What to do next</span><div>${esc(focus)}</div></div>` : ""}${main ? `<a class="btn pp-go" href="${esc(main.href)}">${icon(main.icon, 20)} ${esc(main.label)}</a>` : ""}</section>`}
    <section class="card pp-kwc" aria-labelledby="pp-kw-h"><h2 class="pp-label" id="pp-kw-h">Key worker</h2><div class="pp-kwrow"><span class="avatar${tint(kw)}" aria-hidden="true">${esc(initials(kw).slice(0, 2))}</span><div><b>${esc(kw)}</b><div class="muted">${plural(sessions(r).filter((s) => s.type !== "Missed").length, "contact")} recorded</div></div></div></section>
    ${steps.length ? `<section class="card pp-agreed" aria-labelledby="pp-ag-h"><h2 class="pp-label" id="pp-ag-h">Agreed and not done yet</h2><ul>${steps.slice(0, 4).map((x) => `<li><b>${esc(x.text)}</b>${x.due ? `<span class="muted">by ${esc(nice(x.due))}${x.due < isoToday() ? ` · <b class="warn-text">Late</b>` : ""}</span>` : ""}</li>`).join("")}</ul>${steps.length > 4 ? `<a href="#/residents/${id}/actions">See all ${steps.length} in To do</a>` : ""}</section>` : ""}</aside>`;
  // Phone: the next visit sits in a bar above the tab bar on every tab, with the main button one tap away.
  const nowbar = !gone && main ? `<div class="pp-now"><div class="pp-now-t"><b>Next visit · ${esc(next ? new Date(next).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }) : nextTxt)}${isBooked ? `, ${esc(bk.time)}` : ""}</b><span>${late ? "Overdue · " : ""}${esc(seenTxt)}${missTxt ? ` · ${missTxt}` : ""}</span></div><a class="btn pp-now-go" href="${esc(main.href)}">${esc(main.label)}</a></div>` : "";
  app.innerHTML = `${headHtml(r, meta, main, items, { kicker: gone ? "Resident · moved out" : `Resident · week ${r.weeksIn} of support`, props })}
  ${archiveCard(r)}${gone ? "" : `<div id="arch-form"></div>`}
  <div class="pp-body"><nav class="tabs rp-tabs pp-toc" aria-label="${esc(first(r))}'s file">${groups.map((g) => `<a href="${groupHref(id, g)}" data-g="${g.key}"${g.key === place.group ? ' aria-current="page"' : ""}>${g.key === "plan" ? `<span class="pp-lp">${esc(g.label)}</span><span class="pp-ph">Plan</span>` : esc(g.label)}${g.key === "overview" || g.key === "sessions" || g.key === "files" ? count(g.key) : moreCount(g)}</a>`).join("")}</nav>
  <div class="pp-col">${group.sections.length > 1 ? `<nav class="subtabs" aria-label="${esc(group.label)} sections">${group.sections.map((k) => `<a href="#/residents/${id}/${k}"${k === tab ? ' aria-current="page"' : ""}>${esc(SECTION_LABEL[k])}${k === "overview" ? "" : count(k)}</a>`).join("")}</nav>` : ""}
  <div id="tab-body" class="stack" data-g="${group.key}">${PANELS[tab](r)}</div></div>${rail}</div>${nowbar}`;
  // Phone: the tabs are a strip you can swipe. It fades on the right while there is more to see.
  const strip = app.querySelector(".rp-tabs"), edge = () => strip.classList.toggle("at-end", strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 4);
  strip.addEventListener("scroll", edge, { passive: true });
  new ResizeObserver(edge).observe(strip);
  strip.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  edge();
  renderPanel(r);
  if (tab === "assistant") askResident(app.querySelector("#ask-slot"), r);
  if (tab === "overview" && !gone && app.querySelector("#rms-slot")) api("/api/settings").catch(() => ({})).then((st) => rmsStepsCard(app.querySelector("#rms-slot"), r, { api, toast, canEdit: canAdd(), dpia: !!st.dpiaSignedOff, onSaved: () => person(id, "overview") }));
  if (tab === "overview" && !r.agentView) { // needs signal; without it the rest of the page still works
    const staff = ["worker", "manager", "admin"].includes(user().role);
    sharedCards(app.querySelector("#tc-slot"), r, { api, toast, canReply: staff && !gone }).catch(() => {});
    if (!gone) tenantSignIn(app.querySelector("#ta-slot"), r, { api, toast, canManage: staff && user().role !== "worker" }).catch(() => {});
  }
  archiveWire(r);
  wireHead(app);
  app.querySelectorAll("#council-open").forEach((b) => (b.onclick = () => councilDialog(r)));
  app.querySelectorAll("#wf-open, [data-whole]").forEach((b) => (b.onclick = () => wholeFileDialog(r)));
  if (tab === "actions") todoView(app.querySelector("#todo"), r, () => person(id, "actions"));
  if (tab === "files") {
    fileBrowser(app.querySelector("#fb"), { residents: everyone(), load: async () => (await load(), everyone()), resident: id, folder: new URLSearchParams(location.hash.split("?")[1]).get("folder") }); // ?folder= from a link shared in chat
    formsWire(r);
    provFormsList(app.querySelector("#pf-list"), r, api, toast).catch(fail);
    if (location.hash.endsWith("#upload")) { const f = app.querySelector("#proof-form"); f.closest("details")?.setAttribute("open", ""); f.scrollIntoView(); } // Upload proof: open its fold too
  }
  if (tab === "sessions") sessionsWire(r);
  if (group.key === "materials") materialsWire(app.querySelector("#tab-body"), r, { api, toast, redraw: (k) => (location.hash === `#/residents/${id}/${k}` ? person(id, k) : (location.hash = `#/residents/${id}/${k}`)) });
  if (!r.agentView) sheetsIn(app.querySelector("#tab-body"), r);
  if (tab === "progress") wireProgress(app, r, { api, toast, fail, redraw: () => person(id, "progress") });
  if (tab === "assistant" && app.querySelector("#asst")) assistantChat(app.querySelector("#asst"), { resident: r, prompts: ["How did the last session go?", ...(gone ? [] : ["The last session went badly. Help me with the next one"]), "What's overdue?", gone ? "What changed since move-in?" : "Prepare today's session", "What changed since move-in?", "Check the risk assessment: anything missing, out of date or not followed up?"].filter((x, i, a) => a.indexOf(x) === i) });
  if (tab === "wording" && !r.agentView) wireWording(app, residentWording(r, everyone()), { worker: workerLabel(r) });
  if (tab === "requests") wireRequestsTab(app, r, { api, toast, fail, redraw: () => person(id, "requests") });
  if (tab === "plan" && r.roadmap) wireMap(app, r);
  if (tab === "plan" || tab === "overview") riskEditWire(app, r, { api, toast, redraw: () => person(id, tab), goPlan: () => (location.hash === `#/residents/${id}/plan` ? person(id, "plan") : (location.hash = `#/residents/${id}/plan`)) });
  if (tab === "plan") app.querySelectorAll("[data-risk-exp]").forEach((b) => (b.onclick = () => exportRisks(r, b.dataset.riskExp)));
  if (tab === "plan") app.querySelector("[data-agree-open]")?.addEventListener("click", () => openAgree({ r, what: "plan", label: "Support plan", api, onDone: () => { toast("Saved to the plan"); person(id, "plan"); } }));
  playRings();
}

// ---------- Roadmap ----------
async function roadmap(id, query = "") {
  await load();
  const r = find(id), n = plans(r).filter((p) => !p.current).length + 1;
  if (!r.roadmap || new URLSearchParams(query).has("new")) {
    let weeks = 12;
    app.innerHTML = `<div class="rc-page rc-form">${back(r)}${rcHead(`${esc(r.name)} · weekly plan`, `Build plan ${r.roadmap ? n + 1 : n}`, { lede: "Uses the needs assessment, risk assessment and support plan on file. Highest risks come first." })}
      ${r.roadmap ? `<div class="card warn"><div>Plan ${n} ends today and is kept on the journey map as a completed chapter, with its weeks, outcomes and proof.</div></div>` : ""}
      <div class="card"><h2 id="rc-len">How long should the plan run?</h2>
      <div class="seg" role="group" aria-labelledby="rc-len">${[4, 8, 12].map((n) => `<button data-n="${n}" aria-pressed="${n === 12}">${n} weeks</button>`).join("")}</div>
      <div class="row"><button class="btn" id="go">Build roadmap</button></div></div></div>`;
    app.querySelectorAll(".seg button").forEach((b) => (b.onclick = () => { weeks = +b.dataset.n; app.querySelectorAll(".seg button").forEach((x) => x.setAttribute("aria-pressed", x === b)); }));
    app.querySelector("#go").onclick = async () => {
      busy("Building roadmap", "Reading risk scores, putting the highest first, writing an outcome for each week", ["Reading the risk scores…", "Putting the highest risks first…", "Writing an outcome for each week…", "Checking each week has proof to collect…"]);
      try { await api("/api/plan", { id, weeks }); location.hash = `#/residents/${id}`; } catch (e) { roadmap(id).then(() => fail(e)); }
    };
    return;
  }
  location.replace(`#/residents/${id}`);
}

// ---------- Work on something else this week: change one week's focus, keep the rest of the plan ----------
const thisWeek = (r) => r.roadmap && planWeek(r.roadmap.start ?? r.moveIn, isoToday());
async function swapPage(id, n) {
  await load();
  const r = find(id), week = r?.roadmap?.weeks.find((w) => w.week === n);
  if (!week) return location.replace(`#/residents/${id}`);
  const word = (x) => String(x).split(" ")[0].toLowerCase(), mine = word(week.risk || week.title), now = n === thisWeek(r);
  const options = [...[...r.risks].sort((a, b) => b.score - a.score).filter((k) => word(k.name) !== mine).map((k) => ({ title: k.name, risk: k.name, label: `${k.name} (risk ${k.score})` })),
    ...(r.goals ?? []).filter((g) => word(g.risk || g.text) !== mine).map((g) => ({ title: g.text, risk: g.risk, label: `Goal: ${g.text}` }))];
  const times = timesSwapped(r.roadmap.swaps, week.risk || week.title) + 1;
  app.innerHTML = `<div class="rc-page rc-form">${back(r)}${rcHead(`${esc(r.name)} · weekly plan · week ${n}`, `Work on something else ${now ? "this week" : `in week ${n}`}`)}
  <form id="sw-form" class="stack" novalidate>
    <div class="card"><div class="label">Planned for week ${n}</div><div><b>${esc(week.title)}</b></div><div class="muted">${esc(week.outcome)}</div>
      <div class="muted">Nothing is lost: ${esc(week.title)} moves to a later week. The rest of the plan stays the same.</div></div>
    ${times >= REVIEW_AFTER ? `<div class="card warn" role="note"><div>This would be time ${times} that ${esc(week.title)} has been put off. It may be time to look at the plan with ${esc(first(r))}: talk it through together, or build a new one.</div><div class="row">${btn(`#/roadmap/${id}?new=1`, "Build a new plan", true)}</div></div>` : ""}
    <fieldset class="card"><legend class="label">What to work on instead</legend>
      ${options.map((o, i) => `<label class="check"><input type="radio" name="sw-pick" value="${i}"${i ? "" : " checked"}><span>${esc(o.label)}</span></label>`).join("")}
      <label class="check"><input type="radio" name="sw-pick" value="own"${options.length ? "" : " checked"}><span>${esc(first(r))}'s own choice</span></label>
      <label for="sw-own" class="sr">${esc(first(r))}'s own choice, in their words</label><input id="sw-own" maxlength="120" placeholder="In their words, e.g. Join the Tuesday football"></fieldset>
    <div class="card"><label for="sw-why" class="label">Why? (one line)</label>
      <div class="chips tap" role="group" aria-label="Quick reasons">${SWAP_REASONS.map((x) => `<button type="button" class="btn ghost sm" data-why="${esc(x)}">${esc(x)}</button>`).join("")}</div>
      <input id="sw-why" maxlength="200" placeholder="Or write your own reason"></div>
    <fieldset class="card"><legend class="label">Quick check-ins this week (up to ${MAX_CHECK_INS}, one question each) ${explain("check-ins")}</legend>
      ${[{ v: week.risk || week.title, l: week.title }, ...r.risks.filter((k) => k.score >= HIGH && word(k.name) !== mine).map((k) => ({ v: k.name, l: `${k.name} (risk ${k.score})` }))].map((c) => `<label class="check"><input type="checkbox" name="sw-ci" value="${esc(c.v)}"><span>${esc(c.l)}</span></label>`).join("")}</fieldset>
    <div id="sw-warn" role="status" aria-live="polite"></div>
    <div class="row"><button class="btn">Save change</button><a class="btn ghost" href="#/residents/${id}/plan">Cancel</a></div>
  </form></div>`;
  const $ = (q) => app.querySelector(q), pick = () => {
    const v = app.querySelector("input[name=sw-pick]:checked")?.value;
    return v === "own" || v == null ? { title: $("#sw-own").value.trim(), risk: "" } : options[+v];
  };
  // Shows the guard rail as the worker picks: the server checks the same rule again.
  const cis = () => [...app.querySelectorAll("input[name=sw-ci]:checked")].map((x) => x.value);
  const check = () => {
    const p = pick(), k = r.risks.find((x) => x.name === p.risk), problems = p.title ? swapProblems(r.risks, r.roadmap.weeks, swapWeeks(r.roadmap.weeks, n, { title: p.title, risk: k ? k.name : "" }).weeks, n, cis()) : [];
    const many = cis().length > MAX_CHECK_INS ? [`Keep up to ${MAX_CHECK_INS} check-ins. Pick something else for the main focus instead.`] : [];
    const all = [...problems.map((x) => x.text), ...many];
    $("#sw-warn").innerHTML = all.length ? `<div class="card warn">${all.map((x) => `<div>${esc(x)}</div>`).join("")}</div>` : "";
    return all;
  };
  $("#sw-own").addEventListener("input", () => { if ($("#sw-own").value) app.querySelector("input[name=sw-pick][value=own]").checked = true; check(); });
  app.querySelectorAll("input[name=sw-pick], input[name=sw-ci]").forEach((x) => x.addEventListener("change", check));
  app.querySelectorAll("[data-why]").forEach((b) => (b.onclick = () => { $("#sw-why").value = b.dataset.why; $("#sw-why").focus(); }));
  check();
  $("#sw-form").onsubmit = async (e) => {
    e.preventDefault();
    const p = pick(), reason = $("#sw-why").value.trim();
    if (!p.title) return alertInline(`Pick what to work on instead, or type ${first(r)}'s own choice.`);
    if (!reason) return alertInline("Say why, in one line. You can tap a quick reason.");
    if (check().length) return $("#sw-warn").scrollIntoView({ block: "center" });
    try {
      const out = await api("/api/swap", { id, week: n, title: p.title, risk: p.risk, reason, checkIns: cis() });
      toast(`Week ${n} changed. ${week.title} is now week ${out.movedTo}.${out.review ? " It has been put off a few times: think about reviewing the plan together." : ""}`);
      location.hash = now ? `#/prep/${id}` : `#/residents/${id}/plan`;
    } catch (err) { alertInline(err.message); }
  };
}

// ---------- My journey: the resident's own view. Plain words, large text, no scores or staff notes ----------
async function myJourney(id) {
  await load();
  const r = find(id);
  if (!r) return (location.hash = "#/");
  app.innerHTML = `<div class="rc-page rc-journey">${back(r)}<div class="my-journey"><header class="rc-head rc-mehead"><span class="rc-me-pic">${avatar(r, "xl")}</span><div class="rc-hl"><p class="rc-k">My journey</p><h1>${esc(first(r))}'s journey</h1>
    <p class="rc-lede">Every step you take is on this map. Tap a step to see what it is about.</p></div></header>
    ${r.roadmap ? `<div id="journey"></div>` : `<div class="card"><p>Your plan is being put together with your support worker.</p></div>`}
    ${(r.goals ?? []).length ? `<section class="card rc-goals"><h2>Your goals</h2><ul>${r.goals.map((g) => `<li>${esc(g.text)}</li>`).join("")}</ul></section>` : ""}</div></div>`;
  if (r.roadmap) renderJourney(app.querySelector("#journey"), r, { resident: true, photo: photoUrl(r) });
}

// The cards they shared (My Week). Kept in memory, so the page still opens with no signal. Then every open step: the notes' own, and what we promised on a card.
const shared = new Map();
const loadShared = async (r) => { if (!r.agentView && !offline) await Promise.race([api(`/api/cards?id=${encodeURIComponent(r.id)}`).then((x) => shared.set(r.id, x.cards ?? [])).catch(() => {}), new Promise((ok) => setTimeout(ok, 3000))]); };
const openNow = (r) => [...openItems(r), ...cardPromises(shared.get(r.id), r.notes)];

// ---------- Get ready ----------
// Starts from the last session's next steps: did it happen, what came of it. Open ones carry forward until done or dropped with a reason.
// The latest AI analysis of a signed note, if it finished.
const lastAnalysis = (r) => [...r.notes].reverse().map((n) => r.analyses?.[n.id]).find((a) => a?.result);
const followCard = (r) => { // theirs only: what we said we would do is in the briefing at the top
  const all = openNow(r), ours = promises(all, first(r), user().name), items = all.map((x, i) => ({ ...x, i })).filter((x) => !ours.some((y) => y.i === (x.key ?? x.i)));
  if (!items.length) return "";
  const one = (x, i = x.i) => `<div class="follow" role="group" aria-labelledby="fu${i}">
    <div id="fu${i}"><b>${esc(x.text)}</b> <span class="muted">${x.due ? `due ${esc(nice(x.due))}` : "no date"}${x.who ? ` · ${esc(x.who)}` : ""}</span>${x.attempt ? ` <span class="pill soft">From a missed visit</span>` : ""}${x.missedOn ? ` <span class="warn-text">Not done: missed visit</span>` : ""}${x.idea ? ` <span class="pill soft">${esc(ideaLabel(x.idea, first(r), r.notes.find((n) => n.id === x.noteId)?.worker))}</span>` : ""}</div>
    <div class="choices">${FOLLOW.map(([k, w]) => choice(`fu-s${i}`, k, w)).join("")}</div>
    <details class="fu-more"><summary>Add what came of it, or drop it</summary><label for="fu-c${i}">What came of it?</label><textarea id="fu-c${i}" name="fu-c${i}" rows="2" placeholder="e.g. Appointment booked for Mon 14 Dec"></textarea>${elBtn(`fu-c${i}`, "followup", "What came of last time's step")}
    <div class="choices">${choice(`fu-s${i}`, "dropped", "Drop it: not needed any more")}</div>
    <div data-why="${i}" hidden><label for="fu-r${i}">Why drop it?</label><input id="fu-r${i}" name="fu-r${i}" placeholder="The reason is kept in the history"></div></details></div>`;
  // The first one on the screen; any others folded, so Get ready still fits a phone (unanswered ones simply carry forward).
  return `<div class="card"><div class="label">${items[0].from ? `At the last session (${esc(nice(items[0].from))}), we agreed to:` : "Last session, we agreed to:"}</div>${one(items[0])}${items.length > 1 ? `<details class="fu-rest"><summary>${items.length - 1} more from before</summary>${items.slice(1).map((x) => one(x)).join("")}</details>` : ""}</div>`;
};
// The two-minute briefing: what we owe them, what matters to them, what they asked for, how they like to communicate. Only what is on file, in their words.
function briefing(r, saved) {
  const fn = first(r), f = esc(fn), ours = promises(openNow(r), fn, user().name), card = shared.get(r.id)?.at(-1), said = [...r.notes].reverse().find((n) => n.agreed?.matters), goal = goalsOf(r)[0], how = workWith(r).slice(0, 2);
  const row = (h, html) => (html ? `<div class="gr-br"><h3>${h}</h3>${html}</div>` : ""), words = card && [card.words.want, card.words.help].filter(Boolean);
  return `<section class="card gr-brief" aria-labelledby="gr-br-h"><div class="row between"><h2 id="gr-br-h">In two minutes</h2><button type="button" class="btn ghost sm" id="gr-guid">${icon("warn", 16)} Get guidance</button></div>
    ${row("We said we would", ours.length ? promiseHtml(ours, saved, fn, nextVisitDate(r, isoToday()) ?? "", true) : "")}
    ${row(`What matters to ${f}`, said ? `<p>“${esc(said.agreed.matters)}” <span class="muted">${esc(nice(said.date))}</span></p>${said.agreed.helped ? `<p class="muted">It helped if: “${esc(said.agreed.helped)}”</p>` : ""}` : goal ? `<p>${esc(goal)} <span class="muted">From the support plan</span></p>` : "")}
    ${row(`${f} asked to talk about`, words?.length ? `${words.map((x) => `<p>“${esc(x)}”</p>`).join("")}<p class="muted">On a card ${f} shared, ${esc(nice(card.at.slice(0, 10)))}. <a href="#/residents/${esc(r.id)}">See it</a></p>` : "")}
    ${row(`How ${f} likes to talk`, how.map((x) => `<p>${esc(x.text)}</p>`).join(""))}</section>`;
}
// Handover: everything another worker needs to pick up, in under a minute. Each point links to the note it comes from.
// A few lines on the last session, so whoever visits knows what to pick up. From the signed note and its AI review; nothing new is written.
function lastTimeCard(r, p) {
  const last = sessions(r).filter((s) => s.kind === "support").at(-1);
  if (!last) return `<div class="card"><h2>Last time</h2><div class="muted">No sessions yet: this is the first visit.</div></div>`;
  const a = r.analyses?.[last.id]?.result, moved = (a?.worked ?? []).filter((w) => w.moved !== "unclear");
  return `<div class="card last-time"><div class="row between"><h2>Last time in brief</h2><a class="muted" href="#/visit/${r.id}/${last.id}">${esc(nice(last.date))}, ${esc(last.worker)}</a></div>
    <ul class="brief">
      <li><b>Worked on:</b> ${esc([last.title, ...(last.risks ?? [])].filter(Boolean).join(" · ") || "Not recorded")}</li>
      ${last.outcomeText ? `<li><b>What came of it:</b> ${esc(last.outcomeText)}${last.hasProof ? "" : ` <span class="pill AMBER">talk only</span>`}</li>` : ""}
      ${last.words?.length ? `<li><b>${esc(first(r))} said:</b> “${esc(last.words[0].replace(/^["“]+|["”]+$/g, ""))}”</li>` : ""}
      ${moved.length ? `<li><b>Movement:</b> ${moved.map((w) => `${esc(w.area)} ${{ better: "↑ better", same: "→ same", worse: "↓ worse" }[w.moved]}`).join(", ")}</li>` : ""}
      ${(a?.concerns ?? []).map((c) => `<li class="warn-text"><b>Concern:</b> ${esc(c.text)}</li>`).join("")}
    </ul>
    <div class="focus-today"><span class="label">Focus today</span> <b>${esc(todayFocus(r).title)}</b></div>
    ${a ? `<div class="muted">From the AI review of the signed note: check this.</div>` : ""}</div>`;
}
// Handover in a few lines, so anyone picking up the visit gets it in 20 seconds. From the signed note; nothing new is written.
function handoverLite(r, last, sg) {
  if (!last) return `<div class="card"><div class="label">Last time</div><div>No sessions yet: this is the first visit.</div>${sg.map((f) => `<div class="warn-text"><b>Safeguarding:</b> ${esc(f.reason)}</div>`).join("")}</div>`;
  const h = handoverLines(last, r.analyses?.[last.id]?.result), line = (k, v) => (v ? `<li><b>${k}</b> ${esc(v)}</li>` : "");
  return `<div class="card handover-lite"><div class="label">Last time · <a href="#/visit/${r.id}/${last.id}">${esc(nice(last.date))}, ${esc(last.worker)}</a></div><ul class="brief">
    ${line("We did:", h.did)}${line("What came of it:", h.came)}${h.said ? `<li><b>${esc(first(r))} said:</b> “${esc(h.said)}”</li>` : ""}${line("Seemed:", h.seemed)}
    ${[...sg.map((f) => `Safeguarding: ${f.reason}`), ...h.worries].map((w) => `<li class="warn-text"><b>Worry:</b> ${esc(w)}</li>`).join("")}</ul></div>`;
}
function handoverCard(r, p) {
  const today = isoToday(), last = sessions(r).filter((s) => s.kind === "support").at(-1), a = last && r.analyses?.[last.id]?.result;
  const stop = r.roadmap && stopsFor(r).find((x) => x.from <= today && today <= x.to), top = [...r.risks].sort((x, y) => y.score - x.score).slice(0, 3);
  const src = (noteId) => (noteId ? ` <a class="muted" href="#/visit/${r.id}/${noteId}">see note</a>` : "");
  const watch = [...(r.flags ?? []).filter((f) => f.status === "open" && f.type === "safeguarding").map((f) => ({ text: `Safeguarding: ${f.reason}`, noteId: !["draft", "concern", "risk"].includes(f.noteId) && f.noteId })),
    ...alerts(r, today).filter((x) => x.kind === "Risk not worked on").map((x) => ({ text: x.text }))];
  const open = openItems(r);
  return `<div class="card handover"><div class="row between"><h2>Handover</h2><span class="muted">Key worker ${esc(workerLabel(r))}</span></div>
    <div class="label">Where things are</div><div>Week ${Math.floor(daysBetween(r.moveIn, today) / 7) + 1} since moving in${stop ? ` · plan: ${esc(stop.title)}` : ""}</div>
    <div class="chips">${top.map((k) => `<span class="pill soft">${esc(k.name)} ${k.score}/10</span>`).join("")}</div>
    <div class="label">Last session</div>${last ? `<div>${esc(nice(last.date))}, ${esc(last.worker)}: ${esc(last.title)}${src(last.id)}</div>${last.words.length ? `<blockquote>${esc(last.words[0])}</blockquote>` : ""}${a ? `<div class="muted">AI analysis (check this): ${esc(a.nextFocus)}</div>` : ""}` : `<div class="muted">No sessions yet. They show here once signed.</div>`}
    <div class="label">Open actions <span class="count">${open.length}</span></div>${open.map((x) => `<div>• ${esc(x.text)} <span class="muted">· ${esc(x.who || "who?")}, ${x.due ? `${x.due < today ? `<b class="warn-text">overdue ${esc(nice(x.due))}</b>` : `due ${esc(nice(x.due))}`}` : "no date"}</span>${src(x.noteId)}</div>`).join("") || `<div class="muted">None open.</div>`}
    ${watch.length || r.preferences ? `<div class="label">Watch</div>${watch.map((w) => `<div class="warn-text">• ${esc(w.text)}${src(w.noteId)}</div>`).join("")}${r.preferences ? `<div>• Preferences: ${esc(r.preferences)}</div>` : ""}` : ""}
    <div class="label">Today</div><div><b>${esc(p.mainFocus)}</b>: ${esc(p.plannedOutcome)}</div></div>`;
}

// Open safeguarding flags always go at the top of Get ready, whatever focus is picked.
// The words are one tap away: this page may be open beside the resident.
const sgTop = (sg) => sg.length ? `<details class="alert error"><summary><b>Safeguarding: ${sg.length} open.</b> Tap to read when you're on your own.</summary>${sg.map((f) => `<p>${esc(f.reason)}</p>`).join("")}</details>` : "";
// Step one of Get ready: up to 3 focus options from the risks, goals and plan (no AI). The resident picks; then the session is prepared for it.
function chooseFocus(r, opts, sg) {
  const id = r.id, fn = first(r), must = overdueRisks(r, isoToday()).slice(0, MAX_CHECK_INS);
  const lastOwn = [...(r.notes ?? [])].reverse().find((n) => n.focus?.custom)?.focus.custom; // last week's own focus carries over
  app.innerHTML = `<div class="vs-phead"><a class="vs-back" href="#/today" data-fo-back>${icon("back")}<span>${r.prep ? "Back" : "Today"}</span></a><span class="vs-phead-t">Get ready</span></div>
  <div class="vs-tline">${visitLine({ total: r.signWithinMins ?? SESSION_RULES.signWithinMins })}</div>${sgTop(sg)}
  <div class="row gr-who">${avatar(r, "md")}<div class="grow"><p class="vs-label">Get ready · step 1 of 2</p><h1>Choose today's focus</h1><div class="muted">With ${esc(r.name)}</div></div></div>
  <form id="fo-form" class="card stack" data-nokeep novalidate>
    <fieldset class="stack fo-set"><legend><span class="label">Ask ${esc(fn)}</span><br><b class="fo-ask">“Which of these would you like to focus on today?”</b></legend>
    ${opts.map((o, i) => `<label class="check fo-opt"><input type="radio" name="fo" value="${i}"><span class="fo-ico">${icon(o.icon)}</span><span class="grow"><b>${esc(o.title)}</b>${o.also ? ` <span class="pill soft fo-also">and ${esc(o.also.toLowerCase())}</span>` : ""}<br><span class="muted">${esc(o.why)}</span>${o.score != null ? ` <span class="fo-risk muted">· Risk ${o.score}/10</span>` : ""}</span></label>`).join("")}
    <label class="check fo-opt"><input type="radio" name="fo" value="other"><span class="fo-ico">${icon("more")}</span><span class="grow"><b>Something else</b><br><span class="muted">In ${esc(fn)}'s words</span></span></label>
    <div id="fo-other-wrap" hidden><label for="fo-other">What would ${esc(fn)} like to work on?</label><input id="fo-other" maxlength="120" placeholder="e.g. Finding a cheap gym"></div>
    ${ownOption(fn)}${ownBox(fn, r.prep?.ownBuild ?? lastOwn)}</fieldset>
    <fieldset class="stack fo-type"><legend class="label">Kind of session</legend><div class="choices">${Object.entries(SESSION_TYPES).map(([k, t]) => `<label class="check"><input type="radio" name="fo-type" value="${k}"${k === (r.prep?.choice?.type || "support") ? " checked" : ""}><span><b>${esc(t.label)}</b><br><span class="muted">${esc(t.hint)}</span></span></label>`).join("")}</div>
      <div class="muted" id="fo-type-tip" aria-live="polite"></div></fieldset>
    <fieldset class="stack"><legend class="label">Who chose?</legend><div class="choices">${choice("fo-by", "resident", `${fn} chose`, r.prep?.choice?.by === "resident")}${choice("fo-by", "worker", `${fn} didn't mind, so I chose`, r.prep?.choice?.by === "worker")}</div></fieldset>
    ${must.length ? `<div class="muted">If ${esc(fn)} picks something else, a quick check-in on ${must.map((k) => `<b>${esc(k.name)} (${k.score}/10)</b>`).join(" and ")} stays in: not worked on for 2 weeks or more.</div>` : ""}
    <div id="fo-err" class="warn-text" role="alert"></div>
    <div class="vs-bar" role="group" aria-label="Choose today's focus"><a class="btn quiet" href="#/today" data-fo-back>Back</a><p></p><button class="btn vs-go">Use this focus ${icon("chevron", 20)}</button></div></form>`;
  const f = app.querySelector("#fo-form"), wrap = app.querySelector("#fo-other-wrap"), err = (t) => (app.querySelector("#fo-err").textContent = t);
  const tip = () => (app.querySelector("#fo-type-tip").textContent = { review: `A review covers the whole plan: picking a focus is optional.`, appt: `Pick what the appointment is about, or type it under Something else (e.g. "GP appointment").` }[f.elements["fo-type"].value] ?? "");
  tip();
  // Back: to Get ready as it was (the address is already #/prep, so a link would do nothing), or Today if there is none yet.
  if (r.prep) app.querySelectorAll("[data-fo-back]").forEach((a) => (a.onclick = (e) => { e.preventDefault(); prep(id); }));
  const mine = r.prep?.choice?.custom, own = wireOwn(f, { r, fn, api, toast, start: mine ?? r.prep?.ownBuild ?? lastOwn }), ownWrap = app.querySelector("#fo-own-wrap");
  // Opens on the focus they have now, wherever it came from: a card, their own words, Write your own, or none (a review of the whole plan).
  const cur = r.prep?.choice, now = opts.findIndex((o) => o.title === cur?.title), whole = cur?.type === "review" && cur.title === SESSION_TYPES.review.title;
  const plan = sessionStorage.getItem(`ownPlan:${id}`); sessionStorage.removeItem(`ownPlan:${id}`); // the assistant's plan after a hard session
  const v0 = plan ? "own" : whole ? "" : mine ? "own" : now >= 0 || !cur ? String(Math.max(0, now)) : "other", pick = v0 && f.querySelector(`[name="fo"][value="${v0}"]`);
  if (pick) pick.checked = true;
  if (v0 === "other") app.querySelector("#fo-other").value = cur.title;
  wrap.hidden = v0 !== "other";
  ownWrap.hidden = !mine && !plan;
  if (plan) { app.querySelector("#fo-own-t").value = plan; setTimeout(() => ownWrap.scrollIntoView({ block: "start" }), 250); /* after the page has gone to its top */ toast("Here is the plan. Change anything, then press Build session."); }
  f.addEventListener("change", (e) => { if (e.target.name === "fo-type") { tip(); if (e.target.value === "review") { f.querySelectorAll('[name="fo"]').forEach((x) => (x.checked = false)); wrap.hidden = ownWrap.hidden = true; } } if (e.target.name !== "fo") return; wrap.hidden = f.elements.fo.value !== "other"; ownWrap.hidden = f.elements.fo.value !== "own"; if (!wrap.hidden) app.querySelector("#fo-other").focus(); if (!ownWrap.hidden) app.querySelector("#fo-own-t").focus(); });
  f.onsubmit = async (e) => {
    e.preventDefault();
    const v = f.elements.fo.value, by = f.elements["fo-by"].value, t = app.querySelector("#fo-other").value.trim(), o = opts[v], type = f.elements["fo-type"].value;
    if (!v && type !== "review") return err(`Pick one focus with ${fn} first.`);
    if (!by) return err(`Tap who chose: ${fn}, or you.`);
    if (v === "other" && !t) return err(`Type what ${fn} would like to work on.`);
    const b = v === "own" && own.build();
    if (v === "own" && !b) { // nothing built yet: the big button builds it from what they typed, and says what to do next
      const box = app.querySelector("#fo-own-t"); if (!box.value.trim()) { err("Write what you want to work on first."); return box.focus(); }
      err("Building it now. Check it, then press Use this focus again."); return app.querySelector("#fo-own-build").click(); }
    // Answers typed for the focus they have now would not fit the new one: say what happens to them first.
    const typed = JSON.parse(JSON.stringify(localDraft(id))), moves = r.prep ? refocus(typed, { focus: "", kind: "", qs: [], steps: [] }, { first: fn, me: user().name }).length : 0;
    if (moves && !(await ask({ title: "Change the focus?", text: `What you have written so far was for "${todayFocus(r).title}". It will be kept in your notes for this visit, marked with that focus. The questions and steps start again for the new focus.`, ok: "Change the focus" }))) return;
    prep(id, { ...(!v ? { by } : v === "own" ? { custom: b, by } : v === "other" ? { other: t, by } : { title: o.title, risk: o.risk, why: o.why, also: o.also, by }), type });
  };
}

// Questions past the first 3: optional, only if there's time. Never tasks on the session screen.
const moreAsk = (r, p = r.prep) => { const m = moreQuestions(openItems(r), p?.questions ?? [], first(r)); return m.length ? `<details class="ask-more-q"><summary>More questions (optional)</summary><ul>${m.map((q) => `<li>${esc(q.text)}</li>`).join("")}</ul><div class="muted">Only if there's time. They are not on the task list.</div></details>` : ""; };
// Today's focus picked for the worker: never a topic they said no to; another way for a step that did not work.
const readyChoice = (r) => { const top = !r.archived && nextOptions(r, isoToday())[0]; return top ? { title: top.title, risk: top.risk, why: top.why, also: top.also, by: "picked" } : undefined; };
async function prep(id, choice) {
  await load();
  let r = find(id);
  await Promise.all([pullDraft(r), loadShared(r)]);
  if (r.session && !canWriteNote(r.session.startedAt)) return lateSession(r);
  const sg = (r.flags ?? []).filter((f) => f.status === "open" && f.type === "safeguarding");
  // Something changed on the file since it was made: made again, unless the focus was chosen by hand or the session has started.
  const why = !choice && !r.archived && !r.session && !localDraft(id)._offStart ? staleWhy(r.prep, r) : [], hasOld = r.prep && !choice;
  if (!r.prep || choice || (why.length && !byHand(r.prep) && !offline)) { // a new choice (also "Choose a different focus") makes Get ready again for it
    // Today's focus is picked for the worker (the first option: their wish from last time or their goal, else the plan or an overdue risk); "Change" opens the 3 choices.
    choice ??= readyChoice(r);
    busy("Preparing the session", "Reading the roadmap and last note, choosing the focus and questions", ["Reading the last session…", "Checking what was agreed last time…", "Looking at the risks and the plan…", "Choosing today's focus…", `Writing questions for ${first(r)}…`]);
    try { await api("/api/prepare", { id, worker: user().name, open: openItems(r), choice }); await load(); r = find(id); } catch (e) {
      if (!hasOld) app.innerHTML = e.offline ? `${back(r)}<h1>Get ready</h1><div class="card"><div>Get ready for ${esc(first(r))} was not made before the signal went, so it can't be made now.</div><div class="muted">Use a paper session sheet with ${esc(first(r))}'s risks, and type it up when you have signal.</div><div class="row"><button type="button" class="btn" id="paper-print">Print a paper session sheet</button></div></div>` : "";
      if (!hasOld) { app.querySelector("#paper-print")?.addEventListener("click", () => paperSheet(r)); return e.offline || fail(e); }
      toast(e.offline ? "No signal: this is the Get ready made earlier." : e.message); // the one already made still opens
    }
  }
  const p = r.prep;
  queueMicrotask(() => {
    app.querySelectorAll("#refocus-btn, [data-refocus]").forEach((b) => b.addEventListener("click", () => chooseFocus(r, nextOptions(r, isoToday()), sg)));
  });
  const list = (items, key) => items.map((x, i) => `<label class="check"><input type="checkbox" name="ck-${key}${i}" value="1"><span><b>${esc(x.title)}</b><br><span class="muted">${esc(x.why)}</span></span></label>`).join("");
  // Who, the one focus, a short handover from last time, did last time's step happen, the questions, Start. Everything else is behind More.
  const wk = r.roadmap?.weeks.find((w) => w.week === thisWeek(r)), last = sessions(r).filter((s) => s.kind === "support").at(-1), focus = p.mainFocus;
  const fl = attention(r);
  // Laid out as the approved mockup (mockups/redesign/visit.html, ready-phone and ready-laptop); everything else is folded under More before you go.
  const today = isoToday(), dl = (d, o) => new Date(d).toLocaleDateString("en-GB", o), fn = esc(first(r)), qs = readyQuestions(openItems(r), p.questions, ASK_MAX, first(r));
  const own = todayFocus(r).custom?.risk, risks = [...r.risks].sort((a, b) => (b.name === own) - (a.name === own) || b.score - a.score), lvl = (k) => (k.score >= 7 ? ["red", "High"] : k.score >= 4 ? ["amber", "Medium"] : ["green", "Low"]);
  const more = moreQuestions(openItems(r), p.questions, first(r));
  const plan2 = r.archived ? null : nextOptions(r, today).find((o) => o.title !== p.choice?.title && (!o.risk || o.risk !== p.choice?.risk) && !String(p.mainFocus).startsWith(o.title)); // the next best option, if they say no to the focus
  app.innerHTML = `<div class="vs-phead"><a class="vs-back" href="#/today">${icon("back")}<span>Today</span></a><span class="vs-phead-t">Get ready</span><button type="button" class="icon-btn vs-help" data-demo="ready" aria-label="Help with Get ready">${icon("info")}</button></div>
  <div class="vs-tline">${visitLine(r.session ? { m: Math.max(0, Math.round((Date.now() - Date.parse(r.session.startedAt)) / 6e4)), start: r.session.startedAt, cur: "checkin", total: r.session.signWithinMins || 90 } : { total: r.signWithinMins ?? SESSION_RULES.signWithinMins })}</div>
  ${sgTop(sg)}
  ${r.archived ? "" : sinceCard(r, { esc, nice, safeSteps: SAFE_STEPS, today: isoToday() })}
  <header class="vs-hero">${avatar(r, "lg")}<div class="grow"><p class="vs-label"><span class="vs-lap">Get ready · </span><span class="vs-ph">Visit · </span>${esc(dl(!r.session && last?.date === today ? nextVisitDate(r, today) ?? today : today, { weekday: "long", day: "numeric", month: "short" }))}</p><h1>${esc(r.name)}<span class="vs-lap">'s visit</span></h1></div></header>
  <div class="vs-props"><span><span class="vs-lap">Where</span> <b>${esc(r.room)}</b></span><span><span class="vs-lap">How long</span> <b>about an hour</b></span>${interpreterLine(r) ? `<span>Needs <b>${esc(interpreterLine(r))}</b></span>` : ""}${bookedVisit(r) ? `<span>Booked for <b>${esc(dayWords(bookedVisit(r).date))}, ${esc(bookedVisit(r).time)}</b></span>` : ""}<span class="vs-lap">Key worker <b>${esc(workerLabel(r))}</b></span><span class="vs-lap">Last visit <b>${last ? esc(dl(last.date, { weekday: "short", day: "numeric", month: "short" })) : "none yet"}</b></span></div>
  ${r.archived ? "" : briefing(r, localDraft(id))}
  ${r.archived || r.session || r.prep?.choice?.custom || !canAssist() || !hardVisit(r) ? "" : offerHtml("Some of the last visit was hard. That happens. Pathway can help you plan this one.", "Help me plan this visit")}
  <section class="vs-strip" id="vs-strip" aria-label="Before you go"></section>
  ${p.made?.how === "code" ? `<section class="card warn gr-code" aria-labelledby="gr-code-h"><h2 id="gr-code-h">Made without the AI: check it</h2><p>The AI could not be reached. This was made from ${fn}'s file and the standard guide, so you can still do the visit. Read it and change anything that is not right.</p>${r.session || r.archived ? "" : `<div><button type="button" class="btn ghost" id="ai-again">Try the AI again</button></div><div id="ai-again-msg" role="status"></div>`}</section>` : ""}
  <section class="vs-focusbox" aria-label="Today's focus"><div class="vs-fb-k">${esc(["Today's focus", p.choice ? chosenLine(p.choice, first(r)) : "", p.choice?.type ? SESSION_TYPES[p.choice.type]?.label ?? "" : ""].filter(Boolean).join(" · "))}</div><div class="vs-fb-t">${esc(focus)}${p.choice?.also ? ` <span class="pill soft">and ${esc(p.choice.also.toLowerCase())}</span>` : ""}</div>${p.choice?.custom ? `<div class="muted">${esc(p.choice.custom.linked)}${p.choice.custom.suggest ? `. ${esc(p.choice.custom.suggest)} <a href="#/residents/${esc(id)}/plan">Open Plan & risks</a>` : ""}</div>` : ""}${p.checkIns?.length ? `<div class="muted">Also check in on: ${p.checkIns.map((c) => esc(checkInName(c))).join(", ")}</div>` : ""}${p.auto ? `<div class="muted gr-made">${esc(madeLine(p.auto))}</div>` : ""}${why.length && byHand(p) ? `<div class="warn-text gr-made">Changed since this was made: ${esc(why.join(", "))}. The focus you chose together is kept.</div>` : ""}
    ${p.plannedOutcome ? `<div class="gr-good"><b>What good looks like:</b> ${esc(p.plannedOutcome)}${r.archived ? "" : `<p class="muted">If ${fn} wants something else: ${plan2 ? `try "${esc(plan2.title)}"` : "ask what would help today"}. Tap Change the focus.</p>`}</div>` : ""}
    ${r.archived ? "" : `<button type="button" class="btn quiet vs-change" id="refocus-btn">Change the focus</button>`}</section>
  ${prepTools(r, p, { esc, nice })}
  <div class="vs-folds">
  <details class="vs-fold" id="vs-f-know" open><summary><span class="vs-fn" aria-hidden="true">1</span><h2>Know before you go in</h2></summary><div class="vs-fold-b">
<div class="vs-list">${risks.slice(0, 2).map((k) => `<div class="vs-rk"><div class="vs-rk-h"><b>${esc(k.name)}</b><span class="vs-pill ${lvl(k)[0]}">${lvl(k)[1]} · ${k.plan ? "has a plan" : "no plan yet"}</span></div><span class="muted">Risk ${k.score} out of 10.${k.plan ? ` Plan from ${esc(nice(k.plan))}.` : ""}</span></div>`).join("") || `<div class="vs-rk muted">No risks on file.</div>`}
    ${sg.map((f) => `<div class="vs-rk"><div class="vs-rk-h"><b>Safeguarding</b><span class="vs-pill red">Open</span></div><span class="muted">Read it at the top of this page.</span></div>`).join("")}</div>
    <a class="vs-link" href="#/residents/${id}/plan">See all ${risks.length} risk${risks.length === 1 ? "" : "s"}</a>
  ${r.archived ? "" : checkCard(r, p, isoToday(), { esc, nice })}
  ${fl.length ? `<div class="muted">${fl.length} flag${fl.length > 1 ? "s" : ""} below.</div>` : ""}
  ${flagCard(r)}
  </div></details>
  <details class="vs-fold" id="vs-f-qs" open><summary><span class="vs-fn" aria-hidden="true">2</span><h2>Questions to ask</h2></summary><div class="vs-fold-b">
  <section class="vs-qs ask-card"><div class="vs-sec-h"><div><h3 class="sr">Questions to ask</h3><p class="muted">From today's guide. You ask them on the session screen, one at a time.</p></div><span class="vs-pill green">Ready</span></div>
    <ol class="vs-ql">${qs.map((q, i) => `<li class="ask-q" style="--i:${i}"><span class="vs-n" aria-hidden="true">${i + 1}</span><div class="grow"><label for="q${i}">${esc(q.text)}</label><textarea id="q${i}" rows="1" class="gr-ans" placeholder="Optional: their answer, their exact words in quotes" hidden></textarea></div></li>`).join("")}</ol>
    <div class="vs-q-foot"><button type="button" class="btn ghost" id="ask-now" aria-expanded="false">Answer now (optional)</button><span class="muted" id="ask-count" aria-live="polite"></span></div>
    ${more.length ? `<p class="vs-label vs-more-l">More from the guide, only if there's time</p><div class="vs-sugs">${more.map((q) => `<span class="vs-sug">${esc(q.text)}</span>`).join("")}</div>` : ""}</section>
  </div></details>
  <details class="vs-fold" id="more-prep"><summary><span class="vs-fn" aria-hidden="true">3</span><h2>Last time and what we agreed</h2></summary><div class="vs-fold-b">
  ${followCard(r) || `<div class="muted">${fn} has no steps left from last time.</div>`}
  ${handoverLite(r, last, [])}
  ${lastTimeCard(r, p)}
  ${handoverCard(r, p)}
  ${wk && !r.archived ? `<a class="sm" href="#/swap/${id}/${wk.week}">Work on something else this week</a>` : ""}
  </div></details>
  <details class="vs-fold" id="vs-f-about"><summary><span class="vs-fn" aria-hidden="true">4</span><h2>About ${fn}</h2></summary><div class="vs-fold-b">
  <div class="card gr-know" id="gr-know" hidden></div>
  </div></details>
  <details class="vs-fold" id="vs-f-made"><summary><span class="vs-fn" aria-hidden="true">5</span><h2>Made for today</h2></summary><div class="vs-fold-b">
  <div class="vs-mat" id="vs-mat"><div class="vs-sec-h"><h3>Material to show</h3><span class="vs-pill plain" id="vs-mat-st">None yet</span></div><p class="muted">Sheets for today's focus. They open full screen on the session.</p><div id="vs-mat-list"><div class="muted">No material for today.</div></div></div>
  ${p.proofToCollect?.length ? `<div class="card"><div class="label">Proof to collect today</div>${p.proofToCollect.map((x) => `<div>• ${esc(x)}</div>`).join("")}</div>` : ""}
  <div class="card ho-card no-print"><h2>Handout for ${esc(first(r))}</h2><div class="muted">A one-page sheet on today's focus, in plain words, to give ${esc(first(r))} or show on your phone. Check it before you use it.</div>
    <div class="row"><input id="ho-lang" aria-label="Also in another language (optional)" placeholder="Also in… e.g. Arabic (optional)"><button type="button" class="btn ghost" id="ho-make">Make handout</button></div>
    <div id="ho-out"></div></div>
  <div class="card"><div class="chips"><span class="pill">Main: ${esc(p.mainFocus)}</span>${p.checkIns.map((c) => `<span class="pill soft">Check-in: ${esc(c)}</span>`).join("")}</div>
    <div class="muted"><b>Why this focus:</b> ${esc(p.whyThisFocus)}</div><div class="muted"><b>Where now:</b> ${esc(p.whereNow)}</div></div>
  <div class="seg" role="group" aria-label="Checklists">${[["Before", p.before], ["What to bring", p.bring], ["After", p.after]].map(([t, items], i) => `<button data-t="${i}" aria-pressed="${i === 0}">${t} <span class="count">${items.length}</span></button>`).join("")}</div>
  <div class="card" data-p="0">${list(p.before, "b")}</div><div class="card" data-p="1" hidden>${list(p.bring, "w")}</div><div class="card" data-p="2" hidden>${list(p.after, "a")}</div>
  </div></details>
  <details class="vs-fold" id="vs-f-guide"><summary><span class="vs-fn" aria-hidden="true">6</span><h2>Guide steps and no signal</h2></summary><div class="vs-fold-b">
  <div class="st-todo gr-todo"><span><b>What to do now:</b> ${esc(stageGuide("ready", { first: first(r) }).todo)}</span><button type="button" class="btn ghost sm st-demo" data-demo="ready">${icon("chevron", 16)} Show me how</button></div>
  <p><a href="#/goodsupport">How to give good support: a short guide</a></p>
  <div id="gd"></div>
  <div class="card no-print"><h2>No signal where you are going?</h2><div class="muted">The session works on this phone with no signal. As a back-up, print a paper sheet with ${esc(first(r))}'s questions, risks and proof to collect.</div>
    <div class="row"><button type="button" class="btn ghost" id="paper-print">Print a paper session sheet</button></div>
    <details><summary>Type up a paper sheet</summary><form id="paper-form" class="stack" data-nokeep><div class="muted">It is saved as a LATE ENTRY: the date of the visit, today's date as the day it was written, your name, and the reason "Paper sheet: no signal".</div>
      ${dateField({ id: "pp-date", label: "Date of the visit (on the sheet)", value: "", chips: dayChips(), rule: notFuture, marks: calMarks(r) })}
      <label for="pp-text">Everything the sheet says</label><textarea id="pp-text" rows="8" class="big" placeholder="Times, their answers, their words in quotes, what you did, risks worked on, proof, next steps (what, who, when)"></textarea><div id="pp-sg" aria-live="polite"></div>
      <button class="btn">Save late entry</button></form></details></div>
  ${r.session ? `<div id="gr-clock"></div>` : `<div class="muted gr-time">About an hour with them: ${esc(timeGuide())}.</div><div class="muted gr-time">From Start the visit you have ${hoursMins(r.signWithinMins ?? SESSION_RULES.signWithinMins)} for the session and the write-up, signed.</div>`}</div>
  </div></details>
  </div>
  <div class="vs-bar" role="group" aria-label="Get ready"><a class="btn quiet" href="#/today">Back</a><p id="vs-foot-n" class="muted"></p><a class="btn vs-go" href="#/live/${id}">${r.session ? "Back to the visit" : "Start the visit"} ${icon("chevron", 20)}</a></div>`;
  app.querySelector("#paper-print").onclick = () => paperSheet(r, readyQuestions(openItems(r), p.questions, ASK_MAX, first(r)), p.proofToCollect ?? []);
  wirePickers(app);
  wirePrepTools(app, r, { api, toast, aiWorking, again: () => prep(id), body: { worker: user().name, open: openItems(r) } });
  app.querySelector("#ai-again")?.addEventListener("click", async (e) => {
    const b = e.currentTarget, msg = app.querySelector("#ai-again-msg");
    b.disabled = true; aiWorking(msg, ["Asking the AI…", "Keeping the same focus…"], { compact: true });
    try { await api("/api/prepare", { id, worker: user().name, open: openItems(r), again: true }); } catch (err) { b.disabled = false; msg.textContent = `${err.message} You can still use this page.`; return b.focus(); }
    toast("Get ready made again with the AI. The focus is the same."); prep(id);
  });
  const pWorry = worryBox(r, "#pp-text", "#pp-sg");
  app.querySelector("#paper-form").onsubmit = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    const date = app.querySelector("#pp-date").value, text = app.querySelector("#pp-text").value.trim();
    if (!date || !text) return alertInline("Give the date of the visit and type up what the sheet says.");
    if (pWorry.hold()) return;
    try { await api("/api/paper-entry", { id, date, text }); toast("Late entry saved"); location.hash = `#/residents/${id}/sessions`; } catch (err) { fail(err); }
  };
  fitDraft(r);
  const kept = keep(id, r.session?.startedAt);
  drawStageBar("ready", id, stageState(r, kept)); // the timer chip joins it once the session has started
  { const c = stageChecks("ready", stageState(r, kept)), n = c.filter((x) => x.ok).length; // the same checks as the stage bar, as one strip with ticks and words
    app.querySelector("#vs-strip").innerHTML = `<h2 class="sr">Before you go: ${n} of ${c.length} ready</h2>${c.map((x) => `<span class="vs-tk${x.ok ? " ok" : ""}"><span aria-hidden="true">${x.ok ? icon("check", 16) : "○"}</span>${esc(x.label)}<span class="sr">${x.ok ? ": done" : ": to do"}</span></span>`).join("")}`;
    app.querySelector("#vs-foot-n").textContent = `${n} of ${c.length} ready. You can start now.`; }
  if (r.session) clockChip(app.querySelector("#gr-clock"), r.session.startedAt, r.session.signWithinMins);
  wireElaborate(app, id, kept);
  if (!r.archived) { wirePromises(app.querySelector(".gr-brief"), kept);
    app.querySelector("#gr-guid").onclick = () => openGuidance({ api, r, first: first(r), topic: topicOf([focus, p.choice?.risk].filter(Boolean).join(" ")), toast }); }
  // Session guide: step by step for today's focus. The assistant can say the next step from it.
  // What to know and today's steps, short, on the screen; the whole guide is under More.
  const page = app.querySelector("#gr-know"); // this page's own box: a slow guide for a focus since changed never draws on the new page
  const know = (g) => { const k = page; if (!k?.isConnected || !g) return; k.hidden = false;
    k.innerHTML = `<h2 class="gr-bg">Before you go</h2>${personCard(r, first(r))}${g.know?.length ? `<div class="label">What to know about ${esc(first(r))}</div><ul class="brief gd-know">${knowLines(g.know.map((x) => x.text)).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}<div class="label">Today's steps</div><ol class="brief">${g.steps.map((x) => `<li>${esc(x.title)}</li>`).join("")}</ol><div class="muted">You go through them one at a time on the session screen.</div>${g.type === "review" ? `<a class="btn ghost sm" href="#/residents/${esc(id)}/plan">${icon("map", 16)} Open the plan and risks</a>` : ""}`; materialLine(k, g, { first: first(r), toast });
    // Material to show: one card per sheet, Preview opens it (materialLine wires every [data-mat] in the section).
    const ms = app.querySelector("#vs-mat"), mats = g.material ?? [];
    if (ms && mats.length) { app.querySelector("#vs-mat-st").className = "vs-pill green"; app.querySelector("#vs-mat-st").textContent = "Ready";
      app.querySelector("#vs-mat-list").innerHTML = mats.map((m) => `<div class="vs-matc"><div class="vs-mat-art" aria-hidden="true">${icon("list", 36)}</div><div><b>${esc(m.name)}</b><p>For: ${esc(g.steps?.[m.step]?.title ?? "today's focus")}</p><button type="button" class="btn ghost sm" data-mat="${esc(m.id)}">Preview</button></div></div>`).join("");
      materialLine(ms, g, { first: first(r), toast }); } };
  know(r.prep.guide);
  guideCard(app.querySelector("#gd"), { api, r, first: first(r), draft: kept, toast, open: openItems(r), onReady: know, auto: true }).then((gd) => (app.pageState = () => ({ guide: gd.state() })));
  // Ask card: a tick and "2 of 4 answered" as answers go in; boxes grow with the answer.
  const askQs = [...app.querySelectorAll(".ask-q")];
  const askDraw = () => { const n = askQs.filter((li) => li.querySelector("textarea").value.trim()).length; askQs.forEach((li) => li.classList.toggle("done", !!li.querySelector("textarea").value.trim())); const c = app.querySelector("#ask-count"); if (c) c.textContent = `${n} of ${askQs.length} answered`; };
  askQs.forEach((li) => { const t = li.querySelector("textarea"); t.addEventListener("input", () => { t.style.height = "auto"; t.style.height = `${t.scrollHeight + 2}px`; askDraw(); }); });
  askDraw();
  app.querySelector("#ask-now").onclick = (e) => { app.querySelectorAll(".ask-q").forEach((li) => { li.hidden = false; li.querySelector("textarea").hidden = false; }); e.currentTarget.hidden = true; askQs[0]?.querySelector("textarea").focus(); };
  if (askQs.some((li) => li.querySelector("textarea").value.trim())) app.querySelector("#ask-now").click(); // answers already typed stay in view
  wireDemos(app);
  app.querySelector("#ho-make").onclick = async (e) => {
    const out = app.querySelector("#ho-out"), b = e.currentTarget;
    b.disabled = true; aiWorking(out, ["Reading today's focus…", "Writing the handout in plain words…", "Checking every number and address is in the file…"]);
    try {
      const h = await api("/api/handout", { id, language: app.querySelector("#ho-lang").value });
      const page = (x) => `<div class="handout"><h3>${esc(x.title)}</h3>${x.sections.map((sec) => `<div class="label">${esc(sec.heading)}</div><ul>${sec.lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>`).join("")}</div>`;
      const html = page(h) + (h.translation ? `<div dir="auto">${page(h.translation)}</div>` : "");
      out.innerHTML = `${h.blanked ? `<div class="alert">${h.blanked} phone number or web address was not in the file and has been blanked: fill it in or leave it out.</div>` : ""}${html}
        <div class="row"><button type="button" class="btn" id="ho-print">Print or save as PDF</button><button type="button" class="btn ghost" id="ho-again">Make again</button></div>`;
      out.querySelector("#ho-print").onclick = () => printDoc(`${r.name} - Handout - ${isoToday()}`, html);
      out.querySelector("#ho-again").onclick = () => app.querySelector("#ho-make").click();
    } catch (err) { out.innerHTML = `<div class="alert" role="alert">${esc(err.message)}</div>`; }
    b.disabled = false;
  };
  const showWhy = () => app.querySelectorAll("[data-why]").forEach((el) => { el.hidden = app.querySelector(`[name="fu-s${el.dataset.why}"]:checked`)?.value !== "dropped"; if (!el.hidden) el.closest("details").open = true; });
  app.querySelectorAll('[name^="fu-s"]').forEach((x) => (x.onclick = showWhy));
  showWhy();
  app.querySelectorAll(".seg button").forEach((b) => (b.onclick = () => {
    app.querySelectorAll(".seg button").forEach((x) => x.setAttribute("aria-pressed", x === b));
    app.querySelectorAll("[data-p]").forEach((c) => (c.hidden = c.dataset.p !== b.dataset.t));
  }));
}

// The paper back-up: a one- or two-page PDF (paper.js). r null: a blank sheet, from Help.
const paperSheet = (r, questions = [], proof = []) => downloadPdf(`${r ? `${r.name} - ` : ""}Paper session sheet - ${isoToday()}`, paperBlocks(r, questions, proof), "Pathway paper session sheet. Type it up as a LATE ENTRY.");

// ---------- Session ----------
// Typed answers are saved as a draft as the worker goes: on this device straight away (so closing the browser or losing signal loses
// nothing), and on the server 1.5 s after typing stops or when the page is left, so another device or a colleague who picks the
// session up gets them too. Shared by Get ready, the session and Check and sign. The draft goes when the note is signed or the session closed.
const localDraft = (id) => live[id] ?? (() => { try { return JSON.parse(localStorage.getItem(`sess-${id}`) || "{}"); } catch { return {}; } })();
const putDraft = (id, d) => { if (live[id] !== d) delete live[id]; localStorage.setItem(`sess-${id}`, JSON.stringify(d)); };
// The draft fitted to today's focus, questions and steps (refocus.js), before a page fills its boxes from it. Changed on this
// device, another one or by the assistant: all come through here.
function fitDraft(r) {
  const d = localDraft(r.id), was = JSON.stringify(d.madeFor), now = madeFor(r, readyQuestions(openItems(r), r.prep.questions, ASK_MAX, first(r)));
  const n = refocus(d, now, { first: first(r), me: user().name || r.worker }).length;
  if (was === JSON.stringify(now)) return;
  if (was) { Object.assign(d, { _at: Date.now(), _dirty: true }); if (r.session) unsent[r.id] = d; }
  putDraft(r.id, d);
  const w = was && JSON.parse(was);
  if (n) toast(w.focus === now.focus && w.kind === now.kind ? "The steps were updated. What you wrote is in your notes for this visit." : `The focus changed. What you wrote for "${w.focus}" is in your notes for this visit.`);
}
const dropDraft = (id) => { localStorage.removeItem(`sess-${id}`); delete unsent[id]; delete live[id]; };
const unsent = {}; // id -> draft waiting to reach the server
const live = {}; // id -> the draft a page on screen is typing into, so a sync updates that same copy
// This phone, so the server can tell typing from another device apart (drafts.js clash). Not personal: a random name.
const DEVICE = localStorage.getItem("device") || (localStorage.setItem("device", crypto.randomUUID?.() ?? String(Math.random()).slice(2)), localStorage.getItem("device"));
let sendTimer, retryTimer, shown = { state: "", at: 0 };
function draftStatus(state = shown.state, at = shown.at) {
  shown = { state, at };
  const el = document.getElementById("draft-status");
  if (!el) return;
  el.textContent = { saving: "Saving…", offline: "Not saved yet — no signal. Kept on this device.", device: "Saved on this device", clash: "Changed on another device too. Open it again to choose which copy to keep.", signin: "Not saved yet — sign in again. Kept on this device.", saved: Date.now() - at < 10e3 ? "Saved" : `Draft saved ${ago(at)}` }[state] ?? "";
  el.dataset.state = state;
}
setInterval(() => draftStatus(), 30e3);
// leaving: keepalive lets the request finish after the page has gone.
// Returns how many sessions reached the server and how many were changed on another device too (kept, for the worker to choose).
async function sendDrafts(leaving = false) {
  clearTimeout(sendTimer);
  let sent = 0, clashes = 0;
  for (const [id, d] of Object.entries(unsent)) {
    try {
      if (d._offStart) { // started with no signal: open it on the server first, with the time it really started on this phone
        const sess = await api("/api/start", { id, worker: user().name, startedAt: d._sess });
        d._sess = sess.startedAt;
        delete d._offStart;
        putDraft(id, d);
      }
      const at = d._at, body = JSON.stringify({ id, at, where: d._where, data: d, base: d._base ?? 0, device: DEVICE });
      const res = await fetch("/api/typing", { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: leaving && body.length < 6e4 });
      if (unsent[id]?._at === at) delete unsent[id];
      if (res.status === 409) { // closed (no draft to save: this device's copy stays), or changed on another device too
        const clash = !!(await res.json().catch(() => ({}))).conflict;
        if (clash) { clashes++; d._clash = true; putDraft(id, d); }
        draftStatus(clash ? "clash" : "device");
        continue;
      }
      if (res.status === 401) { unsent[id] ??= d; draftStatus("signin"); continue; } // signed out (e.g. the server restarted): sent after signing in again // no open session yet (Get ready) or closed: this device's copy stays
      if (!res.ok) throw new Error(res.status);
      d._base = Date.parse((await res.json()).at);
      if (d._at === at) d._dirty = false;
      putDraft(id, d);
      sent++;
      draftStatus("saved", at);
    } catch (e) {
      if (e.status) { delete unsent[id]; toast(e.message); continue; } // the server said no (e.g. someone else has a session open): kept on this phone
      unsent[id] ??= d;
      if (!leaving) { draftStatus("offline"); clearTimeout(retryTimer); retryTimer = setTimeout(sendDrafts, 15e3); }
    }
  }
  return { sent, clashes };
}

// ---------- No signal ----------
// offline: the last request could not reach the server. A banner says so; AI buttons and signing are greyed out with why;
// typing, proof photos and next steps are kept on this phone and sent by syncNow when the signal is back.
let offline = false, pingTimer, syncing = false;
const AI_BUTTONS = "[data-el],[data-el-all],#ho-make,#ho-again,#ai-again,.asst-fab,#approve,[data-fix],#fix-host .btn";
const markAi = () => document.querySelectorAll(AI_BUTTONS).forEach((b) => { if (offline) { b.setAttribute("aria-disabled", "true"); b.title = NEEDS_SIGNAL; } else if (b.title === NEEDS_SIGNAL) { b.removeAttribute("aria-disabled"); b.title = ""; } });
document.addEventListener("click", (e) => { if (offline && e.target.closest(AI_BUTTONS)) { e.preventDefault(); e.stopImmediatePropagation(); toast(NEEDS_SIGNAL); } }, true);
function setOffline(v) {
  const was = offline;
  offline = v;
  document.body.classList.toggle("offline", v);
  let bar = document.querySelector(".offline-bar");
  markAi();
  if (!v) { bar?.remove(); clearInterval(pingTimer); pingTimer = null; if (was) syncNow(); return; }
  if (!bar) { bar = Object.assign(document.createElement("div"), { className: "offline-bar" }); bar.setAttribute("role", "status"); document.querySelector(".main-col")?.prepend(bar); }
  getCopy("/api/residents").then((c) => { bar.textContent = c && keepsCopy() ? `Offline: using your copy from ${at(c.at)}. It sends when you have signal.` : "Offline: no signal. Pages open again when you have signal."; });
  // Is the server back? (The phone can say "online" while there is still no way through, or the server itself was down.)
  pingTimer ??= setInterval(() => fetch("/api/me", { cache: "no-store" }).then((r) => r.status < 500 && setOffline(false), () => {}), 15e3);
}
addEventListener("online", () => setOffline(false));
addEventListener("offline", () => setOffline(true));
// Signal back: proof photos first (so the draft lists them), then every session typed on this phone.
async function syncNow() {
  if (syncing || !user().name) return;
  syncing = true;
  try {
    for (const k of Object.keys(localStorage)) if (/^sess-/.test(k)) { const id = k.slice(5), d = localDraft(id); if ((d._dirty || d._offStart) && !d._clash) unsent[id] ??= d; }
    for (const p of await queuedPhotos()) {
      try {
        const pr = await api("/api/proofs", { id: p.id, name: p.name, type: p.type, data: p.data, by: user().name, risk: p.risk, takenAt: p.takenAt });
        const d = localDraft(p.id);
        const { shows, step } = (d.proofQueued ?? []).find((x) => x.key === p.key) ?? {}; // what it shows was tapped while it waited
        d.proofFiles = [...(d.proofFiles ?? []), { name: pr.name, file: pr.file, key: p.key, ...(shows && { shows }), ...(step && { step }) }];
        d.proofQueued = (d.proofQueued ?? []).filter((x) => x.key !== p.key);
        Object.assign(d, { _at: Date.now(), _dirty: true });
        putDraft(p.id, d);
        unsent[p.id] = d;
        await dropPhoto(p.key);
      } catch (e) { if (e.offline) return; toast(`${p.name}: ${e.message}`); }
    }
    const { sent, clashes } = await sendDrafts();
    const words = [sent && `Saved to Pathway: ${plural(sent, "session")} typed on this phone`, clashes && `${plural(clashes, "session")} changed on another device too: open ${clashes > 1 ? "them" : "it"} to choose which copy to keep`].filter(Boolean);
    if (words.length) toast(words.join(". "));
  } finally { syncing = false; }
}
// Sign-out, or someone else signing in on this phone: the offline copy, waiting photos and typed drafts all go.
async function clearOffline() {
  await clearStaff();
  for (const k of Object.keys(unsent)) delete unsent[k];
}
async function signOutHere() {
  if (Object.keys(localStorage).some((k) => /^sess-/.test(k))) await syncNow();
  const waiting = Object.keys(localStorage).filter((k) => /^sess-/.test(k) && (localDraft(k.slice(5))._dirty || localDraft(k.slice(5))._offStart)).length + (await queuedPhotos()).length;
  if (waiting && !(await ask({ title: "Not sent yet", text: `Some of your work on this phone has not been sent yet (${waiting} ${waiting > 1 ? "sessions or photos" : "session or photo"}). Signing out deletes it from this phone. Wait for signal so it can be sent, or sign out anyway?`, ok: "Sign out anyway", danger: true }))) return;
  await clearOffline();
  signOut();
}
addEventListener("pagehide", () => sendDrafts(true));
document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && sendDrafts(true));
// Before a session page draws: use whichever copy, this device's or the server's, was typed last. A copy left from a session
// that has since closed (signed or cancelled on another device) is dropped. No signal: this device's copy is used.
async function pullDraft(r) {
  let local = localDraft(r.id);
  if (local._sess && local._sess !== r.session?.startedAt && !local._offStart) { dropDraft(r.id); local = {}; }
  if (!r.session || r.session.offline && local._offStart) return;
  let server = null;
  try { ({ draft: server } = await api("/api/typing/load", { id: r.id })); } catch { return draftStatus("offline"); }
  const pick = mergeDraft(local, server, DEVICE);
  if (pick.use === "both") return chooseCopy(r, local, server);
  if (pick.use === "server") putDraft(r.id, { ...pick.data, _base: Date.parse(server.at), _sess: r.session.startedAt, _dirty: false, _clash: false });
  else if (pick.push && hasTyping(local)) { unsent[r.id] = { ...local, _sess: r.session.startedAt }; sendDrafts(); }
  draftStatus(server || pick.push ? "saved" : "", server ? Date.parse(server.at) : 0);
}
// Typed on this phone with no signal while someone changed the same session on another device: both copies are kept
// until the worker picks one. The one not kept stays in the server's draft history (5 versions).
const FIELD = { sum: "What you did together", rdid: "What they did themselves", outcome: "How it went", ostat: "Is it finished?", barriers: "What got in the way", words: "Their words", presented: "How they seemed", home: "Their room", pnote: "Anything new", sg: "Safeguarding", sgnote: "The worry", proof: "Proof", refs: "Referrals and appointments", evid: "Told or seen, no file", wkind: "How their words were written", wtrans: "Translation", loc: "Where", present: "Who was there", live: "In the session" };
const fieldName = (k) => FIELD[k] ?? (/^q(\d)$/.test(k) ? `Answer ${+k.slice(1) + 1}` : /^[nwd](\d)$/.test(k) ? `Next step ${+k.slice(1) + 1} (${{ n: "what", w: "who", d: "when" }[k[0]]})` : k);
const shownValue = (v) => (Array.isArray(v) ? v.map((x) => (x && typeof x === "object" ? x.name ?? [x.kind, x.agency, x.what, x.step, x.status].filter(Boolean).join(", ") : x)).join("; ") : typeof v === "object" && v ? JSON.stringify(v) : String(v ?? ""));
function chooseCopy(r, mine, theirs) {
  const keys = [...new Set([...Object.keys(mine), ...Object.keys(theirs.data)])].filter((k) => !k.startsWith("_") && !["store", "madeFor"].includes(k) && shownValue(mine[k]) !== shownValue(theirs.data[k]));
  app.innerHTML = `<div class="rc-page">${back(r)}${rcHead("", "Two copies of this session")}
  <div class="card warn"><div>While this phone had no signal, this session with ${esc(first(r))} was also changed on another device (${esc(theirs.by)}, ${esc(at(theirs.at))}). Both copies are kept until you choose. Nothing has been overwritten.</div></div>
  <div class="card scroll"><table class="tbl"><tr><th>Question</th><th>On this phone</th><th>Other copy</th></tr>${keys.map((k) => `<tr><td>${esc(fieldName(k))}</td><td>${esc(shownValue(mine[k])) || "<span class=muted>(empty)</span>"}</td><td>${esc(shownValue(theirs.data[k])) || "<span class=muted>(empty)</span>"}</td></tr>`).join("")}</table></div>
  <div class="cta"><button type="button" class="btn" id="keep-mine">Keep this phone's copy</button><button type="button" class="btn ghost" id="keep-theirs">Keep the other copy</button></div></div>`;
  app.querySelector("h1").tabIndex = -1;
  app.querySelector("h1").focus();
  return new Promise((done) => {
    app.querySelector("#keep-mine").onclick = () => { // a new save, so it becomes the latest copy on the server too
      const d = { ...mine, _at: Date.now(), _base: Date.parse(theirs.at), _dirty: true, _clash: false };
      putDraft(r.id, d); delete live[r.id]; unsent[r.id] = d; sendDrafts(); toast("Kept this phone's copy"); done();
    };
    app.querySelector("#keep-theirs").onclick = () => {
      putDraft(r.id, { ...theirs.data, _at: Date.parse(theirs.at), _base: Date.parse(theirs.at), _sess: r.session.startedAt, _dirty: false, _clash: false, _offStart: false });
      delete live[r.id]; delete unsent[r.id]; toast("Kept the other copy"); done();
    };
  });
}
// sessionStart: the open session's start stamp (none on Get ready before the session starts).
// Elaborate on any box the worker writes in their own words (never "What did they say?": their words stay as said).
// A box with a minimum (SESSION_RULES.boxes) also gets its live count of the worker's own words.
const elBtn = (field, kind, label) => `${boxRule(field) ? `<div class="wc" id="wc-${field}" aria-live="polite"></div>` : ""}<div class="row el-row"><button type="button" class="btn ghost sm" data-el="${field}" data-kind="${kind}" data-label="${esc(label)}">Write it out fully</button></div><div class="el-out" id="el-${field}"></div>`;
// Before and after; the worker accepts (or edits) it. Their short note is kept for the record, and the words it adds are counted apart (aiAdded).
// "AI is working": a glowing spark, steps that change as it goes, a bar that keeps moving and a sheen over the
// lines that are coming. It stops by itself once the box is filled with something else.
// facts(): the guided risk assessment's own answers. Sessions leave it out: the server builds SESSION FACTS from the open session.
function wireElaborate(root, id, saved, facts) {
  const $ = (s) => root.querySelector(s);
  // Answered questions fold to one line (the question, a tick and the first words), so the screen stays short. Tap to open.
  const sumUp = (d) => { const t = d.querySelector("textarea")?.value.trim() ?? ""; d.querySelector(".sayq-s").textContent = t ? `✓ ${t.length > 40 ? `${t.slice(0, 40)}…` : t}` : ""; d.classList.toggle("done", !!t); };
  const fold = (out) => { const d = out.closest("details.sayq"); if (d) { sumUp(d); d.open = false; } };
  root.querySelectorAll("details.sayq").forEach((d) => {
    sumUp(d);
    if (d.classList.contains("done")) d.open = false; // a saved draft opens with its answered questions folded
    d.querySelector("textarea").addEventListener("input", () => sumUp(d));
    d.querySelector("textarea").addEventListener("change", () => { sumUp(d); if (d.classList.contains("done") && !d.querySelector(".el-out").innerHTML.trim()) d.open = false; }); // folds when they move on from a filled box
  });
  const said = {}; // each box's quick answers so far: every rewrite gets them all
  const count = (field) => { const out = $(`#wc-${field}`); if (!out) return;
    const ends = saved.aiFrom?.[field], now = $(`#${field}`).value;
    if (saved.aiAdded?.[field] && (!now.trim() || (ends && !ends.some((x) => now.includes(x))))) { delete saved.aiAdded[field]; saved.store?.(); } // the elaborated text was replaced: all the words in it are theirs now
    const x = wordsNote($(`#${field}`).value, saved.aiAdded?.[field], field); out.textContent = x.text; out.classList.toggle("met", x.met); };
  root.querySelectorAll(".wc[id^='wc-']").forEach((o) => count(o.id.slice(3)));
  root.addEventListener("input", (e) => { if (e.target.id && root.querySelector(`#wc-${CSS.escape(e.target.id)}`)) count(e.target.id); });
  const elaborate = async (b) => {
    const field = b.dataset.el, el = $(`#${field}`), out = $(`#el-${field}`), text = el.value.trim();
    if (!text) return;
    aiWorking(out, ["Reading what you typed…", "Keeping their words exactly as said…", "Writing out only your words…", "Checking nothing new was added…"]);
    try {
      const res = await api("/api/elaborate", { id, kind: b.dataset.kind, label: b.dataset.label, text, answers: said[field] ?? [], ...(facts && { facts: facts() }) });
      const asks = quickAsks(res.questions), again = () => wireAsks(out, (a) => { said[field] = [...(said[field] ?? []), ...a]; elaborate(b); });
      if (res.ok && res.after.trim() === text) return (out.innerHTML = `<div class="chg blocked"><div class="muted">Nothing to add from what you typed.${asks ? " Answer a question to add more." : ""}</div>${asks}</div>`), again(); // same words back: no "Use this"
      if (!res.ok) return (out.innerHTML = `<div class="chg blocked"><div class="muted">${/^Not enough/.test(res.reason) ? "" : "Kept your words: the rewrite was not used. "}${esc(res.reason)}</div>${asks}</div>`), again();
      const left = res.removed?.length ? `<details class="el-removed"><summary>${res.removed.length} sentence${res.removed.length > 1 ? "s" : ""} taken out: not in your words</summary><ul>${res.removed.map((x) => `<li><s>${esc(x)}</s></li>`).join("")}</ul></details>` : "";
      out.innerHTML = `<div class="chg"><div><span class="label">You typed</span><div class="muted">${esc(res.before)}</div></div><label class="label" for="ea-${field}">Written out in full (edit if needed)</label>
        <div class="ai-check" role="note"><b>Check every line.</b> ${res.added?.length ? `Words the AI added: <b>${esc(res.added.slice(0, 8).join(", "))}</b>. Are they true?` : "It only used your words."}</div>${left}<textarea id="ea-${field}" rows="${Math.min(10, 3 + Math.round(res.after.length / 90))}" class="big">${esc(res.after)}</textarea>
        <div class="row"><button type="button" class="btn sm" data-acc>Use this</button><button type="button" class="btn ghost sm" data-keep>Keep mine</button></div>${asks}</div>`;
      landed(out);
      again();
      out.querySelector("[data-acc]").onclick = () => {
        const typed = (saved.typed ??= {});
        typed[field] ??= text;
        const added = (saved.aiAdded ??= {});
        const answered = (said[field] ?? []).reduce((n, x) => n + wordCount(x.a), 0); // their answers to its questions are their own words
        added[field] = Math.max(0, (added[field] ?? 0) + wordCount($(`#ea-${field}`).value) - wordCount(text) - answered); // words Elaborate added: never the worker's own
        said[field] = []; // now in the box
        const got = $(`#ea-${field}`).value.trim();
        (saved.aiFrom ??= {})[field] = [got.slice(0, 30), got.slice(-30)]; // its first and last words: both gone means the worker replaced it
        el.value = el.dataset.used = $(`#ea-${field}`).value.trim();
        el.dispatchEvent(new Event("input", { bubbles: true }));
        saved.store();
        out.innerHTML = `<div class="good">✓ Updated. Your short note is kept in the record.</div>`;
        fold(out);
      };
      out.querySelector("[data-keep]").onclick = () => { out.innerHTML = ""; fold(out); };
    } catch (err) { out.innerHTML = troubleHtml(err); wireTrouble(out, { retry: () => elaborate(b), box: el }); }
  };
  root.querySelectorAll("[data-el]").forEach((b) => (b.onclick = () => elaborate(b)));
  root.querySelectorAll("[data-el-all]").forEach((b) => (b.onclick = async () => {
    root.querySelector(`[data-scr="${b.dataset.elAll}"] .el-out`)?.closest("div:not(.el-out)")?.scrollIntoView({ block: "start", behavior: "smooth" }); // the results show under each question, above this button
    for (const x of root.querySelectorAll(`[data-scr="${b.dataset.elAll}"] [data-el]`)) if ($(`#${x.dataset.el}`).value.trim() !== $(`#${x.dataset.el}`).dataset.used) await elaborate(x); // skip parts already elaborated and kept as they are
  }));
}
function keep(id, sessionStart) {
  const k = `sess-${id}`, saved = { ...localDraft(id) };
  live[id] = saved;
  const fill = (data) => app.querySelectorAll("input:not([type=file]), textarea, select").forEach((el) => {
    const key = el.name || el.id, v = data[key];
    if (!key || v == null || key === "ok" || el === document.activeElement) return; // "I have read this note" is always ticked afresh
    if (el.type === "radio") el.checked = v === el.value;
    else if (el.type === "checkbox") el.checked = v.includes(el.value);
    else el.value = v;
  });
  fill(saved);
  // Another tab of this browser typed in the same session: take its typing, so this tab cannot overwrite it with an older copy.
  window.onstorage = (e) => {
    if (e.key !== k || !e.newValue) return;
    const fresh = JSON.parse(e.newValue);
    Object.assign(saved, fresh);
    fill(fresh);
    unsent[id] = saved; // in case that tab was closed before it could send it (the server ignores a copy it already has)
    clearTimeout(sendTimer);
    sendTimer = setTimeout(sendDrafts, 1500);
  };
  saved.store = () => {
    Object.assign(saved, { _at: Date.now(), _where: location.hash, _sess: sessionStart || saved._sess, _dirty: true, ...(offline && { _off: Date.now() }) }); // _off: typed with no signal, at this time on the phone
    localStorage.setItem(k, JSON.stringify(saved));
    unsent[id] = saved;
    draftStatus("saving");
    clearTimeout(sendTimer);
    sendTimer = setTimeout(sendDrafts, 1500);
  };
  app.oninput = app.onchange = (e) => {
    const el = e.target, key = el.name || el.id;
    if (!key || el.type === "file" || key === "ok" || el.closest("[data-nokeep]") || el.dataset.tell) return; // data-tell: a "Tell me" suggestion not checked yet
    saved[key] = el.type === "checkbox" ? [...app.querySelectorAll(`[name="${key}"]:checked`)].map((x) => x.value) : el.value;
    saved.store();
  };
  app.querySelector(".flow-prog")?.insertAdjacentHTML("afterend", `<div class="draft-status muted" id="draft-status" role="status"></div>`);
  if (sessionStart && !saved._sess && hasTyping(saved)) saved.store(); // ticked on Get ready before the session started: send it now
  else draftStatus();
  return saved;
}
// "Draft in progress — continue": for Today and the resident page. Where they left off, when it was last saved.
const draftCard = (r) => (!r.session || r.archived ? "" : `<div class="card draft-card"><div class="row between"><div><b>${r.typingSaved ? "Draft in progress" : "Session started, nothing saved yet"}</b>
  <div class="muted">${r.typingSaved ? `Last saved ${esc(ago(r.typingSaved.at))} by ${esc(r.typingSaved.by)}` : `Started ${esc(at(r.session.startedAt))}${r.session.worker ? ` by ${esc(r.session.worker)}` : ""}`}. Not a note until it is signed.</div>${(() => { const c = signClock(r.session.startedAt, new Date(), r.session.signWithinMins); return c ? `<div class="sign-clock ${c.state}">${esc(c.text)}</div>` : ""; })()}</div>${btn(draftHref(r), "Continue")}</div></div>`);
const choice = (name, value, label, checked) => `<label class="check"><input type="radio" name="${name}" value="${esc(value)}"${checked ? " checked" : ""}><span>${esc(label)}</span></label>`;
const tick = (name, value, checked) => `<label class="check"><input type="checkbox" name="${name}" value="${esc(value)}"${checked ? " checked" : ""}><span>${esc(value)}</span></label>`;
const ADVICE = `<details class="card advice"><summary>Advice: what a good note looks like</summary>
  <div class="label">Before</div><blockquote>Today I made the resident aware of a free training course next week. I explained how attending would help him develop his knowledge and gain a certificate that could strengthen his CV when he feels ready to work. He expressed an interest, so I supported him with registering and agreed to assist him with attending on the day.</blockquote>
  <div class="label">After</div><ul class="advice-list"><li><b>Goal / risk:</b> Employment and education (support plan goal 2).</li><li><b>What we did:</b> Looked at a free one-day training course together; helped Resident A register online.</li>
  <li><b>What came out of it:</b> Registered for the course on Tue 24 Nov (confirmation email screenshot saved to Proofs).</li><li><b>What changed:</b> Resident A said: "I want more certificates for my CV."</li>
  <li><b>Next step:</b> Attend the course Mon 30 Nov; worker to drop off and collect. Next session: talk about how it went and add the certificate to the CV.</li></ul>
  <div class="muted">Short lines, not a story. Their words in quotes. Proof. A next step with a date and who does it. Turn "could improve his prospects" into something you can check: "Registered by Fri; certificate on file by the end of the month".</div></details>`;
// Tap a term to see what it means: for new starters and cover workers. The words and the click handler are in words.js.
const term = explain;
// Tap to add common words; the worker finishes the sentence with the details (names, dates, reference numbers).
const DID_CHIPS = ["Read a letter together", "Made a phone call together", "Filled in a form together", "Did the budget together", "Asked how they are doing", "Looked at the support plan goals"];
const RDID_CHIPS = ["Made the call", "Filled in the form", "Brought the letter", "Checked their bank app", "Came to the office", "Listened, nothing more this time"];
const OUT_CHIPS = ["Form sent", "Appointment booked", "Registered", "Bill paid", "Nothing changed yet"];
const NO_WORDS = [["They declined", "declined"], ["I did not ask", "not asked"], ["They could not answer", "unable to answer"]]; // the reasons the note knows (NOT_SAID, timeline.js)
const tapChips = (field, list) => `<div class="chips tap" role="group" aria-label="Tap to add">${list.map((x) => `<button type="button" class="chip" data-for="${field}" data-chip="${esc(x)}">+ ${esc(x)}</button>`).join("")}</div>`;
const deadline = (sess) => new Date(Date.parse(sess.startedAt) + TIMING.lateEntryHours * 36e5);

// Danger words in a late entry or a typed-up paper sheet: the session's red card, before it saves.
const worryBox = (r, box, el) => { const t = app.querySelector(box), w = worryCard(app.querySelector(el), { text: () => t.value.trim(), r, api, toast }); t.addEventListener("change", w.check); return w; };
// After 48 hours the normal note is closed: only a LATE ENTRY with a reason.
function lateSession(r) {
  const sess = r.session;
  app.innerHTML = `<div class="rc-page">${back(r)}${rcHead("", "Late entry")}
  <div class="card warn"><div class="label">Over 48 hours</div><div>The session with ${esc(first(r))} started ${esc(at(sess.startedAt))}. The normal note had to be written by ${esc(at(deadline(sess)))}, so it can no longer be written.</div>
    <div class="muted">Record it as a LATE ENTRY instead. It is dated today, with your name and the reason it is late. Write only what you remember for sure.</div></div>
  <form class="card" id="ls"><label for="ls-text">What happened in the session</label><textarea id="ls-text" rows="4"></textarea><div id="ls-sg" aria-live="polite"></div>
    <label for="ls-why">Why is it late?</label><input id="ls-why" placeholder="e.g. Off sick on Thursday and Friday">
    <label for="ls-who">Your name</label><input id="ls-who" value="${esc(sess.worker || r.worker)}">
    <button class="btn">Save late entry</button></form></div>`;
  const typed = localDraft(r.id), useIt = hasTyping(typed) && lateText(typed, r.prep?.questions ?? []);
  if (useIt) {
    app.querySelector("#ls").insertAdjacentHTML("afterbegin", `<div class="card soft-ask"><div><b>There is a draft from this session</b> <span class="muted">(last typed ${esc(ago(typed._at))})</span></div><div class="muted">Put it in the box below, then check every line and change anything you are not sure of.</div><button type="button" class="btn ghost sm" id="ls-use">Use this draft for the LATE ENTRY</button></div>`);
    app.querySelector("#ls-use").onclick = () => { app.querySelector("#ls-text").value = useIt; app.querySelector("#ls-text").focus(); };
  }
  const lsWorry = worryBox(r, "#ls-text", "#ls-sg");
  app.querySelector("#ls").onsubmit = async (e) => {
    e.preventDefault();
    if (lsWorry.hold()) return;
    const v = (q) => app.querySelector(q).value;
    try { await api("/api/late-session", { id: r.id, text: v("#ls-text"), reason: v("#ls-why"), author: v("#ls-who") }); dropDraft(r.id); location.hash = `#/residents/${r.id}/sessions`; } catch (err) { fail(err); }
  };
}

// Opens the session on the server, which stamps the start (once: starting again keeps the first stamp).
async function startSession(r) {
  if (r.session) return r;
  const id = r.id, d = localDraft(id);
  try {
    if (offline) throw Object.assign(new Error(NEEDS_SIGNAL), { offline: true });
    await api("/api/start", { id, worker: user().name, ...(d._offStart && { startedAt: d._sess }) }); await load(); r = find(id);
  } catch (e) { // no signal: the session starts on this phone, stamped now, and is opened on the server when the signal is back
    if (!e.offline) throw e;
    r.session = { date: isoToday(), startedAt: new Date().toISOString(), worker: user().name, offline: true };
    putDraft(id, { ...d, _sess: r.session.startedAt, _offStart: true, _at: Date.now(), _off: Date.now(), _dirty: true });
  }
  return r;
}
// Proof photos into this session's draft (proofFiles): server-stamped, or kept on the phone with no signal and sent later.
// step: the step on screen when it was taken, picked for the worker and easy to change (taps.js).
async function addProofs(id, files, saved, by, risk, step = "") {
  for (const f of files) {
    try {
      if (offline) throw Object.assign(new Error(NEEDS_SIGNAL), { offline: true });
      const pr = await api("/api/proofs", { id, name: f.name, type: f.type, data: await readFile(f), by, risk });
      (saved.proofFiles ??= []).push({ name: pr.name, file: pr.file, ...(step && { step }) });
      saved.store();
    } catch (err) {
      if (!err.offline) { fail(err); continue; }
      // No signal: the photo waits on this phone with the time it was taken, and is sent when the signal is back.
      const takenAt = Date.now(), key = `${id}-${takenAt}-${f.name}`;
      try { await queuePhoto({ key, id, name: f.name, type: f.type, data: await readFile(f), takenAt, risk }); (saved.proofQueued ??= []).push({ key, name: f.name, takenAt, ...(step && { step }) }); saved.store(); } catch { fail(new Error(`${f.name} could not be kept on this phone. Is it full?`)); }
    }
  }
}

// In the session: the full-screen screen used WITH the resident (liveview.js). The server stamps the start; every tap goes in
// the session draft, so "Write it up now" opens the write-up below already started.
const guidesReady = new Set(); addEventListener("guide-ready", (e) => guidesReady.add(e.detail));
async function liveSession(id, tab = "") {
  await load();
  let r = find(id);
  await pullDraft(r);
  await loadShared(r);
  if (!canGoLive(r.session)) return lateSession(r); // the 48-hour rule: a LATE ENTRY, never this screen
  if (!r.prep) return (location.hash = `#/prep/${id}`);
  r = await startSession(r);
  let onCall = "", liveTranscript = false;
  try { const set = await api("/api/settings"); onCall = set.onCall ?? ""; liveTranscript = !!set.liveTranscript; } catch {}
  fitDraft(r);
  const saved = keep(id, r.session.startedAt), me = user().name || r.worker;
  livePage(app, { r, saved, open: openNow(r), first: first(r), me, liveTranscript, stage: stageForTab("live", tab, saved.stage), questions: readyQuestions(openItems(r), r.prep.questions, ASK_MAX, first(r)), more: moreQuestions(openItems(r), r.prep.questions, first(r)), onCall, api, toast, draftStatus, offline: () => offline,
    // Started before the AI had written this visit's steps: they take over from the standard ones as the first step opens, never after one is begun.
    newSteps: () => !r.prep.guide && guidesReady.has(id) && !offline && !stepsBegun(saved.live), reopen: () => { history.replaceState(null, "", `#/live/${id}`); route(); },
    photo: (files, step = "") => addProofs(id, files, saved, me, "", step), writeUp: () => { sendDrafts(); location.hash = `#/session/${id}/tell`; } });
}

async function session(id, step = "") {
  await load();
  let r = find(id);
  await pullDraft(r);
  await loadShared(r);
  const p = r.prep;
  if (r.session && !canWriteNote(r.session.startedAt)) return lateSession(r);
  if (!p) return (location.hash = `#/prep/${id}`);
  r = await startSession(r);
  fitDraft(r);
  const first = r.name.split(" ")[0], carried = openNow(r), sess = r.session, after = daysBetween(sess.date, isoToday());
  const tf = todayFocus(r), focus = tf.title.toLowerCase(), mainRisk = r.risks.find((k) => k.name === tf.risk) ?? r.risks.find((k) => focus.includes(k.name.split(" ")[0].toLowerCase().replace(/s$/, "")));
  const fw = new Set(focus.match(/[a-z]{4,}/g) ?? []), nearFocus = (g) => g.trim().toLowerCase() === focus.trim() || (g.toLowerCase().match(/[a-z]{4,}/g) ?? []).filter((w) => fw.has(w)).length >= 3; // today's focus is this goal
  const goals = goalsOf(r), goalRisk = (g) => r.goals?.find((x) => x.text === g)?.risk, qs = readyQuestions(carried, p.questions, ASK_MAX, first); // the same questions as Get ready and the session screen
  // Defaults the worker can change: start = when they pressed Start, length = time since (one visit's worth), place = last session's.
  const sinceMin = (Date.now() - Date.parse(sess.startedAt)) / 6e4, defStart = sess.date === isoToday() ? new Date(sess.startedAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "";
  const defLen = sinceMin >= 10 && sinceMin <= 105 ? String([15, 30, 45, 60, 90].reduce((a, b) => (Math.abs(b - sinceMin) < Math.abs(a - sinceMin) ? b : a))) : "";
  const lastLoc = (r.notes.filter((n) => n.location).at(-1)?.location ?? "").split(/;\s*|, then /)[0]; // one place: older notes may list several
  const timeRow = (k) => `<div class="time-row"><label class="sr" for="ta${k}">Activity ${k + 1}</label><input id="ta${k}" placeholder="Activity ${k + 1}"><label class="sr" for="tm${k}">Minutes</label><select id="tm${k}"><option value="">Minutes</option>${[...new Set([...Array.from({ length: 24 }, (_, n) => 5 * (n + 1)), +lv[`tm${k}`] || 5])].sort((a, b) => a - b).map((m) => `<option value="${m}">${m} min</option>`).join("")}</select></div>`; // 5-minute steps, so a suggested split (40 / 10 / 10) fits
  // The type picked on "Add a record" goes into this visit's draft once, so it never sticks to the next visit.
  const typePicked = sessionStorage.getItem(`rmsType:${id}`);
  if (typePicked) { sessionStorage.removeItem(`rmsType:${id}`); const d = localDraft(id); d.stype ??= typePicked; putDraft(id, d); }
  const defType = r.prep?.choice?.type === "appt" ? "Appointment" : "Support";
  const defMode = SESSION_MODES[0], me = user().name || r.worker;
  const mic = `<div class="mic muted">${icon("info", 16)} Talk instead of typing: tap the microphone on your keyboard.</div>`;
  // From In the session (live.js): not-today and refused steps, offered as barriers and next steps to accept; the worker's own notes to look at.
  const lv = localDraft(id), told = String(lv.tell ?? lv.live?.tell ?? "").trim(), fromLive = lv.liveSuggest ?? { barriers: [], next: [] }, liveNotes = (lv.live?.caps ?? []).filter((c) => c.k === "note");
  const stepTitles = liveSteps(p).map((x) => x.title); // this visit's steps, for what a photo or file helps show
  // Services already on this person's file: today's guide, then who they were referred to before.
  const agencies = [...new Set([...(p.guide?.services ?? []).map((x) => x.name), ...r.notes.flatMap((n) => (n.actions ?? []).filter((x) => x.ref).map((x) => x.agency)).reverse()].filter(Boolean))].slice(0, 6);
  // One question per screen. Each screen's answer goes into the same fields as before, so the note, drafts and checks are unchanged.
  // Under each heading: why this step matters and what to do, in plain words.
  const INFO = Object.fromEntries(Object.keys(STEP_INFO).filter((k) => k !== "next" && k !== "sign").map((k) => { const x = stepInfo(k, esc(first)); return [k, [x.why, x.todo]]; })); // shared with the assistant (pagectx.js)
  // One page: each part is a box showing one line, opening to check or change it. Filled in from the session screen.
  const TITLE = { did: "What we did", rdid: `What ${esc(first)} did themselves`, how: "How it went", say: `${esc(first)}'s words`, seem: `How ${esc(first)} seemed, and their home`, safe: "Safeguarding", proof: "Proof", next: "Next steps", check: "Times, place and what you worked on" };
  const HINT = partHints(first);
  const scr = (k, q, body) => `<details class="card wu-sec" data-scr="${k}"><summary><span class="wu-head"><b>${TITLE[k]}</b><span class="wu-hint muted">${esc(HINT[k])}</span><span class="wu-prev muted" data-prev></span><span class="wu-need" data-need></span></span><span class="wu-state" data-state></span></summary>
    <div class="stack wu-body"><div class="wu-q">${q}</div>${INFO[k] ? `<details class="scr-info"><summary>Why and what to do</summary><div><b>Why:</b> ${INFO[k][0]}</div><div><b>What to do:</b> ${INFO[k][1]}</div></details>` : ""}<div class="coach" role="note" hidden></div>${body}</div></details>`;
  const stage = stageForTab("session", step, lv.stage), sctx = { first, focus: tf.title, me };
  // Laid out as the approved mockup (mockups/redesign/writeup.html): Back, who and Saved; Tell me, Check, Sign; the title. The 8-stage bar and How this works are under More at the bottom.
  app.innerHTML = `<div class="vs-fm"><a class="vs-fm-back" href="${lv.live ? `#/live/${id}/felt` : `#/prep/${id}`}">${icon("back")}<span>Back</span></a><div class="vs-fm-who"><b>${esc(r.name)}</b><span>Write-up · ${esc(new Date(sess.date).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }))}</span></div><div class="vs-fm-saved" id="vs-fm-saved"></div></div>
  <div class="vs-tline">${visitLine({ m: Math.max(0, Math.round((Date.now() - Date.parse(sess.startedAt)) / 6e4)), start: sess.startedAt, cur: "write", total: sess.signWithinMins || 90 })}</div>
  <ol class="vs-wsteps" id="vs-wsteps" aria-label="Write-up steps"></ol>
  <h1 tabindex="-1" id="wu-h">${STAGES[stageAt(stage)].title}</h1>
  <p class="vs-lede" data-stage-part="tell">${told ? "Your recap from the visit is in. Fill what's still needed, then write the note." : "Say or type what happened, in your own words. I'll sort it into the parts of the note."}</p>
  <ol class="wr-path" id="wr-path" data-stage-part="tell" aria-label="What to do, in order"></ol>
  <div data-stage-part="tell">${told ? `<details class="vs-told"><summary>${icon("check", 18)}<span>${lv.tellDraft ? "Your recap, drafted from the visit" : "Your recap from the visit"}</span><span class="muted">Check or change it</span></summary>${tellCard({ first })}</details>` : tellCard({ first })}
  <div class="card left-card" id="left" aria-live="polite" data-nokeep></div></div>
  <div id="wu-form" class="stack" data-stage-part="tell">
  ${sess.worker && sess.worker !== user().name ? `<div class="card warn"><div class="label">Picking up</div><div>${esc(sess.worker)} started this session ${esc(at(sess.startedAt))}. Anything they typed was saved as a draft and is filled in below: check it with them if you can, and write only what you know. The note goes under the name you give at the end.</div></div>` : ""}
  <div id="wu-secs" class="stack">${GROUPS.map(([name], g) => `<section class="card wu-group" data-group="${g}" aria-labelledby="wg${g}"><div class="wg-head"><h2 id="wg${g}">${name}</h2><span class="wu-state" data-gstate></span></div>
    <ul class="left-list gap-list wg-asks" data-nokeep></ul><div class="stack wg-now"></div>
    <div class="wg-ok" hidden><button type="button" class="btn" data-sec-ok="${g}">This section is right</button><div class="muted">Filled in from what you said. Open any box to change it first.</div></div>
    <details class="wg-done"><summary>See what's done (<span data-n></span>)</summary><div class="stack"></div></details>
    <details class="wg-opt"><summary>Add more (optional) (<span data-n></span>)</summary><div class="stack"></div></details></section>`).join("")}</div>
  <div class="cta wr-cta"><button class="btn big-btn" id="go">Write my note</button></div>
  <div id="wr-prog" class="card wr-prog" hidden><progress max="3" value="0" aria-label="Writing your note"></progress><div class="muted" role="status" id="wr-say"></div><div id="wr-review"></div></div>
  <div id="wu-parts" hidden>
  ${scr("did", "What did you do together?", `<div class="muted">Step by step: calls, forms, referrals, reference numbers. Tap to add, then add the details.</div>${tapChips("sum", DID_CHIPS)}
    <label class="sr" for="sum">What you did together</label><textarea id="sum" rows="6" class="big"></textarea>${mic}${elBtn("sum", "did", "What you did")}
    ${liveNotes.length ? `<div class="card soft"><div class="label">Your notes from the session</div><div class="chips tap">${liveNotes.map((c) => `<button type="button" class="chip" data-chip="${esc(c.text)}" data-for="sum">+ ${esc(c.text)}</button>`).join("")}</div><div class="muted">Tap one to put it in the note. Any you leave out are shown before you sign.</div></div>` : ""}
    <div class="card part" role="group" aria-labelledby="t-refs"><h2 id="t-refs">Referrals and appointments <span class="muted">(optional)</span></h2><div class="muted">Add each one with taps. One still waiting comes back at the next visit.</div><div data-refs></div>
      <div class="label" id="t-rk">What is it?</div><div class="choices" role="group" aria-labelledby="t-rk">${Object.keys(REF_KINDS).map((k) => choice("refkind", k, k)).join("")}</div>
      <label for="refag">Who with?</label>${agencies.length ? `<div class="chips tap" role="group" aria-label="Services on file">${agencies.map((x) => `<button type="button" class="chip" data-agency="${esc(x)}">${esc(x)}</button>`).join("")}</div>` : ""}<input id="refag" maxlength="80" placeholder="e.g. Job Centre">
      <div class="label" id="t-rs">How does it stand?</div><div class="choices" role="group" aria-labelledby="t-rs">${Object.entries(REF_STATUS).map(([k, w]) => choice("refst", k, w)).join("")}</div>
      <button type="button" class="btn ghost" id="ref-add">Add this one</button><div class="muted" id="ref-msg" role="status"></div>
      <details class="add-more" data-more="linked"><summary>Type it instead (optional)</summary><label for="linked">Anything else about them: one per line, with the date sent and any reference</label><textarea id="linked" rows="2"></textarea></details></div>
`)}
  ${scr("rdid", `What did ${esc(first)} do themselves?`, `${tapChips("rdid", RDID_CHIPS)}<label class="sr" for="rdid">What they did themselves</label><textarea id="rdid" rows="3" class="big"></textarea>${mic}${elBtn("rdid", "resident", "What they did themselves")}`)}
  ${scr("how", "How did it go?", `<div class="muted">Something you can check: "Registered for the course", not "could help".</div>${tapChips("outcome", OUT_CHIPS)}
    <label class="sr" for="outcome">What came out of it</label><textarea id="outcome" rows="3" class="big"></textarea>${elBtn("outcome", "outcome", "What came out of it")}
    <div role="group" aria-labelledby="t-ostat"><div class="label" id="t-ostat">Is it finished?</div><div class="choices">${choice("ostat", "Outcome achieved", "Yes, done")}${choice("ostat", "In progress", "Still going")}</div></div>
    <label class="label" for="barriers">Did anything get in the way?</label>${lv.notDone ? `<div class="muted">From the session: ${esc(lv.notDone)}. The note says this under what got in the way, or what's next.</div>` : ""}${fromLive.barriers.length ? `<div class="muted">From the session: tap to add</div>${tapChips("barriers", fromLive.barriers)}` : ""}${tapChips("barriers", ["None", "Missed appointment", "No phone credit", "Agency did not answer", "Not ready yet"])}<textarea id="barriers" rows="2"></textarea>${elBtn("barriers", "barriers", "What got in the way")}`)}
  ${scr("say", `What did ${esc(first)} say?`, `${qs.map((q, i) => `<details class="sayq" open><summary><span class="grow">${i + 1}. ${esc(q.text)}</span><span class="sayq-s" aria-hidden="true"></span></summary>
      <label class="sr" for="q${i}">${esc(q.text)}</label><textarea id="q${i}" rows="2" class="big" placeholder="Put ${esc(first)}'s exact words in quotes."></textarea>
      <button type="button" hidden data-el="q${i}" data-kind="answer" data-label="${esc(q.text)}"></button><div class="el-out" id="el-q${i}"></div></details>`).join("")}
    <button type="button" class="btn ghost sm" data-el-all="say">Write my answers out fully</button><div class="muted">Each answer is written out under its own question. Check each one, then press Use this or Keep mine.</div>
    <div class="card part"><label for="words"><h2>Their words for the note</h2></label>
    <div class="choices" role="group" aria-label="What will you write down?">${Object.entries(WORD_KINDS).map(([k, w]) => choice("wkind", k, w, k === "quote")).join("")}</div>
    <div class="muted" id="wk-help" role="status"></div>
    <div id="wk-box"><div class="chips tap" id="quotes"></div><textarea id="words" rows="2" class="big"></textarea>
      <details class="add-more" id="wk-tr"><summary>Not in English? Add a translation (optional)</summary><label for="wtrans">Translation</label><textarea id="wtrans" rows="2"></textarea><div class="muted">Keep their own words in the box above. This one is labelled “Translation” in the note, never shown as a quote.</div></details></div>
    <div id="wk-none" class="choices" role="group" aria-label="Why is there no quote?" hidden>${NO_WORDS.map(([w, k]) => choice("wnone", k, w)).join("")}</div></div>
    <div class="card part"><label for="well"><h2>What's going well</h2></label><div class="muted">${esc(first)}'s answer to “${esc(strengthsQ(r.notes.length > 0))}”, word for word. It goes in the note under What changed.</div><textarea id="well" rows="2" class="big"></textarea></div>
    <details class="add-more" data-more="agreed" data-no-boxai><summary>What matters to ${esc(first)} (optional)</summary><div class="stack"><label for="matters">What matters to me</label><textarea id="matters" rows="2" maxlength="500" placeholder="${esc(first)}'s own words"></textarea><label for="helped">What would tell me it helped</label><textarea id="helped" rows="2" maxlength="500" placeholder="e.g. I cooked at home twice"></textarea></div></details>
    <details class="add-more" data-more="others" data-no-boxai><summary>Someone else's view (optional)</summary><div class="stack" id="wu-others"></div></details>${mic}`)}
  ${scr("seem", `How did ${esc(first)} seem today?`, `<div class="choices">${PRESENTED.map((x) => tick("presented", x)).join("")}</div>
    <label class="label" for="home">Their room</label>${tapChips("home", ["Clean and tidy", "Needs attention", "Not seen today"])}<textarea id="home" rows="2"></textarea>${elBtn("home", "home", "Their room")}
    <details><summary>Anything new or different? (optional)</summary><label for="pnote">One line</label><textarea id="pnote" rows="2" placeholder="e.g. new job interview on Monday"></textarea>${elBtn("pnote", "seemed", "How they seemed")}</details>
    <details class="add-more" data-more="felt"><summary>Add more (optional): how ${esc(first)} felt it went</summary><div class="card part" role="group" aria-labelledby="t-felt"><div class="label" id="t-felt">How ${esc(first)} felt it went <span class="muted">(their view, optional)</span></div><div class="muted">“How did today feel for you?” Your view is above; theirs goes beside it in the note.</div>
      <div class="choices">${Object.entries(FELT).map(([k, w]) => choice("felt", k, w).replace("<span>", `<span>${FACE[k]} `)).join("")}</div>
      <label for="feltw">In their own words</label><textarea id="feltw" rows="2" placeholder="Exactly as ${esc(first)} said it"></textarea></div></details>`)}
  ${scr("safe", "Any safeguarding worries today?", `<div class="muted">For ${esc(first)} or anyone else. ${term("Safeguarding", "What counts?")}</div>
    <div class="choices big-choices">${choice("sg", "none", "No worries")}${choice("sg", "concern", "Yes, I'm worried")}</div>
    <div id="sg-more" hidden><label for="sgnote">What is the worry?</label><textarea id="sgnote" rows="2"></textarea>${elBtn("sgnote", "safeguarding", "The safeguarding worry")}<div class="alert">Follow the safeguarding procedure now and tell your manager or on-call. In an emergency call 999.</div></div>`)}
  ${scr("proof", "Any proof? Take a photo", `<div class="muted">A letter, a screenshot, a certificate. Without proof the session counts as talk only. ${term("Talk only", "What does talk only mean?")}</div>
    <label class="btn cam big-btn">${icon("camera", 20)} Take a photo<input type="file" id="cam" accept="image/*" capture="environment" class="sr"></label>
    <div id="cam-list" class="stack"></div><span class="pill AMBER" id="talk" hidden>Talk only</span>
    <label for="proof">Or say what proof there is and where</label><input id="proof" placeholder="e.g. confirmation email in Proofs">
    <button type="button" class="btn ghost" id="no-proof">No proof today</button>
    <details class="add-more" data-more="evid"><summary>No photo or file? Say how you know (optional)</summary><div class="stack"><div class="muted">This goes in the note, but it is not proof: with no photo or file the visit still counts as talk only.</div><div data-evids></div>
      <div class="label" id="t-ek">How do you know?</div><div class="choices" role="group" aria-labelledby="t-ek">${Object.entries(EVID_KINDS).map(([k, w]) => choice("evkind", k, w(first))).join("")}</div>
      <div class="label" id="t-es">Which step was it?</div><div class="choices" role="group" aria-labelledby="t-es">${stepTitles.map((x) => choice("evstep", x, x)).join("")}</div>
      <label for="evwhat">What was it? A few words (optional)</label><input id="evwhat" maxlength="200" placeholder="e.g. The appointment letter on the table">
      <button type="button" class="btn ghost" id="ev-add">Add this one</button><div class="muted" id="ev-msg" role="status"></div></div></details>`)}
  ${scr("next", "What happens next?", `<div class="ns-intro"><p>Agree 1 to 3 next steps (5 at most) with ${esc(first)} before you leave. Each one says <b>what</b> will happen, <b>who</b> does it and <b>by when</b>.</p>
      <p class="muted">They show on Get ready next time, so whoever visits next can check they happened. Open ones carry forward until they're done or dropped with a reason.</p>
      <div class="ns-eg"><span class="pill GREEN">Clear</span> "${esc(first)} to book a GP appointment by Fri and bring the letter next visit."<br><span class="pill AMBER">Too vague</span> "Support with health."</div>
      <div class="muted">Ideas from what you typed are below: tap one to add it, then change who or when if you need to.</div></div>
    <div class="chips tap ns-ideas" id="ns-ideas" aria-live="polite"></div>
    ${NS.map((i) => `<div class="ns-step" data-ns="${i}" hidden><div class="row between"><label class="ns-num" for="n${i}"><span aria-hidden="true">${i + 1}</span>Next step ${i + 1}</label><button type="button" class="btn ghost sm" data-ns-del="${i}">Remove</button></div>
      <textarea id="n${i}" rows="2" placeholder="What will happen, and what will show it's done (e.g. a letter or screenshot)"></textarea>${elBtn(`n${i}`, "step", `Next step ${i + 1}`)}
      <div class="ns-grid"><div><div class="label" id="wl${i}">Who does it</div><div class="chips tap" role="group" aria-labelledby="wl${i}">${[[first, first], ["Me", me], ["Both", `${first} and ${me}`]].map(([l, val]) => `<button type="button" class="chip dp-chip" data-who="${i}" data-v="${esc(val)}" aria-pressed="false">${esc(l)}</button>`).join("")}<button type="button" class="chip dp-chip" data-who-other="${i}" aria-pressed="false">Someone else…</button></div>
      <input id="w${i}" aria-labelledby="wl${i}" placeholder="Name or agency, e.g. Job Centre"></div>
      <div>${dateField({ id: `d${i}`, label: "By when", chips: stepChips(r, sess.date), other: "Pick a date…", rule: notPast, marks: calMarks(r) })}</div></div>
      <details class="add-more" data-more="idea${i}"><summary>Add more (optional): whose idea, how big a step</summary><div class="ns-idea-pick" role="group" aria-labelledby="il${i}"><div class="label" id="il${i}">Whose idea?</div><div class="choices">${Object.entries(IDEAS).map(([k, w]) => choice(`i${i}`, k, k === "theirs" ? `${first}'s idea` : w, false)).join("")}</div></div>
      <div class="ns-idea-pick" role="group" aria-labelledby="zl${i}"><div class="label" id="zl${i}">How big a step? <span class="muted">(optional)</span></div><div class="choices">${Object.entries(SIZES).map(([k, w]) => choice(`z${i}`, k, w, false)).join("")}</div></div></details></div>`).join("")}`)}
  ${scr("check", "Times, length, mode, place and what you worked on. Already filled in: change anything that's wrong.", `
    <div class="card"><div class="label">The visit</div><div id="visit-sum"></div><div class="muted" id="when-words" aria-live="polite"></div>
      <details id="visit-more"><summary>Change</summary><div class="stack">
      ${dateField({ id: "sdate", label: "Session date", value: sess.date, chips: dayChips(), rule: sessionRule, marks: calMarks(r) })}
      ${timeField({ id: "start", label: "Start time", value: defStart, chips: prefTimes(r.preferences), now: roundTo5() })}
      ${lengthField({ id: "len", label: "Length", value: defLen })}<input type="hidden" id="end">
      <div role="group" aria-labelledby="t-stype"><div class="label" id="t-stype">What kind of support ${explain("RMS")}</div><div class="choices">${SUPPORT_TYPES.filter((t) => t.form === "session").map((t) => choice("stype", t.name, t.name, t.name === defType)).join("")}</div></div>
      <div role="group" aria-labelledby="t-how"><div class="label" id="t-how">How you met</div><div class="choices">${SESSION_MODES.map((x) => choice("how", x, x, x === defMode)).join("")}</div></div>
      <label for="loc">Where</label>${tapChips("loc", MET_AT)}<input id="loc" placeholder="e.g. resident's room" value="${esc(lastLoc)}">
      <details id="loc-also"><summary>Also somewhere else</summary><label for="loc2">Where did the visit move to?</label><input id="loc2" placeholder="e.g. the GP surgery"></details>
      <label for="present">Who was there</label><input id="present" value="${esc(`${first} and ${me}`)}">
      <label for="interp">Interpreter's name (if used)</label><input id="interp">
      <div class="label">Time on each part</div><div class="muted">Filled in from the length. Change it if you split the time.</div>${timeRow(0)}${timeRow(1)}${timeRow(2)}</div></details></div>
    <div class="card" role="group" aria-labelledby="t-risk"><div class="label" id="t-risk">Worked on</div> ${term("risk", `What is ${codeOr("risk", r)}?`)}<div class="choices">${r.risks.map((k) => tick("risk", k.name, k === mainRisk)).join("")}</div>
      ${goals.length ? `<div class="label">Support plan goals</div> ${term("plan", `What is ${codeOr("plan", r)}?`)}<div class="choices">${goals.map((g) => tick("goal", g, tf.custom ? g === tf.goal || (mainRisk && goalRisk(g) === mainRisk.name) : (mainRisk && goalRisk(g) === mainRisk.name) || nearFocus(g))).join("")}${tick("goalnone", NO_GOAL)}</div>` : ""}</div>
    <details class="card"><summary>More (optional)</summary>
      <div class="muted">The questions RMS asks. Answer any that came up.</div>${RMS_PROMPTS.map(([k, q]) => `<label for="rp-${k}">${esc(q)}</label><input id="rp-${k}">`).join("")}
      <div><label for="title">Session title</label><input id="title" placeholder="Left blank, the outcome is used"></div>
      <label for="acts">Actions done today (one per line)</label><textarea id="acts" rows="2"></textarea>
      <div><label for="who">Your name (the note goes under it)</label><input id="who" value="${esc(me)}"></div></details>
    <details class="card cancel-sess"><summary>Started this session by mistake?</summary>
    <form id="cancel-form" class="stack"><div class="muted">Cancelling closes it without a note. It is logged with your name and the reason, and is never deleted. If the visit was planned but did not happen, <a href="#/attempt/${r.id}">record a missed visit</a> instead.</div>
      <label for="c-why">Why cancel it?</label><input id="c-why" placeholder="e.g. Opened the wrong resident">
      <label for="c-who">Your name</label><input id="c-who" value="${esc(me)}">
      <button class="btn ghost">Cancel this session</button></form></details>
`)}
  </div></div>
  <div data-stage-part="check"><div class="card full-card" id="full" aria-live="polite" hidden></div><div class="card muted" id="no-note">Tap Write my note first: it's at the bottom of Tell me and fill the gaps. <a href="#/session/${esc(id)}/tell">Go back</a></div></div>
  <div id="sign-host"></div>
  <div class="cta st-nav" id="st-nav"></div>
  <details class="card vs-wmore"><summary>More: how this works, and all 8 stages</summary>${flowBar(stage, lv.live ? `#/live/${id}/felt` : `#/prep/${id}`, id)}
  <div id="wu-heads">${["tell", "check", "sign"].map((k) => `<div data-stage-part="${k}">${stageHeadHtml(k, sctx)}</div>`).join("")}</div></details>`;
  const saved = keep(id, sess.startedAt), v = (s) => app.querySelector(s).value.trim(), $ = (s) => app.querySelector(s);
  { const ds = $("#draft-status"); if (ds) $("#vs-fm-saved").append(ds); } // Saved sits top right, as in the mockup
  $("#loc-also").open = !!v("#loc2");
  // The parts in the note's order, in 3 sections (the boxes and their ids are unchanged). placeParts puts each where it belongs.
  const groupOf = Object.fromEntries(GROUPS.flatMap(([, ks], g) => ks.map((k) => [k, g]))), secEl = (g) => $(`.wu-group[data-group="${g}"]`);
  for (const k of PARTS) secEl(groupOf[k]).querySelector(".wg-now").append($(`[data-scr="${k}"]`));
  $("#wu-parts").remove();
  const ticked = (name) => [...app.querySelectorAll(`[name="${name}"]:checked`)].map((x) => x.value);
  const drawProof = () => {
    const files = saved.proofFiles ?? [], queued = saved.proofQueued ?? [];
    $("#cam-list").innerHTML = files.map((f) => `<div class="good">✓ ${esc(f.name)} saved to Proofs</div>${tagsHtml(f, stepTitles, esc)}`).join("")
      + queued.map((f) => `<div class="muted">Kept on this phone: ${esc(f.name)}, taken ${esc(at(f.takenAt))}. It sends when you have signal.</div>${tagsHtml(f, stepTitles, esc)}`).join("");
    wireTags($("#cam-list"), saved, () => $("[data-evids]").dispatchEvent(new Event("change", { bubbles: true }))); // a change here means the note is written again
    $("#talk").hidden = !!(files.length || queued.length || v("#proof"));
  };
  $("#proof").addEventListener("input", drawProof);
  $("#cam").onchange = async (e) => {
    for (const f of e.target.files) $("#cam-list").insertAdjacentHTML("beforeend", `<div class="muted" data-up>Uploading ${esc(f.name)}…</div>`);
    await addProofs(id, [...e.target.files], saved, v("#who"), ticked("risk")[0] || "");
    e.target.value = "";
    drawProof();
    drawLeft(); // the upload finishes after the change event, so tick the Proof part off here
  };
  drawProof();
  app.querySelectorAll("[data-chip]").forEach((b) => (b.onclick = () => {
    const el = $(`#${b.dataset.for}`), add = b.dataset.chip;
    if (b.dataset.for === "loc") { el.value = add; el.dispatchEvent(new Event("input", { bubbles: true })); return el.focus(); } // one place: a tap picks it
    if (el.value.split(/[.;]\s*/).map((x) => x.trim()).includes(add)) return el.focus(); // tapped twice: don't add it again
    el.value = el.value.trim() ? `${el.value.trim().replace(/[.;]?$/, el.tagName === "INPUT" ? ";" : ".")} ${add}` : add;
    el.dispatchEvent(new Event("input", { bubbles: true })); // keep() saves it
    el.focus();
  }));
  // Quote picker: their answers (quoted parts first) become one-tap choices for "in their words".
  const drawQuotes = () => {
    const picks = [...new Set(qs.flatMap((q, i) => { return [...v(`#q${i}`).matchAll(/"([^"]+)"|“([^”]+)”/g)].map((m) => m[1] ?? m[2]); }))].slice(0, 6); // only what was typed in quotes: never the worker's paraphrase
    $("#quotes").innerHTML = picks.length ? "" : `<span class="muted">No quotes in the answers yet.</span>`;
    $("#quotes").innerHTML += picks.map((x) => `<button type="button" class="chip" data-quote="${esc(x)}">“${esc(x.length > 70 ? `${x.slice(0, 70)}…` : x)}”</button>`).join("");
    app.querySelectorAll("[data-quote]").forEach((b) => (b.onclick = () => { $("#words").value = b.dataset.quote; $("#words").dispatchEvent(new Event("input", { bubbles: true })); }));
  };
  drawQuotes();
  // Exact quote, my words, or no quote: the note labels each one for what it is. What was typed stays in its box whichever is picked.
  const wkind = () => ticked("wkind")[0] || "quote", setKind = (k) => app.querySelector(`[name="wkind"][value="${k}"]`).click();
  const drawKind = () => {
    const k = wkind();
    $("#wk-help").textContent = { quote: "Tap one, or type it exactly as they said it. It goes in the note in quotes, word for word.", own: `Say what ${first} told you, in your own words. The note says these are your words, not a quote.`, none: "Why not? The note says so plainly." }[k];
    $("#wk-box").hidden = k === "none"; $("#wk-none").hidden = k !== "none"; $("#quotes").hidden = $("#wk-tr").hidden = k !== "quote";
    if (v("#wtrans")) $("#wk-tr").open = true;
  };
  app.querySelectorAll('[name="wkind"]').forEach((x) => x.addEventListener("change", drawKind));
  $("#words").addEventListener("input", () => { if (wkind() === "none" && v("#words")) setKind("quote"); }); // the recap or a tap brought in their words after all
  drawKind();
  // Referrals and appointments: added rows are kept in the draft (saved.refs). A whole row not added yet counts too, so nothing tapped is lost.
  const refRow = () => ({ kind: ticked("refkind")[0], agency: v("#refag"), status: ticked("refst")[0] }), refList = () => cleanReferrals([refRow(), ...(saved.refs ?? [])]);
  const drawRefs = () => {
    const host = $("[data-refs]");
    host.innerHTML = (saved.refs ?? []).length ? `<ul class="plain">${saved.refs.map((x, i) => `<li class="row between"><span>✓ ${esc(refLine(x))}</span><button type="button" class="btn ghost sm" data-ref-del="${i}" aria-label="Remove: ${esc(refLine(x))}">Remove</button></li>`).join("")}</ul>` : "";
    host.querySelectorAll("[data-ref-del]").forEach((b) => (b.onclick = () => { saved.refs.splice(+b.dataset.refDel, 1); refsChanged("Removed."); }));
    $('[data-more="linked"]').open ||= !!v("#linked");
  };
  const refsChanged = (say) => { saved.refs = cleanReferrals(saved.refs); saved.store(); drawRefs(); $("#ref-msg").textContent = say; $("[data-refs]").dispatchEvent(new Event("change", { bubbles: true })); $("#ref-add").focus({ preventScroll: true }); };
  app.querySelectorAll("[data-agency]").forEach((b) => (b.onclick = () => { $("#refag").value = b.dataset.agency; $("#refag").dispatchEvent(new Event("input", { bubbles: true })); }));
  $("#ref-add").onclick = () => {
    const x = refRow(), miss = refMissing(x);
    if (miss) return ($("#ref-msg").textContent = miss);
    const same = (saved.refs ?? []).filter((y) => !(y.kind === x.kind && y.agency.toLowerCase() === x.agency.toLowerCase())); // the same one again: the newest answer counts
    saved.refs = [...same, x];
    app.querySelectorAll('[name="refkind"], [name="refst"]').forEach((el) => (el.checked = false)); $("#refag").value = "";
    for (const k of ["refkind", "refst", "refag"]) delete saved[k];
    refsChanged(`Added: ${refLine(cleanReferrals([x])[0])}.`);
  };
  drawRefs();
  // Told or seen, with no file: the same way as referrals (saved.evid; a whole row not added yet counts too).
  const evRow = () => ({ kind: ticked("evkind")[0], step: ticked("evstep")[0] ?? "", what: v("#evwhat") }), evList = () => cleanEvidence([...(saved.evid ?? []), evRow()], stepTitles);
  const drawEvids = () => {
    const host = $("[data-evids]");
    host.innerHTML = (saved.evid ?? []).length ? `<ul class="plain">${saved.evid.map((x, i) => `<li class="row between"><span>✓ ${esc(evidLine(first, x))}</span><button type="button" class="btn ghost sm" data-ev-del="${i}" aria-label="Remove: ${esc(evidLine(first, x))}">Remove</button></li>`).join("")}</ul>` : "";
    host.querySelectorAll("[data-ev-del]").forEach((b) => (b.onclick = () => { saved.evid.splice(+b.dataset.evDel, 1); evChanged("Removed."); }));
    $('[data-more="evid"]').open ||= evList().length > 0;
  };
  const evChanged = (say) => { saved.store(); drawEvids(); $("#ev-msg").textContent = say; $("[data-evids]").dispatchEvent(new Event("change", { bubbles: true })); $("#ev-add").focus({ preventScroll: true }); };
  $("#ev-add").onclick = () => {
    const x = evRow(), miss = evidMissing(x);
    if (miss) return ($("#ev-msg").textContent = miss);
    saved.evid = cleanEvidence([...(saved.evid ?? []), x], stepTitles);
    app.querySelectorAll('[name="evkind"], [name="evstep"]').forEach((el) => (el.checked = false)); $("#evwhat").value = "";
    for (const k of ["evkind", "evstep", "evwhat"]) delete saved[k];
    evChanged("Added.");
  };
  drawEvids();
  liveWording(app);
  const drawWhen = () => {
    if (v("#len") && (!$("#tm0").value && !saved.tm0 || saved.tm0auto && $("#tm0").value === saved.tm0auto && saved.tm0auto !== v("#len"))) { const t = $("#tm0"), len = v("#len"); if (![...t.options].some((o) => o.value === len)) t.add(new Option(`${len} min`, len)); t.value = saved.tm0auto = len; // a 43-minute visit is 43 minutes, never asked again
      $("#tm0").dispatchEvent(new Event("change", { bubbles: true })); } // time on the main risk = the whole length, until changed
    $("#end").value = v("#start") && v("#len") ? endTime(v("#start"), v("#len")) : "";
    const tl = $("#tell"), said = tl?.value.replace(/^How long: \d+ minutes?, \d\d:\d\d to \d\d:\d\d/m, `How long: ${v("#len")} minutes, ${v("#start")} to ${v("#end")}`); // the drafted recap keeps the times the worker sets here
    if (v("#end") && said !== tl?.value) { if (saved.told && saved.told.trim() === tl.value.trim()) saved.told = said.trim(); tl.value = said; tl.dispatchEvent(new Event("input", { bubbles: true })); } $("#when-words").textContent = whenWords(v("#sdate") || sess.date, v("#start"), v("#len")); };
  wirePickers(app, (id) => { if (id === "len") { saved.lenOk = true; saved.store(); } drawWhen(); }); // picking a length confirms it
  drawWhen();
  app.addEventListener("input", (e) => { if (/^q\d/.test(e.target.id)) drawQuotes(); }, { signal: app.pageOff?.signal });
  wireElaborate(app, id, saved);
  // Tell me about the visit: a told account (typed here or on the session screen's Finish) fills the boxes as suggestions to check.
  if (saved.tell == null && !v("#tell") && lv.live?.tell) $("#tell").value = lv.live.tell;
  const kindDraw = wireTellKind(app, id);
  tellDrafted(app, saved);
  wireMics(app.querySelector("#tell-card"), toast);
  $("#tell-go").hidden = true; // Write my note reads the recap first
  const notAsked = (i) => ({ not: "not", no: "no" })[lv.live?.more?.[`q${i}`]?.s] ?? "", askedQs = qs.map((_, i) => i).filter((i) => !notAsked(i));
  const runTell = $("#tell-go").onclick = async () => {
    if (!v("#tell")) return toast("Say or type what happened first.");
    const out = $("#tell-out"), card = $("#tell-card"), recap = v("#tell");
    if (card.dataset.busy || card.dataset.listening) return false;
    card.dataset.busy = "true";
    aiWorking(out, ["Finding suggestions…", "Finding where, when and how long…", "Keeping their words exactly as said…", "Putting each one beside your words…"]);
    // A reply counts only for the recap it read, on this page (recap.js runRecap). A failure keeps the recap for Try again.
    const topics = [...new Set([ticked("risk")[0], mainRisk?.name, ...r.risks.map((k) => k.name)].filter(Boolean))]; // the main one first: it gets most of a suggested time split
    const got = await runRecap(recap, (text) => api("/api/tell", { id, text, questions: askedQs.map((i) => qs[i].text), topics }), (text) => card.isConnected && v("#tell") === text);
    delete card.dataset.busy;
    if (!card.isConnected) return false;
    if (got.stale) { out.textContent = "Your recap changed while it was being read. Tap Write my note again to use the latest version."; return false; }
    if (got.failed) { out.innerHTML = `<p class="recap-state">Try again. Your recap is saved.</p>${troubleHtml(got.error)}`; wireTrouble(out, { retry: () => $("#go").click(), box: app.querySelector("#tell") });
      out.querySelector("[data-typeit]")?.addEventListener("click", () => { saved.told = v("#tell").trim(); saved.store(); $("#wr-say").textContent = ""; drawLeft(); }); // the big button moves on to what is still needed, not back to the AI
      return false; }
    const x = freeSteps({ ...got.x, answers: (got.x.answers ?? []).map((a) => ({ ...a, q: askedQs[a.q] })) }, NS.map((i) => [v(`#n${i}`), v(`#w${i}`), v(`#d${i}`)].filter(Boolean).join(" ")));
    const n = fillFromTell(app, x, { onDone: () => { drawWhen(); drawLeft(); } });
    drawWhen(); // the end time from the start and length, so it is never left [NOT GIVEN]
    saved.told = got.read; saved.store(); // only the version that was read is marked as read
    const rows = suggestionRows(x, recap).filter((r0) => n.includes(r0.key));
    out.innerHTML = `${n.length ? "" : '<div class="muted">Nothing new to fill in: the boxes already have it, or it was not said.</div>'}${reviewHtml({ rows, clashes: n.conflicts ?? [], asks: gapQuestions(recap, x), first })}`;
    wireReview(out, app, { onDone: drawLeft, toast, onUse: (key, val) => { const el = $(`#${key}`); el.value = val; el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true }));
      if (key === "len") { saved.lenOk = true; saved.store(); drawWhen(); } drawLeft(); } });
    if (KIND[x.contactKind]) kindDraw(x.contactKind);
    landed(out); if (!calm.matches) out.querySelector(".rv")?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: "ease-out" });
    drawLeft();
    return true;
  };
  // Under the recap: a thing that could be proof ("Add it now", and its reference number), and after a low-mood phrase two quick
  // questions for the worker, under the mental health check-in. Their taps go in the wellbeing prompt as the worker's own answers.
  let refSaid = "";
  const moodQ = qs.findIndex((q) => /mental health|mood|wellbeing/i.test(q.text));
  if (moodQ >= 0) $(`#q${moodQ}`).insertAdjacentHTML("afterend", '<div id="mood-asks" class="tell-more"></div>');
  const drawMore = () => {
    const kind = proofMention(v("#tell")), files = (saved.proofFiles ?? []).length;
    $("#tell-more").innerHTML = kind ? `<div class="card soft tell-more"><b>You mentioned a ${esc(kind)}. Add it as proof now?</b>
      <div class="row"><label class="btn sm">${icon("camera", 16)} Add it now<input type="file" id="tell-cam" accept="image/*,application/pdf" class="sr"></label>
      <label class="sr" for="tell-ref">Reference number</label><input id="tell-ref" data-nokeep placeholder="Reference number, if there is one" value="${esc(refSaid)}"></div>
      <div class="muted" role="status">${files ? `✓ ${files} file${files > 1 ? "s" : ""} saved to Proofs` : "Not added yet."}</div></div>` : "";
    const cam = $("#tell-cam");
    if (cam) cam.onchange = async (e) => { await addProofs(id, [...e.target.files], saved, v("#who"), ticked("risk")[0] || ""); e.target.value = ""; drawProof(); drawMore(); drawLeft(); };
    const ref = $("#tell-ref");
    if (ref) ref.onchange = () => { refSaid = ref.value.trim(); const el = $("#proof"), line = `Reference: ${refSaid}`; if (refSaid && !el.value.includes(line)) { el.value = [el.value.trim(), line].filter(Boolean).join("; "); el.dispatchEvent(new Event("input", { bubbles: true })); drawLeft(); } };
    const host = $("#mood-asks") ?? $("#tell-more"), pick = saved.mood ?? {};
    host.querySelector(".mood-asks")?.remove();
    if (lowMood(v("#tell"))) host.insertAdjacentHTML("beforeend", `<div class="mood-asks card soft"><b>${esc(first)} said something about low mood.</b>${MOOD_ASKS.map(([k, q]) => `<div role="group" aria-label="${esc(q)}"><span>${esc(q)}</span> <span class="chips tap">${["Yes", "No"].map((a) => `<button type="button" class="chip" data-mood="${k}" data-v="${a.toLowerCase()}" aria-pressed="${pick[k] === a.toLowerCase()}">${a}</button>`).join("")}</span></div>`).join("")}</div>`);
    host.querySelectorAll("[data-mood]").forEach((b) => (b.onclick = () => {
      const el = $("#rp-wellbeing"), before = moodLine(saved.mood ?? {});
      saved.mood = { ...saved.mood, [b.dataset.mood]: b.dataset.v }; saved.store();
      const now = moodLine(saved.mood), rest = (before ? el.value.replace(before, "") : el.value).trim();
      el.value = [rest, now].filter(Boolean).join(" "); el.dispatchEvent(new Event("input", { bubbles: true })); drawMore();
    }));
  };
  drawMore();
  $("#tell").addEventListener("input", () => { clearTimeout(drawMore.t); drawMore.t = setTimeout(drawMore, 400); });
  writeUpWarnings(app, r, residents, () => ({ outcome: v("#outcome"), steps: gather().nextSteps }));
  function gather() {
    const len = +v("#len") || 0;
    const nextSteps = NS.map((i) => ({ text: v(`#n${i}`), due: v(`#d${i}`), who: v(`#w${i}`), idea: ideaOf(ticked(`i${i}`)[0]), ...(sizeOf(ticked(`z${i}`)[0]) && { size: sizeOf(ticked(`z${i}`)[0]) }), ...(saved.actAsk?.[v(`#n${i}`)] && { ask: saved.actAsk[v(`#n${i}`)] }), ...(saved.stopped?.[v(`#n${i}`)] && { barrier: saved.stopped[v(`#n${i}`)].why }) })).filter((x) => x.text || x.who);
    const answers = qs.map((q, i) => ({ q: q.text, a: v(`#q${i}`), ...(notAsked(i) && { s: notAsked(i) }) })), ours = promises(carried, first, me).map((x) => x.i);
    const followUps = followUpsFrom(carried, saved, answers, (x) => (ours.includes(x.key ?? carried.indexOf(x)) ? "" : askAbout(x, first)), nextSteps);
    return { id, answers, agreed: { matters: v("#matters"), helped: v("#helped") }, others: saved.others ?? [], words: wkind() === "none" ? ticked("wnone")[0] ?? "" : v("#words"), wordsKind: wkind() === "own" ? "own" : "quote", wordsTranslation: wkind() === "quote" ? v("#wtrans") : "", summary: v("#sum"), how: ticked("how")[0] || "In Person", supportType: ticked("stype")[0] || "Support", prompts: Object.fromEntries(RMS_PROMPTS.map(([k]) => [k, v(`#rp-${k}`)])), duration: len ? `${len} minutes${v("#start") ? ` (${v("#start")} to ${v("#end")})` : ""}` : "", date: v("#sdate"), worker: v("#who"),
      proof: v("#proof"), proofFiles: (saved.proofFiles ?? []).map((f) => f.file), proofNames: (saved.proofFiles ?? []).map((f) => f.name), proofAbout: (saved.proofFiles ?? []).map((f) => ({ file: f.file, shows: f.shows, step: f.step })), evidence: evList(),
      title: v("#title"), risks: ticked("risk"), goals: ticked("goal"), goalNone: !!ticked("goalnone").length && !ticked("goal").length, goal: ticked("risk")[0] || "", start: v("#start"), end: v("#end"), location: placeText(v("#loc"), v("#loc2"), first), interpreter: v("#interp"), present: v("#present"), presented: ticked("presented"), presentedNote: v("#pnote"), home: v("#home"),
      wentWell: v("#well"), felt: { pick: ticked("felt")[0] || "", words: v("#feltw") }, tell: v("#tell"),
      safeguarding: ticked("sg")[0] || "", safeguardingNote: v("#sgnote"), residentDid: v("#rdid"), barriers: v("#barriers"), notDone: lv.notDone ?? "",
      timeOn: timeOnFrom([0, 1, 2].map((k) => ({ what: v(`#ta${k}`) || (+v(`#tm${k}`) ? ticked("risk")[k] || ticked("risk")[0] || "Support" : ""), mins: +v(`#tm${k}`) || 0 })).filter((t) => t.what || t.mins), len, ticked("risk")[0]), stepResults: saved.stepResults ?? lv.stepResults ?? [], outcome: v("#outcome"), outcomeStatus: ticked("ostat")[0] || "In progress",
      aiAddedWords: Math.max(0, saved.aiAdded?.sum ?? 0), aiAdded: Object.fromEntries(SESSION_RULES.boxes.filter((x) => saved.aiAdded?.[x.el]).map((x) => [x.key, saved.aiAdded[x.el]])),
      typed: Object.fromEntries(Object.entries(saved.typed ?? {}).map(([f, t]) => [f === "sum" ? "What we did" : f === "outcome" ? "What came out of it" : /^q\d/.test(f) ? qs[+f.slice(1)]?.text ?? f : app.querySelector(`[data-el="${f}"]`)?.dataset.label ?? f, t])), gapAnswers: saved.gapAnswers ?? [],
      actions: v("#acts").split("\n").filter((x) => x.trim()).map((text) => ({ text: text.trim(), status: "done" })), followUps, nextSteps, referrals: refList(), linked: v("#linked") };
  }
  // One page. The URL can name a part (#/session/id/how, from older links, the checklist and the assistant): it opens there.
  const SCREENS = PARTS, SCREEN_OF = Object.fromEntries(["date", "visit", "present", "risk", "goal", "time", "presented", "home", "safeguarding", "did", "didWords", "resident", "residentWords", "sgWords", "words", "next", "proof"].map((k) => [k, partOf(k)]));
  let cur = "";
  const sec = (k) => $(`[data-scr="${k}"]`);
  const coach = (k) => { // Session coach (Help tips on): one idea for this part. It only suggests; it never fills a box.
    const hint = nudgesOn() && coachHint({ step: k, risk: ticked("risk")[0] || mainRisk?.name, questions: qs, carried, left: drawLeft() });
    Object.assign($(`[data-scr="${k}"] .coach`), { hidden: !hint, textContent: hint ? `Idea: ${hint}` : "" });
  };
  const go = (k, focusBox = false) => {
    if (k === "sign") return ($("#sign-host").firstElementChild ?? $("#go")).scrollIntoView({ block: "start" });
    if (!SCREENS.includes(k)) { window.scrollTo(0, 0); return $("h1").focus({ preventScroll: true }); }
    cur = k; sec(k).closest(".wg-done, .wg-opt")?.setAttribute("open", ""); sec(k).open = true; if (k === "next") loadIdeas();
    sec(k).scrollIntoView({ block: "start" });
    (focusBox && sec(k).querySelector(".wu-body textarea:not([hidden]), .wu-body input:not([type=hidden]):not([hidden]), .wu-body select") || sec(k).querySelector("summary")).focus({ preventScroll: true });
  };
  app.dataset.view = `session/${id}`;
  aiIntroNow(); // "Before you use the AI" shows here, before the first AI step, so it never covers the page mid write-up
  // Stages 6 to 8: one shows at a time and the URL names it (#/session/id/tell, /check, /sign). Old part links open stage 6 there.
  const wuState = () => { const b = gather(); return stageState(r, saved, { next: b.nextSteps, seemed: b.presented, felt: b.felt.pick, safe: !!b.safeguarding, tell: b.tell, words: b.words,
    gaps: gaps.filter((x) => !x.soft).length, noteWritten: !!$("#sign-host").firstElementChild, mustFix: !!app.signState?.blocked, readBack: !!JSON.parse(sessionStorage.getItem(`rb:${id}:${sess.startedAt}`) || "{}").ok }); };
  // Two screens: tell (capture and Write my note) and sign. Check the note and Sign are one screen; old /check links open it.
  const NAV = { tell: [null, "sign"], sign: ["tell", null] };
  const setStage = (k, url = true) => {
    k = k === "check" ? "sign" : k;
    app.dataset.stage = k;
    app.querySelectorAll("[data-stage-part]").forEach((el) => (el.hidden = !(el.dataset.stagePart === k || (k === "sign" && el.dataset.stagePart === "check" && !el.closest("#wu-heads")))));
    const st = STAGES[stageAt(k)];
    $("#wu-h").textContent = st.title; $("#flow-n").textContent = `Stage ${stageAt(k) + 1} of 8 · ${st.group}`; $("#flow-name").textContent = st.title;
    app.querySelector(".flow-prog div").style.transform = `scaleX(${(stageAt(k) + 1) / 8})`;
    $("#no-note").hidden = !!$("#sign-host").firstElementChild || !$("#full").hidden;
    if (saved.stage !== k) { saved.stage = k; saved.store(); }
    drawStageBar(k, id, wuState());
    { const ws = wuState(), cur = k === "tell" ? 0 : stageChecks("check", ws).every((c) => c.ok) ? 2 : 1; // Tell me, Check, Sign: the mockup's step bar
      if (cur === 1) $("#wu-h").textContent = STAGES[stageAt("check")].title; // Check the note until it has no must-fix items, then Read back and sign
      $("#vs-wsteps").innerHTML =["Tell me", "Check", "Sign"].map((w, i) => `<li class="${i < cur ? "done" : i === cur ? "now" : ""}"${i === cur ? ' aria-current="step"' : ""}><i aria-hidden="true">${i < cur ? icon("check", 14) : i + 1}</i>${w}${i < cur ? '<span class="sr">, done</span>' : ""}</li>`).join(""); }
    const [prev, next] = NAV[k];
    $("#st-nav").innerHTML = `${prev ? `<a class="btn ghost" href="#/session/${esc(id)}/${prev}">${icon("back", 18)} Back</a>` : `<a class="btn ghost" href="#/live/${esc(id)}/felt">${icon("back", 18)} Back to the session</a>`}${next && $("#sign-host").firstElementChild ? `<a class="btn" href="#/session/${esc(id)}/${next}">Next: check and sign ${icon("chevron", 18)}</a>` : ""}`;
    if (url && location.hash !== `#/session/${id}/${k}`) history.replaceState(null, "", `#/session/${id}/${k}`);
  };
  app.stepTo = (tab) => { const k = stageForTab("session", tab, saved.stage); setStage(k, false); if (k === "tell") go(partFor(tab)); else window.scrollTo(0, 0); };
  wireDemos(app);
  app.signState = null;
  // Opening a part: it becomes "this step" for the assistant and the coach; Next steps finds ideas; About the visit opens its details if they are missing.
  app.querySelectorAll("[data-scr]").forEach((d) => d.addEventListener("toggle", () => {
    if (!d.open) return;
    if (d.dataset.auto) { delete d.dataset.auto; if (d.dataset.scr === "check") $("#visit-more").open ||= drawLeft().some((x) => SCREEN_OF[x.key] === "check" && x.key !== "risk" && x.key !== "goal"); return; }
    cur = d.dataset.scr; coach(cur);
    if (cur === "next") loadIdeas();
    if (cur === "check") $("#visit-more").open ||= drawLeft().some((x) => SCREEN_OF[x.key] === "check" && x.key !== "risk" && x.key !== "goal");
  }));
  // One line on each closed part, so the page reads like the note before it is written.
  const PREVIEW = {
    did: () => [v("#sum"), ...refList().map(refLine)].filter(Boolean).join(" · "), rdid: () => v("#rdid"), how: () => [v("#outcome"), v("#barriers") && `Got in the way: ${v("#barriers")}`].filter(Boolean).join(" · "),
    say: () => (wkind() === "none" ? (ticked("wnone")[0] ? `No quote today: ${ticked("wnone")[0]}` : "") : v("#words") ? (wkind() === "own" ? `In your words: ${v("#words")}` : `“${v("#words")}”`) : `${qs.filter((_, i) => v(`#q${i}`)).length} of ${qs.length} answers, no quote yet`),
    seem: () => [ticked("presented").join(", "), v("#home"), feltLine(first, { pick: ticked("felt")[0], words: v("#feltw") })].filter(Boolean).join(" · "),
    safe: () => ({ none: "No worries", concern: `Worry: ${v("#sgnote") || "say what it is"}` })[ticked("sg")[0]] ?? "",
    proof: () => [...(saved.proofFiles ?? []).map((f) => f.name), ...(saved.proofQueued ?? []).map((f) => f.name), v("#proof"), ...evList().map((x) => evidLine(first, x))].filter(Boolean).join(", ") || (saved.noProof ? "No proof today: talk only" : ""),
    next: () => NS.map((i) => v(`#n${i}`)).filter(Boolean).join("; "),
    check: () => [$("#visit-sum").textContent, ticked("risk").join(", ")].filter(Boolean).join(" · "),
  };
  // "What's still needed": only what is missing, each a question answered right there (taps or a box that writes into its part).
  // Answered ones tick off. A question with no quick answer (a next step with who and when, the visit date) opens its part.
  // A ticked item can be opened again with Change: the same taps, showing what is picked now.
  const picked = (kind, f, val) => (kind === "tick" ? !![...app.querySelectorAll(`[name="${f}"]`)].find((y) => y.value === String(val))?.checked : kind === "chip" || kind === "set" ? String($(`#${f}`)?.value ?? "").trim() === String(val) : false);
  const seen = new Map(), editing = new Set(), chipsOf = (kind, f, list) => `<div class="chips tap">${list.map(([label, val]) => `<button type="button" class="chip" data-gx="${kind}" data-f="${esc(f)}" data-v="${esc(val)}" aria-pressed="${picked(kind, f, val)}">${esc(label)}</button>`).join("")}</div>`;
  const boxFor = (f, ph = "") => `<label class="sr" for="gx-${f}">Your answer</label><div class="lv-in gx-in"><textarea id="gx-${f}" data-mirror="${f}" rows="2" placeholder="${esc(ph)}">${esc(v(`#${f}`))}</textarea>${micBtn(`gx-${f}`, "Say the answer")}</div>`;
  const quoted = () => [...new Set(qs.flatMap((_, i) => [...v(`#q${i}`).matchAll(/"([^"]+)"|“([^”]+)”/g)].map((m) => m[1] ?? m[2])))].slice(0, 4);
  const GAP_UI = {
    presented: () => chipsOf("tick", "presented", PRESENTED.map((x) => [x, x])),
    home: () => chipsOf("chip", "home", ["Clean and tidy", "Needs attention", "Not seen today"].map((x) => [x, x])),
    safeguarding: () => (ticked("sg")[0] === "concern" ? boxFor("sgnote", "What is the worry?") : chipsOf("tick", "sg", [["No worries", "none"], ["Yes, I'm worried", "concern"]])),
    visit: () => (v("#start") && v("#len") && !v("#loc") ? chipsOf("chip", "loc", MET_AT.map((x) => [x, x])) : ""),
    time: () => chipsOf("set", "tm0", [15, 30, 45, 60].map((m) => [`${m} min`, m])),
    longVisit: () => chipsOf("len", "len", [...[30, 45, 60, 90].map((m) => [`${m} min`, m]), [`Yes, ${hm(saved.longVisit)}`, saved.longVisit]]),
    risk: () => chipsOf("tick", "risk", r.risks.map((k) => [k.name, k.name])),
    goal: () => chipsOf("tick", "goal", goals.map((g) => [g, g])) + chipsOf("tick", "goalnone", [[NO_GOAL, NO_GOAL]]),
    resident: () => boxFor("rdid", `What did ${first} do themselves?`), did: () => boxFor("sum", "What you did, step by step"), didWords: () => boxFor("sum"), residentWords: () => boxFor("rdid"), sgWords: () => boxFor("sgnote"),
    words: () => chipsOf("tick", "wkind", Object.entries(WORD_KINDS).map(([k, w]) => [w, k])) + (wkind() === "none" ? chipsOf("tick", "wnone", NO_WORDS) : wkind() === "own" ? boxFor("words", `What ${first} told you, in your own words`) : `${quoted().length ? chipsOf("quote", "words", quoted().map((x) => [`“${x.length > 60 ? `${x.slice(0, 60)}…` : x}”`, x])) : ""}${boxFor("words", "Exactly as they said it")}`),
    proof: () => `<div class="chips tap"><label class="chip" for="cam">${icon("camera", 16)} Take a photo</label><button type="button" class="chip" data-gx="noproof">No proof today</button></div>`,
  };
  // Start to Finish over 2 hours (the session screen left open): the worker says how long the visit really was.
  const hm = (m) => `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`;
  const longVisit = () => (saved.longVisit && !saved.lenOk ? [{ key: "longVisit", part: "check", ask: `Was the visit really ${hm(saved.longVisit)}? Set the real length` }] : []);
  let gaps = [], typingIn = false, mirrorEnd = 0; // typingIn: a question's own box is being typed in
  // Everything the recap filled in, on the closed box, in full: read it there and tap "This section is right", or open the box to change it.
  const saidLines = (d) => [...d.querySelectorAll(".tell-mark")].map((m) => {
    const ks = m.dataset.tellFor.split(" "), val = (k) => { const el = $(`#${CSS.escape(k)}`); return !el ? ticked(k).map((x) => (k === "sg" ? { none: "No worries", concern: "Yes, I'm worried" }[x] : x)).join(", ") : /^(d\d|sdate)$/.test(k) ? nice(el.value) : /^tm\d$/.test(k) ? `${el.value} min` : k === "len" ? `${el.value} minutes` : el.value.trim(); };
    return [fieldName(ks[0]), ks.map(val).filter(Boolean).join(", ")]; });
  const drawLeft = () => {
    const b = gather(), left = (gaps = [...longVisit(), ...writeUpGaps(b, b.nextSteps, { goalsNeeded: goals.length > 0 && !ticked("goalnone").length, noProof: !!saved.noProof, mode: r.checkMode })]).filter((x) => !x.soft);
    $("#visit-sum").textContent = [b.supportType, b.how, b.location, b.present].filter(Boolean).join(" · ");
    gaps.forEach((x) => seen.set(x.key, x));
    const asked = new Set(nextQuestions(left).map((x) => x.key)); // at most two at a time, most important first
    const open = new Set(gaps.map((x) => x.key)), rows = [...seen.values()].filter((x) => asked.has(x.key) || editing.has(x.key));
    const rowHtml = (x) => { if (!open.has(x.key)) return editing.has(x.key)
        ? `<li class="gap-q gap-edit" data-key="${x.key}"><div><b>✓ ${esc(x.ask)}</b></div>${GAP_UI[x.key]?.() ?? ""}<div class="row"><button type="button" class="gap-go" data-gap-go="${x.part}" data-gap-key="${x.key}">Go to the box</button><button type="button" class="btn sm" data-gap-done="${x.key}">Done</button></div></li>`
        : `<li class="ok" data-key="${x.key}">✓ <s>${esc(x.ask)}</s> <button type="button" class="gap-go gap-change" data-gap-edit="${x.key}" aria-label="Change: ${esc(x.ask)}">Change</button></li>`;
      const ask = gaps.find((g) => g.key === x.key).ask, ui = GAP_UI[x.key]?.() ?? "";
      return `<li class="gap-q" data-key="${x.key}"><button type="button" class="gap-ask" data-gap-go="${x.part}" data-gap-key="${x.key}"><b>${esc(ask)}</b><span class="muted"> Go to the box</span></button>${ui}</li>`; };
    // The questions sit in their own section, most important first; the card at the top only says where they are.
    // Drawing the questions again must not lose a keyboard user's place: focus goes back to the same button in the same question.
    const was = document.activeElement, li = was?.closest?.(".wg-asks [data-key]"), can = "button,input,select,textarea,a[href]", nth = li ? [...li.querySelectorAll(can)].indexOf(was) : -1;
    if (!typingIn) GROUPS.forEach(([, ks], g) => { const host = secEl(g).querySelector(".wg-asks"); host.innerHTML = rows.filter((x) => ks.includes(x.part)).map(rowHtml).join(""); wireMics(host, toast); });
    if (li && !li.isConnected) { const els = [...(app.querySelector(`.wg-asks [data-key="${CSS.escape(li.dataset.key)}"]`)?.querySelectorAll(can) ?? [])]; (els[nth] ?? els.at(-1))?.focus({ preventScroll: true }); }
    const where = [...new Set([...asked].map((k) => GROUPS[groupOf[seen.get(k).part]][0]))].join(" and ");
    $("#left").innerHTML = left.length ? `<div class="label">What's still needed <span class="count">${left.length}</span></div><div class="muted">${asked.size > 1 ? "The next 2 questions are" : "The next question is"} in <b>${esc(where)}</b> below${left.length > asked.size ? `, then ${left.length - asked.size} more` : ""}. Answer there, or tap a question to go to its box.</div>`
      : `<div class="good">✓ Everything needed is here. Tap Write my note.</div>`;
    const warns = draftWarnings({ outcome: b.outcome, steps: b.nextSteps });
    for (const k of SCREENS) {
      const prev = tidyPreview(PREVIEW[k]()), st = partStatus(k, { gaps, warns, toCheck: !!sec(k).querySelector(".tell-mark"), filled: !!prev });
      if (st.kind === "check") sec(k).querySelector("[data-prev]").innerHTML = saidLines(sec(k)).map(([l, t]) => `<span class="wu-said"><b>${esc(l)}:</b> ${esc(t)}</span>`).join("");
      else sec(k).querySelector("[data-prev]").textContent = prev || (st.kind === "optional" ? "Nothing added. You can leave this." : st.kind === "needed" ? "" : "Nothing here yet");
      const need = st.need.filter((t) => !left.some((x) => asked.has(x.key) && x.ask === t)); // one being asked just above is not said twice
      sec(k).querySelector("[data-need]").textContent = need.length ? `Needed: ${need[0]}${need.length > 1 ? ` (and ${need.length - 1} more)` : ""}` : st.kind === "check" ? "Filled in from what you said: check it" : "";
      sec(k).querySelector("[data-state]").textContent = st.label;
      sec(k).dataset.state = st.kind;
    }
    const soft = SCREENS.filter((k) => sec(k).dataset.state === "needed"); // not stopping the note, but still marked Needed below: say so, never "everything is here"
    if (!left.length && soft.length) $("#left").innerHTML = `<div class="label">One more thing makes this note stronger</div><button type="button" class="gap-ask" data-gap-go="${soft[0]}"><b>${esc(sec(soft[0]).querySelector("[data-need]").textContent.replace(/^Needed: /, ""))}</b><span class="muted"> Go to the box</span></button>`;
    // An optional fold opens by itself when it has something in it (from the draft or the recap), so nothing is checked unseen.
    app.querySelectorAll("details.add-more").forEach((d) => { if (d.querySelector(".tell-mark") || ticked("felt").length && d.dataset.more === "felt" || v("#feltw") && d.dataset.more === "felt"
      || /^idea\d$/.test(d.dataset.more) && d.querySelector("input:checked") || d.dataset.more === "agreed" && (v("#matters") || v("#helped")) || d.dataset.more === "others" && saved.others?.length) d.open = true; });
    app.querySelectorAll("[data-scr] .alert[role=alert]").forEach((a) => !left.some((x) => x.part === a.closest("[data-scr]").dataset.scr) && a.remove()); // that question is answered now
    const written = !!$("#sign-host").firstElementChild, toCheck = app.querySelectorAll(".tell-mark").length;
    GROUPS.forEach(([, ks], g) => { const el = secEl(g), marks = el.querySelectorAll(".tell-mark").length, n = ks.filter((k) => sec(k).dataset.state === "needed").length;
      el.dataset.state = marks ? "check" : n ? "needed" : "done";
      el.querySelector("[data-gstate]").textContent = marks ? "Check this" : n ? "Needed" : "Done";
      el.querySelector(".wg-ok").hidden = !marks; });
    $("#go").hidden = toCheck > 0; // one main button at a time: while filled-in sections wait, their own "This section is right" is it
    $("#go").textContent = goLabel(nextMove({ recap: v("#tell"), told: saved.told ?? "", toCheck, left, offline }), written);
    $("#wr-path").innerHTML = pathSteps({ recap: v("#tell"), told: saved.told ?? "", toCheck, left: left.length, written }).map((s) => `<li class="wr-step" data-state="${s.state}"${s.state === "now" ? ' aria-current="step"' : ""}><span class="wr-n" aria-hidden="true">${s.state === "done" ? "✓" : s.n}</span><span>${esc(s.text)}${s.state === "done" ? '<span class="sr"> (done)</span>' : ""}</span></li>`).join("");
    placeParts(!!(saved.told || saved.asked || written));
    if (!left.length && /still needed/.test($("#wr-say").textContent)) $("#wr-say").textContent = "You can tap Write my note.";
    return left;
  };
  // In each section: Needed and Check this parts first (open once the recap is read or asked about), done ones under
  // "See what's done", empty optional ones under "Add more (optional)". A part being typed in never moves.
  const placeParts = (on) => GROUPS.forEach(([, ks], g) => {
    const el = secEl(g), now = el.querySelector(".wg-now"), done = el.querySelector(".wg-done > div"), opt = el.querySelector(".wg-opt > div");
    for (const k of ks) {
      const d = sec(k), kind = d.dataset.state, to = partInPlace(kind) ? now : kind === "done" ? done : opt;
      if (d.parentElement !== to && !d.contains(document.activeElement)) { to.append(d); if (to !== now) d.open = false; }
      if (d.parentElement === now && on && !d.open && kind === "check" && !saidLines(d).length) { d.dataset.auto = "1"; d.open = true; }
    }
    for (const a of [now, done, opt]) { const want = ks.filter((k) => sec(k).parentElement === a); if (!a.contains(document.activeElement) && [...a.children].map((c) => c.dataset.scr).join() !== want.join()) want.forEach((k) => a.append(sec(k))); }
    for (const a of [done, opt]) { a.parentElement.hidden = !a.children.length; a.parentElement.querySelector("[data-n]").textContent = a.children.length; }
  });
  // A question in What's still needed: go to its exact box, open, focused, lit up for a moment.
  const goBox = (key, part) => {
    const d = sec(part), boxes = gapBoxes(key).map((s) => d.querySelector(s)).filter(Boolean);
    const el = boxes.find((b) => !b.value?.trim() && b.type !== "radio" && b.type !== "checkbox") ?? boxes[0];
    if (!el) return go(part, true);
    if (part === "next") loadIdeas(); // the worker asked to go there, as if they opened it
    for (let p = el.parentElement; p && p !== app; p = p.parentElement) if (p.tagName === "DETAILS") p.open = true;
    if (el.closest("[hidden]")) return go(part, true);
    cur = part;
    const lit = el.type === "radio" || el.type === "checkbox" ? el.closest(".choices") ?? el : el;
    lit.scrollIntoView({ block: "center" }); el.focus({ preventScroll: true }); requestAnimationFrame(() => document.activeElement !== el && el.isConnected && el.focus({ preventScroll: true })); // a fold opened just now can refuse the first try
    lit.classList.add("flash"); setTimeout(() => lit.classList.remove("flash"), 1600);
  };
  $("#wu-secs").addEventListener("click", (e) => {
    if (!e.target.dataset?.mirror && e.target.closest("button")) typingIn = false; // a tap elsewhere: the questions can move on
    const ok = e.target.closest("[data-sec-ok]");
    if (ok) { // one confirm for every box in the section that was filled in from the recap
      ok.closest(".wu-group").querySelectorAll(".tell-mark [data-tell-ok]").forEach((t) => t.click()); drawLeft();
      const more = app.querySelector(".wg-ok:not([hidden]) button");
      return more ? more.focus() : run(); // the last section checked: carry on, as Write my note would
    }
    const b = e.target.closest("[data-gap-go]"); if (b) return b.dataset.gapKey ? goBox(b.dataset.gapKey, b.dataset.gapGo) : go(b.dataset.gapGo, true);
    const ed = e.target.closest("[data-gap-edit]"), dn = e.target.closest("[data-gap-done]");
    if (ed || dn) { const k = (ed ?? dn).dataset[ed ? "gapEdit" : "gapDone"]; ed ? editing.add(k) : editing.delete(k); drawLeft(); return $(ed ? `#wu-secs [data-key="${k}"] button, #wu-secs [data-key="${k}"] textarea` : "#wu-secs .gap-change")?.focus({ preventScroll: true }); }
    const x = e.target.closest("[data-gx]"); if (!x) return;
    const change = !!x.closest(".gap-edit"); // changing an answer: ticks toggle and a chip replaces, instead of only adding
    const { gx, f, v: val } = x.dataset, fire = (el) => { el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); };
    if (gx === "tick") { const el = [...app.querySelectorAll(`[name="${f}"]`)].find((y) => y.value === val); if (el && (change || !el.checked)) el.click(); }
    else if (gx === "chip" && change) { const el = $(`#${f}`); el.value = val; fire(el); }
    else if (gx === "chip") [...app.querySelectorAll(`[data-for="${f}"]`)].find((y) => y.dataset.chip === val)?.click();
    else if (gx === "set") { const el = $(`#${f}`); el.value = val; fire(el); }
    else if (gx === "quote") { const el = $(`#${f}`); el.value = val; fire(el); }
    else if (gx === "noproof") { saved.noProof = true; saved.store(); drawProof(); }
    else if (gx === "len") { const el = $("#len"); el.value = val; fire(el); saved.lenOk = true; saved.store(); drawWhen(); }
    drawLeft(); if (change) return $(`#wu-secs .gap-edit [data-gx="${gx}"][data-v="${CSS.escape(val ?? "")}"]`)?.focus({ preventScroll: true });
    $("#wu-secs .gap-q:not(.gap-edit) button, #wu-secs .gap-q:not(.gap-edit) textarea")?.focus({ preventScroll: true }); // the next question, for keyboards
  });
  // A box in the list writes into its part when you leave it (so the list isn't redrawn while you type).
  // Every key goes into its part at once, so nothing is lost. The questions are drawn again just after the box is left: not while
  // typing (it would take the box away), and not before the tap that left it has landed.
  const mirror = (e) => { const m = e.target.dataset?.mirror; if (!m) return; e.stopPropagation(); if (e.target.mic) typingIn = true; const el = $(`#${m}`); if (el.value === e.target.value) return; el.value = e.target.value; el.dispatchEvent(new Event("input", { bubbles: true })); };
  $("#wu-secs").addEventListener("input", mirror);
  $("#wu-secs").addEventListener("change", mirror);
  $("#wu-secs").addEventListener("focusin", (e) => { if (e.target.dataset?.mirror) { clearTimeout(mirrorEnd); typingIn = true; } });
  $("#wu-secs").addEventListener("focusout", (e) => { if (e.target.dataset?.mirror) mirrorEnd = setTimeout(() => { typingIn = false; if (sec("did")?.isConnected) drawLeft(); }, 300); });
  // For the assistant (pagectx.js): the part open now, its required parts done and not done, and what is left, with the box to jump to.
  const BOX_OF = { did: "sum", didWords: "sum", resident: "rdid", residentWords: "rdid", sgWords: "sgnote", words: "words", home: "home", present: "present" };
  app.pageState = () => {
    const b = gather(), here = complianceChecklist(b, b.nextSteps).filter((x) => x.required && partOf(x.key) === cur);
    return { step: cur || "did", filled: here.filter((x) => x.ok).map((x) => x.label), empty: here.filter((x) => !x.ok).map((x) => x.label),
      left: gaps.filter((x) => !x.soft).map((x) => ({ ask: x.ask, step: x.part, box: BOX_OF[x.key] })), ...(app.signState?.() ?? {}) };
  };
  // Next step: 2-3 ideas from what was typed (STEPS), one tap each; who and when come filled in.
  let ideas = null;
  const row = (i) => $(`[data-ns="${i}"]`), freeRow = () => NS.find((i) => row(i).hidden);
  const fire = (el) => { el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); };
  // The name box only shows for "Someone else…" (or a name that isn't one of the chips), so the chosen person isn't shown twice.
  const drawWho = (i) => {
    const val = v(`#w${i}`), chips = [...app.querySelectorAll(`[data-who="${i}"]`)], known = chips.some((b) => b.dataset.v === val);
    chips.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === val)));
    const other = row(i).classList.contains("ns-other") || (val && !known);
    $(`[data-who-other="${i}"]`).setAttribute("aria-pressed", String(other));
    $(`#w${i}`).hidden = !other;
  };
  const addStep = (x = {}) => {
    const i = freeRow();
    if (i === undefined) return $("#ns-ideas").insertAdjacentHTML("beforeend", `<div class="muted">${MAX_NEXT} steps is the most: remove one first.</div>`);
    for (const [f, val] of [["n", x.text], ["w", x.who], ["d", x.due]]) if (val) { $(`#${f}${i}`).value = val; fire($(`#${f}${i}`)); }
    row(i).hidden = false; drawWho(i);
    if (!x.text) $(`#n${i}`).focus();
  };
  const drawIdeas = (msg = "") => {
    const used = NS.map((i) => v(`#n${i}`)), all = [...(ideas ?? []), ...fromLive.next];
    const { list, fold } = pickIdeas(ideas ?? [], fromLive.next, used, used.filter(Boolean).length); // today's typing first, at most 3
    const chips = list.map((x) => `<button type="button" class="chip ns-idea" data-idea="${esc(x.text)}"><span>+ ${esc(x.text)}<span class="muted ns-meta">${esc(x.who || "who?")} · ${x.due ? esc(dayWords(x.due).replace(/ \d{4}$/, "")) : "when?"}</span></span></button>`).join("");
    $("#ns-ideas").innerHTML = `${fold && list.length ? `<details class="ns-more"><summary>More ideas (${list.length})</summary><div class="chips tap">${chips}</div></details>` : chips}
      <button type="button" class="chip" data-idea="">+ Write my own</button>${msg ? `<div class="muted">${esc(msg)}</div>` : ""}`;
    app.querySelectorAll("[data-idea]").forEach((b) => (b.onclick = () => { addStep(all.find((x) => x.text === b.dataset.idea)); drawIdeas(); drawLeft(); }));
  };
  const loadIdeas = async () => {
    const b = gather();
    if (ideas || (!b.summary && !b.outcome)) return drawIdeas(ideas ? "" : "Answer What did you do together, or How did it go, and ideas will show here.");
    $("#ns-ideas").innerHTML = `<span class="muted">Finding next steps in what you typed…</span>`;
    try { ideas = (await api("/api/suggest-steps", { id, summary: b.summary, outcome: b.outcome, words: b.words, wordsKind: b.wordsKind, answers: b.answers.map((a) => a.a), worker: b.worker })).steps; drawIdeas(ideas.length ? "" : "No next step found in what you typed. Write your own."); } catch (err) { drawIdeas(err.message); }
  };
  NS.forEach((i) => {
    row(i).hidden = !v(`#n${i}`) && !v(`#w${i}`); // a step restored from the draft shows
    drawWho(i);
    $(`#w${i}`).addEventListener("input", () => drawWho(i));
    app.querySelectorAll(`[data-who="${i}"]`).forEach((b) => (b.onclick = () => { row(i).classList.remove("ns-other"); $(`#w${i}`).value = b.dataset.v; fire($(`#w${i}`)); drawWho(i); }));
    $(`[data-who-other="${i}"]`).onclick = () => { row(i).classList.add("ns-other"); $(`#w${i}`).value = ""; fire($(`#w${i}`)); drawWho(i); $(`#w${i}`).focus(); };
    $(`[data-ns-del="${i}"]`).onclick = () => { for (const f of ["n", "w", "d"]) { $(`#${f}${i}`).value = ""; fire($(`#${f}${i}`)); } app.querySelectorAll(`[name="i${i}"], [name="z${i}"]`).forEach((t) => (t.checked = false)); saved[`i${i}`] = saved[`z${i}`] = ""; saved.store(); row(i).hidden = true; drawIdeas(); drawLeft(); };
  });
  drawIdeas();
  // Leaving a box by pressing a button: the finished part folds away after the press, not during it, or the button moves and the tap is lost.
  // shortcut: 300 ms, wait for the pointer to lift if slow presses still miss.
  const drawSoon = () => setTimeout(() => sec("did")?.isConnected && drawLeft(), 300);
  app.querySelectorAll("[data-scr]").forEach((w) => { w.addEventListener("input", drawLeft); w.addEventListener("change", drawSoon); w.addEventListener("click", (e) => e.target.closest("[data-chip],.dp-chip") && setTimeout(drawLeft)); }); // on the screens, so they go when the page changes
  $("#wu-others").innerHTML = othersHtml(saved.others, first); wireOthers($("#wu-others"), saved, first);
  $("#cancel-form").onsubmit = async (e) => {
    e.preventDefault();
    if (!v("#c-why") || !v("#c-who")) return alertInline("Give the reason and your name to cancel the session.");
    try { await api("/api/cancel-session", { id, reason: v("#c-why"), by: v("#c-who") }); dropDraft(id); app.oninput = app.onchange = null; toast("Session cancelled"); location.hash = `#/residents/${id}/sessions`; } catch (err) { fail(err); }
  };
  // Safeguarding: "No worries" moves on by itself; "Yes" stays so the worry is written down and the procedure shown.
  const drawSg = () => ($("#sg-more").hidden = ticked("sg")[0] !== "concern");
  app.querySelectorAll('[name="sg"]').forEach((x) => x.addEventListener("change", drawSg));
  drawSg();
  $("#no-proof").onclick = () => { saved.noProof = true; saved.store(); drawProof(); drawLeft(); go("next"); };
  // Write my note: reads the recap into the boxes, shows what it filled in once, asks what is really missing (two at a time),
  // then writes and checks the note. It stops only for the worker; each press carries on from where it stopped.
  const prog = (n, say) => { $("#wr-prog").hidden = false; $("#wr-prog progress").value = n; $("#wr-say").textContent = say; };
  const run = async () => {
    if ($("#tell-card").dataset.listening) return toast("Stop dictation and check your recap first.");
    if ($("#tell-card").dataset.busy) return;
    typingIn = false;
    $("#wr-review").innerHTML = "";
    const move = nextMove({ recap: v("#tell"), told: saved.told ?? "", toCheck: app.querySelectorAll(".tell-mark").length, left: drawLeft(), offline });
    if (move.do === "tell") {
      const card = $("#tell-card");
      prog(1, "Filling in from what you said…");
      if (await runTell()) return run();
      if (card.isConnected) {
        $("#wr-prog").hidden = true;
        $("#tell-out").scrollIntoView({ block: "center" });
      }
      return;
    }
    if (move.do === "review") { // each section filled in from the recap has one "This section is right"
      prog(1, "Check each section marked Check this, then tap This section is right.");
      const ok = app.querySelector(".wg-ok:not([hidden]) button"); ok?.scrollIntoView({ block: "center" }); return ok?.focus({ preventScroll: true });
    }
    if (move.do === "ask") {
      if (!saved.asked) { saved.asked = true; saved.store(); drawLeft(); }
      dispatchEvent(new CustomEvent("refused", { detail: "go" })); // twice: the "Need a hand?" bubble (walk.js)
      prog(1, `${move.ask.length > 1 ? "2 things" : "1 thing"} still needed${move.more ? ` (then ${move.more} more)` : ""}: answer them in their section.`);
      const q = $("#wu-secs .gap-q"); q?.scrollIntoView({ block: "center" }); q?.querySelector("button, textarea")?.focus({ preventScroll: true });
      return;
    }
    const half = carried.find((x, i) => halfSaid(saved, x.key ?? i)); // not needed, or a new date: both say why
    if (half) return alertInline(`Say why, and any new date, for “${half.text}”. It is on Get ready, under ${promises([half], first, me).length ? "We said we would" : "Last time and what we agreed"}.`);
    fullNote();
  };
  $("#go").onclick = run;
  $("#tell").addEventListener("input", () => {
    // Withdraw unchecked suggestions from the earlier version. Keep confirmed entries.
    if (saved.told && v("#tell") !== saved.told) {
      app.querySelectorAll(".tell-mark [data-tell-clear]").forEach(b => b.click());
      saved.told = "";
      if (!$("#tell-card").dataset.busy) $("#tell-out").textContent = "Your recap changed: suggestions you had not kept were withdrawn. What you kept stays.";
    }
    drawLeft();
  });
  // Elaborate into full note: every answer here plus the facts on file, aiming for 350-400 words (headings, dates and times not counted), checked like any note. Short of facts? Questions, never padding.
  const fullNote = async (plain = false) => {
    if (offline) { // the note is written by AI on the server: the answers wait here, and nothing is lost
      $("#full").hidden = false;
      $("#full").innerHTML = `<div class="label">Saved on this phone</div><div>${esc(NEEDS_SIGNAL)}</div><div class="muted">When you have signal, open this session again and press Write my note. Then check and sign as normal. If you recorded it today, it still counts as written on the day.</div>`;
      return $("#full").scrollIntoView({ block: "start" });
    }
    const answered = [...app.querySelectorAll("[data-gap]")].map((x) => ({ q: x.dataset.gap, a: x.value.trim() })).filter((g) => g.a);
    saved.gapAnswers = [...(saved.gapAnswers ?? []).filter((g) => !answered.some((x) => x.q === g.q)), ...answered];
    saved.store();
    const body = { ...gather(), plain: plain === true }, out = $("#full"), { minWordsDetails: min, aimWordsDetails: aim, maxWordsDetails: max } = SESSION_RULES;
    sessionStorage.setItem("draftWorker", body.worker);
    prog(2, plain === true ? "Putting your answers into a note…" : "Writing your note, then checking it. About a minute…");
    setStage("sign"); window.scrollTo(0, 0);
    out.hidden = false; $("#no-note").hidden = true; aiWorking(out, ["Gathering your answers…", "Reading the file: risks, goals and last session…", "Writing the full note…", "Keeping quotes word for word…", ...(r.checkMode === "facts" ? [] : ["Aiming for 350 to 400 words…"]), "Checking it against the audit rules…"]); $("#go").disabled = true;
    out.scrollIntoView({ block: "start" });
    try {
      const d = await api("/api/write", body), n = noteWordCount(d.note.rmsDetails), mine = body.summary; // what is in the box now; the first short version is kept in typed
      prog(3, "Written and checked.");
      const facts = r.checkMode === "facts"; // Fact checks (Settings): no word minimum and no word aim
      out.innerHTML = `<details class="full-fold"><summary><b>Full note for the records system</b> <span class="pill ${facts ? "soft" : n < aim || n > max ? "AMBER" : "GREEN"}">${n} words, not counting headings and dates</span>${d.audit?.rag ? ` <span class="pill ${esc(d.audit.rag)}">${say("Note check")}: ${esc(say(d.audit.rag))}</span>` : ""}</summary>
        <div class="muted">${ownWords(body)} of your own words in What you did.${facts ? "" : ` Aim for ${aim} to ${max}; you need ${min} to sign.`} ${explain("Note check")}</div><div class="full-text">${esc(d.note.rmsDetails)}</div>
        ${d.rmsOnly?.length ? `<div class="card warn"><b>Check: in the full note but not in the main note.</b> Add it to the main note, or take it out, so both say the same.<ul>${d.rmsOnly.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
        ${d.gaps?.length ? `<div class="muted">${facts ? "This note is very short" : `Under ${aim} words`}: there were not enough facts, so nothing was made up. Answer any you can, then tap Write my note again.</div>
          ${d.gaps.map((q, k) => `<label for="gap${k}">${esc(q)}</label><textarea id="gap${k}" data-gap="${esc(q)}" rows="2" class="big"></textarea>`).join("")}` : ""}</details>`;
      $("#wr-prog").hidden = true;
      landed(out);
      await signPart(id);
    } catch (e) { $("#wr-prog").hidden = true; out.innerHTML = troubleHtml(e, { typeIt: false }); wireTrouble(out, { retry: () => fullNote() });
      if (e.ai) { out.querySelector(".ai-trouble .row")?.insertAdjacentHTML("beforeend", `<button type="button" class="btn ghost sm" data-plain>Write it without the AI</button>`); out.querySelector("[data-plain]")?.addEventListener("click", () => fullNote(true)); } } // everything typed stays in the draft
    $("#go").disabled = false;
    drawLeft();
  };
  // The note was written from the parts above: change one after, and it must be written again before it is signed.
  const stale = () => { const h = $("#sign-host"); if (!h.firstElementChild || h.dataset.stale) return;
    h.dataset.stale = "1"; app.signState = null;
    h.innerHTML = `<div class="card warn" role="status"><b>You changed an answer after the note was written.</b><div>Press <b>Write my note again</b> so the note says the same, then sign.</div></div>`; };
  $("#wu-form").addEventListener("input", stale);
  $("#wu-form").addEventListener("change", stale);
  // A note already written (this phone or another): check and sign it here too. Then open the part asked for, else the top.
  drawLeft(); // the timer chip sits on the stage bar
  if (r.draft && !offline) { await signPart(id); drawLeft(); }
  app.stepTo(step || stage);
  app.addEventListener("change", () => drawStageBar(app.dataset.stage, id, wuState()), { signal: app.pageOff?.signal }); // ticks follow what is filled in
}
// The compliance checklist on Check note: a tick or a gap for each thing a reviewer looks for, each gap linking back to where to add it.
const checklistCard = (d, id) => {
  if (!("safeguarding" in (d.input ?? {}))) return "";
  const list = complianceChecklist(d.input, agreedSteps(d)), gaps = list.filter((x) => !x.ok);
  return `<details class="card checklist"><summary><b>Full checklist</b> · ${gaps.length ? `${gaps.length} gap${gaps.length > 1 ? "s" : ""}` : "all there ✓"}</summary><ul>${list.map((x) => `<li class="${x.ok ? "ok" : "gap"}">${x.ok ? "✓" : "○"} ${esc(x.label)}${x.ok ? "" : ` <span class="muted">${esc(x.ask)}</span>${x.key === "next" ? "" : ` <a href="#/session/${id}/${x.step}">Add</a>`}`}</li>`).join("")}</ul></details>`;
};
const alertInline = (msg) => { app.querySelectorAll(".alert[role=alert]").forEach((x) => x.remove()); fail(new Error(msg)); window.scrollTo(0, 0); };

// ---------- Session flow: Get ready → Session (the screen used with the resident) → Write up and sign (one page) ----------
// The top of the session pages: back, which stage of 8, leave; then the stage bar (stages.js) with the timer chip on it.
const flowBar = (key, backHref, id) => { const n = stageAt(key) + 1, st = STAGES[n - 1];
  return `<div class="flow-bar"><a class="icon-btn" id="flow-back" href="${backHref}" aria-label="Back" data-tip="Back">${icon("back")}</a>
  <div class="flow-step"><span class="muted" id="flow-n">Stage ${n} of 8 · ${st.group}</span><b id="flow-name">${st.title}</b></div>
  <a class="icon-btn" href="#/residents/${id}" aria-label="Leave the session" data-tip="Leave">${icon("close")}</a></div>
  <div class="flow-prog" role="progressbar" aria-label="Session progress" aria-valuemin="1" aria-valuemax="8" aria-valuenow="${n}"><div style="transform:scaleX(${n / 8})"></div></div><div id="stage-host"></div>`; };
// What the stage bar knows on Get ready and the write-up: the session screen's taps (from the draft) and the write-up so far.
function stageState(r, saved, extra = {}) {
  const L = saved.live ?? {}, tasks = r.prep ? byStage([...liveTasks(liveSteps(r.prep), readyQuestions(openItems(r), r.prep.questions, ASK_MAX, first(r)), promises(openNow(r), first(r), user().name || r.worker)), { id: "agree", kind: "agree" }, { id: "felt", kind: "felt" }]) : [];
  return { focus: !!r.prep, questions: !!r.prep?.questions?.length, material: r.prep?.guide?.material?.length ? true : null, well: L.well || saved.well, tasks: tasks.map((t) => ({ stage: taskStage(t, tasks), s: taskOut(t, L, saved)?.s, focus: t.focus })), tell: saved.tell || L.tell, words: saved.words, ...extra,
    // the write-up's answer wins; until it has one, the session screen's taps count
    next: extra.next?.length ? extra.next : L.next ?? [], seemed: extra.seemed?.length ? extra.seemed : L.seemed ?? [], felt: extra.felt || L.felt?.pick, safe: !!(extra.safe || saved.sg || taskOut({ kind: "safe", id: "sg" }, L, saved)) };
}
function drawStageBar(key, id, state) {
  const host = app.querySelector("#stage-host");
  if (!host) return;
  host.innerHTML = stageBarHtml({ id, current: key, state });
  const r = find(id);
  const slot = host.querySelector("[data-clock]"); // the chip goes inside the slot, so the slot keeps its place on the bar
  if (r?.session && slot) clockChip(slot.appendChild(document.createElement("div")), r.session.startedAt, r.session.signWithinMins);
  host.querySelector(".here")?.scrollIntoView({ block: "nearest", inline: "center" });
}
// A stage's own header: what to do now (with Show me how), why it matters, something to say, numbered prompts, a tip.
const stageHeadHtml = (key, ctx) => { const gd = stageGuide(key, ctx);
  return `<div class="card st-head" data-st="${key}"><div class="st-todo"><span><b>What to do now:</b> ${esc(gd.todo)}</span><button type="button" class="btn ghost sm st-demo" data-demo="${key}">${icon("chevron", 16)} Show me how</button></div>
    <div class="st-why">Why it matters: ${esc(gd.why)}</div>${gd.say ? `<div class="st-say"><div class="lv-lbl">Say something like…</div><p class="lv-say">“${esc(gd.say)}”</p></div>` : ""}
    <ol class="st-prompts">${gd.prompts.map((p) => `<li>${esc(p)}</li>`).join("")}</ol><div class="st-tip"><b>Tip:</b> ${esc(gd.tips[0])}${gd.tips.length > 1 ? `<details><summary>More tips</summary><ul>${gd.tips.slice(1).map((t) => `<li>${esc(t)}</li>`).join("")}</ul></details>` : ""}</div></div>`; };
const wireDemos = (root) => root.querySelectorAll("[data-demo]").forEach((b) => (b.onclick = () => openDemo(b.dataset.demo, { opener: b })));

// ---------- Check and sign: the bottom of the Write up and sign page, once the full note is written ----------
const NO_GOAL = "None of these today", NS = [...Array(MAX_NEXT).keys()]; // the next step rows on the write-up
// Under the note on Check and sign: their exact words and the proof, so all three are confirmed in one place. Folded on a phone.
function reviewCard(r, d) {
  const i = d.input, fn = first(r), files = (i.proofFiles ?? []).map((file, k) => r.proofs.find((p) => p.file === file) ?? { file, name: i.proofNames?.[k] ?? "Proof" }), waiting = (live[r.id]?.proofQueued ?? []).map((f) => f.name);
  const own = i.wordsKind === "own" ? String(i.words ?? "").trim() : "", words = [...new Set([own ? "" : i.words, i.wentWell, i.felt?.words].map((x) => String(x ?? "").trim()))].filter((x) => x && !notSaid(x)), no = notSaid(i.words);
  const proof = [files.length && `<div class="thumbs" data-viewer-list>${files.map((p) => thumbHtml(r, p, null)).join("")}</div>`, i.proof && `<div>Noted: ${esc(i.proof)}</div>`, waiting.length && `<div>Kept on this phone, not sent yet: ${waiting.map(esc).join(", ")}</div>`].filter(Boolean);
  const n = files.length + waiting.length + (i.proof ? 1 : 0);
  return `<details class="card sign-look"${matchMedia("(min-width: 900px)").matches ? " open" : ""}><summary><b>${esc(fn)}'s exact words and the proof</b> <span class="muted">${words.length ? plural(words.length, "quote") : "No quote"} · ${n ? plural(n, "proof") : "no proof"}</span></summary>
    <div class="sl-side"><h4>What ${esc(fn)} said, word for word</h4>${words.map((x) => `<blockquote class="quote"><p>${esc(x)}</p></blockquote>`).join("") || `<p class="muted">${no ? esc(notSaidLine(fn, no)) : "None written down"}.</p>`}${own ? `<h4>In your words, not a quote</h4><p>${esc(own)}</p>` : ""}${i.wordsTranslation ? `<h4>Translation</h4><p>${esc(i.wordsTranslation)}</p>` : ""}
      <h4>Proof</h4>${proof.join("") || '<p class="warn-text">No proof yet, so this counts as talk only.</p>'}</div></details>`;
}
async function signPart(id) {
  const host = app.querySelector("#sign-host");
  if (!host) return;
  await load();
  const r = find(id), d = r.draft;
  if (!d || !r.session) return void (host.innerHTML = "");
  delete host.dataset.stale;
  if (d.auditStale) { host.innerHTML = `<div class="card muted" role="status">Your accepted fixes are in. Checking the whole note once…</div>`; try { await api("/api/edit/recheck", { id }); } catch (e) { host.innerHTML = `<div class="card"><div class="alert" role="alert"><b>Your fixes are saved, but not checked yet.</b> ${esc(aiTrouble(e))}</div><button type="button" class="btn" id="recheck">Check again</button></div>`; host.querySelector("#recheck").onclick = () => signPart(id); return; } return signPart(id); }
  const seen = JSON.stringify([d.note, d.suggested ?? []]); // the note as shown here: the server refuses the signature if it has changed since
  const old = focusMoved(d, r.prep);
  if (old) return void (host.innerHTML = `<div class="card warn" role="status"><b>This note is about the old focus.</b><div>${esc(old)}</div></div>`);
  const dm = { ...d, checkMode: r.checkMode }, mustN = gatherProblems(dm, r.flags ?? [], first(r)).filter((x) => x.must).length; // the same list and rule the server holds
  const { note, audit } = d, after = daysBetween(r.session.date, isoToday()), nsp = signProblem(dm), waiting = d.suggested?.some((x) => x.status === "suggested");
  // Read it back before they sign: the note's key points in plain words, from its sections (no AI). Their answer is kept with
  // the note; a change they ask for must be made before signing. Kept on this phone until signed (sessionStorage).
  const fn = first(r), rbKey = `rb:${id}:${r.session.startedAt}`, rbLines = readBack(note, agreedSteps(d), { first: fn, worker: d.input.worker || user().name, input: d.input });
  let rb = JSON.parse(sessionStorage.getItem(rbKey) || "{}");
  // Their own wording, which they can put right here: it changes the note wherever those exact words are, with no AI.
  const bare = (x) => String(x ?? "").trim().replace(/^["“]([^"“”]*)["”]$/, "$1");
  const rbOwn = [["words", `What ${esc(fn)} said`, d.input.wordsKind === "own" || notSaid(d.input.words) ? "" : d.input.words], ["matters", "What matters to me", d.input.agreed?.matters], ["helped", "What would tell me it helped", d.input.agreed?.helped]].map(([k, l, x]) => [k, l, bare(x)]).filter(([, , x]) => x);
  const lang = r.prep?.guide?.language || "";
  const rbCard = rbLines.length ? `<div class="card rb-card" id="rb"><h3>Read it back to ${esc(fn)}</h3><div class="muted">Read it out, or turn the screen round. Then ask: “Is that right?”</div>
    <ul class="rb-lines" lang="en">${rbLines.map((l) => `<li><b>${esc(l.label)}</b>${esc(l.text)}</li>`).join("")}</ul>${((t) => t && `<details class="rb-fold"><summary>Show ${esc(fn)}'s tree</summary>${t}</details>`)(readBackTreeHtml(r))}
    ${lang ? `<button type="button" class="btn ghost sm" id="rb-lang">Also in ${esc(lang)}</button><div id="rb-other" dir="auto"></div>` : ""}
    <div class="choices big-choices" role="group" aria-label="${esc(fn)}'s answer">${choice("rb", "ok", "That's right", rb.ok)}${choice("rb", "change", "Change this…", !!rb.change)}</div>
    <div id="rb-more" data-no-boxai${rb.change || rb.asking ? "" : " hidden"}>${rbOwn.map(([k, l, x]) => `<label for="rb-w-${k}">${l}</label><textarea id="rb-w-${k}" data-rb-w="${k}" rows="2" maxlength="1000">${esc(x)}</textarea>`).join("")}${rbOwn.length ? `<button type="button" class="btn ghost" id="rb-own">Save ${esc(fn)}'s words</button><div id="rb-own-m" role="status"></div>` : ""}
      <label for="rb-change">${rbOwn.length ? "Anything else to change?" : `What does ${esc(fn)} want changed?`} In their words</label><textarea id="rb-change" rows="2">${esc(rb.change ?? "")}</textarea>
      <label class="check"><input type="checkbox" id="rb-fixed"${rb.fixed ? " checked" : ""}><span>I've changed the note (in the parts above, then written it again)</span></label><button type="button" class="btn quiet" id="rb-none">Nothing to change</button></div></div>` : "";
  host.innerHTML = `<section class="stack sign-part"><div class="stack" data-stage-part="check"${app.dataset.stage && app.dataset.stage !== "check" ? " hidden" : ""}><h2 tabindex="-1">Check the note</h2>
  ${note.safeguardingFlag ? `<div class="alert" role="alert">Safeguarding: ${esc(note.safeguardingMessage)}</div>` : ""}
  <div class="muted">Session on ${esc(nice(r.session.date))} · ${after ? `<b class="warn-text">${writtenLabel(after)}</b>` : "Written on the day"}</div>
  <div id="fix-host"></div>
  ${((left) => left.length ? `<div class="card warn"><b>Not in this note: your quick notes from the visit</b><ul>${left.map((x) => `<li>${esc(x)}</li>`).join("")}</ul><div>If one matters, add it under What we did and write the note again. If not, leave it out.</div></div>` : "")(notesLeft(localDraft(id).live?.caps, [note.rmsDetails, ...note.sections.map((x) => x.text)].join("\n")))}
  <div class="card note-card"><div class="muted shape-status" role="status">Shaping your note…</div>
    <div class="muted">Read every line. Tap a sentence to see where it came from.</div>
    ${note.sections.map((s, i) => `<div class="src ${s.source}" style="animation:up .35s ${150 + i * 160}ms ease-out both"><div class="label">${esc(s.heading)}</div>${String(s.text).trim().split(/(?<=[.!?]["”]?)\s+/).map((t) => `<button type="button" class="sent" aria-expanded="false">${esc(t.trim())}</button>`).join(" ")}</div>`).join("")}
    <div class="src plan"><div class="label">Next step</div>${agreedSteps(d).map((x) => `<div>${esc(x.text)} · ${x.due ? esc(nice(x.due)) : "<b>no date</b>"} · ${esc(x.who) || "<b>who?</b>"}${x.idea ? ` · ${esc(ideaLabel(x.idea, first(r), d.input.worker))}` : ""}${x.barrier ? " · to sort what got in the way" : ""}</div>`).join("") || "<b>None agreed</b>"}</div>
  </div>
  ${note.questionsBeforeApproval.length ? `<div class="card"><div class="label">Questions before you approve</div>${note.questionsBeforeApproval.map((q) => `<div>• ${esc(q)}</div>`).join("")}<div class="muted">Add the answers in the parts above, then write the note again.</div></div>` : ""}
  ${reviewCard(r, d)}
  <details class="card"><summary><b>More about this note</b> <span class="muted">Checklist, what the colours mean, advice</span></summary><div class="stack">
    <div class="key"><span class="w">From what you did</span><span class="r">From ${esc(first(r))}'s answers</span><span class="b">Both</span></div>
    <div class="muted">${say("AI-assisted")}: written only from your answers. You check it and sign it. ${explain("AI-assisted")}</div>${checklistCard(d, id)}${ADVICE}</div></details></div>
  <div class="stack" data-stage-part="sign"${app.dataset.stage !== "sign" ? " hidden" : ""}>
  <h2 class="sign-h">Sign</h2>
  <div class="card gr-goes"><h3>Where this goes</h3><p><b>In the record:</b> the note, ${esc(fn)}'s words, next steps${d.input.others?.length ? ", what someone else told us" : ""} and the signature.</p>
    <p><b>On ${esc(fn)}'s copy:</b> ${note.safeguardingFlag || d.input.safeguarding === "concern" ? "next steps and the next visit only, because a worry was raised" : `what you did, ${esc(fn)}'s words, next steps and the next visit. Not worries or risks${d.input.others?.length ? ", or what someone else told us" : ""}`}.</p>
    <details><summary>Short summary for the records system</summary><div class="muted">This short version is copied into the records system (CRM, the same place as RMS). Check it too. ${explain("CRM")}</div><div class="crm-text">${esc(note.crmSummary || "No summary.")}</div></details></div>
  ${rbCard}
  <div class="card"><h3>${esc(first(r))}'s signature</h3><div class="muted">Sign with a finger or the mouse.${d.input.how && modeOf(d.input.how) !== "In Person" ? " Not needed for a phone or video session." : ""}</div>
    <canvas id="sig" class="sig-pad" width="600" height="180" aria-label="Signature box: draw a signature here"></canvas>
    <button type="button" class="btn ghost sm" id="sig-clear">Clear</button>
    <details><summary>${esc(first(r))} did not sign, or someone else signed</summary><label for="sig-why">Why did ${esc(first(r))} not sign?</label><input id="sig-why" placeholder="e.g. Did not want to sign today"><label for="sig-name">Who signed, if not ${esc(r.name)}?</label><input id="sig-name"></details></div>
  ${canOpenPage(user().role, "book") ? `<details class="card"><summary><b>Book the next visit</b> <span class="muted">Optional</span></summary><div class="muted">Pick a day to book it. If you leave this, ${esc(first(r))}'s usual day is used: ${esc(dayWords(nextSessionDay(r, r.session.date)))}.</div>
    ${dateField({ id: "nv-date", label: "Day (optional)", value: live[id]?.["nv-date"] || (r.booked?.date > r.session.date ? r.booked.date : ""), chips: visitDays(r, r.session.date), rule: notPast, marks: calMarks(r) })}
    ${timeField({ id: "nv-time", label: "Time", value: live[id]?.["nv-time"] || bookedVisit(r)?.time || visitTimes(r)[0].time, chips: visitTimes(r).map((x) => ({ label: x.label, time: x.time })) })}</details>` : ""}
  <div class="card"><label class="check"><input type="checkbox" id="ok"><span>I have read this note and the summary. They are accurate and only say what happened.</span></label></div>
  <div class="card left-card" id="sign-left" aria-live="polite"></div>
  <div class="cta">${audit.rag === "RED" || nsp || mustN ? `<button type="button" class="btn ghost" id="to-sug">Show what needs fixing</button>` : ""}<button class="btn" id="approve" disabled>${waiting ? "Answer the suggested next steps first" : audit.rag === "RED" ? "RED notes cannot be approved" : nsp || mustN ? "Fix the list at the top first" : "Approve and sign"}</button></div></div></section>`;
  app.signState = { ...(app.signState ?? {}), blocked: audit.rag === "RED" || !!nsp || mustN > 0 };
  if (app.dataset.stage) { app.querySelector("#no-note") && (app.querySelector("#no-note").hidden = true); app.stepTo?.(app.dataset.stage); }
  // After a fix: draw this part again in place (no reload), so the list, score and Sign button are up to date.
  const redraw = async () => { const y = scrollY; await signPart(id); scrollTo(0, y); };
  noteFlags(host, r, residents, redraw);
  fixList(host.querySelector("#fix-host"), { r, d: dm, flags: r.flags ?? [], post, esc, diff, reload: redraw });
  // Tap a sentence: which answer, tap or recap it came from (or that nothing you gave says it: check it).
  const srcs = noteSources(d.input, first(r));
  host.querySelectorAll(".sent").forEach((b) => (b.onclick = () => {
    const open = b.getAttribute("aria-expanded") === "true"; b.nextElementSibling?.classList.contains("sent-src") && b.nextElementSibling.remove(); b.setAttribute("aria-expanded", String(!open));
    if (open) return;
    const x = sentenceSource(b.textContent, srcs);
    b.insertAdjacentHTML("afterend", `<span class="sent-src ${x ? "" : "warn-text"}" role="status">${x ? `From: ${esc(x.label)}` : "Not found in what you gave: check it, and change it if it's wrong."}</span>`);
  }));
  wirePickers(host);
  const status = host.querySelector(".shape-status");
  setTimeout(() => (status.textContent = "Note ready to check"), calm.matches ? 0 : 500 + note.sections.length * 160);
  // Signature pad: plain canvas + pointer events, so a finger works on phones. Saved as a PNG with the note.
  const pad = host.querySelector("#sig"), pen = pad.getContext("2d");
  let inked = false, last = null;
  pen.lineWidth = 2.5; pen.lineCap = "round"; pen.strokeStyle = "#111";
  const pt = (e) => { const b = pad.getBoundingClientRect(); return [(e.clientX - b.left) * pad.width / b.width, (e.clientY - b.top) * pad.height / b.height]; };
  pad.onpointerdown = (e) => { pad.setPointerCapture(e.pointerId); last = pt(e); };
  pad.onpointermove = (e) => { if (!last) return; const p = pt(e); pen.beginPath(); pen.moveTo(...last); pen.lineTo(...p); pen.stroke(); last = p; inked = true; };
  pad.onpointerup = pad.onpointercancel = () => { last = null; drawSign(); };
  host.querySelector("#sig-clear").onclick = () => { pen.clearRect(0, 0, pad.width, pad.height); inked = false; drawSign(); };
  const tenantSig = () => ({ image: inked ? pad.toDataURL("image/png") : "", name: host.querySelector("#sig-name").value.trim(), reason: host.querySelector("#sig-why").value.trim() });
  const toSug = host.querySelector("#to-sug");
  if (toSug) toSug.onclick = () => { const c = host.querySelector("#fixes"); c.scrollIntoView({ block: "start" }); c.querySelector(".fix-row.must input, .fix-row.must textarea, .fix-row.must .btn")?.focus({ preventScroll: true }); };
  const ok = host.querySelector("#ok"), btn = host.querySelector("#approve");
  // Everything still needed to sign, listed by the button (the server holds the same rules), instead of an error after pressing it.
  const needSig = modeOf(d.input.how) === "In Person";
  let signLeft = [];
  app.signState = () => ({ rag: audit.rag, fixes: app.querySelectorAll("#fixes .fix-row.must").length, blocked: btn.disabled ? [{ button: "Approve and sign", why: signLeft }] : [] });
  // A press on the grey Approve button is a refusal too (disabled buttons get no click, but do get pointerdown).
  btn.parentElement.addEventListener("pointerdown", (e) => e.target.closest("#approve:disabled") && dispatchEvent(new CustomEvent("refused", { detail: "approve" })));
  // The stages' required items (stages.js) stop only Sign: safeguarding, the focus step's outcome, their words, a next step with who and when.
  const stageLeft = signBlockers(stageState(r, live[id] ?? {}, { next: agreedSteps(d), safe: !!d.input.safeguarding, words: d.input.words, outcome: d.input.outcome, noteWritten: true, mustFix: false })).map((x) => x.text);
  // Tapping Sign while something is missing: a gentle shake and the list in plain words (and a short buzz, never with reduced motion).
  btn.parentElement.addEventListener("click", () => { if (!btn.disabled) return; const box = host.querySelector("#sign-left");
    box.scrollIntoView({ block: "center" }); if (!calm.matches) { box.animate([{ transform: "translateX(0)" }, { transform: "translateX(-6px)" }, { transform: "translateX(6px)" }, { transform: "translateX(-3px)" }, { transform: "translateX(0)" }], { duration: 300 }); navigator.vibrate?.(30); } });
  const drawSign = () => {
    const rbFix = rb.asking && !rb.change ? `Write what ${fn} wants changed, or tick That's right.` : readBackProblem(fn, rb);
    const left = signLeft = [...(rbFix ? [`Must fix: ${rbFix}`] : []), ...stageLeft, ...signReasons({ rag: audit.rag, problem: nsp, needSig, inked, why: host.querySelector("#sig-why").value, ok: ok.checked, first: fn, mustFix: mustN })];
    host.querySelector("#sign-left").hidden = !left.length;
    host.querySelector("#sign-left").innerHTML = `<div class="label">Left before you can sign <span class="count">${left.length}</span></div><ul class="left-list">${left.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
    btn.disabled = left.length > 0;
  };
  ok.onchange = drawSign;
  host.querySelector("#sig-why").oninput = drawSign;
  const rbSave = () => { sessionStorage.setItem(rbKey, JSON.stringify(rb)); drawSign(); };
  host.querySelectorAll('[name="rb"]').forEach((x) => x.addEventListener("change", () => {
    rb = x.value === "ok" ? { ok: true } : { asking: true, change: host.querySelector("#rb-change").value.trim(), fixed: host.querySelector("#rb-fixed").checked };
    host.querySelector("#rb-more").hidden = x.value !== "change"; if (x.value === "change") host.querySelector("#rb-change").focus();
    rbSave(); }));
  host.querySelector("#rb-change")?.addEventListener("input", (e) => { rb = { ...rb, change: e.target.value.trim() }; rbSave(); });
  host.querySelector("#rb-fixed")?.addEventListener("change", (e) => { rb = { ...rb, fixed: e.target.checked }; rbSave(); });
  host.querySelector("#rb-none")?.addEventListener("click", () => { rb = {}; host.querySelectorAll('[name="rb"]').forEach((x) => (x.checked = false)); host.querySelector("#rb-change").value = ""; host.querySelector("#rb-fixed").checked = false; host.querySelector("#rb-more").hidden = true; rbSave(); }); // Change this… tapped by mistake
  host.querySelector("#rb-own")?.addEventListener("click", async (e) => {
    const b = e.currentTarget, m = host.querySelector("#rb-own-m"), now = rbOwn.map(([k, , was]) => ({ key: k, was, text: host.querySelector(`#rb-w-${k}`).value.trim() })).filter((x) => x.text !== x.was);
    if (!now.length) return (m.textContent = "Change the words first.");
    if (now.some((x) => !x.text)) return (m.textContent = "Write what they said. To take their words out, go back to the parts above.");
    b.disabled = true; m.textContent = "Saving…";
    try { for (const x of now) { await api("/api/draft/answer", { id, key: x.key, text: x.text }); const box = app.querySelector(`#${x.key}`); if (box) { box.value = x.text; box.dispatchEvent(new Event("input", { bubbles: true })); } }
      rb = {}; sessionStorage.setItem(rbKey, "{}"); toast(`Changed. Read it out to ${fn} again.`); await signPart(id); host.querySelector("#rb h3")?.scrollIntoView({ block: "center" }); host.querySelector('#rb [name="rb"]')?.focus({ preventScroll: true }); }
    catch (err) { b.disabled = false; m.innerHTML = `<span class="warn-text">${esc(err.message)}</span>`; }
  });
  host.querySelector("#rb-lang")?.addEventListener("click", async (e) => {
    const out = host.querySelector("#rb-other"); e.target.disabled = true; aiWorking(out, [`Putting it in ${lang}…`, "Keeping the meaning the same…"], { compact: true });
    try { const h = await api("/api/handout", { id, language: lang, readBack: rbLines.map((l) => `${l.label}: ${l.text}`) });
      out.innerHTML = h.translation ? `<ul class="rb-lines rb-other">${h.translation.sections.flatMap((x) => x.lines).map((l) => `<li>${esc(l)}</li>`).join("")}</ul><div class="muted">Made by AI from the lines above. If ${esc(fn)} is unsure, use an interpreter.</div>` : `<div class="muted">Not available in ${esc(lang)} just now.</div>`; }
    catch (err) { out.innerHTML = `<div class="muted">${esc(err.offline ? `No signal: read it in English, or use an interpreter.` : err.message)}</div>`; }
    e.target.disabled = false;
  });
  drawSign();
  btn.onclick = async () => {
    try {
      const { crmSummary, rms, planUpdate, noteId } = await api("/api/approve", { id, seen, signedBy: sessionStorage.getItem("draftWorker") || user().name, tenantSig: tenantSig(), ...(host.querySelector("#nv-date")?.value && { book: { date: host.querySelector("#nv-date").value, time: host.querySelector("#nv-time").value } }), readBack: rb.ok ? { ok: true } : rb.change ? { change: rb.change, fixed: !!rb.fixed } : null });
      sessionStorage.removeItem(rbKey);
      dropDraft(id);
      app.dataset.view = ""; app.oninput = app.onchange = null; app.pageOff?.abort(); app.signState = app.pageState = null;
      // Done (mockups/session, direction A): signed and when, what happens next, the records summary to copy, then next week's Get ready.
      const at = new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }), fn = esc(r.name.split(" ")[0]);
      app.innerHTML = `<div class="done-page"><div class="done-card"><svg class="done-tick" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10" pathLength="1"/><path d="M7 12.5l3.2 3L17 9" pathLength="1"/></svg><h2 tabindex="-1">Note signed</h2><div class="muted">Signed at ${at}${r.session ? ` · ${esc(signClock(r.session.startedAt, new Date(), r.session.signWithinMins)?.state === "over" ? "after the time to sign" : "on time")}` : ""}</div></div>
        ${rms ? `<section class="done-sec"><h3>Copy it into RMS</h3><div class="row"><button type="button" class="btn" data-copy="rms-all">Copy all for RMS</button><button type="button" class="btn ghost" id="rms-see">Copy box by box</button></div></section>` : ""}
        <section class="done-sec"><h3>What happens next</h3><ul class="done-list"><li>Your manager can see the note.</li><li>The next session's questions will be built from this note, for any worker.</li><li>Next steps you agreed are on ${fn}'s plan, with who and by when.</li><li>Signed notes are not changed. A fix is added as a LATE ENTRY, with who and when.</li></ul>
        ${canAssist() ? `<div id="done-offer"></div>` : ""}
        ${planUpdate ? `<div class="plan-upd">${icon("map", 16)} ${esc(planUpdate)} <a href="#/residents/${id}/plan">See the plan</a></div>` : ""}</section>
        <details class="done-sec rs-fold" hidden><summary><b>Summary for ${fn}</b> <span class="muted">Print it or save it for ${fn} to keep</span></summary><div></div></details>
        <div data-sheets></div>
        <section class="done-sec" data-no-boxai><label class="label" for="crm">Short summary for the records system (CRM, the same as RMS)</label><textarea id="crm" rows="6">${esc(crmSummary || "")}</textarea><div class="row"><button type="button" class="btn ghost" id="copy">Copy summary</button><a class="btn quiet" href="#/residents/${id}/sessions">See all notes</a></div></section>
        <section class="done-sec"><h3>Detailed summary for the council</h3><div class="muted">A full PDF of this visit, or of the last few months. You read it before you send it.</div><div class="row"><button type="button" class="btn ghost" id="council">Make the council summary</button></div></section>
        ${rmsCard(rms)}
        <div class="vs-bar" role="group" aria-label="What next"><a class="btn quiet" href="#/today">Back to Today</a><p class="muted"></p><a class="btn vs-go" href="#/prep/${id}">Next week's Get ready ${icon("chevron", 20)}</a></div></div>`;
      rmsWire(rms);
      if (rms) app.querySelector("#rms-see").onclick = () => app.querySelector(".card.rms").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" });
      toast("Saved");
      app.querySelector(".done-card h2").focus();
      const rsFold = app.querySelector(".rs-fold"); // the note as signed, read back from the server; it is on the visit page too
      load().then(() => { rsFold.hidden = !residentSummaryIn(rsFold.querySelector("div"), find(id), noteId); sheetsIn(app.querySelector(".done-page"), find(id));
        const offer = app.querySelector("#done-offer"); if (offer && hardVisit(find(id))) offer.innerHTML = offerHtml("Some of that was hard. That happens, and it doesn't mean you did it wrong. Pathway can help you plan the next one.", "Help me plan the next one"); }, () => {});
      app.querySelector("#council").onclick = () => load().then(() => councilDialog(find(id), noteId), fail);
      const copy = app.querySelector("#copy"), box = app.querySelector("#crm");
      copy.onclick = async () => {
        try { await navigator.clipboard.writeText(box.value); copy.textContent = "Copied"; toast("Copied"); } catch { box.select(); copy.textContent = "Selected: press Ctrl+C"; }
      };
    } catch (e) { fail(e); if (e.status === 409) signPart(id); } // changed on another screen: show the newest note to read
  };
}

// ---------- Support audit (whole file, printable): see auditview.js ----------
const audit = (id) => auditPage(id, { app, api, load, find, esc, nice, back, busy, fail, everyone });

// ---------- Dashboard ----------
// Nobody on file yet: what to set up, in the order that works (a resident needs a home and a key worker).
const firstSteps = (role) => `<h3>Start here</h3><ol class="first-steps"><li>${properties.length ? "✓ " : ""}<a href="#/property/new">Add a property</a>${role === "admin" ? `, or <a href="#/import/properties">import a list</a>` : ""}</li>
  <li>${role === "admin" ? `<a href="#/staff">Add your staff</a>` : "Staff (an admin adds these)"}, managers first</li><li><a href="#/add">Add a resident</a>, or <a href="#/import/residents">import a list</a></li></ol>`;
async function dashboard() {
  const d = await api("/api/dashboard");
  await loadProps();
  const scored = d.rag.GREEN + d.rag.AMBER + d.rag.RED, w = (n) => `${(n / (scored || 1)) * 100}%`;
  await load();
  const today = isoToday(), red = residents.filter((r) => r.audit?.rag === "RED").length, role = user().role, lead = ["manager", "auditor", "admin"].includes(role);
  const plans = lead ? await api("/api/staffplans").catch(() => ({})) : {};
  const items = lead ? byUrgency([...residents.flatMap((r) => itemsFor(r, today)), ...planItems(plans)]) : [];
  const stat = (label, value, sub = "") => `<div class="card stat"><div class="muted">${label}</div><div class="big">${value}</div>${sub ? `<div class="muted">${esc(sub)}</div>` : ""}</div>`;
  const bad = (n) => (n ? `<b class="bad">${n}</b>` : 0), sg = items.filter(isSafeguarding).length, late = items.filter((x) => urgency(x) === 1), unsigned = items.filter((x) => x.kind === "Note not signed").length;
  const staff = new Set(residents.map((r) => r.worker).filter(Boolean)).size, people = (n) => `${n} ${n === 1 ? "person" : "people"}`;
  // One strip of key numbers, each a figure and its words: what needs a manager first; the managing agent keeps its figures.
  const fig = (value, label) => `<div class="ov-kpi"><div class="big">${value}</div><div>${label}</div></div>`;
  // No key worker and RED files are not tiles in the mockup: they are urgent items in Needs you now, a row in Your team and a column in Properties.
  const stats = lead ? `<div class="card ov-kpis">${fig(bad(sg), "Safeguarding concerns open") + fig(bad(late.length), `Urgent or late${late.length ? `, for ${people(new Set(late.map((x) => x.r.name)).size)}` : ""}`)
      + fig(unsigned, "Notes waiting to be signed") + fig(d.residents, `People supported by ${staff} staff`)}</div>`
    : `<div class="grid stats">${stat("Properties", properties.length) + stat("Residents", d.residents) + stat("Notes on file", d.notes) + stat("No roadmap yet", d.noRoadmap.length) + stat("Files audited RED", red)}</div>`;
  // "Team today" in sentences: how much is urgent, what most of it is, and safeguarding in words.
  const top = Object.entries(Object.groupBy(late, (x) => x.kind)).sort((a, b) => b[1].length - a[1].length)[0];
  const SAY = { "Note not signed": "notes waiting to be signed", "No risk plan": "high risks with no risk plan", "No contact": "people not seen for too long", "Action overdue": "actions past their date", "No key worker": "people with no key worker", "File audit RED": "files audited RED" };
  const say = lead ? `<p class="ov-say"><b>${late.length ? `${late.length} ${late.length === 1 ? "thing is" : "things are"} urgent or late.` : "Nothing is urgent or late."}</b>
    ${top && top[1].length > 1 ? ` ${top[1].length === late.length ? "All are" : top[1].length * 2 > late.length ? "Most are" : `${top[1].length} are`} ${esc(SAY[top[0]] ?? `“${top[0].toLowerCase()}”`)}.` : ""} <span class="${sg ? "ov-say-sg" : ""}">${sg ? `${sg} safeguarding ${sg === 1 ? "concern is" : "concerns are"} open.` : "No safeguarding concerns are open."}</span></p>` : "";
  // Needs you now: grouped by person, safeguarding first, up to 2 things each; Show more opens the full list in Team oversight below.
  const groups = needsGroups(items), hidden = groups.slice(NEEDS_PEOPLE), things = (n) => `${n} ${n === 1 ? "thing" : "things"}`;
  const SELF = ["No risk plan", "No contact", "Note not signed", "No key worker", "Records requested"]; // their text says what they are; the rest get their kind first
  const line = (x) => `<a class="ov-line" href="${x.href}"><span class="pill ${isSafeguarding(x) || !x.level ? "RED" : x.level === 1 ? "AMBER" : "soft"} td-st">${needsWord(x)}</span><span>${SELF.includes(x.kind) ? "" : `${esc(x.kind)}: `}${esc(x.text)}</span></a>`;
  const person = (g) => { const r = g[0].r, noKw = g[0].kind === "No key worker", more = g.slice(NEEDS_EACH);
    return `<li class="ov-p">${avatar(r)}<div class="txt"><div class="ov-pwho"><b>${esc(r.name)}</b> <span class="muted">· ${[r.id ? esc(r.worker || "No key worker") : "Staff action plan", [r.room?.split(",")[0], r.property].filter(Boolean).map(esc).join(", ")].filter(Boolean).join(" · ")}${r.workerOffList ? ' <span class="tag">not on staff list</span>' : ""}</span></div>
      ${g.slice(0, NEEDS_EACH).map(line).join("")}${more.length ? `<a class="ov-extra" href="${more[0].href}">${more.length} more ${more.length === 1 ? `thing for ${esc(r.name.split(" ")[0])}: ${esc(more[0].kind.toLowerCase())}, ${esc(more[0].text)}` : `things for ${esc(r.name.split(" ")[0])}`}</a>` : ""}</div>
      <a class="btn ${noKw ? "" : "ghost "}ov-open" href="${g[0].href}"${noKw ? "" : ` aria-label="Open ${esc(r.name)}"`}>${noKw ? "Choose a key worker" : "Open"}</a></li>`; };
  const needs = lead ? `<section class="card needs-now" aria-labelledby="nn-h"><div class="row between"><h2 id="nn-h">Needs you now</h2>${items.length ? `<span class="pill soft td-st">${people(groups.length)} · ${late.length} urgent or late, ${items.length} in all</span>` : ""}</div>
    <div class="muted">Grouped by person, most urgent first. Up to ${NEEDS_EACH} things each.</div>
    ${groups.length ? `<ul class="ov-people">${groups.slice(0, NEEDS_PEOPLE).map(person).join("")}</ul>` : !residents.length && !d.residents ? firstSteps(role) : `<div class="banner GREEN">No one needs attention. Nice work ✓</div>`}
    ${hidden.length ? `<button type="button" class="btn quiet ov-more" data-open-fold="dash-oversight">Show ${people(hidden.length).replace(/ (person|people)$/, " more $1")} (${things(hidden.flat().length)})</button>` : ""}</section>` : "";
  // Your team: each worker, how many people they support and how those people are doing (words, and a dot per person).
  // This week: the weekly report's own figures for the week so far (the server works them out; none if offline).
  const wk = lead ? await api(`/api/weekly?from=${today}`).catch(() => null) : null, wf = (k) => wk?.figures?.find((x) => x.key === k);
  const span = (a, b) => { const f = (x, o) => new Date(`${x}T12:00`).toLocaleDateString("en-GB", o); return `${f(a, { weekday: "long", day: "numeric" })} to ${f(b, { weekday: "long", day: "numeric", month: "long" })}`; };
  const worst = new Map(); for (const x of items) if (x.r.id) worst.set(x.r.id, Math.min(worst.get(x.r.id) ?? 9, x.level));
  const STATE = [["red", "urgent"], ["amber", "late"], ["green", "on track"]], stateOf = (r) => Math.min(worst.get(r.id) ?? 2, 2);
  const teamRows = Object.entries(Object.groupBy(residents.filter((r) => !r.archived), (r) => r.worker || "")).sort(([a], [b]) => (!a) - (!b) || a.localeCompare(b)).map(([w, list]) => {
    const n = STATE.map((_, i) => list.filter((r) => stateOf(r) === i).length);
    return `<li class="ov-tm">${w ? avatar({ name: w }, "sm") : '<span class="avatar sm" aria-hidden="true">?</span>'}<div class="txt">${w ? `<a href="#/worker/${encodeURIComponent(w)}"><b>${esc(w)}${w === user().name ? " (you)" : ""}</b></a>` : `<a href="#/residents"><b>No key worker yet</b></a>`}
      <span class="muted">${people(list.length)} · ${STATE.map(([, word], i) => (n[i] ? `${n[i]} ${word}` : "")).filter(Boolean).join(", ")}</span>
      <span class="ov-dots" aria-hidden="true">${list.slice(0, 40).map((r) => `<i class="${STATE[stateOf(r)][0]}"></i>`).join("")}${list.length > 40 ? `<small>+${list.length - 40}</small>` : ""}</span></div></li>`;
  }).join("");
  const side = lead ? `<div class="ov-side"><section class="card ov-team" aria-labelledby="tm-h"><h2 id="tm-h">Your team</h2><div class="muted">Each dot is one person they support.</div><ul>${teamRows}</ul>
      <div class="ov-key" aria-hidden="true"><span><i class="green"></i>On track</span><span><i class="amber"></i>Late</span><span><i class="red"></i>Urgent</span></div></section>
    <section class="card ov-week" aria-labelledby="wk-h"><h2 id="wk-h">This week</h2>${wk ? `<div class="muted">${esc(span(wk.from, wk.to))}</div>
      <dl>${[["Visits done", wf("done") && `${wf("done").value} of ${wf("done").of} planned`], ["Notes written on the day", wf("onDay") && `${wf("onDay").value} of ${wf("onDay").value + wf("late").value}`],
        [wf("signedOnTime")?.label, wf("signedOnTime")?.value != null && `${wf("signedOnTime").value}%`], ["Safeguarding concerns", wf("safeguarding") && (wf("safeguarding").value ? `${wf("safeguarding").value} raised` : "None raised")]]
        .filter(([, v]) => v).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>` : ""}
      <a class="btn ghost" href="#/weekly?from=${today}">Open the weekly report</a></section></div>` : "";
  const menu = [["#/weekly", "Weekly report"], ...(canOpenPage(role, "progress") ? [["#/progress", "Progress by worker"]] : []), ...(canOpenPage(role, "digest") ? [["#/digest", "Due this week"]] : []), ...(canEditProps() ? [["#/property/new", "Add property"]] : []), ...(role === "admin" ? [["#/import/properties", "Import properties from a spreadsheet"]] : []), ["#/residents", "See all residents"]];
  // Managing agent: steps done alone per property, last 12 weeks (counts from the server, no names or text). outcomes.js
  const aloneCell = (list) => { if (role !== "agent") return ""; const a = list.reduce((n, r) => n + (r.indep?.alone ?? 0), 0), d = list.reduce((n, r) => n + (r.indep?.done ?? 0), 0); return `<td>${d >= 5 ? `${Math.round((a / d) * 100)}% <span class="muted">(${a} of ${d})</span>` : `<span class="muted">Not enough yet</span>`}</td>`; };
  const propsTable = `<div class="scroll"><table class="tbl num"><tr><th>Property</th><th>Rooms</th><th>Free rooms</th><th>No contact for over 7 days</th><th>No roadmap</th><th>Audited RED</th>${role === "agent" ? "<th>Steps done alone, last 12 weeks</th>" : ""}</tr>
    ${[...properties].sort((a, b) => a.name.localeCompare(b.name)).map((p) => {
      const list = residents.filter((r) => r.property === p.name), n = (f) => list.filter(f).length, show = (x) => (x ? `<b class="bad">${x}</b>` : "0");
      return `<tr><td><a href="#/property/${esc(p.id)}">${esc(p.name)}</a></td><td>${occ(p)}</td><td class="text">${p.free.length ? esc(p.free.join(", ")) : "Full"}</td><td>${show(n((r) => notSeenForAWeek(r, today)))}</td><td>${show(n((r) => !r.roadmap))}</td><td>${show(n((r) => r.audit?.rag === "RED"))}</td>${aloneCell(list)}</tr>`;
    }).join("")}</table></div>`;
  const quality = `<div class="muted">Notes written in the app are scored when they are signed. ${scored} of ${d.notes} notes are scored. ${explain("RAG")}</div>
    <div class="chips">${rag("GREEN", ` ${d.rag.GREEN}`)}${rag("AMBER", ` ${d.rag.AMBER}`)}${rag("RED", ` ${d.rag.RED}`)}</div>
    <div class="ragbar"><div style="width:${w(d.rag.GREEN)};background:var(--green)"></div><div style="width:${w(d.rag.AMBER)};background:var(--amber)"></div><div style="width:${w(d.rag.RED)};background:var(--red)"></div></div>`;
  const recent = d.recent.length ? d.recent.map((n) => `<a class="line"${canOpenPage(role, "residents", n.id) ? ` href="#/residents/${n.id}/sessions"` : ""}><div class="row between"><div><b>${esc(n.resident)}</b> · ${esc(nice(n.date))} · ${esc(n.worker)}</div>${rag(n.rag, n.score != null ? ` ${n.score}/20` : "")}</div><div class="muted clamp">${esc(n.text)}</div></a>`).join("") : `<div class="muted">No notes yet. Signed notes show here.</div>`;
  const reqs = role === "agent" ? "" : requestsCard(residents), over = oversight(residents, today, role, plans);
  app.innerHTML = `<div class="ov-head"><div><div class="ov-date">${esc(new Date(`${today}T12:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }))}${lead ? ` · ${esc(user().name)}'s team` : ""}</div><h1>${lead ? "Team today" : "Dashboard"}</h1></div><div class="row">${lead ? (canAdd() ? `<a class="btn ghost ov-add" href="#/add">Add a resident</a>` : "") : addBtn()}
    <details class="row-menu rp-more"><summary class="btn ghost" aria-label="More pages">${icon("more", 20)}<span class="rp-more-l">More</span></summary><div class="menu">${menu.map(([h, l]) => `<a href="${h}"><span>${esc(l)}</span></a>`).join("")}</div></details></div></div>
  ${say}
  ${lead ? `<div id="lw-now"></div>` : ""}
  ${lead ? sgStrip(items) : ""}
  ${stats}
  ${lead ? `<div class="ov-dash">${needs}${side}</div>` : new Date().getDay() === 1 ? `<a class="card line" href="#/weekly"><b>Last week's report is ready</b> <span class="muted">Open the weekly report.</span></a>` : ""}
  ${over ? fold("dash-oversight", "Team oversight", over, { hint: "Every issue with filters, and each support worker" }) : fold("dash-flags", "Flags", flagRollup(residents) || `<div class="muted">No flags. Nothing needs a look.</div>`)}
  ${fold("dash-day", "Today's audit", `<div id="day-slot"></div>`, { hint: "Notes still to sign today" })}
  ${reqs ? fold("dash-requests", "Records requested", reqs) : ""}
  ${canAssist() ? fold("dash-asst", "Ask the AI", `<div id="asst"></div>`, { hint: "Ask about anyone you can see" }) : ""}
  ${fold("dash-plan", "To-do, quick tools and calendar", `${plannerSlots("tools")}<div class="pl-grid">${plannerSlots("todo")}${plannerSlots("cal")}</div>`)}
  ${fold("dash-props", "Properties", propsTable, { count: properties.length })}
  ${fold("dash-quality", "Note quality", quality, { hint: `${scored} of ${d.notes} notes scored` })}
  ${fold("dash-recent", "Recent notes", recent)}`;
  wireHead(app);
  if (app.querySelector("#lw-now")) await outNowCard(app.querySelector("#lw-now"), api, toast);
  app.querySelector("#day-slot").innerHTML = await daySummary(api);
  if (canAssist()) assistantChat(app.querySelector("#asst"), { prompts: DASH_PROMPTS(role === "worker" ? "" : [...new Set(residents.map((r) => r.worker).filter(Boolean))].sort()[0]) });
  await wirePlanner(app, { api, residents, user, today, toast, fail });
  wireOversight(app);
  if (role === "agent") await rslRequestsCard({ app, api, user, toast }, [...new Set(properties.map((p) => p.managingAgent).filter(Boolean))], dashboard); // shortcut: the agent's organisation is whoever runs the properties they see, until sign-in says who they are
  requestAnimationFrame(() => app.querySelectorAll("[data-w]").forEach((el) => (el.style.width = el.dataset.w)));
}

// ---------- Today: who to see, one big card each ----------
async function todayPage() {
  const today = isoToday(), u = user();
  const day = dayCounts(residents, today, u.role, u.name), mine = day.mine; // the same counts as the welcome card
  // Cover: tenants whose session you picked up (their file is open to you), then teammates' tenants you could pick up (names only).
  const team = [...residents.filter((r) => !mine.includes(r)), ...(u.role === "worker" ? await api("/api/pickup").catch(noSignal([])) : [])];
  const since = (r) => sinceContact(r, today), lastSeen = (r) => (since(r) === null ? "never seen" : since(r) === 0 ? "seen today" : `last seen ${new Date(Date.parse(today) - since(r) * 864e5).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })}`);
  const seen = (r) => { const d = since(r); return d === null ? "Never seen" : d === 0 ? "Seen today" : `Last seen ${d} day${d > 1 ? "s" : ""} ago`; };
  const where = (r) => [r.room.split(",")[0], r.property].filter(Boolean).map(esc).join(" · ");
  const lp = (laptop, phone) => (laptop === phone ? laptop : `<span class="td-l">${laptop}</span><span class="td-p">${phone}</span>`); // words that differ by screen, as in the mockup
  // Up next (big card) for the first person, Later today rows for the rest. Every status has a word, not just a colour.
  // Anything else about a person (next visit pill, sessions by others, Record contact for the rest) is one tap away on their page.
  // What was agreed last time: what, who, by when, and whether it is due, as on Get ready. Words, not just colour.
  const agreed = (r) => { const xs = openItems(r).slice(0, 3); if (!xs.length) return "";
    const st = (x) => (!x.due ? ["soft", "Not heard yet"] : x.due === today ? ["AMBER", "Due today"] : x.due < today ? ["RED", "Late"] : ["soft", `Due ${new Date(`${x.due}T12:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}`]);
    return `<div class="td-agreed"><b>Agreed last time</b><ul>${xs.map((x) => `<li><span class="grow"><span class="td-ag-t">${esc(x.text)}</span><span class="muted">${esc([x.who, x.due ? `by ${new Date(`${x.due}T12:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}` : ""].filter(Boolean).join(" · "))}</span></span><span class="pill ${st(x)[0]} td-st">${st(x)[1]}</span></li>`).join("")}</ul></div>`; };
  const card = (r, late, big) => {
    const focus = r.prep?.mainFocus ?? r.nextPrep?.mainFocus ?? openItems(r)[0]?.text ?? [...r.risks].sort((a, b) => b.score - a.score)[0]?.name ?? "First visit";
    const main = mainAction(r, { canAdd: canAdd(), draftHref: draftHref(r) }); // the profile's main button: Get ready (Start visit here), or Carry on with session
    const long = late ? overdueText(r, today) : "Due today"; // the same words as My day (timeline.js)
    const st = (words) => `<span class="pill ${late ? "RED" : "AMBER"} td-st">${words}</span>`;
    const row = missedInRow(r.notes), miss = row >= 2 ? ` <span class="pill RED td-st">Missed ${row} visits in a row: may be a welfare concern</span>` : "";
    const c = missedConcern(r), steps = c ? `<span class="warn-text">${esc(c.steps.map(([t, ok]) => `${t}: ${ok ? "yes" : "not yet"}`).join(" · "))}</span>` : ""; // the red card's steps, in a line
    if (!big) return `<li><a class="td-li today-card" href="#/residents/${r.id}">${avatar(r)}<span class="txt"><b>${esc(r.name)}</b><span>${esc(focus)}</span><span class="td-l">${st(long)}${miss}</span>${steps}</span><span class="td-p">${st(late ? "Overdue" : "Due today")}${miss}</span>${icon("chevron", 20)}</a></li>`;
    const high = r.risks.filter((k) => k.score >= 5).sort((a, b) => b.score - a.score);
    return `<article class="card td-next today-card" aria-labelledby="td-next-h"><div class="td-k"><span id="td-next-h">Up next</span>${st(long)}${miss}</div>
      <div class="td-who">${avatar(r, "lg")}<div class="grow"><h2><a href="#/residents/${r.id}">${esc(r.name)}</a></h2><div class="muted">${where(r)}<span class="td-l"> · ${lastSeen(r)}</span></div></div><a class="td-open" href="#/residents/${r.id}">Open ${esc(first(r))}'s page</a></div>
      ${concernHtml(c, { esc, safeSteps: SAFE_STEPS })}
      <div class="td-boxes"><div class="td-box"><b>Today's focus</b>${esc(focus)}</div>
        ${agreed(r)}
        ${high.length ? `<div class="td-box td-risks"><b>Before you go</b><div class="td-tags">${high.map((k) => `<span class="pill RED td-st">${esc(k.name)} · High${k.plan ? "" : ", no plan yet"}</span>`).join("")}</div></div>` : ""}</div>
      <div class="td-acts">${main ? `<a class="btn td-main" href="${main.href}">${esc(main.label === "Get ready" ? "Start visit" : main.label)}</a>` : ""}<div class="td-two"><a class="btn quiet" href="#/record/${r.id}">${icon("phone", 18)}Record a call</a>${canAdd() ? `<a class="btn quiet" href="#/attempt/${r.id}" aria-label="Not today: record a missed visit for ${esc(r.name)}"><svg class="ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>Not today</a>` : ""}</div></div></article>`;
  };
  // Finish off: one row per session still to write up or sign, how long is left to sign it, and the late-entry rule after 48 hours.
  const todo = (r) => { const c = signClock(r.session.startedAt, new Date(), r.session.signWithinMins), lateEntry = !canWriteNote(r.session.startedAt), f = esc(first(r));
    const title = lateEntry ? `${lp(`Write a late entry for ${f}'s visit`, `Late entry for ${f}'s visit`)}` : r.draft ? lp(`Sign your note for ${f}'s visit`, `Sign ${f}'s visit note`) : `Write up ${f}'s visit`;
    const sub = lateEntry ? `Over ${TIMING.lateEntryHours} hours, so it needs a late entry with the reason` : `${lp(`Started ${esc(new Date(`${r.session.date}T12:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }))}`,r.draft ? "Not signed yet" : "Not written up yet")}${c ? ` · ${esc(c.text)}` : ""}`;
    const go = lateEntry ? btn(`#/session/${r.id}`, "Write late entry") : `<a class="btn td-l" href="${draftHref(r)}">${r.draft ? "Read and sign" : "Write up"}</a><a class="btn ghost td-p" href="${draftHref(r)}">${r.draft ? "Sign" : "Write up"}</a>`;
    return `<div class="td-todo"><span class="td-tick" aria-hidden="true"></span><div class="txt"><b>${title}</b><span class="muted${c?.state === "over" || lateEntry ? " bad" : ""}">${sub}</span></div>
      <span class="pill ${lateEntry ? "RED" : "AMBER"} td-st td-l">${lateEntry ? "Late entry" : r.draft ? "Not signed" : "Not written up"}</span>${go}</div>`; };
  const due = day.due, late = day.late;
  const open = day.notes; // unfinished sessions: their draft is waiting
  const byOthers = mine.flatMap((r) => sessions(r).filter((s) => s.worker && s.worker !== r.worker && s.worker !== u.name && daysBetween(s.date, today) <= 7).map((s) => ({ r, s })));
  // Urgent items on the worker's own residents (the same list their manager sees on the dashboard).
  const all = mine.flatMap((r) => itemsFor(r, today)), urgent = all.filter((x) => x.level === 0);
  // Two sections first: what to write up, and who to see. Everything else is one tap away under More.
  const more = `<div class="row"><a class="btn ghost sm" href="#/weekly">Weekly report</a></div><div id="more-top"></div>
  ${urgent.length ? `<section class="card ov today-urgent"><h2>Needs your attention <span class="count">${urgent.length}</span></h2><div class="muted">Urgent for your residents, safeguarding first. Open one to go straight to that part of the file.</div><div class="ov-list">${itemList(urgent)}</div></section>` : ""}
  ${canAssist() ? `<div id="asst"></div>` : ""}${plannerSlots("tools")}${plannerSlots("todo")}
  ${byOthers.length ? `<h2>Seen by someone else <span class="count">${byOthers.length}</span></h2>${byOthers.map(({ r, s }) => `<div class="card"><div><a href="#/visit/${r.id}/${s.id}"><b>Session by ${esc(s.worker)} on ${esc(nice(s.date))}</b></a> with ${esc(r.name)}</div><div class="muted">${esc(s.title)}</div>
    <div class="cta-inline">${btn(`#/residents/${r.id}/sessions`, "Timeline", true)}${btn(r.prep ? `#/session/${r.id}` : `#/prep/${r.id}`, "Carry on")}</div></div>`).join("")}` : ""}
  ${plannerSlots("cal")}
  ${u.role === "worker" && team.length ? `<details class="card" id="pickup"${mine.length ? "" : " open"}><summary><b>Start a session with someone else</b></summary>
    <div class="muted">Tenants of others in your team. Picking one up starts a session in your name and opens their file to you until the note is signed or the session is cancelled. Their key worker sees the note.</div>
    <label for="pk-q">Search by name or room</label><input id="pk-q" type="search" autocomplete="off">
    <div id="pk-list" class="stack">${team.map((r) => `<div class="row between" data-q="${esc(`${r.name} ${r.room}`.toLowerCase())}"><span><b>${esc(r.name)}</b> <span class="muted">· ${esc(r.room.split(",")[0])} · key worker ${esc(r.worker)}</span></span>${!residents.includes(r) ? `<button type="button" class="btn ghost sm" data-pick="${esc(r.id)}">Pick up</button>` : btn(`#/prep/${r.id}`, "Get ready", true)}</div>`).join("")}</div></details>` : ""}`;
  const order = [...late.map((r) => [r, true]), ...due.map((r) => [r, false])], rest = mine.filter((r) => !late.includes(r) && !due.includes(r));
  // The rest of the person's residents, so nobody is out of sight now there is no side list.
  const week = rest.length ? fold("today-week", "Rest of the week", `<ul class="td-list">${rest.map((r) => `<li class="td-li">${avatar(r)}<div class="txt"><a class="td-name" href="#/residents/${r.id}">${esc(r.name)}</a><span class="muted">${where(r)} · ${seen(r)}</span></div></li>`).join("")}</ul>`, { count: rest.length, hint: "Not due today" }) : "";
  // My day for a support worker; the same visits for their team for managers, auditors and admins (to look at, no order or bring list).
  const planCard = () => (canOpenPage(u.role, "today") ? dayPlanCard({ team: u.role !== "worker", mine: dayCounts(residents, today, u.role, u.name).mine, notes: dayCounts(residents, today, u.role, u.name).notes, today, plan: readPlan(localStorage, u.username, today), draftHref, canAdd: canAdd() }) : "");
  app.innerHTML = todaySections({ sg: sgStrip(all), plan: planCard(), writeUp: open.filter((r) => r.session && !r.archived).map(todo), toSee: order.map(([r, l], i) => card(r, l, i === 0)), week, more, openMore: !mine.length,
    none: mine.length ? emptyState("today", "No visits today.", "No one is due to be seen. Nice work.", `<a class="btn" href="#/residents">See all residents</a>`)
      : emptyState("residents", "No residents yet.", "Your visits show here once you have residents.", canAdd() ? `<a class="btn" href="#/add">Add a resident</a>` : `<a class="btn" href="#/residents">See all residents</a>`),
    day: { date: new Date(`${today}T12:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }), name: esc(u.name), done: mine.filter((r) => sinceContact(r, today) === 0).length, next: order[0] ? esc(first(order[0][0])) : "",
      seen: mine.filter((r) => sinceContact(r, today) === 0).map((r) => esc(first(r))).join(", ") } });
  if (u.role === "worker") wireDayPlan(app, { mine: () => dayCounts(residents, today, u.role, u.name).mine, card: planCard, today, who: u.username, store: localStorage, fail,
    prepare: (r, el) => { aiWorking(el, [`Getting ready for ${first(r)}…`, "Reading the roadmap and last note…", "Choosing today's focus…", `Writing questions for ${first(r)}…`], { compact: true }); return api("/api/prepare", { id: r.id, worker: u.name, open: openItems(r), choice: readyChoice(r) }); }, reload: () => load().catch(noSignal()) });
  // Cards tenants shared that need a reply (tenantcards.js): one row a person, above "Finish off".
  if (["worker", "manager"].includes(u.role)) api("/api/cards").then((x) => app.querySelector("#write-up")?.insertAdjacentHTML("beforebegin", waitingHtml(x.waiting, residents))).catch(() => {});
  // The day's summary and planner need signal; the residents above do not.
  app.querySelector("#more-top").innerHTML = (await todayCard(api).catch(noSignal(""))) + (u.role === "worker" ? await planTodayCard(api).catch(noSignal("")) : "") + requestsCard(mine);
  if (canAssist()) assistantChat(app.querySelector("#asst"), { prompts: [due[0] || late[0] ? `Prepare today's session for ${first(due[0] || late[0])}` : "", ...DASH_PROMPTS("")].filter(Boolean) });
  stagger(app.querySelectorAll(".today-card"));
  await wirePlanner(app, { api, residents, user, today, toast, fail }).catch(noSignal());
  const q = app.querySelector("#pk-q");
  app.querySelectorAll("[data-pick]").forEach((b) => (b.onclick = async () => {
    try { await api("/api/start", { id: b.dataset.pick, worker: u.name }); location.hash = `#/prep/${b.dataset.pick}`; } catch (e) { fail(e); }
  }));
  if (q) q.oninput = () => app.querySelectorAll("#pk-list [data-q]").forEach((x) => (x.hidden = !x.dataset.q.includes(q.value.trim().toLowerCase())));
}

// ---------- Settings: who is signed in, password, photo, theme ----------
// Look choices in Settings > Appearance: [setting, heading, hint, [value, words]...]. "" is the normal look.
const LOOK_GROUPS = [
  ["icons", "Menu icons", "", [["", "Colourful"], ["one", "One colour"], ["plain", "Plain grey"]]],
  ["density", "Spacing", "Compact fits more on the screen.", [["", "Comfortable"], ["compact", "Compact"]]],
  ["corners", "Corners", "", [["", "Rounded"], ["square", "Square"]]],
  ["roadmap", "Roadmap style", "How a resident's weekly plan is laid out. You can also switch it on the roadmap.", [["", "Path"], ["timeline", "Timeline"], ["board", "Board"]]],
  ["labels", "Words under menu icons", "On laptops and tablets, show each menu icon's name under it.", [["", "Hide"], ["on", "Show"]]],
];
async function settingsPage() {
  const u = user();
  app.innerHTML = `<div class="rc-page rc-settings">${rcHead(`Settings · ${esc(ROLES[u.role]?.label ?? u.role)}`, "Settings", { lede: "Your account, how the app looks, and help tips. Changes are saved straight away." })}
  <div class="rc-two"><aside class="rc-side stack"><div class="card"><h2>You</h2>
    <div>Signed in as <b>${esc(u.name)}</b> (${esc(ROLES[u.role]?.label ?? u.role)})<div class="muted">Username ${esc(u.username)}. Your role is set by an admin on the Staff page.</div></div>
    <div class="row"><button type="button" class="btn ghost" id="pw-change">Change password</button><button type="button" class="btn ghost" id="sign-out">Sign out</button></div></div>
  <div class="card" id="ts-card"></div>
  <div id="guidance-set"></div><div id="acts-set"></div><div id="services-set"></div><div id="support-links-set"></div><div id="form-codes"></div><div id="form-pack"></div><div id="form-words"></div><div id="rm-settings"></div>
  <div class="card"><h2>Your photo</h2><div class="muted">Shown next to your name in this app. Cropped to a square in your browser; location data is removed.</div><div id="me-photo"></div></div></aside>
  <div class="rc-main stack"><div class="card"><h2>Appearance</h2><div class="muted">Dark mode is easier on the eyes at night. Saved in this browser straight away.</div>
    <div class="seg" role="group" aria-label="Theme">${[["light", "Light", "sun"], ["dark", "Dark", "moon"], ["", "Match device", "device"]].map(([k, l, i]) => `<button type="button" data-theme-pick="${k}" aria-pressed="${theme() === k}">${icon(i, 20)} ${l}</button>`).join("")}</div>
    <h3>Colours</h3><div class="muted">Changes buttons, links and menu colours as you tap. Red, amber and green always keep their meaning.</div>
    <div id="look-schemes"></div>
    <h3>Background</h3><div class="muted">A soft design behind your pages. Pick one, or use your own picture. It stays on this device only, so please don't use photos of residents.</div>
    <div id="bg-box"></div><input type="file" id="bg-file" accept="image/*" hidden>
    <div><label for="bg-fade">Fade: more fade keeps the writing easy to read</label><input type="range" id="bg-fade" min="${FADE.min}" max="${FADE.max}" step="1" value="${parseInt(getComputedStyle(document.documentElement).getPropertyValue("--bg-fade"))}"></div>
    <div class="stack"><h3 id="card-see-h">Card see-through</h3><div class="muted">Lets your background show through the cards, softly blurred. Writing stays easy to read on every background. Soft is used when you pick a background, unless you choose.</div>
      <div class="seg" role="group" aria-labelledby="card-see-h">${CARD_LOOKS.map(([k, l]) => `<button type="button" data-card-look="${k}" aria-pressed="${cardLook() === k}">${l}</button>`).join("")}</div></div>
    ${LOOK_GROUPS.map(([k, label, hint, opts]) => `<div class="stack look-g" id="lookg-${k}"><h3 id="look-${k}">${label}</h3>${hint ? `<div class="muted">${hint}</div>` : ""}<div class="seg" role="group" aria-labelledby="look-${k}">${opts.map(([v, l]) => `<button type="button" data-look="${k}" data-v="${v}" aria-pressed="false">${l}</button>`).join("")}</div></div>`).join("")}
    <div class="stack look-g"><h3 id="look-tz">Text size</h3><div class="muted">Makes words and boxes smaller or larger on every page. Saved for you on this device. Your browser's zoom still works too.</div>
      <div class="seg" role="group" aria-labelledby="look-tz">${TEXT_SIZES.map(([v, l]) => `<button type="button" data-tz-pick="${v}" aria-pressed="${textSize(localStorage, u.username) === v}">${l}</button>`).join("")}</div></div>
    <div class="row"><button type="button" class="btn ghost" id="look-reset">Reset colours, icons and sizes</button></div></div>
  <div class="card dz" id="design"><h2>Design</h2><div class="muted">How Pathway looks and how resident profiles are laid out. Saved on this device straight away. Every choice keeps every box, button and check; only the layout changes.</div>
    <div class="stack dz-g"><h3 id="dz-theme">Theme</h3><div class="muted">A whole look: colours, page, corners and heading font, in light and dark. Pathway fits the screen: Your day on a phone, Allotment on a bigger screen. Picking a theme replaces the colour scheme below, and picking a colour scheme goes back to Pathway's own look.</div>
      <div class="dz-pick th-pick" id="th-pick" role="group" aria-labelledby="dz-theme"></div></div>
    ${[["profile", "Profile layout", "How a resident's page is laid out.", PROFILES, look().profile]]
      .map(([g, h, hint, opts, on]) => `<div class="stack dz-g"><h3 id="dz-${g}">${h}</h3><div class="muted">${hint}</div>
        <div class="dz-pick" role="group" aria-labelledby="dz-${g}">${opts.map(([v, l, d]) => `<button type="button" class="dz-opt" data-dz="${g}" data-v="${v}" aria-pressed="${on === v}">${dzPreview(g, v)}<b>${esc(l)}</b><span>${esc(d)}</span></button>`).join("")}</div></div>`).join("")}</div>
  <div class="card"><h2>Session screen</h2><div class="muted" id="look-h">The screen you use during a visit. Both save the same things, and you can swap at any time, even in the middle of a visit.</div>
    <div class="seg" role="group" aria-label="Session screen" aria-describedby="look-h">${[["talk", "Talk and Note (new)"], ["", "Step by step"]].map(([k, l]) => `<button type="button" data-look-set="${k}" aria-pressed="${isTalk() === !!k}">${l}</button>`).join("")}</div></div>
  <div class="card" id="voice-set"><h2>Voice</h2><div class="muted">How speech is turned into text when you tap a microphone, Dictate or the voice recap. Saved on this device. Typing always works.</div>
    <div class="seg" role="group" aria-label="Voice tool">${ENGINES.map(([k, l]) => `<button type="button" data-voice-eng="${k}" aria-pressed="${engineChoice() === k}">${l}</button>`).join("")}</div>
    <p class="muted" id="voice-what"></p>
    <div class="row"><button type="button" class="btn ghost" id="voice-get">Get the voice tool ready now</button></div><p class="muted" id="voice-state" role="status"></p></div>
  <div class="card"><h2>Help tips</h2><label class="check"><input type="checkbox" id="walk-nudge"${nudgesOn() ? " checked" : ""}><span>Help tips: a "Need a hand?" bubble if I stop on a session step for 2 minutes, and an idea line on session steps</span></label>
    <h3 id="muse-set-h">Ideas from the AI</h3><div class="muted">Short ideas as you work: an angle to try, a question to ask, something you could add. Only ideas: nothing is used until you tap Use. Saved for you on this device.</div>
    <div class="seg" role="group" aria-labelledby="muse-set-h">${MUSE_MODES.map(([k, l]) => `<button type="button" data-muse-set="${k}" aria-pressed="${museMode(localStorage.getItem(museKey(u.username)), matchMedia("(max-width:767px)").matches) === k}">${l}</button>`).join("")}</div></div></div></div></div>`;
  app.querySelectorAll("[data-look-set]").forEach((b) => (b.onclick = () => { setTalk(!!b.dataset.lookSet); app.querySelectorAll("[data-look-set]").forEach((x) => x.setAttribute("aria-pressed", x === b)); toast(`Session screen: ${b.textContent}`); }));
  app.querySelector("#walk-nudge").onchange = (e) => setNudges(e.target.checked);
  app.querySelectorAll("[data-muse-set]").forEach((b) => (b.onclick = () => { localStorage.setItem(museKey(u.username), b.dataset.museSet); app.querySelectorAll("[data-muse-set]").forEach((x) => x.setAttribute("aria-pressed", x === b)); toast(`Ideas: ${b.textContent}`); }));
  // Voice: on this device (the default) or the browser's own speech service (stt.js). Getting ready is about 42 MB, once.
  const drawVoice = async () => {
    const k = engineChoice(), h = voiceHas(), kept = h.device && await isKept();
    app.querySelectorAll("[data-voice-eng]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.voiceEng === k));
    app.querySelector("#voice-what").textContent = k === "browser"
      ? (h.browser ? isIos() ? "This phone's own voice typing. Apple may turn the sound into text online." : "Browser voice: in Chrome and Edge the sound goes to Google or Microsoft to be turned into text. Only use it if the voice tool on this device won't work." : "This browser has no voice of its own, so the voice tool on this device is used.")
      : isIos() && h.browser ? "Pathway's own voice tool is too heavy for an iPhone or iPad, so it is off here. Tap a microphone and Pathway asks before it uses the phone's own voice typing."
      : !h.device ? "This browser can't run the voice tool. Type instead, or use the microphone on your keyboard."
      : `Stays on this device: no sound is sent anywhere. ${kept ? "The voice tool is ready on this device, and works with no signal." : "The first time, it gets the voice tool: about 42 MB, once. After that it works with no signal."}`;
    app.querySelector("#voice-get").hidden = k === "browser" || !h.device || kept;
  };
  app.querySelectorAll("[data-voice-eng]").forEach((b) => (b.onclick = () => { setEngineChoice(b.dataset.voiceEng); refreshSR(); drawVoice(); toast(`Voice: ${b.textContent}`); }));
  app.querySelector("#voice-get").onclick = async (e) => {
    const st = app.querySelector("#voice-state"); e.target.disabled = true; st.textContent = "Getting the voice tool ready…";
    let tenth = -1; // a new line every 10%, so screen readers are not flooded
    try { await prepare(({ loaded, total }) => { const t = Math.floor((loaded / total) * 10); if (t !== tenth) { tenth = t; st.textContent = readyText(loaded, total); } }); st.textContent = "The voice tool is ready. It stays on this device."; }
    catch { st.textContent = "The voice tool couldn't get ready. Check the internet, then try again."; }
    e.target.disabled = false; drawVoice();
  };
  drawVoice();
  const face = staffPhotoUrl(u.name) ? `<img class="avatar xxl" src="${staffPhotoUrl(u.name)}" alt="${esc(u.name)}">` : `<span class="avatar xxl${tint(u.name)}">${esc(initials(u.name))}</span>`;
  photoPicker(app.querySelector("#me-photo"), face, { path: "/api/staff-photo", body: {}, consent: false, current: staffPhotoUrl(u.name), done: () => dispatchEvent(new HashChangeEvent("hashchange")) });
  app.querySelectorAll("[data-theme-pick]").forEach((b) => (b.onclick = () => {
    setTheme(b.dataset.themePick);
    app.querySelectorAll("[data-theme-pick]").forEach((x) => x.setAttribute("aria-pressed", x === b));
    drawSchemes(); drawThemes(); refreshLook(); // the little previews follow light or dark
  }));
  // Colour schemes: a card for each with a mini button, chip and icon in its colours, then the person's own colour.
  const preview = (key, custom) => {
    const v = schemeVars(key || "custom", document.documentElement.dataset.theme === "dark" ? "dark" : "light", key ? custom : "#1f8a70");
    return `--p-btn:${v["--btn"]};--p-soft:${v["--brand-soft"]};--p-text:${v["--brand-text"]};--p-ico:${v["--c-sky-ink"] ?? v["--brand-text"]}`;
  };
  const prev = `<span class="sc-prev" aria-hidden="true"><span class="sc-btn">Save</span><span class="sc-chip">Done</span>${icon("residents", 20)}</span>`;
  // Themes (Settings > Design): a little card in each theme's own page, card, writing and button colours, light or dark as now.
  const PATHWAY = { light: ["#eef2ea", "#fbfcf9", "#1d261d", "#17705a", "#d9e0d3", "16px", "999px"], dark: ["#171c17", "#212821", "#e3eadf", "#17705a", "#344034", "16px", "999px"] };
  const drawThemes = () => {
    const mode = document.documentElement.dataset.theme === "dark" ? "dark" : "light", on = look().theme;
    app.querySelector("#th-pick").innerHTML = THEMES.map((t) => {
      const v = themeVars(t.key, mode), [bg, card, ink, btn, line, r, rb] = t.key ? [v["--bg"], v["--card"], v["--ink"], v["--btn"], v["--line"], v["--radius"], v["--radius-btn"]] : PATHWAY[mode];
      return `<button type="button" class="dz-opt th-opt" data-th="${t.key}" aria-pressed="${on === t.key}"><span class="th-prev" aria-hidden="true" style="--t-bg:${bg};--t-card:${card};--t-ink:${ink};--t-btn:${btn};--t-line:${line};--t-r:${r};--t-rb:${rb};--t-head:${esc(t.key ? v["--font-head"] : "var(--font-head)")}"><span class="th-card"><b>Aa</b><i></i><i></i><span class="th-btn">Save</span></span></span><b>${esc(t.name)}</b></button>`;
    }).join("");
    app.querySelectorAll("[data-th]").forEach((b) => (b.onclick = () => {
      setLook({ theme: b.dataset.th, design: "", ...(b.dataset.th && { scheme: "" }) });
      refreshLook(); toast(`Theme: ${b.querySelector("b:last-child").textContent}`);
    }));
  };
  const drawSchemes = () => {
    const l = look();
    app.querySelector("#look-schemes").innerHTML = `<div class="sc-pick" role="group" aria-label="Colour scheme">
      ${SCHEMES.map((s) => `<button type="button" class="sc-opt" data-scheme="${s.key}" aria-pressed="${l.scheme === s.key}" style="${preview(s.key)}">${prev}${s.name}</button>`).join("")}
      <button type="button" class="sc-opt" data-scheme="custom" aria-pressed="${l.scheme === "custom"}" style="${preview("custom", l.custom)}">${prev}Your own</button></div>
      <div class="row"><label for="look-custom">Your own main colour</label><input type="color" id="look-custom" value="${esc(l.custom)}"></div>
      <p class="muted" id="look-note" role="status">${l.scheme === "custom" ? customNote(l.custom) : ""}</p>`;
    app.querySelectorAll("[data-scheme]").forEach((b) => (b.onclick = () => { setLook({ scheme: b.dataset.scheme, theme: "" }); refreshLook(); }));
    app.querySelector("#look-custom").oninput = (e) => { setLook({ scheme: "custom", custom: e.target.value, theme: "" }); refreshLook(); };
  };
  // Show what is chosen without redrawing, so focus and an open colour picker stay put.
  const refreshLook = () => {
    const l = look();
    app.querySelectorAll("[data-scheme]").forEach((b) => b.setAttribute("aria-pressed", !l.theme && l.scheme === b.dataset.scheme));
    app.querySelectorAll("[data-th]").forEach((b) => b.setAttribute("aria-pressed", l.theme === b.dataset.th));
    app.querySelector('[data-scheme="custom"]').style.cssText = preview("custom", l.custom);
    app.querySelector("#look-note").textContent = l.scheme === "custom" ? customNote(l.custom) : "";
    app.querySelectorAll("[data-look]").forEach((b) => b.setAttribute("aria-pressed", l[b.dataset.look] === b.dataset.v));
  };
  drawThemes(); drawSchemes(); refreshLook();
  app.querySelectorAll("[data-look]").forEach((b) => (b.onclick = () => { setLook({ [b.dataset.look]: b.dataset.v }); refreshLook(); }));
  app.querySelectorAll("[data-tz-pick]").forEach((b) => (b.onclick = () => { setTextSize(localStorage, u.username, b.dataset.tzPick); applyTextSize(b.dataset.tzPick); app.querySelectorAll("[data-tz-pick]").forEach((x) => x.setAttribute("aria-pressed", x === b)); toast(`Text size: ${b.textContent}`); }));
  // Design: the look and the profile layout, saved with the other Appearance choices on this device.
  app.querySelectorAll("[data-dz]").forEach((b) => (b.onclick = () => { const g = b.dataset.dz, v = b.dataset.v;
    setLook({ [g]: pick(PROFILES, v) });
    app.querySelectorAll(`[data-dz="${g}"]`).forEach((x) => x.setAttribute("aria-pressed", x === b)); toast(`${b.closest(".dz-g").querySelector("h3").textContent}: ${b.querySelector("b").textContent}`); }));
  app.querySelector("#look-reset").onclick = () => { const { design, profile } = look(); setLook(null); setLook({ design, profile }); /* the Design choices stay */ setTextSize(localStorage, u.username, ""); applyTextSize(""); app.querySelectorAll("[data-tz-pick]").forEach((x) => x.setAttribute("aria-pressed", x.dataset.tzPick === "")); drawSchemes(); drawThemes(); refreshLook(); toast("Colours, icons and sizes are back to normal"); };
  // Backgrounds: the built-in designs, then the person's own pictures (up to 6), each one a choice that can be removed.
  const MAX_PICS = 6, setPics = (list) => localStorage.setItem("bgPhotos", JSON.stringify(list));
  const showCardLook = () => app.querySelectorAll("[data-card-look]").forEach((b) => b.setAttribute("aria-pressed", cardLook() === b.dataset.cardLook));
  app.querySelectorAll("[data-card-look]").forEach((b) => (b.onclick = () => { localStorage.setItem("cardLook", b.dataset.cardLook); applyBackground(); showCardLook(); }));
  const pickBg = (k) => { k ? localStorage.setItem("bg", k) : localStorage.removeItem("bg"); applyBackground(); drawBg(); showCardLook(); };
  const drawBg = () => {
    const on = document.documentElement.dataset.bgKey || "", pics = bgPhotos();
    const opt = (k, label, swatch, extra = "") => `<div class="bg-item"><button type="button" class="bg-opt" data-bg-pick="${k}" aria-pressed="${on === k}">${swatch}${label}</button>${extra}</div>`;
    app.querySelector("#bg-box").innerHTML = `<div class="bg-pick" role="group" aria-label="Background">
      ${BACKGROUNDS.map(([k, l]) => opt(k, l, `<span class="bg-swatch" data-bg="${k}" aria-hidden="true"></span>`)).join("")}
      ${pics.map((src, i) => opt(`photo:${i}`, `Picture ${i + 1}`, `<span class="bg-swatch" aria-hidden="true" style="background:url('${src}') center/cover"></span>`, `<button type="button" class="link-btn bg-del" data-bg-del="${i}" aria-label="Remove picture ${i + 1}">Remove</button>`)).join("")}</div>
      <div class="row">${pics.length < MAX_PICS ? `<button type="button" class="btn ghost" id="bg-choose">${icon("upload", 20)} Add your own picture</button>` : `<span class="muted">You have ${MAX_PICS} pictures. Remove one to add another.</span>`}</div>`;
    app.querySelectorAll("[data-bg-pick]").forEach((b) => (b.onclick = () => pickBg(b.dataset.bgPick)));
    app.querySelectorAll("[data-bg-del]").forEach((b) => (b.onclick = () => {
      const i = +b.dataset.bgDel, cur = localStorage.getItem("bg") || "", n = cur.startsWith("photo:") ? +cur.slice(6) : -1;
      setPics(bgPhotos().filter((_, j) => j !== i));
      pickBg(n === i ? "" : n > i ? `photo:${n - 1}` : cur); // keep the chosen picture chosen when one before it goes
      toast("Picture removed");
    }));
    app.querySelector("#bg-choose")?.addEventListener("click", () => app.querySelector("#bg-file").click());
  };
  drawBg();
  app.querySelector("#bg-fade").oninput = (e) => { localStorage.setItem("bgFade", e.target.value); applyBackground(); };
  app.querySelector("#bg-file").onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = "";
    if (!f) return;
    try { // shrink to at most 1600px so several fit in the browser's storage
      const img = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement("canvas");
      [c.width, c.height] = [Math.round(img.width * k), Math.round(img.height * k)];
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      const pics = [...bgPhotos(), c.toDataURL("image/jpeg", 0.8)];
      setPics(pics); pickBg(`photo:${pics.length - 1}`); toast("Picture added and chosen");
    } catch (err) { toast(err?.name === "QuotaExceededError" ? "There's no room for another picture. Remove one first." : "That picture could not be used. Try a JPG or PNG photo."); }
  };
  app.querySelector("#sign-out").onclick = signOutHere;
  app.querySelector("#pw-change").onclick = () => passwordPage(app);
  // Two-step sign-in (login.js twoStepSetup): turn it on, move it to a new phone, or turn it off when the organisation's rule allows.
  const ts = u.twoStep ?? { on: false };
  app.querySelector("#ts-card").innerHTML = `<h2>Two-step sign-in</h2><div class="muted">After your password, Pathway asks for a code from an app on your phone. Your account stays safe even if someone learns your password.</div>
    <div>${ts.on ? `<span class="pill GREEN">On</span> ${plural(ts.backupsLeft, "backup code")} left.` : `<span class="pill soft">Off</span>`}${ts.needed ? " Your organisation needs it for your role." : ""}</div>
    <div class="row wrap">${ts.on ? `<button type="button" class="btn ghost" id="ts-new">Set up on a new phone</button>${ts.needed ? "" : `<button type="button" class="btn ghost" id="ts-off">Turn off</button>`}` : `<button type="button" class="btn" id="ts-on">Turn on two-step sign-in</button>`}</div>`;
  app.querySelector("#ts-on")?.addEventListener("click", () => twoStepSetup(app, { done: () => location.reload() }).catch(fail));
  app.querySelector("#ts-new")?.addEventListener("click", () => {
    const dlg = dialog(`<h2>Set up on a new phone</h2><p>First, show it's you.</p><label>Code from your old phone, or a backup code<input name="code" required autocomplete="one-time-code" autocapitalize="none"></label>`, "Next");
    dlg.ok = (f) => twoStepSetup(app, { code: f.get("code"), done: () => location.reload() });
  });
  app.querySelector("#ts-off")?.addEventListener("click", () => {
    const dlg = dialog(`<h2>Turn off two-step sign-in?</h2><p>Then only your password keeps your account safe.</p><label>Code from your app, or a backup code<input name="code" required inputmode="numeric" autocomplete="one-time-code" autocapitalize="none"></label>`, "Turn off");
    dlg.ok = async (f) => { await api("/api/twostep/off", { code: f.get("code") }); location.reload(); };
  });
  sessionHelpCards(app.querySelector("#guidance-set"), app.querySelector("#acts-set"), { api, toast, user });
  servicesCard(app.querySelector("#services-set"), { api, toast, user }).catch(() => {});
  supportLinksCard(app.querySelector("#support-links-set"), { api, toast, user }).catch(() => {});
  formCodesCard(app.querySelector("#form-codes"), { api, toast, user });
  const words = () => formWordsCard(app.querySelector("#form-words"), { api, toast, user }).catch(fail);
  words();
  formPackCard(app.querySelector("#form-pack"), { api, toast, user, after: words }).catch(fail);
  roommatchSettings(app.querySelector("#rm-settings"), { api, toast, user });
  if (u.role !== "admin") return;
  // Admin only: how often every tenant should be contacted. Gaps longer than this are flagged; twice as long is urgent.
  const set = await api("/api/settings");
  app.querySelector("#rm-settings").insertAdjacentHTML("afterend", `<form class="card" id="contact-set"><h2>Expected contact</h2><div class="muted">How often each tenant should be seen or spoken to. A longer gap is flagged; twice as long is urgent.</div>
    <label for="c-days">Every (days)</label><div class="row"><input id="c-days" type="number" min="1" max="60" step="1" required value="${set.contactDays}" style="max-width:8em"><button class="btn">Save</button></div></form>
  <form class="card" id="target-set"><h2>Caseload target</h2><div class="muted">How many tenants one key worker should have. Anyone over it shows in red on the Staff pages.</div>
    <label for="c-target">Tenants per key worker</label><div class="row"><input id="c-target" type="number" min="1" max="200" step="1" required value="${set.caseloadTarget}" style="max-width:8em"><button class="btn">Save</button></div></form>
  <form class="card" id="sign-set"><h2>Session and write-up time</h2><div class="muted">From Start the visit to the signed note. Workers see the time left; after it they get one reminder, and managers see who is often over. It never stops anyone signing. A change applies to sessions started after it.</div>
    <label for="c-sign">Minutes</label><div class="row"><input id="c-sign" type="number" min="30" max="480" step="5" required value="${set.signWithinMins}" style="max-width:8em"><button class="btn">Save</button></div></form>
  <form class="card" id="check-set"><h2>How notes are checked before signing</h2><div class="muted">For the whole organisation. Safeguarding, the required checks and the score out of 20 stay in both.</div>
    <div class="choices" role="radiogroup" aria-label="How notes are checked">${choice("cmode", "words", "Word counts: each box needs its minimum words", set.checkMode !== "facts")}${choice("cmode", "facts", "Fact checks: no word minimums; signing waits for a missing fact (who, what, when, outcome), a contradiction, or a claim nothing supports", set.checkMode === "facts")}</div>
    <div class="row"><button class="btn">Save</button></div></form>
  <form class="card" id="twostep-set"><h2>Two-step sign-in</h2><div class="muted">Who must type a code from a phone app as well as their password. Anyone who needs it and hasn't set it up is taken to set it up straight after their password. For a lost phone, reset it on the person's Staff page.</div>
    <div class="choices" role="radiogroup" aria-label="Two-step sign-in">${set.twoStepChoices.map(([k, l]) => choice("tstep", k, l, set.twoStep === k)).join("")}</div>
    <div class="row"><button class="btn">Save</button></div></form>
  <form class="card" id="live-set"><h2>Live transcript in sessions</h2><div class="muted">Off unless you turn it on. When on, a worker can turn the conversation into text during a session, only after the tenant and the worker each tick that they agree. Pathway's own voice tool does the listening on the worker's phone or laptop, so the sound stays on that device. A worker who picks Browser voice in their Settings uses the browser's speech service instead, and audio may then go online. Only what the worker keeps goes in the note.</div>
    <div class="alert">Data protection: do not use this for real tenants until the DPIA for live transcription is signed off. Practice and demo records only.</div>
    <label class="tick"><input type="checkbox" id="c-live"${set.liveTranscript ? " checked" : ""}> Allow live transcripts</label><div class="row"><button class="btn">Save</button></div></form>
  <div class="card" id="care-set"><h2>Care setting</h2><div class="muted">Pathway is built and checked for supported housing. The others stay locked until their own rules are built and approved locally.</div>
    <ul class="care-list">${CARE_SETTINGS.map((c) => `<li><b>${esc(c.name)}</b> <span class="pill ${c.open ? "GREEN" : "soft"}">${c.open ? "In use" : "Locked"}</span>${c.needs ? `<details><summary>What it needs first</summary><ul>${c.needs.map((n) => `<li>${esc(n)}</li>`).join("")}</ul></details>` : ""}</li>`).join("")}</ul></div>
  <form class="card" id="home-set"><h2>What tenants pay for their home</h2><div class="muted">Used in budget sheets, money games, My Week and the AI. Anything ticked is never shown as a separate bill.</div>
    <label for="c-home">What you call it</label><input id="c-home" maxlength="40" value="${esc(set.housing.label)}">
    <div class="label">It covers</div>${COVERS.map((k) => `<label class="tick"><input type="checkbox" name="c-cover" value="${k}"${set.housing.includes.includes(k) ? " checked" : ""}> ${k[0].toUpperCase()}${k.slice(1)}</label>`).join("")}<div class="row"><button class="btn">Save</button></div></form>
  <form class="card" id="tenant-set"><h2>Tenant sign-in</h2><div class="muted">Lets tenants sign in to My Week, to plan their week and share cards with their worker. A manager or admin makes each sign-in on the resident's page. Turning it off signs every tenant out. What they saved is kept.</div>
    <div class="alert">Data protection: do not turn this on for real tenants until the DPIA is signed off. Demo records only.</div>
    <label class="tick"><input type="checkbox" id="c-tenant"${set.tenantSignIn ? " checked" : ""}> Allow tenant sign-in</label><div class="row"><button class="btn">Save</button></div></form>
  <form class="card" id="ooh-set"><h2>Lone working: out-of-hours steps</h2><div class="muted">What a manager does when a lone working alert is escalated. Shown to them on the alert. Write your organisation's real steps and numbers. Pathway never makes them up and never rings 999 itself.</div>
    <label for="c-ooh">Steps</label><textarea id="c-ooh" rows="5" maxlength="1500">${esc(set.outOfHours ?? "")}</textarea><div class="row"><button class="btn">Save</button></div></form>
  <form class="card" id="oncall-set"><h2>On-call number</h2><div class="muted">Shown on every Session guide, next to 999, so workers know who to ring when they are worried.</div>
    <label for="c-oncall">On-call phone number</label><div class="row"><input id="c-oncall" inputmode="tel" maxlength="20" value="${esc(set.onCall ?? "")}" style="max-width:14em"><button class="btn">Save</button></div></form>
  <form class="card" id="office-set"><h2>Office number</h2><div class="muted">Printed under "Need help?" on the sheets residents keep. If it is empty, the sheet has a line to write it on.</div>
    <label for="c-office">Office phone number</label><div class="row"><input id="c-office" inputmode="tel" maxlength="20" value="${esc(set.officePhone ?? "")}" style="max-width:14em"><button class="btn">Save</button></div></form>
  <div class="card" id="ai-costs"><h2>AI costs</h2><div class="muted">Loading…</div></div>`);
  // What the AI cost, worked out from each call's token counts (ai.js costPence). Approximate: the AI account's bill is the true figure.
  api("/api/ai-costs").then((c) => {
    const gbp = (p) => (p == null ? "–" : `£${(p / 100).toFixed(2)}`);
    app.querySelector("#ai-costs").innerHTML = `<h2>AI costs</h2><div class="muted">About what the AI cost, from each call's size. The AI account's bill is the true figure.</div>
      <p>Today: <b>${gbp(c.today)}</b> · Last 7 days: <b>${gbp(c.week)}</b> (${c.calls} AI calls) · Per session note: <b>${gbp(c.perNote)}</b>${c.notes ? ` (all AI spend ÷ ${c.notes} notes written)` : ""}</p>
      ${c.models.length ? `<table><tr><th>Model (last 7 days)</th><th>Calls</th><th>Cost</th></tr>${c.models.map((m) => `<tr><td>${esc(m.model)}</td><td>${m.calls}</td><td>${gbp(m.pence)}</td></tr>`).join("")}</table>` : `<p class="muted">No AI calls in the last 7 days.${c.demoAi ? " The demo AI is free and is not counted." : ""}</p>`}`;
  }).catch(() => { app.querySelector("#ai-costs").remove(); });
  app.querySelector("#sign-set").onsubmit = async (e) => {
    e.preventDefault();
    try { await api("/api/settings", { signWithinMins: Number(app.querySelector("#c-sign").value) }); await load(); toast("Saved"); } catch (err) { fail(err); }
  };
  app.querySelector("#check-set").onsubmit = async (e) => {
    e.preventDefault();
    try { await api("/api/settings", { checkMode: app.querySelector('[name="cmode"]:checked')?.value }); await load(); toast("Saved"); } catch (err) { fail(err); }
  };
  app.querySelector("#twostep-set").onsubmit = async (e) => {
    e.preventDefault();
    try { await api("/api/settings", { twoStep: app.querySelector('[name="tstep"]:checked')?.value }); toast("Saved"); } catch (err) { fail(err); }
  };
  app.querySelector("#live-set").onsubmit = async (e) => {
    e.preventDefault();
    try { await api("/api/settings", { liveTranscript: app.querySelector("#c-live").checked }); toast("Saved"); } catch (err) { fail(err); }
  };
  app.querySelector("#home-set").onsubmit = async (e) => {
    e.preventDefault();
    const housing = { label: app.querySelector("#c-home").value, includes: [...app.querySelectorAll('[name="c-cover"]:checked')].map((x) => x.value) };
    try { await api("/api/settings", { housing }); setHousing(housing); toast("Saved"); } catch (err) { fail(err); }
  };
  app.querySelector("#tenant-set").onsubmit = async (e) => {
    e.preventDefault();
    try { await api("/api/settings", { tenantSignIn: app.querySelector("#c-tenant").checked }); toast("Saved"); } catch (err) { fail(err); }
  };
  app.querySelector("#ooh-set").onsubmit = async (e) => {
    e.preventDefault();
    try { await api("/api/settings", { outOfHours: app.querySelector("#c-ooh").value }); toast("Saved"); } catch (err) { fail(err); }
  };
  app.querySelector("#oncall-set").onsubmit = async (e) => {
    e.preventDefault();
    try { await api("/api/settings", { onCall: app.querySelector("#c-oncall").value }); toast("Saved"); } catch (err) { fail(err); }
  };
  app.querySelector("#office-set").onsubmit = async (e) => {
    e.preventDefault();
    try { await api("/api/settings", { officePhone: app.querySelector("#c-office").value }); toast("Saved"); } catch (err) { fail(err); }
  };
  app.querySelector("#contact-set").onsubmit = async (e) => {
    e.preventDefault();
    try { await api("/api/settings", { contactDays: Number(app.querySelector("#c-days").value) }); await load(); toast("Saved"); } catch (err) { fail(err); }
  };
  app.querySelector("#target-set").onsubmit = async (e) => {
    e.preventDefault();
    try { await api("/api/settings", { caseloadTarget: Number(app.querySelector("#c-target").value) }); toast("Saved"); } catch (err) { fail(err); }
  };
}

// ---------- Files: Drive-style browser across all residents (see files.js) ----------
async function filesPage() {
  app.innerHTML = `<div class="rc-page rc-files">${rcHead(`Files · ${plural(residents.filter((r) => !r.archived).length, "resident")}`, "Files", { lede: "Every resident's proofs, letters and signed forms, in one place." })}<div id="sd"></div><div id="fb"></div></div>`;
  const fb = () => fileBrowser(app.querySelector("#fb"), { residents, load });
  sortDrop(app.querySelector("#sd"), residents.filter((r) => !r.archived), async () => { await load(); fb(); });
  fb();
}

// ---------- Audits: every resident's file audit ----------
async function auditsPage() {
  // The filters live in the address (replaced as you type, so Back from an audit comes back to the same search).
  const p = Object.fromEntries(new URLSearchParams(location.hash.split("?")[1] ?? ""));
  const n = (k) => residents.filter((r) => (r.audit?.rag ?? "none") === k).length;
  const uniq = (k) => [...new Set(residents.map((r) => r[k]).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const sel = (k, label, opts) => `<label class="cl-f"><span>${label}</span><select data-au="${k}">${opts.map(([v, l]) => `<option value="${esc(v)}"${(p[k] ?? "") === v ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`;
  app.innerHTML = `<div class="au-list"><div class="au-head"><div><p class="au-k">Audits · every resident's file · ${residents.length} residents</p><h1>Audits</h1></div><div class="row"><a class="btn" href="#/dayaudit">Today's audit</a><a class="btn ghost" href="#/workers">Workers</a><a class="btn ghost" href="#/supportlog">Analyse support log</a></div></div>
  <div class="au-counts"><div><b>${n("none")}</b><span class="pill soft">Not audited</span></div>${["RED", "AMBER", "GREEN"].map((k) => `<div><b>${n(k)}</b>${rag(k)}</div>`).join("")}</div>
  <div class="au-tools"><form class="pp-tools" role="search" id="au-form"><div class="cl-search">${icon("search", 18)}<label class="sr" for="au-q">Search residents</label><input id="au-q" type="search" value="${esc(p.q ?? "")}" placeholder="${matchMedia("(max-width: 767px)").matches ? "Name, room, property or worker" : "Search by name, room, property or key worker"}" autocomplete="off" enterkeyhint="search"></div></form>
    <details class="au-fold"${matchMedia("(min-width: 768px)").matches || ["property", "rag", "worker", "due", "sort", "group"].some((k) => p[k]) ? " open" : ""}><summary class="btn ghost sm">Filters and sort</summary><div class="sf-filters au-filters">${sel("property", "Property", [["", "All properties"], ...uniq("property").map((x) => [x, x])])}
    ${sel("rag", "Result", [["", "Any result"], ["RED", "RED"], ["AMBER", "AMBER"], ["GREEN", "GREEN"], ["none", "Not audited"]])}
    ${sel("worker", "Key worker", [["", "All key workers"], ...uniq("worker").map((x) => [x, x])])}
    ${sel("due", "Audit due", [["", "Any"], ["1", `Not audited in ${AUDIT_DAYS} days`]])}
    ${sel("sort", "Sort", Object.entries(AUDIT_SORTS).map(([v, l]) => [v === "worst" ? "" : v, l]))}
    ${sel("group", "Show", [["", "By property"], ["none", "One list"]])}</div></details></div>
  <p class="pp-match au-match" id="au-n" aria-live="polite"></p><div id="au-res"></div></div>`;
  const row = (r, flat) => `<tr><td><a href="#/residents/${r.id}/audit">${esc(r.name)}</a><div class="muted">${esc([r.room?.split(",")[0], flat && r.property].filter(Boolean).join(" · "))}</div></td><td data-l="Key worker">${esc(workerLabel(r))}</td><td>${r.audit ? `${rag(r.audit.rag, ` ${r.audit.total}/20`)}${auditReason(r.audit) ? `<div class="muted">${esc(auditReason(r.audit))}</div>` : ""}` : `<span class="pill soft">Not audited</span>`}${r.audit && auditDue(r, isoToday()) ? `<div class="muted"><b class="warn-text">Audit due: none in ${AUDIT_DAYS} days</b></div>` : ""}</td><td data-l="Audited">${r.audit ? esc(nice(r.audit.today)) : "–"}</td><td><a href="#/audit/${r.id}">${r.audit ? "Open" : "Run audit"}</a>${r.audit?.version === 2 ? ` · <button type="button" class="linkish" data-tochat="${esc(r.id)}">Send to chat</button>` : ""}</td></tr>`;
  const table = (list, flat) => `<div class="scroll"><table class="tbl au-tbl"><tr><th>Resident</th><th>Worker</th><th>Result</th><th>Date</th><th><span class="sr">Open</span></th></tr>${list.map((r) => row(r, flat)).join("")}</table></div>`;
  const tally = (list) => ["RED", "AMBER", "GREEN", "none"].map((k) => [k, list.filter((r) => (r.audit?.rag ?? "none") === k).length]).filter(([, c]) => c).map(([k, c]) => `${c} ${k === "none" ? "not audited" : k}`).join(" · ");
  const draw = () => {
    const list = auditList(residents, p, isoToday()), narrowed = ["q", "property", "rag", "worker", "due"].some((k) => p[k]);
    app.querySelector("#au-n").innerHTML = list.length ? `<b>${list.length === 1 ? "1 resident" : `${list.length} residents`}</b>${narrowed ? ` match, out of ${residents.length}` : ""} · ${AUDIT_SORTS[p.sort] ?? AUDIT_SORTS.worst}` : "";
    app.querySelector("#au-res").innerHTML = !residents.length ? emptyState("audits", "No files to audit yet.", "Each resident's file shows here once they are added.", canAdd() ? `<a class="btn" href="#/add">Add a resident</a>` : `<a class="btn" href="#/residents">See all residents</a>`)
      : !list.length ? `<div class="card pp-empty"><span class="pp-empty-art" aria-hidden="true">${icon("search", 32)}</span><h2>${p.q ? `No residents match “${esc(p.q)}”` : "No residents match"}</h2><p class="muted">${p.q ? "Check the spelling, or clear the search." : "Try clearing a filter."}</p><button type="button" class="btn" data-clear>Clear search and filters</button></div>`
      : p.group === "none" ? `<div class="card">${table(list, true)}</div>`
      : byProperty(list).map(([name, rs]) => `<details class="card fold au-g" open><summary><span class="au-gt"><b>${esc(name || "No property")}</b> <span class="count">${rs.length}</span></span><span class="muted">${tally(rs)}</span></summary>${table(rs, false)}</details>`).join("");
  };
  const set = (k, v) => {
    if (v) p[k] = v; else delete p[k];
    const qs = new URLSearchParams(p).toString();
    history.replaceState(history.state, "", `#/audits${qs ? `?${qs}` : ""}`);
    draw();
  };
  draw();
  app.querySelector("#au-form").onsubmit = (e) => e.preventDefault();
  app.querySelector("#au-q").oninput = (e) => set("q", e.target.value.trim());
  app.querySelectorAll("[data-au]").forEach((el) => (el.onchange = () => set(el.dataset.au, el.value)));
  app.querySelector("#au-res").onclick = (e) => {
    if (e.target.closest("[data-clear]")) { for (const k of ["q", "property", "rag", "worker", "due"]) delete p[k]; app.querySelector("#au-q").value = ""; app.querySelectorAll("[data-au]").forEach((el) => (el.value = p[el.dataset.au] ?? "")); set("q", ""); app.querySelector("#au-q").focus(); }
    const b = e.target.closest("[data-tochat]");
    if (b) { const r = find(b.dataset.tochat); sendToChat({ kind: "audit", id: r.id }, { toast, keyWorker: r.worker }).catch(fail); }
  };
}

// ---------- Record contact: pick the RMS support type first, then only that type's form ----------
async function record(id) {
  const r = find(id);
  if (!r) return (location.hash = "#/");
  const href = (t) => (t.form === "session" ? (r.prep ? `#/session/${id}/write` : `#/prep/${id}`) : t.form === "welfare" ? `#/welfare/${id}` : `#/log/${id}/${encodeURIComponent(t.name)}`);
  const group = (kind, hint) => `<section class="card rc-types"><div class="rc-sec"><h2>${KINDS[kind]}</h2><p class="muted">${hint}</p></div><div class="type-grid rc-rows">${SUPPORT_TYPES.filter((t) => t.kind === kind)
    .map((t) => `<a class="type-btn rc-row" href="${href(t)}" data-type="${esc(t.name)}"><span class="rc-row-t"><b>${esc(t.name)}</b><span>${esc(t.what)}</span></span>${icon("chevron", 20)}</a>`).join("")}</div></section>`;
  app.innerHTML = `<div class="rc-page rc-record">${back(r)}${rcHead(`${esc(r.name)} · record contact`, `Record contact with ${esc(first(r))}`, { lede: "Pick what it was. The names match RMS, so Copy for RMS pastes straight in." })}
    <div class="rc-two"><div class="rc-main stack">
    ${group("support", "Counts as support for the audit and BCC. Needs the risk, what came out of it, and proof.")}
    ${group("logged", "A short form. This is not support, so it does not fill a gap in support.")}
    ${group("housing", "Kept apart from support and shown to managers.")}</div>
    <aside class="rc-side"><div class="card"><h2>The visit did not happen?</h2><p>No answer at the door? <a href="#/attempt/${id}">Record a missed visit</a>, step by step.</p></div></aside></div></div>`;
  app.querySelectorAll("[data-type]").forEach((a) => (a.onclick = () => sessionStorage.setItem(`rmsType:${id}`, a.dataset.type))); // the session write-up starts on this type
}

// Written up more than 48 hours after the day: the page asks why, and the server marks it LATE ENTRY.
const isLate = (date) => !!date && daysBetween(date, isoToday()) > 2;
const lateBox = (k) => `<div id="${k}-latebox" hidden><label for="${k}-late">Why is this being written late?</label><input id="${k}-late" maxlength="200" placeholder="e.g. No signal at the time, then two days off"></div>`;
const wireLate = (k) => { const go = () => { const b = document.getElementById(`${k}-latebox`); if (b) b.hidden = !isLate(document.getElementById(`${k}-date`).value); }; app.addEventListener("input", go, { signal: app.pageOff?.signal }); go(); };
const lateLeft = (k) => isLate(document.getElementById(`${k}-date`).value) && !document.getElementById(`${k}-late`).value.trim() ? "Say why this is being written late." : "";

// Short form for one support type: only what that type needs (rmstypes.js). No AI.
async function logEntry(id, typeName = "") {
  const r = find(id), t = typeInfo(decodeURIComponent(typeName));
  if (!r) return (location.hash = "#/");
  if (!t || t.form) return (location.hash = `#/record/${id}`);
  const need = (k) => (t.needs ?? []).includes(k), lic = r.tenancy?.licenceSigned;
  const text = (k, label, hint = "", rows = 3) => `<label for="le-${k}">${label}</label>${hint ? `<div class="muted">${hint}</div>` : ""}<textarea id="le-${k}" rows="${rows}"></textarea>`;
  app.innerHTML = `<div class="rc-page rc-form">${back(r)}${rcHead(`${esc(r.name)} · ${esc(KINDS[t.kind])}`, esc(t.name), { lede: `${esc(t.what)} <span class="pill ${t.kind === "housing" ? "AMBER" : "soft"}">${esc(KINDS[t.kind])}</span>` })}
  <form id="le" class="stack" novalidate>
    <div class="card"><h2>When and how</h2>${dateField({ id: "le-date", label: "Date", value: isoToday(), chips: dayChips(), rule: notFuture, marks: calMarks(r) })}${lateBox("le")}
      <div role="group" aria-labelledby="le-mode-l"><div class="label" id="le-mode-l">How you were in touch</div><div class="choices">${ENTRY_MODES.map((m) => choice("le-mode", m, m, m === (t.name === "Correspondence" ? "By Post" : "In Person"))).join("")}</div></div>
      <label for="le-len">Length</label><select id="le-len"><option value="">Not set</option>${DURATIONS.map((m) => `<option value="${m}">${m} minutes</option>`).join("")}</select></div>
    <div class="card">
      ${need("condition") ? `<label for="le-condition">Condition of the room</label>${tapChips("le-condition", ["Clean and tidy", "Needs a clean", "Damage seen", "Not safe"])}<input id="le-condition">
        <label for="le-repairs">Repairs needed</label>${tapChips("le-repairs", ["None", "Reported to maintenance"])}<input id="le-repairs" placeholder="e.g. Window latch broken, reported">
        ${text("text", "Anything else (optional)")}` : text("text", "What happened", need("toldWho") ? "The facts: what, where, when, who was involved." : "")}
      ${need("reason") ? text("reason", "Reason", `Why the ${t.name.toLowerCase()} was given.`) : ""}
      ${t.licence ? `<div class="muted">Licence: ${lic ? `signed ${esc(nice(lic))}` : "<b>no signed licence on file</b>"}. <a href="#/residents/${id}/files">Open the files</a>.</div>` : ""}
      ${need("letter") ? `<label for="le-letter">The letter (PDF or photo)</label><input type="file" id="le-letter" accept="application/pdf,image/*">` : ""}
      ${need("toldWho") ? `<label for="le-who">Who you told</label><input id="le-who" placeholder="e.g. Sam Patel (manager), police">${dateField({ id: "le-when", label: "When you told them", value: isoToday(), chips: dayChips(), rule: notFuture })}
        <label for="le-ref">Reference number</label><input id="le-ref" placeholder="Police, council or safeguarding reference">` : ""}
      ${need("risk") ? `<div role="group" aria-labelledby="le-risk-l"><div class="label" id="le-risk-l">Risk this is about (${esc(codeOr("risk", r))})</div><div class="choices">${r.risks.map((k) => tick("le-risk", k.name, /safeguard/i.test(k.name))).join("")}</div></div>` : ""}
      ${need("outcome") ? text("outcome", "What came out of it", "Something you can check: a referral made, a strategy meeting booked.") : ""}
      ${t.kind === "support" ? `<label for="le-proof">Proof (what and where)</label><input id="le-proof" placeholder="e.g. referral email in Proofs">` : ""}
      ${dateField({ id: "le-fu", label: `Follow-up date${t.alert ? " (within 7 days)" : " (optional)"}`, chips: stepChips(r, isoToday()), other: "Pick a date…", rule: notPast, marks: calMarks(r) })}</div>
    ${t.alert ? `<div class="alert">Saving this tells your manager straight away. In an emergency call 999.</div>` : ""}
    <div class="cta"><button class="btn">Save ${esc(t.name.toLowerCase())}</button></div></form></div>`;
  wirePickers(app);
  const $ = (q) => app.querySelector(q), v = (q) => $(q)?.value.trim() ?? "";
  wireLate("le");
  const carry = takeCarry(id); // from "Tell me about the visit"
  if (carry) { if ($("#le-text")) $("#le-text").value = carry.text; if (carry.kind === "phone") app.querySelector('[name=le-mode][value="By Phone"]')?.click(); }
  app.querySelectorAll("[data-chip]").forEach((b) => (b.onclick = () => { const el = $(`#${b.dataset.for}`); el.value = el.value.trim() ? `${el.value.trim()}; ${b.dataset.chip}` : b.dataset.chip; el.focus(); }));
  if (!t.alert && $("#le-text")) $("#le-text").insertAdjacentHTML("afterend", `<div id="le-sg" aria-live="polite"></div>`); // an alert type already tells the manager
  const leWorry = $("#le-sg") && worryBox(r, "#le-text", "#le-sg");
  $("#le").onsubmit = async (e) => {
    e.preventDefault();
    if (leWorry?.hold()) return;
    if (lateLeft("le")) return alertInline(lateLeft("le"));
    const f = $("#le-letter")?.files[0];
    try {
      const out = await api("/api/entry", { id, type: t.name, lateReason: v("#le-late"), date: v("#le-date"), mode: app.querySelector("[name=le-mode]:checked")?.value, mins: v("#le-len"), followUp: v("#le-fu"), text: v("#le-text"),
        condition: v("#le-condition"), repairs: v("#le-repairs"), reason: v("#le-reason"), toldWho: v("#le-who"), toldWhen: v("#le-when"), reference: v("#le-ref"), outcome: v("#le-outcome"), proof: v("#le-proof"),
        risks: [...app.querySelectorAll("[name=le-risk]:checked")].map((x) => x.value), letter: f ? { name: f.name, type: f.type, data: await readFile(f) } : null });
      await load();
      toast(out.managerTold ? `Saved. ${out.managerTold.name} has been told.` : "Saved");
      location.hash = `#/visit/${id}/${out.noteId}`;
    } catch (err) { alertInline(err.message); }
  };
}

// ---------- Welfare check: one screen, mostly taps. Two answers are needed (how they presented, the safeguarding check); the rest are optional.
// The assistant writes a short paragraph from only what was tapped or typed; you check it and sign.
const HOW = ["Doing well", "OK", "Struggling", "Not well"];
async function welfare(id) {
  const r = find(id);
  if (!r) return (location.hash = "#/");
  const agreed = openItems(r).filter((x) => x.due >= isoToday()).sort((a, b) => a.due.localeCompare(b.due))[0];
  const tapRow = ([k, label, opts, many]) => `<div class="wf-row" role="group" aria-labelledby="wft-${k}"><div class="wf-lab" id="wft-${k}">${esc(label)}</div><div class="choices taps">${opts.map((x) => (many ? tick(`t-${k}`, x) : choice(`t-${k}`, x, x))).join("")}</div></div>`;
  app.innerHTML = `<div class="rc-page rc-form">${back(r)}${rcHead(`${esc(r.name)} · logged, not support`, "Welfare Check", { lede: `A quick check ${esc(first(r))} is safe and well. Logged, but not support. Tap what you saw or were told; skip what you didn't. The AI writes it up from only your answers; you check it and sign.` })}
  <form id="wf" class="stack" novalidate>
    <details class="card fold wf-call" id="wf-call" open><summary><b>On a phone check (about 15 minutes), ask:</b></summary><ol>${CALL_QUESTIONS(first(r), agreed ? nice(agreed.due) : "").map((q) => `<li>${esc(q)}</li>`).join("")}</ol></details>
    <div class="card" role="group" aria-labelledby="wf-m"><div class="label" id="wf-m">How you checked on them</div><div class="choices">${["By Phone", "In Person", "Text Message", "Video"].map((x, i) => choice("mode", x, x, !i)).join("")}</div>
      <label for="w-len">Length</label><select id="w-len"><option value="">Not set</option>${DURATIONS.slice(0, 6).map((m) => `<option value="${m}">${m} minutes</option>`).join("")}</select></div>
    <div class="card" role="group" aria-labelledby="wf1"><div class="label" id="wf1">1. How did ${esc(first(r))} present? <span class="muted">(needed)</span></div><div class="choices">${HOW.map((x) => choice("how", x, x)).join("")}</div></div>
    <div class="card" role="group" aria-labelledby="wf-sg"><div class="label" id="wf-sg">2. Safeguarding check: any concerns today? <span class="muted">(needed)</span></div><div class="choices">${choice("sg", "none", "No concerns today")}${choice("sg", "concern", "Yes, I have a concern")}</div>
      <div id="wf-sgmore" hidden><label for="w-sg">What is the concern? (one line)</label><input id="w-sg" maxlength="300"><div class="alert">Saving tells your manager straight away. Follow the safeguarding procedure now. In an emergency call 999.</div></div></div>
    <div class="card wf-taps"><div class="label">3. Quick taps <span class="muted">(optional: tap again to clear)</span></div>${WELFARE_TAPS.map(tapRow).join("")}</div>
    <div class="card"><div class="label">4. In a few words <span class="muted">(optional)</span></div>
      <div role="group" aria-labelledby="wf2"><div class="wf-lab" id="wf2">Anything new?</div><div class="choices taps">${choice("news", "no", "No", true)}${choice("news", "yes", "Yes")}</div>
      <div id="wf-line" hidden><label for="w-line">One line: what is new</label><input id="w-line" maxlength="200"></div></div>
      ${WELFARE_LINES.map(([k, label, max]) => `<div><label for="w-${k}">${esc(label)}</label><input id="w-${k}" maxlength="${max}"${k === "words" ? ' placeholder="Their exact words"' : ""}></div>`).join("")}</div>
    <div class="card"><label for="w-next" class="label">5. Next session confirmed for</label><div class="muted"><b class="warn-text">Suggested date — confirm</b> ${agreed ? `from the next step "${esc(agreed.text)}"` : "their usual day"}. Change it if you agreed another day.</div>${dateField({ id: "w-next", label: "Date", value: agreed?.due ?? nextFor(r), chips: stepChips(r, isoToday()), other: "Pick a date…", rule: notPast, marks: calMarks(r) })}</div>
    <div class="cta"><button class="btn">Write it up</button></div></form><div id="wf-out"></div></div>`;
  const $ = (q) => app.querySelector(q), val = (n) => app.querySelector(`[name=${n}]:checked`)?.value, all = (n) => [...app.querySelectorAll(`[name=${n}]:checked`)].map((x) => x.value);
  wirePickers(app);
  const carry = takeCarry(id); // from "Tell me about the visit": what's new, and their words if quoted
  if (carry) { app.querySelector("[name=news][value=yes]").checked = true; app.querySelector("#wf-line").hidden = false; app.querySelector("#w-line").value = carry.text.slice(0, 200);
    const q = carry.text.match(/"([^"]+)"|“([^”]+)”/); if (q && app.querySelector("#w-words")) app.querySelector("#w-words").value = q[1] ?? q[2]; }
  // Optional single taps can be cleared by tapping the chosen one again.
  app.querySelectorAll(".wf-taps input[type=radio]").forEach((x) => { x.onpointerdown = () => (x.dataset.was = x.checked); x.onclick = () => { if (x.dataset.was === "true") x.checked = false; x.dataset.was = ""; }; });
  const ans = () => ({ id, how: val("how"), news: val("news"), newsLine: $("#w-line").value, next: $("#w-next").value, mode: val("mode"), mins: $("#w-len").value, safeguarding: val("sg"), safeguardingNote: $("#w-sg").value,
    ...Object.fromEntries(WELFARE_TAPS.map(([k, , , many]) => [k, many ? all(`t-${k}`) : val(`t-${k}`) ?? ""])), ...Object.fromEntries(WELFARE_LINES.map(([k]) => [k, $(`#w-${k}`).value])) });
  app.querySelectorAll("[name=news]").forEach((x) => (x.onchange = () => ($("#wf-line").hidden = val("news") !== "yes")));
  app.querySelectorAll("[name=sg]").forEach((x) => (x.onchange = () => ($("#wf-sgmore").hidden = val("sg") !== "concern")));
  app.querySelectorAll("[name=mode]").forEach((x) => (x.onchange = () => ($("#wf-call").hidden = val("mode") !== "By Phone")));
  $("#wf").onsubmit = async (e) => {
    e.preventDefault();
    if (!val("how")) return alertInline(`Choose how ${first(r)} presented.`);
    if (!val("sg")) return alertInline("Answer the safeguarding check.");
    try {
      const { line, repeated, same, worries = [] } = await api("/api/welfare/draft", ans());
      $("#wf-out").innerHTML = `<div class="card"><h2>Check the write-up</h2>${same ? `<div class="muted wf-same" role="note"><b>Same as last time?</b> ${esc(same)}</div>` : ""}${repeated ? `<div class="warn-text"><b>Mostly the same as an earlier note:</b> "${esc(repeated)}". Change the wording before you sign.</div>` : ""}
        <label for="w-text">Write-up for the note</label><textarea id="w-text" rows="6">${esc(line)}</textarea><div class="muted">${say("AI-assisted")}, from only your answers. Check every fact and their words, and edit it if it is not right.</div>
        <div class="muted">Next step: next session ${esc(nice(ans().next))}, ${esc(user().name)}.</div>
        <div id="wf-worry"${worries.length ? "" : " hidden"}><div class="warn-text"><b>Look at this again.</b> ${worries.length ? `This was written: "${esc(worries.join('" "'))}" ` : ""}If it is a concern, change the safeguarding check to “Yes, I have a concern”.</div><label for="w-why">If it isn't a concern, say why</label><input id="w-why" maxlength="300"></div>
        <label for="w-by">Your name</label><input id="w-by" value="${esc(user().name)}"><div class="cta"><button class="btn" id="w-sign">Sign and save</button></div></div>`;
      $("#w-text").focus();
      $("#w-sign").onclick = async () => {
        try { const out = await api("/api/welfare", { ...ans(), line: $("#w-text").value, signedBy: $("#w-by").value, sgWhy: $("#w-why").value }); if (out.managerTold) toast(`Saved. ${out.managerTold.name} has been told.`); location.hash = `#/residents/${id}/sessions`; } catch (err) { if (/isn't, say why/.test(err.message)) $("#wf-worry").hidden = false; alertInline(err.message); }
      };
    } catch (err) { alertInline(err.message); }
  };
}

// ---------- No answer: an attempted visit, step by step. Big taps, each try saved with its time. Saved as a missed visit
// (POST /api/missed with attempt, public/attempt.js). The red card only offers; the worker decides. Nothing here alerts by itself.
// Book the next visit: a day and a time. Its Get ready is made in the background (server.js makeNext).
const visitTimes = (r) => { const p = prefTimes(r.preferences); return p.length ? p : [{ label: "Morning 10:00", time: "10:00" }, { label: "Afternoon 14:00", time: "14:00" }]; };
const visitDays = (r, from) => [{ label: `Usual day (${dayWords(nextSessionDay(r, from)).replace(/ \d{4}$/, "")})`, value: nextSessionDay(r, from) }, { label: "In a week", value: addDays(from, 7) }].filter((c, i, a) => a.findIndex((x) => x.value === c.value) === i);
const nextSessionDay = (r, from) => nextVisitDate({ ...r, booked: null }, from);
async function bookPage(id) {
  await load();
  const r = find(id);
  if (!r || r.archived) return (location.hash = r ? `#/residents/${id}` : "#/");
  const today = isoToday(), b = bookedVisit(r), old = b && b.date < today;
  app.innerHTML = `<div class="rc-page rc-form">${back(r)}${rcHead(`${esc(r.name)} · next visit`, b ? "Change the next visit" : "Book the next visit", { lede: "Pick a day and a time. Get ready is made for you before the visit." })}
  <form id="bk" class="stack" novalidate>
    ${b ? `<div class="card${old ? " warn" : ""}"><div>Booked now: <b>${esc(dayWords(b.date))}, ${esc(b.time)}</b>${old ? ". This day has passed and no visit is recorded." : ""}</div><div class="muted">A new day and time replaces this one.</div></div>` : ""}
    <div class="card">${dateField({ id: "bk-date", label: "Day", value: b && !old ? b.date : nextFor(r), chips: visitDays(r, today), rule: notPast, marks: calMarks(r) })}</div>
    <div class="card">${timeField({ id: "bk-time", label: "Time", value: b?.time ?? visitTimes(r)[0].time, chips: visitTimes(r).map((x) => ({ label: x.label, time: x.time })) })}</div>
    <div class="row"><button class="btn" id="bk-save">Book this visit</button><a class="btn ghost" href="#/residents/${id}">Cancel</a></div>
  </form></div>`;
  wirePickers(app);
  app.querySelector("#bk").onsubmit = async (e) => {
    e.preventDefault();
    const date = app.querySelector("#bk-date").value, time = app.querySelector("#bk-time").value, go = app.querySelector("#bk-save");
    if (!date || !time) return alertInline("Pick a day and a time.");
    go.disabled = true; // one tap, one booking
    try { await api("/api/book", { id, date, time }); toast(`Visit booked for ${dayWords(date)}, ${time}`); location.hash = `#/residents/${id}`; } catch (err) { go.disabled = false; alertInline(err.message); }
  };
}
async function attemptPage(id) {
  const r = find(id);
  if (!r) return (location.hash = "#/");
  let onCall = "";
  try { onCall = (await api("/api/settings")).onCall ?? ""; } catch {}
  const name = first(r), today = isoToday(), now = () => new Date().toTimeString().slice(0, 5), inRow = missedInRow(r.notes) + 1, acts = new Map();
  const chip = (type, n, value, label, checked) => `<label class="check"><input type="${type}" name="${n}" value="${esc(value)}"${checked ? " checked" : ""}><span>${esc(label)}</span></label>`;
  const step = (n, title, body) => `<section class="card av-step" data-step="${n}" aria-labelledby="av-h${n}"${n > 1 ? " hidden" : ""}><p class="av-of">Step ${n} of 5</p><h2 id="av-h${n}" tabindex="-1">${title}</h2>${body}</section>`;
  const tryRow = ([k, label]) => `<div class="av-try"><div class="choices">${chip("checkbox", "av-try", k, label)}</div><div class="av-when" id="av-w-${k}" hidden>
    <label class="sr" for="av-t-${k}">Time: ${esc(label)}</label><input type="time" id="av-t-${k}"></div>${k === "wait" ? `<div class="av-more"><label for="av-wait">How long</label><select id="av-wait">${WAITS.map((m) => `<option value="${m}">${m} minutes</option>`).join("")}</select></div>` : ""}
    ${k === "asked" ? `<div class="av-more muted">Don't write the names of other residents.</div>` : ""}</div>`;
  app.innerHTML = `<div class="rc-page rc-form av">${back(r)}${rcHead(`${esc(r.name)} · missed visit`, "The visit did not happen", { lede: `No answer, ${esc(name)} said no, or it was moved. A few short steps. It is saved as a missed visit, never as support.` })}
  <form id="av" class="stack" novalidate>
    ${step(1, "What happened?", `<div class="choices" role="group" aria-labelledby="av-h1">${chip("radio", "av-kind", "", "No answer", true)}${Object.entries(SHORT).map(([k, x]) => chip("radio", "av-kind", k, x.label)).join("")}</div>
      ${Object.entries(SHORT).map(([k, x]) => `<div role="group" aria-labelledby="av-rl-${k}" data-short="${k}" hidden><div class="label" id="av-rl-${k}">Why?</div><div class="choices">${x.reasons.map(([v, w]) => chip("radio", `av-why-${k}`, v, w)).join("")}</div></div>`).join("")}
      <div>${dateField({ id: "av-date", label: "Date", value: today, chips: dayChips(), rule: notFuture, marks: calMarks(r) })}${lateBox("av")}</div>
      <label for="av-arr" id="av-arr-l">Time you arrived</label><input type="time" id="av-arr" value="${now()}">
      <div data-short="" class="stack"><div role="group" aria-labelledby="av-pl"><div class="label" id="av-pl">Where</div><div class="choices">${PLACES.map((p, i) => chip("radio", "av-place", p, p, !i)).join("")}</div></div>
      <div role="group" aria-labelledby="av-ml"><div class="label" id="av-ml">For RMS ${explain("RMS")}</div><div class="choices">${chip("radio", "av-mode", "No Access", "No Access: no answer", true)}${chip("radio", "av-mode", "Absent", "Absent: known to be away")}</div></div></div>`)}
    ${step(2, "What did you try?", `<div class="muted">Tick all you did. Each one is saved with the time.</div><div class="av-tries">${TRIES.map(tryRow).join("")}</div>`)}
    ${step(3, "Any worries?", `<div class="muted">Has anything been seen or heard?</div>
      <div role="group" aria-label="Any worries?"><div class="choices">${chip("radio", "av-worried", "no", "No")}${chip("radio", "av-worried", "yes", "Yes")}</div></div>
      <div id="av-worries" role="group" aria-label="What worries you" hidden><div class="choices">${WORRIES.map(([k, label]) => chip("checkbox", "av-worry", k, label)).join("")}</div>
        <div id="av-dayswrap" hidden><label for="av-days">Days with no contact</label><input type="number" id="av-days" min="1" max="365" inputmode="numeric" style="max-width:8em"></div></div>
      <div class="av-red" id="av-red" hidden aria-live="polite"><h3>${icon("warn", 20)} This may be a welfare concern</h3><ul id="av-why"></ul>
        <p>${esc(SAFE_STEPS)}</p><p class="muted">You decide. Tap what you did: it is saved with the time.</p>
        <div class="av-acts"><button type="button" class="btn av-act" id="av-tell" aria-expanded="false" aria-controls="av-tellbox">Tell my manager now</button>
          <div id="av-tellbox" class="stack" hidden><label for="av-tell-t">What to tell them</label><textarea id="av-tell-t" rows="3"></textarea><div id="av-tell-msg" role="alert"></div><button type="button" class="btn" id="av-tell-send">Send to my manager</button></div>
          <button type="button" class="btn ghost av-act" data-act="roomCheck" aria-pressed="false">Ask the landlord or staff for a welfare check of the room (with a second person)</button>
          <a class="btn ghost av-act" href="tel:999" data-act="999">Call 999 if someone may be in danger</a>
          ${onCall ? `<a class="btn ghost av-act" href="tel:${esc(onCall.replace(/[^\d+]/g, ""))}">Call on-call: ${esc(onCall)}</a>` : ""}</div>
        <ul class="av-done" id="av-done"></ul><p id="av-urgent" class="av-urgent" hidden><b>When you save, this goes on your manager's list as Urgent.</b></p></div>`)}
    ${step(4, "What next?", `<p id="av-sugg" class="muted"></p><div id="av-nextslot"></div>
      <div role="group" aria-labelledby="av-hl"><div class="label" id="av-hl">How</div><div class="choices">${NEXT_HOW.map((h, i) => chip("radio", "av-how", h, h, !i)).join("")}</div></div>
      <div class="muted">It goes on Today and on ${esc(name)}'s Get ready as a next step.</div>`)}
    ${step(5, "Check and save", `<div class="note-text" id="av-note"></div>
      <label for="av-line">Add a line (optional)</label><input id="av-line" maxlength="500" placeholder="e.g. Curtains closed, lights off">
      <label for="av-proof">Add proof (optional)</label><input type="file" id="av-proof" accept="image/*,application/pdf" aria-describedby="av-proof-h">
      <div class="muted" id="av-proof-h">For example a photo of the card you left, or your call log. It is saved in Proofs with this missed visit.</div>
      <p class="muted">Signed by <b>${esc(user().name)}</b>. Once saved it can't be changed: a correction is added as a late entry.</p>`)}
    <div id="av-msg" role="alert"></div>
    <div class="cta av-nav"><button type="button" class="btn ghost" id="av-back" hidden>Back</button><button type="button" class="btn" id="av-go">Next</button><button class="btn" id="av-save" hidden>Save missed visit</button></div>
  </form></div>`;
  wirePickers(app);
  const $ = (q) => app.querySelector(q), val = (n) => app.querySelector(`[name=${n}]:checked`)?.value, all = (n) => [...app.querySelectorAll(`[name=${n}]:checked`)].map((x) => x.value);
  const carry = takeCarry(id); // from "Tell me about the visit"
  if (carry) { $("#av-line").value = carry.text.slice(0, 500); if (carry.kind === "missed") app.querySelector("[name=av-mode][value=Absent]").checked = true; }
  const kind = () => val("av-kind") || "";
  const ans = () => ({ ...(kind() && { kind: kind(), reason: val(`av-why-${kind()}`) }), arrived: $("#av-arr").value, place: val("av-place"), worried: { yes: true, no: false }[val("av-worried")],
    tries: (kind() ? [] : all("av-try")).map((k) => ({ key: k, at: $(`#av-t-${k}`).value, ...(k === "wait" && { mins: Number($("#av-wait").value) }) })),
    worries: val("av-worried") === "yes" ? all("av-worry") : [], noContactDays: Number($("#av-days").value) || 0,
    actions: [...acts].map(([key, at]) => ({ key, at })), next: { date: $("#av-next")?.value ?? "", how: val("av-how") } });
  const since = sinceContact(r, today) ?? daysBetween(r.moveIn, today), reasons = () => concernReasons({ worries: ans().worries, inRow, risks: r.risks, since });
  // Ticking a try shows its time, filled in with now.
  app.querySelectorAll("[name=av-try]").forEach((x) => (x.onchange = () => { const w = $(`#av-w-${x.value}`), t = $(`#av-t-${x.value}`); w.hidden = !x.checked; if (x.checked && !t.value) t.value = now(); }));
  const drawRed = () => {
    $("#av-worries").hidden = val("av-worried") !== "yes";
    $("#av-dayswrap").hidden = !all("av-worry").includes("noContact");
    const why = reasons();
    $("#av-red").hidden = !why.length;
    $("#av-why").innerHTML = why.map((x) => `<li>${esc(x)}</li>`).join("");
    $("#av-urgent").hidden = !tellsManager(ans(), inRow);
    $("#av-done").innerHTML = [...acts].map(([k, t]) => `<li>${icon("check", 16)} ${esc(t)} ${esc(ACTIONS.find((a) => a[0] === k)[1])}</li>`).join("");
    app.querySelectorAll("[data-act]").forEach((b) => b.tagName === "BUTTON" && b.setAttribute("aria-pressed", String(acts.has(b.dataset.act))));
  };
  $("[data-step='3']").addEventListener("change", drawRed);
  app.querySelectorAll("[data-act]").forEach((b) => (b.onclick = () => { const k = b.dataset.act; if (acts.has(k) && b.tagName === "BUTTON") acts.delete(k); else acts.set(k, now()); drawRed(); }));
  $("#av-tell").onclick = () => { const box = $("#av-tellbox"); box.hidden = !box.hidden; $("#av-tell").setAttribute("aria-expanded", String(!box.hidden));
    if (!box.hidden) { const t = $("#av-tell-t"); if (!t.value) t.value = `${kind() ? `${name}: ${missedLine(ans())}` : `No answer at ${name}'s (${(val("av-place") ?? "").toLowerCase()}) at ${$("#av-arr").value}`}. ${reasons().join(". ")}.`; t.focus(); } };
  // The same alert as the session's Worried? button (POST /api/concern).
  $("#av-tell-send").onclick = async () => {
    const t = $("#av-tell-t").value.trim();
    if (!t) return $("#av-tell-t").focus();
    try { await api("/api/concern", { id, text: t }); acts.set("manager", now()); $("#av-tell").setAttribute("aria-pressed", "true"); $("#av-tell").textContent = "Manager told"; $("#av-tellbox").hidden = true; $("#av-tell").setAttribute("aria-expanded", "false"); drawRed(); toast("Sent to your manager"); }
    catch (err) { $("#av-tell-msg").innerHTML = `<div class="alert">${esc(err.offline ? "No signal. Phone your manager or on-call now." : err.message)}</div>`; }
  };
  // Step 4: suggest within a day when there is a worry, otherwise their usual day. The worker's own pick is kept.
  let suggested = "";
  const drawNext = () => {
    // A moved visit has a date you both agreed, so none is filled in for you.
    const moved = kind() === "moved", worried = reasons().length > 0, s = moved ? "" : suggestNext(today, worried, nextFor(r)), cur = $("#av-next")?.value;
    $("#av-sugg").innerHTML = moved ? `Pick the new date you agreed with ${esc(name)}.${worried ? ` <b class="warn-text">Because of the worry, see or call them by ${esc(dayWords(suggestNext(today, true)))}.</b>` : ""}` : `<b class="warn-text">Suggested: ${esc(dayWords(s))}</b> ${worried ? "(within 24 to 48 hours, because of the worry)" : "(their usual day)"}. Change it if you need to.`;
    { $("#av-nextslot").innerHTML = dateField({ id: "av-next", label: nextLabel(ans()), value: cur && cur !== suggested ? cur : s, chips: stepChips(r, today), other: "Pick a date…", rule: notPast, marks: calMarks(r) }); wirePickers($("#av-nextslot")); }
    suggested = s;
  };
  // Each step checks only what it needs before moving on.
  const problem = (n) => {
    const a = ans();
    if (n === 1) return a.kind && !a.reason ? "Tap the reason." : !$("#av-date").value ? "Pick the date." : lateLeft("av") ? lateLeft("av") : !a.arrived ? (a.kind ? "Give the time." : "Give the time you arrived.") : !a.kind && !a.place ? "Say where you went." : "";
    if (n === 2) return !a.tries.length ? "Tick at least one thing you tried." : a.tries.some((t) => !t.at) ? "Give a time for each thing you tried." : "";
    if (n === 3) return a.worried === undefined ? "Choose Yes or No." : a.worried && !a.worries.length ? "Tick what worried you, or choose No." : a.worries.includes("noContact") && !a.noContactDays ? "Say how many days with no contact." : "";
    if (n === 4) return !a.next.date || a.next.date < today ? (a.kind === "moved" ? "Pick the new date: today or later." : "Pick the date of the next attempt: today or later.") : "";
    return "";
  };
  // Declined or moved: the reason instead of where you went, and no "What did you try?" step.
  const drawKind = () => {
    app.querySelectorAll("[data-short]").forEach((x) => (x.hidden = x.dataset.short !== kind()));
    $("#av-arr-l").textContent = SHORT[kind()]?.when ?? "Time you arrived";
    app.querySelectorAll(".av-of").forEach((x, i) => (x.textContent = kind() ? `Step ${i ? i : 1} of 4` : `Step ${i + 1} of 5`));
  };
  app.querySelectorAll("[name=av-kind]").forEach((x) => (x.onchange = drawKind));
  drawKind();
  let at = 1;
  const go = (n) => {
    if (n === 2 && kind()) n = at === 1 ? 3 : 1; // skipped both ways
    at = n;
    app.querySelectorAll(".av-step").forEach((x) => (x.hidden = Number(x.dataset.step) !== n));
    $("#av-back").hidden = n === 1; $("#av-go").hidden = n === 5; $("#av-save").hidden = n !== 5; $("#av-msg").innerHTML = "";
    if (n === 3) drawRed();
    if (n === 4) drawNext();
    if (n === 5) $("#av-note").textContent = attemptNote(ans(), name, { inRow, line: $("#av-line").value });
    $(`#av-h${n}`).focus();
  };
  wireLate("av");
  $("#av-line").oninput = () => ($("#av-note").textContent = attemptNote(ans(), name, { inRow, line: $("#av-line").value }));
  $("#av-back").onclick = () => go(at - 1);
  $("#av-go").onclick = () => { const p = problem(at); if (p) return ($("#av-msg").innerHTML = `<div class="alert">${esc(p)}</div>`); go(at + 1); };
  $("#av").onsubmit = async (e) => {
    e.preventDefault();
    if (at !== 5) return $("#av-go").click(); // Enter in a box moves on, it never saves early
    try {
      const out = await api("/api/missed", { id, date: $("#av-date").value, lateReason: $("#av-late").value, mode: val("av-mode"), reason: $("#av-line").value, attempt: ans() });
      // The proof goes in after the visit is saved, linked to it. If it fails, the missed visit is still on file.
      const f = $("#av-proof").files[0];
      const proofFailed = f && await api("/api/proofs", { id, name: f.name, type: f.type, data: await readFile(f), by: user().name, noteId: out.noteId }).then(() => false, () => true);
      await load();
      toast(proofFailed ? "Saved, but the proof did not upload. Add it from Proofs." : out.managerTold ? `Saved. It is on ${out.managerTold.name}'s list as Urgent.` : "Saved");
      location.hash = `#/visit/${id}/${out.noteId}`;
    } catch (err) { if ($("#av-msg")) $("#av-msg").innerHTML = `<div class="alert">${esc(err.offline ? "No signal, so it is not saved yet. Keep this page open and try again when you have signal." : err.message)}</div>`; }
  };
}

// End-of-day reminder: sessions started without a signed note. After 48 hours only a late entry is possible.
function reminders(page) {
  if (!canAdd() || !bannerShows(page, user().role)) return; // agents and the RSL cannot sign notes; other pages stay clear
  const today = isoToday(), u = user();
  // Today's unsigned sessions wait until the end of the working day (TIMING.reminderAt); older ones always show.
  const list = residents.filter((r) => r.session && (u.role !== "worker" || !r.session.worker || r.session.worker === u.name) && (r.session.date !== today || pastReminder()));
  if (!list.length) return;
  const late = list.filter((r) => !canWriteNote(r.session.startedAt));
  const line = (r) => {
    const s = r.session;
    return `<div class="row between wrap">${!canWriteNote(s.startedAt) ? `<span><b>${esc(r.name)}</b>: over ${TIMING.lateEntryHours} hours, so it needs a late entry with the reason</span>${btn(`#/session/${r.id}`, "Write late entry")}`
      : `<span><a href="#/session/${r.id}/did">${esc(r.name)}</a>${s.date === today ? "" : `: from ${esc(nice(s.date))}, still fine until ${esc(at(deadline(s)))} (it will show as written a day after)`}</span>`}</div>`;
  };
  if (app.querySelector("#write-up .td-todo")) return; // Today's Finish off already lists these, with the late-entry rule, so no second banner
  const slot = app.querySelector("[data-fold='dash-oversight']"), html = `<details class="card fold reminder"${late.length === list.length ? " open" : ""}><summary><b>Before you finish:</b> ${bannerTitle(list.length, late.length)}</summary><div class="fold-body stack"><div class="muted">A couple of minutes each:</div>${list.map(line).join("")}</div></details>`;
  if (slot) slot.insertAdjacentHTML("beforebegin", html); else app.insertAdjacentHTML("afterbegin", html); // on the Dashboard it is the first folded section under the mockup's screen
}

// ---------- Router: the URL always matches the screen ----------
const AREA = { form: "residents", import: "residents", plan: "home", staffaudit: "audits", help: "help", goodsupport: "help", requests: "requests", chats: "chats", governance: "governance", staff: "staff", today: "home", residents: "residents", property: "residents", add: "add", files: "files", audits: "audits", audit: "audits", supportlog: "audits", dayaudit: "audits", workers: "audits", worker: "audits", dashboard: "dashboard", digest: "digest", weekly: "weekly", progress: "dashboard", lonework: "dashboard", review: "residents", ailog: "dashboard", accesslog: "dashboard", settings: "settings", visit: "residents", evidence: "residents", welfare: "residents", attempt: "residents", book: "residents", record: "residents", log: "residents", advice: "residents", journey: "residents", roadmap: "residents", swap: "residents", guided: "add", prep: "flow", live: "flow", session: "flow", check: "flow" };
let lastPath = null;
const LIST_PAGES = ["today", "residents", "dashboard", "audits", "files", "digest", "chats"];
// Pages whose id is a tenant: opening one is recorded in the access log on the server.
const FILE_OPENS = ["form", "guided", "review", "residents", "visit", "evidence", "journey", "roadmap", "swap", "prep", "live", "session", "check", "audit", "welfare", "attempt", "book", "record", "log", "supportlog"];
// A page this role does not use, or a file the server refused: a plain message instead of a broken page.
function noAccess(why = "") {
  const role = ROLES[user().role];
  renderShell(residents, "", "", isoToday());
  app.innerHTML = `<div class="rc-page">${rcHead("", "You don't have access to this")}<div class="card"><div>${esc(why || `This page is not part of your role (${role?.label ?? "unknown"}).`)}</div>
    <div class="muted">If you think you need it, ask your manager or an admin.</div><div class="row"><a class="btn" href="${role?.start ?? "#/"}">Go to your start page</a></div></div></div>`;
}
// A page that is not kept on this phone, with no signal: say so plainly, and link to what does work (their residents).
function noSignalPage() {
  const mine = keepsCopy() ? residents.filter((r) => r.worker === user().name) : [];
  app.innerHTML = `<h1>No signal</h1><div class="card"><div>This page is not kept on your phone, so it needs signal to open.</div>
    ${mine.length ? `<div class="muted">Your residents' profiles, Get ready and sessions work with no signal. What you type is kept on this phone and sent when the signal is back.</div>` : `<div class="muted">Try again when you have signal.</div>`}</div>
    ${mine.length ? `<div class="card"><h2>Your residents</h2>${mine.map((r) => `<div class="row between"><a href="#/residents/${r.id}">${esc(r.name)}</a>${r.prep ? btn(`#/prep/${r.id}`, "Get ready", true) : ""}</div>`).join("")}</div>` : ""}`;
}
async function route() {
  const [path, query = ""] = location.hash.split("?"), [, page = "", id, rawTab] = path.split("/"), tab = rawTab?.split("#")[0];
  if (!page) return location.replace(ROLES[user().role]?.start ?? "#/dashboard");
  if (page === "person") return location.replace(`#/residents/${id}${tab ? `/${tab}` : ""}`);
  if (redirectFor(page, id)) return location.replace(redirectFor(page, id)); // Check and sign is on the Write up and sign page now
  // Moving between steps of the same session page keeps what was typed.
  if (page === "session" && app.dataset.view === `${page}/${id}` && app.stepTo) return app.stepTo(tab), dispatchEvent(new Event("routed"));
  // Switching tabs on the same resident's page keeps your place instead of jumping to the top.
  const sameFile = (page === "governance" || ((page === "residents" || page === "staff") && id)) && lastPath?.split("/").slice(0, page === "governance" ? 4 : 3).join("/") === path.split("/").slice(0, page === "governance" ? 4 : 3).join("/"), keepY = scrollY;
  if (Object.keys(unsent).length) sendDrafts(); // leaving a session page: send what was typed now, not in 1.5 s
  app.dataset.view = "";
  app.pageState = null; // the session and sign pages set it again (what the assistant knows about the screen)
  app.classList.remove("is-archived");
  app.oninput = app.onchange = window.onstorage = null;
  app.pageOff?.abort(); app.pageOff = new AbortController(); // listeners a page adds to app (with this signal) go when the page changes
  leaveChats();
  const panel = document.getElementById("panel");
  panel.hidden = true;
  document.body.classList.remove("panel-open", "sheet-open", "drawer");
  try {
    if (!canOpenPage(user().role, page, id)) return noAccess(), dispatchEvent(new Event("routed"));
    if (path !== lastPath && LIST_PAGES.includes(page) && !id) app.innerHTML = skeleton(); // a list page: grey cards, never a blank screen, while it loads
    await load(FILE_OPENS.includes(page) ? id : "", page);
    const resident = page === "residents" && id && find(id);
    renderShell(residents, (page === "import" ? { staff: "staff", properties: "dashboard" }[id] : null) ?? AREA[page] ?? "dashboard", resident ? id : page === "visit" || page === "evidence" ? id : "", isoToday());
    document.body.classList.toggle("in-flow", AREA[page] === "flow");
    if (page === "add") await (new URLSearchParams(query).has("manual") ? addResident(query) : intakePage(app, { api, esc, icon, toast, user, loadProps, occ, residents, query, today: isoToday(), people: await keyWorkers() }));
    else if (page === "guided") await guidedPage(app, { api, esc, icon, toast, user, loadProps, occ, residents, query, today: isoToday(), elBtn, wireElaborate, people: await keyWorkers() }, id);
    else if (page === "property") await propertyPage(id, tab);
    else if (page === "today") await todayPage();
    else if (page === "settings") await settingsPage();
    else if (page === "goodsupport") goodSupportPage(app, { today: isoToday() });
    else if (page === "help") {
      helpPage(app, { user, canOpen: canOpenPage, residents });
      if (canAdd()) {
        app.insertAdjacentHTML("beforeend", `<div class="card no-print rc-paper"><h2>Paper session sheet</h2><div class="muted">For a visit with no signal and no phone: a blank sheet to fill in by hand. Type it up later from the resident's Get ready (Type up a paper sheet).</div><div class="row"><button type="button" class="btn ghost" id="paper-blank">Print a blank paper session sheet</button></div></div>`);
        app.querySelector("#paper-blank").onclick = () => paperSheet(null);
      }
    }
    else if (page === "files") await filesPage();
    else if (page === "audits") await auditsPage();
    else if (page === "supportlog") await supportLog({ app, api, residents, esc, nice, fail, busy, id });
    else if (page === "dayaudit") await dayAuditPage({ app, api, fail }, id?.split("?")[0]);
    else if (page === "workers") await workersPage({ app, api });
    else if (page === "import") await importPage({ app, api, icon, user }, id);
    else if (page === "staff") await staffPage({ app, api, residents, fail, toast }, id, tab);
    else if (page === "worker") await workerPage({ app, api, fail, toast, residents: everyone() }, id);
    else if (page === "plan") await myPlanPage({ app, api, toast, fail });
    else if (page === "staffaudit") await staffAuditPage({ app, api, residents: everyone() });
    else if (page === "form") { const r = find(id); if (!r) return noAccess(); await (tab === "all" ? provPackPage : provFormPage)(app, { api, r, code: tab, toast, head: rcHead, signal: app.pageOff.signal, manager: isManager() }); }
    else if (page === "journey") await myJourney(id);
    else if (resident) await person(id, tab);
    else if (page === "residents") await residentsPage(id, query);
    else if (page === "roadmap") await roadmap(id, query);
    else if (page === "prep") { await prep(id); if (tab === "focus") { history.replaceState(null, "", `#/prep/${id}`); app.querySelector("#refocus-btn")?.click(); } }
    else if (page === "swap") await swapPage(id, Number(tab));
    else if (page === "live") await liveSession(id, tab);
    else if (page === "session") await session(id, tab);
    else if (page === "audit") await (id ? audit(id) : residentsPage("", query)); // typed by hand with nobody picked: the list
    else if (page === "visit") await visit(id, tab);
    else if (page === "welfare") await welfare(id);
    else if (page === "attempt") await attemptPage(id);
    else if (page === "book") await bookPage(id);
    else if (page === "record") await record(id);
    else if (page === "log") await logEntry(id, tab);
    else if (page === "advice") app.innerHTML = `<div class="rc-page rc-advice">${rcHead("Help · advice", "Advice")}${ADVICE.replace("<details", "<details open")}</div>`;
    else if (page === "evidence") await evidence(id);
    else if (page === "digest") await digestPage(app);
    else if (page === "weekly") await weeklyPage(app, { api, query });
    else if (page === "progress") await teamProgressPage({ app, api, query });
    else if (page === "review") { if (!find(id)) return noAccess(); reviewPage(app, { api, r: find(id), q: tab, today: isoToday(), toast, fail, reload: route }); }
    else if (page === "ailog") await aiLogPage(app);
    else if (page === "accesslog") await accessLogPage(app);
    else if (page === "requests") await requestsPage({ app, api, user, toast });
    else if (page === "chats") await chatsPage({ app, residents, toast }, id);
    else if (page === "governance") await governancePage({ app, api, user, toast }, id, tab);
    else if (page === "lonework") await loneWorkPage(app, { api, toast, query });
    else await dashboard();
    if (AREA[page] !== "flow") reminders(page); // only Today, and the Dashboard for managers
    moreBar(page);
  } catch (e) { if (e.status === 403) noAccess(e.message); else if (e.offline) noSignalPage(); else fail(e); }
  markAi();
  if (sameFile) window.scrollTo(0, keepY);
  else if (!rawTab?.includes("#")) window.scrollTo(0, 0);
  highlight();
  // Switching areas: the new page fades in and rises 8px. Filters that only change the query string do not replay it.
  if (lastPath !== null && path !== lastPath && !sameFile && !calm.matches) app.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 180, easing: "ease-out" });
  lastPath = path;
  dispatchEvent(new Event("routed")); // the page is drawn: walkthroughs and the Stuck? button (walk.js) wait for this
}
addEventListener("hashchange", () => document.body.classList.contains("signed-out") || route());
// The browser's Back closes a pop-up with the page it was on. (Browsers without this keep it open, as before.)
globalThis.navigation?.addEventListener("navigate", (e) => e.navigationType === "traverse" && document.querySelectorAll("dialog[open]").forEach((d) => d.close()));
// Something in the page's place while the first data loads, so it never flashes empty.
app.innerHTML = skeleton();
// Docked panel only fits on wide screens: re-check when the window is resized.
matchMedia("(min-width: 1280px)").addEventListener("change", (e) => {
  if (!document.getElementById("panel").hidden) document.body.classList.toggle("panel-open", e.matches && panelOpen());
  if (e.matches) document.body.classList.remove("sheet-open");
});
// Start: no session shows the sign-in page; a temporary password must be changed first.
// No signal at start-up: a support worker signed in on this phone in the last 12 hours opens on their offline copy.
navigator.serviceWorker?.register("/sw.js").catch(() => {});
let signedIn = null;
try { const meRes = await fetch("/api/me"); signedIn = meRes.ok && (await meRes.json()); } catch {
  const c = await getCopy("me");
  if (c && Date.now() - c.at < KEEP_MS) { signedIn = c.data; setOffline(true); } else await wipe(); // too old: the residents' copy goes; typing not yet sent stays, to send after signing in
}
// Signing in does not reload the page: the app starts underneath the welcome animation.
let fab, walkReady = false, loneOn = false;
aiIntroOnce(); // the short "what the AI is" card, the first time each worker taps an AI button
const start = async (me) => {
  const was = await getCopy("me");
  if (was && was.data.username !== me.username) await clearOffline(); // someone else's copy never stays on this phone
  setUser(me);
  foldUser(me.username);
  if (!walkReady) walkReady = initWalk({ user, residents: () => residents, ask: (q) => fab?.ask(q) }) ?? true;
  if (keepsCopy() && !offline) putCopy("me", me); else if (!keepsCopy()) await wipe();
  if (keepsCopy()) api("/api/session-help").catch(() => {}); // kept on the phone now, so the safeguarding contacts open in a visit with no signal
  document.body.classList.remove("signed-out"); route(); startChatFeed(toast); if (!loneOn) loneOn = !!watchLone({ api, user, toast }); (fab ??= floatingAssistant({ canUse: () => !!user().role, pageOnly: () => !canAssist(), pageState: () => app.pageState?.() ?? null, findResident: (id) => find(id) })).sync();
  if (!offline) syncNow(); // anything typed with no signal last time, then the phone was closed
};
// The welcome card's counts: wait for the first page to load the residents, then count from them (no extra load unless it had none).
const summary = async (me) => {
  await Promise.race([new Promise((r) => addEventListener("routed", r, { once: true })), new Promise((r) => setTimeout(r, 6000))]);
  const role = me.role, today = isoToday();
  if (role === "rsl") return welcomeSummary(role, { rsl: await api("/api/rsl") });
  if (!residents.length) await load();
  return welcomeSummary(role, { residents, me: me.name, today, plans: ["manager", "auditor", "admin"].includes(role) ? await api("/api/staffplans").catch(() => ({})) : {} });
};
if (signedIn === null) app.innerHTML = `<h1>No signal</h1><div class="card"><div>Signing in needs signal. Try again when you have signal.</div><div class="muted">No signal at the visit? Use a paper session sheet and type it up later.</div></div>`;
else if (!signedIn) loginPage(app, start, summary);
else if (signedIn.role === "tenant") clearOffline().finally(() => location.replace("/my-place.html")); // a tenant's own pages; nothing here would open for them
else if (signedIn.mustChange) firstRun(app, signedIn, start, true);
else start(signedIn);
