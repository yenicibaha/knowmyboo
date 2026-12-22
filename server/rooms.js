// Live rooms: an in-memory relay for two phones. Messages are encrypted by the browsers,
// never read here, never written to disk, and dropped with the room.
import { createServer } from "node:http";
import { randomBytes, randomInt } from "node:crypto";

const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const MAX_ROOMS = 2000, MAX_BODY = 4096, MAX_LOG = 1500;
const ALONE_MS = 30 * 60e3, IDLE_MS = 3 * 3600e3;

export function createRooms({ now = Date.now } = {}) {
  const rooms = new Map(), hits = new Map();

  const sweep = () => {
    for (const [code, r] of rooms)
      if (now() - r.at > (r.tokens.length < 2 ? ALONE_MS : IDLE_MS)) { r.streams.forEach((s) => s?.end()); rooms.delete(code); }
    hits.clear();
  };
  const timer = setInterval(sweep, 60e3); timer.unref();
  const limited = (req, kind, max) => {
    const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress).split(",")[0].trim();
    const n = (hits.get(kind + ip) || 0) + 1; hits.set(kind + ip, n);
    return n > max;
  };
  const json = (res, status, body) => { res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" }); res.end(JSON.stringify(body)); };
  const write = (s, id, data) => s?.write(`id: ${id}\ndata: ${JSON.stringify(data)}\n\n`);
  const peers = (r) => r.streams.forEach((s) => s?.write(`event: peers\ndata: ${r.streams.filter(Boolean).length}\n\n`));
  const token = () => randomBytes(18).toString("base64url");

  async function body(req) {
    let s = "";
    for await (const c of req) { s += c; if (s.length > MAX_BODY) throw new Error("size"); }
    return s ? JSON.parse(s) : {};
  }

  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://x"), [, , , code, action] = url.pathname.split("/");
      if (url.pathname === "/api/health") return json(res, 200, { ok: true });
      if (!url.pathname.startsWith("/api/rooms")) return json(res, 404, {});

      if (req.method === "POST" && !code) {
        if (limited(req, "new", 20) || rooms.size >= MAX_ROOMS) return json(res, 429, {});
        let c; do c = Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join(""); while (rooms.has(c));
        const t = token();
        rooms.set(c, { tokens: [t], streams: [null, null], log: [], at: now() });
        return json(res, 201, { code: c, token: t, me: 0 });
      }
      if (req.method === "POST" && action === "join" && limited(req, "join", 30)) return json(res, 429, {});
      const r = rooms.get(code);
      if (!r) return json(res, 404, {});

      if (req.method === "POST" && action === "join") {
        if (r.tokens.length > 1) return json(res, 409, {});
        const t = token(); r.tokens.push(t); r.at = now();
        return json(res, 200, { code, token: t, me: 1 });
      }
      if (req.method === "POST" && action === "send") {
        const b = await body(req), me = r.tokens.indexOf(b.token);
        if (me < 0) return json(res, 403, {});
        if (typeof b.data !== "string" || !b.data || r.log.length >= MAX_LOG) return json(res, 400, {});
        r.at = now(); r.log.push([me, b.data]);
        r.streams.forEach((s) => write(s, r.log.length, [me, b.data]));
        return json(res, 200, {});
      }
      if (req.method === "GET" && action === "events") {
        const me = r.tokens.indexOf(url.searchParams.get("token"));
        if (me < 0) return json(res, 403, {});
        res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store", "X-Accel-Buffering": "no" });
        res.write("retry: 1500\n\n");
        const after = Number(req.headers["last-event-id"] ?? url.searchParams.get("after")) || 0;
        r.log.slice(after).forEach((m, i) => write(res, after + i + 1, m));
        r.streams[me]?.end(); r.streams[me] = res; peers(r);
        const beat = setInterval(() => res.write(": \n\n"), 20e3); beat.unref();
        res.on("close", () => { clearInterval(beat); if (r.streams[me] === res) { r.streams[me] = null; peers(r); } });
        return;
      }
      json(res, 404, {});
    } catch { if (!res.headersSent) json(res, 400, {}); else res.end(); }
  });
  server.on("close", () => clearInterval(timer));
  return { server, rooms, sweep };
}

if (process.argv[1] === import.meta.filename) {
  createRooms().server.listen(Number(process.env.PORT) || 3000);
  for (const s of ["SIGTERM", "SIGINT"]) process.on(s, () => process.exit(0));
}
