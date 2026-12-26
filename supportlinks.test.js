// The tenants' "Get support" page: the list, its rules, and who may read and change it. Fictional data only.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SEED, NATIONS, SECTIONS, KEEP_IDS, cleanLink, editLinks, linksFor, nationOf, isUk, isOld, urgentGap, digits } from "./public/supportlinks.js";

const DAY = "2026-12-26", good = { section: "money", publisher: "Example Trust (fictional)", title: "Example page", url: "https://example.org/help", nations: ["Wales"], checked: DAY, about: "An example." };
const ids = (list) => list.map((l) => l.id);

test("the starting list is whole: real sections, unique ids, the ids My Week uses, and every row passes its own rules", () => {
  assert.equal(new Set(ids(SEED)).size, SEED.length);
  for (const id of ["moneyhelper-budget", "energy-help", "benefits-help", "talk-to-us", ...KEEP_IDS]) assert.ok(ids(SEED).includes(id), id);
  for (const l of SEED) assert.deepEqual(cleanLink(l, { id: l.id, today: DAY }), l);
  for (const [k] of SECTIONS) for (const n of NATIONS) assert.ok(linksFor(SEED, k, n).length, `${k} for ${n}`);
});

test("every nation has its own urgent line as well as the UK-wide ones", () => {
  assert.equal(urgentGap(SEED), "");
  const first = Object.fromEntries(NATIONS.map((n) => [n, linksFor(SEED, "urgent", n)[0]]));
  for (const n of NATIONS) assert.deepEqual(first[n].nations, [n]);
  assert.deepEqual(NATIONS.map((n) => first[n].phone), ["111", "111", "111", "0808 808 8000"]);
  assert.match(first.Wales.about, /press 2/); assert.match(first.England.about, /mental health option/); assert.match(first.Scotland.about, /mental health option/);
});

test("choosing a nation never shows another nation's line; choosing none still shows every urgent line", () => {
  for (const n of NATIONS) for (const [k] of SECTIONS) assert.ok(linksFor(SEED, k, n).every((l) => l.nations.includes(n)), `${k} ${n}`);
  assert.ok(!linksFor(SEED, "urgent", "England").some((l) => /lifeline|breathing|call-wales/.test(l.id)));
  const none = linksFor(SEED, "urgent");
  assert.deepEqual(new Set(ids(none)), new Set(ids(SEED.filter((l) => l.section === "urgent"))));
  assert.ok(isUk(none[0]));
  assert.ok(linksFor(SEED, "money").every(isUk));
  assert.deepEqual(["scotland", "Northern Ireland", "northern-ireland", "WALES", "france", "", null].map(nationOf), ["Scotland", "Northern Ireland", "Northern Ireland", "Wales", "", "", ""]);
});

test("a bad link is refused in plain words, and only the public fields are kept", () => {
  for (const url of ["http://example.org", "javascript:alert(1)", "https://user:pass@example.org", "https://user@example.org", "example.org", "https://localhost/x", "https://127.0.0.1/", "data:text/html,x", "", `https://example.org/${"a".repeat(600)}`])
    assert.throws(() => cleanLink({ ...good, url }, { today: DAY }), (e) => e.status === 400 && /https/.test(e.message), url);
  for (const checked of ["2026-12-27", "2026-02-30", "26/12/2026", "", undefined]) assert.throws(() => cleanLink({ ...good, checked }, { today: DAY }), /checked this today/, String(checked));
  for (const nations of [["France"], ["Wales", "Mars"], [], "Wales", undefined]) assert.throws(() => cleanLink({ ...good, nations }, { today: DAY }), /England, Scotland/);
  assert.throws(() => cleanLink({ ...good, section: "other" }, { today: DAY }), /section/);
  for (const k of ["publisher", "title", "about"]) assert.throws(() => cleanLink({ ...good, [k]: " " }, { today: DAY }));
  assert.throws(() => cleanLink({ ...good, phone: "ring me" }, { today: DAY }), /phone/);
  const row = cleanLink({ ...good, title: "x".repeat(999), secret: "Jo", by: "Jo" }, { today: DAY });
  assert.equal(row.title.length, 160);
  assert.deepEqual(Object.keys(row).sort(), Object.keys(SEED[0]).sort());
});

test("edits: ids stay, a new address must be checked, and no nation can lose its last urgent number", () => {
  const list = SEED.map((l) => ({ ...l }));
  const changed = editLinks(list, { op: "save", id: "samaritans", link: { ...SEED.find((l) => l.id === "samaritans"), id: "other", about: "New words." } }, "2027-01-02");
  const s = changed.links.find((l) => l.id === "samaritans");
  assert.deepEqual([s.about, s.checked, changed.links.length], ["New words.", DAY, list.length]);
  assert.notEqual(list.find((l) => l.id === "samaritans").about, "New words."); // the list passed in is not touched
  assert.throws(() => editLinks(list, { op: "save", id: "samaritans", link: { ...s, phone: "116 124" } }, DAY), /checked this today/);
  assert.throws(() => editLinks(list, { op: "delete", id: "talk-to-us" }, DAY), /My Week/);
  for (const b of [{ op: "delete" }, { op: "checked", id: "gone" }, { op: "save", id: "gone", link: good }]) assert.throws(() => editLinks(list, b, DAY), /not in the list/);
  // Down to one urgent row for Northern Ireland: it can't be removed, moved to another section or nation, or left without a number.
  const lone = list.filter((l) => l.section !== "urgent" || ["lifeline-ni", "nhs-111-england", "nhs-24-scotland", "nhs-111-wales"].includes(l.id)), ni = lone.find((l) => l.id === "lifeline-ni");
  assert.throws(() => editLinks(lone, { op: "delete", id: "lifeline-ni" }, DAY), /Northern Ireland would have no urgent/);
  for (const x of [{ section: "money" }, { nations: ["Wales"] }, { phone: "" }]) assert.throws(() => editLinks(lone, { op: "save", id: ni.id, checkedNow: true, link: { ...ni, ...x } }, DAY), /Northern Ireland would have no urgent/);
  assert.ok(isOld({ checked: "2026-06-01" }, DAY) && !isOld({ checked: "2026-08-01" }, DAY));
});

test("the page itself: urgent help is written in it, with the list's own numbers, and no inline script", () => {
  const html = readFileSync(new URL("./public/support.html", import.meta.url), "utf8"), js = readFileSync(new URL("./public/supportpage.js", import.meta.url), "utf8");
  assert.ok(html.indexOf('id="urgent"') < html.indexOf('id="more"') && html.includes('href="tel:999"'));
  for (const id of ["samaritans", "nhs-111-england", "lifeline-ni"]) assert.ok(html.includes(`tel:${digits(SEED.find((l) => l.id === id).phone)}"`), id);
  assert.doesNotMatch(html, /<script(?![^>]*\ssrc=)|\son\w+=|<(details|dialog)/);
  // Every value from the list goes through esc() before it is put on the page.
  for (const f of ["publisher", "title", "about", "url"]) assert.doesNotMatch(js, new RegExp(`\\$\\{l\\.${f}\\}`), f);
});

// ---- The real server, on its own data folder.
const PORT = 37000 + Math.floor(Math.random() * 2000), dir = mkdtempSync(join(tmpdir(), "support-")), base = `http://127.0.0.1:${PORT}`;
let server; const jar = {};
before(async () => {
  server = spawn(process.execPath, ["server.js", "--demo"], { cwd: new URL(".", import.meta.url), env: { ...process.env, PORT, HOST: "127.0.0.1", DATA_DIR: dir, ANTHROPIC_API_KEY: "" } });
  let out = "";
  await new Promise((ok, no) => {
    server.stderr.on("data", (d) => (out += d));
    server.stdout.on("data", (d) => { out += d; if (out.includes("Pathway on")) ok(); });
    server.on("exit", () => no(new Error(out)));
  });
  for (const [, role, user, pass] of out.matchAll(/^\s+(\w+)\s+([\w.]+)\s+(\S+)$/gm)) {
    const res = await fetch(`${base}/api/login`, { method: "POST", body: JSON.stringify({ username: user, password: pass }) });
    jar[role] ??= res.headers.get("set-cookie").split(";")[0];
  }
});
after(() => { server?.kill(); rmSync(dir, { recursive: true, force: true, maxRetries: 20 }); });
const call = async (role, path, body) => { const res = await fetch(base + path, { method: body ? "POST" : "GET", headers: role ? { cookie: jar[role] } : {}, body: body && JSON.stringify(body) }); return { status: res.status, json: await res.json().catch(() => null) }; };

test("server: anyone reads the page and the list, and the list holds nothing else", async () => {
  const page = await fetch(`${base}/support.html?nation=wales`);
  assert.equal(page.status, 200); assert.match(page.headers.get("content-security-policy"), /default-src 'self'/);
  const got = await call(null, "/api/support-links");
  assert.equal(got.status, 200); assert.deepEqual(got.json, { links: SEED });
  assert.equal((await call(null, "/api/services")).status, 401);
});

test("server: signed out, workers, the RSL and agents can't change the list; managers and admins can, and it is logged", async () => {
  const add = { op: "save", checkedNow: true, link: good };
  assert.deepEqual(Object.keys(jar).sort(), ["admin", "agent", "auditor", "manager", "rsl", "tenant", "worker"]);
  assert.equal((await call(null, "/api/support-links", add)).status, 401);
  for (const role of ["worker", "rsl", "agent", "tenant"]) { assert.equal((await call(role, "/api/support-links", add)).status, 403, role); assert.equal((await call(role, "/api/support-links")).status, 200, role); }
  const nasty = `<img src=x onerror=alert(1)>`;
  const saved = await call("manager", "/api/support-links", { ...add, link: { ...good, title: nasty } });
  assert.equal(saved.status, 200, JSON.stringify(saved.json));
  const row = saved.json.links.at(-1);
  assert.equal(row.title, nasty); // kept as typed; the page escapes it
  assert.equal((await call("manager", "/api/support-links", { ...add, link: { ...good, url: "javascript:alert(1)" } })).status, 400);
  assert.equal((await call("admin", "/api/support-links", { op: "checked", id: row.id })).status, 200);
  assert.equal((await call("admin", "/api/support-links", { op: "delete", id: row.id })).status, 200);
  assert.deepEqual((await call(null, "/api/support-links")).json.links, SEED.map((l) => l)); // back to the start, and no staff name in it
  const log = (await call("admin", "/api/access-log")).json.filter((x) => /Get support links/.test(x.what));
  assert.deepEqual(log.map((x) => x.what.split(" ")[0]), ["Removed", "Checked", "Added"]);
  assert.ok(log.every((x) => x.who && x.at));
});
