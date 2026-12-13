import { test } from "node:test";
import assert from "node:assert/strict";
import { makeZip } from "./public/zipwrite.js";
import { unzip } from "./sheetimport.js";

test("makeZip writes a zip that opens, with folders and the exact bytes", async () => {
  const enc = new TextEncoder(), pdf = new Uint8Array([37, 80, 68, 70, 0, 255, 1, 2]);
  const blob = makeZip([{ name: "Robin - Whole file.csv", data: enc.encode("a,b\n1,2\n") }, { name: "Proofs/letter.pdf", data: pdf }]);
  const files = unzip(Buffer.from(await blob.arrayBuffer()));
  const get = (n) => Buffer.from(files.get(n)());
  assert.equal(get("Robin - Whole file.csv").toString(), "a,b\n1,2\n");
  assert.deepEqual([...get("Proofs/letter.pdf")], [...pdf]);
});
