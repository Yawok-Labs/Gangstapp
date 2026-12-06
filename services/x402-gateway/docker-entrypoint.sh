#!/bin/sh
# Volumes (Fly.io, Docker) are mounted owned by root. When started as root,
# give the data directory to the unprivileged `node` user, then drop to it:
# the gateway itself never runs as root.
set -eu
DATA_DIR="${GATEWAY_DATA_DIR:-/data}"
if [ "$(id -u)" = "0" ]; then
  mkdir -p "$DATA_DIR"
  chown -R node:node "$DATA_DIR"
  exec setpriv --reuid=node --regid=node --init-groups -- "$@"
fi
exec "$@"
