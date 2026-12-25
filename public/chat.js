// WhatsApp export reading and statistics. Runs inside chat-worker.js, which has no network access.
export const YEAR = 2026;

// ---------------------------------------------------------------- WhatsApp

const MARKS = /[\u200e\u200f\u202a-\u202e\ufeff]/g;
const DATE = String.raw`(\d{1,4})[./-](\d{1,2})[./-](\d{2,4})`;
const HALF = String.raw`(?:(ÖÖ|ÖS|AM|PM|凌晨|早上|上午|中午|下午|晚上|ص|م|पूर्वाह्न|अपराह्न|পূর্বাহ্ণ|অপরাহ্ণ|a\.?\s?m\.?|p\.?\s?m\.?)\s*)?`;
const TIME = String.raw`${HALF}(\d{1,2})[:.](\d{2})(?:[:.]\d{2})?\s*${HALF}`;
const LINE = new RegExp(String.raw`^\[?${DATE}[,،]?\s+(?:à\s+)?${TIME}(?:\]\s*|\s*[-–]\s+)(.*)$`, "i");

const MEDIA = /^<?(?:medya|görüntü|resim|fotoğraf|video|ses|çıkartma|gif|belge|kişi kartı|media|image|video note|audio|sticker|document|contact card)[^<>\n]{0,20}(?:dahil edilmedi|atlandı|omitted)>?$|^<?(?:multimedia|imagen|video|audio|sticker|gif|documento|tarjeta de contacto)[^<>\n]{0,20}omitid[oa]>?$|^<[^<>\n]{3,40}>$/i; // Android wraps the media note in <> in every language
const DELETED = /^(?:bu mesaj silindi|bu mesajı sildiniz|this message was deleted|you deleted this message|se eliminó este mensaje|eliminaste este mensaje|ce message a été supprimé|vous avez supprimé ce message|(?:esta )?mensagem (?:foi )?apagada|você apagou esta mensagem|(?:данное |это )?сообщение удалено|вы удалили (?:данное|это) сообщение|此(?:消息|訊息)已(?:被)?(?:删除|刪除)|[你您]已?(?:删除|刪除)了?[此这這][条條则則]?(?:消息|訊息)|تم حذف هذه الرسالة|(?:لقد )?حذفت هذه الرسالة|यह (?:मैसेज|संदेश) (?:डिलीट|हटा) .{0,20}|आपने यह (?:मैसेज|संदेश) .{0,20}|এই (?:মেসেজ|বার্তা)টি? মুছে .{0,20}|আপনি এই (?:মেসেজ|বার্তা)টি? মুছে .{0,20}|یہ (?:میسج|پیغام) .{0,15}(?:حذف|ڈیلیٹ) .{0,20}|آپ نے یہ (?:میسج|پیغام) (?:حذف|ڈیلیٹ) .{0,20}|pesan ini (?:telah )?dihapus|(?:anda|kamu) (?:telah )?menghapus pesan ini)\.?$/i;
const SYSTEM = /terenkripsi (?:secara )?end-to-end|kode keamanan|panggilan (?:suara|video) (?:tak|tidak) terjawab|uçtan uca şifreli|chiffrés de bout en bout|criptografia de ponta a ponta|сквозным шифрованием|端到端加密|appel (?:vocal|vidéo) manqué|chamada de (?:voz|vídeo) perdida|пропущенный (?:аудио|видео)?звонок|未接(?:语音|視訊|视频|語音)|مكالمة (?:صوتية|فيديو) فائتة|end-to-end encrypted|cifrad[oa]s de extremo a extremo|código de seguridad|llamada perdida|güvenlik kodu|security code|(?:sesli|görüntülü) arama|missed (?:voice|video) call|^(?:voice|video) call\b|^(?:llamada|videollamada)[ .]/i;

// iPhone puts U+200E before everything WhatsApp writes itself, in every language: calls, media, deletions, blocks.
const OWN = /^\u200e?\[[^\]]{8,40}\] (?:[^:\n]|:(?! )){1,100}: \u200e/;
const OMITTED = /tidak disertakan|omitted|dahil edilmedi|omitid[oa]|omis|absent|ocultad|oculto|пропущен|опущен|отсутству|省略|忽略|استبعاد|छोड़|বাদ|^<[^<>]{1,20}: ?[^<>]+>$|^(?:location|konum|ubicación):/i;
const EDITED = /\s*<[^<>]{0,40}(?:edited|düzenlendi|editó|editado|diedit)[^<>]{0,10}>$/i;

// Arabic, Persian, Hindi and Bengali phones can write the date with their own digits.
const latinDigits = (s) => s.replace(/[٠-٩۰-۹०-९০-৯]/g, (d) => String((d.charCodeAt(0) - (d < "۰" ? 0x660 : d < "०" ? 0x6f0 : d < "০" ? 0x966 : 0x9e6))));

export function parseChat(text) {
  const raw = [];
  for (const source of text.split(/\r?\n/)) {
    const line = source.replace(MARKS, "").replace(/[\u202f\u00a0]/g, " ").replace(/^.{0,40}/, latinDigits);
    const m = LINE.exec(line);
    if (!m) {
      if (raw.length) raw[raw.length - 1].body += "\n" + line;
      continue;
    }
    raw.push({ d: [+m[1], +m[2], +m[3]], half: m[4] || m[7] || "", h: +m[5], min: +m[6], body: m[8], own: OWN.test(source.slice(0, 200)) });
  }
  // Day-first unless the file itself proves month-first.
  const monthFirst = raw.some((r) => r.d[1] > 12) && !raw.some((r) => r.d[0] > 12);
  const out = [];
  for (const r of raw) {
    const cut = r.body.indexOf(": ");
    const bare = cut < 0 && /^[^:\n]{1,60}:$/.test(r.body);
    if (cut < 1 && !bare) continue; // system line without a sender
    const name = bare ? r.body.slice(0, -1) : r.body.slice(0, cut);
    const body = bare ? "" : r.body.slice(cut + 2).trim().replace(EDITED, "");
    if (SYSTEM.test(body)) continue;
    let [p, q, y] = r.d;
    if (p > 31) [p, q, y] = [y, q, p];
    else if (monthFirst) [p, q] = [q, p];
    if (y < 100) y += 2000;
    let h = r.h;
    if (r.half) h = (h % 12) + (/^(?:ÖS|p|中午|下午|晚上|م|अ|অ)/i.test(r.half) ? 12 : 0);
    const t = new Date(y, q - 1, p, h, r.min).getTime();
    if (Number.isNaN(t)) continue;
    const kind = DELETED.test(body) ? "deleted" : MEDIA.test(body) || (r.own && OMITTED.test(body)) ? "media" : "text";
    if (r.own && kind === "text") continue; // a call, a block notice and the like
    out.push({ t, name: name.trim(), body, kind });
  }
  return out.sort((x, y) => x.t - y.t); // phones that were offline leave rows out of order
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
  "yok bir şey", "yok bi şey", "yok bişey", "bir şey yok", "bi şey yok", "boşver", "boş ver", "hıhı",
  "fine", "k", "okay", "whatever", "nothing", "never mind", "nevermind", "nvm", "it's fine", "i'm fine", "im fine", "if you say so", "do what you want",
  "vale", "nada", "da igual", "como quieras", "no pasa nada", "no importa",
  "d'accord", "rien", "comme tu veux", "laisse tomber", "peu importe", "tá", "ta bom", "tá bom", "tanto faz", "deixa", "você que sabe",
  "ок", "ладно", "ничего", "как хочешь", "неважно", "забей", "всё нормально", "随便", "没事", "哦", "好吧", "算了", "你决定",
  "تمام", "طيب", "لا شيء", "ولا شي", "عادي", "براحتك", "كما تريد", "ठीक है", "कुछ नहीं", "रहने दो", "जैसी तुम्हारी मर्ज़ी", "theek hai", "kuch nahi", "kuch nahin", "rehne do",
  "oke", "okee", "yaudah", "ya udah", "ya sudah", "terserah", "terserah kamu", "gapapa", "gpp", "nggak apa-apa", "gak apa-apa", "ga apa-apa", "tidak apa-apa", "gak papa", "ga papa", "bodo amat", "up to you",
  "ঠিক আছে", "কিছু না", "থাক", "বাদ দাও", "তোমার ইচ্ছা", "ٹھیک ہے", "کچھ نہیں", "رہنے دو", "چھوڑو", "جیسے تمہاری مرضی"]);
const SORRY = /\bma+af+(?:in|kan|kin)?\b|özür dile|özür|pardon|kusura bakma|affet|perdón|perdona|lo siento|disculpa|\bsorry\b|apologi[sz]e|forgive me|désolée?|pardonne|excuse-moi|desculp|me perdoa|foi mal|прости|извини|对不起|抱歉|آسف|سامحني|माफ़|माफ|सॉरी|ক্ষমা|সরি|দুঃখিত|معاف|سوری/;
const LOVE = /\bsa?ya+ng(?:ku|q)?\b|\bcintaku\b|\bcinta kamu\b|\bbeb\b|\bbebeb\b|seni (?:çok )?seviyorum|aşkım|sevgilim|canım|bebeğim|hayatım|te quiero|te amo|mi amor|cariño|mi vida|love you|my love|\bbabe\b|\bbaby\b|\bdarling\b|\bhoney\b|sweetheart|je t'aime|mon amour|mon c(?:œ|oe)ur|\bchérie?\b|meu amor|amo você|minha vida|люблю тебя|любимая|любимый|любовь моя|родная|родной|爱你|亲爱的|宝贝|老公|老婆|أحبك|احبك|حبيبي|حبيبتي|حياتي|प्यार करत|जान(?=$|[\s,.!?।])|मेरी जान|जानू|ভালোবাসি|জান(?=$|[\s,.!?])|সোনা|جانو|میری جان|پیار کرت|محبت کرت/;
const LAUGH = /(?:(?:wk){2,}|(?:he){2,}|(?:hi){3,}|[ah]{4,}|(?:ha){2,}|(?:ja){2,}|(?:sj){2,}|[asdfghjklş]{7,}|\blo+l\b|\blmao\b|\bmdr+\b|\bptdr\b|k{3,}|(?:rs){2,}|(?:ха){2,}|(?:ах){2,}|(?:хе){2,}|哈{2,}|嘻{2,}|ه{3,}|ہ{3,}|(?:ہا){2,}|(?:हा){2,}|(?:হা){2,}|😂|🤣)/;
const EMOJI = /\p{Extended_Pictographic}(?:\ufe0f|\p{Emoji_Modifier}|\u200d\p{Extended_Pictographic})*/gu;
const STOP = new Set(("ama ben sen biz siz bir bi bu şu o da de ki mi mı mu mü ne ve ile için çok daha var yok gibi evet hayır " +
  "tamam şey sonra şimdi bana sana beni seni benim senin olur oldu olsun neden nasıl kadar diye değil ya yani işte hiç her " +
  "https http www com medya dahil edilmedi mesaj düzenlendi " +
  "que qué los las una uno con por para pero como cómo más muy del este esta eso todo sin sus sí tú mis les nos hay fue ser estoy está " +
  "the and you that this for are was but not have has had with your what just can will its don all get got from they she him his our out now how when why who did about there then than been were would could should okay yes yeah too some them omitted deleted message edited " +
  "les des une est pas que qui pour dans sur avec mais tout plus moi toi ça suis était sont vous nous elle médias omis " +
  "não uma mas você com isso tem foi vou são meu minha seu sua dos das está mídia oculta " +
  "что это как так все уже или мне меня тебя тебе она они его для нет если когда где было был была будет ещё еще тоже только там тут " +
  "我们 你们 他们 这个 那个 什么 怎么 没有 就是 可以 不是 一个 现在 自己 " +
  "هذا هذه على إلى الى التي الذي كان مع من عن في انا أنا انت أنت بس هو هي شو ايش كيف " +
  "है हैं था थी थे को से का की के में पर और यह वह मैं तुम हम नहीं क्या भी तो हो कर रहा रही hai nahi kya mein aur bhi toh " +
  "aku kamu saya anda dia kita kami kalian yang dan atau tapi ini itu ada tidak nggak gak enggak udah sudah belum lagi aja saja juga kalo kalau buat untuk dari dengan sama apa kenapa gimana mana iya nya sih dong kok deh nih tuh bisa mau akan jadi karena biar oke yaudah media tidak disertakan pesan dihapus diedit " +
  "আমি তুমি আমার তোমার এটা কিন্তু হবে আছে নেই কেন করে এবং না " +
  "ہے ہیں تھا تھی میں اور نہیں کیا بھی ہوں تم ہم یہ وہ سے کو کا کی کے").split(" "));

// Turkish lower-casing turns "I'm fine" into "ı'm fine", so English phrases are matched with a plain i as well.
const isTrip = (s) => { const t = s.replace(/[.…!,。！，।۔،]+$/g, "").replace(/’/g, "'").trim(); return TRIP.has(t) || TRIP.has(t.replace(/ı/g, "i")); };

// Chinese is written without spaces, so the browser's own word splitter finds the words.
const HAN = /\p{Script=Han}/u, cutter = Intl.Segmenter && new Intl.Segmenter("zh", { granularity: "word" });
const split = (w) => (HAN.test(w) ? (cutter ? [...cutter.segment(w)].map((x) => x.segment).filter((x) => x.length > 1) : []) : w.length > 2 ? [w] : []);

// The median is 0 or 1 minute for most couples, so it says nothing. The mean of same-day replies does.
const mean = (v) => (v.length ? v.reduce((x, y) => x + y, 0) / v.length : 0);
const topOf = (map) => [...map].sort((x, y) => y[1] - x[1])[0]?.[0] ?? null;
const HOUR = 3600e3;

export const METRICS = [
  { id: "trip", q: ["Kim daha çok “tamam.” ve “neyse” yazıyor?", "¿Quién escribe más “vale.” y “nada”?", "Who writes “fine.” and “whatever” more?"], label: ["Trip şampiyonu", "Rey del drama", "Sulking champion"], unit: ["kez", "veces", "times"] },
  { id: "sorry", q: ["Kim daha çok özür diliyor?", "¿Quién pide más perdón?", "Who apologises more?"], label: ["En çok özür dileyen", "Quien más se disculpa", "Says sorry the most"], unit: ["kez", "veces", "times"] },
  { id: "morning", q: ["Güne ilk mesajı genelde kim atıyor?", "¿Quién suele escribir primero cada día?", "Who usually sends the first message of the day?"], label: ["Günü başlatan", "Quien abre el día", "Starts the day"], unit: ["gün", "días", "days"] },
  { id: "slow", q: ["Kim daha geç cevap veriyor?", "¿Quién tarda más en responder?", "Who takes longer to reply?"], label: ["Geç cevap veren", "Responde tarde", "Late replier"], unit: ["dk", "min", "min"] },
  { id: "night", q: ["Gece 2'den sonra kim daha çok yazıyor?", "¿Quién escribe más después de las 2?", "Who writes more after 2 a.m.?"], label: ["Gece kuşu", "Búho nocturno", "Night owl"], unit: ["mesaj", "mensajes", "messages"] },
  { id: "love", q: ["Kim daha çok “aşkım”, “canım” diyor?", "¿Quién dice más “mi amor” y “te quiero”?", "Who says “my love” and “babe” more?"], label: ["Romantik olan", "Más romántico", "The romantic one"], unit: ["kez", "veces", "times"] },
  { id: "laugh", q: ["Kim daha çok gülüyor?", "¿Quién se ríe más?", "Who laughs more?"], label: ["En çok gülen", "Quien más se ríe", "Laughs the most"], unit: ["kez", "veces", "times"] },
  { id: "deleted", q: ["Kim daha çok mesaj siliyor?", "¿Quién borra más mensajes?", "Who deletes more messages?"], label: ["Mesaj silen", "Borra mensajes", "Deletes messages"], unit: ["kez", "veces", "times"] },
  { id: "messages", q: ["Kim daha çok yazıyor?", "¿Quién escribe más?", "Who writes more?"], label: ["Çenesi düşük olan", "Habla más", "The chatterbox"], unit: ["mesaj", "mensajes", "messages"] },
];

export function analyze(all, pair, year = null) {
  const msgs = all.filter((m) => pair.includes(m.name) && (!year || new Date(m.t).getFullYear() === year));
  const zero = () => [0, 0];
  const v = Object.fromEntries(METRICS.map((m) => [m.id, zero()]));
  const gaps = [[], []], emoji = new Map(), words = new Map(), days = new Set();
  const nameWords = new Set(pair.flatMap((n) => lower(n).match(/[\p{L}\p{M}]+/gu) || []));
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
    const s = lower(m.body.slice(0, 4000));
    if (s.length < 40 && isTrip(s)) v.trip[i]++;
    if (SORRY.test(s)) v.sorry[i]++;
    if (LOVE.test(s)) v.love[i]++;
    if (LAUGH.test(s)) v.laugh[i]++;
    for (const e of m.body.slice(0, 4000).match(EMOJI) || []) emoji.set(e, (emoji.get(e) || 0) + 1);
    for (const w of s.replace(/https?:\S+/g, "").match(/[\p{L}\p{M}]{2,}/gu)?.flatMap(split) || [])
      if (!STOP.has(w) && !nameWords.has(w)) words.set(w, (words.get(w) || 0) + 1);
  }
  v.slow = gaps.map((g) => Math.round(mean(g)));

  const rounds = METRICS
    .map((m) => ({ ...m, v: v[m.id], winner: v[m.id][0] > v[m.id][1] ? 0 : 1 }))
    .filter((m) => m.v[0] !== m.v[1]);
  return {
    total: msgs.length, days: days.size,
    from: msgs[0]?.t ?? null, to: msgs.at(-1)?.t ?? null,
    rounds, silence, emoji: topOf(emoji), word: topOf(words),
  };
}

// ---------------------------------------------------------------- Reading the file

export const LIMITS = { text: 80 * 1024 * 1024, dir: 16 * 1024 * 1024 };

// Counts real bytes while reading, because a crafted ZIP can lie about its unpacked size.
async function readText(stream, max) {
  const reader = stream.getReader(), decoder = new TextDecoder(), parts = [];
  for (let size = 0; ;) {
    const { done, value } = await reader.read();
    if (done) break;
    if ((size += value.length) > max) { await reader.cancel().catch(() => {}); throw new Error("size"); }
    parts.push(decoder.decode(value, { stream: true }));
  }
  return parts.join("") + decoder.decode();
}

// iPhone exports are a .zip. Only the chat text is read out of it; media is never opened.
export async function readExport(file, limits = LIMITS) {
  const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  if (!(head[0] === 0x50 && head[1] === 0x4b)) {
    if (file.size > limits.text) throw new Error("size");
    return readText(file.stream(), limits.text);
  }
  const tail = new DataView(await file.slice(Math.max(0, file.size - 65557)).arrayBuffer());
  let e = tail.byteLength - 22;
  while (e >= 0 && tail.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error("zip");
  const size = tail.getUint32(e + 12, true), at = tail.getUint32(e + 16, true);
  if (size > limits.dir || at + size > file.size) throw new Error("zip");
  const dir = new DataView(await file.slice(at, at + size).arrayBuffer());
  let best = null;
  for (let p = 0; p + 46 <= dir.byteLength && dir.getUint32(p, true) === 0x02014b50;) {
    const n = dir.getUint16(p + 28, true);
    if (p + 46 + n > dir.byteLength) throw new Error("zip");
    const entry = {
      flags: dir.getUint16(p + 8, true), method: dir.getUint16(p + 10, true), packed: dir.getUint32(p + 20, true),
      full: dir.getUint32(p + 24, true), offset: dir.getUint32(p + 42, true),
      name: new TextDecoder().decode(new Uint8Array(dir.buffer, p + 46, n)),
    };
    if (/\.txt$/i.test(entry.name) && (!best || entry.full > best.full)) best = entry;
    p += 46 + n + dir.getUint16(p + 30, true) + dir.getUint16(p + 32, true);
  }
  if (!best || best.flags & 1) throw new Error("zip");
  if (best.full > limits.text) throw new Error("size");
  if (best.offset + 30 + best.packed > file.size) throw new Error("zip");
  const local = new DataView(await file.slice(best.offset, best.offset + 30).arrayBuffer());
  if (local.getUint32(0, true) !== 0x04034b50) throw new Error("zip");
  const start = best.offset + 30 + local.getUint16(26, true) + local.getUint16(28, true);
  const body = file.slice(start, start + best.packed).stream();
  if (best.method === 0) return readText(body, limits.text);
  if (best.method !== 8) throw new Error("zip");
  return readText(body.pipeThrough(new DecompressionStream("deflate-raw")), limits.text);
}

// A contact that is not saved shows up as a phone number, which must never reach a share card.
export const looksLikePhone = (name) => (name.match(/\d/g) || []).length >= 7;

// ---------------------------------------------------------------- Demo chat

export function demoChat(lang) {
  const say = lang === "tr" ? [
    ["Mert", "günaydın aşkım ☀️"], ["Ece", "günaydın canım"], ["Mert", "bugün ne yapıyoruz"], ["Ece", "fark etmez"],
    ["Mert", "kahve içelim mi"], ["Ece", "tamam."], ["Mert", "bir şey mi oldu"], ["Ece", "yok bir şey"],
    ["Mert", "özür dilerim 😅"], ["Ece", "neyse"], ["Mert", "pardon ya gerçekten"], ["Ece", "ahahaha şaka yaptım 😂"],
    ["Mert", "kahve ısmarlıyorum 😂"], ["Ece", "seni seviyorum 😂"], ["Ece", "Bu mesaj silindi"],
  ] : [
    ["Mert", "good morning my love ☀️"], ["Ece", "morning babe"], ["Mert", "what are we doing today"], ["Ece", "whatever"],
    ["Mert", "shall we get coffee"], ["Ece", "fine."], ["Mert", "did something happen"], ["Ece", "nothing"],
    ["Mert", "I'm sorry 😅"], ["Ece", "never mind"], ["Mert", "really sorry"], ["Ece", "hahaha just kidding 😂"],
    ["Mert", "coffee is on me 😂"], ["Ece", "I love you 😂"], ["Ece", "This message was deleted"],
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
