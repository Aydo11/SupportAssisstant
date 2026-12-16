// Next steps from the last imported RMS note: the pre-fill, confirming them beside the note, Get ready's openItems and the DPIA gate.
// Fictional data only.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { prefillSteps, rmsNoteFor } from "./public/rmssteps.js";
import { openItems } from "./public/timeline.js";

const NOTE = "Wren and I met to look at the gas bill. Wren said money is tight this month.\nNext step: Wren will ring the energy company about a payment plan by 12/12/2026. Agreed we would look at food bank vouchers at the next visit. I will email the GP surgery to ask about the referral.";

test("the pre-fill picks the sentences that look like next steps, and nothing else", () => {
  assert.deepEqual(prefillSteps(NOTE, "2026-12-08"), [
    { text: "Wren will ring the energy company about a payment plan by 12/12/2026", who: "Wren", due: "2026-12-12" },
    { text: "We would look at food bank vouchers at the next visit", who: "", due: "" },
    { text: "I will email the GP surgery to ask about the referral", who: "", due: "" },
  ]);
  assert.deepEqual(prefillSteps("Plan: to apply for PIP.\nMonday: bring the letter.\nWe had tea. 03/12/2026 was the last visit.", "2026-12-08").map((x) => [x.text, x.due]),
    [["To apply for PIP", ""], ["Monday: bring the letter", ""], ["03/12/2026 was the last visit", ""]], "a date before the note is not a due date; We had tea is not picked");
  assert.deepEqual(prefillSteps(""), []);
});

test("the card is for the latest note only while it is an imported one", () => {
  const imp = { date: "2026-12-08", readOnly: true, source: "RoomMatch import" };
  assert.equal(rmsNoteFor({ notes: [{ date: "2026-12-01", readOnly: true, source: "RoomMatch import" }, imp] }), imp);
  assert.equal(rmsNoteFor({ notes: [imp, { date: "2026-12-10", text: "A Pathway visit" }] }), null);
});

// ---- The real server: a fictional import, then confirm.
const PORT = 37000 + Math.floor(Math.random() * 2000), dir = mkdtempSync(join(tmpdir(), "rmssteps-")), base = `http://localhost:${PORT}`;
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
const b64 = (x) => Buffer.from(x).toString("base64"), q = (s) => `"${s.replace(/"/g, '""')}"`;
const wren = async () => (await call("jo.bloggs", "/api/residents")).json.find((r) => r.name === "Wren Madeup");

test("server: confirmed steps count as the note's next steps; suggestions never do; the note is unchanged; the AI waits for the DPIA", async () => {
  const residents = "Tenant ID,Tenant Name,Property,Room,Start Date,DOB,Support Worker\nRM2001,Wren Madeup,10 Example Street,Room 3,01/11/2026,03/04/1990,Jo Bloggs\n";
  const logs = `Tenant ID,Tenant Name,Support Date,Support Type,Mode,Duration,Follow-Up Date,Attachments,Created By,Created On,Full Details
RM2001,Wren Madeup,01/12/2026,Support,In Person,30,,,Jo Bloggs,01/12/2026 15:00,We met for a cup of tea and a chat.
RM2001,Wren Madeup,08/12/2026,Support,In Person,45,,,Jo Bloggs,08/12/2026 16:00,${q(NOTE)}\n`;
  const done = (await call("alex.reid", "/api/roommatch", { op: "run", residents: { name: "res.csv", data: b64(residents) }, logs: [{ name: "log.csv", data: b64(logs) }] })).json;
  assert.equal(done.residents[0].notes, 2);
  let r = await wren(), note = rmsNoteFor(r);
  assert.equal(note.text, NOTE);
  assert.deepEqual(openItems(r), [], "an imported note has no next steps until they are confirmed");

  // Before the DPIA: the AI is refused; typing or ticking still works.
  const ai = await call("jo.bloggs", "/api/rms-steps/suggest", { id: r.id, noteId: note.id });
  assert.equal(ai.status, 409);
  assert.match(ai.json.error, /DPIA/);
  assert.equal((await call("jo.bloggs", "/api/rms-steps", { id: r.id, noteId: note.id, steps: [{ text: " " }] })).status, 400, "at least one step");
  assert.equal((await call("jo.bloggs", "/api/rms-steps", { id: r.id, noteId: r.notes.find((n) => !n.source)?.id ?? "nope", steps: [{ text: "x" }] })).status, 400, "only an imported note");
  const ok = await call("jo.bloggs", "/api/rms-steps", { id: r.id, noteId: note.id, steps: [{ text: "Wren will ring the energy company about a payment plan", who: "Wren", due: "2026-12-12" }, { text: "Look at food bank vouchers", who: "Jo Bloggs", due: "not a date" }] });
  assert.equal(ok.status, 200);

  r = await wren(); note = rmsNoteFor(r);
  assert.equal(note.text, NOTE, "the imported note's text is unchanged");
  assert.ok(note.readOnly);
  assert.deepEqual(note.stepsConfirmed.by, "Jo Bloggs");
  assert.deepEqual(openItems(r).map((x) => [x.text, x.who, x.due, x.from]), [
    ["Wren will ring the energy company about a payment plan", "Wren", "2026-12-12", "2026-12-08"], ["Look at food bank vouchers", "Jo Bloggs", "", "2026-12-08"]]);
  assert.ok((await call("alex.reid", "/api/access-log")).json.some((e) => e.who === "Jo Bloggs" && /Confirmed 2 next steps from the RoomMatch note of 2026-12-08/.test(e.what)));

  // After the DPIA: the AI suggests, only from the note's words, and nothing it suggests is used until confirmed.
  await call("alex.reid", "/api/settings", { dpiaSignedOff: true });
  try {
    const s = await call("jo.bloggs", "/api/rms-steps/suggest", { id: r.id, noteId: note.id });
    assert.equal(s.status, 200);
    assert.ok(s.json.steps.length && s.json.steps.every((x) => NOTE.toLowerCase().includes(x.text.toLowerCase())), "every suggested step is the note's own words");
    assert.equal(openItems(await wren()).length, 2, "suggestions are not next steps");
  } finally { await call("alex.reid", "/api/settings", { dpiaSignedOff: false }); }
});
