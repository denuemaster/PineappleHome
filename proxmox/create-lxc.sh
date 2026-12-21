#!/usr/bin/env bash
# Creates a small Debian LXC container on a Proxmox VE host and installs PineappleHome in it.
# Run on the Proxmox host (shell as root), from a checkout of this repository:
#
#   bash proxmox/create-lxc.sh               new container
#   bash proxmox/create-lxc.sh update 120    update container 120 (settings are kept)
#
# Optional settings (environment):  CTID  CT_HOSTNAME  CORES  MEMORY  DISK  STORAGE  TEMPLATE_STORAGE
#   BRIDGE  IP (dhcp or 192.168.1.50/24)  GW  VLAN  PORT
# Without a checkout, set PINEAPPLEHOME_REPO=<owner>/PineappleHome to download the source from GitHub.
set -euo pipefail

CT_HOSTNAME="${CT_HOSTNAME:-pineapplehome}"
CORES="${CORES:-1}"
MEMORY="${MEMORY:-256}"
DISK="${DISK:-2}"
BRIDGE="${BRIDGE:-vmbr0}"
IP="${IP:-dhcp}"
PORT="${PORT:-8080}"

say() { printf '\033[1;33m==>\033[0m %s\n' "$*"; }
die() { printf '\033[1;31mFehler:\033[0m %s\n' "$*" >&2; exit 1; }

command -v pct >/dev/null && command -v pveam >/dev/null || die "Dieses Skript läuft nur auf einem Proxmox-VE-Host."
[ "$(id -u)" = 0 ] || die "Bitte als root ausführen."

# ---------------------------------------------------------------- source as tarball
WORK=$(mktemp -d)
CREATED=""; DONE=""
cleanup() {
  rm -rf "$WORK"
  if [ -n "$CREATED" ] && [ -z "$DONE" ]; then
    printf '\033[1;31m==>\033[0m Abbruch: entferne den halb angelegten Container %s\n' "$CREATED" >&2
    pct stop "$CREATED" >/dev/null 2>&1 || true
    pct destroy "$CREATED" --purge >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT
HERE="$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")" 2>/dev/null && pwd || true)"
if [ -n "$HERE" ] && [ -f "$HERE/../app/server.py" ]; then
  tar -C "$HERE/.." --exclude=data --exclude=.git --exclude=__pycache__ -czf "$WORK/src.tgz" app proxmox
elif [ -n "${PINEAPPLEHOME_REPO:-}" ]; then
  say "Lade PineappleHome von github.com/$PINEAPPLEHOME_REPO"
  curl -fsSL "https://codeload.github.com/$PINEAPPLEHOME_REPO/tar.gz/refs/heads/${PINEAPPLEHOME_BRANCH:-main}" -o "$WORK/gh.tgz"
  mkdir "$WORK/gh"; tar -xzf "$WORK/gh.tgz" -C "$WORK/gh" --strip-components=1
  tar -C "$WORK/gh" -czf "$WORK/src.tgz" app proxmox
else
  die "Kein Quellcode gefunden. Skript aus dem Repository-Ordner starten oder PINEAPPLEHOME_REPO setzen."
fi

install_into() {   # $1 = CTID
  say "Installiere PineappleHome in Container $1"
  pct push "$1" "$WORK/src.tgz" /root/pineapplehome-src.tgz
  pct exec "$1" -- bash -c "rm -rf /root/pineapplehome-src && mkdir -p /root/pineapplehome-src \
    && tar -xzf /root/pineapplehome-src.tgz -C /root/pineapplehome-src \
    && PORT=$PORT bash /root/pineapplehome-src/proxmox/install.sh; rc=\$?; rm -rf /root/pineapplehome-src /root/pineapplehome-src.tgz; exit \$rc"
}

# ---------------------------------------------------------------- update
if [ "${1:-}" = update ]; then
  [ -n "${2:-}" ] || die "Aufruf: $0 update <ctid>"
  pct status "$2" | grep -q running || die "Container $2 läuft nicht."
  install_into "$2"
  exit 0
fi

# ---------------------------------------------------------------- new container
CTID="${CTID:-$(pvesh get /cluster/nextid)}"
pct status "$CTID" >/dev/null 2>&1 && die "Container-ID $CTID ist schon vergeben."
STORAGE="${STORAGE:-$(pvesm status -content rootdir 2>/dev/null | awk 'NR>1 && $3=="active" {print $1; exit}')}"
TEMPLATE_STORAGE="${TEMPLATE_STORAGE:-$(pvesm status -content vztmpl 2>/dev/null | awk 'NR>1 && $3=="active" {print $1; exit}')}"
[ -n "$STORAGE" ] || die "Kein Speicher für Container gefunden (STORAGE setzen)."
[ -n "$TEMPLATE_STORAGE" ] || die "Kein Speicher für Vorlagen gefunden (TEMPLATE_STORAGE setzen)."

ARCH=$(dpkg --print-architecture 2>/dev/null || echo amd64)
say "Suche Debian-Vorlage für $ARCH"
pveam update >/dev/null || true
TEMPLATE=""
for v in 13 12; do
  TEMPLATE=$(pveam available --section system | awk -v v="debian-$v-standard_" -v a="_$ARCH." '$2 ~ "^"v && index($2, a) {print $2}' | sort -V | tail -1)
  [ -n "$TEMPLATE" ] && break
done
[ -n "$TEMPLATE" ] || die "Keine Debian-12/13-Vorlage für $ARCH verfügbar."
if ! pveam list "$TEMPLATE_STORAGE" | grep -q "$TEMPLATE"; then
  say "Lade $TEMPLATE"
  pveam download "$TEMPLATE_STORAGE" "$TEMPLATE" >/dev/null
fi

NET="name=eth0,bridge=$BRIDGE,ip=$IP"
[ "$IP" != dhcp ] && [ -n "${GW:-}" ] && NET="$NET,gw=$GW"
[ -n "${VLAN:-}" ] && NET="$NET,tag=$VLAN"

say "Lege Container $CTID an ($CT_HOSTNAME, $CORES Kern, $MEMORY MB, $DISK GB auf $STORAGE)"
pct create "$CTID" "$TEMPLATE_STORAGE:vztmpl/$TEMPLATE" \
  --hostname "$CT_HOSTNAME" --cores "$CORES" --memory "$MEMORY" --swap 256 \
  --rootfs "$STORAGE:$DISK" --net0 "$NET" \
  --unprivileged 1 --features nesting=1 --onboot 1 --timezone host \
  --arch "$ARCH" --description "PineappleHome wall panel for Home Assistant. Admin: http://<ip>:$PORT/admin" >/dev/null
CREATED="$CTID"
pct start "$CTID" || die "Container $CTID startet nicht. Details: pct start $CTID --debug"

say "Warte auf Netzwerk"
for i in $(seq 1 60); do
  pct exec "$CTID" -- getent hosts deb.debian.org >/dev/null 2>&1 && break
  [ "$i" = 60 ] && die "Container $CTID hat kein Netzwerk/DNS. Prüfe Bridge $BRIDGE und IP."
  sleep 1
done

install_into "$CTID"
IPADDR=$(pct exec "$CTID" -- hostname -I | awk '{print $1}')
echo
echo "Fertig. Container $CTID ($CT_HOSTNAME), Admin-Bereich:  http://$IPADDR:$PORT/admin"
DONE=1
echo "Update später:  bash proxmox/create-lxc.sh update $CTID"
