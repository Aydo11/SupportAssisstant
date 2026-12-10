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
// The only "AI suggests" flags the file audit may raise.
export const FLAG_CODES = ["VAGUE_NOTES", "NO_OUTCOMES", "COPY_PASTE", "RISK_NOT_IN_ASSESSMENT", "MISSED_DISCLOSURE", "RISK_SCORE_MISMATCH", "RECORDS_CONFLICT"];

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
  READDOCS: z.object({
    personName: z.string(),
    moveIn: z.string(),
    documents: z.array(z.object({ kind: z.string(), date: z.string(), signed: z.boolean(), concerns: z.array(z.string()) })),
    risks: z.array(z.object({ name: z.string(), score: z.number().nullable(), plan: z.string() })),
    goals: z.array(z.object({ text: z.string(), risk: z.string() })),
    summary: z.string(),
  }),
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
      { heading: "What changed for Alex", text: "[Mock] From Alex's answers.", source: "resident" },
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
        { name: "SD-1 Needs assessment", date: "", status: "OK", note: "[Mock] Signed and about this person." },
        { name: "SD-9 Risk assessment", date: "", status: "Issues", note: "[Mock] Scored, but 5+ risks have no management plan." },
        { name: "SD-11 Support plan", date: "", status: "Issues", note: "[Mock] Goals are generic and not dated." },
        { name: "3-month review", date: "", status: "Not done", note: "[Mock] No review on file yet." },
        { name: "Licence", date: "", status: "OK", note: "[Mock] Signed on move-in day." },
      ],
      findings: [
        { severity: "High", title: "[Mock] High risks without a plan", detail: "[Mock] Carried over from the rule checks.", evidence: "No risk management plans written yet", source: "SD-9 Risk assessment" },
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
      flags: [{ code: "NO_OUTCOMES", detail: "[Mock] Some notes record talk with no output.", source: "Notes" }, { code: "RISK_SCORE_MISMATCH", detail: "[Mock] Notes suggest the money score may have changed since assessment.", source: "SD-9 and recent notes" }],
    };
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
