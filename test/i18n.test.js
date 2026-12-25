import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { analyze, METRICS, parseChat } from "../public/chat.js";
import { verdict } from "../public/core.js";
import { DARES, MODES } from "../public/content.js";

const dir = new URL("../public/", import.meta.url), dicts = {};
for (const f of readdirSync(new URL("i18n/", dir)).filter((f) => /^[a-z]{2}\.js$/.test(f))) dicts[f.slice(0, 2)] = (await import(new URL("i18n/" + f, dir))).default;
const holes = (s) => (s.match(/\{\w\}/g) ?? []).sort().join();

// Reads the arguments of a call, so L(tr, es, en) texts can be checked without a browser.
function args(src, i) {
  const out = [], inside = []; let depth = 0, start = i, quote = null;
  for (; i < src.length; i++) {
    const c = src[i];
    if (quote) { if (c === "\\") i++; else if (quote === "`" && c === "$" && src[i + 1] === "{") { inside.push(depth++); quote = null; i++; } else if (c === quote) quote = null; continue; }
    if (`"'\``.includes(c)) quote = c;
    else if ("([{".includes(c)) depth++;
    else if (")]}".includes(c)) { if (!depth) return [...out, src.slice(start, i).trim()]; if (--depth === inside.at(-1)) { inside.pop(); quote = "`"; } }
    else if (c === "," && !depth) { out.push(src.slice(start, i).trim()); start = i + 1; }
  }
}

test("every English text on the site exists in all other languages", () => {
  const need = new Set();
  const walk = (v) => { if (Array.isArray(v) && v.length === 3 && v.every((s) => typeof s === "string")) need.add(v[2]); else if (v && typeof v === "object") Object.values(v).forEach(walk); };
  [DARES, MODES, METRICS, [0, 20, 40, 60, 80, 100].map(verdict)].forEach(walk);
  for (const f of ["app.js", "consent.js", "ui.js", "whatsapp.js", "core.js"]) {
    const src = readFileSync(new URL(f, dir), "utf8");
    for (const m of src.matchAll(/(?:name|desc|line|grade): \["[^"]*", "[^"]*", "([^"]*)"\]/g)) need.add(m[1]);
    for (const m of src.matchAll(/\bL\(/g)) {
      const en = args(src, m.index + 2)?.[2]; let n = 0;
      if (/^".*"$/.test(en)) need.add(JSON.parse(en));
      else if (/^`/.test(en)) need.add(en.slice(1, -1).replace(/\$\{(?:[^{}"]|"[^"]*")*\}/g, () => `{${n++}}`));
      else if (/^\[/.test(en)) for (const [s] of en.matchAll(/"(?:[^"\\]|\\.)*"/g)) need.add(JSON.parse(s));
    }
  }
  assert.ok(need.size > 850 && Object.keys(dicts).length === 9);
  for (const [id, d] of Object.entries(dicts)) for (const s of need) if (/\p{L}/u.test(s.replace(/\{\w\}/g, ""))) assert.ok(d[s]?.trim(), `${id}: ${s}`);
});

test("translations keep their placeholders and edge spaces", () => {
  for (const [id, d] of Object.entries(dicts)) for (const [en, t] of Object.entries(d)) {
    assert.equal(holes(t), holes(en), `${id}: ${en}`);
    assert.deepEqual([/^\s/.test(t), /\s$/.test(t)], [/^\s/.test(en), /\s$/.test(en)], `${id}: ${en}`);
  }
});

const chat = (rows) => parseChat(rows.join("\n"));
test("WhatsApp files in the added languages: dates, own digits, half days, media, deletions", () => {
  const at = (m) => { const d = new Date(m.t); return [d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes()].join(); };
  for (const [name, row, time] of [
    ["fr", "12/03/2026 à 14:05 - Ana: bonjour", "2026,3,12,14,5"], ["ru", "12.03.2026, 14:05 - Ana: привет", "2026,3,12,14,5"],
    ["id", "12/03/26 14.05 - Ana: halo", "2026,3,12,14,5"], ["id iPhone", "[12/03/26 14.05.11] Ana: halo", "2026,3,12,14,5"],
    ["zh", "2026/3/12 下午2:05 - Ana: 你好", "2026,3,12,14,5"], ["zh iPhone", "[2026/3/12 上午9:05:11] Ana: 你好", "2026,3,12,9,5"],
    ["ar", "١٢‏/٣‏/٢٠٢٦، ٢:٠٥ م - Ana: مرحبا", "2026,3,12,14,5"], ["ur", "۱۲/۳/۲۰۲۶، ۲:۰۵ PM - Ana: سلام", "2026,3,12,14,5"],
    ["hi", "१२/३/२०२६, २:०५ pm - Ana: नमस्ते", "2026,3,12,14,5"], ["bn", "১২/৩/২০২৬, ২:০৫ PM - Ana: হ্যালো", "2026,3,12,14,5"],
  ]) { const [m] = chat([row]); assert.equal(m && `${m.name} ${at(m)} ${m.kind}`, `Ana ${time} text`, name); }
  const kind = (body) => chat([`12.03.2026, 14:05 - Ana: ${body}`])[0]?.kind;
  for (const s of ["<Médias omis>", "<Mídia oculta>", "<Без медиафайлов>", "<省略多媒体文件>", "<Media tidak disertakan>", "<تم استبعاد الوسائط>"]) assert.equal(kind(s), "media", s);
  for (const s of ["Ce message a été supprimé", "Mensagem apagada", "Данное сообщение удалено", "此消息已删除", "Pesan ini dihapus", "Anda menghapus pesan ini", "تم حذف هذه الرسالة"]) assert.equal(kind(s), "deleted", s);
  assert.equal(kind("<3"), "text");
});

test("sulking, sorry, love and laughter are recognised in the added languages", () => {
  for (const [trip, sorry, love, laugh] of [
    ["随便。", "对不起", "爱你", "哈哈哈"], ["ठीक है।", "माफ़ करना", "मेरी जान", "हाहाहा"], ["تمام", "آسف جدًا", "حبيبي وينك", "ههههه"], ["Rien.", "désolé", "mon amour", "mdr"],
    ["ঠিক আছে।", "সরি", "ভালোবাসি", "হাহাহা"], ["tanto faz", "desculpa", "meu amor", "kkkkk"], ["Ладно.", "прости меня", "люблю тебя", "ахахах"], ["ٹھیک ہے۔", "معاف کر دو", "میری جان", "ہاہاہا"],
    ["Terserah.", "maaf ya", "sayang kamu", "wkwkwk"], ["yaudah", "maafin aku", "sayangku", "wkwk"],
  ]) {
    const all = chat([trip, sorry, love, laugh].map((s, i) => `12.03.2026, 14:0${i} - Ana: ${s}`)), r = analyze(all, ["Ana", "Bob"]);
    assert.deepEqual(["trip", "sorry", "love", "laugh"].map((id) => r.rounds.find((x) => x.id === id)?.v[0]), [1, 1, 1, 1], trip);
  }
  const word = (rows) => analyze(chat(rows.map((s, i) => `12.03.2026, 14:0${i} - Ana: ${s}`)), ["Ana", "Bob"]).word;
  assert.equal(word(["咖啡很好喝", "我想喝咖啡", "咖啡"]), "咖啡"); assert.equal(word(["कॉफ़ी चलो", "कॉफ़ी"]), "कॉफ़ी");
});
