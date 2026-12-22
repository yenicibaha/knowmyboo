import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { analyze, decodeLink, demoChat, encodeLink, newGame, parseChat, pickPair, readExport, reduce, score, verdict } from "../public/core.js";
import { MODES } from "../public/content.js";

const x = MODES.karne.questions.map(() => 0);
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
  ["iPhone comma + marks", "\u200e[22.12.2026, 14:05:33] Ece: \u200eselam", at(2026, 12, 22, 14, 5)],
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
  const t = performance.now(), m = parseChat(big);
  analyze(m, pickPair(m).pair, null);
  assert.ok(m.length > 35000 && performance.now() - t < 4000);
});

test("every mode is complete in both languages", () => {
  for (const [id, m] of Object.entries(MODES)) {
    assert.equal(m.questions.length, id === "karne" ? 10 : 20);
    for (const { q, o } of m.questions) {
      assert.ok(o.length >= 2);
      for (const pair of [q, ...o]) assert.ok(pair.length === 2 && pair.every((s) => s.trim()));
    }
  }
});

test("live game: picks lock, stale and duplicate messages are ignored", () => {
  let s = newGame();
  const go = (from, m) => (s = reduce(s, from, m));
  go(0, { t: "name", n: "Ece" }); go(1, { t: "name", n: "Mert" });
  go(0, { t: "start", g: 1, mode: "love" }); go(0, { t: "start", g: 1, mode: "daily" });
  assert.equal(s.mode, "love");
  go(0, { t: "pick", g: 1, q: 0, n: 2 }); go(0, { t: "pick", g: 1, q: 0, n: 3 });
  go(0, { t: "next", g: 1, q: 0 });
  assert.deepEqual([s.q, s.picks[0][0]], [0, 2]);
  go(1, { t: "pick", g: 1, q: 0, n: 9 }); assert.equal(s.picks[1][0], undefined);
  go(1, { t: "pick", g: 1, q: 0, n: 1 });
  go(0, { t: "next", g: 1, q: 0 }); go(1, { t: "next", g: 1, q: 0 });
  assert.equal(s.q, 1);
  go(1, { t: "start", g: 2, mode: "travel" });
  assert.deepEqual([s.g, s.q, s.picks[0].length, s.names[1]], [2, 0, 0, "Mert"]);
});
