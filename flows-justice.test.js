// The five justice and safety tools (OFF-01, OFF-02, OFF-05, SAF-04, SUB-04): nothing pre-filled, no legal or medical
// advice, the worker checks plain words, clashes shown in words, services only from the directory and drafted until the
// worker confirms, the tenant's words quoted exactly, and "What goes in the note" is exactly the lines.
import test from "node:test";
import assert from "node:assert/strict";
import { MORE_FLOWS } from "./public/flows/index.js";
import { esc, takeAction, unsafe } from "./public/flows/kit.js";
import { clashes } from "./public/flows/appointments.js";

const F = Object.fromEntries(MORE_FLOWS.map((f) => [f.id, f]));
const services = [{ id: "s1", name: "Safe Steps Service", topics: ["safety"], refer: ["worker"] }, { id: "s2", name: "Elm Drug and Alcohol Service", topics: ["drugs"], refer: ["self"] },
  { id: "s3", name: "Oak Law Centre", topics: ["housing"], notes: "Free legal advice", refer: ["self"] }, { id: "s4", name: "Food Pantry", topics: ["food"] }];
const ctx = (extra = {}) => ({ save() {}, addAction() {}, esc, first: "Jordan", me: "Sam", services, ...extra });
const fakeRoot = (vals) => ({ querySelector: (sel) => (sel.startsWith("#") && sel.slice(1) in vals ? { value: vals[sel.slice(1)] } : null) });
const tap = (f, s, k, v = "", vals = {}, c = ctx()) => f.on(k, v, s, c, { value: v }, fakeRoot(vals));
const action = (s, c, id, kind, what) => takeAction({ querySelector: (sel) => sel === `[data-action="${id}"]` ? {
  dataset: { kind }, querySelector: (q) => (q === `#${id}-what` ? { value: what } : q === `#${id}-when` ? { value: "" } : q.includes(`${id}-who`) ? { dataset: { v: "both" } } : null) } : null }, s, c, id);
const noteShows = (f, s, c = ctx()) => { const html = f.view(s, c), box = html.slice(html.indexOf("What goes in the note"));
  for (const l of f.lines(s)) assert.ok(box.includes(esc(l.text)), `${f.id} note box shows: ${l.text}`); };
const texts = (f, s) => f.lines(s).map((l) => l.text);

test("the five tools are registered with the right privacy and words", () => {
  for (const id of ["licence", "court", "money-taken"]) assert.ok(F[id].private && F[id].discreet, id);
  for (const id of ["appointments", "overdose"]) assert.ok(!F[id].private, id);
  assert.ok(F.licence.words.test("On licence, curfew conditions"));
  assert.ok(F.appointments.words.test("Missed appointment with probation"));
  assert.ok(F.court.words.test("Magistrates court hearing next week"));
  assert.ok(F["money-taken"].words.test("Possible cuckooing, money taken"));
  assert.ok(F.overdose.words.test("Overdose awareness"));
});

test("licence: nothing pre-filled, worker checks plain words, not legal advice, quoted exactly", () => {
  const f = F.licence, s = f.init();
  tap(f, s, "ok", "yes");
  const html = f.view(s, ctx());
  assert.match(html, /not legal advice/); assert.match(html, /Nothing is filled in for you/);
  assert.doesNotMatch(html, /Rule 1/);
  assert.equal(tap(f, s, "add", "", { "lc-new": "  " }), "Type the rule first, word for word.");
  tap(f, s, "add", "", { "lc-new": "Reside   at an address approved by your supervisor." });
  tap(f, s, "lc-plain-c1", "Live where your probation officer says it's OK.");
  assert.match(f.view(s, ctx()), /Not checked yet/);
  assert.equal(f.nextUp(s), "Worker: check the plain words for rule 1.");
  tap(f, s, "check:c1", "yes"); tap(f, s, "mark:c1", "unsure"); tap(f, s, "lc-q-c1", "Can I stay at my mum's for a night?");
  assert.deepEqual(texts(f, s), [
    "Went through 1 licence condition in plain words. Not legal advice: the probation officer says what each one means.",
    'Condition 1, as written on the licence: "Reside at an address approved by your supervisor." In plain words: "Live where your probation officer says it\'s OK." (checked by the worker). They said: not sure.',
    'Question for the probation officer, in their words: "Can I stay at my mum\'s for a night?"']);
  noteShows(f, s);
  tap(f, s, "lc-plain-c1", "Live where probation agrees.");
  assert.equal(s.conds[0].checked, false, "changed plain words need checking again");
  assert.match(String(tap(f, s, "lc-plain-c1", "Call 0121 496 0000")), /leave out long numbers/);
  tap(f, s, "del", "c1");
  assert.deepEqual(f.lines(s), []);
  tap(f, s, "ok", "no");
  assert.deepEqual(texts(f, s), ["Chose not to go through their licence today."]);
});

test("appointments: date order, clashes in words, moving one is drafted", () => {
  const f = F.appointments, s = f.init(), got = [], c = ctx({ addAction: (x) => got.push(x) });
  assert.match(String(tap(f, s, "add", "", { "ap-date": "2027-01-05" })), /Pick who/);
  tap(f, s, "kind", "Drug and alcohol service");
  tap(f, s, "add", "", { "ap-date": "2027-01-05", "ap-time": "11:00", "ap-where": "Elm House" });
  tap(f, s, "kind", "Probation");
  assert.match(String(tap(f, s, "add", "", { "ap-date": "2027-01-05", "ap-time": "10:00" })), /clashes with Drug and alcohol service/);
  tap(f, s, "kind", "Court");
  tap(f, s, "add", "", { "ap-date": "2027-01-07", "ap-time": "09:30" });
  assert.equal(clashes(s.appts).length, 1);
  const html = f.view(s, c);
  assert.match(html, /Clash<\/span>/); assert.match(html, /are close together/); assert.match(html, /data-kind="booking"/);
  action(s, c, "act-move", "booking", "Ask Drug and alcohol service to move the appointment");
  assert.equal(got[0].status, "drafted");
  const t = texts(f, s);
  assert.match(t[0], /^Appointments in one list: Probation \(Tue 5 Jan, 10:00\), Drug and alcohol service \(Tue 5 Jan, 11:00, Elm House\) and Court \(Thu 7 Jan, 09:30\)\.$/);
  assert.equal(t[1], "Clash: Probation (Tue 5 Jan, 10:00) and Drug and alcohol service (Tue 5 Jan, 11:00).");
  assert.match(t[2], /drafted, not done until the worker confirms it/);
  noteShows(f, s, c);
  // Far enough apart: no clash. No time on the same day: a clash.
  assert.equal(clashes([{ id: 1, date: "2027-01-05", time: "09:00" }, { id: 2, date: "2027-01-05", time: "11:00" }]).length, 0);
  assert.equal(clashes([{ id: 1, date: "2027-01-05", time: "09:00" }, { id: 2, date: "2027-01-05", time: "" }]).length, 1);
});

test("court: card in the note, legal help only from the directory and drafted", () => {
  const f = F.court, s = f.init(), got = [], c = ctx({ addAction: (x) => got.push(x) });
  tap(f, s, "ok", "yes");
  tap(f, s, "ct-date", "2027-02-03"); tap(f, s, "ct-time", "10:00"); tap(f, s, "ct-place", "Northgate Magistrates");
  tap(f, s, "travel", "Bus"); tap(f, s, "ct-leave", "08:30"); tap(f, s, "bring", "The court letter"); tap(f, s, "bring", "Photo ID"); tap(f, s, "bring", "A gun");
  tap(f, s, "tell", "My probation officer"); tap(f, s, "ct-coming", "Alex"); tap(f, s, "solicitor", "unsure");
  let html = f.view(s, c);
  assert.match(html, /not legal advice/); assert.match(html, /Oak Law Centre/); assert.doesNotMatch(html, /Safe Steps|Food Pantry/);
  assert.equal(tap(f, s, "svc", "s4", {}, c), undefined);
  tap(f, s, "svc", "s3", {}, c);
  action(s, c, "act-ct", "contact", "Contact Oak Law Centre about the court date");
  assert.equal(got[0].status, "drafted");
  assert.deepEqual(texts(f, s), [
    'Court card made. when: Wed 3 Feb, 10:00; where: "Northgate Magistrates"; getting there: bus; leaving at: 08:30; bring: the court letter and photo ID; tell: my probation officer; coming with them: Alex.',
    "Has a solicitor for this: not sure.",
    "Contact Oak Law Centre about the court date: drafted, not done until the worker confirms it."]);
  noteShows(f, s, c);
  assert.match(F.court.view(F.court.init(), ctx({ services: [] })), /private/);
});

test("money-taken: examples, their money picture, safeguarding and exploitation prompt", () => {
  const f = F["money-taken"], s = f.init();
  assert.match(f.view(s, ctx()), /Hide screen/);
  tap(f, s, "ok", "yes"); tap(f, s, "pile:m2", "notok"); tap(f, s, "pile:m4", "unsure");
  tap(f, s, "went", "Rent"); tap(f, s, "went", "Given to someone"); tap(f, s, "went", "I don't know"); tap(f, s, "went", "Casino");
  tap(f, s, "felt:Given to someone", "notok"); tap(f, s, "felt:Food", "notok");
  tap(f, s, "mt-want", "I want   him to stop coming round");
  tap(f, s, "happening", "talk"); tap(f, s, "sg", "follow");
  const html = f.view(s, ctx());
  assert.match(html, /My money this week/); assert.match(html, /check for exploitation before any warning or eviction step/);
  const t = texts(f, s).join("\n");
  assert.match(t, /Where their money went this week, in their picture: rent, given to someone and I don't know\./);
  assert.match(t, /Didn't feel OK to them: given to someone\.$/m);
  assert.match(t, /What they would like to happen, in their words: "I want him to stop coming round"/);
  assert.match(t, /Worker will follow Valor's safeguarding procedure today\./);
  assert.doesNotMatch(t, /food|casino/i);
  noteShows(f, s);
  tap(f, s, "went", "Given to someone");
  assert.equal(s.felt["Given to someone"], undefined);
  assert.match(String(tap(f, s, "mt-want", "my pin: 4321")), /leave out long numbers/);
  assert.ok(!unsafe(JSON.stringify(s, (k, v) => (k === "id" ? undefined : v))));
});

test("overdose: steps in order, no doses, naloxone training drafted from the directory", () => {
  const f = F.overdose, s = f.init(), got = [], c = ctx({ addAction: (x) => got.push(x) });
  assert.match(String(tap(f, s, "pick", "nal")), /^Not quite\./);
  assert.deepEqual(s.done, []);
  for (const id of ["call", "breath", "side", "nal", "stay"]) tap(f, s, "pick", id);
  const html = f.view(s, c);
  assert.match(html, /not medical advice/); assert.match(html, /Elm Drug and Alcohol Service/); assert.doesNotMatch(html, /Safe Steps/);
  assert.doesNotMatch(html, /\d+\s?(mg|ml|micrograms?)\b/i, "no doses");
  tap(f, s, "know", "unsure"); tap(f, s, "safeguard", "not-needed");
  action(s, c, "act-od", "contact", "Ask about naloxone training");
  assert.equal(got[0].status, "drafted");
  assert.deepEqual(texts(f, s), [
    "Went through the overdose steps (general first aid, no doses): call 999, check breathing, recovery position, naloxone if trained, stay with them.",
    "Knows where naloxone is kept here: not sure.",
    "Ask about naloxone training: drafted, not done until the worker confirms it.",
    "Worker recorded that the safeguarding procedure was not needed today."]);
  noteShows(f, s, c);
  const q = f.init(); tap(f, q, "show");
  assert.match(f.view(q, c), /in order/);
});
