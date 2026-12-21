#!/usr/bin/env bash
# Installs or updates PineappleHome on Debian 12+/Ubuntu 22.04+ (LXC container, VM, Raspberry Pi).
# Run as root from a checkout:   bash proxmox/install.sh
# Settings (config.json) in /var/lib/pineapplehome are kept on update.
set -euo pipefail

SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP=/opt/pineapplehome
DATA=/var/lib/pineapplehome
PORT="${PORT:-8080}"
SVC=pineapplehome

[ "$(id -u)" = 0 ] || { echo "Bitte als root ausführen / run as root"; exit 1; }
[ -f "$SRC/app/server.py" ] || { echo "app/server.py nicht gefunden in $SRC"; exit 1; }
command -v apt-get >/dev/null || { echo "Nur Debian/Ubuntu (apt) wird unterstützt"; exit 1; }

echo "==> Pakete (python3, aiohttp)"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq --no-install-recommends python3 python3-aiohttp ca-certificates >/dev/null

python3 - <<'EOF'
import sys, aiohttp
v = tuple(int(x) for x in aiohttp.__version__.split(".")[:2])
if sys.version_info < (3, 9) or v < (3, 8):
    sys.exit(f"Python {sys.version.split()[0]} / aiohttp {aiohttp.__version__} ist zu alt (nötig: 3.9 / 3.8)")
print(f"    Python {sys.version.split()[0]}, aiohttp {aiohttp.__version__}")
EOF

echo "==> Benutzer und Ordner"
id "$SVC" >/dev/null 2>&1 || useradd --system --home-dir "$DATA" --shell /usr/sbin/nologin "$SVC"
install -d -m 700 -o "$SVC" -g "$SVC" "$DATA"
rm -rf "$APP.new"
cp -a "$SRC/app" "$APP.new"
find "$APP.new" -name __pycache__ -prune -exec rm -rf {} +
chown -R root:root "$APP.new"; chmod -R a+rX,go-w "$APP.new"
rm -rf "$APP.old"; [ -d "$APP" ] && mv "$APP" "$APP.old"
mv "$APP.new" "$APP"
rm -rf "$APP.old"

echo "==> systemd-Dienst"
cat > /etc/systemd/system/$SVC.service <<EOF
[Unit]
Description=PineappleHome wall panel for Home Assistant
After=network-online.target
Wants=network-online.target

[Service]
User=$SVC
Group=$SVC
Environment=PINEAPPLEHOME_DATA=$DATA PORT=$PORT PYTHONUNBUFFERED=1
ExecStart=/usr/bin/python3 $APP/server.py
Restart=always
RestartSec=5
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
ReadWritePaths=$DATA

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable -q $SVC
systemctl restart $SVC

for i in $(seq 1 20); do
  if python3 -c "import urllib.request,sys; urllib.request.urlopen('http://127.0.0.1:$PORT/health', timeout=2)" 2>/dev/null; then
    IP=$(hostname -I 2>/dev/null | awk '{print $1}')
    echo
    echo "PineappleHome läuft. Einrichtung im Browser:  http://${IP:-<ip>}:$PORT/admin"
    exit 0
  fi
  sleep 1
done
echo "Der Dienst antwortet nicht. Log:  journalctl -u $SVC -n 50"
journalctl -u $SVC -n 20 --no-pager || true
exit 1
