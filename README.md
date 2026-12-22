# Yüzde Kaç Biz?

Couples quiz with six modes, live two-phone rooms, Turkish and Spanish, and an in-browser WhatsApp chat report. No database, no dependencies.

- `public/content.js`: modes and questions as `[Turkish, Spanish]` pairs
- `public/core.js`: game state, links, scoring, chat parsing (`npm test`)
- `public/app.js`, `public/card.js`, `public/music.js`: interface, share card, generated music
- `public/live.js`, `server/rooms.js`: live rooms. Phones agree on a key (ECDH) and encrypt answers (AES-GCM). The server relays them from memory and deletes the room after 3 idle hours. A malicious server could still swap keys, so do not promise more than "we do not store or read answers".
- Link play keeps answers in the URL fragment, which browsers do not send to the server. Night mode cannot be played by link.
- `/whatsapp` has its own CSP with no connections and no remote images. Keep counters off that page.
- `node dev.js` serves everything on http://localhost:4031.
- `./deploy.sh` tests and deploys; `./stats.sh` prints anonymous daily event counts.
- `pr/`: launch kit. Texts are in `pr/metinler.md`; `node pr/source/build.mjs stills|screens|<video id>` renders the media.
