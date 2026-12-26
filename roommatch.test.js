// Import from RoomMatch: matching, duplicates, the imported note's shape, late entries, re-import and who may import.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { openItems } from "./public/timeline.js";
import { readLogs, readDocs, planImport, matchWho, matchDoc, folderFor, importedNote, aiBit, flat, SOURCE } from "./roommatch.js";
import { checkFile } from "./audit.js";
import { sessions } from "./public/timeline.js";
import { files as samples } from "./scripts/roommatch-samples.mjs";

const S = samples(), b64 = (x) => Buffer.from(x).toString("base64");
const HEAD = "Tenant ID,Tenant Name,Support Date,Support Type,Mode,Duration,Follow-Up Date,Attachments,Created By,Created On,Full Details";
const people = [{ key: "n:2", name: "Nadia Fictive", rmId: "RM1001", room: "Room 3", status: "new" }, { key: "r:kit", name: "Kit Demo", rmId: "", roomName: "Room 3", room: "Room 3, 4 Harbour Row", status: "existing" },
  { key: "n:9", name: "Owen Madeup", rmId: "RM1002", status: "problem" }];

test("matching: by ID, then name (also Surname, First), then a room only one person has", () => {
  assert.equal(matchWho({ id: "rm1001", name: "Someone Else" }, people).key, "n:2");
  assert.equal(matchWho({ name: "fictive, nadia" }, people).key, "n:2");
  assert.equal(matchWho({ room: "Room 3, 4 Harbour Row" }, people).key, "r:kit");
  assert.equal(matchWho({ room: "Room 3" }, people), null, "two people have a Room 3: nobody is guessed");
  assert.equal(matchWho({ name: "Lenny Unknown" }, people), null);
  assert.equal(matchDoc({ hint: "RM1001 Nadia Fictive", name: "x.pdf" }, people).key, "n:2");
  assert.equal(matchDoc({ hint: "", name: "Kit Demo - GP letter.pdf" }, people).key, "r:kit");
  assert.deepEqual(["SD-9 Risk.pdf", "SD-11 plan.pdf", "Licence agreement.pdf", "HB claim.pdf", "SD-1.pdf", "Photo.jpg"].map((n) => folderFor(n, "sd")), ["risk", "plan", "licence", "hb", "needs", "proof"]);
  assert.deepEqual(["SD9.pdf", "SD-1.pdf"].map((n) => folderFor(n, "dawson")), ["proof", "licence"], "Dawson uses the same codes for other forms");
  assert.equal(folderFor("SD-9.pdf"), "proof", "nobody matched yet: the code alone is not a risk assessment");
  assert.equal(planImport({ people: [{ ...people[1], formSet: "dawson" }], logs: [], docs: readDocs([{ name: "Kit Demo SD1.pdf", data: b64("%PDF") }]) }).rows[0].items[0].folder, "licence");
});

test("the samples: duplicates, an empty note, a bad date and an unmatched name are all caught", () => {
  const logs = readLogs([{ name: "log.csv", text: S["rm-support-log.csv"] }]), docs = readDocs([{ name: "d.zip", data: b64(S["rm-documents.zip"]) }]);
  assert.equal(logs.rows.length, 57);
  const plan = planImport({ people: [...people.slice(0, 2), ...["Owen Madeup", "Tess Imaginary", "Victor Pretend"].map((name, i) => ({ key: `n:${i + 3}`, name, rmId: `RM100${i + 2}`, status: "new" }))], logs: logs.rows, docs, sha: (d) => d.data });
  const why = plan.rows.flatMap((r) => r.problems).join("\n");
  assert.match(why, /Duplicate: the same date, type and text/);
  assert.match(why, /Empty note/);
  assert.match(why, /"31\/02\/2026" could not be read/);
  assert.match(why, /Old notes\.txt: Pathway keeps PDFs/);
  assert.deepEqual(plan.unplaced.map((x) => x.whoText).sort(), ["Lenny Unknown, ID RM1099", "Unknown person"]);
  assert.equal(plan.counts.notes, 53);
  assert.equal(plan.counts.docs, 10);
  // Assigning an unplaced item by hand places it.
  const lenny = plan.unplaced.find((x) => x.kind === "note");
  const again = planImport({ people: people.slice(0, 2), logs: logs.rows.filter((r) => r.key === lenny.key), docs: [], assign: { [lenny.key]: "r:kit" }, sha: () => "" });
  assert.equal(again.rows.find((r) => r.key === "r:kit").notes, 1);
});

test("a one-resident log (no tenant column) goes to whoever is picked; a resident whose row has a problem gets nothing", () => {
  const text = "Support Date,Support Type,Mode,Duration,Follow-Up Date,Attachments,Created By,Created On,Full Details\n01/10/2026,Support,In Person,30,,,Jo Bloggs,01/10/2026 10:00,We met.\n";
  const none = planImport({ people, logs: readLogs([{ name: "one.csv", text }]).rows, docs: [] });
  assert.equal(none.unplaced[0].whoText, "No resident given");
  const picked = planImport({ people, logs: readLogs([{ name: "one.csv", text, for: "r:kit" }]).rows, docs: [] });
  assert.equal(picked.rows[0].notes, 1);
  const owen = planImport({ people, logs: readLogs([{ name: "o.csv", text: `${HEAD}\nRM1002,,01/10/2026,Support,In Person,30,,,Jo,01/10/2026,Met.\n` }]).rows, docs: [] });
  assert.equal(owen.rows[0].notes, 0);
  assert.match(owen.rows[0].problems[0], /account cannot be made/);
});

test("re-import: a note already on file and a document already on file are skipped", () => {
  const logs = readLogs([{ name: "l.csv", text: `${HEAD}\nRM1001,,01/10/2026,Support,In Person,30,,,Jo,01/10/2026,We  met today.\n` }]).rows;
  const onFile = { "n:2": [{ date: "2026-10-01", supportType: "Support", text: "we met TODAY." }] };
  const plan = planImport({ people, logs, docs: [{ key: "d", name: "x.pdf", hint: "Nadia Fictive", folder: "proof", type: "application/pdf", data: "AA", problems: [] }], onFile, docsOnFile: { "n:2": ["AA"] }, sha: (d) => d.data });
  assert.equal(plan.counts.notes, 0);
  assert.equal(plan.counts.docs, 0);
  assert.match(plan.rows[0].problems.join(" "), /Already on file/);
});

test("an imported note: original values kept, labelled, read-only, not signed, no AI; late entries count from Created On", () => {
  const [row] = readLogs([{ name: "l.csv", text: `${HEAD}\nRM1001,,01/10/2026,Finance,By Phone,20,08/10/2026,bill.pdf,Jo Bloggs,20/10/2026 09:15,"Called the energy company, agreed a plan."\n` }]).rows;
  const n = importedNote(row, "Alex Reid", "2026-12-13T10:00:00.000Z");
  assert.equal(n.source, SOURCE);
  assert.equal(n.readOnly, true);
  assert.equal(n.signedAt, undefined);
  assert.equal(n.signedBy, undefined);
  assert.equal(n.aiAssisted, undefined);
  assert.equal(n.text, "Called the energy company, agreed a plan.");
  assert.deepEqual(n.rms, { supportDate: "01/10/2026", supportType: "Finance", mode: "By Phone", duration: "20", followUp: "08/10/2026", attachments: "bill.pdf", details: "Called the energy company, agreed a plan.", createdBy: "Jo Bloggs", createdOn: "20/10/2026 09:15" });
  assert.deepEqual([n.date, n.created, n.worker], ["2026-10-01", "2026-10-20", "Jo Bloggs"]);
  assert.equal(row.daysLate, 19);
  // The audit's late rule and the timeline read it like any other note.
  const r = { name: "Nadia Fictive", worker: "Jo Bloggs", moveIn: "2026-09-01", risks: [], proofs: [], notes: [{ id: "a0", ...n }] };
  assert.ok(checkFile(r, r.notes, [], { today: "2026-12-13" }).findings.some((f) => f.code === "late"));
  const [s] = sessions(r);
  assert.equal(s.late, true);
  assert.equal(s.writtenAfter, 19);
});

test("the AI guard: a prompt holding an imported note's words is caught, even after names are redacted", () => {
  const bit = aiBit("Nadia and I met. We worked through the weekly budget sheet together.");
  assert.equal(bit, "worked through the weekly budget sheet");
  assert.ok(flat("[R] and I met. We worked  through the weekly budget sheet together.").includes(bit));
  assert.equal(aiBit("Ok."), "");
});

// ---- The real server: the whole import through the normal routes.
const PORT = 35000 + Math.floor(Math.random() * 2000), dir = mkdtempSync(join(tmpdir(), "roommatch-")), base = `http://localhost:${PORT}`;
let server, jar = {};
before(async () => {
  server = spawn(process.execPath, ["server.js", "--demo"], { cwd: new URL(".", import.meta.url), env: { ...process.env, PORT, DATA_DIR: dir, ANTHROPIC_API_KEY: "" } });
  let out = "";
  await new Promise((ok, no) => { server.stdout.on("data", (d) => { out += d; if (out.includes("Pathway on")) ok(); }); server.stderr.on("data", (d) => (out += d)); server.on("exit", () => no(new Error(out))); });
  for (const [, user, pass] of out.matchAll(/^\s+\w+\s+([\w.]+)\s+(\S+)$/gm)) {
    const res = await fetch(`${base}/api/login`, { method: "POST", body: JSON.stringify({ username: user, password: pass }) });
    jar[user] = res.headers.get("set-cookie").split(";")[0];
  }
});
after(() => { server?.kill(); rmSync(dir, { recursive: true, force: true, maxRetries: 20 }); });
const call = async (who, path, body) => { const res = await fetch(base + path, { method: body ? "POST" : "GET", headers: { cookie: jar[who] }, body: body && JSON.stringify(body) }); return { status: res.status, json: await res.json() }; };
const all = { residents: { name: "rm-residents-export.csv", data: b64(S["rm-residents-export.csv"]) }, logs: [{ name: "rm-support-log.csv", data: b64(S["rm-support-log.csv"]) }], docs: [{ name: "rm-documents.zip", data: b64(S["rm-documents.zip"]) }] };

test("server: admins, managers and auditors may import; workers, the agent and the RSL may not", async () => {
  for (const who of ["jo.bloggs", "rhona.price", "lee.turner"]) assert.equal((await call(who, "/api/roommatch", { op: "check", ...all })).status, 403, who);
  for (const who of ["sam.patel", "priya.shah"]) assert.equal((await call(who, "/api/roommatch", { op: "check", logs: all.logs })).status, 200, who);
});

test("server: check saves nothing; import files notes and documents; the same import again adds nothing", async () => {
  const before = (await call("alex.reid", "/api/residents")).json;
  const plan = (await call("alex.reid", "/api/roommatch", { op: "check", ...all })).json;
  assert.equal(plan.counts.newAccounts, 4);
  assert.equal(plan.counts.existing, 1);
  assert.equal(plan.counts.notes, 53);
  assert.equal((await call("alex.reid", "/api/residents")).json.length, before.length, "check saves nothing");
  const done = (await call("alex.reid", "/api/roommatch", { op: "run", ...all })).json;
  assert.equal(done.residents.length, 5);
  const list = (await call("alex.reid", "/api/residents")).json, nadia = list.find((r) => r.name === "Nadia Fictive"), kit = list.find((r) => r.name === "Kit Demo");
  assert.equal(list.length, before.length + 4);
  const imported = nadia.notes.filter((n) => n.source === SOURCE);
  assert.equal(imported.length, 12);
  assert.ok(imported.every((n) => n.readOnly && !n.signedAt && n.rms.createdOn));
  assert.deepEqual(nadia.proofs.map((p) => p.folder).sort(), ["licence", "needs", "plan", "risk"]);
  assert.ok(nadia.proofs.every((p) => p.source === SOURCE && p.verified));
  assert.equal(kit.notes.filter((n) => n.source === SOURCE).length, 6);
  assert.ok(kit.notes.length > 6, "Kit's own notes are still there");
  // Logged in the access log with who and what.
  assert.ok((await call("alex.reid", "/api/access-log")).json.some((e) => e.who === "Alex Reid" && /Imported from RoomMatch/.test(e.what)));
  // Run it again: nothing new.
  const again = (await call("alex.reid", "/api/roommatch", { op: "check", ...all })).json;
  assert.equal(again.counts.notes, 0);
  assert.equal(again.counts.docs, 0);
  assert.equal(again.counts.newAccounts, 0);
  const twice = (await call("alex.reid", "/api/roommatch", { op: "run", ...all })).json;
  assert.equal(twice.results.filter((r) => r.outcome === "added").length, 0);
  assert.equal((await call("alex.reid", "/api/residents")).json.find((r) => r.name === "Nadia Fictive").notes.length, nadia.notes.length);
});

test("server: the audit runs on an imported file, counts late entries, and sends nothing imported to the AI until the DPIA is signed off", async () => {
  const owen = (await call("alex.reid", "/api/residents")).json.find((r) => r.name === "Owen Madeup");
  const audit = (await call("alex.reid", "/api/audit", { id: owen.id })).json;
  assert.ok(audit.rag);
  assert.ok(audit.findings.some((f) => f.code === "late"), "notes written 14+ days after the support date are found");
  assert.match(audit.aiError, /DPIA/);
  assert.equal((await call("alex.reid", "/api/roommatch", { op: "readforms", rid: owen.id })).status, 400);
  assert.equal((await call("sam.patel", "/api/settings", { dpiaSignedOff: true })).status, 403);
  await call("alex.reid", "/api/settings", { dpiaSignedOff: true });
  assert.equal((await call("alex.reid", "/api/roommatch", { op: "readforms", rid: owen.id })).status, 200);
  assert.equal((await call("alex.reid", "/api/audit", { id: owen.id })).json.aiError, "");
  await call("alex.reid", "/api/settings", { dpiaSignedOff: false });
});

test("bringing in an old record never closes a next step that is still open", () => {
  const [row] = readLogs([{ name: "l.csv", text: `${HEAD}\nRM1001,,01/10/2026,Finance,By Phone,20,08/10/2026,bill.pdf,Jo Bloggs,20/10/2026 09:15,"Called the energy company, agreed a plan."\n` }]).rows;
  const signed = { id: "a", date: "2026-09-20", created: "2026-09-20", text: "We talked about cooking.", contact: "Face to face", nextSteps: [{ text: "Find a quiet kitchen time", due: "2026-10-05", who: "worker" }], followUps: [] };
  const r = { id: "x", name: "Test Person", risks: [], proofs: [], notes: [signed, { id: "b", ...importedNote(row, "Alex Reid", "2026-12-13T10:00:00.000Z") }] };
  assert.deepEqual(openItems(r).map((x) => x.text), ["Find a quiet kitchen time"]);
});
