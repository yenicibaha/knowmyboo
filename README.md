<p align="center"><img src="docs/cover.png" alt="Know My BOO!: two phones, one percentage and an offline WhatsApp report"></p>

<p align="center"><b>How alike do you think?</b></p>

<p align="center"><a href="https://knowmyboo.com">Play</a> · <a href="#highlights">Highlights</a> · <a href="#run-it">Run it</a> · <a href="#layout">Layout</a> · <a href="SECURITY.md">Security notes</a></p>

A quiz for two that runs in the browser: answer the same questions on two phones and get one percentage. Twelve languages, no sign-up, no database and no npm dependencies.

## Highlights

- **Live rooms for two phones.** Messages are encrypted between the phones (ECDH P-256, HKDF, AES-GCM), so the server relays data it cannot read.
- **Private WhatsApp report.** The chat file is read in an isolated Web Worker while the internet is off. It is never uploaded or stored.
- **Strict browser policies.** Trusted Types, no inline code and no third-party requests. Containers run read-only and without root.
- **Tested.** Unit, hostile-input and privacy tests, plus an end-to-end run in a real browser.

Built with vanilla JavaScript, Node.js, Web Crypto, Docker and Caddy.

## Run it

```bash
node dev.js        # http://localhost:4031, with the production policies
npm test           # unit, hostile-input and privacy tests
node test/e2e.mjs  # every flow in a real browser
```

## Layout

- `public/content.js`: modes, questions and dares as `[Turkish, Spanish, English]` texts
- `public/i18n/<code>.js`: the other nine languages, keyed by the English text and loaded only when chosen. A changed English text needs the same key in each file; `test/i18n.test.js` lists what is missing
- `public/core.js`: game state, draws, links, scoring
- `public/app.js`, `ui.js`, `card.js`, `music.js`: interface, share card, generated music
- `public/live.js`, `server/rooms.js`: live rooms, see SECURITY.md
- `public/whatsapp.js`, `chat-worker.js`, `chat.js`: chat report, see SECURITY.md
- `site.env`: address and privacy contact. Change them there and run `./deploy.sh`; an old address keeps redirecting.
- `./deploy.sh` tests, deploys, checks health and rolls back on failure. `./stats.sh` prints anonymous daily counts.
- `pr/`: launch kit. Texts are in `pr/metinler.md`; `node pr/source/build.mjs` renders the media.

## Licence

Copyright © 2026 Baha Yenici. The source is published to read and learn from. No reuse licence has been granted.
