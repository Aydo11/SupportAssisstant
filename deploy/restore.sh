#!/usr/bin/env bash
# Puts Pathway's records back from a backup made by backup.sh.
#   sudo pathway-restore <backup file> <private key file>
# It unpacks and checks the backup first; only then it stops Pathway, moves the current records aside
# (kept as /var/lib/pathway.before-restore-<time>, never deleted) and starts Pathway on the restored ones.
set -euo pipefail
FILE=${1:?Usage: pathway-restore <backup file> <private key file>}
KEY=${2:?Usage: pathway-restore <backup file> <private key file>}
DATA_DIR=${DATA_DIR:-/var/lib/pathway}
SERVICE=${SERVICE-pathway}
HERE=$(cd "$(dirname "$(readlink -f "$0")")" && pwd)

umask 077
# Unpacked beside the data folder, so the final move is instant.
new=$(mktemp -d "$(dirname "$DATA_DIR")/restore.XXXXXX")
trap 'rm -rf "$new"' EXIT
# 512 bytes: the password locked with an RSA-4096 key (see backup.sh).
pass=$(head -c 512 "$FILE" | openssl pkeyutl -decrypt -inkey "$KEY" -pkeyopt rsa_padding_mode:oaep -pkeyopt rsa_oaep_md:sha256)
tail -c +513 "$FILE" | PASS=$pass openssl enc -d -aes-256-cbc -pbkdf2 -pass env:PASS | tar -xzf - -C "$new"
node --no-warnings "$HERE/sqlite.mjs" check "$new/pathway.db"
echo "Backup unpacked and checked."

if [ -n "$SERVICE" ]; then systemctl stop "$SERVICE"; fi
old="$DATA_DIR.before-restore-$(date -u +%Y-%m-%d-%H%M%S)"
if [ -e "$DATA_DIR" ]; then mv "$DATA_DIR" "$old"; echo "Current records kept at $old"; fi
mv "$new" "$DATA_DIR"
if [ "$(id -u)" = 0 ]; then chown -R pathway:pathway "$DATA_DIR"; chmod 700 "$DATA_DIR"; fi
if [ -n "$SERVICE" ]; then systemctl start "$SERVICE"; fi
echo "Restored from $FILE"
