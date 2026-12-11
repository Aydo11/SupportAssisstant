// Dev only: a FICTIONAL set of extra residents, to see the sidebar and Residents page with a big caseload.
// Writes its own data folder (never data/): added-residents.json plus a store.json with some audit results.
//   node scripts/many-residents.js --count 300 --out ../scratch/big
// To see it: $env:DATA_DIR="../scratch/big"; node server.js --demo   (sign in as a manager or admin)
import { writeFileSync, mkdirSync, readFileSync } from "node:fs";
import { resolve, join } from "node:path";

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const COUNT = Number(arg("count", 300)), OUT = resolve(arg("out", "data-big"));
let seed = 20261211; // the same data every run
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (list) => list[Math.floor(rand() * list.length)];
const FIRST = ["Sam", "Alex", "Jamie", "Robin", "Casey", "Morgan", "Taylor", "Jordan", "Riley", "Avery", "Quinn", "Drew", "Rowan", "Ellis", "Frankie", "Harper", "Kit", "Lee", "Max", "Nico"];
const LAST = ["Example", "Sample", "Test", "Demo", "Mock", "Specimen", "Placeholder", "Fictional", "Madeup", "Trial", "Pretend", "Dummy"];
const PROPS = ["Harbour Row", "Example Street", "Sample Road", "Test Lane", "Demo Avenue", "Fictional Close", "Placeholder Way", "Mock Terrace", "Specimen Grove", "Trial Court", "Pretend Place", "Dummy Drive"].map((s, i) => `${i * 3 + 4} ${s}`);
const WORKERS = ["Tom Hart", "Priya Example", "Lee Sample", "Mo Test"];
const day = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);

const base = JSON.parse(readFileSync(new URL("../data/residents.json", import.meta.url), "utf8"))[0]; // borrow the shape of a real demo record
const residents = [], store = {};
for (let i = 1; i <= COUNT; i++) {
  const name = `${pick(FIRST)} ${pick(LAST)} ${i}`, property = pick(PROPS), worker = pick(WORKERS), id = `big${i}`, room = `Room ${1 + (i % 30)}, ${property}`;
  const last = rand() < 0.08 ? null : Math.floor(rand() * 11); // days since the last visit; none means never seen
  residents.push({ ...base, id, name, property, room, worker, moveIn: day(40), hbClaim: { name, room, from: day(40) }, proofs: [],
    notes: last === null ? [] : [{ date: day(last), created: day(last), worker, text: "Need: settling in. Fictional visit note. Next step: keep in touch." }] });
  const r = rand();
  if (r < 0.5) store[id] = { roadmap: null, prep: null, draft: null, notes: [], audit: { rag: r < 0.04 ? "RED" : r < 0.15 ? "AMBER" : "GREEN", total: r < 0.04 ? 8 : r < 0.15 ? 13 : 17 } };
}
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, "added-residents.json"), JSON.stringify(residents));
writeFileSync(join(OUT, "store.json"), JSON.stringify(store));
console.log(`${COUNT} fictional residents in ${OUT}`);
