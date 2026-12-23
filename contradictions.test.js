// The auditor's review: places where Pathway said two different things. Each test pins one of them.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { stopsFor } from "./public/journey.js";
import { itemsFor } from "./public/oversight.js";
import { missingAreas } from "./public/todo.js";
import { askAbout } from "./public/voice.js";
import { nextPhrases } from "./public/phrases.js";
import { rowOf } from "./caseload.js";
import { GUIDES } from "./public/help.js";

const R = (x = {}) => ({ id: "robin", name: "Robin Placeholder", worker: "Jo Bloggs", moveIn: "2026-10-01", risks: [], goals: [], notes: [], proofs: [], flags: [], actions: [], requests: [], ...x });

test("a concern sent in the app opens the To do tab, not a note that isn't there", () => {
  const r = R({ flags: [{ id: "c1", noteId: "concern", source: "concern", type: "safeguarding", reason: "Concern raised by Jo: x", status: "open", at: "2026-12-01T10:00:00Z" }] });
  assert.equal(itemsFor(r, "2026-12-02").find((x) => x.kind === "Safeguarding flag").href, "#/residents/robin/actions");
  assert.equal(rowOf(r, null, "2026-12-02").safeguarding, 1);
});

test("a week is only done when its focus was", () => {
  const week = (outcomeText) => stopsFor(R({ roadmap: { start: "2026-12-01", weeks: [{ week: 1, title: "Budget", risk: "Money" }] }, notes: [{ id: "n", date: "2026-12-02", text: "x", outcomeText }] }), "2026-12-03")[0].state;
  assert.equal(week("Today's focus was not finished: said no"), "tried");
  assert.equal(week("Budget sheet made"), "talk");
});

test("a high risk with no plan is always on the To do list", () => {
  const r = R({ risks: [{ name: "Money", score: 8 }], actions: [{ id: "a", text: "x", ref: "area:Money", status: "open" }] });
  assert.match(missingAreas(r, "2026-12-02").find((x) => x.name === "Money")?.text ?? "", /no risk management plan/);
});

test("'Robin rings the café' is asked about the same way as 'Robin to ring the café'", () => {
  const q = (text) => askAbout({ text, who: "Robin" }, "Robin");
  assert.equal(q("Robin rings the café about the hours"), q("Robin to ring the café about the hours"));
  assert.ok(nextPhrases("Robin").filter((x) => x.startsWith("Robin")).every((x) => x.startsWith("Robin to ")));
});

test("help never names a button that has gone", () => {
  const src = readFileSync("public/help.js", "utf8").split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");
  assert.doesNotMatch(src, /Start session|Write the full note|Drafts in progress|tap Change to/);
  assert.ok(GUIDES.length);
  const app = readdirSync("public").filter((f) => f.endsWith(".js") && f !== "help.js").map((f) => readFileSync(`public/${f}`, "utf8")).join("\n");
  for (const b of ["Start the visit", "Write my note", "Change the focus", "Finish off", "Who to see today"]) assert.ok(app.includes(b), b);
});
