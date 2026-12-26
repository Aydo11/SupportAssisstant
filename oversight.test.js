import test from "node:test";
import assert from "node:assert/strict";
import { itemsFor, oversight } from "./public/oversight.js";

const base = { id: "t1", name: "Test Person", worker: "Jo", property: "1 Test Road", moveIn: "2026-11-01", risks: [], proofs: [], notes: [{ date: "2026-12-08", text: "Met", proof: "letter.pdf" }] };

test("itemsFor: urgent safeguarding and RED audit link into the file; tips are left out", () => {
  const r = { ...base, audit: { rag: "RED", total: 7, autoRed: ["No records for 20 days"] },
    flags: [{ status: "open", type: "safeguarding", noteId: "t1-a0", reason: "Disclosure" }, { status: "open", type: "tip", noteId: "t1-a0" }, { status: "open", type: "compliance", noteId: "draft" }] };
  const items = itemsFor(r, "2026-12-10");
  const sg = items.find((x) => x.kind === "Safeguarding flag");
  assert.equal(sg.level, 0); assert.equal(sg.href, "#/visit/t1/t1-a0");
  const red = items.find((x) => x.kind === "File audit RED");
  assert.equal(red.level, 0); assert.equal(red.href, "#/residents/t1/audit"); assert.match(red.text, /No records for 20 days/);
  assert.ok(!items.some((x) => /Tip|Compliance/.test(x.kind)), "tips and draft flags are not manager items");
});

test("itemsFor: contact gaps by length, unsigned note", () => {
  assert.ok(!itemsFor(base, "2026-12-10").some((x) => x.kind === "No contact")); // seen 2 days ago
  assert.equal(itemsFor(base, "2026-12-18").find((x) => x.kind === "No contact").level, 1); // 10 days
  assert.equal(itemsFor(base, "2026-12-30").find((x) => x.kind === "No contact").level, 0); // 22 days
  assert.equal(itemsFor({ ...base, draft: {} }, "2026-12-10").find((x) => x.kind === "Note not signed").href, "#/check/t1");
  const started = itemsFor({ ...base, draft: null, session: { date: "2026-12-10", worker: "Sam Cover" } }, "2026-12-10").find((x) => x.kind === "Note not signed");
  assert.equal(started.href, "#/session/t1"); assert.match(started.text, /by Sam Cover/);
});

test("oversight: managers see it, workers and the RSL do not; names are escaped", () => {
  const r = { ...base, name: "<b>X</b>", draft: {} };
  assert.equal(oversight([r], "2026-12-10", "worker"), "");
  assert.equal(oversight([r], "2026-12-10", "rsl"), "");
  const html = oversight([r], "2026-12-10", "manager");
  assert.match(html, /Needs your attention/); assert.match(html, /&lt;b&gt;X&lt;\/b&gt;/); assert.match(html, /Worker audit/);
});

test("itemsFor: a risk scored 5+ with no plan is Urgent; with a plan, or under 5, it is not", () => {
  const r = { ...base, risks: [{ name: "Money", score: 7, plan: null }, { name: "Mental health", score: 6, plan: "2026-11-05" }, { name: "Isolation", score: 4, plan: null }] };
  const noPlan = itemsFor(r, "2026-12-10").filter((x) => x.kind === "No risk plan");
  assert.equal(noPlan.length, 1);
  assert.equal(noPlan[0].level, 0);
  assert.match(noPlan[0].text, /Money scored 7\/10/);
  assert.equal(noPlan[0].href, "#/residents/t1/actions");
});

test("contact gaps follow the expected-contact setting: late over N days, urgent over 2N", () => {
  const fortnightly = { ...base, contactDays: 14 }; // last contact 2026-12-08
  assert.ok(!itemsFor(fortnightly, "2026-12-18").some((x) => x.kind === "No contact")); // 10 days: fine
  assert.equal(itemsFor(fortnightly, "2026-12-25").find((x) => x.kind === "No contact").level, 1); // 17 days
  assert.equal(itemsFor(fortnightly, "2027-01-06").find((x) => x.kind === "No contact").level, 0); // 29 days
  assert.equal(itemsFor(base, "2026-12-23").find((x) => x.kind === "No contact").level, 0); // weekly default: 15 days is urgent
});

test("itemsFor: the same flag on several notes shows once per resident, with a count and the dates", () => {
  const flag = (noteId, reason) => ({ status: "open", type: "compliance", noteId, reason, at: "2026-12-10T10:00:00Z" });
  const r = { ...base, notes: [{ id: "t1-a0", date: "2026-12-01", text: "Met", proof: "x" }, { id: "t1-a1", date: "2026-12-04", text: "Met", proof: "x" }, { id: "t1-a2", date: "2026-12-08", text: "Met", proof: "x" }],
    flags: ["t1-a0", "t1-a1", "t1-a2"].flatMap((id) => [flag(id, "Same wording as an earlier note."), flag(id, "Money is not mentioned.")]) };
  const items = itemsFor(r, "2026-12-10").filter((x) => x.kind === "Compliance flag");
  assert.equal(items.length, 2);
  assert.match(items[0].text, /3 times: 2026-12-01, 2026-12-04, 2026-12-08/);
  assert.equal(items[0].href, "#/visit/t1/t1-a2");
});

test("itemsFor: no key worker is urgent on Needs you now, says who it was, and opens the staff picker", () => {
  const x = itemsFor({ ...base, worker: "", workerWhy: "'adam' isn't on the staff list" }, "2026-12-10").find((i) => i.kind === "No key worker");
  assert.deepEqual([x.level, x.text, x.href], [0, "'adam' isn't on the staff list: pick someone", "#/residents?assign=t1"]);
  assert.ok(!itemsFor(base, "2026-12-10").some((i) => i.kind === "No key worker"));
});

test("itemsFor: an open AI safeguarding flag on an unsigned draft is an urgent manager item", () => {
  const r = { ...base, flags: [{ status: "open", type: "safeguarding", source: "ai", noteId: "draft", reason: "Says a visitor took her bank card" },
    { status: "open", type: "safeguarding", source: "pattern", noteId: "draft", reason: "Word check" }, { status: "resolved", type: "safeguarding", source: "ai", noteId: "draft", reason: "Old" }] };
  const sg = itemsFor(r, "2026-12-10").filter((x) => x.kind === "Safeguarding flag");
  assert.equal(sg.length, 2); // the word check's worry waits for a manager too; the resolved one does not
  assert.equal(sg[0].level, 0);
  assert.equal(sg[0].href, "#/check/t1");
  assert.match(sg[0].text, /bank card/);
});

test("goals not worked on and risks with no clear outcome are on the list once each, never on top of Risk not worked on", () => {
  const today = "2026-12-15", note = (id, date, extra = {}) => ({ id, date, worker: "Jo", contact: "In Person", text: "Session.", risks: ["Money"], lateEntries: [], ...extra });
  const r = { ...base, moveIn: "2026-06-01", risks: [{ name: "Money", score: 7, plan: "2026-11-01" }, { name: "Mental health", score: 6, plan: "2026-11-01" }, { name: "Isolation", score: 3, plan: null }],
    notes: [note("n1", "2026-12-01"), note("n2", "2026-12-10"), note("n3", "2026-10-01", { risks: ["Isolation"] })] };
  const items = itemsFor(r, today), of = (k) => items.filter((x) => x.kind === k);
  assert.deepEqual(of("No clear outcome").map((x) => x.text), ["Money is scored 7/10 and has no outcome reached in 8 weeks."]);
  assert.equal(of("No clear outcome")[0].href, "#/residents/t1/progress");
  assert.equal(of("No clear outcome")[0].level, 2);
  assert.deepEqual(of("Goal not worked on").map((x) => x.text), ["No session on Isolation for 10 weeks (last 1 Oct 2026)."]);
  assert.deepEqual(of("Risk not worked on").length, 1); // Mental health: said once, by the item that was there already
  assert.ok(!items.some((x) => /Mental health/.test(x.text) && x.kind !== "Risk not worked on"));
  assert.ok(!itemsFor({ ...r, archived: { date: "2026-12-01" } }, today).some((x) => ["Goal not worked on", "No clear outcome"].includes(x.kind)));
});
