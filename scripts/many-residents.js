// Dev only: a FICTIONAL set of extra residents, to see the Residents page and the sidebar with a big caseload.
// Writes its own data folder (never data/): added-residents.json, properties.json (with providers) and a store.json
// with staff in three teams, audit results, risk plans, some reviews and some records requests.
//   node scripts/many-residents.js --count 1200 --props 64 --out ../scratch/big
//   node scripts/many-residents.js --count 15000 --agents 50 --batches 40 --out ../scratch/dawson   (Dawson at scale: 50 managing agents, council batches)
// To see it: $env:DATA_DIR="../scratch/big"; node server.js --demo   (sign in as a manager or admin)
import { writeFileSync, mkdirSync, readFileSync } from "node:fs";
import { resolve, join } from "node:path";

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const COUNT = Number(arg("count", 1200)), OUT = resolve(arg("out", "data-big"));
const NPROPS = Number(arg("props", Math.max(12, Math.ceil(COUNT / 19)))), AGENTS = Number(arg("agents", 1)), BATCHES = Number(arg("batches", 0));
let seed = 20261211; // the same data every run
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (list) => list[Math.floor(rand() * list.length)];
const FIRST = ["Sam", "Alex", "Jamie", "Robin", "Casey", "Morgan", "Taylor", "Jordan", "Riley", "Avery", "Quinn", "Drew", "Rowan", "Ellis", "Frankie", "Harper", "Kit", "Lee", "Max", "Nico"];
const LAST = ["Example", "Sample", "Test", "Demo", "Mock", "Specimen", "Placeholder", "Fictional", "Madeup", "Trial", "Pretend", "Dummy"];
const STREETS = ["Harbour Row", "Example Street", "Sample Road", "Test Lane", "Demo Avenue", "Fictional Close", "Placeholder Way", "Mock Terrace", "Specimen Grove", "Trial Court", "Pretend Place", "Dummy Drive"];
const PROVIDERS = ["Concept", "Dawson", "Windrush"];
// Three teams. Sam Patel is the demo manager, so signing in as sam.patel shows one team.
const MANAGERS = ["Sam Patel", "Dana Example", "Chris Sample"];
const WORKERS = MANAGERS.flatMap((m, t) => ["Tom Hart", "Priya Example", "Lee Sample", "Mo Test", "Ash Demo", "Bea Mock", "Cal Trial", "Dee Pretend"].map((w) => (t ? `${w} ${t + 1}` : w)).map((name) => ({ name, role: "worker", manager: m })));
WORKERS[0].name = "Jo Bloggs"; // the demo worker sign-in
const day = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);

const props = Array.from({ length: NPROPS }, (_, i) => {
  const name = `${i * 3 + 4} ${STREETS[i % STREETS.length]}${i >= STREETS.length ? ` ${Math.floor(i / STREETS.length) + 1}` : ""}`;
  return { id: `big-p${i + 1}`, name, address: { lines: [name, "Example Town", ""], postcode: "" }, rooms: Array.from({ length: 30 }, (_, k) => `Room ${k + 1}`), formSet: "", managingAgent: i % AGENTS ? `${STREETS[i % AGENTS % STREETS.length].split(" ")[0]} Support Agency ${i % AGENTS}` : "Northgate Support Partners", provider: PROVIDERS[i % 3] };
});
const base = JSON.parse(readFileSync(new URL("../data/residents.json", import.meta.url), "utf8"))[0]; // borrow the shape of a real demo record
const residents = [], links = {}, store = { _staff: [...MANAGERS.map((name) => ({ name, role: "manager", manager: "" })), ...WORKERS], _recReqs: [], _recEvents: [] };
const used = new Map();
for (let i = 1; i <= COUNT; i++) {
  const p = props[(i - 1) % NPROPS], worker = pick(WORKERS).name, id = `big${i}`, n = used.get(p.id) ?? 0;
  used.set(p.id, n + 1);
  const name = `${pick(FIRST)} ${pick(LAST)} ${i}`, room = `Room ${n + 1}, ${p.name}`, moveIn = day(20 + Math.floor(rand() * 400));
  const last = rand() < 0.08 ? null : Math.floor(rand() * 14); // days since the last visit; none means never seen
  const risks = base.risks.map((k) => ({ ...k, score: 1 + Math.floor(rand() * 9) }));
  residents.push({ ...base, id, name, dob: `${1960 + Math.floor(rand() * 45)}-0${1 + Math.floor(rand() * 9)}-1${Math.floor(rand() * 9)}`, property: p.name, room, worker, moveIn, hbClaim: { name, room, from: moveIn }, proofs: [], risks,
    notes: last === null ? [] : [{ date: day(last), created: day(last), worker, text: "Need: settling in. Fictional visit note. Next step: keep in touch." }] });
  links[id] = p.id;
  const s = (store[id] = { roadmap: null, prep: null, draft: null, notes: [] }), r = rand();
  if (r < 0.6) {
    const total = r < 0.06 ? 8 : r < 0.18 ? 13 : 17, rag = total < 10 ? "RED" : total < 15 ? "AMBER" : "GREEN", when = day(Math.floor(rand() * 150));
    s.audit = { rag, total, today: when };
    s.auditHistory = [{ date: when, score: total, rag }];
  }
  if (rand() < 0.5) s.riskPlans = risks.filter((k) => k.score >= 5).map((k) => ({ risk: k.name, text: "Fictional plan.", by: worker, at: `${day(10)}T10:00:00Z` }));
  if (rand() < 0.04) store._recReqs.push({ id: `RQ-${String(store._recReqs.length + 1).padStart(3, "0")}`, from: "Birmingham City Council HB", fromName: "", requestDate: day(3), due: day(-10), wants: ["notes"], ref: "", note: "Fictional request.", residentIds: [id], by: "Alex Reid", at: `${day(3)}T09:00:00Z` });
}
// Council batches of up to 200 tenants each, some partly ready, for the RSL's Record requests tab.
for (let b = 0; b < BATCHES; b++) {
  const size = 20 + Math.floor(rand() * 181), start = Math.floor(rand() * (COUNT - size)), ids = Array.from({ length: size }, (_, k) => `big${start + k + 1}`);
  const id = `RQ-${String(store._recReqs.length + 1).padStart(3, "0")}`, due = day(10 - Math.floor(rand() * 30));
  store._recReqs.push({ id, name: `Birmingham CC request HB/${2026}/${100 + b}`, from: "Birmingham City Council HB", fromName: "", requestDate: day(25), due, wants: ["notes", "licence"], ref: `HB/2026/${100 + b}`, note: "Fictional batch.", residentIds: ids, by: "Alex Reid", at: `${day(25)}T09:00:00Z` });
  for (const rid of ids) if (rand() < 0.6) store._recEvents.push({ req: id, id: rid, op: "ready", items: ["notes", "licence"], reason: "", gaps: [], by: "Jo Bloggs", role: "worker", at: `${day(Math.floor(rand() * 20))}T10:00:00Z` });
}
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, "added-residents.json"), JSON.stringify(residents));
writeFileSync(join(OUT, "properties.json"), JSON.stringify({ properties: props, links }));
writeFileSync(join(OUT, "store.json"), JSON.stringify(store));
console.log(`${COUNT} fictional residents in ${NPROPS} properties, in ${OUT}`);
