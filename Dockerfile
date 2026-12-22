FROM caddy:2.11.9-alpine
# Port 8080 needs no privileges, so drop the file capability and run as a normal user.
RUN apk upgrade --no-cache && setcap -r /usr/bin/caddy && mkdir -p /counts && chown 1000:1000 /counts
COPY Caddyfile /etc/caddy/Caddyfile
COPY public /srv
USER 1000:1000
