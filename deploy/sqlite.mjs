// SQLite helpers for backup.sh and restore.sh, with Node's built-in SQLite (no extra package).
//   node sqlite.mjs snapshot <live db> <copy>   a consistent copy of a database in use (VACUUM INTO reads it in one transaction, WAL included),
//                                               never a plain file copy, which can catch the live file half-written
//   node sqlite.mjs check <db>                  fails unless SQLite's own integrity check says ok
import { DatabaseSync } from "node:sqlite";

const [cmd, file, out] = process.argv.slice(2);
if (cmd === "snapshot") {
  const live = new DatabaseSync(file);
  live.exec("PRAGMA busy_timeout = 10000");
  live.prepare("VACUUM INTO ?").run(out);
  live.close();
}
const db = new DatabaseSync(cmd === "snapshot" ? out : file);
const result = db.prepare("PRAGMA integrity_check").get().integrity_check;
db.close();
if (result !== "ok") { console.error(`Database check failed: ${result}`); process.exit(1); }
