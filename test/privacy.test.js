// The promises on the privacy page, checked against the code.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
const root = join(import.meta.dirname, ".."), read = (f) => readFileSync(join(root, f), "utf8");
function graph(entry, seen = new Set()) {
  if (seen.has(entry)) return seen; seen.add(entry);
  for (const [, f] of read(`public/${entry}`).matchAll(/(?:from|import)\s*"\.\/([\w-]+\.js)"/g)) graph(f, seen);
  return seen;
}
const NETWORK = /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|RTCPeerConnection|importScripts|caches|indexedDB)\b/;
test("the chat worker has no network or storage code at all", () => {
  for (const f of graph("chat-worker.js")) assert.doesNotMatch(read(`public/${f}`), NETWORK, f);
});
test("the WhatsApp page only names the network in its self-test", () => {
  const files = [...graph("whatsapp.js")];
  assert.ok(!files.includes("live.js") && !files.includes("app.js"));
  for (const f of files) assert.doesNotMatch(read(`public/${f}`).replace(/async function selfTest[\s\S]*?\n}\n/, "").replace(/const stored = async[\s\S]*?\n};\n/, ""), NETWORK, f);
  // The evidence panel may count what is stored, never write it.
  const [stored] = /const stored = async[\s\S]*?\n};\n/.exec(read("public/whatsapp.js")); assert.doesNotMatch(stored, /setItem|\.open\(|\.put|\.add\(|cookie\s*=(?!=)/);
});
test("both chat files are served with a policy that allows no connection", () => {
  const caddy = read("Caddyfile"), csp = /@chat Content-Security-Policy "(.*)"/.exec(caddy)[1];
  assert.match(caddy, /@chat path \/whatsapp \/whatsapp\.html \/chat-worker\.js\n/);
  assert.match(csp, /connect-src 'none'/); assert.match(csp, /img-src blob: data:;/); assert.doesNotMatch(csp, /https?:|\*|unsafe/);
});
test("the check for the internet asks for one fixed empty file and sends nothing", () => {
  const code = read("public/net.js");
  assert.deepEqual([...code.matchAll(/\.(?:href|src)\s*=\s*(.*?);/g)].map((m) => m[1]), ["`/ping.css?${n}`"]); assert.match(code, /const n = \+\+seq/); assert.doesNotMatch(code, /^import/m);
  assert.doesNotMatch(read("public/ping.css").replace(/\/\*.*?\*\//s, ""), /\S/);
  assert.match(read("Caddyfile"), /@ping path \/ping\.css\n[\s\S]*?\theader @ping Cache-Control "no-store"/);
  for (const f of ["whatsapp.js", "consent.js"]) assert.doesNotMatch(read(`public/${f}`), /navigator\.onLine|createElement\("link"\)/, f);
});
test("no page loads anything from another site or writes raw HTML", () => {
  for (const f of readdirSync(join(root, "public")).filter((x) => /\.(js|html|css)$/.test(x))) {
    assert.doesNotMatch(read(`public/${f}`), /innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function/, f);
    assert.doesNotMatch(read(`public/${f}`).replace(/<link rel="(?:canonical|alternate)"[^>]* href="https:\/\/__DOMAIN__\/[^"]*">|<meta property[^>]*>/g, ""), /(?:src|href)="(?:https?:)?\/\/|url\(|@import/, f);
  }
});
test("no part of the site sets a cookie", () => {
  for (const f of ["Caddyfile", "server/rooms.js", ...readdirSync(join(root, "public")).filter((x) => /\.(js|html)$/.test(x)).map((x) => "public/" + x)]) assert.doesNotMatch(read(f), /set-cookie|document\.cookie\s*=(?!=)/i, f);
});
