#!/usr/bin/env bash
# PillPal WhatsApp server on an Ubuntu 24.04 VM (e.g. Oracle Cloud Always Free). Safe to run on the same
# VM as LeadsMng: it uses its own folder, port 3002, service "pillpal-wa" and the hostname wa-<ip>.sslip.io.
#
#   curl -fsSL https://raw.githubusercontent.com/leonoah/PillPal/main/whatsapp-server/deploy/setup.sh -o pillpal-wa.sh
#   bash pillpal-wa.sh
#
# At the end it prints the two values for Vercel: WA_SERVER_URL and WA_SERVER_TOKEN.
set -euo pipefail

REPO="https://github.com/leonoah/PillPal.git"
APP_DIR="$HOME/pillpal"
DATA_DIR="$HOME/pillpal-data"   # not hidden: snap apps can't write to hidden folders in $HOME
SERVICE=pillpal-wa
PORT=3002

if ! command -v apt-get >/dev/null || [ -n "${OCI_TENANCY:-}" ]; then
  echo "This script runs on the Ubuntu VM, not here. From Oracle Cloud Shell run instead:"
  echo "  curl -fsSL https://raw.githubusercontent.com/leonoah/PillPal/main/whatsapp-server/deploy/cloud-shell.sh | bash"
  exit 1
fi

say() { printf '\n\033[1;32m==> %s\033[0m\n' "$*"; }

say "Installing system packages"
if [ -d /etc/needrestart/conf.d ]; then
  echo '$nrconf{restart} = "a";' | sudo tee /etc/needrestart/conf.d/99-pillpal.conf >/dev/null
fi
sudo apt-get update -y
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y curl git ca-certificates iptables-persistent fonts-noto-core caddy
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 20 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo DEBIAN_FRONTEND=noninteractive apt-get install -y nodejs
fi

say "Getting the code"
if [ -d "$APP_DIR/.git" ]; then git -C "$APP_DIR" pull --ff-only; else git clone --depth 1 "$REPO" "$APP_DIR"; fi
cd "$APP_DIR/whatsapp-server"
PUPPETEER_SKIP_DOWNLOAD=1 npm install --omit=dev --no-audit --no-fund

say "Installing Chromium (a regular build; the snap one can't start from a service)"
sudo npx -y playwright@latest install-deps chromium
npx -y playwright@latest install chromium
CHROME=$(find "$HOME/.cache/ms-playwright" -type f \( -path '*chrome-linux*/chrome' -o -path '*chrome-linux-arm64*/chrome' \) | sort | tail -1)
[ -n "$CHROME" ] || { echo "Chromium was not found"; exit 1; }

say "Configuring"
PUBLIC_IP="$(curl -fsS https://api.ipify.org)"
DOMAIN="wa-${PUBLIC_IP//./-}.sslip.io"
mkdir -p "$DATA_DIR/wwebjs_auth"
TOKEN=""
[ -f .env ] && TOKEN="$(grep -E '^ACCESS_TOKEN=' .env | cut -d= -f2- || true)"
TOKEN="${TOKEN:-$(openssl rand -hex 24)}"
cat > .env <<ENV
PORT=$PORT
HOST=127.0.0.1
ACCESS_TOKEN=$TOKEN
WWEBJS_AUTH_DIR=$DATA_DIR/wwebjs_auth
CHROME_PATH=$CHROME
ENV
chmod 600 .env

sudo tee /etc/systemd/system/$SERVICE.service >/dev/null <<UNIT
[Unit]
Description=PillPal WhatsApp sender
After=network-online.target
Wants=network-online.target

[Service]
User=$USER
WorkingDirectory=$APP_DIR/whatsapp-server
Environment=HOME=$HOME
EnvironmentFile=$APP_DIR/whatsapp-server/.env
ExecStart=$(command -v node) index.js
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
UNIT
sudo systemctl daemon-reload
sudo systemctl enable --now $SERVICE
sudo systemctl restart $SERVICE

say "HTTPS for $DOMAIN"
# Add our site to Caddy without touching other sites (LeadsMng's, if it's on this VM).
if ! sudo grep -q "^$DOMAIN" /etc/caddy/Caddyfile 2>/dev/null; then
  printf '\n%s {\n\treverse_proxy 127.0.0.1:%s\n}\n' "$DOMAIN" "$PORT" | sudo tee -a /etc/caddy/Caddyfile >/dev/null
fi
sudo systemctl reload caddy || sudo systemctl restart caddy
for port in 80 443; do
  sudo iptables -C INPUT -p tcp --dport $port -m state --state NEW -j ACCEPT 2>/dev/null ||
    sudo iptables -I INPUT 5 -p tcp --dport $port -m state --state NEW -j ACCEPT
done
sudo netfilter-persistent save

sleep 5
say "Done"
cat <<DONE

  Add these in Vercel (PillPal > Settings > Environment Variables), then Redeploy:
    WA_SERVER_URL    https://$DOMAIN
    WA_SERVER_TOKEN  $TOKEN

  Then open PillPal > Settings > WhatsApp and scan the QR
  (WhatsApp on the phone > Settings > Linked devices > Link a device).

  Check:   curl https://$DOMAIN/health
  Logs:    sudo journalctl -u $SERVICE -f
  Update:  cd $APP_DIR && git pull && sudo systemctl restart $SERVICE
DONE
