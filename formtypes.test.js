import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { typeOf, codeFor, formLabel, toTen, classify, findCode, checkSets, useFormSets, formSets, DEFAULT_SETS } from "./public/formtypes.js";

test("aliases: each provider's codes map to one standard type, loosely written codes too", () => {
  assert.deepEqual(["SD-1", "SD-9", "SD-11", "SD-12", "SD-13"].map(typeOf), ["needs", "risk", "plan", "review", "note"]);
  assert.deepEqual(["WR-1", "wr 4", "WR5", "WR-2", "WR-3"].map(typeOf), ["needs", "risk", "plan", "licence", "hb"]);
  assert.equal(typeOf("SD-1"), "needs"); // not confused with SD-11
  assert.equal(typeOf("ZZ-9"), null); // unknown: the content decides
  assert.equal(typeOf("Proofs"), "proof");
  assert.equal(codeFor("risk", "windrush"), "WR-4");
  assert.equal(formLabel("risk", "windrush"), "Risk assessment (WR-4)");
  assert.equal(formLabel("risk", ""), "Risk assessment (SD-9)"); // no provider set: the organisation default
  assert.equal(formLabel("risk", null), "Risk assessment"); // not known yet: no code is made up
  assert.equal(formLabel("risk", null, "QQ-2"), "Risk assessment (QQ-2)");
});

test("admins can rename and add codes; a code can only mean one type", () => {
  const sets = structuredClone(DEFAULT_SETS);
  sets.windrush.forms.find((f) => f.code === "WR-4").code = "WR-RA";
  sets.acme = { name: "Acme Housing", forms: [{ code: "AC-3", type: "risk", title: "Risk matrix" }] };
  const cfg = checkSets({ sets, defaultSet: "acme" });
  try {
    useFormSets(cfg);
    assert.equal(typeOf("WR-RA"), "risk");
    assert.equal(typeOf("WR-4"), null);
    assert.equal(formLabel("risk", "acme"), "Risk assessment (AC-3)");
    assert.equal(formSets().defaultSet, "acme");
  } finally { useFormSets(); }
  assert.throws(() => checkSets({ sets: { a: { name: "A", forms: [{ code: "SD-9", type: "risk" }] }, b: { name: "B", forms: [{ code: "sd 9", type: "plan" }] } } }), /used twice/);
  assert.throws(() => checkSets({ sets: { a: { name: "A", forms: [{ code: "X-1", type: "nonsense" }] } } }), /what kind of form/);
});

test("risk scores on other scales become 1-10", () => {
  assert.deepEqual(["1/5", "3/5", "5/5", "4 out of 5", "2/3", "7", "7/10", "Low", "Medium", "High", "very high", "High risk"].map(toTen), [2, 6, 10, 8, 7, 7, 7, 2, 5, 8, 10, 8]);
  assert.deepEqual(["", "6/5", "12", "unsure"].map(toTen), [null, null, null, null]);
});

test("content decides the type: scores = risk, goals = plan, whatever the code", () => {
  assert.equal(classify("Form ZZ-7\nMoney: 4/5\nHealth: High risk score"), "risk");
  assert.equal(classify("Form ZZ-8\nGoal: pay rent on time"), "plan");
  assert.equal(classify("Windrush WR-4 Risk Assessment\nName: Kit"), "risk");
  assert.equal(classify("Three-month review of support"), "review");
  assert.equal(classify("A letter from the GP"), "proof");
  assert.equal(findCode("Windrush WR-4 Risk Assessment"), "WR-4");
});

test("nothing in the app is still keyed on a provider's codes", () => {
  const files = [...readdirSync(".").filter((f) => /^[a-z]+\.js$/.test(f)), ...readdirSync("public").filter((f) => f.endsWith(".js") && f !== "formtypes.js").map((f) => `public/${f}`)];
  const hits = files.flatMap((f) => readFileSync(f, "utf8").split("\n").map((line, i) => [f, i + 1, line]))
    .filter(([, , line]) => /["'`](SD|WR)-\d+["'`]|\(SD-\d/.test(line) && !line.trim().startsWith("//")); // a code as a key or label, e.g. "SD-9" or "(SD-9"; examples in sentences are fine
  assert.deepEqual(hits.map(([f, n]) => `${f}:${n}`), []);
});
