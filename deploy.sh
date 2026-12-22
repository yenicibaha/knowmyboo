#!/bin/sh
# Test, upload and rebuild. The shared proxy only needs yuzdekacbiz.caddy once, in ~/apps/proxy/sites/.
set -e
cd "$(dirname "$0")"
node --test test/ >/dev/null || { echo "tests failed"; exit 1; }
COPYFILE_DISABLE=1 tar --no-xattrs -czf - Caddyfile Dockerfile docker-compose.yml .dockerignore yuzdekacbiz.caddy public server | ssh -o BatchMode=yes oracle 'tar -xzf - -C ~/apps/yuzdekacbiz && cd ~/apps/yuzdekacbiz && docker compose build -q && docker run --rm yuzdekacbiz-web caddy validate --config /etc/caddy/Caddyfile 2>&1 | tail -1 && docker compose up -d 2>&1 | tail -1'
