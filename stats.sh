#!/bin/sh
# Daily anonymous event counts. Counts are events, not unique people.
ssh -o BatchMode=yes oracle 'docker exec yuzdekacbiz cat /counts/events.log' | node -e '
const days = {};
for (const l of require("fs").readFileSync(0, "utf8").split("\n")) {
  if (!l) continue;
  const e = JSON.parse(l), d = new Date(e.ts * 1000).toLocaleDateString("sv", { timeZone: "Europe/Istanbul" });
  const k = e.request.uri.split("/").pop();
  (days[d] ??= { visit: 0, live: 0, start: 0, send: 0, partner: 0, finish: 0, share: 0, whatsapp: 0 })[k]++;
}
console.table(days);'
