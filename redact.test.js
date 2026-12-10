import test from "node:test";
import assert from "node:assert/strict";
import { redactor } from "./redact.js";

test("names: resident becomes [R], other residents their initials", () => {
  const { redact, restore, initials } = redactor("Alex Sample", ["Sam Example", "Jamie Test"]);
  assert.equal(redact("Alex Sample met Alex. Sample said hi. Sam Example and Jamie were there."), "[R] met [R]. [R] said hi. SE and JT were there.");
  assert.equal(redact("ALEX SAMPLE"), "[R]");
  assert.equal(initials, "AS");
  assert.equal(redact("Jo Bloggs (worker) visited."), "Jo Bloggs (worker) visited.");
  assert.deepEqual(restore({ a: "[R] said", b: ["[R]"], n: 3 }), { a: "Alex said", b: ["Alex"], n: 3 });
  assert.equal(restore("[R] is 34", "AS"), "AS is 34");
});

test("patterns: NI, DOB, card, sort code, account, password, email, phone, postcode", () => {
  const { redact } = redactor("Alex Sample");
  const cases = [
    ["NI AB 12 34 56 C on file", "NI [NI NUMBER] on file"],
    ["NI: JK123456A", "NI: [NI NUMBER]"],
    ["DOB: 01/02/1990", "DOB: [DOB]"],
    ["date of birth 3 March 1990", "date of birth [DOB]"],
    ["card 4111 1111 1111 1111 used", "card [CARD] used"],
    ["sort code 12-34-56", "sort code [SORT CODE]"],
    ["account number 12345678", "account number [ACCOUNT]"],
    ["password: hunter2 for UC", "password: [PASSWORD] for UC"],
    ["PIN is 1234", "PIN is [PASSWORD]"],
    ["email alex.sample@example.com now", "email [EMAIL] now"],
    ["call 07700 900123 or +44 7700 900123", "call [PHONE] or [PHONE]"],
    ["landline 0121 496 0000", "landline [PHONE]"],
    ["lives at B1 1AA and SW1A 1AA", "lives at [POSTCODE] and [POSTCODE]"],
  ];
  for (const [input, out] of cases) assert.equal(redact(input), out, input);
});

test("dates and ordinary numbers are kept", () => {
  const { redact } = redactor("Alex Sample");
  const keep = "Session 2026-11-05 | written 2026-12-01. Score 7/10, room 2, 26-11-26, £45.50 a week, 3 bills.";
  assert.equal(redact(keep), keep);
});
