# Yüzde Kaç Biz?

Static couples quiz plus an in-browser WhatsApp chat report. No backend, database or dependencies.

- `public/core.js`: links, scoring, chat parsing and statistics (`npm test`)
- `public/app.js`, `public/card.js`: interface and share card
- Quiz answers travel in the URL fragment, which browsers do not send to the server.
- `/whatsapp` has its own CSP with no connections and no remote images. Keep counters off that page.
- `./deploy.sh` tests and deploys; `./stats.sh` prints anonymous daily event counts.
