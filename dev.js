// Local preview: static files and live rooms on one port. Production uses Caddy instead.
import { createServer, request } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { createRooms } from "./server/rooms.js";
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png" };
const api = createRooms().server.listen(0, "127.0.0.1");
createServer(async (req, res) => {
  const path = new URL(req.url, "http://x").pathname;
  if (path.startsWith("/api/")) return req.pipe(request({ port: api.address().port, host: "127.0.0.1", path: req.url, method: req.method, headers: req.headers }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); res.on("close", () => r.destroy()); }));
  if (path.startsWith("/c/")) return res.writeHead(204).end();
  const file = path === "/" ? "/index.html" : path === "/whatsapp" ? "/whatsapp.html" : normalize(path), chat = file === "/whatsapp.html";
  try {
    const data = await readFile(join(import.meta.dirname, "public", file));
    res.writeHead(200, { "Content-Type": types[extname(file)] ?? "application/octet-stream", "Cache-Control": "no-cache", "Content-Security-Policy": `default-src 'none'; script-src 'self'; style-src 'self'; img-src ${chat ? "" : "'self' "}blob: data:; connect-src ${chat ? "'none'" : "'self'"}; base-uri 'none'; form-action 'none'` }).end(data);
  } catch { res.writeHead(404).end(); }
}).listen(4031, "127.0.0.1");
