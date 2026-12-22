import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";
import { prefill, checkRead, checkSave, fileForms, settleRead, checkUpload } from "./intake.js";
import { typeOf } from "./public/formtypes.js";

const TODAY = "2026-12-10";
const doc = (code, personName = "Casey Example") => ({ type: typeOf(code, "sd"), code, personName, date: "2026-12-08", signed: true, concerns: [] });
const read = (over = {}) => ({
  personName: "Casey Example", age: null, moveIn: "2026-12-08", needs: "Help with budgeting.",
  documents: [doc("SD-1"), doc("SD-9"), doc("SD-11")],
  risks: [{ name: "Money and rent", score: 7, plan: "Weekly budget check.", source: "SD-9, p.2" }, { name: "Isolation", score: null, plan: "", source: "" }],
  goals: [{ text: "Pay rent on time.", risk: "Money and rent", source: "SD-11, p.1" }],
  summary: "Casey has moved in.", sources: { personName: "SD-1, p.1", age: "", moveIn: "SD-1, p.1", needs: "SD-1, p.2", summary: "SD-1" }, ...over,
});

test("the pre-fill maps what was read to the form, and leaves what wasn't empty", () => {
  const f = prefill(read());
  assert.deepEqual(f.name, { value: "Casey Example", from: "From SD-1, p.1" });
  assert.deepEqual(f.age, { value: "", from: "Not found — please add" }); // not on the forms: never invented
  assert.deepEqual(f.moveIn, { value: "2026-12-08", from: "From SD-1, p.1" });
  assert.equal(f.needs.from, "From SD-1, p.2");
  assert.deepEqual(f.risks[0], { name: "Money and rent", score: 7, original: "", plan: "Weekly budget check.", from: "From SD-9, p.2" });
  assert.deepEqual(f.risks[1], { name: "Isolation", score: "", original: "", plan: "", from: "Not found — please add" });
  assert.deepEqual(f.goals[0], { text: "Pay rent on time.", risk: "Money and rent", from: "From SD-11, p.1" });
});

test("a name mismatch between the forms blocks saving until the wrong form is replaced", () => {
  const mixed = read({ documents: [doc("SD-1"), doc("SD-9", "Jordan Sample"), doc("SD-11")] });
  const intake = { read: mixed, checks: checkRead(mixed, TODAY) };
  assert.equal(intake.checks.blocked, true);
  assert.throws(() => checkSave(intake), /Can't save yet: The Risk assessment \(SD-9\) is for "Jordan Sample"/);
  const fixed = read(); // the right SD-9 uploaded and read again
  assert.doesNotThrow(() => checkSave({ read: fixed, checks: checkRead(fixed, TODAY) }));
  assert.throws(() => checkSave(undefined), /expired/);
});

test("checks still find a 5+ risk without a plan, unsigned forms, and no comparison with a file that doesn't exist", () => {
  const r = read({ risks: [{ name: "Mental health", score: 6, plan: "", source: "" }], documents: [doc("SD-1"), doc("SD-9"), { ...doc("SD-11"), signed: false }] });
  const texts = checkRead(r, TODAY).problems.map((p) => p.text);
  assert.ok(texts.includes("Mental health is scored 6 but has no management plan of its own."));
  assert.ok(texts.includes("Support plan (SD-11) is not signed."));
  assert.equal(checkRead(r, TODAY).blocked, false);
});

test("forms are filed in their own folders, fingerprinted and never overwritten", () => {
  const dir = mkdtempSync(join(tmpdir(), "intake-")), b64 = (s) => Buffer.from(s).toString("base64");
  try {
    const files = [{ kind: "needs", code: "SD-1", name: "needs.pdf", type: "application/pdf", data: b64("one") }, { kind: "risk", code: "WR-9", name: "risk.jpg", type: "image/jpeg", data: b64("two") }, { kind: "plan", name: "plan.pdf", type: "application/pdf", data: b64("three") }];
    const filed = fileForms(dir, files, TODAY);
    assert.deepEqual(filed.map((f) => [f.kind, f.name]), [["needs", "2026-12-10-SD-1-needs.pdf"], ["risk", "2026-12-10-WR-9-risk.jpg"], ["plan", "2026-12-10-plan-plan.pdf"]]);
    assert.equal(readFileSync(join(dir, filed[1].name), "utf8"), "two");
    assert.equal(filed[1].sha256, createHash("sha256").update("two").digest("hex"));
    const again = fileForms(dir, [{ ...files[0], data: b64("changed") }], TODAY);
    assert.equal(again[0].name, "2026-12-10-SD-1-needs-2.pdf");
    assert.equal(readFileSync(join(dir, filed[0].name), "utf8"), "one"); // the first copy is untouched
    assert.equal(readdirSync(dir).length, 4);
  } finally { rmSync(dir, { recursive: true }); }
});

test("any provider: files take the type read from their content, codes are kept, other score scales become 1-10", () => {
  const files = [{ kind: "", name: "a.pdf" }, { kind: "risk", name: "b.pdf" }, { kind: "", name: "c.pdf" }];
  const r = read({
    documents: [{ ...doc("WR-9"), file: "a.pdf", type: "risk" }, { ...doc(""), file: "b.pdf", type: "plan" }, { ...doc("XY-7"), file: "c.pdf", type: "needs" }],
    risks: [{ name: "Money", score: 4, original: "4/5", plan: "Budget", source: "WR-9, p.1" }, { name: "Health", score: null, original: "High", plan: "GP", source: "" }, { name: "Isolation", score: 3, original: "3", plan: "", source: "" }],
  });
  settleRead(files, r);
  assert.deepEqual(files.map((f) => [f.kind, f.code]), [["risk", "WR-9"], ["plan", ""], ["needs", "XY-7"]]); // content wins over the label; an unknown code is not refused
  assert.deepEqual(r.risks.map((k) => [k.score, k.original]), [[8, "4/5"], [8, "High"], [3, ""]]);
  assert.equal(checkRead(r, TODAY).problems.some((p) => /code/i.test(p.text)), false);
  assert.doesNotThrow(() => checkUpload([{ kind: "", name: "x.pdf", type: "application/pdf", data: "eA==" }]));
});
