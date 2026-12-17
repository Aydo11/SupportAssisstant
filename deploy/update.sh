#!/usr/bin/env bash
# Updates Pathway in one go:  sudo pathway-update
# The new version is fetched and tested in a side folder while the old one keeps running. Only if every test passes is it
# swapped in; if it then does not start, the old version is put back. The records (/var/lib/pathway) are never touched.
set -euo pipefail
APP=${APP:-/opt/pathway/app}
NEW="$APP.new" OLD="$APP.previous"
[ "$(id -u)" = 0 ] || { echo "Run this as root: sudo pathway-update"; exit 1; }
as() { runuser -u pathway -- env HOME=/opt/pathway "$@"; }
healthy() { for _ in $(seq 30); do curl -fsS http://127.0.0.1:3000/healthz >/dev/null 2>&1 && return 0; sleep 2; done; return 1; }

rm -rf "$NEW"
cp -a "$APP" "$NEW"
cd "$NEW"
as git pull --ff-only
as npm ci
echo "Running the tests (this takes a few minutes)..."
if ! as node --test; then
  cd / && rm -rf "$NEW"
  echo "Tests failed, so nothing was changed: the old version is still running."
  exit 1
fi

cd /
rm -rf "$OLD"
mv "$APP" "$OLD" && mv "$NEW" "$APP"
systemctl restart pathway
if healthy; then
  echo "Updated to: $(as git -C "$APP" log -1 --format='%h %s')"
else
  echo "The new version did not start, so the old one is being put back."
  rm -rf "$APP.failed" && mv "$APP" "$APP.failed" && mv "$OLD" "$APP"
  systemctl restart pathway
  exit 1
fi
