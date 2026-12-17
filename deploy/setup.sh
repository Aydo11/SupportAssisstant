#!/usr/bin/env bash
# Sets up Pathway on a new Ubuntu 24.04 server: Node 22, Caddy (automatic HTTPS), a firewall, the app, its service and the nightly backup.
#   sudo bash setup.sh pathway.your-domain.org
# Safe to run again: it skips what is already done and never touches the records or your settings.
set -euo pipefail
DOMAIN=${1:?Give your web address, for example: sudo bash setup.sh pathway.example.org}
REPO=${REPO:-git@github.com:Aydo11/SupportAssisstant.git}
BRANCH=${BRANCH:-main}
APP=/opt/pathway/app
[ "$(id -u)" = 0 ] || { echo "Run this as root: sudo bash setup.sh $DOMAIN"; exit 1; }
[[ $DOMAIN =~ ^[A-Za-z0-9.-]+$ ]] || { echo "That does not look like a web address: $DOMAIN"; exit 1; }
as() { runuser -u pathway -- env HOME=/opt/pathway "$@"; }

echo "== 1. Software"
apt-get update
apt-get install -y ca-certificates curl gnupg git openssl rclone ufw unattended-upgrades debian-keyring debian-archive-keyring apt-transport-https
if ! node -v 2>/dev/null | grep -q '^v22\.'; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi
if ! command -v caddy >/dev/null; then
  curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/gpg.key | gpg --batch --yes --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update && apt-get install -y caddy
fi

echo "== 2. Firewall: only SSH and the web"
ufw allow OpenSSH && ufw allow 80/tcp && ufw allow 443/tcp && ufw --force enable

echo "== 3. The pathway user and folders"
id pathway >/dev/null 2>&1 || useradd --system --home-dir /opt/pathway --create-home --shell /usr/sbin/nologin pathway
install -d -o pathway -g pathway -m 700 /var/lib/pathway
install -d -m 700 /etc/pathway /var/backups/pathway

echo "== 4. The app"
if [ ! -d "$APP/.git" ]; then
  if [[ $REPO == git@* ]]; then
    install -d -o pathway -g pathway -m 700 /opt/pathway/.ssh
    [ -f /opt/pathway/.ssh/id_ed25519 ] || as ssh-keygen -q -t ed25519 -N "" -C pathway-server -f /opt/pathway/.ssh/id_ed25519
    ssh-keyscan -t ed25519 github.com 2>/dev/null | as tee -a /opt/pathway/.ssh/known_hosts >/dev/null
    echo
    echo "Add this key on GitHub: the repository > Settings > Deploy keys > Add deploy key. Leave 'Allow write access' OFF."
    echo
    cat /opt/pathway/.ssh/id_ed25519.pub
    echo
    read -rp "Press Enter once it is added... "
  fi
  as git clone --branch "$BRANCH" "$REPO" "$APP"
fi
(cd "$APP" && as npm ci)

echo "== 5. Settings file (the AI key goes here)"
[ -f /etc/pathway/pathway.env ] || install -m 600 "$APP/deploy/pathway.env.example" /etc/pathway/pathway.env
# The key that locks two-step sign-in secrets (twostep.js). Made once; never changed, or everyone's two-step must be reset.
grep -q '^PATHWAY_KEY=.' /etc/pathway/pathway.env || echo "PATHWAY_KEY=$(openssl rand -hex 32)" >> /etc/pathway/pathway.env

echo "== 6. Backup key"
if [ ! -f /etc/pathway/backup-public.pem ]; then
  key=$(mktemp)
  openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:4096 -out "$key" 2>/dev/null
  openssl pkey -in "$key" -pubout -out /etc/pathway/backup-public.pem
  echo
  echo "!!!! YOUR BACKUP KEY. Copy everything from -----BEGIN to the end of -----END PRIVATE KEY----- into your password manager now."
  echo "!!!! Without it no backup can ever be opened. It is NOT kept on this server."
  echo
  cat "$key"
  shred -u "$key"
  echo
  read -rp "Press Enter once it is saved somewhere safe... "
fi

echo "== 7. Services"
cp "$APP/deploy/pathway.service" "$APP/deploy/pathway-backup.service" "$APP/deploy/pathway-backup.timer" /etc/systemd/system/
chmod +x "$APP"/deploy/*.sh
ln -sf "$APP/deploy/update.sh" /usr/local/bin/pathway-update
ln -sf "$APP/deploy/backup.sh" /usr/local/bin/pathway-backup
ln -sf "$APP/deploy/restore.sh" /usr/local/bin/pathway-restore
systemctl daemon-reload
systemctl enable --now pathway pathway-backup.timer
systemctl restart pathway

echo "== 8. HTTPS for $DOMAIN"
sed "s/pathway\.example\.org/$DOMAIN/" "$APP/deploy/Caddyfile" > /etc/caddy/Caddyfile
systemctl restart caddy

echo
echo "Done. Next: add your AI key (docs/hosting.md, step 5), then open https://$DOMAIN"
