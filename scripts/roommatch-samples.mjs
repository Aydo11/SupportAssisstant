// Made-up RoomMatch exports for trying "Import from RoomMatch" (fictional people only, demo properties and staff).
// Run `node scripts/roommatch-samples.mjs` to write them to samples/roommatch. The same every time.
import { writeFileSync, mkdirSync } from "node:fs";
import { deflateRawSync, crc32 } from "node:zlib";
import { pdf } from "./fake-forms.js";

const csv = (rows) => rows.map((r) => r.map((c) => (/[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : c)).join(",")).join("\r\n") + "\r\n";

// Residents export: RoomMatch-style headings. Kit Demo is already on Pathway (demo resident), so shows as "existing".
export const RESIDENTS = [
  ["Tenant ID", "Tenant Name", "Property", "Room", "Start Date", "DOB", "Support Worker"],
  ["RM1001", "Nadia Fictive", "10 Example Street", "Room 3", "02/06/2026", "14/05/1991", "Jo Bloggs"],
  ["RM1002", "Owen Madeup", "10 Example Street", "Room 4", "15/07/2026", "02/09/1986", "Jo Bloggs"],
  ["RM1003", "Tess Imaginary", "22 Sample Road", "Room 1", "01/08/2026", "21/11/1999", "Jo Bloggs"],
  ["RM1004", "Victor Pretend", "4 Harbour Row", "Room 1", "20/08/2026", "07/01/1978", "Sam Patel"],
  ["RM1005", "Kit Demo", "4 Harbour Row", "Room 3", "01/09/2026", "11/03/1995", "Jo Bloggs"],
];

// Support log: about 60 rows. Some rows give only the ID, some only the name. Includes gaps, late entries, a batch-written day,
// duplicates, an empty note, an unreadable date and one person who is not in the export.
const W = { "RM1001": "Nadia Fictive", "RM1002": "Owen Madeup", "RM1003": "Tess Imaginary", "RM1004": "Victor Pretend", "RM1005": "Kit Demo" };
const TOPICS = [
  ["Support", "In Person", 45, "we worked through the weekly budget sheet together and set aside money for the gas top-up. Next step: check the bank statement next week."],
  ["Welfare Check", "By Phone", 10, "a quick call to check in. They said they were sleeping better and had eaten today. No concerns raised."],
  ["Appointment", "In Person", 60, "we went to the GP surgery together for the health check. The nurse booked a follow-up blood test for next month."],
  ["Housing Benefit", "In Person", 30, "we filled in the change of circumstances form for Housing Benefit and posted it. A copy is attached."],
  ["Finance", "By Phone", 20, "we called the energy company about the old debt and agreed a repayment plan of five pounds a week."],
  ["Room Check", "In Person", 15, "the room was clean and tidy. The smoke alarm was tested and works. No repairs needed."],
  ["Support", "Video", 30, "we looked at local college courses online and picked two to ask about. They will email the college this week."],
];
const fmt = (iso, t = "") => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}${t ? ` ${t}` : ""}`;
const add = (iso, n) => new Date(Date.parse(iso) + n * 864e5).toISOString().slice(0, 10);
const LOG = [["Tenant ID", "Tenant Name", "Support Date", "Support Type", "Mode", "Duration", "Follow-Up Date", "Attachments", "Created By", "Created On", "Full Details"]];
const row = (id, name, date, [type, mode, mins, words], { created = date, time = "16:30", by = "Jo Bloggs", follow = "", attach = "", text } = {}) =>
  LOG.push([id, name, fmt(date), type, mode, mins, follow, attach, by, fmt(created, time), text ?? `${(name || W[id]).split(" ")[0]} and I met. ${words.replace(/^./, (c) => c.toUpperCase())}`]);
// Nadia: weekly, mostly on time; one late entry.
for (let i = 0; i < 12; i++) row("RM1001", "Nadia Fictive", add("2026-09-07", i * 7), TOPICS[i % TOPICS.length], { follow: i % 3 ? "" : fmt(add("2026-09-07", i * 7 + 7)), attach: i % 4 === 3 ? "budget-sheet.pdf" : "", created: i === 5 ? add("2026-09-07", i * 7 + 16) : add("2026-09-07", i * 7) });
// Owen: a three-week gap in October, then a batch day: four notes written on 20 Nov for sessions on earlier days.
for (const [d, k] of [["2026-09-08", 0], ["2026-09-15", 1], ["2026-09-22", 2], ["2026-09-29", 3], ["2026-10-27", 4], ["2026-11-03", 5], ["2026-11-10", 0], ["2026-11-17", 1], ["2026-11-24", 2], ["2026-12-01", 3], ["2026-12-08", 6]])
  row("RM1002", "", d, TOPICS[k], { created: ["2026-10-27", "2026-11-03", "2026-11-10", "2026-11-17"].includes(d) ? "2026-11-20" : d, time: "17:45" });
// Tess: name only, no ID. Several late entries (written a week or more later), one empty note, one exact duplicate.
for (let i = 0; i < 11; i++) row("", "Tess Imaginary", add("2026-09-10", i * 8), TOPICS[(i + 2) % TOPICS.length], { created: i % 3 === 1 ? add("2026-09-10", i * 8 + 9) : add("2026-09-10", i * 8), by: i % 2 ? "Sam Patel" : "Jo Bloggs" });
row("", "Tess Imaginary", "2026-12-05", TOPICS[1], { text: "" });
LOG.push([...LOG.at(-2)]); // the same row twice: a duplicate
// Victor: ID and name; one row with an impossible date; one duplicate.
for (let i = 0; i < 12; i++) row("RM1004", "Victor Pretend", add("2026-09-03", i * 7), TOPICS[(i + 4) % TOPICS.length], { by: "Sam Patel" });
LOG.push([...LOG.at(-1)]);
LOG.push(["RM1004", "Victor Pretend", "31/02/2026", "Support", "In Person", 30, "", "", "Sam Patel", "02/03/2026 10:00", "Victor and I met to talk about his move-in paperwork."]);
// Kit (already on Pathway): a few older notes.
for (let i = 0; i < 6; i++) row("RM1005", "Kit Demo", add("2026-09-04", i * 7), TOPICS[(i + 1) % TOPICS.length]);
// Someone who is not in the export or on Pathway.
row("RM1099", "Lenny Unknown", "2026-11-12", TOPICS[0]);

// Documents: one folder per tenant, named as RoomMatch names them. One folder nobody matches; one text file Pathway cannot keep.
const DOCS = {
  "Nadia Fictive/SD-1 Needs assessment.pdf": ["SD-1 Needs assessment", "Resident: Nadia Fictive", "Fictional test document."],
  "Nadia Fictive/SD-9 Risk assessment.pdf": ["SD-9 Risk assessment", "Resident: Nadia Fictive", "Money and rent: 6", "Mental health: 5", "Fictional test document."],
  "Nadia Fictive/SD-11 Support plan.pdf": ["SD-11 Support plan", "Resident: Nadia Fictive", "Goal 1: keep up with rent", "Fictional test document."],
  "Nadia Fictive/Licence agreement.pdf": ["Licence agreement", "Resident: Nadia Fictive", "Fictional test document."],
  "RM1002 Owen Madeup/SD-9 Risk assessment.pdf": ["SD-9 Risk assessment", "Resident: Owen Madeup", "Physical health: 4", "Fictional test document."],
  "RM1002 Owen Madeup/HB claim.pdf": ["Housing Benefit claim", "Resident: Owen Madeup", "Fictional test document."],
  "Tess Imaginary/Support plan.pdf": ["Support plan", "Resident: Tess Imaginary", "Goal 1: start a college course", "Fictional test document."],
  "Tess Imaginary/Tenancy licence.pdf": ["Licence agreement", "Resident: Tess Imaginary", "Fictional test document."],
  "Victor Pretend/SD-9 Risk assessment.pdf": ["SD-9 Risk assessment", "Resident: Victor Pretend", "Substance use: 7", "Fictional test document."],
  "Victor Pretend/Old notes.txt": "Plain text notes. Fictional test document.",
  "Kit Demo/GP letter.pdf": ["Letter from the GP surgery", "Resident: Kit Demo", "Fictional test document."],
  "Unknown person/Referral form.pdf": ["Referral form", "Resident: not given", "Fictional test document."],
};
// A plain .zip (deflate), written with Node's own zlib.
export function zip(files) {
  const local = [], central = [];
  let at = 0;
  for (const [name, body] of Object.entries(files)) {
    const data = Buffer.isBuffer(body) ? body : Buffer.from(body), packed = deflateRawSync(data), n = Buffer.from(name), crc = crc32(data);
    const head = Buffer.alloc(30); head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(8, 8); head.writeUInt32LE(crc, 14); head.writeUInt32LE(packed.length, 18); head.writeUInt32LE(data.length, 22); head.writeUInt16LE(n.length, 26);
    const dir = Buffer.alloc(46); dir.writeUInt32LE(0x02014b50, 0); dir.writeUInt16LE(20, 4); dir.writeUInt16LE(20, 6); dir.writeUInt16LE(8, 10); dir.writeUInt32LE(crc, 16); dir.writeUInt32LE(packed.length, 20); dir.writeUInt32LE(data.length, 24); dir.writeUInt16LE(n.length, 28); dir.writeUInt32LE(at, 42);
    local.push(head, n, packed); central.push(dir, n); at += 30 + n.length + packed.length;
  }
  const cd = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(central.length / 2, 8); end.writeUInt16LE(central.length / 2, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...local, cd, end]);
}
export const files = () => ({
  "rm-residents-export.csv": csv(RESIDENTS),
  "rm-support-log.csv": csv(LOG),
  "rm-documents.zip": zip(Object.fromEntries(Object.entries(DOCS).map(([k, v]) => [k, Array.isArray(v) ? pdf(v) : v]))),
});

if (process.argv[1]?.endsWith("roommatch-samples.mjs")) {
  const dir = new URL("../samples/roommatch/", import.meta.url);
  mkdirSync(dir, { recursive: true });
  for (const [name, body] of Object.entries(files())) writeFileSync(new URL(name, dir), body);
  console.log(`Wrote ${Object.keys(files()).length} made-up RoomMatch files to samples/roommatch (${LOG.length - 1} support-log rows)`);
}
