import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { settleRead } from "./intake.js";
import { checkSort } from "./sort.js";
import { typeOf, savedType, codeFor, formLabel, toTen, classify, findCode, checkSets, useFormSets, formSets, DEFAULT_SETS } from "./public/formtypes.js";

test("aliases: each provider's codes map to one standard type, loosely written codes too", () => {
  assert.deepEqual(["SD-1", "SD-9", "SD-11", "SD-12", "SD-13"].map((c) => typeOf(c, "sd")), ["needs", "risk", "plan", "review", "note"]);
  assert.deepEqual(["WR-1", "wr 9", "WR11", "WR-2", "WR-12", "WR-13", "WR-3", "WR-4"].map((c) => typeOf(c)), ["needs", "risk", "plan", "licence", "review", "note", "proof", "hb"]);
  assert.equal(typeOf("SD01", "dawson"), "licence"); // a nought in front is the same code
  assert.equal(typeOf("SD-1", "sd"), "needs"); // not confused with SD-11
  assert.equal(typeOf("ZZ-9"), null); // unknown: the content decides
  assert.equal(typeOf("Proofs"), "proof");
  assert.equal(codeFor("risk", "windrush"), "WR-9");
  assert.equal(formLabel("risk", "windrush"), "Risk assessment (WR-9)");
  assert.equal(formLabel("risk", ""), "Risk assessment (SD-9)"); // no provider set: the organisation default
  assert.equal(formLabel("risk", null), "Risk assessment"); // not known yet: no code is made up
  assert.equal(formLabel("risk", null, "QQ-2"), "Risk assessment (QQ-2)");
});

test("two providers can use the same code: it is read in the resident's own set", () => {
  assert.equal(typeOf("SD1", "dawson"), "licence");
  assert.equal(typeOf("SD-1", "sd"), "needs");
  assert.notEqual(typeOf("SD9", "dawson"), "risk");
  assert.equal(typeOf("SD-9", "sd"), "risk");
  assert.equal(typeOf("SD9", ""), "risk"); // no provider on the property: the organisation default
  assert.equal(typeOf("SD9"), null); // provider not known: not guessed, the content decides
  assert.equal(typeOf("WR-9"), "risk"); // only one provider uses it
  assert.notEqual(typeOf("WR-4"), "risk"); // Windrush's Housing Benefit authorisation
  assert.equal(savedType("SD-9"), "risk"); // a folder name saved long ago
  assert.equal(savedType("WR-4"), "risk"); // filed as that before the real codes were known: it stays
  const read = { documents: [{ file: "a.pdf", type: "", code: "SD9" }], risks: [] };
  for (const [set, kind] of [["dawson", "proof"], ["sd", "risk"], [null, "proof"]]) { const files = [{ name: "a.pdf" }]; settleRead(files, structuredClone(read), set); assert.equal(files[0].kind, kind, String(set)); }
  const people = [{ id: "a", name: "Ann Made-Up", formSet: "dawson" }, { id: "b", name: "Bo Pretend", formSet: "" }];
  const sorted = (residentName) => checkSort({ residentName, code: "SD-9" }, { name: "x.pdf" }, people, "2026-12-01").folder;
  assert.deepEqual(["Ann Made-Up", "Bo Pretend", ""].map(sorted), ["proof", "risk", "proof"]);
});

test("settings saved before Dawson's codes get them; an admin's own Dawson list is kept", () => {
  const { dawson, ...old } = structuredClone(DEFAULT_SETS);
  try {
    useFormSets({ sets: old, defaultSet: "sd" });
    assert.equal(typeOf("SD1", "dawson"), "licence");
    assert.equal(formSets().defaultSet, "sd");
    useFormSets({ sets: { ...old, dawson: { name: "Dawson", forms: [{ code: "D-1", type: "risk", title: "Mine" }] } }, defaultSet: "sd" });
    assert.equal(codeFor("risk", "dawson"), "D-1");
    assert.equal(typeOf("D-1", "dawson"), "risk");
  } finally { useFormSets(); }
});

test("settings saved before Reliance's forms get them; codes an admin took out stay out, and so does Reliance once they delete it", () => {
  const { reliance, ...old } = structuredClone(DEFAULT_SETS); old.dawson.forms = old.dawson.forms.slice(0, 1); old.sd.forms = old.sd.forms.filter((f) => f.code !== "SD-2");
  try {
    useFormSets({ sets: old, defaultSet: "sd", v: 2 });
    const got = formSets();
    assert.deepEqual([got.sets.reliance, got.sets.dawson, got.sets.sd], [reliance, old.dawson, old.sd]);
    assert.deepEqual(["RL-9", "rl 12", "RL-16"].map((c) => typeOf(c, "reliance")), ["licence", "risk", "proof"]);
    useFormSets(checkSets({ sets: old, defaultSet: "sd" }));
    assert.equal(formSets().sets.reliance, undefined);
    useFormSets({ sets: { ...old, reliance: { name: "Reliance", forms: [{ code: "OURS", type: "risk", title: "Mine" }] } }, defaultSet: "sd", v: 2 });
    assert.equal(codeFor("risk", "reliance"), "OURS");
  } finally { useFormSets(); }
});

test("settings saved with the old guesses get the real codes; rows and names an admin confirmed stay", () => {
  const guess = (code, type) => ({ code, type, title: "Guess", guess: true }), old = { sets: { sd: { name: "SD forms", forms: [{ code: "SD-1", type: "needs", title: "Ours" }] },
    windrush: { name: "Our Windrush", forms: [guess("WR-4", "risk"), guess("WR-5", "plan"), { code: "WR-11", type: "proof", title: "Checked by us" }, { code: "WR-99", type: "note", title: "Ours too" }] } }, defaultSet: "windrush" };
  try {
    useFormSets(old);
    const { sets, defaultSet } = formSets();
    assert.deepEqual([sets.sd.name, sets.windrush.name, defaultSet], ["Concept Housing", "Our Windrush", "windrush"]);
    assert.deepEqual(["WR-4", "WR-9", "WR-11", "WR-99"].map((c) => typeOf(c, "windrush")), ["hb", "risk", "proof", "note"]);
    assert.equal(sets.sd.forms.find((f) => f.code === "SD-1").title, "Ours");
    assert.equal(typeOf("SD-2", "sd"), "licence");
    assert.ok(!sets.windrush.forms.some((f) => f.guess));
    // Saved again, it is the admin's list: a code they take out does not come back.
    const again = checkSets({ ...formSets(), sets: { ...sets, sd: { ...sets.sd, name: "SD forms", forms: sets.sd.forms.filter((f) => f.code !== "SD-2") } } });
    useFormSets(again);
    assert.ok(!formSets().sets.sd.forms.some((f) => f.code === "SD-2"));
    assert.equal(formSets().sets.sd.name, "SD forms");
  } finally { useFormSets(); }
});

test("admins can rename and add codes; for one provider a code can only mean one type", () => {
  const sets = structuredClone(DEFAULT_SETS);
  sets.windrush.forms.find((f) => f.code === "WR-9").code = "WR-RA";
  sets.acme = { name: "Acme Housing", forms: [{ code: "AC-3", type: "risk", title: "Risk matrix" }] };
  const cfg = checkSets({ sets, defaultSet: "acme" });
  try {
    useFormSets(cfg);
    assert.equal(typeOf("WR-RA"), "risk");
    assert.equal(typeOf("WR-9"), null); // and it does not come back by itself
    assert.equal(formLabel("risk", "acme"), "Risk assessment (AC-3)");
    assert.equal(formSets().defaultSet, "acme");
  } finally { useFormSets(); }
  assert.throws(() => checkSets({ sets: { a: { name: "A", forms: [{ code: "SD-9", type: "risk" }, { code: "sd 9", type: "plan" }] } } }), /used twice/);
  assert.throws(() => checkSets({ sets: { a: { name: "A", forms: [{ code: "X-1", type: "nonsense" }] } } }), /what kind of form/);
  assert.ok(checkSets({ sets: DEFAULT_SETS, defaultSet: "sd" })); // the built-in sets share codes across providers
});

test("risk scores on other scales become 1-10", () => {
  assert.deepEqual(["1/5", "3/5", "5/5", "4 out of 5", "2/3", "7", "7/10", "Low", "Medium", "High", "very high", "High risk"].map(toTen), [2, 6, 10, 8, 7, 7, 7, 2, 5, 8, 10, 8]);
  assert.deepEqual(["", "6/5", "12", "unsure"].map(toTen), [null, null, null, null]);
});

test("content decides the type: scores = risk, goals = plan, whatever the code", () => {
  assert.equal(classify("Form ZZ-7\nMoney: 4/5\nHealth: High risk score"), "risk");
  assert.equal(classify("Form ZZ-8\nGoal: pay rent on time"), "plan");
  assert.equal(classify("Windrush WR-9 Risk Assessment\nName: Kit"), "risk");
  assert.equal(classify("Three-month review of support"), "review");
  assert.equal(classify("A letter from the GP"), "proof");
  assert.equal(findCode("Windrush WR-9 Risk Assessment"), "WR-9");
});

test("nothing in the app is still keyed on a provider's codes", () => {
  const files = [...readdirSync(".").filter((f) => /^[a-z]+\.js$/.test(f)), ...readdirSync("public").filter((f) => f.endsWith(".js") && f !== "formtypes.js").map((f) => `public/${f}`)];
  const hits = files.flatMap((f) => readFileSync(f, "utf8").split("\n").map((line, i) => [f, i + 1, line]))
    .filter(([, , line]) => /["'`](SD|WR|RL)-\d+["'`]|\(SD-\d/.test(line) && !line.trim().startsWith("//")); // a code as a key or label, e.g. "SD-9" or "(SD-9"; examples in sentences are fine
  assert.deepEqual(hits.map(([f, n]) => `${f}:${n}`), []);
});
