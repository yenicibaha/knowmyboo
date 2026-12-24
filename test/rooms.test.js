import test from "node:test";
import assert from "node:assert/strict";
import { createRooms } from "../server/rooms.js";

async function start(t, opts) {
  const app = createRooms(opts);
  await new Promise((r) => app.server.listen(0, "127.0.0.1", r));
  t.after(() => { app.server.closeAllConnections(); app.server.close(); });
  const base = `http://127.0.0.1:${app.server.address().port}/api/rooms`;
  const post = async (p, b) => { const r = await fetch(base + p, { method: "POST", body: b && JSON.stringify(b) }); return { status: r.status, ...(await r.json()) }; };
  const read = async (code, token, count, after = 0) => {
    const r = await fetch(`${base}/${code}/events?token=${token}&after=${after}`);
    if (!r.ok) return r.status;
    const got = [], reader = r.body.pipeThrough(new TextDecoderStream()).getReader(); let buf = "";
    while (got.length < count) {
      buf += (await reader.read()).value; const parts = buf.split("\n\n"); buf = parts.pop();
      for (const p of parts) if (p.startsWith("id:")) got.push(JSON.parse(p.split("data: ")[1]));
    }
    await reader.cancel(); return got;
  };
  return { ...app, post, read };
}

test("two phones share a room, a third is refused, history replays", async (t) => {
  const { post, read } = await start(t);
  const a = await post(""), b = await post(`/${a.code}/join`);
  assert.match(a.code, /^[A-Z2-9]{5}$/);
  assert.equal((await post(`/${a.code}/join`)).status, 409);
  assert.equal((await post(`/ZZZZ1/join`)).status, 404);
  await post(`/${a.code}/send`, { token: a.token, data: "one" });
  await post(`/${a.code}/send`, { token: b.token, data: "two" });
  assert.deepEqual(await read(a.code, b.token, 2), [[0, "one"], [1, "two"]]);
  assert.deepEqual(await read(a.code, a.token, 1, 1), [[1, "two"]]);
});

test("outsiders, oversized and malformed messages are refused", async (t) => {
  const { post, read } = await start(t);
  const a = await post("");
  assert.equal((await post(`/${a.code}/send`, { token: "x", data: "hi" })).status, 403);
  assert.equal(await read(a.code, "x", 1), 403);
  assert.equal((await post(`/${a.code}/send`, { token: a.token, data: "a".repeat(13000) })).status, 400);
  assert.equal((await post(`/${a.code}/send`, { token: a.token, data: 5 })).status, 400);
});

test("room creation is rate limited and idle rooms expire", async (t) => {
  let time = 0;
  const { post, rooms, sweep } = await start(t, { now: () => time });
  const codes = await Promise.all(Array.from({ length: 92 }, () => post("")));
  assert.equal(codes.filter((c) => c.status === 429).length, 2);
  time = 31 * 60e3; sweep();
  assert.equal(rooms.size, 0);
});

test("stored messages can never exceed the memory limits", async (t) => {
  const { post, size, sweep } = await start(t, { limits: { room: 1000, total: 1500 } });
  const a = await post(""), b = await post(""), send = (r) => post(`/${r.code}/send`, { token: r.token, data: "a".repeat(400) });
  assert.deepEqual([(await send(a)).status, (await send(a)).status, (await send(a)).status], [200, 200, 413]);
  assert.deepEqual([(await send(b)).status, (await send(b)).status], [200, 413]);
  assert.equal(size(), 1200);
});

test("guessing room codes is cut off, other websites are refused", async (t) => {
  const { post, server } = await start(t);
  const a = await post("");
  for (let i = 0; i < 30; i++) await post(`/QQQQ${"ABCDEFGHJK"[i % 10]}/join`);
  assert.equal((await post(`/${a.code}/join`)).status, 429);
  const r = await fetch(`http://127.0.0.1:${server.address().port}/api/rooms`, { method: "POST", headers: { "Sec-Fetch-Site": "cross-site" } });
  assert.equal(r.status, 403);
});

test("reactions are passed on but not stored", async (t) => {
  const { post, rooms } = await start(t);
  const a = await post("");
  assert.equal((await post(`/${a.code}/send`, { token: a.token, data: "abc", live: true })).status, 200);
  assert.equal(rooms.get(a.code).log.length, 0);
});

test("one address cannot use up the rooms or the memory of everyone else", async (t) => {
  const { createRooms } = await import("../server/rooms.js");
  const { server, rooms } = createRooms({ limits: { roomsPerIp: 2, bytesPerIp: 1500 } });
  await new Promise((r) => server.listen(0, "127.0.0.1", r)); t.after(() => { server.closeAllConnections(); server.close(); });
  const post = (path, ip, body) => fetch(`http://127.0.0.1:${server.address().port}/api/rooms${path}`, { method: "POST", headers: { "x-forwarded-for": ip }, body: body && JSON.stringify(body) });
  const a = await (await post("", "1.1.1.1")).json(), b = await (await post("", "1.1.1.1")).json();
  assert.equal((await post("", "1.1.1.1")).status, 429); assert.equal((await post("", "2.2.2.2")).status, 201);
  const send = (r) => post(`/${r.code}/send`, "1.1.1.1", { token: r.token, data: "x".repeat(1000) });
  assert.equal((await send(a)).status, 200); assert.equal((await send(b)).status, 413); assert.equal(rooms.size, 3);
});
