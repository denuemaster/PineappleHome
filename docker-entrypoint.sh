#!/bin/sh
# Make the data folder writable for the app user, then drop root.
set -e
if [ "$(id -u)" = 0 ]; then
  mkdir -p "$PINEAPPLEHOME_DATA"
  chown -R "$PUID:$PGID" "$PINEAPPLEHOME_DATA"
  chmod 700 "$PINEAPPLEHOME_DATA"
  exec su-exec "$PUID:$PGID" "$@"
fi
exec "$@"
