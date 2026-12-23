// Local preview: static files and live rooms on one port, with the exact policies from the Caddyfile.
import { createServer, request } from "node:http";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { createRooms } from "./server/rooms.js";
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json", ".txt": "text/plain", ".xml": "application/xml" };
const [, chat] = /@chat Content-Security-Policy "(.*)"/.exec(readFileSync(join(import.meta.dirname, "Caddyfile"), "utf8"));
const [, rest] = /@rest Content-Security-Policy "(.*)"/.exec(readFileSync(join(import.meta.dirname, "Caddyfile"), "utf8"));
const api = createRooms().server.listen(0, "127.0.0.1");
createServer(async (req, res) => {
  const path = new URL(req.url, "http://x").pathname;
  if (path.startsWith("/api/")) return req.pipe(request({ port: api.address().port, host: "127.0.0.1", path: req.url, method: req.method, headers: req.headers }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); res.on("close", () => r.destroy()); }));
  if (path.startsWith("/c/")) return res.writeHead(204).end();
  const file = { "/": "/index.html", "/whatsapp": "/whatsapp.html", "/gizlilik": "/gizlilik.html", "/privacy": "/privacy.html" }[path] ?? normalize(path);
  try {
    let data = await readFile(join(import.meta.dirname, "public", file));
    if (extname(file) === ".html") data = data.toString().replaceAll("__DOMAIN__", "localhost:4031").replace(/<!--CONTACT-->.*?<!--\/CONTACT-->/s, "");
    res.writeHead(200, { "Content-Type": types[extname(file)] ?? "application/octet-stream", "Cache-Control": file === "/ping.css" ? "no-store" : "no-cache", "Cross-Origin-Opener-Policy": "same-origin", "Content-Security-Policy": ["/whatsapp.html", "/chat-worker.js"].includes(file) ? chat : rest }).end(data);
  } catch { res.writeHead(404).end(); }
}).listen(Number(process.env.PORT) || 4031, "127.0.0.1");
