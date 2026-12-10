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
    rmsDetails: z.string(),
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
  WELFARE: z.object({ line: z.string() }),
  ANALYSE: z.object({
    worked: z.array(z.object({ area: z.string(), kind: z.enum(["risk", "goal"]), moved: z.enum(["better", "same", "worse", "unclear"]), evidence: z.string(), source: z.string() })),
    achieved: z.array(z.object({ text: z.string(), proof: z.string(), source: z.string() })),
    openActions: z.array(z.object({ text: z.string(), due: z.string(), who: z.string(), source: z.string() })),
    journey: z.array(z.object({ risk: z.string(), now: z.number(), suggested: z.number(), why: z.string(), source: z.string() })),
    concerns: z.array(z.object({ text: z.string(), source: z.string() })),
    nextFocus: z.string(),
    questions: z.array(z.object({ text: z.string(), forRisk: z.string() })),
  }),
  READDOCS: z.object({
    personName: z.string(),
    moveIn: z.string(),
    documents: z.array(z.object({ kind: z.string(), date: z.string(), signed: z.boolean(), concerns: z.array(z.string()) })),
    risks: z.array(z.object({ name: z.string(), score: z.number().nullable(), plan: z.string() })),
    goals: z.array(z.object({ text: z.string(), risk: z.string() })),
    summary: z.string(),
  }),
};

// After signing: never throws, so a failed analysis can never block or undo the signed note.
export async function analyse(context, askFn = ask) {
  const meta = { at: new Date().toISOString(), by: "AI", model: MOCK ? "demo mock" : MODEL };
  try { return { ...meta, result: await askFn("ANALYSE", context) }; } catch (e) { return { ...meta, failed: true, error: String(e?.message ?? e) }; }
}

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

// Demo long RMS note: fictional, built only from facts in the request, so it passes the code checks.
const longDate = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
function mockRms(ctx) {
  const get = (k) => ctx.match(new RegExp(`^${k}: (.*)$`, "m"))?.[1] ?? "";
  const name = ctx.match(/RESIDENT: (\w+)/)?.[1] ?? "The resident", worker = ctx.match(/Worker: ([^.\n]+)\./)?.[1] ?? "the worker";
  const mode = { "Phone call": "by phone", "Video call": "by video call" }[ctx.match(/^SESSION: [^,]*, ([^.]+)\./m)?.[1]] ?? "face to face";
  const goals = get("SUPPORT PLAN GOALS WORKED ON"), proof = get("PROOF SAVED"), follow = get("FOLLOW-UP FROM LAST TIME");
  const steps = get("AGREED NEXT STEPS").split("; ").map((x) => x.match(/^(.+?) by (\d{4}-\d{2}-\d{2}), (.+)$/)).filter(Boolean).map((m) => `${m[1]}, by ${longDate(m[2])}, to be done by ${m[3]}`);
  const lc = (s) => s.charAt(0).toLowerCase() + s.slice(1);
  return [
    `On ${longDate(get("SESSION DATE"))}, ${name} and ${worker} met ${mode} to work on ${get("RISKS WORKED ON \\(SD-9\\)")}${goals && goals !== "[NOT GIVEN]" ? `, which links to the support plan goal: ${lc(goals)}` : ""}.${follow && follow !== "none" ? ` We started from the step agreed last time (${follow}).` : ""}`,
    `During the session we ${lc(ctx.match(/WORKER SUMMARY:\n([^\n]*)/)?.[1] ?? "[NOT GIVEN]").replace(/\.$/, "")}. As a result: ${get("WHAT CHANGED \\(worker\\)") || "[NOT GIVEN]"}.`,
    `${name} said: "${ctx.match(/RESIDENT'S OWN WORDS \(quote exactly\): "(.*)"$/m)?.[1] ?? ""}"`,
    proof === "none" ? `No proof was saved for this ${name} session, so it is recorded as talk only until the next step produces some.` : `Proof on file for ${name}: ${proof}.`,
    `Next step for ${name}: ${steps.join("; ") || "[NOT GIVEN]"}.`,
  ].join("\n\n");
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
  PREPARE: (ctx) => ({
    proofToCollect: ["Rent statement or payment screenshot showing this week's rent went out"],
    whereNow: "Week 6. Budget written last week; the open next step is to check it lasted the week.",
    plannedOutcome: "Rent paid on time by Fri, with the payment screenshot saved to Proofs; Alex keeps to the budget for a second week.",
    mainFocus: "Money and rent (7)",
    checkIns: ["Mental health (6)"],
    whyThisFocus: "Highest SD-9 score, and last session's next step was to check the budget.",
    questions: JSON.parse(ctx.match(/^LAST SESSION ANALYSIS \(AI, unconfirmed\): (\{.*\})$/m)?.[1] ?? "null")?.questions ?? [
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
      { heading: "Goal / risk", text: ctx.match(/RISKS WORKED ON \(SD-9\): ([^\n]*)/)?.[1] + "; " + ctx.match(/GOALS WORKED ON: ([^\n]*)/)?.[1], source: "plan" },
      { heading: "What we did", text: "[Mock] " + (ctx.match(/WORKER SUMMARY:\n([^\n]*)/)?.[1] ?? ""), source: "worker" },
      { heading: "What came out of it", text: "[Mock] " + (ctx.match(/WHAT CHANGED \(worker\): ([^\n]*)/)?.[1] ?? "[NOT GIVEN]") + ".", source: "worker" },
      { heading: "What changed", text: `${ctx.match(/RESIDENT: (\w+)/)?.[1] ?? "The resident"} said: "${ctx.match(/RESIDENT'S OWN WORDS \(quote exactly\): "(.*)"$/m)?.[1] ?? ""}"`, source: "resident" },
      { heading: "Proof", text: /PROOF SAVED: none/.test(ctx) ? "Talk only: no proof yet." : ctx.match(/PROOF SAVED: ([^\n]*)/)[1] + " (saved to Proofs).", source: "worker" },
    ],
    nextStep: "Thu 17 Dec: check the budget again.",
    rmsDetails: mockRms(ctx),
    crmSummary: "[Mock] Thu 10 Dec 2026, planned session with Alex (money and rent, SD-9 score 7). We reviewed the weekly budget together. Alex said he feels calmer about rent. Mental health check-in: no new concerns. Next: Thu 17 Dec, check the budget again.",
    questionsBeforeApproval: /PROOF SAVED: none/.test(ctx) ? ["Was proof saved? If so, what and where?"] : [],
    safeguardingFlag: false,
    safeguardingMessage: "",
  }),
  AUDIT: (ctx) => /PROOF SAVED: none/.test(ctx) ? {
    scores: { riskAssessed: 3, personCentred: 3, supportDelivered: 3, outcomeBased: 2, honestRecords: 3 },
    total: 14, rag: "AMBER",
    fixBeforeApproval: ["Add proof (receipt or reference) to Proofs."],
    goodPractice: ["Links clearly to the money risk."],
  } : ({
    scores: { riskAssessed: 4, personCentred: 4, supportDelivered: 3, outcomeBased: 4, honestRecords: 4 },
    total: 19, rag: "GREEN",
    fixBeforeApproval: [],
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
  ANALYSE: (ctx) => {
    const get = (k) => ctx.match(new RegExp(`^${k}: (.*)$`, "m"))?.[1] ?? "";
    const risks = get("RISKS").split("; ").filter(Boolean), goals = get("GOALS").split("; ").filter(Boolean), words = get("WORDS"), proof = get("PROOF"), steps = JSON.parse(get("NEXT STEPS") || "[]");
    const scores = Object.fromEntries(get("RISK SCORES").split("; ").map((x) => [x.replace(/ \d+$/, ""), +x.match(/\d+$/)?.[0]]));
    const main = risks[0] ?? "the main risk", step = steps[0]?.text ?? "the next step";
    return {
      worked: [...risks.map((area) => ({ area, kind: "risk", moved: words ? "better" : "unclear", evidence: words ? `"${words}"` : "No change recorded.", source: "Note: What changed" })),
        ...goals.map((area) => ({ area, kind: "goal", moved: "unclear", evidence: "[Mock] Worked on; no measure yet.", source: "Note: Goal / risk" }))],
      achieved: [{ text: get("OUTCOME") || "Nothing recorded", proof: proof === "none" ? "Talk only" : proof, source: "Note: What came out of it" }],
      openActions: steps.map((x) => ({ ...x, source: "Note: Next step" })),
      journey: risks.filter((x) => scores[x]).map((risk) => ({ risk, now: scores[risk], suggested: proof !== "none" ? Math.max(1, scores[risk] - 1) : scores[risk], why: proof !== "none" ? "[Mock] Outcome with proof on file; check at review." : "[Mock] Talk only, so no change suggested.", source: "Note: Proof" })),
      concerns: [],
      nextFocus: `${main}: follow up "${step}"`,
      questions: [{ text: `Did "${step}" happen? What came of it?`, forRisk: main }, { text: `In your own words, how is ${main.toLowerCase()} going this week?`, forRisk: main },
        ...goals.slice(0, 1).map((g) => ({ text: `What is the next small step towards "${g}"?`, forRisk: g }))],
    };
  },
  // Mock varies its wording when told a sentence was already used, so demo mode shows the copied-sentence check.
  WELFARE: (ctx) => {
    const [, how, news, next] = ctx.match(/how \w+ is: ([^.]+)\. Anything new: (.*)\. Next session confirmed: (\S+)\./);
    const name = ctx.match(/RESIDENT: (\w+)/)[1], when = new Date(next).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
    const feel = how === "OK" ? "OK" : how.toLowerCase(), bit = news === "no" ? "nothing new since last time" : `new this week: ${news}`;
    return { line: /DO NOT REPEAT/.test(ctx) ? `On the phone ${name} told me things are ${feel}, with ${bit}; we are meeting again ${when}.` : `How ${name} is: ${feel}, ${bit}. Next session booked for ${when}.` };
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
