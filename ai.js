// Claude calls for the four modes. Each returns schema-checked JSON.
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import * as z from "zod/v4";
import { readFileSync, existsSync } from "node:fs";
import { TYPES, classify, findCode, typeOf, typeName } from "./public/formtypes.js";
import { readAnswers, welfareWriteUp, WELFARE_TAPS } from "./public/welfare.js";
import { fallbackGuide, topicOf } from "./public/guide.js";
import { BLOCK_TYPES } from "./public/material.js";
import { askAbout } from "./public/voice.js";
import { readTell } from "./public/tell.js";
import { noteHeadings, tapSentences, stepSentence, crmFrom } from "./public/compile.js";
import { noteWordCount } from "./public/timeline.js";
const TYPE_KEYS = Object.keys(TYPES);

const SYSTEM = readFileSync(new URL("./prompts/system.md", import.meta.url), "utf8");
// Which model does each AI job, and how hard it thinks. Opus for the record and the checks on it, Sonnet for quick help, Haiku for tiny, frequent jobs.
// An admin can swap a job's model without a code change: AI_MODEL_WRITE=claude-sonnet-5-5 in the environment (README: "Which AI model does each job").
const OPUS = "claude-opus-5-5", SONNET = "claude-sonnet-5-5", HAIKU = "claude-haiku-5-5";
export const DEFAULT_MODEL = OPUS; // any mode missing from the table
export const MODELS = {
  // Opus: the signed record, the audit checks and anything that drafts risk or plans.
  WRITE: [OPUS, "medium"], AUDIT: [OPUS, "high"], FILEAUDIT: [OPUS, "high"], EDIT: [OPUS, "low"], RISKDRAFT: [OPUS, "medium"], PLAN: [OPUS, "medium"],
  // Sonnet: help while working; code checks each reply and the worker confirms it before it reaches the record.
  PREPARE: [SONNET, "medium"], GUIDE: [SONNET, "medium"], BUILD: [SONNET, "medium"], HANDOUT: [SONNET, "medium"], TELL: [SONNET, "medium"], ELABORATE: [SONNET, "medium"],
  STEPS: [SONNET, "medium"], ANALYSE: [SONNET, "medium"], RISKQ: [SONNET, "medium"], ASK: [SONNET, "medium"], DEBRIEF: [SONNET, "medium"],
  STUCK: [SONNET, "low"], // the worker asks for help in the middle of a visit: better than Haiku at fitting the answer to this person, still quick
  FLAGS: [SONNET, "medium"], // safeguarding is also caught by code flags and by WRITE (Opus) setting safeguardingFlag
  READDOCS: [SONNET, "medium"], // not just sorting: it copies names, dates, risk scores and plans off scanned forms, too much for Haiku
  WEEKLY: [SONNET, "low"], DIGEST: [SONNET, "low"], ASSIST: [SONNET, "low"], SEARCH: [SONNET, "low"], PAGEHELP: [SONNET, "low"], COUNCILLINES: [SONNET, "low"],
  // Haiku: short, frequent jobs whose reply code checks or a person confirms.
  WELFARE: [HAIKU, "medium"], SORT: [HAIKU, "low"], COLUMNS: [HAIKU, "low"],
  ADVISE: [HAIKU, "low"], // advice as you go in the session: a short suggestion under the instant card; code strips services, numbers and links
  DEEPEN: [HAIKU, "low"], // Write your own: turns a short request into a fuller one in the same box; the worker reads it and presses Build session
  SHEET: [HAIKU, "low"], // the resident's summary sheet (public/supportsheet.js): rewords a few short lines; code checks each one and keeps its own if one fails
  MUSE: [HAIKU, "low"], // the muse (public/muse.js): 3 short ideas or 2 coaching questions; code checks each one, the worker taps Use
};
export const modelFor = (mode, env = process.env) => env[`AI_MODEL_${mode}`]?.trim() || MODELS[mode]?.[0] || DEFAULT_MODEL;
// Server-side refusal fallback: only these models take it (Haiku 5.5 has none; an unknown override gets none rather than a 400).
const FALLBACK_OK = new Set([OPUS, SONNET, "claude-opus-5", "claude-fable-5-1", "claude-fable-5-2"]);
export function requestFor(mode, env = process.env) {
  const model = modelFor(mode, env);
  return { model, effort: MODELS[mode]?.[1] ?? "medium", ...(FALLBACK_OK.has(model) && { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" }) };
}

// Cost of one call in pence, from the API's usage counts. US$ per million tokens: [input, output, cache read]; cache writes are 1.25x input.
export const PRICES = { [OPUS]: [4, 20, 0.2], [SONNET]: [2, 10, 0.1], [HAIKU]: [0.1, 0.5, 0.01] };
export const GBP_PER_USD = 0.8;
export function costPence(model, u = {}) {
  const [i, o, r] = PRICES[model] ?? PRICES[OPUS]; // shortcut: an unknown override is priced as Opus (the dearest), so the card never under-reports
  const usd = ((u.input_tokens ?? 0) * i + (u.cache_creation_input_tokens ?? 0) * i * 1.25 + (u.cache_read_input_tokens ?? 0) * r + (u.output_tokens ?? 0) * o) / 1e6;
  return usd * GBP_PER_USD * 100;
}
// Where each real call's usage goes (server.js keeps it in the store). Mode, model and token counts only: never any tenant text.
let usageSink = () => {};
export const onUsage = (f) => { usageSink = f; };
// --demo gives demo logins and fictional data; add --real-ai to use real Claude with them (key from .env or `ant auth login`).
export const DEMO = process.argv.includes("--demo");
export const MOCK = process.env.MOCK_AI === "1" || (DEMO && !process.argv.includes("--real-ai"));
// The key lives only in a local, git-ignored .env file (or the environment), never in the code.
const ENV = new URL("./.env", import.meta.url);
if (!MOCK && existsSync(ENV)) process.loadEnvFile(ENV);
const client = MOCK ? null : new Anthropic();

const Item = z.object({ title: z.string(), why: z.string() });
// The only "AI suggests" flags the file audit may raise.
export const FLAG_CODES = ["VAGUE_NOTES", "NO_OUTCOMES", "COPY_PASTE", "RISK_NOT_IN_ASSESSMENT", "MISSED_DISCLOSURE", "RISK_SCORE_MISMATCH", "RECORDS_CONFLICT"];

// One block of a session material sheet. Rows of tables are never asked for: code fills them from the file.
const MAT_BLOCK = z.object({ type: z.enum(BLOCK_TYPES), heading: z.string(), items: z.array(z.string()), cols: z.array(z.string()), text: z.string() });
export const schemas = {
  PLAN: z.object({
    weeks: z.array(z.object({ week: z.number(), title: z.string(), outcome: z.string(), risk: z.string(), proof: z.string() })),
    gaps: z.array(z.string()),
  }),
  PREPARE: z.object({
    proofToCollect: z.array(z.string()),
    whereNow: z.string(),
    plannedOutcome: z.string(),
    mainFocus: z.string(),
    checkIns: z.array(z.string()),
    whyThisFocus: z.string(),
    questions: z.array(z.object({ text: z.string(), forRisk: z.string() })),
    before: z.array(Item),
    bring: z.array(Item),
    after: z.array(Item),
  }),
  WRITE: z.object({
    sections: z.array(z.object({ heading: z.string(), text: z.string(), source: z.enum(["worker", "resident", "both", "plan"]) })),
    nextStep: z.string(),
    crmSummary: z.string(),
    rmsDetails: z.string(),
    suggestedSteps: z.array(z.object({ text: z.string(), due: z.string(), who: z.string(), whoKind: z.enum(["worker", "resident", "agency"]), basis: z.string() })),
    questionsBeforeApproval: z.array(z.string()),
    safeguardingFlag: z.boolean(),
    safeguardingMessage: z.string(),
  }),
  AUDIT: z.object({
    scores: z.object({ riskAssessed: z.number(), personCentred: z.number(), supportDelivered: z.number(), outcomeBased: z.number(), honestRecords: z.number() }),
    total: z.number(),
    rag: z.enum(["GREEN", "AMBER", "RED"]),
    fixBeforeApproval: z.array(z.string()),
    goodPractice: z.array(z.string()),
  }),
  FILEAUDIT: z.object({
    headline: z.string(),
    profile: z.string(),
    conclusion: z.string(),
    records: z.string(),
    documents: z.array(z.object({ name: z.string(), date: z.string(), status: z.enum(["OK", "Issues", "Unreliable", "Missing", "Copied", "Not done", "Gap"]), note: z.string() })),
    findings: z.array(z.object({ severity: z.enum(["Critical", "High", "Medium"]), title: z.string(), detail: z.string(), evidence: z.string(), source: z.string() })),
    scores: z.object(Object.fromEntries(["riskAssessed", "personCentred", "supportDelivered", "outcomeBased", "honestRecords"].map((k) => [k, z.object({ score: z.number(), why: z.string() })]))),
    autoRed: z.string(),
    riskReview: z.array(z.object({ risk: z.string(), history: z.string(), notesShow: z.string(), status: z.enum(["Linked", "Partly", "GAP"]), journeyNow: z.number(), journeyTarget: z.number(), nextStep: z.string(), proofToKeep: z.string() })),
    quarters: z.array(z.object({ quarter: z.string(), summary: z.string(), results: z.string(), outcomeNotes: z.array(z.string()), rag: z.enum(["GREEN", "AMBER", "RED"]) })),
    working: z.array(z.string()),
    actions: z.array(z.object({ who: z.enum(["worker", "manager"]), due: z.string(), text: z.string() })),
    decisions: z.array(z.string()),
    conversations: z.array(z.object({ with: z.string(), about: z.string(), questions: z.array(z.string()) })),
    fixes: z.array(z.object({ where: z.string(), problem: z.string(), todo: z.string() })),
    rewrites: z.array(z.object({ source: z.string(), original: z.string(), rewrite: z.string() })),
    flags: z.array(z.object({ code: z.enum(FLAG_CODES), detail: z.string(), source: z.string() })),
  }),
  WELFARE: z.object({ line: z.string() }),
  // Advice as you go (public/advice.js cleanAiAdvice keeps 1 or 2 of each and drops any service, number or link).
  // deeper: the muse's next-question idea from the same call (public/muse.js cleanSparks), so the live session never makes a second one.
  ADVISE: z.object({ why: z.string(), askNow: z.array(z.string()), doNow: z.array(z.string()), safeguarding: z.boolean(), deeper: z.array(z.object({ text: z.string(), because: z.string(), insert: z.string() })) }),
  // The muse: sparks (ideas with a "because" line and the box they fit) or, for Think it through, coaching questions.
  DEEPEN: z.object({ text: z.string() }),
  SHEET: z.object({ cards: z.array(z.object({ key: z.string(), line: z.string() })), results: z.array(z.object({ id: z.string(), line: z.string() })), reminders: z.array(z.object({ id: z.string(), line: z.string() })) }),
  MUSE: z.object({ sparks: z.array(z.object({ kind: z.string(), text: z.string(), because: z.string(), box: z.string(), insert: z.string() })), questions: z.array(z.string()) }),
  // "Tell me about the visit": the worker's own account read into the write-up boxes. "" / [] / null for anything not said. Code checks it (public/tell.js).
  TELL: z.object({ contactKind: z.enum(["session", "welfare", "phone", "missed", "noaccess"]), mode: z.string(), where: z.string(), minutes: z.number().nullable(), start: z.string(),
    did: z.string(), residentDid: z.string(), outcome: z.string(), quotes: z.array(z.string()), presented: z.array(z.string()), safeguarding: z.enum(["", "none", "concern"]), safeguardingNote: z.string(),
    nextSteps: z.array(z.object({ text: z.string(), who: z.string(), due: z.string() })), home: z.string(),
    answers: z.array(z.object({ q: z.number(), text: z.string() })), timeOn: z.array(z.object({ what: z.string(), mins: z.number() })) }),
  ELABORATE: z.object({ text: z.string(), questions: z.array(z.string()) }),
  STEPS: z.object({ suggestedSteps: z.array(z.object({ text: z.string(), due: z.string(), who: z.string(), whoKind: z.enum(["worker", "resident", "agency"]), basis: z.string() })) }),
  ANALYSE: z.object({
    worked: z.array(z.object({ area: z.string(), kind: z.enum(["risk", "goal"]), moved: z.enum(["better", "same", "worse", "unclear"]), evidence: z.string(), source: z.string() })),
    achieved: z.array(z.object({ text: z.string(), proof: z.string(), source: z.string() })),
    openActions: z.array(z.object({ text: z.string(), due: z.string(), who: z.string(), source: z.string() })),
    journey: z.array(z.object({ risk: z.string(), now: z.number(), suggested: z.number(), why: z.string(), source: z.string() })),
    concerns: z.array(z.object({ text: z.string(), source: z.string() })),
    nextFocus: z.string(),
    questions: z.array(z.object({ text: z.string(), forRisk: z.string() })),
  }),
  // With a KIND it is session material (public/material.js): the template's blocks reworded, same types in the same order; sections stay [].
  HANDOUT: z.object({ kind: z.string(), title: z.string(), intro: z.string(), sections: z.array(z.object({ heading: z.string(), lines: z.array(z.string()) })), blocks: z.array(MAT_BLOCK),
    translation: z.object({ language: z.string(), title: z.string(), intro: z.string(), sections: z.array(z.object({ heading: z.string(), lines: z.array(z.string()) })), blocks: z.array(MAT_BLOCK) }) }),
  // Write your own (public/custombuild.js checks it): a session built from the worker's words. Catalogue items by id only.
  BUILD: z.object({ title: z.string(), risk: z.string(), goal: z.string(), suggest: z.string(), questions: z.array(z.string()),
    steps: z.array(z.object({ stage: z.enum(["checkin", "focus", "next"]), title: z.string(), say: z.string(), do: z.string(), together: z.array(z.string()), ifNo: z.string(), tips: z.array(z.string()), show: z.string(), done: z.string() })),
    materials: z.array(z.string()), activities: z.array(z.string()), videos: z.array(z.string()),
    sheet: z.object({ title: z.string(), intro: z.string(), steps: z.array(z.string()), questions: z.array(z.string()), bring: z.array(z.string()) }), nextSteps: z.array(z.string()) }),
  // Session guide (public/guide.js checks it): steps and wording only. Services by directory id, never a name, number or link of its own.
  GUIDE: z.object({ before: z.array(z.string()), bring: z.array(z.string()),
    steps: z.array(z.object({ title: z.string(), say: z.string(), do: z.string(), together: z.array(z.string()), expect: z.string(), ifNo: z.string(), tips: z.array(z.string()), show: z.string(), showOther: z.string(), done: z.string(), serviceId: z.string(), why: z.string(), facts: z.array(z.string()) })),
    questions: z.array(z.string()), capture: z.string(), expect: z.array(z.string()), problems: z.array(z.string()), proof: z.array(z.string()),
    services: z.array(z.object({ id: z.string(), why: z.string() })) }),
  SORT: z.object({ residentName: z.string(), folder: z.enum(TYPE_KEYS), code: z.string(), docType: z.string(), docDate: z.string(), reason: z.string(), warnings: z.array(z.string()) }),
  READDOCS: z.object({
    personName: z.string(),
    age: z.number().nullable(),
    moveIn: z.string(),
    needs: z.string(),
    documents: z.array(z.object({ file: z.string(), type: z.enum(TYPE_KEYS), code: z.string(), title: z.string(), personName: z.string(), date: z.string(), signed: z.boolean(), concerns: z.array(z.string()) })),
    risks: z.array(z.object({ name: z.string(), score: z.number().nullable(), original: z.string(), plan: z.string(), source: z.string() })),
    goals: z.array(z.object({ text: z.string(), risk: z.string(), source: z.string() })),
    summary: z.string(),
    sources: z.object({ personName: z.string(), age: z.string(), moveIn: z.string(), needs: z.string(), summary: z.string() }),
  }),
  // AI-first modes. Code checks every reply before anything is shown or saved (see public/aicore.js).
  FLAGS: z.object({ flags: z.array(z.object({ type: z.enum(["safeguarding", "wellbeing", "accuracy", "compliance", "tip"]), quote: z.string(), reason: z.string() })) }),
  EDIT: z.object({ changes: z.array(z.object({ section: z.string(), before: z.string(), after: z.string(), why: z.string() })), cannotDo: z.string() }),
  SEARCH: z.object({
    kind: z.enum(["resident", "note", "proof", "flag"]), resident: z.string(), property: z.string(), worker: z.string(),
    words: z.array(z.string()), without: z.array(z.string()), from: z.string(), to: z.string(), late: z.boolean(),
    flagType: z.enum(["any", "safeguarding", "compliance", "tip"]), flagStatus: z.enum(["any", "open", "resolved"]), latest: z.boolean(), explain: z.string(),
  }),
  ASK: z.object({ known: z.boolean(), answer: z.string(), sources: z.array(z.object({ noteId: z.string(), quote: z.string() })) }),
  // The assistant chat: only works out what is being asked. Code (or ASK, SEARCH, PREPARE) then answers from the file.
  STUCK: z.object({ why: z.string(), askNow: z.array(z.string()), doNow: z.array(z.string()), ifNot: z.string(), safeguarding: z.boolean() }),
  DEBRIEF: z.object({ seen: z.string(), next: z.array(z.object({ do: z.string(), say: z.string() })), ifHard: z.string(), forYou: z.string(), safeguarding: z.boolean() }),
  ASSIST: z.object({ intent: z.enum(["prepare", "last", "debrief", "overdue", "changes", "unseen", "riskgaps", "riskcheck", "caseload", "find", "todo", "open", "rephrase", "change", "material", "ask", "here", "howto", "rule"]), resident: z.string(), worker: z.string(), task: z.string(),
    // Page help: which rule a "rule" question is about ("" otherwise).
    topic: z.enum(["", "sign", "red", "proof", "late"]),
    // For "change": what kind of edit, with the details in the worker's own words. Code turns it into a proposal the worker must Apply.
    what: z.enum(["box", "note", "late-entry", "file-folder", "file-link", "file-rename", "task-add", "task-done", "task-date", "profile", "risk-score", "sign", "welfare", "plan-swap", "plan-new", "other"]),
    // For what "welfare": how they presented and the safeguarding check, only as the worker said them ("" when not said).
    presented: z.enum(["", "Doing well", "OK", "Struggling", "Not well"]), safeguarding: z.enum(["", "none", "concern"]), concern: z.string(),
    // Also for "welfare": any welfare check taps the worker named, word for word from the tap lists (public/welfare.js), e.g. "Calm", "Eating well". [] when none.
    taps: z.array(z.string()),
    file: z.string(), folder: z.string(), date: z.string(), text: z.string(), reason: z.string() }),
  DIGEST: z.object({ summary: z.string(), priorities: z.array(z.string()) }),
  // Page help: the FACTS code worked out, said in 2 to 4 short plain lines (code falls back to the facts if this fails).
  PAGEHELP: z.object({ lines: z.array(z.string()) }),
  // Guided risk assessment (public/riskq.js): extra phase 2 questions, then the draft forms. Code checks every line (checkDraft).
  RISKQ: z.object({ questions: z.array(z.object({ area: z.string(), text: z.string() })) }),
  RISKDRAFT: z.object({
    risks: z.array(z.object({ area: z.string(), why: z.string(), from: z.array(z.string()), plan: z.string(), planFrom: z.array(z.string()) })),
    needs: z.array(z.object({ area: z.string(), text: z.string(), from: z.array(z.string()) })),
    goals: z.array(z.object({ area: z.string(), text: z.string(), words: z.string(), from: z.array(z.string()) })),
  }),
  WEEKLY: z.object({ wentWell: z.array(z.string()), nextWeek: z.array(z.string()) }),
  // Spreadsheet import: which Pathway field each unplaced column holds. Code keeps only valid, unused fields (sheetimport.js).
  COLUMNS: z.object({ matches: z.array(z.object({ column: z.number(), field: z.string() })) }),
  // Council list lines no rule could match: read into parts only. Code does the matching; a person confirms (councillist.js).
  COUNCILLINES: z.object({ lines: z.array(z.object({ n: z.number(), name: z.string(), dob: z.string(), ref: z.string(), address: z.string() })) }),
};

// A worry was raised on this visit: whatever the AI says, nothing is called better and no risk score is suggested lower that day.
export const holdLower = (a, note) => (note?.safeguarding !== "concern" || !a?.result ? a : { ...a, result: { ...a.result,
  concerns: a.result.concerns?.length ? a.result.concerns : [{ text: "A worry was raised on this visit.", source: "Note: Safeguarding" }],
  worked: (a.result.worked ?? []).map((x) => (x.moved === "better" ? { ...x, moved: "unclear" } : x)),
  journey: (a.result.journey ?? []).map((x) => (x.suggested < x.now ? { ...x, suggested: x.now, why: "A worry was raised on this visit, so a lower score is not suggested. Talk to your manager first." } : x)) } });

// After signing: never throws, so a failed analysis can never block or undo the signed note.
export async function analyse(context, askFn = ask) {
  const meta = { at: new Date().toISOString(), by: "AI", model: MOCK ? "demo mock" : modelFor("ANALYSE") };
  try { return { ...meta, result: await askFn("ANALYSE", context) }; } catch (e) { return { ...meta, failed: true, error: String(e?.message ?? e) }; }
}

// FILEAUDIT's schema is too big for a strict output grammar (the API answers 400 "compiled grammar is too large"),
// so it asks for the JSON in words and readJson checks it against the same schema.
const LOOSE = new Set(["FILEAUDIT"]);
export function readJson(text, schema) {
  const body = String(text ?? "").trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
  let data;
  try { data = JSON.parse(body.slice(body.indexOf("{"), body.lastIndexOf("}") + 1)); } catch { data = undefined; }
  const ok = schema.safeParse(data);
  if (!ok.success) throw aiErr("The AI's answer came back muddled. Your words are saved. Try again, or type it yourself.");
  return ok.data;
}

// files: [{ type: "application/pdf" | "image/png" | "image/jpeg", data: base64 }], sent before the text.
// Workers see a plain sentence, never the raw API error.
// No file in Proofs yet: the note must not say proof is saved, even when the worker's recap said so (audit 3.10).
export const notSavedYet = (text) => String(text ?? "")
  .replace(/\(([^()]*?) saved (?:to|in) proofs?\)/gi, "($1: still to be saved to Proofs, not saved yet)")
  .replace(/\b(and )?saved (a |the )?([\w ]{1,40}?) (?:to|in) proofs?\b/gi, (_, and, a, what) => `${and ?? ""}${a ?? ""}${what} is still to be saved to Proofs (not saved yet)`)
  .replace(/\b(?:is|was|are|were) saved (?:to|in) proofs?\b/gi, "is still to be saved to Proofs (not saved yet)");
export function plainAiError(e) {
  const m = String(e?.message ?? ""), st = e?.status;
  if (/credit balance/i.test(m)) return "The AI is not available right now: the AI account needs more credit. Your work is saved. Tell your admin, or carry on without the AI.";
  if (/abort|timed? ?out/i.test(m)) return "The AI is taking too long. Your work is saved. Try again, or carry on without the AI.";
  if (st === 401 || st === 403) return "The AI is not set up correctly. Your work is saved. Tell your admin.";
  if (st === 429 || st === 529 || st >= 500) return "The AI is busy right now. Your work is saved. Please try again in a minute.";
  return "The AI could not answer. Your work is saved. Please try again.";
}

// An AI failure: status 503 and ai, so the screen shows the kind "busy" message with Try again and Type it yourself.
export const aiErr = (message) => Object.assign(new Error(message), { status: 503, extra: { ai: true } });
// The longest a worker waits for one answer, retries included, in seconds. After it the screen offers another way on.
const WAIT = { WRITE: 90, AUDIT: 90, EDIT: 90, FILEAUDIT: 300, PLAN: 300, RISKDRAFT: 300, READDOCS: 300 };
export async function ask(mode, context, files = []) {
  if (MOCK && process.env.MOCK_AI_DOWN && existsSync(process.env.MOCK_AI_DOWN)) throw aiErr(plainAiError({ status: 503 })); // tests only: the pretend AI is down while this file exists
  if (MOCK) return mocks[mode](context, files);
  const docs = files.map((f) => ({ type: f.type === "application/pdf" ? "document" : "image", source: { type: "base64", media_type: f.type, data: f.data } }));
  const loose = LOOSE.has(mode);
  const { model, effort, ...fallback } = requestFor(mode);
  const params = {
    model,
    max_tokens: loose ? 32000 : 16000,
    ...fallback,
    output_config: { effort, ...(!loose && { format: betaZodOutputFormat(schemas[mode]) }) },
    system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: [...docs, { type: "text", text: `MODE: ${mode}\nToday: ${new Date().toDateString()}\n\n${context}${loose ? `\n\nReply with only one JSON object, no other text, matching this JSON Schema:\n${JSON.stringify(z.toJSONSchema(schemas[mode]))}` : ""}` }] }],
  };
  // The long file audit streams: the SDK refuses a request that may take over 10 minutes without it.
  let res;
  const opts = { signal: AbortSignal.timeout(+process.env.AI_WAIT_MS || (WAIT[mode] ?? 45) * 1000) }; // AI_WAIT_MS: tests only
  try { res = loose ? await client.beta.messages.stream(params, opts).finalMessage() : await client.beta.messages.parse(params, opts); }
  catch (e) { console.error(e); throw aiErr(plainAiError(e)); }
  logUsage(mode, res.model ?? model, res.usage);
  if (res.stop_reason === "refusal") throw aiErr("The AI would not do this one. Your words are saved: type it yourself, or check with your manager.");
  if (loose) return readJson(res.content.filter((c) => c.type === "text").map((c) => c.text).join(""), schemas[mode]);
  if (!res.parsed_output) throw aiErr("The AI's answer came back muddled. Your words are saved. Try again, or type it yourself.");
  return res.parsed_output;
}

export function logUsage(mode, model, u = {}) {
  try {
    usageSink({ at: new Date().toISOString(), mode, model, input: u.input_tokens ?? 0, output: u.output_tokens ?? 0, cacheRead: u.cache_read_input_tokens ?? 0, cacheWrite: u.cache_creation_input_tokens ?? 0, pence: Math.round(costPence(model, u) * 1000) / 1000 });
  } catch (e) { console.error("AI cost log:", e); } // the log must never break an AI answer
}

// The AI costs card: today, the last 7 days, per session note (all AI spend ÷ notes written) and by model.
export function costSummary(log = [], now = new Date()) {
  const day = now.toISOString().slice(0, 10), weekAgo = new Date(now - 7 * 864e5).toISOString();
  const sum = (rows) => Math.round(rows.reduce((a, x) => a + (x.pence ?? 0), 0) * 10) / 10;
  const week = log.filter((x) => x.at >= weekAgo), notes = week.filter((x) => x.mode === "WRITE").length;
  const models = [...new Set(week.map((x) => x.model))].map((m) => ({ model: m, calls: week.filter((x) => x.model === m).length, pence: sum(week.filter((x) => x.model === m)) })).sort((a, b) => b.pence - a.pence);
  return { today: sum(log.filter((x) => x.at.startsWith(day))), week: sum(week), calls: week.length, notes, perNote: notes ? Math.round((sum(week) / notes) * 10) / 10 : null, models, logged: log.length };
}

// The AI is down and the worker chose "Write it without the AI": the same note parts, filled by code from what was typed and tapped.
// Nothing is added, reworded or suggested.
export const plainNote = (input) => ({ ...mocks.WRITE(input), nextStep: "", suggestedSteps: [] });

// The full note (rmsDetails) has a word cap. Over it: one more try that cuts, keeping every fact; never padded.
export async function writeNote(input, max, askFn = ask) {
  const words = noteWordCount; // headings, dates and times don't count
  const note = await askFn("WRITE", input);
  const n = words(note.rmsDetails);
  if (n <= max) return note;
  const again = await askFn("WRITE", `${input}\n\nTOO LONG: your rmsDetails had ${n} words. Write everything again with rmsDetails at most ${max} words (not counting the paragraph headings, dates and times): keep every fact and the resident's words exactly, and cut repeats, filler and restated labels first.`);
  return words(again.rmsDetails) < n ? again : note;
}

// Demo long RMS note: fictional, built only from facts in the request, so it passes the code checks.
const longDate = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
// Demo: the "about the visit" lines the worker gave, as sentences ("" when the session had none).
const visitLines = (ctx) => {
  const get = (k) => ctx.match(new RegExp(`^${k}: (.*)$`, "m"))?.[1] ?? "";
  const about = get("ABOUT THE VISIT");
  if (!about) return null;
  return { about, presented: get("HOW THE RESIDENT PRESENTED \\(worker's observation\\)"), home: get("ROOM OR HOME"), sg: get("SAFEGUARDING CHECK"), time: get("TIME ON EACH ACTIVITY"), did: get("WHAT THE RESIDENT DID THEMSELVES"), barriers: get("BARRIERS") };
};
// Demo next steps: built only from what the worker and resident typed, with no date (the server marks it "suggested date â€” confirm").
function mockSteps(ctx) {
  const name = ctx.match(/RESIDENT: (\w+)/)?.[1] ?? "The resident", worker = ctx.match(/Worker: ([^.\n]+)\./)?.[1] ?? "";
  const outcome = ctx.match(/^WHAT CAME OUT OF IT \(worker\): ([^\n]*)/m)?.[1], words = ctx.match(/^RESIDENT'S OWN WORDS \(quote exactly\): "(.*)"$/m)?.[1];
  const did = ctx.match(/^WHAT WE DID \(worker\): ([^.\n]{6,80})/m)?.[1]?.trim().replace(/^./, (c) => c.toLowerCase()); // first sentence of What we did
  return [
    ...(outcome ? [{ text: `Check with ${name} how this went: ${outcome}`, due: "", who: worker, whoKind: "worker", basis: outcome }] : []),
    ...(words ? [{ text: `${name} to bring any letters about this to the next session`, due: "", who: name, whoKind: "resident", basis: words }] : []),
    ...(did && !/didn['’]?t want|did not want|said no|refus/i.test(did) ? [{ text: `Carry on together at the next session: ${did}`, due: "", who: `${name} and ${worker}`, whoKind: "resident", basis: did }] : []),
  ];
}
// A concern raised in the app (POST /api/concern) on the session day: the one thing the note may say was done about it.
// Nothing else is assumed (never "followed the safeguarding procedure"). flags: the resident's flags; date: YYYY-MM-DD.
// note: what the write-up says about it. More than was sent: the line says so, so the note never claims the manager was told the rest.
export const concernSent = (flags = [], date = "", ukDay = (t) => String(t).slice(0, 10), ukTime = (t) => String(t).slice(11, 16), note = "") => {
  const f = (flags ?? []).filter((x) => x.source === "concern" && ukDay(x.at) === date);
  const flat = (t) => String(t ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim(), more = f.length && !flat(f.map((x) => x.text).join(" ")).includes(flat(note));
  return f.length ? ` ${more ? "First sent" : "Sent"} to the manager in the app by ${f[0].by} at ${ukTime(f[0].at)}.${more ? " Some of what is written here was added after that." : ""}` : "";
};
// Plain sentences for the demo note: no list dashes, no internal labels.
const noDot = (s) => String(s).trim().replace(/[.\s]+$/, "");
export const didWords = (sum) => { const items = String(sum ?? "").split(/(?:^|\s)-\s+/).map(noDot).filter(Boolean);
  if (!items.length) return "We [NOT GIVEN].";
  const parts = items.map((x, i) => (i === 0 ? x.replace(/^we\s+/i, "") : x).replace(/^./, (c) => c.toLowerCase()));
  return `We ${parts.length < 2 ? parts[0] : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`}.`; };
const followWords = (f) => { const m = String(f).match(/^(.*?):\s*(open|done|dropped)\b(.*)$/i); if (!m) return noDot(f);
  return `${noDot(m[1]).replace(/^./, (c) => c.toLowerCase())} (${{ open: "still to do", done: "done", dropped: "dropped" }[m[2].toLowerCase()]}${noDot(m[3].replace(/^,\s*/, "")) ? `: ${noDot(m[3].replace(/^,\s*/, ""))}` : ""})`; };
export const focusWords = (line, name) => { const [title, ...rest] = String(line).split(/\.\s+/), why = rest.join(". ");
  const how = /\(Write your own\)/.test(why) ? `the worker wrote it in their own words${/the resident's choice/.test(why) ? ` with ${name}` : ""}` : /chose it \(the resident's choice\)/.test(why) ? `${name} chose it` : /^Picked from/.test(why) ? "it came from the support plan" : /didn't mind/.test(why) ? `the worker chose it as ${name} didn't mind` : "";
  return `Today's focus was ${noDot(title).replace(/^./, (c) => c.toLowerCase())}${how ? `; ${how}` : ""}.`; };
// Demo full note (rmsDetails): the compiled note in its 11 parts (public/compile.js), every fact in the input, taps as sentences,
// nothing added. Short input makes a short note; a part with nothing to say is left out.
function mockRms(ctx) {
  const get = (k) => ctx.match(new RegExp(`^${k}: (.*)$`, "m"))?.[1] ?? "";
  const name = ctx.match(/RESIDENT: (\w+)/)?.[1] ?? "The resident", worker = ctx.match(/Worker: ([^.\n]+)\./)?.[1] ?? "the worker";
  const mode = { "Phone call": "by phone", "Video call": "by video call", "By Phone": "by phone", Video: "by video call" }[ctx.match(/^SESSION: [^,]*, ([^.]+)\./m)?.[1]] ?? "face to face";
  const goals = get("SUPPORT PLAN GOALS WORKED ON"), proof = get("PROOF SAVED"), follow = get("FOLLOW-UP FROM LAST TIME"), day = longDate(get("SESSION DATE"));
  const steps = get("AGREED NEXT STEPS").split("; ").map((x) => x.match(/^(.+?) by (\d{4}-\d{2}-\d{2}), (.+?)(?: \[idea: (.+)\])?$/)).filter(Boolean)
    .map((m) => stepSentence({ text: m[1], when: longDate(m[2]), who: m[3], idea: m[4] }));
  const lc = (s) => (s.startsWith(name) ? s : s.charAt(0).toLowerCase() + s.slice(1)), dot = (s) => s.replace(/\s*$/, "").replace(/([^.!?"])$/, "$1.");
  const given = (x) => x && !/NOT GIVEN/.test(x) ? x : "";
  const v = visitLines(ctx), sum = ctx.match(/^WORKER SUMMARY:\n([^\n]*)/m)?.[1] ?? "", outcome = get("WHAT CAME OUT OF IT \\(worker\\)");
  const answers = [...ctx.matchAll(/^Q\d+: (.*)\nRESIDENT ANSWER \(as typed\): (.+)$/gm)].filter((m) => m[2].trim()).map((m) => `We talked about: ${m[1].replace(/["“”]/g, "").trim().replace(/([^?])$/, "$1?")} ${name}'s answer: ${dot(m[2].trim())}`); // the question unquoted: quotes are for the resident's words only
  const extra = (get("WORKER'S ANSWERS TO EARLIER QUESTIONS \\(facts, in the worker's words\\)").split(" | ").filter(Boolean)).filter((x) => x.includes(" Answer: ")).map((x) => dot((x.split(" Answer: ")[1] ?? "").replace(/^./, (c) => c.toUpperCase())));
  const well = get("WHAT'S GOING WELL \\(resident's words, quote exactly\\)"), felt = get("HOW THE RESIDENT FELT IT WENT"), material = get("MATERIAL USED"), words = ctx.match(/^RESIDENT'S OWN WORDS \(quote exactly\): "(.*)"$/m)?.[1] ?? "";
  const notGiven = ctx.match(/^RESIDENT'S OWN WORDS: none: (.*?) \(say so/m)?.[1] ?? "", stepsDone = get("STEP RESULTS \\(the worker's taps; each means only what it says\\)"); // said plainly: never a quote
  const [H1, H2, H3, H4, H5, H6, H7, H8, H9, H10, H11] = noteHeadings(name);
  const sg = v ? (/^CONCERN RAISED: /.test(v.sg) ? `A safeguarding concern was raised: ${dot(v.sg.replace(/^CONCERN RAISED: /, ""))}` : `No safeguarding concerns today.`) : "";
  return [
    `${H1}: We worked on ${get("RISKS WORKED ON \\(risk assessment\\)") || "[NOT GIVEN]"}${(([, c]) => (c ? ` on the risk assessment (${c})` : ""))(get("FORM CODES").match(/\b([A-Z]+-?\d+) = Risk assessment/) ?? [])}${given(goals) ? `, which links to ${name}'s support plan goal: ${lc(goals)}` : ""}.${follow && follow !== "none" ? ` We started from what was agreed last time: ${follow.split("; ").map(followWords).join("; ")}.` : ""}${get("FOCUS CHOSEN") ? ` ${focusWords(get("FOCUS CHOSEN"), name)}` : ""}`,
    `${H2}: On ${day}, ${name} and ${worker} met ${mode}${get("START") && !v ? ` at ${get("START")}` : ""}.${v ? ` The session ${v.about.replace(/^started/, "started at").replace(/\.$/, "")}. ${tapSentences({ first: name, presented: v.presented.split("; "), home: given(v.home) })} Time was spent as follows: ${v.time}.` : ""}`,
    `${H3}: ${didWords(sum)}${stepsDone ? ` Steps: ${dot(stepsDone)}` : ""}${material ? ` We filled in the ${material} together.` : ""}${extra.length ? ` ${extra.join(" ")}` : ""}`,
    v && given(v.did) ? `${H4}: ${dot(v.did.replace(/^./, (c) => c.toUpperCase()))}` : "",
    `${H5}: ${dot(outcome || "[NOT GIVEN]")} ${proof === "none" ? "No proof was saved, so this is recorded as talk only until the next step produces some." : `Proof on file: ${dot(proof)}`}`,
    `${H6}: ${notGiven ? `${dot(notGiven)}` : `${name} said: "${words}"`}${answers.length ? ` ${answers.join(" ")}` : ""}`,
    well ? `${H7}: ${name} said: "${well}"` : "",
    felt ? `${H8}: ${((pick, rest) => `${name} said today felt ${pick.toLowerCase()}${rest ? `: ${rest}` : "."}`)(felt.split(", ")[0], felt.split(", ").slice(1).join(", "))}` : "",
    sg ? `${H9}: ${sg}` : "",
    v && given(v.barriers) ? `${H10}: ${dot(v.barriers.replace(/^./, (c) => c.toUpperCase()))}` : "",
    `${H11}: ${steps.join(" ") || "[NOT GIVEN]"}`,
  ].filter(Boolean).join("\n\n");
}
// Demo reader: reads the words inside an uncompressed PDF (the made-up forms in fixtures/forms), so the type comes from the content.
// Photos and other PDFs have no readable words here, so the demo falls back to the file name.
export const textOf = (f) => (f?.type === "application/pdf" ? [...Buffer.from(String(f.data ?? ""), "base64").toString("latin1").matchAll(/\(((?:\\.|[^\\)])*)\)\s*Tj/g)].map((m) => m[1].replace(/\\(.)/g, "$1")).join("\n") : "");
const guessType = (text, name) => { const t = classify(text || name); return t !== "proof" ? t : typeOf(findCode(String(name).toUpperCase())) ?? "proof"; };
const line = (t, k) => t.match(new RegExp(`^${k}:\\s*(.+)$`, "im"))?.[1].trim() ?? "";
const iso = (t, k) => line(t, k).match(/\d{4}-\d{2}-\d{2}/)?.[0] ?? "";
function readText(files, texts) {
  const docs = files.map((f, i) => {
    const t = texts[i], type = guessType(t, f.name), code = findCode(t) || findCode(String(f.name).toUpperCase());
    return { file: f.name, type, code, title: t.split("\n")[0] ?? "", personName: line(t, "Name"), date: iso(t, "Date"), signed: /^signed:\s*(yes|y)\b/im.test(t), concerns: [], t };
  });
  const of = (type) => docs.filter((d) => d.type === type), src = (d, p = 1) => `${d.code || typeName(d.type)}, p.${p}`;
  const needs = of("needs")[0], first = needs ?? docs[0];
  const age = Number(line(needs?.t ?? "", "Age")) || null;
  return {
    personName: first?.personName ?? "", age, moveIn: iso(needs?.t ?? "", "Move-in"), needs: line(needs?.t ?? "", "Needs"),
    documents: docs.map(({ t, ...d }) => d),
    risks: of("risk").flatMap((d) => [...d.t.matchAll(/^Risk:\s*(.+?)\s*\|\s*Score:\s*([^|\n]+?)\s*(?:\|\s*Plan:\s*(.*))?$/gim)].map(([, name, original, plan]) => ({ name, score: null, original, plan: (plan ?? "").trim(), source: src(d) }))),
    goals: of("plan").flatMap((d) => [...d.t.matchAll(/^Goal:\s*(.+?)(?:\s*\|\s*Risk:\s*(.*))?$/gim)].map(([, text, risk]) => ({ text, risk: (risk ?? "").trim(), source: src(d) }))),
    summary: `[Mock] Read from ${docs.map((d) => d.code || typeName(d.type)).join(", ")}.`,
    sources: { personName: first ? src(first) : "", age: age ? src(needs) : "", moveIn: needs && iso(needs.t, "Move-in") ? src(needs) : "", needs: needs && line(needs.t, "Needs") ? src(needs) : "", summary: docs.map((d) => d.code || typeName(d.type)).join(" and ") },
  };
}
// A new resident's forms with no readable words: typed from the file names, and a risk assessment whose file name says "other" is someone else's.
function mockIntake(files) {
  const kinds = files.map((f) => ({ type: guessType("", f.name), code: findCode(String(f.name).toUpperCase()), file: f.name }));
  const has = (k) => kinds.some((x) => x.type === k), formDate = new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10);
  const src = (k, p) => `${kinds.find((x) => x.type === k)?.code || typeName(k)}, p.${p}`;
  return {
    personName: "Casey Example", age: has("needs") ? 23 : null, moveIn: has("needs") ? formDate : "",
    needs: has("needs") ? "Casey left care at 18 and has had two short tenancies end over rent arrears. Wants help with budgeting, to see a GP about low mood, and to get back into college." : "",
    documents: kinds.map(({ type, code, file }) => ({ file, type, code, title: typeName(type), personName: type === "risk" && /other|wrong/i.test(file) ? "Jordan Sample" : "Casey Example", date: formDate, signed: type !== "plan", concerns: [] })),
    risks: has("risk") ? [
      { name: "Money and rent", score: 7, original: "", plan: "Weekly budget check with key worker; set up rent by direct debit.", source: src("risk", 2) },
      { name: "Mental health", score: 6, original: "", plan: "", source: src("risk", 2) },
      { name: "Education and training", score: 4, original: "", plan: "", source: src("risk", 3) },
      { name: "Isolation", score: 3, original: "", plan: "", source: src("risk", 3) },
    ] : [],
    goals: has("plan") ? [
      { text: "Pay rent on time every week for three months.", risk: "Money and rent", source: src("plan", 1) },
      { text: "Register with a GP and keep the first appointment.", risk: "Mental health", source: src("plan", 1) },
      { text: "Apply for a college course starting in September.", risk: "Education and training", source: src("plan", 2) },
    ] : [],
    summary: "[Mock] Casey, 23, has moved in after two tenancies ended over arrears. The plan focuses on rent, a GP and getting back into college.",
    sources: { personName: kinds[0] ? `${kinds[0].code || typeName(kinds[0].type)}, p.1` : "", age: has("needs") ? src("needs", 1) : "", moveIn: has("needs") ? src("needs", 1) : "", needs: has("needs") ? src("needs", "1-2") : "", summary: kinds.map((x) => x.code || typeName(x.type)).join(" and ") },
  };
}

// shortcut: canned replies so the app runs with no API key (MOCK_AI=1); demo only.
// Demo guided risk assessment: the answer lines as { id, area, question, answer, words }.
const answerLines = (ctx) => [...ctx.matchAll(/^\[(\w+)\.(\w+)\] [^.]+\. (.+?): (.*)$/gm)].map((m) => ({ id: `${m[1]}.${m[2]}`, area: m[1], key: m[2], question: m[3], answer: m[4].replace(/^"(.*)" \(RESIDENT'S OWN WORDS: quote exactly\)$/, "$1"), words: /RESIDENT'S OWN WORDS/.test(m[4]) }));
const flaggedOf = (ctx) => (ctx.match(/^FLAGGED: (.*)$/m)?.[1] ?? "").split(", ").filter(Boolean).map((x) => x.split(" = "));
// Missed visits and short contacts since the last session: the mock asks about them first, as the prompt says.
const sincePrep = (ctx, p) => { const q = ctx.match(/^SINCE LAST SESSION .*?e\.g\. "(.*?)"\):$/m)?.[1]; return q ? { ...p, questions: [{ text: q, forRisk: "Since last time" }, ...p.questions] } : p; };
const ownPrep = (ctx) => {
  const risks = ctx.match(/^RISK ASSESSMENT: (.*)$/m)?.[1] ?? "", who = ctx.match(/^RESIDENT: (\S+)/m)?.[1] ?? "";
  if (!who || /money/i.test(risks)) return null;
  const top = [...risks.matchAll(/([A-Z][^:.]*): (\d+)/g)].sort((a, b) => b[2] - a[2])[0], plain = who.normalize("NFD").replace(/[^A-Za-z]/g, "") || "They";
  return chosenPrep(top ? `${plain.toUpperCase()} CHOSE TODAY'S FOCUS: "${top[1]}" (risk: ${top[1]} (${top[2]})). Highest risk on the file. Use it` : `${plain.toUpperCase()} CHOSE TODAY'S FOCUS: "Getting to know you". No risks on the file yet. Use it`);
};
const chosenPrep = (ctx) => {
  const m = ctx.match(/^([A-Z]+) CHOSE TODAY'S FOCUS: "(.*?)"(?: \(risk: (.*?)\))?\. (.*?)\. Use it/m);
  if (!m) return null;
  const [, who, focus, risk = "", how] = m, t = focus.replace(/[.\s]+$/, ""), name = who[0] + who.slice(1).toLowerCase(), checks = ctx.match(/Keep a quick check-in on (.*?) \(/)?.[1].split(" and ") ?? [];
  const type = ctx.match(/^SESSION TYPE: (review|appt)\b/m)?.[1], q = (text) => ({ text, forRisk: risk });
  if (type) return { // the session types: questions in the type's own order, nothing else made up
    proofToCollect: type === "review" ? ["Photo of the signed support plan and risk assessment", "The new targets with their dates"] : ["Photo of the appointment letter", "Outcome letter, prescription or next appointment card"],
    whereNow: `${how}: ${t}.`, mainFocus: t, checkIns: checks, whyThisFocus: `${how}.`,
    plannedOutcome: type === "review" ? `[Mock] ${name}'s support plan and risks reviewed area by area, with new targets and dates, signed by both.` : `[Mock] ${name} goes to the appointment with support; what was agreed and the next date are written down.`,
    questions: (type === "review" ? ["[Mock] How do you feel things have gone since the last review?", "[Mock] Which area has got better, and which has got harder?", "[Mock] What do you want to get done before the next review?"]
      : ["[Mock] What do you want to ask at the appointment?", "[Mock] What help would you like from me while we are there?", "[Mock] How did it feel for you, and what happens next?"]).map(q),
    before: type === "review" ? [{ title: "Read the last review and the risk scores", why: "So you can say what changed." }, { title: "Tell a colleague your visit times", why: "Lone working." }] : [{ title: "Check the appointment letter", why: "Date, time and place." }, { title: "Tell a colleague where you are going", why: "Lone working." }],
    bring: type === "review" ? [{ title: "The support plan and risk assessment", why: `So ${name} can sign the review.` }] : [{ title: "The appointment letter", why: "It is the proof, and it says where to go." }],
    after: [{ title: "Save proof the same day", why: "A note without proof counts as talk only." }],
  };
  return {
    proofToCollect: [`Something that shows the step on ${t}: a letter, screenshot or photo`],
    whereNow: `${how}: ${t}.`,
    plannedOutcome: `${name} agrees one small step on ${t} and does it, with proof saved.`,
    mainFocus: t, checkIns: checks, whyThisFocus: `${how}.`,
    questions: [
      { text: `Today is about ${t}. What would make it useful for you?`, forRisk: risk },
      { text: `What is happening with ${t} right now?`, forRisk: risk },
      { text: `What is one small step on ${t} you could do this week?`, forRisk: risk },
      ...checks.map((c) => ({ text: `Quick check-in: how are things with ${c.replace(/\s*\(\d+\)/, "").toLowerCase()}?`, forRisk: c })),
      ...[ctx.match(/^RELATED TOPIC: (.*?)\. /m)?.[1]].filter(Boolean).map((rel) => ({ text: `Does ${rel.toLowerCase()} affect how things are with ${t.toLowerCase()}? Tell me in your words.`, forRisk: risk })),
    ],
    before: [{ title: "Read last week's note", why: "Start from what was agreed." }, { title: "Tell a colleague your visit times", why: "Lone working." }],
    bring: [{ title: `Anything about ${t} (letters, numbers, forms)`, why: `So ${name} can act on it today.` }],
    after: [{ title: "Save proof the same day", why: "A note without proof counts as talk only." }],
  };
};

// Demo session material: the template as given, marked [Mock], and in the other language when ALSO IN names one.
const mockMaterial = (ctx) => {
  const t = JSON.parse(ctx.match(/^TEMPLATE: (.*)$/m)[1]), lang = ctx.match(/^ALSO IN: (.*)$/m)?.[1] ?? "";
  const blocks = (tag) => t.blocks.map((b) => ({ type: b.type, heading: `${tag}${b.heading ?? ""}`, items: (b.items ?? []).map((x) => (x ? `${tag}${x}` : x)), cols: (b.cols ?? []).map((x) => `${tag}${x}`), text: b.text ? `${tag}${b.text}` : "" }));
  return { kind: t.kind, title: `[Mock] ${t.title}`, intro: t.intro, sections: [], blocks: blocks(""),
    translation: { language: lang, title: lang ? `[Mock ${lang}] ${t.title}` : "", intro: lang ? `[Mock ${lang}] ${t.intro}` : "", sections: [], blocks: lang ? blocks(`[Mock ${lang}] `) : [] } };
};
const mocks = {
  TELL: (ctx) => readTell(ctx.split("WHAT THE WORKER SAID:\n")[1] ?? "", { first: ctx.match(/^RESIDENT: (\w+)/m)?.[1] ?? "", worker: ctx.match(/^WORKER: (.*)$/m)?.[1] ?? "", today: ctx.match(/^TODAY: (\S+)/m)?.[1],
    questions: [...(ctx.match(/^QUESTIONS:\n([\s\S]*?)\nTOPICS:/m)?.[1] ?? "").matchAll(/^\d+\. (.*)$/gm)].map((m) => m[1]), topics: (ctx.match(/^TOPICS: (.*)$/m)?.[1] ?? "").split("; ").filter((x) => x && x !== "(none)") }),
  RISKQ: (ctx) => {
    const lines = answerLines(ctx);
    return { questions: flaggedOf(ctx).flatMap(([id]) => lines.filter((x) => x.area === id && !x.words && x.key !== "rating" && !/^(No|Yes)$/.test(x.answer)).slice(0, 1)
      .map((x) => ({ area: id, text: `[Mock] You answered "${x.answer}" to "${x.question}" What has changed since then?` }))) };
  },
  RISKDRAFT: (ctx) => {
    const lines = answerLines(ctx), out = { risks: [], needs: [], goals: [] };
    for (const [id, name] of flaggedOf(ctx)) {
      const mine = lines.filter((x) => x.area === id), first = mine.find((x) => !x.words && x.key !== "rating") ?? mine[0], words = mine.find((x) => x.words), helps = mine.find((x) => x.key === "triggers") ?? mine.find((x) => x.key === "helps");
      if (!first) continue;
      out.risks.push({ area: id, why: `[Mock] ${first.question} ${first.answer}.`, from: [first.id], plan: helps ? `[Mock] Check in each week about ${name.toLowerCase()}. What helps: ${helps.answer}` : "", planFrom: helps ? [helps.id] : [] });
      out.needs.push({ area: id, text: `[Mock] Needs support with ${name.toLowerCase()}: ${first.answer.toLowerCase()}.`, from: [first.id] });
      if (words) out.goals.push({ area: id, text: `[Mock] Work on ${name.toLowerCase()} together`, words: words.answer.split(/(?<=[.!?])\s/)[0], from: [words.id] });
    }
    return out;
  },
  PLAN: () => ({
    weeks: [
      { week: 1, title: "Money: where it goes", outcome: "Alex lists his income and bills, and rent is paid on a set day.", risk: "Money 7", proof: "Payment set-up" },
      { week: 2, title: "Feeling steadier", outcome: "Alex picks one daily routine and knows what talking therapies could offer.", risk: "Mental health 6", proof: "Routine in his words" },
      { week: 3, title: "First budget", outcome: "Alex has a weekly budget he understands.", risk: "Money 7", proof: "Budget copy" },
      { week: 4, title: "Getting active", outcome: "A local football or walking group is found.", risk: "Isolation 4", proof: "Group details" },
    ],
    gaps: ["Money (7) and mental health (6) have no signed risk management plan in the risk assessment."],
  }),
  // With a chosen focus the mock follows it, so --demo shows the choice carried through.
  // The sample below is Alex's: anyone whose file has no money risk gets one about their own top risk instead.
  PREPARE: (ctx) => sincePrep(ctx, chosenPrep(ctx) ?? ownPrep(ctx) ?? ({
    proofToCollect: ["Rent statement or payment screenshot showing this week's rent went out"],
    whereNow: "Week 6. Budget written last week; the open next step is to check it lasted the week.",
    plannedOutcome: "Rent paid on time by Fri, with the payment screenshot saved to Proofs; Alex keeps to the budget for a second week.",
    mainFocus: "Money and rent (7)",
    checkIns: ["Mental health (6)"],
    whyThisFocus: "Highest risk score, and last session's next step was to check the budget.",
    questions: JSON.parse(ctx.match(/^LAST SESSION ANALYSIS \(AI, unconfirmed\): (\{.*\})$/m)?.[1] ?? "null")?.questions ?? [
      { text: "Last week we wrote a budget. Did it last the whole week?", forRisk: "Money 7" },
      { text: "Has this week's service charge gone out?", forRisk: "Money 7" },
      { text: "In your own words, how do you feel about money this week?", forRisk: "Money 7" },
      { text: "How has your mood been this week?", forRisk: "Mental health 6" },
    ],
    before: [{ title: "Read last week's note", why: "You agreed to check the budget." }, { title: "Tell a colleague your visit times", why: "Lone working." }],
    bring: [{ title: "Printed budget and a pen", why: "Alex prefers paper." }],
    after: [{ title: "Save proof the same day", why: "A note without proof counts as talk only." }],
  })),
  WRITE: (ctx) => ({
    sections: [
      ...(visitLines(ctx) ? [{ heading: "About the visit", text: `${visitLines(ctx).about} How they seemed: ${visitLines(ctx).presented}. Room or home: ${visitLines(ctx).home}. Safeguarding check: ${visitLines(ctx).sg}. Time: ${visitLines(ctx).time}.`, source: "worker" }] : []),
      { heading: "Goal / risk", text: ctx.match(/RISKS WORKED ON \(risk assessment\): ([^\n]*)/)?.[1] + "; " + ctx.match(/GOALS WORKED ON: ([^\n]*)/)?.[1], source: "plan" },
      { heading: "What we did", text: (ctx.match(/^FOCUS CHOSEN: (.*)$/m)?.[1].replace(/^(.*?)\. (.*)\.$/, "Focus: $1. $2. ") ?? "") + (ctx.match(/^WORKER SUMMARY:\n([^\n]*)/m)?.[1] ?? ""), source: "worker" },
      { heading: "What came out of it", text: (ctx.match(/^WHAT CAME OUT OF IT \(worker\): ([^\n]*)/m)?.[1] ?? "[NOT GIVEN]").replace(/\.$/, "") + ".", source: "worker" },
      { heading: "What changed", text: ctx.match(/^RESIDENT'S OWN WORDS: none: (.*?) \(say so/m)?.[1] ? `${ctx.match(/^RESIDENT'S OWN WORDS: none: (.*?) \(say so/m)[1]}.` : `${ctx.match(/RESIDENT: (\w+)/)?.[1] ?? "The resident"} said: "${ctx.match(/^RESIDENT'S OWN WORDS \(quote exactly\): "(.*)"$/m)?.[1] ?? ""}"`, source: "resident" },
      { heading: "Proof", text: /PROOF SAVED: none/.test(ctx) ? "Talk only: no proof yet." : ctx.match(/PROOF SAVED: ([^\n]*)/)[1] + " (saved to Proofs).", source: "worker" },
    ],
    nextStep: "Thu 17 Dec: check the budget again.",
    rmsDetails: mockRms(ctx),
    suggestedSteps: mockSteps(ctx),
    crmSummary: crmFrom(mockRms(ctx), ctx.match(/RESIDENT: (\w+)/)?.[1]),
    questionsBeforeApproval: /PROOF SAVED: none/.test(ctx) ? ["Was proof saved? If so, what and where?"] : [],
    safeguardingFlag: false,
    safeguardingMessage: "",
  }),
  // Demo audit: talk only without proof; outcome score reads "What came out of it" (vague words score low).
  AUDIT: (ctx) => {
    const out = ctx.match(/"heading":"What came out of it","text":"((?:[^"\\]|\\.)*)"/)?.[1] ?? "", vague = !out || /NOT GIVEN|discuss|explain|encourag|could (help|improve)/i.test(out);
    const proof = !/PROOF SAVED: none/.test(ctx), outcomeBased = vague ? 1 : proof ? 3 : 2;
    const scores = { riskAssessed: proof ? 4 : 3, personCentred: proof ? 4 : 3, supportDelivered: 3, outcomeBased, honestRecords: proof ? 4 : 3 };
    const total = Object.values(scores).reduce((a, b) => a + b, 0);
    return { scores, total, rag: total >= 15 ? "GREEN" : total >= 10 ? "AMBER" : "RED",
      fixBeforeApproval: [...(proof ? [] : ["Add proof (a photo of the receipt or letter) so this is more than talk."]), ...(vague ? ["Say what came out of it as a result you can check."] : [])],
      goodPractice: ["Links clearly to the money risk."] };
  },
  // Demo file audit: built from the redacted prompt so it changes with the file, and fills every section.
  FILEAUDIT: (ctx) => {
    const risks = [...ctx.matchAll(/^- (.+?): now (\S+?);/gm)].map((m) => ({ name: m[1], score: Number(m[2]) || 0 }));
    const quarters = [...ctx.matchAll(/Q(\d+) (\S+) to (\S+): (\d+) records/g)];
    const due = ctx.match(/AUDIT DUE: (\S+?)\./)?.[1] ?? "";
    const sessions = [...ctx.matchAll(/^--- Session (\S+) \| written (\S+) \| ([^|]+) \| ([^|\n]+)/gm)];
    const last = sessions.at(-1), firstNote = ctx.split(/^--- Session.*$/m)[1]?.trim().split("\n")[0] ?? "";
    return {
      headline: `[Mock] [R]'s file shows ${sessions.length} records; support on the highest risk is started but gaps and missing plans hold the score back.`,
      profile: "[Mock] [R], resident in supported housing. Moved in after a housing crisis. Highest risks: " + (risks.slice(0, 2).map((k) => `${k.name} ${k.score}`).join(", ") || "none scored") + ".",
      conclusion: "[Mock] The work recorded is real and specific, but a council reviewer would find weeks with no record and high risks without a plan. Fix these with LATE ENTRIES and new plans, not by changing old notes.",
      records: `[Mock] ${sessions.length} notes, most written on the day of the session${last ? `; last one on ${last[1]} by ${last[4].trim()}` : ""}. AI-assisted notes are signed by the worker.`,
      documents: [
        { name: "Needs assessment", date: "", status: "OK", note: "[Mock] Signed and about this person." },
        { name: "Risk assessment", date: "", status: "Issues", note: "[Mock] Scored, but 5+ risks have no management plan." },
        { name: "Support plan", date: "", status: "Issues", note: "[Mock] Goals are generic and not dated." },
        { name: "3-month review", date: "", status: "Not done", note: "[Mock] No review on file yet." },
        { name: "Licence", date: "", status: "OK", note: "[Mock] Signed on move-in day." },
      ],
      findings: [
        { severity: "High", title: "[Mock] High risks without a plan", detail: "[Mock] Carried over from the rule checks.", evidence: "No risk management plans written yet", source: "Risk assessment" },
        { severity: "Medium", title: "[Mock] Several sessions are talk only", detail: "[Mock] Notes without an output or proof.", evidence: firstNote.split(/\s+/).slice(0, 10).join(" "), source: last ? `Note for ${sessions[0][1]}` : "" },
      ],
      scores: {
        riskAssessed: { score: 2, why: "[Mock] Risks are scored, but the 5+ risks have no risk management plan." },
        personCentred: { score: 3, why: "[Mock] Notes quote [R] and follow their goals." },
        supportDelivered: { score: 2, why: "[Mock] Some weeks have no session." },
        outcomeBased: { score: 2, why: "[Mock] Some proof on file; several sessions are talk only." },
        honestRecords: { score: 3, why: "[Mock] Notes are signed; one was written late." },
      },
      autoRed: "",
      riskReview: (risks.length ? risks : [{ name: "No risks on file", score: 0 }]).map((k, i) => ({
        risk: k.name, history: `[Mock] Scored ${k.score} at assessment; not re-scored since.`, notesShow: i ? "[Mock] Mentioned in check-ins only." : "[Mock] Worked on weekly, with a budget saved as proof.",
        status: i ? (i > 1 ? "GAP" : "Partly") : "Linked", journeyNow: Math.max(1, 9 - k.score), journeyTarget: Math.min(10, 11 - k.score), nextStep: "[Mock] One concrete step with a date, agreed with [R].", proofToKeep: "[Mock] Letter, screenshot or reference that shows the step happened.",
      })),
      quarters: (quarters.length ? quarters : [[0, 1, "", "", "0"]]).map((q) => ({ quarter: `Q${q[1]}`, summary: `[Mock] ${q[4]} records in this quarter.`, results: "[Mock] GP registration and a weekly budget.", outcomeNotes: ["[Mock] Budget written together; copy saved in Proofs."], rag: Number(q[4]) >= 6 ? "GREEN" : "AMBER" })),
      working: ["[Mock] [R]'s own words are quoted in most notes.", "[Mock] Proof is saved for the budget and GP registration."],
      actions: [
        { who: "worker", due: due || "2026-12-17", text: "[Mock] Write a risk management plan for each risk scored 5+, with [R]." },
        { who: "worker", due: due || "2026-12-12", text: "[Mock] For each week with no record, write a LATE ENTRY saying no session took place and why. Do not write up sessions that did not happen." },
        { who: "manager", due: due || "2026-12-19", text: "[Mock] Check and sign the new risk management plans." },
      ],
      decisions: ["[Mock] Decide whether weekly face-to-face sessions are realistic with the current caseload."],
      conversations: [{ with: "Worker", about: "[Mock] Weeks with no record", questions: ["[Mock] What happened in the weeks with no note?", "[Mock] Was any contact made that was not written down?"] }],
      fixes: [{ where: last ? `Note for ${last[1]}` : "Whole file", problem: "[Mock] Talk only: no output or proof.", todo: "[Mock] Write a LATE ENTRY today saying what proof exists, if any. Do not change the original note." }],
      rewrites: [{ source: sessions[0] ? `Note for ${sessions[0][1]}` : "", original: firstNote.slice(0, 200), rewrite: "[Mock] Outcome: [R] now has [what changed, in their words]. Need: [risk and score]. What we did: [activity]. Proof: [document and where saved]. Next step: [step and date]." }],
      flags: [{ code: "NO_OUTCOMES", detail: "[Mock] Some notes record talk with no output.", source: "Notes" }, { code: "RISK_SCORE_MISMATCH", detail: "[Mock] Notes suggest the money score may have changed since assessment.", source: "Risk assessment and recent notes" }],
    };
  },
  FLAGS: (ctx) => {
    const note = ctx.split("DRAFT NOTE:\n")[1] ?? "", worry = note.match(/\b(worried|scared|frightened|threatened)\b/i), we = note.match(/We [^.]{10,}\./);
    // Low mood with no sign of harm is a wellbeing check; "settled" beside "tired" or low mood is a mismatch. Progress is never flagged.
    const low = note.match(/\b(low mood|nothing much|same old|fed up)\b/i), settled = /\b(tired|low mood|struggl\w*)\b/i.test(note) && note.match(/\b[A-Z]\w* seemed (?:settled|fine|happy|well)\./);
    return { flags: [
      ...(worry ? [{ type: "safeguarding", quote: worry[0], reason: `[Mock] "${worry[0]}" needs a follow-up question: who or what, and is the resident safe tonight?` }] : []),
      ...(low ? [{ type: "wellbeing", quote: low[0], reason: "[Mock] Sounds low. Ask how they are feeling and check they know the crisis numbers." }] : []),
      ...(settled ? [{ type: "accuracy", quote: settled[0], reason: "[Mock] This sits oddly with them being tired or low. Check the note shows how they really were." }] : []),
      ...(we ? [{ type: "tip", quote: we[0], reason: "[Mock] Say what changed for the resident because of this, in their words if you have them." }] : []),
    ] };
  },
  EDIT: (ctx) => {
    const instruction = ctx.match(/^INSTRUCTION: (.*)$/m)?.[1] ?? "", fix = ctx.match(/^FIX TEXT: (.*)$/m)?.[1];
    const sections = JSON.parse(ctx.match(/^SECTIONS: (.*)$/m)?.[1] ?? "[]");
    if (/^LOCKED: yes/m.test(ctx)) return { changes: [{ section: "Late entry", before: "", after: `[Mock] Clarification added at the worker's request (${instruction}). The original note above is unchanged.`, why: `Worker asked: ${instruction}` }], cannotDo: "" };
    const inSec = (t) => sections.find((s) => s.text.includes(t));
    if (fix && inSec(fix)) {
      if (/^\[[^\]]+\]$/.test(fix)) return { changes: [{ section: inSec(fix).heading, before: fix, after: "", why: "[Mock] Takes out the unfilled blank." }], cannotDo: "" };
      const after = fix.replace(/\b(discussed|talked about|chatted|spoke about)\b/gi, "worked through").replace(/\b(Sam|Alex)( \w+)?\b/g, (m) => (/another resident/i.test(instruction) ? "another resident" : m));
      return { changes: [{ section: inSec(fix).heading, before: fix, after: after === fix ? `[Mock] ${fix}` : after, why: "[Mock] Fixes the flagged text using only what is already there." }], cannotDo: "" };
    }
    const did = sections.find((s) => /did/i.test(s.heading)) ?? sections[0], quoted = sections.find((s) => /"[^"]+"/.test(s.text)), crm = sections.find((s) => s.heading === "CRM summary");
    const q = quoted?.text.match(/"([^"]+)"/)?.[1];
    return { changes: [
      ...(did ? [{ section: did.heading, before: did.text, after: `[Mock] Outcome-based: ${did.text.replace(/^\[Mock\] /, "")}`, why: "[Mock] Leads with the result, using only your words." }] : []),
      ...(q ? [{ section: quoted.heading, before: `"${q}"`, after: `"${q.split(" ").slice(0, 2).join(" ")} (tidied)"`, why: "[Mock] Tidies the quote (the app should block this)." }] : []),
      ...(crm && /short|crm/i.test(instruction) ? [{ section: crm.heading, before: crm.text, after: crm.text.split(/(?<=\.)\s+/).slice(0, 2).join(" "), why: "[Mock] Two sentences for the CRM." }] : []),
    ], cannotDo: /proof/i.test(instruction) ? "[Mock] No uploaded proof is listed for this session, so none was added." : "" };
  },
  SEARCH: (ctx) => {
    const q = (ctx.match(/^QUESTION: (.*)$/m)?.[1] ?? "").toLowerCase(), today = ctx.match(/^TODAY: (.*)$/m)?.[1] ?? "";
    const people = JSON.parse(ctx.match(/^RESIDENTS: (.*)$/m)?.[1] ?? "[]");
    const who = people.find((p) => q.includes(p.name.split(" ")[0].toLowerCase())), place = people.find((p) => q.includes(p.property.toLowerCase()));
    const kind = /flag/.test(q) ? "flag" : /proof|letter|receipt|document/.test(q) ? "proof" : /residents?\b|who\b|people/.test(q) && !who ? "resident" : "note";
    const no = q.match(/\b(?:no|without) ([a-z]+)/)?.[1];
    const words = ["money", "rent", "gp", "budget", "mental", "football", "college"].filter((w) => q.includes(w) && w !== no);
    return {
      kind, resident: who?.name ?? "", property: place?.property ?? "", worker: "", words, without: no ? [no === "gp" ? "GP" : no] : [],
      from: /this month/.test(q) ? `${today.slice(0, 7)}-01` : /this week/.test(q) ? new Date(Date.parse(today) - 6 * 864e5).toISOString().slice(0, 10) : "", to: "",
      late: /late/.test(q), flagType: /safeguarding/.test(q) ? "safeguarding" : /compliance/.test(q) ? "compliance" : "any", flagStatus: /open/.test(q) ? "open" : "any",
      latest: /\blast\b|latest|most recent/.test(q), explain: "[Mock] Read the question with simple word rules.",
    };
  },
  ASK: (ctx) => {
    const q = (ctx.match(/^QUESTION: (.*)$/m)?.[1] ?? "").toLowerCase();
    const notes = [...ctx.matchAll(/^\[([\w-]+)\] [\d-]+: (.*)$/gm)].map((m) => ({ id: m[1], text: m[2] }));
    const words = q.split(/\W+/).filter((w) => w.length > 3 && !["what", "when", "does", "have", "with", "about", "last", "this"].includes(w));
    const best = notes.flatMap((n) => n.text.split(/(?<=[.!?])\s+/).map((s) => ({ n, s, hits: words.filter((w) => s.toLowerCase().includes(w)).length }))).sort((a, b) => b.hits - a.hits)[0];
    if (best?.hits) return { known: true, answer: `[Mock] The notes say: ${best.s}`, sources: [{ noteId: best.n.id, quote: best.s }] };
    return { known: false, answer: "[Mock] I can't find this in the file, so I don't know. Check with the key worker.", sources: [] };
  },
  // Demo assistant: simple word rules, so voice and chat work with no API key.
  ASSIST: (ctx) => ({ what: "other", file: "", folder: "", date: "", text: "", reason: "", presented: "", safeguarding: "", concern: "", topic: "", ...mocks.ASSIST_RULES(ctx) }),
  // Demo page help: the facts as they are, so nothing is reworded or added.
  PAGEHELP: (ctx) => ({ lines: [...ctx.matchAll(/^- (.*)$/gm)].map((m) => m[1]) }),
  ASSIST_RULES: (ctx) => {
    const raw = ctx.match(/^QUESTION: (.*)$/m)?.[1] ?? "", q = raw.toLowerCase(), list = (k) => (ctx.match(new RegExp(`^${k}: (.*)$`, "m"))?.[1] ?? "").split("; ").filter(Boolean);
    const named = (names) => names.find((n) => q.includes(n.toLowerCase()) || new RegExp(`\\b${n.split(" ")[0].toLowerCase()}\\b`).test(q)) ?? "";
    const worker = /caseload|workload/.test(q) ? named(list("WORKERS")) : "", resident = worker ? "" : named(list("RESIDENTS"));
    const task = raw.match(/(?:remind me to|add (?:a )?(?:task|reminder|to-?do)(?: to)?|to-?do:?)\s+(.+)/i)?.[1] ?? "";
    // Follow-on: "and what about Kit?" asks the previous question again about someone else; "make that shorter" reworks the last answer.
    const prev = ctx.match(/^PREVIOUS INTENT: (\w+)$/m)?.[1];
    if (prev && /^(make (that|it)|say (that|it)|shorter|simpler|in short)/.test(q)) return { intent: "rephrase", resident: "", worker: "", task: "" };
    if (prev && /^(and |what about |how about )/.test(q) && !/prepare|overdue|caseload|seen|plan|find/.test(q)) return { intent: prev, resident, worker, task: "" };
    // Page help, before the edit rules: "Why can't I sign?" asks why, it does not ask to sign.
    const help = (intent, topic = "") => ({ intent, resident: "", worker: "", task: "", topic });
    if (/why can.?t i (sign|approve)|can.?t (sign|approve)|(sign|approve)\b.*\b(grey|greyed|blocked|not working|won.?t)/.test(q)) return help("rule", "sign");
    if (/why is (this|it|the note|my note) red|what does red mean|\bred\b.*\bmean/.test(q)) return help("rule", "red");
    if (/what counts as proof|what is proof|what proof (do|should|counts)|what.?s proof/.test(q)) return help("rule", "proof");
    if (/what.?s a late entry|what is a late entry|late entry mean/.test(q)) return help("rule", "late");
    if (/^(how (do|can|should) i|how to|show me how)\b/.test(q)) return help("howto");
    if (/what do i do (here|now|next)|i.?m stuck|\bstuck\b|need a hand|what is this (page|step|screen)|what.?s this (page|step|screen)/.test(q)) return help("here");
    // Edits: the assistant only proposes; code checks each one and the worker must press Apply.
    const iso = raw.match(/\d{4}-\d{2}-\d{2}/)?.[0] ?? "", after = (re) => raw.match(re)?.[1]?.trim() ?? "";
    const change = (what, x = {}) => ({ intent: "change", resident, worker: "", task: "", what, date: iso, ...x });
    if (/\b(sign|approve)\b/.test(q)) return change("sign");
    if (/\b(score|rating)\b/.test(q) && /\b(change|set|lower|raise|make|put|update|reduce|increase)\b/.test(q)) return change("risk-score");
    if (/\b(phone|room|gp|doctor|birthday|date of birth|move-?in date|address|key dates?)\b/.test(q) && /\b(change|update|set|edit)\b/.test(q)) return change("profile");
    if (/\brename\b/.test(q)) return change("file-rename");
    if (/\b(change|move) the (due )?date\b/.test(q)) return change("task-date");
    if (/late entry|correct(ion)? (to|on)|add to the .*(note|session)/.test(q)) return change("late-entry", { text: after(/:\s*(.+?)(?:\s+because\s+.*)?$/i), reason: after(/\bbecause\s+(.+)$/i) });
    if (/^move\b/.test(q)) return change("file-folder", { file: after(/^move\s+(?:the\s+)?(.+?)\s+(?:to|into)\s+/i), folder: after(/\s(?:to|into)\s+(?:the\s+)?(.+?)(?:\s+folder)?$/i) });
    if (/^link\b/.test(q)) return change("file-link", { file: after(/^link\s+(?:the\s+)?(.+?)\s+to\s+/i) });
    if (/^mark\b.*\bdone\b/.test(q)) return change("task-done", { text: after(/^mark\s+(?:the\s+)?(.+?)\s+(?:task\s+)?(?:as\s+)?done/i), reason: after(/done[,:]?\s+(?:because|as)\s+(.+)$/i) });
    if (/\b(welfare|wellbeing|well-being)\b/.test(q) && !/how many|who|overdue|due/.test(q)) return change("welfare", {
      text: after(/["“'](.+?)["”']/) || after(/:\s*(.+)$/), presented: (q.match(/doing well|not well|struggling|\bok\b/)?.[0] ?? "").replace(/^ok$/, "OK").replace(/^./, (c) => c.toUpperCase()),
      safeguarding: /no (safeguarding )?concerns?|nothing to worry/.test(q) ? "none" : /safeguarding|concern/.test(q) ? "concern" : "", concern: after(/concern(?:ed)?(?: is| about)?[:\s]+(.+?)(?:[.;]|$)/i),
      taps: WELFARE_TAPS.flatMap(([, , opts]) => opts).filter((o) => o !== "OK" && q.includes(o.toLowerCase())) });
    if (/^(add|new) (a |an )?(task|action|next step)\b/.test(q)) return change("task-add", { text: after(/^(?:add|new) (?:a |an )?(?:task|action|next step)[:\s]+(?:to\s+)?(.+?)(?:\s+by\s+\d{4}-\d{2}-\d{2})?$/i) });
    if (/this box|these boxes|tidy|rewrite|full sentences|^elaborate\b|outcome.based|fill (in )?(this|the box)|put .+ in (this|the) box/.test(q)) return change("box", { text: after(/^put\s+["“]?(.+?)["”]?\s+in (?:this|the) box/i) });
    if (/fix (the )?(note|draft|what needs fixing)|(change|make) the (draft|note)\b/.test(q)) return change("note");
    // Make a sheet for a resident ("make me a budget for Robin", "make a coping plan for this person"): a card the worker saves.
    if (/\b(make|create|draft|write|do|give|need)\b/.test(q) && /\b(budget|coping plan|safety plan|journey plan|keeping in touch plan|sheet|card|chart|checklist|cv|letter template|worksheet|rota)\b/.test(q) && !/new plan|weekly plan/.test(q))
      return { intent: "material", resident, worker: "", task: "" };
    // The weekly plan: a bigger change is a new plan; "can we do cooking this week?" changes one week's focus.
    if (/new plan|start (the plan )?again|rebuild the plan|redo the plan|change the whole plan|getting a job now/.test(q)) return change("plan-new");
    if (/\b(this|next) week\b|\binstead\b|fed up|bored|break from/.test(q) && /\b(do|work on|focus on|try|swap)\b/.test(q))
      return change("plan-swap", { text: after(/\b(?:do|work on|focus on|try|swap (?:to|for))\s+(?:some\s+|a bit of\s+)?(.+?)(?:\s+(?:this|next) week|\s+instead)?[?.!]*$/i),
        reason: /fed up|bored|break from/.test(q) ? "Wants a break from this" : /urgent/.test(q) ? "Something urgent came up" : "" });
    const intent = task ? "todo" : /went (?:really |so |very )?(?:bad|badly|wrong)|(?:did ?n.?t|did not|not) go (?:so |very |that |too )?well|went not well|(?:was|were) (?:really |so |very )?(?:hard|bad|difficult)\b/.test(q) ? "debrief" : /prepare|get ready|prep\b/.test(q) ? "prepare" : /caseload|workload/.test(q) ? "caseload" : /hasn.?t been seen|not been seen|not seen|no contact/.test(q) ? "unseen"
      : /risk assessment|check (the |their |all )?risks|review (the |their )?risks/.test(q) ? "riskcheck" : /(5\+|5 or more|five).*(no|without) (a )?plan|no (risk )?plan/.test(q) ? "riskgaps" : /overdue|late|behind/.test(q) ? "overdue" : /changed|since (they )?moved? in|progress/.test(q) ? "changes"
      : /last session|last visit|how did .*go/.test(q) ? "last" : /^(open|show|go to)\b/.test(q) && resident ? "open" : /^find|notes? about|search|anything about/.test(q) || !resident ? "find" : "ask";
    return { intent, resident, worker, task };
  },
  DIGEST: (ctx) => {
    const d = JSON.parse(ctx.match(/^DIGEST: (.*)$/m)?.[1] ?? "{}"), n = (k) => (Array.isArray(d[k]) ? d[k].length : d[k]?.total ?? 0);
    return { summary: `[Mock] This week: ${n("risks")} risk items, ${n("gaps")} gaps in support, ${n("reviews")} reviews and ${n("audit")} notes that could fail audit.`, priorities: ["[Mock] Start with any open safeguarding flag.", "[Mock] Then write risk plans for scores of 5 or more."] };
  },
  // Demo weekly report summary: a fixed text, so the demo never pretends to read the figures.
  // Demo: guesses from the example values only: a postcode, an email or a date.
  COLUMNS: (ctx) => {
    const { fields, columns } = JSON.parse(ctx), has = (k) => fields.some((f) => f.key === k);
    const guess = (ex) => (has("postcode") && ex.some((x) => /^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/i.test(x)) ? "postcode" : has("username") && ex.some((x) => x.includes("@")) ? "username"
      : has("moveIn") && ex.some((x) => /^\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}$/.test(x)) ? "moveIn" : "");
    return { matches: columns.map((c) => ({ column: c.column, field: guess(c.examples) })).filter((m) => m.field) };
  },
  COUNCILLINES: (ctx) => ({ lines: JSON.parse(ctx.slice(ctx.indexOf("["))).map(({ n, text }) => {
    const cells = text.split(/[,;\t|]|\s{2,}/).map((c) => c.trim()).filter(Boolean), name = cells.find((c) => /^[A-Za-z][A-Za-z' -]+$/.test(c) && c.includes(" ")) ?? "";
    return { n, name: name.replace(/\b(mr|mrs|ms|miss|mx)\.?\s+/i, ""), dob: cells.find((c) => /\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}/.test(c)) ?? "", ref: "", address: cells.filter((c) => c !== name).join(", ") };
  }) }),
  WEEKLY: () => ({ wentWell: ["[Mock] Most planned sessions took place this week.", "[Mock] Notes were mostly written on the day."], nextWeek: ["[Mock] See everyone with no contact for 7+ days first.", "[Mock] Clear the overdue actions."] }),
  ANALYSE: (ctx) => {
    const get = (k) => ctx.match(new RegExp(`^${k}: (.*)$`, "m"))?.[1] ?? "";
    const risks = get("RISKS").split("; ").filter(Boolean), goals = get("GOALS").split("; ").filter(Boolean), words = get("WORDS"), proof = get("PROOF"), steps = JSON.parse(get("NEXT STEPS") || "[]");
    const scores = Object.fromEntries(get("RISK SCORES").split("; ").map((x) => [x.replace(/ \d+$/, ""), +x.match(/\d+$/)?.[0]]));
    const main = risks[0] ?? "the main risk", step = steps[0]?.text ?? "the next step", name = ctx.match(/^(?:RESIDENT|NAME): (\w+)/m)?.[1] ?? "";
    return {
      worked: [...risks.map((area) => ({ area, kind: "risk", moved: words ? "better" : "unclear", evidence: words ? `"${words}"` : "No change recorded.", source: "Note: What changed" })),
        ...goals.map((area) => ({ area, kind: "goal", moved: "unclear", evidence: "[Mock] Worked on; no measure yet.", source: "Note: Goal / risk" }))],
      achieved: [{ text: get("OUTCOME") || "Nothing recorded", proof: proof === "none" ? "Talk only" : proof, source: "Note: What came out of it" }],
      openActions: steps.map((x) => ({ ...x, source: "Note: Next step" })),
      journey: risks.filter((x) => scores[x]).map((risk) => ({ risk, now: scores[risk], suggested: proof !== "none" ? Math.max(1, scores[risk] - 1) : scores[risk], why: proof !== "none" ? "[Mock] Outcome with proof on file; check at review." : "[Mock] Talk only, so no change suggested.", source: "Note: Proof" })),
      concerns: [],
      nextFocus: `${main}: follow up "${step}"`,
      questions: [{ text: askAbout(steps[0] ?? {}, name) || "How have things been for you since last time?", forRisk: main }, { text: `In your own words, how is ${main.toLowerCase()} going this week?`, forRisk: main },
        ...goals.slice(0, 1).map((g) => ({ text: `What is the next small step towards "${g}"?`, forRisk: g }))],
    };
  },
  // Demo Elaborate: tidies the fragments into sentences (no new facts) and asks when something important is missing.
  STEPS: (ctx) => ({ suggestedSteps: mockSteps(ctx) }),
  ELABORATE: (ctx) => {
    const kind = ctx.match(/^KIND: (\w+)/m)?.[1], name = ctx.match(/^RESIDENT: (\w+)/m)?.[1] ?? "the resident", notes = ctx.split("NOTES:\n")[1] ?? "";
    const ABBR = { "w/": "with", "&": "and", appt: "appointment", "approx": "about", re: "about", tel: "phone" };
    // Each fragment becomes a sentence with the subject the box is about, so the box reads as a short paragraph. Nothing is added.
    const SUBJECT = { did: "We", resident: name, seemed: `${name} was`, home: "Their room was", safeguarding: "The worry raised:", barriers: "What got in the way:", followup: "Since last time:" };
    const owned = /^(we|i|he|she|they|it|there|the|a|an|his|her|their|my|our|no|not|nothing|none)\b/i;
    const sentence = (f) => f.trim().replace(/^./, (c) => c.toUpperCase()).replace(/([^.!?"])$/, "$1.").replace(/"$/, '".');
    const tidy = notes.split(/\s*(?:;|\n|(?<=[.!?])\s+)\s*/).filter(Boolean).map((f) => f.replace(/(^|\s)(w\/|&|appt|approx|re|tel)(?=\s|$)/gi, (m, sp, w) => sp + ABBR[w.toLowerCase()]))
      .map((f, k) => (SUBJECT[kind] && (k === 0 || kind === "did" || kind === "resident") && !owned.test(f) && !f.startsWith(name) && !/^"/.test(f) ? `${SUBJECT[kind]} ${f.replace(/^./, (c) => c.toLowerCase())}` : f))
      .map(sentence);
    // SESSION FACTS: link and explain with them, copied as given (so the checks pass), never adding to them.
    const facts = ctx.match(/^SESSION FACTS:\n([\s\S]*?)\nNOTES:/m)?.[1] ?? "", fact = (k) => facts.match(new RegExp(`^- ${k}: (.*)$`, "m"))?.[1];
    const answers = [...(facts.split("Worker's answers to your questions:\n")[1] ?? "").matchAll(/^- (.*?\?) (.*)$/gm)].map((m) => ({ q: m[1], a: m[2] }));
    const visit = fact("Visit"), focus = fact("Today's focus"), step = facts.match(/^- Last time's agreed step \([^)]*\): (.*)$/m)?.[1], risk = fact("Linked risk"), goal = fact("Plan goal"), result = fact("What came out of it");
    const links = { did: true, outcome: true, resident: true, barriers: true, followup: true }[kind];
    const extra = [
      ...answers.map((x) => sentence(x.a)),
      ...(kind === "did" && visit ? [`The visit was on ${visit.split(", ")[0]}${visit.includes(", ") ? ` (${visit.split(", ").slice(1).join(", ").toLowerCase()})` : ""}.`] : []),
      ...(kind === "did" && focus ? [`Today's focus was ${focus.replace(/ \(\d+\)$/, "")}.`, ...(fact("Why this focus") ? [sentence(fact("Why this focus"))] : [])] : []),
      ...(kind === "did" && facts.match(/^- Plan week (\d+): (.*)$/m) ? [sentence(`This was week ${facts.match(/^- Plan week (\d+): (.*)$/m)[1]} of the plan: ${facts.match(/^- Plan week (\d+): (.*)$/m)[2]}`)] : []),
      ...(links && step ? [sentence(`This followed on from the step agreed last time: ${step.replace(/\.? Now: /, ", now ")}`)] : []),
      ...(kind === "did" && result ? [`The result: ${result.replace(/^./, (c) => c.toLowerCase()).replace(/[.!?]?$/, ".")}`] : []),
      ...(links && risk ? [`This links to the ${risk.replace(/ \((\d+\/10)\)$/, " risk ($1)")} on the plan.`] : []),
      ...(["did", "outcome"].includes(kind) && goal ? [`It works towards the plan goal: ${goal.replace(/^./, (c) => c.toLowerCase()).replace(/[.!?]?$/, ".")}`] : []),
    ];
    const text = (kind === "did" && extra.length > 1 ? [extra.find((x) => x.startsWith("The visit")), ...tidy, ...extra.filter((x) => !x.startsWith("The visit"))] : [...tidy, ...extra]).filter(Boolean).join(" ");
    const vague = /\b(discuss|explain|encourag|could|might|help(ed)? (him|her|them)|talked)/i.test(notes), dated = /\d|day\b|tomorrow|week/i.test(notes);
    // Short of the target, or too few typed words about what happened (links never say that): ask for facts (1 or 2), never pad. Answered questions are not asked again.
    const lo = +(ctx.match(/^TARGET WORDS: (\d+)/m)?.[1] ?? 0), short = text.split(/\s+/).length < lo || (notes + answers.map((x) => x.a).join(" ")).split(/\s+/).length < lo / 4, quoted = /"/.test(notes + facts), asked = new Set(answers.map((x) => x.q));
    const questions = [
      ...(kind === "answer" && !/"/.test(notes) ? [`What did ${name} say, in their words?`] : []),
      ...(kind === "outcome" && vague ? [`What changed for ${name} because of this? Say it so it can be checked, e.g. "Registered for the course".`] : []),
      ...(kind === "outcome" && !dated ? ["When will it happen, or when did it? Add the date if you know it."] : []),
      ...(short ? { did: ["What did you do first, and what came next?", ...(quoted ? [] : [`What did ${name} say about it, in their words?`]), ...(/next|book|call|send/i.test(notes) ? [] : ["What's the next step, and by when?"])],
        resident: [`What did ${name} do on their own?`], barriers: ["What happened because of it?"], home: ["What did you see in the room?"], seemed: [`What did ${name} say or do that showed this?`],
        followup: ["What happened since last time, and is there proof?"], risk: [`What did ${name} say about this, in their words?`] }[kind] ?? [] : []),
    ].filter((q) => !asked.has(q));
    return { text, questions: [...new Set(questions)].slice(0, 2) };
  },
  // Mock: the same plain write-up the seed uses, from only the answers given. It says things another way when told a sentence was already used.
  // A fixed answer, so --demo and the tests can show the AI part of advice as you go.
  // Asked in the session chat: general good practice that fits the question, marked as pretend, so the demo never shows an answer about something else.
  ADVISE: (ctx) => ({ why: "[Mock] Practice answer: a short follow-up question shows you listened.", askNow: ["Can you tell me a bit more about that?"], doNow: ["Write down what they said, word for word."], safeguarding: false,
    deeper: [{ text: "Ask what would make it a bit easier next time.", because: `they said "${(ctx.split("SAVED IN THE SESSION:\n")[1] ?? "").split(/\s+/).slice(0, 6).join(" ")}"`, insert: "What would make it a bit easier next time?" }] }),
  STUCK: (ctx) => ((q) => {
      const p = (why, ask, act) => ({ why: `[Mock] Practice answer: ${why}`, askNow: [ask], doNow: [act], ifNot: "Stop there for today. That is OK. Tell your manager how it went.", safeguarding: false });
      if (/upset|cry|angry|stop|stress/i.test(q)) return p("how they feel comes before the task.", "Would you like a break, or shall we stop for today?", "Slow down, stay calm and let them choose. Tell your manager if you are worried.");
      if (/talk|quiet|silent|engage|answer/i.test(q)) return p("they may not feel ready, and that is their choice.", "Is there something you'd rather do or talk about today?", "Give them time. Try doing the task side by side instead of asking questions.");
      if (/explain|simpl|understand|mean/i.test(q)) return p("short words and one idea at a time are easier.", "Can you tell me in your own words what we're doing?", "Say it in one short sentence, then show them on screen.");
      if (/said no|didn't work|stopped us/i.test(q)) return p("a no often means too much, too soon, or not today.", "What would make this easier for you?", "Say that's OK. Offer a smaller first bit, or something else they choose.");
      return p("start with what matters to them.", "What would you like to get done today?", "Read out the question on the screen, then wait for them to answer.");
    })(ctx.split("THE WORKER ASKS:\n")[1] ?? ""),
  // Fixed ideas built from the lines given, so --demo shows the muse with a real "because…" from the record or the screen.
  DEEPEN: (ctx) => {
    const said = ctx.match(/<worker_text>\n([\s\S]*?)\n<\/worker_text>/)?.[1] ?? "";
    return { text: `${said.replace(/[.\s]+$/, "")}. [Mock] Why: so they feel ready and in charge of it. Watch for: nerves on the phone; go at their pace and let them lead.` };
  },
  // Mock: the lines code made, a little warmer, so the check on each line has something to pass.
  SHEET: (ctx) => {
    const get = (k) => JSON.parse(ctx.match(new RegExp(`^${k}: (.*)$`, "m"))?.[1] ?? "[]");
    return { cards: get("CARDS").map((c) => ({ key: c.key, line: `Well done. ${c.line}` })), results: get("RESULTS").map((x) => ({ id: x.id, line: x.text })), reminders: get("REMINDERS").map((x) => ({ id: x.id, line: x.text })) };
  },
  // Mock: good practice that fits any hard session, marked as pretend.
  DEBRIEF: () => ({ seen: "[Mock] It may have been too much at once. Only they can tell you, so ask.", next: [{ do: "Start with a drink and a chat, not the task.", say: "How have you been since I last saw you?" }, { do: "Ask what would make today easier.", say: "What would help today go better?" }, { do: "Do one small part together and stop there.", say: "Shall we just do the first bit?" }], ifHard: "Offer a break, or finish early.", forYou: "[Mock] You turned up and you want to do better. That matters.", safeguarding: false }),
  MUSE: (ctx) => {
    const get = (k) => (ctx.match(new RegExp(`^${k}: (.*)$`, "m"))?.[1] ?? "").trim(), few = (t, n = 7) => t.split(/\s+/).slice(0, n).join(" ").replace(/[.,;:]$/, "");
    const name = get("FIRST NAME") || "them", likes = few(get("LIKES") || get("PLAN")), plan = few(get("PLAN") || get("LIKES")), last = few(get("LAST NOTE") || plan), screen = few(get("ON SCREEN") || last, 6);
    const box = (re) => (get("BOXES").split("; ").find((b) => re.test(b)) ?? "").split(":")[0];
    if (get("MUSE") === "coach") return { sparks: [], questions: [`What does ${name} want most from this?`, "What worked the last time it felt this hard?"] };
    const page = get("PAGE"), more = get("MORE LIKE");
    const all = /Write up/.test(page) ? [
      { kind: "add", text: `You could add how ${name} felt about it, in their words.`, because: `your note says "${screen}"`, box: box(/^pnote|^sum/), insert: `How ${name} felt about it: ` },
      { kind: "link", text: "Link this to the plan goal it moves on.", because: `the plan says "${plan}"`, box: box(/^outcome/), insert: "This moves on the plan goal: " },
      { kind: "step", text: `Agree one small step ${name} can do before next time.`, because: `last time: "${last}"`, box: box(/^n0/), insert: "" },
    ] : /Get ready/.test(page) ? [
      { kind: "angle", text: `Open with what ${name} enjoys, then ease into the plan.`, because: `the record says "${likes}"`, box: "", insert: "" },
      { kind: "question", text: "What would make this week feel like a win for you?", because: `the plan says "${plan}"`, box: box(/question/i), insert: "What would make this week feel like a win for you?" },
      { kind: "activity", text: "Do one small part of the goal together, there and then.", because: `last time: "${last}"`, box: "", insert: "" },
    ] : [
      { kind: "idea", text: "Try the goal a different way: smaller, or with someone they trust.", because: `the plan says "${plan}"`, box: "", insert: "" },
      { kind: "step", text: `Agree one small next step with ${name} this week.`, because: `last time: "${last}"`, box: "", insert: "" },
      { kind: "question", text: "Ask what has got in the way, with no blame.", because: `the record says "${likes}"`, box: "", insert: "" },
    ];
    return { sparks: more ? all.filter((s) => s.kind === more).concat(all.filter((s) => s.kind !== more)).map((s, i) => (i ? s : { ...s, text: `${s.text.replace(/\.$/, "")}, another way.` })) : all, questions: [] };
  },
  WELFARE: (ctx) => {
    const name = ctx.match(/RESIDENT: (\w+)/)[1], w = readAnswers(ctx.split("WELFARE CHECK ANSWERS")[1] ?? "");
    let n = /DO NOT REPEAT/.test(ctx) ? 1 : 0;
    return { line: welfareWriteUp(w, name, (list) => list[n++ % list.length]) };
  },
  // Mock pretends the new forms show each 5+ risk one point lower, with a plan.
  HANDOUT: (ctx) => {
    if (/^KIND: /m.test(ctx)) return mockMaterial(ctx);
    const name = ctx.match(/^RESIDENT: ([^ ,]+)/m)?.[1] ?? "you", focus = ctx.match(/^TODAY'S FOCUS: (.*)$/m)?.[1] ?? "today's goal", lang = ctx.match(/^ALSO IN: (.*)$/m)?.[1] ?? "";
    const rb = (ctx.split(/^READ BACK.*$/m)[1] ?? "").split("\n").filter((l) => l.startsWith("- ")).map((l) => l.slice(2));
    if (rb.length) return { title: "Read back", sections: [{ heading: "Read back", lines: rb }], translation: { language: lang, title: `[Mock ${lang}] Read back`, sections: [{ heading: `[Mock ${lang}]`, lines: rb.map((l) => `[Mock ${lang}] ${l}`) }] } };
    const help = (ctx.split(/^WHO CAN HELP.*$/m)[1] ?? "").split("\n").filter((l) => l.startsWith("- ")).map((l) => l.slice(2));
    const sections = [{ heading: "What we are working on", lines: [`[Mock] ${focus}.`] }, { heading: "Steps", lines: ["1. We look at it together today.", "2. You try the next step this week.", "3. We check how it went next time."] }, ...(help.length ? [{ heading: "Who can help", lines: help }] : []), { heading: "Bring next time", lines: ["Any letters about this."] }];
    return { title: `${name}'s plan for today`, sections, translation: { language: lang, title: lang ? `[Mock ${lang}] ${name}'s plan for today` : "", sections: lang ? sections : [] } };
  },
  // Mock: a fixed session for Write your own, linked to the first risk on file, with real catalogue ids.
  BUILD: (ctx) => {
    const said = ctx.match(/<worker_text>\n([\s\S]*?)\n<\/worker_text>/)?.[1] ?? "", risk = JSON.parse(ctx.match(/^RISKS ON FILE: (.*)$/m)?.[1] ?? "[]")[0] ?? "";
    const step = (stage, title, say, d) => ({ stage, title, say, do: d, together: [d], ifNo: "That's OK. Agree when to come back to it.", tips: [], show: say.replace(/^(Ask|Say): "?|"$/g, ""), done: `${title}.` });
    return { title: `[Mock] ${said.split(/[.,;!?]/)[0].slice(0, 60) || "Today's own focus"}`, risk, goal: "", suggest: risk ? "" : "[Mock] Add this to the support plan if it is still needed next week.",
      questions: ["[Mock] What worries you most about this?", "[Mock] What would help you feel ready?", "[Mock] What has gone well for you this week?"],
      steps: [step("checkin", "[Mock] See how they are", `Ask: "How are you feeling about today?"`, "Listen, and write their words down."),
        step("focus", "[Mock] Plan it together", `Ask: "What do you want to happen?"`, "Do together: write the plan on the sheet, one step at a time."),
        step("focus", "[Mock] Practise it", `Say: "Shall we practise it now, while I'm here?"`, "Do together: practise the hard part, as many times as they like."),
        step("next", "[Mock] Agree the next step", `Ask: "What will you do next, and by when?"`, "Agree what, who and by when.")],
      materials: ["appt"], activities: ["appointments"], videos: ["appointment-call"],
      sheet: { title: "[Mock] My plan for today", intro: "[Mock] What we are doing today, in small steps.", steps: ["[Mock] Write down what I want to say", "[Mock] Practise it once"], questions: ["[Mock] What happens next?"], bring: ["[Mock] Any letters about it"] },
      nextSteps: ["[Mock] Practise once more before the day"] };
  },
  // Mock: the standard guide from code, marked [Mock], with the services it was given.
  GUIDE: (ctx) => {
    const input = JSON.parse(ctx.match(/^INPUT: (.*)$/m)[1]), svc = JSON.parse(ctx.match(/^SERVICES[^:]*: (.*)$/m)[1]), who = JSON.parse(ctx.match(/^PERSON: (.*)$/m)[1]);
    const person = { first: who.firstName, language: who.language, flags: who.flags, facts: JSON.parse(ctx.match(/^FACTS[^:]*: (.*)$/m)[1]) };
    const g = fallbackGuide({ ...input, topic: topicOf(input.topic), also: topicOf(input.related) }, svc.map((x) => ({ ...x, refer: [] })), person);
    return { ...g, steps: g.steps.map((x) => ({ ...x, title: `[Mock] ${x.title}`, showOther: who.language ? `[Mock ${who.language}] ${x.show}` : "", why: x.facts.length ? "[Mock] Because of what the file says." : "" })), services: svc.slice(0, 3).map((x) => ({ id: x.id, why: `[Mock] Works on ${String(input.topic).toLowerCase()}.` })) };
  },
  // Demo: the type from the words in the file when it has any (see textOf), else from the file name.
  SORT: (ctx, files = []) => {
    const name = (ctx.match(/^FILE NAME: (.*)$/m)?.[1] ?? "").toLowerCase(), who = (ctx.match(/^RESIDENTS: (.*)$/m)?.[1] ?? "").split("; "), text = textOf(files[0]);
    const person = who.find((n) => n && (name.includes(n.split(" ")[0].toLowerCase()) || text.toLowerCase().includes(n.toLowerCase()))) ?? "";
    const folder = guessType(text, name), code = findCode(text) || findCode(name.toUpperCase());
    const docType = folder !== "proof" ? typeName(folder) : /gp|doctor/.test(name) ? "GP registration" : /referral/.test(name) ? "Referral" : /letter/.test(name) ? "Letter" : "Document";
    return { residentName: person, folder, code, docType, docDate: (text && iso(text, "Date")) || (name.match(/\d{4}-\d{2}-\d{2}/)?.[0] ?? ""), reason: `[Mock] From ${text ? "the words on the form" : `the file name "${name}"`}${code ? `; it says ${code}` : ""}.`, warnings: /password|login|passport/.test(name) ? ["This may hold a password, login or ID that should not be stored."] : [] };
  },
  READDOCS: (ctx, files = []) => {
    const texts = files.map(textOf);
    if (texts.some(Boolean)) return readText(files, texts);
    if (!/^ON FILE: /m.test(ctx)) return mockIntake(files);
    const r = JSON.parse(ctx.match(/^ON FILE: (.*)$/m)[1]), kinds = files.map((f) => ({ file: f.name, type: guessType("", f.name), code: findCode(String(f.name).toUpperCase()) }));
    const src = (k) => `${kinds.find((x) => x.type === k)?.code || typeName(k)}, p.1`;
    return {
      personName: r.name, age: null, moveIn: r.moveIn, needs: "",
      documents: kinds.map((k) => ({ ...k, title: typeName(k.type), personName: r.name, date: new Date().toISOString().slice(0, 10), signed: true, concerns: [] })),
      risks: r.risks.map((k) => ({ name: k.name, score: k.score >= 5 ? k.score - 1 : k.score, original: "", plan: k.score >= 5 ? "[Mock] Plan agreed with the resident at review." : "", source: src("risk") })),
      goals: [{ text: "[Mock] Keep the tenancy: rent paid on time every week.", risk: r.risks[0]?.name ?? "", source: src("plan") }, { text: "[Mock] Join a local group once a week.", risk: r.risks.at(-1)?.name ?? "", source: src("plan") }],
      summary: "[Mock] Read from the uploaded forms.",
      sources: { personName: src("needs"), age: "", moveIn: src("needs"), needs: "", summary: kinds.map((k) => k.code || typeName(k.type)).join(" and ") },
    };
  },

};
