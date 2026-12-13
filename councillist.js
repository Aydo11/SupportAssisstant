// "Paste a council list": each line of a council's request (pasted text, .csv or .xlsx) matched to a tenant.
// Order of trust: an ID or reference, then name + date of birth, then name + address. Anything less sure is a "possible" match
// a person picks; nothing changes until they confirm. Pure: no files, no network (the AI step is passed in by the server).
import { readFile, toDate, norm } from "./sheetimport.js";

export const MAX_LINES = 2000;
const fail = (message) => { throw Object.assign(new Error(message), { status: 400 }); };
const HEAD = /^(no|number|name|fullname|firstname|surname|lastname|forename|tenant|tenantname|dob|dateofbirth|birthdate|ref|reference|tenantref|hbref|claimref|id|address|room|property|postcode)$/;

// The lines as lists of cells. A heading row (words like Name, DOB, Ref and no numbers) is left out.
export function linesOf({ text = "", file = null } = {}) {
  let rows;
  if (file) {
    const read = readFile(Buffer.from(String(file.data ?? ""), "base64"), String(file.name ?? ""));
    rows = [read.headings, ...read.rows.map((r) => r.cells)];
  } else rows = String(text).split(/\r?\n/).map((l) => l.split(/\t|,|;|\|/));
  rows = rows.map((c) => c.map((x) => String(x ?? "").trim()).filter((x) => x && !/^Column [A-Z]\d*$/.test(x))).filter((c) => c.length);
  if (rows.length && rows[0].some((c) => HEAD.test(norm(c))) && !rows[0].some((c) => /\d/.test(c))) rows.shift();
  if (!rows.length) fail("Paste the council's list, or choose their file.");
  if (rows.length > MAX_LINES) fail(`The list has ${rows.length.toLocaleString("en-GB")} lines. Pathway takes up to ${MAX_LINES.toLocaleString("en-GB")} at a time. Split it up.`);
  return rows;
}

// A date of birth as written: 14/03/1990, 1990-03-14, 14 March 1990, or an Excel date number (5 digits).
const dobOf = (c) => (/[/\-.\s]/.test(c) || /^\d{5}$/.test(c) ? toDate(c) : null);
const option = (r) => ({ id: r.id, name: r.name, room: r.room ?? "", dob: r.dob ?? "" });

// residents: the tenants this person may raise a request for. refsOf(r): every ID or reference the tenant is known by.
// A cell counts as an ID or reference only if it has a digit in it, so a first name is never taken for one.
export function matcher(residents, refsOf = (r) => [r.id]) {
  const byRef = new Map(), byName = new Map();
  for (const r of residents) {
    for (const k of refsOf(r).filter(Boolean)) byRef.set(norm(k), r);
    const n = norm(r.name);
    if (n) byName.set(n, [...(byName.get(n) ?? []), r]);
  }
  // Names written any way round: "Alex Sample", "SAMPLE, Alex" (two cells), "Sample Alex".
  const namesIn = (cells) => {
    const tries = new Set();
    cells.forEach((c, i) => {
      const w = c.split(/\s+/);
      tries.add(norm(c)).add(norm([...w].reverse().join(" ")));
      if (cells[i + 1]) tries.add(norm(`${c} ${cells[i + 1]}`)).add(norm(`${cells[i + 1]} ${c}`));
    });
    return [...new Set([...tries].flatMap((t) => byName.get(t) ?? []))];
  };
  return (cells) => {
    const text = cells.join(", ");
    for (const c of cells) { const r = /\d/.test(c) && byRef.get(norm(c)); if (r) return { text, status: "matched", how: "ID or reference", match: option(r) }; }
    const cands = namesIn(cells);
    if (!cands.length) return { text, status: "none" };
    const dobs = cells.map(dobOf).filter(Boolean);
    if (dobs.length) {
      const hit = cands.filter((r) => r.dob && dobs.includes(r.dob));
      if (hit.length === 1) return { text, status: "matched", how: "Name and date of birth", match: option(hit[0]) };
    }
    const line = norm(text), at = cands.filter((r) => [r.property, r.roomName && `${r.roomName} ${r.property}`].some((p) => p && norm(p).length > 3 && line.includes(norm(p))));
    if (at.length === 1 && !(dobs.length && at[0].dob && !dobs.includes(at[0].dob))) return { text, status: "matched", how: "Name and address", match: option(at[0]) };
    const options = (at.length ? at : cands).slice(0, 10).map(option);
    return { text, status: "possible", why: cands.length > 1 ? `${cands.length} tenants have this name. Pick the right one.` : dobs.length ? "The name matches but the date of birth does not. Check it is the same person." : "Only the name matches. Check it is the right person.", options };
  };
}

// Every line matched. aiRead (only when the DPIA is signed off): reads lines no rule could match into
// { name, dob, ref, address }; the rules then run again. An AI-read match is only ever "possible": a person confirms it.
export async function matchLines(rows, residents, { refsOf, aiRead = null } = {}) {
  const one = matcher(residents, refsOf), out = rows.map((cells, i) => ({ n: i + 1, ...one(cells) }));
  const lost = out.filter((x) => x.status === "none");
  if (aiRead && lost.length) {
    const read = await aiRead(lost.map((x) => ({ n: x.n, text: x.text })));
    for (const x of lost) {
      const r = read.find((y) => y.n === x.n);
      if (!r) continue;
      const again = one([r.ref, r.name, r.dob, r.address].filter(Boolean));
      if (again.status === "none") continue;
      Object.assign(x, { status: "possible", ai: true, why: `Read by the AI as ${[r.name, r.dob, r.ref].filter(Boolean).join(", ")}. Check it is the right person.`, options: again.options ?? [again.match] });
    }
  }
  return { lines: out, counts: { matched: out.filter((x) => x.status === "matched").length, possible: out.filter((x) => x.status === "possible").length, none: out.filter((x) => x.status === "none").length } };
}
