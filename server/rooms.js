// Live rooms: an in-memory relay for two phones. Messages are encrypted by the browsers,
// never read here, never written to disk, and dropped with the room.
import { createServer } from "node:http";
import { randomBytes, randomInt, timingSafeEqual } from "node:crypto";

const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", CODE = 5;
const ALONE_MS = 30 * 60e3, IDLE_MS = 3 * 3600e3;
// Mobile carriers put thousands of people behind one address, so per-address limits stay loose
// and only wrong room codes are counted strictly. Memory is bounded: whatever clients do, stored messages stay under `total` bytes.
// Rooms and stored bytes are also capped per address, so one visitor cannot fill the server for everyone.
const LIMITS = { rooms: 5000, roomsPerIp: 200, bytesPerIp: 8 * 1024 * 1024, body: 12 * 1024, room: 256 * 1024, total: 40 * 1024 * 1024, perIp: 400, backlog: 512 * 1024, streams: 3000 };

export function createRooms({ now = Date.now, limits = {} } = {}) {
  const max = { ...LIMITS, ...limits };
  const rooms = new Map(), used = new Map(), open = new Map(), owned = new Map();
  let total = 0, streams = 0;

  const drop = (code, r) => { r.streams.forEach((s) => s?.end()); store(r, -r.bytes); if (--r.own.rooms < 1) owned.delete(r.ip); rooms.delete(code); };
  const store = (r, n) => { r.bytes += n; r.own.bytes += n; total += n; };
  const sweep = () => { for (const [code, r] of rooms) if (now() - r.at > (r.tokens.length < 2 ? ALONE_MS : IDLE_MS)) drop(code, r); used.clear(); };
  const timer = setInterval(sweep, 60e3); timer.unref();

  // The front proxy sets this header. IPv6 users own a whole /64, so that is what gets counted.
  const client = (req) => { const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress).split(",")[0].trim().slice(0, 45); return ip.includes(":") && !ip.includes(".") ? ip.split(":").slice(0, 4).join(":") : ip; };
  const limited = (key, n) => { const c = (used.get(key) || 0) + 1; if (used.size < 50e3 || used.has(key)) used.set(key, c); return c > n; };
  const json = (res, status, body = {}) => { res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" }); res.end(JSON.stringify(body)); };
  const push = (s, text) => { if (!s) return; if (s.writableLength > max.backlog) s.destroy(); else s.write(text); };
  const peers = (r) => r.streams.forEach((s) => push(s, `event: peers\ndata: ${r.streams.filter(Boolean).length}\n\n`));
  const token = () => randomBytes(24).toString("base64url");
  const seat = (r, t) => { const b = Buffer.from(String(t ?? "")); return r.tokens.findIndex((x) => { const a = Buffer.from(x); return a.length === b.length && timingSafeEqual(a, b); }); };

  async function body(req) {
    const parts = []; let size = 0;
    for await (const c of req) { if ((size += c.length) > max.body) throw new Error("size"); parts.push(c); }
    const v = size ? JSON.parse(Buffer.concat(parts)) : {};
    return v && typeof v === "object" ? v : {};
  }

  const server = createServer({ headersTimeout: 8000, requestTimeout: 10e3, keepAliveTimeout: 10e3, maxHeaderSize: 8192 }, async (req, res) => {
    try {
      const url = new URL(req.url, "http://x"), [, , , code, action, extra] = url.pathname.split("/");
      if (url.pathname === "/api/health") return json(res, 200, { ok: true });
      if (!/^\/api\/rooms(\/|$)/.test(url.pathname) || extra !== undefined) return json(res, 404);
      // Other websites have no business here.
      const site = req.headers["sec-fetch-site"];
      if (site && site !== "same-origin") return json(res, 403);
      const ip = client(req);

      if (req.method === "POST" && !code) {
        if (limited("new" + ip, 90) || rooms.size >= max.rooms || total >= max.total || (owned.get(ip)?.rooms || 0) >= max.roomsPerIp) return json(res, 429);
        let c; do c = Array.from({ length: CODE }, () => LETTERS[randomInt(LETTERS.length)]).join(""); while (rooms.has(c));
        const t = token(), own = owned.get(ip) ?? { rooms: 0, bytes: 0 };
        own.rooms++; owned.set(ip, own);
        rooms.set(c, { ip, own, tokens: [t], streams: [null, null], log: [], bytes: 0, at: now() });
        return json(res, 201, { code: c, token: t, me: 0 });
      }
      if ((used.get("miss" + ip) || 0) >= 30) return json(res, 429);
      const r = rooms.get(code);
      if (!r) { limited("miss" + ip, 0); return json(res, 404); }

      if (req.method === "POST" && action === "join") {
        if (r.tokens.length > 1) return json(res, 409);
        const t = token(); r.tokens.push(t); r.at = now();
        return json(res, 200, { code, token: t, me: 1 });
      }
      if (req.method === "POST" && action === "send") {
        const b = await body(req), me = seat(r, b.token);
        if (me < 0) return json(res, 403);
        if (limited("send" + r.tokens[me], 240)) return json(res, 429);
        if (typeof b.data !== "string" || !/^[\w+/=-]+$/.test(b.data)) return json(res, 400);
        r.at = now();
        if (b.live === true) { r.streams.forEach((s) => push(s, `event: live\ndata: ${JSON.stringify([me, b.data])}\n\n`)); return json(res, 200); }
        if (r.bytes + b.data.length > max.room || total + b.data.length > max.total || r.own.bytes + b.data.length > max.bytesPerIp) return json(res, 413);
        r.log.push([me, b.data]); store(r, b.data.length);
        r.streams.forEach((s) => push(s, `id: ${r.log.length}\ndata: ${JSON.stringify([me, b.data])}\n\n`));
        return json(res, 200);
      }
      if (req.method === "GET" && action === "events") {
        const me = seat(r, url.searchParams.get("token"));
        if (me < 0) return json(res, 403);
        if (streams >= max.streams || (open.get(ip) || 0) >= max.perIp) return json(res, 429);
        streams++; open.set(ip, (open.get(ip) || 0) + 1);
        res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store", "X-Accel-Buffering": "no" });
        const after = Math.max(0, Math.trunc(Number(req.headers["last-event-id"] ?? url.searchParams.get("after"))) || 0);
        res.write("retry: 1500\n\n" + r.log.slice(after).map((m, i) => `id: ${after + i + 1}\ndata: ${JSON.stringify(m)}\n\n`).join(""));
        r.streams[me]?.end(); r.streams[me] = res; peers(r);
        const beat = setInterval(() => push(res, ": \n\n"), 20e3); beat.unref();
        res.on("close", () => {
          clearInterval(beat); streams--;
          const n = open.get(ip) - 1; if (n > 0) open.set(ip, n); else open.delete(ip);
          if (r.streams[me] === res) { r.streams[me] = null; peers(r); }
        });
        return;
      }
      json(res, 404);
    } catch { if (!res.headersSent) json(res, 400); else res.end(); }
  });
  server.maxConnections = 4000;
  server.on("close", () => clearInterval(timer));
  return { server, rooms, sweep, size: () => total };
}

if (process.argv[1] === import.meta.filename) {
  createRooms().server.listen(Number(process.env.PORT) || 3000);
  for (const s of ["SIGTERM", "SIGINT"]) process.on(s, () => process.exit(0));
}
