// Pure logic: quiz links, scoring, WhatsApp export parsing and chat statistics.
// Nothing in this file touches the network or the DOM.

export const YEAR = 2026;
const NAME_MAX = 24;

// {a} is the person who starts the quiz, {b} is the partner. Both answer every
// question from the same list; the score is how often they picked the same option.
export const QUESTIONS = [
  { q: "Bu yıl en çok kim trip attı?", o: ["{a}", "{b}"] },
  { q: "Kavgadan sonra ilk adımı genelde kim attı?", o: ["{a}", "{b}", "Kimse, konu unutuldu"] },
  { q: "2026'da en çok neye para harcadınız?", o: ["Yemek", "Gezme", "Kıyafet", "Nereye gitti bilmiyoruz"] },
  { q: "“5 dakikaya hazırım” deyip en çok kim bekletti?", o: ["{a}", "{b}"] },
  { q: "Yılın kavga konusu neydi?", o: ["Geç cevap vermek", "Kıskançlık", "Ne yiyeceğiz", "Aileler"] },
  { q: "Kim daha kıskanç?", o: ["{a}", "{b}"] },
  { q: "İkinizi en iyi hangisi anlatıyor?", o: ["Evde dizi", "Dışarıda kahve", "Ani yolculuk", "Aynı odada iki telefon"] },
  { q: "2027'de ilk ne olur?", o: ["Tatile gidilir", "Tatil planlanır, gidilmez", "Büyük bir karar alınır", "Aynen devam"] },
  { q: "Bu soru {a} hakkında: 2027'den en çok ne istiyor?", o: ["Para", "Huzur", "Tatil", "Daha çok ilgi"] },
  { q: "Bu soru {b} hakkında: 2027'den en çok ne istiyor?", o: ["Para", "Huzur", "Tatil", "Daha çok ilgi"] },
];

export const fill = (s, a, b) => s.replace(/\{([ab])\}/g, (_, k) => (k === "a" ? a : b));

export const cleanName = (s) =>
  String(s ?? "").replace(/[\p{Cc}\p{Cf}]/gu, "").replace(/\s+/g, " ").trim().slice(0, NAME_MAX);

export function encodeLink(data) {
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const validAnswers = (x) =>
  Array.isArray(x) && x.length === QUESTIONS.length &&
  x.every((v, i) => Number.isInteger(v) && v >= 0 && v < QUESTIONS[i].o.length);

// Links are untrusted input: anything malformed returns null.
export function decodeLink(text) {
  try {
    if (!text || text.length > 2000) return null;
    const bin = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
    const d = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
    const a = cleanName(d.a), b = cleanName(d.b);
    if (d.v !== 1 || !a || !b || !validAnswers(d.x)) return null;
    if (d.y !== undefined && !validAnswers(d.y)) return null;
    return { v: 1, a, b, x: d.x, ...(d.y ? { y: d.y } : {}) };
  } catch {
    return null;
  }
}

export const score = (x, y) => Math.round((x.filter((v, i) => v === y[i]).length / x.length) * 100);

export function verdict(pct) {
  if (pct === 100) return { grade: "Pekiyi", line: "Aynı kişisiniz. Biriniz fazla." };
  if (pct >= 80) return { grade: "Pekiyi", line: "Ruh ikizi, ama sinir bozucu türden." };
  if (pct >= 60) return { grade: "İyi", line: "Aynı dizi, farklı bölüm." };
  if (pct >= 40) return { grade: "Orta", line: "Aynı masada iki ayrı sohbet." };
  if (pct >= 20) return { grade: "Geçer", line: "Siz tanıştınız mı?" };
  return { grade: "Zayıf", line: "Linki yanlış kişiye atmış olabilirsin." };
}

// ---------------------------------------------------------------- WhatsApp

const MARKS = /[\u200e\u200f\u202a-\u202e\ufeff]/g;
const DATE = String.raw`(\d{1,4})[./-](\d{1,2})[./-](\d{2,4})`;
const HALF = String.raw`(?:(ÖÖ|ÖS|AM|PM|a\.?m\.?|p\.?m\.?)\s*)?`;
const TIME = String.raw`${HALF}(\d{1,2})[:.](\d{2})(?:[:.]\d{2})?\s*${HALF}`;
const LINE = new RegExp(String.raw`^\[?${DATE},?\s+${TIME}(?:\]\s*|\s*[-–]\s+)(.*)$`, "i");

const MEDIA = /^<?(?:medya|görüntü|resim|fotoğraf|video|ses|çıkartma|gif|belge|kişi kartı|media|image|video note|audio|sticker|document|contact card)[^<>\n]{0,20}(?:dahil edilmedi|atlandı|omitted)>?$/i;
const DELETED = /^(?:bu mesaj silindi|bu mesajı sildiniz|this message was deleted|you deleted this message)\.?$/i;
const SYSTEM = /uçtan uca şifreli|end-to-end encrypted|güvenlik kodu|security code|(?:sesli|görüntülü) arama|missed (?:voice|video) call/i;

export function parseChat(text) {
  const raw = [];
  for (const source of text.split(/\r?\n/)) {
    const line = source.replace(MARKS, "").replace(/[\u202f\u00a0]/g, " ");
    const m = LINE.exec(line);
    if (!m) {
      if (raw.length) raw[raw.length - 1].body += "\n" + line;
      continue;
    }
    raw.push({ d: [+m[1], +m[2], +m[3]], half: m[4] || m[7] || "", h: +m[5], min: +m[6], body: m[8] });
  }
  // Day-first unless the file itself proves month-first.
  const monthFirst = raw.some((r) => r.d[1] > 12) && !raw.some((r) => r.d[0] > 12);
  const out = [];
  for (const r of raw) {
    const cut = r.body.indexOf(": ");
    const bare = cut < 0 && /^[^:\n]{1,60}:$/.test(r.body);
    if (cut < 1 && !bare) continue; // system line without a sender
    const name = bare ? r.body.slice(0, -1) : r.body.slice(0, cut);
    const body = bare ? "" : r.body.slice(cut + 2).trim();
    if (SYSTEM.test(body)) continue;
    let [p, q, y] = r.d;
    if (p > 31) [p, q, y] = [y, q, p];
    else if (monthFirst) [p, q] = [q, p];
    if (y < 100) y += 2000;
    let h = r.h;
    if (r.half) h = (h % 12) + (/^(?:ÖS|p)/i.test(r.half) ? 12 : 0);
    const t = new Date(y, q - 1, p, h, r.min).getTime();
    if (Number.isNaN(t)) continue;
    const kind = MEDIA.test(body) ? "media" : DELETED.test(body) ? "deleted" : "text";
    out.push({ t, name: name.trim(), body, kind });
  }
  return out;
}

export function pickPair(messages) {
  const counts = new Map();
  for (const m of messages) counts.set(m.name, (counts.get(m.name) || 0) + 1);
  const top = [...counts].sort((x, y) => y[1] - x[1]);
  if (top.length < 2) return { error: "one" };
  if ((top[0][1] + top[1][1]) / messages.length < 0.97) return { error: "group" };
  return { pair: [top[0][0], top[1][0]] };
}

const lower = (s) => s.toLocaleLowerCase("tr");
const TRIP = new Set(["tamam", "neyse", "peki", "iyi", "tmm", "ok", "sen bilirsin", "fark etmez", "farketmez",
  "yok bir şey", "yok bi şey", "yok bişey", "bir şey yok", "bi şey yok", "boşver", "boş ver", "hıhı"]);
const SORRY = /özür dile|özür|pardon|kusura bakma|affet/;
const LOVE = /seni (?:çok )?seviyorum|aşkım|sevgilim|canım|bebeğim|hayatım/;
const LAUGH = /(?:[ah]{4,}|(?:ha){2,}|(?:sj){2,}|[asdfghjklş]{7,}|😂|🤣)/;
const EMOJI = /\p{Extended_Pictographic}(?:\ufe0f|\p{Emoji_Modifier}|\u200d\p{Extended_Pictographic})*/gu;
const STOP = new Set(("ama ben sen biz siz bir bi bu şu o da de ki mi mı mu mü ne ve ile için çok daha var yok gibi evet hayır " +
  "tamam şey sonra şimdi bana sana beni seni benim senin olur oldu olsun neden nasıl kadar diye değil ya yani işte hiç her " +
  "https http www com medya dahil edilmedi mesaj düzenlendi").split(" "));

const median = (v) => {
  if (!v.length) return 0;
  const s = [...v].sort((x, y) => x - y), i = s.length >> 1;
  return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2;
};
const topOf = (map) => [...map].sort((x, y) => y[1] - x[1])[0]?.[0] ?? null;
const HOUR = 3600e3;

export const METRICS = [
  { id: "trip", q: "Kim daha çok “tamam.” ve “neyse” yazıyor?", label: "Trip şampiyonu", unit: "kez" },
  { id: "sorry", q: "Kim daha çok özür diliyor?", label: "En çok özür dileyen", unit: "kez" },
  { id: "morning", q: "Güne ilk mesajı genelde kim atıyor?", label: "Günü başlatan", unit: "gün" },
  { id: "slow", q: "Kim daha geç cevap veriyor?", label: "Geç cevap veren", unit: "dk" },
  { id: "night", q: "Gece 2'den sonra kim daha çok yazıyor?", label: "Gece kuşu", unit: "mesaj" },
  { id: "love", q: "Kim daha çok “aşkım”, “canım” diyor?", label: "Romantik olan", unit: "kez" },
  { id: "laugh", q: "Kim daha çok gülüyor?", label: "En çok gülen", unit: "kez" },
  { id: "deleted", q: "Kim daha çok mesaj siliyor?", label: "Mesaj silen", unit: "kez" },
  { id: "messages", q: "Kim daha çok yazıyor?", label: "Çenesi düşük olan", unit: "mesaj" },
];

export function analyze(all, pair, year = null) {
  const msgs = all.filter((m) => pair.includes(m.name) && (!year || new Date(m.t).getFullYear() === year));
  const zero = () => [0, 0];
  const v = Object.fromEntries(METRICS.map((m) => [m.id, zero()]));
  const gaps = [[], []], emoji = new Map(), words = new Map(), days = new Set();
  const nameWords = new Set(pair.flatMap((n) => lower(n).match(/\p{L}+/gu) || []));
  let prev = null, morningDay = null, silence = { ms: 0, breaker: null };

  for (const m of msgs) {
    const i = pair.indexOf(m.name), d = new Date(m.t), h = d.getHours();
    const day = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    days.add(day);
    v.messages[i]++;
    if (h >= 5 && morningDay !== day) { morningDay = day; v.morning[i]++; }
    if (h >= 2 && h < 5) v.night[i]++;
    if (prev) {
      const gap = m.t - prev.t;
      if (gap > silence.ms) silence = { ms: gap, breaker: i };
      if (prev.name !== m.name && gap >= 0 && gap < 8 * HOUR) gaps[i].push(gap / 60e3);
    }
    prev = m;
    if (m.kind === "deleted") v.deleted[i]++;
    if (m.kind !== "text") continue;
    const s = lower(m.body);
    if (TRIP.has(s.replace(/[.…!,]+$/g, "").trim())) v.trip[i]++;
    if (SORRY.test(s)) v.sorry[i]++;
    if (LOVE.test(s)) v.love[i]++;
    if (LAUGH.test(s)) v.laugh[i]++;
    for (const e of m.body.match(EMOJI) || []) emoji.set(e, (emoji.get(e) || 0) + 1);
    for (const w of s.replace(/https?:\S+/g, "").match(/\p{L}{3,}/gu) || [])
      if (!STOP.has(w) && !nameWords.has(w)) words.set(w, (words.get(w) || 0) + 1);
  }
  v.slow = gaps.map((g) => Math.round(median(g)));

  const rounds = METRICS
    .map((m) => ({ ...m, v: v[m.id], winner: v[m.id][0] > v[m.id][1] ? 0 : 1 }))
    .filter((m) => m.v[0] !== m.v[1]);
  return {
    total: msgs.length, days: days.size,
    from: msgs[0]?.t ?? null, to: msgs.at(-1)?.t ?? null,
    rounds, silence, emoji: topOf(emoji), word: topOf(words),
  };
}

// ---------------------------------------------------------------- ZIP

const MAX_TEXT = 80 * 1024 * 1024;

// iPhone exports are a .zip. Only the chat text is read out of it; media is never opened.
export async function readExport(file) {
  const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  if (!(head[0] === 0x50 && head[1] === 0x4b)) {
    if (file.size > MAX_TEXT) throw new Error("size");
    return file.text();
  }
  const tailAt = Math.max(0, file.size - 65557);
  const tail = new DataView(await file.slice(tailAt).arrayBuffer());
  let e = tail.byteLength - 22;
  while (e >= 0 && tail.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error("zip");
  const size = tail.getUint32(e + 12, true), at = tail.getUint32(e + 16, true);
  const dir = new DataView(await file.slice(at, at + size).arrayBuffer());
  let best = null;
  for (let p = 0; p + 46 <= dir.byteLength && dir.getUint32(p, true) === 0x02014b50;) {
    const n = dir.getUint16(p + 28, true);
    const entry = {
      method: dir.getUint16(p + 10, true), packed: dir.getUint32(p + 20, true),
      full: dir.getUint32(p + 24, true), offset: dir.getUint32(p + 42, true),
      name: new TextDecoder().decode(new Uint8Array(dir.buffer, p + 46, n)),
    };
    if (/\.txt$/i.test(entry.name) && (!best || entry.full > best.full)) best = entry;
    p += 46 + n + dir.getUint16(p + 30, true) + dir.getUint16(p + 32, true);
  }
  if (!best) throw new Error("zip");
  if (best.full > MAX_TEXT) throw new Error("size");
  const local = new DataView(await file.slice(best.offset, best.offset + 30).arrayBuffer());
  const start = best.offset + 30 + local.getUint16(26, true) + local.getUint16(28, true);
  const body = file.slice(start, start + best.packed);
  if (best.method === 0) return body.text();
  if (best.method !== 8) throw new Error("zip");
  return new Response(body.stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
}

// ---------------------------------------------------------------- Demo chat

export function demoChat() {
  const say = [
    ["Mert", "günaydın aşkım ☀️"], ["Ece", "günaydın canım"], ["Mert", "bugün ne yapıyoruz"], ["Ece", "fark etmez"],
    ["Mert", "kahve içelim mi"], ["Ece", "tamam."], ["Mert", "bir şey mi oldu"], ["Ece", "yok bir şey"],
    ["Mert", "özür dilerim 😅"], ["Ece", "neyse"], ["Mert", "pardon ya gerçekten"], ["Ece", "ahahaha şaka yaptım 😂"],
    ["Mert", "kahve ısmarlıyorum 😂"], ["Ece", "seni seviyorum 😂"], ["Ece", "Bu mesaj silindi"],
  ];
  const lines = [], two = (n) => String(n).padStart(2, "0");
  for (let d = 0; d < 330; d++) {
    if (d > 200 && d < 204) continue;
    const day = new Date(YEAR, 0, 5 + d);
    say.forEach(([n, t], i) => {
      if ((d + i) % 4 === 0 && i > 3) return;
      const late = d % 9 === 0 && i > 11;
      const at = new Date(day.getFullYear(), day.getMonth(), day.getDate() + (late ? 1 : 0), late ? 2 : 9 + Math.floor(i / 2), (i * 17 + (n === "Ece" ? 14 : 3)) % 60);
      lines.push([at, `${two(at.getDate())}.${two(at.getMonth() + 1)}.${at.getFullYear()} ${two(at.getHours())}:${two(at.getMinutes())} - ${n}: ${t}`]);
    });
  }
  return lines.sort((x, y) => x[0] - y[0]).map((l) => l[1]).join("\n");
}
