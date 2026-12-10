import test from "node:test";
import assert from "node:assert/strict";
import { stopActions, EDIT_LABEL } from "./public/journey.js";

const r = { id: "alex" };
const stop = (state, notes = []) => ({ state, notes });
const labels = (res, s) => stopActions(res, s).map((a) => a.label);

test("a done stop gives View and Edit, never Get ready or Start session", () => {
  const done = stop("done", [{ id: "alex-s3" }]), talk = stop("talk", [{ id: "alex-s4" }]);
  for (const res of [r, { ...r, prep: {} }]) {
    assert.deepEqual(labels(res, done), ["View session", EDIT_LABEL]);
    assert.deepEqual(labels(res, talk), ["View session", EDIT_LABEL, "Add proof"]);
  }
  assert.equal(stopActions(r, done)[0].href, "#/visit/alex/alex-s3");
  assert.equal(stopActions(r, done)[1].href, "#/visit/alex/alex-s3#amend");
});

test("current and upcoming stops get ready, overdue ones catch up, a draft is continued", () => {
  assert.equal(labels(r, stop("current"))[0], "Get ready");
  assert.equal(labels(r, stop("upcoming"))[0], "Get ready");
  assert.equal(labels({ ...r, prep: {} }, stop("current"))[0], "Start session");
  assert.equal(labels(r, stop("overdue"))[0], "Catch up");
  assert.equal(labels({ ...r, draft: {} }, stop("current"))[0], "Continue draft (not signed yet)");
});
