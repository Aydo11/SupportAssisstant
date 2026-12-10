// Claude calls for the four modes. Each returns schema-checked JSON.
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import * as z from "zod/v4";
import { readFileSync } from "node:fs";

const SYSTEM = readFileSync(new URL("./prompts/system.md", import.meta.url), "utf8");
const MODEL = "claude-opus-5-5";
export const MOCK = process.env.MOCK_AI === "1" || process.argv.includes("--demo");
const client = MOCK ? null : new Anthropic();

const Item = z.object({ title: z.string(), why: z.string() });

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
    scores: z.object(Object.fromEntries(["riskAssessed", "personCentred", "supportDelivered", "outcomeBased", "honestRecords"].map((k) => [k, z.object({ score: z.number(), why: z.string() })]))),
    actions: z.array(z.object({ who: z.enum(["worker", "manager"]), due: z.string(), text: z.string() })),
    summary: z.string(),
  }),
  READDOCS: z.object({
    personName: z.string(),
    moveIn: z.string(),
    documents: z.array(z.object({ kind: z.string(), date: z.string(), signed: z.boolean(), concerns: z.array(z.string()) })),
    risks: z.array(z.object({ name: z.string(), score: z.number().nullable(), plan: z.string() })),
    goals: z.array(z.object({ text: z.string(), risk: z.string() })),
    summary: z.string(),
  }),
  // AI-first modes. Code checks every reply before anything is shown or saved (see public/aicore.js).
  FLAGS: z.object({ flags: z.array(z.object({ type: z.enum(["safeguarding", "compliance", "tip"]), quote: z.string(), reason: z.string() })) }),
  EDIT: z.object({ changes: z.array(z.object({ section: z.string(), before: z.string(), after: z.string(), why: z.string() })), cannotDo: z.string() }),
  SEARCH: z.object({
    kind: z.enum(["resident", "note", "proof", "flag"]), resident: z.string(), property: z.string(), worker: z.string(),
    words: z.array(z.string()), without: z.array(z.string()), from: z.string(), to: z.string(), late: z.boolean(),
    flagType: z.enum(["any", "safeguarding", "compliance", "tip"]), flagStatus: z.enum(["any", "open", "resolved"]), latest: z.boolean(), explain: z.string(),
  }),
  ASK: z.object({ known: z.boolean(), answer: z.string(), sources: z.array(z.object({ noteId: z.string(), quote: z.string() })) }),
  DIGEST: z.object({ summary: z.string(), priorities: z.array(z.string()) }),
};

// files: [{ type: "application/pdf" | "image/png" | "image/jpeg", data: base64 }], sent before the text.
export async function ask(mode, context, files = []) {
  if (MOCK) return mocks[mode](context);
  const docs = files.map((f) => ({ type: f.type === "application/pdf" ? "document" : "image", source: { type: "base64", media_type: f.type, data: f.data } }));
  const res = await client.beta.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: mode.endsWith("AUDIT") ? "high" : "medium", format: betaZodOutputFormat(schemas[mode]) },
    system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: [...docs, { type: "text", text: `MODE: ${mode}\nToday: ${new Date().toDateString()}\n\n${context}` }] }],
  });
  if (res.stop_reason === "refusal") throw new Error("The assistant declined this request. Please check the input with your manager.");
  if (!res.parsed_output) throw new Error("The assistant's reply could not be read. Please try again.");
  return res.parsed_output;
}

// shortcut: canned replies so the app runs with no API key (MOCK_AI=1); demo only.
const mocks = {
  PLAN: () => ({
    weeks: [
      { week: 1, title: "Money: where it goes", outcome: "Alex lists his income and bills, and rent is paid on a set day.", risk: "Money 7", proof: "Payment set-up" },
      { week: 2, title: "Feeling steadier", outcome: "Alex picks one daily routine and knows what talking therapies could offer.", risk: "Mental health 6", proof: "Routine in his words" },
      { week: 3, title: "First budget", outcome: "Alex has a weekly budget he understands.", risk: "Money 7", proof: "Budget copy" },
      { week: 4, title: "Getting active", outcome: "A local football or walking group is found.", risk: "Isolation 4", proof: "Group details" },
    ],
    gaps: ["Money (7) and mental health (6) have no signed risk management plan (SD-9)."],
  }),
  PREPARE: () => ({
    proofToCollect: ["Rent statement or payment screenshot showing this week's rent went out"],
    whereNow: "Week 6. Budget written last week.",
    plannedOutcome: "Alex keeps to his budget for a second week and pays rent on time.",
    mainFocus: "Money and rent (7)",
    checkIns: ["Mental health (6)"],
    whyThisFocus: "Highest SD-9 score, and last session's next step was to check the budget.",
    questions: [
      { text: "Last week we wrote a budget. Did it last the whole week?", forRisk: "Money 7" },
      { text: "Has this week's rent and service charge gone out?", forRisk: "Money 7" },
      { text: "In your own words, how do you feel about money this week?", forRisk: "Money 7" },
      { text: "How has your mood been this week?", forRisk: "Mental health 6" },
    ],
    before: [{ title: "Read last week's note", why: "You agreed to check the budget." }, { title: "Tell a colleague your visit times", why: "Lone working." }],
    bring: [{ title: "Printed budget and a pen", why: "Alex prefers paper." }],
    after: [{ title: "Save proof the same day", why: "A note without proof counts as talk only." }],
  }),
  WRITE: (ctx) => ({
    sections: [
      { heading: "Need", text: "Money and rent (SD-9 score 7).", source: "plan" },
      { heading: "What we did", text: "[Mock] Written from the worker's summary: " + (ctx.match(/WORKER SUMMARY:\n([^\n]*)/)?.[1] ?? ""), source: "worker" },
      { heading: "What changed for Alex", text: `[Mock] From Alex's answers. ${[...ctx.matchAll(/^RESIDENT ANSWER \(as typed\): (.+)$/gm)].map((m) => m[1]).join(" ")}`.trim(), source: "resident" },
    ],
    nextStep: "Thu 17 Dec: check the budget again.",
    crmSummary: "[Mock] Thu 10 Dec 2026, planned session with Alex (money and rent, SD-9 score 7). We reviewed the weekly budget together. Alex said he feels calmer about rent. Mental health check-in: no new concerns. Next: Thu 17 Dec, check the budget again.",
    questionsBeforeApproval: ["Was proof saved? If so, what and where?"],
    safeguardingFlag: false,
    safeguardingMessage: "",
  }),
  AUDIT: () => ({
    scores: { riskAssessed: 3, personCentred: 3, supportDelivered: 3, outcomeBased: 2, honestRecords: 3 },
    total: 14, rag: "AMBER",
    fixBeforeApproval: ["Add proof (receipt or reference) to Proofs."],
    goodPractice: ["Links clearly to the money risk."],
  }),
  FILEAUDIT: () => ({
    scores: {
      riskAssessed: { score: 2, why: "[Mock] Risks are scored, but the 5+ risks have no risk management plan." },
      personCentred: { score: 3, why: "[Mock] Notes quote the resident and follow their goals." },
      supportDelivered: { score: 2, why: "[Mock] Some weeks have no session." },
      outcomeBased: { score: 2, why: "[Mock] Some proof on file; several sessions are talk only." },
      honestRecords: { score: 3, why: "[Mock] Notes are signed; one was written late." },
    },
    actions: [
      { who: "worker", due: "2026-12-17", text: "[Mock] Write a risk management plan for each risk scored 5+, with the resident." },
      { who: "worker", due: "2026-12-12", text: "[Mock] For each missing week, write a LATE ENTRY saying no session took place and why. Do not write up sessions that did not happen." },
      { who: "manager", due: "2026-12-19", text: "[Mock] Check and sign the new risk management plans." },
    ],
    summary: "[Mock] The file shows real work on money, but there are gaps in weekly support and no plans for the highest risks.",
  }),
  FLAGS: (ctx) => {
    const note = ctx.split("DRAFT NOTE:\n")[1] ?? "", worry = note.match(/\b(worried|scared|frightened|threatened)\b/i), we = note.match(/We [^.]{10,}\./);
    return { flags: [
      ...(worry ? [{ type: "safeguarding", quote: worry[0], reason: `[Mock] "${worry[0]}" needs a follow-up question: who or what, and is the resident safe tonight?` }] : []),
      ...(we ? [{ type: "tip", quote: we[0], reason: "[Mock] Say what changed for the resident because of this, in their words if you have them." }] : []),
    ] };
  },
  EDIT: (ctx) => {
    const instruction = ctx.match(/^INSTRUCTION: (.*)$/m)?.[1] ?? "", fix = ctx.match(/^FIX TEXT: (.*)$/m)?.[1];
    const sections = JSON.parse(ctx.match(/^SECTIONS: (.*)$/m)?.[1] ?? "[]");
    if (/^LOCKED: yes/m.test(ctx)) return { changes: [{ section: "Late entry", before: "", after: `[Mock] Clarification added at the worker's request (${instruction}). The original note above is unchanged.`, why: `Worker asked: ${instruction}` }], cannotDo: "" };
    const inSec = (t) => sections.find((s) => s.text.includes(t));
    if (fix && inSec(fix)) {
      const after = fix.replace(/\b(discussed|talked about|chatted|spoke about)\b/gi, "worked through").replace(/\b(Sam|Alex)( \w+)?\b/g, "another resident");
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
  DIGEST: (ctx) => {
    const d = JSON.parse(ctx.match(/^DIGEST: (.*)$/m)?.[1] ?? "{}"), n = (k) => (Array.isArray(d[k]) ? d[k].length : d[k]?.total ?? 0);
    return { summary: `[Mock] This week: ${n("risks")} risk items, ${n("gaps")} gaps in support, ${n("reviews")} reviews and ${n("audit")} notes that could fail audit.`, priorities: ["[Mock] Start with any open safeguarding flag.", "[Mock] Then write risk plans for scores of 5 or more."] };
  },
  // Mock pretends the new forms show each 5+ risk one point lower, with a plan.
  READDOCS: (ctx) => {
    const r = JSON.parse(ctx.match(/^ON FILE: (.*)$/m)[1]);
    return {
      personName: r.name, moveIn: r.moveIn,
      documents: ["SD-1", "SD-9", "SD-11"].map((kind) => ({ kind, date: new Date().toISOString().slice(0, 10), signed: true, concerns: [] })),
      risks: r.risks.map((k) => ({ name: k.name, score: k.score >= 5 ? k.score - 1 : k.score, plan: k.score >= 5 ? "[Mock] Plan agreed with the resident at review." : "" })),
      goals: [{ text: "[Mock] Keep the tenancy: rent paid on time every week.", risk: r.risks[0]?.name ?? "" }, { text: "[Mock] Join a local group once a week.", risk: r.risks.at(-1)?.name ?? "" }],
      summary: "[Mock] Read from the uploaded forms.",
    };
  },
};
