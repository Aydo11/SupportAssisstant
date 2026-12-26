// The two sheets a resident keeps: what is left out, the check on each AI line, batteries, counts, the drawing, versions and who may make one.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { TODAY, PEOPLE, personOf } from "./fixtures/sheet-residents.js";
import { AREAS, NOT_YET, areaFor, off, buildSummary, buildGoals, youDid, aiInput, lineOk, applyLines, linesOf, setLine, takeOff, problems, cleanSheet } from "./public/supportsheet.js";
import { drawSheet, picturePdf, isRtl, localeOf, PAGE } from "./public/sheetdraw.js";
import { digits } from "./sheets.js";
import { schemas, MODELS } from "./ai.js";

const opts = { today: TODAY, others: ["Robin Placeholder", "Rosa Hill"], staff: ["Sam Patel"], provider: "Valor Housing" };
const sum = (k, o = {}) => buildSummary(personOf(k), { ...opts, ...o }), goals = (k, o = {}) => buildGoals(personOf(k), { ...opts, ...o });
const card = (x, key) => x.cards.find((c) => c.key === key);
const paper = (x) => JSON.stringify(cleanSheet(x)); // everything that can reach the page or the file

test("a note with a safeguarding concern is left out completely, later sheets too, and the worker is warned", () => {
  const s = sum("sasha"), g = goals("sasha");
  assert.equal(s.concern, true);
  assert.equal(s.covers.notes, 1);
  for (const t of [paper(s), paper(g), aiInput(s)]) assert.doesNotMatch(t, /zebra/i);
  assert.equal(s.quarters.find((q) => q.state === "Now").meet, 1); // the visit is counted, nothing about it is said
  // A flag that a manager closed no longer warns; the note stays out.
  const r = personOf("sasha"); r.flags = [{ ...r.flags[0], status: "resolved" }];
  const later = buildSummary(r, opts);
  assert.equal(later.concern, false);
  assert.doesNotMatch(paper(later), /zebra/i);
  assert.equal(sum("morgan").concern, false);
});

test("abuse, self-harm, exploitation and drugs are never named, and never counted where a number would raise a question", () => {
  const s = sum("sasha"), g = goals("sasha");
  for (const t of [paper(s), paper(g), aiInput(s)]) assert.doesNotMatch(t, /abuse|self.?harm|exploit|ex-partner/i);
  assert.equal(s.goals.total, 1);
  assert.ok(g.leftOut.some((t) => /ex-partner/.test(t))); // the worker is told; the paper is not
  for (const n of ["Domestic abuse", "Self-harm", "Offending", "Risk to others", "Exploitation", "Fire setting"]) assert.equal(areaFor(n), "", n);
  const m = sum("morgan");
  assert.equal(areaFor("Drugs and alcohol"), "habits");
  assert.equal(card(m, "habits").now, 4);
  for (const t of [paper(m), aiInput(m)]) assert.doesNotMatch(t, /drug|alcohol|drink|weeks without/i);
});

test("a result is said to them plainly, and never says they did it when the note does not", () => {
  for (const [t, want] of [["Applies for two jobs", "You applied for two jobs"], ["Kit paid the rent", "You paid the rent"], ["Paid the rent", "Paid the rent"], ["Payment plan agreed", "Payment plan agreed"], ["Pays Kit's rent on time", "You paid your rent on time"], ["Calls from the council stopped", "Calls from the council stopped"], ["Books returned to library", "Books returned to library"], ["Kit keeps his room clean", "Kit keeps his room clean"]]) assert.equal(youDid(t, "Kit"), want);
});

test("risk words, staff matters and other people are kept off; the word risk and scores are never on the page", () => {
  for (const [t, why] of [["You stopped drinking", "private"], ["Go to court on Monday", "private"], ["The manager was told", "staff"], ["Your risk is lower", "staff"], ["Rosa Hill came too", "others"], ["Your mum helps", "others"], ["You paid your rent", ""]]) assert.equal(off(t, { first: "Kit", staff: ["Sam Patel"], others: ["Rosa Hill"] }), why, t);
  for (const k of Object.keys(PEOPLE)) for (const x of [sum(k), goals(k)]) {
    assert.doesNotMatch(paper(x), /\brisk|\d\s*\/\s*10|score/i);
    assert.deepEqual(problems(x, { first: x.first, ...opts }), []);
  }
});

test("batteries are turned round so full is good, use the same area's own first score, and are left out when nothing is on file", () => {
  const m = sum("morgan");
  assert.deepEqual([card(m, "skills").now, card(m, "skills").then], [5, 2]); // risk 2 now, 7 at move-in
  assert.deepEqual([card(m, "work").now, card(m, "work").then], [3, 1]); // risk 6 now, 9 at move-in
  const n = sum("nia");
  for (const c of n.cards) assert.deepEqual([c.now, c.then, c.line], [null, null, NOT_YET]);
  assert.equal(n.cards.length, AREAS.length);
  assert.equal(n.step, 0);
});

test("3-month blocks count from move-in, with true counts; a passed date is left blank, a kept one is not", () => {
  const m = sum("morgan");
  assert.deepEqual(m.quarters.map((q) => [q.start, q.end, q.state, q.meet, q.calls]), [["2026-05-04", "2026-08-03", "Done", 1, 0], ["2026-08-04", "2026-11-03", "Done", 2, 1], ["2026-11-04", "2027-02-03", "Now", 2, 0], ["2027-02-04", "2027-05-03", "Coming up", 0, 0]]);
  assert.ok(m.quarters.every((q) => q.results.length <= 3));
  assert.deepEqual(m.steps.map((s) => [s.what, s.who, s.due]), [["Try on clothes for the interview", "Morgan", "2026-12-29"], ["Go to the walking group on your own", "Morgan", "2027-01-06"], ["Print the CV", "Jo Bloggs", ""]]);
  assert.deepEqual(m.covers, { from: "2025-08-12", to: "2026-12-09", notes: 6 });
  assert.deepEqual(sum("nia").quarters.map((q) => q.state), ["Now", "Coming up", "Coming up", "Coming up"]);
});

test("goals: their own words exactly, done ones dated, and one result is never counted for two goals", () => {
  const g = goals("morgan"), of = (t) => g.goals.find((x) => x.text === t);
  assert.equal(g.said, "I want to cook in a real kitchen and have my own front door");
  assert.equal(of("Find a part-time job in a kitchen").own, "I want to be a chef one day");
  assert.equal(of("Learn to use my bank app").done, "2026-09-10");
  assert.deepEqual(of("Save a little money each month").marks, [false, false, false, false, false]); // the rent and the bank app are other goals' work
  assert.deepEqual(of("Cook three meals a week for myself").alone, []); // both were done in a visit: only a step done between visits counts as on their own
  assert.deepEqual(sum("morgan").goals, { done: 5, total: 11 });
});

test("an AI line is used only if it adds nothing: no new number, date, name, place, service, promise or private word", () => {
  const src = "Money and bills Check the bank app You look after your money well.";
  for (const good of ["You check your bank app.", "Well done. You look after your money."]) assert.equal(lineOk(good, src), true, good);
  for (const bad of ["You saved 50 pounds.", "You saved fifty pounds.", "You will do it on Monday.", "You went to Birmingham.", "Shelter can help you.", "You can ask the council.", "Your risk is low.", "You stopped drinking.", "Your mum is proud.", "You do this on your own.", "You are much better at money.", "She checks the app.", "See www.money.org", "", "You check your bank app and then you look after your money well and check your bank app again."]) assert.equal(lineOk(bad, src), false, bad);
  assert.equal(lineOk("You do this on your own.", src, { alone: true }), true);
});

test("a failed AI line keeps the words code made; no AI reply changes nothing; private cards are never sent", () => {
  const m = sum("morgan"), x = applyLines(m, { cards: [{ key: "money", line: "You check your bank app." }, { key: "work", line: "You start at Tesco on Monday." }, { key: "habits", line: "You stopped it." }], results: [{ id: "0.0", line: "You cooked for 9 people" }], reminders: null });
  assert.equal(card(x.sheet, "money").line, "You check your bank app.");
  assert.equal(card(x.sheet, "work").line, card(m, "work").line);
  assert.equal(card(x.sheet, "habits").line, card(m, "habits").line);
  assert.deepEqual(x.sheet.quarters, m.quarters);
  assert.deepEqual([x.used, x.failed], [1, 2]);
  assert.deepEqual(applyLines(m, null).sheet, m);
  assert.doesNotMatch(aiInput(m), /"habits"|Morgan|Jo Bloggs|\d{4}-\d{2}/);
  assert.ok(schemas.SHEET); assert.equal(MODELS.SHEET[0], "claude-haiku-5-5");
});

test("the worker's changes: a line changed or taken off, and a hidden card, their step and their 'why' stay for next time", () => {
  let m = sum("morgan");
  m = setLine(takeOff(m, "cards.5"), "steps.0.what", "Try on the blue suit");
  assert.equal(linesOf(m).some((l) => l.label === "Healthy habits"), false);
  assert.equal(takeOff(m, "steps.1").steps.length, 2);
  const again = sum("morgan", { last: cleanSheet({ ...m, step: 3, stepBy: true }) });
  assert.equal(card(again, "habits").hide, true);
  assert.deepEqual([again.step, again.stepBy], [3, true]);
  const g = setLine(goals("morgan"), "goals.1.why", "I like to eat well");
  assert.equal(goals("morgan", { last: cleanSheet(g) }).goals[1].why, "I like to eat well");
  const kept = cleanSheet({ ...m, facts: { a: 1 }, extra: "x", cards: m.cards.map((c) => ({ ...c, now: 99 })) });
  assert.ok(!("facts" in kept) && !("extra" in kept) && !("concern" in kept) && kept.cards.every((c) => c.now === null && !("from" in c)));
  assert.equal(cleanSheet({ kind: "other" }), null);
});

// A stand-in for the browser's canvas: letters are half as wide as they are tall, and every word drawn is kept.
const fakes = () => { const said = [], boxes = [], ways = {}; let size = 10, way = "ltr"; const g = new Proxy({ measureText: (t) => ({ width: [...t].length * size * 0.52 }), fillText: (t, x, y) => { said.push(t); ways[t] = way; boxes.push([x, y]); } }, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => { if (k === "direction") way = v; if (k === "font") size = Number(v.match(/([\d.]+)px/)[1]); return true; } }); return { said, boxes, ways, canvas: () => ({ getContext: () => g }) }; };
globalThis.Path2D ??= class {};
const draw = (x, o = {}) => { const f = fakes(); return { ...drawSheet(x, { canvas: f.canvas, icon: () => '<svg><path d="M0 0"/><circle cx="1" cy="1" r="1"/></svg>', ...o }), said: f.said, ways: f.ways, boxes: f.boxes }; };

test("drawing: one page for the summary, two at most for goals, nothing cut off, and every tap area on the page", () => {
  for (const k of Object.keys(PEOPLE)) for (const x of [sum(k), goals(k)]) {
    const d = draw(x), many = x.goals?.length ?? 0;
    assert.equal(d.pages.length, x.kind === "summary" ? 1 : many > 5 ? 2 : 1, k);
    assert.deepEqual(d.cut, [], k);
    assert.ok(d.boxes.every(([px, y]) => px >= 0 && px <= PAGE.w && y > 0 && y <= PAGE.h), k);
    const paths = linesOf(x).map((l) => l.path);
    for (const a of d.areas) { assert.ok(a.x >= 0 && a.x + a.w <= PAGE.w && a.y + a.h <= PAGE.h); assert.ok(a.path === "step" || /^cards\.\d\.now$/.test(a.path) || paths.includes(a.path), a.path); }
  }
  assert.ok(draw(sum("nia")).said.includes("No goals yet.")); // never "0 of 0"
  assert.ok(draw(goals("morgan")).said.some((t) => /More goals: 1/.test(t)));
  assert.ok(draw({ ...sum("abd"), safe: ["word ".repeat(60)] }).cut.length); // too long is reported, never silent
});

test("another language: every word but names, dates, numbers and their own words is translated; right to left mirrors the page", () => {
  assert.deepEqual([isRtl("Arabic"), isRtl("Polish"), localeOf("Kurdish Sorani"), localeOf("Klingon")], [true, false, "ckb", "en-GB"]);
  const x = sum("abd"), words = draw(x).words, d = draw(x, { language: "Arabic", tr: new Map(words.map((w) => [w, "ع"])) });
  assert.ok(!words.some((w) => w.includes("Al-Exampleson")));
  assert.ok(!goals("morgan").goals.some((g) => g.own && draw(goals("morgan")).words.includes(g.own)));
  assert.deepEqual(d.said.filter((t) => /[A-Za-z]{3}/.test(t) && !/Abdul|Example|Feather|Bloggs|Valor|Prototype|Translated by AI/.test(t)), []);
  const a = draw(x).areas.find((y) => y.path === "cards.0.line"), b = d.areas.find((y) => y.path === "cards.0.line");
  assert.equal(b.x, PAGE.w - a.x - a.w);
  // A phone number is never drawn back to front, on its own or inside a translated line.
  const tel = draw({ ...x, office: "0121 496 0000", safe: ["Ring 0121 496 0000 for help"] }, { language: "Arabic", tr: new Map([...words, "Ring 0121 496 0000 for help"].map((w) => [w, w.startsWith("Ring") ? "ع 0121 496 0000 ع" : "ع"])) });
  assert.equal(tel.ways["\u20660121 496 0000\u2069"], "ltr"); assert.equal(tel.ways["ع \u20660121 496 0000\u2069 ع"], "rtl");
  assert.equal(digits("٣ من ٥"), digits("3 of 5")); assert.notEqual(digits("4 of 5"), digits("3 of 5"));
});

test("the PDF: a real one, with a title in any language and right positions", () => {
  const pdf = Buffer.from(picturePdf([{ jpg: new Uint8Array([1, 2, 3]), w: 10, h: 14 }, { jpg: new Uint8Array([4]), w: 10, h: 14 }], "Żółć")), t = pdf.toString("latin1");
  assert.match(t, /^%PDF-1\.4/); assert.match(t, /\/Count 2 /); assert.match(t, /<FEFF017b/i);
  const start = Number(t.match(/startxref\n(\d+)/)[1]); assert.equal(t.slice(start, start + 4), "xref");
  [...t.slice(start).matchAll(/^(\d{10}) 00000 n/gm)].forEach((m, i) => assert.ok(t.slice(+m[1]).startsWith(`${i + 1} 0 obj`)));
});

// ---- The real server, with the made-up residents.
const PORT = 35000 + Math.floor(Math.random() * 2000), dir = mkdtempSync(join(tmpdir(), "sheets-")), url = `http://127.0.0.1:${PORT}`, jar = {};
let server;
before(async () => {
  writeFileSync(join(dir, "added-residents.json"), JSON.stringify(Object.values(PEOPLE).map((p) => (p.record.id === "nia" ? { ...p.record, worker: "Tom Hart" } : p.record))));
  writeFileSync(join(dir, "store.json"), JSON.stringify({ _demo: true, ...Object.fromEntries(Object.entries(PEOPLE).map(([k, p]) => [k, { proofs: [], notes: [], audit: null, flags: [], ...p.state }])) }));
  server = spawn(process.execPath, ["server.js", "--demo"], { cwd: new URL(".", import.meta.url), env: { ...process.env, MOCK_AI: "1", PORT, HOST: "127.0.0.1", DATA_DIR: dir, ANTHROPIC_API_KEY: "" } });
  let out = "";
  await new Promise((ok, no) => { server.stderr.on("data", (d) => (out += d)); server.stdout.on("data", (d) => { out += d; if (out.includes("Pathway on")) ok(); }); server.on("exit", () => no(new Error(out))); });
  for (const [, role, username, password] of out.matchAll(/^\s+(\w+)\s+([\w.]+)\s+(\S+)$/gm)) { const res = await fetch(`${url}/api/login`, { method: "POST", body: JSON.stringify({ username, password }) }); jar[role] = res.headers.get("set-cookie").split(";")[0]; }
});
after(() => { server?.kill(); rmSync(dir, { recursive: true, force: true, maxRetries: 20 }); });
const call = async (who, path, body) => { const res = await fetch(url + path, { method: body ? "POST" : "GET", headers: { cookie: jar[who] }, body: body && JSON.stringify(body) }), text = await res.text(); let json = null; try { json = JSON.parse(text); } catch {} return { status: res.status, text, json }; };
const PDF = Buffer.from(picturePdf([{ jpg: new Uint8Array([255, 216, 255, 217]), w: 1, h: 1 }], "x")).toString("base64");

test("server: only the people who support them can make one; not an auditor, the agent or the RSL, nor a worker who can't see the file", async () => {
  for (const who of ["auditor", "agent", "rsl"]) for (const p of ["", "/lang", "/save"]) assert.equal((await call(who, `/api/sheet${p}`, { id: "morgan", kind: "summary" })).status, 403, who + p);
  for (const p of ["", "/save"]) assert.equal((await call("worker", `/api/sheet${p}`, { id: "nia", kind: "summary" })).status, 403);
  for (const who of ["worker", "manager", "admin"]) assert.equal((await call(who, "/api/sheet", { id: "morgan", kind: "goals" })).status, 200, who);
  assert.equal((await call("worker", "/api/sheet", { id: "morgan", kind: "nope" })).status, 400);
});

test("server: each save is a new version, the first is still there, and a sheet never counts as proof", async () => {
  const x = (await call("worker", "/api/sheet", { id: "morgan", kind: "summary" })).json;
  assert.equal(x.version, 1); assert.ok(x.used > 0); assert.ok(!("facts" in x.sheet));
  const one = (await call("worker", "/api/sheet/save", { id: "morgan", sheet: x.sheet, data: PDF, by: "Someone Else" })).json;
  const two = (await call("worker", "/api/sheet/save", { id: "morgan", sheet: takeOff(x.sheet, "cards.5"), data: PDF })).json;
  assert.deepEqual([one.v, one.by, two.v], [1, "Jo Bloggs", 2]);
  for (const s of [one, two]) assert.equal((await call("worker", `/api/proof-file?id=morgan&file=${encodeURIComponent(s.file)}`)).status, 200);
  assert.equal(card((await call("worker", "/api/sheet", { id: "morgan", kind: "summary" })).json.sheet, "habits").hide, true);
  const r = (await call("worker", "/api/residents")).json.find((y) => y.id === "morgan");
  assert.deepEqual(r.sheets.map((s) => s.v), [1, 2]);
  assert.equal(r.proofs.length, 0);
});

test("server: private words and files that are not PDFs are refused; a sheet made while a concern is open says so on file", async () => {
  const { sheet } = (await call("worker", "/api/sheet", { id: "sasha", kind: "summary" })).json;
  assert.equal(sheet.concern, true);
  assert.match((await call("worker", "/api/sheet/save", { id: "sasha", sheet: setLine(sheet, "safe.0", "Keep away from drugs"), data: PDF })).text, /can't go on a paper sheet/);
  assert.equal((await call("worker", "/api/sheet/save", { id: "sasha", sheet, data: Buffer.from("<html>").toString("base64") })).status, 400);
  assert.equal((await call("worker", "/api/sheet/save", { id: "sasha", sheet: { ...sheet, concern: false }, data: PDF })).json.concern, true);
});

test("server: the office number comes from Settings only; the language comes from the file only", async () => {
  assert.equal((await call("worker", "/api/sheet", { id: "abd", kind: "summary" })).json.sheet.office, "");
  assert.equal((await call("admin", "/api/settings", { officePhone: "call us" })).status, 400);
  assert.equal((await call("admin", "/api/settings", { officePhone: "0121 496 0000" })).status, 200);
  await call("admin", "/api/settings", { contactDays: 7 }); // another setting saved later keeps it
  assert.equal((await call("worker", "/api/sheet", { id: "abd", kind: "summary" })).json.sheet.office, "0121 496 0000");
  const t = (await call("worker", "/api/sheet/lang", { id: "abd", lines: ["My journey", "Health"] })).json;
  assert.deepEqual(t, { language: "Arabic", lines: ["[Mock Arabic] My journey", "[Mock Arabic] Health"] });
  assert.equal((await call("worker", "/api/sheet/lang", { id: "morgan", lines: ["My journey"] })).status, 400);
});
