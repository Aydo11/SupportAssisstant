// The new-worker phone test (docs/new-worker-test.md): the AI is explained once, named by what it does, and fails kindly.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { aiTrouble, AI_BUSY, AI_NO_SIGNAL } from "./public/working.js";

const src = (f) => readFileSync(new URL(f, import.meta.url), "utf8");

test("when the AI is busy or broken the worker sees one kind line, never raw error text", () => {
  assert.equal(aiTrouble(Object.assign(new Error("The AI service is overloaded"), { status: 529 })), AI_BUSY);
  assert.equal(aiTrouble(Object.assign(new Error("Cannot read properties of null (reading 'dataset')"), { status: 500 })), AI_BUSY);
  assert.equal(aiTrouble(new Error("Cannot read properties of null (reading 'dataset')")), AI_BUSY); // a slip in the page itself
  assert.equal(aiTrouble(Object.assign(new Error("The AI is busy right now."), { status: 503, ai: true })), AI_BUSY);
  assert.equal(aiTrouble(Object.assign(new Error("x"), { offline: true })), AI_NO_SIGNAL);
  assert.equal(aiTrouble(new TypeError("Failed to fetch")), AI_NO_SIGNAL);
  assert.equal(aiTrouble(Object.assign(new Error("Type a few words first."), { status: 400 })), "Type a few words first."); // a plain "do this first" stays
  assert.match(AI_BUSY, /Your words are saved.*type it yourself/);
  // Every AI screen offers a way on: Try again and Type it yourself.
  assert.match(src("./public/aiui.js"), /data-retry>Try again<\/button>.*data-typeit>Type it yourself<\/button>/s);
  assert.match(src("./public/boxai.js"), /data-again>Try again<\/button><button type="button" class="btn ghost sm" data-cancel>Type it yourself<\/button>/);
  // The server: AI failures are marked, and an unexpected error never shows its raw text.
  assert.match(src("./ai.js"), /throw aiErr\(plainAiError\(e\)\)/);
  assert.doesNotMatch(src("./server.js"), /"Something went wrong\. " \+/);
});

test("the AI is explained once, in plain words, the first time a worker taps an AI button", () => {
  const ui = src("./public/aiui.js");
  for (const line of ["The AI can be wrong.", "It only uses what you tell it.", "Check every line.", "You sign it, not the AI."]) assert.ok(ui.includes(line), line);
  assert.match(ui, /AI_TRIGGERS = "\.ai-box-btn, \[data-el\], \[data-el-all\], \.asst-fab/);
  assert.match(ui, /localStorage\.setItem\(key\(\), "1"\)/); // once per worker on this device
  assert.match(src("./public/app.js"), /^aiIntroOnce\(\);/m);
});

test("each AI button says what it does: Help me write / Fix this, Write it out fully, Ask for help", () => {
  const app = src("./public/app.js"), box = src("./public/boxai.js");
  assert.match(box, /x\.value\.trim\(\) \? "Fix this" : "Help me write"/);
  assert.doesNotMatch(box, /<span>AI<\/span>/);
  assert.match(app, />Write it out fully<\/button>/);
  assert.doesNotMatch(app, />Elaborate( my answers)?<\/button>/);
  assert.match(src("./public/assistant.js"), /asst-fab-l" aria-hidden="true">Ask</);
  assert.match(src("./public/liveview.js"), /<span>Ask the assistant<\/span>/); // the user's words: the first and biggest tool
});

test("the assistant never offers an old note's quote as today's: it says the note's date", async () => {
  const { datedQuotes, oldNoteDay } = await import("./public/aicore.js");
  const notes = [{ date: "2025-11-12", text: 'Robin said "that went better than I thought". Next step: keep going.' }, { date: "2026-12-14", text: 'Robin said "fine today".' }];
  const out = datedQuotes('Last time Robin said "that went better than I thought". Today: "fine today".', notes, "2026-12-14");
  assert.equal(out, 'Last time Robin said "that went better than I thought" (from a note on 12 November 2025, not today). Today: "fine today".');
  assert.equal(datedQuotes(out, notes, "2026-12-14"), out); // never tagged twice
  assert.equal(datedQuotes('He said “that went better than I thought”', notes, "2026-12-14"), 'He said “that went better than I thought” (from a note on 12 November 2025, not today)');
  assert.equal(datedQuotes('"not in any note"', notes, "2026-12-14"), '"not in any note"');
  assert.equal(oldNoteDay("2026-12-14", "2026-12-14"), "");
  assert.match(readFileSync(new URL("./airoutes.js", import.meta.url), "utf8"), /out\.reply = datedQuotes\(out\.reply, ns, today\)/);
});

test("plain words for jargon: AI-assisted, the note check, RMS and CRM, Build plan", async () => {
  const { say, WORDS } = await import("./public/words.js");
  assert.equal(say("AI-assisted"), "Written with AI help");
  assert.match(WORDS["AI-assisted"].explain, /you signed it, so the note is yours/);
  assert.equal(say("AMBER"), "Could be better (AMBER)");
  assert.equal(say("Elaborate"), "Write it out fully");
  const app = src("./public/app.js");
  assert.doesNotMatch(app, /Note check: \$\{esc\(d\.audit\.rag\)\}|<span class="label">Elaborated<\/span>|AI-assisted, signed<|\(as in RMS\)|Summary for the CRM/);
  assert.match(app, /\$\{say\("Note check"\)\}: \$\{esc\(say\(d\.audit\.rag\)\)\}/);
  assert.doesNotMatch(src("./public/fixlist.js"), /\$\{audit\.total\}\/20/);
  const { mainAction } = await import("./public/profiletabs.js");
  assert.equal(mainAction({ roadmap: null }, { canAdd: true }).label, "Make a plan first");
});
