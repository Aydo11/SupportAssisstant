// The Materials tab (public/materialstore.js, POST /api/materials, /api/materials/make) and "make me a budget" in the assistant.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { KINDS, template, checkMaterial, moneyFromFile, pickKind } from "./public/material.js";
import { library, addMaterial, addVersion, keepSessionSheets, materialRows, statusOf, checkSheet, materialExportRows } from "./public/materialstore.js";
import { wholeFile } from "./public/wholefile.js";
import { groupsFor } from "./public/profiletabs.js";

const AT = "2026-12-16T10:00:00.000Z";

test("the library shows every kind of sheet, and the tab is there for staff but not the managing agent", () => {
  assert.equal(library().length, Object.keys(KINDS).length);
  assert.equal(library().length, 26);
  assert.deepEqual(materialRows({}).library.map((k) => k.kind), Object.keys(KINDS));
  assert.deepEqual(groupsFor("worker").find((g) => g.key === "materials").sections, ["materials", "mat-drafts", "mat-done"]);
  assert.ok(!groupsFor("agent").some((g) => g.key === "materials"));
});

test("no invented figures: amounts only from the file, the worker's words add a line's name but never an amount, the AI's amounts are taken out", () => {
  const m = moneyFromFile("Gets Universal Credit £400 a month.", "a budget with his PIP £90 and rent");
  assert.deepEqual(m.income, [["Universal Credit", "£400 a month"], ["PIP", ""]]); // PIP is named by the worker: a blank to fill in, not £90
  const tpl = template("budget", { first: "Robin", file: "Robin's file says nothing about money.", asked: "using his UC and rent" });
  assert.deepEqual(tpl.blocks[0].rows[0], ["Universal Credit", ""]);
  assert.ok(!JSON.stringify(tpl).match(/£\s?\d/)); // nothing on file, so no amount anywhere
  // An AI answer that writes amounts and fills the table: the table keeps the template's rows, and amounts not on file go.
  const ai = { title: "Robin's budget: £250 left", intro: "You get £300 a week.", blocks: tpl.blocks.map((b) => ({ ...b, items: (b.items ?? []).map((x) => `${x} £75`), cols: b.cols ?? [], text: b.text ?? "", rows: [["Universal Credit", "£300"]] })) };
  const out = checkMaterial(ai, tpl, []);
  assert.ok(!JSON.stringify(out).match(/£\s?\d/), JSON.stringify(out));
  assert.deepEqual(out.blocks[0].rows, tpl.blocks[0].rows);
  assert.equal(out.source, "ai");
});

test("the kind is picked from the worker's words", () => {
  assert.equal(pickKind("make me a budget for Robin"), "budget");
  assert.equal(pickKind("make a coping plan for this person"), "coping");
  assert.equal(pickKind("help with something"), "general");
});

test("versions are kept: a completed copy never changes, reopening makes a new draft version", () => {
  const list = [], m = addMaterial(list, template("coping", { first: "Robin" }), { by: "Jo", at: AT, origin: "library" });
  assert.equal(statusOf(m), "draft");
  addVersion(m, { by: "Jo", at: AT, why: "Filled in", fill: { "0.0": "I stop sleeping" } });
  assert.equal(statusOf(m), "draft");
  addVersion(m, { by: "Jo", at: AT, why: "Marked done", done: true });
  assert.equal(statusOf(m), "completed");
  assert.throws(() => addVersion(m, { by: "Jo", at: AT, why: "Changed the words" }), /Reopen/);
  addVersion(m, { by: "Jo", at: AT, why: "Reopened" });
  assert.equal(statusOf(m), "draft");
  assert.equal(m.versions.length, 4);
  assert.equal(m.versions[2].done, true); // the completed version is still there, as it was
  assert.deepEqual(m.versions[3].fill, { "0.0": "I stop sleeping" });
});

test("a sheet from the browser is cut to a sheet's shape", () => {
  assert.equal(checkSheet({ kind: "nope", blocks: [] }), null);
  assert.equal(checkSheet({ kind: "budget", blocks: [{ type: "script" }] }), null);
  const ok = checkSheet({ ...template("budget"), source: "ai", extra: "x" });
  assert.equal(ok.kind, "budget");
  assert.equal(ok.source, "ai");
  assert.equal(ok.extra, undefined);
});

test("session sheets appear in the tab: today's in Drafts, signed ones kept, filled copies in Proofs linked (not copied) in Completed", () => {
  const sheet = { ...template("budget", { first: "Robin" }), id: "budget-0", step: 1 };
  const proofs = [{ name: "Robin - Budget sheet filled in - 2026-12-16.pdf", file: "f1.pdf", noteId: "robin-a9", by: "Jo", uploadedAt: AT },
    { name: "Robin - Coping plan card filled in - 2026-01-02.pdf", file: "old.pdf", noteId: "robin-a1", by: "Jo", uploadedAt: "2026-01-02T10:00:00Z" }];
  // Before signing: the sheet made on Get ready shows in Drafts, not stored.
  let rows = materialRows({ prep: { guide: { material: [sheet], at: AT } }, proofs });
  assert.equal(rows.drafts.length, 1);
  assert.equal(rows.drafts[0].stored, false);
  assert.equal(rows.completed.length, 2); // both filled-in PDFs, linked to the proof file
  // Signed: kept on the file, and the copy filled in that session is Completed, linked to its proof.
  const materials = keepSessionSheets([], [sheet], proofs, { by: "Jo", at: AT, noteId: "robin-a9" });
  assert.equal(materials[0].versions[0].proof, "f1.pdf");
  assert.equal(materials[0].used[0].noteId, "robin-a9");
  rows = materialRows({ materials, proofs, notes: [{ id: "robin-a9", date: "2026-12-16" }] });
  assert.equal(rows.drafts.length, 0);
  assert.deepEqual(rows.completed.map((x) => x.proof).sort(), ["f1.pdf", "old.pdf"]); // f1 once, as the kept sheet; the old one as a linked PDF
  assert.equal(rows.completed.find((x) => x.stored).used, "2026-12-16");
  // And in the whole-file export.
  assert.equal(materialExportRows({ materials }).length, 1);
  assert.ok(wholeFile({ id: "robin", name: "Robin P", moveIn: "2025-01-01", risks: [], notes: [], proofs: [], documents: {}, materials }, { today: "2026-12-16", keys: ["materials"] })[0].rows.length);
});

// ---------- The real server, demo mode ----------
const PORT = 37000 + Math.floor(Math.random() * 2000), dir = mkdtempSync(join(tmpdir(), "materials-")), base = `http://localhost:${PORT}`;
let server, jar = {};
before(async () => {
  server = spawn(process.execPath, ["server.js", "--demo"], { cwd: new URL(".", import.meta.url), env: { ...process.env, PORT, DATA_DIR: dir, ANTHROPIC_API_KEY: "" } });
  let out = "";
  await new Promise((ok, no) => {
    server.stderr.on("data", (d) => (out += d));
    server.stdout.on("data", (d) => { out += d; if (out.includes("Pathway on")) ok(); });
    server.on("exit", () => no(new Error(out)));
  });
  for (const [, user, pass] of out.matchAll(/^\s+\w+\s+([\w.]+)\s+(\S+)$/gm)) {
    const res = await fetch(`${base}/api/login`, { method: "POST", body: JSON.stringify({ username: user, password: pass }) });
    jar[user] = res.headers.get("set-cookie").split(";")[0];
  }
});
after(() => { server?.kill(); rmSync(dir, { recursive: true, force: true, maxRetries: 20 }); });
const call = async (who, path, body) => {
  const res = await fetch(base + path, { method: body ? "POST" : "GET", headers: { cookie: jar[who] }, body: body && JSON.stringify(body) });
  const text = await res.text();
  return { status: res.status, json: (() => { try { return JSON.parse(text); } catch { return null; } })(), text };
};
const mats = async (who = "jo.bloggs", id = "robin") => (await call(who, "/api/residents")).json.find((r) => r.id === id)?.materials ?? [];

test("server: routes and access: the key worker can; the RSL and the managing agent can't, and the agent never sees materials", async () => {
  assert.equal((await call("rhona.price", "/api/materials", { id: "robin", op: "use", kind: "budget" })).status, 403);
  assert.equal((await call("rhona.price", "/api/materials/make", { id: "robin", kind: "budget" })).status, 403);
  assert.equal((await call("lee.turner", "/api/materials", { id: "alex", op: "use", kind: "budget" })).status, 403);
  assert.equal((await call("jo.bloggs", "/api/materials", { id: "alex", op: "use", kind: "budget" })).status, 200);
  const agent = (await call("lee.turner", "/api/residents")).json.find((r) => r.id === "alex");
  assert.ok(agent && agent.materials === undefined);
  assert.equal((await call("jo.bloggs", "/api/materials", { id: "alex", op: "use", kind: "nope" })).status, 400);
});

test("server: Use this makes a draft; filling keeps it a draft; marking done or a session fill moves it to Completed; reopening makes a new version", async () => {
  const use = await call("jo.bloggs", "/api/materials", { id: "robin", op: "use", kind: "coping" });
  assert.equal(use.status, 200);
  const m = use.json.materials.at(-1), materialId = m.id;
  assert.equal(m.versions[0].sheet.source, "template");
  assert.equal(statusOf(m), "draft");
  let r = await call("jo.bloggs", "/api/materials", { id: "robin", op: "fill", materialId, fill: { "0.0": "I stop eating", "bad key": "x" } });
  let now = r.json.materials.find((x) => x.id === materialId);
  assert.equal(statusOf(now), "draft");
  assert.deepEqual(now.versions.at(-1).fill, { "0.0": "I stop eating" });
  r = await call("jo.bloggs", "/api/materials", { id: "robin", op: "done", materialId });
  now = r.json.materials.find((x) => x.id === materialId);
  assert.equal(statusOf(now), "completed");
  assert.equal((await call("jo.bloggs", "/api/materials", { id: "robin", op: "edit", materialId, sheet: now.versions.at(-1).sheet })).status, 400); // completed: never changed
  r = await call("jo.bloggs", "/api/materials", { id: "robin", op: "reopen", materialId });
  now = r.json.materials.find((x) => x.id === materialId);
  assert.equal(statusOf(now), "draft");
  assert.equal(now.versions.length, 4);
  assert.equal(now.versions[2].done, true);
  // Changing the words is a new version; the AI label can't be lost by an edit.
  const sheet = { ...now.versions.at(-1).sheet, title: "Robin's own coping plan" };
  now = (await call("jo.bloggs", "/api/materials", { id: "robin", op: "edit", materialId, sheet })).json.materials.find((x) => x.id === materialId);
  assert.equal(now.versions.length, 5);
  assert.equal(now.versions[3].sheet.title, now.versions[0].sheet.title);
  assert.equal(now.versions.at(-1).sheet.title, "Robin's own coping plan");
  // Filled in during a session and saved: Completed, used.
  now = (await call("jo.bloggs", "/api/materials", { id: "robin", op: "fill", materialId, fill: { "0.0": "x" }, done: true, proof: "Robin - Coping plan card filled in - 2026-12-16.pdf" })).json.materials.find((x) => x.id === materialId);
  assert.equal(statusOf(now), "completed");
  assert.ok(now.used.length);
  // Archive: needs a reason, nothing deleted, logged.
  assert.equal((await call("jo.bloggs", "/api/materials", { id: "robin", op: "archive", materialId })).status, 400);
  now = (await call("jo.bloggs", "/api/materials", { id: "robin", op: "archive", materialId, reason: "Made twice" })).json.materials.find((x) => x.id === materialId);
  assert.equal(now.archived.reason, "Made twice");
  assert.equal(now.versions.length, 6);
  assert.match(now.log.at(-1).what, /Archived/);
  assert.equal((await call("jo.bloggs", "/api/materials", { id: "robin", op: "done", materialId })).status, 400);
});

test("server: 'What do you need?' makes a preview from the file, with blanks for amounts not on file, and saves nothing", async () => {
  const before = (await mats()).length;
  const r = await call("jo.bloggs", "/api/materials/make", { id: "robin", asked: "a weekly budget for Robin using his UC £300 and rent" });
  assert.equal(r.status, 200);
  assert.equal(r.json.sheet.kind, "budget");
  assert.equal(r.json.picked, true);
  assert.equal(r.json.sheet.source, "ai"); // the demo AI: labelled "AI-made, check before use"
  assert.ok(!JSON.stringify(r.json.sheet).includes("300"));
  assert.deepEqual(r.json.sheet.blocks[0].rows[0], ["Universal Credit", ""]);
  assert.equal((await mats()).length, before);
  const saved = await call("jo.bloggs", "/api/materials", { id: "robin", op: "save", sheet: r.json.sheet, asked: "budget" });
  assert.equal(saved.json.materials.length, before + 1);
  assert.equal(saved.json.materials.at(-1).source, "ai");
  assert.equal(saved.json.materials.at(-1).origin, "ai");
});

test("server: the assistant's 'make me a budget for Robin' only saves when the worker presses Save", async () => {
  const before = (await mats()).length;
  const r = await call("jo.bloggs", "/api/assistant", { message: "make me a budget for Robin" });
  assert.equal(r.status, 200);
  assert.equal(r.json.intent, "material");
  const j = r.json.actions.findIndex((a) => a.material);
  assert.ok(j >= 0);
  assert.equal(r.json.actions[j].material.kind, "budget");
  assert.equal((await mats()).length, before); // nothing saved yet
  const coping = await call("jo.bloggs", "/api/assistant", { message: "make a coping plan for this person", id: "robin" });
  assert.equal(coping.json.actions.find((a) => a.material)?.material.kind, "coping");
  const no = await call("jo.bloggs", "/api/assistant/apply", { chatId: coping.json.chatId, turn: coping.json.turn, action: coping.json.actions.findIndex((a) => a.material), decision: "no" });
  assert.equal(no.status, 200);
  assert.equal((await mats()).length, before); // Not now: nothing saved
  const edited = { ...r.json.actions[j].material, title: "Robin's money week", source: "template" };
  const yes = await call("jo.bloggs", "/api/assistant/apply", { chatId: r.json.chatId, turn: r.json.turn, action: j, decision: "yes", fields: { sheet: edited } });
  assert.equal(yes.status, 200, yes.text);
  const list = await mats();
  assert.equal(list.length, before + 1);
  assert.equal(list.at(-1).origin, "assistant");
  assert.equal(list.at(-1).versions[0].sheet.title, "Robin's money week");
  assert.equal(list.at(-1).source, "ai"); // the label stays "AI-made, check before use" whatever the page sent
  assert.equal((await call("jo.bloggs", "/api/assistant/apply", { chatId: r.json.chatId, turn: r.json.turn, action: j, decision: "yes" })).status, 400); // never twice
});
