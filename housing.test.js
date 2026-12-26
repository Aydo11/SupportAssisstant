// One setting says what tenants pay for their home and what it covers; every sheet, game and AI prompt follows it.
import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import { HOUSING, setHousing, cleanHousing, homeBills, ownEnergy, homeLine } from "./public/housing.js";
import { template, moneyFromFile } from "./public/material.js";
import { BILLS } from "./public/flows/sort-game.js";
import { SURPRISES, NEXT_UP } from "./public/flows/payday.js";
import { FLOWS } from "./public/activity.js";

afterEach(() => setHousing({ label: "Service charge", includes: ["electricity"] }));
const sheet = (kind) => JSON.stringify(template(kind, { first: "Kim", file: "x", asked: "" }));

test("by default: a service charge with electricity in it, and no energy bill anywhere", () => {
  assert.deepEqual(homeBills(), ["Service charge"]);
  assert.deepEqual(moneyFromFile("x").bills.map(([n]) => n), ["Service charge", "Phone", "Food", "Travel"]);
  for (const k of ["budget", "bills"]) { assert.match(sheet(k), /Service charge/); assert.doesNotMatch(sheet(k), /\brent\b|gas|electric/i, k); }
  assert.doesNotMatch(JSON.stringify([BILLS.map((b) => [b.name, b.from, b.why]), SURPRISES, NEXT_UP]), /\brent\b|"Gas|energy|meter|heating on/i);
  assert.match(homeLine(), /includes electricity: never suggest a separate bill/);
});
test("a provider with another set-up changes it once", () => {
  setHousing({ label: "  Rent  ", includes: [] });
  assert.deepEqual(homeBills(), ["Rent", "Gas and electric"]);
  assert.match(sheet("budget"), /Gas and electric/); assert.match(sheet("bills"), /your gas and electric, or have to go to court/);
  assert.doesNotMatch(homeLine(), /never suggest/);
  setHousing({ label: "Service charge", includes: ["gas"] }); assert.equal(ownEnergy(), "Electric");
});
test("the setting is cleaned: unknown covers dropped, an empty name goes back to Service charge, nothing given keeps the default", () => {
  assert.deepEqual(cleanHousing({ label: "", includes: ["water", "gold", "electricity"] }), { label: "Service charge", includes: ["electricity", "water"] });
  assert.deepEqual(cleanHousing(undefined), { label: "Service charge", includes: ["electricity"] });
  setHousing(undefined); assert.equal(HOUSING.label, "Service charge");
});
test("arrears on file keep their own name: a real debt is never renamed", () => { assert.ok(moneyFromFile("Rent arrears £300").bills.some(([n]) => n === "Rent arrears")); assert.ok(FLOWS.budget); });
