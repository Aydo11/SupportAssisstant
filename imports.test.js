// The browser files import each other by "/name.js"; node tests never load them, so check every imported name really exists.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const dir = new URL("./public/", import.meta.url), src = (f) => readFileSync(new URL(f, dir), "utf8");
const exportsOf = (f) => new Set([...src(f).matchAll(/export\s+(?:async\s+)?(?:const|let|function\*?|class)\s+([\w$]+)/g)].map((m) => m[1])
  .concat([...src(f).matchAll(/export\s*\{([^}]*)\}/g)].flatMap((m) => m[1].split(",").map((x) => x.trim().split(/\s+as\s+/).pop()))));

test("every name a browser file imports is exported by that file", () => {
  const missing = [];
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".js")))
    for (const [, names, from] of src(f).matchAll(/import\s*\{([^}]*)\}\s*from\s*"\/([\w-]+\.js)"/g)) {
      const have = exportsOf(from);
      for (const n of names.split(",").map((x) => x.trim().split(/\s+as\s+/)[0]).filter(Boolean)) if (!have.has(n)) missing.push(`${f}: ${n} from /${from}`);
    }
  assert.deepEqual(missing, []);
});
