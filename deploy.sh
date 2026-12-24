#!/bin/sh
# Test, upload, rebuild, check, and go back to the previous version if the check fails.
# The address comes from site.env. When it changes, the old address keeps redirecting to the new one.
set -e
cd "$(dirname "$0")"
. ./site.env
echo "$DOMAIN" | grep -Eq '^[a-z0-9-]+(\.[a-z0-9-]+)+$' || { echo "DOMAIN in site.env is not valid"; exit 1; }
node --test test/ >/dev/null || { echo "tests failed"; exit 1; }
OUT=$(mktemp -d); trap 'rm -rf "$OUT"' EXIT
cp -R Caddyfile Dockerfile docker-compose.yml .dockerignore public server "$OUT"
DOMAIN="$DOMAIN" CONTACT="$CONTACT" node -e '
const fs = require("fs"), dir = process.argv[1] + "/public/", { DOMAIN, CONTACT } = process.env;
const safe = CONTACT.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
for (const f of fs.readdirSync(dir)) if (/\.(html|txt|xml)$/.test(f)) {
  let s = fs.readFileSync(dir + f, "utf8").replaceAll("__DOMAIN__", DOMAIN);
  s = CONTACT ? s.replaceAll("__CONTACT__", safe) : s.replace(/<!--CONTACT-->.*?<!--\/CONTACT-->/s, "");
  fs.writeFileSync(dir + f, s.replace(/<!--\/?CONTACT-->/g, ""));
}' "$OUT"
COPYFILE_DISABLE=1 tar --no-xattrs -czf - -C "$OUT" . | ssh -o BatchMode=yes oracle "DOMAIN='$DOMAIN' sh -c '
set -e
cd ~/apps/yuzdekacbiz
rm -rf public server && tar -xzf -
for i in web rooms; do docker tag yuzdekacbiz-\$i yuzdekacbiz-\$i:previous 2>/dev/null || true; done
docker compose build -q --pull --no-cache
docker run --rm --network none yuzdekacbiz-web caddy validate --config /etc/caddy/Caddyfile 2>&1 | tail -1
docker run --rm --user 0 --entrypoint chown -v yuzdekacbiz_counts:/c yuzdekacbiz-web -R 1000:1000 /c
docker compose up -d --remove-orphans 2>&1 | tail -1
ok=; for n in 1 2 3 4 5 6 7 8 9 10; do sleep 1; docker exec yuzdekacbiz wget -q -O /dev/null http://127.0.0.1:8080/api/health 2>/dev/null && ok=1 && break; done
if [ -z \"\$ok\" ]; then
  echo \"health check failed, going back\"; docker compose logs --tail 15
  for i in web rooms; do docker tag yuzdekacbiz-\$i:previous yuzdekacbiz-\$i; done
  docker compose up -d; exit 1
fi
S=~/apps/proxy/sites/yuzdekacbiz.caddy
OLD=\$(grep -oE \"^[a-z0-9.-]+\" \$S | head -1 || true)
if [ \"\$OLD\" != \"\$DOMAIN\" ]; then
  cp \$S /tmp/yuzdekacbiz.caddy.old
  printf \"%s {\n\treverse_proxy yuzdekacbiz:8080\n}\nwww.%s, %s {\n\tredir https://%s{uri} permanent\n}\n\" \"\$DOMAIN\" \"\$DOMAIN\" \"\$OLD\" \"\$DOMAIN\" > \$S
  if docker exec games-caddy caddy validate --config /etc/caddy/Caddyfile >/dev/null 2>&1; then docker exec games-caddy caddy reload --config /etc/caddy/Caddyfile; else cp /tmp/yuzdekacbiz.caddy.old \$S; echo \"proxy config refused, address not changed\"; exit 1; fi
fi
echo deployed
'"
