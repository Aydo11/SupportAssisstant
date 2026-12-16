// Runs made-up cases through the real AI with one rulebook, to compare an old and a new prompts/system.md.
// Usage: node scripts/rulebook-check.mjs <rulebook.md> <out.json> [modes, e.g. WRITE,FLAGS,AUDIT] [case ids, e.g. 1,3]
// Needs a key in .env. Fictional residents only. Prints a short check per reply; the full replies go to out.json.
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { schemas, requestFor } from "../ai.js";
import { CASES } from "./rulebook-cases.mjs";

const [file, out, modes = "WRITE,FLAGS,AUDIT", only = ""] = process.argv.slice(2);
if (!file || !out) { console.error("Usage: node scripts/rulebook-check.mjs <rulebook.md> <out.json> [modes] [case ids]"); process.exit(1); }
const env = new URL("../.env", import.meta.url);
if (existsSync(env)) process.loadEnvFile(env);
const SYSTEM = readFileSync(file, "utf8"), client = new Anthropic(), TODAY = "Wed Dec 16 2026";

async function call(mode, context) {
  const { model, effort, ...fallback } = requestFor(mode);
  const res = await client.beta.messages.parse({ model, max_tokens: 16000, ...fallback, output_config: { effort, format: betaZodOutputFormat(schemas[mode]) },
    system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: [{ type: "text", text: `MODE: ${mode}\nToday: ${TODAY}\n\n${context}` }] }] });
  return { model: res.model, usage: res.usage, stop: res.stop_reason, result: res.parsed_output };
}

const results = existsSync(out) ? JSON.parse(readFileSync(out, "utf8")) : {};
const ids = only ? only.split(",") : CASES.map((c) => c.id);
for (const c of CASES.filter((x) => ids.includes(x.id))) for (const mode of modes.split(",")) {
  const input = mode === "WRITE" ? c.write : mode === "PREPARE" ? c.prepare : `${c.context}\n\n${mode === "FLAGS" ? `CODE FLAGS:\nnone\nDRAFT NOTE:\n${c.draftText}` : `DRAFT NOTE TO AUDIT:\n${JSON.stringify(c.draft)}\nPROOF SAVED: ${c.proof}`}`;
  try { results[`${c.id}:${mode}`] = await call(mode, input); } catch (e) { results[`${c.id}:${mode}`] = { error: String(e.message) }; }
  const r = results[`${c.id}:${mode}`].result;
  console.log(c.id, mode, r ? (mode === "AUDIT" ? `${r.rag} ${r.total}` : mode === "FLAGS" ? r.flags.map((f) => f.type).join(",") : mode === "WRITE" ? `safeguarding=${r.safeguardingFlag}` : "ok") : results[`${c.id}:${mode}`].error);
  writeFileSync(out, JSON.stringify(results, null, 2));
}
