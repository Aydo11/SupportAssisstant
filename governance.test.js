import test from "node:test";
import assert from "node:assert/strict";
import { rollup, factsOf, tenantRow, checkSettings, requestFrom, replyFrom, requestState, NO_AGENT, DEFAULTS } from "./governance.js";

const T = "2026-12-10";
// A fact row with sensible defaults: audited this week, seen yesterday, no flags.
const f = (o = {}) => ({ ref: "T-X", initials: "AB", agent: "Agent A", provider: "Scheme 1", propertyId: "p1", property: "1 Road", moveIn: "2026-01-01", archived: false,
  auditDate: "2026-12-01", score: 16, rag: "GREEN", autoRed: false, prevScore: null, sessions: 4, onDay: 4, withProof: 4, lastContact: "2026-12-09",
  safeguarding: 0, safeguardingSince: null, redTasks: 0, redNoTasks: false, overdueTasks: 0, ...o });

test("rollup: averages are weighted by tenants, not a mean of agent means", () => {
  const facts = [f({ score: 20 }), f({ agent: "Agent B", propertyId: "p2", score: 10, rag: "AMBER" }), f({ agent: "Agent B", propertyId: "p2", score: 10, rag: "AMBER" }), f({ agent: "Agent B", propertyId: "p3", score: 10, rag: "AMBER" })];
  const g = rollup(facts, T);
  assert.equal(g.overall.avg, 12.5); // (20+10+10+10)/4, not (20+10)/2 = 15
  assert.equal(g.overall.tenants, 4);
  assert.equal(g.agents.reduce((s, a) => s + a.tenants, 0), 4, "agents add up to the RSL total");
  const b = g.agents.find((a) => a.name === "Agent B");
  assert.equal(b.properties.reduce((s, p) => s + p.tenants, 0), b.tenants, "properties add up to the agent");
  assert.equal(g.agents[0].name, "Agent B", "worst first");
});

test("rollup: unaudited tenants are shown as not audited, not as zero; archived are left out", () => {
  const g = rollup([f({ score: 18 }), f({ score: null, rag: null, auditDate: null }), f({ score: 0, rag: "RED", archived: true })], T);
  assert.equal(g.overall.tenants, 2);
  assert.equal(g.overall.avg, 18);
  assert.equal(g.overall.rag.none, 1);
  assert.equal(g.overall.coverage, 50);
});

test("rollup: coverage, % on the day and % with proof are summed then divided once", () => {
  const g = rollup([f({ sessions: 10, onDay: 10, withProof: 5 }), f({ sessions: 0, onDay: 0, withProof: 0, auditDate: "2026-06-01" })], T);
  assert.equal(g.overall.onDayPct, 100);
  assert.equal(g.overall.proofPct, 50);
  assert.equal(g.overall.coverage, 50, "an audit older than the audit frequency is not current");
  assert.equal(rollup([f({ sessions: 0, onDay: 0, withProof: 0 })], T).overall.proofPct, null, "no sessions: nothing to measure, not 0%");
});

test("rollup: flags say what, how many, where and since when", () => {
  const g = rollup([
    f({ autoRed: true, rag: "RED", score: 6, auditDate: "2026-11-20", redNoTasks: true }),
    f({ propertyId: "p2", property: "2 Road", safeguarding: 2, safeguardingSince: "2026-12-02" }),
    f({ propertyId: "p2", property: "2 Road", lastContact: "2026-11-01" }),
    f({ lastContact: null, moveIn: "2026-11-25" }), // never seen since moving in 15 days ago
    f({ auditDate: null, score: null, rag: null, moveIn: "2026-01-01" }),
    f({ agent: "", propertyId: "p9", property: "9 Road" }),
  ].map((x) => ({ ...x, agent: x.agent || NO_AGENT })), T);
  const by = (k) => g.flags.find((x) => x.kind === k);
  assert.deepEqual([by("autoRed").count, by("autoRed").since, by("autoRed").where[0].name], [1, "2026-11-20", "1 Road"]);
  assert.deepEqual([by("safeguarding").count, by("safeguarding").since], [2, "2026-12-02"]);
  assert.equal(by("noContact").count, 2); assert.equal(by("noContact").since, "2026-11-01"); assert.equal(by("noContact").label, "No contact for 14+ days");
  assert.equal(by("redNoTasks").count, 1);
  assert.equal(by("auditOverdue").since, "2026-04-01"); // move-in + 90 days
  assert.equal(by("noAgent").where[0].name, "9 Road");
  assert.ok(g.flags.findIndex((x) => x.level === 0) < g.flags.findIndex((x) => x.level === 2), "most urgent first");
});

test("rollup: a sharp drop since last month and an average below the minimum are flagged; settings change them", () => {
  const facts = [f({ score: 11, rag: "AMBER", prevScore: 16 }), f({ score: 13, rag: "AMBER", prevScore: 16 })];
  const g = rollup(facts, T);
  assert.equal(g.agents[0].trend, -4);
  assert.equal(g.flags.find((x) => x.kind === "drop").detail, "16 → 12 out of 20");
  assert.equal(g.flags.find((x) => x.kind === "belowMin").count, 2);
  const loose = rollup(facts, T, { ...DEFAULTS, minScore: 10, dropPoints: 5 });
  assert.ok(!loose.flags.some((x) => x.kind === "drop" || x.kind === "belowMin"));
});

test("factsOf and tenantRow: the RSL gets initials, a reference and figures; never the name, id or note text", () => {
  const r = { id: "alex", name: "Alex Sample", moveIn: "2026-11-01", risks: [], proofs: [{ name: "letter.pdf", date: "2026-12-08" }],
    notes: [{ id: "alex-s0", date: "2026-12-08", created: "2026-12-08", worker: "Jo Bloggs", text: 'Alex said "I am scared of him". Next step: GP.' }] };
  const s = { audit: { today: "2026-12-01", total: 7, rag: "RED", autoRed: ["No records"] }, flags: [{ status: "open", type: "safeguarding", noteId: "alex-s0", reason: "Disclosure about a partner", at: "2026-12-08T10:00:00Z" }] };
  const facts = factsOf(r, s, { id: "p1", name: "1 Road", managingAgent: "Agent A", provider: "Scheme 1" }, T, "T-ABC123");
  const row = tenantRow(facts, T), out = JSON.stringify([facts, row, rollup([facts], T).flags]);
  for (const secret of ["Alex Sample", "alex", "scared", "Disclosure", "Jo Bloggs", "letter.pdf"]) assert.ok(!out.includes(secret), `leaks ${secret}`);
  assert.deepEqual([row.initials, row.ref, row.safeguarding, facts.redNoTasks, facts.withProof, facts.onDay], ["AS", "T-ABC123", 1, true, 1, 1]);
});

test("settings and requests: validated, and replies are new entries", () => {
  assert.throws(() => checkSettings({ minScore: 25, auditDays: 90, noContactDays: 14, dropPoints: 2 }), /Minimum score/);
  assert.deepEqual(checkSettings({ minScore: "12", auditDays: "60", noContactDays: "7", dropPoints: "3" }), { minScore: 12, auditDays: 60, noContactDays: 7, dropPoints: 3 });
  assert.throws(() => requestFrom({ agent: "Nobody", kind: "audit", due: T, by: "R", note: "x" }, ["Agent A"], T, 0), /managing agent/);
  assert.throws(() => requestFrom({ agent: "Agent A", kind: "audit", due: "2026-12-01", by: "R", note: "x" }, ["Agent A"], T, 0), /due date/);
  const q = requestFrom({ agent: "Agent A", kind: "plan", due: "2026-12-20", by: "RSL officer", note: "Coverage is 40%" }, ["Agent A"], T, 0, "t");
  assert.equal(requestState([q], [], T)[0].status, "open");
  assert.equal(requestState([q], [], "2026-12-21")[0].status, "overdue");
  assert.throws(() => replyFrom(q, { by: "Agent", text: "" }), /what was done/);
  assert.equal(requestState([q], [replyFrom(q, { by: "Agent", text: "Plan sent" })], "2026-12-21")[0].status, "done");
});
