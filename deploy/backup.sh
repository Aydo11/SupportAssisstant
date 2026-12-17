#!/usr/bin/env bash
# Pathway's nightly backup (run by pathway-backup.timer, or by hand: sudo pathway-backup).
#  1. a safe copy of the live database (SQLite's VACUUM INTO, deploy/sqlite.mjs), checked
#  2. packed with every uploaded file into one .tar.gz
#  3. encrypted with the backup PUBLIC key: only the private key, kept off the server, can open it
#  4. kept here for 14 days, and copied off-site with rclone (BACKUP_OFFSITE in pathway.env)
# File layout: the first 512 bytes are a random password locked with the RSA-4096 public key (OAEP), the rest is the
# .tar.gz encrypted with that password (openssl AES-256). restore.sh undoes it.
set -euo pipefail
ENV_FILE=${ENV_FILE:-/etc/pathway/pathway.env}
if [ -f "$ENV_FILE" ]; then . "$ENV_FILE"; fi
DATA_DIR=${DATA_DIR:-/var/lib/pathway}
BACKUP_DIR=${BACKUP_DIR:-/var/backups/pathway}
PUBLIC_KEY=${PUBLIC_KEY:-/etc/pathway/backup-public.pem}
KEEP_DAYS=${KEEP_DAYS:-14}
HERE=$(cd "$(dirname "$(readlink -f "$0")")" && pwd)

umask 077
mkdir -p "$BACKUP_DIR"
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT

# Run as the database's owner, so SQLite never leaves root-owned files beside it that Pathway could not open.
as=()
if [ "$(id -u)" = 0 ]; then owner=$(stat -c %U "$DATA_DIR/pathway.db"); chown "$owner" "$stage"; as=(runuser -u "$owner" --); fi
"${as[@]}" node --no-warnings "$HERE/sqlite.mjs" snapshot "$DATA_DIR/pathway.db" "$stage/pathway.db"

out="$BACKUP_DIR/pathway-$(date -u +%Y-%m-%d-%H%M).backup"
pass=$(openssl rand -hex 32)
{
  printf %s "$pass" | openssl pkeyutl -encrypt -pubin -inkey "$PUBLIC_KEY" -pkeyopt rsa_padding_mode:oaep -pkeyopt rsa_oaep_md:sha256
  # Everything in the data folder except the live database files, then the safe copy.
  tar -czf - -C "$DATA_DIR" --exclude=./pathway.db --exclude='./pathway.db-*' --exclude='*.tmp' . -C "$stage" pathway.db \
    | PASS=$pass openssl enc -aes-256-cbc -pbkdf2 -pass env:PASS
} > "$out.part"
mv "$out.part" "$out"
echo "Backup made: $out ($(du -h "$out" | cut -f1))"

find "$BACKUP_DIR" -name 'pathway-*.backup' -mtime +$((KEEP_DAYS - 1)) -delete
find "$BACKUP_DIR" -name '*.part' -mmin +60 -delete

case "${BACKUP_OFFSITE:-}" in
  none) echo "No off-site copy (BACKUP_OFFSITE=none)." ;;
  "") echo "WARNING: no off-site copy made. Set BACKUP_OFFSITE in /etc/pathway/pathway.env (docs/hosting.md, step 7)." >&2; exit 1 ;;
  *) rclone copy "$out" "$BACKUP_OFFSITE" && echo "Copied off-site to $BACKUP_OFFSITE" ;;
esac
