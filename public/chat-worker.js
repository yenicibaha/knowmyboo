// The only code that ever sees chat text. The server sends this file with a policy that forbids
// every connection, and workers have no page, no navigation and no WebRTC.
// It answers with names and numbers, then the page terminates it.
import { analyze, demoChat, looksLikePhone, parseChat, pickPair, readExport, YEAR } from "./chat.js";

let messages, pair;
onmessage = async ({ data }) => {
  try {
    if (data.open) {
      messages = parseChat(data.demo ? demoChat(data.demo) : await readExport(data.file));
      if (!messages.length) throw new Error("empty");
      const found = pickPair(messages);
      if (found.error) throw new Error(found.error);
      pair = found.pair;
      postMessage({ names: pair.map((n) => (looksLikePhone(n) ? "" : n)), total: messages.length, recent: messages.filter((m) => new Date(m.t).getFullYear() === YEAR).length });
    } else {
      const r = analyze(messages, pair, data.year);
      messages = null;
      postMessage({ report: { ...r, rounds: r.rounds.map(({ id, v, winner }) => ({ id, v, winner })) } });
    }
  } catch (e) { messages = null; postMessage({ error: ["group", "one", "empty", "size"].includes(e.message) ? e.message : "file" }); }
};
postMessage({ ready: true });
