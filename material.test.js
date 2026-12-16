// Session material (public/material.js): the templates and rules, then the real server signed in as a worker and the RSL.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { KINDS, BLOCK_TYPES, kindsFor, stepsFor, template, checkMaterial, makeMaterial, sheetHtml, sheetBlocks, applyEdit, keepFilled, moneyFromFile, sourceLabel, cellKey } from "./public/material.js";
import { cleanService } from "./public/guide.js";
import { makePdf } from "./public/pdfwrite.js";
import { offlineCopy } from "./public/offline.js";

const svc = cleanService({ name: "Money Example (fictional)", topics: ["money"], area: "Birmingham", phone: "0121 496 0001", website: "example.org/money" }, { id: "mon" });
const pdfText = (bytes) => Buffer.from(bytes).toString("latin1");

test("every kind has a template that draws, and makes a PDF, with no AI", () => {
  assert.equal(Object.keys(KINDS).length, 26); // 18th: the one-letter practice sheet (nextprep.test.js); 19-26: the new topics and session types
  for (const kind of Object.keys(KINDS)) {
    const m = template(kind, { first: "Alex", serviceId: "mon" });
    assert.equal(m.kind, kind);
    assert.equal(m.source, "template");
    assert.equal(sourceLabel(m), "Pathway template");
    assert.ok(m.title && m.intro && m.blocks.length >= 2, kind);
    assert.ok(m.blocks.every((b) => BLOCK_TYPES.includes(b.type)), kind);
    const html = sheetHtml(m, { services: [svc] });
    assert.match(html, /Pathway template/);
    assert.ok(html.includes(m.title.replace(/'/g, "&#39;")), kind);
    const fill = sheetHtml(m, { mode: "fill", services: [svc] });
    if (m.blocks.some((b) => b.type === "lines" || b.type === "table")) assert.match(fill, /data-fill=/, kind);
    const pdf = pdfText(makePdf(sheetBlocks(m, { services: [svc], first: "Alex" }), "test"));
    assert.ok(pdf.startsWith("%PDF-1.4") && pdf.includes("%%EOF"), kind);
  }
  // Every block type is used by at least one template.
  assert.deepEqual(new Set(Object.keys(KINDS).flatMap((k) => template(k).blocks.map((b) => b.type))), new Set(BLOCK_TYPES));
});

test("the sheet view: a header with who it is for, an icon on each section, the safety box marked, soft headings in the PDF", () => {
  const m = template("coping", { first: "Alex", serviceId: "mon" });
  const html = sheetHtml(m, { services: [svc], first: "Alex", icon: (n) => `<i data-i="${n}"></i>` });
  assert.match(html, /<header class="mt-head">.*Pathway template.*For Alex.*Alex&#39;s coping plan/s);
  assert.match(html, /<section class="mt-block mt-means mt-safe"><h3><span class="mt-ico" aria-hidden="true"><i data-i="lifebuoy">/); // "call 999" stands out
  assert.match(html, /<div class="mt-svc">.*Money Example/s);
  assert.equal((html.match(/class="mt-ico"/g) ?? []).length, m.blocks.length + 1); // every section, and For the worker
  assert.doesNotMatch(sheetHtml(m), /For Alex|<svg/); // the server has no icons and no name unless given
  const blocks = sheetBlocks(m, { services: [svc] });
  assert.ok(blocks.filter((b) => b.h2).every((b) => b.band === "soft"));
  assert.equal(blocks.find((b) => b.p?.includes("999")).bold, true);
  assert.match(pdfText(makePdf(blocks, "x")), /0\.89 0\.95 0\.93 rg/); // the pale brand band
});

test("the right kinds for the right risk areas; anything else gets the general sheet", () => {
  const want = {
    "Money and rent": ["budget", "bills"], "Money and debt": ["budget", "bills"], "Mental health": ["coping", "goodBad"], "Self-harm and suicide": ["coping", "goodBad"],
    "Physical health": ["gpReg", "gpAppt", "meds"], "Benefits": ["letter", "letterMeans"], "Housing and tenancy": ["letter", "letterMeans"],
    "Education and training": ["course", "enrol"], "Work and training": ["course", "cv", "interview"], "Drugs and alcohol": ["firstAppt", "goalsCard"],
    "Safeguarding, abuse and exploitation": ["safetyPlan"], "Isolation": ["tryThings"], "Social isolation": ["tryThings"],
    "Immigration": ["general"], "Offending": ["general"], "": ["general"],
  };
  for (const [area, kinds] of Object.entries(want)) assert.deepEqual(kindsFor(area), kinds, area);
  // Sheets go with the "do it together" step first, never the opening check-in or the closing step when there are more.
  const steps = ["Check last time's step", "Ask what they want", "Look at who can help", "Do one thing together", "Agree the next step"].map((title) => ({ title }));
  assert.deepEqual(stepsFor(["budget", "bills"], steps), [3, 2]);
  assert.deepEqual(stepsFor(["a", "b", "c", "d"], steps), [3, 2, 1, 3]);
  assert.deepEqual(stepsFor(["general"], [{ title: "Only" }]), [0]);
});

test("the budget sheet has the income and bills the file names, with amounts only where the file gives them", () => {
  const m = moneyFromFile("Claims Universal Credit £400 a month, not in work. Rent arrears from last tenancy.");
  assert.deepEqual(m.income, [["Universal Credit", "£400 a month"]]); // "not in work" is not wages
  assert.ok(m.bills.some(([n]) => n === "Rent arrears"));
  assert.ok(m.bills.every(([n, a]) => a === "" || n.startsWith("Rent"))); // no amounts made up
  const t = template("budget", { first: "Alex", file: "Claims Universal Credit. No budget." });
  assert.deepEqual(t.blocks[0].rows[0], ["Universal Credit", ""]);
  assert.deepEqual(template("budget", { file: "" }).blocks[0].rows, [["", ""], ["", ""], ["", ""]]); // nothing on file: blank
});

test("phone numbers and web addresses the AI makes up are taken out; the directory's stay; the shape stays the template's", () => {
  const tpl = template("bills", { first: "Alex", serviceId: "mon" });
  const ai = {
    title: "Alex: which bills first", intro: "Ring 07700 900123 or see www.made-up-debt-help.org today. Your money risk 7/10.",
    blocks: [
      { type: "means", heading: "What this means", items: [], cols: [], text: "Call 0800 123 4567 or Money Example on 0121 496 0001, or https://example.org/money." },
      { type: "table", heading: "Pay these first", items: [], cols: ["Bill", "Who to", "How much I owe", "Paid?"], text: "" },
      { type: "questions", heading: "Then these", items: ["Wrong type"], cols: [], text: "" }, // not the template's type: the template's block stays
      { type: "questions", heading: "Ask them", items: ["Can I pay less each week?", "Email help@fake-advice.co.uk"], cols: [], text: "" },
      { type: "service", heading: "Fake Clinic", items: [], cols: [], text: "Fake Clinic 0121 000 0000" },
    ],
    translation: { language: "Arabic", title: "x", intro: "", blocks: [] },
  };
  const m = checkMaterial(ai, tpl, [svc], "");
  assert.equal(m.source, "ai");
  assert.equal(sourceLabel(m), "AI-made, check before use");
  const all = JSON.stringify(m);
  assert.doesNotMatch(all, /07700|made-up-debt|0800 123|fake-advice|Fake Clinic|7\/10/);
  assert.match(m.blocks[0].text, /0121 496 0001/);
  assert.match(m.blocks[0].text, /example\.org\/money/);
  assert.ok(m.dropped >= 4);
  assert.deepEqual(m.blocks.map((b) => b.type), tpl.blocks.map((b) => b.type));
  assert.deepEqual(m.blocks[1].rows, tpl.blocks[1].rows); // the AI never fills table rows
  assert.deepEqual(m.blocks[4], tpl.blocks[4]); // the service block: the directory's, never the AI's
  assert.equal(m.translation, null); // no language on file: no translation shown
  assert.equal(checkMaterial(null, tpl, [svc]), tpl);
});

test("in their language with English underneath, the same way as the handout", () => {
  const tpl = template("goalsCard", { first: "Dee", last: "Ring the drug service" });
  const tr = { language: "Polish", title: "Cele Dee", intro: "Małe kroki", blocks: tpl.blocks.map((b) => ({ ...b, heading: `PL ${b.heading}`, items: b.items.map((x) => `PL ${x}`), cols: [], text: "" })) };
  const m = checkMaterial({ title: tpl.title, intro: tpl.intro, blocks: tpl.blocks.map((b) => ({ ...b, cols: [], text: "" })), translation: tr }, tpl, [], "Polish");
  assert.equal(m.translation.language, "Polish");
  const html = sheetHtml(m);
  assert.match(html, /class="mt-other" dir="auto">Cele Dee<\/span><span class="mt-en" lang="en">Dee&#39;s goals/);
  assert.match(html, /In Polish, with English underneath/);
  assert.match(html, /Ring the drug service/); // what was agreed last time, prefilled from the file
  assert.equal(applyEdit(m, "title", "Dee's plan").translation, null); // edited: the translation no longer matches
});

test("fill in together: what the resident types is kept exactly, goes in the PDF, and ticks that step's proof", () => {
  const m = { ...template("budget", { first: "Alex", file: "Universal Credit" }), id: "budget-0", step: 3 };
  const words = "  I'll pay rent “first”, then food  ", fill = { [cellKey(0, 0, 1)]: "£92.50 a week", "2.2": words, [cellKey(1, 0, 1)]: "£25" };
  const saved = { proofFiles: [] };
  keepFilled(saved, m, fill, "Alex - Budget sheet filled in - 2026-12-13.pdf");
  assert.equal(saved.matFill["budget-0"]["2.2"], words); // not trimmed or changed
  assert.equal(saved.live.proof[3], "Alex - Budget sheet filled in - 2026-12-13.pdf");
  const blocks = sheetBlocks(m, { fill, first: "Alex" });
  assert.ok(blocks.some((b) => b.p === `Left over each week: £ ${words}`));
  assert.deepEqual(blocks.find((b) => b.table)?.table[1], ["Universal Credit", "£92.50 a week"]);
  const html = sheetHtml(m, { fill, mode: "fill" });
  assert.match(html, new RegExp(`value="${words.replace(/'/g, "&#39;")}"`));
  const pdf = pdfText(makePdf(blocks, "x"));
  assert.ok(pdf.includes("I'll pay rent \"first\", then food")); // the PDF keeps their words (quotes made plain for Helvetica)
});

test("makeMaterial never throws: a failed AI leaves the template", async () => {
  const steps = [{ title: "Check in" }, { title: "Do one thing together" }, { title: "Agree the next step" }];
  const out = await makeMaterial({ area: "Physical health", steps, services: [], first: "Kit" }, async () => { throw new Error("AI off"); });
  assert.deepEqual(out.map((m) => [m.kind, m.source, m.step]), [["gpReg", "template", 1], ["gpAppt", "template", 1], ["meds", "template", 1]]);
  assert.deepEqual((await makeMaterial({ area: "Isolation", steps })).map((m) => m.kind), ["tryThings"]);
});

// ---- The real server, on its own data folder (mock AI).
const PORT = 37000 + Math.floor(Math.random() * 2000), dir = mkdtempSync(join(tmpdir(), "material-")), base = `http://localhost:${PORT}`;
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
const getReady = async (id, risk) => {
  const p = await call("jo.bloggs", "/api/prepare", { id, worker: "Jo Bloggs", open: [], choice: { title: risk, risk, why: "Highest risk", by: "resident" } });
  assert.equal(p.status, 200, p.text);
  const g = await call("jo.bloggs", "/api/guide", { id });
  assert.equal(g.status, 200, g.text);
  return g.json;
};

test("server: Get ready for a money focus makes a budget sheet and a bill priority list, kept with the guide for offline use", async () => {
  const g = await getReady("alex", "Money and rent");
  assert.deepEqual(g.material.map((m) => m.kind), ["budget", "bills"]);
  assert.ok(g.material.every((m) => m.step >= 0 && m.step < g.steps.length && m.source === "ai" && /\[Mock\]/.test(m.title)));
  assert.deepEqual(g.material[0].blocks[0].rows[0], ["Universal Credit", ""]); // from Alex's needs assessment; no amount on file
  assert.equal(g.material[0].translation, null); // no other language on Alex's file
  // Stored with Get ready: the residents list the app keeps on the phone carries it, so the session screen has it with no signal.
  const r = (await call("jo.bloggs", "/api/residents")).json.find((x) => x.id === "alex");
  assert.deepEqual(r.prep.guide.material, g.material);
  assert.deepEqual(offlineCopy([r], { name: r.worker })[0].prep.guide.material, g.material); // what the phone keeps for no signal
  assert.ok(sheetHtml(r.prep.guide.material[0], { services: r.prep.guide.services }).includes("AI-made, check before use"));
});

test("server: a health focus gets the GP sheets; Dee's drugs focus is in Polish with English underneath", async () => {
  const kit = await getReady("alex", "Physical health");
  assert.deepEqual(kit.material.map((m) => m.kind), ["gpReg", "gpAppt", "meds"]);
  const dee = await getReady("dee", "Drugs and alcohol");
  assert.deepEqual(dee.material.map((m) => m.kind), ["firstAppt", "goalsCard"]);
  assert.equal(dee.material[0].translation.language, "Polish");
  assert.match(sheetHtml(dee.material[0]), /\[Mock Polish\]/);
});

test("server: the filled-in copy goes to their Proofs, server-stamped; the PDF has their words", async () => {
  const r = (await call("jo.bloggs", "/api/residents")).json.find((x) => x.id === "alex");
  const m = r.prep.guide.material?.find((x) => x.kind === "budget") ?? { ...template("budget", { first: "Alex" }), id: "budget-0", step: 1 };
  const fill = { "2.2": "I want £20 left for my phone" }, saved = {};
  const name = "Alex - Budget sheet filled in - 2026-12-13.pdf";
  keepFilled(saved, m, fill, name);
  const data = Buffer.from(makePdf(sheetBlocks(m, { fill, first: "Alex" }), "Pathway session material.")).toString("base64");
  const res = await call("jo.bloggs", "/api/proofs", { id: "alex", name, type: "application/pdf", data, by: "Jo Bloggs" });
  assert.equal(res.status, 200, res.text);
  assert.equal(res.json.folder, "proof");
  assert.match(res.json.uploadedAt, /^\d{4}-\d{2}-\d{2}T/);
  assert.match(res.json.sha256, /^[0-9a-f]{64}$/);
  assert.ok(Buffer.from(data, "base64").toString("latin1").includes("I want £20 left for my phone".replace("£", "\xa3")));
  assert.equal(saved.live.proof[m.step], name);
});

test("server: the RSL never sees the material", async () => {
  assert.equal((await call("rhona.price", "/api/guide", { id: "alex" })).status, 403);
  assert.equal((await call("rhona.price", "/api/handout", { id: "alex" })).status, 403);
  const list = await call("rhona.price", "/api/residents");
  assert.doesNotMatch(list.text, /Budget sheet|Bill priority|material/);
});

test("the new topics and session types get their own sheets; bills stay apart from money but a pair adds the other", async () => {
  const want = { "Family and relationships": ["contactPlan"], "Community and hobbies": ["tryThings"], "Phone and online skills": ["onlineSafe"], "Home and daily living": ["homeRota"],
    "Getting around": ["journeyPlan"], "Bills and council tax": ["readBill", "bills"], "Gas and electric": ["readBill", "bills"], "Money and rent": ["budget", "bills"],
    "Education and courses": ["course", "enrol"], "Review session Mental health": ["review"], "Accompanied appointment Physical health": ["appt", "journeyPlan"] };
  for (const [area, kinds] of Object.entries(want)) assert.deepEqual(kindsFor(area), kinds, area);
  const steps = ["a", "b", "c", "d"].map((title) => ({ title }));
  assert.deepEqual((await makeMaterial({ area: "Mental health", also: "Family and relationships", steps })).map((m) => m.kind), ["coping", "goodBad", "contactPlan"]);
  // The review sheet has both signatures; the appointment sheet asks for the letter and the outcome as proof.
  assert.match(JSON.stringify(template("review")), /Resident:.*Worker:/);
  assert.match(JSON.stringify(template("appt")), /appointment letter.*Outcome letter/i);
  // No sheet carries a made-up phone number or web address: only the directory's service block can.
  for (const k of ["contactPlan", "onlineSafe", "homeRota", "journeyPlan", "readBill", "enrol", "review", "appt"]) assert.doesNotMatch(JSON.stringify(template(k)), /\d{4,}|https?:|www\.|@/, k);
});
