import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

process.env.MOCK_AI = "1"; // no API key, no real Claude calls
const { MODELS, DEFAULT_MODEL, modelFor, requestFor, costPence, costSummary, schemas, logUsage, onUsage } = await import("./ai.js");

const used = [...new Set(["server.js", "airoutes.js", "sheets.js", "ai.js", "public/guide.js", "public/material.js"].flatMap((f) => [...readFileSync(f, "utf8").matchAll(/ask(?:Ai|Fn)?\("([A-Z]+)"/g)].map((m) => m[1])))];

test("every AI job the app asks for has a model and effort in the table, and a schema", () => {
  assert.ok(used.length >= 20, `found only ${used.length} modes`);
  for (const mode of [...used, "GUIDE", "HANDOUT"]) {
    assert.ok(MODELS[mode], `${mode} has no model`);
    assert.ok(schemas[mode], `${mode} has no schema`);
    assert.match(MODELS[mode][1], /^(low|medium|high)$/);
  }
});

test("the hard, high-stakes jobs stay on Opus; tiny ones go to Haiku", () => {
  for (const m of ["WRITE", "AUDIT", "FILEAUDIT", "EDIT", "RISKDRAFT", "PLAN"]) assert.equal(modelFor(m, {}), "claude-opus-5-5", m);
  for (const m of ["WELFARE", "SORT", "COLUMNS"]) assert.equal(modelFor(m, {}), "claude-haiku-5-5", m);
  assert.equal(modelFor("ASSIST", {}), "claude-sonnet-5-5");
  assert.equal(modelFor("SOMETHING_NEW", {}), DEFAULT_MODEL);
  assert.equal(DEFAULT_MODEL, "claude-opus-5-5");
});

test("Haiku jobs send no refusal fallback; Opus and Sonnet jobs do", () => {
  for (const mode of Object.keys(MODELS)) {
    const r = requestFor(mode, {});
    if (r.model.includes("haiku")) assert.equal(r.fallbacks, undefined, mode), assert.equal(r.betas, undefined, mode);
    else assert.equal(r.fallbacks, "default", mode), assert.deepEqual(r.betas, ["server-side-fallback-2026-07-01"], mode);
  }
});

test("an admin can swap a job's model from the environment, and the fallback follows the model", () => {
  const env = { AI_MODEL_WRITE: " claude-sonnet-5-5 ", AI_MODEL_SORT: "claude-sonnet-5-5", AI_MODEL_ASK: "claude-haiku-5-5" };
  assert.equal(modelFor("WRITE", env), "claude-sonnet-5-5");
  assert.equal(requestFor("SORT", env).fallbacks, "default");
  assert.equal(requestFor("ASK", env).fallbacks, undefined);
  assert.equal(modelFor("AUDIT", env), "claude-opus-5-5", "other jobs unchanged");
  assert.equal(modelFor("WRITE", { AI_MODEL_WRITE: "" }), "claude-opus-5-5", "blank means the default");
});

test("cost in pence: per-million prices, cache reads and writes, at 0.8 £/$", () => {
  // Opus: 1M in ($4) + 1M out ($20) = $24 = £19.20 = 1920p
  assert.ok(Math.abs(costPence("claude-opus-5-5", { input_tokens: 1e6, output_tokens: 1e6 }) - 1920) < 1e-9);
  // Sonnet: 1M cache read ($0.10) + 1M cache write (1.25 x $2 = $2.50) = $2.60 = 208p
  assert.ok(Math.abs(costPence("claude-sonnet-5-5", { cache_read_input_tokens: 1e6, cache_creation_input_tokens: 1e6 }) - 208) < 1e-9);
  // Haiku: 10k in + 1k out = $0.001 + $0.0005 = $0.0015 = 0.12p
  assert.ok(Math.abs(costPence("claude-haiku-5-5", { input_tokens: 1e4, output_tokens: 1e3 }) - 0.12) < 1e-9);
  assert.equal(costPence("claude-opus-5-5", {}), 0);
  assert.ok(Math.abs(costPence("some-new-model", { output_tokens: 1e6 }) - 1600) < 1e-9, "unknown models priced as Opus");
});

test("the cost log keeps mode, model and token counts only, and the summary adds it up", () => {
  const rows = [];
  onUsage((r) => rows.push(r));
  logUsage("WRITE", "claude-opus-5-5", { input_tokens: 5000, output_tokens: 2000 });
  onUsage(() => { throw new Error("disk full"); });
  assert.doesNotThrow(() => logUsage("SORT", "claude-haiku-5-5", {}), "a broken log never breaks an AI answer");
  onUsage(() => {});
  assert.deepEqual(Object.keys(rows[0]).sort(), ["at", "cacheRead", "cacheWrite", "input", "mode", "model", "output", "pence"]);
  assert.equal(rows[0].pence, 4.8); // (5000*4 + 2000*20)/1e6 = $0.06 = 4.8p

  const now = new Date("2026-12-13T15:00:00Z");
  const log = [
    { at: "2026-12-01T10:00:00Z", mode: "WRITE", model: "claude-opus-5-5", pence: 100 }, // older than a week
    { at: "2026-12-10T10:00:00Z", mode: "WRITE", model: "claude-opus-5-5", pence: 6 },
    { at: "2026-12-13T09:00:00Z", mode: "PREPARE", model: "claude-sonnet-5-5", pence: 2 },
    { at: "2026-12-13T09:05:00Z", mode: "WRITE", model: "claude-opus-5-5", pence: 6 },
    { at: "2026-12-13T09:06:00Z", mode: "SORT", model: "claude-haiku-5-5", pence: 0.1 },
  ];
  const c = costSummary(log, now);
  assert.equal(c.today, 8.1);
  assert.equal(c.week, 14.1);
  assert.equal(c.calls, 4);
  assert.equal(c.notes, 2);
  assert.equal(c.perNote, 7.1);
  assert.deepEqual(c.models.map((m) => [m.model, m.calls, m.pence]), [["claude-opus-5-5", 2, 12], ["claude-sonnet-5-5", 1, 2], ["claude-haiku-5-5", 1, 0.1]]);
  assert.equal(costSummary([], now).perNote, null);
});
