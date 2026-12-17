// Pathway's records in one SQLite file, data/pathway.db (node:sqlite is built into Node 22: no extra package). Fictional data only.
// The rest of the server still works on the same JSON shapes as before (store, the added residents, the properties); this file
// loads them at start and writes back only what changed, inside one transaction per save.
//   residents   one row per resident: their record (added in the app), their state (store[id]) and indexed columns for the lists
//   history     each resident's notes, audit history and late entries: one row per entry, added once, never changed (triggers)
//   logs        the lists that only ever grow (access log, AI log, chat log, staff log...): the same, one row per entry
//   messages    chat messages, one row each (a message can be edited or removed, so these rows can change)
//   day_audits  the daily audit runs, one row per run, never changed
//   properties  one row per property
//   kv          every other top-level key of the store (staff, accounts, settings...), one row each
// shortcut: one server process owns the file and keeps the working set in memory; to run several servers, move to managed Postgres.
import { DatabaseSync } from "node:sqlite";
import { existsSync, readFileSync, renameSync } from "node:fs";
import { join } from "node:path";

export const LOGS = new Set(["_accessLog", "_aiLog", "_chatLog", "_staffLog", "_settingsLog", "_bulkLog", "_recEvents", "_loneLog"]);
export const HISTORY = ["notes", "auditHistory", "lateEntries"];
const NEVER_CHANGED = "Records are never edited or deleted. Add a LATE ENTRY with today's date, your name and the reason.";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, json TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS residents (id TEXT PRIMARY KEY, pos INTEGER, rec TEXT, state TEXT,
  name TEXT, property_id TEXT, worker TEXT, session_worker TEXT, archived INTEGER NOT NULL DEFAULT 0, search TEXT);
CREATE INDEX IF NOT EXISTS residents_pos ON residents (pos);
CREATE INDEX IF NOT EXISTS residents_property ON residents (property_id, pos);
CREATE INDEX IF NOT EXISTS residents_worker ON residents (worker, pos);
CREATE INDEX IF NOT EXISTS residents_session ON residents (session_worker);
CREATE TABLE IF NOT EXISTS history (rid TEXT NOT NULL, kind TEXT NOT NULL, seq INTEGER NOT NULL, json TEXT NOT NULL, PRIMARY KEY (rid, kind, seq)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS logs (key TEXT NOT NULL, seq INTEGER NOT NULL, json TEXT NOT NULL, PRIMARY KEY (key, seq)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS day_audits (seq INTEGER PRIMARY KEY, day TEXT, kind TEXT, json TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS messages (id TEXT PRIMARY KEY, seq INTEGER NOT NULL, chat TEXT, json TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS properties (id TEXT PRIMARY KEY, seq INTEGER NOT NULL, json TEXT NOT NULL);
${["history", "logs", "day_audits"].map((t) => `
CREATE TRIGGER IF NOT EXISTS ${t}_no_update BEFORE UPDATE ON ${t} BEGIN SELECT RAISE(ABORT, '${NEVER_CHANGED.replaceAll("'", "''")}'); END;
CREATE TRIGGER IF NOT EXISTS ${t}_no_delete BEFORE DELETE ON ${t} BEGIN SELECT RAISE(ABORT, '${NEVER_CHANGED.replaceAll("'", "''")}'); END;`).join("")}`;

const readJson = (f, empty) => (existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : empty);
const OLD_FILES = ["store.json", "properties.json", "added-residents.json", "day-audits.jsonl"];

// base: the demo residents from data/residents.json (kept in git, read on every start, so not copied in).
export function openDb(dir, base = []) {
  const db = new DatabaseSync(join(dir, "pathway.db"));
  db.exec("PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 5000;");
  db.exec(SCHEMA);
  const tx = (fn) => { db.exec("BEGIN IMMEDIATE"); try { const out = fn(); db.exec("COMMIT"); return out; } catch (e) { db.exec("ROLLBACK"); throw e; } };
  const q = (sql) => db.prepare(sql);
  const put = {
    kv: q("INSERT INTO kv (key, json) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET json = excluded.json WHERE json IS NOT excluded.json"),
    kvMark: q("INSERT OR IGNORE INTO kv (key, json) VALUES (?, '[]')"),
    kvDrop: q("DELETE FROM kv WHERE key = ?"),
    state: q("INSERT INTO residents (id, state) VALUES (?, ?) ON CONFLICT (id) DO UPDATE SET state = excluded.state WHERE state IS NOT excluded.state"),
    rec: q("INSERT INTO residents (id, rec) VALUES (?, ?) ON CONFLICT (id) DO UPDATE SET rec = excluded.rec"),
    link: q("INSERT INTO residents (id, property_id) VALUES (?, ?) ON CONFLICT (id) DO UPDATE SET property_id = excluded.property_id"),
    index: q(`INSERT INTO residents (id, name, property_id, worker, session_worker, archived, search, pos) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET
      name = excluded.name, property_id = excluded.property_id, worker = excluded.worker, session_worker = excluded.session_worker, archived = excluded.archived, search = excluded.search, pos = excluded.pos`),
    history: q("INSERT INTO history (rid, kind, seq, json) VALUES (?, ?, ?, ?)"),
    log: q("INSERT INTO logs (key, seq, json) VALUES (?, ?, ?)"),
    run: q("INSERT INTO day_audits (seq, day, kind, json) VALUES (?, ?, ?, ?)"),
    message: q("INSERT INTO messages (id, seq, chat, json) VALUES (?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET seq = excluded.seq, chat = excluded.chat, json = excluded.json WHERE seq IS NOT excluded.seq OR json IS NOT excluded.json"),
    property: q("INSERT INTO properties (id, seq, json) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET seq = excluded.seq, json = excluded.json WHERE seq IS NOT excluded.seq OR json IS NOT excluded.json"),
  };
  const counts = new Map(), indexed = new Map(), rowIds = new Set();
  let pending = null; // counts to keep once the transaction commits

  // Lists that only grow: rows past the saved count are added. A list that got shorter is refused, never silently dropped.
  const append = (key, list, add) => {
    const n = pending?.get(key) ?? counts.get(key) ?? 0;
    if (list.length < n) throw new Error(`${key} lost entries: records are append-only, so nothing is saved.`);
    for (let i = n; i < list.length; i++) add(i, list[i]);
    pending.set(key, list.length);
    return list.length - n;
  };
  const writeResident = (id, s) => {
    if (!s || typeof s !== "object") return 0;
    const head = { ...s };
    let changes = 0;
    for (const k of HISTORY) if (Array.isArray(s[k])) { head[k] = []; changes += append(`${id}|${k}`, s[k], (i, x) => put.history.run(id, k, i, JSON.stringify(x))); }
    return changes + Number(put.state.run(id, JSON.stringify(head)).changes);
  };
  const writeKey = (store, k) => {
    const v = store[k];
    if (rowIds.has(k)) return writeResident(k, v);
    if (k === "dayAudits") return Array.isArray(v) ? append("dayAudits", v, (i, x) => put.run.run(i, x.day ?? null, x.kind ?? null, JSON.stringify(x))) : 0;
    if (v === undefined) return Number(put.kvDrop.run(k).changes);
    if (LOGS.has(k) && Array.isArray(v)) { put.kvMark.run(k); return append(k, v, (i, x) => put.log.run(k, i, JSON.stringify(x))); }
    if (k === "_chatMsgs" && Array.isArray(v)) { put.kvMark.run(k); return v.reduce((n, m, i) => n + Number(put.message.run(String(m.id ?? `#${i}`), i, m.chat ?? null, JSON.stringify(m)).changes), 0); }
    return Number(put.kv.run(k, JSON.stringify(v)).changes);
  };
  // The columns the lists filter on, from the residents as the server worked them out (key worker, property, open session, moved out).
  const syncIndex = (residents, store) => {
    let changes = 0;
    residents.forEach((r, i) => {
      const s = store[r.id], row = [r.name ?? "", r.propertyId ?? null, r.worker ?? "", s?.session?.worker ?? "", s?.archived ? 1 : 0,
        [r.name, r.room, r.property, r.provider].map((v) => String(v ?? "")).join("\n").toLowerCase(), i];
      const sig = JSON.stringify(row);
      if (indexed.get(r.id) === sig) return;
      put.index.run(r.id, ...row);
      rowIds.add(r.id);
      pending.set(`#${r.id}`, sig);
      changes++;
    });
    return changes;
  };
  const commit = () => { for (const [k, v] of pending) if (k[0] === "#") indexed.set(k.slice(1), v); else counts.set(k, v); pending = null; };
  // One save: the keys this request used, the index columns, and the properties when asked. All or nothing.
  const write = (store, keys, residents = [], props = null) => {
    const changes = tx(() => {
      pending = new Map();
      let n = keys.reduce((n, k) => n + writeKey(store, k), 0) + syncIndex(residents, store);
      if (props) props.properties.forEach((p, i) => (n += Number(put.property.run(p.id, i, JSON.stringify(p)).changes)));
      return n;
    });
    commit();
    return changes;
  };

  // First start with the database: bring in the old files in one transaction, then keep them beside it as *.migrated.
  if (!q("SELECT value FROM meta WHERE key = 'created'").get()) {
    const store = readJson(join(dir, "store.json"), {}), props = readJson(join(dir, "properties.json"), { properties: [], links: {} }), added = readJson(join(dir, "added-residents.json"), []);
    // Daily audit runs: the append-only file, plus any still inline in an older store (those first, as before).
    const onDisk = existsSync(join(dir, "day-audits.jsonl")) ? readFileSync(join(dir, "day-audits.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
    const seen = new Set(onDisk.map((x) => `${x.day}|${x.kind}|${x.at}`)), runs = [...(store.dayAudits ?? []).filter((x) => !seen.has(`${x.day}|${x.kind}|${x.at}`)), ...onDisk];
    delete store.dayAudits;
    const people = [...base, ...added];
    tx(() => {
      pending = new Map();
      people.forEach((r, i) => { put.index.run(r.id, r.name ?? "", null, "", "", 0, "", i); rowIds.add(r.id); });
      added.forEach((r) => put.rec.run(r.id, JSON.stringify(r)));
      for (const [id, p] of Object.entries(props.links ?? {})) { put.link.run(id, p); rowIds.add(id); }
      for (const k of Object.keys(store)) writeKey(store, k);
      append("dayAudits", runs, (i, x) => put.run.run(i, x.day ?? null, x.kind ?? null, JSON.stringify(x)));
      props.properties.forEach((p, i) => put.property.run(p.id, i, JSON.stringify(p)));
      q("INSERT INTO meta (key, value) VALUES ('created', ?)").run(new Date().toISOString());
    });
    pending = null;
    for (const f of OLD_FILES) if (existsSync(join(dir, f))) try { renameSync(join(dir, f), join(dir, `${f}.migrated`)); } catch (e) { console.warn(`Imported ${f} but could not rename it (${e.code}). It is not read again.`); }
    counts.clear(); rowIds.clear();
  }

  // Load everything back into the shapes the server uses.
  const store = {}, links = {}, added = [];
  for (const { key, json } of q("SELECT key, json FROM kv").iterate()) store[key] = JSON.parse(json);
  for (const { key, json } of q("SELECT key, json FROM logs ORDER BY key, seq").iterate()) (Array.isArray(store[key]) ? store[key] : (store[key] = [])).push(JSON.parse(json));
  for (const k of LOGS) if (Array.isArray(store[k])) counts.set(k, store[k].length);
  if (Array.isArray(store._chatMsgs)) for (const { json } of q("SELECT json FROM messages ORDER BY seq").iterate()) store._chatMsgs.push(JSON.parse(json));
  for (const r of q("SELECT id, rec, state, property_id FROM residents ORDER BY pos IS NULL, pos").iterate()) {
    rowIds.add(r.id);
    if (r.rec) added.push(JSON.parse(r.rec));
    if (r.state) store[r.id] = JSON.parse(r.state);
    if (r.property_id) links[r.id] = r.property_id;
  }
  for (const { rid, kind, json } of q("SELECT rid, kind, json FROM history ORDER BY rid, kind, seq").iterate()) {
    const list = ((store[rid] ??= {})[kind] ??= []);
    list.push(JSON.parse(json));
    counts.set(`${rid}|${kind}`, list.length);
  }
  const runs = q("SELECT json FROM day_audits ORDER BY seq").all().map((x) => JSON.parse(x.json));
  counts.set("dayAudits", runs.length);
  const properties = q("SELECT json FROM properties ORDER BY seq").all().map((x) => JSON.parse(x.json));

  // One page of the residents this person may see (scope, from access.js scopeOf), with the list filters, in the order they were added.
  const page = (scope, { property = "", worker = "", q: text = "" } = {}, limit = 200, offset = 0) => {
    if (scope.none) return { ids: [], total: 0 };
    const where = ["pos IS NOT NULL"], args = [];
    if (scope.worker) { where.push("(worker = ? OR session_worker = ?)"); args.push(scope.worker, scope.worker); }
    if (scope.team) { where.push("(worker IN (SELECT value FROM json_each(?)) OR session_worker IN (SELECT value FROM json_each(?)) OR worker = '')"); args.push(JSON.stringify(scope.team), JSON.stringify(scope.team)); }
    if (scope.properties) { where.push("property_id IN (SELECT value FROM json_each(?))"); args.push(JSON.stringify(scope.properties)); }
    if (property) { where.push("property_id = ?"); args.push(property); }
    if (worker) { where.push("worker = ?"); args.push(worker); }
    if (text.trim()) { where.push("instr(search, ?) > 0"); args.push(text.trim().toLowerCase()); }
    const w = where.join(" AND ");
    return { ids: q(`SELECT id FROM residents WHERE ${w} ORDER BY pos LIMIT ? OFFSET ?`).all(...args, limit, offset).map((x) => x.id), total: q(`SELECT count(*) AS n FROM residents WHERE ${w}`).get(...args).n };
  };

  return {
    store, added, runs, props: { properties, links },
    isResident: (k) => rowIds.has(k),
    write,
    // A resident added in the app: their record, kept as it was when added (as added-residents.json was).
    addResident: (r) => { tx(() => put.rec.run(r.id, JSON.stringify(r))); rowIds.add(r.id); },
    page,
    syncIndex: (residents, store) => { tx(() => { pending = new Map(); syncIndex(residents, store); }); commit(); },
    db,
    close: () => db.close(),
  };
}
