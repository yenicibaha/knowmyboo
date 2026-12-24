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
- A short agreement must be ticked before the file step. The tick is not stored, so we hold no proof of consent. It asks the person to tell their partner, but we cannot check that they did.
- A result and the internet never coexist: when the connection returns (noticed at once if the device reports it, otherwise at the next try, about 2 seconds), the page drops the result first and then replaces itself with the home page. The result shows what the page measured since the file was chosen (failed tries to reach our site, other requests, browser storage). These figures are self-reported; opening another site in a new tab is the check people can do themselves.
- Fifteen seconds after a real result a dialog says the system restarted and asks people to close the tab. It says so only when a spare reader that never saw a chat has replaced the terminated one.
- Reading a real chat requires the internet to be off (`public/net.js`). `navigator.onLine` is not used, because it says "on" while any cable, dock or virtual network is up. The page asks our own site for an empty file every 1.5 seconds instead; a failed or 4-second-late answer means off. The request carries only a counter. If our server is down, that also looks like "off". Until then the file input does not exist. If the connection returns before the result, the reader is terminated and the messages go with it. This is a second layer and something people can see for themselves; the policy above is what blocks sending. Spare readers are loaded while online so that a retry works offline.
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
