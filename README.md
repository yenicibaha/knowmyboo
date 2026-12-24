# Yüzde Kaç Biz?

Couples quiz with eight modes (one self-written), a guessing round, live two-phone rooms, eleven languages, and an in-browser WhatsApp chat report. No database, no dependencies.

- `public/content.js`: modes, questions and dares as `[Turkish, Spanish, English]` texts
- `public/i18n/<code>.js`: the other eight languages, keyed by the English text and loaded only when chosen. A changed English text needs the same key in each file; `test/i18n.test.js` lists what is missing
- `public/core.js`: game state, draws, links, scoring
- `public/app.js`, `ui.js`, `card.js`, `music.js`: interface, share card, generated music
- `public/live.js`, `server/rooms.js`: live rooms, see SECURITY.md
- `public/whatsapp.js`, `chat-worker.js`, `chat.js`: chat report, see SECURITY.md
- `site.env`: address and privacy contact. Change them there and run `./deploy.sh`; an old address keeps redirecting.
- `./deploy.sh` tests, deploys, checks health and rolls back on failure. `./stats.sh` prints anonymous daily counts.
- `npm test` runs unit, hostile-input and privacy tests. `node test/e2e.mjs [address]` plays every flow in a real browser.
- `node dev.js` serves everything on http://localhost:4031 with the production policies.
- `videolar`, `gorseller` and `ekranlar` in `pr/` are not in git; keep the folder or its ZIP backed up.
- `pr/`: launch kit. Texts are in `pr/metinler.md`; `node pr/source/build.mjs` renders the media.
