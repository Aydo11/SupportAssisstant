// Scale test for the RSL governance page (docs/rsl-governance.md). Makes a FICTIONAL dataset of tenant facts in its own file
// (never data/store.json), then times loading it, the roll-up and the drill-downs.
//   node scripts/rsl-scale.js                       150,000 tenants, 40 managing agents → data/rsl-scale.json
//   node scripts/rsl-scale.js --tenants 2000 --agents 8 --out data/rsl-demo.json
//   node scripts/rsl-scale.js --mixed --agents 500   500 agents of mixed size: every 25th has 1,000 tenants in 200 properties
// To see it in the app: $env:RSL_DATA="data/rsl-scale.json"; node server.js --demo
import { writeFileSync, readFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { rollup, tenantRow, addDays, DEFAULTS, flatOf, listOf, monthsOf, tenantSummary } from "../governance.js";
import { AREAS } from "../audit.js";
import { ragFor } from "../audit.js";

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const MIXED = process.argv.includes("--mixed"), TENANTS = Number(arg("tenants", 150000)), AGENTS = Number(arg("agents", 40)), OUT = resolve(arg("out", "data/rsl-scale.json"));
const today = new Date().toISOString().slice(0, 10);

// Seeded random numbers, so every run makes the same data.
let seed = 20261210;
const rand = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const int = (a, b) => a + Math.floor(rand() * (b - a + 1));
const pick = (list) => list[Math.floor(rand() * list.length)];
const A = ["Northgate", "Riverside", "Oakfield", "Harbour", "Brookvale", "Elmstead", "Kingsmere", "Ashworth", "Fernhill", "Larkspur", "Millbrook", "Westcliff", "Thornbury", "Greystone", "Hollins", "Marlow"];
const B = ["Support Partners", "Housing Services", "Living", "Care and Support", "Community Homes", "Pathways"];
const STREETS = ["Example Street", "Sample Road", "Test Lane", "Demo Avenue", "Fictional Close", "Placeholder Way", "Mock Terrace", "Specimen Grove"];
const LETTERS = "ABCDEFGHJKLMNPRSTW";

function generate() {
  const facts = [];
  let made = 0, prop = 0;
  for (let a = 0; a < AGENTS; a++) {
    const agent = `${A[a % A.length]} ${B[Math.floor(a / A.length) % B.length]}${a >= A.length * B.length ? ` ${a}` : ""}`;
    const quality = rand(), dropping = a === 3; // one agent whose files got worse this month, so the drop flag shows
    const big = MIXED && a % 25 === 0, share = MIXED ? (big ? 1000 : int(20, 400)) : Math.round(TENANTS / AGENTS) + (a === AGENTS - 1 ? TENANTS - Math.round(TENANTS / AGENTS) * AGENTS : 0);
    const providers = Array.from({ length: int(1, 4) }, (_, i) => `${A[(a + i + 5) % A.length]} Scheme`);
    for (let n = 0; n < share;) {
      const size = Math.min(big ? 5 : int(4, 10), share - n), propertyId = `sp${++prop}`, property = `${int(1, 240)} ${pick(STREETS)}, Unit ${prop}`, provider = pick(providers);
      for (let k = 0; k < size; k++, n++) {
        const audited = rand() < 0.55 + quality * 0.4, autoRed = audited && rand() < 0.04 * (1.2 - quality);
        const score = audited ? (autoRed ? int(2, 12) : Math.max(0, Math.min(20, Math.round(8 + quality * 10 + (rand() - 0.5) * 8)))) : null;
        const sessions = int(0, 13), rag = audited ? ragFor(score, autoRed ? ["Auto-RED"] : []) : null;
        facts.push({ ref: `T-${(++made).toString(16).toUpperCase().padStart(10, "0")}`, initials: pick(LETTERS) + pick(LETTERS), agent, provider, propertyId, property,
          moveIn: addDays(today, -int(5, 900)), archived: rand() < 0.03,
          auditDate: audited ? addDays(today, -int(0, 200)) : null, score, rag, autoRed,
          prevScore: audited && rand() < 0.7 ? Math.min(20, score + (dropping ? int(3, 6) : int(-2, 2))) : null,
          sessions, onDay: Math.round(sessions * (0.6 + quality * 0.4)), withProof: Math.round(sessions * rand()),
          lastContact: rand() < 0.97 ? addDays(today, -int(0, 30 - Math.round(quality * 12))) : null,
          safeguarding: rand() < 0.012 ? int(1, 2) : 0, safeguardingSince: null,
          redTasks: rag === "RED" ? int(0, 3) : 0, redNoTasks: rag === "RED" && rand() < 0.3, overdueTasks: rand() < 0.08 ? int(1, 3) : 0 });
        const f = facts.at(-1);
        if (f.safeguarding) f.safeguardingSince = addDays(today, -int(0, 40));
        // The tenant summary's detail: area scores, risk scores, a short audit history. Fictional, made from the score.
        f.hist = audited ? [...(f.prevScore != null ? [[addDays(f.auditDate, -int(60, 120)), f.prevScore]] : []), [f.auditDate, score]] : [];
        f.weekly = Array.from({ length: 12 }, () => int(0, 2)); f.longestGap = int(3, 40); f.openActions = int(0, 4); f.nextDue = f.openActions ? addDays(today, int(-5, 20)) : null;
        f.d = { areas: audited ? Object.keys(AREAS).map((k) => [k, Math.max(0, Math.min(4, Math.round(score / 5 + (rand() - 0.5) * 2))), "Fictional reason for the scale test."]) : [],
          findings: rag === "RED" ? [["critical", "Fictional critical finding."]] : [], risks: ["Money", "Mental health", "Health", "Housing"].slice(0, int(1, 4)).map((r) => [r, int(1, 9), pick(["Linked", "Partly", "GAP"])]), gaps: int(0, 3) };
      }
    }
  }
  return facts;
}

const time = (label, fn) => { const t = performance.now(), out = fn(); console.log(`${label.padEnd(44)} ${(performance.now() - t).toFixed(0).padStart(6)} ms`); return out; };
console.log(`Fictional dataset: ${TENANTS.toLocaleString()} tenants, ${AGENTS} managing agents (${today})`);
const facts = time("Generate", generate);
mkdirSync(dirname(OUT), { recursive: true });
time("Write the file", () => writeFileSync(OUT, JSON.stringify({ fictional: true, made: today, facts })));
const loaded = time("Read and parse the file (server start)", () => JSON.parse(readFileSync(OUT, "utf8")).facts);
const g = time("Roll-up, first time (RSL home page)", () => rollup(loaded, today, DEFAULTS));
for (let i = 0; i < 3; i++) time(`Roll-up again (run ${i + 2})`, () => rollup(loaded, today, DEFAULTS));
const home = time("Build the home-page answer (JSON)", () => JSON.stringify({ overall: g.overall, agents: g.agents.map(({ properties, ...a }) => a), flags: g.flags }));
const a = g.agents[0];
const drill = time(`Drill into ${a.name} (${a.properties.length} properties)`, () => JSON.stringify(a.properties.map(({ rows, ...p }) => p)));
time("Drill into one property (anonymised rows)", () => JSON.stringify(a.properties[0].rows.map((f) => tenantRow(f, today, DEFAULTS))));
const flat = time("Flatten for paged lists (once per roll-up)", () => flatOf(g));
time("List: agents page 1, worst first", () => listOf(g, "agents", {}));
time("List: agents sorted by proof %, page 5", () => listOf(g, "agents", { sort: "proofPct", page: 5 }));
time("List: every RED tenant, page 1", () => listOf(g, "tenants", { rag: "RED" }));
time("List: tenants searched by reference", () => listOf(g, "tenants", { q: "T-00000ABC" }));
const biggest = [...g.agents].sort((x, y) => y.tenants - x.tenants)[0];
time(`List: ${biggest.name} tenants (${biggest.tenants}), sorted by score`, () => listOf(g, "tenants", { agent: biggest.name, sort: "score" }));
time(`Agent profile: 12-month trend for ${biggest.name}`, () => monthsOf(biggest.properties.flatMap((p) => p.rows), today, 12));
time("RSL home: 6-month trend for every tenant", () => monthsOf([...flat.byRef.values()], today));
time("Tenant summary", () => tenantSummary(g, flat.tenants[1234].ref));
console.log(`\nTenants counted ${g.overall.tenants.toLocaleString()} (archived left out) · agents ${g.agents.length} · flags ${g.flags.length}`);
console.log(`Overall ${g.overall.avg}/20 ${g.overall.avgRag} · coverage ${g.overall.coverage}% · home answer ${(home.length / 1024).toFixed(0)} KB · agent drill ${(drill.length / 1024).toFixed(0)} KB`);
console.log(`Saved to ${OUT}. Memory in use: ${(process.memoryUsage().heapUsed / 1048576).toFixed(0)} MB`);
