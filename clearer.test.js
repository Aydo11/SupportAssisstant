// Plain words, and alert lists in order of urgency: the glossary, the sort, the signing banner, the welcome counts and the RMS words.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { WORDS, say, explain } from "./public/words.js";
import { urgency, byUrgency, itemList, SHOW_FIRST } from "./public/oversight.js";
import { welcomeSummary, dayCounts, bannerShows, bannerTitle } from "./public/firstrun.js";
import { SUPPORT_TYPES, SESSION_MODES, ENTRY_MODES, MISSED_MODES } from "./public/rmstypes.js";
import { CSV_COLUMNS } from "./public/exportlog.js";

test("the glossary has every term used in a ? button", () => {
  const used = readdirSync("public").filter((f) => f.endsWith(".js")).flatMap((f) => [...readFileSync(`public/${f}`, "utf8").matchAll(/\b(?:explain|term)\("([^"]+)"/g)].map((m) => [f, m[1]]));
  assert.ok(used.length >= 10, "the ? buttons were found");
  for (const [f, key] of used) assert.ok(WORDS[key]?.explain, `${f} uses "${key}", which is not in words.js`);
  for (const key of ["SD-1", "SD-9", "SD-11", "SD-12", "SD-13", "WR-9", "RAG", "GREEN", "AMBER", "RED", "RMS", "BCC", "CRM", "HB", "DPIA", "talk only", "present", "battery", "trails", "check-ins", "late entry", "Elaborate", "Copy for RMS", "outcome-based", "key worker", "managing agent"])
    assert.ok(WORDS[key]?.label && WORDS[key]?.explain, `${key} is explained`);
  assert.equal(say("SD-9"), "Risk assessment (SD-9)"); // plain words first, the code in brackets
  assert.equal(say("unknown"), "unknown");
  assert.match(explain("RMS"), /aria-label="What does Records system \(RMS\) mean\?"/);
});

test("alert lists: safeguarding, then overdue or late, then due today, then the rest, grouped by resident", () => {
  const r = (id, name) => ({ id, name, worker: "Jo", property: "1 Road" });
  const amy = r("a", "Amy"), ben = r("b", "Ben"), cal = r("c", "Cal");
  const items = [
    { level: 2, kind: "Proof missing", r: amy },
    { level: 1, kind: "Note not signed", r: amy },
    { level: 0, kind: "No risk plan", r: cal },
    { level: 1, kind: "Action overdue", r: ben },
    { level: 0, kind: "Safeguarding flag", r: ben },
  ];
  assert.deepEqual(items.map(urgency), [3, 2, 1, 1, 0]);
  // Ben has the safeguarding concern, so all of Ben's items come first; then Cal (urgent), then Amy (due today, then the rest).
  assert.deepEqual(byUrgency(items).map((x) => `${x.r.name}: ${x.kind}`), ["Ben: Safeguarding flag", "Ben: Action overdue", "Cal: No risk plan", "Amy: Note not signed", "Amy: Proof missing"]);
  const html = itemList(items);
  assert.ok(html.indexOf("Safeguarding</span>") < html.indexOf("No risk plan"), "safeguarding is first, in words");
  assert.match(html, /ov-row sg/);
  const many = Array.from({ length: 7 }, (_, i) => ({ level: 2, kind: "Proof missing", r: r(`p${i}`, `P${i}`) }));
  const list = itemList(many);
  assert.equal((list.match(/data-more hidden/g) ?? []).length, 7 - SHOW_FIRST);
  assert.match(list, /Show all 7/);
  assert.equal(list.split("<template")[0].match(/class="ov-group"/g).length, SHOW_FIRST, "only the first people are drawn; the rest wait in a template");
  assert.equal(itemList([], "Nothing to do"), "Nothing to do");
});

test("the notes-waiting banner shows only on Today, and on the Dashboard for managers", () => {
  for (const role of ["worker", "manager", "auditor", "admin"]) assert.equal(bannerShows("today", role), true);
  for (const role of ["manager", "auditor", "admin"]) assert.equal(bannerShows("dashboard", role), true);
  assert.equal(bannerShows("dashboard", "worker"), false);
  for (const page of ["residents", "files", "help", "settings", "audits", "staff", "weekly"]) assert.equal(bannerShows(page, "manager"), false);
  assert.equal(bannerTitle(1, 1), "1 note needs a late entry");
  assert.equal(bannerTitle(2, 1), "2 notes waiting to be signed");
});

test("the welcome card and Today count visits due and notes the same way", () => {
  const today = "2026-12-13", base = { worker: "Jo Bloggs", property: "1 Road", moveIn: "2026-10-01", risks: [], proofs: [] };
  const residents = [
    { ...base, id: "a", name: "Due Today", notes: [{ date: "2026-12-06", text: "Met", proof: "x" }] }, // weekly visit falls due today
    { ...base, id: "b", name: "Late", notes: [{ date: "2026-11-20", text: "Met", proof: "x" }], session: { date: "2026-12-12", startedAt: "2026-12-12T10:00:00Z" } },
    { ...base, id: "c", name: "Fine", notes: [{ date: "2026-12-12", text: "Met", proof: "x" }] },
    { ...base, id: "d", name: "Someone Else's", worker: "Sam Lee", notes: [{ date: "2026-12-06", text: "Met" }] },
  ];
  const day = dayCounts(residents, today, "worker", "Jo Bloggs");
  const tiles = Object.fromEntries(welcomeSummary("worker", { residents, me: "Jo Bloggs", today }).tiles.map((t) => [t.label, t.n]));
  assert.equal(tiles["People to see today"], day.due.length + day.late.length);
  assert.equal(tiles.Overdue, day.late.length);
  assert.equal(tiles["Notes to write or sign"], day.notes.length);
  assert.deepEqual([day.due.length, day.late.length, day.notes.length], [1, 1, 1]);
});

test("RMS export words are exactly as RMS has them", () => {
  assert.deepEqual(SUPPORT_TYPES.map((x) => x.name ?? x), ["Support", "Appointment", "Finance", "Housing Benefit", "Safeguarding", "Welfare Check", "Room Check", "Correspondence", "Resident Charge", "General", "Incident", "Warning", "Complaint", "Eviction", "Relocate"]);
  assert.deepEqual(SESSION_MODES, ["In Person", "By Phone", "Video", "Text Message"]);
  assert.deepEqual(ENTRY_MODES, ["In Person", "By Phone", "Text Message", "Email", "By Post", "Indirect", "Administration", "Video"]);
  assert.deepEqual(MISSED_MODES, ["No Access", "Absent"]);
  assert.deepEqual(CSV_COLUMNS, ["Support Date", "Support Type", "Mode", "Duration", "Follow-Up Date", "Attachments", "Created By", "Created On", "Assign To", "Full Details"]);
});

// ---------- Fewer boxes: Today, the Dashboard and folded sections ----------
import { todaySections } from "./public/firstrun.js";
import { needsNow, NEEDS_NOW, needsGroups, needsWord, NEEDS_PEOPLE, NEEDS_EACH } from "./public/oversight.js";
import { fold, foldUser, isOpen, remember } from "./public/fold.js";

test("Today shows only Who to see today (Up next, Later today) and Finish off; the rest is folded under More", () => {
  globalThis.localStorage = undefined;
  const html = todaySections({ writeUp: ["<div>Note A</div>"], toSee: ["<div>Card 1</div>", "<div>Card 2</div>"], more: "<div>Weekly report and quick tools</div>" });
  assert.deepEqual([...html.matchAll(/<section id="([\w-]+)"/g)].map((m) => m[1]), ["to-see", "write-up"]);
  assert.ok(html.indexOf("Card 1") < html.indexOf("Later today") && html.indexOf("Later today") < html.indexOf("Card 2"), "the first person is Up next, the rest are Later today");
  const band = todaySections({ toSee: ["<div>Card 1</div>"], writeUp: ["<div>Note A</div>"], day: { date: "Tuesday 15 December", name: "Jo Bloggs", done: 1, next: "Alex" } });
  assert.match(band, /1 person to see and 1 note to finish\./);
  assert.match(band, /1 of 2 done/); // progress in words, not only the bar
  assert.ok(band.indexOf("td-band") < band.indexOf('id="to-see"'));
  assert.match(html, /<details class="card fold" data-fold="today-more">/); // closed by default
  assert.ok(html.indexOf("Weekly report") > html.indexOf("data-fold"), "everything else is inside More");
  assert.match(todaySections({}), /Nothing to write up/);
  assert.match(todaySections({ sg: "<section class=\"sg-strip\"></section>" }), /^<section class="sg-strip">/); // a safeguarding concern is never folded away
});

test("the Dashboard's Needs you now shows at most 5 items, safeguarding first", () => {
  const items = Array.from({ length: 8 }, (_, i) => ({ level: 0, kind: "No risk plan", r: { id: `r${i}`, name: `A${i}` } }));
  items.push({ level: 0, kind: "Safeguarding flag", r: { id: "z", name: "Zed" } });
  const top = needsNow(items);
  assert.equal(NEEDS_NOW, 5);
  assert.equal(top.length, 5);
  assert.equal(top[0].kind, "Safeguarding flag");
  const one = [{ level: 0, kind: "Safeguarding flag", r: { id: "d", name: "Dee" } }, ...["Proof missing", "Review due", "Proof missing"].map((kind) => ({ level: 2, kind, r: { id: "d", name: "Dee" } })), { level: 0, kind: "No risk plan", r: { id: "a", name: "Amy" } }];
  assert.deepEqual(needsNow(one).slice(0, 2).map((x) => x.kind), ["Safeguarding flag", "No risk plan"]); // one resident cannot fill the list with small things
  // The Dashboard groups by person (mockup): the person with the safeguarding concern first, and every word says what it is.
  const groups = needsGroups(one);
  assert.deepEqual(groups.map((g) => g[0].r.name), ["Dee", "Amy"]);
  assert.equal(groups[0].length, 4);
  assert.deepEqual(groups[0].map(needsWord), ["Safeguarding", "This week", "This week", "This week"]);
  assert.equal(needsWord({ level: 0, kind: "No risk plan" }), "Urgent");
  assert.equal(needsWord({ level: 1, kind: "Action overdue" }), "Late");
  assert.deepEqual([NEEDS_PEOPLE, NEEDS_EACH], [4, 2]);
});

test("a folded section remembers, per person, whether it was left open", () => {
  const store = {};
  globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = String(v)) };
  foldUser("sam.patel");
  assert.equal(isOpen("dash-props"), false);
  assert.doesNotMatch(fold("dash-props", "Properties", "x"), / open>/);
  remember("dash-props", true); // what opening it saves
  assert.match(fold("dash-props", "Properties", "x"), / open>/);
  foldUser("jo.bloggs");
  assert.equal(isOpen("dash-props"), false); // someone else's choice is their own
  globalThis.localStorage = undefined;
});
