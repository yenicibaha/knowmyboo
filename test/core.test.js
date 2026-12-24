import test from "node:test";
import { swapped } from "../public/colors.js";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deflateRawSync } from "node:zlib";
import { cleanCustom, coupleType, decodeLink, draw, encodeLink, newGame, reduce, score, verdict } from "../public/core.js";
import { analyze, demoChat, looksLikePhone, parseChat, pickPair, readExport } from "../public/chat.js";
import { DARES, MODES } from "../public/content.js";

const x = MODES.karne.questions.map(() => 0);
// Processor time, so a busy computer cannot fail the speed tests.
const cpu = () => { const c = process.cpuUsage(); return (c.user + c.system) / 1000; };
const get = (r, id) => r.rounds.find((m) => m.id === id);

test("links round-trip Turkish names and emoji", () => {
  const d = { v: 1, a: "Çağdaş", b: "Işıl ❤️", x };
  assert.deepEqual(decodeLink(encodeLink(d)), { ...d, m: "karne" });
  const love = { v: 1, m: "love", a: "A", b: "B", x: Array(20).fill(3) };
  assert.deepEqual(decodeLink(encodeLink(love)), love);
});

test("malformed links are rejected", () => {
  for (const bad of ["", "%%%", encodeLink({ v: 1, a: "A", b: "B", x: [9] }), encodeLink({ v: 1, a: "", b: "B", x }),
    encodeLink({ v: 1, a: "A", b: "B", x: x.map(() => 99) }), encodeLink(null), encodeLink({ v: 1, m: "night", a: "A", b: "B", x: Array(20).fill(0) }),
    encodeLink({ v: 1, m: "constructor", a: "A", b: "B", x }), "a".repeat(3000)])
    assert.equal(decodeLink(bad), null);
});

test("score and verdict", () => {
  assert.equal(score(x, x), 100);
  assert.equal(score(x, x.map((_, i) => (i < 3 ? 1 : 0))), 70);
  for (let p = 0; p <= 100; p += 10) assert.ok(verdict(p).line);
});

const at = (y, m, d, h, min) => new Date(y, m - 1, d, h, min).getTime();
for (const [label, line, t] of [
  ["Android TR", "22.12.2026 14:05 - Ece: selam", at(2026, 12, 22, 14, 5)],
  ["Android comma", "22/12/2026, 14:05 - Ece: selam", at(2026, 12, 22, 14, 5)],
  ["Android US", "12/22/26, 2:05\u202fPM - Ece: selam", at(2026, 12, 22, 14, 5)],
  ["iPhone TR", "[22.12.2026 14:05:33] Ece: selam", at(2026, 12, 22, 14, 5)],
  ["iPhone comma + marks", "\u200e[22.12.2026, 14:05:33] \u200eEce: selam", at(2026, 12, 22, 14, 5)],
  ["TR 12h prefix", "22.12.2026 ÖS 2:05 - Ece: selam", at(2026, 12, 22, 14, 5)],
  ["TR 12h suffix", "[22.12.2026 12:05:10 ÖÖ] Ece: selam", at(2026, 12, 22, 0, 5)],
  ["iPhone ES", "[22/12/26, 2:05:33\u202fp.\u00a0m.] Ece: selam", at(2026, 12, 22, 14, 5)],
  ["ISO", "2026-12-22, 14:05 - Ece: selam", at(2026, 12, 22, 14, 5)],
]) test(`parses ${label}`, () => {
  const [m] = parseChat(line);
  assert.equal(m.name, "Ece"); assert.equal(m.body, "selam"); assert.equal(m.t, t);
});

test("multiline, media, deleted and system lines", () => {
  const m = parseChat([
    "01.01.2026 10:00 - Mesajlar ve aramalar uçtan uca şifrelidir.",
    "01.01.2026 10:01 - Ece: ilk satır", "ikinci: satır",
    "01.01.2026 10:02 - Mert: <Medya dahil edilmedi>",
    "[01.01.2026 10:03:00] Mert: \u200egörüntü dahil edilmedi",
    "01.01.2026 10:04 - Ece: Bu mesaj silindi",
  ].join("\r\n"));
  assert.deepEqual(m.map((q) => q.kind), ["text", "media", "media", "deleted"]);
  assert.equal(m[0].body, "ilk satır\nikinci: satır");
});

test("group and one-sided chats are refused", () => {
  const mk = (names) => names.map((name) => ({ name }));
  assert.equal(pickPair(mk(["a", "b", "c"])).error, "group");
  assert.equal(pickPair(mk(["a", "a"])).error, "one");
});

test("statistics are counted for the right person", () => {
  const m = parseChat([
    "01.01.2025 10:00 - Ece: özür dilerim",
    "01.03.2026 09:00 - Mert: Günaydın 😂",
    "01.03.2026 09:30 - Ece: Tamam.",
    "01.03.2026 09:32 - Mert: özür dilerim",
    "05.03.2026 02:30 - Ece: neyse",
    "05.03.2026 02:31 - Ece: tamam gel o zaman",
  ].join("\n"));
  const r = analyze(m, ["Mert", "Ece"], 2026);
  assert.equal(r.total, 5);
  assert.deepEqual(get(r, "trip").v, [0, 2]);
  assert.deepEqual(get(r, "sorry").v, [1, 0]);
  assert.deepEqual(get(r, "morning").v, [1, 0]);
  assert.deepEqual(get(r, "slow").v, [2, 30]);
  assert.deepEqual(get(r, "night").v, [0, 2]);
  assert.equal(r.silence.breaker, 1);
  assert.equal(r.emoji, "😂");
});

test("English phrases are counted, in curly quotes and capitals too", () => {
  const rows = ["Ece: I’m fine.", "Mert: I'm so sorry", "Ece: Whatever", "Mert: Love you babe", "Ece: LOL", "Mert: the finest honeymoon"];
  const r = analyze(parseChat(rows.map((x, i) => `3/14/26, 9:0${i} PM - ${x}`).join("\n")), ["Mert", "Ece"], 2026);
  assert.deepEqual(get(r, "trip").v, [0, 2]); assert.deepEqual(get(r, "sorry").v, [1, 0]); assert.deepEqual(get(r, "love").v, [1, 0]); assert.deepEqual(get(r, "laugh").v, [0, 1]);
  const tr = analyze(parseChat(demoChat("tr")), ["Mert", "Ece"], 2026), en = analyze(parseChat(demoChat("en")), ["Mert", "Ece"], 2026);
  for (const id of ["trip", "sorry", "love", "laugh", "deleted"]) assert.deepEqual(get(en, id).v, get(tr, id).v, id);
});

test("demo chat gives enough rounds", () => {
  const m = parseChat(demoChat()), { pair } = pickPair(m);
  assert.ok(analyze(m, pair, 2026).rounds.length >= 6);
});

test("reads plain text and zipped exports", async () => {
  const dir = mkdtempSync(join(tmpdir(), "ykb-"));
  try {
    const text = demoChat();
    writeFileSync(join(dir, "_chat.txt"), text);
    execFileSync("zip", ["-q", "out.zip", "_chat.txt"], { cwd: dir });
    assert.equal(await readExport(new Blob([readFileSync(join(dir, "out.zip"))])), text);
    assert.equal(await readExport(new Blob([text])), text);
  } finally { rmSync(dir, { recursive: true }); }
});

test("40k messages are analysed quickly", () => {
  const one = demoChat().split("\n"), big = Array.from({ length: 12 }, () => one).flat().join("\n");
  const t = cpu(), m = parseChat(big);
  analyze(m, pickPair(m).pair, null);
  assert.ok(m.length > 35000 && cpu() - t < 4000);
});

test("every mode is complete in all three languages", () => {
  for (const [id, m] of Object.entries(MODES)) {
    assert.equal(m.questions.length, id === "karne" ? 10 : 20);
    for (const { q, o } of m.questions) {
      assert.ok(o.length >= 2);
      for (const pair of [q, ...o]) assert.ok(/^\{[ab]\}$/.test(pair[0]) || (pair.length === 3 && pair.every((s) => s.trim())), pair[0]);
    }
  }
});

test("live game: picks lock, stale and duplicate messages are ignored", () => {
  let s = newGame();
  const go = (from, m) => (s = reduce(s, from, m)), base = { n: 10, s: 7, guess: false };
  go(0, { t: "name", n: "Ece" }); go(1, { t: "name", n: "Mert" });
  go(0, { t: "start", g: 1, mode: "love", ...base }); go(0, { t: "start", g: 1, mode: "daily", ...base });
  assert.equal(s.game.m, "love");
  go(0, { t: "pick", g: 1, q: 0, n: 2 }); go(0, { t: "pick", g: 1, q: 0, n: 3 });
  go(0, { t: "next", g: 1, q: 0 });
  assert.deepEqual([s.q, s.picks[0][0]], [0, 2]);
  go(1, { t: "pick", g: 1, q: 0, n: 9 }); assert.equal(s.picks[1][0], undefined);
  go(1, { t: "pick", g: 1, q: 0, n: 1 });
  go(0, { t: "next", g: 1, q: 0 }); go(1, { t: "next", g: 1, q: 0 });
  assert.equal(s.q, 1);
  go(1, { t: "start", g: 2, mode: "travel", ...base });
  assert.deepEqual([s.g, s.q, s.picks[0].length, s.names[1]], [2, 0, 0, "Mert"]);
  for (const bad of [{ n: 1e9 }, { s: -1 }, { s: 1.5 }, { mode: "__proto__" }, { mode: "custom", custom: "x" }]) assert.equal(reduce(s, 0, { t: "start", g: 3, mode: "love", ...base, ...bad }), s);
});

test("guessing: a pick needs a valid guess", () => {
  let s = reduce(newGame(), 0, { t: "start", g: 1, mode: "love", n: 10, s: 1, guess: true });
  assert.equal(reduce(s, 0, { t: "pick", g: 1, q: 0, n: 1 }), s);
  s = reduce(s, 0, { t: "pick", g: 1, q: 0, n: 1, p: 3 });
  assert.deepEqual([s.picks[0][0], s.guesses[0][0]], [1, 3]);
  assert.equal(new Set([[90, 90], [90, 10], [10, 90], [10, 10]].map((x) => coupleType(...x).name[0])).size, 4);
});

test("the same seed draws the same questions, without repeats", () => {
  assert.deepEqual(draw("love", 10, 42), draw("love", 10, 42));
  assert.notDeepEqual(draw("love", 10, 42), draw("love", 10, 43));
  assert.equal(new Set(draw("love", 20, 4294967295)).size, 20);
  assert.deepEqual(draw("karne", 10, 5), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
});

test("new links carry the draw and the guesses", () => {
  const z = Array(10).fill(1), d = { v: 2, m: "duel", a: "Ece", b: "Mert", n: 10, s: 9, x: z, y: z, p: z, r: z };
  assert.deepEqual(decodeLink(encodeLink(d)), d);
  for (const bad of [{ n: 7 }, { s: "1" }, { m: "night" }, { m: "custom", custom: [] }, { p: [1] }, { r: undefined }]) assert.equal(decodeLink(encodeLink({ ...d, ...bad })), null);
});

test("self-written questions are cleaned and bounded", () => {
  assert.equal(cleanCustom("x"), null);
  assert.equal(cleanCustom([{ q: "a", o: ["tek"] }]), null);
  const c = cleanCustom(Array(50).fill({ q: "q\u202e\u0000".repeat(200), o: Array(9).fill("o".repeat(500)), extra: 1 }));
  assert.equal(c.length, 10); assert.equal(c[0].o.length, 4); assert.equal(c[0].o[0][0].length, 60);
  assert.ok(c[0].q[0].length <= 140 && !/[\u202e\u0000]/.test(c[0].q[0]));
  assert.deepEqual(Object.keys(c[0]), ["q", "o"]);
});

test("dares are complete", () => assert.ok(DARES.length > 5 && DARES.every((d) => d.length === 3 && d.every(Boolean))));

// ---------------------------------------------------------------- Hostile files

function zip(name, data, { full = data.length, packed, method = 8, flags = 0, offset = 0 } = {}) {
  const n = Buffer.from(name), body = method === 8 ? deflateRawSync(data) : data, size = packed ?? body.length;
  const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50); local.writeUInt16LE(n.length, 26);
  const dir = Buffer.alloc(46); dir.writeUInt32LE(0x02014b50); dir.writeUInt16LE(flags, 8); dir.writeUInt16LE(method, 10); dir.writeUInt32LE(size, 20); dir.writeUInt32LE(full, 24); dir.writeUInt16LE(n.length, 28); dir.writeUInt32LE(offset, 42);
  const at = 30 + n.length + body.length, end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50); end.writeUInt32LE(46 + n.length, 12); end.writeUInt32LE(at, 16);
  return new Blob([local, n, body, dir, n, end]);
}
const small = { text: 1e6, dir: 1e5 };
test("a ZIP bomb that lies about its size is stopped", async () => {
  await assert.rejects(readExport(zip("a.txt", Buffer.alloc(50e6), { full: 100 }), small), /size/);
  assert.equal(await readExport(zip("a.txt", Buffer.from("selam")), small), "selam");
});
test("broken, encrypted and out-of-range ZIPs are refused", async () => {
  const d = Buffer.from("selam");
  for (const z of [zip("a.txt", d, { flags: 1 }), zip("a.txt", d, { method: 99 }), zip("a.txt", d, { offset: 4e9 }), zip("a.txt", d, { packed: 4e9 }), zip("a.exe", d), new Blob(["PK\x03\x04"]), zip("a.txt", d).slice(0, 60)])
    await assert.rejects(readExport(z, small));
  await assert.rejects(readExport(new Blob([Buffer.alloc(2e6, 97)]), small), /size/);
});
test("text built to slow the parser down stays fast", () => {
  const t = cpu(), l = "01.01.2026 10:00 - Ece: ", big = 3e5;
  for (const x of [".".repeat(big) + "x", "ah".repeat(big), "a".repeat(big), "<medya" + " ".repeat(big), "😂\u200d".repeat(big / 4), " ".repeat(big)]) analyze(parseChat(l + x + "\n01.01.2026 10:01 - Mert: a"), ["Ece", "Mert"]);
  parseChat("1".repeat(big) + "\n" + "[1.1.2026 " + " ".repeat(big));
  assert.ok(cpu() - t < 3000, `${cpu() - t}`);
});
test("unsaved contacts are recognised as phone numbers", () => {
  assert.ok(looksLikePhone("+90 532 000 00 00")); assert.ok(!looksLikePhone("Ece 2026"));
});

test("iPhone rows written by WhatsApp itself are not counted as messages", () => {
  const L = "\u200e", at = (n) => `[5.03.2026, 21:0${n}:10] `;
  const m = parseChat([
    `${L}${at(1)}Ece: ${L}Video call. ${L}12 min`, `${L}${at(1)}Mert: ${L}Voice call. ${L}No answer`, `${L}${at(1)}Ece: ${L}Missed video call. ${L}Click to call back`,
    `${L}${at(1)}Ece: ${L}Görüntülü arama. ${L}Cevap yok`, `${L}${at(1)}Ece: ${L}You blocked this person.`,
    `${at(4)}Ece: tamam ${L}<This message was edited>`, `${at(3)}Mert: selam: nasılsın`, `${L}${at(5)}Ece: ${L}sticker omitted`,
    `${L}${at(6)}Ece: rapor.pdf • ${L}3 pages ${L}document omitted`.replace("Ece: r", `Ece: ${L}r`), `${L}${at(7)}Ece: ${L}You deleted this message.`,
  ].join("\r\n"));
  assert.deepEqual(m.map((x) => [x.name, x.kind, x.kind === "text" ? x.body : ""]), [["Mert", "text", "selam: nasılsın"], ["Ece", "text", "tamam"], ["Ece", "media", ""], ["Ece", "media", ""], ["Ece", "deleted", ""]]);
});

test("orange goes to the woman when the names make it likely, and only then", () => {
  for (const [a, b] of [["Mert", "Ece"], ["Baha", "AYŞE"], ["Yiğit", "Aşkım"], ["BAHA", "natali"], ["ali", "Işıl Zeynep"], ["Aşkım", "Çiğdem ❤️"], ["IRMAKSIZ", "Irmak"]]) assert.equal(swapped(a, b), true, `${a} + ${b}`);
  for (const [a, b] of [["Ece", "Mert"], ["Ece", "Zeynep"], ["Baha", "Yusuf"], ["Deniz", "Ege"], ["李", "王"], ["", undefined], [undefined, undefined]]) assert.equal(swapped(a, b), false, `${a} + ${b}`);
});
