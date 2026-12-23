# Security notes

## What we protect
1. WhatsApp chat text. It must never leave the phone.
2. Game answers and names.
3. The shared server and the other apps on it.

## WhatsApp report
- `/whatsapp` and `/chat-worker.js` are served with `connect-src 'none'` and no remote images. The page has a button that tries four ways to send and shows the browser refusing.
- Only the worker reads the file. A worker has no page, navigation or WebRTC. It returns names and numbers and is terminated before the first question.
- ZIP input is untrusted: real unpacked bytes are counted, directory size, offsets, encryption and method are checked, and reading stops after 60 seconds.
- Phone numbers in place of names are dropped. The most used word is off by default on the share card. Nothing is written to storage, and leaving the page wipes it.
- Both people sign a short agreement before the file input exists. Names and signatures stay in page memory and are wiped with the rest, so we hold no proof of consent. One person can still sign for both.
- Reading a real chat requires the internet to be off (`navigator.onLine`). Until then the file input does not exist. If the connection returns before the result, the reader is terminated and the messages go with it. This is a second layer and something people can see for themselves; the policy above is what blocks sending. Spare readers are loaded while online so that a retry works offline.
- `test/privacy.test.js` fails if network code reaches these files.

## Live rooms
- Key: ECDH P-256, HKDF with a secret that travels only in the invite link after `#`, AES-GCM with the sender's seat authenticated. The server sees sizes and timing, not content.
- People who type the code do not have that secret, so both screens show five signs from both public keys and the host confirms. This also stops strangers who guess a code.
- Limits: stored bytes per room and in total, message size, wrong codes per address, streams, slow clients. Rooms live in memory for at most 3 idle hours.

## Web and server
- Trusted Types, no inline code, no third-party requests, HSTS, framing blocked, other sites cannot call the API.
- Containers run without root or capabilities, read-only, with process and memory limits. The room service has no route to the internet.

## Known limits
- Whoever controls the server controls the code it serves. Turning the internet off before choosing a chat file is the one check that does not depend on trusting us.
- CSP does not stop a page from navigating away or, in some browsers, WebRTC. That is why chat text exists only in the worker.
- Links for turn-based play contain the answers. Self-written questions cannot be shared that way.
- A browser extension with access to all sites can read any page.
- Event counts can be inflated by anyone.
