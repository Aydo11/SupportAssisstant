// The server backup (deploy/backup.sh) and restore (deploy/restore.sh), for real: a live WAL database and an uploaded file are
// backed up while the database is open, changed afterwards, then restored. Needs bash, tar and openssl (Git Bash on Windows).
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { openDb } from "./storedb.js";

const GIT_BASH = "C:\\Program Files\\Git\\bin\\bash.exe";
const BASH = process.platform === "win32" ? GIT_BASH : "bash";
const fwd = (p) => p.replaceAll("\\", "/");
const sh = (script, args, env) => spawnSync(BASH, [fwd(join(import.meta.dirname, "deploy", script)), ...args], { env: { ...process.env, ...env }, encoding: "utf8" });
const tools = spawnSync(BASH, ["-c", "command -v tar && command -v openssl"]).status === 0;
const newKey = (file) => spawnSync(BASH, ["-c", `openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:4096 -out "${fwd(file)}"`]).status;

test("backup then restore brings back the database and uploads as they were at backup time", { skip: !tools && "needs bash, tar and openssl" }, () => {
  const dir = mkdtempSync(join(tmpdir(), "backup-")), data = join(dir, "data"), backups = join(dir, "backups");
  try {
    mkdirSync(join(data, "uploads", "r1"), { recursive: true });
    writeFileSync(join(data, "uploads", "r1", "form.txt"), "fictional form");
    const disk = openDb(data);
    disk.db.prepare("INSERT INTO kv (key, json) VALUES (?, ?)").run("marker", '"before"');
    assert.ok(existsSync(join(data, "pathway.db-wal")), "the change is still in the WAL file, so the backup must read it the safe way");

    const priv = join(dir, "key.pem"), pub = join(dir, "public.pem");
    assert.equal(newKey(priv), 0);
    assert.equal(spawnSync(BASH, ["-c", `openssl pkey -in "${fwd(priv)}" -pubout -out "${fwd(pub)}"`]).status, 0);

    const made = sh("backup.sh", [], { ENV_FILE: "none", DATA_DIR: fwd(data), BACKUP_DIR: fwd(backups), PUBLIC_KEY: fwd(pub), BACKUP_OFFSITE: "none" });
    assert.equal(made.status, 0, made.stderr);
    const [file] = readdirSync(backups);
    assert.match(file, /^pathway-\d{4}-\d\d-\d\d-\d{4}\.backup$/);
    const sealed = readFileSync(join(backups, file));
    assert.ok(!sealed.includes("fictional form") && !sealed.includes("SQLite format"), "the backup is encrypted");

    // A change after the backup, which the restore must undo.
    disk.db.prepare("UPDATE kv SET json = ? WHERE key = ?").run('"after"', "marker");
    disk.close();

    const back = sh("restore.sh", [fwd(join(backups, file)), fwd(priv)], { DATA_DIR: fwd(data), SERVICE: "" });
    assert.equal(back.status, 0, back.stderr);
    const db = new DatabaseSync(join(data, "pathway.db"));
    assert.equal(db.prepare("SELECT json FROM kv WHERE key = 'marker'").get().json, '"before"');
    db.close();
    assert.equal(readFileSync(join(data, "uploads", "r1", "form.txt"), "utf8"), "fictional form");
    const kept = readdirSync(dir).find((f) => f.startsWith("data.before-restore-"));
    assert.ok(kept, "the records from before the restore are kept, not deleted");

    // The wrong key opens nothing and changes nothing.
    const other = join(dir, "other.pem");
    newKey(other);
    const wrong = sh("restore.sh", [fwd(join(backups, file)), fwd(other)], { DATA_DIR: fwd(data), SERVICE: "" });
    assert.notEqual(wrong.status, 0);
    assert.equal(readdirSync(dir).filter((f) => f.startsWith("data.before-restore-")).length, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true, maxRetries: 20 });
  }
});
