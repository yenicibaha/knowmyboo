#!/bin/sh
# Anonymous event counts from the live site: totals first, then days. Counts are events, not unique people.
# Before SINCE the log also holds our own automated tests, so those days are left out. Usage: ./stats.sh [YYYY-MM-DD]
SINCE="${1:-2026-12-25T00:55:00+03:00}"
ssh -o BatchMode=yes oracle 'docker exec yuzdekacbiz sh -c "for f in /counts/*.gz; do [ -e \$f ] && zcat \$f; done; cat /counts/events.log"' | SINCE="$SINCE" node -e '
const since = Date.parse(process.env.SINCE) / 1000, names = { visit: "Ziyaret", start: "Baslayan oyun", finish: "Biten oyun", share: "Paylasilan kart", whatsapp: "WhatsApp sayfasi" };
if (!since) { console.error("The date is not valid, use YYYY-MM-DD"); process.exit(1); }
const total = {}, days = {};
for (const l of require("fs").readFileSync(0, "utf8").split("\n")) {
  let e; try { e = JSON.parse(l); } catch { continue; }
  const k = e.request.uri.split("/").pop();
  if (e.ts < since || e.status >= 400 || !names[k]) continue;
  const d = new Date(e.ts * 1000).toLocaleDateString("sv", { timeZone: "Europe/Istanbul" });
  for (const o of [total, (days[d] ??= {})]) o[names[k]] = (o[names[k]] ?? 0) + 1;
}
const row = (o) => Object.fromEntries(Object.values(names).map((n) => [n, o[n] ?? 0]));
console.log("\nknowmyboo.com, " + new Date(since * 1000).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" }) + " tarihinden beri\n");
console.table({ TOPLAM: row(total) }); console.table(Object.fromEntries(Object.entries(days).map(([d, o]) => [d, row(o)])));'
